/**
 * ============================================================================
 * checkForPromotions_ v2.3
 * ============================================================================
 *
 * Promotion engine for Generic_Citizens → Simulation_Ledger.
 * World-aware with Oakland neighborhood integration and GodWorld Calendar.
 *
 * v2.3 Fixes:
 * - POPID mint: engine.90 shared allocator (nextPopIdLocked_, World_Config popIdHighWater)
 * - Deterministic neighborhood mapping (no more random fallback)
 * - Required ledger column guard (prevents silent bad writes)
 * - Header-based Generic writes (no offset assumptions)
 * - BirthYear preservation (prefer Generic_Citizens value if exists)
 * - UNI/MED/CIV values match ledger convention ("no" not "n")
 * - ES5 compatible
 *
 * v2.2 Enhancements:
 * - Expanded to 12 Oakland neighborhoods
 * - Full GodWorld Calendar integration (30+ holidays)
 * - First Friday boosts arts/creative promotions
 * - Creation Day provides community emergence bonus
 * - Holiday-specific promotion modifiers
 * - Sports season visibility boosts
 * - Cultural activity and community engagement modifiers
 * - Aligned with GodWorld Calendar v1.0
 *
 * Previous features (v2.1):
 * - Season, Weather, Weather Mood
 * - Chaos, Sentiment, Economic Mood
 * - City Dynamics integration
 *
 * Produces Tier-4 background citizens (entry tier aligned S320 engine.58 —
 * Mike-ruled "2 paths to becoming tier 4": lottery entries start at T4 and
 * climb via UsageCount like everyone else; was Tier-3 entry pre-S320).
 *
 * ============================================================================
 */

