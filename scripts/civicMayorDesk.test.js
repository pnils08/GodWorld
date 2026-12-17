'use strict';
// civic.55 — the Mayor's desk (purse, SIGN / VETO) and the floor's override vote: pure pieces + runs against a fake
// sheet and a fake model.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const desk = require('./civicMayorDesk');
const floor = require('./civicFloor');
const lib = require('../lib/civicMolds');
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAILED: ' + name); throw e; } };
const tA = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error('FAILED: ' + name); throw e; } };

const c = { Logger: { log() {} } }; vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase01-config', 'engine94SheetContract.js'), 'utf8'), c);
const seeds = vm.runInContext('CIVIC51_CONFIG_SEEDS.concat(CIVIC51_NUMBER_SEEDS)', c);
const baseRows = [['Key', 'Value', 'Description']].concat(seeds.map(x => [x[0], x[1], x[2]]));
const withKeys = (rows, kv) => rows.map(r => r.slice()).map(r => (Object.prototype.hasOwnProperty.call(kv, r[0]) ? [r[0], kv[r[0]], r[2]] : r));

t('parity: the Node and engine sign readers agree, off and on', () => {
  for (const kv of [{}, { civicMayorSignOn: 1, civicMayorSignFromCycle: 122 }]) {
    const rows = withKeys(baseRows, kv);
    const cfg = {}; rows.slice(1).forEach(r => { cfg[r[0]] = r[1]; });
    c.cfgP = cfg;
    const eng = JSON.parse(JSON.stringify(vm.runInContext('civicMolds_({config: cfgP}).sign', c)));
    assert.deepStrictEqual(lib.moldsFromConfigRows(rows).sign, eng);
  }
  assert.throws(() => lib.moldsFromConfigRows(withKeys(baseRows, { civicMayorSignOn: 1 })), /civicMayorSignFromCycle/);
});
const sign = { on: true, from: 122, overrideVotes: 6 };
t('awaitingSignature: passed, governed, unsigned, not standing', () => {
  const rows = [
    { InitiativeID: 'A', Type: 'motion', Status: 'passed', VoteCycle: 122 },
    { InitiativeID: 'B', Type: 'motion', Status: 'passed', VoteCycle: 121 },
    { InitiativeID: 'C', Type: 'motion', Status: 'passed', VoteCycle: 122, MayoralAction: 'signed' },
    { InitiativeID: 'D', Type: 'motion', Status: 'failed', VoteCycle: 122 },
    { InitiativeID: 'E', Type: 'vote', Status: 'passed', VoteCycle: 122 },
    { InitiativeID: 'F', Type: 'motion', Status: 'passed', VoteCycle: 123, Stage: 'Standing' },
  ];
  assert.deepStrictEqual(desk.awaitingSignature(rows, sign).map(r => r.InitiativeID), ['A']);
  assert.deepStrictEqual(desk.awaitingSignature(rows, { on: false }).map(r => r.InitiativeID), []);
});
t('parseDesk: a purse outside 0..balance is refused; unknown ids and bad actions named', () => {
  let p = desk.parseDesk('{"purse":5000000,"decisions":[{"id":"A","action":"sign","why":"good"},{"id":"Z","action":"SIGN"},{"id":"A","action":"VETO"}]}', ['A'], 10000000);
  assert.strictEqual(p.purse, 5000000); assert.deepStrictEqual(p.decisions.map(d => d.action), ['SIGN']); assert.strictEqual(p.problems.length, 2);
  p = desk.parseDesk('{"purse":20000000,"decisions":[]}', ['A'], 10000000); assert.strictEqual(p.purse, null);
  p = desk.parseDesk('{"purse":1.5,"decisions":[]}', [], 10); assert.strictEqual(p.purse, null);
  p = desk.parseDesk('no json', [], 10); assert.strictEqual(p.problems[0], 'no JSON object');
});
t('parseDesk: null, blank, false or a list is no purse; digits in a string are; a set purse is not asked', () => {
  for (const v of ['null', '""', '"  "', 'false', '[]', 'true']) assert.strictEqual(desk.parseDesk('{"purse":' + v + ',"decisions":[]}', [], 10).purse, null, v);
  assert.strictEqual(desk.parseDesk('{"purse":"5","decisions":[]}', [], 10).purse, 5);
  const set = desk.parseDesk('{"decisions":[]}', [], 10, true); assert.strictEqual(set.problems.length, 0);
});
t('applyPurse: in her order, a SIGN past what is left is refused; a VETO always stands', () => {
  const cost = { A: 10, B: 15, C: 1 };
  const r = desk.applyPurse([{ id: 'A', action: 'SIGN' }, { id: 'B', action: 'SIGN' }, { id: 'X', action: 'VETO' }, { id: 'C', action: 'SIGN' }], 12, 0, id => cost[id] || 0);
  assert.deepStrictEqual(r.kept.map(d => d.id), ['A', 'X', 'C']); assert.deepStrictEqual(r.refused.map(d => d.id), ['B']); assert.strictEqual(r.left, 1);
  assert.deepStrictEqual(desk.applyPurse([{ id: 'A', action: 'SIGN' }], 12, 5, id => cost[id]).refused.map(d => d.id), ['A']);
});
t('fireWindowOpen: the /run-cycle state for C+1 between pre-mortem and post-fire', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-')); fs.mkdirSync(path.join(root, 'output', 'run-cycle'), { recursive: true });
  const f = path.join(root, 'output', 'run-cycle', 'c123.json');
  assert.strictEqual(floor.fireWindowOpen(root, 122), false);
  fs.writeFileSync(f, JSON.stringify({ cycle: 123, steps: { 1: { ok: true }, 2: { ok: true } } })); assert.strictEqual(floor.fireWindowOpen(root, 122), true);
  fs.writeFileSync(f, JSON.stringify({ cycle: 123, steps: { 1: { ok: true }, 2: { ok: true }, 3: { ok: true } } })); assert.strictEqual(floor.fireWindowOpen(root, 122), false);
  fs.writeFileSync(f, JSON.stringify({ cycle: 123, steps: { 1: { ok: true } } })); assert.strictEqual(floor.fireWindowOpen(root, 122), false);
});
t('planFloor: a governed vetoed motion is an override item with its own ballots; a decided override is not', () => {
  const molds = lib.moldsFromConfigRows(baseRows).molds;
  const seats = []; for (let i = 1; i <= 9; i++) seats.push({ officeId: 'COUNCIL-D' + i, agentDir: 'civic-office-council-d' + i, district: 'D' + i });
  const rows = [
    { InitiativeID: 'INIT-030', Name: 'Laurel Park', Type: 'motion', Status: 'vetoed', VoteCycle: 122, Mold: 'park', AffectedNeighborhoods: 'Laurel', Ballots: '{"COUNCIL-D1":"YES"}', OverrideBallots: '{"COUNCIL-D2":"NO"}', VetoReason: 'too costly' },
    { InitiativeID: 'INIT-031', Name: 'Old', Type: 'motion', Status: 'vetoed', VoteCycle: 122, Mold: 'park', OverrideOutcome: 'FAILED' },
    { InitiativeID: 'INIT-032', Name: 'Pre', Type: 'motion', Status: 'vetoed', VoteCycle: 121, Mold: 'park' },
  ];
  const p = floor.planFloor({ cycle: 123, molds, sign, seats, districtHoods: () => [], trackerRows: rows, moves: [] });
  assert.deepStrictEqual(p.items.map(i => i.key), ['override:INIT-030']);
  assert.deepStrictEqual(p.items[0].priorBallots, { 'COUNCIL-D2': 'NO' }); assert.strictEqual(p.items[0].why, 'too costly');
  const cfg = lib.moldsFromConfigRows(withKeys(baseRows, { civicMayorSignOn: 1, civicMayorSignFromCycle: 122 }));
  const prompt = floor.ballotPrompt({ holder: 'H', officeId: 'COUNCIL-D2' }, p.items, cfg, [], '');
  assert.ok(/6 YES votes of nine override/.test(prompt) && /too costly/.test(prompt), prompt);
});

