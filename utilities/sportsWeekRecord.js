/**
 * engine.202 — pure, shared WeekRecord grammar for Apps Script and Node.
 * Ordered H:W / H:L / A:W / A:L tokens, separated by whitespace.
 * Blank is unreported; "none" explicitly reports no games this Cycle.
 * Does not infer venues, outcomes, a season record, or a carried streak.
 */
function parseSportsWeekRecord_(raw) {
  var text = raw == null ? '' : String(raw).trim();
  if (!text) return null;
  var games = [];
  var wins = 0, losses = 0, home = 0, away = 0;
  if (text.toLowerCase() !== 'none') {
    var tokens = text.toUpperCase().split(/\s+/);
    for (var i = 0; i < tokens.length; i++) {
      var match = /^([HA]):([WL])$/.exec(tokens[i]);
      if (!match) throw new Error('WeekRecord: use ordered H:W H:L A:W A:L tokens, or none');
      games.push({ venue: match[1], result: match[2] });
      if (match[1] === 'H') home++; else away++;
      if (match[2] === 'W') wins++; else losses++;
    }
  }
  return {
    value: games.length ? games.map(function(g) { return g.venue + ':' + g.result; }).join(' ') : 'none',
    games: games,
    wins: wins,
    losses: losses,
    record: wins + '-' + losses,
    gamesPlayed: games.length,
    homeGames: home,
    awayGames: away,
    firstResult: games.length ? games[0].result : null
  };
}

function sportsWeekForEntry_(entry) {
  var week = parseSportsWeekRecord_(entry.weekRecord);
  if (!week) return null;
  var expectedType = week.gamesPlayed ? 'game-result' : 'season-state';
  if (String(entry.eventType || '').toLowerCase() !== expectedType) {
    throw new Error('WeekRecord: ' + (week.gamesPlayed ? 'games require game-result' : 'none requires season-state'));
  }
  return week;
}

// Two weekly reports for one franchise in one Cycle: game rows fold in played
// (row) order; anything involving an explicit no-games week is a duplicate.
function foldSportsWeeks_(first, next, label) {
  if (!first.gamesPlayed || !next.gamesPlayed) throw new Error('duplicate WeekRecord: ' + label);
  return parseSportsWeekRecord_(first.value + ' ' + next.value);
}

