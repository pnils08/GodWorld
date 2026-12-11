#!/usr/bin/env node
'use strict';
/**
 * civic.51 M20 (3) — a passed motion leaves a place.
 * Builder 2026-12-01: "some initiatives will be short lived , some will become ever present"; "health center went
 * into the business ledger once completed"; "if they are trying to add a park it's not just a line of code , it's
 * going into the hood". Off (civicStandStartCycle 0): a motion closes when its run is over, as before.
 * On: a passed, paid motion whose kind has a stand row stands up — a ledger row, the row's own record — and from
 * the next Cycle gives its stated set and costs the city its upkeep. Synthetic INIT-9xx rows, no network.
 */
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const read = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

global.Logger = { log() {} };
global.parseJSON = (v, fb) => { try { const p = JSON.parse(v); return p === null ? fb : p; } catch (e) { return fb; } };
const cells = [], appends = [];
global.queueCellIntent_ = (ctx, tab, row, col, value, reason) => cells.push({ tab, row, col, value, reason });
global.queueAppendIntent_ = (ctx, tab, row, reason) => appends.push({ tab, row, reason });
global.recordRipple_ = () => {}; global.recordHookRipple_ = () => {};
global.requireTab_ = (ss, n) => ss.getSheetByName(n);
const E = new Function(['phase01-config/advanceSimulationCalendar.js', 'phase01-config/engine94SheetContract.js', 'phase02-world-state/applyInitiativeImplementationEffects.js',
  'phase05-citizens/applyBusinessDynamics.js', 'phase05-citizens/civicInitiativeEngine.js']
  .map(read).join('\n') + '\nreturn { applyInitiativeImplementationEffects_, civicMotionStep_, civicStandUp_, civicNextBizNum_, parseCivicMoldStand_, civicMoldStands_, CIVIC51_CONFIG_SEEDS, CIVIC51_STAND_SHAPE, BIZ_CLASS_MINT };')();

// ── the stand rows ──
const SEEDS = Object.fromEntries(E.CIVIC51_CONFIG_SEEDS.map(r => [r[0], r[1]]));
const stands = E.civicMoldStands_({ config: SEEDS });
ok(Object.keys(stands).sort().join() === 'building,clinic,housing,park,school,shopping', 'stand rows: six kinds leave something; an event has no row');
ok(E.CIVIC51_CONFIG_SEEDS.filter(r => /^civicMoldStand_/.test(r[0])).every(r => r[4] === E.CIVIC51_STAND_SHAPE && r[4].test(r[1])), 'stand rows: every seed is the shape the ensure step checks');
ok(stands.clinic.ledger === 'business' && stands.clinic.sector === 'Healthcare' && stands.clinic.upkeep === 192308 && stands.clinic.effects.health === 0.12, 'stand rows: the clinic — a Healthcare business, upkeep, relief');
ok(stands.park.ledger === 'program' && stands.park.placeKind === 'park' && stands.shopping.upkeep === 0 && Object.keys(stands.shopping.effects).length === 0 && stands.housing.ledger === 'none', 'stand rows: a park is a program place; shops cost the city nothing and state no channel; housing has no row of its own');
ok(!('schoolQuality' in stands.school.effects), 'stand rows: the seeded standing school states no school quality (the builder sets it; engine.396 routes it off the Funding-growing bus)');
ok(E.parseCivicMoldStand_('ledger=business;sector=Education;upkeep=153846;sentiment=0.02;schoolQuality=0.03').effects.schoolQuality === 0.03, 'stand rows: schoolQuality is a stand channel (engine.396 Task 2a)');
for (const bad of ['ledger=business;upkeep=5', 'ledger=program;upkeep=5', 'ledger=shop;upkeep=5', 'ledger=none', 'ledger=none;upkeep=5;schoolQuality=-0.1', 'ledger=none;upkeep=5;sentiment=-0.1']) {
  let threw = false; try { E.parseCivicMoldStand_(bad); } catch (e) { threw = true; } ok(threw, 'stand rows: "' + bad + '" is refused'); }
