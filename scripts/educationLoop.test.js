/**
 * Education loop in isolation (education plan, S409) — earn a credential as a
 * life event. Proves the three physics and the two non-changes:
 *   1. minors' EducationLevel is derived from age each cycle (E1 analog)
 *   2. [Graduation] WRITES the credential — plural vocab only, never lowers
 *   3. the engine never emits singular `bachelor` / catch-all `graduate`
 *   4. career engines still have zero EducationLevel reads (E2/E3 untouched)
 *   5. runYouthEngine carries no 'Oakland Unified' / OUSD strings
 *
 * Run: node scripts/educationLoop.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const R = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

global.Logger = { log() {} };
// generationalWealthEngine global that updateMinorSchoolQuality_ reaches for
global.heritageRank_ = function () { return 0; };
global.safeRand_ = function (ctx) { return ctx.rng; };
// engine.148: the calendar file carries simYearOf_ / simYearFromCycle_ — loaded first, as the flat Apps Script namespace does
const CAL = R('phase01-config/advanceSimulationCalendar.js') + '\n';

const E = new Function(CAL + R('utilities/workLines.js') + R('utilities/unemployment.js') /* engine.390 */ + R('phase05-citizens/educationCareerEngine.js') + '\nreturn {' +
  'processEducationCareer_, deriveEducationLevels_, deriveMinorEducationStage_, schoolStageForAge_,' +
  'canonicalEducationWrite_, eduRank_, updateCareerProgression_, EDUCATION_LEVELS,' +
  'settleField_, settleYouthCounts_, settleFieldClause_, settleAdulthood_, buildSettleBizPool_,' +
  'updateMinorSchoolQuality_, schoolDial_, settleDials_, privateSchoolHouseholds_, missedK8Pass_, hardFamilyWeek_, readSchoolRoll_,' +
  'SETTLE_FIELDS, SETTLE_ROLES_BY_FIELD, SETTLE_FIELD_ECON_KEYS, SETTLE_ECON_KEYS, skillTagField_, tagsMatchCategory_, setCurrentField_, roleFieldOf_, credentialRank_ };')();
const G = new Function(CAL + R('phase04-events/generationalEventsEngine.js') + '\nreturn {' +
  'checkGraduation_, graduationCredential_, graduationFourYearAt_, runGenerationalEngine_, GRADUATION_LADDER_, graduationTradeTrack_, GRADUATION_TRADE_FIELDS_ };')();

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

// ── fixture: cycle 105 → simYear 2042 (2040 + floor(105/52)), matching the engine
const CYCLE = 105, SIM_YEAR = 2042;
const H = ['POPID', 'First', 'Last', 'BirthYear', 'Status', 'ClockMode', 'EconomicProfileKey',
  'EducationLevel', 'SchoolQuality', 'CareerStage', 'YearsInCareer', 'LifeHistory', 'LastUpdated',
  'UNI (y/n)', 'MED (y/n)', 'CIV (y/n)', 'LastPromotionCycle', 'HouseholdId', 'Neighborhood', 'Income', 'RoleType'];
const col = (n) => H.indexOf(n);
function row(o) { const r = H.map(() => ''); Object.keys(o).forEach(k => { r[col(k)] = o[k]; }); return r; }
function ledger(rows) { return { headers: H.slice(), rows: rows.map(r => r.slice()), dirty: false }; }
// engine.396 Task 1: the dials at their seeds — every reader throws on a missing one
const DIALS = { privateSchoolYearlyCost: 24000, privateSchoolQuality: 10, settleHouseholdTwoAt: 140000, settleHouseholdOneAt: 60000, settleSchoolTwoAt: 8,
  settleSchoolOneAt: 6, settleRoughDropoutShare: 0.15, graduationFourYearAt: 8 };
