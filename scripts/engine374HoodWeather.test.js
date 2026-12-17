/**
 * engine374HoodWeather.test.js — engine.374 weather by neighborhood.
 *
 * Drives the real engine files in a vm sandbox (the hoodBlindTables pattern):
 *   T1 the city draw is untouched: over a long chained run, S.weather, the city
 *      tracking, mood, summary type and ctx.rng's draw count match the engine.374
 *      base (applyWeatherModel.js at d012acd1f) Cycle for Cycle — fog city weeks
 *      included. The zone draws ride ctx.rngFor; nothing later in the Cycle moves.
 *   T2 zones genuinely differ, and hold: fog on bay zones in clear city weeks,
 *      inland warmer than the waterfront in summer, a fogged zone more likely to
 *      fog again; rain stays citywide; no new weather event, alert or ripple.
 *   T3 the dials: absent config reads the seeds; World_Config values move the
 *      draw; a missing rngFor or a zone with no band throws by name.
 *   T4 the record: recordNeighborhoodWeather_ queues the ensure + 22 rows; each tab
 *      keeps its own duplicate guard (agy F3); a throw part-way leaves no partial hood set (agy F1).
 *   T6 storms and floods by zone (Task 2, ruled 2026-12-17): the hoods a storm / flood names
 *      are every hood in the World_Config zone lists, never a fixed name list; a sheet value
 *      moves them; an unknown zone or a list that reaches no hood throws by name.
 *   T5 the self-arm: ensureEngine374Config_ seeds every key once and refuses a
 *      band under 2°F; every WeatherZone the engine knows has its two edges.
 *
 * Run: node scripts/engine374HoodWeather.test.js
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const G = require('./fixtures/hood-geography.json');

const BASE_COMMIT = 'd012acd1f';   // main at the engine.374 cut: the city draw this change must not move
const HOODS = Object.keys(G.zone);
const src = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function sandbox(weatherSource) {
  const sb = { console, Logger: { log() {} }, Utilities: {}, SpreadsheetApp: {} };
  vm.createContext(sb);
  vm.runInContext(src('utilities/cycleModes.js'), sb, { filename: 'cycleModes.js' });
  vm.runInContext(src('phase01-config/canonNeighborhoodLoader.js'), sb, { filename: 'canonNeighborhoodLoader.js' });
  vm.runInContext(src('phase01-config/engine94SheetContract.js'), sb, { filename: 'engine94SheetContract.js' });
  vm.runInContext(weatherSource, sb, { filename: 'applyWeatherModel.js' });
  vm.runInContext(src('phase09-digest/finalizeCycleState.js'), sb, { filename: 'finalizeCycleState.js' });
  return sb;
}
const NEW = sandbox(src('phase02-world-state/applyWeatherModel.js'));
const OLD = sandbox(execFileSync('git', ['show', BASE_COMMIT + ':phase02-world-state/applyWeatherModel.js'], { cwd: ROOT, encoding: 'utf8' }));

function mapSheet() {
  const header = ['Neighborhood', 'CoreSimRank', 'WeatherZone', 'Adjacent', 'AttentionWeight'];
  return [header].concat(HOODS.map((h, i) => [h, i + 1, G.zone[h], G.adjacent[h], G.attention[h]]));
}
const MONTHS = [[1, 5, 1], [6, 9, 2], [10, 13, 3], [14, 17, 4], [18, 22, 5], [23, 26, 6], [27, 30, 7], [31, 35, 8], [36, 39, 9], [40, 44, 10], [45, 48, 11], [49, 52, 12]];
const calendar = cycle => {
  const coy = ((cycle - 1) % 52) + 1;
  const month = MONTHS.find(([a, b]) => coy >= a && coy <= b)[2];
  const season = [12, 1, 2].includes(month) ? 'Winter' : [3, 4, 5].includes(month) ? 'Spring' : [6, 7, 8].includes(month) ? 'Summer' : 'Fall';
  return { coy, month, season };
};

/** One Cycle of the weather phase on sandbox `sb`, carrying `prev` (the compacted snapshot) forward. */
function fire(sb, cycle, prev, config, opts) {
  opts = opts || {};
  const cal = calendar(cycle);
  const ctx = {
    summary: { cycleId: cycle, absoluteCycle: cycle, simMonth: cal.month, season: cal.season, cycleOfYear: cal.coy, holiday: 'none', holidayPriority: 'none', previousCycleState: prev },
    config: Object.assign({ cycleCount: cycle - 1 }, config || {}),
    ss: { getSheetByName: n => n === 'Neighborhood_Map' ? { getDataRange: () => ({ getValues: () => mapSheet() }) } : null }
  };
  sb.loadCanonNeighborhoods_(ctx);
  ctx.rng = sb.seededRng_(cycle);
  if (!opts.noRngFor) ctx.rngFor = salt => sb.seededRngFor_(cycle, salt);
  sb.applyWeatherModel_(ctx);
  const S = ctx.summary;
  const next = {
    cycle, season: cal.season,
    weatherTracking: sb.compactWeatherTracking_(S.weatherTracking),
    weatherFrontTracking: sb.compactFrontTracking_(S.weatherFrontTracking),
    hoodWeatherTracking: typeof sb.compactHoodWeatherTracking_ === 'function' ? sb.compactHoodWeatherTracking_(S.hoodWeatherTracking) : null
  };
  return { ctx, S, draws: ctx.rng.draws, next };
}
function run(sb, from, to, config) {
  const out = [];
  let prev = null;
  for (let c = from; c <= to; c++) { const r = fire(sb, c, prev, config); out.push(r); prev = JSON.parse(JSON.stringify(r.next)); }
  return out;
}

