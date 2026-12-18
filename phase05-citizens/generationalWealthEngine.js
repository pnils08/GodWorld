/**
 * ============================================================================
 * GENERATIONAL WEALTH ENGINE v2.1
 * ============================================================================
 *
 * Tracks wealth accumulation, inheritance, and economic mobility.
 *
 * Part of: Week 2 Generational Wealth & Inheritance
 *
 * Features:
 * - Income from role-based economic profiles (v2.0, was career bands in v1.0)
 * - Wealth level tracking (0-10 scale)
 * - Inheritance mechanics (wealth transfer on death)
 * - Wealth mobility detection (upward/downward movement)
 * - Home ownership tracking
 * - Savings & debt management
 *
 * v2.1 Phase 42 §5.6 alignment (S200):
 * - Simulation_Ledger reads/writes route through shared ctx.ledger.
 *   Pre-v2.1 the engine read SL via getDataRange (saw cycle-start state,
 *   missed cohort-A in-memory mutations to Income/etc.) and wrote back via
 *   direct setValues that Phase 10 commitSimulationLedger_ silently clobbered.
 *   271/836 citizens (32%) hit the fallback recalc path per cycle, so the
 *   clobber was material — unseeded Income + every WealthLevel + inheritance
 *   distribution were all being lost. Caught by S200 cohort-C audit; S185's
 *   §5.6.6 categorical orphan-clear missed it (audit grepped file names but
 *   the cycle entry point is processGenerationalWealth_, not the file name).
 * - Household_Ledger + Family_Relationships writes remain direct: those are
 *   own-tracking sheets, exempt per engine.md, and updateHouseholdWealth_
 *   still aggregates SL Income/WealthLevel into Household_Ledger inline.
 *
 * v2.0 Changes (Phase 14.2):
 * - Income no longer recalculated from career bands for seeded citizens
 * - Career Engine directly adjusts income on transitions (+6-12% promo, etc.)
 * - Wealth thresholds recalibrated for 2041 ($300K elite, $180K wealthy)
 * - SavingsRate preserved if already seeded by applyEconomicProfiles.js
 * - Math.random determinism bug fixed (now accepts ctx.rng)
 *
 * Integration:
 * - Reads EconomicProfileKey to determine seeded vs unseeded citizens
 * - Career Engine adjusts Income directly on transitions (v14.2)
 * - Hooks into generationalEventsEngine.js death events
 * - Updates householdFormationEngine.js with real income via ctx.ledger
 *
 * Story Hooks:
 * - GENERATIONAL_WEALTH_TRANSFER (severity 5): Large inheritance received
 * - WEALTH_GAP_WIDENING (severity 7): Neighborhood wealth disparity
 * - DOWNWARD_MOBILITY (severity 6): Citizen drops 3+ wealth levels
 * - HOME_OWNERSHIP_ACHIEVED (severity 4): First-time homebuyer
 *
 * ============================================================================
 */

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ════════════════════════════════════════════════════════════════════════════

// Income bands mapped to dollar amounts (annual)
// v14.2: LEGACY FALLBACK ONLY — used for citizens without EconomicProfileKey.
// Seeded citizens get role-based income from applyEconomicProfiles.js.
var INCOME_BY_BAND = {
  'low': 35000,
  'mid': 62000,
  'high': 110000
};

// Wealth level thresholds (based on income + assets)
// v14.2: Recalibrated for 2041 Oakland role-based income distribution
var WEALTH_THRESHOLDS = {
  POVERTY: 0,       // <$30k income
  LOW: 2,           // $30k-$45k
  WORKING: 4,       // $45k-$60k
  WORKING_PLUS: 5,  // $60k-$85k
  MIDDLE: 6,        // $85k-$120k
  UPPER_MIDDLE: 7,  // $120k-$180k
  WEALTHY: 9,       // $180k-$300k
  ELITE: 10         // $300k+ or significant assets
};

// engine.160 (S414): the 15-hood HOME_PRICES_BY_NEIGHBORHOOD table that sat here
// (real-2026 Oakland prices, no reader) is gone. A house is priced by its hood's
// rent × HOME_PRICE_TO_RENT, and the rent comes from the one hood rent rule.

// Savings rate by wealth level
var SAVINGS_RATE_BY_WEALTH = {
  0: 0.00,   // No savings capacity
  1: 0.01,
  2: 0.02,
  3: 0.03,
  4: 0.05,
  5: 0.08,
  6: 0.10,
  7: 0.12,
  8: 0.15,
  9: 0.18,
  10: 0.20,
  11: 0.22,   // engine.135 D1
  12: 0.25    // engine.135 D1
};


// ════════════════════════════════════════════════════════════════════════════
// MAIN ENGINE
// ════════════════════════════════════════════════════════════════════════════

function processGenerationalWealth_(ctx) {
  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  if (!ctx.ledger) {
    throw new Error('processGenerationalWealth_: ctx.ledger not initialized');
  }
  var ss = ctx.ss;
  var cycle = (ctx.summary && ctx.summary.cycleId) || (ctx.config && ctx.config.cycleCount) || 0;

  Logger.log('processGenerationalWealth_ v2.1: Starting...');

  var results = {
    processed: 0,
    wealthUpdated: 0,
    inheritanceProcessed: 0,
    mobilityDetected: 0,
    homesPurchased: 0
  };

  unemploymentDials_(ctx); // engine.390 (agy diff §5.1): read before any row moves — the benefit-end pass below reads them
  // Step 1: Calculate citizen income from career data
  // v14.2: Now skips seeded citizens (income set by applyEconomicProfiles.js,
  // adjusted by Career Engine transitions). Only recalculates for unseeded citizens.
  var incomeResults = calculateCitizenIncomes_(ctx);
  results.incomeUpdated = incomeResults.updated;

  // Step 1.5 (engine.135 D3, S398): the tracked-employer floor — a citizen
  // working a Business_Ledger employer earns at least that employer's
  // stage-scaled minimum. Raise-only, Tier 3–4 only, sports layer exempt.
  // engine.389 (builder 2026-12-09, "Hold until the title rulings"): the citizens World_Config payFloorHold names
  // are not raised by either floor below until the cell reads none.
  var floorHold = payFloorHold_(ctx);
  var floorResults = applyTrackedEmployerFloor_(ctx, floorHold);
  results.employerFloorRaised = floorResults.raised;

  // Step 1.6 (engine.135 D4, S399): untracked / self-employed residents earn
  // at least what their job pays. Raise-only.
  var hoodRefResults = applyUntrackedJobReference_(ctx, floorHold);
  results.hoodReferenceRaised = hoodRefResults.raised;
  results.floorHeld = (floorResults.held || 0) + (hoodRefResults.held || 0);

  // Step 1.7 (engine.96 Task 10, S413, builder-direct 2026-09-03): the owner's draw —
  // Key_Personnel is the ownership link. An off-heritage owner is paid by the
  // books; a heritage owner keeps their income and collects the gains on top.
  results.ownerDraw = applyOwnerDraw_(ctx, cycle);

  // Step 1.8 (engine.390, U1/U5): the benefit ends unemploymentBenefitCycles after UnemployedSinceCycle — Income 0,
  // once, with one line. After the owner draw (re-review §2.1: the income rule runs before it and cannot know who the
  // books pay), skipping every row the draw paid this Cycle: an owner keeps the draw (engine.369 ruling 3's reading).
  results.benefitEnded = endUnemploymentBenefits_(ctx, cycle, results.ownerDraw && results.ownerDraw.drawRows);

  // engine.61 T5 (S321): capture WealthLevel before Step 2 recomputes it —
  // the diff is what mobility tracking reads at Step 5.
  var prevWealthLevels = captureWealthLevels_(ctx);

  // Step 2: Calculate wealth levels from income + assets
  var wealthResults = calculateCitizenWealth_(ctx);
  results.wealthUpdated = wealthResults.updated;

  // Step 2.4 (engine.61 T1, S321): the bank rate walks — mean-reverting,
  // nudged by last cycle's economic mood, carried in the cycle-state snapshot.
  results.bankRate = processBankRate_(ctx, cycle);

  // Step 2.45 (4b casino, grok 2026-08-31): settle then place, BEFORE the
  // money loop so a lost slip can stack with crisis-debt the same week.
  // Missing Casino_Ledger tab is a no-op. typeof-guarded so an undeployed
  // file cannot throw at the wealth pass.
  // Step 2.44 (engine.175, S438): draw next cycle's UNDOCKED cast BEFORE the
  // casino so this fire's show slips ride the cast this fire named. Missing
  // Undocked_Draw tab is a no-op (the tab is the switch).
  if (typeof undockedDrawCast_ === 'function') {
    results.undockedDraw = undockedDrawCast_(ctx, cycle);
  }
  if (typeof processCasinoLedger_ === 'function') {
    results.casino = processCasinoLedger_(ctx, cycle);
  }

  // Step 2.5 (engine.60 S320): the money loop — savings accrue into NetWorth,
  // debt moves both ways, threshold moments reach LifeHistory + hooks.
  // engine.61 (S321): now weathered — rate scales yield/drag, neighborhood
  // credit shapes borrowing, honest shocks land inside the same pass.
  var loopResults = processMoneyLoop_(ctx, cycle);
  results.moneyLoop = loopResults;

  // Step 2.6 (engine.271): tax day — once a sim year the owner households pay
  // property tax out of NetWorth and the treasury is credited at city scale.
  // Its own error row: a tax failure must not take the rest of the wealth pass.
  try {
    results.propertyTax = collectPropertyTax_(ss, ctx, cycle);
  } catch (taxErr) {
    results.propertyTax = { error: taxErr.message };
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-PropertyTax', taxErr);
    else Logger.log('collectPropertyTax_: ' + taxErr.message);
  }
  if (ENGINE61_DIAG) ENGINE61_DIAG.propertyTax = results.propertyTax; // the web trigger's answer carries it (bench reconciliation)

  // Step 2.7 (engine.396 Task 2b): the school quarter, private side — each household with a child 5–17 is
  // read against its hood's own line, SchoolPath is written, and a private family pays the quarter. Runs
  // before processEducationCareer_ (same phase), so the child's score snaps this Cycle. Its own error row.
  try {
    results.privateSchool = collectPrivateSchool_(ss, ctx, cycle);
  } catch (schoolErr) {
    results.privateSchool = { error: schoolErr.message };
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-PrivateSchool', schoolErr);
    else Logger.log('collectPrivateSchool_: ' + schoolErr.message);
  }
  if (ENGINE61_DIAG) ENGINE61_DIAG.privateSchool = results.privateSchool;

  // Step 3: Process inheritance for recent deaths
  var inheritanceResults = processInheritance_(ctx, cycle);
  results.inheritanceProcessed = inheritanceResults.processed;

  // Step 4: Update household wealth aggregates
  var householdResults = updateHouseholdWealth_(ctx);
  results.householdsUpdated = householdResults.updated;

  // Step 5: Track wealth mobility (upward/downward)
  // engine.61 T5 (S321): real after a lifetime as a v1.0 placeholder.
  var mobilityResults = trackWealthMobility_(ctx, cycle, prevWealthLevels);
  results.mobilityDetected = mobilityResults.events;

  // Step 6: Home ownership opportunities
  var homeResults = trackHomeOwnership_(ss, ctx, cycle);
  results.homesPurchased = homeResults.purchased;

  // Step 7 (engine.65 S323): heritage — the Rockafellas layer. Lines are
  // FOUNDED by threshold doors (never seeded, never picked), grow through
  // lived events, score by physics, and unlock tier-scaled entitlements.
  var heritageResults = updateHeritage_(ss, ctx, cycle);
  results.heritage = heritageResults;

  Logger.log(
    'processGenerationalWealth_ v2.1: Complete. ' +
    'Income: ' + results.incomeUpdated + ', ' +
    'Wealth: ' + results.wealthUpdated + ', ' +
    'Inheritance: ' + results.inheritanceProcessed + ', ' +
    'Mobility: ' + results.mobilityDetected + ', ' +
    'Homes: ' + results.homesPurchased
  );

  return results;
}


// ════════════════════════════════════════════════════════════════════════════
// engine.60 (S320) — THE MONEY LOOP
// Savings accrual finally READS SavingsRate (it had zero readers since it was
// written); NetWorth grows from lived income, not only inheritance; DebtLevel
// moves both ways instead of staying a birthmark; threshold moments write
// LifeHistory + story hooks so the cron life feels its ledger. Mike-direct:
// education → better savings; SuperCouple households get their first "math
// in their favor"; once married the household drives events → dials → kids.
// ════════════════════════════════════════════════════════════════════════════
var DEBT_DRAG = 40;            // per level per cycle — level 6 bleeds ~12.5k/yr
var DEBT_PAYOFF_COST = 800;    // × level, paid from NetWorth
var DEBT_TOP = 6;              // the level every writer stops at (mint seeds can sit above it; they only fall)
var DEBT_DEFAULT_RESET = 1;    // engine.276: where a default leaves the level — low, not clean
var EDU_SAVINGS_FACTOR = { doctorate: 1.2, masters: 1.2, bachelors: 1.1 };
var SUPERCOUPLE_SAVINGS_FACTOR = 1.2;
var NETWORTH_MILESTONE = 100000;

// ════════════════════════════════════════════════════════════════════════════
// engine.61 (S321) — BANKING, THE FLUCTUATION LAYER
// The money loop shipped with frozen physics; banking makes them weather.
// A city bank rate walks (mean-reverting, mood-nudged, genuine jitter) and
// scales savings yield + debt drag; neighborhood credit shapes how deep a
// crisis digs and what a paydown costs; honest dice hand citizens ruinous
// weeks and windfalls nobody softens. Bounds are physics, not output caps.
// Rate persists via PREV_CYCLE_STATE_JSON (finalizeCycleState v1.8).
// ════════════════════════════════════════════════════════════════════════════
var BANK_RATE_MEAN = 5.0;
var BANK_RATE_MIN = 2.0, BANK_RATE_MAX = 10.0;   // physical bounds
var BANK_RATE_REVERSION = 0.1;                    // ~10 cycles to walk home
var BANK_RATE_MOOD_NUDGE = 0.3;                   // booming city ≈ +0.15/cycle
var BANK_RATE_JITTER = 0.4;                       // the dice speak
var SHOCK_EXPENSE_P = 0.004;                      // ~once per ~5yr per citizen
var SHOCK_WINDFALL_P = 0.002;

// ════════════════════════════════════════════════════════════════════════════
// engine.276 — DEBT FOLLOWS NET WORTH (builder ruling 2026-10-01)
// The yardstick is one year of the hood's own median income (Neighborhood_Map
// MedianIncome via S.neighborhoodState, × debtLineMultiple). Under it debt leans
// up, over it debt leans down — a chance each Cycle that grows with the distance
// from the line, never a certainty. Drag is capped at a share of the week's own
// saving, so a debtor can always put something by. A promotion takes a level off
// and a job loss puts one on, at once. The top level ends in default at a
// per-Cycle chance (a fixed count would default a cohort in one week).
// Removed: the household rent-crisis clause (no household meets it in a settled
// week; the second bench saw it fire only on a household formed that Cycle, its
// savings cell still empty, on a citizen holding four times the line) and the
// pay-down gate that needed saving to beat its own drag.
// ════════════════════════════════════════════════════════════════════════════
var ENGINE276_KEYS = ['debtLineMultiple', 'debtRiseRate', 'debtFallRate', 'debtDragCapShare',
                      'debtDefaultCycles', 'debtDefaultMarkCycles'];

// World_Config read — a missing key throws (ADR-0015: ensureEngine276Config_ self-arms
// at open, so absence means the contract did not run).
function debtConfig_(ctx) {
  var out = {};
  for (var i = 0; i < ENGINE276_KEYS.length; i++) {
    var k = ENGINE276_KEYS[i];
    var v = ctx && ctx.config ? Number(ctx.config[k]) : NaN;
    if (isNaN(v)) throw new Error('engine.276: World_Config ' + k + ' missing — ensureEngine276Config_ did not run (ADR-0015)');
    out[k] = v;
  }
  return out;
}

// Which way debt leans this Cycle and how hard. dir +1 / -1 / 0, p = the chance.
// Net worth against the line is the only input.
function debtLean_(netWorth, line, cfg, creditF) {
  if (!(line > 0)) return { dir: 0, p: 0 };
  var ratio = (Number(netWorth) || 0) / line;
  if (ratio < 1) return { dir: 1, p: cfg.debtRiseRate * (1 - ratio) * creditF };
  return { dir: -1, p: cfg.debtFallRate * Math.min(1, ratio - 1) };
}

// The week's drag: level × DEBT_DRAG × rate factor, never more than capShare of
// what the citizen saved this week.
function debtDrag_(level, dragF, weekSaving, capShare) {
  var raw = Math.round((Number(level) || 0) * DEBT_DRAG * dragF);
  var cap = Math.floor(Math.max(0, Number(weekSaving) || 0) * capShare);
  return Math.min(raw, cap);
}

// The mark a default leaves: DialState.debtDefault = { l: Cycle it landed, n: lifetime count }.
// Returns false when the row has no DialState to carry it (the default still lands).
function noteDebtDefault_(row, iDS, cycle) {
  if (iDS < 0 || !row[iDS]) return false;
  var ds;
  try { ds = JSON.parse(String(row[iDS])); } catch (e) { return false; }
  if (!ds || typeof ds !== 'object') return false;
  ds.debtDefault = { l: cycle, n: ((ds.debtDefault && Number(ds.debtDefault.n)) || 0) + 1 };
  row[iDS] = JSON.stringify(ds);
  return true;
}

// true while a default's mark is still on the record (markCycles after it landed).
function debtDefaultMarked_(dialStateCell, cycle, markCycles) {
  var raw = String(dialStateCell || '');
  if (raw.indexOf('"debtDefault"') < 0) return false;
  var ds;
  try { ds = JSON.parse(raw); } catch (e) { return false; }
  var l = ds && ds.debtDefault ? Number(ds.debtDefault.l) : NaN;
  return !isNaN(l) && (cycle - l) < markCycles;
}

// engine.61 diag-emit (same channel as ENGINE59_DIAG): the fire response
// carries the rate walk's why — persistence is otherwise invisible from
// outside (Script Properties + Logger only).
var ENGINE61_DIAG = null;

function processBankRate_(ctx, cycle) {
  var S = ctx.summary || (ctx.summary = {});
  var prev = S.previousCycleState || {};
  var rate = (typeof prev.bankRate === 'number') ? prev.bankRate : BANK_RATE_MEAN;
  var mood = (typeof prev.econMood === 'number') ? prev.econMood : 50;
  var rng = safeRand_(ctx);
  var nudge = ((mood - 50) / 100) * BANK_RATE_MOOD_NUDGE;
  var jitter = (rng() * 2 - 1) * BANK_RATE_JITTER;
  rate = rate + BANK_RATE_REVERSION * (BANK_RATE_MEAN - rate) + nudge + jitter;
  rate = Math.max(BANK_RATE_MIN, Math.min(BANK_RATE_MAX, Math.round(rate * 100) / 100));
  S.bankRate = rate;
  S.bankRateDesc = rate >= 7.5 ? 'tight' : rate >= 6 ? 'firming' :
                   rate > 4 ? 'steady' : rate > 2.5 ? 'easy' : 'loose';
  // DIAG-EMIT: the walk's inputs at the decision point.
  ENGINE61_DIAG = {
    rate: rate, desc: S.bankRateDesc,
    prevRate: (typeof prev.bankRate === 'number') ? prev.bankRate : null,
    mood: mood, nudge: Math.round(nudge * 100) / 100, jitter: Math.round(jitter * 100) / 100
  };
  Logger.log('ENGINE61_RATE: ' + rate + ' (' + S.bankRateDesc + ') prev=' +
    (prev.bankRate !== undefined ? prev.bankRate : 'none') + ' mood=' + mood +
    ' nudge=' + Math.round(nudge * 100) / 100 + ' jitter=' + Math.round(jitter * 100) / 100);
  return rate;
}

// Neighborhood credit as a COST factor: <1 in a rising hood (cheap paydown),
// >1 in a falling one (costly paydown, deeper crisis digs). Reads the
// Phase-2 S.neighborhoodState load — one-cycle lag by design, zero new reads.
// engine.403 (ruled 2026-12-12): the hood's HousingPressure is housing demand and never counts
// against the people who live there — it used to add 3% per point over 7. Momentum alone moves it.
function creditFactorFor_(nbState, hood) {
  var st = nbState[String(hood || '').trim()];
  if (!st) return 1.0;
  var mom = (typeof st.trajectoryMomentum === 'number') ? st.trajectoryMomentum : 5;
  var f = 1 - (mom - 5) * 0.04;
  return Math.max(0.75, Math.min(1.25, f));
}

function processMoneyLoop_(ctx, cycle) {
  var results = { accrued: 0, debtUp: 0, debtDown: 0, lines: 0, expense: 0, windfall: 0,
                  leanUp: 0, leanDown: 0, eventUp: 0, eventDown: 0, defaults: 0, unmarked: 0 };
  var debtCfg = debtConfig_(ctx); // engine.276 — throws before any row moves
  // engine.61 T2 (S321): the rate reaches the loop. Factors normalize to 1.0
  // at the mean, so neutral weather reproduces the engine.60 proven baseline.
  var bankRate = (typeof ctx.summary.bankRate === 'number') ? ctx.summary.bankRate : BANK_RATE_MEAN;
  var yieldF = 0.6 + 0.08 * bankRate;   // savers win more in high-rate weeks
  var dragF = 0.5 + 0.1 * bankRate;     // debt bleeds harder in them too
  var nbState = ctx.summary.neighborhoodState || {};
  var rng = safeRand_(ctx);  // engine.61: deep-digs + shocks roll genuine dice
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return results;
  var idx = function(n) { return header.indexOf(n); };
  var iInc = idx('Income'), iNW = idx('NetWorth'),
      iSav = idx('SavingsRate'), iDebt = idx('DebtLevel'), iEdu = idx('EducationLevel'),
      iHH = idx('HouseholdId'), iBirth = idx('BirthYear'), iStatus = idx('Status'),
      iLife = idx('LifeHistory'), iHood = idx('Neighborhood'),
      iPopD = idx('POPID'), iPromo = idx('LastPromotionCycle'), iClock = idx('ClockMode'), iDS = idx('DialState'),
      iWealthD = idx('WealthLevel'), iInherD = idx('InheritanceReceived');
  if (iInc < 0 || iNW < 0 || iSav < 0) return results;
  var jobLosses = ctx.summary.jobLosses || {}; // engine.276: careerRecordLayoff_ notes this Cycle's
  var simYear = simYearOf_(ctx, cycle);
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);

  // Household money state: SuperCouple, one read
  var hhState = {};
  var hhSheet = ctx.ss.getSheetByName('Household_Ledger');
  if (hhSheet) {
    var hv = hhSheet.getDataRange().getValues();
    var hj = function(n) { return hv[0].indexOf(n); };
    var cId = hj('HouseholdId'), cSuper = hj('SuperCouple'), cStat = hj('Status');
    for (var q = 1; q < hv.length; q++) {
      if (String(hv[q][cStat] || '').toLowerCase() !== 'active') continue;
      hhState[String(hv[q][cId])] = {
        superCouple: cSuper >= 0 && String(hv[q][cSuper] || '').toLowerCase() === 'yes'
      };
    }
  }

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var mlSt390 = (String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase();
    if (mlSt390 !== 'active' && mlSt390 !== 'unemployed') continue; // engine.390: out of work keeps the same money life (savings, debt, default)
    var by = iBirth >= 0 ? (Number(row[iBirth]) || 0) : 0;
    if (by > 0 && (simYear - by) < 18) continue; // minors hold no money loop

    var income = Number(row[iInc]) || 0;
    var rate = Number(row[iSav]) || 0;
    var debt = iDebt >= 0 ? (Number(row[iDebt]) || 0) : 0;
    var nw = Number(row[iNW]) || 0;
    var hh = hhState[String(row[iHH] || '').trim()] || { superCouple: false };
    var eduF = EDU_SAVINGS_FACTOR[String(row[iEdu] || '').toLowerCase()] || 1.0;
    var superF = hh.superCouple ? SUPERCOUPLE_SAVINGS_FACTOR : 1.0;

    // engine.276 draw order, per adult row: (1) the lean roll, always; (2) the shock
    // roll, always; (3) the shock or windfall amount, only when one lands; (4) the
    // default roll, only at the top, under the line, off the GAME clock, with
    // debtDefaultCycles > 0.
    // (1) and (4) are new, so every later draw in the Cycle moves against engine.61's.
    // engine.61 T2/T3: yield and drag ride the rate; credit rides the hood.
    // engine.276: the drag never takes more than debtDragCapShare of the week's saving.
    var hoodName = iHood >= 0 ? String(row[iHood] || '').trim() : '';
    var creditF = creditFactorFor_(nbState, hoodName);
    var weekSaving = Math.round((income / 52) * rate * eduF * superF * yieldF);
    var accrual = weekSaving - debtDrag_(debt, dragF, weekSaving, debtCfg.debtDragCapShare);
    var nwNew = Math.max(0, nw + accrual);
    var line = null, hook = null, shockLine = null, shockHook = null;
    var debtBefore = debt;
    var underLine = false; // engine.276: net worth sits under the line this week

    if (iDebt >= 0) {
      // engine.276: the lean — one roll a Cycle, drawn for every adult so the
      // stream does not depend on who holds debt.
      var hoodSt = nbState[hoodName];
      var debtLine = (hoodSt && Number(hoodSt.medianIncome) > 0)
        ? Number(hoodSt.medianIncome) * debtCfg.debtLineMultiple : 0;
      var lean = debtLean_(nwNew, debtLine, debtCfg, creditF);
      underLine = lean.dir > 0;
      var leanRoll = rng();
      if (lean.dir > 0 && debt < DEBT_TOP && leanRoll < lean.p) {
        debt++;
        results.leanUp++;
      } else if (lean.dir < 0 && debt > 0 && leanRoll < lean.p) {
        // a level paid down costs money: scales with the rate AND the hood's credit (engine.61 T2/T3)
        nwNew = Math.max(0, nwNew - Math.round(DEBT_PAYOFF_COST * debt * dragF * creditF));
        debt--;
        results.leanDown++;
      }

      // engine.276: events move a level at once, no roll. A promotion (the raise
      // rides the same line, runCareerEngine applyEmployerSuccess_) takes one off;
      // a job loss (careerRecordLayoff_, every path) puts one on.
      var popD = iPopD >= 0 ? String(row[iPopD] || '').trim() : '';
      if (iPromo >= 0 && Number(row[iPromo]) === cycle && debt > 0) { debt--; results.eventDown++; }
      if (popD && jobLosses[popD] === cycle && debt < DEBT_TOP) { debt++; results.eventUp++; }
    }

    // engine.61 T4: honest dice — the week can hit, or hand you something.
    // One roll decides; probabilities are the physics, no caps on outcomes.
    var shockRoll = rng();
    if (shockRoll < SHOCK_EXPENSE_P) {
      var hit = Math.round((1500 + rng() * 6500) / 100) * 100;
      results.expense++;
      if (nwNew >= hit) {
        nwNew -= hit;
        // engine.350 Task 7: each money line below is written under the dial it moves and which way, sized by
        // the fact (S a week absorbed, M a debt taken or cleared, L a default). Unmapped, [Money] fell to the
        // word-match and six of these shapes moved nothing (debt cleared, borrowed, defaulted ...). The windfall
        // and the two mobility lines keep their bare [Money] and their own rules in the dial map.
        shockLine = '[Money-Composure-Down-S] an unplanned $' + hit + ' week — savings took the hit';
      } else {
        nwNew = 0;
        if (iDebt >= 0 && debt < DEBT_TOP) debt++;
        shockLine = '[Money-Composure-Down-M] the bad week cost more than the savings could hold — borrowed to cover it';
        shockHook = 'MONEY_SHOCK';
      }
    } else if (shockRoll < SHOCK_EXPENSE_P + SHOCK_WINDFALL_P) {
      var gift = Math.round((2000 + rng() * 13000) / 100) * 100;
      nwNew += gift;
      results.windfall++;
      shockLine = '[Money] a windfall landed — $' + gift + ', banked';
    }

    // The week's line, read off where the level ended: a rise is the start of the
    // chain (and its peak at 5), a level cleared to zero is one of its ends.
    if (debt > debtBefore) {
      if (debt >= 5) { line = '[Money-Composure-Down-M] the debts crossed a line this week — sleep comes harder now'; hook = 'DEBT_CRISIS'; }
      else if (shockHook) { line = shockLine; hook = shockHook; }
      else line = '[Money-Composure-Down-S] borrowed against tomorrow to keep the household afloat';
    } else if (debt === 0 && debtBefore > 0) {
      line = '[Money-Composure-Up-M] the last debt cleared — the ledger finally reads clean';
    }
    if (!line && shockLine) { line = shockLine; hook = shockHook; }

    // engine.276: the ending. At the top each Cycle carries a 1-in-debtDefaultCycles
    // chance of default — the level resets low, the savings go, the record keeps it.
    // Only under the line: a citizen whose net worth clears it pays down by the lean
    // and has the means to (the first bench defaulted ten of them, one holding $1.46M).
    // GAME-clock citizens never default (the sports world's call, unruled).
    if (iDebt >= 0 && debt >= DEBT_TOP && underLine &&
        !(iClock >= 0 && String(row[iClock] || '').trim().toUpperCase() === 'GAME') &&
        debtCfg.debtDefaultCycles > 0 && rng() < 1 / debtCfg.debtDefaultCycles) {
      debt = DEBT_DEFAULT_RESET;
      nwNew = 0;
      // engine.282: a blank NetWorth cell reads 0, so the change-gated write below
      // would skip it — the default writes its 0 here, blank cell or not.
      if (iNW >= 0) row[iNW] = 0;
      results.defaults++;
      if (!noteDebtDefault_(row, iDS, cycle)) results.unmarked++;
      // Step 2 set WealthLevel from the net worth this default just emptied; redo the
      // face here so Step 5 mobility sees the fall in the week it happened.
      if (iWealthD >= 0) {
        row[iWealthD] = deriveWealthLevel_(income, iInherD >= 0 ? (Number(row[iInherD]) || 0) : 0, 0, debt);
      }
      line = '[Money-Composure-Down-L] defaulted on the debts — the savings are gone and the record carries it';
      hook = 'DEBT_DEFAULT';
    }

    // milestone: first crossing of 100k lived wealth
    if (!line && nw < NETWORTH_MILESTONE && nwNew >= NETWORTH_MILESTONE &&
        String(row[iLife] || '').indexOf('crossed six figures') < 0) {
      line = '[Money-Drive-Up-M] savings crossed six figures — years of steady weeks did that';
      hook = 'MONEY_MILESTONE';
    }

    if (nwNew !== nw) { row[iNW] = nwNew; results.accrued++; }
    if (iDebt >= 0 && debt !== debtBefore) {
      row[iDebt] = debt;
      if (debt > debtBefore) results.debtUp++; else results.debtDown++;
    }
    // engine.176 (S438): debt at/over the retreat bar is a pressure the dials read.
    if (iDebt >= 0 && iLife >= 0 && debt >= pressureBar_(ctx, 'maneuverRetreatDebt')) {
      var iPopM = header.indexOf('POPID');
      emitPressureTag_(ctx, row, iLife, String(row[iPopM] || ''), 'debt', pressureText_('debt', cycle + r), { hood: iHood >= 0 ? row[iHood] : '' });
    }
    if (line && iLife >= 0) {
      row[iLife] = (row[iLife] ? row[iLife] + '\n' : '') + stamp + ' — ' + line;
      results.lines++;
      if (hook) {
        ctx.summary.storyHooks = ctx.summary.storyHooks || [];
        ctx.summary.storyHooks.push({
          hookType: hook,
          severity: 3, priority: 3,
          description: ((row[idx('First')] || '') + ' ' + (row[idx('Last')] || '')).trim() + ' — ' + line.replace(/^\[Money[^\]]*\] /, ''),
          cycleGenerated: cycle, neighborhood: row[idx('Neighborhood')] || '',
          domain: 'COMMUNITY', text: line.replace(/^\[Money[^\]]*\] /, '')
        });
      }
    }
  }
  if (results.accrued || results.debtUp || results.debtDown) ctx.ledger.dirty = true;
  if (ENGINE61_DIAG) ENGINE61_DIAG.loop = {
    accrued: results.accrued, debtUp: results.debtUp, debtDown: results.debtDown,
    leanUp: results.leanUp, leanDown: results.leanDown, eventUp: results.eventUp, eventDown: results.eventDown,
    defaults: results.defaults, unmarked: results.unmarked, expense: results.expense, windfall: results.windfall
  };
  Logger.log('processMoneyLoop_ engine.276: rate ' + bankRate + ', accrued ' + results.accrued +
    ', debt +' + results.debtUp + '/-' + results.debtDown +
    ' (lean +' + results.leanUp + '/-' + results.leanDown + ', events +' + results.eventUp + '/-' + results.eventDown + ')' +
    ', defaults ' + results.defaults + (results.unmarked ? ' (' + results.unmarked + ' unmarked)' : '') +
    ', shocks ' + results.expense + 'x/' + results.windfall + 'w, lines ' + results.lines);
  return results;
}

