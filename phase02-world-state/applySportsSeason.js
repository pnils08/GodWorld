/**
 * ============================================================================
 * applySportsSeason_ v3.0 (feed-driven, ES5)
 * ============================================================================
 *
 * ALL sports data comes from Oakland_Sports_Feed. No SimMonth derivation.
 * No invented seasons. If Mike didn't write it in the feed, it doesn't exist.
 *
 * Priority order:
 * 1) World_Config override (sportsState_Oakland) — Maker still rules
 * 2) Oakland_Sports_Feed entries for current cycle — SeasonType, TeamsUsed, etc.
 * 3) No feed rows this Cycle → "off-season" (no sports atmosphere; never guessed)
 *
 * v3.0 Changes:
 * - Removed deriveCanonSafeSeasonFromMonth_() — no SimMonth dependency
 * - Removed Chicago from season derivation (phased out after C91)
 * - applySportsSeason_() now reads Oakland_Sports_Feed directly
 * - Stores ALL feed entries for current cycle on S.sportsFeedEntries
 * - S.sportsSeason comes from feed SeasonType, not month mapping
 * - applySportsFeedTriggers_() Oakland-only
 *
 * ============================================================================
 */

function applySportsSeason_(ctx) {
  var S = ctx.summary;
  // engine.208 C3: the week object, per franchise; {} unless the feed is read (override / quiet).
  S.sportsWeek = {};
  // engine.204/205: the city's reading of the week — quiet unless a franchise played.
  // An override declares a season, never games, so it moves no number either.
  S.sportsCity = buildSportsCity_({}, []);

  // ─────────────────────────────────────────────────────────────
  // PRIORITY 1: World_Config override (Maker control)
  // ─────────────────────────────────────────────────────────────
  var oaklandOverride =
    ctx.config.sportsState_Oakland || ctx.config.sportsStateOakland || null;

  if (oaklandOverride) {
    S.sportsSeason = oaklandOverride;
    S.sportsSeasonOakland = oaklandOverride;
    S.sportsSource = "config-override";
    // Maker-declared state is the ONLY source that licenses invented sports
    // atmosphere (watch parties, playoff texture, drift nudges). Feed-driven
    // SeasonType must not — feed rows are Mike's game logs, not a license to
    // synthesize city-wide sports mood (S302 C122 "playoffs" contamination).
    S.sportsAtmosphereEnabled = true;
    S.sportsFeedSeasonType = "";
    S.sportsFeedEntries = [];
    // Maker override is a single city-wide declaration, not a per-team feed
    // read — both franchises answer to it (engine.131).
    S.sportsSeasonByTeam = {};

    // T7: an override declares the SEASON, never the geography. Where the
    // stadiums are is a fact of the built world, so it still comes from the feed.
    S.baylightOpenings = deriveBaylightOpenings_(ctx, S.cycleId || S.cycle || 0);
    S.sportsZones = deriveSportsZones_(S.baylightOpenings);

    S.activeSports = buildActiveSportsFromOverride_(oaklandOverride);

    Logger.log("applySportsSeason_ v3.0: Using World_Config override");
    Logger.log("  Oakland: " + oaklandOverride);

    ctx.summary = S;
    return;
  }

  // ─────────────────────────────────────────────────────────────
  // PRIORITY 2: Read Oakland_Sports_Feed for current cycle
  // ─────────────────────────────────────────────────────────────
  var currentCycle = S.cycleId || S.cycle || 0;
  var entries = readOaklandFeedEntries_(ctx, currentCycle);

  S.sportsFeedEntries = entries;

  if (entries.length > 0) {
    // engine.131 — the S302 gate, corrected.
    //
    // S302 was right that feed SeasonType is Mike's game-log metadata and NOT a
    // license for the engine to synthesize sports atmosphere; that was the C122
    // "playoffs" contamination. Its prescribed fix was `sportsAtmosphereEnabled`
    // plus guards at nine named generators, and those guards are installed and
    // stay armed — see docs/research/2026-07-07-simulation-narrative-open-items §2.
    //
    // What ALSO shipped, unprescribed, was a blanket sentinel pinning this field
    // to "off-season" on every feed-sourced cycle. Belt and suspenders. The
    // suspenders took out the city: ~92 dial-class branch sites across 44 files
    // went permanently inert, and the sentinel was PERSISTED to
    // Neighborhood_Map.SportsSeason for all 22 neighborhoods — the world record
    // saying there is no baseball while the A's sit 126-35.
    //
    // The seam S302 missed is invent-prose vs. move-dial. Writing "championship
    // fever" into World_Population lore that no feed row recorded is
    // contamination, and stays gated on sportsAtmosphereEnabled. A nightlife
    // multiplier rising because Mike actually recorded a postseason game is the
    // city responding to a real fact. That must read the truth.
    //
    // Published in Mike's own feed vocabulary, not an internal tier name —
    // downstream branches test 'championship'/'playoffs'/'late-season' directly,
    // so canonicalization is alias-only and every existing site keeps working.
    S.sportsSeasonByTeam = deriveSeasonByTeamFromFeed_(entries);
    S.sportsSeason = deepestSportsPhase_(S.sportsSeasonByTeam);
    S.sportsSeasonOakland = S.sportsSeason;

    var lastEntry = entries[entries.length - 1];
    S.sportsFeedSeasonType = lastEntry.seasonType || "unknown";
    S.sportsWeek = deriveSportsWeekFromFeed_(entries, ctx._sportsWeekHistory || {}, currentCycle);
    S.activeSports = deriveActiveSportsFromFeed_(entries);
    S.sportsSource = "oakland-feed";

    // engine.131 T7 — where the sport physically IS this cycle.
    S.baylightOpenings = deriveBaylightOpenings_(ctx, currentCycle);
    S.sportsZones = deriveSportsZones_(S.baylightOpenings);
    // engine.204/205: intensity on each franchise-week + the city's band (needs the venues)
    // engine.209: at each franchise's carried weight (Phase 1 seed), the ruled constants when none
    S.sportsCity = deriveSportsIntensity_(S.sportsWeek, ctx._sportsWeekHistory || {},
      ctx._sportsLensHistory || {}, S.baylightOpenings, currentCycle, S.franchiseWeight || null);
    // engine.206 cut 2: after the intensity (the run must agree with the week's signed result) — a week
    // on a run at the World_Config sportsStreakHeadline bar reaches the business desk.
    // engine.331: the same decision is the week's hotCold — the hot/cold story and every game-night reader.
    var streakBar = sportsStreakHeadlineConfig_(ctx);
    markSportsStreakHeadline_(S.sportsWeek, streakBar);
    for (var sk in S.sportsWeek) {
      if (S.sportsWeek.hasOwnProperty(sk) && S.sportsWeek[sk] && S.sportsWeek[sk].streakRun) {
        Logger.log('  sportsStreak ' + sk + ': ' + S.sportsWeek[sk].streak + ' bar ' + streakBar +
          (S.sportsWeek[sk].streakHeadline ? ' → business headline, ' + S.sportsWeek[sk].hotCold : ' → no headline'));
      }
    }
    // Unchanged and deliberate: the feed never licenses invented atmosphere.
    S.sportsAtmosphereEnabled = false;

    Logger.log("applySportsSeason_ v3.1: " + entries.length + " feed entries for cycle " + currentCycle);
    Logger.log("  Season: " + S.sportsSeason + " (deepest of " +
      describeSeasonByTeam_(S.sportsSeasonByTeam) + "), Active: " + S.activeSports.join(", "));
  } else {
    // No feed row for this cycle means no game was played, and the quiet case
    // is the normal case (applyGameNightMoments makes the same structural bet).
    // "off-season" stays correct here — and unlike the S302 sentinel it is not
    // masking a recorded fact, because there is no recorded fact.
    //
    // engine.131 note: this deliberately does NOT carry a team's phase forward
    // from an earlier cycle. Established feed law — "old team state does not
    // speak by itself" (docs/OAKLAND_SPORTS_FEED §Current flow). Changing that
    // is a separate decision with its own blast radius, not a rider on this one.
    S.sportsSeason = "off-season";
    S.sportsSeasonOakland = "off-season";
    S.sportsSeasonByTeam = {};
    S.sportsFeedSeasonType = "unknown";
    S.activeSports = [];
    S.sportsSource = "oakland-feed-empty";
    S.sportsAtmosphereEnabled = false;

    // T7: venue state is HISTORY, not this cycle's events. A quiet cycle with
    // no game does not move a franchise back out of its own stadium.
    S.baylightOpenings = deriveBaylightOpenings_(ctx, currentCycle);
    S.sportsZones = deriveSportsZones_(S.baylightOpenings);

    Logger.log("applySportsSeason_ v3.1: No feed entries for cycle " + currentCycle);
  }

  ctx.summary = S;
}


