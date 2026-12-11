#!/usr/bin/env node
'use strict';

/**
 * engine.394 Task 1 — a `question` row is the builder's private word to one citizen (engine.338); the night never
 * hears it. The real buildEveningSportsAndStreaming_ (S.eveningSports, S.eveningSportsDetails) and the real
 * buildEveningMedia_ (TV slate names, club flags) run on a feed whose question rows carry a filled StoryAngle
 * (the live C116-C119 shape), a blank one (Notes would be promoted), EventType game-result, and a name list.
 * Also: NamesUsed splits at a comma outside brackets (the wake's rule). The game-night pickers
 * (generateCitizensEvents, runHouseholdEngine) are proven on the bench fire.
 * Run: node scripts/engine394QuestionOffTheNight.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

function sandbox() {
  const sb = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: ctx => ctx.rng };
  vm.createContext(sb);
  ['utilities/setupSportsFeedValidation.js', 'utilities/sportsWeekRecord.js', 'utilities/utilityFunctions.js',
    'phase07-evening-media/sportsStreaming.js', 'phase07-evening-media/buildEveningMedia.js']
    .forEach(f => vm.runInContext(read(f), sb, { filename: f }));
  return sb;
}

const Q_FILLED = { cycle: 120, teamsUsed: "A's", eventType: 'rumor', eventTrigger: 'question', namesUsed: 'Leo Valdez (C), Jose Colon (C)',
  storyAngle: "Why would the A's want Leo Valdez when they have Jose Colon?", notes: 'Leo Valdez, the 99 overall catcher, is being linked.' };
const Q_BLANK = { cycle: 120, teamsUsed: 'Oaks', eventType: 'game-result', eventTrigger: 'question', namesUsed: 'Wilson Shepard (Coach)',
  storyAngle: '', notes: 'Does Ty Jerome move into the starting five?', streak: 'L1', playerMood: 'frustrated' };
const PUB = { cycle: 120, teamsUsed: 'Oaks', eventType: 'game-result', eventTrigger: 'big-win', namesUsed: 'Elias Varek (Owner, Civis Systems), Austin Reaves (SG)',
  storyAngle: 'Austin Reaves scores 38 and the Oaks come back in Utah', notes: 'Oaks 128 - Jazz 120', streak: 'W4', playerMood: 'confident' };

function night(entries) {
  const sb = sandbox();
  let i = 0;
  const S = { cycleId: 120, season: 'Fall', weather: { type: 'clear', impact: 1 }, weatherMood: {}, worldEvents: [],
    cityDynamics: { sentiment: 0, culturalActivity: 1, communityEngagement: 1 }, economicMood: 50, holiday: 'none', holidayPriority: 'none',
    isFirstFriday: false, isCreationDay: false, sportsSeason: 'early-season', sportsWeek: {}, nightlife: { vibe: 'steady', spotDetails: [] },
    eveningFood: {}, famousSightings: [], sportsFeedEntries: entries };
  const ctx = { rng: () => ((++i * 0.37) % 1), config: {}, summary: S };
  sb.buildEveningSportsAndStreaming_(ctx);
  // every name show the slate could pick: run the media builder over many rng seeds
  const shows = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    let k = seed;
    const c2 = { rng: () => ((++k * 0.6180339887) % 1), config: {}, summary: Object.assign({}, S) };
    sb.buildEveningMedia_(c2);
    (c2.summary.eveningMedia.tv || []).forEach(t => shows.add(t));
  }
  return { sports: S.eveningSports, details: S.eveningSportsDetails, shows: Array.from(shows), sb };
}

const Q_WORDS = /Leo Valdez|Jose Colon|Why would the A's|Ty Jerome move|Wilson Shepard/;

console.log('1. the helper');
{
  const sb = sandbox();
  check('question is citizen-only; big-win and blank are not', sb.isCitizenOnlyFeedEntry_(Q_FILLED) && !sb.isCitizenOnlyFeedEntry_(PUB) && !sb.isCitizenOnlyFeedEntry_({}));
  check('case and spaces as typed', sb.isCitizenOnlyFeedEntry_({ eventTrigger: ' Question ' }));
  const pub = sb.publicSportsFeedEntries_([Q_FILLED, PUB, Q_BLANK]);
  check('public list keeps feed order and drops only the question rows', pub.length === 1 && pub[0] === PUB);
}

console.log('2. question rows with the public row: the night hears only the public row');
{
  const n = night([Q_FILLED, Q_BLANK, PUB]);
  check('S.eveningSports carries the public angle', /Austin Reaves scores 38/.test(n.sports), n.sports);
  check('no question StoryAngle or Notes in S.eveningSports', !Q_WORDS.test(n.sports), n.sports);
  check('S.eveningSportsDetails is the public row', n.details === PUB);
  check('no question-row name on any slate', !n.shows.some(t => Q_WORDS.test(t)), JSON.stringify(n.shows.filter(t => Q_WORDS.test(t))));
}

console.log('3. a Cycle with only question rows: the night is quiet');
{
  const n = night([Q_FILLED, Q_BLANK]);
  check('S.eveningSports is (none)', n.sports === '(none)', n.sports);
  check('S.eveningSportsDetails is null', n.details === null);
  check('no question-row name on any slate', !n.shows.some(t => Q_WORDS.test(t)));
  const CLUB_SHOW = /A's Sports Central|A's Dynasty|Jack London Ballpark|Oakland Baseball Tonight|A's Franchise|Inside the A's|Paulson Era|A's Prospect|Coliseum to Jack London|Oakland Basketball Tonight|Hardwood Stories|NBA Oakland|Court Culture|Expansion Draft|Building a Franchise/;
  check('no club show from a question row\'s TeamsUsed (agy F3.2)', !n.shows.some(t => CLUB_SHOW.test(t)), JSON.stringify(n.shows.filter(t => CLUB_SHOW.test(t))));
}

console.log('3b. a question row last in the feed is never the night\'s details (agy F3.1)');
{
  const n = night([PUB, Q_FILLED]);
  check('S.eveningSportsDetails is the public row', n.details === PUB, n.details && n.details.storyAngle);
}

console.log('3c. the week fold: a trailing question row typed game-result does not set lastGameRun (agy F1)');
{
  const wsb = { Logger: { log() {} }, console };
  vm.createContext(wsb);
  ['utilities/setupSportsFeedValidation.js', 'utilities/sportsWeekRecord.js', 'phase02-world-state/applySportsSeason.js']
    .forEach(f => vm.runInContext(read(f), wsb, { filename: f }));
  const G = Object.assign({}, PUB, { seasonType: 'early-season', weekGames: 1, weekRecord: 'A:W', streak: 'W4' });
  const Q = Object.assign({}, Q_BLANK, { seasonType: 'early-season' });   // game-result, Streak L1
  const wk = wsb.deriveSportsWeekFromFeed_([G, Q], {}, 120);
  const r = wk.Oaks && wk.Oaks.lastGameRun;
  check('Oaks lastGameRun is the real game row\'s W4', !!r && r.dir === 'W' && r.n === 4, JSON.stringify(r));
}

console.log('4. a bracketed name is one person on the slate');
{
  const n = night([PUB]);
  const named = n.shows.filter(t => /Varek|Civis/.test(t));
  check('some seed features Elias Varek (fixture sanity)', named.length > 0, JSON.stringify(n.shows));
  check('never "Elias Varek (Owner" or "Civis Systems)" alone', named.every(t => /Elias Varek \(Owner, Civis Systems\)/.test(t)), JSON.stringify(named));
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
