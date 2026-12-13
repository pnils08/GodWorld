'use strict';
// pipeline.110 Task 10 — the worker template (scripts/workerWake.js). Synthetic fixtures only; no sheet, page or model is called.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ww = require('./workerWake');

const CRIME = [
  { Neighborhood: 'Alpha', ResponseTimeAvg: '11.7', ClearanceRate: '0.25', IncidentCount: '6', LastUpdated: '115', Trend: 'steady', Hotspot: '', PressureRatio: '1.12' },
  { Neighborhood: 'Beta', ResponseTimeAvg: '11.8', ClearanceRate: '0.18', IncidentCount: '6', LastUpdated: '115', Trend: 'steady', Hotspot: '', PressureRatio: '0.97' },
  { Neighborhood: 'Gamma', ResponseTimeAvg: '10.7', ClearanceRate: '0.18', IncidentCount: '8', LastUpdated: '115', Trend: 'falling', Hotspot: '', PressureRatio: '1.12' },
];
const PREV = CRIME.map((r) => ({ ...r, LastUpdated: '114', IncidentCount: '5' }));
const census = (cycle, scope, hood, arrests, open, close, exits) => ({ Cycle: String(cycle), System: 'judicial', GeographicScope: scope, Neighborhood: hood, IntakeType: 'arrest',
  TotalIntakes: String(arrests), OpeningOccupancy: String(open), ClosingOccupancy: String(close), Exits: String(exits) });
const SHEETS = {
  Crime_Metrics: CRIME,
  Care_Justice_Census: [census(114, 'city', '', 43, 56, 72, 27), census(115, 'city', '', 24, 72, 67, 29), census(114, 'neighborhood', 'Alpha', 3, 2, 4, 1), census(115, 'neighborhood', 'Alpha', 1, 4, 4, 1),
    { ...census(115, 'city', '', 34, 0, 69, 0), System: 'hospital' }, { ...census(115, 'city', '', 24, 72, 67, 29), IntakeType: 'all' }],
  Chaos_Cars: [{ CycleId: '114', VehicleType: 'cop_car', TargetScope: 'neighborhood', TargetId: 'Alpha', DiceOutcome: 'ticket', PrimaryMetric: 'CrimeIndex', MetricMagnitude: '-0.1' },
    { CycleId: '114', VehicleType: 'cop_car', TargetScope: 'citizen', TargetId: 'POP-00518', DiceOutcome: 'helped_by_police', PrimaryMetric: 'Recovering', MetricMagnitude: '0' },
    { CycleId: '115', VehicleType: 'mail_truck', TargetScope: 'business', TargetId: 'BIZ-1', DiceOutcome: 'x', PrimaryMetric: 'Growth_Rate', MetricMagnitude: '1' }],
  City_Treasury: [{ Cycle: '115', Entry: 'REVENUE', Amount: '107362', Counterparty: 'COURT', Note: '24 cleared charges' }, { Cycle: '115', Entry: 'REVENUE', Amount: '5000000', Counterparty: 'WEEKLY-ALLOCATION', Note: 'x' }],
};
const OFFICE_MAP = { offices: [{ officeId: 'CHIEF-POLICE', popid: 'POP-00136', holder: 'Rafael Montez', title: 'Police Chief', agentDir: 'civic-office-police-chief', model: 'm' },
  { officeId: 'COUNCIL-D1', popid: 'POP-00001', holder: 'A Seat', title: 'City Council District 1', agentDir: 'civic-office-council-d1' }] };
const doc = (cycle, type, content, extra) => ({ content, createdAt: '2026-11-13T00:00:00Z', metadata: Object.assign({ cycle, type }, extra) });

function workspace(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'worker-wake-'));
  const clean = () => fs.rmSync(root, { recursive: true, force: true });
  let out;
  try {
    fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
    fs.mkdirSync(path.join(root, 'output', 'mara-directives'), { recursive: true });
    out = fn(root);
  } catch (e) { clean(); throw e; }
  if (out && typeof out.then === 'function') return out.finally(clean);   // an async test keeps its folder until it settles
  clean();
  return out;
}
function writeMoves(root, cycle, rows) { fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c' + cycle + '.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n'); }
function deps(root, over) {
  return Object.assign({
    root,
    sheets: { getSheetAsObjects: async (tab) => SHEETS[tab] || [], getRawSheetData: async (tab) => { const r = SHEETS[tab] || []; return r.length ? [Object.keys(r[0])].concat(r.map((x) => Object.values(x))) : [[]]; } },
    page: {
      searchPage_: async () => ({ results: [doc(102, 'office-position', 'Six additional patrol units redeployed.', { kind: 'datawake' }), doc(102, 'tension', 'why?', { kind: 'open' }), doc(115, 'reflection', 'That clearance rate still sticks with me.')] }),
      recentPage_: async () => ({ results: [doc(115, 'tension', 'how?', { kind: 'open' }), doc(115, 'reflection', 'That clearance rate still sticks with me.'), doc(115, 'office-position', 'nothing to state', { kind: 'datawake' }), doc(114, 'reflection', 'Look, I do not hide from the numbers.'), doc(112, 'reflection', 'an older one')] }),
    },
    wp: { buildPool: async () => [{ popId: 'POP-00136', first: 'Rafael', last: 'Montez', cur: {} }, { popId: 'POP-00518', first: 'Chase', last: 'West', cur: {} }],
      loadOfficeHolders: async () => ({ byPop: { 'POP-00136': { title: 'Police Chief' } } }), identityLine: (c) => 'You are ' + c.first + ' ' + c.last + '. You hold the office of ' + c.office.title + '.' },
    dials: { disposition: () => 'steady' },
    readPrev: () => PREV,
  }, over || {});
}

test('highLow names every neighborhood that ties and skips a column that is not numbers', () => {
  const hl = ww.highLow(CRIME, ['ResponseTimeAvg', 'ClearanceRate', 'Trend', 'PressureRatio'], 'Neighborhood');
  assert.deepEqual(hl.map((r) => r.Column), ['ResponseTimeAvg', 'ClearanceRate', 'PressureRatio']);
  assert.equal(hl[0].Highest, '11.8 — Beta');
  assert.equal(hl[0].Lowest, '10.7 — Gamma');
  assert.equal(hl[1].Lowest, '0.18 — Beta, Gamma');
  assert.equal(hl[2].Highest, '1.12 — Alpha, Gamma');
});

test('patrolInForce: a setting filed in a week stands from the next Cycle; the latest of a week wins; none is the default', () => {
  const moves = [{ type: 'patrol', cycle: 115, at: '2026-11-10T00:00:00Z', payload: { strategy: 'suppress_hotspots' } }, { type: 'patrol', cycle: 115, at: '2026-11-12T00:00:00Z', payload: { strategy: 'community_presence' } },
    { type: 'work', cycle: 114, payload: {} }];
  assert.equal(ww.patrolInForce(moves, 115), 'balanced (default)');
  assert.equal(ww.patrolInForce(moves, 116), 'community_presence');
  assert.equal(ww.patrolInForce([], 116), 'balanced (default)');
});

test('askAndWhy keeps her ask and her reason and drops the folder path and form fields', () => {
  const block = '## Rafael Montez — Police Chief\n\n- **Agent:** `.claude/agents/civic-office-police-chief/`\n- **Address:** Transmit the plan.\n- **Why:** Metrics are strained.\n- **Acceptance:** A memo.\n- **Silence consequence:** Confusion.';
  assert.equal(ww.askAndWhy(block), 'Transmit the plan. Metrics are strained.');
});

test('pastDecisions finds one person by POPID under any key, joins an answer to its question, and drops rejected moves', () => workspace((root) => {
  fs.writeFileSync(path.join(root, 'output', 'mara-directives', 'mara_directive_c105_AUTO.txt'),
    '# C105\n\n---\n## Rafael Montez — Police Chief\n\n- **Agent:** `.claude/agents/civic-office-police-chief/`\n- **Address:** Transmit the plan.\n- **Why:** Metrics are strained.\n- **Acceptance:** A memo.\n');
  writeMoves(root, 110, [{ moveId: 'MV-110-a', cycle: 110, popid: 'POP-00136', agentDir: 'civic-office-police-chief', type: 'answer', status: 'pending', payload: { confrontationId: 'CONF-105-x', text: 'Done.', directiveCycle: 105, confrontationSeat: 'civic-office-police-chief' } },
    { moveId: 'MV-110-b', cycle: 110, popid: 'POP-00999', agentDir: 'other', type: 'work', status: 'pending', payload: { initiativeId: 'INIT-001' } }]);
  writeMoves(root, 115, [{ moveId: 'MV-115-a', cycle: 115, popid: 'pop-00136', agentDir: 'STAFF-X', type: 'patrol', status: 'pending', payload: { strategy: 'balanced', note: 'flat' } },
    { moveId: 'MV-115-a', cycle: 115, popid: 'POP-00136', type: 'patrol', status: 'applied', payload: { strategy: 'balanced' } },
    { moveId: 'MV-115-a:rej0', cycle: 115, popid: 'POP-00136', type: 'propose', status: 'rejected', payload: { title: 'x' } }]);
  const d = ww.pastDecisions('POP-00136', 'civic-office-police-chief', { root });
  assert.equal(d.length, 2);
  assert.deepEqual([d[0].cycle, d[0].type, d[0].said], [110, 'answer', 'Done.']);
  assert.equal(d[0].question, 'Transmit the plan. Metrics are strained.');
  assert.match(d[0].askedBy, /Mara Vance, City Planning Director \(Cycle 105\)/);
  assert.deepEqual([d[1].cycle, d[1].type, d[1].said], [115, 'patrol', 'strategy: balanced; note: flat']);
}));

test('gatherMemory: a statement stored as the words alone (pipeline.112) is labelled by its type, action and signal from metadata', async () => {
  const plain = { content: 'Six additional patrol units redeployed.', metadata: { cycle: 116, type: 'office-position', kind: 'datawake', signal: 'response 9 min' } };
  const sunday = { content: 'I will not sign it.', metadata: { cycle: 115, type: 'office-position', kind: 'cascade', topic: 'Budget', speaker: 'Rafael Montez' } };
  const m = await ww.gatherMemory('POP-00136', 'crime', deps('/nowhere', { page: {
    searchPage_: async () => ({ results: [plain, sunday, { content: 'why?', metadata: { cycle: 116, type: 'tension', kind: 'open' } }] }),
    recentPage_: async () => ({ results: [] }) } }));
  assert.deepEqual(m.entries.map((e) => e.text), ['Your public statement: Six additional patrol units redeployed. | signal: response 9 min', 'Your public statement: [Budget] Rafael Montez — I will not sign it.']);
});

test('gatherMemory: his newest own words first, searched entries after, statements labelled, open-question lines out, the Cycle and never a date', async () => {
  const m = await ww.gatherMemory('POP-00136', 'crime', deps('/nowhere'));
  assert.deepEqual(m.entries.map((e) => e.text), ['That clearance rate still sticks with me.', 'Look, I do not hide from the numbers.', 'Your public statement: Six additional patrol units redeployed.']);
  assert.deepEqual(m.entries.map((e) => e.when), ['Cycle 115', 'Cycle 114', 'Cycle 102']);
  assert.equal(m.newest, 2);
  assert.ok(!JSON.stringify(m).includes('2026-'));
});

test('gatherMemory: a failed read is no memory this wake, not an error', async () => {
  const m = await ww.gatherMemory('POP-00136', 'crime', deps('/nowhere', { page: { searchPage_: async () => { throw new Error('store down'); }, recentPage_: async () => { throw new Error('store down'); } } }));
  assert.deepEqual(m.entries, []);
});

test('buildWake, the chief on his own wake, lean: who he is, his job, his memory; this Cycle of his records, the patrol table whole; his decisions; the weekly report last', async () => workspace(async (root) => {
  writeMoves(root, 114, [{ moveId: 'MV-114-a', cycle: 114, popid: 'POP-00136', type: 'patrol', status: 'pending', at: '2026-11-05T00:00:00Z', payload: { strategy: 'suppress_hotspots', note: 'x' } }]);
  const w = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root) });
  assert.match(w.system, /^You are Rafael Montez\. You hold the office of Police Chief\. Your temperament: steady\.\n\nYou run the city's police department\. Your job is to answer for the city's crime and policing — [^\n]*the patrol strategy you set — when the Mayor, the council or the press ask, and in your weekly report on the record\. You answer from your records and from what you read with your tools; what they do not hold, you say they do not hold\.\n\nFrom your own memory:\n- \(Cycle 115\)/);
  assert.equal(w.lean, true);
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(w.system), 'no calendar date in the system turn');
  assert.ok(!w.user.includes('.claude/agents'), 'no folder path in the user turn');
  assert.ok(w.user.startsWith('Crime by neighborhood, Cycle 115:\nNeighborhood | ResponseTimeAvg | ClearanceRate | IncidentCount | LastUpdated | Trend | Hotspot | PressureRatio\n'), 'the sheet as it stands, the blank column included');
  // a title names its data and nothing else: no note on what the data lacks, means or shows
  assert.ok(!/keeps this Cycle only|No reading|recorded under it|none this Cycle/.test(w.user));
  assert.match(w.user, /\n\nCitywide by Cycle:\nCycle \| Patrol strategy in force \|/);
  assert.match(w.user, /ResponseTimeAvg \| 11\.8 — Beta \| 10\.7 — Gamma/);
  // the loop: the setting in force beside what was recorded under it; last Cycle's sheet joins when the previous dump is that Cycle
  assert.match(w.user, /114 \| balanced \(default\) \| 43 \| 56 \| 72 \| 27 \| 15 \| 11\.4 \| 0\.203/);
  assert.match(w.user, /115 \| suppress_hotspots \| 24 \| 72 \| 67 \| 29 \| 20 \| 11\.4 \| 0\.203/);
  // this Cycle of a by-Cycle record in the pack; every Cycle behind record_read, the patrol table whole in both
  assert.match(w.user, /\n\nPatrol car events, Cycle 115:\nnone/);
  assert.match(w.records['Patrol car events, every Cycle on the sheet'], /114 \| cop_car \| citizen Chase West \| helped_by_police/);
  // (every treasury row in the fixture is Cycle 115: a tab of one Cycle is not cut, so its title stays as written)
  assert.match(w.user, /\n\nFines and tickets paid to the city:\nCycle \| Entry \| Amount \| Counterparty \| BalanceAfter \| Note\n115 \| REVENUE \| 107362 \| COURT/);
  assert.match(w.user, /\n\nArrests and custody, citywide, Cycle 115:\nCycle \| Kind \| Intakes/);
  assert.ok(!/\n114 \| arrest \| 43/.test(w.user) && /\n114 \| arrest \| 43/.test(w.records['Arrests and custody, citywide by Cycle']));
  assert.equal(w.records['Citywide by Cycle'], w.user.split('Citywide by Cycle:\n')[1].split('\n\n')[0]);
  assert.ok(!w.user.includes('mail_truck') && !w.user.includes('WEEKLY-ALLOCATION'), 'only his trade');
  assert.match(w.user, /- Cycle 114, patrol: strategy: suppress_hotspots; note: x\n\nCycle 115, your weekly report: speak on the record on what you see in your records this Cycle\. Your reply goes on the record as your report, exactly as you give it\.$/);
  assert.ok(!/asks you|It is (the close of )?Cycle/.test(w.user));
  // the memory search names nothing picked out of his data
  assert.equal(w.memory.key, 'crime clearance response time arrests custody patrol');
  // a question never arrives without who asks it
  await assert.rejects(() => ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root), question: 'Why?' }), /missing askerLine/);
}));

