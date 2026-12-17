#!/usr/bin/env node
/**
 * cron-civic-tick.test.js — civic.39 Tasks 1-2: the week-boundary stage machine
 * (state file + tick) and the deferred-verdict apply gate.
 *
 * Synthetic fixtures only: a temp ROOT per scenario, no network, no Sheets, no
 * model calls. The functions under test are the pure/derivation layer of
 * scripts/cron-civic-run.js (decideApply, refreshWeekState, saveWeekState) —
 * the exec paths (closeDeterministic / runGate / maybeApply) are exercised by
 * the Sunday dry-run, not here.
 *
 * Plan: docs/plans/2026-09-21-civic-sunday-stage-machine.md
 *   Acceptance 1 — a killed/corrupt seat leaves the deterministic checks,
 *     fold, sweep and stamping running; only that seat is pending.
 *   Acceptance 2 — tick twice: the second run does nothing (no state rewrite).
 *   Acceptance 7 — an unreachable clerk/sanity model defers; a real FAIL blocks.
 *   Task 3 (batch transport) — acceptance 3 (day-N submit → later collect,
 *     validation+grounding per seat, invalid/expired resubmitted next window,
 *     never inline) and 4 (outputs structured, validator-checked), against a
 *     fake batch client; orBatch's importable-module contract and local
 *     whole-batch validation.
 *
 * Also covers the game-loop plan's call-vote escape hatch (builder amendment
 * 2026-09-21, docs/plans/2026-09-19-civic-wake-game-loop.md §Open questions):
 * callVoteEligibility (validator side) and callVoteSweep (Sunday fold side).
 *
 * Run: node scripts/cron-civic-tick.test.js
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');

const civicRun = require('./cron-civic-run');
const {
  WEEK_STAGES, VERDICT_CUTOFF_MS, VERDICT_CUTOFF_PRE_FIRE_MS,
  blankWeekState, refreshWeekState, saveWeekState, weekStatePath, decideApply,
  callVoteEligibility, callVoteSweep, validateDatawakeMoves,
  renewEligibility, renewSweep,
} = civicRun;
const { getDistrictForNeighborhood } = require('../lib/districtMap');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.error('  ✗ ' + name + '\n    ' + e.message); }
}

const CYCLE = 500; // synthetic — no such cycle exists in the world

function mkRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'civic39-tick-'));
  fs.mkdirSync(path.join(root, 'output', 'cron-civic'), { recursive: true });
  fs.mkdirSync(path.join(root, 'output', 'civic-voice'), { recursive: true });
  fs.mkdirSync(path.join(root, 'output', 'city-civic-database'), { recursive: true });
  return root;
}
function writeJson(root, rel, obj) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2));
  return p;
}
function fireEngine(root, ageMs) {
  const a = writeJson(root, 'output/world_summary_c' + CYCLE + '.md', null) // placeholder, replaced below
  ;
  fs.writeFileSync(a, '# world summary c' + CYCLE + '\n');
  const b = writeJson(root, 'output/engine_audit_c' + CYCLE + '.json', { cycle: CYCLE });
  // G-EC44: the beat dump's stamp is the third fire witness (its mtime never feeds the cutoff clock)
  writeJson(root, 'output/beats/meta.json', { cycle: CYCLE });
  if (ageMs) {
    const t = new Date(Date.now() - ageMs);
    fs.utimesSync(a, t, t);
    fs.utimesSync(b, t, t);
  }
}

// ────────────────────────────────────────────────────────────────────────────
console.log('\ndecideApply — the apply rule (rulings 1+3+4)');
// ────────────────────────────────────────────────────────────────────────────

test('deterministic failure blocks, whatever the verdicts say', () => {
  const d = decideApply({ dryOk: true, deterministicPass: false, clerkStatus: 'pass', sanityStatus: 'pass' });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, true);
});

test('dry-run failure blocks', () => {
  const d = decideApply({ dryOk: false, deterministicPass: true, clerkStatus: 'pass', sanityStatus: 'pass' });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, true);
});

test('a clerk FAIL blocks at any time — even past the cutoff', () => {
  const d = decideApply({
    dryOk: true, deterministicPass: true, clerkStatus: 'fail', sanityStatus: 'pass',
    firedAt: new Date(Date.now() - 24 * 3600e3).toISOString(),
  });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, true);
});

test('a sanity-read FAIL blocks at any time — even past the cutoff', () => {
  const d = decideApply({
    dryOk: true, deterministicPass: true, clerkStatus: 'pass', sanityStatus: 'fail',
    firedAt: new Date(Date.now() - 24 * 3600e3).toISOString(),
  });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, true);
});

test('a scoped sanity-read FAIL excludes the named rows and applies the rest (civic.44)', () => {
  const d = decideApply({ dryOk: true, deterministicPass: true, clerkStatus: 'pass', sanityStatus: 'fail-scoped', blockedInitiatives: ['INIT-005'] });
  assert.strictEqual(d.apply, true);
  assert.deepStrictEqual(d.excluded, ['INIT-005']);
  const none = decideApply({ dryOk: true, deterministicPass: true, clerkStatus: 'pass', sanityStatus: 'fail-scoped', blockedInitiatives: [] });
  assert.strictEqual(none.apply, false);
  assert.strictEqual(none.blocked, true);
});

test('both verdicts in and clean → apply via verdicts', () => {
  const d = decideApply({ dryOk: true, deterministicPass: true, clerkStatus: 'pass', sanityStatus: 'pass' });
  assert.strictEqual(d.apply, true);
  assert.strictEqual(d.via, 'verdicts');
});

test('empty-week skips count as settled verdicts', () => {
  const d = decideApply({ dryOk: true, deterministicPass: true, clerkStatus: 'skipped-empty', sanityStatus: 'skipped-empty' });
  assert.strictEqual(d.apply, true);
  assert.strictEqual(d.via, 'verdicts');
});

test('a deferred verdict holds the apply while the window is open', () => {
  const d = decideApply({
    dryOk: true, deterministicPass: true, clerkStatus: 'deferred', sanityStatus: 'pass',
    firedAt: new Date().toISOString(),
  });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, false);          // waiting, not failing
  assert.deepStrictEqual(d.waitingOn, ['clerk:deferred']);
});

test('a missing verdict holds the apply while the window is open', () => {
  const d = decideApply({
    dryOk: true, deterministicPass: true, clerkStatus: 'missing', sanityStatus: 'skipped',
    firedAt: new Date().toISOString(),
  });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, false);
  assert.deepStrictEqual(d.waitingOn, ['clerk:missing', 'sanity-read:skipped']);
});

test('6h after the engine fire the missing verdict stops holding the apply — flagged', () => {
  const d = decideApply({
    dryOk: true, deterministicPass: true, clerkStatus: 'deferred', sanityStatus: 'pass',
    firedAt: new Date(Date.now() - VERDICT_CUTOFF_MS - 60e3).toISOString(),
  });
  assert.strictEqual(d.apply, true);
  assert.strictEqual(d.via, 'cutoff');
  assert.deepStrictEqual(d.missingVerdicts, ['clerk:deferred']);
});

test('no fire timestamp → no cutoff → the apply waits', () => {
  const d = decideApply({ dryOk: true, deterministicPass: true, clerkStatus: 'deferred', sanityStatus: 'deferred', firedAt: null });
  assert.strictEqual(d.apply, false);
  assert.strictEqual(d.blocked, false);
});

// ────────────────────────────────────────────────────────────────────────────
console.log('\nrefreshWeekState — stage statuses derived from disk');
// ────────────────────────────────────────────────────────────────────────────

test('empty root: every stage waiting, no engine fire', () => {
  const root = mkRoot();
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.engineFiredAt, null);
  for (const name of WEEK_STAGES) assert.strictEqual(s.stages[name].status, 'waiting', name);
});

test('engine artifacts flip prep to ready and stamp engineFiredAt (directive waits for the close — Task 4)', () => {
  const root = mkRoot();
  fireEngine(root);
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.ok(s.engineFiredAt, 'engineFiredAt stamped');
  assert.strictEqual(s.stages.prep.status, 'ready');
  assert.strictEqual(s.stages.directive.status, 'waiting', 'directive is a post-close stage — not ready on the fire alone');
  assert.strictEqual(s.stages['mayor-open'].status, 'waiting');
  assert.strictEqual(s.stages['close-det'].status, 'waiting');
  writeJson(root, 'output/cron-civic/close_c' + CYCLE + '.json', { stage: 'close', cycle: CYCLE, applied: false });
  const s2 = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s2.stages.directive.status, 'ready', 'directive ready once the close record exists');
  writeJson(root, 'output/cron-civic/directive_c' + CYCLE + '.json', { stage: 'directive', cycle: CYCLE, blocks: [] });
  const s3 = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s3.stages.directive.status, 'done');
  // civic.47 M1: a partial memory/promise commit is not done — the tick finishes it
  writeJson(root, 'output/cron-civic/directive_c' + CYCLE + '.json', { stage: 'directive', cycle: CYCLE, blocks: [], commit: 'partial' });
  assert.strictEqual(refreshWeekState(blankWeekState(CYCLE), root).stages.directive.status, 'partial');
  writeJson(root, 'output/cron-civic/directive_c' + CYCLE + '.json', { stage: 'directive', cycle: CYCLE, blocks: [], commit: 'complete' });
  assert.strictEqual(refreshWeekState(blankWeekState(CYCLE), root).stages.directive.status, 'done');
});

test('acceptance 1: a killed seat is pending — hearing done, close-det ready on the arrived voices', () => {
  const root = mkRoot();
  fireEngine(root);
  writeJson(root, 'output/civic-voice/mayor_open_c' + CYCLE + '.json', { statements: [] });
  writeJson(root, 'output/civic-voice/council_d1_c' + CYCLE + '.json', { statements: [] });
  writeJson(root, 'output/cron-civic/hearing_c' + CYCLE + '.json', {
    stage: 'hearing', cycle: CYCLE,
    results: [
      { slug: 'council_d1', ok: true },
      { slug: 'council_d7', ok: false, error: 'invalid JSON from model' },
    ],
  });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.stages['mayor-open'].status, 'done');
  assert.strictEqual(s.stages.hearing.status, 'done');
  assert.deepStrictEqual(s.stages.hearing.inputs.pending, ['council_d7']);
  assert.strictEqual(s.stages['close-det'].status, 'ready', 'close-det does not wait on the killed seat');
});

test('gate + clerk records derive the verdict stages; fresh fire holds the apply', () => {
  const root = mkRoot();
  fireEngine(root);
  writeJson(root, 'output/cron-civic/gate_c' + CYCLE + '.json', {
    cycle: CYCLE, pass: true, deterministicPass: true, sanityStatus: 'deferred', failures: [],
  });
  writeJson(root, 'output/city-civic-database/clerk_audit_c' + CYCLE + '.json', { overall: 'pass', checks: [] });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.stages['close-det'].status, 'done');
  assert.strictEqual(s.stages['close-det'].inputs.deterministicPass, true);
  assert.strictEqual(s.stages['verdict-clerk'].status, 'done');
  assert.strictEqual(s.stages['verdict-sanity'].status, 'deferred');
  assert.strictEqual(s.stages.apply.status, 'waiting');
  assert.strictEqual(s.stages.apply.inputs.decision.apply, false);
  assert.strictEqual(s.stages.apply.inputs.decision.blocked, false);
});

// civic.52 (1634fc31e): from the cutover the hall runs before the fire; the verdict cutoff is VERDICT_CUTOFF_PRE_FIRE_MS
// from the hall's own start (chainStartedAt, cutoffClock), not 6h from an engine fire.
test('acceptance 7: past the cutoff from the hall\'s start the apply goes ready via cutoff, flagged', () => {
  const root = mkRoot();
  fireEngine(root, VERDICT_CUTOFF_MS + 60e3);
  writeJson(root, 'output/cron-civic/gate_c' + CYCLE + '.json', {
    cycle: CYCLE, pass: true, deterministicPass: true, sanityStatus: 'deferred', failures: [],
  });
  writeJson(root, 'output/city-civic-database/clerk_audit_c' + CYCLE + '.json', { overall: 'pass', checks: [] });
  const s = refreshWeekState(Object.assign(blankWeekState(CYCLE), { chainStartedAt: new Date(Date.now() - VERDICT_CUTOFF_PRE_FIRE_MS - 60e3).toISOString() }), root);
  assert.strictEqual(s.stages.apply.status, 'ready');
  assert.strictEqual(s.stages.apply.inputs.decision.apply, true);
  assert.strictEqual(s.stages.apply.inputs.decision.via, 'cutoff');
  assert.deepStrictEqual(s.stages.apply.inputs.decision.missingVerdicts, ['sanity-read:deferred']);
});

test('a FAIL verdict marks the apply stage failed (blocked), never ready', () => {
  const root = mkRoot();
  fireEngine(root, VERDICT_CUTOFF_MS + 60e3);
  writeJson(root, 'output/cron-civic/gate_c' + CYCLE + '.json', {
    cycle: CYCLE, pass: false, deterministicPass: true, sanityStatus: 'fail',
    failures: [{ check: 'sanity-read', detail: 'phase moved backwards' }],
  });
  writeJson(root, 'output/city-civic-database/clerk_audit_c' + CYCLE + '.json', { overall: 'pass', checks: [] });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.stages['verdict-sanity'].status, 'failed');
  assert.strictEqual(s.stages.apply.status, 'failed');
  assert.strictEqual(s.stages.apply.inputs.decision.apply, false);
});

test('a deterministic gate failure blocks the apply even with clean verdicts', () => {
  const root = mkRoot();
  fireEngine(root);
  writeJson(root, 'output/cron-civic/gate_c' + CYCLE + '.json', {
    cycle: CYCLE, pass: false, deterministicPass: false, sanityStatus: 'missing',
    failures: [{ check: 'validator', detail: 'HARD violation' }],
  });
  writeJson(root, 'output/city-civic-database/clerk_audit_c' + CYCLE + '.json', { overall: 'pass', checks: [] });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.stages.apply.status, 'failed');
  assert.strictEqual(s.stages.apply.inputs.decision.blocked, true);
});

test('an applied close record closes the week', () => {
  const root = mkRoot();
  fireEngine(root);
  writeJson(root, 'output/cron-civic/gate_c' + CYCLE + '.json', {
    cycle: CYCLE, pass: true, deterministicPass: true, sanityStatus: 'pass', failures: [],
  });
  writeJson(root, 'output/city-civic-database/clerk_audit_c' + CYCLE + '.json', { overall: 'pass', checks: [] });
  writeJson(root, 'output/cron-civic/close_c' + CYCLE + '.json', { stage: 'close', cycle: CYCLE, applied: true });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.stages.apply.status, 'done');
});

test('a prior FAIL verdict survives a --no-sanity record shape (sanity object fallback)', () => {
  const root = mkRoot();
  fireEngine(root, VERDICT_CUTOFF_MS + 60e3);
  // old record shape: no sanityStatus field, sanity {pass:false}
  writeJson(root, 'output/cron-civic/gate_c' + CYCLE + '.json', {
    cycle: CYCLE, pass: false, failures: [{ check: 'sanity-read', detail: 'x' }], sanity: { pass: false, issues: ['x'] },
  });
  writeJson(root, 'output/city-civic-database/clerk_audit_c' + CYCLE + '.json', { overall: 'pass', checks: [] });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.strictEqual(s.stages['verdict-sanity'].status, 'failed');
  assert.strictEqual(s.stages.apply.status, 'failed');
});

// ────────────────────────────────────────────────────────────────────────────
console.log('\nacceptance 2 — idempotency');
// ────────────────────────────────────────────────────────────────────────────

test('a second refresh on an unchanged week changes nothing (no dirty flag)', () => {
  const root = mkRoot();
  fireEngine(root);
  writeJson(root, 'output/cron-civic/hearing_c' + CYCLE + '.json', {
    stage: 'hearing', cycle: CYCLE, results: [{ slug: 'council_d1', ok: false, error: 'killed' }],
  });
  const s = refreshWeekState(blankWeekState(CYCLE), root);
  assert.ok(s._dirty, 'first derivation is dirty');
  delete s._dirty;
  refreshWeekState(s, root);
  assert.ok(!s._dirty, 'second derivation over the same disk state is a no-op');
});

test('saveWeekState does not rewrite the file when nothing changed', () => {
  const root = mkRoot();
  const s = refreshWeekState(blankWeekState(CYCLE), root); // all waiting, no fire
  // all stages already 'waiting' in the blank state → nothing derived differently
  const wrote1 = saveWeekState(s, root);
  const p = weekStatePath(CYCLE, root);
  if (!wrote1) fs.writeFileSync(p, JSON.stringify(s, null, 2) + '\n'); // first save may be a no-op; force the file
  const before = fs.readFileSync(p, 'utf8');
  delete s._dirty;
  const wrote2 = saveWeekState(s, root);
  assert.strictEqual(wrote2, false, 'no rewrite without changes');
  assert.strictEqual(fs.readFileSync(p, 'utf8'), before, 'file untouched');
});

test('every WEEK_STAGE has a record in a blank state', () => {
  const s = blankWeekState(CYCLE);
  for (const name of WEEK_STAGES) {
    assert.ok(s.stages[name], name);
    assert.strictEqual(s.stages[name].status, 'waiting');
    assert.strictEqual(s.stages[name].attempts, 0);
  }
});

// ────────────────────────────────────────────────────────────────────────────
console.log('\ncall-vote — the escape hatch (game-loop amendment 2026-09-21)');
// ────────────────────────────────────────────────────────────────────────────

// Minimal local-data fixture for the real counter: two mapped hoods, complete
// demographics, an empty hospital ledger, crime rows for the safety case.
const CV_HOOD = 'Fruitvale';       // D3
const CV_OTHER = 'Jack London';    // D2
const CV_DATA = {
  cycle: 108,
  Neighborhood_Map: [{ Neighborhood: CV_HOOD, ChildAreas: '' }, { Neighborhood: CV_OTHER, ChildAreas: '' }],
  Neighborhood_Demographics: [
    { Neighborhood: CV_HOOD, Students: 100, Adults: 200, Seniors: 50, Sick: 10 },
    { Neighborhood: CV_OTHER, Students: 100, Adults: 100, Seniors: 100, Sick: 5 },
  ],
  Hospital_Ledger: [],
  Crime_Metrics: [
    { Neighborhood: CV_HOOD, ViolentLevel: 2 },
    { Neighborhood: CV_OTHER, ViolentLevel: 1 },
  ],
};
const CV_ROWS = [
  { InitiativeID: 'INIT-003', Status: 'proposed', VoteCycle: '', PolicyDomain: 'transit', AffectedNeighborhoods: CV_HOOD },
  { InitiativeID: 'INIT-006', Status: 'passed', VoteCycle: '94', PolicyDomain: 'sports', AffectedNeighborhoods: CV_OTHER },
  { InitiativeID: 'INIT-009', Status: 'proposed', VoteCycle: '', PolicyDomain: 'safety', AffectedNeighborhoods: CV_HOOD },
  { InitiativeID: 'INIT-010', Status: 'proposed', VoteCycle: '', PolicyDomain: 'health', AffectedNeighborhoods: CV_HOOD },
];
const MAYOR = { officeId: 'MAYOR-01', agentDir: 'civic-office-mayor', district: 'citywide' };
const D3_SEAT = { officeId: 'COUNCIL-D3', agentDir: 'civic-office-council-d3', district: 'D3' };
const D9_SEAT = { officeId: 'COUNCIL-D9', agentDir: 'civic-office-council-d9', district: 'D9' };
const CHIEF = { officeId: 'CHIEF-POLICE', agentDir: 'civic-office-police-chief', district: 'citywide' };
assert.strictEqual(getDistrictForNeighborhood(CV_HOOD), 'D3', 'fixture premise: Fruitvale is D3');

function cvCtx(office, over) {
  return Object.assign({
    office, cycle: 108, childToParent: {},
    trackerRows: CV_ROWS, moveLedger: null, petitionData: CV_DATA,
  }, over || {});
}

test('the mayor may call a vote on a petition-pending deferred-domain row', () => {
  assert.strictEqual(callVoteEligibility('INIT-003', MAYOR, cvCtx(MAYOR)), null);
});

test('the district seat holding the row\'s hoods may call it', () => {
  assert.strictEqual(callVoteEligibility('INIT-003', D3_SEAT, cvCtx(D3_SEAT)), null);
});

test('a district seat whose district does not hold the row is refused', () => {
  const r = callVoteEligibility('INIT-003', D9_SEAT, cvCtx(D9_SEAT));
  assert.ok(/^call-vote-district-mismatch/.test(r), r);
});

test('a citywide non-mayor seat is refused', () => {
  const r = callVoteEligibility('INIT-003', CHIEF, cvCtx(CHIEF));
  assert.ok(/^call-vote-seat-not-eligible/.test(r), r);
});

test('a row that is not petition-pending is refused', () => {
  const r = callVoteEligibility('INIT-006', MAYOR, cvCtx(MAYOR));
  assert.ok(/^call-vote-row-not-petition-pending/.test(r), r);
});

test('one per row per week — a second filing is refused', () => {
  const ledger = new Map([['MV-108-civic-office-mayor-2026-09-22', {
    moveId: 'MV-108-civic-office-mayor-2026-09-22', type: 'call-vote', status: 'pending',
    agentDir: 'civic-office-mayor', payload: { initiativeId: 'INIT-003' },
  }]]);
  const r = callVoteEligibility('INIT-003', D3_SEAT, cvCtx(D3_SEAT, { moveLedger: ledger }));
  assert.ok(/^call-vote-already-filed-this-week/.test(r), r);
});

test('Job 2: a safety row (no Delivering lever) is callable to a vote — never stuck at Proposed', () => {
  const r = callVoteEligibility('INIT-009', MAYOR, cvCtx(MAYOR));
  assert.strictEqual(r, null, r);
});

test('health with no configured petition band can use the explicit call-vote path', () => {
  const r = callVoteEligibility('INIT-010', MAYOR, cvCtx(MAYOR));
  assert.strictEqual(r, null, r);
});

test('validator integration: call-vote accepts a legal move, rejects an off-board row', () => {
  const ok = validateDatawakeMoves([{ type: 'call-vote', initiativeId: 'INIT-003' }],
    cvCtx(D3_SEAT, { boardIds: new Set(['INIT-003']) }));
  assert.strictEqual(ok.accepted.length, 1);
  assert.strictEqual(ok.accepted[0].payload.initiativeId, 'INIT-003');
  const bad = validateDatawakeMoves([{ type: 'call-vote', initiativeId: 'INIT-099' }],
    cvCtx(MAYOR, { boardIds: new Set(['INIT-003']) }));
  assert.strictEqual(bad.accepted.length, 0);
  assert.ok(/initiative-not-on-board/.test(bad.rejected[0].reason), bad.rejected[0].reason);
});

// Sunday fold side — temp-root fixtures, no network.
function mkCallVoteRoot(rows) {
  const root = mkRoot();
  writeJson(root, 'output/beats/meta.json', { cycle: CYCLE });
  writeJson(root, 'output/engine_audit_c' + CYCLE + '.json', {
    cycle: CYCLE, snapshots: { Neighborhood_Map: CV_DATA.Neighborhood_Map },
  });
  const beats = (name, arr) => fs.writeFileSync(path.join(root, 'output', 'beats', name + '.jsonl'), arr.map(r => JSON.stringify(r)).join('\n') + '\n');
  fs.mkdirSync(path.join(root, 'output', 'beats'), { recursive: true });
  beats('Initiative_Tracker', rows);
  beats('Neighborhood_Demographics', CV_DATA.Neighborhood_Demographics);
  beats('Hospital_Ledger', CV_DATA.Hospital_Ledger);
  beats('Household_Ledger', []);
  beats('Reflection_Intake', []);
  beats('Crime_Metrics', CV_DATA.Crime_Metrics);
  return root;
}
const CV_MOVE = { moveId: 'MV-500-civic-office-council-d3-2026-09-22', cycle: CYCLE, date: '2026-09-22',
  agentDir: 'civic-office-council-d3', type: 'call-vote', payload: { initiativeId: 'INIT-003' }, status: 'pending', at: '2026-09-22T00:00:00Z' };

test('callVoteSweep stages the vote-scheduled write and joins the fold manifest', () => {
  const root = mkCallVoteRoot([CV_ROWS[0]]);
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c' + CYCLE + '.jsonl'), JSON.stringify(CV_MOVE) + '\n');
  const out = callVoteSweep(root, CYCLE);
  assert.deepStrictEqual(out, { filed: 1, scheduled: 1 });
  const d = JSON.parse(fs.readFileSync(path.join(root, 'output', 'city-civic-database', 'initiatives', 'init-003', 'decisions_c' + CYCLE + '.json'), 'utf8'));
  assert.strictEqual(d.trackerUpdates.Status, 'pending-vote');
  assert.strictEqual(d.trackerUpdates.ImplementationPhase, 'vote-scheduled');
  assert.strictEqual(d.trackerUpdates.VoteCycle, CYCLE + 1);
  assert.strictEqual(d._callVote.moveId, CV_MOVE.moveId);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'fold_c' + CYCLE + '.json'), 'utf8'));
  assert.deepStrictEqual(manifest.callVotes, { 'INIT-003': CV_MOVE.moveId });
});

test('callVoteSweep is byte-idempotent on a re-run', () => {
  const root = mkCallVoteRoot([CV_ROWS[0]]);
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c' + CYCLE + '.jsonl'), JSON.stringify(CV_MOVE) + '\n');
  callVoteSweep(root, CYCLE);
  const f = path.join(root, 'output', 'city-civic-database', 'initiatives', 'init-003', 'decisions_c' + CYCLE + '.json');
  const first = fs.readFileSync(f, 'utf8');
  callVoteSweep(root, CYCLE);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), first);
});

test('callVoteSweep skips a row the world already moved past', () => {
  const root = mkCallVoteRoot([{ ...CV_ROWS[0], VoteCycle: String(CYCLE + 1) }]);
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c' + CYCLE + '.jsonl'), JSON.stringify(CV_MOVE) + '\n');
  const out = callVoteSweep(root, CYCLE);
  assert.deepStrictEqual(out, { filed: 1, scheduled: 0 });
  assert.ok(!fs.existsSync(path.join(root, 'output', 'city-civic-database', 'initiatives', 'init-003')));
});

test('callVoteSweep schedules health when no petition band is configured', () => {
  const root = mkCallVoteRoot([CV_ROWS[3]]); // INIT-010 health, band unset → explicit legislative path
  const move = { ...CV_MOVE, payload: { initiativeId: 'INIT-010' } };
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c' + CYCLE + '.jsonl'), JSON.stringify(move) + '\n');
  const out = callVoteSweep(root, CYCLE);
  assert.deepStrictEqual(out, { filed: 1, scheduled: 1 });
});

// ────────────────────────────────────────────────────────────────────────────
console.log('\nrenew — Initiatives in the World Job 6');
// ────────────────────────────────────────────────────────────────────────────

const RN_BASE = { Status: 'passed', MayoralAction: 'signed', Stage: 'Standing', PolicyDomain: 'safety',
  AffectedNeighborhoods: CV_HOOD, RenewalVoteCycle: '', RenewalAmount: '', RenewalOutcome: '', RenewalCreditCycle: '' };
const RN_ROWS = [
  { ...RN_BASE, InitiativeID: 'INIT-002', ImplementationPhase: 'dispatch-live' },
  { ...RN_BASE, InitiativeID: 'INIT-005', PolicyDomain: 'health', ImplementationPhase: 'complete',
    MilestoneNotes: 'C116: operating budget exhausted — service ends unless the council renews it (was operational)' },
  { ...RN_BASE, InitiativeID: 'INIT-006', PolicyDomain: 'sports', Stage: '', ImplementationPhase: 'construction-planning' },
  { ...RN_BASE, InitiativeID: 'INIT-003', Status: 'proposed', MayoralAction: 'none', Stage: 'Proposed', ImplementationPhase: 'design-phase' },
  { ...RN_BASE, InitiativeID: 'INIT-011', ImplementationPhase: 'complete', MilestoneNotes: 'C100: program concluded' },
  { ...RN_BASE, InitiativeID: 'INIT-012', ImplementationPhase: 'dispatch-live', RenewalVoteCycle: '109' },
  { ...RN_BASE, InitiativeID: 'INIT-013', ImplementationPhase: 'dispatch-live', RenewalVoteCycle: '109', RenewalOutcome: 'RENEWED 6-3 C109' },
  { ...RN_BASE, InitiativeID: 'INIT-014', ImplementationPhase: 'dispatch-live', RenewalVoteCycle: '109', RenewalOutcome: 'RENEWAL FAILED 4-5 C109' },
];
const rnCtx = (office, over) => cvCtx(office, Object.assign({ trackerRows: RN_ROWS }, over || {}));
const rnWhy = (id, amt, office, over) => renewEligibility(id, amt, office || MAYOR, rnCtx(office || MAYOR, over));

test('renew: a running signed program, amount in band — mayor and the district seat may file', () => {
  assert.strictEqual(rnWhy('INIT-002', '$4M'), null);
  assert.strictEqual(rnWhy('INIT-002', '$4M', D3_SEAT), null);
});
test('renew: a dry-closed program (complete + (was <phase>) marker) is renewable', () => {
  assert.strictEqual(rnWhy('INIT-005', '$9M'), null);
});
test('renew: a failed renewal can be tried again', () => {
  assert.strictEqual(rnWhy('INIT-014', '$4M'), null);
});
test('renew: refused — off-turf seat, citywide non-mayor, build, unvoted, never ran dry', () => {
  assert.ok(/^renew-district-mismatch/.test(rnWhy('INIT-002', '$4M', D9_SEAT)));
  assert.ok(/^renew-seat-not-eligible/.test(rnWhy('INIT-002', '$4M', CHIEF)));
  assert.ok(/^renew-stage-not-running/.test(rnWhy('INIT-006', '$4M')));
  assert.ok(/^renew-not-a-voted-program/.test(rnWhy('INIT-003', '$4M')));
  assert.ok(/^renew-complete-never-ran-dry/.test(rnWhy('INIT-011', '$4M')));
});
test('renew: refused — a vote already pending, a pass whose money has not landed', () => {
  assert.ok(/^renew-vote-already-pending/.test(rnWhy('INIT-012', '$4M')));
  assert.ok(/^renew-money-not-landed-yet/.test(rnWhy('INIT-013', '$4M')));
});
test('renew: refused — amount missing or outside the category band', () => {
  assert.ok(/^renew-amount-missing/.test(rnWhy('INIT-002', '')));
  assert.ok(/^renew-amount-outside-band/.test(rnWhy('INIT-002', '$900M')));
});
test('renew: one per row per week', () => {
  const ledger = new Map([['MV-108-civic-office-mayor-2026-09-22', { moveId: 'MV-108-civic-office-mayor-2026-09-22', type: 'renew',
    status: 'pending', agentDir: 'civic-office-mayor', payload: { initiativeId: 'INIT-002', amount: '$4M' } }]]);
  assert.ok(/^renew-already-filed-this-week/.test(rnWhy('INIT-002', '$4M', D3_SEAT, { moveLedger: ledger })));
});
test('renew: validator integration — accepted with its amount, off-board refused', () => {
  const okMv = validateDatawakeMoves([{ type: 'renew', initiativeId: 'INIT-002', amount: '$4M' }], rnCtx(D3_SEAT, { boardIds: new Set(['INIT-002']) }));
  assert.strictEqual(okMv.accepted.length, 1);
  assert.deepStrictEqual(okMv.accepted[0], { type: 'renew', payload: { initiativeId: 'INIT-002', amount: '$4M' } });
  const bad = validateDatawakeMoves([{ type: 'renew', initiativeId: 'INIT-002', amount: '$4M' }], rnCtx(MAYOR, { boardIds: new Set(['INIT-005']) }));
  assert.ok(/initiative-not-on-board/.test(bad.rejected[0].reason));
});

const RN_MOVE = { moveId: 'MV-500-civic-office-council-d3-2026-09-22', cycle: CYCLE, date: '2026-09-22',
  agentDir: 'civic-office-council-d3', type: 'renew', payload: { initiativeId: 'INIT-002', amount: '$4M' }, status: 'pending', at: '2026-09-22T00:00:00Z' };
function rnRoot(rows, move) {
  const root = mkCallVoteRoot(rows);
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c' + CYCLE + '.jsonl'), JSON.stringify(move || RN_MOVE) + '\n');
  return root;
}
const rnDecision = root => path.join(root, 'output', 'city-civic-database', 'initiatives', 'init-002', 'decisions_c' + CYCLE + '.json');

test('renewSweep stages the renewal vote for next week and joins the fold manifest', () => {
  const root = rnRoot([RN_ROWS[0]]);
  assert.deepStrictEqual(renewSweep(root, CYCLE), { filed: 1, scheduled: 1 });
  const d = JSON.parse(fs.readFileSync(rnDecision(root), 'utf8'));
  assert.deepStrictEqual(d.trackerUpdates, { RenewalVoteCycle: CYCLE + 1, RenewalAmount: '$4M', RenewalOutcome: '', RenewalCreditCycle: '' });
  assert.strictEqual(d._renew.moveId, RN_MOVE.moveId);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'fold_c' + CYCLE + '.json'), 'utf8'));
  assert.deepStrictEqual(manifest.renewals, { 'INIT-002': RN_MOVE.moveId });
});
test('renewSweep is byte-idempotent on a re-run', () => {
  const root = rnRoot([RN_ROWS[0]]);
  renewSweep(root, CYCLE);
  const first = fs.readFileSync(rnDecision(root), 'utf8');
  renewSweep(root, CYCLE);
  assert.strictEqual(fs.readFileSync(rnDecision(root), 'utf8'), first);
});
test('renewSweep re-checks the world at fold time — a vote already staged is skipped', () => {
  const root = rnRoot([{ ...RN_ROWS[0], RenewalVoteCycle: String(CYCLE + 1) }]);
  assert.deepStrictEqual(renewSweep(root, CYCLE), { filed: 1, scheduled: 0 });
  assert.ok(!fs.existsSync(rnDecision(root)));
});

test('board flag: renewable / vote pending / passed awaiting money / silent before the columns exist', () => {
  const slice = require('./buildCivicOfficeSlice');
  const b = r => slice.budgetStampText({ BudgetRemaining: 1000000, ...r });
  assert.match(b(RN_ROWS[0]), /budget \$1,000,000 left, renewable$/);
  assert.match(b(RN_ROWS[7]), /renewable \(last renewal: renewal failed 4-5 c109\)$/);
  assert.match(b(RN_ROWS[5]), /renewal vote C109 \(\$\?\)$/);
  assert.match(b({ ...RN_ROWS[5], RenewalAmount: '$4M' }), /renewal vote C109 \(\$4M\)$/);
  assert.match(b(RN_ROWS[6]), /renewal passed, money lands next week$/);
  assert.strictEqual(b(RN_ROWS[2]), 'budget $1,000,000 left');
  const { RenewalVoteCycle, RenewalAmount, RenewalOutcome, RenewalCreditCycle, ...preArm } = RN_ROWS[0];
  assert.strictEqual(b(preArm), 'budget $1,000,000 left');
});

// ────────────────────────────────────────────────────────────────────────────
console.log('\ncivic.39 Task 3 — batch submit/collect (fake client, acceptance 3+4)');
// ────────────────────────────────────────────────────────────────────────────

const {
  batchSubmitHearing, batchCollectHearing, batchInFlightSlugs, loadBatchManifest,
} = civicRun;
const orBatchModule = require('./orBatch');
const cityHallLedger = require('./cityHallLedger');

const BATCH_OFFICEMAP = {
  offices: [
    { agentDir: 'civic-office-council-d6', officeId: 'COUNCIL-D6', district: 'D6', model: 'google/gemini-3.7-flash', holder: 'Synthetic D6' },
    { agentDir: 'civic-office-council-d7', officeId: 'COUNCIL-D7', district: 'D7', model: 'google/gemini-3.7-flash', holder: 'Synthetic D7' },
    { agentDir: 'civic-office-council-d2', officeId: 'COUNCIL-D2', district: 'D2', model: 'meta-llama/llama-3.3-70b-instruct', holder: 'Synthetic D2' },
  ],
  projects: [],
};

function mkBatchRoot() {
  const root = mkRoot();
  const packets = path.join(root, 'output', 'cron-civic', 'packets');
  fs.mkdirSync(packets, { recursive: true });
  for (const d of ['d2', 'd6', 'd7']) {
    fs.writeFileSync(path.join(packets, 'civic-office-council-' + d + '_pending_decisions_c' + CYCLE + '.md'),
      '# packet ' + d + '\nThe district has 12 open cases.\n');
  }
  writeJson(root, 'output/civic-voice/mayor_open_c' + CYCLE + '.json', {
    office: 'mayor_open', speaker: 'Synthetic Mayor',
    statements: [{ decision: 'd', quote: 'q', fullStatement: 'f', trackerUpdates: {} }],
  });
  return root;
}
function batchOpts(root, client) {
  return {
    client, root, officeMap: BATCH_OFFICEMAP, initiatives: [],
    wallInject: async () => '', personaFor: () => 'SYNTHETIC PERSONA — not canon',
    wallRecord: async () => ({ recorded: false }),
  };
}
function fakeBatchClient(handlers) {
  const calls = { submit: [], get: [] };
  return {
    calls,
    async submitBatch(model, requests, opts) { calls.submit.push({ model, requests, opts }); return handlers.submit(model, requests, opts); },
    async getBatch(id) { calls.get.push(id); return handlers.get(id); },
  };
}
function voiceText(slug) {
  return JSON.stringify({
    office: slug, cycle: CYCLE, speaker: 'Synthetic ' + slug, cascadeSummary: 'summary',
    statements: [{
      statementId: 'STMT-' + CYCLE + '-' + slug + '-001', type: 'position', topic: 'cases',
      initiative: null, decision: 'We take up the 12 open cases.', quote: 'twelve is enough',
      fullStatement: 'We take up the 12 open cases this cycle.',
      trackerUpdates: { MilestoneNotes: 'C' + CYCLE + ': took up the 12 open cases' },
    }],
  });
}
// A root where d6+d7 were submitted in batch b1 (d2 is a sync-model seat).
async function submittedBatchRoot() {
  const root = mkBatchRoot();
  const client = fakeBatchClient({ submit: async () => ({ id: 'b1', status: 'validating', record: {}, raw: {} }), get: async () => ({ status: 'in_progress' }) });
  const r = await batchSubmitHearing(CYCLE, batchOpts(root, client));
  return { root, client, submitResult: r };
}

const asyncTests = [];
function testAsync(name, fn) { asyncTests.push([name, fn]); }

testAsync('submit batches only the :batch-eligible seats, one batch per model', async () => {
  const { client, submitResult: r } = await submittedBatchRoot();
  assert.deepStrictEqual(r.submitted, ['council_d6', 'council_d7']);
  assert.ok(r.skipped.some(s => s.startsWith('council_d2 (sync model')));
  assert.strictEqual(client.calls.submit.length, 1);
  const call = client.calls.submit[0];
  assert.strictEqual(call.model, 'google/gemini-3.7-flash');
  assert.deepStrictEqual(call.requests.map(q => q.custom_id), ['c' + CYCLE + '-council_d6-a1', 'c' + CYCLE + '-council_d7-a1']);
  for (const q of call.requests) {
    assert.strictEqual(q.body.max_tokens, 4000);
    assert.strictEqual(q.body.messages[0].role, 'system');
    assert.ok(q.body.messages[1].content.includes('12 open cases'));
    assert.ok(!('reasoning' in q.body), 'gemini profile sends no reasoning field (it is mandatory there)');
  }
});

testAsync('civic.47 pilot hearing uses sync transport without a batch token cap', async () => {
  const root = mkBatchRoot();
  const client = fakeBatchClient({ submit: async () => { throw new Error('pilot must not submit'); },
    get: async () => ({ status: 'in_progress' }) });
  const result = await batchSubmitHearing(CYCLE, { ...batchOpts(root, client), civic47Pilot: true });
  assert.deepStrictEqual(result.submitted, []);
  assert.strictEqual(client.calls.submit.length, 0);
  assert.strictEqual(result.skipped.length, 3);
});

testAsync('post-fire hearing does not request a ballot for a vote already due', async () => {
  const root = mkBatchRoot();
  const prompt = await civicRun.hearingSeatPrompt('civic-office-council-d6', CYCLE,
    BATCH_OFFICEMAP, [{ id: 'INIT-SYNTHETIC', voteCycle: CYCLE, domain: 'health' }],
    { ...batchOpts(root, fakeBatchClient({})), civic47Pilot: true });
  assert.ok(prompt.user.includes('PENDING DECISIONS PACKET'));
  assert.ok(!prompt.user.includes('PILOT BALLOTS'));
  assert.ok(!prompt.user.includes('VOTE-' + CYCLE + '-INIT-SYNTHETIC'));
});

testAsync('submit writes the manifest with per-seat state', async () => {
  const { root } = await submittedBatchRoot();
  const m = loadBatchManifest(CYCLE, root);
  assert.strictEqual(m.seats.council_d6.status, 'submitted');
  assert.strictEqual(m.seats.council_d6.batchId, 'b1');
  assert.strictEqual(m.seats.council_d6.attempt, 1);
  assert.strictEqual(m.seats.council_d6.dir, 'civic-office-council-d6');
  assert.strictEqual(m.batches.length, 1);
  assert.deepStrictEqual([...batchInFlightSlugs(CYCLE, root)].sort(), ['council_d6', 'council_d7']);
});

testAsync('a second submit while the batch is in flight sends nothing (acceptance 2 spirit)', async () => {
  const { root } = await submittedBatchRoot();
  const client2 = fakeBatchClient({ submit: async () => { throw new Error('must not be called'); }, get: async () => ({}) });
  const r = await batchSubmitHearing(CYCLE, batchOpts(root, client2));
  assert.deepStrictEqual(r.submitted, []);
  assert.strictEqual(client2.calls.submit.length, 0);
  assert.ok(r.skipped.some(s => s.includes('batch in flight')));
});

testAsync('collect lands valid voices out of order, rejects the invalid seat, never retries inline (acceptance 3)', async () => {
  const { root } = await submittedBatchRoot();
  const client = fakeBatchClient({
    submit: async () => { throw new Error('no resubmit inside collect'); },
    get: async () => ({
      status: 'completed',
      results: [  // reversed submit order, on purpose — match on custom_id only
        { custom_id: 'c' + CYCLE + '-council_d7-a1', response: { body: { choices: [{ message: { content: 'not json at all' }, finish_reason: 'stop' }] } } },
        { custom_id: 'c' + CYCLE + '-council_d6-a1', response: { body: { choices: [{ message: { content: voiceText('council_d6') }, finish_reason: 'stop' }], usage: { total_tokens: 900 } } } },
      ],
    }),
  });
  const r = await batchCollectHearing(CYCLE, batchOpts(root, client));
  assert.deepStrictEqual(r.collected, ['council_d6']);
  assert.deepStrictEqual(r.rejected, ['council_d7']);
  assert.strictEqual(client.calls.submit.length, 0);
  const voice = JSON.parse(fs.readFileSync(path.join(root, 'output', 'civic-voice', 'council_d6_c' + CYCLE + '.json'), 'utf8'));
  assert.strictEqual(civicRun.validateVoiceJson(JSON.stringify(voice)).ok, true);
  assert.ok(!fs.existsSync(path.join(root, 'output', 'civic-voice', 'council_d7_c' + CYCLE + '.json')));
  const m = loadBatchManifest(CYCLE, root);
  assert.strictEqual(m.seats.council_d6.status, 'collected');
  assert.strictEqual(m.seats.council_d6.usage.total_tokens, 900);
  assert.strictEqual(m.seats.council_d7.status, 'rejected');
  assert.ok(m.seats.council_d7.error);
  assert.ok(!batchInFlightSlugs(CYCLE, root).has('council_d6'));
});

// Adversarial review of 9e076842, Finding 2: runHearing already wrote
// hearing_c/voices_c with ok:false,pending:true for a batch-in-flight seat
// (and never touched cityHallLedger for it). Without batchCollectHearing
// healing those records, the seat's voice lands on disk but stays invisible
// forever to runMayorGavel's `.filter(r => r.ok)`, runClose's arrived/pending
// split, and refreshWeekState's hearingPending.
testAsync('collect heals the seat back into hearing_c/voices_c and the city hall ledger (Finding 2)', async () => {
  const { root } = await submittedBatchRoot();
  const pendingResults = [
    { dir: 'civic-office-council-d2', slug: 'council_d2', model: 'meta-llama/llama-3.3-70b-instruct', ok: true, output: 'x', statements: 1 },
    { dir: 'civic-office-council-d6', slug: 'council_d6', model: 'google/gemini-3.7-flash', ok: false, pending: true, error: 'batch in flight' },
    { dir: 'civic-office-council-d7', slug: 'council_d7', model: 'google/gemini-3.7-flash', ok: false, pending: true, error: 'batch in flight' },
  ];
  for (const f of ['hearing_c' + CYCLE + '.json', 'voices_c' + CYCLE + '.json']) {
    writeJson(root, 'output/cron-civic/' + f, { stage: 'hearing', cycle: CYCLE, results: pendingResults });
  }
  const client = fakeBatchClient({
    submit: async () => { throw new Error('no resubmit inside collect'); },
    get: async () => ({
      status: 'completed',
      results: [
        { custom_id: 'c' + CYCLE + '-council_d6-a1', response: { body: { choices: [{ message: { content: voiceText('council_d6') }, finish_reason: 'stop' }] } } },
        { custom_id: 'c' + CYCLE + '-council_d7-a1', response: { body: { choices: [{ message: { content: 'not json at all' }, finish_reason: 'stop' }] } } },
      ],
    }),
  });
  const r = await batchCollectHearing(CYCLE, batchOpts(root, client));
  assert.deepStrictEqual(r.collected, ['council_d6']);
  assert.deepStrictEqual(r.rejected, ['council_d7']);

  for (const f of ['hearing_c' + CYCLE + '.json', 'voices_c' + CYCLE + '.json']) {
    const man = JSON.parse(fs.readFileSync(path.join(root, 'output', 'cron-civic', f), 'utf8'));
    const d6 = man.results.find(x => x.slug === 'council_d6');
    const d7 = man.results.find(x => x.slug === 'council_d7');
    const d2 = man.results.find(x => x.slug === 'council_d2');
    assert.strictEqual(d6.ok, true, f + ': collected seat healed to ok:true');
    assert.ok(d6.voiceJson, f + ': healed entry carries the voice for runMayorGavel to quote');
    assert.strictEqual(d7.ok, false, f + ': rejected seat stays pending, not falsely healed');
    assert.strictEqual(d2.ok, true, f + ': untouched sync seat is unaffected');
  }
  const ledger = cityHallLedger.loadOrCreate(CYCLE, root);
  assert.ok(ledger.hearing.some(h => h.officeId === 'COUNCIL-D6'), 'collected seat reaches the city hall ledger');
  assert.ok(!ledger.hearing.some(h => h.officeId === 'COUNCIL-D7'), 'rejected seat does not appear in the ledger');
});

testAsync('the next submit window resubmits only the rejected seat, attempt 2', async () => {
  const { root } = await submittedBatchRoot();
  const collectClient = fakeBatchClient({
    submit: async () => ({}),
    get: async () => ({
      status: 'completed',
      results: [
        { custom_id: 'c' + CYCLE + '-council_d6-a1', response: { body: { choices: [{ message: { content: voiceText('council_d6') }, finish_reason: 'stop' }] } } },
        { custom_id: 'c' + CYCLE + '-council_d7-a1', response: { body: { choices: [{ message: { content: '{"broken":' }, finish_reason: 'length' }], usage: {} } } },
      ],
    }),
  });
  await batchCollectHearing(CYCLE, batchOpts(root, collectClient));
  const client2 = fakeBatchClient({ submit: async () => ({ id: 'b2', status: 'validating', record: {}, raw: {} }), get: async () => ({}) });
  const r = await batchSubmitHearing(CYCLE, batchOpts(root, client2));
  assert.deepStrictEqual(r.submitted, ['council_d7']);
  assert.strictEqual(client2.calls.submit.length, 1);
  assert.deepStrictEqual(client2.calls.submit[0].requests.map(q => q.custom_id), ['c' + CYCLE + '-council_d7-a2']);
  assert.ok(r.skipped.some(s => s.includes('council_d6') && s.includes('voice landed')));
});

testAsync('a batch still in progress changes nothing', async () => {
  const { root } = await submittedBatchRoot();
  const client = fakeBatchClient({ submit: async () => ({}), get: async () => ({ status: 'in_progress' }) });
  const r = await batchCollectHearing(CYCLE, batchOpts(root, client));
  assert.deepStrictEqual(r.collected, []);
  assert.deepStrictEqual(r.pending.sort(), ['council_d6', 'council_d7']);
  const m = loadBatchManifest(CYCLE, root);
  assert.strictEqual(m.seats.council_d6.status, 'submitted');
  assert.ok(!fs.existsSync(path.join(root, 'output', 'civic-voice', 'council_d6_c' + CYCLE + '.json')));
});

testAsync('an expired batch marks its seats, and the next window resubmits them', async () => {
  const { root } = await submittedBatchRoot();
  const client = fakeBatchClient({ submit: async () => ({}), get: async () => ({ status: 'expired' }) });
  const r = await batchCollectHearing(CYCLE, batchOpts(root, client));
  assert.deepStrictEqual(r.expired.sort(), ['council_d6', 'council_d7']);
  assert.strictEqual(loadBatchManifest(CYCLE, root).seats.council_d6.status, 'expired');
  const client2 = fakeBatchClient({ submit: async () => ({ id: 'b3', status: 'validating', record: {}, raw: {} }), get: async () => ({}) });
  const r2 = await batchSubmitHearing(CYCLE, batchOpts(root, client2));
  assert.deepStrictEqual(r2.submitted.sort(), ['council_d6', 'council_d7']);
  assert.deepStrictEqual(client2.calls.submit[0].requests.map(q => q.custom_id),
    ['c' + CYCLE + '-council_d6-a2', 'c' + CYCLE + '-council_d7-a2']);
});

testAsync('collected output is structured and passes the same validators as the sync path (acceptance 4)', async () => {
  const { root } = await submittedBatchRoot();
  const client = fakeBatchClient({
    submit: async () => ({}),
    get: async () => ({
      status: 'completed',
      results: [
        { custom_id: 'c' + CYCLE + '-council_d6-a1', response: { body: { choices: [{ message: { content: voiceText('council_d6') }, finish_reason: 'stop' }] } } },
        { custom_id: 'c' + CYCLE + '-council_d7-a1', response: { body: { choices: [{ message: { content: voiceText('council_d7') }, finish_reason: 'stop' }] } } },
      ],
    }),
  });
  const r = await batchCollectHearing(CYCLE, batchOpts(root, client));
  assert.strictEqual(r.collected.length, 2);
  for (const slug of r.collected) {
    const raw = fs.readFileSync(path.join(root, 'output', 'civic-voice', slug + '_c' + CYCLE + '.json'), 'utf8');
    const v = civicRun.validateVoiceJson(raw);
    assert.ok(v.ok, slug + ': ' + v.why);
    // Grounding: passes against the real packet hay (12 is in it), and the
    // same voice is caught when the number is absent from the material.
    const grounded = civicRun.composeChecks(civicRun.noPhaseCheck,
      civicRun.statementNumberCheck('The district has 12 open cases.', { district: 'D6', cycle: CYCLE }))(v.json);
    assert.strictEqual(grounded, null);
    const caught = civicRun.composeChecks(civicRun.noPhaseCheck,
      civicRun.statementNumberCheck('# nothing numbered here', { district: 'D6', cycle: CYCLE }))(v.json);
    assert.ok(typeof caught === 'string' && caught.includes('not in your packet'));
  }
});

testAsync('a voice citing an ungrounded tracker number is rejected at collect', async () => {
  const { root } = await submittedBatchRoot();
  const bad = JSON.parse(voiceText('council_d6'));
  bad.statements[0].trackerUpdates.MilestoneNotes = 'C' + CYCLE + ': cleared 999 cases'; // 999 is not in the packet
  const client = fakeBatchClient({
    submit: async () => ({}),
    get: async () => ({
      status: 'completed',
      results: [
        { custom_id: 'c' + CYCLE + '-council_d6-a1', response: { body: { choices: [{ message: { content: JSON.stringify(bad) }, finish_reason: 'stop' }] } } },
        { custom_id: 'c' + CYCLE + '-council_d7-a1', response: { body: { choices: [{ message: { content: voiceText('council_d7') }, finish_reason: 'stop' }] } } },
      ],
    }),
  });
  const r = await batchCollectHearing(CYCLE, batchOpts(root, client));
  assert.deepStrictEqual(r.collected, ['council_d7']);
  assert.deepStrictEqual(r.rejected, ['council_d6']);
  assert.ok(loadBatchManifest(CYCLE, root).seats.council_d6.error.includes('not in your packet'));
});

test('orBatch is importable with no API key and validates batches locally', () => {
  const env = Object.assign({}, process.env);
  delete env.OPENROUTER_API_KEY;
  const out = require('child_process').execFileSync('node', ['-e',
    "require('./scripts/orBatch.js'); console.log('import-ok');"], { cwd: path.resolve(__dirname, '..'), env, encoding: 'utf8' });
  assert.ok(out.includes('import-ok'));
  const v = orBatchModule.validateBatchRequests;
  const good = [{ custom_id: 'a', body: { messages: [{ role: 'user', content: 'x' }], max_tokens: 100 } }];
  assert.strictEqual(v('google/gemini-3.7-flash', good), true);
  assert.throws(() => v('m', []), /non-empty/);
  assert.throws(() => v('m', [good[0], good[0]]), /duplicate custom_id/);
  assert.throws(() => v('m', [{ custom_id: 'a', body: { messages: [], max_tokens: 1 } }]), /empty messages/);
  assert.throws(() => v('m', [{ custom_id: 'a', body: { model: 'other', messages: [{ role: 'user', content: 'x' }], max_tokens: 1 } }]), /must match/);
  assert.throws(() => v('m', [{ custom_id: 'a', body: { messages: [{ role: 'user', content: 'x' }] } }]), /max_tokens/);
});

// ────────────────────────────────────────────────────────────────────────────
console.log('\ncivic.47 M1 — Mara\'s directive: roster, evidence, block validation');
// ────────────────────────────────────────────────────────────────────────────

const { directiveRoster, seatEvidence, filterDirectiveBlocks } = civicRun;

const T4_OFFICEMAP = {
  offices: [
    { agentDir: 'civic-office-mayor', officeId: 'MAYOR-01', model: 'moonshotai/kimi-k2', holder: 'Synthetic Mayor', title: 'Mayor' },
    { agentDir: 'civic-office-council-d2', officeId: 'COUNCIL-D2', district: 'D2', model: 'meta-llama/llama-3.3-70b-instruct', holder: 'Synthetic D2', title: 'Council D2' },
    { agentDir: 'civic-office-council-d6', officeId: 'COUNCIL-D6', district: 'D6', model: 'google/gemini-3.7-flash', holder: 'Synthetic D6', title: 'Council D6' },
    { agentDir: 'civic-office-police-chief', officeId: 'COP-01', model: 'deepseek/deepseek-chat', holder: 'Synthetic Chief', title: 'Chief' },
    { agentDir: 'civic-office-baylight-authority', officeId: 'STAFF-BAYLIGHT', holder: 'Synthetic Baylight', title: 'Baylight Director' },
  ],
  projects: [{ agentDir: 'civic-project-oari', holder: 'Synthetic OARI', title: 'OARI Director', initiative: 'INIT-002' }],
};
const slice4 = require('./buildCivicOfficeSlice');

test('the roster is the mayor, council and program directors — never staff or the chief', () => {
  const dirs = directiveRoster(T4_OFFICEMAP).map(s => s.agentDir);
  assert.deepStrictEqual(dirs, ['civic-office-mayor', 'civic-office-council-d2', 'civic-office-council-d6', 'civic-project-oari', 'civic-office-baylight-authority']);
});

test('blank and failed tracker rows carry no clock; a dated step is past due, due next or scheduled — and Mara\'s board line carries none of it', () => {
  const rows = [
    { InitiativeID: 'INIT-008', Status: 'failed', NextActionCycle: '' },
    { InitiativeID: 'INIT-009', Status: 'failed', NextActionCycle: String(CYCLE + 1) },
    { InitiativeID: 'INIT-011', Status: 'announced', NextActionCycle: '' },
    { InitiativeID: 'INIT-001', Status: 'passed', NextActionCycle: String(CYCLE + 1) },
    { InitiativeID: 'INIT-014', Status: 'proposed', NextActionCycle: String(CYCLE) },
    { InitiativeID: 'INIT-005', Status: 'passed', NextActionCycle: String(CYCLE + 2) },
  ];
  const clocks = rows.map(r => slice4.trackerClock(r, CYCLE));
  assert.deepStrictEqual(clocks.map(c => c && c.state), [null, null, null, 'due-next', 'past-due', 'scheduled']);
  const seat = directiveRoster(T4_OFFICEMAP).find(s => s.agentDir === 'civic-office-council-d2');
  const lines = seatEvidence(seat, { slice: slice4, cycle: CYCLE, trackerRows: rows, hoodScores: [],
    boardFor: () => rows.map(r => ({ id: r.InitiativeID, status: r.Status })) });
  // pipeline.110 Task 11 (builder 2026-12-01 "Agree on Mara"): the next-step clock left her board line
  assert.strictEqual(lines.length, rows.length);
  assert.strictEqual(lines.find(l => l.includes('INIT-014')), '- board INIT-014  [—, proposed]');
  for (const l of lines) assert.doesNotMatch(l, /PAST DUE|due C|scheduled C|next step/);
});

test('complaint counts are evidence lines, not a rule', () => {
  const seat = directiveRoster(T4_OFFICEMAP).find(s => s.agentDir === 'civic-office-council-d6');
  const lines = seatEvidence(seat, { slice: slice4, cycle: CYCLE, trackerRows: [], hoodScores: [],
    petitionPoolFor: () => ({ available: true, complaints: [1, 2, 3, 4, 5, 6, 7] }), boardFor: () => [] });
  assert.deepStrictEqual(lines, ['- citizen complaints on the record: 7']);
});

const BLOCK = (dir, name, extra) => '## ' + name + ' — Role\n\n- **Agent:** `.claude/agents/' + dir + '/`\n- **Address:** ask\n- **Why:** C' + CYCLE + ' statement\n- **Acceptance:** an answer\n' + (extra || '');
const ND = '## Not directing\n- Synthetic Mayor (Mayor): a quiet week.\n';
const ROSTER4 = new Set(directiveRoster(T4_OFFICEMAP).map(s => s.agentDir));

test('Silence consequence and Acceptance are optional; Agent, Address, Why are required', () => {
  // pipeline.110 Task 11 (builder 2026-12-01: Acceptance optional)
  const out = filterDirectiveBlocks(BLOCK('civic-office-council-d6', 'D6') + BLOCK('civic-project-oari', 'OARI', '- **Silence consequence:** the briefing slips\n') + BLOCK('civic-office-council-d2', 'D2').replace('- **Acceptance:** an answer\n', '') + BLOCK('civic-office-mayor', 'Mayor').replace('- **Address:** ask\n', '') + ND, ROSTER4);
  assert.deepStrictEqual(out.blocks.map(b => b.split('\n')[0]), ['## D6 — Role', '## OARI — Role', '## D2 — Role']);
  assert.strictEqual(out.rejected.length, 1);
  assert.match(out.rejected[0].why, /missing fields: \*\*Address:\*\*/);
  assert.ok(out.notDirecting.startsWith('## Not directing'));
});

