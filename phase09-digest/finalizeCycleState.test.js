/**
 * finalizeCycleState.test.js — Node round-trip test for engine.45 T2
 * (ripple serialization across cycle boundaries).
 *
 * Drives the REAL engine code end-to-end across a simulated cycle boundary:
 *   finalizeCycleState_ (serialize, cycle N)
 *     → JSON round trip (stands in for PropertiesService)
 *     → restoreCarriedRipples_ (cycle N+1, Phase 1)
 *     → processActiveRipples_ / applyActiveInitiativeRipples_ (decay code,
 *       unreachable before T2 because the arrays died with ctx every cycle).
 *
 * Run: node phase09-digest/finalizeCycleState.test.js
 * Harness style: rippleLedger.test.js. claspignored (**\/*.test.js).
 */

global.Logger = { log: function () {} };

// Capture carryover ledger rows emitted by applyActiveInitiativeRipples_.
var ledgerRows = [];
global.recordRipple_ = function (ctx, e) { ledgerRows.push(e); return true; };

var fcs = require('./finalizeCycleState.js');
var lpe = require('../phase01-config/loadPreviousEvening.js');
var ere = require('../phase06-analysis/economicRippleEngine.js');
var cie = require('../phase05-citizens/civicInitiativeEngine.js');

var failures = 0;
function assert(name, cond) {
  if (cond) { console.log('  PASS ' + name); }
  else { console.error('  FAIL ' + name); failures++; }
}
function approx(a, b) { return Math.abs(a - b) < 0.02; }

// ── Fixtures: cycle 105 state (mirrors the sandbox C105 seed) ──────────────

function econRipple(overrides) {
  var r = {
    id: 'PLAYOFF_SPENDING_105',
    type: 'PLAYOFF_SPENDING',
    impact: 8,
    sectors: ['entertainment', 'food', 'retail'],
    neighborhoods: ['Jack London', 'Downtown'],
    primaryNeighborhood: 'Jack London',
    startCycle: 105,
    endCycle: 108,
    currentStrength: 8,
    source: 'Playoff berth clinched',
    holiday: 'none',
    _ledgered: true
  };
  for (var k in overrides) r[k] = overrides[k];
  return r;
}

function initRipple(overrides) {
  var r = {
    initiativeName: 'Lakeshore Safety Corridor',
    rippleType: 'safety',
    direction: 'positive',
    strength: 1.2,
    effects: { sentiment_modifier: 0.06, community_modifier: 0.4 },
    affectedNeighborhoods: ['Lake Merritt', 'Grand Lake'],
    startCycle: 105,
    duration: 8,
    endCycle: 113,
    status: 'active'
  };
  for (var k in overrides) r[k] = overrides[k];
  return r;
}

// ── 1. compactEconomicRipples_: filter, cap, strip ──────────────────────────
(function () {
  console.log('1. compactEconomicRipples_');
  var ripples = [
    econRipple(),
    econRipple({ id: 'EXPIRED_100', startCycle: 100, endCycle: 104, currentStrength: 2 }),
    null,
    econRipple({ id: 'NO_END' , endCycle: undefined })
  ];
  var out = fcs.compactEconomicRipples_(ripples, 105);
  assert('keeps only active', out.length === 1 && out[0].id === 'PLAYOFF_SPENDING_105');
  assert('strips _ledgered flag', !('_ledgered' in out[0]));
  assert('strips calendar cruft', !('holiday' in out[0]));
  assert('keeps consumer fields',
    out[0].impact === 8 && out[0].currentStrength === 8 &&
    out[0].primaryNeighborhood === 'Jack London' &&
    out[0].neighborhoods.length === 2 && out[0].startCycle === 105 &&
    out[0].endCycle === 108 && out[0].sectors.length === 3);

  var many = [];
  for (var i = 0; i < 20; i++) {
    many.push(econRipple({ id: 'R' + i, currentStrength: i, endCycle: 120 }));
  }
  var capped = fcs.compactEconomicRipples_(many, 105);
  assert('caps at ' + fcs.SNAPSHOT_ECON_RIPPLE_CAP, capped.length === fcs.SNAPSHOT_ECON_RIPPLE_CAP);
  assert('keeps strongest when capping', capped[0].id === 'R19' && capped[capped.length - 1].id === 'R8');
})();

