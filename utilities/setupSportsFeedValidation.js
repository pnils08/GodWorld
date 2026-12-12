// @cycle-status: off-cycle — one-time setup, menu item (utilities/godWorldMenu.js)
/**
 * ============================================================================
 * setupSportsFeedValidation.js v3.0
 * ============================================================================
 *
 * v3.0 (engine.202): every step finds its column by HEADER NAME. The feed
 * grew (WeekRecord appended) and shrank (VideoGameDate / VideoGame deleted
 * 2026-09-19), so nothing past the K–O bootstrap assumes a position.
 * A header the sheet does not carry is skipped.
 *
 * Sets up Oakland_Sports_Feed with:
 *   - Dropdown validation on key columns (EventType, SeasonType, TeamsUsed,
 *     PlayerMood, EventTrigger, HomeNeighborhood)
 *   - New columns: StoryAngle, PlayerMood, EventTrigger, HomeNeighborhood
 *   - Dead columns grayed out (VideoGameDate, VideoGame)
 *   - Header notes explaining what goes where
 *   - Column widths optimized for readability
 *
 * COLUMN LAYOUT (after running):
 *   A: Cycle           (number — required)
 *   B: SeasonType      (dropdown — off-season, mid-season, etc.)
 *   C: EventType       (dropdown — game-result, roster-move, etc.)
 *   D: TeamsUsed       (dropdown — team-specific)
 *   E: NamesUsed       (text — comma-separated player names)
 *   F: Notes           (text — freeform description)
 *   G: Stats           (text — stat lines like 22pts/8ast)
 *   H: Team Record     (text — W-L format like 39-16)
 *   I: VideoGameDate   (DEAD — grayed, kept for backward compat)
 *   J: VideoGame       (DEAD — grayed, kept for backward compat)
 *   K: StoryAngle      (NEW — text, your 10-word headline instinct)
 *   L: PlayerMood      (NEW — dropdown)
 *   M: EventTrigger    (NEW — dropdown)
 *   N: HomeNeighborhood (NEW — dropdown, team-specific)
 *   O: Streak          (NEW — text, W6/L3 format — the week's run: hot / cold)
 *   P–T: FanSentiment, FranchiseStability, EconomicFootprint,
 *        CommunityInvestment, MediaProfile
 *   U: WeekRecord      (Oakland only — engine.202 weekly summary)
 *
 * Positions above describe today's sheets; the code reads names, not letters.
 *
 * Run from Apps Script editor:
 *   setupSportsFeedValidation()    — sets up the feed sheet
 *   setupOaklandFeedOnly()         — Oakland only
 *   clearSportsFeedValidation()    — removes all validation from the feed
 *
 * Safe to run multiple times — updates existing validations.
 *
 * @version 3.0
 * ============================================================================
 */

// ─────────────────────────────────────────────────────────────────────────────
// SHARED DROPDOWN VALUES
// ─────────────────────────────────────────────────────────────────────────────

var SEASON_TYPE_VALUES = [
  'off-season',
  'spring-training',
  'preseason',
  'early-season',
  'mid-season',
  'late-season',
  'regular-season',
  'playoffs',
  // engine.208 ruling iii: pick the round once a series is set (each counts as playoffs for the city)
  'wild-card',
  'division-series',
  'league-championship',
  'play-in',
  'first-round',
  'conference-semis',
  'conference-finals',
  'post-season',
  'championship',
  'finals',
  'world-series'
];

var EVENT_TYPE_VALUES = [
  'game-result',
  'roster-move',
  'player-feature',
  'front-office',
  'fan-civic',
  'season-state',
  'editorial-note'
];

// The engine acts on game-result (and any type containing "game") and on
// season-state (a WeekRecord of none). Every other type is newsroom context.
// injury … community-outreach are the kinds of entry the builder authors (live
// counts 2026-09-19; breaking-news / awards / community-outreach had been going
// into EventTrigger, which is for moments);
// injuries and trades are the S446-ruled negative-drift channel.
var OAKLAND_EVENT_TYPE_VALUES = [
  'game-result',
  'stat-capture',
  'roster-move',
  'player-feature',
  'front-office',
  'fan-civic',
  'season-state',
  'editorial-note',
  'injury',
  'trade-recap',
  'team-update',
  're-signing',
  'rumor',
  'draft',
  'breaking-news',
  'awards',
  'community-outreach'
];

