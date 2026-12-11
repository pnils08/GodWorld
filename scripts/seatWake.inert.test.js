'use strict';
// pipeline.110 Task 11, cut 1 — the acceptance: INERT UNTIL SWITCHED. With seatWake.SEAT_LIVE empty, every shared path the
// seat build touches behaves exactly as before for every caller. The expected values below were captured from the code
// BEFORE the seat build changed it (spec: output/engine-sheet/2026-12-01-t11/d5-seat-build-spec.md §Acceptance).
// No model, sheet, page or network is reached: every outside call is stubbed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const seatWake = require('./seatWake');
const civ = require('./cron-civic-run');

const D5 = { officeId: 'COUNCIL-D5', agentDir: 'civic-office-council-d5', district: 'D5', popid: 'POP-00043', holder: 'Janae Rivers' };
const sha = (x) => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');

// builder 2026-12-10 ("New setup"): COUNCIL-D5 is on the switch, the other eight seats are not. The inert checks below run
// with the switch emptied for their span (off()): what a seat not on the list gets is what every seat got before.
test('the switch: COUNCIL-D5 only, the door-knock off', () => {
  assert.deepEqual([...seatWake.SEAT_LIVE], ['COUNCIL-D5']);
  for (let i = 1; i <= 9; i++) assert.equal(seatWake.isSeatLive('COUNCIL-D' + i), i === 5);
  assert.equal(seatWake.isSeatLive('MAYOR-01'), false);
  assert.equal(seatWake.CANVASS_LIVE.size, 0);
});
async function off(fn) {
  const was = [...seatWake.SEAT_LIVE];
  seatWake.SEAT_LIVE.clear();
  try { return await fn(); } finally { was.forEach((x) => seatWake.SEAT_LIVE.add(x)); }
}