// ── 2. compactInitiativeRipples_: filter + field set ────────────────────────
(function () {
  console.log('2. compactInitiativeRipples_');
  var out = fcs.compactInitiativeRipples_([
    initRipple(),
    initRipple({ initiativeName: 'Done', status: 'expired' }),
    initRipple({ initiativeName: 'Over', endCycle: 105 }),
    null
  ], 105);
  assert('keeps only active', out.length === 1 && out[0].initiativeName === 'Lakeshore Safety Corridor');
  assert('keeps decay fields', out[0].startCycle === 105 && out[0].duration === 8 &&
    out[0].endCycle === 113 && out[0].effects.sentiment_modifier === 0.06);
  assert('keeps carryover magnitude fields', out[0].strength === 1.2 && out[0].direction === 'positive');
})();

// ── 3+4. Full round trip: serialize C105 → restore → decay at C106 ─────────
(function () {
  console.log('3. finalizeCycleState_ snapshot fields (cycle 105)');
  var ctx = {
    now: 'test-now',
    summary: {
      cycleId: 105,
      economicRipples: [econRipple()],
      initiativeRipples: [initRipple()],
      migrationDrift: 22,
      migrationDriftFactors: ['strong economy attracting residents', 'x', 'y', 'z', 'w', 'dropped-sixth'],
      cityDynamics: { sentiment: 0.3 },
      economicMood: 61.5
    }
  };
  fcs.finalizeCycleState_(ctx);
  var snap = ctx.summary.previousCycleState;
  assert('snapshot has economicRipples', Array.isArray(snap.economicRipples) && snap.economicRipples.length === 1);
  assert('snapshot has initiativeRipples', Array.isArray(snap.initiativeRipples) && snap.initiativeRipples.length === 1);
  assert('snapshot has migrationDrift', snap.migrationDrift === 22);
  assert('migrationDriftFactors capped at 5', snap.migrationDriftFactors.length === 5);

  var json = JSON.stringify(snap);
  assert('payload well under 9KB PropertiesService limit', json.length < 9000);

  console.log('4. restore + real decay code at cycle 106');
  // Fresh next-cycle summary (cold start) — the PropertiesService stand-in.
  var S2 = { cycleId: 106, previousCycleState: JSON.parse(json) };
  lpe.restoreCarriedRipples_(S2);
  assert('economicRipples seeded', Array.isArray(S2.economicRipples) && S2.economicRipples.length === 1);
  assert('initiativeRipples seeded', Array.isArray(S2.initiativeRipples) && S2.initiativeRipples.length === 1);

  // Real economic decay: elapsed 1 of 3 → strength 8 * (1 - 1/3) = 5.33
  ere.processActiveRipples_({ summary: S2 }, 106);
  assert('PLAYOFF_SPENDING alive at C106', S2.economicRipples.length === 1);
  assert('decayed-but-alive strength ≈ 5.33', approx(S2.economicRipples[0].currentStrength, 5.33));

  // Real initiative decay + carryover ledger row:
  // decayFactor = 1 - (1/8)*0.8 = 0.9 → remaining = 1.2 * 0.9 = 1.08
  ledgerRows.length = 0;
  cie.applyActiveInitiativeRipples_({ summary: S2 });
  assert('initiative ripple still active', S2.initiativeRipples.length === 1 && S2.activeRippleCount === 1);
  assert('sentiment nudged by carried ripple', (S2.cityDynamics.sentiment || 0) > 0);
  assert('carryover ledger row emitted', ledgerRows.length === 1 && ledgerRows[0].effectType === 'carryover');
  assert('carryover row remainingStrength ≈ 1.08', approx(ledgerRows[0].remainingStrength, 1.08));
  assert('carryover row joins to birth row by CauseId', ledgerRows[0].causeId === 'Lakeshore Safety Corridor');

  // Same-execution rerun must not double-ledger (cycle-valued guard).
  cie.applyActiveInitiativeRipples_({ summary: S2 });
  assert('rerun does not duplicate carryover row', ledgerRows.length === 1);

  // ── Serialize again at 106 and decay at 107: multi-hop carry ──
  var ctx2 = { now: 'test-now', summary: S2 };
  fcs.finalizeCycleState_(ctx2);
  var S3 = { cycleId: 107, previousCycleState: JSON.parse(JSON.stringify(S2.previousCycleState)) };
  lpe.restoreCarriedRipples_(S3);
  assert('carryover guard stripped on reserialize', !('_carryLedgered' in S3.initiativeRipples[0]));
  ere.processActiveRipples_({ summary: S3 }, 107);
  assert('C107: strength ≈ 2.67 (2 of 3 elapsed)', approx(S3.economicRipples[0].currentStrength, 2.67));

  // ── Expiry: at 108 (endCycle) the economic ripple must die ──
  var S4 = { cycleId: 108, economicRipples: JSON.parse(JSON.stringify(S3.economicRipples)) };
  ere.processActiveRipples_({ summary: S4 }, 108);
  assert('C108: PLAYOFF_SPENDING expired at endCycle', S4.economicRipples.length === 0);
})();

