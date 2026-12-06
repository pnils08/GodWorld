#!/usr/bin/env node
// beatSliceKit.test.js — engine.270 (builder 2026-12-05/06): an open engine storyline no article has covered reaches
// its beat seats' slices (Carmen Delaine, Maria Keen) after their seeds. Pure: no sheet, no disk.
//   node scripts/beatSliceKit.test.js
const K = require('./beatSliceKit');

let pass = 0, fail = 0;
function t(name, cond, detail) { if (cond) pass++; else { fail++; console.log('FAIL', name, detail || ''); } }

const entry = (o) => Object.assign({ id: 'INIT-012:announced', name: 'Dimond Revitalization Initiative — announced', stage: 'announced',
  status: 'open', desks: ['civic'], hoods: ['Dimond'], coverage: { onRecordSince: 113, articles: 0 } }, o);
const reg = [
  entry(),
  entry({ id: 'INIT-001:disbursement-active', name: 'Stab Fund — disbursement-active', stage: 'disbursement-active', coverage: { onRecordSince: 109, articles: 13 } }),
  entry({ id: 'INIT-016:announced', name: 'New Thing — announced', coverage: { onRecordSince: 119, articles: 0 } }),
  entry({ id: 'INIT-008:stalled', status: 'closed', name: 'Closed One — stalled', stage: 'stalled' }),
  entry({ id: 'INIT-020:announced', name: 'No Ledger Row — announced', coverage: undefined }),
];

const lines = K.uncoveredStorylineFacts(reg, 119, 'carmen-delaine', 'output/desk_signal_c119.json storylineRegistry');
t('only the open, uncovered, past-one-close entry', lines.length === 1 && lines[0].id === 'INIT-012:announced', JSON.stringify(lines));
t('wording: name, hood, stage, since when, as of which close; no age', lines[0].text ===
  'Dimond Revitalization Initiative (Dimond) — announced. The paper has filed no article on it since it came onto the storyline record at C113 (as of the C118 Saturday close).', lines[0].text);
t('the engine id rides the source, not the text', /INIT-012:announced/.test(lines[0].src) && !/INIT-/.test(lines[0].text));
t('Maria Keen gets it too (builder: "Carmen + Maria Keen")', K.uncoveredStorylineFacts(reg, 119, 'maria-keen').length === 1);
t('an unrouted seat gets nothing', K.uncoveredStorylineFacts(reg, 119, 'luis-navarro').length === 0);
t('a registry without coverage (pre-engine.270 signal) gives nothing, no throw', K.uncoveredStorylineFacts(reg.map(e => Object.assign({}, e, { coverage: undefined })), 119, 'carmen-delaine').length === 0);
t('a missing registry gives nothing', K.uncoveredStorylineFacts(undefined, 119, 'carmen-delaine').length === 0);

const slice = () => ({ empty: false, cycle: 119, seeds: ['S1', 'S2'],
  facts: [{ text: 'seed 1', src: 's' }, { text: 'seed 2', src: 's' }, { text: 'record 1', src: 'r' }], prewrite: { factCap: 3 } });
const out = K.withUncoveredStorylines(slice(), { slug: 'carmen-delaine' }, { meta: { cycle: 119 }, storylineRegistry: reg }, 'sig');
t('the line sits after the seeds, before the record', out.facts.map(f => f.text.slice(0, 6)).join('|') === 'seed 1|seed 2|Dimond|record', out.facts.map(f => f.text).join('|'));
t('factCap rises by the count', out.prewrite.factCap === 4);
t('anchorFacts and evidence follow', out.prewrite.anchorFacts.length === 4 && out.prewrite.evidence.length === 4);
t('the slice names the storylines and is stamped', out.uncoveredStorylines.join() === 'INIT-012:announced' && out.storylinesVersion);
t('a fact carries text and src only', Object.keys(out.facts[2]).join() === 'text,src');
let threw = '';
try { K.withUncoveredStorylines(slice(), { slug: 'carmen-delaine' }, { meta: { cycle: 118 }, storylineRegistry: reg }); } catch (e) { threw = e.message; }
t('agy A1: a signal from another Cycle throws', /C118, not C119/.test(threw), threw);
const unrouted = K.withUncoveredStorylines(slice(), { slug: 'luis-navarro' }, { meta: { cycle: 119 }, storylineRegistry: reg });
t('an unrouted seat is untouched', unrouted.facts.length === 3 && !unrouted.storylinesVersion);
const bare = K.withUncoveredStorylines({ empty: false, cycle: 119, facts: [] }, { slug: 'carmen-delaine' }, { meta: { cycle: 119 }, storylineRegistry: reg });
t('agy A4: a slice with no prewrite or seeds still takes the line', bare.facts.length === 1 && bare.prewrite.anchorFacts.length === 1);

console.log(`beatSliceKit.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