// Null means no weekly report: callers may use their historical reader.
// An explicit no-games week returns carry and forbids stale-result fallback.
function sportsWeeklyResult_(entries, matchesTeam) {
  var weekly = null, selected = null;
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i];
    if (!matchesTeam(entry.teamsUsed) || !String(entry.weekRecord || '').trim()) continue;
    var candidate = sportsWeekForEntry_(entry);
    if (weekly) {
      // One token per game row is how the builder types a series (2026-09-26):
      // game rows fold in row order into one week; the first row stays the
      // week's anchor. A no-games week never folds with games.
      weekly = foldSportsWeeks_(weekly, candidate, 'casino franchise');
      continue;
    }
    weekly = candidate;
    selected = entry;
  }
  if (!weekly) return null;
  if (!weekly.gamesPlayed) return { kind: 'carry' };
  return {
    kind: 'settle',
    franchiseWon: weekly.firstResult === 'W',
    eventId: [selected.cycle, selected.teamsUsed, 'week', 1, weekly.firstResult].join('|'),
    entry: selected
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// engine.208 C3 — the week object, ONE baseline shared with engine.204/205
// (docs/research/2026-10-02-engine-208-fandom-dial-read-before.md §2.9 + Revision 1;
// docs/research/2026-10-03-engine-204-205-game-day-economy-read-before.md §2.1/§2.7).
// Stateless: the feed tab is the record. history = { franchise: { cycle: {w, l} } }
// from accepted WeekRecord game cells of EARLIER Cycles (the current Cycle is never
// part of its own expectation). 204/205 adds vol/stakes/reach/weight/signed/venue/median.
// Priors ruled 2026-10-03 (204/205 §4(i)): A's .750, Oaks .400 until 4 game weeks exist.
var SPORTS_EXPECT_PRIOR_ = { "A's": 0.75, 'Oaks': 0.4 };
var SPORTS_EXPECT_WINDOW_ = 8;      // trailing game weeks (Cycles with g > 0), survives the off-season
var SPORTS_EXPECT_MIN_WEEKS_ = 4;   // below this the prior stands
var SPORTS_SURPRISE_BAND_ = 0.2;    // 204/205 §2.7: |surprise| past this is a signed week
// raw season words whose held week is a playoff run (the seven round words alias to
// 'playoffs' for S.sportsSeason; the raw word survives here as the lens)
var SPORTS_RUN_LENS_ = {
  'playoffs': 1, 'post-season': 1, 'postseason': 1,
  'wild-card': 1, 'division-series': 1, 'league-championship': 1,
  'play-in': 1, 'first-round': 1, 'conference-semis': 1, 'conference-finals': 1,
  'world-series': 1, 'worldseries': 1, 'world series': 1, 'finals': 1
};

// one franchise's week: this Cycle's folded weekly result + the raw lens of its last row
function buildSportsWeek_(franchise, weekly, lens, historyByCycle, currentCycle) {
  var w = weekly ? weekly.wins : 0, l = weekly ? weekly.losses : 0;
  var wk = {
    g: w + l, w: w, l: l,
    h: weekly ? weekly.homeGames : 0, a: weekly ? weekly.awayGames : 0,
    lens: String(lens || '').trim().toLowerCase(),
    expectation: null, n: 0, surprise: 0, cls: 'none'
  };
  var cycles = [];
  for (var c in (historyByCycle || {})) {
    if (!historyByCycle.hasOwnProperty(c)) continue;
    var cy = Number(c), hv = historyByCycle[c];
    if (cy < currentCycle && hv && (hv.w + hv.l) > 0) cycles.push(cy);
  }
  cycles.sort(function(x, y) { return y - x; });
  cycles = cycles.slice(0, SPORTS_EXPECT_WINDOW_);
  wk.n = cycles.length;
  if (wk.n >= SPORTS_EXPECT_MIN_WEEKS_) {
    var sum = 0;
    for (var i = 0; i < cycles.length; i++) {
      var h = historyByCycle[cycles[i]];
      sum += h.w / (h.w + h.l);
    }
    wk.expectation = sum / wk.n;
  } else if (SPORTS_EXPECT_PRIOR_[franchise] != null) {
    wk.expectation = SPORTS_EXPECT_PRIOR_[franchise];
  }
  if (wk.g > 0 && wk.expectation != null) {
    var sp = (w / wk.g - wk.expectation) / 0.5;
    wk.surprise = sp > 1 ? 1 : (sp < -1 ? -1 : sp);
  }
  wk.cls = sportsWeekClass_(franchise, wk);
  return wk;
}

// the fan-side class (208 §2.9 C3, Revision 1 precedence). Ruling v: an Oaks losing week is
// -1 until the Oaks have four game weeks of their own; the A's prior makes a LOSS live at once.
function sportsWeekClass_(franchise, wk) {
  if (!wk.g) return 'none';
  if (wk.lens === 'championship' && wk.w >= 1) return 'TITLE';
  if (SPORTS_RUN_LENS_[wk.lens] && wk.w >= wk.l) return 'RUN';
  if (wk.w > wk.l && wk.surprise >= 0) return 'WIN';
  if (wk.w < wk.l && wk.surprise < -SPORTS_SURPRISE_BAND_ &&
      (wk.n >= SPORTS_EXPECT_MIN_WEEKS_ || franchise === "A's")) return 'LOSS';
  if (wk.w < wk.l) return 'LOSING_WEEK';
  return 'EVEN';
}

// the class -> the received fan line's tag (citizenDialMap); none/EVEN -> no signed line
var SPORTS_WEEK_TAG_ = {
  TITLE: 'Sports-Title', RUN: 'Sports-Run', WIN: 'Sports-Win',
  LOSS: 'Sports-Loss', LOSING_WEEK: 'Sports-LosingWeek'
};

// ─────────────────────────────────────────────────────────────────────────────
// engine.204/205 §2.1 — the second half of the week object: how much the week weighs
// on the city. Volume (games) is unsigned and lands at the venue; the result (surprise
// against the franchise's own expectation) is signed and lands city-wide at reach.
// Ruled 2026-10-03 (§4): weights A's 1.0 / Oaks 0.35 — engine.209 drifts them and moves
// them into Carry_Forward_Store with its writer; reach per round as the table below.
var SPORTS_FRANCHISE_WEIGHT_ = { "A's": 1.0, 'Oaks': 0.35 };
var SPORTS_DEPTH_MAX_ = 6;          // SPORTS_PHASE_DEPTH_.championship — stakes = depth / max
var SPORTS_VOL_GAMES_ = 3;          // vol = 1 - e^(-g/3): 1 game .28, 3 → .63, 7 → .90
// reach keys on the RAW lens first (the round words), then the canonical phase. A bare
// 'playoffs' names no round, so it reads as the entry round (.50); typing the round
// word is what reaches further.
var SPORTS_REACH_ = {
  'wild-card': 0.50, 'play-in': 0.50,
  'division-series': 0.60, 'first-round': 0.60,
  'league-championship': 0.75, 'conference-semis': 0.75,
  'conference-finals': 0.85,
  'off-season': 0.15, 'spring-training': 0.15, 'preseason': 0.15,
  'early-season': 0.25, 'regular-season': 0.25,
  'mid-season': 0.30, 'late-season': 0.40,
  'playoffs': 0.50, 'post-season': 0.50,
  'championship': 1.00
};
// §2.1 bands on the city's summed unsigned intensity; below 'normal' is quiet
var SPORTS_BANDS_ = [['top', 0.75], ['high', 0.50], ['elevated', 0.30], ['normal', 0.10]];
var SPORTS_BAND_RANK_ = { quiet: 0, normal: 1, elevated: 2, high: 3, top: 4 };

function sportsMedian_(vals) {
  if (!vals || !vals.length) return null;
  var b = vals.slice().sort(function(x, y) { return x - y; });
  var m = Math.floor(b.length / 2);
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
}

function sportsReach_(lens, phase) {
  if (SPORTS_REACH_[lens] != null) return SPORTS_REACH_[lens];
  if (SPORTS_REACH_[phase] != null) return SPORTS_REACH_[phase];
  return SPORTS_REACH_['off-season'];
}

// engine.209: the franchise's weight today — the carried, drifting value when the Cycle has one
// (S.franchiseWeight, seeded at Phase 1 from PREV_FRANCHISE_WEIGHT_JSON), else the ruled start.
function sportsFranchiseWeight_(franchise, weights) {
  if (weights && weights.hasOwnProperty(franchise)) {
    var w = Number(weights[franchise]);
    if (isFinite(w) && w >= 0) return w;
  }
  return SPORTS_FRANCHISE_WEIGHT_[franchise] || 0;
}

// one franchise-week's unsigned weight on the city: volume × stakes × franchise weight
function sportsUnsigned_(franchise, g, depth, weights) {
  var vol = g > 0 ? 1 - Math.exp(-g / SPORTS_VOL_GAMES_) : 0;
  return vol * (Math.max(0, depth) / SPORTS_DEPTH_MAX_) * sportsFranchiseWeight_(franchise, weights);
}

// engine.209 dials — World_Config keys (self-arm contract, engine94SheetContract.js). Absent
// keys (a harness with no config) read the defaults; a present-but-unusable key is an
// Engine_Errors row and no drift this Cycle (the engine.272 shape — never a throw Phase 9 swallows).
var FRANCHISE_WEIGHT_DEFAULTS_ = { resultRate: 0.02, tenureRate: 0.004, fanRate: 0.01, cap: 1.5, floor: 0.1 };
var FRANCHISE_WEIGHT_KEYS_ = { resultRate: 'franchiseWeightResultRate', tenureRate: 'franchiseWeightTenureRate',
  fanRate: 'franchiseWeightFanRate', cap: 'franchiseWeightCap', floor: 'franchiseWeightFloor' };
function franchiseWeightConfig_(ctx) {
  var cfg = {}, bad = [];
  for (var k in FRANCHISE_WEIGHT_KEYS_) {
    if (!FRANCHISE_WEIGHT_KEYS_.hasOwnProperty(k)) continue;
    var raw = ctx && ctx.config ? ctx.config[FRANCHISE_WEIGHT_KEYS_[k]] : undefined;
    if (raw === undefined) { cfg[k] = FRANCHISE_WEIGHT_DEFAULTS_[k]; continue; }
    var n = (raw === '' || raw === null || typeof raw === 'boolean') ? NaN : Number(raw);
    if (!isFinite(n) || n < 0) bad.push(FRANCHISE_WEIGHT_KEYS_[k] + '=' + String(raw));
    else cfg[k] = n;
  }
  if (!bad.length && cfg.floor > cfg.cap) bad.push('franchiseWeightFloor ' + cfg.floor + ' > franchiseWeightCap ' + cfg.cap);
  if (bad.length) {
    var err = new Error('engine.209: World_Config franchise weight dials not usable (' + bad.join(', ') + ') — no weight drift this Cycle');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-FranchiseWeight', err);
    if (typeof Logger !== 'undefined') Logger.log(err.message);
    return null;
  }
  return cfg;
}

// engine.209 (Mike S446: the weight drifts on results, tenure and attendance; derived, never
// authored). Phase 9, after the week is known. For every franchise that PLAYED this Cycle:
//   result     = resultRate × surprise        (beat its own expectation → up; fell short → down)
//   tenure     = tenureRate × (1 − w / cap)   (climbs by playing; slower near the cap)
//   attendance = fanRate × clamp((fansNow − trailing fans) / max(trailing, 1), −1, 1)
// A franchise with no game carries unchanged — a dynasty's weight is not lost over a winter.
// Returns the blob to save ({ f: { w, weeks, fans } }); null when the dials are unusable.
function driftFranchiseWeight_(ctx, S) {
  var cfg = franchiseWeightConfig_(ctx);
  if (!cfg) return null;
  var carry = (S && S.franchiseWeightCarry) || {};
  var weeks = (S && S.sportsWeek) || {};
  var reach = (S && S.sportsWeekReach) || {};
  var out = {};
  var names = {};
  for (var f in SPORTS_FRANCHISE_WEIGHT_) if (SPORTS_FRANCHISE_WEIGHT_.hasOwnProperty(f)) names[f] = true;
  for (var c in carry) if (carry.hasOwnProperty(c)) names[c] = true;
  for (var name in names) {
    if (!names.hasOwnProperty(name)) continue;
    var prev = carry[name] || {};
    var w = isFinite(Number(prev.w)) && prev.w !== undefined ? Number(prev.w) : (SPORTS_FRANCHISE_WEIGHT_[name] || 0);
    var played = Number(prev.weeks) || 0;
    var fans = Number(prev.fans) || 0;
    var wk = weeks[name];
    if (wk && wk.g > 0) {
      var surprise = Number(wk.surprise) || 0;
      var fansNow = reach[name] ? (Number(reach[name].fan) || 0) : 0;
      var result = cfg.resultRate * surprise;
      var tenure = cfg.tenureRate * Math.max(0, 1 - w / cfg.cap);
      var attendance = 0;
      if (fans > 0 || fansNow > 0) {
        var rel = (fansNow - fans) / Math.max(fans, 1);
        attendance = cfg.fanRate * Math.max(-1, Math.min(1, rel));
      }
      w = Math.max(cfg.floor, Math.min(cfg.cap, w + result + tenure + attendance));
      played += 1;
      fans = fans > 0 ? 0.8 * fans + 0.2 * fansNow : fansNow;
    }
    out[name] = { w: Math.round(w * 10000) / 10000, weeks: played, fans: Math.round(fans * 100) / 100 };
  }
  return out;
}

// Adds vol/stakes/reach/weight/unsigned/signed/venueShare/venue/median onto a 208 week.
// depth/phase: the caller's canonical reading of wk.lens; venue: the franchise's own
// stadium hoods; pastUnsigned: the franchise's earlier game weeks' unsigned (newest first).
function addSportsWeekIntensity_(franchise, wk, depth, phase, venue, pastUnsigned, weights) {
  wk.depth = depth;
  wk.vol = wk.g > 0 ? 1 - Math.exp(-wk.g / SPORTS_VOL_GAMES_) : 0;
  wk.stakes = Math.max(0, depth) / SPORTS_DEPTH_MAX_;
  wk.reach = sportsReach_(wk.lens, phase);
  wk.weight = sportsFranchiseWeight_(franchise, weights);   // engine.209: carried + drifting
  wk.unsigned = wk.vol * wk.stakes * wk.weight;
  wk.signed = wk.unsigned * wk.surprise;
  wk.venueShare = wk.g > 0 ? wk.h / wk.g : 0;
  wk.venue = (venue || []).slice();
  var nz = [];
  for (var i = 0; i < (pastUnsigned || []).length; i++) if (pastUnsigned[i] > 0) nz.push(pastUnsigned[i]);
  wk.median = nz.length >= SPORTS_EXPECT_MIN_WEEKS_ ? sportsMedian_(nz) : null;
  return wk;
}

// S.sportsCity: the scalar group's one reading of the week. pastCity = the city's summed
// unsigned on its earlier sports weeks (newest first). Quiet below .10, or below half the
// city's own trailing median once four weeks exist (§15: the downside without a loss).
function buildSportsCity_(weeks, pastCity) {
  var city = { intensity: 0, signed: 0, reach: 0, games: 0, median: null, band: 'quiet' };
  for (var f in (weeks || {})) {
    if (!weeks.hasOwnProperty(f)) continue;
    var wk = weeks[f];
    city.intensity += wk.unsigned || 0;
    city.signed += wk.signed || 0;
    city.games += wk.g || 0;
    if (wk.g > 0 && wk.reach > city.reach) city.reach = wk.reach;
  }
  var nz = [];
  for (var i = 0; i < (pastCity || []).length; i++) if (pastCity[i] > 0) nz.push(pastCity[i]);
  if (nz.length >= SPORTS_EXPECT_MIN_WEEKS_) city.median = sportsMedian_(nz);
  var floorMedian = city.median != null && city.intensity < city.median / 2;
  if (!floorMedian) {
    for (var b = 0; b < SPORTS_BANDS_.length; b++) {
      if (city.intensity >= SPORTS_BANDS_[b][1]) { city.band = SPORTS_BANDS_[b][0]; break; }
    }
  }
  return city;
}

// band comparisons for consumers: sportsBandAtLeast_(S.sportsCity, 'high')
function sportsBandAtLeast_(city, band) {
  return !!city && (SPORTS_BAND_RANK_[city.band] || 0) >= (SPORTS_BAND_RANK_[band] || 0);
}

// engine.281 (a): the old phase-word ladder read off the week, for the numeric sites that
// keep a full ladder. Band top/high/elevated → 'championship'/'playoffs'/'late-season' (the
// read-before §2.2 mapping); a championship/post-season/late-season lens on a lower band
// reads 'regular-season' (normal: an ordinary game week) or '' (quiet: no games, Q1 — no
// rung fires); every other lens word passes through. Prose and pools keep the lens itself.
var SPORTS_BAND_RUNG_ = { top: 'championship', high: 'playoffs', elevated: 'late-season' };
var SPORTS_RULED_LENS_ = { 'championship': 1, 'playoffs': 1, 'post-season': 1, 'late-season': 1 };
function sportsRung_(lens, city) {
  var band = (city && city.band) || 'quiet';
  if (SPORTS_BAND_RUNG_[band]) return SPORTS_BAND_RUNG_[band];
  if (SPORTS_RULED_LENS_[lens]) return band === 'normal' ? 'regular-season' : '';
  return lens || 'off-season';
}

// engine.387 (builder 2026-12-09: "the events should fire based on what Oakland Sports Feed tells you the
// games are doing"): the night's sports prose reads the phase of the games played this Cycle, not the season
// word. Played = g > 0 (the feed's WeekRecord marks, the game-night and clubplayed test); the phase is the
// club's gamePhase (deriveSportsWeekFromFeed_). The deepest gameDepth among clubs that played wins; '' when
// no club played or none has a phase. post-season reads as 'playoffs' (both depth 5; the round words already
// alias there). Under the Maker override (sportsAtmosphereEnabled) the declared word passes through unchanged.
function playedClubPhase_(S) {
  if (S.sportsAtmosphereEnabled === true) return S.sportsSeason;
  var weeks = S.sportsWeek || {};
  var best = '', bestDepth = -1;
  for (var f in weeks) {
    if (!weeks.hasOwnProperty(f)) continue;
    var wk = weeks[f];
    if (!(wk && wk.g > 0) || !wk.gamePhase) continue;
    var d = Number(wk.gameDepth) || 0;
    if (d > bestDepth) { bestDepth = d; best = wk.gamePhase; }
  }
  return best === 'post-season' ? 'playoffs' : best;
}

// engine.205 slice D (bars fill, engine.47 Hop 6): the week's signed result as one hood's
// bars and restaurants feel it. Per franchise that played: its home games land at its own
// venue (venueShare), its away games are watch parties in the nightlife hoods at the round's
// reach. nightlifeOn = the hood's NightlifeProfile sits at or above the city's own median
// (SIM_DOCTRINE §15, a band on the middle). Share capped at 1 per franchise; no game → 0.
function sportsBarTerm_(weeks, hood, nightlifeOn) {
  var t = 0;
  for (var f in (weeks || {})) {
    if (!weeks.hasOwnProperty(f)) continue;
    var wk = weeks[f];
    if (!(wk && wk.g > 0) || !wk.signed) continue;
    var vs = Number(wk.venueShare) || 0;
    var share = ((wk.venue || []).indexOf(hood) >= 0 ? vs : 0) +
      (nightlifeOn ? (1 - vs) * (Number(wk.reach) || 0) : 0);
    t += wk.signed * Math.min(1, share);
  }
  return t;
}

// engine.203d (S447 D3: inactivity drifts toward the city's baseline across Cycles, never a
// snap and never a hold; builder 2026-10-07: "slow fade for title, upset first on a loss").
// A franchise with no game this Cycle carries the aftermath of its LAST game week instead of
// re-reading its carried row fields. Stateless from the tab like the expectation (C3): the last
// game week, its lens and its share are re-read from the feed every Cycle.
//   title  (a won championship week, the TITLE class)     → share × rate^quiet, no dip
//   upset  (a postseason week that was not a title — the club went out — or any losing week)
//          → the city is upset first: −|share| held on the first quiet week, then × rate^(quiet−1)
//   fade   (any other last game week)                     → share × rate^quiet
// The upset is the last share itself turned against the city, not a new constant, so it is as
// large as what the club meant to the city that week (an expansion preseason costs little).
var SPORTS_FADE_DEFAULT_ = 0.85;    // read-before 208 C10; World_Config sportsFadeRate
var SPORTS_FADE_FLOOR_ = 0.01;      // below this the aftermath is spent — zero, not a residue

// the franchise's latest game week before currentCycle in {cycle: {w, l}}; null when none
function sportsLastGameWeek_(historyByCycle, currentCycle) {
  var best = null;
  for (var c in (historyByCycle || {})) {
    if (!historyByCycle.hasOwnProperty(c)) continue;
    var cy = Number(c), hv = historyByCycle[c];
    if (cy < currentCycle && hv && (hv.w + hv.l) > 0 && (!best || cy > best.cycle)) {
      best = { cycle: cy, w: hv.w, l: hv.l };
    }
  }
  return best;
}

// the season-end reading of a last game week; rawLens = the raw SeasonType of that Cycle's last row
function sportsAftermathKind_(lastWeek, rawLens) {
  var lens = String(rawLens || '').trim().toLowerCase();
  if (lens === 'championship' && lastWeek.w >= 1) return 'title';   // sportsWeekClass_ TITLE
  if (lens === 'championship' || SPORTS_RUN_LENS_[lens] || lastWeek.w < lastWeek.l) return 'upset';
  return 'fade';
}

// the aftermath's share of city mood after `quiet` Cycles without a game (quiet >= 1)
function sportsAftermathShare_(lastShare, kind, quiet, rate) {
  var v = kind === 'upset'
    ? -Math.abs(lastShare) * Math.pow(rate, Math.max(0, quiet - 1))
    : lastShare * Math.pow(rate, quiet);
  return Math.abs(v) < SPORTS_FADE_FLOOR_ ? 0 : v;
}

// World_Config sportsFadeRate: absent = the default; unusable = Engine_Errors row and no
// aftermath this Cycle (the engine.209/272 shape). 0 would be the snap and 1 the hold, so the
// usable range is 0 < rate < 1.
function sportsFadeRateConfig_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.sportsFadeRate : undefined;
  if (raw === undefined) return SPORTS_FADE_DEFAULT_;
  var n = (raw === '' || raw === null || typeof raw === 'boolean') ? NaN : Number(raw);
  if (isFinite(n) && n > 0 && n < 1) return n;
  var err = new Error('engine.203d: World_Config sportsFadeRate not usable (' + String(raw) +
    ') — no sports aftermath this Cycle');
  if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase2-SportsFeed', err);
  if (typeof Logger !== 'undefined') Logger.log(err.message);
  return null;
}