/**
 * Read all Oakland_Sports_Feed rows for the given cycle.
 * Returns array of structured entry objects.
 */
function readOaklandFeedEntries_(ctx, currentCycle) {
  var ss = ctx.ss;
  if (!ss) return [];

  var sheet = ss.getSheetByName('Oakland_Sports_Feed');
  if (!sheet) {
    Logger.log('readOaklandFeedEntries_: Oakland_Sports_Feed not found');
    return [];
  }

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  var headers = data[0];

  // Find column indices by header name
  var cycleCol = findColumnIndex_(headers, ['Cycle', 'cycle']);
  var seasonTypeCol = findColumnIndex_(headers, ['SeasonType', 'seasontype']);
  var eventTypeCol = findColumnIndex_(headers, ['EventType', 'eventtype']);
  var teamsCol = findColumnIndex_(headers, ['TeamsUsed', 'teamsused', 'Team', 'team']);
  var namesCol = findColumnIndex_(headers, ['NamesUsed', 'namesused']);
  var notesCol = findColumnIndex_(headers, ['Notes', 'notes']);
  var statsCol = findColumnIndex_(headers, ['Stats', 'stats']);
  var recordCol = findColumnIndex_(headers, ['Team Record', 'teamrecord', 'record']);
  var storyAngleCol = findColumnIndex_(headers, ['StoryAngle', 'storyangle']);
  var weekRecordCol = findColumnIndex_(headers, ['WeekRecord']);
  var playerMoodCol = findColumnIndex_(headers, ['PlayerMood', 'playermood']);
  var triggerCol = findColumnIndex_(headers, ['EventTrigger', 'eventtrigger', 'trigger']);
  var neighborhoodCol = findColumnIndex_(headers, ['HomeNeighborhood', 'homeneighborhood', 'neighborhood']);
  var streakCol = findColumnIndex_(headers, ['Streak', 'streak']);
  var fanSentimentCol = findColumnIndex_(headers, ['FanSentiment', 'fansentiment']);
  var franchiseCol = findColumnIndex_(headers, ['FranchiseStability', 'franchisestability']);
  var economicCol = findColumnIndex_(headers, ['EconomicFootprint', 'economicfootprint']);
  var communityCol = findColumnIndex_(headers, ['CommunityInvestment', 'communityinvestment']);
  var mediaProfileCol = findColumnIndex_(headers, ['MediaProfile', 'mediaprofile']);

  var feedTz = sportsFeedTimeZone_(ss);   // engine.247
  var entries = [];
  var weeklyTeams = {};
  // engine.208 C3: earlier Cycles' game weeks, from this same grid — the expectation baseline.
  // A bad historical cell is skipped silently here; it was rejected (and logged) in its own Cycle.
  var weekHistory = {};
  ctx._sportsWeekHistory = weekHistory;
  // engine.204/205: each earlier Cycle's lens per franchise (its LAST row, WeekRecord blank
  // or not), so a past game week's stakes — and the trailing median — can be recomputed.
  var lensHistory = {};
  ctx._sportsLensHistory = lensHistory;
  var triggerLogged = {};   // engine.331: one log line per off-list word per Cycle

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var cycle = cycleCol !== -1 ? parseInt(row[cycleCol], 10) : 0;
    if (!isNaN(cycle) && cycle < currentCycle) {
      var pastTeam = normalizeOaklandFeedTeam_(getColVal_(row, teamsCol));
      var pastLens = getColVal_(row, seasonTypeCol);
      if (pastLens && (pastTeam === "A's" || pastTeam === 'Oaks')) {
        (lensHistory[pastTeam] || (lensHistory[pastTeam] = {}))[cycle] = pastLens;
      }
      if (weekRecordCol !== -1) {
        try {
          // the same acceptance as the row's own Cycle: games only on a game-result row
          var pastWeek = sportsWeekForEntry_({ weekRecord: getColVal_(row, weekRecordCol), eventType: getColVal_(row, eventTypeCol) });
          if (pastWeek && pastWeek.gamesPlayed && (pastTeam === "A's" || pastTeam === 'Oaks')) {
            var byCycle = weekHistory[pastTeam] || (weekHistory[pastTeam] = {});
            var slot = byCycle[cycle] || (byCycle[cycle] = { w: 0, l: 0 });
            slot.w += pastWeek.wins; slot.l += pastWeek.losses;
          }
        } catch (pastErr) { /* rejected in its own Cycle */ }
      }
    }
    // engine.331: a run with no positive Cycle reads no current rows (a Cycle-0 row is not a week)
    if (isNaN(cycle) || cycle !== currentCycle || !(currentCycle > 0)) continue;

    var entry = {
      cycle: cycle,
      seasonType: getColVal_(row, seasonTypeCol),
      eventType: getColVal_(row, eventTypeCol),
      teamsUsed: getColVal_(row, teamsCol),
      namesUsed: getColVal_(row, namesCol),
      notes: getColVal_(row, notesCol),
      stats: getColVal_(row, statsCol),
      teamRecord: recordCol === -1 ? '' : sportsRecordText_(row[recordCol], feedTz),
      storyAngle: getColVal_(row, storyAngleCol),
      playerMood: getColVal_(row, playerMoodCol),
      eventTrigger: getColVal_(row, triggerCol),
      homeNeighborhood: getColVal_(row, neighborhoodCol),
      streak: getColVal_(row, streakCol),
      fanSentiment: getColVal_(row, fanSentimentCol),
      franchiseStability: getColVal_(row, franchiseCol),
      economicFootprint: getColVal_(row, economicCol),
      communityInvestment: getColVal_(row, communityCol),
      mediaProfile: getColVal_(row, mediaProfileCol)
    };
    // engine.331: the one place a row's trigger is read. The entry carries the canonical moment
    // word, or '' — a blank / '-' / none cell, an off-list word, a typed hot-/cold-streak (the
    // engine's call), or any row that is not the A's or the Oaks. Every reader of the field
    // (the story hooks via processFeedSheet_, engine.333's named route) inherits the gate.
    // engine.338: a citizen-only word (`question`) is exempt from the team gate — the person asked
    // need not be on a club; feedMoments_ keeps it from the newsroom on its own.
    var trig = canonicalFeedTrigger_(entry.eventTrigger);
    var trigTeam = normalizeOaklandFeedTeam_(entry.teamsUsed);
    var citizenOnly = trig.word && EVENT_TRIGGER_CITIZEN_ONLY.indexOf(trig.word) !== -1;
    entry.eventTrigger = (citizenOnly || trigTeam === "A's" || trigTeam === 'Oaks') ? trig.word : '';
    if ((trig.status === 'unknown' || trig.status === 'engine-only') && !triggerLogged[trig.status + '|' + trig.raw]) {
      triggerLogged[trig.status + '|' + trig.raw] = true;
      Logger.log('readOaklandFeedEntries_: C' + currentCycle + ' EventTrigger "' + trig.raw + '" ' +
        (trig.status === 'engine-only' ? 'is the engine\'s call from the streak' : 'is not a trigger word') + ' — no moment');
    }
    // Only the explicit new header carries weekly facts. Historical dead-column
    // values and blank supplemental rows never become game results.
    //
    // A bad cell rejects the CELL, never the cycle (engine.202 defect 7). This
    // reader runs first in applySportsSeason_, before the summary's season,
    // zone and by-team sports fields are assigned; a throw here is caught by
    // safePhaseCall_ but leaves all of them unset for 64 downstream readers —
    // one authored typo would blank the city's sports for the cycle. So the
    // row stays (its SeasonType / Streak / Team Record are still recorded
    // facts), only its weekly facts are dropped, and the rejection goes to
    // Engine_Errors where the author can see it. Several game rows for one
    // franchise fold in row order into the first row's week (the builder types
    // one token per game, 2026-09-26); a no-games week never folds with games,
    // so that pairing is the rejected duplicate.
    var weeklyText = getColVal_(row, weekRecordCol);
    if (weeklyText) {
      entry.weekRecord = weeklyText;
      try {
        var week = sportsWeekForEntry_(entry);
        var weeklyTeam = normalizeOaklandFeedTeam_(entry.teamsUsed);
        if (weeklyTeam !== "A's" && weeklyTeam !== 'Oaks') {
          throw new Error('WeekRecord: row ' + (i + 1) + ' requires an Oakland franchise');
        }
        var anchor = weeklyTeams[weeklyTeam];
        if (anchor) {
          var folded = foldSportsWeeks_(parseSportsWeekRecord_(anchor.weekRecord), week,
            weeklyTeam + ' at Cycle ' + currentCycle + ' (row ' + (i + 1) + ' rejected; first summary stands)');
          anchor.weekRecord = folded.value;
          delete entry.weekRecord;
        } else {
          weeklyTeams[weeklyTeam] = entry;
          entry.weekRecord = week.value;
        }
        // engine.206 cut 2: the row's own accepted games — a folded row loses its WeekRecord, not
        // that it was a game; the week's streak is read off its last game row (deriveSportsWeekFromFeed_)
        entry.weekGames = week.gamesPlayed;
      } catch (weekErr) {
        delete entry.weekRecord;
        // Name the sheet row so the author can find the cell — the grammar
        // errors from sportsWeekForEntry_ do not know it.
        var located = /\brow \d+/.test(weekErr.message) ? weekErr
          : new Error(weekErr.message + ' (Oakland_Sports_Feed row ' + (i + 1) + ')');
        if (typeof logEngineError_ === 'function') {
          logEngineError_(ctx, 'Phase2-SportsSeason:WeekRecord', located);
        } else {
          Logger.log('WeekRecord rejected: ' + located.message);
        }
      }
    }
    entries.push(entry);
  }

  return entries;
}


