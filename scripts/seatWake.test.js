'use strict';
// pipeline.110 Task 11, cut 1 — the seat template (scripts/seatWake.js) and its runner (cron-civic-run.js runSeatDatawake).
// Spec: output/engine-sheet/2026-12-01-t11/d5-seat-build-spec.md. Synthetic fixtures only: no sheet, page or model is called.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sw = require('./seatWake');
const civ = require('./cron-civic-run');
const ww = require('./workerWake');

const D5 = { officeId: 'COUNCIL-D5', title: 'City Council District 5', holder: 'Janae Rivers', popid: 'POP-00043', district: 'D5', faction: 'OPP', agentDir: 'civic-office-council-d5', model: 'm' };
const OFFICE_MAP = { offices: [D5, { officeId: 'CHIEF-POLICE', popid: 'POP-00136', holder: 'Rafael Montez', title: 'Police Chief', agentDir: 'civic-office-police-chief' }], projects: [] };
const JOB_D5 = 'You hold District 5 on the city council — East Oakland. Your job is your district: what its people need, how it is doing, and what the city builds and runs there. You bring motions for your district to the council floor and you cast a ballot on every motion put to it; you answer for your district and your record when the Mayor, the council or the press ask. Your approval is your district\'s judgment of you. Spend your week on what will benefit your district: what its people need, read from what they lived and put on the record. Keep any initiative in your name moving; one that sits too long without progress stalls.';

const TABS = {
  Civic_Office_Ledger: [{ OfficeId: 'COUNCIL-D5', Holder: 'Janae Rivers', Faction: 'OPP', Approval: '58' }, { OfficeId: 'COUNCIL-D1', Approval: '95' }],
  Ripple_Ledger: [
    { Cycle: '117', CauseType: 'approval-shift', CauseId: 'COUNCIL-D5', CauseDetail: 'INIT-003 stalled in East Oakland; sentiment down', Magnitude: '-2' },
    { Cycle: '116', CauseType: 'approval-shift', CauseId: 'COUNCIL-D5', CauseDetail: 'an older line', Magnitude: '1' },
    { Cycle: '117', CauseType: 'approval-shift', CauseId: 'COUNCIL-D1', CauseDetail: 'not hers', Magnitude: '3' },
    { Cycle: '117', CauseType: 'initiative', CauseId: 'COUNCIL-D5', CauseDetail: 'not an approval line', Magnitude: '0' }],
  Neighborhood_Map: [
    { Cycle: '117', Neighborhood: 'East Oakland', Sentiment: '0.2', RetailVitality: '5.1', ChildAreas: 'Elmhurst, Coliseum', District: 'D5' },
    { Cycle: '117', Neighborhood: 'Fruitvale', Sentiment: '0.4', RetailVitality: '6', ChildAreas: '', District: 'D3' }],
  Neighborhood_Demographics: [{ Neighborhood: 'East Oakland', Students: '486', Adults: '1563', Seniors: '333' }, { Neighborhood: 'Fruitvale', Adults: '9' }],
  Reflection_Intake: [
    { Timestamp: 't', POPID: 'POP-00900', Cycle: '117', Daypart: 'evening', Tag: 'Civic', ReflectionExcerpt: 'The bus never comes.', Affect: 'Frustrated' },
    { Timestamp: 't', POPID: 'POP-00901', Cycle: '116', Daypart: 'midday', Tag: 'Neighborhood', ReflectionExcerpt: 'Elmhurst block party was good.', Affect: 'Warm' },
    { Timestamp: 't', POPID: 'POP-00900', Cycle: '112', Daypart: 'evening', Tag: 'Civic', ReflectionExcerpt: 'an old one', Affect: 'Flat' },
    { Timestamp: 't', POPID: 'POP-00902', Cycle: '117', Daypart: 'evening', Tag: 'Civic', ReflectionExcerpt: 'Fruitvale words', Affect: 'Flat' },
    { Timestamp: 't', POPID: 'POP-00043', Cycle: '117', Daypart: 'evening', Tag: 'Civic', ReflectionExcerpt: 'her own words', Affect: 'Flat' },
    { Timestamp: 't', POPID: 'POP-00903', Cycle: '117', Daypart: 'CIVIC', Tag: 'Civic', ReflectionExcerpt: 'a job statement', Affect: 'Flat' }],
  Initiative_Tracker: [
    { InitiativeID: 'INIT-003', Name: 'East Oakland Transit Loop', Type: 'vote', Status: 'passed', AffectedNeighborhoods: 'East Oakland, Fruitvale', PolicyDomain: 'transit', Notes: '' },
    { InitiativeID: 'INIT-004', Name: 'Elsewhere', Status: 'passed', AffectedNeighborhoods: 'Temescal' },
    { InitiativeID: 'INIT-020', Name: 'Coliseum Night Market', Type: 'motion', Status: 'pending-vote', Mold: 'event', AffectedNeighborhoods: 'Coliseum', Ballots: '{"COUNCIL-D5":"YES","COUNCIL-D1":"NO"}' },
    { InitiativeID: 'INIT-021', Name: 'Old Park', Type: 'motion', Status: 'passed', Mold: 'park', AffectedNeighborhoods: 'Dimond', Ballots: '{"COUNCIL-D5":"NO"}' }],
  World_Config: [{ Key: 'civicStageStallCycles', Value: 5 }, { Key: 'civicStageUntendedStallCycles', Value: 12 }],
  City_Treasury: [
    { Cycle: '117', Entry: 'REVENUE', Amount: '5000000', Counterparty: 'WEEKLY-ALLOCATION', BalanceAfter: '136753831', Note: 'weekly budget allocation' },
    { Cycle: '117', Entry: 'EXPENSE', Amount: '250000', Counterparty: 'INIT-003', BalanceAfter: '136503831', Note: 'D5 transit loop disbursement' },
    { Cycle: '117', Entry: 'EXPENSE', Amount: '1', Counterparty: 'x', BalanceAfter: '136503830', Note: 'D50 not hers' }],
};
const LEDGER = [
  { POPID: 'POP-00900', Name: 'Ada Reyes', Neighborhood: 'East Oakland' },
  { POPID: 'POP-00901', Name: 'Ben Ortiz', Neighborhood: 'Elmhurst' },
  { POPID: 'POP-00902', Name: 'Cy Lam', Neighborhood: 'Fruitvale' },
  { POPID: 'POP-00043', Name: 'Janae Rivers', Neighborhood: 'East Oakland' },
  { POPID: 'POP-00903', Name: 'Dee Job', Neighborhood: 'East Oakland' }];
const doc = (cycle, type, content) => ({ content, metadata: { cycle, type } });

function workspace(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'seat-wake-'));
  const clean = () => fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
  fs.mkdirSync(path.join(root, 'output', 'cron-civic', 'datawake'), { recursive: true });
  let out;
  try { out = fn(root); } catch (e) { clean(); throw e; }
  if (out && typeof out.then === 'function') return out.finally(clean);
  clean();
  return out;
}
function deps(root, over) {
  return Object.assign({
    root,
    sheets: { getSheetAsObjects: async (tab) => (TABS[tab] || []).map((r) => Object.assign({}, r)) },
    page: { searchPage_: async () => ({ results: [doc(116, 'reflection', 'The loop matters to East Oakland.')] }), recentPage_: async () => ({ results: [] }) },
    wp: { buildPool: async () => [{ popId: 'POP-00043', first: 'Janae', last: 'Rivers', cur: {} }],
      loadOfficeHolders: async () => ({ byPop: { 'POP-00043': { title: 'City Council District 5' } } }),
      identityLine: (c) => 'You are ' + c.first + ' ' + c.last + '. You hold the office of ' + c.office.title + '.' },
    dials: { disposition: () => 'steady' },
    readPrev: (tab) => (tab === 'Civic_Office_Ledger' ? [{ OfficeId: 'COUNCIL-D5', Approval: '60' }]
      : tab === 'Neighborhood_Map' ? [{ Cycle: '116', Neighborhood: 'East Oakland', Sentiment: '0.3', RetailVitality: '5.0', ChildAreas: 'Elmhurst, Coliseum', District: 'D5' }] : null),
    readPrevMeta: () => ({ cycle: 116 }),
    ledgerRows: LEDGER,
    loadMolds: () => null,
  }, over || {});
}
const MOLDS = { on: true, failFactor: -0.5, votesNeeded: 5, floorCycles: 2, molds: { event: { cost: 2000000, run: 2, effects: { sentiment: 0.02 } }, park: { cost: 5000000, run: 6, effects: { publicSpaces: 0.05 } } } };
const CONF = { id: 'CONF-116-civic-office-council-d5', cycle: 116, agentDir: 'civic-office-council-d5', demand: 'x — fallback',
  sourceText: '## Janae Rivers — District 5\n**Agent:** .claude/agents/civic-office-council-d5/\n- **Address:** What is the plan for the loop?\n- **Why:** It stalled.' };