// ---- the move gate: a seat's legacy moves get the verdicts they got before (no seat-template flag) ----
test('inert: validateDatawakeMoves on a seat\'s legacy moves — same verdicts; the one deliberate change: a program already filed this week is refused (builder 2026-12-01)', () => {
  const ledger = new Map([['MV-117-civic-office-council-d5-2026-11-30', { moveId: 'MV-117-civic-office-council-d5-2026-11-30', type: 'propose', agentDir: D5.agentDir, status: 'pending', payload: { title: 'Fix the lights' } }]]);
  const moldCfg = { on: true, molds: { park: { cost: 1, run: 2, effects: {} } }, failFactor: -0.5, votesNeeded: 5 };
  const ctx = (over) => Object.assign({ office: D5, boardIds: new Set(['INIT-001']), childToParent: {}, cycle: 117,
    confrontations: [{ id: 'CONF-116-civic-office-council-d5', cycle: 116, agentDir: D5.agentDir }], answeredConfrontationIds: new Set(),
    answerEvidenceAvailable: true, trackerRows: [], moveLedger: ledger, loadPetitionData: () => ({}) }, over || {});
  const moves = [
    { type: 'propose', title: 'Fix the lights', purpose: 'dark streets', category: 'health', reach: 'district', budget: '$10M' },
    { type: 'work', initiativeId: 'INIT-001' },
    { type: 'work', initiativeId: 'INIT-999' },
    { type: 'propose', title: 'X', purpose: 'y', category: 'health', reach: 'hood', hoods: ['Downtown'], budget: '$10M' },
    { type: 'answer', confrontationId: 'CONF-116-civic-office-council-d5', text: 'We are on it.' },
    { type: 'canvass', hood: 'East Oakland' },
    { type: 'propose', title: 'Park day', purpose: 'p', category: 'park', reach: 'district' },
    { type: 'patrol', strategy: 'balanced' },
  ];
  // the snapshot below was taken before the builder's 2026-12-01 ruling, with this week's ledger holding 'Fix the lights';
  // that one verdict changes on purpose, so the snapshot runs on a ledger whose filed program is another one
  const other = new Map([['MV-117-civic-office-council-d5-2026-11-30', Object.assign({}, ledger.get('MV-117-civic-office-council-d5-2026-11-30'), { payload: { title: 'Another program' } })]]);
  const got = {
    single: moves.map((m) => civ.validateDatawakeMoves([m], ctx({ moveLedger: other }))),
    together: civ.validateDatawakeMoves(moves, ctx({ moveLedger: other })),
    molds: civ.validateDatawakeMoves([moves[6]], ctx({ moldCfg, moveLedger: other })),
  };
  const BEFORE = {"single":[{"accepted":[{"type":"propose","payload":{"title":"Fix the lights","category":"health","reach":"district","budget":"$10M","hoods":["East Oakland"],"problem":"dark streets"}}],"rejected":[]},{"accepted":[{"type":"work","payload":{"initiativeId":"INIT-001"}}],"rejected":[]},{"accepted":[],"rejected":[{"move":{"type":"work","initiativeId":"INIT-999"},"reason":"initiative-not-on-board(INIT-999)"}]},{"accepted":[],"rejected":[{"move":{"type":"propose","title":"X","purpose":"y","category":"health","reach":"hood","hoods":["Downtown"],"budget":"$10M"},"reason":"hood-out-of-district(\"Downtown\" folds to Downtown, not in D5)"}]},{"accepted":[{"type":"answer","payload":{"confrontationId":"CONF-116-civic-office-council-d5","text":"We are on it.","directiveCycle":116,"confrontationSeat":"civic-office-council-d5"}}],"rejected":[]},{"accepted":[{"type":"canvass","payload":{"hood":"East Oakland"}}],"rejected":[]},{"accepted":[],"rejected":[{"move":{"type":"propose","title":"Park day","purpose":"p","category":"park","reach":"district"},"reason":"unknown-category(park)"}]},{"accepted":[],"rejected":[{"move":{"type":"patrol","strategy":"balanced"},"reason":"seat-cannot-set-patrol(only CHIEF-POLICE sets patrol strategy)"}]}],"together":{"accepted":[{"type":"propose","payload":{"title":"Fix the lights","category":"health","reach":"district","budget":"$10M","hoods":["East Oakland"],"problem":"dark streets"}},{"type":"answer","payload":{"confrontationId":"CONF-116-civic-office-council-d5","text":"We are on it.","directiveCycle":116,"confrontationSeat":"civic-office-council-d5"}}],"rejected":[{"move":{"type":"work","initiativeId":"INIT-001"},"reason":"second-consequential-move(one per wake — the first valid one stands)"},{"move":{"type":"work","initiativeId":"INIT-999"},"reason":"initiative-not-on-board(INIT-999)"},{"move":{"type":"propose","title":"X","purpose":"y","category":"health","reach":"hood","hoods":["Downtown"],"budget":"$10M"},"reason":"hood-out-of-district(\"Downtown\" folds to Downtown, not in D5)"},{"move":{"type":"canvass","hood":"East Oakland"},"reason":"second-consequential-move(one per wake — the first valid one stands)"},{"move":{"type":"propose","title":"Park day","purpose":"p","category":"park","reach":"district"},"reason":"unknown-category(park)"},{"move":{"type":"patrol","strategy":"balanced"},"reason":"seat-cannot-set-patrol(only CHIEF-POLICE sets patrol strategy)"}]},"molds":{"accepted":[{"type":"propose","payload":{"title":"Park day","category":"park","reach":"district","hoods":["East Oakland"],"problem":"p"}}],"rejected":[]}};
  assert.deepEqual(JSON.parse(JSON.stringify(got)), BEFORE);
  // builder 2026-12-01: "The same program shouldn't be filed twice and the cron should be able to see it filed it anyway"
  const dup = civ.validateDatawakeMoves([moves[0]], ctx());
  assert.equal(dup.accepted.length, 0);
  assert.match(dup.rejected[0].reason, /^already-filed\(filed this week by civic-office-council-d5 \(pending\)\)$/);
});