/**
 * engine.208 C3 — S.sportsWeek[franchise] from this Cycle's entries + earlier game weeks.
 * The lens is the raw SeasonType of the franchise's LAST row (the plan's sixth block); the
 * weekly result is the folded WeekRecord the reader anchored on the first game row.
 * engine.387: gamePhase / gameDepth — the deepest canonical SeasonType across the franchise's
 * marked game rows (weekGames > 0, folded rows included: the rows that make g); '' / 0 when none.
 * A blank SeasonType on a game row adds nothing. playedClubPhase_ (sportsWeekRecord.js) reads it.
 */
function deriveSportsWeekFromFeed_(entries, history, currentCycle) {
  var out = {}, lens = {}, weekly = {}, streak = {}, lastGame = {}, gamePhase = {};
  for (var i = 0; i < entries.length; i++) {
    var team = normalizeOaklandFeedTeam_(entries[i].teamsUsed);
    if (team !== "A's" && team !== 'Oaks') continue;
    lens[team] = entries[i].seasonType;
    if (entries[i].weekRecord && !weekly[team]) weekly[team] = parseSportsWeekRecord_(entries[i].weekRecord);
    // engine.206 cut 2: the run the franchise is on after the week's LAST GAME row — a rumor or
    // season-state row's Streak never speaks for the week, and a last game with no Streak typed is no run
    if (entries[i].weekGames > 0) {
      var run = parseSportsStreak_(entries[i].streak);
      streak[team] = run ? run.dir + run.n : '';
    }
    // engine.372 (agy review F1): the event library's run terms read the week's LAST game row, WeekRecord typed or
    // not — a trailing game row with a blank WeekRecord (live C110 A's, C116 Oaks) is still the last game played.
    // Its own field: streak / streakRun above (the headline, hotCold, game night) are unchanged.
    // engine.394 (agy F1): a question row typed game-result is the builder's word to one citizen, not a game played
    var citizenOnlyRow = (typeof isCitizenOnlyFeedEntry_ === 'function') && isCitizenOnlyFeedEntry_(entries[i]);
    if (!citizenOnlyRow && (entries[i].weekGames > 0 || String(entries[i].eventType || '').toLowerCase().indexOf('game') >= 0)) {
      lastGame[team] = parseSportsStreak_(entries[i].streak);
    }
    // engine.387: the phase of the games the feed marked — an unmarked game row neither plays nor sets it
    if (entries[i].weekGames > 0 && String(entries[i].seasonType || '').trim()) {
      var gp = canonicalSportsPhase_(entries[i].seasonType);
      if (!gamePhase.hasOwnProperty(team) || SPORTS_PHASE_DEPTH_[gp] > SPORTS_PHASE_DEPTH_[gamePhase[team]]) gamePhase[team] = gp;
    }
  }
  for (var t in lens) {
    if (!lens.hasOwnProperty(t)) continue;
    out[t] = buildSportsWeek_(t, weekly[t] || null, lens[t], history[t] || {}, currentCycle);
    if (streak[t]) out[t].streak = streak[t];
    out[t].lastGameRun = lastGame.hasOwnProperty(t) ? lastGame[t] : null;
    out[t].gamePhase = gamePhase.hasOwnProperty(t) ? gamePhase[t] : '';
    out[t].gameDepth = gamePhase.hasOwnProperty(t) ? SPORTS_PHASE_DEPTH_[gamePhase[t]] : 0;
  }
  return out;
}

/**
 * engine.204/205 §2.1 — adds intensity to every franchise-week in `weeks` (in place) and
 * returns S.sportsCity. Stateless like the expectation: earlier game weeks are re-read
 * from the feed (history = {f: {cycle: {w, l}}}, lensHistory = {f: {cycle: rawSeasonType}}),
 * at the franchise's weight today. Venue is the franchise's own stadium, not the union.
 */
function sportsLensDepth_(raw) {
  return SPORTS_PHASE_DEPTH_[canonicalSportsPhase_(raw)] || 0;
}

function deriveSportsIntensity_(weeks, history, lensHistory, openings, currentCycle, weights) {
  var pastByFranchise = {}, cityByCycle = {};
  for (var f in history) {
    if (!history.hasOwnProperty(f)) continue;
    var cycles = [];
    for (var c in history[f]) {
      if (!history[f].hasOwnProperty(c)) continue;
      var hv = history[f][c];
      if (Number(c) < currentCycle && hv && (hv.w + hv.l) > 0) cycles.push(Number(c));
    }
    cycles.sort(function(x, y) { return y - x; });
    cycles = cycles.slice(0, SPORTS_EXPECT_WINDOW_);
    var past = [];
    for (var i = 0; i < cycles.length; i++) {
      var g = history[f][cycles[i]].w + history[f][cycles[i]].l;
      var u = sportsUnsigned_(f, g, sportsLensDepth_((lensHistory[f] || {})[cycles[i]]), weights);
      past.push(u);
      cityByCycle[cycles[i]] = (cityByCycle[cycles[i]] || 0) + u;
    }
    pastByFranchise[f] = past;
  }
  for (var t in weeks) {
    if (!weeks.hasOwnProperty(t)) continue;
    var venue = (openings && openings[t] !== undefined) ? [BAYLIGHT_ZONE_] : LEGACY_SPORTS_ZONES_.slice();
    addSportsWeekIntensity_(t, weeks[t], sportsLensDepth_(weeks[t].lens), canonicalSportsPhase_(weeks[t].lens),
      venue, pastByFranchise[t] || [], weights);
  }
  var cityCycles = Object.keys(cityByCycle).map(Number).sort(function(x, y) { return y - x; })
    .slice(0, SPORTS_EXPECT_WINDOW_);
  var city = buildSportsCity_(weeks, cityCycles.map(function(cy) { return cityByCycle[cy]; }));

  var r2 = function(x) { return x == null ? 'null' : Math.round(x * 100) / 100; };
  for (var k in weeks) {
    if (!weeks.hasOwnProperty(k)) continue;
    var w = weeks[k];
    Logger.log('  sportsWeek ' + k + ': g ' + w.g + ' h ' + w.h + ' w ' + w.w + ' l ' + w.l + ' lens ' + w.lens +
      ' vol ' + r2(w.vol) + ' stakes ' + r2(w.stakes) + ' reach ' + r2(w.reach) + ' exp ' + r2(w.expectation) +
      ' n ' + w.n + ' surprise ' + r2(w.surprise) + ' unsigned ' + r2(w.unsigned) + ' signed ' + r2(w.signed) +
      ' venueShare ' + r2(w.venueShare) + ' venue ' + w.venue.join('/') + ' median ' + r2(w.median) +
      ' streak ' + (w.streak || '-'));
  }
  Logger.log('  sportsCity: intensity ' + r2(city.intensity) + ' signed ' + r2(city.signed) + ' reach ' +
    r2(city.reach) + ' games ' + city.games + ' median ' + r2(city.median) + ' band ' + city.band);
  return city;
}