test('buildWake, asked: the question is the task and the memory search runs on it', async () => workspace(async (root) => {
  let searched = null;
  const d = deps(root); const real = d.page.searchPage_; d.page.searchPage_ = async (pop, key) => { searched = key; return real(); };
  const w = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: d, question: 'What is the response time in Alpha?', askerLine: 'A Seat, City Council District 1 (Alpha),' });
  assert.equal(searched, 'What is the response time in Alpha?');
  assert.ok(w.user.endsWith('A Seat, City Council District 1 (Alpha), asks you:\n\nWhat is the response time in Alpha?\n\nYour reply goes on the record as your answer, exactly as you give it.'));
  assert.match(w.user, /What you have decided and said on the record:\n- nothing on record/);
}));

test('buildWake: last Cycle joins only when the previous dump is that Cycle; an empty crime sheet fails the wake; a seat has no fill', async () => workspace(async (root) => {
  const stale = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root, { readPrev: () => PREV.map((r) => ({ ...r, LastUpdated: '112' })) }) });
  assert.match(stale.user, /114 \| balanced \(default\) \| 43 \| 56 \| 72 \| 27 \|  \|  \| /);
  const empty = deps(root); empty.sheets = { getSheetAsObjects: async () => [], getRawSheetData: async () => [[]] };
  await assert.rejects(() => ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: empty }), /Crime_Metrics returned no rows/);
  await assert.rejects(() => ww.buildWake({ officeId: 'COUNCIL-D1', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root) }), /no worker fill/);
  assert.equal(ww.hasFill('CHIEF-POLICE'), true);
  assert.equal(ww.hasFill('COUNCIL-D1'), false);
  assert.equal(ww.hasFill(undefined), false);
}));

test('tools: every worker gets the four; the chief also holds the patrol setting; a setting is staged, never executed', async () => {
  assert.deepEqual(ww.toolsFor('NOT-A-WORKER').map((t) => t.function.name), ['sheet_read', 'citizen_lookup', 'canon_recall', 'memory_recall']);
  const chief = ww.toolsFor('CHIEF-POLICE', { patrolStrategies: ['balanced', 'suppress_hotspots', 'community_presence'] });
  assert.equal(chief.length, 5);
  assert.deepEqual(chief[4].function.parameters.properties.strategy.enum, ['balanced', 'suppress_hotspots', 'community_presence']);
  const stage = { patrol: [] };
  const normalizePatrol = (v) => (['balanced', 'suppress_hotspots', 'community_presence'].includes(String(v)) ? String(v) : null);
  const exec = ww.toolExecutor({ popid: 'POP-00136', cycle: 115, stage, normalizePatrol, deps: deps('/nowhere'), dw: { toolCitizenLookup: (i) => 'profile of ' + i.name, toolCanonRecall: (i, c) => 'printed on ' + i.query + ' before C' + c } });
  assert.match(await exec('patrol_set', { strategy: 'flood_the_zone' }), /^not set/);
  assert.deepEqual(stage.patrol, []);
  assert.equal(await exec('patrol_set', { strategy: 'community_presence', note: ' my reason ' }), 'set: community_presence, from the next Cycle on');
  assert.deepEqual(stage.patrol, [{ strategy: 'community_presence', note: 'my reason' }]);
  assert.equal(await exec('citizen_lookup', { name: 'Chase West' }), 'profile of Chase West');
  assert.equal(await exec('canon_recall', { query: 'OPD' }), 'printed on OPD before C116');
  assert.match(await exec('sheet_read', { tab: 'Simulation_Ledger' }), /^no such sheet/);
  assert.match(await exec('sheet_read', { tab: 'Crime_Metrics', match: 'beta' }), /Neighborhood \| .*\nBeta \| 11\.8/);
  assert.match(await exec('sheet_read', { tab: 'Crime_Metrics', match: 'nowhere' }), /no row in Crime_Metrics names "nowhere" \(3 rows read\)/);
  assert.match(await exec('memory_recall', { query: 'clearance' }), /Your newest entries:\n- \(Cycle 115\)[\s\S]*On "clearance":/);
  assert.equal(await exec('nope', {}), 'unknown tool nope');
});

