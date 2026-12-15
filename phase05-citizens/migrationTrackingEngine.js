/**
 * ============================================================================
 * MIGRATION TRACKING ENGINE v1.2
 * ============================================================================
 *
 * Tracks individual migration decisions, displacement risk, and migration events.
 *
 * Part of: Week 4 Gentrification & Migration Tracking
 *
 * Features:
 * - Displacement risk assessment (0-10 scale)
 * - Migration intent tracking (staying → considering → planning-to-leave)
 * - Migration reason detection (job, family, cost, crime, opportunity, displaced)
 * - Intra-city relocation (v1.2 / engine.55 S316): the intent ladder resolves
 *   as moved-within — whole households sort toward economically-fitting
 *   neighborhoods (pressure lane sorts down, misfit lane sorts up), scored
 *   against same-cycle trajectory state (rent/income/pressure/trajectory)
 *   from Phase5-Trajectory. Fills AN-AQ (MigrationReason / Destination /
 *   MigratedCycle) which were dead since Week 4. Nodes stay permanent —
 *   every move is inside the canonical Neighborhood_Map node set.
 * - Push/pull factor analysis
 *
 * v1.1 Phase 42 §5.6 alignment (S200):
 * - Simulation_Ledger reads/writes route through shared ctx.ledger.
 *   Pre-v1.1 the engine read SL via getDataRange (saw cycle-start state,
 *   missed cohort-A run*Engine mutations + the Income/WealthLevel/Education
 *   updates GenWealth and EducationCareer just made earlier in Phase 5)
 *   and wrote DisplacementRisk + MigrationIntent back via direct setValues
 *   that Phase 10 commitSimulationLedger_ silently clobbered. Risk + intent
 *   updates were lost every cycle since §5.6 went live S188.
 *   Caught by S200 cohort-C audit; S185's §5.6.6 categorical orphan-clear
 *   missed it (audit grepped file names but the cycle entry point is
 *   processMigrationTracking_, not the file name).
 * - Helper readers for Neighborhood_Map + Household_Ledger stay direct —
 *   those are own-tracking sheets, not affected by §5.6.
 *
 * Integration:
 * - Reads Simulation_Ledger via ctx.ledger
 * - Reads Household_Ledger for rent burden data (own tracking, direct)
 * - Reads Neighborhood_Map for housing pressure (S315 trajectory block)
 *   (own tracking, direct)
 * - Writes displacement risk and migration intent to ctx.ledger.rows;
 *   Phase 10 commits in single consolidated intent
 * - Logs migration events to Migration_Events sheet (TODO — placeholder)
 * - Generates story hooks for forced migrations
 *
 * Story Hooks:
 * - FORCED_MIGRATION (severity 7): High-risk citizen planning an income-fit move
 * - MASS_EXODUS (severity 8): 5+ residents planning to leave the same neighborhood
 * - RETURN_MIGRATION (severity 4): Citizen returns to Oakland after leaving
 * - CITIZEN_RELOCATED (severity 5): unit completed an intra-city move (engine.55)
 *
 * ============================================================================
 */

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ════════════════════════════════════════════════════════════════════════════

// NODES ARE PERMANENT (S257 + S313, Mike-direct). The Simulation_Ledger is a
// representative sample (~1 node : 438 sim-people) — an individual node leaving
// asserts hundreds left, which the engine can never justify. So the intent
// ladder deliberately TOPS OUT at planning-to-leave: migration produces texture
// and pressure, never departures. The former 'left' exit state was an unwired
// constant (zero writers, verified S313) and is removed so no future session
// "completes" the state machine. Do NOT add an exit state without Mike's
// explicit go. Plan: docs/plans/2026-06-14-ledger-representative-sample-migration-removal.md
var MIGRATION_INTENT = {
  STAYING: 'staying',
  CONSIDERING: 'considering',
  PLANNING: 'planning-to-leave'
};

var MIGRATION_REASONS = {
  JOB: 'job',
  FAMILY: 'family',
  COST: 'cost',
  CRIME: 'crime',
  OPPORTUNITY: 'opportunity',
  DISPLACED: 'displaced'
};

var EVENT_TYPES = {
  MOVED_IN: 'moved-in',
  MOVED_OUT: 'moved-out',
  MOVED_WITHIN: 'moved-within',
  RETURNED: 'returned'
};

// S316 savings wiring: months of rent a household must hold in reserve for
// HouseholdSavings to absorb rent-burden risk (same constant class as the
// stress check in householdFormationEngine — keep the two aligned).
var SAVINGS_BUFFER_MONTHS = 12;

// engine.93 Task 10: per-household-move housing-pressure deltas, published to
// S.relocationPressureDeltas and consumed by neighborhoodTrajectoryEngine (the
// only writer of the HousingPressure column, 0–10 scale, rent kicker at >= 8).
// Asymmetric by design — arrival tightens a market faster than departure eases
// it. Sized so a hood absorbing ~10 net household arrivals gains ~1 full point.
var RELOCATION_PRESSURE_IN = 0.1;
var RELOCATION_PRESSURE_OUT = -0.05;

// Displacement risk weights
var RISK_WEIGHTS = {
  RENT_BURDEN_HIGH: 4,        // Rent >50% income
  RENTER: 2,                  // Renter vs owner
  INCOME_BELOW_MEDIAN: 3,     // Income < neighborhood median
  RENT_INCREASE_SEVERE: 5     // Rent increase >20% in 1 year
};

// engine.55 — intra-city relocation (S316). Resolves the intent ladder WITHIN
// the permanent-nodes rule: planning-to-leave -> moved-within, never an exit.
// Citizens spawn into random neighborhoods at ingest; this is the slow-burn
// sorter that moves them (whole household as one unit) toward neighborhoods
// their economic life actually fits, using the same-cycle trajectory state
// exported by Phase5-Trajectory (ctx.summary.neighborhoodTrajectory).
var RELOCATION = {
  // engine.161 (S416, builder 2026-09-04: "2 is too slow and defeats everything we
  // just built"): the per-cycle ceiling is a SHARE of the city's movable units
  // (World_Config relocationMaxShare, 0.05 → ≈43 of 849 at C105), not a fixed 2.
  // It exists only to stop a whole-city stampede in one week; normal cycles
  // (≈5–12 attempts) never touch it. Physics decides who moves.
  MAX_UNITS_PER_CYCLE: 2,     // legacy floor — the share rule below replaces it (relocationCap_)
  PRESSURE_MOVE_CHANCE: 0.35, // per-cycle roll for planning-to-leave units
  MISFIT_MOVE_CHANCE: 0.15,   // per-cycle roll for economic-misfit units (slower burn)
  MISFIT_INCOME_RATIO: 1.5,   // engine.173 (2026-09-07, builder): unit income >= 1.5x hood median = under-housed. At 2.5x, 9 of 699 working adults ever cleared it — nobody's pay rise opened the door; at 1.5x ~54 do, and the destination score already prefers the empty mid-priced hoods
  MAX_BURDEN: 0.40,           // never move where rent > 40% of monthly income
  TARGET_BURDEN: 0.30,        // affordability scoring peak (rent = 30% of monthly income)
  MIN_SCORE_GAIN: 1.5         // destination must beat current hood by this margin
};


// ════════════════════════════════════════════════════════════════════════════
// MAIN ENGINE
// ════════════════════════════════════════════════════════════════════════════