var PLAYER_MOOD_VALUES = [
  '',
  'confident',
  'frustrated',
  'hungry',
  'reflective',
  'dominant',
  'uncertain',
  'locked-in',
  'quiet',
  'electric'
];

// The keys of TRIGGER_HOOKS (phase07-evening-media/storyHook.js) minus
// EVENT_TRIGGER_ENGINE_ONLY, plus EVENT_TRIGGER_CITIZEN_ONLY — the hook table is
// the only reader that turns a trigger into a story.
// Free text still reaches the media handoff (allowInvalid); the engine reads a
// cell through canonicalFeedTrigger_ (applySportsSeason.js), so a word off this
// list or EVENT_TRIGGER_ALIASES makes no moment.
// scripts/sportsFeedContract.test.js pins this list to the hook table.
// engine.331 (builder 2026-11-05): off-season and good/bad moments for both clubs.
// engine.338 (builder 2026-11-07): `question` — the builder poses a question to the
// named citizen(s); the Notes cell is the question.
var EVENT_TRIGGER_VALUES = [
  '',
  'playoff-push',
  'playoff-clinch',
  'eliminated',
  'championship',
  'rivalry',
  'home-opener',
  'season-finale',
  'injury',
  'injury-return',
  'debut',
  'draft-night',
  'trade-deadline',
  'all-star',
  'series-clinch',
  'walk-off',
  'no-hitter',
  'big-win',
  'comeback',
  'career-night',
  'milestone',
  'shutout',
  'buzzer-beater',
  'tough-loss',
  'blowout-loss',
  'blown-lead',
  'slump',
  'suspension',
  'clubhouse-tension',
  're-signed',
  'signed',
  'departed',
  'traded',
  'released',
  'retirement',
  'coaching-change',
  'trade-rumor',
  'camp-opens',
  'award',
  'community-outreach',
  'off-season',
  'question'
];

// engine.331: words typed into the cell that name one of the moments above
// (the 10-22 ruling: the common ignored words become real hooks). The cell is
// lowercased and its spaces become dashes first, so "community outreach" is
// already community-outreach. Only the EventTrigger cell reads this map.
var EVENT_TRIGGER_ALIASES = {
  'awards': 'award',
  'draft': 'draft-night',
  'blockbuster-trade': 'traded',
  'spring-training': 'camp-opens',
  'call-up': 'debut'
};

// engine.331 (builder 2026-11-05: "the hot and cold streak can be a engine
// decision"): hooks the engine raises from the streak alone. Typed into the
// cell they make no moment.
var EVENT_TRIGGER_ENGINE_ONLY = ['hot-streak', 'cold-streak'];

// engine.338 (builder 2026-11-08: the question is private until he answers): words
// that reach the named citizen and make no story hook. The row's team gate does not
// apply — the person asked need not be on a club (a MUBA Hall-of-Famer is asked the
// same way as an A's player) — and feedMoments_ never hands these to the newsroom.
// The citizen hears the Notes cell verbatim as a `[Question]` life line; his next
// owed wake carries it; his answer, not the question, is what the city sees.
var EVENT_TRIGGER_CITIZEN_ONLY = ['question'];

// engine.394: a feed entry carrying a citizen-only word is the builder's private word to the
// citizen(s) it names. Only applyGameNightMoments_ (the question line) and feedMoments_ (which
// already drops it) read it; the night, the TV slate and the game-night pickers skip it, so its
// StoryAngle, Notes, names, Streak and PlayerMood never reach a city record.
function isCitizenOnlyFeedEntry_(e) {
  var w = String((e && e.eventTrigger) || '').trim().toLowerCase();
  return !!w && EVENT_TRIGGER_CITIZEN_ONLY.indexOf(w) !== -1;
}

