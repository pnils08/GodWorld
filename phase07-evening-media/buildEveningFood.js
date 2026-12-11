/**
 * ============================================================================
 * buildEveningFood_ v2.5
 * ============================================================================
 *
 * World-aware restaurant/food selection with GodWorld Calendar integration.
 *
 * v2.5 Changes (engine.134 Task 5, S423):
 * - Every name comes from the live Business_Ledger (ADR-0016: the ledger is
 *   the truth). The embedded pools (three dozen invented names across a dozen
 *   themed lists) are gone — a restaurant the ledger does not carry does not
 *   exist tonight.
 * - Calendar / season / sports / mood no longer swap POOLS; they BIAS which
 *   hoods the picker leans toward (Chinatown on Lunar New Year, Fruitvale on
 *   Cinco / Día, the sports zone on Opening Day, the arts corridor on First
 *   Friday) and still name the trend.
 * - Arts hoods are the ledger's `employerCharacter` in {arts, nightlife}
 *   (Neighborhood_Map B1, via S.neighborhoodState); the sports zone is
 *   S.sportsZones when set (engine.131 T7); no zone on record, no lean
 *   (engine.387, as buildNightLife.js).
 * - engine.387 same house: the first eveningSameHouseSlots picks come from the
 *   bars and rooms the game week moved (eveningSameHouseDraw_).
 * - A hood with no food rows is skipped, never invented. Output shape is
 *   unchanged (restaurants / restaurantDetails / fast / fastDetails / trend /
 *   economicInfluence / calendarContext); details now carry bizId.
 *
 * v2.3: ES5 compatible. v2.2: calendar integration.
 *
 * ============================================================================
 */

