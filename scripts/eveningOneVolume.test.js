#!/usr/bin/env node
'use strict';

/**
 * engine.387 Task 1 — one volume, one stream.
 * The night's real Phase 7 builders run in order (Nightlife → Sports+streaming → EveningMedia → CitySystems) in one
 * sandbox; then the real media feedback runs on what they left.
 *   1. After CitySystems, S.nightlifeVolume is still the nightlife object's own number (CitySystems kept its score local).
 *   2. S.eveningMedia.streaming is S.streamingTrend, on every seed.
 *   3. runMediaFeedbackEngine_ reads that one stream: a `breaking-news loop` trend adds the 0.05 anxiety step.
 *   4. The vibe line tests only vibes buildNightLife.js sets.
 * Run: node scripts/eveningOneVolume.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const load = (sb, rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
const src = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

const G = require('./fixtures/hood-geography.json');
const SC = require('./fixtures/hood-scenes.json').scenes;
const HOODS = Object.keys(G.zone);
function mapSheet() {
  const header = ['Neighborhood', 'CoreSimRank', 'ChildAreas', 'WeatherZone', 'Adjacent', 'AttentionWeight', 'EmployerCharacter', 'Scenes'];
  return [header].concat(HOODS.map((h, i) => [h, i + 1, '', G.zone[h], G.adjacent[h], G.attention[h], G.character[h], SC[h]]));
}
const BL = [['BIZ_ID', 'Name', 'Neighborhood', 'Sector'],
  ['BIZ-1', 'Harbor Tap', 'Jack London', 'Bar / nightlife'], ['BIZ-2', 'Uptown Lounge', 'Uptown', 'Lounge'],
  ['BIZ-3', 'Grand Supper', 'Grand Lake', 'Restaurant'], ['BIZ-4', 'Corner Fry', 'Downtown', 'Fast Food']];

function night(seed, over) {
  const sb = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: ctx => ctx.rng };
  vm.createContext(sb);
  for (const rel of ['utilities/sportsWeekRecord.js', 'phase01-config/canonNeighborhoodLoader.js', 'utilities/utilityFunctions.js', 'phase06-analysis/economicRippleEngine.js',
    'phase07-evening-media/buildEveningFood.js', 'phase07-evening-media/buildNightLife.js', 'phase07-evening-media/sportsStreaming.js',
    'phase07-evening-media/buildEveningMedia.js', 'phase07-evening-media/cityEveningSystems.js']) load(sb, rel);
  let i = 0;
  const ctx = { rng: () => ((++i * seed) % 1), config: {},
    ss: { getSheetByName: n => n === 'Neighborhood_Map' ? { getDataRange: () => ({ getValues: () => mapSheet() }), getLastRow: () => HOODS.length + 1 }
      : n === 'Business_Ledger' ? { getLastRow: () => BL.length, getDataRange: () => ({ getValues: () => BL }) } : null },
    summary: Object.assign({ cycleId: 120, season: 'Fall', weather: { type: 'clear', impact: 1 }, weatherMood: {}, worldEvents: [],
      cityDynamics: { sentiment: 0, publicSpaces: 1, traffic: 1, culturalActivity: 1, communityEngagement: 1 }, economicMood: 50,
      holiday: 'none', holidayPriority: 'none', sportsSeason: 'off-season', sportsCity: { band: 'quiet' }, sportsFeedEntries: [],
      // three city events: CitySystems' own score counts them (+3); the nightlife number does not
      cityEvents: ['A', 'B', 'C'], cityEventDetails: [{ name: 'A', neighborhood: 'Uptown' }, { name: 'B', neighborhood: 'Downtown' }, { name: 'C', neighborhood: 'Fruitvale' }] }, over || {}) };
  sb.loadCanonNeighborhoods_(ctx);
  sb.buildNightlife_(ctx);
  sb.buildEveningSportsAndStreaming_(ctx);
  sb.buildEveningMedia_(ctx);
  sb.buildCityEveningSystems_(ctx);
  return ctx.summary;
}

console.log('1. one volume: CitySystems keeps its score local');
{
  let differed = 0, held = 0;
  const seeds = [0.13, 0.37, 0.61, 0.83, 0.97];
  for (const seed of seeds) {
    const S = night(seed);
    if (S.eveningSystemsCalendarContext.volumeScore !== S.nightlife.volume) differed++;
    if (S.nightlifeVolume === S.nightlife.volume) held++;
  }
  // the fixture must be a night where the two numbers differ, or the check below proves nothing
  check('the fixture is a night where CitySystems\' score and the nightlife number differ', differed === seeds.length, differed + '/' + seeds.length);
  check('after CitySystems, S.nightlifeVolume === S.nightlife.volume on every seed', held === seeds.length, held + '/' + seeds.length);
  const S = night(0.37);
  check('CitySystems still keeps its own score on volumeScore (the crowd map reads it)', typeof S.eveningSystemsCalendarContext.volumeScore === 'number' && S.eveningSystemsCalendarContext.volumeScore >= 7,
    String(S.eveningSystemsCalendarContext.volumeScore));
  check('the source writes S.nightlifeVolume once in Phase 7, in buildNightLife.js',
    !/S\.nightlifeVolume\s*=/.test(src('phase07-evening-media/cityEveningSystems.js')) && (src('phase07-evening-media/buildNightLife.js').match(/S\.nightlifeVolume\s*=/g) || []).length === 1);
}

console.log('2. one stream: EveningMedia carries S.streamingTrend');
{
  const seeds = [0.11, 0.29, 0.47, 0.71, 0.89, 0.53];
  const nights = seeds.map(s => night(s)).concat(seeds.map(s => night(s, { worldEvents: [1, 2, 3], economicMood: 30, weatherMood: { primaryMood: 'cozy' } })))
    .concat([night(0.41, { holiday: 'Halloween', holidayPriority: 'major' }), night(0.43, { isFirstFriday: true })]);
  const bad = nights.filter(S => S.eveningMedia.streaming !== S.streamingTrend);
  check('S.eveningMedia.streaming === S.streamingTrend on every night (plain, chaos/budget/cozy, holiday, First Friday)', bad.length === 0 && nights.every(S => S.streamingTrend),
    JSON.stringify(bad.map(S => [S.eveningMedia.streaming, S.streamingTrend])));
  const S = night(0.5);
  delete S.streamingTrend;
  const sb = { Logger: { log() {} }, Math, JSON, safeRand_: ctx => ctx.rng, pickRandom_: (a, r) => a[Math.floor(r() * a.length)] };
  vm.createContext(sb); load(sb, 'utilities/sportsWeekRecord.js'); load(sb, 'phase07-evening-media/buildEveningMedia.js');
  const c = { rng: () => 0.5, summary: S }; sb.buildEveningMedia_(c);
  check('a Cycle whose streaming step wrote nothing carries the producer\'s own "(none)"', c.summary.eveningMedia.streaming === '(none)', c.summary.eveningMedia.streaming);
}

console.log('3. media feedback reads the one stream');
{
  function feedback(trend) {
    const S = night(0.5);
    S.streamingTrend = trend;
    const m = { Logger: { log() {} }, Math, JSON, safeRand_: ctx => ctx.rng, pickRandom_: (a, r) => a[Math.floor(r() * a.length)] };
    vm.createContext(m); load(m, 'utilities/sportsWeekRecord.js'); load(m, 'phase07-evening-media/buildEveningMedia.js');
    m.buildEveningMedia_({ rng: () => 0.5, summary: S });
    const sb = { Logger: { log() {} }, safeRand_: () => () => 0.5, hoodNamesWithScene_: () => [],
      ctx: { config: { cycleCount: 120 }, ss: { getSheetByName: () => null }, writeIntents: [],
        summary: Object.assign(S, { cycleId: 120, month: 10, worldEvents: [], citizenEvents: [], neighborhoodState: {}, eventArcs: [], cityDynamics: { sentiment: 0 } }) } };
    vm.createContext(sb);
    for (const rel of ['phase06-analysis/applyShockMonitor.js', 'phase07-evening-media/mediaFeedbackEngine.js']) load(sb, rel);
    sb.runMediaFeedbackEngine_(sb.ctx);
    return sb.ctx.summary.mediaEffects;
  }
  const anxious = feedback('breaking-news loop');
  const plain = feedback('documentary run');
  check('a breaking-news loop trend reads anxious', anxious.coverageProfile.streamingMood === 'anxious', JSON.stringify(anxious.coverageProfile));
  check('and adds the 0.05 anxiety step over a plain trend', Math.abs((anxious.anxietyFactor - plain.anxietyFactor) - 0.05) < 1e-9,
    anxious.anxietyFactor + ' vs ' + plain.anxietyFactor);
  const comfort = feedback('comfort-TV marathon');
  check('a comfort-TV marathon trend reads relaxed', comfort.coverageProfile.streamingMood === 'relaxed', JSON.stringify(comfort.coverageProfile));
}

console.log('4. the vibe line tests only vibes the night sets');
{
  const g = src('phase05-citizens/generateCitizensEvents.js');
  const start = g.indexOf('function previousEveningPool_(');
  let i = g.indexOf('{', start), depth = 0, end = -1;
  for (; i < g.length; i++) { if (g[i] === '{') depth++; else if (g[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } } }
  const fnSrc = g.slice(start, end);
  const pool = vibe => new Function('S', 'makeEntry', fnSrc + '\nreturn previousEveningPool_;')({ previousEvening: { nightlifeVibe: vibe } },
    (text, tags) => ({ text, tags }))('Temescal', 1.0, 'Ada', 'Temescal', false).filter(e => e.tags.indexOf('evening:vibe') >= 0).map(e => e.text);
  const ELECTRIC = 'someone mentioned last night felt electric downtown', LOWKEY = 'heard folks kept things low-key last night';
  check('lively and celebratory still give the electric line; cozy the low-key line',
    pool('lively')[0] === ELECTRIC && pool('celebratory')[0] === ELECTRIC && pool('cozy')[0] === LOWKEY);
  check('electric and pub-crawl (never set) give no vibe line', pool('electric').length === 0 && pool('pub-crawl').length === 0,
    JSON.stringify([pool('electric'), pool('pub-crawl')]));
  const nl = src('phase07-evening-media/buildNightLife.js');
  const set = (nl.match(/vibe = "([a-z-]+)"/g) || []).map(s => s.slice(8, -1));
  const ref = nl.slice(nl.indexOf(' * VIBES'), nl.indexOf(' * VIBES') + 900).split('\n').filter(l => /^ \* - /.test(l)).map(l => l.replace(/^ \* - ([a-z-]+).*$/, '$1'));
  check('the reference comment lists exactly the vibes the function sets', set.length === 13 && JSON.stringify(ref) === JSON.stringify(set), JSON.stringify({ set, ref }));
}

console.log('5. "(none)" is no stream at every reader that prints it');
{
  // the story seed (applyStorySeeds_ reads a dozen optional helpers; unknown globals answer undefined)
  function seeds(streaming) {
    const real = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN, parseFloat, parseInt,
      Utilities: { getUuid: (() => { let u = 0; return () => 'uuid-' + (++u); })() }, safeRand_: ctx => ctx.rng };
    const sb = new Proxy(real, { has: () => true, get: (t, k) => (k in t) ? t[k] : (typeof k === 'symbol' ? undefined : function () { return undefined; }) });
    vm.createContext(sb);
    for (const rel of ['utilities/sportsWeekRecord.js', 'phase07-evening-media/applyStorySeeds.js']) vm.runInContext(src(rel), sb, { filename: rel });
    const ctx = { ss: null, config: {}, rng: () => 0.6, ledger: null, summary: { cycleId: 120, season: 'Fall', holiday: 'none', weather: { type: 'clear' },
      worldEvents: [], citizenEvents: [], storySeeds: [], eventArcs: [], cityDynamics: {}, eveningMedia: { streaming } } };
    real.applyStorySeeds_(ctx);
    return (ctx.summary.storySeeds || []).map(x => x.text).filter(t => /^\[TREND\] City is streaming/.test(t));
  }
  check('story seed: a real stream gives the [TREND] seed', seeds('documentary run').length === 1 && /documentary run$/.test(seeds('documentary run')[0]));
  check('story seed: "(none)" gives no "City is streaming: (none)" seed', seeds('(none)').length === 0, JSON.stringify(seeds('(none)')));
  // the carried stream, next Cycle's last-night line
  const g = src('phase05-citizens/generateCitizensEvents.js');
  const start = g.indexOf('function previousEveningPool_(');
  let i = g.indexOf('{', start), depth = 0, end = -1;
  for (; i < g.length; i++) { if (g[i] === '{') depth++; else if (g[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } } }
  const fnSrc = g.slice(start, end);
  const lines = trend => new Function('S', 'makeEntry', fnSrc + '\nreturn previousEveningPool_;')({ previousEvening: { streamingTrend: trend } },
    (text, tags) => ({ text, tags }))('Temescal', 1.0, 'Ada', 'Temescal', false).filter(e => e.tags.indexOf('evening:streaming') >= 0).map(e => e.text);
  check('last-night line: a carried stream is talked about', lines('documentary run').length === 1);
  check('last-night line: a carried "(none)" gives no "conversation about (none)" line', lines('(none)').length === 0, JSON.stringify(lines('(none)')));
  // the world summary's line (Celeste and the evening slice read it)
  const { emitEveningTexture } = require('./buildWorldSummary');
  const wsLine = streaming => emitEveningTexture({ Cycle: 120, EveningMedia: JSON.stringify({ tv: [], movies: [], streaming }), EveningFood: '{}', NightLife: '{}' })
    .filter(l => /^- \*\*Streaming trend:\*\*/.test(l))[0];
  check('world summary: a real stream prints', wsLine('documentary run') === '- **Streaming trend:** documentary run', wsLine('documentary run'));
  check('world summary: "(none)" prints as no value', wsLine('(none)') === '- **Streaming trend:** —', wsLine('(none)'));
}

console.log('\n' + passed + '/' + (passed + failed) + ' passed');
process.exit(failed ? 1 : 0);
