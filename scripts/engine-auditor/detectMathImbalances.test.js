/**
 * detectMathImbalances.test.js — coverage for v1.1.0 delta-from-prior decay
 * detection + coverage-gap retype.
 *
 * Run: node scripts/engine-auditor/detectMathImbalances.test.js
 * Exits 0 on pass, 1 on failure.
 */

const detector = require('./detectMathImbalances');

let passed = 0;
let failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

function makeAudit(cycle, snap) {
  return { cycle, snapshots: snap };
}

console.log('Test 1: small delta C92→C93 — no pattern (the v1.0.0 false-positive case)');
{
  // Mimics the actual C92→C93 data: Sentiment ±0.01-0.02, CrimeIndex +1.
  // v1.0.0 absolute thresholds (Sentiment<0.4, CrimeIndex>0.6) flagged every
  // neighborhood. v1.1.0 delta thresholds should produce no patterns.
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'Downtown', Sentiment: 0.02, RetailVitality: 5, CrimeIndex: 5 },
        { Neighborhood: 'Temescal', Sentiment: -0.01, RetailVitality: 8, CrimeIndex: 3 },
      ],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [makeAudit(92, {
      Neighborhood_Map: [
        { Neighborhood: 'Downtown', Sentiment: 0, RetailVitality: 6.56, CrimeIndex: 4 },
        { Neighborhood: 'Temescal', Sentiment: 0, RetailVitality: 8.64, CrimeIndex: 2 },
      ],
    })],
  };
  const found = detector.detect(ctx);
  const decayPatterns = found.filter(p => p.type === 'math-imbalance' && p.evidence.fields.decaySignals);
  assert('no decay patterns from typical C92→C93 noise', decayPatterns.length === 0, `got ${decayPatterns.length}`);
}

console.log('\nTest 2: real decay (Sentiment drops, Crime jumps) → pattern flagged');
{
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: -0.10, RetailVitality: 2.0, CrimeIndex: 8 },
      ],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [makeAudit(92, {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: 0.05, RetailVitality: 4.5, CrimeIndex: 4 },
      ],
    })],
  };
  // dSent = -0.15 (≤ -0.02), dRetail = -2.5 (≤ -0.5), dCrime = +4 (≥ 2). 3 signals.
  const found = detector.detect(ctx);
  const decayPatterns = found.filter(p => p.type === 'math-imbalance' && p.evidence.fields.decaySignals);
  assert('decay pattern emitted', decayPatterns.length === 1);
  assert('severity high (3 signals, no matching initiative)',
    decayPatterns[0] && decayPatterns[0].severity === 'high',
    decayPatterns[0] && decayPatterns[0].severity);
}

console.log('\nTest 3: decay + matching active initiative → severity low');
{
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: -0.10, RetailVitality: 2.0, CrimeIndex: 8 },
      ],
      Initiative_Tracker: [
        { InitiativeID: 'INIT-001', Name: 'Stab Fund', Status: 'passed', ImplementationPhase: 'disbursement-active', AffectedNeighborhoods: 'West Oakland' },
      ],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [makeAudit(92, {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: 0.05, RetailVitality: 4.5, CrimeIndex: 4 },
      ],
    })],
  };
  const found = detector.detect(ctx);
  const decayPatterns = found.filter(p => p.type === 'math-imbalance' && p.evidence.fields.decaySignals);
  assert('decay pattern emitted', decayPatterns.length === 1);
  assert('severity low (mitigator present despite decay)',
    decayPatterns[0] && decayPatterns[0].severity === 'low',
    decayPatterns[0] && decayPatterns[0].severity);
  assert('matchingActiveInitiatives includes INIT-001',
    decayPatterns[0] && decayPatterns[0].evidence.fields.matchingActiveInitiatives.includes('INIT-001'));
}