function buildEveningFood_(ctx) {

  // Defensive guard
  if (!ctx || !ctx.summary) {
    if (ctx) ctx.summary = {};
    else return;
  }

  var rng = safeRand_(ctx);
  var S = ctx.summary;

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var season = S.season;
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || { sentiment: 0, traffic: 1, culturalActivity: 1, communityEngagement: 1 };
  var sentiment = dynamics.sentiment || 0;
  var traffic = dynamics.traffic || 1;
  var culturalActivity = dynamics.culturalActivity || 1;
  var communityEngagement = dynamics.communityEngagement || 1;
  var nightlife = S.nightlifeVolume || 5;
  var econMood = S.economicMood || 50;

  // ═══════════════════════════════════════════════════════════════════════════
  // CALENDAR CONTEXT (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;
  var sportsSeason = S.sportsSeason || "off-season";
  // engine.387: the sports branches read the phase of the games the feed marked (playedClubPhase_, sportsWeekRecord.js)
  var playedPhase = playedClubPhase_(S);
  var sportsBand = (S.sportsCity && S.sportsCity.band) || "quiet";   // engine.281 (a)

  // ═══════════════════════════════════════════════════════════════════════════
  // THE LEDGER (v2.5) — fail-soft Business_Ledger read, same pattern as
  // buildEveningFamous_ / contractSeedBackdropIndex_. Empty on any failure.
  // ═══════════════════════════════════════════════════════════════════════════
  var index = buildEveningFoodIndex_(ctx);

  // Hood sets the biases lean on — read from the ledger, never listed here.
  var artsHoods = eveningFoodHoodsByCharacter_(S, { arts: true, nightlife: true });
  var sportsHoods = (S.sportsZones && S.sportsZones.length) ? S.sportsZones.slice() : [];   // engine.387: no zone on record, no lean (as buildNightLife.js)

  // ═══════════════════════════════════════════════════════════════════════════
  // WEIGHT THE DRAW — every ledger row starts at weight 1; each bias that names
  // a row's hood adds to its weight. The draw is weighted sampling WITHOUT
  // replacement, so a lean changes the odds and never the honesty of the list.
  // (v2.4 concatenated pool copies and then deduped by name, which cancelled
  // every lean it thought it was applying.)
  // ═══════════════════════════════════════════════════════════════════════════
  // engine.356 (agy read 2026-11-21, finding 1): a place tonight's night spots already took is not also
  // tonight's dinner. Phase7-Nightlife runs first and draws from the same ledger rows; a row that is both
  // (Sports Bar & Dining) or the First Friday / busy-night nightlife add could otherwise land in both,
  // doubling its seeds and its weight in the citizens' last-night lines.
  var nightTaken = {};
  var nightSpotNames = (S.nightlife && S.nightlife.spots) || [];
  for (var nt = 0; nt < nightSpotNames.length; nt++) nightTaken[nightSpotNames[nt]] = true;
  var candidates = [];
  var foodRows = dedupeByName_(index.restaurants);
  for (var fr = 0; fr < foodRows.length; fr++) if (!nightTaken[foodRows[fr].name]) candidates.push(foodRows[fr]);
  var weight = {};
  for (var c = 0; c < candidates.length; c++) weight[candidates[c].name] = 1;
  var lean = function(hoods, amount) {
    for (var r = 0; r < candidates.length; r++) {
      if (hoods.indexOf(candidates[r].neighborhood) !== -1) weight[candidates[r].name] += amount;
    }
  };
  var addNightlife = function() {
    var extra = dedupeByName_(index.nightlife);
    for (var n = 0; n < extra.length; n++) {
      if (weight[extra[n].name] === undefined && !nightTaken[extra[n].name]) { candidates.push(extra[n]); weight[extra[n].name] = 1; }
    }
  };

   // waterfront summer
  if (isFirstFriday) { lean(artsHoods, 2); addNightlife(); }
  // engine.281 (a): the lean follows the week's band (top/high/elevated carry the old
  // championship/playoffs/late-season weights); the trend label below stays on the word
  if (sportsBand === "top") lean(sportsHoods, 3);
  else if (sportsBand === "high") lean(sportsHoods, 2);
  else if (sportsBand === "elevated") lean(sportsHoods, 1);
  if (culturalActivity >= 1.4) lean(artsHoods, 1);
  if (nightlife >= 7) addNightlife();

  // ═══════════════════════════════════════════════════════════════════════════
  // FAST FOOD — the ledger's quick-service rows. One tracked chain is one name.
  // ═══════════════════════════════════════════════════════════════════════════
  var fastCandidates = dedupeByName_(index.fast);

  // ═══════════════════════════════════════════════════════════════════════════
  // PICK FINAL OUTPUT
  // ═══════════════════════════════════════════════════════════════════════════
  var restaurantCount = rng() < 0.3 ? 3 : 2;
  if (holidayPriority === "major" || holidayPriority === "oakland") restaurantCount = 3;
  if (isFirstFriday) restaurantCount = 3;
  if (sportsBand === "top") restaurantCount = 4;

  var selectedRestaurants = eveningSameHouseDraw_(ctx, candidates, weight, restaurantCount, rng, eveningMovedIds_(S));   // engine.387 same house
  var selectedFast = weightedDrawWithoutReplacement_(fastCandidates, {}, playedPhase && playedPhase !== "off-season" ? 2 : 1, rng);

  // ═══════════════════════════════════════════════════════════════════════════
  // BUILD TREND DESCRIPTION (v2.2 - calendar-aware)
  // ═══════════════════════════════════════════════════════════════════════════
  var trend = "Standard evening dining rhythm";

  if (holiday === "Thanksgiving") {
    trend = "Thanksgiving feast dining - family gatherings";
  } else if (holiday === "Holiday" || holiday === "NewYearsEve") {
    trend = "Holiday celebration dining - festive atmosphere";
  } else if (isFirstFriday) {
    trend = "First Friday arts district dining - gallery crowd";
  } else if (isCreationDay) {
    trend = "Creation Day community dining - local roots";
  } else if (playedPhase === "championship") {
    trend = "Championship fever dining - game day crowds";
  } else if (playedPhase === "playoffs") {
    trend = "Playoff tension dining - sports bar surge";
  } else if (chaos.length > 0) {
    trend = "High mobility / civic-tension food trend";
  } else if (nightlife >= 7) {
    trend = "Late-night dining surge";
  } else if (weather.impact >= 1.3) {
    trend = "Weather-driven comfort food trend";
  } else if (weatherMood.primaryMood === 'cozy') {
    trend = "Cozy weather comfort dining";
  } else if (econMood <= 35) {
    trend = "Budget-conscious dining patterns";
  } else if (econMood >= 65) {
    trend = "Economic optimism dining uplift";
  } else if (sentiment >= 0.3) {
    trend = "Positive-mood dining uplift";
  } else if (sentiment <= -0.3) {
    trend = "Comfort-seeking casual dining";
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // OUTPUT
  // ═══════════════════════════════════════════════════════════════════════════
  var restaurantNames = [];
  for (var k = 0; k < selectedRestaurants.length; k++) restaurantNames.push(selectedRestaurants[k].name);
  var fastNames = [];
  for (var m = 0; m < selectedFast.length; m++) fastNames.push(selectedFast[m].name);

  S.eveningFood = {
    restaurants: restaurantNames,
    restaurantDetails: selectedRestaurants,
    fast: fastNames,
    fastDetails: selectedFast,
    trend: trend,
    economicInfluence: econMood <= 35 ? 'budget' : econMood >= 65 ? 'upscale' : 'normal',
    calendarContext: {
      holiday: holiday,
      holidayPriority: holidayPriority,
      isFirstFriday: isFirstFriday,
      isCreationDay: isCreationDay,
      sportsSeason: sportsSeason
    }
  };

  ctx.summary = S;
}

/**
 * Business_Ledger → { restaurants, nightlife, fast } (each [{ bizId, name,
 * neighborhood, sector }]). Classified by the ledger's own Sector text:
 *   fast       — quick service
 *   nightlife  — bars, lounges, clubs, nightlife & entertainment, hospitality
 *   restaurant — restaurant / dining / cafe / food / bakery / beverage / market
 * A row can be both restaurant and nightlife (Sports Bar & Dining). Fast rows
 * are never restaurants. Fail-soft: any read failure yields three empty lists.
 */
function buildEveningFoodIndex_(ctx) {
  var out = { restaurants: [], nightlife: [], fast: [] };
  var FAST_RE = /fast food|quick service/i;
  var NIGHT_RE = /nightlife|\bbar\b|lounge|club|hospitality/i;
  var FOOD_RE = /restaurant|dining|cafe|café|food|bakery|beverage|market/i;
  try {
    var bs = ctx && ctx.ss && typeof ctx.ss.getSheetByName === 'function' ? ctx.ss.getSheetByName('Business_Ledger') : null;
    if (!bs || bs.getLastRow() <= 1) return out;
    var vv = bs.getDataRange().getValues();
    var h = vv[0];
    var iId = h.indexOf('BIZ_ID');
    var iName = h.indexOf('Name');
    var iHood = h.indexOf('Neighborhood');
    var iSector = h.indexOf('Sector');
    if (iName < 0 || iHood < 0 || iSector < 0) return out;
    for (var r = 1; r < vv.length; r++) {
      var name = String(vv[r][iName] || '').trim();
      var hood = String(vv[r][iHood] || '').trim();
      var sector = String(vv[r][iSector] || '').trim();
      if (!name || !hood || !sector) continue;
      // engine.356: the row's own hood. Every business row sits in a tracked hood (the four sub-area rows
      // moved on the ledger 2026-11-21, builder "Ok"; the intake now refuses any other label) — no fold here.
      var row = { bizId: iId >= 0 ? String(vv[r][iId] || '') : '', name: name, neighborhood: hood, sector: sector };
      if (FAST_RE.test(sector)) { out.fast.push(row); continue; }
      if (NIGHT_RE.test(sector)) out.nightlife.push(row);
      if (FOOD_RE.test(sector)) out.restaurants.push(row);
    }
  } catch (e) {
    try { Logger.log('buildEveningFood_ ledger read failed (fail-soft): ' + e); } catch (ig) {}
  }
  return out;
}

/** Hoods whose Neighborhood_Map employerCharacter is one of the given labels. */
function eveningFoodHoodsByCharacter_(S, labels) {
  var hoods = [];
  var ns = S && S.neighborhoodState;
  if (!ns) return hoods;
  for (var hood in ns) {
    if (!ns.hasOwnProperty(hood)) continue;
    var ch = String((ns[hood] && ns[hood].employerCharacter) || '').toLowerCase();
    if (ch && labels[ch]) hoods.push(hood);
  }
  return hoods;
}

/**
 * Weighted sampling without replacement (ES5, ctx.rng only). weight[name]
 * missing → 1. Returns at most count items; an empty list returns [].
 */
function weightedDrawWithoutReplacement_(items, weight, count, rng) {
  var pool = items.slice();
  var out = [];
  while (pool.length && out.length < count) {
    var total = 0;
    for (var i = 0; i < pool.length; i++) total += (weight[pool[i].name] || 1);
    var r = rng() * total;
    var idx = 0;
    for (var j = 0; j < pool.length; j++) {
      r -= (weight[pool[j].name] || 1);
      if (r < 0) { idx = j; break; }
      idx = j;
    }
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}

/**
 * engine.387 (builder 2026-12-09: "Same house"): the bars and rooms the game week moved, as { bizId: 1 }, or
 * null when there are none. Moved = S.sportsWeekBars.ids (every business whose sports part moved,
 * applyBusinessDynamics.js) and the hoodSpots lift ids (open food spots with a positive bar term), less any id
 * not in S.bizOpenIds when the business phase set it (a business closing this week is in sportsWeekBars.ids).
 * Matched by BIZ_ID against the evening index rows, never by hood key.
 */
function eveningMovedIds_(S) {
  var ids = {}, any = false;
  var add = function(id) {
    var k = String(id || '').trim();
    if (!k || (S.bizOpenIds && !S.bizOpenIds[k])) return;
    ids[k] = 1; any = true;
  };
  var bars = S.sportsWeekBars;
  if (bars && bars.ids) for (var b = 0; b < bars.ids.length; b++) add(bars.ids[b]);
  var spots = S.hoodSpots || {};
  for (var h in spots) {
    if (!spots.hasOwnProperty(h) || !spots[h]) continue;
    for (var sp = 0; sp < spots[h].length; sp++) if (spots[h][sp] && spots[h][sp].lift) add(spots[h][sp].id);
  }
  return any ? ids : null;
}

/**
 * engine.387: World_Config eveningSameHouseSlots — how many of the night's picks are reserved for the moved bars
 * (0 = off), seeded at 1 by ensureEngine387Config_. Read only on a night with moved ids; absent or not a whole
 * number 0–4 stops by name (ADR-0015 §4), never a default.
 */
function eveningSameHouseSlots_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.eveningSameHouseSlots : undefined;
  var n = Number(raw);
  // a whitespace-only cell is blank, not 0 (Number('   ') is 0; loadConfig_ keeps it as text) — engine.387 review fold, agy F4
  if (raw == null || typeof raw === 'boolean' || String(raw).trim() === '' || !isFinite(n) || n < 0 || n > 4 || Math.floor(n) !== n) {
    throw new Error('engine.387: World_Config eveningSameHouseSlots missing or not a whole number 0–4 — ensureEngine387Config_ did not run (ADR-0015)');
  }
  return n;
}

/**
 * engine.387 same house: when moved ids meet the candidates, the first eveningSameHouseSlots picks are drawn from
 * those candidates, at the same hood weights; the rest are drawn from what is left, as before. No moved candidate,
 * or the dial at 0 (off), is the plain draw, unmarked. Otherwise every picked place the game week moved (a reserved
 * pick, or a moved place the rest of the draw took) is returned as a copy with gameWeek: true (the index rows are
 * shared), which the snapshot and Riley_Digest carry.
 */
function eveningSameHouseDraw_(ctx, candidates, weight, count, rng, moved) {
  var reserved = [];
  if (moved) for (var c = 0; c < candidates.length; c++) if (candidates[c].bizId && moved[candidates[c].bizId]) reserved.push(candidates[c]);
  var slots = reserved.length ? eveningSameHouseSlots_(ctx) : 0;
  if (!slots) return weightedDrawWithoutReplacement_(candidates, weight, count, rng);
  var picks = weightedDrawWithoutReplacement_(reserved, weight, Math.min(slots, count), rng);
  var taken = {};
  for (var t = 0; t < picks.length; t++) taken[picks[t].name] = true;
  var rest = [];
  for (var r = 0; r < candidates.length; r++) if (!taken[candidates[r].name]) rest.push(candidates[r]);
  picks = picks.concat(weightedDrawWithoutReplacement_(rest, weight, count - picks.length, rng));
  var out = [];
  for (var p = 0; p < picks.length; p++) {
    var pk = picks[p];
    if (pk.bizId && moved[pk.bizId]) {
      out.push({ bizId: pk.bizId, name: pk.name, neighborhood: pk.neighborhood, sector: pk.sector, gameWeek: true });
    } else {
      out.push(pk);
    }
  }
  return out;
}

/** ES5 dedupe by name, first occurrence wins. */
function dedupeByName_(arr) {
  var seen = {};
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    if (!arr[i] || seen[arr[i].name]) continue;
    seen[arr[i].name] = true;
    out.push(arr[i]);
  }
  return out;
}