// ════════════════════════════════════════════════════════════════════════════
// INCOME CALCULATION
// ════════════════════════════════════════════════════════════════════════════

function calculateCitizenIncomes_(ctx) {
  // Phase 42 §5.6: read/mutate ctx.ledger.rows; Phase 10 commits.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { updated: 0 };

  var idx = function(n) { return header.indexOf(n); };
  var iIncome = idx('Income');
  var iLife = idx('LifeHistory');
  var iStatus = idx('Status');
  var iTier = idx('Tier');
  var iEconKey = idx('EconomicProfileKey');
  var iBirthYear = idx('BirthYear');
  var iClockMode = idx('ClockMode');      // engine.135 D5
  var iCareerStage = idx('CareerStage');  // engine.135 D5
  var iNbhd = idx('Neighborhood'), iRoleType = idx('RoleType'), iSkillTags = idx('SkillTags'), iPopId = idx('POPID'); // engine.135 D2
  var iUnempSince390 = idx('UnemployedSinceCycle'); // engine.390

  if (iIncome < 0 || iLife < 0) return { updated: 0 };

  // v14.2: Deterministic RNG (fixes Math.random bug from v1.0)
  var rng = safeRand_(ctx);

  var cycle = (ctx.summary && ctx.summary.cycleId) || (ctx.config && ctx.config.cycleCount) || 0;
  var simYear = simYearOf_(ctx, cycle);

  var updated = 0;

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase(); // engine.369 Cut 2: trimmed

    // engine.135 D5 (S398, builder direction point 16): retired or deceased →
    // Income 0. The sports layer is exempt outright (a retired athlete's
    // number is the game engine's, S319) — isSportsLayerRow_ from
    // educationCareerEngine.js. Status 'retired' is the test (the stored
    // CareerStage is not read here); 'inactive' keeps its old skip.
    var sportsRow = isSportsLayerRow_(row, iClockMode, iEconKey);
    if (sportsRow) continue; // engine.162: GAME only (Direction pt 12); CIVIC/MEDIA rejoined 2026-09-04
    // Retirement is an EVENT — Status=Retired — never an age and never the
    // stored CareerStage (builder, 2026-08-30: a birthday retires nobody; 63
    // Active citizens are 65+). Deceased → 0 always. Tier 1–2 exempt like the
    // D3 floor: their money moves by story, not by plan (a retired star's
    // $220k is Paulson's call).
    var tierD5 = iTier >= 0 ? Number(row[iTier]) : 4;
    // engine.369 Cut 2 (builder 2026-12-06: "a retiree draws a pension"): a Retired row keeps the Income the
    // retirement event gave it; only the deceased go to 0. The skip just below still holds a pension of 0
    // out of the wage fallback.
    if (status === 'deceased') {
      if ((Number(row[iIncome]) || 0) !== 0) {
        row[iIncome] = 0;
        updated++;
      }
      continue;
    }
    if (status === 'inactive' || status === 'retired') continue;
    // engine.390 (U1): an out-of-work citizen's Income is the benefit (then 0, by the pass after the owner draw) —
    // never re-priced here as a wage by the fill below. In care or custody the marker says so (Status is theirs).
    if (outOfWork_(status, iUnempSince390 >= 0 ? row[iUnempSince390] : '')) continue;

    // Minors earn nothing (S318 age gate; floor raised 16→18 by S320
    // kid-age ruling). Missing BirthYear is treated as adult — same
    // fallback the career engine uses.
    var birthYear = iBirthYear >= 0 ? (Number(row[iBirthYear]) || 0) : 0;
    var age = birthYear > 0 ? (simYear - birthYear) : 30;
    if (age < 18) {
      if (Number(row[iIncome]) !== 0) {
        row[iIncome] = 0;
        updated++;
      }
      continue;
    }

    // v14.2: Skip citizens with economic profiles — income already set by
    // applyEconomicProfiles.js seeding script and adjusted by Career Engine
    // transitions. Only recalculate for unseeded citizens (fallback path).
    // S319: SPORTS_OVERRIDE skips too — the sports layer owns athlete pay
    // (seeder writes income:null for it; career engine never touches it).
    // The old exclusion re-rolled 90 athlete salaries every cycle.
    var econKey = iEconKey >= 0 ? (row[iEconKey] || '').toString().trim() : '';
    if (econKey !== '') {
      continue; // Income managed externally
    }

    // S319: fallback FILLS, never re-rolls — an unseeded citizen with a
    // nonzero Income keeps it. The old per-cycle recalc overwrote 258
    // unseeded citizens (incl. manual salary backfills) on every run.
    if ((Number(row[iIncome]) || 0) > 0) {
      continue;
    }

    // Fallback: unseeded citizens use legacy band logic
    var lifeHistory = row[iLife] ? row[iLife].toString() : '';
    var tier = Number(row[iTier]) || 5;

    // Extract incomeBand from most recent CareerState
    var incomeBand = extractIncomeBand_(lifeHistory);

    // engine.135 D2 (S399), re-based 2026-09-07: an unpriced citizen is priced by
    // their job's catalog band; the legacy band is the fallback only where the
    // catalog cannot place the role.
    var income = jobReferencePay_(iRoleType >= 0 ? row[iRoleType] : '',
      iSkillTags >= 0 ? row[iSkillTags] : '', iCareerStage >= 0 ? row[iCareerStage] : '', iPopId >= 0 ? row[iPopId] : r,
      payProfileFromRow_(ctx.ledger.headers, row, null)); // engine.172: the life places them in the band
    // engine.369 Cut 2: a retiree in hospital or custody (Status is the hospital's or the court's) with a
    // pension of 0 is not re-priced as a wage. Stage AND not Active: the Active rows carrying a stale
    // 'retired' stage keep today's fill.
    if (income === null && status !== 'active' && iCareerStage >= 0 &&
        String(row[iCareerStage] || '').trim().toLowerCase() === 'retired') continue;
    if (income === null) income = calculateIncomeFromBand_(incomeBand, tier, rng); // legacy band, deterministic RNG

    row[iIncome] = income;
    updated++;
  }

  if (updated > 0) {
    ctx.ledger.dirty = true;
  }

  return { updated: updated };
}

/**
 * engine.135 D3 (S398, builder direction point 12): the tracked-employer
 * Income floor. A citizen whose EmployerBizId is a Business_Ledger row has
 * Income raised to that business's minimum if below — never reduced if above.
 * Floor = Avg_Salary × 0.75 (entry) · 1.0 (mid) · 1.3 (senior), the same
 * stage scale the plan's §Pay scale sets for the businesses themselves.
 * engine.169 (2026-09-07, builder): the employer's average is the floor ONLY
 * for a job in the employer's own sector — a Civis engineer earns Civis's
 * rate, a Civis janitor earns the janitor band. A job whose field the catalog
 * places outside the business's sector floors at the LOWER of its own band
 * (jobReferencePay_) and the employer average — the floor never lifts anyone
 * past what either signal supports, so a mis-read role title (the sector
 * hints are regexes) can only hold a floor down, never inflate it. 88 tracked
 * rows were paid a company average for a job the company does not do (a taxi
 * driver at a clinic on 110k). An unplaceable role keeps the employer
 * average: the business is the only signal there.
 * Exempt: sports-layer rows (game engine owns their pay), Tier-1 (never
 * auto-re-paid) and Tier-2 (story events only), students/retired/deceased,
 * untracked employers (SELF_EMPLOYED / UNTRACKED / blank), employers with no
 * usable Avg_Salary. Silent: a floor correction is a description catching up,
 * not an event — raises with a narrative are Phase E2's employer-success path.
 * Reads Business_Ledger once (read-only; the Phase-10 ledger persist commits
 * the Income change like every other ctx.ledger mutation).
 */
// Hospital pay state is separate from the narrative loss event. StatusStartCycle
// measures the current health status, so transitions carry the original hit
// forward under the new status start; recovery ends eligibility.
function hospitalIncomeHit_(status, statusStart, lifeHistory) {
  status = String(status || '').toLowerCase().trim();
  var start = Number(statusStart);
  if ((status !== 'hospitalized' && status !== 'critical') ||
      !isFinite(start) || start <= 0) return 0;
  var life = String(lifeHistory || '');
  var lines = life.split('\n');
  for (var i = lines.length - 1; i >= 0; i--) {
    if (lines[i].indexOf('[HospitalIncomeState]') !== 0) continue;
    var match = lines[i].match(/^\[HospitalIncomeState\] statusStart=(\d+)\|hit=(\d+)$/);
    if (!match || !isFinite(Number(match[1])) || Number(match[1]) <= 0 ||
        !isFinite(Number(match[2])) || Number(match[2]) <= 0 || Number(match[2]) > Number(match[1])) {
      throw new Error('Invalid HospitalIncomeState metadata');
    }
    return Number(match[1]) === start ? Number(match[2]) : 0;
  }
  // Existing admissions already have a Career-Health marker, but no state line.
  return life.indexOf('[IncomeHit A' + start + ']') >= 0 ? start : 0;
}

function setHospitalIncomeState_(lifeHistory, statusStart, hit) {
  var life = String(lifeHistory || '');
  var lines = life ? life.split('\n') : [];
  var out = [];
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].indexOf('[HospitalIncomeState]') !== 0) out.push(lines[i]);
  }
  if (statusStart > 0 && hit > 0) {
    out.push('[HospitalIncomeState] statusStart=' + statusStart + '|hit=' + hit);
  }
  return out.join('\n');
}

/**
 * engine.389 (builder 2026-12-09): World_Config payFloorHold — POPIDs, comma-separated, or none. A named citizen is
 * not raised by D3 or D4 while named; nothing else about their pay changes (hires, cuts, role changes still price).
 * Set for the 37 whose CareerStage went retired → senior on 12-08 (G-EC56): held at their pay until the job-title
 * fields are ruled; engine.389's deploy sets it to none. Missing, blank or a non-POPID token throws (ADR-0015).
 * Returns { POPID: true } (empty for none).
 */
function payFloorHold_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.payFloorHold : null;
  if (raw == null || String(raw).trim() === '') throw new Error('engine.389: World_Config payFloorHold missing — set it to a POPID list or none');
  var s = String(raw).trim(), hold = {};
  if (s.toLowerCase() === 'none') return hold;
  s.split(',').forEach(function (p) {
    p = p.trim();
    if (!p) return;
    if (!/^POP-\d{5}$/.test(p)) throw new Error('engine.389: World_Config payFloorHold token "' + p + '" is not a POPID');
    hold[p] = true;
  });
  if (!Object.keys(hold).length) throw new Error('engine.389: World_Config payFloorHold names no POPID — write none to hold nobody');
  return hold;
}

function applyTrackedEmployerFloor_(ctx, hold) {
  var out = { checked: 0, raised: 0, held: 0 };
  var header = ctx.ledger && ctx.ledger.headers, rows = ctx.ledger && ctx.ledger.rows;
  if (!header || !rows || !rows.length) return out;
  var idx = function(n) { return header.indexOf(n); };
  var iIncome = idx('Income'), iEmp = idx('EmployerBizId'), iStage = idx('CareerStage'),
      iStatus = idx('Status'), iTier = idx('Tier'), iClock = idx('ClockMode'), iEcon = idx('EconomicProfileKey'),
      iRole = idx('RoleType'), iTags = idx('SkillTags'), iPop = idx('POPID'),
      iStatusStart = idx('StatusStartCycle'), iLife = idx('LifeHistory'); // hospital income persistence
  if (iIncome < 0 || iEmp < 0 || iStage < 0) return out;

  var bizSheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
  if (!bizSheet) return out;
  var bizData = bizSheet.getDataRange().getValues();
  if (!bizData || bizData.length < 2) return out;
  var bh = bizData[0], bId = -1, bSal = -1, bSec = -1;
  for (var c = 0; c < bh.length; c++) {
    var hn = String(bh[c]).trim();
    if (hn === 'BIZ_ID') bId = c; else if (hn === 'Avg_Salary') bSal = c; else if (hn === 'Sector') bSec = c;
  }
  if (bId < 0 || bSal < 0) return out;
  var salaryById = {}, sectorById = {}, growthById = {}; // engine.169: the business's field, for the in-sector test; engine.172: its growth
  var bGrow = -1; for (var gc = 0; gc < bh.length; gc++) if (String(bh[gc]).trim() === 'Growth_Rate') bGrow = gc;
  for (var b = 1; b < bizData.length; b++) {
    var id = String(bizData[b][bId] || '').trim();
    var sal = Number(bizData[b][bSal]) || 0;
    // Sports-franchise employers set no floor: their Avg_Salary is athlete
    // pay (Oakland Athletics 3.3M), and a front-office ENGINE row would be
    // floored at it. Kept when engine.307 let sports orgs hire: their staff
    // keep their own pay or the role's reference pay, never the floor.
    var sector = bSec >= 0 ? String(bizData[b][bSec] || '') : '';
    if (/sports|stadium|franchise|athletic/i.test(sector)) continue;
    if (id && sal > 0) { salaryById[id] = sal; sectorById[id] = (typeof sectorCategory_ === 'function') ? sectorCategory_(sector, true) : null; growthById[id] = bGrow >= 0 ? Number(bizData[b][bGrow]) : null; }
  }

  var STAGE_FACTOR = { ENTRY: 0.75, MID: 1.0, SENIOR: 1.3 };
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    if (isSportsLayerRow_(row, iClock, iEcon)) continue; // engine.162: GAME only; CIVIC/MEDIA rejoined 2026-09-04
    var status = (String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase(); // engine.390: trimmed (agy §2.2)
    if (status === 'deceased' || status === 'retired' || status === 'inactive' || status === 'unemployed') continue; // engine.390: a benefit is not a wage to floor
    if (hospitalIncomeHit_(status, row[iStatusStart], row[iLife])) continue;
    var tier = iTier >= 0 ? Number(row[iTier]) : 4;
    if (tier === 1 || tier === 2) continue;
    var employer = String(row[iEmp] || '').trim();
    if (!/^BIZ-\d+$/.test(employer)) continue;
    var avg = salaryById[employer];
    if (!avg) continue;
    var factor = STAGE_FACTOR[careerStageClass_(row[iStage])];
    if (!factor) continue; // student / retired / unknown stage: no floor
    out.checked++;
    // engine.169: in-sector job → the employer's average; out-of-sector job → the job's own band
    var jobField = (iRole >= 0 && typeof roleFieldOf_ === 'function') ? roleFieldOf_(row[iRole]) : null;
    var bizField = sectorById[employer] || null;
    var floor;
    // engine.389 (G-EC55): compare the job's FIELD — a catalog label (Trades, The Vulnerable, 2041-Specific) reads as the
    // field it stands in (skillTagField_), so a Trades worker at a construction firm is in-sector.
    var jobFieldAliased = (jobField && typeof skillTagField_ === 'function') ? skillTagField_(jobField) : jobField;
    if (jobField && bizField && jobFieldAliased !== bizField) {
      var band = jobReferencePay_(row[iRole], iTags >= 0 ? row[iTags] : '', row[iStage], iPop >= 0 ? row[iPop] : r, payProfileFromRow_(header, row, growthById[employer])); // engine.172
      if (band === null) continue;
      floor = Math.min(band, Math.round(avg * factor));
      out.outOfSector = (out.outOfSector || 0) + 1;
    } else {
      floor = Math.round(avg * factor);
    }
    var income = Number(row[iIncome]) || 0;
    if (income < floor && hold && iPop >= 0 && hold[String(row[iPop]).trim()]) { out.held++; continue; } // engine.389
    if (income < floor) {
      row[iIncome] = floor;
      out.raised++;
    }
  }
  if (out.raised > 0) ctx.ledger.dirty = true;
  return out;
}

function extractIncomeBand_(lifeHistory) {
  if (!lifeHistory) return 'low';

  // Find most recent CareerState line
  var lines = lifeHistory.split('\n');
  for (var i = lines.length - 1; i >= 0; i--) {
    var line = lines[i];
    if (line.indexOf('[CareerState]') >= 0) {
      // Parse: [CareerState] industry=tech|employer=startup|income=high|level=3...
      var match = line.match(/income=([a-z]+)/i);
      if (match) return match[1].toLowerCase();
    }
  }

  return 'low'; // Default
}

// ════════════════════════════════════════════════════════════════════════════
// engine.135 D2/D4 (S399, builder 2026-08-30) — what a life pays in boom-city
// Oakland. A citizen's money references THEIR OWN NEIGHBORHOOD'S BUSINESSES:
// the canon-re-based Business_Ledger (Phase C fill + D6), never
// Economic_Parameters (real-world Oakland leaking through the ledger).
// Neighborhoods accurate → businesses accurate → citizens accurate.
// ════════════════════════════════════════════════════════════════════════════

// Role text → the hiring category its work belongs to, for citizens whose
// SkillTags are blank. Word list only; the business-side map stays
// sectorCategory_'s. Unmatched → null → the whole neighborhood is the reference.
var ROLE_SECTOR_HINTS_ = [
  // engine.167 (2026-09-07): ORDER and precision are load-bearing since pay
  // prices by the role's field (engine.166/172). Sports first and to NULL —
  // Paulson's domain, never priced here. Then the newsroom (a 'Journalist,
  // Data Desk' is a journalist, not a data engineer), then civic titles (a
  // 'Deputy Mayor (Community Affairs)' is civic, not a community organizer;
  // a 'Reentry Counselor' is civic, not healthcare), then the port before the
  // trades (a ship-repair foreman works the port), then tech before the arts
  // (a biotech lab director is not a theater director). Bare 'director',
  // 'planner', 'counselor' and 'data' are gone from the broad rules.
  // engine.377 (builder 2026-12-06): a faith leader's RoleType leads with the house's title ("Imam, Temescal Islamic
  // Center") — read before the sports rule, whose bare 'center' would take the house name and price the leader nowhere.
  // engine.369 Cut 2: the retirement event writes "Retired <title>" — a retired Imam is still read here, not by 'center'.
  // engine.389 (builder rulings 2026-12-09, plan §Builder rulings R2/R3): titles a loose word below placed in the wrong
  // field, each ruled by the builder from the person's own record — first, so no broad word reaches them. Phrases, not
  // fragments; every title not named here keeps the field the rules below give it (before/after dump in the plan).
  // An anchored title also matches the "Retired " / "Former " / "Ex-" prefix the engine writes (grok review 2026-12-09).
  [/\b(?:sea level monitoring technician|climate modeling scientist|autonomous systems engineer|vertical farm systems engineer|digital twin architect|algae biofuel technician|drone fleet coordinator)\b/i, '2041-Specific'], // R2: their own band
  [/\bfire engineer\b|\bcity clerk\b|\bdeputy chief of community engagement\b|\boewd community investment\b|^(?:(?:retired|former)\s+|ex-\s*)?records clerk$|^(?:(?:retired|former)\s+|ex-\s*)?parks maintenance aide$/i, 'Government & Civic'],
  [/\btrack maintenance technician\b|\bclimate adaptation engineer\b|\bpower & gas engineer\b|^(?:(?:retired|former)\s+|ex-\s*)?smart grid trainee$|^(?:(?:retired|former)\s+|ex-\s*)?station attendant$/i, 'Transit & Infrastructure'],
  [/\breal estate developer\b|^(?:(?:retired|former)\s+|ex-\s*)?mailroom clerk$/i, 'Professional'],
  [/\bwaterfront developer\b|\binternational trade consultant\b/i, 'Port & Labor'],
  [/\bbiotech lab assistant\b|\bgene therapy counselor\b|^(?:(?:retired|former)\s+|ex-\s*)?hospital orderly$/i, 'Healthcare'],
  [/^(?:(?:retired|former)\s+|ex-\s*)?studio assistant$/i, 'Creative & Arts'], // R3's principle (entry titles in the field the settlement list names); surfaced by engine.388
  [/\bcivic data engineer\b/i, 'Tech & Innovation'],
  [/^(?:(?:retired|former)\s+|ex-\s*)?public safety$/i, 'Creative & Arts'], // a Bay Tribune reporter whose title is the beat
  [/^(?:(?:retired|former)\s+|ex-\s*)?owner, (?:claremont table|oakhouse|sunrise cafe)$/i, 'Food & Culture'],
  [/^(?:(?:retired|former)\s+|ex-\s*)?k-8 teacher\b|^(?:(?:retired|former)\s+|ex-\s*)?teaching assistant$/i, 'Education'],
  [/\banchor build\b|^(?:(?:retired|former)\s+|ex-\s*)?construction engineering trainee$/i, 'Construction & Baylight'],
  [/^(?:(?:retired|former)\s+|ex-\s*)?food bank helper$/i, 'Faith & Community'],
  // R5 (builder 2026-12-09 morning, "Approve all as suggested"): the five two-way titles that move
  [/\bupholstery shop owner\b|\baffordable childcare advocate\b/i, 'Small Business'],
  [/\bcommunity college student\b/i, 'Education'],
  [/\bjob-training workshop coordinator\b/i, 'Faith & Community'],
  [/\bfirefighter-paramedic\b/i, 'Government & Civic'],
  [/^(?:(?:retired|former)\s+|ex-\s*)?sales associate$/i, 'Small Business'],
  [/^(?:retired\s+)?(?:senior pastor|pastor|reverend|bishop|father|rabbi|imam|pandit|bhai|priest|minister|chaplain)\b/i, 'Faith & Community'],
  [/\b(athlete|coach|scout|closer|pitcher|catcher|infielder|outfielder|point guard|forward|center|sports analyst|sports analytics|sideline reporter|fan columnist)\b/i, null],
  [/journalist|reporter|columnist|editor|correspondent|anchor|broadcast|blogger|streamer|influencer|podcast|photograph|copy chief|data desk/i, 'Creative & Arts'],
  [/mayor|council|city manager|chief of staff|commission|elections office|ombudsman|district attorney|public defender|police|fire chief|\bems\b|public safety|emergency management|internal affairs|medical examiner|probation|reentry|case ?worker|social services|housing authority|housing policy|inspector|permit|urban planner|city planner|city planning|communications director|civic|municipal|program director|redevelopment/i, 'Government & Civic'],
  [/longshore|dock|crane|\bport\b|freight|warehouse|container|maritime|ship repair|tugboat|harbor|shipping|logistics/i, 'Port & Labor'],
  [/developer|programmer|software|engineer|technician|scientist|biolog|biotech|robotic|autonomous|drone|gene therapy|synthetic|carbon capture|neural|smart building|digital twin|machine learning|cloud|\bai\b|data (analyst|scientist|engineer|entry)|venture|capacity analyst/i, 'Tech & Innovation'],
  [/attorney|lawyer|paralegal|notary|legal|accountant|bookkeeper|\bcpa\b|consultant|financial planner|wealth planner|analyst|insurance|loan officer|bank teller|office worker|adjuster/i, 'Professional'],
  [/nurse|physician|doctor|dentist|orthodont|optometr|chiropract|therapist|veterinar|pharmac|paramedic|midwife|caregiver|health aide|health worker|phlebotom|radiolog|surgeon|clinician|herbalist|acupunct|doula/i, 'Healthcare'],
  [/cook|chef|barista|waiter|server|bartender|baker|pastry|pitmaster|caterer|food truck|taqueria|pupuser|pho |dim sum|restaurant|brewer|brewery|kombucha|tea house|wine bar|cheesemaker|fish market|grocery/i, 'Food & Culture'],
  [/plumb|electric|carpent|hvac|roof|weld|mechanic|contractor|foreman|ironwork|glazier|concrete|painter|solar|installation|mason|carpet|upholster|appliance repair|maintenance tech|landscap/i, 'Construction & Baylight'],
  [/artist|musician|pianist|singer|rapper|muralist|writer|author|poet|dancer|actor|actress|model\b|choreograph|ceramic|glassblow|printmak|sculpt|filmmaker|\bdj\b|designer|sound design|gallery|curator|theater director|film director|creative director|art director|music director|music venue/i, 'Creative & Arts'],
  [/teacher|professor|tutor|instructor|educator|librar|school psycholog|program aide|program coordinator|stem program/i, 'Education'],
  [/driver|taxi|cab\b|courier|dispatcher|mover|transit|delivery|bus\b|parking/i, 'Transit & Infrastructure'],
  [/pastor|priest|imam|rabbi|minister|chaplain|\b(?:bishop|reverend|father|pandit|bhai)\b|organizer|advocate|community|neighborhood watch|mutual aid|volunteer|outreach|activist|cultural (leader|figure)|philanthrop/i, 'Faith & Community'],
  [/janitor|custodi|cleaner|housekeep|groundskeep|cashier|clerk|receptionist|security guard|owner|shop\b|store\b|boutique|salon|barber|stylist|tailor|seamstress|florist|casino|proprietor|small business/i, 'Small Business'],
];
function roleSectorCategory_(roleText) {
  var t = String(roleText || '');
  if (!t) return null;
  for (var i = 0; i < ROLE_SECTOR_HINTS_.length; i++) if (ROLE_SECTOR_HINTS_[i][0].test(t)) return ROLE_SECTOR_HINTS_[i][1];
  // engine.307 (codex diff gate 5): sectorCategory_ fields a sports BUSINESS now; a sports word in ROLE
  // text still reads as no field, exactly as before ("Shooting Guard, Oakland Oaks (Sports)" is not retail).
  if (/sports|stadium|franchise|athletic/i.test(t)) return null;
  // engine.388 (builder 2026-12-09, G-EC54): a person's title never reads the business Sector word list
  // (sectorCategory_): its bare 'tech' priced "Elder Tech Liaison" as a tech job. Unplaced here = null; the
  // caller falls to the citizen's SkillTags. sectorCategory_ stays for business Sectors only.
  return null;
}

function median_(a) { if (!a || !a.length) return 0; var b = a.slice().sort(function(x, y) { return x - y; }); return b[Math.floor(b.length / 2)]; }
function seedUnit_(s) { var h = 2166136261; s = String(s || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h % 10000) / 10000; }

// The economic catalog (economicParameters_, the Economic_Parameters tab) by
// role and by category — a citizen's job is what pays them. Each entry is a
// BAND {min, max, med}; a category's band is the median of its roles' mins /
// maxes / medians. Built once.
var JOB_PAY_CACHE_ = null;
function jobPayTable_() {
  if (JOB_PAY_CACHE_) return JOB_PAY_CACHE_;
  var byRole = {}, cat = {};
  var E = economicParameters_();
  for (var i = 0; i < E.length; i++) {
    var med = Number(E[i].medianIncome) || 0; if (!(med > 0)) continue;
    var rng = E[i].incomeRange || [];
    var lo = Number(rng[0]) || med, hi = Number(rng[1]) || med;
    if (hi < lo) { var t = lo; lo = hi; hi = t; }
    byRole[String(E[i].role || '').trim().toLowerCase()] = { min: lo, max: hi, med: med, cat: E[i].category };
    var c = cat[E[i].category] = cat[E[i].category] || { mins: [], maxes: [], meds: [] };
    c.mins.push(lo); c.maxes.push(hi); c.meds.push(med);
  }
  var byCat = {};
  for (var k in cat) byCat[k] = { min: median_(cat[k].mins), max: median_(cat[k].maxes), med: median_(cat[k].meds), cat: k };
  JOB_PAY_CACHE_ = { byRole: byRole, byCat: byCat };
  return JOB_PAY_CACHE_;
}

// engine.172 (2026-09-07, builder: "what makes each differ?"): the credential
// a field expects of its workers. A citizen above it sits higher in the band,
// below it lower. credentialRank_ scale: 0 none · 1 hs · 2 some-college ·
// 3 associates/trade-cert · 4 bachelors · 5 masters · 6 doctorate.
var PAY_EXPECTED_CREDENTIAL_ = {
  'Professional': 4, 'Healthcare': 4, 'Tech & Innovation': 4, 'Education': 4, '2041-Specific': 4,
  'Government & Civic': 3, 'Trades': 3, 'Construction & Baylight': 3, 'The Vulnerable': 3,
  'Transit & Infrastructure': 2, 'Faith & Community': 2, 'Creative & Arts': 2,
  'Port & Labor': 1, 'Small Business': 1, 'Food & Culture': 1
};

/**
 * engine.172: the per-citizen inputs jobReferencePay_ places a life in its
 * job's band by — read off the ledger row. employerGrowth is the employer's
 * Business_Ledger Growth_Rate when the caller has it (null = unknown).
 */
