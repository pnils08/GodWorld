#!/usr/bin/env node
'use strict';
// engine.369 Cut 2 — a retirement through the real event engine (runGenerationalEngine_), then the real Career ->
// events -> wealth -> floors order for two more Cycles. Synthetic citizen and business; no sheet, no external call.
// The die is rigged by a constant rng: every chance_(p) passes when the constant is below p.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const H = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'LifeHistory', 'LastUpdated', 'Neighborhood', 'RoleType', 'Income',
  'EconomicProfileKey', 'EmployerBizId', 'FormerEmployerBizId', 'EducationLevel', 'CareerStage', 'YearsInCareer', 'Status',
  'StatusStartCycle', 'BirthYear', 'SkillTags', 'HealthCause', 'TraitProfile', 'DialState', 'CIV (y/n)', 'CareerMobility', 'LastPromotionCycle',
  'UnemployedSinceCycle', 'LastPay']; // engine.390
const ix = n => H.indexOf(n);
const BIZ = [['BIZ_ID', 'Name', 'Sector', 'Avg_Salary'], ['BIZ-999999', 'SYNTHETIC TEST EMPLOYER', 'Construction', 100000]];
const sb = { Logger: { log() {} }, safeRand_: ctx => ctx.rng, Utilities: { formatDate: () => 'synthetic', getUuid: () => 'synthetic' }, Session: { getScriptTimeZone: () => 'UTC' }, pushMissingConfigWarning_: () => {},
  queueBatchAppendIntent_: (ctx, tab, rows) => { ctx.logRows.push(...rows); }, queueCellIntent_: () => {},
  queueAppendIntent_: (ctx, tab, row) => { ctx.logRows.push(row); }, inWorldStamp_: ctx => 'C' + ctx.summary.cycleId,
  ECONOMIC_PARAMETERS: JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economic_parameters.json'), 'utf8')) };
vm.createContext(sb);
for (const f of ['phase01-config/advanceSimulationCalendar.js', 'utilities/citizenDerivation.js', 'utilities/workLines.js', 'utilities/unemployment.js' /* engine.390 */, 'phase05-citizens/educationCareerEngine.js',
  'phase05-citizens/runCivicRoleEngine.js', 'phase05-citizens/runCareerEngine.js', 'utilities/cycleModes.js', 'phase05-citizens/judicialLifecycle.js',
  'phase05-citizens/runHouseholdEngine.js', 'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js',
  'utilities/citizenMemory.js', 'utilities/citizenDialMap.js', 'utilities/compressLifeHistory.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
const CYCLE = 8002;
function make(over, cfg) {
  const ctx = { config: Object.assign({ cycleCount: CYCLE, griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.8,
    griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35, judicialDismissAfterCycles: 3,
    pensionShare: 0.40, pensionShareMediaCivic: 0.60, retireeCatchUpCycle: 0, retireeKeepsJob: "POP-00128", graduationFourYearAt: 8, unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0, unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058' }, cfg || {}),
    summary: { cycleId: CYCLE }, now: 'synthetic', rng: () => 0.6, logRows: [],
    ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => BIZ.map(r => r.slice()) }) } : null } };
  const v = Object.assign({ POPID: 'SYNTH-RET', First: 'Synthetic', Last: 'Retiree', Tier: 4, ClockMode: 'ENGINE', LifeHistory: '', LastUpdated: '',
    Neighborhood: 'SYNTHETIC_TEST_HOOD', RoleType: 'Plumber', Income: 61234, EconomicProfileKey: 'synthetic-priced', EmployerBizId: 'BIZ-999999',
    FormerEmployerBizId: '', EducationLevel: 'trade-cert', CareerStage: 'senior', YearsInCareer: 40, Status: 'Active', StatusStartCycle: '',
    BirthYear: sb.simYearOf_(ctx, CYCLE) - 70, SkillTags: '', HealthCause: '', TraitProfile: '', DialState: '', 'CIV (y/n)': 'n', CareerMobility: '', LastPromotionCycle: 7000,
    UnemployedSinceCycle: '', LastPay: '' }, over || {}); // engine.390
  ctx.ledger = { headers: H.slice(), rows: [H.map(n => v[n])], dirty: false };
  ctx.cache = { getData: n => n === 'Hospital_Ledger' ? { exists: true, values: [['AdmissionId', 'POPID', 'Name', 'Neighborhood', 'Cause', 'AdmitCycle',
    'StatusNow', 'LastTransitionCycle', 'DischargeCycle', 'Outcome', 'CyclesInCare', 'IntakeType', 'SourceSystem', 'SourceEventId', 'TransferFromId', 'PriorStatus']] }
    : n === 'Judicial_Ledger' ? { exists: true, values: [sb.JUDICIAL_CASE_FIELDS_.slice()] } : { exists: false, values: [] } };
  return ctx;
}
const wealth = ctx => { sb.calculateCitizenIncomes_(ctx); sb.applyTrackedEmployerFloor_(ctx); sb.applyUntrackedJobReference_(ctx); };
function fire(ctx, die) { // the engine's order: Career -> events -> wealth
  sb.runCareerEngine_(ctx); ctx.rng = () => die; delete ctx._rng; sb.runGenerationalEngine_(ctx); ctx.rng = () => 0.6; delete ctx._rng; wealth(ctx);
}
function next(ctx, c) { ctx.ledger = JSON.parse(JSON.stringify(ctx.ledger)); ctx.summary = { cycleId: c }; ctx.config.cycleCount = c; }
const cells = ctx => { const r = ctx.ledger.rows[0]; return { status: r[ix('Status')], income: r[ix('Income')], emp: r[ix('EmployerBizId')], former: r[ix('FormerEmployerBizId')],
  role: r[ix('RoleType')], stage: r[ix('CareerStage')], life: String(r[ix('LifeHistory')]) }; };
let pass = 0, fail = 0;
const check = (name, fn) => { try { fn(); pass++; console.log('ok ' + name); } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); } };
const DIE = Number(process.env.E369_DIE || 0.01);

