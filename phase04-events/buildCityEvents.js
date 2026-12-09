/**
 * ============================================================================
 * buildCityEvents_ v2.4 (weighted + tagged + deterministic RNG)
 * ============================================================================
 *
 * v2.4 Improvements:
 * - Preserves intended weighting via weight accumulation (no "push duplicates then dedupe")
 * - Unbiased weighted sampling without replacement
 * - Optional determinism (ctx.rng or ctx.config.rngSeed)
 * - Adds tags to cityEventDetails entries (non-breaking; extra fields)
 * - Removed pickRandomSet_ fallback to ensure weighted sampling is always used
 *
 * Previous features (v2.3):
 * - Expanded to 12 Oakland neighborhoods
 * - GodWorld Calendar integration (30+ holidays)
 * - Holiday-specific event pools
 * - First Friday arts events
 * - Creation Day community events
 * - Sports season events
 * - Cultural activity and community engagement effects
 * - Calendar context in output
 *
 * Output:
 * - S.cityEvents: string[]
 * - S.cityEventDetails: Array<{name, neighborhood, tags?: string[], weight?: number}>
 * - S.cityEventsCalendarContext: {...}
 * ============================================================================
 */

/**
 * Mulberry32 PRNG - fast, seedable 32-bit PRNG
 * @param {number} seed - Initial seed value
 * @returns {function(): number} - Returns random float in [0, 1)
 */
// mulberry32_ def deleted S199 (Phase B.5 collision dedup) —
// canonical impl lives in phase07-evening-media/textureTriggers.js,
// resolved via Apps Script flat namespace.

// engine.387 (builder 2026-12-09: "Quiet holidays"): the six days that had no list of their own. Each skipped the season
// pool (as every named holiday does) with nothing in its place, so the week read thinner than an ordinary one and no
// title said which day it was. Names: research-build's 20 (builder 2026-12-09: "as you presented to me already were
// good") and agy's 48, four geography words trimmed against the hoods' canon entries — docs/research/
// 2026-12-08-grok-evening-media-phase7.md §Quiet-holiday event names. Every hood is on Neighborhood_Map.
var QUIET_HOLIDAY_EVENTS = {
  OpenCourtWeek: [
    { name: "Downtown Courthouse Open House", neighborhood: "Downtown" },
    { name: "Temescal Neighbors' Mediation Night", neighborhood: "Temescal" },
    { name: "Fruitvale Know-Your-Rights Evening", neighborhood: "Fruitvale" },
    { name: "Lake Merritt Jurors' Picnic", neighborhood: "Lake Merritt" },
    { name: "Downtown Steps Lantern Gathering", neighborhood: "Downtown" },
    { name: "Grand Lake Porch Bench Talks", neighborhood: "Grand Lake" },
    { name: "Eastlake Open-Table Supper", neighborhood: "Eastlake" },
    { name: "San Antonio Chalk Gavel Games", neighborhood: "San Antonio" },
    { name: "Uptown Midnight Debate Salon", neighborhood: "Uptown" },
    { name: "Glenview Hillside Bell Walk", neighborhood: "Glenview" },
    { name: "Adams Point Scale-and-Bread Swap", neighborhood: "Adams Point" },
    { name: "Baylight District Waterfront Oath Walk", neighborhood: "Baylight District" }
  ],
  SecondDawn: [
    { name: "Uptown Open Mic — The City Speaks", neighborhood: "Uptown" },
    { name: "West Oakland Porch Stories Night", neighborhood: "West Oakland" },
    { name: "Lake Merritt Letters Read Aloud", neighborhood: "Lake Merritt" },
    { name: "Chinatown Storytelling Circle", neighborhood: "Chinatown" },
    { name: "Downtown Broadside Printing Fair", neighborhood: "Downtown" },
    { name: "West Oakland Stoop Chorus Night", neighborhood: "West Oakland" },
    { name: "Chinatown Paper Crane Wishes", neighborhood: "Chinatown" },
    { name: "Uptown Late-Night Letter Exchange", neighborhood: "Uptown" },
    { name: "Brooklyn Waterfront Echo Choir", neighborhood: "Brooklyn" },
    { name: "Dimond Voice Quilt", neighborhood: "Dimond" },
    { name: "Ivy Hill Whispering Fence Walk", neighborhood: "Ivy Hill" },
    { name: "Temescal Midnight Vinyl Listening", neighborhood: "Temescal" }
  ],
  SpringEquinox: [
    { name: "Rockridge Spring Planting Day", neighborhood: "Rockridge" },
    { name: "Fruitvale Seed Swap", neighborhood: "Fruitvale" },
    { name: "Lake Merritt Equal-Night Walk", neighborhood: "Lake Merritt" },
    { name: "Rockridge Herb Swap", neighborhood: "Rockridge" },
    { name: "Fruitvale Equinox Kite Afternoon", neighborhood: "Fruitvale" },
    { name: "KONO Dusk Shadow-Chalk Walk", neighborhood: "KONO" },
    { name: "Piedmont Ave Window-Box Parade", neighborhood: "Piedmont Ave" },
    { name: "Laurel Rain-Barrel Painting", neighborhood: "Laurel" },
    { name: "East Oakland Spring Bell Ride", neighborhood: "East Oakland" },
    { name: "San Antonio Equal-Hour Supper", neighborhood: "San Antonio" },
    { name: "Uptown Midnight Greenhouse Jazz", neighborhood: "Uptown" }
  ],
  SummerSolstice: [
    { name: "Lake Merritt Longest-Day Picnic", neighborhood: "Lake Merritt" },
    { name: "Lake Merritt Sunset Paddle", neighborhood: "Lake Merritt" },
    { name: "Jack London Solstice Night Market", neighborhood: "Jack London" },
    { name: "Lake Merritt Dawn Rowing Parade", neighborhood: "Lake Merritt" },
    { name: "Lake Merritt Longest-Shadow Sundial", neighborhood: "Lake Merritt" },
    { name: "Lake Merritt Twilight Candle Boats", neighborhood: "Lake Merritt" },
    { name: "Jack London Solstice Pier Dance", neighborhood: "Jack London" },
    { name: "Grand Lake Lemonade Stand Circuit", neighborhood: "Grand Lake" },
    { name: "Eastlake Dusk Drum Circle", neighborhood: "Eastlake" },
    { name: "Brooklyn Waterfront Hammock Afternoon", neighborhood: "Brooklyn" },
    { name: "Baylight District Golden-Hour Promenade", neighborhood: "Baylight District" }
  ],
  FallEquinox: [
    { name: "Temescal Harvest Table", neighborhood: "Temescal" },
    { name: "Laurel Lantern Walk", neighborhood: "Laurel" },
    { name: "Piedmont Ave Autumn Street Fair", neighborhood: "Piedmont Ave" },
    { name: "Temescal Cider Press Afternoon", neighborhood: "Temescal" },
    { name: "Rockridge Sweater Swap Social", neighborhood: "Rockridge" },
    { name: "Adams Point Dusk Moth Watch", neighborhood: "Adams Point" },
    { name: "Glenview Hillside Soup Crawl", neighborhood: "Glenview" },
    { name: "Dimond Pie Contest", neighborhood: "Dimond" },
    { name: "Ivy Hill Candlelit Stoop Readings", neighborhood: "Ivy Hill" },
    { name: "Jack London Amber-Light Dock Walk", neighborhood: "Jack London" },
    { name: "Lake Merritt Leaf-Boat Regatta", neighborhood: "Lake Merritt" }
  ],
  BackToSchool: [
    { name: "Fruitvale Back-to-School Block Party", neighborhood: "Fruitvale" },
    { name: "East Oakland Backpack Giveaway", neighborhood: "East Oakland" },
    { name: "KONO School Supply Drive", neighborhood: "KONO" },
    { name: "Laurel Chalkboard Stoop Morning", neighborhood: "Laurel" },
    { name: "Fruitvale Shoe-Polish and Ribbon Fair", neighborhood: "Fruitvale" },
    { name: "East Oakland Crossing-Guard Salute", neighborhood: "East Oakland" },
    { name: "KONO Notebook Cover Print Night", neighborhood: "KONO" },
    { name: "Piedmont Ave Bookbag Tag Workshop", neighborhood: "Piedmont Ave" },
    { name: "West Oakland First-Bell Porch Concert", neighborhood: "West Oakland" },
    { name: "Chinatown Cedar-Pencil Study Night", neighborhood: "Chinatown" },
    { name: "Downtown Pencil-and-Map Table", neighborhood: "Downtown" }
  ]
};

