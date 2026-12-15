/**
 * engine.369 Cut 1 — a Retired citizen has no career to stall.
 * detectCareerMobility_ (educationCareerEngine.js) stamped every non-deceased row and rolled the stagnation hook for any
 * BIZ- holder 40+ Cycles past a promotion. A Retired row is now skipped before the stamp and the roll.
 * Synthetic rows only. Run: node scripts/retiredCareerMobility.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const sandbox = { console, Logger: { log() {} } };
vm.createContext(sandbox);
for (const rel of [['utilities', 'unemployment.js'] /* engine.390 */, ['phase05-citizens', 'educationCareerEngine.js']]) {
  const p = path.join(__dirname, '..', ...rel);
  vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: p });
}

let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (d ? ' — ' + d : '')); } };

const headers = ['POPID', 'First', 'Last', 'Status', 'CareerStage', 'LastPromotionCycle', 'CareerMobility', 'EmployerBizId'];
const mk = () => [
  ['POP-A', 'Ada', 'Active', 'Active', 'senior', 10, '', 'BIZ-00001'],        // 110 Cycles since a promotion, tracked
  ['POP-R', 'Rae', 'Retired', 'Retired', 'retired', 10, 'kept', 'BIZ-00001'], // the job she left
  ['POP-H', 'Hal', 'Hospital', 'hospitalized', 'senior', 10, '', 'BIZ-00001'],
  ['POP-D', 'Dee', 'Dead', 'deceased', 'senior', 10, 'kept', 'BIZ-00001'],
  ['POP-S', 'Sam', 'Stale', 'Active', 'retired', 10, '', 'BIZ-00001'],        // Active with the old age-65 stage stamp: still read
  ['POP-Q', 'Quy', 'Quit', 'Retired', 'senior', 10, 'kept', 'BIZ-00001'],     // Retired by Status, stage never changed: skipped
  ['POP-W', 'Wyn', 'Ward', 'hospitalized', 'retired', 10, 'kept', 'BIZ-00001'], // Cut 2: a retiree in hospital
  ['POP-C', 'Cal', 'Cell', 'detained', 'retired', 10, 'kept', 'BIZ-00001'],     // Cut 2: a retiree in custody
  ['POP-T', 'Tess', 'Trim', ' Retired ', 'senior', 10, 'kept', 'BIZ-00001'],    // Cut 2: stray whitespace in Status
];
let draws = 0;
const rows = mk();
const ctx = { ledger: { headers, rows }, summary: {} };
const res = sandbox.detectCareerMobility_(ctx, 120, () => { draws++; return 0; }); // every roll hits
const hooks = (ctx.summary.storyHooks || []).filter(h => h.hookType === 'CAREER_STAGNATION').map(h => h.description);
const cell = id => rows.find(r => r[0] === id)[6];

check('the Active tracked row is stamped stagnant and draws the hook', cell('POP-A') === 'stagnant' && hooks.some(d => /^Ada Active /.test(d)), JSON.stringify([cell('POP-A'), hooks]));
check('the Retired row keeps its CareerMobility cell', cell('POP-R') === 'kept', cell('POP-R'));
check('no stagnation hook names the Retired row', !hooks.some(d => /Rae Retired/.test(d)), JSON.stringify(hooks));
check('a hospitalized worker is still read (not a retirement)', cell('POP-H') === 'stagnant' && hooks.some(d => /^Hal Hospital /.test(d)), JSON.stringify(hooks));
check('the deceased row is untouched, as before', cell('POP-D') === 'kept');
check('the test is Status, not the stored stage: an Active row staged retired is still read', cell('POP-S') === 'stagnant' && hooks.some(d => /^Sam Stale /.test(d)), JSON.stringify([cell('POP-S'), hooks]));
check('a Retired row with a working stage is skipped', cell('POP-Q') === 'kept' && !hooks.some(d => /Quy Quit/.test(d)), JSON.stringify([cell('POP-Q'), hooks]));
check('a retiree in hospital or custody is skipped (stage retired, Status not Active)', cell('POP-W') === 'kept' && cell('POP-C') === 'kept' && !hooks.some(d => /Wyn Ward|Cal Cell/.test(d)), JSON.stringify([cell('POP-W'), cell('POP-C'), hooks]));
check('a Status cell with stray whitespace still reads as Retired', cell('POP-T') === 'kept' && !hooks.some(d => /Tess Trim/.test(d)), JSON.stringify([cell('POP-T'), hooks]));
check('three rolls drawn: no retiree draws one', draws === 3 && res.events === 3, 'draws ' + draws + ' events ' + res.events);

console.log('\n' + pass + '/' + (pass + fail) + ' passed');
process.exit(fail ? 1 : 0);
