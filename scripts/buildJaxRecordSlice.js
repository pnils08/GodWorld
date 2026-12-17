#!/usr/bin/env node
/**
 * buildJaxRecordSlice.js — Jax Caldera's record (pipeline.111; builder 2026-11-24: "1 - yes", the Civis Systems bullshit
 * detector from the citizen's side; "whats the story"). Replaces, for his seat-file wake, buildJaxSlice's scored pick —
 * the top stink, a contradiction the code wrote ("The map says decay; …"), the firebrand approach, the TWO_SIDED_DATA_AUDIT
 * template and the residents of the picked hood. buildJaxSlice stays as it is (pipeline.115 owns its refs and his rulebook).
 * The record, people first, nothing picked (builder 2026-11-24: "go, flip it"):
 *   citizens in their own words — each one's latest page from the last two Cycles (output/citizen_pages, the Voices roster)
 *   pipeline.137 (builder 2026-12-17): what the Tribune printed this Cycle and who wrote it (never his own), every public
 *     sports-feed row of the Cycle, the evening record (what was watched, where people went out), the UNDOCKED night and board
 *   who holds what — every business whose ledger row names its key people (owner, founder, who runs it); every office
 *   Elias Varek's Civis Systems Journal — the last two published entries, whole
 *   what the city's dashboard says — every Civis Systems reading this Cycle
 * The neighborhood numbers, city hall's decisions and the paper are a tool call away (sheet_read, canon_search).
 * Artifacts: output/slices/c{N}/freelance-firebrand.md · output/cron-compare/jax_record_slice_c{N}.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./beatSliceKit');
const C = require('./buildCivicDomainSlice');

const SEAT = {
  slug: 'freelance-firebrand', name: 'Jax Caldera', popid: 'POP-00799', desk: 'civic',
  kind: 'beat-jax', domain: 'accountability', artifact: 'jax_record', builder: 'buildJaxRecordSlice.js',
  version: 'JAX-RECORD-SLICE-4', nameRe: /jax\s*caldera/i,
  tabs: ['Business_Ledger', 'Civic_Office_Ledger', 'Story_Hook_Deck'],
  approach: '',
  roomIsYours: '',
  build
};
const PEOPLE_CAP = 40;

function build(cycle, { root, beats, profiles }) {
  root = root || K.ROOT;
  profiles = profiles || K.loadProfiles(root);
  const facts = [];
  const people = [];

  // 1. Citizens in their own words — each one's latest page from the last two Cycles (what they wrote, told a reporter,
  //    or the question they carry), newest first as the Voices roster orders it; never himself or Tribune staff.
  const voices = require('./buildVoicesSlice').buildVoicesSlice(cycle, { root, profiles });
  for (const f of (voices.facts || []).filter(f => Number(f.cycle) >= cycle - 1)) {
    const id = String(f.popid || '').toUpperCase();
    if (id === SEAT.popid || K.isMediaStaff(profiles, id)) continue;
    facts.push({ text: 'In their own words — ' + String(f.text).replace(/; new since your last piece/, '').replace(/; you ran them C\d+/, ''), src: 'output/citizen_pages/index.jsonl ' + (f.docId || id) });
    if (people.length < PEOPLE_CAP) {
      const p = K.personFromProfile(profiles, id, 'has a page on the record, C' + f.cycle);
      if (p) people.push(p);
    }
  }

  // pipeline.137 (builder 2026-12-17: "These all sound like him"): the paper's counterweight needs the week the city
  // agreed on, not only the dashboard. The record, nothing picked, no stance written for him:
  // 1b. What the Tribune printed this Cycle and who wrote it — never his own pieces.
  for (const p of require('./buildOpinionSlice').publishedThisCycle(root, cycle).filter(p => !/_freelance-firebrand_/.test(p.file))) {
    let by = '';
    try { by = JSON.parse(fs.readFileSync(path.join(root, 'output', 'cron-compare', 'staged', p.file.replace(/\.md$/, '.json')), 'utf8')).byline || ''; } catch (_) { /* no sidecar: the headline line carries what it has */ }
    facts.push({ text: 'In the Tribune this cycle' + (by ? ', by ' + by : '') + ': ' + p.text, src: 'output/cron-compare/staged/' + p.file });
  }

  // 1c. How the teams did — every public sports-feed row of this Cycle, as the sheet holds it.
  let feed = beats.Oakland_Sports_Feed;
  if (!feed) { try { feed = K.loadBeatTabs(root, cycle, ['Oakland_Sports_Feed']).Oakland_Sports_Feed; } catch (_) { feed = []; } }
  for (const r of require('../lib/feedPrivacy').publicFeedRows(feed).filter(r => String(r.Cycle) === String(cycle))) {
    facts.push({ text: 'Sports: ' + require('./sportsRecord').rowText(r), src: 'output/beats/Oakland_Sports_Feed.jsonl @C' + cycle });
  }

  // 1d. What everybody watched and where they went out — the same evening record Sharon Okafor reads — and the UNDOCKED board.
  const L = require('./buildLifestyleSlice');
  let ws = [];
  try { ws = L.summaryLines(root, cycle); } catch (_) { /* no world summary yet: the evening rides with the next build */ }
  for (const t of L.sectionRows(ws, '## Evening Texture')) facts.push({ text: 'The evening: ' + t, src: 'output/world_summary_c' + cycle + '.md ## Evening Texture' });
  for (const f of L.eveningSnapshotFacts(root, cycle)) facts.push(f);
  for (const f of L.gameNightFacts(root, cycle, beats).filter(f => /UNDOCKED/.test(f.text))) facts.push(f);
  try {
    const st = JSON.parse(fs.readFileSync(path.join(root, 'output', 'spacemolt-show', 'standings.json'), 'utf8'));
    const top = (st.rows || []).slice(0, 5).map(r => '#' + r.Rank + ' ' + r.Holder + ' (' + r.PointsTotal + ' points, ' + r.Episodes + ' episodes)');
    if (top.length) facts.push({ text: 'UNDOCKED board through C' + st.airedThrough + ': ' + top.join(', '), src: 'output/spacemolt-show/standings.json' });
  } catch (_) { /* no board on disk: nothing added */ }

  // 2. Who holds what — every business whose ledger row names its key people, every office and who sits in it.
  for (const b of (beats.Business_Ledger || []).filter(b => String(b.Key_Personnel || '').trim() && String(b.Name || '').trim())) {
    facts.push({ text: String(b.Name).trim() + ' (' + String(b.Sector || '').trim() + ', ' + String(b.Neighborhood || '').trim() + ')' +
      (K.num(b.Employee_Count) != null ? ', ' + K.fmtInt(K.num(b.Employee_Count)) + ' employees' : '') +
      (K.num(b.Annual_Revenue) != null ? ', revenue $' + K.fmtInt(K.num(b.Annual_Revenue)) : '') + ' — ' + String(b.Key_Personnel).trim(),
      src: 'output/beats/Business_Ledger.jsonl ' + b.BIZ_ID + ' @C' + cycle });
  }
  for (const r of (beats.Civic_Office_Ledger || []).filter(r => String(r.Holder || '').trim())) {
    facts.push({ text: C.officeFact(r).replace(/ \[Civic_Office_Ledger\]$/, '') + (r.Faction ? ' — ' + String(r.Faction).trim() : ''), src: 'output/beats/Civic_Office_Ledger.jsonl ' + (r.OfficeId || '') + ' @C' + cycle });
  }

  // 2b. Elias Varek's Civis Systems Journal — the last two published entries, whole (builder 2026-11-24: "he should also
  //     have access to elias journal"); his company's own account of the same readings.
  const jdir = path.join(root, 'output', 'civis-journal');
  for (const c of [cycle - 1, cycle]) {
    let md = '';
    try { md = fs.readFileSync(path.join(jdir, 'civis_journal_c' + c + '.md'), 'utf8'); } catch (_) { continue; }
    const body = md.split(/\r?\n/).filter(l => l.trim() && !/^#/.test(l)).join(' ').replace(/\s+/g, ' ').trim();
    if (body) facts.push({ text: 'Elias Varek, Civis Systems Journal, C' + c + ': ' + body, src: 'output/civis-journal/civis_journal_c' + c + '.md' });
  }

  // 3. What the city's dashboard says — every Civis Systems reading this Cycle, in its order.
  const readings = C.loadCycleCivicEntries(cycle, root, profiles).filter(e => e.kind === 'anomaly');
  for (const e of readings) facts.push({ text: 'Civis Systems reading: ' + String(e.label).trim(), src: 'output/desk_signal_c' + cycle + '.json ' + (e.ref || '') });
  if (!facts.length) return K.emptySlice(SEAT, cycle, 'no record this cycle');

  const label = 'the city of C' + cycle;
  return K.makeSlice(SEAT, cycle, beats, {
    ref: 'output/desk_signal_c' + cycle + '.json', hood: null, label, angle: label, hookLine: '',
    facts, people, peopleCap: PEOPLE_CAP, factCap: Math.max(12, facts.length),
    hooks: [], note: null,
    extra: { voices: people.length, readings: readings.length }
  });
}

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildJaxRecordSlice: W.build, writeJaxRecordSlice: W.write, loadJaxRecordSlice: W.load,
  isJaxRecordSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
