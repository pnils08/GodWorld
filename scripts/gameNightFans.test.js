#!/usr/bin/env node
/**
 * gameNightFans.test.js — engine.331: the city's game-night lines (generateCitizensEvents_) read the
 * week's hotCold for the game row's own team — a streak night only in a hot week, a skid night only in
 * a cold week (builder 2026-11-06). Bench fires draw these lines by chance, so the path is proven here.
 * Loader pattern from citizensEventsFame.t3.test.js; synthetic citizens, no sheet reads or writes.
 *
 * Run: node scripts/gameNightFans.test.js
 */
const fs = require('fs');
const path = require('path');

global.nudgesForEvent_ = require('../utilities/citizenDialMap.js').nudgesForEvent_;
global.baseTag_ = require('../utilities/citizenDialMap.js').baseTag_;
global.Logger = { log() {} };
const C = require('../utilities/compressLifeHistory.js');
global.getCitizenDialBands_ = () => null;
global.hoodTexturePool_ = (ctx, hood, byLabel, bespoke) => (bespoke && bespoke[hood] ? bespoke[hood].slice() : []);
global.getGriefConfig_ = C.getGriefConfig_;
global.activeGriefFromRegisters_ = C.activeGriefFromRegisters_;
global.Utilities = { formatDate: () => 'STAMP' };
global.Session = { getScriptTimeZone: () => 'UTC' };
// codex re-review F2: capture the game-night Ripple each run writes
const ripples = [];
global.recordRipple_ = (ctx, r) => { ripples.push(r); return true; };
global.inWorldStamp_ = (ctx) => 'C' + ((ctx && ctx.config && ctx.config.cycleCount) || 0);
// the real bucket and the real team normalizer, as Apps Script's one global scope has them
const read = (f) => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
global.gameNightBucket_ = new Function(read('phase05-citizens/applyGameNightMoments.js') + '\nreturn gameNightBucket_;')();
global.normalizeOaklandFeedTeam_ = new Function(read('phase02-world-state/applySportsSeason.js') + '\nreturn normalizeOaklandFeedTeam_;')();

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const src = read('utilities/workLines.js') + read('utilities/unemployment.js') + read('phase05-citizens/generateCitizensEvents.js'); // engine.390
const simYearSrc_ = () => { const s = read('phase01-config/advanceSimulationCalendar.js'); return s.match(/function simYearFromCycle_[\s\S]*?\n}\n/)[0] + s.match(/function simYearOf_[\s\S]*?\n}\n/)[0]; };
const generateCitizensEvents_ = new Function(read('utilities/sportsWeekRecord.js') + simYearSrc_() + src + '\nreturn generateCitizensEvents_;')();

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}
const HEADERS = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'LifeHistory', 'LastUpdated',
  'Neighborhood', 'BirthYear', 'Occupation', 'TierRole', 'Type', 'TraitProfile', 'UsageCount'];
const makeRow = (popId) => [popId, 'Test', popId, 3, 'ENGINE', '', '', 'Temescal', 1990, 'teacher', '', '', '', 0];

// exact fan pool texts (generateCitizensEvents.js gnTexts)
const STREAK = ['heard strangers at the bus stop talking streak numbers like family business',
  'wore the cap on the morning walk and got three nods before the first coffee',
  'watched the kids on the corner re-enact the play twice, arguing the call both times'];
const SKID = ['heard the bus stop arguing over who to blame for the skid', 'left the cap at home for the first time in weeks',
  'watched another loss with the patience wearing thin'];
const WIN = ["watched the finish from a packed bar and walked home in a crowd that didn't want to disperse",
  'heard the block erupt through an open window when the final play landed',
  'caught the recap at the counter this morning and stayed for the second retelling'];
const LOSS = ['watched the bar go quiet before the finish and settle the tab early', 'turned the game off before the end and told nobody',
  'avoided the score all morning and got told anyway, twice'];

