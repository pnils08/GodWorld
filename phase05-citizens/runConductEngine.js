/**
 * ============================================================================
 * Conduct Engine v1.0 (engine.32 T7 — the moral-test engine)
 * ============================================================================
 *
 * The 5th memory category. Before this engine, the city carried a
 * Crime_Metrics RATE but not one tracked citizen ever committed a crime —
 * every one of ~900 lives was, mechanically, clean.
 *
 * At a low base rate, an eligible citizen draws a MORAL TEST that resolves —
 * dial-biased — as either a transgression (severity ladder: Petty -> Serious
 * -> Grave) or a Resisted (tempted, didn't — accretes integrity).
 *
 * Emits against the TAG_REGISTRY Conduct vocab already wired in
 * citizenDialMap.js DIAL_MAP:
 *   Transgression-Petty   { integrity: -4 }
 *   Transgression-Serious { integrity: -8,  composure: -2 }
 *   Transgression-Grave   { integrity: -12, composure: -3 }
 *   Resisted              { integrity: +5 }
 * engine.31's bounded-memory engine receives these; a SUSTAINED pattern
 * promotes toward a dark core while the bound keeps a single petty act
 * from damning anyone.
 *
 * Dial biasing (the T5 back-arc pointed at the dark side):
 * - crimeReach (getCitizenDialBands_, a share 0..1 off the numbers, engine.349 Task 14)
 *   is the odds that a test is a CRIME test (commit or Resisted) rather than an ordinary
 *   temptation (slip or kept): nothing at integrity 30 and up, half at 20, whole at 10 —
 *   or integrity under 50 on a citizen whose composure has gone to the bottom.
 *   "No one is safe" arrives via drift to far-low, not via dice.
 * - Every table here is read at the number (dialLadder_: the values a citizen at
 *   10 / 30 / 50 / 70 / 90 gets, a straight line between).
 * - Lower integrity -> higher commit odds + deeper severity.
 * - Low composure -> slightly more tests (stress invites temptation) and
 *   deeper severity on commit.
 *
 * Population counterweight (RimWorld adaptation-factor, research4_1.md:211):
 * when crime pressure spikes, the engine leans POSITIVE — fewer tests,
 * higher resist odds — a real city's resilience. Without it the moral
 * momentum could cascade the whole tracked cohort dark. Hood-grain since
 * engine.33 T8: 0.6 × hood CrimeIndex (prev cycle's Neighborhood_Map, /2
 * normalized) + 0.4 × citywide (Crime_Metrics /100); hood missing ->
 * citywide-only at the old >=60 threshold.
 *
 * LIVE: DialState is on the ledger. A citizen with no readable dial bands is
 * skipped; the crime door opens only at low integrity (crimeReach), so a
 * committed Transgression is rare and most weeks have none.
 *
 * ============================================================================
 */

// engine.349 Task 14: the odds tables by integrity, read at the number (dialLadder_) —
// the value at integrity 10 / 30 / 50 / 70 / 90, a straight line between.
var CONDUCT_SLIP_P_ = [0.35, 0.35, 0.25, 0.15, 0.05];      // an ordinary temptation given in to
var CONDUCT_GRAVE_P_ = [0.10, 0.05, 0.02, 0.02, 0.02];     // a committed act is grave
var CONDUCT_SERIOUS_P_ = [0.45, 0.30, 0.15, 0.15, 0.15];   // ... or serious; the rest is petty