// engine.394: the feed entries the city may hear, in feed order. Every reader that turns a row's words,
// names, Streak or PlayerMood into the night or game night calls this through a typeof guard (Apps Script
// shares one global scope; a Node suite that does not load this file sees the list unchanged).
function publicSportsFeedEntries_(entries) {
  var out = [];
  for (var i = 0; i < (entries || []).length; i++) if (entries[i] && !isCitizenOnlyFeedEntry_(entries[i])) out.push(entries[i]);
  return out;
}

// P–T: exactly the words applySportsSeason.js parses (parseFanSentiment_,
// parseFranchiseStability_, parseEconomicFootprint_,
// parseCommunityInvestment_, parseMediaProfile_). Pinned by the same test
// (sportsFeedContract.test.js) — the parsers are the vocabulary; none feeds the price.
var FAN_SENTIMENT_VALUES = ['', 'electric', 'euphoric', 'high', 'confident', 'excited', 'neutral', 'moderate',
  'uncertain', 'anxious', 'low', 'apathetic', 'disappointed', 'frustrated', 'angry', 'hostile'];
var FRANCHISE_STABILITY_VALUES = ['', 'stable', 'strong', 'growing', 'uncertain', 'unstable', 'crisis', 'relocating'];
var ECONOMIC_FOOTPRINT_VALUES = ['', 'growing', 'booming', 'stable', 'steady', 'shrinking', 'declining', 'uncertain'];
var COMMUNITY_INVESTMENT_VALUES = ['', 'active', 'strong', 'heavy', 'moderate', 'growing', 'passive', 'minimal',
  'declining', 'none', 'absent'];
var MEDIA_PROFILE_VALUES = ['', 'local', 'regional', 'national', 'international'];

var OAKLAND_TEAMS = ["A's", 'Oaks'];

// Oakland's HomeNeighborhood dropdown is read from Neighborhood_Map (the hood
// truth source, ADR-0016) at setup time — see mapNeighborhoods_. The old
// hardcoded list carried Montclair and Old Oakland (child areas of Piedmont Ave
// and Downtown, which transit never matches) and missed 8 of the 22 hoods,
// Baylight District among them. Node reads lib/canonNeighborhoods.js, the
// reconciled cache of the same sheet.

// ─────────────────────────────────────────────────────────────────────────────
// HEADER NOTES (shown when you hover over column headers)
// ─────────────────────────────────────────────────────────────────────────────