function gate(over) {
  return Object.assign({ office: D5, moldCfg: null, boardIds: new Set(['INIT-003']), childToParent: {}, geographyIssue: null, cycle: 117, confrontations: [],
    answeredConfrontationIds: new Set(), answerEvidenceAvailable: true, civic47Pilot: false, trackerRows: [], moveLedger: null, loadPetitionData: () => ({}) }, over || {});
}

test('the approval lines mirror the engine\'s (updateCivicApprovalRatings.js): the test fails when they part', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'updateCivicApprovalRatings.js'), 'utf8');
  assert.equal(Number((src.match(/var CHALLENGER_NAMED_BELOW_\s*=\s*(\d+)/) || [])[1]), sw.CHALLENGER_NAMED_BELOW);
  assert.equal(Number((src.match(/var SEAT_LOST_BELOW_\s*=\s*(\d+)/) || [])[1]), sw.SEAT_LOST_BELOW);
  assert.equal(sw.APPROVAL_RULE, 'A challenger is named below 40; below 30 the challenger takes the seat.');
});

test('the job sentence for District 5, word for word; the hoods come off lib/districtMap.js', () => {
  assert.equal(sw.jobSentence(sw.seatOffice('COUNCIL-D5', OFFICE_MAP)), JOB_D5);
  const d2 = sw.seatOffice('COUNCIL-D2', { offices: [{ officeId: 'COUNCIL-D2', holder: 'Leonard Tran', district: 'D2', agentDir: 'civic-office-council-d2' }] });
  assert.match(sw.jobSentence(d2), /^You hold District 2 on the city council — Downtown, Chinatown, Jack London and Baylight District\. /);
  assert.equal(sw.askerLine(sw.seatOffice('COUNCIL-D5', OFFICE_MAP)), 'Councilmember Janae Rivers, District 5');
  assert.throws(() => sw.seatOffice('MAYOR-01', OFFICE_MAP), /no seat template/);
  assert.throws(() => sw.seatOffice('CHIEF-POLICE', OFFICE_MAP), /no seat template/);
});

test('the wake: sheet line, blank, job + record duty, memory — no persona, faction or tone; the blocks in the spec\'s order; the task last', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, date: '2026-12-01', gate: gate(), deps: deps(root) });
  const sys = w.system.split('\n');
  assert.equal(sys[0], 'You are Janae Rivers. You hold the office of City Council District 5. Your temperament: steady.');
  assert.equal(sys[1], '');
  assert.equal(sys[2], JOB_D5 + ' ' + ww.RECORD_DUTY);
  assert.equal(sys[4], 'From your own memory:');
  assert.ok(!/OPP|Progressive|faction|persona|IDENTITY/i.test(w.system));
  assert.deepEqual(w.blocks.map((b) => b.title), ['Your approval', 'East Oakland, Cycle 117', 'Its people', 'What East Oakland\'s residents put on the record',
    'What East Oakland\'s residents lived out in the neighborhood, Cycle 117', 'What the city runs in your district', 'Your initiatives', 'The council floor', 'What you have done and said on the record']);
  assert.ok(w.user.endsWith('\n\nCycle 117, a working day in your seat. Your reply goes on the record as your statement, exactly as you give it.'));
  // every block is a record she can open whole
  assert.deepEqual(Object.keys(w.records), w.blocks.map((b) => b.title));
  assert.ok(!/OPP|vote YES|you should|consider/i.test(w.user));
}));

test('block 1, your approval: the ledger row, last Cycle off the dump before it, the engine\'s own line, the rule; the record every Cycle', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, date: '2026-12-01', gate: gate(), deps: deps(root) });
  const t = w.blocks[0].text;
  assert.equal(t, 'Approval, Cycle 117: 58\nApproval, Cycle 116: 60\nThe engine\'s line for Cycle 117: INIT-003 stalled in East Oakland; sentiment down (Magnitude -2)\n' + sw.APPROVAL_RULE);
  assert.match(w.records['Your approval'], /Cycle 116: an older line \(Magnitude 1\)/);
  assert.ok(!/not hers|not an approval line/.test(w.records['Your approval']));
  // a dump that is not last Cycle's is not last Cycle
  const w2 = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root, { readPrevMeta: () => ({ cycle: 115 }) }) });
  assert.match(w2.blocks[0].text, /Approval, Cycle 116: not on file/);
}));

test('blocks 2 and 3: the hood\'s map row, every column with last Cycle\'s beside it; its people', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const t = w.blocks[1].text;
  assert.match(t, /^Cycle: 117\nNeighborhood: East Oakland\nSentiment: 0\.2 \(Cycle 116: 0\.3\)\nRetailVitality: 5\.1 \(Cycle 116: 5\.0\)/);
  assert.equal(w.blocks[2].text, 'Neighborhood: East Oakland\nStudents: 486\nAdults: 1563\nSeniors: 333');
  const w2 = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root, { readPrev: () => null }) });
  assert.match(w2.blocks[1].text, /^\(last Cycle's row is not on file\)\n/);
}));

test('block 4, the residents\' words: her hood\'s residents (child areas folded), not office holders, not job dayparts, three Cycles, newest first; the record every Cycle', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const t = w.blocks[3].text.split('\n');
  assert.equal(t[0], 'Cycle | Name | POPID | Daypart | Tag | ReflectionExcerpt | Affect');
  assert.equal(t.length, 3);
  assert.match(t[1], /^117 \| Ada Reyes \| POP-00900 \| evening \| Civic \| The bus never comes\./);
  assert.match(t[2], /^116 \| Ben Ortiz \| POP-00901 /);   // Elmhurst folds to East Oakland
  assert.ok(!/Fruitvale words|her own words|a job statement|an old one/.test(w.blocks[3].text));
  assert.match(w.records['What East Oakland\'s residents put on the record'], /112 \| Ada Reyes \| POP-00900 .*an old one/);
  // none in the window, said with the window; no snapshot, said as unreadable
  const quiet = deps(root, { sheets: { getSheetAsObjects: async (tab) => (tab === 'Reflection_Intake' ? [] : TABS[tab] || []) } });
  assert.equal((await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: quiet })).blocks[3].text, 'none in Cycles 115–117');
  const blind = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root, { ledgerRows: undefined, root }) });
  assert.match(blind.blocks[3].text, /^unreadable \(the citizen ledger snapshot could not be read/);
  assert.ok(blind.unreadable.some((x) => /residents put on the record: unreadable/.test(x)));
}));

test('block 5, what the city runs there: tracker rows naming her hoods (child areas folded), every column; the treasury\'s D5 expenses', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const t = w.blocks[5].text;
  assert.match(t, /InitiativeID: INIT-003\nName: East Oakland Transit Loop/);
  assert.match(t, /InitiativeID: INIT-020/);   // Coliseum folds to East Oakland
  assert.ok(!/INIT-004|INIT-021/.test(t));
  assert.match(t, /The city treasury's expenses filed to District 5:\nCycle \| Entry \| Amount \| Counterparty \| BalanceAfter \| Note\n117 \| EXPENSE \| 250000 \| INIT-003 \| 136503831 \| D5 transit loop disbursement$/);
}));

test('block 6, the floor: closed — the eight categories and their bands; open — the motions waiting, each kind\'s line, the city\'s money', async () => workspace(async (root) => {
  const closed = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const c = closed.blocks[7].text.split('\n');
  assert.equal(c.length, 9);
  assert.equal(c[1], '- health — clinics, care: $5M–$100M');
  const open = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate({ moldCfg: MOLDS }), deps: deps(root) });
  const t = open.blocks[7].text;
  assert.match(t, /^Motions waiting on a vote:\nInitiativeID: INIT-020/);
  assert.ok(!/INIT-021/.test(t));
  assert.match(t, /The kinds a motion is brought as \(5 YES votes of nine pass a motion\):\n- event — \$2M from the treasury, runs 2 Cycles\./);
  assert.match(t, /City treasury: \$136\.5M on hand\. The motions on the floor would cost \$2M if all pass\./);
  assert.ok(open.floorOn && !closed.floorOn);
}));

test('block 7, Mara\'s question: only while one is open to her — her ask and her reason', async () => workspace(async (root) => {
  const none = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  assert.ok(!none.blocks.some((b) => /Mara/.test(b.title)));
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate({ confrontations: [CONF] }), deps: deps(root) });
  const b = w.blocks.find((x) => x.title === 'Mara\'s question to you');
  assert.equal(b.text, 'What is the plan for the loop? It stalled.');
  assert.equal(w.blocks.indexOf(b), 8);
}));