function night(n, entry, weeks) {
  const feed = Array.isArray(entry) ? entry : [entry];
  const lines = [];
  for (let i = 0; i < n; i++) {
    const rows = [makeRow('POP-N' + i)];
    const ctx = { now: new Date(0), rng: mulberry32(i + 31), config: { griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.80,
        griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35, gcSurfaceChance: 0.06, hoodFloorSurfaceQuota: 0 },
      ss: { getSheetByName: () => null },
      summary: { cycleId: 120, season: 'Summer', economicMood: 50, sportsFeedEntries: feed, sportsWeek: weeks,
        sportsSentimentBoost: 0.05, sportsAftermath: { total: 0 } },
      ledger: { headers: HEADERS.slice(), rows, dirty: false } };
    generateCitizensEvents_(ctx);
    for (const ln of String(rows[0][HEADERS.indexOf('LifeHistory')] || '').split('\n')) if (ln) lines.push(ln);
  }
  const has = (set) => lines.filter((ln) => set.some((t) => ln.indexOf(t) >= 0)).length;
  const night = lines.filter((ln) => [].concat(STREAK, SKID, WIN, LOSS).some((t) => ln.indexOf(t) >= 0));
  return { streak: has(STREAK), skid: has(SKID), win: has(WIN), loss: has(LOSS),
    up: night.filter((ln) => /\[Sports-Fandom-Up-S\]/.test(ln)).length, down: night.filter((ln) => /\[Sports-Fandom-Down-S\]/.test(ln)).length };
}

console.log('engine.331 — the city reads the week\'s hot/cold on game night');
const game = (team, streak) => ({ eventType: 'game-result', teamsUsed: team, streak });
const hot = night(1500, game('Oaks', 'W5'), { Oaks: { g: 2, hotCold: 'hot' } });
assert('1 a hot week draws the streak lines and no plain-win lines', hot.streak > 0 && hot.win === 0, JSON.stringify(hot));
const under = night(1500, game('Oaks', 'W4'), { Oaks: { g: 2, hotCold: '' } });
assert('2 W4 under the bar draws plain-win lines, no streak lines (the old W4 literal is gone)', under.win > 0 && under.streak === 0, JSON.stringify(under));
const cold = night(1500, game("A's", 'L5'), { "A's": { g: 2, hotCold: 'cold' } });
assert('3 a cold week draws the skid lines and no plain-loss lines', cold.skid > 0 && cold.loss === 0, JSON.stringify(cold));
const other = night(1500, game("A's", 'W5'), { "A's": { g: 2, hotCold: '' }, Oaks: { g: 2, hotCold: 'hot' } });
assert('4 the row\'s own team decides — the Oaks\' hot week does not make an A\'s W5 a streak night', other.streak === 0 && other.win > 0, JSON.stringify(other));

// engine.299's admission gate writes only a line that moves a dial: before engine.331 every one of these was dropped
assert('5 the written night moves fandom: up on a win night, down on a skid night', hot.up === hot.streak && under.up === under.win &&
  cold.down === cold.skid && hot.down === 0 && cold.up === 0, JSON.stringify({ hot, under, cold }));

// codex diff review F2: the A's and the Oaks draw the same night pools — no baseball-only word in any of the three
const BASEBALL = /\b(innings?|at-bats?|pitch(es)?|ninth|eighth|ballpark|final out|last out|on the count)\b/i;
const block = (text, from, to) => { const i = text.indexOf(from); return text.slice(i, text.indexOf(to, i)); };
const shared = [block(src, 'var gnTexts = {', '}[gnBucket]'),
  block(read('phase05-citizens/runHouseholdEngine.js'), 'var GAME_NIGHT_HOUSEHOLD_ = {', '};'),
  block(read('phase05-citizens/applyGameNightMoments.js'), 'var GAME_NIGHT_POOLS = {', '};')];
assert('6 the shared night pools are sport-neutral (players, fans, households)', shared.every((b) => b.length > 200 && !BASEBALL.test(b)),
  shared.map((b) => (b.match(BASEBALL) || [''])[0]).join(','));

