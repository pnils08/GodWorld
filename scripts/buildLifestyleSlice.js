#!/usr/bin/env node
/**
 * buildLifestyleSlice.js — Sharon Okafor's record: Oakland's nightlife and evenings (pipeline.111, builder
 * 2026-11-21: "fame isnt her beat but she may she famous people crossover into her beat, but her tools will give
 * her that context"; "instruct her on what her beat is and to report on the nightlight around Oakland").
 *
 * The record as the engine wrote it this Cycle, no line made the story:
 *   output/world_summary_c{N}.md  ## Evening Texture (Riley_Digest): venues, nightlife, city events, sightings, media
 *   output/world_summary_c{N}.md  ## What Moved › city-event, lifestyle-sighting, game-night-texture rows
 *   Oakland_Sports_Feed (read fail-soft) — the Cycle's Oaks / A's game results; LifeHistory_Log Undocked-Audience — the
 *     UNDOCKED night (builder 2026-12-08: these events land, covered as her lifestyle angle; no angle is written for her)
 *   output/carry_forward_c{N}.json PREV_EVENING_JSON — the engine's evening snapshot: crowd score by hood, evening
 *     safety and traffic, where the famous were seen (pipeline.131 Cut 6, N3)
 *   LifeHistory_Log (this Cycle, source:prevEvening) — each citizen's own line about the night before:
 *     every evening:<kind> the rows carry, a night out in a named room first (EVENING_RANK, pipeline.131 Cut 6).
 *     These are the people her beat touched. engine.387: the night's mood lines (evening:vibe) rank after city events,
 *     with this Cycle's game-night lines (source:sports|gameNight) beside them, labelled "game night C<N>".
 * Sighted names resolve to their ledger rows. Fame (Cultural_Ledger) is no longer on the slice; her sheet tool
 * reads it. A Cycle with nothing on the evening record leaves her slice empty, and she sits the day out.
 * Artifacts: output/slices/c{N}/sharon-okafor.md · output/cron-compare/lifestyle_slice_c{N}.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./beatSliceKit');

const SEAT = {
  slug: 'sharon-okafor', name: 'Sharon Okafor', popid: 'POP-00159', desk: 'culture',
  kind: 'beat-lifestyle', domain: 'lifestyle', artifact: 'lifestyle', builder: 'buildLifestyleSlice.js',
  version: 'LIFESTYLE-SLICE-7', nameRe: /sharon\s*okafor/i,
  tabs: ['LifeHistory_Log'],
  approach: '',
  roomIsYours: '',
  build
};

// Most-night-out first: a citizen with two evening lines keeps the higher one.
// pipeline.131 Cut 6: every kind the rows carry is ranked (C119: nightOut, dinedOut, sawFamous, cityEvent, watched and
// watchedSports were unranked and sank below crowd / safety / traffic moods); a night out in a named room leads.
// engine.387 Task 10 (a): the night's mood lines (evening:vibe) and this Cycle's game-night lines (source:sports|gameNight,
// kind gameNight) rank right after the city events, so they sit at a fixed place inside PEOPLE_CAP.
const EVENING_RANK = ['nightOut', 'dinedOut', 'sawFamous', 'nightlife', 'cityEventAttend', 'cityEvent', 'vibe', 'gameNight', 'crowd', 'watchedSports', 'watched', 'safety', 'traffic'];
const PEOPLE_CAP = 30;

function summaryLines(root, cycle) {
  const file = path.join(root, 'output', 'world_summary_c' + cycle + '.md');
  return fs.readFileSync(file, 'utf8').split('\n');   // no summary is a broken chain: loud, like every beat seat
}

function sectionRows(lines, startsWith) {
  const i = lines.findIndex(l => l.startsWith(startsWith));
  if (i < 0) return [];
  const out = [];
  for (let j = i + 1; j < lines.length && !lines[j].startsWith('#'); j++) {
    const t = lines[j].trim();
    if (t.startsWith('- ')) out.push(t.slice(2).replace(/\*\*/g, ''));
  }
  return out;
}

function eveningLines(beats, cycle) {
  return (beats.LifeHistory_Log || [])
    .filter(r => String(r.Cycle) === String(cycle) && /(^|\|)source:prevEvening(\||$)/.test(String(r.EventTag || '')))
    .map(r => ({
      popid: String(r.POPID || '').toUpperCase(),
      text: String(r.EventText || '').trim(),
      kind: (String(r.EventTag).match(/(?:^|\|)evening:([^|]+)/) || [])[1] || null,
      hood: String(r.Neighborhood || '').trim() || null
    }))
    .filter(e => /^POP-\d+$/.test(e.popid) && e.text);
}

