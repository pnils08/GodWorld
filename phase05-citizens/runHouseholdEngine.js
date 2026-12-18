/**
 * ============================================================================
 * Household Engine v2.3
 * ============================================================================
 *
 * Soft, world-aware household context events for Tier-3/4 ENGINE citizens.
 * Does NOT create family members, relationships, or structural ties.
 * ONLY logs harmless household-life flavor notes.
 *
 * v2.2 Enhancements:
 * - Expanded to 12 neighborhoods
 * - Holiday-specific household notes (30+ holidays)
 * - First Friday household effects
 * - Creation Day reflection
 * - Cultural activity and community engagement modifiers
 * - Aligned with GodWorld Calendar v1.0
 *
 * Integrates:
 * - Season
 * - Weather & Weather Mood
 * - City Dynamics (sentiment, culturalActivity, communityEngagement)
 * - Economic Mood
 * - Chaos
 * - Holidays (30+)
 * - Sports Season
 * - Oakland Neighborhoods (12)
 * 
 * ============================================================================
 */

// ═══════════════════════════════════════════════════════════════════════════
// engine.148 P3 — household texture pools (was a 12-key literal, ten hoods silent)
// Every hood gets the pool for its Neighborhood_Map.EmployerCharacter label
// (a label with no pool throws); the twelve original hoods keep their bespoke
// lines on top. Resolved by hoodTexturePool_ (canonNeighborhoodLoader.js).
// ═══════════════════════════════════════════════════════════════════════════
var HOUSEHOLD_TEXTURE_BY_CHARACTER_ = {
  'institutional': ["heard the civic district go quiet from inside", "noticed the official buildings lit up at night", "watched the last office workers head home"],
  'clinic': ["heard an ambulance pass in the night", "noticed a neighbor coming home from a clinic shift", "felt the tired, caring pace of the block from inside"],
  'schools-retail': ["heard school-age kids on the sidewalk", "noticed the main street quiet after closing", "watched neighbors carry groceries home"],
  'campus': ["heard the campus lunch crowd drifting past", "noticed construction dust on the windowsill", "watched the block change from the window"],
  'transit-retail': ["heard the trains from the window", "noticed the station crowd from the front step", "watched the commuter rush from inside"],
  'nightlife': ["heard the bars from the window late", "noticed the night crowd on the corner", "felt the block's evening energy from inside"],
  'professional': ["heard the avenue traffic fade in the evening", "noticed the tidy calm of the block from the window", "watched neighbors walk home from work"],
  'residential': ["heard neighborhood kids playing outside", "noticed porch lights coming on down the street", "enjoyed the quiet of the block from inside"],
  'retail': ["heard shop shutters roll down for the night", "noticed the storefronts lit from the window", "watched shoppers heading home with bags"],
  'medical': ["heard the hospital shift change from the window", "noticed a neighbor in scrubs heading out", "felt the steady pace of the block from inside"],
  'family-retail': ["smelled cooking from a neighbor's kitchen", "heard families gathering next door", "noticed the market street winding down from inside"],
  'mixed': ["heard the corner store bell from the window", "noticed apartments lighting up across the street", "felt the block's patchwork rhythm from inside"],
  'village-retail': ["heard the village street go quiet for the night", "noticed the bakery closing from the window", "waved to a neighbor from the porch"],
  'service-labor': ["heard neighbors leaving for early shifts", "noticed the block's working rhythm from inside", "felt the tiredness of a hard-working street"],
  'arts': ["heard music from a studio down the block", "noticed a new mural from the window", "felt the creative energy of the corridor from inside"],
  'stadium': ["heard the crowd roar from the arena", "noticed game-day traffic from the window", "felt the district's pregame buzz from inside"],
  'construction': ["heard construction start at dawn", "noticed a new building frame from the window", "felt the boom-time churn of the block from inside"]
};

var HOUSEHOLD_TEXTURE_BESPOKE_ = {
  'Temescal': [
    "heard neighborhood kids playing outside",
    "smelled cooking from a nearby home",
    "noticed the creative neighborhood energy from inside"
  ],
  'Downtown': [
    "heard city sounds drifting up from the street",
    "noticed the urban energy even from inside",
    "watched Downtown activity from the window"
  ],
  'Fruitvale': [
    "heard music from a neighbor's gathering",
    "smelled food from a nearby kitchen",
    "felt the neighborhood's cultural warmth"
  ],
  'Lake Merritt': [
    "watched joggers pass by from the window",
    "heard geese from the lake",
    "enjoyed the lakeside neighborhood tranquility"
  ],
  'West Oakland': [
    "heard trains in the distance",
    "noticed the neighborhood's industrial rhythm",
    "observed development activity from the window"
  ],
  'Laurel': [
    "enjoyed the quiet residential evening",
    "waved to a neighbor through the window",
    "appreciated the peaceful block"
  ],
  'Rockridge': [
    "appreciated the tree-lined street view",
    "heard BART rumble in the distance",
    "noticed the upscale neighborhood calm"
  ],
  'Jack London': [
    "heard waterfront activity from the window",
    "noticed the arts district energy nearby",
    "smelled the estuary air"
  ],
  'Uptown': [
    "heard gallery foot traffic from the window",
    "noticed the urban arts neighborhood vibe",
    "felt the creative energy from inside"
  ],
  'KONO': [
    "noticed the neighborhood's artistic character from home",
    "heard creative activity on the street",
    "appreciated the DIY neighborhood spirit"
  ],
  'Chinatown': [
    "heard the morning market bustle outside",
    "smelled cooking from nearby restaurants",
    "felt the neighborhood's bustling energy"
  ],
  'Piedmont Ave': [
    "enjoyed the leafy street view from inside",
    "noticed the boutique neighborhood's quiet charm",
    "appreciated the residential tranquility"
  ]
};