function processMigrationTracking_(ctx) {
  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  if (!ctx.ledger) {
    throw new Error('processMigrationTracking_: ctx.ledger not initialized');
  }
  var cycle = (ctx.summary && ctx.summary.cycleId) || (ctx.config && ctx.config.cycleCount) || 0;

  Logger.log('processMigrationTracking_ v1.1: Starting...');

  var results = {
    assessed: 0,
    highRisk: 0,
    events: 0,
    displaced: 0
  };

  // Step 1: Assess displacement risk for all citizens
  var riskResults = assessDisplacementRisk_(ctx, cycle);
  results.assessed = riskResults.assessed;
  results.highRisk = riskResults.highRisk;

  // Step 2: Update migration intent based on risk
  var intentResults = updateMigrationIntent_(ctx, cycle);

  // Step 3: Process migration events (simulated for now - will be driven by other systems)
  // For now, just track existing displaced citizens
  var eventResults = processMigrationEvents_(ctx, cycle);
  results.events = eventResults.events;
  results.displaced = eventResults.displaced;

  // Step 4: Generate story hooks
  var hookResults = generateMigrationHooks_(ctx, cycle);

  Logger.log('processMigrationTracking_ v1.1: Complete.');
  Logger.log('  Assessed: ' + results.assessed + ', High risk: ' + results.highRisk + ', Events: ' + results.events);

  return results;
}


// ════════════════════════════════════════════════════════════════════════════
// DISPLACEMENT RISK ASSESSMENT
// ════════════════════════════════════════════════════════════════════════════

function assessDisplacementRisk_(ctx, cycle) {
  // Phase 42 §5.6: read/mutate ctx.ledger.rows; Phase 10 commits.
  // Helper readers (Neighborhood_Map, Household_Ledger) stay direct — those
  // are own-tracking sheets, not affected by §5.6.
  var ss = ctx.ss;
  var simHeader = ctx.ledger.headers;
  var simRows = ctx.ledger.rows;
  if (!simRows.length) return { assessed: 0, highRisk: 0 };

  var idx = function(n) { return simHeader.indexOf(n); };
  var iStatus = idx('Status');
  var iNeighborhood = idx('Neighborhood');
  var iDisplRisk = idx('DisplacementRisk');
  var iHouseholdId = idx('HouseholdId');

  if (iDisplRisk < 0) return { assessed: 0, highRisk: 0 };

  // engine.403 step 1 (2026-12-11): the leaving score counts money only — the household's rent against its
  // live income, and whether it holds a year of rent saved. The hood's HousingPressure, schooling and age are
  // not reasons anyone leaves; their terms and the Neighborhood_Map read for the hood number are gone.

  // Load household housing facts (Household_Ledger — direct read; if Week 1 deployed)
  var householdHousing = {};
  if (iHouseholdId >= 0) {
    householdHousing = buildHouseholdHousingMap_(ss);
  }

  // S316 fix: Household_Ledger.HouseholdIncome is seeded at formation and goes
  // stale (C129 audit: 123/276 active households under half their members'
  // live SL income sum — a 192k earner got "priced out" off a 50k ledger
  // value). Burden uses the LIVE member income sum; ledger income is fallback.
  var iIncome = idx('Income');
  var liveIncomeByHH = {};
  var outOfWorkHH390 = {}, iUnempSince390 = idx('UnemployedSinceCycle'); // engine.390 U13: households with an out-of-work member
  if (iHouseholdId >= 0 && iIncome >= 0) {
    for (var li = 0; li < simRows.length; li++) {
      var liRow = simRows[li];
      if ((liRow[iStatus] || 'active').toString().toLowerCase() === 'deceased') continue;
      var liHH = liRow[iHouseholdId];
      if (!liHH) continue;
      liveIncomeByHH[liHH] = (liveIncomeByHH[liHH] || 0) + (Number(liRow[iIncome]) || 0);
      if (outOfWork_(liRow[iStatus], iUnempSince390 >= 0 ? liRow[iUnempSince390] : '')) outOfWorkHH390[liHH] = true;
    }
  }

  var assessed = 0;
  var highRisk = 0;

  for (var r = 0; r < simRows.length; r++) {
    var row = simRows[r];
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    if (status === 'deceased' || status === 'traded') continue; // engine.90 Commit 8: a traded-away player carries no Oakland displacement risk or move intent

    var neighborhood = row[iNeighborhood] || '';
    var householdId = iHouseholdId >= 0 ? (row[iHouseholdId] || '') : '';

    // Calculate displacement risk
    var risk = 0;

    // Rent burden — renters only (S316 fix: owners were getting +5 risk off
    // a housing cost they don't pay as rent), live member income sum first.
    // Savings buffer (S316 wiring): a household holding SAVINGS_BUFFER_MONTHS
    // of rent in reserve doesn't take burden risk — reserves absorb the spike.
    if (householdId && householdHousing[householdId]) {
      var hInfo = householdHousing[householdId];
      if (hInfo.housingType !== 'owned' && hInfo.rent > 0) {
        var buffered = hInfo.savings >= hInfo.rent * SAVINGS_BUFFER_MONTHS;
        var annualIncome = liveIncomeByHH[householdId] || hInfo.ledgerIncome || 0;
        // engine.390 U13: an income of 0 is weighed (at the crisis burden) when an out-of-work member is why
        var zeroOut390 = annualIncome === 0 && !!outOfWorkHH390[householdId];
        if (!buffered && (annualIncome > 0 || zeroOut390)) {
          var rentBurden = zeroOut390 ? ZERO_INCOME_RENT_BURDEN_ * 100 : Math.round((hInfo.rent * 12 / annualIncome) * 100);
          if (rentBurden > 50) risk += RISK_WEIGHTS.RENT_BURDEN_HIGH;
          if (rentBurden > 30) risk += 1;
          // engine.161: the burden itself is the cause the intent step reads —
          // a household paying half its income in rent plans to leave whatever
          // its education or its hood's pressure says. Same-cycle, ctx-scoped.
          if (!ctx._unitBurden) ctx._unitBurden = {};
          ctx._unitBurden[householdId] = rentBurden / 100;
          // engine.176 (S438): the rent collision is a cause the dials read — one
          // pressure tag on the row (Friction first, Strain ongoing, adapts after 6).
          if (rentBurden > pressureBar_(ctx, 'dialFrictionRentBurden')) {
            var iLifeP = idx('LifeHistory'), iPopP = idx('POPID');
            emitPressureTag_(ctx, row, iLifeP, String(row[iPopP] || ''), 'rent', pressureText_('rent', cycle + r), { hood: neighborhood });
          }
        }
      }
    }

    // Cap at 10
    risk = Math.min(risk, 10);

    row[iDisplRisk] = risk;
    assessed++;

    if (risk >= 7) {
      highRisk++;
    }
  }

  if (assessed > 0) {
    ctx.ledger.dirty = true;
  }

  return { assessed: assessed, highRisk: highRisk };
}

function buildHouseholdHousingMap_(ss) {
  // engine.55 (S316): raw housing facts per household. The caller computes
  // burden against LIVE member income (Household_Ledger.HouseholdIncome is
  // formation-seeded and stale — kept only as fallback). The original
  // RentBurdenPct read was dead — that column never existed in the live sheet,
  // so the burden signal was silently zero since Week 4.
  var sheet = ss.getSheetByName('Household_Ledger');
  if (!sheet) return {};

  try {
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return {};

    var header = values[0];
    var rows = values.slice(1);

    var idx = function(n) { return header.indexOf(n); };
    var iHouseholdId = idx('HouseholdId');
    var iRent = idx('MonthlyRent');
    var iIncome = idx('HouseholdIncome');
    var iType = idx('HousingType');
    var iStatus = idx('Status');
    var iSavings = idx('HouseholdSavings');
    var iCost = idx('HousingCost'), iHoodH = idx('Neighborhood');

    if (iHouseholdId < 0 || iRent < 0) return {};

    var map = {};
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var householdId = row[iHouseholdId];
      if (!householdId) continue;
      if (iStatus >= 0 && String(row[iStatus]).toLowerCase() === 'dissolved') continue;
      map[householdId] = {
        rent: Number(row[iRent]) || 0,
        housingType: iType >= 0 ? String(row[iType] || '').toLowerCase() : '',
        ledgerIncome: iIncome >= 0 ? (Number(row[iIncome]) || 0) : 0,
        savings: iSavings >= 0 ? (Number(row[iSavings]) || 0) : 0,
        housingCost: iCost >= 0 ? (Number(row[iCost]) || 0) : 0, // the owner move prices the sale off the purchase
        neighborhood: iHoodH >= 0 ? String(row[iHoodH] || '').trim() : ''
      };
    }

    return map;
  } catch (err) {
    // Household_Ledger might not exist if Week 1 not deployed
    return {};
  }
}


