'use strict';
// civic.47 M1 — Mara's directive: parser and readers, promise record, commit
// receipt, director answer route. Synthetic fixtures only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const md = require('./maraDirective');
const promises = require('./maraPromises');
const run = require('./cron-civic-run');
const slice = require('./buildCivicOfficeSlice');
const { moveHoods } = require('./civicProblemContinuity');

function workspace(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mara-m1-'));
  const write = (rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  try { return fn(root, write); } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
async function aworkspace(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mara-m1-'));
  const write = (rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  try { return await fn(root, write); } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

// The C114 AUTO's shape: five fields per block, no Not directing section.
const OLD = '# C998 Voice Directives — Mara Vance (AUTO)\n\n**Cycle:** 998\n\n---\n' +
  '## Synthetic Two — Council D2\n\n- **Agent:** `.claude/agents/civic-office-council-d2/`\n- **Address:** Bring INIT-SYN to a vote.\n- **Why:** civic-office-council-d4 raised it in C997 for Coliseum.\n- **Acceptance:** a vote\n- **Silence consequence:** it stalls\n\n' +
  '## Synthetic Four — Council D4\n\n- **Agent:** `.claude/agents/civic-office-council-d4/`\n- **Address:** Docket the referral.\n- **Why:** C997 filing in Coliseum.\n- **Acceptance:** a schedule\n- **Silence consequence:** it freezes\n';
const NEW = '# C999 Voice Directives — Mara Vance (AUTO)\n\n---\n' +
  '## Synthetic OARI — Program Director\n\n- **Agent:** `.claude/agents/civic-project-oari/`\n- **Address:** Where does the East Oakland briefing stand?\n- **Why:** C998 tracker step.\n- **Acceptance:** a date\n- **Promise:** P-0123456789abcdef\n\n' +
  '## Not directing\n- Synthetic Four (Council D4): the referral is scheduled; nothing to ask.\n';
const ZERO = '# C1000 Voice Directives — Mara Vance (AUTO)\n\n---\n## Not directing\n- Synthetic Two (Council D2): a quiet week.\n';

test('the old five-field directive still parses for every reader', () => {
  const s = md.splitDirective(OLD);
  assert.equal(s.blocks.length, 2);
  assert.equal(s.notDirecting, null);
  assert.deepEqual(s.blocks.map(md.agentDirOf), ['civic-office-council-d2', 'civic-office-council-d4']);
});

test('prep gives a seat only blocks whose Agent line names it — a mention elsewhere is not a block', () => {
  const d4 = md.blocksFor(OLD, 'civic-office-council-d4');
  assert.equal(d4.length, 1);
  assert.match(d4[0], /Docket the referral/);
  assert.doesNotMatch(d4[0], /Bring INIT-SYN/);
  assert.equal(md.blocksFor(NEW, 'civic-office-council-d4').length, 0, 'a Not directing line is never a block');
});

test('the initiative-packet copy drops Not directing and carries nothing on a zero-block week', () => {
  const copy = md.withoutNotDirecting(NEW);
  assert.match(copy, /Synthetic OARI/);
  assert.doesNotMatch(copy, /Not directing/);
  assert.equal(md.withoutNotDirecting(ZERO), null);
  assert.deepEqual(md.promiseIdsIn(md.splitDirective(NEW).blocks[0]), ['P-0123456789abcdef']);
});

test('weekday: a zero-block latest directive leaves nothing open; history still binds an old answer to its hoods', () => workspace((root, write) => {
  const dir = 'civic-office-council-d4';
  write('output/mara-directives/mara_directive_c998_AUTO.txt', OLD);
  write('output/mara-directives/mara_directive_c999_AUTO.txt', NEW);
  let st = slice.loadConfrontations(root, 999, dir);
  assert.deepEqual(st.all.map(c => c.id), ['CONF-998-' + dir]);
  assert.deepEqual(st.open, [], 'the C999 directive left D4 alone');
  write('output/mara-directives/mara_directive_c1000_AUTO.txt', ZERO);
  st = slice.loadConfrontations(root, 1000, 'civic-project-oari');
  assert.equal(st.latestCycle, 1000);
  assert.deepEqual(st.open, [], 'a zero-block week clears C999');
  assert.equal(st.all.length, 1);
  const resolver = { resolve: n => (n === 'Coliseum' ? 'East Oakland' : null) };
  const hoods = moveHoods({ type: 'answer', agentDir: dir, cycle: 999, payload: { confrontationId: 'CONF-998-' + dir } }, resolver, [],
    slice.loadConfrontations(root, 1000, dir).all, [{ Neighborhood: 'East Oakland', ChildAreas: 'Coliseum' }]);
  assert.deepEqual([...hoods], ['East Oakland']);
}));

// ── promise record ─────────────────────────────────────────────────────────
function promiseWorld(write) {
  write('output/civic-voice/council_d4_c999.json', JSON.stringify({ office: 'council_d4', speaker: 'Synthetic Four', statements: [
    { initiative: 'Synthetic Referral Program', decision: 'refer it', quote: 'We will send the referral to committee by next week.', fullStatement: 'Full text. We will send the referral to committee by next week.', trackerUpdates: { MilestoneNotes: 'a secret promise in tracker text' } },
    { initiative: 'Other Program', decision: 'other', quote: 'Something about another program entirely here.', fullStatement: 'x', trackerUpdates: {} }] }));
  write('output/civic-voice/mayor_open_c999.json', JSON.stringify({ office: 'mayor_open', speaker: 'Synthetic Mayor', statements: [{ initiative: null, decision: 'open', quote: 'I will meet the fans downtown on Friday.', fullStatement: 'f', trackerUpdates: {} }] }));
  write('output/civic-voice/mayor_gavel_c999.json', JSON.stringify({ office: 'mayor_gavel', speaker: 'Synthetic Mayor', statements: [{ initiative: null, decision: 'gavel', quote: 'I will sign the parade permit tonight.', fullStatement: 'f', trackerUpdates: {} }] }));
  write('output/cron-civic/datawake/civic-office-council-d4_2026-01-05.json', JSON.stringify({ agentDir: 'civic-office-council-d4', cycle: 999, statement: 'I will hold a “listening   session” in Dimond this week.', moves: [] }));
}
const ROWS = [{ InitiativeID: 'INIT-SYN', Name: 'Synthetic Referral Program', ImplementationPhase: 'announced', Status: 'proposed', NextActionCycle: '1000' },
  { InitiativeID: 'INIT-OTH', Name: 'Other Program', ImplementationPhase: 'announced', Status: 'proposed' }];
const pctx = (root, extra) => Object.assign({ root, cycle: 999, roster: new Set(['civic-office-council-d4', 'civic-office-mayor']), trackerRows: ROWS, answers: [] }, extra || {});

test('promise sources: allowlisted, public fields only, the mayor names open or gavel, quotes normalized', () => workspace((root, write) => {
  promiseWorld(write);
  const c = pctx(root);
  const sun = { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' };
  const ok = promises.validatePromise({ source: sun, said: 'send the referral to committee by next week' }, c);
  assert.equal(ok.ok, true);
  assert.equal(ok.row.initiativeId, 'INIT-SYN');
  assert.equal(promises.validatePromise({ source: sun, said: 'send the referral to committee by next week' }, c).row.promiseId, ok.row.promiseId, 'identity is stable');
  assert.match(promises.validatePromise({ source: { ...sun, field: 'trackerUpdates' }, said: 'a secret promise in tracker' }, c).why, /field must be/);
  assert.match(promises.validatePromise({ source: { ...sun, office: 'civic-office-police-chief' }, said: 'a b c d' }, c).why, /roster/);
  assert.match(promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-mayor', cycle: 999, index: 0, field: 'quote' }, said: 'meet the fans downtown on' }, c).why, /open" or "gavel/);
  const gavel = promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-mayor', statement: 'gavel', cycle: 999, index: 0, field: 'quote' }, said: 'sign the parade permit tonight' }, c);
  assert.equal(gavel.ok, true);
  assert.match(gavel.row.source, /^mayor_gavel_c999/);
  assert.match(promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-mayor', statement: 'open', cycle: 999, index: 0, field: 'quote' }, said: 'sign the parade permit tonight' }, c).why, /not in that statement/);
  const wk = promises.validatePromise({ source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, said: 'hold a "listening session" in Dimond' }, c);
  assert.equal(wk.ok, true, 'curly quotes and runs of spaces normalize');
  // a date input is refused and not repeated back (pipeline.110 Task 11: she cites week and number)
  const legacy = promises.validatePromise({ source: { kind: 'weekday', office: 'civic-office-council-d4', date: '../../etc/passwd' }, said: 'a b c d' }, c).why;
  assert.match(legacy, /needs week \(the Cycle number of the week\) and n/);
  assert.doesNotMatch(legacy, /passwd|date/);
}));

test('a status closes a promise only on evidence tied to it', () => workspace((root, write) => {
  promiseWorld(write);
  const c = pctx(root);
  const p = promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, said: 'send the referral to committee by next week' }, c).row;
  const w = promises.validatePromise({ source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, said: 'hold a "listening session" in Dimond' }, c).row;
  promises.appendRows(root, [p, w]);
  const rec = promises.loadRecord(root);
  // tracker evidence: the promise's own initiative only
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'tracker', initiativeId: 'INIT-OTH', field: 'Status', value: 'proposed' } }, c, rec).why, /another initiative/);
  // the label must match how the row moved since the promise (code review finding 2)
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'NextActionCycle', value: '1000' } }, c, rec).why, /kept needs ImplementationPhase evidence/);
  // Status is the legislative arc — it advances from the vote alone and never shows a kept promise (code re-review finding 1)
  const voted = pctx(root, { trackerRows: [Object.assign({}, ROWS[0], { Status: 'active' }), ROWS[1]] });
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'Status', value: 'active' } }, voted, rec).why, /kept needs ImplementationPhase evidence/);
  // builder 2026-12-02 (call 6): "changed" by a rescheduled date left her evidence — NextActionCycle never closes it
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'changed', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'NextActionCycle', value: '1000' } }, c, rec).why, /changed is recorded on the office's own word/);
  const moved = pctx(root, { trackerRows: [Object.assign({}, ROWS[0], { ImplementationPhase: 'legislation-filed', NextActionCycle: '1002' }), ROWS[1]] });
  assert.equal(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'ImplementationPhase', value: 'legislation-filed' } }, moved, rec).ok, true);
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'changed', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'NextActionCycle', value: '1002' } }, moved, rec).why, /changed is recorded on the office's own word \(a statement or its answer\) or on a ballot or motion fact — no tracker field shows it/);
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'dropped', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'Status', value: 'proposed' } }, moved, rec).why, /has not moved|terminal/);
  const failedRow = pctx(root, { trackerRows: [Object.assign({}, ROWS[0], { Status: 'failed' }), ROWS[1]] });
  assert.equal(promises.validateStatus({ promiseId: p.promiseId, status: 'dropped', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'Status', value: 'failed' } }, failedRow, rec).ok, true);
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'ImplementationPhase', value: 'legislation-filed' } }, pctx(root, { trackerRows: [Object.assign({}, ROWS[0], { Status: 'failed', ImplementationPhase: 'legislation-filed' }), ROWS[1]] }), rec).why, /terminal Status is not a kept/);
  // a same-office statement about another initiative does not close it
  const c2 = pctx(root, { cycle: 1000 });
  write('output/civic-voice/council_d4_c1000.json', JSON.stringify({ office: 'council_d4', speaker: 'S', statements: [{ initiative: 'Other Program', decision: 'd', quote: 'The other program opened its doors today.', fullStatement: 'f', trackerUpdates: {} }] }));
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'statement', source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 1000, index: 0, field: 'quote' }, quote: 'other program opened its doors today' } }, c2, rec).why, /another initiative/);
  // a weekday promise (no initiative) closes only through her question to the office
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'Status', value: 'proposed' } }, c, rec).why, /no initiative/);
  write('output/mara-directives/mara_directive_c999_AUTO.txt', '# h\n---\n## Synthetic Four — Council D4\n\n- **Agent:** `.claude/agents/civic-office-council-d4/`\n- **Address:** Did the listening session happen?\n- **Why:** C998\n- **Acceptance:** yes or no\n- **Promise:** ' + w.promiseId + '\n');
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4' } }, c, rec).why, /has not answered/);
  const deferred = pctx(root, { answers: [{ agentDir: 'civic-office-council-d4', confrontationId: 'CONF-999-civic-office-council-d4', kind: 'deferral', text: 'Not known yet.' }] });
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4' } }, deferred, rec).why, /deferred/);
  const withAnswer = pctx(root, { answers: [{ agentDir: 'civic-office-council-d4', confrontationId: 'CONF-999-civic-office-council-d4', kind: 'answer', text: 'We held the listening session Tuesday at the Dimond library.' }] });
  // a close on the office's word quotes the words Mara relies on, and says so (code re-review finding 1)
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4' } }, withAnswer, rec).why, /quote the words of the reply/);
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4', quote: 'we will hold it next month' } }, withAnswer, rec).why, /quote the words of the reply/);
  const kept = promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4', quote: 'held the listening session Tuesday' } }, withAnswer, rec);
  assert.equal(kept.ok, true);
  assert.equal(kept.row.evidence.basis, 'office-word');
  assert.equal(kept.row.evidence.quote, 'held the listening session Tuesday');
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4' } }, withAnswer, rec).why, /did not carry this promise/);
  // append is idempotent by eventId
  assert.equal(promises.appendRows(root, [kept.row]).written.length, 1);
  assert.equal(promises.appendRows(root, [kept.row, p]).written.length, 0);
  assert.equal(promises.loadRecord(root).openIds.has(w.promiseId), false);
}));

