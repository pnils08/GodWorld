#!/usr/bin/env node
'use strict';

/**
 * engine.192 — the school table breathes (SIM_DOCTRINE §16).
 *
 * SchoolQualityIndex / GraduationRate / CollegeReadinessRate / TeacherQuality / Funding on
 * Neighborhood_Demographics were backfilled once and never moved. driftNeighborhoodEducation_
 * (Phase3-NeighborhoodDemo) moves them per Cycle off signed causes relative to the city's own
 * median — hood pressure, crime level, funding, a delivering education initiative — with a step
 * cap and a slow pull toward what the funding says. Offline proof in a vm; every number a fixture.
 * Run: node scripts/schoolDrift.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const load = (sb, rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}
const sb = { Logger: { log: () => {} }, Math, Object, Array, Number, String, JSON, Date, isFinite, isNaN, parseFloat, parseInt, console,
  safeRand_: () => () => 0.5, pushMissingConfigWarning_: () => {}, simYearOf_: () => 2042 };
vm.createContext(sb);
load(sb, 'phase03-population/updateNeighborhoodDemographics.js');

// engine.396 Task 2a: the school-money dials at their seeds (the drift's readers throw on a missing one)
const SCHOOL_DIALS = { schoolQuarterCycles: 13, schoolQuarterOffset: 0, schoolPressureWeight: 0.2, schoolFundingWeight: 2, schoolInitiativeWeight: 10, schoolFundingFloor: 1, schoolFullFundingPerChild: 0, privateSchoolYearlyCost: 0, schoolPrivateBizIds: 'BIZ-00226,BIZ-00281,BIZ-00279' };
const HOODS = ['Downtown', 'Temescal', 'Rockridge', 'Fruitvale', 'East Oakland', 'Chinatown', 'Laurel', 'Eastlake'];
function demo(edu) {
  const d = {};
  HOODS.forEach((h, i) => { d[h] = { neighborhood: h, students: 200 + i, education: Object.assign({}, edu[h] || { quality: 7.5, gradRate: 87.5, readiness: 58, teacher: 7.5, funding: 13000 }) }; });
  return d;
}
function ctxFor(opts) {
  const nState = {}, crime = {}, init = {};
  HOODS.forEach(h => { nState[h] = { housingPressure: 3, crimeIndex: 0.7 }; crime[h] = { propertyLevel: 40, violentLevel: 30 }; });
  Object.assign(nState, opts.nState || {}); Object.keys(opts.crime || {}).forEach(h => Object.assign(crime[h], opts.crime[h]));
  Object.keys(opts.init || {}).forEach(h => { init[h] = { schoolQuality: opts.init[h] }; });
  return { config: Object.assign({}, SCHOOL_DIALS, opts.config || {}), summary: { neighborhoodState: nState, crimeMetrics: { byNeighborhood: crime }, initiativeNeighborhoodEffects: init } };
}
function run(d, opts, cycles) {
  let ctx; for (let i = 0; i < (cycles || 1); i++) { ctx = ctxFor(opts || {}); sb.driftNeighborhoodEducation_(ctx, d); }
  return ctx;
}

console.log('engine.192 — a flat city holds still');
(function () {
  const d = demo({}); run(d, {}, 50);
  check('all hoods equal → nothing moves in 50 Cycles', HOODS.every(h => d[h].education.quality === 7.5 && d[h].education.gradRate === 87.5 && d[h].education.funding === 13000),
    JSON.stringify(d.Downtown.education));
})();

console.log('engine.192 — the live backfill under live-shaped causes');
(function () {
  // the live table: Rockridge 9/95/78/9/15000, East Oakland 7/85/52/7/11000, the rest between
  const d = demo({ Rockridge: { quality: 9, gradRate: 95, readiness: 78, teacher: 9, funding: 15000 }, 'East Oakland': { quality: 7, gradRate: 85, readiness: 52, teacher: 7, funding: 11000 },
    Downtown: { quality: 8, gradRate: 91, readiness: 66, teacher: 8, funding: 14500 } });
  const ctx = run(d, {}, 1);
  const rk = ctx.summary.schoolDrift.Rockridge;
  check('S.schoolDrift published with prev/now/causes per hood', rk && rk.prev.quality === 9 && typeof rk.now.quality === 'number' && 'funding' in rk.causes);
  check('one Cycle moves quality by at most the step (0.1) + pull', HOODS.every(h => Math.abs(ctx.summary.schoolDrift[h].now.quality - ctx.summary.schoolDrift[h].prev.quality) <= 0.1 + 0.02 * 2.5 + 1e-9));
  run(d, {}, 30);
  check('30 flat Cycles: Rockridge stays above East Oakland (the money still says so)', d.Rockridge.education.quality > d['East Oakland'].education.quality + 0.5,
    d.Rockridge.education.quality + ' vs ' + d['East Oakland'].education.quality);
  check('30 flat Cycles: nothing pinned at a bound', HOODS.every(h => d[h].education.quality > 1 && d[h].education.quality < 10 && d[h].education.gradRate < 99));
  check('Funding untouched with no education initiative', HOODS.every(h => [11000, 13000, 14500, 15000].indexOf(d[h].education.funding) >= 0));
})();

console.log('engine.192 — a cause moves a hood, and it comes back when the cause clears');
(function () {
  const d = demo({});
  run(d, { crime: { Fruitvale: { propertyLevel: 80, violentLevel: 70 } }, nState: { Fruitvale: { housingPressure: 8, crimeIndex: 1.5 } } }, 20);
  const low = d.Fruitvale.education.quality;
  check('20 Cycles of high crime (its housing number 8 counts for nothing): Fruitvale quality falls, the others hold', low < 7.5 - 1.0 && d.Temescal.education.quality >= 7.4, low + ' / ' + d.Temescal.education.quality);
  check('gradRate lags quality down (below 87.5, above the dropout bar)', d.Fruitvale.education.gradRate < 87.5 && d.Fruitvale.education.gradRate > 65, String(d.Fruitvale.education.gradRate));
  check('readiness lags too', d.Fruitvale.education.readiness < 58);
  run(d, {}, 60);
  check('60 quiet Cycles after the cause clears: Fruitvale recovers most of the way (pull)', d.Fruitvale.education.quality > low + 0.5 && d.Fruitvale.education.quality <= 7.5, low + ' → ' + d.Fruitvale.education.quality);
})();

console.log('engine.192 — an education initiative is the one thing that moves Funding');
(function () {
  const d = demo({});
  run(d, { init: { Chinatown: 0.05 } }, 10);
  check('10 delivering Cycles: Chinatown funding grows ~2%/Cycle', d.Chinatown.education.funding > 13000 * 1.2 && d.Chinatown.education.funding < 13000 * 1.25, String(d.Chinatown.education.funding));
  check('Chinatown quality and teacher rise; the others do not', d.Chinatown.education.quality > 7.9 && d.Chinatown.education.teacher > 7.7 && d.Laurel.education.quality <= 7.5, d.Chinatown.education.quality + '/' + d.Chinatown.education.teacher);
  check('config keys steer: step 0.5 moves faster', (() => { const e = demo({}); run(e, { init: { Chinatown: 0.05 }, config: { schoolDriftStep: 0.5 } }, 10); return e.Chinatown.education.quality > d.Chinatown.education.quality; })());
})();

console.log('engine.192 — bounds hold under 200 hostile Cycles');
(function () {
  const d = demo({});
  run(d, { crime: { Downtown: { propertyLevel: 95, violentLevel: 95 } }, nState: { Downtown: { housingPressure: 10 } }, init: { Rockridge: 0.2 } }, 200);
  check('worst hood bottoms at 1, best tops at 10, no NaN', d.Downtown.education.quality >= 1 && d.Rockridge.education.quality <= 10 && HOODS.every(h => !isNaN(d[h].education.quality) && !isNaN(d[h].education.gradRate)),
    d.Downtown.education.quality + ' / ' + d.Rockridge.education.quality);
  check('gradRate floor 40, readiness floor 20', d.Downtown.education.gradRate >= 40 && d.Downtown.education.readiness >= 20);
  check('DROPOUT bar (65) is reachable by a real cause', d.Downtown.education.gradRate < 65, String(d.Downtown.education.gradRate));
})();

console.log('engine.192 — rows without the columns are left alone');
(function () {
  const d = { Downtown: { neighborhood: 'Downtown', students: 10, education: null } };
  const ctx = run(d, {}, 1);
  check('no education → no drift, empty S.schoolDrift', d.Downtown.education === null && Object.keys(ctx.summary.schoolDrift).length === 0);
})();

// ════════ engine.396 Task 2a — the weights as dials, the floor, the mark, the standing school, the public quarter ════════
const MAIN_DRIFT = (() => { // the drift as it stood before engine.396 Task 2a (commit 861f4f405), for the byte-same check; absent in a tree with no git → skipped
  try { const src = require('child_process').execSync('git show 861f4f405:phase03-population/updateNeighborhoodDemographics.js', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const m = { Logger: { log: () => {} }, Math, Object, Array, Number, String, JSON, Date, isFinite, isNaN, parseFloat, parseInt, console, safeRand_: () => () => 0.5, pushMissingConfigWarning_: () => {}, simYearOf_: () => 2042 };
    vm.createContext(m); vm.runInContext(src, m); return /schoolPressureWeight/.test(src) ? null : m; } catch (e) { return null; }
})();
const LIVE = { Rockridge: { quality: 8.29, gradRate: 91, readiness: 67, teacher: 8.1, funding: 15000 }, 'East Oakland': { quality: 6.6, gradRate: 83, readiness: 47, teacher: 6.7, funding: 11000 },
  Downtown: { quality: 7.04, gradRate: 85, readiness: 52, teacher: 7.2, funding: 14500 }, Fruitvale: { quality: 6.31, gradRate: 81.5, readiness: 44, teacher: 6.5, funding: 12000 } };
const LIVE_OPTS = { nState: { Downtown: { housingPressure: 6.5, crimeIndex: 0.9 }, Fruitvale: { housingPressure: 10, crimeIndex: 1.1 }, Rockridge: { housingPressure: 0, crimeIndex: 0.3 }, 'East Oakland': { housingPressure: 1.7, crimeIndex: 1.4 } },
  crime: { Downtown: { propertyLevel: 61, violentLevel: 37 }, 'East Oakland': { propertyLevel: 55, violentLevel: 49 }, Rockridge: { propertyLevel: 13, violentLevel: 7 } }, init: { Fruitvale: 0.03 } };

console.log('engine.396 — at the seeds the drift is the one main carries');
(function () {
  if (!MAIN_DRIFT) { console.log('  (no git, or the pre-2a commit is not in this clone: byte-same check skipped)'); return; }
  const a = demo(LIVE), b = demo(LIVE);
  let same = true, at = '';
  for (let i = 0; i < 60 && same; i++) {
    sb.driftNeighborhoodEducation_(ctxFor(LIVE_OPTS), a);
    // engine.403: main still carried the housing-number term; with every hood's number at 0 it is 0 there, so the
    // drift today (which never reads the number) must equal main on the zeroed hoods, while running on the real ones.
    const zero = JSON.parse(JSON.stringify(LIVE_OPTS)); HOODS.forEach(h => { zero.nState[h] = Object.assign({ crimeIndex: 0.7 }, zero.nState[h] || {}, { housingPressure: 0 }); });
    const cm = ctxFor(zero); cm.config = {}; MAIN_DRIFT.driftNeighborhoodEducation_(cm, b);
    if (JSON.stringify(a) !== JSON.stringify(b)) { same = false; at = 'Cycle ' + (i + 1); }
  }
  check('60 Cycles on live-shaped hoods (housing number 0–10), crime, an initiative: every cell equal to main with the number at 0', same, at);
})();

console.log('engine.396 — the weights steer, and a missing one stops the drift by name');
(function () {
  const q = (cfg, opts) => { const d = demo(LIVE); run(d, Object.assign({}, LIVE_OPTS, opts || {}, { config: cfg }), 10); return d; };
  const base = q({});
  // engine.403 (ruled 2026-12-12): the housing number never moves a hood's schools.
  const hi = q({}, { nState: Object.assign({}, LIVE_OPTS.nState, { Fruitvale: { housingPressure: 10, crimeIndex: 1.1 } }) });
  const lo = q({}, { nState: Object.assign({}, LIVE_OPTS.nState, { Fruitvale: { housingPressure: 0, crimeIndex: 1.1 } }) });
  check('engine.403 a hood at 10 on the housing number has the same schools as at 0 after 10 Cycles', JSON.stringify(hi) === JSON.stringify(lo), hi.Fruitvale.education.quality + ' vs ' + lo.Fruitvale.education.quality);
  check('engine.403 the drift reads no schoolPressureWeight: a config without it runs', (() => { try { const c = ctxFor({}); delete c.config.schoolPressureWeight; sb.driftNeighborhoodEducation_(c, demo({})); return true; } catch (e) { return false; } })());
  check('funding weight 0: Rockridge loses its funding lift', q({ schoolFundingWeight: 0, schoolDriftStep: 1 }).Rockridge.education.quality <= q({ schoolDriftStep: 1 }).Rockridge.education.quality);
  check('initiative weight 0: the initiative hood loses its lift', q({ schoolInitiativeWeight: 0 }).Fruitvale.education.quality < base.Fruitvale.education.quality);
  for (const k of ['schoolFundingWeight', 'schoolInitiativeWeight', 'schoolFundingFloor', 'schoolFullFundingPerChild']) {
    let named = false; try { const c = ctxFor({}); delete c.config[k]; sb.driftNeighborhoodEducation_(c, demo({})); } catch (e) { named = /engine\.396/.test(e.message) && e.message.indexOf(k) >= 0; }
    check(k + ' missing stops the drift by name', named);
  }
})();

console.log('engine.396 — "Hold it, with a floor" / "Yes, size counts"');
(function () {
  const poor = () => demo({ 'East Oakland': { quality: 6, gradRate: 80, readiness: 40, teacher: 6, funding: 9000 } });
  const a = poor(), b = poor();
  run(a, {}, 600); run(b, { config: { schoolFundingFloor: 7 } }, 600);
  check('no floor: a hood at 9000 against a 13000 median settles under 3.5', a['East Oakland'].education.quality < 3.5, String(a['East Oakland'].education.quality));
  check('floor 7: the same hood settles higher than without it (the funding cause still drags; the floor lifts where it rests)', b['East Oakland'].education.quality > a['East Oakland'].education.quality + 0.5, a['East Oakland'].education.quality + ' vs ' + b['East Oakland'].education.quality);
  const flat = (mark, funding) => { const d = demo({}); HOODS.forEach(h => { d[h].education.funding = funding; }); run(d, { config: { schoolFullFundingPerChild: mark } }, 60); return d.Temescal.education.quality; };
  check('mark unset: every hood funded alike holds still, whatever the size (the spend cancels)', flat(0, 8000) === 7.5 && flat(0, 20000) === 7.5);
  check('mark 13000: all hoods at 20000 rise, all at 8000 fall — size counts', flat(13000, 20000) > 7.5 && flat(13000, 8000) < 7.5, flat(13000, 20000) + ' / ' + flat(13000, 8000));
  check('mark 13000, all at 13000: holds still', flat(13000, 13000) === 7.5);
})();

console.log('engine.396 — a standing school lifts its hood and never grows Funding');
(function () {
  const d = demo({}); let ctx;
  for (let i = 0; i < 20; i++) { ctx = ctxFor({}); ctx.summary.schoolStandingLift = { Laurel: 0.03 }; sb.driftNeighborhoodEducation_(ctx, d); }
  check('quality rose in the hood with the school', d.Laurel.education.quality > 7.5, String(d.Laurel.education.quality));
  check('its Funding did not move (the initiative bus grows it; the standing map does not)', d.Laurel.education.funding === 13000, String(d.Laurel.education.funding));
  const e = demo({}); run(e, { init: { Laurel: 0.03 } }, 20);
  check('the same lift through the initiative bus does grow Funding (today\'s rule, unchanged)', e.Laurel.education.funding > 13000);
})();

console.log('engine.396 — public school is part of the hood tax: the city pays nothing');
load(sb, 'phase02-world-state/applyInitiativeImplementationEffects.js');
(function () {
  // builder 2026-12-11: "No one said to have city actually pay and we already decided it was part of tax"
  check('no public-school payment step in the engine', typeof sb.postPublicSchools_ === 'undefined' && typeof sb.postTreasuryExpense_ === 'undefined');
  const intents = [];
  sb.queueAppendIntent_ = (c, tab, row) => { intents.push({ tab, row }); };
  const nState = {}; HOODS.forEach(h => { nState[h] = { medianRent: 2400, housingPressure: 3 }; });
  const ctx = { config: Object.assign({}, SCHOOL_DIALS), summary: { cycleId: 117, neighborhoodState: nState, treasury: { balance: 1e9, cycle: 117, entries: 0 } } };
  const d = demo({}); sb.driftNeighborhoodEducation_(ctx, d);
  check('a school-quarter week: the drift posts nothing to City_Treasury and leaves the balance', intents.length === 0 && ctx.summary.treasury.balance === 1e9);
  const led = sb.readTreasuryLedger_([['Cycle', 'Entry', 'Amount', 'Counterparty', 'BalanceAfter', 'Note'], [104, 'EXPENSE', -5, 'PUBLIC-SCHOOLS', 95, ''], [118, 'EXPENSE', -1, 'INIT-1', 94, '']]);
  check('the treasury reader keeps no school marker', !('lastSchoolCycle' in led) && led.balance === 94);
})();

// ════════ engine.396 Task 2b — the school quarter, private side ════════
console.log('engine.396 — the hood line, the path before any bill, the private quarter');
load(sb, 'phase05-citizens/generationalWealthEngine.js');
load(sb, 'phase05-citizens/runCivicRoleEngine.js'); // eclUrnPick_ / eclPoolLines_ (one global scope in Apps Script)
(function () {
  // the plan, pure
  const P = sb.schoolPathPlan_;
  const hh = (id, hood, nw, kids, adults) => ({ id, hood, nw, kids, adults: adults === undefined ? 2 : adults });
  const five = [hh('A', 'Laurel', 100, 1), hh('B', 'Laurel', 200, 1), hh('C', 'Laurel', 300, 1), hh('D', 'Laurel', 400, 0), hh('E', 'Laurel', 500, 2)];
  let pl = P(five);
  check('the line is the median of every household with an adult, childless ones included', pl.lines.Laurel === 300);
  check('strictly over → private; at the line or under → public; no child → no path', pl.paths.E === 'private' && pl.paths.C === 'public' && pl.paths.A === 'public' && pl.paths.B === 'public' && !('D' in pl.paths));
  check('row order does not move anything', JSON.stringify(P(five.slice().reverse()).paths.E) === '"private"' && P(five.slice().reverse()).lines.Laurel === 300);
  check('a lone household is its own line → public', P([hh('A', 'Ivy Hill', 9e6, 3)]).paths.A === 'public');
  check('an even hood: the line is the mean of the middle two', P([hh('A', 'X', 100, 1), hh('B', 'X', 300, 1)]).lines.X === 200 && P([hh('A', 'X', 100, 1), hh('B', 'X', 300, 1)]).paths.B === 'private');
  check('a household with no adult is off the line and public', (() => { const r = P([hh('A', 'X', 0, 1, 0), hh('B', 'X', 100, 1), hh('C', 'X', 300, 1)]); return r.lines.X === 200 && r.paths.A === 'public'; })());
  check('each hood its own line', (() => { const r = P([hh('A', 'X', 100, 1), hh('B', 'X', 300, 1), hh('C', 'X', 500, 1), hh('D', 'Y', 600, 1), hh('E', 'Y', 800, 1), hh('F', 'Y', 1000, 1)]); return r.paths.C === 'private' && r.paths.D === 'public' && r.paths.F === 'private'; })());

  // the quarter, end to end on a stub sheet
  const LH = ['POPID', 'First', 'Last', 'BirthYear', 'Status', 'ClockMode', 'EconomicProfileKey', 'HouseholdId', 'NetWorth', 'DebtLevel', 'Income', 'WealthLevel', 'InheritanceReceived', 'LifeHistory'];
  const lrow = (o) => LH.map(k => o[k] === undefined ? '' : o[k]);
  const Y = 2042;
  const people = () => [
    lrow({ POPID: 'P1', BirthYear: Y - 40, Status: 'Active', HouseholdId: 'H1', NetWorth: 600000, DebtLevel: 1, Income: 90000 }),
    lrow({ POPID: 'P2', BirthYear: Y - 38, Status: 'Active', HouseholdId: 'H1', NetWorth: 200000, DebtLevel: 1, Income: 60000 }),
    lrow({ POPID: 'K1', BirthYear: Y - 10, Status: 'Active', HouseholdId: 'H1', NetWorth: '' }),
    lrow({ POPID: 'K2', BirthYear: Y - 3, Status: 'Active', HouseholdId: 'H1', NetWorth: '' }),                     // under 5: not billed
    lrow({ POPID: 'K3', BirthYear: Y - 16, Status: 'Active', HouseholdId: 'H1', ClockMode: 'GAME', NetWorth: '' }), // athlete: not a pupil
    lrow({ POPID: 'P3', BirthYear: Y - 45, Status: 'Active', HouseholdId: 'H2', NetWorth: 300000, DebtLevel: 0, Income: 70000 }),
    lrow({ POPID: 'K4', BirthYear: Y - 8, Status: 'Active', HouseholdId: 'H2', NetWorth: '' }),
    lrow({ POPID: 'P4', BirthYear: Y - 50, Status: 'Active', HouseholdId: 'H3', NetWorth: 100000, DebtLevel: 0, Income: 50000 }),
    lrow({ POPID: 'P5', BirthYear: Y - 41, Status: 'Active', HouseholdId: 'H4', NetWorth: 5000, DebtLevel: 2, Income: 40000 }),
    lrow({ POPID: 'K5', BirthYear: Y - 12, Status: 'Active', HouseholdId: 'H4', NetWorth: '' }),
    lrow({ POPID: 'P6', BirthYear: Y - 44, Status: 'Active', HouseholdId: 'H5', NetWorth: 1000, DebtLevel: 0, Income: 30000 })
  ];
  const HHH = ['HouseholdId', 'Members', 'Neighborhood', 'Status'];
  const hrows = (extra) => [HHH.concat(extra || []),
    ['H1', '["P1","P2","K1","K2","K3"]', 'Rockridge', 'active'], ['H2', '["P3","K4"]', 'Rockridge', 'active'], ['H3', '["P4"]', 'Rockridge', 'active'],
    ['H4', '["P5","K5"]', 'Fruitvale', 'active'], ['H5', '["P6"]', 'Fruitvale', 'active']].map((r, i) => i === 0 ? r : r.concat((extra || []).map(() => '')));
  const sheetOf = (grid) => { const writes = []; return { grid, writes,
    getDataRange() { return { getValues: () => grid.map(r => r.slice()) }; }, getLastColumn() { return grid[0].length; }, getMaxColumns() { return grid[0].length + 2; }, insertColumnsAfter() {},
    getRange(r, c, nr, nc) { return { setValues(v) { writes.push({ r, c, n: v.length }); for (let i = 0; i < v.length; i++) for (let j = 0; j < v[i].length; j++) { while (grid[r - 1 + i].length < c + j) grid[r - 1 + i].push(''); grid[r - 1 + i][c - 1 + j] = v[i][j]; } },
      setValue(v) { writes.push({ r, c, n: 1 }); grid[r - 1][c - 1] = v; } }; } }; };
  sb.simYearOf_ = () => Y; const errors = []; sb.logEngineError_ = (c, w, e) => errors.push(w + ': ' + e.message);
  const mk = (cfg, cycle, grid) => { const sheet = sheetOf(grid || hrows());
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, cfg), ledger: { headers: LH.slice(), rows: people(), dirty: false },
      summary: { cycleId: cycle, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    const res = sb.collectPrivateSchool_({ getSheetByName: n => n === 'Household_Ledger' ? sheet : null }, ctx, cycle); return { ctx, res, sheet }; };
  const cell = (m, id, col) => { const g = m.sheet.grid, r = g.find(x => x[0] === id); return r[g[0].indexOf(col)]; };
  const nw = (m, pop) => m.ctx.ledger.rows.find(r => r[0] === pop)[LH.indexOf('NetWorth')];
  let m = mk({}, 117);
  check('dial at 0 on a quarter week: nothing decided, written or billed, no column added', m.res.quarter === false && m.sheet.writes.length === 0 && m.sheet.grid[0].length === 4 && nw(m, 'P1') === 600000);
  m = mk({ privateSchoolYearlyCost: 24000 }, 118);
  check('not a quarter week: nothing', m.res.quarter === false && m.sheet.writes.length === 0);
  m = mk({ privateSchoolYearlyCost: 24000 }, 117);
  // Rockridge line: households 800k, 300k, 100k → 300k. H1 over → private; H2 at the line → public. Fruitvale: 5k, 1k → 3k; H4 over → private.
  check('the two headers are added once', m.sheet.grid[0].indexOf('SchoolPath') === 4 && m.sheet.grid[0].indexOf('SchoolPathCycle') === 5);
  check('over the line → private; at the line → blank; every family read carries the Cycle', cell(m, 'H1', 'SchoolPath') === 'private' && cell(m, 'H2', 'SchoolPath') === '' && cell(m, 'H4', 'SchoolPath') === 'private' && cell(m, 'H1', 'SchoolPathCycle') === 117 && cell(m, 'H2', 'SchoolPathCycle') === 117 && cell(m, 'H3', 'SchoolPathCycle') === '');
  // H1: one pupil (10); the 3-year-old and the athlete are not billed. ratio = 4000 / median(4000, 2000, 2400)=2400 → 1.6667; bill = 24000/4*1.6667 = 10000
  check('the bill: pupils 5–17 only x cost/4 x the rent ratio, split by net-worth share, to the dollar', nw(m, 'P1') === 600000 - 7500 && nw(m, 'P2') === 200000 - 2500, nw(m, 'P1') + ' / ' + nw(m, 'P2'));
  check('minors are never charged', ['K1', 'K2', 'K3', 'K4', 'K5'].every(k => nw(m, k) === ''));
  check('a public family pays nothing', nw(m, 'P3') === 300000 && nw(m, 'P4') === 100000);
  // H4 Fruitvale: ratio 2000/2400 → bill 5000 = all of P5's 5000 → pays in full, no borrow; make it short below
  check('a family over its hood line in a cheap hood pays the smaller bill', nw(m, 'P5') === 0 && m.res.borrowed === 0, String(nw(m, 'P5')));
  const life = (mm, pop) => String(mm.ctx.ledger.rows.find(r => r[0] === pop)[LH.indexOf('LifeHistory')]);
  // builder 2026-12-11: "Every adult, whole bill" — each adult's line carries what the family paid, not the adult's share
  check('every adult of a private family carries the line with the family\'s whole bill', /\[Family\] The family paid \$10000 for the quarter at a private school in Rockridge, 1 child\.$/.test(life(m, 'P1')) && /\[Family\] The family paid \$10000 for the quarter at a private school in Rockridge, 1 child\.$/.test(life(m, 'P2')) && /The family paid \$5000 .* in Fruitvale, 1 child\.$/.test(life(m, 'P5')) && m.res.lines === 3 && m.ctx.ledger.dirty === true, life(m, 'P2'));
  check('no line on a public family or a child', life(m, 'P3') === '' && life(m, 'P4') === '' && ['K1', 'K4', 'K5'].every(k => life(m, k) === ''));
  // "Name it if there is one": the hood's place off Business_Ledger, by the listed ids; two in one hood → the lower id
  const BL = [['BIZ_ID', 'Name', 'Neighborhood'], ['BIZ-00226', 'Hillside Preparatory', 'Rockridge'], ['BIZ-00281', 'Laurel Music School', 'Laurel'], ['BIZ-00279', 'MacArthur Tutoring Center', 'Laurel'], ['BIZ-00016', 'Oakland City Schools', 'Rockridge']];
  const named2 = (() => { const sheet = sheetOf(hrows()), biz = sheetOf(BL.map(r => r.slice()));
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: people(), dirty: false }, summary: { cycleId: 117, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    sb.collectPrivateSchool_({ getSheetByName: n => n === 'Household_Ledger' ? sheet : n === 'Business_Ledger' ? biz : null }, ctx, 117);
    return { ctx, places: sb.schoolPrivatePlaceByHood_({ getSheetByName: () => biz }, sb.schoolPrivatePlaceIds_(ctx)) }; })();
  check('the line names the hood\'s private place; a hood with none says a private school in <hood>', /at Hillside Preparatory, 1 child\.$/.test(life(named2, 'P1')) && /at a private school in Fruitvale, 1 child\.$/.test(life(named2, 'P5')), life(named2, 'P1'));
  check('only listed ids count (a public school in the hood is never named); two in a hood → the lower id', named2.places.Rockridge === 'Hillside Preparatory' && named2.places.Laurel === 'MacArthur Tutoring Center');
  // an adult who paid nothing (no net worth) still carries the family's line
  const zero = (() => { const sheet = sheetOf(hrows()); const ppl = people(); ppl[1][LH.indexOf('NetWorth')] = 0;
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: ppl, dirty: false }, summary: { cycleId: 117, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    sb.collectPrivateSchool_({ getSheetByName: n => n === 'Household_Ledger' ? sheet : null }, ctx, 117); return { ctx }; })();
  check('an adult with a zero share is not charged and still carries the line', nw(zero, 'P2') === 0 && /The family paid \$10000/.test(life(zero, 'P2')) && nw(zero, 'P1') === 600000 - 10000);
  // the builder's words, once on the ECL pool, are what print
  const ecl = (() => { const sheet = sheetOf(hrows());
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: people(), dirty: false }, summary: { cycleId: 117, contentLedger: { lines: { 'lifeEvent.school.private': [{ text: 'Paid {amount} this quarter at {place} for {children}.', weight: 1 }] } }, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    sb.collectPrivateSchool_({ getSheetByName: n => n === 'Household_Ledger' ? sheet : null }, ctx, 117); return { ctx }; })();
  check('an ECL line on lifeEvent.school.private is used, its slots filled', /\[Family\] Paid \$10000 this quarter at a private school in Rockridge for 1 child\.$/.test(life(ecl, 'P1')), life(ecl, 'P1'));
  let namedIds = false; try { const c = { config: Object.assign({}, SCHOOL_DIALS), summary: { cycleId: 118 }, ledger: { headers: LH, rows: [] } }; delete c.config.schoolPrivateBizIds; sb.collectPrivateSchool_({ getSheetByName: () => null }, c, 118); } catch (e) { namedIds = /engine\.396/.test(e.message) && /schoolPrivateBizIds/.test(e.message); }
  check('schoolPrivateBizIds missing stops the step by name, on a week that is no quarter', namedIds);
  check('the count is published', m.res.families === 3 && m.res.privateFamilies === 2 && m.res.children === 2 && m.res.collected === 15000 && m.ctx.summary.privateSchools.lines.Rockridge === 300000);
  check('the marks went back as column vectors (two writes + the header), not a cell at a time', m.sheet.writes.length === 3);
  const short = mk({ privateSchoolYearlyCost: 48000 }, 117);
  check('a family that cannot cover the quarter borrows by the shock rule: NetWorth 0, DebtLevel +1', nw(short, 'P5') === 0 && short.ctx.ledger.rows.find(r => r[0] === 'P5')[LH.indexOf('DebtLevel')] === 3 && short.res.borrowed === 1);
  check('the adult who borrowed: the same line as everyone, no borrow tail', /in Fruitvale, 1 child\.?$/.test(String(short.ctx.ledger.rows.find(r => r[0] === 'P5')[LH.indexOf('LifeHistory')])), String(short.ctx.ledger.rows.find(r => r[0] === 'P5')[LH.indexOf('LifeHistory')]));
  // the same sheet a quarter later: P1's household fell under → the mark clears
  const g2 = m.sheet.grid.map(r => r.slice());
  const again = (() => { const sheet = sheetOf(g2); const ppl = people(); ppl[0][LH.indexOf('NetWorth')] = 1000; ppl[1][LH.indexOf('NetWorth')] = 1000;
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: ppl, dirty: false }, summary: { cycleId: 130, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    const res = sb.collectPrivateSchool_({ getSheetByName: () => sheet }, ctx, 130); return { res, sheet }; })();
  check('next quarter, a family now under its line: the mark clears, H2 (now over) is private', cell(again, 'H1', 'SchoolPath') === '' && cell(again, 'H2', 'SchoolPath') === 'private' && cell(again, 'H1', 'SchoolPathCycle') === 130 && again.res.pathChanges === 2);
  const twice = (() => { const sheet = sheetOf(m.sheet.grid.map(r => r.slice())); const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000, schoolQuarterOffset: 4 }), ledger: { headers: LH.slice(), rows: people(), dirty: false }, summary: { cycleId: 121, neighborhoodState: { Rockridge: { medianRent: 4000 } } } };
    return sb.collectPrivateSchool_({ getSheetByName: () => sheet }, ctx, 121); })();
  check('decided at week 13, the dial then moved to week 17: nobody billed twice inside half a quarter', twice.quarter === false && twice.payers === 0);
  const thrown = (() => { const sheet = sheetOf(hrows()); const keep = sb.cityChargeNetWorth_; sb.cityChargeNetWorth_ = () => { throw new Error('boom'); };
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: people(), dirty: false }, summary: { cycleId: 117, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    let threw = false; try { sb.collectPrivateSchool_({ getSheetByName: () => sheet }, ctx, 117); } catch (e) { threw = true; } sb.cityChargeNetWorth_ = keep; return { threw, sheet }; })();
  check('the marks land before any charge: a throw in the bills leaves the marks written', thrown.threw && cell(thrown, 'H1', 'SchoolPath') === 'private' && cell(thrown, 'H1', 'SchoolPathCycle') === 117);
  const gone = (() => { const g = m.sheet.grid.map(r => r.slice()); g[1][3] = 'dissolved'; const sheet = sheetOf(g);
    const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: people(), dirty: false }, summary: { cycleId: 130, neighborhoodState: { Rockridge: { medianRent: 4000 }, Fruitvale: { medianRent: 2000 }, Laurel: { medianRent: 2400 } } } };
    sb.collectPrivateSchool_({ getSheetByName: () => sheet }, ctx, 130); return { sheet }; })();
  check('a household no longer Active loses its private mark at the next quarter', cell(gone, 'H1', 'SchoolPath') === '');
  const noRent = (() => { errors.length = 0; const sheet = sheetOf(hrows()); const ctx = { config: Object.assign({}, SCHOOL_DIALS, { privateSchoolYearlyCost: 24000 }), ledger: { headers: LH.slice(), rows: people(), dirty: false }, summary: { cycleId: 117, neighborhoodState: { Rockridge: { medianRent: 4000 }, Laurel: { medianRent: 2400 } } } };
    const res = sb.collectPrivateSchool_({ getSheetByName: () => sheet }, ctx, 117); return { res, ctx, sheet }; })();
  check('a hood with no rent reading: the family is not billed, stays public (no mark), and Engine_Errors names it', noRent.ctx.ledger.rows.find(r => r[0] === 'P5')[LH.indexOf('NetWorth')] === 5000 && cell(noRent, 'H4', 'SchoolPath') === '' && cell(noRent, 'H1', 'SchoolPath') === 'private' && errors.some(e => /H4 is over the line in Fruitvale/.test(e)));
  let named = false; try { const c = { config: Object.assign({}, SCHOOL_DIALS), summary: { cycleId: 118 }, ledger: { headers: LH, rows: [] } }; delete c.config.privateSchoolYearlyCost; sb.collectPrivateSchool_({ getSheetByName: () => null }, c, 118); } catch (e) { named = /engine\.396/.test(e.message) && /privateSchoolYearlyCost/.test(e.message); }
  check('privateSchoolYearlyCost missing stops the step by name, on a week that is no quarter', named);
})();

console.log('civic.55 T3 — the Mayor\'s school visit lifts its hood like a standing school, never Funding');
(function () {
  load(sb, 'phase05-citizens/mayorVisitEngine.js');
  const on = { mayorVisitsOn: 1 };
  const carry = { cycle: 121, mayorVisitCarry: { school: { Chinatown: 0.05 }, biz: {}, tail: {} } };
  const mk = (cfg, prev) => { const c = ctxFor({ config: cfg }); c.summary.cycleId = 122; c.summary.previousCycleState = prev; return c; };
  const a = demo({}), b = demo({}), off = demo({});
  sb.driftNeighborhoodEducation_(mk(on, null), a);
  sb.driftNeighborhoodEducation_(mk(on, carry), b);
  sb.driftNeighborhoodEducation_(mk({ mayorVisitsOn: 0 }, carry), off);
  check('visited Chinatown moves up, Funding unchanged', b.Chinatown.education.quality > a.Chinatown.education.quality && b.Chinatown.education.funding === a.Chinatown.education.funding);
  check('the other hoods are as without the visit', HOODS.filter(h => h !== 'Chinatown').every(h => b[h].education.quality === a[h].education.quality));
  check('switched off, the carried lift does not land', JSON.stringify(off) === JSON.stringify(a));
})();

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