test('memory_recall says unavailable, never empty, when the page cannot be read', async () => {
  const out = await ww.memoryRecall('POP-00136', {}, deps('/nowhere', { page: { recentPage_: async () => ({ error: 'timeout' }), searchPage_: async () => ({ results: [] }) } }));
  assert.match(out, /unavailable right now — this is not an empty record/);
});

test('sheet_read: Employment_Roster is built from the ledger, never read from the March tab', async () => {
  const led = [['POPID', 'First', 'Last', 'RoleType', 'Status', 'EmployerBizId'], ['POP-1', 'Ana', 'Ruiz', 'Baker', 'Active', 'BIZ-00007'], ['POP-4', 'Di', 'Fox', 'Teacher', 'Retired', 'BIZ-00016']];
  const asked = [];
  const d = deps('/nowhere', { sheets: { getSheetAsObjects: async () => [], getRawSheetData: async (tab) => { asked.push(tab); return tab === 'Simulation_Ledger' ? led : [['BIZ_ID', 'POP_ID'], ['BIZ-1', 'POP-STALE']]; } } });
  const exec = ww.toolExecutor({ popid: 'POP-00140', cycle: 116, stage: { patrol: [] }, deps: d });
  const out = await exec('sheet_read', { tab: 'Employment_Roster' });
  assert.match(out, /BIZ_ID \| POP_ID \| CitizenName/);
  assert.match(out, /BIZ-00007 \| POP-1 \| Ana Ruiz \| Baker \| Active \| ledger/);
  assert.doesNotMatch(out, /POP-STALE|POP-4/);
  assert.deepEqual(asked, ['Simulation_Ledger']);
});

test('sheet_read: a sheet kept by Cycle reads newest first; from_cycle / to_cycle read earlier Cycles', async () => {
  const arcs = []; for (let c = 60; c <= 116; c++) arcs.push({ Cycle: String(c), ArcId: 'a' + c, Neighborhood: 'Downtown' });
  const d = deps('/nowhere', { sheets: { getSheetAsObjects: async () => arcs, getRawSheetData: async () => [Object.keys(arcs[0])].concat(arcs.map((x) => Object.values(x))) } });
  const newest = await ww.sheetRead({ tab: 'Event_Arc_Ledger' }, d);
  assert.match(newest, /^Cycle \| ArcId \| Neighborhood\n116 \| a116/);
  assert.match(newest, /\(40 newest of 57 rows — name earlier Cycles to read them\)$/);
  const old = await ww.sheetRead({ tab: 'Event_Arc_Ledger', from_cycle: 69, to_cycle: 71 }, d);
  assert.deepEqual(old.split('\n').slice(1).map((l) => l.split(' | ')[0]), ['71', '70', '69']);
  assert.match(await ww.sheetRead({ tab: 'Event_Arc_Ledger', from_cycle: 200 }, d), /^no row in Event_Arc_Ledger in Cycles 200–latest \(57 rows read\)/);
});

// p133 (2026-12-11): a worker is a life in the world — the census reaches him as the city's numbers, never the split
// between the residents the measuring firm follows and the rest, and nothing he is handed says "tracked".
test('p133: the census a worker reads carries the city numbers only — no tracked / other-resident split, no method word', async () => workspace(async (root) => {
  const METHOD_WORDS = /\btracked\b|\bfollowed\b|other ?residents?\b|\bsample\b/i;
  const row = (cy, scope, hood) => ({ Cycle: String(cy), System: 'hospital', GeographicScope: scope, Neighborhood: hood, IntakeType: 'all', PopulationBasis: scope === 'unallocated' ? 'tracked-outside-table' : 'hood-table', TotalIntakes: '36', TrackedIntakes: '2', OtherResidentIntakes: '34',
    OpeningOccupancy: '68', ClosingOccupancy: '69', TrackedOccupancy: '1', OtherResidentOccupancy: '68', BedsOccupied: '68', TransfersIn: '0', TransfersOut: '0', Exits: '35' });
  const tabs = { Care_Justice_Census: [row(116, 'city', ''), row(116, 'neighborhood', 'KONO'), row(116, 'unallocated', '')], Hospital_Ledger: [{ AdmissionId: 'H-C116-POP-1', POPID: 'POP-1', Name: 'A Patient', StatusNow: 'active' }] };
  const d = deps(root, { sheets: { getSheetAsObjects: async (tab) => tabs[tab] || [], getRawSheetData: async (tab) => { const r = tabs[tab] || []; return r.length ? [Object.keys(r[0])].concat(r.map((x) => Object.values(x))) : [[]]; } } });
  const read = await ww.sheetRead({ tab: 'Care_Justice_Census' }, d);
  assert.match(read, /^Cycle \| System \| GeographicScope \| Neighborhood \| IntakeType \| TotalIntakes \| OpeningOccupancy \| ClosingOccupancy \| BedsOccupied/);
  assert.match(read, /116 \| hospital \| city \|  \| all \| 36 \| 68 \| 69 \| 68 \| 0 \| 0 \| 35/);   // the numbers left are the city's, unchanged
  assert.doesNotMatch(read, METHOD_WORDS);
  const ems = await ww.FILLS['EMS-DIR'].build(116, { deps: d, nameOf: () => '', window: 1 });
  const handed = ems.blocks.map((b) => b.title + '\n' + b.text).join('\n');
  assert.match(handed, /Residents on the hospital ledger/);
  assert.doesNotMatch(handed, METHOD_WORDS);
}));