// engine.400 (builder 2026-12-10 "Count it"; the 18 marks approved 2026-12-12): what kind of crime each
// Transgression line is — property / violent / disorder — or null: not a crime, so it lands on the
// citizen's record as before and adds no incident and no case. Keyed by the line's exact text; a line
// not listed here is treated as not a crime and logged (a new line needs its mark).
var CONDUCT_LINE_KIND_ = {
  "kept the extra change a cashier handed over by mistake": null,
  "took credit for a coworker's idea in a small meeting": null,
  "slipped a paperback into their bag without paying": 'property',
  "fudged a number on a reimbursement form": 'property',
  "let a friend cover a shared bill and never settled up": null,
  "took home office supplies that weren't theirs": 'property',
  "lied about plans to dodge a commitment they'd made": null,
  "rode transit on an expired pass and shrugged it off": 'disorder',
  "padded an expense report over several weeks": 'property',
  "pocketed merchandise from a local shop": 'property',
  "forged a signature to push a personal claim through": 'property',
  "siphoned small amounts from a shared fund": 'property',
  "sold a borrowed item and denied ever having it": 'property',
  "took a package from a neighbor's doorstep": 'property',
  "moved money out of an employer's accounts and covered the trail": 'property',
  "broke into a storage unit and took what they could carry": 'property',
  "got into a confrontation that left someone hurt": 'violent',
  "ran a small fraud on online buyers before going quiet": 'property'
};
var CONDUCT_CHARGE_GRAVITY_ = { 'Transgression-Petty': 'minor', 'Transgression-Serious': 'serious', 'Transgression-Grave': 'grave' };

/**
 * engine.400: a committed Transgression that is a crime joins the hood's week (crimeAddCitizenIncident_,
 * the one writer) and may be cleared — one draw at the hood's clearance rate on its own seeded stream
 * (salt conduct-clearance:C<cycle>:<popId>; the shared ctx.rng takes no extra draw). Cleared → an arrest
 * receipt through admitJudicialReceipt_ and Status detained, as the patrol car does. No draw — the
 * incident still counts — for a citizen the patrol car would not take (deceased / inactive / traded /
 * pending / detained), in a health state, arrested this Cycle, or with an open case (an investigation
 * leaves Status Active).
 * @return {Object|null} { kind, cleared } or null when the line is not a crime / nothing was counted
 */
function conductCountCrime_(ctx, row, cols, eventTag, pick, neighborhood, cycle, courtRead) {
  if (!CONDUCT_LINE_KIND_.hasOwnProperty(pick)) {
    if (typeof Logger !== 'undefined') Logger.log('runConductEngine_ C' + cycle + ': line with no kind mark, not counted — "' + pick + '"');
    return null;
  }
  var kind = CONDUCT_LINE_KIND_[pick];
  if (!kind) return null;
  var S = ctx.summary;
  var hoodMetrics = S.crimeMetrics && S.crimeMetrics.byNeighborhood && S.crimeMetrics.byNeighborhood[neighborhood];
  if (!hoodMetrics) {
    if (typeof Logger !== 'undefined') Logger.log('runConductEngine_ C' + cycle + ': ' + (neighborhood || '(no hood)') + ' not on the crime table — ' + kind + ' not counted');
    return null;
  }
  // Judicial_Ledger's open rows: read once a run, on the first crime in a hood on the table
  if (!courtRead.open) courtRead.open = judicialCaseData_(ctx).open;
  var openCases = courtRead.open;
  var popId = String(row[cols.iPopID] || '');
  var status = String(row[cols.iStatus] || '').trim();
  var statusLc = status.toLowerCase();
  var events = S.judicialEvents || [];
  var arrestedNow = false;
  for (var e = 0; e < events.length; e++) {
    if (events[e] && events[e].kind === 'intake' && String(events[e].popId) === popId) { arrestedNow = true; break; }
  }
  // the patrol car's own exclusions (chaosCarsEngine.js: deceased / inactive / traded / pending / detained), a health state,
  // an arrest already this Cycle, an open case (agy diff F1)
  var canCharge = ['detained', 'deceased', 'inactive', 'traded', 'pending'].indexOf(statusLc) < 0 && !judicialHealthStatus_(statusLc) &&
    !arrestedNow && !openCases.hasOwnProperty(popId);
  var cleared = false;
  if (canCharge) {
    var rate = Number(hoodMetrics.clearanceRate);
    if (!isFinite(rate) || rate < 0 || rate > 1) throw new Error('runConductEngine_: ' + neighborhood + ' clearanceRate unreadable (' + hoodMetrics.clearanceRate + ')');
    if (typeof ctx.rngFor !== 'function') throw new Error('runConductEngine_: ctx.rngFor missing — no seeded stream for the clearance draw');
    cleared = ctx.rngFor('conduct-clearance:C' + cycle + ':' + popId)() < rate;
  }
  if (!crimeAddCitizenIncident_(ctx, neighborhood, kind, cleared)) return null;
  if (cleared) {
    S.judicialEvents = S.judicialEvents || [];
    admitJudicialReceipt_(S.judicialEvents, {
      system: 'judicial', kind: 'intake', intakeType: 'arrest', entryType: 'arrest',
      sourceSystem: 'conduct', sourceEventId: 'conduct:C' + cycle + ':' + popId,
      popId: row[cols.iPopID],
      name: ((row[cols.iFirst] || '') + ' ' + (row[cols.iLast] || '')).trim(),
      neighborhood: neighborhood, cycle: cycle,
      chargeCause: pick, chargeGravity: CONDUCT_CHARGE_GRAVITY_[eventTag], priorStatus: status
    });
    if (cols.iStatusStart < 0) throw new Error('runConductEngine_: Simulation_Ledger StatusStartCycle column missing');
    row[cols.iStatus] = 'detained';
    row[cols.iStatusStart] = cycle;
  }
  return { kind: kind, cleared: cleared };
}

