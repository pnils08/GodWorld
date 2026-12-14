/**
 * ============================================================================
 * GENERATIONAL EVENTS ENGINE V2.7 (S248 Track 1 — milestones mutate structural state)
 * ============================================================================
 *
 * v2.7 Changes (S248 / 2026-05-30 — LEDGER_REPAIR_HOUSEHOLDS Phase 2b Track 1):
 * - Milestones now MEAN something beyond the LifeHistory tag. Previously
 *   applyMilestone_ wrote only the tag + LastUpdated; a [Wedding] bound no one
 *   and a [Birth] created no child ("events fired into a vacuum"). Now, at the
 *   milestone call-sites in runGenerationalEngine_, the citizen's structural
 *   ctx.ledger row is mutated in place (persists via Phase 10 §5.6 commit):
 *     · wedding → MaritalStatus = "married" (lowercase, matches live SL enum)
 *     · birth   → NumChildren++ on the parent ONLY (OFF-SAMPLE per Mike's S248
 *                 seam decision: the child stays Tier-5 until a published story
 *                 names it; NO tracked infant row is created here)
 * - Two indices added (iMarital, iNumChildren), every write guarded `>= 0`.
 * - Determinism untouched (no new RNG); no direct sheet writes (row[] mutation
 *   on ctx.ledger, same pattern as the existing death/health row[iStatus] writes).
 * - DEFERRED to a follow-up: promotion → CareerStage/Income structural sync.
 *   checkPromotion_ carries only previousRole; the live CareerStage enum is
 *   drifted (mid-career/mid/senior/early/entry/early-career, no canonical
 *   ladder) and there is no TierRole column in SL — needs a progression-ladder
 *   + income-% design, not pure mechanism. Filed engine-side.
 * - DEPLOY HELD until C96 confirms the S244 simYear fix (Track 1 age-math
 *   rides on it; deploying life-event mutations on an unverified age-fix would
 *   write garbage MaritalStatus/NumChildren keyed off broken ages).
 *
 * v2.6 Changes (S204 B2 / 2026-05-06):
 * - LifeHistory_Log appendRow → queueAppendIntent_ (Phase 42 B2 mechanical
 *   migration). Mirrors S184 B0 runHouseholdEngine pattern.
 * - Holiday + season "extras" cols dropped per Mike directive: cols H, I on
 *   LifeHistory_Log were deliberately unnamed (extras served no purpose on
 *   the log ledger). Writes baseline 7 cols only.
 * - Schema-safe runtime layer (getLogWidth_ + buildLogRowSchemaSafe_) deleted.
 *   The S203 v1.3 header-drift detector replaces it: schema mismatches now
 *   surface via per-cycle audit instead of silent runtime slice.
 * - applyMilestone_ signature trimmed: lifeLog + logWidth params removed
 *   (8 call sites updated). cal param retained — still consumed for
 *   in-memory ctx.summary.generationalEvents holiday/season metadata.
 * - lifeLog handle + ctx.ss read removed at engine entry.
 *
 * Prior key fixes:
 * - Normalize calendar season to lowercase for all comparisons.
 * - Deterministic RNG support: ctx.rng or ctx.config.rngSeed ^ cycle.
 * - Health lifecycle uses normalized weighted outcomes (stable probabilities).
 *
 * v2.5 Changes (S199, Phase B.3 collision sweep):
 * - Renamed file-internal createBond_ → createGenerationalBond_ to deconflict
 *   Apps Script flat-namespace collision with bondEngine.js's heavyweight
 *   createBond_. The two functions had different slot semantics (this one
 *   used slot 5/6 as source/arcId; bondEngine uses origin/domainTag).
 *   Without the rename, alphabetical-load order had bondEngine's heavyweight
 *   sheet-write version winning, hijacking this file's intended lightweight
 *   in-memory ctx.summary.relationshipBonds push. Pure rename, 0 external
 *   API change. 1 internal call site updated (wedding bond).
 * ============================================================================
 */

// ============================================================
// CONSTANTS
// ============================================================

var MILESTONE_TYPES = {
  GRADUATION: "graduation",
  WEDDING: "wedding",
  BIRTH: "birth",
  PROMOTION: "promotion",
  CAREER_PIVOT: "career_pivot",
  RETIREMENT: "retirement",
  DEATH: "death",
  ANNIVERSARY: "anniversary",
  DIVORCE: "divorce",
  HEALTH_EVENT: "health_event",
  HOSPITALIZATION: "hospitalization",
  RECOVERY: "recovery"
};

var AGE_RANGES = {
  GRADUATION: { min: 22, max: 28 },
  WEDDING: { min: 24, max: 68 }, // engine.302 (builder 2026-10-19): "Expand to 58"; engine.369 Cut 3 (builder 2026-12-08): "68" — every wedding path reads this
  BIRTH: { min: 26, max: 40 }, // engine.339 (builder 2026-11-20): "no one over 40 would have a newborn" (was 42)
  PROMOTION: { min: 28, max: 58 },
  RETIREMENT: { min: 68, max: 72 },
  DEATH_NATURAL: { min: 65, max: 100 }
};

var BIRTH_COPARENT_MIN_AGE = 21; // engine.339 (builder 2026-11-20): "no one under 21 can have a kid" — the spouse's floor

var WEDDING_BOOST_HOLIDAYS = [
  "Valentine",     // used elsewhere in your scripts
  "NewYearsEve"
];

var STRESS_HOLIDAYS = ["Thanksgiving", "Holiday", "NewYearsEve"];

// v2.2: Health status constants
var HEALTH_STATUSES = {
  ACTIVE: "active",
  HOSPITALIZED: "hospitalized",
  CRITICAL: "critical",
  RECOVERING: "recovering",
  DECEASED: "deceased"
};

// v2.2: Health transition probabilities by duration
var HEALTH_TRANSITIONS = {
  hospitalized: {
    short: { recovering: 0.40, critical: 0.10, stay: 0.50 },
    medium: { recovering: 0.50, critical: 0.15, stay: 0.35 },
    long: { recovering: 0.60, critical: 0.20, stay: 0.20 }
  },
  critical: {
    short: { hospitalized: 0.30, deceased: 0.40, stay: 0.30 },
    long: { hospitalized: 0.20, deceased: 0.60, stay: 0.20 }
  },
  recovering: {
    short: { active: 0.70, hospitalized: 0.10, stay: 0.20 },
    long: { active: 0.90, hospitalized: 0.05, stay: 0.05 }
  },
  injured: {
    short: { active: 0.50, hospitalized: 0.05, stay: 0.45 },
    medium: { active: 0.65, hospitalized: 0.05, stay: 0.30 },
    long: { active: 0.85, hospitalized: 0.05, stay: 0.10 }
  },
  "serious-condition": {
    short: { hospitalized: 0.30, critical: 0.15, stay: 0.55 },
    medium: { hospitalized: 0.40, critical: 0.15, stay: 0.45 },
    long: { hospitalized: 0.50, critical: 0.20, stay: 0.30 }
  }
};

// ============================================================
// RNG HELPERS
// ============================================================

// mulberry32_ def deleted S199 (Phase B.5 collision dedup) —
// canonical impl lives in phase07-evening-media/textureTriggers.js,
// resolved via Apps Script flat namespace.

function initRng_(ctx, cycle) {
  if (typeof ctx.rng === "function") return ctx.rng;
  if (ctx.config && typeof ctx.config.rngSeed === "number") {
    return mulberry32_(((ctx.config.rngSeed >>> 0) ^ (cycle >>> 0)) >>> 0);
  }
  throw new Error('generationalEventsEngine.initRng_: no deterministic RNG — ctx.rng or ctx.config.rngSeed required (Phase 40.3 Path 1 — Math.random fallback removed)');
}

function rand_(ctx) {
  if (!ctx._rng) {
    if (typeof ctx.rng === 'function') return ctx.rng();
    throw new Error('generationalEventsEngine.rand_: called without deterministic RNG — ctx.rng or ctx._rng required (Phase 40.3 Path 1 — Math.random fallback removed)');
  }
  return ctx._rng();
}

function chance_(ctx, p) {
  return rand_(ctx) < p;
}

function pick_(ctx, arr) {
  return arr[Math.floor(rand_(ctx) * arr.length)];
}

// ============================================================
// LOG SCHEMA HELPERS (NO mid-array changes; only fill existing cols)
// ============================================================

// getLogWidth_ + buildLogRowSchemaSafe_ deleted S204 B2 — schema-safe runtime
// layer obsolete after queueAppendIntent_ migration. LifeHistory_Log writes
// baseline 7 cols only (extras dropped per Mike directive). Header-drift
// detector v1.3 (S203) catches schema mismatches at audit time.

// ============================================================
// MAIN ENGINE
// ============================================================

function hospitalPriorStatusForDischarge_(ctx, popId) {
  if (!ctx.cache || typeof ctx.cache.getData !== 'function') {
    throw new Error('generationalEvents: Hospital_Ledger cache missing');
  }
  var cached = ctx.cache.getData('Hospital_Ledger');
  if (!cached || !cached.exists || !cached.values || !cached.values.length) {
    throw new Error('generationalEvents: Hospital_Ledger tab missing');
  }
  var header = cached.values[0];
  var iPop = header.indexOf('POPID'), iClose = header.indexOf('DischargeCycle');
  var iPrior = header.indexOf('PriorStatus');
  if (iPop < 0 || iClose < 0 || iPrior < 0) {
    throw new Error('generationalEvents: Hospital_Ledger POPID, DischargeCycle or PriorStatus header missing');
  }
  var prior = '', found = false;
  for (var i = 1; i < cached.values.length; i++) {
    var row = cached.values[i];
    if (String(row[iPop]) !== String(popId) || (row[iClose] !== '' && row[iClose] !== null)) continue;
    if (found) throw new Error('generationalEvents: two open Hospital_Ledger rows for ' + popId);
    prior = row[iPrior] || '';
    if (String(prior).trim().toLowerCase() === 'detained') {
      throw new Error('generationalEvents: Hospital_Ledger.PriorStatus cannot be detained for ' + popId);
    }
    found = true;
  }
  // Pre-P rows and citizens admitted by direct status writers have no carrier.
  return prior;
}

