#!/usr/bin/env node
'use strict';

const assert = require('assert');
const {
  normalizeArtifactTag,
  buildOutputSlug,
  formatStrictSourceHygiene,
  renderPacketIntake,
  resolveMaxToolCalls,
  stripRepairChrome,
  privateRowsOff,
  CENSUS_SPLIT_COLS,
} = require('./cron-desk-writer');

// p133: a reporter's (and a worker's) sheet_read of the census never carries the tracked / other-resident split; the
// city's numbers ride as read; any other tab is untouched.
{
  const head = ['Cycle', 'GeographicScope', 'PopulationBasis', 'TotalIntakes', 'TrackedIntakes', 'OtherResidentIntakes', 'ClosingOccupancy', 'TrackedOccupancy', 'OtherResidentOccupancy', 'BedsOccupied'];
  const grid = [head, ['119', 'city', 'covered-sum', '36', '2', '34', '69', '1', '68', '68'], ['119', 'unallocated', 'tracked-outside-table', '0', '0', '0', '0', '0', '0', '0']];
  assert.deepStrictEqual(privateRowsOff('Care_Justice_Census', grid), [['Cycle', 'GeographicScope', 'TotalIntakes', 'ClosingOccupancy', 'BedsOccupied'], ['119', 'city', '36', '69', '68'], ['119', 'unallocated', '0', '0', '0']]);
  assert.ok(!/tracked|other ?resident/i.test(JSON.stringify(privateRowsOff('Care_Justice_Census', grid))));
  assert.deepStrictEqual(CENSUS_SPLIT_COLS, ['TrackedIntakes', 'OtherResidentIntakes', 'TrackedOccupancy', 'OtherResidentOccupancy', 'PopulationBasis', 'ModelShortBy']);
  assert.strictEqual(privateRowsOff('Crime_Metrics', grid), grid);
  console.log('cron-desk-writer p133 census split tests: PASS');
}

assert.strictEqual(resolveMaxToolCalls(0), 0);
assert.strictEqual(resolveMaxToolCalls(6), 6);
assert.strictEqual(resolveMaxToolCalls(undefined), 6);
assert.strictEqual(resolveMaxToolCalls(-1), 6);

assert.strictEqual(normalizeArtifactTag(null), null);
assert.strictEqual(normalizeArtifactTag(''), null);
assert.strictEqual(normalizeArtifactTag('task7-baseline'), 'task7-baseline');
assert.throws(() => normalizeArtifactTag('Task7'), /artifact-tag/);
assert.throws(() => normalizeArtifactTag('../escape'), /artifact-tag/);
assert.throws(() => normalizeArtifactTag('a'.repeat(49)), /artifact-tag/);
assert.strictEqual(
  buildOutputSlug(null, 'dr-lila-mezran', 'deepseek-deepseek-chat'),
  'dr-lila-mezran_deepseek-deepseek-chat'
);
assert.strictEqual(
  buildOutputSlug('freelance-firebrand', null, 'deepseek-deepseek-chat'),
  'freelance-firebrand_deepseek-deepseek-chat'
);

const hygiene = formatStrictSourceHygiene({
  verified: ['NONCANON_TEST Citizen'],
  unverified: ['NONCANON_TEST Invented'],
});
assert.ok(hygiene.includes('STRICT SOURCE HYGIENE'));
assert.ok(hygiene.includes('NONCANON_TEST Citizen'));
assert.ok(hygiene.includes('NONCANON_TEST Invented'));
assert.ok(hygiene.includes('allotted hallucination') || hygiene.includes('INTAKE BIZ'));

const jaxHygiene = formatStrictSourceHygiene({ verified: [], unverified: [] }, {
  manifest: {
    policy: 'load-bearing',
    authorizedTexture: ['generic bar and anonymous bartender color'],
    textureConditions: ['not canon proof'],
  },
});
assert.ok(jaxHygiene.includes('persona profile still authorizes bounded narrative texture'));
assert.ok(jaxHygiene.includes('Anonymous role-only color is not an official source'));

