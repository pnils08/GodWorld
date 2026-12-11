#!/usr/bin/env node
/**
 * buildOpinionSlice.js — Farrah Del Rio's record (pipeline.111; builder 2026-11-24: "Ok let's do Carmen, then Luis and
 * then Farrah"; "this is your build and remember instruct dont puppet"). A columnist answers the week, so her record is
 * the week as it stands on her day, with nothing picked for her:
 *   output/cron-compare/staged/*_c{N}_*.staged.md — what the Tribune has published this cycle: headline, byline, opening
 *   output/civic-voice/*_c{N}.json — every decision city hall's offices took this cycle, by speaker and initiative
 *   Initiative_Tracker — every initiative's standing in one line (status, phase, budget, next action and when due), then
 *     its vote record (pipeline.131 Cut 3: when voted, outcome, the roll call, proposer, the mayor's action)
 *   LifeHistory_Log — citizens whose own line this cycle was about the city's civic life (their words, their hood)
 * People: those citizens (never herself or Tribune staff).
 * Artifacts: output/slices/c{N}/farrah-del-rio.md · output/cron-compare/opinion_slice_c{N}.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const K = require('./beatSliceKit');
const { cycleStatements } = require('./buildCivicSlice');

const SEAT = {
  slug: 'farrah-del-rio', name: 'Farrah Del Rio', popid: 'POP-00161', desk: 'civic',
  kind: 'beat-opinion', domain: 'opinion', artifact: 'opinion', builder: 'buildOpinionSlice.js',
  version: 'OPINION-SLICE-4', nameRe: /farrah\s*del\s*rio/i,
  tabs: ['Initiative_Tracker', 'Civic_Office_Ledger', 'LifeHistory_Log', 'Story_Hook_Deck'],
  approach: '',
  roomIsYours: '',
  build
};
const PEOPLE_CAP = 25;
const PAGES_CAP = 20;

// The cycle's published pieces: headline, byline, first paragraph — never another seat's draft or a flagged piece.
function publishedThisCycle(root, cycle) {
  const dir = path.join(root, 'output', 'cron-compare', 'staged');
  let files = [];
  try { files = fs.readdirSync(dir).filter(f => new RegExp('_c' + cycle + '_.*\\.staged(?:-\\d{3,4})?\\.md$').test(f) && !/_farrah-del-rio_/.test(f) && !/^lore_/.test(f)).sort(); } catch (_) { return []; }   // pipeline.121: a staged lore deep-dive is quarantined until graded, not the week's paper
  const out = [];
  // pipeline.121 (builder 2026-11-29 "go"): the cut was the alphabet — C117 kept 20 of 25 and lost every sports piece, Nia's
  // and Celeste's (sports_, undocked_, wire_ sort last). Each desk takes a turn, round by round, to the cap.
  const byDesk = new Map();
  for (const f of files) { const d = f.split('_')[0]; if (!byDesk.has(d)) byDesk.set(d, []); byDesk.get(d).push(f); }
  const picked = [];
  for (let round = 0; picked.length < PAGES_CAP && [...byDesk.values()].some(l => l.length > round); round++) {
    for (const l of byDesk.values()) if (l[round] && picked.length < PAGES_CAP) picked.push(l[round]);
  }
  for (const f of picked.sort()) {
    const lines = fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const head = (lines.find(l => /^#\s/.test(l)) || (/^\*\*[^*]+\*\*$/.test(lines[0] || '') ? lines[0] : '') || '').replace(/^#+\s*/, '').replace(/\*\*/g, '');   // a bold first line is a headline too (Celeste C117)
    // agy tasks 7-15 #5: a piece with no headline line (Tanya, C117) was dropped after taking a slot; it rides on its
    // opening words instead
    const headline = head || String(lines.find(l => !/^\*{1,2}By\s|\|\s*Bay Tribune/i.test(l)) || '').replace(/[*#]/g, '').trim().slice(0, 100);
    if (!headline) continue;
    const by = (lines.find(l => /^\*{1,2}By\s|^\*By\s|\|\s*Bay Tribune/i.test(l)) || '').replace(/\*/g, '').trim();
    const first = lines.find(l => !/^#/.test(l) && !/^\*/.test(l) && l.length > 60) || '';
    out.push({ file: f, text: '"' + headline + '"' + (by ? ' — ' + by : '') + (first ? ' — opens: ' + first.slice(0, 280) : '') });
  }
  return out;
}

function build(cycle, { root, beats, profiles }) {
  root = root || K.ROOT;
  profiles = profiles || K.loadProfiles(root);
  const facts = [];
  for (const p of publishedThisCycle(root, cycle)) facts.push({ text: 'In the Tribune this cycle: ' + p.text, src: 'output/cron-compare/staged/' + p.file });

  const inits = (beats.Initiative_Tracker || []).filter(r => String(r.InitiativeID || '').trim() && String(r.Name || '').trim())
    .sort((a, b) => String(a.InitiativeID).localeCompare(String(b.InitiativeID), 'en', { numeric: true }));
  const nameOf = new Map(inits.map(r => [String(r.InitiativeID).trim(), String(r.Name).trim()]));
  for (const r of inits) {
    const v = k => String(r[k] == null ? '' : r[k]).trim();
    facts.push({ text: v('Name') + ' — status ' + (v('Status') || 'listed') + (v('ImplementationPhase') ? ', phase ' + v('ImplementationPhase') : '') +
      (v('Budget') ? ', budget ' + v('Budget') : '') + (v('AffectedNeighborhoods') ? ', ' + v('AffectedNeighborhoods') : '') +
      (v('NextScheduledAction') ? '; next: ' + v('NextScheduledAction').slice(0, 160) + (v('NextActionCycle') ? ' (due Cycle ' + v('NextActionCycle') + ')' : '') : ''),
      src: 'output/beats/Initiative_Tracker.jsonl ' + r.InitiativeID + ' @C' + cycle });
    // pipeline.131 Cut 3 (S10): the vote as the tracker holds it — when, the outcome, the roll call (who voted no), who
    // proposed it, the mayor's action — through Carmen's reader; status, phase, budget and next stay on the line above.
    for (const t of K.initiativeRecordLines(r, { kinds: ['vote', 'roll', 'proposer', 'mayoral'], dropBudget: true })) {
      facts.push({ text: t, src: 'output/beats/Initiative_Tracker.jsonl ' + r.InitiativeID + ' @C' + cycle });
    }
  }

  const offices = (beats.Civic_Office_Ledger || []).filter(r => String(r.Holder || '').trim());
  // agy 6c F3: the civic run's model writes the speaker free-form ("Dr. Vanessa Tran-Muñoz" at C115; a curly or straight
  // apostrophe) — one key for both sides: lower case, straight apostrophe, no leading honorific.
  const nameKey = n => String(n || '').trim().toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/^(?:dr|rev|hon|mr|mrs|ms|mx)\.?\s+/, '').replace(/\s+/g, ' ');
  const officeOf = new Map(offices.map(r => [nameKey(r.Holder), r]));
  // pipeline.131 Cut 6 (N9): the mayor speaks twice a cycle — the opening agenda before the hearings, the gavel after
  // (scripts/assembleDecisions.js: the gavel is the only political stamp). Each decision says which.
  const STAGE = { mayor_open: ', on the opening agenda before the hearings,', mayor_gavel: ', at the gavel after the hearings,' };
  const decidedBy = new Map();   // speaker (lowercase) → the matters they decided, for the official's own line below
  for (const { file, speaker, s } of cycleStatements(root, cycle).filter(x => String(x.s.decision || '').trim())) {
    const o = officeOf.get(nameKey(speaker));
    const on = nameOf.get(String(s.initiative || '').trim()) || String(s.topic || '').trim();
    const stage = STAGE[String(file).replace(/_c\d+\.json$/, '')] || '';
    const k = nameKey(speaker);
    if (!decidedBy.has(k)) decidedBy.set(k, []);
    decidedBy.get(k).push(on);
    // pipeline.131 Cut 6: the decision whole (C119: 23 of 76 ran past the old 200 cut, max 342) and what the statement asked
    // for. The statement's quote is held: printed from a FACT it reads as speech the gate cannot source (its ground truth
    // knows page and journal lines, not office statements — the pipeline.111 Jax / Varek case); fullStatement (53 KB at C119)
    // is left on the file.
    const asked = String(s.actionAsked || '').trim();
    facts.push({ text: speaker + (o && o.Title ? ' (' + String(o.Title).trim() + ')' : '') + stage + ' decided' + (on ? ' on ' + on : '') + ': ' + String(s.decision).trim() +
      (asked ? ' — and asked: ' + asked : ''),
      src: 'output/civic-voice/' + file + ' ' + (s.statementId || '') });
  }

  // pipeline.131 Cut 6 (N9): an office holder on the list carries how many decisions they took this cycle (the decisions
  // themselves are facts above, under their name). It sits before their life line: W1 / W3 clip the profile at 300 chars
  // (agy 6c F2 — the matters named inline cut two of C119's three holders mid-matter).
  const holderOf = new Map(offices.filter(r => /^POP-\d+$/i.test(String(r.PopId || '').trim())).map(r => [String(r.PopId).trim().toUpperCase(), nameKey(r.Holder)]));
  const officeLine = id => {
    const n = (decidedBy.get(holderOf.get(id)) || []).length;
    return n ? ' — in office this cycle: ' + n + (n === 1 ? ' decision' : ' decisions') + ', each on the record under their name' : '';
  };
  // Citizens whose own line this cycle was about the city's civic life — one line each, in POPID order.
  const people = [];
  const seen = new Set();
  const civic = (beats.LifeHistory_Log || []).filter(r => String(r.Cycle) === String(cycle) && /^Civic/.test(String(r.EventTag || '')) && String(r.EventText || '').trim())
    .sort((a, b) => String(a.POPID).localeCompare(String(b.POPID)));
  for (const r of civic) {
    const id = String(r.POPID || '').toUpperCase();
    if (!/^POP-\d+$/.test(id) || seen.has(id) || id === SEAT.popid || K.isMediaStaff(profiles, id) || people.length >= PEOPLE_CAP) continue;
    seen.add(id);
    const p = K.personFromProfile(profiles, id, 'C' + cycle + (r.Neighborhood ? ' in ' + r.Neighborhood : '') + ': ' + String(r.EventText).trim());
    if (p) { p.profile = p.profile + officeLine(id) + ' — ' + p.why; people.push(p); }
  }
  if (!facts.length && !people.length) return K.emptySlice(SEAT, cycle, 'nothing published or decided this cycle');

  const label = 'the week in Oakland, C' + cycle;
  return K.makeSlice(SEAT, cycle, beats, {
    ref: 'output/cron-compare/staged @C' + cycle, hood: null, label, angle: label, hookLine: '',
    facts, people, peopleCap: PEOPLE_CAP, factCap: Math.max(12, facts.length),
    hooks: [], note: null,
    extra: { published: facts.filter(f => /staged/.test(f.src)).length, initiatives: inits.length }
  });
}

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, publishedThisCycle, loadSlice: W.load, buildOpinionSlice: W.build, writeOpinionSlice: W.write,
  loadOpinionSlice: W.load, isOpinionSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