let passed = 0, failed = 0;
function t(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); } }
const zoneOf = h => G.zone[h];
const FROM = 1, TO = 520;   // ten sim years, chained
const newRun = run(NEW, FROM, TO);
const oldRun = run(OLD, FROM, TO);

console.log('T1 the city draw is untouched');
t('S.weather identical every Cycle (' + (TO - FROM + 1) + ' chained Cycles)', () => {
  for (let i = 0; i < newRun.length; i++) assert.strictEqual(JSON.stringify(newRun[i].S.weather), JSON.stringify(oldRun[i].S.weather), 'C' + (FROM + i));
});
t('ctx.rng draws the same count every Cycle — no later draw in the Cycle shifts', () => {
  for (let i = 0; i < newRun.length; i++) assert.strictEqual(newRun[i].draws, oldRun[i].draws, 'C' + (FROM + i));
});
t('fog city weeks are in the run (the Cycles where the kept hood draw is skipped)', () => {
  const fogWeeks = newRun.filter(r => r.S.weather.type === 'fog').length;
  assert.ok(fogWeeks >= 20, 'only ' + fogWeeks + ' fog city weeks');
});
t('city tracking, mood, front carry and summary sky identical', () => {
  for (let i = 0; i < newRun.length; i++) {
    const a = newRun[i].S, b = oldRun[i].S;
    assert.strictEqual(JSON.stringify(a.weatherMood), JSON.stringify(b.weatherMood), 'mood C' + (FROM + i));
    assert.strictEqual(JSON.stringify(newRun[i].next.weatherTracking), JSON.stringify(oldRun[i].next.weatherTracking), 'tracking C' + (FROM + i));
    assert.strictEqual(JSON.stringify(newRun[i].next.weatherFrontTracking), JSON.stringify(oldRun[i].next.weatherFrontTracking), 'front C' + (FROM + i));
    ['type', 'temp', 'impact', 'comfort', 'mood', 'streak', 'streakType', 'alerts'].forEach(k =>
      assert.strictEqual(JSON.stringify(a.weatherSummary[k]), JSON.stringify(b.weatherSummary[k]), k + ' C' + (FROM + i)));
  }
});
t('no new weather event: the event types are the old ones every Cycle (no zone storm, flood, heat or alert)', () => {
  for (let i = 0; i < newRun.length; i++) {
    assert.strictEqual(JSON.stringify(newRun[i].S.weatherEvents.map(e => e.type)), JSON.stringify(oldRun[i].S.weatherEvents.map(e => e.type)), 'C' + (FROM + i));
  }
});