test('window: a by-Cycle record is handed for the Cycles named and its title says which; a one-Cycle tab is never cut; unset hands every Cycle', async () => workspace(async (root) => {
  const ev = (c, id) => ({ Cycle: String(c), Domain: 'WEATHER', Neighborhood: 'Downtown', Severity: 'low', EventDescription: id });
  const tabs = {
    WorldEvents_V3_Ledger: [ev(69, 'old'), ev(115, 'last'), ev(116, 'now')],
    World_Population: [{ cycle: '116', shockFlag: 'none', patternFlag: 'none', civicLoad: 'x', weatherType: 'mild', weatherImpact: '1' }],
    Chaos_Cars: [{ CycleId: '100', VehicleType: 'fire_engine', TargetScope: 'neighborhood', TargetId: 'KONO', DiceOutcome: 'false_alarm', PrimaryMetric: 'Sentiment', MetricMagnitude: '-0.05' },
      { CycleId: '108', VehicleType: 'fire_engine', TargetScope: 'neighborhood', TargetId: 'Uptown', DiceOutcome: 'false_alarm', PrimaryMetric: 'Sentiment', MetricMagnitude: '-0.07' }],
    Carry_Forward_Store: [{ Key: 'PREV_CYCLE_STATE_JSON', Cycle: '116', JSON: JSON.stringify({ crisisArcs: [{ arcId: 'CRISIS-114-DOWNTOWN', name: 'The Downtown Transit Snarl', type: 'crisis', phase: 'decline', tension: 2.45, neighborhood: 'Downtown', domainTag: 'INFRASTRUCTURE', cycleCreated: 114, phaseStartCycle: 115, citizens: [], summary: 'easing' }] }) },
      { Key: 'PREV_CYCLE_STATE_JSON', Cycle: '115', JSON: '{"crisisArcs":[]}' }],
    // the audit log says otherwise: it is not read for the arcs
    Event_Arc_Ledger: [{ Cycle: '114', ArcId: 'CRISIS-114-DOWNTOWN', Type: 'crisis', Phase: 'early', Tension: '5', Neighborhood: 'Downtown', Summary: 'fossil' }],
  };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  const fill = (w) => ww.FILLS['EMERG-DIR'].build(116, { deps: d, nameOf: () => '', window: w });
  const block = (b, re) => b.blocks.find((x) => re.test(x.title));
  const one = await fill(1), two = await fill(2), every = await fill();
  assert.equal(block(one, /^Weather and environment events/).title, 'Weather and environment events on the city\'s event ledger, Cycle 116');
  assert.ok(block(one, /^Weather and environment/).text.includes('| now') && !block(one, /^Weather and environment/).text.includes('| last'));
  assert.equal(block(two, /^Weather and environment events/).title, 'Weather and environment events on the city\'s event ledger, Cycles 115–116');
  assert.ok(block(every, /^Weather and environment/).text.includes('| old'));
  assert.equal(block(one, /^The city's shock/).title, 'The city\'s shock and pattern flags this Cycle', 'one Cycle on the tab: current state, not cut, title untouched');
  // the arcs are the engine's carried state at every window: the C114 arc is open, in decline
  for (const b of [one, two, every]) {
    const arcs = block(b, /^Crisis arcs/).text;
    assert.match(arcs, /The Downtown Transit Snarl \| Downtown \| crisis \| decline \| 2\.45 \| 114 \| 115/);
    assert.ok(!arcs.includes('fossil'));
  }
  const fire = await ww.FILLS['CHIEF-FIRE'].build(116, { deps: d, nameOf: () => '', window: 1 });
  assert.deepEqual(fire.blocks.map((b) => [b.title, b.text]), [['Fire engine events, Cycle 116', 'none']]);
}));

test('sheet_read: a blank tail is not rows; a Cycle bound that is not a number is no bound; a sheet not kept by Cycle says so', async () => {
  const raw = [['Office', 'Holder'], ['Mayor', 'Avery Santana'], ['', ''], ['', '']];
  const d = deps('/nowhere', { sheets: { getRawSheetData: async () => raw, getSheetAsObjects: async () => [] } });
  const out = await ww.sheetRead({ tab: 'Civic_Office_Ledger', from_cycle: 110 }, d);
  assert.match(out, /^Office \| Holder\nMayor \| Avery Santana\n\(Civic_Office_Ledger is not kept by Cycle/);
  const arcs = []; for (let c = 100; c <= 116; c++) arcs.push([String(c), 'a' + c]);
  const d2 = deps('/nowhere', { sheets: { getRawSheetData: async () => [['Cycle', 'ArcId']].concat(arcs), getSheetAsObjects: async () => [] } });
  assert.match(await ww.sheetRead({ tab: 'Event_Arc_Ledger', from_cycle: '', to_cycle: 'latest' }, d2), /^Cycle \| ArcId\n116 \| a116/);
});

test('a past work move is shown as what was decided, not which wake filed it', () => workspace(async (root) => {
  const dir = path.join(root, 'output', 'cron-civic', 'moves'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'moves_c112.jsonl'), [
    { moveId: 'm1', popid: 'POP-00700', cycle: 112, type: 'work', payload: { initiativeId: 'INIT-001', source: 'work-wake' }, status: 'pending' },
    { moveId: 'm2', popid: 'POP-00700', cycle: 112, type: 'patrol', payload: { strategy: 'balanced', note: 'steady week' }, status: 'pending' }].map((x) => JSON.stringify(x)).join('\n') + '\n');
  assert.deepEqual(ww.pastDecisions('POP-00700', 'x', deps(root)).map((x) => x.said), ['INIT-001', 'strategy: balanced; note: steady week']);
}));

test('a worker model that reasons gets room to reason and write; DeepSeek v4 answers with its reasoning off', () => {
  const { workerCallSettings } = require('./cron-civic-run');
  assert.deepEqual(workerCallSettings('deepseek/deepseek-v4.1-flash-1017'), { maxTokens: 2400, body: { reasoning: { enabled: false } } });
  assert.deepEqual(workerCallSettings('moonshotai/kimi-k3.1-pro'), { maxTokens: 6000, body: {} });
});

test('a worker reply that ends mid-lookup is not a statement', () => {
  const { workerReplyVerdict } = require('./cron-civic-run');
  assert.equal(workerReplyVerdict({ text: 'Let me check transit metrics and the current cycle\'s ledger for the snarl itself.', finishReason: 'tool_calls' }), 'reply ended mid-lookup');
  assert.equal(workerReplyVerdict({ text: '', finishReason: 'tool-turns-exhausted' }), 'reply ended mid-lookup');
  assert.equal(workerReplyVerdict({ text: 'half', finishReason: 'length' }), 'reply cut off');
  assert.equal(workerReplyVerdict({ text: '  ', finishReason: 'stop' }), 'empty reply');
  assert.equal(workerReplyVerdict({ text: 'The snarl cleared by Thursday.', finishReason: 'stop' }), 'statement');
});

test('the tool loop, for a worker: a read asked for after the reads are spent is answered, and the reply after it comes back', async () => {
  const https = require('https');
  const real = https.request;
  const { EventEmitter } = require('events');
  const sent = [];
  let n = 0;
  const reply = (body) => JSON.stringify({ choices: [{ message: body.message, finish_reason: body.finish }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
  const call = (i) => ({ message: { role: 'assistant', content: 'Let me check.', tool_calls: [{ id: 't' + i, type: 'function', function: { name: 'sheet_read', arguments: '{"tab":"Cycle_Weather"}' } }] }, finish: 'tool_calls' });
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(JSON.parse(p));
    req.end = () => {
      const i = n++;
      const body = i < 7 ? call(i) : { message: { role: 'assistant', content: 'The snarl is easing.' }, finish: 'stop' };
      const res = new EventEmitter(); res.statusCode = 200; res.setEncoding = () => {};
      cb(res); res.emit('data', reply(body)); res.emit('end');
    };
    return req;
  };
  try {
    delete require.cache[require.resolve('./cron-desk-writer')];
    const dw = require('./cron-desk-writer');
    const r = await dw.openRouterToolLoop({ model: 'm', system: 's', user: 'u', toolset: [], exec: async () => 'rows', maxToolCalls: 6, answerLateToolCalls: 'No more reads this wake.' });
    assert.equal(r.text, 'The snarl is easing.');
    assert.equal(r.finishReason, 'stop');
    assert.equal(r.trace.length, 6);
    assert.ok(!('tools' in sent[6]) && !('tools' in sent[7]), 'no tools offered once the reads are spent');
    assert.equal(sent[7].messages[sent[7].messages.length - 1].content, 'No more reads this wake.');
  } finally { https.request = real; delete require.cache[require.resolve('./cron-desk-writer')]; }
});

// builder 2026-11-16: "puppeting means putting words in their mouth and telling them what to say, it doesnt mean telling them
// what to do … they by definition need a task" — a lean worker is told its job and its task; it is never handed words.
test('a lean worker (the fire chief): sheet line then job; this Cycle of his record; the weekly report last; the whole record and the neighborhood a read away', async () => workspace(async (root) => {
  const om = { offices: [{ officeId: 'CHIEF-FIRE', popid: 'POP-00140', holder: 'Marcus Hollowell', title: 'Fire Chief', agentDir: 'worker-chief-fire' }] };
  const tabs = {
    Chaos_Cars: [{ CycleId: '100', VehicleType: 'fire_engine', TargetScope: 'neighborhood', TargetId: 'KONO', DiceOutcome: 'false_alarm', PrimaryMetric: 'Sentiment', MetricMagnitude: '-0.05', ChaosNarrativeSeed: 'old' },
      { CycleId: '116', VehicleType: 'fire_engine', TargetScope: 'neighborhood', TargetId: 'KONO', DiceOutcome: 'major_blaze_contained', PrimaryMetric: 'Sentiment', MetricMagnitude: '-0.06', ChaosNarrativeSeed: 'Smoke over the rooftops.' }],
    Neighborhood_Map: [{ Neighborhood: 'KONO', Cycle: '116', Sentiment: '0.4' }, { Neighborhood: 'Uptown', Cycle: '116', Sentiment: '0.5' }],
    Neighborhood_Demographics: [{ Neighborhood: 'KONO', Adults: '20', Seniors: '3' }],
    Business_Ledger: [{ BIZ_ID: 'BIZ-1', Name: 'Kono Press', Sector: 'Print', Neighborhood: 'KONO', Employee_Count: '9' }, { BIZ_ID: 'BIZ-2', Name: 'Elsewhere', Neighborhood: 'Uptown' }],
  };
  let reads = 0;
  const d = deps(root, { ledgerRows: [{ POPID: 'POP-1', Name: 'Ada Kono', RoleType: 'Baker', BirthYear: '1990', Neighborhood: 'KONO', Status: 'Active' }, { POPID: 'POP-2', Name: 'Gone', Neighborhood: 'KONO', Status: 'Deceased' }] });
  d.sheets = { getSheetAsObjects: async (tab) => { reads++; return tabs[tab] || []; } };
  d.wp = { ...d.wp, buildPool: async () => [{ popId: 'POP-00140', first: 'Marcus', last: 'Hollowell', cur: {} }], loadOfficeHolders: async () => ({ byPop: { 'POP-00140': { title: 'Fire Chief' } } }) };
  const w = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 116, officeMap: om, deps: d });
  assert.equal(w.lean, true);
  assert.match(w.system, /^You are Marcus Hollowell\. You hold the office of Fire Chief\. Your temperament: steady\.\n\nYou run the city's fire service\. Your job is to answer for its record/);
  assert.match(w.user, /^Fire engine events, Cycle 116:\nCycle \| Vehicle \| Where \| Outcome \| Moved \| What the block saw\n116 \| fire_engine \| neighborhood KONO \| major_blaze_contained \| Sentiment -0\.06 \| Smoke over the rooftops\./);
  assert.ok(!w.user.includes('| old'), 'the lean pack is this Cycle');
  assert.ok(w.user.endsWith('Cycle 116, your weekly report: speak on the record on what you see in your records this Cycle. Your reply goes on the record as your report, exactly as you give it.'));
  assert.equal(reads, 1, 'the lean pack and the whole record share one read of the tab');
  assert.deepEqual(Object.keys(w.records), ['Fire engine events, every Cycle on the sheet']);
  const tools = ww.toolsFor('CHIEF-FIRE', { records: w.records });
  assert.deepEqual(tools.map((t) => t.function.name), ['sheet_read', 'citizen_lookup', 'canon_recall', 'memory_recall', 'record_read', 'neighborhood_read']);
  const exec = ww.toolExecutor({ popid: 'POP-00140', cycle: 116, stage: { patrol: [] }, records: w.records, deps: d });
  const whole = await exec('record_read', { record: 'Fire engine events, every Cycle on the sheet' });
  assert.ok(whole.includes('| old') && whole.includes('Smoke over the rooftops.'), 'the whole record, untouched');
  assert.match(await exec('record_read', { record: 'nope' }), /^no record "nope"\. Your records: Fire engine events/);
  const kono = await exec('neighborhood_read', { neighborhood: 'kono' });
  assert.match(kono, /On the neighborhood map:\nNeighborhood: KONO/);
  assert.match(kono, /Businesses in it \(1\):\nBIZ_ID \| Name \| Sector \| Employee_Count\nBIZ-1 \| Kono Press/);
  assert.match(kono, /Residents on the city's ledger who live there \(1\):\nName \| Role \| Born\nAda Kono \| Baker \| 1990/);
  assert.match(await exec('neighborhood_read', { neighborhood: 'Atlantis' }), /^no neighborhood "Atlantis" on the map\. The neighborhoods: KONO, Uptown/);
  // asked: the question replaces the weekly report
  const asked = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 116, officeMap: om, deps: d, question: 'What happened in KONO?', askerLine: 'Avery Santana, Mayor,' });
  assert.ok(asked.user.endsWith('Avery Santana, Mayor, asks you:\n\nWhat happened in KONO?\n\nYour reply goes on the record as your answer, exactly as you give it.') && !asked.user.includes('weekly report'));
  // every built worker is lean (the police chief last, 2026-11-17); a lever rides beside the two reads
  assert.equal(ww.isLean('CHIEF-POLICE'), true);
  assert.deepEqual(ww.toolsFor('CHIEF-POLICE', { records: { a: 'b' } }).map((t) => t.function.name), ['sheet_read', 'citizen_lookup', 'canon_recall', 'memory_recall', 'record_read', 'neighborhood_read', 'patrol_set']);
}));

// builder 2026-11-16 on the medical examiner: the death facts and the death line; the archive's exit note left out; the
// hospital ledger and the cause queue as the sheet holds them
test('the medical examiner: each death with its own death line and no exit note; his other two records as the sheet holds them; lean', async () => workspace(async (root) => {
  const tabs = {
    Citizen_Archive: [
      { POPID: 'POP-00622', First: 'Marisela', Last: 'Rios', BirthYear: '1998', Neighborhood: 'Fruitvale', RoleType: 'Home Health Aide', Status: 'deceased', ArchiveReason: 'deceased', ExitCycle: '107', HealthCause: '',
        LifeHistory: 'Y2C49 — [Neighborhood] enjoyed the Fruitvale community vibe\nC107 — [Death] died after a sudden illness', ArchiveNote: 'defects-at-exit: schoolQualityUnusable,migrationIntentSet' },
      { POPID: 'POP-00331', First: 'Isabelle', Last: 'Louis', BirthYear: '1976', Neighborhood: 'Uptown', RoleType: 'Spoken Word Poet', Status: 'deceased', ArchiveReason: 'deceased', ExitCycle: '106', HealthCause: '', LifeHistory: 'Y2C48 — [Lifestyle] checked out a new shop', ArchiveNote: 'defects-at-exit: schoolQualityUnusable' },
      { POPID: 'POP-00900', First: 'Traded', Last: 'Away', Status: 'Traded', ArchiveReason: 'traded-away', ExitCycle: '110', LifeHistory: '' }],
    Hospital_Ledger: [{ AdmissionId: 'H-C105-POP-00194', POPID: 'POP-00194', Name: 'Yu Zen', StatusNow: 'active', DischargeCycle: '109', Outcome: 'recovered' }],
    Health_Cause_Queue: [{ POPID: 'POP-00036', Name: 'Marcus Osei', Status: 'recovering', StatusStartCycle: '0', AssignedCause: 'car accident' }],
    Chaos_Cars: [{ CycleId: '115', VehicleType: 'ambulance', TargetScope: 'neighborhood', TargetId: 'Uptown', DiceOutcome: 'minor_injury', PrimaryMetric: 'Sentiment', MetricMagnitude: '-0.04' },
      { CycleId: '116', VehicleType: 'ambulance', TargetScope: 'neighborhood', TargetId: 'KONO', DiceOutcome: 'medical_emergency', PrimaryMetric: 'Sentiment', MetricMagnitude: '-0.05' },
      { CycleId: '116', VehicleType: 'cop_car', TargetScope: 'neighborhood', TargetId: 'KONO', DiceOutcome: 'arrest', PrimaryMetric: 'CrimeIndex', MetricMagnitude: '0.1' }],
    WorldEvents_V3_Ledger: [{ Cycle: '115', Domain: 'Health', Neighborhood: 'Laurel', Severity: 'low', EventDescription: 'last week' },
      { Cycle: '116', Domain: 'HEALTH', Neighborhood: 'Piedmont Ave', Severity: 'medium', EventDescription: 'Medium-severity health spike in Piedmont Ave' }],
  };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  const b = await ww.FILLS['MED-EXAM'].build(116, { deps: d, nameOf: () => '', window: 1 });
  const deaths = b.blocks.find((x) => x.title === 'Residents on the archive as deceased').text;
  assert.equal(deaths, 'POPID | Name | Born | Neighborhood | Role | Status | Reason | Left the ledger | Cause on file | Their record\n' +
    'POP-00622 | Marisela Rios | 1998 | Fruitvale | Home Health Aide | deceased | deceased | 107 |  | C107 — died after a sudden illness\n' +
    'POP-00331 | Isabelle Louis | 1976 | Uptown | Spoken Word Poet | deceased | deceased | 106 |  | ');
  assert.ok(!deaths.includes('defects-at-exit') && !deaths.includes('Traded'));
  assert.match(b.blocks.find((x) => /hospital ledger/.test(x.title)).text, /H-C105-POP-00194 \| POP-00194 \| Yu Zen \| active \| 109 \| recovered/);
  assert.match(b.blocks.find((x) => /waiting on a cause/.test(x.title)).text, /POP-00036 \| Marcus Osei \| recovering \| 0 \| car accident/);
  // his chaos cars and events (builder 2026-11-16: "Ambulance calls + health events")
  assert.deepEqual(b.blocks.map((x) => x.title).slice(3), ['Ambulance events, Cycle 116', 'Health events on the city\'s event ledger, Cycle 116']);
  assert.match(b.blocks[3].text, /\n116 \| ambulance \| neighborhood KONO \| medical_emergency/);
  assert.ok(!b.blocks[3].text.includes('cop_car') && !b.blocks[3].text.includes('Uptown') && !b.blocks[4].text.includes('last week'));
  assert.equal(ww.isLean('MED-EXAM'), true);
  assert.match(ww.JOBS['MED-EXAM'], /^You are the city's medical examiner\. Your job is to answer for the city's deaths and their causes/);
}));

// builder 2026-11-16 on the EMS director: "Add both" — each neighborhood's in care and beds beside its intakes; students in the sick table
test('the EMS director: neighborhood intakes with in care and beds; students in the sick table; lean', async () => workspace(async (root) => {
  const row = (cy, scope, hood, n, care, beds) => ({ Cycle: String(cy), System: 'hospital', GeographicScope: scope, Neighborhood: hood, IntakeType: 'illness', TotalIntakes: String(n), OpeningOccupancy: '0', ClosingOccupancy: String(care), BedsOccupied: String(beds), TransfersIn: '0', TransfersOut: '0', Exits: '0' });
  const tabs = {
    Care_Justice_Census: [row(115, 'city', '', 30, 70, 70), row(115, 'neighborhood', 'Chinatown', 3, 6, 6), row(116, 'city', '', 34, 68, 68), row(116, 'neighborhood', 'Chinatown', 2, 5, 4)],
    Neighborhood_Demographics: [{ Neighborhood: 'Chinatown', Students: '410', Adults: '1502', Seniors: '396', Sick: '132' }],
    Carry_Forward_Store: [{ Key: 'PREV_CYCLE_STATE_JSON', Cycle: '116', JSON: '{"crisisArcs":[]}' }],
  };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  const one = await ww.FILLS['EMS-DIR'].build(116, { deps: d, nameOf: () => '', window: 1 });
  const hood = one.blocks.find((x) => /— illness by neighborhood/.test(x.title));
  assert.equal(hood.title, 'Hospital intakes — illness by neighborhood, Cycle 116');
  assert.equal(hood.text, 'Neighborhood | Intakes | In care at end of Cycle | Beds\nChinatown | 2 | 5 | 4');
  const every = await ww.FILLS['EMS-DIR'].build(116, { deps: d, nameOf: () => '' });
  assert.equal(every.blocks.find((x) => /— illness by neighborhood/.test(x.title)).text, 'Neighborhood | C115 | C116\nChinatown | 3 / 6 / 6 | 2 / 5 / 4');
  assert.equal(one.blocks.find((x) => x.title === 'Residents sick, by neighborhood').text, 'Neighborhood | Sick | Students | Adults | Seniors\nChinatown | 132 | 410 | 1502 | 396');
  assert.equal(ww.isLean('EMS-DIR'), true);
  // the health center's census, every intake, with in care and beds too (builder 2026-11-16: "Yes")
  tabs.Care_Justice_Census.push(Object.assign(row(116, 'neighborhood', 'Chinatown', 2, 5, 4), { IntakeType: 'all' }));
  const hc = await ww.FILLS['PROJ-HEALTHCTR'].build(116, { deps: d, nameOf: () => '', window: 1 });
  assert.equal(hc.blocks.find((x) => /— all by neighborhood, Cycle 116$/.test(x.title)).text, 'Neighborhood | Intakes | In care at end of Cycle | Beds\nChinatown | 2 | 5 | 4');
  assert.equal(ww.isLean('PROJ-HEALTHCTR'), true);
}));

// builder 2026-11-16 on the district attorney: in custody per neighborhood; patrol car calls and safety events
test('the district attorney: arrests and in custody per neighborhood, no beds; patrol car calls and safety events; lean', async () => workspace(async (root) => {
  const row = (cy, scope, hood, n, held) => ({ Cycle: String(cy), System: 'judicial', GeographicScope: scope, Neighborhood: hood, IntakeType: 'arrest', TotalIntakes: String(n), OpeningOccupancy: '0', ClosingOccupancy: String(held), BedsOccupied: '', OccupancyMeasure: 'in-custody', Exits: '0' });
  const tabs = {
    Care_Justice_Census: [row(115, 'neighborhood', 'Downtown', 1, 2), row(116, 'city', '', 24, 48), row(116, 'neighborhood', 'Downtown', 2, 3)],
    Chaos_Cars: [{ CycleId: '115', VehicleType: 'cop_car', TargetScope: 'neighborhood', TargetId: 'Laurel', DiceOutcome: 'stop', PrimaryMetric: 'CrimeIndex', MetricMagnitude: '0.1' },
      { CycleId: '116', VehicleType: 'cop_car', TargetScope: 'neighborhood', TargetId: 'Downtown', DiceOutcome: 'arrest', PrimaryMetric: 'CrimeIndex', MetricMagnitude: '0.1' }],
    WorldEvents_V3_Ledger: [{ Cycle: '115', Domain: 'SAFETY', Neighborhood: 'Laurel', Severity: 'low', EventDescription: 'last week' },
      { Cycle: '116', Domain: 'SAFETY', Neighborhood: 'Downtown', Severity: 'low', EventDescription: 'a break-in' }],
  };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  const one = await ww.FILLS['DA-01'].build(116, { deps: d, nameOf: () => '', window: 1 });
  assert.equal(one.blocks.find((x) => /— arrest by neighborhood/.test(x.title)).text, 'Neighborhood | Intakes | In custody at end of Cycle\nDowntown | 2 | 3');
  const every = await ww.FILLS['DA-01'].build(116, { deps: d, nameOf: () => '' });
  const grid = every.blocks.find((x) => /— arrest by neighborhood/.test(x.title));
  assert.equal(grid.title, 'Arrests and custody — arrest by neighborhood, each Cycle (intakes / in custody at end of cycle)');
  assert.equal(grid.text, 'Neighborhood | C115 | C116\nDowntown | 1 / 2 | 2 / 3');
  assert.match(one.blocks.find((x) => x.title === 'Patrol car events, Cycle 116').text, /116 \| cop_car \| neighborhood Downtown \| arrest/);
  assert.match(one.blocks.find((x) => x.title === 'Safety events on the city\'s event ledger, Cycle 116').text, /a break-in/);
  assert.equal(ww.isLean('DA-01'), true);
}));

// builder 2026-11-16 on the economic deputy: totals by neighborhood in the pack, the whole ledger by read; duplicate removals are not closures
test('the economic deputy: businesses by neighborhood in the lean pack, every business behind record_read; a duplicate removal is not a closure', async () => workspace(async (root) => {
  const tabs = {
    Business_Ledger: [{ BIZ_ID: 'BIZ-1', Name: 'A', Sector: 'Retail', Neighborhood: 'Downtown', Employee_Count: '10', Avg_Salary: '50000' },
      { BIZ_ID: 'BIZ-2', Name: 'B', Sector: 'Tech', Neighborhood: 'Downtown', Employee_Count: '30', Avg_Salary: '100000' },
      { BIZ_ID: 'BIZ-3', Name: 'Marine Systems', Sector: 'Science', Neighborhood: 'Baylight District', Employee_Count: '0', Avg_Salary: '180000' }],
    Business_Archive: [{ BIZ_ID: 'BIZ-9', Name: 'Dup', ArchiveReason: 'canon-duplicate-of:BIZ-1', ExitCycle: '108' }, { BIZ_ID: 'BIZ-8', Name: 'Gone Shop', ArchiveReason: 'closed', ExitCycle: '115' }],
  };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  const one = await ww.FILLS['STAFF-DM-ECON'].build(116, { deps: d, nameOf: () => '', window: 1 });
  assert.equal(one.blocks[0].title, 'Businesses by neighborhood, Cycle 116 (every business: the record "Every business on the ledger")');
  assert.equal(one.blocks[0].text, 'Neighborhood | Businesses | Staff | Median business pay\nDowntown | 2 | 40 | 75000\nBaylight District | 1 | 0 | 180000\nThe whole city | 3 | 40 | 100000');
  const closed = one.blocks.find((x) => x.title === 'Businesses that closed').text;
  assert.ok(closed.includes('Gone Shop') && !closed.includes('Dup'));
  const every = await ww.FILLS['STAFF-DM-ECON'].build(116, { deps: d, nameOf: () => '' });
  assert.equal(every.blocks[0].title, 'Every business on the ledger');
  assert.match(every.blocks[0].text, /BIZ-3 \| Marine Systems/);
  assert.equal(ww.isLean('STAFF-DM-ECON'), true);
}));

// builder 2026-11-16, on a quiet week: report against the last report
test('a lean worker reports against its last finished report; a record that ended mid-lookup or predates the template is not one', async () => workspace(async (root) => {
  const dir = path.join(root, 'output', 'cron-civic', 'datawake');
  fs.mkdirSync(dir, { recursive: true });
  const put = (date, rec) => fs.writeFileSync(path.join(dir, 'worker-chief-fire_' + date + '.json'), JSON.stringify(rec));
  put('2026-10-26', { template: 'worker/2', cycle: 113, finishReason: 'stop', statement: 'Three weeks ago.' });
  put('2026-11-02', { template: 'worker/2', cycle: 114, finishReason: 'stop', statement: 'Two weeks ago.' });
  put('2026-11-09', { cycle: 115, statement: 'Before the template.' });
  put('2026-11-12', { template: 'worker/1', cycle: 115, finishReason: 'stop', statement: 'The build before the lean shape.' });
  put('2026-11-16', { template: 'worker/2', cycle: 116, finishReason: 'tool_calls', statement: 'Let me check.' });
  put('2026-11-23', { template: 'worker/2', cycle: 117, finishReason: 'stop', statement: 'Next week, not yet.' });
  assert.deepEqual(ww.lastReport('worker-chief-fire', '2026-11-23', { root }), { date: '2026-11-02', cycle: 114, statement: 'Two weeks ago.' });
  assert.deepEqual(ww.lastReport('worker-chief-fire', '2026-11-01', { root }), { date: '2026-10-26', cycle: 113, statement: 'Three weeks ago.' });
  assert.equal(ww.lastReport('worker-chief-fire', '2026-10-26', { root }), null);
  assert.equal(ww.lastReport('worker-emerg-dir', '2026-11-23', { root }), null);
  const om = { offices: [{ officeId: 'CHIEF-FIRE', popid: 'POP-00140', holder: 'Marcus Hollowell', title: 'Fire Chief', agentDir: 'worker-chief-fire' }] };
  const d = deps(root); d.sheets = { getSheetAsObjects: async () => [] };
  d.wp = { ...d.wp, buildPool: async () => [{ popId: 'POP-00140', first: 'Marcus', last: 'Hollowell', cur: {} }], loadOfficeHolders: async () => ({ byPop: { 'POP-00140': { title: 'Fire Chief' } } }) };
  const w = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 117, officeMap: om, deps: d, date: '2026-11-23' });
  assert.ok(w.user.endsWith('Your last report on the record (Cycle 114):\nTwo weeks ago.\n\nCycle 117, your weekly report: speak on the record on what has changed in your records since your last report. Your reply goes on the record as your report, exactly as you give it.'));
  const first = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 117, officeMap: om, deps: d, date: '2026-10-26' });
  assert.ok(first.user.endsWith('Cycle 117, your weekly report: speak on the record on what you see in your records this Cycle. Your reply goes on the record as your report, exactly as you give it.') && !first.user.includes('last report'));
  // asked, the question is the task: no last report is handed
  const asked = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 117, officeMap: om, deps: d, date: '2026-11-23', question: 'Q?', askerLine: 'A,' });
  assert.ok(!asked.user.includes('last report'));
}));

