/**
 * ============================================================================
 * generateGenericCitizenMicroEvents_ v2.7 (previous evening carry-forward + neighborhood dynamics)
 * ============================================================================
 *
 * v2.7 (S204 B2 / 2026-05-06):
 * - LifeHistory_Log batch-flush via getRange(getLastRow()+1).setValues →
 *   queueBatchAppendIntent_ (Phase 42 B2 mechanical migration). Mirrors
 *   runCareerEngine v2.5 + generateMediaModeEvents:468. logSheet handle +
 *   ctx.ss removed. Closes the `getLastRow() + 1` read-state-then-write
 *   hazard.
 *
 * Log schema unchanged: [Date, POPID, Name, Category, Text, NeighborhoodOrEngine, Cycle]
 * Optional determinism: ctx.rng or ctx.config.rngSeed (+cycle mix)
 * Cached neighborhood Sets (no per-row Set allocation)
 * Global per-cycle uniqueness: no duplicate "pick" anywhere in the cycle
 * ============================================================================
 */
// mulberry32_ def deleted S199 (Phase B.5 collision dedup) —
// canonical impl lives in phase07-evening-media/textureTriggers.js,
// resolved via Apps Script flat namespace.

function generateGenericCitizenMicroEvents_(ctx) {
  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  // LifeHistory_Log handle removed S204 B2 — batch flushed via queueBatchAppendIntent_.
  if (!ctx.ledger) {
    throw new Error('generateGenericCitizenMicroEvents_: ctx.ledger not initialized');
  }
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;
  function idx(n) { return header.indexOf(n); }

  var iPopID = idx("POPID");
  var iFirst = idx("First");
  var iLast = idx("Last");
  var iTier = idx("Tier");
  var iClock = idx("ClockMode");
  var iUNI = idx("UNI (y/n)");
  var iMED = idx("MED (y/n)");
  var iCIV = idx("CIV (y/n)");
  var iLife = idx("LifeHistory");
  var iLastUpd = idx("LastUpdated");
  var iNeighborhood = idx("Neighborhood");
  var iDialState = idx("DialState"); // engine.32 T5 — dial-biased event frequency
  var iStatus = idx("Status"); // engine.67 step 3 (S325) — the gone draw no texture

  if (iPopID < 0 || iTier < 0 || iClock < 0 || iLife < 0) return;

  var S = ctx.summary || (ctx.summary = {});
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;

  // Optional determinism
  var rng = (typeof ctx.rng === "function")
    ? ctx.rng
    : (ctx.config && typeof ctx.config.rngSeed === "number")
      ? mulberry32_((ctx.config.rngSeed >>> 0) ^ (cycle >>> 0))
      : (function(){ throw new Error('generateGenericCitizenMicroEvent: ctx.rng or ctx.config.rngSeed required (Phase 40.3 Path 1)'); })();
  function roll() { return rng(); }
  function hit(p) { return roll() < p; }
  function pickOne(arr) { return arr[Math.floor(roll() * arr.length)]; }

  // WORLD STATE
  var season = S.season;
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || { sentiment: 0, culturalActivity: 1, communityEngagement: 1 };
  var econMood = S.economicMood || 50;

  // Calendar context
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = !!S.isFirstFriday;
  var isCreationDay = !!S.isCreationDay;
  // Sports atmosphere only when Maker-declared (S.sportsAtmosphereEnabled,
  // set by applySportsSeason_ on config-override). Feed SeasonType alone must
  // not synthesize playoff/championship citizen texture (S302).
  var sportsSeason = (S.sportsAtmosphereEnabled === true) ? (S.sportsSeason || "off-season") : "off-season";

  var eventCount = 0;
  // engine.299 Task 13 (SIM_DOCTRINE §1: no caps, no quotas): the citywide EVENT_LIMIT (25, a "catch-up" raise of 12)
  // is gone — it stopped the loop after 25 lines, so citizens late in ledger order never drew. Each citizen's own
  // odds decide; eventCount stays as the count (S.microEvents).

  // BASE POOL
  var base = [
    "enjoyed a calm, uneventful day",
    "spent time at a corner store; routine stop",
    "stepped outside briefly; peaceful moment",
    "noticed minor shifts in everyday neighborhood flow",
    "watched part of a daily sports highlight",
    "took a casual walk through their area"
  ];

  // SEASONAL
  var seasonal = [];
  if (season === "Winter") seasonal.push("moved quietly through a cold evening");
  if (season === "Spring") seasonal.push("noticed seasonal change in the air");
  if (season === "Summer") seasonal.push("took in warm evening weather");
  if (season === "Fall") seasonal.push("adjusted to early autumn atmosphere");

  // WEATHER
  var weatherPool = [];
  if (weather.type === "rain") weatherPool.push("adjusted plans due to light rain");
  if (weather.type === "fog") weatherPool.push("moved more carefully due to fog");
  if (weather.type === "hot") weatherPool.push("took shelter from warm conditions");
  if (weather.type === "cold") weatherPool.push("bundled up against the cold");
  if (weather.type === "wind") weatherPool.push("noted windy conditions during outing");

  // WEATHER MOOD
  var moodPool = [];
  if (weatherMood.primaryMood === "cozy") moodPool.push("enjoyed a cozy indoor moment");
  if (weatherMood.primaryMood === "irritable") moodPool.push("felt a bit restless from the weather");
  if (weatherMood.perfectWeather) moodPool.push("enjoyed the perfect weather outside");
  if ((weatherMood.nostalgiaFactor || 0) > 0.3) moodPool.push("felt a moment of nostalgia");

  // CHAOS
  var chaosPool = (chaos.length > 0)
    ? ["overheard brief talk about recent city events", "felt a slight shift in background mood"]
    : [];

  // SENTIMENT
  var sentimentPool = [];
  if ((dynamics.sentiment || 0) >= 0.3) sentimentPool.push("picked up on a slightly positive city mood");
  if ((dynamics.sentiment || 0) <= -0.3) sentimentPool.push("noticed a subtle tension in the environment");

  // ECON
  var econPool = [];
  if (econMood <= 35) econPool.push("overheard concerns about the economy");
  if (econMood >= 65) econPool.push("sensed optimism in local conversations");

  // Neighborhood pools
  var neighborhoodPool = {
    Temescal: [
      "stopped by a Temescal cafe",
      "noticed the creative energy around Temescal",
      "browsed the Temescal Alley shops"
    ],
    Downtown: [
      "navigated Downtown's busy streets",
      "felt the urban rhythm of the city center",
      "passed through the civic center area"
    ],
    Fruitvale: [
      "enjoyed Fruitvale's community atmosphere",
      "stopped by a familiar Fruitvale spot",
      "appreciated the neighborhood's cultural vibrancy"
    ],
    "Lake Merritt": [
      "took a moment by the lake",
      "watched joggers around Lake Merritt",
      "enjoyed the lakeside greenery"
    ],
    "West Oakland": [
      "noticed West Oakland's industrial character",
      "felt the neighborhood's evolving energy",
      "passed by Victorian homes on the block"
    ],
    Laurel: [
      "appreciated Laurel's quiet streets",
      "enjoyed the residential calm",
      "stopped by a Laurel District shop"
    ],
    Rockridge: [
      "browsed Rockridge's shops briefly",
      "walked under the tree canopy",
      "grabbed something from College Avenue"
    ],
    "Jack London": [
      "felt Jack London's waterfront energy",
      "noticed activity near the estuary",
      "enjoyed the district's evening atmosphere"
    ],
    Uptown: [
      "walked through Uptown's gallery district",
      "noticed the creative scene near the Fox",
      "felt the neighborhood's artistic energy"
    ],
    KONO: [
      "explored KONO's creative corridor",
      "noticed murals along the streets",
      "felt the neighborhood's DIY spirit"
    ],
    Chinatown: [
      "stopped by Chinatown for familiar flavors",
      "appreciated the bustling market energy",
      "noticed the blend of old and new storefronts"
    ],
    "Piedmont Ave": [
      "strolled along Piedmont Avenue",
      "enjoyed the boutique charm",
      "appreciated the leafy residential streets"
    ]
  };

  // Holiday pools
  var holidayPools = {
    Thanksgiving: [
      "noticed Thanksgiving preparations around town",
      "smelled holiday cooking in the air",
      "saw families gathering"
    ],
    Holiday: [
      "noticed holiday decorations everywhere",
      "felt the festive atmosphere",
      "heard holiday music from nearby shops"
    ],
    NewYear: [
      "felt the fresh-start energy of the new year",
      "noticed people making resolutions",
      "enjoyed the optimistic atmosphere"
    ],
    NewYearsEve: [
      "noticed party preparations underway",
      "felt anticipation for the countdown",
      "saw people dressed for celebration"
    ],
    Valentine: [
      "noticed Valentine's displays in windows",
      "saw couples enjoying the day",
      "felt the romantic atmosphere"
    ],
    Halloween: [
      "noticed spooky decorations appearing",
      "saw early costumes being worn",
      "felt the playful autumn spirit"
    ],
    Easter: [
      "noticed spring decorations around",
      "saw families in their Sunday best",
      "felt the seasonal renewal"
    ],
    MothersDay: [
      "saw families treating their mothers",
      "noticed brunch crowds everywhere",
      "felt the family-oriented atmosphere"
    ],
    FathersDay: [
      "saw families out with their dads",
      "noticed barbecue gatherings",
      "felt the family-focused energy"
    ]
  };

  var firstFridayPool = [
    "checked out a First Friday gallery",
    "enjoyed the art walk atmosphere",
    "wandered through open studios",
    "discovered a new local artist",
    "soaked in the creative energy",
    "grabbed food from a First Friday vendor"
  ];

  var creationDayPool = [
    "felt a quiet sense of belonging",
    "reflected on roots in the community",
    "appreciated Oakland's spirit",
    "felt connected to the city's story"
  ];

  var sportsSeasonPools = {
    championship: [
      "felt championship fever everywhere",
      "saw fans celebrating in the streets",
      "heard cheers from nearby bars"
    ],
    playoffs: [
      "followed playoff updates on their phone",
      "felt the city's sports tension",
      "overheard excited sports talk"
    ],
    "post-season": [
      "caught playoff highlights at a cafe",
      "felt the city rooting for the team",
      "noticed playoff energy in the air"
    ],
    "late-season": [
      "followed the pennant race closely",
      "felt the late-season intensity",
      "overheard talk about standings"
    ]
  };

  var culturalActivityPool = (dynamics.culturalActivity || 1) >= 1.4
    ? ["noticed vibrant cultural activity around town", "felt the city's creative pulse", "appreciated the artistic atmosphere"]
    : [];

  var communityPool = (dynamics.communityEngagement || 1) >= 1.3
    ? ["felt welcomed by neighborhood energy", "noticed community members connecting", "appreciated the local camaraderie"]
    : [];

  // v2.6: Previous evening carry-forward
  var prevEvePool = [];
  var prevEve = S.previousEvening;
  if (prevEve) {
    var prevHotspots = prevEve.crowdHotspots || [];
    if (prevHotspots.length > 0) {
      prevEvePool.push("heard " + prevHotspots[0] + " was lively last night");
    }
    if ((prevEve.nightlifeVolume || 0) >= 6) {
      prevEvePool.push("sensed the after-effects of a busy night in the city");
    }
    if (prevEve.eveningSafety === "tense" || prevEve.eveningSafety === "uneasy") {
      prevEvePool.push("noticed extra caution in the neighborhood today");
    }
    if (prevEve.eveningSafety === "celebratory" || prevEve.eveningSafety === "festive-crowded") {
      prevEvePool.push("caught lingering festive energy from last night");
    }
    if (prevEve.eveningSports && prevEve.eveningSports !== "(none)") {
      prevEvePool.push("overheard sports talk from last night's game");
    }
    if (prevEve.famousNames && prevEve.famousNames.length > 0) {
      prevEvePool.push("heard someone spotted a celebrity in town last night");
    }
    // engine.32 T8 — the specific city event reaches ambient texture too
    var prevCityEvs = prevEve.cityEvents || [];
    if (prevCityEvs.length > 0 && prevCityEvs[0] && prevCityEvs[0].name) {
      prevEvePool.push("heard about " + prevCityEvs[0].name + " from last night");
      if (prevCityEvs.length > 1 && prevCityEvs[1] && prevCityEvs[1].name) {
        prevEvePool.push("caught talk of " + prevCityEvs[1].name + (prevCityEvs[1].neighborhood ? " in " + prevCityEvs[1].neighborhood : ""));
      }
    }
  }


  // engine.299 Task 4 (builder 2026-10-18: every event that fires moves a dial). Every line this engine
  // writes carries the dial it moves and which way — by what the line says. Fixed texts are signed here;
  // a hood line takes the hood's own trajectory (S.neighborhoodState, Neighborhood_Map NeighborhoodTrajectory:
  // growth Up / decay Down; steady → no sign, not written); the dynamic lines are signed by their shape. A
  // line with no sign is not written and is counted in S.engine299.noDialBySource. The culture and community
  // lines are signed like the rest (engine.350, 2026-11-18): they kept a bare Cultural (openness +4, out-and-about
  // +3) or Community (sociability +4, warmth +2) — a night out's worth for "noticed vibrant cultural activity
  // around town" (39 and 77 such lines in the stage-54 bench's ten Cycles); their signs were already in the list
  // below and never read. The two world-event presence lines are deliberately
  // unsigned (S.worldEvents holds good news too; presence is not a direction — codex 2026-10-18 Task 3 F1).
  var SIGN_BY_TEXT_ = {
    "enjoyed a calm, uneventful day": "dial:composure:up",
    "spent time at a corner store; routine stop": "dial:composure:up",
    "stepped outside briefly; peaceful moment": "dial:composure:up",
    "noticed minor shifts in everyday neighborhood flow": "dial:openness:up",
    "watched part of a daily sports highlight": "dial:fandom:up",
    "took a casual walk through their area": "dial:outabout:up",
    "moved quietly through a cold evening": "dial:outabout:down",
    "noticed seasonal change in the air": "dial:openness:up",
    "took in warm evening weather": "dial:outabout:up",
    "adjusted to early autumn atmosphere": "dial:composure:up",
    "adjusted plans due to light rain": "dial:outabout:down",
    "moved more carefully due to fog": "dial:outabout:down",
    "took shelter from warm conditions": "dial:outabout:down",
    "bundled up against the cold": "dial:outabout:down",
    "noted windy conditions during outing": "dial:outabout:down",
    "enjoyed a cozy indoor moment": "dial:composure:up",
    "felt a bit restless from the weather": "dial:composure:down",
    "enjoyed the perfect weather outside": "dial:outabout:up",
    "felt a moment of nostalgia": "dial:warmth:up",
    "picked up on a slightly positive city mood": "dial:composure:up",
    "noticed a subtle tension in the environment": "dial:composure:down",
    "overheard concerns about the economy": "dial:composure:down",
    "sensed optimism in local conversations": "dial:composure:up",
    "noticed vibrant cultural activity around town": "dial:openness:up",
    "felt the city's creative pulse": "dial:openness:up",
    "appreciated the artistic atmosphere": "dial:openness:up",
    "felt welcomed by neighborhood energy": "dial:sociability:up",
    "noticed community members connecting": "dial:sociability:up",
    "appreciated the local camaraderie": "dial:sociability:up",
    "checked out a First Friday gallery": "dial:sociability:up",
    "enjoyed the art walk atmosphere": "dial:sociability:up",
    "wandered through open studios": "dial:sociability:up",
    "discovered a new local artist": "dial:openness:up",
    "soaked in the creative energy": "dial:openness:up",
    "grabbed food from a First Friday vendor": "dial:outabout:up",
    "felt a quiet sense of belonging": "dial:warmth:up",
    "reflected on roots in the community": "dial:warmth:up",
    "appreciated Oakland's spirit": "dial:warmth:up",
    "felt connected to the city's story": "dial:warmth:up",
    "felt championship fever everywhere": "dial:fandom:up",
    "saw fans celebrating in the streets": "dial:fandom:up",
    "heard cheers from nearby bars": "dial:fandom:up",
    "followed playoff updates on their phone": "dial:fandom:up",
    "felt the city's sports tension": "dial:fandom:up",
    "overheard excited sports talk": "dial:fandom:up",
    "caught playoff highlights at a cafe": "dial:fandom:up",
    "felt the city rooting for the team": "dial:fandom:up",
    "noticed playoff energy in the air": "dial:fandom:up",
    "followed the pennant race closely": "dial:fandom:up",
    "felt the late-season intensity": "dial:fandom:up",
    "overheard talk about standings": "dial:fandom:up",
    "noticed Thanksgiving preparations around town": "dial:family:up",
    "smelled holiday cooking in the air": "dial:warmth:up",
    "saw families gathering": "dial:family:up",
    "noticed holiday decorations everywhere": "dial:outabout:up",
    "felt the festive atmosphere": "dial:warmth:up",
    "heard holiday music from nearby shops": "dial:warmth:up",
    "felt the fresh-start energy of the new year": "dial:drive:up",
    "noticed people making resolutions": "dial:drive:up",
    "enjoyed the optimistic atmosphere": "dial:composure:up",
    "noticed party preparations underway": "dial:sociability:up",
    "felt anticipation for the countdown": "dial:openness:up",
    "saw people dressed for celebration": "dial:sociability:up",
    "noticed Valentine's displays in windows": "dial:outabout:up",
    "saw couples enjoying the day": "dial:warmth:up",
    "felt the romantic atmosphere": "dial:warmth:up",
    "noticed spooky decorations appearing": "dial:outabout:up",
    "saw early costumes being worn": "dial:openness:up",
    "felt the playful autumn spirit": "dial:openness:up",
    "noticed spring decorations around": "dial:outabout:up",
    "saw families in their Sunday best": "dial:warmth:up",
    "felt the seasonal renewal": "dial:openness:up",
    "saw families treating their mothers": "dial:family:up",
    "noticed brunch crowds everywhere": "dial:outabout:up",
    "felt the family-oriented atmosphere": "dial:family:up",
    "saw families out with their dads": "dial:family:up",
    "noticed barbecue gatherings": "dial:sociability:up",
    "felt the family-focused energy": "dial:family:up"
  };
  function hoodSign_(hood) {
    var st = (S.neighborhoodState && hood) ? S.neighborhoodState[hood] : null;
    var traj = String((st && st.trajectory) || '').toLowerCase();
    return traj === 'growth' ? 'dial:outabout:up' : (traj === 'decay' ? 'dial:outabout:down' : null);
  }
  function signFor_(text, hood) {
    if (SIGN_BY_TEXT_.hasOwnProperty(text)) return SIGN_BY_TEXT_[text];
    var nArr = hood ? neighborhoodPool[hood] : null;
    if (nArr && nArr.indexOf(text) >= 0) return hoodSign_(hood);
    if (/ was lively last night$/.test(text)) return 'dial:outabout:up';
    if (/^sensed the after-effects of a busy night/.test(text)) return 'dial:outabout:down';
    if (/^felt the creative buzz of /.test(text)) return 'dial:openness:up';
    if (/^felt warmth from /.test(text)) return 'dial:warmth:up';
    if (/^picked up on unease specific to /.test(text)) return 'dial:composure:down';
    if (/upbeat neighborhood mood$/.test(text)) return 'dial:composure:up';
    if (/^moved through fog that had settled over /.test(text)) return 'dial:outabout:down';
    // the 'running warmer' / 'cool pocket' microclimate lines are observations with no reaction in the text — unsigned, not written (codex 2026-10-18)
    return null;
  }
  function gradedKind_(kind, sign) {
    var m = /^dial:([a-z]+):(up|down)$/.exec(sign || '');
    if (!m) return '';
    return kind + '-' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + '-' + (m[2] === 'up' ? 'Up' : 'Down') + '-S';
  }
  var KIND_HAS_DELTAS_ = {};   // engine.350: no kind this engine writes keeps a bare tag (Community and Cultural did until 2026-11-18)

  // Build basePool
  var basePool = base
    .concat(seasonal, weatherPool, moodPool, chaosPool, sentimentPool, econPool, culturalActivityPool, communityPool, prevEvePool);

  if (holiday !== "none" && holidayPools[holiday]) basePool = basePool.concat(holidayPools[holiday]);
  if (isFirstFriday) basePool = basePool.concat(firstFridayPool);
  if (isCreationDay) basePool = basePool.concat(creationDayPool);
  if (sportsSeason !== "off-season" && sportsSeasonPools[sportsSeason]) basePool = basePool.concat(sportsSeasonPools[sportsSeason]);

  var artsNeighborhoods = hoodNamesWithScene_(ctx, 'arts'); // engine.148 P3 — Neighborhood_Map.Scenes

  // Fast tag lookup using indexOf (ES5 compatible)
  var holidayPoolArr = (holiday !== "none" && holidayPools[holiday]) ? holidayPools[holiday] : [];
  var sportsPoolArr = (sportsSeason !== "off-season" && sportsSeasonPools[sportsSeason]) ? sportsSeasonPools[sportsSeason] : [];

  // engine.299 Task 13 (agy + review 2026-10-18, SIM_DOCTRINE §1): PREFER a line no one in the city has drawn this
  // Cycle, and when every line in this citizen's pool is taken, ACCEPT A REPEAT — never return nothing. The old rule
  // returned null once each text had been used citywide, which capped this engine at the count of distinct lines (a
  // quota in disguise) and starved citizens late in ledger order. Each citizen draws once, so variety is a citywide
  // preference, not a per-citizen key.
  var usedGlobalObj = Object.create(null);
  var usedCountObj = Object.create(null);    // how many times each line was drawn this Cycle (1 once first used)

  function uniquePickGlobal_(pool) {
    if (!pool.length) return null;

    var maxSpins = Math.min(16, pool.length * 2);
    for (var s = 0; s < maxSpins; s++) {
      var cand = pickOne(pool);
      var key = cycle + "|" + cand;
      if (!usedGlobalObj[key]) {
        usedGlobalObj[key] = true; usedCountObj[key] = 1;
        return cand;
      }
    }

    // deterministic scan for an unused line
    for (var i = 0; i < pool.length; i++) {
      var cand2 = pool[i];
      var key2 = cycle + "|" + cand2;
      if (!usedGlobalObj[key2]) {
        usedGlobalObj[key2] = true; usedCountObj[key2] = 1;
        return cand2;
      }
    }

    // every line taken this Cycle: repeat the LEAST-used line (ties broken by the draw) — a repeat, never nothing
    var least = null, leastN = Infinity, ties = [];
    for (var j = 0; j < pool.length; j++) {
      var n = usedCountObj[cycle + "|" + pool[j]] || 0;
      if (n < leastN) { leastN = n; ties = [pool[j]]; } else if (n === leastN) ties.push(pool[j]);
    }
    least = pickOne(ties);
    usedCountObj[cycle + "|" + least] = leastN + 1;
    return least;
  }

  // Batch logs (schema-safe 7 cols)
  var logRows = [];

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];

    var tier = Number(row[iTier] || 0);
    var mode = (row[iClock] || "ENGINE").toString().trim().toUpperCase();

    var isUNIFlag = (iUNI >= 0) ? (row[iUNI] || "").toString().trim().toLowerCase().startsWith("y") : false;
    var isMEDFlag = (iMED >= 0) ? (row[iMED] || "").toString().trim().toLowerCase().startsWith("y") : false;
    var isCIVFlag = (iCIV >= 0) ? (row[iCIV] || "").toString().trim().toLowerCase().startsWith("y") : false;

    var popId = (row[iPopID] || "").toString();
    var neighborhood = (iNeighborhood >= 0) ? (row[iNeighborhood] || "").toString() : "";

    if (mode !== "ENGINE") continue;
    if (isUNIFlag || isMEDFlag || isCIVFlag) continue;
    if (!popId) continue;
    // engine.67 step 3 (S325 matrix): this generator had NO Status check — a
    // deceased citizen whose ClockMode stayed ENGINE could keep drawing daily
    // texture. Deceased/inactive/traded/pending draw nothing.
    if (iStatus >= 0) {
      var stLc = (row[iStatus] || "").toString().trim().toLowerCase();
      if (stLc === "deceased" || stLc === "inactive" || stLc === "traded" || stLc === "pending") continue;
      if (typeof careGroupOf_ === 'function' && careGroupOf_(stLc, ctx.summary && ctx.summary.careRule) !== 'none') continue; // engine.393 W3: in care or custody, only their own lines this week
    }
    // engine.413 Leg 1: a child under 5 draws no micro event of their own (before the row's draw).
    if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, row, header)) continue;
    // engine.413 Leg 2: a citizen under 18 draws no micro event from this adult pool; their own week is the youth engine's.
    if (Number(ctx && ctx.config && ctx.config.youthTextureOnlyOn) === 1 && rowUnderAdultTextureAge_(ctx, row, header)) continue;

    // v2.5: Tiered probability — tier 1-2 get micro-events at lower rate
    // Tier 1-2: named characters, lower chance (they get events from other engines)
    // Tier 3-4: generic citizens, standard chance (micro-events are their main texture)
    var chance;
    if (tier <= 1) chance = 0.50;
    else if (tier === 2) chance = 0.25;
    else chance = 0.10;

    // CATCH-UP: Boost chance for citizens with thin LifeHistory
    var existingLife = row[iLife] ? row[iLife].toString() : "";
    var lineCount = existingLife ? existingLife.split("\n").length : 0;
    if (lineCount <= 2) chance *= 5;
    else if (lineCount <= 5) chance *= 3;
    else if (lineCount <= 10) chance *= 1.5;

    if (weather.impact >= 1.3) chance += 0.01;
    if (weatherMood.comfortIndex && weatherMood.comfortIndex < 0.35) chance += 0.01;

    if ((dynamics.sentiment || 0) <= -0.3) chance += 0.01;
    if ((dynamics.sentiment || 0) >= 0.3) chance += 0.005;

    if (econMood <= 35 || econMood >= 65) chance += 0.005;
    if (chaos.length > 0) chance += 0.015;

    if (holidayPriority === "major") chance += 0.015;
    else if (holidayPriority === "oakland") chance += 0.015;
    else if (holidayPriority === "cultural") chance += 0.012;
    else if (holidayPriority === "minor") chance += 0.008;

    if (isFirstFriday) {
      chance += 0.012;
      if (artsNeighborhoods.indexOf(neighborhood) >= 0) chance += 0.01;
    }

    if (isCreationDay) chance += 0.008;

    if (sportsSeason === "championship") chance += 0.012;
    else if (sportsSeason === "playoffs" || sportsSeason === "post-season") chance += 0.008;

    if ((dynamics.culturalActivity || 1) >= 1.4) chance += 0.008;
    if ((dynamics.communityEngagement || 1) >= 1.3) chance += 0.005;

    // engine.32 T5 — Out-and-About dial scales ambient-event frequency (0.5..1.5).
    // null bands (no DialState — pre-deploy / unseeded) -> base rates unchanged.
    var dialBands = getCitizenDialBands_(ctx, popId, iDialState >= 0 ? (row[iDialState] || "") : "");
    if (dialBands) chance *= dialBands.mult.outabout;

    if (chance > 0.12) chance = 0.12;
    if (!hit(chance)) continue;

    var pool = basePool.slice();
    if (neighborhood && neighborhoodPool[neighborhood]) pool = pool.concat(neighborhoodPool[neighborhood]);

    // v2.6: Neighborhood dynamics awareness
    if (neighborhood && typeof getNeighborhoodDynamics_ === 'function') {
      var nhDyn = getNeighborhoodDynamics_(ctx, neighborhood);
      if (nhDyn) {
        if ((nhDyn.nightlife || 1) >= 1.4 && artsNeighborhoods.indexOf(neighborhood) >= 0) {
          pool.push("felt the creative buzz of " + neighborhood + "'s nightlife");
        }
        if ((nhDyn.communityEngagement || 1) >= 1.4) {
          pool.push("felt warmth from " + neighborhood + "'s community connections");
        }
        if ((nhDyn.sentiment || 0) <= -0.3) {
          pool.push("picked up on unease specific to " + neighborhood);
        }
        if ((nhDyn.sentiment || 0) >= 0.4) {
          pool.push("felt " + neighborhood + "'s upbeat neighborhood mood");
        }
      }
    }

    // engine.33 T7 — hood microclimate texture when it diverges from the
    // citywide read (applyWeatherModel PART 6). Static weatherPool above
    // stays the citywide fallback; unknown hood -> no entries. Since engine.374
    // each WeatherZone draws its own week, so a >=4°F gap from the city comes
    // in ordinary weeks too (C121 bench: Rockridge 52°F vs the city's 56°F).
    var nhW = (S.neighborhoodWeather && neighborhood) ? S.neighborhoodWeather[neighborhood] : null;
    if (nhW) {
      if (nhW.type === "fog" && weather.type !== "fog") {
        pool.push("moved through fog that had settled over " + neighborhood);
      }
      if (nhW.temp !== undefined && weather.temp !== undefined) {
        var nhTempGap = nhW.temp - weather.temp;
        if (nhTempGap >= 4) pool.push("noticed " + neighborhood + " running warmer than the rest of the city");
        else if (nhTempGap <= -4) pool.push("felt the cool pocket " + neighborhood + " keeps");
      }
    }

    var pick = uniquePickGlobal_(pool);
    if (!pick) continue;

    // Tag (fast) - using indexOf for ES5 compatibility
    var tag = "Background";

    var nPoolArr = neighborhood ? neighborhoodPool[neighborhood] : null;
    if (nPoolArr && nPoolArr.indexOf(pick) >= 0) tag = "Neighborhood";
    else if (firstFridayPool.indexOf(pick) >= 0) tag = "FirstFriday";
    else if (creationDayPool.indexOf(pick) >= 0) tag = "CreationDay";
    else if (holidayPoolArr.indexOf(pick) >= 0) tag = "Holiday";
    else if (sportsPoolArr.indexOf(pick) >= 0) tag = "Sports";
    else if (culturalActivityPool.indexOf(pick) >= 0) tag = "Cultural";
    else if (communityPool.indexOf(pick) >= 0) tag = "Community";
    else if (prevEvePool.indexOf(pick) >= 0) tag = "PrevEvening";

    // engine.299: admission — graded tag or no line (before any write).
    if (!KIND_HAS_DELTAS_[tag]) {
      var gTag = gradedKind_(tag, signFor_(pick, neighborhood));
      if (!gTag) {
        S.engine299 = S.engine299 || { noDial: 0, noDialBySource: {} };
        S.engine299.noDial++;
        var gKey = 'generateGenericCitizenMicroEvent:' + tag;
        S.engine299.noDialBySource[gKey] = (S.engine299.noDialBySource[gKey] || 0) + 1;
        continue;
      }
      tag = gTag;
    }

    var stamp = inWorldStamp_(ctx);
    var line = stamp + " — [" + tag + "] " + pick;

    var existing = row[iLife] ? row[iLife].toString() : "";
    row[iLife] = existing ? existing + "\n" + line : line;

    if (iLastUpd >= 0) row[iLastUpd] = stamp;  // infrastructure.22: in-world, not wall-clock

    logRows.push([
      inWorldStamp_(ctx),
      popId,
      '',
      tag,            // engine.299: the log carries the written tag (was a bare "Micro-Event" whatever the cell said)
      pick,
      '',
      cycle
    ]);

    rows[r] = row;

    // engine.33 — emit-time neighborhood pulse (public-footprint micro-events
    // move neighborhood metrics; fold at phase08 v3NeighborhoodWriter).
    if (typeof recordPulse_ === 'function') recordPulse_(S, neighborhood, tag, null, pick);

    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
    eventCount++;
  }

  // Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  if (eventCount > 0) {
    ctx.ledger.dirty = true;
  }

  // v2.7: flush batched logs via Phase 10 executor.
  if (logRows.length > 0) {
    queueBatchAppendIntent_(ctx, 'LifeHistory_Log', logRows,
      'micro-event log entries', 'events', 200);
  }

  S.microEvents = eventCount;
  ctx.summary = S;
}