t('motionsBlock: waiting on her, signed, vetoed — as the row holds it', () => {
  const slice = require('./buildCivicOfficeSlice');
  const rows = [
    { InitiativeID: 'A', Name: 'Park', Type: 'motion', Status: 'passed', VoteCycle: 122, Ballots: '{}' },
    { InitiativeID: 'B', Name: 'Clinic', Type: 'motion', Status: 'passed', VoteCycle: 122, MayoralAction: 'signed', MayoralActionCycle: 122, Ballots: '{}' },
    { InitiativeID: 'C', Name: 'Market', Type: 'motion', Status: 'vetoed', VoteCycle: 122, MayoralAction: 'vetoed', MayoralActionCycle: 122, OverrideVoteCycle: 123, Ballots: '{}' },
    { InitiativeID: 'D', Name: 'Old', Type: 'motion', Status: 'passed', VoteCycle: 120, Ballots: '{}' },
  ];
  const text = slice.motionsBlock(rows, sign);
  assert.ok(/A "Park".*waiting on the Mayor/.test(text) && /B "Clinic".*signed by the Mayor at C122/.test(text) && /C "Market".*VETOED by the Mayor at C122 — the council's override vote is at C123/.test(text), text);
  assert.ok(/D "Old".*landing on its neighborhoods/.test(text));
  assert.ok(!/waiting on the Mayor/.test(slice.motionsBlock(rows, null)));
});

t('Mara promises: the override vote on the Mayor\'s veto closes a ballot promise (agy 12-17 F1)', () => {
  const mp = require('./maraPromises');
  const recOf = p => ({ promises: new Map([[p.promiseId, p]]), openIds: new Set([p.promiseId]) });
  const ctx = rows => ({ cycle: 1001, officeIds: new Map([['civic-office-council-d4', 'COUNCIL-D4']]), trackerRows: rows });
  const vet = { InitiativeID: 'INIT-930', Type: 'motion', Status: 'vetoed', ProposingOffice: 'COUNCIL-D2', ProposedCycle: '999', VoteCycle: '999',
    Ballots: JSON.stringify({ 'COUNCIL-D4': 'YES' }), OverrideBallots: JSON.stringify({ 'COUNCIL-D4': 'NO' }), OverrideVoteCycle: '1000' };
  const loose = { promiseId: 'P1', office: 'civic-office-council-d4', cycle: 999 };
  const ev = v => ({ promiseId: 'P1', status: 'kept', evidence: { type: 'ballot', initiativeId: 'INIT-930', value: v } });
  let r = mp.validateStatus(ev('NO'), ctx([vet]), recOf(loose)); assert.strictEqual(r.ok, true, r.why); assert.strictEqual(r.row.evidence.override, true);
  r = mp.validateStatus(ev('YES'), ctx([vet]), recOf(loose)); assert.strictEqual(r.ok, true, r.why); assert.strictEqual(r.row.evidence.override, undefined);
  // tied to the row, made after the vote and before the override: only the override is its ballot
  const tied = { promiseId: 'P1', office: 'civic-office-council-d4', cycle: 1000, initiativeId: 'INIT-930' };
  r = mp.validateStatus(ev('NO'), ctx([vet]), recOf(tied)); assert.strictEqual(r.ok, true, r.why);
  r = mp.validateStatus(ev('YES'), ctx([vet]), recOf(tied)); assert.ok(/is NO, not YES/.test(r.why), r.why);
  r = mp.validateStatus(ev('YES'), ctx([Object.assign({}, vet, { OverrideBallots: '', OverrideVoteCycle: '' })]), recOf(tied)); assert.ok(/vote was in C999, before the promise/.test(r.why), r.why);
});

t('deskPrompt (agy F1): her own city-wide motion shows its whole cost, as charged; a council motion shows none extra', () => {
  const cfg = require('../lib/civicMolds').moldsFromConfigRows(withKeys(baseRows, { civicMotionsOn: 1, civicMayorSignOn: 1, civicMayorSignFromCycle: 121 }));
  const money = require('../lib/civicMolds').money, park = cfg.molds.park.cost;
  const txt = desk.deskPrompt({ cycle: 122, balance: 5e8, purseBefore: null, moldCfg: cfg, spentThisWeek: 0, purseNow: null, items: [
    { InitiativeID: 'INIT-030', Name: 'Parks', Mold: 'park', AffectedNeighborhoods: 'Dimond; Laurel; Glenview', ProposingOffice: 'MAYOR-01', VoteCycle: 122 },
    { InitiativeID: 'INIT-031', Name: 'Park', Mold: 'park', AffectedNeighborhoods: 'Dimond, Laurel', ProposingOffice: 'COUNCIL-D4', VoteCycle: 122 } ] });
  assert.ok(txt.includes('In all: ' + money(park * 3) + ' (' + money(park) + ' for each of its 3 neighborhoods).'), txt);
  assert.strictEqual((txt.match(/In all:/g) || []).length, 1);
});
t('councilFloorLines (T4): her city-wide motion is costed once per hood; her record names what she brought, signed, vetoed', () => {
  const run = require('./cron-civic-run');
  const cfgRows = withKeys(baseRows, { civicMotionsOn: 1, civicMayorSignOn: 1, civicMayorSignFromCycle: 121 });
  const cfg = require('../lib/civicMolds').moldsFromConfigRows(cfgRows);
  const rows = [
    { InitiativeID: 'INIT-030', Name: 'Parks everywhere', Type: 'motion', Status: 'pending-vote', VoteCycle: 123, Mold: 'park', AffectedNeighborhoods: 'Dimond, Laurel, Glenview', Proposer: 'Avery Santana', ProposingOffice: 'MAYOR-01', Ballots: '{}' },
    { InitiativeID: 'INIT-031', Name: 'Clinic', Type: 'motion', Status: 'passed', VoteCycle: 122, Mold: 'clinic', AffectedNeighborhoods: 'Dimond', ProposingOffice: 'COUNCIL-D4', MayoralAction: 'signed', MayoralActionCycle: 122, Ballots: '{}' },
  ];
  const seats9 = []; for (let i = 1; i <= 9; i++) seats9.push({ officeId: 'COUNCIL-D' + i, holder: 'H' + i });
  const v = run.councilFloorLines({ cycle: 122, trackerRows: rows, floor: { on: true, cfg }, treasury: { rows: [{ BalanceAfter: 500000000 }] }, seats: seats9, proposals: { list: [] }, holderOf: () => '', mayorHolder: 'Avery Santana' });
  const text = v.lines.join('\n');
  const park = cfg.molds.park.cost;
  assert.ok(text.includes('INIT-030') && text.includes(require('../lib/civicMolds').money(park * 3) + ' from the treasury'), text);
  assert.ok(/MAYOR-01 Avery Santana: motions brought 1 \(INIT-030\); signed 1 \(INIT-031\); vetoed 0/.test(text), text);
});

(async () => {
  // every seat on its persona files for the run (D5 is on the seat template live; pinned in seatWake.test.js)
  const sw = require('./seatWake'); sw.SEAT_LIVE.clear();
  const head = ['InitiativeID', 'Name', 'Type', 'Status', 'VoteCycle', 'Notes', 'LastUpdated', 'AffectedNeighborhoods', 'Proposer', 'ProposingOffice', 'ProposedCycle',
    'Mold', 'Ballots', 'MayoralAction', 'MayoralActionCycle', 'VetoReason', 'OverrideVoteCycle', 'OverrideOutcome', 'Stage'];
  const rowOf = o => head.map(h => (o[h] === undefined ? '' : o[h]));
  const tracker = [head.slice(),
    rowOf({ InitiativeID: 'INIT-016', Name: 'Laurel Park', Type: 'motion', Status: 'passed', VoteCycle: 122, Mold: 'park', AffectedNeighborhoods: 'Laurel', ProposingOffice: 'COUNCIL-D9', Notes: 'Cycle 122: Passed 6-3. D1 yes' }),
    rowOf({ InitiativeID: 'INIT-017', Name: 'Dimond Clinic', Type: 'motion', Status: 'passed', VoteCycle: 122, Mold: 'clinic', AffectedNeighborhoods: 'Dimond', ProposingOffice: 'COUNCIL-D4' }),
    rowOf({ InitiativeID: 'INIT-018', Name: 'Night Market', Type: 'motion', Status: 'passed', VoteCycle: 122, Mold: 'event', AffectedNeighborhoods: 'Chinatown', ProposingOffice: 'COUNCIL-D2' }),
  ];
  const cfg = withKeys(baseRows, { civicMayorSignOn: 1, civicMayorSignFromCycle: 122, civicMotionsOn: 1 }).concat([['cycleCount', 122, '']]);
  const asObj = () => tracker.slice(1).map(r => { const o = {}; tracker[0].forEach((h, i) => { o[h] = r[i] == null ? '' : r[i]; }); return o; });
  const sheets = {
    async getSheetData(tab) { return tab === 'World_Config' ? cfg : tracker; },
    async getRawSheetData() { return tracker.map(r => r.slice()); },
    async getSheetAsObjects(tab) {
      if (tab === 'City_Treasury') return [{ BalanceAfter: 500000000 }];
      if (tab === 'Initiative_Tracker') return asObj();
      return [{ Cycle: 122, Neighborhood: 'Laurel', Sentiment: 0.1 }];
    },
    async resizeSheet() {}, async appendColumns(tab, row, col, hs) { hs.forEach((h, i) => { tracker[0][col + i] = h; }); },
    async appendRows(tab, rows) { rows.forEach(r => tracker.push(r)); },
    async updateRowFields(tab, row, fields) { Object.keys(fields).forEach(k => { const i = tracker[0].indexOf(k); if (i < 0) throw new Error('no column ' + k); tracker[row - 1][i] = fields[k]; }); },
  };
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-'));
  const civic = { readPersonaDir: () => 'persona', appendMoveLedger() {}, loadMoveLedgerFolded: () => new Map() };
  const mayor = { officeId: 'MAYOR-01', holder: 'Avery Santana', agentDir: 'civic-office-mayor', model: 'mayor-model', district: 'citywide' };
  const seats = []; for (let i = 1; i <= 9; i++) seats.push({ officeId: 'COUNCIL-D' + i, holder: 'H' + i, district: 'D' + i, agentDir: 'civic-office-council-d' + i, model: 'm' + i });
  const officeMap = { offices: [mayor].concat(seats) };
  const quiet = () => {};
  let deskAnswer = '', deskCalls = 0, lastPrompt = '';
  const callModel = async (model, system, user) => {
    if (model === 'mayor-model') { deskCalls++; lastPrompt = user; return { text: deskAnswer }; }
    const ids = [...user.matchAll(/id "([^"]+)"/g)].map(m => m[1]);
    return { text: JSON.stringify({ ballots: ids.map(id => ({ id, vote: Number(model.slice(1)) <= 6 ? 'YES' : 'NO', why: 'x' })) }) };
  };
  const row = id => { const o = {}; const r = tracker.find(x => x[0] === id); tracker[0].forEach((h, i) => { o[h] = r[i]; }); return o; };

  await tA('switch off: the desk is closed, no call', async () => {
    const off = Object.assign({}, sheets, { async getSheetData(tab) { return tab === 'World_Config' ? withKeys(baseRows, {}).concat([['cycleCount', 122, '']]) : tracker; } });
    const r = await desk.run({ cycle: 122, apply: true, sheets: off, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.on, false); assert.strictEqual(deskCalls, 0);
  });
  await tA('a fire under way: no call, no write', async () => {
    const r = await desk.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap, root, log: quiet, fireWindowOpen: () => true });
    assert.strictEqual(r.fence, true); assert.strictEqual(deskCalls, 0);
  });
  await tA('a purse past the treasury: refused, nothing written, asked again', async () => {
    deskAnswer = JSON.stringify({ purse: 900000000, decisions: [{ id: 'INIT-016', action: 'SIGN', why: 'yes' }] });
    const r = await desk.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.answered, 0); assert.strictEqual(row('INIT-016').MayoralAction, ''); assert.strictEqual(desk.pursePosted(root, 122), null);
  });
  await tA('a fire starts while she is asked: nothing written, her purse not kept', async () => {
    deskAnswer = JSON.stringify({ purse: 20000000, decisions: [{ id: 'INIT-016', action: 'SIGN', why: 'yes' }] });
    let n2 = 0; const flip = () => (n2++ > 0);
    const r = await desk.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap, root, log: quiet, fireWindowOpen: flip });
    assert.strictEqual(r.closed, true); assert.strictEqual(row('INIT-016').MayoralAction, ''); assert.strictEqual(desk.pursePosted(root, 122), null);
  });
  await tA('sign within the purse, veto one, a sign past what is left is refused and waits', async () => {
    // park 10M + clinic 25M > purse 20M: the park is signed, the clinic refused; the market vetoed
    deskAnswer = JSON.stringify({ purse: 20000000, decisions: [
      { id: 'INIT-016', action: 'SIGN', why: 'Laurel needs it' }, { id: 'INIT-017', action: 'SIGN', why: 'health' }, { id: 'INIT-018', action: 'VETO', why: 'noise' }] });
    const r = await desk.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.ok(/City treasury: \$500M/.test(lastPrompt) && /INIT-017/.test(lastPrompt));
    assert.strictEqual(r.written, 2); assert.strictEqual(r.refused, 1);
    assert.strictEqual(row('INIT-016').MayoralAction, 'signed'); assert.strictEqual(row('INIT-016').MayoralActionCycle, 122); assert.strictEqual(row('INIT-016').Status, 'passed');
    assert.strictEqual(row('INIT-017').MayoralAction, ''); assert.strictEqual(row('INIT-017').Status, 'passed');
    const v = row('INIT-018'); assert.strictEqual(v.Status, 'vetoed'); assert.strictEqual(v.OverrideVoteCycle, 123); assert.strictEqual(v.VetoReason, 'noise');
    assert.strictEqual(desk.pursePosted(root, 122), 20000000);
  });
  await tA('next tick: nothing new waits on her — no call', async () => {
    const before = deskCalls;
    const r = await desk.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(deskCalls, before); assert.strictEqual(r.asked, 0);
  });
  await tA('the floor: a fire starts while the seats are asked — nothing written', async () => {
    let n2 = 0; const flip = () => (n2++ > 0);
    const r = await floor.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap: { offices: seats }, root, log: quiet, fireWindowOpen: flip });
    assert.strictEqual(r.fence, true); assert.strictEqual(row('INIT-018').OverrideBallots || '', '');
  });
  await tA('the floor puts the veto to the nine: override ballots and date only, the veto and vote left as they were', async () => {
    const before = JSON.stringify(row('INIT-018').Ballots);
    const r = await floor.run({ cycle: 122, apply: true, sheets, civic, callModel, officeMap: { offices: seats }, root, log: quiet });
    assert.strictEqual(r.written, 1);
    const v = row('INIT-018');
    assert.strictEqual(v.Status, 'vetoed'); assert.strictEqual(JSON.stringify(v.Ballots), before); assert.strictEqual(v.VoteCycle, 122); assert.strictEqual(v.OverrideVoteCycle, 123);
    const ob = JSON.parse(v.OverrideBallots); assert.strictEqual(Object.keys(ob).length, 9); assert.strictEqual(ob['COUNCIL-D6'], 'YES'); assert.strictEqual(ob['COUNCIL-D7'], 'NO'); assert.strictEqual(Object.values(ob).filter(x => x === 'YES').length, 6);
    // the engine then counts it: 6 YES carry the override
    const ecfg = {}; cfg.slice(1).forEach(x => { ecfg[x[0]] = x[1]; });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'civicInitiativeEngine.js'), 'utf8'), c);
    const ix = {}; ['status', 'voteCycle', 'ballots', 'mold', 'notes', 'outcome', 'lastUpdated', 'proposedCycle', 'mayoral', 'mayoralCycle', 'overrideBallots', 'overrideVoteCycle', 'overrideOutcome']
      .forEach(k => { ix[k] = -1; });
    const hdr = tracker[0]; const map = { status: 'Status', voteCycle: 'VoteCycle', ballots: 'Ballots', mold: 'Mold', notes: 'Notes', lastUpdated: 'LastUpdated', proposedCycle: 'ProposedCycle',
      mayoral: 'MayoralAction', mayoralCycle: 'MayoralActionCycle', overrideBallots: 'OverrideBallots', overrideVoteCycle: 'OverrideVoteCycle', overrideOutcome: 'OverrideOutcome' };
    Object.keys(map).forEach(k => { ix[k] = hdr.indexOf(map[k]); });
    const er = tracker.find(x => x[0] === 'INIT-018');
    c.civicMotionStep_({ config: ecfg, now: 'NOW' }, er, ix, 123);
    assert.strictEqual(row('INIT-018').Status, 'passed'); assert.strictEqual(row('INIT-018').OverrideOutcome, 'PASSED');
  });
  await tA('next week: the refused clinic is asked again under a new purse', async () => {
    cfg.find(r => r[0] === 'cycleCount')[1] = 123;
    deskAnswer = JSON.stringify({ purse: 30000000, decisions: [{ id: 'INIT-017', action: 'SIGN', why: 'now' }] });
    const r = await desk.run({ cycle: 123, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.ok(/Last week you set \$20M/.test(lastPrompt), lastPrompt);
    assert.strictEqual(r.written, 1); assert.strictEqual(row('INIT-017').MayoralActionCycle, 123);
  });
  await tA('a new motion mid-week: her purse is shown, not asked; one she leaves out waits for next week', async () => {
    tracker.push(rowOf({ InitiativeID: 'INIT-019', Name: 'Glenview School', Type: 'motion', Status: 'passed', VoteCycle: 123, Mold: 'school', AffectedNeighborhoods: 'Glenview', ProposingOffice: 'COUNCIL-D5' }));
    deskAnswer = JSON.stringify({ decisions: [] });
    const before = deskCalls;
    const r = await desk.run({ cycle: 123, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(deskCalls, before + 1); assert.strictEqual(r.answered, 1);
    assert.ok(/Your purse this week is \$30M/.test(lastPrompt) && !/First: the purse/.test(lastPrompt), lastPrompt);
    const r2 = await desk.run({ cycle: 123, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(deskCalls, before + 1); assert.strictEqual(r2.asked, 0);
  });
  console.log('civicMayorDesk: ' + n + ' passed, 0 failed');
})().catch(e => { console.error('civicMayorDesk FAILED: ' + (e.stack || e.message)); process.exit(1); });