assert.equal(
  stripRepairChrome('Here\'s the corrected article with all unapproved quotes removed:\n\n# Nightline\n\nThe door stayed open.\n'),
  '# Nightline\n\nThe door stayed open.\n'
);
assert.ok(jaxHygiene.includes('role-only anonymous voice may appear solely as authorized texture'));
assert.ok(jaxHygiene.includes('must not be attributed to a named citizen, official, institution, or canon source'));
assert.ok(!jaxHygiene.includes('overrides persona text that permits invented or anonymous sources'));

const niaHygiene = formatStrictSourceHygiene({ verified: [], unverified: ['TEST-ONLY Lantern Bar'] }, {
  manifest: { policy: 'load-bearing' }, reviewProfile: { id: 'nia-rook-undocked-recap-v1' }
});
assert.match(niaHygiene, /New in-world places and businesses may be scene color/);
assert.ok(!niaHygiene.includes('only as a place/organization when the lane explicitly identifies it'));

const normalized = renderPacketIntake(
  '# TEST-ONLY Article\n\nTest Citizen said, "Test concern." TEST-HOOD remains in the story.\n\n' +
  '## INTAKE\nBIZ: None |\nNAMES: Bad, Combined | role\n',
  {
    signal: { hood: 'TEST-HOOD', kind: 'test-signal', nearby: [] },
    exposure: {
      subjects: [{ name: 'Test Citizen' }],
      sources: [{ name: 'Test Citizen', quote: 'Test concern.' }],
    },
    known: [{ t: 'FACT', text: 'TEST-ONLY value | changed', src: 'output/TEST_ONLY.json rows[1]' }],
  }
);
assert.ok(normalized.includes('## INTAKE'));
assert.ok(normalized.includes('NAMES: Test Citizen | quoted-source'));
assert.ok(!normalized.includes('STORYLINE:'), 'engine.270: a quoted citizen mints no storyline');
assert.ok(normalized.includes('CLAIM: Test concern. | citizenVoice PRESS Test Citizen'));
assert.ok(!normalized.includes('BIZ: None'));
assert.equal(require('../lib/articleIntake').parse(normalized).errors.length, 0);

const withoutRuntimeClaim = renderPacketIntake('# TEST-ONLY Article\n\nTEST-ONLY sourced fact.\n', {
  signal: { hood: null, kind: 'test-signal', nearby: [] }, exposure: { subjects: [], sources: [] },
  known: [
    { t: 'FACT', text: 'Current cycle: C999', src: 'cron-desk-run explicit cycle argument' },
    { t: 'FACT', text: 'TEST-ONLY sourced fact', src: 'output/TEST_ONLY.json rows[2]' }
  ]
});
assert.ok(withoutRuntimeClaim.includes('CLAIM: TEST-ONLY sourced fact | output/TEST_ONLY.json rows[2]'));
assert.ok(!withoutRuntimeClaim.includes('CLAIM: Current cycle: C999'));

console.log('cron-desk-writer artifact-tag tests: PASS');

// engine.270 — the writer script mints no storyline. Who was quoted is not what
// happened: the storyline is resolved from the assignment's ref at sidecar build.
{
  const packet = {
    signal: { hood: 'TEST-HOOD', kind: 'test-signal', nearby: [] },
    exposure: {
      subjects: [{ name: 'Test Citizen', pop: 'TEST-POP-01' }],
      sources: [{ name: 'Test Citizen', pop: 'TEST-POP-01', quote: 'Test concern.' }],
    },
    known: [],
  };
  const quoted = renderPacketIntake('# T\n\nTest Citizen said, "Test concern."\n', packet);
  assert.ok(!quoted.includes('STORYLINE:'), 'a quoted citizen mints no storyline: ' + quoted);
  assert.ok(quoted.includes('NAMES: Test Citizen | quoted-source'), quoted);
  const stray = renderPacketIntake('# T\n\nTest Citizen said, "Test concern."\n\nTHREAD-CLOSED: anything-at-all\n', packet);
  assert.ok(!stray.includes('THREAD-CLOSED'), 'an old-habit model marker must not leak into the article');
  assert.ok(!stray.includes('STORYLINE:'), 'and it opens or closes nothing');
  assert.equal(require('../lib/articleIntake').parse(quoted).errors.length, 0);
}

