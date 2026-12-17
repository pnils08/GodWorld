'use strict';
// civic.51 — the floor: pure pieces + one run against a fake sheet and a fake model.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const floor = require('./civicFloor');
const lib = require('../lib/civicMolds');
let n = 0; const t = (name, fn) => { fn(); n++; };
const tA = async (name, fn) => { await fn(); n++; };

// the engine's seeds are the fixture, so the two readers are checked on the same text
const c = { Logger: { log() {} } }; vm.createContext(c);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase01-config', 'engine94SheetContract.js'), 'utf8'), c);
const seeds = vm.runInContext('CIVIC51_CONFIG_SEEDS.concat(CIVIC51_NUMBER_SEEDS)', c);
const cfgRows = [['Key', 'Value', 'Description']].concat(seeds.map(x => [x[0], x[1], x[2]]));
const engineCfg = {}; seeds.forEach(x => { engineCfg[x[0]] = x[1]; });
c.engineCfg = engineCfg;

t('parity: the Node reader and the engine reader give the same molds', () => {
  const a = lib.moldsFromConfigRows(cfgRows), b = JSON.parse(JSON.stringify(vm.runInContext('civicMolds_({config: engineCfg})', c)));
  assert.deepStrictEqual(a.molds, b.molds); assert.strictEqual(a.failFactor, b.failFactor); assert.strictEqual(a.votesNeeded, b.votesNeeded);
  assert.strictEqual(a.on, false);
  assert.strictEqual(String(lib.MOLD_SHAPE), String(vm.runInContext('CIVIC51_MOLD_SHAPE', c)));
});
t('moldLine says the pass and the fail', () => {
  const m = lib.moldsFromConfigRows(cfgRows);
  const line = lib.moldLine('shopping', m.molds.shopping, m.failFactor);
  const sh = m.molds.shopping;   // the numbers are the sheet's to turn: the line is checked against the mold it was given
  assert.ok(line.includes(lib.money(sh.cost)) && line.includes('runs ' + sh.run + ' Cycles') && line.includes('retail +' + sh.effects.retail) &&
    line.includes('retail ' + +(sh.effects.retail * m.failFactor).toFixed(3)), line);
});

const seats = []; for (let i = 1; i <= 9; i++) seats.push({ officeId: 'COUNCIL-D' + i, holder: 'Holder ' + i, district: 'D' + i, agentDir: 'civic-office-council-d' + i, model: 'm' + i });
const districtHoods = d => ({ D1: ['West Oakland', 'Brooklyn'], D2: ['Chinatown', 'Downtown'], D4: ['Dimond', 'Glenview', 'Laurel'] }[d] || []);
const molds = lib.moldsFromConfigRows(cfgRows).molds;
const mv = (id, dir, payload, extra) => Object.assign({ moveId: id, type: 'propose', agentDir: dir, status: 'pending', cycle: 118, payload }, extra || {});

