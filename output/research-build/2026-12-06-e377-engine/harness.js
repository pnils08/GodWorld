#!/usr/bin/env node
'use strict';
/**
 * engine.377 offline proof — no sheet, no network, no model. Run from the repo root:
 *   node output/research-build/2026-12-06-e377-engine/harness.js
 *
 * (a) runGenerationalEngine_ (the real Phase5-Generational entry) with the dice forced, synthetic rows:
 *     plain retire / retire + same-Cycle severe admission / retire + death / detained / already Retired;
 *     then the retired row through calculateCitizenIncomes_ (D5) and deriveLifeState_ (citizenContextBuilder).
 * (b) the RoleType classifiers BEFORE (git HEAD~ version of each file, loaded the same way) and AFTER (working
 *     tree): roleSectorCategory_, roleFieldOf_, isCivicAdjacentText_, bondJobFamily_ — on the old title, the 15
 *     settled titles, the 8x15 title x house superset, and every distinct RoleType + SkillTags value in
 *     output/simulation_ledger_snapshot.jsonl. Pay: calculateCitizenIncomes_ + applyTrackedEmployerFloor_ on a
 *     leader fixture with the old and the new title.
 * Engine-load pattern: scripts/engine339Births.test.js / scripts/hoodIncome.test.js (vm sandbox, flat namespace).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execSync } = require('child_process');
const T = require('./titles.js');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const BASE = process.env.E377_BASE || 'HEAD~1'; // the commit before engine.377's engine edits (set when run before commit: E377_BASE=HEAD)

let pass = 0, fail = 0;
const ok = (label, cond, detail) => { if (cond) { pass++; console.log('  ok   ' + label); } else { fail++; console.log('  FAIL ' + label + (detail ? '\n       ' + detail : '')); } };

const ENGINE_FILES = ['phase01-config/advanceSimulationCalendar.js', 'utilities/citizenDerivation.js',
  'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/runCivicRoleEngine.js', 'phase05-citizens/runCareerEngine.js',
  'utilities/cycleModes.js', 'phase05-citizens/judicialLifecycle.js', 'phase05-citizens/runHouseholdEngine.js',
  'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js',
  'utilities/citizenMemory.js', 'utilities/citizenDialMap.js', 'utilities/compressLifeHistory.js',
  'phase05-citizens/citizenContextBuilder.js', 'phase05-citizens/updateCivicApprovalRatings.js', 'phase05-citizens/bondEngine.js'];
function makeSandbox(src) {
  const intents = [];
  const sb = { Logger: { log() {} }, safeRand_: ctx => ctx.rng, console, Utilities: { getUuid: () => 'uuid-e377-0000' },
    queueBatchAppendIntent_: () => {}, queueAppendIntent_: (ctx, tab, row) => intents.push({ tab, row }), queueCellIntent_: () => {},
    inWorldStamp_: ctx => 'C' + ctx.summary.cycleId,
    ECONOMIC_PARAMETERS: JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economic_parameters.json'), 'utf8')) };
  vm.createContext(sb);
  for (const f of ENGINE_FILES) vm.runInContext(src(f), sb, { filename: f });
  sb.__intents = intents;
  return sb;
}
const AFTER = makeSandbox(f => fs.readFileSync(path.join(ROOT, f), 'utf8'));
const BEFORE = makeSandbox(f => execSync('git show ' + BASE + ':' + f, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }));

// ───────────────────────────── (a) retirement ─────────────────────────────
console.log('\n(a) retirement fires as a retired citizen — runGenerationalEngine_, dice forced');
const H = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'LifeHistory', 'LastUpdated', 'Neighborhood', 'RoleType', 'Status',
  'BirthYear', 'MaritalStatus', 'NumChildren', 'HouseholdId', 'SpouseId', 'Gender', 'ChildrenIds', 'CIV (y/n)', 'CareerStage',
  'EmployerBizId', 'StatusStartCycle', 'HealthCause', 'Income', 'EconomicProfileKey', 'SkillTags'];
const CYC = 119;
const YEAR = AFTER.simYearOf_({ config: { cycleCount: CYC }, summary: { cycleId: CYC } }, CYC);
const person = o => H.map(n => (o[n] === undefined ? '' : o[n]));
const col = (row, n) => row[H.indexOf(n)];
const RET = { type: 'retirement', description: 'transitioned into retirement', tag: 'Retirement', season: 'fall' };
function runOne(sb, rowSpec, { death = false, health = null } = {}) {
  const rows = [person(rowSpec)];
  const ctx = { config: { cycleCount: CYC, griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.8,
      griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35 },
    summary: { cycleId: CYC, season: 'fall', month: 11, eventArcs: [] }, rng: () => 0.999, now: 'NOW',
    ledger: { headers: H.slice(), rows, dirty: false }, ss: null, cache: { getData: () => ({ exists: true, values: [['POPID', 'DischargeCycle', 'PriorStatus']] }) } };
  const keep = { r: sb.checkRetirement_, d: sb.checkDeath_, h: sb.checkHealthEvent_, b: sb.checkBirth_, g: sb.checkGraduation_ };
  sb.checkRetirement_ = (c, pop, age, lh) => (lh.indexOf('[Retirement]') >= 0 ? null : Object.assign({}, RET));
  sb.checkDeath_ = () => (death ? { type: 'death', description: 'passed away', tag: 'Death', season: 'fall', newStatus: 'deceased' } : null);
  sb.checkHealthEvent_ = () => health;
  sb.checkBirth_ = () => null; sb.checkGraduation_ = () => null;
  sb.__intents.length = 0;
  try { sb.runGenerationalEngine_(ctx); } finally { sb.checkRetirement_ = keep.r; sb.checkDeath_ = keep.d; sb.checkHealthEvent_ = keep.h; sb.checkBirth_ = keep.b; sb.checkGraduation_ = keep.g; }
  return { row: rows[0], ctx, logs: sb.__intents.filter(i => i.tab === 'LifeHistory_Log').map(i => i.row[3] + ': ' + i.row[4]) };
}
const base = { POPID: 'POP-90101', First: 'Ida', Last: 'Test', Tier: 3, ClockMode: 'ENGINE', Status: 'Active', BirthYear: YEAR - 69,
  Neighborhood: 'Temescal', RoleType: 'Harbor Tugboat Captain', 'CIV (y/n)': 'no', CareerStage: 'senior', EmployerBizId: 'BIZ-00012',
  Income: 88000, EconomicProfileKey: '', LifeHistory: 'C100 — [Work] steady' };

for (const [label, sb] of [['BEFORE', BEFORE], ['AFTER', AFTER]]) {
  const r = runOne(sb, base);
  console.log('  ' + label + ' plain retire: Status=' + col(r.row, 'Status') + ' | line=' + JSON.stringify(String(col(r.row, 'LifeHistory')).split('\n').pop()) +
    ' | RoleType=' + col(r.row, 'RoleType') + ' | Employer=' + col(r.row, 'EmployerBizId') + ' | CareerStage=' + col(r.row, 'CareerStage') + ' | log=' + JSON.stringify(r.logs));
}
{
  const r = runOne(AFTER, base);
  ok('plain retire writes Status "Retired" (capital R, the live form)', col(r.row, 'Status') === 'Retired');
  ok('…and the [Retirement] life line + LifeHistory_Log row', /— \[Retirement\] transitioned into retirement$/.test(col(r.row, 'LifeHistory')) && r.logs.length === 1 && /^Retirement:/.test(r.logs[0]));
  ok('…RoleType, EmployerBizId, CareerStage, Income untouched by the event', col(r.row, 'RoleType') === base.RoleType && col(r.row, 'EmployerBizId') === base.EmployerBizId &&
    col(r.row, 'CareerStage') === 'senior' && col(r.row, 'Income') === 88000);
  ok('…event payload carries newStatus Retired', r.ctx.summary.generationalEvents.some(e => e.tag === 'Retirement' && e.newStatus === 'Retired'));
  const b = runOne(BEFORE, base);
  ok('BEFORE: the same roll left Status Active (the bug)', col(b.row, 'Status') === 'Active');
}
{
  const blank = runOne(AFTER, Object.assign({}, base, { Status: '' }));
  ok('a blank Status (reads as active) retires to "Retired"', col(blank.row, 'Status') === 'Retired');
}
{
  const sev = { type: 'health', severity: 'severe', description: 'collapsed at home', tag: 'Health', season: 'fall' };
  const a = runOne(AFTER, base, { health: sev });
  const ev = (a.ctx.summary.hospitalEvents || []).find(e => e.kind === 'intake');
  ok('retire + severe admission same Cycle: Status hospitalized, carried PriorStatus "Retired" (discharge returns them Retired)',
    col(a.row, 'Status') === 'hospitalized' && ev && ev.priorStatus === 'Retired' && ev.from === 'Retired', JSON.stringify(ev));
  const b = runOne(BEFORE, base, { health: sev });
  const evb = (b.ctx.summary.hospitalEvents || []).find(e => e.kind === 'intake');
  console.log('  BEFORE retire+admission PriorStatus=' + (evb && evb.priorStatus) + ' / AFTER=' + (ev && ev.priorStatus));
}
{
  const d = runOne(AFTER, base, { death: true });
  ok('retire + death same Cycle: deceased wins', col(d.row, 'Status') === 'deceased' && /\[Retirement\]/.test(col(d.row, 'LifeHistory')));
}
{
  const det = runOne(AFTER, Object.assign({}, base, { Status: 'detained' }));
  ok('detained citizen (agy fold 2026-12-07): no retirement rolls — no line, Status stays "detained"', col(det.row, 'Status') === 'detained' && !/\[Retirement\]/.test(col(det.row, 'LifeHistory')));
}
{
  const already = runOne(AFTER, Object.assign({}, base, { Status: 'Retired' }));
  ok('already Retired with no line (agy fold 2026-12-07; 23 eligible live): no second retirement — no line, Status stays "Retired"', col(already.row, 'Status') === 'Retired' && !/\[Retirement\]/.test(col(already.row, 'LifeHistory')));
}
{
  // the retired row through the Phase-5 readers that run after Phase5-Generational
  const r = runOne(AFTER, base);
  const ctx = { config: {}, summary: { cycleId: CYC }, rng: () => 0.5, ledger: { headers: H.slice(), rows: [r.row], dirty: false } };
  AFTER.calculateCitizenIncomes_(ctx);
  ok('D5 (calculateCitizenIncomes_) zeroes a Tier-3 retiree the same fire (existing retired rule)', col(r.row, 'Income') === 0);
  const t2 = runOne(AFTER, Object.assign({}, base, { Tier: 2, POPID: 'POP-90102' }));
  const ctx2 = { config: {}, summary: { cycleId: CYC }, rng: () => 0.5, ledger: { headers: H.slice(), rows: [t2.row], dirty: false } };
  AFTER.calculateCitizenIncomes_(ctx2);
  ok('D5 leaves a Tier-2 retiree\'s Income (exempt)', col(t2.row, 'Income') === 88000);
  const ls = AFTER.deriveLifeState_({ simYear: YEAR, birthYear: YEAR - 69, status: col(r.row, 'Status'), roleType: col(r.row, 'RoleType'), occupation: col(r.row, 'RoleType') });
  ok('citizenContextBuilder.deriveLifeState_: working = "retired"', ls.working === 'retired', JSON.stringify(ls));
}

// ───────────────────────────── (b) titles ─────────────────────────────
console.log('\n(b) faith titles — classifiers before / after');
const snap = fs.readFileSync(path.join(ROOT, 'output', 'simulation_ledger_snapshot.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
const snapRoles = Array.from(new Set(snap.map(r => String(r.RoleType || '')))).filter(Boolean).sort();
const snapTags = Array.from(new Set(snap.map(r => String(r.SkillTags || '')))).filter(Boolean).sort();
console.log('  snapshot: ' + snap.length + ' rows, ' + snapRoles.length + ' distinct RoleType, ' + snapTags.length + ' distinct SkillTags; file mtime ' + fs.statSync(path.join(ROOT, 'output', 'simulation_ledger_snapshot.jsonl')).mtime.toISOString());
const FNS = {
  roleSectorCategory_: sb => t => sb.roleSectorCategory_(t),
  roleFieldOf_: sb => t => sb.roleFieldOf_(t),
  isCivicAdjacentText_: sb => t => sb.isCivicAdjacentText_(t),
  bondJobFamily_: sb => t => sb.bondJobFamily_(t),
};
const oldT = T.OLD_TITLE;
console.log('  old title "' + oldT + '": ' + Object.keys(FNS).map(k => k + '=' + JSON.stringify(FNS[k](BEFORE)(oldT))).join(' '));
console.log('  the 15 settled titles (BEFORE -> AFTER):');
for (const [pop, t] of Object.entries(T.EXACT15)) {
  const parts = Object.keys(FNS).map(k => k + ' ' + JSON.stringify(FNS[k](BEFORE)(t)) + '->' + JSON.stringify(FNS[k](AFTER)(t)));
  console.log('    ' + pop + ' ' + t + ' | ' + parts.join(' | '));
  for (const k of Object.keys(FNS)) {
    ok(pop + ' ' + k + ' after == old title before', JSON.stringify(FNS[k](AFTER)(t)) === JSON.stringify(FNS[k](BEFORE)(oldT)),
      'got ' + JSON.stringify(FNS[k](AFTER)(t)) + ', old title gave ' + JSON.stringify(FNS[k](BEFORE)(oldT)));
  }
}
for (const k of Object.keys(FNS)) {
  const bad = T.ALL_COMBOS.filter(t => JSON.stringify(FNS[k](AFTER)(t)) !== JSON.stringify(FNS[k](BEFORE)(oldT)));
  ok('superset 8 titles x 15 houses (' + T.ALL_COMBOS.length + '): ' + k + ' equals the old title\'s answer on all', bad.length === 0, bad.slice(0, 6).join(' ; '));
}
console.log('  every snapshot RoleType / SkillTags value whose answer moved (BEFORE -> AFTER):');
for (const k of Object.keys(FNS)) {
  const inputs = k === 'isCivicAdjacentText_' ? snapRoles.concat(snapTags) : snapRoles;
  const moved = inputs.filter(t => JSON.stringify(FNS[k](BEFORE)(t)) !== JSON.stringify(FNS[k](AFTER)(t)));
  console.log('    ' + k + ': ' + (moved.length ? moved.map(t => JSON.stringify(t) + ' ' + JSON.stringify(FNS[k](BEFORE)(t)) + '->' + JSON.stringify(FNS[k](AFTER)(t))).join(' ; ') : 'none'));
  ok(k + ': no snapshot value moves except faith leaders\'', moved.every(t => /pastor|faith leader/i.test(t)), moved.join(' ; '));
}
{
  const words = /\b(bishop|reverend|father|pandit|bhai|rabbi|imam)\b/i;
  const hitR = snapRoles.filter(t => words.test(t)), hitT = snapTags.filter(t => words.test(t));
  console.log('  added words (bishop|reverend|father|pandit|bhai|rabbi|imam) on snapshot RoleType: ' + JSON.stringify(hitR) + ' ; SkillTags: ' + JSON.stringify(hitT));
  const lead = /^(?:senior pastor|pastor|reverend|bishop|father|rabbi|imam|pandit|bhai|priest|minister|chaplain)\b/i;
  console.log('  new leading-title rule on snapshot RoleType: ' + JSON.stringify(snapRoles.filter(t => lead.test(t))));
  ok('"father" (and the other added words) newly match no non-clergy snapshot RoleType or SkillTags', hitR.length === 0 && hitT.length === 0);
}

// pay: a leader fixture, old title vs new, through the income step and the tracked-employer floor
console.log('\n  pay on a leader fixture (EconomicProfileKey Nonprofit Executive Director, BIZ-00080 "Faith Organization" Avg 52000):');
const bizSS = { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => [
  ['BIZ_ID', 'Name', 'Sector', 'Avg_Salary', 'Growth_Rate'], ['BIZ-00080', 'Temescal Islamic Center', 'Faith Organization', 52000, 3]] }) } : null };
for (const tier of [2, 3]) for (const stage of ['mid-career', 'senior']) for (const econ of ['Nonprofit Executive Director', '']) {
  const res = {};
  for (const [label, sb] of [['BEFORE/old title', BEFORE], ['AFTER/new title', AFTER]]) {
    const row = person({ POPID: 'POP-00761', First: 'Idris', Last: 'Karim', Tier: tier, ClockMode: 'ENGINE', Status: 'Active', BirthYear: YEAR - 50,
      RoleType: label.startsWith('BEFORE') ? oldT : 'Imam, Temescal Islamic Center', CareerStage: stage, EmployerBizId: 'BIZ-00080',
      Income: 40000, EconomicProfileKey: econ, LifeHistory: '' });
    const ctx = { config: {}, summary: { cycleId: CYC }, rng: () => 0.5, ss: bizSS, ledger: { headers: H.slice(), rows: [row], dirty: false } };
    sb.calculateCitizenIncomes_(ctx); sb.applyTrackedEmployerFloor_(ctx);
    res[label] = col(row, 'Income');
  }
  const same = res['BEFORE/old title'] === res['AFTER/new title'];
  console.log('    tier ' + tier + ' ' + stage + ' econKey=' + JSON.stringify(econ) + ': ' + JSON.stringify(res) + (same ? '' : '  <- differs'));
  if (tier === 2 && econ) ok('live shape (Tier 2, econ key set, ' + stage + '): Income equal old vs new title', same);
}
{
  const ref = (sb, t) => sb.jobReferencePay_(t, '', 'senior', 'POP-00761', null);
  console.log('    jobReferencePay_ (only reached by an unpriced / out-of-sector / career-transition path): old title ' + ref(BEFORE, oldT) + ' (catalog role) vs "Imam, Temescal Islamic Center" ' + ref(AFTER, 'Imam, Temescal Islamic Center') + ' (Faith & Community band)');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