test('a reply with no finish reason, or a filter, is not a statement; the two finished endings are', () => {
  const { workerReplyVerdict } = require('./cron-civic-run');
  assert.equal(workerReplyVerdict({ text: 'Half a report', finishReason: null }), 'reply ended: no finish reason');
  assert.equal(workerReplyVerdict({ text: 'Half a report' }), 'reply ended: no finish reason');
  assert.equal(workerReplyVerdict({ text: 'x', finishReason: 'content_filter' }), 'reply ended: content_filter');
  assert.equal(workerReplyVerdict({ text: 'The report.', finishReason: 'end_turn' }), 'statement');
});

test('a finished report that ended end_turn is handed back as the last report', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ww-endturn-'));
  const dir = path.join(root, 'output', 'cron-civic', 'datawake');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'worker-x_2026-11-17.json'), JSON.stringify({ template: 'worker/2', finishReason: 'end_turn', cycle: 116, statement: 'Done.' }));
  fs.writeFileSync(path.join(dir, 'worker-x_2026-11-18.json'), JSON.stringify({ template: 'worker/2', finishReason: null, cycle: 116, statement: 'Cut.' }));
  assert.deepEqual(ww.lastReport('worker-x', '2026-11-19', { root }), { date: '2026-11-17', cycle: 116, statement: 'Done.' });
});