// pipeline.76 / engine.394 Task 5 — dossier_read answers from the team cards for every caller, sourced tool:dossier_read
{
  const fs = require('fs');
  const path = require('path');
  const cardsPath = path.join(__dirname, '..', 'output', 'gridiron', 'cards.json');
  if (fs.existsSync(cardsPath)) {
    const { toolDossierRead } = require('./cron-desk-writer');
    const G = require('./gridiron');
    const players = Object.values(JSON.parse(fs.readFileSync(cardsPath, 'utf8')).teams || {}).flatMap(t => t.players || []);
    const card = players.find(p => (p.seasons || []).filter(x => Number(x.G) > 0).length >= 2 && players.filter(q => q.name === p.name).length === 1);
    const all = toolDossierRead({ player: card.name });
    assert.deepStrictEqual(all.lines.map(l => l.text), G.cardLines(card, null), 'the card\'s own lines');
    assert.ok(all.lines.every(l => l.src === 'tool:dossier_read:' + card.name + ' (team card)'));
    const yr = String(card.seasons.find(x => Number(x.G) > 0).YEAR);
    const one = toolDossierRead({ player: card.name, season: yr });
    assert.ok(one.lines.every(l => l.src === 'tool:dossier_read:' + card.name + ':' + yr + ' (team card)'));
    assert.ok(one.lines.some(l => l.text.startsWith(card.name + ' ' + yr + ' ')), 'the asked season is on it');
    assert.match(toolDossierRead({ player: 'TEST-ONLY Nobody' }).text, /No team card/);
    assert.ok(!/mirror|older dossier/i.test(toolDossierRead({ player: 'TEST-ONLY Nobody' }).text), 'no fallback to the retired mirror');
    // codex #4: a partial that matches several cards asks again, never picks the first
    const shared = ['Mar', 'Ra', 'a'].find(q => players.filter(c => c.name.toLowerCase().includes(q.toLowerCase())).length > 1);
    if (shared) { const amb = toolDossierRead({ player: shared }); assert.equal(amb.lines.length, 0); assert.match(amb.text, /matches \d+ cards/); }
    assert.ok(!all.text.includes('POP-'), 'no POPID in tool output');
  }
}
console.log('cron-desk-writer pipeline.76 dossier_read tests: PASS');

// pipeline.77 — the group sees its contract; its INTAKE carries no code-stamped SELF-SCORE
{
  const { rubricBlock, renderPacketIntake: rpi } = require('./cron-desk-writer');
  const block = rubricBlock({ reviewProfile: { purpose: 'TEST-ONLY purpose', articleContract: { opening: 'TEST-ONLY open', closing: 'TEST-ONLY close', targetWords: '400-700' } } });
  assert.ok(block.includes('Purpose: TEST-ONLY purpose') && block.includes('Open on: TEST-ONLY open') && block.includes('Length: 400-700'));
  assert.equal(rubricBlock({}), '');
  const pk = { known: [{ t: 'FACT', text: 'TEST-ONLY fact', src: 'TEST-ONLY src' }], exposure: { sources: [] } };
  assert.ok(rpi('# T\n\nBody.\n', pk).includes('SELF-SCORE'));
  assert.ok(!rpi('# T\n\nBody.\n', pk, { noSelfScore: true }).includes('SELF-SCORE'));
}
console.log('cron-desk-writer pipeline.77 rubric tests: PASS');

