/**
 * detectCascadeFailures.test.js — initiative active with affected neighborhoods
 * showing no signal: no events this cycle AND Sentiment / RetailVitality flat or
 * down against the prior audit's snapshot (1.1.0, governance.64, builder 2026-11-30).
 *
 * Run: node scripts/engine-auditor/detectCascadeFailures.test.js
 * Exits 0 on pass, 1 on failure.
 */

const detector = require('./detectCascadeFailures');

let passed = 0;
let failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

// The prior audit's snapshot, as engineAuditor hands it over (ctx.prior = [{ cycle, snapshots }]).
const priorOf = (cycle, rows) => [{ cycle, snapshots: { Neighborhood_Map: rows } }];
const init = (o) => Object.assign({ InitiativeID: 'INIT-X', Name: 'Test Init', Status: 'active', ImplementationPhase: 'implementation' }, o);

console.log('Test 1: active initiative, every affected hood flat vs the prior week, no events → high');
{
  const hoods = [{ Neighborhood: 'Temescal', Sentiment: 0.20, RetailVitality: 0.4 }, { Neighborhood: 'Fruitvale', Sentiment: 0.30, RetailVitality: 0.5 }];
  const found = detector.detect({ cycle: 93, prior: priorOf(92, hoods),
    snapshot: { Initiative_Tracker: [init({ AffectedNeighborhoods: 'Temescal, Fruitvale' })], Neighborhood_Map: hoods, WorldEvents_V3_Ledger: [] } });
  assert('cascade-failure emitted', found.length === 1);
  assert('severity = high (all neighborhoods silent)', found[0] && found[0].severity === 'high', found[0] && found[0].severity);
  assert('silentNeighborhoods includes both', found[0] && found[0].evidence.fields.silentNeighborhoods.length === 2);
}

console.log('\nTest 2: half the hoods flat or down, half rising → medium');
{
  const before = [{ Neighborhood: 'A', Sentiment: 0.20 }, { Neighborhood: 'B', Sentiment: 0.30 }, { Neighborhood: 'C', Sentiment: 0.10 }, { Neighborhood: 'D', Sentiment: 0.10 }];
  const now = [{ Neighborhood: 'A', Sentiment: 0.20 }, { Neighborhood: 'B', Sentiment: 0.25 }, { Neighborhood: 'C', Sentiment: 0.15 }, { Neighborhood: 'D', Sentiment: 0.12 }];
  const found = detector.detect({ cycle: 93, prior: priorOf(92, before),
    snapshot: { Initiative_Tracker: [init({ InitiativeID: 'INIT-Y', Status: 'launched', ImplementationPhase: '', AffectedNeighborhoods: 'A, B, C, D' })], Neighborhood_Map: now, WorldEvents_V3_Ledger: [] } });
  assert('emitted (silent >= half)', found.length === 1);
  assert('severity = medium (not all silent)', found[0] && found[0].severity === 'medium');
  assert('the flat and the falling hood are the silent ones', found[0] && found[0].evidence.fields.silentNeighborhoods.join() === 'A,B');
}

console.log('\nTest 3: most hoods rising → no pattern');
{
  const before = [{ Neighborhood: 'A', Sentiment: 0.10 }, { Neighborhood: 'B', Sentiment: 0.10 }, { Neighborhood: 'C', Sentiment: 0.20 }];
  const now = [{ Neighborhood: 'A', Sentiment: 0.15 }, { Neighborhood: 'B', Sentiment: 0.11 }, { Neighborhood: 'C', Sentiment: 0.20 }];
  const found = detector.detect({ cycle: 93, prior: priorOf(92, before),
    snapshot: { Initiative_Tracker: [init({ InitiativeID: 'INIT-Z', ImplementationPhase: 'rollout', AffectedNeighborhoods: 'A, B, C' })], Neighborhood_Map: now, WorldEvents_V3_Ledger: [] } });
  assert('no cascade-failure (only 1/3 silent)', found.length === 0);
}

console.log('\nTest 4: events in a hood count as signal');
{
  const hoods = [{ Neighborhood: 'Downtown', Sentiment: 0.20 }];
  const found = detector.detect({ cycle: 93, prior: priorOf(92, hoods),
    snapshot: { Initiative_Tracker: [init({ InitiativeID: 'INIT-W', ImplementationPhase: '', AffectedNeighborhoods: 'Downtown' })], Neighborhood_Map: hoods,
      WorldEvents_V3_Ledger: [{ Cycle: 93, Neighborhood: 'Downtown' }, { Cycle: 93, Neighborhood: 'Downtown' }] } });
  assert('events present → not silent → no pattern', found.length === 0);
}