var HEADER_NOTES = {
  // Every note states what the engine actually does with the column (audited
  // against the code 2026-09-19). Only teams with a row in the Cycle being run
  // count at all.
  'Cycle': 'Required. The engine Cycle this row belongs to (e.g. 108).\nOnly rows for the Cycle being run are read.',
  'SeasonType': 'Required. Where this team is in its season.\n' +
    'The city runs at the DEEPEST phase across both teams; within one team the LAST row of the Cycle wins.\n' +
    'world-series and finals count as championship (the final round is on — not won).\n' +
    'Pick the round, not playoffs, once a series is set: wild-card / division-series / league-championship (A\'s), play-in / first-round / conference-semis / conference-finals (Oaks) — each counts as playoffs for the city and as that round for the fans. Type championship on the clinch game.\n' +
    'Today a row with no games still sets the phase.',
  'EventType': 'Required. One event per row.\n' +
    'The engine acts on:\n' +
    '  game-result = game-night moments for named players; the casino settles on it\n' +
    '  season-state = standings/status; required with a WeekRecord of none\n' +
    'Everything else (stat-capture, roster-move, player-feature, front-office, fan-civic, editorial-note, ' +
    'injury, trade-recap, team-update, re-signing, rumor, draft) goes to the newsroom as context.\n' +
    'Roster changes to the ledger go through the dashboard, not this column.',
  'TeamsUsed': "Required. A's or Oaks. NBA / Warriors are retired labels and are ignored.",
  'NamesUsed': 'Player/person names, comma-separated.\n' +
    "On game rows, a name matching an Active citizen's First Last (any case) gets that citizen one game-night moment.\n" +
    'On a question row (EventTrigger question) every living citizen named here is asked — on a club or not.\n' +
    'Example: Vinnie Keane, Benji Dillon',
  'Notes': 'Freeform description — your voice. Goes to the newsroom (handoff, desk packets, beat slices).\nKeep facts in the structured columns.\n' +
    'On a question row this cell IS the question, written to the named citizen(s) word for word; blank asks nothing.',
  'Stats': 'Stat line for this event, e.g. 22pts/8ast. Goes to the newsroom.\n' +
    "It does not change the roster's stat columns — use the dashboard's stat capture for that.",
  'Team Record': 'W-L after this event, e.g. 39-16 (a playoff series record like 3-1 is fine). Required on game-result rows.\n' +
    "Sets the casino's odds on the next game and goes to the newsroom. City sports mood is priced from this Cycle's WeekRecord games, the round (SeasonType) and how the results went — this column does not enter it.",
  'VideoGameDate': 'DEAD COLUMN — deleted from Oakland_Sports_Feed 2026-09-19.',
  'VideoGame': 'DEAD COLUMN — deleted from Oakland_Sports_Feed 2026-09-19.',
  'StoryAngle': 'Your 10-word headline instinct.\nLeads the sports media line and the desk slices.\nExample: "Kessler gamble paying off in locker room"',
  'PlayerMood': 'Clubhouse mood of the named player(s).\n' +
    "On a game row each named player's game-night line ends with this mood — every dropdown word has its own lines.\n" +
    'On a game row with no Streak it also sets the night for fans and households: confident / dominant / locked-in / electric lean win, frustrated / uncertain lean loss.\n' +
    "Also goes to the citizens' wake text and the newsroom.",
  'EventTrigger': 'Optional. A MOMENT on this row (home-opener, debut, re-signed, comeback, tough-loss) — not the season phase\n' +
    '(that is SeasonType) or the kind of entry (that is EventType). Each dropdown word makes a sports story for the newsroom.\n' +
    "Every row's word counts, this Cycle only. A blank row is no moment: nothing carries from earlier rows or Cycles.\n" +
    'The engine adds its own: hot-streak / cold-streak when the week ends on a run at the World_Config sportsStreakHeadline bar (5),\n' +
    'championship when a game row of the week has SeasonType championship. Typed, those two streak words make nothing.\n' +
    'awards, draft, spring-training, blockbuster-trade and call-up read as award, draft-night, camp-opens, traded and debut; any other word makes no story.\n' +
    'question is the one word that makes no story: it hands the Notes cell to the citizen(s) in NamesUsed as a question — TeamsUsed may be blank — and the newsroom hears nothing until they answer.',
  'HomeNeighborhood': 'Optional. Goes to the newsroom and the world-view map. The engine does not read it:\n' +
    "game-day transit and the game-day crowd go to the club's own stadium on a home week, nowhere on an away week.\n" +
    'Use one of the 22 map neighborhoods (Montclair is Piedmont Ave, Old Oakland is Downtown).',
  'Streak': 'Team streak after this event: W5 or L3.\n' +
    "The week's run is the Streak on its LAST game-result row with an accepted WeekRecord — a Streak typed only on a feature or rumor row is no run.\n" +
    "A run at the World_Config sportsStreakHeadline bar (5) that the week's result agrees with makes the team hot or cold:\n" +
    "the business-desk headline, the newsroom's hot-/cold-streak story, and the streak lines for players, fans and households on game night.\n" +
    'A W or L on a game row sets that night win or loss; the casino settles on it when there is no WeekRecord.',
  'FanSentiment': 'How the fanbase feels. Goes to the newsroom.\n' +
    "City sports mood is priced from this Cycle's WeekRecord games, the round (SeasonType) and how the results went — this column does not enter it.",
  'FranchiseStability': 'Franchise health (stable … relocating). Goes to the newsroom; moves nothing in the engine.',
  'EconomicFootprint': "The team's economic pull (booming … declining). Goes to the newsroom; moves nothing in the engine.",
  'CommunityInvestment': 'How present the team is in the community (active … absent). Goes to the newsroom; moves nothing in the engine.',
  'MediaProfile': "How far the story travels. Goes to the newsroom.\nCity sports mood is priced from this Cycle's WeekRecord games, the round (SeasonType) and how the results went — this column does not enter it.",
  'WeekRecord': 'This franchise\'s games this Cycle, in played order.\nOne summary row per franchise per Cycle.\n' +
    'H:W = home win, H:L = home loss, A:W = away win, A:L = away loss.\nExample: H:W H:L A:W\n' +
    'Games need EventType game-result. none = no games this Cycle (EventType season-state).\n' +
    'Blank = not reported. The casino settles on the first game.'
};