test('a partial commit resumes from the receipt and writes nothing twice', () => aworkspace(async (root) => {
  const calls = { memory: 0, page: 0 };
  let failPage = true;
  const memory = { CONTAINER: 'cp-POP-00507', upsert: async (id, text, meta) => { calls.memory++; assert.equal(meta.type, 'desk-record'); return { ok: true, customId: id }; } };
  const page = {
    appendReflection_: async (pop, text, o) => { calls.page++; return failPage ? { error: 'down' } : { customId: 'cp-' + pop + '-c' + o.cycle + '-' + o.key }; },
    pageHasDoc_: async () => true,
  };
  const row = { kind: 'promise', eventId: 'P-aaaaaaaaaaaaaaaa', promiseId: 'P-aaaaaaaaaaaaaaaa', office: 'civic-office-mayor', cycle: 999, said: 'x' };
  const staged = { runEntry: 'C999 entry', said: '## Avery Santana — Mayor\n**Address:** Provide the docket.', notes: ['watch the parade permit'], promises: [row], statuses: [] };
  fs.mkdirSync(path.join(root, 'output', 'mara-directives'), { recursive: true });
  const r1 = await run.commitDirectiveWrites(999, staged, { root, memory, page });
  assert.equal(r1.complete, false);
  assert.equal(r1.writes['cp-POP-00507-c999-directive-run'].ok, true);
  assert.equal(r1.writes.promises.ok, true);
  failPage = false;
  const r2 = await run.commitDirectiveWrites(999, staged, { root, memory, page, resume: true });
  assert.equal(r2.complete, true);
  assert.equal(calls.memory, 1, 'the memory entry is not rewritten');
  assert.equal(promises.loadRecord(root).rows.length, 1, 'the promise row is not appended twice');
  // engine.347 Task 5: her own words are queued for Reflection_Intake once, under the run's own root — not the run entry
  const spool = fs.readFileSync(path.join(root, 'output', 'cron-civic', 'job-statements', 'spool_c999.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.equal(spool.length, 1, 'the commit and its resume queue her words once');
  assert.equal(spool[0].pop, 'POP-00507');
  assert.equal(spool[0].daypart, 'directive');
  assert.equal(spool[0].text, '## Avery Santana — Mayor\n**Address:** Provide the docket.\n\nwatch the parade permit');
  assert.ok(!spool[0].text.includes('C999 entry'), 'the code-composed run entry is not her words');
}));

test('a director Mara addressed gets her question and must answer in maraAnswer', () => {
  const ask = run.maraProjectAsk(NEW, 999, 'civic-project-oari');
  assert.equal(ask.confrontationId, 'CONF-999-civic-project-oari');
  assert.equal(run.maraProjectAsk(NEW, 999, 'civic-project-health-center'), null);
  // builder 2026-12-02: the director is handed her question and her reason only
  assert.match(ask.text, /\*\*Address:\*\*/); assert.match(ask.text, /\*\*Why:\*\*/);
  assert.doesNotMatch(ask.text, /\*\*(Acceptance|Promise|Silence consequence|Agent):\*\*/);
  const check = run.maraAnswerCheck(ask);
  assert.match(check({}), /maraAnswer missing/);
  assert.match(check({ maraAnswer: { confrontationId: 'CONF-1-x', kind: 'answer', text: 'y' } }), /must be exactly/);
  assert.match(check({ maraAnswer: { confrontationId: ask.confrontationId, kind: 'promise', text: 'y' } }), /kind/);
  assert.equal(check({ maraAnswer: { confrontationId: ask.confrontationId, kind: 'deferral', text: 'Not known until the C1000 briefing.' } }), null);
});

test('the run entry names what she directed and what she watches', () => {
  const blocks = md.splitDirective(NEW).blocks;
  const t = run.runEntryText(999, blocks, md.splitDirective(NEW).notDirecting, [{ office: 'civic-office-mayor', said: 'sign the parade permit tonight' }]);
  assert.match(t, /Directed Synthetic OARI — Program Director: Where does the East Oakland briefing stand\?/);
  assert.match(t, /Not directing:/);
  assert.match(t, /mayor "sign the parade permit tonight"/);
  assert.match(run.runEntryText(1000, [], null, []), /No directive this week/);
});

test('the brief carries no crisis or compulsion frame', () => {
  for (const re of [/confront/i, /\bowe/i, /crisis/i, /must fight/i, /Silence is also a position/i, /charter/i, /stall clock/i]) {
    assert.doesNotMatch(run.DIRECTIVE_BRIEF, re);
  }
  const src = fs.readFileSync(path.join(__dirname, 'cron-civic-run.js'), 'utf8');
  assert.doesNotMatch(src, /This is a decision demand, not a briefing/);
  assert.doesNotMatch(src, /An \{"type":"answer",\.\.\.\} move responding to it is expected/);
});

test('a block needs real field values, a cited Cycle and recorded promise ids; a bad Not directing section is dropped, not replaced', () => {
  const roster = new Set(['civic-office-mayor']);
  const B = (addr, why, extra) => '## A — Mayor\n\n- **Agent:** `.claude/agents/civic-office-mayor/`\n- **Address:** ' + addr + '\n- **Why:** ' + why + '\n- **Acceptance:** an answer\n' + (extra || '');
  assert.match(run.filterDirectiveBlocks(B('', 'C999 gavel'), roster, {}).rejected[0].why, /Address/);
  assert.match(run.filterDirectiveBlocks(B('ask', 'the gavel'), roster, {}).rejected[0].why, /cites no Cycle/);
  assert.match(run.filterDirectiveBlocks(B('ask', 'C999 gavel', '- **Promise:** P-0123456789abcdef\n'), roster, { knownPromiseIds: new Set() }).rejected[0].why, /no recorded promise/);
  assert.equal(run.filterDirectiveBlocks(B('ask', 'C999 gavel', '- **Promise:** P-0123456789abcdef\n'), roster, { knownPromiseIds: new Set(['P-0123456789abcdef']) }).blocks.length, 1);
  const bad = run.filterDirectiveBlocks(B('ask', 'C999 gavel') + '\n## Not directing\n- civic-office-mayor: fine\n', roster, {});
  assert.equal(bad.blocks.length, 1);
  assert.equal(bad.notDirecting, null);
  assert.match(bad.notDirectingProblem, /office id/);
});

test('a Mara-only director reply needs no decision and cannot move the tracker before its due step', () => {
  const contract = run.maraOnlyContract('oari', 999, false);
  const example = JSON.parse(contract.match(/\n(\{[\s\S]*\n\})\n/)[1]);
  example.speaker = 'Synthetic OARI';
  example.maraAnswer = { confrontationId: 'CONF-999-civic-project-oari', kind: 'deferral', text: 'Not known until the briefing.' };
  const v = run.validateVoiceJson(JSON.stringify(example));
  assert.equal(v.ok, true, v.why);
  assert.equal(run.noTrackerChangeCheck(v.json), null);
  example.statements[0].trackerUpdates = { initiative: 'INIT-002', NextActionCycle: 1001 };
  assert.match(run.noTrackerChangeCheck(example), /must be \{\}/);
  assert.match(run.maraOnlyContract('oari', 999, false), /MUST be \{\}/);
  assert.match(run.maraOnlyContract('oari', 999, true, 'INIT-002'), /due this Cycle[\s\S]*"INIT-002"/);
});

test('a Mara-only reply is only a reply, and a due step moves only the director\'s own initiative', () => {
  const contract = run.maraOnlyContract('oari', 999, true, 'INIT-002');
  const base = () => JSON.parse(contract.match(/\n(\{[\s\S]*\n\})\n/)[1]);
  const notDue = run.maraOnlyCheck('INIT-002', false);
  const due = run.maraOnlyCheck('INIT-002', true);
  assert.equal(notDue(base()), null);
  // code re-review finding 2: a decision slipped into the reply
  const decided = base(); decided.statements[0].decision = 'Advance OARI into a new phase';
  assert.match(notDue(decided), /decision must be exactly/);
  const typed = base(); typed.statements[0].type = 'decision';
  assert.match(notDue(typed), /type "reply"/);
  const tracked = base(); tracked.statements[0].trackerUpdates = { initiative: 'INIT-002', ImplementationPhase: 'dispatch-live' };
  assert.match(notDue(tracked), /must be \{\}/);
  // code re-review finding 3: a due step on OARI cannot move another initiative
  assert.equal(due(tracked), null);
  const other = base(); other.statements[0].trackerUpdates = { initiative: 'INIT-006', ImplementationPhase: 'construction-active' };
  assert.match(due(other), /must be INIT-002/);
  const otherInit = base(); otherInit.statements[0].initiative = 'INIT-006';
  assert.match(due(otherInit), /initiative must be null or INIT-002/);
});

test('her run entry says how a promise closed', () => {
  const text = run.runEntryText(999, [], null, [], [
    { status: { status: 'kept', evidence: { basis: 'office-word', quote: 'held the listening session Tuesday' } }, promise: { office: 'civic-office-council-d4', said: 'hold a listening session' } },
    { status: { status: 'kept', evidence: { basis: 'tracker', field: 'ImplementationPhase', before: 'pilot', value: 'dispatch-live' } }, promise: { office: 'civic-project-oari', said: 'go live in Fruitvale' } },
  ]);
  assert.match(text, /council-d4 "hold a listening session" as kept, on the office's word: "held the listening session Tuesday"/);
  assert.match(text, /ImplementationPhase moved from pilot to dispatch-live/);
});

test('Mara reads whole move payloads and tracker updates', () => {
  const wk = run.renderWeekday({ agentDir: 'civic-office-council-d4', date: '2026-01-05', n: 1, of: 1, week: 999, j: { holder: 'S', statement: 'x', moves: [{ type: 'propose', payload: { title: 'Fair', purpose: 'a street fair for the hood', budget: '$1M' } }] } });
  assert.match(wk, /a street fair for the hood/);
  assert.match(wk, /\$1M/);
  const sun = run.renderSunday({ file: 'oari', j: { speaker: 'S', statements: [{ decision: 'd', quote: 'q', fullStatement: 'f', trackerUpdates: { initiative: 'INIT-002', NextActionCycle: 1001 } }] } });
  assert.match(sun, /trackerUpdates: \{"initiative":"INIT-002","NextActionCycle":1001\}/);
});

test('the seed screen stops out-of-world text', () => {
  const { screen } = require('./maraMemorySeed');
  assert.deepEqual(screen('COMPLETE VOTE RECORDS — Baylight C83: PASSED 6-3.'), []);
  assert.deepEqual(screen('ferry terminal expansion'), []);
  for (const t of ['the user asked for this', 'Session journal 2026-07-09', 'the owner confirmed', 'Canon from C84', 'the engine reads cleanly']) assert.ok(screen(t).length, t);
});

test('her memory is her own page, and a desk record never poses as her own words', async () => {
  const memory = require('./maraMemory');
  assert.equal(memory.CONTAINER, 'cp-POP-00507');
  const was = process.env.SUPERMEMORY_CC_API_KEY;
  try {
    delete process.env.SUPERMEMORY_CC_API_KEY;
    assert.equal((await memory.search('x')).status, 'unavailable');
    assert.equal((await memory.recent(3)).status, 'unavailable');
    process.env.SUPERMEMORY_CC_API_KEY = 'test-key';
    assert.match((await memory.upsert('cp-POP-00507-x', 'text', { type: 'reflection' })).why, /its own type/);
    assert.match((await memory.upsert('cp-POP-00507-x', 'text', {})).why, /its own type/);
  } finally { if (was === undefined) delete process.env.SUPERMEMORY_CC_API_KEY; else process.env.SUPERMEMORY_CC_API_KEY = was; }
});

// ── pipeline.110 Task 11 — Mara is handed the council floor; the filing-deadline frame leaves her ────────────────
// (builder 2026-12-01: "Agree on Mara". Synthetic fixtures only.)
const SEATS9 = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ({ officeId: 'COUNCIL-D' + n, holder: 'Seat ' + n }));
const MOLD_ROWS = [
  { Key: 'civicMotionsOn', Value: '1' }, { Key: 'civicMoldFailFactor', Value: '-0.5' }, { Key: 'civicMotionVotesNeeded', Value: '5' },
  { Key: 'civicMotionFloorCycles', Value: '3' }, { Key: 'civicMold_clinic', Value: 'cost=15000000;run=10;sentiment=0.1;health=0.2' },
];
const ballotCell = o => JSON.stringify(Object.fromEntries(SEATS9.map(s => [s.officeId, o[s.officeId] || 'NO-CALL'])));
const MOTION = { InitiativeID: 'INIT-920', Name: 'Synthetic Clinic', Type: 'motion', Status: 'failed', Mold: 'clinic', AffectedNeighborhoods: 'Synthwood, Testvale',
  Proposer: 'Seat 5', ProposingOffice: 'COUNCIL-D5', ProposedCycle: '998', VoteCycle: '999', Outcome: 'FAILED', Stage: '',
  Ballots: ballotCell({ 'COUNCIL-D1': 'YES', 'COUNCIL-D2': 'NO', 'COUNCIL-D3': 'NO', 'COUNCIL-D4': 'ABSTAIN', 'COUNCIL-D5': 'YES', 'COUNCIL-D6': 'NO', 'COUNCIL-D7': 'NO', 'COUNCIL-D8': 'YES' }),
  NextScheduledAction: 'file the paperwork with the clerk', NextActionCycle: '1000' };
const OLDROW = { InitiativeID: 'INIT-901', Name: 'Synthetic Program', Type: 'vote', Status: 'passed', Stage: 'Standing', ImplementationPhase: 'operational',
  AffectedNeighborhoods: 'Synthwood', NextScheduledAction: 'publish the gap analysis', NextActionCycle: '990', Ballots: '', Mold: '' };
const floorIn = (extra) => Object.assign({ cycle: 1000, trackerRows: [MOTION, OLDROW], floor: { on: true, cfg: require('../lib/civicMolds').moldsFromConfigRows(MOLD_ROWS) },
  treasury: { rows: [{ Cycle: '999', Entry: 'REVENUE', Amount: '1000', Counterparty: 'x', BalanceAfter: '50000000' }] }, seats: SEATS9,
  proposals: { week: 999, list: [
    { moveId: 'm1', type: 'propose', agentDir: 'civic-office-council-d5', status: 'floor', detail: 'on the council floor as INIT-921, vote at C1001', payload: { title: 'A park', category: 'park', hoods: ['Synthwood'] } },
    { moveId: 'm2', type: 'propose', agentDir: 'civic-office-council-d2', status: 'pending', payload: { title: 'A fair', category: 'events', reach: 'district', budget: '$1M' } }] } }, extra || {});

test('her brief holds no past-due question and no tracker deadline; Acceptance is optional in the block shape', () => {
  assert.doesNotMatch(run.DIRECTIVE_BRIEF, /past-due/i);
  assert.doesNotMatch(run.DIRECTIVE_BRIEF, /next step on the tracker/i);
  assert.match(run.DIRECTIVE_BRIEF, /A program that sits in one phase for a while has not missed\s+anything\./);
  assert.match(run.DIRECTIVE_BRIEF, /\*\*Acceptance:\*\* \(optional/);
  assert.match(run.DIRECTIVE_BRIEF, /\*\*Silence consequence:\*\* \(optional/);
  for (const w of ['motion', 'ballot', 'vote']) assert.doesNotMatch(run.DIRECTIVE_BRIEF, new RegExp('\\b' + w, 'i'), 'no guidance about motions or votes in her brief');
});

test('a block with no Acceptance passes; the Why-Cycle check still refuses', () => {
  const roster = new Set(['civic-office-mayor']);
  const B = (why) => '## A — Mayor\n\n- **Agent:** `.claude/agents/civic-office-mayor/`\n- **Address:** ask\n- **Why:** ' + why + '\n';
  assert.equal(run.filterDirectiveBlocks(B('C999 gavel'), roster, {}).blocks.length, 1);
  assert.match(run.filterDirectiveBlocks(B('the gavel'), roster, {}).rejected[0].why, /cites no Cycle/);
  // the older five-field fixtures still parse
  assert.equal(md.splitDirective(OLD).blocks.length, 2);
});

test('her tracker lines hold id, name, phase, status and Stage — no next step, no clock', () => {
  const lines = run.directiveTrackerLines([OLDROW, { InitiativeID: 'INIT-902', Name: 'Plain', ImplementationPhase: 'announced', Status: 'proposed', NextActionCycle: '980' }]);
  assert.deepEqual(lines, ['- INIT-901 Synthetic Program [operational, passed, Stage Standing]', '- INIT-902 Plain [announced, proposed]']);
  for (const l of lines) assert.doesNotMatch(l, /NextScheduledAction|PAST DUE|due C|scheduled C|gap analysis|next/);
  const src = fs.readFileSync(path.join(__dirname, 'cron-civic-run.js'), 'utf8');
  const runDir = src.slice(src.indexOf('async function runDirective'), src.indexOf('// Task 2.3 — cascade stages'));
  assert.doesNotMatch(runDir, /NextScheduledAction|PAST DUE/, 'nothing in her run reads the next-step prose or prints the clock');
  assert.doesNotMatch(run.seatEvidence.toString(), /trackerClock|PAST DUE/);
});

test('the council floor: each motion prints its kind, hoods, nine ballots, VoteCycle, Outcome and the week of its run', () => {
  const v = run.councilFloorLines(floorIn());
  const t = v.lines.join('\n');
  assert.deepEqual(v.unreadable, []);
  assert.match(t, /The council floor is open\. 5 YES votes of nine pass a motion\./);
  assert.match(t, /INIT-920 "Synthetic Clinic": kind clinic \(\$15M from the treasury, runs 10 Cycles\), for Synthwood, Testvale; brought by Seat 5 \(COUNCIL-D5\) in C998; Status failed; VoteCycle C999; Outcome FAILED; Cycle 1 of its 10-Cycle run/);
  assert.match(t, /Ballots: D1 YES, D2 NO, D3 NO, D4 ABSTAIN, D5 YES, D6 NO, D7 NO, D8 YES, D9 NO-CALL/);
  assert.match(t, /INIT-901 "Synthetic Program" in Synthwood; running cost: no upkeep line on the treasury for it/);
  assert.match(t, /City treasury: \$50M on hand\./);
  // the week's proposals, the motion proposal among them, as proposals with their status
  assert.match(t, /Proposals filed in the C999 week:/);
  assert.match(t, /- civic-office-council-d5: "A park" — park, Synthwood; floor \(on the council floor as INIT-921, vote at C1001\)/);
  assert.match(t, /- civic-office-council-d2: "A fair" — events, district, \$1M; pending/);
  assert.doesNotMatch(t, /paperwork|gap analysis|clerk|2026-/, 'no next-step prose and no calendar date');
  // a standing thing's running cost is what the treasury shows paid for it
  const paid = run.councilFloorLines(floorIn({ treasury: { rows: [
    { Cycle: '998', Entry: 'EXPENSE', Amount: '-50000', Counterparty: 'INIT-901', BalanceAfter: '50100000' },
    { Cycle: '999', Entry: 'EXPENSE', Amount: '-40000', Counterparty: 'INIT-901', BalanceAfter: '50060000' },
    { Cycle: '999', Entry: 'EXPENSE', Amount: '-36923', Counterparty: 'INIT-901', BalanceAfter: '50023077' }] } })).lines.join('\n');
  assert.match(paid, /INIT-901 "Synthetic Program" in Synthwood; running cost: the city paid \$76\.9K toward it in Cycle 999 \(City_Treasury\)/);
});

test('the seat floor record: motions brought, ballots cast, no-calls, with the ids', () => {
  const second = Object.assign({}, MOTION, { InitiativeID: 'INIT-921', Name: 'Synthetic Park', Status: 'pending-vote', Outcome: '', VoteCycle: '1001', ProposingOffice: 'COUNCIL-D2',
    Ballots: JSON.stringify({ 'COUNCIL-D5': 'NO' }) });
  const t = run.councilFloorLines(floorIn({ trackerRows: [MOTION, second] })).lines.join('\n');
  assert.match(t, /- COUNCIL-D5 Seat 5: motions brought 1 \(INIT-920\); ballots cast 2 \(INIT-920 YES, INIT-921 NO\); no-calls 0/);
  assert.match(t, /- COUNCIL-D9 Seat 9: motions brought 0; ballots cast 0; no-calls 1 \(INIT-920\)/);
  assert.match(t, /- COUNCIL-D2 Seat 2: motions brought 1 \(INIT-921\); ballots cast 1 \(INIT-920 NO\); no-calls 0/);
  assert.match(t, /D9 none recorded/, 'a seat with no entry on the cell is said as none recorded, never a vote');
  assert.match(t, /The motions on the floor would cost \$15M if all pass\./);
});

test('the floor off, as live today, is said as the plain fact — never as unreadable', () => workspace((root, write) => {
  // live 2026-12-01: no motion config dump, no Ballots / Mold column, no motion row
  const liveRows = [{ InitiativeID: 'INIT-001', Name: 'Old', Type: 'vote', Status: 'passed', Stage: 'Standing' }];
  for (const cfgText of [null, '', '\n']) {
    if (cfgText !== null) write('output/beats/Civic_Motion_Config.jsonl', cfgText);
    const floor = run.readFloorConfig(root);
    assert.equal(floor.fault, undefined);
    assert.equal(floor.on, false);
    const v = run.councilFloorLines(floorIn({ trackerRows: liveRows, floor, proposals: { week: 999, list: [], none: true } }));
    // Mara trial 1: the closed-floor line read as "the council voted nothing" — with the floor off, nothing about motions is said
    assert.equal(v.lines[0], 'Standing in the city:');
    assert.equal(v.heading, 'STANDING IN THE CITY, THE TREASURY, THE WEEK\'S PROPOSALS');
    assert.doesNotMatch(v.lines.join('\n'), /floor|motion|voted/i);
    assert.deepEqual(v.unreadable, []);
    assert.doesNotMatch(v.lines.join('\n'), /unreadable|Each seat/);
  }
  // the switch off with settings on file is still the plain fact
  write('output/beats/Civic_Motion_Config.jsonl', MOLD_ROWS.map(r => JSON.stringify(r.Key === 'civicMotionsOn' ? { Key: r.Key, Value: '0' } : r)).join('\n') + '\n');
  assert.equal(run.readFloorConfig(root).on, false);
  assert.equal(run.readFloorConfig(root).fault, undefined);
  write('output/beats/Civic_Motion_Config.jsonl', MOLD_ROWS.map(r => JSON.stringify(r)).join('\n') + '\n');
  assert.equal(run.readFloorConfig(root).on, true);
}));

test('a real read fault is said as unreadable with its cause, never shown as empty', () => workspace((root, write) => {
  // a torn Ballots cell
  const torn = Object.assign({}, MOTION, { Ballots: '{"COUNCIL-D1":"YES"' });
  const v = run.councilFloorLines(floorIn({ trackerRows: [torn] }));
  const t = v.lines.join('\n');
  assert.match(t, /Ballots: unreadable \(the Ballots cell is not JSON\)/);
  assert.match(t, /- COUNCIL-D1 Seat 1: motions brought 0; ballots cast 0; no-calls 0; ballots unreadable on INIT-920/);
  assert.ok(v.unreadable.some(u => /INIT-920 ballots/.test(u)));
  assert.match(run.councilFloorLines(floorIn({ trackerRows: [Object.assign({}, MOTION, { Ballots: '["YES"]' })] })).lines.join('\n'), /not an office -> vote object/);
  // a torn settings line, a mold that will not parse with the switch on, a torn treasury: each said with its cause
  write('output/beats/Civic_Motion_Config.jsonl', JSON.stringify(MOLD_ROWS[0]) + '\n{"Key":"civicMold_\n');
  const f1 = run.readFloorConfig(root);
  assert.match(f1.fault, /could not be parsed/);
  const f1v = run.councilFloorLines(floorIn({ trackerRows: [OLDROW], floor: f1 }));
  assert.match(f1v.lines[0], /^The council floor's settings are unreadable: 1 line\(s\)/);
  assert.doesNotMatch(f1v.lines.join('\n'), /is not open/, 'an unreadable setting is never said as a closed floor');
  // agy 2026-12-01 mara-floor #2: the floor on, no motion yet, the Ballots / Mold columns not yet on the sheet — open, not closed
  const openNoCols = run.councilFloorLines(floorIn({ trackerRows: [{ InitiativeID: 'INIT-001', Name: 'Old', Type: 'vote', Status: 'passed' }] }));
  assert.match(openNoCols.lines[0], /^The council floor is open; no motion has been brought yet\. \d+ YES votes of nine pass a motion\.$/);
  write('output/beats/Civic_Motion_Config.jsonl', MOLD_ROWS.map(r => JSON.stringify(r.Key === 'civicMold_clinic' ? { Key: r.Key, Value: 'cost=abc' } : r)).join('\n') + '\n');
  assert.match(run.readFloorConfig(root).fault, /unparseable/);
  const tv = run.councilFloorLines(floorIn({ treasury: { rows: null, fault: 'City_Treasury.jsonl could not be read (line 3)' } }));
  assert.match(tv.lines.join('\n'), /City treasury: unreadable \(City_Treasury\.jsonl could not be read \(line 3\)\)\./);
  assert.match(tv.lines.join('\n'), /running cost: unreadable/);
  // a torn line on the week's move record is said, the good lines still listed
  write('output/cron-civic/moves/moves_c999.jsonl', JSON.stringify({ moveId: 'm1', type: 'propose', agentDir: 'civic-office-council-d5', status: 'pending', payload: { title: 'Kept', category: 'park' } }) + '\n{"moveId":"m2",\n');
  const wp = run.weekProposalsRead(root, 999);
  assert.equal(wp.list.length, 1);
  assert.match(wp.fault, /1 line\(s\) of the week's move record could not be parsed/);
  assert.equal(run.weekProposalsRead(root, 998).none, true, 'no record for a week is none on file, not a fault');
}));

test('promises: resolved is terminal; ballot and motion evidence check only the fact', () => workspace((root, write) => {
  promiseWorld(write);
  assert.ok(promises.TERMINAL_STATUS_RE.test('resolved'));
  const officeIds = new Map([['civic-office-council-d4', 'COUNCIL-D4'], ['civic-office-mayor', 'MAYOR-01']]);
  const c = pctx(root, { officeIds });
  // a Sunday promise on INIT-SYN, and a weekday promise with no initiative (both at C999)
  const p = promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, said: 'send the referral to committee by next week' }, c).row;
  const w = promises.validatePromise({ source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, said: 'hold a "listening session" in Dimond' }, c).row;
  assert.equal(p.trackerAtPromise.NextScheduledAction, undefined, 'the next-step prose is not read into a new promise');
  promises.appendRows(root, [p, w]);
  const rec = promises.loadRecord(root);
  // resolved is a final Status: dropped closes on it
  const resolvedRows = pctx(root, { officeIds, trackerRows: [Object.assign({}, ROWS[0], { Status: 'resolved' }), ROWS[1]] });
  assert.equal(promises.validateStatus({ promiseId: p.promiseId, status: 'dropped', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'Status', value: 'resolved' } }, resolvedRows, rec).ok, true);
  // changed no longer reads the next-step prose
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'changed', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'NextScheduledAction', value: 'x' } }, c, rec).why, /changed is recorded on the office's own word/);
  // a ballot on a motion that failed: the ballot cast is the fact, valid on a terminal Status, the status hers
  const failedMotion = { InitiativeID: 'INIT-930', Name: 'M', Type: 'motion', Status: 'failed', ProposingOffice: 'COUNCIL-D2', ProposedCycle: '999', Ballots: JSON.stringify({ 'COUNCIL-D4': 'YES', 'COUNCIL-D2': 'NO' }) };
  const withMotion = pctx(root, { officeIds, trackerRows: ROWS.concat([failedMotion]) });
  for (const status of ['kept', 'dropped', 'changed']) {
    const v = promises.validateStatus({ promiseId: w.promiseId, status, evidence: { type: 'ballot', initiativeId: 'INIT-930', value: 'yes' } }, withMotion, rec);
    assert.equal(v.ok, true, status);
    assert.deepEqual(v.row.evidence, { type: 'ballot', initiativeId: 'INIT-930', office: 'COUNCIL-D4', value: 'YES', basis: 'tracker' });
  }
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-930', value: 'NO' } }, withMotion, rec).why, /ballot on INIT-930 is YES, not NO/);
  // a promise with no initiative: the motion must be proposed at or after the promise's Cycle
  const early = pctx(root, { officeIds, trackerRows: [Object.assign({}, failedMotion, { ProposedCycle: '998' })] });
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-930', value: 'YES' } }, early, rec).why, /proposed in C998, before the promise \(C999\)/);
  // a promise tied to an initiative: the ballot is on that initiative's row only
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-930', value: 'YES' } }, withMotion, rec).why, /another initiative/);
  // unparseable ballots are said as unreadable
  const tornB = pctx(root, { officeIds, trackerRows: [Object.assign({}, failedMotion, { Ballots: '{"COUNCIL-D4":' })] });
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-930', value: 'YES' } }, tornB, rec).why, /Ballots are unreadable: the Ballots cell is not JSON/);
  // a motion brought: ProposingOffice is the promising office, ProposedCycle at or after the promise — no initiativeId needed
  const brought = Object.assign({}, failedMotion, { InitiativeID: 'INIT-931', ProposingOffice: 'COUNCIL-D4', ProposedCycle: '999' });
  const ctxB = pctx(root, { officeIds, trackerRows: [failedMotion, brought] });
  const mv = promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'motion', initiativeId: 'INIT-931' } }, ctxB, rec);
  assert.equal(mv.ok, true);
  assert.deepEqual(mv.row.evidence, { type: 'motion', initiativeId: 'INIT-931', proposingOffice: 'COUNCIL-D4', proposedCycle: 999, basis: 'tracker' });
  // the wrong office is refused
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'motion', initiativeId: 'INIT-930' } }, ctxB, rec).why, /brought by another office/);
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'motion', initiativeId: 'INIT-931' } }, pctx(root, { trackerRows: [brought] }), rec).why, /no office id on the map/);
  // the Cycle boundary, pinned: a weekday promise is recorded at the directive Cycle (C999); a motion filed in that
  // same weekday week carries the week's number (C998) and is not admitted as brought after it
  const sameWeek = pctx(root, { officeIds, trackerRows: [Object.assign({}, brought, { ProposedCycle: '998' })] });
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'motion', initiativeId: 'INIT-931' } }, sameWeek, rec).why, /brought in C998, before the promise \(C999\)/);
  // agy 2026-12-01 mara-floor #3: an old-path row is not a motion; a ballot cast before a promise on that row is not its ballot
  const voteRow = Object.assign({}, brought, { InitiativeID: 'INIT-932', Type: 'vote' });
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'motion', initiativeId: 'INIT-932' } }, pctx(root, { officeIds, trackerRows: [voteRow] }), rec).why, /INIT-932 is not a motion/);
  const synBallot = (vc) => pctx(root, { officeIds, trackerRows: [Object.assign({}, ROWS[0], { Type: 'motion', VoteCycle: vc, Ballots: JSON.stringify({ [officeIds.get(p.office)]: 'YES' }) }), ROWS[1]] });
  const onOwn = (vc) => promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-SYN', value: 'YES' } }, synBallot(vc), rec);
  assert.match(onOwn(String(p.cycle - 1)).why, /that vote was in C\d+, before the promise/);
  assert.match(onOwn('').why, /VoteCycle is unreadable/);
  assert.equal(onOwn(String(p.cycle)).ok, true);
  // nothing closes on its own: validation writes nothing
  assert.equal(promises.loadRecord(root).rows.length, 2);
}));

