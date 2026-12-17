'use strict';
// civic.55 Task 1 — the engine half of the Mayor's signature, run from the engine files themselves:
// the count (civicMotionStep_, civicMotionOverrideStep_) and the landing (planMotionEffect_). No sheet, no dice.
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const c = { Logger: { log() {} } }; vm.createContext(c);
for (const f of ['phase01-config/engine94SheetContract.js', 'phase05-citizens/civicInitiativeEngine.js', 'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase05-citizens/updateCivicApprovalRatings.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), c);
const seeds = vm.runInContext('CIVIC51_CONFIG_SEEDS.concat(CIVIC51_NUMBER_SEEDS)', c);
const base = {}; seeds.forEach(x => { base[x[0]] = x[1]; });
const ON = Object.assign({}, base, { civicMayorSignOn: 1, civicMayorSignFromCycle: 122 });
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAILED: ' + name + '\n' + (e.stack || e.message)); process.exit(1); } };

// row: [status, voteCycle, ballots, mold, notes, outcome, lastUpdated, proposedCycle, mayoral, mayoralCycle, overrideBallots, overrideVoteCycle, overrideOutcome]
const ix = { status: 0, voteCycle: 1, ballots: 2, mold: 3, notes: 4, outcome: 5, lastUpdated: 6, proposedCycle: 7,
  mayoral: 8, mayoralCycle: 9, overrideBallots: 10, overrideVoteCycle: 11, overrideOutcome: 12 };
const ballots = votes => { const o = {}; votes.forEach((v, i) => { o['COUNCIL-D' + (i + 1)] = v; }); return JSON.stringify(o); };
const Y = 'YES', N = 'NO', X = 'NO-CALL';
const row = (o) => Object.assign(['passed', 122, ballots([Y, Y, Y, Y, Y, N, N, N, N]), 'park', '', 'PASSED', '', 121, '', '', '', '', ''], o || {});
const step = (config, r, cycle) => { return c.civicMotionStep_({ config, now: 'NOW' }, r, ix, cycle); };
const cfgOf = config => c.civicMolds_({ config });
const land = (config, r, cycle) => c.planMotionEffect_(cfgOf(config), { status: r[0], mold: r[3], voteCycle: r[1], cycle,
  budgetTotal: '', budgetRemaining: '', mayoral: r[8], mayoralCycle: r[9], overrideOutcome: r[12], overrideVoteCycle: r[11] });

t('T4 cost: a council motion costs its kind once whatever its hoods; the Mayor\'s costs it once per hood named (engine = Node)', () => {
  const r = row({ 1: 121 });
  const p = (office, hoods) => c.planMotionEffect_(cfgOf(base), { status: 'passed', mold: 'park', voteCycle: 121, cycle: 122, budgetTotal: '', budgetRemaining: '', proposingOffice: office, hoods });
  const park = cfgOf(base).molds.park.cost;
  assert.strictEqual(p('COUNCIL-D4', 'Dimond, Laurel, Glenview').cost, park);
  assert.strictEqual(p('MAYOR-01', 'Dimond, Laurel, Glenview').cost, park * 3);
  assert.strictEqual(p('MAYOR-01', '').cost, park);
  assert.strictEqual(p(undefined, 'Dimond').cost, park);
  const lib = require('../lib/civicMolds'); const m = cfgOf(base).molds.park;
  assert.strictEqual(lib.motionCost(m, 'MAYOR-01', 'Dimond, Laurel, Glenview'), park * 3);
  assert.strictEqual(lib.motionCost(m, 'MAYOR-01', ['Dimond', 'Laurel']), park * 2);
  assert.strictEqual(lib.motionCost(m, 'COUNCIL-D1', ['Dimond', 'Laurel']), park);
  // agy F3: ';' separated and blank-padded hoods count the same in both
  assert.strictEqual(p('MAYOR-01', 'Dimond; Laurel;; Glenview ;').cost, park * 3);
  assert.strictEqual(lib.motionCost(m, 'MAYOR-01', 'Dimond; Laurel;; Glenview ;'), park * 3);
  assert.strictEqual(lib.motionCost(m, ' MAYOR-01 ', 'Dimond, Laurel'), c.civicMotionCost_(m, ' MAYOR-01 ', 'Dimond, Laurel'));
});
t('switch off: a pass lands from its vote, as before', () => {
  const r = row();
  assert.strictEqual(land(base, r, 123).active, true);
  assert.strictEqual(land(base, r, 123).age, 1);
});
t('switch on, vote before the from-cycle: lands unsigned, as before', () => {
  const r = row({ 1: 121 });
  assert.strictEqual(land(ON, r, 122).active, true);
});
t('switch on with no from-cycle throws (never a silent on)', () => {
  assert.throws(() => cfgOf(Object.assign({}, base, { civicMayorSignOn: 1 })), /civicMayorSignFromCycle/);
});
t('governed pass, unsigned: nothing lands, nothing charged, row untouched', () => {
  const r = row(); const before = JSON.stringify(r);
  const p = land(ON, r, 123); assert.strictEqual(p.active, false); assert.ok(!p.error);
  const o = step(ON, r, 123); assert.strictEqual(o.changed, false); assert.strictEqual(JSON.stringify(r), before);
});
t('signed in week 123: first lands at fire 124 (age 1), the run counts from the sign', () => {
  const r = row({ 8: 'signed', 9: 123 });
  assert.strictEqual(land(ON, r, 123).active, false);
  const p = land(ON, r, 124); assert.strictEqual(p.active, true); assert.strictEqual(p.age, 1); assert.strictEqual(p.news, true); assert.strictEqual(p.charge, true);
  const run = cfgOf(ON).molds.park.run;
  assert.strictEqual(land(ON, r, 123 + run).active, true);
  assert.strictEqual(land(ON, r, 124 + run).active, false);
  const early = row({ 8: 'signed', 9: 123 }); step(ON, early, 122 + run); assert.strictEqual(early[0], 'passed');   // not resolved off the vote
  const late = row({ 8: 'signed', 9: 123 }); step(ON, late, 123 + run); assert.strictEqual(late[0], 'resolved');
});
t('unsigned past the floor window: closed, LAPSED-UNSIGNED, nothing landed', () => {
  const fc = cfgOf(ON).floorCycles;
  const r = row(); step(ON, r, 122 + fc); assert.strictEqual(r[0], 'passed');
  step(ON, r, 123 + fc); assert.strictEqual(r[0], 'resolved'); assert.strictEqual(r[5], 'LAPSED-UNSIGNED'); assert.ok(/never signed or vetoed/.test(r[4]));
});
t('a failed motion lands its fail line from its vote, signature or not', () => {
  const r = row({ 0: 'failed', 5: 'FAILED' });
  const p = land(ON, r, 123); assert.strictEqual(p.active, true); assert.ok(p.strength < 0);
});
t('veto, 6 override YES at its date: passed again, OverrideOutcome PASSED, lands from the override fire', () => {
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: ballots([Y, Y, Y, Y, Y, Y, N, N, N]), 11: 124 });
  assert.strictEqual(land(ON, r, 124).active, false);
  step(ON, r, 124); assert.strictEqual(r[0], 'passed'); assert.strictEqual(r[12], 'PASSED'); assert.strictEqual(r[11], 124); assert.ok(/overrode/.test(r[4]));
  const p = land(ON, r, 125); assert.strictEqual(p.active, true); assert.strictEqual(p.age, 1);
});
t('veto, 5 override YES of nine: the veto stands, closed, nothing lands', () => {
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: ballots([Y, Y, Y, Y, Y, N, N, N, N]), 11: 124 });
  step(ON, r, 124); assert.strictEqual(r[0], 'resolved'); assert.strictEqual(r[5], 'VETOED'); assert.strictEqual(r[12], 'FAILED');
  assert.strictEqual(land(ON, r, 125).active, false);
});
t('veto, 5 YES with seats still to answer: waits; not counted before its date', () => {
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: JSON.stringify({ 'COUNCIL-D1': Y, 'COUNCIL-D2': Y, 'COUNCIL-D3': Y, 'COUNCIL-D4': Y, 'COUNCIL-D5': Y }), 11: 124 });
  step(ON, r, 123); assert.strictEqual(r[0], 'vetoed');
  step(ON, r, 124); assert.strictEqual(r[0], 'vetoed');
});
t('veto, 1 YES 5 NO with three seats still out: held as the council vote is — the veto stands', () => {
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: JSON.stringify({ 'COUNCIL-D1': Y, 'COUNCIL-D2': N, 'COUNCIL-D3': N, 'COUNCIL-D4': N, 'COUNCIL-D5': N, 'COUNCIL-D6': N }), 11: 124 });
  step(ON, r, 124); assert.strictEqual(r[0], 'resolved'); assert.strictEqual(r[12], 'FAILED');
});
t('veto never put to an override past the floor window: the veto stands', () => {
  const fc = cfgOf(ON).floorCycles;
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: '', 11: 124 });
  step(ON, r, 123 + fc); assert.strictEqual(r[0], 'resolved'); assert.strictEqual(r[5], 'VETOED');
});
t('switch off: a vetoed motion is left as it is', () => {
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: ballots([Y, Y, Y, Y, Y, Y, Y, N, N]), 11: 124 }); const before = JSON.stringify(r);
  step(base, r, 124); assert.strictEqual(JSON.stringify(r), before);
});
t('NO-CALL seats are not heard: five YES and four unheard wait', () => {
  const r = row({ 0: 'vetoed', 8: 'vetoed', 9: 123, 10: ballots([Y, Y, Y, Y, Y, X, X, X, X]), 11: 124 });
  step(ON, r, 124);
  // NO-CALL is not YES / NO / ABSTAIN: five YES and four unheard seats wait, like an unheld vote
  assert.strictEqual(r[0], 'vetoed');
});