/**
 * Safe column value extraction. Returns trimmed string or empty string.
 */
function getColVal_(row, colIdx) {
  if (colIdx === -1) return '';
  return (row[colIdx] || '').toString().trim();
}

/**
 * engine.247: a W-L record that is also a valid month-day (`4-1`, `7-2`,
 * `10-3`) is stored by Sheets as a DATE on any cell left on automatic format.
 * `getValues()` then hands the engine a Date, its `toString()` has no `W-L` in
 * it, `parseWinPercentage_` returns null and the clobber guard keeps the
 * cycle's FIRST text record (live C108 read 3-0 for a 7-2 club; C107 read 1-0
 * for 3-1). 14 of 227 live cells at C108. Turn the Date back into the text that
 * was typed. The spreadsheet's own zone is used so a midnight date never slips
 * a day; the bare getMonth/getDate branch is the Node-harness fallback.
 *
 * @param {*} raw - cell value from getValues()
 * @param {string} [tz] - spreadsheet time zone
 * @returns {string} trimmed record text
 */
function sportsRecordText_(raw, tz) {
  if (Object.prototype.toString.call(raw) !== '[object Date]') {
    return (raw || '').toString().trim();
  }
  if (isNaN(raw.getTime())) return '';
  if (typeof Utilities !== 'undefined' && Utilities && Utilities.formatDate) {
    var zone = tz;
    if (!zone && typeof Session !== 'undefined' && Session && Session.getScriptTimeZone) {
      zone = Session.getScriptTimeZone();
    }
    if (zone) return Utilities.formatDate(raw, zone, 'M-d');
  }
  return (raw.getMonth() + 1) + '-' + raw.getDate();
}

/** Spreadsheet zone for sportsRecordText_, from a Spreadsheet or a Sheet. */
function sportsFeedTimeZone_(ssOrSheet) {
  try {
    if (ssOrSheet && ssOrSheet.getSpreadsheetTimeZone) return ssOrSheet.getSpreadsheetTimeZone();
    if (ssOrSheet && ssOrSheet.getParent) return ssOrSheet.getParent().getSpreadsheetTimeZone();
  } catch (e) { /* fall through to the script zone */ }
  return '';
}

/**
 * Normalizes the active Oakland team contract without introducing a Node
 * dependency into Apps Script. Free-text matching preserves the historical
 * read path; NFL remains a read-only compatibility value.
 *
 * `NBA` / `Warriors` are RETIRED labels, not Oaks aliases (ruling, engine.202
 * review): the feed is A's and Oaks only. Measured live feed, 221 rows — all
 * 8 `TeamsUsed='NBA'` rows (C84–C92) are the pre-Oaks build-up and real-NBA
 * canon (C84 is a Bulls 121-105 game-result; C88–C92 the expansion bid and
 * Paulson's Warriors-GM arc); the Oaks' own first game-result is C101. Folding
 * them onto the Oaks already bit once — engine.75's phantom sentiment for 10+
 * cycles — and would let a Bulls box score settle an Oaks wager. They return
 * '' without a log line: recognised history, deliberately ignored.
 */
var RETIRED_FEED_TEAM_LABELS_ = ['nba', 'warriors'];

function normalizeOaklandFeedTeam_(value) {
  var rawTeam = (value || '').toString().trim();
  if (!rawTeam) return '';

  var team = rawTeam.toLowerCase();
  if (team === 'as' || team.indexOf("a's") !== -1) return "A's";
  if (team.indexOf('oaks') !== -1) return 'Oaks';
  for (var r = 0; r < RETIRED_FEED_TEAM_LABELS_.length; r++) {
    if (team.indexOf(RETIRED_FEED_TEAM_LABELS_[r]) !== -1) return '';
  }
  if (team.indexOf('nfl') !== -1) return 'NFL';

  Logger.log(
    'normalizeOaklandFeedTeam_: unknown nonblank TeamsUsed value "' +
    rawTeam +
    '"; skipping'
  );
  return '';
}


/**
 * engine.131 — canonicalize a feed SeasonType onto the vocabulary the engine
 * already branches on.
 *
 * This is alias resolution, NOT tier normalization. ~92 downstream sites test
 * Mike's own words ('championship', 'playoffs', 'late-season'), so almost every
 * label passes through untouched and every existing branch keeps working with
 * no downstream edit. Only two feed labels have no downstream reader and need
 * mapping — measured across the live 206-row feed at C104:
 *
 *   world-series  -> championship  (the World Series IS the championship; 43
 *                                   sites test 'championship', 1 tests this)
 *   summer league -> preseason     (developmental/exhibition ball, Oaks-side)
 *
 * Anything unrecognized falls to "off-season" rather than passing through: an
 * unknown string reaching the ~13 `!== "off-season"` sites would read as
 * in-season and quietly turn the city on. Fail closed, and say so in the log.
 */
var SPORTS_PHASE_ALIASES_ = {
  'world-series': 'championship',
  'worldseries': 'championship',
  'world series': 'championship',
  'finals': 'championship',
  'postseason': 'post-season',
  'summer league': 'preseason',
  'summer-league': 'preseason',
  'regular': 'regular-season',
  // engine.208 C6 (ruling iii): the round words are dropdown options. Each aliases to 'playoffs' so
  // S.sportsSeason and its 150+ word-compare readers see exactly today's value; the raw word rides
  // on as S.sportsWeek[f].lens (RUN vs TITLE, and 204/205's per-round reach).
  'wild-card': 'playoffs',
  'division-series': 'playoffs',
  'league-championship': 'playoffs',
  'play-in': 'playoffs',
  'first-round': 'playoffs',
  'conference-semis': 'playoffs',
  'conference-finals': 'playoffs'
};

var SPORTS_PHASE_DEPTH_ = {
  'off-season': 0,
  'spring-training': 1,
  'preseason': 1,
  'early-season': 2,
  'regular-season': 2,
  'mid-season': 3,
  'late-season': 4,
  'post-season': 5,
  'playoffs': 5,
  'championship': 6
};

function canonicalSportsPhase_(rawSeasonType) {
  var s = String(rawSeasonType || '').trim().toLowerCase();
  if (!s) return 'off-season';
  if (SPORTS_PHASE_ALIASES_[s]) s = SPORTS_PHASE_ALIASES_[s];
  if (SPORTS_PHASE_DEPTH_[s] === undefined) {
    Logger.log('canonicalSportsPhase_: unrecognized SeasonType "' + rawSeasonType +
      '"; treating as off-season');
    return 'off-season';
  }
  return s;
}


/**
 * engine.131 — per-team season phase for the current cycle.
 *
 * Oakland runs two franchises on separate calendars; one global string is wrong
 * for at least one of them by construction (that defect is why the C104 world
 * summary announced "off-season" over its own Sports section showing the A's two
 * games from the end of the year). TeamsUsed can carry several teams on one row
 * and the SeasonType applies to each — same split the builder-side
 * realSeasonLabel_ uses in scripts/buildWorldSummary.js.
 *
 * Within a team, later rows win: established Phase 2 law is that within one
 * Cycle, later rows override earlier values.
 */
function deriveSeasonByTeamFromFeed_(entries) {
  var byTeam = {};

  for (var i = 0; i < entries.length; i++) {
    var rawType = entries[i].seasonType;
    if (!String(rawType || '').trim()) continue;

    var phase = canonicalSportsPhase_(rawType);
    var team = normalizeOaklandFeedTeam_(entries[i].teamsUsed);
    if (!team) continue;

    byTeam[team] = phase;
  }

  return byTeam;
}


/**
 * engine.131 — resolve the city-wide phase from the per-team map.
 *
 * Mike-direct 2026-08-27: the A's and the Oaks never run a season at the same
 * time, and whichever is deeper in its postseason takes the city's attention.
 * So the city-wide value is the DEEPEST phase across teams, not the last row
 * read or an average. A club in the championship sets the city's temperature
 * even if the other franchise is in spring training.
 */