test('her run entry says how a motion promise closed', () => {
  const text = run.runEntryText(999, [], null, [], [
    { status: { status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-930', office: 'COUNCIL-D4', value: 'YES', basis: 'tracker' } }, promise: { office: 'civic-office-council-d4', said: 'vote yes on the clinic' } },
    { status: { status: 'kept', evidence: { type: 'motion', initiativeId: 'INIT-931', proposingOffice: 'COUNCIL-D4', proposedCycle: 999, basis: 'tracker' } }, promise: { office: 'civic-office-council-d4', said: 'bring a park motion' } },
  ]);
  assert.match(text, /"vote yes on the clinic" as kept, its ballot on INIT-930 is YES\./);
  assert.match(text, /"bring a park motion" as kept, it brought INIT-931 in C999\./);
  assert.doesNotMatch(text, /undefined/);
});

test('a trial writes under output/engine-sheet/mara-trial and touches nothing live', () => workspace((root, write) => {
  // flags: a trial is the directive stage, dry-committed, or it does not start
  assert.equal(run.directiveRunFlags(['--stage=directive', '--dry-commit', '--trial'], 'directive').problem, null);
  assert.match(run.directiveRunFlags(['--stage=directive', '--trial'], 'directive').problem, /^input error: --trial runs only together with --dry-commit/);
  assert.match(run.directiveRunFlags(['--stage=chain', '--dry-commit', '--trial'], 'chain').problem, /^input error: --trial runs only with --stage=directive/);
  assert.equal(run.directiveRunFlags(['--stage=directive', '--dry-commit'], 'directive').trial, false);
  // the live files the seats and the tick read this week, seeded
  const live = {
    'output/mara-directives/mara_directive_c999_AUTO.txt': 'LIVE DIRECTIVE',
    'output/mara-directives/staged_c999.json': '{"live":true}',
    'output/mara-directives/promises.jsonl': '{"kind":"promise"}\n',
    'output/cron-civic/directive_c999.json': '{"live":true}',
  };
  for (const [rel, text] of Object.entries(live)) write(rel, text);
  const listing = dir => {
    const out = [];
    const walk = d => { if (!fs.existsSync(d)) return; for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else out.push(path.relative(root, p) + '|' + st.size + '|' + st.mtimeMs); } };
    walk(path.join(root, dir));
    return out.sort();
  };
  const before = { md: listing('output/mara-directives'), civic: listing('output/cron-civic') };
  const paths = run.directivePaths(root, 999, true);
  for (const k of ['outPath', 'stagedPath', 'manifestPath', 'rawPath', 'attemptsPath']) {
    assert.ok(paths[k].startsWith(path.join(root, 'output', 'engine-sheet', 'mara-trial') + path.sep), k + ' is under the trial directory');
  }
  run.writeDirectiveOutputs(paths, 'TRIAL DIRECTIVE', { promises: [] }, { stage: 'directive', trial: true });
  assert.deepEqual(listing('output/mara-directives'), before.md, 'nothing under output/mara-directives/ written or changed');
  assert.deepEqual(listing('output/cron-civic'), before.civic, 'nothing under output/cron-civic/ written or changed');
  for (const [rel, text] of Object.entries(live)) assert.equal(fs.readFileSync(path.join(root, rel), 'utf8'), text);
  assert.equal(fs.readFileSync(path.join(root, 'output/engine-sheet/mara-trial/mara_directive_c999_AUTO.txt'), 'utf8'), 'TRIAL DIRECTIVE');
  assert.ok(fs.existsSync(path.join(root, 'output/engine-sheet/mara-trial/staged_c999.json')));
  assert.ok(fs.existsSync(path.join(root, 'output/engine-sheet/mara-trial/directive_c999.json')));
  // a live run's paths are where they were
  const lp = run.directivePaths(root, 999, false);
  assert.equal(lp.outPath, path.join(root, 'output/mara-directives/mara_directive_c999_AUTO.txt'));
  assert.equal(lp.manifestPath, path.join(root, 'output/cron-civic/directive_c999.json'));
  // every write left in runDirective goes through the run's paths (no direct CIVIC / mara-directives write)
  const src = fs.readFileSync(path.join(__dirname, 'cron-civic-run.js'), 'utf8');
  const runDir = src.slice(src.indexOf('async function runDirective'), src.indexOf('// Task 2.3 — cascade stages'));
  const writes = runDir.split('\n').filter(l => /writeFileSync|appendFileSync|mkdirSync/.test(l));
  assert.ok(writes.length >= 3);
  for (const l of writes) assert.match(l, /paths\.|manifestPath/, 'a write goes through the run\'s paths: ' + l.trim());
}));

test('renderSunday: a statement\'s tracker update reaches her without the chain\'s next-step prose and running notes', () => {
  const out = run.renderSunday({ file: 'council_d5_c999.json', j: { speaker: 'Seat 5', statements: [
    { initiative: 'INIT-SYN', decision: 'advance', trackerUpdates: { ImplementationPhase: 'pilot', NextScheduledAction: 'Confirm the publishing office', MilestoneNotes: 'C999: filing drafted', NextActionCycle: 1000 } },
    { decision: 'hold', trackerUpdates: { NextScheduledAction: 'obtain a Clerk-verified filing reference' } }] } });
  assert.match(out, /trackerUpdates: \{"ImplementationPhase":"pilot","NextActionCycle":1000\}/);
  assert.doesNotMatch(out, /NextScheduledAction|publishing office|MilestoneNotes|filing/);
  assert.equal((out.match(/trackerUpdates:/g) || []).length, 1);
});

// ── pipeline.110 Task 11 — no calendar date is handed to her or asked of her ──────────────────────────────────────
const DATE_RE = /\d{4}-\d{2}-\d{2}/;
const SLASH_DATE_RE = /\d{1,2}\/\d{1,2}\/\d{4}/;
const MOVE_PTR = 'prior/MV-998-civic-office-council-d4-2025-12-29';
function weekWorld(write) {
  write('output/cron-civic/datawake/civic-office-council-d4_2025-12-29.json', JSON.stringify({ agentDir: 'civic-office-council-d4', cycle: 999, holder: 'Synthetic Four', statement: 'I will walk the Dimond corridor with the merchants before the week is out.', moves: [] }));
  write('output/cron-civic/datawake/civic-office-council-d4_2026-01-08.json', JSON.stringify({ agentDir: 'civic-office-council-d4', cycle: 1000, holder: 'Synthetic Four', statement: 'The second word of the week from District 4.', moves: [] }));
  write('output/cron-civic/datawake/civic-office-council-d4_2026-01-05.json', JSON.stringify({ agentDir: 'civic-office-council-d4', cycle: 1000, holder: 'Synthetic Four', statement: 'I will hold office hours in Dimond on the first day.', moves: [
    { type: 'work', payload: { task: 'canvass the Dimond blocks', requiresEvidence: [MOVE_PTR] } },
    { type: 'propose', payload: { title: 'Fair', purpose: 'a street fair for the hood', budget: '$1M' } }] }));
  write('output/cron-civic/datawake/civic-office-mayor_2026-01-06.json', '{"agentDir":"civic-office-mayor","cycle":');
  write('output/civic-voice/council_d4_c1000.json', JSON.stringify({ office: 'council_d4', speaker: 'Synthetic Four', statements: [{ initiative: null, decision: 'hold', quote: 'We hold the line this week.', fullStatement: 'f', trackerUpdates: {} }] }));
}
const ROSTER2 = [{ agentDir: 'civic-office-council-d4', holder: 'Synthetic Four', title: 'Council D4' }, { agentDir: 'civic-office-mayor', holder: 'Synthetic Mayor', title: 'Mayor' }];
const rosterSet = () => new Set(ROSTER2.map(s => s.agentDir));
const userTextFor = (root, openPromises, extraAnswers) => {
  const material = run.directiveMaterial(1000, { root, roster: rosterSet() });
  if (extraAnswers) material.answers.push(...extraAnswers);
  return { material, text: run.directiveUserText({ cycle: 1000, roster: ROSTER2, openPromises, root, material, evidenceFor: () => [],
    trackerLines: ['- INIT-SYN Synthetic Referral Program [announced, proposed]'], floorView: { heading: 'THE COUNCIL FLOOR', lines: [] }, highs: [], summaryMd: 'summary' }) };
};

test('no calendar date reaches her: weekday headings by week and number, an unreadable slot kept, the schema asks no date', () => workspace((root, write) => {
  weekWorld(write);
  const dated = { kind: 'promise', eventId: 'P-aaaaaaaaaaaaaaaa', promiseId: 'P-aaaaaaaaaaaaaaaa', office: 'civic-office-council-d4', cycle: 999,
    said: 'walk the Dimond corridor with the merchants', source: 'civic-office-council-d4_2025-12-29 statement', initiativeId: null, trackerAtPromise: null, note: null };
  write('output/mara-directives/promises.jsonl', JSON.stringify(dated) + '\n');
  const { text } = userTextFor(root, promises.loadRecord(root).open);
  assert.doesNotMatch(text, DATE_RE);
  assert.doesNotMatch(text, SLASH_DATE_RE);
  assert.match(text, /### civic-office-council-d4 — weekday statement 1 of 2, C1000 week \(Synthetic Four\)\nstatement: I will hold office hours/);
  assert.match(text, /### civic-office-council-d4 — weekday statement 2 of 2, C1000 week \(Synthetic Four\)\nstatement: The second word/);
  assert.match(text, /### civic-office-mayor — weekday statement 1 of 1, C1000 week \(Synthetic Mayor\)\nunreadable \(the file is damaged\)/);
  assert.match(text, /- work \{"task":"canvass the Dimond blocks"\}/, 'a payload is shown whole except requiresEvidence');
  assert.match(text, /- propose \{"title":"Fair","purpose":"a street fair for the hood","budget":"\$1M"\}/);
  assert.doesNotMatch(text, /requiresEvidence|MV-998/);
  assert.match(text, /P-aaaaaaaaaaaaaaaa — civic-office-council-d4 \(C999, civic-office-council-d4 weekday statement 1 of 1, C999 week\): "walk the Dimond corridor/);
  assert.doesNotMatch(text, /walk the Dimond corridor with the merchants before/, 'the C998 record is not in the C999 week');
  const schema = JSON.stringify(run.maraToolset());
  assert.doesNotMatch(schema, /YYYY|"date"/);
  assert.doesNotMatch(schema, DATE_RE);
  assert.match(schema, /week:<the week's Cycle> and n:<its number>/);
  // the office's own words are shown as written, a date in them included
  const said = 'As set out in MV-114-civic-office-mayor-2026-11-02, the hearing stands.';
  assert.match(run.renderWeekday({ agentDir: 'civic-office-mayor', n: 1, of: 1, week: 1000, j: { holder: 'M', statement: 's', moves: [{ type: 'answer', payload: { confrontationId: 'CONF-999-civic-office-mayor', text: said } }] } }), /MV-114-civic-office-mayor-2026-11-02, the hearing stands/);
  assert.ok(userTextFor(root, [], [{ confrontationId: 'CONF-999-civic-office-mayor', via: 'weekday', text: said }]).text.includes(said));
}));

test('an unreadable weekday folder is said with its cause, never as none on file; no folder is none on file', () => workspace((root, write) => {
  assert.match(userTextFor(root, []).text, /WEEKDAY STATEMENTS \(C1000 week\) ===\n\(none on file\)/);
  write('output/cron-civic/datawake', 'not a folder');
  const { text, material } = userTextFor(root, []);
  assert.equal(material.weekdayFault, 'the folder could not be opened');
  assert.match(text, /WEEKDAY STATEMENTS \(C1000 week\) ===\n\(the weekday records could not be read: the folder could not be opened\)/);
  assert.doesNotMatch(text, /WEEKDAY STATEMENTS \(C1000 week\) ===\n\(none on file\)/);
}));

test('an existing dated promise row still loads, re-resolves to the same id and label, closes, and shows by week', () => aworkspace(async (root, write) => {
  promiseWorld(write);
  const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
  const said = 'hold a "listening session" in Dimond';
  const label = 'civic-office-council-d4_2026-01-05 statement';
  const pid = 'P-' + sha('civic-office-council-d4|weekday|2026-01-05|civic-office-council-d4|statement|' + said);
  const live = { kind: 'promise', eventId: pid, promiseId: pid, office: 'civic-office-council-d4', cycle: 999, said, source: label, initiativeId: null, trackerAtPromise: null, note: null };
  const before = JSON.stringify(live) + '\n';
  write('output/mara-directives/promises.jsonl', before);
  const rec = promises.loadRecord(root);
  assert.deepEqual(rec.open.map(p => p.promiseId), [pid]);
  const c = pctx(root);
  const again = promises.validatePromise({ source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, said }, c);
  assert.equal(again.ok, true);
  assert.equal(again.row.promiseId, pid);
  assert.equal(again.row.source, label);
  const staged = { promises: [], statuses: [], rejectedPromises: [], memoryReads: [], notes: [], trace: [] };
  const out = await run.maraToolExecutor({ cycle: 999, record: rec, promiseCtx: c }, staged)('promise_record', { action: 'promise', source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, said });
  assert.equal(out, 'recorded ' + pid);
  assert.deepEqual(staged.promises, [], 'a promise already on the record is not staged again');
  write('output/mara-directives/mara_directive_c999_AUTO.txt', '# h\n---\n## Synthetic Four — Council D4\n\n- **Agent:** `.claude/agents/civic-office-council-d4/`\n- **Address:** Did it happen?\n- **Why:** C998\n- **Acceptance:** yes or no\n- **Promise:** ' + pid + '\n');
  const reply = 'We held the listening session in Dimond with forty neighbors.';
  const cl = pctx(root, { cycle: 1000, answers: [{ agentDir: 'civic-office-council-d4', confrontationId: 'CONF-999-civic-office-council-d4', text: reply }] });
  const st = promises.validateStatus({ promiseId: pid, status: 'kept', evidence: { type: 'answer', confrontationId: 'CONF-999-civic-office-council-d4', quote: 'held the listening session in Dimond' } }, cl, rec);
  assert.equal(st.ok, true);
  assert.equal(st.row.eventId, 'S-' + sha([pid, 1000, 'kept', JSON.stringify(st.row.evidence)].join('|')));
  assert.deepEqual(promises.appendRows(root, [st.row]).written, [st.row.eventId]);
  const after = fs.readFileSync(path.join(root, 'output/mara-directives/promises.jsonl'), 'utf8');
  assert.ok(after.startsWith(before), 'the earlier bytes are unchanged');
  assert.equal(after.split('\n').filter(Boolean).length, 2);
  assert.equal(promises.shownSource(live, root, new Map()), 'civic-office-council-d4 weekday statement 1 of 1, C999 week');
}));

test('weekdayIndex: date order, a record goes to its own Cycle, unreadable records placed by date, a folder fault said', () => workspace((root, write) => {
  const rec = (dir, cycle, st) => JSON.stringify({ agentDir: dir, cycle, statement: st });
  const d = 'output/cron-civic/datawake/';
  write(d + 'civic-office-mayor_2026-01-07.json', rec('civic-office-mayor', 999, 'm2'));
  write(d + 'civic-office-council-d4_2026-01-07.json', rec('civic-office-council-d4', 999, 'd4-b'));
  write(d + 'civic-office-council-d4_2026-01-05.json', rec('civic-office-council-d4', 999, 'd4-a'));
  write(d + 'civic-office-mayor_2026-01-05.json', rec('civic-office-mayor', 999, 'm1'));
  write(d + 'civic-office-council-d4_2026-01-06.json', rec('civic-office-council-d4', 1001, 'stray'));   // disagrees with its neighbours
  write(d + 'civic-office-council-d4_2025-12-29.json', rec('civic-office-council-d4', 998, 'old'));
  write(d + 'civic-office-council-d4_2025-12-28.json', '{torn');                                          // before the C998 record
  write(d + 'civic-office-council-d6_2026-01-05.json', '{torn');                                           // inside the C999 span
  write(d + 'civic-office-mayor_2026-01-08.json', '{torn');                                                // after the C1001 record: not C999
  write(d + 'civic-office-council-d2_2026-01-05.json', JSON.stringify({ agentDir: 'civic-office-council-d2', statement: 'no cycle' }));
  write(d + 'notes.txt', 'ignored');
  const idx = promises.weekdayIndex(root, 999);
  assert.equal(idx.fault, null);
  const shape = dir => (idx.byOffice.get(dir) || []).map(e => [e.date, e.n, e.of, e.j ? e.j.statement : 'unreadable: ' + e.why]);
  assert.deepEqual(shape('civic-office-council-d4'), [['2026-01-05', 1, 2, 'd4-a'], ['2026-01-07', 2, 2, 'd4-b']]);
  assert.deepEqual(shape('civic-office-mayor'), [['2026-01-05', 1, 2, 'm1'], ['2026-01-07', 2, 2, 'm2']]);
  assert.deepEqual(shape('civic-office-council-d6'), [['2026-01-05', 1, 1, 'unreadable: the file is damaged']]);
  // the listing order does not matter: reversed and shuffled listings give the same index
  const realReaddir = fs.readdirSync;
  for (const order of [l => l.slice().reverse(), l => l.slice(3).concat(l.slice(0, 3)).reverse()]) {
    fs.readdirSync = function (...a) { const l = realReaddir.apply(fs, a); return Array.isArray(l) ? order(l) : l; };
    try { assert.deepEqual(promises.weekdayIndex(root, 999), idx); } finally { fs.readdirSync = realReaddir; }
  }
  assert.deepEqual((promises.weekdayIndex(root, 1001).byOffice.get('civic-office-mayor') || []).map(e => [e.date, e.why]), [['2026-01-08', 'the file is damaged']], 'placed in the week whose span holds its date');
  assert.deepEqual(shape('civic-office-council-d2'), [['2026-01-05', 1, 1, 'unreadable: the record carries no Cycle']]);
  assert.deepEqual(promises.weekdayIndex(root, 1001).byOffice.get('civic-office-council-d4').map(e => e.j.statement), ['stray']);
  const w998 = promises.weekdayIndex(root, 998).byOffice.get('civic-office-council-d4');
  assert.deepEqual(w998.map(e => [e.date, e.j ? e.j.statement : e.why]), [['2025-12-28', 'the file is damaged'], ['2025-12-29', 'old']]);
  assert.deepEqual(promises.weekdayIndex(path.join(root, 'nowhere'), 999), { week: 999, byOffice: new Map(), fault: null });
  write('elsewhere/output/cron-civic/datawake', 'a file where the folder should be');
  assert.equal(promises.weekdayIndex(path.join(root, 'elsewhere'), 999).fault, 'the folder could not be opened');
}));

test('resolveSource weekday: week and number find the file; key and label keep their bytes; every refusal is free of dates', () => workspace((root, write) => {
  weekWorld(write);
  const c = pctx(root, { cycle: 1000 });
  const src = (o) => promises.resolveSource(Object.assign({ kind: 'weekday', office: 'civic-office-council-d4' }, o), c);
  const two = src({ week: 1000, n: 2 });
  assert.equal(two.text, 'The second word of the week from District 4.');
  assert.equal(two.key, 'weekday|2026-01-08|civic-office-council-d4|statement');
  assert.equal(two.label, 'civic-office-council-d4_2026-01-08 statement');
  assert.equal(src({ week: '1000', n: '1', field: 'statement' }).key, 'weekday|2026-01-05|civic-office-council-d4|statement');
  const withIdx = promises.resolveSource({ kind: 'weekday', office: 'civic-office-council-d4', week: 1000, n: 1 }, Object.assign({}, c, { weekdayIndex: promises.weekdayIndex(root, 1000) }));
  assert.equal(withIdx.label, 'civic-office-council-d4_2026-01-05 statement');
  const whys = [
    [src({ date: '2026-01-05' }).error, /needs week \(the Cycle number of the week\) and n/],
    [src({ week: 1000 }).error, /needs week/],
    [src({ week: 1000, n: 0 }).error, /needs week/],
    [src({ week: 1000, n: 3 }).error, /^no weekday statement 3 of the C1000 week on file for civic-office-council-d4 \(2 on file\)$/],
    [promises.resolveSource({ kind: 'weekday', office: 'civic-office-mayor', week: 1000, n: 1 }, c).error, /^weekday statement 1 of the C1000 week for civic-office-mayor is unreadable: the file is damaged$/],
    [src({ week: 999, n: 1 }).error, /must be from the C1000 week/],
    [src({ week: 1000, n: 1, field: 'quote' }).error, /weekday field must be statement/],
  ];
  for (const [why, re] of whys) { assert.match(why, re); assert.doesNotMatch(why, DATE_RE); }
  write('elsewhere/output/cron-civic/datawake', 'x');
  const e = promises.resolveSource({ kind: 'weekday', office: 'civic-office-council-d4', week: 1000, n: 1 }, Object.assign({}, c, { root: path.join(root, 'elsewhere') })).error;
  assert.equal(e, 'the weekday records could not be read: the folder could not be opened');
}));

test('shownSource: a Sunday label as written; a weekday label by week and number, or unreadable with its cause', () => workspace((root, write) => {
  weekWorld(write);
  const show = source => promises.shownSource({ source }, root, new Map());
  assert.equal(show('council_d4_c999 statements[0].quote'), 'council_d4_c999 statements[0].quote');
  assert.equal(show('civic-office-council-d4_2026-01-08 statement'), 'civic-office-council-d4 weekday statement 2 of 2, C1000 week');
  assert.equal(show('civic-office-council-d4_2026-02-02 statement'), 'civic-office-council-d4 weekday statement (its record is unreadable: the file is missing)');
  assert.equal(show('civic-office-mayor_2026-01-06 statement'), 'civic-office-mayor weekday statement (its record is unreadable: the file is damaged)');
  write('output/cron-civic/datawake/civic-office-council-d4_2026-01-09.json', JSON.stringify({ agentDir: 'civic-office-council-d4', statement: 's' }));
  assert.equal(show('civic-office-council-d4_2026-01-09 statement'), 'civic-office-council-d4 weekday statement (its record carries no Cycle)');
}));

test('sheet_read through her executor leaves the tracker\'s LastUpdated off; every other reader still gets it', async () => {
  const sheetsPath = require.resolve('../lib/sheets');
  const real = require.cache[sheetsPath];
  const rows = [['InitiativeID', 'Name', 'Status', 'LastUpdated', 'ImplementationPhase'],
    ['INIT-SYN', 'Synthetic Referral Program', 'proposed', '11/29/2026', 'announced'],
    ['INIT-OTH', 'Other Program', 'active', '2026-11-29T10:00:00.000Z', 'pilot']];
  require.cache[sheetsPath] = { id: sheetsPath, filename: sheetsPath, loaded: true, exports: { getRawSheetData: async (tab) => {
    if (tab !== 'Initiative_Tracker') throw new Error('unexpected tab ' + tab);
    return rows.map(r => r.slice());
  } } };
  try {
    const staged = { promises: [], statuses: [], rejectedPromises: [], memoryReads: [], notes: [], trace: [] };
    const out = await run.maraToolExecutor({ cycle: 999, record: { promises: new Map(), openIds: new Set() }, promiseCtx: {} }, staged)('sheet_read', { tab: 'Initiative_Tracker' });
    assert.doesNotMatch(out, /LastUpdated/);
    assert.doesNotMatch(out, SLASH_DATE_RE);
    assert.doesNotMatch(out, DATE_RE);
    assert.match(out, /InitiativeID \| Name \| Status \| ImplementationPhase/);
    assert.match(out, /INIT-SYN \| Synthetic Referral Program \| proposed \| announced/);
    assert.match(out, /INIT-OTH \| Other Program \| active \| pilot/);
    const plain = await require('./cron-desk-writer').toolSheetRead({ tab: 'Initiative_Tracker' });
    assert.match(plain, /InitiativeID \| Name \| Status \| LastUpdated \| ImplementationPhase/);
    assert.match(plain, /11\/29\/2026/);
    assert.match(plain, /2026-11-29T10:00:00\.000Z/);
  } finally { if (real) require.cache[sheetsPath] = real; else delete require.cache[sheetsPath]; }
});

test('renderSunday: the chain prose is left out of a nested tracker update too', () => {
  const out = run.renderSunday({ file: 'mayor_gavel_c999.json', j: { speaker: 'Mayor', statements: [
    { decision: 'advance', trackerUpdates: { 'INIT-SYN': { ImplementationPhase: 'pilot', NextScheduledAction: 'Confirm the publishing office', MilestoneNotes: 'C999: filing drafted' }, 'INIT-TWO': { NextScheduledAction: 'file it' } } }] } });
  assert.match(out, /trackerUpdates: \{"INIT-SYN":\{"ImplementationPhase":"pilot"\}\}/);
  assert.doesNotMatch(out, /NextScheduledAction|publishing office|MilestoneNotes|filing|INIT-TWO/);
});
// ── pipeline.110 Task 11 — Mara trial 1 trace plan (builder 2026-12-02 "Recommendations look good") ──────────────────
// A: the trace keeps what she looked up; B: reads never starve her writes; C: a trial cannot read its own week;
// D: an open promise's line shows where its program stands; E: her tracker read says what two columns are;
// F: she is shown each old program's vote result; G: a promise tied to no program closes on the office's later word;
// H: "changed" by a rescheduled date leaves her evidence. Synthetic fixtures only; no model call.
const mockSheets = (tabs, fn) => {
  const sheetsPath = require.resolve('../lib/sheets');
  const real = require.cache[sheetsPath];
  require.cache[sheetsPath] = { id: sheetsPath, filename: sheetsPath, loaded: true, exports: { getRawSheetData: async (tab) => {
    if (tabs[tab] instanceof Error) throw tabs[tab];
    if (!tabs[tab]) throw new Error('unexpected tab ' + tab);
    return tabs[tab].map(r => r.slice());
  } } };
  return Promise.resolve().then(fn).finally(() => { if (real) require.cache[sheetsPath] = real; else delete require.cache[sheetsPath]; });
};
const TRACKER_TAB = [['InitiativeID', 'Name', 'Status', 'NextScheduledAction', 'MilestoneNotes', 'ImplementationPhase'],
  ['INIT-SYN', 'Synthetic Referral Program', 'proposed', 'file it with the clerk', 'C998: drafted', 'announced']];
const freshStage = () => ({ promises: [], statuses: [], rejectedPromises: [], memoryReads: [], notes: [], trace: [] });

test('A: directiveTrace keeps each call\'s input, marks calls past the budget cut and allowance answers spent, and keeps resultHead only in a trial', () => {
  const long = 'x'.repeat(900);
  const trace = [
    { tool: 'sheet_read', input: { tab: 'Initiative_Tracker', match: 'INIT-005' }, resultChars: 900, resultHead: long.slice(0, 600) },
    { tool: 'memory_recall', input: {}, resultChars: 40, resultHead: 'the 8 reads of this directive are spent.' },
    { tool: 'promise_record', input: { action: 'promise', said: 'file it' }, resultChars: 51, resultHead: 'tool budget exhausted — compose from what you have.' },
    { tool: 'promise_record', input: { action: 'status', promiseId: 'P-1' }, resultChars: 51 }];
  const live = run.directiveTrace(trace, 2, false, [1]);
  assert.deepEqual(live, [
    { tool: 'sheet_read', input: { tab: 'Initiative_Tracker', match: 'INIT-005' }, resultChars: 900 },
    { tool: 'memory_recall', input: {}, resultChars: 40, spent: true },
    { tool: 'promise_record', input: { action: 'promise', said: 'file it' }, resultChars: 51, cut: true },
    { tool: 'promise_record', input: { action: 'status', promiseId: 'P-1' }, resultChars: 51, cut: true }]);
  for (const t of live) assert.ok(!('resultHead' in t), 'no result text on a live trace');
  assert.equal(live.filter(t => t.cut).length, 2, 'the manifest counts cut calls from these marks (toolCallsCut)');
  const trial = run.directiveTrace(trace, 2, true, []);
  assert.equal(trial[0].resultHead.length, 600);
  assert.equal(trial[2].resultHead, 'tool budget exhausted — compose from what you have.');
  assert.equal(trial[3].resultHead, null);
  // runDirective maps the loop's trace through it, with the loop's own budget and the trial flag
  const src = fs.readFileSync(path.join(__dirname, 'cron-civic-run.js'), 'utf8');
  const runDir = src.slice(src.indexOf('async function runDirective'), src.indexOf('// Task 2.3 — cascade stages'));
  assert.match(runDir, /staged\.trace = directiveTrace\(r\.trace, DIRECTIVE_TOOL_CALLS, TRIAL, /);
  assert.match(runDir, /toolCalls: staged\.trace, toolCallsCut: staged\.trace\.filter\(t => t\.cut\)\.length/);
  assert.match(runDir, /traceResults: TRIAL/);
});

test('B: nine reads then a promise call through the real loop — the ninth read is told the reads are spent, the promise validates and stages', () => aworkspace(async (root, write) => {
  promiseWorld(write);
  const https = require('https');
  const realReq = https.request;
  const { EventEmitter } = require('events');
  const sent = [];
  let n = 0;
  const reply = (body) => JSON.stringify({ choices: [{ message: body.message, finish_reason: body.finish }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
  const toolTurn = (i, name, args) => ({ message: { role: 'assistant', content: null, tool_calls: [{ id: 't' + i, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }, finish: 'tool_calls' });
  const promiseArgs = { action: 'promise', source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, said: 'send the referral to committee by next week' };
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(JSON.parse(p));
    req.end = () => {
      const i = n++;
      const body = i < 9 ? toolTurn(i, 'sheet_read', { tab: 'Initiative_Tracker' }) : i === 9 ? toolTurn(i, 'promise_record', promiseArgs)
        : { message: { role: 'assistant', content: '## Not directing\n- Synthetic Four (Council D4): quiet.' }, finish: 'stop' };
      const res = new EventEmitter(); res.statusCode = 200; res.setEncoding = () => {};
      cb(res); res.emit('data', reply(body)); res.emit('end');
    };
    return req;
  };
  try {
    await mockSheets({ Initiative_Tracker: TRACKER_TAB }, async () => {
      const dw = require('./cron-desk-writer');
      const staged = freshStage();
      const c = pctx(root);
      const r = await dw.openRouterToolLoop({ model: 'm', system: 's', user: 'u', toolset: run.maraToolset(),
        exec: run.maraToolExecutor({ cycle: 999, record: promises.loadRecord(root), promiseCtx: c }, staged), maxToolCalls: run.DIRECTIVE_TOOL_CALLS });
      assert.equal(r.finishReason, 'stop');
      assert.equal(r.trace.length, 10);
      const toolMsgs = sent[sent.length - 1].messages.filter(m => m.role === 'tool').map(m => m.content);
      for (let i = 0; i < 8; i++) assert.match(toolMsgs[i], /INIT-SYN \| Synthetic Referral Program/, 'read ' + (i + 1) + ' ran');
      assert.equal(toolMsgs[8], 'the 8 reads of this directive are spent.');
      assert.doesNotMatch(toolMsgs[8], /compose|budget exhausted/);
      assert.match(toolMsgs[9], /^recorded P-[0-9a-f]{16} \(INIT-SYN\)$/);
      assert.equal(staged.promises.length, 1, 'the promise is staged');
      assert.equal(staged.promises[0].said, 'send the referral to committee by next week');
      assert.deepEqual(staged.rejectedPromises, []);
      assert.deepEqual(staged.allowance, { reads: 8, readsSpent: 1, promiseCalls: 1, promisesSpent: 0, spentAt: [8] });
      const trace = run.directiveTrace(r.trace, run.DIRECTIVE_TOOL_CALLS, false, staged.allowance.spentAt);
      assert.equal(trace.filter(t => t.cut).length, 0);
      assert.deepEqual(trace.map((t, i) => t.spent ? i : null).filter(i => i !== null), [8]);
      assert.deepEqual(trace[9].input, promiseArgs);
    });
  } finally { https.request = realReq; }
  // the numbers: 8 reads, 8 promise records, 3 notes; the loop's budget covers all three
  assert.equal(run.DIRECTIVE_READ_CALLS, 8);
  assert.equal(run.DIRECTIVE_PROMISE_CALLS, 8);
  assert.equal(run.DIRECTIVE_NOTE_CALLS, 3);
  assert.equal(run.DIRECTIVE_TOOL_CALLS, 30);
}));


test('B2: sixteen reads (eight refused) do not spend her promise record\'s call — agy round 3 #1', () => aworkspace(async (root, write) => {
  promiseWorld(write);
  const https = require('https');
  const realReq = https.request;
  const { EventEmitter } = require('events');
  const sent = [];
  let n = 0;
  const reply = (body) => JSON.stringify({ choices: [{ message: body.message, finish_reason: body.finish }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
  const toolTurn = (i, name, args) => ({ message: { role: 'assistant', content: null, tool_calls: [{ id: 't' + i, type: 'function', function: { name, arguments: JSON.stringify(args) } }] }, finish: 'tool_calls' });
  const promiseArgs = { action: 'promise', source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, said: 'send the referral to committee by next week' };
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(JSON.parse(p));
    req.end = () => {
      const i = n++;
      const body = i < 16 ? toolTurn(i, 'sheet_read', { tab: 'Initiative_Tracker' }) : i === 16 ? toolTurn(i, 'promise_record', promiseArgs)
        : { message: { role: 'assistant', content: '## Not directing\n- Synthetic Four (Council D4): quiet.' }, finish: 'stop' };
      const res = new EventEmitter(); res.statusCode = 200; res.setEncoding = () => {};
      cb(res); res.emit('data', reply(body)); res.emit('end');
    };
    return req;
  };
  try {
    await mockSheets({ Initiative_Tracker: TRACKER_TAB }, async () => {
      const dw = require('./cron-desk-writer');
      const staged = freshStage();
      const c = pctx(root);
      const r = await dw.openRouterToolLoop({ model: 'm', system: 's', user: 'u', toolset: run.maraToolset(),
        exec: run.maraToolExecutor({ cycle: 999, record: promises.loadRecord(root), promiseCtx: c }, staged), maxToolCalls: run.DIRECTIVE_TOOL_CALLS });
      assert.equal(r.finishReason, 'stop');
      assert.equal(r.trace.length, 17);
      const toolMsgs = sent[sent.length - 1].messages.filter(m => m.role === 'tool').map(m => m.content);
      for (let i = 8; i < 16; i++) assert.equal(toolMsgs[i], 'the 8 reads of this directive are spent.');
      assert.match(toolMsgs[16], /^recorded P-[0-9a-f]{16} \(INIT-SYN\)$/);
      assert.equal(staged.promises.length, 1, 'the promise is staged');
      assert.ok(run.DIRECTIVE_TOOL_CALLS >= run.DIRECTIVE_READ_CALLS * 2 + run.DIRECTIVE_PROMISE_CALLS + run.DIRECTIVE_NOTE_CALLS * 2);
      assert.equal(run.directiveTrace(r.trace, run.DIRECTIVE_TOOL_CALLS, false, staged.allowance.spentAt).filter(t => t.cut).length, 0);
    });
  } finally { https.request = realReq; }
  // the numbers: 8 reads, 8 promise records, 3 notes; the loop's budget covers all three
  assert.equal(run.DIRECTIVE_READ_CALLS, 8);
  assert.equal(run.DIRECTIVE_PROMISE_CALLS, 8);
  assert.equal(run.DIRECTIVE_NOTE_CALLS, 3);
  assert.equal(run.DIRECTIVE_TOOL_CALLS, 30);
}));

test('B: promise_record has its own allowance of 8; memory_note keeps its three', () => aworkspace(async (root, write) => {
  promiseWorld(write);
  const staged = freshStage();
  const exec = run.maraToolExecutor({ cycle: 999, record: promises.loadRecord(root), promiseCtx: pctx(root) }, staged);
  for (let i = 0; i < 8; i++) assert.match(await exec('promise_record', { action: 'status', promiseId: 'P-none' }), /^rejected: unknown promiseId$/);
  assert.equal(await exec('promise_record', { action: 'promise' }), 'the 8 promise records of this directive are spent.');
  assert.equal(staged.allowance.promisesSpent, 1);
  for (let i = 0; i < 3; i++) assert.equal(await exec('memory_note', { note: 'n' + i }), 'noted');
  assert.equal(await exec('memory_note', { note: 'n4' }), 'notebook full for this week — three notes');
  assert.equal(staged.notes.length, 3);
}));

test('C: a trial at Cycle N leaves out page documents of Cycle N or later and counts them; the live path keeps them', async () => {
  const docs = () => ({ status: 'ok', results: [{ text: 'C999 run entry: Directed D5', cycle: 999 }, { text: 'C998 run entry', cycle: 998 }, { text: 'seed desk record', cycle: null }, { text: 'later note', cycle: '1000' }] });
  const memory = { recent: async () => docs(), search: async () => ({ status: 'ok', results: [{ text: 'C999 search hit', cycle: '999' }, { text: 'C997 search hit', cycle: 997 }] }) };
  const st = freshStage();
  const trial = await run.maraToolExecutor({ cycle: 999, trial: true, memory, record: { promises: new Map(), openIds: new Set() }, promiseCtx: {} }, st)('memory_recall', { query: 'D5' });
  assert.doesNotMatch(trial, /C999 run entry|C999 search hit|later note/);
  assert.match(trial, /\[C998\] C998 run entry/);
  assert.match(trial, /- seed desk record/);
  assert.match(trial, /\[C997\] C997 search hit/);
  assert.deepEqual(st.memoryReads, [{ query: 'D5', status: 'ok', hits: 3, why: null, trialCycle: 999, leftOut: 3, keptNoCycle: 1 }]);
  const lt = freshStage();
  const live = await run.maraToolExecutor({ cycle: 999, memory, record: { promises: new Map(), openIds: new Set() }, promiseCtx: {} }, lt)('memory_recall', { query: 'D5' });
  assert.match(live, /\[C999\] C999 run entry: Directed D5/);
  assert.match(live, /\[C999\] C999 search hit/);
  assert.match(live, /\[C1000\] later note/);
  assert.deepEqual(lt.memoryReads, [{ query: 'D5', status: 'ok', hits: 6, why: null }], 'the live record has its old shape');
});

test('C: a trial works from the promise record before its own week; the live load keeps every row', () => workspace((root, write) => {
  const p998 = { kind: 'promise', eventId: 'P-aaaaaaaaaaaaaaa1', promiseId: 'P-aaaaaaaaaaaaaaa1', office: 'civic-office-council-d4', cycle: 998, said: 'an older promise of the office', source: 'council_d4_c998 statements[0].quote', initiativeId: null, trackerAtPromise: null, note: null };
  const p999 = Object.assign({}, p998, { eventId: 'P-aaaaaaaaaaaaaaa2', promiseId: 'P-aaaaaaaaaaaaaaa2', cycle: 999, said: 'a promise of the trial week' });
  const s999 = { kind: 'status', eventId: 'S-aaaaaaaaaaaaaaa3', promiseId: 'P-aaaaaaaaaaaaaaa1', cycle: 999, status: 'kept', evidence: { type: 'answer', quote: 'q', basis: 'office-word' }, note: null };
  const text = [p998, p999, s999].map(r => JSON.stringify(r)).join('\n') + '\n';
  write('output/mara-directives/promises.jsonl', text);
  const t = promises.loadRecord(root, { beforeCycle: 999 });
  assert.deepEqual(t.open.map(p => p.promiseId), ['P-aaaaaaaaaaaaaaa1'], 'the C999 close is not read, so the older promise is open again in the trial');
  assert.equal(t.promises.has('P-aaaaaaaaaaaaaaa2'), false);
  assert.equal(t.leftOut, 2);
  const l = promises.loadRecord(root);
  assert.deepEqual(l.open.map(p => p.promiseId), ['P-aaaaaaaaaaaaaaa2']);
  assert.equal(l.rows.length, 3);
  assert.ok(!('leftOut' in l));
  assert.equal(fs.readFileSync(path.join(root, 'output/mara-directives/promises.jsonl'), 'utf8'), text, 'the record is read, never rewritten');
  const src = fs.readFileSync(path.join(__dirname, 'cron-civic-run.js'), 'utf8');
  const runDir = src.slice(src.indexOf('async function runDirective'), src.indexOf('// Task 2.3 — cascade stages'));
  assert.match(runDir, /const record = TRIAL \? promises\.loadRecord\(ROOT, \{ beforeCycle: Number\(cycle\) \}\) : promises\.loadRecord\(ROOT\);/);
  assert.match(runDir, /maraToolExecutor\(\{ cycle, record, promiseCtx, trial: TRIAL \}, staged\)/);
}));

test('D: an open promise tied to a program says where that row stands now; a row not on the tracker is said so', () => workspace((root, write) => {
  const p = { promiseId: 'P-bbbbbbbbbbbbbbbb', office: 'civic-project-oari', cycle: 117, said: 'publish the dispatch numbers', initiativeId: 'INIT-002' };
  const rows = [{ InitiativeID: 'INIT-002', Name: 'OARI', Status: 'passed', ImplementationPhase: 'dispatch-live', Stage: 'Standing', NextScheduledAction: 'file the report', NextActionCycle: '118' }];
  assert.equal(run.promiseLine(p, 'oari_c117 statements[0].quote', rows),
    '- P-bbbbbbbbbbbbbbbb — civic-project-oari (C117, oari_c117 statements[0].quote, INIT-002): "publish the dispatch numbers" — INIT-002 now: Status passed, phase dispatch-live, Stage Standing');
  assert.equal(run.promiseLine(p, 's', [{ InitiativeID: 'INIT-002', Status: 'proposed', ImplementationPhase: 'announced' }]).split(' — ').pop(), 'INIT-002 now: Status proposed, phase announced');
  assert.match(run.promiseLine(p, 's', []), / — INIT-002 is not on the tracker$/);
  assert.equal(run.promiseLine(Object.assign({}, p, { initiativeId: null }), 's', rows), '- P-bbbbbbbbbbbbbbbb — civic-project-oari (C117, s): "publish the dispatch numbers"');
  assert.doesNotMatch(run.promiseLine(p, 's', undefined), /now:|not on the tracker/, 'no rows passed: nothing said about the row');
  assert.doesNotMatch(run.promiseLine(p, 's', rows), /file the report|118|NextActionCycle/);
  // directiveUserText uses it
  const material = run.directiveMaterial(1000, { root, roster: rosterSet() });
  const text = run.directiveUserText({ cycle: 1000, roster: ROSTER2, openPromises: [p], root, material, evidenceFor: () => [], trackerLines: [], trackerRows: rows,
    floorView: { heading: 'THE COUNCIL FLOOR', lines: [] }, highs: [], summaryMd: 'summary' });
  assert.match(text, /=== YOUR OPEN PROMISE RECORD \(1\) ===\n- P-bbbbbbbbbbbbbbbb .* — INIT-002 now: Status passed, phase dispatch-live, Stage Standing\n/);
}));

test('E: her own read of the tracker opens with what two columns are; the columns stay; nobody else gets the note', async () => {
  await mockSheets({ Initiative_Tracker: TRACKER_TAB, Neighborhood_Map: [['Neighborhood', 'Sentiment'], ['Synthwood', '0.5']] }, async () => {
    const exec = run.maraToolExecutor({ cycle: 999, record: { promises: new Map(), openIds: new Set() }, promiseCtx: {} }, freshStage());
    const out = await exec('sheet_read', { tab: 'Initiative_Tracker' });
    assert.ok(out.startsWith(run.MARA_TRACKER_COLUMNS_NOTE + '\n'));
    assert.match(out, /InitiativeID \| Name \| Status \| NextScheduledAction \| MilestoneNotes \| ImplementationPhase/, 'the columns themselves stay in the result');
    assert.match(out, /file it with the clerk \| C998: drafted/);
    const matched = await exec('sheet_read', { tab: 'Initiative_Tracker', match: 'INIT-SYN' });
    assert.ok(matched.startsWith(run.MARA_TRACKER_COLUMNS_NOTE + '\n'));
    assert.doesNotMatch(await exec('sheet_read', { tab: 'Neighborhood_Map' }), /About two columns/);
    const plain = await require('./cron-desk-writer').toolSheetRead({ tab: 'Initiative_Tracker' });
    assert.doesNotMatch(plain, /About two columns/, 'the shared reader is unchanged');
  });
  await mockSheets({ Initiative_Tracker: new Error('quota') }, async () => {
    const out = await run.maraToolExecutor({ cycle: 999, record: { promises: new Map(), openIds: new Set() }, promiseCtx: {} }, freshStage())('sheet_read', { tab: 'Initiative_Tracker' });
    assert.equal(out, '(sheet read failed: quota)', 'a failed read is said as failed, with no note');
  });
  const note = run.MARA_TRACKER_COLUMNS_NOTE;
  assert.equal(note, 'About two columns of this tab: NextScheduledAction is the next step as the Sunday session\'s statements wrote it (a row made from a proposal starts with a set default); no engine step reads its words. MilestoneNotes is a running record: the Sunday session\'s statements and the engine add lines to it.');
  assert.doesNotMatch(note, /\byou\b|\bshould\b|\bmust\b|\bask\b|\bignore\b/i, 'a fact, no instruction');
  assert.doesNotMatch(note, DATE_RE);
});

test('F: the tracker line shows an old program\'s vote result as the cells hold it — and no next step, notes or clock', () => {
  const voted = { InitiativeID: 'INIT-901', Name: 'Synthetic Fund', ImplementationPhase: 'disbursement-active', Status: 'passed', Stage: 'Standing', VoteCycle: '78', Outcome: 'PASSED',
    MayoralAction: 'signed', MayoralActionCycle: '78', Notes: 'Cycle 78: Passed 6-3. Seat One voted yes.', NextScheduledAction: 'verify the closeout', MilestoneNotes: 'C117: renewal pending', NextActionCycle: '118', VoteRequirement: '6-3' };
  const visioning = { InitiativeID: 'INIT-903', Name: 'Synthetic Vision', ImplementationPhase: 'complete', Status: 'passed', VoteCycle: '86', Outcome: 'COMPLETED', MayoralAction: 'none', MayoralActionCycle: '' };
  const scheduled = { InitiativeID: 'INIT-909', Name: 'Synthetic Pending', ImplementationPhase: 'vote-scheduled', Status: 'proposed', VoteCycle: '118', Outcome: '', MayoralAction: 'none', NextActionCycle: '118' };
  const lines = run.directiveTrackerLines([voted, visioning, scheduled]);
  assert.deepEqual(lines, [
    '- INIT-901 Synthetic Fund [disbursement-active, passed, Stage Standing]; VoteCycle C78, Outcome PASSED, MayoralAction signed, MayoralActionCycle C78',
    '- INIT-903 Synthetic Vision [complete, passed]; VoteCycle C86, Outcome COMPLETED, MayoralAction none',
    '- INIT-909 Synthetic Pending [vote-scheduled, proposed]']);
  for (const l of lines) assert.doesNotMatch(l, /NextScheduledAction|MilestoneNotes|NextActionCycle|verify the closeout|renewal pending|Seat One|C118|6-3/);
  // a voted row re-stamped with a future VoteCycle (applyTrackerUpdates on vote-scheduled): the date after the directive's Cycle is left out
  const restamped = Object.assign({}, voted, { VoteCycle: '120' });
  assert.equal(run.directiveTrackerLines([restamped], 118)[0], '- INIT-901 Synthetic Fund [disbursement-active, passed, Stage Standing]; Outcome PASSED, MayoralAction signed, MayoralActionCycle C78');
  assert.equal(run.directiveTrackerLines([voted], 118)[0], lines[0], 'a past VoteCycle stays');
  const src = fs.readFileSync(path.join(__dirname, 'cron-civic-run.js'), 'utf8');
  assert.match(src.slice(src.indexOf('async function runDirective')), /const trackerLines = directiveTrackerLines\(trackerRows, cycle\);/);
});

test('G: a promise tied to no program closes on a later statement of the same office, quoted; another office, an earlier statement or an unquoted close is refused', () => workspace((root, write) => {
  promiseWorld(write);
  const c = pctx(root);
  const w = promises.validatePromise({ source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, said: 'hold a "listening session" in Dimond' }, c).row;
  const p = promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, said: 'send the referral to committee by next week' }, c).row;
  assert.equal(w.initiativeId, null);
  promises.appendRows(root, [w, p]);
  const rec = promises.loadRecord(root);
  write('output/civic-voice/council_d4_c1000.json', JSON.stringify({ office: 'council_d4', speaker: 'Synthetic Four', statements: [{ initiative: null, decision: 'report', quote: 'We held the listening session in Dimond on Tuesday night.', fullStatement: 'f', trackerUpdates: {} }] }));
  write('output/civic-voice/mayor_open_c1000.json', JSON.stringify({ office: 'mayor_open', speaker: 'Synthetic Mayor', statements: [{ initiative: null, decision: 'open', quote: 'District 4 held the listening session in Dimond this week.', fullStatement: 'f', trackerUpdates: {} }] }));
  write('output/cron-civic/datawake/civic-office-council-d4_2026-01-12.json', JSON.stringify({ agentDir: 'civic-office-council-d4', cycle: 1000, holder: 'Synthetic Four', statement: 'The listening session in Dimond drew forty neighbors.', moves: [] }));
  const c1000 = pctx(root, { cycle: 1000 });
  const sun = { kind: 'sunday', office: 'civic-office-council-d4', cycle: 1000, index: 0, field: 'quote' };
  const ok = promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: sun, quote: 'held the listening session in Dimond' } }, c1000, rec);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.row.evidence, { type: 'statement', source: 'council_d4_c1000 statements[0].quote', quote: 'held the listening session in Dimond', basis: 'office-word' });
  // a later weekday statement of the same office closes it too (civic.52 order: the C1000 week comes after the C999 directive that recorded it, which read the C999 week)
  const wk = promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: { kind: 'weekday', office: 'civic-office-council-d4', week: 1000, n: 1 }, quote: 'listening session in Dimond drew forty' } }, c1000, rec);
  assert.equal(wk.ok, true);
  assert.equal(wk.row.evidence.source, 'civic-office-council-d4_2026-01-12 statement', 'the stored label keeps its bytes');
  // another office's statement
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: { kind: 'sunday', office: 'civic-office-mayor', statement: 'open', cycle: 1000, index: 0, field: 'quote' }, quote: 'held the listening session in Dimond' } }, c1000, rec).why, /^evidence statement is from another office$/);
  // an earlier statement: the run at the promise's own Cycle cites nothing later than it (its Sunday, its own office week)
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, quote: 'send the referral to committee' } }, c, rec).why, /^evidence must be later than the promise$/);
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: { kind: 'weekday', office: 'civic-office-council-d4', week: 999, n: 1 }, quote: 'hold a "listening session" in Dimond' } }, c, rec).why, /^evidence must be later than the promise$/);
  // a quote not in the statement, and none at all
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: sun, quote: 'we cancelled the listening session' } }, c1000, rec).why, /quote is not in that statement/);
  assert.match(promises.validateStatus({ promiseId: w.promiseId, status: 'kept', evidence: { type: 'statement', source: sun } }, c1000, rec).why, /quote must be at least 4 words/);
  // a promise WITH an initiative keeps today's rule: a Sunday statement on that initiative; a weekday statement never speaks to it
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'statement', source: sun, quote: 'held the listening session in Dimond' } }, c1000, rec).why, /another initiative/);
  assert.match(promises.validateStatus({ promiseId: p.promiseId, status: 'kept', evidence: { type: 'statement', source: { kind: 'weekday', office: 'civic-office-council-d4', week: 1000, n: 1 }, quote: 'listening session in Dimond drew forty' } }, c1000, rec).why, /another initiative/);
  assert.equal(promises.laterThanPromise({ cycle: 999 }, { cycle: 1000 }), true);
  assert.equal(promises.laterThanPromise({ cycle: 999 }, { cycle: 999 }), false);
  // the tool description says what the code accepts
  const desc = run.PROMISE_TOOL.function.parameters.properties.evidence.description;
  assert.match(desc, /for a promise tied to none, a Sunday or weekday statement/);
  assert.match(desc, /for a promise tied to an initiative, a Sunday statement on that initiative/);
}));

