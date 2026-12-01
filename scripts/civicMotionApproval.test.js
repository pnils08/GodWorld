'use strict';
// civic.51 M16 — a seat's approval follows what it did on the floor: the proposer's bump and drag, and the three
// records of not showing (no ballot, nothing brought, no working day), summed and capped. Pure functions from
// the engine file itself; no sheet, no dice. Run: node scripts/civicMotionApproval.test.js
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const c = { Logger: { log() {} } }; vm.createContext(c);
for (const f of ['phase01-config/engine94SheetContract.js', 'phase05-citizens/updateCivicApprovalRatings.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), c);
const seeds = vm.runInContext('CIVIC51_NUMBER_SEEDS', c);
const seeded = {}; seeds.forEach(x => { seeded[x[0]] = x[1]; });
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAILED: ' + name + '\n' + (e.stack || e.message)); process.exit(1); } };
const plain = v => JSON.parse(JSON.stringify(v));
const cfgOf = over => plain(c.getApprovalMotionConfig_({ config: Object.assign({}, seeded, over || {}) }));
const ON = { approvalMotionPassed: 2, approvalMotionFailed: 1, approvalMotionLanding: 1, approvalMotionLandingFloor: 0.5,
  approvalNoBallot: 2, approvalIdle: 0, approvalIdleCycles: 4, approvalIdleFromCycle: 115, approvalNoShow: 2, approvalAbsenceCap: 4 };
const IDLE = Object.assign({}, ON, { approvalIdle: 1 });   // the idle size on; the other tests read one rule at a time
const ballots = votes => { const o = {}; votes.forEach((v, i) => { o['COUNCIL-D' + (i + 1)] = v; }); return JSON.stringify(o); };
const Y = 'YES', N = 'NO', A = 'ABSTAIN', X = 'NO-CALL';
const terms = (motions, seat, cycle, over, landed, wakes) => plain(c.motionApprovalTerms_(motions, seat, cycle, cfgOf(over === undefined ? ON : over), landed || {}, wakes === undefined ? null : wakes));
const D2 = { officeId: 'COUNCIL-D2', isMayor: false, popId: 'POP-00502' }, D7 = { officeId: 'COUNCIL-D7', isMayor: false, popId: 'POP-00504' };
const MAYOR = { officeId: 'MAYOR-01', isMayor: true, popId: 'POP-00034' };
const motion = o => Object.assign({ id: 'INIT-901', name: 'Night Market', status: 'passed', voteCycle: 119, proposedCycle: 118, proposingOffice: 'COUNCIL-D2', ballots: ballots([Y, Y, Y, Y, Y, N, N, N, N]) }, o || {});

t('every size is seeded 0: the config reads off, and nothing moves or is said', () => {
  const cfg = cfgOf({}); assert.strictEqual(cfg.on, false);
  const o = terms([motion()], D2, 119, {}, { 'INIT-901': { strength: 1 } }, {});
  assert.deepStrictEqual(o, { delta: 0, reasons: [] });
});
t('a sheet the seeds never reached reads off; one that carries some but not all names what is missing', () => {
  assert.strictEqual(plain(c.getApprovalMotionConfig_({ config: {} })).on, false);
  assert.throws(() => c.getApprovalMotionConfig_({ config: { approvalNoShow: 2 } }), /missing World_Config\.approvalMotionPassed/);
  assert.throws(() => c.getApprovalMotionConfig_({ config: Object.assign({}, seeded, { approvalNoBallot: 'two' }) }), /invalid World_Config\.approvalNoBallot/);
  assert.throws(() => c.getApprovalMotionConfig_({ config: Object.assign({}, seeded, { approvalMotionLandingFloor: 1.5 }) }), /invalid World_Config\.approvalMotionLandingFloor/);
});
t('the proposer gains the fire its motion passes, loses the fire it fails; another seat gets neither', () => {
  assert.strictEqual(terms([motion()], D2, 119).delta, 2);
  assert.ok(/Night Market passed \(\+2\)/.test(terms([motion()], D2, 119).reasons.join('; ')));
  assert.strictEqual(terms([motion({ status: 'failed' })], D2, 119).delta, -1);
  assert.strictEqual(terms([motion()], D7, 119).delta, 0);
  assert.strictEqual(terms([motion()], D2, 120).delta, 0);   // the vote was last fire: no second bump
});
t('each landing fire at the floor strength or more pays the proposer; under it, or unpaid, nothing', () => {
  assert.strictEqual(terms([motion()], D2, 120, ON, { 'INIT-901': { strength: 1 } }).delta, 1);
  assert.strictEqual(terms([motion()], D2, 121, ON, { 'INIT-901': { strength: 0.733 } }).delta, 1);
  assert.strictEqual(terms([motion()], D2, 122, ON, { 'INIT-901': { strength: 0.467 } }).delta, 0);
  assert.strictEqual(terms([motion({ status: 'failed' })], D2, 120, ON, { 'INIT-901': { strength: -0.6 } }).delta, -1);
  assert.strictEqual(terms([motion({ status: 'failed' })], D2, 121, ON, { 'INIT-901': { strength: -0.44 } }).delta, 0);
  assert.strictEqual(terms([motion()], D2, 120, ON, { 'INIT-901': { strength: 0.4 } }).delta, 0);   // part-paid: 40% of full
  assert.strictEqual(terms([motion()], D7, 120, ON, { 'INIT-901': { strength: 1 } }).delta, 0);
  assert.strictEqual(terms([motion({ status: 'resolved' })], D2, 122, Object.assign({}, ON, { approvalMotionLandingFloor: 0.2 }), { 'INIT-901': { strength: 0.467 } }).delta, 1);   // the last fire lands before the row closes
});
t('no ballot on a motion dated for this fire costs a council seat; an abstention is a ballot; the Mayor has none to cast', () => {
  const m = motion({ proposingOffice: 'COUNCIL-D1', ballots: ballots([Y, X, Y, Y, Y, Y, A, N, N]) });
  const o = terms([m], D2, 119); assert.strictEqual(o.delta, -2); assert.ok(/no ballot on Night Market \(-2\)/.test(o.reasons.join('; ')));
  assert.strictEqual(terms([m], D7, 119).delta, 0);
  assert.strictEqual(terms([m], MAYOR, 119, ON, {}, { 'POP-00034': true }).delta, 0);
  const missing = motion({ proposingOffice: 'COUNCIL-D1', ballots: JSON.stringify({ 'COUNCIL-D1': 'YES' }) });
  assert.strictEqual(terms([missing], D2, 119).delta, -2);   // a seat not on the cell cast nothing
});
t('a vote not held still charges the seats that did not answer on its date, and only on its date', () => {
  const m = motion({ status: 'pending-vote', proposingOffice: 'COUNCIL-D1', ballots: ballots([Y, X, Y, N, X, X, X, X, X]) });
  assert.strictEqual(terms([m], D2, 119).delta, -2);
  assert.strictEqual(terms([m], D2, 120).delta, 0);
  assert.strictEqual(terms([motion({ status: 'pending-vote', voteCycle: 120, proposingOffice: 'COUNCIL-D1', ballots: ballots([X, X, X, X, X, X, X, X, X]) })], D2, 119).delta, 0);   // dated ahead
  assert.strictEqual(terms([motion({ status: 'pending-vote', proposingOffice: 'COUNCIL-D1', ballots: 'not json' })], D2, 119).delta, 0);   // the count step's error, not the seat's
});
t('nothing brought in four Cycles costs a council seat once the floor has been open that long; a motion alive is not idle', () => {
  assert.strictEqual(terms([], D2, 119, IDLE).delta, -1);
  assert.ok(/nothing brought to the floor in 4 Cycles \(-1\)/.test(terms([], D2, 119, IDLE).reasons.join('; ')));
  assert.strictEqual(terms([], D2, 118, IDLE).delta, 0);                                                    // the floor opened at 115: three weeks so far
  assert.strictEqual(terms([], D2, 119, Object.assign({}, IDLE, { approvalIdleFromCycle: 0 })).delta, 0);   // never read
  assert.strictEqual(terms([], MAYOR, 119, IDLE).delta, 0);
  assert.strictEqual(terms([motion({ status: 'resolved', proposedCycle: 116, voteCycle: 117 })], D2, 120, IDLE).delta, 0);    // brought within four
  assert.strictEqual(terms([motion({ status: 'resolved', proposedCycle: 115, voteCycle: 116 })], D2, 120, IDLE).delta, -1);   // five ago, and closed
  assert.strictEqual(terms([motion({ status: 'pending-vote', proposedCycle: 110, voteCycle: 125 })], D2, 120, IDLE).delta, 0); // still on the floor
  assert.strictEqual(terms([motion({ status: 'passed', proposedCycle: 110, voteCycle: 111 })], D2, 120, IDLE).delta, 0);       // still landing
  assert.strictEqual(terms([motion({ proposingOffice: 'COUNCIL-D7', proposedCycle: 119, voteCycle: 125, status: 'pending-vote' })], D2, 120, IDLE).delta, -1);   // another seat's
});
t('a Cycle with no working day on record costs a council seat and the Mayor; no record to read, no charge', () => {
  const quiet = ON;
  assert.strictEqual(terms([], D2, 119, quiet, {}, { 'POP-00504': true }).delta, -2);
  assert.ok(/no working day on record in Cycle 118 \(-2\)/.test(terms([], D2, 119, quiet, {}, {}).reasons.join('; ')));
  assert.strictEqual(terms([], D2, 119, quiet, {}, { 'POP-00502': true }).delta, 0);
  assert.strictEqual(terms([], MAYOR, 119, quiet, {}, {}).delta, -2);
  assert.strictEqual(terms([], D2, 119, quiet, {}, null).delta, 0);
  assert.strictEqual(terms([], { officeId: 'COUNCIL-D2', isMayor: false, popId: '' }, 119, quiet, {}, {}).delta, 0);
  assert.strictEqual(terms([], { officeId: 'BOARD-OUSD-1', isMayor: false, popId: 'POP-00900' }, 119, ON, {}, {}).delta, 0);   // not a floor seat
});
t('not showing is summed and capped; the bump is outside the cap', () => {
  const two = [motion({ id: 'INIT-902', name: 'Park', proposingOffice: 'COUNCIL-D1', ballots: ballots([Y, X, Y, Y, Y, N, N, N, N]) }),
    motion({ id: 'INIT-903', name: 'Arcade', proposingOffice: 'COUNCIL-D1', ballots: ballots([Y, X, Y, Y, Y, N, N, N, N]) })];
  const o = terms(two, D2, 119, IDLE, {}, {});   // 2 + 2 no ballot, 1 idle, 2 no working day = 7
  assert.strictEqual(o.delta, -4); assert.ok(/not showing capped at -4/.test(o.reasons.join('; ')));
  assert.strictEqual(terms(two, D2, 119, Object.assign({}, IDLE, { approvalAbsenceCap: 0 }), {}, {}).delta, -7);
  const own = two.concat([motion()]);          // its own motion passes the same fire: +2, and it is not idle
  assert.strictEqual(terms(own, D2, 119, IDLE, {}, {}).delta, 2 - 4);
});
t('Central weekday: the Sunday sitting (Monday by UTC) is Sunday; a weekday morning is its own day; daylight time holds', () => {
  assert.strictEqual(c.centralWeekday_('2026-11-30T00:31:30.406Z'), 0);
  assert.strictEqual(c.centralWeekday_('2026-11-26T11:46:07.304Z'), 4);
  assert.strictEqual(c.centralWeekday_(new Date('2026-07-06T04:30:00Z')), 0);   // Sunday 23:30 CDT
  assert.strictEqual(c.centralWeekday_(new Date('2026-07-06T05:30:00Z')), 1);   // Monday 00:30 CDT
  assert.strictEqual(c.centralWeekday_('2026-03-08T07:30:00Z'), 0);              // 01:30 CST, the morning the clocks change
  assert.strictEqual(c.centralWeekday_('2026-11-02T05:30:00Z'), 0);              // Sunday 23:30 CST, the day after they change back
  assert.strictEqual(c.centralWeekday_('C99'), null);
});
t('working days are read off the intake tab: CIVIC rows of that Cycle on any day but Sunday', () => {
  const H = ['Timestamp', 'POPID', 'Cycle', 'Daypart', 'Tag', 'ReflectionExcerpt', 'Applied', 'Affect'];
  const rows = [H,
    ['2026-11-30T00:31:30.406Z', 'POP-00502', 118, 'CIVIC', '', '', 'no', ''],       // the Sunday sitting
    ['2026-11-30T11:46:00.000Z', 'POP-00034', '118', 'CIVIC', '', '', 'no', ''],     // Monday
    ['2026-11-26T11:46:00.000Z', 'POP-00504', 117, 'CIVIC', '', '', 'yes', ''],      // a weekday of the week before
    ['2026-12-01T11:46:00.000Z', 'POP-00789', 118, 'journal', '', '', 'no', ''],     // not a sitting
    ['C118', 'POP-00004', 118, 'midday', '', '', 'yes', ''],                          // a citizen's own reflection
    [new Date('2026-12-02T11:46:00Z'), 'POP-00044', 118, 'civic', '', '', 'no', '']];
  assert.deepStrictEqual(plain(c.civicWorkdayWakes_(rows, 118)), { 'POP-00034': true, 'POP-00044': true });
  assert.strictEqual(c.civicWorkdayWakes_([['Timestamp', 'POPID']], 118), null);
  assert.strictEqual(c.civicWorkdayWakes_(null, 118), null);
});
console.log('civicMotionApproval: ' + n + ' passed, 0 failed');