test('block 5b, your initiatives (D5 steer 2026-12-14, words approved): hers by ProposingOffice, her work moves or LastWorkSeat; the city\'s stall clock; others\' out', async () => workspace(async (root) => {
  const TR = [
    { InitiativeID: 'INIT-030', Name: 'Elmhurst Rec Center', Status: 'passed', Stage: 'Funded', LastStageChangeCycle: '115', ProposingOffice: 'COUNCIL-D5', Proposer: 'Janae Rivers' },
    { InitiativeID: 'INIT-031', Name: 'Eastmont Library Hours', Status: 'proposed', Stage: 'Proposed', ProposedCycle: '116', ProposingOffice: 'COUNCIL-D5', Proposer: 'Janae Rivers' },
    { InitiativeID: 'INIT-032', Name: 'Citywide Crossing Guards', Status: 'passed', Stage: 'Standing', LastStageChangeCycle: '100', LastWorkCycle: '104', LastWorkSeat: 'civic-office-council-d1, civic-office-council-d5', ProposingOffice: 'MAYOR-01', Proposer: 'Avery Santana' },
    { InitiativeID: 'INIT-033', Name: 'Not Hers', Status: 'passed', Stage: 'Standing', LastWorkCycle: '116', LastWorkSeat: 'civic-office-council-d1', ProposingOffice: 'COUNCIL-D1', Proposer: 'Denise Carter' },
    { InitiativeID: 'INIT-034', Name: 'Old Pipeline', Status: 'passed', ImplementationPhase: 'stalled', LastWorkCycle: '116', LastWorkSeat: 'civic-office-council-d5', ProposingOffice: 'MAYOR-01', Proposer: 'Avery Santana' }];
  const dd = deps(root, { sheets: { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? TR : TABS[tab] || []).map((r) => Object.assign({}, r)) } });
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: dd });
  const b = w.blocks.find((x) => x.title === 'Your initiatives');
  assert.equal(w.blocks.indexOf(b), 6);
  assert.equal(b.text, [
    '- INIT-030 "Elmhurst Rec Center" (in your name)',
    '  Funded since Cycle 115. It stalls after 5 Cycles without reaching its next stage: 3 left.',
    '- INIT-031 "Eastmont Library Hours" (in your name)',
    '  Proposed Cycle 116, waiting on a vote.',
    '- INIT-032 "Citywide Crossing Guards" (brought by Mayor Avery Santana; you have worked on it)',
    '  Standing. Last tended Cycle 104. It has gone 13 Cycles with no one tending it, past the 12 that stall it.',
    '- INIT-034 "Old Pipeline" (brought by Mayor Avery Santana; you have worked on it)',
    '  Stalled. Last worked Cycle 116.'].join('\n'));
  assert.ok(!w.unreadable.some((u) => /Your initiatives/.test(u)), JSON.stringify(w.unreadable));
  // none in her name: the closing line; no dials on World_Config: said in unreadable, the rows still listed without a clock
  const none = deps(root, { sheets: { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? TR.slice(2) : tab === 'World_Config' ? [] : TABS[tab] || []).map((r) => Object.assign({}, r)) } });
  const w2 = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: none });
  const b2 = w2.blocks.find((x) => x.title === 'Your initiatives');
  assert.match(b2.text, /^- INIT-032 "Citywide Crossing Guards" \(brought by Mayor Avery Santana; you have worked on it\)\n  Standing\. Last worked Cycle 104\.\n/);
  assert.ok(b2.text.endsWith('\n\nNone is in your name yet. One you bring to the floor is listed here as yours.\n(the stall clock\'s two settings are not on World_Config)'), b2.text);
  assert.ok(w2.unreadable.some((u) => /Your initiatives: the stall clock/.test(u)), JSON.stringify(w2.unreadable));
  // agy 12-14: a failed / vetoed one says so (never "waiting on a vote"); a work move alone counts (a rejected one does not); case-blind
  const dir = path.join(root, 'output', 'cron-civic', 'moves');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'moves_c117.jsonl'), [
    { moveId: 'MV-a', cycle: 117, agentDir: 'civic-office-council-d5', popid: 'POP-00043', type: 'work', payload: { initiativeId: 'init-040' }, status: 'applied' },
    { moveId: 'MV-b', cycle: 117, agentDir: 'civic-office-council-d5', popid: 'POP-00043', type: 'work', payload: { initiativeId: 'INIT-041' }, status: 'rejected' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n');
  const TR3 = [
    { InitiativeID: 'INIT-035', Name: 'Failed One', Status: 'failed', Stage: 'Proposed', ProposedCycle: '110', ProposingOffice: 'council-d5', Proposer: 'Janae Rivers' },
    { InitiativeID: 'INIT-036', Name: 'Vetoed One', Status: 'vetoed', Stage: 'Proposed', ProposingOffice: 'COUNCIL-D5', Proposer: 'Janae Rivers' },
    { InitiativeID: 'INIT-040', Name: 'By Her Move', Status: 'passed', Stage: 'Standing', LastWorkCycle: '117', LastWorkSeat: 'civic-office-council-d1', ProposingOffice: 'MAYOR-01', Proposer: 'Avery Santana' },
    { InitiativeID: 'INIT-041', Name: 'Rejected Work', Status: 'passed', Stage: 'Standing', LastWorkCycle: '117', LastWorkSeat: 'civic-office-council-d1', ProposingOffice: 'MAYOR-01', Proposer: 'Avery Santana' },
    { InitiativeID: 'INIT-042', Name: 'Seat In Caps', Status: 'passed', ImplementationPhase: 'stalled', LastWorkCycle: '115', LastWorkSeat: 'Civic-Office-Council-D5', ProposingOffice: 'MAYOR-01', Proposer: 'Avery Santana' }];
  const d3 = deps(root, { sheets: { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? TR3 : TABS[tab] || []).map((r) => Object.assign({}, r)) } });
  const b3 = (await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: d3 })).blocks.find((x) => x.title === 'Your initiatives');
  assert.equal(b3.text, [
    '- INIT-035 "Failed One" (in your name)', '  Failed.',
    '- INIT-036 "Vetoed One" (in your name)', '  Vetoed.',
    '- INIT-040 "By Her Move" (brought by Mayor Avery Santana; you have worked on it)', '  Standing. Last tended Cycle 117. It stalls after 12 Cycles with no one tending it: 12 left.',
    '- INIT-042 "Seat In Caps" (brought by Mayor Avery Santana; you have worked on it)', '  Stalled. Last worked Cycle 115.'].join('\n'));
  // a moves-folder fault is said in the block, not only in unreadable
  fs.writeFileSync(path.join(dir, 'moves_c116.jsonl'), '{not json\n');
  const w4 = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: d3 });
  const b4 = w4.blocks.find((x) => x.title === 'Your initiatives');
  assert.match(b4.text, /\n\(your move record could not be read in full: Cycle 116 /);
  assert.ok(w4.unreadable.some((u) => /^Your initiatives: your move record could not be read in full/.test(u)), JSON.stringify(w4.unreadable));
  // the job sentence carries the steer
  assert.ok(w.system.includes('Spend your week on what will benefit your district: what its people need, read from what they lived and put on the record. Keep any initiative in your name moving; one that sits too long without progress stalls.'));
}));

test('block 8, her record: her moves by POPID folded last-line-wins with each status, her ballots with each motion\'s Status, her last statement', async () => workspace(async (root) => {
  const dir = path.join(root, 'output', 'cron-civic', 'moves');
  fs.writeFileSync(path.join(dir, 'moves_c116.jsonl'), [
    { moveId: 'MV-116-civic-office-council-d5-2026-11-24', cycle: 116, date: '2026-11-24', agentDir: 'civic-office-council-d5', popid: 'POP-00043', type: 'work', payload: { initiativeId: 'INIT-003' }, status: 'pending' },
    { moveId: 'MV-116-civic-office-council-d5-2026-11-24', status: 'applied', detail: 'LastWorkCycle 117' },
    { moveId: 'MV-116-x', cycle: 116, agentDir: 'civic-office-council-d1', popid: 'POP-00501', type: 'work', payload: { initiativeId: 'INIT-9' }, status: 'pending' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n');
  fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'datawake', 'civic-office-council-d5_2026-11-25.json'),
    JSON.stringify({ template: 'seat/1', finishReason: 'stop', cycle: 116, statement: 'The loop comes first.' }));
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, date: '2026-12-01', gate: gate(), deps: deps(root) });
  const t = w.blocks[8].text;
  assert.ok(!/2026-/.test(t), 'Cycles only, never a calendar date');
  assert.match(t, /^Your moves:\n- Cycle 116, work: initiativeId: INIT-003 — applied \(LastWorkCycle 117\)\n\nYour ballots:\n/);
  assert.ok(!/INIT-9/.test(t));
  assert.match(t, /- INIT-020 "Coliseum Night Market": YES \(Status: pending-vote\)\n- INIT-021 "Old Park": NO \(Status: passed\)/);
  assert.match(t, /Your last statement on the record \(Cycle 116\):\nThe loop comes first\.$/);
  const fresh = await workspace(async (r2) => (await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(r2, { sheets: { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? [] : TABS[tab] || []) } }) })).blocks[8].text);
  assert.equal(fresh, 'Your moves:\nnone yet\n\nYour ballots:\nnone yet\n\nYour last statement on the record:\nnone yet');
}));