test('H: changed no longer accepts a rescheduled date; it closes on the office\'s word; a recorded changed row still loads', () => workspace((root, write) => {
  promiseWorld(write);
  const c = pctx(root);
  const p = promises.validatePromise({ source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 999, index: 0, field: 'quote' }, said: 'send the referral to committee by next week' }, c).row;
  const old = { kind: 'status', eventId: 'S-cccccccccccccccc', promiseId: p.promiseId, cycle: 1000, status: 'changed', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'NextActionCycle', before: '1000', value: '1002', basis: 'tracker' }, note: null };
  const text = JSON.stringify(p) + '\n' + JSON.stringify(old) + '\n';
  write('output/mara-directives/promises.jsonl', text);
  const rec = promises.loadRecord(root);
  assert.equal(rec.rows.length, 2, 'a changed row recorded on NextActionCycle evidence still loads');
  assert.equal(rec.openIds.has(p.promiseId), false, 'and still closes its promise');
  assert.match(run.runEntryText(1000, [], null, [], [{ status: old, promise: p }]), /as changed, NextActionCycle moved from 1000 to 1002\./);
  // a fresh changed close on the rescheduled date is refused
  const fresh = promises.loadRecord(root, { beforeCycle: 1000 });
  const moved = pctx(root, { cycle: 1001, trackerRows: [Object.assign({}, ROWS[0], { NextActionCycle: '1003' }), ROWS[1]] });
  const why = promises.validateStatus({ promiseId: p.promiseId, status: 'changed', evidence: { type: 'tracker', initiativeId: 'INIT-SYN', field: 'NextActionCycle', value: '1003' } }, moved, fresh).why;
  assert.equal(why, 'changed is recorded on the office\'s own word (a statement or its answer) or on a ballot or motion fact — no tracker field shows it');
  assert.deepEqual(promises.STATUS_FIELDS, { kept: ['ImplementationPhase'], dropped: ['Status'], changed: [] });
  // on the office's own word it closes
  write('output/civic-voice/council_d4_c1001.json', JSON.stringify({ office: 'council_d4', speaker: 'Synthetic Four', statements: [{ initiative: 'Synthetic Referral Program', decision: 'move', quote: 'The referral moves to the full council instead of committee.', fullStatement: 'f', trackerUpdates: {} }] }));
  const ch = promises.validateStatus({ promiseId: p.promiseId, status: 'changed', evidence: { type: 'statement', source: { kind: 'sunday', office: 'civic-office-council-d4', cycle: 1001, index: 0, field: 'quote' }, quote: 'referral moves to the full council' } }, moved, fresh);
  assert.equal(ch.ok, true);
  assert.equal(ch.row.evidence.basis, 'office-word');
  assert.equal(fs.readFileSync(path.join(root, 'output/mara-directives/promises.jsonl'), 'utf8'), text);
  // no description advertises the refused evidence
  const desc = run.PROMISE_TOOL.function.parameters.properties.evidence.description;
  assert.doesNotMatch(desc, /NextActionCycle/);
  assert.match(desc, /changed is closed on the office's own word \(a statement or an answer\) or on a ballot or motion fact, never on a tracker field/);
}));