function runGenerationalEngine_(ctx) {
  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  if (!ctx.ledger) {
    throw new Error('runGenerationalEngine_: ctx.ledger not initialized');
  }
  // engine.94 Task 3: grief durations are required World_Config values.
  // Validate at engine entry so a missing key fails before a death can emit an
  // unpersistable/defaulted cascade. getGriefConfig_ caches on ctx.
  getGriefConfig_(ctx);
  // engine.396 Task 1: the graduation line, read before any row moves (a graduation is a rare roll — a read
  // inside it would let a missing dial pass most Cycles unseen).
  var graduationFourYearAt = graduationFourYearAt_(ctx);
  // engine.369 Cut 2: both pension dials are read before any row moves. A throw inside the loop would leave a
  // citizen Retired at full pay (the phase wrapper logs the error and the Cycle goes on to commit).
  pensionShareFor_(ctx, 'ENGINE');
  pensionShareFor_(ctx, 'CIVIC');
  var catchUpDials = retireeCatchUpDials_(ctx); // engine.369 Task 3: read with the pension dials, before any row moves
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;
  var idx = function (n) { return header.indexOf(n); };

  var iPopID = idx("POPID");
  var iFirst = idx("First");
  var iLast = idx("Last");
  var iBirthYear = idx("BirthYear");
  var iTier = idx("Tier");
  var iClock = idx("ClockMode");
  var iStatus = idx("Status");
  var iLife = idx("LifeHistory");
  var iLastU = idx("LastUpdated");
  // engine.266 (builder 2026-09-28): TierRole never existed on the ledger — read RoleType (job title) so
  // role-specific retirement/death framing fires; a real TierRole column would win if added.
  var iTierRole = idx("TierRole") >= 0 ? idx("TierRole") : idx("RoleType");
  var iCIV = idx("CIV (y/n)");
  var iNeighborhood = idx("Neighborhood");

  var iStatusStart = idx("StatusStartCycle");
  var iHealthCause = idx("HealthCause");

  // S248 Track 1 (LEDGER_REPAIR_HOUSEHOLDS Phase 2b) — structural columns the
  // milestone events now mutate, so a [Wedding]/[Birth] means something beyond
  // the LifeHistory tag. Guard every write on `>= 0` (column may be absent).
  var iMarital = idx("MaritalStatus");
  var iNumChildren = idx("NumChildren");
  var iDialState = idx("DialState"); // engine.32 T5 — dial-biased milestone odds
  var iHouseholdId = idx("HouseholdId"); // engine.57 P4 — household drives fates
  var iEducationLevel = idx("EducationLevel"); // education loop (S409) — [Graduation] writes the credential
  var iSchoolQuality = idx("SchoolQuality");   // education loop (S409) — four-year vs associate's
  var iSkillTags = idx("SkillTags");           // engine.149 (S412) — the graduation follows the citizen's current field
  var iGenderCol = idx("Gender"); // engine.57 P6 — births need parent sex + child sex
  // engine.369 Cut 2 — the cells a retirement moves.
  var iIncomeRet = idx("Income"), iEmpRet = idx("EmployerBizId"), iFormerEmp = idx("FormerEmployerBizId");
  var iRoleRet = idx("RoleType"), iStageRet = idx("CareerStage");
  // engine.409 (ruled 2026-12-14: work lines only for workers): 'a workplace accident' is an injury cause only for a
  // citizen who works (worksAtAll_), read before an admission overwrites Status
  var iSince409g = idx("UnemployedSinceCycle");
  var works409g = function (rw, ageNow) {
    if (typeof worksAtAll_ !== 'function') return true;
    return worksAtAll_(iEmpRet >= 0 ? rw[iEmpRet] : '', iRoleRet >= 0 ? rw[iRoleRet] : '', iStatus >= 0 ? rw[iStatus] : '',
      (typeof ageNow === 'number' && ageNow > 0) ? ageNow : null, iSince409g >= 0 ? rw[iSince409g] : '');
  };
  var iSpouseG = idx("SpouseId");   // engine.339 — a spouse on the ledger is a parent too; both inside the window
  // infrastructure.22: Status, LifeHistory and LastUpdated are written unguarded below (and in applyMilestone_);
  // a missing column made row[-1] = ... a silent loss. Refused by name before any row moves.
  var mustCols22 = { Status: iStatus, LifeHistory: iLife, LastUpdated: iLastU };
  var absent22 = [];
  for (var mk22 in mustCols22) if (mustCols22.hasOwnProperty(mk22) && mustCols22[mk22] < 0) absent22.push(mk22);
  if (absent22.length) throw new Error('runGenerationalEngine_: Simulation_Ledger missing ' + absent22.join(', '));

  // LifeHistory_Log handle removed S204 B2 — appends route through queueAppendIntent_.
  var cycle = (ctx.summary && ctx.summary.cycleId) || (ctx.config && ctx.config.cycleCount) || 0;

  ctx._rng = initRng_(ctx, cycle);

  // 52 cycles = 1 year
  var simYear = simYearOf_(ctx, cycle);

  // Calendar context (normalize season for comparisons)
  var calendarContext = {
    holiday: (ctx.summary && ctx.summary.holiday) || "none",
    holidayPriority: (ctx.summary && ctx.summary.holidayPriority) || "none",
    isFirstFriday: !!(ctx.summary && ctx.summary.isFirstFriday),
    isCreationDay: !!(ctx.summary && ctx.summary.isCreationDay),
    sportsSeason: (ctx.summary && ctx.summary.sportsSeason) || "off-season",
    season: ((ctx.summary && ctx.summary.season) || "unknown").toString().toLowerCase(),
    month: (ctx.summary && ctx.summary.month) || 0
  };
  ctx.generationalCalendarContext = calendarContext;

  ctx.summary.generationalEvents = [];

  // engine.65 (S323): heritage tier unlock — members of a heritage line carry
  // better birth odds (an on-camera family compounds). Phase 4 runs before
  // Phase 5 updates the ledger, so this reads LAST cycle's Heritage_Ledger —
  // durable tier state, which is the correct read. One sheet read per cycle.
  ctx._heritageTierByPop = (typeof heritageTierByPop_ === 'function' && ctx.ss) ?
    heritageTierByPop_(ctx.ss) : {};

  var limits = getSeasonalLimits_(calendarContext);

  var counts = {
    graduations: 0,
    weddings: 0,
    births: 0,
    promotions: 0,
    retirements: 0,
    deaths: 0,
    recoveries: 0,
    deteriorations: 0
  };

  var updatedRows = {};

  // engine.369 Task 3: the citizens already Retired come onto retirement terms at the one Cycle the dial names,
  // before the event loop (so a row retired by the die this Cycle is not in it; its cells come from the event).
  var catchUp = runRetireeCatchUp_(ctx, catchUpDials, {
    pop: iPopID, status: iStatus, life: iLife, lastU: iLastU, first: iFirst, last: iLast, hood: iNeighborhood,
    tier: iTier, clock: iClock, econ: idx("EconomicProfileKey"), income: iIncomeRet, employer: iEmpRet,
    former: iFormerEmp, role: iRoleRet, stage: iStageRet, tags: iSkillTags
  }, cycle, calendarContext);
  for (var cu = 0; cu < catchUp.rows.length; cu++) updatedRows[catchUp.rows[cu]] = true;
  if (catchUp.ran) {
    ctx.summary.retireeCatchUp = catchUp.counts;
    Logger.log('engine.369 Task 3 catch-up C' + cycle + ': ' + JSON.stringify(catchUp.counts));
  }

  // ── engine.70 W-3 (S327): heat-wave health entry ─────────────────────────
  // A salient heat_wave (applyWeatherModel PART 13, Phase 2) hospitalizes 1-2
  // vulnerable citizens — Mike taste-call (a): RARE, a hospitalization stays a
  // real story. Chaos-igniter class (chaosCarsEngine engine.67 step 8): the
  // crisis enters the REAL health lifecycle — Status flips here, and this same
  // engine's processHealthLifecycle_ takes over from next cycle. Guards match
  // the chaos block: ''/active/recovering/retired flip (engine.369 Cut 3: a retiree
  // is admitted too — PriorStatus carries Retired back at discharge). Victims: seniors 70+, hottest
  // hoods preferred, drawn via engine rng (deterministic).
  var heatEv = null;
  var wEvts = (ctx.summary && ctx.summary.weatherEvents) || [];
  for (var whe = 0; whe < wEvts.length; whe++) {
    if (wEvts[whe].type === 'heat_wave' && wEvts[whe].salient) { heatEv = wEvts[whe]; break; }
  }
  if (heatEv && iStatus >= 0 && iBirthYear >= 0) {
    var heatHoodSet = {};
    for (var hhs = 0; hhs < (heatEv.hoods || []).length; hhs++) heatHoodSet[heatEv.hoods[hhs]] = true;
    var heatCands = [], heatCandsHood = [];
    for (var hr = 0; hr < rows.length; hr++) {
      var hRow = rows[hr];
      var hStatus = String(hRow[iStatus] || '').trim().toLowerCase();
      // engine.369 Cut 3 (builder 2026-12-06: "like any adult"): a retiree is hit by the heat like anyone 70+. The
      // admission carries PriorStatus Retired, and discharge returns them to it (engine.283) — the old worry
      // ("overwriting it would resurrect their career") is gone.
      if (hStatus !== '' && hStatus !== 'active' && hStatus !== 'recovering' && hStatus !== 'retired' && hStatus !== 'unemployed') continue; // engine.390: the heat reaches the out of work
      var hBirth = Number(hRow[iBirthYear]);
      if (!hBirth || (simYear - hBirth) < 70) continue;
      heatCands.push(hr);
      if (iNeighborhood >= 0 && heatHoodSet[hRow[iNeighborhood]]) heatCandsHood.push(hr);
    }
    var heatPool = heatCandsHood.length ? heatCandsHood : heatCands;
    var heatHits = Math.min(heatPool.length, 1 + (chance_(ctx, 0.35) ? 1 : 0));
    for (var hv = 0; hv < heatHits; hv++) {
      var pickIdx = Math.floor(rand_(ctx) * heatPool.length);
      var vr = heatPool.splice(pickIdx, 1)[0];
      var vRow = rows[vr];
      var vPop = vRow[iPopID];
      var vName = ((vRow[iFirst] || '') + ' ' + (vRow[iLast] || '')).toString().trim();
      var vHood = iNeighborhood >= 0 ? (vRow[iNeighborhood] || '') : '';
      var vAge = simYear - Number(vRow[iBirthYear]);
      // A recovering victim is re-escalated inside an open care episode —
      // a transition, not a fresh intake (engine.254 invariant E).
      var vPrior = String(vRow[iStatus] || '').trim();
      var vIntake = vPrior.toLowerCase() !== 'recovering';
      vRow[iStatus] = 'hospitalized';
      if (iStatusStart >= 0) vRow[iStatusStart] = cycle;
      // Human prose, never the machine tag — HealthCause feeds death prose
      // verbatim and a non-empty value skips the operator cause queue (the
      // cause here is known). Same rule as the chaos S325 sweep catch.
      if (iHealthCause >= 0 && !vRow[iHealthCause]) {
        vRow[iHealthCause] = 'heat exhaustion during the heat wave';
      }
      ctx.summary.generationalEvents.push(applyMilestone_(
        ctx, vRow, iLife, iLastU,
        { type: 'health', tag: 'Hospitalized',
          description: 'was hospitalized with heat exhaustion, ' + vAge +
            ', as the heat wave gripped ' + (vHood || 'the city') },
        vName, vPop, vHood, cycle, calendarContext
      ));
      ctx.summary.hospitalEvents = ctx.summary.hospitalEvents || [];
      ctx.summary.hospitalEvents.push({
        popId: vPop, name: vName, neighborhood: vHood,
        cause: iHealthCause >= 0 ? (vRow[iHealthCause] || '') :
          (vIntake ? 'heat exhaustion during the heat wave' : ''),
        from: vPrior, to: 'hospitalized', cycle: cycle,
        priorStatus: vIntake ? vPrior : '',
        kind: vIntake ? 'intake' : 'transition',
        intakeType: vIntake ? 'heat' : '', sourceSystem: vIntake ? 'heat-wave' : '',
        sourceEventId: vIntake ? 'heat-wave:C' + cycle + ':heat:' + vPop : ''
      });
      if (!ctx.summary.storyHooks) ctx.summary.storyHooks = [];
      ctx.summary.storyHooks.push({
        hookType: 'CITIZEN_HOSPITALIZED', severity: 6, priority: 5,
        description: vName + ' (' + vAge + ') — hospitalized with heat exhaustion in ' + (vHood || 'Oakland'),
        cycleGenerated: cycle, neighborhood: vHood, domain: 'HEALTH',
        text: 'was hospitalized with heat exhaustion during the heat wave'
      });
      // Coupled hit rides the story surface with the POPID attached — on top
      // of the hood-scope heat-wave ripple the model emitted at Phase 2.
      if (typeof recordRipple_ === 'function') {
        recordRipple_(ctx, {
          causeType: 'weather-event',
          causeId: 'heat-wave-c' + cycle,
          causeDetail: vName + ' (' + vAge + ') hospitalized with heat exhaustion in ' + (vHood || 'Oakland'),
          effectType: 'heat-wave-health',
          targetScope: 'citizen',
          targetIds: [String(vPop)],
          neighborhood: vHood,
          magnitude: 0.05,
          duration: 1,
          sourceEngine: 'generationalEventsEngine'
        });
      }
      rows[vr] = vRow;
      updatedRows[vr] = true;
      counts.deteriorations++;
    }
    if (heatHits > 0) ctx.ledger.dirty = true;
  }
  // ── end engine.70 W-3 heat block ─────────────────────────────────────────

  var popRow339 = null; // engine.339: POPID -> row, built the first time a birth roll meets a spouse on the ledger
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];

    var popId = row[iPopID];
    var ledgerStatus = String(row[iStatus] || '').trim();
    var status = (ledgerStatus || "active").toLowerCase();
    var birthYear = Number(row[iBirthYear]) || 0;
    var tier = Number(row[iTier]) || 0;
    var mode = row[iClock] || "ENGINE";
    var tierRole = iTierRole >= 0 ? (row[iTierRole] || "") : "";
    var civFlag = iCIV >= 0 ? (row[iCIV] || "").toString().toLowerCase().trim() : "";
    var lifeHistory = row[iLife] ? row[iLife].toString() : "";
    var neighborhood = iNeighborhood >= 0 ? (row[iNeighborhood] || "") : "";

    var statusStartCycle = iStatusStart >= 0 ? (Number(row[iStatusStart]) || 0) : 0;
    var healthCause = iHealthCause >= 0 ? (row[iHealthCause] || "") : "";
    var statusDuration = statusStartCycle > 0 ? (cycle - statusStartCycle) : 0;

    // engine.64c (S323, Mike ruling S322): Traded left the city, pending never
    // arrived — neither draws life events. Retired stay (they live here).
    if (status === "deceased" || status === "inactive" ||
        status === "traded" || status === "pending") continue;

    var age = birthYear ? (simYear - birthYear) : 0;
    var name = ((row[iFirst] || "") + " " + (row[iLast] || "")).trim();

    // engine.302: the year a citizen turns 18, youth reads single — every row past the skip list
    // above, before the health branch (a hospitalized 18-year-old turns too) and the mode gate.
    if (youthComesOfAge_(row, iMarital, birthYear, age)) updatedRows[r] = true;

    // HEALTH STATUS LIFECYCLE — runs for ALL modes (engine.52 A1): a citizen
    // in hospital transitions every cycle regardless of clock mode; the mode
    // gate below only guards new-milestone generation.
    if (status === "hospitalized" || status === "critical" || status === "recovering" ||
        status === "injured" || status === "serious-condition") {
      // Admitted this Cycle (chaos ambulance at Phase 4, heat wave above): the
      // first health roll is next week, same as an ordinary-health admission —
      // the emergency is this week's event, the outcome lands after it
      // (builder ruling 2026-09-29, engine.254).
      if (statusStartCycle === cycle) continue;
      var healthResult = processHealthLifecycle_(
        ctx, popId, name, status, statusDuration, age, tier,
        healthCause, neighborhood, cycle, calendarContext
      );

      if (healthResult) {
        // engine.283: the health engine's 'active' is the discharge; the carried
        // PriorStatus (Retired, Active…) replaces it, so key cleanup on the flag.
        var discharged = healthResult.newStatus === 'active';
        if (discharged) {
          // engine.390 (step 3, re-review §2.4): checked on the row here — the helper has no row — an out-of-work
          // citizen whose prior Status reads active or blank goes home Unemployed, not Active.
          healthResult.newStatus = restoreStatusFor_(hospitalPriorStatusForDischarge_(ctx, popId), row, unemploymentCols_(header)) || 'active';
        }
        // The ledger cell carries the canonical `Active`; the event payload keeps its own case.
        row[iStatus] = String(healthResult.newStatus).trim().toLowerCase() === 'active' ?
          'Active' : healthResult.newStatus;

        // engine.102 W4 — legacy tracked citizens with a blank HealthCause
        // (pre-W4 admissions) get a cause stamped at their next transition,
        // keyed to their current status class; backfilled to the ledger row so
        // the Phase 10 persist and the operator queue both see it.
        if (!healthCause) {
          var causeClass102 = (status === 'injured') ? 'injured' :
                              (status === 'serious-condition') ? 'serious-condition' : 'hospitalized';
          healthCause = buildAdmissionCause_(ctx, causeClass102, null, calendarContext, works409g(row, age));
          if (iHealthCause >= 0) row[iHealthCause] = healthCause;
        }

        // engine.52 B1 — every health-status transition lands in ctx.summary
        // for the Phase 10 Hospital_Ledger persist. No sheet writes here.
        ctx.summary.hospitalEvents = ctx.summary.hospitalEvents || [];
        ctx.summary.hospitalEvents.push({
          popId: popId, name: name, neighborhood: neighborhood,
          cause: healthCause,
          from: status, to: healthResult.newStatus, cycle: cycle,
          kind: 'transition', intakeType: '', sourceSystem: '', sourceEventId: ''
        });

        if (healthResult.newStatus !== status) {
          var carriedIncomeHit = hospitalIncomeHit_(status, statusStartCycle, row[iLife]);
          var continuesHospital = healthResult.newStatus === 'hospitalized' || healthResult.newStatus === 'critical';
          row[iLife] = setHospitalIncomeState_(row[iLife], continuesHospital ? cycle : 0,
            continuesHospital ? carriedIncomeHit : 0);
          if (iStatusStart >= 0) {
            row[iStatusStart] = (discharged ||
              !(['hospitalized', 'critical', 'recovering', 'injured', 'serious-condition'].indexOf(
                String(healthResult.newStatus).toLowerCase()) >= 0)) ? "" : cycle;
          }
        }

        if (discharged && iHealthCause >= 0) {
          row[iHealthCause] = "";
        }

        var transitionEvent = applyMilestone_(
          ctx, row, iLife, iLastU, healthResult, name, popId,
          neighborhood, cycle, calendarContext
        );
        ctx.summary.generationalEvents.push(transitionEvent);

        if (discharged) counts.recoveries++;
        if (healthResult.newStatus === "deceased") counts.deaths++;
        if (healthResult.newStatus === "critical") counts.deteriorations++;

        if (healthResult.newStatus === "deceased") {
          triggerDeathCascade_(ctx, popId, name, tier, tierRole, neighborhood, cycle, calendarContext);
        }

        updatedRows[r] = true;
      }

      continue;
    }

    // Mode gate — new milestones only fire for ENGINE/CIVIC citizens
    // (health lifecycle above deliberately runs before this, engine.52 A1).
    if (mode !== "ENGINE" && mode !== "CIVIC") continue;

    // engine.32 T5 — prime the per-ctx dial-band cache from the row (phase04
    // runs before citizenLookup exists); check*_ fns read it via (ctx, popId).
    getCitizenDialBands_(ctx, popId, iDialState >= 0 ? (row[iDialState] || "") : "");

    // REGULAR MILESTONE CHECKS (active citizens)

    if (counts.graduations < limits.graduations && birthYear) {
      var gradResult = checkGraduation_(ctx, popId, age, lifeHistory, tier, calendarContext);
      if (gradResult) {
        // Education loop (S409): the event WRITES the credential — one writer,
        // one cell. applyMilestone_ appends the single LifeHistory line.
        if (iEducationLevel >= 0) {
          var earned = graduationCredential_(row[iEducationLevel], iSchoolQuality >= 0 ? row[iSchoolQuality] : '', iSkillTags >= 0 ? row[iSkillTags] : '', graduationFourYearAt);
          if (earned) { row[iEducationLevel] = earned; gradResult.credential = earned; }
        }
        ctx.summary.generationalEvents.push(applyMilestone_(
          ctx, row, iLife, iLastU, gradResult, name, popId, neighborhood, cycle, calendarContext
        ));
        updatedRows[r] = true;
        counts.graduations++;
      }
    }

    // engine.57 P4: household presence is a causal input on family fates
    var hasHousehold = iHouseholdId >= 0 && String(row[iHouseholdId] || "").trim() !== "";

    // engine.74 (S328, Mike-direct): household TYPE joins the causal inputs.
    // Lazy one-read map HouseholdId -> type, cached on ctx for the cycle.
    if (!ctx._hhTypeById74) {
      ctx._hhTypeById74 = {};
      try {
        var hhS74 = ctx.ss.getSheetByName("Household_Ledger");
        if (hhS74) {
          var hv74 = hhS74.getDataRange().getValues();
          var h074 = hv74[0];
          var cId74 = h074.indexOf("HouseholdId"), cTy74 = h074.indexOf("HouseholdType"), cSt74 = h074.indexOf("Status");
          for (var hz = 1; hz < hv74.length; hz++) {
            if (String(hv74[hz][cSt74] || "").toLowerCase() !== "dissolved" && hv74[hz][cId74]) {
              ctx._hhTypeById74[String(hv74[hz][cId74]).trim()] = String(hv74[hz][cTy74] || "").toLowerCase();
            }
          }
        }
      } catch (e74) { Logger.log("hhTypeById74: " + e74); }
    }
    var hhType74 = hasHousehold ? (ctx._hhTypeById74[String(row[iHouseholdId]).trim()] || "") : "";

    // engine.57 P5 (Mike-direct): "marriage comes from bonds not events."
    // The dice-wedding path is RETIRED — checkWedding_ married citizens to
    // nobody (0 romantic bonds ever existed to name a spouse). Weddings now
    // fire in bondEngine when a grown romance crosses MARRIAGE_THRESHOLD.
    // checkWedding_ retained below for reference, no caller.

    // engine.339 (builder 2026-11-20): "no one over 40 would have a newborn , no one under 21 can have a kid" — a
    // spouse on the ledger outside 21..AGE_RANGES.BIRTH.max blocks the couple's birth (an off-camera spouse has no age)
    var spouseFits339 = true;
    var spPop339 = iSpouseG >= 0 ? (String(row[iSpouseG] || "").match(/POP-\d+/) || [""])[0] : "";
    if (spPop339) {
      if (!popRow339) { popRow339 = {}; for (var pr339 = 0; pr339 < rows.length; pr339++) if (rows[pr339]) popRow339[String(rows[pr339][iPopID]).trim()] = rows[pr339]; }
      var spBY339 = popRow339[spPop339] ? (Number(popRow339[spPop339][iBirthYear]) || 0) : 0;
      if (spBY339) spouseFits339 = (simYear - spBY339) >= BIRTH_COPARENT_MIN_AGE && (simYear - spBY339) <= AGE_RANGES.BIRTH.max;
    }
    if (counts.births < limits.births && birthYear && spouseFits339) {
      var maritalNow = iMarital >= 0 ? (row[iMarital] || "").toString().toLowerCase().trim() : "";
      var birthResult = checkBirth_(ctx, popId, age, lifeHistory, calendarContext, hasHousehold, maritalNow, hhType74);
      if (birthResult) {
        ctx.summary.generationalEvents.push(applyMilestone_(
          ctx, row, iLife, iLastU, birthResult, name, popId, neighborhood, cycle, calendarContext
        ));
        // engine.57 P6 (reverses S248, Mike-direct S318): a birth creates a
        // REAL citizen row — age 0, income 0, in the parents' household.
        if (iNumChildren >= 0) row[iNumChildren] = (Number(row[iNumChildren]) || 0) + 1;
        createChildRow_(ctx, r, cycle);
        triggerBirthCascade_(ctx, popId, name, neighborhood, cycle, calendarContext);
        updatedRows[r] = true;
        counts.births++;
      }
    }

    // engine.57 P6 — single motherhood: rare, a true slice of a population
    // (Mike-direct). An unmarried woman without a household: a birth both
    // creates the child AND forms her family household. Physics-rare, no cap.
    // engine.74 (S328, Mike-direct): an ESTABLISHED solo woman (engine.73
    // solo household) is also eligible — at 2x the rare base (stability
    // supports the choice; still ~0.1%/cycle). Her child joins her existing
    // household (createChildRow_ inherits HouseholdId + updates members;
    // the P8 reconciler retypes it 'family' on composition).
    var soloEstablished74 = hasHousehold && hhType74 === "solo";
    if (counts.births < limits.births && birthYear && (!hasHousehold || soloEstablished74) &&
        iGenderCol >= 0 && (row[iGenderCol] || "").toString().toLowerCase() === "female") {
      var mar2 = iMarital >= 0 ? (row[iMarital] || "").toString().toLowerCase().trim() : "";
      if (mar2 === "single" && age >= AGE_RANGES.BIRTH.min && age <= AGE_RANGES.BIRTH.max) {
        var smDials = getCitizenDialBands_(ctx, popId);
        var smChance = 0.0005 * (smDials ? smDials.familyFreq : 1) * (soloEstablished74 ? 2 : 1);
        if (chance_(ctx, smChance)) {
          var smHH = soloEstablished74 ? String(row[iHouseholdId]).trim() : formSingleParentHousehold_(ctx, r, cycle);
          if (smHH) {
            if (iNumChildren >= 0) row[iNumChildren] = (Number(row[iNumChildren]) || 0) + 1;
            createChildRow_(ctx, r, cycle);
            ctx.summary.generationalEvents.push(applyMilestone_(
              ctx, row, iLife, iLastU,
              { type: "birth", description: "welcomed a child, beginning a family of her own", tag: "Birth", season: calendarContext.season },
              name, popId, neighborhood, cycle, calendarContext
            ));
            updatedRows[r] = true;
            counts.births++;
          }
        }
      }
    }

    // ENGINE_REPAIR Row 24 (c) — RETIRED S327: the phase04 promotion dice
    // rolled a [Promotion] LifeHistory tag with NO structural effect (the
    // "vacuum event" — CareerStage/Income never moved; phase05 owns those and
    // would clobber any write from here). Real promotions now stamp their own
    // narrative in the owning engine (educationCareerEngine
    // updateCareerProgression_ → stampPromotion_) at the moment CareerStage
    // actually advances. checkPromotion_/triggerPromotionCascade_ retained
    // uncalled for reversibility.
    // if (counts.promotions < limits.promotions && birthYear) {
    //   var promoResult = checkPromotion_(ctx, popId, age, lifeHistory, tier, tierRole, calendarContext);
    //   if (promoResult) {
    //     ctx.summary.generationalEvents.push(applyMilestone_(
    //       ctx, row, iLife, iLastU, promoResult, name, popId, neighborhood, cycle, calendarContext
    //     ));
    //     triggerPromotionCascade_(ctx, popId, promoResult, cycle);
    //     updatedRows[r] = true;
    //     counts.promotions++;
    //   }
    // }

    // engine.377 agy fold (2026-12-07): only an Active citizen retires. A Retired row with no [Retirement]
    // line (23 eligible on the C118 snapshot) rolled again, burned the one-a-Cycle slot and could open a
    // power-vacuum arc; a detained one got the line without the status and custody release put Active back.
    // engine.390 (U6, builder 2026-12-09 "Yes, same odds"): an Unemployed citizen rolls retirement like an Active one.
    var wasUnemployed390 = status === "unemployed";
    if ((status === "active" || wasUnemployed390) && counts.retirements < limits.retirements && birthYear && civFlag.charAt(0) !== "y") {
      var retireResult = checkRetirement_(ctx, popId, age, lifeHistory, tier, calendarContext);
      if (retireResult) {
        // engine.377 (builder 2026-12-05: "if they retire their events should fire as a retired citizen"):
        // the event sets Status the way the death branch below sets 'deceased' — the form the live Retired
        // rows carry ("Retired"; RoleType, employer and CareerStage kept). Only from blank / Active: a
        // detained citizen keeps 'detained' (judicialLifecycle restores its own PriorStatus at release), and
        // health statuses never reach here. The locals refresh so a same-Cycle admission below carries
        // Retired as its PriorStatus (discharge then returns them to Retired, not Active).
        retireResult.newStatus = (status === "active" || wasUnemployed390) ? "Retired" : null; // engine.390 (agy §7.1): both doors
        ctx.summary.generationalEvents.push(applyMilestone_(
          ctx, row, iLife, iLastU, retireResult, name, popId, neighborhood, cycle, calendarContext
        ));
        if (retireResult.newStatus && iStatus >= 0) {
          row[iStatus] = "Retired";
          ledgerStatus = "Retired";
          status = "retired";
          // engine.390 (U6): the pension is priced from LastPay — the pay before the job ended — never the benefit or
          // the 0 after it; the out-of-work columns clear (they are retired now, not looking).
          var ux390r = unemploymentCols_(header);
          var base390r = unemployedPensionBase_(row, ux390r);
          if (base390r !== null && iIncomeRet >= 0) row[iIncomeRet] = base390r;
          if (base390r !== null) { row[ux390r.since] = ''; row[ux390r.lastPay] = ''; }
          applyRetirementLife_(ctx, row, tier, {
            income: iIncomeRet, employer: iEmpRet, former: iFormerEmp, role: iRoleRet, stage: iStageRet, clock: iClock, econ: idx("EconomicProfileKey")
          });
        }
        triggerRetirementCascade_(ctx, popId, name, tierRole, neighborhood, cycle, calendarContext);
        updatedRows[r] = true;
        counts.retirements++;
      }
    }

    if (counts.deaths < limits.deaths && birthYear) {
      var deathResult = checkDeath_(ctx, popId, age, lifeHistory, tier, calendarContext);
      if (deathResult) {
        ctx.summary.generationalEvents.push(applyMilestone_(
          ctx, row, iLife, iLastU, deathResult, name, popId, neighborhood, cycle, calendarContext
        ));
        row[iStatus] = "deceased";
        triggerDeathCascade_(ctx, popId, name, tier, tierRole, neighborhood, cycle, calendarContext);
        updatedRows[r] = true;
        counts.deaths++;
      }
    }

    // engine.254 Task 4 review: a citizen who died above is not admitted below —
    // the admission would overwrite 'deceased' after the death cascade fired.
    if (row[iStatus] === "deceased") continue;

    var healthResult2 = checkHealthEvent_(ctx, popId, age, lifeHistory, calendarContext, neighborhood);
    if (healthResult2) {
      var admitStatus = null;
      if (healthResult2.severity === "severe") {
        // Severe events enter the state machine; HealthCause stays blank for
        // the Health_Cause_Queue operator loop to fill (engine.52 A3).
        admitStatus = "hospitalized";
      } else if (healthResult2.severity === "moderate" && chance_(ctx, 0.3)) {
        // engine.52 A3 — a slice of moderate events also becomes a tracked
        // condition: injuries skew young, serious conditions skew old.
        admitStatus = (age >= 60 || chance_(ctx, 0.35)) ? "serious-condition" : "injured";
      }

      // engine.52 C125 texture fix — a tracked admission's log line must match
      // its status; moderate otherwise draws from the minor pool ("dealt with
      // a minor health concern" on an injured citizen).
      if (admitStatus === "injured") {
        healthResult2.description = pick_(ctx, [
          "was injured and is recovering under medical care",
          "suffered an injury that required medical attention",
          "was hurt in an accident and is being treated"
        ]);
      } else if (admitStatus === "serious-condition") {
        healthResult2.description = pick_(ctx, [
          "was diagnosed with a serious medical condition",
          "is under medical care for a serious condition",
          "was placed under care after a worrying diagnosis"
        ]);
      }

      var carePriorStatus = admitStatus ?
        (status === 'detained' ? judicialPriorStatusForCare_(ctx, popId, ledgerStatus) : ledgerStatus) : '';
      ctx.summary.generationalEvents.push(applyMilestone_(
        ctx, row, iLife, iLastU, healthResult2, name, popId, neighborhood, cycle, calendarContext
      ));

      if (admitStatus) {
        var works409Admit = works409g(row, age); // engine.409: read before the admission overwrites Status
        row[iStatus] = admitStatus;
        if (iStatusStart >= 0) row[iStatusStart] = cycle;

        // engine.102 W4 (Task 7) — stamp a known cause at admission instead of
        // leaving it blank for the operator queue (criterion 5; the queue flow
        // was retired 2026-09-09 with healthCauseIntake.js — causes are
        // engine-written, period).
        var cause102 = buildAdmissionCause_(ctx, admitStatus, healthResult2, calendarContext, works409Admit);
        if (iHealthCause >= 0 && !row[iHealthCause]) row[iHealthCause] = cause102;

        // engine.52 B1 — new admissions land in ctx.summary alongside
        // lifecycle transitions for the Phase 10 Hospital_Ledger persist.
        ctx.summary.hospitalEvents = ctx.summary.hospitalEvents || [];
        ctx.summary.hospitalEvents.push({
          popId: popId, name: name, neighborhood: neighborhood,
          cause: iHealthCause >= 0 ? (row[iHealthCause] || cause102) : cause102,
          // Pre-admit life-state (retired stays retired) — the carrier the
          // Task 6 care-exit restore reads until Task 8 persists one.
          from: ledgerStatus, to: admitStatus, cycle: cycle,
          priorStatus: carePriorStatus,
          kind: 'intake', intakeType: admitStatus === 'injured' ? 'injury' : 'illness',
          sourceSystem: 'health-engine',
          sourceEventId: 'health-engine:C' + cycle + ':' + (admitStatus === 'injured' ? 'injury' : 'illness') + ':' + popId
        });
      }

      updatedRows[r] = true;
    }
  }

  var updatedCount = 0;
  for (var key in updatedRows) if (updatedRows.hasOwnProperty(key)) updatedCount++;

  // Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  if (updatedCount > 0) {
    ctx.ledger.dirty = true;
  }

  generateGenerationalSummary_(ctx);

  Logger.log(
    "runGenerationalEngine_ v2.4: " + ctx.summary.generationalEvents.length +
    " events | Recoveries: " + counts.recoveries +
    " | Deaths: " + counts.deaths
  );
}