test('workerWake.lastReport hands back a seat/1 statement as her last one (and still a worker/2 report)', () => workspace((root) => {
  const dir = path.join(root, 'output', 'cron-civic', 'datawake');
  fs.writeFileSync(path.join(dir, 'civic-office-council-d5_2026-11-25.json'), JSON.stringify({ template: 'seat/1', finishReason: 'stop', cycle: 116, statement: 'Mine.' }));
  fs.writeFileSync(path.join(dir, 'civic-office-council-d5_2026-11-26.json'), JSON.stringify({ template: 'seat/1', finishReason: 'tool_calls', cycle: 116, statement: 'cut' }));
  fs.writeFileSync(path.join(dir, 'worker-x_2026-11-25.json'), JSON.stringify({ template: 'worker/2', finishReason: 'stop', cycle: 116, statement: 'W.' }));
  fs.writeFileSync(path.join(dir, 'civic-office-council-d1_2026-11-25.json'), JSON.stringify({ office: 'council_d1', cycle: 116, statement: 'legacy', finishReason: 'stop' }));
  assert.deepEqual(ww.lastReport('civic-office-council-d5', '2026-12-01', { root }), { date: '2026-11-25', cycle: 116, statement: 'Mine.' });
  assert.equal(ww.lastReport('worker-x', '2026-12-01', { root }).statement, 'W.');
  assert.equal(ww.lastReport('civic-office-council-d1', '2026-12-01', { root }), null);
}));

// ---- the tools ----
test('the tools: the worker\'s reads, ask_worker for a seat, the moves with enums off her own turf; no canvass, no patrol', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const askTool = { type: 'function', function: { name: 'ask_worker', description: 'seat ask', parameters: { type: 'object', properties: {} } } };
  const names = (ts) => ts.map((t) => t.function.name);
  const closed = sw.toolsFor(w, gate(), { validate: civ.validateDatawakeMoves, askTool });
  assert.deepEqual(names(closed), ['sheet_read', 'citizen_lookup', 'canon_recall', 'memory_recall', 'record_read', 'neighborhood_read', 'ask_worker', 'propose', 'work']);
  const p = closed.find((t) => t.function.name === 'propose').function.parameters;
  assert.deepEqual(p.properties.category.enum, ['health', 'transit', 'education', 'economic', 'workforce', 'safety', 'sports', 'environment']);
  assert.deepEqual(p.properties.reach.enum, ['hood', 'district']);
  assert.deepEqual(p.properties.hoods.items.enum, ['East Oakland']);
  assert.ok(p.properties.budget && p.required.includes('budget'));
  assert.deepEqual(closed.find((t) => t.function.name === 'record_read').function.parameters.properties.record.enum, Object.keys(w.records));
  assert.deepEqual(closed.find((t) => t.function.name === 'work').function.parameters.properties.initiativeId.enum, ['INIT-003']);
  // the floor open: the kinds, no budget
  const open = sw.toolsFor(w, gate({ moldCfg: MOLDS }), { validate: civ.validateDatawakeMoves, askTool });
  const po = open.find((t) => t.function.name === 'propose').function.parameters;
  assert.deepEqual(po.properties.category.enum, ['event', 'park']);
  assert.ok(!po.properties.budget && !po.required.includes('budget'));
  // a question open: answer offered; nothing on her board the gate takes: no work
  const withQ = sw.toolsFor(w, gate({ confrontations: [CONF], boardIds: new Set() }), { validate: civ.validateDatawakeMoves, askTool });
  assert.deepEqual(names(withQ).slice(7), ['propose', 'answer']);
  assert.deepEqual(withQ.find((t) => t.function.name === 'answer').function.parameters.properties, { text: { type: 'string' } });
  for (const t of closed.concat(open, withQ)) assert.ok(!/canvass|patrol/.test(t.function.name));
  // no tool says when to use it
  for (const t of closed.concat(open, withQ)) assert.ok(!/\b(should|must|consider|try to)\b/i.test(t.function.description), t.function.name);
}));

test('call_vote and renew: offered only when the gate would take a row; the enum lists only those rows; renew shows each row\'s band', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const rows = [
    { InitiativeID: 'INIT-003', Status: 'override-passed', Stage: 'Delivering', ImplementationPhase: 'implementation-active', PolicyDomain: 'transit', AffectedNeighborhoods: 'East Oakland' },
    { InitiativeID: 'INIT-030', Status: 'proposed', VoteCycle: '', PolicyDomain: 'economic', AffectedNeighborhoods: 'East Oakland' },
    { InitiativeID: 'INIT-031', Status: 'passed', PolicyDomain: 'transit', AffectedNeighborhoods: 'East Oakland' }];
  const g = gate({ boardIds: new Set(['INIT-003', 'INIT-030', 'INIT-031']), trackerRows: rows, loadPetitionData: () => ({ stub: true }) });
  const realCount = require('./civicPetitions').countPetition;
  require('./civicPetitions').countPetition = () => ({ support: { reason: 'domain-rules-deferred' } });
  try {
    const ts = sw.toolsFor(w, g, { validate: civ.validateDatawakeMoves });
    const cv = ts.find((t) => t.function.name === 'call_vote');
    assert.deepEqual(cv.function.parameters.properties.initiativeId.enum, ['INIT-030']);
    const rn = ts.find((t) => t.function.name === 'renew');
    assert.deepEqual(rn.function.parameters.properties.initiativeId.enum, ['INIT-003']);
    assert.match(rn.function.description, /INIT-003 \$20M–\$500M/);
  } finally { require('./civicPetitions').countPetition = realCount; }
}));

// ---- block 4b, what her residents lived out in the neighborhood (builder 2026-12-10: "Out in the hood only", "Tighten it") ----
test('outInTheHood: a named place, a street / civic / scene source, or an untagged scene line; the private rest stays out', () => {
  const yes = ['Daily-Family-Up-M|source:familyLife|act:game|at:field|place:PRG-003', 'Neighborhood-Sociability-Up-M|source:communityLife|venue:local|place:BIZ-00221',
    'Neighborhood-Composure-Down-S|source:neighborhood|act:walk', 'Civic Perception-Openness-Down-S|source:civicNews', 'Neighborhood-Outabout-Down-S', 'Neighborhood-Openness-Up-S',
    'Daily-Composure-Up-S|source:familyLife|act:service|place:BIZ-00078', 'FirstFriday-Openness-Up-S', 'Strain', 'Friction'];
  const no = ['Personal-Integrity-Down-S|source:identity', 'Background-Outabout-Down-S|source:homeLife', 'Daily-Family-Down-S|source:familyLife',
    'Neighborhood-Sociability-Down-S|source:communityLife|grain:citizen', 'Neighborhood-Openness-Up-M|source:communityLife|with:colleague',
    'Neighborhood-Composure-Down-S|source:nbhdState', 'Media-Composure-Down-S|source:media', 'Sports-Win|source:sports', 'Bond', 'Background-Warmth-Up-S',
    'Relationship-Sociability-Up-S', 'NeighborhoodWatch', '', null, undefined];
  for (const t of yes) assert.equal(sw.outInTheHood(t), true, t);
  for (const t of no) assert.equal(sw.outInTheHood(t), false, String(t));
});

test('block 4b: this Cycle\'s out-in-the-hood lines of her residents (child areas folded), named; office holders, other hoods, other Cycles and private lines out', async () => workspace(async (root) => {
  const life = [
    { POPID: 'POP-00900', Cycle: '117', EventTag: 'Neighborhood-Outabout-Down-S', EventText: 'noticed the Foothill shops closing up earlier' },
    { POPID: 'POP-00901', Cycle: '117', EventTag: 'X|source:familyLife|place:PRG-003', EventText: 'stood at the fence for a Saturday game [rivalry active]' },
    { POPID: 'POP-00900', Cycle: '117', EventTag: 'X|source:homeLife', EventText: 'a private moment' },
    { POPID: 'POP-00900', Cycle: '116', EventTag: 'Neighborhood-Outabout-Down-S', EventText: 'last week' },
    { POPID: 'POP-00902', Cycle: '117', EventTag: 'Neighborhood-Outabout-Down-S', EventText: 'Fruitvale scene' },
    { POPID: 'POP-00043', Cycle: '117', EventTag: 'Neighborhood-Outabout-Down-S', EventText: 'her own walk' },
    { POPID: 'POP-00900', Cycle: '117', EventTag: 'Neighborhood-Outabout-Down-S', EventText: 'noticed the Foothill shops closing up earlier' }];
  const dd = deps(root, { sheets: { getSheetAsObjects: async (tab) => (tab === 'LifeHistory_Log' ? life : TABS[tab] || []) } });
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: dd });
  const b = w.blocks.find((x) => x.title === 'What East Oakland\'s residents lived out in the neighborhood, Cycle 117');
  assert.equal(b.text, '- Ada Reyes (POP-00900): noticed the Foothill shops closing up earlier\n- Ben Ortiz (POP-00901): stood at the fence for a Saturday game');
  const none = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  assert.equal(none.blocks.find((x) => /lived out/.test(x.title)).text, 'none this Cycle');
  const broken = deps(root, { sheets: { getSheetAsObjects: async (tab) => { if (tab === 'LifeHistory_Log') throw new Error('quota'); return TABS[tab] || []; } } });
  const wb = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: broken });
  assert.equal(wb.blocks.find((x) => /lived out/.test(x.title)).text, 'unreadable (LifeHistory_Log could not be read: quota)');
  assert.ok(wb.unreadable.some((u) => /lived out/.test(u)));
}));

