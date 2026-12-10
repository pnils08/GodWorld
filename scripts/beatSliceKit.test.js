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

// pipeline.131 Cut 5 — the week: every line this Cycle, morning to night, room and company named, shared counts by citizen.
{
  const L = (pop, text, tag, o) => Object.assign({ POPID: pop, EventText: text, EventTag: 'X' + (tag || ''), Neighborhood: 'Temescal', Cycle: '119', PlaceId: '', WithPopId: '' }, o);
  const rows = [
    L('POP-90001', 'walked the dog near the lake', '|when:evening'),
    L('POP-90001', 'opened the bakery early', '|when:morning', { PlaceId: 'BIZ-90001' }),
    L('POP-90001', 'played catch with a friend', '|when:afternoon|contactPopId:POP-90002'),
    L('POP-90001', 'helped at the youth league', '', { PlaceId: 'PRG-001' }),
    L('POP-90001', 'walked the dog near the park', '|when:night'),          // same sentence as line 1 (the near tail is stripped) — still one citizen
    L('POP-90002', 'walked the dog near the hills', '', { Neighborhood: 'Rockridge' }),
    L('POP-90003', 'the block was quieter than usual', '|grain:city'),
    L('POP-90001', 'last cycle line', '', { Cycle: '118' }),
  ];
  const counts = K.sharedCounts(rows.filter(r => r.Cycle === '119'));
  t('sharedCounts: DISTINCT citizens and hoods (G12), the near tail stripped', counts.get('walked the dog').citizens === 2 && counts.get('walked the dog').hoods === 2, JSON.stringify([...counts]));
  const lx = K.lifeIndex(rows, 119, [{ Program_ID: 'PRG-001', Name: 'Test Youth League' }]);
  const profW = new Map([['POP-90002', { POPID: 'POP-90002', Name: 'Test Friend' }]]);
  const wk = K.lifeLines(lx, 'POP-90001', { idx: biz, profiles: profW, allowPrograms: false });
  t('lifeLines: this Cycle only, morning to night, untimed last in record order', wk.map(w => w.text).join('|') ===
    'opened the bakery early|played catch with a friend|walked the dog near the lake|walked the dog near the park|helped at the youth league', wk.map(w => w.text).join('|'));
  t('lifeLines: the room by name, the company by name', wk[0].place === 'Test Bakery' && wk[1].with === 'Test Friend');
  t('lifeLines: a program is not named where the seat may not name programs', !wk.some(w => w.place === 'Test Youth League'));
  t('lifeLines: a program is named where allowed', K.lifeLines(lx, 'POP-90001', { idx: biz, allowPrograms: true }).some(w => w.place === 'Test Youth League'));
  t('lifeLines: the shared count in the scoped wording, only at 2+', wk[2].sharedBy === 'one of 2 citizens on the record who drew this line this cycle, in 2 neighborhoods' && !wk[0].sharedBy, wk[2].sharedBy);
  t('lifeLines: a field sentence says what it is about; no raw tag token in any value', K.lifeLines(lx, 'POP-90003', {})[0].lineAbout === 'the city' &&
    !JSON.stringify(wk).match(/grain:|when:|contactPopId|simulation/i));
  t('lifeLines: an unknown POPID or an empty index is [], never a throw', K.lifeLines(lx, 'POP-00000', {}).length === 0 && K.lifeLines(null, 'POP-90001', {}).length === 0);
  const sl = { empty: false, prewrite: { peopleCap: 1 }, citizens: [{ popid: 'POP-90001' }, { popid: 'POP-90002' }] };
  const weekly = K.withWeekCards(sl, { slug: 'x' }, profW, biz, lx);
  t('withWeekCards: the first peopleCap people only', weekly.citizens[0].week.length === 5 && !weekly.citizens[1].week);
  const v = K.withWeekCards({ empty: false, citizens: [{ popid: 'POP-90001' }] }, { slug: 'ines-sorensen', weekCard: false }, profW, biz, lx);
  t('withWeekCards: Voices (weekCard false) gets none and is stamped', !v.citizens[0].week && v.weekCard === false);
  // agy Cut 5 fold: bookkeeping is no life line; bare ids leave the printed text; every spot: tag is a line about the spot
  const lx2 = K.lifeIndex([
    L('POP-90009', 'Added to Simulation_Ledger as Tier 4. Owner door — Test (BIZ-90001), C119'),
    L('POP-90009', 'industry=tech|employer=small|level=1|careerMod=0.92'),
    L('POP-90009', 'Updated to Tier 2 — earned on 6 citations (was Tier 3)'),
    L('POP-90009', 'the marriage to Test Spouse (POP-91031) ended'),
    L('POP-90009', 'felt a lift at the bar after the win', '|spot:lift'),
  ], 119, []);
  const wk2 = K.lifeLines(lx2, 'POP-90009', {});
  t('fold: bookkeeping rows are not in the week', wk2.length === 2, JSON.stringify(wk2));
  t('fold: a bare (POP-…) id leaves the text', wk2[0].text === 'the marriage to Test Spouse ended', wk2[0].text);
  t('fold: spot:lift is a line about the spot', wk2[1].lineAbout === 'the spot');
  const lx3 = K.lifeIndex([L('POP-90010', 'Named in a hard light — UsageCount now 1 (a Bay Tribune culture desk piece, C118)'),
    L('POP-90010', 'The spotlight moved on — Tier 3 -> 4 (attention faded)'), L('POP-90010', 'Assumed fame at 25 media usage — permanent; Tier 1 floor'),
    L('POP-90010', 'sat on the porch all evening')], 119, []);
  t('re-review: the media desk\'s ledger lines are not in the week', K.lifeLines(lx3, 'POP-90010', {}).map(w => w.text).join('|') === 'sat on the porch all evening');
}