// ============================================================
// HEALTH STATUS LIFECYCLE (normalized weighted outcomes)
// ============================================================

function processHealthLifecycle_(ctx, popId, name, currentStatus, duration, age, tier, cause, neighborhood, cycle, cal) {
  var transitions = HEALTH_TRANSITIONS[currentStatus];
  if (!transitions) return null;

  var bracket;
  if (duration <= 2) bracket = "short";
  else if (duration <= 4) bracket = "medium";
  else bracket = "long";

  var probs = transitions[bracket] || transitions["long"] || transitions["short"];
  if (!probs) return null;

  var ageMod = 1.0;
  if (age >= 70) ageMod = 1.3;
  if (age >= 80) ageMod = 1.5;

  var tierMod = 1.0;
  if (tier <= 2) tierMod = 0.8;

  var seasonMod = 1.0;
  if (cal.season === "winter") seasonMod *= 1.1;
  if (STRESS_HOLIDAYS.indexOf(cal.holiday) >= 0) seasonMod *= 1.1;

  // Build weighted outcomes and normalize
  var outcomes = [];
  function addOutcome_(key, weight) {
    if (weight > 0) outcomes.push({ key: key, w: weight });
  }
  function pickOutcome_() {
    var total = 0;
    for (var i = 0; i < outcomes.length; i++) total += outcomes[i].w;
    if (total <= 0) return null;
    var x = rand_(ctx) * total;
    for (var j = 0; j < outcomes.length; j++) {
      if (x < outcomes[j].w) return outcomes[j].key;
      x -= outcomes[j].w;
    }
    return outcomes[0].key;
  }

  var newStatus = currentStatus;
  var description = "";
  var tag = "Health";

  if (currentStatus === "hospitalized") {
    addOutcome_("critical", probs.critical * ageMod * seasonMod * tierMod);
    addOutcome_("recovering", probs.recovering / (ageMod * tierMod));
    addOutcome_("stay", probs.stay);

    var out = pickOutcome_();
    if (!out) return null;

    if (out === "stay") {
      if (duration < 5) return null;
      // Force resolution 5+ cycles
      out = chance_(ctx, 0.55) ? "recovering" : "critical";
    }

    if (out === "critical") {
      newStatus = "critical";
      description = name + "'s condition has worsened to critical";
      tag = "Critical";
    } else {
      newStatus = "recovering";
      description = name + " is now recovering and expected to be released soon";
      tag = "Recovering";
    }
  }

  if (currentStatus === "critical") {
    addOutcome_("deceased", probs.deceased * ageMod * seasonMod);
    addOutcome_("hospitalized", probs.hospitalized / ageMod);
    addOutcome_("stay", probs.stay);

    var out2 = pickOutcome_();
    if (!out2) return null;

    if (out2 === "stay") {
      if (duration < 3) return null;
      out2 = chance_(ctx, 0.60) ? "deceased" : "hospitalized";
    }

    if (out2 === "deceased") {
      newStatus = "deceased";
      description = name + " has passed away" + (cause ? " due to complications from " + cause : "");
      tag = "Death";
    } else {
      newStatus = "hospitalized";
      description = name + " has stabilized and is no longer in critical condition";
      tag = "Stabilized";
    }
  }

  if (currentStatus === "recovering") {
    addOutcome_("hospitalized", probs.hospitalized * ageMod);
    addOutcome_("active", probs.active);
    addOutcome_("stay", probs.stay);

    var out3 = pickOutcome_();
    if (!out3) return null;

    if (out3 === "stay") {
      if (duration < 3) return null;
      out3 = "active";
    }

    if (out3 === "hospitalized") {
      newStatus = "hospitalized";
      description = name + " has suffered a setback and been readmitted";
      tag = "Setback";
    } else {
      newStatus = "active";
      description = name + " has made a full recovery and returned to their duties";
      tag = "Recovery";
    }
  }

  if (currentStatus === "injured") {
    addOutcome_("hospitalized", probs.hospitalized * ageMod);
    addOutcome_("active", probs.active);
    addOutcome_("stay", probs.stay);

    var out4 = pickOutcome_();
    if (!out4) return null;

    if (out4 === "stay") {
      if (duration < 5) return null;
      out4 = "active";
    }

    if (out4 === "hospitalized") {
      newStatus = "hospitalized";
      description = name + "'s condition has worsened and requires hospitalization";
      tag = "Hospitalized";
    } else {
      newStatus = "active";
      description = name + " has recovered from their injury and returned to their duties";
      tag = "Recovery";
    }
  }

  if (currentStatus === "serious-condition") {
    addOutcome_("critical", probs.critical * ageMod * seasonMod);
    addOutcome_("hospitalized", probs.hospitalized / (ageMod * tierMod));
    addOutcome_("stay", probs.stay);

    var out5 = pickOutcome_();
    if (!out5) return null;

    if (out5 === "stay") {
      if (duration < 5) return null;
      out5 = chance_(ctx, 0.55) ? "hospitalized" : "critical";
    }

    if (out5 === "critical") {
      newStatus = "critical";
      description = name + "'s condition has deteriorated to critical";
      tag = "Critical";
    } else {
      newStatus = "hospitalized";
      description = name + " has been stabilized and moved to hospital care";
      tag = "Stabilized";
    }
  }

  if (newStatus === currentStatus) return null;

  return {
    type: MILESTONE_TYPES.HEALTH_EVENT,
    tag: tag,
    description: description,
    newStatus: newStatus,
    previousStatus: currentStatus,
    duration: duration,
    cause: cause,
    season: cal.season
  };
}