t('planFloor: a mold proposal is on the floor; an old-category one is not; outside the district is refused', () => {
  const p = floor.planFloor({ cycle: 119, molds, seats, districtHoods, trackerRows: [], moves: [
    mv('MV-1', 'civic-office-council-d2', { title: 'Chinatown Night Market', category: 'event', reach: 'hood', hoods: ['Chinatown'], problem: 'people want it' }),
    mv('MV-2', 'civic-office-council-d2', { title: 'Old style', category: 'economic', reach: 'hood', hoods: ['Chinatown'], budget: '$5M' }),
    mv('MV-3', 'civic-office-council-d2', { title: 'Wrong turf', category: 'park', reach: 'hood', hoods: ['Glenview'] }),
    mv('MV-4', 'civic-office-council-d4', { title: 'Whole district park', category: 'park', reach: 'district' }),
    mv('MV-5', 'civic-office-mayor', { title: 'Mayor idea', category: 'park', reach: 'hood', hoods: ['Dimond'] }),
    mv('MV-6', 'civic-office-council-d1', { title: 'Done already', category: 'park', reach: 'hood', hoods: ['Brooklyn'] }, { status: 'applied' }),
  ] });
  assert.deepStrictEqual(p.items.map(i => i.key), ['MV-1', 'MV-4']);
  assert.deepStrictEqual(p.items[1].hoods, ['Dimond', 'Glenview', 'Laurel']);
  assert.deepStrictEqual(p.rejected.map(r => r.moveId), ['MV-3', 'MV-5']);
});
t('planFloor (civic.55 T4): with her signature on the Mayor brings a city-wide motion — all, or hoods she names; no district; off the map refused', () => {
  const mayor = { officeId: 'MAYOR-01', holder: 'Avery Santana', agentDir: 'civic-office-mayor', district: 'citywide' };
  const allHoods = ['West Oakland', 'Brooklyn', 'Chinatown', 'Downtown', 'Dimond', 'Glenview', 'Laurel'];
  const p = floor.planFloor({ cycle: 119, molds, seats, districtHoods, trackerRows: [], mayor, allHoods, moves: [
    mv('MV-7', 'civic-office-mayor', { title: 'Parks for every neighborhood', category: 'park', reach: 'all' }),
    mv('MV-8', 'civic-office-mayor', { title: 'Two clinics', category: 'clinic', reach: 'hood', hoods: ['Dimond', 'Chinatown'] }),
    mv('MV-9', 'civic-office-mayor', { title: 'Her district', category: 'park', reach: 'district' }),
    mv('MV-10', 'civic-office-mayor', { title: 'Nowhere', category: 'park', reach: 'hood', hoods: ['Atlantis'] }),
  ] });
  assert.deepStrictEqual(p.items.map(i => i.key), ['MV-7', 'MV-8']);
  assert.deepStrictEqual(p.items[0].hoods, allHoods); assert.strictEqual(p.items[0].office, 'MAYOR-01'); assert.strictEqual(p.items[0].proposer, 'Avery Santana');
  assert.deepStrictEqual(p.rejected.map(r => r.moveId), ['MV-9', 'MV-10']);
  const prompt = floor.ballotPrompt(seats[0], p.items, Object.assign({ sign: { on: true, overrideVotes: 6 } }, lib.moldsFromConfigRows(cfgRows)), [], '');
  assert.ok(/the Mayor, city-wide — it costs its kind once for each neighborhood/.test(prompt), prompt);
});
t('planFloor (agy F3): her signature off, no mayor office is passed — her mold proposal is refused', () => {
  const p = floor.planFloor({ cycle: 119, molds, seats, districtHoods, trackerRows: [], mayor: null, allHoods: [], moves: [
    mv('MV-7', 'civic-office-mayor', { title: 'Parks for every neighborhood', category: 'park', reach: 'all' }) ] });
  assert.deepStrictEqual(p.items.length, 0); assert.deepStrictEqual(p.rejected.map(r => r.moveId), ['MV-7']);
});
t('ballot (agy F1): her motion names its whole cost', () => {
  const m = lib.moldsFromConfigRows(cfgRows);
  const prompt = floor.ballotPrompt(seats[0], [{ kind: 'vote', key: 'MV-7', title: 'Parks', office: 'MAYOR-01', proposer: 'Avery Santana', hoods: ['Dimond', 'Laurel'], mold: 'park', priorBallots: {} }], m, [], '');
  assert.ok(prompt.includes(lib.money(m.molds.park.cost * 2) + ' in all'), prompt);
});
t('planFloor: one seat files the same program twice in a week — it is on the floor once (G-EC94)', () => {
  const p = floor.planFloor({ cycle: 119, molds, seats, districtHoods, trackerRows: [], moves: [
    mv('MV-1', 'civic-office-council-d2', { title: 'Chinatown Night Market', category: 'event', reach: 'hood', hoods: ['Chinatown'] }),
    mv('MV-2', 'civic-office-council-d2', { title: 'chinatown  night market', category: 'event', reach: 'hood', hoods: ['Chinatown'] }),
  ] });
  assert.deepStrictEqual(p.items.map(i => i.key), ['MV-1']);
});