// engine.206 cut 2 (builder 2026-10-27: "the streaks or teams success and if is playoffs should be
// what drives it to be a headline"; the bar, picked from 4 / 5 / 6: "5 in a row"). The feed's typed
// Streak (W5 / L6) is the run the franchise is on at its last row of the Cycle. It never sizes the
// week — signed and every reader of it stay as they are; it only carries a week whose own size sits
// under the .15 gate to the business desk (economicRippleEngine SPORTS_WEEK).
var SPORTS_STREAK_HEADLINE_DEFAULT_ = 5;

function parseSportsStreak_(raw) {
  var m = /^([WL])(\d+)$/i.exec(raw == null ? '' : String(raw).trim());
  return m ? { dir: m[1].toUpperCase(), n: Number(m[2]) } : null;
}

// World_Config sportsStreakHeadline: absent = the default; an integer 2..30 is used; anything else =
// Engine_Errors row and no streak headline this Cycle (the .15 gate still runs) — the fade-rate shape.
function sportsStreakHeadlineConfig_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.sportsStreakHeadline : undefined;
  if (raw === undefined) return SPORTS_STREAK_HEADLINE_DEFAULT_;
  var n = (raw === '' || raw === null || typeof raw === 'boolean') ? NaN : Number(raw);
  if (isFinite(n) && Math.floor(n) === n && n >= 2 && n <= 30) return n;
  var err = new Error('engine.206: World_Config sportsStreakHeadline not usable (' + String(raw) +
    ') — no streak headline this Cycle');
  if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase2-SportsFeed', err);
  if (typeof Logger !== 'undefined') Logger.log(err.message);
  return null;
}