// ============================================================
// SEASONAL LIMITS
// ============================================================

function getSeasonalLimits_(cal) {
  var limits = {
    graduations: 2,
    weddings: 1,
    births: 1,
    promotions: 2,
    retirements: 1,
    deaths: 1
  };

  if (cal.season === "spring" || cal.month === 5 || cal.month === 6) limits.graduations = 4;

  if (cal.month === 6 || cal.season === "spring" || cal.season === "summer") limits.weddings = 2;
  if (WEDDING_BOOST_HOLIDAYS.indexOf(cal.holiday) >= 0) limits.weddings = 2;

  if (cal.month === 9) limits.births = 2;
  if (cal.month === 12 || cal.month === 1) limits.retirements = 2;

  return limits;
}

// ============================================================
// MILESTONE CHECKS (same logic, but use rand_/chance_/pick_ + normalized season)
// ============================================================

// Education loop (S409): the credential a [Graduation] event confers, from
// the credential the citizen holds. Pure. Never lowers a rank; masters and
// doctorate holders still get the event line but keep their cell. Live
// plural vocabulary only (matches lib/citizenDerivation EDUCATION_LEVELS and
// every downstream exact-match: savings, courtship, settlement).
var GRADUATION_LADDER_ = {
  '': 'hs-diploma', 'none': 'hs-diploma', 'hs-dropout': 'hs-diploma',
  'Pre-K': 'hs-diploma', 'Elementary': 'hs-diploma', 'Middle School': 'hs-diploma', 'High School': 'hs-diploma',
  'some-college': 'bachelors', 'associates': 'bachelors', 'trade-cert': 'bachelors',
  'bachelor': 'masters', 'bachelors': 'masters',
  'graduate': null, 'masters': null, 'doctorate': null
};
// engine.149 (S412, builder ruling: trade-cert = associates): a citizen whose
// CURRENT field (SkillTags token 1 — engine.146 two truths) is a trade takes the
// trade certificate at the hs-diploma step instead of the school-quality draw.
// 'Trades' is the legacy catalog label (engine.145 aliases it to Construction &
// Baylight for hiring); the three field names are the SETTLE_FIELDS spellings.
var GRADUATION_TRADE_FIELDS_ = { 'Trades': 1, 'Construction & Baylight': 1, 'Port & Labor': 1, 'Transit & Infrastructure': 1 };
function graduationTradeTrack_(skillTags) {
  var first = String(skillTags || '').split('|')[0].trim();
  return !!(first && GRADUATION_TRADE_FIELDS_[first]);
}
// engine.396 Task 1: the four-year line is World_Config graduationFourYearAt (seeded 8, the value this
// function carried). A missing, blank or out-of-range cell throws by name (ADR-0015).
function graduationFourYearAt_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.graduationFourYearAt : null;
  var v = (raw == null || String(raw).trim() === '' || typeof raw === 'boolean') ? NaN : Number(raw); // a blank cell is missing, not 0
  if (!isFinite(v) || v < 0 || v > 11) {
    throw new Error('engine.396: World_Config graduationFourYearAt missing or outside 0..11 (' + raw + ') — ensureEngine396Config_ did not run (ADR-0015)');
  }
  return v;
}
function graduationCredential_(current, schoolQuality, skillTags, fourYearAt) {
  var cur = String(current || '').trim();
  if (cur === 'hs-diploma') {
    if (graduationTradeTrack_(skillTags)) return 'trade-cert';   // engine.149: the field aims the credential
    // The four-year track needs the school behind it; otherwise the associate's. The line is the caller's
    // dial read — no default here (a call without it throws rather than award on a guess).
    if (typeof fourYearAt !== 'number' || !isFinite(fourYearAt)) throw new Error('graduationCredential_: fourYearAt required (World_Config graduationFourYearAt)');
    return (Number(schoolQuality) >= fourYearAt) ? 'bachelors' : 'associates';
  }
  if (Object.prototype.hasOwnProperty.call(GRADUATION_LADDER_, cur)) return GRADUATION_LADDER_[cur];
  return null; // unknown token: record the event, never overwrite what we cannot read
}