function buildCityEvents_(ctx) {
  var S = ctx.summary || (ctx.summary = {});

  // ═══════════════════════════════════════════════════════════════════════════
  // RNG SETUP (v2.4)
  // Prefer injected RNG, else seed-based, else Math.random
  // ═══════════════════════════════════════════════════════════════════════════
  var rng = (typeof ctx.rng === "function")
    ? ctx.rng
    : (ctx.config && typeof ctx.config.rngSeed === "number")
      ? mulberry32_((ctx.config.rngSeed >>> 0) ^ ((S.cycleId || ctx.config.cycleCount || 0) >>> 0))
      : (function(){ throw new Error('buildCityEvents: ctx.rng or ctx.config.rngSeed required (Phase 40.3 Path 1)'); })();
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
  var nightlife = dynamics.nightlife || 1;
  var culturalActivity = dynamics.culturalActivity || 1;
  var communityEngagement = dynamics.communityEngagement || 1;
  var econMood = S.economicMood || 50;

  // ═══════════════════════════════════════════════════════════════════════════
  // CALENDAR CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = !!S.isFirstFriday;
  var isCreationDay = !!S.isCreationDay;
  // Maker-declared atmosphere (S302 gate) keeps its word; otherwise engine.387: the phase of the games the
  // feed marked this Cycle (playedClubPhase_, sportsWeekRecord.js). "" (no club played) matches no event branch
  // and suppresses the sportsSeason calendar tag (the truthy check below).
  var sportsSeason = (S.sportsAtmosphereEnabled === true) ? (S.sportsSeason || "off-season") : playedClubPhase_(S);

  // Build calendar tags for traceability
  var calendarTags = (function() {
    var tags = [];
    if (holiday !== "none") tags.push("holiday:" + holiday);
    if (holidayPriority !== "none") tags.push("holidayPriority:" + holidayPriority);
    if (isFirstFriday) tags.push("firstFriday");
    if (isCreationDay) tags.push("creationDay");
    if (sportsSeason && sportsSeason !== "off-season") tags.push("sportsSeason:" + sportsSeason);
    return tags;
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // TAG HELPERS (v2.4)
  // ═══════════════════════════════════════════════════════════════════════════
  function addTag(tags, t) {
    if (!t) return tags;
    if (tags.indexOf(t) === -1) tags.push(t);
    return tags;
  }

  function mergeTags(a, b) {
    var out = (a || []).slice();
    var bArr = b || [];
    for (var i = 0; i < bArr.length; i++) {
      addTag(out, bArr[i]);
    }
    return out;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WEIGHT POOL (v2.4)
  // Accumulates weights by event name instead of duplicating array entries
  // ═══════════════════════════════════════════════════════════════════════════
  var poolByName = Object.create(null);

  function addEvents_(events, weight, sourceTags) {
    if (!Array.isArray(events) || events.length === 0) return;
    var w = (typeof weight === "number" && isFinite(weight) && weight > 0) ? weight : 1;
    var baseTags = mergeTags(calendarTags, sourceTags);

    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      if (!e || !e.name) continue;
      var key = e.name;

      if (!poolByName[key]) {
        poolByName[key] = {
          name: e.name,
          neighborhood: e.neighborhood || "",
          weight: 0,
          tags: baseTags.slice()
        };
      } else {
        // Merge tags + preserve neighborhood if missing
        poolByName[key].tags = mergeTags(poolByName[key].tags, baseTags);
        if (!poolByName[key].neighborhood && e.neighborhood) {
          poolByName[key].neighborhood = e.neighborhood;
        }
      }

      poolByName[key].weight += w;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BASE EVENT POOLS (Oakland - 12 neighborhoods)
  // ═══════════════════════════════════════════════════════════════════════════

  var SPRING = [
    { name: "Lake Merritt Blossom Walk", neighborhood: "Lake Merritt" },
    { name: "Temescal Spring Arts Pop-Up", neighborhood: "Temescal" },
    { name: "Rockridge Garden Market", neighborhood: "Rockridge" },
    { name: "Fruitvale Community Bloom Festival", neighborhood: "Fruitvale" },
    { name: "Uptown Spring Gallery Opening", neighborhood: "Uptown" },
    { name: "KONO Flower Market", neighborhood: "KONO" }
  ];

  var SUMMER = [
    { name: "Jack London Estuary Jazz Fest", neighborhood: "Jack London" },
    { name: "Lake Merritt Concert Series", neighborhood: "Lake Merritt" },
    { name: "Fruitvale Street Food Carnival", neighborhood: "Fruitvale" },
    { name: "West Oakland Waterfront Night Market", neighborhood: "West Oakland" },
    { name: "Uptown Summer Block Party", neighborhood: "Uptown" },
    { name: "Piedmont Ave Sidewalk Sale", neighborhood: "Piedmont Ave" }
  ];

  var FALL = [
    { name: "Temescal Harvest Fair", neighborhood: "Temescal" },
    { name: "Rockridge Autumn Walk", neighborhood: "Rockridge" },
    { name: "Laurel District Craft Expo", neighborhood: "Laurel" },
    { name: "Downtown Oakland Arts Month", neighborhood: "Downtown" },
    { name: "KONO Fall Festival", neighborhood: "KONO" },
    { name: "Chinatown Autumn Moon Festival", neighborhood: "Chinatown" }
  ];

  var WINTER = [
    { name: "Lake Merritt Lantern Parade", neighborhood: "Lake Merritt" },
    { name: "Downtown Winter Festival", neighborhood: "Downtown" },
    { name: "Jack London Cozy Nights Film Series", neighborhood: "Jack London" },
    { name: "Temescal Holiday Market", neighborhood: "Temescal" },
    { name: "Piedmont Ave Winter Walk", neighborhood: "Piedmont Ave" },
    { name: "Chinatown Winter Lights", neighborhood: "Chinatown" }
  ];

  var CLEAR_EVENTS = [
    { name: "Downtown Plaza Noon Music Session", neighborhood: "Downtown" },
    { name: "Lake Merritt Open-Air Book Market", neighborhood: "Lake Merritt" },
    { name: "Temescal Street Vendors Block", neighborhood: "Temescal" },
    { name: "Jack London Waterfront Stroll", neighborhood: "Jack London" },
    { name: "Uptown Outdoor Gallery", neighborhood: "Uptown" }
  ];

  var RAIN_EVENTS = [
    { name: "Rockridge Heated Tent Pop-Up Cafe", neighborhood: "Rockridge" },
    { name: "Downtown Indoor Arts Night", neighborhood: "Downtown" },
    { name: "Temescal Shelter-Hub Spoken Word", neighborhood: "Temescal" },
    { name: "Jack London Warehouse Gallery Opening", neighborhood: "Jack London" },
    { name: "KONO Rainy Day Art Walk", neighborhood: "KONO" }
  ];

  var FOG_EVENTS = [
    { name: "Lake Merritt Fog Walk Photography Tour", neighborhood: "Lake Merritt" },
    { name: "Jack London Misty Morning Coffee Club", neighborhood: "Jack London" },
    { name: "West Oakland Industrial Fog Art Exhibit", neighborhood: "West Oakland" }
  ];

  // engine.240 (2026-09-19, SIM_DOCTRINE §17): the six CONDITION pools below fire on a city signal
  // (chaos, mood, economy, nightlife) and were pinned to 2020s-Oakland hoods — trouble always in
  // Downtown / Fruitvale / West Oakland, money always in Downtown / Jack London / Rockridge. They
  // are templates now, filled with the hoods that carry the condition this cycle (the per-hood maps
  // the engine computed: S.neighborhoodDynamics, S.neighborhoodEconomies, the world events' own
  // hoods). No hood carries it → no event (no invented location). Seasonal / weather / cozy pools
  // stay: pleasant local colour spread across hoods (SIM_DOCTRINE §13).
  function rankHoods_(map, field, dir) {
    var rows = [];
    map = map || {};
    for (var h in map) {
      if (!map.hasOwnProperty(h) || !map[h]) continue;
      var v = Number(map[h][field]);
      if (isFinite(v)) rows.push([h, v]);
    }
    rows.sort(function(a, b) { return dir > 0 ? b[1] - a[1] : a[1] - b[1]; });
    var out = [];
    for (var i = 0; i < rows.length; i++) out.push(rows[i][0]);
    return out;
  }
  function eventHoods_() {   // hoods of this cycle's world events, busiest first
    var n = {};
    for (var i = 0; i < chaos.length; i++) { var h = chaos[i] && chaos[i].neighborhood; if (h) n[h] = (n[h] || 0) + 1; }
    var m = {};
    for (var k in n) if (n.hasOwnProperty(k)) m[k] = { c: n[k] };
    return rankHoods_(m, 'c', 1);
  }
  function fillHoods_(templates, hoods) {
    var out = [];
    for (var i = 0; i < templates.length && i < hoods.length; i++) {
      out.push({ name: templates[i].replace('{hood}', hoods[i]), neighborhood: hoods[i] });
    }
    return out;
  }
  var nd = S.neighborhoodDynamics || {};
  var ne = S.neighborhoodEconomies || {};
  var CHAOS_EVENTS = fillHoods_(["{hood} Civic Response Meeting", "{hood} Emergency Town Briefing", "{hood} Neighborhood Stabilization Panel"], eventHoods_());
  var HIGH_SENTIMENT = fillHoods_(["{hood} Community Joy Parade", "{hood} Good News Gathering", "{hood} Volunteer Boost Rally"], rankHoods_(nd, 'sentiment', 1));
  var LOW_SENTIMENT = fillHoods_(["{hood} Civic Concern Forum", "{hood} Neighborhood Watch Meet", "{hood} Public Dialogue Circle"], rankHoods_(nd, 'sentiment', -1));
  var NIGHTLIFE_EVENTS = fillHoods_(["{hood} Neon Terrace DJ Night", "{hood} Rooftop Mixer", "{hood} After-Dark Cultural Showcase", "{hood} Late Night Gallery Walk", "{hood} Club Crawl"], rankHoods_(nd, 'nightlife', 1));
  var ECON_BOOM = fillHoods_(["{hood} Business Gala", "{hood} Startup Showcase", "{hood} Investment Summit"], rankHoods_(ne, 'mood', 1));
  var ECON_BUST = fillHoods_(["{hood} Job Fair", "{hood} Community Resource Day", "{hood} Workers Rights Forum"], rankHoods_(ne, 'mood', -1));











  var COZY_EVENTS = [
    { name: "Laurel Fireside Reading Night", neighborhood: "Laurel" },
    { name: "Rockridge Candlelit Wine Tasting", neighborhood: "Rockridge" },
    { name: "Temescal Cozy Crafts Workshop", neighborhood: "Temescal" }
  ];

  var PERFECT_WEATHER = [
    { name: "Lake Merritt Picnic Festival", neighborhood: "Lake Merritt" },
    { name: "Jack London Outdoor Yoga Session", neighborhood: "Jack London" },
    { name: "Temescal Street Fair", neighborhood: "Temescal" }
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // HOLIDAY EVENT POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  var THANKSGIVING_EVENTS = [
    { name: "Downtown Thanksgiving Parade", neighborhood: "Downtown" },
    { name: "Lake Merritt Gratitude Gathering", neighborhood: "Lake Merritt" },
    { name: "Fruitvale Community Feast", neighborhood: "Fruitvale" },
    { name: "West Oakland Turkey Trot", neighborhood: "West Oakland" }
  ];

  var HOLIDAY_EVENTS = [
    { name: "Downtown Holiday Tree Lighting", neighborhood: "Downtown" },
    { name: "Lake Merritt Festival of Lights", neighborhood: "Lake Merritt" },
    { name: "Rockridge Holiday Stroll", neighborhood: "Rockridge" },
    { name: "Temescal Winter Wonderland", neighborhood: "Temescal" },
    { name: "Jack London Holiday Market", neighborhood: "Jack London" }
  ];

  var NEW_YEARS_EVE_EVENTS = [
    { name: "Downtown Oakland Countdown", neighborhood: "Downtown" },
    { name: "Jack London Waterfront Fireworks", neighborhood: "Jack London" },
    { name: "Lake Merritt Midnight Celebration", neighborhood: "Lake Merritt" },
    { name: "Uptown New Year's Eve Party", neighborhood: "Uptown" }
  ];

  var NEW_YEAR_EVENTS = [
    { name: "Lake Merritt Polar Plunge", neighborhood: "Lake Merritt" },
    { name: "Downtown New Year's Day Parade", neighborhood: "Downtown" },
    { name: "Temescal Resolution Run", neighborhood: "Temescal" }
  ];



  var VALENTINE_EVENTS = [
    { name: "Lake Merritt Sweetheart Stroll", neighborhood: "Lake Merritt" },
    { name: "Rockridge Romance Walk", neighborhood: "Rockridge" },
    { name: "Jack London Couples Cruise", neighborhood: "Jack London" }
  ];



  var EASTER_EVENTS = [
    { name: "Lake Merritt Easter Egg Hunt", neighborhood: "Lake Merritt" },
    { name: "Rockridge Spring Celebration", neighborhood: "Rockridge" },
    { name: "Fruitvale Easter Festival", neighborhood: "Fruitvale" }
  ];



  var MOTHERS_DAY_EVENTS = [
    { name: "Rockridge Mother's Day Brunch Walk", neighborhood: "Rockridge" },
    { name: "Lake Merritt Family Picnic", neighborhood: "Lake Merritt" },
    { name: "Piedmont Ave Mother's Day Market", neighborhood: "Piedmont Ave" }
  ];



  var FATHERS_DAY_EVENTS = [
    { name: "Lake Merritt Father's Day BBQ", neighborhood: "Lake Merritt" },
    { name: "Jack London Dad's Day Out", neighborhood: "Jack London" },
    { name: "Temescal Father-Child Festival", neighborhood: "Temescal" }
  ];



  var HALLOWEEN_EVENTS = [
    { name: "Lake Merritt Ghost Walk", neighborhood: "Lake Merritt" },
    { name: "Temescal Trick-or-Treat Street", neighborhood: "Temescal" },
    { name: "Jack London Halloween Haunted Pier", neighborhood: "Jack London" },
    { name: "Rockridge Costume Parade", neighborhood: "Rockridge" },
    { name: "Laurel District Spooky Stroll", neighborhood: "Laurel" }
  ];






  // ═══════════════════════════════════════════════════════════════════════════
  // FIRST FRIDAY EVENT POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  var FIRST_FRIDAY_EVENTS = [
    { name: "Uptown First Friday Art Walk", neighborhood: "Uptown" },
    { name: "KONO First Friday Gallery Hop", neighborhood: "KONO" },
    { name: "Temescal First Friday Art Stroll", neighborhood: "Temescal" },
    { name: "Jack London First Friday Waterfront", neighborhood: "Jack London" },
    { name: "Downtown First Friday Live Music", neighborhood: "Downtown" },
    { name: "Lake Merritt First Friday Art Market", neighborhood: "Lake Merritt" }
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATION DAY EVENT POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  var CREATION_DAY_EVENTS = [
    { name: "Downtown Oakland Founders Day Ceremony", neighborhood: "Downtown" },
    { name: "Lake Merritt Creation Day Gathering", neighborhood: "Lake Merritt" },
    { name: "West Oakland Heritage Walk", neighborhood: "West Oakland" },
    { name: "Fruitvale Oakland Roots Festival", neighborhood: "Fruitvale" },
    { name: "Jack London History Tour", neighborhood: "Jack London" }
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // SPORTS SEASON EVENT POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  var SPORTS_BASE = [
    { name: "Jack London Pre-Game Block Party", neighborhood: "Jack London" },
    { name: "Downtown Sports Bar Crawl", neighborhood: "Downtown" },
    { name: "Lake Merritt Tailgate Gathering", neighborhood: "Lake Merritt" }
  ];

  var CHAMPIONSHIP_EVENTS = [
    { name: "Downtown Championship Watch Party", neighborhood: "Downtown" },
    { name: "Jack London Championship Rally", neighborhood: "Jack London" },
    { name: "Lake Merritt Title Celebration", neighborhood: "Lake Merritt" },
    { name: "Uptown Championship Fever", neighborhood: "Uptown" }
  ];

  var PLAYOFF_EVENTS = [
    { name: "Jack London Playoff Tailgate", neighborhood: "Jack London" },
    { name: "Downtown Playoff Watch Zone", neighborhood: "Downtown" },
    { name: "Lake Merritt Fan Gathering", neighborhood: "Lake Merritt" }
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // CULTURAL ACTIVITY EVENT POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  var HIGH_CULTURAL_EVENTS = [
    { name: "Uptown Cultural Showcase", neighborhood: "Uptown" },
    { name: "KONO Arts District Celebration", neighborhood: "KONO" },
    { name: "Downtown Cultural Festival", neighborhood: "Downtown" }
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // COMMUNITY ENGAGEMENT EVENT POOLS
  // ═══════════════════════════════════════════════════════════════════════════

  var HIGH_ENGAGEMENT_EVENTS = [
    { name: "Lake Merritt Community Circle", neighborhood: "Lake Merritt" },
    { name: "West Oakland Neighborhood Assembly", neighborhood: "West Oakland" },
    { name: "Fruitvale Community Action Day", neighborhood: "Fruitvale" }
  ];

  // engine.387: a named holiday with a list of its own keeps the season, clear-weather and perfect-weather pools
  // out, as before; a holiday with no list (or an empty one) is not a thinner week — those pools run, as on a
  // day with no holiday. Every holiday in SIM_HOLIDAYS has a list.
  var QUIET_HOLIDAY_POOL = {
    OpenCourtWeek: { weight: 2, tags: ["source:holiday", "pool:OpenCourtWeek"] },
    SecondDawn: { weight: 2, tags: ["source:holiday", "pool:SecondDawn"] },
    SpringEquinox: { weight: 1, tags: ["source:holiday", "pool:SpringEquinox"] },
    SummerSolstice: { weight: 1, tags: ["source:holiday", "pool:SummerSolstice"] },
    FallEquinox: { weight: 1, tags: ["source:holiday", "pool:FallEquinox"] },
    BackToSchool: { weight: 1, tags: ["source:holiday", "pool:BackToSchool"] }
  };
  var HOLIDAY_EVENT_LISTS = { Thanksgiving: THANKSGIVING_EVENTS, Holiday: HOLIDAY_EVENTS, NewYearsEve: NEW_YEARS_EVE_EVENTS,
    NewYear: NEW_YEAR_EVENTS, Valentine: VALENTINE_EVENTS, Easter: EASTER_EVENTS, MothersDay: MOTHERS_DAY_EVENTS,
    FathersDay: FATHERS_DAY_EVENTS, Halloween: HALLOWEEN_EVENTS, CreationDay: CREATION_DAY_EVENTS };
  function holidayHasOwnEvents_(h) {
    var list = HOLIDAY_EVENT_LISTS.hasOwnProperty(h) ? HOLIDAY_EVENT_LISTS[h] : (QUIET_HOLIDAY_EVENTS.hasOwnProperty(h) ? QUIET_HOLIDAY_EVENTS[h] : null);
    return !!(list && list.length);
  }
  var holidayOwnEvents = holidayHasOwnEvents_(holiday);

  // ═══════════════════════════════════════════════════════════════════════════
  // BUILD SELECTION POOL (weights preserved via addEvents_)
  // ═══════════════════════════════════════════════════════════════════════════

  // ───────────────────────────────────────────────────────────────────────────
  // HOLIDAY EVENTS - Highest priority
  // ───────────────────────────────────────────────────────────────────────────
  if (holiday === "Thanksgiving") addEvents_(THANKSGIVING_EVENTS, 2, ["source:holiday", "pool:Thanksgiving"]);
  if (holiday === "Holiday") addEvents_(HOLIDAY_EVENTS, 2, ["source:holiday", "pool:Holiday"]);
  if (holiday === "NewYearsEve") addEvents_(NEW_YEARS_EVE_EVENTS, 2, ["source:holiday", "pool:NewYearsEve"]);
  if (holiday === "NewYear") addEvents_(NEW_YEAR_EVENTS, 2, ["source:holiday", "pool:NewYear"]);
  if (holiday === "Valentine") addEvents_(VALENTINE_EVENTS, 1, ["source:holiday", "pool:Valentine"]);
  if (holiday === "Easter") addEvents_(EASTER_EVENTS, 1, ["source:holiday", "pool:Easter"]);
  if (holiday === "MothersDay") addEvents_(MOTHERS_DAY_EVENTS, 1, ["source:holiday", "pool:MothersDay"]);
  if (holiday === "FathersDay") addEvents_(FATHERS_DAY_EVENTS, 1, ["source:holiday", "pool:FathersDay"]);
  if (holiday === "Halloween") addEvents_(HALLOWEEN_EVENTS, 2, ["source:holiday", "pool:Halloween"]);
  // engine.387: the quiet holidays, at the file's convention — 2 for the oakland days, 1 for the minor ones
  if (QUIET_HOLIDAY_POOL.hasOwnProperty(holiday)) {
    addEvents_(QUIET_HOLIDAY_EVENTS[holiday], QUIET_HOLIDAY_POOL[holiday].weight, QUIET_HOLIDAY_POOL[holiday].tags);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // FIRST FRIDAY
  // ───────────────────────────────────────────────────────────────────────────
  if (isFirstFriday) addEvents_(FIRST_FRIDAY_EVENTS, 3, ["source:firstFriday", "pool:FirstFriday"]);

  // ───────────────────────────────────────────────────────────────────────────
  // CREATION DAY
  // ───────────────────────────────────────────────────────────────────────────
  if (isCreationDay) addEvents_(CREATION_DAY_EVENTS, 2, ["source:creationDay", "pool:CreationDay"]);

  // ───────────────────────────────────────────────────────────────────────────
  // SPORTS SEASON
  // ───────────────────────────────────────────────────────────────────────────
  if (sportsSeason === "championship") {
    addEvents_(CHAMPIONSHIP_EVENTS, 2, ["source:sports", "pool:Championship"]);
    addEvents_(SPORTS_BASE, 1, ["source:sports", "pool:SportsBase"]);
  } else if (sportsSeason === "playoffs" || sportsSeason === "post-season") {
    addEvents_(PLAYOFF_EVENTS, 1, ["source:sports", "pool:Playoffs"]);
    addEvents_(SPORTS_BASE, 1, ["source:sports", "pool:SportsBase"]);
  } else if (sportsSeason === "late-season") {
    addEvents_(SPORTS_BASE, 1, ["source:sports", "pool:SportsBase"]);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // CULTURAL ACTIVITY / ENGAGEMENT
  // ───────────────────────────────────────────────────────────────────────────
  if (culturalActivity >= 1.4) addEvents_(HIGH_CULTURAL_EVENTS, 1, ["source:culture"]);
  if (communityEngagement >= 1.4) addEvents_(HIGH_ENGAGEMENT_EVENTS, 1, ["source:community"]);

  // ───────────────────────────────────────────────────────────────────────────
  // SEASON (if no holiday override; engine.387: a holiday with its own events)
  // ───────────────────────────────────────────────────────────────────────────
  if (!holidayOwnEvents) {
    if (season === "Spring") addEvents_(SPRING, 1, ["source:season", "season:Spring"]);
    if (season === "Summer") addEvents_(SUMMER, 1, ["source:season", "season:Summer"]);
    if (season === "Fall") addEvents_(FALL, 1, ["source:season", "season:Fall"]);
    if (season === "Winter") addEvents_(WINTER, 1, ["source:season", "season:Winter"]);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // WEATHER
  // ───────────────────────────────────────────────────────────────────────────
  if (weather.type === "fog") {
    addEvents_(FOG_EVENTS, 1, ["source:weather", "weather:fog"]);
  } else if (weather.impact >= 1.3 || weather.type === "rain") {
    addEvents_(RAIN_EVENTS, 1, ["source:weather", "weather:rain"]);
  } else if (!holidayOwnEvents) {
    addEvents_(CLEAR_EVENTS, 1, ["source:weather", "weather:clear"]);
  }

  if (weatherMood.primaryMood === "cozy") addEvents_(COZY_EVENTS, 1, ["source:weatherMood", "mood:cozy"]);
  if (weatherMood.perfectWeather && !holidayOwnEvents) addEvents_(PERFECT_WEATHER, 1, ["source:weatherMood", "mood:perfect"]);

  // ───────────────────────────────────────────────────────────────────────────
  // CHAOS / SENTIMENT / ECONOMY / NIGHTLIFE / PUBLIC SPACE
  // ───────────────────────────────────────────────────────────────────────────
  if (chaos.length >= 3) addEvents_(CHAOS_EVENTS, 1, ["source:chaos"]);
  if (sentiment >= 0.3) addEvents_(HIGH_SENTIMENT, 1, ["source:sentiment", "sentiment:high"]);
  if (sentiment <= -0.3) addEvents_(LOW_SENTIMENT, 1, ["source:sentiment", "sentiment:low"]);
  if (econMood >= 65) addEvents_(ECON_BOOM, 1, ["source:economy", "econ:boom"]);
  if (econMood <= 35) addEvents_(ECON_BUST, 1, ["source:economy", "econ:bust"]);
  if (nightlife >= 1.2) addEvents_(NIGHTLIFE_EVENTS, 1, ["source:nightlife"]);

  if (publicSpace >= 1.3) {
    addEvents_(fillHoods_(["{hood} Open Plaza Community Flow Event"], rankHoods_(nd, 'publicSpaces', 1)), 1, ["source:publicSpace"]);   // engine.240: was a Lake Merritt literal
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // engine.67 step 7 (S325, Mike ruling: BOTH lanes) — HERITAGE REACHES THE
  // CITY CALENDAR. Lane A: established family lines become tier-weighted
  // hosting candidates in the normal weighted pool — dice decide, never
  // forced. Lane B: a line founded LAST cycle throws its founding celebration
  // (weight 6 — usually surfaces, still dice — the city usually shows up, physics not
  // quota). Read timing: this runs at Phase7-CityEvents, AFTER Phase 5 wrote
  // Heritage_Ledger — same-cycle state; the ===1 delta means the celebration
  // lands the cycle AFTER the founding (media covers the founding first).
  // Hood = founder's current neighborhood via shared ctx.ledger.
  // Missing tab / no lines => zero pool entries, zero rng consumed.
  // ═══════════════════════════════════════════════════════════════════════════
  var herSheet = ctx.ss ? ctx.ss.getSheetByName('Heritage_Ledger') : null;
  if (herSheet && herSheet.getLastRow() > 1) {
    var herVals = herSheet.getDataRange().getValues();
    var herHdr = herVals[0];
    var herFam = herHdr.indexOf('FamilyName'), herTier = herHdr.indexOf('HeritageTier'),
        herFC = herHdr.indexOf('FoundedCycle'), herFP = herHdr.indexOf('FounderPopId');
    var herCycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;
    var herHoodByPop = Object.create(null);
    if (ctx.ledger && ctx.ledger.rows && ctx.ledger.headers) {
      var herLPop = ctx.ledger.headers.indexOf('POPID');
      var herLNb = ctx.ledger.headers.indexOf('Neighborhood');
      if (herLPop >= 0 && herLNb >= 0) {
        for (var herRi = 0; herRi < ctx.ledger.rows.length; herRi++) {
          var herP = ctx.ledger.rows[herRi][herLPop];
          if (herP) herHoodByPop[String(herP).trim().toUpperCase()] = ctx.ledger.rows[herRi][herLNb] || "";
        }
      }
    }
    var HER_HOST_WEIGHT = { "Founding": 0.35, "Established": 0.7, "Prominent": 1.0, "Dynasty": 1.4 };
    if (herFam >= 0 && herTier >= 0) {
      for (var herR = 1; herR < herVals.length; herR++) {
        var herName = String(herVals[herR][herFam] || "").trim();
        var herT = String(herVals[herR][herTier] || "").trim();
        if (!herName || !herT) continue;
        var herHood = herFP >= 0 ? (herHoodByPop[String(herVals[herR][herFP] || "").trim().toUpperCase()] || "") : "";
        // Lane B — the founding celebration, the cycle after the founding
        var herFounded = herFC >= 0 ? (Number(herVals[herR][herFC]) || 0) : 0;
        if (herFounded > 0 && (herCycle - herFounded) === 1) {
          addEvents_([{ name: "The " + herName + " Line Founding Celebration", neighborhood: herHood }],
            6.0, ["heritage", "heritage:founding"]);
        }
        // Lane A — the name carries: tier-weighted hosting candidate
        addEvents_([{ name: "The " + herName + " Family Block Party", neighborhood: herHood }],
          HER_HOST_WEIGHT[herT] || 0.35, ["heritage", "heritage:hosting"]);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FINAL POOL ARRAY
  // ═══════════════════════════════════════════════════════════════════════════
  var poolKeys = Object.keys(poolByName);
  var pool = [];
  for (var pi = 0; pi < poolKeys.length; pi++) {
    pool.push(poolByName[poolKeys[pi]]);
  }

  // Fallback
  if (pool.length === 0) {
    S.cityEvents = [];
    S.cityEventDetails = [];
    S.cityEventsCalendarContext = {
      holiday: holiday,
      holidayPriority: holidayPriority,
      isFirstFriday: isFirstFriday,
      isCreationDay: isCreationDay,
      sportsSeason: sportsSeason
    };
    ctx.summary = S;
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENT COUNT (deterministic)
  // ═══════════════════════════════════════════════════════════════════════════
  // engine.38 A4 — supply: 3-4 city events/cycle base (a cycle is a week; was
  // 1-2, which starved the T8 fan-out). Calendar pushes the ceiling via Math.max
  // so a festival/championship never lowers the base.
  var count = 3 + (rng() < 0.4 ? 1 : 0);

  // Calendar increases event count
  if (holidayPriority === "major" || holidayPriority === "oakland") count = Math.max(count, 4);
  if (isFirstFriday) count = Math.max(count, 4);
  if (sportsSeason === "championship") count = Math.max(count, 5);

  // ═══════════════════════════════════════════════════════════════════════════
  // WEIGHTED SAMPLE WITHOUT REPLACEMENT (v2.4)
  // Mathematically correct weighted random selection
  // ═══════════════════════════════════════════════════════════════════════════
  function weightedSampleWithoutReplacement_(items, k) {
    var chosen = [];
    var work = [];
    for (var wi = 0; wi < items.length; wi++) {
      var e = items[wi];
      work.push({
        name: e.name,
        neighborhood: e.neighborhood,
        tags: Array.isArray(e.tags) ? e.tags.slice() : [],
        weight: (typeof e.weight === "number" && e.weight > 0) ? e.weight : 1
      });
    }

    k = Math.max(0, Math.min(k, work.length));

    for (var i = 0; i < k; i++) {
      var total = 0;
      for (var ti = 0; ti < work.length; ti++) {
        total += work[ti].weight;
      }

      var r = rng() * total;
      var idx = 0;
      for (; idx < work.length; idx++) {
        var w = work[idx].weight;
        if (r < w) break;
        r -= w;
      }
      // Guard against floating-point edge case where r doesn't drop below 0
      var picked = work.splice(Math.min(idx, work.length - 1), 1)[0];
      chosen.push(picked);
    }
    return chosen;
  }

  // engine.387: a quiet holiday on a First Friday (OpenCourtWeek 6, SummerSolstice 26, FallEquinox 38) adds both pools,
  // and First Friday's weight-3 list could fill the three events the snapshot carries; the first event is drawn from
  // the holiday's own list (one weighted draw), the rest from the full pool. Any other night draws as before.
  var selected;
  if (isFirstFriday && QUIET_HOLIDAY_POOL.hasOwnProperty(holiday) && holidayOwnEvents) {
    var ownTag = QUIET_HOLIDAY_POOL[holiday].tags[1];
    var ownPool = [];
    for (var opi = 0; opi < pool.length; opi++) if (pool[opi].tags.indexOf(ownTag) >= 0) ownPool.push(pool[opi]);
    selected = weightedSampleWithoutReplacement_(ownPool, 1);
    var restPool = [];
    for (var rpi = 0; rpi < pool.length; rpi++) if (!selected.length || pool[rpi].name !== selected[0].name) restPool.push(pool[rpi]);
    selected = selected.concat(weightedSampleWithoutReplacement_(restPool, count - selected.length));
  } else {
    selected = weightedSampleWithoutReplacement_(pool, count);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // OUTPUT (compatible + richer details)
  // ═══════════════════════════════════════════════════════════════════════════
  S.cityEvents = [];
  for (var si = 0; si < selected.length; si++) {
    S.cityEvents.push(selected[si].name);
  }

  S.cityEventDetails = [];
  for (var di = 0; di < selected.length; di++) {
    var ev = selected[di];
    S.cityEventDetails.push({
      name: ev.name,
      neighborhood: ev.neighborhood,
      tags: ev.tags || calendarTags,
      weight: ev.weight
    });
  }

  S.cityEventsCalendarContext = {
    holiday: holiday,
    holidayPriority: holidayPriority,
    isFirstFriday: isFirstFriday,
    isCreationDay: isCreationDay,
    sportsSeason: sportsSeason,
    eventCount: selected.length
  };

  // S329 R1: each selected city event ripples neighborhood-scoped so the
  // contract path (buildContractSeeds) can carry it to the seed deck — before
  // this, evening events existed only in Riley_Digest columns and the deck-dead
  // S.storySeeds wire (retired saveV3Seeds v4.0), so night markets / festivals
  // never reached a desk. Bounded by the existing selection cap.
  if (typeof recordRipple_ === 'function') {
    for (var ri = 0; ri < selected.length; ri++) {
      var rev = selected[ri];
      if (!rev || !rev.name) continue;
      recordRipple_(ctx, {
        causeType: 'city-event',
        causeId: rev.name,
        causeDetail: rev.name + (rev.neighborhood ? ' (' + rev.neighborhood + ')' : ''),
        effectType: 'city-event',
        targetScope: 'neighborhood',
        targetIds: [],
        neighborhood: rev.neighborhood || 'Citywide',
        magnitude: 0.02,
        duration: 1,
        sourceEngine: 'buildCityEvents'
      });
    }
  }

  ctx.summary = S;
}


/**
 * ============================================================================
 * CITY EVENTS REFERENCE
 * ============================================================================
 *
 * v2.4 CHANGES:
 * - Weight accumulation: Same event from multiple sources gets combined weight
 *   (no array duplication)
 * - Deterministic RNG: Pass ctx.rng function or ctx.config.rngSeed for
 *   reproducible results
 * - Event tags: Each event in cityEventDetails now has tags[] showing
 *   which pools contributed to its selection
 * - Removed pickRandomSet_ fallback to ensure weighted sampling is always used
 *
 * NEIGHBORHOODS (12):
 * - Temescal, Downtown, Fruitvale, Lake Merritt
 * - West Oakland, Laurel, Rockridge, Jack London
 * - Uptown, KONO, Chinatown, Piedmont Ave
 *
 * HOLIDAY EVENT POOLS:
 *
 * | Holiday | Events | Weight | Key Neighborhoods |
 * |---------|--------|--------|-------------------|
 * | Thanksgiving | 4 | 2 | Downtown, Lake Merritt, Fruitvale |
 * | Holiday | 5 | 2 | Downtown, Lake Merritt, Rockridge |
 * | NewYearsEve | 4 | 2 | Downtown, Jack London, Lake Merritt |
 * | Halloween | 5 | 2 | Lake Merritt, Temescal, Jack London |
 *
 * FIRST FRIDAY (6 events, weight 3):
 * - Uptown, KONO, Temescal, Jack London, Downtown, Lake Merritt
 *
 * CREATION DAY (5 events, weight 2):
 * - Downtown, Lake Merritt, West Oakland, Fruitvale, Jack London
 *
 * SPORTS SEASON:
 * - Championship: 4 events (weight 2) + 3 base (weight 1)
 * - Playoffs: 3 events (weight 1) + 3 base (weight 1)
 * - Late-season: 3 base events (weight 1)
 *
 * EVENT COUNT:
 * - Base: 1-2 (30% chance of 2)
 * - Major/Oakland holiday: 2+
 * - First Friday: 2+
 * - Championship: 3
 *
 * OUTPUT:
 * - cityEvents: Array<string> (names only, for backwards compatibility)
 * - cityEventDetails: Array<{name, neighborhood, tags, weight}>
 * - cityEventsCalendarContext: {holiday, holidayPriority, isFirstFriday,
 *     isCreationDay, sportsSeason, eventCount}
 *
 * DETERMINISTIC USAGE:
 *   // Option 1: Inject RNG function
 *   ctx.rng = mySeededRng;
 *
 *   // Option 2: Provide seed (XORed with cycleId for variation)
 *   ctx.config = { rngSeed: 12345 };
 *
 * ============================================================================
 */