// engine.387 Task 10 (a): this Cycle's game-night lines (generateCitizensEvents.js gameNightPool, tags source:sports|gameNight)
// — the game shaped the citizen's day this Cycle, not the night before; labelled as such.
function gameNightLines(beats, cycle) {
  return (beats.LifeHistory_Log || [])
    .filter(r => String(r.Cycle) === String(cycle) && /(^|\|)source:sports(\||$)/.test(String(r.EventTag || '')) && /(^|\|)gameNight(\||$)/.test(String(r.EventTag || '')))
    .map(r => ({ popid: String(r.POPID || '').toUpperCase(), text: String(r.EventText || '').trim(), kind: 'gameNight', hood: String(r.Neighborhood || '').trim() || null }))
    .filter(e => /^POP-\d+$/.test(e.popid) && e.text);
}

function eveningSnapshotFacts(root, cycle) {
  const night = K.carriedEvening(root, cycle);   // this Cycle's own evening (carry_forward_c{N})
  if (!night) return [];
  const { ev, src } = night;
  const out = [];
  const crowds = Object.entries(ev.topCrowds || {}).filter(([h, n]) => h && Number(n) > 0);
  if (crowds.length) out.push({ text: 'Evening crowds C' + cycle + ' (crowd score by neighborhood): ' + crowds.map(([h, n]) => h + ' ' + n).join(', '), src });
  const st = [ev.eveningSafety && 'evening safety ' + ev.eveningSafety, ev.eveningTraffic && 'evening traffic ' + ev.eveningTraffic].filter(Boolean);
  if (st.length) out.push({ text: 'The evening C' + cycle + ': ' + st.join('; '), src });
  const seen = (ev.famousSeen || []).filter(x => x && x.name && x.venue);
  if (seen.length) out.push({ text: 'Where the famous were seen C' + cycle + ': ' + seen.map(x => x.name + ' at ' + x.venue + (x.neighborhood ? ' (' + x.neighborhood + ')' : '')).join(', '), src });
  return out;
}

