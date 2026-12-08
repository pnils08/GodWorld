/**
 * buildContractSeeds.test.js — Node unit test for the seed contract v2 builder.
 * Same harness style as rippleLedger.test.js. claspignored.
 *
 * Run: node phase07-evening-media/buildContractSeeds.test.js
 */

global.Logger = { log: function () {} };

var b = require('./buildContractSeeds.js');
var failures = 0;
function assert(name, cond) {
  if (cond) { console.log('  PASS ' + name); }
  else { console.error('  FAIL ' + name); failures++; }
}

// Fake spreadsheet. Original single-arg form serves LifeHistory_Log only;
// optional second arg maps extra sheet names → rows (S313 backdrop tests).
function fakeSS(rows, extraSheets) {
  var tabs = { LifeHistory_Log: rows };
  if (extraSheets) for (var k in extraSheets) tabs[k] = extraSheets[k];
  return {
    getSheetByName: function (name) {
      var data = tabs[name];
      if (!data) return null;
      return {
        getLastRow: function () { return data.length; },
        getDataRange: function () { return { getValues: function () { return data; } }; }
      };
    }
  };
}

var BIZ_HEADER = ['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count'];
var FAITH_HEADER = ['Organization', 'FaithTradition', 'Neighborhood', 'Founded', 'Congregation', 'Leader', 'Character', 'ActiveStatus'];

var LH_HEADER = ['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle'];

// §1 Ripple with exact citizen targets → those citizens + their event lines on the seed
(function () {
  var rows = [
    LH_HEADER,
    ['t', 'POP-00612', 'Rosa Delgado', 'Crime|Local', 'Reported a break-in at her shop', 'West Oakland', 114],
    ['t', 'POP-00891', 'Patrick Hill', 'Career', 'Late shift rerouted after incident', 'West Oakland', 114],
    ['t', 'POP-00001', 'Vinnie Keane', 'Sports', 'Farewell tour stop', 'Downtown', 113]
  ];
  var ctx = {
    ss: fakeSS(rows),
    summary: {
      cycleId: 114,
      rippleEvents: [{
        cycle: 114, causeType: 'crime', causeId: 'WEST_OAKLAND', causeDetail: 'Property crime +7 carried from C113',
        effectType: 'crime-cluster', targetScope: 'citizen', targetIds: ['POP-00612', 'POP-00891'],
        neighborhood: 'West Oakland', magnitude: 7, duration: 2, remainingStrength: 4.2, sourceEngine: 'applyCityDynamics'
      }]
    }
  };
  b.buildContractSeeds_(ctx);
  var seeds = ctx.summary.contractSeeds;
  assert('1a one seed built', seeds.length === 1);
  assert('1b exact citizens joined', seeds[0].citizens.indexOf('POP-00612 Rosa Delgado') >= 0 && seeds[0].citizens.indexOf('POP-00891 Patrick Hill') >= 0);
  assert('1c event lines carried', seeds[0].citizenEvents.indexOf('break-in') >= 0 && seeds[0].citizenEvents.indexOf('rerouted') >= 0);
  assert('1d other-cycle citizen excluded', seeds[0].citizens.indexOf('Vinnie') < 0);
  assert('1e why carries cause', seeds[0].why.indexOf('carried from C113') >= 0);
  assert('1f domain mapped', seeds[0].domain === 'SAFETY');
  assert('1g magnitude signed', seeds[0].magnitude === 7);
  assert('1h major by magnitude', seeds[0].seedClass === 'major');
  assert('1i trend carries strength', seeds[0].trend.indexOf('4.20 strength left') >= 0);
})();

// §2 No exact targets → Grade 1 neighborhood draw fills Citizens (Mike-direct
// 2026-07-06, supersedes exact-only: the citizen doesn't need the event to
// testify — the voice speaks from their own LifeHistory)
(function () {
  var rows = [
    LH_HEADER,
    ['t', 'POP-00100', 'Amina Pilgrim', 'Community', 'Organized a stoop sale', 'Fruitvale', 90],
    ['t', 'POP-00101', 'Tunde Silk', 'Family', 'Walked his kid to school', 'Fruitvale', 90]
  ];
  var ctx = {
    ss: fakeSS(rows),
    summary: {
      cycleId: 90,
      rippleEvents: [{
        cycle: 90, causeType: 'initiative', causeId: 'INIT-002', causeDetail: 'OARI expansion passed 6-3',
        effectType: 'safety-boost', targetScope: 'neighborhood', targetIds: ['Fruitvale'],
        neighborhood: 'Fruitvale', magnitude: 0.02, duration: 8, remainingStrength: 8, sourceEngine: 'civicInitiativeEngine'
      }]
    }
  };
  b.buildContractSeeds_(ctx);
  var s = ctx.summary.contractSeeds[0];
  assert('2a hood draw fills citizens when engine named none', s.citizens.indexOf('POP-00100 Amina Pilgrim') >= 0 && s.citizens.indexOf('POP-00101 Tunde Silk') >= 0);
  assert('2b drawn citizens carry their own event lines', s.citizenEvents.indexOf('stoop sale') >= 0 && s.citizenEvents.indexOf('kid to school') >= 0);
  // engine.340 (c0ddaa0cd): the 'initiative' kind is rule 'birth' — a vote lands once, so any non-carryover ripple is major whatever its magnitude. Was 'texture below thresholds' under the pre-340 0.05 bar.
  assert('2c an initiative vote is major at birth, whatever its magnitude', s.seedClass === 'major');
  assert('2d domain civic', s.domain === 'CIVIC');
})();