// ---- the executor: moves checked when called, verdict at once; reads and moves on their own allowances ----
test('the executor: a move is checked when called and its verdict returned at once; accepted moves are staged, not written', async () => {
  const reads = [];
  const ex = sw.seatExecutor({ office: D5, gate: gate({ confrontations: [CONF] }), validate: civ.validateDatawakeMoves, readExec: async (n, i) => { reads.push(n); return 'rows'; }, ask: { run: async () => 'Chief answered:\nwhole answer' } });
  assert.equal(await ex.exec('propose', { title: 'Loop lights', purpose: 'dark stops', category: 'transit', reach: 'district', budget: '$25M' }), 'filed');
  assert.equal(await ex.exec('propose', { title: 'Downtown lights', purpose: 'p', category: 'transit', reach: 'hood', hoods: ['Downtown'], budget: '$25M' }),
    'not filed: hood-out-of-district("Downtown" folds to Downtown, not in D5)');
  assert.equal(await ex.exec('answer', { text: 'The loop reopens next Cycle.' }), 'filed');
  assert.equal(await ex.exec('work', { initiativeId: 'INIT-003' }), 'Your moves for this wake are spent.');
  assert.deepEqual(ex.state.accepted.map((a) => a.type), ['propose', 'answer']);
  assert.equal(ex.state.accepted[1].payload.confrontationId, CONF.id);   // the answer binds itself
  assert.equal(ex.state.rejected.length, 1);
  // reads and asks on their own allowances (trial 2 2026-12-10, agy 4.1): six reads spent, an ask still goes to the worker
  for (let i = 0; i < 6; i++) assert.equal(await ex.exec('sheet_read', { tab: 'Crime_Metrics' }), 'rows');
  assert.equal(await ex.exec('record_read', { record: 'x' }), 'Your reads for this wake are spent.');
  assert.equal(await ex.exec('ask_worker', { office: 'CHIEF-POLICE', question: 'q' }), 'Chief answered:\nwhole answer');
  assert.equal(reads.length, 6);
  assert.equal(ex.state.reads, 6);
  assert.equal(sw.LOOP_CALLS, (sw.READS_PER_WAKE + sw.ASKS_PER_WAKE) * 2 + sw.MOVES_PER_WAKE);
});

test('the executor: a second call-vote on one row in one wake is refused, as the gate refuses it across wakes', async () => {
  const rows = [{ InitiativeID: 'INIT-030', Status: 'proposed', VoteCycle: '', PolicyDomain: 'economic', AffectedNeighborhoods: 'East Oakland' }];
  const realCount = require('./civicPetitions').countPetition;
  require('./civicPetitions').countPetition = () => ({ support: { reason: 'domain-rules-deferred' } });
  try {
    const ex3 = sw.seatExecutor({ office: D5, gate: gate({ boardIds: new Set(['INIT-030']), trackerRows: rows, loadPetitionData: () => ({}) }), validate: civ.validateDatawakeMoves, readExec: async () => '' });
    assert.equal(await ex3.exec('call_vote', { initiativeId: 'INIT-030' }), 'filed');
    assert.match(await ex3.exec('call_vote', { initiativeId: 'INIT-030' }), /^not filed: call-vote-already-filed-this-week\(INIT-030/);
  } finally { require('./civicPetitions').countPetition = realCount; }
});

test('the move ledger: one id per move on the seat template (base, then :2, :3); answers and rejections as today', () => {
  const mv = { accepted: [{ type: 'propose', payload: { title: 'a' } }, { type: 'answer', payload: { confrontationId: 'CONF-116-x' } }, { type: 'work', payload: { initiativeId: 'INIT-1' } }, { type: 'renew', payload: { initiativeId: 'INIT-2' } }],
    rejected: [{ move: { type: 'work' }, reason: 'r' }] };
  const ids = civ.moveLedgerLines(D5, 117, '2026-12-01', mv, { perMoveIds: true }).map((l) => l.moveId);
  const b = 'MV-117-civic-office-council-d5-2026-12-01';
  assert.deepEqual(ids, [b, b + ':answer:CONF-116-x', b + ':2', b + ':3', b + ':rej0']);
  assert.equal(new Set(ids).size, ids.length);
});

// ---- the switch, on: D5 in the list ----
function withD5Live(fn) {
  sw.SEAT_LIVE.add('COUNCIL-D5');
  const done = () => sw.SEAT_LIVE.delete('COUNCIL-D5');
  let out;
  try { out = fn(); } catch (e) { done(); throw e; }
  if (out && typeof out.then === 'function') return out.finally(done);
  done();
  return out;
}
test('D5 live: she routes to the seat template; every other office routes as before; never on the workers\' rota', () => withD5Live(() => {
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'civic-office-map.json'), 'utf8'));
  assert.equal(civ.datawakeRoute('COUNCIL-D5'), 'seat');
  for (const o of civ.datawakeRota(map, 999)) if (o.officeId !== 'COUNCIL-D5') assert.equal(civ.datawakeRoute(o.officeId), 'legacy');
  assert.ok(civ.datawakeRota(map, 999).some((o) => o.officeId === 'COUNCIL-D5'), 'she keeps her turn on the elected rota');
  assert.ok(!civ.workerRota(map, 999).some((o) => o.officeId === 'COUNCIL-D5'));
}));

test('D5 live: no Thursday pack for her; the other seats keep theirs', () => withD5Live(() => {
  const agents = fs.mkdtempSync(path.join(os.tmpdir(), 'seat-agents-'));
  try {
    const d1 = { officeId: 'COUNCIL-D1', title: 'City Council District 1', holder: 'Denise Carter', popid: 'POP-00501', district: 'D1', agentDir: 'civic-office-council-d1' };
    const auto = require('./cron-work-wake').autoPackages(117, {}, { ledger: [], officeMap: { offices: [D5, d1], projects: [] }, named: new Set(), agentsDir: agents });
    assert.deepEqual(Object.keys(auto), ['auto-office-civic-office-council-d1']);
  } finally { fs.rmSync(agents, { recursive: true, force: true }); }
}));