// engine.350 (builder 2026-11-18, on the citizens a youth line had blocked: "Which ever it logical to how life
// works"): a citizen graduates once — but a first paycheck is not a commencement. Until engine.350 the youth
// engine stamped its coming-of-age texture lines [Graduation] (for that tag's dials), so a teen who drew one
// could never graduate (gap log C116 G-EC59: 12 citizens, two already in the window). Those seven sentences are
// the whole set — the youth engine writes them as Personal now — and they do not count here.
// scripts/educationTextureSign.test.js holds this list to the youth pool's coming-of-age lines.
var COMING_OF_AGE_NOT_GRADUATION_ = [
  "picked up the first paycheck and stood in the bank line like an adult",
  "sat for the senior portrait and did not recognize the adult in it",
  "stayed up past everyone talking about what comes after this",
  "got the acceptance email at lunch and let the table read it first",
  "drove alone for the first time and took the long way home on purpose",
  "signed the first lease with a co-signer and a deep breath",
  "came home for the weekend and noticed the house felt smaller"
];
function hasGraduated_(lifeHistory) {
  var lines = String(lifeHistory || "").split("\n");
  for (var i = 0; i < lines.length; i++) {
    var at = lines[i].indexOf("[Graduation]");
    if (at < 0) continue;
    if (COMING_OF_AGE_NOT_GRADUATION_.indexOf(lines[i].slice(at + 12).trim()) < 0) return true;
  }
  return false;
}

function checkGraduation_(ctx, popId, age, lifeHistory, tier, cal) {
  if (hasGraduated_(lifeHistory)) return null;
  if (age < AGE_RANGES.GRADUATION.min || age > AGE_RANGES.GRADUATION.max) return null;

  var c = 0.005;
  if (tier >= 3) c = 0.01;
  if (age >= 24 && age <= 26) c += 0.005;

  if (cal.season === "spring") c *= 3.0;
  if (cal.month === 5 || cal.month === 6) c *= 2.0;

  if (!chance_(ctx, c)) return null;

  var types = (cal.season === "spring") ? [
    "walked across the stage at their commencement ceremony",
    "graduated with their class in a joyful spring celebration",
    "received their diploma at the outdoor commencement",
    "completed their studies with the spring graduating class"
  ] : [
    "completed their university studies",
    "graduated with honors from their program",
    "finished their professional certification",
    "earned their advanced degree"
  ];

  return { type: MILESTONE_TYPES.GRADUATION, description: pick_(ctx, types), tag: "Graduation", season: cal.season };
}

// engine.57 P4 dials (Mike adjusts): household presence raises family odds
var HOUSEHOLD_MARRIAGE_BOOST = 1.5;

function checkWedding_(ctx, popId, age, lifeHistory, cal, hasHousehold) {
  if (lifeHistory.indexOf("[Wedding]") >= 0 && lifeHistory.indexOf("[Divorce]") < 0) return null;
  if (age < AGE_RANGES.WEDDING.min || age > AGE_RANGES.WEDDING.max) return null;

  var c = 0.002;
  if (hasHousehold) c *= HOUSEHOLD_MARRIAGE_BOOST; // engine.57 P4
  if (age >= 28 && age <= 35) c = 0.004;
  if (age > 40) c = 0.001;

  if (cal.month === 6) c *= 3.0;
  else if (cal.season === "spring" || cal.season === "summer") c *= 2.0;

  if (cal.holiday === "Valentine") c *= 2.5;
  if (cal.holiday === "NewYearsEve") c *= 1.5;

  var bonds = getCitizenBondsFromStorage_(ctx, popId);
  var romanticBond = null;
  for (var i = 0; i < bonds.length; i++) {
    if (bonds[i].bondType === "romantic") { romanticBond = bonds[i]; break; }
  }
  if (romanticBond) c += 0.01;

  // engine.32 T5 — Family dial biases marriage odds (0.5..1.5; null -> base rate)
  var dialBands = getCitizenDialBands_(ctx, popId);
  if (dialBands) c *= dialBands.familyFreq;

  if (!chance_(ctx, c)) return null;

  var descriptions;
  if (cal.month === 6) {
    descriptions = [
      "celebrated a beautiful summer wedding",
      "tied the knot in a summer ceremony",
      "married their sweetheart in a summer garden wedding"
    ];
  } else if (cal.season === "spring") {
    descriptions = [
      "celebrated their wedding amid spring blossoms",
      "married in a beautiful spring ceremony",
      "exchanged vows in a springtime celebration"
    ];
  } else {
    descriptions = [
      "celebrated their wedding with close friends and family",
      "entered into a committed partnership",
      "tied the knot in an intimate ceremony"
    ];
  }

  return {
    type: MILESTONE_TYPES.WEDDING,
    description: pick_(ctx, descriptions),
    tag: "Wedding",
    spouseId: romanticBond ? (romanticBond.citizenA === popId ? romanticBond.citizenB : romanticBond.citizenA) : null,
    season: cal.season
  };
}

function checkBirth_(ctx, popId, age, lifeHistory, cal, hasHousehold, marital, hhType) {
  // engine.57 P4 (Mike verbatim): "no kid is born unless there is a household"
  if (!hasHousehold) return null;
  if (age < AGE_RANGES.BIRTH.min || age > AGE_RANGES.BIRTH.max) return null;
  // engine.57 P6: the LEDGER is the truth (D5) — married per MaritalStatus,
  // not a [Wedding] text scan (legacy/backfilled couples carry no tag).
  if (marital !== "married") return null;

  var childMatches = lifeHistory.match(/\[Birth\]/g);
  var childCount = childMatches ? childMatches.length : 0;
  if (childCount >= 3) return null;

  var c = 0.003 - (childCount * 0.001);
  if (age >= 28 && age <= 35) c += 0.002;
  if (age > 38) c -= 0.001;

  // engine.74 (S328, Mike-direct): kids thrive in 2-parent households —
  // a family-type household (children already home) leans against the
  // child-count decay. Sibling continuity, odds only; the dice still speak.
  if (hhType === "family") c *= 1.25;

  if (cal.month === 9) c *= 2.0;
  if (cal.month >= 7 && cal.month <= 10) c *= 1.3;

  // engine.32 T5 — Family dial biases birth odds (0.5..1.5; null -> base rate)
  var dialBands = getCitizenDialBands_(ctx, popId);
  if (dialBands) c *= dialBands.familyFreq;

  // engine.65 (S323) — heritage tier unlock: a line member's odds of children
  // scale with the line's standing (Founding 1.15x .. Dynasty 1.6x). Odds
  // modifier only — the dice still speak (SIM_DOCTRINE rule 2).
  var hTier = ctx._heritageTierByPop && ctx._heritageTierByPop[popId];
  if (hTier && typeof HERITAGE_BIRTH_MULT !== 'undefined' && HERITAGE_BIRTH_MULT[hTier]) {
    c *= HERITAGE_BIRTH_MULT[hTier];
  }

  // engine.286 N31: a stated CHILD aim weights this citizen's chance by the climb odds, before the
  // floor (1 with no aim, a blocked aim, or Phase5-Maneuver not run). The draw is the same one.
  if (typeof maneuverAimFactor_ === 'function') c *= maneuverAimFactor_(ctx, popId, 'child', 'child');

  if (c < 0.0005) c = 0.0005;
  if (!chance_(ctx, c)) return null;

  var descriptions = [
    "welcomed a new child into their family",
    "became a parent for the " + getOrdinal_(childCount + 1) + " time",
    "celebrated the birth of their child"
  ];

  return {
    type: MILESTONE_TYPES.BIRTH,
    description: pick_(ctx, descriptions),
    tag: "Birth",
    childNumber: childCount + 1,
    season: cal.season
  };
}

// ════════════════════════════════════════════════════════════════════════════
// engine.57 P6 — BIRTHS CREATE PEOPLE (reverses S248, Mike-direct S318)
// ════════════════════════════════════════════════════════════════════════════

var CHILD_FIRST_NAMES = {
  male: ["Marcus", "Diego", "Elijah", "Theo", "Ravi", "Jonah", "Malik", "Owen", "Mateo", "Amir", "Felix", "Dante"],
  female: ["Amara", "Sofia", "Nia", "Iris", "Priya", "Rosa", "Maya", "Elena", "Zora", "Lucia", "Willa", "Sana"]
};