// ── 6. compactCrimeSpikes_ (engine.45 T3b): filter + cap ────────────────────
(function () {
  console.log('6. compactCrimeSpikes_ (T3b crime carry)');
  var shifts = [
    { neighborhood: 'West Oakland', metric: 'propertyCrime', direction: 'increase', magnitude: 7, newValue: 62 },
    { neighborhood: 'West Oakland', metric: 'violentCrime', direction: 'increase', magnitude: 5, newValue: 55 },
    { neighborhood: 'Rockridge', metric: 'propertyCrime', direction: 'decrease', magnitude: 9, newValue: 30 },
    { neighborhood: 'Downtown', metric: 'responseTime', direction: 'slower', magnitude: 2, newValue: 11 },
    null
  ];
  var out = fcs.compactCrimeSpikes_({ shifts: shifts });
  assert('keeps only crime increases', out.length === 2);
  assert('sorted by magnitude', out[0].magnitude === 7 && out[1].magnitude === 5);
  assert('excludes decreases + responseTime',
    !out.some(function (s) { return s.neighborhood === 'Rockridge' || s.metric === 'responseTime'; }));
  assert('empty on missing crimeMetrics', fcs.compactCrimeSpikes_(null).length === 0);

  var many = { shifts: [] };
  for (var i = 0; i < 20; i++) {
    many.shifts.push({ neighborhood: 'H' + i, metric: 'propertyCrime', direction: 'increase', magnitude: i, newValue: 50 + i });
  }
  var capped = fcs.compactCrimeSpikes_(many);
  assert('caps at 12 keeping strongest', capped.length === 12 && capped[0].magnitude === 19);

  // Snapshot carries the compacted spikes (same channel as migrationDrift).
  var ctx = { now: 'test-now', summary: { cycleId: 106, crimeMetrics: { shifts: shifts } } };
  fcs.finalizeCycleState_(ctx);
  var snap = JSON.parse(JSON.stringify(ctx.summary.previousCycleState));
  assert('snapshot.crimeSpikes round-trips', Array.isArray(snap.crimeSpikes) && snap.crimeSpikes.length === 2 &&
    snap.crimeSpikes[0].neighborhood === 'West Oakland');
})();

// ── 5. Restore must not clobber live in-memory state (back-to-back runs) ───
(function () {
  console.log('5. restore no-clobber guard');
  var S = {
    cycleId: 106,
    economicRipples: [econRipple({ id: 'LIVE_RIPPLE' })],
    previousCycleState: { cycle: 105, economicRipples: [econRipple({ id: 'STALE_RIPPLE' })], initiativeRipples: [] }
  };
  lpe.restoreCarriedRipples_(S);
  assert('live array wins over snapshot', S.economicRipples.length === 1 && S.economicRipples[0].id === 'LIVE_RIPPLE');
})();

