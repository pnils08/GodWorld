#!/usr/bin/env node
'use strict';
// engine.369 Task 3 — the catch-up for citizens already Retired, through the real event engine (runGenerationalEngine_)
// with a die that never fires. Synthetic citizens, a stub LifeHistory_Log; no sheet, no external call.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const H = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'LifeHistory', 'LastUpdated', 'Neighborhood', 'RoleType', 'Income',
  'EconomicProfileKey', 'EmployerBizId', 'FormerEmployerBizId', 'EducationLevel', 'CareerStage', 'YearsInCareer', 'Status',
  'StatusStartCycle', 'BirthYear', 'SkillTags', 'HealthCause', 'TraitProfile', 'DialState', 'CIV (y/n)'];
const ix = n => H.indexOf(n);
const sb = { Logger: { log() {} }, safeRand_: ctx => ctx.rng, Utilities: { formatDate: () => 'synthetic', getUuid: () => 'synthetic' }, Session: { getScriptTimeZone: () => 'UTC' }, pushMissingConfigWarning_: () => {},
  queueBatchAppendIntent_: (ctx, tab, rows) => { ctx.logRows.push(...rows); }, queueCellIntent_: () => {},
  queueAppendIntent_: (ctx, tab, row) => { ctx.logRows.push(row); }, inWorldStamp_: ctx => 'C' + ctx.summary.cycleId,
  ECONOMIC_PARAMETERS: JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economic_parameters.json'), 'utf8')) };
vm.createContext(sb);
for (const f of ['phase01-config/advanceSimulationCalendar.js', 'utilities/citizenDerivation.js', 'phase05-citizens/educationCareerEngine.js',
  'phase05-citizens/runCivicRoleEngine.js', 'phase05-citizens/runCareerEngine.js', 'utilities/cycleModes.js', 'phase05-citizens/runHouseholdEngine.js', 'utilities/compressLifeHistory.js', 'phase05-citizens/judicialLifecycle.js',
  'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js', 'phase01-config/engine94SheetContract.js',
  'utilities/citizenMemory.js', 'utilities/citizenDialMap.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });

const AT = 8121;
const BASE = { First: 'Synthetic', Tier: 4, ClockMode: 'ENGINE', LifeHistory: '', LastUpdated: '', Neighborhood: 'SYNTHETIC_TEST_HOOD',
  Income: 0, EconomicProfileKey: '', EmployerBizId: '', FormerEmployerBizId: '', EducationLevel: '', CareerStage: 'retired', YearsInCareer: 40,
  Status: 'Retired', StatusStartCycle: '', SkillTags: '', HealthCause: '', TraitProfile: '', DialState: '', 'CIV (y/n)': 'n' };
const PEOPLE = [
  { POPID: 'SYN-A', Last: 'Zero', RoleType: 'Electrician', EmployerBizId: 'BIZ-SYN1' },                                       // the 31-type: Income 0, no line
  { POPID: 'SYN-B', Last: 'Paid', RoleType: 'Community Organizer', Income: 61344, EmployerBizId: 'BIZ-SYN2', LifeHistory: 'C119 — [Retirement] transitioned into retirement' }, // Simone
  { POPID: 'SYN-C', Last: 'Logged', RoleType: 'Boutique Owner', Income: 65180, EmployerBizId: 'SELF_EMPLOYED' },          // Inga: line on the log only
  { POPID: 'SYN-K', Last: 'Kept', Tier: 2, RoleType: 'Retired former As / Synthetic Burgers', Income: 243121, EmployerBizId: 'BIZ-SYN3' }, // keep list
  { POPID: 'SYN-T', Last: 'Star', Tier: 2, RoleType: 'Server', Income: 38788, EmployerBizId: 'BIZ-SYN4' },               // Tier 2: pay untouched
  { POPID: 'SYN-M', Last: 'Minted', RoleType: 'Retired Plumber', Income: 30000 },                                          // a Cut 3 mint: line only
  { POPID: 'SYN-U', Last: 'Unplaced', RoleType: 'Retired', EmployerBizId: 'BIZ-SYN5' },                                    // unpriceable, no skills
  { POPID: 'SYN-S', Last: 'Skilled', RoleType: 'Retired', EmployerBizId: 'BIZ-SYN6', SkillTags: 'Education' },             // priced by skills
  { POPID: 'SYN-G', Last: 'Game', ClockMode: 'GAME', RoleType: 'Pitcher', EmployerBizId: 'BIZ-SYN7' },                    // sports: pay untouched
  { POPID: 'SYN-V', Last: 'Media', ClockMode: 'CIVIC', RoleType: 'Bus Operator', Income: 50000, EmployerBizId: 'BIZ-SYN8' }, // 60% share
  { POPID: 'SYN-R', Last: 'Archived', RoleType: 'Carpet Installer', EmployerBizId: 'BIZ-SYN10' },                      // line only on LifeHistory_Archive
  { POPID: 'SYN-Q', Last: 'Staged', RoleType: 'Muralist', CareerStage: 'senior', EmployerBizId: 'SELF_EMPLOYED' },       // stage not yet 'retired'
  { POPID: 'SYN-X', Last: 'Active', Status: 'Active', CareerStage: 'senior', RoleType: 'Plumber', Income: 70000, EmployerBizId: 'BIZ-SYN9' }
];
const ARCHIVE = [['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle'], ['Y2C40', 'SYN-R', '', 'Retirement', 'stepped back from professional life', '', 92]];
const LOG = [['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle'], ['Y3C4', 'SYN-C', '', 'Retirement', 'announced their retirement', '', 108],
  ['Y3C4', 'SYN-A', '', 'Retirement-Sports', 'texture, not a milestone', '', 108]];
const tab = (ctx, T) => ({ getLastRow: () => T.length, getLastColumn: () => T[0].length,
  getRange: (r, c, nr, nc) => { ctx.logReads++; return { getValues: () => T.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }; } });
function make(cycle, cfg, rows, noArchive) {
  let rngCalls = 0;
  const ctx = { config: Object.assign({ cycleCount: cycle, griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.8,
    griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35, judicialDismissAfterCycles: 3,
    pensionShare: 0.40, pensionShareMediaCivic: 0.60, retireeCatchUpCycle: AT, retireeKeepsJob: 'SYN-K', graduationFourYearAt: 8 }, cfg || {}),
    summary: { cycleId: cycle }, now: 'synthetic', rng: () => { rngCalls++; return 0.999; }, logRows: [], logReads: 0,
    ss: { getSheetByName: n => n === 'LifeHistory_Log' ? tab(ctx, LOG) : (n === 'LifeHistory_Archive' && !noArchive) ? tab(ctx, ARCHIVE) : null } };
  ctx.ledger = { headers: H.slice(), rows: rows || PEOPLE.map(p => { const v = Object.assign({}, BASE, { BirthYear: sb.simYearOf_(ctx, cycle) - 72 }, p); return H.map(n => v[n]); }), dirty: false };
  ctx.cache = { getData: n => n === 'Hospital_Ledger' ? { exists: true, values: [['AdmissionId', 'POPID', 'Name', 'Neighborhood', 'Cause', 'AdmitCycle',
    'StatusNow', 'LastTransitionCycle', 'DischargeCycle', 'Outcome', 'CyclesInCare', 'IntakeType', 'SourceSystem', 'SourceEventId', 'TransferFromId', 'PriorStatus']] }
    : n === 'Judicial_Ledger' ? { exists: true, values: [sb.JUDICIAL_CASE_FIELDS_.slice()] } : { exists: false, values: [] } };
  ctx.rngCount = () => rngCalls;
  return ctx;
}
const run = ctx => { delete ctx._rng; sb.runGenerationalEngine_(ctx); return ctx; };
const get = (ctx, pop) => { const r = ctx.ledger.rows.find(x => x[0] === pop); const o = {}; H.forEach((h, i) => { o[h] = r[i]; }); return o; };
const before = make(AT); const B = {}; PEOPLE.forEach(p => { B[p.POPID] = get(before, p.POPID); });
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) { pass++; console.log('ok ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); } };
const linesFor = (ctx, pop) => (String(get(ctx, pop).LifeHistory).match(/\[Retired\]/g) || []).length;

// ── the catch-up Cycle ──
const c1 = run(make(AT));
const A = get(c1, 'SYN-A');
const priceA = Math.round(sb.jobReferencePay_('Electrician', '', 'senior', 'SYN-A', sb.payProfileFromRow_(H, before.ledger.rows[0], null)) * 0.4);
check('A: one quiet line in the cell, worded from the old title', /— \[Retired\] Retired from Electrician, some time back\.$/.test(A.LifeHistory) && linesFor(c1, 'SYN-A') === 1, A.LifeHistory);
check('A: the line is on the log under the quiet tag', c1.logRows.some(r => r[1] === 'SYN-A' && r[3] === 'Retired' && r[4] === 'Retired from Electrician, some time back.'));
check('A: a piped sports tag on the log is not a retirement line (A still gets one)', linesFor(c1, 'SYN-A') === 1);
check('A: employer to former, blanked', A.FormerEmployerBizId === 'BIZ-SYN1' && A.EmployerBizId === '');
check('A: title "Retired Electrician"', A.RoleType === 'Retired Electrician');
check('A: pension = the old title\'s going rate on the row\'s profile x 0.40', priceA > 0 && A.Income === priceA, [A.Income, priceA]);
const Bp = get(c1, 'SYN-B');
check('B (Simone): has [Retirement], so no new line', linesFor(c1, 'SYN-B') === 0);
check('B: pension = 40% of last pay', Bp.Income === Math.round(61344 * 0.4), Bp.Income);
check('B: employer to former, title prefixed', Bp.FormerEmployerBizId === 'BIZ-SYN2' && Bp.EmployerBizId === '' && Bp.RoleType === 'Retired Community Organizer');
const C = get(c1, 'SYN-C');
check('C (Inga): line on the log only — no new line', linesFor(c1, 'SYN-C') === 0, C.LifeHistory);
check('C: SELF_EMPLOYED moves to former; pension 40% of last pay', C.FormerEmployerBizId === 'SELF_EMPLOYED' && C.EmployerBizId === '' && C.Income === Math.round(65180 * 0.4));
const K = get(c1, 'SYN-K');
check('K (keep list): employer and title kept, pay untouched', K.EmployerBizId === 'BIZ-SYN3' && K.FormerEmployerBizId === '' && K.RoleType === B['SYN-K'].RoleType && K.Income === 243121);
check('K: still gets the one line (it had none), title prefix stripped in the wording', linesFor(c1, 'SYN-K') === 1 && /Retired from As \/ Synthetic Burgers, some time back\./.test(K.LifeHistory), K.LifeHistory);
const T = get(c1, 'SYN-T');
check('T (Tier 2): pay untouched, employer and title move', T.Income === 38788 && T.FormerEmployerBizId === 'BIZ-SYN4' && T.RoleType === 'Retired Server');
const M = get(c1, 'SYN-M');
check('M (minted retiree): one line, nothing else moves', linesFor(c1, 'SYN-M') === 1 && M.Income === 30000 && M.EmployerBizId === '' && M.FormerEmployerBizId === '' && M.RoleType === 'Retired Plumber');
const U = get(c1, 'SYN-U');
check('U (bare "Retired", no skills): unpriceable stays 0; line reads "Retired some time back."', U.Income === 0 && /\[Retired\] Retired some time back\.$/.test(U.LifeHistory) && U.RoleType === 'Retired', U);
const S = get(c1, 'SYN-S');
const priceS = sb.jobReferencePay_('', 'Education', 'senior', 'SYN-S', sb.payProfileFromRow_(H, before.ledger.rows[7], null));
check('S (bare "Retired", skill tag): priced by the skills fallback', priceS > 0 && S.Income === Math.round(priceS * 0.4), [S.Income, priceS]);
const G = get(c1, 'SYN-G');
check('G (GAME clock): pay untouched at 0, employer moves', G.Income === 0 && G.FormerEmployerBizId === 'BIZ-SYN7');
const V = get(c1, 'SYN-V');
check('V (CIVIC clock): 60% of last pay', V.Income === 30000, V.Income);
const X = get(c1, 'SYN-X');
check('X (Active): untouched', JSON.stringify(X) === JSON.stringify(B['SYN-X']));
check('the summary counts', JSON.stringify(c1.summary.retireeCatchUp) === JSON.stringify({ retired: 12, lines: 9, employers: 10, titles: 8, pensions: 7, kept: 1, archiveRead: true }), c1.summary.retireeCatchUp);
check('no catch-up line reaches the Cycle\'s event list (media)', !(c1.summary.generationalEvents || []).some(e => e.tag === 'Retired'));
check('the ledger is marked dirty', c1.ledger.dirty === true);
check('log and archive read once each', c1.logReads === 4, c1.logReads); // header row + the columns, per tab
const R = get(c1, 'SYN-R');
check('R: a retirement line only on LifeHistory_Archive counts — no new line; the cells still move', linesFor(c1, 'SYN-R') === 0 && R.FormerEmployerBizId === 'BIZ-SYN10' && R.RoleType === 'Retired Carpet Installer' && R.Income > 0, R);
const Q = get(c1, 'SYN-Q');
check('Q: a Retired row staged senior is set to stage retired', B['SYN-Q'].CareerStage === 'senior' && Q.CareerStage === 'retired', Q.CareerStage);
const na = run(make(AT, null, null, true));
check('no archive tab yet: the pass runs on the log alone and says so', na.summary.retireeCatchUp.archiveRead === false && linesFor(na, 'SYN-R') === 1 && na.summary.retireeCatchUp.lines === 10, na.summary.retireeCatchUp);
const multi = run(make(AT, { retireeKeepsJob: 'SYN-T , SYN-K,SYN-V' }));
check('a keep list of three, spaced: all three keep employer and title', ['SYN-T', 'SYN-K', 'SYN-V'].every(p => get(multi, p).EmployerBizId === B[p].EmployerBizId && get(multi, p).RoleType === B[p].RoleType) && multi.summary.retireeCatchUp.kept === 3);
const bad = [['Key', 'Value', 'Description'], ['retireeKeepsJob', 'Bubic and Rushing', '']];
check('the contract stops a keep list that is not POPIDs', (() => { try { sb.inspectEngine94Config_(bad, sb.ENGINE369_CONFIG_SEEDS); return false; } catch (e) { return /retireeKeepsJob/.test(e.message); } })());

// ── draws nothing from the shared stream ──
const off = run(make(AT, { retireeCatchUpCycle: 0 }));
check('the catch-up draws nothing from ctx.rng', off.rngCount() === c1.rngCount(), [off.rngCount(), c1.rngCount()]);
check('off: nothing moved, no log read', off.logReads === 0 && PEOPLE.every(p => JSON.stringify(get(off, p.POPID)) === JSON.stringify(B[p.POPID])) && !off.summary.retireeCatchUp);

// ── a re-fire of the same Cycle on the committed rows ──
const again = run(make(AT, null, JSON.parse(JSON.stringify(c1.ledger.rows))));
check('re-fire: no second line on anyone', PEOPLE.every(p => linesFor(again, p.POPID) === linesFor(c1, p.POPID)));
check('re-fire: no cell changes (no share of a share)', PEOPLE.every(p => JSON.stringify(get(again, p.POPID)) === JSON.stringify(get(c1, p.POPID))), again.summary.retireeCatchUp);

// ── the next Cycle ──
const next = run(make(AT + 1, null, JSON.parse(JSON.stringify(before.ledger.rows))));
check('next Cycle: the pass does not run', !next.summary.retireeCatchUp && next.logReads === 0);

// ── dials ──
const throws = fn => { try { fn(); return false; } catch (e) { return /engine\.369/.test(e.message); } };
check('missing retireeCatchUpCycle throws', throws(() => run(make(AT, { retireeCatchUpCycle: undefined }))));
check('a blank retireeCatchUpCycle throws (not read as 0)', throws(() => run(make(AT, { retireeCatchUpCycle: '  ' }))));
check('a fractional retireeCatchUpCycle throws', throws(() => run(make(AT, { retireeCatchUpCycle: 120.5 }))));
check('missing retireeKeepsJob throws', throws(() => run(make(AT, { retireeKeepsJob: '' }))));
const seedShape = sb.ENGINE369_CONFIG_SEEDS.find(s => s[0] === 'retireeKeepsJob')[4];
check('the keep-list seed has the ruled three and the shape check holds', sb.ENGINE369_CONFIG_SEEDS.find(s => s[0] === 'retireeKeepsJob')[1] === 'POP-00128,POP-00129,POP-00755' && seedShape.test('POP-00128, POP-00129') && !seedShape.test('Bubic'));
check('a missing LifeHistory_Log throws by name at the catch-up Cycle', (() => { const x = make(AT); x.ss = { getSheetByName: () => null }; return throws(() => run(x)); })());

// ── dials and wakes ──
check('the Retired tag moves no dial', JSON.stringify(sb.nudgesForEvent_('Retired', 1, 'Retired from School Teacher, some time back.')) === '{}');
check('the Retirement tag still folds', JSON.stringify(sb.nudgesForEvent_('Retirement', 1, 'x')) === JSON.stringify({ family: 4, drive: -4 }));
const wp = fs.readFileSync(path.join(ROOT, 'lib/wakePerception.js'), 'utf8');
check('the owed-wake tags are the bare Retirement / Question only (Retired owes none)', /retirement: \{ tag: \/\^Retirement\$\/i/.test(wp) && !/\^Retired/.test(wp));
console.log('\n' + pass + '/' + (pass + fail) + ' passed'); process.exit(fail ? 1 : 0);