test('D5 live: the floor opens her with the seat system turn; the other eight with their persona files', async () => {
  const floor = require('./civicFloor');
  const seats = []; for (let i = 1; i <= 9; i++) seats.push({ officeId: 'COUNCIL-D' + i, holder: 'Holder ' + i, district: 'D' + i, agentDir: 'civic-office-council-d' + i, model: 'm' + i });
  const cfg = [['Key', 'Value'], ['civicMotionsOn', 1], ['civicMold_park', 'cost=1000000;run=4;sentiment=0.02'], ['civicMoldFailFactor', -0.5], ['civicMotionVotesNeeded', 5], ['civicMotionFloorCycles', 2], ['cycleCount', 119]];
  const tracker = [['InitiativeID', 'Name', 'Type', 'Status', 'VoteCycle', 'Notes', 'LastUpdated', 'AffectedNeighborhoods', 'Proposer', 'ProposingOffice', 'ProposedCycle', 'Ballots', 'Mold']];
  const sheets = { async getSheetData(tab) { return tab === 'World_Config' ? cfg : tracker; }, async getRawSheetData() { return tracker.map((r) => r.slice()); },
    async getSheetAsObjects(tab) { return tab === 'Initiative_Tracker' ? [] : [{ Cycle: 119, Neighborhood: 'East Oakland', Sentiment: 0.1 }]; } };
  const civic = { moveWeekForClose: (c) => c - 1, readPersonaDir: (dir) => 'persona:' + dir,
    loadMoveLedgerFolded: () => new Map([['MV-1', { moveId: 'MV-1', type: 'propose', agentDir: 'civic-office-council-d5', status: 'pending', cycle: 118, payload: { title: 'Park day', category: 'park', reach: 'district', hoods: ['East Oakland'], problem: 'a park' } }]]) };
  const systems = {}, asked = [];
  const callModel = async (model, system, user) => { systems[model] = system; const id = (user.match(/id "([^"]+)"/) || [])[1]; return { text: JSON.stringify({ ballots: [{ id, vote: 'YES', why: 'w' }] }) }; };
  const seatWake = { isSeatLive: (id) => id === 'COUNCIL-D5', identity: async (id, om, d) => { asked.push([id, om.offices.length, d]); return 'SEAT TURN ' + id; } };
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'seat-floor-'));
  try {
    await floor.run({ cycle: 119, sheets, civic, callModel, officeMap: { offices: seats }, root, log: () => {}, seatWake, seatDeps: 'deps' });
    assert.equal(systems.m5, 'SEAT TURN COUNCIL-D5');
    assert.deepEqual(asked, [['COUNCIL-D5', 9, 'deps']]);
    for (const i of [1, 2, 3, 4, 6, 7, 8, 9]) assert.equal(systems['m' + i], 'persona:civic-office-council-d' + i);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('identity: the same system turn her weekday wake opens with', async () => workspace(async (root) => {
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  assert.equal(await sw.identity('COUNCIL-D5', OFFICE_MAP, deps(root)), w.system);
}));

// ---- the record ----
function loopStub(script) {
  // plays the model: calls the executor for each scripted tool call, keeps results as the loop does, then replies
  return { openRouterToolLoop: async (o) => {
    const trace = [];
    for (const [tool, input] of script) { const result = String(await o.exec(tool, input)); trace.push({ tool, input, resultChars: result.length, result }); }
    assert.equal(o.maxToolCalls, sw.LOOP_CALLS);
    assert.equal(o.answerLateToolCalls, 'No more tool calls this wake.');
    assert.equal(o.keepResults, true);
    return { text: 'East Oakland first. The loop is my work this week.', finishReason: 'stop', trace, usageIn: 10, usageOut: 5, billedUsd: 0.001 };
  } };
}
const runDeps = (root, over) => Object.assign({ root, log: () => {}, gate: gate({ confrontations: [CONF] }), wakeDeps: deps(root),
  askTool: { type: 'function', function: { name: 'ask_worker', description: 'd', parameters: { type: 'object', properties: {} } } },
  ask: { run: async () => 'Rafael Montez, Police Chief, answered:\n' + 'a whole answer. '.repeat(40) },
  readExec: async () => 'rows',
  recordPosition: async () => { throw new Error('no page write in a no-write wake'); },
  queueJobStatement: () => { throw new Error('no queue in a no-write wake'); } }, over || {});

// agy fold B.1/B.2 (2026-12-10): her words on Mara's record and a proposal's body are checked for figures she was never
// handed — the gate files a proposal's purpose as problem, so that key is the one read. Fails on the statement-only check.
test('runSeatDatawake: a figure she was not handed, in her answer to Mara or a proposal\'s purpose, is logged in figuresNotHanded', async () => workspace(async (root) => {
  const dw = loopStub([['propose', { title: 'Loop lights', purpose: 'cuts waits 43% for 12,345 riders', category: 'transit', reach: 'district', budget: '$25M' }],
    ['answer', { text: 'We placed 777 apprentices.' }]]);
  const res = await civ.runSeatDatawake({ office: D5, dutyKind: 'regular', eventKeys: [] }, { cycle: 117, date: '2026-12-01', officeMap: OFFICE_MAP, noWrite: true, deps: runDeps(root, { dw }) });
  const loose = res.record.figuresNotHanded.join(' | ');
  assert.deepEqual(res.record.moves.map((m) => m.type).sort(), ['answer', 'propose']);
  assert.match(loose, /12,?345/);
  assert.match(loose, /777/);
}));

test('runSeatDatawake --no-write: the record shape (seat/1, accepted and rejected moves, asks kept whole, unreadable), nothing saved', async () => workspace(async (root) => {
  const dw = loopStub([['sheet_read', { tab: 'Crime_Metrics' }], ['ask_worker', { office: 'CHIEF-POLICE', question: 'How safe is the loop?' }],
    ['propose', { title: 'Loop lights', purpose: 'dark stops', category: 'transit', reach: 'district', budget: '$25M' }], ['work', { initiativeId: 'INIT-999' }]]);
  const res = await civ.runSeatDatawake({ office: D5, dutyKind: 'regular', eventKeys: [] }, { cycle: 117, date: '2026-12-01', officeMap: OFFICE_MAP, noWrite: true, deps: runDeps(root, { dw }) });
  const rec = res.record;
  assert.equal(rec.template, 'seat/1');
  assert.equal(rec.statement, 'East Oakland first. The loop is my work this week.');
  assert.deepEqual(rec.moves.map((m) => m.type), ['propose']);
  assert.deepEqual(rec.movesRejected, [{ type: 'work', reason: 'initiative-not-on-board(INIT-999)' }]);
  const ask = rec.toolTrace.find((t) => t.tool === 'ask_worker');
  assert.ok(ask.result.endsWith('a whole answer. ') && ask.result.length > 600, 'the worker\'s answer is kept whole');
  assert.ok(!('result' in rec.toolTrace.find((t) => t.tool === 'sheet_read')));
  assert.deepEqual(rec.unreadable, []);
  assert.equal(rec.finishReason, 'stop');
  assert.deepEqual(rec.figuresNotHanded, []);
  assert.equal(fs.readdirSync(path.join(root, 'output', 'cron-civic', 'datawake')).length, 0);
  assert.equal(fs.readdirSync(path.join(root, 'output', 'cron-civic', 'moves')).length, 0);
}));

test('runSeatDatawake: the record, the ledger (one id per move), her page whole and the job-statement queue', async () => workspace(async (root) => {
  const dw = loopStub([['propose', { title: 'Loop lights', purpose: 'dark stops', category: 'transit', reach: 'district', budget: '$25M' }],
    ['answer', { text: 'The loop reopens.' }], ['work', { initiativeId: 'INIT-003' }]]);
  const pages = [], queued = [];
  const res = await civ.runSeatDatawake({ office: D5, dutyKind: 'regular', eventKeys: [] }, { cycle: 117, date: '2026-12-01', officeMap: OFFICE_MAP, noWrite: false,
    deps: runDeps(root, { dw, recordPosition: async (pop, text, o) => { pages.push([pop, text, o.maxChars, o.kind]); return { recorded: true }; }, queueJobStatement: (...a) => queued.push(a) }) });
  assert.equal(res.ok, true);
  const rec = JSON.parse(fs.readFileSync(path.join(root, 'output', 'cron-civic', 'datawake', 'civic-office-council-d5_2026-12-01.json'), 'utf8'));
  assert.equal(rec.template, 'seat/1');
  assert.deepEqual(rec.positionWall, { recorded: true });
  const lines = fs.readFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c117.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const b = 'MV-117-civic-office-council-d5-2026-12-01';
  assert.deepEqual(lines.map((l) => l.moveId), [b, b + ':answer:' + CONF.id, b + ':2']);
  assert.deepEqual(pages, [['POP-00043', 'East Oakland first. The loop is my work this week.', 12000, 'datawake']]);
  assert.deepEqual(queued, [['POP-00043', 117, 'CIVIC', 'East Oakland first. The loop is my work this week.', 'seat civic-office-council-d5']]);
  // her next wake reads it back as her last statement
  assert.equal(ww.lastReport('civic-office-council-d5', '2026-12-02', { root }).statement, 'East Oakland first. The loop is my work this week.');
}));

// ---- the gate context: the same ids buildGameBlocks reads, from the same rows ----
test('seatGateContext: board ids, geography and confrontations off buildGameBlocks (what pack.game is), child areas folded', () => workspace((root) => {
  const slice = require('./buildCivicOfficeSlice');
  const beats = path.join(root, 'output', 'beats');
  fs.mkdirSync(beats, { recursive: true });
  fs.writeFileSync(path.join(beats, 'meta.json'), JSON.stringify({ cycle: 117 }));
  fs.writeFileSync(path.join(beats, 'Initiative_Tracker.jsonl'), [
    { InitiativeID: 'INIT-003', Name: 'Loop', Status: 'passed', AffectedNeighborhoods: 'East Oakland', PolicyDomain: 'transit', Stage: '' },
    { InitiativeID: 'INIT-004', Name: 'Elsewhere', Status: 'passed', AffectedNeighborhoods: 'Temescal' },
    { InitiativeID: 'INIT-005', Name: 'Child area', Status: 'proposed', AffectedNeighborhoods: 'Elmhurst' }].map((x) => JSON.stringify(x)).join('\n') + '\n');
  fs.mkdirSync(path.join(root, 'output', 'mara-directives'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'mara-directives', 'mara_directive_c116_AUTO.txt'), '# Directive\n\n' + CONF.sourceText + '\n');
  const audit = { cycle: 117, snapshots: { Neighborhood_Map: TABS.Neighborhood_Map.concat([{ Neighborhood: 'Temescal', ChildAreas: '' }]) } };
  const g = civ.seatGateContext({ office: D5, cycle: 117, root, audit, officeMap: OFFICE_MAP });
  const game = slice.buildGameBlocks({ root, cycle: 117, office: D5, officeMap: OFFICE_MAP, hoods: slice.turfHoods(D5), audit });
  assert.deepEqual([...g.boardIds].sort(), game.boardIds.slice().sort());
  assert.deepEqual([...g.boardIds].sort(), ['INIT-003', 'INIT-005']);
  assert.equal(g.geographyIssue, game.geographyIssue);
  assert.deepEqual(g.confrontations.map((c) => c.id), game.confrontations.open.map((c) => c.id));
  assert.deepEqual(g.confrontations.map((c) => c.id), [CONF.id]);
  assert.equal(g.answerEvidenceAvailable, game.confrontations.available === true);
  assert.equal(g.childToParent.elmhurst, 'East Oakland');
  // an audit for another Cycle: the geography issue, an empty board and child map, as runDatawake gives a seat
  const bad = civ.seatGateContext({ office: D5, cycle: 117, root, audit: { cycle: 116, snapshots: audit.snapshots }, officeMap: OFFICE_MAP });
  assert.match(bad.geographyIssue, /cycle mismatch/);
  assert.equal(bad.boardIds.size, 0);
  assert.deepEqual(bad.childToParent, {});
}));

// ---- lead review round 1: an unreadable record is said as unreadable, never as empty ----
test('readJsonlFile: missing is none yet only when the caller says so; every line torn is damaged; faults in plain words', () => workspace((root) => {
  const f = path.join(root, 'x.jsonl');
  assert.equal(sw.readJsonlFile(f, { missingIsNone: true }), null);
  assert.throws(() => sw.readJsonlFile(f), /^Error: the file is missing$/);
  fs.writeFileSync(f, '{torn\n{also torn\n');
  assert.throws(() => sw.readJsonlFile(f, { missingIsNone: true }), /^Error: the file is damaged$/);
  fs.writeFileSync(f, '{torn\n{"a":1}\n');
  assert.deepEqual(sw.readJsonlFile(f), [{ a: 1 }]);
  // the default prev reader: a damaged dump is said in her approval block, not taken as "not on file"
  fs.mkdirSync(path.join(root, 'output', 'beats', 'prev'), { recursive: true });
  fs.writeFileSync(path.join(root, 'output', 'beats', 'prev', 'Civic_Office_Ledger.jsonl'), '{torn\n');
  const dd = deps(root); delete dd.readPrev;
  return sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: dd }).then((w) => {
    assert.match(w.blocks[0].text, /^Approval, Cycle 116: unreadable \(last Cycle's Civic_Office_Ledger \(the file is damaged\)\)$/m);
    assert.ok(w.unreadable.some((u) => /^Your approval: last Cycle's Civic_Office_Ledger \(the file is damaged\)$/.test(u)));
    assert.ok(!/SyntaxError|Unexpected token|ENOENT|EACCES/.test(w.user));
  });
}));

test('her moves: no moves folder is none yet; a listed file that cannot be read, or a folder fault, is said in block 8 and in unreadable', async () => {
  await workspace(async (root) => {
    fs.rmSync(path.join(root, 'output', 'cron-civic', 'moves'), { recursive: true });
    const u0 = []; assert.deepEqual(sw.foldedMoves(root, u0), []); assert.deepEqual(u0, []);
    fs.writeFileSync(path.join(root, 'output', 'cron-civic', 'moves'), 'not a folder');
    const u1 = []; sw.foldedMoves(root, u1);
    assert.deepEqual(u1, ['the moves folder (the file could not be opened)']);
  });
  await workspace(async (root) => {
    const dir = path.join(root, 'output', 'cron-civic', 'moves');
    fs.writeFileSync(path.join(dir, 'moves_c115.jsonl'), '{torn\n');
    const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
    assert.match(w.blocks[8].text, /^Your moves:\nunavailable \(your move record could not be read: Cycle 115 \(the file is damaged\)\)\n/);
    assert.ok(w.unreadable.includes('What you have done and said on the record: your move record could not be read in full: Cycle 115 (the file is damaged)'));
    fs.writeFileSync(path.join(dir, 'moves_c116.jsonl'), JSON.stringify({ moveId: 'MV-1', cycle: 116, popid: 'POP-00043', type: 'work', payload: { initiativeId: 'INIT-003' }, status: 'pending' }) + '\n');
    const w2 = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
    assert.match(w2.blocks[8].text, /work: initiativeId: INIT-003 — pending\n\(your move record could not be read in full: Cycle 115 \(the file is damaged\)\)/);
  });
});

test('child areas that cannot be read: the residents block is unreadable and the district blocks say so — no child-area resident dropped as none', async () => workspace(async (root) => {
  const noChild = { getSheetAsObjects: async (tab) => (tab === 'Neighborhood_Map' ? [{ Cycle: '117', Neighborhood: 'East Oakland', Sentiment: '0.2' }] : (TABS[tab] || []).map((r) => Object.assign({}, r))) };
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root, { sheets: noChild }) });
  const res = w.blocks.find((b) => /residents put on the record/.test(b.title)).text;
  assert.equal(res, 'unreadable (the neighborhood map\'s child areas could not be read, so a resident of a child area cannot be placed in a neighborhood)');
  assert.match(w.blocks[1].text, /^\(the neighborhood map's child areas could not be read\)\n/);
  assert.match(w.blocks[5].text, /^\(the neighborhood map's child areas could not be read: a row naming only a child area of yours is not placed here\)\n/);
  for (const t of ['East Oakland, Cycle 117', 'What the city runs in your district']) assert.ok(w.unreadable.includes(t + ': the neighborhood map\'s child areas could not be read'), t);
  assert.ok(w.unreadable.some((u) => /^What East Oakland's residents put on the record: unreadable/.test(u)));
}));

test('a Ballots cell that will not parse is named in her ballots, not passed over', async () => workspace(async (root) => {
  const torn = { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? TABS.Initiative_Tracker.concat([{ InitiativeID: 'INIT-022', Name: 'Torn', Type: 'motion', Status: 'passed', AffectedNeighborhoods: 'Dimond', Ballots: '{"COUNCIL-D5":"YE' }]) : (TABS[tab] || []).map((r) => Object.assign({}, r))) };
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root, { sheets: torn }) });
  assert.match(w.blocks[8].text, /\n- INIT-022: ballots could not be read\n/);
  assert.ok(w.unreadable.includes('What you have done and said on the record: INIT-022: ballots could not be read'));
}));

// agy 2026-12-01 cut-1 #3: two questions open — both shown under their ids, the answer tool takes which one
test('two open questions: both shown, the answer names which', () => {
  const gate = { confrontations: [{ id: 'CONF-116-civic-office-council-d5', demand: 'first' }, { id: 'CONF-117-civic-office-council-d5', demand: 'second' }], boardIds: new Set(), moveLedger: new Map() };
  const sw = require('./seatWake');
  const tools = sw.toolsFor({ office: { officeId: 'COUNCIL-D5', agentDir: 'civic-office-council-d5', hoods: ['East Oakland'] }, records: {}, floorOn: false }, gate, { validate: () => ({ accepted: [{}], rejected: [] }), askTool: null });
  const ans = tools.find((t) => t.function.name === 'answer');
  assert.deepEqual(ans.function.parameters.properties.question.enum, ['CONF-116-civic-office-council-d5', 'CONF-117-civic-office-council-d5']);
});

// Builder 2026-12-01: "The same program shouldn't be filed twice and the cron should be able to see it filed it anyway".
test('a program already on the tracker or filed this week is refused, saying where it stands', () => {
  const civ = require('./cron-civic-run');
  const office = { officeId: 'COUNCIL-D5', agentDir: 'civic-office-council-d5', district: 'D5' };
  const base = { office, boardIds: new Set(), childToParent: {}, cycle: 118, confrontations: [], answeredConfrontationIds: new Set(),
    answerEvidenceAvailable: false, trackerRows: [{ InitiativeID: 'INIT-007', Name: 'Oakland Youth Apprenticeship Pipeline', Status: 'passed' }],
    moveLedger: new Map([['MV-118-civic-office-council-d1-2026-12-01', { type: 'propose', agentDir: 'civic-office-council-d1', status: 'pending', payload: { title: 'East Side Night Market' } }]]),
    loadPetitionData: () => ({}) };
  const p = (title) => ({ type: 'propose', title, purpose: 'x', category: 'economic', reach: 'district', budget: '$5M' });
  const onTracker = civ.validateDatawakeMoves([p('oakland  youth apprenticeship pipeline')], base);
  assert.match(onTracker.rejected[0].reason, /^already-filed\(on the tracker as INIT-007, Status passed\)$/);
  const thisWeek = civ.validateDatawakeMoves([p('East Side Night Market')], base);
  assert.match(thisWeek.rejected[0].reason, /^already-filed\(filed this week by civic-office-council-d1 \(pending\)\)$/);
  assert.equal(civ.alreadyFiledWhere('A New Program', base, []), null);
});

test('block 5: the wake holds a district row without the Sunday chain\'s two prose columns; record_read holds every column', async () => workspace(async (root) => {
  const rows = TABS.Initiative_Tracker.map((r) => (r.InitiativeID === 'INIT-003'
    ? Object.assign({}, r, { NextScheduledAction: 'Confirm the publishing office', MilestoneNotes: 'C117: gap analysis drafted', NextActionCycle: '118' }) : r));
  const sheets = { getSheetAsObjects: async (tab) => (tab === 'Initiative_Tracker' ? rows : TABS[tab] || []) };
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root, { sheets }) });
  const title = 'What the city runs in your district';
  const pack = w.blocks.find((b) => b.title === title).text;
  assert.ok(!/NextScheduledAction|publishing office|MilestoneNotes|gap analysis/.test(pack));
  assert.match(pack, /InitiativeID: INIT-003/);
  assert.match(pack, /NextActionCycle: 118/);
  assert.match(w.records[title], /NextScheduledAction: Confirm the publishing office/);
  assert.match(w.records[title], /MilestoneNotes: C117: gap analysis drafted/);
  assert.ok(!/publishing office|gap analysis/.test(w.user));
}));