console.log('\nTest 4: only 1 decay signal → no pattern (requires 2+)');
{
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'Downtown', Sentiment: -0.10, RetailVitality: 6.5, CrimeIndex: 4 },
      ],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [makeAudit(92, {
      Neighborhood_Map: [
        { Neighborhood: 'Downtown', Sentiment: 0.02, RetailVitality: 6.56, CrimeIndex: 4 },
      ],
    })],
  };
  const found = detector.detect(ctx);
  const decayPatterns = found.filter(p => p.type === 'math-imbalance' && p.evidence.fields.decaySignals);
  assert('only Sentiment decayed; no pattern', decayPatterns.length === 0);
}

console.log('\nTest 5: no prior audit → decay subcheck skipped');
{
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'Downtown', Sentiment: -0.5, RetailVitality: 0, CrimeIndex: 10 },
      ],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [],
  };
  const found = detector.detect(ctx);
  const decayPatterns = found.filter(p => p.type === 'math-imbalance' && p.evidence.fields.decaySignals);
  assert('no prior = no decay subcheck (1.0.0 absolute-threshold path retired)', decayPatterns.length === 0);
}

console.log('\nTest 5b: governance.63 — an event domain is asked for under the word the coverage ledger files it by');
{
  const base = (events, cov) => ({ cycle: 118, prior: [], snapshot: { Neighborhood_Map: [], Initiative_Tracker: [],
    WorldEvents_V3_Ledger: events, Edition_Coverage_Ratings: cov } });
  const n = (domain, k) => Array.from({ length: k }, () => ({ Cycle: '118', Domain: domain }));
  const gaps = (ctx) => detector.detect(ctx).filter(p => p.type === 'coverage-gap');
  // faith is its own coverage row (builder 2026-11-29: "Faith now"); a COMMUNITY row no longer answers for it
  assert('faith with a FAITH row last cycle → no gap', gaps(base(n('faith', 5), [{ Cycle: '117', Domain: 'FAITH' }])).length === 0);
  const g = gaps(base(n('faith', 5), [{ Cycle: '117', Domain: 'COMMUNITY' }]));
  assert('faith with only a COMMUNITY row → gap, asked as faith', g.length === 1 && g[0].evidence.fields.domain === 'faith' && g[0].evidence.fields.coverageDomain === 'faith');
  assert('celebrity events answered by a CULTURE row', gaps(base(n('celebrity', 8), [{ Cycle: '117', Domain: 'CULTURE' }])).length === 0);
  assert('celebrity with no CULTURE row → gap as culture', gaps(base(n('celebrity', 8), [])).some(p => p.evidence.fields.coverageDomain === 'culture'));
  assert('a domain the ledger has no word for (traffic) → nothing', gaps(base(n('traffic', 8), [])).length === 0);
  assert('a domain the ledger has a column for (health) → gap under its own word', gaps(base(n('health', 6), [])).some(p => p.evidence.fields.coverageDomain === 'health'));
  assert('business events answered by an ECONOMIC row', gaps(base(n('business', 6), [{ Cycle: '117', Domain: 'ECONOMIC' }])).length === 0);
  assert('business with no ECONOMIC row → gap as economic', gaps(base(n('business', 6), [])).some(p => p.evidence.fields.coverageDomain === 'economic'));
  { const ctx = base(n('traffic', 8), []); detector.detect(ctx);
    assert('an unmeasured domain is said in detectorNotes', (ctx.detectorNotes || []).some(x => /traffic/.test(x.note))); }
  assert('health covered → no gap', gaps(base(n('health', 6), [{ Cycle: '117', Domain: 'HEALTH' }])).length === 0);
}