/**
 * ============================================================================
 * GENERIC CITIZEN MICRO-EVENTS REFERENCE
 * ============================================================================
 *
 * Target: All ENGINE citizens (NOT UNI/MED/CIV). Tier 1-2 at lower rate, tier 3-4 standard.
 * Limit: 12 events per cycle
 *
 * BASE CHANCE: 0.03 (3%)
 *
 * CHANCE MODIFIERS:
 * - Weather impact ≥1.3: +0.01
 * - Low comfort index: +0.01
 * - Negative sentiment: +0.01
 * - Positive sentiment: +0.005
 * - Economic extremes: +0.005
 * - Chaos events: +0.015
 *
 * CALENDAR MODIFIERS (v2.2+):
 *
 * | Factor | Effect |
 * |--------|--------|
 * | Major holiday | +0.015 |
 * | Oakland holiday | +0.015 |
 * | Cultural holiday | +0.012 |
 * | Minor holiday | +0.008 |
 * | First Friday | +0.012 |
 * | FF arts neighborhood | +0.01 additional |
 * | Creation Day | +0.008 |
 * | Championship | +0.012 |
 * | Playoffs | +0.008 |
 * | High cultural activity | +0.008 |
 * | High community engagement | +0.005 |
 *
 * CHANCE CAP: 0.12 (raised from 0.10)
 *
 * NEIGHBORHOODS (12):
 * - Temescal, Downtown, Fruitvale, Lake Merritt
 * - West Oakland, Laurel, Rockridge, Jack London
 * - Uptown, KONO, Chinatown, Piedmont Ave
 *
 * ARTS NEIGHBORHOODS (First Friday bonus):
 * - Uptown, KONO, Temescal, Jack London
 *
 * EVENT TAGS:
 * - Background (default)
 * - Neighborhood
 * - Holiday, FirstFriday, CreationDay, Sports
 * - Cultural, Community
 *
 * HOLIDAY POOLS: 20 holidays with 3 events each
 *
 * v2.4 ENHANCEMENTS:
 * - Deterministic RNG via mulberry32_ (optional ctx.rng or ctx.config.rngSeed)
 * - Batch logging via setValues() instead of appendRow()
 * - Global per-cycle uniqueness (no duplicate events in same cycle)
 * - Cached neighborhood Sets (O(1) tag lookup)
 * - Defensive null checks for ctx.summary
 *
 * ============================================================================
 */