function payProfileFromRow_(header, row, employerGrowth) {
  var idx = function(n) { return header.indexOf(n); };
  var iY = idx('YearsInCareer'), iE = idx('EducationLevel'), iD = idx('DialState'), iT = idx('Tier');
  var drive = null;
  if (iD >= 0 && row[iD]) {
    try { var o = typeof row[iD] === 'string' ? JSON.parse(row[iD]) : row[iD]; if (o && o.base && o.base.drive != null) drive = Number(o.base.drive); } catch (e) { drive = null; }
  }
  var g = Number(employerGrowth);
  var yv = iY >= 0 ? row[iY] : null, ev = iE >= 0 ? row[iE] : null; // a blank cell is unknown, never 0 years / no credential
  return {
    years: (yv !== '' && yv != null) ? Number(yv) : NaN,
    eduRank: (ev !== '' && ev != null && typeof credentialRank_ === 'function') ? credentialRank_(ev) : null,
    drive: (drive != null && isFinite(drive)) ? drive : null,
    tier: iT >= 0 ? Number(row[iT]) : 4,
    employerGrowth: (employerGrowth == null || !isFinite(g)) ? null : g
  };
}

/**
 * What this citizen's JOB pays THEM (builder rulings 2026-09-07: a
 * neighborhood has nothing to do with income — the job pays; and "if all
 * plumbers make x, what makes each differ?" — the life does).
 *
 * The band: the economic catalog's [min, max] for the exact role; else the
 * role's field (roleFieldOf_ / the sector hints; the SkillTag only for a role
 * the catalog cannot place). The position in the band, 0..1:
 *   years in the career   0.6 × (1 − e^(−years/12))   — the spine: 0 at day one, 0.47 at 18 yrs, 0.55 at 30
 *   credential vs expected ±0.05 per rank above/below the field's expected credential
 *   drive (DialState)     ±0.10 across the dial (50 = neutral)
 *   tier                  +0.08 for a Tier-3 (Tier 1–2 never pass through the floors)
 *   employer              ±0.10 by the employer's Growth_Rate (p10 1.5 → p90 8.8), unknown = neutral
 * × a seeded ±5%, rounded to $100. A profile-less call (a mint with no history
 * yet) reads years from the stage (entry 2 · mid 12 · senior 25) and neutral
 * everything else. null when nothing places the role or the stage earns
 * nothing (student / retired) — the caller keeps its old draw.
 */
function jobReferencePay_(roleText, skillTags, careerStage, seed, profile) {
  var cls = careerStageClass_(careerStage);
  if (cls === 'STUDENT' || cls === 'RETIRED') return null;
  var pay = jobPayTable_();
  var band = pay.byRole[String(roleText || '').trim().toLowerCase()] || null;
  if (!band) {
    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;
    if (!field) field = roleSectorCategory_(roleText);
    if (!field) {
      var tags = String(skillTags || '').split('|');
      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }
    }
    band = field ? (pay.byCat[field] || null) : null;
  }
  if (!band || !(band.max > 0)) return null;
  var p = profile || {};
  var years = Number(p.years);
  if (!(years >= 0)) years = cls === 'ENTRY' ? 2 : cls === 'SENIOR' ? 25 : 12;
  var pos = 0.6 * (1 - Math.exp(-years / 12));
  var expected = PAY_EXPECTED_CREDENTIAL_[band.cat] || 2;
  if (p.eduRank != null && isFinite(Number(p.eduRank))) pos += (Number(p.eduRank) - expected) * 0.05;
  if (p.drive != null && isFinite(Number(p.drive))) pos += ((Number(p.drive) - 50) / 100) * 0.2;
  var tier = Math.round(Number(p.tier)) || 4;
  if (tier === 3) pos += 0.08;
  if (p.employerGrowth != null && isFinite(Number(p.employerGrowth))) {
    var g = Math.max(0, Math.min(1, (Number(p.employerGrowth) - 1.5) / 7.3));
    pos += (g - 0.5) * 0.2;
  }
  pos = Math.max(0, Math.min(1, pos));
  var jitter = 0.95 + 0.10 * seedUnit_(seed);
  return Math.round((band.min + pos * (band.max - band.min)) * jitter / 100) * 100;
}

/**
 * engine.135 D4 (S399): SELF_EMPLOYED / UNTRACKED residents earn at least what
 * their JOB pays — jobReferencePay_ above (builder ruling 2026-09-07: the hood
 * is out of the pay math). RAISE-ONLY (nobody is lowered — the builder's
 * rule, same as the D3 floor). Blank employer = unemployed, not in scope (a
 * layoff's cut stays a cut). Tracked BIZ rows are D3's. GAME/CIVIC/MEDIA,
 * sports layer, Tier 1–2, students, retired, deceased untouched. Idempotent:
 * once at or above the reference a row never moves again here — money moves
 * by events after this. Silent, like D3: a description catching up.
 */
function applyUntrackedJobReference_(ctx, hold) {
  var out = { checked: 0, raised: 0, held: 0 };
  var header = ctx.ledger && ctx.ledger.headers, rows = ctx.ledger && ctx.ledger.rows;
  if (!header || !rows || !rows.length) return out;
  var idx = function(n) { return header.indexOf(n); };
  var iIncome = idx('Income'), iEmp = idx('EmployerBizId'), iStage = idx('CareerStage'), iStatus = idx('Status'),
      iTier = idx('Tier'), iClock = idx('ClockMode'), iEcon = idx('EconomicProfileKey'), iHood = idx('Neighborhood'),
      iRole = idx('RoleType'), iTags = idx('SkillTags'), iPop = idx('POPID'),
      iStatusStart = idx('StatusStartCycle'), iLife = idx('LifeHistory');
  if (iIncome < 0 || iEmp < 0 || iStage < 0) return out;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    if (isSportsLayerRow_(row, iClock, iEcon)) continue; // engine.162: GAME only; CIVIC/MEDIA rejoined 2026-09-04
    var status = (String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase(); // engine.390: trimmed (agy §2.2)
    if (status === 'deceased' || status === 'retired' || status === 'inactive' || status === 'unemployed') continue; // engine.390: a benefit is not a wage to floor
    if (hospitalIncomeHit_(status, row[iStatusStart], row[iLife])) continue;
    var tier = iTier >= 0 ? Number(row[iTier]) : 4;
    if (tier === 1 || tier === 2) continue;
    var employer = String(row[iEmp] || '').trim();
    if (employer !== 'SELF_EMPLOYED' && employer !== 'UNTRACKED') continue;
    var roleText = (iRole >= 0 && row[iRole]) ? row[iRole] : (iEcon >= 0 ? row[iEcon] : '');
    var ref = jobReferencePay_(roleText, iTags >= 0 ? row[iTags] : '', row[iStage], iPop >= 0 ? row[iPop] : r, payProfileFromRow_(header, row, null)); // engine.172
    if (ref === null) continue;
    out.checked++;
    var income = Number(row[iIncome]) || 0;
    if (income < ref && hold && iPop >= 0 && hold[String(row[iPop]).trim()]) { out.held++; continue; } // engine.389
    if (income < ref) { row[iIncome] = ref; out.raised++; }
  }
  if (out.raised > 0) ctx.ledger.dirty = true;
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
// engine.96 Task 10 (S413, builder-direct 2026-09-03) — THE OWNER'S DRAW
// "Citizens can open a business as their job, but the business system
// determines its success. An off-heritage citizen is dependent on the business
// for a salary; heritage business owners collect gains on top of their income."
// Business_Ledger.Key_Personnel IS the ownership link (Varek on Civis Systems,
// Presti on Presti Accounting, Harris on Brie Bouquets). Profit = Annual_Revenue
// − Employee_Count × Avg_Salary. Off-heritage owner (no LineageId, ENGINE clock,
// Tier 3–4 — the engine.135 re-pay rule): Income := profit × OWNER_DRAW_SHARE
// ÷ owners, the books deciding the draw, cut or raise. Heritage owner: Income
// untouched, NetWorth += profit × HERITAGE_GAIN_SHARE ÷ owners ÷ 52 per cycle,
// a loss included (engine.295 Task 3: signed, summed per owner, NetWorth floored
// at 0 with one debt level for the overflow). A club's profit is read from its
// people and running costs (engine.295, clubPayroll_ / clubRunningCosts_).
// Owners resolve by NAME against the ledger; a POP id in the cell is verified
// against the name beside it. Blank revenue = no signal, no draw.
// ════════════════════════════════════════════════════════════════════════════
var OWNER_DRAW_SHARE = 0.5;     // of profit, annual, paid to off-heritage owners as Income
var HERITAGE_GAIN_SHARE = 0.5;  // of profit, annual, landing on a heritage owner's NetWorth

// One Key_Personnel cell → [{ pop, name, tag, owner }]. Entries split on ';'
// (and '/' between bare names); a trailing "(…)" is the tag — "(founder)",
// "(Elias Varek, Owner)", "(Co-Founders)" — and applies to every name in the
// entry. Owner = tag says founder/owner/proprietor, OR a bare "POP-nnnnn Name"
// with no tag (the minted-owner convention). Named staff with a job tag or a
// bare name with no id are personnel, not owners.
function parseKeyPersonnelOwners_(cell) {
  var out = [];
  var text = String(cell || '').trim();
  if (!text) return out;
  var entries = text.split(/\s*;\s*/);
  for (var e = 0; e < entries.length; e++) {
    var ent = entries[e].trim();
    if (!ent) continue;
    var tag = '';
    var pm = /\(([^()]*)\)\s*$/.exec(ent);
    if (pm) { tag = pm[1].trim(); ent = ent.slice(0, pm.index).trim(); }
    var names = [], pop = '';
    var idm = /^(POP-\d+)\s*(.*)$/.exec(ent);
    if (idm) { pop = idm[1]; ent = idm[2].trim(); }
    // "(Elias Varek, Owner)" — the name rides inside the tag beside the id
    if (pop && !ent && tag) {
      var tparts = tag.split(/\s*,\s*/);
      ent = tparts[0]; tag = tparts.slice(1).join(', ');
    }
    var parts = ent ? ent.split(/\s*\/\s*/) : [''];
    for (var n = 0; n < parts.length; n++) {
      var nm = parts[n].replace(/^(Dr|Rev|Bishop|Imam|Mr|Mrs|Ms)\.?\s+/i, '').trim();
      names.push(nm);
    }
    var ownerTag = /founder|owner|proprietor|principal|managing partner/i.test(tag); // engine.96 Task 12: the Oakland principal of a canon-substitute major draws like a founder (INSTITUTIONS.md §Construction & Architecture)
    var isOwner = ownerTag || (!!pop && !tag);
    for (var k = 0; k < names.length; k++) {
      out.push({ pop: pop, name: names[k], tag: tag, owner: isOwner });
    }
  }
  return out;
}

function ownerNameKey_(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

// Resolve one parsed entry to a ledger row: id verified by the name beside it
// when both are present (a mismatch resolves nothing); else by exact name.
function resolveOwnerRow_(entry, rowByPop, rowByName) {
  var byId = entry.pop ? (rowByPop[entry.pop] || null) : null;
  var byName = entry.name ? (rowByName[ownerNameKey_(entry.name)] || null) : null;
  if (entry.pop && entry.name) return (byId && byName && byId === byName) ? byId : null; // both given: both must agree
  return byId || byName || null;
}

function businessProfit_(rev, empCount, avgSalary) {
  var r = Number(String(rev === null || rev === undefined ? '' : rev).replace(/[$,\s]/g, ''));
  if (rev === '' || rev === null || rev === undefined || isNaN(r)) return null;
  var payroll = (Number(empCount) || 0) * (Number(avgSalary) || 0);
  return Math.round(r - payroll);
}

// engine.295 Task 1 — THE CLUB BOOKS. A club's Avg_Salary is athlete pay (the pay floor already
// skips sports sectors, :823-828), so Employee_Count × Avg_Salary reads the Oaks at a $3.9B payroll.
// A club = a MINT_GAME_TEAMS_ BIZ_ID (processAdvancementIntake.js); it pays the people it pays, each
// once, one source each: (1) ledger rows employed there whose Status is not deceased / retired /
// inactive / traded, at their Income — the ledger wins for anyone with a ledger row; (2) roster rows
// whose POPID is blank or names no ledger row, Salary not `traded`, at the roster Salary
// (parseRosterSalary_; blank = SPORTS_BASE_SALARY, what the mint would pay them, engine.402);
// (3) the rest of Employee_Count at the club's staff field median (jobPayTable_ by sectorCategory_,
// the sports branch = the staff who run the building, engine.307). Read only where profit is read
// for an owner (applyOwnerDraw_); Avg_Salary on the sheet is not rewritten.
// The club's roster tab and its S.sportsWeek feed key (applySportsSeason.js deriveSportsWeekFromFeed_).
var CLUB_BOOKS_ = {
  'BIZ-00074': { roster: 'Oaks_Roster', feed: 'Oaks' },
  'BIZ-00005': { roster: 'As_Roster', feed: "A's" }
};
var CLUB_PAYROLL_SKIP_STATUS_ = { deceased: true, retired: true, inactive: true, traded: true };

// The club's books entry, or null for every other business (which never reads MINT_GAME_TEAMS_ here).
// An entry whose id is not on MINT_GAME_TEAMS_ is a code fault and throws; the suite holds the two
// lists equal (scripts/clubBooks.test.js).
function clubBooks_(bizId) {
  var id = String(bizId == null ? '' : bizId).trim();
  if (!CLUB_BOOKS_.hasOwnProperty(id)) return null;
  for (var m = 0; m < MINT_GAME_TEAMS_.length; m++) if (MINT_GAME_TEAMS_[m][1] === id) return CLUB_BOOKS_[id];
  throw new Error('clubBooks_: ' + id + ' is in CLUB_BOOKS_ but not on MINT_GAME_TEAMS_');
}

// A club's yearly payroll from its people (pure). ledger = { headers, rows } (Simulation_Ledger);
// rosterRows = the club's roster tab values, header row first. null for a non-club id. Throws when a
// column the rule reads is missing or the staff field has no catalog band.
function clubPayroll_(bizId, employeeCount, sector, ledger, rosterRows) {
  var club = clubBooks_(bizId);
  if (!club) return null;
  var id = String(bizId).trim();
  var h = (ledger && ledger.headers) || [], rows = (ledger && ledger.rows) || [];
  var iPop = h.indexOf('POPID'), iEmp = h.indexOf('EmployerBizId'), iInc = h.indexOf('Income'), iSt = h.indexOf('Status');
  if (iPop < 0 || iEmp < 0 || iInc < 0 || iSt < 0) throw new Error('clubPayroll_: Simulation_Ledger needs POPID, EmployerBizId, Income and Status');
  if (!rosterRows || !rosterRows.length) throw new Error('clubPayroll_: ' + club.roster + ' has no header row');
  var money = function(v) { return Number(String(v == null ? '' : v).replace(/[$,\s]/g, '')) || 0; };
  // A roster row with a blank POPID is who engine.402 mints onto the ledger at this club, and nothing writes the new
  // POPID back to the roster — so a roster row is also matched to this club's ledger rows by name (counted or
  // skipped for status alike). No First/Last on the ledger: name matching off, POPID matching only.
  var nameKey = function(f, l) {
    var raw = String(f || '') + ' ' + String(l || '');
    return (typeof normalizeCitizenName_ === 'function') ? normalizeCitizenName_(raw) : raw.toLowerCase().replace(/\s+/g, ' ').trim();
  };
  var iFirstN = h.indexOf('First'), iLastN = h.indexOf('Last'), byName = iFirstN >= 0 && iLastN >= 0;
  var onLedger = {}, atClubName = {}, people = 0, pay = 0;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row) continue;
    var pop = String(row[iPop] || '').trim().toUpperCase();
    if (pop) onLedger[pop] = true;
    if (String(row[iEmp] || '').trim() !== id) continue;
    if (byName) { var nk = nameKey(row[iFirstN], row[iLastN]); if (nk) atClubName[nk] = true; }
    if (CLUB_PAYROLL_SKIP_STATUS_[String(row[iSt] || '').trim().toLowerCase()]) continue;
    people++; pay += money(row[iInc]);
  }
  var hd = rosterRows[0].map(function(x) { return String(x || '').trim(); });
  var rPop = hd.indexOf('POPID'), rF = hd.indexOf('First'), rL = hd.indexOf('Last'), rS = hd.indexOf('Salary');
  if (rPop < 0 || rF < 0 || rL < 0 || rS < 0) throw new Error('clubPayroll_: ' + club.roster + ' needs POPID, First, Last and Salary');
  for (var q = 1; q < rosterRows.length; q++) {
    var rr = rosterRows[q];
    if (!rr) continue;
    var rp = String(rr[rPop] || '').trim().toUpperCase();
    if (!rp && !String(rr[rF] || '').trim() && !String(rr[rL] || '').trim()) continue; // an empty row
    if (rp && onLedger[rp]) continue;                                                     // the ledger pays them
    if (byName && atClubName[nameKey(rr[rF], rr[rL])]) continue;                         // minted at this club (engine.402), or skipped there for status
    if (String(rr[rS] == null ? '' : rr[rS]).trim().toLowerCase() === 'traded') continue;
    people++; pay += parseRosterSalary_(rr[rS]) || SPORTS_BASE_SALARY;
  }
  var cat = sectorCategory_(sector, true);
  var band = cat ? jobPayTable_().byCat[cat] : null;
  if (!band || !(Number(band.med) > 0)) throw new Error('clubPayroll_: no catalog band for ' + id + ' sector "' + sector + '"');
  var rest = Math.max(0, (Number(employeeCount) || 0) - people);
  return Math.round(pay + rest * band.med);
}

// engine.295 Task 1b — a club's running costs: what it spends that is not pay (team and arena
// operations, promotions), a per-club World_Config dial `clubRunningCosts_<BIZ_ID>`. Absent, blank
// or not a finite number ≥ 0 = 0. loadConfig_ copies every World_Config row into ctx.config and
// parseFloats a string cell, so the cell must hold a bare number ("105,000,002" typed as text reads 105).
function clubRunningCosts_(ctx, bizId) {
  var key = 'clubRunningCosts_' + String(bizId == null ? '' : bizId).trim();
  var v = ctx && ctx.config ? ctx.config[key] : undefined;
  if (v === undefined || v === null || v === '') return 0;
  var n = typeof v === 'number' ? v : NaN;
  if (isFinite(n) && n >= 0) return n;
  Logger.log('clubRunningCosts_: World_Config ' + key + ' is "' + v + '" — not a number ≥ 0, read as 0');
  return 0;
}

// A club's profit: revenue − the people payroll − running costs; blank revenue = null (no signal), as businessProfit_.
function clubProfit_(rev, payroll, runningCosts) {
  return businessProfit_(rev, 1, (Number(payroll) || 0) + (Number(runningCosts) || 0));
}

function applyOwnerDraw_(ctx, cycle) {
  var drawShare = null;   // engine.360: read from World_Config at the first business with a profit
  var out = { businesses: 0, owners: 0, paid: 0, gains: 0, unresolved: 0, drawRows: [] }; // engine.390: drawRows = every row the books set a draw for this Cycle
  var header = ctx.ledger && ctx.ledger.headers, rows = ctx.ledger && ctx.ledger.rows;
  if (!header || !rows || !rows.length) return out;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iFirst = idx('First'), iLast = idx('Last'), iIncome = idx('Income'), iNW = idx('NetWorth'),
      iLin = idx('LineageId'), iStatus = idx('Status'), iTier = idx('Tier'), iClock = idx('ClockMode'),
      iEcon = idx('EconomicProfileKey'), iLife = idx('LifeHistory'), iLastUpd = idx('LastUpdated'), iHood = idx('Neighborhood'),
      iDebt = idx('DebtLevel'); // engine.295 Task 3: a loss past NetWorth is one debt level
  if (iPop < 0 || iIncome < 0 || iNW < 0) return out;
  var sheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
  if (!sheet) return out;
  var data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return out;
  var bh = data[0];
  var bId = bh.indexOf('BIZ_ID'), bNm = bh.indexOf('Name'), bRev = bh.indexOf('Annual_Revenue'),
      bCnt = bh.indexOf('Employee_Count'), bSal = bh.indexOf('Avg_Salary'), bKP = bh.indexOf('Key_Personnel'),
      bSec = bh.indexOf('Sector'); // engine.295: a club's staff field
  if (bKP < 0 || bRev < 0 || bCnt < 0 || bSal < 0) return out;
  // engine.295 Task 2: the club roster tabs, read once a run and only when an owned club row asks (tab → values, null = missing)
  var clubRosters = {};

  var rowByPop = {}, rowByName = {};
  for (var r0 = 0; r0 < rows.length; r0++) {
    var row0 = rows[r0];
    if (!row0 || !row0[iPop]) continue;
    if (String(row0[iStatus] || 'active').toLowerCase() === 'deceased') continue;
    rowByPop[String(row0[iPop]).trim()] = row0;
    var key0 = ownerNameKey_((row0[iFirst] || '') + ' ' + (row0[iLast] || ''));
    if (key0 && !rowByName[key0]) rowByName[key0] = row0;
  }
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var luStamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);  // infrastructure.22: LastUpdated in-world, not wall-clock
  // engine.157 (closing the engine.156 seam): heritage treatment needs an ACTIVE
  // line, not just a LineageId — heritageTierByPop_ skips dormant lines. With no
  // Heritage_Ledger sheet (Node harness) the map is null and LineageId alone rules.
  var activeLine = null;
  if (typeof heritageTierByPop_ === 'function' && ctx.ss && ctx.ss.getSheetByName('Heritage_Ledger')) {
    activeLine = heritageTierByPop_(ctx.ss);
  }

  var ownerPay = { rows: [], total: [], names: [] }; // engine.370: off-heritage draw per owner, summed over their businesses
  var heritageWeek = { rows: [], total: [] };          // engine.295 Task 3: a heritage owner's signed week, summed over their businesses
  var lossLines = null;                                // engine.295 Task 3: the lifeEvent.business.down pool, read at the first loss
  for (var b = 1; b < data.length; b++) {
    var entries = parseKeyPersonnelOwners_(data[b][bKP]);
    var ownerRows = [];
    for (var e = 0; e < entries.length; e++) {
      if (!entries[e].owner) continue;
      var orow = resolveOwnerRow_(entries[e], rowByPop, rowByName);
      if (!orow) { out.unresolved++; continue; }
      if (ownerRows.indexOf(orow) < 0) ownerRows.push(orow);
    }
    if (!ownerRows.length) continue;
    // engine.295 Task 2: a club's profit is read from the people it pays (clubPayroll_) less its running
    // costs (clubRunningCosts_), never Employee_Count × its athlete Avg_Salary. Every other row: businessProfit_.
    // A club whose books cannot be read (a missing or unreadable roster tab, a missing column) is skipped loud —
    // an Engine_Errors row saying why — never read on the old books. Each fire logs the club's books in one line,
    // so a missing running-costs dial (0) or a text cell that parsed short shows in the run's record.
    var clubB = clubBooks_(bId >= 0 ? data[b][bId] : '');
    var profit;
    if (clubB) {
      if (clubProfit_(data[b][bRev], 0, 0) === null) continue; // blank revenue: no signal
      var clubId = String(data[b][bId]).trim();
      try {
        if (!clubRosters.hasOwnProperty(clubB.roster)) {
          var rsh = ctx.ss.getSheetByName(clubB.roster);
          clubRosters[clubB.roster] = rsh ? rsh.getDataRange().getValues() : null;
        }
        if (!clubRosters[clubB.roster]) throw new Error(clubB.roster + ' tab missing');
        var clubPay = clubPayroll_(clubId, data[b][bCnt], bSec >= 0 ? data[b][bSec] : '', ctx.ledger, clubRosters[clubB.roster]);
        var clubRun = clubRunningCosts_(ctx, clubId);
        profit = clubProfit_(data[b][bRev], clubPay, clubRun);
        Logger.log('applyOwnerDraw_ engine.295 club books: ' + clubId + ' takings $' +
          Math.round(Number(String(data[b][bRev]).replace(/[$,\s]/g, '')) || 0) + ', people $' + Math.round(clubPay) +
          ', running costs $' + Math.round(clubRun) + ', profit $' + profit);
      } catch (clubErr) {
        var clubMsg = 'applyOwnerDraw_ engine.295: club books unreadable for ' + clubId + ': ' + clubErr.message + ' — its owner term skipped this Cycle';
        if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-OwnerDraw', new Error(clubMsg));
        else Logger.log(clubMsg);
        continue;
      }
    } else {
      profit = businessProfit_(data[b][bRev], data[b][bCnt], data[b][bSal]);
    }
    if (profit === null) continue; // blank revenue: no signal
    if (drawShare === null) {
      // engine.360 (builder 2026-11-23): the owner's share is a World_Config dial, seeded by ensureEngine356Config_
      drawShare = Number(ctx.config && ctx.config.ownerDrawShare);
      if (!(drawShare >= 0 && drawShare <= 1)) throw new Error('applyOwnerDraw_: World_Config ownerDrawShare missing or outside 0..1 — ensureEngine356Config_ seeds it');
    }
    out.businesses++;
    var bizName = String(bNm >= 0 ? (data[b][bNm] || data[b][bId]) : data[b][bId]);
    for (var o = 0; o < ownerRows.length; o++) {
      var orw = ownerRows[o];
      out.owners++;
      var onLine = iLin >= 0 && String(orw[iLin] || '').trim() !== '' &&
        (activeLine === null || !!activeLine[String(orw[iPop]).trim()]);
      if (onLine) {
        // heritage: the business's week on top of income — engine.295 Task 3 (ruling 2026-12-11): a loss comes out of
        // the fortune the way profit goes in. Each business's term is rounded, summed per owner and applied once below,
        // so a loss and a gain in the same week net before the floor. Each business keeps its own log row.
        var term = Math.round(profit * HERITAGE_GAIN_SHARE / ownerRows.length / 52);
        if (term === 0) continue;
        var hk = heritageWeek.rows.indexOf(orw);
        if (hk < 0) { heritageWeek.rows.push(orw); heritageWeek.total.push(0); hk = heritageWeek.rows.length - 1; }
        heritageWeek.total[hk] += term;
        if (iLastUpd >= 0) orw[iLastUpd] = luStamp;
        ctx.ledger.dirty = true;
        var gName = ((iFirst >= 0 ? orw[iFirst] : '') + ' ' + (iLast >= 0 ? orw[iLast] : '')).trim();
        if (term > 0) {
          out.gains++;
          if (typeof queueAppendIntent_ === 'function') {
            // C117 gap log: the in-world stamp (was ctx.now, the wall clock) and the owner's name and hood, like every milestone row
            queueAppendIntent_(ctx, 'LifeHistory_Log', [stamp, orw[iPop], gName, 'Business-Gain',
              bizName + ' returned $' + term + ' to the line this week', iHood >= 0 ? (orw[iHood] || '') : '', cycle]);
          }
          continue;
        }
        out.losses = (out.losses || 0) + 1;
        // The loss row's words come only from the Event_Content_Ledger pool lifeEvent.business.down (no line in code);
        // an empty pool writes no row (the money still moves). The line is picked by a seeded hash of the owner, the
        // business and the Cycle — no die (applyOwnerDraw_ draws none; one here would move every later roll).
        if (lossLines === null) lossLines = eclPoolLines_(ctx.summary || {}, 'lifeEvent.business.down');
        if (lossLines.length && typeof queueAppendIntent_ === 'function') {
          var wSum = 0;
          for (var lw = 0; lw < lossLines.length; lw++) wSum += lossLines[lw].weight;
          var at = seedUnit_(String(orw[iPop]).trim() + '|' + String(bId >= 0 ? data[b][bId] : '').trim() + '|' + cycle) * wSum, pickL = lossLines.length - 1;
          for (var lk = 0; lk < lossLines.length; lk++) { at -= lossLines[lk].weight; if (at < 0) { pickL = lk; break; } }
          queueAppendIntent_(ctx, 'LifeHistory_Log', [stamp, orw[iPop], gName, 'Business-Loss',
            lossLines[pickL].text, iHood >= 0 ? (orw[iHood] || '') : '', cycle]);
        }
        continue;
      }
      // off-heritage: the books set the draw — Tier 3–4, sports layer out
      // (engine.162: the ENGINE-clock half of this gate is gone; a CIVIC or
      // MEDIA citizen who owns a business draws from its books like anyone)
      if (typeof isSportsLayerRow_ === 'function' && isSportsLayerRow_(orw, iClock, iEcon)) continue;
      var tier = iTier >= 0 ? Number(orw[iTier]) : 4;
      if (tier === 1 || tier === 2) continue;
      // engine.370 (G-EC42, C119): an owner of several businesses is paid by every one of them. The draw is
      // summed here and set once below — setting Income per business left the last row's draw standing
      // (Ellis Shaw: SpeedyBurger $939,921, then SpeedyBurger West Oakland's $95,896 over it, two opposite lines).
      var share = Math.max(0, Math.round(profit * drawShare / ownerRows.length));
      var pk = ownerPay.rows.indexOf(orw);
      if (pk < 0) { ownerPay.rows.push(orw); ownerPay.total.push(0); ownerPay.names.push([]); pk = ownerPay.rows.length - 1; }
      ownerPay.total[pk] += share;
      ownerPay.names[pk].push(bizName);
    }
  }
  out.drawRows = ownerPay.rows.slice(); // engine.390 (re-review §2.1): the benefit-end pass skips an owner the books pay
  // engine.295 Task 3: the heritage week, once per owner. NetWorth never goes below 0: a loss bigger than the
  // fortune sets it to 0 and adds one debt level below DEBT_TOP — the money loop's own overflow (borrowed to cover it).
  for (var hw = 0; hw < heritageWeek.rows.length; hw++) {
    var hrow = heritageWeek.rows[hw];
    var nwAfter = (Number(String(hrow[iNW]).replace(/[$,\s]/g, '')) || 0) + heritageWeek.total[hw];
    if (nwAfter < 0) {
      nwAfter = 0;
      if (iDebt >= 0) {
        var debtNow = Number(hrow[iDebt]) || 0;
        if (debtNow < DEBT_TOP) hrow[iDebt] = debtNow + 1;
      }
      out.borrowed = (out.borrowed || 0) + 1;
    }
    hrow[iNW] = nwAfter;
  }
  for (var p = 0; p < ownerPay.rows.length; p++) {
    var orw2 = ownerPay.rows[p];
    var draw = ownerPay.total[p];
    var was = Number(orw2[iIncome]) || 0;
    if (draw === was) continue;
    orw2[iIncome] = draw;
    if (iLastUpd >= 0) orw2[iLastUpd] = luStamp;
    out.paid++;
    ctx.ledger.dirty = true;
    if (iLife >= 0 && (was <= 0 || Math.abs(draw - was) / was >= 0.10)) {
      var lifeO = String(orw2[iLife] || '');
      var nm = ownerPay.names[p];
      var label = nm.length === 1 ? nm[0] : nm.slice(0, -1).join(', ') + ' and ' + nm[nm.length - 1];
      var paidWord = nm.length === 1 ? ' paid its owner $' : ' paid their owner $';
      // engine.349: the line carries its own sign. As a bare [Business] line both outcomes went to the
      // prose word-match ("business" -> a venture started: drive +6, openness +3), a cut to $0 included.
      var tagO = draw > was ? 'Business-Drive-Up-L' : 'Business-Composure-Down-L';
      var lineO = stamp + ' — [' + tagO + '] ' + label + paidWord + draw + (draw > was ? ' this year — the books raised the draw' : ' this year — the books cut the draw');
      if (lifeO.indexOf(stamp + ' — [' + tagO + '] ' + label) < 0 && lifeO.indexOf(stamp + ' — [Business] ' + label) < 0) orw2[iLife] = (lifeO ? lifeO + '\n' : '') + lineO;
    }
  }
  if (out.paid || out.gains || out.losses) Logger.log('applyOwnerDraw_ engine.96 T10: ' + out.businesses + ' businesses, ' + out.owners + ' owners, ' + out.paid + ' paid, ' + out.gains + ' gains, ' + (out.losses || 0) + ' losses, ' + (out.borrowed || 0) + ' borrowed, ' + out.unresolved + ' unresolved');
  return out;
}