// §2.1 Exact targets lead, hood draw fills behind (never displaces), capped at
// CONTRACT_SEED_FILL_N; citywide seed draws across hoods; ctx.rng → deterministic
(function () {
  var rows = [
    LH_HEADER,
    ['t', 'POP-00201', 'Ada Lin', 'Crime|Local', 'Reported a break-in', 'Temescal', 95],
    ['t', 'POP-00202', 'Bo Reyes', 'Community', 'Swept the stoop', 'Temescal', 95],
    ['t', 'POP-00203', 'Cy Okafor', 'Family', 'Sunday dinner', 'Temescal', 95],
    ['t', 'POP-00204', 'Dee Marsh', 'Career', 'Opened the shop late', 'Temescal', 95],
    ['t', 'POP-00205', 'Ely Tran', 'Community', 'Watered the median', 'Temescal', 95],
    ['t', 'POP-00206', 'Fay Osei', 'Community', 'Lake walk', 'Lake Merritt', 95]
  ];
  function lcg(seed) {
    var st = seed;
    return function () { st = (st * 1664525 + 1013904223) % 4294967296; return st / 4294967296; };
  }
  function build(rngSeed) {
    var ctx = {
      ss: fakeSS(rows),
      rng: lcg(rngSeed),
      summary: {
        cycleId: 95,
        rippleEvents: [
          { cycle: 95, causeType: 'crime', causeId: 'TEM', causeDetail: 'Property crime +4', effectType: 'crime-cluster', targetScope: 'citizen', targetIds: ['POP-00201'], neighborhood: 'Temescal', magnitude: 4, duration: 1 },
          { cycle: 95, causeType: 'sports', causeId: 'STREAK', causeDetail: 'A\'s W14', effectType: 'sentiment', targetScope: 'citywide', targetIds: [], neighborhood: '', magnitude: 0.11, duration: 1 }
        ]
      }
    };
    b.buildContractSeeds_(ctx);
    return ctx.summary.contractSeeds;
  }
  var seeds = build(7);
  var tem = seeds[0], city = seeds[1];
  assert('2.1a exact target leads', tem.citizens.indexOf('POP-00201 Ada Lin') === 0);
  assert('2.1b filled to CONTRACT_SEED_FILL_N', tem.citizens.split(';').length === 4);
  assert('2.1c fill stays in hood', tem.citizens.indexOf('Fay Osei') < 0);
  assert('2.1d citywide seed draws across hoods', city.citizens.split(';').length === 4 && city.citizens !== '');
  assert('2.1e same rng seed → identical picks', JSON.stringify(build(7)) === JSON.stringify(seeds));
  var again = build(9);
  assert('2.1f exact target survives any seed', again[0].citizens.indexOf('POP-00201 Ada Lin') === 0);
})();