function createChildRow_(ctx, parentRowIdx, cycle) {
  // New citizen per the proven pattern (processAdvancementIntake impl #18):
  // push into ctx.ledger.rows; Phase 10 consolidated commit auto-extends.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var parent = rows[parentRowIdx];
  var iPop = idx("POPID");
  if (iPop < 0) return null;

  // next POPID — engine.90: one per-cycle counter shared by every minter
  var childId = nextPopIdLocked_(ctx);

  var rng = function() { return rand_(ctx); };   // C117 gap log: no silent 0.5 — rand_ throws without the cycle's RNG (Phase 40.3 Path 1)
  var sex = rng() < 0.5 ? "male" : "female";
  var pool = CHILD_FIRST_NAMES[sex];
  var firstName = pool[Math.floor(rng() * pool.length)];
  var lastName = idx("Last") >= 0 ? (parent[idx("Last")] || "") : "";
  var simYear = simYearOf_(ctx, cycle);
  var hood = idx("Neighborhood") >= 0 ? parent[idx("Neighborhood")] : "";
  var hhId = idx("HouseholdId") >= 0 ? String(parent[idx("HouseholdId")] || "").trim() : "";
  var parentId = parent[iPop];
  var parentName = ((idx("First") >= 0 ? parent[idx("First")] : "") + " " + lastName).trim();

  // second parent = spouse if linked (SpouseId cell is "POPID Name")
  var spouseCell = idx("SpouseId") >= 0 ? String(parent[idx("SpouseId")] || "").trim() : "";
  var spouseId = spouseCell ? (spouseCell.split(" ")[0] || "") : "";

  var newRow = new Array(header.length).fill("");
  var set = function(col, val) { var i = idx(col); if (i >= 0) newRow[i] = val; };
  set("POPID", childId);
  set("First", firstName);
  set("Last", lastName);
  set("Tier", 4);
  set("RoleType", "student");
  set("ClockMode", "ENGINE");
  set("Status", "Active");
  set("BirthYear", simYear);
  set("OrginCity", "Oakland");
  set("Neighborhood", hood);
  set("HouseholdId", hhId);
  set("MaritalStatus", "youth"); // engine.302: a minor is youth until their 18th year
  set("Gender", sex);
  set("Income", 0);
  set("NumChildren", 0);
  set("EducationLevel", "Pre-K");
  set("ParentIds", JSON.stringify(spouseId ? [parentId, spouseId] : [parentId]));
  var childStamp = "Y" + (Math.floor((cycle - 1) / 52) + 1) + "C" + (((cycle - 1) % 52) + 1);
  var bornText = "born to " + (parentName || parentId) + " in " + hood;
  set("LifeHistory", childStamp + " — [Birth] " + bornText);
  rows.push(newRow);
  ctx.ledger.dirty = true;
  // engine.359 (C117 G-EC48): the newborn's own first log row, as every other new citizen gets one
  // (checkForPromotions "Emerged into Tier-4", intake "Added to Simulation_Ledger"). Readers already
  // expect it and keep it off the parent's event (cron-saturday-run :1163, wakePerception :871/:903).
  if (typeof queueAppendIntent_ === 'function') {
    queueAppendIntent_(ctx, 'LifeHistory_Log',
      [childStamp, childId, (firstName + ' ' + lastName).trim(), 'Birth', bornText, hood, cycle],
      'generational birth (child)', 'events');
  }

  // both parents' ChildrenIds gain the child
  var iChildren = idx("ChildrenIds");
  var addChild = function(pRow) {
    if (iChildren < 0 || !pRow) return;
    var list = [];
    // infrastructure.22: a ChildrenIds cell that will not parse was overwritten with this child alone — every earlier
    // child dropped off the parent. Now the cell is left as it was and the missed link is logged (the child is still
    // born and still carries ParentIds). A blank cell still starts the list.
    try { list = JSON.parse(pRow[iChildren] || "[]"); } catch (e) {
      var kidsUnread = new Error('ChildrenIds on ' + pRow[iPop] + ' does not parse (' + e.message + ') — ' + childId +
        ' not added to it; the cell left as it was');
      if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-Generational', kidsUnread);
      else Logger.log(kidsUnread.message);
      return;
    }
    if (!Array.isArray(list)) list = [];
    list.push(childId);
    pRow[iChildren] = JSON.stringify(list);
  };
  addChild(parent);
  if (spouseId) {
    for (var s = 0; s < rows.length; s++) {
      if (rows[s][iPop] === spouseId) {
        addChild(rows[s]);
        var iNC = idx("NumChildren");
        if (iNC >= 0) rows[s][iNC] = (Number(rows[s][iNC]) || 0) + 1;
        break;
      }
    }
  }

  // household Members + type -> family; register Child slot (own-tracking
  // sheets — direct writes, same carve-out class as the rest of the engine)
  if (hhId && ctx.ss) {
    try {
      var hSheet = ctx.ss.getSheetByName("Household_Ledger");
      if (hSheet) {
        var hv = hSheet.getDataRange().getValues();
        var hh0 = hv[0];
        var cId = hh0.indexOf("HouseholdId"), cMem = hh0.indexOf("Members"), cType = hh0.indexOf("HouseholdType");
        for (var hr = 1; hr < hv.length; hr++) {
          if (hv[hr][cId] !== hhId) continue;
          var mem = [];
          // infrastructure.22: a Members cell that will not parse was overwritten with this child alone. Now that one
          // write is skipped (the cell left as it was) and logged; the HouseholdType write below runs as before.
          var memUnread = null;
          try { mem = JSON.parse(hv[hr][cMem] || "[]"); } catch (e) { memUnread = e; }
          if (memUnread) {
            var memErr = new Error('Household_Ledger Members on ' + hhId + ' does not parse (' + memUnread.message + ') — ' +
              childId + ' not added to it; the cell left as it was');
            if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-Generational', memErr);
            else Logger.log(memErr.message);
          } else {
            if (!Array.isArray(mem)) mem = [];
            mem.push(childId);
            hSheet.getRange(hr + 1, cMem + 1).setValue(JSON.stringify(mem));
          }
          if (cType >= 0) hSheet.getRange(hr + 1, cType + 1).setValue("family");
          break;
        }
      }
      var reg = ctx.ss.getSheetByName("Family_Relationships");
      if (reg) {
        var rv = reg.getDataRange().getValues();
        var r0 = rv[0];
        var rHH = r0.indexOf("HouseholdID") >= 0 ? r0.indexOf("HouseholdID") : r0.indexOf("HouseholdId");
        var childCols = [];
        for (var rc = 0; rc < r0.length; rc++) if (/^Child\d+$/i.test(String(r0[rc]))) childCols.push(rc);
        for (var rr = 1; rr < rv.length; rr++) {
          if (rv[rr][rHH] !== hhId) continue;
          for (var cc = 0; cc < childCols.length; cc++) {
            if (!String(rv[rr][childCols[cc]] || "").trim()) {
              reg.getRange(rr + 1, childCols[cc] + 1).setValue(childId + " " + firstName + " " + lastName);
              break;
            }
          }
          break;
        }
      }
    } catch (e) {
      Logger.log("createChildRow_ sheet-side: " + e);
    }
  }

  Logger.log("P6 BIRTH: " + childId + " " + firstName + " " + lastName + " -> " + (hhId || "no-household"));
  return childId;
}

function formSingleParentHousehold_(ctx, motherRowIdx, cycle) {
  // Marriage isn't the only door — a single mother forms a true household
  // (rare; the doctrine's "true slice"). Returns the new household id.
  var header = ctx.ledger.headers;
  var row = ctx.ledger.rows[motherRowIdx];
  var idx = function(n) { return header.indexOf(n); };
  var iHH = idx("HouseholdId");
  if (iHH < 0 || !ctx.ss) return null;
  var hood = idx("Neighborhood") >= 0 ? row[idx("Neighborhood")] : "";
  var income = idx("Income") >= 0 ? (Number(row[idx("Income")]) || 0) : 0;
  var popId = row[idx("POPID")];
  var name = ((idx("First") >= 0 ? row[idx("First")] : "") + " " + (idx("Last") >= 0 ? row[idx("Last")] : "")).trim();
  var hhId = "HH-" + String(cycle).padStart(4, "0") + "-F" + String(Math.floor(rand_(ctx) * 900) + 100)   /* C117 gap log: no silent 0.5 */;
  try {
    var sheet = ctx.ss.getSheetByName("Household_Ledger");
    if (!sheet) return null;
    var hHead = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var vals = {
      HouseholdId: hhId, HeadOfHousehold: popId, HouseholdType: "family",
      Members: JSON.stringify([popId]), Neighborhood: hood, HousingType: "rented",
      MonthlyRent: estimateRent_(hood, ctx),
      HousingCost: 0, HouseholdIncome: income, FormedCycle: cycle,
      DissolvedCycle: "", Status: "active", HouseholdSavings: 0
    };
    var newRow = [];
    for (var h = 0; h < hHead.length; h++) newRow.push(vals.hasOwnProperty(hHead[h]) ? vals[hHead[h]] : "");
    sheet.appendRow(newRow);
    var reg = ctx.ss.getSheetByName("Family_Relationships");
    if (reg) reg.appendRow([hhId, "", popId + " " + name, "single-parent", cycle, "active", "", "", "", "", ""]);
  } catch (e) {
    Logger.log("formSingleParentHousehold_: " + e);
    return null;
  }
  row[iHH] = hhId;
  ctx.ledger.dirty = true;
  Logger.log("P6 SINGLE-PARENT HOUSEHOLD: " + hhId + " for " + popId);
  return hhId;
}

function checkPromotion_(ctx, popId, age, lifeHistory, tier, tierRole, cal) {
  if (age < AGE_RANGES.PROMOTION.min || age > AGE_RANGES.PROMOTION.max) return null;
  if (lifeHistory.slice(-2000).indexOf("[Promotion]") >= 0) return null;

  var c = 0.002;
  if (tier === 3) c = 0.003;
  if (tier === 4) c = 0.004;
  if (tier <= 2) c = 0.001;

  if (cal.month === 1 || cal.month === 12) c *= 1.5;

  // engine.32 T5 — Drive dial biases promotion odds (0.5..1.5; null -> base rate)
  var dialBands = getCitizenDialBands_(ctx, popId);
  if (dialBands) c *= dialBands.careerFreq;

  if (!chance_(ctx, c)) return null;

  var descriptions = [
    "received a significant promotion",
    "advanced to a senior position",
    "was recognized with increased responsibilities"
  ];

  return {
    type: MILESTONE_TYPES.PROMOTION,
    description: pick_(ctx, descriptions),
    tag: "Promotion",
    previousRole: tierRole,
    season: cal.season
  };
}

function checkRetirement_(ctx, popId, age, lifeHistory, tier, cal) {
  if (lifeHistory.indexOf("[Retirement]") >= 0) return null;
  if (age < AGE_RANGES.RETIREMENT.min) return null;

  var c = 0.02;
  if (age >= 70) c = 0.05;
  if (tier >= 4) c *= 0.5;

  if (cal.month === 12) c *= 2.0;
  if (cal.month === 1) c *= 1.5;

  if (!chance_(ctx, c)) return null;

  var descriptions = [
    "announced their retirement after a long career",
    "stepped back from professional life",
    "transitioned into retirement"
  ];

  return { type: MILESTONE_TYPES.RETIREMENT, description: pick_(ctx, descriptions), tag: "Retirement", season: cal.season };
}

/**
 * engine.369 Cut 2 (builder rulings 2026-12-06 and 2026-12-08) — what a retirement changes on the row, at the
 * event, for a citizen going Active -> Retired:
 *   pension   Tier 3-4: Income <- round(last pay x share). Share is World_Config pensionShare ("40%"), or
 *             pensionShareMediaCivic for a MEDIA / CIVIC clock ("media and civic 60%"). GAME is the sports
 *             money system's ("sports already have a money system") and Tier 1-2 moves by story: both untouched.
 *             An owner's Income is re-set by applyOwnerDraw_ later this Cycle ("keeps drawing from the business").
 *   employer  FormerEmployerBizId <- the key as it stands; EmployerBizId <- blank.
 *   title     RoleType <- "Retired <title>" unless it already begins retired / former / ex-.
 *   stage     CareerStage <- retired (keeps a hospitalized retiree out of the extended-stay pay cut).
 * A missing dial throws (ADR-0015: ensureEngine369Config_ self-arms at open). Pure on the row; returns what moved.
 */
function pensionShareFor_(ctx, clockMode) {
  var mode = String(clockMode || '').trim().toUpperCase();
  var key = (mode === 'MEDIA' || mode === 'CIVIC') ? 'pensionShareMediaCivic' : 'pensionShare';
  var raw = ctx && ctx.config ? ctx.config[key] : null;
  var v = (raw == null || String(raw).trim() === '') ? NaN : Number(raw); // a blank or spaces-only cell is missing, not 0
  if (isNaN(v) || v < 0 || v > 1) throw new Error('engine.369: World_Config ' + key + ' missing or out of 0-1 — ensureEngine369Config_ did not run (ADR-0015)');
  return v;
}

function applyRetirementLife_(ctx, row, tier, ix) {
  var out = { pension: null, former: null, title: null };
  var mode = ix.clock >= 0 ? String(row[ix.clock] || '').trim().toUpperCase() : '';
  var t = Number(tier);
  // the sports layer by the same test the wealth engine uses (GAME clock or the SPORTS_OVERRIDE key)
  var sports = mode === 'GAME' || (ix.econ >= 0 && String(row[ix.econ] || '').trim() === 'SPORTS_OVERRIDE');
  if (ix.income >= 0 && !sports && t !== 1 && t !== 2) {
    var lastPay = Number(row[ix.income]) || 0;
    out.pension = lastPay > 0 ? Math.round(lastPay * pensionShareFor_(ctx, mode)) : 0;
    row[ix.income] = out.pension;
  }
  if (ix.employer >= 0 && ix.former >= 0) {
    var key = String(row[ix.employer] == null ? '' : row[ix.employer]).trim();
    if (key) row[ix.former] = key;
    row[ix.employer] = '';
    out.former = key;
  }
  if (ix.role >= 0) {
    var title = String(row[ix.role] == null ? '' : row[ix.role]).trim();
    if (title && !/^(retired|former|ex-)/i.test(title)) { row[ix.role] = 'Retired ' + title; out.title = row[ix.role]; }
  }
  if (ix.stage >= 0) row[ix.stage] = 'retired';
  return out;
}

/**
 * engine.369 Task 3 (builder rulings 1, 2, 7, 8, 9 on 2026-12-08; 12-15 on 2026-12-09) — the citizens already
 * Retired are brought onto the terms a retirement now carries, once, at the Cycle World_Config retireeCatchUpCycle
 * names. For every row with Status Retired at that fire:
 *   line      no bare Retirement line in the cell, LifeHistory_Log or LifeHistory_Archive, and no line from this pass: one quiet
 *             "[Retired] Retired from <old title>, some time back." ("no mood change": Retired is {} in the dial map;
 *             the owed-wake reader keys on the bare Retirement tag only, so it wakes no one)
 *   employer  a non-blank key moves to FormerEmployerBizId and blanks — not on a retireeKeepsJob row
 *   title     "Retired <title>" unless it already begins retired / former / ex- — not on a retireeKeepsJob row
 *   pension   Tier 3-4, not GAME / SPORTS_OVERRIDE: employer moved here and Income above 0 -> Income x share
 *             (Simone Cleng, Inga Creator); Income 0 -> the old title's going rate on the row's own profile x share,
 *             the SkillTags fallback placing a title the table cannot (ruling 14). Anything else: Income untouched.
 *   stage     CareerStage retired
 * Repeat-safe on a re-fire of the same Cycle: the line is in the cell, the key is already blank, Income is above 0.
 * Reads LifeHistory_Log and LifeHistory_Archive (POPID through EventTag) at that Cycle only. Draws nothing from ctx.rng. Returns { rows: [indexes moved] }.
 */
function retireeCatchUpDials_(ctx) {
  var c = ctx && ctx.config ? ctx.config : {};
  var rawCycle = c.retireeCatchUpCycle;
  var at = (rawCycle == null || String(rawCycle).trim() === '') ? NaN : Number(rawCycle);
  if (isNaN(at) || at < 0 || Math.floor(at) !== at) throw new Error('engine.369: World_Config retireeCatchUpCycle missing or not a whole number — ensureEngine369Config_ did not run (ADR-0015)');
  var rawKeep = c.retireeKeepsJob;
  if (rawKeep == null || String(rawKeep).trim() === '') throw new Error('engine.369: World_Config retireeKeepsJob missing — ensureEngine369Config_ did not run (ADR-0015)');
  var keep = {};
  String(rawKeep).split(',').forEach(function (p) { p = p.trim(); if (p) keep[p] = true; });
  return { cycle: at, keep: keep };
}

