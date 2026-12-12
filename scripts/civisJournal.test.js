'use strict';
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const journal = require('./civisJournal');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-only-civis-journal-'));
const output = path.join(root, 'output');
const beats = path.join(output, 'beats');
fs.mkdirSync(beats, { recursive: true });
const agentDir = path.join(root, '.claude', 'agents', 'citizen-voice-elias-varek');
fs.mkdirSync(agentDir, { recursive: true });
for (const name of ['IDENTITY.md', 'LENS.md', 'RULES.md']) {
  fs.writeFileSync(path.join(agentDir, name), 'TEST-ONLY ' + name + ' voice context\n');
}
fs.writeFileSync(path.join(beats, 'meta.json'), JSON.stringify({ cycle: 999, prevCycle: 998 }));
fs.writeFileSync(path.join(output, 'engine_audit_c999.json'), JSON.stringify({
  cycle: 999, previousCycle: 998, patterns: [
    { type: 'math-imbalance', affectedEntities: { neighborhoods: ['Test District'] }, evidence: { fields: { Neighborhood: 'Test District' } } },
    { type: 'coverage-gap', affectedEntities: {}, evidence: { fields: { domain: 'faith' } } },
    { type: 'writeback-drift', affectedEntities: {}, evidence: { fields: {} } },
  ]
}));
fs.writeFileSync(path.join(beats, 'Neighborhood_Demographics.jsonl'),
  JSON.stringify({ Neighborhood: 'Test District', Students: '10', Adults: '20', Seniors: '5' }) + '\n');
const prev = path.join(beats, 'prev');
fs.mkdirSync(prev);
fs.writeFileSync(path.join(prev, 'meta.json'), JSON.stringify({ cycle: 998 }));
fs.writeFileSync(path.join(prev, 'Neighborhood_Demographics.jsonl'),
  JSON.stringify({ Neighborhood: 'Test District', Students: '9', Adults: '21', Seniors: '5' }) + '\n');
fs.writeFileSync(path.join(beats, 'Crime_Metrics.jsonl'),
  JSON.stringify({ Neighborhood: 'Test District', IncidentCount: '4' }) + '\n');
fs.writeFileSync(path.join(prev, 'Crime_Metrics.jsonl'),
  JSON.stringify({ Neighborhood: 'Test District', IncidentCount: '5' }) + '\n');
for (const tab of ['Civic_Office_Ledger', 'Initiative_Tracker', 'Business_Ledger']) {
  fs.writeFileSync(path.join(beats, tab + '.jsonl'), '');
}

const frame = journal.loadFrame(999, root);
assert.equal(frame.findings.length, 3);
assert.ok(frame.names.has('Test District'));
assert.deepEqual(frame.deltas, [
  'Test District: student presence rose, adult presence fell',
  'Test District: recorded incidents fell',
]);
const prompt = journal.promptFor(frame, [], root);
assert.match(prompt.user, /DISTRICT MOVEMENT SINCE LAST WEEK[\s\S]*student presence rose, adult presence fell/);
assert.doesNotMatch(prompt.user.split('YOUR PRIOR JOURNAL ENTRIES')[0], /\b(?:cycle|beat|C999)\b/i, 'no machine words in the labels the model reads');
fs.writeFileSync(path.join(prev, 'meta.json'), JSON.stringify({ cycle: 997 }));
assert.throws(() => journal.loadFrame(999, root), /previous beat dump cycle mismatch/);
fs.writeFileSync(path.join(prev, 'meta.json'), JSON.stringify({ cycle: 998 }));
// pipeline.133: across a census method change (cj-2 last week, cj-3 this week) last week's hood counts are
// another basis — no demographic movement; the crime movement (another tab) still reads. Same method both
// weeks reads exactly as with no census on disk.
{
  const censusFile = path.join(beats, 'Care_Justice_Census.jsonl');
  const cityRow = (cycle, method) => JSON.stringify({ Cycle: String(cycle), System: 'hospital', GeographicScope: 'city', Neighborhood: '', IntakeType: 'all', MethodVersion: method, Completeness: 'complete', BedsOccupied: '6' });
  fs.writeFileSync(censusFile, cityRow(998, 'cj-2') + '\n' + cityRow(999, 'cj-3') + '\n');
  assert.deepEqual(journal.loadFrame(999, root).deltas, ['Test District: recorded incidents fell']);
  fs.writeFileSync(censusFile, cityRow(998, 'cj-3') + '\n' + cityRow(999, 'cj-3') + '\n');
  assert.deepEqual(journal.loadFrame(999, root).deltas, frame.deltas);
  fs.writeFileSync(censusFile, cityRow(998, 'cj-2') + '\n' + cityRow(999, 'cj-2') + '\n');
  assert.deepEqual(journal.loadFrame(999, root).deltas, frame.deltas);
  fs.unlinkSync(censusFile);
}
for (const name of ['IDENTITY.md', 'LENS.md', 'RULES.md']) {
  assert.ok(prompt.system.includes('TEST-ONLY ' + name + ' voice context'));
}
const paragraph = 'I read Test District as a signal Civis Systems must understand more carefully. ' +
  'I want the instrument to account for what the city experiences before I claim it has explained the change. ';
