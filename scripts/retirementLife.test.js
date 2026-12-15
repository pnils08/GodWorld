#!/usr/bin/env node
'use strict';
// engine.369 Cut 2 — what the retirement event changes on the row, the income rule after it, the exit check,
// and the dial seeds. Synthetic rows only; no sheet, no external call.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const check = (label, ok, detail) => { if (ok) { pass++; console.log('ok ' + label); } else { fail++; console.log('FAIL ' + label + ': ' + (detail === undefined ? '' : JSON.stringify(detail))); } };
const sb = { Logger: { log() {} }, console, safeRand_: ctx => ctx.rng || (() => 0.6),
  ECONOMIC_PARAMETERS: JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economic_parameters.json'), 'utf8')) };
vm.createContext(sb);
for (const f of ['phase01-config/advanceSimulationCalendar.js', 'utilities/citizenDerivation.js', 'utilities/unemployment.js' /* engine.390 */, 'phase05-citizens/educationCareerEngine.js',
  'phase05-citizens/runCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js',
  'utilities/archiveCitizenExits.js', 'phase01-config/engine94SheetContract.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
const H = ['POPID', 'Tier', 'ClockMode', 'Status', 'Income', 'EmployerBizId', 'FormerEmployerBizId', 'RoleType', 'CareerStage',
  'LifeHistory', 'EconomicProfileKey', 'BirthYear', 'SkillTags', 'Neighborhood', 'SchoolQuality', 'NetWorth', 'MigrationIntent'];
const I = n => H.indexOf(n);
const row = o => H.map(h => o[h] === undefined ? '' : o[h]);
const IX = { income: I('Income'), employer: I('EmployerBizId'), former: I('FormerEmployerBizId'), role: I('RoleType'), stage: I('CareerStage'), clock: I('ClockMode'), econ: I('EconomicProfileKey') };
const CFG = { pensionShare: 0.40, pensionShareMediaCivic: 0.60 };
const retire = (o, cfg) => { const r = row(o); const out = sb.applyRetirementLife_({ config: cfg || CFG }, r, o.Tier, IX); return { r, out, g: n => r[I(n)] }; };

// ── the event ──
let t = retire({ Tier: 4, ClockMode: 'ENGINE', Income: 61234, EmployerBizId: 'BIZ-00170', RoleType: 'Line Cook', CareerStage: 'senior' });
check('ENGINE Tier 4: pension is 40% of last pay, to the dollar', t.g('Income') === 24494, t.g('Income'));
check('employer key moves to the former-employer cell and blanks', t.g('FormerEmployerBizId') === 'BIZ-00170' && t.g('EmployerBizId') === '', [t.g('FormerEmployerBizId'), t.g('EmployerBizId')]);
check('title becomes "Retired <title>"', t.g('RoleType') === 'Retired Line Cook', t.g('RoleType'));
check('stage becomes retired', t.g('CareerStage') === 'retired', t.g('CareerStage'));
t = retire({ Tier: 3, ClockMode: 'MEDIA', Income: 90000, EmployerBizId: 'BIZ-00001', RoleType: 'Reporter', CareerStage: 'senior' });
check('MEDIA Tier 3: 60%', t.g('Income') === 54000, t.g('Income'));
t = retire({ Tier: 4, ClockMode: 'Civic', Income: 80000, EmployerBizId: 'BIZ-00002', RoleType: 'Clerk' });
check('CIVIC, any case: 60%', t.g('Income') === 48000, t.g('Income'));
t = retire({ Tier: 4, ClockMode: '', Income: 50000, EmployerBizId: 'UNTRACKED', RoleType: 'Welder' });
check('blank clock reads as ENGINE: 40%; UNTRACKED carried over', t.g('Income') === 20000 && t.g('FormerEmployerBizId') === 'UNTRACKED', [t.g('Income'), t.g('FormerEmployerBizId')]);
t = retire({ Tier: 2, ClockMode: 'ENGINE', Income: 300000, EmployerBizId: 'BIZ-00009', RoleType: 'Chief Executive' });
check('Tier 2: Income untouched, the rest still moves', t.g('Income') === 300000 && t.g('EmployerBizId') === '' && t.g('RoleType') === 'Retired Chief Executive' && t.g('CareerStage') === 'retired', t.r);
t = retire({ Tier: 1, ClockMode: 'ENGINE', Income: 900000, EmployerBizId: 'BIZ-00009', RoleType: 'Founder' });
check('Tier 1: Income untouched', t.g('Income') === 900000, t.g('Income'));
t = retire({ Tier: 4, ClockMode: 'GAME', Income: 2000000, EmployerBizId: 'BIZ-00005', RoleType: 'Pitcher' });
check('GAME: Income is the sports system\'s, untouched', t.g('Income') === 2000000, t.g('Income'));
t = retire({ Tier: 4, ClockMode: 'ENGINE', EconomicProfileKey: 'SPORTS_OVERRIDE', Income: 500000, EmployerBizId: 'BIZ-00005', RoleType: 'Coach' });
check('SPORTS_OVERRIDE off the game clock: Income untouched (the wealth engine\'s own test)', t.g('Income') === 500000, t.g('Income'));
t = retire({ Tier: 4, ClockMode: 'ENGINE', Income: 0, EmployerBizId: 'SELF_EMPLOYED', RoleType: 'Former Dockworker' });
check('last pay 0 → pension 0; SELF_EMPLOYED carried; a "Former …" title is kept', t.g('Income') === 0 && t.g('FormerEmployerBizId') === 'SELF_EMPLOYED' && t.g('RoleType') === 'Former Dockworker', t.r);
t = retire({ Tier: 4, ClockMode: 'ENGINE', Income: '', EmployerBizId: '', RoleType: 'retired teacher' });
check('blank pay → 0; blank key leaves the former cell blank; a lower-case "retired …" title is kept', t.g('Income') === 0 && t.g('FormerEmployerBizId') === '' && t.g('RoleType') === 'retired teacher', t.r);
t = retire({ Tier: 4, ClockMode: 'ENGINE', Income: 40000, EmployerBizId: 'BIZ-00003', RoleType: 'Ex-Marine Mechanic' });
check('an "Ex-…" title is kept', t.g('RoleType') === 'Ex-Marine Mechanic', t.g('RoleType'));
t = retire({ Tier: 4, ClockMode: 'ENGINE', Income: 40000, EmployerBizId: 'BIZ-00003', RoleType: 'Executive Chef' });
check('a title that only starts with the letters "ex" is not mistaken for "Ex-"', t.g('RoleType') === 'Retired Executive Chef', t.g('RoleType'));
t = retire({ Tier: 4, ClockMode: 'ENGINE', Income: 40000, EmployerBizId: 'BIZ-00003', RoleType: '' });
check('no title → none invented', t.g('RoleType') === '', t.g('RoleType'));
// a ledger without the new column: the employer key is NOT blanked (nothing would remember it)
const H0 = H.filter(h => h !== 'FormerEmployerBizId'), r0 = H0.map(h => ({ Tier: 4, Income: 50000, EmployerBizId: 'BIZ-00170', RoleType: 'Cook' })[h] || '');
sb.applyRetirementLife_({ config: CFG }, r0, 4, { income: H0.indexOf('Income'), employer: H0.indexOf('EmployerBizId'), former: -1, role: H0.indexOf('RoleType'), stage: H0.indexOf('CareerStage'), clock: H0.indexOf('ClockMode') });
check('no FormerEmployerBizId column → the employer key stays where it is', r0[H0.indexOf('EmployerBizId')] === 'BIZ-00170', r0);
// dials
const throws = f => { try { f(); return false; } catch (e) { return /engine\.369/.test(e.message); } };
check('missing pensionShare throws', throws(() => retire({ Tier: 4, ClockMode: 'ENGINE', Income: 50000 }, { pensionShareMediaCivic: 0.6 })));
check('missing pensionShareMediaCivic throws for a MEDIA row', throws(() => retire({ Tier: 4, ClockMode: 'MEDIA', Income: 50000 }, { pensionShare: 0.4 })));
check('a blank dial cell throws (not read as 0)', throws(() => retire({ Tier: 4, ClockMode: 'ENGINE', Income: 50000 }, { pensionShare: '', pensionShareMediaCivic: 0.6 })));
check('a dial over 1 throws', throws(() => retire({ Tier: 4, ClockMode: 'ENGINE', Income: 50000 }, { pensionShare: 40, pensionShareMediaCivic: 0.6 })));
check('a dial of 0 is legal (pension 0)', retire({ Tier: 4, ClockMode: 'ENGINE', Income: 50000 }, { pensionShare: 0, pensionShareMediaCivic: 0.6 }).g('Income') === 0);
check('last pay 0 never reads the dial', retire({ Tier: 4, ClockMode: 'ENGINE', Income: 0 }, {}).g('Income') === 0);

// ── the income rule after the event ──
const rows = [
  row({ POPID: 'P1', Tier: 4, Status: 'Retired', CareerStage: 'retired', Income: 24494, BirthYear: 1972 }),
  row({ POPID: 'P2', Tier: 4, Status: 'Retired', CareerStage: 'retired', Income: 0, BirthYear: 1972, RoleType: 'Retired Line Cook' }),
  row({ POPID: 'P3', Tier: 4, Status: 'hospitalized', CareerStage: 'retired', Income: 0, BirthYear: 1972, RoleType: 'Retired Line Cook' }),
  row({ POPID: 'P4', Tier: 4, Status: 'hospitalized', CareerStage: 'retired', Income: 24494, BirthYear: 1972 }),
  row({ POPID: 'P5', Tier: 4, Status: 'Active', CareerStage: 'retired', Income: 0, BirthYear: 1980, RoleType: 'Line Cook' }),
  row({ POPID: 'P6', Tier: 4, Status: 'deceased', CareerStage: 'retired', Income: 24494, BirthYear: 1972 }),
  row({ POPID: 'P7', Tier: 4, Status: 'detained', CareerStage: 'retired', Income: 0, BirthYear: 1972 }),
  row({ POPID: 'P8', Tier: 4, Status: 'hospitalized', CareerStage: 'senior', Income: 0, BirthYear: 1980, RoleType: 'Line Cook' }),
];
const ctx = { config: { cycleCount: 120 }, summary: { cycleId: 120 }, rng: () => 0.5, ledger: { headers: H.slice(), rows, dirty: false } };
sb.calculateCitizenIncomes_(ctx);
const inc = p => Number(rows.find(x => x[0] === p)[I('Income')]);
check('a Retired row keeps its pension', inc('P1') === 24494, inc('P1'));
check('a Retired row at pension 0 is not re-priced as a wage', inc('P2') === 0, inc('P2'));
check('a hospitalized retiree at pension 0 is not re-priced as a wage', inc('P3') === 0, inc('P3'));
check('a hospitalized retiree keeps a pension above 0', inc('P4') === 24494, inc('P4'));
check('an Active row with a stale retired stage still gets today\'s fill', inc('P5') > 0, inc('P5'));
check('a deceased retiree goes to 0', inc('P6') === 0, inc('P6'));
check('a detained retiree at pension 0 is not re-priced', inc('P7') === 0, inc('P7'));
check('a hospitalized worker at 0 still gets the fill (the guard is the stage)', inc('P8') > 0, inc('P8'));

// whitespace in Status
const rowsW = [row({ POPID: 'W1', Tier: 4, Status: ' Retired ', CareerStage: 'senior', Income: 0, BirthYear: 1972, RoleType: 'Line Cook' }),
  row({ POPID: 'W2', Tier: 4, Status: ' deceased ', CareerStage: 'senior', Income: 5000, BirthYear: 1972 }),
  row({ POPID: 'W3', Tier: 4, Status: ' Active ', CareerStage: 'retired', Income: 0, BirthYear: 1980, RoleType: 'Line Cook' })];
sb.calculateCitizenIncomes_({ config: { cycleCount: 120 }, summary: { cycleId: 120 }, rng: () => 0.5, ledger: { headers: H.slice(), rows: rowsW, dirty: false } });
check('Status is read trimmed: " Retired " is not wage-filled, " deceased " goes to 0, " Active " with a stale stage is filled',
  rowsW[0][I('Income')] === 0 && rowsW[1][I('Income')] === 0 && Number(rowsW[2][I('Income')]) > 0, rowsW.map(r => r[I('Income')]));

// ── the role field and the life state under a "Retired …" title ──
check('a retired faith leader still reads as Faith & Community', sb.roleSectorCategory_('Retired Imam, Temescal Islamic Center') === 'Faith & Community' && sb.roleSectorCategory_('Imam, Temescal Islamic Center') === 'Faith & Community');
check('the sports rule still reads a sports title as no field, retired or not', sb.roleSectorCategory_('Point Guard') === null && sb.roleSectorCategory_('Retired Point Guard') === null && sb.roleSectorCategory_('Retired Center, Oakland Oaks') === null);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase05-citizens/citizenContextBuilder.js'), 'utf8'), sb);
const ls = (status, occ) => sb.deriveLifeState_({ birthYear: 1972, simYear: 2042, status, occupation: occ, roleType: occ, maritalStatus: '', wealthLevel: 3 }).working;
check('a retiree in hospital, recovering or in custody is not "working"', ['hospitalized', 'recovering', 'detained', 'serious-condition'].every(s => ls(s, 'Retired Plumber') === 'retired'), ['hospitalized', 'recovering', 'detained'].map(s => ls(s, 'Retired Plumber')));
check('a worker in hospital still is; an Active citizen whose title says Retired is read as before', ls('hospitalized', 'Plumber') === 'working' && ls('Active', 'Retired Plumber') === 'working' && ls('Retired', 'Plumber') === 'retired', [ls('hospitalized', 'Plumber'), ls('Active', 'Retired Plumber')]);

// ── the exit check ──
const defects = o => sb.citizenExitDefects_(H, row(Object.assign({ SchoolQuality: 3, NetWorth: 1, Income: 1, BirthYear: 1972 }, o)), 2042);
check('a retiree with a title and no employer is not a defect', !defects({ RoleType: 'Retired Line Cook', EmployerBizId: '', CareerStage: 'retired' }).includes('employerBlankWithRole'));
check('a working-stage row with a title and no employer still is', defects({ RoleType: 'Line Cook', EmployerBizId: '', CareerStage: 'senior', FormerEmployerBizId: 'BIZ-00170' }).includes('employerBlankWithRole'));

// ── the seeds ──
const cfgSheet = [['Key', 'Value', 'Description'], ['cycleCount', 119, 'x']];
const plan = sb.inspectEngine94Config_(cfgSheet, sb.ENGINE369_CONFIG_SEEDS);
check('the four dials seeded at the ruled values when absent', JSON.stringify(plan.additions.map(a => [a[0], a[1]])) === '[["pensionShare",0.4],["pensionShareMediaCivic",0.6],["retireeCatchUpCycle",121],["retireeKeepsJob","POP-00128,POP-00129,POP-00755"]]', plan.additions);
const plan2 = sb.inspectEngine94Config_(cfgSheet.concat([['pensionShare', 0.5, ''], ['pensionShareMediaCivic', 0.7, ''], ['retireeCatchUpCycle', 0, ''], ['retireeKeepsJob', 'POP-00001', '']]), sb.ENGINE369_CONFIG_SEEDS);
check('a value already on the sheet is kept, not re-seeded', plan2.additions.length === 0, plan2.additions);
check('the engine open calls the seed', /ensureEngine369Config_\(ss\);/.test(fs.readFileSync(path.join(ROOT, 'phase01-config/godWorldEngine2.js'), 'utf8')));
console.log('\n' + pass + '/' + (pass + fail) + ' passed'); process.exit(fail ? 1 : 0);