console.log('\nTest 6: production-without-consumption → type=coverage-gap (NOT math-imbalance)');
{
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: Array.from({ length: 6 }, () => ({ Cycle: '93', Domain: 'faith' })),
      Edition_Coverage_Ratings: [
        { Cycle: '92', Domain: 'CIVIC' },
        { Cycle: '92', Domain: 'SPORTS' },
      ],
    },
    prior: [],
  };
  const found = detector.detect(ctx);
  const coverageGap = found.find(p => p.type === 'coverage-gap');
  assert('coverage-gap pattern emitted (not math-imbalance)', !!coverageGap);
  assert('subCheck = production-without-consumption',
    coverageGap && coverageGap.evidence.fields.subCheck === 'production-without-consumption');
  assert('domain = faith', coverageGap && coverageGap.evidence.fields.domain === 'faith');
  // Confirm it's NOT showing up as math-imbalance
  const mathPatterns = found.filter(p => p.type === 'math-imbalance' && p.evidence.fields.subCheck === 'production-without-consumption');
  assert('no math-imbalance pattern with production-without-consumption subcheck', mathPatterns.length === 0);
}

console.log('\nTest 7: growth-without-pressure subcheck still emits as math-imbalance');
{
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'Rockridge', Sentiment: 0.6, RetailVitality: 0.7, CrimeIndex: 0.2 },
        { Neighborhood: 'Piedmont', Sentiment: 0.7, RetailVitality: 0.8, CrimeIndex: 0.1 },
      ],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [],
  };
  const found = detector.detect(ctx);
  const growth = found.find(p => p.type === 'math-imbalance' && p.evidence.fields.subCheck === 'growth-without-pressure');
  assert('growth-without-pressure flagged as math-imbalance (engine signal, not editorial)', !!growth);
}

console.log('\nTest 8: G-EC22/G-EC23 — mitigatorState semantic field on decay patterns');
{
  // Three buckets:
  //   (a) 3 signals + no matching init → severity high, mitigatorState 'no-mitigator-needs-new-initiative'
  //   (b) 2 signals + no matching init → severity medium, mitigatorState 'no-mitigator-minor'
  //   (c) 2+ signals + matching init   → severity low, mitigatorState 'mitigator-firing'
  // C94 Chinatown/Glenview were bucket (b) — minor unmitigated decay, signal
  // for ED portfolio but not yet "needs new initiative" magnitude.
  const ctx = {
    cycle: 93,
    snapshot: {
      Neighborhood_Map: [
        // 3-signal decay (severe)
        { Neighborhood: 'West Oakland', Sentiment: -0.10, RetailVitality: 2.0, CrimeIndex: 8, HousingPressure: 0.1 },
        // 2-signal minor decay
        { Neighborhood: 'Chinatown', Sentiment: 0.0, RetailVitality: 5.93, CrimeIndex: 3, HousingPressure: 0 },
        // 2+ signal decay WITH mitigator
        { Neighborhood: 'Temescal', Sentiment: -0.10, RetailVitality: 2.0, CrimeIndex: 5, HousingPressure: 0 },
      ],
      Initiative_Tracker: [
        { InitiativeID: 'INIT-H', Status: 'passed', ImplementationPhase: 'disbursement-active', AffectedNeighborhoods: 'Temescal' },
      ],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [makeAudit(92, {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: 0.05, RetailVitality: 4.5, CrimeIndex: 4, HousingPressure: 0 },
        { Neighborhood: 'Chinatown',    Sentiment: 0.02, RetailVitality: 6.56, CrimeIndex: 3, HousingPressure: 0 },
        { Neighborhood: 'Temescal',     Sentiment: 0.05, RetailVitality: 4.5, CrimeIndex: 4, HousingPressure: 0 },
      ],
    })],
  };
  const found = detector.detect(ctx);
  const wo = found.find(p => p.evidence.fields.Neighborhood === 'West Oakland');
  const ct = found.find(p => p.evidence.fields.Neighborhood === 'Chinatown');
  const tm = found.find(p => p.evidence.fields.Neighborhood === 'Temescal');

  assert('West Oakland (3-signal no-mitigator) emitted', !!wo);
  assert('West Oakland mitigatorState = needs-new-initiative',
    wo && wo.evidence.fields.mitigatorState === 'no-mitigator-needs-new-initiative',
    wo && wo.evidence.fields.mitigatorState);

  assert('Chinatown (2-signal no-mitigator) emitted', !!ct);
  assert('Chinatown mitigatorState = no-mitigator-minor',
    ct && ct.evidence.fields.mitigatorState === 'no-mitigator-minor',
    ct && ct.evidence.fields.mitigatorState);

  assert('Temescal (2-signal mitigator-active) emitted', !!tm);
  assert('Temescal mitigatorState = mitigator-firing',
    tm && tm.evidence.fields.mitigatorState === 'mitigator-firing',
    tm && tm.evidence.fields.mitigatorState);
}