function retireeOldTitle_(title) {
  var t = String(title == null ? '' : title).trim();
  var prev = null;
  while (t !== prev) { prev = t; t = t.replace(/^(retired|former|ex-)\s*/i, '').trim(); }
  return t;
}

function retireeCatchUpLine_(title) {
  var old = retireeOldTitle_(title);
  return old ? 'Retired from ' + old + ', some time back.' : 'Retired some time back.';
}

// POPIDs with a bare Retirement / Retired row on LifeHistory_Log or LifeHistory_Archive. The cell folds old lines
// away and the log's Phase-11 trim (archiveLifeHistory.js, past 12,000 rows) moves every Cycle older than 12 to the
// archive — on C119 live the archive holds the only retirement line of six of the 41 (agy review 2026-12-08 §1).
// The log is required; the archive exists only once a trim has run, so a missing archive is read as empty and
// counted (archiveRead false), never guessed.
function retireeLoggedRetirements_(ctx) {
  var out = {}, read = { log: 0, archive: 0, archiveRead: false };
  var tabs = ['LifeHistory_Log', 'LifeHistory_Archive'];
  for (var k = 0; k < tabs.length; k++) {
    var sh = ctx.ss ? ctx.ss.getSheetByName(tabs[k]) : null;
    if (!sh) {
      if (k === 0) throw new Error('engine.369 Task 3: LifeHistory_Log not found — the catch-up cannot tell who already has a line');
      continue;
    }
    var lastRow = sh.getLastRow();
    if (k === 1) read.archiveRead = true;
    if (lastRow < 2) continue;
    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var iP = head.indexOf('POPID'), iT = head.indexOf('EventTag');
    if (iP < 0 || iT < 0) throw new Error('engine.369 Task 3: ' + tabs[k] + ' has no POPID / EventTag column');
    var lo = Math.min(iP, iT), span = Math.abs(iP - iT) + 1;
    var vals = sh.getRange(2, lo + 1, lastRow - 1, span).getValues();
    for (var r = 0; r < vals.length; r++) {
      var tag = String(vals[r][iT - lo] == null ? '' : vals[r][iT - lo]).trim();
      if (/^(Retirement|Retired)$/i.test(tag)) { out[String(vals[r][iP - lo]).trim()] = true; if (k === 0) read.log++; else read.archive++; }
    }
  }
  return { byPop: out, read: read };
}

function runRetireeCatchUp_(ctx, dials, ix, cycle, cal) {
  var moved = [];
  var counts = { retired: 0, lines: 0, employers: 0, titles: 0, pensions: 0, kept: 0, archiveRead: false };
  if (!dials.cycle || Number(cycle) !== dials.cycle) return { rows: moved, counts: counts, ran: false };
  var rows = ctx.ledger.rows, header = ctx.ledger.headers;
  var found = retireeLoggedRetirements_(ctx), logged = found.byPop;
  counts.archiveRead = found.read.archiveRead;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (String(row[ix.status] == null ? '' : row[ix.status]).trim().toLowerCase() !== 'retired') continue;
    counts.retired++;
    var popId = String(row[ix.pop] || '').trim();
    var changed = false;
    var life = ix.life >= 0 ? String(row[ix.life] || '') : '';
    var kept = !!dials.keep[popId];
    if (kept) counts.kept++;
    var titleBefore = ix.role >= 0 ? String(row[ix.role] == null ? '' : row[ix.role]).trim() : '';

    // line
    if (ix.life >= 0 && life.indexOf('[Retirement]') < 0 && life.indexOf('[Retired]') < 0 && !logged[popId]) {
      var name = ((ix.first >= 0 ? row[ix.first] : '') + ' ' + (ix.last >= 0 ? row[ix.last] : '')).trim();
      applyMilestone_(ctx, row, ix.life, ix.lastU, { tag: 'Retired', description: retireeCatchUpLine_(titleBefore) },
        name, popId, ix.hood >= 0 ? row[ix.hood] : '', cycle, cal);
      counts.lines++; changed = true;
    }

    // employer
    var movedEmployer = false;
    if (!kept && ix.employer >= 0 && ix.former >= 0) {
      var key = String(row[ix.employer] == null ? '' : row[ix.employer]).trim();
      if (key) { row[ix.former] = key; row[ix.employer] = ''; movedEmployer = true; counts.employers++; changed = true; }
    }

    // title
    if (!kept && ix.role >= 0 && titleBefore && !/^(retired|former|ex-)/i.test(titleBefore)) {
      row[ix.role] = 'Retired ' + titleBefore; counts.titles++; changed = true;
    }

    // pension
    var mode = ix.clock >= 0 ? String(row[ix.clock] || '').trim().toUpperCase() : '';
    var sports = mode === 'GAME' || (ix.econ >= 0 && String(row[ix.econ] || '').trim() === 'SPORTS_OVERRIDE');
    var t = Number(row[ix.tier]);
    if (ix.income >= 0 && !sports && t !== 1 && t !== 2) {
      var income = Number(row[ix.income]) || 0;
      var pension = null;
      if (movedEmployer && income > 0) {
        pension = Math.round(income * pensionShareFor_(ctx, mode));
      } else if (income === 0) {
        var ref = jobReferencePay_(retireeOldTitle_(titleBefore), ix.tags >= 0 ? row[ix.tags] : '', 'senior', popId,
          payProfileFromRow_(header, row, null));
        if (ref > 0) pension = Math.round(ref * pensionShareFor_(ctx, mode));
      }
      if (pension != null && pension !== income) { row[ix.income] = pension; counts.pensions++; changed = true; }
    }

    // stage
    if (ix.stage >= 0 && String(row[ix.stage] || '').trim().toLowerCase() !== 'retired') { row[ix.stage] = 'retired'; changed = true; }

    if (changed) moved.push(r);
  }
  return { rows: moved, counts: counts, ran: true };
}

function checkDeath_(ctx, popId, age, lifeHistory, tier, cal) {
  var c = 0.0001;

  if (age >= 65) c = 0.001;
  if (age >= 75) c = 0.005;
  if (age >= 80) c = 0.01;
  if (age >= 85) c = 0.02;
  if (age >= 90) c = 0.05;

  if (lifeHistory.indexOf("[Health]") >= 0) c *= 1.5;
  if (cal.season === "winter") c *= 1.3;
  if (STRESS_HOLIDAYS.indexOf(cal.holiday) >= 0 && age >= 70) c *= 1.2;

  if (chance_(ctx, 0.0002)) c = 0.01; // rare shock override
  if (!chance_(ctx, c)) return null;

  var descriptions = (age >= 75) ? [
    "passed away peacefully",
    "died surrounded by family",
    "concluded their life's journey"
  ] : [
    "passed away unexpectedly",
    "died after a sudden illness",
    "was lost to the community"
  ];

  return { type: MILESTONE_TYPES.DEATH, description: pick_(ctx, descriptions), tag: "Death", age: age, season: cal.season };
}

function checkHealthEvent_(ctx, popId, age, lifeHistory, cal, neighborhood) {
  var c = 0.0005;
  if (age >= 50) c = 0.001;
  if (age >= 60) c = 0.002;
  if (age >= 70) c = 0.003;

  if (cal.season === "winter") c *= 1.5;
  if (STRESS_HOLIDAYS.indexOf(cal.holiday) >= 0) c *= 1.4;
  if (cal.month === 1) c *= 1.3;
  // engine.182 (S438): burnout opens the hospital path — composure at the bottom multiplies
  // the health-event chance (dialBurnoutHealthMult). By the number (engine.349 Task 14):
  // nothing at composure 30 and up, half the extra at 20, all of it at 10. Dials off the cache
  // the main loop primed with the row's DialState; a citizen with no dials pays nothing extra.
  if (typeof getCitizenDialBands_ === 'function') {
    var hb = getCitizenDialBands_(ctx, popId);
    var burnout = hb ? dialLow_(hb.current.composure, 2) : 0;
    if (burnout > 0) c *= 1 + (pressureBar_(ctx, 'dialBurnoutHealthMult') - 1) * burnout;
  }

  // engine.102 W3 (crisis-through-hoods amendment): the dose keys off the
  // citizen's HOOD Sick rate — the neighborhood is the citizen fork point, no
  // city→citizen hop. Fallback chain: hood rate → city drift rate → World_Config
  // illnessFallbackRate (loud). Phase3-NeighborhoodDemo runs before Phase 4 at
  // both entry points, so S.neighborhoodDemographics is this cycle's state.
  var illnessFallbackRate = Number(ctx.config && ctx.config.illnessFallbackRate);
  if (isNaN(illnessFallbackRate)) {
    illnessFallbackRate = 0.05;
    pushMissingConfigWarning_(ctx, 'illnessFallbackRate', 0.05);
  }
  var effRate = null;
  var nd102 = ctx.summary && ctx.summary.neighborhoodDemographics;
  if (nd102 && neighborhood && nd102[neighborhood]) {
    var d102 = nd102[neighborhood];
    var hoodPop102 = (Number(d102.students) || 0) + (Number(d102.adults) || 0) + (Number(d102.seniors) || 0);
    if (hoodPop102 > 0) effRate = (Number(d102.sick) || 0) / hoodPop102;
  }
  if (effRate === null) {
    effRate = (ctx.summary && ctx.summary.demographicDrift &&
               ctx.summary.demographicDrift.illnessRate) || illnessFallbackRate;
  }
  c *= (effRate / 0.05);

  // engine.102 W3 epidemic support floor: when the hood is in epidemic
  // (rate ≥ illnessSupportThreshold), floor the per-citizen chance at
  // rate / illnessSupportCycles so the sample-support rule CAN fire —
  // E[carriers] ≈ hoodRate × hoodSampleSize across the sustained window,
  // instead of an epidemic the ledger never lives (the 9%-sick/zero-articles
  // failure). Below threshold the gentle lottery stands unchanged.
  var supportThreshold102 = Number(ctx.summary && ctx.summary.demographicDrift &&
                                   ctx.summary.demographicDrift.illnessSupportThreshold);
  if (isNaN(supportThreshold102) || supportThreshold102 <= 0) supportThreshold102 = 0.08;
  var supportCycles102 = Number(ctx.summary && ctx.summary.demographicDrift &&
                                ctx.summary.demographicDrift.illnessSupportCycles);
  if (isNaN(supportCycles102) || supportCycles102 <= 0) supportCycles102 = 3;
  if (effRate >= supportThreshold102) {
    c = Math.max(c, effRate / supportCycles102);
  }

  var healthMatches = lifeHistory.match(/\[Health\]/g);
  var healthCount = healthMatches ? healthMatches.length : 0;
  if (healthCount >= 3) return null;

  if (!chance_(ctx, c)) return null;

  // engine.52 A2 — an epidemic doesn't just mean more colds: at elevated
  // local illness the severity distribution shifts toward severe/moderate.
  // engine.102 W3: cuts key off the same hood-scoped rate as the dose.
  var severeCut = effRate >= supportThreshold102 ? 0.08 : 0.05;
  var moderateCut = effRate >= supportThreshold102 ? 0.28 : 0.20;

  var severity = "minor";
  var sr = rand_(ctx);
  if (sr < severeCut) severity = "severe";
  else if (sr < moderateCut) severity = "moderate";

  var descriptions;
  if (severity === "severe") {
    descriptions = [
      "was hospitalized for a serious medical condition",
      "required emergency medical care",
      "was admitted to the hospital"
    ];
  } else if (cal.season === "winter") {
    descriptions = [
      "recovered from a winter illness",
      "dealt with a seasonal health concern",
      "took time to recover from the flu"
    ];
  } else {
    descriptions = [
      "dealt with a minor health concern",
      "took time to address a medical issue",
      "prioritized their health after a scare"
    ];
  }

  return {
    type: MILESTONE_TYPES.HEALTH_EVENT,
    description: pick_(ctx, descriptions),
    tag: "Health",
    severity: severity,
    season: cal.season,
    // engine.102 W4 — carry the dose context so the admission can stamp a
    // KNOWN cause (S325 heat-wave precedent: a known cause skips the
    // operator queue).
    epidemic: effRate >= supportThreshold102,
    localRate: effRate
  };
}

// engine.102 W4 (Task 7) — deterministic admission cause from what the engine
// already knows drove the event: severity, season, and whether the citizen's
// hood is in epidemic. Causes-then-numbers: the dose context IS the cause.
function buildAdmissionCause_(ctx, admitStatus, healthResult, cal, works) {
  if (admitStatus === 'injured') {
    // engine.409: 'a workplace accident' only for a citizen who works (works === false keeps it off; absent = as before)
    return pick_(ctx, works === false ? [
      'a fall at home', 'a bicycle accident', 'an accident that required treatment'
    ] : [
      'a fall at home', 'a workplace accident', 'a bicycle accident',
      'an accident that required treatment'
    ]);
  }
  if (admitStatus === 'serious-condition') {
    return pick_(ctx, [
      'a cardiac condition', 'complications from a chronic illness',
      'a serious diagnosis after weeks of symptoms'
    ]);
  }
  // hospitalized (severe)
  if (healthResult && healthResult.epidemic) {
    return pick_(ctx, [
      'a severe case of the illness moving through the neighborhood',
      'a serious respiratory infection amid the local outbreak',
      'complications from the illness sweeping the neighborhood'
    ]);
  }
  if (cal && cal.season === 'winter') {
    return pick_(ctx, ['severe seasonal flu', 'pneumonia following a winter illness']);
  }
  return pick_(ctx, ['a sudden acute illness', 'an emergency medical episode']);
}