// ════════════════════════════════════════════════════════════════════════════
// MIGRATION INTENT
// ════════════════════════════════════════════════════════════════════════════

function updateMigrationIntent_(ctx, cycle) {
  // Phase 42 §5.6: read/mutate ctx.ledger.rows; sees DisplacementRisk values
  // assessDisplacementRisk_ just wrote earlier in this engine.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { updated: 0 };

  var idx = function(n) { return header.indexOf(n); };
  var iStatus = idx('Status');
  var iDisplRisk = idx('DisplacementRisk');
  var iMigIntent = idx('MigrationIntent');
  var iHH = idx('HouseholdId');

  if (iMigIntent < 0 || iDisplRisk < 0) return { updated: 0 };

  // engine.161: the household engine's own lines (RENT_BURDEN_CRISIS 0.50 /
  // RENT_BURDEN_WARNING 0.40, householdFormationEngine.js) — a household at
  // the crisis line plans to leave; at the warning line it considers. The
  // relocation is the escape the crisis dissolution otherwise beats to it.
  var burdenPlan = (typeof RENT_BURDEN_CRISIS === 'number') ? RENT_BURDEN_CRISIS : 0.50;
  var burdenConsider = (typeof RENT_BURDEN_WARNING === 'number') ? RENT_BURDEN_WARNING : 0.40;
  var unitBurden = ctx._unitBurden || {};

  var updated = 0;

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    if (status === 'deceased' || status === 'traded') continue; // engine.90 Commit 8: a traded-away player carries no Oakland displacement risk or move intent

    var displRisk = Number(row[iDisplRisk]) || 0;
    var currentIntent = (row[iMigIntent] || 'staying').toString().toLowerCase();
    var hhKey = iHH >= 0 ? String(row[iHH] || '').trim() : '';
    var burden = hhKey && unitBurden[hhKey] !== undefined ? unitBurden[hhKey] : 0;

    // Update intent based on risk — and, engine.161, on the burden itself
    var newIntent = currentIntent;

    if (displRisk >= 8 || burden >= burdenPlan) {
      newIntent = MIGRATION_INTENT.PLANNING;
    } else if (displRisk >= 5 || burden >= burdenConsider) {
      newIntent = MIGRATION_INTENT.CONSIDERING;
    } else {
      newIntent = MIGRATION_INTENT.STAYING;
    }

    if (newIntent !== currentIntent) {
      row[iMigIntent] = newIntent;
      updated++;
    }
  }

  if (updated > 0) {
    ctx.ledger.dirty = true;
  }

  return { updated: updated };
}


// ════════════════════════════════════════════════════════════════════════════
// MIGRATION EVENTS (SIMULATION FOR NOW)
// ════════════════════════════════════════════════════════════════════════════

function processMigrationEvents_(ctx, cycle) {
  // engine.55 (S316): the placeholder is now the intra-city relocation engine.
  var results = {
    events: 0,
    displaced: 0
  };

  // Execute intra-city moves (moved-within — nodes permanent, no exits)
  var moves = processRelocations_(ctx, cycle);
  results.events = moves.moved;

  // engine.61 wire (S321): the settled-in check — MigrationReason/Destination/
  // MigratedCycle get their first readers.
  results.settledIn = processSettledInCheck_(ctx, cycle);

  // Check for citizens with very high displacement risk
  var displaced = checkForDisplacedCitizens_(ctx, cycle);
  results.displaced = displaced.count;

  return results;
}


// ════════════════════════════════════════════════════════════════════════════
// engine.61 wire (S321) — THE SETTLED-IN CHECK
// AN-AP were written on every relocation (engine.55) and never read: the move
// happened, the why evaporated. Ten cycles after MigratedCycle, look at the
// neighborhood the citizen actually landed in (S.neighborhoodState, one-cycle
// lag) and write the verdict their cron-wake should know: did the move work?
// Fires exactly once — only at the exact cycle offset. Reads all three columns.
// ════════════════════════════════════════════════════════════════════════════
var SETTLED_IN_CYCLES = 10;

function processSettledInCheck_(ctx, cycle) {
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iMigCycle = idx('MigratedCycle'), iMigReason = idx('MigrationReason'),
      iMigDest = idx('MigrationDestination'), iHood = idx('Neighborhood'),
      iLife = idx('LifeHistory'), iStatus = idx('Status');
  if (iMigCycle < 0 || iLife < 0) return 0;
  var nbState = (ctx.summary && ctx.summary.neighborhoodState) || {};
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);

  var checked = 0;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    if (!/^(active|unemployed)$/.test((String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase())) continue; // engine.390: an Unemployed citizen is a living resident like any Active one
    var migCycle = Number(row[iMigCycle]) || 0;
    if (migCycle <= 0 || (cycle - migCycle) !== SETTLED_IN_CYCLES) continue;

    var hood = String(row[iHood] || '').trim();
    var dest = iMigDest >= 0 ? String(row[iMigDest] || '').trim() : '';
    // moved again since, or drifted off the recorded destination — no verdict
    if (dest && hood && dest !== hood) continue;
    var st = nbState[hood];
    if (!st) continue;

    var reason = iMigReason >= 0 ? String(row[iMigReason] || '').toLowerCase() : '';
    var press = (typeof st.housingPressure === 'number' && isFinite(st.housingPressure)) ? st.housingPressure : null;
    var traj = String(st.trajectory || '').toLowerCase();
    // The verdict is physics, not sentiment: a cost-driven move judged on
    // pressure where they landed; an opportunity move judged on trajectory.
    // engine.299 (codex 2026-10-18): the trajectory enum is decay | steady | growth (neighborhoodTrajectoryEngine);
    // a missing pressure or an unknown trajectory is no fact — the verdict is not written (nothing invented).
    var worked;
    if (reason.indexOf('cost') >= 0 || reason.indexOf('displaced') >= 0) {
      if (press === null) continue;
      worked = press < 7;
    } else {
      if (traj !== 'decay' && traj !== 'steady' && traj !== 'growth') continue;
      worked = traj !== 'decay';
    }
    // engine.299: the verdict carries its dial — the move worked reads composure up, same problems reads down
    // ([Home] alone maps to no dial).
    var line = worked ?
      '[Home-Composure-Up-S] ten weeks in ' + hood + ' — the move worked' :
      '[Home-Composure-Down-S] ten weeks in ' + hood + ' — same problems, new address';
    row[iLife] = (row[iLife] ? row[iLife] + '\n' : '') + stamp + ' — ' + line;
    // engine.384 (ruled 2026-12-14): the verdict goes on the log too — the same tag and text as the cell
    if (typeof queueAppendIntent_ === 'function') {
      var vPop = String(row[header.indexOf('POPID')] || '').trim();
      var vm = /^\[([^\]]+)\] (.*)$/.exec(line);
      if (vPop && vm) queueAppendIntent_(ctx, 'LifeHistory_Log', [ctx.now, vPop, '', vm[1], vm[2], hood, cycle], 'engine.384 settled-in verdict', 'citizens', 5);
    }
    checked++;
  }

  if (checked > 0) ctx.ledger.dirty = true;
  if (checked > 0) Logger.log('processSettledInCheck_ engine.61: ' + checked + ' verdict(s)');
  return checked;
}