function gameNightFacts(root, cycle, beats) {
  let feed = beats.Oakland_Sports_Feed;
  if (!feed) { try { feed = K.loadBeatTabs(root, cycle, ['Oakland_Sports_Feed']).Oakland_Sports_Feed; } catch (_) { feed = []; } }
  const out = [];
  for (const r of (feed || []).filter(r => String(r.Cycle) === String(cycle) && String(r.EventType || '').trim() === 'game-result' && /^(Oaks|A's)$/.test(String(r.TeamsUsed || '').trim()))) {
    const first = (String(r.Notes || '').trim().match(/^.*?[.!?](?=\s|$)/) || [String(r.Notes || '').trim()])[0];
    if (!first) continue;
    out.push({ text: 'Game night C' + cycle + ' (' + String(r.TeamsUsed).trim() + '): ' + first + (r.FanSentiment ? ' Fans: ' + String(r.FanSentiment).trim() + '.' : ''),
      src: 'output/beats/Oakland_Sports_Feed.jsonl @C' + cycle + ' game-result' });
  }
  // UNDOCKED: the citizens' own lines about the show's night — how many, where, doing what (watch / wager / argue …)
  const und = (beats.LifeHistory_Log || []).filter(r => String(r.Cycle) === String(cycle) && /(^|\|)Undocked-Audience(\||$)/.test(String(r.EventTag || '')) &&
    /^POP-\d+$/i.test(String(r.POPID || '').trim()));
  if (und.length) {
    const tally = key => { const m = new Map(); for (const r of und) { const k = key(r); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
    const who = new Set(und.map(r => String(r.POPID).trim().toUpperCase())).size;
    const hoods = tally(r => String(r.Neighborhood || '').trim());
    const kinds = tally(r => (String(r.EventTag).match(/ecl:kind:([^|]+)/) || [])[1] || 'watch');
    out.push({ text: 'UNDOCKED night C' + cycle + ': ' + und.length + ' lines from ' + who + ' citizens — lines by neighborhood: ' + hoods.slice(0, 5).map(([h, n]) => h + ' ' + n).join(', ') +
      (hoods.length > 5 ? ' (and ' + (hoods.length - 5) + ' more neighborhoods)' : '') + '; lines by kind: ' + kinds.map(([k, n]) => n + ' ' + k).join(', '),
      src: 'output/beats/LifeHistory_Log.jsonl @C' + cycle + ' Undocked-Audience' });
  }
  return out;
}

function build(cycle, { root, beats, profiles }) {
  const ws = summaryLines(root, cycle);
  const facts = [];
  for (const t of sectionRows(ws, '## Evening Texture')) facts.push({ text: t, src: 'output/world_summary_c' + cycle + '.md ## Evening Texture' });
  for (const t of sectionRows(ws, '### city-event')) facts.push({ text: t, src: 'output/world_summary_c' + cycle + '.md ## What Moved › city-event (Ripple_Ledger)' });
  for (const t of sectionRows(ws, '### lifestyle-sighting')) facts.push({ text: t, src: 'output/world_summary_c' + cycle + '.md ## What Moved › lifestyle-sighting (Ripple_Ledger)' });
  for (const t of ws.filter(l => /^- game-night-texture\b/.test(l))) facts.push({ text: t.slice(2), src: 'output/world_summary_c' + cycle + '.md ## What Moved › game-night-texture (Ripple_Ledger)' });
  // pipeline.131 Cut 6 (N3): the engine's own snapshot of this Cycle's evening (finalizeCycleState.js
  // snapshotEveningForCarryForward_, saved as PREV_EVENING_JSON) holds what the summary's Evening Texture does not:
  // the crowd score by hood, the evening's safety and traffic, and where each famous face was seen. Only those —
  // the food trend repeats the summary, and its nightlife volume / streaming trend are other fields of the same
  // name. Read fail-soft: no file, or a snapshot of another Cycle, adds nothing.
  for (const f of eveningSnapshotFacts(root, cycle)) facts.push(f);
  // builder 2026-12-08 ("Oaks, A's, Undocked events can land but covered as lifestyle angle"): the Cycle's game nights
  // and the UNDOCKED night land as facts; the angle is hers, none is written here. The feed is read fail-soft.
  for (const f of gameNightFacts(root, cycle, beats)) facts.push(f);

  const byName = new Map();
  for (const [popid, p] of profiles) if (p && p.Name) byName.set(String(p.Name).trim(), popid);
  const people = [];
  const add = K.personAdder(SEAT, profiles, people, PEOPLE_CAP);   // pipeline.131 Cut 6: one kit rule (was copied here)
  for (const t of sectionRows(ws, '### lifestyle-sighting')) {
    const m = t.match(/^sighting \| (.+?) spotted at (.+?) \| ([^|]+)/);
    if (m && byName.has(m[1].trim())) add(byName.get(m[1].trim()), 'C' + cycle + ': spotted at ' + m[2].trim() + ' (' + m[3].trim() + ')');
  }
  const evenings = eveningLines(beats, cycle).concat(gameNightLines(beats, cycle))
    .sort((a, b) => (EVENING_RANK.indexOf(a.kind) + 1 || 99) - (EVENING_RANK.indexOf(b.kind) + 1 || 99));
  // engine.387 Task 10 (a), agy F1: a flat rank let one bulk kind fill PEOPLE_CAP (C119: 23 city-buzz nightlife lines
  // ahead of 28 game-night lines, none of which reached her). Each citizen keeps their highest-ranked line, then the
  // places are dealt one per kind per round in rank order — every kind on the night's record gets a citizen, a night
  // out in a named room still leads.
  const byKind = new Map();
  const seenPop = new Set();
  for (const e of evenings) {
    if (seenPop.has(e.popid)) continue;
    seenPop.add(e.popid);
    if (!byKind.has(e.kind)) byKind.set(e.kind, []);
    byKind.get(e.kind).push(e);
  }
  const dealt = [];
  for (let round = 0, more = true; more; round++) {
    more = false;
    for (const list of byKind.values()) if (round < list.length) { dealt.push(list[round]); more = true; }
  }
  // pipeline.131 Cut 1 (G17): a source:prevEvening line is the night before this Cycle (the prior Cycle's evening the
  // engine carried in, PREV_EVENING_JSON), not a C<N> evening.
  for (const e of dealt) add(e.popid, (e.kind === 'gameNight' ? 'game night C' + cycle : 'the night before C' + cycle) + ': ' + e.text);

  if (!facts.length && !people.length) return K.emptySlice(SEAT, cycle, 'nothing on the evening record this cycle');
  return K.makeSlice(SEAT, cycle, beats, {
    ref: 'the evening record of C' + cycle, hood: null, label: 'the evening record of C' + cycle,
    angle: 'the evening record of C' + cycle, hookLine: '',
    facts, people, peopleCap: PEOPLE_CAP, factCap: Math.max(12, facts.length),
    deltas: null, hooks: [],
    note: null,
    extra: { evenings: evenings.length }
  });
}

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildLifestyleSlice: W.build, writeLifestyleSlice: W.write, loadLifestyleSlice: W.load,
  isLifestyleSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths,
  summaryLines, sectionRows, eveningSnapshotFacts, gameNightFacts };   // pipeline.137: Jax's record reads the same evening