function deepestSportsPhase_(byTeam) {
  var deepest = 'off-season';
  var deepestRank = 0;

  for (var team in byTeam) {
    if (!Object.prototype.hasOwnProperty.call(byTeam, team)) continue;
    var phase = byTeam[team];
    var rank = SPORTS_PHASE_DEPTH_[phase];
    if (rank === undefined) continue;
    if (rank > deepestRank) {
      deepestRank = rank;
      deepest = phase;
    }
  }

  return deepest;
}


/**
 * Human-readable per-team phase for logs. "A's late-season, Oaks preseason".
 */
function describeSeasonByTeam_(byTeam) {
  var parts = [];
  for (var team in byTeam) {
    if (!Object.prototype.hasOwnProperty.call(byTeam, team)) continue;
    parts.push(team + ' ' + byTeam[team]);
  }
  return parts.length ? parts.join(', ') : 'no team rows';
}


/**
 * ============================================================================
 * engine.131 T7 — the sports zone follows the stadium
 * ============================================================================
 *
 * Canon (Mike-direct 2026-08-27): both stadiums are in the Baylight District.
 * The Oaks' opens in THEIR mid-season; the A's opens the NEXT early-season.
 * Two dated events on separate calendars, not one move — so for a stretch the
 * city has live sport in two districts at once, and the zone must be a SET.
 *
 * Derived from the feed, not latched in state. The feed is already the
 * permanent record of every phase each team has been in, so "has this team
 * opened yet" is a question its history answers: the first qualifying row at or
 * before the current cycle. That makes this deterministic, self-healing after
 * any state loss, and — the load-bearing reason — free of a Phase-2 sheet
 * write, which engine.md forbids outside Phase 10.
 *
 * The anchor cycle is what makes "NEXT early-season" mean anything: the A's
 * have 38 early-season rows behind them, so without a floor the derivation
 * would report them moved since the beginning of time.
 */
var BAYLIGHT_OPEN_AFTER_CYCLE_ = 104;   // canon declared at C104; openings are the first qualifying phase AFTER it
var BAYLIGHT_ZONE_ = 'Baylight District';
var LEGACY_SPORTS_ZONES_ = ['Jack London', 'Downtown'];
var BAYLIGHT_OPENINGS_ = {
  'Oaks': 'mid-season',
  "A's": 'early-season'
};


/**
 * Scan the whole feed for the first cycle at which each team hit its opening
 * phase after the anchor. Returns {team: openingCycle} for teams that have moved.
 */
function deriveBaylightOpenings_(ctx, currentCycle) {
  var opened = {};
  var ss = ctx.ss;
  if (!ss) return opened;

  var sheet = ss.getSheetByName('Oakland_Sports_Feed');
  if (!sheet) return opened;

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return opened;

  var headers = data[0];
  var cycleCol = findColumnIndex_(headers, ['Cycle', 'cycle']);
  var seasonTypeCol = findColumnIndex_(headers, ['SeasonType', 'seasontype']);
  var teamsCol = findColumnIndex_(headers, ['TeamsUsed', 'teamsused', 'Team', 'team']);
  if (cycleCol === -1 || seasonTypeCol === -1 || teamsCol === -1) {
    // infrastructure.22: a missing column read as "no stadium has opened" with no word. All three exist live
    // (Oakland_Sports_Feed: Cycle, SeasonType, TeamsUsed), so this never fires today. Return unchanged.
    var noCols = new Error('deriveBaylightOpenings_: Oakland_Sports_Feed missing ' +
      [cycleCol === -1 ? 'Cycle' : '', seasonTypeCol === -1 ? 'SeasonType' : '', teamsCol === -1 ? 'TeamsUsed' : '']
        .filter(function(n) { return n; }).join(', ') + ' — no Baylight opening can be read');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase2-SportsSeason', noCols);
    else Logger.log(noCols.message);
    return opened;
  }

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var rowCycle = Number(row[cycleCol]);
    if (!rowCycle) continue;
    if (rowCycle <= BAYLIGHT_OPEN_AFTER_CYCLE_) continue;  // pre-anchor history cannot open a stadium
    if (rowCycle > currentCycle) continue;                 // the future has not happened yet

    var team = normalizeOaklandFeedTeam_(row[teamsCol]);
    if (!team || !BAYLIGHT_OPENINGS_[team]) continue;

    var phase = canonicalSportsPhase_(row[seasonTypeCol]);
    if (phase !== BAYLIGHT_OPENINGS_[team]) continue;

    // Earliest qualifying cycle wins — a team does not un-open when its phase
    // rolls back to preseason next year.
    if (opened[team] === undefined || rowCycle < opened[team]) {
      opened[team] = rowCycle;
    }
  }

  return opened;
}


/**
 * Resolve the neighborhoods currently hosting Oakland sport.
 *
 * Until a team opens, behaviour is exactly what it was — Jack London and
 * Downtown, the districts the engine and the Initiative_Tracker both already
 * name. Each team that has opened adds Baylight. Once BOTH have gone, the
 * legacy zones drop out, and that drop is the point: Mike-direct, the fall in
 * Jack London is meant to be FELT, because an empty stadium site plus a visible
 * decline is what gives the city grounds to site its next civic initiative there.
 */
function deriveSportsZones_(opened) {
  var teams = [];
  for (var t in BAYLIGHT_OPENINGS_) {
    if (Object.prototype.hasOwnProperty.call(BAYLIGHT_OPENINGS_, t)) teams.push(t);
  }

  var movedCount = 0;
  for (var i = 0; i < teams.length; i++) {
    if (opened[teams[i]] !== undefined) movedCount++;
  }

  var zones = [];
  if (movedCount < teams.length) {
    for (var j = 0; j < LEGACY_SPORTS_ZONES_.length; j++) zones.push(LEGACY_SPORTS_ZONES_[j]);
  }
  if (movedCount > 0) zones.push(BAYLIGHT_ZONE_);

  return zones;
}


/**
 * Derive activeSports array from TeamsUsed across all feed entries.
 */
function deriveActiveSportsFromFeed_(entries) {
  var seen = {};
  var active = [];

  for (var i = 0; i < entries.length; i++) {
    var team = normalizeOaklandFeedTeam_(entries[i].teamsUsed);
    if (!team) continue;

    if (team === "A's" && !seen.baseball) {
      seen.baseball = true;
      active.push("baseball");
    }
    if (team === 'Oaks' && !seen.basketball) {
      seen.basketball = true;
      active.push("basketball");
    }
    if (team === 'NFL' && !seen.football) {
      seen.football = true;
      active.push("football");
    }
  }

  return active;
}


/**
 * Build activeSports array from override value (Maker canon).
 * Intentionally allowed to include playoffs/finals/championship,
 * because override is injected canon.
 */
function buildActiveSportsFromOverride_(oaklandState) {
  var active = [];

  if (oaklandState) {
    var os = oaklandState.toLowerCase();

    if (os === "spring-training") active.push("baseball-spring");
    else if (os === "early-season" || os === "regular-season") active.push("baseball");
    else if (os === "mid-season") active.push("baseball");
    else if (os === "late-season") active.push("baseball-pennant");
    else if (os === "playoffs" || os === "post-season") active.push("baseball-playoffs");
    else if (os === "championship" || os === "world-series") active.push("baseball-championship");
    else if (os === "off-season") active.push("baseball-offseason");
  }

  if (active.length === 0) active.push("off-season");
  return active;
}