// ════════════════════════════════════════════════════════════════════════════
// INTRA-CITY RELOCATION (engine.55, S316)
// ════════════════════════════════════════════════════════════════════════════
//
// Two eligibility lanes, one shared per-cycle cap:
//   PRESSURE lane — intent 'planning-to-leave' (risk >= 8): priced-out units
//     sort DOWN toward affordable neighborhoods.
//   MISFIT lane — unit income >= MISFIT_INCOME_RATIO x current hood median:
//     under-housed units sort UP. This corrects random neighborhood assignment
//     at ingest without needing displacement pressure.
// A unit = a household (all SL rows sharing HouseholdId move together, and the
// Household_Ledger row re-prices to the destination median rent) or a single
// citizen with no HouseholdId. Destination scoring is deterministic; only the
// move-roll consumes ctx.rng.

function buildRelocationHoodState_(ctx) {
  // Prefer the same-cycle export from Phase5-Trajectory (runs immediately
  // before this engine; its sheet intents don't commit until Phase 10).
  var S = ctx.summary || {};
  var out = {};
  var fromSummary = S.neighborhoodTrajectory || null;
  if (fromSummary) {
    for (var hood in fromSummary) {
      var t = fromSummary[hood];
      if (t && t.rent !== null && t.rent > 0 && t.income !== null && t.income > 0) {
        out[hood] = { trajectory: t.trajectory, pressure: t.pressure, rent: t.rent, income: t.income };
      }
    }
    return out;
  }
  // Fallback (manual/operator runs without Phase5-Trajectory): last-committed
  // Neighborhood_Map state, direct read (own-tracking sheet, documented exception).
  var sheet = ctx.ss.getSheetByName('Neighborhood_Map');
  if (!sheet) return out;
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return out;
  var header = values[0];
  var idx = function(n) { return header.indexOf(n); };
  var iHood = idx('Neighborhood'), iTraj = idx('NeighborhoodTrajectory'),
      iPress = idx('HousingPressure'), iRent = idx('MedianRent'), iIncome = idx('MedianIncome');
  if (iHood < 0 || iRent < 0 || iIncome < 0) return out;
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var rent = Number(row[iRent]) || 0, income = Number(row[iIncome]) || 0;
    if (!row[iHood] || rent <= 0 || income <= 0) continue;
    out[row[iHood]] = {
      trajectory: String(row[iTraj] || 'steady').toLowerCase(),
      pressure: iPress >= 0 ? (Number(row[iPress]) || 0) : 0,
      rent: rent,
      income: income
    };
  }
  return out;
}

function scoreHoodFit_(unitIncome, hood, livesThere) {
  // Deterministic fit score for a unit in a neighborhood. Higher = better fit.
  var monthly = unitIncome / 12;
  if (monthly <= 0) return null;
  var burden = hood.rent / monthly;
  // engine.403 Task 13: the score keeps its four parts, so a move can say which one carried it (moveWhy_).
  var parts = { rent: 0, growth: 0, demand: 0, level: 0 };
  // Affordability: peak at TARGET_BURDEN, falls off both directions
  parts.rent = Math.max(0, 4 - Math.abs(burden - RELOCATION.TARGET_BURDEN) * 20);
  // Trajectory: growth pulls, decay repels
  if (hood.trajectory === 'growth') parts.growth = 1.5;
  else if (hood.trajectory === 'decay') parts.growth = -2;
  // engine.403 (ruled 2026-12-12): HousingPressure is housing demand — a wanted hood is harder to get
  // into. It counts against a hood being entered, never against the hood a household already lives in
  // (livesThere): before, the same subtraction on the mover's own hood sent households out of every hood
  // at 10 (18 of 33 recorded moves C115–C119 cleared the margin only for that).
  if (!livesThere) parts.demand = -(hood.pressure / 4);
  // Class alignment: income proximity to hood median
  parts.level = Math.max(0, 3 - Math.abs(unitIncome - hood.income) / 25000);
  // summed in the order the terms were added before the parts existed — the score is the same number
  var score = 0;
  score += parts.rent;
  score += parts.growth;
  score += parts.demand;
  score += parts.level;
  return { score: score, burden: burden, parts: parts };
}

// engine.403 Task 13 — what carried a move: the part of the score that gained most, the hood moved to over
// the hood left. 'rent' (the rent sits better against the household's income), 'growth' (the hood's run:
// growth pulls, decay repels), 'level' (the household's income sits nearer the hood's own). Demand is never a
// gain — it counts only against the hood being entered. A tie goes to the first in MOVE_WHYS_. Pure.
var MOVE_WHYS_ = ['rent', 'growth', 'level'];
function moveWhy_(fromParts, toParts) {
  var why = MOVE_WHYS_[0], top = -Infinity;
  for (var i = 0; i < MOVE_WHYS_.length; i++) {
    var k = MOVE_WHYS_[i];
    var gain = (Number(toParts && toParts[k]) || 0) - (Number(fromParts && fromParts[k]) || 0);
    if (gain > top) { top = gain; why = k; }
  }
  return why;
}