const prose = Array(15).fill(paragraph).join(' ').trim();
const ids = frame.findings.map(f => f.id);
assert.equal(journal.assertEntry(prose, frame, ids).ok, true);
assert.match(journal.assertEntry(prose + ' HousingPressure', frame, ids).failures.join(';'), /dial name/);
assert.match(journal.assertEntry(prose + ' POP-90001', frame, ids).failures.join(';'), /digits/);
assert.match(journal.assertEntry(prose + ' in Fake District', frame, ids).failures.join(';'), /unknown named target/);
assert.throws(() => journal.loadFrame(998, root), /ENOENT/);
// The machine's words and graded readings fail; Civis's own vocabulary passes.
const base = Array(13).fill(paragraph).join(' ').trim();
const failsWith = (extra, re, f = frame) =>
  assert.match(journal.assertEntry(base + extra, f, ids).failures.join(';'), re, extra);
failsWith(' Nothing answered it this cycle.', /machine term/);
failsWith(' A dial moved and nobody looked.', /machine term/);
failsWith(' The simulation missed it.', /machine term/);
failsWith(' Forty percent of it went unread.', /machine term/);
failsWith(' It was a medium reading.', /score or severity/);
failsWith(' It is a high-severity signal.', /score or severity/);
failsWith(' The Oaks open soon. Paulson knows it.', /Oaks\/Paulson/);
for (const plain of [' We are a medium-sized firm, and Oakland is our only client.',
  ' I want a high-level review of the Test District readings before Friday.',
  ' That question is a low priority for me this week.',
  ' A critical reading of the public record is what I owe this city.']) {
  assert.deepEqual(journal.assertEntry(base + plain, frame, ids).failures, [], plain);
}
assert.equal(journal.assertEntry(base + ' The ledger and the public record disagree, and the instrument owes the city a better reading.', frame, ids).ok, true);
failsWith(' The sentiment the city reads has not moved.', /machine term/);
// A sentence may open on any word and a signature may stand on its own lines;
// a name nobody handed over fails even as a single word.
assert.equal(journal.assertEntry(base + ' In Test District the reading held. Until Civis can say why, I will not call it steady.\n\nElias Varek\nCivis Systems Journal', frame, ids).ok, true);
failsWith(' I walked through Lakeview on the way in.', /unknown named target: Lakeview/);
failsWith(' Lake Merritt is quiet.', /unknown named target: Merritt/);
// A handed name keeps its own shape: mid-word capitals and a district numeral.
const named = { ...frame, names: new Set([...frame.names, 'DigitalOcean', 'City Council District 3']) };
assert.equal(journal.assertEntry(base + ' I raised it at DigitalOcean and with City Council District 3 this week.', named, ids).ok, true);
failsWith(' I raised it with District 4 this week.', /digits/, named);
// An initiative is named in a finding, never cited by its record id.
const byId = { type: 'stuck-initiative', affectedEntities: { initiatives: ['INIT-900'] }, evidence: { fields: {} } };
assert.equal(journal.translate(byId, new Map([['INIT-900', 'Test Initiative']])).target, 'Test Initiative');
assert.equal(journal.translate(byId).target, null);
assert.ok(![...frame.names].some(n => /^(?:INIT|BIZ)-/.test(n)), 'record ids are not handed to the writer');

// He is handed the city in words: the project's name, how long, which way, never a figure.
const stuck = { type: 'stuck-initiative', cyclesInState: 4, affectedEntities: { neighborhoods: ['Test District'], initiatives: ['INIT-900'] },
  evidence: { fields: { Name: 'Test Hub', ImplementationPhase: 'design-phase' } } };