const K8_DIALS = { schoolMissedK8Quality: 1, schoolMissedK8Chance: 0 };
function ctxOf(rows, rng) {
  return { ledger: ledger(rows), summary: { cycleId: CYCLE }, config: Object.assign({ cycleCount: CYCLE, unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0, unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058' /* engine.390 dials */ }, DIALS, K8_DIALS), rng: rng || (() => 0.5),
    ss: { getSheetByName() { return null; } }, now: 'now' };
}
const kid = (age, edu, extra) => row(Object.assign({ POPID: 'POP-' + age, First: 'K', Last: String(age),
  BirthYear: SIM_YEAR - age, Status: 'Active', ClockMode: 'ENGINE', EducationLevel: edu, HouseholdId: 'HH-1', Neighborhood: 'Temescal' }, extra || {}));

console.log('1. school stage from age:');
check('age 3 -> Pre-K', E.schoolStageForAge_(3) === 'Pre-K');
check('age 7 -> Elementary', E.schoolStageForAge_(7) === 'Elementary');
check('age 12 -> Middle School', E.schoolStageForAge_(12) === 'Middle School');
check('age 16 -> High School', E.schoolStageForAge_(16) === 'High School');
check('age 18 -> null (credential territory)', E.schoolStageForAge_(18) === null);
check('age 40 -> null', E.schoolStageForAge_(40) === null);

console.log('\n2. deriveMinorEducationStage_ — minors restamp, adults untouched:');
{
  const rows = [
    kid(7, 'Pre-K'),                 // heals forward
    kid(12, ''),                     // blank minor
    kid(16, 'bachelors'),            // bad mint — restamped to High School
    kid(16, 'High School'),          // already right — untouched
    kid(30, 'bachelors'),            // adult — untouched
    kid(18, 'hs-diploma'),           // 18 — settlement's, untouched
    kid(9, 'Pre-K', { ClockMode: 'GAME' }),        // sports layer — skipped
    kid(9, 'Pre-K', { ClockMode: 'CIVIC' }),       // engine.162: education applies to every clock
    kid(9, 'Pre-K', { Status: 'Deceased' }),       // skipped
  ];
  const ctx = ctxOf(rows);
  const res = E.deriveMinorEducationStage_(ctx, CYCLE);
  const out = ctx.ledger.rows.map(r => r[col('EducationLevel')]);
  check('7yo Pre-K -> Elementary', out[0] === 'Elementary', out[0]);
  check('12yo blank -> Middle School', out[1] === 'Middle School', out[1]);
  check('16yo bachelors (bad mint) -> High School', out[2] === 'High School', out[2]);
  check('16yo High School untouched', out[3] === 'High School');
  check('30yo bachelors untouched', out[4] === 'bachelors');
  check('18yo hs-diploma untouched (settlement owns 18)', out[5] === 'hs-diploma');
  // engine.162 (builder 2026-09-04): education applies to every clock. The
  // 9-year-old on the CIVIC clock is stamped Elementary like any other child;
  // GAME stays out (a minor under contract is the sports layer's) and the
  // deceased row stays out.
  check('GAME / deceased rows untouched', out[6] === 'Pre-K' && out[8] === 'Pre-K');
  check('CIVIC minor now schooled', out[7] === 'Elementary', out[7]);
  check('counts: 5 minors in scope, 4 restamped', res.minors === 5 && res.restamped === 4, JSON.stringify(res));
  check('ledger flagged dirty', ctx.ledger.dirty === true);
}

console.log('\n3. deriveEducationLevels_ fill vocab (plural only):');
{
  const rows = [
    kid(30, '', { 'MED (y/n)': 'yes' }),
    kid(30, '', { 'UNI (y/n)': 'y' }),
    kid(30, '', { 'CIV (y/n)': 'yes' }),
    kid(30, '', { LifeHistory: 'Y1C3 — [Graduation] walked the stage' }),
    kid(10, ''),
    kid(30, ''),                       // adult roll at rng 0.5 -> hs-diploma
    kid(30, 'bachelor'),               // set cell: fill-only, never re-rolled
  ];
  const ctx = ctxOf(rows, () => 0.5);
  E.deriveEducationLevels_(ctx, ctx.rng);
  const out = ctx.ledger.rows.map(r => r[col('EducationLevel')]);
  check('MED -> doctorate', out[0] === 'doctorate', out[0]);
  check('UNI -> bachelors (plural)', out[1] === 'bachelors', out[1]);
  check('CIV -> some-college', out[2] === 'some-college');
  check('[Graduation] in history -> bachelors', out[3] === 'bachelors');
  check('blank minor -> school stage, not "none"', out[4] === 'Elementary', out[4]);
  check('adult roll -> hs-diploma', out[5] === 'hs-diploma');
  check('set cell left alone (fill-only)', out[6] === 'bachelor');
  const vals = Object.values(E.EDUCATION_LEVELS);
  check('EDUCATION_LEVELS carries no singular/catch-all token', !vals.includes('bachelor') && !vals.includes('graduate') && !vals.includes('none'));
  check('canonicalEducationWrite_ maps legacy tokens', E.canonicalEducationWrite_('bachelor') === 'bachelors' && E.canonicalEducationWrite_('graduate') === 'masters');
  check('canonicalEducationWrite_ passes live tokens through', E.canonicalEducationWrite_('trade-cert') === 'trade-cert' && E.canonicalEducationWrite_('doctorate') === 'doctorate');
  check('eduRank_ unchanged: bachelors=1, bachelor=1, masters=2, hs-diploma=0', E.eduRank_('bachelors') === 1 && E.eduRank_('bachelor') === 1 && E.eduRank_('masters') === 2 && E.eduRank_('hs-diploma') === 0);
}

console.log('\n4. graduation ladder (pure) — never lowers, plural only:');
{
  const gcRaw = G.graduationCredential_;
  const gc = (cur, sq, tags) => gcRaw(cur, sq, tags, 8); // engine.396: the line is the caller's dial read
  check('hs-dropout -> hs-diploma', gc('hs-dropout', '') === 'hs-diploma');
  check('blank -> hs-diploma', gc('', '') === 'hs-diploma');
  check('child-stage leftover -> hs-diploma', gc('High School', 9) === 'hs-diploma');
  check('hs-diploma + SQ 7 -> associates', gc('hs-diploma', 7) === 'associates');
  check('hs-diploma + SQ 8 -> bachelors', gc('hs-diploma', 8) === 'bachelors');
  check('hs-diploma + blank SQ -> associates', gc('hs-diploma', '') === 'associates');
  check('associates / some-college / trade-cert -> bachelors', gc('associates') === 'bachelors' && gc('some-college') === 'bachelors' && gc('trade-cert') === 'bachelors');
  check('bachelors -> masters (legacy bachelor too)', gc('bachelors') === 'masters' && gc('bachelor') === 'masters');
  check('masters / doctorate -> null (cell stays)', gc('masters') === null && gc('doctorate') === null);
  check('unknown token -> null (never overwrite what we cannot read)', gc('weird-thing') === null);
  // engine.149 (S412): the graduation follows the field — trade-cert on the trades track, whatever the school quality
  check('hs-diploma + current field Construction & Baylight -> trade-cert (SQ 9 too)', gc('hs-diploma', 9, 'Construction & Baylight') === 'trade-cert' && gc('hs-diploma', 5, 'Construction & Baylight|Healthcare') === 'trade-cert');
  check('hs-diploma + Port & Labor / Transit & Infrastructure / legacy Trades -> trade-cert', gc('hs-diploma', 8, 'Port & Labor') === 'trade-cert' && gc('hs-diploma', 8, 'Transit & Infrastructure') === 'trade-cert' && gc('hs-diploma', 8, 'Trades') === 'trade-cert');
  check('the TRAINED field (token 2) does not aim it — only the current one', gc('hs-diploma', 8, 'Healthcare|Trades') === 'bachelors');
  check('non-trade field / athlete / blank tags -> the school-quality draw as before', gc('hs-diploma', 8, 'Healthcare') === 'bachelors' && gc('hs-diploma', 7, 'athlete') === 'associates' && gc('hs-diploma', 7, '') === 'associates');
  check('a trade-cert holder still climbs to bachelors on the ladder', gc('trade-cert', 5, 'Trades') === 'bachelors');
  check('trade-cert ranks as a peer of associates for E2/E3 (builder ruling S412)', E.credentialRank_('trade-cert') === 3 && E.credentialRank_('associates') === 3 && E.credentialRank_('some-college') === 2 && E.credentialRank_('bachelors') === 4 && E.credentialRank_('hs-diploma') === 1);
  const all = Object.values(G.GRADUATION_LADDER_).filter(Boolean).concat(['associates', 'bachelors']);
  check('ladder emits no singular/catch-all', !all.includes('bachelor') && !all.includes('graduate'));
  // never lowers: rank after >= rank before for every input
  const inputs = Object.keys(G.GRADUATION_LADDER_).concat(['hs-diploma']);
  check('rank never drops across every ladder input', inputs.every(k => { const n = gc(k, 8); return n === null || E.eduRank_(n) >= E.eduRank_(k); }));
}

console.log('\n5. checkGraduation_ dice + once-per-life:');
{
  const cal = { season: 'spring', month: 5 };
  const hit = G.checkGraduation_({ rng: () => 0 }, 'POP-1', 24, 'Y1C1 — [Adulthood] x', 3, cal);
  check('dice hit at 24 with no marker -> Graduation milestone', hit && hit.tag === 'Graduation', JSON.stringify(hit));
  const miss = G.checkGraduation_({ rng: () => 0.999 }, 'POP-1', 24, '', 3, cal);
  check('dice miss -> null, cell untouched', miss === null);
  const again = G.checkGraduation_({ rng: () => 0 }, 'POP-1', 24, 'Y1C1 — [Graduation] done', 3, cal);
  check('second call on a life with [Graduation] -> null', again === null);
  const young = G.checkGraduation_({ rng: () => 0 }, 'POP-1', 21, '', 3, cal);
  check('outside 22–28 window -> null', young === null);
}

console.log('\n6. processEducationCareer_ end-to-end on a stub ctx (acceptance 1):');
{
  const rows = [kid(16, 'bachelors'), kid(12, ''), kid(30, 'bachelors', { CareerStage: 'mid-career', YearsInCareer: 8 })];
  const ctx = ctxOf(rows, () => 0.5);
  let res = null, err = null;
  try { res = E.processEducationCareer_(ctx); } catch (e) { err = e; }
  check('orchestrator runs on the stub', !err, err && err.message);
  const out = ctx.ledger.rows.map(r => r[col('EducationLevel')]);
  check('16yo comes out High School', out[0] === 'High School', out[0]);
  check('12yo comes out Middle School', out[1] === 'Middle School', out[1]);
  check('30yo bachelors unchanged', out[2] === 'bachelors', out[2]);
  // the blank 12yo was stamped by the fill step (educationUpdated 1), so the stage step restamps only the 16yo
  check('results carry the minor-stage counters (2 minors, 1 restamp after fill)', res && res.minors === 2 && res.minorStagesRestamped === 1 && res.educationUpdated === 1, JSON.stringify(res));
}

console.log('\n7. career path untouched (grep-as-test):');
{
  const career = R('phase05-citizens/runCareerEngine.js');
  const fn = (src, name) => { const i = src.indexOf('function ' + name); const j = src.indexOf('\nfunction ', i + 1); return src.slice(i, j < 0 ? undefined : j); };
  // engine.144 (S410): applyEmployerSuccess_ reads the credential ONLY through credentialRankOf_ (a secondary sort key), never as a gate
  const emp = fn(career, 'applyEmployerSuccess_');
  check('applyEmployerSuccess_ reads EducationLevel only via credentialRankOf_', (emp.match(/EducationLevel/g) || []).length <= 1 && /credentialRankOf_/.test(emp) && !/EducationLevel[^\n]*(>=|<=|===|<|>)\s*['"]/.test(emp));
  check('matchUnemployedToOpenings_ reads no EducationLevel', !/EducationLevel/.test(fn(career, 'matchUnemployedToOpenings_')));
  const edu = R('phase05-citizens/educationCareerEngine.js');
  check('updateCareerProgression_ reads no EducationLevel', !/idx\('EducationLevel'\)|iEducation\b/.test(fn(edu, 'updateCareerProgression_')));
  check('no "affects career advancement" claim left in the header', !/affects career advancement/.test(edu));
  const youth = R('phase05-citizens/runYouthEngine.js');
  check('runYouthEngine carries no Oakland Unified / OUSD', !/Oakland Unified|OUSD/.test(youth));
}

console.log('\n8. engine.144 loops 1+2 — field-first settlement (S411):');
{
  const F = E.SETTLE_FIELDS, T = E.SETTLE_ROLES_BY_FIELD;
  check('12 fields, all with a rich/solid/rough role', F.length === 12 && F.every(f => T[f] && T[f].rich && T[f].solid && T[f].rough));
  check('no Trades/The Vulnerable/2041-Specific in the field vocabulary', !F.includes('Trades') && !F.includes('The Vulnerable') && !F.includes('2041-Specific'));
  const catalog = JSON.parse(R('data/economic_parameters.json')).map(x => x.role);
  const keys = Object.assign({}, E.SETTLE_ECON_KEYS, E.SETTLE_FIELD_ECON_KEYS);
  check('every econ key names a catalog role', Object.keys(keys).every(k => catalog.includes(keys[k])), Object.keys(keys).filter(k => !catalog.includes(keys[k])).join(','));

  const one = (r) => { let n = 0; const rng = () => { n++; return r; }; rng.count = () => n; return rng; };
  // own tag wins outright
  let rng = one(0.99);
  let pk = E.settleField_('Healthcare', [{ name: 'Ada', tags: 'Food & Culture' }], { 'Small Business': 5 }, {}, {}, rng);
  check('existing canonical tag IS the field (cause own)', pk.field === 'Healthcare' && pk.cause === 'own' && rng.count() === 1);
  check('own-tag clause is empty', E.settleFieldClause_(pk) === '');
  // non-field own tag ignored; parent decides
  pk = E.settleField_('athlete', [{ name: 'Ada', tags: 'Healthcare' }], {}, {}, {}, one(0.5));
  check('parent field with no other source → parent cause, named', pk.field === 'Healthcare' && pk.cause === 'parent' && pk.parentName === 'Ada');
  check('parent clause names the parent and the field', E.settleFieldClause_(pk) === ' (following Ada into Healthcare)');
  // pipe-joined + non-field parent tags filtered
  pk = E.settleField_('', [{ name: 'Bo', tags: 'athlete|Creative & Arts' }, { name: 'Cy', tags: 'coach' }], {}, {}, {}, one(0.1));
  check('pipe-joined parent tag: only the field half counts (sports tags weigh nothing)', pk.field === 'Creative & Arts' && pk.cause === 'parent' && pk.parentName === 'Bo');
  // engine.145: aliased catalog tags are fields
  check('skillTagField_: the twelve pass through, the three aliases resolve, sports tags do not', E.skillTagField_('Healthcare') === 'Healthcare' && E.skillTagField_('Trades') === 'Construction & Baylight' && E.skillTagField_('The Vulnerable') === 'Government & Civic' && E.skillTagField_('2041-Specific') === 'Tech & Innovation' && E.skillTagField_('athlete') === null && E.skillTagField_('') === null);
  check('tagsMatchCategory_: pipe-joined and aliased', E.tagsMatchCategory_('The Vulnerable|Healthcare', 'Healthcare') && E.tagsMatchCategory_('Trades', 'Construction & Baylight') && !E.tagsMatchCategory_('Trades', 'Trades') && !E.tagsMatchCategory_('athlete', 'Small Business'));
  pk = E.settleField_('Trades', [], {}, {}, {}, one(0.5));
  check('own Trades tag settles as Construction & Baylight (cause own)', pk.field === 'Construction & Baylight' && pk.cause === 'own');
  pk = E.settleField_('', [{ name: 'Lu', tags: 'Trades' }], {}, {}, {}, one(0.5));
  check('a Trades parent now weighs: kid follows Lu into Construction & Baylight', pk.field === 'Construction & Baylight' && pk.cause === 'parent' && E.settleFieldClause_(pk) === ' (following Lu into Construction & Baylight)');
  // engine.146: two truths — setCurrentField_ / roleFieldOf_
  global.ECONOMIC_PARAMETERS = JSON.parse(R('data/economic_parameters.json'));
  global.economicParameters_ = () => global.ECONOMIC_PARAMETERS; // engine.199: live reads the Economic_Parameters tab
  check('setCurrentField_: blank → the new field', E.setCurrentField_('', 'Healthcare') === 'Healthcare');
  check('setCurrentField_: role change writes current|trained', E.setCurrentField_('Education', 'Trades') === 'Trades|Education');
  check('setCurrentField_: same field again → unchanged', E.setCurrentField_('Trades|Education', 'Trades') === 'Trades|Education' && E.setCurrentField_('Healthcare', 'Healthcare') === 'Healthcare');
  check('setCurrentField_: a second change keeps the ORIGINAL trained field', E.setCurrentField_('Trades|Education', 'Healthcare') === 'Healthcare|Education');
  check('setCurrentField_: aliased equality (Trades ≡ Construction & Baylight) is not a change', E.setCurrentField_('Trades', 'Construction & Baylight') === 'Trades');
  check('setCurrentField_: non-field tokens ride along; a non-field new value is ignored', E.setCurrentField_('athlete', 'Healthcare') === 'Healthcare|athlete' && E.setCurrentField_('Healthcare', 'athlete') === 'Healthcare');
  check('roleFieldOf_: catalog role → its label; unknown → null', E.roleFieldOf_('Plumber') === 'Trades' && E.roleFieldOf_('ER Nurse') === 'Healthcare' && E.roleFieldOf_('Waterfront Resident') === null);
  const eng2 = R('phase01-config/godWorldEngine2.js'), adv = R('phase05-citizens/processAdvancementIntake.js');
  check('both role-change intake sites write the current field', /setCurrentField_\(oldTags146, roleFieldOf_\(givenRole\)\)/.test(eng2) && /setCurrentField_\(ledgerRows\[existingRow\]\[lTags146\], roleFieldOf_\(roleType\)\)/.test(adv));
  delete global.ECONOMIC_PARAMETERS;
  delete global.economicParameters_;
  // no source at all → null, legacy path
  pk = E.settleField_('', [{ name: 'Cy', tags: 'athlete' }], {}, {}, {}, one(0.3));
  check('no source → field null', pk.field === null && pk.cause === null);
  // hood normalized: 6 restaurants (3 total) vs one Healthcare parent (3) → 50/50
  const hood6 = { 'Food & Culture': 6 };
  const par = [{ name: 'Ada', tags: 'Healthcare' }];
  const a = E.settleField_('', par, hood6, {}, {}, one(0.49)), b = E.settleField_('', par, hood6, {}, {}, one(0.51));
  check('hood weight normalized to one source: parent wins below .5, hood above', a.field === 'Healthcare' && a.cause === 'parent' && b.field === 'Food & Culture' && b.cause === 'hood');
  check('hood clause', E.settleFieldClause_(b) === " (the neighborhood's trade: Food & Culture)");
  // city-wide counts half, for any hood
  pk = E.settleField_('', [], {}, { 'Government & Civic': 6, 'Education': 2 }, {}, one(0.1));
  check('city-wide businesses reach a hood with none of its own (half weight)', pk.field === 'Education' && pk.cause === 'hood');
  pk = E.settleField_('', [], {}, { 'Government & Civic': 6, 'Education': 2 }, {}, one(0.9));
  check('…and the bigger city-wide category takes the larger slice', pk.field === 'Government & Civic' && pk.cause === 'hood');
  // school years: capped at 3, Team → Education
  const yc = E.settleYouthCounts_('Y1C1 — [Education] read (good)\nY1C2 — [Team] joined (ok)\nY1C3 — [Sports] adult leak\nY1C4 — [Education] x (y)\nY1C5 — [Education] y\nY1C6 — [Education] z');
  check('youth counts read only the five youth dial tags', yc.Education === 4 && yc.Team === 1 && yc.Sports === undefined);
  pk = E.settleField_('', [], {}, {}, yc, one(0.2));
  check('school years alone → Education, cause school', pk.field === 'Education' && pk.cause === 'school');
  check('school clause', E.settleFieldClause_(pk) === ' (the field their school years pointed to: Education)');
  const c1 = E.settleField_('', par, {}, {}, yc, one(0.49)), c2 = E.settleField_('', par, {}, {}, yc, one(0.51));
  check('school years capped at one source weight (3): 5 youth lines tie a parent 50/50', c1.field === 'Healthcare' && c2.field === 'Education');
  // determinism + single draw
  const d1 = E.settleField_('', par, hood6, { Education: 2 }, yc, one(0.37)), d2 = E.settleField_('', par, hood6, { Education: 2 }, yc, one(0.37));
  const rc = one(0.37); E.settleField_('', par, hood6, { Education: 2 }, yc, rc);
  check('deterministic, exactly one rng draw', d1.field === d2.field && d1.cause === d2.cause && rc.count() === 1);

  // end-to-end: settleAdulthood_ on a stub ctx with a parent, a hood, and Business_Ledger
  const H2 = H.concat(['ParentIds', 'SkillTags', 'EmployerBizId', 'DebtLevel', 'NetWorth', 'UnemployedSinceCycle', 'LastPay']); // engine.390 columns
  const col2 = (n) => H2.indexOf(n);
  const row2 = (o) => { const r = H2.map(() => ''); Object.keys(o).forEach(k => { r[col2(k)] = o[k]; }); return r; };
  const sheets = {
    Household_Ledger: [['HouseholdId', 'HouseholdIncome', 'Status'], ['HH-1', 150000, 'active']],
    Business_Ledger: [['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count'],
      ['BIZ-1', 'Temescal Clinic', 'Healthcare', 'Temescal', 5],
      ['BIZ-2', 'Taqueria', 'Restaurant', 'Temescal', 5],
      ['BIZ-3', 'City Hall', 'Municipal Government', 'City-wide', 50]]
  };
  const mkCtx = (rows, seq) => {
    let i = 0;
    return { ledger: { headers: H2.slice(), rows: rows.map(r => r.slice()), dirty: false }, summary: { cycleId: CYCLE }, config: Object.assign({ cycleCount: CYCLE, unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0, unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058' /* engine.390 dials */ }, DIALS),
      rng: () => seq[(i++) % seq.length], now: 'now',
      ss: { getSheetByName(n) { return sheets[n] ? { getDataRange() { return { getValues() { return sheets[n].map(r => r.slice()); } }; } } : null; } } };
  };
  global.sectorCategory_ = (sec, strict) => (/health/i.test(sec) ? 'Healthcare' : /restaurant/i.test(sec) ? 'Food & Culture' : /government/i.test(sec) ? 'Government & Civic' : (strict ? null : 'Small Business'));
  global.deriveDebtLevel_ = () => 'low'; global.deriveNetWorth_ = () => 1000;
  const parent = row2({ POPID: 'POP-P', First: 'Ada', Last: 'Ng', BirthYear: 1990, Status: 'active', ClockMode: 'ENGINE', EducationLevel: 'masters', SkillTags: 'Healthcare', EconomicProfileKey: 'ER Nurse' });
  const kid = row2({ POPID: 'POP-K', First: 'Kim', Last: 'Ng', BirthYear: SIM_YEAR - 18, Status: 'active', ClockMode: 'ENGINE', HouseholdId: 'HH-1', SchoolQuality: 9, ParentIds: '["POP-P"]', Neighborhood: 'Temescal', LifeHistory: 'Y1C1 — [Education] read (good)' });
  // draws (rich band → no dropout roll): band jitter, field roll (parent Healthcare 3 + school Education 1
  // + hood 1.2 Healthcare / 1.2 Food / 0.6 Gov → Healthcare below ≈.6), income, employer
  let ctx = mkCtx([parent, kid], [0.5, 0.1, 0.5, 0.0]);
  // engine.338: the settlement's key now reads the catalog through the shared catalogRoleKey_ (same fallback as before)
  global.economicParameters_ = () => JSON.parse(R('data/economic_parameters.json'));
  let res = E.settleAdulthood_(ctx, CYCLE, ctx.rng);
  let k = ctx.ledger.rows[1];
  check('settled one, rich band (hh 150k + sq 9 + parent masters)', res.settled === 1 && res.rich === 1);
  check('role = field × band table cell', k[col2('RoleType')] === 'Biotech Lab Assistant', k[col2('RoleType')]);
  check('SkillTags = the field, directly', k[col2('SkillTags')] === 'Healthcare');
  check('[Adulthood] line names the cause', /\[Adulthood\] .* — Biotech Lab Assistant(?: at [^(]+)? \(following Ada into Healthcare\)/.test(k[col2('LifeHistory')]), k[col2('LifeHistory')].split('\n').pop());
  check('employer is IN the field (the clinic, not City Hall / the taqueria)', k[col2('EmployerBizId')] === 'BIZ-1', k[col2('EmployerBizId')]);
  // engine.380 R6 (agy F2/F6): the line names the business that took them on, read from the same Business_Ledger pull
  // as the hire (this ctx has no Phase-1 cache at all), and a rich-band kid never reads "first paycheck in hand"
  check('[Adulthood] names the employer from the hire\'s own read', / — Biotech Lab Assistant at Temescal Clinic \(following Ada into Healthcare\)/.test(k[col2('LifeHistory')]), k[col2('LifeHistory')].split('\n').pop());
  check('econ key set', k[col2('EconomicProfileKey')] === 'Medical Lab Technician');
  // same kid, hood decides (roll lands past parent + school on the Food & Culture slice)
  ctx = mkCtx([parent, kid], [0.5, 0.93, 0.5, 0.0]);
  res = E.settleAdulthood_(ctx, CYCLE, ctx.rng); k = ctx.ledger.rows[1];
  check('hood-decided: Food & Culture rich role + hood clause', k[col2('RoleType')] === 'Pastry Apprentice' && / \(the neighborhood's trade: Food & Culture\)/.test(k[col2('LifeHistory')]), k[col2('RoleType')] + ' | ' + k[col2('LifeHistory')].split('\n').pop());
  check('field-role econ key from the field table', k[col2('EconomicProfileKey')] === 'Pastry Chef');
  check('hood-decided kid hires into the field (the taqueria)', k[col2('EmployerBizId')] === 'BIZ-2', k[col2('EmployerBizId')]);
  // orphan in a hood with no businesses and no school lines → legacy band draw, tag from the role, no clause
  const orphan = row2({ POPID: 'POP-O', First: 'Ori', Last: 'Lee', BirthYear: SIM_YEAR - 18, Status: 'active', ClockMode: 'ENGINE', Neighborhood: 'Nowhere', LifeHistory: '' });
  sheets.Business_Ledger = [['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count']];
  ctx = mkCtx([orphan], [0.5, 0.9, 0.1, 0.5, 0.0]);
  res = E.settleAdulthood_(ctx, CYCLE, ctx.rng); k = ctx.ledger.rows[0];
  check('no source → legacy band role, no clause', res.settled === 1 && k[col2('RoleType')] !== '' && !/following|school years|neighborhood's trade/.test(k[col2('LifeHistory')]), k[col2('LifeHistory')].split('\n').pop());
  check('legacy tag still stamped from the role', k[col2('SkillTags')] !== '');
  // engine.390 (U4): no tracked opening -> the 18-year-old starts Unemployed on the benefit off the pay just priced
  check('engine.390: no seat -> Status Unemployed, LastPay the priced pay, the benefit 40% of it, the marker this Cycle, counted',
    k[col2('Status')] === 'Unemployed' && Number(k[col2('LastPay')]) > 0 && Number(k[col2('Income')]) === Math.round(Number(k[col2('LastPay')]) * 0.40) &&
    Number(k[col2('UnemployedSinceCycle')]) === CYCLE && res.unemployed === 1 && k[col2('EmployerBizId')] === '',
    [k[col2('Status')], k[col2('Income')], k[col2('LastPay')], k[col2('UnemployedSinceCycle')], res.unemployed].join('/'));
  delete global.sectorCategory_; delete global.deriveDebtLevel_; delete global.deriveNetWorth_;
}

console.log('\n9. engine.144 loop 4 — youth texture, the minors\' whole texture (S411):');
{
  global.getCitizenDialBands_ = () => null;
  global.inWorldStamp_ = () => 'Y3C4';
  const intents = [];
  global.queueAppendIntent_ = (ctx, tab, row) => intents.push({ tab, row });
  const Y = new Function(CAL + R('utilities/workLines.js') + R('utilities/unemployment.js') /* engine.390 */ + R('phase05-citizens/runYouthEngine.js') + '\nreturn { runYouthEngine_, getNamedYouth_, selectYouthEventType_, pickYouthEvent_, YOUTH_TEXTURE_POOLS, YOUTH_TYPE_ORDER, YOUTH_DIAL_TAG, youthStage_ };')();
  const mul = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const YH = ['POPID', 'First', 'Last', 'BirthYear', 'Status', 'ClockMode', 'Neighborhood', 'LifeHistory', 'LastUpdated', 'DialState'];
  const yrow = (pop, by, hood) => { const r = YH.map(() => ''); r[0] = pop; r[1] = pop; r[2] = 'T'; r[3] = by; r[4] = 'active'; r[5] = 'ENGINE'; r[6] = hood || 'Temescal'; return r; };
  const yctx = (rows, seed, month) => ({ ss: { getSheetByName() { return null; } }, rng: mul(seed), now: 'now',
    summary: { simYear: 2042, simMonth: month || 1, season: 'winter', absoluteCycle: 108, cycleRef: 'Y3C4', crimeMetrics: {} }, ledger: { headers: YH.slice(), rows: rows.map(r => r.slice()), dirty: false } });
  // vocabulary shape
  const dialOk = Y.YOUTH_TYPE_ORDER.concat(['resilience', 'safety_awareness']).every(t => Y.YOUTH_DIAL_TAG[t]);
  check('every emitted type has a YOUTH_DIAL_TAG route (no silent Education default)', dialOk);
  const allLines = [].concat(...Object.values(Y.YOUTH_TEXTURE_POOLS).map(st => [].concat(...Object.values(st))));
  check('pools carry no real school/team/org names', !/Oakland Unified|OUSD|Skyline|Warriors|Raiders|Athletics|Golden State/.test(allLines.join('\n')) && allLines.length > 90, String(allLines.length));
  check('the four GCE child/teen lines relocated here', ['turned the walk home from school into an expedition', 'built something out of nothing on the living-room floor and defended it fiercely', 'rewrote a text three times before sending it', 'stayed out until the exact minute of curfew, not one minute past'].every(l => allLines.includes(l)));
  const gce = R('phase05-citizens/generateCitizensEvents.js');
  check('…and gone from generateCitizensEvents agePoolFor_', !/turned the walk home from school/.test(gce) && /ageGroup === "child" \|\| ageGroup === "teen"\) return \[\]/.test(gce));
  // age from the calendar year, BirthYear first
  const named = Y.getNamedYouth_(yctx([yrow('P5', 2037), yrow('P4', 2038), yrow('P17', 2025), yrow('P18', 2024), yrow('P30', 2012)], 1));
  const ids = named.map(n => n.id + ':' + n.age).join(',');
  check('getNamedYouth_ reads simYear 2042 (2037-born is 5, in; 2038-born is 4, out; 2024-born is 18, still in the 5–22 window)', ids === 'P5:5,P17:17,P18:18', ids);
  // engine.353 (builder 2026-11-20: "Game clock is the filter") — a GAME-clock row never draws school life
  const gameRow = (pop, by) => { const r = yrow(pop, by); r[5] = 'GAME'; return r; };
  const named353 = Y.getNamedYouth_(yctx([gameRow('G22', 2020), gameRow('G16', 2026), yrow('E22', 2020), yrow('E16', 2026)], 1)).map(n => n.id).join(',');
  check('engine.353: GAME-clock 22- and 16-year-olds are out; ENGINE-clock rows of the same ages stay in', named353 === 'E22,E16', named353);
  // the texture pass
  let hit5to17 = 0, trials = 0, lineTeen = '', lineChild = '', under5 = 0, adult = 0, suffix = 0, bareEdu = 0;
  for (let i = 0; i < 300; i++) {
    const rows = [yrow('K3', 2039), yrow('K8', 2034), yrow('K15', 2027), yrow('A30', 2012)];
    const ctx = yctx(rows, i + 11, 1);
    Y.runYouthEngine_(ctx);
    const L = (r) => String(ctx.ledger.rows[r][YH.indexOf('LifeHistory')] || '');
    if (L(0)) under5++; if (L(3)) adult++;
    for (const r of [1, 2]) { trials++; if (L(r)) { hit5to17++; if (/\(participated\)|\(recognized\)|\(completed\)/.test(L(r))) suffix++; } }
    if (/\[(Education|Cultural|Community|Graduation|Stabilized|Personal|Team|Civic|Neighborhood)\]/.test(L(1) + L(2))) bareEdu++;
    if (!lineChild && L(1)) lineChild = L(1).split('\n')[0]; if (!lineTeen && L(2)) lineTeen = L(2).split('\n')[0];
  }
  const rate = hit5to17 / trials;
  check('minors 5–17 draw texture at the adults\' rate (0.5–0.85 in January)', rate > 0.5 && rate < 0.85, rate.toFixed(3));
  check('under-five draws nothing; a 30-year-old draws nothing here', under5 === 0 && adult === 0, under5 + '/' + adult);
  check('no "(participated)" suffix on any line', suffix === 0, String(suffix));
  check('no bare-kind line on a minor in 300 runs — and no texture line stamped [Graduation] or [Stabilized] (engine.350)', bareEdu === 0, String(bareEdu));
  // engine.299: Team / Civic / Neighborhood alone map to {}, so the youth line carries its graded form (Team-Fandom-Up-S …).
  // engine.350: every youth kind — a line is written under the dial it moves, never a bare kind; coming-of-age
  // and hard-week lines are Personal, not [Graduation] / [Stabilized].
  check('lines are stamped with a routable dial tag', /^Y3C4 — \[(Education|Team|Civic|Neighborhood|Cultural|Community|Personal)-[A-Z][a-z]+-(Up|Down)-S\] /.test(lineChild) && /^Y3C4 — \[/.test(lineTeen), lineChild + ' | ' + lineTeen);
  const tex = intents.filter(x => x.tab === 'LifeHistory_Log' && /\|texture$/.test(x.row[3]));
  const ev = intents.filter(x => x.tab === 'LifeHistory_Log' && !/\|texture$/.test(x.row[3]));
  check('log rows: texture layer carries the |texture token; event layer does not', tex.length > 0 && ev.length > 0 && tex.every(x => /^\w[\w -]*\|youth-[a-z_]+\|texture$/.test(x.row[3])), tex.length + '/' + ev.length);
  check('S.youthTexture reports cohort + generated', (() => { const c = yctx([yrow('K8', 2034)], 5, 1); Y.runYouthEngine_(c); return c.summary.youthTexture && c.summary.youthTexture.cohort === 1 && typeof c.summary.youthTexture.generated === 'number'; })());
  // calendar pulls the type mix; summer cuts academic
  const typeShare = (month, age, type) => { let n = 0; const rng = mul(3); for (let i = 0; i < 2000; i++) if (Y.selectYouthEventType_(age, month, rng) === type) n++; return n / 2000; };
  check('summer (month 7) pulls academic down for a 10-year-old', typeShare(7, 10, 'academic') < typeShare(1, 10, 'academic') * 0.6, typeShare(7, 10, 'academic').toFixed(2) + ' vs ' + typeShare(1, 10, 'academic').toFixed(2));
  check('graduation month (6) pulls coming_of_age up for a 17-year-old, not a 9-year-old', typeShare(6, 17, 'coming_of_age') > 0.15 && typeShare(6, 9, 'coming_of_age') === 0, typeShare(6, 17, 'coming_of_age').toFixed(2));
  // determinism
  const run = (seed) => { const c = yctx([yrow('K8', 2034), yrow('K15', 2027)], seed, 4); Y.runYouthEngine_(c); return c.ledger.rows.map(r => r[YH.indexOf('LifeHistory')]).join('||'); };
  check('deterministic under the same rng', run(42) === run(42) && run(42) !== run(43));
  delete global.getCitizenDialBands_; delete global.inWorldStamp_; delete global.queueAppendIntent_;
}

console.log('\n12. one year formula (engine.148, backlog 7):');
{
  const C = new Function(CAL + '\nreturn { simYearFromCycle_, simYearOf_ };')();
  const calendar = (cycle) => 2040 + (Math.ceil(cycle / 52) - 1);   // Phase1-Calendar arithmetic, advanceSimulationCalendar.js
  const oldFloor = (cycle) => 2040 + Math.floor(cycle / 52);          // the retired per-site formula
  check('helper == calendar at 1, 52, 53, 104, 105, 156, 157', [1, 52, 53, 104, 105, 156, 157].every(c => C.simYearFromCycle_(c) === calendar(c)));
  check('cycles 1-52 → 2040, 53-104 → 2041, 105-156 → 2042', C.simYearFromCycle_(1) === 2040 && C.simYearFromCycle_(52) === 2040 && C.simYearFromCycle_(53) === 2041 && C.simYearFromCycle_(104) === 2041 && C.simYearFromCycle_(105) === 2042 && C.simYearFromCycle_(156) === 2042);
  check('the retired formula disagreed on exactly the last cycle of each year', oldFloor(104) !== calendar(104) && oldFloor(52) !== calendar(52) && oldFloor(105) === calendar(105) && oldFloor(103) === calendar(103));
  check('simYearOf_ reads the calendar first', C.simYearOf_({ summary: { simYear: 2042, cycleId: 52 } }, 52) === 2042);
  check('simYearOf_ derives from the cycle when the calendar has not run', C.simYearOf_({ summary: {} }, 104) === 2041 && C.simYearOf_({ summary: { cycleId: 105 } }) === 2042 && C.simYearOf_({ config: { cycleCount: 156 } }) === 2042);
  check('no engine file re-derives the year itself', !fs.readdirSync(path.resolve(__dirname, '..')).filter(d => /^phase/.test(d)).some(d => fs.readdirSync(path.resolve(__dirname, '..', d)).filter(x => /\.js$/.test(x) && x !== 'advanceSimulationCalendar.js').some(x => /2040 \+ (Math\.floor|\()/.test(fs.readFileSync(path.resolve(__dirname, '..', d, x), 'utf8')))));
}

console.log('\n13. the child\'s own school score (engine.396 Task 1):');
{
  const sheetOf = (tabs) => ({ getSheetByName(n) { return tabs[n] ? { getDataRange() { return { getValues() { return tabs[n].map(r => r.slice()); } }; } } : null; } });
  const DEMO = [['Neighborhood', 'SchoolQualityIndex'], ['Temescal', 7.25], ['Rockridge', 8.5]];
  const HH_NO_COL = [['HouseholdId', 'HouseholdIncome', 'Status'], ['HH-1', 90000, 'active'], ['HH-2', 300000, 'active']];
  const HH_PATH = [['HouseholdId', 'HouseholdIncome', 'Status', 'SchoolPath'], ['HH-1', 90000, 'active', ''], ['HH-2', 300000, 'active', 'private']];
  const rowsOf = () => [
    kid(10, 'Elementary', { POPID: 'POP-PUB', HouseholdId: 'HH-1', SchoolQuality: 3 }),
    kid(10, 'Elementary', { POPID: 'POP-PRI', HouseholdId: 'HH-2', Neighborhood: 'Rockridge', SchoolQuality: 3 }),
    kid(3, 'Pre-K', { POPID: 'POP-TOT', HouseholdId: 'HH-2', Neighborhood: 'Rockridge', SchoolQuality: 3 }),
    kid(16, 'High School', { POPID: 'POP-GAME', HouseholdId: 'HH-2', Neighborhood: 'Rockridge', ClockMode: 'GAME', EconomicProfileKey: 'SPORTS_OVERRIDE', SchoolQuality: 6.85, EducationLevel: 'associates' }),
    kid(16, 'High School', { POPID: 'POP-KEY', HouseholdId: 'HH-1', ClockMode: 'ENGINE', EconomicProfileKey: 'SPORTS_OVERRIDE', SchoolQuality: 4 }),
    kid(30, 'bachelors', { POPID: 'POP-ADULT', HouseholdId: 'HH-2', SchoolQuality: 5 }),
    kid(9, 'Elementary', { POPID: 'POP-NOHH', HouseholdId: '', SchoolQuality: 2 })
  ];
  const run = (hh, cfg) => {
    const ctx = ctxOf(rowsOf()); ctx.ss = sheetOf({ Neighborhood_Demographics: DEMO, Household_Ledger: hh });
    if (cfg) ctx.config = Object.assign({}, ctx.config, cfg);
    const set = E.updateMinorSchoolQuality_(ctx.ss, ctx, CYCLE);
    const by = {}; ctx.ledger.rows.forEach(r => { by[r[col('POPID')]] = r[col('SchoolQuality')]; });
    return { set, by };
  };
  const a = run(HH_NO_COL);
  check('no SchoolPath column = today: both household children read their hood', a.by['POP-PUB'] === 7.25 && a.by['POP-PRI'] === 8.5 && a.by['POP-TOT'] === 8.5, JSON.stringify(a.by));
  check('a GAME-clock minor keeps the cell they hold', a.by['POP-GAME'] === 6.85, String(a.by['POP-GAME']));
  check('a SPORTS_OVERRIDE minor on any clock keeps the cell they hold', a.by['POP-KEY'] === 4, String(a.by['POP-KEY']));
  check('adults and household-less children untouched; count = rows moved', a.by['POP-ADULT'] === 5 && a.by['POP-NOHH'] === 2 && a.set === 3, a.set + ' ' + JSON.stringify(a.by));
  const b = run(HH_PATH);
  check('private household: the child 5–17 reads privateSchoolQuality', b.by['POP-PRI'] === 10, String(b.by['POP-PRI']));
  check('private household: a child under 5 reads the hood', b.by['POP-TOT'] === 8.5, String(b.by['POP-TOT']));
  check('a public child in the same city reads the hood', b.by['POP-PUB'] === 7.25, String(b.by['POP-PUB']));
  check('private does not reach the athlete in that household', b.by['POP-GAME'] === 6.85);
  const c = run(HH_PATH, { privateSchoolQuality: 9 });
  check('the dial steers: private at 9', c.by['POP-PRI'] === 9, String(c.by['POP-PRI']));
  const off = run(HH_PATH, { privateSchoolYearlyCost: 0 });
  check('the private bill off: a marked household reads as public (nobody is paying)', off.by['POP-PRI'] !== 10 && off.by['POP-PRI'] === off.by['POP-TOT'], String(off.by['POP-PRI']));
  const noHHTab = (() => { const ctx = ctxOf(rowsOf()); ctx.ss = sheetOf({ Neighborhood_Demographics: DEMO }); E.updateMinorSchoolQuality_(ctx.ss, ctx, CYCLE); return ctx.ledger.rows[1][col('SchoolQuality')]; })();
  check('no Household_Ledger tab = public, no throw', noHHTab === 8.5, String(noHHTab));
  const hLine = global.heritageRank_; global.heritageRank_ = () => 1;
  const hctx = ctxOf(rowsOf()); hctx.ss = sheetOf({ Neighborhood_Demographics: DEMO, Household_Ledger: HH_PATH });
  hctx.summary.heritage = { lineByPop: { 'POP-PUB': { tier: 'Established' }, 'POP-PRI': { tier: 'Established' } } };
  E.updateMinorSchoolQuality_(hctx.ss, hctx, CYCLE); global.heritageRank_ = hLine;
  check('heritage still lifts the public child by 1; the private number is the dial', hctx.ledger.rows[0][col('SchoolQuality')] === 8.25 && hctx.ledger.rows[1][col('SchoolQuality')] === 10);

  const throwsNamed = (fn, key) => { try { fn(); return false; } catch (e) { return /engine\.396/.test(e.message) && e.message.indexOf(key) >= 0; } };
  for (const bad of [undefined, '', '   ', 'x', 0, 11, true]) {
    check('privateSchoolQuality ' + JSON.stringify(bad) + ' stops the stamp by name', throwsNamed(() => run(HH_NO_COL, { privateSchoolQuality: bad }), 'privateSchoolQuality'));
  }
  // the settlement reads all five on a Cycle nobody turns 18 (eager) — each missing one stops it by name
  for (const key of ['settleHouseholdTwoAt', 'settleHouseholdOneAt', 'settleSchoolTwoAt', 'settleSchoolOneAt', 'settleRoughDropoutShare']) {
    check(key + ' missing stops the settlement by name, with no 18-year-old on the ledger', throwsNamed(() => {
      const ctx = ctxOf([kid(10, 'Elementary')]); ctx.config = Object.assign({}, ctx.config); delete ctx.config[key];
      ctx.ledger.headers = ctx.ledger.headers.concat([]); E.settleAdulthood_(ctx, CYCLE, ctx.rng);
    }, key));
  }
  check('graduationFourYearAt missing / blank / out of range stops by name', [undefined, '', ' ', 12, -1, 'x'].every(bad => throwsNamed(() => G.graduationFourYearAt_({ config: { graduationFourYearAt: bad } }), 'graduationFourYearAt')));
  check('graduationFourYearAt 0 and 11 are values, not missing', G.graduationFourYearAt_({ config: { graduationFourYearAt: 0 } }) === 0 && G.graduationFourYearAt_({ config: { graduationFourYearAt: 11 } }) === 11);
  global.getGriefConfig_ = () => ({}); // utilities/compressLifeHistory.js, not loaded here
  check('the generational engine reads the line before any row (a fire without it throws by name)', throwsNamed(() => G.runGenerationalEngine_({ ledger: { headers: [], rows: [] }, summary: {}, config: {} }), 'graduationFourYearAt'));
  delete global.getGriefConfig_;
  check('graduationCredential_ has no default line: a call without it throws', (() => { try { G.graduationCredential_('hs-diploma', 9, ''); return false; } catch (e) { return /fourYearAt required/.test(e.message); } })());
  check('the graduation line steers: SQ 7 at line 7 -> bachelors; SQ 9 at line 11 -> associates', G.graduationCredential_('hs-diploma', 7, '', 7) === 'bachelors' && G.graduationCredential_('hs-diploma', 9, '', 11) === 'associates');

  // the birthday bands steer — and at the seeds the draw is the one the code carried (block 8's end-to-end run)
  global.sectorCategory_ = () => 'Small Business'; global.deriveDebtLevel_ = () => 'low'; global.deriveNetWorth_ = () => 1000;
  global.economicParameters_ = () => JSON.parse(R('data/economic_parameters.json'));
  const H3 = H.concat(['ParentIds', 'SkillTags', 'EmployerBizId', 'DebtLevel', 'NetWorth', 'UnemployedSinceCycle', 'LastPay']); // engine.390 columns (a no-room settle starts Unemployed)
  const r3 = (o) => { const r = H3.map(() => ''); Object.keys(o).forEach(k => { r[H3.indexOf(k)] = o[k]; }); return r; };
  const settle = (cfg, sq, inc) => {
    const tabs = { Household_Ledger: [['HouseholdId', 'HouseholdIncome', 'Status'], ['HH-1', inc, 'active']] };
    const ctx = { ledger: { headers: H3.slice(), rows: [r3({ POPID: 'POP-18', First: 'A', Last: 'B', BirthYear: SIM_YEAR - 18, Status: 'active', ClockMode: 'ENGINE', HouseholdId: 'HH-1', SchoolQuality: sq, Neighborhood: 'Temescal', LifeHistory: 'x' })], dirty: false },
      summary: { cycleId: CYCLE }, config: Object.assign({ cycleCount: CYCLE, unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0, unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058' /* engine.390 dials */ }, DIALS, cfg || {}), rng: () => 0, now: 'now', ss: sheetOf(tabs) };
    return E.settleAdulthood_(ctx, CYCLE, ctx.rng);
  };
  const s0 = settle(null, 7, 100000), s1 = settle({ settleSchoolTwoAt: 7, settleHouseholdTwoAt: 100000, settleSchoolOneAt: 5 }, 7, 100000);
  check('seeds: hh 100k (+1) + sq 7 (+1) = solid', s0.solid === 1 && s0.rich === 0, JSON.stringify(s0));
  check('moved lines: the same child scores 4 (+2, +2) — still solid, and 5 with a parent would be rich', s1.solid === 1, JSON.stringify(s1));
  const s2 = settle({ settleSchoolOneAt: 11, settleSchoolTwoAt: 11, settleHouseholdOneAt: 10000000, settleHouseholdTwoAt: 10000000 }, 7, 100000);
  check('lines out of reach: the same child draws rough', s2.rough === 1, JSON.stringify(s2));
  const drop = (share) => { const tabs = { Household_Ledger: [['HouseholdId', 'HouseholdIncome', 'Status'], ['HH-1', 0, 'active']] };
    const ctx = { ledger: { headers: H3.slice(), rows: [r3({ POPID: 'POP-18', First: 'A', Last: 'B', BirthYear: SIM_YEAR - 18, Status: 'active', ClockMode: 'ENGINE', HouseholdId: 'HH-1', SchoolQuality: 1, Neighborhood: 'Temescal', LifeHistory: 'x' })], dirty: false },
      summary: { cycleId: CYCLE }, config: Object.assign({ cycleCount: CYCLE, unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0, unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058' /* engine.390 dials */ }, DIALS, { settleRoughDropoutShare: share }), rng: () => 0.1, now: 'now', ss: sheetOf(tabs) };
    E.settleAdulthood_(ctx, CYCLE, ctx.rng); return ctx.ledger.rows[0][H3.indexOf('EducationLevel')]; };
  check('dropout coin at the seed 0.15 (roll .1) -> hs-dropout; at 0 -> hs-diploma', drop(0.15) === 'hs-dropout' && drop(0) === 'hs-diploma', drop(0.15) + ' / ' + drop(0));

  delete global.sectorCategory_; delete global.deriveDebtLevel_; delete global.deriveNetWorth_; delete global.economicParameters_;
  // wiring: seeds, ensure and the engine open
  const contract = R('phase01-config/engine94SheetContract.js'), open = R('phase01-config/godWorldEngine2.js');
  const K = new Function(contract + '\nreturn { ENGINE396_CONFIG_SEEDS, inspectEngine94Config_ };')();
  check('the seed list carries exactly the dials the code reads, at the values it carried', JSON.stringify(K.ENGINE396_CONFIG_SEEDS.slice(0, 7).map(x => [x[0], x[1]])) === JSON.stringify(Object.keys(DIALS).filter(k => k !== 'privateSchoolYearlyCost').map(k => [k, DIALS[k]])) && K.ENGINE396_CONFIG_SEEDS.some(x => x[0] === 'privateSchoolYearlyCost' && x[1] === 0));
  const plan = K.inspectEngine94Config_([['Key', 'Value', 'Description']], K.ENGINE396_CONFIG_SEEDS);
  check('an empty World_Config gets every seed row', plan.additions.length === K.ENGINE396_CONFIG_SEEDS.length && plan.additions.length >= 7);
  check('a seeded cell out of range stops the open by name', (() => { try { K.inspectEngine94Config_([['Key', 'Value', 'Description'], ['privateSchoolQuality', 12, '']], K.ENGINE396_CONFIG_SEEDS); return false; } catch (e) { return /privateSchoolQuality/.test(e.message); } })());
  check('the engine open calls the seed', /ensureEngine396Config_\(ss\);/.test(open));
  const src = R('phase05-citizens/educationCareerEngine.js');
  check('no hard-coded band left on the birthday path', !/hhInc >= \d/.test(src) && !/sq >= \d/.test(src) && !/rng\(\) < 0\.15/.test(src));
}

console.log('14. not finishing K–8 — "Hard family times" (engine.396 Task 4):');
{
  const HK = ['POPID', 'First', 'Last', 'BirthYear', 'Status', 'ClockMode', 'EconomicProfileKey', 'HouseholdId', 'Neighborhood', 'DebtLevel', 'SchoolQuality', 'LifeHistory'];
  const rk = (o) => HK.map(k => o[k] === undefined ? '' : o[k]);
  const world = () => [
    rk({ POPID: 'MOM', BirthYear: SIM_YEAR - 40, Status: 'Active', HouseholdId: 'HH-1', Neighborhood: 'Temescal', DebtLevel: 1 }),
    rk({ POPID: 'DAD', BirthYear: SIM_YEAR - 42, Status: 'Active', HouseholdId: 'HH-1', Neighborhood: 'Temescal', DebtLevel: 0 }),
    rk({ POPID: 'KID', BirthYear: SIM_YEAR - 9, Status: 'Active', HouseholdId: 'HH-1', Neighborhood: 'Temescal', SchoolQuality: 7.25, LifeHistory: 'x' }),
    rk({ POPID: 'TEEN', BirthYear: SIM_YEAR - 15, Status: 'Active', HouseholdId: 'HH-1', Neighborhood: 'Temescal', SchoolQuality: 7.25 }),
    rk({ POPID: 'PRO', BirthYear: SIM_YEAR - 12, Status: 'Active', HouseholdId: 'HH-1', Neighborhood: 'Temescal', ClockMode: 'GAME', SchoolQuality: 6 })
  ];
  const book = (noRoll) => { const tabs = { Neighborhood_Demographics: [['Neighborhood', 'SchoolQualityIndex'], ['Temescal', 7.25], ['Rockridge', 8.5]] }; if (!noRoll) tabs.School_Roll = [['POPID', 'Neighborhood', 'HouseholdSeen', 'SeenCycle', 'MissedK8Cycle']]; let writes = 0;
    const tab = (n) => ({ getDataRange() { return { getValues() { let g = tabs[n].map(r => r.slice()); while (g.length > 1 && g[g.length - 1].every(c => c === '')) g.pop(); return g; } }; },
      getRange(r, c, nr, nc) { return { setValues(v) { writes++; for (let i = 0; i < v.length; i++) { while (tabs[n].length < r + i) tabs[n].push([]); for (let j = 0; j < v[i].length; j++) tabs[n][r - 1 + i][c - 1 + j] = v[i][j]; } } }; } });
    return { tabs, writes: () => writes, getSheetByName(n) { return tabs[n] ? tab(n) : null; }, insertSheet(n) { tabs[n] = []; return tab(n); } }; };
  // the Phase-10 executor, in small: an ensure makes the tab with its header, a replace rewrites it whole
  let cur = null, ensures = 0, directWrites = () => cur.writes();
  global.queueEnsureTabIntent_ = () => { ensures++; };
  global.queueReplaceIntent_ = (ctx, tab, rows) => { if (!cur.tabs[tab]) throw new Error('replace on a missing tab: ' + tab); cur.tabs[tab] = rows.map(r => r.slice()); };
  const k8errors = []; global.logEngineError_ = (c, w, e) => k8errors.push(w + ': ' + e.message);
  let draws = 0;
  const fire = (ss, rows, cycle, chance, roll) => { cur = ss; const ctx = { ledger: { headers: HK.slice(), rows, dirty: false }, summary: { cycleId: cycle }, config: Object.assign({ cycleCount: cycle }, DIALS, K8_DIALS, { schoolMissedK8Chance: chance }) };
    const set = E.updateMinorSchoolQuality_(ss, ctx, cycle, () => { draws++; return roll; }); return { ctx, set }; };
  const at = (rows, pop, c) => rows.find(r => r[0] === pop)[HK.indexOf(c)];
  const put = (rows, pop, c, v) => { rows.find(r => r[0] === pop)[HK.indexOf(c)] = v; };
  // chance 0: nothing read, nothing written, no draw, no tab
  let ss = book(true), w = world(); draws = 0;
  fire(ss, w, CYCLE, 0, 0); put(w, 'MOM', 'DebtLevel', 3); fire(ss, w, CYCLE + 1, 0, 0);
  check('chance 0: no tab, no write, no intent, no draw — a hard week moves nothing', !ss.tabs.School_Roll && ss.writes() === 0 && ensures === 0 && draws === 0 && at(w, 'KID', 'SchoolQuality') === 7.25);
  // chance on: the first Cycle only reads
  ss = book(); w = world(); draws = 0;
  fire(ss, w, CYCLE, 1, 0);
  check('first Cycle on a set-up tab: the child 5–13 is read, nobody rolls', ss.tabs.School_Roll.length === 2 && ss.tabs.School_Roll[1][0] === 'KID' && draws === 0 && JSON.parse(ss.tabs.School_Roll[1][2]).MOM === 1);
  check('the phase itself writes no sheet and inserts none and queues no ensure: the roll goes by one replace intent', ss.writes() === 0 && ensures === 0 && !/\.insertSheet\(|\.setValues\(/.test(R('phase05-citizens/educationCareerEngine.js').split('function missedK8Pass_')[1].split('\nfunction ')[0]));
  check('the teen and the athlete are not on the roll', !ss.tabs.School_Roll.some(r => r[0] === 'TEEN' || r[0] === 'PRO'));
  fire(ss, w, CYCLE + 1, 1, 0);
  check('a quiet week: no draw, the reading moves on', draws === 0 && ss.tabs.School_Roll[1][3] === CYCLE + 1 && at(w, 'KID', 'SchoolQuality') === 7.25);
  put(w, 'MOM', 'DebtLevel', 2);
  fire(ss, w, CYCLE + 2, 1, 0);
  check('money trouble (a member\'s DebtLevel rose): one draw; a hit writes the number, the mark and the line', draws === 1 && at(w, 'KID', 'SchoolQuality') === 1 && ss.tabs.School_Roll.find(r => r[0] === 'KID')[4] === CYCLE + 2 && /did not finish the school years — money trouble at home$/.test(at(w, 'KID', 'LifeHistory')));
  put(w, 'KID', 'Neighborhood', 'Rockridge'); put(w, 'KID', 'SchoolQuality', 9);
  fire(ss, w, CYCLE + 3, 1, 0);
  check('the mark is the truth: the cell is put back to the number, never rolled again', draws === 1 && at(w, 'KID', 'SchoolQuality') === 1);
  put(w, 'KID', 'BirthYear', SIM_YEAR - 16); put(w, 'KID', 'HouseholdId', '');
  fire(ss, w, CYCLE + 4, 0, 0);
  check('the mark holds past 13, without a household, with the chance back at 0', at(w, 'KID', 'SchoolQuality') === 1 && ss.tabs.School_Roll.find(r => r[0] === 'KID')[4] === CYCLE + 2);
  { const s0 = book(true), w0 = world(); draws = 0; k8errors.length = 0; fire(s0, w0, CYCLE, 1, 0); put(w0, 'MOM', 'DebtLevel', 4); fire(s0, w0, CYCLE + 1, 1, 0);
    check('chance on with no School_Roll tab: nobody read or rolled, no tab made, Engine_Errors names it each Cycle', !s0.tabs.School_Roll && draws === 0 && at(w0, 'KID', 'SchoolQuality') === 7.25 && k8errors.length === 2 && /School_Roll tab is not on the sheet/.test(k8errors[0])); }
  // each trigger, and the miss
  const trig = (mut, roll) => { const s2 = book(), w2 = world(); draws = 0; fire(s2, w2, CYCLE, 0.3, roll); mut(w2); fire(s2, w2, CYCLE + 1, 0.3, roll); return { s2, w2, d: draws }; };
  let t = trig(x => put(x, 'DAD', 'Status', 'Deceased'), 0.29);
  check('a death in the household: one draw under the chance → missed', t.d === 1 && at(t.w2, 'KID', 'SchoolQuality') === 1 && /a death in the family$/.test(at(t.w2, 'KID', 'LifeHistory')));
  t = trig(x => ['MOM', 'DAD', 'KID', 'TEEN', 'PRO'].forEach(p => put(x, p, 'Neighborhood', 'Rockridge')), 0.29);
  check('a move: one draw → missed', t.d === 1 && at(t.w2, 'KID', 'SchoolQuality') === 1 && /a move in the middle of the year$/.test(at(t.w2, 'KID', 'LifeHistory')));
  t = trig(x => put(x, 'MOM', 'DebtLevel', 2), 0.3);
  check('a draw at the chance or over is a miss of the roll: the child reads the hood, the reading moves on, no mark', t.d === 1 && at(t.w2, 'KID', 'SchoolQuality') === 7.25 && t.s2.tabs.School_Roll[1][4] === '' && JSON.parse(t.s2.tabs.School_Roll[1][2]).MOM === 2);
  t = trig(x => put(x, 'MOM', 'DebtLevel', 0), 0);
  check('a debt that fell is no hard week', t.d === 0);
  t = trig(x => { put(x, 'KID', 'HouseholdId', ''); put(x, 'MOM', 'DebtLevel', 4); }, 0);
  check('a household that broke up this Cycle is still read off last week\'s reading', t.d === 1 && at(t.w2, 'KID', 'SchoolQuality') === 1);
  // a gap in the readings is re-read, never rolled; a re-fired Cycle does not roll twice
  let s3 = book(), w3 = world(); draws = 0; fire(s3, w3, CYCLE, 1, 0); put(w3, 'MOM', 'DebtLevel', 5); fire(s3, w3, CYCLE + 5, 1, 0);
  check('a gap since the last reading: re-read, no draw', draws === 0 && at(w3, 'KID', 'SchoolQuality') === 7.25 && s3.tabs.School_Roll[1][3] === CYCLE + 5);
  s3 = book(); w3 = world(); draws = 0; fire(s3, w3, CYCLE, 1, 0.99 + 1); put(w3, 'MOM', 'DebtLevel', 5); fire(s3, w3, CYCLE + 1, 1, 2); const d1 = draws; fire(s3, w3, CYCLE + 1, 1, 0);
  check('the same Cycle fired again: no second draw', d1 === 1 && draws === 1 && at(w3, 'KID', 'SchoolQuality') === 7.25);
  // a child who ages out leaves the roll; the tab shrinks clean
  s3 = book(); w3 = world(); fire(s3, w3, CYCLE, 1, 0); put(w3, 'KID', 'BirthYear', SIM_YEAR - 14); fire(s3, w3, CYCLE + 1, 1, 0);
  check('past 13 with no mark: off the roll', s3.tabs.School_Roll.length === 1);
  check('the two dials stop the stamp by name when missing', ['schoolMissedK8Quality', 'schoolMissedK8Chance'].every(k => { try { const c = { ledger: { headers: HK.slice(), rows: world(), dirty: false }, summary: { cycleId: CYCLE }, config: Object.assign({ cycleCount: CYCLE }, DIALS, K8_DIALS) }; delete c.config[k]; E.updateMinorSchoolQuality_(book(), c, CYCLE, () => 0); return false; } catch (e) { return /engine\.396/.test(e.message) && e.message.indexOf(k) >= 0; } }));
  delete global.queueEnsureTabIntent_; delete global.queueReplaceIntent_; delete global.logEngineError_;
  check('chance on without the Cycle rng stops by name', (() => { try { const c = { ledger: { headers: HK.slice(), rows: world(), dirty: false }, summary: { cycleId: CYCLE }, config: Object.assign({ cycleCount: CYCLE }, DIALS, K8_DIALS, { schoolMissedK8Chance: 0.5 }) }; E.updateMinorSchoolQuality_(book(), c, CYCLE); return false; } catch (e) { return /needs the Cycle rng/.test(e.message); } })());
}

console.log('\n' + pass + '/' + (pass + fail) + ' passed');
process.exit(fail ? 1 : 0);