test('record_read: a record kept by Cycle reads newest first, whole rows, the note inside the tool loop\'s cut, and earlier Cycles by name', () => {
  const rows = []; for (let c = 75; c <= 116; c++) for (let i = 0; i < 8; i++) rows.push({ Cycle: c, Domain: 'FAITH', Neighborhood: i % 2 ? 'Grand Lake' : 'Fruitvale', Event: 'a congregation meeting, the ' + i + 'th of its kind this week' });
  const text = ww.table(rows, ['Cycle', 'Domain', 'Neighborhood', 'Event']);
  assert.ok(text.length > 20000);
  const got = ww.readRecord('Faith events', text, {});
  assert.ok(got.length <= 8000, 'inside the loop cap: ' + got.length);
  const body = got.split('\n');
  assert.equal(body[1], 'Cycle | Domain | Neighborhood | Event');
  assert.match(body[2], /^116 \| /);
  assert.match(got, /\n\(\d+ newest of 336 rows — name earlier Cycles with to_cycle to read them\)$/);
  body.slice(2, -1).forEach((l) => assert.equal(l.split(' | ').length, 4, 'a whole row: ' + l));
  const early = ww.readRecord('Faith events', text, { to_cycle: 80, match: 'grand lake' });
  assert.match(early.split('\n')[2], /^80 \| FAITH \| Grand Lake/);
  assert.ok(!/\n(8[1-9]|9\d|1\d\d) \| /.test(early));
  assert.match(ww.readRecord('Faith events', text, { from_cycle: 200 }), /^Faith events:\nno row in Cycles 200–latest \(336 rows on the record\)$/);
});