// ---- the move ledger: one id for a wake's moves unless the seat template asks otherwise ----
test('inert: moveLedgerLines gives the legacy ids (one base id, answers and rejections suffixed)', () => {
  const mv = { accepted: [{ type: 'work', payload: { initiativeId: 'INIT-1' } }, { type: 'answer', payload: { confrontationId: 'CONF-1' } }], rejected: [{ move: { type: 'work' }, reason: 'r' }] };
  const ids = civ.moveLedgerLines(D5, 117, '2026-12-01', mv).map((l) => l.moveId);
  assert.deepEqual(ids, ['MV-117-civic-office-council-d5-2026-12-01', 'MV-117-civic-office-council-d5-2026-12-01:answer:CONF-1', 'MV-117-civic-office-council-d5-2026-12-01:rej0']);
});

// ---- the reporters' tool loop: its defaults for every caller ----
function stubHttps(replyFor) {
  const https = require('https');
  const real = https.request, sent = [];
  let n = 0;
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(JSON.parse(p));
    req.end = () => {
      const body = replyFor(n++);
      const res = new EventEmitter(); res.statusCode = 200; res.setEncoding = () => {};
      cb(res); res.emit('data', JSON.stringify({ choices: [{ message: body.message, finish_reason: body.finish }], usage: { prompt_tokens: 1, completion_tokens: 1 } })); res.emit('end');
    };
    return req;
  };
  return { sent, restore: () => { https.request = real; } };
}
test('inert: openRouterToolLoop defaults — 6 tool calls, results cut at 8,000, a late tool call ends the loop with no answer', async () => {
  const call = (i) => ({ message: { role: 'assistant', content: 'Let me check.', tool_calls: [{ id: 't' + i, type: 'function', function: { name: 'sheet_read', arguments: '{}' } }] }, finish: 'tool_calls' });
  const h = stubHttps((i) => (i < 9 ? call(i) : { message: { role: 'assistant', content: 'done' }, finish: 'stop' }));
  try {
    delete require.cache[require.resolve('./cron-desk-writer')];
    const dw = require('./cron-desk-writer');
    const r = await dw.openRouterToolLoop({ model: 'm', system: 's', user: 'u', toolset: [], exec: async () => 'x'.repeat(9000) });
    assert.equal(r.trace.length, 6, 'six tool calls by default');
    assert.equal(h.sent[1].messages[3].content.length < 9000, true, 'a result is cut at the default cap');
    assert.ok(!('tools' in h.sent[6]), 'no tools once the default allowance is spent');
    // with no answerLateToolCalls a tool call after the allowance ends the loop: its words are the reply
    assert.equal(r.text, 'Let me check.');
    assert.equal(r.finishReason, 'tool_calls');
    assert.equal(h.sent.length, 7);
  } finally {
    h.restore(); delete require.cache[require.resolve('./cron-desk-writer')];
  }
});