t('planFloor: a waiting motion row is on the floor with its ballots; a decided one is not; a minted proposal is not asked twice', () => {
  const rows = [
    { InitiativeID: 'INIT-020', Name: 'Chinatown Night Market', Type: 'motion', Status: 'pending-vote', Mold: 'event', AffectedNeighborhoods: 'Chinatown', ProposingOffice: 'COUNCIL-D2', ProposedCycle: 118, Ballots: '{"COUNCIL-D1":"YES","COUNCIL-D2":"NO-CALL"}' },
    { InitiativeID: 'INIT-021', Name: 'Decided', Type: 'motion', Status: 'passed', Mold: 'park', AffectedNeighborhoods: 'Dimond', ProposingOffice: 'COUNCIL-D4', ProposedCycle: 117 },
    { InitiativeID: 'INIT-009', Name: 'Old row', Type: 'vote', Status: 'proposed' },
  ];
  const p = floor.planFloor({ cycle: 119, molds, seats, districtHoods, trackerRows: rows, moves: [
    mv('MV-1', 'civic-office-council-d2', { title: 'chinatown  night market', category: 'event', reach: 'hood', hoods: ['Chinatown'] }) ] });
  assert.deepStrictEqual(p.items.map(i => i.key), ['INIT-020']);
  assert.strictEqual(p.items[0].priorBallots['COUNCIL-D1'], 'YES');
});
t('parseBallots: fenced JSON, unknown id, bad vote, double vote', () => {
  const r = floor.parseBallots('```json\n{"ballots":[{"id":"A","vote":"yes","why":"good"},{"id":"B","vote":"MAYBE"},{"id":"Z","vote":"NO"},{"id":"A","vote":"NO"}]}\n```', ['A', 'B']);
  assert.deepStrictEqual(r.byKey, { A: { vote: 'YES', why: 'good' } }); assert.strictEqual(r.problems.length, 3);
  assert.strictEqual(floor.parseBallots('I vote yes', ['A']).problems[0], 'no JSON object');
});
t('ballotCell: every seat named, a missing seat is NO-CALL, and the engine counts it', () => {
  const cell = floor.ballotCell(seats, { 'COUNCIL-D1': 'YES', 'COUNCIL-D2': 'NO', 'COUNCIL-D3': 'ABSTAIN' });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'civicInitiativeEngine.js'), 'utf8'), c);
  const tally = JSON.parse(JSON.stringify(c.civicCountBallots_(cell)));
  assert.deepStrictEqual([tally.yes, tally.no, tally.abstain, tally.noCall], [1, 1, 1, 6]);
});
t('ballotPrompt carries the mold line, the district numbers and the ids', () => {
  const m = lib.moldsFromConfigRows(cfgRows);
  const text = floor.ballotPrompt(seats[1], [{ key: 'MV-1', title: 'Night Market', mold: 'event', hoods: ['Chinatown'], office: 'COUNCIL-D2', proposer: 'Holder 2', why: 'people want it' }], m, ['- Chinatown: mood 0.06']);
  assert.ok(/id "MV-1"/.test(text) && /nightlife \+0\.08/.test(text) && /Chinatown: mood 0\.06/.test(text) && /5 YES votes of nine/.test(text));
});