/**
 * engine.390 (U1, U5): an out-of-work citizen whose benefit has run unemploymentBenefitCycles from UnemployedSinceCycle
 * drops to Income 0, once (the Income > 0 test), with one [Benefit-Ended] line. A blank or unreadable since-cell is
 * not out of work (unemployedSinceOf_). Rows the owner draw paid this Cycle are skipped. Draws nothing from ctx.rng.
 */
function endUnemploymentBenefits_(ctx, cycle, drawRows) {
  var out = { ended: 0, ownerKept: 0 };
  var header = ctx.ledger && ctx.ledger.headers, rows = ctx.ledger && ctx.ledger.rows;
  if (!header || !rows || !rows.length) return out;
  var ux = unemploymentCols_(header);
  if (ux.since < 0 || ux.income < 0) return out;
  var dials = unemploymentDials_(ctx);
  var iLife = header.indexOf('LifeHistory'), iPop = header.indexOf('POPID'), iLastU = header.indexOf('LastUpdated'),
      iFirst = header.indexOf('First'), iLast = header.indexOf('Last'), iHood = header.indexOf('Neighborhood');
  var paid = drawRows || [];
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row) continue;
    var since = unemployedSinceOf_(row[ux.since]);
    if (!since || Number(cycle) - since < dials.cycles) continue;
    if ((Number(row[ux.income]) || 0) <= 0) continue;
    if (paid.indexOf(row) >= 0) { out.ownerKept++; continue; }
    row[ux.income] = 0;
    if (iLastU >= 0) row[iLastU] = ctx.now;
    var text = 'The unemployment benefit ran out.';
    if (typeof appendCareerLifeLine_ === 'function' && iLife >= 0) appendCareerLifeLine_(ctx, row, iLife, cycle, 'Benefit-Ended', text);
    if (typeof queueAppendIntent_ === 'function') {
      var stamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);
      queueAppendIntent_(ctx, 'LifeHistory_Log', [stamp, iPop >= 0 ? row[iPop] : '',
        ((iFirst >= 0 ? row[iFirst] : '') + ' ' + (iLast >= 0 ? row[iLast] : '')).trim(), 'Benefit-Ended', text,
        iHood >= 0 ? (row[iHood] || '') : '', cycle]);
    }
    out.ended++;
    ctx.ledger.dirty = true;
  }
  return out;
}

function calculateIncomeFromBand_(incomeBand, tier, rng) {
  if (typeof rng !== 'function') throw new Error('generationalWealthEngine.calculateIncomeFromBand_: rng parameter required (Phase 40.3 Path 1)');
  var baseIncome = INCOME_BY_BAND[incomeBand] || INCOME_BY_BAND['low'];

  // Tier modifiers (higher tier = higher income within band)
  var tierMod = 1.0;
  if (tier === 1) tierMod = 1.3;  // Elite tier
  else if (tier === 2) tierMod = 1.15;
  else if (tier === 3) tierMod = 1.0;
  else if (tier === 4) tierMod = 0.9;
  else tierMod = 0.8;

  // Add randomness (+/- 10%)
  var variance = 0.9 + (rng() * 0.2);

  return Math.round(baseIncome * tierMod * variance);
}


// ════════════════════════════════════════════════════════════════════════════
// WEALTH CALCULATION
// ════════════════════════════════════════════════════════════════════════════

function calculateCitizenWealth_(ctx) {
  // Phase 42 §5.6: read/mutate ctx.ledger.rows; Phase 10 commits.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { updated: 0 };

  var idx = function(n) { return header.indexOf(n); };
  var iWealth = idx('WealthLevel');
  var iIncome = idx('Income');
  var iInheritance = idx('InheritanceReceived');
  var iNetWorth = idx('NetWorth');
  var iStatus = idx('Status');
  var iSavings = idx('SavingsRate');
  var iDebt = idx('DebtLevel');

  if (iWealth < 0 || iIncome < 0) return { updated: 0 };

  var updated = 0;

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    if (status === 'deceased') continue;

    var income = Number(row[iIncome]) || 0;
    var inheritance = iInheritance >= 0 ? (Number(row[iInheritance]) || 0) : 0;
    var netWorth = iNetWorth >= 0 ? (Number(row[iNetWorth]) || 0) : 0;
    var debt = iDebt >= 0 ? (Number(row[iDebt]) || 0) : 0;

    // Calculate wealth level (0-10)
    var wealthLevel = deriveWealthLevel_(income, inheritance, netWorth, debt);

    row[iWealth] = wealthLevel;

    // Update savings rate (preserve seeded values from applyEconomicProfiles.js)
    if (iSavings >= 0) {
      var currentSavings = Number(row[iSavings]) || 0;
      if (currentSavings <= 0) {
        // Only set if not already seeded with a role-based savings rate
        row[iSavings] = SAVINGS_RATE_BY_WEALTH[wealthLevel] || 0.05;
      }
    }

    updated++;
  }

  if (updated > 0) {
    ctx.ledger.dirty = true;
  }

  return { updated: updated };
}

function deriveWealthLevel_(income, inheritance, netWorth, debt) {
  // v15 (S363, Mike-direct): WealthLevel measures WEALTH — pure NetWorth
  // bands on GodWorld's own scale. The v14.2 income proxy ("recalibrated
  // for 2041 Oakland") put $67K and $10B citizens in the same tier and
  // left rungs 1/3/8 unreachable. Income class, where an engine wants it,
  // bands the Income column at read time. Inheritance and debt are already
  // reflected in NetWorth — no modifiers. Signature kept for callers;
  // income/inheritance/debt intentionally unused.
  // Plan: docs/plans/2026-08-09-wealthlevel-networth-bands.md
  // engine.135 D1 (S398, builder pushback 2026-08-29): the top extended
  // 10 → 12 — Varek at $10B and a $50M citizen are not the same level.
  // engine.154 (S413): the one band table — floors by level, walked here and
  // inverted by netWorthForBand_ (the spouse mint prices INTO a band).
  var nw = Number(netWorth) || 0;
  for (var b = WEALTH_BAND_FLOORS.length - 1; b >= 1; b--) {
    if (nw >= WEALTH_BAND_FLOORS[b]) return b;
  }
  return 0;                        // < $1K
}
// Level floors: 0 <$1K, 1 $1K, 2 $10K, 3 $25K, 4 $50K, 5 $100K, 6 $250K, 7 $500K,
// 8 $1M, 9 $5M, 10 $50M, 11 $250M, 12 $1B (v15 bands + the engine.135 D1 top).
var WEALTH_BAND_FLOORS = [0, 1000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 5000000, 50000000, 250000000, 1000000000];
// engine.154: a net worth INSIDE a band — log-uniform between the band's floor
// and the next floor (band 12: floor × 1–3); unit ∈ [0,1) is the caller's seed.
function netWorthForBand_(band, unit) {
  var b = Math.max(0, Math.min(WEALTH_BAND_FLOORS.length - 1, Math.round(Number(band)) || 0));
  var u = Math.max(0, Math.min(0.999999, Number(unit) || 0));
  var lo = Math.max(500, WEALTH_BAND_FLOORS[b]);
  var hi = b + 1 < WEALTH_BAND_FLOORS.length ? WEALTH_BAND_FLOORS[b + 1] : WEALTH_BAND_FLOORS[b] * 3;
  var v = Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * u);
  var step = b === 0 ? 100 : 1000;
  var out = Math.round(v / step) * step;
  if (b + 1 < WEALTH_BAND_FLOORS.length && out >= hi) out = hi - step; // rounding never crosses the next floor
  return Math.max(WEALTH_BAND_FLOORS[b], out);
}


// ════════════════════════════════════════════════════════════════════════════
// INHERITANCE PROCESSING
// ════════════════════════════════════════════════════════════════════════════

function processInheritance_(ctx, cycle) {
  // Check for recent deaths in ctx.summary.generationalEvents
  var events = (ctx.summary && ctx.summary.generationalEvents) || [];
  var deathEvents = events.filter(function(e) {
    return e.tag === 'Death' || e.newStatus === 'deceased';
  });

  if (deathEvents.length === 0) return { processed: 0 };

  var processed = 0;
  // engine.65: heritage estates keep more — a Prominent+ line has the lawyers
  // and the structures; 90% passes instead of 80%. Lazy read (deaths are rare;
  // runs before updateHeritage_ this cycle, so the map is last-cycle state —
  // durable tier, not per-cycle signal, so that is correct).
  var heritageEstateTiers = null;

  for (var i = 0; i < deathEvents.length; i++) {
    var deathEvent = deathEvents[i];
    var deceasedId = deathEvent.popId;
    if (!deceasedId) continue;

    // Get deceased's wealth (read from ctx.ledger — sees in-cycle mutations)
    var deceasedWealth = getCitizenWealth_(ctx, deceasedId);
    if (deceasedWealth.netWorth <= 0) continue;

    // engine.56 (S316): estate resolves HOUSEHOLD-FIRST. Before this, heirs
    // were children-only (ParentIds — near-empty column, 3 citizens) and any
    // estate without children silently vanished: spouses inherited nothing.
    // Now: household survivors and outside children split 50/50; either group
    // alone takes all. Children living with the deceased ARE household
    // survivors (counted once). Only a citizen who dies with neither leaves
    // an unresolved estate (unchanged skip — rare, and a story in itself).
    var children = findHeirs_(ctx, deceasedId);
    var householdSurvivors = findHouseholdSurvivors_(ctx, deceasedId);
    var childrenOutside = [];
    for (var ch = 0; ch < children.length; ch++) {
      if (householdSurvivors.indexOf(children[ch]) < 0) childrenOutside.push(children[ch]);
    }
    if (householdSurvivors.length === 0 && childrenOutside.length === 0) continue;

    // Calculate inheritance (80% of net worth, 20% "lost" to taxes/fees).
    // engine.65: Prominent+ heritage lines pass 90% — the estate is structured.
    if (heritageEstateTiers === null) heritageEstateTiers = heritageTierByPop_(ctx.ss);
    var passRate = 0.8;
    var estateTier = heritageEstateTiers[deceasedId];
    if (estateTier && heritageRank_(estateTier) >= 2) passRate = 0.9;
    var totalInheritance = Math.round(deceasedWealth.netWorth * passRate);
    var heirCount = householdSurvivors.length + childrenOutside.length;

    if (householdSurvivors.length && childrenOutside.length) {
      distributeInheritance_(ctx, householdSurvivors,
        Math.round(totalInheritance * 0.5 / householdSurvivors.length), deceasedId, cycle);
      distributeInheritance_(ctx, childrenOutside,
        Math.round(totalInheritance * 0.5 / childrenOutside.length), deceasedId, cycle);
    } else if (householdSurvivors.length) {
      distributeInheritance_(ctx, householdSurvivors,
        Math.round(totalInheritance / householdSurvivors.length), deceasedId, cycle);
    } else {
      distributeInheritance_(ctx, childrenOutside,
        Math.round(totalInheritance / childrenOutside.length), deceasedId, cycle);
    }

    // Generate story hook if significant
    if (totalInheritance > 50000) {
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      ctx.summary.storyHooks.push({
        hookType: 'GENERATIONAL_WEALTH_TRANSFER',
        domain: 'COMMUNITY',
        severity: totalInheritance > 200000 ? 7 : 5,
        description: 'Inheritance of $' + totalInheritance.toLocaleString() + ' distributed to ' + heirCount + ' heirs',
        cycleGenerated: cycle,
        deceasedId: deceasedId,
        totalAmount: totalInheritance
      });
    }

    processed++;
  }

  return { processed: processed };
}

function getCitizenWealth_(ctx, popId) {
  // Phase 42 §5.6: read from ctx.ledger so this sees inheritance distributions
  // and other in-cycle mutations applied earlier in this same engine run.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return { netWorth: 0, wealthLevel: 0 };

  var idx = function(n) { return header.indexOf(n); };
  var iPOPID = idx('POPID');
  var iNetWorth = idx('NetWorth');
  var iWealth = idx('WealthLevel');

  for (var r = 0; r < rows.length; r++) {
    if (rows[r][iPOPID] === popId) {
      return {
        netWorth: Number(rows[r][iNetWorth]) || 0,
        wealthLevel: Number(rows[r][iWealth]) || 0
      };
    }
  }

  // engine.90 Commit 6: a POPID that already left the ledger keeps its last
  // fortune on Citizen_Archive — the snapshot is the durable NetWorth source.
  var arc = (typeof citizenArchiveLatestByPop_ === 'function') ? citizenArchiveLatestByPop_(ctx, header)[String(popId || '').toUpperCase()] : null;
  if (arc) return { netWorth: Number(arc.row[iNetWorth]) || 0, wealthLevel: Number(arc.row[iWealth]) || 0, archived: true };
  return { netWorth: 0, wealthLevel: 0 };
}

function findHeirs_(ctx, deceasedId) {
  // Phase 42 §5.6: read from ctx.ledger.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return [];

  var idx = function(n) { return header.indexOf(n); };
  var iPOPID = idx('POPID');
  var iParentIds = idx('ParentIds');
  var iStatus = idx('Status');

  var heirs = [];

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    if (status === 'deceased') continue;

    var parentIds = row[iParentIds] ? row[iParentIds].toString() : '[]';
    try {
      var parents = JSON.parse(parentIds);
      if (Array.isArray(parents) && parents.indexOf(deceasedId) >= 0) {
        heirs.push(row[iPOPID]);
      }
    } catch (e) {
      // Invalid JSON, skip
    }
  }

  return heirs;
}

function findHouseholdSurvivors_(ctx, deceasedId) {
  // engine.56 (S316): living citizens sharing the deceased's HouseholdId.
  // Reads ctx.ledger (Phase 42 §5.6) — sees same-cycle household repairs
  // from Phase5-HouseholdFormation's reconcile pass.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return [];

  var idx = function(n) { return header.indexOf(n); };
  var iPOPID = idx('POPID');
  var iStatus = idx('Status');
  var iHH = idx('HouseholdId');
  if (iHH < 0) return [];

  var deceasedHH = '';
  for (var d = 0; d < rows.length; d++) {
    if (rows[d][iPOPID] === deceasedId) { deceasedHH = rows[d][iHH] || ''; break; }
  }
  if (!deceasedHH && typeof citizenArchiveLatestByPop_ === 'function') {
    // engine.90 Commit 6: the deceased's row may already sit on Citizen_Archive — the
    // survivors are still on the ledger, keyed by the HouseholdId the snapshot carries.
    var arcD = citizenArchiveLatestByPop_(ctx, header)[String(deceasedId || '').toUpperCase()];
    if (arcD) deceasedHH = arcD.row[iHH] || '';
  }
  if (!deceasedHH) return [];

  var survivors = [];
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (row[iPOPID] === deceasedId) continue;
    if ((row[iStatus] || 'active').toString().toLowerCase() === 'deceased') continue;
    if (row[iHH] === deceasedHH) survivors.push(row[iPOPID]);
  }
  survivors.sort();
  return survivors;
}

function distributeInheritance_(ctx, heirs, amountPerHeir, deceasedId, cycle) {
  // Phase 42 §5.6: mutate ctx.ledger.rows; flip dirty; Phase 10 commits.
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;

  var idx = function(n) { return header.indexOf(n); };
  var iPOPID = idx('POPID');
  var iInheritance = idx('InheritanceReceived');
  var iNetWorth = idx('NetWorth');

  var mutated = false;
  for (var r = 0; r < rows.length; r++) {
    var popId = rows[r][iPOPID];
    if (heirs.indexOf(popId) >= 0) {
      if (iInheritance >= 0) {
        rows[r][iInheritance] = (Number(rows[r][iInheritance]) || 0) + amountPerHeir;
        mutated = true;
      }
      if (iNetWorth >= 0) {
        rows[r][iNetWorth] = (Number(rows[r][iNetWorth]) || 0) + amountPerHeir;
        mutated = true;
      }
    }
  }

  if (mutated) ctx.ledger.dirty = true;

  // Also record in Family_Relationships (own-tracking sheet — stays direct).
  recordInheritanceInFamily_(ctx, heirs, amountPerHeir, deceasedId, cycle);
}

function recordInheritanceInFamily_(ctx, heirs, amount, deceasedId, cycle) {
  // Family_Relationships is an own-tracking sheet (engine.md exempt) — direct
  // read+write. engine.121 (2026-08-19): rewritten against the sheet's REAL
  // schema (HouseholdId | Husband | Wife | RelationshipType | SinceCycle |
  // Status | Child1-5, cells "POP-00001 Vinnie Keane") — the old Citizen1/
  // Citizen2 pairwise matcher targeted a schema that never existed on live
  // (S328 G-EC14-17) and skipped every inheritance. Stamps the inheritance
  // event onto every family row containing the deceased; writes only the
  // stamped rows, never the whole registry.
  var ss = ctx.ss;
  var sheet = ss.getSheetByName('Family_Relationships');
  if (!sheet) return;

  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return;

  var header = values[0];
  var idx = function(n) { return header.indexOf(n); };

  var iCycle = idx('InheritanceCycle');
  var iFrom = idx('InheritanceFrom');
  var iNote = idx('InheritanceNote');
  if (iCycle < 0 || iFrom < 0 || iNote < 0) {
    Logger.log('recordInheritanceInFamily_: registry lacks InheritanceCycle/From/Note columns — skipping (engine.121 schema not applied)');
    return;
  }

  var memberCols = ['Husband', 'Wife', 'Child1', 'Child2', 'Child3', 'Child4', 'Child5']
    .map(idx).filter(function(i) { return i >= 0; });
  var note = heirs.length + ' heir(s) [' + heirs.join(', ') + '] inherited $' + Math.round(amount) + ' each';
  var stamped = 0;

  for (var r = 1; r < values.length; r++) {
    var hasDeceased = memberCols.some(function(c) {
      return String(values[r][c] || '').indexOf(deceasedId) === 0;
    });
    if (!hasDeceased) continue;
    values[r][iCycle] = cycle;
    values[r][iFrom] = deceasedId;
    values[r][iNote] = note;
    sheet.getRange(r + 1, iCycle + 1).setValue(cycle);
    sheet.getRange(r + 1, iFrom + 1).setValue(deceasedId);
    sheet.getRange(r + 1, iNote + 1).setValue(note);
    stamped++;
  }

  if (stamped) {
    Logger.log('recordInheritanceInFamily_: stamped ' + stamped + ' family row(s) — ' + deceasedId + ' → ' + note);
  } else {
    Logger.log('recordInheritanceInFamily_: no family row contains ' + deceasedId + ' — inheritance recorded in ledger only');
  }
}


// ════════════════════════════════════════════════════════════════════════════
// HOUSEHOLD WEALTH AGGREGATION
// ════════════════════════════════════════════════════════════════════════════

function updateHouseholdWealth_(ctx) {
  // Phase 42 §5.6: SL read sources from ctx.ledger so it sees the Income +
  // WealthLevel mutations calculateCitizenIncomes_/Wealth_ just made earlier
  // in this same engine run. Household_Ledger read+write stays direct
  // (own-tracking sheet, exempt per engine.md).
  var ss = ctx.ss;
  var householdSheet = ss.getSheetByName('Household_Ledger');
  if (!householdSheet) return { updated: 0 };

  var householdValues = householdSheet.getDataRange().getValues();
  if (householdValues.length < 2) return { updated: 0 };

  var hHeader = householdValues[0];
  var hRows = householdValues.slice(1);

  var cHeader = ctx.ledger.headers;
  var citizenRows = ctx.ledger.rows;
  if (!citizenRows.length) return { updated: 0 };

  var hidx = function(n) { return hHeader.indexOf(n); };
  var cidx = function(n) { return cHeader.indexOf(n); };

  var iHouseholdId = hidx('HouseholdId');
  var iHouseholdWealth = hidx('HouseholdWealth');
  var iHouseholdIncome = hidx('HouseholdIncome');

  var iCitizenHousehold = cidx('HouseholdId');
  var iIncome = cidx('Income');
  var iWealth = cidx('WealthLevel');

  if (iHouseholdId < 0 || iHouseholdWealth < 0) return { updated: 0 };

  var updated = 0;

  for (var r = 0; r < hRows.length; r++) {
    var household = hRows[r];
    var householdId = household[iHouseholdId];
    if (!householdId) continue;

    // Find all members (iterates ctx.ledger.rows — sees in-memory mutations)
    var totalIncome = 0;
    var totalWealth = 0;
    var memberCount = 0;

    for (var c = 0; c < citizenRows.length; c++) {
      var citizen = citizenRows[c];
      if (citizen[iCitizenHousehold] === householdId) {
        totalIncome += Number(citizen[iIncome]) || 0;
        totalWealth += Number(citizen[iWealth]) || 0;
        memberCount++;
      }
    }

    if (memberCount > 0) {
      // Update household income (real calculation now!)
      if (iHouseholdIncome >= 0) {
        household[iHouseholdIncome] = totalIncome;
      }

      // Update household wealth (average)
      household[iHouseholdWealth] = Math.round(totalWealth / memberCount);

      // engine.60 (S320): SavingsBalance write RETIRED — zero readers ever,
      // and it name-collided with HouseholdSavings (householdFormationEngine,
      // which HAS a reader: the rent-crisis buffer). One concept, one column.

      updated++;
    }
  }

  if (updated > 0) {
    householdSheet.getRange(2, 1, hRows.length, hRows[0].length).setValues(hRows);
  }

  return { updated: updated };
}


// ════════════════════════════════════════════════════════════════════════════
// WEALTH MOBILITY TRACKING — REAL as of engine.61 T5 (S321).
// Placeholder since v1.0; the call site at Step 5 waited years for a body.
// Diffs the WealthLevel captured before Step 2's recompute against the new
// value: a move of 2+ rungs in one cycle is a life moment, not noise.
// ════════════════════════════════════════════════════════════════════════════

function captureWealthLevels_(ctx) {
  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var iPop = header.indexOf('POPID'), iWL = header.indexOf('WealthLevel');
  var map = {};
  if (iPop < 0 || iWL < 0) return map;
  for (var r = 0; r < rows.length; r++) {
    if (rows[r] && rows[r][iPop]) map[String(rows[r][iPop]).trim()] = Number(rows[r][iWL]) || 0;
  }
  return map;
}

function trackWealthMobility_(ctx, cycle, prevLevels) {
  var results = { events: 0, up: 0, down: 0 };
  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iWL = idx('WealthLevel'), iStatus = idx('Status'),
      iBirth = idx('BirthYear'), iLife = idx('LifeHistory');
  if (iPop < 0 || iWL < 0 || iLife < 0 || !prevLevels) return results;

  var simYear = simYearOf_(ctx, cycle);
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    var wmSt390 = (String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase();
    if (wmSt390 !== 'active' && wmSt390 !== 'unemployed') continue; // engine.390: a fall after a job loss is mobility too
    var by = iBirth >= 0 ? (Number(row[iBirth]) || 0) : 0;
    if (by > 0 && (simYear - by) < 18) continue; // minors: no mobility arc yet
    var prev = prevLevels[String(row[iPop]).trim()];
    // prev >= 2 gate: a first WealthLevel (settlement kids, fresh promotions
    // from GC) is an entry, not mobility — the arc needs a standing to move from.
    if (typeof prev !== 'number' || prev < 2) continue;
    var now = Number(row[iWL]) || 0;
    var delta = now - prev;
    if (delta < 2 && delta > -2) continue;

    results.events++;
    if (delta > 0) results.up++; else results.down++;
    var life = String(row[iLife] || '');
    // engine.60 display bound holds: one [Money] line per citizen per cycle.
    if (life.indexOf(stamp + ' — [Money') >= 0) continue;   // engine.350: a graded money line ([Money-Composure-Down-S] ...) counts
    var line = delta > 0 ?
      '[Money] moved up in the world — the ledger says so' :
      '[Money] the ground gave a little — ' + Math.abs(delta) + ' rungs down in one season';
    row[iLife] = (life ? life + '\n' : '') + stamp + ' — ' + line;
    ctx.summary.storyHooks = ctx.summary.storyHooks || [];
    ctx.summary.storyHooks.push({
      hookType: 'WEALTH_MOBILITY',
      severity: 4, priority: 3,
      description: ((row[idx('First')] || '') + ' ' + (row[idx('Last')] || '')).trim() +
        ' — ' + line.replace(/^\[Money[^\]]*\] /, '') + ' (' + prev + '→' + now + ')',
      cycleGenerated: cycle, neighborhood: row[idx('Neighborhood')] || '',
      domain: 'COMMUNITY', text: line.replace(/^\[Money[^\]]*\] /, '')
    });
  }

  if (results.events > 0) ctx.ledger.dirty = true;
  if (ENGINE61_DIAG) ENGINE61_DIAG.mobility = { events: results.events, up: results.up, down: results.down };
  Logger.log('trackWealthMobility_ engine.61 T5: ' + results.events +
    ' moves (' + results.up + ' up / ' + results.down + ' down)');
  return results;
}


// ════════════════════════════════════════════════════════════════════════════
// HOME OWNERSHIP
// ════════════════════════════════════════════════════════════════════════════

// ════════════════════════════════════════════════════════════════════════════
// engine.65 T2 (S323) — HOME PURCHASE, REAL AT LAST
// A renting household whose lived savings can carry a house buys one — by
// physics and dice, never by quota. Price grows from the household's own rent
// (rent reflects the neighborhood, so hood pricing rides in automatically):
//   price = MonthlyRent x 12 x PRICE_TO_RENT
//   eligible when combined living-member NetWorth >= 35% of price
//   (20% down + reserves), then a genuine roll decides the week they act.
// On purchase: down payment leaves member NetWorth proportionally, the
// household flips rented -> owned, MonthlyRent becomes the mortgage payment
// (burden physics keep working — a mortgage can still crush a bad year), and
// every living member lives the [Home] line. Line members report the purchase
// to heritage via S.homesPurchasedByLine (Step 7 accrues it into HomesOwned).
// Household_Ledger writes are direct — own-tracking sheet, Phase 5 class.
// ════════════════════════════════════════════════════════════════════════════
var HOME_PRICE_TO_RENT = 22;      // annual-rent multiple -> price
var HOME_ELIGIBLE_NW = 0.35;      // of price: 20% down + reserves
var HOME_DOWN = 0.20;             // of price paid at closing
var HOME_MORTGAGE_MONTHLY = 0.8 * 0.07 / 12; // financed share x rate / 12
// engine.158 (S414, builder 2026-09-03: "heritage isn't meant to be easy to
// obtain, nor is having a house … net worth determines where you can live;
// your income determines how you live in that hood — each hood should have a
// minimum income to buy a house where your net worth says you live"). Live at
// C105 the old rule cleared 236 of 319 renting households (74 %) because the
// price rode a 2026 rent table. Three causes now sit in front of the dice:
//   1. the house is priced by the hood's market — Neighborhood_Map MedianRent
//      (S.neighborhoodState), never below the household's own lease;
//   2. the household's combined NetWorth band clears the hood's WealthMin
//      (net worth says where you live — the same admission band moves use);
//   3. the mortgage fits inside HOME_CARRY_MAX of HouseholdIncome (income says
//      how you live there — each hood's minimum income to buy falls out of its
//      own rent: Rockridge ≈ $156K, Lake Merritt ≈ $145K, Uptown ≈ $94K).
// Then a 1 %/cycle roll × the rung — a house is years of saving and a year of
// looking, not a quarter. No cap, no quota: three couples qualify, three buy.
var HOME_BUY_P = 0.01;            // per-cycle roll for a qualified household
var HOME_CARRY_MAX = 0.30;        // mortgage ≤ this share of HouseholdIncome
// engine.151 (S413): the qualified household's best rung multiplies the roll —
// 1.0 / 1.15 / 1.3 / 1.5 % for Tier 4 / 3 / 2 / 1. Qualification is untouched.
function homeBuyChance_(bestTier) {
  var pay = (typeof tierPayFactor_ === 'function') ? tierPayFactor_(bestTier) : 1;
  return Math.min(0.5, HOME_BUY_P * pay);
}
// engine.158: the hood's market rent, never below the household's own lease.
// engine.160: the market rent is the one hood rent rule (hoodRentFromIncome_ via
// S.neighborhoodState.medianRent). A household on geography the ledger does not
// price (no row → no rule) keeps its own lease as the market: that is the
// household's own number, not a table, and the purchase stays rare.
function homeMarketRent_(ctx, hood, ownRent) {
  var st = ctx && ctx.summary && ctx.summary.neighborhoodState ? ctx.summary.neighborhoodState[hood] : null;
  var med = st ? (Number(st.medianRent) || 0) : 0;
  return Math.max(med, Number(ownRent) || 0);
}
// engine.158: net worth says where you live — the household's combined band
// must clear the hood's WealthMin (floor only: buying is not moving, and a
// household above the band buys the modest house where it already rents).
// No band on the hood → open.
function homeHoodFloorAdmits_(ctx, hood, combinedNW) {
  var st = ctx && ctx.summary && ctx.summary.neighborhoodState ? ctx.summary.neighborhoodState[hood] : null;
  var lo = st ? (Number(st.wealthMin) || 0) : 0;
  if (lo <= 0) return true;
  return deriveWealthLevel_(0, 0, Number(combinedNW) || 0, 0) >= lo;
}
// engine.158: income says how you live there — a household with no income on
// the column carries no loan.
// engine.271 (builder 2026-09-29): the yearly property tax is part of what the
// house costs to carry, so an expensive hood is harder to enter.
function homeCarries_(mortgageMonthly, householdIncome, annualTax) {
  var inc = Number(householdIncome) || 0;
  if (inc <= 0) return false;
  return (Number(mortgageMonthly) || 0) * 12 + (Number(annualTax) || 0) <= HOME_CARRY_MAX * inc;
}
// The yearly property tax on a house of this price; 0 when the dial is not there
// to read (a harness without it) — the carry test then reads as it did.
function homeAnnualTax_(ctx, price) {
  var rate = ctx && ctx.config ? Number(ctx.config.propertyTaxRate) : NaN;
  return isFinite(rate) && rate > 0 ? Math.round((Number(price) || 0) * rate) : 0;
}

