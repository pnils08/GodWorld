/**
 * commuteFlowEngine — unresolved-class accounting (chase §S-E A6, S409).
 *
 * C105 logged "705/915 resolved, 210 unresolved" and the gap read it as a
 * fifth of the commute model running blind. Live check: 210 = 143 employers
 * at 'City-wide' (by design, no hood) + 67 citizens on the UNTRACKED
 * off-ledger sentinel, which the engine filed as a dangling BIZ-ID. Real
 * failures were 0. This proves each class lands in its own counter and the
 * log line says which are by-design.
 *
 * Run: node scripts/commuteFlowEngine.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const logs = [];
global.Logger = { log(m) { logs.push(String(m)); } };
const src = fs.readFileSync(path.resolve(__dirname, '../phase02-world-state/commuteFlowEngine.js'), 'utf8');
// S423 engine.99 #9: the child-area fold is the Phase-1 seed's accessor now.
const loaderSrc = fs.readFileSync(path.resolve(__dirname, '../phase01-config/canonNeighborhoodLoader.js'), 'utf8');
const E = new Function(loaderSrc + src + '\nreturn { buildCommuteFlows_: buildCommuteFlows_ };')();
const HOODS = ['Temescal', 'Fruitvale', 'Downtown', 'Rockridge', 'Laurel', 'KONO', 'Uptown'];
const CANON_HOODS = { list: HOODS, set: Object.fromEntries(HOODS.map(h => [h.toLowerCase(), true])), core: HOODS,
  district: {}, byDistrict: {}, children: { 'old oakland': 'Downtown' }, childList: ['Old Oakland'] };

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

function sheetOf(values) {
  return { getDataRange() { return { getValues() { return values; } }; } };
}
const biz = [
  ['BIZ_ID', 'Name', 'Neighborhood', 'Employee_Count', 'Growth_Rate'],
  ['BIZ-1', 'Temescal Bakery', 'Temescal', 4, 2],
  ['BIZ-2', 'Oakland City Schools', 'City-wide', 900, 1],
  ['BIZ-3', 'Old Oakland Grill', 'Old Oakland', 6, 3],
  ['BIZ-4', 'No Hood Co', '', 2, 0],
];
const headers = ['POPID', 'Neighborhood', 'EmployerBizId', 'Status'];
const rows = [
  ['POP-1', 'Temescal', 'BIZ-1', 'Active'],        // same-hood
  ['POP-2', 'Fruitvale', 'BIZ-1', 'Active'],       // cross-hood
  ['POP-3', 'Downtown', 'BIZ-3', 'Active'],        // child fold Old Oakland -> Downtown (same-hood)
  ['POP-4', 'Rockridge', 'BIZ-2', 'Active'],       // city-wide -> nonHoodWorkplace
  ['POP-5', 'Laurel', 'UNTRACKED', 'Active'],      // off-ledger sentinel
  ['POP-6', 'Laurel', 'UNTRACKED', 'Active'],
  ['POP-7', 'KONO', 'BIZ-999', 'Active'],          // dangling biz-id -> unknownBiz
  ['POP-8', 'KONO', 'BIZ-4', 'Active'],            // biz without hood -> unknownHood
  ['POP-9', 'Uptown', '', 'Active'],               // no employer -> home
  ['POP-10', 'Uptown', 'SELF_EMPLOYED', 'Active'], // self-employed -> home
  ['POP-11', 'Uptown', 'BIZ-1', 'Deceased'],       // skipped
];
const ctx = {
  summary: { canonHoods: CANON_HOODS },
  ss: { getSheetByName(n) { return n === 'Business_Ledger' ? sheetOf(biz) : null; } },
  ledger: { headers, rows },
};
E.buildCommuteFlows_(ctx);
const st = ctx.summary.commuteFlowStats;

console.log('unresolved classes:');
check('citizens counted excludes deceased', st.citizens === 10, JSON.stringify(st));
check('resolved = 5 (2 employer-hood + 1 folded + 2 home)', st.resolved === 5, JSON.stringify(st));
check('unresolved = 5', st.unresolved === 5, JSON.stringify(st));
check('city-wide employer -> nonHoodWorkplace, not a failure', st.nonHoodWorkplace === 1);
check('UNTRACKED -> offLedger (2), never unknownBiz', st.offLedger === 2 && st.unknownBiz === 1, JSON.stringify(st));
check('dangling BIZ-ID -> unknownBiz (1)', st.unknownBiz === 1);
check('business with blank hood -> unknownHood (1)', st.unknownHood === 1);
check('noEmployer/SELF_EMPLOYED sit on the diagonal (2)', st.noEmployer === 2 && st.sameHood === 4, JSON.stringify(st));
check('Old Oakland folds to Downtown', ctx.summary.commuteFlows.Downtown && ctx.summary.commuteFlows.Downtown.Downtown === 1);
check('UNTRACKED never lands in the matrix', !Object.keys(ctx.summary.commuteInbound).includes('UNTRACKED'));

console.log('\nlog line:');
const line = logs.find(l => /buildCommuteFlows_ v1\.1/.test(l)) || '';
check('log names v1.1 and the breakdown', /5 unresolved \(1 city-wide\/non-hood, 2 off-ledger, 1 dangling biz-id, 1 biz without hood\)/.test(line), line);

// engine.369 Cut 1: a Retired citizen's employer key is the job they left — nobody crosses town for it.
console.log('\nretired rows:');
const ctxR = {
  summary: { canonHoods: CANON_HOODS },
  ss: { getSheetByName(n) { return n === 'Business_Ledger' ? sheetOf(biz) : null; } },
  ledger: { headers, rows: [
    ['POP-20', 'Fruitvale', 'BIZ-1', 'Active'],     // the control: Fruitvale -> Temescal
    ['POP-21', 'Fruitvale', 'BIZ-1', 'Retired'],    // tracked key kept from the job they left
    ['POP-22', 'Laurel', 'UNTRACKED', 'Retired'],   // off-ledger key kept
    ['POP-23', 'Rockridge', 'BIZ-2', 'Retired'],    // city-wide employer kept
  ] },
};
E.buildCommuteFlows_(ctxR);
const stR = ctxR.summary.commuteFlowStats, fR = ctxR.summary.commuteFlows;
check('the Active control still crosses to Temescal (1)', fR.Fruitvale && fR.Fruitvale.Temescal === 1, JSON.stringify(fR));
check('a Retired row with a tracked key stays home', fR.Fruitvale && fR.Fruitvale.Fruitvale === 1, JSON.stringify(fR));
check('Temescal inbound counts only the worker', ctxR.summary.commuteInbound.Temescal === 1, JSON.stringify(ctxR.summary.commuteInbound));
check('Retired UNTRACKED / city-wide keys are not unresolved', stR.unresolved === 0 && stR.offLedger === 0 && stR.nonHoodWorkplace === 0, JSON.stringify(stR));
check('all four still counted as citizens; three on the diagonal', stR.citizens === 4 && stR.sameHood === 3 && stR.crossHood === 1, JSON.stringify(stR));

console.log('\nretirees in hospital or custody (Cut 2):');
const ctxH = {
  summary: { canonHoods: CANON_HOODS },
  ss: { getSheetByName(n) { return n === 'Business_Ledger' ? sheetOf(biz) : null; } },
  ledger: { headers: headers.concat(['CareerStage']), rows: [
    ['POP-30', 'Fruitvale', 'BIZ-1', 'hospitalized', 'retired'],  // a retiree in hospital: home
    ['POP-31', 'Fruitvale', 'BIZ-1', 'detained', 'retired'],      // a retiree in custody: home
    ['POP-32', 'Fruitvale', 'BIZ-1', 'Active', 'retired'],        // Active with a stale stage: still commutes
    ['POP-33', 'Fruitvale', 'BIZ-1', 'hospitalized', 'senior'],   // a worker in hospital: as before
    ['POP-34', 'Fruitvale', 'BIZ-1', ' Retired ', 'senior'],      // stray whitespace
    ['POP-35', 'Fruitvale', 'BIZ-1', '', 'retired'],              // blank Status reads Active, as before
  ] },
};
E.buildCommuteFlows_(ctxH);
const fH = ctxH.summary.commuteFlows;
check('three stay home (hospital, custody, whitespace), three cross (stale-stage Active, hospitalized worker, blank Status)',
  fH.Fruitvale.Fruitvale === 3 && fH.Fruitvale.Temescal === 3, JSON.stringify(fH));

console.log('\n' + pass + '/' + (pass + fail) + ' passed');
process.exit(fail ? 1 : 0);