console.log('T2 zones differ, and hold');
const zoneRows = newRun.map(r => ({ S: r.S, z: Object.fromEntries(HOODS.map(h => [zoneOf(h), r.S.neighborhoodWeather[h]])) }));
t('every hood gets a row with its zone, sky, temperature, visibility and streak', () => {
  newRun.forEach(r => HOODS.forEach(h => {
    const w = r.S.neighborhoodWeather[h];
    assert.ok(w && w.weatherZone === zoneOf(h) && typeof w.type === 'string' && Number.isInteger(w.temp) && w.visibility >= 1 && w.streak >= 1 && w.streakType, h + ' C' + r.S.weather.temp);
  }));
});
const clearWeeks = zoneRows.filter(r => r.S.weather.frontState === 'CLEAR');
const fogShare = (rows, zone) => rows.filter(r => r.z[zone].type === 'fog').length / rows.length;
t('bay zones fog in clear city weeks; the old model never could (front gate)', () => {
  const oldFog = oldRun.filter(r => r.S.weather.frontState === 'CLEAR' && HOODS.some(h => r.S.neighborhoodWeather[h].type === 'fog')).length;
  assert.strictEqual(oldFog, 0);
  const bay = fogShare(clearWeeks, 'bay-fog'), valley = fogShare(clearWeeks, 'valley');
  assert.ok(bay >= 0.15 && bay <= 0.6, 'bay-fog fogged ' + bay.toFixed(2) + ' of clear weeks');
  assert.ok(bay > valley * 2, 'bay ' + bay.toFixed(2) + ' vs valley ' + valley.toFixed(2));
});
t('not fog every week: a marine city week leaves the inland zones mostly out of it', () => {
  const marine = zoneRows.filter(r => r.S.weather.type === 'fog');
  assert.ok(fogShare(marine, 'inland') < 0.6 && fogShare(marine, 'bay-fog') > 0.8, 'inland ' + fogShare(marine, 'inland').toFixed(2) + ', bay ' + fogShare(marine, 'bay-fog').toFixed(2));
});
t('summer: inland runs warmer than the waterfront on average, and on its hot weeks far more than the old ±2°F sticker allowed', () => {
  const summerOf = R => R.filter(r => [6, 7, 8, 9].includes(r.S.simMonth));
  const gaps = R => summerOf(R).map(r => r.S.neighborhoodWeather.Fruitvale.temp - r.S.neighborhoodWeather['Jack London'].temp).sort((a, b) => a - b);
  const g = gaps(newRun), o = gaps(oldRun);
  const mean = g.reduce((a, x) => a + x, 0) / g.length;
  const p90 = a => a[Math.floor(0.9 * (a.length - 1))];
  assert.ok(mean >= 3, 'inland − waterfront summer mean gap ' + mean.toFixed(1));
  assert.ok(p90(g) >= 6 && p90(g) > p90(o), 'p90 gap new ' + p90(g) + ' vs old ' + p90(o));
});
t('heat and cold reach the zones in full: on HEAT weeks inland runs over the city row and the waterfront under it', () => {
  const heat = newRun.filter(r => r.S.weather.frontState === 'HEAT');
  assert.ok(heat.length >= 1, 'no HEAT week in the run');
  heat.forEach(r => {
    const inland = r.S.neighborhoodWeather.Fruitvale.temp, wf = r.S.neighborhoodWeather['Jack London'].temp;
    assert.ok(inland > wf, 'C' + r.S.weather.temp + ': inland ' + inland + ' vs waterfront ' + wf);
  });
  const hot = heat.filter(r => r.S.weather.temp >= 80);
  hot.forEach(r => assert.ok(r.S.neighborhoodWeather.Fruitvale.temp >= r.S.weather.temp, 'inland ' + r.S.neighborhoodWeather.Fruitvale.temp + ' under city ' + r.S.weather.temp));
});
t('one marine layer: a zone fogs without every more exposed zone fogging only when it is holding last week\'s fog', () => {
  const ZS = Object.keys(NEW.WEATHER_ZONES_);
  const rep = z => HOODS.find(h => G.zone[h] === z);
  let lone = 0;
  for (let i = 1; i < newRun.length; i++) {
    const r = newRun[i], p = newRun[i - 1];
    if (r.S.weather.type === 'fog') continue;
    ZS.forEach(z => {
      if (r.S.neighborhoodWeather[rep(z)].type !== 'fog' || p.S.neighborhoodWeather[rep(z)].type === 'fog') return;
      ZS.filter(o => NEW.WEATHER_ZONES_[o].fogChance > NEW.WEATHER_ZONES_[z].fogChance && p.S.neighborhoodWeather[rep(o)].type !== 'fog')
        .forEach(o => { if (r.S.neighborhoodWeather[rep(o)].type !== 'fog') lone++; });
    });
  }
  assert.strictEqual(lone, 0);
});
t('persistence: a zone that fogged last week fogs again more often than its base rate', () => {
  let after = 0, afterFog = 0, all = 0, allFog = 0;
  for (let i = 1; i < zoneRows.length; i++) {
    if (zoneRows[i].S.weather.type === 'fog' || zoneRows[i - 1].S.weather.type === 'fog') continue;   // the zone's own fog, not the city's
    const f = zoneRows[i].z['bay-fog'].type === 'fog';
    all++; if (f) allFog++;
    if (zoneRows[i - 1].z['bay-fog'].type === 'fog') { after++; if (f) afterFog++; }
  }
  assert.ok(after >= 10 && afterFog / after > allFog / all + 0.1, 'P(fog|fog) ' + (afterFog / after).toFixed(2) + ' vs P(fog) ' + (allFog / all).toFixed(2));
});
t('rain is citywide: on a RAIN / STORM week every hood carries the city sky', () => {
  zoneRows.filter(r => r.S.weather.frontState === 'RAIN' || r.S.weather.frontState === 'STORM').forEach(r =>
    HOODS.forEach(h => assert.strictEqual(r.S.neighborhoodWeather[h].type, r.S.weather.type)));
});
t('streak counts the zone\'s own run of a sky across Cycles', () => {
  for (let i = 1; i < zoneRows.length; i++) {
    const a = zoneRows[i - 1].z.waterfront, b = zoneRows[i].z.waterfront;
    assert.strictEqual(b.streak, a.streakType === b.streakType ? a.streak + 1 : 1);
  }
});
t('two hoods in one zone share the sky, sit within 2°F', () => {
  newRun.forEach(r => {
    const a = r.S.neighborhoodWeather['Jack London'], b = r.S.neighborhoodWeather['Brooklyn'];
    assert.strictEqual(a.type, b.type); assert.ok(Math.abs(a.temp - b.temp) <= 2);
  });
});
t('cold start (no carry): every zone starts at streak 1', () => {
  const r = fire(NEW, 300, null);
  HOODS.forEach(h => assert.strictEqual(r.S.neighborhoodWeather[h].streak, 1));
});