function runConductEngine_(ctx) {

  // Phase 42 §5.6: read/mutate via shared ctx.ledger; commit handled in Phase 10.
  if (!ctx.ledger) {
    throw new Error('runConductEngine_: ctx.ledger not initialized');
  }
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;

  var idx = function(n) { return header.indexOf(n); };

  var iPopID = idx('POPID');
  var iFirst = idx('First');
  var iLast = idx('Last');
  var iTier = idx('Tier');
  var iClock = idx('ClockMode');
  var iStatus = idx('Status');
  var iUNI = idx('UNI (y/n)');
  var iMED = idx('MED (y/n)');
  var iCIV = idx('CIV (y/n)');
  var iLife = idx('LifeHistory');
  var iLastUpd = idx('LastUpdated');
  var iNeighborhood = idx('Neighborhood');
  var iBirthYear = idx('BirthYear');
  var iDialState = idx('DialState');
  var iEmpW380 = idx('EmployerBizId'), iRoleW380 = idx('RoleType'); // engine.380: whose job a coworker line fits
  var iUnempSince390 = idx('UnemployedSinceCycle'); // engine.390: out of work has no coworkers, expense reports or sick days
  // infrastructure.22: LifeHistory and LastUpdated are written unguarded below; a missing column made
  // row[-1] = ... a silent loss. Refused by name before any row moves.
  if (iLife < 0 || iLastUpd < 0) {
    throw new Error('runConductEngine_: Simulation_Ledger missing ' + [iLife < 0 ? 'LifeHistory' : '', iLastUpd < 0 ? 'LastUpdated' : ''].filter(String).join(', '));
  }

  var S = ctx.summary;
  var econMood = S.economicMood || 50;
  var cycle = S.absoluteCycle || S.cycleId || ctx.config.cycleCount || 0;
  var simYear = simYearOf_(ctx, cycle); // engine.164

  var crimeCols = { iPopID: iPopID, iFirst: iFirst, iLast: iLast, iStatus: iStatus, iStatusStart: idx('StatusStartCycle') };
  var conductCourtRead = { open: null }; // engine.400: Judicial_Ledger's open rows, read once, on the first crime
  var cohortCols = { iStatus: iStatus, iTier: iTier, iClock: iClock, iUNI: iUNI, iMED: iMED, iCIV: iCIV, iBirthYear: iBirthYear };

  var cRng = safeRand_(ctx);
  var count = 0;
  var LIMIT = 3; // resolved moral tests per cycle (committed OR resisted)

  // engine.201 S453: spread the capped scan across the ledger each Cycle
  // (coprime stride, no RNG draw, row reorder, or persisted cursor; individual
  // opportunity odds stay). The arithmetic is rotatedScanStart_ (citizenMemory.js),
  // shared with the career engine since engine.274.
  var scanStart = rotatedScanStart_(rows.length, cycle);

  // ═══════════════════════════════════════════════════════════════════════════
  // POPULATION COUNTERWEIGHT — crime pressure, hood-grain since engine.33 T8.
  // Citywide (Phase 3 Crime_Metrics, 0-100) blended 0.4 against the hood's
  // CrimeIndex (prev cycle's Neighborhood_Map via T5 loader, count scale
  // 0..~2, /2 normalized) at 0.6. Hood missing/null -> citywide-only at the
  // old >=60 threshold exactly (accessor contract). The counterweight now
  // answers the hood the citizen lives in, not the whole city's average.
  // ═══════════════════════════════════════════════════════════════════════════
  var cw = (S.crimeMetrics && S.crimeMetrics.cityWide) || {};
  var crimePressure = ((cw.avgPropertyCrime || 50) + (cw.avgViolentCrime || 50)) / 2;
  var cityCrimeNorm = crimePressure / 100; // 0.6 == old spike threshold

  function crimeSpikeFor_(hood) {
    var st = (S.neighborhoodState && hood) ? S.neighborhoodState[hood] : null;
    if (!st || st.crimeIndex === null || st.crimeIndex === undefined) {
      return cityCrimeNorm >= 0.6; // citywide fallback, unchanged semantics
    }
    var localNorm = Math.min(1, st.crimeIndex / 2);
    return (0.6 * localNorm + 0.4 * cityCrimeNorm) >= 0.6;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TEXT POOLS — mundane moral tests, prosperity-era Oakland scale.
  // Grave stays rare by the severity ladder, not by pool size.
  // ═══════════════════════════════════════════════════════════════════════════
  var pettyPool = [
    "kept the extra change a cashier handed over by mistake",
    "took credit for a coworker's idea in a small meeting",
    "slipped a paperback into their bag without paying",
    "fudged a number on a reimbursement form",
    "let a friend cover a shared bill and never settled up",
    "took home office supplies that weren't theirs",
    "lied about plans to dodge a commitment they'd made",
    "rode transit on an expired pass and shrugged it off"
  ];

  var seriousPool = [
    "padded an expense report over several weeks",
    "pocketed merchandise from a local shop",
    "forged a signature to push a personal claim through",
    "siphoned small amounts from a shared fund",
    "sold a borrowed item and denied ever having it",
    "took a package from a neighbor's doorstep"
  ];

  var gravePool = [
    "moved money out of an employer's accounts and covered the trail",
    "broke into a storage unit and took what they could carry",
    "got into a confrontation that left someone hurt",
    "ran a small fraud on online buyers before going quiet"
  ];

  // engine.201 Wave 2 (builder ruling 3, 2026-09-13): the ordinary, non-criminal slip an otherwise
  // decent citizen can make when the chance comes up. Color only — the dial effect is integrity -1.
  var slipPool = [
    "kept the extra change the cashier handed back and said nothing",
    "called in sick on a day they were not sick",
    "let a coworker take the blame for a small mistake",
    "rounded an expense report up and did not look at it again"
    // engine.412 (builder 2026-12-14: "Take both out"): 'told the landlord the check was already in the mail' removed
  ];

  var resistPool = [
    "found a wallet full of cash and turned it in untouched",
    "was offered an under-the-table cut and walked away",
    "noticed a billing error in their favor and reported it",
    "had every chance to take credit for someone's work and didn't",
    "returned extra change a cashier handed over by mistake",
    "had access to a shared fund no one audited and left it whole",
    "talked a friend out of a bad idea instead of joining in",
    "found a phone on a bench and tracked down its owner"
  ];

  // Track for summary
  var conductEvents = [];

  // ═══════════════════════════════════════════════════════════════════════════
  // ITERATE CITIZENS
  // ═══════════════════════════════════════════════════════════════════════════
  for (var scanned = 0; scanned < rows.length; scanned++) {

    if (count >= LIMIT) break;

    var r = (scanStart + scanned) % rows.length;
    var row = rows[r];

    // Eligibility: Tier-3/4 background ENGINE citizens, adults only. Retired and
    // legacy blank statuses still live here; a Deceased citizen never receives
    // another conduct event. One definition, shared with the Phase-9 integrity
    // wear (engine.272) — conductCohortRow_, compressLifeHistory.js.
    if (!conductCohortRow_(row, cohortCols, simYear)) continue;
    if (typeof careGroupOf_ === 'function' && careGroupOf_((iStatus >= 0 ? row[iStatus] : ''), ctx.summary && ctx.summary.careRule) !== 'none') continue; // engine.393 W3: in care or custody, only their own lines this week
    var neighborhood = iNeighborhood >= 0 ? (row[iNeighborhood] || '') : '';

    // Dial bands REQUIRED — the moral test is R-biased by definition, and
    // a citizen whose DialState cannot be read is skipped.
    var popId = (row[iPopID] || "").toString();
    var dialBands = getCitizenDialBands_(ctx, popId, iDialState >= 0 ? (row[iDialState] || "") : "");
    if (!dialBands) continue;

    // ═══════════════════════════════════════════════════════════════════════
    // DOES A MORAL TEST FIRE?
    // ═══════════════════════════════════════════════════════════════════════
    var chance = 0.012;

    // Stress invites temptation: x1.25 at composure 30 and under, nothing at 50 and up
    var conductCur = dialBands.current;
    chance *= 1 + 0.25 * dialLow_(conductCur.composure, 1);
    if (econMood <= 35) chance *= 1.2;

    // Counterweight: under crime pressure (hood-grain, engine.33 T8) the
    // engine leans positive — fewer tests fire at all
    var spike = crimeSpikeFor_(neighborhood);
    if (spike) chance *= 0.7;

    // Cap
    if (chance > 0.03) chance = 0.03;

    if (cRng() >= chance) continue;

    // ═══════════════════════════════════════════════════════════════════════
    // RESOLVE — by the integrity number, on one roll (draw count unchanged)
    // ═══════════════════════════════════════════════════════════════════════
    // The test is a CRIME test at odds `reach` (how far the door is open) and an ordinary
    // temptation otherwise — one roll, cut in four:
    //   [0, reach x L)        commits                    L = the commit ladder: integrity 30 -> 0.55,
    //   [reach x L, reach)    Resisted (+5)                  10 -> 0.75; x0.6 under a crime spike
    //   [reach, reach + (1 - reach) x slipP)   BoundaryCompromised (-1)
    //   the rest              BoundaryKept (+1)
    // reach 1 is the old crime ladder whole, reach 0 the old ordinary temptation whole; between
    // them every outcome's odds move in a straight line, so there is no integrity at which a
    // test not failed jumps from +1 to +5 (agy 2026-11-18 §2a).
    var reach = dialBands.crimeReach;
    var commitL = 0.35 + 0.20 * Math.max(0, -dialBands.pos.integrity);
    // Counterweight: resilience under crime pressure (hood-grain, T8)
    if (spike) commitL *= 0.6;
    var commitP = reach * commitL;

    // engine.380 R1/R2a (utilities/workLines.js): a coworker line only where the job fits; R9: an expense report, a
    // reimbursement form, office supplies or a sick day only for someone who works; an employer's accounts only with an
    // employer (the work-life family). One roll
    // as before.
    var cBy380 = Number(row[iBirthYear] || 0), cAge380 = cBy380 > 0 ? simYear - cBy380 : null;
    var cEmp380 = iEmpW380 >= 0 ? row[iEmpW380] : '', cRole380 = iRoleW380 >= 0 ? row[iRoleW380] : 'job';
    var cSince390 = iUnempSince390 >= 0 ? row[iUnempSince390] : '';
    var fits380 = workLineFits_(cEmp380, cRole380, row[iStatus], cAge380, cSince390), works380 = worksAtAll_(cEmp380, cRole380, row[iStatus], cAge380, cSince390);
    var slipPoolC = workLinePool_(slipPool, fits380, works380), pettyPoolC = workLinePool_(pettyPool, fits380, works380);
    var seriousPoolC = workLinePool_(seriousPool, fits380, works380), gravePoolC = workLinePool_(gravePool, fits380, works380);
    // engine.409 (ruled 2026-12-14: work lines only for workers): 'had every chance to take credit for someone's work' needs
    // a workplace — the one resist line that does
    var resistPoolC = fits380 ? resistPool : resistPool.filter(function (t) { return !/someone's work/.test(t); });

    var resolveRoll = cRng();
    var committed = resolveRoll < commitP;
    var eventTag, pick;

    if (!committed && resolveRoll < reach) {
      eventTag = "Resisted";
      pick = resistPoolC[Math.floor(cRng() * resistPoolC.length)];
    } else if (!committed) {
      // engine.201 Wave 2 (ruling 3): short of the crime door a citizen meets ordinary temptations.
      // Integrity sets the odds — a principled citizen rarely slips, a slippery one often.
      // Kept = integrity +1, slipped = -1: ordinary scale, so being tested does not hand out a
      // crime-sized +5.
      var slipP = dialLadder_(conductCur.integrity, CONDUCT_SLIP_P_);
      if (resolveRoll < reach + (1 - reach) * slipP) {
        eventTag = "BoundaryCompromised";
        pick = slipPoolC[Math.floor(cRng() * slipPoolC.length)];
      } else {
        eventTag = "BoundaryKept";
        pick = resistPoolC[Math.floor(cRng() * resistPoolC.length)];
      }
    } else {
      // Severity ladder — lower integrity -> deeper severity; low composure shifts further down.
      var graveP = dialLadder_(conductCur.integrity, CONDUCT_GRAVE_P_);
      var seriousP = dialLadder_(conductCur.integrity, CONDUCT_SERIOUS_P_) + 0.05 * dialLow_(conductCur.composure, 1);

      var sevRoll = cRng();
      if (sevRoll < graveP) {
        eventTag = "Transgression-Grave";
        pick = gravePoolC[Math.floor(cRng() * gravePoolC.length)];
      } else if (sevRoll < graveP + seriousP) {
        eventTag = "Transgression-Serious";
        pick = seriousPoolC[Math.floor(cRng() * seriousPoolC.length)];
      } else {
        eventTag = "Transgression-Petty";
        pick = pettyPoolC[Math.floor(cRng() * pettyPoolC.length)];
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // LOG — same write path as the other Phase 5 life engines
    // ═══════════════════════════════════════════════════════════════════════
    var stamp = inWorldStamp_(ctx);
    var line = stamp + " — [" + eventTag + "] " + pick;
    var existing = row[iLife] ? row[iLife].toString() : "";

    row[iLife] = existing ? existing + "\n" + line : line;
    row[iLastUpd] = stamp;  // infrastructure.22: in-world, not wall-clock

    // engine.391 (builder 2026-12-09): a charge is a fact a scandal can carry ("Fine, court or casino loss"); an
    // ordinary slip that lowers integrity is "A lapse in their own week" (agy F3: BoundaryCompromised, integrity −1).
    if (typeof noteScandalFact_ === 'function') {
      if (eventTag.indexOf("Transgression-") === 0) noteScandalFact_(ctx.summary, row[iPopID], 'setback', pick);
      else if (eventTag === "BoundaryCompromised") noteScandalFact_(ctx.summary, row[iPopID], 'lapse', pick);
    }

    queueAppendIntent_(
      ctx,
      'LifeHistory_Log',
      [
        ctx.now,
        row[iPopID],
        ((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim(),
        eventTag,
        pick,
        neighborhood,
        cycle
      ],
      'conduct event',
      'citizens'
    );

    // engine.400: a crime is in the hood's week, and may be cleared into a case
    var counted = null;
    if (eventTag.indexOf("Transgression-") === 0) {
      counted = conductCountCrime_(ctx, row, crimeCols, eventTag, pick, neighborhood, cycle, conductCourtRead);
    }

    conductEvents.push({
      citizen: ((row[iFirst] || '') + " " + (row[iLast] || '')).trim(),
      popId: row[iPopID], // engine.398 (agy F3): the victim pass leaves this week's offender out by id, never by name
      neighborhood: neighborhood,
      event: pick,
      tag: eventTag,
      committed: committed,
      crimeKind: counted ? counted.kind : '',
      cleared: counted ? counted.cleared : false
    });

    // engine.233 (S463): a Serious or Grave transgression is a SAFETY story
    // hook — before this S.conductEvents lived in memory only and the
    // accountability desk (Luis, Jax, Rachel) never saw the human behind the
    // crime number the same events raise. Petty stays in LifeHistory only;
    // Resisted / Boundary* are private.
    if (eventTag === "Transgression-Grave" || eventTag === "Transgression-Serious") {
      S.storyHooks = S.storyHooks || [];
      S.storyHooks.push({
        hookType: 'CITIZEN_TRANSGRESSION',
        domain: 'SAFETY',
        severity: eventTag === "Transgression-Grave" ? 7 : 5,
        description: ((row[iFirst] || '') + " " + (row[iLast] || '')).trim() + ' — ' + pick,
        cycleGenerated: cycle,
        popid: row[iPopID],
        neighborhood: neighborhood,
        tag: eventTag
      });
    }

    rows[r] = row;
    count++;
    S.eventsGenerated = (S.eventsGenerated || 0) + 1;

    // engine.33 — emit-time neighborhood pulse. Resolved tests only (this is
    // the write path); Transgression-* raise local crime, Resisted lowers it.
    if (typeof recordPulse_ === 'function') recordPulse_(S, neighborhood, eventTag, null, pick);
  }

  // Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  if (conductEvents.length > 0) ctx.ledger.dirty = true;

  S.conductEvents = conductEvents;
  ctx.summary = S;
}


/**
 * ============================================================================
 * CONDUCT EVENT REFERENCE
 * ============================================================================
 *
 * Event Tags (exact DIAL_MAP keys — do not rename without truing
 * utilities/citizenDialMap.js + docs/engine/TAG_REGISTRY.md):
 * - Resisted: tempted, didn't — integrity accretes (+5)
 * - Transgression-Petty: kept-the-change scale (integrity -4)
 * - Transgression-Serious: sustained/deliberate (integrity -8, composure -2)
 * - Transgression-Grave: rare, life-bending (integrity -12, composure -3)
 *
 * Tuning knobs (v1.0):
 * - base test rate 0.012/citizen/cycle, cap 0.03, LIMIT 3 resolutions/cycle
 * - commit odds: only band -2 reachable today (accessor) -> .75; the .55
 *   -1 rung is dormant pending any engine.31 contract widening
 * - severity by band: grave .02/.05/.10, serious .15/.30/.45 (+.05 low composure)
 * - counterweight (hood-grain T8): 0.6×local(/2) + 0.4×city(/100) >= 0.6
 *   -> tests ×0.7, commit ×0.6; no hood data -> citywide >=60 as before
 *
 * The dark loop: commit -> integrity drops -> deeper band -> higher commit
 * odds next test (bad begets bad), BOUNDED by engine.31's promotion ladder
 * (single petty act decays; only sustained patterns promote to a dark core)
 * + the counterweight (no cohort-wide darkening on a metrics spike — and
 * since T8, no cohort-wide response at all: pressure answers at hood grain).
 *
 * ============================================================================
 */