// engine.403 Task 13 — the move's words come from Event_Content_Ledger, never from this file: one pick from
// the pool lifeEvent.move.<up|down>.<why>, else the plain lifeEvent.move.<up|down> pool (the shared urn's own
// fallback, eclUrnPick_ in runCivicRoleEngine.js — no line twice in a Cycle while another is unused).
// {from} and {to} are filled. The pick runs on its own stream seeded from the Cycle, not the run's dice:
// who moves, and every roll after a move, are what they were before the words moved to the tab. Both pools
// empty → '' (the caller writes the bare move) and the Cycle's count in S.moveLines.bare.
function moveLineStream_(cycle) {
  var h = 2166136261, str = 'move-lines|' + cycle;
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  var seed = h;
  return function() {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function moveLine_(ctx, cycle, dir, why, fromHood, toHood) {
  var S = ctx.summary;
  if (!S.moveLines) S.moveLines = { drawn: 0, bare: 0, byPool: {} };
  var has = function(key) { return typeof eclPoolLines_ === 'function' && eclPoolLines_(S, key).length > 0; };
  var base = 'lifeEvent.move';
  var hasWhy = !!why && has(base + '.' + dir + '.' + why);   // why '' = the plain pool only
  if (typeof eclUrnPick_ !== 'function' || (!hasWhy && !has(base + '.' + dir))) {
    S.moveLines.bare++;
    return '';
  }
  if (!ctx._moveLineRng || ctx._moveLineCycle !== cycle) { ctx._moveLineRng = moveLineStream_(cycle); ctx._moveLineDraws = {}; ctx._moveLineCycle = cycle; }
  var text = eclUrnPick_(ctx._moveLineRng, S, base, dir, hasWhy ? why : '', ctx._moveLineDraws, [], 'hardcoded.move.' + dir, false);
  var pool = hasWhy ? dir + '.' + why : dir;
  S.moveLines.drawn++;
  S.moveLines.byPool[pool] = (S.moveLines.byPool[pool] || 0) + 1;
  return String(text).replace(/\{from\}/g, fromHood).replace(/\{to\}/g, toHood);
}

// The move's destination pick: among hoods (in the order given) whose admission band
// holds this money's WealthLevel and whose rent is within RELOCATION.MAX_BURDEN of it,
// the best scoreHoodFit_, first best wins; skipHood (the hood a mover is leaving) is
// never picked. Null when no hood qualifies. engine.402: the mint places a salaried
// arrival with this same pick (placeBySalary_, processAdvancementIntake.js).
function bestHoodForMoney_(hoods, hoodNames, income, wealthLevel, admissionState, skipHood) {
  var best = null, bestName = '';
  for (var h = 0; h < hoodNames.length; h++) {
    var name = hoodNames[h];
    if (name === skipHood) continue;
    if (typeof hoodAdmits_ === 'function' && !hoodAdmits_((admissionState || {})[name], wealthLevel)) continue;
    var fit = scoreHoodFit_(income, hoods[name]);
    if (!fit || fit.burden > RELOCATION.MAX_BURDEN) continue;
    if (!best || fit.score > best.score) { best = fit; bestName = name; }
  }
  return best ? { name: bestName, score: best.score, burden: best.burden, parts: best.parts } : null;
}

// engine.161: the per-cycle move ceiling = World_Config relocationMaxShare × the
// movable units this cycle, at least 1. Missing key throws (ADR-0015, the
// engine.160 pattern) — the self-arm at open seeds it.
function relocationCap_(ctx, unitCount) {
  var share = ctx && ctx.config ? Number(ctx.config.relocationMaxShare) : NaN;
  if (isNaN(share) || share <= 0) {
    throw new Error('relocationCap_: World_Config relocationMaxShare missing or ≤ 0 — the engine.161 self-arm did not run (ADR-0015).');
  }
  return Math.max(1, Math.ceil(share * (Number(unitCount) || 0)));
}

function processRelocations_(ctx, cycle) {
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { moved: 0 };

  var rng = (typeof ctx.rng === 'function') ? ctx.rng : function() {
    throw new Error('processRelocations_: ctx.rng required (no Math.random fallback)');
  };

  var hoods = buildRelocationHoodState_(ctx);
  var hoodNames = Object.keys(hoods).sort(); // sorted — deterministic iteration
  if (hoodNames.length < 2) return { moved: 0 };
  var weekCount = { people: 0, richer: 0, cheaper: 0, cheaperFrom: {} };

  var idx = function(n) { return header.indexOf(n); };
  var iPOPID = idx('POPID'), iFirst = idx('First'), iLast = idx('Last'),
      iStatus = idx('Status'), iNeighborhood = idx('Neighborhood'),
      iIncome = idx('Income'), iHouseholdId = idx('HouseholdId'),
      iDisplRisk = idx('DisplacementRisk'), iMigIntent = idx('MigrationIntent'),
      iMigReason = idx('MigrationReason'), iMigDest = idx('MigrationDestination'),
      iMigCycle = idx('MigratedCycle'),
      iWealthLevel = idx('WealthLevel'), // engine.135 F — admission band
      iDialStateR = idx('DialState'),   // engine.178 — openness gates the misfit lane
      iLifeR = idx('LifeHistory');      // engine.299 — the move lands on the citizen's own record
  if (iNeighborhood < 0 || iIncome < 0 || iMigIntent < 0) return { moved: 0 };
  // engine.135 F (S399): the B1 hood profile (S.neighborhoodState, Phase 2)
  // carries each neighborhood's WealthLevel admission band.
  var admissionState = (ctx.summary && ctx.summary.neighborhoodState) || {};

  // ── Build move units: household groups + solo citizens, in row order ──────
  var units = [];       // { key, rowIdxs[], hood, income, planning, maxRisk }
  var byHousehold = {}; // householdId -> unit
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (/^(deceased|traded)$/.test(String(row[iStatus] || 'active').toLowerCase())) continue; // engine.90 Commit 8
    var hood = row[iNeighborhood] || '';
    if (!hoods[hood]) continue; // no canonical hood state -> not movable
    var hhId = iHouseholdId >= 0 ? (row[iHouseholdId] || '') : '';
    var income = Number(row[iIncome]) || 0;
    var planning = String(row[iMigIntent] || '').toLowerCase() === MIGRATION_INTENT.PLANNING;
    var risk = iDisplRisk >= 0 ? (Number(row[iDisplRisk]) || 0) : 0;
    if (hhId) {
      var u = byHousehold[hhId];
      if (!u) {
        u = { key: hhId, rowIdxs: [], hood: hood, income: 0, planning: false, maxRisk: 0 };
        byHousehold[hhId] = u;
        units.push(u);
      }
      if (u.hood !== hood) { u.split = true; continue; } // split household across hoods — the WHOLE unit stays: a partial move strands the out-of-hood member with their household row pointing at the new hood
      u.rowIdxs.push(r);
      u.income += income; // unit income = summed member income
      u.planning = u.planning || planning;
      u.maxRisk = Math.max(u.maxRisk, risk);
    } else {
      units.push({ key: 'POP:' + (row[iPOPID] || r), rowIdxs: [r], hood: hood,
                   income: income, planning: planning, maxRisk: risk });
    }
  }

  // ── Eligibility + roll + cap ──────────────────────────────────────────────
  var moved = 0;
  // G-EC70 (builder ruling 2026-09-22): owning and renting are separate progression
  // vehicles — ownership never flips silently, and a mortgage is never rebased to a
  // destination rent. Owner move (builder ruling 2026-09-23 — a home that locks a
  // household into its hood defeats advancement): an owned household may take the
  // MISFIT lane (moving up) — it sells, then buys or rents at the destination through
  // the wealth engine (planOwnerMove_ / executeOwnerMove_), loud on the record either
  // way. Owners never take the pressure lane here: owned rows carry no rent burden,
  // and distress sales are the stress dissolution's. Every citizen moves on the same
  // rules whatever their tier or clock (builder 2026-09-23: nobody is protected from
  // their own life); a household unknown to the ledger stays anchored.
  var housingByHH = {};
  try { housingByHH = buildHouseholdHousingMap_(ctx.ss) || {}; } catch (eOwn) { housingByHH = {}; Logger.log('processRelocations_: household housing map unavailable (' + eOwn + ') — owned units cannot be told apart this Cycle, so NO household unit relocates'); }
  // Canon anchors (2026-09-23, kimi — Mike-direct): a faith organization's
  // leader is institution-bound (INSTITUTIONS.md tracks FO/SL residence
  // drift; live case: the Temescal Islamic Center's imam moved to Rockridge
  // at C108). The set comes from the sheet itself — never a hardcoded list.
  var anchoredPopids = {};
  try {
    var foSheet = ctx.ss ? ctx.ss.getSheetByName('Faith_Organizations') : null;
    var foData = foSheet ? foSheet.getDataRange().getValues() : [];
    if (foData.length > 1) {
      var foHead = foData[0];
      var iFoPop = foHead.indexOf('LeaderPOPID'), iFoAct = foHead.indexOf('ActiveStatus');
      for (var fr = 1; fr < foData.length; fr++) {
        if (iFoAct >= 0 && String(foData[fr][iFoAct] || '').trim().toLowerCase() !== 'active') continue;
        var fp = iFoPop >= 0 ? String(foData[fr][iFoPop] || '').trim() : '';
        if (fp) anchoredPopids[fp] = true;
      }
    }
  } catch (eFo) { anchoredPopids = {}; Logger.log('processRelocations_: Faith_Organizations anchor map unavailable (' + eFo + ') — canon faith leaders are NOT anchored this Cycle'); }
  var ownedSkipped = 0;
  var anchoredSkipped = 0;
  var cap = relocationCap_(ctx, units.length); // engine.161: a share of the movable units
  for (var u2 = 0; u2 < units.length && moved < cap; u2++) {
    var unit = units[u2];
    if (unit.income <= 0 || !unit.rowIdxs.length) continue;
    if (unit.split) continue; // a member sits in another hood — move nobody
    var ownedUnit = false;
    if (unit.key.indexOf('POP:') !== 0) {
      var hType = housingByHH[unit.key] ? String(housingByHH[unit.key].housingType || '').toLowerCase() : '';
      if (hType === 'owned') {
        if (unit.planning) { ownedSkipped++; continue; } // no rent to be priced out of — distress sales are the stress dissolution's
        ownedUnit = true;
      } else if (hType !== 'rented') { ownedSkipped++; continue; } // unknown to the ledger: anchored
    }
    var anchored = false;
    for (var am = 0; am < unit.rowIdxs.length; am++) {
      if (anchoredPopids[String(rows[unit.rowIdxs[am]][iPOPID] || '').trim()]) { anchored = true; break; }
    }
    if (anchored) { anchoredSkipped++; continue; } // canon faith leader — institution-bound, never relocated here
    // A unit holding a citizen minted this Cycle stays where the mint put it for the
    // week (set by processAdvancementRows_, Phase5-Advancement, which runs first).
    var arrived = false;
    if (ctx.mintedThisCycle && ctx.mintedThisCycle.cycle === Number(cycle)) {
      for (var ar = 0; ar < unit.rowIdxs.length; ar++) {
        if (ctx.mintedThisCycle.pops[String(rows[unit.rowIdxs[ar]][iPOPID] || '').trim()]) { arrived = true; break; }
      }
    }
    if (arrived) continue;

    var current = hoods[unit.hood];
    // engine.178 (S438): the unit head's OPENNESS closes or opens the misfit door — a rigid
    // citizen never moves for money alone; a restless one clears the income ratio at
    // dialOpenMoveThresholdMult of it. By the number (engine.349 Task 14): the ratio eases
    // from openness 70 (none) through 80 (half) to 90 (all of it); the misfit odds thin from
    // openness 30 (whole) through 20 (half) to 10 (none). The pressure lane (displacement)
    // is a cause, not a want, and reads no dial.
    var headRow = rows[unit.rowIdxs[0]];
    var headBands = (iDialStateR >= 0 && typeof getCitizenDialBands_ === 'function')
      ? getCitizenDialBands_(ctx, String(headRow[iPOPID] || ''), headRow[iDialStateR] || '') : null;
    var restless = headBands ? dialHigh_(headBands.current.openness, 2) : 0;
    var rigid = headBands ? dialLow_(headBands.current.openness, 2) : 0;
    var misfitRatio = RELOCATION.MISFIT_INCOME_RATIO * (restless > 0 ? 1 + (pressureBar_(ctx, 'dialOpenMoveThresholdMult') - 1) * restless : 1);
    var misfit = rigid < 1 && unit.income >= current.income * misfitRatio;
    var lane = unit.planning ? 'pressure' : (misfit ? 'misfit' : null);
    if (!lane) continue;

    var chance = lane === 'pressure' ? RELOCATION.PRESSURE_MOVE_CHANCE : RELOCATION.MISFIT_MOVE_CHANCE;
    // engine.157 / .161: the posture multiplies the MISFIT lane only (moving up is
    // ambition); the pressure lane is the crisis escape and runs at its own odds —
    // a household pulling in under debt is not made slower to leave a rent it cannot carry.
    if (lane === 'misfit' && typeof maneuverFactor_ === 'function') chance *= maneuverFactor_(ctx, rows[unit.rowIdxs[0]][iPOPID], null);
    if (lane === 'misfit') chance *= 1 - rigid;
    if (rng() >= chance) continue;

    // ── Destination: best deterministic fit, must clear current by margin ──
    var currentFit = scoreHoodFit_(unit.income, current, true); // its own hood: demand does not count against it (engine.403)
    if (!currentFit) continue;
    // engine.135 F (S399, builder point 9): a household moves only into a
    // neighborhood that admits its money — the unit's WealthLevel (its
    // best-off member) must sit inside the destination's band. A WL9 does
    // not land in a WL 2–5 hood however the rent maths score it.
    var unitWealth = 0;
    if (iWealthLevel >= 0) {
      for (var uw = 0; uw < unit.rowIdxs.length; uw++) {
        var wlU = Number(rows[unit.rowIdxs[uw]][iWealthLevel]) || 0;
        if (wlU > unitWealth) unitWealth = wlU;
      }
    }
    var best = bestHoodForMoney_(hoods, hoodNames, unit.income, unitWealth, admissionState, unit.hood);
    var bestName = best ? best.name : '';
    if (!best || best.score < currentFit.score + RELOCATION.MIN_SCORE_GAIN) continue;

    // ── Owner move: sell here, then buy or rent there (wealth engine) ──────
    var ownerReceipt = null;
    if (ownedUnit) {
      var memberRows = [];
      for (var om = 0; om < unit.rowIdxs.length; om++) memberRows.push(rows[unit.rowIdxs[om]]);
      var hhInfo = housingByHH[unit.key];
      var ownerPlan = planOwnerMove_(ctx, hhInfo, memberRows, unit.income, bestName);
      if (!ownerPlan) continue; // destination has no market price: nothing to buy or rent
      ownerReceipt = executeOwnerMove_(ctx, ownerPlan, hhInfo, memberRows, bestName, cycle);
    }

    // ── Reason (enum) + narrative phrase ──────────────────────────────────
    // engine.299 (builder 2026-10-18: every event that fires moves a dial): the move is the citizen's own
    // event, so it carries the dial it moves — a move forced by cost reads composure down; moving up reads
    // drive up; a lateral move to a better fit reads composure up. Band M: a move is rarer and heavier than a
    // day's texture (starting value; rates are the builder's — plan §Rates).
    var reason, phrase, moveTag;
    // engine.381 (ruling 1, 2026-12-08): a planning unit whose income clears the plain move-up bar
    // (MISFIT_INCOME_RATIO x the hood median — money only, neither the openness easing nor the rigid gate)
    // is moving up: the opportunity reason and the misfit lane's own tag, never cost or displaced.
    // Who moves and where are unchanged — the lane's odds and the destination scorer ran above.
    var earnsUp = lane === 'pressure' && unit.income >= current.income * RELOCATION.MISFIT_INCOME_RATIO;
    // the misfit lane sorts to the best FIT, which is not always a richer hood
    var upward = hoods[bestName].income > current.income;
    if (earnsUp) {
      reason = MIGRATION_REASONS.OPPORTUNITY;
      moveTag = upward ? 'Relocation-Drive-Up-M' : 'Relocation-Composure-Up-M';
    } else if (unit.maxRisk >= 9) {
      reason = MIGRATION_REASONS.DISPLACED;
      moveTag = 'Relocation-Composure-Down-M';
    } else if (lane === 'pressure') {
      reason = MIGRATION_REASONS.COST;
      moveTag = 'Relocation-Composure-Down-M';
    } else {
      reason = MIGRATION_REASONS.OPPORTUNITY;
      moveTag = upward ? 'Relocation-Drive-Up-M' : 'Relocation-Composure-Up-M';
    }
    // engine.403 Task 13 (2026-12-12: the coded move phrases come out; a move's line is drawn by weight from
    // Event_Content_Ledger by what the move was). Up or down = the hood moved to against the hood left, by
    // MedianIncome; why = the part of the destination score that carried it. The owner's receipt is a fact
    // and stays appended. No pool on the tab → the bare move.
    var moveDir = upward ? 'up' : 'down';
    var moveWhy = moveWhy_(currentFit.parts, best.parts);
    // The growth lines describe the hood moved TO as on a good run. A gain that came from leaving a decaying hood for a
    // steady one is not that: it draws the plain pool of its direction.
    if (moveWhy === 'growth' && !(best.parts.growth > 0)) moveWhy = '';
    // A move made on the leave flag (the household's own rent past half its income — reason cost or displaced) is
    // not a move of choice: it draws the plain pool of its direction only, which says up or down and no reason.
    var moveWords = moveLine_(ctx, cycle, moveDir, reason === MIGRATION_REASONS.OPPORTUNITY ? moveWhy : '', unit.hood, bestName);
    phrase = moveWords + (ownerReceipt ? (moveWords ? ' — ' : '') + ownerReceipt.phrase : '');

    // ── Execute: mutate every member row in ctx.ledger (Phase 10 commits) ──
    for (var m = 0; m < unit.rowIdxs.length; m++) {
      var mRow = rows[unit.rowIdxs[m]];
      mRow[iNeighborhood] = bestName;
      mRow[iMigIntent] = MIGRATION_INTENT.STAYING;
      if (iMigReason >= 0) mRow[iMigReason] = reason;
      if (iMigDest >= 0) mRow[iMigDest] = bestName;
      if (iMigCycle >= 0) mRow[iMigCycle] = cycle;
    }
    ctx.ledger.dirty = true;

    // Every member's own record notes the move (2026-09-23, kimi): until now
    // the first trace on the citizen was the settled-in verdict 10 Cycles
    // later — from the cron-wake point of view citizens teleported.
    // engine.299: the move is written to each member's LifeHistory cell (Phase 9 folds the cell) as well as the
    // log, with the same graded tag — before, the log carried a bare 'Neighborhood' and the cell nothing.
    var moveText = 'moved from ' + unit.hood + ' to ' + bestName + (phrase ? ' — ' + phrase : '');
    var moveStamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);
    for (var lh = 0; lh < unit.rowIdxs.length; lh++) {
      var lhRow = rows[unit.rowIdxs[lh]];
      var lhPop = String(lhRow[iPOPID] || '').trim();
      if (!lhPop) continue;
      if (iLifeR >= 0) lhRow[iLifeR] = (lhRow[iLifeR] ? lhRow[iLifeR] + '\n' : '') + moveStamp + ' — [' + moveTag + '] ' + moveText;
      if (typeof queueAppendIntent_ === 'function') {
        queueAppendIntent_(ctx, 'LifeHistory_Log', [ctx.now, lhPop, '', moveTag, moveText, '', cycle],
          'migration relocation', 'citizens', 5);
      }
    }

    // Household_Ledger: move + re-price (own-tracking sheet, documented exception)
    if (unit.key.indexOf('POP:') !== 0) {
      if (ownerReceipt) updateHouseholdLedgerMove_(ctx, unit.key, bestName, ownerReceipt.monthly, ownerReceipt);
      else updateHouseholdLedgerMove_(ctx, unit.key, bestName, hoods[bestName].rent);
    }

    // ── Hook: the newsroom sees every move with its why ────────────────────
    var headRow = rows[unit.rowIdxs[0]];
    var who = ((headRow[iFirst] || '') + ' ' + (headRow[iLast] || '')).trim() || unit.key;
    if (unit.rowIdxs.length > 1) who = 'The ' + (headRow[iLast] || who) + ' household (' + unit.rowIdxs.length + ')';
    ctx.summary.storyHooks = ctx.summary.storyHooks || [];
    var moveHook = {
      hookType: 'CITIZEN_RELOCATED',
      domain: 'COMMUNITY',
      severity: 5,
      description: who + ' moved from ' + unit.hood + ' to ' + bestName + (phrase ? ' — ' + phrase : ''),
      cycleGenerated: cycle,
      popid: headRow[iPOPID],
      neighborhood: bestName,
      fromNeighborhood: unit.hood,
      reason: reason,
      moveDirection: moveDir,   // engine.403 Task 13: up | down, the hood moved to against the hood left
      moveWhy: moveWhy,         // rent | growth | level — what carried the move
      eventType: EVENT_TYPES.MOVED_WITHIN
    };
    ctx.summary.storyHooks.push(moveHook);
    if (typeof recordHookRipple_ === 'function') recordHookRipple_(ctx, 'migration', moveHook, 'migrationTrackingEngine');

    // engine.93 Task 10: housing-supply response. A move is demand moving with
    // it — the destination tightens, the origin loosens. This engine does NOT
    // write HousingPressure; it publishes per-hood deltas that the trajectory
    // engine (the column's only writer) folds into its existing pressure
    // computation. Asymmetric on purpose: arriving demand bids a place up
    // harder than a departure relieves it, so churn ratchets pressure upward
    // the way it does in a desirable city.
    //
    // One-cycle lag is structural and correct: Phase5-Trajectory runs BEFORE
    // Phase5-MigrationTracking (godWorldEngine2 :353-354), so this cycle's
    // moves land on next cycle's pressure — people move, then the block feels it.
    // Per household unit, not per member row: a family of four arriving is one
    // household competing for one home, not four.
    var S10 = ctx.summary;
    if (!S10.relocationPressureDeltas) S10.relocationPressureDeltas = {};
    S10.relocationPressureDeltas[bestName] =
      (S10.relocationPressureDeltas[bestName] || 0) + RELOCATION_PRESSURE_IN;
    S10.relocationPressureDeltas[unit.hood] =
      (S10.relocationPressureDeltas[unit.hood] || 0) + RELOCATION_PRESSURE_OUT;

    // engine.249 (builder 2026-09-28, sign-only): each hood's net tracked movers this
    // Cycle, members not units — carried to next Cycle's Phase-3 demographics
    // (PREV_RELOC_FLOW_JSON), which moves the hood table's people the same direction.
    if (!S10.relocationNetFlow) S10.relocationNetFlow = {};
    var nMembers = unit.rowIdxs.length;
    S10.relocationNetFlow[bestName] = (S10.relocationNetFlow[bestName] || 0) + nMembers;
    S10.relocationNetFlow[unit.hood] = (S10.relocationNetFlow[unit.hood] || 0) - nMembers;

    // engine.381 (2026-12-11): the week's moves as a count for the beat — people, by the destination's
    // MedianIncome against the origin's (rent is the hood rent share of it: lower median = cheaper hood).
    weekCount.people += nMembers;
    if (hoods[bestName].income > current.income) weekCount.richer += nMembers;
    else if (hoods[bestName].income < current.income) {
      weekCount.cheaper += nMembers;
      weekCount.cheaperFrom[unit.hood] = (weekCount.cheaperFrom[unit.hood] || 0) + nMembers;
    }

    moved++;
  }

  if (weekCount.people > 0) {
    ctx.summary.storyHooks = ctx.summary.storyHooks || [];
    ctx.summary.storyHooks.push(migrationWeekHook_(weekCount, cycle));
  }

  if (moved > 0 || ownedSkipped > 0 || anchoredSkipped > 0) Logger.log('processRelocations_: ' + moved + ' unit(s) relocated; ' + ownedSkipped + ' owned/unknown household unit(s) anchored (G-EC70); ' + anchoredSkipped + ' canon faith-leader unit(s) anchored');
  return { moved: moved };
}

