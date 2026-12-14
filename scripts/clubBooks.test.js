#!/usr/bin/env node
'use strict';
// engine.295 — AN OWNER'S LOSS AND THE CLUB BOOKS (docs/plans/2026-12-11-an-owners-loss-and-the-club-books.md).
// Task 1 clubPayroll_ (a club pays the people it pays), Task 1b clubRunningCosts_ (the per-club World_Config
// dial), Task 2 applyOwnerDraw_ on true club books, Task 3 the signed heritage term, Task 3b a club's own game week.
// Fixture scripts/fixtures/clubBooks.c119.json: the C119 books (the C118-end Business_Ledger C119 read) and the C119
// ledger snapshot rows the owner pass and the two clubs touch; roster rows plan-derived (its _rosterNote).
// "main" = a601fb139 (the tip this build was cut from), read with git show.
// Run: node scripts/clubBooks.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const R = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const MAIN = 'a601fb139';
// A git object missing here (a shallow clone, a squashed branch) skips the comparisons it feeds, visibly; every other check runs.
function gitShow(hash, rel) {
  try { return cp.execSync('git show ' + hash + ':' + rel, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
const skip = (hash, what) => console.log('  SKIP (git object ' + hash + ' not available): ' + what);
const MAIN_WEALTH_SRC = gitShow(MAIN, 'phase05-citizens/generationalWealthEngine.js');
const F = JSON.parse(R('scripts/fixtures/clubBooks.c119.json'));
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail !== undefined ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); }
}