console.log('T3 the dials');
t('absent config reads the seeds; a World_Config value moves the draw (hoodWxFogReach 0 → no own fog outside marine city weeks)', () => {
  const r0 = run(NEW, 101, 160, { hoodWxFogReach: 0 });
  r0.forEach(r => { if (r.S.weather.type !== 'fog') HOODS.forEach(h => assert.notStrictEqual(r.S.neighborhoodWeather[h].type, 'fog')); });
  assert.ok(newRun.slice(100, 160).some(r => r.S.weather.type !== 'fog' && HOODS.some(h => r.S.neighborhoodWeather[h].type === 'fog')), 'seeded run had zone fog in those Cycles');
});
t('a band edge on World_Config moves that zone only', () => {
  const a = fire(NEW, 200, null), b = fire(NEW, 200, null, { 'hoodWxHigh_inland': 0.6 });
  assert.ok(b.S.neighborhoodWeather.Fruitvale.temp > a.S.neighborhoodWeather.Fruitvale.temp);
  assert.strictEqual(b.S.neighborhoodWeather['Jack London'].temp, a.S.neighborhoodWeather['Jack London'].temp);
  assert.strictEqual(JSON.stringify(b.S.weather), JSON.stringify(a.S.weather));
});
t('the draw is deterministic: same Cycle, same carry → same hoods', () => {
  const a = fire(NEW, 222, null), b = fire(NEW, 222, null);
  assert.strictEqual(JSON.stringify(a.S.neighborhoodWeather), JSON.stringify(b.S.neighborhoodWeather));
});
t('no ctx.rngFor → throws by name (no fallback stream)', () => {
  assert.throws(() => fire(NEW, 200, null, null, { noRngFor: true }), /ctx\.rngFor missing/);
});
t('a zone band under 2°F throws by name in the draw', () => {
  assert.throws(() => NEW.drawZoneWeather_({ city: { temp: 60, type: 'clear', frontState: 'CLEAR' }, climate: { min: 50, max: 62 }, season: 'Spring', band: { low: 0.6, high: -0.5 }, fogChance: 0.2, fogReach: 2.5, ownSpread: 0.35, prev: null, marineRoll: 0.5 }, NEW.seededRng_(1)), /zone band is/);
});