(function() {
  console.log('6. engine.250 — the approval bus rides the snapshot');
  var c = fcs.compactApprovalNeighborhoodEffects_;
  assert('empty / absent bus → null (a quiet Cycle adds nothing to the blob)', c(null) === null && c({}) === null && c({ Temescal: { sentiment: 0.00001, communityEngagement: 0 } }) === null);
  var out = c({ Temescal: { sentiment: -0.0123456, communityEngagement: -0.0061728 }, Rockridge: { sentiment: 0, communityEngagement: 0 } });
  assert('four decimals, zero hoods dropped', out && Object.keys(out).join() === 'Temescal' && out.Temescal.sentiment === -0.0123 && out.Temescal.communityEngagement === -0.0062);
  var ctx = { config: { cycleCount: 106 }, summary: { cycleId: 106, approvalNeighborhoodEffects: { Fruitvale: { sentiment: 0.009, communityEngagement: 0.0045 } } } };
  fcs.finalizeCycleState_(ctx);
  var snap = ctx.summary.previousCycleState;
  assert('finalizeCycleState_ carries S.approvalNeighborhoodEffects under its own key, stamped with the Cycle', snap && snap.cycle === 106 && snap.approvalNeighborhoodEffects && snap.approvalNeighborhoodEffects.Fruitvale.sentiment === 0.009);
})();

