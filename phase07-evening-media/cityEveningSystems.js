/**
 * ============================================================================
 * buildCityEveningSystems_ v2.3 (refactor-safe)
 * ============================================================================
 *
 * World-aware evening systems with GodWorld Calendar integration.
 *
 * v2.3 Changes:
 * - Flexible header lookup for World_Population (case-insensitive)
 * - Table-driven modifiers instead of long if-chains
 * - Crowd map generated from neighborhoods array (prevents drift)
 * - Uses trafficDyn baseline modifier
 * - Guard for missing ctx.summary
 * - ES5 compatible
 *
 * v2.2 Enhancements:
 * - Expanded to 12 Oakland neighborhoods
 * - GodWorld Calendar integration (30+ holidays)
 * - Holiday-specific traffic patterns
 * - Holiday-specific nightlife volume modifiers
 * - Holiday-specific crowd distribution
 * - First Friday arts district surge
 * - Creation Day community gathering
 * - Sports season effects
 * - Calendar context in output
 *
 * Calculates:
 * - nightShiftLoad
 * - eveningTraffic
 * - eveningSafety
 * - weatherImpact
 * - crowdMap (Oakland neighborhoods)
 *
 * ============================================================================
 */

function buildCityEveningSystems_(ctx) {

  // Guard for missing ctx.summary
  var S = ctx.summary || (ctx.summary = {});

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var season = S.season;
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || {};
  var sentiment = dynamics.sentiment || 0;
  var publicSpace = dynamics.publicSpaces || 1;
  var trafficDyn = dynamics.traffic || 1;
  var culturalActivity = dynamics.culturalActivity || 1;
  var communityEngagement = dynamics.communityEngagement || 1;
  var econMood = S.economicMood || 50;

  var nightlife = S.nightlife || {};
  var sports = S.eveningSports || "";
  var cityEvents = S.cityEvents || [];
  var cityEventDetails = S.cityEventDetails || [];

  // CALENDAR CONTEXT
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = !!S.isFirstFriday;
  var isCreationDay = !!S.isCreationDay;
  var sportsSeason = S.sportsSeason || "off-season";

  // engine.99 Cohort 2 — core-sim hoods from Neighborhood_Map CoreSimRank (ADR-0016)
  var neighborhoods = getCoreSimNeighborhoods_(ctx);

  // ═══════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  // Flexible header lookup with case-insensitive fallback
  function headerIndexFlexible_(header, candidates) {
    var i, j, lower, target, idx;
    // Exact match first
    for (i = 0; i < candidates.length; i++) {
      for (j = 0; j < header.length; j++) {
        if (header[j] === candidates[i]) return j;
      }
    }
    // Case-insensitive fallback
    lower = [];
    for (i = 0; i < header.length; i++) {
      lower[i] = (header[i] || "").toString().toLowerCase();
    }
    for (i = 0; i < candidates.length; i++) {
      target = candidates[i].toLowerCase();
      for (j = 0; j < lower.length; j++) {
        if (lower[j] === target) return j;
      }
    }
    return -1;
  }

  function addModifiers_(score, map, key) {
    if (!map || !key) return score;
    return score + (map[key] || 0);
  }

  function applyCrowdBoosts_(crowd, boosts) {
    if (!boosts) return;
    for (var i = 0; i < boosts.length; i++) {
      var pair = boosts[i];
      var n = pair[0], d = pair[1];
      if (crowd[n] !== undefined) crowd[n] += d;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // NIGHT SHIFT LOAD
  // ═══════════════════════════════════════════════════════════════════════════
  var nightShiftLoad = 0;
  var wp = ctx.ss.getSheetByName('World_Population');

  if (wp) {
    var lastCol = wp.getLastColumn();
    if (lastCol > 0) {
      var header = wp.getRange(1, 1, 1, lastCol).getValues()[0] || [];
      var row = wp.getRange(2, 1, 1, lastCol).getValues()[0] || [];

      var iTotal = headerIndexFlexible_(header, ["totalPopulation", "TotalPopulation", "PopulationTotal"]);
      var iEmp = headerIndexFlexible_(header, ["employmentRate", "EmploymentRate", "employment_rate"]);

      var totalPop = iTotal >= 0 ? Number(row[iTotal] || 0) : 0;
      var empRate = iEmp >= 0 ? Number(row[iEmp] || 0) : 0;

      var activeWorkers = Math.round(totalPop * empRate);

      var nightRate = 0.12;
      if (season === "Winter") nightRate += 0.01;
      if (weather.impact >= 1.3) nightRate -= 0.02;
      if (econMood <= 35) nightRate -= 0.01;
      if (econMood >= 65) nightRate += 0.01;

      // Holiday adjustments
      if (holiday === "Thanksgiving" || holiday === "Holiday") nightRate -= 0.03;
      if (holiday === "NewYearsEve") nightRate += 0.02;

      nightShiftLoad = Math.max(0, Math.round(activeWorkers * nightRate));
    }
  }

  S.nightShiftLoad = nightShiftLoad;

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENING TRAFFIC SCORE + LABEL
  // ═══════════════════════════════════════════════════════════════════════════
  var trafficScore = 0;

  var barCount = nightlife.spots ? nightlife.spots.length : 0;

  trafficScore += cityEvents.length * 2;
  if (sports && sports !== "(none)") trafficScore += 3;
  trafficScore += barCount;

  if (publicSpace >= 1.3) trafficScore += 2;
  if (trafficDyn >= 1.3) trafficScore += 1;
  if (trafficDyn <= 0.8) trafficScore -= 1;

  if (chaos.length >= 3) trafficScore += 2;

  if (weather.impact >= 1.3) trafficScore -= 2;
  if (weatherMood.comfortIndex && weatherMood.comfortIndex < 0.3) trafficScore -= 1;

  if (econMood >= 65) trafficScore += 1;
  if (econMood <= 35) trafficScore -= 1;

  if (sentiment >= 0.3) trafficScore += 1;
  if (sentiment <= -0.3) trafficScore -= 1;

  // Table-driven holiday modifiers
  var TRAFFIC_HOLIDAY = {
    NewYearsEve: 5,
    Halloween: 3
  };
  var TRAFFIC_QUIET = { Thanksgiving: -2, Holiday: -2, Easter: -2 };

  trafficScore = addModifiers_(trafficScore, TRAFFIC_HOLIDAY, holiday);
  trafficScore = addModifiers_(trafficScore, TRAFFIC_QUIET, holiday);

  if (isFirstFriday) trafficScore += 3;
  if (isCreationDay) trafficScore += 2;

  // engine.204/205: a game week's band, not the phase word (top/high carry the old +4/+3)
  var sportsCityEv = S.sportsCity || {};
  if (sportsCityEv.band === "top") trafficScore += 4;
  else if (sportsCityEv.band === "high") trafficScore += 3;

  var eveningTraffic = "light";
  if (trafficScore >= 10) eveningTraffic = "gridlock";
  else if (trafficScore >= 8) eveningTraffic = "heavy";
  else if (trafficScore >= 4) eveningTraffic = "moderate";

  S.eveningTraffic = eveningTraffic;

  // ═══════════════════════════════════════════════════════════════════════════
  // WEATHER IMPACT
  // ═══════════════════════════════════════════════════════════════════════════
  S.weatherImpact = weather.impact || 1;
  S.weatherType = weather.type || "clear";

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENING VOLUME SCORE (0–10) — local; drives the crowd map and volumeScore
  // ═══════════════════════════════════════════════════════════════════════════
  var volume = 4;

  volume += cityEvents.length;
  if (sports && sports !== "(none)") volume += 2;
  volume += barCount;

  if (eveningTraffic === "heavy" || eveningTraffic === "gridlock") volume += 2;
  if (publicSpace >= 1.4) volume += 2;

  if (sentiment >= 0.3) volume += 1;
  if (sentiment <= -0.3) volume -= 2;

  if (econMood >= 65) volume += 1;
  if (econMood <= 35) volume -= 1;

  if (weather.impact >= 1.3) volume -= 2;
  if (weatherMood.perfectWeather) volume += 1;
  if (chaos.length >= 3) volume -= 2;

  if (season === "Summer") volume += 1;
  if (season === "Winter") volume -= 1;

  // Table-driven volume modifiers
  var VOLUME_HOLIDAY = {
    NewYearsEve: 4,
    Halloween: 3
  };
  var VOLUME_QUIET = {
    Thanksgiving: -2,
    Holiday: -1,
    Easter: -2,
    MothersDay: -1,
    FathersDay: -1
  };

  volume = addModifiers_(volume, VOLUME_HOLIDAY, holiday);
  volume = addModifiers_(volume, VOLUME_QUIET, holiday);

  if (isFirstFriday) volume += 2;
  if (isCreationDay) volume += 1;

  if (sportsCityEv.band === "top") volume += 3;           // engine.204/205: by band
  else if (sportsCityEv.band === "high") volume += 2;

  if (culturalActivity >= 1.4) volume += 1;

  volume = clamp(volume, 0, 10);
  // engine.387: this score stays local (crowd map below, volumeScore). S.nightlifeVolume is the
  // nightlife object's own number (buildNightLife.js), the one the vibe, food and streaming read.

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENING SAFETY ATMOSPHERE
  // ═══════════════════════════════════════════════════════════════════════════
  var safety = "calm";

  if (chaos.length >= 3) safety = "tense";
  if (S.shockFlag === "shock-flag") safety = "tense";
  if (S.civicLoad === "load-strain") safety = "tense";
  if (sentiment <= -0.4) safety = "uneasy";

  if (safety === "calm" && S.civicLoad === "minor-variance") safety = "normal";
  if (safety === "calm" && econMood <= 35) safety = "cautious";

  if (holiday === "NewYearsEve" || holiday === "Halloween") {
    if (safety === "calm" || safety === "normal") safety = "festive-crowded";
  }
  if (isFirstFriday) {
    if (safety === "calm") safety = "art-walk-energy";
  }

  S.eveningSafety = safety;

  // ═══════════════════════════════════════════════════════════════════════════
  // CROWD DISTRIBUTION MAP (generated from neighborhoods array)
  // ═══════════════════════════════════════════════════════════════════════════
  var crowd = {};
  for (var ni = 0; ni < neighborhoods.length; ni++) {
    crowd[neighborhoods[ni]] = 1;
  }

  // engine.240 (2026-09-19, SIM_DOCTRINE §17): the crowd map reads canon, not named hoods. It had
  // Downtown as an evening district (canon: "thinner after dark than Uptown or Jack London"), a bust
  // sending crowds to Fruitvale / West Oakland, community engagement always in West Oakland /
  // Fruitvale, chaos emptying Downtown into Fruitvale / Laurel / Piedmont Ave. Now:
  //   evening districts = EmployerCharacter 'nightlife' (S.neighborhoodState, Neighborhood_Map);
  //   arts crowds = the authored 'arts' Scene; weather = the authored WeatherZone (waterfront / lake
  //   are outdoors; urban core / corridor are indoors); sports = the sports zones; economy / chaos /
  //   engagement = the hoods that carry them this cycle (neighborhoodEconomies, the world events'
  //   own hoods, neighborhoodDynamics).
  var nsC = S.neighborhoodState || {};
  var byLabel = function(label) { var out = []; for (var h in crowd) if (crowd.hasOwnProperty(h) && nsC[h] && nsC[h].employerCharacter === label) out.push(h); return out; };
  var byZone = function(zones) {
    var out = [];
    if (!S.canonHoods || !S.canonHoods.weatherZone) return out;
    for (var h in crowd) if (crowd.hasOwnProperty(h) && zones.indexOf(S.canonHoods.weatherZone[h]) >= 0) out.push(h);
    return out;
  };
  var bump = function(hoods, n) { for (var i = 0; i < hoods.length; i++) if (crowd[hoods[i]] !== undefined) crowd[hoods[i]] += n; };
  var topBy = function(map, field, dir, k) {
    var rows = [];
    for (var h in map) if (map.hasOwnProperty(h) && map[h] && isFinite(Number(map[h][field])) && crowd[h] !== undefined) rows.push([h, Number(map[h][field])]);
    rows.sort(function(x, y) { return dir > 0 ? y[1] - x[1] : x[1] - y[1]; });
    var out = []; for (var i = 0; i < rows.length && i < k; i++) out.push(rows[i][0]); return out;
  };
  var eveningHoods = byLabel('nightlife');
  var artsHoods = (S.canonHoods && S.canonHoods.scenes && typeof hoodNamesWithScene_ === 'function') ? hoodNamesWithScene_(ctx, 'arts') : [];
  var sportsHoods0 = (S.sportsZones && S.sportsZones.length) ? S.sportsZones
    : (typeof primarySportsZone_ === 'function' ? [primarySportsZone_({})] : []);

  // Baseline: the evening districts
  bump(eveningHoods, 1);

  // engine.148 P3: holiday / First Friday / Creation Day crowd draws are
  // Neighborhood_Map.Scenes tags (`<Holiday>:weight`, `FirstFriday:n`,
  // `CreationDay:n`) — the hood table left ten hoods with no draw at all.
  if (holiday && holiday !== "none") applyCrowdBoosts_(crowd, hoodsWithScene_(ctx, holiday));

  if (isFirstFriday) applyCrowdBoosts_(crowd, hoodsWithScene_(ctx, 'FirstFriday'));

  if (isCreationDay) applyCrowdBoosts_(crowd, hoodsWithScene_(ctx, 'CreationDay'));

  // engine.204/205: the evening districts fill on a big game week, home or away (watch
  // parties); the stadium's own crowd is the home volume further down
  if (sportsCityEv.band === "top") bump(eveningHoods, 2);
  else if (sportsCityEv.band === "high") bump(eveningHoods, 1);

  // Event-driven distribution (details)
  for (var ei = 0; ei < cityEventDetails.length; ei++) {
    var evDetail = cityEventDetails[ei];
    var evN = evDetail && evDetail.neighborhood;
    if (evN && crowd[evN] !== undefined) crowd[evN] += 2;
  }

  // Fallback string events
  for (var si = 0; si < cityEvents.length; si++) {
    var ev = cityEvents[si];
    if (typeof ev === "string") {
      for (var sj = 0; sj < neighborhoods.length; sj++) {
        var n = neighborhoods[sj];
        if (ev.indexOf(n) >= 0) crowd[n] += 2;
      }
    }
  }

  // Sports tonight → the sports zones, then the evening districts
  if (sports && sports !== "(none)") {
    bump(sportsHoods0, 2); bump(eveningHoods, 1);
  }

  // Nightlife clusters
  if (nightlife.spotDetails && nightlife.spotDetails.length) {
    for (var nli = 0; nli < nightlife.spotDetails.length; nli++) {
      var spot = nightlife.spotDetails[nli] || {};
      var spotN = spot.neighborhood || "";
      if (crowd[spotN] !== undefined) crowd[spotN] += 1;
    }
  }

  // Volume-based distribution
  if (volume >= 7) { bump(eveningHoods, 2); bump(artsHoods, 1); }
  if (volume >= 9) { bump(byLabel('retail').concat(byLabel('family-retail')), 1); }

  // Weather pushes crowds indoors — off the waterfront and the lake, into the urban core
  if (weather.impact >= 1.3) {
    bump(byZone(['waterfront', 'lake']), -1);
    bump(byZone(['urban-core', 'urban-corridor']), 1);
  }

  // Perfect weather spreads crowds outdoors
  if (weatherMood.perfectWeather) {
    bump(byZone(['lake']), 2);
    bump(byZone(['waterfront']), 1);
  }

  // Chaos: people steer around where it is happening
  if (chaos.length >= 3) {
    var chaosCount = {};
    for (var cci = 0; cci < chaos.length; cci++) { var chn = chaos[cci] && chaos[cci].neighborhood; if (chn) chaosCount[chn] = { c: ((chaosCount[chn] || {}).c || 0) + 1 }; }
    bump(topBy(chaosCount, 'c', 1, 3), -1);
  }

  // Economic effects: where the money is fills up in a boom and thins in a bust
  var econTop = topBy(S.neighborhoodEconomies || {}, 'mood', 1, 3);
  if (econMood >= 65) bump(econTop, 1);
  if (econMood <= 35) bump(econTop, -1);

  // Cultural activity → the arts scene
  if (culturalActivity >= 1.4) bump(artsHoods, 1);

  // Community engagement → the hoods most engaged this cycle
  if (communityEngagement >= 1.4) bump(topBy(S.neighborhoodDynamics || {}, 'communityEngagement', 1, 2), 1);

  // engine.204/205 §2.2: the game-day crowd is at each franchise's own venue, by its home
  // volume (unsigned × venueShare × 10) — an away week puts no one at the stadium. Replaces
  // the S.sportsNeighborhoodEffects loop, which was keyed on the typed HomeNeighborhood.
  var sportsWeeksEv = S.sportsWeek || {};
  for (var swf in sportsWeeksEv) {
    if (!sportsWeeksEv.hasOwnProperty(swf)) continue;
    var swkEv = sportsWeeksEv[swf];
    var homeCrowd = Math.round((Number(swkEv.unsigned) || 0) * (Number(swkEv.venueShare) || 0) * 10);
    if (!(homeCrowd > 0)) continue;
    var swVenue = swkEv.venue || [];
    for (var svi = 0; svi < swVenue.length; svi++) {
      if (!crowd[swVenue[svi]]) crowd[swVenue[svi]] = 0;
      crowd[swVenue[svi]] += homeCrowd;
    }
  }

  // Prevent negatives
  var crowdKeys = Object.keys(crowd);
  for (var ck = 0; ck < crowdKeys.length; ck++) {
    if (crowd[crowdKeys[ck]] < 0) crowd[crowdKeys[ck]] = 0;
  }

  S.crowdMap = crowd;

  // Hotspots (top 3)
  var sortedCrowd = [];
  for (var sk = 0; sk < crowdKeys.length; sk++) {
    sortedCrowd.push([crowdKeys[sk], crowd[crowdKeys[sk]]]);
  }
  sortedCrowd.sort(function(a, b) { return b[1] - a[1]; });
  S.crowdHotspots = [];
  for (var hi = 0; hi < Math.min(3, sortedCrowd.length); hi++) {
    S.crowdHotspots.push(sortedCrowd[hi][0]);
  }

  // Calendar context output
  S.eveningSystemsCalendarContext = {
    holiday: holiday,
    holidayPriority: holidayPriority,
    isFirstFriday: isFirstFriday,
    isCreationDay: isCreationDay,
    sportsSeason: sportsSeason,
    trafficScore: trafficScore,
    volumeScore: volume
  };

  ctx.summary = S;
}


/**
 * ============================================================================
 * EVENING SYSTEMS REFERENCE
 * ============================================================================
 *
 * Outputs:
 * - nightShiftLoad: Active night shift workers
 * - eveningTraffic: light | moderate | heavy | gridlock
 * - eveningSystemsCalendarContext.volumeScore: 0-10 scale (local; S.nightlifeVolume is buildNightLife's, engine.387)
 * - eveningSafety: calm | normal | cautious | uneasy | tense | festive-crowded | celebratory | art-walk-energy
 * - weatherImpact: Weather impact modifier
 * - weatherType: Current weather type
 * - crowdMap: Neighborhood crowd distribution
 * - crowdHotspots: Top 3 busiest neighborhoods
 * - eveningSystemsCalendarContext: Calendar state snapshot
 *
 * Dependencies:
 * - S.season, S.weather, S.weatherMood
 * - S.worldEvents (chaos)
 * - S.cityDynamics (sentiment, publicSpaces, traffic, culturalActivity, communityEngagement)
 * - S.economicMood
 * - S.nightlife, S.eveningSports, S.cityEvents, S.cityEventDetails
 * - S.holiday, S.holidayPriority, S.isFirstFriday, S.isCreationDay, S.sportsSeason
 * - World_Population sheet (totalPopulation, employmentRate)
 *
 * v2.3 Improvements:
 * - Flexible header lookup (case-insensitive fallback)
 * - Table-driven modifiers (easier to maintain)
 * - Crowd map generated from neighborhoods array (prevents drift)
 * - trafficDyn used as baseline modifier
 *
 * ============================================================================
 */