console.log('T4 the record');
function recordCtx(existingCycles, hoodCycles) {
  hoodCycles = hoodCycles || [];
  const queued = [];
  const sb = sandbox(src('phase02-world-state/applyWeatherModel.js'));
  vm.runInContext(src('phase10-persistence/recordCycleWeather.js'), sb, { filename: 'recordCycleWeather.js' });
  sb.inWorldStamp_ = () => 'Y3C17';
  sb.initializePersistContext_ = ctx => { ctx.persist = {}; };
  sb.requireTab_ = (ss, n) => ss.getSheetByName(n);
  sb.queueAppendIntent_ = (ctx, tab, row) => queued.push({ kind: 'append', tab, rows: [row] });
  sb.queueBatchAppendIntent_ = (ctx, tab, rows) => queued.push({ kind: 'append', tab, rows });
  sb.queueEnsureTabIntent_ = (ctx, tab, headers) => queued.push({ kind: 'ensure', tab, headers });
  const r = fire(NEW, 121, null);
  const ctx = r.ctx;
  ctx.persist = {};
  const hoodTab = { getLastRow: () => 1 + hoodCycles.length * 22,
    getRange: (r, c, n, w) => { assert.deepStrictEqual([r, c, w], [2, 1, 1], 'the hood guard reads the CycleID column only');
      return { createTextFinder: v => ({ matchEntireCell: () => ({ findNext: () => hoodCycles.includes(Number(v)) ? {} : null }) }) }; } };
  ctx.ss = { getSheetByName: n => n === 'Cycle_Weather' ? { createTextFinder: v => ({ matchEntireCell: () => ({ findNext: () => existingCycles.includes(Number(v)) ? { getColumn: () => 1 } : null }) }) }
    : n === 'Neighborhood_Weather' && hoodCycles.length ? hoodTab : null };
  sb.recordCycleWeather_(ctx);
  return { queued, S: ctx.summary };
}
t('queues the ensure (exact header) and one row per hood, in header order', () => {
  const { queued, S } = recordCtx([]);
  const ens = queued.find(q => q.kind === 'ensure' && q.tab === 'Neighborhood_Weather');
  assert.deepStrictEqual(Array.from(ens.headers), ['CycleID', 'Neighborhood', 'WeatherZone', 'Type', 'Temp', 'Visibility', 'Streak', 'StreakType', 'Front', 'Timestamp']);
  const rows = queued.find(q => q.kind === 'append' && q.tab === 'Neighborhood_Weather').rows;
  assert.strictEqual(rows.length, HOODS.length);
  const wo = rows.find(r => r[1] === 'West Oakland');
  const w = S.neighborhoodWeather['West Oakland'];
  assert.deepStrictEqual(Array.from(wo), [121, 'West Oakland', 'bay-fog', w.type, w.temp, w.visibility, w.streak, w.streakType, S.weather.frontState, 'Y3C17']);
  assert.ok(queued.some(q => q.tab === 'Cycle_Weather'), 'the city row still queued');
});
t('a Cycle already on both tabs queues nothing', () => {
  const { queued } = recordCtx([121], [121]);
  assert.strictEqual(queued.length, 0);
});
t('agy F3: a Cycle on Cycle_Weather whose hood rows never landed queues the hood rows only', () => {
  const { queued } = recordCtx([121], [120]);
  assert.ok(!queued.some(q => q.tab === 'Cycle_Weather'), 'no second city row');
  assert.strictEqual(queued.find(q => q.kind === 'append' && q.tab === 'Neighborhood_Weather').rows.length, HOODS.length);
});
t('agy F3: hood rows already kept for the Cycle are not appended again', () => {
  const { queued } = recordCtx([], [121]);
  assert.ok(queued.some(q => q.tab === 'Cycle_Weather'), 'the city row still queued');
  assert.ok(!queued.some(q => q.tab === 'Neighborhood_Weather'), 'no duplicate hood block');
});
t('agy F1: a throw part-way through the hoods leaves no partial hood set', () => {
  const tenth = HOODS[9], was = G.zone[tenth];
  G.zone[tenth] = 'no-such-zone';
  let threw = null, S = null;
  try {
    const cycle = 121, cal = calendar(cycle);
    const ctx = { summary: { cycleId: cycle, absoluteCycle: cycle, simMonth: cal.month, season: cal.season, cycleOfYear: cal.coy, holiday: 'none', holidayPriority: 'none', previousCycleState: null },
      config: { cycleCount: cycle - 1 }, ss: { getSheetByName: n => n === 'Neighborhood_Map' ? { getDataRange: () => ({ getValues: () => mapSheet() }) } : null } };
    S = ctx.summary;
    try { NEW.loadCanonNeighborhoods_(ctx); ctx.rng = NEW.seededRng_(cycle); ctx.rngFor = salt => NEW.seededRngFor_(cycle, salt); NEW.applyWeatherModel_(ctx); } catch (e) { threw = e; }
  } finally { G.zone[tenth] = was; }
  assert.ok(threw, 'the unknown zone throws');
  assert.strictEqual(Object.keys(S.neighborhoodWeather || {}).length, 0, 'no partial hood set');
  assert.strictEqual(Object.keys(S.hoodWeatherTracking || {}).length, 0, 'no partial zone carry');
});

