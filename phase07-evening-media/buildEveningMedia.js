/**
 * ============================================================================
 * buildEveningMedia_ v2.4
 * ============================================================================
 *
 * World-aware evening media selection with GodWorld Calendar integration.
 *
 * v2.3 Changes:
 * - ES5 compatible (var instead of const/let, no arrow functions)
 * - Replaced spread operator with concat()
 * - Replaced Set deduplication with manual loop
 * - Defensive guards for ctx and ctx.summary
 *
 * v2.2 Enhancements:
 * - Full GodWorld Calendar integration (30+ holidays)
 * - Holiday-specific TV and movie pools (engine.387: streaming is S.streamingTrend)
 * - First Friday arts programming
 * - Creation Day community programming
 * - Sports season broadcast enhancements
 * - Cultural activity influences programming
 * - Community engagement affects content selection
 * - Aligned with GodWorld Calendar v1.0
 *
 * Previous features (v2.1):
 * - Season, weather, chaos, sentiment
 * - Economic mood integration
 * - Sports broadcasts
 *
 * ============================================================================
 */

function buildEveningMedia_(ctx) {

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
  var dynamics = S.cityDynamics || {};
  var sentiment = dynamics.sentiment || 0;
  var culturalActivity = dynamics.culturalActivity || 1;
  var communityEngagement = dynamics.communityEngagement || 1;
  var sports = S.eveningSports || "";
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

  // Helper for random pick
  var pickRandom = function(arr) {
    if (typeof pickRandom_ === 'function') return pickRandom_(arr, rng);
    return arr[Math.floor(rng() * arr.length)];
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // BASE MEDIA POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  // TV Pools
  var tvBase = ["The Beacon", "Deep City", "Family Circuit", "Metro Nights", "Quiet Line"];
  var tvDrama = ["Iron District", "Seaboard Unit", "Eastward Echo", "Oakland Stories"];
  var tvComedy = ["Warm House", "The Neighbors", "Weekend Kids", "Lake Merritt Laughs"];
  var tvChaos = ["Breaking Bulletin", "Crisis Desk", "Late Shift Live", "Bay Area Alert"];
  var tvCozy = ["Fireside Hour", "Comfort Kitchen", "Slow Evenings"];
  var tvEcon = ["Market Watch", "Business Brief", "Economic Outlook"];

  // Movie Pools
  var moviesBase = ["Iron Streets", "Last Horizon", "Prime Heat", "Silver Orbit", "Fading Harbor"];
  var moviesAction = ["Glassfire", "Night Voltage", "Strikepoint"];
  var moviesDrama = ["North Dock", "Blue Lantern", "Paper City"];
  var moviesRain = ["Umbrella Line", "Fog Harbor", "Storm Window"];
  var moviesComedy = ["Weekend Warriors", "Office Chaos", "Family Reunion"];
  var moviesUplifting = ["Rising Star", "Second Chance", "New Beginnings"];

  // engine.387: no streaming pool here — the night's stream is S.streamingTrend (sportsStreaming.js),
  // the Riley_Digest column of record and the value citizens repeat.

  // ═══════════════════════════════════════════════════════════════════════════
  // HOLIDAY MEDIA POOLS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════

  var holidayMedia = {
    "Thanksgiving": {
      tv: ["Thanksgiving Parade", "Family Feast Special", "Turkey Day Football", "Gratitude Hour"],
      movies: ["Home for the Holidays", "Thankful Hearts", "Harvest Moon", "Family Table"]
    },
    "Holiday": {
      tv: ["Holiday Specials", "Winter Wonderland", "Classic Christmas", "Season's Greetings"],
      movies: ["Snowfall Dreams", "Holiday Magic", "Winter's Gift", "Miracle Season"]
    },
    "NewYear": {
      tv: ["New Year's Day Parade", "Fresh Start Special", "Year in Review"],
      movies: ["New Beginnings", "Fresh Chapter", "Resolution Road"]
    },
    "NewYearsEve": {
      tv: ["Countdown Live", "New Year's Eve Special", "Bay Area Ball Drop", "Midnight Celebration"],
      movies: ["When the Ball Drops", "Last Night", "Midnight Kiss"]
    },
    "Halloween": {
      tv: ["Halloween Horror Night", "Spooky Special", "Monster Marathon"],
      movies: ["Shadow House", "Autumn Dark", "Trick or Terror"]
    },
    "Valentine": {
      tv: ["Love Stories", "Romance Hour", "Valentine Special"],
      movies: ["Heart's Desire", "Love in Oakland", "Perfect Match"]
    },
    "Easter": {
      tv: ["Easter Special", "Spring Celebration", "Family Sunday"],
      movies: ["Spring Awakening", "Renewal", "Family Traditions"]
    },
    "MothersDay": {
      tv: ["Mother's Day Special", "Mom Appreciation Hour"],
      movies: ["A Mother's Love", "Sunday Brunch", "Mom Knows Best"]
    },
    "FathersDay": {
      tv: ["Father's Day Special", "Dad Appreciation Hour"],
      movies: ["Dad's Way", "Father Figure", "Like Father"]
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // FIRST FRIDAY MEDIA POOLS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var firstFridayTV = ["Art Walk Live", "Gallery Hour", "Oakland Arts Tonight", "First Friday Special"];
  var firstFridayMovies = ["Art of the City", "Canvas Dreams", "Gallery Night", "Creative Pulse"];

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATION DAY MEDIA POOLS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var creationDayTV = ["Oakland Origins", "City Founders Special", "Community Roots", "Our Oakland"];
  var creationDayMovies = ["City Born", "Foundation Stone", "Oakland Story"];

  // ═══════════════════════════════════════════════════════════════════════════
  // BUILD MEDIA SELECTIONS
  // ═══════════════════════════════════════════════════════════════════════════

  var tv = [];
  var movies = [];
  var specialProgramming = "";

  // ───────────────────────────────────────────────────────────────────────────
  // HOLIDAY PROGRAMMING (v2.2)
  // ───────────────────────────────────────────────────────────────────────────
  if (holiday !== "none" && holidayMedia[holiday]) {
    var hm = holidayMedia[holiday];
    tv.push(pickRandom(hm.tv));
    movies.push(pickRandom(hm.movies));
    specialProgramming = (S.holidayLabel || holiday) + " programming";

    // Major holidays get extra slots
    if (holidayPriority === "major") {
      tv.push(pickRandom(hm.tv));
      movies.push(pickRandom(hm.movies));
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // FIRST FRIDAY PROGRAMMING (v2.2)
  // ───────────────────────────────────────────────────────────────────────────
  if (isFirstFriday) {
    tv.push(pickRandom(firstFridayTV));
    movies.push(pickRandom(firstFridayMovies));
    specialProgramming = specialProgramming ? specialProgramming + ", First Friday" : "First Friday arts";
  }

  // ───────────────────────────────────────────────────────────────────────────
  // CREATION DAY PROGRAMMING (v2.2)
  // ───────────────────────────────────────────────────────────────────────────
  if (isCreationDay) {
    tv.push(pickRandom(creationDayTV));
    movies.push(pickRandom(creationDayMovies));
    specialProgramming = specialProgramming ? specialProgramming + ", Creation Day" : "Creation Day community";
  }

  // ───────────────────────────────────────────────────────────────────────────
  // CULTURAL ACTIVITY PROGRAMMING (v2.2)
  // ───────────────────────────────────────────────────────────────────────────
  if (culturalActivity >= 1.4) {
    tv.push("Cultural Spotlight");
    movies.push("Art House Pick");
  }

  // ───────────────────────────────────────────────────────────────────────────
  // COMMUNITY ENGAGEMENT PROGRAMMING (v2.2)
  // ───────────────────────────────────────────────────────────────────────────
  if (communityEngagement >= 1.4) {
    tv.push("Community Stories");
    movies.push("Neighborhood Tales");
  }

  // ───────────────────────────────────────────────────────────────────────────
  // WEATHER ADJUSTMENT
  // ───────────────────────────────────────────────────────────────────────────
  if (weather.impact >= 1.3 || weather.type === "rain") {
    tv.push("Late Weather Watch");
    movies.push(pickRandom(moviesRain));
  }

  if (weather.type === "fog") {
    movies.push("Fog Harbor");
  }

  // ───────────────────────────────────────────────────────────────────────────
  // WEATHER MOOD
  // ───────────────────────────────────────────────────────────────────────────
  if (weatherMood.primaryMood === 'cozy') {
    tv.push(pickRandom(tvCozy));
  }

  if (weatherMood.perfectWeather) {
    tv.push("Outdoor Oakland");
  }

  // ───────────────────────────────────────────────────────────────────────────
  // CHAOS ADJUSTMENT
  // ───────────────────────────────────────────────────────────────────────────
  if (chaos.length >= 3) {
    tv.push(pickRandom(tvChaos));
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SENTIMENT ADJUSTMENT
  // ───────────────────────────────────────────────────────────────────────────
  if (sentiment >= 0.3) {
    tv.push(pickRandom(tvComedy));
    movies.push(pickRandom(moviesUplifting));
  }
  if (sentiment <= -0.3) {
    tv.push(pickRandom(tvDrama));
    movies.push(pickRandom(moviesDrama));
  }

  // ───────────────────────────────────────────────────────────────────────────
  // ECONOMIC MOOD
  // ───────────────────────────────────────────────────────────────────────────
  if (econMood >= 65) {
    tv.push(pickRandom(tvEcon));
    movies.push(pickRandom(moviesComedy));
  }
  if (econMood <= 35) {
    tv.push("Budget Living Tips");
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SEASON LOGIC (if no holiday override)
  // ───────────────────────────────────────────────────────────────────────────
  if (holiday === "none") {
    if (season === "Winter") {
      movies.push("Snowlight");
      tv.push(pickRandom(tvCozy));
    }
    if (season === "Summer") {
      tv.push("Harbor Nights");
      movies.push("Sunset Run");
    }
    if (season === "Fall") {
      movies.push("Autumn Roads");
      tv.push("Fall Premieres");
    }
    if (season === "Spring") {
      tv.push("Spring Lineup");
      movies.push("New Bloom");
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // SPORTS PROGRAMMING (feed-aware, v3.0)
  // ───────────────────────────────────────────────────────────────────────────
  // engine.394: a question row is private (engine.338) — no club flag, no name on the slate
  var feedEntries = (typeof publicSportsFeedEntries_ === 'function' ? publicSportsFeedEntries_(S.sportsFeedEntries || []) : (S.sportsFeedEntries || []));
  var hasBaseball = false;
  var hasBasketball = false;
  var hasFootball = false;
  var feedNames = [];

  for (var si = 0; si < feedEntries.length; si++) {
    var team = (feedEntries[si].teamsUsed || '').toLowerCase();
    if (team.indexOf("a's") !== -1 || team === "as") hasBaseball = true;
    // engine.372 (agy review F4): the feed names the club — "Oaks" is basketball ("NBA" is a retired label)
    if (team === "nba" || team.indexOf("nba") !== -1 || team.indexOf("oaks") !== -1) hasBasketball = true;
    if (team === "nfl" || team.indexOf("nfl") !== -1) hasFootball = true;

    // Collect names from feed for personalized programming
    var names = (feedEntries[si].namesUsed || '').trim();
    if (names && names !== '-') {
      // engine.394: split at a comma or semicolon outside brackets — the wake's rule (lib/wakePerception.js
      // feedRowNames): "Elias Varek (Owner, Civis Systems)" is one person (G-EC43)
      var parts = names.split(/[,;](?![^(]*\))/);
      for (var ni = 0; ni < parts.length; ni++) {
        var n = parts[ni].trim();
        if (n && n !== '-') feedNames.push(n);
      }
    }
  }

  // Team-contextual TV — not season-dependent, just team-aware
  var tvSportsBaseball = [
    "A's Sports Central", "A's Dynasty Documentary", "Jack London Ballpark Stories",
    "Oakland Baseball Tonight", "A's Franchise Spotlight",
    "Inside the A's Front Office", "The Paulson Era: A's Rebuild",
    "A's Prospect Report", "Coliseum to Jack London: An A's Story"
  ];
  var tvSportsBasketball = [
    "Oakland Basketball Tonight", "Hardwood Stories: Oakland",
    "NBA Oakland Spotlight", "Court Culture Oakland",
    "Expansion Draft Special", "Building a Franchise from Scratch"
  ];
  var tvSportsFootball = [
    "Oakland Football Tonight", "Gridiron Oakland",
    "NFL Oakland Report", "Football Town Oakland"
  ];

  // Team-contextual movies
  var moviesSportsBaseball = [
    "Diamond City", "Ninth Inning", "The Closer", "Ballpark Dreams",
    "The GM", "Franchise", "Opening Day"
  ];
  var moviesSportsBasketball = [
    "Full Court", "Overtime", "The Sixth Man", "Buzzer Beater",
    "Expansion", "First Season"
  ];
  var moviesSportsFootball = [
    "End Zone", "Fourth and Long", "Gridiron Glory", "Halftime"
  ];

  if (hasBaseball) {
    tv.push(pickRandom(tvSportsBaseball));
    movies.push(pickRandom(moviesSportsBaseball));
  }
  if (hasBasketball) {
    tv.push(pickRandom(tvSportsBasketball));
    movies.push(pickRandom(moviesSportsBasketball));
  }
  if (hasFootball) {
    tv.push(pickRandom(tvSportsFootball));
    movies.push(pickRandom(moviesSportsFootball));
  }

  // Name-specific programming — if the feed mentions players/staff, build a show around them
  if (feedNames.length > 0) {
    var featuredName = pickRandom(feedNames);
    var nameShows = [
      "The " + featuredName + " Interview",
      featuredName + ": In Focus",
      "One-on-One with " + featuredName,
      featuredName + " — Player Profile",
      "Film Room with " + featuredName
    ];
    tv.push(pickRandom(nameShows));
  }

  // Sports broadcast
  var sportsShow = "";
  if (sports && sports !== "(none)") {
    sportsShow = "Oakland Sports Tonight";

    if (playedPhase === "championship" || playedPhase === "world-series") {
      sportsShow = sportsShow + " - Championship Edition";
    } else if (playedPhase === "playoffs" || playedPhase === "post-season") {
      sportsShow = sportsShow + " - Playoff Special";
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FALLBACKS AND CLEANUP
  // ═══════════════════════════════════════════════════════════════════════════

  if (tv.length === 0) tv.push(pickRandom(tvBase));
  if (movies.length === 0) movies.push(pickRandom(moviesBase));

  // v2.3: ES5 deduplication (instead of Set)
  var seenTV = {};
  var uniqueTV = [];
  for (var i = 0; i < tv.length; i++) {
    if (!seenTV[tv[i]]) {
      seenTV[tv[i]] = true;
      uniqueTV.push(tv[i]);
    }
  }
  tv = uniqueTV;

  var seenMovies = {};
  var uniqueMovies = [];
  for (var j = 0; j < movies.length; j++) {
    if (!seenMovies[movies[j]]) {
      seenMovies[movies[j]] = true;
      uniqueMovies.push(movies[j]);
    }
  }
  movies = uniqueMovies;

  // engine.387 (builder 2026-12-09: "UNDOCKED on TV"): in a Cycle the show airs (an Undocked_Feed row at TargetCycle,
  // loadUndockedFeed_; a blank Holder still airs it), UNDOCKED leads the slate, inside the three titles the snapshot
  // carries (finalizeCycleState.js). It pushes the former third title out of the carry; team titles and the player
  // interview, pushed last above, are the ones a busy night loses. World_Config eveningUndockedOnTv (1 on, 0 off).
  if (S.undockedFeedEntries && S.undockedFeedEntries.length && eveningUndockedOnTv_(ctx) === 1) {
    var undockedAt = tv.indexOf('UNDOCKED');
    if (undockedAt >= 0) tv.splice(undockedAt, 1);
    tv.unshift('UNDOCKED');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // OUTPUT
  // ═══════════════════════════════════════════════════════════════════════════

  S.eveningMedia = {
    tv: tv,
    movies: movies,
    streaming: S.streamingTrend || '(none)',   // engine.387: one stream — sportsStreaming.js's, same '(none)' it writes
    sportsBroadcast: sportsShow,
    mediaInfluence: econMood <= 35 ? 'budget' : econMood >= 65 ? 'premium' : 'standard',
    // v2.2: Calendar context
    specialProgramming: specialProgramming,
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
 * engine.387: World_Config eveningUndockedOnTv (0 or 1), seeded at 1 by ensureEngine387Config_. Read only in a Cycle
 * the show airs; absent or not 0 / 1 stops by name (ADR-0015 §4), never a default.
 */
function eveningUndockedOnTv_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.eveningUndockedOnTv : undefined;
  if (raw !== 0 && raw !== 1 && raw !== '0' && raw !== '1') {
    throw new Error('engine.387: World_Config eveningUndockedOnTv missing or not 0/1 — ensureEngine387Config_ did not run (ADR-0015)');
  }
  return Number(raw);
}


/**
 * ============================================================================
 * EVENING MEDIA REFERENCE
 * ============================================================================
 *
 * HOLIDAY PROGRAMMING (v2.2):
 *
 * 21 holidays with custom TV and movie pools (engine.387: streaming is S.streamingTrend, sportsStreaming.js):
 *
 * FIRST FRIDAY:
 * - TV: Art Walk Live, Gallery Hour, Oakland Arts Tonight
 * - Movies: Art of the City, Canvas Dreams, Gallery Night
 *
 * CREATION DAY:
 * - TV: Oakland Origins, City Founders Special, Community Roots
 * - Movies: City Born, Foundation Stone, Oakland Story
 *
 * SPORTS SEASON:
 * - Championship: Championship Coverage, Finals Live, Title Talk
 * - Playoffs: Playoff Central, Postseason Live, Do or Die
 * - Post-season: Postseason Wrap, Playoff Preview
 * - Late-season: Pennant Race, Stretch Run
 *
 * CULTURAL ACTIVITY (≥1.4):
 * - TV: Cultural Spotlight
 * - Movies: Art House Pick
 *
 * COMMUNITY ENGAGEMENT (≥1.4):
 * - TV: Community Stories
 * - Movies: Neighborhood Tales
 *
 * OUTPUT STRUCTURE:
 * {
 *   tv: Array<string>,
 *   movies: Array<string>,
 *   streaming: string,   // S.streamingTrend (engine.387)
 *   sportsBroadcast: string,
 *   mediaInfluence: "budget" | "standard" | "premium",
 *   specialProgramming: string,
 *   calendarContext: {
 *     holiday, holidayPriority, isFirstFriday, isCreationDay, sportsSeason
 *   }
 * }
 *
 * ============================================================================
 */
