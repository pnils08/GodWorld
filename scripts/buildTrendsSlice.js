#!/usr/bin/env node
/**
 * buildTrendsSlice.js — Celeste Tran's social-trends slice (the culture-lane
 * program; the seat exists on the ledger, POP-00164 — scripts half built before
 * her voice agent). pipeline.68 shape via beatSliceKit.
 *
 * What the city is doing together this week:
 *   Cultural_Ledger — who the city is talking about THIS cycle (MediaCount gained vs
 *     output/beats/prev/, pipeline.81), and who just appeared. Only figures linked to a
 *     ledger citizen ride (no-POPID rows are engine template names Rhea cannot verify).
 *   Neighborhood_Demographics vs output/beats/prev/ (last cycle only) — where people are moving (the net of
 *     adults, students and seniors per hood).
 * pipeline.111 (builder 2026-11-22: "celeste seems to be more about what shows are trending and who is watching it and
 * where … undocked watch parties"): what Oakland is watching and doing together —
 *   output/world_summary_c{N}.md ## Evening Texture — the show slate (TV, movies, broadcast, the streaming trend)
 *   LifeHistory_Log (this Cycle) — UNDOCKED's audience (source:undocked: who watched, argued, wagered, where),
 *     game-night watchers (the game-night-texture row's citizens, their own sports lines), and the moments the
 *     most citizens shared this week, counted
 *   the city's mood across the last three Cycles (world summary)
 *   Story_Hook_Deck (this Cycle, read fail-soft) — who the city is talking about: each CITIZEN_SCANDAL lead (engine.391)
 * Who watched which show: the evening lines carried in from the night before (evening:watched / watchedSports) name
 * the show ("stayed in and watched Art of the City last night") — counted per title, one watcher each on her list
 * (pipeline.131 Cut 6; the old "no row says who watched which show" was stale). No code-written angle or hook.
 *   The pulse (pipeline.70 seam 3) — output/cron-compare/pulse_c{N}.json from buildPulseSlice.js:
 *     what the citizens' own pages are talking about (THE PAGES SAY) and the loudest voice on each
 *     of the top themes as a person on the record. Absent pulse = no section, a note, nothing else.
 * Artifacts: output/slices/c{N}/celeste-tran.md · output/cron-compare/trends_slice_c{N}.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./beatSliceKit');
const pulseSlice = require('./buildPulseSlice');

const SEAT = {
  slug: 'celeste-tran', name: 'Celeste Tran', popid: 'POP-00164', desk: 'wire',
  kind: 'beat-trends', domain: 'trends', artifact: 'trends', builder: 'buildTrendsSlice.js',
  version: 'TRENDS-SLICE-9', nameRe: /celeste\s*tran/i,
  tabs: ['Cultural_Ledger', 'Neighborhood_Demographics', 'LifeHistory_Log'],
  // + output/cron-compare/pulse_c{N}.json (pipeline.70), read soft
  approach: '',
  roomIsYours: '',
  build
};

const ACTIVE_RE = /inactive|retired|closed/i;
const PEOPLE_CAP = 40;
const UNDOCKED_PEOPLE = 12;
const GAME_PEOPLE = 8;
const SHARED_MIN = 5;
const SHARED_TOP = 12;

function build(cycle, { root, beats, profiles }) {
  // pipeline.81: mentions gained since the previous dump, keyed by CUL-ID (Name as fallback).
  const prevCul = K.prevTabRows(root, 'Cultural_Ledger');
  const prevCount = new Map(prevCul.rows.map(r => [String(r['CUL-ID'] || r.Name || '').trim(), K.num(r.MediaCount) || 0]));
  // A delta is "this cycle" only against the dump of the cycle before (codex 2026-10-16: a stale or
  // same-cycle prev/ is not last week). Without that baseline, gained is null and the slice says so.
  const hasPrevCul = prevCul.state === 'PRIOR_CYCLE_ON_DISK' && prevCul.rows.length > 0 && Number(prevCul.vs) === Number(cycle) - 1;
  const baselineNote = hasPrevCul ? null : (prevCul.state === 'PRIOR_CYCLE_ON_DISK' && prevCul.rows.length
    ? 'no usable culture-record baseline (prev/ is C' + prevCul.vs + ', not C' + (Number(cycle) - 1) + ') — movement unavailable, sightings this cycle stand in'
    : 'no prior culture-record dump — movement unavailable, sightings this cycle stand in');
  const figures = (beats.Cultural_Ledger || [])
    .filter(r => r.Name && !ACTIVE_RE.test(String(r.Status || '')))
    // pipeline.81 Task 2: a figure with no ledger citizen is a template name — off the slice.
    .filter(r => /POP-/i.test(String(r.UniverseLinks || '')))
    .map(r => ({
      name: String(r.Name).trim(),
      role: String(r.RoleType || '').trim() || null,
      domain: String(r.CulturalDomain || '').trim() || null,
      // hood: the citizen row's Neighborhood when the figure links to one (K.figureHood) —
      // the Cultural_Ledger column is a staged-sighting hood, not a residence.
      ...K.figureHood(profiles, String(r.UniverseLinks || '').split(/[;,\s]+/).filter(t => /^POP-/i.test(t)), r.Neighborhood),
      fame: K.num(r.FameScore),
      mediaCount: K.num(r.MediaCount),
      trend: String(r.TrendTrajectory || '').trim() || null,
      firstSeen: K.num(r.FirstSeenCycle),
      lastSeen: K.num(r.LastSeenCycle),
      // gained this cycle: vs prev/ when on disk (a row new since the dump gains its whole count);
      // with no prev/, null — sighted-this-cycle stands in for movement.
      // A row absent from a valid prev/ is new ONLY if it was first seen after that dump; an older row the
      // dump simply lacks has unknown movement (null), never its whole lifetime count (codex 2026-10-16).
      gained: !hasPrevCul ? null : prevCount.has(String(r['CUL-ID'] || r.Name || '').trim())
        ? (K.num(r.MediaCount) || 0) - prevCount.get(String(r['CUL-ID'] || r.Name || '').trim())
        : (K.num(r.FirstSeenCycle) != null && K.num(r.FirstSeenCycle) > Number(prevCul.vs) ? (K.num(r.MediaCount) || 0) : null),
      popids: String(r.UniverseLinks || '').split(/[;,\s]+/).filter(t => /^POP-/i.test(t)).map(t => t.toUpperCase())
    }));
  const demoRows = beats.Neighborhood_Demographics || [];
  if (!figures.length && !demoRows.length) return K.emptySlice(SEAT, cycle, 'no Cultural_Ledger or Neighborhood_Demographics rows');

  const facts = [];
  const people = [];
  const seenNames = new Set();
  const culSrc = 'output/beats/Cultural_Ledger.jsonl @C' + cycle;

  // What the city is talking about THIS cycle (pipeline.81): mentions gained vs prev/, then
  // sighted this cycle, then the lifetime count. A figure that did not move never leads —
  // a lifetime leader would hand the seat the same angle every cycle (C109–C111).
  const movedNow = f => hasPrevCul ? (f.gained != null && f.gained > 0) : f.lastSeen === Number(cycle) && f.mediaCount > 0;
  // pipeline.111 (builder 2026-11-22: "1 and 2 yes"): A's players rising are the sports desk's; the paper's staff are not hers.
  const notHers = f => /^sports$/i.test(String(f.domain || '')) || f.popids.some(id => K.isMediaStaff(profiles, id));
  const talkedAbout = figures.filter(f => !notHers(f) && f.mediaCount != null && movedNow(f))
    .sort((a, b) => ((b.gained || 0) - (a.gained || 0)) ||
      ((b.lastSeen === Number(cycle)) - (a.lastSeen === Number(cycle))) ||
      (b.mediaCount - a.mediaCount) || ((b.fame || 0) - (a.fame || 0)));
  const movedText = f => (f.gained != null ? 'gained ' + f.gained + ' mention' + (f.gained === 1 ? '' : 's') + ' this cycle (' + f.mediaCount + ' total)'
    : 'on the record this cycle (' + f.mediaCount + ' mentions total)');
  for (const f of talkedAbout.slice(0, 3)) {
    seenNames.add(f.name);
    facts.push({
      text: f.name + (f.role ? ' (' + f.role + ')' : '') + (f.domain ? ', ' + f.domain : '') + ' — ' + movedText(f) +
        (f.trend ? ', ' + f.trend : '') + (f.fame != null ? ', fame ' + f.fame : ''),
      src: hasPrevCul ? culSrc + ' vs output/beats/prev/Cultural_Ledger.jsonl @C' + prevCul.vs : culSrc
    });
    for (const popid of f.popids) {
      if (popid === SEAT.popid || K.isMediaStaff(profiles, popid) || people.some(p => p.popid === popid) || people.length >= PEOPLE_CAP) continue;   // agy 2026-11-23 #5
      const p = K.personFromProfile(profiles, popid, 'the city is talking about them (Cultural_Ledger)', f.hood);
      if (p) people.push(p);
    }
  }
  // Who just appeared.
  const appeared = figures.filter(f => !notHers(f) && f.firstSeen != null && f.firstSeen >= cycle - 1 && !seenNames.has(f.name));
  for (const f of appeared.slice(0, 2)) {
    seenNames.add(f.name);
    facts.push({ text: f.name + (f.domain ? ' (' + f.domain + ')' : '') + ' — new on the culture record C' + f.firstSeen, src: culSrc });
  }

  // Where people are moving (the drift that is live).
  const prevRaw = K.prevTabRows(root, 'Neighborhood_Demographics');
  const prev = Number(prevRaw.vs) === Number(cycle) - 1 ? prevRaw : { state: 'NO_PRIOR_CYCLE', vs: null, rows: [] };   // pipeline.131 Cut 6: last cycle only
  const prevBy = new Map(prev.rows.map(r => [K.hoodKey(r.Neighborhood), r]));
  const moves = [];
  for (const r of demoRows) {
    const p = prevBy.get(K.hoodKey(r.Neighborhood));
    if (!p) continue;
    const dA = K.num(r.Adults) != null && K.num(p.Adults) != null ? K.num(r.Adults) - K.num(p.Adults) : 0;
    const dS = K.num(r.Students) != null && K.num(p.Students) != null ? K.num(r.Students) - K.num(p.Students) : 0;
    const dE = K.num(r.Seniors) != null && K.num(p.Seniors) != null ? K.num(r.Seniors) - K.num(p.Seniors) : 0;   // Cut 6: seniors move too
    // agy Cut 6b F2: ranked and kept on the NET change it prints — offsetting shifts never read as a top mover at "0 people"
    const net = dA + dS + dE;
    if (net) moves.push({ hood: r.Neighborhood, dA: dA + dE, dS, total: Math.abs(net) });
  }
  moves.sort((a, b) => b.total - a.total);
  if (moves.length) {
    facts.push({
      text: 'Movement vs C' + prev.vs + ': ' + moves.slice(0, 5).map(m =>
        m.hood + ' ' + ((m.dA + m.dS) > 0 ? '+' : '') + (m.dA + m.dS) + ' people').join(', '),
      src: 'output/beats/prev/Neighborhood_Demographics.jsonl vs current @C' + cycle
    });
  }

  // pipeline.111: what Oakland is watching and doing together this week.
  const add = K.personAdder(SEAT, profiles, people, PEOPLE_CAP);   // pipeline.131 Cut 6: one kit rule (was copied here)
  // engine.391 (builder 2026-12-10: the scandal lead goes to Celeste Tran): the engine's CITIZEN_SCANDAL hook names the
  // citizen, the line the city saw and the fact on their record ("<Name> — <sentence> (on the record this week: <fact>)",
  // phase07-evening-media/citizenScandal.js). Each rides as a fact; the citizen joins her people when the name resolves to
  // exactly one profile (the deck carries no POPID) — added here, before the ambient lists fill PEOPLE_CAP (agy 2026-12-10 F1). Story_Hook_Deck read fail-soft, outside `tabs` (the Cut 9 pattern).
  let hookDeck = beats.Story_Hook_Deck;
  if (!Array.isArray(hookDeck)) {
    try { hookDeck = fs.readFileSync(path.join(root, 'output', 'beats', 'Story_Hook_Deck.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
      .map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean); }
    catch (_) { hookDeck = []; }
  }
  const scandals = K.receiptHookFacts(hookDeck, cycle, /^CITIZEN_SCANDAL$/, 'output/beats/Story_Hook_Deck.jsonl @C' + cycle);
  if (scandals.length) {
    const byName = new Map();
    for (const [pop, p] of profiles) { const n = String(p.Name || '').trim().toLowerCase(); if (n) byName.set(n, byName.has(n) ? null : pop); }
    for (const f of scandals.sort((a, b) => a.text.localeCompare(b.text))) {
      facts.push(f);
      const m = f.text.match(/^(.+?) — (.+?) \(on the record this week: /);
      const pop = m ? byName.get(m[1].trim().toLowerCase()) : null;
      if (pop) add(pop, 'the talk of the week, C' + cycle + ': ' + m[2]);
    }
  }

  const wsFile = path.join(root, 'output', 'world_summary_c' + cycle + '.md');
  const ws = fs.existsSync(wsFile) ? fs.readFileSync(wsFile, 'utf8').split('\n') : [];
  const evI = ws.findIndex(l => l.startsWith('## Evening Texture'));
  for (let k = evI + 1; evI >= 0 && k < ws.length && !ws[k].startsWith('#'); k++) {
    const t = ws[k].trim().replace(/\*\*/g, '');
    if (/^- (Evening media TV|Evening media movies|Sports broadcast|Streaming trend):/.test(t)) facts.push({ text: t.slice(2), src: 'output/world_summary_c' + cycle + '.md ## Evening Texture' });
  }
  const mood = ws.find(l => /^- \*\*City sentiment:\*\* C\d+/.test(l));
  if (mood) facts.push({ text: 'City mood ' + mood.replace(/^- \*\*City sentiment:\*\*\s*/, ''), src: 'output/world_summary_c' + cycle + '.md (Riley_Digest CitySentiment)' });

  const life = (beats.LifeHistory_Log || []).filter(r => String(r.Cycle) === String(cycle) && String(r.EventText || '').trim());
  // pipeline.131 Cut 6: who watched which show, the night before this Cycle — the citizens' own evening lines name it.
  // engine.387 Task 10 (b): a line counts for a title the engine carried for that night (carry_forward_c{N-1}.json:
  // tv + movies + sportsBroadcast, UNDOCKED among them on an aired week) and that the line names, the longest match —
  // the Cut 6 regex read only "watched X last night" / "had X on last night", so $SHOW / $BROADCAST mood lines were missed.
  // No snapshot for that night: no tally.
  {
    const byTitle = new Map();
    const night = K.carriedEvening(root, Number(cycle) - 1);
    const slate = night ? [...new Set([].concat(night.ev.tv || [], night.ev.movies || [], night.ev.sportsBroadcast ? [night.ev.sportsBroadcast] : [])
      .map(t => String(t || '').trim()).filter(Boolean))].sort((a, b) => b.length - a.length) : [];
    for (const r of life.filter(r => /^POP-\d+$/i.test(String(r.POPID || '').trim()) && /(^|\|)evening:(watched|watchedSports)(\||$)/.test(String(r.EventTag || '')) &&
      /(^|\|)source:prevEvening(\||$)/.test(String(r.EventTag || '')))) {
      // agy F2: whole words, case kept — a title never matches inside a longer word, and the movie "Last Night" never
      // matches "last night". Titles in these lines are filled from the same carried slate (generateCitizensEvents.js), so an
      // uncarried longer title holding a carried one is not a case the engine writes.
      const title = slate.find(t => new RegExp('(^|[^A-Za-z0-9])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z0-9]|$)').test(String(r.EventText)));
      if (!title) continue;
      if (!byTitle.has(title)) byTitle.set(title, []);
      byTitle.get(title).push(r);
    }
    const who = rs => new Set(rs.map(r => String(r.POPID).trim().toUpperCase())).size;   // distinct citizens (agy Cut 6b F4)
    const titles = [...byTitle.entries()].sort((a, b) => who(b[1]) - who(a[1]) || a[0].localeCompare(b[0]));
    if (titles.length) {
      facts.push({ text: 'Who watched what, the night before C' + cycle + ': ' + titles.map(([t, rs]) => t + ' ' + who(rs)).join(', ') + ' (citizens\' own evening lines)',
        src: 'output/beats/LifeHistory_Log.jsonl @C' + cycle + ' evening:watched / watchedSports, titles from ' + night.src });
      // one watcher per title — the first the list will take (C119: Oakland Sports Tonight's first watcher is Tribune staff)
      for (const [, rs] of titles) for (const r of rs) if (add(r.POPID, 'the night before C' + cycle + ': ' + String(r.EventText).trim())) break;
    }
  }
  const undocked = life.filter(r => /(^|\|)Undocked-Audience(\||$)/.test(String(r.EventTag || '')));
  if (undocked.length) {
    const kinds = {};
    for (const r of undocked) { const k = (String(r.EventTag).match(/ecl:kind:([^|]+)/) || [])[1] || 'watch'; kinds[k] = (kinds[k] || 0) + 1; }
    const hoods = new Set(undocked.map(r => r.Neighborhood).filter(Boolean));
    facts.push({ text: 'UNDOCKED audience C' + cycle + ': ' + undocked.length + ' citizens in ' + hoods.size + ' neighborhoods — ' +
      Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => n + ' ' + k).join(', '), src: 'output/beats/LifeHistory_Log.jsonl @C' + cycle + ' Undocked-Audience' });
    for (const r of undocked.slice(0, UNDOCKED_PEOPLE)) add(r.POPID, 'UNDOCKED audience, C' + cycle + ': ' + String(r.EventText).trim());
  }
  const gn = ws.find(l => /^- game-night-texture\b/.test(l));
  if (gn) {
    facts.push({ text: gn.slice(2), src: 'output/world_summary_c' + cycle + '.md ## What Moved › game-night-texture (Ripple_Ledger)' });
    for (const pop of (gn.match(/POP-\d+/g) || []).slice(0, GAME_PEOPLE)) {
      const own = life.find(r => String(r.POPID).toUpperCase() === pop && /source:sports\b/.test(String(r.EventTag || '')));
      add(pop, 'game night shaped their day, C' + cycle + (own ? ': ' + String(own.EventText).trim() : ''));
    }
  }
  const shared = new Map();
  for (const r of life) {
    const t = String(r.EventText).replace(/\s+near\s+.*$/i, '').trim();
    if (!shared.has(t)) shared.set(t, []);
    shared.get(t).push(r);
  }
  // pipeline.131 Cut 5 (G12): a shared line counts DISTINCT citizens — a citizen who drew it twice is one citizen, not two
  const counts = K.sharedCounts(life);
  const sharers = rs => { const c = counts.get(K.lifeLineKey(rs[0].EventText)); return c ? c.citizens : 0; };   // agy Cut 5 F7: an all-'near' line has no key
  const top = [...shared.entries()].filter(([, rs]) => sharers(rs) >= SHARED_MIN).sort((a, b) => sharers(b[1]) - sharers(a[1])).slice(0, SHARED_TOP);
  for (const [t, rs] of top) {
    const hoods = new Set(rs.map(r => r.Neighborhood).filter(Boolean));
    // pipeline.131 Cut 1 (G17): a line every sharer carried in from the night before (source:prevEvening) says so.
    const prevNight = rs.every(r => /(^|\|)source:prevEvening(\||$)/.test(String(r.EventTag || '')));
    const when = prevNight ? 'the night before C' + cycle : 'C' + cycle;
    facts.push({ text: sharers(rs) + ' citizens in ' + hoods.size + ' neighborhoods, ' + when + ': ' + t, src: 'output/beats/LifeHistory_Log.jsonl @C' + cycle + ' (shared line, counted)' });
    for (const r of rs.slice(0, 1)) add(r.POPID, 'one of ' + sharers(rs) + ' citizens ' + (prevNight ? 'the night before this cycle' : 'this cycle') + ' who ' + t);
  }

  // pipeline.70 seam 3: the pages. The loudest voice on each of the top three themes becomes a
  // person on the record (her sources), the top five themes ride as colour. Athletes count like
  // anyone (pipeline.73); MEDIA seats stay out (buildPulseSlice).
  const pulse = pulseSlice.load(cycle, root);
  const pageVoices = pulse ? pulseSlice.voiceLines(pulse, 5) : [];
  if (pulse) {
    for (const t of pulse.themes.filter(t => t.voices.length).slice(0, 3)) {
      const v = t.voices[0];
      if (v.popid === SEAT.popid || K.isMediaStaff(profiles, v.popid) || people.some(p => p.popid === v.popid) || people.length >= PEOPLE_CAP) continue;   // agy 2026-11-23 #5
      const p = K.personFromProfile(profiles, v.popid, 'has been saying it on their own page — ' + t.label + ', C' + v.cycle + ': “' + v.excerpt + '”', v.hood);
      if (p) people.push(p);
    }
  }

  if (!facts.length && !people.length) return K.emptySlice(SEAT, cycle, 'nothing on the trends record this cycle');
  return K.makeSlice(SEAT, cycle, beats, {
    ref: 'the trends record of C' + cycle, hood: null, label: 'the trends record of C' + cycle,
    angle: 'the trends record of C' + cycle, hookLine: '',
    facts, people, peopleCap: PEOPLE_CAP, factCap: Math.max(12, facts.length),
    deltas: { state: prev.state, vs: prev.vs },
    hooks: [],
    pageVoices,
    note: [baselineNote, pulse ? null : 'no pulse on disk for this Cycle (buildPulseSlice.js) — the pages are silent in this slice'].filter(Boolean).join('; ') || null,
    extra: { talkedAbout: talkedAbout.length, appeared: appeared.length, moves: moves.length, undocked: undocked.length,
      pulse: pulse ? { generatedAt: pulse.generatedAt, docs: pulse.counted.docs, citizens: pulse.counted.citizens } : null }
  });
}

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildTrendsSlice: W.build, writeTrendsSlice: W.write, loadTrendsSlice: W.load,
  isTrendsSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