/**
 * engine.381 (2026-12-11): the week's moves as one deck line — how many people moved, how many to a richer
 * neighborhood, how many to a cheaper one and where those came from. Built only from this Cycle's moves. Pure.
 */
function migrationWeekHook_(count, cycle) {
  var text = 'This week ' + count.people + ' moved: ' + count.richer + ' to a richer neighborhood';
  if (count.cheaper > 0) {
    var from = Object.keys(count.cheaperFrom).sort(function(a, b) {
      return (count.cheaperFrom[b] - count.cheaperFrom[a]) || (a < b ? -1 : a > b ? 1 : 0);
    }).map(function(h) { return h + ' ' + count.cheaperFrom[h]; });
    text += ', ' + count.cheaper + ' to a cheaper one (' + from.join(', ') + ')';
  }
  var same = count.people - count.richer - count.cheaper;
  if (same > 0) text += ', ' + same + ' to one at the same level';
  return {
    hookType: 'MIGRATION_WEEK',
    domain: 'COMMUNITY',
    severity: 4,
    description: text,
    cycleGenerated: cycle,
    neighborhood: '',
    movedPeople: count.people,
    movedRicher: count.richer,
    movedCheaper: count.cheaper
  };
}

function updateHouseholdLedgerMove_(ctx, householdId, destHood, destRent, ownerReceipt) {
  // Direct write to own-tracking sheet — documented exception class
  // (engine.md Phase 5 citizen life engines: migrationTrackingEngine).
  // engine.286 Task 2 (codex F1): returns true only when the row was written — one setValues
  // for the whole row, so a failure leaves the row as it was, never half moved. The mover
  // ignores the receipt as before; the home die's forced sale pays out only on true.
  try {
    var sheet = ctx.ss.getSheetByName('Household_Ledger');
    if (!sheet) return false;
    var values = sheet.getDataRange().getValues();
    if (values.length < 2) return false;
    var header = values[0];
    var idx = function(n) { return header.indexOf(n); };
    // G-EC70 belt: an owned row is never moved or rebased here — unless the caller
    // hands the owner-move receipt (the sale already happened in the wealth engine).
    var iTypeGuard = idx('HousingType'), iHHGuard = idx('HouseholdId');
    if (iTypeGuard >= 0 && iHHGuard >= 0 && !ownerReceipt) {
      for (var g = 1; g < values.length; g++) {
        if (values[g][iHHGuard] !== householdId) continue;
        if (String(values[g][iTypeGuard] == null ? '' : values[g][iTypeGuard]).trim().toLowerCase() === 'owned') {
          Logger.log('updateHouseholdLedgerMove_: ' + householdId + ' is OWNED — ownership survives migration as a first-class fact (G-EC70); no move written');
          return false;
        }
        break;
      }
    }
    var iHH = idx('HouseholdId'), iHood = idx('Neighborhood'),
        iRent = idx('MonthlyRent'), iStatus = idx('Status'), iUpdated = idx('LastUpdated');
    if (iHH < 0) return false;
    for (var r = 1; r < values.length; r++) {
      if (values[r][iHH] !== householdId) continue;
      if (iStatus >= 0 && String(values[r][iStatus]).toLowerCase() === 'dissolved') continue;
      var row = values[r].slice();
      if (iHood >= 0) row[iHood] = destHood;
      // the destination hood's lease is the new obligation (engine.160 one hood rent rule;
      // owned rows reach here only with the owner-move receipt — G-EC70 refuses them otherwise)
      if (iRent >= 0 && destRent > 0) row[iRent] = destRent;
      if (ownerReceipt) {
        var iCostW = idx('HousingCost');
        if (iTypeGuard >= 0) row[iTypeGuard] = ownerReceipt.housingType;
        if (iCostW >= 0) row[iCostW] = ownerReceipt.housingCost;
      }
      if (iUpdated >= 0 && ctx.now) row[iUpdated] = ctx.now;
      sheet.getRange(r + 1, 1, 1, row.length).setValues([row]);
      return true;
    }
    return false;
  } catch (err) {
    Logger.log('updateHouseholdLedgerMove_: ' + err);
    return false;
  }
}