console.log('\nTest 5: passive initiative (Status=passed only) — not flagged');
{
  const hoods = [{ Neighborhood: 'A', Sentiment: 0.20 }, { Neighborhood: 'B', Sentiment: 0.30 }];
  const found = detector.detect({ cycle: 93, prior: priorOf(92, hoods),
    snapshot: { Initiative_Tracker: [init({ InitiativeID: 'INIT-P', Status: 'passed', ImplementationPhase: 'voting', AffectedNeighborhoods: 'A, B' })], Neighborhood_Map: hoods, WorldEvents_V3_Ledger: [] } });
  assert('passive initiative skipped', found.length === 0);
}

console.log('\nTest 6: empty AffectedNeighborhoods → skipped');
{
  const found = detector.detect({ cycle: 93, prior: priorOf(92, [{ Neighborhood: 'A', Sentiment: 0.2 }]),
    snapshot: { Initiative_Tracker: [init({ InitiativeID: 'INIT-EMPTY', AffectedNeighborhoods: '' })], Neighborhood_Map: [], WorldEvents_V3_Ledger: [] } });
  assert('no AffectedNeighborhoods → skipped', found.length === 0);
}

console.log('\nTest 7 (1.1.0): no prior snapshot → the check skips, never an absolute bar');
{
  const hoods = [{ Neighborhood: 'A', Sentiment: 0.05 }, { Neighborhood: 'B', Sentiment: 0.05 }];
  const ctx = { cycle: 93, snapshot: { Initiative_Tracker: [init({ AffectedNeighborhoods: 'A, B' })], Neighborhood_Map: hoods, WorldEvents_V3_Ledger: [] } };
  assert('no prior → nothing', detector.detect(ctx).length === 0);
  assert('empty prior snapshot → nothing', detector.detect(Object.assign({ prior: priorOf(92, []) }, ctx)).length === 0);
}

console.log('\nTest 8 (1.1.0): the definition trap — low sentiment that ROSE is a signal');
{
  // C118 live: every hood below 0.55 (max 0.42); 1.0.0 read any quiet hood as silent
  const found = detector.detect({ cycle: 93, prior: priorOf(92, [{ Neighborhood: 'A', Sentiment: 0.08 }, { Neighborhood: 'B', Sentiment: 0.09 }]),
    snapshot: { Initiative_Tracker: [init({ AffectedNeighborhoods: 'A, B' })], Neighborhood_Map: [{ Neighborhood: 'A', Sentiment: 0.11 }, { Neighborhood: 'B', Sentiment: 0.12 }], WorldEvents_V3_Ledger: [] } });
  assert('both hoods rose from a low base → no pattern', found.length === 0);
}

console.log('\nTest 9 (1.1.0): RetailVitality rising alone is a signal');
{
  const found = detector.detect({ cycle: 93, prior: priorOf(92, [{ Neighborhood: 'A', Sentiment: 0.2, RetailVitality: 0.40 }]),
    snapshot: { Initiative_Tracker: [init({ AffectedNeighborhoods: 'A' })], Neighborhood_Map: [{ Neighborhood: 'A', Sentiment: 0.2, RetailVitality: 0.45 }], WorldEvents_V3_Ledger: [] } });
  assert('retail up → not silent', found.length === 0);
}

console.log('\nTest 10 (agy 12-06 B1): a hood with no prior reading is unknown, not silent');
{
  const found = detector.detect({ cycle: 93, prior: priorOf(92, [{ Neighborhood: 'A', Sentiment: 0.2 }]),
    snapshot: { Initiative_Tracker: [init({ AffectedNeighborhoods: 'A, Baylight District' })],
      Neighborhood_Map: [{ Neighborhood: 'A', Sentiment: 0.2 }, { Neighborhood: 'Baylight District', Sentiment: 0.1 }], WorldEvents_V3_Ledger: [] } });
  assert('only the flat hood with a baseline is silent', found.length === 1 && found[0].evidence.fields.silentNeighborhoods.join() === 'A',
    JSON.stringify(found.map(f => f.evidence.fields.silentNeighborhoods)));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
process.exit(0);
