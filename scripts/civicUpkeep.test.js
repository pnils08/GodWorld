#!/usr/bin/env node
'use strict';
/**
 * civic.51 M20 (2) — the city carries a standing thing whose own money runs short.
 * Builder 2026-12-01: "as its currently live it becomes added to a city expense , district expense".
 * Off (civicStandStartCycle 0 / absent): no EXPENSE line, a program whose money ends is stamped complete (as before).
 * On: own money first; the gap is drawn from the city balance, one EXPENSE line a district; a city that cannot pay
 * it all pays what it holds and the program gives that share; the balance never goes under 0.
 * Synthetic INIT-9xx rows, no network.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const read = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const near = (a, b) => Math.abs(a - b) < 0.011;

global.Logger = { log() {} };
global.parseJSON = (v, fb) => { try { const p = JSON.parse(v); return p === null ? fb : p; } catch (e) { return fb; } };
const cells = [], appends = [];
global.queueCellIntent_ = (ctx, tab, row, col, value, reason) => cells.push({ tab, row, col, value, reason });
global.queueAppendIntent_ = (ctx, tab, row) => appends.push({ tab, row });
global.recordRipple_ = () => {}; global.recordHookRipple_ = () => {};
global.requireTab_ = (ss, n) => ss.getSheetByName(n);
const E = new Function(['phase01-config/advanceSimulationCalendar.js', 'phase01-config/engine94SheetContract.js', 'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase05-citizens/civicInitiativeEngine.js']
  .map(read).join('\n') + '\nreturn { applyInitiativeImplementationEffects_, civicUpkeepNeed_, civicUpkeepDraw_, planInitiativeSpend_ };')();

// ── what a standing program runs on ──
const SD = { capitalShare: 0.6, operatingWeeks: 52 };
const oari = r => E.civicUpkeepNeed_({ run: true, total: 12500000, remaining: r, buildCycles: 0, spendDials: SD });
ok(near(oari(10336538.42).need, 240384.62) && oari(10336538.42).short === 0 && oari(10336538.42).lastOwn === false, 'need: a running program with money left needs its week (12.5M / 52 = 240,384.62) and nothing from the city');
ok(near(oari(100000).short, 140384.62) && oari(100000).own === 100000 && oari(100000).lastOwn === true, 'need: its last own money covers part — the gap is the city\'s, and this is its last own Cycle');
ok(near(oari(0).short, 240384.62) && oari(0).lastOwn === false && near(oari('').short, 240384.62), 'need: no money of its own → the whole week');
ok(oari(240384.62).short === 0 && oari(240384.62).lastOwn === true, 'need: own money exactly one week → no draw, and it is the last own Cycle');
const clinic = E.civicUpkeepNeed_({ run: true, total: 45000000, remaining: 0, buildCycles: 8, spendDials: SD });
ok(near(clinic.need, 346153.85), 'need: a built site runs on its operating share (45M x 0.4 / 52 = 346,153.85) — the sum planInitiativeSpend_ takes');
const plan = E.planInitiativeSpend_({ build: false, total: 45000000, remaining: clinic.need, buildCycles: 8, dials: SD });
ok(near(plan.debit, clinic.need) && plan.newRemaining === 0, 'need: … a row topped up to its need spends exactly that');
const fund = E.civicUpkeepNeed_({ fund: true, tranche: 400000, tend: 1, remaining: 150000 });
ok(fund.need === 400000 && fund.short === 250000 && fund.lastOwn === true, 'need: a fund runs on its tranche');
ok(E.civicUpkeepNeed_({ fund: true, tranche: 400000, tend: 0.5, remaining: 0 }).need === 200000, 'need: an untended fund\'s tranche is the weakened one');
ok(E.civicUpkeepNeed_({ total: 1000000, remaining: 0 }) === null && E.civicUpkeepNeed_({ run: true, total: 0, remaining: 0, spendDials: SD }) === null, 'need: neither running nor a fund, or no budget on the row → nothing');

// ── the draw ──
const mkTr = bal => { const t = { balance: bal, entries: [] }; t.post = (e, a, c, n) => t.entries.push([120, e, Math.round(a), c, Math.round(t.balance), n]); return t; };
const DIST = { 'West Oakland': 'D3', 'Fruitvale': 'D5', 'East Oakland': 'D7', 'Temescal': 'D1', 'Rockridge': 'D1' };
const dctx = { summary: { canonHoods: { district: DIST } } };
let t = mkTr(1000000);
let d = E.civicUpkeepDraw_(dctx, t, { id: 'INIT-950', name: 'Vans', hoodsStr: 'West Oakland, Fruitvale, East Oakland', want: 240384.62 });
ok(near(d.paid, 240384.62) && t.entries.length === 3 && near(t.balance, 1000000 - 240384.62), 'draw: three hoods in three districts → three lines, the whole sum, off the balance');
ok(t.entries.every(e => e[1] === 'EXPENSE' && e[2] < 0 && e[3] === 'INIT-950') && /^D3 West Oakland: the city carries Vans/.test(t.entries[0][5]) && /^D7 East Oakland:/.test(t.entries[2][5]), 'draw: each line is an EXPENSE, negative, counterparty the row, note opening with its district and hood');
ok(near(d.districts.D3 + d.districts.D5 + d.districts.D7, 240384.62) && near(d.districts.D3, 80128.21), 'draw: split evenly by hood, cents kept to the last line');
ok(t.entries[0][4] > t.entries[1][4] && t.entries[1][4] > t.entries[2][4] && t.entries[2][4] === Math.round(t.balance), 'draw: each line\'s BalanceAfter is the balance after that line');
t = mkTr(1000000); d = E.civicUpkeepDraw_(dctx, t, { id: 'INIT-951', name: 'Two', hoodsStr: 'Temescal; Rockridge, Fruitvale', want: 300000 });
ok(t.entries.length === 2 && d.districts.D1 === 200000 && d.districts.D5 === 100000 && /^D1 Temescal, Rockridge:/.test(t.entries[0][5]), 'draw: two hoods of one district share one line with twice the share');
t = mkTr(100000); d = E.civicUpkeepDraw_(dctx, t, { id: 'INIT-950', name: 'Vans', hoodsStr: 'West Oakland, Fruitvale, East Oakland', want: 240384.62 });
ok(d.paid === 100000 && t.balance === 0 && t.entries.length === 2, 'draw: a short city pays what it holds — in order — and stops at 0');
t = mkTr(0); d = E.civicUpkeepDraw_(dctx, t, { id: 'INIT-950', name: 'Vans', hoodsStr: 'West Oakland', want: 5 });
ok(d.paid === 0 && t.entries.length === 0 && t.balance === 0, 'draw: an empty city pays nothing and posts no line');
t = mkTr(500); d = E.civicUpkeepDraw_(dctx, t, { id: 'INIT-952', name: 'X', hoodsStr: 'Nowhere', want: 100 });
ok(d.paid === 100 && d.districts.CITY === 100 && /^CITY Nowhere:/.test(t.entries[0][5]), 'draw: a hood with no district on the map is posted as CITY');
ok(E.civicUpkeepDraw_(dctx, null, { id: 'x', name: 'x', hoodsStr: 'Temescal', want: 100 }).paid === 0, 'draw: no treasury → nothing paid');

// ── Phase 2, whole step ──
const HEAD = ['InitiativeID', 'Name', 'Status', 'PolicyDomain', 'AffectedNeighborhoods', 'ImplementationPhase', 'Budget', 'MayoralAction',
  'Stage', 'LastWorkCycle', 'LastStageChangeCycle', 'BudgetTotal', 'BudgetRemaining', 'LastDisburseCycle', 'MilestoneNotes', 'PriorPhase'];
const col = n => HEAD.indexOf(n) + 1;
const CONFIG = { civicTendGraceCycles: 6, civicTendDecayPerCycle: 0.15, civicTendFloor: 0.3, civicDisburseTranche: 400000, civicGrantCapMonths: 12,
  civicGrantHeadroomMonths: 1, civicGrantCooldownCycles: 26, civicCapitalShare: 0.6, civicOperatingWeeks: 52,
  civicBuildCycles_health: 8, civicBuildCycles_education: 8, civicBuildCycles_transit: 10, civicBuildCycles_sports: 12, civicBuildCycles_environment: 6 };
const ROW = o => [o.id, 'Program ' + o.id, 'passed', o.domain || 'safety', o.hoods || 'West Oakland, Fruitvale, East Oakland', o.phase || 'dispatch-live', '$', o.mayoral || 'signed',
  o.stage === undefined ? 'Standing' : o.stage, 119, 109, o.total || 12500000, o.remaining, o.last === undefined ? 119 : o.last, 'notes', ''];
const mockSheet = values => ({ getDataRange() { return { getValues: () => values.map(r => r.slice()) }; }, getLastColumn() { return values[0].length; }, getLastRow() { return values.length; },
  getRange(row, c) { return { getValue: () => (values[row - 1] || [])[c - 1] ?? '' }; } });
const TR_HEAD = ['Cycle', 'Entry', 'Amount', 'Counterparty', 'BalanceAfter', 'Note'];
function fire(rows, balance, cfg) {
  cells.length = 0; appends.length = 0;
  const ledger = rows.map(r => [100, 'PREFUNDED', 0, r.id, 0, 'funded before the treasury']).concat([[119, 'REVENUE', balance, 'PROPERTY-TAX', balance, 'tax day']]);
  const tabs = { Initiative_Tracker: mockSheet([HEAD.slice(), ...rows.map(ROW)]), City_Treasury: mockSheet([TR_HEAD.slice(), ...ledger]) };
  const ctx = { summary: { cycleId: 120, previousCycleState: {}, canonHoods: { district: DIST } }, config: Object.assign({}, CONFIG, cfg || {}), now: 't', ss: { getSheetByName: n => tabs[n] || null } };
  E.applyInitiativeImplementationEffects_(ctx);
  ctx._tr = appends.filter(a => a.tab === 'City_Treasury').map(a => a.row);
  ctx._cells = cells.slice();
  return ctx;
}
const sent = (ctx, hood) => ((ctx.summary.initiativeNeighborhoodEffects || {})[hood || 'West Oakland'] || {}).sentiment || 0;
const ON = { civicStandStartCycle: 120 };
const cellOf = (ctx, name) => ctx._cells.filter(c => c.col === col(name)).map(c => c.value);

const rich = fire([{ id: 'INIT-950', remaining: 10000000 }], 1000000, ON), richOff = fire([{ id: 'INIT-950', remaining: 10000000 }], 1000000);
ok(rich._tr.length === 0 && rich.summary.civicUpkeep.rows.length === 0 && rich.summary.civicUpkeep.cityPaid === 0, 'on, money of its own: the city pays nothing, no line');
ok(JSON.stringify(rich._cells) === JSON.stringify(richOff._cells) && JSON.stringify(rich.summary.initiativeNeighborhoodEffects) === JSON.stringify(richOff.summary.initiativeNeighborhoodEffects) && near(rich.summary.treasury.balance, richOff.summary.treasury.balance),
  'on, money of its own: every cell, hood effect and the balance equal the switch off');

const lastOff = fire([{ id: 'INIT-950', remaining: 100000 }], 1000000);
ok(lastOff._tr.length === 0 && cellOf(lastOff, 'ImplementationPhase').join() === 'complete' && cellOf(lastOff, 'BudgetRemaining').join() === '0' && lastOff.summary.civicUpkeep.rows.length === 0,
  'off: a program whose money ends is stamped complete and the city pays nothing (as before)');
const last = fire([{ id: 'INIT-950', remaining: 100000 }], 1000000, ON);
ok(last._tr.length === 3 && last._tr.every(r => r[1] === 'EXPENSE' && r[0] === 120 && r[3] === 'INIT-950') && Math.abs(last._tr.reduce((s, r) => s + r[2], 0) + 140385) <= 2,
  'on, last own money: three EXPENSE lines this Cycle for the gap ($140,385 of the $240,385 week)');
ok(cellOf(last, 'ImplementationPhase').length === 0 && cellOf(last, 'BudgetRemaining').join() === '0' && cellOf(last, 'LastDisburseCycle').join() === '120',
  'on, last own money: its own money goes to 0 with the receipt, and it is not stamped complete');
ok(cellOf(last, 'MilestoneNotes').length === 1 && /^notes\nC120: its own budget is spent — the city carries it from here, about \$240385 a Cycle$/.test(cellOf(last, 'MilestoneNotes')[0]), 'on, last own money: the row says so once, prior notes kept');
ok(near(last.summary.civicUpkeep.cityPaid, 140384.62) && last.summary.civicUpkeep.rows[0].share === 1 && Math.abs(last.summary.treasury.balance - (1000000 - 140384.62)) < 1 && sent(last) === sent(rich),
  'on, last own money: paid in full → it gives all of itself; the balance is down by the gap');
ok(last.summary.initiativeSpend.length === 1 && near(last.summary.initiativeSpend[0].debit, 240384.62) && last.summary.initiativeSpend[0].exhausted === false, 'on: the spend record shows the whole week spent, not an ending');

const carried = fire([{ id: 'INIT-950', remaining: 0 }], 1000000, ON);
ok(Math.abs(carried._tr.reduce((s, r) => s + r[2], 0) + 240385) <= 2 && cellOf(carried, 'MilestoneNotes').length === 0 && cellOf(carried, 'ImplementationPhase').length === 0 && sent(carried) === sent(rich),
  'on, no money of its own: the city pays the whole week, no second note, the program gives what it gave');
const carriedOff = fire([{ id: 'INIT-950', remaining: 0 }], 1000000);
ok(carriedOff._tr.length === 0 && carriedOff.summary.initiativeSpend.length === 0, 'off, no money of its own: nothing is paid (as before)');

const short = fire([{ id: 'INIT-950', remaining: 0 }], 100000, ON);
ok(short.summary.treasury.balance === 0 && short.summary.civicUpkeep.rows[0].share === 0.416 && near(short.summary.civicUpkeep.cityPaid, 100000), 'on, a short city: it pays the $100,000 it holds — share 0.416 — and the balance stops at 0');
ok(Math.abs(sent(short) - sent(rich) * 0.416) < 1e-9 && sent(short) > 0, 'on, a short city: the program gives that share of itself this Cycle');
const broke = fire([{ id: 'INIT-950', remaining: 0 }], 0, ON);
ok(broke._tr.length === 0 && broke.summary.civicUpkeep.rows[0].share === 0 && sent(broke) === 0 && broke.summary.treasury.balance === 0 && cellOf(broke, 'ImplementationPhase').length === 0,
  'on, an empty city: nothing paid, nothing given this Cycle, and the program is still not closed');

const refire = fire([{ id: 'INIT-950', remaining: 0, last: 120 }], 1000000, ON);
ok(refire._tr.length === 0 && refire.summary.civicUpkeep.rows.length === 0, 'on: a row already stamped for this Cycle draws nothing (a re-fire pays once)');
const before = fire([{ id: 'INIT-950', remaining: 0 }], 1000000, { civicStandStartCycle: 121 });
ok(before._tr.length === 0, 'on: nothing before the start Cycle');
const fundedRow = fire([{ id: 'INIT-953', remaining: 0, stage: 'Funded' }], 1000000, ON), unsigned = fire([{ id: 'INIT-954', remaining: 0, mayoral: 'pending' }], 1000000, ON);
ok(fundedRow._tr.length === 0 && unsigned._tr.length === 0, 'on: a row that has not stood up, or was never signed, is not carried');

// order: tracker order — the older standing thing is paid first
const two = fire([{ id: 'INIT-950', remaining: 0 }, { id: 'INIT-955', remaining: 0, hoods: 'Temescal' }], 300000, ON);
const paidOf = id => two.summary.civicUpkeep.rows.find(r => r.initiativeId === id);
ok(paidOf('INIT-950').share === 1 && near(paidOf('INIT-955').cityPaid, 300000 - 240384.62) && paidOf('INIT-955').share < 1 && two.summary.treasury.balance === 0, 'order: the older row is paid in full, the newer one gets what is left');

// a fund
const fundOn = fire([{ id: 'INIT-956', phase: 'disbursement-active', domain: 'economic', hoods: 'West Oakland', total: 28000000, remaining: 150000 }], 1000000, ON);
const fp = fundOn.summary.initiativeDisbursement.programs[0];
ok(fundOn._tr.length === 1 && fundOn._tr[0][2] === -250000 && /^D3 West Oakland:/.test(fundOn._tr[0][5]) && fp.remaining === 400000 && fp.tranche === 400000 && fp.standing === true,
  'fund, on: the city tops the tranche up ($250,000, D3) and the fund hands out a whole tranche');
const fundOff = fire([{ id: 'INIT-956', phase: 'disbursement-active', domain: 'economic', hoods: 'West Oakland', total: 28000000, remaining: 150000 }], 1000000);
ok(fundOff._tr.length === 0 && fundOff.summary.initiativeDisbursement.programs[0].remaining === 150000 && fundOff.summary.initiativeDisbursement.programs[0].standing === false, 'fund, off: its last $150,000 only (as before)');
const fundDry = fire([{ id: 'INIT-956', phase: 'disbursement-active', domain: 'economic', hoods: 'West Oakland', total: 28000000, remaining: 0 }], 1000000, ON);
ok(fundDry._tr[0][2] === -400000 && fundDry.summary.initiativeDisbursement.programs[0].remaining === 400000, 'fund, on, no money of its own: the city pays the tranche');

// the vans on a Cycle the city paid nothing
const box = { Logger: { log() {} } }; vm.createContext(box);
for (const f of ['phase01-config/engine94SheetContract.js', 'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase04-events/careJusticeService.js']) vm.runInContext(read(f), box);
const vanCtx = share => ({ summary: { cycleId: 120, civicUpkeep: share === null ? undefined : { rows: [{ initiativeId: 'INIT-002', share: share }, { initiativeId: 'INIT-005', share: 0 }] } }, config: ON,
  cache: { getData: () => ({ exists: true, values: [['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'Status', 'Stage', 'PriorPhase'], ['INIT-002', 'dispatch-live', 'West Oakland, Fruitvale', 'passed', 'Standing', '']] }) } });
const hoodsOf = ctx => Object.keys(vm.runInContext('careJusticeOariHoods_', box)(ctx, 'INIT-002')).sort().join(',');
ok(hoodsOf(vanCtx(null)) === 'Fruitvale,West Oakland' && hoodsOf(vanCtx(1)) === 'Fruitvale,West Oakland' && hoodsOf(vanCtx(0.4)) === 'Fruitvale,West Oakland', 'vans: out when the program is paid, in full or in part (another row\'s unpaid week is not theirs)');
ok(hoodsOf(vanCtx(0)) === '', 'vans: a Cycle the city could pay nothing toward the program, they do not go out');

console.log('civicUpkeep: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