test('an addressee off the roster or a second block for one office is rejected', () => {
  const out = filterDirectiveBlocks(BLOCK('civic-office-police-chief', 'Chief') + BLOCK('civic-office-council-d6', 'D6') + BLOCK('civic-office-council-d6', 'D6 again') + ND, ROSTER4);
  assert.strictEqual(out.blocks.length, 1);
  assert.deepStrictEqual(out.rejected.map(r => r.why), ['addressee unknown — not on the roster', 'malformed — a second block for the same office (one question id per office)']);
});

test('a zero-block week with a Not directing section is a valid result; one naming a seat id is not', () => {
  const ok = filterDirectiveBlocks('# header\n\n---\n' + ND, ROSTER4);
  assert.strictEqual(ok.blocks.length, 0);
  assert.ok(ok.notDirecting);
  const bad = filterDirectiveBlocks('# header\n\n---\n## Not directing\n- civic-office-mayor: quiet\n', ROSTER4);
  assert.strictEqual(bad.notDirecting, null);
  assert.match(bad.notDirectingProblem, /office id/);
});

// ────────────────────────────────────────────────────────────────────────────
// civic.42 — the chain keys off the fire; one lock serialises chain and tick.
{
  const { chainLockPath, chainLockHeld, shouldLaunchChain, CHAIN_LOCK_STALE_MS, CHAIN_LAUNCH_MAX } = civicRun;
  test('civic.42: a fired week with no prep record launches the chain', () => {
    assert.deepStrictEqual(shouldLaunchChain({ engineFiredAt: '2026-09-28T05:50:00Z' }, { applied: false, prepDone: false, lockHeld: false }), { launch: true });
  });
  test('civic.42: no launch before the fire, after prep, while a chain runs, or once applied', () => {
    assert.strictEqual(shouldLaunchChain({ engineFiredAt: null }, { prepDone: false }).launch, false);
    assert.strictEqual(shouldLaunchChain({ engineFiredAt: 'x' }, { prepDone: true }).launch, false);
    assert.strictEqual(shouldLaunchChain({ engineFiredAt: 'x' }, { lockHeld: true }).launch, false);
    assert.strictEqual(shouldLaunchChain({ engineFiredAt: 'x' }, { applied: true }).launch, false);
  });
  test('civic.42: launches cap per week — a chain failing before prep does not respend hourly', () => {
    const r = shouldLaunchChain({ engineFiredAt: 'x', chainLaunches: CHAIN_LAUNCH_MAX }, { prepDone: false });
    assert.strictEqual(r.launch, false);
    assert(/left for a hand run/.test(r.reason));
  });
  test('civic.42: a lock holds only while its pid lives and it is younger than the stale window', () => {
    const root = mkRoot();
    const now = Date.parse('2026-09-28T12:00:00Z');
    fs.writeFileSync(chainLockPath(CYCLE, root), JSON.stringify({ pid: 4242, startedAt: '2026-09-28T11:00:00Z', cycle: CYCLE }));
    assert(chainLockHeld(CYCLE, root, { now, pidAlive: () => true }), 'live pid, 1h old -> held');
    assert.strictEqual(chainLockHeld(CYCLE, root, { now, pidAlive: () => false }), null, 'dead pid -> free');
    assert.strictEqual(chainLockHeld(CYCLE, root, { now: now + CHAIN_LOCK_STALE_MS, pidAlive: () => true }), null, 'stale -> free');
    fs.unlinkSync(chainLockPath(CYCLE, root));
    assert.strictEqual(chainLockHeld(CYCLE, root, { now, pidAlive: () => true }), null, 'absent -> free');
    fs.rmSync(root, { recursive: true, force: true });
  });
}