// ---- workerAsk: a reporter's ask, its asker line and its tool, as before ----
test('inert: askWorker hands a reporter\'s question over as "<name>, Bay Tribune (<beat>)"; the reporter\'s ask_worker tool is unchanged', async () => {
  const W = require('./workerWake'), dw = require('./cron-desk-writer'), ask = require('./workerAsk');
  const realBuild = W.buildWake, realLoop = dw.openRouterToolLoop;
  const seen = [];
  W.buildWake = async (o) => { seen.push(o.askerLine); return { system: 's', user: 'u', records: {} }; };
  dw.openRouterToolLoop = async () => ({ text: 'an answer', finishReason: 'stop', trace: [] });
  try {
    const one = ask.workers().find((w) => w.officeId !== 'GRIDIRON');
    await ask.askWorker({ officeId: one.officeId, question: 'How many?', asker: { name: 'Carmen Delaine', beat: 'civic' }, cycle: 117, date: '2026-12-01' });
    await ask.askWorker({ officeId: one.officeId, question: 'How many?', asker: { name: 'Carmen Delaine' }, cycle: 117, date: '2026-12-01' });
    await ask.askWorker({ officeId: one.officeId, question: 'How many?', asker: null, cycle: 117, date: '2026-12-01' });
  } finally { W.buildWake = realBuild; dw.openRouterToolLoop = realLoop; }
  assert.deepEqual(seen, ['Carmen Delaine, Bay Tribune (civic)', 'Carmen Delaine, Bay Tribune', 'A reporter, Bay Tribune']);
  // the reporter's tool: the same text as before, called with no options and with an empty one
  const tool = ask.askWorkerTool();
  assert.ok(tool.function.description.startsWith('Ask one of the city\'s workers a question about the record they answer for. They answer from their own records, in their own words, and you may quote them. Up to 2 asks. The workers: '));
  assert.ok(tool.function.parameters.properties.office.enum.includes('GRIDIRON'));
  assert.equal(sha(ask.askWorkerTool({})), sha(tool));
});

// ---- the Thursday work wake: COUNCIL-D5's office pack, as before ----
test('inert: autoPackages still makes COUNCIL-D5\'s Thursday office pack', () => off(() => {
  const ww = require('./cron-work-wake');
  const agents = fs.mkdtempSync(path.join(os.tmpdir(), 'seat-inert-agents-'));
  try {
    const map = { offices: [Object.assign({ title: 'City Council District 5', faction: 'OPP' }, D5)], projects: [] };
    const ledger = [{ POPID: 'POP-00043', Name: 'Janae Rivers', ClockMode: 'CIVIC', RoleType: 'Council Member', DialState: '' }];
    const auto = ww.autoPackages(117, {}, { ledger, officeMap: map, named: new Set(), agentsDir: agents });
    assert.deepEqual(Object.keys(auto), ['auto-office-civic-office-council-d5']);
    const p = auto['auto-office-civic-office-council-d5'];
    assert.equal(p.popid, 'POP-00043');
    assert.deepEqual(p.dutyDays, ['thu']);
    assert.equal(p.promptContract.roleLine, 'You are Janae Rivers, City Council District 5, D5 (East Oakland).');
    assert.equal(p.auto, 'office');
    assert.equal(p.office, 'COUNCIL-D5');
    assert.deepEqual(p.dataNodes, ['office-week', 'civic-office']);
  } finally { fs.rmSync(agents, { recursive: true, force: true }); }
}));
test('live: with COUNCIL-D5 on the switch, autoPackages makes her no Thursday pack (her weekday turn is the seat wake)', () => {
  const ww = require('./cron-work-wake');
  const agents = fs.mkdtempSync(path.join(os.tmpdir(), 'seat-live-agents-'));
  try {
    const map = { offices: [Object.assign({ title: 'City Council District 5', faction: 'OPP' }, D5)], projects: [] };
    const ledger = [{ POPID: 'POP-00043', Name: 'Janae Rivers', ClockMode: 'CIVIC', RoleType: 'Council Member', DialState: '' }];
    assert.deepEqual(Object.keys(ww.autoPackages(117, {}, { ledger, officeMap: map, named: new Set(), agentsDir: agents })), []);
  } finally { fs.rmSync(agents, { recursive: true, force: true }); }
});