// ---- cut 2: the door-knock (scripts/canvassDoors.js), off on its own switch ----
test('canvass: not offered with the switch off; offered with it — her hoods, her question, people; no tool says when', async () => workspace(async (root) => {
  assert.equal(sw.CANVASS_LIVE.size, 0, 'ships empty');
  assert.equal(sw.isCanvassOn('COUNCIL-D5'), false);
  const w = await sw.buildWake({ officeId: 'COUNCIL-D5', cycle: 117, officeMap: OFFICE_MAP, gate: gate(), deps: deps(root) });
  const off = sw.toolsFor(w, gate(), { validate: civ.validateDatawakeMoves });
  assert.ok(!off.some((t) => t.function.name === 'canvass'));
  const on = sw.toolsFor(w, gate(), { validate: civ.validateDatawakeMoves, canvass: true });
  assert.deepEqual(on.map((t) => t.function.name).slice(0, -1), off.map((t) => t.function.name), 'the rest of the toolset is unchanged');
  const cv = on[on.length - 1].function;
  assert.equal(cv.name, 'canvass');
  assert.deepEqual(cv.parameters.properties.neighborhood.enum, ['East Oakland']);
  assert.deepEqual(cv.parameters.required, ['neighborhood', 'ask']);
  assert.ok(!/\b(should|must|consider|try to)\b/i.test(cv.description));
}));