test('record_read: a record not kept by Cycle keeps its order and points to match; text that is not a table is cut on a line', () => {
  const biz = []; for (let i = 1; i <= 300; i++) biz.push({ BIZ_ID: 'BIZ-' + String(i).padStart(5, '0'), Name: 'Business number ' + i, Neighborhood: i === 289 ? 'Dimond' : 'Uptown' });
  const text = ww.table(biz, ['BIZ_ID', 'Name', 'Neighborhood']);
  const got = ww.readRecord('Every business on the ledger', text, {});
  assert.match(got.split('\n')[2], /^BIZ-00001 /);
  assert.match(got, /\n\(\d+ first of 300 rows — pass match to pull rows by a word\)$/);
  assert.match(ww.readRecord('Every business on the ledger', text, { match: 'dimond' }), /BIZ-00289 \| Business number 289 \| Dimond$/);
  assert.match(ww.readRecord('Every business on the ledger', text, { from_cycle: 110 }), /not kept by Cycle/);
  const plain = Array.from({ length: 900 }, (_, i) => 'Field' + i + ': value ' + i).join('\n');
  const cut = ww.readRecord('Your initiative', plain, {});
  assert.ok(cut.length <= 8000);
  assert.match(cut, /\n\(\d+ more lines not shown\)$/);
});

test('record_read edge cases (agy re-review): a break inside a cell stays in its row; a word picks lines of a plain record; a header-looking first line is not a table', () => {
  const t = ww.table([{ Cycle: 116, Event: 'line one\nline two' }, { Cycle: 115, Event: 'x' }], ['Cycle', 'Event']);
  assert.equal(t, 'Cycle | Event\n116 | line one / line two\n115 | x');
  const plain = 'InitiativeID: INIT-001\nMilestoneNotes: first grant\nStatus: active';
  assert.equal(ww.readRecord('Your initiative', plain, { match: 'milestone' }), 'Your initiative:\nMilestoneNotes: first grant');
  assert.match(ww.readRecord('Your initiative', plain, { match: 'nothing' }), /^Your initiative:\nno line naming "nothing" \(3 lines on the record\)$/);
  assert.equal(ww.readRecord('Odd', 'cycle: 116 | a note\nmore text\nand more', {}), 'Odd:\ncycle: 116 | a note\nmore text\nand more');
});

// builder 2026-11-24, "The job is data integrity" (RECORD_DUTY): an unreadable record is said as unreadable, never as empty.
// A path made a folder is a file that cannot be read (EISDIR): the read fails as a damaged or blocked file would.
const unreadableAt = (file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.mkdirSync(file); };

test('neighborhood_read: a missing or unreadable ledger snapshot is said as unavailable, never as no residents', async () => workspace(async (root) => {
  const tabs = { Neighborhood_Map: [{ Neighborhood: 'KONO', Cycle: '116' }] };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  const missing = await ww.neighborhoodRead({ neighborhood: 'KONO' }, d);
  assert.match(missing, /Residents on the city's ledger who live there: unavailable \(the ledger snapshot could not be read: the file is missing\)/);
  assert.ok(!/live there \(0\)|\nnone$/.test(missing) && !missing.includes(root), 'no false zero and no server path');
  unreadableAt(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl'));
  assert.match(await ww.neighborhoodRead({ neighborhood: 'KONO' }, d), /live there: unavailable \(the ledger snapshot could not be read: the file could not be opened\)/);
  // a readable snapshot with nobody there is a true none
  fs.rmdirSync(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl'));
  fs.writeFileSync(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl'), JSON.stringify({ POPID: 'POP-1', Neighborhood: 'Uptown' }) + '\n{torn\n');
  assert.match(await ww.neighborhoodRead({ neighborhood: 'KONO' }, d), /live there \(0\):\nnone$/);
}));

test('moves: no folder is none yet; a move file that cannot be read is said, never "nothing on record"; the readable ones still stand', async () => workspace(async (root) => {
  fs.rmSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  assert.deepEqual(ww.loadMoves(root), [], 'no moves folder: nothing filed yet');
  const w0 = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root) });
  assert.match(w0.user, /What you have decided and said on the record:\n- nothing on record/);
  assert.match(w0.user, /\n115 \| suppress_hotspots|\n115 \| balanced \(default\)/);
  unreadableAt(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c115.jsonl'));
  assert.throws(() => ww.loadMoves(root), /the move record could not be read: Cycle 115 \(the file could not be opened\)/);
  const unread = [];
  assert.deepEqual(ww.pastDecisions('POP-00136', 'civic-office-police-chief', { root }, unread), []);
  assert.deepEqual(unread, ['Cycle 115 (the file could not be opened)']);
  const w = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root) });
  assert.match(w.user, /What you have decided and said on the record:\n\(your record of what you decided could not be read: Cycle 115 \(the file could not be opened\)\)/);
  assert.ok(!w.user.includes('nothing on record'));
  assert.deepEqual(w.unreadable.decisions, ['Cycle 115 (the file could not be opened)']);
  assert.equal(w.decisions.length, 0);
  // the police chief's setting in force is unknown, never the default
  assert.match(w.user, /\n114 \| could not be read \| 43 /);
  assert.ok(!/balanced \(default\)/.test(w.user));
  assert.match(w.user, /\(the patrol strategy in force could not be read: the move record, Cycle 115 \(the file could not be opened\)\)/);
  // a readable Cycle beside it still stands, and the record says it is not whole
  writeMoves(root, 114, [{ moveId: 'MV-114-a', cycle: 114, popid: 'POP-00136', type: 'patrol', status: 'pending', payload: { strategy: 'suppress_hotspots', note: 'x' } }]);
  const part = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root) });
  assert.match(part.user, /- Cycle 114, patrol: strategy: suppress_hotspots; note: x\n\(your record of what you decided could not be read in full: Cycle 115 \(the file could not be opened\)\)/);
}));

test('the police chief\'s previous Cycle: no dump yet is none; an unreadable dump is said under the table', async () => workspace(async (root) => {
  const none = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root, { readPrev: undefined }) });
  assert.match(none.user, /114 \| balanced \(default\) \| 43 \| 56 \| 72 \| 27 \|  \|  \| /);
  assert.ok(!none.user.includes('could not be read'), 'prev/ empty after the first publish: no previous dump, not a fault');
  unreadableAt(path.join(root, 'output', 'beats', 'prev', 'Crime_Metrics.jsonl'));
  const bad = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root, { readPrev: undefined }) });
  assert.match(bad.user, /\n\(the previous Cycle's crime figures could not be read: the file could not be opened\)/);
  assert.equal(bad.records['Citywide by Cycle'], bad.user.split('Citywide by Cycle:\n')[1].split('\n\n')[0], 'the note rides with the record');
  const thrown = await ww.buildWake({ officeId: 'CHIEF-POLICE', cycle: 115, officeMap: OFFICE_MAP, deps: deps(root, { readPrev: () => { throw new Error('dump unreadable'); } }) });
  assert.match(thrown.user, /\(the previous Cycle's crime figures could not be read: dump unreadable\)/);
}));

test('lastReport: no folder is none yet; an unreadable newer record is said, not passed over for an older report', async () => workspace(async (root) => {
  const unread0 = [];
  assert.equal(ww.lastReport('worker-chief-fire', '2026-11-23', { root }, unread0), null);
  assert.deepEqual(unread0, [], 'no datawake folder: no report yet');
  const dir = path.join(root, 'output', 'cron-civic', 'datawake');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'worker-chief-fire_2026-11-02.json'), JSON.stringify({ template: 'worker/2', cycle: 114, finishReason: 'stop', statement: 'Two weeks ago.' }));
  fs.writeFileSync(path.join(dir, 'worker-chief-fire_2026-11-09.json'), '{"template":"worker/2","cyc');
  assert.throws(() => ww.lastReport('worker-chief-fire', '2026-11-23', { root }), /your report record could not be read/);
  const unread = [];
  assert.deepEqual(ww.lastReport('worker-chief-fire', '2026-11-23', { root }, unread), { date: '2026-11-02', cycle: 114, statement: 'Two weeks ago.' });
  assert.equal(unread.length, 1);
  const om = { offices: [{ officeId: 'CHIEF-FIRE', popid: 'POP-00140', holder: 'Marcus Hollowell', title: 'Fire Chief', agentDir: 'worker-chief-fire' }] };
  const d = deps(root); d.sheets = { getSheetAsObjects: async () => [] };
  d.wp = { ...d.wp, buildPool: async () => [{ popId: 'POP-00140', first: 'Marcus', last: 'Hollowell', cur: {} }], loadOfficeHolders: async () => ({ byPop: { 'POP-00140': { title: 'Fire Chief' } } }) };
  const w = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 117, officeMap: om, deps: d, date: '2026-11-23' });
  assert.match(w.user, /Your last report on the record \(Cycle 114\):\nTwo weeks ago\.\n\n\(a later weekly record of yours could not be read: .+\)\n\nCycle 117, your weekly report/);
  assert.ok(!/2026-/.test(w.user), 'no calendar date handed');
  // the only record unreadable: said as the last report that could not be read, never as no report
  fs.rmSync(path.join(dir, 'worker-chief-fire_2026-11-02.json'));
  const w2 = await ww.buildWake({ officeId: 'CHIEF-FIRE', cycle: 117, officeMap: om, deps: d, date: '2026-11-23' });
  assert.match(w2.user, /\n\n\(your last report on the record could not be read: .+\)\n\nCycle 117, your weekly report/);
  assert.equal(w2.last, null);
  assert.equal(w2.unreadable.lastReport.length, 1);
}));

