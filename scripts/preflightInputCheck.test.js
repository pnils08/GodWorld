/**
 * preflightInputCheck.test.js — S246 ES-7 / G-PF1.
 * Covers the §Placeholder Convention decision tree (the deterministic core that
 * decides READY vs NOT READY on the initiative tracker).
 *
 * Run: node scripts/preflightInputCheck.test.js
 */

const { classifyInitiativeRow, blank } = require('./preflightInputCheck');

let passed = 0, failed = 0;
function assertEq(label, actual, expected) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); failed++; }
}

const real = {
  InitiativeID: 'INIT-001', Name: 'W Oakland Stab Fund', Status: 'passed',
  ImplementationPhase: 'disbursement-active', PolicyDomain: 'housing', AffectedNeighborhoods: 'West Oakland',
};
const placeholder = { InitiativeID: 'INIT-004', Name: '', Status: '', ImplementationPhase: '', PolicyDomain: '', AffectedNeighborhoods: '' };
const partial = { InitiativeID: 'INIT-009', Name: 'Half-entered', Status: 'announced', ImplementationPhase: '', PolicyDomain: '', AffectedNeighborhoods: '' };
const bloat = { InitiativeID: '', Name: '', Status: '', ImplementationPhase: '', PolicyDomain: '', AffectedNeighborhoods: '' };

console.log('Test 1: §Placeholder Convention classes');
assertEq('full row → real', classifyInitiativeRow(real).cls, 'real');
assertEq('only InitiativeID → placeholder', classifyInitiativeRow(placeholder).cls, 'placeholder');
assertEq('ID+Name, missing critical → partial-real', classifyInitiativeRow(partial).cls, 'partial-real');
assertEq('fully empty → bloat', classifyInitiativeRow(bloat).cls, 'bloat');

console.log('\nTest 2: partial-real lists missing engine-critical fields');
assertEq('partial missing = Phase/PolicyDomain/AffectedNeighborhoods',
  classifyInitiativeRow(partial).missing, ['ImplementationPhase', 'PolicyDomain', 'AffectedNeighborhoods']);

console.log('\nTest 3: a real row missing ONE critical field is partial-real (NOT READY)');
const oneMissing = Object.assign({}, real, { AffectedNeighborhoods: '' });
assertEq('missing only AffectedNeighborhoods → partial-real', classifyInitiativeRow(oneMissing).cls, 'partial-real');
assertEq('lists the one missing field', classifyInitiativeRow(oneMissing).missing, ['AffectedNeighborhoods']);

console.log('\nTest 4: blank() helper');
assertEq('empty string blank', blank(''), true);
assertEq('whitespace blank', blank('   '), true);
assertEq('null blank', blank(null), true);
assertEq('value not blank', blank('x'), false);
assertEq('zero not blank', blank(0), false);

// civic.51 — a tracker that holds motion rows, one in every state the engine leaves a motion in (the lapse included)
console.log('Test 2: motion rows, every state');
{
  const motion = (status, over) => Object.assign({ InitiativeID: 'INIT-901', Name: 'Night Market', Type: 'motion', Status: status, VoteCycle: 119,
    ImplementationPhase: '', PolicyDomain: '', AffectedNeighborhoods: 'Rockridge', Mold: 'event', Outcome: '' }, over || {});
  for (const st of ['proposed', 'pending-vote', 'passed', 'failed', 'resolved'])
    assertEq('a ' + st + ' motion with no phase and no domain → real', classifyInitiativeRow(motion(st)).cls, 'real');
  assertEq('a motion off the floor without a vote (resolved / LAPSED) → real', classifyInitiativeRow(motion('resolved', { Outcome: 'LAPSED' })).cls, 'real');
  assertEq('a motion with no Mold → partial-real, naming Mold', classifyInitiativeRow(motion('pending-vote', { Mold: '' })).missing, ['Mold']);
  assertEq('a motion with no hoods → partial-real, naming them', classifyInitiativeRow(motion('pending-vote', { AffectedNeighborhoods: '' })).missing, ['AffectedNeighborhoods']);
  // the vote reader's own cell check, loaded from the engine file as the pre-flight step loads it
  const fs = require('fs'), path = require('path'), vm = require('vm');
  const c = {}; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'civicInitiativeEngine.js'), 'utf8'), c);
  const H = ['InitiativeID', 'Name', 'Status', 'Type', 'VoteCycle', 'OverrideVoteCycle', 'PolicyDomain', 'RenewalVoteCycle'];
  const ix = { id: 0, name: 1, status: 2, type: 3, voteCycle: 4, overrideVoteCycle: 5, policyDomain: 6, renewVote: 7 };
  const rows = ['proposed', 'pending-vote', 'passed', 'failed', 'resolved'].map((st, i) => ['INIT-90' + (i + 1), 'Motion ' + st, st, 'motion', st === 'proposed' ? '' : 119, '', '', '']);
  assertEq('the vote reader reads a motion row in every state', JSON.parse(JSON.stringify(c.civicTrackerUnreadable_(rows, ix))), []);
  assertEq('and still names a cell it cannot read on a motion row', JSON.parse(JSON.stringify(c.civicTrackerUnreadable_([['INIT-909', 'Bad', 'pending-vote', 'motion', 'next week', '', '', '']], ix))).length, 1);
  void H;
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