t('the clinic line says illness on the pass side only; the treasury line carries the balance and the floor cost', () => {
  const m = lib.moldsFromConfigRows(cfgRows);
  const line = lib.moldLine('clinic', m.molds.clinic, m.failFactor);
  const [passSide, failSide] = line.split('If it fails:');
  assert.ok(/fewer people fall sick there/.test(passSide) && !/sick/.test(failSide) && !/health/.test(line), line);
  const rows = [{ Cycle: '118', BalanceAfter: '141880526' }, { Cycle: '118', BalanceAfter: '142011281' }];
  assert.strictEqual(lib.treasuryBalance(rows), 142011281); assert.strictEqual(lib.treasuryBalance([{ BalanceAfter: '' }]), null); assert.strictEqual(lib.treasuryLine([], 5), '');
  const money = lib.treasuryLine(rows, 21000000);
  assert.ok(/City treasury: \$142\.01M on hand\./.test(money) && /would cost \$21M if all pass/.test(money) && /lands weaker by the share unpaid/.test(money), money);
  assert.ok(!/would cost/.test(lib.treasuryLine(rows)));
  const text = floor.ballotPrompt(seats[1], [{ key: 'MV-1', title: 'Night Market', mold: 'event', hoods: ['Chinatown'], office: 'COUNCIL-D2', proposer: 'Holder 2', why: '' }], m, [], money);
  assert.ok(text.indexOf(money) > 0 && text.indexOf(money) < text.indexOf('On the floor:'));
});

// M6 — the propose side
const os2 = require('os');
const beatsRoot = on => { const r = fs.mkdtempSync(path.join(os2.tmpdir(), 'floorbeats-')); fs.mkdirSync(path.join(r, 'output', 'beats'), { recursive: true });
  fs.writeFileSync(path.join(r, 'output', 'beats', 'Civic_Motion_Config.jsonl'), seeds.map(x => JSON.stringify({ Key: x[0], Value: x[0] === 'civicMotionsOn' ? on : x[1] })).join('\n') + '\n'); return r; };
t('the weekly dump reader: on, off, absent', () => {
  assert.strictEqual(lib.loadMoldsFromBeats(beatsRoot(1)).on, true);
  assert.strictEqual(lib.loadMoldsFromBeats(beatsRoot(0)).on, false);
  assert.strictEqual(lib.loadMoldsFromBeats(fs.mkdtempSync(path.join(os2.tmpdir(), 'nobeats-'))), null);
});
t('the move gate: a district seat\'s mold proposal needs no budget when the floor is open; closed, or the mayor, it is the old rule', () => {
  const civicRun = require('./cron-civic-run');
  const d2 = { officeId: 'COUNCIL-D2', district: 'D2', agentDir: 'civic-office-council-d2' };
  const move = [{ type: 'propose', title: 'Chinatown Night Market', category: 'event', reach: 'district', purpose: 'people want it' }];
  const base = { boardIds: new Set(), childToParent: {}, cycle: 118, confrontations: [], answeredConfrontationIds: new Set() };
  const open = civicRun.validateDatawakeMoves(move, Object.assign({ office: d2, moldCfg: lib.loadMoldsFromBeats(beatsRoot(1)) }, base));
  assert.strictEqual(open.accepted.length, 1, JSON.stringify(open.rejected));
  assert.strictEqual(open.accepted[0].payload.category, 'event'); assert.ok(open.accepted[0].payload.hoods.length > 0);
  const closed = civicRun.validateDatawakeMoves(move, Object.assign({ office: d2, moldCfg: lib.loadMoldsFromBeats(beatsRoot(0)) }, base));
  assert.strictEqual(closed.accepted.length, 0);
  const mayor = civicRun.validateDatawakeMoves([Object.assign({}, move[0], { reach: 'all' })], Object.assign({ office: { officeId: 'MAYOR-01', district: 'citywide', agentDir: 'civic-office-mayor' }, moldCfg: lib.loadMoldsFromBeats(beatsRoot(1)) }, base));
  assert.strictEqual(mayor.accepted.length, 0);
  // civic.55 T4: with her signature on, her mold proposal is a motion (reach all = every hood)
  const signRoot = beatsRoot(1); fs.appendFileSync(path.join(signRoot, 'output', 'beats', 'Civic_Motion_Config.jsonl'), JSON.stringify({ Key: 'civicMayorSignOn', Value: 1 }) + '\n' + JSON.stringify({ Key: 'civicMayorSignFromCycle', Value: 121 }) + '\n');
  const mayorOn = civicRun.validateDatawakeMoves([Object.assign({}, move[0], { reach: 'all' })], Object.assign({ office: { officeId: 'MAYOR-01', district: 'citywide', agentDir: 'civic-office-mayor' }, moldCfg: lib.loadMoldsFromBeats(signRoot) }, base));
  assert.strictEqual(mayorOn.accepted.length, 1, JSON.stringify(mayorOn.rejected)); assert.ok(mayorOn.accepted[0].payload.hoods.length > 9);
  { assert.strictEqual(civicRun.motionProposalTest(signRoot)({ agentDir: 'civic-office-mayor', payload: { category: 'park' } }), true); assert.strictEqual(civicRun.motionProposalTest(beatsRoot(1))({ agentDir: 'civic-office-mayor', payload: { category: 'park' } }), false); }
  const menu = require('./buildCivicOfficeSlice').loadCategoryMenu(signRoot, { officeId: 'MAYOR-01' });
  assert.strictEqual(menu.motions, true); assert.ok(/costs its kind once for each/.test(menu.text), menu.text);
});
t('the pack menu: molds for a district seat when the floor is open, the old categories otherwise', () => {
  const slice = require('./buildCivicOfficeSlice');
  const m = slice.loadCategoryMenu(beatsRoot(1), { officeId: 'COUNCIL-D2' });
  assert.strictEqual(m.motions, true); assert.deepStrictEqual(m.list.map(x => x.key).sort(), Object.keys(molds).sort()); assert.ok(/If it passes/.test(m.text) && /5 YES/.test(m.text));
  assert.ok(!slice.loadCategoryMenu(beatsRoot(0), { officeId: 'COUNCIL-D2' }).motions);
  assert.ok(!slice.loadCategoryMenu(beatsRoot(1), { officeId: 'MAYOR-01' }).motions);
});