ok(Object.keys(E.civicMoldStands_({ config: { civicMold_event: SEEDS.civicMold_event } })).length === 0, 'stand rows: none on World_Config → nothing stands');

// ── Phase 5: the stand-up ──
const IX = { id: 0, name: 1, status: 2, voteCycle: 3, outcome: 4, notes: 5, lastUpdated: 6, ballots: 7, mold: 8, proposedCycle: 9,
  stage: 10, lastStageChange: 11, bizId: 12, openSlots: 13, hoods: 14, budgetTotal: 15, budgetRemaining: 16 };
const MROW = o => [o.id || 'INIT-960', o.name || 'Fruitvale Clinic', o.status || 'passed', o.vote || 100, 'PASSED', 'notes', '', '{}', o.mold || 'clinic', 99,
  o.stage || '', '', '', '', o.hoods || 'Fruitvale', o.total === undefined ? 25000000 : o.total, o.remaining === undefined ? 25000000 : o.remaining];
const sheetOf = values => ({ getLastRow: () => values.length, getDataRange: () => ({ getValues: () => values.map(r => r.slice()) }),
  getRange: (r, c, n, w) => ({ getValues: () => values.slice(r - 1, r - 1 + n).map(row => row.slice(c - 1, c - 1 + w)) }) });
const BIZ = [['BIZ_ID', 'Name'], ['BIZ-00001', 'a'], ['BIZ-00292', 'b'], ['BIZ-00097', 'c']];
const PRG = [['Program_ID', 'Name', 'Founder_POPID', 'Neighborhood', 'Type', 'Founded_Cycle', 'Status', 'Place_Kind'], ['PRG-001', 'Gala', 'POP-00001', 'Baylight District', 'gala', 101, 'active', 'none'], ['PRG-014', 'x', '', 'Temescal', 'field', 110, 'active', 'field']];
const mkCtx = (cfg, tabs) => { const writes = []; const t = Object.assign({ Business_Ledger: sheetOf(BIZ), Community_Programs: sheetOf(PRG) }, tabs || {});
  return { config: Object.assign({ civicMoldFailFactor: -0.6, civicMotionVotesNeeded: 5, civicMotionFloorCycles: 6, bizIdHighWater: 290 }, SEEDS, cfg || {}), now: 'NOW',
    ss: { getSheetByName: n => t[n] || null }, _writes: writes,
    cache: { getData: () => ({ exists: true, values: [['Key', 'Value'], ['cycleCount', 116], ['bizIdHighWater', 290]] }), queueWrite: (tab, r, c, v) => writes.push([tab, r, c, v]) } }; };
const ON = { civicStandStartCycle: 110 };
const step = (ctx, row, cycle) => { appends.length = 0; const out = E.civicMotionStep_(ctx, row, IX, cycle); return { out, row, appends: appends.slice() }; };

let r = step(mkCtx(), MROW({}), 116);
ok(r.row[IX.status] === 'resolved' && r.row[IX.stage] === '' && r.appends.length === 0, 'off: a passed clinic closes when its 16-Cycle run is over (as before)');
r = step(mkCtx(ON), MROW({}), 115);
ok(r.out.changed === false && r.row[IX.status] === 'passed' && r.row[IX.stage] === '', 'on: nothing before the run is over');
let ctx = mkCtx(ON); r = step(ctx, MROW({}), 116);
ok(r.out.changed === true && r.row[IX.status] === 'passed' && r.row[IX.stage] === 'Standing' && r.row[IX.bizId] === 'BIZ-00293' && r.row[IX.lastStageChange] === 116, 'on: the clinic stands up — Status passed, Stage Standing, the next free BIZ id on the row');
const m = E.BIZ_CLASS_MINT.health;
ok(r.appends.length === 1 && r.appends[0].tab === 'Business_Ledger' && JSON.stringify(r.appends[0].row) === JSON.stringify(['BIZ-00293', 'Fruitvale Clinic', 'Healthcare', 'Fruitvale', m.emp, m.sal, m.rev, m.growth, '']),
  'on: one Business_Ledger row by intent — the seat\'s name for it, its hood, the size every new clinic opens at (38 jobs)');
