/**
 * ============================================================================
 * applyWeatherModel_ v3.5 (ES5)
 * ============================================================================
 *
 * Multi-day weather fronts with Markov chain persistence.
 *
 * v3.5 Changes:
 * - Replaced seasonal list picking with multi-day fronts (Markov chain + persistence/decay)
 * - Monthly climate ranges (min/max -> mean + sd) for realistic temp distribution
 * - Added: humidity, windDirection, windSpeed, precipitationIntensity, precipitationType, visibility
 * - Added: S.weatherFrontTracking for front state persistence across cycles
 * - Added: storm_advisory alert
 * - Added: getTransitWeatherModifier_(ctx), getCrimeWeatherModifier_(ctx) adapters
 * - Added: getFrontMediaName_() for narrative output
 * - All existing schema keys preserved (additive, non-breaking)
 *
 * v3.4: ES5 conversion
 * v3.3: Seeded RNG, streak fix, typeComfort fix
 * v3.2: Full holiday calendar integration
 *
 * ============================================================================
 */

// engine.148 P2: zone → micro-climate. Which hood is which zone is sheet truth
// (Neighborhood_Map.WeatherZone, authored geography); this table only says
// what a zone means. An unknown label throws.
// engine.374: fogChance is the zone's marine exposure (drawZoneWeather_);
// tempMod is no longer added on the Cycle path — it is the anchor the
// World_Config band seeds (ENGINE374_CONFIG_SEEDS) were set from.
var WEATHER_ZONES_ = {
  'urban-core':     { tempMod: 2,  fogChance: 0.12, description: 'urban heat island' },
  'urban-corridor': { tempMod: 1,  fogChance: 0.17, description: 'urban corridor' },
  'waterfront':     { tempMod: -1, fogChance: 0.30, description: 'waterfront cool' },
  'bay-fog':        { tempMod: 0,  fogChance: 0.35, description: 'bay fog corridor' },
  'lake':           { tempMod: -1, fogChance: 0.25, description: 'lake effect' },
  'inland':         { tempMod: 1,  fogChance: 0.15, description: 'inland warmth' },
  'moderate':       { tempMod: 0,  fogChance: 0.20, description: 'moderate' },
  'hills':          { tempMod: -2, fogChance: 0.15, description: 'hills cooler' },
  'piedmont-edge':  { tempMod: -1, fogChance: 0.20, description: 'piedmont edge' },
  'valley':         { tempMod: 1,  fogChance: 0.10, description: 'sheltered valley' }
};

function hoodWeatherProfile_(ctx, hood) {
  var zone = getHoodWeatherZone_(ctx, hood);
  var profile = WEATHER_ZONES_[zone];
  if (!profile) throw new Error('hoodWeatherProfile_: Neighborhood_Map.WeatherZone "' + zone + '" for ' + hood + ' is not a zone applyWeatherModel knows (' + Object.keys(WEATHER_ZONES_).join(', ') + ').');
  return profile;
}

/* ───────────────────────────────────────────────────────────────────────────
 * engine.374 — weather by WeatherZone. Each zone draws its own week from the
 * city's: its own seasonal band (World_Config hoodWxLow_<zone> /
 * hoodWxHigh_<zone>, fractions of the city month's band width), its own share
 * of independent variation (hoodWxOwnSpread), and its own sky — marine air
 * reaches a zone by its fogChance × hoodWxFogReach × how near this city week is
 * to a marine week, against one marine roll the whole city shares (the sim's own front table: P(front → MARINE) over
 * P(MARINE → MARINE)), and a zone that fogged last week holds it at the same
 * table's MARINE → MARINE persistence, scaled by its exposure. Rain and storms
 * stay citywide.
 * ─────────────────────────────────────────────────────────────────────────── */

/**
 * The engine.374 dials, read from World_Config (ctx.config) each Cycle.
 * ensureEngine374Config_ seeds missing rows and refuses an invalid one before
 * Phase 1, so a value here is in range; a key absent from ctx.config (a
 * harness or dry run without the sheet) reads its seed — the transitDials_
 * contract (engine.290).
 */
function hoodWeatherDials_(ctx) {
  if (typeof ENGINE374_CONFIG_SEEDS === 'undefined') throw new Error('engine.374: ENGINE374_CONFIG_SEEDS not loaded');
  var cfg = (ctx && ctx.config) || {};
  var out = {};
  for (var i = 0; i < ENGINE374_CONFIG_SEEDS.length; i++) {
    var spec = ENGINE374_CONFIG_SEEDS[i];
    var raw = cfg[spec[0]];
    if (spec[3] === 'string') {   // engine.374 Task 2: a zone list (text) — the sheet's value when it has the shape, else the seed
      out[spec[0]] = (typeof raw === 'string' && raw.trim() !== '' && (!spec[4] || spec[4].test(raw.trim()))) ? raw.trim() : spec[1];
      continue;
    }
    var v = Number(raw);
    out[spec[0]] = (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean' ||
      !isFinite(v) || v < spec[3] || v > spec[4]) ? spec[1] : v;
  }
  return out;
}

/** engine.374: how near a city front is to a marine week, 0..1, off the sim's own transition table. */
function marineAffinity_(front) {
  var row = WEATHER_FRONT_TRANSITIONS[front];
  var ref = WEATHER_FRONT_TRANSITIONS.MARINE.MARINE;
  if (!row || !(ref > 0)) return 0;
  return Math.max(0, Math.min(1, (row.MARINE || 0) / ref));
}

/**
 * engine.374: one WeatherZone's week. Pure — reads only its arguments and
 * draws only from `zr`, the zone's own salted stream.
 *
 * @param {Object} w
 *   city      { temp, type, frontState, frontStrength, visibility } — S.weather
 *   climate   { min, max } — the city's band for the month
 *   season    'Winter' | 'Spring' | 'Summer' | 'Fall'
 *   band      { low, high } — the zone's band edges as fractions of the city band width
 *   fogChance the zone's marine exposure (WEATHER_ZONES_)
 *   fogReach  dial hoodWxFogReach
 *   ownSpread dial hoodWxOwnSpread (0 = the zone moves only with the city; 1 = only on its own)
 *   prev      last Cycle's carried zone state { t, n, f } or null
 *   marineRoll the Cycle's one marine roll, 0..1, shared by every zone
 *             (ctx.rngFor('hood-weather:C<cycle>:marine'))
 * @param {Function} zr — seeded stream for this zone this Cycle
 * @return {Object} { type, temp, visibility, fog, streak, streakType, band: { min, max } }
 */
function drawZoneWeather_(w, zr) {
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function norm() {
    var u = 0, v = 0;
    while (u === 0) u = zr();
    while (v === 0) v = zr();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }
  var city = w.city || {};
  var cMin = Number(w.climate.min), cMax = Number(w.climate.max);
  var width = cMax - cMin;
  var zMin = cMin + Number(w.band.low) * width;
  var zMax = cMax + Number(w.band.high) * width;
  if (!(zMax - zMin >= 2)) {
    throw new Error('engine.374: zone band is ' + Math.round(zMin) + '–' + Math.round(zMax) + '°F (World_Config hoodWxLow_/hoodWxHigh_ leave under 2°F of range)');
  }
  var cMean = (cMin + cMax) / 2, cSd = Math.max(1, width / 6);
  var zMean = (zMin + zMax) / 2, zSd = Math.max(1, (zMax - zMin) / 6);
  var cityTemp = Number(city.temp);
  // no clamp: a HEAT or COLD front puts the city 5-7 sds off its month's middle,
  // and the zone sits as far off its own (a wide inland band runs hotter, a
  // narrow bay band cooler)
  var z = (cityTemp - cMean) / cSd;
  var own = clamp(Number(w.ownSpread), 0, 1);
  var temp = zMean + zSd * (z * Math.sqrt(1 - own * own) + own * norm());

  var front = String(city.frontState || 'CLEAR');
  var cityType = String(city.type || 'clear');
  var strength = clamp(Number(city.frontStrength) || 0.55, 0, 1);
  var wet = (front === 'RAIN' || front === 'STORM' || cityType === 'rain' || cityType === 'snow');
  var aff = marineAffinity_(front);
  var prevFog = !!(w.prev && w.prev.f);

  // exposure: the zone's fog chance on a full marine week; a fogged zone holds its
  // fog at the front table's MARINE → MARINE persistence, scaled by that exposure
  var exposure = clamp(Number(w.fogChance) * Number(w.fogReach), 0, 0.95);
  var pFog = clamp(exposure * aff, 0, 0.95);
  if (prevFog && aff > 0) pFog = pFog + (1 - pFog) * WEATHER_FRONT_TRANSITIONS.MARINE.MARINE * exposure;
  // one marine roll for the whole city this Cycle (w.marineRoll): the layer comes in
  // as far as it comes, so a zone fogs only where the more exposed zones do too,
  // unless it is holding last week's fog
  var marineRoll = Number(w.marineRoll);
  if (!(marineRoll >= 0 && marineRoll < 1)) throw new Error('engine.374: drawZoneWeather_ needs this Cycle\'s marineRoll (0..1)');
  var typeRoll = zr();
  var fog = !wet && marineRoll < pFog;

  // the temperature a different sky makes — the model's own MARINE anomaly, −(2 + 5 × strength)
  var skyDelta = 2 + 5 * strength;
  var type = cityType;
  var visibility = Number(city.visibility) || 10;
  if (fog) {
    type = 'fog';
    visibility = clamp(2 + Math.round((1 - strength) * 4), 1, 6);
    if (cityType !== 'fog') temp -= skyDelta;
  } else if (cityType === 'fog') {
    // the zone sits out of the marine layer: the sky a CLEAR front gives this season
    var clearTypes = (w.season === 'Summer') ? ['clear', 'breeze', 'clear'] : ['clear', 'mild', 'breeze'];
    type = clearTypes[Math.floor(typeRoll * clearTypes.length)];
    visibility = 10;
    temp += skyDelta;
  }
  // heat by the zone's own reading against the city month's top: the HEAT front's
  // smallest anomaly (+6°F) over it is hot; a city 'hot' week the zone stayed under it is not
  if (!fog && !wet) {
    if ((type === 'clear' || type === 'mild' || type === 'breeze') && temp >= cMax + 6) type = 'hot';
    else if (type === 'hot' && temp < cMax) type = 'mild';
  }

  var streakType = (typeof normalizeWeatherType_ === 'function') ? normalizeWeatherType_(type) : type;
  var streak = (w.prev && w.prev.t === streakType) ? (Number(w.prev.n) || 0) + 1 : 1;
  return {
    type: type,
    temp: temp,
    visibility: visibility,
    fog: fog,
    streak: streak,
    streakType: streakType,
    band: { min: Math.round(zMin), max: Math.round(zMax) }
  };
}

