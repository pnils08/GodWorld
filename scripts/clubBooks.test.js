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
const mainSrc = rel => cp.execSync('git show ' + MAIN + ':' + rel, { cwd: ROOT, encoding: 'utf8' });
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
  check('Gridiron Analytics is in the fixture, not a club, and its profit is businessProfit_ as on main', !!grid && W.clubBooks_(grid[0]) === null &&
    W.businessProfit_(grid[bc('Annual_Revenue')], grid[bc('Employee_Count')], grid[bc('Avg_Salary')]) === load(mainSrc('phase05-citizens/generationalWealthEngine.js')).businessProfit_(grid[bc('Annual_Revenue')], grid[bc('Employee_Count')], grid[bc('Avg_Salary')]), grid);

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

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