assert.equal(journal.translate(stuck).text, 'Test Hub (Test District) has not left its design stage in four weeks.');
const strain = { type: 'repeating-event', cyclesInState: 3, mitigatorState: { gap: 'no-mitigator' }, affectedEntities: {},
  evidence: { fields: { recurringIssue: 'strain', cyclesRecurring: 3 } } };
assert.match(journal.translate(strain).text, /\u201cstrain\u201d \u2014 three weeks running, and no program in the city is aimed at it/);
const decay = (hood, signals, rank, gap = 'no-mitigator-needs-new-initiative') => ({ type: 'math-imbalance', affectedEntities: { neighborhoods: [hood] },
  evidence: { fields: { Neighborhood: hood, decaySignals: signals, mitigatorState: gap, standing: { Sentiment: { rank, of: 22 } } } } });
assert.equal(journal.translate(decay('Test District', ['Sentiment -0.170', 'HousingPressure +1.000'], 1)).text,
  'Test District: mood fell and housing pressure climbed this week, with no city program aimed at it.');
for (const p of [stuck, strain, decay('Test District', ['Sentiment -0.170', 'RetailVitality -2.04'], 1)]) {
  assert.doesNotMatch(journal.translate(p).text, /\d/, 'no digit reaches the writer');
}
// Twenty districts moving one way are one citywide finding under the first id.
const pats = [stuck, decay('North', ['Sentiment -0.2', 'RetailVitality -1'], 1), decay('South', ['Sentiment -0.1', 'HousingPressure +1'], 22, 'mitigator-firing'),
  decay('East', ['Sentiment -0.3'], 21), { type: 'improvement', affectedEntities: { neighborhoods: ['North'] }, evidence: { fields: { sentimentDelta: '0.3' } } },
  { type: 'improvement', affectedEntities: { neighborhoods: ['South'] }, evidence: { fields: { sentimentDelta: '0.2' } } }];
const folded = journal.foldDistricts(pats.map((p, i) => ({ id: 'F' + i, type: p.type, ...(() => { const t = journal.translate(p); return { target: t.target, civisFinding: t.text }; })() })), pats);
assert.deepEqual(folded.map(x => x.id), ['F0', 'F1', 'F4']);
assert.deepEqual(folded[1].covers, ['F1', 'F2', 'F3']);
assert.equal(folded[1].civisFinding, 'Readings decayed in three districts this week, and no city program is aimed at most of them. ' +
  'Mood fell in North, South and East; street trade cooled in North; housing pressure climbed in South. North still carries the brightest mood in the city; South and East the lowest.');
assert.equal(folded[2].civisFinding, 'Mood rose in two districts this week: North and South.');
// "I", not "we"; and a sentence that already ran is never printed twice.
assert.match(journal.assertEntry(prose.replace(/\bI\b/g, 'we'), frame, ids).failures.join(';'), /first-person/);
const ran = 'I want the instrument to account for what the city experiences before I claim it has explained the change.';
assert.match(journal.assertEntry(prose, frame, ids, [ran]).failures.join(';'), /repeats a sentence/);
assert.equal(journal.assertEntry(prose, frame, ids, ['A different week, a different sentence about Test District and its readings.']).ok, true);