// One Apps Script scope: the catalog, the career files (sectorCategory_, isSportsLayerRow_), the wealth engine,
// the intake (MINT_GAME_TEAMS_, parseRosterSalary_, SPORTS_BASE_SALARY), the civic role engine (eclPoolLines_).
function load(wealthSrc) {
  const sb = { Logger: { log() {} }, console, ECONOMIC_PARAMETERS: JSON.parse(R('data/economic_parameters.json')) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/runCareerEngine.js']) vm.runInContext(R(f), sb, { filename: f });
  vm.runInContext(wealthSrc || R('phase05-citizens/generationalWealthEngine.js'), sb, { filename: 'generationalWealthEngine.js' });
  for (const f of ['phase05-citizens/processAdvancementIntake.js', 'phase05-citizens/runCivicRoleEngine.js']) vm.runInContext(R(f), sb, { filename: f });
  return sb;
}
const W = load();
const ledgerOf = () => ({ headers: F.ledgerHeaders.slice(), rows: F.ledger.map(r => r.slice()) });
const bizRow = id => F.business.find(r => r[0] === id);
const BH = F.businessHeaders, bc = n => BH.indexOf(n);
const LH = F.ledgerHeaders, lc = n => LH.indexOf(n);

console.log('Task 1 — the club books, pure');
{
  const oaks = bizRow('BIZ-00074'), as = bizRow('BIZ-00005');
  check('the club map holds exactly the MINT_GAME_TEAMS_ ids', JSON.stringify(Object.keys(W.CLUB_BOOKS_).sort()) === JSON.stringify([...new Set(W.MINT_GAME_TEAMS_.map(t => t[1]))].sort()), Object.keys(W.CLUB_BOOKS_));
  check('the club map: roster tab and feed key per club', W.CLUB_BOOKS_['BIZ-00074'].roster === 'Oaks_Roster' && W.CLUB_BOOKS_['BIZ-00074'].feed === 'Oaks' &&
    W.CLUB_BOOKS_['BIZ-00005'].roster === 'As_Roster' && W.CLUB_BOOKS_['BIZ-00005'].feed === "A's");
  check('fixture books are the C119 read (Oaks 250 staff, Avg 15,642,857, revenue 62,949,536)', oaks[bc('Employee_Count')] === 250 && oaks[bc('Avg_Salary')] === 15642857 && oaks[bc('Annual_Revenue')] === 62949536);
  const oaksPay = W.clubPayroll_('BIZ-00074', oaks[bc('Employee_Count')], oaks[bc('Sector')], ledgerOf(), F.oaksRoster);
  // 10 ledger people 142,900,000 + 4 roster-only 16,700,000 (Sarr 7.5M, Jerome 9.0M, two blank at 100,000) + 236 × 62,000
  check('Oaks payroll on the C119 fixture = 174,232,000 (142,900,000 + 16,700,000 + 236 × 62,000)', oaksPay === 174232000, oaksPay);
  const asPay = W.clubPayroll_('BIZ-00005', as[bc('Employee_Count')], as[bc('Sector')], ledgerOf(), F.asRoster);
  // the C119 snapshot: 55 Active rows at BIZ-00005 (Income 355,286,875; 3 Retired out) + 2 roster-only (Valdez 28,500,000, Cabral 100,000) + (520 − 57) × 62,000
  check('A\'s payroll on the C119 snapshot = 412,592,875 (355,286,875 + 28,600,000 + 463 × 62,000)', asPay === 412592875, asPay);
  // the plan's 367,983,145 is the live 12-11 people (45 counted): the snapshot's 10 since-moved players (45,229,730) less their 10 seats at 62,000
  check('the A\'s gap to the plan\'s live figure is the snapshot\'s 10 since-moved players: 412,592,875 − 367,983,145 = 45,229,730 − 10 × 62,000', asPay - 367983145 === 45229730 - 10 * 62000);
  // the live people (G19): mark ten Active A's rows traded summing 45,229,730 is not possible offline; the same rule on a ledger whose
  // counted A's Income is 310,057,145 over 45 rows reproduces the plan's figure
  {
    const L = ledgerOf(); let n = 0; const keep = [];
    for (const r of L.rows) if (r[lc('EmployerBizId')] === 'BIZ-00005' && String(r[lc('Status')]).toLowerCase() === 'active') { if (n < 45) { keep.push(r); n++; } else r[lc('Status')] = 'traded'; }
    const sum = keep.reduce((a, r) => a + Number(r[lc('Income')]), 0);
    keep[0][lc('Income')] = Number(keep[0][lc('Income')]) + (310057145 - sum);  // the 45 rows carry the live total
    const live = W.clubPayroll_('BIZ-00005', 520, as[bc('Sector')], L, F.asRoster);
    check('A\'s on the plan\'s live people (45 counted · 310,057,145, the rest traded) = 367,983,145', live === 367983145, live);
  }
  check('a non-club id → null (Gridiron Analytics, the sector regex never decides a club)', W.clubPayroll_('BIZ-GRIDIRON', 10, 'Sports Analytics', ledgerOf(), F.oaksRoster) === null &&
    W.clubPayroll_('BIZ-00001', 86, 'AI Research', ledgerOf(), null) === null && W.clubPayroll_('BIZ-X', 3, 'Sports Franchise', ledgerOf(), null) === null);
  const grid = F.business.find(r => /Gridiron/.test(r[bc('Name')]));
  check('Gridiron Analytics is in the fixture and not a club', !!grid && W.clubBooks_(grid[0]) === null, grid);
  if (MAIN_WEALTH_SRC) check('Gridiron Analytics\' profit is businessProfit_ as on main', W.businessProfit_(grid[bc('Annual_Revenue')], grid[bc('Employee_Count')], grid[bc('Avg_Salary')]) ===
    load(MAIN_WEALTH_SRC).businessProfit_(grid[bc('Annual_Revenue')], grid[bc('Employee_Count')], grid[bc('Avg_Salary')]), grid);
  else skip(MAIN, 'Gridiron Analytics\' profit against main');

  // the join, on a small synthetic club ledger
  const H = ['POPID', 'First', 'Last', 'Status', 'Income', 'EmployerBizId'];
  const L = { headers: H, rows: [
    ['POP-1', 'Wilson', 'Shepard', 'Active', 20000000, 'BIZ-00074'],   // roster 8,000,000 — the ledger's Income counts
    ['POP-2', 'Gone', 'Traded', 'traded', 5000000, 'BIZ-00074'],
    ['POP-3', 'Old', 'Retired', 'Retired', 4000000, 'BIZ-00074'],
    ['POP-4', 'Late', 'Deceased', 'Deceased', 3000000, 'BIZ-00074'],
    ['POP-5', 'Off', 'Inactive', 'Inactive', 2000000, 'BIZ-00074'],
    ['POP-6', 'Hurt', 'Player', 'injured', 1000000, 'BIZ-00074'],
    ['POP-7', 'Other', 'Club', 'Active', 9000000, 'BIZ-00005']] };
  const RO = [['POPID', 'First', 'Last', 'Salary'],
    ['POP-1', 'Wilson', 'Shepard', 8000000],
    ['POP-3', 'Old', 'Retired', 4000000],            // a retired ledger row on the roster: the ledger decides, not counted
    ['POP-7', 'Other', 'Club', 9000000],             // on the ledger at the other club: not this club's pay
    ['POP-99', 'Dame', 'Sarr', 7500000],             // a POPID with no ledger row: counted from the roster
    ['', 'Ty', 'Jerome', '$9,000,000.00'],
    ['', 'Blank', 'Salary', ''],                     // the mint's base, 100,000
    ['', 'Was', 'Here', 'traded'],
    ['', '', '', '']];
  const pay = W.clubPayroll_('BIZ-00074', 10, 'Sports', L, RO);
  // people: POP-1 20M + POP-6 1M (injured counts) + Sarr 7.5M + Jerome 9M + base 0.1M = 5 people, 37,600,000; rest 5 × 62,000
  check('Wilson Shepard counted once at the ledger\'s 20,000,000; Dame Sarr from the roster; traded/retired/deceased/inactive rows and a traded roster row not counted', pay === 37600000 + 5 * 62000, pay);
  // engine.402 mints a blank-POPID roster player onto the ledger at the club and never writes the POPID back to the roster
  {
    const oaksR = bizRow('BIZ-00074');
    const mint = (first, last, emp, status) => { const L = ledgerOf(); L.rows.push(LH.map(hh => ({ POPID: 'POP-09999', First: first, Last: last, Status: status || 'Active', Income: 9000000, EmployerBizId: emp, ClockMode: 'GAME' })[hh] ?? '')); return L; };
    const pay = L => W.clubPayroll_('BIZ-00074', 250, oaksR[bc('Sector')], L, F.oaksRoster);
    check('a minted Ty Jerome (ledger row at the Oaks, roster POPID still blank) → Oaks payroll unchanged at 174,232,000 (rest 236, counted once from the ledger)', pay(mint('Ty', 'Jerome', 'BIZ-00074')) === 174232000, pay(mint('Ty', 'Jerome', 'BIZ-00074')));
    check('… the name matches across case, accents and punctuation ("TY" "Jérôme.")', pay(mint('TY', 'Jérôme.', 'BIZ-00074')) === 174232000, pay(mint('TY', 'Jérôme.', 'BIZ-00074')));
    check('… a namesake employed elsewhere does not stop the roster row (the match is at this club only: Jerome still counted from the roster)', pay(mint('Ty', 'Jerome', 'BIZ-00001')) === 174232000, pay(mint('Ty', 'Jerome', 'BIZ-00001')));
    check('… a traded Ty Jerome at the Oaks keeps the roster row out (174,232,000 − 9,000,000 + one more seat at 62,000 = 165,294,000)', pay(mint('Ty', 'Jerome', 'BIZ-00074', 'traded')) === 174232000 - 9000000 + 62000, pay(mint('Ty', 'Jerome', 'BIZ-00074', 'traded')));
    const lowerRoster = F.oaksRoster.map((r, i) => i && r[0] ? [String(r[0]).toLowerCase()].concat(r.slice(1)) : r);
    check('a roster POPID in lower case matches the ledger\'s (pop-01022 = POP-01022)', W.clubPayroll_('BIZ-00074', 250, oaksR[bc('Sector')], ledgerOf(), lowerRoster) === 174232000);
    const noNames = ledgerOf(); noNames.headers = noNames.headers.map(hh => hh === 'First' ? 'FirstX' : hh === 'Last' ? 'LastX' : hh);
    check('no First/Last on the ledger: name matching off, no throw, POPID matching still works', W.clubPayroll_('BIZ-00074', 250, oaksR[bc('Sector')], noNames, F.oaksRoster) === 174232000);
  }
  check('more people than Employee_Count → no negative rest', W.clubPayroll_('BIZ-00074', 2, 'Sports', L, RO) === 37600000);
  let t1 = ''; try { W.clubPayroll_('BIZ-00074', 10, 'Sports', L, [['POPID', 'First', 'Last']]); } catch (e) { t1 = e.message; }
  check('a roster without a Salary column throws naming the tab', /Oaks_Roster/.test(t1), t1);
  let t2 = ''; try { W.clubPayroll_('BIZ-00074', 10, 'Sports', L, null); } catch (e) { t2 = e.message; }
  check('no roster rows for a club throws naming the tab', /Oaks_Roster/.test(t2), t2);
}

console.log('Task 1b — running costs');
{
  const oaks = bizRow('BIZ-00074');
  const pay = W.clubPayroll_('BIZ-00074', 250, oaks[bc('Sector')], ledgerOf(), F.oaksRoster);
  const dial = { config: { 'clubRunningCosts_BIZ-00074': 105000002 } };
  check('the dial reads as written', W.clubRunningCosts_(dial, 'BIZ-00074') === 105000002);
  check('Oaks profit on the takings (278,529,984), the people (174,232,000) and the dial (105,000,002) = −702,018',
    W.clubProfit_(278529984, pay, W.clubRunningCosts_(dial, 'BIZ-00074')) === -702018, W.clubProfit_(278529984, pay, W.clubRunningCosts_(dial, 'BIZ-00074')));
  check('dial absent → 0 → payroll-only profit (C119 books: 62,949,536 − 174,232,000 = −111,282,464)',
    W.clubRunningCosts_({ config: {} }, 'BIZ-00074') === 0 && W.clubProfit_(oaks[bc('Annual_Revenue')], pay, W.clubRunningCosts_({ config: {} }, 'BIZ-00074')) === -111282464);
  check('blank, negative, text and non-finite cells read 0; another club\'s key is not this club\'s',
    [ '', -5, 'abc', '$105,000,002', Infinity, NaN, null ].every(v => W.clubRunningCosts_({ config: { 'clubRunningCosts_BIZ-00074': v } }, 'BIZ-00074') === 0) &&
    W.clubRunningCosts_(dial, 'BIZ-00005') === 0 && W.clubRunningCosts_(null, 'BIZ-00074') === 0);
  check('blank revenue → null club profit (no signal)', W.clubProfit_('', pay, 105000002) === null);
  // loadConfig_ (godWorldEngine2.js) — every World_Config row lands in ctx.config under its own key; a numeric cell stays a number
  const ge = R('phase01-config/godWorldEngine2.js'); const m = ge.match(/function loadConfig_\(ctx\) \{[\s\S]*?\n\}\n/);
  const sbc = { ctx: { config: {}, cache: { getData: () => ({ exists: true, values: [['Key', 'Value'], ['clubRunningCosts_BIZ-00074', 105000002], ['  ownerDrawShare ', '0.5'], ['typedAsText', '105,000,002']] }) } } };
  vm.createContext(sbc); vm.runInContext(m[0] + '\nloadConfig_(ctx);', sbc);
  check('loadConfig_ carries an unknown World_Config key as written (number in, number out)', sbc.ctx.config['clubRunningCosts_BIZ-00074'] === 105000002 && sbc.ctx.config.ownerDrawShare === 0.5);
  check('loadConfig_ hazard pinned: a cell typed "105,000,002" as text arrives as 105 (parseFloat)', sbc.ctx.config.typedAsText === 105);
}

// ── the owner pass on the C119 fixture ──
const WM = MAIN_WEALTH_SRC ? load(MAIN_WEALTH_SRC) : null;
// a check against main: runs when main's file is readable, else one SKIP line naming what was not compared
function mcheck(what, name, fn) { if (!WM) { skip(MAIN, what); return; } const r = fn(); check(name, r[0], r[1]); }
function drawCtx(o) {
  o = o || {};
  const tabs = Object.assign({ Business_Ledger: [BH].concat(o.business || F.business), Oaks_Roster: F.oaksRoster, As_Roster: F.asRoster }, o.tabs || {});
  const reads = [];
  const rawCfg = Object.assign({ cycleCount: 119, ownerDrawShare: 0.5 }, o.config || {});
  const config = new Proxy(rawCfg, { get(t, k) { if (typeof k === 'string') reads.push(k); return t[k]; } });
  const ctx = { ledger: { headers: LH.slice(), rows: (o.ledger || F.ledger).map(r => r.slice()), dirty: false }, summary: o.summary || {}, config, now: 'C119',
    intents: [], errors: [], configReads: reads, tabReads: [],
    rng() { throw new Error('applyOwnerDraw_ drew a die'); },
    ss: { getSheetByName: n => { ctx.tabReads.push(n); return tabs[n] ? { getDataRange: () => ({ getValues: () => tabs[n].map(r => r.slice()) }) } : null; } } };
  return ctx;
}
function runDraw(box, o) {
  const ctx = drawCtx(o);
  box.queueAppendIntent_ = (c, tab, row) => c.intents.push({ tab, row: row.slice() });
  box.logEngineError_ = (c, phase, err) => c.errors.push(phase + ': ' + err.message);
  const out = box.applyOwnerDraw_(ctx, 119);
  return { ctx, out };
}
const byPop = (ctx, pop) => ctx.ledger.rows.find(r => r[lc('POPID')] === pop);
const sameRows = (a, b, except) => {
  const bad = [];
  for (let i = 0; i < a.ledger.rows.length; i++) {
    if (except && except.includes(a.ledger.rows[i][lc('POPID')])) continue;
    if (JSON.stringify(a.ledger.rows[i]) !== JSON.stringify(b.ledger.rows[i])) bad.push(a.ledger.rows[i][lc('POPID')]);
  }
  return bad;
};

console.log('Task 2 — the draw reads true books');
{
  const m = WM ? runDraw(WM) : null, n = runDraw(W);
  const G22 = ['Civis Systems returned $491357 to the line this week', 'Anchor Build returned $1294612 to the line this week', 'Foothill Builders returned $853293 to the line this week',
    'Kelley Mercantile returned $2081 to the line this week', 'Dillon Clinic returned $7710 to the line this week', 'Keane Mercantile returned $2061 to the line this week',
    'Varek Systems returned $35731 to the line this week'];
  mcheck('main\'s C119 Business-Gain rows', 'main on the fixture reproduces every C119 Business-Gain row (G22)', () => [JSON.stringify(m.ctx.intents.map(i => i.row[4])) === JSON.stringify(G22), m.ctx.intents.map(i => i.row[4])]);
  check('this branch writes the same seven C119 Business-Gain rows (G22)', JSON.stringify(n.ctx.intents.map(i => i.row[4])) === JSON.stringify(G22), n.ctx.intents.map(i => i.row[4]));
  // Task 2 alone (5b2703dca, the commit before the loss rule) equals main on every row, log row and counter
  {
    const t2Src = gitShow('5b2703dca', 'phase05-citizens/generationalWealthEngine.js');
    if (!t2Src) skip('5b2703dca', 'Task 2 alone against main');
    else mcheck('Task 2 alone against main', 'Task 2 alone (5b2703dca): every ledger row, LifeHistory_Log row and counter equal to main on the C119 fixture', () => {
      const t2 = runDraw(load(t2Src));
      return [sameRows(t2.ctx, m.ctx).length === 0 && JSON.stringify(t2.ctx.intents) === JSON.stringify(m.ctx.intents) && JSON.stringify(t2.out) === JSON.stringify(m.out) && t2.ctx.errors.length === 0,
        [sameRows(t2.ctx, m.ctx), t2.out, m.out]];
    });
  }
  // with Task 3 on top only Varek moves — by his Oaks term on true books
  mcheck('every row but Varek\'s against main', 'every other ledger row (Income, NetWorth, DebtLevel, LifeHistory, LastUpdated …) equal to main on the fixture', () => { const bad = sameRows(n.ctx, m.ctx, ['POP-00789']); return [bad.length === 0, bad]; });
  mcheck('Varek\'s row against main', 'Varek: Income untouched, NetWorth differs from main by exactly his Oaks term on true books, round(−111,282,464 × 0.5 ÷ 52) − 0 = −1,070,024', () => {
    const vN = byPop(n.ctx, 'POP-00789'), vM = byPop(m.ctx, 'POP-00789');
    return [vN[lc('Income')] === vM[lc('Income')] && vN[lc('NetWorth')] - vM[lc('NetWorth')] === -1070024 && vN[lc('DebtLevel')] === vM[lc('DebtLevel')], [vN[lc('NetWorth')], vM[lc('NetWorth')]]];
  });
  // engine.390: the draw's result carries the paid owners' rows (drawRows) for the benefit-end pass — not a counter
  const noDraw = (o) => { const { drawRows, ...rest } = o || {}; return rest; };
  const { losses, drawRows: _dr, ...nOut } = n.out;
  check('one loss counted, no Business-Loss row (the pool is empty)', losses === 1 && !n.ctx.intents.some(i => i.row[3] === 'Business-Loss'), n.out);
  mcheck('log rows and counters against main', 'the same LifeHistory_Log rows in the same order (the empty pool adds none), the same counters plus one loss', () => [JSON.stringify(n.ctx.intents) === JSON.stringify(m.ctx.intents) && JSON.stringify(nOut) === JSON.stringify(noDraw(m.out)), [n.out, m.out]]);
  check('the roster tab is read for the owned club only (the A\'s has no owner), once', n.ctx.tabReads.filter(t => t === 'Oaks_Roster').length === 1 && !n.ctx.tabReads.includes('As_Roster'), n.ctx.tabReads);
  check('no die drawn (ctx.rng throws if touched) and no Engine_Errors row', n.ctx.errors.length === 0);
  // test 4: a non-club row never reads the dial
  const grid = F.business.find(r => /Gridiron/.test(r[bc('Name')]));
  const withDial = runDraw(W, { config: { ['clubRunningCosts_' + grid[0]]: 999999999 } });
  check('a clubRunningCosts_ key for a non-club (Gridiron Analytics) changes nothing', sameRows(withDial.ctx, n.ctx).length === 0 && JSON.stringify(withDial.ctx.intents) === JSON.stringify(n.ctx.intents));
  check('the only dial read is the owned club\'s own (clubRunningCosts_BIZ-00074)', JSON.stringify(n.ctx.configReads.filter(k => /^clubRunningCosts_/.test(k))) === JSON.stringify(['clubRunningCosts_BIZ-00074']), n.ctx.configReads);
  // test 7: a missing roster tab for a club row
  const miss = runDraw(W, { tabs: { Oaks_Roster: null } });
  check('Oaks_Roster missing → one Engine_Errors row naming the tab', miss.ctx.errors.length === 1 && /Oaks_Roster/.test(miss.ctx.errors[0]) && /BIZ-00074/.test(miss.ctx.errors[0]), miss.ctx.errors);
  check('… the club\'s term skipped: no loss, Varek keeps his two gains (+527,088), one fewer business than with the tab', !miss.out.losses && miss.out.businesses === n.out.businesses - 1 &&
    byPop(miss.ctx, 'POP-00789')[lc('NetWorth')] === 10006632450 + 527088, miss.out);
  mcheck('the missing-tab run against main', '… every owner equal to main (the Oaks paid Varek nothing on main either)', () => [sameRows(miss.ctx, m.ctx).length === 0 && miss.out.businesses === m.out.businesses - 1, miss.out]);
  const badHdr = runDraw(W, { tabs: { Oaks_Roster: [['POPID', 'First', 'Last']] } });
  check('a roster tab without Salary → the same loud skip', badHdr.ctx.errors.length === 1 && /Oaks_Roster/.test(badHdr.ctx.errors[0]));
  check('the error says "club books unreadable for <id>: <cause>" and the cause names the tab when the tab is the fault',
    /club books unreadable for BIZ-00074: Oaks_Roster tab missing/.test(miss.ctx.errors[0]) && /club books unreadable for BIZ-00074: clubPayroll_: Oaks_Roster needs/.test(badHdr.ctx.errors[0]), [miss.ctx.errors[0], badHdr.ctx.errors[0]]);
  // no logEngineError_ in scope → the same message to Logger, the club still skipped, nothing thrown
  {
    const logs = [], W3 = load(); W3.Logger = { log: m => logs.push(String(m)) };
    const ctx3 = drawCtx({ tabs: { Oaks_Roster: null } });
    W3.queueAppendIntent_ = (c, tab, row) => c.intents.push({ tab, row: row.slice() });
    let threw = ''; try { W3.applyOwnerDraw_(ctx3, 119); } catch (e) { threw = e.message; }
    check('no logEngineError_ in scope → Logger carries "club books unreadable for BIZ-00074: Oaks_Roster tab missing", no throw, rows equal to the logged run',
      !threw && logs.some(l => /club books unreadable for BIZ-00074: Oaks_Roster tab missing/.test(l)) && sameRows(ctx3, miss.ctx).length === 0, threw || logs);
  }
  // one books line per owned club row each fire: takings, people, running costs, profit
  {
    const bookLines = (o) => { const logs = []; const W4 = load(); W4.Logger = { log: x => logs.push(String(x)) }; runDraw(W4, o); return logs.filter(l => /engine\.295 club books:/.test(l)); };
    const plain = bookLines(), dial = bookLines({ config: { 'clubRunningCosts_BIZ-00074': 105000002 } }), text = bookLines({ config: { 'clubRunningCosts_BIZ-00074': 105 } });
    check('the books line, dial absent: "BIZ-00074 takings $62949536, people $174232000, running costs $0, profit $-111282464" (one line; the A\'s has no owner)',
      plain.length === 1 && /BIZ-00074 takings \$62949536, people \$174232000, running costs \$0, profit \$-111282464$/.test(plain[0]), plain);
    check('… with the dial: running costs $105000002, profit $-216282466', dial.length === 1 && /running costs \$105000002, profit \$-216282466$/.test(dial[0]), dial);
    check('… a text cell that parsed to 105 shows as running costs $105', text.length === 1 && /running costs \$105, /.test(text[0]), text);
  }
}

console.log('Task 3 — the loss rule');
{
  const NW0 = 10006632450;
  const vNW = c => byPop(c, 'POP-00789')[lc('NetWorth')];
  check('fixture: Varek\'s C119 NetWorth 10,006,632,450', byPop(drawCtx(), 'POP-00789')[lc('NetWorth')] === NW0);
  // (c) true club books, no running-costs dial: Civis +491,357, Varek Systems +35,731, Oaks −1,070,024
  const c = runDraw(W), drawCtxMain = WM ? runDraw(WM) : null;
  check('arm c — Varek\'s week on true books, no dial: −542,936', vNW(c.ctx) - NW0 === -542936, vNW(c.ctx) - NW0);
  check('… both gain rows still written (Civis, Varek Systems), text unchanged', c.ctx.intents.filter(i => i.row[1] === 'POP-00789').map(i => i.row[4]).join(' / ') ===
    'Civis Systems returned $491357 to the line this week / Varek Systems returned $35731 to the line this week');
  // (b) the club books left out: the Oaks on Employee_Count × Avg_Salary (−3,847,764,714/yr → −36,997,738/wk)
  const Wb = load(); Wb.CLUB_BOOKS_ = {};
  const bArm = runDraw(Wb);
  check('arm b — the loss rule on today\'s club books: −36,470,650', vNW(bArm.ctx) - NW0 === -36470650, vNW(bArm.ctx) - NW0);
  // the finance screen: takings 278,529,984, running costs 105,000,002 → Oaks −702,018/yr → round(−702,018 × 0.5 ÷ 52) = −6,750
  const screen = F.business.map(r => r[0] === 'BIZ-00074' ? r.map((v, i) => i === bc('Annual_Revenue') ? 278529984 : v) : r);
  const s = runDraw(W, { business: screen, config: { 'clubRunningCosts_BIZ-00074': 105000002 } });
  check('takings + dial — Varek\'s Oaks term −6,750, his week nets +520,338 (491,357 + 35,731 − 6,750)', vNW(s.ctx) - NW0 === 520338, vNW(s.ctx) - NW0);
  check('every other row equal to arm c (only Varek\'s week moves with the screen)', sameRows(s.ctx, c.ctx, ['POP-00789']).length === 0);
  check('empty pool → no Business-Loss row, no throw, no die', !c.ctx.intents.some(i => i.row[3] === 'Business-Loss') && c.ctx.errors.length === 0);

  // synthetic owners: a $1 fortune, debt at the top, blank revenue, gains beside main
  const SH = LH;
  const mk = o => SH.map(h => o[h] !== undefined ? o[h] : '');
  const people = [
    mk({ POPID: 'POP-91001', First: 'Tiny', Last: 'Fortune', Status: 'Active', Tier: 3, ClockMode: 'ENGINE', Income: 50000, NetWorth: 1, DebtLevel: 2, LineageId: 'LIN-91', Neighborhood: 'Temescal' }),
    mk({ POPID: 'POP-91002', First: 'Top', Last: 'Debt', Status: 'Active', Tier: 3, ClockMode: 'ENGINE', Income: 50000, NetWorth: 10, DebtLevel: 6, LineageId: 'LIN-92', Neighborhood: 'Temescal' }),
    mk({ POPID: 'POP-91003', First: 'Blank', Last: 'Books', Status: 'Active', Tier: 3, ClockMode: 'ENGINE', Income: 50000, NetWorth: 500, DebtLevel: 0, LineageId: 'LIN-93', Neighborhood: 'Temescal' }),
    mk({ POPID: 'POP-91004', First: 'Even', Last: 'Steven', Status: 'Active', Tier: 3, ClockMode: 'ENGINE', Income: 50000, NetWorth: 5200, DebtLevel: 1, LineageId: 'LIN-94', Neighborhood: 'Temescal' }),
    mk({ POPID: 'POP-91005', First: 'Good', Last: 'Year', Status: 'Active', Tier: 3, ClockMode: 'ENGINE', Income: 50000, NetWorth: 7000, DebtLevel: 0, LineageId: 'LIN-95', Neighborhood: 'Temescal' })];
  const books = [
    ['BIZ-91001', 'Tiny Shop', 'Retail', 'Temescal', 2, 60000, 16000, 1, 'POP-91001 Tiny Fortune'],     // −104,000/yr → −1,000/wk
    ['BIZ-91002', 'Top Shop', 'Retail', 'Temescal', 2, 60000, 16000, 1, 'POP-91002 Top Debt'],
    ['BIZ-91003', 'Blank Shop', 'Retail', 'Temescal', 2, 60000, '', 1, 'POP-91003 Blank Books'],
    ['BIZ-91004', 'Even Shop', 'Retail', 'Temescal', 2, 60000, 109600, 1, 'POP-91004 Even Steven'],   // −10,400/yr → −100/wk ... vs NetWorth
    ['BIZ-91005', 'Good Shop', 'Retail', 'Temescal', 2, 60000, 224000, 1, 'POP-91005 Good Year']];    // +104,000/yr → +1,000/wk
  const syn = o => runDraw(o.box, { ledger: people, business: books, summary: o.summary });
  const sn = syn({ box: W }), sm = WM ? syn({ box: WM }) : null;
  const g = (c, p, col) => byPop(c, p)[lc(col)];
  check('a $1 heritage owner with a −1,000 week → NetWorth 0, DebtLevel 2 → 3', g(sn.ctx, 'POP-91001', 'NetWorth') === 0 && g(sn.ctx, 'POP-91001', 'DebtLevel') === 3);
  check('DebtLevel already at the top (6) stays 6, NetWorth 0', g(sn.ctx, 'POP-91002', 'NetWorth') === 0 && g(sn.ctx, 'POP-91002', 'DebtLevel') === 6);
  check('blank revenue → no term (NetWorth, DebtLevel, LastUpdated untouched)', g(sn.ctx, 'POP-91003', 'NetWorth') === 500 && g(sn.ctx, 'POP-91003', 'DebtLevel') === 0 && g(sn.ctx, 'POP-91003', 'LastUpdated') === '');
  const evenStart = 5200, evenTerm = Math.round((109600 - 120000) * 0.5 / 52);
  check('a loss smaller than the fortune comes straight off, no debt', g(sn.ctx, 'POP-91004', 'NetWorth') === evenStart + evenTerm && g(sn.ctx, 'POP-91004', 'DebtLevel') === 1, [evenTerm, g(sn.ctx, 'POP-91004', 'NetWorth')]);
  check('a gain lands as before: NetWorth 7,000 + 1,000, its Business-Gain line', g(sn.ctx, 'POP-91005', 'NetWorth') === 8000 && sn.ctx.intents.some(i => i.row[3] === 'Business-Gain' && i.row[4] === 'Good Shop returned $1000 to the line this week'));
  mcheck('the synthetic gain against main', 'a gain byte-equal to main (row and log line)', () => [JSON.stringify(byPop(sn.ctx, 'POP-91005')) === JSON.stringify(byPop(sm.ctx, 'POP-91005')) &&
    JSON.stringify(sn.ctx.intents) === JSON.stringify(sm.ctx.intents), [sn.ctx.intents, sm.ctx.intents]]);
  mcheck('off-heritage rows against main', 'off-heritage owners on the C119 fixture unchanged (every row with no LineageId equals main)', () => [c.ctx.ledger.rows.every((r, i) => String(r[lc('LineageId')] || '').trim() !== '' ||
    JSON.stringify(r) === JSON.stringify(drawCtxMain.ctx.ledger.rows[i]))]);
  // a loss exactly equal to the fortune → 0, no debt (the shock's own rule: only more than the savings borrows)
  const exact = people.map(r => r[0] === 'POP-91001' ? r.map((v, i) => i === lc('NetWorth') ? 1000 : v) : r);
  const ex = runDraw(W, { ledger: exact, business: books });
  check('a loss equal to NetWorth → 0 and no debt level', g(ex.ctx, 'POP-91001', 'NetWorth') === 0 && g(ex.ctx, 'POP-91001', 'DebtLevel') === 2);

  // a filled pool (fixture lines, not canon): one row per losing business, the same line for the same POPID + BIZ_ID + Cycle, no die
  const pool = { contentLedger: { lines: { 'lifeEvent.business.down': [{ text: 'POOL LINE A', weight: 1 }, { text: 'POOL LINE B', weight: 2 }, { text: 'POOL LINE C', weight: 1 }, { text: 'skipped $ slot line', weight: 5 }] } } };
  const f1 = syn({ box: W, summary: pool }), f2 = syn({ box: W, summary: JSON.parse(JSON.stringify(pool)) });
  const lossRows = c2 => c2.ctx.intents.filter(i => i.row[3] === 'Business-Loss');
  check('filled pool → one Business-Loss row per losing business (Tiny, Top, Even)', lossRows(f1).length === 3 && lossRows(f1).map(i => i.row[1]).join() === 'POP-91001,POP-91002,POP-91004', lossRows(f1).map(i => i.row));
  check('… the same line for the same POPID + BIZ_ID + Cycle, from the pool only', JSON.stringify(lossRows(f1)) === JSON.stringify(lossRows(f2)) &&
    lossRows(f1).every(i => /^POOL LINE [ABC]$/.test(i.row[4])), lossRows(f1).map(i => i.row[4]));
  const u = W.seedUnit_('POP-91001|BIZ-91001|119') * 4; const want = u < 1 ? 'POOL LINE A' : u < 3 ? 'POOL LINE B' : 'POOL LINE C';
  check('… the pick is seedUnit_(POPID|BIZ_ID|Cycle) over the weights', lossRows(f1)[0].row[4] === want, [u, lossRows(f1)[0].row[4]]);
  check('… the row: in-world stamp, POPID, name, Business-Loss, line, hood, Cycle', JSON.stringify(lossRows(f1)[0].row.filter((v, i) => i !== 4)) === JSON.stringify(['Y3C15', 'POP-91001', 'Tiny Fortune', 'Business-Loss', 'Temescal', 119]), lossRows(f1)[0].row);
  check('… the money is the same with or without the pool (rows equal), no die drawn', sameRows(f1.ctx, sn.ctx).length === 0 && f1.ctx.errors.length === 0);
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