console.log('T5 the self-arm');
function configSheet(rows) {
  const values = [['Key', 'Value', 'Description']].concat(rows);
  return {
    values,
    sheet: { getDataRange: () => ({ getValues: () => values.map(r => r.slice()) }), getLastRow: () => values.length,
      getRange: (row, col, n) => ({ setValues: v => { v.forEach(x => values.push(x)); } }) }
  };
}
t('seeds every engine.374 key once; a second open seeds nothing', () => {
  const cs = configSheet([['cycleCount', 120, '']]);
  const ss = { getSheetByName: n => n === 'World_Config' ? cs.sheet : null };
  assert.strictEqual(NEW.ensureEngine374Config_(ss).configSeeded, NEW.ENGINE374_CONFIG_SEEDS.length);
  assert.strictEqual(NEW.ensureEngine374Config_(ss).configSeeded, 0);
});
t('a band that leaves under 2°F in the narrowest month stops the open by name', () => {
  const cs = configSheet([['hoodWxLow_hills', 0.6, ''], ['hoodWxHigh_hills', -0.3, '']]);
  assert.throws(() => NEW.ensureEngine374Config_({ getSheetByName: () => cs.sheet }), /zone band under 2°F.*hills/);
});
t('every zone the weather model and the city dynamics know has both band edges seeded', () => {
  const keys = NEW.ENGINE374_CONFIG_SEEDS.map(s => s[0]);
  const zones = Object.keys(NEW.WEATHER_ZONES_);
  const cd = (src('phase02-world-state/applyCityDynamics.js').match(/var HOOD_WEATHER_ZONES = (\[[^\]]+\])/) || [])[1];
  zones.concat(JSON.parse(cd.replace(/'/g, '"'))).forEach(z => assert.ok(keys.includes('hoodWxLow_' + z) && keys.includes('hoodWxHigh_' + z), z));
});
t('ensureEngine374Config_ runs in the open, with the other self-arms', () => {
  assert.ok(/ensureEngine374Config_\(ss\);/.test(src('phase01-config/godWorldEngine2.js')));
});

// E374_STATS=1 prints the plan's bench figures (old = the engine.374 base, new = this tree, same seeds).
if (process.env.E374_STATS) {
  const ZS = ['bay-fog', 'waterfront', 'lake', 'urban-core', 'urban-corridor', 'moderate', 'piedmont-edge', 'hills', 'valley', 'inland'];
  const rep = z => HOODS.find(h => G.zone[h] === z);
  const yrs = (TO - FROM + 1) / 52;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const pct = (a, q) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(q * (a.length - 1))]; };
  console.log('\nE374 bench: ' + (TO - FROM + 1) + ' chained Cycles x ' + HOODS.length + ' hoods = ' + (TO - FROM + 1) * HOODS.length + ' hood-weeks');
  console.log('fog city weeks: ' + newRun.filter(r => r.S.weather.type === 'fog').length + '; HEAT-front weeks: ' + newRun.filter(r => r.S.weather.frontState === 'HEAT').length);
  for (const [name, R] of [['old', oldRun], ['new', newRun]]) {
    const off = n => sum(R.map(r => HOODS.filter(h => Math.abs(r.S.neighborhoodWeather[h].temp - r.S.weather.temp) >= n).length));
    const ownFog = sum(R.map(r => HOODS.filter(h => r.S.neighborhoodWeather[h].type === 'fog' && r.S.weather.type !== 'fog').length));
    const hot = sum(R.map(r => HOODS.filter(h => r.S.neighborhoodWeather[h].type === 'hot').length));
    const anyFog = R.filter(r => HOODS.some(h => r.S.neighborhoodWeather[h].type === 'fog')).length;
    const spread = R.map(r => Math.max(...HOODS.map(h => r.S.neighborhoodWeather[h].temp)) - Math.min(...HOODS.map(h => r.S.neighborhoodWeather[h].temp)));
    const sg = R.filter(r => [6, 7, 8, 9].includes(r.S.simMonth)).map(r => r.S.neighborhoodWeather.Fruitvale.temp - r.S.neighborhoodWeather['Jack London'].temp);
    const hw = R.filter(r => r.S.weatherEvents.some(e => e.type === 'heat_wave')).map(r => 'C' + r.S.cycleId + ' ' + JSON.stringify(r.S.weatherEvents.find(e => e.type === 'heat_wave').hoods));
    console.log(name + ': hood-weeks >=3F off city ' + off(3) + ', >=4F ' + off(4) + '; own fog (city not fog) ' + ownFog + '; hood hot ' + hot +
      '; weeks with any hood fog ' + anyFog + '; city spread p50 ' + pct(spread, 0.5) + ' p90 ' + pct(spread, 0.9) +
      '; summer inland-waterfront mean ' + (sum(sg) / sg.length).toFixed(1) + ' p90 ' + pct(sg, 0.9) + ' max ' + Math.max(...sg) + '; heat waves ' + hw.join(', '));
    const nonFog = R.filter(r => r.S.weather.type !== 'fog' && r.S.weather.frontState !== 'RAIN' && r.S.weather.frontState !== 'STORM');
    const d = (rows, h) => sum(rows.map(r => r.S.neighborhoodWeather[h].temp - r.S.weather.temp)) / rows.length;
    const summer = R.filter(r => [6, 7, 8].includes(r.S.simMonth)), winter = R.filter(r => [12, 1, 2].includes(r.S.simMonth));
    const hot80 = R.filter(r => r.S.weather.frontState === 'HEAT');
    console.log('| Zone | own fog weeks a year (city not foggy) | summer vs city | winter vs city | HEAT-front weeks vs city |\n|---|---|---|---|---|');
    ZS.forEach(z => { const h = rep(z); const f = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '°';
      console.log('| ' + z + ' | ' + (nonFog.filter(r => r.S.neighborhoodWeather[h].type === 'fog').length / yrs).toFixed(1) + ' | ' + f(d(summer, h)) + ' | ' + f(d(winter, h)) + ' | ' + (hot80.length ? f(d(hot80, h)) : '—') + ' |'); });
  }
}