// Header-name layout for setupFeedSheet_ / clearSportsFeedValidation.
var FEED_DEAD_HEADERS = ['VideoGameDate', 'VideoGame'];
var FEED_NEW_HEADERS = ['StoryAngle', 'PlayerMood', 'EventTrigger', 'HomeNeighborhood', 'Streak', 'WeekRecord'];
var FEED_DROPDOWN_HEADERS = ['SeasonType', 'EventType', 'TeamsUsed', 'PlayerMood', 'EventTrigger', 'HomeNeighborhood',
  'FanSentiment', 'FranchiseStability', 'EconomicFootprint', 'CommunityInvestment', 'MediaProfile'];
var FEED_COLUMN_WIDTHS = {
  'Cycle': 60, 'SeasonType': 120, 'EventType': 120, 'TeamsUsed': 90,
  'NamesUsed': 200, 'Notes': 350, 'Stats': 160, 'Team Record': 90,
  'VideoGameDate': 50, 'VideoGame': 50, 'StoryAngle': 250, 'PlayerMood': 100,
  'EventTrigger': 120, 'HomeNeighborhood': 140, 'Streak': 80, 'WeekRecord': 140
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN ENTRY POINTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sets up Oakland_Sports_Feed (Chicago is retired from the sim; its frozen tab is left alone).
 * Run this from the Apps Script editor.
 */
function setupSportsFeedValidation() {
  var ss = openSimSpreadsheet_();
  var results = [];

  var oakSheet = ss.getSheetByName('Oakland_Sports_Feed');
  if (oakSheet) {
    setupFeedSheet_(oakSheet, 'Oakland', OAKLAND_TEAMS, mapNeighborhoods_(ss));
    results.push('Oakland_Sports_Feed: OK');
  } else {
    results.push('Oakland_Sports_Feed: NOT FOUND (skipped)');
  }

  Logger.log('setupSportsFeedValidation v3.0: Complete');
  SpreadsheetApp.getUi().alert(
    'Sports Feed Setup Complete!\n\n' +
    results.join('\n') + '\n\n' +
    'Columns with dropdowns:\n  ' + FEED_DROPDOWN_HEADERS.join(', ') + '\n\n' +
    'Dead columns grayed out:\n  ' + FEED_DEAD_HEADERS.join(', ')
  );
}

/** Oakland only */
function setupOaklandFeedOnly() {
  var ss = openSimSpreadsheet_();
  var sheet = ss.getSheetByName('Oakland_Sports_Feed');
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Oakland_Sports_Feed not found.');
    return;
  }
  setupFeedSheet_(sheet, 'Oakland', OAKLAND_TEAMS, mapNeighborhoods_(ss));
  SpreadsheetApp.getUi().alert('Oakland_Sports_Feed setup complete!');
}

// ─────────────────────────────────────────────────────────────────────────────
// CORE SETUP LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sets up a single feed sheet with dropdowns, headers, formatting.
 */