// pipeline.89 cut 2 — sheet_read match: a long tab no longer hides its later rows, and a miss says it was a miss
(async () => {
  const sheetsPath = require.resolve('../lib/sheets');
  const real = require.cache[sheetsPath];
  const header = ['InitiativeID', 'Name', 'MilestoneNotes'];
  const rows = [header];
  for (let i = 1; i <= 60; i++) rows.push(['TEST-ONLY-' + i, 'TEST-ONLY Fund ' + i, 'x'.repeat(300)]);
  rows.push(['TEST-ONLY-LAST', 'TEST-ONLY Needle Program', 'needle note']);
  require.cache[sheetsPath] = { id: sheetsPath, filename: sheetsPath, loaded: true, exports: { getRawSheetData: async () => rows } };
  try {
    const { toolSheetRead } = require('./cron-desk-writer');
    const plain = await toolSheetRead({ tab: 'Initiative_Tracker' });
    assert.ok(!plain.includes('Needle Program'), 'unfiltered read stays bounded');
    assert.match(plain, /first 40 of 62 rows — pass match/);
    const hit = await toolSheetRead({ tab: 'Initiative_Tracker', match: 'needle program' });
    assert.ok(hit.startsWith('InitiativeID | Name | MilestoneNotes'), 'match returns the header');
    assert.ok(hit.includes('TEST-ONLY Needle Program') && !hit.includes('TEST-ONLY Fund 1 '));
    assert.match(await toolSheetRead({ tab: 'Initiative_Tracker', match: 'no such term' }), /no row in Initiative_Tracker names "no such term" \(61 rows read\)/);
    assert.match(await toolSheetRead({ tab: 'Secret_Tab', match: 'x' }), /tab not allowed/);
  } finally {
    if (real) require.cache[sheetsPath] = real; else delete require.cache[sheetsPath];
  }
  console.log('cron-desk-writer pipeline.89 sheet_read match tests: PASS');
})().catch(e => { console.error(e); process.exit(1); });

