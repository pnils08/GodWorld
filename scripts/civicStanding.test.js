#!/usr/bin/env node
'use strict';
/**
 * civic.51 M20 (1) — a standing thing reads its Stage, not a failing phase word.
 * Builder 2026-12-01: "some initiatives will be short lived , some will become ever present"; "The Oari vans are
 * in chaos cars , appear on world-view , it's an active element of how the sim operates".
 * Off (civicStandStartCycle 0 / absent): every reader as before. On: a passed Standing / Delivering row whose
 * phase cell reads stalled / blocked / suspended / defunded is read at the phase it left.
 * Synthetic INIT-9xx rows, no network.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const read = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

global.Logger = { log() {} };
global.parseJSON = (v, fb) => { try { const p = JSON.parse(v); return p === null ? fb : p; } catch (e) { return fb; } };
const cells = [];
global.queueCellIntent_ = (ctx, tab, row, col, value, reason) => cells.push({ tab, row, col, value, reason });
global.queueAppendIntent_ = () => {};
global.recordRipple_ = () => {};
global.recordHookRipple_ = () => {};
global.requireTab_ = (ss, n) => ss.getSheetByName(n);
const E = new Function(['phase01-config/advanceSimulationCalendar.js', 'phase01-config/engine94SheetContract.js',
  'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase05-citizens/civicInitiativeEngine.js', 'phase05-citizens/updateCivicApprovalRatings.js']
  .map(read).join('\n') + '\nreturn { applyInitiativeImplementationEffects_, applyCivicStallEntry_, classifyInitiativeMotion_, approvalDeltaForInitiative_,' +
  ' civicStandStart_, civicStandingRow_, civicStandPhase_, civicFailingPhaseWord_, CIVIC51_NUMBER_SEEDS, initiativePhaseIntensity_ };')();

// ── the helpers ──
ok(E.civicStandStart_({ config: {} }) === 0 && E.civicStandStart_({ config: { civicStandStartCycle: '' } }) === 0 && E.civicStandStart_({}) === 0, 'switch: absent / blank is off');
ok(E.civicStandStart_({ config: { civicStandStartCycle: 0 } }) === 0 && E.civicStandStart_({ config: { civicStandStartCycle: '120' } }) === 120, 'switch: 0 is off, a Cycle is read');
for (const bad of ['soon', -1, 119.5]) { let threw = false; try { E.civicStandStart_({ config: { civicStandStartCycle: bad } }); } catch (e) { threw = /civicStandStartCycle/.test(e.message); } ok(threw, 'switch: ' + JSON.stringify(bad) + ' is named, not read as off'); }
const seed = E.CIVIC51_NUMBER_SEEDS.find(r => r[0] === 'civicStandStartCycle');
ok(seed && seed[1] === 0, 'switch: seeded 0 on World_Config — deploying changes nothing');
ok(E.civicStandingRow_('Standing', 'passed', 120, 120) && E.civicStandingRow_(' Delivering ', 'Override-Passed', 125, 120), 'standing: passed + Standing / Delivering, from the start Cycle');
ok(!E.civicStandingRow_('Standing', 'passed', 120, 0) && !E.civicStandingRow_('Standing', 'passed', 119, 120), 'standing: off at 0, and before the start Cycle');
ok(!E.civicStandingRow_('Funded', 'passed', 120, 120) && !E.civicStandingRow_('Proposed', 'proposed', 120, 120) && !E.civicStandingRow_('', 'passed', 120, 120), 'standing: Funded, Proposed and unstaged rows are not');
ok(!E.civicStandingRow_('Standing', 'failed', 120, 120) && !E.civicStandingRow_('Standing', 'resolved', 120, 120) && !E.civicStandingRow_('Standing', 'proposed', 120, 120), 'standing: a failed, resolved or unvoted row is not');
ok(E.civicStandPhase_('stalled', 'dispatch-live') === 'dispatch-live' && E.civicStandPhase_('Defunded', 'operational') === 'operational', 'phase: a failing word is read as the phase it left');
ok(E.civicStandPhase_('stalled', '') === 'operational' && E.civicStandPhase_('blocked', 'suspended') === 'operational', 'phase: no working phase on record → operational');
ok(E.civicStandPhase_('dispatch-live', 'operational') === 'dispatch-live' && E.civicStandPhase_('complete', '') === 'complete' && E.civicStandPhase_('', 'operational') === '', 'phase: a working, complete or blank word is left alone');
ok(['stalled', 'blocked', 'suspended', 'defunded'].every(w => E.civicFailingPhaseWord_(w) && E.initiativePhaseIntensity_(w) < 0) &&
  ['operational', 'dispatch-live', 'disbursement-active', 'complete', 'construction-active', 'announced'].every(w => !E.civicFailingPhaseWord_(w) && E.initiativePhaseIntensity_(w) >= 0),
  'phase: the four failing words are exactly the phases with a negative intensity');

// ── Phase 2: the hood effect and the weekly spend ──
const HEAD = ['InitiativeID', 'Name', 'Status', 'PolicyDomain', 'AffectedNeighborhoods', 'ImplementationPhase', 'Budget', 'MayoralAction',
  'Stage', 'LastWorkCycle', 'LastStageChangeCycle', 'BudgetTotal', 'BudgetRemaining', 'LastDisburseCycle', 'MilestoneNotes', 'PriorPhase'];
const CONFIG = { civicTendGraceCycles: 6, civicTendDecayPerCycle: 0.15, civicTendFloor: 0.3, civicDisburseTranche: 400000, civicGrantCapMonths: 12,
  civicGrantHeadroomMonths: 1, civicGrantCooldownCycles: 26, civicCapitalShare: 0.6, civicOperatingWeeks: 52,
  civicBuildCycles_health: 8, civicBuildCycles_education: 8, civicBuildCycles_transit: 10, civicBuildCycles_sports: 12, civicBuildCycles_environment: 6 };
const ROW = o => [o.id, 'Program ' + o.id, o.status || 'passed', o.domain || 'safety', 'Temescal', o.phase, '$', 'signed', o.stage === undefined ? 'Standing' : o.stage,
  119, 109, 5200000, 2600000, '', 'notes', o.prior === undefined ? 'operational' : o.prior];
const mockSheet = values => ({ getDataRange() { return { getValues: () => values.map(r => r.slice()) }; }, getLastColumn() { return values[0].length; },
  getRange(row, col) { return { getValue: () => (values[row - 1] || [])[col - 1] ?? '' }; } });
function fire(rows, cfg) {
  cells.length = 0;
  const tabs = { Initiative_Tracker: mockSheet([HEAD.slice(), ...rows.map(ROW)]) };
  const ctx = { summary: { cycleId: 120, previousCycleState: {} }, config: Object.assign({}, CONFIG, cfg || {}), now: 't', ss: { getSheetByName: n => tabs[n] || null } };
  E.applyInitiativeImplementationEffects_(ctx);
  return ctx;
}
const sent = ctx => (ctx.summary.initiativeNeighborhoodEffects && ctx.summary.initiativeNeighborhoodEffects.Temescal || {}).sentiment;
const spent = () => cells.some(c => /operating spend/.test(String(c.reason)));
const healthy = fire([{ id: 'INIT-950', phase: 'operational' }]);
const offRun = fire([{ id: 'INIT-950', phase: 'stalled' }]); const offSpent = spent();
const onRun = fire([{ id: 'INIT-950', phase: 'stalled' }], { civicStandStartCycle: 120 }); const onSpent = spent();
ok(sent(offRun) < 0 && !offSpent, 'effects, off: a stalled standing program drags its hood and spends nothing (as before)');
ok(sent(onRun) > 0 && sent(onRun) === sent(healthy) && onSpent, 'effects, on: the same row gives what it gave at its last working phase, and its weekly spend runs');
ok(onRun.summary.civicStandRead.length === 1 && onRun.summary.civicStandRead[0].wrote === 'stalled' && onRun.summary.civicStandRead[0].readAs === 'operational' && offRun.summary.civicStandRead.length === 0,
  'effects, on: the read past is on the record (S.civicStandRead), off records none');
ok(!cells.some(c => c.col === HEAD.indexOf('ImplementationPhase') + 1), 'effects, on: the phase cell is not written — the reader changed, not the sheet');
const notYet = fire([{ id: 'INIT-950', phase: 'stalled' }], { civicStandStartCycle: 121 });
ok(sent(notYet) < 0, 'effects: before the start Cycle the row reads as before');
const funded = fire([{ id: 'INIT-951', phase: 'stalled', stage: 'Funded' }], { civicStandStartCycle: 120 });
const unstaged = fire([{ id: 'INIT-952', phase: 'stalled', stage: '' }], { civicStandStartCycle: 120 });
const unvoted = fire([{ id: 'INIT-953', phase: 'stalled', status: 'proposed' }], { civicStandStartCycle: 120 });
ok(sent(funded) < 0 && sent(unstaged) < 0 && sent(unvoted) < 0, 'effects, on: a Funded, unstaged or unvoted row that stalls still drags — only a standing thing is read past');
const twoOn = fire([{ id: 'INIT-950', phase: 'operational' }, { id: 'INIT-954', phase: 'dispatch-live' }], { civicStandStartCycle: 120 });
const twoOff = fire([{ id: 'INIT-950', phase: 'operational' }, { id: 'INIT-954', phase: 'dispatch-live' }]);
ok(JSON.stringify(twoOn.summary.initiativeNeighborhoodEffects) === JSON.stringify(twoOff.summary.initiativeNeighborhoodEffects) && twoOn.summary.civicStandRead.length === 0,
  'effects, on: rows at a working phase are untouched — on equals off');

// ── Phase 5: the stall clock ──
const IX = { id: 0, name: 1, status: 2, policyDomain: 3, phase: 5, mayoralAction: 7, stage: 8, lastWork: 9, lastStageChange: 10, priorPhase: 15, hold: 16, lastUpdated: -1 };
const stallRow = () => { const r = ROW({ id: 'INIT-955', phase: 'operational', prior: '' }); r[9] = 100; r[10] = 100; r[16] = ''; return r; };
const stallCfg = { civicStageStallCycles: 5, civicStageUntendedStallCycles: 12 };
const r1 = stallRow(); const stamped = E.applyCivicStallEntry_({ config: Object.assign({}, stallCfg), now: 't' }, r1, IX, 120);
ok(stamped === true && r1[5] === 'stalled' && r1[15] === 'operational', 'stall clock, off: a standing row untended past the clock is stamped stalled (as before)');
const r2 = stallRow(); const held = E.applyCivicStallEntry_({ config: Object.assign({ civicStandStartCycle: 120 }, stallCfg), now: 't' }, r2, IX, 120);
ok(held === false && r2[5] === 'operational' && r2[8] === 'Standing', 'stall clock, on: the same row is not stamped and keeps its Stage');
const r3 = stallRow(); r3[8] = 'Funded'; const fundedStall = E.applyCivicStallEntry_({ config: Object.assign({ civicStandStartCycle: 120 }, stallCfg), now: 't' }, r3, IX, 120);
ok(fundedStall === true && r3[5] === 'stalled', 'stall clock, on: a Funded row still runs its clock');

// ── Phase 5: approval ──
const cls = (phase, on) => E.classifyInitiativeMotion_(E.civicStandingRow_('Standing', 'passed', 120, on ? 120 : 0) ? E.civicStandPhase_(phase, 'operational') : phase, null, 120, 'operational', true);
ok(cls('stalled', false) === 'failed' && cls('stalled', true) === 'sitting' && cls('operational', true) === cls('operational', false), 'approval: a stalled standing row is "failed" off and "sitting" on; a working one is unchanged');
ok(/civicStandingRow_\(tStage !== -1 \? tr\[tStage\] : '', tStatus !== -1 \? tr\[tStatus\] : '', cycle, apprStandStart\)/.test(read('phase05-citizens/updateCivicApprovalRatings.js')), 'approval: the step classes a standing row through the stand phase');

// ── Phase 4: the vans ──
const box = { Logger: { log() {} } }; vm.createContext(box);
for (const f of ['phase01-config/engine94SheetContract.js', 'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase04-events/careJusticeService.js']) vm.runInContext(read(f), box);
const vanCtx = (phase, cfg, stage) => ({ summary: { cycleId: 120 }, config: cfg || {}, cache: { getData: () => ({ exists: true, values: [
  ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'Status', 'Stage', 'PriorPhase'],
  ['INIT-002', phase, 'West Oakland, Fruitvale, East Oakland', 'passed', stage || 'Standing', 'dispatch-live']] }) } });
const hoodsOf = ctx => Object.keys(vm.runInContext('careJusticeOariHoods_', box)(ctx, 'INIT-002')).sort().join(',');
ok(hoodsOf(vanCtx('dispatch-live')) === 'East Oakland,Fruitvale,West Oakland', 'vans: a working program deploys in its three hoods');
ok(hoodsOf(vanCtx('stalled')) === '', 'vans, off: a stall takes them out of the city (as before)');
ok(hoodsOf(vanCtx('stalled', { civicStandStartCycle: 120 })) === 'East Oakland,Fruitvale,West Oakland', 'vans, on: a standing program stamped stalled still deploys');
ok(hoodsOf(vanCtx('stalled', { civicStandStartCycle: 121 })) === '' && hoodsOf(vanCtx('stalled', { civicStandStartCycle: 120 }, 'Funded')) === '', 'vans, on: not before the start Cycle, and not for a row that never stood up');

console.log('civicStanding: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