function checkForDisplacedCitizens_(ctx, cycle) {
  // Phase 42 §5.6: read-only — reads ctx.ledger.rows so it sees the
  // DisplacementRisk + MigrationIntent values written upstream.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { count: 0 };

  var idx = function(n) { return header.indexOf(n); };
  var iStatus = idx('Status');
  var iDisplRisk = idx('DisplacementRisk');
  var iMigIntent = idx('MigrationIntent');

  if (iDisplRisk < 0) return { count: 0 };

  var count = 0;

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    if (status === 'deceased' || status === 'traded') continue; // engine.90 Commit 8: a traded-away player carries no Oakland displacement risk or move intent

    var displRisk = Number(row[iDisplRisk]) || 0;
    var migIntent = (row[iMigIntent] || 'staying').toString().toLowerCase();

    // Count citizens at severe displacement risk
    if (displRisk >= 8 && migIntent === MIGRATION_INTENT.PLANNING) {
      count++;
    }
  }

  return { count: count };
}


// ════════════════════════════════════════════════════════════════════════════
// STORY HOOKS
// ════════════════════════════════════════════════════════════════════════════

function generateMigrationHooks_(ctx, cycle) {
  // Phase 42 §5.6: read-only — reads ctx.ledger.rows so hooks reference
  // the DisplacementRisk + MigrationIntent values written upstream.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { alerts: 0 };

  var idx = function(n) { return header.indexOf(n); };
  var iPOPID = idx('POPID');
  var iFirst = idx('First');
  var iLast = idx('Last');
  var iStatus = idx('Status');
  var iNeighborhood = idx('Neighborhood');
  var iDisplRisk = idx('DisplacementRisk');
  var iMigIntent = idx('MigrationIntent');

  var alerts = 0;
  var displacementByNeighborhood = {};

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    if (status === 'deceased' || status === 'traded') continue; // engine.90 Commit 8: a traded-away player carries no Oakland displacement risk or move intent

    var popid = row[iPOPID];
    var first = row[iFirst] || '';
    var last = row[iLast] || '';
    var neighborhood = row[iNeighborhood] || '';
    var displRisk = Number(row[iDisplRisk]) || 0;
    var migIntent = (row[iMigIntent] || 'staying').toString().toLowerCase();

    // Track displacement by neighborhood — count actual planning intent
    // (S316 fix: risk>=7 counting fired 12 hoods/cycle once the rent-burden
    // signal went live, and mislabeled at-risk as planning; the hook text
    // says "planning to leave", so count exactly that)
    if (migIntent === MIGRATION_INTENT.PLANNING) {
      displacementByNeighborhood[neighborhood] = (displacementByNeighborhood[neighborhood] || 0) + 1;
    }

    // FORCED_MIGRATION (individual at severe risk)
    if (displRisk >= 9 && migIntent === MIGRATION_INTENT.PLANNING) {
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      var forcedHook = {
        hookType: 'FORCED_MIGRATION',
        domain: 'COMMUNITY',
        severity: 7,
        description: first + ' ' + last + ' planning a move from ' + neighborhood + ' toward a better household-income fit',
        cycleGenerated: cycle,
        popid: popid,
        neighborhood: neighborhood,
        displacementRisk: displRisk
      };
      ctx.summary.storyHooks.push(forcedHook);
      // engine.45 T1: hooks carried cause-in-description but never reached a sheet (trace E4)
      if (typeof recordHookRipple_ === 'function') recordHookRipple_(ctx, 'migration', forcedHook, 'migrationTrackingEngine');
      alerts++;
    }
  }

  // MASS_EXODUS (5+ residents planning to leave the same neighborhood)
  for (var hood in displacementByNeighborhood) {
    var count = displacementByNeighborhood[hood];
    if (count >= 5) {
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      var exodusHook = {
        hookType: 'MASS_EXODUS',
        domain: 'COMMUNITY',
        severity: 8,
        description: count + ' residents in ' + hood + ' planning to leave for a better household-income fit',
        cycleGenerated: cycle,
        neighborhood: hood,
        atRiskCount: count
      };
      ctx.summary.storyHooks.push(exodusHook);
      if (typeof recordHookRipple_ === 'function') recordHookRipple_(ctx, 'migration', exodusHook, 'migrationTrackingEngine');
      alerts++;
    }
  }

  return { alerts: alerts };
}


// ════════════════════════════════════════════════════════════════════════════
// EXPORTS (for testing)
// ════════════════════════════════════════════════════════════════════════════

// Entry point called from godWorldEngine2.js
// processMigrationTracking_(ctx)