// In place on S.sportsWeek, after the intensity: wk.streakRun = the parsed run (the week's last game row
// typed one), wk.streakHeadline = a game week on a run at or past the bar whose signed result does not
// run against it (a W run on a week below expectation, or an L run above it, carries nothing). bar null
// (unusable config) marks none.
// engine.331 (builder 2026-11-05: "pick 1 number and keep it consistent"; 11-06: "5 games sounds like
// the good numbers to use for the streaks"): wk.hotCold = 'hot' / 'cold' / '' is that same decision —
// the hot-/cold-streak story (processFeedSheet_) and the game-night readers (gameNightBucket_) read it.
function markSportsStreakHeadline_(weeks, bar) {
  for (var f in (weeks || {})) {
    if (!weeks.hasOwnProperty(f) || !weeks[f]) continue;
    var wk = weeks[f], run = parseSportsStreak_(wk.streak), signed = Number(wk.signed) || 0;
    var against = run && ((run.dir === 'W' && signed < 0) || (run.dir === 'L' && signed > 0));
    wk.streakRun = run;
    wk.streakHeadline = !!(bar && run && wk.g > 0 && run.n >= bar && !against);
    wk.hotCold = wk.streakHeadline ? (run.dir === 'W' ? 'hot' : 'cold') : '';
  }
  return weeks;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    sportsLastGameWeek_: sportsLastGameWeek_,
    sportsAftermathKind_: sportsAftermathKind_,
    sportsAftermathShare_: sportsAftermathShare_,
    sportsFadeRateConfig_: sportsFadeRateConfig_,
    SPORTS_STREAK_HEADLINE_DEFAULT_: SPORTS_STREAK_HEADLINE_DEFAULT_,
    parseSportsStreak_: parseSportsStreak_,
    sportsStreakHeadlineConfig_: sportsStreakHeadlineConfig_,
    markSportsStreakHeadline_: markSportsStreakHeadline_,
    SPORTS_FADE_DEFAULT_: SPORTS_FADE_DEFAULT_,
    parseSportsWeekRecord_: parseSportsWeekRecord_,
    sportsWeekForEntry_: sportsWeekForEntry_,
    sportsWeeklyResult_: sportsWeeklyResult_,
    foldSportsWeeks_: foldSportsWeeks_,
    buildSportsWeek_: buildSportsWeek_,
    sportsWeekClass_: sportsWeekClass_,
    SPORTS_WEEK_TAG_: SPORTS_WEEK_TAG_,
    SPORTS_EXPECT_PRIOR_: SPORTS_EXPECT_PRIOR_,
    SPORTS_FRANCHISE_WEIGHT_: SPORTS_FRANCHISE_WEIGHT_,
    sportsReach_: sportsReach_,
    sportsUnsigned_: sportsUnsigned_,
    sportsFranchiseWeight_: sportsFranchiseWeight_,
    franchiseWeightConfig_: franchiseWeightConfig_,
    driftFranchiseWeight_: driftFranchiseWeight_,
    FRANCHISE_WEIGHT_DEFAULTS_: FRANCHISE_WEIGHT_DEFAULTS_,
    addSportsWeekIntensity_: addSportsWeekIntensity_,
    buildSportsCity_: buildSportsCity_,
    sportsBandAtLeast_: sportsBandAtLeast_,
    sportsBarTerm_: sportsBarTerm_,
    playedClubPhase_: playedClubPhase_
  };
}