/**
 * ============================================================================
 * applySportsFeedTriggers_ v3.0
 * ============================================================================
 *
 * Reads Oakland_Sports_Feed (your manual game logs) to calculate city
 * sentiment from team performance.
 *
 * v3.0 Changes:
 * - Oakland_Sports_Feed only (Chicago removed — phased out after C91)
 *
 * Feed columns used (by header name, not position):
 *   Cycle             - filters entries to current/past cycles
 *   SeasonType        - canonical season for inferred triggers (raw week lens sets reach)
 *   TeamsUsed         - team identification
 *   Team Record       - carried record for inferred triggers and logging
 *   EventTrigger      - NOT read here (engine.331): moments come from this Cycle's rows,
 *                       S.sportsFeedEntries[i].eventTrigger, canonical (readOaklandFeedEntries_)
 *   Streak            - carried for the sentiment log line; the week's run is S.sportsWeek[f].streak
 *   FanSentiment      - carried authored context; no numeric share
 *   MediaProfile      - carried authored context; no numeric share
 *   WeekRecord        - accepted upstream in S.sportsWeek; result prices the games share
 *
 * engine.204/205 slice E: HomeNeighborhood, EconomicFootprint, CommunityInvestment and
 * FranchiseStability are no longer read here. Their one consumer was a per-hood effects
 * block keyed on the typed HomeNeighborhood (S.sportsNeighborhoodEffects) that nothing
 * read after slice C, and its Ripple_Ledger row put an away week's crowd in Downtown.
 * A trigger's place is the franchise's own venue on a home week, none on an away week
 * (the result is city-wide). The parse helpers stay as the feed vocabulary until the
 * columns come off the tab (the builder's call).
 *
 * Convention: Last entry per cycle is the "season-state" row — definitive
 * snapshot for the carried record / phase / streak / fan / media fields.
 * A trigger is not carried (engine.331): every row of this Cycle says its own moment.
 *
 * Outputs to ctx.summary:
 *   - sportsSentimentBoost: cumulative sentiment modifier
 *   - sportsEventTriggers: array of {team, trigger, neighborhood, streak, sentiment}, un-deduped
 *     (storyHook dedupes one pitch per team per word)
 *
 * ============================================================================
 */
function applySportsFeedTriggers_(ctx) {
  var S = ctx.summary;
  if (!S) S = ctx.summary = {};

  // Initialize outputs
  S.sportsSentimentBoost = 0;
  S.sportsEventTriggers = [];
  // engine.203d: the part of the boost that is a quiet franchise's aftermath, not a game
  S.sportsAftermath = { total: 0, byTeam: {} };

  var ss = ctx.ss;
  if (!ss) return;

  // engine.203d: S.cycle is never assigned on a fire (Phase 1 sets S.cycleId), so this read 0
  // on every live Cycle — engine.75's current-row gate never closed and every franchise spoke
  // its all-time latest row each week (bench C111: C110's +0.08 again with no game). Same
  // read as applySportsSeason_ above.
  var currentCycle = S.cycleId || S.cycle || 0;
  var totalSentiment = 0;
  var allTriggers = [];
  var aftermath = { total: 0, byTeam: {} };

  // Process Oakland_Sports_Feed
  var oakSheet = ss.getSheetByName('Oakland_Sports_Feed');
  if (oakSheet) {
    // engine.203d: earlier game weeks + lenses come from Phase2-SportsSeason's feed read
    // (absent under a World_Config override — no aftermath then, as before).
    var feedHistory = ctx._sportsWeekHistory ? {
      weeks: ctx._sportsWeekHistory,
      lens: ctx._sportsLensHistory || {},
      weights: S.franchiseWeight,
      fadeRate: sportsFadeRateConfig_(ctx)
    } : null;
    var oakResult = processFeedSheet_(oakSheet, currentCycle, S.sportsWeek, feedHistory, S.sportsFeedEntries || []);
    totalSentiment += oakResult.sentiment;
    allTriggers = allTriggers.concat(oakResult.triggers);
    aftermath = oakResult.aftermath;
  } else {
    Logger.log('applySportsFeedTriggers_ v3.0: Oakland_Sports_Feed not found');
  }

  // Apply outputs — city mood (applyCityDynamics_) reads one boost: games + aftermath.
  // Game-night weight reads the games alone (boost − S.sportsAftermath.total).
  S.sportsSentimentBoost = totalSentiment + aftermath.total;
  S.sportsAftermath = aftermath;
  S.sportsEventTriggers = allTriggers;

  // engine.45 T1: persist sports attribution — the sentiment scalar was a dead write
  // (trace S1/S3, gaps 1/2/4). The per-hood row went with the hood block (slice E).
  if (typeof recordRipple_ === 'function') {
    if (totalSentiment !== 0) {
      var trigParts = [];
      for (var tpi = 0; tpi < allTriggers.length; tpi++) {
        var tg = allTriggers[tpi];
        trigParts.push((tg.team || '?') + (tg.streak ? ' ' + tg.streak : '') + (tg.trigger ? ' [' + tg.trigger + ']' : ''));
      }
      recordRipple_(ctx, {
        causeType: 'sports',
        causeId: 'Oakland_Sports_Feed',
        causeDetail: trigParts.join('; '),
        effectType: 'sentiment',
        targetScope: 'citywide',
        magnitude: Math.round(totalSentiment * 1000) / 1000,
        duration: 1,
        sourceEngine: 'applySportsSeason.applySportsFeedTriggers_'
      });
    }
    // engine.203d: the aftermath is its own attribution — a title glow or an upset, by franchise
    if (aftermath.total !== 0) {
      var aftParts = [];
      for (var at in aftermath.byTeam) {
        if (!aftermath.byTeam.hasOwnProperty(at) || !aftermath.byTeam[at].share) continue;
        var ab = aftermath.byTeam[at];
        aftParts.push(at + ' ' + ab.kind + ' week ' + ab.quiet + ' after C' + ab.lastGameCycle);
      }
      recordRipple_(ctx, {
        causeType: 'sports',
        causeId: 'Oakland_Sports_Feed',
        causeDetail: 'aftermath: ' + aftParts.join('; '),
        effectType: 'sentiment',
        targetScope: 'citywide',
        magnitude: Math.round(aftermath.total * 1000) / 1000,
        duration: 1,
        sourceEngine: 'applySportsSeason.applySportsFeedTriggers_'
      });
    }
  }

  // engine.45 T3a: dead S.sentiment write deleted — the scalar had no consumer.
  // S.sportsSentimentBoost now folds into finalCity.sentiment in
  // applyCityDynamics_ (Phase2-CityDynamics runs after Phase2-SportsFeed).
  if (S.sportsSentimentBoost !== 0) {
    Logger.log('applySportsFeedTriggers_ v3.0: Total sentiment adjustment: ' + S.sportsSentimentBoost.toFixed(3) +
      ' (games ' + totalSentiment.toFixed(3) + ', aftermath ' + aftermath.total.toFixed(3) + ')');
  }

  ctx.summary = S;
}

/**
 * Process a single sports feed sheet and extract per-team sentiment + triggers.
 * Scans all rows up to currentCycle, builds latest state per team,
 * then prices the accepted week result at its franchise weight and round reach.
 * weeks = S.sportsWeek (Phase2-SportsSeason): a trigger is placed at its franchise's
 * venue on a home week (h > 0) and nowhere on an away week.
 * history = { weeks: ctx._sportsWeekHistory, lens: ctx._sportsLensHistory, weights, fadeRate } —
 * engine.203d: a franchise with an earlier game week and no game this Cycle speaks its
 * aftermath (sportsAftermathShare_) instead of its carried row fields. No history = no
 * aftermath; no week = no new games share.
 * entries = S.sportsFeedEntries (engine.331): the moments — each row's own canonical word, then
 * the engine's own (feedMoments_). None under an override or with no row this Cycle.
 */