function setupFeedSheet_(sheet, city, teamValues, neighborhoodValues) {
  var lastRow = Math.max(sheet.getLastRow(), 20);
  // Dropdowns cover the whole grid, not just the filled rows: the empty rows
  // below are where the next weeks get typed, and they kept years-old short
  // lists (live 2026-10-08: row 239 had 12 SeasonType / 3 FanSentiment options).
  var dataRows = Math.max(sheet.getMaxRows(), lastRow) - 1;

  // ── Ensure we have 15 columns ──
  var currentCols = sheet.getMaxColumns();
  if (currentCols < 15) {
    sheet.insertColumnsAfter(currentCols, 15 - currentCols);
  }

  // ── Set headers for new columns (K-O) ──
  var expectedHeaders = {
    11: 'StoryAngle',       // K (1-indexed col 11)
    12: 'PlayerMood',       // L
    13: 'EventTrigger',     // M
    14: 'HomeNeighborhood', // N
    15: 'Streak'            // O
  };

  var headers = sheet.getRange(1, 1, 1, 15).getValues()[0];

  for (var col in expectedHeaders) {
    var c = parseInt(col);
    var current = (headers[c - 1] || '').toString().trim();
    if (!current) {
      sheet.getRange(1, c).setValue(expectedHeaders[col]);
    }
  }

  // ── Everything below reads the live header row by NAME ──
  var headerRow = feedHeaderRow_(sheet);
  var colOf = function(name) { return headerRow.indexOf(name) + 1; }; // 0 = absent

  // ── Apply dropdowns ──
  var eventTypeValues = city === 'Oakland'
    ? OAKLAND_EVENT_TYPE_VALUES
    : EVENT_TYPE_VALUES;
  var dropdownValues = {
    'SeasonType': SEASON_TYPE_VALUES,
    'EventType': eventTypeValues,
    'TeamsUsed': teamValues,
    'PlayerMood': PLAYER_MOOD_VALUES,
    'EventTrigger': EVENT_TRIGGER_VALUES,
    'HomeNeighborhood': neighborhoodValues,
    'FanSentiment': FAN_SENTIMENT_VALUES,
    'FranchiseStability': FRANCHISE_STABILITY_VALUES,
    'EconomicFootprint': ECONOMIC_FOOTPRINT_VALUES,
    'CommunityInvestment': COMMUNITY_INVESTMENT_VALUES,
    'MediaProfile': MEDIA_PROFILE_VALUES
  };
  var dropdownCount = 0;
  for (var d = 0; d < FEED_DROPDOWN_HEADERS.length; d++) {
    var dropdownCol = colOf(FEED_DROPDOWN_HEADERS[d]);
    if (!dropdownCol) continue;
    applyDropdownValidation_(sheet, 2, dropdownCol, dataRows,
      dropdownValues[FEED_DROPDOWN_HEADERS[d]], FEED_DROPDOWN_HEADERS[d]);
    dropdownCount++;
  }

  // ── Header notes (hover help) ──
  for (var i = 0; i < headerRow.length; i++) {
    var note = HEADER_NOTES[headerRow[i]];
    if (note) {
      sheet.getRange(1, i + 1).setNote(note);
    }
  }

  // ── Format ALL headers ──
  var headerRange = sheet.getRange(1, 1, 1, headerRow.length);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#e8f0fe');

  // ── Gray out dead columns ──
  var deadCount = 0;
  for (var g = 0; g < FEED_DEAD_HEADERS.length; g++) {
    var deadCol = colOf(FEED_DEAD_HEADERS[g]);
    if (!deadCol) continue;
    var deadRange = sheet.getRange(1, deadCol, lastRow, 1);
    deadRange.setBackground('#f0f0f0');
    deadRange.setFontColor('#999999');
    deadCount++;
  }

  // ── Highlight new columns with light green headers ──
  for (var n = 0; n < FEED_NEW_HEADERS.length; n++) {
    var newCol = colOf(FEED_NEW_HEADERS[n]);
    if (newCol) sheet.getRange(1, newCol).setBackground('#d9ead3');
  }

  // ── Color-code the core dropdown headers lightly ──
  ['SeasonType', 'EventType', 'TeamsUsed'].forEach(function(name) {
    var coreCol = colOf(name);
    if (coreCol) sheet.getRange(1, coreCol).setBackground('#fce5cd');
  });

  // ── Column widths ──
  for (var w = 0; w < headerRow.length; w++) {
    var width = FEED_COLUMN_WIDTHS[headerRow[w]];
    if (width) sheet.setColumnWidth(w + 1, width);
  }

  // ── Freeze header row ──
  sheet.setFrozenRows(1);

  Logger.log('setupFeedSheet_(' + city + '): Complete — ' + headerRow.length + ' columns, ' +
    dropdownCount + ' dropdowns, ' + deadCount + ' dead cols grayed');
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * '' + every Neighborhood_Map hood, in sheet order. Throws if the map is
 * missing — a hood dropdown built from nothing would reject every real hood.
 */
function mapNeighborhoods_(ss) {
  var map = ss.getSheetByName('Neighborhood_Map');
  if (!map) throw new Error('mapNeighborhoods_: Neighborhood_Map not found');
  var values = map.getDataRange().getValues();
  var col = values[0].map(function(h) { return String(h).trim(); }).indexOf('Neighborhood');
  if (col === -1) throw new Error('mapNeighborhoods_: Neighborhood_Map has no Neighborhood column');
  var hoods = [''];
  for (var r = 1; r < values.length; r++) {
    var hood = String(values[r][col] == null ? '' : values[r][col]).trim();
    if (hood && hoods.indexOf(hood) === -1) hoods.push(hood);
  }
  return hoods;
}

/**
 * The live header row as trimmed strings, full width.
 */
function feedHeaderRow_(sheet) {
  var width = Math.max(sheet.getLastColumn(), 1);
  return sheet.getRange(1, 1, 1, width).getValues()[0].map(function(h) {
    return String(h == null ? '' : h).trim();
  });
}

/**
 * Apply dropdown validation to a column range.
 * allowInvalid=true so existing freeform data isn't rejected.
 */
function applyDropdownValidation_(sheet, startRow, col, numRows, values, name) {
  var range = sheet.getRange(startRow, col, numRows, 1);
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true)
    .setAllowInvalid(true)
    .setHelpText('Select ' + name)
    .build();
  range.setDataValidation(rule);
  Logger.log('Applied validation to column ' + col + ' (' + name + ')');
}