test('the City Clerk: an unlisted statement folder or an unreadable statement file is said, never "nothing on the record"', async () => workspace(async (root) => {
  const d = deps(root); d.sheets = { getSheetAsObjects: async () => [] };
  const gone = await ww.FILLS['CLERK-01'].build(116, { deps: d, nameOf: () => '' });
  const said = gone.blocks.filter((b) => /^What the city's offices put on the record/.test(b.title));
  assert.deepEqual(said.map((b) => b.text), Array(3).fill('unavailable (the offices\' statement files could not be read: the folder is missing)'));
  const dir = path.join(root, 'output', 'civic-voice');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'mayor_open_c116.json'), JSON.stringify({ cycle: 116, speaker: 'Avery Santana', statements: [{ type: 'open_statement', quote: 'We open.' }] }));
  fs.writeFileSync(path.join(dir, 'council_d4_c116.json'), '{"cycle":116,"spea');
  fs.writeFileSync(path.join(dir, 'council_d4_c115.json'), '{"cycle":115,"spea');
  const b = (await ww.FILLS['CLERK-01'].build(116, { deps: d, nameOf: () => '' })).blocks;
  const at = (c) => b.find((x) => x.title === 'What the city\'s offices put on the record, Cycle ' + c).text;
  assert.match(at(116), /^Avery Santana — open statement\n  said: "We open\."\n\(could not be read: council d4 \(.+\)\)$/);
  assert.match(at(115), /^\(could not be read: council d4 \(.+\)\)$/);
  assert.equal(at(114), 'nothing on the record this Cycle');
}));

// agy 2026-12-01 #1, #2: a file whose every line is torn is damaged, not an empty record; the fault is said in words.
test('neighborhood_read: a snapshot with every line torn is damaged, never no residents', async () => workspace(async (root) => {
  const tabs = { Neighborhood_Map: [{ Neighborhood: 'KONO', Cycle: '116' }] };
  const d = deps(root); d.sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [] };
  fs.mkdirSync(path.join(root, 'output'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl'), '<html>bad gateway\n{torn\n');
  const said = await ww.neighborhoodRead({ neighborhood: 'KONO' }, d);
  assert.match(said, /live there: unavailable \(the ledger snapshot could not be read: the file is damaged\)/);
  assert.ok(!/position \d|SyntaxError|EISDIR/.test(said), 'no parser text or errno name');
}));

test('a tracker row in the lean pack holds no chain prose (NextScheduledAction, MilestoneNotes); the whole record keeps every column', async () => {
  const row = { InitiativeID: 'INIT-001', Name: 'Stabilization Fund', Status: 'passed', Stage: 'Standing', NextScheduledAction: 'Confirm the publishing office', NextActionCycle: '118', MilestoneNotes: 'C117: filing drafted' };
  const d = { root: '/nowhere', sheets: { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? [row] : []), getRawSheetData: async () => [[]] } };
  const text = (blocks, re) => blocks.find((b) => re.test(b.title)).text;
  for (const [id, re] of [['STAFF-DM-COMM', /^Your initiative/], ['STAFF-MANAGER', /^Every initiative/]]) {
    const lean = text((await ww.FILLS[id].build(118, { deps: d, window: 1 })).blocks, re);
    const whole = text((await ww.FILLS[id].build(118, { deps: d })).blocks, re);
    assert.ok(!/NextScheduledAction|publishing office|MilestoneNotes|filing drafted/.test(lean), id + ' lean');
    assert.match(lean, /INIT-001/); assert.match(lean, /118/);
    assert.match(whole, /Confirm the publishing office/, id + ' whole');
  }
  assert.match(text((await ww.FILLS['STAFF-DM-COMM'].build(118, { deps: d })).blocks, /^Your initiative/), /MilestoneNotes: C117: filing drafted/);
});

// engine.399 (builder 2026-12-12, "A," then "B"): the reported pair, never the engine's crime columns
test('engine.399: highLow reads ReportedClearance over the hoods that have one and says how many; other columns still need every row', () => {
  const rows = [{ N: 'A', ReportedClearance: '0.5', X: '1' }, { N: 'B', ReportedClearance: '', X: '' }, { N: 'C', ReportedClearance: '0.25', X: '3' }];
  const out = ww.highLow(rows, ['ReportedClearance', 'X'], 'N', ['ReportedClearance']);
  assert.equal(out.length, 1);
  assert.equal(out[0].Column, 'ReportedClearance (2 of 3 neighborhoods; blank where none were reported)');
  assert.equal(out[0].Highest, '0.5 — A'); assert.equal(out[0].Lowest, '0.25 — C');
});
test('engine.399: both sheet_reads drop IncidentCount, ClearanceRate, ReportingRate once the tab has the reported pair, and not before', () => {
  const { privateRowsOff } = require('./cron-desk-writer');
  const after = privateRowsOff('Crime_Metrics', [['Neighborhood', 'ClearanceRate', 'IncidentCount', 'ReportedIncidents', 'ReportingRate', 'ReportedClearance'], ['T', 0.2, 10, 6, 0.62, 0.33]]);
  assert.deepEqual(after, [['Neighborhood', 'ReportedIncidents', 'ReportedClearance'], ['T', 6, 0.33]]);
  const before = [['Neighborhood', 'ClearanceRate', 'IncidentCount'], ['T', 0.2, 10]];
  assert.deepEqual(privateRowsOff('Crime_Metrics', before), before);
});
test('engine.399: the chief and the DA are handed the reported pair; the switch week\'s last Cycle is blank; before the switch, as it was', async () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'godworld-e399-ww-'));
  const crimeAfter = [
    { Neighborhood: 'Temescal', PropertyCrimeIndex: '51', ResponseTimeAvg: '10.7', ClearanceRate: '0.19', IncidentCount: '10', LastUpdated: '120', ReportedIncidents: '6', ReportingRate: '0.62', ReportedClearance: '0.33' },
    { Neighborhood: 'KONO', PropertyCrimeIndex: '40', ResponseTimeAvg: '10.1', ClearanceRate: '0.25', IncidentCount: '1', LastUpdated: '120', ReportedIncidents: '0', ReportingRate: '0.62', ReportedClearance: '' }];
  const crimeBefore = [{ Neighborhood: 'Temescal', PropertyCrimeIndex: '50', ResponseTimeAvg: '10.8', ClearanceRate: '0.22', IncidentCount: '9', LastUpdated: '119' },
    { Neighborhood: 'KONO', PropertyCrimeIndex: '41', ResponseTimeAvg: '9.6', ClearanceRate: '0.26', IncidentCount: '4', LastUpdated: '119' }];
  const census = [119, 120].map((c) => ({ Cycle: String(c), System: 'judicial', GeographicScope: 'city', Neighborhood: '', IntakeType: 'arrest', TotalIntakes: '2', OpeningOccupancy: '5', ClosingOccupancy: '5', Exits: '2' }));
  const run = async (id, crime, prev) => {
    const tabs = { Crime_Metrics: crime, Care_Justice_Census: census };
    const sheets = { getSheetAsObjects: async (tab) => tabs[tab] || [], getRawSheetData: async () => [] };
    const r = await ww.FILLS[id].build(120, { deps: { root, sheets, readPrev: (tab) => (tab === 'Crime_Metrics' ? prev : []) }, window: 1, cache: {} });
    return r.blocks.map((b) => '## ' + b.title + '\n' + b.text).join('\n');
  };
  const chief = await run('CHIEF-POLICE', crimeAfter, crimeBefore);
  assert.ok(!/IncidentCount|\| ClearanceRate|ReportingRate/.test(chief), 'no engine column on the chief\'s pack');
  assert.match(chief, /ReportedIncidents \| ReportedClearance/);
  assert.match(chief, /ReportedClearance \(1 of 2 neighborhoods; blank where none were reported\)/);
  assert.match(chief, /\| Clearance rate\n/);
  assert.match(chief, /\n119 \| [^\n]* \| 2 \| 5 \| 5 \| 2 \|  \| 10\.2 \| \n/, 'the switch week\'s last Cycle: incidents and clearance blank, never 0');
  assert.match(chief, /\n120 \| [^\n]* \| 2 \| 5 \| 5 \| 2 \| 6 \| 10\.4 \| 0\.33/, 'this Cycle: reported incidents, arrests ÷ them');
  const da = await run('DA-01', crimeAfter, crimeBefore);
  assert.match(da, /Neighborhood \| ReportedIncidents \| ReportedClearance\n/);   // the fixture's level columns are blank, so the table leaves them out
  assert.ok(!/IncidentCount|ClearanceRate \||ReportingRate/.test(da.split('Clearance and incidents')[1] || ''));
  const chiefBefore = await run('CHIEF-POLICE', crimeBefore, []);
  assert.match(chiefBefore, /IncidentCount/); assert.match(chiefBefore, /Average clearance rate/);
  const daBefore = await run('DA-01', crimeBefore, []);
  assert.match(daBefore, /Neighborhood \| IncidentCount \| ClearanceRate\n/);
  fs.rmSync(root, { recursive: true, force: true });
});