function processFeedSheet_(sheet, currentCycle, weeks, history, entries) {
  var empty = { sentiment: 0, triggers: [], aftermath: { total: 0, byTeam: {} } };

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return empty;

  var headers = data[0];

  // Find column indices by header name (flexible matching)
  var cols = {
    cycle: findColumnIndex_(headers, ['Cycle', 'cycle']),
    seasonType: findColumnIndex_(headers, ['SeasonType', 'seasontype']),
    teams: findColumnIndex_(headers, ['TeamsUsed', 'teamsused', 'Team', 'team']),
    record: findColumnIndex_(headers, ['Team Record', 'teamrecord', 'record']),
    streak: findColumnIndex_(headers, ['Streak', 'streak']),
    fanSentiment: findColumnIndex_(headers, ['FanSentiment', 'fansentiment']),
    mediaProfile: findColumnIndex_(headers, ['MediaProfile', 'mediaprofile'])
  };

  var feedTz2 = sportsFeedTimeZone_(sheet);   // engine.247
  var teamState = reduceFeedTeamState_(data, cols, currentCycle, feedTz2);

  var weekHist = (history && history.weeks) || {};
  var lensHist = (history && history.lens) || {};
  var fadeRate = history ? history.fadeRate : null;

  // Calculate sentiment and triggers for each team
  var totalSentiment = 0;
  var triggers = [];
  var aftermath = { total: 0, byTeam: {} };
  var teamSentiment_ = {};   // each franchise's share this Cycle (games or aftermath), for its moments

  for (var teamName in teamState) {
    var state = teamState[teamName];
    var wkH = weeks && weeks[teamName];

    // engine.203d: no game this Cycle after an earlier game week → the aftermath of that week.
    var lastGame = (teamName === "A's" || teamName === 'Oaks') && !(wkH && wkH.g > 0)
      ? sportsLastGameWeek_(weekHist[teamName], currentCycle) : null;
    var teamSentiment;
    if (lastGame) {
      teamSentiment = 0;
      if (fadeRate) {
        var lastState = reduceFeedTeamState_(data, cols, lastGame.cycle, feedTz2)[teamName];
        // Rebuild the accepted last game week against ONLY its earlier history.
        // As with deriveSportsIntensity_, historical intensity uses today's weight.
        var lastLens = (lensHist[teamName] || {})[lastGame.cycle] || '';
        var lastWeek = buildSportsWeek_(teamName, { wins: lastGame.w, losses: lastGame.l,
          homeGames: 0, awayGames: 0 }, lastLens, weekHist[teamName], lastGame.cycle);
        addSportsWeekIntensity_(teamName, lastWeek, sportsLensDepth_(lastLens),
          canonicalSportsPhase_(lastLens), [], [], history.weights);
        var lastShare = lastState ? feedTeamShare_(lastState, lastWeek) : 0;
        var kind = sportsAftermathKind_(lastGame, (lensHist[teamName] || {})[lastGame.cycle]);
        var quiet = currentCycle - lastGame.cycle;
        teamSentiment = sportsAftermathShare_(lastShare, kind, quiet, fadeRate);
        aftermath.byTeam[teamName] = { kind: kind, lastGameCycle: lastGame.cycle, quiet: quiet,
          lastShare: lastShare, share: teamSentiment };
        aftermath.total += teamSentiment;
        Logger.log('Sports aftermath: ' + teamName + ' ' + kind + ' quiet ' + quiet + ' since C' +
          lastGame.cycle + ' (' + lastGame.w + '-' + lastGame.l + ', share ' + lastShare.toFixed(3) +
          ') = ' + teamSentiment.toFixed(3));
      }
      teamSentiment_[teamName] = teamSentiment;
    } else {
      // engine.75 (S328, Mike-direct): only teams with a row in the CURRENT
      // cycle speak. The carry-forward state map never aged teams out, so
      // "NBA" (legacy label, last row C92, pre-Oaks branding — one row with a
      // date string in the record column) kept injecting sentiment at its
      // stale playoffs x2 multiplier and firing phantom breaking-news
      // triggers every cycle for 10+ cycles.
      if (currentCycle > 0 && state.cycle !== currentCycle) continue;
      teamSentiment = feedTeamShare_(state, wkH);
      totalSentiment += teamSentiment;

      Logger.log('Sports sentiment: ' + teamName + ' = ' + teamSentiment.toFixed(3) +
        ' (record: ' + state.record + ', season: ' + state.seasonType +
        ', streak: ' + state.streak + ', fan: ' + state.fanSentiment +
        ', media: ' + state.mediaProfile + ')');
      teamSentiment_[teamName] = teamSentiment;
    }
  }

  // engine.331: moments are this Cycle's rows and this Cycle's week, never carried state
  // (builder 2026-11-05: a blank cell re-fired an old hot-streak). engine.331 Q3: PlayerMood makes
  // no trigger — no reader ever took player-frustration / player-energy; the mood reaches the
  // game-night lines, the wake text and the newsroom on its own.
  var moments = feedMoments_(entries || [], weeks || {});
  for (var mi = 0; mi < moments.length; mi++) {
    var mt = moments[mi].team;
    var wkM = weeks && weeks[mt];
    // engine.204/205 slice E: the franchise's own venue on a home week, none away
    var trigHood = (wkM && wkM.h > 0 && wkM.venue && wkM.venue[0]) || '';
    triggers.push({
      team: mt,
      trigger: moments[mi].trigger,
      neighborhood: trigHood,
      streak: (wkM && wkM.g > 0 && wkM.streak) || '',
      sentiment: teamSentiment_[mt] || 0
    });
    Logger.log('Sports trigger: ' + mt + ' -> ' + moments[mi].trigger + ' @ ' + (trigHood || 'city-wide'));
  }

  return { sentiment: totalSentiment, triggers: triggers, aftermath: aftermath };
}

/**
 * engine.331 — the Cycle's sports moments, [{ team, trigger }], un-deduped, A's and Oaks only.
 * 1. Each row's own word, in row order (entry.eventTrigger is canonical, '' off the two clubs).
 * 2. The engine's own, per franchise: hot-/cold-streak from the week's hotCold (the streak
 *    headline's decision, markSportsStreakHeadline_); championship when one of the franchise's
 *    accepted game rows (weekGames > 0) has raw SeasonType championship — the column's clinch game,
 *    in any row order; world-series / finals mean the final round is on, not won. A typed
 *    championship already said it, so the engine adds none.
 * 3. engine.338: a citizen-only word (`question`) is no moment — the builder's question to a
 *    citizen is private until he answers (builder 2026-11-08); it never reaches the hook table.
 */
function feedMoments_(entries, weeks) {
  var out = [], typed = {}, clinch = {};
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    var team = normalizeOaklandFeedTeam_(e.teamsUsed);
    if (team !== "A's" && team !== 'Oaks') continue;
    if (e.eventTrigger && EVENT_TRIGGER_CITIZEN_ONLY.indexOf(e.eventTrigger) === -1) {
      out.push({ team: team, trigger: e.eventTrigger });
      typed[team + '|' + e.eventTrigger] = true;
    }
    if (e.weekGames > 0 && String(e.seasonType || '').trim().toLowerCase() === 'championship') clinch[team] = true;
  }
  var clubs = ["A's", 'Oaks'];
  for (var c = 0; c < clubs.length; c++) {
    var wk = weeks[clubs[c]];
    if (wk && wk.hotCold) out.push({ team: clubs[c], trigger: wk.hotCold === 'hot' ? 'hot-streak' : 'cold-streak' });
    if (clinch[clubs[c]] && !typed[clubs[c] + '|championship']) out.push({ team: clubs[c], trigger: 'championship' });
  }
  return out;
}

/**
 * engine.331 — one EventTrigger cell → { word, status, raw }. Pure; the caller logs.
 * status: blank (blank / '-' / none) · known (a dropdown word) · alias (EVENT_TRIGGER_ALIASES) ·
 * engine-only (hot-/cold-streak: the engine's call from the streak) · unknown. word is '' unless
 * known or alias. Lowercased, spaces to dashes first ("community outreach" is community-outreach).
 * Vocabulary: utilities/setupSportsFeedValidation.js (one global scope in Apps Script).
 */
function canonicalFeedTrigger_(value) {
  var raw = String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, '-');
  if (!raw || raw === '-' || raw === 'none') return { word: '', status: 'blank', raw: raw };
  if (EVENT_TRIGGER_ENGINE_ONLY.indexOf(raw) !== -1) return { word: '', status: 'engine-only', raw: raw };
  if (EVENT_TRIGGER_VALUES.indexOf(raw) !== -1) return { word: raw, status: 'known', raw: raw };
  if (EVENT_TRIGGER_ALIASES.hasOwnProperty(raw)) return { word: EVENT_TRIGGER_ALIASES[raw], status: 'alias', raw: raw };
  return { word: '', status: 'unknown', raw: raw };
}

/**
 * Per-team latest state from every feed row at or before uptoCycle. Blank/dash fields
 * preserve earlier data (record, phase, streak, fan sentiment, media profile — never a trigger
 * or a mood, engine.331); the record parser keeps filler records (including 0-0) from
 * clobbering a played record, while a team with only 0-0 keeps that legitimate record.
 * Later rows win within a Cycle — the last entry per Cycle is the "season-state" row.
 */
