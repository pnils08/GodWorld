#!/usr/bin/env node
/**
 * engine374HoodWeatherPicture.js — engine.374: what the weather by neighborhood
 * would have been for recorded Cycles, under the engine.374 code. Offline,
 * read-only, no sheet, no model call.
 *
 * The city draw cannot be re-run for a past Cycle (draws before Phase 2 feed
 * it), so this takes the city week the engine actually wrote — Riley_Digest
 * .Weather, frozen in scripts/fixtures/e374-city-weather-c100-c120.json — and
 * runs the engine's own zone step on it: drawZoneWeather_ from
 * phase02-world-state/applyWeatherModel.js, the ENGINE374_CONFIG_SEEDS dials,
 * the engine's salted streams (seededRngFor_(cycle, 'hood-weather:C<cycle>:<zone>') and the
 * Cycle's one marine roll on 'hood-weather:C<cycle>:marine'),
 * seed = the Cycle, as initializeSeededRng_ sets it), and the zone carry chained
 * Cycle to Cycle from the fixture's first Cycle (the warm-up). Shown per
 * WeatherZone; a hood sits within ±1°F of its zone (the kept ctx.rng draw,
 * which needs the full Cycle and is not reproduced here).
 *
 * Usage: node scripts/engine374HoodWeatherPicture.js [fromCycle] [toCycle]   (default 113 120)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const G = require('./fixtures/hood-geography.json');
const FIX = require('./fixtures/e374-city-weather-c100-c120.json');

const sb = { console, Logger: { log() {} } };
vm.createContext(sb);
['utilities/cycleModes.js', 'phase01-config/engine94SheetContract.js', 'phase02-world-state/applyWeatherModel.js']
  .forEach(rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel }));

const from = Number(process.argv[2] || 113), to = Number(process.argv[3] || 120);
const dials = sb.hoodWeatherDials_({ config: {} });
const zones = [...new Set(Object.values(G.zone))];
const hoodsOf = z => Object.keys(G.zone).filter(h => G.zone[h] === z).sort();
const ORDER = ['bay-fog', 'waterfront', 'lake', 'urban-core', 'urban-corridor', 'moderate', 'piedmont-edge', 'hills', 'valley', 'inland'];
zones.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

const cityRows = {};
try {
  fs.readFileSync(path.join(ROOT, 'output', 'beats', 'Cycle_Weather.jsonl'), 'utf8').split('\n').filter(Boolean)
    .map(l => JSON.parse(l)).forEach(r => { cityRows[Number(r.CycleID)] = r; });
} catch (_) { /* the dump is optional; the fixture carries the city week */ }

let carry = {};
const byCycle = {};
for (const c of FIX.cycles) {
  const climate = sb.OAKLAND_MONTHLY_CLIMATE[c.month];
  const next = {};
  byCycle[c.cycle] = {};
  const marineRoll = sb.seededRngFor_(c.cycle, 'hood-weather:C' + c.cycle + ':marine')();
  for (const z of zones) {
    const zw = sb.drawZoneWeather_({
      city: c.weather, climate, season: c.season,
      band: { low: dials['hoodWxLow_' + z], high: dials['hoodWxHigh_' + z] },
      fogChance: sb.WEATHER_ZONES_[z].fogChance, fogReach: dials.hoodWxFogReach, ownSpread: dials.hoodWxOwnSpread,
      prev: carry[z] || null,
      marineRoll
    }, sb.seededRngFor_(c.cycle, 'hood-weather:C' + c.cycle + ':' + z));
    byCycle[c.cycle][z] = zw;
    next[z] = { t: zw.streakType, n: zw.streak, f: zw.fog ? 1 : 0 };
  }
  carry = next;
}

const cycles = FIX.cycles.map(c => c.cycle).filter(c => c >= from && c <= to);
const cell = w => w.type + ' ' + Math.round(w.temp) + '°';
const lines = [];
lines.push('| Where | ' + cycles.map(c => 'C' + c).join(' | ') + ' |');
lines.push('|---|' + cycles.map(() => '---').join('|') + '|');
lines.push('| **City row (what was recorded)** | ' + cycles.map(c => {
  const r = cityRows[c]; const w = FIX.cycles.find(x => x.cycle === c).weather;
  return r ? r.Type + ' ' + r.Temp + '°' : w.type + ' ' + w.temp + '°';
}).join(' | ') + ' |');
for (const z of zones) {
  lines.push('| ' + z + ' — ' + hoodsOf(z).join(', ') + ' | ' + cycles.map(c => cell(byCycle[c][z])).join(' | ') + ' |');
}
console.log(lines.join('\n'));
console.log('\nWarm-up from C' + FIX.cycles[0].cycle + '; city front by Cycle: ' + cycles.map(c => 'C' + c + ' ' + FIX.cycles.find(x => x.cycle === c).weather.frontState).join(', '));