console.log('\nTest 9: a pressure rise on a growing block is not a decay signal');
{
  const ctx = {
    cycle: 119,
    snapshot: {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: 0.2, RetailVitality: 2.0, CrimeIndex: 2, HousingPressure: 8.5, NeighborhoodTrajectory: 'growth' },
        { Neighborhood: 'Downtown', Sentiment: 0.2, RetailVitality: 2.0, CrimeIndex: 2, HousingPressure: 10, Trajectory: 'growth' },
        { Neighborhood: 'Fruitvale', Sentiment: 0.5, RetailVitality: 5, CrimeIndex: 2, HousingPressure: 10, NeighborhoodTrajectory: 'growth' },
        { Neighborhood: 'Temescal', Sentiment: 0.2, RetailVitality: 5, CrimeIndex: 2, HousingPressure: 3 },
        { Neighborhood: 'Baylight District', Sentiment: 0.2, RetailVitality: 5, CrimeIndex: 2, HousingPressure: 1, NeighborhoodTrajectory: 'decay' },
      ],
      Initiative_Tracker: [],
      WorldEvents_V3_Ledger: [],
      Edition_Coverage_Ratings: [],
    },
    prior: [makeAudit(118, {
      Neighborhood_Map: [
        { Neighborhood: 'West Oakland', Sentiment: 0.4, RetailVitality: 4.5, CrimeIndex: 2, HousingPressure: 8.0 },
        { Neighborhood: 'Downtown', Sentiment: 0.4, RetailVitality: 4.5, CrimeIndex: 2, HousingPressure: 9.0 },
        { Neighborhood: 'Fruitvale', Sentiment: 0.5, RetailVitality: 5, CrimeIndex: 2, HousingPressure: 9.0 },
        { Neighborhood: 'Temescal', Sentiment: 0.4, RetailVitality: 5, CrimeIndex: 2, HousingPressure: 2.5 },
        { Neighborhood: 'Baylight District', Sentiment: 0.4, RetailVitality: 5, CrimeIndex: 2, HousingPressure: 0.5 },
      ],
    })],
  };
  const found = detector.detect(ctx);
  const byHood = (name) => found.find(p => p.evidence && p.evidence.fields && p.evidence.fields.Neighborhood === name);
  const signals = (p) => (p && p.evidence.fields.decaySignals) || [];
  const wo = byHood('West Oakland');
  const dt = byHood('Downtown');
  assert('West Oakland still emits on the other worsening metrics', !!wo);
  assert('West Oakland growth does not push HousingPressure into decay',
    wo && !signals(wo).some(s => s.startsWith('HousingPressure')), signals(wo).join(' | '));
  assert('Downtown (Trajectory growth) does not push HousingPressure into decay',
    dt && !signals(dt).some(s => s.startsWith('HousingPressure')), signals(dt).join(' | '));
  assert('Fruitvale pressure-only growth emits no decay pattern', !byHood('Fruitvale'));
  const tm = byHood('Temescal');
  const bl = byHood('Baylight District');
  assert('no trajectory still counts a pressure rise',
    tm && signals(tm).some(s => s.startsWith('HousingPressure')), signals(tm).join(' | '));
  assert('a decay trajectory still counts a pressure rise',
    bl && signals(bl).some(s => s.startsWith('HousingPressure')), signals(bl).join(' | '));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
process.exit(0);