(function() {
  console.log('7. engine.387 — the evening snapshot carries the night\'s clubs, the game week and the source tags');
  // playedClubPhase_ is a global in Apps Script (utilities/sportsWeekRecord.js)
  global.playedClubPhase_ = require('../utilities/sportsWeekRecord.js').playedClubPhase_;
  function snap(over) {
    var S = Object.assign({ cycleId: 120, nightlife: { vibe: 'game-night', spotDetails: [] }, eveningFood: {}, famousSightings: [] }, over || {});
    var ctx = { summary: S };
    fcs.snapshotEveningForCarryForward_(ctx);
    return ctx.summary.eveningSnapshot;
  }
  var A = "A's";
  var weeks = {}; weeks[A] = { g: 0, gamePhase: '' }; weeks.Oaks = { g: 1, gamePhase: 'post-season', gameDepth: 5 };
  var s1 = snap({ sportsWeek: weeks });
  assert('clubNight: the Oaks played (g > 0), post-season carried as playoffs; the A\'s did not',
    s1.clubNight && s1.clubNight.Oaks.played === true && s1.clubNight.Oaks.phase === 'playoffs' && s1.clubNight[A].played === false && s1.clubNight[A].phase === '');
  assert('nightClubPhase is playedClubPhase_ at Phase 9: playoffs', s1.nightClubPhase === 'playoffs');
  var s2 = snap({ sportsWeek: (function() { var w = {}; w[A] = { g: 0, gamePhase: '' }; return w; })() });
  assert('a week no club played: both played false, nightClubPhase \'\'', s2.clubNight[A].played === false && s2.clubNight.Oaks.played === false && s2.nightClubPhase === '');
  var s3 = snap({ sportsAtmosphereEnabled: true, sportsSeason: 'championship', sportsWeek: {} });
  assert('under the Maker override S.sportsWeek is {}: neither club played; nightClubPhase is the declared word',
    s3.clubNight[A].played === false && s3.clubNight.Oaks.played === false && s3.nightClubPhase === 'championship');
  var s4 = snap({ nightlife: { vibe: 'lively', spotDetails: [{ name: 'Harbor Tap', neighborhood: 'Jack London', bizId: 'BIZ-1', gameWeek: true }, { name: 'Uptown Lounge', neighborhood: 'Uptown', bizId: 'BIZ-2' }] },
    eveningFood: { restaurantDetails: [{ name: 'Lake Table', neighborhood: 'Temescal', bizId: 'BIZ-3', gameWeek: true }] } });
  assert('a place the game week moved carries gameWeek: true; one it did not carries no key',
    s4.nightSpots[0].gameWeek === true && !('gameWeek' in s4.nightSpots[1]) && s4.restaurants[0].gameWeek === true);
  var s5 = snap({ cityEventDetails: [
    { name: 'Solstice Lantern Walk', neighborhood: 'Lake Merritt', tags: ['holiday:SummerSolstice', 'holidayPriority:minor', 'firstFriday', 'source:holiday', 'pool:SummerSolstice'] },
    { name: 'Gallery Crawl', neighborhood: 'Uptown', tags: ['holiday:SummerSolstice', 'holidayPriority:minor', 'firstFriday', 'source:firstFriday', 'pool:FirstFriday'] },
    { name: 'Plain', neighborhood: 'Downtown', tags: ['a', 'b'] }] });
  assert('carried event tags: source:*, then pool:*, then the rest, first 3 — source:firstFriday survives the calendar tags',
    JSON.stringify(s5.cityEvents[1].tags) === JSON.stringify(['source:firstFriday', 'pool:FirstFriday', 'holiday:SummerSolstice']) &&
    JSON.stringify(s5.cityEvents[0].tags) === JSON.stringify(['source:holiday', 'pool:SummerSolstice', 'holiday:SummerSolstice']) &&
    JSON.stringify(s5.cityEvents[2].tags) === JSON.stringify(['a', 'b']));
  // engine.387 review fold (grok §7): the 9KB assert above is the cycle-state blob; this is the evening blob
  // (PREV_EVENING_JSON, saveCarryForwardBlob_'s 9 KB prop). Every carried list at its cap, 40-character names, every
  // place marked gameWeek, both clubs played, and eveningSports free text at 2,000 characters (the one uncapped
  // string: 1,505 of the live C119 blob's 3,332).
  var long = function(k) { return (k + ' ' + 'x'.repeat(40)).slice(0, 40); };
  var places = function(k, n) { var o = []; for (var i = 0; i < n; i++) o.push({ name: long(k + i), neighborhood: 'West Oakland', bizId: 'BIZ-0000' + i, gameWeek: true }); return o; };
  var full = {}; full[A] = { g: 3, gamePhase: 'championship', gameDepth: 6 }; full.Oaks = { g: 3, gamePhase: 'championship', gameDepth: 6 };
  var s6 = snap({ sportsWeek: full, nightlife: { vibe: 'sports-fever', spotDetails: places('spot', 5) }, nightlifeVolume: 10, eveningSafety: 'festive-crowded',
    eveningFood: { trend: long('trend'), restaurantDetails: places('rest', 5), fastDetails: places('fast', 3) }, streamingTrend: long('stream'), eveningSports: 'x'.repeat(2000),
    eveningMedia: { tv: ['UNDOCKED', long('tv1'), long('tv2'), long('tv3')], movies: [long('m1'), long('m2'), long('m3')], sportsBroadcast: long('cast') },
    famousSightings: [0, 1, 2, 3].map(function(i) { return { name: long('star' + i), neighborhood: 'West Oakland', venue: { name: long('venue' + i), bizId: 'BIZ-0001' + i, gameWeek: true } }; }),
    cityEventDetails: [0, 1, 2, 3].map(function(i) { return { name: long('event' + i), neighborhood: 'West Oakland', tags: ['source:holiday', 'pool:SummerSolstice', 'holiday:SummerSolstice', 'firstFriday'] }; }),
    crowdHotspots: ['West Oakland', 'Jack London', 'Downtown', 'Uptown', 'Lake Merritt', 'Temescal'],
    crowdMap: { 'West Oakland': 9, 'Jack London': 8, Downtown: 7, Uptown: 6, 'Lake Merritt': 5 } });
  var evLen = JSON.stringify(s6).length;
  assert('the evening blob at every cap with the engine.387 fields is well under the 9KB prop (' + evLen + ' chars)',
    evLen < 9000 && s6.clubNight.Oaks.played === true && s6.nightSpots.length === 3 && s6.nightSpots.every(function(p) { return p.gameWeek === true; }));
  // infrastructure.19 (who was seen): the carried sighting keeps the seen citizen's id when the night's entry had one;
  // a sighting with none carries no key (the blob is byte for byte what it was).
  var s7 = snap({ famousSightings: [
    { name: 'Dan Horn', role: "A's player", neighborhood: 'Downtown', pop: 'POP-90001', venue: { name: 'Harbor Tap', bizId: 'BIZ-1' } },
    { name: 'Star Low', role: 'Actor', neighborhood: 'Temescal' },
    { name: 'Star Blank', role: 'Actor', neighborhood: 'Temescal', pop: '   ' }] });
  assert('famousSeen keeps the seen citizen\'s id beside name, hood, venue and bizId',
    s7.famousSeen[0].pop === 'POP-90001' && s7.famousSeen[0].name === 'Dan Horn' && s7.famousSeen[0].venue === 'Harbor Tap' && s7.famousSeen[0].bizId === 'BIZ-1');
  assert('a sighting with no id, or a blank / whitespace one, carries no pop key',
    !('pop' in s7.famousSeen[1]) && !('pop' in s7.famousSeen[2]) &&
    JSON.stringify(s7.famousSeen[1]) === JSON.stringify({ name: 'Star Low', neighborhood: 'Temescal', venue: '', bizId: '' }));
  var s8 = snap({ famousSightings: [0, 1, 2, 3].map(function(i) { return { name: long('star' + i), neighborhood: 'West Oakland', pop: 'POP-0000' + i, venue: { name: long('venue' + i), bizId: 'BIZ-0001' + i, gameWeek: true } }; }) });
  var s8b = snap({ famousSightings: [0, 1, 2, 3].map(function(i) { return { name: long('star' + i), neighborhood: 'West Oakland', venue: { name: long('venue' + i), bizId: 'BIZ-0001' + i, gameWeek: true } }; }) });
  assert('three carried ids add under 100 characters to the evening blob',
    JSON.stringify(s8).length - JSON.stringify(s8b).length > 0 && JSON.stringify(s8).length - JSON.stringify(s8b).length < 100);
})();

