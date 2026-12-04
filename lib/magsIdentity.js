'use strict';
/**
 * lib/magsIdentity.js — who Mags is, loaded the one way for her Saturday seats (pipeline.100 Task 3).
 *
 * Builder 2026-11-03: "Mags needs to know who she is and why she is writing the cycle pulse". Builder 2026-12-04: the
 * Saturday read agent (pipeline.122's world read) "can be mags". Her two Saturday seats — the world read that orders the
 * paper (research-build's judge) and the Pulse narrator — open on this block. Built 2026-12-04; nothing loads it yet:
 * the Saturday run takes it after C118's Pulse (Sat 2026-12-05) has run unchanged. Plan:
 * output/engine-sheet/2026-12-04-p100-task3/opus-plan-mags-narrator.md §1–2.
 *
 * Three blocks, each read on its own and left out with a note when its read fails:
 *   1. the sheet line — name, age, work, home, temperament, family off the ledger (the seat pattern reporters and workers
 *      open on: reporterIdentity.sheetLine, workerWake.whoTheyAre);
 *   2. her written background — docs/mags-corliss/CHARACTER.md as her bot and reflection crons load it (mags.loadIdentity);
 *   3. her two newest nightly reflections off her own page (POP-00005), fenced.
 *
 * Rule 3 (CLAUDE.md: never reveal the builder to any agent, character or sim entity). What she writes goes to canon and
 * nothing screens it after, so the guard is here, on what she is handed: only nightly reflection docs, read in the
 * scrubbed form; every sentence naming Paulson dropped from the page block; and any block where a builder or build term
 * survives is dropped whole, with a note (fail closed). RULE3_RE is a Rule 3 list, not a vocabulary gate: sheet, ledger,
 * cycle and the city's own words stay allowed.
 *
 * Every read goes through `deps` for tests.
 */
const MAGS_POPID = 'POP-00005';
const PAGE_DOCS = 2;

function rule3Re() {
  const mf = require('./memoryFence');
  return new RegExp('(' + mf.LEAK_NAME_PAT + ')|(' + mf.LEAK_MODEL_PAT + ')|\\b(claude|godworld|simulation|discord|moltbook)\\b', 'i');
}
const PAULSON_RE = /paulson/i;
const SENTENCE_RE = /(?<=[.!?])\s+/;
const dropPaulson = (text) => String(text || '').split('\n')
  .map((line) => line.split(SENTENCE_RE).filter((sn) => !PAULSON_RE.test(sn)).join(' ').trimEnd())
  .join('\n').replace(/\n{3,}/g, '\n\n').trim();

// Block 3. -> { block, ids, note }. The newest PAGE_DOCS nightly reflections, oldest first, fenced; '' with a note when
// the read fails, nothing is on the page, or a Rule 3 term survives.
async function pageBlock(deps) {
  const d = deps || {};
  const read = d.recentPage || ((pop, n, opts) => require('./citizenPage').recentPage_(pop, n, opts));
  let res;
  try { res = await read(MAGS_POPID, PAGE_DOCS * 4, { skipTypes: ['tension'] }); }
  catch (e) { return { block: '', ids: [], note: 'her page could not be read: ' + ((e && e.message) || e) }; }
  if (!res || res.error) return { block: '', ids: [], note: 'her page could not be read: ' + ((res && res.error) || 'no reply') };
  const docs = (res.results || []).filter((r) => r && r.metadata && r.metadata.daypart === 'NIGHTLY' && r.metadata.type === 'reflection')
    .slice(0, PAGE_DOCS).reverse();
  const kept = docs.map((r) => ({ id: r.customId || '', text: dropPaulson(r.content) })).filter((x) => x.text);
  if (!kept.length) return { block: '', ids: [], note: 'no nightly reflection on her page' };
  const joined = kept.map((x) => x.text).join('\n\n---\n\n');
  if (rule3Re().test(joined)) return { block: '', ids: kept.map((x) => x.id), note: 'her page block was dropped: a builder or build term survived the scrub' };
  const fence = d.wrap || ((t, src) => require('./memoryFence').wrap(t, src));
  return { block: fence(joined, 'citizen-page:' + MAGS_POPID), ids: kept.map((x) => x.id), note: '' };
}

// -> { text, blocks: [{ name, text }], notes, pageIds }. text = the blocks that landed, in order, joined by blank lines.
async function magsIdentity(deps) {
  const d = deps || {};
  const re = rule3Re();
  const blocks = [], notes = [];
  const keep = (name, text) => {
    const t = String(text || '').trim();
    if (!t) return;
    if (re.test(t)) { notes.push(name + ' was dropped: a builder or build term is in it'); return; }
    blocks.push({ name, text: t });
  };
  try {
    const s = await (d.sheetLine || ((pop) => require('../scripts/reporterIdentity').sheetLine(pop)))(MAGS_POPID);
    if (s && s.error) notes.push('her sheet line could not be read: ' + s.error);
    keep('sheet line', s && s.line);
  } catch (e) { notes.push('her sheet line could not be read: ' + ((e && e.message) || e)); }
  try { keep('background', (d.loadIdentity || (() => require('./mags').loadIdentity()))()); }
  catch (e) { notes.push('her background could not be read: ' + ((e && e.message) || e)); }
  let page = { block: '', ids: [], note: '' };
  try { page = await pageBlock(d); } catch (e) { page = { block: '', ids: [], note: 'her page could not be read: ' + ((e && e.message) || e) }; }
  if (page.note) notes.push(page.note);
  if (page.block) blocks.push({ name: 'her own reflections', text: 'From your own nightly reflections, the newest:\n' + page.block });
  return { text: blocks.map((b) => b.text).join('\n\n'), blocks, notes, pageIds: page.ids };
}

module.exports = { MAGS_POPID, PAGE_DOCS, rule3Re, dropPaulson, pageBlock, magsIdentity };