function checkForPromotions_(ctx) {

  var rng = safeRand_(ctx);
  var ss = ctx.ss;

  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  // New citizen rows are pushed to ctx.ledger.rows; consolidated Phase 10
  // commit auto-extends the sheet (impl shape #18 per spec).
  if (!ctx.ledger) {
    throw new Error('checkForPromotions_: ctx.ledger not initialized');
  }
  var generic = ss.getSheetByName("Generic_Citizens");
  var logSheet = ss.getSheetByName("LifeHistory_Log");

  if (!generic) return;

  var gVals = generic.getDataRange().getValues();
  var gHeader = gVals[0];

  // v2.3: ES5-safe header lookup
  function idxG(n) {
    for (var i = 0; i < gHeader.length; i++) {
      if (gHeader[i] === n) return i;
    }
    return -1;
  }

  var gFirst = idxG("First");
  var gLast = idxG("Last");
  var gAge = idxG("Age");
  var gBirthYear = idxG("BirthYear");  // v2.3: Track BirthYear column
  var gNeigh = idxG("Neighborhood");
  var gOcc = idxG("Occupation");
  var gEmer = idxG("EmergenceCount");
  var gStat = idxG("Status");
  var gSex = idxG("Sex"); // engine.62b (S322) — carry GC sex through promotion
  // v2.3: Optional columns for emergence tracking
  var gEmergedCycle = idxG("EmergedCycle");
  var gEmergenceContext = idxG("EmergenceContext");

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var S = ctx.summary || {};
  var season = S.season || "";
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || {
    sentiment: 0, culturalActivity: 1, communityEngagement: 1
  };
  var econMood = S.economicMood || 50;
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;

  // Calendar context (v2.2)
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;
  var sportsSeason = S.sportsSeason || "off-season";
  var sportsRung = sportsRung_(sportsSeason, S.sportsCity);   // engine.281 (a): the numbers read the week's band

  // Use simYear or calculate from cycle (52 cycles = 1 year)
  var simYear = simYearOf_(ctx, cycle);

  // engine.99 Cohort 2 — core-sim hoods from Neighborhood_Map CoreSimRank (ADR-0016)
  var validNeighborhoods = getCoreSimNeighborhoods_(ctx);

  // Arts-focused neighborhoods for First Friday bonus
  var artsNeighborhoods = hoodNamesWithScene_(ctx, 'arts'); // engine.148 P3 — Neighborhood_Map.Scenes

  // Ledger structure (Phase 42 §5.6: read from ctx.ledger; rows already body-only)
  var lHeader = ctx.ledger.headers;
  var lRows = ctx.ledger.rows;

  // v2.3: ES5-safe header lookup
  function idxL(n) {
    for (var i = 0; i < lHeader.length; i++) {
      if (lHeader[i] === n) return i;
    }
    return -1;
  }

  var iPopID = idxL("POPID");
  var iFirst = idxL("First");
  var iMiddle = idxL("Middle");
  var iLast = idxL("Last");
  var iOriginGame = idxL("OriginGame");
  var iUNI = idxL("UNI (y/n)");
  var iMED = idxL("MED (y/n)");
  var iCIV = idxL("CIV (y/n)");
  var iClock = idxL("ClockMode");
  var iTier = idxL("Tier");
  var iRoleType = idxL("RoleType");
  var iStatus = idxL("Status");
  var iBirthYear = idxL("BirthYear");
  var iNeighborhood = idxL("Neighborhood");
  var iLife = idxL("LifeHistory");
  var iCreatedAt = idxL("CreatedAt");
  var iLastUpdated = idxL("LastUpdated");
  var iOriginVault = idxL("OriginVault");

  // ═══════════════════════════════════════════════════════════════════════════
  // v2.3: REQUIRED COLUMN GUARD
  // ═══════════════════════════════════════════════════════════════════════════
  var requiredCols = [
    { name: "POPID", idx: iPopID },
    { name: "First", idx: iFirst },
    { name: "Last", idx: iLast },
    { name: "Tier", idx: iTier },
    { name: "Status", idx: iStatus }
  ];
  var missingCols = [];
  for (var rc = 0; rc < requiredCols.length; rc++) {
    if (requiredCols[rc].idx < 0) {
      missingCols.push(requiredCols[rc].name);
    }
  }
  if (missingCols.length > 0) {
    Logger.log("checkForPromotions_ v2.3: Missing required ledger columns: " + missingCols.join(", ") + " - aborting");
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // v2.3: SAFE POPID GENERATOR (fixes collision when multiple promotions)
  // ═══════════════════════════════════════════════════════════════════════════
  // engine.90: the shared per-cycle allocator (World_Config popIdHighWater +
  // active scan, counted once for every minter this cycle)
  function nextPopId() { return nextPopIdLocked_(ctx); }

  // ═══════════════════════════════════════════════════════════════════════════
  // v2.3: DETERMINISTIC NEIGHBORHOOD VALIDATION
  // ═══════════════════════════════════════════════════════════════════════════
  function validateNeighborhood(neigh) {
    // S423 engine.99 #9: hood → itself, child area → parent, from the ledger's
    // ChildAreas column (Phase-1 seed). The literal map that lived here folded
    // real tracked hoods into others (Eastlake → Lake Merritt, Glenview → Laurel,
    // Ivy Hill → Fruitvale — pre-civic.21 thinking) and put Montclair under
    // Rockridge while no other file knew it existed. Unknown keeps the v2.3
    // deterministic fallback.
    var resolved = resolveHoodOrChild_(ctx, neigh);
    if (resolved) return resolved;
    return "Downtown";
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PROMOTION CHANCE MODIFIER (v2.2 - Calendar Aware)
  // ═══════════════════════════════════════════════════════════════════════════
  function promotionChance(base, row) {
    var c = base;
    var neigh = row[gNeigh] || "";
    var occ = (row[gOcc] || "").toString().toLowerCase();

    // ═══════════════════════════════════════════════════════════════════════
    // SEASONAL MODIFIERS
    // ═══════════════════════════════════════════════════════════════════════
    if (season === "Spring") c += 0.05;
    if (season === "Fall") c += 0.03;

    // ═══════════════════════════════════════════════════════════════════════
    // WEATHER MODIFIERS
    // ═══════════════════════════════════════════════════════════════════════
    if (weather.impact >= 1.3) c += 0.02;
    if (weatherMood.perfectWeather) c += 0.02;

    // ═══════════════════════════════════════════════════════════════════════
    // CHAOS MODIFIERS
    // ═══════════════════════════════════════════════════════════════════════
    if (chaos.length > 0) c += 0.04;

    // ═══════════════════════════════════════════════════════════════════════
    // SENTIMENT MODIFIERS
    // ═══════════════════════════════════════════════════════════════════════
    if (dynamics.sentiment >= 0.3) c += 0.03;
    if (dynamics.sentiment <= -0.3) c -= 0.02;

    // ═══════════════════════════════════════════════════════════════════════
    // ECONOMIC MODIFIERS
    // ═══════════════════════════════════════════════════════════════════════
    if (econMood >= 65) c += 0.02;
    if (econMood <= 35) c -= 0.02;

    // ═══════════════════════════════════════════════════════════════════════
    // CALENDAR MODIFIERS (v2.2)
    // ═══════════════════════════════════════════════════════════════════════

    // Community gathering holidays increase visibility
    var gatheringHolidays = [
      "Thanksgiving"
    ];
    if (gatheringHolidays.indexOf(holiday) >= 0) {
      c += 0.03;
    }

    // Cultural celebration holidays boost emergence

    // Oakland-specific holidays provide strong boost

    // Major holidays have mixed effect (some visibility, some distraction)
    if (holidayPriority === "major") {
      c += 0.02;
    }

    // First Friday boosts arts district promotions
    if (isFirstFriday) {
      c += 0.04;
      // Extra boost for arts neighborhoods
      if (artsNeighborhoods.indexOf(neigh) >= 0) {
        c += 0.03;
      }
      // Extra boost for creative occupations
      var creativeOccs = ["artist", "musician", "designer", "writer", "performer"];
      for (var co = 0; co < creativeOccs.length; co++) {
        if (occ.indexOf(creativeOccs[co]) >= 0) {
          c += 0.03;
          break;
        }
      }
    }

    // Creation Day provides community emergence bonus
    if (isCreationDay) {
      c += 0.05;
    }

    // Sports season visibility boost
    if (sportsRung === "championship") {
      c += 0.04;
    } else if (sportsRung === "playoffs" || sportsRung === "post-season") {
      c += 0.02;
    }

    // High cultural activity boosts emergence
    if (dynamics.culturalActivity >= 1.4) {
      c += 0.03;
    }

    // High community engagement boosts emergence
    if (dynamics.communityEngagement >= 1.4) {
      c += 0.03;
    } else if (dynamics.communityEngagement <= 0.7) {
      c -= 0.02;
    }

    // Quiet holidays reduce emergence (offices closed, less activity)
    var quietHolidays = ["Holiday", "NewYear", "Easter"];
    if (quietHolidays.indexOf(holiday) >= 0) {
      c -= 0.03;
    }

    // Cap
    if (c > 0.45) c = 0.45;
    if (c < 0.05) c = 0.05;

    return c;
  }

  // Track promotions for summary
  var promotions = [];
  // engine.148: the migration wave — under-floor hoods take their fill straight
  // from the waiting room, most-deficient hood first, World_Config
  // hoodFloorPromotePerCycle rows a cycle. Everyone else still earns the row
  // at EmergenceCount 3 through the lottery below (engine.58).
  var waveRows = selectFloorWaveRows_(ctx, gVals, gNeigh, gStat, gSex, gEmergedCycle, cycle, rng, gBirthYear, gAge);
  var waveCount = 0;

  // ═══════════════════════════════════════════════════════════════════════════
  // MAIN LOOP
  // ═══════════════════════════════════════════════════════════════════════════
  var place390 = { pool: undefined, tracked: {}, dials: unemploymentDials_(ctx) }; // engine.390: read before any row moves
  for (var r = 1; r < gVals.length; r++) {

    var row = gVals[r];
    var emergence = Number(row[gEmer] || 0);
    var status = (row[gStat] || "").toString();

    // Only active candidates
    if (status !== "Active") continue;
    // engine.94 B.3 v3 F2 (codex 2026-10-08 F2): a pool row the approval writer
    // minted as a challenger this fire is taken — Phase5-ApprovalRatings runs
    // before this phase and its Emerged cell lands only at Phase 10.
    if (ctx.civicGcTaken && ctx.civicGcTaken[r]) continue;
    var inWave = !!waveRows[r]; // engine.148: wave rows skip the tick gate and the roll
    if (!inWave) {
      if (emergence < 3) continue;
      var chance = promotionChance(0.20, row);
      if (rng() > chance) continue;
    } else {
      waveCount++;
    }

    // === Promote to Tier-4 (S320: lottery entry tier — climbs via UsageCount) ===
    var first = row[gFirst] || "";
    var last = row[gLast] || "";
    // engine.304 (R19): age from BirthYear — a blank Age read as 30 would mint a pooled child as a worker
    var rowBY = gBirthYear >= 0 ? (Number(row[gBirthYear]) || 0) : 0;
    var rowAgeCell = gAge >= 0 ? String(row[gAge]).trim() : ''; // agy review §4: an explicit Age 0 is a newborn, not 30
    var age = rowBY > 1900 ? simYear - rowBY : ((rowAgeCell !== '' && isFinite(Number(rowAgeCell))) ? Number(rowAgeCell) : 30);
    var neigh = validateNeighborhood(row[gNeigh] || "Downtown");
    var occ = row[gOcc] || "Citizen";

    var popId = nextPopId();
    var newRow = [];
    for (var nr = 0; nr < lHeader.length; nr++) {
      newRow.push("");
    }

    // v2.3: Prefer Generic_Citizens BirthYear if exists and valid
    var birthYear = simYear - age;
    if (gBirthYear >= 0) {
      var sheetBirthYear = Number(row[gBirthYear] || 0);
      if (sheetBirthYear > 1900) {
        birthYear = sheetBirthYear;
      }
    }

    newRow[iPopID] = popId;
    newRow[iFirst] = first;
    if (iMiddle >= 0) newRow[iMiddle] = "";
    newRow[iLast] = last;
    if (iOriginGame >= 0) newRow[iOriginGame] = "";
    // v2.3: Use "no" to match ledger convention
    if (iUNI >= 0) newRow[iUNI] = "no";
    if (iMED >= 0) newRow[iMED] = "no";
    if (iCIV >= 0) newRow[iCIV] = "no";
    if (iClock >= 0) newRow[iClock] = "ENGINE";
    if (iTier >= 0) newRow[iTier] = 4; // S320: entry at T4, was 3
    if (iRoleType >= 0) newRow[iRoleType] = occ;
    if (iStatus >= 0) newRow[iStatus] = "Active";
    if (iBirthYear >= 0) newRow[iBirthYear] = birthYear;

    if (iNeighborhood >= 0) {
      newRow[iNeighborhood] = neigh;
    }

    // engine.62b (S322): derived economic profile at emergence — this path
    // minted name+role+tier only; Income/Gender/Debt/Stage/Years/Edu/NetWorth
    // landed blank (C105: POP-01057/01058). Same utilities/citizenDerivation
    // algorithms the intake path uses; seed convention First|Last|POPID.
    // MaritalStatus is 'single' by design, never derived-married — a married
    // status without a SpouseId row would be a phantom marriage; the marriage
    // market weds them organically (blank marital never enters the pool).
    var dSeed = first + '|' + last + '|' + popId;
    var dRetired = age >= 65;
    var dYears = deriveYearsInCareer_(dSeed, age, dRetired ? 'retired' : '');
    if (dYears > Math.max(0, age - 18)) dYears = Math.max(0, age - 18);
    var dStage = age < 22 ? 'student' : (dRetired ? 'retired' : (dYears >= 5 ? 'mid-career' : 'entry-level'));
    // engine.293: the job pays, as at the intake door (engine.172) — this door priced
    // by lookupIncome_ alone (exact catalog hit, else a flat 60000), so a migration
    // wave's line cook, barista and taxi driver all arrived at $60,000. Seeded, no rng.
    // A stage that earns nothing here (student / retired) or a title no field places
    // keeps lookupIncome_; the miss is named in the log and shows on the ledger as an
    // arrival at exactly the fallback with an unplaced title — map the title to fix it.
    var dIncome = (typeof jobReferencePay_ === 'function') ? jobReferencePay_(occ, '', dStage, dSeed, { years: dYears, tier: 4 }) : null;
    if (dIncome === null) {
      dIncome = lookupIncome_(occ);
      if (age >= 22 && !dRetired && dIncome === FALLBACK_INCOME_) {
        Logger.log('checkForPromotions_ engine.293: no pay rule places "' + occ + '" (' + popId + ') — kept ' + dIncome);
      }
    }
    var setL = function(n, v) { var i9 = idxL(n); if (i9 >= 0) newRow[i9] = v; };
    // engine.67 step 4 (S325 matrix): minor guard — this path had none, so a
    // child-age GC row promoted with a full adult economic profile. Minors
    // emerge as students with zero economics (S320 minor-income convention,
    // same as processAdvancementIntake's advIsMinor gate and newborn seeding).
    if (age < 18) {
      dIncome = 0;
      dYears = 0;
      if (iRoleType >= 0) newRow[iRoleType] = 'student';
    }
    setL('Income', dIncome);
    setL('YearsInCareer', dYears);
    setL('CareerStage', dStage);
    setL('EducationLevel', deriveEducationLevel_(dSeed, neigh, age, null));
    setL('DebtLevel', age < 18 ? 0 : deriveDebtLevel_(dSeed, age, dIncome));
    setL('NetWorth', age < 18 ? 0 : deriveNetWorth_(dSeed, age, dIncome, dRetired ? 'retired' : ''));
    setL('MaritalStatus', age < 18 ? 'youth' : 'single'); // engine.302: a minor is youth
    var gcSex = gSex >= 0 ? String(row[gSex] || '').toLowerCase() : '';
    setL('Gender', (gcSex === 'male' || gcSex === 'female') ? gcSex : deriveGender_(dSeed, neigh));

    // ═══════════════════════════════════════════════════════════════════════
    // WORLD-AWARE LIFEHISTORY CONTEXT (v2.2)
    // ═══════════════════════════════════════════════════════════════════════
    var context = inWave ? ("Migration wave: settled " + neigh + " under the citizen floor. ") : ""; // engine.148

    // Seasonal context
    if (season === "Spring") context += "Promoted during spring renewal. ";
    if (season === "Fall") context += "Promoted during fall civic cycle. ";

    // Weather context
    if (weather.impact >= 1.3) context += "Weather volatility shaped community visibility. ";
    if (weatherMood.perfectWeather) context += "Perfect weather highlighted their presence. ";

    // Chaos context
    if (chaos.length > 0) context += "Cycle marked by heightened city movement. ";

    // Sentiment context
    if (dynamics.sentiment >= 0.3) context += "Positive public sentiment supported emergence. ";

    // Economic context
    if (econMood >= 65) context += "Economic optimism boosted visibility. ";
    if (econMood <= 35) context += "Emerged despite economic uncertainty. ";

    // Calendar context (v2.2)
    if (holiday !== "none") {
      var holidayContextMap = {
        "Thanksgiving": "Emerged during Thanksgiving community gathering. "
      };
      if (holidayContextMap[holiday]) {
        context += holidayContextMap[holiday];
      }
    }

    if (isFirstFriday) {
      if (artsNeighborhoods.indexOf(neigh) >= 0) {
        context += "First Friday art walk brought them into the spotlight. ";
      } else {
        context += "First Friday energy rippled across the city. ";
      }
    }

    if (isCreationDay) {
      context += "Creation Day marked their entry into Oakland's story. ";
    }

    if (sportsSeason === "championship") {
      context += "Championship excitement elevated community visibility. ";
    } else if (sportsSeason === "playoffs") {
      context += "Playoff energy increased neighborhood activity. ";
    }

    if (dynamics.culturalActivity >= 1.4) {
      context += "High cultural activity supported their emergence. ";
    }

    if (dynamics.communityEngagement >= 1.4) {
      context += "Strong community engagement welcomed their presence. ";
    }

    if (iLife >= 0) {
      newRow[iLife] = inWave
        ? ("Arrived in " + neigh + " with the Cycle " + cycle + " migration wave — one of the households that filled the neighborhood's empty streets. " + context)
        : ("The record catches up: name kept surfacing until Cycle " + cycle + " made it official. Settled in " + neigh + ". " + context);
    }
    if (iCreatedAt >= 0) newRow[iCreatedAt] = ctx.now;
    if (iLastUpdated >= 0) newRow[iLastUpdated] = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);  // infrastructure.22: in-world, not wall-clock
    if (iOriginVault >= 0) newRow[iOriginVault] = "Engine";

    // ═══════════════════════════════════════════════════════════════════════
    // WRITE TO LEDGER — Phase 42 §5.6: push to ctx.ledger.rows; flip dirty.
    // Phase 10 consolidated commit auto-extends the sheet (setValues beyond
    // current bounds writes new rows). No separate append intent (impl #18).
    // ═══════════════════════════════════════════════════════════════════════
    // engine.390 U15 (builder 2026-12-09, "Look for an opening like any newcomer"): this door wrote a title and a priced
    // Income and never an employer — 55 on the ledger, every one blank. An adult is placed by the intake mint's rule:
    // hired where their field has room, else Unemployed off the pay just priced (U16: 65+ arrive Retired, their line
    // after the arrival line — so this runs once the LifeHistory cell is written).
    if (age >= 18) placePromotedAdult390_(ctx, newRow, idxL, occ, neigh, dSeed, cycle, place390, age);
    ctx.ledger.rows.push(newRow);
    ctx.ledger.dirty = true;

    // ═══════════════════════════════════════════════════════════════════════
    // LOG EVENT
    // ═══════════════════════════════════════════════════════════════════════
    if (logSheet) {
      logSheet.appendRow([
        (typeof inWorldStamp_ === 'function' ? inWorldStamp_(ctx) : ctx.now), // G-EC71: sim clock
        popId,
        (first + ' ' + last).trim(),
        "Promotion",
        "Emerged into Tier-4 in " + neigh,
        neigh,
        cycle
      ]);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // v2.3: MARK GENERIC SHEET (header-based, no offset assumptions)
    // ═══════════════════════════════════════════════════════════════════════
    generic.getRange(r + 1, gStat + 1).setValue("Emerged");

    // Only write emergence tracking columns if they exist by header
    if (gEmergedCycle >= 0) {
      generic.getRange(r + 1, gEmergedCycle + 1).setValue("Cycle " + cycle);
    }
    if (gEmergenceContext >= 0) {
      generic.getRange(r + 1, gEmergenceContext + 1).setValue(context.trim());
    }

    // Track for summary
    promotions.push({
      popId: popId,
      name: (first + " " + last).trim(),
      neighborhood: neigh,
      wave: inWave, // engine.148
      occupation: occ,
      calendarContext: {
        holiday: holiday,
        isFirstFriday: isFirstFriday,
        isCreationDay: isCreationDay,
        sportsSeason: sportsSeason
      }
    });

    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
  }

  // Summary
  S.promotions = promotions;
  S.promotionsCount = promotions.length;
  S.hoodFloorWaveCount = waveCount; // engine.148
  ctx.summary = S;

  if (promotions.length > 0) {
    Logger.log("checkForPromotions_ v2.3: " + promotions.length + " citizens promoted (" + waveCount + " by migration wave)");
  }
}


/**
 * ============================================================================
 * PROMOTION ENGINE REFERENCE v2.3
 * ============================================================================
 *
 * v2.3 FIXES:
 * - POPID mint: engine.90 shared allocator (nextPopIdLocked_)
 * - Deterministic neighborhood: expanded mappings, no random fallback
 * - Required column guard: aborts if POPID/First/Last/Tier/Status missing
 * - Header-based Generic writes: uses EmergedCycle/EmergenceContext by name
 * - BirthYear preservation: prefers Generic_Citizens value if > 1900
 * - UNI/MED/CIV: uses "no" to match ledger convention
 *
 * BASE CHANCE: 0.20 (20%)
 * EMERGENCE THRESHOLD: 3+
 *
 * CHANCE MODIFIERS:
 *
 * SEASONAL:
 * - Spring: +0.05
 * - Fall: +0.03
 *
 * WEATHER:
 * - Impact ≥1.3: +0.02
 * - Perfect weather: +0.02
 *
 * WORLD STATE:
 * - Chaos events: +0.04
 * - Positive sentiment: +0.03
 * - Negative sentiment: -0.02
 * - Good economy: +0.02
 * - Bad economy: -0.02
 *
 * CALENDAR MODIFIERS (v2.2):
 *
 * | Factor | Effect |
 * |--------|--------|
 * | Gathering holidays | +0.03 |
 * | Cultural holidays | +0.04 |
 * | Oakland holidays | +0.05 |
 * | Major holiday priority | +0.02 |
 * | First Friday | +0.04 |
 * | FF + arts neighborhood | +0.03 additional |
 * | FF + creative occupation | +0.03 additional |
 * | Creation Day | +0.05 |
 * | Championship | +0.04 |
 * | Playoffs | +0.02 |
 * | High cultural activity | +0.03 |
 * | High community engagement | +0.03 |
 * | Low community engagement | -0.02 |
 * | Quiet holidays | -0.03 |
 *
 * CHANCE CAP: 0.05 - 0.45
 *
 * NEIGHBORHOODS (12):
 * - Temescal, Downtown, Fruitvale, Lake Merritt
 * - West Oakland, Laurel, Rockridge, Jack London
 * - Uptown, KONO, Chinatown, Piedmont Ave
 *
 * NEIGHBORHOOD MAPPINGS (v2.3 - deterministic):
 * - Eastlake/Adams Point/Grand Lake/Lakeshore → Lake Merritt
 * - Ivy Hill/San Antonio → Fruitvale
 * - Dimond/Glenview/Maxwell Park → Laurel
 * - Old Oakland/City Center → Downtown
 * - Jack London Square → Jack London
 * - Koreatown-Northgate/Koreatown/Northgate → KONO
 * - Montclair/Claremont → Rockridge
 * - Longfellow/Shafter → Temescal
 * - Golden Gate/McClymonds/Prescott/Hoover-Foster → West Oakland
 * - Unknown → Downtown (deterministic fallback)
 *
 * ARTS NEIGHBORHOODS (First Friday bonus):
 * - Uptown, KONO, Temescal, Jack London
 *
 * CREATIVE OCCUPATIONS (First Friday bonus):
 * - artist, musician, designer, writer, performer
 *
 * GENERIC_CITIZENS OPTIONAL COLUMNS:
 * - EmergedCycle: written if header exists
 * - EmergenceContext: written if header exists
 *
 * ============================================================================
 */

// engine.148: pick the migration-wave rows. Greedy by deficit — each pick goes
// to the hood currently furthest under World_Config hoodCitizenFloor (counting
// this cycle's earlier picks), drawn uniformly among that hood's Active rows.
// Returns { sheetRowIndex: hood }. Empty when the cell is 0 or nobody is
// waiting in an under-floor hood.
/**
 * engine.390 U15 — the promotion door places an adult the way the intake mint does (pickMintEmployer_ over
 * buildMintBizPool_, room = stated headcount over the tracked Active staff, reserved within the batch). A business:
 * EmployerBizId, a headcount signal, the field tag. SELF_EMPLOYED / UNTRACKED (a self-employed title, a title with no
 * field): the marker. No open seat: beginUnemployment_ off the row's Income. state carries the pool across one fire.
 */
function placePromotedAdult390_(ctx, newRow, idxL, occ, neigh, seed, cycle, state, age) {
  var iEmp = idxL('EmployerBizId'), iStat = idxL('Status'), iTags = idxL('SkillTags'), iInc = idxL('Income');
  if (iEmp < 0) return null;
  if (state.pool === undefined) {
    state.pool = ctx.ss ? buildMintBizPool_(ctx.ss) : null; // processAdvancementIntake.js (shared scope); missing = a thrown error, never a silent no-op (agy diff §5.2)
    state.tracked = {};
    var rows = ctx.ledger.rows;
    if (state.pool && iStat >= 0) {
      for (var t = 0; t < rows.length; t++) {
        var tr = rows[t];
        if (!tr || String(tr[iStat] || 'active').trim().toLowerCase() !== 'active') continue;
        var te = String(tr[iEmp] || '').trim();
        if (te.indexOf('BIZ-') === 0) state.tracked[te] = (state.tracked[te] || 0) + 1;
      }
    }
  }
  var pool = state.pool, tracked = state.tracked;
  var hasRoom = function (bid) {
    if (!pool) return false;
    var st = pool.statedById[bid];
    return st !== null && st !== undefined && st > (tracked[bid] || 0);
  };
  var pick = pickMintEmployer_(occ, neigh, 'ENGINE', seed, pool, hasRoom);
  if (pick.bizId) {
    newRow[iEmp] = pick.bizId;
    tracked[pick.bizId] = (tracked[pick.bizId] || 0) + 1;
    var cs = ctx.summary && ctx.summary.careerSignals;
    if (cs && cs.businessDeltas) {
      if (!cs.businessDeltas[pick.bizId]) cs.businessDeltas[pick.bizId] = { gained: 0, lost: 0 };
      cs.businessDeltas[pick.bizId].gained += 1;
    }
  } else if (pick.sentinel) {
    newRow[iEmp] = pick.sentinel;
  } else if (pick.seeking) {
    beginNoSeatArrival_(ctx, newRow, ctx.ledger.headers, cycle, iInc >= 0 ? (Number(newRow[iInc]) || 0) : 0, state.dials, age); // U16: 65+ arrive Retired
  }
  if (iTags >= 0 && !String(newRow[iTags] || '').trim()) {
    var f = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(occ) : null;
    if (!f && pick.bizId && pool && pool.fieldById) f = pool.fieldById[pick.bizId] || null;
    if (f) newRow[iTags] = f;
  }
  return pick;
}

function selectFloorWaveRows_(ctx, gVals, gNeigh, gStat, gSex, gEmergedCycle, cycle, rng, gBirthYear, gAge) {
  var quota = ctx && ctx.config ? Number(ctx.config.hoodFloorPromotePerCycle) : NaN;
  if (!isFinite(quota)) {
    throw new Error('selectFloorWaveRows_: World_Config hoodFloorPromotePerCycle missing — the engine.148 self-arm did not run (ADR-0015).');
  }
  var picked = {};
  if (quota <= 0 || gNeigh < 0) return picked;
  var floor = Number(ctx.config.hoodCitizenFloor);
  // engine.148 (builder 2026-09-05): the wave draws the sex the tracked ledger
  // is short of — the sim runs male-heavy, so today that is women. Within the
  // chosen hood, rows of the preferred sex are drawn first; the rest only when
  // none are left. Self-correcting: the preference flips when the ledger does.
  var prefer = waveSexPreference_(ctx);
  var byHood = {};
  var bornThisCycle = "Cycle " + cycle; // the feeder stamps EmergedCycle at creation
  var waveYear = (gBirthYear >= 0 || gAge >= 0) ? simYearOf_(ctx, cycle) : 0; // engine.304
  for (var r = 1; r < gVals.length; r++) {
    if ((gVals[r][gStat] || "").toString() !== "Active") continue;
    if (ctx.civicGcTaken && ctx.civicGcTaken[r]) continue; // engine.94 B.3 v3 F2: taken by a civic mint this fire
    // engine.148: a row minted into the waiting room this cycle (Phase5-GenericCitizens
    // runs first and writes direct) waits at least one cycle before a wave can take it.
    if (gEmergedCycle >= 0 && String(gVals[r][gEmergedCycle] || "").trim() === bornThisCycle) continue;
    var hood = resolveHoodOrChild_(ctx, gVals[r][gNeigh]);
    if (!hood) continue;
    if (!byHood[hood]) byHood[hood] = { preferred: [], other: [] };
    var sx = gSex >= 0 ? String(gVals[r][gSex] || '').trim().toLowerCase() : '';
    // engine.304: the preference answers an adult imbalance — a minor waits in the other line (ruled: kids reach the ledger through the wave too)
    var wby = (waveYear && gBirthYear >= 0) ? (Number(gVals[r][gBirthYear]) || 0) : 0;
    var wAge = (waveYear && gAge >= 0) ? String(gVals[r][gAge]).trim() : '';
    var minor = wby > 0 ? (waveYear - wby) < 18 : (wAge !== '' && Number(wAge) < 18); // the mint's own read order (BirthYear, then Age)
    (prefer && sx === prefer && !minor ? byHood[hood].preferred : byHood[hood].other).push(r);
  }
  var added = {};
  for (var q = 0; q < quota; q++) {
    var best = null, bestDeficit = 0;
    var hoods = underFloorHoods_(ctx);
    for (var h = 0; h < hoods.length; h++) {
      var name = hoods[h];
      if (!byHood[name] || (!byHood[name].preferred.length && !byHood[name].other.length)) continue;
      var deficit = (floor - (getHoodHeadcount_(ctx, name) + (added[name] || 0))) / floor;
      if (deficit > bestDeficit) { bestDeficit = deficit; best = name; }
    }
    if (!best) break;
    var list = byHood[best].preferred.length ? byHood[best].preferred : byHood[best].other;
    var idx = Math.floor(rng() * list.length);
    picked[list[idx]] = best;
    list.splice(idx, 1);
    added[best] = (added[best] || 0) + 1;
  }
  return picked;
}

// engine.148: 'female' when Active ledger citizens are under half female,
// 'male' when over, null at parity or when the ledger carries no Gender column.
function waveSexPreference_(ctx) {
  var L = ctx && ctx.ledger;
  if (!L || !L.headers) return null;
  var iG = L.headers.indexOf('Gender'), iS = L.headers.indexOf('Status');
  if (iG < 0) return null;
  var f = 0, m = 0;
  for (var r = 0; r < L.rows.length; r++) {
    var row = L.rows[r];
    if (!row) continue;
    if (iS >= 0 && !/^(active|unemployed)$/.test(String(row[iS] || '').trim().toLowerCase())) continue; // engine.390: an Unemployed citizen is a living resident like any Active one
    var g = String(row[iG] || '').trim().toLowerCase();
    if (g === 'female') f++; else if (g === 'male') m++;
  }
  if (f + m === 0 || f === m) return null;
  return f < m ? 'female' : 'male';
}
