#!/usr/bin/env node
/**
 * buildEnvironmentSlice.js — Noah Tan's weather / environment slice (pipeline.68 Task 4).
 * pipeline.111 (builder 2026-11-23: "Same approach as the rest"): his record is the city's weather and environment —
 *   Cycle_Weather: this cycle's row and the last seven beside it (type, temperature, impact, comfort, mood, streak,
 *     advisories, alerts)
 *   output/world_summary_c{N}.md: the chaos events (fires, outages, crises) and the season-feel citizens (Who Lived It)
 *   output/neighborhood_texture_c{N}.md: each hood's line that names the weather or the air (fog, smoke, wind …)
 *   LifeHistory_Log: citizens' own weather and season lines this cycle, each person with their line
 *   Neighborhood_Weather (engine.374): each hood's own sky this cycle and its last seven — zone, type, temperature,
 *     visibility under 10, streak — read soft (the tab exists from the first fire that writes it; before, none)
 * No angle, no hooks. No air quality, rain total or tide is modeled.
 * Artifacts: output/slices/c{N}/noah-tan.md · output/cron-compare/environment_slice_c{N}.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./beatSliceKit');
const seasonFeel = require('./buildSeasonFeelSlice');

const SEAT = {
  slug: 'noah-tan', name: 'Noah Tan', popid: 'POP-00157', desk: 'civic',
  kind: 'beat-weather', domain: 'environment', artifact: 'environment', builder: 'buildEnvironmentSlice.js',
  version: 'ENVIRONMENT-SLICE-6', nameRe: /noah\s*tan/i,
  tabs: ['Cycle_Weather', 'LifeHistory_Log'],
  approach: '',
  roomIsYours: '',
  build
};

// pipeline.131 Cut 6: bare "cold", "hot" and "air" pulled a drink on the porch, a cup of hot tea and "anticipation hangs in the
// air" (C119: 3 + 1 + 7 of 8 hits not weather). "the season starting to turn" is not taken: at C119 it rides "bought a
// new A's jersey and …" — the ball season (agy Cut 6 F3 suggested it; measured, dropped). A "like weather" simile is out. Those words now count only in a weather phrase; "seasonal change" counts (bare "seasonal" pulled 11 "enjoyed the seasonal atmosphere" holiday lines).
const WEATHER_WORDS = /\b(fog|foggy|rain|rained|raining|drizzle|wind|windy|breeze|breezy|heat|humid|chill|chilly|frost|smoke|smoky|haze|hazy|storm|sunset|sunrise|sunshine|sunny|overcast|cloud|clouds|tide|mist|misty|(?<!like )weather|seasonal change|the evening cool|looked cold|the cold|cold (?:snap|front|morning|night|wind|rain|air|spell)|air quality|in the (?:cold|heat))\b/i;
const RECENT = 7;
const PEOPLE_CAP = 25;

function build(cycle, { root, beats, profiles }) {
  const rows = (beats.Cycle_Weather || []).filter(r => K.num(r.CycleID) != null).sort((a, b) => K.num(a.CycleID) - K.num(b.CycleID));
  const now = rows.find(r => K.num(r.CycleID) === cycle);
  if (!now) return K.emptySlice(SEAT, cycle, 'no Cycle_Weather row for C' + cycle);
  const recent = rows.filter(r => K.num(r.CycleID) < cycle).slice(-RECENT);
  const src = 'output/beats/Cycle_Weather.jsonl CycleID ' + cycle;
  const streak = K.num(now.Streak);
  const facts = [{
    text: 'This cycle: ' + now.Type + ', ' + now.Temp + '°F' + (now.Impact ? ', impact ' + now.Impact : '') +
      (now.Comfort ? ', comfort ' + now.Comfort : '') + (now.Mood ? ', mood ' + now.Mood : '') +
      (streak > 1 ? ', ' + streak + ' cycles of ' + now.StreakType : '') + (now.Advisory ? ', advisory: ' + now.Advisory : '') + (now.Alerts ? ', alerts: ' + now.Alerts : ''),
    src
  }];
  if (recent.length) {
    facts.push({ text: 'Last ' + recent.length + ' cycles: ' + recent.map(r => 'C' + r.CycleID + ' ' + r.Type + ' ' + r.Temp + '°F' + (r.Alerts ? ' (alerts: ' + r.Alerts + ')' : '')).join(', '), src: 'output/beats/Cycle_Weather.jsonl' });
  }
  // engine.374: the weather by neighborhood — every hood's row, ordered by its WeatherZone then its name (the record's
  // own columns; no hood is picked or ranked). Beats in hand (tests, the run) or the dump, soft: no file, no rows.
  const hoodRows = (beats.Neighborhood_Weather || K.loadBeatTabsSoft(root, cycle, 'Neighborhood_Weather'))
    .filter(r => K.num(r.CycleID) != null && String(r.Neighborhood || '').trim());
  const hoodOrder = (a, b) => String(a.WeatherZone || '').localeCompare(String(b.WeatherZone || '')) || String(a.Neighborhood).localeCompare(String(b.Neighborhood));
  const hoodNow = hoodRows.filter(r => K.num(r.CycleID) === cycle).sort(hoodOrder);
  const hoodSky = r => r.Type + ' ' + r.Temp + '°F' + (K.num(r.Visibility) != null && K.num(r.Visibility) < 10 ? ', visibility ' + r.Visibility : '');
  for (const r of hoodNow) {
    const n = K.num(r.Streak);
    facts.push({ text: 'C' + cycle + ' ' + r.Neighborhood + ' (' + r.WeatherZone + '): ' + hoodSky(r) + (n > 1 ? ', ' + n + ' cycles of ' + r.StreakType : ''),
      src: 'output/beats/Neighborhood_Weather.jsonl CycleID ' + cycle + ' ' + r.Neighborhood });
  }
  const hoodRecent = {};
  for (const r of hoodRows.filter(x => K.num(x.CycleID) < cycle && K.num(x.CycleID) >= cycle - RECENT).sort((a, b) => K.num(a.CycleID) - K.num(b.CycleID))) {
    (hoodRecent[r.Neighborhood] = hoodRecent[r.Neighborhood] || []).push(r);
  }
  for (const r of hoodNow.length ? hoodNow : []) {
    const past = hoodRecent[r.Neighborhood] || [];
    if (past.length) facts.push({ text: r.Neighborhood + ' last ' + past.length + (past.length === 1 ? ' cycle: ' : ' cycles: ') + past.map(p => 'C' + p.CycleID + ' ' + hoodSky(p)).join(', '),
      src: 'output/beats/Neighborhood_Weather.jsonl ' + r.Neighborhood });
  }
  const people = [];
  const add = (p, why) => {
    if (!p || !p.popid || p.popid === SEAT.popid || K.isMediaStaff(profiles, p.popid) || people.some(x => x.popid === p.popid) || people.length >= PEOPLE_CAP) return;
    if (why) p.profile = p.profile + ' — ' + why;
    people.push(p);
  };
  let md = '';
  try { md = fs.readFileSync(path.join(root, 'output', 'world_summary_c' + cycle + '.md'), 'utf8'); } catch (_) { md = ''; }
  // pipeline.131 Cut 6 (agy F4 of the map): the summary's weather line carries what Cycle_Weather does not — wind,
  // humidity, visibility — said as the record says them (no units it does not give).
  {
    const wl = (md.match(/\*\*Weather:\*\*\s*([^|\n]+)/) || [])[1] || '';
    const bits = [];
    const wind = wl.match(/\b([NSEW]{1,3} \d+(?:\.\d+)? mph)\b/); if (wind) bits.push('wind ' + wind[1]);
    const hum = wl.match(/\bhumidity (\d+(?:\.\d+)?)/); if (hum) bits.push('humidity ' + hum[1]);
    const vis = wl.match(/\bvisibility (\d+(?:\.\d+)?)/); if (vis) bits.push('visibility ' + vis[1]);
    if (bits.length) facts.push({ text: 'Also on the weather line this cycle: ' + bits.join(', '), src: 'output/world_summary_c' + cycle + '.md **Weather:**' });
  }
  if (md) {
    const lines = md.split('\n');
    const ci = lines.findIndex(l => l.startsWith('### chaos-event'));
    for (let k = ci + 1; ci >= 0 && k < lines.length && !lines[k].startsWith('#'); k++) {
      if (lines[k].startsWith('- ')) facts.push({ text: lines[k].slice(2).trim(), src: 'output/world_summary_c' + cycle + '.md ## What Moved › chaos-event (Ripple_Ledger)' });
    }
    try {
      for (const row of seasonFeel.parseSeasonFeel(md, cycle, { root }).moved) {
        if (!WEATHER_WORDS.test(String(row.text || ''))) continue;   // the section carries faith, food and events too — not his
        facts.push({ text: row.text, src: row.src });
        for (const [i, popid] of (row.popids || []).entries()) {
          const p = K.personFromProfile(profiles, popid, 'lived the weather this cycle (Who Lived It)', row.hood) ||
            K.person(popid, String((row.citizens || [])[i] || popid).replace(/\s*\(POP-[\d]+\)\s*/g, '').trim(), null, row.hood || null, 'lived the weather this cycle (Who Lived It)');
          add(p, 'lived the weather this cycle');
        }
      }
    } catch (_) { /* no season-feel section */ }
  }
  // Each hood's texture line that names the weather or the air.
  const tex = path.join(root, 'output', 'neighborhood_texture_c' + cycle + '.md');
  if (fs.existsSync(tex)) {
    let hood = null;
    for (const line of fs.readFileSync(tex, 'utf8').split('\n')) {
      const m = line.match(/^###\s+(.+?)\s*$/);
      if (m) { hood = m[1]; continue; }
      // pipeline.131 Cut 6: a divider or a higher heading ends the hood — the file's '---' and its "_Generated by …_"
      // footer were read as the last hood's texture (East Oakland at C119)
      if (/^---\s*$/.test(line) || /^#{1,2}\s/.test(line)) { hood = null; continue; }
      if (hood && line.trim() && !line.startsWith('#') && WEATHER_WORDS.test(line)) facts.push({ text: hood + ': ' + line.trim(), src: 'output/neighborhood_texture_c' + cycle + '.md ### ' + hood });
    }
  }
  // Citizens' own weather and season lines.
  for (const r of (beats.LifeHistory_Log || []).filter(r => String(r.Cycle) === String(cycle) && String(r.EventText || '').trim() &&
      (/(^|\|)source:season(\||$)/.test(String(r.EventTag || '')) || WEATHER_WORDS.test(String(r.EventText))))) {
    const popid = String(r.POPID || '').toUpperCase();
    const why = 'C' + cycle + (r.Neighborhood ? ' in ' + r.Neighborhood : '') + ': ' + String(r.EventText).trim();
    add(K.personFromProfile(profiles, popid, why, r.Neighborhood), why);
  }
  const last = recent[recent.length - 1];
  return K.makeSlice(SEAT, cycle, beats, {
    ref: 'the weather and environment record of C' + cycle, hood: null, label: 'the weather and environment record of C' + cycle,
    angle: 'the weather and environment record of C' + cycle, hookLine: '',
    facts, people, peopleCap: PEOPLE_CAP, factCap: Math.max(12, facts.length),
    deltas: { state: recent.length ? 'PRIOR_CYCLE_IN_TABLE' : 'NO_PRIOR_CYCLE', vs: last ? K.num(last.CycleID) : null },
    hooks: [], note: null,
    extra: { weather: now, recent, hoods: hoodNow, hoodRecent }
  });
}

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildEnvironmentSlice: W.build, writeEnvironmentSlice: W.write, loadEnvironmentSlice: W.load,
  isEnvironmentSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