// codex re-review F1: a blank, retired or unknown team ahead of the club that played is no club's night
ripples.length = 0;
const mixed = night(1500, [game('NBA', 'W5'), game('', 'W5'), game('Oaks', 'L5')], { Oaks: { g: 2, hotCold: 'cold' } });
assert('7 retired and blank game rows first — the Oaks\' cold night still decides, and moves fandom down',
  mixed.skid > 0 && mixed.win === 0 && mixed.streak === 0 && mixed.down === mixed.skid && mixed.up === 0, JSON.stringify(mixed));

// codex re-review F2: the game-night Ripple counts citizen days — one citizen drawing two lines is one day
ripples.length = 0;
const dup = night(1500, game('Oaks', 'W5'), { Oaks: { g: 2, hotCold: 'hot' } });
const gnr = ripples.filter((r) => r.effectType === 'game-night-texture');
assert('8 each game-night Ripple names a citizen once and its magnitude is the citizens named',
  gnr.length > 0 && gnr.every((r) => new Set(r.targetIds).size === r.targetIds.length && r.magnitude === r.targetIds.length),
  gnr.length + ' ripples, ' + gnr.filter((r) => new Set(r.targetIds).size !== r.targetIds.length).length + ' with a repeat; lines ' + dup.streak);

// ── engine.387 (builder 2026-12-09: "Game line names it"): every club that played has its own night ──
console.log('engine.387 — one night per club that played; the bar is named only where the game moved it');
const CLUB_GOLD = path.join(__dirname, 'fixtures', 'gameNightClubs.oneClub.json');
const ALL_NIGHT = [].concat(STREAK, SKID, WIN, LOSS);
// a run that keeps the LifeHistory_Log rows (tags) and the game-night Ripples; gen = the generator under test
function clubNight(gen, seeds, feed, weeks, extra) {
  const out = [], rip = [];
  for (const seed of seeds) {
    const rows = []; for (let i = 0; i < 40; i++) rows.push(makeRow('POP-C' + i));
    if (extra && extra.hoods) rows.forEach((r, i) => { r[HEADERS.indexOf('Neighborhood')] = extra.hoods[i % extra.hoods.length]; });
    const log = [];
    const ledgerRows = extra && extra.ecl;
    const ctx = { now: new Date(0), rng: mulberry32(seed), config: { griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.80,
        griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35, gcSurfaceChance: 0.06, hoodFloorSurfaceQuota: 0 },
      ss: { getSheetByName: (n) => n === 'LifeHistory_Log' ? { getLastRow: () => 1, getRange: () => ({ setValues: (v) => { v.forEach(r => log.push(r)); } }),
        getDataRange: () => ({ getValues: () => [['POPID', 'EventTag', 'Neighborhood', 'Cycle']] }) }
        : (n === 'Event_Content_Ledger' && ledgerRows) ? { getDataRange: () => ({ getValues: () => ledgerRows }) } : null },
      summary: Object.assign({ cycleId: 120, season: 'Summer', economicMood: 50, sportsFeedEntries: feed, sportsWeek: weeks,
        sportsSentimentBoost: 0.05, sportsAftermath: { total: 0 } }, (extra && extra.summary) || {}),
      ledger: { headers: HEADERS.slice(), rows, dirty: false } };
    if (ledgerRows) loadECL(ctx);
    ripples.length = 0;
    gen(ctx);
    log.forEach(r => out.push({ pop: r[1], tags: String(r[3]).split('|'), text: String(r[4]), place: r[7] }));
    ripples.filter(r => r.effectType === 'game-night-texture').forEach(r => rip.push(r));
  }
  return { lines: out, ripples: rip, night: out.filter(l => ALL_NIGHT.indexOf(l.text) >= 0) };
}
const loadECL = new Function(read('phase02-world-state/loadEventContentLedger.js') + '\nreturn loadEventContentLedger_;')();
const SEEDS = []; for (let i = 0; i < 40; i++) SEEDS.push(1000 + i * 7);
const oneClubFeed = [game('Oaks', 'W2')], oneClubWeeks = { Oaks: { g: 2, hotCold: '' } };
const stripClub = (tags) => tags.filter(t => t.indexOf('club:') !== 0).join('|');
if (process.argv.includes('--capture-one-club')) {
  // only ever from the generator before engine.387 Task 5 (commit d7e443595)
  const before = new Function(read('utilities/sportsWeekRecord.js') + simYearSrc_() +
    require('child_process').execSync('git show d7e443595:phase05-citizens/generateCitizensEvents.js', { cwd: path.resolve(__dirname, '..'), maxBuffer: 1 << 26 }).toString() +
    '\nreturn generateCitizensEvents_;')();
  const r = clubNight(before, SEEDS, oneClubFeed, oneClubWeeks);
  fs.writeFileSync(CLUB_GOLD, JSON.stringify({ base: 'd7e443595', lines: r.lines.map(l => [l.pop, l.text, l.tags.join('|')]), ripples: r.ripples.map(x => [x.causeDetail, x.targetIds]) }, null, 1) + '\n');
  console.log('captured ' + CLUB_GOLD); process.exit(0);
}
{
  const gold = JSON.parse(fs.readFileSync(CLUB_GOLD, 'utf8'));
  const now = clubNight(generateCitizensEvents_, SEEDS, oneClubFeed, oneClubWeeks);
  const sameLines = now.lines.length === gold.lines.length && now.lines.every((l, i) => l.pop === gold.lines[i][0] && l.text === gold.lines[i][1] && stripClub(l.tags) === gold.lines[i][2]);
  check9('9 one signed club: every written line and tag as before (the club: tag aside), seed for seed (' + now.night.length + ' night lines)', sameLines && now.night.length > 0,
    now.lines.length + ' vs ' + gold.lines.length);
  check9('10 its lines name the club', now.night.every(l => l.tags.indexOf('club:Oaks') >= 0));
  check9('11 one ripple, its citizens and streak as before, named for its club', now.ripples.length === gold.ripples.length &&
    now.ripples.every((x, i) => JSON.stringify(x.targetIds) === JSON.stringify(gold.ripples[i][1]) && x.causeDetail === gold.ripples[i][0].replace('The town watched —', 'The town watched the Oaks —')),
    JSON.stringify(now.ripples.map(x => x.causeDetail)));

  // both clubs signed: both nights drawn, and the two together weigh what one club's night does
  const bothFeed = [game("A's", 'L2'), game('Oaks', 'W2')], bothWeeks = { "A's": { g: 1, hotCold: '' }, Oaks: { g: 2, hotCold: '' } };
  const both = clubNight(generateCitizensEvents_, SEEDS, bothFeed, bothWeeks);
  const asLines = both.night.filter(l => l.tags.indexOf("club:A's") >= 0), oaksLines = both.night.filter(l => l.tags.indexOf('club:Oaks') >= 0);
  check9('12 both clubs signed: the A\'s loss night and the Oaks win night are both drawn, each from its own bucket',
    asLines.length > 0 && oaksLines.length > 0 && asLines.every(l => LOSS.indexOf(l.text) >= 0 && l.tags.indexOf('dial:fandom:down') >= 0 && l.tags.indexOf('streak:L2') >= 0) &&
    oaksLines.every(l => WIN.indexOf(l.text) >= 0 && l.tags.indexOf('dial:fandom:up') >= 0 && l.tags.indexOf('streak:W2') >= 0), asLines.length + ' / ' + oaksLines.length);
  const one = now.night.length, two = both.night.length;
  check9('13 the two nights share one night\'s mass (gnW / 2 each): game-night lines ' + two + ' vs ' + one + ' for one club, within 20%',
    Math.abs(two - one) <= 0.2 * one, two + ' vs ' + one);
  const own = {}; both.night.forEach(l => { const c = l.tags.filter(t => t.indexOf('club:') === 0)[0].slice(5); (own[c] = own[c] || new Set()).add(l.pop); });
  const asR = both.ripples.filter(x => /watched the A's —/.test(x.causeDetail)), oaksR = both.ripples.filter(x => /watched the Oaks —/.test(x.causeDetail));
  check9('14 one ripple per club, each listing only its club\'s citizens, with its own streak',
    asR.length > 0 && oaksR.length > 0 && asR.every(x => x.targetIds.every(p => own["A's"].has(p)) && /\(streak L2\)$/.test(x.causeDetail)) &&
    oaksR.every(x => x.targetIds.every(p => own.Oaks.has(p)) && /\(streak W2\)$/.test(x.causeDetail)), JSON.stringify(both.ripples.slice(0, 2).map(x => x.causeDetail)));

  // one club neutral (first in the feed) beside a signed club: only the signed club's night
  const neutralFeed = [game("A's", ''), game('Oaks', 'W2')];
  const mix = clubNight(generateCitizensEvents_, SEEDS, neutralFeed, { "A's": { g: 1, hotCold: '' }, Oaks: { g: 2, hotCold: '' } });
  check9('15 a neutral A\'s night first in the feed beside a signed Oaks night: only Oaks lines, at the one-club weight',
    mix.night.length > 0 && mix.night.every(l => l.tags.indexOf('club:Oaks') >= 0) && Math.abs(mix.night.length - one) <= 0.2 * one && mix.ripples.every(x => /the Oaks/.test(x.causeDetail)),
    mix.night.length + ' vs ' + one);
  const neutralOnly = clubNight(generateCitizensEvents_, SEEDS.slice(0, 10), [game('Oaks', '')], { Oaks: { g: 2, hotCold: '' } });
  check9('16 a neutral night alone pushes nothing and sends no ripple', neutralOnly.night.length === 0 && neutralOnly.ripples.length === 0);

  // $GAMEBAR: the bar the club's game moved, named only where it is open, named, club-matched and reachable
  const LEDGER_HDR = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];
  const BAR_ROW = ['line', 'sports.oaks', '', 'watched the Oaks close it out from a stool at $GAMEBAR', '4000', 'oaksplayed', 'source:sports,gameNight,dial:fandom:up', '', 'yes'];
  const ECL = [LEDGER_HDR, BAR_ROW];
  const barWeeks = () => ({ Oaks: { g: 2, hotCold: '', venue: ['Jack London'] }, "A's": { g: 1, hotCold: '', venue: ['Baylight District'] } });
  const BARS = { ids: ['BIZ-1', 'BIZ-2', 'BIZ-3', 'BIZ-4', 'BIZ-6'],
    byHood: { 'Jack London': { ids: ['BIZ-1', 'BIZ-4', 'BIZ-6'], pp: 1 }, 'Baylight District': { ids: ['BIZ-2'], pp: 1 }, Uptown: { ids: ['BIZ-3'], pp: 1 } }, pp: 1 };
  // BIZ-4 is closing this week (off bizIdByName and bizOpenIds); BIZ-6 shares its name with a later open firm, BIZ-7
  const NAMES = { 'Harbor Tap': 'BIZ-1', 'Ballpark Lounge': 'BIZ-2', 'Uptown Watch Bar': 'BIZ-3', 'Twin Name Pub': 'BIZ-7' };
  const OPEN = { 'BIZ-1': 1, 'BIZ-2': 1, 'BIZ-3': 1, 'BIZ-6': 1, 'BIZ-7': 1 };
  const NAME_OF = { 'BIZ-1': 'Harbor Tap', 'BIZ-2': 'Ballpark Lounge', 'BIZ-3': 'Uptown Watch Bar' };
  const HOOD_OF = { 'BIZ-1': 'Jack London', 'BIZ-3': 'Uptown' };
  const prevBands = global.getCitizenDialBands_;
  const mult = (oa) => ({ drive: 1, sociability: 1, warmth: 1, openness: 1, composure: 1, integrity: 1, family: 1, outabout: oa, fandom: 1 });
  const fullCur = (oa) => ({ drive: 50, sociability: 50, warmth: 50, openness: 50, composure: 50, integrity: 50, family: 50, outabout: oa, fandom: 50 });
  // POP-C0..: even index stays home (0.9), odd index travels (1.3)
  global.getCitizenDialBands_ = (ctx, pop) => Number(pop.slice(5)) % 2 ? { mult: mult(1.3), current: fullCur(70) } : { mult: mult(0.9), current: fullCur(40) };
  { const CM = require('../utilities/citizenMemory.js'); ['dialLadder_', 'dialPos_', 'dialHigh_', 'dialLow_'].forEach((k) => { if (!global[k]) global[k] = CM[k]; }); }
  const barSummary = (over) => Object.assign({ sportsWeekBars: JSON.parse(JSON.stringify(BARS)), bizIdByName: Object.assign({}, NAMES), bizOpenIds: Object.assign({}, OPEN) }, over || {});
  const HOODS = ['Jack London', 'Temescal', 'Uptown', 'Baylight District'];
  const bar = clubNight(generateCitizensEvents_, SEEDS.slice(0, 20), oneClubFeed, barWeeks(), { ecl: ECL, hoods: HOODS, summary: barSummary() });
  const named = bar.lines.filter(l => /from a stool at /.test(l.text));
  const barOf = (l) => l.text.replace(/^.* from a stool at /, '');
  const homeOf = (pop) => HOODS[Number(pop.slice(5)) % HOODS.length], travels = (pop) => Number(pop.slice(5)) % 2 === 1;
  check9('17 $GAMEBAR names a moved, open, named bar at the Oaks\' venue or a watch-party hood, with place:<id> (' + named.length + ' lines)',
    named.length > 0 && named.every(l => ['Harbor Tap', 'Uptown Watch Bar'].indexOf(barOf(l)) >= 0 && l.place === (barOf(l) === 'Harbor Tap' ? 'BIZ-1' : 'BIZ-3')),
    JSON.stringify(named.slice(0, 2)));
  check9('18 never the bar at the A\'s venue (it moved for the A\'s game), never a closing bar, never an id that lost its name to a later firm',
    named.every(l => barOf(l) !== 'Ballpark Lounge' && barOf(l) !== 'Twin Name Pub') && !bar.lines.some(l => /BIZ-4|BIZ-6/.test(l.place || '')));
  check9('19 a resident names only their own hood\'s bar; a non-traveler with none at home is never offered one',
    named.every(l => travels(l.pop) || HOOD_OF[l.place] === homeOf(l.pop)) && !named.some(l => !travels(l.pop) && /^(Temescal|Baylight District)$/.test(homeOf(l.pop))));
  check9('20 a traveler can name a bar outside home', named.some(l => travels(l.pop) && HOOD_OF[l.place] !== homeOf(l.pop)));
  const noBars = clubNight(generateCitizensEvents_, SEEDS.slice(0, 10), oneClubFeed, barWeeks(), { ecl: ECL, hoods: HOODS, summary: barSummary({ sportsWeekBars: undefined }) });
  const noRow = clubNight(generateCitizensEvents_, SEEDS.slice(0, 10), oneClubFeed, barWeeks(), { ecl: [LEDGER_HDR], hoods: HOODS, summary: barSummary({ sportsWeekBars: undefined }) });
  check9('21 no moved bars this week: the $GAMEBAR row never enters a pool (byte-identical with it absent)',
    JSON.stringify(noBars.lines.map(l => l.text)) === JSON.stringify(noRow.lines.map(l => l.text)));
  const allClosing = clubNight(generateCitizensEvents_, SEEDS.slice(0, 10), oneClubFeed, barWeeks(), { ecl: ECL, hoods: HOODS, summary: barSummary({ bizIdByName: {}, bizOpenIds: {} }) });
  check9('22 every moved bar closing: no $GAMEBAR line', !allClosing.lines.some(l => /from a stool at/.test(l.text)));
  const notPlayed = barWeeks(); notPlayed.Oaks.g = 0;
  const idle = clubNight(generateCitizensEvents_, SEEDS.slice(0, 10), [game("A's", 'W2')], notPlayed, { ecl: [LEDGER_HDR, BAR_ROW.slice(0, 5).concat(['', BAR_ROW[6], '', 'yes'])], hoods: HOODS, summary: barSummary() });
  check9('23 a club that did not play names no bar, even on a row with no Conditions', !idle.lines.some(l => /from a stool at/.test(l.text)));
  global.getCitizenDialBands_ = prevBands;

  // the real Ripple_Ledger writer keeps both clubs' rows (no merge on the shared causeId / effectType)
  const stubRipple = global.recordRipple_, hadQ = global.queueAppendIntent_, hadE = global.queueEnsureTabIntent_;
  const queued = [];
  global.queueEnsureTabIntent_ = () => {};
  global.queueAppendIntent_ = (ctx, tab, row) => { if (tab === 'Ripple_Ledger') queued.push(row); };
  global.recordRipple_ = require('../utilities/rippleLedger.js').recordRipple_;
  clubNight(generateCitizensEvents_, SEEDS.slice(0, 1), bothFeed, bothWeeks);
  global.recordRipple_ = stubRipple;
  if (hadQ === undefined) delete global.queueAppendIntent_; else global.queueAppendIntent_ = hadQ;
  if (hadE === undefined) delete global.queueEnsureTabIntent_; else global.queueEnsureTabIntent_ = hadE;
  const gnRows = queued.filter(r => r[4] === 'game-night-texture');
  check9('24 through the real recordRipple_: a week both clubs played queues two game-night-texture rows, one per club',
    gnRows.length === 2 && gnRows.some(r => /watched the A's —/.test(r[3])) && gnRows.some(r => /watched the Oaks —/.test(r[3])), JSON.stringify(gnRows.map(r => r[3])));

  // engine.387 review fold (agy F3): the Maker override (World_Config sportsState_Oakland). The week is built by the real
  // applySportsSeason_ from a feed where both clubs played and marked their games; the override leaves S.sportsWeek {},
  // so the Task 5 code runs and finds no club that played: no game-night line, no game-night ripple, no $GAMEBAR line,
  // with the moved bars, their names and the bar row all present.
  const seasonOf = new Function(read('utilities/sportsWeekRecord.js') + read('phase02-world-state/applySportsSeason.js') + '\nreturn applySportsSeason_;')();
  const FH = ['Cycle', 'SeasonType', 'EventType', 'TeamsUsed', 'NamesUsed', 'StoryAngle', 'WeekRecord', 'Streak'];
  const fgrid = [FH, [120, 'playoffs', 'game-result', "A's", '', "A's game", 'H:L', 'L2'], [120, 'playoffs', 'game-result', 'Oaks', '', 'Oaks game', 'A:W', 'W2']];
  const sctx = { config: { sportsState_Oakland: 'playoffs' }, summary: { cycleId: 120 },
    ss: { getSheetByName: n => n === 'Oakland_Sports_Feed' ? { getDataRange: () => ({ getValues: () => fgrid }) } : null } };
  seasonOf(sctx);
  const ovS = sctx.summary;
  const ovFeed = ovS.sportsFeedEntries && ovS.sportsFeedEntries.length ? ovS.sportsFeedEntries : bothFeed;
  const ov = clubNight(generateCitizensEvents_, SEEDS.slice(0, 10), ovFeed, ovS.sportsWeek,
    { ecl: ECL, hoods: HOODS, summary: barSummary({ sportsAtmosphereEnabled: ovS.sportsAtmosphereEnabled, sportsSeason: ovS.sportsSeason }) });
  check9('25 the Maker override (fixture sanity): applySportsSeason_ declares playoffs and leaves S.sportsWeek {}',
    ovS.sportsAtmosphereEnabled === true && ovS.sportsSeason === 'playoffs' && JSON.stringify(ovS.sportsWeek) === '{}', JSON.stringify([ovS.sportsAtmosphereEnabled, ovS.sportsSeason, ovS.sportsWeek]));
  check9('25 under the override no game-night line, no game-night ripple and no $GAMEBAR line, though the feed marked both clubs\' games',
    ov.night.length === 0 && ov.ripples.length === 0 && !ov.lines.some(l => /from a stool at/.test(l.text)) && ov.lines.length > 0,
    JSON.stringify({ night: ov.night.length, ripples: ov.ripples.length, lines: ov.lines.length }));
}
function check9(label, cond, detail) { assert(label, cond, detail); }

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