/**
 * Removes all validation from both feed sheets (reset).
 */
function clearSportsFeedValidation() {
  var ss = openSimSpreadsheet_();
  var sheetNames = ['Oakland_Sports_Feed'];

  for (var s = 0; s < sheetNames.length; s++) {
    var sheet = ss.getSheetByName(sheetNames[s]);
    if (!sheet) continue;
    var lastRow = sheet.getLastRow();
    var headerRow = feedHeaderRow_(sheet);

    for (var i = 0; i < FEED_DROPDOWN_HEADERS.length; i++) {
      var col = headerRow.indexOf(FEED_DROPDOWN_HEADERS[i]) + 1;
      if (!col) continue;
      var range = sheet.getRange(2, col, Math.max(sheet.getMaxRows() - 1, 1), 1);
      range.clearDataValidations();
    }
    Logger.log('Cleared validation from ' + sheetNames[s]);
  }

  SpreadsheetApp.getUi().alert('Validation cleared from both feed sheets.');
}

// Node: scripts/sportsFeedContract.js validates dashboard drafts against these
// same lists, so the sheet dropdown and the validator cannot drift apart.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SEASON_TYPE_VALUES: SEASON_TYPE_VALUES,
    OAKLAND_EVENT_TYPE_VALUES: OAKLAND_EVENT_TYPE_VALUES,
    PLAYER_MOOD_VALUES: PLAYER_MOOD_VALUES,
    EVENT_TRIGGER_VALUES: EVENT_TRIGGER_VALUES,
    EVENT_TRIGGER_ALIASES: EVENT_TRIGGER_ALIASES,
    EVENT_TRIGGER_ENGINE_ONLY: EVENT_TRIGGER_ENGINE_ONLY,
    EVENT_TRIGGER_CITIZEN_ONLY: EVENT_TRIGGER_CITIZEN_ONLY,
    isCitizenOnlyFeedEntry_: isCitizenOnlyFeedEntry_,
    publicSportsFeedEntries_: publicSportsFeedEntries_,
    FAN_SENTIMENT_VALUES: FAN_SENTIMENT_VALUES,
    FRANCHISE_STABILITY_VALUES: FRANCHISE_STABILITY_VALUES,
    ECONOMIC_FOOTPRINT_VALUES: ECONOMIC_FOOTPRINT_VALUES,
    COMMUNITY_INVESTMENT_VALUES: COMMUNITY_INVESTMENT_VALUES,
    MEDIA_PROFILE_VALUES: MEDIA_PROFILE_VALUES
  };
}