function doorsStub(calls, result) {
  return { knock: async (i) => { calls.push(i); if (result instanceof Error) throw result; return typeof result === 'function' ? result(i) : result; } };
}
const ANSWERED = { doors: [{ popid: 'POP-00900', name: 'Ada Reyes', answer: 'The bus never comes.' }, { name: 'Nobody Here', reached: false }] };

test('canvass executor: the gate checks the hood first, then the doors; filed with who answered; once a wake; she hears each answer', async () => {
  const calls = [];
  const ex = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub(calls, ANSWERED) });
  const heard = await ex.exec('canvass', { neighborhood: 'East Oakland', ask: 'What does your block need?' });
  assert.equal(heard, 'At the doors in East Oakland:\nAda Reyes (POP-00900): The bus never comes.\n\nNobody Here: could not be reached');
  assert.deepEqual(calls, [{ hood: 'East Oakland', ask: 'What does your block need?', people: [] }]);
  assert.deepEqual(ex.state.accepted, [{ type: 'canvass', payload: { hood: 'East Oakland', note: 'What does your block need?', answered: ['POP-00900'] } }]);
  assert.equal(ex.state.canvass.length, 1);
  assert.equal(await ex.exec('canvass', { neighborhood: 'East Oakland', ask: 'again?' }), sw.CANVASSED);
  assert.equal(calls.length, 1);
  assert.equal(ex.state.moves, 1, 'the second knock spends no move');
});

test('canvass executor: a hood outside her district is refused before any door; a missing question; a record that cannot be read; no doors offered', async () => {
  const calls = [];
  const ex = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub(calls, ANSWERED) });
  assert.match(await ex.exec('canvass', { neighborhood: 'Downtown', ask: 'q' }), /^not filed: hood-out-of-district/);
  assert.equal(await ex.exec('canvass', { neighborhood: 'East Oakland', ask: '  ' }), 'not filed: canvass-missing-ask');
  assert.equal(calls.length, 0);
  const ex2 = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub([], new Error('the hospital record could not be read (the file is missing)')) });
  assert.equal(await ex2.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), 'not filed: canvass-unavailable(the hospital record could not be read (the file is missing))');
  assert.equal(ex2.state.canvass.length, 0);
  const ex3 = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '' });
  assert.equal(await ex3.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), 'unknown tool canvass');
  assert.equal(ex3.state.moves, 0);
});

test('canvass executor: every door failing on the voice\'s side files nothing and leaves her knock; nobody at home is a knock', async () => {
  const faulted = { doors: [{ popid: 'POP-00900', name: 'Ada Reyes', reached: false, fault: 'voice: provider down' }] };
  const ex = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub([], faulted) });
  assert.equal(await ex.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), 'not filed: canvass-unavailable(no door could be reached: voice: provider down)');
  assert.equal(ex.state.canvass.length, 0);
  assert.equal(ex.state.accepted.length, 0);
  const empty = { doors: [], none: 'No adult resident of East Oakland could be reached at home this week.' };
  const ex2 = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub([], empty) });
  assert.equal(await ex2.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), empty.none);
  assert.equal(ex2.state.accepted.length, 0, 'nobody answered: nothing filed');
  assert.equal(await ex2.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), sw.CANVASSED);
  // agy 2026-12-03 re-review #1: a voiced resident who faulted beside a name nobody answers to is still not her knock
  const mixed = { doors: [{ popid: 'POP-00900', name: 'Ada Reyes', reached: false, fault: 'voice: provider down' }, { name: 'Nobody Here', reached: false }] };
  const ex3 = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub([], mixed) });
  assert.match(await ex3.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), /^not filed: canvass-unavailable/);
  assert.equal(ex3.state.canvass.length, 0);
  // every name unknown: she knocked and nobody she named answered — a knock
  const unknown = { doors: [{ name: 'Nobody One', reached: false }, { name: 'Nobody Two', reached: false }] };
  const ex4 = sw.seatExecutor({ office: D5, gate: gate(), validate: civ.validateDatawakeMoves, readExec: async () => '', doors: doorsStub([], unknown) });
  assert.match(await ex4.exec('canvass', { neighborhood: 'East Oakland', ask: 'q' }), /Nobody One: could not be reached/);
  assert.equal(ex4.state.canvass.length, 1);
});

test('runSeatDatawake with the knock on: --no-write hears the doors and records no resident; a saved wake records them after it lands', async () => workspace(async (root) => {
  const script = [['canvass', { neighborhood: 'East Oakland', ask: 'What does your block need?' }]];
  const committed = [];
  const commitDoors = async (k, o) => { committed.push([k, o.cycle]); return [{ popid: 'POP-00900', recorded: true }]; };
  const trial = await civ.runSeatDatawake({ office: D5, dutyKind: 'regular', eventKeys: [] }, { cycle: 117, date: '2026-12-01', officeMap: OFFICE_MAP, noWrite: true, canvassTrial: true,
    deps: runDeps(root, { dw: loopStub(script), doors: doorsStub([], ANSWERED), commitDoors }) });
  assert.deepEqual(trial.record.canvass, [{ hood: 'East Oakland', ask: 'What does your block need?', people: [], none: null,
    doors: [{ popid: 'POP-00900', name: 'Ada Reyes', answer: 'The bus never comes.' }, { name: 'Nobody Here', reached: false }] }]);
  assert.deepEqual(trial.record.moves.map((m) => m.type), ['canvass']);
  assert.equal(committed.length, 0, 'no resident write under --no-write');
  // off and not a trial: no canvass tool reaches the loop
  let offered = null;
  const dwOff = { openRouterToolLoop: async (o) => { offered = o.toolset.map((t) => t.function.name); return { text: 'x', finishReason: 'stop', trace: [], usageIn: 1, usageOut: 1, billedUsd: 0 }; } };
  await civ.runSeatDatawake({ office: D5, dutyKind: 'regular', eventKeys: [] }, { cycle: 117, date: '2026-12-01', officeMap: OFFICE_MAP, noWrite: true, deps: runDeps(root, { dw: dwOff }) });
  assert.ok(!offered.includes('canvass'));
  // saved: the residents are recorded after her record and page
  const order = [];
  const res = await civ.runSeatDatawake({ office: D5, dutyKind: 'regular', eventKeys: [] }, { cycle: 117, date: '2026-12-01', officeMap: OFFICE_MAP, noWrite: false, canvassTrial: true,
    deps: runDeps(root, { dw: loopStub(script), doors: doorsStub([], ANSWERED), recordPosition: async () => { order.push('page'); return { recorded: true }; }, queueJobStatement: () => order.push('queue'),
      commitDoors: async (k, o) => { order.push('residents'); return commitDoors(k, o); } }) });
  assert.equal(res.ok, true);
  assert.deepEqual(order, ['page', 'queue', 'residents']);
  assert.equal(committed.length, 1);
  const rec = JSON.parse(fs.readFileSync(path.join(root, 'output', 'cron-civic', 'datawake', 'civic-office-council-d5_2026-12-01.json'), 'utf8'));
  assert.deepEqual(rec.canvassRecorded, [{ popid: 'POP-00900', recorded: true }]);
  const line = fs.readFileSync(path.join(root, 'output', 'cron-civic', 'moves', 'moves_c117.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).find((l) => l.type === 'canvass');
  assert.deepEqual(line.payload, { hood: 'East Oakland', note: 'What does your block need?', answered: ['POP-00900'] });
}));