// ════════════════════════════════════════════════════════════════════════════
// engine.271 — TAX DAY (builder rulings 2026-09-29, 2026-10-02)
// On the Cycle whose year position is taxDayCyclePosition every active owned
// household pays propertyTaxRate x the hood's home value (the purchase engine's
// own price), split among its adults by net-worth share as the down payment was;
// an adult who cannot cover a share goes to zero and up one debt level. The
// tracked collections scale to the city hood by hood (cityHoodMultipliers_, thin
// hoods pooled) into one PROPERTY-TAX row. The business tax is not collected
// here (engine.386): the business step takes it out of each firm's revenue and
// posts its own BUSINESS-TAX row. Nothing is charged unless the treasury and the hood
// table are both there to receive it, and never twice inside half a year.
// No rng.
// ════════════════════════════════════════════════════════════════════════════
// ═════════════════════════════════════════════════════════════════════
// engine.396 Task 2b — THE SCHOOL QUARTER, PRIVATE SIDE (builder 2026-12-10: "private is a citizen expense";
// the line "Each hood's own", "Always its own"; 2026-12-11 "Quarterly now", SchoolPath header "Yes, add it").
//   the line   a household's NetWorth = its adult members' NetWorth summed (the tax-day `combined`). A hood's
//              line = the median of that over every Active household in the hood with an adult. STRICTLY over
//              → private; at or under → public. A lone household is its own line → public.
//   the order  every family's path is decided against ONE reading of the lines before any bill is charged —
//              row order cannot move a line (schoolPathPlan_, pure).
//   the bill   children aged 5–17 on the ledger under the household (sports-layer rows are not pupils) x
//              privateSchoolYearlyCost / 4 x the hood's rent ratio, split across the adults by net-worth share
//              through cityChargeNetWorth_ (a family that cannot cover it borrows by the shock rule), minors
//              skipped, WealthLevel re-derived; every adult of the family carries one LifeHistory line naming what the
//              family paid ("Every adult, whole bill"). The money leaves the household; no treasury row.
//   the mark   Household_Ledger SchoolPath `private` / blank and SchoolPathCycle (the Cycle the path was last
//              decided) — direct own-tab writes, cells that changed only. The newest SchoolPathCycle is the
//              once-a-quarter guard (inside half a quarter of it nobody is decided or billed again).
// privateSchoolYearlyCost 0 = nothing is decided, written or billed. The path does not set the child's school score
// ("Private doesn't mean a 10"): the stamp reads the hood for every child. One rng draw per billed family (the line's urn).
// ═════════════════════════════════════════════════════════════════════
var SCHOOL_PATH_COLUMNS_ = ['SchoolPath', 'SchoolPathCycle'];
function ensureSchoolPathColumn_(sheet, header) {
  var missing = [];
  for (var i = 0; i < SCHOOL_PATH_COLUMNS_.length; i++) if (header.indexOf(SCHOOL_PATH_COLUMNS_[i]) === -1) missing.push(SCHOOL_PATH_COLUMNS_[i]);
  if (!missing.length) return false;
  var lastCol = sheet.getLastColumn();
  var short = (lastCol + missing.length) - sheet.getMaxColumns();
  if (short > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), short);
  sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  Logger.log('generationalWealthEngine: engine.396 appended to Household_Ledger — ' + missing.join(', '));
  return true;
}
// Pure. households: [{ id, hood, nw (adults' NetWorth summed), adults (count), kids (children 5–17) }], every
// Active household. Returns { lines: {hood: median}, paths: {id: 'private'|'public'} } — paths only for
// households with a child 5–17 and an adult-bearing hood line.
function schoolPathPlan_(households) {
  var byHood = {};
  for (var i = 0; i < households.length; i++) {
    var h = households[i];
    if (!(h.adults > 0) || !h.hood) continue;
    (byHood[h.hood] = byHood[h.hood] || []).push(h.nw);
  }
  var lines = {};
  for (var hood in byHood) {
    if (!byHood.hasOwnProperty(hood)) continue;
    var a = byHood[hood].slice().sort(function(x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    lines[hood] = a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  var paths = {};
  for (var k = 0; k < households.length; k++) {
    var f = households[k];
    if (!(f.kids > 0)) continue;
    // no adult on the ledger, or a hood with no line: nothing to read the family against → public
    paths[f.id] = (f.adults > 0 && lines.hasOwnProperty(f.hood) && f.nw > lines[f.hood]) ? 'private' : 'public';
  }
  return { lines: lines, paths: paths };
}
// engine.396 — the private bill's line until the builder's words land on the ECL pool lifeEvent.school.private
// (grok drafts, agy checks, the builder approves word for word). Slots: {amount} (the family's whole bill),
// {place} (the hood's private place, else "a private school in <hood>"), {children}.
var PRIVATE_SCHOOL_BILL_TEXT_ = ['The family paid {amount} for the quarter at {place}, {children}.'];

// World_Config schoolPrivateBizIds: the Business_Ledger rows the builder classed as the private system ("Classify, plus the
// college"; the paid places "Private system", 2026-12-11). Comma-separated BIZ ids; a missing or blank cell throws (ADR-0015).
function schoolPrivatePlaceIds_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.schoolPrivateBizIds : null;
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('engine.396: World_Config schoolPrivateBizIds missing or blank — ensureEngine396Config_ did not run (ADR-0015)');
  return raw.split(',').map(function(x) { return x.trim().toUpperCase(); }).filter(function(x) { return x; });
}
// hood -> the Name of its private place: the listed rows by Business_Ledger Neighborhood; with two in one hood, the lower
// BIZ id (deterministic). Read once a school quarter, only when a family is billed. No sheet or no row = no name.
function schoolPrivatePlaceByHood_(ss, ids) {
  var out = {}, by = {};
  var sheet = ss ? ss.getSheetByName('Business_Ledger') : null;
  if (!sheet) return out;
  var v = sheet.getDataRange().getValues(), h = v[0] || [];
  var iId = h.indexOf('BIZ_ID'), iName = h.indexOf('Name'), iHood = h.indexOf('Neighborhood');
  if (iId < 0 || iName < 0 || iHood < 0) return out;
  var want = {}; for (var k = 0; k < ids.length; k++) want[ids[k]] = true;
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][iId] || '').trim().toUpperCase(), hood = String(v[r][iHood] || '').trim(), name = String(v[r][iName] || '').trim();
    if (!want[id] || !hood || !name) continue;
    if (!by[hood] || id < by[hood].id) by[hood] = { id: id, name: name };
  }
  for (var hd in by) if (by.hasOwnProperty(hd)) out[hd] = by[hd].name;
  return out;
}

function collectPrivateSchool_(ss, ctx, cycle) {
  var results = { quarter: false, families: 0, privateFamilies: 0, children: 0, payers: 0, collected: 0, borrowed: 0, pathChanges: 0, lines: 0 };
  var yearly = schoolMoneyDial_(ctx, 'privateSchoolYearlyCost', 0, 1000000);
  var quarterCycles = schoolMoneyDial_(ctx, 'schoolQuarterCycles', 0, 52, true);
  var offset = schoolMoneyDial_(ctx, 'schoolQuarterOffset', 0, 51, true);
  var privatePlaceIds = schoolPrivatePlaceIds_(ctx);
  if (!(yearly > 0)) return results;
  if (!schoolQuarterDue_(ctx, cycle, quarterCycles, offset, 0)) return results;
  var hhSheet = ss.getSheetByName('Household_Ledger');
  if (!hhSheet || !ctx.ledger) throw new Error('engine.396 school quarter: Household_Ledger or the ledger missing — nobody decided or billed');
  var hv = hhSheet.getDataRange().getValues();
  if (ensureSchoolPathColumn_(hhSheet, hv[0])) hv = hhSheet.getDataRange().getValues();
  var hh = hv[0];
  var hj = function(n) { return hh.indexOf(n); };
  var cId = hj('HouseholdId'), cMem = hj('Members'), cHood = hj('Neighborhood'), cStat = hj('Status'),
      cPath = hj('SchoolPath'), cPathCycle = hj('SchoolPathCycle');
  if (cId < 0 || cMem < 0 || cHood < 0 || cPath < 0 || cPathCycle < 0) throw new Error('engine.396 school quarter: Household_Ledger columns missing');
  var lastDecided = 0;
  for (var g = 1; g < hv.length; g++) lastDecided = Math.max(lastDecided, Number(hv[g][cPathCycle]) || 0);
  if (!schoolQuarterDue_(ctx, cycle, quarterCycles, offset, lastDecided)) return results;
  results.quarter = true;

  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iNW = idx('NetWorth'), iDebt = idx('DebtLevel'), iStatus = idx('Status'),
      iLife = idx('LifeHistory'), iBirth = idx('BirthYear'), iInc = idx('Income'), iHH = idx('HouseholdId'),
      iWealth = idx('WealthLevel'), iInher = idx('InheritanceReceived'), iClock = idx('ClockMode'), iEcon = idx('EconomicProfileKey');
  if (iPop < 0 || iNW < 0 || iBirth < 0 || iHH < 0) throw new Error('engine.396 school quarter: POPID / NetWorth / BirthYear / HouseholdId columns missing');
  var simYear = simYearOf_(ctx, cycle);
  var live = function(row) { var st = String(row[iStatus] || 'active').toLowerCase(); return !(st === 'deceased' || st === 'inactive' || st === 'traded'); };
  var rowByPop = {}, kidsByHH = {};
  for (var r0 = 0; r0 < rows.length; r0++) {
    var lr = rows[r0];
    if (!lr || !lr[iPop]) continue;
    rowByPop[String(lr[iPop]).trim()] = lr;
    var kby = Number(lr[iBirth]) || 0, kHH = String(lr[iHH] || '').trim();
    if (!kHH || !(kby > 1900) || !live(lr)) continue;
    var kAge = simYear - kby;
    if (kAge < 5 || kAge > 17) continue;
    // a minor under contract is a professional, not a pupil (the stamp's own skip)
    if ((iClock >= 0 && String(lr[iClock] || '').trim().toUpperCase() === 'GAME') || (iEcon >= 0 && String(lr[iEcon] || '').trim() === 'SPORTS_OVERRIDE')) continue;
    kidsByHH[kHH] = (kidsByHH[kHH] || 0) + 1;
  }

  // one reading of every Active household
  var households = [], byId = {};
  for (var q = 1; q < hv.length; q++) {
    if (cStat >= 0 && String(hv[q][cStat] || '').toLowerCase() !== 'active') continue;
    var id = String(hv[q][cId] || '').trim();
    if (!id) continue;
    var memIds = [];
    try { memIds = JSON.parse(String(hv[q][cMem] || '[]')); } catch (e) { memIds = []; }
    var adults = [], combined = 0;
    for (var m = 0; m < memIds.length; m++) {
      var mRow = rowByPop[String(memIds[m]).trim()];
      if (!mRow || !live(mRow)) continue;
      var by = Number(mRow[iBirth]) || 0;
      if (by > 1900 && (simYear - by) < 18) continue;
      var mNW = Number(String(mRow[iNW]).replace(/[$,\s]/g, ''));
      adults.push({ row: mRow, nw: isFinite(mNW) && mNW > 0 ? mNW : 0 });
      combined += isFinite(mNW) && mNW > 0 ? mNW : 0;
    }
    var rec = { id: id, hood: String(hv[q][cHood] || '').trim(), nw: combined, adults: adults.length, kids: kidsByHH[id] || 0, sheetRow: q + 1, adultRows: adults,
      wasPath: String(hv[q][cPath] || '').trim().toLowerCase(), wasCycle: hv[q][cPathCycle] };
    households.push(rec); byId[id] = rec;
  }
  var plan = schoolPathPlan_(households);
  var ratios = schoolRentRatios_(ctx);
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);

  // the marks, then the bills — both off the one plan, marks written first. The two columns go back as one column vector each
  // (the class of updateHouseholdIncomes_), only when a cell in them changed.
  var pathCol = [], cycleCol = [], pathDirty = false, cycleDirty = false;
  for (var pc = 1; pc < hv.length; pc++) { pathCol.push([hv[pc][cPath] === undefined ? '' : hv[pc][cPath]]); cycleCol.push([hv[pc][cPathCycle] === undefined ? '' : hv[pc][cPathCycle]]); }
  var toBill = [], privateIds = {};
  for (var w = 0; w < households.length; w++) {
    var f0 = households[w];
    var path = plan.paths[f0.id];
    if (path === 'private' && !(ratios[f0.hood] > 0)) {
      // no rent reading = no bill can be struck; a family nobody bills is not private (a child never reads
      // the private score unpaid)
      var noRent = new Error('engine.396 school quarter: ' + f0.id + ' is over the line in ' + f0.hood + ' — no rent reading for the hood, the family stays public this quarter');
      if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-PrivateSchool', noRent); else Logger.log(noRent.message);
      path = 'public';
    }
    if (path) results.families++;
    if (path && Number(f0.wasCycle) !== Number(cycle)) { cycleCol[f0.sheetRow - 2][0] = Number(cycle); cycleDirty = true; }
    if ((path === 'private') !== (f0.wasPath === 'private')) results.pathChanges++;
    if (path !== 'private') continue;
    privateIds[f0.id] = true;
    results.privateFamilies++;
    results.children += f0.kids;
    toBill.push(f0);
  }
  // every row of the tab: private only if decided private this quarter (a dissolved household's old mark clears)
  for (var pr = 1; pr < hv.length; pr++) {
    var want = privateIds[String(hv[pr][cId] || '').trim()] && (cStat < 0 || String(hv[pr][cStat] || '').toLowerCase() === 'active') ? 'private' : '';
    if (String(pathCol[pr - 1][0] === undefined ? '' : pathCol[pr - 1][0]) !== want) { pathCol[pr - 1][0] = want; pathDirty = true; }
  }
  // the marks land before any charge: a throw in the bills cannot leave a charged family unmarked
  if (pathDirty) hhSheet.getRange(2, cPath + 1, pathCol.length, 1).setValues(pathCol);
  if (cycleDirty) hhSheet.getRange(2, cPathCycle + 1, cycleCol.length, 1).setValues(cycleCol);
  // builder 2026-12-11: "Every adult, whole bill" — every adult of the family carries the line, and the line names what the
  // family paid, not the adult's share; "Name it if there is one" — the hood's private place (World_Config schoolPrivateBizIds).
  // The words come from the ECL pool lifeEvent.school.private ({amount} {place} {children}); one draw per family.
  var placeByHood = toBill.length ? schoolPrivatePlaceByHood_(ss, privatePlaceIds) : {};
  var rngS = toBill.length ? safeRand_(ctx) : null, schoolDraws = {};
  for (var b = 0; b < toBill.length; b++) {
    var f = toBill[b];
    var ratio = ratios[f.hood];
    var bill = Math.round(f.kids * yearly / 4 * ratio);
    if (!(bill > 0)) continue;
    var billed = 0, familyPaid = 0;
    for (var a = 0; a < f.adultRows.length; a++) {
      // the last adult takes the rounding, so the household pays exactly its bill
      var share = a === f.adultRows.length - 1 ? bill - billed
        : Math.round(bill * (f.nw > 0 ? f.adultRows[a].nw / f.nw : 1 / f.adultRows.length));
      billed += share;
      if (!(share > 0)) continue;
      var aRow = f.adultRows[a].row;
      var paid = cityChargeNetWorth_(aRow, iNW, iDebt, share);
      if (!paid) continue; // a NetWorth that cannot be read is never overwritten
      results.payers++;
      results.collected += paid.paid;
      familyPaid += paid.paid;
      if (paid.borrowed) { results.borrowed++; }
      if (iWealth >= 0) {
        aRow[iWealth] = deriveWealthLevel_(iInc >= 0 ? (Number(aRow[iInc]) || 0) : 0, iInher >= 0 ? (Number(aRow[iInher]) || 0) : 0,
          Number(aRow[iNW]) || 0, iDebt >= 0 ? (Number(aRow[iDebt]) || 0) : 0);
      }
    }
    if (!(familyPaid > 0) || iLife < 0) continue;
    var text = eclUrnPick_(rngS, ctx.summary, 'lifeEvent.school', 'private', '', schoolDraws, PRIVATE_SCHOOL_BILL_TEXT_, 'hardcoded.school.private', false)
      .replace(/\{amount\}/g, '$' + familyPaid)
      .replace(/\{place\}/g, placeByHood[f.hood] || ('a private school in ' + (f.hood || 'the neighborhood')))
      .replace(/\{children\}/g, f.kids + (f.kids === 1 ? ' child' : ' children'));
    for (var la = 0; la < f.adultRows.length; la++) {
      var lRow = f.adultRows[la].row;
      var life = String(lRow[iLife] || '');
      // no borrow tail (builder 2026-12-11: no real-world struggle lines) — the line says what the family paid
      lRow[iLife] = (life ? life + '\n' : '') + stamp + ' — [Family] ' + text;
      results.lines++;
    }
    ctx.ledger.dirty = true;
  }
  if (results.payers) ctx.ledger.dirty = true;
  S_privateSchoolPublish_(ctx, cycle, results, plan);
  Logger.log('collectPrivateSchool_ engine.396: C' + cycle + ' ' + results.families + ' families read, ' + results.privateFamilies + ' private (' + results.children + ' children), $' + results.collected + ' paid, ' + results.borrowed + ' borrowed');
  return results;
}
function S_privateSchoolPublish_(ctx, cycle, results, plan) {
  var S = ctx.summary || {};
  S.privateSchools = { cycle: Number(cycle), families: results.families, privateFamilies: results.privateFamilies, children: results.children,
    collected: results.collected, borrowed: results.borrowed, pathChanges: results.pathChanges, lines: plan.lines };
}

function collectPropertyTax_(ss, ctx, cycle) {
  var results = { taxDay: false, households: 0, payers: 0, collected: 0, borrowed: 0, cityTotal: 0, businessTax: 0 };
  var S = ctx.summary || {};
  var cfg = cityRevenueConfig_(ctx);
  // engine.386: position and gap are taxDayDue_ (applyInitiativeImplementationEffects.js), asked
  // here in the order this function always asked them — position, then the treasury, then the gap.
  if (!taxDayDue_(ctx, cycle, cfg, 0)) return results;
  var treasury = S.treasury;
  if (!treasury || !isFinite(Number(treasury.balance))) throw new Error('engine.271 tax day: no treasury this fire — nothing collected');
  var lastTax = Number(treasury.lastTaxCycle) || 0;
  if (!taxDayDue_(ctx, cycle, cfg, lastTax)) return results;
  var demand = S.careJusticeDemand;
  if (!demand || !demand.hoods) throw new Error('engine.271 tax day: S.careJusticeDemand missing — no hood scale, nothing collected');
  var hhSheet = ss.getSheetByName('Household_Ledger');
  if (!hhSheet || !ctx.ledger) throw new Error('engine.271 tax day: Household_Ledger or the ledger missing — nothing collected');
  results.taxDay = true;

  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iNW = idx('NetWorth'), iDebt = idx('DebtLevel'), iStatus = idx('Status'),
      iLife = idx('LifeHistory'), iBirth = idx('BirthYear'), iInc = idx('Income'),
      iWealth = idx('WealthLevel'), iInher = idx('InheritanceReceived');
  if (iPop < 0 || iNW < 0) throw new Error('engine.271 tax day: POPID/NetWorth columns missing');
  var simYear = simYearOf_(ctx, cycle);
  var rowByPop = {};
  for (var r0 = 0; r0 < rows.length; r0++) {
    if (rows[r0] && rows[r0][iPop]) rowByPop[String(rows[r0][iPop]).trim()] = rows[r0];
  }
  var hv = hhSheet.getDataRange().getValues();
  var hh = hv[0];
  var hj = function(n) { return hh.indexOf(n); };
  var cMem = hj('Members'), cHood = hj('Neighborhood'), cType = hj('HousingType'),
      cCost = hj('HousingCost'), cStat = hj('Status');
  if (cMem < 0 || cType < 0 || cHood < 0) throw new Error('engine.271 tax day: Household_Ledger columns missing');
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var byHood = {}, householdsByHood = {};

  for (var q = 1; q < hv.length; q++) {
    if (cStat >= 0 && String(hv[q][cStat] || '').toLowerCase() !== 'active') continue;
    if (String(hv[q][cType] || '').toLowerCase() !== 'owned') continue;
    var hood = String(hv[q][cHood] || '').trim();
    // the hood's market prices the house; off the map, the price it was bought at
    var value = Math.round(homeMarketRent_(ctx, hood, 0) * 12 * HOME_PRICE_TO_RENT);
    if (!(value > 0) && cCost >= 0) value = Number(hv[q][cCost]) || 0;
    var tax = Math.round(value * cfg.propertyTaxRate);
    if (!(tax > 0)) continue;

    var memIds = [];
    try { memIds = JSON.parse(String(hv[q][cMem] || '[]')); } catch (e) { memIds = []; }
    var adults = [], combined = 0;
    for (var m = 0; m < memIds.length; m++) {
      var mRow = rowByPop[String(memIds[m]).trim()];
      if (!mRow) continue;
      var st = String(mRow[iStatus] || 'active').toLowerCase();
      if (st === 'deceased' || st === 'inactive' || st === 'traded') continue;
      var by = iBirth >= 0 ? (Number(mRow[iBirth]) || 0) : 0;
      if (by > 1900 && (simYear - by) < 18) continue; // minors share the house, not the bill
      var mNW = Number(String(mRow[iNW]).replace(/[$,\s]/g, ''));
      adults.push({ row: mRow, nw: isFinite(mNW) && mNW > 0 ? mNW : 0 });
      combined += isFinite(mNW) && mNW > 0 ? mNW : 0;
    }
    if (!adults.length) continue;
    results.households++;
    householdsByHood[hood] = (householdsByHood[hood] || 0) + 1;

    var billed = 0;
    for (var a = 0; a < adults.length; a++) {
      // the last adult takes the rounding, so the household pays exactly its tax
      var share = a === adults.length - 1 ? tax - billed
        : Math.round(tax * (combined > 0 ? adults[a].nw / combined : 1 / adults.length));
      billed += share;
      if (!(share > 0)) continue;
      var paid = cityChargeNetWorth_(adults[a].row, iNW, iDebt, share);
      if (!paid) continue; // a NetWorth that cannot be read is never overwritten
      results.payers++;
      results.collected += paid.paid;
      if (paid.borrowed) results.borrowed++;
      byHood[hood] = (byHood[hood] || 0) + paid.paid;
      if (iWealth >= 0) {
        adults[a].row[iWealth] = deriveWealthLevel_(iInc >= 0 ? (Number(adults[a].row[iInc]) || 0) : 0,
          iInher >= 0 ? (Number(adults[a].row[iInher]) || 0) : 0,
          Number(adults[a].row[iNW]) || 0, iDebt >= 0 ? (Number(adults[a].row[iDebt]) || 0) : 0);
      }
      if (iLife >= 0) {
        var life = String(adults[a].row[iLife] || '');
        adults[a].row[iLife] = (life ? life + '\n' : '') + stamp + ' — [Home] paid $' + paid.paid +
          ' in property tax on the place in ' + (hood || 'the neighborhood') +
          (paid.borrowed ? ' — more than the savings could hold, borrowed to cover it' : '');
      }
    }
  }
  if (results.payers) ctx.ledger.dirty = true;

  var mult = cityHoodMultipliers_(demand, cfg.taxThinHoodFloor);
  for (var h in byHood) {
    if (byHood.hasOwnProperty(h)) results.cityTotal += byHood[h] * (mult[h] > 0 ? mult[h] : 1);
  }
  results.cityTotal = Math.round(results.cityTotal);
  // posted even at zero: the first tax day is on the tab whatever it collected, and the allocation ends there
  if (postTreasuryRevenue_(ctx, 'PROPERTY-TAX', results.cityTotal,
      results.households + ' tracked owner households paid ' + results.collected + '; scaled to the city hood by hood', true)) {
    treasury.lastTaxCycle = cycle;
  }

  // engine.386 (builder 2026-12-09: "Cut firm revenue"): the business tax is collected by the
  // business step — applyBusinessDynamics_ takes each firm's levy out of its Annual_Revenue and
  // posts the BUSINESS-TAX row itself (S.businessTax). This function no longer sums the ledger
  // or posts: it carries the number for the city's tax-day line. No S.businessTax (not a
  // business tax day, rate 0, or the business step failed) = no firm paid, nothing to say.
  results.businessTax = S.businessTax ? (Number(S.businessTax.total) || 0) : 0;
  // The desks hear about tax day through the hook deck: one hook for the city, one
  // per hood that paid (never one per household), and — the first time only — the
  // end of the weekly allocation. A ticket raises no hook: its line is on the row.
  var money = (typeof treasuryMoney_ === 'function') ? treasuryMoney_ : function (n) { return '$' + Math.round(n); };
  // The hook deck carries `text`, so the numbers ride there as well as in `description`.
  var hooks = S.storyHooks = S.storyHooks || [];
  var cityLine = 'Tax day — the city took in ' + money(results.cityTotal) + ' in property tax' +
    (results.businessTax > 0 ? ' and ' + money(results.businessTax) + ' in business tax' : '') + '; ' +
    results.households + ' tracked owner households paid ' + money(results.collected) +
    (results.borrowed ? ', ' + results.borrowed + ' had to borrow to pay' : '');
  hooks.push({
    hookType: 'TAX_DAY', severity: 5, priority: 4, description: cityLine,
    cycleGenerated: cycle, neighborhood: '', domain: 'CIVIC', text: cityLine
  });
  for (var th in byHood) {
    if (!byHood.hasOwnProperty(th)) continue;
    var hoodLine = 'Tax day in ' + (th || 'the city') + ' — ' + (householdsByHood[th] || 0) +
      ((householdsByHood[th] || 0) === 1 ? ' owner household' : ' owner households') + ' paid ' + money(byHood[th]) + ' in property tax';
    hooks.push({
      hookType: 'TAX_DAY', severity: 3, priority: 3, description: hoodLine,
      cycleGenerated: cycle, neighborhood: th, domain: 'CIVIC', text: hoodLine
    });
  }
  if (!(lastTax > 0) && treasury.lastTaxCycle === cycle) {
    hooks.push({
      hookType: 'ALLOCATION_ENDED', severity: 5, priority: 4,
      description: 'The weekly budget allocation ends with this first tax day — from here the treasury lives on what the city collects',
      cycleGenerated: cycle, neighborhood: '', domain: 'CIVIC',
      text: 'The city\'s weekly budget allocation ends; taxes and court money fund the treasury now'
    });
  }

  Logger.log('collectPropertyTax_ C' + cycle + ': ' + results.households + ' households, ' + results.payers +
    ' payers, collected ' + results.collected + ' (' + results.borrowed + ' borrowed), city ' + results.cityTotal +
    ', business ' + results.businessTax);
  return results;
}

// ════════════════════════════════════════════════════════════════════════════
// engine.286 Task 2 — THE HOME DIE (builder rulings 2026-10-11, plan §Task 2 design record).
// Once per household (R3: a household event is life; the head rolls for it). A pursuit event
// never grants or removes the house; it moves or fires the writer that does:
//   renting, qualified (the three money gates pass) — up M multiplies this Cycle's buying roll
//     (lifeEventHomeRollBoost), up L buys now (the roll is skipped, the gates still held),
//     down M/L zero this Cycle's roll (a renter has no house to lose: L reads as M).
//   owned, at risk (a member's default mark, or own payment + tax over lifeEventHomeCarryBar of
//     HouseholdIncome — builder: "over half" — unless the members' savings could clear what is
//     still owed on the house: builder "yes savings should count") — the forced sale is a standing risk, not a weekly
//     draw (builder 2026-10-11: "more like 1 every 20 cycles"): homeLossChance per at-risk household
//     per Cycle, rolled before and apart from the ladder, through the existing writers —
//     updateHouseholdLedgerMove_ first (rented in its own hood; the payout only if it wrote), then
//     sellHouseholdHome_ (quiet) and one HOME_SALE hook with the forced cause. The rate rides the
//     stretched count. At-risk owners draw no weekly line (codex F5: no owner premise or M writer).
//   S everywhere — the line + its fold only.
// Text: ECL lifeEvent.home.<up|down>[.M|.L] by the urn ({hood}); L lines are unterminated and
// the writer appends the money. One line per adult member; minors share the house, not the line.
// ════════════════════════════════════════════════════════════════════════════
var LIFE_EVENT_HOME_TEXT_ = {
  up: ['Saw a place for sale in {hood} that felt like it could be home.'],
  down: ['A house in {hood} they had been watching sold to someone else.'],   // builder 2026-12-14: the hardship words out
  'up.M': ['A broker in {hood} called with a listing that fits the budget.'],
  'down.M': ['The listing in {hood} went to another buyer at the last minute.'],
  'up.L': ['Closed on a place in {hood}'],
  'down.L': ['Sold the house in {hood} and rented on the same streets']
};

function homeLifeEventLines_(ctx, members, iLife, iBirth, cycle, tag, text) {
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var simY = simYearOf_(ctx, cycle), n = 0;
  for (var m = 0; m < members.length; m++) {
    if (iLife < 0) break;
    var by = iBirth >= 0 ? (Number(members[m][iBirth]) || 0) : 0;
    if (by > 1900 && simY && (simY - by) < 18) continue;
    var life = String(members[m][iLife] || '');
    members[m][iLife] = (life ? life + '\n' : '') + stamp + ' — [' + tag + '] ' + text;
    n++;
  }
  if (n) ctx.ledger.dirty = true;
  return n;
}