function reduceFeedTeamState_(data, cols, uptoCycle, feedTz) {
  var teamState = {};
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var cycle = cols.cycle !== -1 ? parseInt(row[cols.cycle], 10) : 0;
    if (isNaN(cycle) || cycle === 0) continue;
    if (uptoCycle > 0 && cycle > uptoCycle) continue;

    var team = cols.teams !== -1 ? normalizeOaklandFeedTeam_(row[cols.teams]) : '';
    if (!team) continue;

    if (!teamState[team]) {
      teamState[team] = {
        record: '', seasonType: '', streak: '', fanSentiment: '', mediaProfile: '',
        cycle: 0
      };
    }

    var ts = teamState[team];
    if (cycle >= ts.cycle) {
      var record = cols.record !== -1 ? sportsRecordText_(row[cols.record], feedTz) : '';   // engine.247
      var seasonType = cols.seasonType !== -1 ? (row[cols.seasonType] || '').toString().trim() : '';
      var streak = cols.streak !== -1 ? (row[cols.streak] || '').toString().trim() : '';
      var fanSentiment = cols.fanSentiment !== -1 ? (row[cols.fanSentiment] || '').toString().trim() : '';
      var mediaProfile = cols.mediaProfile !== -1 ? (row[cols.mediaProfile] || '').toString().trim() : '';

      if (record && record !== '-' &&
          (parseWinPercentage_(record) !== null || parseWinPercentage_(ts.record) === null)) {
        ts.record = record;
      }
      if (seasonType && seasonType !== '-') ts.seasonType = seasonType;
      if (streak && streak !== '-') ts.streak = streak;
      if (fanSentiment && fanSentiment !== '-') ts.fanSentiment = fanSentiment;
      if (mediaProfile && mediaProfile !== '-') ts.mediaProfile = mediaProfile;
      ts.cycle = cycle;
    }
  }
  return teamState;
}

/**
 * engine.194: accepted game results against the franchise's own expectation, at the
 * round's city reach. No games / no accepted week = no new games share. The trailing
 * baseline and expansion/dynasty priors live in buildSportsWeek_, not authored mood.
 * Canonicalize the state in place (the sentiment log line reads it); never change the raw week lens.
 */
function feedTeamShare_(state, wk) {
  state.seasonType = canonicalSportsPhase_(state.seasonType);
  if (!wk || !(wk.g > 0)) return 0;
  // 0.5 reaches +0.10 for a two-win dynasty title week; -0.10 for a playoff sweep.
  // MediaProfile, FanSentiment and Streak remain prose/trigger inputs, not multipliers.
  var teamSentiment = 0.5 * wk.signed * wk.reach;
  return Math.max(-0.10, Math.min(0.10, teamSentiment));
}

/**
 * Parse win percentage from record string (e.g., "85-62" -> 0.578)
 */
function parseWinPercentage_(record) {
  if (!record) return null;
  var match = record.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (!match) return null;
  var wins = parseInt(match[1], 10);
  var losses = parseInt(match[2], 10);
  var total = wins + losses;
  if (total === 0) return null;
  return wins / total;
}

/**
 * Parse streak bonus from streak string (e.g., "W6" -> +0.02, "L3" -> -0.01)
 */
function parseStreakBonus_(streak) {
  if (!streak) return 0;
  var match = streak.match(/([WL])(\d+)/i);
  if (!match) return 0;
  var type = match[1].toUpperCase();
  var count = parseInt(match[2], 10);

  if (type === 'W') {
    if (count >= 6) return 0.02;
    if (count >= 3) return 0.01;
    return 0.005;
  } else {
    if (count >= 6) return -0.02;
    if (count >= 3) return -0.01;
    return -0.005;
  }
}

/**
 * Parse FanSentiment string to sentiment modifier.
 * electric/high → positive boost, frustrated/low → negative
 */
function parseFanSentiment_(val) {
  if (!val) return 0;
  var v = val.toLowerCase();
  if (v === 'electric' || v === 'euphoric') return 0.02;
  if (v === 'high' || v === 'confident' || v === 'excited') return 0.01;
  if (v === 'frustrated' || v === 'angry' || v === 'hostile') return -0.02;
  if (v === 'low' || v === 'apathetic' || v === 'disappointed') return -0.01;
  if (v === 'uncertain' || v === 'anxious') return -0.005;
  return 0; // neutral, moderate, etc.
}

/**
 * Parse MediaProfile to scale multiplier.
 * national → 1.5x, regional → 1.0x, local → 0.8x
 */
function parseMediaProfile_(val) {
  if (!val) return 1.0;
  var v = val.toLowerCase();
  if (v === 'national' || v === 'international') return 1.5;
  if (v === 'regional') return 1.0;
  if (v === 'local') return 0.8;
  return 1.0;
}

/**
 * Parse EconomicFootprint to modifier.
 * growing → positive, shrinking → negative
 */
function parseEconomicFootprint_(val) {
  if (!val) return 0;
  var v = val.toLowerCase();
  if (v === 'growing' || v === 'booming') return 1.0;
  if (v === 'stable' || v === 'steady') return 0.3;
  if (v === 'shrinking' || v === 'declining') return -1.0;
  if (v === 'uncertain') return -0.3;
  return 0;
}

/**
 * Parse CommunityInvestment to modifier.
 * active → positive boost to engagement
 */
function parseCommunityInvestment_(val) {
  if (!val) return 0;
  var v = val.toLowerCase();
  if (v === 'active' || v === 'strong' || v === 'heavy') return 1.0;
  if (v === 'moderate' || v === 'growing') return 0.5;
  if (v === 'passive' || v === 'minimal' || v === 'declining') return -0.5;
  if (v === 'none' || v === 'absent') return -1.0;
  return 0;
}

/**
 * Parse FranchiseStability to modifier.
 * stable → confidence, uncertain → caution
 */
function parseFranchiseStability_(val) {
  if (!val) return 0;
  var v = val.toLowerCase();
  if (v === 'stable' || v === 'strong') return 0.5;
  if (v === 'growing') return 0.3;
  if (v === 'uncertain' || v === 'unstable') return -0.5;
  if (v === 'crisis' || v === 'relocating') return -1.0;
  return 0;
}

/**
 * Helper: Find column index by possible header names (case-insensitive)
 */
function findColumnIndex_(headers, possibleNames) {
  for (var i = 0; i < headers.length; i++) {
    var h = (headers[i] || '').toString().toLowerCase().trim();
    for (var j = 0; j < possibleNames.length; j++) {
      if (h === possibleNames[j].toLowerCase()) {
        return i;
      }
    }
  }
  return -1;
}


/**
 * ============================================================================
 * SPORTS STATE VALUES
 * ============================================================================
 *
 * ctx.summary sports fields (S302 semantics as corrected by engine.131).
 * NOTE: field names below are deliberately written WITHOUT the `S.` prefix —
 * stubEngine.js scans this trailing block as part of the last function above
 * it, so a prefixed name here invents a false read/write edge on
 * findColumnIndex_ in ENGINE_STUB_REVERSE.
 *
 * `sportsSeason` values:
 * - World_Config override (sportsState_Oakland): spring-training /
 *   early-season / mid-season / late-season / playoffs / championship /
 *   off-season — Maker-declared canon, and the ONLY source that licenses
 *   invented sports atmosphere (`sportsAtmosphereEnabled` true).
 * - Feed mode: the DEEPEST recorded phase across teams, in Mike's own feed
 *   vocabulary (deriveSeasonByTeamFromFeed_ -> deepestSportsPhase_). The
 *   blanket "off-season" sentinel this block used to describe was removed by
 *   engine.131 — it had pinned the world record to no-baseball while the A's
 *   sat 126-35. Per-team phases live on `sportsSeasonByTeam`; the last row's
 *   raw label on `sportsFeedSeasonType`.
 * - Empty feed for the cycle: "off-season" — no game was recorded, so nothing
 *   is being masked.
 *
 * The invent-prose / move-dial seam: `sportsAtmosphereEnabled` stays FALSE on
 * every feed cycle and still gates dedicated sports prose at the nine named
 * generators. A recorded phase may move ordinary dials — engine.210 lets it
 * reach applySeasonalWeights_, which now runs AFTER this function in both
 * Cycle entry paths. Real game content flows via `sportsFeedEntries` +
 * applySportsFeedTriggers_.
 *
 * TeamsUsed values (Oakland_Sports_Feed):
 * - A's              : Oakland A's baseball
 * - Oaks             : Oakland Oaks basketball
 * - NBA / Warriors   : RETIRED pre-Oaks build-up labels (C84–C92); read as '' and ignored
 * - NFL / free text  : historical read compatibility only; not a new-write value
 *
 * ============================================================================
 */
