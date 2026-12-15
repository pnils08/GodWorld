/**
 * engine.55 GATE — intra-city relocation acceptance harness.
 *
 * Loads the REAL processNeighborhoodTrajectory_ + processMigrationTracking_
 * (whole-file, Apps Script global surface injected — same pattern as
 * scripts/engine32MultiCycle.test.js) and asserts:
 *
 *   A1  trajectory summary payload carries same-cycle rent/income (post-drift)
 *   A2  rent-burden signal — burden computed from MonthlyRent + income
 *       (RentBurdenPct never existed in the live sheet)
 *   A2b owners exempt from rent burden (S316 C129 fix)
 *   A2c live member income sum beats stale HouseholdIncome (S316 C129 fix)
 *   A10 MASS_EXODUS counts planning intent, not raw risk>=7 (S316 C129 fix)
 *   A3  pressure lane — planning household moves as one unit toward an
 *       affordable hood: every member row re-hooded, AN-AQ stamped
 *       (reason/destination/cycle), intent resets to staying, and the
 *       Household_Ledger row re-prices to the destination median rent
 *   A4  misfit lane — wealthy citizen in a cheap hood sorts up
 *       (reason=opportunity) with no displacement pressure
 *   A5  cap — many eligible units, at most RELOCATION.MAX_UNITS_PER_CYCLE move
 *   A6  nodes permanent — destinations only within canonical hood set;
 *       intent enum never leaves {staying, considering, planning-to-leave}
 *   A7  determinism — identical-seed runs produce byte-identical ledger +
 *       hook state
 *   A8  no-better-fit — unit stays put when no destination clears the
 *       MIN_SCORE_GAIN margin
 *   A9  split household (members in different hoods) is left alone
 *
 * Run: node scripts/migrationRelocation.test.js
 */

const fs = require('fs');
const path = require('path');