t('the pack: a motion is never a board row; it is listed under the board with its count', () => {
  const slice = require('./buildCivicOfficeSlice');
  const rows = [
    { InitiativeID: 'INIT-020', Name: 'Chinatown Night Market', Type: 'motion', Status: 'passed', VoteCycle: 120, Mold: 'event', AffectedNeighborhoods: 'Chinatown', Proposer: 'Holder 2', ProposingOffice: 'COUNCIL-D2', Ballots: '{"COUNCIL-D1":"YES","COUNCIL-D2":"YES","COUNCIL-D3":"NO","COUNCIL-D4":"NO-CALL"}' },
    { InitiativeID: 'INIT-021', Name: 'Old one', Type: 'motion', Status: 'resolved', VoteCycle: 110, Mold: 'park', AffectedNeighborhoods: 'Dimond', Ballots: '{}' },
    { InitiativeID: 'INIT-022', Name: 'Waiting', Type: 'motion', Status: 'pending-vote', VoteCycle: 121, Mold: 'park', AffectedNeighborhoods: 'Dimond', Ballots: '' },
  ];
  const text = slice.motionsBlock(rows);
  assert.ok(/INIT-020 .*PASSED at C120 \(2 yes, 1 no\)/.test(text), text); assert.ok(/INIT-022 .*on the floor, vote at C121/.test(text)); assert.ok(!/INIT-021/.test(text));
  assert.strictEqual(slice.motionsBlock([{ InitiativeID: 'INIT-001', Type: 'vote', Status: 'passed' }]), '');
  assert.strictEqual(slice.boardRowsFor({ officeId: 'MAYOR-01', district: 'citywide' }, rows, {}, { cycle: 120, config: null }).length, 0);
});

