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

// pipeline.131 Cut 2 — the person's workplace card, off their own ledger row.
const biz = K.bizIndex([
  { BIZ_ID: 'BIZ-90001', Name: 'Test Bakery', Sector: 'Food', Neighborhood: 'Temescal', Employee_Count: '1200', Avg_Salary: '48000' },
  { BIZ_ID: 'BIZ-90002', Name: 'No Numbers Shop', Sector: '', Neighborhood: '' },
]);
const prof = new Map([
  ['POP-90001', { POPID: 'POP-90001', Status: 'Active', EmployerBizId: 'BIZ-90001' }],
  ['POP-90002', { POPID: 'POP-90002', Status: 'Retired', EmployerBizId: 'BIZ-90001' }],
  ['POP-90003', { POPID: 'POP-90003', Status: 'Active', EmployerBizId: 'SELF_EMPLOYED' }],
  ['POP-90004', { POPID: 'POP-90004', Status: 'Active', EmployerBizId: 'BIZ-99999' }],
  ['POP-90005', { POPID: 'POP-90005', Status: 'active', EmployerBizId: ' BIZ-90002 ' }],
  ['POP-90006', { POPID: 'POP-90006', Status: 'Active', EmployerBizId: '' }],
]);
t('work: Active + resolving id = the card, the employer\'s average pay in Cut 3\'s wording', K.workFor(prof, 'POP-90001', biz) ===
  'works at Test Bakery (Food, Temescal) — 1,200 on staff; the employer\'s average pay $48,000 a year', K.workFor(prof, 'POP-90001', biz));
t('work: a Retired row keeps no card even on a resolving employer', K.workFor(prof, 'POP-90002', biz) === null);
t('work: SELF_EMPLOYED / unresolved / blank get nothing (design)', [90003, 90004, 90006].every(n => K.workFor(prof, 'POP-' + n, biz) === null));
t('work: status case and id padding are read as the row means them; no numbers, no tail', K.workFor(prof, 'POP-90005', biz) === 'works at No Numbers Shop', K.workFor(prof, 'POP-90005', biz));
t('work: an unknown POPID or an empty index is null, never a throw', K.workFor(prof, 'POP-00000', biz) === null && K.workFor(prof, 'POP-90001', new Map()) === null);
const people = () => ({ empty: false, prewrite: { peopleCap: 2 }, citizens: [{ popid: 'POP-90001', profile: 'A' }, { popid: 'POP-90002', profile: 'B' }, { popid: 'POP-90005', profile: 'C' }] });
const carded = K.withWorkCards(people(), { slug: 'x' }, prof, biz);
t('withWorkCards: only the first peopleCap people, never profile', carded.citizens[0].work && !carded.citizens[1].work && !carded.citizens[2].work && carded.citizens[0].profile === 'A');
t('withWorkCards: kitVersion stamped (busts the cached copy)', carded.kitVersion === K.KIT_VERSION);
const roster = K.withWorkCards(people(), { slug: 'ines-sorensen', workCard: false, writerSubjects: 'quoted' }, prof, biz);
t('withWorkCards: a workCard:false seat carries no card and is stamped', !roster.citizens.some(c => c.work) && roster.workCard === false && roster.writerSubjects === 'quoted');
t('withWorkCards: an empty slice is left alone', K.withWorkCards({ empty: true }, {}, prof, biz).kitVersion === undefined);
const md = K.formatMarkdown(Object.assign(carded, { seat: { name: 'S', domain: 'd' }, cycle: 119, kind: 'k', story: { angle: 'a', hookLine: 'h' }, facts: [],
  prewrite: { peopleCap: 2, forbidden: [], hooks: [], pageVoices: [] }, approach: '', pointers: [] }));
t('formatMarkdown prints the card under the person', /- A — undefined\n  - works at Test Bakery/.test(md), md.slice(0, 400));

console.log(`beatSliceKit.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