// engine.238 — the Police Chief's patrol move.
{
  const { validateDatawakeMoves, patrolSweep, normalizePatrolStrategy } = civicRun;
  const chief = { officeId: 'CHIEF-POLICE', agentDir: 'civic-office-police-chief' };
  const seat = { officeId: 'COUNCIL-D3', agentDir: 'civic-office-council-d3', district: 'D3' };
  test('engine.238: the chief files a patrol move; the strategy is normalized', () => {
    const r = validateDatawakeMoves([{ type: 'patrol', strategy: 'Community presence', note: 'walk the corridor' }], { office: chief, cycle: CYCLE });
    assert.strictEqual(r.accepted.length, 1);
    assert.strictEqual(r.accepted[0].payload.strategy, 'community_presence');
  });
  test('engine.238: a council seat cannot set patrol; an unknown strategy is refused', () => {
    assert(/seat-cannot-set-patrol/.test(validateDatawakeMoves([{ type: 'patrol', strategy: 'balanced' }], { office: seat, cycle: CYCLE }).rejected[0].reason));
    assert(/patrol-unknown-strategy/.test(validateDatawakeMoves([{ type: 'patrol', strategy: 'martial_law' }], { office: chief, cycle: CYCLE }).rejected[0].reason));
    assert.strictEqual(normalizePatrolStrategy('suppress'), 'suppress_hotspots');
  });
  test('engine.238: the close stages the chief\'s latest patrol move of the week; earlier ones are superseded', () => {
    const root = mkRoot();
    const dir = path.join(root, 'output', 'cron-civic', 'moves');
    fs.mkdirSync(dir, { recursive: true });
    const mv = (d, strat) => ({ moveId: 'MV-' + CYCLE + '-civic-office-police-chief-' + d, cycle: CYCLE, date: d,
      agentDir: 'civic-office-police-chief', type: 'patrol', payload: { strategy: strat }, status: 'pending', at: d + 'T10:45:00Z' });
    fs.writeFileSync(path.join(dir, 'moves_c' + CYCLE + '.jsonl'),
      [mv('2026-09-29', 'suppress_hotspots'), mv('2026-10-01', 'community_presence')].map(x => JSON.stringify(x)).join('\n') + '\n');
    const out = patrolSweep(root, CYCLE);
    assert.strictEqual(out.staged, 'community_presence');
    const man = JSON.parse(fs.readFileSync(path.join(dir, 'fold_c' + CYCLE + '.json'), 'utf8'));
    assert.strictEqual(man.patrol.moveId, 'MV-' + CYCLE + '-civic-office-police-chief-2026-10-01');
    assert.deepStrictEqual(man.patrolSuperseded, ['MV-' + CYCLE + '-civic-office-police-chief-2026-09-29']);
    const again = patrolSweep(root, CYCLE);
    assert.strictEqual(again.staged, 'community_presence', 'idempotent re-run');
    fs.rmSync(root, { recursive: true, force: true });
  });
}