// ---- the floor: every seat opens with its own persona files, as before ----
test('inert: civicFloor asks every seat with its persona files as the system turn', () => off(async () => {
  const floor = require('./civicFloor');
  const lib = require('../lib/civicMolds');
  const seats = []; for (let i = 1; i <= 9; i++) seats.push({ officeId: 'COUNCIL-D' + i, holder: 'Holder ' + i, district: 'D' + i, agentDir: 'civic-office-council-d' + i, model: 'm' + i });
  const cfg = [['Key', 'Value'], ['civicMotionsOn', 1], ['civicMold_park', 'cost=1000000;run=4;sentiment=0.02'], ['civicMoldFailFactor', -0.5], ['civicMotionVotesNeeded', 5], ['civicMotionFloorCycles', 2], ['cycleCount', 119]];
  assert.ok(lib.moldsFromConfigRows(cfg).on);
  const tracker = [['InitiativeID', 'Name', 'Type', 'Status', 'VoteCycle', 'Notes', 'LastUpdated', 'AffectedNeighborhoods', 'Proposer', 'ProposingOffice', 'ProposedCycle', 'Ballots', 'Mold']];
  const sheets = {
    async getSheetData(tab) { return tab === 'World_Config' ? cfg : tracker; },
    async getRawSheetData() { return tracker.map((r) => r.slice()); },
    async getSheetAsObjects(tab) { return tab === 'Initiative_Tracker' ? [] : [{ Cycle: 119, Neighborhood: 'East Oakland', Sentiment: 0.1 }]; },
  };
  const civic = { moveWeekForClose: (c) => c - 1, readPersonaDir: (dir) => 'persona:' + dir,
    loadMoveLedgerFolded: () => new Map([['MV-1', { moveId: 'MV-1', type: 'propose', agentDir: 'civic-office-council-d5', status: 'pending', cycle: 118,
      payload: { title: 'Park day', category: 'park', reach: 'district', hoods: ['East Oakland'], problem: 'a park' } }]]) };
  const systems = {};
  const callModel = async (model, system, user) => { systems[model] = system; const id = (user.match(/id "([^"]+)"/) || [])[1]; return { text: JSON.stringify({ ballots: [{ id, vote: 'YES', why: 'w' }] }) }; };
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'seat-inert-floor-'));
  try {
    const r = await floor.run({ cycle: 119, sheets, civic, callModel, officeMap: { offices: seats }, root, log: () => {} });
    assert.equal(r.items, 1);
    for (let i = 1; i <= 9; i++) assert.equal(systems['m' + i], 'persona:civic-office-council-d' + i);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}));

// ---- runDatawake's rota and its route: the seats on the elected rota, the workers on theirs, nobody on the seat template ----
test('inert: the datawake rota — the ten elected seats on their rota, none on the workers\' rota, none routed to the seat template', () => off(() => {
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'civic-office-map.json'), 'utf8'));
  const elected = civ.datawakeRota(map, 999).map((o) => o.officeId).sort();
  assert.deepEqual(elected, ['COUNCIL-D1', 'COUNCIL-D2', 'COUNCIL-D3', 'COUNCIL-D4', 'COUNCIL-D5', 'COUNCIL-D6', 'COUNCIL-D7', 'COUNCIL-D8', 'COUNCIL-D9', 'MAYOR-01']);
  const workers = civ.workerRota(map, 999).map((o) => o.officeId);
  assert.ok(workers.length >= 13);
  assert.ok(!workers.some((id) => /^(COUNCIL-D\d|MAYOR-01)$/.test(id)));
  if (civ.datawakeRoute) {
    for (const o of civ.datawakeRota(map, 999)) assert.equal(civ.datawakeRoute(o.officeId), 'legacy', o.officeId);
    for (const o of civ.workerRota(map, 999)) assert.equal(civ.datawakeRoute(o.officeId), 'worker', o.officeId);
  }
}));
test('live: with COUNCIL-D5 on the switch, she alone routes to the seat template; the rota itself is unchanged', () => {
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'civic-office-map.json'), 'utf8'));
  assert.equal(civ.datawakeRota(map, 999).length, 10);
  for (const o of civ.datawakeRota(map, 999)) assert.equal(civ.datawakeRoute(o.officeId), o.officeId === 'COUNCIL-D5' ? 'seat' : 'legacy', o.officeId);
});