ok(ctx.config.bizIdHighWater === 293 && JSON.stringify(ctx._writes) === JSON.stringify([['World_Config', 3, 2, 293]]), 'on: the id mark is raised in memory (the family-business roll of the same fire starts above it) and queued to World_Config');
ok(/^notes\nCycle 116: its 16-Cycle build is over — Fruitvale Clinic stands in Fruitvale on the Business_Ledger as BIZ-00293 \(Healthcare, 38 jobs\); gives health 0\.12, sentiment 0\.02, communityEngagement 0\.008 each Cycle; the city pays about \$192308 a Cycle for it\.$/.test(r.row[IX.notes]),
  'on: the row says what stands, where, what it gives and what the city pays');
const second = step(ctx, MROW({ id: 'INIT-961', name: 'Laurel School Wing', mold: 'school', hoods: 'Laurel', total: 20000000, remaining: 20000000 }), 116);
ok(second.row[IX.bizId] === 'BIZ-00294' && second.appends[0].row[2] === 'Education' && second.appends[0].row[4] === E.BIZ_CLASS_MINT.education.emp && ctx.config.bizIdHighWater === 294, 'on: a second stand-up in the same fire takes the next id');
const again = step(ctx, r.row, 117), againOff = step(mkCtx(), r.row.slice(), 130);
ok(again.out.changed === false && again.appends.length === 0 && againOff.out.changed === false && againOff.row[IX.status] === 'passed' && againOff.row[IX.stage] === 'Standing', 'a row that has stood up is left alone on every later fire, switch on or off — never minted twice, never closed');
r = step(mkCtx(Object.assign({ bizIdHighWater: 400 }, ON)), MROW({}), 116);
ok(r.row[IX.bizId] === 'BIZ-00401', 'on: a mark above the ledger\'s highest id wins (an archived business\'s id is never reissued)');
r = step(mkCtx(ON), MROW({ name: 'Glenview Pocket Park', mold: 'park', hoods: 'Glenview', total: 10000000, remaining: 10000000, vote: 104 }), 116);
ok(r.row[IX.stage] === 'Standing' && r.row[IX.bizId] === 'PRG-015' && r.row[IX.openSlots] === 0 && r.appends[0].tab === 'Community_Programs' &&
  JSON.stringify(r.appends[0].row) === JSON.stringify(['PRG-015', 'Glenview Pocket Park', '', 'Glenview', 'park', 116, 'active', 'park']), 'on: a park stands as a Community_Programs place (next PRG id, kind park, no hire slots)');