(async () => {
  for (const [name, fn] of asyncTests) {
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { failed++; console.error('  ✗ ' + name + '\n    ' + (e && e.stack || e)); }
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();

// ────────────────────────────────────────────────────────────────────────────
console.log('\nG-EC44 — the beat dump is the third fire witness');
// ────────────────────────────────────────────────────────────────────────────

test('a later rewrite of the audit does not move firedAt (C111 rebase at the C112 fire)', () => {
  const root = mkRoot();
  fireEngine(root, 7 * 24 * 60 * 60 * 1000);
  const before = civicRun.engineFireInfo(CYCLE, root).firedAt;
  const later = new Date();
  fs.utimesSync(path.join(root, 'output/engine_audit_c' + CYCLE + '.json'), later, later);
  const after = civicRun.engineFireInfo(CYCLE, root);
  assert.strictEqual(after.fired, true);
  assert.strictEqual(after.firedAt, before, 'the rebase rewrite is not a fire');
});

test('a stale beat dump holds the fire; a current one releases it (C110 / C113 shape)', () => {
  const root = mkRoot();
  fireEngine(root);
  writeJson(root, 'output/beats/meta.json', { cycle: CYCLE - 1 });
  assert.strictEqual(civicRun.engineFireInfo(CYCLE, root).fired, false, 'summary + audit with last week\'s dump is not a fire');
  writeJson(root, 'output/beats/meta.json', { cycle: CYCLE });
  assert.strictEqual(civicRun.engineFireInfo(CYCLE, root).fired, true, 'the current dump releases it');
});
