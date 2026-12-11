#!/usr/bin/env node
'use strict';

/**
 * engine.387 Task 4 — same house (builder 2026-12-09: "Same house").
 * The night's spots and dinners take their first eveningSameHouseSlots picks from the bars and rooms the game week
 * moved (S.sportsWeekBars.ids ∪ hoodSpots lift ids, open only), at the same hood weights; the rest are drawn as
 * before. A sighting's venue is an evening place (the evening index), a moved one first in its hood.
 * Runs the real buildNightlife_ / buildEveningFood_ / buildEveningFamous_. "Today's draw" is
 * scripts/fixtures/eveningSameHouse.plain.json: the same builders' output, same rng, captured from the code before
 * same house (`--capture` rewrites it from commit 57bd029df, engine.387 Task 2; only ever from that code). The sighting
 * baseline is scripts/fixtures/eveningSameHouse.famousPlain.json (`--capture-famous`, same commit, same rule).
 * Run: node scripts/eveningSameHouse.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const BASE = '57bd029df';   // engine.387 Task 2: the night builders as they stood before same house (capture only)
const PLAIN = path.join(__dirname, 'fixtures', 'eveningSameHouse.plain.json');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readAt = (rev, rel) => cp.execSync('git show ' + rev + ':' + rel, { cwd: ROOT, maxBuffer: 1 << 26 }).toString();
const copy = o => JSON.parse(JSON.stringify(o));

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

// The ledger: nightlife rows in four hoods, restaurants, one row that is both, a fast row, two non-evening rows.
const BL = [['BIZ_ID', 'Name', 'Neighborhood', 'Sector'],
  ['BIZ-1', 'Harbor Tap', 'Jack London', 'Bar / nightlife'],
  ['BIZ-2', 'Uptown Lounge', 'Uptown', 'Lounge'],
  ['BIZ-3', 'Dock Diner', 'Jack London', 'Restaurant'],
  ['BIZ-4', 'Lake Table', 'Lake Merritt', 'Restaurant'],
  ['BIZ-5', 'Grand Supper', 'Temescal', 'Restaurant'],
  ['BIZ-6', 'Fruitvale Cantina', 'Fruitvale', 'Bar / nightlife'],
  ['BIZ-7', 'Corner Fry', 'Downtown', 'Fast Food'],
  ['BIZ-8', 'Temescal Taproom', 'Temescal', 'Bar / nightlife'],
  ['BIZ-9', 'Sports Bar & Dining', 'Fruitvale', 'Sports Bar & Dining'],
  ['BIZ-10', 'Harbor Law Office', 'Jack London', 'Legal Services'],
  ['BIZ-11', 'Downtown Data Co', 'Downtown', 'Technology'],
  ['BIZ-12', 'Rockridge Grill', 'Rockridge', 'Restaurant'],
  ['BIZ-13', 'Adams Point Lounge', 'Adams Point', 'Lounge']];
const OPEN_ALL = {}; BL.slice(1).forEach(r => { OPEN_ALL[r[0]] = 1; });

function box(files, src) {
  const sb = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: ctx => ctx.rng };
  vm.createContext(sb);
  vm.runInContext(read('utilities/sportsWeekRecord.js'), sb, { filename: 'sportsWeekRecord.js' });
  files.forEach(f => vm.runInContext(src ? src(f) : read(f), sb, { filename: f }));
  return sb;
}
const NOW = f => read(f), THEN = f => readAt(BASE, f);
const FILES = ['phase07-evening-media/buildEveningFood.js', 'phase07-evening-media/buildNightLife.js'];
function world(over) {
  return Object.assign({ cycleId: 120, season: 'Fall', weather: { type: 'clear', impact: 1 }, weatherMood: {}, worldEvents: [],
    cityDynamics: { sentiment: 0, publicSpaces: 1, traffic: 1, culturalActivity: 1, communityEngagement: 1 }, economicMood: 50,
    holiday: 'none', holidayPriority: 'none', isFirstFriday: false, isCreationDay: false, sportsSeason: 'off-season', sportsWeek: {},
    neighborhoodState: {}, bizOpenIds: OPEN_ALL }, over || {});
}
function night(seed, over, cfg, src) {
  const sb = box(FILES, src);
  let i = 0;
  const ctx = { rng: () => ((++i * seed) % 1), config: cfg === undefined ? { eveningSameHouseSlots: 1 } : cfg,
    ss: { getSheetByName: n => n === 'Business_Ledger' ? { getLastRow: () => BL.length, getDataRange: () => ({ getValues: () => BL }) } : null },
    summary: world(over) };
  sb.buildNightlife_(ctx);
  sb.buildEveningFood_(ctx);
  return { spots: ctx.summary.nightlife.spotDetails || [], dinner: ctx.summary.eveningFood.restaurantDetails, fast: ctx.summary.eveningFood.fastDetails, S: ctx.summary };
}
const ids = list => list.map(p => p.bizId);
const SEEDS = [0.13, 0.29, 0.37, 0.41, 0.53, 0.61, 0.71, 0.83, 0.89, 0.97];
const BAND_SEEDS = []; for (let s = 1; s <= 200; s++) BAND_SEEDS.push((s * 0.6180339887) % 1);
// today's draw: the builders before same house read neither sportsWeekBars, hoodSpots nor bizOpenIds, so one plain
// night per seed is today's answer for every case below
if (process.argv.includes('--capture')) {
  const plain = {};
  for (const seed of SEEDS) { const t = night(seed, {}, {}, THEN); plain[seed] = { spots: t.spots, dinner: t.dinner, fast: t.fast }; }
  const bandTopJL = BAND_SEEDS.filter(seed => night(seed, { sportsCity: { band: 'top' } }, {}, THEN).dinner.some(p => p.neighborhood === 'Jack London')).length;
  fs.writeFileSync(PLAIN, JSON.stringify({ base: BASE, plain, bandTopJackLondonDinners: bandTopJL }, null, 1) + '\n');
  console.log('captured ' + PLAIN + ' from ' + BASE);
  process.exit(0);
}
const GOLD = JSON.parse(fs.readFileSync(PLAIN, 'utf8'));
const today = seed => GOLD.plain[seed];
const BARS = (list, byHood) => ({ sportsWeekBars: { ids: list, byHood: byHood || {}, pp: 1 } });

console.log('1. moved ids present: the first pick of each list is one of them');
{
  // BIZ-6 (a bar) and BIZ-12 (a restaurant): neither sits in a hood any lean favours, so the plain draw often misses them
  const over = BARS(['BIZ-6', 'BIZ-12']);
  let spotHit = 0, dinnerHit = 0, plainSpot = 0, plainDinner = 0, marked = 0, unmarked = 0;
  for (const seed of SEEDS) {
    const n = night(seed, over);
    if (n.spots.some(p => p.bizId === 'BIZ-6')) spotHit++;
    if (n.dinner.some(p => p.bizId === 'BIZ-12')) dinnerHit++;
    n.spots.concat(n.dinner).forEach(p => { if (p.bizId === 'BIZ-6' || p.bizId === 'BIZ-12') { if (p.gameWeek === true) marked++; } else if ('gameWeek' in p) unmarked++; });
    const t = today(seed);
    if (t.spots.some(p => p.bizId === 'BIZ-6')) plainSpot++;
    if (t.dinner.some(p => p.bizId === 'BIZ-12')) plainDinner++;
  }
  check('the fixture is one where the plain draw misses the moved bar and the moved restaurant on some nights', plainSpot < SEEDS.length && plainDinner < SEEDS.length, plainSpot + ' / ' + plainDinner);
  check('every night spot list holds the moved bar (' + spotHit + '/' + SEEDS.length + ')', spotHit === SEEDS.length);
  check('every dinner list holds the moved restaurant (' + dinnerHit + '/' + SEEDS.length + ')', dinnerHit === SEEDS.length);
  check('a moved pick carries gameWeek: true; no other pick carries the key', marked === 2 * SEEDS.length && unmarked === 0, marked + ' / ' + unmarked);
  const n = night(0.37, over);
  check('the ledger index rows are not marked (the mark is on a copy)', n.spots.length > 0 && night(0.37, {}).spots.every(p => !('gameWeek' in p)));
}

console.log('2. no moved ids, or the dial at 0: today\'s draw');
{
  const same = (a, b) => JSON.stringify([a.spots, a.dinner, a.fast]) === JSON.stringify([b.spots, b.dinner, b.fast]);
  const unset = SEEDS.filter(seed => !same(night(seed, {}, {}), today(seed)));
  check('S.sportsWeekBars unset (and no lift): spots, dinners and fast food match the code before same house, seed for seed', unset.length === 0, JSON.stringify(unset));
  const zero = SEEDS.filter(seed => !same(night(seed, BARS(['BIZ-6', 'BIZ-12']), { eveningSameHouseSlots: 0 }), today(seed)));
  check('eveningSameHouseSlots 0 with moved ids: the same', zero.length === 0, JSON.stringify(zero));
  const notCand = SEEDS.filter(seed => !same(night(seed, BARS(['BIZ-10'])), today(seed)));
  check('moved ids that meet no candidate (a law office): the plain draw, and the dial is not read', notCand.length === 0 &&
    night(0.37, BARS(['BIZ-10']), {}).spots.length > 0, JSON.stringify(notCand));
}

console.log('3. a hoodSpots lift id with S.sportsWeekBars unset is reserved');
{
  const over = { hoodSpots: { Rockridge: [{ id: 'BIZ-12', name: 'Rockridge Grill', cls: 'food', lift: true }], Temescal: [{ id: 'BIZ-5', name: 'Grand Supper', cls: 'food', lift: false }] } };
  const hits = SEEDS.filter(seed => night(seed, over).dinner.some(p => p.bizId === 'BIZ-12' && p.gameWeek === true)).length;
  check('the lifted restaurant leads every dinner list, marked (' + hits + '/' + SEEDS.length + ')', hits === SEEDS.length);
  const unlifted = SEEDS.filter(seed => night(seed, over).dinner.some(p => p.bizId === 'BIZ-5' && p.gameWeek)).length;
  check('a hoodSpots row without lift is not a moved id', unlifted === 0);
}

console.log('4. a moved id not in S.bizOpenIds is never picked');
{
  const open = Object.assign({}, OPEN_ALL); delete open['BIZ-6']; delete open['BIZ-12'];
  // the plain draw can still name a closing business (that is the ledger read's own rule); same house never reserves one
  const reserved = SEEDS.filter(seed => { const n = night(seed, Object.assign(BARS(['BIZ-6', 'BIZ-12']), { bizOpenIds: open })); return n.spots.concat(n.dinner).some(p => p.gameWeek); });
  check('a closing moved id is not reserved and not marked', reserved.length === 0, JSON.stringify(reserved));
  const same = SEEDS.filter(seed => JSON.stringify(night(seed, Object.assign(BARS(['BIZ-6', 'BIZ-12']), { bizOpenIds: open })).spots) !== JSON.stringify(today(seed).spots));
  check('with every moved id closing, the night is the plain draw', same.length === 0, JSON.stringify(same));
}

console.log('5. the dial is read only on a night with moved candidates, and stops by name');
{
  let msg = '';
  try { night(0.37, BARS(['BIZ-6']), {}); } catch (e) { msg = e.message; }
  check('moved candidates and no eveningSameHouseSlots: throws by name', /eveningSameHouseSlots/.test(msg) && /ensureEngine387Config_/.test(msg), msg);
  let msg2 = '';
  try { night(0.37, BARS(['BIZ-6']), { eveningSameHouseSlots: 5 }); } catch (e) { msg2 = e.message; }
  check('a value past 4 throws', /eveningSameHouseSlots/.test(msg2), msg2);
  check('a quiet night needs no key (no moved ids)', night(0.37, {}, {}).spots.length > 0);
  const two = night(0.37, Object.assign(BARS(['BIZ-6', 'BIZ-8', 'BIZ-13']), { isFirstFriday: true }), { eveningSameHouseSlots: 2 });
  check('slots 2 on a three-spot night: two of the three are moved ids', two.spots.filter(p => p.gameWeek).length >= 2 && two.spots.length === 3, JSON.stringify(ids(two.spots)));
  check('the slots dial reads a sheet string too ("1")', night(0.37, BARS(['BIZ-6']), { eveningSameHouseSlots: '1' }).spots.some(p => p.bizId === 'BIZ-6'));
  // engine.387 review fold (agy F4): a whitespace-only cell is a blank cell, not 0. loadConfig_ keeps '   ' as the
  // string (parseFloat is NaN) and inspectEngine94Config_ passes it as 0 (Number('   ') === 0), so the reader is the
  // only place it can stop by name.
  for (const bad of ['   ', '\t', ' 1x ', 'abc']) {
    let wm = '';
    try { night(0.37, BARS(['BIZ-6']), { eveningSameHouseSlots: bad }); } catch (e) { wm = e.message; }
    check('a cell of ' + JSON.stringify(bad) + ' throws by name, never reads as 0', /eveningSameHouseSlots/.test(wm), wm || 'no throw');
  }
  check('a padded number (" 2 ") still reads as 2', night(0.37, Object.assign(BARS(['BIZ-6', 'BIZ-8', 'BIZ-13']), { isFirstFriday: true }), { eveningSameHouseSlots: ' 2 ' }).spots.filter(p => p.gameWeek).length >= 2);
}

console.log('6. dinner has no Jack London lean when no sports zone is on record');
{
  // band top leans the sports hoods by 3; with no zone the old code leaned Jack London
  const nowJL = BAND_SEEDS.filter(seed => night(seed, { sportsCity: { band: 'top' } }, {}).dinner.some(p => p.neighborhood === 'Jack London')).length;
  const thenJL = GOLD.bandTopJackLondonDinners;
  check('top band, no zone: Jack London dinners fall back to an unleaned share (' + nowJL + ' vs ' + thenJL + ' before)', nowJL < thenJL, nowJL + ' vs ' + thenJL);
  const src = read('phase07-evening-media/buildEveningFood.js');
  check('the source carries no Jack London fallback for the sports hoods', !/\["Jack London"\]/.test(src));
  const zoned = night(0.37, { sportsCity: { band: 'top' }, sportsZones: ['Jack London'] }, {});
  check('a zone on record still leans', zoned.dinner.length === 4);
}

console.log('7. a sighting\'s venue is an evening place, a moved one first');
{
  // cfg: ctx.config (the dial is read only when a moved venue meets the sighting's hood); src: which code to run
  // (THEN = 57bd029df, before same house). Returns the sightings; famousRun also returns the rng draw count.
  function famousRun(hood, over, seed, cfg, src) {
    const files = ['utilities/utilityFunctions.js', 'phase07-evening-media/buildEveningFood.js', 'phase07-evening-media/buildEveningFamous.js'];
    const sb = box(files, src);
    Object.assign(sb, { decayCulturalFame_: () => {}, registerCulturalEntity_: () => {}, culturalStatusByPop_: () => ({}),
      getCoreSimNeighborhoods_: () => [hood], hoodNamesWithScene_: () => [hood], recordRipple_: () => true });
    const CL = [['Name', 'RoleType', 'FameCategory', 'Status', 'UniverseLinks', 'Neighborhood']];
    for (let i = 0; i < 6; i++) CL.push(['Star ' + i, 'Actor', 'actor', 'Active', '', hood]);
    let k = 0;
    // engine.391: the night draw's keys at their neutral setting (today's draw, same random stream) on every run
    const E391_NEUTRAL = { famousFameTilt: 0, famousPilotWeight: 0, famousCountMode: 'ladder' };
    const ctx = { rng: () => ((++k * (seed || 0.37)) % 1), config: Object.assign({}, E391_NEUTRAL, cfg === undefined ? {} : cfg), ledger: { headers: ['POPID', 'Neighborhood', 'Status'], rows: [] },
      ss: { getSheetByName: n => n === 'Business_Ledger' ? { getLastRow: () => BL.length, getDataRange: () => ({ getValues: () => BL }) }
        : n === 'Cultural_Ledger' ? { getLastRow: () => CL.length, getDataRange: () => ({ getValues: () => CL }) } : null },
      summary: world(over) };
    sb.buildEveningFamous_(ctx);
    return { sightings: ctx.summary.famousSightings, draws: k };
  }
  const famous = (hood, over, seed, cfg, src) => famousRun(hood, over, seed, cfg, src).sightings;
  const ON = { eveningSameHouseSlots: 1 };
  const EVENING = { 'BIZ-1': 'Harbor Tap', 'BIZ-3': 'Dock Diner' };
  let seen = 0, bad = 0, named = 0;
  for (const seed of SEEDS) {
    for (const s of famous('Jack London', {}, seed)) {
      if (!s.venue) continue;
      seen++;
      if (!EVENING[s.venue.bizId]) bad++;
      if (EVENING[s.venue.bizId] === s.venue.name) named++;
    }
  }
  check('a Jack London sighting\'s venue is Harbor Tap or Dock Diner, never the law office (' + seen + ' sightings)', seen > 0 && bad === 0);
  check('the venue is named from the evening index row', named === seen);
  const moved = [].concat.apply([], SEEDS.map(seed => famous('Jack London', BARS(['BIZ-3']), seed, ON)));
  check('a hood with a moved id takes its venue from it, marked gameWeek', moved.length > 0 && moved.every(s => s.venue && s.venue.bizId === 'BIZ-3' && s.venue.gameWeek === true), JSON.stringify(moved.slice(0, 1)));
  const elsewhere = famous('Uptown', BARS(['BIZ-3']), undefined, ON);
  check('a moved id in another hood leaves this hood\'s venue unmarked', elsewhere.length > 0 && elsewhere.every(s => s.venue && s.venue.bizId === 'BIZ-2' && !s.venue.gameWeek));
  const officeOnly = famous('Downtown', {});
  check('a hood with only non-evening rows (and fast food) takes a fast row, never the data company', officeOnly.every(s => !s.venue || s.venue.bizId === 'BIZ-7'));
  const noRow = famous('Piedmont Ave', {});
  check('a hood with no evening row takes the no-venue path', noRow.length > 0 && noRow.every(s => !s.venue));
  // engine.387 review fold (agy F2): eveningSameHouseSlots 0 is off for the sighting too — no moved-first venue, no
  // gameWeek mark, the same rows and the same rng draws as a night with no moved ids. Fruitvale holds only evening
  // rows (BIZ-6 bar, BIZ-9 bar & dining), already in the evening index's order, so the Task 4 sector filter and list
  // order are neutral there and the before-same-house code (57bd029df) is a fair baseline for the whole output.
  const FV = BARS(['BIZ-9']);
  const offVsNone = SEEDS.filter(seed => { const a = famousRun('Fruitvale', FV, seed, { eveningSameHouseSlots: 0 }), b = famousRun('Fruitvale', {}, seed, {});
    return JSON.stringify(a) !== JSON.stringify(b); });
  check('dial 0 with a moved id in the hood: sightings and rng draw count equal a night with no moved ids, seed for seed', offVsNone.length === 0, JSON.stringify(offVsNone));
  // the baseline is scripts/fixtures/eveningSameHouse.famousPlain.json, captured from 57bd029df
  // (`--capture-famous` rewrites it; only ever from that code), so a run needs no git history
  const FAMOUS_PLAIN = path.join(__dirname, 'fixtures', 'eveningSameHouse.famousPlain.json');
  if (process.argv.includes('--capture-famous')) {
    const cap = { base: BASE, hood: 'Fruitvale', moved: ['BIZ-9'], plain: {} };
    for (const seed of SEEDS) cap.plain[seed] = famousRun('Fruitvale', FV, seed, {}, f => /buildEveningFamous\.js$/.test(f) ? THEN(f) : NOW(f));
    fs.writeFileSync(FAMOUS_PLAIN, JSON.stringify(cap, null, 1) + '\n');
    console.log('captured ' + FAMOUS_PLAIN + ' from ' + BASE);
    process.exit(0);
  }
  const FGOLD = JSON.parse(fs.readFileSync(FAMOUS_PLAIN, 'utf8'));
  const offVsThen = SEEDS.filter(seed => JSON.stringify(famousRun('Fruitvale', FV, seed, { eveningSameHouseSlots: 0 })) !== JSON.stringify(FGOLD.plain[seed]));
  check('dial 0: sightings and rng draw count equal the code before same house (57bd029df), seed for seed', offVsThen.length === 0, JSON.stringify(offVsThen));
  const onFv = [].concat.apply([], SEEDS.map(seed => famous('Fruitvale', FV, seed, ON)));
  check('dial 1 on the same night: every Fruitvale venue is the moved BIZ-9, marked (the A/B is not vacuous)', onFv.length > 0 && onFv.every(s => s.venue && s.venue.bizId === 'BIZ-9' && s.venue.gameWeek === true));
  let fmsg = '';
  try { famous('Fruitvale', FV, 0.37, {}); } catch (e) { fmsg = e.message; }
  check('a moved venue in the sighting\'s hood and no eveningSameHouseSlots: throws by name', /eveningSameHouseSlots/.test(fmsg), fmsg);
  check('no moved venue in the hood: the dial is not read', famous('Fruitvale', BARS(['BIZ-1']), 0.37, {}).length > 0);
}

console.log('8. the dials are seeded on World_Config');
{
  const sb = { Logger: { log() {} } }; vm.createContext(sb);
  vm.runInContext(read('phase01-config/engine94SheetContract.js'), sb);
  const cfg = [['Key', 'Value', 'Description'], ['cycleCount', 120, 'x']];
  const plan = sb.inspectEngine94Config_(cfg, sb.ENGINE387_CONFIG_SEEDS);
  check('eveningSameHouseSlots seeded at 1, eveningUndockedOnTv at 1', JSON.stringify(plan.additions.map(a => [a[0], a[1]])) === '[["eveningSameHouseSlots",1],["eveningUndockedOnTv",1]]', JSON.stringify(plan.additions));
  const kept = sb.inspectEngine94Config_(cfg.concat([['eveningSameHouseSlots', 0, ''], ['eveningUndockedOnTv', 0, '']]), sb.ENGINE387_CONFIG_SEEDS);
  check('a value on the sheet is kept (0 = off)', kept.additions.length === 0 && kept.normalized.eveningSameHouseSlots === 0);
  let threw = false;
  try { sb.inspectEngine94Config_(cfg.concat([['eveningSameHouseSlots', 5, '']]), sb.ENGINE387_CONFIG_SEEDS); } catch (e) { threw = /eveningSameHouseSlots/.test(e.message); }
  check('a sheet value past 4 stops the fire by name', threw);
  check('the engine open calls the seed', /ensureEngine387Config_\(ss\);/.test(read('phase01-config/godWorldEngine2.js')));
}

console.log('\n' + passed + '/' + (passed + failed) + ' passed');
process.exit(failed ? 1 : 0);