function trackHomeOwnership_(ss, ctx, cycle) {
  var results = { purchased: 0 };
  var hhSheet = ss.getSheetByName('Household_Ledger');
  if (!hhSheet || !ctx.ledger) return results;

  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iNW = idx('NetWorth'), iStatus = idx('Status'),
      iLife = idx('LifeHistory'), iLin = idx('LineageId'), iFirst = idx('First'),
      iLast = idx('Last'), iBirthH = idx('BirthYear'), iTierH = idx('Tier'), // engine.151
      iDSH = idx('DialState'); // engine.276: the default mark rides DialState
  if (iPop < 0 || iNW < 0) return results;
  var markCycles = debtConfig_(ctx).debtDefaultMarkCycles; // engine.276
  var simYearH = simYearOf_(ctx, cycle); // engine.144 loop 3 — youth-mode gate on the [Home] line

  var rowByPop = {};
  for (var r0 = 0; r0 < rows.length; r0++) {
    if (rows[r0] && rows[r0][iPop]) rowByPop[String(rows[r0][iPop]).trim()] = rows[r0];
  }

  var hv = hhSheet.getDataRange().getValues();
  var hh = hv[0];
  var hj = function(n) { return hh.indexOf(n); };
  var cId = hj('HouseholdId'), cMem = hj('Members'), cHood = hj('Neighborhood'),
      cType = hj('HousingType'), cRent = hj('MonthlyRent'), cCost = hj('HousingCost'),
      cStat = hj('Status'), cInc = hj('HouseholdIncome'), // engine.158: the carry test reads the burden column
      cHead = hj('HeadOfHousehold'); // engine.157: the head's posture multiplies the roll
  if (cId < 0 || cMem < 0 || cType < 0 || cRent < 0) return results;
  if (cInc < 0) Logger.log('trackHomeOwnership_ engine.158: HouseholdIncome column missing — no household can carry a loan this cycle');

  var rng = safeRand_(ctx);
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var homesByLine = {};
  // engine.286 Task 2: the home die. A missing key is a visible Engine_Errors row and the
  // die stays off this Cycle; the purchase roll runs as before.
  var dieCfg = null, dieDraws = {}, die = { renting: 0, owned: 0, atRisk: 0, incomeUnknown: 0, savingsCovered: 0, unsellable: 0, saleFailed: 0, fired: 0, up: 0, down: 0, S: 0, M: 0, L: 0, boosted: 0, zeroed: 0, bought: 0, sold: 0 };
  try { dieCfg = lifeEventConfig_(ctx); } catch (cfgErr) {
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-HomeDie', cfgErr);
    Logger.log('trackHomeOwnership_ engine.286 home die off this Cycle: ' + cfgErr);
  }
  var S286 = ctx.summary;
  var dieFires = function() { return !!dieCfg && dieCfg.lifeEventFireChance > 0 && rng() < dieCfg.lifeEventFireChance; };
  var dieText = function(dir, band, hood) {
    var hk = band === 'S' ? dir : dir + '.' + band;
    return eclUrnPick_(rng, S286, 'lifeEvent.home', dir, band, dieDraws, LIFE_EVENT_HOME_TEXT_[hk], 'hardcoded.home.' + hk, band === 'L')
      .replace(/\{hood\}/g, hood || 'the neighborhood');
  };

  for (var q = 1; q < hv.length; q++) {
    if (cStat >= 0 && String(hv[q][cStat] || '').toLowerCase() !== 'active') continue;
    if (String(hv[q][cType] || '').toLowerCase() !== 'rented') continue;
    var rent = Number(hv[q][cRent]) || 0;
    if (rent <= 0) continue;

    var memIds = [];
    try { memIds = JSON.parse(String(hv[q][cMem] || '[]')); } catch (e) { memIds = []; }
    var members = [];
    var combinedNW = 0;
    var bestTier = 4; // engine.151: the household's best rung pays on the roll
    var marked = false; // engine.276: a member's default still on the record
    for (var m = 0; m < memIds.length; m++) {
      var mRow = rowByPop[String(memIds[m]).trim()];
      if (!mRow) continue;
      if (String(mRow[iStatus] || 'active').toLowerCase() === 'deceased') continue;
      members.push(mRow);
      if (iDSH >= 0 && debtDefaultMarked_(mRow[iDSH], cycle, markCycles)) marked = true;
      combinedNW += Number(String(mRow[iNW]).replace(/[$,\s]/g, '')) || 0;
      var mTier = iTierH >= 0 ? (Math.round(Number(mRow[iTierH])) || 4) : 4;
      if (mTier >= 1 && mTier < bestTier) bestTier = mTier;
    }
    if (!members.length) continue;
    if (marked) { results.markedOut = (results.markedOut || 0) + 1; continue; } // engine.276: no home purchase while a default's mark stands

    var hood = String(hv[q][cHood] || '').trim();
    var price = Math.round(homeMarketRent_(ctx, hood, rent) * 12 * HOME_PRICE_TO_RENT); // engine.158: the hood's market prices the house
    if (combinedNW < price * HOME_ELIGIBLE_NW) continue; // can't carry it yet
    if (!homeHoodFloorAdmits_(ctx, hood, combinedNW)) continue; // engine.158: net worth says where you live
    var mortgage = Math.round(price * HOME_MORTGAGE_MONTHLY);
    // engine.158: income says how you live there; engine.271: the tax is part of the carry. engine.408 (ruled 2026-12-14:
    // savings count, still the weekly chance): a household whose members' savings cover the whole price carries it on
    // its savings — after the 20% down it still holds 0.8 of the price, the line homeDieOwned_ reads as not at risk.
    // The roll below is unchanged.
    // agy e408 #1: the test reads what is left after the rounded down payment (debited by member share, each rounded),
    // so a buyer never closes a hair under the owned side's line and reads at risk the next Cycle.
    if (!homeCarries_(mortgage, cInc >= 0 ? hv[q][cInc] : 0, homeAnnualTax_(ctx, price))) {
      if (combinedNW - Math.round(price * HOME_DOWN) - members.length < price * (1 - HOME_DOWN)) continue;
      results.savingsCarried = (results.savingsCarried || 0) + 1; // reached the roll on savings — not a purchase
    }
    // engine.157: the head of household's posture multiplies the roll when the house is the goal
    var headPop = cHead >= 0 ? String(hv[q][cHead] || '').trim() : '';
    if (!headPop && memIds.length) headPop = String(memIds[0]).trim();
    var homeF = (typeof maneuverFactor_ === 'function') ? maneuverFactor_(ctx, headPop, 'home') : 1;
    // engine.286 N31: a household event is every member's (R3, 286 plan :291) — the factor is the
    // larger of the head's (posture or his own aim) and any member's unblocked HOME aim. Minors never
    // carry an aim (Phase5-Maneuver). A member without an applied aim does not enter the comparison.
    if (typeof maneuverAimHit_ === 'function') {
      for (var am = 0; am < members.length; am++) {
        var amPop = String(members[am][iPop] || '').trim();
        if (!amPop || amPop === headPop) continue;
        var amHit = maneuverAimHit_(ctx, amPop, 'home', null);
        if (amHit === 'blocked' && typeof maneuverAimCount_ === 'function') maneuverAimCount_(ctx, 'home.member', 'blocked');
        if (amHit !== 'applied') continue;
        var amF = maneuverClimbOdds_(ctx);
        if (amF > homeF) { // counted only when the member's aim replaced a smaller factor
          homeF = amF;
          if (typeof maneuverAimCount_ === 'function') maneuverAimCount_(ctx, 'home.member', 'applied');
        }
      }
    }
    // engine.286 Task 2: the home die on a qualified renting household — aura is the rung plus
    // a deep margin over the down payment; size only, never frequency.
    die.renting++;
    var dieF = 1, dieBuy = null;
    if (dieFires()) {
      var auraH = (typeof tierPayFactor_ === 'function' ? tierPayFactor_(bestTier) : 1) + (combinedNW >= 2 * price * HOME_ELIGIBLE_NW ? 0.2 : 0);
      var evH = lifeEventRoll_(rng, dieCfg, 0, auraH);
      if (evH.dir === 'down' && evH.band === 'L') evH.band = 'M'; // a renter has no house to lose
      die.fired++; die[evH.dir]++; die[evH.band]++;
      var tH = dieText(evH.dir, evH.band, hood);
      if (evH.band === 'L') dieBuy = tH; // the purchase writes the line with the money
      else {
        homeLifeEventLines_(ctx, members, iLife, iBirthH, cycle, lifeEventTag_('Home', evH.dir, evH.band), tH);
        if (evH.band === 'M') { if (evH.dir === 'up') { dieF = dieCfg.lifeEventHomeRollBoost; die.boosted++; } else { dieF = 0; die.zeroed++; } }
      }
    }
    if (!dieBuy && rng() >= homeBuyChance_(bestTier) * homeF * dieF) continue;     // not this week (engine.151: the rung pays on the odds, never on the cash)

    // ── the purchase ──
    // engine.286 Task 2 (codex F1): the household row turns first — a failed write throws
    // before any NetWorth or line has moved, so a completion line never precedes ownership.
    hhSheet.getRange(q + 1, cType + 1).setValue('owned');
    hhSheet.getRange(q + 1, cRent + 1).setValue(mortgage);
    if (cCost >= 0) hhSheet.getRange(q + 1, cCost + 1).setValue(price);
    var down = Math.round(price * HOME_DOWN);
    for (var m2 = 0; m2 < members.length; m2++) {
      var mNW = Number(String(members[m2][iNW]).replace(/[$,\s]/g, '')) || 0;
      var share = combinedNW > 0 ? mNW / combinedNW : 1 / members.length;
      members[m2][iNW] = Math.max(0, mNW - Math.round(down * share));
      // engine.144 loop 3 (S411): minors share the house, not the mortgage line —
      // "keys in hand, rent checks done" is the adults' sentence.
      var mByH = iBirthH >= 0 ? (Number(members[m2][iBirthH]) || 0) : 0;
      if (iLife >= 0 && !(mByH > 1900 && (simYearH - mByH) < 18)) {
        var lifeH = String(members[m2][iLife] || '');
        if (dieBuy) { // engine.286 Task 2: a large break IS the purchase — one line, the graded tag
          var buyTag384 = lifeEventTag_('Home', 'up', 'L'), buyText384 = dieBuy + ' — $' + down + ' down on $' + price;
          members[m2][iLife] = (lifeH ? lifeH + '\n' : '') + stamp + ' — [' + buyTag384 + '] ' + buyText384;
          logHomeLine_(ctx, members[m2], buyTag384, buyText384, hood, cycle);   // agy e384 #3: the trimmed hood
        } else if (lifeH.indexOf(stamp + ' — [Home]') < 0) {
          var homeText384 = 'bought the place in ' + (hood || 'the neighborhood') + ' — keys in hand, rent checks done';   // agy e384 #3
          members[m2][iLife] = (lifeH ? lifeH + '\n' : '') + stamp + ' — [Home] ' + homeText384;
          logHomeLine_(ctx, members[m2], 'Home', homeText384, hood, cycle);
        }
      }
    }
    // One house = one home per line, however many members share it.
    var linesInHouse = {};
    for (var m3 = 0; m3 < members.length; m3++) {
      if (iLin < 0) break;
      var mLin = String(members[m3][iLin] || '').trim();
      if (mLin) linesInHouse[mLin] = true;
    }
    for (var lKey in linesInHouse) homesByLine[lKey] = (homesByLine[lKey] || 0) + 1;
    ctx.ledger.dirty = true;

    ctx.summary.storyHooks = ctx.summary.storyHooks || [];
    ctx.summary.storyHooks.push({
      hookType: 'HOME_PURCHASE', severity: 3, priority: 3,
      description: ((members[0][iFirst] || '') + ' ' + (members[0][iLast] || '')).trim() +
        (members.length > 1 ? ' and family' : '') + ' bought a home in ' +
        String(hv[q][cHood] || 'Oakland') + ' — $' + price + ', $' + down + ' down',
      cycleGenerated: cycle, neighborhood: String(hv[q][cHood] || ''), domain: 'COMMUNITY',
      text: 'A family bought their home in ' + String(hv[q][cHood] || 'Oakland')
    });
    results.purchased++;
    if (dieBuy) die.bought++;
  }

  // engine.286 Task 2: the owned side of the home die — households at risk only.
  if (dieCfg) homeDieOwned_(ctx, hv, rowByPop, cycle, rng, dieCfg, die, dieText,
    { cId: cId, cMem: cMem, cHood: cHood, cType: cType, cRent: cRent, cCost: cCost, cStat: cStat, cInc: cInc, cHead: cHead },
    { iPop: iPop, iNW: iNW, iStatus: iStatus, iLife: iLife, iBirth: iBirthH, iDS: iDSH, iTier: iTierH, iFirst: iFirst, iLast: iLast }, markCycles);
  if (dieCfg) {
    var dieStats = eclUrnStats_(dieDraws);
    die.draws = dieStats.byKey;
    if (dieStats.forced) Logger.log('trackHomeOwnership_ engine.286 home die: pool exhausted — ' + dieStats.forced + ' forced repeat(s): ' + dieStats.forcedKeys.join('; '));
    ctx.summary.lifeEventDice = ctx.summary.lifeEventDice || {};
    ctx.summary.lifeEventDice.home = die;
  }

  // Step 7 (updateHeritage_) folds these into each line's HomesOwned.
  ctx.summary.homesPurchasedByLine = homesByLine;

  if (results.purchased || results.savingsCarried) { // agy e408 #2: the savings count logs on a week with no purchase too
    Logger.log('trackHomeOwnership_ engine.65 T2: ' + results.purchased + ' purchases' + (results.savingsCarried ? '; engine.408: ' + results.savingsCarried + ' reached the roll on savings' : ''));
  }
  return results;
}


// engine.286 Task 2: owned households at risk roll the home die; a large setback is the forced
// sale through the two existing writers (no new Household_Ledger write). hv is read before any
// sale this Cycle; a household sold here is not offered the purchase roll until next Cycle.
function homeDieOwned_(ctx, hv, rowByPop, cycle, rng, cfg, die, dieText, hc, ic, markCycles) {
  for (var q = 1; q < hv.length; q++) {
    if (hc.cStat >= 0 && String(hv[q][hc.cStat] || '').toLowerCase() !== 'active') continue;
    if (String(hv[q][hc.cType] || '').toLowerCase() !== 'owned') continue;
    die.owned++;
    var memIds = [];
    try { memIds = JSON.parse(String(hv[q][hc.cMem] || '[]')); } catch (e) { memIds = []; }
    var members = [], marked = false, savings = 0;
    for (var m = 0; m < memIds.length; m++) {
      var mRow = rowByPop[String(memIds[m]).trim()];
      if (!mRow) continue;
      if (String(mRow[ic.iStatus] || 'active').toLowerCase() === 'deceased') continue;
      members.push(mRow);
      if (ic.iDS >= 0 && debtDefaultMarked_(mRow[ic.iDS], cycle, markCycles)) marked = true;
      savings += Number(String(mRow[ic.iNW]).replace(/[$,\s]/g, '')) || 0; // NetWorth is lived savings (HouseholdSavings sums it)
    }
    if (!members.length) continue;
    var hood = String(hv[q][hc.cHood] || '').trim();
    var payment = Number(hv[q][hc.cRent]) || 0;
    var cost = hc.cCost >= 0 ? (Number(hv[q][hc.cCost]) || 0) : 0;
    // codex F6: income that is missing, blank or not a number is unknown, never "stretched" —
    // only a verified figure (zero included) can put a household over the bar.
    var rawInc = hc.cInc >= 0 ? hv[q][hc.cInc] : '';
    var incKnown = rawInc !== '' && rawInc !== null && rawInc !== undefined && typeof rawInc !== 'boolean' && isFinite(Number(rawInc));
    var stretched = false;
    if (incKnown) {
      var inc = Number(rawInc);
      var basis = cost > 0 ? cost : Math.round(homeMarketRent_(ctx, hood, payment) * 12 * HOME_PRICE_TO_RENT);
      stretched = inc > 0 ? (payment * 12 + homeAnnualTax_(ctx, basis)) / inc > cfg.lifeEventHomeCarryBar : true;
      // Builder 2026-10-11: "yes savings should count" — a household whose savings could clear what
      // is still owed on the house (the financed share; the sim models no paydown) is not at risk.
      if (stretched && savings >= basis * (1 - HOME_DOWN)) { stretched = false; die.savingsCovered++; }
    } else if (!marked) die.incomeUnknown++;
    if (!marked && !stretched) continue;
    die.atRisk++;
    // The forced sale is a standing risk, not a weekly draw (builder: "more like 1 every 20
    // cycles"). At-risk owners draw nothing else here — the renter pools are pursuit lines and
    // no owner M has a writer effect yet (codex F5).
    var destRent = homeMarketRent_(ctx, hood, 0);
    if (!(destRent > 0) || typeof updateHouseholdLedgerMove_ !== 'function') { die.unsellable++; continue; }
    if (!(cfg.homeLossChance > 0) || rng() >= cfg.homeLossChance) continue;
    var hhId = String(hv[q][hc.cId] || '').trim();
    // codex F1: the household row turns first (one write, true only when written); no payout,
    // heritage step or line unless it did.
    if (!updateHouseholdLedgerMove_(ctx, hhId, hood, Math.round(destRent), { housingType: 'rented', monthly: Math.round(destRent), housingCost: 0 })) {
      die.saleFailed++;
      if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-HomeDie', new Error('forced sale of ' + hhId + ' not written to Household_Ledger — no payout, no line; the household stays owned'));
      continue;
    }
    die.down++; die.L++;
    var text = dieText('down', 'L', hood);
    var nw0 = [], combined = 0;
    for (var a = 0; a < members.length; a++) {
      var v = Number(String(members[a][ic.iNW]).replace(/[$,\s]/g, '')) || 0;
      nw0.push(v); combined += v;
    }
    var sale = sellHouseholdHome_(ctx, { neighborhood: hood, housingCost: cost, householdId: hhId }, memIds, cycle, { quiet: true });
    var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
    var simY = simYearOf_(ctx, cycle), tag = lifeEventTag_('Home', 'down', 'L');
    for (var b = 0; b < members.length; b++) {
      if (ic.iLife < 0) break;
      var by = ic.iBirth >= 0 ? (Number(members[b][ic.iBirth]) || 0) : 0;
      if (by > 1900 && simY && (simY - by) < 18) continue;
      var share = combined > 0 ? nw0[b] / combined : 1 / members.length;
      var back = sale && sale.proceeds > 0 ? ' — $' + Math.round(sale.proceeds * share) + ' back from the sale' : ' — the sale only cleared the mortgage';
      var life = String(members[b][ic.iLife] || '');
      members[b][ic.iLife] = (life ? life + '\n' : '') + stamp + ' — [' + tag + '] ' + text + back;
    }
    ctx.ledger.dirty = true;
    // codex F3: the quiet sale skips the writer's hook; this one carries the forced-sale cause.
    ctx.summary.storyHooks = ctx.summary.storyHooks || [];
    var who = ((members[0][ic.iFirst] || '') + ' ' + (members[0][ic.iLast] || '')).trim() || 'A household';
    var forcedHook = {
      hookType: 'HOME_SALE', severity: 4, priority: 3, domain: 'COMMUNITY',
      // builder 2026-12-14 ("Keep the sale, drop the hardship words"; the words approved as drafted): the sim never charges
      // the payment the at-risk test reads, so the hook says the sale and the move, not a strain nobody lived
      description: who + (members.length > 1 ? ' and family' : '') + ' sold their home in ' + (hood || 'Oakland') +
        ' and are renting on the same streets now — $' + (sale ? sale.price : 0) +
        (sale && sale.proceeds > 0 ? ', $' + sale.proceeds + ' back' : ', the mortgage took it all'),
      cycleGenerated: cycle, neighborhood: hood,
      text: 'A family sold their home in ' + (hood || 'Oakland')
    };
    ctx.summary.storyHooks.push(forcedHook);
    if (typeof recordHookRipple_ === 'function') recordHookRipple_(ctx, 'household', forcedHook, 'generationalWealthEngine');
    die.sold++;
  }
}

// engine.384 (ruled 2026-12-14, neutral events only): a home sale, a purchase and (migrationTrackingEngine) the settled-in
// verdict go on the LifeHistory_Log as well as the citizen's cell — the same tag and the same text, so the wake's week
// block reads them once (it drops a log row whose text a cell line already ends with). Name / hood filled by the executor.
function logHomeLine_(ctx, row, tag, text, hood, cycle) {
  if (typeof queueAppendIntent_ !== 'function' || !ctx || !ctx.ledger || !row) return;
  var iPop = ctx.ledger.headers.indexOf('POPID');
  var pop = iPop >= 0 ? String(row[iPop] || '').trim() : '';
  if (!pop) return;
  queueAppendIntent_(ctx, 'LifeHistory_Log', [ctx.now, pop, '', tag, text, String(hood || ''), cycle], 'engine.384 home record', 'citizens', 5);
}

// ── the sale price and what the members keep (builder 2026-09-24) ─────────
// A house is a status rung, not a wealth store: the sim keeps no home value,
// no loan balance, and never deducts a payment. So a sale returns only what
// the sim itself put in — the market price less the financed share of the
// purchase price. A home the sim never paid for (seeded 'owned', no
// HousingCost) returns the same HOME_DOWN share a purchase would have staked,
// never the full price. Real mortgages are a later build (the debt ratio).
// st: the hood's S.neighborhoodState entry (or null). Shared by the sale and
// the owner-move plan so the two can never price a house differently.
function homeSaleProceeds_(st, household) {
  var med = st ? (Number(st.medianRent) || 0) : 0;
  var cost = Number(household.housingCost) || 0;
  var price = med > 0 ? Math.round(med * 12 * HOME_PRICE_TO_RENT) : cost;
  var proceeds = cost > 0
    ? Math.max(0, Math.round(price - cost * (1 - HOME_DOWN)))
    : Math.round(price * HOME_DOWN);
  return { price: price, proceeds: proceeds };
}


// ── the sale (2026-09-23, kimi — Mike-direct) ──────────────────────────────
// Ownership was write-only: every exit destroyed the home's value silently.
// The sale mirrors the purchase: the hood's CURRENT market prices the house
// (the same rule the purchase reads; geography the ledger does not price →
// the house is worth what was paid), the financed share (1 − HOME_DOWN) is
// still owed — no principal paydown is modeled — and the members keep what
// is left, split by NetWorth share like the closing debit. A falling market
// can take the equity to zero (doctrine §3). Adults carry the [Home] line;
// minors share the money, not the sentence (engine.144 loop 3). Publishes
// S.homesSoldByLine so Step 7 decrements HomesOwned the same cycle. Called
// by the stress dissolution in householdFormationEngine and by the owner
// move (executeOwnerMove_). Price and proceeds: homeSaleProceeds_.
function sellHouseholdHome_(ctx, household, memberPopIds, cycle, opts) {
  opts = opts || {};
  var hood = String(household.neighborhood || '').trim();
  var st = ctx && ctx.summary && ctx.summary.neighborhoodState ? ctx.summary.neighborhoodState[hood] : null;
  var sale = homeSaleProceeds_(st, household);
  var price = sale.price, proceeds = sale.proceeds;
  var header = ctx.ledger && ctx.ledger.headers ? ctx.ledger.headers : [];
  var rows = ctx.ledger && ctx.ledger.rows ? ctx.ledger.rows : [];
  var iPop = header.indexOf('POPID'), iNW = header.indexOf('NetWorth'), iStat = header.indexOf('Status'),
      iLife = header.indexOf('LifeHistory'), iBirth = header.indexOf('BirthYear'),
      iLin = header.indexOf('LineageId'), iFirst = header.indexOf('First'), iLast = header.indexOf('Last');
  var ids = Array.isArray(memberPopIds) ? memberPopIds : [];
  var members = [], nw0 = [], combined = 0;
  if (iPop >= 0 && iNW >= 0) {
    for (var m = 0; m < ids.length; m++) {
      var want = String(ids[m]).trim();
      if (!want) continue;
      for (var r = 0; r < rows.length; r++) {
        if (String(rows[r][iPop] || '').trim() !== want) continue;
        if (iStat >= 0 && String(rows[r][iStat] || 'active').toLowerCase() === 'deceased') break;
        var nw = Number(String(rows[r][iNW]).replace(/[$,\s]/g, '')) || 0;
        members.push(rows[r]); nw0.push(nw); combined += nw;
        break;
      }
    }
  }
  if (proceeds > 0) {
    for (var m2 = 0; m2 < members.length; m2++) {
      var share = combined > 0 ? nw0[m2] / combined : 1 / members.length;
      members[m2][iNW] = Math.round((nw0[m2] + proceeds * share) * 100) / 100;
    }
  }
  if (members.length) ctx.ledger.dirty = true;
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var simYearS = (typeof simYearOf_ === 'function') ? simYearOf_(ctx, cycle) : 0;
  for (var m3 = 0; m3 < members.length; m3++) {
    if (opts.quiet) break; // the caller (owner move) writes the one combined [Home] line
    var by = iBirth >= 0 ? (Number(members[m3][iBirth]) || 0) : 0;
    if (by > 1900 && simYearS && (simYearS - by) < 18) continue; // minors share the money, not the sentence
    if (iLife < 0) break;
    var life = String(members[m3][iLife] || '');
    var shareM = combined > 0 ? nw0[m3] / combined : 1 / members.length;
    var saleText384 = 'sold the place in ' + (hood || 'the neighborhood') +
      (proceeds > 0 ? ' — $' + Math.round(proceeds * shareM) + ' back from the sale' : ' — the sale only cleared the mortgage');
    members[m3][iLife] = (life ? life + '\n' : '') + stamp + ' — [Home] ' + saleText384;
    logHomeLine_(ctx, members[m3], 'Home', saleText384, hood, cycle);   // engine.384
  }
  var soldByLine = {};
  for (var m4 = 0; m4 < members.length; m4++) {
    var lin = iLin >= 0 ? String(members[m4][iLin] || '').trim() : '';
    if (lin) soldByLine[lin] = true;
  }
  // A trade-up (sell here, buy there) leaves every line's HomesOwned where it
  // was — no accounting. Otherwise the home comes off the line: before Step 7
  // runs it rides S.homesSoldByLine; a sale after Step 7 this Cycle (the
  // Phase-5 mover runs after the wealth engine) decrements Heritage_Ledger
  // directly, or the home would count toward standing forever.
  if (!opts.netZero) {
    if (ctx.summary.heritage) decrementHeritageHomesLate_(ctx, soldByLine);
    else {
      ctx.summary.homesSoldByLine = ctx.summary.homesSoldByLine || {};
      for (var lk in soldByLine) ctx.summary.homesSoldByLine[lk] = (Number(ctx.summary.homesSoldByLine[lk]) || 0) + 1;
    }
  }
  if (opts.quiet) return { price: price, proceeds: proceeds };
  ctx.summary.storyHooks = ctx.summary.storyHooks || [];
  var who = members.length ? ((members[0][iFirst] || '') + ' ' + (members[0][iLast] || '')).trim() : 'A household';
  var saleHook = {
    hookType: 'HOME_SALE', severity: 4, priority: 3, domain: 'COMMUNITY',
    description: who + (members.length > 1 ? ' and family' : '') + ' sold their home in ' + (hood || 'Oakland') +
      ' as the household broke up — $' + price + (proceeds > 0 ? ', $' + proceeds + ' back' : ', the mortgage took it all'),
    cycleGenerated: cycle, neighborhood: hood,
    text: 'A family home was sold in ' + (hood || 'Oakland')
  };
  ctx.summary.storyHooks.push(saleHook);
  if (typeof recordHookRipple_ === 'function') recordHookRipple_(ctx, 'household', saleHook, 'generationalWealthEngine');
  return { price: price, proceeds: proceeds };
}

// Heritage_Ledger is this engine's own tracking sheet (Phase 5 class): a sale
// that lands after Step 7 takes its home off each line here, one cell per line.
function decrementHeritageHomesLate_(ctx, soldByLine) {
  var lins = Object.keys(soldByLine || {});
  if (!lins.length) return 0;
  var sheet = ctx.ss ? ctx.ss.getSheetByName('Heritage_Ledger') : null;
  if (!sheet) throw new Error('decrementHeritageHomesLate_: Heritage_Ledger missing after Step 7 ran this Cycle');
  var v = sheet.getDataRange().getValues();
  var hLin = v[0].indexOf('LineageId'), hHomes = v[0].indexOf('HomesOwned');
  if (hLin < 0 || hHomes < 0) throw new Error('decrementHeritageHomesLate_: Heritage_Ledger LineageId/HomesOwned column missing');
  var n = 0;
  for (var r = 1; r < v.length; r++) {
    var lid = String(v[r][hLin] || '').trim();
    if (!soldByLine[lid]) continue;
    sheet.getRange(r + 1, hHomes + 1).setValue(Math.max(0, (Number(v[r][hHomes]) || 0) - 1));
    n++;
  }
  return n;
}

// ── the owner move (2026-09-23, builder ruling) ────────────────────────────
// A home is a rung, not a cage: an owned household the mover sorts UP sells
// at its hood's current market (sellHouseholdHome_) and, at the destination,
// buys if the proceeds-plus-savings clear the same three gates a first
// purchase clears (NetWorth ≥ HOME_ELIGIBLE_NW of price, the hood's WealthMin
// floor, the mortgage ≤ HOME_CARRY_MAX of income) — no 1 % roll, the move is
// the decision. If it cannot buy there yet it rents there and keeps the
// equity (builder: "sell and rent up"); it can buy again from the new hood.
// planOwnerMove_ is pure; executeOwnerMove_ does the money and the line.
function planOwnerMove_(ctx, household, memberRows, unitIncome, destHood) {
  var header = ctx.ledger.headers;
  var iNW = header.indexOf('NetWorth');
  var nw = 0;
  for (var m = 0; m < memberRows.length; m++) nw += Number(String(memberRows[m][iNW]).replace(/[$,\s]/g, '')) || 0;
  var st = ctx.summary && ctx.summary.neighborhoodState ? ctx.summary.neighborhoodState[String(household.neighborhood || '').trim()] : null;
  var sale = homeSaleProceeds_(st, household);
  var salePrice = sale.price, proceeds = sale.proceeds;
  var destRent = homeMarketRent_(ctx, destHood, 0);
  if (!(destRent > 0)) return null; // unpriced destination: no market to buy or rent in
  var price = Math.round(destRent * 12 * HOME_PRICE_TO_RENT);
  var mortgage = Math.round(price * HOME_MORTGAGE_MONTHLY);
  var nwAfter = nw + proceeds;
  var buys = nwAfter >= price * HOME_ELIGIBLE_NW &&
    homeHoodFloorAdmits_(ctx, destHood, nwAfter) &&
    homeCarries_(mortgage, unitIncome, homeAnnualTax_(ctx, price)); // engine.271: the tax is part of the carry
  return {
    mode: buys ? 'trade-up' : 'rent', salePrice: salePrice, proceeds: proceeds,
    price: price, down: Math.round(price * HOME_DOWN), mortgage: mortgage,
    destRent: Math.round(destRent), nwBefore: nw
  };
}