// Fallback mulberry32_ if not defined elsewhere
if (typeof mulberry32_ !== 'function') {
  function mulberry32_(a) {
    return function () {
      var t = (a += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
}

/* ───────────────────────────────────────────────────────────────────────────
 * Climate ranges (Oakland) per month: min/max F.
 * Used to derive mean/sd and sample temperature distribution.
 * ─────────────────────────────────────────────────────────────────────────── */
var OAKLAND_MONTHLY_CLIMATE = {
  1: { min: 46, max: 58 },
  2: { min: 47, max: 61 },
  3: { min: 49, max: 63 },
  4: { min: 51, max: 66 },
  5: { min: 54, max: 69 },
  6: { min: 57, max: 72 },
  7: { min: 58, max: 74 },
  8: { min: 59, max: 75 },
  9: { min: 58, max: 76 },
  10: { min: 55, max: 72 },
  11: { min: 50, max: 64 },
  12: { min: 46, max: 58 }
};

/* ───────────────────────────────────────────────────────────────────────────
 * Weather front states and Markov transitions (baseline).
 * Seasonal tweaks are applied at runtime.
 * ─────────────────────────────────────────────────────────────────────────── */
var WEATHER_FRONTS = ['CLEAR', 'OVERCAST', 'RAIN', 'STORM', 'MARINE', 'WINDY', 'HEAT', 'COLD'];

var WEATHER_FRONT_TRANSITIONS = {
  'CLEAR':    { 'CLEAR': 0.50, 'OVERCAST': 0.18, 'MARINE': 0.12, 'WINDY': 0.10, 'RAIN': 0.07, 'HEAT': 0.03, 'COLD': 0.00, 'STORM': 0.00 },
  'OVERCAST': { 'CLEAR': 0.22, 'OVERCAST': 0.38, 'MARINE': 0.14, 'RAIN': 0.16, 'WINDY': 0.06, 'COLD': 0.04, 'HEAT': 0.00, 'STORM': 0.00 },
  'RAIN':     { 'OVERCAST': 0.36, 'RAIN': 0.30, 'CLEAR': 0.18, 'STORM': 0.08, 'WINDY': 0.06, 'MARINE': 0.02, 'COLD': 0.00, 'HEAT': 0.00 },
  'STORM':    { 'RAIN': 0.44, 'OVERCAST': 0.28, 'CLEAR': 0.14, 'WINDY': 0.10, 'MARINE': 0.04, 'HEAT': 0.00, 'COLD': 0.00, 'STORM': 0.00 },
  'MARINE':   { 'MARINE': 0.42, 'OVERCAST': 0.26, 'CLEAR': 0.18, 'WINDY': 0.08, 'RAIN': 0.06, 'STORM': 0.00, 'HEAT': 0.00, 'COLD': 0.00 },
  'WINDY':    { 'CLEAR': 0.28, 'OVERCAST': 0.22, 'WINDY': 0.30, 'MARINE': 0.10, 'RAIN': 0.08, 'STORM': 0.02, 'HEAT': 0.00, 'COLD': 0.00 },
  'HEAT':     { 'HEAT': 0.44, 'CLEAR': 0.24, 'MARINE': 0.12, 'OVERCAST': 0.10, 'WINDY': 0.08, 'RAIN': 0.02, 'STORM': 0.00, 'COLD': 0.00 },
  'COLD':     { 'COLD': 0.42, 'OVERCAST': 0.24, 'RAIN': 0.14, 'CLEAR': 0.12, 'WINDY': 0.06, 'STORM': 0.02, 'MARINE': 0.00, 'HEAT': 0.00 }
};

/* ───────────────────────────────────────────────────────────────────────────
 * Front media names for narrative output
 * ─────────────────────────────────────────────────────────────────────────── */
var FRONT_MEDIA_NAMES = {
  'CLEAR': {
    weak: ['clear skies', 'fair weather', 'pleasant conditions'],
    moderate: ['high pressure system', 'sunny spell', 'dry pattern'],
    strong: ['dominant high pressure ridge', 'extended fair weather', 'persistent clear skies']
  },
  'OVERCAST': {
    weak: ['light cloud cover', 'gray skies', 'overcast conditions'],
    moderate: ['cloud deck', 'stratus layer', 'gray blanket'],
    strong: ['persistent overcast', 'stubborn cloud cover', 'extended gray spell']
  },
  'RAIN': {
    weak: ['light rain', 'passing showers', 'drizzle'],
    moderate: ['steady rain', 'rain band', 'Pacific moisture'],
    strong: ['atmospheric river', 'heavy rain system', 'soaking rain']
  },
  'STORM': {
    weak: ['storm system', 'unsettled weather', 'passing front'],
    moderate: ['Pacific storm', 'squall line', 'storm front'],
    strong: ['powerful Pacific storm', 'major storm system', 'bomb cyclone']
  },
  'MARINE': {
    weak: ['marine layer', 'coastal fog', 'low clouds'],
    moderate: ['marine layer return', 'bay fog', 'summer gloom'],
    strong: ['persistent marine layer', 'deep fog bank', 'stubborn coastal stratus']
  },
  'WINDY': {
    weak: ['breezy conditions', 'gusty winds', 'wind event'],
    moderate: ['wind advisory', 'Diablo winds', 'offshore flow'],
    strong: ['high wind event', 'strong Diablo winds', 'dangerous wind conditions']
  },
  'HEAT': {
    weak: ['warm spell', 'above-normal temps', 'warming trend'],
    moderate: ['heat event', 'heat advisory', 'hot pattern'],
    strong: ['heat wave', 'excessive heat', 'dangerous heat dome']
  },
  'COLD': {
    weak: ['cool spell', 'below-normal temps', 'cooling trend'],
    moderate: ['cold snap', 'cold front', 'chilly pattern'],
    strong: ['arctic outbreak', 'freeze warning', 'deep cold']
  }
};

/* ───────────────────────────────────────────────────────────────────────────
 * engine.70 W-1: salience bars — calibrated against the model's real output
 * distribution (1000-yr Node bench with front carry live, S327). Rates:
 * storm ~1.1/yr, flood ~0.8/yr, heat-wave ~0.16/yr — Mike's "a few majors per
 * sim year, each one remembered" (seasonal bar, S327 taste-call). Storm bar
 * deliberately includes strong-RAIN fronts (the model's own "atmospheric
 * river" tier); STORM-front-only would fire 0.19/yr. Fog stays pure texture —
 * no salient event, no ripple (Mike, S327).
 * ─────────────────────────────────────────────────────────────────────────── */
var WEATHER_SALIENCE = {
  STORM_PRECIP_MIN: 0.60,   // per-cycle precipitationIntensity
  STORM_WIND_MIN: 20,       // per-cycle windSpeed mph
  FLOOD_RUN_MIN: 3,         // consecutive wet (RAIN/STORM) cycles
  FLOOD_CUM_PRECIP_MIN: 2.2, // cumulative intensity across the wet run
  HEAT_STREAK_EVENT: 4,     // hot-streak length that arms the salient event
                            // (mood alert stays at 6 — untouched)
  HEAT_TEMP_MIN: 78,        // °F floor — a winter HEAT front at 55°F is not a
                            // heat wave (bench: 4/1000yr winter false fires)
  MAJOR_MAGNITUDE: 0.05     // ripple magnitude, V2-5 major class
};

// engine.374 Task 2 (ruled 2026-12-17): which hoods a storm / flood names comes from
// Neighborhood_Map.WeatherZone and the zone lists on World_Config (hoodWxFloodZones,
// hoodWxStormZones), not a list of hood names. Replaces the engine.70 fixed sets
// (flood Jack London / West Oakland / Fruitvale / Chinatown; storm Jack London /
// West Oakland / Rockridge / Lake Merritt).
/**
 * The hoods on the map whose WeatherZone is in `zoneList` (comma-separated zone
 * names), in map order. An unknown zone or a list that names no hood on the map
 * throws by name — the fire never runs a storm or flood that reaches no one silently.
 */
function weatherExposedHoods_(ctx, dialKey, zoneList) {
  var zones = String(zoneList).split(',').map(function(z) { return z.trim(); }).filter(function(z) { return z; });
  for (var i = 0; i < zones.length; i++) {
    if (!WEATHER_ZONES_[zones[i]]) {
      throw new Error('engine.374: World_Config.' + dialKey + ' names zone "' + zones[i] + '", not a WeatherZone (' + Object.keys(WEATHER_ZONES_).join(', ') + ')');
    }
  }
  var hoods = getCanonNeighborhoods_(ctx).filter(function(h) { return zones.indexOf(getHoodWeatherZone_(ctx, h)) !== -1; });
  if (!hoods.length) throw new Error('engine.374: World_Config.' + dialKey + ' (' + zoneList + ') names no hood on Neighborhood_Map');
  return hoods;
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN ENGINE FUNCTION
// ═══════════════════════════════════════════════════════════════════════════

function applyWeatherModel_(ctx) {
  if (!ctx) return;
  if (!ctx.summary) ctx.summary = {};
  if (!ctx.config) ctx.config = {};

  var S = ctx.summary;

  // Seeded RNG support
  var rng = (typeof ctx.rng === 'function') ? ctx.rng
    : (ctx.config && typeof ctx.config.rngSeed === 'number')
      ? mulberry32_(ctx.config.rngSeed >>> 0)
      : (function(){ throw new Error('applyWeatherModel: ctx.rng or ctx.config.rngSeed required (Phase 40.3 Path 1)'); })();
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }

  // Box-Muller normal (stable; single-call cached spare)
  var _normSpare = null;
  function randNorm_() {
    if (_normSpare !== null) {
      var t = _normSpare;
      _normSpare = null;
      return t;
    }
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    var mag = Math.sqrt(-2.0 * Math.log(u));
    var z0 = mag * Math.cos(2.0 * Math.PI * v);
    var z1 = mag * Math.sin(2.0 * Math.PI * v);
    _normSpare = z1;
    return z0;
  }

  function pickWeightedKey_(obj) {
    var total = 0;
    var k;
    for (k in obj) if (obj.hasOwnProperty(k)) total += obj[k];
    if (total <= 0) return null;

    var roll = rng() * total;
    var acc = 0;
    for (k in obj) {
      if (!obj.hasOwnProperty(k)) continue;
      acc += obj[k];
      if (roll <= acc) return k;
    }
    return null;
  }

  function toWindDir_(deg) {
    var dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    var idx = Math.round((deg % 360) / 45) % 8;
    return dirs[idx];
  }

  // Inputs
  var month = S.simMonth;
  var season = S.season || 'Spring';
  var holiday = S.holiday || 'none';
  var holidayPriority = S.holidayPriority || 'none';
  var isFirstFriday = !!S.isFirstFriday;
  var isCreationDay = !!S.isCreationDay;
  var cycleOfYear = S.cycleOfYear || 1;
  var currentCycle = S.absoluteCycle || S.cycleId || ctx.config.cycleCount || 0;

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 0: Front tracking init
   * engine.70 W-1: seed from the prior cycle's snapshot (finalizeCycleState
   * v1.9 carry) so the Markov chain actually persists across cycles — without
   * this, fronts re-rolled from the seasonal init every cycle and multi-day
   * fronts (STORM building, HEAT streaks) never formed. Same pattern as the
   * engine.44 Class 3 weatherTracking seed in PART 7. Cold start (no snapshot)
   * keeps the original fresh-init behavior.
   * ───────────────────────────────────────────────────────────────────────── */
  if (!S.weatherFrontTracking) {
    var prevFT = (S.previousCycleState && S.previousCycleState.weatherFrontTracking) || null;
    if (prevFT && prevFT.frontState) {
      S.weatherFrontTracking = {
        frontState: prevFT.frontState,
        frontStreak: prevFT.frontStreak || 1,
        frontStrength: prevFT.frontStrength || 0.55,
        lastTransitionCycle: prevFT.lastTransitionCycle || currentCycle,
        history: [],
        wetRunLen: prevFT.wetRunLen || 0,
        wetRunPrecip: prevFT.wetRunPrecip || 0,
        wetRunStormFired: !!prevFT.wetRunStormFired,
        wetRunFloodFired: !!prevFT.wetRunFloodFired,
        heatEventFired: !!prevFT.heatEventFired
      };
    } else {
      var initFront = 'CLEAR';
      if (season === 'Winter') initFront = (rng() < 0.45) ? 'OVERCAST' : 'RAIN';
      if (season === 'Spring') initFront = (rng() < 0.50) ? 'OVERCAST' : 'CLEAR';
      if (season === 'Summer') initFront = (rng() < 0.35) ? 'MARINE' : 'CLEAR';
      if (season === 'Fall') initFront = (rng() < 0.45) ? 'OVERCAST' : 'CLEAR';

      S.weatherFrontTracking = {
        frontState: initFront,
        frontStreak: 1,
        frontStrength: 0.55,
        lastTransitionCycle: currentCycle,
        history: []
      };
    }
  }

  var frontT = S.weatherFrontTracking;

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 1: Choose next front (Markov + persistence + seasonal + holiday nudges)
   * ───────────────────────────────────────────────────────────────────────── */
  function applySeasonalTweaks_(baseTrans, seasonName) {
    var t = {};
    var k;
    for (k in baseTrans) if (baseTrans.hasOwnProperty(k)) t[k] = baseTrans[k];

    if (seasonName === 'Winter') {
      t.RAIN = (t.RAIN || 0) + 0.06;
      t.OVERCAST = (t.OVERCAST || 0) + 0.05;
      t.COLD = (t.COLD || 0) + 0.05;
      t.HEAT = (t.HEAT || 0) * 0.2;
    } else if (seasonName === 'Spring') {
      t.OVERCAST = (t.OVERCAST || 0) + 0.04;
      t.RAIN = (t.RAIN || 0) + 0.03;
      t.CLEAR = (t.CLEAR || 0) + 0.02;
    } else if (seasonName === 'Summer') {
      t.CLEAR = (t.CLEAR || 0) + 0.06;
      t.MARINE = (t.MARINE || 0) + 0.05;
      t.HEAT = (t.HEAT || 0) + 0.04;
      t.RAIN = (t.RAIN || 0) * 0.15;
      t.COLD = (t.COLD || 0) * 0.2;
    } else if (seasonName === 'Fall') {
      t.OVERCAST = (t.OVERCAST || 0) + 0.05;
      t.WINDY = (t.WINDY || 0) + 0.03;
      t.RAIN = (t.RAIN || 0) + 0.03;
      t.HEAT = (t.HEAT || 0) * 0.4;
    }

    var sum = 0;
    for (k in t) if (t.hasOwnProperty(k)) sum += t[k];
    if (sum <= 0) return baseTrans;
    for (k in t) if (t.hasOwnProperty(k)) t[k] = t[k] / sum;
    return t;
  }

  function applyHolidayTweaks_(trans, holidayName, isFF, isCD) {
    var t = {};
    var k;
    for (k in trans) if (trans.hasOwnProperty(k)) t[k] = trans[k];

    if (holidayName === 'Halloween') {
      t.MARINE = (t.MARINE || 0) + 0.04;
      t.OVERCAST = (t.OVERCAST || 0) + 0.02;
    }
    if (holidayName === 'Thanksgiving' || holidayName === 'Holiday') {
      t.OVERCAST = (t.OVERCAST || 0) + 0.04;
      t.RAIN = (t.RAIN || 0) + 0.03;
      t.CLEAR = (t.CLEAR || 0) * 0.9;
    }

    if (isFF) t.CLEAR = (t.CLEAR || 0) + 0.02;
    if (isCD) {
      t.CLEAR = (t.CLEAR || 0) + 0.02;
      t.OVERCAST = (t.OVERCAST || 0) * 0.95;
    }

    var sum = 0;
    for (k in t) if (t.hasOwnProperty(k)) sum += t[k];
    if (sum <= 0) return trans;
    for (k in t) if (t.hasOwnProperty(k)) t[k] = t[k] / sum;
    return t;
  }

  function nextFront_(currentFront, seasonName, holidayName, isFF, isCD, tracking) {
    var base = WEATHER_FRONT_TRANSITIONS[currentFront] || WEATHER_FRONT_TRANSITIONS.CLEAR;
    var trans = applySeasonalTweaks_(base, seasonName);
    trans = applyHolidayTweaks_(trans, holidayName, isFF, isCD);

    var strength = clamp(Number(tracking.frontStrength || 0.55), 0, 1);
    var streak = Math.max(1, Number(tracking.frontStreak || 1));

    var persist = 0.35 + (strength * 0.45);
    var decay = clamp((streak - 2) * 0.04, 0, 0.25);
    persist = clamp(persist - decay, 0.15, 0.85);

    if (rng() < persist) {
      return { front: currentFront, transitioned: false };
    }

    var picked = pickWeightedKey_(trans) || currentFront;
    return { front: picked, transitioned: picked !== currentFront };
  }

  var nf = nextFront_(frontT.frontState, season, holiday, isFirstFriday, isCreationDay, frontT);
  var frontState = nf.front;

  if (frontState === frontT.frontState) {
    frontT.frontStreak = (frontT.frontStreak || 0) + 1;
  } else {
    frontT.frontState = frontState;
    frontT.frontStreak = 1;
    frontT.lastTransitionCycle = currentCycle;
  }

  var baseStrength = clamp(Number(frontT.frontStrength || 0.55) + (rng() * 0.10 - 0.05), 0.25, 0.95);
  if (frontState === 'STORM') baseStrength = clamp(baseStrength + 0.12, 0.30, 1);
  if (frontState === 'HEAT') baseStrength = clamp(baseStrength + 0.08, 0.30, 1);
  if (frontState === 'COLD') baseStrength = clamp(baseStrength + 0.06, 0.30, 1);
  frontT.frontStrength = baseStrength;

  frontT.history.push({
    cycle: currentCycle,
    front: frontState,
    strength: Math.round(frontT.frontStrength * 100) / 100
  });
  if (frontT.history.length > 10) frontT.history.shift();

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 2: Temperature from climate range + front anomaly
   * ───────────────────────────────────────────────────────────────────────── */
  var climate = OAKLAND_MONTHLY_CLIMATE[month] || { min: 55, max: 72 };
  var mean = (climate.min + climate.max) / 2;
  var sd = Math.max(1, (climate.max - climate.min) / 6);

  var temp = mean + randNorm_() * sd;
  temp = clamp(temp, climate.min - 6, climate.max + 6);

  function applyFrontTempAnomaly_(t, front, strength, seasonName) {
    var s = clamp(strength, 0, 1);
    var delta = 0;

    if (front === 'HEAT') delta = 6 + (s * 10);
    else if (front === 'COLD') delta = -(4 + (s * 8));
    else if (front === 'STORM') delta = -(2 + (s * 4));
    else if (front === 'RAIN') delta = -(1 + (s * 3));
    else if (front === 'MARINE') delta = -(2 + (s * 5));
    else if (front === 'WINDY') delta = -(0.5 + (s * 2));

    if (seasonName === 'Winter' && front === 'HEAT') delta = delta * 0.35;
    if (seasonName === 'Summer' && front === 'COLD') delta = delta * 0.35;

    return t + delta;
  }

  temp = applyFrontTempAnomaly_(temp, frontState, frontT.frontStrength, season);
  temp = temp + (rng() * 2 - 1);

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 3: Map front -> weather.type + humidity/wind/precip
   * ───────────────────────────────────────────────────────────────────────── */
  function pickFrom_(arr) { return arr[Math.floor(rng() * arr.length)]; }

  function typeFromFront_(front, seasonName) {
    if (front === 'CLEAR') {
      return pickFrom_((seasonName === 'Summer') ? ['clear', 'breeze', 'clear'] : ['clear', 'mild', 'breeze']);
    }
    if (front === 'OVERCAST') return pickFrom_(['overcast', 'cool', 'overcast']);
    if (front === 'MARINE') return pickFrom_(['fog', 'overcast', 'fog']);
    if (front === 'WINDY') return pickFrom_(['wind', 'breeze', 'wind']);
    if (front === 'RAIN') return 'rain';
    if (front === 'STORM') return 'rain';
    if (front === 'HEAT') return pickFrom_(['hot', 'hot', 'humid']);
    if (front === 'COLD') return pickFrom_((seasonName === 'Winter') ? ['cold', 'cold', 'rain'] : ['cold', 'cool', 'wind']);
    return 'clear';
  }

  function precipitationFromFront_(front, strength, seasonName, temperature) {
    var s = clamp(strength, 0, 1);
    if (front === 'STORM') return { type: 'rain', intensity: clamp(0.65 + s * 0.35, 0, 1) };
    if (front === 'RAIN') return { type: 'rain', intensity: clamp(0.30 + s * 0.40, 0, 1) };

    if (front === 'COLD' && seasonName === 'Winter' && temperature <= 34 && rng() < (0.12 + s * 0.10)) {
      return { type: 'snow', intensity: clamp(0.25 + s * 0.35, 0, 1) };
    }

    return { type: 'none', intensity: 0 };
  }

  function humidityFrom_(front, precip, seasonName) {
    var base = 50;
    if (seasonName === 'Winter') base = 55;
    if (seasonName === 'Summer') base = 48;

    if (front === 'MARINE') base += 20;
    if (front === 'OVERCAST') base += 10;
    if (front === 'RAIN' || front === 'STORM') base += 25;
    if (front === 'HEAT') base += 5;
    if (front === 'COLD') base += 8;

    base += Math.round((rng() * 10) - 5);
    if (precip.intensity > 0) base += Math.round(precip.intensity * 10);

    return clamp(base, 15, 98);
  }

  function windFrom_(front, strength, seasonName) {
    var s = clamp(strength, 0, 1);
    var speed = 5;

    if (front === 'WINDY') speed = 14 + Math.round(s * 18);
    else if (front === 'STORM') speed = 16 + Math.round(s * 22);
    else if (front === 'RAIN') speed = 10 + Math.round(s * 12);
    else if (front === 'MARINE') speed = 6 + Math.round(s * 8);
    else if (front === 'HEAT') speed = 4 + Math.round(s * 6);
    else if (front === 'COLD') speed = 8 + Math.round(s * 12);
    else if (front === 'OVERCAST') speed = 6 + Math.round(s * 8);
    else speed = 5 + Math.round(s * 8);

    if (seasonName === 'Summer' && (front === 'CLEAR' || front === 'MARINE')) speed += 2;

    speed = clamp(speed + Math.round((rng() * 4) - 2), 0, 45);

    var baseDeg = 290;
    if (front === 'STORM' || front === 'RAIN') baseDeg = 240;
    if (front === 'COLD') baseDeg = 10;
    if (front === 'HEAT') baseDeg = 320;
    var deg = (baseDeg + Math.round((rng() * 90) - 45) + 360) % 360;

    return { speed: speed, directionDeg: deg, direction: toWindDir_(deg) };
  }

  var type = typeFromFront_(frontState, season);
  var precip = precipitationFromFront_(frontState, frontT.frontStrength, season, temp);

  if (precip.type === 'snow') type = 'snow';

  var humidity = humidityFrom_(frontState, precip, season);
  var wind = windFrom_(frontState, frontT.frontStrength, season);

  if (type === 'humid') humidity = clamp(humidity + 18, 40, 98);

  var visibility = 10;
  if (type === 'fog') visibility = clamp(2 + Math.round((1 - frontT.frontStrength) * 4), 1, 6);
  if (frontState === 'STORM') visibility = clamp(2, 1, 4);
  if (type === 'rain') visibility = clamp(4 + Math.round((1 - precip.intensity) * 4), 2, 10);

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 4: Impact (keep existing semantics, extend with intensity)
   * ───────────────────────────────────────────────────────────────────────── */
  function baseImpact_(t) {
    var imp = 1;
    if (t === 'rain') imp = 1.2;
    if (t === 'fog') imp = 1.3;
    if (t === 'wind') imp = 1.1;
    if (t === 'hot') imp = 1.2;
    if (t === 'cold') imp = 1.1;
    if (t === 'snow') imp = 1.4;
    if (t === 'humid') imp = 1.15;
    if (t === 'overcast') imp = 1.05;
    if (t === 'breeze') imp = 1.02;
    if (t === 'mild') imp = 1.0;
    if (t === 'cool') imp = 1.03;
    return imp;
  }

  var impact = baseImpact_(type);

  if (precip.intensity > 0) impact += (precip.intensity * 0.25);
  if (wind.speed >= 25) impact += 0.10;
  if (wind.speed >= 35) impact += 0.10;

  if (temp >= 90) impact += 0.15;
  if (temp <= 35) impact += 0.10;

  impact = Math.round(impact * 100) / 100;

  if (type === 'hot') temp += 2;
  if (type === 'cold') temp -= 2;
  if (type === 'snow') temp = Math.min(temp, 32);

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 5: Write S.weather (preserve existing keys, only add)
   * ───────────────────────────────────────────────────────────────────────── */
  S.weather = {
    // Existing keys (unchanged)
    temp: Math.round(temp),
    temperature: Math.round(temp),
    type: type,
    impact: impact,
    humidity: humidity,
    windSpeed: wind.speed,

    // Additive keys
    windDirection: wind.direction,
    windDirectionDeg: wind.directionDeg,
    precipitationIntensity: Math.round(precip.intensity * 100) / 100,
    precipitationType: precip.type,
    frontState: frontState,
    frontStrength: Math.round(frontT.frontStrength * 100) / 100,
    visibility: visibility
  };

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 6: Neighborhood microclimates (preserve structure; add fields)
   * ───────────────────────────────────────────────────────────────────────── */
  // engine.374: each WeatherZone draws its own week (drawZoneWeather_) on its
  // own salted stream, ctx.rngFor('hood-weather:C<cycle>:<zone>'), so no zone
  // draw moves ctx.rng. The one ctx.rng draw a hood took before engine.374
  // (the old fog roll, taken whenever the city sky was not fog) is still
  // taken, under the same condition, so every later draw this Cycle lands
  // where it did; it now places the hood within its zone, ±1°F.
  if (!ctx.rngFor || typeof ctx.rngFor !== 'function') {
    throw new Error('applyWeatherModel (engine.374): ctx.rngFor missing — no seeded stream for the zone weather draw');
  }
  var hoodDials = hoodWeatherDials_(ctx);
  // engine.374 Task 2: every Cycle, so a bad zone list stops the fire on an ordinary week, not on the storm week
  var floodHoods = weatherExposedHoods_(ctx, 'hoodWxFloodZones', hoodDials.hoodWxFloodZones);
  var stormHoods = weatherExposedHoods_(ctx, 'hoodWxStormZones', hoodDials.hoodWxStormZones);
  var prevHoodWx = (S.previousCycleState && S.previousCycleState.hoodWeatherTracking) || {};
  var zoneWeek = {};
  var marineRoll = ctx.rngFor('hood-weather:C' + currentCycle + ':marine')();
  // agy F1 (2026-12-17): built aside and assigned only once every hood has its sky — a throw part-way (a blank
  // WeatherZone on hood 10) leaves both empty, never a partial set that Phase 10 would keep for good.
  S.hoodWeatherTracking = {};
  S.neighborhoodWeather = {};
  var trackingOut = {}, nhOut = {};
  var neighborhoodKeys = getCanonNeighborhoods_(ctx); // engine.148 P2: every hood on the map gets weather

  for (var nhIdx = 0; nhIdx < neighborhoodKeys.length; nhIdx++) {
    var nh = neighborhoodKeys[nhIdx];
    var profile = hoodWeatherProfile_(ctx, nh);
    var zone = getHoodWeatherZone_(ctx, nh);

    if (!zoneWeek[zone]) {
      var lowKey = 'hoodWxLow_' + zone, highKey = 'hoodWxHigh_' + zone;
      if (!(lowKey in hoodDials) || !(highKey in hoodDials)) {
        throw new Error('engine.374: WeatherZone "' + zone + '" has no ' + lowKey + ' / ' + highKey + ' in ENGINE374_CONFIG_SEEDS');
      }
      zoneWeek[zone] = drawZoneWeather_({
        city: S.weather,
        climate: climate,
        season: season,
        band: { low: hoodDials[lowKey], high: hoodDials[highKey] },
        fogChance: profile.fogChance,
        fogReach: hoodDials.hoodWxFogReach,
        ownSpread: hoodDials.hoodWxOwnSpread,
        prev: prevHoodWx[zone] || null,
        marineRoll: marineRoll
      }, ctx.rngFor('hood-weather:C' + currentCycle + ':' + zone));
      trackingOut[zone] = { t: zoneWeek[zone].streakType, n: zoneWeek[zone].streak, f: zoneWeek[zone].fog ? 1 : 0 };
    }
    var zw = zoneWeek[zone];

    var nhTemp = zw.temp;
    if (type !== 'fog') nhTemp += (rng() - 0.5) * 2;

    nhOut[nh] = {
      temp: Math.round(nhTemp),
      type: zw.type,
      microClimate: profile.description,

      // Additive fields
      humidity: humidity,
      windSpeed: wind.speed,
      windDirection: wind.direction,
      precipitationIntensity: Math.round(precip.intensity * 100) / 100,

      // engine.374
      weatherZone: zone,
      visibility: zw.visibility,
      streak: zw.streak,
      streakType: zw.streakType
    };
  }
  S.hoodWeatherTracking = trackingOut;
  S.neighborhoodWeather = nhOut;

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 7: Weather tracking & streaks (keep old behavior; add fields)
   * ───────────────────────────────────────────────────────────────────────── */
  if (!S.weatherTracking) {
    // engine.44 Class 3: seed streak state from the prior cycle's snapshot
    // (finalizeCycleState v1.7 carry) so streak-gated alerts can accumulate.
    // Cold start (no snapshot) keeps the original fresh-init behavior.
    // streakType seeds from the PRIOR cycle's type: the increment below then
    // extends the streak on a match or resets it to 1 on a weather change.
    var prevWT = (S.previousCycleState && S.previousCycleState.weatherTracking) || null;
    // seasonFirsts only survives within the same season — the in-function
    // reset (S.previousSeason check below) can't see across the cycle
    // boundary, so the season gate lives here, against the snapshot's season.
    var prevSeason = (S.previousCycleState && S.previousCycleState.season) || '';
    S.weatherTracking = {
      currentType: type,
      currentStreak: prevWT ? (prevWT.currentStreak || 0) : 0,
      streakType: prevWT && prevWT.streakType ? prevWT.streakType : normalizeWeatherType_(type),
      temperature: temp,
      humidity: S.weather.humidity,
      windSpeed: S.weather.windSpeed,
      seasonFirsts: (prevWT && prevWT.seasonFirsts && prevSeason === season) ? prevWT.seasonFirsts : {},
      history: [],
      activeAlerts: [],
      consecutiveUncomfortableDays: prevWT ? (prevWT.consecutiveUncomfortableDays || 0) : 0,
      consecutiveComfortableDays: prevWT ? (prevWT.consecutiveComfortableDays || 0) : 0
    };
  }

  var tracking = S.weatherTracking;
  var normalizedType = normalizeWeatherType_(type);

  if (normalizedType === tracking.streakType) tracking.currentStreak++;
  else {
    tracking.streakType = normalizedType;
    tracking.currentStreak = 1;
  }

  tracking.currentType = type;
  tracking.temperature = temp;
  tracking.humidity = humidity;
  tracking.windSpeed = wind.speed;

  // Additive: front context on tracking
  tracking.frontState = frontState;
  tracking.frontStrength = Math.round(frontT.frontStrength * 100) / 100;
  tracking.precipitationIntensity = Math.round(precip.intensity * 100) / 100;
  tracking.windDirection = wind.direction;

  tracking.history.push({
    type: type,
    temperature: Math.round(temp),
    cycle: currentCycle,
    cycleOfYear: cycleOfYear,

    // Additive history fields
    frontState: frontState,
    frontStrength: Math.round(frontT.frontStrength * 100) / 100,
    humidity: humidity,
    windSpeed: wind.speed,
    windDirection: wind.direction,
    precipitationType: precip.type,
    precipitationIntensity: Math.round(precip.intensity * 100) / 100
  });
  if (tracking.history.length > 7) tracking.history.shift();

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 8: Special weather events + alerts (extend for fronts/intensity)
   * ───────────────────────────────────────────────────────────────────────── */
  S.weatherEvents = [];

  if (season === 'Winter' && type === 'snow' && !tracking.seasonFirsts['Winter-snow']) {
    tracking.seasonFirsts['Winter-snow'] = currentCycle;
    S.weatherEvents.push({ type: 'first_snow', season: season, cycle: currentCycle });
  }
  if (season === 'Spring' && temp >= 65 && !tracking.seasonFirsts['Spring-warm']) {
    tracking.seasonFirsts['Spring-warm'] = currentCycle;
    S.weatherEvents.push({ type: 'first_warm_day', season: season, cycle: currentCycle });
  }
  if (season === 'Summer' && temp >= 85 && !tracking.seasonFirsts['Summer-hot']) {
    tracking.seasonFirsts['Summer-hot'] = currentCycle;
    S.weatherEvents.push({ type: 'summer_arrives', season: season, cycle: currentCycle });
  }
  if (season === 'Fall' && temp <= 32 && !tracking.seasonFirsts['Fall-frost']) {
    tracking.seasonFirsts['Fall-frost'] = currentCycle;
    S.weatherEvents.push({ type: 'first_frost', season: season, cycle: currentCycle });
  }

  if (S.previousSeason && S.previousSeason !== season) tracking.seasonFirsts = {};
  S.previousSeason = season;

  tracking.activeAlerts = [];

  // Heat wave: sustained HEAT front or hot type
  if ((frontState === 'HEAT' || normalizedType === 'hot') && tracking.currentStreak >= 6) {
    tracking.activeAlerts.push('heat_wave');
    if (tracking.currentStreak === 6) {
      S.weatherEvents.push({ type: 'heat_wave_declared', day: tracking.currentStreak, cycle: currentCycle });
    }
  }

  // Prolonged rain: sustained precip with meaningful intensity
  if (precip.intensity >= 0.35 && (frontState === 'RAIN' || frontState === 'STORM') && tracking.currentStreak >= 4) {
    tracking.activeAlerts.push('prolonged_rain');
  }

  // Storm advisory: intense precip + high wind
  if (frontState === 'STORM' && precip.intensity >= 0.7 && wind.speed >= 28) {
    tracking.activeAlerts.push('storm_advisory');
  }

  // Cold snap
  if ((frontState === 'COLD' || normalizedType === 'cold') && tracking.currentStreak >= 5) {
    tracking.activeAlerts.push('cold_snap');
  }

  // Fog advisory (marine layer persistence)
  if ((type === 'fog' || frontState === 'MARINE') && tracking.currentStreak >= 3) {
    tracking.activeAlerts.push('fog_advisory');
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 9: Comfort index (extend with humidity/wind/precip intensity)
   * ───────────────────────────────────────────────────────────────────────── */
  var comfort = 0.5;

  if (temp >= 65 && temp <= 75) comfort += 0.3;
  else if (temp >= 55 && temp <= 85) comfort += 0.1;
  else if (temp < 32 || temp > 95) comfort -= 0.3;
  else if (temp < 45 || temp > 88) comfort -= 0.15;

  // Humidity penalty when high + warm
  if (humidity >= 75 && temp >= 72) comfort -= 0.10;
  if (humidity >= 85 && temp >= 72) comfort -= 0.10;

  // Wind penalty when strong
  if (wind.speed >= 25) comfort -= 0.08;
  if (wind.speed >= 35) comfort -= 0.10;

  // Precip penalty scales with intensity
  if (precip.intensity > 0) comfort -= (0.08 + precip.intensity * 0.12);

  var typeComfort = {
    'clear': 0.15, 'mild': 0.15, 'breeze': 0.1,
    'overcast': 0, 'cool': 0,
    'rain': -0.15, 'fog': -0.1, 'wind': -0.1,
    'hot': -0.1, 'humid': -0.15,
    'cold': -0.1, 'snow': -0.15
  };
  comfort += typeComfort[type] || 0;

  comfort = Math.round(clamp(comfort, 0, 1) * 100) / 100;

  if (comfort < 0.35) {
    tracking.consecutiveUncomfortableDays++;
    tracking.consecutiveComfortableDays = 0;
  } else if (comfort > 0.65) {
    tracking.consecutiveComfortableDays++;
    tracking.consecutiveUncomfortableDays = 0;
  } else {
    tracking.consecutiveUncomfortableDays = Math.max(0, tracking.consecutiveUncomfortableDays - 1);
    tracking.consecutiveComfortableDays = Math.max(0, tracking.consecutiveComfortableDays - 1);
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 10: Mood effects (extend with intensity)
   * ───────────────────────────────────────────────────────────────────────── */
  var mood = {
    primaryMood: 'neutral',
    moodIntensity: 0.3,
    energyLevel: 0.5,
    socialInclination: 0.5,
    irritabilityFactor: 0,
    nostalgiaFactor: 0,
    creativityBoost: 0,
    conflictPotential: 0,
    comfortIndex: comfort,
    perfectWeather: false
  };

  var baseMoods = {
    'clear': { mood: 'content', energy: 0.7, social: 0.7 },
    'mild': { mood: 'content', energy: 0.7, social: 0.7 },
    'breeze': { mood: 'energized', energy: 0.75, social: 0.7 },
    'overcast': { mood: 'neutral', energy: 0.55, social: 0.55 },
    'rain': { mood: 'introspective', energy: 0.4, social: 0.3 },
    'fog': { mood: 'introspective', energy: 0.4, social: 0.3 },
    'wind': { mood: 'restless', energy: 0.5, social: 0.4 },
    'hot': { mood: 'restless', energy: 0.5, social: 0.5 },
    'humid': { mood: 'irritable', energy: 0.4, social: 0.4 },
    'cold': { mood: 'cozy', energy: 0.5, social: 0.4 },
    'cool': { mood: 'content', energy: 0.6, social: 0.6 },
    'snow': { mood: 'nostalgic', energy: 0.5, social: 0.5 }
  };

  var baseMood = baseMoods[type] || baseMoods.clear;
  mood.primaryMood = baseMood.mood;
  mood.energyLevel = baseMood.energy;
  mood.socialInclination = baseMood.social;

  // Intensity: more precip + more wind -> more friction
  if (precip.intensity >= 0.5) {
    mood.socialInclination -= 0.10;
    mood.creativityBoost += 0.10;
  }
  if (wind.speed >= 30) {
    mood.irritabilityFactor += 0.08;
    mood.conflictPotential += 0.06;
  }

  if (tracking.consecutiveUncomfortableDays >= 3) {
    mood.irritabilityFactor += 0.1 * Math.min(tracking.consecutiveUncomfortableDays, 7);
    mood.conflictPotential += 0.05 * tracking.consecutiveUncomfortableDays;
  }

  if (tracking.activeAlerts.indexOf('heat_wave') !== -1) {
    mood.irritabilityFactor += 0.3;
    mood.conflictPotential += 0.25;
    mood.energyLevel -= 0.2;
    mood.primaryMood = 'irritable';
  }

  if (tracking.activeAlerts.indexOf('prolonged_rain') !== -1) {
    mood.creativityBoost += 0.2;
    mood.socialInclination -= 0.2;
    mood.primaryMood = 'introspective';
  }

  if (tracking.activeAlerts.indexOf('fog_advisory') !== -1) {
    mood.socialInclination -= 0.1;
    mood.creativityBoost += 0.1;
  }

  // First snow check
  var hasFirstSnow = false;
  for (var fsIdx = 0; fsIdx < S.weatherEvents.length; fsIdx++) {
    if (S.weatherEvents[fsIdx].type === 'first_snow') { hasFirstSnow = true; break; }
  }
  if (hasFirstSnow) {
    mood.nostalgiaFactor = 0.8;
    mood.primaryMood = 'nostalgic';
  }

  // First warm day check
  var hasFirstWarmDay = false;
  for (var fwIdx = 0; fwIdx < S.weatherEvents.length; fwIdx++) {
    if (S.weatherEvents[fwIdx].type === 'first_warm_day') { hasFirstWarmDay = true; break; }
  }
  if (hasFirstWarmDay) {
    mood.energyLevel = 0.9;
    mood.socialInclination = 0.85;
    mood.primaryMood = 'energized';
  }

  if (comfort > 0.75 && (type === 'clear' || type === 'mild' || type === 'breeze')) {
    mood.perfectWeather = true;
    mood.socialInclination = Math.min(1, mood.socialInclination + 0.2);
  }

  // Holiday mood modifiers (existing behavior preserved)
  if (holidayPriority === 'major') {
    mood.energyLevel = Math.min(1, mood.energyLevel + 0.1);
    mood.socialInclination = Math.min(1, mood.socialInclination + 0.1);
  }
  if (holidayPriority === 'cultural' || holidayPriority === 'oakland') {
    mood.socialInclination = Math.min(1, mood.socialInclination + 0.15);
  }
  if (holiday === 'Halloween' && type === 'fog') mood.creativityBoost = Math.min(1, mood.creativityBoost + 0.2);
  if (isCreationDay) {
    mood.nostalgiaFactor = Math.min(1, mood.nostalgiaFactor + 0.3);
    mood.socialInclination = Math.min(1, mood.socialInclination + 0.1);
  }
  if (isFirstFriday) {
    mood.socialInclination = Math.min(1, mood.socialInclination + 0.2);
    mood.creativityBoost = Math.min(1, mood.creativityBoost + 0.15);
  }

  // Round values
  function round01_(v) { return Math.round(clamp(v, 0, 1) * 100) / 100; }
  mood.energyLevel = round01_(mood.energyLevel);
  mood.socialInclination = round01_(mood.socialInclination);
  mood.irritabilityFactor = round01_(mood.irritabilityFactor);
  mood.conflictPotential = round01_(mood.conflictPotential);
  mood.creativityBoost = round01_(mood.creativityBoost);
  mood.nostalgiaFactor = round01_(mood.nostalgiaFactor);

  S.weatherMood = mood;

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 11: Event pools (preserve structure; add overcast and intensity-aware lines)
   * ───────────────────────────────────────────────────────────────────────── */
  S.weatherEventPools = {
    base: getBaseWeatherEvents_(type),
    enhanced: [],
    special: [],
    holiday: [],
    neighborhood: {}
  };

  if (mood.irritabilityFactor > 0.3) {
    S.weatherEventPools.enhanced.push(
      'felt unusually short-tempered',
      'struggled to keep cool under pressure',
      'had a tense moment due to the weather'
    );
  }

  if (mood.creativityBoost > 0.2) {
    S.weatherEventPools.enhanced.push(
      'found inspiration in the weather',
      'spent time on a creative project',
      'had a moment of unexpected clarity'
    );
  }

  if (mood.nostalgiaFactor > 0.3) {
    S.weatherEventPools.enhanced.push(
      'was reminded of childhood memories',
      'felt a wave of nostalgia',
      'reached out to an old friend'
    );
  }

  if (mood.perfectWeather) {
    S.weatherEventPools.enhanced.push(
      'enjoyed an impromptu outdoor moment',
      'made plans to meet friends outside',
      'felt grateful for the gorgeous weather'
    );
  }

  if (hasFirstSnow) {
    S.weatherEventPools.special.push(
      "watched the first snowfall with wonder",
      "felt the magic of the year's first snow",
      "shared the first snow moment with someone"
    );
  }

  if (tracking.activeAlerts.indexOf('heat_wave') !== -1) {
    S.weatherEventPools.special.push(
      'struggled with the extended heat wave',
      'witnessed tempers flare in the heat',
      'sought any relief from the relentless heat'
    );
  }

  if (tracking.activeAlerts.indexOf('fog_advisory') !== -1) {
    S.weatherEventPools.special.push(
      'navigated carefully through the persistent fog',
      'felt the city muffled under fog',
      'noticed the eerie quiet of foggy streets'
    );
  }

  if (tracking.activeAlerts.indexOf('storm_advisory') !== -1) {
    S.weatherEventPools.special.push(
      'stayed inside as conditions worsened',
      'watched the streets empty during the worst of it',
      'heard wind and rain push against the city'
    );
  }

  // Holiday-specific event hooks
  if (holiday === 'Halloween' && (type === 'fog' || type === 'wind' || type === 'overcast')) {
    S.weatherEventPools.holiday.push(
      'felt the atmosphere match the holiday mood',
      'noticed how the streets changed under the weather'
    );
  }
  if (isFirstFriday && mood.perfectWeather) {
    S.weatherEventPools.holiday.push(
      'enjoyed perfect First Friday weather',
      'strolled through evening crowds in comfort'
    );
  }
  if (isCreationDay) {
    S.weatherEventPools.holiday.push(
      'felt the day carry something foundational',
      'noticed the weather felt significant somehow'
    );
  }

  // Neighborhood-specific pool generation
  var nhWeatherKeys = Object.keys(S.neighborhoodWeather);
  for (var nhwIdx = 0; nhwIdx < nhWeatherKeys.length; nhwIdx++) {
    var nhKey = nhWeatherKeys[nhwIdx];
    var nhWeather = S.neighborhoodWeather[nhKey];
    S.weatherEventPools.neighborhood[nhKey] = [];

    if (nhWeather.type === 'fog' && type !== 'fog') {
      S.weatherEventPools.neighborhood[nhKey].push(
        'noticed ' + nhKey + ' shrouded in fog while other areas stayed clearer',
        'experienced microclimates around ' + nhKey
      );
    }

    if (nhWeather.temp >= temp + 3) {
      S.weatherEventPools.neighborhood[nhKey].push(
        "felt extra heat in " + nhKey,
        "noticed " + nhKey + " running warmer than expected"
      );
    }

    if (nhWeather.temp <= temp - 3) {
      S.weatherEventPools.neighborhood[nhKey].push(
        'appreciated cooler air in ' + nhKey,
        'noticed the breeze keeping ' + nhKey + ' comfortable'
      );
    }
  }

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 12: Weather summary (preserve keys; add intensity/front)
   * ───────────────────────────────────────────────────────────────────────── */
  var specialEventTypes = [];
  for (var seIdx = 0; seIdx < S.weatherEvents.length; seIdx++) {
    specialEventTypes.push(S.weatherEvents[seIdx].type);
  }

  var foggyNeighborhoods = [];
  var hotspots = [];
  var coolspots = [];

  var summaryNhKeys = Object.keys(S.neighborhoodWeather);
  for (var snIdx = 0; snIdx < summaryNhKeys.length; snIdx++) {
    var snKey = summaryNhKeys[snIdx];
    var snWeather = S.neighborhoodWeather[snKey];

    if (snWeather.type === 'fog') foggyNeighborhoods.push(snKey);
    if (snWeather.temp >= temp + 3) hotspots.push(snKey);
    if (snWeather.temp <= temp - 3) coolspots.push(snKey);
  }

  S.weatherSummary = {
    // existing keys
    type: type,
    temp: Math.round(temp),
    impact: impact,
    comfort: comfort,
    mood: mood.primaryMood,
    energy: mood.energyLevel,
    social: mood.socialInclination,
    streak: tracking.currentStreak,
    streakType: tracking.streakType,
    alerts: tracking.activeAlerts,
    specialEvents: specialEventTypes,
    perfectWeather: mood.perfectWeather,
    irritability: mood.irritabilityFactor,
    conflictPotential: mood.conflictPotential,
    nostalgiaFactor: mood.nostalgiaFactor,
    creativityBoost: mood.creativityBoost,
    cycleOfYear: cycleOfYear,
    holiday: holiday,
    isFirstFriday: isFirstFriday,
    isCreationDay: isCreationDay,
    foggyNeighborhoods: foggyNeighborhoods,
    hotspots: hotspots,
    coolspots: coolspots,

    // additive keys
    frontState: frontState,
    frontStrength: Math.round(frontT.frontStrength * 100) / 100,
    precipitationType: precip.type,
    precipitationIntensity: Math.round(precip.intensity * 100) / 100,
    humidity: humidity,
    windSpeed: wind.speed,
    windDirection: wind.direction,
    visibility: visibility
  };

  /* ─────────────────────────────────────────────────────────────────────────
   * PART 13: Salient weather events (engine.70 W-1)
   * Reads the model's own outputs and emits discrete events with entities
   * attached at generation: S.weatherEvents entries (salient:true) + one
   * Ripple_Ledger row per event (causeType 'weather-event' → SAFETY desk).
   * Once-per-front-run dedup lives on frontT (carried across cycles by
   * finalizeCycleState v1.9), so a storm spanning the cycle boundary can't
   * fire twice. Citizen/business coupling consumes these in Phase 4/5 (W-3).
   * ───────────────────────────────────────────────────────────────────────── */
  var isWetFront = (frontState === 'RAIN' || frontState === 'STORM');
  if (isWetFront) {
    frontT.wetRunLen = (frontT.wetRunLen || 0) + 1;
    frontT.wetRunPrecip = Math.round(((frontT.wetRunPrecip || 0) + precip.intensity) * 100) / 100;
  } else {
    frontT.wetRunLen = 0;
    frontT.wetRunPrecip = 0;
    frontT.wetRunStormFired = false;
    frontT.wetRunFloodFired = false;
  }

  var frontName = getFrontMediaName_(null, frontState, frontT.frontStrength);

  // storm — high precip + wind, once per wet front run
  if (isWetFront && !frontT.wetRunStormFired &&
      precip.intensity >= WEATHER_SALIENCE.STORM_PRECIP_MIN &&
      wind.speed >= WEATHER_SALIENCE.STORM_WIND_MIN) {
    frontT.wetRunStormFired = true;
    var stormDetail = frontName.charAt(0).toUpperCase() + frontName.slice(1) +
      ' hit the city: precipitation intensity ' + Math.round(precip.intensity * 100) / 100 +
      ', winds ' + wind.speed + ' mph ' + wind.direction + ', ' + Math.round(temp) + '°F' +
      ' — worst along ' + stormHoods.join(', ');
    S.weatherEvents.push({
      type: 'storm', salient: true, cycle: currentCycle,
      hoods: stormHoods.slice(),
      detail: stormDetail, frontState: frontState,
      precipitationIntensity: precip.intensity, windSpeed: wind.speed,
      magnitude: WEATHER_SALIENCE.MAJOR_MAGNITUDE
    });
    // W-3 texture: citizens live the storm through the existing pool draw
    // (getWeatherEvent_ special @25%/citizen; hood pools @25% for the exposed).
    S.weatherEventPools.special.push(
      'boarded up ahead of the storm',
      'lost power for part of the night',
      'cleared a downed branch from the sidewalk',
      'checked on a neighbor as the storm rolled through'
    );
    for (var sxh = 0; sxh < stormHoods.length; sxh++) {
      var sHood = stormHoods[sxh];
      if (!S.weatherEventPools.neighborhood[sHood]) S.weatherEventPools.neighborhood[sHood] = [];
      S.weatherEventPools.neighborhood[sHood].push(
        'saw crews working storm damage in ' + sHood,
        'braced through the worst of the storm in ' + sHood
      );
    }
    if (typeof recordRipple_ === 'function') {
      recordRipple_(ctx, {
        causeType: 'weather-event',
        causeId: 'storm-c' + currentCycle,
        causeDetail: stormDetail,
        effectType: 'storm',
        targetScope: 'neighborhood',
        targetIds: stormHoods.slice(),
        neighborhood: stormHoods[0],
        magnitude: WEATHER_SALIENCE.MAJOR_MAGNITUDE,
        duration: 1,
        sourceEngine: 'applyWeatherModel'
      });
    }
  }

  // flood-conditions — sustained wet run with heavy cumulative precip
  if (isWetFront && !frontT.wetRunFloodFired &&
      frontT.wetRunLen >= WEATHER_SALIENCE.FLOOD_RUN_MIN &&
      frontT.wetRunPrecip >= WEATHER_SALIENCE.FLOOD_CUM_PRECIP_MIN) {
    frontT.wetRunFloodFired = true;
    var floodDetail = 'Flood conditions after ' + frontT.wetRunLen +
      ' straight cycles of rain (cumulative intensity ' + frontT.wetRunPrecip +
      ') — low-lying blocks in ' + floodHoods.join(', ') + ' taking water';
    S.weatherEvents.push({
      type: 'flood_conditions', salient: true, cycle: currentCycle,
      hoods: floodHoods.slice(),
      detail: floodDetail, frontState: frontState,
      wetRunLen: frontT.wetRunLen, wetRunPrecip: frontT.wetRunPrecip,
      magnitude: WEATHER_SALIENCE.MAJOR_MAGNITUDE
    });
    // W-3 texture: flood lines for the pool draw + low-lying hood pools
    S.weatherEventPools.special.push(
      'moved what they could off the ground floor',
      'waded past a flooded intersection',
      'watched the storm drains give up',
      "helped sandbag a neighbor's doorway"
    );
    for (var fxh = 0; fxh < floodHoods.length; fxh++) {
      var fHood = floodHoods[fxh];
      if (!S.weatherEventPools.neighborhood[fHood]) S.weatherEventPools.neighborhood[fHood] = [];
      S.weatherEventPools.neighborhood[fHood].push(
        'detoured around standing water in ' + fHood,
        'watched ' + fHood + ' streets take on water'
      );
    }
    if (typeof recordRipple_ === 'function') {
      recordRipple_(ctx, {
        causeType: 'weather-event',
        causeId: 'flood-c' + currentCycle,
        causeDetail: floodDetail,
        effectType: 'flood',
        targetScope: 'neighborhood',
        targetIds: floodHoods.slice(),
        neighborhood: floodHoods[0],
        magnitude: WEATHER_SALIENCE.MAJOR_MAGNITUDE,
        duration: 1,
        sourceEngine: 'applyWeatherModel'
      });
    }
  }

  // heat-wave — hot streak at/past the salience bar AND real heat (temp floor).
  // Fired-flag on frontT (carried) so one streak fires exactly once even when
  // the temp floor delays it past the crossing cycle; flag resets when the
  // streak breaks. weatherTracking.currentStreak carries via engine.44 Class 3.
  // Hood scope from this cycle's computed hotspots; citywide when none.
  if (tracking.streakType !== 'hot') frontT.heatEventFired = false;
  if (tracking.streakType === 'hot' && !frontT.heatEventFired &&
      tracking.currentStreak >= WEATHER_SALIENCE.HEAT_STREAK_EVENT &&
      temp >= WEATHER_SALIENCE.HEAT_TEMP_MIN) {
    frontT.heatEventFired = true;
    var heatHoods = (S.weatherSummary.hotspots || []).slice(0, 6);
    var heatScope = heatHoods.length ? 'neighborhood' : 'citywide';
    var heatDetail = 'Heat wave: ' + tracking.currentStreak +
      ' straight hot cycles, ' + Math.round(temp) + '°F' +
      (heatHoods.length ? ' — hottest in ' + heatHoods.join(', ') : ' citywide');
    S.weatherEvents.push({
      type: 'heat_wave', salient: true, cycle: currentCycle,
      hoods: heatHoods,
      detail: heatDetail, streak: tracking.currentStreak, temp: Math.round(temp),
      magnitude: WEATHER_SALIENCE.MAJOR_MAGNITUDE
    });
    // W-3 texture: salient-heat lines (PART 11's heat pool waits for the
    // streak-6 mood alert; the salient event at 4 gets its own)
    S.weatherEventPools.special.push(
      'checked on an elderly neighbor during the heat',
      'gave up on sleep in the heat',
      'looked for anywhere with air conditioning'
    );
    if (typeof recordRipple_ === 'function') {
      recordRipple_(ctx, {
        causeType: 'weather-event',
        causeId: 'heat-wave-c' + currentCycle,
        causeDetail: heatDetail,
        effectType: 'heat-wave',
        targetScope: heatScope,
        targetIds: heatHoods,
        neighborhood: heatHoods[0] || '',
        magnitude: WEATHER_SALIENCE.MAJOR_MAGNITUDE,
        duration: 1,
        sourceEngine: 'applyWeatherModel'
      });
    }
  }

  // refresh specialEvents so the summary carries the salient types too
  S.weatherSummary.specialEvents = [];
  for (var sseIdx = 0; sseIdx < S.weatherEvents.length; sseIdx++) {
    S.weatherSummary.specialEvents.push(S.weatherEvents[sseIdx].type);
  }

  ctx.summary = S;
}


// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

function normalizeWeatherType_(type) {
  var groups = {
    'clear': 'clear', 'mild': 'clear', 'breeze': 'clear',
    'overcast': 'overcast',
    'rain': 'rain',
    'fog': 'fog',
    'snow': 'snow',
    'hot': 'hot', 'humid': 'hot',
    'cold': 'cold', 'cool': 'cold',
    'wind': 'wind'
  };
  return groups[type] || type;
}

function getBaseWeatherEvents_(weatherType) {
  var pools = {
    'clear': ['enjoyed the clear skies', 'took advantage of the nice weather'],
    'mild': ['appreciated the mild conditions', 'felt comfortable in the pleasant weather'],
    'breeze': ['felt refreshed by the breeze', 'enjoyed the gentle wind'],
    'overcast': ['moved through a gray afternoon', 'noticed the sky staying stubbornly blank'],
    'rain': ['listened to the rain', 'adjusted plans due to rain'],
    'fog': ['moved carefully in the fog', 'noticed the foggy atmosphere'],
    'wind': ['braced against the wind', 'noted the blustery conditions'],
    'hot': ['sought relief from the heat', 'felt drained by the heat'],
    'humid': ['struggled with the humidity', 'felt sticky in the humid air'],
    'cold': ['bundled up against the cold', 'felt the winter chill'],
    'cool': ['enjoyed the cool air', 'appreciated the crisp weather'],
    'snow': ['watched the snow falling', 'felt the quiet of snowfall']
  };
  return pools[weatherType] || pools.clear;
}

function getWeatherEvent_(ctx, preferSpecial) {
  var pools = ctx && ctx.summary && ctx.summary.weatherEventPools;
  if (!pools) return null;

  var rng = safeRand_(ctx);

  if (preferSpecial && pools.special && pools.special.length > 0 && rng() < 0.3) {
    return { text: pools.special[Math.floor(rng() * pools.special.length)], tag: 'Weather-Special' };
  }

  if (pools.holiday && pools.holiday.length > 0 && rng() < 0.35) {
    return { text: pools.holiday[Math.floor(rng() * pools.holiday.length)], tag: 'Weather-Holiday' };
  }

  if (pools.enhanced && pools.enhanced.length > 0 && rng() < 0.4) {
    return { text: pools.enhanced[Math.floor(rng() * pools.enhanced.length)], tag: 'Weather-Mood' };
  }

  if (pools.base && pools.base.length > 0) {
    return { text: pools.base[Math.floor(rng() * pools.base.length)], tag: 'Weather' };
  }

  return null;
}

function getNeighborhoodWeatherEvent_(ctx, neighborhood) {
  var eventPools = ctx && ctx.summary && ctx.summary.weatherEventPools;
  var nhPools = eventPools && eventPools.neighborhood;
  var pools = nhPools && nhPools[neighborhood];
  if (!pools || pools.length === 0) return null;

  var rng = safeRand_(ctx);

  if (rng() < 0.25) {
    return {
      text: pools[Math.floor(rng() * pools.length)],
      tag: 'Weather-Local',
      neighborhood: neighborhood
    };
  }
  return null;
}

function getWeatherEventModifier_(ctx, eventCategory) {
  var mood = ctx && ctx.summary && ctx.summary.weatherMood;
  if (!mood) return 1.0;

  var modifiers = {
    'conflict': 1.0 + (mood.conflictPotential || 0),
    'social': (mood.socialInclination || 0.5) + 0.5,
    'creative': 1.0 + (mood.creativityBoost || 0),
    'romantic': (mood.nostalgiaFactor || 0) > 0.3 ? 1.3 : (mood.perfectWeather ? 1.2 : 1.0),
    'outdoor': mood.perfectWeather ? 1.5 : ((mood.comfortIndex || 0.5) * 1.5),
    'indoor': (mood.comfortIndex || 0.5) < 0.4 ? 1.3 : 1.0
  };

  return modifiers[eventCategory] || 1.0;
}

function hasWeatherCondition_(ctx, condition) {
  var tracking = ctx && ctx.summary && ctx.summary.weatherTracking;
  if (!tracking) return false;

  if (condition === 'heat_wave') return tracking.activeAlerts && tracking.activeAlerts.indexOf('heat_wave') !== -1;
  if (condition === 'prolonged_rain') return tracking.activeAlerts && tracking.activeAlerts.indexOf('prolonged_rain') !== -1;
  if (condition === 'cold_snap') return tracking.activeAlerts && tracking.activeAlerts.indexOf('cold_snap') !== -1;
  if (condition === 'fog_advisory') return tracking.activeAlerts && tracking.activeAlerts.indexOf('fog_advisory') !== -1;
  if (condition === 'storm_advisory') return tracking.activeAlerts && tracking.activeAlerts.indexOf('storm_advisory') !== -1;

  if (condition === 'first_snow') {
    var events = ctx && ctx.summary && ctx.summary.weatherEvents;
    if (!events) return false;
    for (var i = 0; i < events.length; i++) {
      if (events[i].type === 'first_snow') return true;
    }
    return false;
  }

  if (condition === 'perfect_weather') {
    var wMood = ctx && ctx.summary && ctx.summary.weatherMood;
    return wMood && wMood.perfectWeather;
  }

  if (condition === 'first_friday') return !!(ctx && ctx.summary && ctx.summary.isFirstFriday);
  if (condition === 'creation_day') return !!(ctx && ctx.summary && ctx.summary.isCreationDay);

  return tracking.currentType === condition;
}

function getNeighborhoodTemp_(ctx, neighborhood) {
  var nhWeather = ctx && ctx.summary && ctx.summary.neighborhoodWeather && ctx.summary.neighborhoodWeather[neighborhood];
  if (nhWeather && nhWeather.temp !== undefined) return nhWeather.temp;

  var weather = ctx && ctx.summary && ctx.summary.weather;
  if (weather && weather.temp !== undefined) return weather.temp;

  return 65;
}


// ═══════════════════════════════════════════════════════════════════════════
// v3.5 ADAPTERS: Transit and Crime weather modifiers
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get weather modifier for transit systems.
 * Consumes precipitationIntensity, windSpeed, visibility, frontState.
 *
 * @param {Object} ctx - Engine context
 * @return {Object} { modifier, delays, reason }
 */
function getTransitWeatherModifier_(ctx) {
  var weather = ctx && ctx.summary && ctx.summary.weather;
  if (!weather) return { modifier: 1.0, delays: 0, reason: 'no weather data' };

  var precipIntensity = weather.precipitationIntensity || 0;
  var windSpeed = weather.windSpeed || 0;
  var visibility = weather.visibility || 10;
  var frontState = weather.frontState || 'CLEAR';

  var modifier = 1.0;
  var delays = 0;
  var reasons = [];

  // Precipitation impact
  if (precipIntensity >= 0.7) {
    modifier *= 1.35;
    delays += 12;
    reasons.push('heavy precipitation');
  } else if (precipIntensity >= 0.4) {
    modifier *= 1.18;
    delays += 6;
    reasons.push('moderate precipitation');
  } else if (precipIntensity > 0) {
    modifier *= 1.08;
    delays += 2;
    reasons.push('light precipitation');
  }

  // Wind impact (affects above-ground transit, bikes)
  if (windSpeed >= 35) {
    modifier *= 1.25;
    delays += 8;
    reasons.push('high winds');
  } else if (windSpeed >= 25) {
    modifier *= 1.12;
    delays += 4;
    reasons.push('gusty conditions');
  }

  // Visibility impact (fog, heavy rain)
  if (visibility <= 2) {
    modifier *= 1.30;
    delays += 10;
    reasons.push('very low visibility');
  } else if (visibility <= 4) {
    modifier *= 1.15;
    delays += 5;
    reasons.push('reduced visibility');
  }

  // Storm front special handling
  if (frontState === 'STORM') {
    modifier *= 1.20;
    delays += 8;
    if (reasons.indexOf('storm conditions') === -1) reasons.push('storm conditions');
  }

  // Clamp
  modifier = Math.round(Math.min(modifier, 2.0) * 100) / 100;
  delays = Math.min(delays, 30);

  return {
    modifier: modifier,
    delays: delays,
    reason: reasons.length > 0 ? reasons.join(', ') : 'normal conditions'
  };
}

/**
 * Get weather modifier for crime patterns.
 * Consumes frontState, precipitationIntensity, windSpeed, temp, and alerts.
 *
 * @param {Object} ctx - Engine context
 * @return {Object} { propertyCrimeMod, violentCrimeMod, incidentMod, reason }
 */
function getCrimeWeatherModifier_(ctx) {
  var weather = ctx && ctx.summary && ctx.summary.weather;
  var tracking = ctx && ctx.summary && ctx.summary.weatherTracking;
  if (!weather) return { propertyCrimeMod: 1.0, violentCrimeMod: 1.0, incidentMod: 1.0, reason: 'no weather data' };

  var frontState = weather.frontState || 'CLEAR';
  var precipIntensity = weather.precipitationIntensity || 0;
  var windSpeed = weather.windSpeed || 0;
  var temp = weather.temp || 65;
  var alerts = (tracking && tracking.activeAlerts) || [];

  var propMod = 1.0;
  var violMod = 1.0;
  var incidentMod = 1.0;
  var reasons = [];

  // Storm reduces all crime (people stay inside)
  if (frontState === 'STORM' || precipIntensity >= 0.65) {
    propMod *= 0.70;
    violMod *= 0.70;
    incidentMod *= 0.70;
    reasons.push('storm conditions');
  } else if (precipIntensity >= 0.35) {
    propMod *= 0.85;
    violMod *= 0.85;
    incidentMod *= 0.85;
    reasons.push('rainy conditions');
  }

  // Heat wave increases violent crime
  if (frontState === 'HEAT' || alerts.indexOf('heat_wave') !== -1) {
    violMod *= 1.18;
    incidentMod *= 1.12;
    reasons.push('heat conditions');
  }

  // Extreme heat (temp-based)
  if (temp >= 90) {
    violMod *= 1.10;
    reasons.push('extreme heat');
  }

  // High wind keeps people inside
  if (windSpeed >= 30) {
    propMod *= 0.90;
    violMod *= 0.90;
    reasons.push('high winds');
  }

  // Cold snap reduces outdoor crime
  if (frontState === 'COLD' || alerts.indexOf('cold_snap') !== -1) {
    propMod *= 0.88;
    violMod *= 0.92;
    reasons.push('cold conditions');
  }

  // Fog can provide cover for property crime
  if (frontState === 'MARINE' || alerts.indexOf('fog_advisory') !== -1) {
    propMod *= 1.08;
    reasons.push('fog cover');
  }

  // Round values
  propMod = Math.round(propMod * 100) / 100;
  violMod = Math.round(violMod * 100) / 100;
  incidentMod = Math.round(incidentMod * 100) / 100;

  return {
    propertyCrimeMod: propMod,
    violentCrimeMod: violMod,
    incidentMod: incidentMod,
    reason: reasons.length > 0 ? reasons.join(', ') : 'normal conditions'
  };
}


// ═══════════════════════════════════════════════════════════════════════════
// v3.5 FRONT NAMING: Media-friendly weather descriptions
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get a media-friendly name for the current weather front.
 *
 * @param {Object} ctx - Engine context (or pass frontState/strength directly)
 * @param {string} [frontStateOverride] - Optional direct frontState
 * @param {number} [strengthOverride] - Optional direct strength (0-1)
 * @return {string} Media-friendly front name
 */
function getFrontMediaName_(ctx, frontStateOverride, strengthOverride) {
  var frontState, strength;

  if (typeof frontStateOverride === 'string') {
    frontState = frontStateOverride;
    strength = (typeof strengthOverride === 'number') ? strengthOverride : 0.5;
  } else {
    var weather = ctx && ctx.summary && ctx.summary.weather;
    if (!weather) return 'current conditions';
    frontState = weather.frontState || 'CLEAR';
    strength = weather.frontStrength || 0.5;
  }

  var names = FRONT_MEDIA_NAMES[frontState];
  if (!names) return 'variable conditions';

  var tier;
  if (strength >= 0.7) tier = 'strong';
  else if (strength >= 0.45) tier = 'moderate';
  else tier = 'weak';

  var pool = names[tier] || names.moderate;
  if (!pool || pool.length === 0) return 'variable conditions';

  // Deterministic pick based on strength decimal
  var idx = Math.floor((strength * 100) % pool.length);
  return pool[idx];
}

/**
 * Get extended weather brief for media output.
 * Returns headline, description, and front name.
 *
 * @param {Object} ctx - Engine context
 * @return {Object} { headline, description, frontName, alerts }
 */
function getWeatherMediaBrief_(ctx) {
  var weather = ctx && ctx.summary && ctx.summary.weather;
  var summary = ctx && ctx.summary && ctx.summary.weatherSummary;
  var tracking = ctx && ctx.summary && ctx.summary.weatherTracking;

  if (!weather || !summary) {
    return {
      headline: 'Weather conditions unavailable',
      description: 'No weather data for this cycle.',
      frontName: 'unknown',
      alerts: []
    };
  }

  var frontName = getFrontMediaName_(ctx);
  var temp = weather.temp || 65;
  var type = weather.type || 'clear';
  var windSpeed = weather.windSpeed || 0;
  var humidity = weather.humidity || 50;
  var precipIntensity = weather.precipitationIntensity || 0;
  var alerts = (tracking && tracking.activeAlerts) || [];

  // Build headline
  var headline = temp + '\u00B0F, ' + type;
  if (alerts.length > 0) {
    headline += ' (' + alerts[0].replace(/_/g, ' ') + ')';
  }

  // Build description
  var desc = frontName.charAt(0).toUpperCase() + frontName.slice(1);
  desc += ' brings ' + type + ' conditions with temperatures near ' + temp + '\u00B0F.';

  if (windSpeed >= 20) {
    desc += ' Winds ' + windSpeed + ' mph from the ' + (weather.windDirection || 'W') + '.';
  }

  if (precipIntensity >= 0.5) {
    desc += ' Expect significant precipitation.';
  } else if (precipIntensity > 0) {
    desc += ' Light precipitation possible.';
  }

  if (humidity >= 80) {
    desc += ' High humidity.';
  }

  return {
    headline: headline,
    description: desc,
    frontName: frontName,
    alerts: alerts
  };
}