// pipeline.131 Cut 6: personAdder — the one rule arts, lifestyle and trends had each copied.
{
  const prof = new Map([['POP-95001', { Name: 'Add One', RoleType: 'Clerk', Neighborhood: 'Downtown' }], ['POP-95002', { Name: 'Add Two', Neighborhood: 'Uptown' }],
    ['POP-95003', { Name: 'Add Staff', 'MED (y/n)': 'y' }], ['POP-95009', { Name: 'The Reporter' }], ['POP-95004', { Name: 'Add Four' }]]);
  const people = [];
  const add = K.personAdder({ popid: 'POP-95009' }, prof, people, 2);
  t('personAdder: a lowercase ledger id is taken, the reason on the profile', add('pop-95001', 'why one') === true && people[0].popid === 'POP-95001' && / — why one$/.test(people[0].profile));
  t('personAdder: once each', add('POP-95001', 'again') === false && people.length === 1);
  t('personAdder: not the seat\'s own reporter, not Tribune staff, not a non-ledger id, not an unknown id',
    [add('POP-95009', 'x'), add('POP-95003', 'x'), add('BIZ-00001', 'x'), add('POP-99999', 'x'), add('', 'x')].every(r => r === false) && people.length === 1);
  t('personAdder: to the cap', add('POP-95002', 'two') === true && add('POP-95004', 'four') === false && people.length === 2);
}

// engine.386 — businessTaxNote: this Cycle's BUSINESS-TAX revenue row, whatever dress the cells wear
{
  const row = (o) => [Object.assign({ Cycle: '120', Entry: 'REVENUE', Counterparty: 'BUSINESS-TAX', Amount: '95987296' }, o)];
  t('tax note: a plain row', /business tax/.test(K.businessTaxNote(row({}), 120)));
  t('tax note: a currency-formatted amount', /business tax/.test(K.businessTaxNote(row({ Amount: '$95,987,296' }), 120)));
  t('tax note: padded, lower-case entry and counterparty', /business tax/.test(K.businessTaxNote(row({ Entry: ' revenue ', Counterparty: ' business-tax ' }), 120)));
  t('tax note: a numeric cell', /business tax/.test(K.businessTaxNote(row({ Cycle: 120, Amount: 95987296 }), 120)));
  t('tax note: none for another Cycle, a zero row, an outflow, another source, no rows', K.businessTaxNote(row({ Cycle: '119' }), 120) === '' && K.businessTaxNote(row({ Amount: '0' }), 120) === '' &&
    K.businessTaxNote(row({ Entry: 'APPROPRIATION' }), 120) === '' && K.businessTaxNote(row({ Counterparty: 'PROPERTY-TAX' }), 120) === '' && K.businessTaxNote(null, 120) === '' && K.businessTaxNote(row({ Amount: '' }), 120) === '');
}

console.log(`beatSliceKit.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
