#!/usr/bin/env node
/**
 * engine.390 — Unemployed is a status (builder 2026-12-09, U1–U15). Plan: docs/plans/2026-12-09-unemployed-is-a-status.md.
 * Offline, no sheet: the helper file (utilities/unemployment.js) and the engine passes that use it, loaded from source.
 *   node scripts/unemployment.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); }
}
const R = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

const sb = { Logger: { log() {} }, console, Math, JSON, Date,
  ECONOMIC_PARAMETERS: JSON.parse(R('data/economic_parameters.json')) }; // the job catalog, as careerStage / hoodIncome seed it
vm.createContext(sb);
for (const f of ['phase01-config/advanceSimulationCalendar.js', 'utilities/citizenDerivation.js', 'utilities/unemployment.js',
  'utilities/workLines.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/runCareerEngine.js',
  'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js', 'utilities/archiveCitizenExits.js',
  'phase05-citizens/citizenContextBuilder.js', 'utilities/citizenDialMap.js', 'phase05-citizens/householdFormationEngine.js',
  'phase05-citizens/processAdvancementIntake.js', 'phase05-citizens/checkForPromotions.js']) {
  vm.runInContext(R(f), sb, { filename: f });
}
const U = sb;

const HEADER = ['POPID', 'First', 'Last', 'ClockMode', 'Tier', 'RoleType', 'Status', 'BirthYear', 'Income', 'EmployerBizId',
  'FormerEmployerBizId', 'SkillTags', 'CareerStage', 'LifeHistory', 'LastUpdated', 'EconomicProfileKey', 'Neighborhood',
  'UnemployedSinceCycle', 'LastPay'];
const H = (n) => HEADER.indexOf(n);
function row(o) { const r = HEADER.map(() => ''); for (const k of Object.keys(o)) r[H(k)] = o[k]; return r; }
const DIALS = { unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0,
  unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058', pensionShare: 0.40, pensionShareMediaCivic: 0.60 };

console.log('\n1. the marker and the status');
check('1.1 Status Unemployed reads out of work, any case or spaces', U.outOfWork_(' unemployed ', '') && U.outOfWork_('Unemployed', null));
check('1.2 in care with the marker is out of work; with a blank one it is not', U.outOfWork_('hospitalized', 121) && !U.outOfWork_('hospitalized', ''));
check('1.3 a blank, spaces, 0, negative, fractional or text marker is not out of work (agy §2.2: never Cycle 0)',
  [ '', '  ', 0, -3, 1.5, 'x', null, undefined ].every(v => U.unemployedSinceOf_(v) === 0) && U.unemployedSinceOf_('121') === 121);

console.log('\n2. the dials fail loud');
let threw = '';
try { U.unemploymentDials_({ config: {} }); } catch (e) { threw = e.message; }
check('2.1 a missing benefit share throws, naming ensureEngine390Config_', /unemploymentBenefitShare.*ensureEngine390Config_/.test(threw), threw);
threw = '';
try { U.unemploymentDials_({ config: { unemploymentBenefitShare: '  ', unemploymentBenefitCycles: 26 } }); } catch (e) { threw = e.message; }
check('2.2 a spaces-only share is missing, not 0', /unemploymentBenefitShare/.test(threw), threw);
threw = '';
try { U.unemploymentDials_({ config: { unemploymentBenefitShare: 0.4, unemploymentBenefitCycles: 2.5 } }); } catch (e) { threw = e.message; }
check('2.3 a fractional length throws', /unemploymentBenefitCycles/.test(threw), threw);
const cd = U.unemployedCatchUpDials_({ config: DIALS });
check('2.4 the catch-up dials read: Cycle 0 (off), the four skipped', cd.cycle === 0 && Object.keys(cd.skip).length === 4 && cd.skip['POP-01058']);
check('2.5 a skip list of "none" skips nobody', Object.keys(U.unemployedCatchUpDials_({ config: Object.assign({}, DIALS, { unemployedCatchUpSkip: 'none' }) }).skip).length === 0);

console.log('\n3. beginning unemployment (U1, U5)');
const ux = U.unemploymentCols_(HEADER);
const a = row({ POPID: 'POP-1', Status: 'Active', RoleType: 'Plumber', Income: 72000 });
const outA = U.beginUnemployment_(a, ux, 121, 80000, { share: 0.4, cycles: 26 });
check('3.1 the benefit is the share of the pay BEFORE any cut, LastPay that pay, since this Cycle, Status Unemployed',
  a[H('Income')] === 32000 && a[H('LastPay')] === 80000 && a[H('UnemployedSinceCycle')] === 121 && a[H('Status')] === 'Unemployed' && outA.benefit === 32000, a);
check('3.2 the field tag is stamped from the catalog (Plumber -> Trades), the matcher can route them', a[H('SkillTags')] === 'Trades', a[H('SkillTags')]);
const b = row({ POPID: 'POP-2', Status: 'detained', RoleType: 'Server', Income: 50000, SkillTags: 'Food & Culture' });
U.beginUnemployment_(b, ux, 121, 50000, { share: 0.4, cycles: 26 });
check('3.3 in custody, Status stays the court\'s; the marker carries it; a tag already there is kept',
  b[H('Status')] === 'detained' && b[H('UnemployedSinceCycle')] === 121 && b[H('Income')] === 20000 && b[H('SkillTags')] === 'Food & Culture');
threw = '';
try { U.beginUnemployment_(['x'], U.unemploymentCols_(['POPID', 'Status', 'Income']), 121, 1, { share: 0.4 }); } catch (e) { threw = e.message; }
check('3.4 a ledger without the two columns throws rather than set a Status it cannot unwind', /UnemployedSinceCycle/.test(threw), threw);

console.log('\n4. ending it: a hire, a restore, a pension');
const base = U.unemployedWageBase_(a, ux, HEADER, 'POP-1', 'mid-career');
check('4.1 the rehire wage base is LastPay, never the benefit (agy §3.1)', base === 80000, base);
const c0 = row({ POPID: 'POP-3', Status: 'Unemployed', RoleType: 'Plumber', Income: 0, LastPay: '', UnemployedSinceCycle: 90, CareerStage: 'mid-career' });
const base0 = U.unemployedWageBase_(c0, ux, HEADER, 'POP-3', 'mid-career');
check('4.2 with no LastPay it is the title\'s going rate (above 0), not the 0 the benefit left', base0 > 0, base0);
U.endUnemployment_(a, ux);
check('4.3 a hire sets Active and clears both columns', a[H('Status')] === 'Active' && a[H('UnemployedSinceCycle')] === '' && a[H('LastPay')] === '');
U.endUnemployment_(b, ux);
check('4.4 a hire never overrides custody (the Status is left; the columns clear)', b[H('Status')] === 'detained' && b[H('UnemployedSinceCycle')] === '');
const r1 = row({ Status: 'hospitalized', UnemployedSinceCycle: 110, EmployerBizId: '' });
check('4.5 a discharge / release whose prior reads Active goes home Unemployed', U.restoreStatusFor_('Active', r1, ux) === 'Unemployed');
check('4.6 ... and whose prior is blank (reconcile cases, legacy hospital rows — re-review §2.4)', U.restoreStatusFor_('', r1, ux) === 'Unemployed');
check('4.7 a prior Retired stays Retired', U.restoreStatusFor_('Retired', r1, ux) === 'Retired');
const r2 = row({ Status: 'hospitalized', UnemployedSinceCycle: '', EmployerBizId: 'BIZ-00015' });
check('4.8 someone with a job and no marker goes back Active', U.restoreStatusFor_('Active', r2, ux) === 'Active');
const r3 = row({ Status: 'Unemployed', UnemployedSinceCycle: 100, LastPay: 64000, Income: 0 });
check('4.9 the pension base is LastPay (U6), never the 0 after the benefit', U.unemployedPensionBase_(r3, ux) === 64000);
check('4.10 a working citizen has no out-of-work pension base', U.unemployedPensionBase_(row({ Status: 'Active', Income: 50000 }), ux) === null);

console.log('\n5. the benefit ends (after the owner draw — re-review §2.1)');
function wctx(rows, cycle) {
  return { config: Object.assign({}, DIALS, { cycleCount: cycle }), summary: { cycleId: cycle, absoluteCycle: cycle }, now: 'NOW',
           ledger: { headers: HEADER, rows, dirty: false }, writeIntents: [] };
}
const e1 = row({ POPID: 'POP-10', First: 'Ana', Last: 'Ruiz', Status: 'Unemployed', UnemployedSinceCycle: 95, LastPay: 60000, Income: 24000 });
const e2 = row({ POPID: 'POP-11', Status: 'Unemployed', UnemployedSinceCycle: 100, LastPay: 60000, Income: 24000 });
const e3 = row({ POPID: 'POP-12', Status: 'Unemployed', UnemployedSinceCycle: 90, LastPay: 90000, Income: 61000 });
const e4 = row({ POPID: 'POP-13', Status: 'hospitalized', UnemployedSinceCycle: 80, LastPay: 50000, Income: 20000 });
const e5 = row({ POPID: 'POP-14', Status: 'Unemployed', UnemployedSinceCycle: '', LastPay: '', Income: 24000 });
const ctxE = wctx([e1, e2, e3, e4, e5], 121);
const resE = U.endUnemploymentBenefits_(ctxE, 121, [e3]);
check('5.1 26 Cycles on: Income 0 and one [Benefit-Ended] line', e1[H('Income')] === 0 && /\[Benefit-Ended\]/.test(e1[H('LifeHistory')]), e1);
check('5.2 25 Cycles on: the benefit stands', e2[H('Income')] === 24000);
check('5.3 an owner the books paid this Cycle keeps the draw (no 0, no line)', e3[H('Income')] === 61000 && !/Benefit-Ended/.test(e3[H('LifeHistory')]) && resE.ownerKept === 1);
check('5.4 in care with the marker, the benefit ends too', e4[H('Income')] === 0);
check('5.5 a blank marker is not Cycle 0: nothing ends', e5[H('Income')] === 24000);
const lineCount = (e1[H('LifeHistory')].match(/Benefit-Ended/g) || []).length;
U.endUnemploymentBenefits_(wctx([e1], 122), 122, []);
check('5.6 once: the next Cycle writes no second line (Income is already 0)', lineCount === 1 && (e1[H('LifeHistory')].match(/Benefit-Ended/g) || []).length === 1);
{ // 5.7 through the resolver the generator's dial fold uses (not a read of the source): tag + the line's own text
  const DM = require(require('path').join(__dirname, '..', 'utilities', 'citizenDialMap.js'));
  const be = DM.nudgesForEvent_('Benefit-Ended', 1, 'The unemployment benefit ran out.');
  const un = DM.nudgesForEvent_('Unemployed', 1, 'Still looking for steady work.');
  check('5.7 [Benefit-Ended] moves composure -3 and nothing else; [Unemployed] moves nothing (builder 2026-12-10, U18/U19)',
    JSON.stringify(be) === '{"composure":-3}' && JSON.stringify(un) === '{}', { be: be, un: un });
}

console.log('\n6. life state and the exit check');
const ls = (o) => U.deriveLifeState_(Object.assign({ simYear: 2042, birthYear: 1990, occupation: 'Barista', roleType: 'Barista' }, o));
check('6.1 Status Unemployed reads unemployed, not working', ls({ status: 'Unemployed' }).working === 'unemployed');
check('6.2 in care with the marker reads unemployed (re-review §2.5)', ls({ status: 'hospitalized', unemployedSince: 118 }).working === 'unemployed');
check('6.3 out of work with a stale retired stage is still unemployed, not retired (agy §6.2)', ls({ status: 'Unemployed', careerStage: 'retired' }).working === 'unemployed');
check('6.4 Status Retired stays retired', ls({ status: 'Retired', unemployedSince: '' }).working === 'retired');
check('6.5 a teen with a marker is a student, never unemployed', ls({ status: 'Unemployed', birthYear: 2027 }).working === 'student');
check('6.6 an Active worker is unchanged', ls({ status: 'Active' }).working === 'working');
check('6.7 the work class is not eligible for them', U.isEventEligible_ ? U.isEventEligible_(ls({ status: 'Unemployed' }), 'work') === false : true);
const dHeader = ['RoleType', 'EmployerBizId', 'CareerStage', 'SchoolQuality', 'NetWorth', 'BirthYear', 'UnemployedSinceCycle'];
const defects = (since) => U.citizenExitDefects_(dHeader, ['Barista', '', 'mid-career', '3', '1000', '1990', since], 2042);
check('6.8 a citizen who died out of work is not flagged employerBlankWithRole (agy §8.1)', defects(110).indexOf('employerBlankWithRole') < 0, defects(110));
check('6.9 a blank marker still flags it', defects('').indexOf('employerBlankWithRole') >= 0, defects(''));

console.log('\n7. the catch-up (U9, U11, U14)');
function cctx(rows, cycle, dials) {
  const c = wctx(rows, cycle); Object.assign(c.config, dials || {}); c.summary.simYear = 2042; return c;
}
const kids = [
  row({ POPID: 'POP-20', First: 'Lee', Last: 'Park', ClockMode: 'ENGINE', Tier: 4, RoleType: 'Barista', Status: 'Active', BirthYear: 1995, Income: 60000 }),
  row({ POPID: 'POP-21', First: 'Bo', Last: 'Kim', ClockMode: 'ENGINE', Tier: 4, RoleType: 'Plumber', Status: 'Active', BirthYear: 1971, Income: 112000 }),
  row({ POPID: 'POP-22', ClockMode: 'ENGINE', Tier: 4, RoleType: 'Waterfront Resident', Status: 'Active', BirthYear: 1990, Income: 33440 }),
  row({ POPID: 'POP-01058', ClockMode: 'ENGINE', Tier: 3, RoleType: 'basketball player', Status: 'Active', BirthYear: 1987, Income: 72000 }),
  row({ POPID: 'POP-23', ClockMode: 'ENGINE', Tier: 4, RoleType: 'Server', Status: 'Active', BirthYear: 1990, Income: 50000, EmployerBizId: 'BIZ-00015' }),
  row({ POPID: 'POP-24', ClockMode: 'ENGINE', Tier: 4, RoleType: 'student', Status: 'Active', BirthYear: 2030, Income: 0 }),
  row({ POPID: 'POP-25', ClockMode: 'GAME', Tier: 4, RoleType: 'Pitcher', Status: 'Active', BirthYear: 1995, Income: 500000 })
];
const logRows = [];
const off = U.runUnemployedCatchUp_(cctx(kids, 121, { unemployedCatchUpCycle: 0 }), 121, logRows);
check('7.1 off (Cycle 0): nothing selected, nothing moved', off === null && kids[0][H('Status')] === 'Active');
const notNow = U.runUnemployedCatchUp_(cctx(kids, 121, { unemployedCatchUpCycle: 122 }), 121, logRows);
check('7.2 another Cycle: nothing', notNow === null && kids[0][H('Status')] === 'Active');
const cu = U.runUnemployedCatchUp_(cctx(kids, 122, { unemployedCatchUpCycle: 122 }), 122, logRows);
check('7.3 two selected: one Unemployed, one retired; the resident title, the skipped ex-player, the employed, the student and the GAME row are left',
  cu && cu.selected === 2 && cu.unemployed === 1 && cu.retired === 1 && cu.skipped === 1, cu);
check('7.4 under 65: Unemployed on 40% of current pay, LastPay the pay, since 122, tagged, one quiet [Unemployed] line',
  kids[0][H('Status')] === 'Unemployed' && kids[0][H('Income')] === 24000 && kids[0][H('LastPay')] === 60000 &&
  kids[0][H('UnemployedSinceCycle')] === 122 && kids[0][H('SkillTags')] === 'Food & Culture' && /\[Unemployed\] Still looking for steady work\./.test(kids[0][H('LifeHistory')]), kids[0]);
check('7.5 65 and over (U11): Retired, "Retired Plumber", pension 40% of current pay, stage retired, a quiet [Retired] line (U14), no Retirement tag',
  kids[1][H('Status')] === 'Retired' && kids[1][H('RoleType')] === 'Retired Plumber' && kids[1][H('Income')] === 44800 &&
  kids[1][H('CareerStage')] === 'retired' && /\[Retired\] Retired from Plumber\./.test(kids[1][H('LifeHistory')]) && !/\[Retirement\]/.test(kids[1][H('LifeHistory')]), kids[1]);
check('7.6 the left rows did not move', kids[2][H('Status')] === 'Active' && kids[3][H('Status')] === 'Active' && kids[3][H('Income')] === 72000 &&
  kids[4][H('Status')] === 'Active' && kids[5][H('Status')] === 'Active' && kids[6][H('Status')] === 'Active');
check('7.7 two log rows, one each, tags Unemployed and Retired', logRows.length === 2 && logRows.map(r => r[3]).sort().join() === 'Retired,Unemployed', logRows);
const again = U.runUnemployedCatchUp_(cctx(kids, 122, { unemployedCatchUpCycle: 122 }), 122, logRows);
check('7.8 a re-fire of the same Cycle selects nobody (repeat-safe)', again && again.selected === 0 && logRows.length === 2, again);

console.log('\n8. a layoff (agy §1.2: off the pay before any cut; the roll still drawn)');
{
  const L = row({ POPID: 'POP-30', First: 'Rae', Last: 'Ng', ClockMode: 'ENGINE', Tier: 4, RoleType: 'Line cook', Status: 'Active', BirthYear: 1990,
    Income: 70000, EmployerBizId: 'BIZ-00042', CareerStage: 'mid-career' });
  const ctxL = wctx([L], 121); ctxL.summary.careerSignals = { businessDeltas: {}, layoffs: 0, transitions: 0 };
  const c = { iIncome: H('Income'), iEmp: H('EmployerBizId'), iLastUpd: H('LastUpdated'), iLife: H('LifeHistory'), iPop: H('POPID') };
  let draws = 0; const roll = () => { draws++; return 0.5; };
  const logs = [];
  U.careerApplyLayoff_(ctxL, ctxL.summary, L, c, 121, roll, 'Let go as Test Diner pulled back', logs, 'BIZ-00042');
  check('8.1 Unemployed, benefit 40% of the full 70,000 (not of a cut), LastPay 70,000, since 121',
    L[H('Status')] === 'Unemployed' && L[H('Income')] === 28000 && L[H('LastPay')] === 70000 && L[H('UnemployedSinceCycle')] === 121, L);
  check('8.2 the employer moves to FormerEmployerBizId and blanks; one [Career-Layoff] line and log row',
    L[H('FormerEmployerBizId')] === 'BIZ-00042' && L[H('EmployerBizId')] === '' && /\[Career-Layoff\] Let go as Test Diner/.test(L[H('LifeHistory')]) && logs.length === 1 && logs[0][3] === 'Career-Layoff');
  check('8.3 exactly one draw from the shared stream, as before the change', draws === 1, draws);
  check('8.4 the business still loses the head', ctxL.summary.careerSignals.businessDeltas['BIZ-00042'].lost === 1);
  let threwL = '';
  const ctxNo = wctx([row({ Status: 'Active', Income: 1, EmployerBizId: 'BIZ-1' })], 121); ctxNo.config = { cycleCount: 121 };
  ctxNo.summary.careerSignals = { businessDeltas: {}, layoffs: 0, transitions: 0 };
  const before = JSON.stringify(ctxNo.ledger.rows[0]);
  try { U.careerApplyLayoff_(ctxNo, ctxNo.summary, ctxNo.ledger.rows[0], c, 121, roll, 't', [], 'BIZ-1'); } catch (e) { threwL = e.message; }
  check('8.5 a missing dial throws before the row moves (ADR-0015)', /unemploymentBenefitShare/.test(threwL) && JSON.stringify(ctxNo.ledger.rows[0]) === before, threwL);
}

console.log('\n9. a $0 household with an out-of-work member is weighed (U13)');
{
  const oow = U.outOfWorkPopIds_(HEADER, [row({ POPID: 'POP-40', Status: 'Unemployed', UnemployedSinceCycle: 90 }), row({ POPID: 'POP-41', Status: 'Active' })]);
  check('9.1 the out-of-work set holds the Unemployed member only', oow['POP-40'] === true && !oow['POP-41']);
  const hhOut = { householdIncome: 0, monthlyRent: 2000, householdSavings: 0, members: ['POP-40'], headOfHousehold: 'POP-40' };
  const hhUnknown = { householdIncome: 0, monthlyRent: 2000, householdSavings: 0, members: ['POP-41'], headOfHousehold: 'POP-41' };
  const st = U.detectHouseholdStress_(null, [hhOut, hhUnknown], oow);
  check('9.2 rent stress: the out-of-work $0 household is in crisis; a $0 household with no such member is still skipped as unknown',
    st.length === 1 && st[0].household === hhOut && st[0].severity === 'crisis', st.map(x => x.severity));
  const FH = ['HouseholdId', 'HeadOfHousehold', 'Neighborhood', 'MonthlyRent', 'HouseholdIncome', 'Status', 'HouseholdSavings', 'LastGrantCycle', 'Members', 'LastGrantInitiativeID', 'LastGrantAmount'];
  const frows = [['HH-1', 'POP-40', 'Fruitvale', 2000, 0, 'active', 0, '', '["POP-40"]', '', ''], ['HH-2', 'POP-41', 'Fruitvale', 2000, 0, 'active', 0, '', '["POP-41"]', '', '']];
  const prog = { hoods: ['Fruitvale'], tranche: 100000, grantCapMonths: 3, grantHeadroomMonths: 1, cooldownCycles: 4, initiativeId: 'INIT-T' };
  const hoodOf = h => h;
  const plan = U.planFundDisbursement_(FH, frows, prog, 121, hoodOf, null, (m, h) => U.householdOutOfWork_(m, h, oow));
  check('9.3 fund relief: the out-of-work $0 household gets a grant; the unknown one is skipped as invalid',
    plan.grants.length === 1 && plan.grants[0].householdId === 'HH-1' && plan.skipped.invalid === 1, { grants: plan.grants.map(g => g.householdId), skipped: plan.skipped });
  const planOld = U.planFundDisbursement_(FH, frows, prog, 121, hoodOf, null);
  check('9.4 with no out-of-work lookup both are skipped, as before', planOld.grants.length === 0 && planOld.skipped.invalid === 2);
}

console.log('\n10. arriving with no seat: the promotion door (U15, U16)');
{
  const BLX = [['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count'], ['BIZ-DINER', 'Test Diner', 'Restaurant', 'Temescal', 5]];
  const mk = (rows, cycle) => { const c = wctx(rows, cycle); c.summary.careerSignals = { businessDeltas: {} };
    c.ss = { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => BLX.map(r => r.slice()) }) } : null }; return c; };
  const idxL = n => HEADER.indexOf(n);
  const staff = [0, 1, 2, 3].map(i => row({ POPID: 'S' + i, Status: 'Active', EmployerBizId: 'BIZ-DINER' }));
  const st1 = { pool: undefined, tracked: {}, dials: { share: 0.4, cycles: 26 } };
  const roomRow = row({ POPID: 'P1', Status: 'Active', RoleType: 'Line Cook', Income: 50000, LifeHistory: 'Arrived.' });
  const ctxP = mk(staff.concat([roomRow]), 121);
  const p1 = U.placePromotedAdult390_(ctxP, roomRow, idxL, 'Line Cook', 'Temescal', 's1', 121, st1, 30);
  check('10.1 a seat in the field: hired at the diner, a headcount signal, the field tag, Status Active', p1.bizId === 'BIZ-DINER' && roomRow[H('EmployerBizId')] === 'BIZ-DINER' &&
    roomRow[H('Status')] === 'Active' && ctxP.summary.careerSignals.businessDeltas['BIZ-DINER'].gained === 1 && roomRow[H('SkillTags')] === 'Food & Culture', roomRow);
  const fullRow = row({ POPID: 'P2', Status: 'Active', RoleType: 'Line Cook', Income: 50000, LifeHistory: 'Arrived.' });
  U.placePromotedAdult390_(ctxP, fullRow, idxL, 'Line Cook', 'Temescal', 's2', 121, st1, 30);
  check('10.2 the diner now full (4 staff + 1 just hired = 5): the next cook arrives Unemployed on 40% of the priced pay',
    fullRow[H('Status')] === 'Unemployed' && fullRow[H('Income')] === 20000 && fullRow[H('LastPay')] === 50000 && fullRow[H('EmployerBizId')] === '', fullRow);
  const oldRow = row({ POPID: 'P3', Status: 'Active', RoleType: 'Line Cook', Income: 50000, Tier: 4, ClockMode: 'ENGINE', LifeHistory: 'Arrived.' });
  U.placePromotedAdult390_(ctxP, oldRow, idxL, 'Line Cook', 'Temescal', 's3', 121, st1, 67);
  check('10.3 U16: 65 and over with no seat arrive Retired — pension 40% of the priced pay, "Retired Line Cook", stage retired, one quiet [Retired] line after the arrival line',
    oldRow[H('Status')] === 'Retired' && oldRow[H('Income')] === 20000 && oldRow[H('RoleType')] === 'Retired Line Cook' && oldRow[H('CareerStage')] === 'retired' &&
    /^Arrived\.\n.*\[Retired\] Retired from Line Cook\.$/.test(oldRow[H('LifeHistory')]) && oldRow[H('UnemployedSinceCycle')] === '', oldRow);
  const selfRow = row({ POPID: 'P4', Status: 'Active', RoleType: 'Independent Consultant', Income: 40000 });
  const p4 = U.placePromotedAdult390_(ctxP, selfRow, idxL, 'Independent Consultant', 'Temescal', 's4', 121, st1, 30);
  check('10.4 a self-employed title keeps the marker and its pay; not Unemployed', p4.sentinel === 'SELF_EMPLOYED' && selfRow[H('EmployerBizId')] === 'SELF_EMPLOYED' && selfRow[H('Status')] === 'Active', p4);
}

console.log('\n11. agy diff review folds');
{
  const nr = row({ POPID: 'P9', Status: 'Active', RoleType: 'Photo Assistant', Tier: 4, ClockMode: 'MEDIA', Income: '', LifeHistory: 'Promoted.' });
  const out = U.beginNoSeatArrival_(wctx([nr], 121), nr, HEADER, 121, 0, { share: 0.4, cycles: 26 }, 70);
  check('11.1 U16 (agy §4): a 65+ intake arrival whose title the table cannot price at a retired stage still gets a pension, not 0',
    out === 'retired' && nr[H('Status')] === 'Retired' && Number(nr[H('Income')]) > 0 && nr[H('RoleType')] === 'Retired Photo Assistant', nr);
  const rr = row({ Status: 'hospitalized', UnemployedSinceCycle: 110, EmployerBizId: '' });
  check('11.2 a lower-case prior "unemployed" comes back capitalised (agy §3)', U.restoreStatusFor_('unemployed', rr, ux) === 'Unemployed');
  const W = require(path.resolve(__dirname, '..', 'lib', 'wakePerception.js'));
  const rec = W.renderOwnRecord({ record: { tier: 4, income: 24000, outOfWork: true } });
  const rec0 = W.renderOwnRecord({ record: { tier: 4, income: 0, outOfWork: true } });
  const recW = W.renderOwnRecord({ record: { tier: 4, income: 24000 } });
  check('11.4 the identity line says out of work and looking; a worker\'s record is unchanged',
    /a Plumber out of work and looking, living in Temescal/.test(W.identityLine({ name: 'Bo Kim', age: 40, occ: 'Plumber', nh: 'Temescal', outOfWork: true })) &&
    /Income \$24,000 a year\./.test(recW), recW);
  check('11.3 a woken out-of-work citizen is told so: the income is the benefit, then that it ran out (agy §1)',
    /Out of work; an unemployment benefit of \$24,000 a year\./.test(rec) && /benefit has run out/.test(rec0), rec + ' | ' + rec0);
}

console.log('\nunemployment.test.js: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