// ============================================================
// CASCADES + SUMMARY (unchanged except RNG already handled above)
// ============================================================

function triggerBirthCascade_(ctx, parentId, parentName, neighborhood, cycle, cal) {
  ctx.summary.pendingCascades = ctx.summary.pendingCascades || [];
  ctx.summary.pendingCascades.push({
    type: "birth_adjustment",
    citizenId: parentId,
    neighborhood: neighborhood,
    effect: "priority_shift",
    duration: 5,
    cycleCreated: cycle,
    season: cal.season
  });
}

function triggerPromotionCascade_(ctx, promotedId, result, cycle) {
  var bonds = ctx.summary.relationshipBonds || [];
  for (var i = 0; i < bonds.length; i++) {
    var bond = bonds[i];
    if (!bond) continue;
    if (bond.citizenA !== promotedId && bond.citizenB !== promotedId) continue;

    if (bond.bondType === "rivalry") {
      bond.intensity = Math.min(10, (bond.intensity || 0) + 1);
      bond.notes = (bond.notes || "") + " [Promotion tension C" + cycle + "]";
      bond.lastUpdate = cycle;
    }
    if (bond.bondType === "alliance") {
      bond.intensity = Math.min(10, (bond.intensity || 0) + 0.5);
      bond.lastUpdate = cycle;
    }
  }
}

// engine.67 final wire (S325, Mike-approved): arcs know their people.
// Subject + household members — a power-vacuum/inheritance arc is really
// about the survivors; consumers (bond arc-proximity, relationship arc
// boosts, media feedback, spotlight) already read involvedCitizens
// defensively and have waited dark since the field shipped empty.
function arcInvolvedCitizens_(ctx, subjectPopId) {
  var out = subjectPopId ? [String(subjectPopId)] : [];
  if (!ctx.ledger || !ctx.ledger.rows || !subjectPopId) return out;
  var h = ctx.ledger.headers;
  var iPop = h.indexOf('POPID'), iHH = h.indexOf('HouseholdId');
  if (iPop < 0 || iHH < 0) return out;
  var subjHH = '';
  for (var r = 0; r < ctx.ledger.rows.length; r++) {
    if (String(ctx.ledger.rows[r][iPop]) === String(subjectPopId)) {
      subjHH = String(ctx.ledger.rows[r][iHH] || '').trim();
      break;
    }
  }
  if (!subjHH) return out;
  for (var m = 0; m < ctx.ledger.rows.length; m++) {
    var mp = String(ctx.ledger.rows[m][iPop] || '');
    if (!mp || mp === String(subjectPopId)) continue;
    if (String(ctx.ledger.rows[m][iHH] || '').trim() === subjHH) out.push(mp);
  }
  return out;
}

function triggerRetirementCascade_(ctx, retiredId, name, tierRole, neighborhood, cycle, cal) {
  var arcs = ctx.summary.eventArcs || [];
  var hasVacuumArc = false;
  for (var i = 0; i < arcs.length; i++) {
    if (arcs[i] && arcs[i].type === "power-vacuum" && arcs[i].phase !== "resolved") {
      hasVacuumArc = true;
      break;
    }
  }

  var arcNeighborhood = neighborhood || (tierRole && tierRole.indexOf("CIV") >= 0 ? "Downtown" : "Rockridge");

  if (!hasVacuumArc && chance_(ctx, 0.3)) {
    var newArc = {
      arcId: Utilities.getUuid().slice(0, 8),
      type: "power-vacuum",
      phase: "early",
      tension: 3,
      neighborhood: arcNeighborhood,
      domainTag: tierRole || "CAREER",
      summary: name + "'s retirement leaves a void in leadership.",
      involvedCitizens: arcInvolvedCitizens_(ctx, retiredId), // engine.67: the arc knows its people
      cycleCreated: cycle,
      cycleResolved: null,
      season: cal.season
    };
    ctx.summary.eventArcs = ctx.summary.eventArcs || [];
    ctx.summary.eventArcs.push(newArc);
  }
}

function triggerDeathCascade_(ctx, deceasedId, name, tier, tierRole, neighborhood, cycle, cal) {
  var bonds = ctx.summary.relationshipBonds || [];
  var griefConfig = getGriefConfig_(ctx);

  for (var i = 0; i < bonds.length; i++) {
    var bond = bonds[i];
    if (!bond) continue;
    if (bond.citizenA !== deceasedId && bond.citizenB !== deceasedId) continue;

    bond.status = "severed";
    bond.notes = (bond.notes || "") + " [" + name + " deceased C" + cycle + "]";
    bond.lastUpdate = cycle;

    if (bond.bondType === "alliance" || bond.bondType === "mentorship") {
      var survivorId = bond.citizenA === deceasedId ? bond.citizenB : bond.citizenA;
      ctx.summary.pendingCascades = ctx.summary.pendingCascades || [];

      var griefDuration = (STRESS_HOLIDAYS.indexOf(cal.holiday) >= 0)
        ? griefConfig.holidayDurationCycles : griefConfig.durationCycles;

      ctx.summary.pendingCascades.push({
        type: "grief",
        citizenId: survivorId,
        sourceCitizenId: deceasedId,
        effect: "grief_period",
        duration: griefDuration,
        note: "Mourning " + name,
        cycleCreated: cycle,
        holiday: cal.holiday,
        season: cal.season
      });
    }
  }

  var arcNeighborhood = neighborhood || "Downtown";

  if (tier <= 2) {
    ctx.summary.eventArcs = ctx.summary.eventArcs || [];
    ctx.summary.eventArcs.push({
      arcId: Utilities.getUuid().slice(0, 8),
      type: "power-vacuum",
      phase: "early",
      tension: 5,
      neighborhood: arcNeighborhood,
      domainTag: tierRole || "LEADERSHIP",
      summary: name + "'s death creates a significant void.",
      involvedCitizens: arcInvolvedCitizens_(ctx, deceasedId), // engine.67: subject + survivors
      cycleCreated: cycle,
      cycleResolved: null,
      season: cal.season
    });
  }

  if (chance_(ctx, 0.2)) {
    ctx.summary.eventArcs = ctx.summary.eventArcs || [];
    ctx.summary.eventArcs.push({
      arcId: Utilities.getUuid().slice(0, 8),
      type: "inheritance",
      phase: "early",
      tension: 4,
      neighborhood: arcNeighborhood,
      domainTag: "FAMILY",
      summary: "Questions arise about " + name + "'s legacy and estate.",
      involvedCitizens: arcInvolvedCitizens_(ctx, deceasedId), // engine.67: the estate is the family's story
      cycleCreated: cycle,
      cycleResolved: null,
      season: cal.season
    });
  }

  widowSurvivingSpouse_(ctx, deceasedId);
}

// engine.302 (builder 2026-10-19): youth is under 18 only. A state check, not an event — no life line.
function youthComesOfAge_(row, iMarital, birthYear, age) {
  if (iMarital < 0 || !birthYear || age < 18) return false;
  if (String(row[iMarital] || "").trim().toLowerCase() !== "youth") return false;
  row[iMarital] = "single";
  return true;
}

// engine.302 (builder 2026-10-19): a death leaves the surviving spouse widowed. Both death paths
// (the health lifecycle and checkDeath_) end in triggerDeathCascade_, so this is the one sink. The
// survivor is a row whose OWN SpouseId names the deceased and who reads married — a pointer on the
// deceased's side alone never widows anyone. SpouseId is kept: the heritage join resolves the late
// spouse through Citizen_Archive (generationalWealthEngine.js updateHeritage_), and the deceased row
// leaves the ledger at Phase 11. Runs after the arcs above (they read the household as it stood).
function widowSurvivingSpouse_(ctx, deceasedId) {
  if (!ctx.ledger || !ctx.ledger.rows || !deceasedId) return 0;
  var h = ctx.ledger.headers;
  var iPop = h.indexOf("POPID"), iMar = h.indexOf("MaritalStatus"), iSp = h.indexOf("SpouseId"), iSt = h.indexOf("Status");
  if (iPop < 0 || iMar < 0 || iSp < 0) return 0;
  var dead = String(deceasedId).trim(), widowed = 0;
  for (var r = 0; r < ctx.ledger.rows.length; r++) {
    var row = ctx.ledger.rows[r];
    if (String(row[iPop] || "").trim() === dead) continue;
    if (iSt >= 0 && String(row[iSt] || "").trim().toLowerCase() === "deceased") continue;
    var sp = (String(row[iSp] || "").match(/POP-\d+/) || [])[0] || "";
    if (sp !== dead) continue;
    if (String(row[iMar] || "").trim().toLowerCase() !== "married") continue;
    row[iMar] = "widowed";
    ctx.ledger.dirty = true;
    widowed++;
  }
  return widowed;
}

function generateGenerationalSummary_(ctx) {
  var events = ctx.summary.generationalEvents || [];
  var cascades = ctx.summary.pendingCascades || [];
  var cal = ctx.generationalCalendarContext || {};

  var summary = {
    totalEvents: events.length,
    byType: {},
    pendingCascades: cascades.length,
    deaths: [],
    weddings: [],
    promotions: [],
    graduations: [],
    births: [],
    recoveries: [],
    hospitalizations: [],
    calendarContext: { holiday: cal.holiday || "none", season: cal.season || "unknown", month: cal.month || 0 }
  };

  for (var i = 0; i < events.length; i++) {
    var e = events[i];
    var type = e.type || e.tag || "unknown";
    summary.byType[type] = (summary.byType[type] || 0) + 1;

    if (e.tag === "Death") summary.deaths.push(e.citizen);
    if (e.tag === "Wedding") summary.weddings.push(e.citizen);
    if (e.tag === "Promotion") summary.promotions.push(e.citizen);
    if (e.tag === "Graduation") summary.graduations.push(e.citizen);
    if (e.tag === "Birth") summary.births.push(e.citizen);
    if (e.tag === "Recovery") summary.recoveries.push(e.citizen);
    if (e.newStatus === "hospitalized") summary.hospitalizations.push(e.citizen);
  }

  ctx.summary.generationalSummary = summary;
}

// ============================================================
// HELPERS
// ============================================================

function applyMilestone_(ctx, row, iLife, iLastU, milestone, name, popId, neighborhood, cycle, cal) {
  // engine.359 (C117 G-EC48): the in-world stamp, like every other writer since S271 — "C117" was a leftover
  // that /^Y\d+C\d+ — / readers (discordLookups, personaProvider) dropped. The fold reads both forms alike.
  var stamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : "C" + cycle;  // ES-1 step 2 engine-side (S264): in-world cycle anchor in col-O string, not wall-clock. Pairs with the S259 prefix-robust card half. LifeHistory_Log below keeps its structured Timestamp/Cycle cols.
  var existing = row[iLife] ? row[iLife].toString() : "";
  var line = stamp + " — [" + milestone.tag + "] " + milestone.description;

  row[iLife] = existing ? existing + "\n" + line : line;
  row[iLastU] = stamp;  // infrastructure.22: in-world, not wall-clock

  // S204 B2: queue baseline 7-col log entry. Holiday + season extras dropped
  // (cols H, I deliberately unnamed on LifeHistory_Log per Mike directive);
  // cal still consumed below for in-memory ctx.summary.generationalEvents.
  queueAppendIntent_(
    ctx,
    'LifeHistory_Log',
    [inWorldStamp_(ctx), popId, name || '', milestone.tag, milestone.description, neighborhood || '', cycle],   // engine.359: Name + Neighborhood filled, as the Wedding writers do
    'generational milestone',
    'events'
  );

  return {
    type: milestone.type,
    tag: milestone.tag,
    citizen: name,
    popId: popId,
    neighborhood: neighborhood || "",
    description: milestone.description,
    cycle: cycle,
    holiday: cal.holiday || "none",
    season: cal.season || "unknown",
    newStatus: milestone.newStatus || null
  };
}

function getOrdinal_(n) {
  var s = ["th", "st", "nd", "rd"];
  var v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// getCitizenBondsFromStorage_ def deleted S199 (Phase B.6 collision dedup) —
// canonical impl lives in phase05-citizens/bondPersistence.js, resolved via
// Apps Script flat namespace. The bondPersistence winner now carries the
// `status === 'active'` filter that this loser provided + adds POPID
// normalization. Single caller (line ~655 wedding-bond chance) gets correct
// active-romantic-only semantics either way.

function createGenerationalBond_(ctx, citizenA, citizenB, bondType, source, arcId, neighborhood, notes) {
  ctx.summary.relationshipBonds = ctx.summary.relationshipBonds || [];
  ctx.summary.relationshipBonds.push({
    citizenA: citizenA,
    citizenB: citizenB,
    bondType: bondType,
    source: source,
    arcId: arcId,
    neighborhood: neighborhood,
    notes: notes,
    status: "active",
    intensity: 5
  });
}