function executeOwnerMove_(ctx, plan, household, memberRows, destHood, cycle) {
  var header = ctx.ledger.headers;
  var iPop = header.indexOf('POPID'), iNW = header.indexOf('NetWorth'),
      iLife = header.indexOf('LifeHistory'), iBirth = header.indexOf('BirthYear');
  // infrastructure.22: the trade-up down payment is written to NetWorth unguarded; a missing column made
  // row[-1] = ... a silent loss. Refused by name before the sale moves anything.
  if (iNW < 0) throw new Error('executeOwnerMove_: Simulation_Ledger missing NetWorth');
  var ids = [];
  for (var m = 0; m < memberRows.length; m++) ids.push(String(memberRows[m][iPop] || '').trim());
  var fromHood = String(household.neighborhood || '').trim();
  var tradeUp = plan.mode === 'trade-up';
  sellHouseholdHome_(ctx, household, ids, cycle, { quiet: true, netZero: tradeUp });
  if (tradeUp) {
    var nw0 = [], combined = 0;
    for (var a = 0; a < memberRows.length; a++) {
      var v = Number(String(memberRows[a][iNW]).replace(/[$,\s]/g, '')) || 0;
      nw0.push(v); combined += v;
    }
    for (var b = 0; b < memberRows.length; b++) {
      var share = combined > 0 ? nw0[b] / combined : 1 / memberRows.length;
      memberRows[b][iNW] = Math.max(0, Math.round(nw0[b] - plan.down * share));
    }
  }
  ctx.ledger.dirty = true;
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var simY = (typeof simYearOf_ === 'function') ? simYearOf_(ctx, cycle) : 0;
  var line = tradeUp
    ? '[Home] sold the place in ' + fromHood + ' and bought in ' + destHood + ' — $' + plan.down + ' down on $' + plan.price
    : '[Home] sold the place in ' + fromHood + (plan.proceeds > 0 ? ' — $' + plan.proceeds + ' in the bank' : '') + ', renting in ' + destHood + ' until buying there is in reach';
  for (var c = 0; c < memberRows.length; c++) {
    if (iLife < 0) break;
    var by = iBirth >= 0 ? (Number(memberRows[c][iBirth]) || 0) : 0;
    if (by > 1900 && simY && (simY - by) < 18) continue; // minors share the house, not the sentence
    var life = String(memberRows[c][iLife] || '');
    memberRows[c][iLife] = (life ? life + '\n' : '') + stamp + ' — ' + line;
    logHomeLine_(ctx, memberRows[c], 'Home', line.replace(/^\[Home\] /, ''), destHood, cycle);   // engine.384
  }
  return {
    housingType: tradeUp ? 'owned' : 'rented',
    monthly: tradeUp ? plan.mortgage : plan.destRent,
    housingCost: tradeUp ? plan.price : 0,
    phrase: tradeUp ? 'sold up and bought in ' + destHood : 'sold the house in ' + fromHood + ' to rent up'
  };
}


// ════════════════════════════════════════════════════════════════════════════
// engine.65 (S323) — HERITAGE: THE ROCKAFELLAS LAYER
// The summit of the society and the entitlement engine in one (Mike-direct
// S323). A line is FOUNDED only when a family crosses a threshold door —
// never seeded, never picked, never capped:
//   Door A — 3+ living on-camera family members AND combined NetWorth ≥ $1M
//            (NetWorth IS lived savings in this engine's physics; the money
//            loop's own milestone lines call it savings).
//   Door B — any single citizen at NetWorth ≥ $350M. Solo founding allowed:
//            wealth that size starts a lineage, and the heritage row is what
//            enables the marriage, the kids, the business (Mike-direct).
// Membership grows through lived events only (kids inherit a parent's line,
// a spouse joins the line whose surname they took). Score accrues per cycle
// from real state; tiers promote at 0/50/150/350; every unlock is an ODDS
// MODIFIER consumed by other engines — dice still speak (SIM_DOCTRINE rules
// 1, 2, 7). Tier ladder of entitlements:
//   Founding    — birth-odds boost; the family becomes coverable news
//   Established — business-founding roll unlocks; kids' SchoolQuality +1
//   Prominent   — bigger/second business roll; estates pass 90% not 80%
//   Dynasty     — cultural institution; best roll odds; third business
// Heritage_Ledger + the SL LineageId column are lazy-created on first run
// (schema-setup carve-out, ≤1× per spreadsheet lifetime); the system arms on
// the next cycle when ctx.ledger picks up the new column. Heritage_Ledger is
// this engine's own tracking sheet (Phase 5 Tier-5 class); full-table rewrite
// is safe — no later phase reads it within the cycle.
// ════════════════════════════════════════════════════════════════════════════

// engine.156 (S415, bloodline cut 8): HeritageScore is STANDING — recomputed
// every cycle from what the family holds now (heritageStanding_) — not a
// lifetime counter. It can fall; the tier follows it up or down the same
// cycle, no hysteresis. Bars on standing: wealth is 10 × log10(NetWorth/$1M)
// ($10M → 10, $100M → 20, $1B → 30, $10B → 40), so money keeps mattering at
// the top and the richest line leads its own ledger.
var HERITAGE_TIERS = [
  { name: 'Founding', min: 0 },
  { name: 'Established', min: 30 },
  { name: 'Prominent', min: 50 },
  { name: 'Dynasty', min: 70 }
];
// engine.156 dormancy: no living member for 4 straight cycles, or — for a
// line that has ever been Established — standing under 10 for a year. A
// dormant line keeps its row (history), drops its tier (leaves the ranked
// set: birth boost, business roll, estate rate, hosting all read a blank
// tier as no line) and revives under its own LineageId when its members
// clear a door again. Tenure does not come back; PeakTier remembers.
var HERITAGE_EMPTY_CYCLES = 4;
var HERITAGE_LOW_STANDING = 10;
var HERITAGE_LOW_CYCLES = 52;

var HERITAGE_DOOR_A_MEMBERS = 3;        // living on-camera members
var HERITAGE_DOOR_A_NETWORTH = 1000000; // combined family lived savings
var HERITAGE_DOOR_B_NETWORTH = 350000000; // the apex-wealth door
// engine.155 (S413, builder's chain cut 7) — Door C, the household door: an
// OWNED home and the money to be old money. Builder ruling 2026-09-03: heritage
// is MONEY — no Tier gate ("$100M is $100M whether you're famous or not"; Varek
// at $10B and Tier 3 is the richest citizen in the sim); $500K and $5M are
// light ("makes every A's player a Rockefeller"). Solo or family, $50M — band
// 10, the top of the wealth ladder; nine citizens clear it at C105.
var HERITAGE_DOOR_C_SOLO_NETWORTH = 50000000;   // one living member
var HERITAGE_DOOR_C_FAMILY_NETWORTH = 50000000; // two or more, combined

// Tier-scaled business roll: chance per cycle that a line with an open slot
// stakes a storefront. Odds, not guarantees — a Dynasty roll can still miss.
// engine.308 (builder 2026-10-22): the slot is the line's cap = living members
// + the tier's step (floor 1) against every firm the standing counts; a citizen
// owning HERITAGE_BIZ_CITIZEN_CAP firms never stakes; a line waits
// HERITAGE_BIZ_COOLDOWN cycles between openings.
var HERITAGE_BIZ_ROLL = {
  'Established': { p: 0.15, step: 0 },
  'Prominent':   { p: 0.25, step: 1 },
  'Dynasty':     { p: 0.40, step: 2 }
};
var HERITAGE_BIZ_CITIZEN_CAP = 2;
var HERITAGE_BIZ_COOLDOWN = 12;

// engine.308: a line's business cap — one per living member plus the tier's
// step, never below 1 (a couple at Established = 2, a couple with four kids = 6).
function heritageLineBizCap_(livingN, tier) {
  var cfg = HERITAGE_BIZ_ROLL[tier];
  return Math.max(1, (Number(livingN) || 0) + (cfg ? cfg.step : 0));
}

// engine.308: the latest `[Heritage] opened` stamp in a LifeHistory text, as a
// cycle (Y<n>C<m> → (n−1)·52 + m), or null. Seeds a blank LastBizOpenedCycle
// the way a blank TenureCycles is inferred from FoundedCycle.
function heritageLastOpenedFromLife_(lifeText) {
  var re = /Y(\d+)C(\d+) — \[Heritage\] opened /g, m, best = null;
  while ((m = re.exec(String(lifeText || ''))) !== null) {
    var c = (Number(m[1]) - 1) * 52 + Number(m[2]);
    if (best === null || c > best) best = c;
  }
  return best;
}

// Tier-scaled birth-odds multiplier consumed by checkBirth_ (phase 4 reads
// last cycle's Heritage_Ledger — durable state, not per-cycle signal).
var HERITAGE_BIRTH_MULT = {
  'Founding': 1.15, 'Established': 1.3, 'Prominent': 1.45, 'Dynasty': 1.6
};

var HERITAGE_HEADERS = [
  'LineageId', 'FamilyName', 'FounderPopId', 'FoundedCycle', 'FoundedDoor',
  'Generations', 'LivingMembers', 'MembersList', 'HeritageScore',
  'HeritageTier', 'TotalNetWorth', 'HomesOwned', 'BusinessesOwned',
  'CivicMembers', 'FameMembers', 'LastUpdated',
  // engine.156 — standing + tenure. TenureCycles = completed cycles on the
  // ledger since founding (or last revival); TierTenure = cycles at the
  // current tier; PeakTier = the best tier ever held; Status active|dormant;
  // EmptyCycles / LowCycles = the two dormancy clocks.
  'TenureCycles', 'TierTenure', 'PeakTier', 'Status', 'DormantSince',
  'EmptyCycles', 'LowCycles',
  // engine.308 — the cycle the line last opened a business (the cooldown clock).
  'LastBizOpenedCycle'
];

// engine.156 — the standing formula, one place. Returns tenths.
function heritageStanding_(totalNW, generations, civ, fame, businesses, homes, scandal) {
  var nw = Number(totalNW) || 0;
  var wealth = nw > 1000000 ? 10 * Math.log10(nw / 1000000) : 0;
  var s = wealth +
    3 * Math.max(0, (Number(generations) || 1) - 1) +
    3 * Math.min(3, Number(civ) || 0) +
    3 * Math.min(3, Number(fame) || 0) +
    4 * (Number(businesses) || 0) +
    2 * (Number(homes) || 0) -
    5 * (Number(scandal) || 0);
  return { standing: Math.max(0, Math.round(s * 10) / 10), wealth: Math.round(wealth * 10) / 10 };
}

function heritageTierFor_(score) {
  var t = HERITAGE_TIERS[0].name;
  for (var i = 0; i < HERITAGE_TIERS.length; i++) {
    if (score >= HERITAGE_TIERS[i].min) t = HERITAGE_TIERS[i].name;
  }
  return t;
}

function heritageRank_(tierName) {
  for (var i = 0; i < HERITAGE_TIERS.length; i++) {
    if (HERITAGE_TIERS[i].name === tierName) return i;
  }
  return 0;
}

// popId -> tier for every member of every line. Shared by the inheritance
// pass (this file) and the phase-4 birth boost (generationalEventsEngine —
// Apps Script global namespace makes it callable there).
function heritageTierByPop_(ss) {
  var map = {};
  try {
    var sheet = ss.getSheetByName('Heritage_Ledger');
    if (!sheet) return map;
    var v = sheet.getDataRange().getValues();
    if (v.length < 2) return map;
    var h = v[0];
    var iM = h.indexOf('MembersList'), iT = h.indexOf('HeritageTier'), iS = h.indexOf('Status');
    if (iM < 0 || iT < 0) return map;
    for (var r = 1; r < v.length; r++) {
      var tier = String(v[r][iT] || '');
      if (!tier) continue;
      if (iS >= 0 && String(v[r][iS] || '').toLowerCase() === 'dormant') continue; // engine.156: a dormant line is no line
      var mem = [];
      try { mem = JSON.parse(String(v[r][iM] || '[]')); } catch (e) { mem = []; }
      for (var m = 0; m < mem.length; m++) map[String(mem[m])] = tier;
    }
  } catch (e2) {}
  return map;
}

// engine.65 — deterministic 8-hex id fragment for CUL rows (djb2, Apps
// Script-safe; mirrors the CUL-XXXXXXXX convention in Cultural_Ledger).
function heritageHash8_(s) {
  var h = 5381;
  s = String(s || '');
  for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  var hex = (h >>> 0).toString(16).toUpperCase();
  while (hex.length < 8) hex = '0' + hex;
  return hex.slice(0, 8);
}

// engine.65 — family business flavor by sector; name pattern is
// deterministic per line (no gendered '& Sons' — lines are whole families).
// HERITAGE_BIZ_SECTORS (S323, six flavors by lineage hash) retired by engine.96 Task 11 — the family's field picks the business (BIZ_FIELD_BIRTH in applyBusinessDynamics.js).

// One-time schema arm: SL LineageId column + Heritage_Ledger tab. Direct
// writes are the §1.1 schema-setup carve-out (≤1× per spreadsheet lifetime).
// Returns true if setup ran this cycle (heritage no-ops until next cycle,
// when initSimulationLedger reads the new column into ctx.ledger.headers).
function ensureHeritageSchema_(ss, ctx) {
  var armed = false;
  var slSheet = ss.getSheetByName('Simulation_Ledger');
  if (slSheet) {
    var lastCol = slSheet.getLastColumn();
    var slHead = slSheet.getRange(1, 1, 1, lastCol).getValues()[0];
    if (slHead.indexOf('LineageId') < 0) {
      slSheet.getRange(1, lastCol + 1).setValue('LineageId');
      armed = true;
    }
  }
  var hlExisting = requireTab_(ss, 'Heritage_Ledger'); // engine.119: no runtime create
  {
    // engine.156: append-only column arm on a tab that predates a header
    // (same §1.1 schema-setup carve-out, ≤1× per column per spreadsheet).
    var hlLastCol = hlExisting.getLastColumn();
    var hlHead = hlLastCol > 0 ? hlExisting.getRange(1, 1, 1, hlLastCol).getValues()[0] : [];
    var appended = [];
    for (var hc = 0; hc < HERITAGE_HEADERS.length; hc++) {
      if (hlHead.indexOf(HERITAGE_HEADERS[hc]) < 0) appended.push(HERITAGE_HEADERS[hc]);
    }
    if (appended.length) {
      hlExisting.getRange(1, hlLastCol + 1, 1, appended.length).setValues([appended]);
      Logger.log('ensureHeritageSchema_ engine.156: Heritage_Ledger +' + appended.length + ' columns (' + appended.join(', ') + ')');
    }
  }
  if (armed) Logger.log('ensureHeritageSchema_ engine.65: schema armed — heritage live next cycle');
  return armed;
}