console.log('T6 storms and floods by zone');
const inZones = zs => HOODS.filter(h => zs.includes(zoneOf(h)));
const FLOOD_HOODS = inZones(['waterfront', 'bay-fog', 'lake']);
const STORM_HOODS = inZones(['waterfront', 'bay-fog', 'hills']);
const evs = (rs, type) => rs.flatMap(r => (r.S.weatherEvents || []).filter(e => e.type === type));
t('the seeds: floods waterfront, bay-fog, lake; storms waterfront, bay-fog, hills', () => {
  const d = NEW.hoodWeatherDials_({ config: {} });
  assert.strictEqual(d.hoodWxFloodZones, 'waterfront,bay-fog,lake');
  assert.strictEqual(d.hoodWxStormZones, 'waterfront,bay-fog,hills');
});
t('every flood in ten years names exactly the flood-zone hoods (' + FLOOD_HOODS.length + ')', () => {
  const f = evs(newRun, 'flood_conditions');
  assert.ok(f.length >= 3, 'floods in the run: ' + f.length);
  f.forEach(e => assert.strictEqual(JSON.stringify(e.hoods), JSON.stringify(FLOOD_HOODS), 'C' + e.cycle));
});
t('every storm in ten years names exactly the storm-zone hoods (' + STORM_HOODS.length + ')', () => {
  const st = evs(newRun, 'storm');
  assert.ok(st.length >= 3, 'storms in the run: ' + st.length);
  st.forEach(e => assert.strictEqual(JSON.stringify(e.hoods), JSON.stringify(STORM_HOODS), 'C' + e.cycle));
});
t('inland and valley hoods are named by neither', () => {
  inZones(['inland', 'valley']).forEach(h => { assert.ok(!FLOOD_HOODS.includes(h) && !STORM_HOODS.includes(h), h); });
});
t('storms and floods fire on the same Cycles as before — only who they name moved', () => {
  ['storm', 'flood_conditions'].forEach(ty => assert.strictEqual(JSON.stringify(evs(newRun, ty).map(e => e.cycle)), JSON.stringify(evs(oldRun, ty).map(e => e.cycle)), ty));
});
t('a storm\'s hood lines go to the storm-zone hoods', () => {
  const r = newRun.find(x => (x.S.weatherEvents || []).some(e => e.type === 'storm'));
  STORM_HOODS.forEach(h => assert.ok((r.S.weatherEventPools.neighborhood[h] || []).some(l => l.indexOf('storm') !== -1), h));
});
t('a sheet value moves them: storms on inland alone name only the inland hoods', () => {
  const rs = run(NEW, FROM, TO, { hoodWxStormZones: 'inland' });
  assert.ok(evs(rs, 'storm').length >= 3);
  evs(rs, 'storm').forEach(e => assert.strictEqual(JSON.stringify(e.hoods), JSON.stringify(inZones(['inland']))));
});
t('an unknown zone throws by name, on an ordinary week', () => {
  assert.throws(() => fire(NEW, 5, null, { hoodWxFloodZones: 'waterfront,seaside' }), /hoodWxFloodZones names zone "seaside"/);
});
t('no fixed hood-name list is left in the weather file', () => {
  assert.ok(!/WEATHER_(FLOOD_PRONE|STORM_EXPOSED)_HOODS/.test(src('phase02-world-state/applyWeatherModel.js')));
});
t('the zone lists are refused at the self-arm when not the shape', () => {
  assert.throws(() => NEW.inspectEngine94Config_([['Key', 'Value', 'Description'], ['hoodWxStormZones', 'Water Front!', '']], NEW.ENGINE374_CONFIG_SEEDS), /invalid World_Config.hoodWxStormZones/);
});

console.log('\nengine374HoodWeather: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