// engine.350 Task 7 (builder 2026-11-16: a line moves a dial by what it says, down as often as up; 2026-11-18
// "we fixing all this"). Every line this engine wrote under Household (and its First Friday, Creation Day and
// holiday suffixes) was family +5, the size of a birth in the house: "heard an ambulance pass in the night",
// "felt slight tension among household members", "discussed household budget concerns" all raised family by
// five. Each line is listed here under the dial it moves and which way, read off the sentence, and written one
// step: Household-<Dial>-<Up|Down>-S. A line listed plain is a look out of the window with nothing felt or done
// in it; it is drawn, counted (S.engine299.noDialBySource) and not written, so every other line keeps the odds
// it had. The ailment, recovery and game-night lines have kinds of their own and are untouched.
// The rule between signed and plain (agy 2026-11-18): a line that only sees, hears or smells the block is plain;
// one that says what was felt, enjoyed or done is signed by that — "felt the steady pace of the block" composure
// up, "felt the tiredness of a hard-working street" composure down, "heard the trains from the window" plain.
var HOUSEHOLD_SIGN_LINES_ = {
  "family:up": [
    "shared quiet time at home with household members", "reminisced about past times with household members",
    "discussed light city news with household members", "gathered with household for countdown", "prepared Easter gathering at home",
    "enjoyed holiday brunch with household", "carved pumpkins with household members", "prepared Thanksgiving meal at home",
    "hosted family for Thanksgiving dinner", "shared gratitude with household members", "exchanged gifts with household members",
    "enjoyed holiday meal with family", "shared a special dinner at home", "exchanged Valentine's greetings with household",
    "prepared breakfast in bed for mom", "celebrated mother's day at home", "celebrated dad with a home-cooked meal",
    "spent quality time with father at home", "reflected on household history and roots", "shared stories of how the household began",
    "watched part of a game together at home", "cooked dinner with their spouse and talked through the week",
    "settled into a quiet evening on the couch with their partner", "split the weekend errands with their spouse",
    "planned the month's budget together with their partner", "helped the kids with homework at the kitchen table",
    "wrangled the kids through the bedtime routine", "watched a movie with the kids piled on the couch", "packed school lunches for the morning rush",
    "the family kept vigil at the hospital"
  ],
  "family:down": [
    "felt some household tension from the weather", "felt slight tension among household members"
  ],
  "composure:up": [
    "spent a calm evening in their living space", "relaxed inside the home during off-hours", "enjoyed a cozy evening at home",
    "had a quiet, reflective evening indoors", "opened all the windows to enjoy the perfect weather",
    "kept doors/windows open to enjoy evening warmth", "relaxed at home after First Friday festivities",
    "felt secure about the household's financial situation", "enjoyed the quiet of the block from inside",
    "felt the steady pace of the block from inside", "enjoyed the lakeside neighborhood tranquility", "enjoyed the quiet residential evening",
    "appreciated the peaceful block", "appreciated the tree-lined street view", "enjoyed the leafy street view from inside",
    "appreciated the residential tranquility", "felt positive atmosphere inside the home"
  ],
  "composure:down": [
    "discussed household budget concerns", "looked for ways to cut household costs", "the household juggled shifts to cover the hospital stay",
    "the family traded hospital visits between work and school runs", "heard an ambulance pass in the night",
    "noticed construction dust on the windowsill", "felt the tiredness of a hard-working street", "heard construction start at dawn",
    "felt the boom-time churn of the block from inside"
  ],
  "warmth:up": [
    "prepared candy for trick-or-treaters", "felt a sense of home and belonging today", "felt connected to the block from inside the home",
    "neighbors dropped off meals while the household held things together", "felt the tired, caring pace of the block from inside",
    "felt the neighborhood's cultural warmth", "appreciated the home's foundational meaning"
  ],
  "sociability:up": [
    "invited friends over before the art walk", "chatted with neighbors from the porch", "waved to a neighbor from the porch",
    "waved to a neighbor through the window"
  ],
  "openness:up": [
    "discussed local cultural events at home", "played music that matched the city's creative mood",
    "felt the creative energy of the corridor from inside", "noticed the creative neighborhood energy from inside",
    "felt the creative energy from inside", "appreciated the DIY neighborhood spirit"
  ],
  "drive:up": [
    "managed small chores and daily responsibilities", "organized part of the home during seasonal transition",
    "discussed new year resolutions at home", "tidied up after New Year's festivities"
  ],
  "outabout:up": [
    "got ready at home before heading to First Friday"
  ],
  "outabout:down": [
    "spent extra time indoors due to cold weather", "stayed inside and listened to the rain"
  ],
  "fandom:up": [
    "tuned into postseason coverage as a household", "debated playoff chances with household members", "gathered to watch the championship at home",
    "felt the household buzz with championship excitement", "felt the district's pregame buzz from inside"
  ],
  "plain": [
    "handled routine household matters", "prepared home for cooler fall conditions", "kept indoor lights on during heavy fog",
    "used fans or open windows to cool the home", "adjusted the thermostat for the cold snap", "secured items near windows during windy conditions",
    "decorated the home for Halloween", "decorated the home for the holidays", "heard the civic district go quiet from inside",
    "noticed the official buildings lit up at night", "watched the last office workers head home",
    "noticed a neighbor coming home from a clinic shift", "heard school-age kids on the sidewalk", "noticed the main street quiet after closing",
    "watched neighbors carry groceries home", "heard the campus lunch crowd drifting past", "watched the block change from the window",
    "heard the trains from the window", "noticed the station crowd from the front step", "watched the commuter rush from inside",
    "heard the bars from the window late", "noticed the night crowd on the corner", "felt the block's evening energy from inside",
    "watched neighbors walk home from work", "heard neighborhood kids playing outside", "noticed porch lights coming on down the street",
    "heard shop shutters roll down for the night", "noticed the storefronts lit from the window", "watched shoppers heading home with bags",
    "heard the hospital shift change from the window", "noticed a neighbor in scrubs heading out", "heard families gathering next door",
    "noticed the market street winding down from inside", "heard the corner store bell from the window",
    "noticed apartments lighting up across the street", "felt the block's patchwork rhythm from inside", "noticed the bakery closing from the window",
    "heard neighbors leaving for early shifts", "noticed the block's working rhythm from inside", "noticed game-day traffic from the window",
    "noticed a new building frame from the window", "heard city sounds drifting up from the street", "noticed the urban energy even from inside",
    "watched Downtown activity from the window", "heard music from a neighbor's gathering", "watched joggers pass by from the window",
    "heard geese from the lake", "heard trains in the distance", "noticed the neighborhood's industrial rhythm",
    "observed development activity from the window", "heard BART rumble in the distance", "noticed the upscale neighborhood calm",
    "heard waterfront activity from the window", "noticed the arts district energy nearby", "smelled the estuary air",
    "heard gallery foot traffic from the window", "noticed the urban arts neighborhood vibe",
    "noticed the neighborhood's artistic character from home", "heard creative activity on the street", "heard the morning market bustle outside",
    "smelled cooking from nearby restaurants", "felt the neighborhood's bustling energy", "noticed the boutique neighborhood's quiet charm",
    "prepared the home for New Year's celebration", "prepared the home for seasonal gatherings", "watched the snow fall from the window",
    "heard the avenue traffic fade in the evening", "heard the village street go quiet for the night",
    "noticed the tidy calm of the block from the window", "felt slight shift in home mood due to recent events",
    "smelled cooking from a neighbor's kitchen", "smelled cooking from a nearby home", "smelled food from a nearby kitchen",
    "heard music from a studio down the block", "noticed a new mural from the window", "heard the crowd roar from the arena"
  ]
};
var HOUSEHOLD_SIGN_BY_TEXT_ = (function() {
  var out = {};
  for (var sign in HOUSEHOLD_SIGN_LINES_) {
    if (!HOUSEHOLD_SIGN_LINES_.hasOwnProperty(sign)) continue;
    for (var i = 0; i < HOUSEHOLD_SIGN_LINES_[sign].length; i++) out[HOUSEHOLD_SIGN_LINES_[sign][i]] = sign === "plain" ? null : sign;
  }
  return out;
})();
// The tag a home line is written under: Household-<Dial>-<Up|Down>-S, or '' (not written).
// why: 'plain' (listed, no sign) | 'unlisted' (no entry) — the counter key.
function householdLineTag_(text) {
  if (!HOUSEHOLD_SIGN_BY_TEXT_.hasOwnProperty(text)) return { tag: '', why: 'unlisted' };
  var m = /^([a-z]+):(up|down)$/.exec(HOUSEHOLD_SIGN_BY_TEXT_[text] || '');
  if (!m) return { tag: '', why: 'plain' };
  return { tag: 'Household-' + m[1].charAt(0).toUpperCase() + m[1].slice(1) + '-' + (m[2] === 'up' ? 'Up' : 'Down') + '-S', why: '' };
}