// pipeline.89 cut 2 — every framed seat is a granted tool seat with a package grant, and the frames carry their rule
{
  const { SEAT_TOOL_FRAMES, seatToolsBlock, toolCitizenLookup, writerToolset } = require('./cron-desk-writer');
  const pk = require('./newsroom-wake-packages.json');
  for (const persona of Object.keys(SEAT_TOOL_FRAMES)) {
    assert.ok(pk[persona] && pk[persona].writerTools && pk[persona].writerTools.maxToolCalls >= 1, persona + ' has a frame but no package grant');
    const f = SEAT_TOOL_FRAMES[persona];
    if (persona === 'nia-rook' || persona === 'nia-rook-weekly') {
      assert.ok(f.title && f.tools.length >= 2 && !f.kickoff && !f.rule && !f.intro);
    } else assert.ok(f.title && f.intro && f.rule && f.kickoff && f.tools.length >= 2, persona + ' frame is incomplete');
    const block = seatToolsBlock(persona, 6);
    assert.ok(block.includes('up to 6 calls') && block.includes('=== END TOOLS ==='));
    if (persona === 'nia-rook' || persona === 'nia-rook-weekly') {
      assert.ok(block.includes('undocked_history'));
      assert.ok(!block.includes('Before you write') && !block.includes('Pull it for every'));
    }
  }
  for (const persona of ['nia-rook', 'nia-rook-weekly']) {
    assert.ok(writerToolset(persona, false, false).some(t => t.function.name === 'undocked_history'));
    assert.ok(!writerToolset(persona, false, false).some(t => t.function.name === 'dossier_read'));
    assert.ok(!writerToolset(persona, false, false).some(t => t.function.name === 'canon_search'));
    assert.ok(!writerToolset(persona, false, false).some(t => t.function.name === 'sheet_read'));
    const citizen = writerToolset(persona, false, false).find(t => t.function.name === 'citizen_lookup');
    assert.ok(citizen && !Object.hasOwn(citizen.function.parameters.properties, 'thread'));
  }
  assert.ok(!writerToolset('tamsin-pruitt', false, false).some(t => t.function.name === 'undocked_history'));
  assert.ok(SEAT_TOOL_FRAMES['tamsin-pruitt'].tools.join(' ').includes('thread'));
  // thread on a name the ledger does not hold stays a "no such citizen" answer — it never invents a person
  assert.match(toolCitizenLookup({ name: 'TEST-ONLY Nobody Atall', thread: true }), /No ledger citizen named/);
  const { threadFor } = require('./canon-name-check');
  assert.deepStrictEqual(threadFor('TEST-ONLY Nobody Atall'), []);
  // an archived citizen's profile says they left, and their thread keeps the bare-C stamped death line (2026-11-16)
  const archived = (() => { try { return require('fs').readFileSync(require('path').join(__dirname, '..', 'output', 'citizen_archive_snapshot.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch (_) { return []; } })()
    .find(r => /^C\d+ — \[Death\]/m.test(String(r.LifeHistory || '')) && r.First && r.Last);
  if (archived) {
    const nm = archived.First + ' ' + archived.Last;
    const out = toolCitizenLookup({ name: nm, thread: true });
    assert.match(out, new RegExp('popid: ' + archived.POPID + '; status: ' + archived.Status + ', left the ledger Cycle ' + archived.ExitCycle));
    assert.match(out, /\nC\d+ — \[Death\] /);
  }
}
console.log('cron-desk-writer pipeline.89 seat-frame tests: PASS');

// pipeline.89 cut 3 — canon_recall: before-cycle only, no lore, term guard, dedupe, honest empty (stubbed search, TEST-ONLY docs)
(async () => {
  const smPath = require.resolve('../lib/supermemory');
  const real = require.cache[smPath];
  const long = t => t + ' ' + 'filler words for the test chunk '.repeat(8);
  const doc = (id, title, cycle, text, extra) => Object.assign({ documentId: id, title, metadata: { title, cycle, type: 'edition' }, chunks: [{ isRelevant: true, content: long(text) }] }, extra || {});
  const docs = [
    doc('d1', 'TEST-ONLY Edition 90', 90, 'Quillon Marsh opened a stall on the TEST-ONLY corner.'),
    doc('d1', 'TEST-ONLY Edition 90', 90, 'Quillon Marsh duplicate document id.'),
    doc('d2', 'TEST-ONLY Edition 113', 113, 'Quillon Marsh this very cycle — must not come back.'),
    doc('d3', 'TEST-ONLY Lore 105', 105, 'Quillon Marsh lore deep-dive.', { metadata: { title: 'TEST-ONLY Lore 105', cycle: 105, type: 'lore' } }),
    doc('d4', 'TEST-ONLY Edition 80', 80, 'Nothing about the queried person at all, just a nearest neighbour.'),
    doc('d5', 'TEST-ONLY Edition 70', 70, '### ## ---'),
  ];
  // 2026-11-11 (codex F4): the filing footer goes, an ordinary uppercase section heading and its paragraph stay.
  const footerDocs = [{ documentId: 'f1', title: 'TEST-ONLY Edition 95', metadata: { title: 'TEST-ONLY Edition 95', cycle: 95, type: 'edition' },
    chunks: [{ isRelevant: true, content: 'BUSINESS\nFooter Test owners in TESTBOROUGH counted 142 synthetic customers at the TEST-ONLY market, a long enough paragraph for the length threshold to hold.\n\n## INTAKE\nNAMES: Footer Test | quoted-source\nCLAIM: TEST-ONLY secret claim line | src\n<!-- SELF-SCORE: q -->' }] }];
  let seenOpts = null;
  require.cache[smPath] = { id: smPath, filename: smPath, loaded: true, exports: { search: async (q, o) => { seenOpts = o; return q.includes('Nobody') ? [] : q.includes('Footer') ? footerDocs : docs; } } };
  const prevKey = process.env.SUPERMEMORY_CC_API_KEY;
  process.env.SUPERMEMORY_CC_API_KEY = 'TEST-ONLY-key';
  try {
    const { toolCanonRecall } = require('./cron-desk-writer');
    const out = await toolCanonRecall({ query: 'Quillon Marsh' }, 113);
    assert.deepStrictEqual(seenOpts.containerTags, ['bay-tribune']);       // published pieces only — never world-data
    assert.strictEqual(out.split('\n').length, 1, 'one piece: dup, same-cycle, lore, off-topic and header-only chunks are dropped');
    assert.match(out, /^\[C90 · edition\] Quillon Marsh opened a stall/);
    const footer = await toolCanonRecall({ query: 'Footer Test' }, 113);
    assert.match(footer, /^\[C95 · edition\] BUSINESS Footer Test owners in TESTBOROUGH counted 142/);
    assert.ok(!/NAMES:|secret claim|SELF-SCORE|INTAKE/.test(footer), 'the filing footer never reaches the writer');
    assert.match(await toolCanonRecall({ query: 'Nobody Atall' }, 113), /No published piece from before C113 .* not proof/);
    assert.match(await toolCanonRecall({ query: '  ' }, 113), /empty query/);
    delete process.env.SUPERMEMORY_CC_API_KEY;
    assert.match(await toolCanonRecall({ query: 'Quillon Marsh' }, 113), /unavailable: no Supermemory key/);
  } finally {
    if (prevKey === undefined) delete process.env.SUPERMEMORY_CC_API_KEY; else process.env.SUPERMEMORY_CC_API_KEY = prevKey;
    if (real) require.cache[smPath] = real; else delete require.cache[smPath];
  }
  console.log('cron-desk-writer pipeline.89 canon_recall tests: PASS');
})().catch(e => { console.error(e); process.exit(1); });

// pipeline.121 (agy 2026-11-29 F2/F3, the C117 cases) — after the blocks above have put their stubs back
setTimeout(() => (async () => {
  const sheetsPath = require.resolve('../lib/sheets'), smPath = require.resolve('../lib/supermemory');
  const realSheets = require.cache[sheetsPath], realSm = require.cache[smPath];
  // a feed of 60 cycles, each row's notes long like a live feed row (~2,000 chars)
  const feed = [['Cycle', 'SeasonType', 'EventTrigger', 'Players', 'Notes']];
  for (let c = 30; c <= 89; c++) feed.push([String(c), 'off-season', 'roster-move', c % 2 ? 'TEST-ONLY Aitken (1B)' : 'TEST-ONLY Other', 'C' + c + ' note ' + 'n'.repeat(2000)]);
  require.cache[sheetsPath] = { id: sheetsPath, filename: sheetsPath, loaded: true, exports: { getRawSheetData: async () => feed } };
  const long = t => t + ' ' + 'filler words for the test chunk '.repeat(8);
  const doc = (id, title, cycle, text) => ({ documentId: id, title, metadata: { title, cycle, type: 'edition' }, chunks: [{ isRelevant: true, content: text }] });
  const docs = [
    doc('j1', 'TEST-ONLY Edition 80', 80, long('Jerome Lindqvist and Jerome Banks met the TEST-ONLY council.')),
    doc('j2', 'TEST-ONLY Edition 81', 81, long('Ty Jerome hit the TEST-ONLY corner three.')),
    doc('j3', 'TEST-ONLY Supplemental 81', 81, long('Ty Jerome hit the TEST-ONLY corner three.')),   // the same piece stored twice
    doc('a1', 'TEST-ONLY Edition 82', 82, 'Origins. ' + 'Early years and the corner. '.repeat(40) + 'Then Quillon Aitken said: "TEST-ONLY words of his own."'),
    doc('m1', 'TEST-ONLY Edition 83', 83, long('Measure A Bond passed the TEST-ONLY vote.')),
    doc('aj', 'TEST-ONLY Edition 84', 84, long('AJ Dybantsa drove the TEST-ONLY lane.')),
  ];
  require.cache[smPath] = { id: smPath, filename: smPath, loaded: true, exports: { search: async () => docs } };
  const prevKey = process.env.SUPERMEMORY_CC_API_KEY;
  process.env.SUPERMEMORY_CC_API_KEY = 'TEST-ONLY-key';
  try {
    const { toolSheetRead, toolCanonRecall } = require('./cron-desk-writer');
    // F3: a whole read of an append-ordered tab is its newest rows (Hal's C117 read came back with Cycle 30)
    const whole = await toolSheetRead({ tab: 'Oakland_Sports_Feed' });
    assert.ok(whole.includes('C89 note') && !whole.includes('C30 note'), 'newest rows, not the oldest');
    assert.match(whole, /header and newest \d+ of 60 rows/);
    assert.ok(!whole.includes('[truncated'), 'the budget is filled newest-first, so the cap never cuts the newest row');
    // a match read keeps its newest matching row (the feed's C117 Aitken signing fell off the end)
    const hit = await toolSheetRead({ tab: 'Oakland_Sports_Feed', match: 'TEST-ONLY Aitken' });
    assert.ok(hit.includes('C89 note') && !hit.includes('[truncated'), hit.slice(-200));
    // an entity tab still reads from the top
    const firstRows = feed.slice(0, 45);
    require.cache[sheetsPath].exports.getRawSheetData = async () => firstRows;
    assert.match(await toolSheetRead({ tab: 'Crime_Metrics' }), /first 40 of 45 rows/);
    // F2: an initial is part of the name — "T. Jerome" is Ty Jerome, never the two civic Jeromes
    const tj = await toolCanonRecall({ query: 'T. Jerome' }, 117);
    assert.ok(tj.includes('Ty Jerome') && !tj.includes('Lindqvist'), tj);
    assert.strictEqual(tj.split('\n').length, 1, 'one piece stored twice takes one slot');
    // a capital without its period is a word, not an initial
    assert.match(await toolCanonRecall({ query: 'Measure A Bond' }, 117), /Measure A Bond passed/);
    assert.ok(!(await toolCanonRecall({ query: 't. jerome' }, 117)).includes('Lindqvist'), 'a lower-case initial is still an initial');
    assert.match(await toolCanonRecall({ query: 'A. J. Dybantsa' }, 117), /AJ Dybantsa drove/);
    // the hit opens just before the query, so a quote deep in a long piece reaches the writer
    const ait = await toolCanonRecall({ query: 'Quillon Aitken' }, 117);
    assert.match(ait, /^\[C82 · edition\] … .*TEST-ONLY words of his own/);
    assert.match(ait, /^\[C82 · edition\] … (Early|years|and|the|corner\.) /, 'the excerpt starts on a whole word');
  } finally {
    if (prevKey === undefined) delete process.env.SUPERMEMORY_CC_API_KEY; else process.env.SUPERMEMORY_CC_API_KEY = prevKey;
    if (realSheets) require.cache[sheetsPath] = realSheets; else delete require.cache[sheetsPath];
    if (realSm) require.cache[smPath] = realSm; else delete require.cache[smPath];
  }
  console.log('cron-desk-writer pipeline.121 sheet_read + canon_recall tests: PASS');
  // the sheets the seat files name (builder 2026-11-29 "open them"): open to a seat, people tabs by name only, no OriginGame
  {
    const { toolSheetRead } = require('./cron-desk-writer');
    const led = [['POPID', 'First', 'Last', 'OriginGame', 'Neighborhood'], ['POP-1', 'Test', 'Person', 'TEST-ONLY Game', 'Downtown']];
    require.cache[sheetsPath] = { id: sheetsPath, filename: sheetsPath, loaded: true, exports: { getRawSheetData: async () => led } };
    assert.match(await toolSheetRead({ tab: 'Simulation_Ledger' }, { seat: true }), /pass match/);
    const row = await toolSheetRead({ tab: 'Simulation_Ledger', match: 'test person' }, { seat: true });
    assert.ok(row.includes('Downtown') && !/OriginGame|TEST-ONLY Game/.test(row), row);
    assert.match(await toolSheetRead({ tab: 'City_Treasury' }, { seat: true }), /POPID|Test/);
    assert.match(await toolSheetRead({ tab: 'City_Treasury' }), /tab not allowed/, 'a non-seat run keeps the old list');
    if (realSheets) require.cache[sheetsPath] = realSheets; else delete require.cache[sheetsPath];
  }
  console.log('cron-desk-writer pipeline.121 seat sheet tests: PASS');
})().catch(e => { console.error(e); process.exit(1); }), 300);

// engine.394 (2026-12-14): the seats whose stance names As_Roster open the roster tabs; the shared tool is untouched
{
  const W = require('./cron-desk-writer');
  const base = W.OPENROUTER_TOOLS.find(t => t.function.name === 'sheet_read');
  const roster = W.rosterSheetTool(base);
  assert.ok(/As_Roster and Oaks_Roster/.test(roster.function.description));
  assert.ok(!/As_Roster/.test(base.function.description));
  assert.strictEqual(W.rosterSheetTool(W.DOSSIER_TOOL), W.DOSSIER_TOOL);
  assert.deepStrictEqual(W.ROSTER_TABS, ['As_Roster', 'Oaks_Roster']);
  const pk = require('./newsroom-wake-packages.json');
  const rows = (Array.isArray(pk) ? pk : Object.values(pk)).filter(p => p && p.rosterTabs === true).map(p => p.persona).sort();
  assert.deepStrictEqual(rows, ['anthony-raines', 'elliot-marbury', 'p-slayer', 'selena-grant', 'simon-leary']);
  const marbury = (Array.isArray(pk) ? pk : Object.values(pk)).find(p => p && p.persona === 'elliot-marbury');
  const mj = JSON.stringify(marbury);
  for (const gone of ['performs no arithmetic the Packet', 'advanced metric the Packet does not supply', 'source must come from the Packet']) {
    assert.ok(!mj.includes(gone), 'removed on his word: ' + gone);
  }
  console.log('cron-desk-writer engine.394 roster tabs tests: PASS');
}

// engine.394 (agy 2026-12-15 #2): the roster tabs open only with the switch, a full name reads across an empty Middle,
// and a row becomes a fact line led by the player's name (after the other sheet stubs: they share lib/sheets in require.cache)
setTimeout(() => (async () => {
  const sheetsPath = require.resolve('../lib/sheets');
  const real = require.cache[sheetsPath];
  const rows = [['POPID', 'First', 'Middle', 'Last', 'Position', 'Team', 'AB', 'HR', 'Year'],
    ['POP-99901', 'Testonly', '', 'Kelley', 'Shortstop', "Oakland A's", '563', '31', '2041'],
    ['POP-99902', 'Testonly', '', 'Other', 'Catcher', "Oakland A's", '', '', '2041']];
  require.cache[sheetsPath] = { id: sheetsPath, filename: sheetsPath, loaded: true, exports: { getRawSheetData: async () => rows } };
  try {
    const W = require('./cron-desk-writer');
    assert.match(await W.toolSheetRead({ tab: 'As_Roster', match: 'Testonly Kelley' }), /tab not allowed/);
    assert.match(await W.toolSheetRead({ tab: 'Oaks_Roster' }, { seat: true }), /tab not allowed/);
    const hit = await W.toolSheetRead({ tab: 'As_Roster', match: 'Testonly Kelley' }, { roster: true });
    assert.ok(hit.includes('POP-99901') && !hit.includes('POP-99902'), hit);
    const lines = W.rosterFactLines(hit, 'As_Roster');
    assert.deepStrictEqual(lines, [{ text: "Testonly Kelley — As_Roster: Position Shortstop; Team Oakland A's; AB 563; HR 31; Year 2041",
      src: 'tool:sheet_read:As_Roster Testonly Kelley (roster row)' }]);
    assert.deepStrictEqual(W.rosterFactLines('tab not allowed. Allowed: x', 'As_Roster'), []);
  } finally {
    if (real) require.cache[sheetsPath] = real; else delete require.cache[sheetsPath];
  }
  console.log('cron-desk-writer engine.394 roster read tests: PASS');
})().catch(e => { console.error(e); process.exit(1); }), 1000);