// ── engine.374: the per-WeatherZone sky carry ─────────────────────────────
(function () {
  console.log('engine.374 hoodWeatherTracking carry');
  var zones = ['urban-core', 'urban-corridor', 'waterfront', 'bay-fog', 'lake', 'inland', 'moderate', 'hills', 'piedmont-edge', 'valley'];
  var hw = {};
  zones.forEach(function (z, i) { hw[z] = { t: i % 2 ? 'fog' : 'clear', n: i + 1, f: i % 2, extra: 'dropped' }; });
  var ctx = { now: 'n', summary: { cycleId: 121, hoodWeatherTracking: hw, cityDynamics: { sentiment: 0 } } };
  fcs.finalizeCycleState_(ctx);
  var carried = JSON.parse(JSON.stringify(ctx.summary.previousCycleState)).hoodWeatherTracking;
  assert('every zone carried with t, n, f only', zones.every(function (z, i) { return JSON.stringify(carried[z]) === JSON.stringify({ t: i % 2 ? 'fog' : 'clear', n: i + 1, f: i % 2 }); }));
  assert('ten zones add under 400 characters to the cycle-state blob', JSON.stringify(carried).length < 400);
  var ctx2 = { now: 'n', summary: { cycleId: 122, cityDynamics: { sentiment: 0 } } };
  fcs.finalizeCycleState_(ctx2);
  assert('no weather phase output → null carry (zones start fresh next Cycle)', ctx2.summary.previousCycleState.hoodWeatherTracking === null);
})();

console.log(failures === 0 ? '\nALL PASS' : '\n' + failures + ' FAILURE(S)');
process.exit(failures === 0 ? 0 : 1);