// --- Apps Script global surface ---
global.Logger = { log() {} };
// engine.176: the rent-collision pressure tag rides the migration risk walk
const DM_ = require('../utilities/citizenDialMap.js');
global.pressureBar_ = DM_.pressureBar_; global.emitPressureTag_ = DM_.emitPressureTag_; global.pressureText_ = DM_.pressureText_;
let rippleCalls = [];
global.recordHookRipple_ = (ctx, cls, hook, src) => { rippleCalls.push({ cls, hook, src }); };
let cellIntents = [];
global.queueCellIntent_ = (ctx, sheet, row, col, value, why, domain) => {
  cellIntents.push({ sheet, row, col, value, why, domain });
};
let appendIntents = [];
global.queueAppendIntent_ = (ctx, tab, row, why, domain, sev) => {
  appendIntents.push({ tab, row, why, domain, sev });
};

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// engine.148: the calendar file carries simYearOf_ — prepended so the year resolves as it does in the flat Apps Script namespace
const CAL_SRC = fs.readFileSync(path.resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8');
// engine.160: hoodRentFromIncome_ (the one hood rent rule) lives beside the Phase-2 loader.
const NS_SRC = fs.readFileSync(path.resolve(__dirname, '../phase02-world-state/loadNeighborhoodState.js'), 'utf8');
const UN_SRC = fs.readFileSync(path.resolve(__dirname, '../utilities/unemployment.js'), 'utf8'); // engine.390
const loadEngine = (rel, fnName) => {
  const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
  return new Function(CAL_SRC + '\n' + NS_SRC + '\n' + UN_SRC + '\n' + src + '\nreturn ' + fnName + ';')();
};
const processNeighborhoodTrajectory_ = loadEngine('../phase05-citizens/neighborhoodTrajectoryEngine.js', 'processNeighborhoodTrajectory_');
const hoodRentFromIncome_ = new Function(NS_SRC + '\nreturn hoodRentFromIncome_;')();
const processMigrationTracking_ = loadEngine('../phase05-citizens/migrationTrackingEngine.js', 'processMigrationTracking_');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

// ── engine.171: a hood may carry its own rent share ─────────────────────────
{
  const c = { config: { hoodRentShare: 0.30 } };
  assert('engine.171 no hood share → the World_Config share (0.30 × 120000 / 12 = 3000)', hoodRentFromIncome_(c, 120000) === 3000 && hoodRentFromIncome_(c, 120000, null) === 3000 && hoodRentFromIncome_(c, 120000, '') === 3000);
  assert('engine.171 a hood share overrides (0.24 → 2400; 0.40 → 4000)', hoodRentFromIncome_(c, 120000, 0.24) === 2400 && hoodRentFromIncome_(c, 120000, '0.40') === 4000);
  assert('engine.171 a nonsense share (0, 1.5, text) falls back to the default', hoodRentFromIncome_(c, 120000, 0) === 3000 && hoodRentFromIncome_(c, 120000, 1.5) === 3000 && hoodRentFromIncome_(c, 120000, 'x') === 3000);
  let threw = false; try { hoodRentFromIncome_({ config: {} }, 120000, 0.24); } catch (e) { threw = true; }
  assert('engine.171 the World_Config default is still required even when a hood share is given', threw);
}

// --- mock sheet infrastructure ---
function mockSheet(values) {
  const setCalls = [];
  return {
    _values: values,
    _setCalls: setCalls,
    getDataRange() { return { getValues: () => values.map(r => r.slice()) }; },
    getRange(row, col, nr, nc) {
      return {
        setValue(v) { setCalls.push({ row, col, v }); values[row - 1][col - 1] = v; },
        // engine.286 codex F1: updateHouseholdLedgerMove_ writes the whole row in one setValues
        setValues(vals) { for (let i = 0; i < (nr || 1); i++) for (let j = 0; j < (nc || 1); j++) { setCalls.push({ row: row + i, col: col + j, v: vals[i][j] }); values[row - 1 + i][col - 1 + j] = vals[i][j]; } }
      };
    }
  };
}
function mockSS(sheets) {
  return { getSheetByName: (n) => sheets[n] || null };
}

// --- fixtures ---
const NM_HEADER = ['Cycle', 'Neighborhood', 'Sentiment', 'RetailVitality', 'CrimeIndex',
  'EventAttractiveness', 'MigrationFlow', 'NeighborhoodTrajectory', 'TrajectoryMomentum',
  'TrajectoryStartCycle', 'HousingPressure', 'MedianIncome', 'MedianRent'];

// Divergent 4-hood city: Highgate booms (expensive), Lowmarket cheap+steady,
// Middleton median, Fadeside decays.
function nmValues() {
  return [
    NM_HEADER.slice(),
    // cyc hood        sent  retail crime event flow traj      mom start press income rent
    [200, 'Highgate',  0.95, 20,    0,    80,   3,  'growth',  7,  195,  6,   150000, 4500],
    [200, 'Lowmarket', 0.80, 10,    1,    30,   0,  'steady',  5,  190,  0,    45000, 1300],
    [200, 'Middleton', 0.80, 10,    1,    30,   0,  'steady',  5,  190,  1,    75000, 2200],
    [200, 'Fadeside',  0.60,  4,    3,    10,  -3,  'decay',   3,  195,  0,    60000, 2100]
  ];
}

const SL_HEADER = ['POPID', 'First', 'Last', 'Status', 'BirthYear', 'Neighborhood',
  'EducationLevel', 'HouseholdId', 'Income', 'DisplacementRisk', 'MigrationIntent',
  'MigrationReason', 'MigrationDestination', 'MigratedCycle', 'ReturnedCycle'];

function citizen(popid, first, last, hood, income, opts) {
  opts = opts || {};
  return [popid, first, last, opts.status || 'active', opts.birthYear || 2000, hood,
    opts.edu || 'bachelors', opts.hh || '', income, opts.risk || 0,
    opts.intent || 'staying', '', '', 0, 0];
}

const HH_HEADER = ['HouseholdId', 'HeadOfHousehold', 'HouseholdType', 'Members',
  'Neighborhood', 'HousingType', 'MonthlyRent', 'HousingCost', 'HouseholdIncome',
  'FormedCycle', 'DissolvedCycle', 'Status', 'CreatedAt', 'LastUpdated'];

function buildCtx(slRows, hhRows, rngFn, nmRows) {
  const sheets = {
    Neighborhood_Map: mockSheet(nmRows || nmValues()),
    Household_Ledger: mockSheet([HH_HEADER.slice()].concat(hhRows || []))
  };
  return {
    ss: mockSS(sheets),
    ledger: { headers: SL_HEADER.slice(), rows: slRows, dirty: false },
    summary: { cycleId: 200, storyHooks: [] },
    config: { cycleCount: 200, hoodRentShare: 0.30, relocationMaxShare: 0.05, dialFrictionRentBurden: 50, trajectoryCrimeBand: 0.05 }, // engine.356 band as seeded; engine.160 rent share; engine.161 the stampede guard
    rng: rngFn,
    now: '2041-06-01T00:00:00.000Z',
    _sheets: sheets
  };
}

function runBoth(ctx) {
  processNeighborhoodTrajectory_(ctx);   // populates ctx.summary.neighborhoodTrajectory
  processMigrationTracking_(ctx);        // risk -> intent -> relocation -> hooks
}

const col = (n) => SL_HEADER.indexOf(n);

// ═══ A1: trajectory summary carries same-cycle rent/income ═══════════════════
console.log('A1 trajectory summary payload rent/income');
{
  rippleCalls = []; cellIntents = [];
  const ctx = buildCtx([], [], mulberry32(1));
  processNeighborhoodTrajectory_(ctx);
  const t = ctx.summary.neighborhoodTrajectory;
  assert('payload exists for all 4 hoods', t && Object.keys(t).length === 4, JSON.stringify(Object.keys(t || {})));
  // engine.160: rent is the one hood rent rule — share × MedianIncome / 12 —
  // never the stored cell (Lowmarket's cell says 1300; the rule says 1125).
  assert('rent is the rule, not the cell', t.Lowmarket && t.Lowmarket.rent === Math.round(0.30 * 45000 / 12));
  assert('income present + numeric', t.Lowmarket && t.Lowmarket.income === 45000);
  // Highgate stays growth (score high) -> income drifts up; the rent in the
  // payload follows the POST-drift income through the rule, and the column is
  // rendered to the same number.
  assert('rent follows post-drift income', t.Highgate.rent === Math.round(0.30 * t.Highgate.income / 12),
    `rent ${t.Highgate.rent} vs income ${t.Highgate.income}`);
  const renders = cellIntents.filter(i => i.why === 'canon rent render');
  assert('every hood whose cell disagrees with the rule is rendered (4/4 fixtures disagree)', renders.length === 4, `${renders.length} renders`);
  const hg = renders.find(i => i.value === t.Highgate.rent);
  assert('Highgate render carries the payload rent', !!hg, JSON.stringify(renders.map(i => i.value)));
  assert('no rent drift intent survives', !cellIntents.some(i => i.why === 'trajectory rent drift'));
}

// ═══ A2: rent-burden fallback from MonthlyRent + HouseholdIncome ═════════════
console.log('A2 rent-burden fallback (no RentBurdenPct column)');
{
  rippleCalls = []; cellIntents = [];
  // Household paying 2600/mo on 40k/yr = 78% burden -> +4 +1 risk points.
  const hh = [['HH-T1', 'POP-1', 'family', '["POP-1"]', 'Middleton', 'rented', 2600, 0, 40000, 100, '', 'active', '', '']];
  const slA = [citizen('POP-1', 'Ana', 'Burden', 'Middleton', 40000, { hh: 'HH-T1', edu: 'bachelors', risk: 7 })];
  const slB = [citizen('POP-2', 'Bo', 'Free', 'Middleton', 40000, { edu: 'bachelors' })]; // same, no household
  const ctxA = buildCtx(slA, hh, () => 0.99); // rng 0.99 -> no moves, isolate risk
  const ctxB = buildCtx(slB, [], () => 0.99);
  runBoth(ctxA); runBoth(ctxB);
  const riskA = slA[0][col('DisplacementRisk')];
  const riskB = slB[0][col('DisplacementRisk')];
  // engine.411 (builder 2026-12-14: "Retire it"): the risk number is no longer written — the household's burden is
  // read (0.78) and drives its intent; the column keeps whatever it held
  assert('engine.411 the burden is read (0.78), the risk column not written (7 stays 7, 0 stays 0)', Math.abs((ctxA._unitBurden || {})['HH-T1'] - 0.78) < 0.005 && riskA === 7 && riskB === 0,
    `burden ${(ctxA._unitBurden || {})['HH-T1']} withHH ${riskA} vs without ${riskB}`);
}

// ═══ A2b: owners pay no rent burden ══════════════════════════════════════════
console.log('A2b owner household exempt from rent burden');
{
  rippleCalls = []; cellIntents = [];
  const hh = [['HH-T2', 'POP-3', 'family', '["POP-3"]', 'Middleton', 'owned', 2600, 0, 40000, 100, '', 'active', '', '']];
  const sl = [citizen('POP-3', 'Own', 'Er', 'Middleton', 40000, { hh: 'HH-T2', edu: 'bachelors' })];
  const ctx = buildCtx(sl, hh, () => 0.99);
  runBoth(ctx);
  // agy e411 #1: the risk column is no longer written, so the owner exemption is read off the burden and the intent
  assert('owner carries no rent burden and stays put', !((ctx._unitBurden || {})['HH-T2'] > 0) && /staying/i.test(String(sl[0][col('MigrationIntent')])),
    JSON.stringify(ctx._unitBurden) + ' ' + sl[0][col('MigrationIntent')]);
}

// ═══ A2c: stale ledger income ignored when live member income exists ═════════
console.log('A2c live member income beats stale HouseholdIncome');
{
  rippleCalls = []; cellIntents = [];
  // Ledger says 50k (formation-seeded), member actually earns 192k.
  // Rent 4204 rented: stale burden 101% (+5 risk); live burden 26% (0).
  const hh = [['HH-T3', 'POP-4', 'single', '["POP-4"]', 'Middleton', 'rented', 4204, 0, 50000, 100, '', 'active', '', '']];
  const sl = [citizen('POP-4', 'Ste', 'Phan', 'Middleton', 192245, { hh: 'HH-T3', edu: 'masters' })];
  const ctx = buildCtx(sl, hh, () => 0.99);
  runBoth(ctx);
  // agy e411 #1: live member income (192k) sets the burden (0.26), not the stale ledger 50k (1.01)
  assert('high earner not flagged off stale ledger income', Math.abs(((ctx._unitBurden || {})['HH-T3'] || 0) - 0.26) < 0.01 && /staying/i.test(String(sl[0][col('MigrationIntent')])),
    JSON.stringify(ctx._unitBurden) + ' ' + sl[0][col('MigrationIntent')]);
}

// ═══ A2d: savings buffer absorbs rent-burden risk (S316 wiring) ══════════════
console.log('A2d savings buffer suppresses burden risk');
{
  rippleCalls = []; cellIntents = [];
  // Same burdened renter twice: no savings vs 12+ months rent banked.
  const HH2 = HH_HEADER.concat(['HouseholdSavings']);
  const mkHH = (id, pop, savings) => {
    const r = ['' + id, pop, 'single', JSON.stringify([pop]), 'Middleton', 'rented', 2600, 0, 40000, 100, '', 'active', '', ''];
    r.push(savings);
    return r;
  };
  const slA = [citizen('POP-5', 'No', 'Buffer', 'Middleton', 40000, { hh: 'HH-B1', edu: 'masters' })];
  const slB = [citizen('POP-6', 'Fat', 'Buffer', 'Middleton', 40000, { hh: 'HH-B2', edu: 'masters' })];
  const mk = (sl, hhRow) => {
    const sheets = {
      Neighborhood_Map: mockSheet(nmValues()),
      Household_Ledger: mockSheet([HH2.slice(), hhRow])
    };
    return { ss: mockSS(sheets), ledger: { headers: SL_HEADER.slice(), rows: sl, dirty: false },
      summary: { cycleId: 200, storyHooks: [] }, config: { cycleCount: 200, hoodRentShare: 0.30, relocationMaxShare: 0.05, dialFrictionRentBurden: 50, trajectoryCrimeBand: 0.05 }, rng: () => 0.99, now: 'x', _sheets: sheets };
  };
  const ctxA = mk(slA, mkHH('HH-B1', 'POP-5', 0));
  const ctxB = mk(slB, mkHH('HH-B2', 'POP-6', 2600 * 12));
  runBoth(ctxA); runBoth(ctxB);
  const riskNoSavings = slA[0][col('DisplacementRisk')];
  const riskBuffered = slB[0][col('DisplacementRisk')];
  assert('engine.411 unbuffered renter carries the burden (no risk number written)', (ctxA._unitBurden || {})['HH-B1'] > 0.5 && riskNoSavings === 0, JSON.stringify(ctxA._unitBurden) + ' ' + riskNoSavings);
  assert('12-month reserve absorbs it (no burden read)', !((ctxB._unitBurden || {})['HH-B2'] > 0) && riskBuffered === 0, JSON.stringify(ctxB._unitBurden));
}

// ═══ A10: MASS_EXODUS counts planning intent, not raw risk ═══════════════════
console.log('A10 MASS_EXODUS threshold on planning intent');
{
  rippleCalls = []; cellIntents = [];
  // engine.161 (S416): the burden is the cause, so the fixture splits on the
  // burden lines, not on the senior weight. 5 renters in Middleton at 78 % of
  // income (2600 x 12 / 40000) are over RENT_BURDEN_CRISIS -> planning; 5 more
  // at 45 % (1500 x 12 / 40000) sit between warning and crisis -> considering,
  // and a considering row must NOT count toward the exodus.
  const hh = [], sl = [];
  for (let i = 0; i < 10; i++) {
    const hhId = 'HH-E' + i;
    hh.push([hhId, 'POP-8' + i, 'single', '[]', 'Middleton', 'rented', i < 5 ? 2600 : 1500, 0, 40000, 100, '', 'active', '', '']);
    sl.push(citizen('POP-8' + i, 'Ex', 'Od' + i, 'Middleton', 40000,
      { hh: hhId, edu: 'hs-diploma', birthYear: i < 5 ? 1970 : 2000 }));
  }
  const ctx = buildCtx(sl, hh, () => 0.99); // no relocation rolls pass
  runBoth(ctx);
  const planning = sl.filter(r => r[col('MigrationIntent')] === 'planning-to-leave').length;
  const considering = sl.filter(r => r[col('MigrationIntent')] === 'considering').length;
  assert('exactly 5 planning (the crisis-burden half), 5 considering', planning === 5 && considering === 5,
    planning + '/' + considering);
  const exodus = ctx.summary.storyHooks.filter(h => h.hookType === 'MASS_EXODUS');
  assert('one MASS_EXODUS for Middleton', exodus.length === 1 && exodus[0].neighborhood === 'Middleton',
    JSON.stringify(exodus.map(h => h.neighborhood)));
  assert('exodus count = planning count; a considering row never inflates it', exodus[0].atRiskCount === 5,
    String(exodus[0].atRiskCount));
  assert('planning hook describes residents and income fit, without changing the hook type',
    exodus[0].description === '5 residents in Middleton planning to leave for a better household-income fit', exodus[0].description);
}

// ═══ A3: pressure lane — household moves as a unit ═══════════════════════════
console.log('A3 pressure lane household move');
{
  rippleCalls = []; cellIntents = []; appendIntents = [];
  // Family of 3 in expensive Highgate on 48k combined: burden 4500/(4000/mo)
  // >50% -> risk 8+ -> planning -> move roll 0.0 passes -> best fit Lowmarket.
  const hh = [['HH-M1', 'POP-10', 'family', '["POP-10","POP-11","POP-12"]', 'Highgate', 'rented', 4500, 0, 48000, 100, '', 'active', '', '']];
  const sl = [
    citizen('POP-10', 'Rosa', 'Vega', 'Highgate', 30000, { hh: 'HH-M1', edu: 'hs-diploma' }),
    citizen('POP-11', 'Luis', 'Vega', 'Highgate', 18000, { hh: 'HH-M1', edu: 'hs-diploma' }),
    citizen('POP-12', 'Mia', 'Vega', 'Highgate', 0, { hh: 'HH-M1', edu: 'none', birthYear: 2032 }),
    citizen('POP-13', 'Stan', 'Still', 'Middleton', 75000, { edu: 'bachelors' })
  ];
  const ctx = buildCtx(sl, hh, () => 0.0);
  runBoth(ctx);
  const dest = sl[0][col('Neighborhood')];
  assert('household left Highgate', dest !== 'Highgate', dest);
  assert('destination is Lowmarket (affordability + class fit)', dest === 'Lowmarket', dest);
  assert('all 3 members moved together',
    sl[1][col('Neighborhood')] === dest && sl[2][col('Neighborhood')] === dest);
  assert('MigrationReason stamped (engine.411: rent, never cost / displaced)', sl[0][col('MigrationReason')] === 'rent',
    sl[0][col('MigrationReason')]);
  assert('MigrationDestination stamped', sl[0][col('MigrationDestination')] === dest);
  assert('MigratedCycle stamped', sl[0][col('MigratedCycle')] === 200);
  assert('intent reset to staying', sl[0][col('MigrationIntent')] === 'staying');
  const hhSheet = ctx._sheets.Household_Ledger;
  assert('Household_Ledger re-hooded', hhSheet._values[1][HH_HEADER.indexOf('Neighborhood')] === dest);
  assert('Household_Ledger rent re-priced to destination median',
    hhSheet._values[1][HH_HEADER.indexOf('MonthlyRent')] === Math.round(0.30 * 45000 / 12) /* engine.160: the destination's RULE rent, not its stale cell (1300) */,
    String(hhSheet._values[1][HH_HEADER.indexOf('MonthlyRent')]));
  const moveHooks = ctx.summary.storyHooks.filter(h => h.hookType === 'CITIZEN_RELOCATED');
  assert('CITIZEN_RELOCATED hook emitted once', moveHooks.length === 1, String(moveHooks.length));
  assert('hook eventType moved-within', moveHooks[0] && moveHooks[0].eventType === 'moved-within');
  assert('hook reached ripple recorder', rippleCalls.some(c => c.hook.hookType === 'CITIZEN_RELOCATED' && c.src === 'migrationTrackingEngine'));
  assert('bystander did not move', sl[3][col('Neighborhood')] === 'Middleton');
  // 2026-09-23 (kimi): every member's own record notes the move — citizens no
  // longer teleport between the roll and the settled-in verdict.
  // engine.299: the move carries its dial (Relocation-<Dial>-<Up|Down>-M) on the log AND the member's own cell.
  const moveLines = appendIntents.filter(a => a.tab === 'LifeHistory_Log' && /^Relocation-[A-Z][a-z]+-(Up|Down)-M$/.test(a.row[3]));
  assert('LifeHistory line per moved member', moveLines.length === 3, String(moveLines.length));

  // engine.403 Task 13: the words come from Event_Content_Ledger; this harness loads no tab, so the move is written bare
  assert('line names both hoods (no pool on the tab: the bare move)', moveLines.every(a => a.row[4] === 'moved from Highgate to Lowmarket'), moveLines[0] && moveLines[0].row[4]);
  assert('no coded phrase on the log or the hook (income fit, better fit, moving up, displaced, priced out)',
    moveLines.every(a => !/income fit|household income|better fit|moving up|displaced|priced out/.test(a.row[4])) &&
    !/income fit|household income|better fit|moving up|displaced|priced out/.test(moveHooks[0].description));
  assert('no LifeHistory line for the bystander', !appendIntents.some(a => a.row[1] === 'POP-13'));
}

// ═══ A4: misfit lane — wealthy citizen sorts up ══════════════════════════════
console.log('A4 misfit lane upward sort');
{
  rippleCalls = []; cellIntents = [];
  // 160k income in Lowmarket (median 45k): ratio 3.5x >= 1.5 (engine.173) -> misfit lane.
  const sl = [citizen('POP-20', 'Vera', 'Rich', 'Lowmarket', 160000, { edu: 'masters' })];
  const ctx = buildCtx(sl, [], () => 0.0);
  runBoth(ctx);
  const dest = sl[0][col('Neighborhood')];
  assert('moved out of Lowmarket', dest !== 'Lowmarket', dest);
  assert('destination is Highgate (income-aligned)', dest === 'Highgate', dest);
  assert('reason is opportunity', sl[0][col('MigrationReason')] === 'opportunity', sl[0][col('MigrationReason')]);
}

// ═══ A5: per-cycle cap ═══════════════════════════════════════════════════════
console.log('A5 relocation cap');
{
  rippleCalls = []; cellIntents = [];
  // engine.161: 60 independent misfit citizens, all rolls pass — the ceiling is a
  // share of the movable units (0.05 × 60 = 3), not a fixed 2.
  const sl = [];
  for (let i = 0; i < 60; i++) sl.push(citizen('POP-3' + i, 'Cit', 'N' + i, 'Lowmarket', 160000, { edu: 'masters' }));
  const ctx = buildCtx(sl, [], () => 0.0);
  runBoth(ctx);
  const movedN = sl.filter(r => r[col('Neighborhood')] !== 'Lowmarket').length;
  assert('exactly 3 units moved (5 % of 60 movable units)', movedN === 3, String(movedN));
  const six = []; for (let i = 0; i < 6; i++) six.push(citizen('POP-5' + i, 'Cit', 'S' + i, 'Lowmarket', 160000, { edu: 'masters' }));
  const c6 = buildCtx(six, [], () => 0.0); runBoth(c6);
  assert('a tiny city still moves one (ceil, floor 1)', six.filter(r => r[col('Neighborhood')] !== 'Lowmarket').length === 1);
  let threw = ''; try { buildCtx([citizen('POP-Z', 'Z', 'Z', 'Lowmarket', 160000)], [], () => 0.0); const cz = buildCtx([citizen('POP-Z', 'Z', 'Z', 'Lowmarket', 160000)], [], () => 0.0); delete cz.config.relocationMaxShare; runBoth(cz); } catch (e) { threw = e.message; }
  assert('a missing relocationMaxShare throws naming the key', /relocationMaxShare/.test(threw), threw);
}

// ═══ A5b: engine.161 — the burden is the cause ═════════════════════════════
console.log('A5b burden → intent → the escape');
{
  rippleCalls = []; cellIntents = [];
  // one renter household in low-pressure Middleton paying 60 % of income
  // (2000 x 12 / 40000), college-educated, not senior: every OTHER risk weight
  // is 0 or 1, so DisplacementRisk lands at 5 — under the old >=8 planning gate.
  const sl = [citizen('POP-60', 'Ren', 'Ter', 'Middleton', 40000, { edu: 'masters', hh: 'HH-B1' })];
  const hh = [['HH-B1', 'POP-60', 'solo', '["POP-60"]', 'Middleton', 'rented', 2000, 0, 40000, 100, '', 'active', '', '']];
  const ctx = buildCtx(sl, hh, () => 0.0);
  runBoth(ctx);
  assert('engine.411: the 60 % burden is read and nothing else plans (risk column unwritten)', Math.abs(((ctx._unitBurden || {})['HH-B1'] || 0) - 0.6) < 0.01 && Number(sl[0][col('DisplacementRisk')]) === 0, JSON.stringify(ctx._unitBurden));
  // agy e411 #1: a seeded high risk number with no burden no longer plans (it planned at >= 8 before)
  {
    const sl2 = [citizen('POP-61', 'Hi', 'Risk', 'Middleton', 90000, { edu: 'masters', risk: 9 })];
    const c2 = buildCtx(sl2, [], () => 0.99);
    runBoth(c2);
    assert('engine.411: a risk number of 9 with no rent burden does not plan', /staying/i.test(String(sl2[0][col('MigrationIntent')])), String(sl2[0][col('MigrationIntent')]));
  }
  assert('the 60 % burden alone moved the household (engine.411: reason rent)', sl[0][col('Neighborhood')] !== 'Middleton' && sl[0][col('MigrationReason')] === 'rent', sl[0][col('Neighborhood')] + ' / ' + sl[0][col('MigrationReason')]);
  const sl2 = [citizen('POP-61', 'War', 'Ning', 'Middleton', 40000, { edu: 'masters', hh: 'HH-B2' })];
  const hh2 = [['HH-B2', 'POP-61', 'solo', '["POP-61"]', 'Middleton', 'rented', 1500, 0, 40000, 100, '', 'active', '', '']];
  const ctx2 = buildCtx(sl2, hh2, () => 0.99); runBoth(ctx2);
  assert('a 45 % burden reads considering, not planning', sl2[0][col('MigrationIntent')] === 'considering', sl2[0][col('MigrationIntent')]);
}

// ═══ A6: nodes permanent ═════════════════════════════════════════════════════
console.log('A6 nodes permanent');
{
  rippleCalls = []; cellIntents = [];
  const sl = [];
  for (let i = 0; i < 8; i++) {
    sl.push(citizen('POP-4' + i, 'Cit', 'P' + i, ['Highgate', 'Lowmarket', 'Middleton', 'Fadeside'][i % 4],
      [30000, 160000, 75000, 20000][i % 4], { edu: i % 2 ? 'hs-diploma' : 'masters', hh: i < 2 ? 'HH-X1' : '' }));
  }
  const hh = [['HH-X1', 'POP-40', 'family', '[]', 'Highgate', 'rented', 4500, 0, 50000, 100, '', 'active', '', '']];
  const ctx = buildCtx(sl, hh, mulberry32(7));
  runBoth(ctx);
  const canonical = { Highgate: 1, Lowmarket: 1, Middleton: 1, Fadeside: 1 };
  assert('every Neighborhood value stays canonical', sl.every(r => canonical[r[col('Neighborhood')]]));
  const intents = { staying: 1, considering: 1, 'planning-to-leave': 1 };
  assert('intent enum never leaves the permanent-nodes ladder', sl.every(r => intents[r[col('MigrationIntent')]]),
    JSON.stringify(sl.map(r => r[col('MigrationIntent')])));
}

// ═══ A7: determinism ═════════════════════════════════════════════════════════
console.log('A7 determinism');
{
  const snap = (ctx, sl) => JSON.stringify({ sl, hooks: ctx.summary.storyHooks, hh: ctx._sheets.Household_Ledger._values });
  const mk = () => {
    const sl = [
      citizen('POP-50', 'Da', 'Vinci', 'Highgate', 30000, { hh: 'HH-D1', edu: 'hs-diploma' }),
      citizen('POP-51', 'Mo', 'Net', 'Lowmarket', 160000, { edu: 'masters' }),
      citizen('POP-52', 'Fri', 'Da', 'Fadeside', 55000, { edu: 'bachelors' })
    ];
    const hh = [['HH-D1', 'POP-50', 'single', '["POP-50"]', 'Highgate', 'rented', 4500, 0, 30000, 100, '', 'active', '', '']];
    return { sl, hh };
  };
  rippleCalls = []; cellIntents = [];
  const a = mk(); const ctxA = buildCtx(a.sl, a.hh, mulberry32(42)); runBoth(ctxA);
  rippleCalls = []; cellIntents = [];
  const b = mk(); const ctxB = buildCtx(b.sl, b.hh, mulberry32(42)); runBoth(ctxB);
  assert('identical-seed runs byte-identical', snap(ctxA, a.sl) === snap(ctxB, b.sl));
}

// ═══ A8: no-better-fit stays put ═════════════════════════════════════════════
console.log('A8 no-better-fit stays');
{
  rippleCalls = []; cellIntents = [];
  // Flat city: all hoods identical -> no destination clears MIN_SCORE_GAIN.
  const flat = [NM_HEADER.slice()];
  ['H1', 'H2', 'H3'].forEach(h => flat.push([200, h, 0.8, 10, 1, 30, 0, 'steady', 5, 190, 0, 75000, 1875]));
  const sl = [citizen('POP-60', 'Ok', 'Fine', 'H1', 75000, { edu: 'masters', intent: 'planning-to-leave', risk: 8 })];
  const ctx = buildCtx(sl, [], () => 0.0, flat);
  runBoth(ctx);
  assert('unit stayed (no gain margin)', sl[0][col('Neighborhood')] === 'H1', sl[0][col('Neighborhood')]);
  assert('no relocation hook', !ctx.summary.storyHooks.some(h => h.hookType === 'CITIZEN_RELOCATED'));
}

// ═══ A9: split household left alone ══════════════════════════════════════════
console.log('A9 split household untouched');
{
  rippleCalls = []; cellIntents = [];
  const hh = [['HH-S1', 'POP-70', 'family', '["POP-70","POP-71"]', 'Highgate', 'rented', 4500, 0, 48000, 100, '', 'active', '', '']];
  const sl = [
    citizen('POP-70', 'He', 'Re', 'Highgate', 30000, { hh: 'HH-S1', edu: 'hs-diploma' }),
    citizen('POP-71', 'Aw', 'Ay', 'Middleton', 18000, { hh: 'HH-S1', edu: 'hs-diploma' })
  ];
  const ctx = buildCtx(sl, hh, () => 0.0);
  runBoth(ctx);
  // 2026-09-23 (kimi): the whole unit stays — a partial move would strand the
  // out-of-hood member with their household row pointing at the new hood.
  assert('stray member not dragged', sl[1][col('Neighborhood')] === 'Middleton', sl[1][col('Neighborhood')]);
  assert('co-hooded member also stays', sl[0][col('Neighborhood')] === 'Highgate', sl[0][col('Neighborhood')]);
  assert('split household ledger row stays put', ctx._sheets.Household_Ledger._values[1][HH_HEADER.indexOf('Neighborhood')] === 'Highgate');
  assert('no relocation hook for a split unit', !ctx.summary.storyHooks.some(h => h.hookType === 'CITIZEN_RELOCATED'));
}

// ═══ A11: canon faith-leader anchor (2026-09-23, kimi — Mike-direct) ══════════
console.log('A11 canon faith-leader anchor');
{
  rippleCalls = []; cellIntents = []; appendIntents = [];
  // Two identical pressured households; one's head leads an active faith org.
  const hh = [
    ['HH-F1', 'POP-F1', 'family', '["POP-F1"]', 'Highgate', 'rented', 4500, 0, 48000, 100, '', 'active', '', ''],
    ['HH-G1', 'POP-G1', 'family', '["POP-G1"]', 'Highgate', 'rented', 4500, 0, 48000, 100, '', 'active', '', ''],
    ['HH-X1', 'POP-XX', 'family', '["POP-XX"]', 'Highgate', 'rented', 4500, 0, 48000, 100, '', 'active', '', '']
  ];
  const sl = [
    citizen('POP-F1', 'Imam', 'Anchor', 'Highgate', 48000, { hh: 'HH-F1', edu: 'hs-diploma' }),
    citizen('POP-G1', 'Gus', 'Free', 'Highgate', 48000, { hh: 'HH-G1', edu: 'hs-diploma' }),
    citizen('POP-XX', 'Old', 'Rev', 'Highgate', 48000, { hh: 'HH-X1', edu: 'hs-diploma' })
  ];
  const ctx = buildCtx(sl, hh, () => 0.0);
  ctx.config.relocationMaxShare = 1; // lift the cap so only the anchor guard distinguishes the units
  ctx._sheets.Faith_Organizations = mockSheet([
    ['Organization', 'FaithTradition', 'Neighborhood', 'Founded', 'Congregation', 'Leader', 'Character', 'ActiveStatus', 'LeaderPOPID', 'MembersList'],
    ['Test Mosque', 'Islam', 'Middleton', '1990', 300, 'Imam Anchor', 'x', 'active', 'POP-F1', '[]'],
    ['Closed Chapel', 'None', 'Fadeside', '1900', 10, 'Old Rev', 'x', 'closed', 'POP-XX', '[]']
  ]);
  runBoth(ctx);
  assert('anchored faith leader did not move', sl[0][col('Neighborhood')] === 'Highgate', sl[0][col('Neighborhood')]);
  assert('anchored household ledger row untouched', ctx._sheets.Household_Ledger._values[1][HH_HEADER.indexOf('Neighborhood')] === 'Highgate');
  assert('unanchored twin moved (the guard is targeted)', sl[1][col('Neighborhood')] === 'Lowmarket', sl[1][col('Neighborhood')]);
  assert('closed-org leader moved too (only active orgs anchor)', sl[2][col('Neighborhood')] === 'Lowmarket', sl[2][col('Neighborhood')]);
  assert('exactly two move hooks (the unanchored units)', ctx.summary.storyHooks.filter(h => h.hookType === 'CITIZEN_RELOCATED').length === 2);
}

// ═══ A12: the owner move (2026-09-23, builder ruling — a home is a rung, not a cage) ═══
console.log('A12 owner move — sell up, buy or rent there; authored homes stay');
{
  // The wealth engine's sale/purchase rules, loaded as the flat Apps Script namespace would see them.
  const WE_SRC = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/generationalWealthEngine.js'), 'utf8');
  const WE = new Function(CAL_SRC + '\n' + NS_SRC + '\n' + UN_SRC + '\n' + WE_SRC + '\nreturn { planOwnerMove_, executeOwnerMove_ };')();
  global.planOwnerMove_ = WE.planOwnerMove_; global.executeOwnerMove_ = WE.executeOwnerMove_;
  const XH = SL_HEADER.concat(['NetWorth', 'LifeHistory', 'ClockMode', 'LineageId']);
  const run = (nw, income, clock, heritageRan) => {
    rippleCalls = []; cellIntents = []; appendIntents = [];
    const hh = [['HH-O1', 'POP-O1', 'single', '["POP-O1"]', 'Lowmarket', 'owned', 1386, 297000, income, 100, '', 'active', '', '']];
    const sl = [citizen('POP-O1', 'Owen', 'Upward', 'Lowmarket', income, { hh: 'HH-O1', edu: 'masters', birthYear: 1990 }).concat([nw, '', clock, 'LIN-1'])];
    const ctx = buildCtx(sl, hh, () => 0.0);
    ctx.ledger.headers = XH.slice();
    ctx.summary.neighborhoodState = { Lowmarket: { medianRent: 1125 }, Highgate: { medianRent: 3750 }, Middleton: { medianRent: 1875 }, Fadeside: { medianRent: 1500 } };
    ctx._sheets.Heritage_Ledger = mockSheet([['LineageId', 'HomesOwned'], ['LIN-1', 2]]);
    if (heritageRan) ctx.summary.heritage = {}; // Step 7 already ran this Cycle (the mover runs after the wealth engine)
    runBoth(ctx);
    const h = ctx._sheets.Household_Ledger._values[1], hx = (n) => h[HH_HEADER.indexOf(n)];
    return { sl, ctx, hood: sl[0][col('Neighborhood')], type: hx('HousingType'), rent: hx('MonthlyRent'), cost: hx('HousingCost'), hhHood: hx('Neighborhood'),
      nw: sl[0][XH.indexOf('NetWorth')], life: String(sl[0][XH.indexOf('LifeHistory')]), homes: ctx._sheets.Heritage_Ledger._values[1][1] };
  };
  // Trade-up: sale 297,000 − 0.8 × 297,000 owed = 59,400 back; Highgate 3750 × 264 = 990,000,
  // 198,000 down, mortgage 4,620/mo (55,440/yr ≤ 0.30 × 200,000); NW 400,000 + 59,400 ≥ 0.35 × price.
  const t = run(400000, 200000, 'ENGINE', true);
  assert('trade-up: household moved up to Highgate', t.hood === 'Highgate' && t.hhHood === 'Highgate', t.hood + '/' + t.hhHood);
  assert('trade-up: still owned, mortgage on the new price', t.type === 'owned' && t.rent === 4620 && t.cost === 990000, [t.type, t.rent, t.cost].join(','));
  assert('trade-up: NetWorth = 400,000 + 59,400 − 198,000', t.nw === 261400, String(t.nw));
  assert('trade-up: one [Home] line names both hoods', /\[Home\] sold the place in Lowmarket and bought in Highgate/.test(t.life), t.life);
  assert('engine.384 trade-up: the [Home] line is on the log, cell text exactly', appendIntents.some(x => x.tab === 'LifeHistory_Log' && x.row[3] === 'Home' && /^sold the place in Lowmarket and bought in Highgate — \$\d+ down on \$\d+$/.test(x.row[4]) && t.life.includes('] ' + x.row[4])), JSON.stringify(appendIntents.filter(x => x.tab === 'LifeHistory_Log').map(x => x.row.slice(3, 5))));
  // engine.299: the move itself lands on the citizen's own record with its dial (moving up → drive up).
  assert('engine.299 trade-up: the cell carries [Relocation-Drive-Up-M] moved from Lowmarket to Highgate', /\[Relocation-Drive-Up-M\] moved from Lowmarket to Highgate/.test(t.life), t.life);
  assert('trade-up: HomesOwned unchanged (sell one, buy one)', t.homes === 2, String(t.homes));
  assert('trade-up: the move hook says so', t.ctx.summary.storyHooks.some(k => k.hookType === 'CITIZEN_RELOCATED' && /bought in Highgate/.test(k.description)));
  assert('trade-up: no separate HOME_SALE hook (one event, one hook)', !t.ctx.summary.storyHooks.some(k => k.hookType === 'HOME_SALE'));
  // Sell and rent up: NW 100,000 + 59,400 < 0.35 × 990,000 → rents at the destination level, keeps the equity.
  const r = run(100000, 200000, 'ENGINE', true);
  assert('rent-up: moved, now renting at the destination level', r.hood === 'Highgate' && r.type === 'rented' && r.cost === 0 && r.rent > 0, [r.hood, r.type, r.rent, r.cost].join(','));
  assert('rent-up: equity banked (100,000 + 59,400)', r.nw === 159400, String(r.nw));
  assert('rent-up: [Home] line says renting until buying is in reach', /sold the place in Lowmarket — \$59400 in the bank, renting in Highgate/.test(r.life), r.life);
  assert('engine.384 rent-up: the [Home] line is on the log, cell text exactly', appendIntents.some(x => x.tab === 'LifeHistory_Log' && x.row[3] === 'Home' && x.row[4] === 'sold the place in Lowmarket — $59400 in the bank, renting in Highgate until buying there is in reach' && r.life.includes('] ' + x.row[4])), JSON.stringify(appendIntents.filter(x => x.tab === 'LifeHistory_Log').map(x => x.row.slice(3, 5))));
  assert('rent-up: a sale after Step 7 comes off HomesOwned on the sheet', r.homes === 1, String(r.homes));
  // No clock or tier is protected: a GAME-clock owner moves on the same rules.
  const a = run(400000, 200000, 'GAME', true);
  assert('GAME-clock owner moves up like anyone', a.hood === 'Highgate' && a.type === 'owned', [a.hood, a.type].join(','));
  // No clock is anchored (builder 2026-09-23).
  {
    rippleCalls = []; cellIntents = []; appendIntents = [];
    const XR = SL_HEADER.concat(['ClockMode']);
    const sl = [citizen('POP-C1', 'Canon', 'Renter', 'Lowmarket', 200000, { edu: 'masters' }).concat(['GAME']),
                citizen('POP-C2', 'Engine', 'Renter', 'Lowmarket', 200000, { edu: 'masters' }).concat(['ENGINE'])];
    const ctx = buildCtx(sl, [], () => 0.0);
    ctx.ledger.headers = XR.slice(); ctx.config.relocationMaxShare = 1;
    runBoth(ctx);
    assert('GAME-clock renter moves like anyone', sl[0][col('Neighborhood')] !== 'Lowmarket', sl[0][col('Neighborhood')]);
    assert('ENGINE-clock twin moves too', sl[1][col('Neighborhood')] !== 'Lowmarket', sl[1][col('Neighborhood')]);
    const hk = ctx.summary.storyHooks.find(k => k.hookType === 'CITIZEN_RELOCATED');
    assert('a move into a richer hood (Lowmarket → Highgate) carries direction up on its hook', hk && hk.neighborhood === 'Highgate' && hk.moveDirection === 'up' && !/moving up from/.test(hk.description), hk && JSON.stringify(hk));
  }
  // Without the wealth engine loaded the mover must fail loudly, never skip the sale.
  delete global.planOwnerMove_;
  let threw = false; try { run(400000, 200000, 'ENGINE', true); } catch (e) { threw = /planOwnerMove_/.test(e.message); }
  assert('owner move with no wealth engine throws (no silent skip)', threw);
  global.planOwnerMove_ = WE.planOwnerMove_;
}


// engine.299 (codex 2026-10-18): the ten-week settled-in verdict reads the canonical trajectory enum
// (decay | steady | growth) and missing facts, and only then signs the line.
console.log('═══ engine.299 — settled-in verdict');
{
  const settle = loadEngine('../phase05-citizens/migrationTrackingEngine.js', 'processSettledInCheck_');
  const H = ['POPID', 'Status', 'Neighborhood', 'LifeHistory', 'MigrationReason', 'MigrationDestination', 'MigratedCycle'];
  const verdict = (reason, state) => {
    const row = ['POP-V1', 'active', 'Dest', '', reason, 'Dest', 100];
    const ctx = { ledger: { headers: H.slice(), rows: [row], dirty: false }, summary: { neighborhoodState: { Dest: state } } };
    settle(ctx, 110);
    return String(row[3] || '');
  };
  assert('opportunity into a DECAY hood: same problems, composure down', /\[Home-Composure-Down-S\] .*same problems/.test(verdict('opportunity', { trajectory: 'decay' })));
  assert('opportunity into a growth hood: the move worked, composure up', /\[Home-Composure-Up-S\] .*the move worked/.test(verdict('opportunity', { trajectory: 'growth' })));
  assert('opportunity into a hood with no trajectory: no verdict written', verdict('opportunity', { trajectory: '' }) === '');
  // builder 2026-12-14 ("By the hood's direction"): a cost / displaced move is judged like every move — on the hood's
  // trajectory, never on its HousingPressure (housing demand since 12-12)
  assert('cost move with no trajectory: no verdict written', verdict('cost', { housingPressure: 8 }) === '');
  assert('cost move into a wanted, growing hood (pressure 9): the move worked', /\[Home-Composure-Up-S\] .*the move worked/.test(verdict('cost', { housingPressure: 9, trajectory: 'growth' })));
  assert('displaced move into a declining hood (pressure 2): same problems', /\[Home-Composure-Down-S\] .*same problems/.test(verdict('displaced', { housingPressure: 2, trajectory: 'decay' })));
  appendIntents = []; const vline = verdict('opportunity', { trajectory: 'growth' });
  assert('engine.384 the verdict is on the log: same tag and text as the cell, the hood', appendIntents.length === 1 && appendIntents[0].tab === 'LifeHistory_Log' && appendIntents[0].row[1] === 'POP-V1' && appendIntents[0].row[3] === 'Home-Composure-Up-S' && appendIntents[0].row[4] === 'ten weeks in Dest — the move worked' && appendIntents[0].row[5] === 'Dest' && vline.endsWith('] ' + appendIntents[0].row[4]), JSON.stringify(appendIntents));
}

// engine.299 (codex 2026-10-18): a graded move reaches branch memory as its kind, and the wake summary names it.
console.log('═══ engine.299 — graded move → branch memory and wake summary');
{
  const CLH = new Function(fs.readFileSync(path.resolve(__dirname, '../utilities/compressLifeHistory.js'), 'utf8') + '\nreturn { captureUnlived_ };')();
  for (const tag of ['Relocation', 'Relocation-Drive-Up-M', 'Relocation-Composure-Down-M']) {
    const regs = { unlived: [] };
    const n = CLH.captureUnlived_({ tag, text: 'moved from A to B', cycle: 112 }, regs);
    assert('branch memory captures ' + tag + ' and stores the kind', n === 1 && regs.unlived[0].tag === 'Relocation', JSON.stringify(regs.unlived));
  }
  const CD = require('../lib/citizenDials.js');
  const words = CD.thrown ? CD.thrown('C112 — [Relocation-Drive-Up-M] moved from A to B') : null;
  assert('wake summary names a graded move "a move"', words === null || /a move/.test(words), String(words));
}
// ═══ civic.51 M18: a passed housing motion eases HousingPressure in its hoods ══
console.log('M18 a housing motion on the bus eases pressure');
{
  const press = (bus) => {
    rippleCalls = []; cellIntents = [];
    const motionRipples = []; const had = global.recordRipple_;
    global.recordRipple_ = (c2, r) => { motionRipples.push(r); };
    const ctx = buildCtx([], [], mulberry32(1));
    if (bus) ctx.summary.initiativeNeighborhoodEffects = bus;
    try { processNeighborhoodTrajectory_(ctx); } finally { if (had === undefined) delete global.recordRipple_; else global.recordRipple_ = had; }
    const byHood = {};
    cellIntents.filter(i => i.why === 'housing pressure').forEach(i => { byHood[['Highgate', 'Lowmarket', 'Middleton', 'Fadeside'][i.row - 2]] = i.value; });
    return { pressure: byHood, ripples: motionRipples.filter(r => r.causeType === 'housing-motion') };
  };
  const base = press(null), eased = press({ Highgate: { housing: 1.5, sentiment: 0.1 }, Lowmarket: { housing: 1.5 } });
  assert('a booming hood at 6 (+1 a Cycle) reads 7 without the motion and 5.5 with it', base.pressure.Highgate === 7 && eased.pressure.Highgate === 5.5, JSON.stringify([base.pressure, eased.pressure]));
  assert('a hood already at 0 stays at 0 — nothing to ease, no write', !('Lowmarket' in eased.pressure) && !('Lowmarket' in base.pressure), JSON.stringify(eased.pressure));
  assert('every hood the motion does not reach is written as before', JSON.stringify(Object.assign({}, eased.pressure, { Highgate: 0 })) === JSON.stringify(Object.assign({}, base.pressure, { Highgate: 0 })));
  assert('one housing-motion ripple row names the eased hoods; none without the bus', eased.ripples.length === 1 && base.ripples.length === 0 && /Highgate/.test(eased.ripples[0].causeDetail) && !/Lowmarket/.test(eased.ripples[0].causeDetail) && eased.ripples[0].magnitude === -1.5, JSON.stringify(eased.ripples));
  const fail = press({ Highgate: { sentiment: -0.06 } });   // a failed housing motion carries no housing key
  assert('a failed housing motion (mood only on the bus) leaves pressure as it was', JSON.stringify(fail.pressure) === JSON.stringify(base.pressure) && fail.ripples.length === 0);
  const TR = new Function(fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/neighborhoodTrajectoryEngine.js'), 'utf8') + '\nreturn { motionHousingEase_ };')();
  assert('the read: positive number only', TR.motionHousingEase_({ A: { housing: 1.2345 } }, 'A') === 1.235 && TR.motionHousingEase_({ A: { housing: -1 } }, 'A') === 0 && TR.motionHousingEase_({ A: {} }, 'A') === 0 && TR.motionHousingEase_(null, 'A') === 0 && TR.motionHousingEase_({ A: { housing: 'x' } }, 'A') === 0);
}
// ═══ engine.381 A: a planner who earns up moves up ═══
console.log('engine.381 A — a planner past the move-up bar reads moving up');
{
  const move = (income) => {
    rippleCalls = []; cellIntents = []; appendIntents = [];
    const hh = [['HH-R1', 'POP-9382', 'solo', '["POP-9382"]', 'Middleton', 'rented', Math.round(income * 0.55 / 12), 0, income, 100, '', 'active', '', '']];
    const rows = [citizen('POP-9382', 'Elle', 'Upward', 'Middleton', income, { hh: 'HH-R1', edu: 'bachelors', birthYear: 1990 })];
    const c = buildCtx(rows, hh, () => 0.0);
    runBoth(c);
    const line = appendIntents.filter(a => a.tab === 'LifeHistory_Log' && /^Relocation/.test(a.row[3]));
    return { reason: rows[0][col('MigrationReason')], tag: line[0] && line[0].row[3], text: line[0] && line[0].row[4], hood: rows[0][col('Neighborhood')] };
  };
  const up = move(130000);    // Middleton median 75000 x 1.5 = 112500 -> past the bar
  const down = move(40000);   // under the bar -> the cost move, unchanged
  assert('engine.381: a planner past the bar moves', up.hood !== 'Middleton' && !!up.tag, JSON.stringify(up));
  assert('engine.381: ...logged opportunity, never cost or displaced', up.reason === 'opportunity', JSON.stringify(up));
  assert('engine.381: ...with the move-up tag (words: engine.403 Task 13, none coded)', /^Relocation-(Drive|Composure)-Up-M$/.test(up.tag || '') && /^moved from Middleton to \w+$/.test(up.text || ''), JSON.stringify(up));
  assert('engine.381: a planner under the bar is unchanged (engine.411: rent reason, Composure-Down; no coded words)', down.reason === 'rent' && /Composure-Down/.test(down.tag || '') && /^moved from Middleton to \w+$/.test(down.text || ''), JSON.stringify(down));
}
// ═══ engine.381: the week's moves as one count line for the beat ═══
console.log('engine.381 — MIGRATION_WEEK: the week\'s moves counted, richer vs cheaper by the destination');
{
  const MW = new Function(CAL_SRC + '\n' + NS_SRC + '\n' + fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/migrationTrackingEngine.js'), 'utf8') + '\nreturn migrationWeekHook_;')();
  const h = MW({ people: 10, richer: 7, cheaper: 3, cheaperFrom: { 'Jack London': 1, Rockridge: 2 } }, 120);
  assert('engine.381: the line reads the count, cheaper origins largest first', h.description === 'This week 10 moved: 7 to a richer neighborhood, 3 to a cheaper one (Rockridge 2, Jack London 1)', h.description);
  assert('engine.381: ...a COMMUNITY hook with the numbers on it', h.hookType === 'MIGRATION_WEEK' && h.domain === 'COMMUNITY' && h.movedPeople === 10 && h.movedRicher === 7 && h.movedCheaper === 3);
  assert('engine.381: no cheaper move -> no cheaper clause', MW({ people: 4, richer: 4, cheaper: 0, cheaperFrom: {} }, 120).description === 'This week 4 moved: 4 to a richer neighborhood');
  assert('engine.381: a move to an equal median is named, not hidden', MW({ people: 3, richer: 1, cheaper: 1, cheaperFrom: { A: 1 } }, 120).description === 'This week 3 moved: 1 to a richer neighborhood, 1 to a cheaper one (A 1), 1 to one at the same level');

  rippleCalls = []; cellIntents = []; appendIntents = [];
  const hh = [['HH-W1', 'POP-9391', 'solo', '["POP-9391"]', 'Middleton', 'rented', Math.round(40000 * 0.55 / 12), 0, 40000, 100, '', 'active', '', '']];
  const rows = [citizen('POP-9391', 'Wes', 'Down', 'Middleton', 40000, { hh: 'HH-W1', birthYear: 1990 }),
                citizen('POP-9392', 'Ula', 'Up', 'Lowmarket', 130000, { birthYear: 1990 })];
  const c = buildCtx(rows, hh, () => 0.0);
  runBoth(c);
  const reloc = c.summary.storyHooks.filter(x => x.hookType === 'CITIZEN_RELOCATED');
  const week = c.summary.storyHooks.filter(x => x.hookType === 'MIGRATION_WEEK');
  const nm = { Highgate: 150000, Lowmarket: 45000, Middleton: 75000, Fadeside: 60000 };
  const wantRicher = reloc.filter(x => nm[x.neighborhood] > nm[x.fromNeighborhood]).length;
  assert('engine.381: moves this week -> one MIGRATION_WEEK line', reloc.length >= 1 && week.length === 1, JSON.stringify(reloc.map(x => x.description)));
  assert('engine.381: ...its count matches the moves it names', week[0] && week[0].movedPeople === reloc.length && week[0].movedRicher === wantRicher && week[0].movedCheaper === reloc.length - wantRicher, JSON.stringify(week[0]));

  rippleCalls = []; cellIntents = []; appendIntents = [];
  const c0 = buildCtx([citizen('POP-9393', 'Sam', 'Stay', 'Middleton', 75000, { birthYear: 1990 })], [], () => 0.99);
  runBoth(c0);
  assert('engine.381: nobody moved -> no line', c0.summary.storyHooks.filter(x => x.hookType === 'MIGRATION_WEEK').length === 0);
}
// ═══ engine.403 step 1: the leaving score counts money only ═══
console.log('engine.403 step 1 — the leaving score: rent and savings only; hood number, degree, age add nothing');
{
  const MT = { assessDisplacementRisk_: loadEngine('../phase05-citizens/migrationTrackingEngine.js', 'assessDisplacementRisk_'), updateMigrationIntent_: loadEngine('../phase05-citizens/migrationTrackingEngine.js', 'updateMigrationIntent_') };
  const nm = nmValues(); nm[1][10] = 10;   // Highgate at HousingPressure 10
  const score = (opts, hhRow) => {
    rippleCalls = []; cellIntents = []; appendIntents = [];
    const rows = [citizen('POP-9401', 'Ida', 'Score', 'Highgate', opts.income, Object.assign({ birthYear: 1950, edu: 'hs-diploma' }, opts))];
    const c = buildCtx(rows, hhRow ? [hhRow] : [], () => 0.99, nm);
    processNeighborhoodTrajectory_(c); MT.assessDisplacementRisk_(c, 200); MT.updateMigrationIntent_(c, 200);
    return { risk: rows[0][col('DisplacementRisk')], intent: rows[0][col('MigrationIntent')] };
  };
  const old = score({ income: 60000 });   // over 65, no degree, hood at 10, no household row
  assert('engine.403: over 65, no degree, a booming hood, no rent on record -> score 0, staying', old.risk === 0 && /staying/i.test(old.intent), JSON.stringify(old));
  const sq = score({ income: 40000, hh: 'HH-S1' }, ['HH-S1', 'POP-9401', 'solo', '["POP-9401"]', 'Highgate', 'rented', Math.round(40000 * 0.55 / 12), 0, 40000, 100, '', 'active', '', '']);
  assert('engine.403/411: rent over half of income, no cushion -> planning (no risk number written)', sq.risk === 0 && /planning/i.test(sq.intent), JSON.stringify(sq));
  const mid = score({ income: 40000, hh: 'HH-S2' }, ['HH-S2', 'POP-9401', 'solo', '["POP-9401"]', 'Highgate', 'rented', Math.round(40000 * 0.42 / 12), 0, 40000, 100, '', 'active', '', '']);
  assert('engine.403/411: rent at 42% -> considering (no risk number written)', mid.risk === 0 && /considering/i.test(mid.intent), JSON.stringify(mid));
}
// ═══ engine.403 (ruled 2026-12-12): housing demand is harder to get into, not a push out ═══════
console.log('engine.403 demand counts on the way in, not against the hood a household lives in');
{
  const scoreHoodFit_ = loadEngine('../phase05-citizens/migrationTrackingEngine.js', 'scoreHoodFit_');
  const at = (pressure) => ({ rent: 1875, income: 75000, trajectory: 'steady', pressure });
  const entering = scoreHoodFit_(75000, at(10)).score, living = scoreHoodFit_(75000, at(10), true).score;
  assert('a hood at 10 scores 2.5 lower for a household entering it than for one living there', Math.abs((living - entering) - 2.5) < 1e-9, living + ' / ' + entering);
  assert('a hood at 0 scores the same either way', scoreHoodFit_(75000, at(0)).score === scoreHoodFit_(75000, at(0), true).score);
  assert('entering: a hood at 10 loses to the same hood at 0', scoreHoodFit_(75000, at(10)).score < scoreHoodFit_(75000, at(0)).score);
  // end to end: three identical hoods, the mover's own at 10, the others at 0. Before the ruling the own-hood
  // subtraction (2.4 after this Cycle's steady step) cleared MIN_SCORE_GAIN and the unit left; now it stays.
  rippleCalls = []; cellIntents = [];
  const iP = NM_HEADER.indexOf('HousingPressure');
  const city = [NM_HEADER.slice()];
  ['H1', 'H2', 'H3'].forEach((h, i) => { const r = [200, h, 0.8, 10, 1, 30, 0, 'steady', 5, 190, 0, 75000, 1875]; r[iP] = i === 0 ? 10 : 0; city.push(r); });
  // 120k against a 75k median: the move-up lane (1.5x) — the leave flag is rescored each run and would not hold a planted intent
  const sl = [citizen('POP-9403', 'Stay', 'Put', 'H1', 120000, { edu: 'masters' })];
  const ctx = buildCtx(sl, [], () => 0.0, city);
  runBoth(ctx);
  assert('a household in a hood at 10, every other hood the same but at 0: it stays', sl[0][col('Neighborhood')] === 'H1', sl[0][col('Neighborhood')]);
  // and the number still closes the door: home in decay, two hoods otherwise equal, one at 10 — the mover takes the one at 0
  rippleCalls = []; cellIntents = [];
  const bestHoodForMoney_ = loadEngine('../phase05-citizens/migrationTrackingEngine.js', 'bestHoodForMoney_');
  const hoods = { Home: { rent: 1875, income: 75000, trajectory: 'decay', pressure: 0 }, Wanted: at(10), Quiet: at(0) };
  const pick = bestHoodForMoney_(hoods, ['Wanted', 'Quiet', 'Home'], 75000, 0, {}, 'Home');
  assert('two hoods alike but for the number: the mover is placed in the one at 0', pick && pick.name === 'Quiet', JSON.stringify(pick));
}
// ═══ engine.403 Task 13: a move's words are drawn from Event_Content_Ledger by what the move was ═══
console.log('engine.403 Task 13 — move lines from the line library');
{
  const MTsrc = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/migrationTrackingEngine.js'), 'utf8');
  const M = new Function(CAL_SRC + '\n' + NS_SRC + '\n' + MTsrc + '\nreturn { scoreHoodFit_, moveWhy_, moveLineStream_, RELOCATION };')();
  // 1. the score is the number it was: the old sum, written out, against the new one on a sweep
  const oldScore = (inc, h) => { const b = h.rent / (inc / 12); let sc = 0; sc += Math.max(0, 4 - Math.abs(b - M.RELOCATION.TARGET_BURDEN) * 20); if (h.trajectory === 'growth') sc += 1.5; else if (h.trajectory === 'decay') sc -= 2; sc -= h.pressure / 4; sc += Math.max(0, 3 - Math.abs(inc - h.income) / 25000); return sc; };
  let same = 0, n = 0;
  for (const inc of [30000, 61234, 98765, 150000, 420000, 13e6]) for (const tr of ['growth', 'steady', 'decay']) for (const pr of [0, 0.5, 3.35, 7, 10]) for (const med of [68341, 100579, 162254]) {
    n++; const h = { rent: Math.round(med * 0.3 / 12), income: med, trajectory: tr, pressure: pr };
    const f = M.scoreHoodFit_(inc, h); if (f.score === oldScore(inc, h) && Math.abs(f.parts.rent + f.parts.growth + f.parts.demand + f.parts.level - f.score) < 1e-9) same++;
  }
  assert('the score equals the old sum on ' + n + ' cases, and its four parts add up to it', same === n, same + '/' + n);
  // 2. the why
  const P = (rent, growth, level) => ({ rent, growth, demand: 0, level });
  assert('why: the rent part gained most', M.moveWhy_(P(1, 0, 0), P(3, 0, 0.5)) === 'rent');
  assert('why: the run gained most (decay → growth)', M.moveWhy_(P(2, -2, 1), P(2.5, 1.5, 1)) === 'growth');
  assert('why: the income level gained most', M.moveWhy_(P(1, 0, 0), P(1, 0, 2)) === 'level');
  assert('why: a tie goes to rent, then growth', M.moveWhy_(P(0, 0, 0), P(1.5, 1.5, 1.5)) === 'rent' && M.moveWhy_(P(2, 0, 0), P(2, 1.5, 1.5)) === 'growth');
  assert('why: demand is never the answer, whatever it reads', M.moveWhy_({ rent: 0, growth: 0, demand: -2.5, level: 0 }, { rent: 0.1, growth: 0, demand: 0, level: 0 }) === 'rent');
  assert('the line stream is the same for the same Cycle and differs across Cycles', M.moveLineStream_(120)() === M.moveLineStream_(120)() && M.moveLineStream_(120)() !== M.moveLineStream_(121)());

  // 3. end to end, with the shared urn loaded as the engine has it (flat namespace)
  const CR = new Function(fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/runCivicRoleEngine.js'), 'utf8') + '\nreturn { eclPoolLines_, eclUrnPick_ };')();
  const run = (lines, nCit) => {
    rippleCalls = []; cellIntents = []; appendIntents = [];
    const sl = []; for (let i = 0; i < (nCit || 1); i++) sl.push(citizen('POP-13' + i, 'Vera', 'Rich' + i, 'Lowmarket', 160000, { edu: 'masters' }));
    let calls = 0; const ctx = buildCtx(sl, [], () => { calls++; return 0.0; });
    if (lines) ctx.summary.contentLedger = { lines };
    runBoth(ctx);
    return { hoods: sl.map(r => r[col('Neighborhood')]).join(','), calls, S: ctx.summary,
      texts: appendIntents.filter(a => a.tab === 'LifeHistory_Log' && /^Relocation-/.test(a.row[3])).map(a => a.row[4]),
      hook: ctx.summary.storyHooks.find(k => k.hookType === 'CITIZEN_RELOCATED') };
  };
  const L = (...t) => t.map(text => ({ text, weight: 1 }));
  const bare = run(null);
  global.eclPoolLines_ = CR.eclPoolLines_; global.eclUrnPick_ = CR.eclUrnPick_;
  try {
    const none = run({});
    assert('no move pool on the tab: the bare move, counted', none.texts[0] === 'moved from Lowmarket to Highgate' && none.S.moveLines.bare === 1 && none.S.moveLines.drawn === 0, JSON.stringify([none.texts, none.S.moveLines]));
    const why = none.hook.moveWhy;
    assert('the hook carries up and one of the three whys', none.hook.moveDirection === 'up' && ['rent', 'growth', 'level'].indexOf(why) >= 0, JSON.stringify(none.hook));
    const full = run({ ['lifeEvent.move.up.' + why]: L('left {from} because {to} suited the household better'), 'lifeEvent.move.up': L('PLAIN UP'), 'lifeEvent.move.down': L('PLAIN DOWN'), ['lifeEvent.move.down.' + why]: L('WRONG DIRECTION') });
    assert('the line is the pool\'s for this direction and why, {from} and {to} filled', full.texts[0] === 'moved from Lowmarket to Highgate — left Lowmarket because Highgate suited the household better', full.texts[0]);
    assert('the hook says the same words', / moved from Lowmarket to Highgate — left Lowmarket because Highgate suited the household better$/.test(full.hook.description), full.hook.description);
    assert('counted by pool', full.S.moveLines.drawn === 1 && full.S.moveLines.bare === 0 && full.S.moveLines.byPool['up.' + why] === 1, JSON.stringify(full.S.moveLines));
    const plain = run({ 'lifeEvent.move.up': L('PLAIN UP'), 'lifeEvent.move.down': L('PLAIN DOWN') });
    assert('no pool for this why: the plain pool of the direction', plain.texts[0] === 'moved from Lowmarket to Highgate — PLAIN UP' && plain.S.moveLines.byPool.up === 1, JSON.stringify([plain.texts, plain.S.moveLines]));
    const other = run({ ['lifeEvent.move.down.' + why]: L('WRONG DIRECTION'), 'lifeEvent.move.down': L('PLAIN DOWN') });
    assert('only the other direction has lines: the bare move, never a down line on an up move', other.texts[0] === 'moved from Lowmarket to Highgate' && other.S.moveLines.bare === 1, JSON.stringify(other.texts));
    // the run's dice: with or without lines the same people move to the same hoods on the same number of rolls
    const many0 = run({}, 60), many1 = run({ 'lifeEvent.move.up': L('one', 'two', 'three'), 'lifeEvent.move.down': L('d') }, 60);
    assert('60 movers: the same hoods and the same count of dice rolls with lines as without', many0.hoods === many1.hoods && many0.calls === many1.calls && bare.calls === none.calls, many0.calls + ' / ' + many1.calls);
    assert('three moves, a pool of three: three different lines (no repeat while one is unused)', many1.texts.length === 3 && new Set(many1.texts).size === 3, JSON.stringify(many1.texts));
    const again = run({ 'lifeEvent.move.up': L('one', 'two', 'three'), 'lifeEvent.move.down': L('d') }, 60);
    assert('the same Cycle draws the same lines on a second run', JSON.stringify(again.texts) === JSON.stringify(many1.texts));
    // a move made on the leave flag draws the plain pool of its direction, never a why pool
    {
      rippleCalls = []; cellIntents = []; appendIntents = [];
      const hh = [['HH-F1', 'POP-9413', 'solo', '["POP-9413"]', 'Middleton', 'rented', Math.round(40000 * 0.6 / 12), 0, 40000, 100, '', 'active', '', '']];
      const sl = [citizen('POP-9413', 'Flag', 'Lane', 'Middleton', 40000, { hh: 'HH-F1', edu: 'hs-diploma' })];
      const ctx = buildCtx(sl, hh, () => 0.0);
      const all = {}; ['up', 'down'].forEach(d => { all['lifeEvent.move.' + d] = L('PLAIN ' + d); ['rent', 'growth', 'level'].forEach(w => { all['lifeEvent.move.' + d + '.' + w] = L('WHY ' + d + ' ' + w); }); });
      ctx.summary.contentLedger = { lines: all };
      runBoth(ctx);
      const hk = ctx.summary.storyHooks.find(k => k.hookType === 'CITIZEN_RELOCATED');
      const txt = appendIntents.filter(a => a.tab === 'LifeHistory_Log' && /^Relocation-/.test(a.row[3])).map(a => a.row[4])[0] || '';
      assert('a leave-flag move (rent at 60% of income): reason rent (engine.411), the plain line of its direction, no why line', !!hk && hk.reason === 'rent' && txt === 'moved from Middleton to ' + hk.neighborhood + ' — PLAIN ' + hk.moveDirection, JSON.stringify([hk && hk.reason, txt]));
    }
    // a gain that came from leaving a decaying hood for a steady one is not "a hood on a good run": the plain pool
    {
      rippleCalls = []; cellIntents = []; appendIntents = [];
      // Highgate stays the city's growth hood (so Middleton stays steady) but far out of this household's reach
      const nm = nmValues().map(r => r[1] === 'Highgate' ? r.slice(0, 11).concat([900000, 27000]) : r);
      const sl = [citizen('POP-9414', 'Dee', 'Kay', 'Fadeside', 120000, { edu: 'masters' })];
      const ctx = buildCtx(sl, [], () => 0.0, nm);
      const all = {}; ['up', 'down'].forEach(d => { all['lifeEvent.move.' + d] = L('PLAIN ' + d); ['rent', 'growth', 'level'].forEach(w => { all['lifeEvent.move.' + d + '.' + w] = L('WHY ' + d + ' ' + w); }); });
      ctx.summary.contentLedger = { lines: all };
      runBoth(ctx);
      const hk = ctx.summary.storyHooks.find(k => k.hookType === 'CITIZEN_RELOCATED');
      const txt = appendIntents.filter(a => a.tab === 'LifeHistory_Log' && /^Relocation-/.test(a.row[3])).map(a => a.row[4])[0] || '';
      assert('decay → steady, the run gained most: no growth line, the plain line of its direction', !!hk && hk.neighborhood === 'Middleton' && hk.moveWhy === '' && txt === 'moved from Fadeside to Middleton — PLAIN up' && ctx.summary.neighborhoodTrajectory.Middleton.trajectory === 'steady' && ctx.summary.neighborhoodTrajectory.Fadeside.trajectory === 'decay', JSON.stringify([hk && [hk.neighborhood, hk.moveWhy, hk.moveDirection], txt, ctx.summary.neighborhoodTrajectory && ctx.summary.neighborhoodTrajectory.Middleton]));
    }
  } finally { delete global.eclPoolLines_; delete global.eclUrnPick_; }
  assert('without the urn in scope (a harness): the bare move', bare.texts[0] === 'moved from Lowmarket to Highgate', bare.texts[0]);
  assert('no coded move phrase is left in the engine file', !/moving up from|for a better fit|income fit favored|between household income and housing costs/.test(MTsrc.replace(/\/\/.*$/gm, '')));
}
// ═══ engine.403: the hood line a desk gets at 8 or above says demand, as ruled word for word 2026-12-12 ═══
console.log('engine.403 — the high-number hood line says housing demand');
{
  const TRsrc = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/neighborhoodTrajectoryEngine.js'), 'utf8');
  const TR = new Function(TRsrc + '\nreturn { emitTrajectoryHooks_ };')();
  const hooksAt = (p) => { const c = { summary: {} }; TR.emitTrajectoryHooks_(c, 120, 'Downtown', 'steady', 'steady', 5, p); return c.summary.storyHooks || []; };
  const hi = hooksAt(10);
  assert('a hood at 10: one hook, HOUSING_DEMAND_HIGH, the ruled words', hi.length === 1 && hi[0].hookType === 'HOUSING_DEMAND_HIGH' && hi[0].description === 'Downtown housing demand at 10/10: one of the most wanted neighborhoods in the city, hard to get into' && hi[0].severity === 7 && hi[0].domain === 'COMMUNITY' && hi[0].housingPressure === 10, JSON.stringify(hi));
  assert('the bar is unchanged: 8 fires, 7.5 does not', hooksAt(8).length === 1 && hooksAt(7.5).length === 0);
  assert('no "rents climbing", "stretching to stay" or "housing pressure at" left in the file', !/rents climbing|stretching to stay|housing pressure at|HOUSING_PRESSURE_HIGH/.test(TRsrc));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