(async () => {
  // the floor's own run: every seat on its persona files (seatWake's switch emptied for the run; D5 live since 2026-12-10 —
  // a live seat's system turn on the floor is pinned in seatWake.test.js)
  const sw = require('./seatWake'); const wasLive = [...sw.SEAT_LIVE]; sw.SEAT_LIVE.clear();
  // one run: fake sheet, fake model; D3's call fails the first time and is asked again on the second run
  const head = ['InitiativeID', 'Name', 'Type', 'Status', 'VoteCycle', 'Notes', 'LastUpdated', 'AffectedNeighborhoods', 'Proposer', 'ProposingOffice', 'ProposedCycle'];
  const tracker = [head.slice(), ['INIT-015', 'Old row', 'vote', 'proposed', '', '', '', 'Ivy Hill', '', '', '']];
  const grid = { cols: head.length };
  const cfg = cfgRows.map(r => r.slice()).concat([['cycleCount', 119, '']]);
  const sheets = {
    async getSheetData(tab) { return tab === 'World_Config' ? cfg : tracker; },
    async getRawSheetData() { return tracker.map(r => r.slice()); },
    async getSheetAsObjects(tab) { if (tab !== 'Initiative_Tracker') return [{ Cycle: 119, Neighborhood: 'Chinatown', Sentiment: 0.06, RetailVitality: 9, NightlifeProfile: 1, CrimeIndex: 1 }];
      return tracker.slice(1).map(r => { const o = {}; tracker[0].forEach((h, i) => { o[h] = r[i] == null ? '' : r[i]; }); return o; }); },
    // the grid is honest: 11 columns wide until resized; a header lands at the 0-indexed column it is sent to
    async resizeSheet(tab, cols) { grid.cols = Math.max(grid.cols, cols); },
    async appendColumns(tab, row, col, hs) { if (col >= grid.cols) throw new Error('exceeds grid limits'); hs.forEach((h, i) => { tracker[0][col + i] = h; }); for (let i = 0; i < tracker[0].length; i++) if (tracker[0][i] === undefined) tracker[0][i] = ''; },
    async appendRows(tab, rows) { rows.forEach(r => tracker.push(r)); },
    async updateRowFields(tab, row, fields) { Object.keys(fields).forEach(k => { tracker[row - 1][tracker[0].indexOf(k)] = fields[k]; }); },
  };
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'floor-'));
  const statusLines = [];
  const civic = { moveWeekForClose: cy => cy - 1, readPersonaDir: () => 'persona', appendMoveLedger: (r, c, lines) => { lines.forEach(l => statusLines.push(Object.assign({ week: c }, l))); },
    loadMoveLedgerFolded: () => new Map([['MV-1', mv('MV-1', 'civic-office-council-d2', { title: 'Chinatown Night Market', category: 'event', reach: 'hood', hoods: ['Chinatown'], problem: 'people want it' })]]) };
  let calls = 0, failD3 = true;
  const callModel = async (model, system, user) => { calls++;
    if (model === 'm3' && failD3) throw new Error('rate limited');
    const id = (user.match(/id "([^"]+)"/) || [])[1];
    return { text: JSON.stringify({ ballots: [{ id, vote: Number(model.slice(1)) <= 5 ? 'YES' : 'NO', why: 'because' }] }) }; };
  const officeMap = { offices: seats };
  const quiet = () => {};

  await tA('a sheet with no civic.51 rows yet is a closed floor, not a fault', async () => {
    const bare = Object.assign({}, sheets, { async getSheetData(tab) { return tab === 'World_Config' ? [['Key', 'Value'], ['cycleCount', 119]] : tracker; } });
    const r = await floor.run({ cycle: 119, apply: true, sheets: bare, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.on, false); assert.strictEqual(calls, 0);
  });
  await tA('closed when civicMotionsOn is 0', async () => {
    const r = await floor.run({ cycle: 119, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.on, false); assert.strictEqual(calls, 0); assert.strictEqual(tracker.length, 2);
  });
  cfg.find(r => r[0] === 'civicMotionsOn')[1] = 1;
  await tA('dry: asks the seats, writes nothing', async () => {
    const r = await floor.run({ cycle: 119, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.dry, true); assert.strictEqual(tracker.length, 2); assert.strictEqual(calls, 9);
  });
  await tA('apply: only the seat with no ballot is asked again; the proposal is minted once with its ballots', async () => {
    const r = await floor.run({ cycle: 119, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(calls, 10); assert.strictEqual(r.written, 1); assert.strictEqual(tracker.length, 3);
    const row = {}; tracker[0].forEach((h, i) => { row[h] = tracker[2][i]; });
    assert.deepStrictEqual(tracker[0].slice(head.length), ['Ballots', 'Mold']);   // the two headers sit in the first two free columns, no blank between
    assert.strictEqual(row.InitiativeID, 'INIT-016'); assert.strictEqual(row.Type, 'motion'); assert.strictEqual(row.Status, 'pending-vote');
    assert.strictEqual(row.VoteCycle, 120); assert.strictEqual(row.Mold, 'event'); assert.strictEqual(row.AffectedNeighborhoods, 'Chinatown');
    assert.strictEqual(statusLines.length, 1); assert.strictEqual(statusLines[0].moveId, 'MV-1'); assert.strictEqual(statusLines[0].status, 'floor'); assert.strictEqual(statusLines[0].week, 118); assert.ok(/INIT-016/.test(statusLines[0].detail));
    const b = JSON.parse(row.Ballots); assert.strictEqual(b['COUNCIL-D3'], 'NO-CALL'); assert.strictEqual(b['COUNCIL-D1'], 'YES'); assert.strictEqual(b['COUNCIL-D9'], 'NO');
  });
  failD3 = false;
  await tA('next tick: D3 answers, the same row is rewritten, nothing is minted twice', async () => {
    const r = await floor.run({ cycle: 119, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(calls, 11); assert.strictEqual(tracker.length, 3);
    const b = JSON.parse(tracker[2][tracker[0].indexOf('Ballots')]); assert.strictEqual(b['COUNCIL-D3'], 'YES');
    assert.strictEqual(r.written, 1);
  });
  await tA('all nine in: no call, no rewrite, the row still stands', async () => {
    const r = await floor.run({ cycle: 119, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(calls, 11); assert.strictEqual(tracker.length, 3); assert.strictEqual(r.written, 0);
  });
  await tA('a row the fire already decided is never rewritten', async () => {
    tracker[2][tracker[0].indexOf('Status')] = 'passed';
    const before = tracker[2][tracker[0].indexOf('Ballots')];
    const r = await floor.run({ cycle: 119, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(tracker[2][tracker[0].indexOf('Ballots')], before); assert.strictEqual(tracker.length, 3);
    assert.ok(!r.written);
  });
  await tA('a fire that starts while the seats are asked: nothing is written', async () => {
    tracker[2][tracker[0].indexOf('Status')] = 'pending-vote'; tracker[2][tracker[0].indexOf('Ballots')] = '';
    let reads = 0; const moving = Object.assign({}, sheets, { async getSheetData(tab) { if (tab !== 'World_Config') return tracker; reads++; return reads >= 2 ? cfg.map(r => r[0] === 'cycleCount' ? ['cycleCount', 120, ''] : r) : cfg; } });
    const r = await floor.run({ cycle: 119, apply: true, sheets: moving, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.closed, true); assert.strictEqual(tracker[2][tracker[0].indexOf('Ballots')], '');
  });
  await tA('a refused proposal is told once on the week\'s record', async () => {
    const before = statusLines.length;
    const civic2 = Object.assign({}, civic, { loadMoveLedgerFolded: () => new Map([['MV-9', mv('MV-9', 'civic-office-council-d2', { title: 'Wrong turf', category: 'park', reach: 'hood', hoods: ['Glenview'] })], ['MV-1', mv('MV-1', 'civic-office-council-d2', { title: 'Chinatown Night Market', category: 'event', reach: 'hood', hoods: ['Chinatown'] })]]) });
    await floor.run({ cycle: 119, apply: true, sheets, civic: civic2, callModel, officeMap, root, log: quiet });
    await floor.run({ cycle: 119, apply: true, sheets, civic: civic2, callModel, officeMap, root, log: quiet });
    const mine = statusLines.slice(before).filter(l => l.moveId === 'MV-9');
    assert.strictEqual(mine.length, 1); assert.strictEqual(mine[0].status, 'rejected'); assert.ok(/outside D2/.test(mine[0].detail));
  });
  await tA('a child area is its parent hood: accepted by the move gate, on the floor under the parent', async () => {
    const mapSheet = Object.assign({}, sheets, { async getSheetAsObjects(tab) { if (tab === 'Initiative_Tracker') return sheets.getSheetAsObjects(tab);
      return [{ Cycle: 119, Neighborhood: 'Downtown', ChildAreas: 'Old Oakland, City Center', Sentiment: 0.2, RetailVitality: 16, NightlifeProfile: 1.1, CrimeIndex: 1 }, { Cycle: 119, Neighborhood: 'Chinatown', ChildAreas: '', Sentiment: 0.06 }]; } });
    const seen = [];
    const civic3 = Object.assign({}, civic, { loadMoveLedgerFolded: () => new Map([['MV-7', mv('MV-7', 'civic-office-council-d2', { title: 'Old Oakland Arcade', category: 'shopping', reach: 'hood', hoods: ['Old Oakland', 'Downtown'] })]]) });
    await floor.run({ cycle: 119, sheets: mapSheet, civic: civic3, callModel, officeMap, root: fs.mkdtempSync(path.join(os.tmpdir(), 'floor-child-')), log: m => seen.push(m) });
    assert.ok(seen.some(m => /Old Oakland Arcade.*shopping → Downtown\]/.test(m)), seen.join(' | '));
    assert.ok(!seen.some(m => /not on the floor/.test(m)));
  });
  await tA('a closed floor tells a pending mold proposal once; a dry run tells nothing', async () => {
    cfg.find(r => r[0] === 'civicMotionsOn')[1] = 0;
    const r2 = beatsRoot(1); const lines = [];
    const civic4 = { moveWeekForClose: cy => cy - 1, appendMoveLedger: (r, c, ls) => { ls.forEach(l => lines.push(l)); },
      loadMoveLedgerFolded: () => new Map([['MV-8', Object.assign(mv('MV-8', 'civic-office-council-d2', { title: 'A park', category: 'park', reach: 'district' }), lines.find(l => l.moveId === 'MV-8') || {})], ['MV-OLD', mv('MV-OLD', 'civic-office-council-d2', { title: 'Old', category: 'economic', budget: '$5M', reach: 'district' })]]) };
    const dry = await floor.run({ cycle: 119, sheets, civic: civic4, callModel, officeMap, root: r2, log: quiet });
    assert.strictEqual(dry.on, false); assert.strictEqual(lines.length, 0);
    const a = await floor.run({ cycle: 119, apply: true, sheets, civic: civic4, callModel, officeMap, root: r2, log: quiet });
    assert.strictEqual(a.told, 1); assert.strictEqual(lines[0].moveId, 'MV-8'); assert.strictEqual(lines[0].status, 'rejected'); assert.ok(/unavailable/.test(lines[0].detail));
    const b = await floor.run({ cycle: 119, apply: true, sheets, civic: civic4, callModel, officeMap, root: r2, log: quiet });
    assert.strictEqual(b.told, 0); assert.strictEqual(lines.length, 1);
    cfg.find(r => r[0] === 'civicMotionsOn')[1] = 1;
  });
  await tA('a state file that will not parse is started again and nothing is minted twice', async () => {
    fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'floor_c119.json'), '{"cycle":119,"ballo');
    const rowsBefore = tracker.length;
    const r = await floor.run({ cycle: 119, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.on, true); assert.strictEqual(tracker.length, rowsBefore);
  });
  await tA('a floor for a Cycle the sheet has left is closed', async () => {
    const r = await floor.run({ cycle: 118, apply: true, sheets, civic, callModel, officeMap, root, log: quiet });
    assert.strictEqual(r.closed, true);
  });
  wasLive.forEach((x) => sw.SEAT_LIVE.add(x));
  console.log('civicFloor: ' + n + ' passed, 0 failed');
})().catch(e => { console.error('civicFloor FAILED: ' + (e.stack || e.message)); process.exit(1); });