function updateHeritage_(ss, ctx, cycle) {
  var results = { lines: 0, joined: 0, founded: 0, promoted: 0, demoted: 0, dormant: 0, revived: 0, businessesOpened: 0 };

  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iFirst = idx('First'), iLast = idx('Last'), iLin = idx('LineageId'),
      iStatus = idx('Status'), iSpouse = idx('SpouseId'), iParents = idx('ParentIds'),
      iChildren = idx('ChildrenIds'), iNW = idx('NetWorth'), iCiv = idx('CIV (y/n)'),
      iUsage = idx('UsageCount'), iBirth = idx('BirthYear'), iLife = idx('LifeHistory'),
      iTagsH = idx('SkillTags'), iRoleH = idx('RoleType'), // engine.96 Task 11: the family's field
      iHood = idx('Neighborhood');
  var hlSheet = ss.getSheetByName('Heritage_Ledger');

  // Not armed yet (fresh spreadsheet copy): arm the schema, go live next cycle.
  if (iPop < 0) return results;
  if (iLin < 0 || !hlSheet) {
    ensureHeritageSchema_(ss, ctx);
    return results;
  }
  ensureHeritageSchema_(ss, ctx); // engine.156: the standing/tenure columns arm on the existing tab and read below, same cycle

  var rng = safeRand_(ctx);
  var stamp = 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
  var popIdOf = function(v) { var m = String(v || '').match(/POP-\d+/); return m ? m[0] : null; };
  var nwOf = function(row) { return Number(String(row[iNW]).replace(/[$,\s]/g, '')) || 0; };
  var living = function(row) { return String(row[iStatus] || 'active').toLowerCase() !== 'deceased'; };

  var rowByPop = {};
  for (var r0 = 0; r0 < rows.length; r0++) {
    if (rows[r0] && rows[r0][iPop]) rowByPop[String(rows[r0][iPop]).trim()] = rows[r0];
  }
  // engine.90 Commit 6: members who left the ledger (deceased / traded-away) resolve
  // through Citizen_Archive — SL-shaped snapshots, never pushed onto ctx.ledger. They
  // keep their place in MembersList and the generation chain; they are never living,
  // never counted in TotalNetWorth. A listed member found on neither tab is dropped
  // from the list and counted in results.membersUnresolved.
  var archivedByPop = (typeof citizenArchiveLatestByPop_ === 'function') ? citizenArchiveLatestByPop_(ctx, header) : {};
  var rowOrArchived = function(pid) { if (!pid) return null; if (rowByPop[pid]) return rowByPop[pid]; var a = archivedByPop[String(pid).toUpperCase()]; return a ? a.row : null; };
  results.archivedMembers = 0; results.membersUnresolved = 0;

  // ── Heritage_Ledger snapshot ──
  var hv = hlSheet.getDataRange().getValues();
  var hh = hv[0];
  var hIdx = function(n) { return hh.indexOf(n); };
  var hLin = hIdx('LineageId'), hName = hIdx('FamilyName'), hFounder = hIdx('FounderPopId'),
      hFounded = hIdx('FoundedCycle'), hDoor = hIdx('FoundedDoor'), hGen = hIdx('Generations'),
      hLiving = hIdx('LivingMembers'), hMem = hIdx('MembersList'), hScore = hIdx('HeritageScore'),
      hTier = hIdx('HeritageTier'), hNW = hIdx('TotalNetWorth'), hHomes = hIdx('HomesOwned'),
      hBiz = hIdx('BusinessesOwned'), hCiv = hIdx('CivicMembers'), hFame = hIdx('FameMembers'),
      hUpd = hIdx('LastUpdated'),
      hTen = hIdx('TenureCycles'), hTierTen = hIdx('TierTenure'), hPeak = hIdx('PeakTier'),
      hStat = hIdx('Status'), hDorm = hIdx('DormantSince'), hEmpty = hIdx('EmptyCycles'), hLow = hIdx('LowCycles'),
      hLastOpen = hIdx('LastBizOpenedCycle');
  if (hTen < 0 || hTierTen < 0 || hPeak < 0 || hStat < 0 || hDorm < 0 || hEmpty < 0 || hLow < 0 || hLastOpen < 0) {
    throw new Error('updateHeritage_ engine.156: Heritage_Ledger is missing a standing/tenure column after the schema arm');
  }
  // infrastructure.22: founding, business and tier lines write the ledger's LifeHistory and NetWorth unguarded; a
  // missing column made row[-1] = ... a silent loss. Refused by name before any row moves.
  if (iLife < 0 || iNW < 0) {
    throw new Error('updateHeritage_: Simulation_Ledger missing ' + [iLife < 0 ? 'LifeHistory' : '', iNW < 0 ? 'NetWorth' : ''].filter(String).join(', '));
  }

  var lines = {}; // linId -> row array (existing from hv, new built here)
  var maxLin = 0;
  for (var r1 = 1; r1 < hv.length; r1++) {
    var lid = String(hv[r1][hLin] || '').trim();
    if (!lid) continue;
    while (hv[r1].length < hh.length) hv[r1].push(''); // rows written before the engine.156 columns: pad to the header (setValues needs the exact width)
    lines[lid] = hv[r1];
    var lm = /^LIN-(\d+)$/.exec(lid);
    if (lm && +lm[1] > maxLin) maxLin = +lm[1];
  }

  // ── membership growth: lived events, never re-derivation ──
  for (var r2 = 0; r2 < rows.length; r2++) {
    var row = rows[r2];
    if (!row || !row[iPop]) continue;
    if (!living(row)) continue;
    if (String(row[iLin] || '').trim()) continue;

    // Kid inherits: any parent already in a line.
    var joined = false;
    var pids = [];
    try { pids = JSON.parse(String(row[iParents] || '[]')); } catch (e) { pids = []; }
    for (var k = 0; k < pids.length && !joined; k++) {
      var pr = rowOrArchived(popIdOf(pids[k])); // engine.90: a parent already archived still hands the line down
      if (pr && String(pr[iLin] || '').trim() && lines[String(pr[iLin]).trim()]) {
        row[iLin] = String(pr[iLin]).trim();
        joined = true;
      }
    }
    // Spouse joins the line whose surname they took (name follows the house;
    // their MaidenName keeps the birth line for later chains).
    if (!joined) {
      var sp = rowOrArchived(popIdOf(row[iSpouse]));
      if (sp && String(sp[iLin] || '').trim() && lines[String(sp[iLin]).trim()] &&
          String(sp[iLast] || '').trim() === String(row[iLast] || '').trim()) {
        row[iLin] = String(sp[iLin]).trim();
        joined = true;
      }
    }
    if (joined) { results.joined++; ctx.ledger.dirty = true; }
  }

  // ── FOUNDING: the threshold doors. No seeding, no picking, no caps —
  // if three families cross a door the same cycle, three lines found. ──
  var foundedLines = [];
  var foundLine_ = function(memberRows, famName, door) {
    var newLin = 'LIN-' + String(++maxLin).padStart(5, '0');
    var founder = null, founderBirth = 99999;
    for (var f0 = 0; f0 < memberRows.length; f0++) {
      var fb = Number(memberRows[f0][iBirth]) || 99999;
      if (founder === null || fb < founderBirth ||
          (fb === founderBirth && String(memberRows[f0][iPop]) < founder)) {
        founder = String(memberRows[f0][iPop]).trim();
        founderBirth = fb;
      }
    }
    var newHl = new Array(hh.length).fill('');
    newHl[hLin] = newLin; newHl[hName] = famName; newHl[hFounder] = founder;
    newHl[hFounded] = cycle; newHl[hDoor] = door; newHl[hGen] = 1;
    newHl[hScore] = 0; newHl[hTier] = 'Founding'; newHl[hBiz] = '[]';
    newHl[hTen] = 0; newHl[hTierTen] = 0; newHl[hPeak] = 'Founding'; newHl[hStat] = 'active';
    newHl[hDorm] = ''; newHl[hEmpty] = 0; newHl[hLow] = 0; // engine.156
    if (door === 'C' && hHomes >= 0) newHl[hHomes] = 1; // engine.155: the founding home counts (purchases before the line existed never reached HomesOwned)
    newHl[hUpd] = cycle;
    lines[newLin] = newHl;
    var foundLife = door === 'B' ?
      '[Heritage] the ' + famName + ' line is founded — wealth that size starts a lineage' :
      door === 'C' ?
      '[Heritage] the ' + famName + ' line is founded — a home, a name, and the standing to keep both' :
      '[Heritage] the ' + famName + ' line is founded — the family earned the ledger';
    for (var f1 = 0; f1 < memberRows.length; f1++) {
      memberRows[f1][iLin] = newLin;
      var fLife = String(memberRows[f1][iLife] || '');
      if (fLife.indexOf(stamp + ' — [Heritage] the ' + famName + ' line is founded') < 0) {
        memberRows[f1][iLife] = (fLife ? fLife + '\n' : '') + stamp + ' — ' + foundLife;
      }
    }
    ctx.ledger.dirty = true;
    results.founded++;
    foundedLines.push({ lineageId: newLin, family: famName, door: door, members: memberRows.length });
    ctx.summary.storyHooks = ctx.summary.storyHooks || [];
    ctx.summary.storyHooks.push({
      hookType: 'HERITAGE_FOUNDED', severity: 4, priority: 4,
      description: 'The ' + famName + ' family line (' + newLin + ') entered the heritage ledger via ' +
        (door === 'B' ? 'apex wealth' :
         door === 'C' ? 'an owned home in ' + String(memberRows[0][iHood] || 'Oakland') + ' and the money to be old money' :
         memberRows.length + ' on-camera members and a seven-figure balance'),
      cycleGenerated: cycle, neighborhood: String(memberRows[0][iHood] || ''), domain: 'COMMUNITY',
      text: 'The ' + famName + ' line is founded'
    });
    return newLin;
  };

  // Door A — scan the on-camera family registry. A unit qualifies only when
  // NO member already carries a line (families with a line grow via lived
  // events above, never re-found).
  var famSheet = ss.getSheetByName('Family_Relationships');
  if (famSheet) {
    var fv = famSheet.getDataRange().getValues();
    var fh = fv[0];
    var fStatus = fh.indexOf('Status');
    var claimed = {}; // popId -> true once counted into a founded unit this cycle
    for (var fr = 1; fr < fv.length; fr++) {
      if (fStatus >= 0 && String(fv[fr][fStatus] || '').toLowerCase() !== 'active') continue;
      var unit = [];
      var anyLined = false;
      for (var fc = 0; fc < fv[fr].length; fc++) {
        var mpid = popIdOf(fv[fr][fc]);
        if (!mpid || claimed[mpid]) continue;
        var mrow = rowByPop[mpid];
        if (!mrow || !living(mrow)) continue;
        if (String(mrow[iLin] || '').trim()) { anyLined = true; break; }
        unit.push(mrow);
      }
      if (anyLined || unit.length < HERITAGE_DOOR_A_MEMBERS) continue;
      var unitNW = 0;
      for (var u0 = 0; u0 < unit.length; u0++) unitNW += nwOf(unit[u0]);
      if (unitNW < HERITAGE_DOOR_A_NETWORTH) continue;
      // Display name: most common surname in the unit (ties -> elder's).
      var surCount = {};
      for (var u1 = 0; u1 < unit.length; u1++) {
        var sn = String(unit[u1][iLast] || '').trim();
        if (sn) surCount[sn] = (surCount[sn] || 0) + 1;
      }
      var famName = '', famBest = 0;
      for (var snKey in surCount) {
        if (surCount[snKey] > famBest) { famBest = surCount[snKey]; famName = snKey; }
      }
      if (!famName) continue;
      foundLine_(unit, famName, 'A');
      for (var u2 = 0; u2 < unit.length; u2++) claimed[String(unit[u2][iPop]).trim()] = true;
    }
  }

  // Door B — apex wealth founds solo. The heritage row is the enabler: the
  // marriage, the kids, the business follow from being on it.
  for (var r3 = 0; r3 < rows.length; r3++) {
    var bRow = rows[r3];
    if (!bRow || !bRow[iPop] || !living(bRow)) continue;
    if (String(bRow[iLin] || '').trim()) continue;
    if (nwOf(bRow) < HERITAGE_DOOR_B_NETWORTH) continue;
    var bName = String(bRow[iLast] || '').trim();
    if (!bName) continue;
    foundLine_([bRow], bName, 'B');
  }

  var ownedHomePops = {}; // engine.156: popId -> true when the citizen lives in an active owned household
  // Door C — engine.155 (S413): the household door. An OWNED, active household
  // with no member on a line founds when the balance clears the bar — $50M,
  // alone or combined (builder: heritage is money, no Tier gate). Every living
  // member joins. After A and B, so apex cash still founds by B.
  var hhSheetC = ss.getSheetByName('Household_Ledger');
  if (hhSheetC && hhSheetC.getLastRow() >= 2) {
    var cv = hhSheetC.getDataRange().getValues();
    var ch = cv[0];
    var cMem = ch.indexOf('Members'), cType = ch.indexOf('HousingType'), cStat = ch.indexOf('Status');
    var iTierC = idx('Tier');
    if (cMem >= 0 && cType >= 0) {
      var claimedC = {};
      for (var cr = 1; cr < cv.length; cr++) {
        // engine.156: every member of an active OWNED household — the revival check reads it below
        if ((cStat < 0 || String(cv[cr][cStat] || '').toLowerCase() === 'active') &&
            String(cv[cr][cType] || '').toLowerCase() === 'owned') {
          var oIds = [];
          try { oIds = JSON.parse(String(cv[cr][cMem] || '[]')); } catch (e) { oIds = []; }
          for (var oi = 0; oi < oIds.length; oi++) { var opid = popIdOf(oIds[oi]); if (opid) ownedHomePops[opid] = true; }
        }
        if (cStat >= 0 && String(cv[cr][cStat] || '').toLowerCase() !== 'active') continue;
        if (String(cv[cr][cType] || '').toLowerCase() !== 'owned') continue;
        var cIds = [];
        try { cIds = JSON.parse(String(cv[cr][cMem] || '[]')); } catch (e) { cIds = []; }
        var unitC = [], linedC = false, bestTier = 99;
        for (var ci = 0; ci < cIds.length; ci++) {
          var cpid = popIdOf(cIds[ci]);
          if (!cpid || claimedC[cpid]) continue;
          var crow = rowByPop[cpid];
          if (!crow || !living(crow)) continue;
          if (String(crow[iLin] || '').trim()) { linedC = true; break; }
          unitC.push(crow);
          var ct = Math.round(Number(crow[iTierC])) || 4;
          if (ct >= 1 && ct < bestTier) bestTier = ct; // read for the hook text only — Tier no longer gates (builder ruling 2026-09-03)
        }
        if (linedC || !unitC.length) continue;
        var unitNWC = 0;
        for (var cn = 0; cn < unitC.length; cn++) unitNWC += nwOf(unitC[cn]);
        if (unitNWC < (unitC.length === 1 ? HERITAGE_DOOR_C_SOLO_NETWORTH : HERITAGE_DOOR_C_FAMILY_NETWORTH)) continue;
        var surC = {};
        for (var cs = 0; cs < unitC.length; cs++) {
          var snC = String(unitC[cs][iLast] || '').trim();
          if (snC) surC[snC] = (surC[snC] || 0) + 1;
        }
        var famC = '', bestC = 0;
        for (var skC in surC) { if (surC[skC] > bestC) { bestC = surC[skC]; famC = skC; } }
        if (!famC) continue;
        foundLine_(unitC, famC, 'C');
        for (var cc = 0; cc < unitC.length; cc++) claimedC[String(unitC[cc][iPop]).trim()] = true;
      }
    }
  }

  // ── aggregates + score accrual + tier promotion + tier unlocks ──
  var membersByLine = {};
  var archivedPop = {}; // engine.90: members served from Citizen_Archive this cycle
  for (var r4 = 0; r4 < rows.length; r4++) {
    var mRow = rows[r4];
    if (!mRow || !mRow[iPop]) continue;
    var ml = String(mRow[iLin] || '').trim();
    if (ml && lines[ml]) (membersByLine[ml] = membersByLine[ml] || []).push(mRow);
  }
  for (var linA in lines) {
    if (!lines.hasOwnProperty(linA)) continue;
    var listed = [];
    try { listed = JSON.parse(String(lines[linA][hMem] || '[]')); } catch (e) { listed = []; }
    if (!listed || !listed.length) continue;
    for (var la = 0; la < listed.length; la++) {
      var lpid = popIdOf(listed[la]);
      if (!lpid || rowByPop[lpid]) continue;
      var arcM = archivedByPop[lpid.toUpperCase()];
      if (arcM) {
        archivedPop[lpid] = true;
        results.archivedMembers++;
        (membersByLine[linA] = membersByLine[linA] || []).push(arcM.row);
      } else {
        results.membersUnresolved++;
        Logger.log('updateHeritage_ engine.90: ' + linA + ' lists ' + lpid + ' but it is on neither Simulation_Ledger nor Citizen_Archive — dropped from MembersList');
      }
    }
  }

  // engine.156: one Business_Ledger read per cycle — (a) the active BIZ_ID set
  // (a heritage-minted storefront that closed — engine.96 T7 → Business_Archive —
  // drops off BusinessesOwned on its own and re-opens the roll slot), (b) every
  // active row a LIVING member owns through the same Key_Personnel resolver the
  // owner's draw uses (Civis Systems and the Oaks count for Varek), (c) the
  // BIZ-ID high-water scan the roll needs. Missing tab: no ownership signal, no
  // mint (as before).
  var bizData = null, bizActiveIds = {}, bizOwnedByPop = {};
  var bizSheet0 = ss.getSheetByName('Business_Ledger');
  if (bizSheet0 && bizSheet0.getLastRow() >= 2) bizData = bizSheet0.getDataRange().getValues();
  if (bizData && bizData.length > 1) {
    var bh0 = bizData[0];
    var bId0 = bh0.indexOf('BIZ_ID') >= 0 ? bh0.indexOf('BIZ_ID') : 0, bKP0 = bh0.indexOf('Key_Personnel');
    var rowByPopLiving = {}, rowByNameLiving = {};
    for (var rl = 0; rl < rows.length; rl++) {
      var lrow = rows[rl];
      if (!lrow || !lrow[iPop] || !living(lrow)) continue;
      rowByPopLiving[String(lrow[iPop]).trim()] = lrow;
      var lkey = ownerNameKey_((lrow[iFirst] || '') + ' ' + (lrow[iLast] || ''));
      if (lkey && !rowByNameLiving[lkey]) rowByNameLiving[lkey] = lrow;
    }
    for (var bz = 1; bz < bizData.length; bz++) {
      var bzId = String(bizData[bz][bId0] || '').trim();
      if (!bzId) continue;
      bizActiveIds[bzId] = true;
      if (bKP0 < 0) continue;
      var bzEntries = parseKeyPersonnelOwners_(bizData[bz][bKP0]);
      for (var be = 0; be < bzEntries.length; be++) {
        if (!bzEntries[be].owner) continue;
        var bzRow = resolveOwnerRow_(bzEntries[be], rowByPopLiving, rowByNameLiving);
        if (!bzRow) continue;
        var bzPop = String(bzRow[iPop]).trim();
        (bizOwnedByPop[bzPop] = bizOwnedByPop[bzPop] || []).push(bzId);
      }
    }
  }
  // engine.156: living members holding a Civic_Office_Ledger seat in scandal this cycle (last cycle's committed status)
  var scandalPops = {};
  var coSheet = ss.getSheetByName('Civic_Office_Ledger');
  if (coSheet && coSheet.getLastRow() >= 2) {
    var cov = coSheet.getDataRange().getValues();
    var coP = cov[0].indexOf('PopId'), coS = cov[0].indexOf('Status');
    if (coP >= 0 && coS >= 0) {
      for (var co = 1; co < cov.length; co++) {
        if (String(cov[co][coS] || '').toLowerCase() !== 'scandal') continue;
        var coPid = popIdOf(cov[co][coP]);
        if (coPid) scandalPops[coPid] = true;
      }
    }
  }

  var outRows = [];
  // Lazy BIZ-ID max scan over the one read above (only when a line's roll
  // hits); shared counter so same-cycle multi-founding can't collide ids.
  var nextBizNum = null;
  var promotedLines = [], demotedLines = [], dormantLines = [], revivedLines = [], businessesOpened = [], dynasties = [];
  var lineByPop = {}; // popId -> {lineageId, tier} for same-cycle phase-5 consumers
  for (var linId in lines) {
    if (!lines.hasOwnProperty(linId)) continue;
    var hl = lines[linId];
    var members = membersByLine[linId] || [];
    var livingN = 0, totalNW = 0, civ = 0, fame = 0, scandal = 0, maxLivingNW = 0, anyOwnedHome = false;
    var memberIds = [];
    var memberSet = {};
    var ownedBizSet = {}, ownedBizCount = 0; // engine.156: active rows a living member owns
    for (var m2 = 0; m2 < members.length; m2++) {
      var mr = members[m2];
      var mid = String(mr[iPop]).trim();
      memberIds.push(mid);
      memberSet[mid] = true;
      if (!living(mr) || archivedPop[mid]) continue; // engine.90: off the ledger is never living here, whatever the snapshot's Status
      livingN++;
      var mNW = nwOf(mr);
      totalNW += mNW;
      if (mNW > maxLivingNW) maxLivingNW = mNW;
      if (String(mr[iCiv] || '').toLowerCase() === 'yes') civ++;
      if ((Number(mr[iUsage]) || 0) >= 5) fame++;
      if (scandalPops[mid]) scandal++;
      if (ownedHomePops[mid]) anyOwnedHome = true;
      var ownedIds = bizOwnedByPop[mid] || [];
      for (var ob = 0; ob < ownedIds.length; ob++) {
        if (!ownedBizSet[ownedIds[ob]]) { ownedBizSet[ownedIds[ob]] = true; ownedBizCount++; }
      }
    }
    // Generations: longest parent->child chain inside the line.
    var genMemo = {};
    var genDepth = function(pid, seen) {
      if (genMemo[pid] !== undefined) return genMemo[pid];
      if (seen[pid]) return 1;
      seen[pid] = true;
      var kids = [];
      try { kids = JSON.parse(String((rowOrArchived(pid) || [])[iChildren] || '[]')); } catch (e) { kids = []; }
      var best = 0;
      for (var g = 0; g < kids.length; g++) {
        var kid = popIdOf(kids[g]);
        if (kid && memberSet[kid]) best = Math.max(best, genDepth(kid, seen));
      }
      delete seen[pid];
      genMemo[pid] = 1 + best;
      return genMemo[pid];
    };
    var generations = 1;
    for (var m3 = 0; m3 < memberIds.length; m3++) {
      generations = Math.max(generations, genDepth(memberIds[m3], {}));
    }

    // engine.65 T2: HomesOwned accrues from this cycle's purchases (Step 6
    // publishes S.homesPurchasedByLine before Step 7 runs). A sale takes the
    // home back off the line the same cycle (2026-09-23, kimi — the accrual
    // was a one-way ratchet: homes lost to dissolution counted forever).
    var homes = (Number(hl[hHomes]) || 0) +
      ((ctx.summary.homesPurchasedByLine && ctx.summary.homesPurchasedByLine[linId]) || 0) -
      ((ctx.summary.homesSoldByLine && ctx.summary.homesSoldByLine[linId]) || 0);
    if (homes < 0) homes = 0;
    hl[hHomes] = homes;
    var bizList = [];
    try { bizList = JSON.parse(String(hl[hBiz] || '[]')); } catch (e) { bizList = []; }
    // engine.156: the heritage-minted list keeps only rows still on the
    // Business_Ledger (a closure drops out; the roll slot re-opens) and
    // BusinessesOwned counts those ∪ what the living members own outright.
    if (bizData) {
      var bizKept = [];
      for (var bk = 0; bk < bizList.length; bk++) if (bizActiveIds[String(bizList[bk])]) bizKept.push(bizList[bk]);
      bizList = bizKept;
    }
    var bizCount = bizList.length;
    for (var bk2 = 0; bk2 < bizList.length; bk2++) if (ownedBizSet[String(bizList[bk2])]) ownedBizCount--; // a minted storefront the staker also owns by Key_Personnel counts once
    bizCount += Math.max(0, ownedBizCount);
    hl[hBiz] = JSON.stringify(bizList);

    // ── engine.156: STANDING (what the family holds now) + TENURE (how long) ──
    var st = heritageStanding_(totalNW, generations, civ, fame, bizCount, homes, scandal);
    var standing = st.standing;
    var wasDormant = String(hl[hStat] || '').toLowerCase() === 'dormant';
    var oldTier = String(hl[hTier] || '');           // blank while dormant
    var peakTier = String(hl[hPeak] || '') || oldTier || 'Founding';
    var tenure = (hl[hTen] === '' || hl[hTen] === null || hl[hTen] === undefined) ?
      Math.max(0, cycle - (Number(hl[hFounded]) || cycle) - 1) :   // first stamp on a pre-engine.156 row: completed cycles since founding (the +1 below makes it cycle − founded)
      (Number(hl[hTen]) || 0);
    var tierTen = Number(hl[hTierTen]) || 0;
    var emptyC = Number(hl[hEmpty]) || 0, lowC = Number(hl[hLow]) || 0;
    var status = wasDormant ? 'dormant' : 'active';
    var newTier = '';
    var lineEvent = null, dormantWhy = '';
    if (wasDormant) {
      // Revival: the line's OWN living members clear a door again (the door
      // loops skip anyone who already carries a LineageId, so this is the
      // only way back). The name comes back; the tenure does not.
      var revive = livingN > 0 && (
        maxLivingNW >= HERITAGE_DOOR_B_NETWORTH ||
        (livingN >= HERITAGE_DOOR_A_MEMBERS && totalNW >= HERITAGE_DOOR_A_NETWORTH) ||
        (anyOwnedHome && totalNW >= HERITAGE_DOOR_C_SOLO_NETWORTH));
      if (revive) {
        status = 'active'; newTier = heritageTierFor_(standing);
        tenure = 0; tierTen = 0; emptyC = 0; lowC = 0; hl[hDorm] = '';
        lineEvent = 'revived';
      }
    } else {
      emptyC = livingN === 0 ? emptyC + 1 : 0;
      lowC = (standing < HERITAGE_LOW_STANDING && heritageRank_(peakTier) >= 1) ? lowC + 1 : 0; // only a line that was ever Established can lose the money that made it
      if (emptyC >= HERITAGE_EMPTY_CYCLES || lowC >= HERITAGE_LOW_CYCLES) {
        status = 'dormant'; newTier = ''; hl[hDorm] = cycle;
        lineEvent = 'dormant'; dormantWhy = emptyC >= HERITAGE_EMPTY_CYCLES ? 'empty' : 'low';
      } else {
        newTier = heritageTierFor_(standing);
        if ((Number(hl[hFounded]) || cycle) < cycle) tenure += 1; // a completed cycle on the ledger
        tierTen = (oldTier && newTier === oldTier) ? tierTen + 1 : 0;
        if (oldTier && heritageRank_(newTier) > heritageRank_(oldTier)) lineEvent = 'rise';
        else if (oldTier && heritageRank_(newTier) < heritageRank_(oldTier)) lineEvent = 'fall';
      }
    }
    if (newTier && heritageRank_(newTier) > heritageRank_(peakTier)) peakTier = newTier;
    var score = standing; // the Dynasty cultural row below reads it

    hl[hName] = hl[hName] || '';
    hl[hGen] = generations;
    hl[hLiving] = livingN;
    hl[hMem] = JSON.stringify(memberIds.sort());
    hl[hScore] = standing;
    hl[hTier] = newTier;
    hl[hNW] = totalNW;
    hl[hCiv] = civ;
    hl[hFame] = fame;
    hl[hUpd] = cycle;
    hl[hTen] = tenure;
    hl[hTierTen] = tierTen;
    hl[hPeak] = peakTier;
    hl[hStat] = status;
    hl[hEmpty] = emptyC;
    hl[hLow] = lowC;

    if (status === 'active') {
      for (var m5 = 0; m5 < memberIds.length; m5++) {
        lineByPop[memberIds[m5]] = { lineageId: linId, tier: newTier };
      }
    }

    // ── tier unlock: the business roll. An Established+ line with an open
    // slot ROLLS for a storefront — odds scale with tier, dice still speak.
    // Real capital, real stake: the wealthiest living member stakes 20% of
    // their NetWorth (min $50k, needs $100k+). Business lands in
    // Business_Ledger via write-intent (Phase 10 commits); runCareerEngine's
    // live pool picks it up next cycle, so the family firm starts hiring.
    // engine.308: the slot gate counts what the standing counts (bizCount —
    // minted ∪ every firm a living member owns), the cap grows with the living
    // family, and a line opens at most once per HERITAGE_BIZ_COOLDOWN cycles.
    // A blank LastBizOpenedCycle is seeded once from the members' own
    // `[Heritage] opened` stamps; a line with none has no clock running.
    var lastOpen = (hl[hLastOpen] === '' || hl[hLastOpen] === null || hl[hLastOpen] === undefined) ? null : Number(hl[hLastOpen]);
    if (lastOpen === null || isNaN(lastOpen)) {
      lastOpen = null;
      for (var lo = 0; lo < memberIds.length; lo++) {
        var loRow = rowOrArchived(memberIds[lo]);
        var loC = loRow ? heritageLastOpenedFromLife_(loRow[iLife]) : null;
        if (loC !== null && (lastOpen === null || loC > lastOpen)) lastOpen = loC;
      }
      if (lastOpen !== null) hl[hLastOpen] = lastOpen;
    }
    var bizCfg = status === 'active' ? HERITAGE_BIZ_ROLL[newTier] : null; // engine.156: a dormant line rolls nothing
    var lineCap = bizCfg ? heritageLineBizCap_(livingN, newTier) : 0;
    var cooled = lastOpen === null || cycle - lastOpen >= HERITAGE_BIZ_COOLDOWN;
    // engine.308: a citizen at HERITAGE_BIZ_CITIZEN_CAP firms (owned or founded, by Key_Personnel) never stakes
    var ownedN = function (row) {
      var ids = bizOwnedByPop[String(row[iPop]).trim()] || [], seenB = {}, n = 0;
      for (var oi = 0; oi < ids.length; oi++) if (!seenB[ids[oi]]) { seenB[ids[oi]] = true; n++; }
      return n;
    };
    if (bizCfg && bizCount < lineCap && cooled && rng() < bizCfg.p) {
      // engine.413 Leg 1 (agy 12-18 #6): a child under 5 founds no storefront — not the champion, not a challenger
      var tooYoung413 = function (row) {
        return (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, row, ctx.ledger && ctx.ledger.headers)) ||
          // engine.413 Leg 2 (agy 12-18 diff review): nor does a minor — founding a business is something an adult does
          (Number(ctx && ctx.config && ctx.config.youthTextureOnlyOn) === 1 && rowUnderAdultTextureAge_(ctx, row, ctx.ledger && ctx.ledger.headers));
      };
      var stakePop = null, stakeRow = null, stakeNW = 0;
      for (var s1 = 0; s1 < members.length; s1++) {
        var sRow = members[s1];
        if (!living(sRow) || ownedN(sRow) >= HERITAGE_BIZ_CITIZEN_CAP || tooYoung413(sRow)) continue;
        var sNW = nwOf(sRow);
        if (sNW > stakeNW) { stakeNW = sNW; stakeRow = sRow; stakePop = String(sRow[iPop]).trim(); }
      }
      // engine.179 (S438): wealth is the FLOOR, not the pick — every living member over
      // $100k contests the stake on drive + integrity, wealthiest as the first champion,
      // challengers in POPID order. A rich idle heir can lose the storefront to a driven cousin.
      if (stakeRow && stakeNW >= 100000 && typeof contestRoll_ === 'function') {
        var iDialH = idx('DialState');
        var challengers = [];
        for (var s2 = 0; s2 < members.length; s2++) {
          var cRow = members[s2];
          if (cRow === stakeRow || !living(cRow) || nwOf(cRow) < 100000 || ownedN(cRow) >= HERITAGE_BIZ_CITIZEN_CAP || tooYoung413(cRow)) continue;
          challengers.push(cRow);
        }
        challengers.sort(function (a, b) { return String(a[iPop]) < String(b[iPop]) ? -1 : 1; });
        var champTerms = function (row) {
          var gb = (iDialH >= 0 && typeof getCitizenDialBands_ === 'function') ? getCitizenDialBands_(ctx, String(row[iPop]).trim(), row[iDialH] || '') : null;
          return { drive: gb ? gb.pos.drive : 0, integrity: gb ? gb.pos.integrity : 0 };
        };
        for (var ch = 0; ch < challengers.length; ch++) {
          var crH = contestRoll_(ctx.summary, rng, champTerms(stakeRow), champTerms(challengers[ch]), 'heritage-stake', String(stakeRow[iPop]), String(challengers[ch][iPop]));
          if (!crH.aWins) { stakeRow = challengers[ch]; stakeNW = nwOf(stakeRow); stakePop = String(stakeRow[iPop]).trim(); }
        }
      }
      if (stakeRow && stakeNW >= 100000) {
        if (nextBizNum === null) {
          if (bizData) {
            nextBizNum = 1;
            for (var b1 = 1; b1 < bizData.length; b1++) {
              var bm = /^BIZ-(\d+)$/.exec(String(bizData[b1][0] || '').trim());
              if (bm && +bm[1] >= nextBizNum) nextBizNum = +bm[1] + 1;
            }
          }
          // engine.96 allocator contract: next = max(highWater, activeMax)+1.
          // The active scan alone breaks once rows move to Business_Archive;
          // the World_Config mark (via loadConfig_/ctx.config) is monotonic
          // over every ID that was ever active. Write-back after the lineage
          // loop; a lost write heals next run via this same active scan.
          if (nextBizNum !== null) {
            var bizHW = Number(ctx.config && ctx.config.bizIdHighWater);
            if (!isNaN(bizHW) && bizHW + 1 > nextBizNum) nextBizNum = bizHW + 1;
          }
        }
        if (nextBizNum !== null) {
          // engine.96 Task 11 (S413, builder's four questions): the business is
          // born in the FAMILY'S FIELD (the members' SkillTags/roles; the staker's
          // hood as the fallback), at the class's mint size, with capital capped
          // at a year of the class's revenue — a start-up starts small; the
          // lifecycle (Tasks 5–7) decides if it lives. The old roll hashed the
          // lineage id onto a six-flavor list and priced revenue at 4× the stake.
          var bizNbhd = String(stakeRow[iHood] || '') || 'Downtown';
          var fieldPick = heritageBusinessField_(ctx, members, stakeRow, iTagsH, iRoleH, bizNbhd, rng()); // one seeded draw: the family's trades and the hood's market, weighted
          var birth = heritageBusinessBirth_(fieldPick.field, String(hl[hName]), stakeNW);
          var capital = birth.capital;
          var bizId = 'BIZ-' + String(nextBizNum++).padStart(5, '0');
          var bizName = birth.name;
          stakeRow[iNW] = stakeNW - capital;
          ctx.ledger.dirty = true;
          queueAppendIntent_(ctx, 'Business_Ledger',
            [bizId, bizName, birth.sector, bizNbhd, birth.emp, birth.sal, birth.revenue, birth.growth,
             stakePop + ' ' + String(stakeRow[iFirst] || '') + ' ' + String(stakeRow[iLast] || '') + ' (founder)'],
            'engine.65 heritage business roll (' + linId + ') — engine.96 T11 birth in the family\'s field (' + fieldPick.field + ', ' + fieldPick.source + ')', 'COMMUNITY', 70);
          bizList.push(bizId);
          hl[hBiz] = JSON.stringify(bizList);
          hl[hLastOpen] = cycle; // engine.308: the cooldown clock starts
          (bizOwnedByPop[stakePop] = bizOwnedByPop[stakePop] || []).push(bizId); // the staker's own count this cycle
          var openLife = String(stakeRow[iLife] || '');
          if (openLife.indexOf(stamp + ' — [Heritage] opened') < 0) {
            stakeRow[iLife] = (openLife ? openLife + '\n' : '') + stamp +
              ' — [Heritage] opened ' + bizName + ' in ' + bizNbhd + ' — the family has a storefront now';
          }
          ctx.summary.storyHooks = ctx.summary.storyHooks || [];
          ctx.summary.storyHooks.push({
            hookType: 'HERITAGE_BUSINESS_OPENING', severity: 4, priority: 4,
            description: 'The ' + String(hl[hName]) + ' family (' + newTier + ' line) opened ' + bizName +
              ' in ' + bizNbhd + ' — $' + capital + ' of family capital staked by ' + stakePop + ' (' + fieldPick.field + ')',
            cycleGenerated: cycle, neighborhood: bizNbhd, domain: 'COMMUNITY',
            text: 'The ' + String(hl[hName]) + ' family opened ' + bizName
          });
          businessesOpened.push({ lineageId: linId, family: String(hl[hName]), bizId: bizId, name: bizName, neighborhood: bizNbhd });
          results.businessesOpened++;
        }
      }
    }

    // engine.156: a tier is an event the family lives, up or down — one line
    // per living member, one [Heritage] line per member per cycle.
    var famNameE = String(hl[hName] || linId);
    var lifeAll_ = function(lineText) {
      for (var mE = 0; mE < members.length; mE++) {
        var eRow = members[mE];
        if (!living(eRow)) continue;
        var eStr = String(eRow[iLife] || '');
        if (eStr.indexOf(stamp + ' — [Heritage]') >= 0) continue;
        eRow[iLife] = (eStr ? eStr + '\n' : '') + stamp + ' — ' + lineText;
        ctx.ledger.dirty = true;
      }
    };
    if (lineEvent === 'fall') {
      results.demoted++;
      demotedLines.push({ lineageId: linId, family: famNameE, from: oldTier, tier: newTier });
      lifeAll_('[Heritage] the ' + famNameE + ' line stepped down — ' + newTier + ' now');
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      ctx.summary.storyHooks.push({
        hookType: 'HERITAGE_FALL', severity: 5, priority: 5,
        description: 'The ' + famNameE + ' family line (' + linId + ') stepped down from ' + oldTier + ' to ' + newTier +
          ' — standing ' + standing + ' on $' + totalNW + ' held, ' + bizCount + ' business' + (bizCount === 1 ? '' : 'es') +
          ', ' + homes + ' home' + (homes === 1 ? '' : 's') + (scandal ? ', ' + scandal + ' in scandal' : '') +
          '; ' + tenure + ' cycles on the ledger, peak ' + peakTier,
        cycleGenerated: cycle, neighborhood: '', domain: 'COMMUNITY',
        text: 'The ' + famNameE + ' line stepped down'
      });
    } else if (lineEvent === 'dormant') {
      results.dormant++;
      dormantLines.push({ lineageId: linId, family: famNameE, why: dormantWhy, peak: peakTier });
      if (dormantWhy === 'low') lifeAll_('[Heritage] the ' + famNameE + ' line went dormant — the money that made it is gone');
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      ctx.summary.storyHooks.push({
        hookType: 'HERITAGE_DORMANT', severity: 6, priority: 6,
        description: 'The ' + famNameE + ' family line (' + linId + ') went dormant — ' +
          (dormantWhy === 'empty' ? 'no living member for ' + HERITAGE_EMPTY_CYCLES + ' cycles' :
            'standing under ' + HERITAGE_LOW_STANDING + ' for ' + HERITAGE_LOW_CYCLES + ' cycles') +
          '; peak ' + peakTier + ', founded C' + (Number(hl[hFounded]) || '?'),
        cycleGenerated: cycle, neighborhood: '', domain: 'COMMUNITY',
        text: 'The ' + famNameE + ' line went dormant'
      });
    } else if (lineEvent === 'revived') {
      results.revived++;
      var reviver = null, rNW = -1;
      for (var rv = 0; rv < members.length; rv++) {
        if (!living(members[rv])) continue;
        var rvNW = nwOf(members[rv]);
        if (rvNW > rNW) { rNW = rvNW; reviver = members[rv]; }
      }
      var reviverName = reviver ? (String(reviver[iFirst] || '') + ' ' + String(reviver[iLast] || '')).trim() : 'a descendant';
      revivedLines.push({ lineageId: linId, family: famNameE, tier: newTier, by: reviver ? String(reviver[iPop]).trim() : '' });
      lifeAll_('[Heritage] the ' + famNameE + ' line revived — ' + reviverName + ' brought the name back');
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      ctx.summary.storyHooks.push({
        hookType: 'HERITAGE_REVIVED', severity: 5, priority: 5,
        description: 'The ' + famNameE + ' family line (' + linId + ') revived at ' + newTier + ' — ' + reviverName +
          ' cleared the door again on $' + totalNW + ' held; peak ' + peakTier + ', dormant since C' + String(hl[hDorm] || '?'),
        cycleGenerated: cycle, neighborhood: String(reviver ? reviver[iHood] || '' : ''), domain: 'COMMUNITY',
        text: 'The ' + famNameE + ' line revived'
      });
      hl[hDorm] = '';
    }
    if (lineEvent === 'rise') {
      results.promoted++;
      promotedLines.push({ lineageId: linId, family: String(hl[hName] || linId), tier: newTier });
      var famNameP = String(hl[hName] || linId);
      var promoLine = newTier === 'Dynasty' ?
        '[Heritage] the ' + famNameP + ' name now belongs to Oakland itself — a dynasty by any measure' :
        newTier === 'Prominent' ?
        '[Heritage] doors open when the ' + famNameP + ' name is spoken — the line is prominent now' :
        '[Heritage] the ' + famNameP + ' line has roots deep enough to notice — established';
      for (var m4 = 0; m4 < members.length; m4++) {
        var pRow = members[m4];
        if (!living(pRow)) continue;
        var lifeStr = String(pRow[iLife] || '');
        if (lifeStr.indexOf(stamp + ' — [Heritage]') >= 0) continue;
        pRow[iLife] = (lifeStr ? lifeStr + '\n' : '') + stamp + ' — ' + promoLine;
      }
      ctx.ledger.dirty = true;
      if (heritageRank_(newTier) >= 2) { // Prominent+ reaches the newsroom
        ctx.summary.storyHooks = ctx.summary.storyHooks || [];
        ctx.summary.storyHooks.push({
          hookType: newTier === 'Dynasty' ? 'HERITAGE_DYNASTY' : 'HERITAGE_PROMINENT',
          severity: newTier === 'Dynasty' ? 5 : 4,
          priority: newTier === 'Dynasty' ? 5 : 4,
          description: 'The ' + String(hl[hName]) + ' family line (' + linId + ') reached ' + newTier +
            ' — ' + livingN + ' living members across ' + generations + ' generations, $' + totalNW + ' held',
          cycleGenerated: cycle, neighborhood: '', domain: 'COMMUNITY',
          text: 'The ' + String(hl[hName]) + ' line reached ' + newTier
        });
        // A Dynasty becomes a cultural institution — Cultural_Ledger row
        // (intent path; CUL-id deterministic per line so re-promotion can't
        // duplicate: the [Heritage] guard above already gates, this is belt).
        if (newTier === 'Dynasty') {
          var wealthiest = null, wNW = -1;
          for (var w1 = 0; w1 < members.length; w1++) {
            if (!living(members[w1])) continue;
            var wv = nwOf(members[w1]);
            if (wv > wNW) { wNW = wv; wealthiest = String(members[w1][iPop]).trim(); }
          }
          queueAppendIntent_(ctx, 'Cultural_Ledger',
            ['C' + cycle, 'CUL-' + heritageHash8_(linId), 'The ' + String(hl[hName]) + ' Family',
             'Institution', 'dynasty', 'Community', 'Active', wealthiest || '',
             cycle, cycle, 0, Math.round(score), 'rising', 'engine.65', 0, '', '', '', '', ''],
            'engine.65 dynasty cultural institution (' + linId + ')', 'COMMUNITY', 70);
          dynasties.push({ lineageId: linId, family: String(hl[hName]) });
        }
      }
    }
    outRows.push(hl);
    results.lines++;
  }

  // engine.96: persist the BIZ-ID high-water mark after the mint batch —
  // rides the cache write queue (same channel as cycleCount; commits at
  // Phase 10, skipped in dry-run). Monotonic: only raised, never lowered.
  // Absent key: loud log, no append — the cache layer has no append
  // primitive; the row is seeded at rollout and the Node-side helper
  // (lib/sheets.js setBizIdHighWater) self-seeds if it is ever deleted.
  if (results.businessesOpened > 0 && nextBizNum !== null) {
    var hwLastUsed = nextBizNum - 1;
    var hwCur = Number(ctx.config && ctx.config.bizIdHighWater);
    if (isNaN(hwCur) || hwLastUsed > hwCur) {
      var hwCached = ctx.cache.getData('World_Config');
      var hwRowNum = null;
      if (hwCached.exists) {
        for (var hwR = 1; hwR < hwCached.values.length; hwR++) {
          if ((hwCached.values[hwR][0] || '').toString().trim() === 'bizIdHighWater') { hwRowNum = hwR + 1; break; }
        }
      }
      if (hwRowNum) {
        ctx.cache.queueWrite('World_Config', hwRowNum, 2, hwLastUsed);
        ctx.config.bizIdHighWater = hwLastUsed;
      } else {
        Logger.log('updateHeritage_ engine.96 WARNING: World_Config bizIdHighWater row missing — mark NOT persisted this cycle (allocation stayed safe via active scan). Seed the row.');
      }
    }
  }

  // Deterministic order: by LIN id. Full-table rewrite (own tracking sheet).
  outRows.sort(function(a, b) { return String(a[hLin]) < String(b[hLin]) ? -1 : 1; });
  if (outRows.length) {
    hlSheet.getRange(2, 1, outRows.length, hh.length).setValues(outRows);
  }

  // Evening engines / phase-5+ consumers read the cycle's heritage signal here.
  ctx.summary.heritage = {
    lines: results.lines, joined: results.joined,
    founded: results.founded, promoted: results.promoted,
    demoted: results.demoted, dormant: results.dormant, revived: results.revived,
    foundedLines: foundedLines, promotedLines: promotedLines,
    demotedLines: demotedLines, dormantLines: dormantLines, revivedLines: revivedLines,
    businessesOpened: businessesOpened, dynasties: dynasties,
    lineByPop: lineByPop
  };

  Logger.log('updateHeritage_ engine.65: lines ' + results.lines + ', joined ' + results.joined +
    ', founded ' + results.founded + ' (' + foundedLines.map(function(f){return f.family + '/' + f.door;}).join(',') + ')' +
    ', promoted ' + results.promoted + ', demoted ' + results.demoted + ', dormant ' + results.dormant +
    ', revived ' + results.revived + ', biz ' + results.businessesOpened);
  return results;
}