t('approval: her keys absent = off, no throw beside the ten M16 keys', () => {
  const cfg = c.getApprovalMayorSignConfig_({ config: base });
  assert.strictEqual(cfg.on, false);
  const none = c.getApprovalMayorSignConfig_({ config: {} }); assert.strictEqual(none.on, false);
  c.getApprovalMotionConfig_({ config: Object.assign({}, base, { approvalMayorSignLanding: 1 }) });   // the M16 group still reads
});
t('approval: a signed motion landing moves her; her own motion does not double; an override this fire drags', () => {
  const cfg = c.getApprovalMayorSignConfig_({ config: Object.assign({}, base, { approvalMayorSignLanding: 1, approvalMayorOverridden: 2 }) });
  const motions = [
    { id: 'M1', name: 'Park', mayoral: 'signed', proposingOffice: 'COUNCIL-D9' },
    { id: 'M2', name: 'Clinic', mayoral: 'signed', proposingOffice: 'MAYOR-01' },
    { id: 'M3', name: 'Event', mayoral: 'vetoed', overrideOutcome: 'PASSED', overrideVoteCycle: 124, proposingOffice: 'COUNCIL-D4' }
  ];
  const out = c.mayorSignApprovalTerms_(motions, 124, cfg, { M1: { strength: 0.8 }, M2: { strength: 0.9 } });
  assert.strictEqual(out.delta, 1 - 2);
  assert.strictEqual(out.reasons.length, 2);
  assert.strictEqual(c.mayorSignApprovalTerms_(motions, 125, cfg, {}).delta, 0);
});

console.log('civicMayorSign: ' + n + ' passed, 0 failed');
