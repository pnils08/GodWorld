#!/usr/bin/env node
'use strict';

/**
 * engine.387 Task 2 — the night's sports prose fires from what the feed says the games did.
 * Played = S.sportsWeek[club].g > 0 (the feed's own WeekRecord marks, docs/OAKLAND_SPORTS_FEED.md:204); the phase is
 * the SeasonType on the club's marked game rows (gamePhase, Phase 2), read through playedClubPhase_(S).
 * Every case builds S through the real applySportsSeason_ on a fixture Oakland_Sports_Feed grid, then runs the real
 * site functions: textureTriggerEngine_, storyHookEngine_, applyStorySeeds_, buildEveningMedia_, buildNightlife_,
 * buildEveningFood_, buildMediaPacket_, buildCityEvents_ (pinned rng () => 0: the weighted draw takes the pool's
 * first entries in insertion order).
 * Case 6 (the Maker override) compares each site's output to scripts/fixtures/sportsPlayedPhase.override.json,
 * captured from the code before this change (`--capture` rewrites it; only ever from pre-change code).
 * Run: node scripts/sportsPlayedPhase.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const GOLDEN = path.join(__dirname, 'fixtures', 'sportsPlayedPhase.override.json');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const load = (sb, rel) => vm.runInContext(read(rel), sb, { filename: rel });
const copy = o => JSON.parse(JSON.stringify(o));

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

// ── the feed → S, through the real Phase 2 reader ────────────────────────────
const CYCLE = 120;
const FEED_HEADERS = ['Cycle', 'SeasonType', 'EventType', 'TeamsUsed', 'NamesUsed', 'StoryAngle', 'WeekRecord', 'Streak'];
function season(rows, config) {
  const sb = { Logger: { log() {} }, logEngineError_: (ctx, where, err) => { throw err; } };
  vm.createContext(sb);
  load(sb, 'utilities/sportsWeekRecord.js');
  load(sb, 'phase02-world-state/applySportsSeason.js');
  const grid = [FEED_HEADERS].concat(rows.map(r => FEED_HEADERS.map(h => r[h] === undefined ? '' : r[h])));
  const ctx = { config: Object.assign({}, config || {}), summary: { cycleId: CYCLE },
    ss: { getSheetByName: n => n === 'Oakland_Sports_Feed' ? { getDataRange: () => ({ getValues: () => grid }) } : null } };
  sb.applySportsSeason_(ctx);
  return copy(ctx.summary);
}
const row = (team, seasonType, eventType, weekRecord, extra) => Object.assign({ Cycle: CYCLE, TeamsUsed: team, SeasonType: seasonType,
  EventType: eventType, WeekRecord: weekRecord || '', StoryAngle: team + ' ' + eventType }, extra || {});

// ── the night, through the real site functions ───────────────────────────────
const HOODS = ['Jack London', 'Downtown', 'Uptown', 'Lake Merritt', 'Temescal', 'Fruitvale'];
const BL = [['BIZ_ID', 'Name', 'Neighborhood', 'Sector'],
  ['BIZ-1', 'Harbor Tap', 'Jack London', 'Bar / nightlife'], ['BIZ-2', 'Uptown Lounge', 'Uptown', 'Lounge'],
  ['BIZ-3', 'Grand Supper', 'Temescal', 'Restaurant'], ['BIZ-4', 'Lake Table', 'Lake Merritt', 'Restaurant'],
  ['BIZ-5', 'Corner Fry', 'Downtown', 'Fast Food'], ['BIZ-6', 'Quick Bite', 'Fruitvale', 'Fast Food'], ['BIZ-7', 'Slice Stop', 'Uptown', 'Fast Food']];
const ss = () => ({ getSheetByName: n => n === 'Business_Ledger' ? { getLastRow: () => BL.length, getDataRange: () => ({ getValues: () => BL }) } : null });
function world(sports, over) {
  return Object.assign({ cycleId: CYCLE, absoluteCycle: CYCLE, cycleOfYear: 16, season: 'Fall', month: 10, simMonth: 10,
    holiday: 'none', holidayPriority: 'none', isFirstFriday: false, isCreationDay: false,
    weather: { type: 'clear', impact: 1 }, weatherMood: {}, worldEvents: [], citizenEvents: [], eventArcs: [], storyHooks: [], storySeeds: [],
    cityDynamics: { sentiment: 0, publicSpaces: 1, traffic: 1, culturalActivity: 1, communityEngagement: 1, nightlife: 1 }, economicMood: 50,
    neighborhoodState: {}, neighborhoodDynamics: {}, eveningSports: 'Oakland Sports Tonight', domainPresence: {} }, copy(sports), over || {});
}
function box(files, extra) {
  const sb = Object.assign({ console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN,
    parseFloat, parseInt, Utilities: { getUuid: (() => { let u = 0; return () => 'uuid-' + (++u) + '-xxxxxxxx'; })() },
    safeRand_: ctx => ctx.rng, getCoreSimNeighborhoods_: () => HOODS.slice() }, extra || {});
  vm.createContext(sb);
  load(sb, 'utilities/sportsWeekRecord.js');
  files.forEach(f => load(sb, f));
  return sb;
}
// applyStorySeeds_ reads a dozen optional helpers (roster, storylines, coverage); unknown globals answer undefined.
// sportsWeekRecord.js is loaded into the target, so playedClubPhase_ is the real one (checked below).
function proxyBox(files) {
  const real = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN, parseFloat, parseInt,
    Utilities: { getUuid: (() => { let u = 0; return () => 'uuid-' + (++u); })() }, safeRand_: ctx => ctx.rng };
  const sb = new Proxy(real, { has: () => true, get: (t, k) => (k in t) ? t[k] : (typeof k === 'symbol' ? undefined : function () { return undefined; }) });
  vm.createContext(sb);
  ['utilities/sportsWeekRecord.js'].concat(files).forEach(rel => vm.runInContext(read(rel), sb, { filename: rel }));
  return real;
}

const SPORTS_TEXTURE = /^(championship_fever|championship_anticipation|team_colors_everywhere|united_fanbase|playoff_energy|watch_party_crowds|playoff_buzz|pennant_race|sports_chatter)$/;
function runNight(sports, over) {
  const out = {};
  { // texture (Phase 6)
    const sb = box(['phase07-evening-media/textureTriggers.js']);
    const ctx = { rng: () => 0.99, config: {}, summary: world(sports, over) };
    sb.textureTriggerEngine_(ctx);
    out.texture = ctx.summary.textureTriggers;
  }
  { // story hooks
    const sb = box(['utilities/rosterLookup.js', 'phase06-analysis/applyShockMonitor.js', 'phase07-evening-media/storyHook.js']);
    const ctx = { rng: () => 0.5, config: { cycleCount: CYCLE }, summary: world(sports, over) };
    sb.storyHookEngine_(ctx);
    out.hooks = ctx.summary.storyHooks;
  }
  { // story seeds
    const sb = proxyBox(['phase07-evening-media/applyStorySeeds.js']);
    const ctx = { ss: null, config: {}, rng: () => 0.6, ledger: null, summary: world(sports, over) };
    sb.applyStorySeeds_(ctx);
    out.seeds = ctx.summary.storySeeds;
  }
  { // nightlife → food (food reads the nightlife volume)
    const sb = box(['phase07-evening-media/buildEveningFood.js', 'phase07-evening-media/buildNightLife.js']);
    let i = 0;
    const ctx = { rng: () => ((++i * 0.37) % 1), config: {}, ss: ss(), summary: world(sports, over) };
    sb.buildNightlife_(ctx);
    sb.buildEveningFood_(ctx);
    out.nightlife = ctx.summary.nightlife;
    out.food = ctx.summary.eveningFood;
  }
  { // evening media
    const sb = box(['utilities/utilityFunctions.js', 'phase07-evening-media/buildEveningMedia.js']);
    const ctx = { rng: () => 0.5, config: {}, summary: world(sports, Object.assign({ streamingTrend: 'documentary run' }, over || {})) };
    sb.buildEveningMedia_(ctx);
    out.media = ctx.summary.eveningMedia;
  }
  { // media packet
    const sb = box(['phase07-evening-media/buildMediaPacket.js']);
    const ctx = { rng: () => 0.5, config: { cycleCount: CYCLE }, summary: world(sports, over) };
    sb.buildMediaPacket_(ctx);
    out.packet = ctx.summary.mediaPacket;
  }
  { // city events, pinned rng
    const sb = box(['phase01-config/canonNeighborhoodLoader.js', 'phase04-events/buildCityEvents.js'], { recordRipple_: () => true });
    const ctx = { rng: () => 0, config: {}, ss: { getSheetByName: () => null }, summary: world(sports, over) };
    sb.buildCityEvents_(ctx);
    out.cityEvents = ctx.summary.cityEventDetails;
    out.cityEventsContext = ctx.summary.cityEventsCalendarContext;
  }
  return copy(out);
}

// what each site fired, by the sports branch it owns
function fired(o) {
  return {
    texture: o.texture.filter(t => SPORTS_TEXTURE.test(t.textureKey)).map(t => t.textureKey),
    hooks: o.hooks.map(h => String(h.text || h.description || h.hookText || '')).filter(t => /^(PLAYOFFS:|CHAMPIONSHIP:|Late season intensity)/.test(t)),
    seeds: o.seeds.filter(s => s.seedType === 'sports').map(s => s.text),
    suffix: (o.media.sportsBroadcast.match(/ - (Championship Edition|Playoff Special)$/) || [])[1] || '',
    vibe: o.nightlife.vibe,
    movement: o.nightlife.movement,
    trend: o.food.trend,
    fast: o.food.fast.length,
    packet: String(o.packet || '').split('\n').filter(l => /^(CHAMPIONSHIP SEASON|PLAYOFF SEASON)/.test(l)),
    cityPools: o.cityEvents.map(e => (e.tags || []).filter(t => /^pool:(Playoffs|Championship|SportsBase)$/.test(t))[0]).filter(Boolean),
    cityTag: o.cityEvents.some(e => (e.tags || []).some(t => /^sportsSeason:/.test(t)))
  };
}
const SILENT = f => f.texture.length === 0 && f.hooks.length === 0 && f.seeds.length === 0 && f.suffix === '' &&
  f.movement !== 'fan-surge' && !/^(Championship fever|Playoff tension)/.test(f.trend) && f.fast === 1 && f.packet.length === 0 &&
  f.cityPools.length === 0 && !f.cityTag && f.vibe !== 'sports-fever' && f.vibe !== 'game-night';

// ── capture (pre-change code only) ───────────────────────────────────────────
const OVERRIDES = ['playoffs', 'championship', 'late-season', 'post-season'];
if (process.argv.includes('--capture')) {
  const golden = {};
  for (const word of OVERRIDES) golden[word] = runNight(season([row("A's", 'regular-season', 'game-result', 'H:W')], { sportsState_Oakland: word }));
  fs.writeFileSync(GOLDEN, JSON.stringify(golden, null, 1) + '\n');
  console.log('captured ' + Object.keys(golden).join(', ') + ' → ' + GOLDEN);
  process.exit(0);
}

const helper = (() => { const sb = { Logger: { log() {} } }; vm.createContext(sb); load(sb, 'utilities/sportsWeekRecord.js'); return sb.playedClubPhase_; })();
const show = f => JSON.stringify(f);
const A = "A's";

console.log('0. the helper the sites call is the real one');
{
  const sb = proxyBox(['phase07-evening-media/applyStorySeeds.js']);
  check('playedClubPhase_ is defined by sportsWeekRecord.js in the story-seed box (not the proxy stub)',
    Object.prototype.hasOwnProperty.call(sb, 'playedClubPhase_') && /gamePhase/.test(String(sb.playedClubPhase_)));
}

console.log('1. feed-silent: no row this Cycle');
{
  const S = season([]);
  const f = fired(runNight(S));
  check('playedClubPhase_ is \'\'', helper(S) === '', helper(S));
  check('no texture, hook, seed, suffix, vibe, movement, trend, second fast-food pick, packet line or sports city event', SILENT(f), show(f));
}

console.log('2. a playoffs season-state row, WeekRecord none (g = 0)');
{
  const S = season([row(A, 'playoffs', 'season-state', 'none')]);
  const f = fired(runNight(S));
  check('the season word still reads playoffs; the club did not play', S.sportsSeason === 'playoffs' && S.sportsWeek[A].g === 0 && S.sportsWeek[A].gamePhase === '', show(S.sportsWeek[A]));
  check('playedClubPhase_ is \'\'', helper(S) === '');
  check('the same silence as a feed-silent week', SILENT(f), show(f));
}

console.log('3. the A\'s played a playoff game (H:W), no calendar vibe');
{
  const S = season([row(A, 'playoffs', 'game-result', 'H:W')]);
  const f = fired(runNight(S));
  check('gamePhase playoffs, gameDepth 5', S.sportsWeek[A].gamePhase === 'playoffs' && S.sportsWeek[A].gameDepth === 5 && helper(S) === 'playoffs', show(S.sportsWeek[A]));
  check('texture: the three playoff triggers, once each', show(f.texture) === show(['playoff_energy', 'watch_party_crowds', 'playoff_buzz']), show(f.texture));
  check('one PLAYOFFS hook', f.hooks.length === 1 && /^PLAYOFFS:/.test(f.hooks[0]), show(f.hooks));
  check('the postseason seeds, once each', f.seeds.length === 2 && /^Playoff tension/.test(f.seeds[0]) && /^Sports bars and watch parties/.test(f.seeds[1]), show(f.seeds));
  check('broadcast suffix Playoff Special', f.suffix === 'Playoff Special');
  check('vibe game-night', f.vibe === 'game-night', f.vibe);
  check('trend Playoff tension dining; two fast-food picks', /^Playoff tension dining/.test(f.trend) && f.fast === 2, f.trend + ' / ' + f.fast);
  check('one PLAYOFF SEASON packet line', f.packet.length === 1 && /^PLAYOFF SEASON/.test(f.packet[0]), show(f.packet));
  check('city events draw the Playoffs pool (pinned rng: the first four drawn are 3 Playoffs + 1 SportsBase) and carry the season tag',
    show(f.cityPools) === show(['pool:Playoffs', 'pool:Playoffs', 'pool:Playoffs', 'pool:SportsBase']) && f.cityTag, show(f.cityPools));
}

console.log('4. a regular-season game (H:W), then a championship season-state row');
{
  const S = season([row(A, 'regular-season', 'game-result', 'H:W'), row(A, 'championship', 'season-state', '')]);
  const f = fired(runNight(S));
  check('the lens and the season word read championship; the games\' phase is regular-season',
    S.sportsSeason === 'championship' && S.sportsWeek[A].lens === 'championship' && S.sportsWeek[A].gamePhase === 'regular-season' && helper(S) === 'regular-season', show(S.sportsWeek[A]));
  check('no championship texture, hook, seed, suffix, vibe, movement, trend, packet line or Championship pool',
    f.texture.length === 0 && f.hooks.length === 0 && f.suffix === '' && f.vibe !== 'sports-fever' && f.movement !== 'fan-surge' &&
    !/^Championship/.test(f.trend) && f.packet.length === 0 && f.cityPools.length === 0, show(f));
  check('the regular-season week fires its own branch: the in-season seed and the second fast-food pick',
    f.seeds.length === 1 && /^Regular season routines/.test(f.seeds[0]) && f.fast === 2, show(f.seeds) + ' / ' + f.fast);
}

console.log('5. the A\'s played a championship game; the Oaks a preseason game');
{
  const S = season([row(A, 'championship', 'game-result', 'H:W'), row('Oaks', 'preseason', 'game-result', 'A:L')]);
  const f = fired(runNight(S));
  check('playedClubPhase_ is the deeper club\'s: championship', helper(S) === 'championship' && S.sportsWeek.Oaks.gamePhase === 'preseason', show(S.sportsWeek.Oaks.gamePhase));
  check('championship texture, hook, finals seeds, suffix, vibe, movement, trend, packet line',
    show(f.texture) === show(['championship_fever', 'championship_anticipation', 'team_colors_everywhere', 'united_fanbase']) &&
    f.hooks.length === 1 && /^CHAMPIONSHIP:/.test(f.hooks[0]) && f.seeds.length === 3 && /^Championship fever grips/.test(f.seeds[0]) &&
    f.suffix === 'Championship Edition' && f.vibe === 'sports-fever' && f.movement === 'fan-surge' && /^Championship fever dining/.test(f.trend) &&
    f.packet.length === 1 && /^CHAMPIONSHIP SEASON/.test(f.packet[0]), show(f));
  check('city events: the Championship pool at the count floor 5', f.cityPools.length === 5 && f.cityPools.slice(0, 4).every(p => p === 'pool:Championship'), show(f.cityPools));
}

console.log('6. the Maker override: every site byte-identical to the code before this change');
{
  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  for (const word of OVERRIDES) {
    const S = season([row(A, 'regular-season', 'game-result', 'H:W')], { sportsState_Oakland: word });
    const now = runNight(S);
    const diff = Object.keys(golden[word]).filter(k => JSON.stringify(now[k]) !== JSON.stringify(golden[word][k]));
    check('override ' + word + ': playedClubPhase_ returns the declared word, S.sportsWeek is {}', helper(S) === word && show(S.sportsWeek) === '{}');
    check('override ' + word + ': texture, hooks, seeds, nightlife, food, media, packet, city events unchanged',
      diff.length === 0 && Object.keys(golden[word]).length === Object.keys(now).length, 'differ: ' + diff.join(', '));
  }
}

console.log('7. a played post-season game reads as playoffs');
{
  const S = season([row(A, 'post-season', 'game-result', 'A:W')]);
  const f = fired(runNight(S));
  check('gamePhase post-season (depth 5); playedClubPhase_ playoffs', S.sportsWeek[A].gamePhase === 'post-season' && S.sportsWeek[A].gameDepth === 5 && helper(S) === 'playoffs');
  check('every playoffs branch fires: texture, hook, seeds, suffix, vibe, trend, packet, Playoffs pool',
    f.texture.length === 3 && f.texture[0] === 'playoff_energy' && f.hooks.length === 1 && f.seeds.length === 2 && f.suffix === 'Playoff Special' &&
    f.vibe === 'game-night' && /^Playoff tension/.test(f.trend) && f.packet.length === 1 && f.cityPools[0] === 'pool:Playoffs', show(f));
}

console.log('8. a played late-season game');
{
  const S = season([row(A, 'late-season', 'game-result', 'H:L')]);
  const f = fired(runNight(S));
  check('playedClubPhase_ late-season', helper(S) === 'late-season');
  check('texture pennant race + chatter, the late-season hook and seed, the SportsBase pool',
    show(f.texture) === show(['pennant_race', 'sports_chatter']) && f.hooks.length === 1 && /^Late season intensity/.test(f.hooks[0]) &&
    f.seeds.length === 1 && /^Late-season push/.test(f.seeds[0]) && f.cityPools.slice(0, 3).every(p => p === 'pool:SportsBase') && f.cityPools.length === 3, show(f));
  check('no playoff or championship prose', f.suffix === '' && f.packet.length === 0 && f.vibe !== 'game-night' && f.vibe !== 'sports-fever', show(f));
}

console.log('9. a played playoff game on a First Friday');
{
  const S = season([row(A, 'playoffs', 'game-result', 'H:W')]);
  const f = fired(runNight(S, { isFirstFriday: true }));
  check('the calendar vibe holds: art-scene', f.vibe === 'art-scene', f.vibe);
  check('texture and hook still fire', f.texture.indexOf('playoff_energy') >= 0 && f.hooks.length === 1 && /^PLAYOFFS:/.test(f.hooks[0]), show(f));
}

console.log('10. a marked game row with a blank SeasonType');
{
  const S = season([row(A, '', 'game-result', 'H:W'), row(A, 'playoffs', 'season-state', '')]);
  const f = fired(runNight(S));
  check('the club played, with no games\' phase: gamePhase \'\', gameDepth 0', S.sportsWeek[A].g === 1 && S.sportsWeek[A].gamePhase === '' && S.sportsWeek[A].gameDepth === 0, show(S.sportsWeek[A]));
  check('playedClubPhase_ \'\' while the season word reads playoffs', helper(S) === '' && S.sportsSeason === 'playoffs');
  check('silent', SILENT(f), show(f));
}

console.log('11. a marked regular-season game, then an unmarked championship game-result row');
{
  const S = season([row(A, 'regular-season', 'game-result', 'H:W'), row(A, 'championship', 'game-result', '')]);
  const f = fired(runNight(S));
  check('the unmarked row neither plays nor sets the phase: regular-season', S.sportsWeek[A].g === 1 && S.sportsWeek[A].gamePhase === 'regular-season' && helper(S) === 'regular-season', show(S.sportsWeek[A]));
  check('no championship prose', f.texture.length === 0 && f.hooks.length === 0 && f.suffix === '' && f.vibe !== 'sports-fever' && f.cityPools.length === 0, show(f));
}

console.log('12. folded game rows: the deepest marked phase');
{
  const S = season([row(A, 'late-season', 'game-result', 'H:W'), row(A, 'playoffs', 'game-result', 'A:W')]);
  check('two marked rows fold into one week (g 2); the phase is the deeper row\'s', S.sportsWeek[A].g === 2 && S.sportsWeek[A].gamePhase === 'playoffs' && helper(S) === 'playoffs', show(S.sportsWeek[A]));
}

console.log('13. pre-flight: a game-result row whose club has no WeekRecord mark');
{
  const { unmarkedGameRows } = require('./preflightInputCheck');
  const sv = { Logger: { log() {} } }; vm.createContext(sv); load(sv, 'phase02-world-state/applySportsSeason.js');
  const teamOf = sv.normalizeOaklandFeedTeam_;
  const R = (t, ev, wr) => ({ TeamsUsed: t, EventType: ev, WeekRecord: wr });
  const blankAs = R(A, 'game-result', ''), markedAs = R(A, 'game-result', 'H:W'), trailing = R(A, 'game-result', '');
  check('an A\'s game row with no mark that Cycle is named', show(unmarkedGameRows([blankAs], teamOf)) === show([blankAs]));
  check('a trailing blank game row beside a marked one is not', unmarkedGameRows([markedAs, trailing], teamOf).length === 0);
  const none = R('Oaks', 'season-state', 'none'), oaksGame = R('Oaks', 'game-result', '');
  check('a `none` week is no mark: the Oaks game row is named', show(unmarkedGameRows([none, oaksGame], teamOf)) === show([oaksGame]));
  check('a club that is not the A\'s or the Oaks is never named', unmarkedGameRows([R('Warriors', 'game-result', '')], teamOf).length === 0);
  check('the pre-flight step calls it and words the warning', /unmarkedGameRows\(rows, sv\.normalizeOaklandFeedTeam_\)/.test(read('scripts/preflightInputCheck.js')) &&
    /this game counts as no game: game night, the night's sports prose and the ECL stay silent/.test(read('scripts/preflightInputCheck.js')));
}

console.log('14. the Maker override runs the Task 4 and Task 6 code (engine.387 review fold, agy F3)');
{
  // The override is built by the real applySportsSeason_ (S.sportsWeek {}). Each site below runs its engine.387 code:
  // same house (eveningMovedIds_ / eveningSameHouseDraw_ / the sighting's moved-first gate), UNDOCKED on the slate,
  // a quiet holiday on a First Friday. Game night under the override: gameNightFans.test.js item 25.
  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const S = season([row(A, 'regular-season', 'game-result', 'H:W')], { sportsState_Oakland: 'playoffs' });
  check('fixture: the override declares playoffs, S.sportsWeek {}', S.sportsAtmosphereEnabled === true && S.sportsSeason === 'playoffs' && show(S.sportsWeek) === '{}');
  // Task 4: the moved ids under the override are none (no club played, so no bar moved and no lift); with no dial
  // key on ctx.config, any read of eveningSameHouseSlots would throw
  {
    const sb = box(['phase07-evening-media/buildEveningFood.js', 'phase07-evening-media/buildNightLife.js', 'utilities/utilityFunctions.js', 'phase07-evening-media/buildEveningFamous.js'],
      { decayCulturalFame_: () => {}, registerCulturalEntity_: () => {}, culturalStatusByPop_: () => ({}), hoodNamesWithScene_: () => HOODS.slice(), recordRipple_: () => true });
    check('eveningMovedIds_ is null on the override week', sb.eveningMovedIds_(world(S)) === null);
    const CL = [['Name', 'RoleType', 'FameCategory', 'Status', 'UniverseLinks', 'Neighborhood']];
    for (let i = 0; i < 6; i++) CL.push(['Star ' + i, 'Actor', 'actor', 'Active', '', HOODS[i % HOODS.length]]);
    let i = 0;
    // engine.391: the night draw's keys at neutral (this case is about the same-house dial, which stays absent)
    const ctx = { rng: () => ((++i * 0.37) % 1), config: { famousFameTilt: 0, famousPilotWeight: 0, famousCountMode: 'ladder' }, ledger: { headers: ['POPID', 'Neighborhood', 'Status'], rows: [] },
      ss: { getSheetByName: n => n === 'Business_Ledger' ? { getLastRow: () => BL.length, getDataRange: () => ({ getValues: () => BL }) }
        : n === 'Cultural_Ledger' ? { getLastRow: () => CL.length, getDataRange: () => ({ getValues: () => CL }) } : null }, summary: world(S) };
    let err = '';
    try { sb.buildNightlife_(ctx); sb.buildEveningFood_(ctx); sb.buildEveningFamous_(ctx); } catch (e) { err = e.message; }
    const marked = [].concat(ctx.summary.nightlife ? ctx.summary.nightlife.spotDetails || [] : [], ctx.summary.eveningFood ? ctx.summary.eveningFood.restaurantDetails || [] : [],
      (ctx.summary.famousSightings || []).map(f => f.venue || {})).filter(p => p && p.gameWeek);
    check('night, food and sightings run with no dial key and mark no place gameWeek', !err && (ctx.summary.famousSightings || []).length > 0 && marked.length === 0, err || show(marked));
    check('nightlife and food equal the override golden (the code before engine.387 Task 2)',
      show(ctx.summary.nightlife) === show(golden.playoffs.nightlife) && show(ctx.summary.eveningFood) === show(golden.playoffs.food));
  }
  // Task 6: UNDOCKED airs in an override week; at dial 0 the slate is the golden's, at dial 1 UNDOCKED leads it
  {
    const aired = [{ popId: 'POP-P1', holder: 'Ada Pilot', targetCycle: CYCLE }];
    const run = cfg => { const sb = box(['utilities/utilityFunctions.js', 'phase07-evening-media/buildEveningMedia.js']);
      const ctx = { rng: () => 0.5, config: cfg, summary: world(S, { streamingTrend: 'documentary run', undockedFeedEntries: aired }) };
      sb.buildEveningMedia_(ctx); return copy(ctx.summary.eveningMedia); };
    const off = run({ eveningUndockedOnTv: 0 }), on = run({ eveningUndockedOnTv: 1 });
    check('dial 0: the whole evening media equals the override golden', show(off) === show(golden.playoffs.media), show(off.tv));
    check('dial 1: UNDOCKED leads the slate, the golden\'s titles follow, the rest unchanged',
      on.tv[0] === 'UNDOCKED' && show(on.tv.slice(1)) === show(golden.playoffs.media.tv) &&
      show(Object.assign({}, on, { tv: null })) === show(Object.assign({}, golden.playoffs.media, { tv: null })), show(on.tv));
  }
  // Task 6: a quiet holiday on a First Friday in an override week — its own list first, no season / clear / perfect
  {
    const quiet = { holiday: 'SummerSolstice', holidayPriority: 'minor', isFirstFriday: true, cycleOfYear: 26, weatherMood: { perfectWeather: true } };
    const bad = [];
    for (const r of [0, 0.5, 0.999]) {
      const sb = box(['phase01-config/canonNeighborhoodLoader.js', 'phase04-events/buildCityEvents.js'], { recordRipple_: () => true });
      const ctx = { rng: () => r, config: {}, ss: { getSheetByName: () => null }, summary: world(S, quiet) };
      sb.buildCityEvents_(ctx);
      const ev = ctx.summary.cityEventDetails || [];
      const tags = [].concat(...ev.map(e => e.tags || []));
      if (!ev.length || !(ev[0].tags || []).includes('pool:SummerSolstice') || tags.some(t => t === 'source:season' || t === 'weather:clear' || t === 'mood:perfect')) bad.push([r, ev.map(e => e.name)]);
    }
    check('the first city event is the Summer Solstice\'s own; no season, clear or perfect event (rng 0, 0.5, 0.999)', bad.length === 0, show(bad));
  }
}

console.log('\n' + passed + '/' + (passed + failed) + ' passed');
process.exit(failed ? 1 : 0);