const answer = JSON.stringify({ prose, findingIds: ids });
let calls = 0;
const page = { appendReflection_: async (_pop, _body, options) => {
  calls++;
  assert.equal(options.daypart, 'journal');
  return { customId: 'cp-POP-00789-c999-journal' };
} };
const originalLog = console.log;
console.log = () => {};
(async () => {
  try {
    const dry = await journal.run(999, { root, dry: true, prior: [],
      reasoner: async () => answer, page });
    assert.equal(dry.assertion.ok, true);
    assert.equal(calls, 0);
    assert.equal(fs.existsSync(path.join(output, 'civis-journal')), false);
    const fallback = await journal.run(999, { root, dry: true, prior: [],
      sonnet: async () => { throw new Error('TEST-ONLY route unavailable'); },
      reasoner: async () => answer, page });
    assert.equal(fallback.assertion.ok, true);
    assert.equal(calls, 0);
    // An entry that fails the gate sends the week to the fallback, behind the same gate.
    const bad = JSON.stringify({ prose: prose.replace('a signal', 'a dial'), findingIds: ids });
    const rescued = await journal.run(999, { root, dry: true, prior: [],
      sonnet: async () => bad, reasoner: async () => answer, page });
    assert.equal(rescued.assertion.ok, true);
    const neither = await journal.run(999, { root, prior: [],
      reasoner: async () => bad, sonnet: async () => bad, page });
    assert.equal(neither.skipped, 'assertion-failure');
    assert.equal(calls, 0);
    // No journal, and the entries the gate turned back are kept, not thrown away:
    // each route's first entry and its two repairs.
    const journalFile = path.join(output, 'civis-journal', 'civis_journal_c999.md');
    assert.equal(fs.existsSync(path.join(output, 'civis-journal')), false, 'nothing lands on the shelf Mags searches');
    const kept = JSON.parse(fs.readFileSync(path.join(output, 'civis-journal-failed', 'civis_journal_c999.failed.json')));
    assert.equal(kept.passed, false);
    assert.equal(kept.attempts.length, 6);
    assert.match(kept.attempts[0].failures.join(';'), /machine term/);
    // A writer shown its own entry and the gate's objection repairs it: the
    // fallback is never called, and the repair brief carries both.
    let sonnetCalls = 0;
    let repairBrief = '';
    const repaired = await journal.run(999, { root, dry: true, prior: [],
      sonnet: async (_system, user) => { sonnetCalls++; if (sonnetCalls === 1) return bad; repairBrief = user; return answer; },
      reasoner: async () => { throw new Error('the fallback must not be called'); }, page });
    assert.equal(repaired.assertion.ok, true);
    assert.equal(sonnetCalls, 2);
    assert.match(repairBrief, /YOUR ENTRY WAS NOT ACCEPTED/);
    assert.match(repairBrief, /machine term in prose/);
    assert.ok(repairBrief.includes('a dial'), 'the writer sees its own entry');
    // Both routes down is a skipped week: nothing written, the page untouched.
    const down = async () => { throw new Error('TEST-ONLY route unavailable'); };
    const both = await journal.run(999, { root, prior: [], reasoner: down, sonnet: down, page });
    assert.equal(both.skipped, 'model-failure');
    assert.equal(calls, 0);
    assert.equal(fs.existsSync(journalFile), false);
    // engine.347 Task 5: the journal is queued for Reflection_Intake after the page write and flushed in the run
    const jobLib = require('../lib/jobStatementRows');
    const jobDir = path.join(root, 'job-statements');
    const intakeSheet = [['Timestamp', 'POPID', 'Cycle', 'Daypart', 'Tag', 'ReflectionExcerpt', 'Applied', 'Affect']];
    const jobRows = { queue: (e) => jobLib.queue(e, { dir: jobDir }),
      flush: () => jobLib.flush({ dir: jobDir, lock: async (p, fn) => fn(), readRows: async () => intakeSheet,
        appendRows: async (rows) => { intakeSheet.push(...rows); }, classify: async () => ({ event: 'Career', affect: 'Anxious' }) }) };
    const first = await journal.run(999, { root, prior: [],
      sonnet: async () => answer, page, jobRows });
    assert.ok(first.path.endsWith('civis_journal_c999.md'));
    assert.equal(calls, 1);
    assert.equal(first.intake.landed, 1);
    assert.deepEqual(intakeSheet[1].slice(1, 5).concat(intakeSheet[1][7]), ['POP-00789', 999, 'journal', 'Civic', 'Anxious'], 'one journal row: the job tag lands at nothing, the mood is kept');
    assert.equal((await journal.run(999, { root, prior: [], sonnet: async () => { throw new Error('model must not be called'); }, page })).intake, undefined, 'no live wiring passed: nothing queued or flushed');
    const second = await journal.run(999, { root, prior: [],
      sonnet: async () => { throw new Error('model must not be called'); }, page });
    assert.equal(second.skipped, 'already-recorded');
    assert.equal(calls, 1);
    const saved = JSON.parse(fs.readFileSync(path.join(output, 'civis-journal', 'civis_journal_c999.json')));
    assert.deepEqual(saved.findings.map(f => f.auditPatternId), ids);
  } finally {
    console.log = originalLog;
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log('civisJournal.test.js: PASS');
})().catch(e => { console.log = originalLog; console.error(e); process.exitCode = 1; });