function runHouseholdEngine_(ctx) {

  // Phase 42 §5.6: read/mutate via shared ctx.ledger; commit handled in Phase 10.
  // LifeHistory_Log handle removed S184 B0 — appends route through queueAppendIntent_.
  if (!ctx.ledger) {
    throw new Error('runHouseholdEngine_: ctx.ledger not initialized');
  }
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;

  var idx = function(n) { return header.indexOf(n); };

  var iPopID = idx('POPID');
  var iFirst = idx('First');
  var iLast = idx('Last');
  var iTier = idx('Tier');
  var iClock = idx('ClockMode');
  var iUNI = idx('UNI (y/n)');
  var iMED = idx('MED (y/n)');
  var iCIV = idx('CIV (y/n)');
  var iLife = idx('LifeHistory');
  var iLastUpd = idx('LastUpdated');
  var iNeighborhood = idx('Neighborhood');
  var iDialState = idx('DialState'); // engine.32 T5 — Family dial -> home-event frequency
  var iMarital = idx('MaritalStatus');     // engine.32 T4 — circumstance-gated family pools
  var iNumChildren = idx('NumChildren');   // engine.32 T4
  var iStatus = idx('Status');             // engine.52 C2 — hospital-strain circumstance pool
  // engine.409 (ruled 2026-12-14: work lines only for workers): 'the household juggled shifts …' and '… between work and
  // school runs' need someone in the household who works (worksAtAll_). One pass: household → any member at work; a
  // citizen with no household reads their own row.
  var iHH409 = idx('HouseholdId'), iEmp409 = idx('EmployerBizId'), iRole409 = idx('RoleType'), iBirth409 = idx('BirthYear'),
      iSince409 = idx('UnemployedSinceCycle');
  var simYear409 = (typeof simYearOf_ === 'function') ? simYearOf_(ctx, (ctx.summary && ctx.summary.cycleId) || (ctx.config && ctx.config.cycleCount) || 0) : 0;
  var works409 = function (rw) {
    if (typeof worksAtAll_ !== 'function') return true;
    var by = iBirth409 >= 0 ? Number(rw[iBirth409]) || 0 : 0;
    return worksAtAll_(iEmp409 >= 0 ? rw[iEmp409] : '', iRole409 >= 0 ? rw[iRole409] : '', iStatus >= 0 ? rw[iStatus] : '',
      (by > 0 && simYear409) ? simYear409 - by : null, iSince409 >= 0 ? rw[iSince409] : '');
  };
  var hhWorks409 = {};
  if (iHH409 >= 0) for (var w409 = 0; w409 < rows.length; w409++) {
    var hk409 = String(rows[w409][iHH409] || '').trim();
    var st409 = iStatus >= 0 ? String(rows[w409][iStatus] || '').trim().toLowerCase() : '';
    if (st409 === 'traded' || st409 === 'pending' || st409 === 'inactive') continue; // agy e409 #1: a member gone from the city does not work for the house
    if (hk409 && !hhWorks409[hk409] && works409(rows[w409])) hhWorks409[hk409] = true;
  }
  var WORK_SHIFT_LINE_409 = /juggled shifts|between work and/;
  // infrastructure.22: LifeHistory and LastUpdated are written unguarded below; a missing column made
  // row[-1] = ... a silent loss. Refused by name before any row moves.
  if (iLife < 0 || iLastUpd < 0) {
    throw new Error('runHouseholdEngine_: Simulation_Ledger missing ' + [iLife < 0 ? 'LifeHistory' : '', iLastUpd < 0 ? 'LastUpdated' : ''].filter(String).join(', '));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var S = ctx.summary;
  var season = S.season;
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;
  var weather = S.weather || { type: "clear", impact: 1 };
  var weatherMood = S.weatherMood || {};
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || {
    sentiment: 0, publicSpaces: 1, culturalActivity: 1, communityEngagement: 1
  };
  var sports = S.sportsSeason;
  var econMood = S.economicMood || 50;
  var cycle = S.absoluteCycle || S.cycleId || ctx.config.cycleCount || 0;

  var hRng = safeRand_(ctx);
  var count = 0;
  var LIMIT = 6;

  // Track for summary
  var householdEvents = [];

  // ═══════════════════════════════════════════════════════════════════════════
  // BASE HOUSEHOLD POOL
  // ═══════════════════════════════════════════════════════════════════════════
  var baseHousehold = [
    "shared quiet time at home with household members",
    "handled routine household matters",
    "spent a calm evening in their living space",
    "managed small chores and daily responsibilities",
    "relaxed inside the home during off-hours"
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // SEASONAL HOUSEHOLD BEHAVIOR
  // ═══════════════════════════════════════════════════════════════════════════
  var seasonal = [];
  if (season === "Winter") seasonal.push("spent extra time indoors due to cold weather");
  if (season === "Spring") seasonal.push("organized part of the home during seasonal transition");
  if (season === "Summer") seasonal.push("kept doors/windows open to enjoy evening warmth");
  if (season === "Fall") seasonal.push("prepared home for cooler fall conditions");

  // ═══════════════════════════════════════════════════════════════════════════
  // WEATHER EFFECTS
  // ═══════════════════════════════════════════════════════════════════════════
  var weatherPool = [];
  if (weather.type === "rain") weatherPool.push("stayed inside and listened to the rain");
  if (weather.type === "fog") weatherPool.push("kept indoor lights on during heavy fog");
  if (weather.type === "hot") weatherPool.push("used fans or open windows to cool the home");
  if (weather.type === "cold") weatherPool.push("adjusted the thermostat for the cold snap");
  if (weather.type === "wind") weatherPool.push("secured items near windows during windy conditions");
  if (weather.type === "snow") weatherPool.push("watched the snow fall from the window");

  // ═══════════════════════════════════════════════════════════════════════════
  // WEATHER MOOD EFFECTS
  // ═══════════════════════════════════════════════════════════════════════════
  var moodPool = [];
  if (weatherMood.primaryMood === 'cozy') moodPool.push("enjoyed a cozy evening at home");
  if (weatherMood.primaryMood === 'introspective') moodPool.push("had a quiet, reflective evening indoors");
  if (weatherMood.primaryMood === 'irritable') moodPool.push("felt some household tension from the weather");
  if (weatherMood.perfectWeather) moodPool.push("opened all the windows to enjoy the perfect weather");
  if (weatherMood.nostalgiaFactor > 0.3) moodPool.push("reminisced about past times with household members");

  // ═══════════════════════════════════════════════════════════════════════════
  // CHAOS RIPPLE EFFECTS
  // ═══════════════════════════════════════════════════════════════════════════
  var chaosPool = chaos.length > 0 ? [
    "discussed light city news with household members",
    "felt slight shift in home mood due to recent events"
  ] : [];

  // ═══════════════════════════════════════════════════════════════════════════
  // HOLIDAY EFFECTS (v2.2 - 30+ holidays)
  // ═══════════════════════════════════════════════════════════════════════════
  var holidayPool = [];

  // Major holidays
  if (holiday === "NewYear") {
    holidayPool.push("tidied up after New Year's festivities");
    holidayPool.push("discussed new year resolutions at home");
  }
  if (holiday === "NewYearsEve") {
    holidayPool.push("prepared the home for New Year's celebration");
    holidayPool.push("gathered with household for countdown");
  }
  if (holiday === "Easter") {
    holidayPool.push("prepared Easter gathering at home");
    holidayPool.push("enjoyed holiday brunch with household");
  }
  if (holiday === "Halloween") {
    holidayPool.push("decorated the home for Halloween");
    holidayPool.push("prepared candy for trick-or-treaters");
    holidayPool.push("carved pumpkins with household members");
  }
  if (holiday === "Thanksgiving") {
    holidayPool.push("prepared Thanksgiving meal at home");
    holidayPool.push("hosted family for Thanksgiving dinner");
    holidayPool.push("shared gratitude with household members");
  }
  if (holiday === "Holiday") {  // Christmas
    holidayPool.push("prepared the home for seasonal gatherings");
    holidayPool.push("decorated the home for the holidays");
    holidayPool.push("exchanged gifts with household members");
    holidayPool.push("enjoyed holiday meal with family");
  }

  // Minor holidays
  if (holiday === "Valentine") {
    holidayPool.push("shared a special dinner at home");
    holidayPool.push("exchanged Valentine's greetings with household");
  }
  if (holiday === "MothersDay") {
    holidayPool.push("prepared breakfast in bed for mom");
    holidayPool.push("celebrated mother's day at home");
  }
  if (holiday === "FathersDay") {
    holidayPool.push("celebrated dad with a home-cooked meal");
    holidayPool.push("spent quality time with father at home");
  }

  // Oakland-specific

  // ═══════════════════════════════════════════════════════════════════════════
  // FIRST FRIDAY HOUSEHOLD EFFECTS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var firstFridayPool = isFirstFriday ? [
    "got ready at home before heading to First Friday",
    "invited friends over before the art walk",
    "relaxed at home after First Friday festivities"
  ] : [];

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATION DAY HOUSEHOLD EFFECTS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var creationDayPool = isCreationDay ? [
    "felt a sense of home and belonging today",
    "reflected on household history and roots",
    "appreciated the home's foundational meaning",
    "shared stories of how the household began"
  ] : [];

  // ═══════════════════════════════════════════════════════════════════════════
  // CULTURAL ACTIVITY EFFECTS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var culturalPool = [];
  if (dynamics.culturalActivity >= 1.4) {
    culturalPool.push("discussed local cultural events at home");
    culturalPool.push("played music that matched the city's creative mood");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // COMMUNITY ENGAGEMENT EFFECTS (v2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  var communityPool = [];
  if (dynamics.communityEngagement >= 1.3) {
    communityPool.push("chatted with neighbors from the porch");
    communityPool.push("felt connected to the block from inside the home");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CITY DYNAMICS
  // ═══════════════════════════════════════════════════════════════════════════
  var dynamicsPool = [];
  if (dynamics.sentiment >= 0.3) dynamicsPool.push("felt positive atmosphere inside the home");
  if (dynamics.sentiment <= -0.3) dynamicsPool.push("felt slight tension among household members");

  // ═══════════════════════════════════════════════════════════════════════════
  // ECONOMIC MOOD
  // ═══════════════════════════════════════════════════════════════════════════
  var econPool = [];
  if (econMood <= 35) {
    econPool.push("discussed household budget concerns");
    econPool.push("looked for ways to cut household costs");
  }
  if (econMood >= 65) {
    econPool.push("felt secure about the household's financial situation");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SPORTS SEASON
  // ═══════════════════════════════════════════════════════════════════════════
  var sportsPool = [];
  if (sports === "mid-season") sportsPool.push("watched part of a game together at home");
  if (sports === "post-season" || sports === "playoffs") sportsPool.push("tuned into postseason coverage as a household");
  if (sports === "late-season") sportsPool.push("debated playoff chances with household members");
  if (sports === "championship") {
    sportsPool.push("gathered to watch the championship at home");
    sportsPool.push("felt the household buzz with championship excitement");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // OAKLAND NEIGHBORHOOD FLAVOR (12 neighborhoods - v2.2)
  // ═══════════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════════
  // CIRCUMSTANCE POOLS (engine.32 T4) — gated per-citizen on MaritalStatus /
  // NumChildren below, so a married parent finally draws a different home life
  // than a single 25-year-old (per-column outcome-space, EVENT_SYSTEM_MAP §4).
  // Tag stays Household -> Family category.
  // ═══════════════════════════════════════════════════════════════════════════
  var partneredPool = [
    "cooked dinner with their spouse and talked through the week",
    "settled into a quiet evening on the couch with their partner",
    "split the weekend errands with their spouse",
    "planned the month's budget together with their partner"
  ];

  var parentPool = [
    "helped the kids with homework at the kitchen table",
    "wrangled the kids through the bedtime routine",
    "watched a movie with the kids piled on the couch",
    "packed school lunches for the morning rush"
  ];

  // engine.52 C2 — hospital-strain pool: when the citizen is hospitalized or
  // critical, their home life IS the hospital. The pool replaces the normal
  // draw below (single draw = max 1 strain line per household per cycle).
  // Tag stays Household -> family dial; no new tags minted.
  var hospitalStrainPool = [
    "the family kept vigil at the hospital",
    "the household juggled shifts to cover the hospital stay",
    "neighbors dropped off meals while the household held things together",
    "the family traded hospital visits between work and school runs"
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // HEALTH TEXTURE (engine.32 T4) — first ambient Health-category output
  // outside the generational lifecycle. Reuses existing DIAL_MAP vocab:
  // ailments tag 'Health' (composure -2), wellness tags 'Recovering'
  // (composure +2) — no new tags minted, TAG_REGISTRY routing unchanged.
  // ═══════════════════════════════════════════════════════════════════════════
  var ailmentPool = [
    "fought off a head cold that lingered all week",
    "nursed a sore back after overdoing it around the house",
    "slept badly for a few nights running",
    "skipped plans to rest off a stubborn bug"
  ];

  var wellnessPool = [
    "finally shook the cold that had been hanging around",
    "got back into a morning walk routine",
    "cooked healthier meals all week and felt the difference",
    "caught up on sleep and woke up feeling like themselves again"
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // MERGE INTO FINAL POOL
  // ═══════════════════════════════════════════════════════════════════════════
  // engine.47 Hop 5 (builder 2026-09-27): households bend around tonight's
  // result, not just the season label. Fires only when the feed carries a game
  // this Cycle (the quiet case is load-bearing — no invented games); the bucket
  // is the players' own (gameNightBucket_, applyGameNightMoments.js). Adds lines
  // to the draw; it does not raise the draw chance.
  var gameNightPool = [];
  var gameNightTag = "Household-GameNight";
  var gameEntry = null;
  var feed = (typeof publicSportsFeedEntries_ === 'function' ? publicSportsFeedEntries_(S.sportsFeedEntries || []) : (S.sportsFeedEntries || []));   // engine.394: a question row never names game night
  // engine.331 (codex re-review F1): the first game row of a club that played this week (the city's
  // fan gate, generateCitizensEvents) — a blank, retired or unknown team is no club's night
  var gnTeam = '', gnWeek = null;
  for (var ge = 0; ge < feed.length; ge++) {
    if (String(feed[ge].eventType || '').toLowerCase().indexOf('game') < 0) continue;
    gnTeam = (typeof normalizeOaklandFeedTeam_ === 'function') ? normalizeOaklandFeedTeam_(feed[ge].teamsUsed) : '';
    gnWeek = (gnTeam && S.sportsWeek) ? S.sportsWeek[gnTeam] : null;
    if (gnWeek && gnWeek.g > 0) { gameEntry = feed[ge]; break; }
  }
  if (gameEntry && typeof gameNightBucket_ === 'function') {
    // engine.331: the week's hot/cold (the streak headline's decision) for the row's own team
    var gnBucket = gameNightBucket_(gameEntry, gnWeek ? (gnWeek.hotCold || '') : '');
    // both clubs draw these: sport-neutral words (engine.331, codex diff review F2)
    var GAME_NIGHT_HOUSEHOLD_ = {
      winStreak: ["left the game on through dinner, the streak still running", "let the kids stay up to watch the streak go on", "argued happily about the lineup at the kitchen table"],
      win: ["moved dinner to the couch for the broadcast", "cheered the final play from the living room", "kept the radio on the porch through the late stretch"],
      loss: ["turned the broadcast off early after the loss", "went quiet as a house after the final score", "skipped the postgame and went to bed early"],
      neutral: ["had the game on in the background through dinner"],
      // engine.331 (builder 2026-11-06): a cold week has its own night
      coldStreak: ["kept the game off at dinner to keep the peace", "let the kids pick the channel with the skid still going", "sighed at the score and changed the subject"]
    };
    gameNightPool = (GAME_NIGHT_HOUSEHOLD_[gnBucket] || GAME_NIGHT_HOUSEHOLD_.neutral).slice();
    // engine.335 (builder 2026-11-07): families watching at home move the fan dial too, one step by the night's
    // result, the same buckets the city's fan lines sign by (generateCitizensEvents); a neutral night stays family only
    if (gnBucket === 'win' || gnBucket === 'winStreak') gameNightTag = "Household-GameNight-Win";
    else if (gnBucket === 'loss' || gnBucket === 'coldStreak') gameNightTag = "Household-GameNight-Loss";
  }
  var gameNightTouched = [];

  var pool = [].concat(
    gameNightPool,
    baseHousehold,
    seasonal,
    weatherPool,
    moodPool,
    chaosPool,
    holidayPool,
    firstFridayPool,
    creationDayPool,
    culturalPool,
    communityPool,
    dynamicsPool,
    econPool,
    sportsPool,
    ailmentPool,
    wellnessPool
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // ITERATE CITIZENS
  // ═══════════════════════════════════════════════════════════════════════════
  for (var r = 0; r < rows.length; r++) {

    if (count >= LIMIT) break;

    var row = rows[r];

    var tier = Number(row[iTier] || 0);
    var mode = (row[iClock] || "").toString().trim();
    var isUNI = (row[iUNI] || "").toString().toLowerCase().startsWith("y");
    var isMED = (row[iMED] || "").toString().toLowerCase().startsWith("y");
    var isCIV = (row[iCIV] || "").toString().toLowerCase().startsWith("y");
    var neighborhood = iNeighborhood >= 0 ? (row[iNeighborhood] || '') : '';

    // Eligibility: Tier-3/4 background ENGINE citizens only
    if (mode !== "ENGINE") continue;
    if (tier !== 3 && tier !== 4) continue;
    if (isUNI || isMED || isCIV) continue;
    // engine.67 step 4 (S325): gone-status gate — the eligibility loop had no
    // Status exclusion at all (Status only selected the hospital pool below).
    // Hospitalized/critical stay: their hospital-strain pool IS the design.
    if (iStatus >= 0) {
      var hhGateStatus = (row[iStatus] || "").toString().trim().toLowerCase();
      if (hhGateStatus === "deceased" || hhGateStatus === "inactive" || hhGateStatus === "traded" || hhGateStatus === "pending" || hhGateStatus === "detained") continue;
      // engine.393 W3 ("Only their own lines"): at switch on the hospital-strain pool below gives way to the care pools
      if (typeof careGroupOf_ === 'function' && careGroupOf_(hhGateStatus, ctx.summary && ctx.summary.careRule) !== 'none') continue; // engine.393 W3: in care or custody, only their own lines this week
    }
    // engine.413 Leg 1: a child under 5 draws no household-engine line of their own (before the row's draw).
    if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, row, header)) continue;
    // engine.413 Leg 2: a citizen under 18 draws no household-engine line from this adult pool; their own week is the youth engine's.
    if (Number(ctx && ctx.config && ctx.config.youthTextureOnlyOn) === 1 && rowUnderAdultTextureAge_(ctx, row, header)) continue;

    // ═══════════════════════════════════════════════════════════════════════
    // PROBABILITY
    // ═══════════════════════════════════════════════════════════════════════
    var chance = 0.02;

    // Seasonal effects
    if (season === "Winter") chance += 0.01;
    if (season === "Fall") chance += 0.005;

    // Weather impact
    if (weather.impact >= 1.3) chance += 0.01;
    if (weatherMood.comfortIndex && weatherMood.comfortIndex < 0.35) chance += 0.01;

    // City sentiment
    if (dynamics.sentiment <= -0.3) chance += 0.008;
    if (dynamics.sentiment >= 0.3) chance += 0.005;

    // Economic stress increases home focus
    if (econMood <= 35) chance += 0.01;

    // Chaos → home mood ripple
    if (chaos.length > 0) chance += 0.01;

    // Holiday priority boost (v2.2)
    if (holidayPriority === "major") chance += 0.015;
    else if (holidayPriority === "cultural") chance += 0.012;
    else if (holidayPriority === "minor") chance += 0.005;

    // Home-centered holidays boost (v2.2)
    if (holiday === "Thanksgiving" || holiday === "Holiday" || 
        holiday === "Easter" || holiday === "Halloween") {
      chance += 0.02;
    }

    // First Friday boost (v2.2)
    if (isFirstFriday) chance += 0.005;

    // Creation Day boost (v2.2)
    if (isCreationDay) chance += 0.008;

    // Community engagement boost (v2.2)
    if (dynamics.communityEngagement >= 1.3) chance += 0.005;

    // engine.32 T5 — Family dial scales home/family-event frequency (0.5..1.5).
    // null bands (no DialState) -> base rates unchanged.
    var dialBands = getCitizenDialBands_(ctx, (row[iPopID] || "").toString(), iDialState >= 0 ? (row[iDialState] || "") : "");
    if (dialBands) chance *= dialBands.familyFreq;

    // Cap chance
    if (chance > 0.12) chance = 0.12;

    if (hRng() >= chance) continue;

    // ═══════════════════════════════════════════════════════════════════════
    // BUILD CITIZEN-SPECIFIC POOL
    // ═══════════════════════════════════════════════════════════════════════
    var citizenPool = pool.slice();

    // Add neighborhood-specific events
    var np = hoodTexturePool_(ctx, neighborhood, HOUSEHOLD_TEXTURE_BY_CHARACTER_, HOUSEHOLD_TEXTURE_BESPOKE_, 'runHouseholdEngine_');
    for (var i = 0; i < np.length; i++) { citizenPool.push(np[i]); }

    // engine.32 T4 — circumstance gates: partnered/parent lines only for
    // citizens whose ledger row says so (lowercase enum per generational S248).
    var marital = iMarital >= 0 ? (row[iMarital] || "").toString().toLowerCase() : "";
    if (marital === "married") { // engine.302: partnered is not a status
      for (var pi = 0; pi < partneredPool.length; pi++) { citizenPool.push(partneredPool[pi]); }
    }
    var numKids = iNumChildren >= 0 ? Number(row[iNumChildren]) || 0 : 0;
    if (numKids > 0) {
      for (var ki = 0; ki < parentPool.length; ki++) { citizenPool.push(parentPool[ki]); }
    }

    // engine.52 C2 — hospitalized/critical citizens draw ONLY strain lines:
    // the household's cycle revolves around the hospital, not First Friday.
    var hStatus = iStatus >= 0 ? (row[iStatus] || "").toString().toLowerCase().trim() : "";
    if (hStatus === "hospitalized" || hStatus === "critical") {
      citizenPool = hospitalStrainPool.slice();
    }
    // engine.409: the shift / work lines only for a household where someone works
    var hk409r = iHH409 >= 0 ? String(row[iHH409] || '').trim() : '';
    if (!(hk409r ? hhWorks409[hk409r] : works409(row))) {
      var cp409 = citizenPool.filter(function (t) { return !WORK_SHIFT_LINE_409.test(String(t && t.text !== undefined ? t.text : t)); });
      if (cp409.length) citizenPool = cp409;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PICK AND LOG
    // ═══════════════════════════════════════════════════════════════════════
    var pick = citizenPool[Math.floor(hRng() * citizenPool.length)];
    var stamp = inWorldStamp_(ctx);

    // Determine event tag (health tags added engine.32 T4). engine.350: a home line is written under the dial it
    // names, one step; the First Friday, Creation Day and holiday suffixes (bare Household: family +5) are gone.
    var eventTag;
    if (ailmentPool.indexOf(pick) >= 0) {
      eventTag = "Health";
    } else if (wellnessPool.indexOf(pick) >= 0) {
      eventTag = "Recovering";
    } else if (gameNightPool.indexOf(pick) >= 0) {
      eventTag = gameNightTag;
      gameNightTouched.push(String(row[iPopID] || ''));
    } else {
      // a plain line (a look out of the window) or one with no entry is drawn, counted and not written, so the
      // ailment, recovery, game-night and signed home lines keep the odds they had
      var homeSigned = householdLineTag_(pick);
      if (!homeSigned.tag) {
        S.engine299 = S.engine299 || { noDial: 0, noDialBySource: {} };
        S.engine299.noDial++;
        var homeKey = 'runHouseholdEngine:Household:' + homeSigned.why;
        S.engine299.noDialBySource[homeKey] = (S.engine299.noDialBySource[homeKey] || 0) + 1;
        continue;
      }
      eventTag = homeSigned.tag;
    }

    var line = stamp + " — [" + eventTag + "] " + pick;
    var existing = row[iLife] ? row[iLife].toString() : "";

    row[iLife] = existing ? existing + "\n" + line : line;
    row[iLastUpd] = stamp;  // infrastructure.22: in-world, not wall-clock

    queueAppendIntent_(
      ctx,
      'LifeHistory_Log',
      [
        ctx.now,
        row[iPopID],
        ((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim(),
        eventTag,
        pick,
        neighborhood,
        cycle
      ],
      'household event',
      'citizens'
    );

    // Track for summary
    householdEvents.push({
      citizen: (row[iFirst] + " " + row[iLast]).trim(),
      neighborhood: neighborhood,
      event: pick,
      tag: eventTag
    });

    rows[r] = row;
    count++;
    S.eventsGenerated = (S.eventsGenerated || 0) + 1;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // COMMIT — Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  // ═══════════════════════════════════════════════════════════════════════════
  ctx.ledger.dirty = true;

  // ═══════════════════════════════════════════════════════════════════════════
  // SUMMARY
  // ═══════════════════════════════════════════════════════════════════════════
  S.householdEvents = householdEvents;

  // engine.47 Hop 10 — the game touched THESE households (proof-of-why).
  if (gameNightTouched.length && typeof recordRipple_ === 'function') {
    recordRipple_(ctx, {
      causeType: 'sports',
      causeId: 'Oakland_Sports_Feed.gameNight',
      causeDetail: 'Game night reached ' + gameNightTouched.length + ' household(s) — ' +
        (gameEntry.streak ? 'streak ' + gameEntry.streak : 'regular night'),
      effectType: 'game-night-household',
      targetScope: 'citizen',
      targetIds: gameNightTouched,
      neighborhood: '',
      magnitude: gameNightTouched.length,
      duration: 1,
      sourceEngine: 'runHouseholdEngine_'
    });
  }
  ctx.summary = S;
}


/**
 * ============================================================================
 * HOUSEHOLD EVENT REFERENCE
 * ============================================================================
 * 
 * Event Tags:
 * - Household: Base household events (incl. T4 circumstance pools —
 *   partnered/parent lines gated on MaritalStatus / NumChildren)
 * - Household-FirstFriday: Art walk prep/recovery
 * - Household-CreationDay: Foundational reflection
 * - Household-Holiday: Holiday-specific home events
 * - Health: ambient ailment texture (engine.32 T4 — composure -2 in DIAL_MAP)
 * - Recovering: ambient wellness texture (engine.32 T4 — composure +2)
 * 
 * Holiday Household Focus:
 * - Thanksgiving: Meal prep, hosting family, gratitude
 * - Holiday (Christmas): Decorating, gifts, gatherings
 * - Halloween: Decorating, candy, pumpkins
 * - Easter: Gatherings, brunch
 * - etc.
 * 
 * Neighborhood Flavor (12 total):
 * - Temescal: Kids playing, cooking smells
 * - Chinatown: Market bustle, restaurant smells
 * - Lake Merritt: Joggers, geese
 * - etc.
 * 
 * STRICT RULES PRESERVED:
 * - Does NOT create family members
 * - Does NOT create relationships or structural ties
 * - ONLY logs harmless household-life flavor notes
 * 
 * ============================================================================
 */