test('no calendar date in the full user text she is handed or in her toolset, with the new lines in place', () => workspace((root, write) => {
  weekWorld(write);
  const dated = { kind: 'promise', eventId: 'P-dddddddddddddddd', promiseId: 'P-dddddddddddddddd', office: 'civic-office-council-d4', cycle: 999,
    said: 'walk the Dimond corridor with the merchants', source: 'civic-office-council-d4_2025-12-29 statement', initiativeId: 'INIT-SYN', trackerAtPromise: null, note: null };
  write('output/mara-directives/promises.jsonl', JSON.stringify(dated) + '\n');
  const rows = [{ InitiativeID: 'INIT-SYN', Name: 'Synthetic Referral Program', ImplementationPhase: 'announced', Status: 'passed', VoteCycle: '990', Outcome: 'PASSED', MayoralAction: 'signed', MayoralActionCycle: '990', LastUpdated: '11/29/2026' }];
  const material = run.directiveMaterial(1000, { root, roster: rosterSet() });
  const text = run.directiveUserText({ cycle: 1000, roster: ROSTER2, openPromises: promises.loadRecord(root).open, root, material, evidenceFor: () => [],
    trackerLines: run.directiveTrackerLines(rows), trackerRows: rows, floorView: { heading: 'THE COUNCIL FLOOR', lines: [] }, highs: [], summaryMd: 'summary' });
  assert.match(text, /INIT-SYN now: Status passed, phase announced/);
  assert.match(text, /VoteCycle C990, Outcome PASSED, MayoralAction signed, MayoralActionCycle C990/);
  assert.doesNotMatch(text, DATE_RE);
  assert.doesNotMatch(text, SLASH_DATE_RE);
  const schema = JSON.stringify(run.maraToolset());
  assert.doesNotMatch(schema, DATE_RE);
  assert.doesNotMatch(run.MARA_TRACKER_COLUMNS_NOTE, DATE_RE);
}));