r = step(mkCtx(ON), MROW({ name: 'West Oakland Homes', mold: 'housing', hoods: 'West Oakland', total: 40000000, remaining: 40000000 }), 116);
ok(r.row[IX.stage] === 'Standing' && r.row[IX.bizId] === '' && r.appends.length === 0 && /stands in West Oakland with no row of its own; no city upkeep\.$/.test(r.row[IX.notes]), 'on: housing stands with no row of its own (the homes are the households that fill them)');
r = step(mkCtx(ON), MROW({ name: 'Dimond Shops', mold: 'shopping', hoods: 'Dimond, Laurel', total: 15000000, remaining: 4000000, vote: 104 }), 116);
ok(r.appends[0].row[2] === 'Retail' && r.appends[0].row[3] === 'Dimond' && r.appends[0].row[4] === 4 && /no city upkeep/.test(r.row[IX.notes]), 'on: shops built short still stand — in the first hood named, a Retail row, no city upkeep');
r = step(mkCtx(ON), MROW({ name: 'Night Market', mold: 'event', vote: 113, total: 1000000, remaining: 1000000 }), 116);
ok(r.row[IX.status] === 'resolved' && r.appends.length === 0, 'on: an event is short-lived — it closes');
r = step(mkCtx(ON), MROW({ status: 'failed' }), 116);
ok(r.row[IX.status] === 'resolved' && r.appends.length === 0, 'on: a failed motion builds nothing — it closes');
r = step(mkCtx(ON), MROW({ remaining: 0 }), 116); const unpaid = step(mkCtx(ON), MROW({ total: '', remaining: '' }), 116);
ok(r.row[IX.status] === 'resolved' && unpaid.row[IX.status] === 'resolved' && r.appends.length === 0, 'on: a pass the city paid nothing toward builds nothing — it closes');
r = step(mkCtx({ civicStandStartCycle: 117 }), MROW({}), 116);
ok(r.row[IX.status] === 'resolved', 'on: before the start Cycle it closes as before');
r = step(mkCtx(ON, { Business_Ledger: null }), MROW({}), 116);
ok(/Business_Ledger could not be read/.test(r.out.error || '') && r.row[IX.status] === 'passed' && r.row[IX.stage] === '' && r.appends.length === 0, 'on: no ledger to read → said as an error, nothing minted, the row waits');
r = step(mkCtx(ON), MROW({ hoods: ' , ' }), 116);
ok(/cannot stand up/.test(r.out.error || '') && r.appends.length === 0, 'on: a row with no hood cannot stand up — said, not guessed');

// ── Phase 2: a standing place, every Cycle ──
const HEAD = ['InitiativeID', 'Name', 'Type', 'Status', 'PolicyDomain', 'AffectedNeighborhoods', 'ImplementationPhase', 'MayoralAction', 'Stage', 'VoteCycle', 'Mold',
  'BudgetTotal', 'BudgetRemaining', 'LastDisburseCycle', 'MilestoneNotes', 'PriorPhase', 'BizID'];
const PROW = o => [o.id || 'INIT-960', o.name || 'Fruitvale Clinic', 'motion', 'passed', '', o.hoods || 'Fruitvale', '', '', o.stage === undefined ? 'Standing' : o.stage, o.vote || 100, o.mold || 'clinic',
  o.total || 25000000, o.remaining === undefined ? 25000000 : o.remaining, o.last || '', 'notes', '', 'BIZ-00293'];
const mock = values => ({ getDataRange() { return { getValues: () => values.map(r => r.slice()) }; }, getLastColumn() { return values[0].length; }, getLastRow() { return values.length; },
  getRange(row, c) { return { getValue: () => (values[row - 1] || [])[c - 1] ?? '' }; } });
const P2CFG = { civicTendGraceCycles: 6, civicTendDecayPerCycle: 0.15, civicTendFloor: 0.3, civicDisburseTranche: 400000, civicGrantCapMonths: 12, civicGrantHeadroomMonths: 1,
  civicGrantCooldownCycles: 26, civicCapitalShare: 0.6, civicOperatingWeeks: 52, civicMoldFailFactor: -0.6, civicMotionVotesNeeded: 5, civicMotionFloorCycles: 6 };
