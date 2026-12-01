'use strict';
// civic.51 — the engine half of a motion, run from the engine files themselves: the count (civicMotionStep_)
// and the landing (planMotionEffect_). No sheet, no dice.
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const c = { Logger: { log() {} } }; vm.createContext(c);
for (const f of ['phase01-config/engine94SheetContract.js', 'phase05-citizens/civicInitiativeEngine.js', 'phase02-world-state/applyInitiativeImplementationEffects.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), c);
const seeds = vm.runInContext('CIVIC51_CONFIG_SEEDS.concat(CIVIC51_NUMBER_SEEDS)', c);
const config = {}; seeds.forEach(x => { config[x[0]] = x[1]; });
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAILED: ' + name + '\n' + (e.stack || e.message)); process.exit(1); } };
const ix = { status: 0, voteCycle: 1, ballots: 2, mold: 3, notes: 4, outcome: 5, lastUpdated: 6, proposedCycle: 7 };
const ballots = votes => { const o = {}; votes.forEach((v, i) => { o['COUNCIL-D' + (i + 1)] = v; }); return JSON.stringify(o); };
const step = (row, cycle) => { const ctx = { config, now: 'NOW' }; const out = JSON.parse(JSON.stringify(c.civicMotionStep_(ctx, row, ix, cycle))); return out; };
const Y = 'YES', N = 'NO', A = 'ABSTAIN', X = 'NO-CALL';

t('5-4 passes; the roll call is on the row', () => {
  const row = ['pending-vote', 119, ballots([Y, Y, Y, Y, Y, N, N, N, N]), 'event', '', '', ''];
  const o = step(row, 119); assert.ok(o.changed); assert.strictEqual(row[0], 'passed'); assert.strictEqual(row[5], 'PASSED'); assert.ok(/Passed 5-4/.test(row[4]) && /D6 no/.test(row[4]));
});
t('4-5 fails', () => { const row = ['pending-vote', 119, ballots([Y, Y, Y, Y, N, N, N, N, N]), 'park', '', '', '']; step(row, 119); assert.strictEqual(row[0], 'failed'); assert.strictEqual(row[5], 'FAILED'); });
t('four ballots and five seats unheard: not held, said once on its date, Status unchanged', () => {
  const row = ['pending-vote', 119, ballots([Y, Y, Y, N, X, X, X, X, X]), 'shopping', '', '', ''];
  step(row, 119); assert.strictEqual(row[0], 'pending-vote'); assert.ok(/vote not held/.test(row[4]));
  const notes = row[4]; step(row, 120); assert.strictEqual(row[4], notes); assert.strictEqual(row[0], 'pending-vote');
});
t('all nine cast with abstentions: the vote is held on what was cast — 2 yes, 2 no, 5 abstain fails; never waits', () => {
  const row = ['pending-vote', 119, ballots([Y, Y, N, N, A, A, A, A, A]), 'park', '', '', ''];
  step(row, 119); assert.strictEqual(row[0], 'failed'); assert.ok(/Failed 2-2/.test(row[4]));
  const row2 = ['pending-vote', 119, ballots([Y, Y, Y, Y, Y, A, A, A, A]), 'park', '', '', '']; step(row2, 119); assert.strictEqual(row2[0], 'passed');
  const row3 = ['pending-vote', 119, ballots([Y, Y, N, N, A, A, A, A, X]), 'park', '', '', '']; step(row3, 119); assert.strictEqual(row3[0], 'pending-vote');   // one seat still to hear from
});
t('a vote dated behind the fire is held now and re-dated; one dated ahead is left', () => {
  const row = ['pending-vote', 118, ballots([Y, Y, Y, Y, Y, Y, N, N, N]), 'event', '', '', '']; step(row, 120); assert.strictEqual(row[0], 'passed'); assert.strictEqual(row[1], 120);
  const row2 = ['pending-vote', 121, ballots([Y, Y, Y, Y, Y, Y, N, N, N]), 'event', '', '', '']; const o = step(row2, 120); assert.ok(!o.changed); assert.strictEqual(row2[0], 'pending-vote');
});
t('resolved at run fires after the vote, not before', () => {
  const row = ['passed', 119, '', 'event', '', 'PASSED', '']; step(row, 121); assert.strictEqual(row[0], 'passed'); step(row, 122); assert.strictEqual(row[0], 'resolved');
});
t('unreadable input is an error, never a decision: bad JSON, a non-council name, an unknown mold, no columns', () => {
  assert.ok(step(['pending-vote', 119, '{oops', 'event', '', '', ''], 119).error);
  assert.ok(step(['pending-vote', 119, '{"MAYOR-01":"YES"}', 'event', '', '', ''], 119).error);
  assert.ok(step(['pending-vote', 119, ballots([Y]), 'stadium', '', '', ''], 119).error);
  assert.ok(JSON.parse(JSON.stringify(c.civicMotionStep_({ config }, ['pending-vote', 119, '', 'event'], Object.assign({}, ix, { ballots: -1 }), 119))).error);
});

const cfg = JSON.parse(JSON.stringify(vm.runInContext('civicMolds_({config: __cfg})', Object.assign(c, { __cfg: config }))));
const plan = r => JSON.parse(JSON.stringify(c.planMotionEffect_(cfg, r)));
t('a motion short of ballots leaves the floor after the set Cycles: resolved, LAPSED, the ballots kept, nothing lands', () => {
  const cell = ballots([Y, Y, Y, N, X, X, X, X, X]);
  const row = ['pending-vote', 124, cell, 'shopping', '', '', '', 118];
  step(row, 124); assert.strictEqual(row[0], 'pending-vote');                      // 6 Cycles after its proposal: the limit itself is still on the floor
  row[1] = 126; const o = step(row, 125);                                           // 7 Cycles, and the floor has re-dated it ahead
  assert.ok(o.changed && /lapsed/.test(o.log)); assert.strictEqual(row[0], 'resolved'); assert.strictEqual(row[5], 'LAPSED'); assert.strictEqual(row[2], cell);
  assert.ok(/off the floor without a vote — 4 ballot\(s\) cast in 7 Cycles/.test(row[4]) && /D5 no-call/.test(row[4]));
  assert.ok(!plan({ status: row[0], mold: 'shopping', voteCycle: 126, cycle: 127 }).active);
  const before = JSON.stringify(row); assert.ok(!step(row, 126).changed); assert.strictEqual(JSON.stringify(row), before);
});
t('past the limit with the ballots in: the vote is held, not lapsed; no proposal week or a limit of 0: it waits', () => {
  const held = ['pending-vote', 130, ballots([Y, Y, Y, Y, Y, N, X, X, X]), 'park', '', '', '', 110]; step(held, 130); assert.strictEqual(held[0], 'passed');
  const undatedOrigin = ['pending-vote', 130, ballots([Y, X, X, X, X, X, X, X, X]), 'park', '', '', '', '']; step(undatedOrigin, 130); assert.strictEqual(undatedOrigin[0], 'pending-vote');
  const off = ['pending-vote', 130, ballots([Y, X, X, X, X, X, X, X, X]), 'park', '', '', '', 110];
  c.civicMotionStep_({ config: Object.assign({}, config, { civicMotionFloorCycles: 0 }), now: 'NOW' }, off, ix, 130); assert.strictEqual(off[0], 'pending-vote');
});
t('the clinic eases illness on a pass only: full at the first fire, by the share paid, never on a fail', () => {
  const health = (r, funded) => c.motionHealthIntensity_(plan(r), funded);
  assert.strictEqual(health({ status: 'passed', mold: 'clinic', voteCycle: 119, cycle: 120 }, 1), cfg.molds.clinic.effects.health);
  assert.strictEqual(health({ status: 'passed', mold: 'clinic', voteCycle: 119, cycle: 120 }, 0.5), cfg.molds.clinic.effects.health / 2);
  assert.strictEqual(health({ status: 'failed', mold: 'clinic', voteCycle: 119, cycle: 120 }, 1), 0);
  assert.strictEqual(health({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 120 }, 1), 0);
});
t('landing: nothing before the vote or on the vote fire; fires 1..run after it; nothing after', () => {
  assert.ok(!plan({ status: 'pending-vote', mold: 'event', voteCycle: 119, cycle: 120 }).active);
  assert.ok(!plan({ status: 'passed', mold: 'event', voteCycle: 119, cycle: 119 }).active);
  const p1 = plan({ status: 'passed', mold: 'event', voteCycle: 119, cycle: 120 }); assert.ok(p1.active && p1.charge); assert.strictEqual(p1.strength, 1); assert.strictEqual(p1.funded, 1);
  const p3 = plan({ status: 'passed', mold: 'event', voteCycle: 119, cycle: 122, budgetTotal: 1000000, budgetRemaining: 1000000 }); assert.ok(p3.active && !p3.charge); assert.ok(p3.strength < 1 && p3.strength > 0.4);
  assert.ok(!plan({ status: 'passed', mold: 'event', voteCycle: 119, cycle: 123 }).active);
});
t('a passed motion still unpaid on a later fire of its run is charged then', () => {
  const p = plan({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 121 }); assert.ok(p.active && p.charge);
  assert.ok(!plan({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 121, budgetTotal: 20000000, budgetRemaining: 20000000 }).charge);
});
t('a pass is news once, at its first landing fire; a fail never is', () => {
  assert.strictEqual(plan({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 120 }).news, true);
  assert.strictEqual(plan({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 121 }).news, false);
  assert.strictEqual(plan({ status: 'failed', mold: 'school', voteCycle: 119, cycle: 120 }).news, false);
});
t('M18: housing and business land on a pass only, at value x strength x the share paid; the mood line still lands on a fail', () => {
  const shape = vm.runInContext('CIVIC51_MOLD_SHAPE', c);
  assert.ok(shape.test('cost=40000000;run=16;sentiment=0.1;housing=1.5') && shape.test('cost=80000000;run=20;retail=0.08;business=2'));
  const m = (strength) => ({ effects: { housing: 1.5, business: 2, sentiment: 0.1 }, strength });
  assert.strictEqual(c.motionChannelLanding_('housing', m(1), 1), 1.5);
  assert.strictEqual(c.motionChannelLanding_('business', m(0.5), 0.5), 0.5);
  assert.strictEqual(c.motionChannelLanding_('housing', m(-0.6), 1), 0);
  assert.strictEqual(c.motionChannelLanding_('business', m(-0.6), 1), 0);
  assert.ok(Math.abs(c.motionChannelLanding_('sentiment', m(-0.6), 1) + 0.06) < 1e-12);
  assert.strictEqual(c.motionChannelLanding_('housing', m(1), 0), 0);                       // nothing paid, nothing built
  assert.strictEqual(c.motionChannelLanding_('housing', { effects: { housing: -1 }, strength: 1 }, 1), 0);   // a mold cannot tighten through this channel
  assert.strictEqual(c.motionChannelLanding_('nightlife', m(1), 1), 0);                    // a channel the mold does not carry
});
t('a failed motion lands its fail line and is never charged', () => {
  const p = plan({ status: 'failed', mold: 'park', voteCycle: 119, cycle: 120 }); assert.ok(p.active && !p.charge); assert.strictEqual(p.strength, cfg.failFactor);
});
t('a part-funded motion lands at the part paid — on later fires and on the first fire fired again', () => {
  const later = plan({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 121, budgetTotal: 20000000, budgetRemaining: 5000000 }); assert.strictEqual(later.funded, 0.25);
  const again = plan({ status: 'passed', mold: 'school', voteCycle: 119, cycle: 120, budgetTotal: 20000000, budgetRemaining: 5000000 }); assert.strictEqual(again.funded, 0.25); assert.strictEqual(again.charge, false);
});
t('an unknown mold or an undated vote is an error', () => {
  assert.ok(plan({ status: 'passed', mold: 'stadium', voteCycle: 119, cycle: 120 }).error); assert.ok(plan({ status: 'passed', mold: 'event', voteCycle: '', cycle: 120 }).error);
});
console.log('civicMotion: ' + n + ' passed, 0 failed');