// §3 Cluster promotion: 3 same-family causes in one hood merge into ONE major seed
(function () {
  var ctx = {
    ss: fakeSS([LH_HEADER]),
    summary: {
      cycleId: 91,
      rippleEvents: [
        { cycle: 91, causeType: 'economic-event', causeId: 'E1', causeDetail: 'Vendor surge', effectType: 'econ', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Downtown', magnitude: 0.5, duration: 1 },
        { cycle: 91, causeType: 'economic-event', causeId: 'E2', causeDetail: 'Night market extension', effectType: 'econ', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Downtown', magnitude: 0.4, duration: 1 },
        { cycle: 91, causeType: 'economic-event', causeId: 'E3', causeDetail: 'Hotel bookings up', effectType: 'econ', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Downtown', magnitude: 0.3, duration: 1 }
      ]
    }
  };
  b.buildContractSeeds_(ctx);
  var seeds = ctx.summary.contractSeeds;
  assert('3a merged to one seed', seeds.length === 1);
  // engine.340 (c0ddaa0cd): the cluster-count arm is gone — economic-event is one unit (1.2 here) against its own bar of 10, so three effects no longer promote on count.
  assert('3b cluster size is no bar: three small economic effects stay texture', seeds[0].seedClass === 'texture');
  assert('3c what counts related effects', seeds[0].what.indexOf('3 related effects') >= 0);
  assert('3d why concatenates causes', seeds[0].why.indexOf('Vendor surge') >= 0 && seeds[0].why.indexOf('Hotel bookings up') >= 0);
})();

// §4 Sign-aware: negative cluster promotes on absolute magnitude (G-RC5 class)
(function () {
  var ctx = {
    ss: fakeSS([LH_HEADER]),
    summary: {
      cycleId: 92,
      rippleEvents: [{
        cycle: 92, causeType: 'crime', causeId: 'DOWNTOWN', causeDetail: 'Violent crime -5 after OARI teams',
        effectType: 'crime-drop', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Downtown', magnitude: -5, duration: 1
      }]
    }
  };
  b.buildContractSeeds_(ctx);
  var s = ctx.summary.contractSeeds[0];
  assert('4a negative magnitude preserved', s.magnitude === -5);
  assert('4b promoted on |mag|', s.seedClass === 'major');
})();

// §5 Business scope lands in Businesses column
(function () {
  var ctx = {
    ss: fakeSS([LH_HEADER]),
    summary: {
      cycleId: 93,
      rippleEvents: [{
        cycle: 93, causeType: 'economic-event', causeId: 'MERC', causeDetail: 'Fruitvale Mercado expansion',
        effectType: 'business-boost', targetScope: 'business', targetIds: ['Fruitvale Mercado'],
        neighborhood: 'Fruitvale', magnitude: 1, duration: 3, remainingStrength: 2
      }]
    }
  };
  b.buildContractSeeds_(ctx);
  assert('5a business attached', ctx.summary.contractSeeds[0].businesses === 'Fruitvale Mercado');
})();

// §5b engine.206: a birth leads over a carryover; a business-scoped economic ripple lists its bars; transit-event → CIVIC
(function () {
  var ids = ['BIZ-01', 'BIZ-02', 'BIZ-03', 'BIZ-04', 'BIZ-05', 'BIZ-06', 'BIZ-07', 'BIZ-08', 'BIZ-09', 'BIZ-10'];
  var ctx = { ss: fakeSS([LH_HEADER]), summary: { cycleId: 119, rippleEvents: [
    { cycle: 119, causeType: 'economic-event', causeId: 'SPORTS_WEEK_AS_118', causeDetail: 'carryover: cycle 1 of 3', effectType: 'carryover', targetScope: 'neighborhood', targetIds: ['Jack London'], neighborhood: 'Jack London', magnitude: 4, duration: 3 },
    { cycle: 119, causeType: 'economic-event', causeId: 'SPORTS_WEEK_AS_119', causeDetail: "A's game-week spending — 10 bar(s) and restaurant(s) at Jack London / Downtown, Growth_Rate +0.6pp", effectType: 'sector-impact:entertainment/food/retail', targetScope: 'business', targetIds: ids, neighborhood: 'Jack London', magnitude: 12, duration: 3 },
    { cycle: 119, causeType: 'transit-event', causeId: "game-day-c119:A's", causeDetail: "A's home week — 3 home games; game-day crowds through Jack London, Downtown, station ridership up to +16%", effectType: 'game-day-crowds', targetScope: 'neighborhood', targetIds: ['Jack London', 'Downtown'], neighborhood: 'Jack London', magnitude: 0.158, duration: 1 }
  ] } };
  b.buildContractSeeds_(ctx);
  var seeds = ctx.summary.contractSeeds;
  var econ = seeds.filter(function (s) { return s.domain === 'ECONOMIC'; })[0];
  var civic = seeds.filter(function (s) { return s.domain === 'CIVIC'; })[0];
  assert('5b.a the birth leads the hood\'s economic cluster: What names the week\'s spending, not the carryover', !!econ && /^sector-impact:entertainment\/food\/retail \+16 \(2 related effects this cycle\)$/.test(econ.what));
  assert('5b.b SeedID hashes the birth\'s causeId', !!econ && econ.seedId === b.contractSeedHash_('119|economic-event|jacklondon|SPORTS_WEEK_AS_119'));
  assert('5b.c the Businesses column lists the ten bars, business desk', !!econ && econ.businesses.split('; ').length === 10 && econ.businesses.indexOf('BIZ-01') === 0 && econ.desk === 'business');
  assert('5b.d the game-day ripple seeds CIVIC / civic desk at Jack London, major (.158 ≥ .05)', !!civic && civic.desk === 'civic' && civic.neighborhood === 'Jack London' && civic.seedClass === 'major' && /^game-day-crowds \+0\.16$/.test(civic.what));
  assert('5b.e two seeds about one homestand share the hood', !!econ && !!civic && econ.neighborhood === civic.neighborhood);
})();

// §6 Fail-soft: no sheet access → seeds still built from causes alone
(function () {
  var ctx = {
    summary: {
      cycleId: 94,
      rippleEvents: [{ cycle: 94, causeType: 'sports', causeId: 'PLAYOFFS', causeDetail: 'Playoff mood +0.11', effectType: 'sentiment', targetScope: 'citywide', targetIds: [], neighborhood: '', magnitude: 0.11, duration: 1 }]
    }
  };
  b.buildContractSeeds_(ctx);
  var s = ctx.summary.contractSeeds[0];
  assert('6a seed built without sheet', s.why.indexOf('Playoff mood') >= 0);
  assert('6b citywide labeled', s.neighborhood === 'Citywide');
  assert('6c fractional major threshold', s.seedClass === 'major');
})();

// §8 S313 backdrop fill: neighborhood businesses + faith orgs attach behind exacts
(function () {
  var BIZ_ROWS = [
    BIZ_HEADER,
    ['BIZ-00001', 'La Placita Market', 'Retail', 'Fruitvale', 8],
    ['BIZ-00002', 'Fruitvale Mercado', 'Retail', 'Fruitvale', 12],
    ['BIZ-00003', 'Dimond Bakehouse', 'Food', 'Fruitvale', 5],
    ['BIZ-00004', 'Temescal Alley Barbers', 'Service', 'Temescal', 3]
  ];
  var FAITH_ROWS = [
    FAITH_HEADER,
    ['St. Esperanza Parish', 'Catholic', 'Fruitvale', 1921, 400, 'Fr. Ruiz', 'steady', 'Active'],
    ['Gurdwara Singh Sabha Fruitvale', 'Sikh', 'Fruitvale', 1978, 250, 'Granthi Singh', 'steady', 'Inactive'],
    ['Telegraph Presbyterian Fellowship', 'Presbyterian', 'Downtown', 1902, 180, 'Rev. Cho', 'steady', 'Active']
  ];
  function lcg(seed) {
    var st = seed;
    return function () { st = (st * 1664525 + 1013904223) % 4294967296; return st / 4294967296; };
  }
  function build(rngSeed, ripples) {
    var ctx = {
      ss: fakeSS([LH_HEADER], { Business_Ledger: BIZ_ROWS, Faith_Organizations: FAITH_ROWS }),
      rng: lcg(rngSeed),
      summary: { cycleId: 96, rippleEvents: ripples }
    };
    b.buildContractSeeds_(ctx);
    return ctx.summary.contractSeeds;
  }
  var hoodRipple = [{ cycle: 96, causeType: 'migration', causeId: 'FV', causeDetail: 'Move-ins +0.2', effectType: 'arrivals', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Fruitvale', magnitude: 0.2, duration: 1 }];
  var s8 = build(7, hoodRipple)[0];
  assert('8a fills to CONTRACT_SEED_FILL_BIZ', s8.businesses.split(';').length === 2);
  assert('8b drawn businesses carry id + name', /BIZ-0000\d [A-Z]/.test(s8.businesses));
  assert('8c fill stays in hood', s8.businesses.indexOf('Temescal Alley Barbers') < 0);
  assert('8d faith org attached with suffix', s8.otherEntities.indexOf('(faith)') > 0);
  assert('8e active-only faith', s8.otherEntities.indexOf('Gurdwara') < 0 && s8.otherEntities.indexOf('St. Esperanza Parish') >= 0);
  assert('8f faith stays in hood', s8.otherEntities.indexOf('Telegraph') < 0);
  assert('8g same rng seed → identical picks', JSON.stringify(build(7, hoodRipple)) === JSON.stringify([s8]));

  // Exact business target leads, name-resolved, draw fills behind to the cap
  var exactRipple = [{ cycle: 96, causeType: 'economic-event', causeId: 'MERC', causeDetail: 'Mercado expansion', effectType: 'business-boost', targetScope: 'business', targetIds: ['BIZ-00002'], neighborhood: 'Fruitvale', magnitude: 1, duration: 1 }];
  var s8x = build(3, exactRipple)[0];
  assert('8h exact leads name-resolved', s8x.businesses.indexOf('BIZ-00002 Fruitvale Mercado') === 0);
  assert('8i exact not duplicated by draw', s8x.businesses.split('BIZ-00002').length === 2);

  // Citywide seed: no backdrop draw
  var cityRipple = [{ cycle: 96, causeType: 'sports', causeId: 'W14', causeDetail: 'A\'s streak', effectType: 'sentiment', targetScope: 'citywide', targetIds: [], neighborhood: '', magnitude: 0.11, duration: 1 }];
  var s8c = build(5, cityRipple)[0];
  assert('8j citywide gets no backdrop', s8c.businesses === '' && s8c.otherEntities === '');

  // Cross-seed rotation: two Fruitvale seeds of different cause families name
  // different businesses while the pool lasts (usedBiz spread, same as citizens)
  var twoRipples = [
    hoodRipple[0],
    { cycle: 96, causeType: 'crime', causeId: 'FV2', causeDetail: 'Petty theft +2', effectType: 'crime-cluster', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Fruitvale', magnitude: 2, duration: 1 }
  ];
  var pair = build(11, twoRipples);
  var first = pair[0].businesses.split('; ');
  var second = pair[1].businesses.split('; ');
  var overlap = first.filter(function (x) { return second.indexOf(x) >= 0; });
  assert('8k cross-seed spread (3-biz pool, 2+2 draw → ≤1 reuse)', overlap.length <= 1);
})();

// §9 S313 journalist pre-match: rosterLookup globals present → hint fields ride
// the seed; absent (default Node state) → empty fields, no throw (fail-soft)
(function () {
  var ripple = [{ cycle: 97, causeType: 'crime', causeId: 'DT', causeDetail: 'Theft +3', effectType: 'crime-cluster', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Downtown', magnitude: 3, duration: 1 }];
  function build() {
    var ctx = { ss: fakeSS([LH_HEADER]), summary: { cycleId: 97, rippleEvents: ripple } };
    b.buildContractSeeds_(ctx);
    return ctx.summary.contractSeeds[0];
  }
  // Absent globals (plain Node) → empty hint fields
  var bare = build();
  assert('9a no globals → empty journalist', bare.suggestedJournalist === '');
  assert('9b no globals → empty confidence', bare.matchConfidence === '');

  // Stubbed rosterLookup globals → fields populated from the match
  global.getThemeKeywordsForDomain_ = function (domain, hookType) { return ['crime', 'safety']; };
  global.suggestStoryAngle_ = function (themes, signal) {
    return { journalist: 'Dana Okafor', angle: 'street-level impact', voiceGuidance: 'x', confidence: signal === 'crime' ? 'high' : 'low' };
  };
  var matched = build();
  assert('9c journalist rides seed', matched.suggestedJournalist === 'Dana Okafor');
  assert('9d angle rides seed', matched.suggestedAngle === 'street-level impact');
  assert('9e SAFETY domain maps to crime signal', matched.matchConfidence === 'high');

  // Throwing matcher → fail-soft empty, seed still ships
  global.suggestStoryAngle_ = function () { throw new Error('roster unavailable'); };
  var soft = build();
  assert('9f matcher throw → fail-soft empty', soft.suggestedJournalist === '' && soft.why.indexOf('Theft') >= 0);

  delete global.getThemeKeywordsForDomain_;
  delete global.suggestStoryAngle_;
})();

// §10 T2 (research.24): Community_Programs join the OtherEntities backdrop pool
(function () {
  var PRG_HEADER = ['Program_ID', 'Name', 'Founder_POPID', 'Neighborhood', 'Type', 'Founded_Cycle', 'Status'];
  var PRG_ROWS = [
    PRG_HEADER,
    ['PRG-002', 'Vinnie Keane West Oakland Baseball Academy', 'POP-00001', 'West Oakland', 'youth-sports', 101, 'active'],
    ['PRG-009', 'Retired Program', 'POP-00003', 'West Oakland', 'youth-sports', 90, 'retired']
  ];
  function lcg(seed) {
    var st = seed;
    return function () { st = (st * 1664525 + 1013904223) % 4294967296; return st / 4294967296; };
  }
  function build(rngSeed, extra) {
    var ctx = {
      ss: fakeSS([LH_HEADER], Object.assign({ Community_Programs: PRG_ROWS }, extra || {})),
      rng: lcg(rngSeed),
      summary: {
        cycleId: 98,
        rippleEvents: [{ cycle: 98, causeType: 'crime', causeId: 'WO', causeDetail: 'Petty theft +2', effectType: 'crime-cluster', targetScope: 'neighborhood', targetIds: [], neighborhood: 'West Oakland', magnitude: 2, duration: 1 }]
      }
    };
    b.buildContractSeeds_(ctx);
    return ctx.summary.contractSeeds;
  }
  var s10 = build(7)[0];
  assert('10a program fills OtherEntities when no faith competes', s10.otherEntities === 'Vinnie Keane West Oakland Baseball Academy (program)');
  assert('10b inactive program excluded', s10.otherEntities.indexOf('Retired Program') < 0);
  assert('10c same rng seed → identical seeds', JSON.stringify(build(7)) === JSON.stringify([s10]));
  // faith + program share one pool + one fill slot
  var FAITH_ROWS = [FAITH_HEADER, ['West Oakland AME Chapel', 'AME', 'West Oakland', 1932, 210, 'Rev. Long', 'steady', 'Active']];
  var withFaith = build(7, { Faith_Organizations: FAITH_ROWS })[0];
  assert('10d one OtherEntities slot total (faith+program pool)', withFaith.otherEntities.split(';').length === 1 && /\((faith|program)\)/.test(withFaith.otherEntities));
})();

// §7 Zero ripples → zero seeds, no throw
(function () {
  var ctx = { ss: fakeSS([LH_HEADER]), summary: { cycleId: 95 } };
  b.buildContractSeeds_(ctx);
  assert('7a empty is clean', ctx.summary.contractSeeds.length === 0);
})();

// §11 engine.332 coverage reactions: one lead row per beat, on the beat's desk
(function () {
  function cr(beat, ratingCycle, rating, detail) {
    return { cycle: 115, causeType: 'coverage-reaction', causeId: beat + ':C' + ratingCycle, causeDetail: detail,
      effectType: beat + ' coverage reaction', targetScope: 'citywide', targetIds: [], neighborhood: '',
      magnitude: rating, duration: 1, sourceEngine: 'applyEditionCoverageEffects' };
  }
  var rows = [
    LH_HEADER,
    ['t', 'POP-00300', 'Odile Park', 'Daily', 'read the Tribune front page twice', 'Temescal', 115],
    ['t', 'POP-00301', 'Lev Amos', 'Daily', 'walked the dog to the lake', 'Fruitvale', 115]
  ];
  var ctx = {
    ss: fakeSS(rows),
    summary: {
      cycleId: 115,
      rippleEvents: [
        cr('HEALTH', 114, -4, 'Citywide reaction: last week\'s Tribune HEALTH coverage ran negative (rating -4, 1 article, Dr. Lila Mezran) and pulled the city\'s mood down.'),
        cr('ENVIRONMENT', 114, 5, 'env C114'),
        cr('ENVIRONMENT', 115, 3, 'env C115'),
        cr('SPORTS', 114, 3, 'sports C114'),
        cr('TECHNOLOGY', 114, 3, 'tech C114'),
        // the merged edition-coverage row is untouched by the split
        { cycle: 115, causeType: 'edition-coverage', causeId: 'editionSentimentBoost', causeDetail: 'mood', effectType: 'sentiment', targetScope: 'citywide', targetIds: [], neighborhood: '', magnitude: 0.04, duration: 1 },
        { cycle: 115, causeType: 'edition-coverage', causeId: 'editionNeighborhoodEffects.city', causeDetail: 'metrics', effectType: 'traffic', targetScope: 'citywide', targetIds: [], neighborhood: '', magnitude: 0.03, duration: 1 }
      ]
    }
  };
  b.buildContractSeeds_(ctx);
  var seeds = ctx.summary.contractSeeds;
  function by(what) { return seeds.filter(function (s) { return s.what.indexOf(what) === 0; }); }
  var health = by('HEALTH coverage reaction')[0];
  var envs = by('ENVIRONMENT coverage reaction');
  var sports = by('SPORTS coverage reaction')[0];
  var tech = by('TECHNOLOGY coverage reaction')[0];
  var agg = seeds.filter(function (s) { return s.why.indexOf('mood') >= 0 && s.why.indexOf('metrics') >= 0; });
  assert('11a one row per beat and rating Cycle (5 reactions + 1 merged coverage row)', seeds.length === 6);
  assert('11b HEALTH lands on the civic desk', !!health && health.desk === 'civic' && health.domain === 'CIVIC');
  assert('11c ENVIRONMENT lands on the culture desk, two rating Cycles stay two rows', envs.length === 2 && envs[0].desk === 'culture' && envs[0].domain === 'COMMUNITY');
  assert('11d SPORTS lands on the sports desk', !!sports && sports.desk === 'sports');
  assert('11e every ±3 is a lead', seeds.filter(function (s) { return /coverage reaction/.test(s.what); }).every(function (s) { return s.seedClass === 'major'; }));
  assert('11f What = beat + signed rating, Why = the prose with the reporter', health.what === 'HEALTH coverage reaction -4' && health.magnitude === -4 && health.why.indexOf('Dr. Lila Mezran') >= 0);
  assert('11g a beat with no table entry is GENERAL on the civic desk', !!tech && tech.domain === 'GENERAL' && tech.desk === 'civic');
  assert('11h the merged edition-coverage row still forms', agg.length === 1 && agg[0].what.indexOf('2 related effects') >= 0);
  assert('11i a paper reader leads the citizens', health.citizens.indexOf('POP-00300 Odile Park') === 0);
  assert('11j distinct SeedIDs', envs[0].seedId !== envs[1].seedId);
  assert('11k the seed carries its causeType for the Phase-9 carry', health.causeType === 'coverage-reaction' && agg[0].causeType === 'edition-coverage');
  // codex review F3: +3 and −3 for one beat and Cycle (two sheet rows) stay two leads, not one texture row at 0
  var ctx2 = { ss: fakeSS([LH_HEADER]), summary: { cycleId: 115, rippleEvents: [cr('HEALTH', '114:R2', 3, 'a'), cr('HEALTH', '114:R3', -3, 'b')] } };
  b.buildContractSeeds_(ctx2);
  var hs = ctx2.summary.contractSeeds;
  assert('11l two rows for one beat and Cycle → two major rows', hs.length === 2 && hs.every(function (s) { return s.seedClass === 'major'; }) && hs[0].magnitude === 3 && hs[1].magnitude === -3);
})();

// §12 engine.332 the beat table agrees with the newsroom's beat → lane table
(function () {
  var LANE_BY_DOMAIN = { CIVIC: 'civic', SAFETY: 'civic', HEALTH: 'civic', INFRASTRUCTURE: 'civic', ECONOMIC: 'business',
    CULTURE: 'culture', COMMUNITY: 'culture', EDUCATION: 'culture', ENVIRONMENT: 'culture', SPORTS: 'sports', GENERAL: '*' };
  try {
    LANE_BY_DOMAIN = require('../scripts/engine-auditor/bayTribuneRoster.js').LANE_BY_DOMAIN;
  } catch (e) { console.log('  (bayTribuneRoster not loadable here — checked against the copied table)'); }
  var bad = Object.keys(LANE_BY_DOMAIN).filter(function (beat) {
    if (LANE_BY_DOMAIN[beat] === '*') return false;
    return b.CONTRACT_SEED_DESK[b.contractSeedCoverageDomain_(beat)] !== LANE_BY_DOMAIN[beat];
  });
  assert('12a every beat lands on its newsroom lane' + (bad.length ? ' — off: ' + bad.join(',') : ''), bad.length === 0);
  assert('12b causeId and bare beat resolve the same', b.contractSeedCoverageDomain_('health:C114') === 'CIVIC' && b.contractSeedCoverageDomain_('HEALTH') === 'CIVIC');
  assert('12c blank resolves GENERAL', b.contractSeedCoverageDomain_('') === 'GENERAL');
})();

// §13 engine.334: magnitudes add only within one unit — What, Magnitude and Class read each unit on its own
(function () {
  function rp(cycle, causeType, effectType, hood, mag, extra) {
    var r = { cycle: cycle, causeType: causeType, causeId: effectType + ':' + mag, causeDetail: causeType + ' ' + effectType,
      effectType: effectType, targetScope: 'neighborhood', targetIds: [], neighborhood: hood, magnitude: mag, duration: 1 };
    for (var k in extra) r[k] = extra[k];
    return r;
  }
  function one(ripples) {
    var ctx = { ss: fakeSS([LH_HEADER]), summary: { cycleId: 114, rippleEvents: ripples } };
    b.buildContractSeeds_(ctx);
    return ctx.summary.contractSeeds;
  }

  // the C114 sports seed (fd4277fa): city mood twice, game-night citizens, one household
  var sp = one([
    rp(114, 'sports', 'sentiment', '', 0.006), rp(114, 'sports', 'sentiment', '', 0.052),
    rp(114, 'sports', 'game-night', '', 35, { targetScope: 'citizen' }), rp(114, 'sports', 'game-night-household', '', 1, { targetScope: 'citizen' })
  ])[0];
  assert('13a sports: mood sums with mood, head-counts stand alone', sp.what === 'sentiment +0.06; game-night +35; game-night-household +1 (4 related effects this cycle)');
  assert('13b sports: Magnitude is the mood, not mood + 36 people', sp.magnitude === 0.06 && sp.seedClass === 'major');

  // 15 moves at the fixed tag 5 (C110 West Oakland printed "+75")
  var moves = [];
  for (var i = 0; i < 15; i++) moves.push(rp(110, 'migration', 'CITIZEN_RELOCATED', 'West Oakland', 5, { causeId: 'POP-' + i, targetScope: 'citizen' }));
  var mv = one(moves)[0];
  assert('13c a level seen 15 times is a count', mv.what === 'CITIZEN_RELOCATED ×15 (15 related effects this cycle)' && mv.magnitude === 5 && mv.seedClass === 'texture');   // engine.340 (c0ddaa0cd): migration's bar is 7 (hook severity); a tag of 5 seen 15 times is a count, not a promotion

  // C114 edition-coverage: a traffic delta and a mood delta reached the 0.05 bar only together
  var ec = one([rp(114, 'edition-coverage', 'traffic/retail/nightlife', '', 0.03), rp(114, 'edition-coverage', 'sentiment', '', 0.02)])[0];
  assert('13d unlike deltas print apart and no longer add to a lead', ec.what === 'traffic/retail/nightlife +0.03; sentiment +0.02 (2 related effects this cycle)' && ec.magnitude === 0.03 && ec.seedClass === 'texture');

  // codex F1: a closure (fixed −25) beside the week's economic birth in one hood
  var cl = one([
    rp(114, 'economic-event', 'business-closure', 'Fruitvale', -25, { targetScope: 'business', targetIds: ['BIZ-00900'] }),
    rp(114, 'economic-event', 'sector-impact:retail', 'Fruitvale', 12),
    rp(114, 'economic-event', 'carryover', 'Fruitvale', 4)
  ])[0];
  assert('13e a closure is its own group and leads; ripple points still add (+16)', cl.what === 'business-closure -25; sector-impact:retail +16 (3 related effects this cycle)' && cl.magnitude === -25);
  var two = one([
    rp(114, 'economic-event', 'business-closure', 'Fruitvale', -25, { causeId: 'BIZ-1' }),
    rp(114, 'economic-event', 'business-closure', 'Fruitvale', -40, { causeId: 'BIZ-2' })
  ])[0];
  assert('13f two closures are a count, Magnitude the larger', two.what === 'business-closure ×2 (2 related effects this cycle)' && two.magnitude === -40 && two.seedClass === 'major');

  // codex review: two initiatives at +0.05 / −0.05 cancelled to texture; each alone clears the bar
  var ip = one([rp(114, 'initiative-implementation', 'retail/sentiment', 'Temescal', 0.05), rp(114, 'initiative-implementation', 'nightlife/sentiment', 'Temescal', -0.05)])[0];
  assert('13g unlike levels never cancel: each clears the bar alone → major', ip.what === 'retail/sentiment +0.05; nightlife/sentiment -0.05 (2 related effects this cycle)' && ip.seedClass === 'major');

  // a same-unit pair still nets: approval points in one district
  var ap = one([rp(114, 'approval-shift', 'approval/district-sentiment', 'D2', 2), rp(114, 'approval-shift', 'approval/district-sentiment', 'D2', -2)])[0];
  assert('13h like units still net (approval +2 −2 → texture)', ap.what === 'approval/district-sentiment (2 related effects this cycle)' && ap.magnitude === 0 && ap.seedClass === 'texture');

  // the unit table
  assert('13i an unlisted cause is a level', b.contractSeedUnit_({ causeType: 'chaos-event', effectType: 'stalled_train' }).kind === 'level');
  assert('13j sports sums within an effect, economic across the cause, a closure never',
    b.contractSeedUnit_({ causeType: 'sports', effectType: 'game-night' }).key === 'effect:game-night' &&
    b.contractSeedUnit_({ causeType: 'economic-event', effectType: 'carryover' }).key === 'cause' &&
    b.contractSeedUnit_({ causeType: 'economic-event', effectType: 'business-closure' }).kind === 'level');

  // civic.51 M18: the housing ripple a passed motion writes is a known kind (bench 2026-12-01: it was not, and
  // every landing fire filed "no class rule in CONTRACT_SEED_CLASS" and wrote its seed as texture)
  var hm = { causeType: 'housing-motion', effectType: 'housing-pressure/motion' };
  assert('13k the housing-motion ripple has a class rule on the HousingPressure scale and goes to the civic desk',
    !!b.contractSeedClassRule_(hm.causeType, hm.effectType) && b.CONTRACT_SEED_CLASS['housing-motion'].bar === b.CONTRACT_SEED_CLASS['relocation-pressure'].bar &&
    b.contractSeedIsMajor_({ causeType: hm.causeType, effectType: hm.effectType, classFigure: -1.5, classN: 1 }) === true &&
    b.contractSeedIsMajor_({ causeType: hm.causeType, effectType: hm.effectType, classFigure: -0.3, classN: 1 }) === false &&
    b.CONTRACT_SEED_DOMAIN['housing-motion'] === 'CIVIC');
})();

console.log(failures === 0 ? 'ALL PASS' : failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