function fire(rows, balance, cfg, cycle) {
  cells.length = 0; appends.length = 0;
  const ledger = rows.map(x => [100, 'APPROPRIATION', 0, x.id || 'INIT-960', 0, 'motion funded in full']).concat([[119, 'REVENUE', balance, 'PROPERTY-TAX', balance, 'tax day']]);
  const tabs = { Initiative_Tracker: mock([HEAD.slice(), ...rows.map(PROW)]), City_Treasury: mock([['Cycle', 'Entry', 'Amount', 'Counterparty', 'BalanceAfter', 'Note'], ...ledger]) };
  const c = { summary: { cycleId: cycle || 120, previousCycleState: {}, canonHoods: { district: { Fruitvale: 'D5', Dimond: 'D4' } } }, config: Object.assign({}, P2CFG, SEEDS, cfg || {}), now: 't', ss: { getSheetByName: n => tabs[n] || null } };
  E.applyInitiativeImplementationEffects_(c);
  c._tr = appends.filter(a => a.tab === 'City_Treasury').map(a => a.row); c._cells = cells.slice();
  return c;
}
const eff = (c, hood) => (c.summary.initiativeNeighborhoodEffects || {})[hood || 'Fruitvale'] || {};
const relief = c => JSON.stringify(c.summary.initiativeHealthRelief || {});
const off = fire([{}], 1000000);
ok(off._tr.length === 0 && !eff(off).sentiment && off.summary.civicStanding.length === 0 && relief(off) === '{}', 'Phase 2, off: a Standing motion past its run gives nothing and costs nothing');
const on = fire([{}], 1000000, ON);
ok(on._tr.length === 1 && on._tr[0][1] === 'EXPENSE' && on._tr[0][2] === -192308 && on._tr[0][3] === 'INIT-960' && /^D5 Fruitvale:/.test(on._tr[0][5]), 'Phase 2, on: the clinic\'s upkeep leaves the city balance — one EXPENSE line, its district');
ok(Math.abs(eff(on).sentiment - 0.02) < 1e-9 && Math.abs(eff(on).communityEngagement - 0.008) < 1e-9 && !eff(on).advanced && !eff(on).retail, 'Phase 2, on: its hood gets exactly the stand row\'s set — no news, no channel it does not state');
ok(/Fruitvale/.test(relief(on)) && /0\.12/.test(relief(on)), 'Phase 2, on: the clinic\'s illness relief reaches its hood through the relief map');
ok(Object.keys(on.summary.civicMotionLanded).length === 0 && on.summary.civicStanding.length === 1 && on.summary.civicStanding[0].strength === 1 && on.summary.civicUpkeep.cityPaid === 192308, 'Phase 2, on: recorded as standing and as upkeep — not as a landing (the proposer is not paid again every Cycle)');
ok(on._cells.some(c => c.col === HEAD.indexOf('LastDisburseCycle') + 1 && c.value === 120) && !on._cells.some(c => c.col === HEAD.indexOf('BudgetRemaining') + 1), 'Phase 2, on: the receipt is stamped; the row\'s money cells (what it was paid) are not touched');
const refire = fire([{ last: 120 }], 1000000, ON);
ok(refire._tr.length === 0 && Math.abs(eff(refire).sentiment - 0.02) < 1e-9, 'Phase 2, on: a re-fire draws no second upkeep and gives the same');
const half = fire([{ remaining: 12500000 }], 1000000, ON);
ok(Math.abs(eff(half).sentiment - 0.01) < 1e-9 && half._tr[0][2] === -192308, 'Phase 2, on: a place built at half gives half; its upkeep is whole');
const short = fire([{}], 96154, ON);
ok(short.summary.treasury.balance === 0 && short.summary.civicUpkeep.rows[0].share === 0.5 && Math.abs(eff(short).sentiment - 0.01) < 1e-9, 'Phase 2, on: a city that can pay half the upkeep gets half the place that Cycle; the balance stops at 0');
const shop = fire([{ name: 'Dimond Shops', mold: 'shopping', hoods: 'Dimond' }], 1000000, ON);
ok(shop._tr.length === 0 && shop.summary.civicStanding.length === 1 && !eff(shop, 'Dimond').retail && shop.summary.civicUpkeep.rows.length === 0, 'Phase 2, on: standing shops cost the city nothing and add no channel — the business row is what they give');
const building = fire([{ stage: '', vote: 110 }], 1000000, ON, 120);
ok(building.summary.civicStanding.length === 0 && Object.keys(building.summary.civicMotionLanded).length === 1 && building._tr.length === 0, 'Phase 2, on: a motion still inside its run lands as a motion — the two never overlap');
const closed = fire([{ stage: '' }], 1000000, ON);
ok(closed.summary.civicStanding.length === 0 && closed._tr.length === 0, 'Phase 2, on: a motion past its run that did not stand up gives nothing');

console.log('civicStandUp: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