check('(a) tracked Tier 4: the event moves the five cells and the pension survives that Cycle\'s wealth pass', () => {
  const ctx = make(); const before = ctx.ledger.rows[0][ix('Income')]; fire(ctx, DIE); const c = cells(ctx);
  assert(/\[Retirement\]/.test(c.life), 'no [Retirement] line — the die did not land: ' + JSON.stringify(c));
  assert.strictEqual(c.status, 'Retired'); assert.strictEqual(c.emp, ''); assert.strictEqual(c.former, 'BIZ-999999');
  assert.strictEqual(c.role, 'Retired Plumber'); assert.strictEqual(c.stage, 'retired');
  assert.strictEqual(c.income, Math.round(before * 0.40), 'pension = 40% of the pay the Career pass left (' + before + ')');
});
check('(a) the pension, title, stage and blank key hold through two more Cycles', () => {
  const ctx = make(); fire(ctx, DIE); const first = cells(ctx);
  for (const c of [CYCLE + 1, CYCLE + 2]) { next(ctx, c); fire(ctx, 0.6); const now = cells(ctx);
    assert.strictEqual(now.income, first.income, 'C' + c + ' Income'); assert.strictEqual(now.status, 'Retired'); assert.strictEqual(now.emp, '');
    assert.strictEqual(now.former, 'BIZ-999999'); assert.strictEqual(now.role, 'Retired Plumber'); assert.strictEqual(now.stage, 'retired'); }
  assert.strictEqual((cells(ctx).life.match(/\[Retirement\]/g) || []).length, 1, 'one retirement line');
});
check('(a) no priced key: the pension is still not re-priced as a wage in later Cycles', () => {
  const ctx = make({ EconomicProfileKey: '' }); fire(ctx, DIE); const first = cells(ctx);
  assert.strictEqual(first.status, 'Retired'); next(ctx, CYCLE + 1); fire(ctx, 0.6);
  assert.strictEqual(cells(ctx).income, first.income);
});
check('(b) SELF_EMPLOYED: the sentinel moves to the former cell', () => {
  const ctx = make({ EmployerBizId: 'SELF_EMPLOYED' }); fire(ctx, DIE); const c = cells(ctx);
  assert.strictEqual(c.status, 'Retired'); assert.strictEqual(c.former, 'SELF_EMPLOYED'); assert.strictEqual(c.emp, '');
});
check('(c) a citizen retiring at Income 0 stays at 0 that Cycle and the next two', () => {
  const ctx = make({ Income: 0, EmployerBizId: '', EconomicProfileKey: '', RoleType: 'Plumber' });
  sb.runGenerationalEngine_(Object.assign(ctx, { rng: () => DIE })); ctx.rng = () => 0.6; delete ctx._rng; wealth(ctx);
  let c = cells(ctx); assert.strictEqual(c.status, 'Retired'); assert.strictEqual(c.income, 0);
  for (const n of [CYCLE + 1, CYCLE + 2]) { next(ctx, n); fire(ctx, 0.6); assert.strictEqual(cells(ctx).income, 0, 'C' + n); }
});
check('MEDIA clock never reaches the retirement roll (the event loop is ENGINE and CIVIC only)', () => {
  const ctx = make({ ClockMode: 'MEDIA' }); fire(ctx, DIE); assert.strictEqual(cells(ctx).status, 'Active');
});
check('CIVIC clock, not an office holder: retires on the 60% share', () => {
  const ctx = make({ ClockMode: 'CIVIC' }); const before = ctx.ledger.rows[0][ix('Income')]; fire(ctx, DIE); const c = cells(ctx);
  assert.strictEqual(c.status, 'Retired'); assert.strictEqual(c.income, Math.round(before * 0.60));
});
check('a missing pension dial stops the fire loudly rather than writing a wrong pension', () => {
  const ctx = make({}, { pensionShare: undefined }); assert.throws(() => fire(ctx, DIE), /engine\.369/);
});
check('(d) retirement and a hospital admission in one pass: PriorStatus Retired, pension kept, not re-priced', () => {
  const ctx = make(); fire(ctx, Number(process.env.E369_DIE_D || 0.001)); const c = cells(ctx);
  assert(/\[Retirement\]/.test(c.life), 'no retirement: ' + JSON.stringify(c));
  assert(/hospital|serious|injured/i.test(String(c.status)), 'no admission at this die: Status ' + c.status);
  const intake = (ctx.summary.hospitalEvents || []).find(e => e.kind === 'intake');
  assert(intake && intake.priorStatus === 'Retired', 'intake PriorStatus: ' + JSON.stringify(intake));
  assert.strictEqual(c.stage, 'retired'); assert.strictEqual(c.emp, ''); assert(c.income > 0 && c.income < 61234, 'pension ' + c.income);
  const p = c.income;
  for (const n of [CYCLE + 1, CYCLE + 2, CYCLE + 3]) { // the extended-stay cut needs two Cycles in care (runCareerEngine)
    next(ctx, n); sb.runCareerEngine_(ctx); wealth(ctx);
    assert(/hospital|serious|injured|critical/i.test(String(cells(ctx).status)), 'still in care at C' + n);
    assert.strictEqual(cells(ctx).income, p, 'C' + n + ': no extended-stay pay cut and no re-price on a pension'); }
});
check('(d0) a retiree at pension 0 with no priced key, three Cycles in hospital: never re-priced as a wage', () => {
  const ctx = make({ Income: 0, EmployerBizId: '', EconomicProfileKey: '' }); ctx.rng = () => Number(process.env.E369_DIE_D || 0.001);
  sb.runGenerationalEngine_(ctx); ctx.rng = () => 0.6; delete ctx._rng; wealth(ctx);
  let c = cells(ctx); assert(/\[Retirement\]/.test(c.life) && /hospital|serious|injured/i.test(String(c.status)), JSON.stringify(c)); assert.strictEqual(c.income, 0);
  for (const n of [CYCLE + 1, CYCLE + 2, CYCLE + 3]) { next(ctx, n); sb.runCareerEngine_(ctx); wealth(ctx); assert.strictEqual(cells(ctx).income, 0, 'C' + n); }
});
check('a missing or spaces-only dial stops the phase before any row moves (the live wrapper would log and commit)', () => {
  for (const bad of [undefined, '', '   ']) for (const key of ['pensionShare', 'pensionShareMediaCivic']) {
    const ctx = make({}, { [key]: bad }); sb.runCareerEngine_(ctx); ctx.rng = () => DIE; delete ctx._rng;
    assert.throws(() => sb.runGenerationalEngine_(ctx), /engine\.369/); const c = cells(ctx);
    assert.strictEqual(c.status, 'Active', key + '=' + JSON.stringify(bad)); assert(!/\[Retirement\]/.test(c.life)); assert.strictEqual(c.emp, 'BIZ-999999'); }
});
check('(e) retirement and death in one pass: both lines, deceased, Income 0', () => {
  const ctx = make(); fire(ctx, 0.0005); const c = cells(ctx);
  assert(/\[Retirement\]/.test(c.life) && /\[Death\]/.test(c.life), c.life);
  assert.strictEqual(String(c.status).toLowerCase(), 'deceased'); assert.strictEqual(c.income, 0);
  assert.strictEqual(c.former, 'BIZ-999999'); assert.strictEqual(c.stage, 'retired');
});
check('Cut 3: a heat wave admits a Retired 75-year-old; the intake carries PriorStatus Retired', () => {
  const ctx = make({ Status: 'Retired', CareerStage: 'retired', RoleType: 'Retired Plumber', EmployerBizId: '', FormerEmployerBizId: 'BIZ-999999', Income: 24494,
    BirthYear: sb.simYearOf_({ config: { cycleCount: CYCLE }, summary: { cycleId: CYCLE } }, CYCLE) - 75 });
  ctx.summary.weatherEvents = [{ type: 'heat_wave', salient: true, hoods: ['SYNTHETIC_TEST_HOOD'] }];
  ctx.rng = () => 0.6; sb.runGenerationalEngine_(ctx); const c = cells(ctx);
  assert.strictEqual(c.status, 'hospitalized'); assert(/heat exhaustion/.test(c.life), c.life);
  const intake = (ctx.summary.hospitalEvents || []).find(e => e.kind === 'intake');
  assert(intake && intake.priorStatus === 'Retired' && intake.intakeType === 'heat', JSON.stringify(intake));
  ctx.rng = () => 0.6; delete ctx._rng; wealth(ctx); assert.strictEqual(cells(ctx).income, 24494, 'the pension is untouched in hospital');
});
check('(u) engine.390 U6: an Unemployed 70-year-old retires through the same die; the pension is LastPay × share, not the benefit; the columns clear', () => {
  const ctx = make({ Status: 'Unemployed', EmployerBizId: '', FormerEmployerBizId: 'BIZ-999999', Income: 24000, LastPay: 61234, UnemployedSinceCycle: CYCLE - 5,
    EconomicProfileKey: '' });
  fire(ctx, DIE); const c = cells(ctx), r = ctx.ledger.rows[0];
  assert(/\[Retirement\]/.test(c.life), 'no [Retirement] line — the die did not land for an Unemployed row: ' + JSON.stringify(c));
  assert.strictEqual(c.status, 'Retired'); assert.strictEqual(c.income, Math.round(61234 * 0.40), 'pension off LastPay, not the 24,000 benefit');
  assert.strictEqual(c.former, 'BIZ-999999', 'the employer the layoff moved stays'); assert.strictEqual(c.emp, ''); assert.strictEqual(c.role, 'Retired Plumber');
  assert.strictEqual(r[ix('UnemployedSinceCycle')], ''); assert.strictEqual(r[ix('LastPay')], '');
  next(ctx, CYCLE + 1); fire(ctx, 0.6); assert.strictEqual(cells(ctx).income, Math.round(61234 * 0.40), 'held the next Cycle');
});
console.log('\n' + pass + '/' + (pass + fail) + ' passed'); process.exit(fail ? 1 : 0);
