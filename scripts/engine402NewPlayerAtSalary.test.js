'use strict';
// engine.402 — A NEW PLAYER ARRIVES AT HIS SALARY. A GAME row the team roster pays (As_Roster / Oaks_Roster, POPID
// blank, First + Last, one match) mints at that salary, not the $100,000 base; with no Neighborhood it is placed by
// the move's own destination pick (bestHoodForMoney_) at the NetWorth the mint derives, instead of waiting on the tab.
// Proves: the roster read (both formats, blank, POPID row skipped, ambiguous name, missing tab, Rico vs Leo), the
// placement equals the move's pick, the hold (salaried GAME row through; non-GAME and unpaid GAME rows still wait; a
// pay no hood's rent fits waits), the mint end to end (Income, NetWorth, Neighborhood, log line), a named hood kept,
// and the move refactor unchanged. Run: node scripts/engine402NewPlayerAtSalary.test.js
const fs = require('fs'), path = require('path');
const R = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

const logs = [];
const sandbox = {
  ECONOMIC_PARAMETERS: JSON.parse(R('data/economic_parameters.json')),
  Logger: { log(m) { logs.push(String(m)); } },
  queueAppendIntent_: () => {},
  queueCellIntent_: (ctx, tab, row, col, value, reason) => { (ctx.persist = ctx.persist || { updates: [] }).updates.push({ tab, kind: 'cell', address: { row, col }, values: [[value]], reason }); },
  recordRipple_: () => {},
  inWorldStamp_: () => 'Y3C2',
  jobReferencePay_: () => 61000,
  buildIntakeSalaryPools_: () => ({}),
  payProfileFromRow_: () => null,
  estimateRent_: () => 1900,
  inferSexFromFirstName_: () => '',
  getCoreSimNeighborhoods_: () => ['Temescal'],
  resolveHoodOrChild_: (ctx, name) => ({ temescal: 'Temescal', 'lake merritt': 'Lake Merritt', 'jack london': 'Jack London' }[String(name).trim().toLowerCase()] || null),
  setCurrentField_: (a) => a, roleFieldOf_: () => null, skillTagField_: () => null, catalogRoleKey_: () => null,
  roleTagFor_: (t) => String(t || ''),
  requireTab_: (ss, name) => ss.getSheetByName(name),
  nextPopIdLocked_: require('../utilities/popIdAllocator').nextPopIdLocked_,
};
const src = ['phase01-config/advanceSimulationCalendar.js', 'utilities/citizenDerivation.js', 'phase02-world-state/loadNeighborhoodState.js',
  'phase05-citizens/generationalWealthEngine.js', 'phase05-citizens/migrationTrackingEngine.js', 'utilities/archiveCitizenExits.js', 'utilities/unemployment.js' /* engine.390: unemploymentDials_ */, 'phase05-citizens/processAdvancementIntake.js'].map(R).join('\n');
const E = new Function(...Object.keys(sandbox), src + '\nreturn { processAdvancementRows_, readRosterSalaries_, rosterSalaryFor_, parseRosterSalary_, placeBySalary_, bestHoodForMoney_, scoreHoodFit_, hoodAdmits_, deriveWealthLevel_, deriveNetWorth_, RELOCATION, SPORTS_BASE_SALARY };')(...Object.values(sandbox));

let pass = 0, fail = 0;
function check(name, cond, detail) { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); } }

function mkSheet(rows) {
  const s = { rows };
  s.getDataRange = () => ({ getValues: () => s.rows.map(r => r.slice()) });
  s.getLastColumn = () => (s.rows[0] || []).length;
  s.getLastRow = () => s.rows.length;
  s.appendRow = (r) => { s.rows.push(r.slice()); };
  s.getRange = (r, c, nr, nc) => ({
    getValues: () => [s.rows[r - 1].slice(c - 1, c - 1 + (nc || 1))],
    setValue: (v) => { while (s.rows[r - 1].length < c) s.rows[r - 1].push(''); s.rows[r - 1][c - 1] = v; },
    clearContent: () => { for (let k = 0; k < (nr || 1); k++) if (s.rows[r + k - 1]) s.rows[r + k - 1] = s.rows[r + k - 1].map(() => ''); },
    setValues: (vals) => { for (let k = 0; k < vals.length; k++) { while (!s.rows[r + k - 1]) s.rows.push([]); for (let m = 0; m < vals[k].length; m++) { while (s.rows[r + k - 1].length < c + m) s.rows[r + k - 1].push(''); s.rows[r + k - 1][c + m - 1] = vals[k][m]; } } },
  });
  return s;
}

// ── the live map's shape (12-11), four hoods ──
const MAP_H = ['Neighborhood', 'NeighborhoodTrajectory', 'HousingPressure', 'MedianRent', 'MedianIncome'];
const MAP = [MAP_H,
  ['Lake Merritt', 'steady', 0, 4644, 185741],
  ['KONO', 'growth', 3, 2075, 82989],
  ['Temescal', 'steady', 0, 1709, 68341],
  ['East Oakland', 'decay', 0, 1558, 71928]];
const BANDS = { 'Lake Merritt': { wealthMin: 8, wealthMax: 12 }, KONO: { wealthMin: 3, wealthMax: 6 }, Temescal: { wealthMin: 2, wealthMax: 5 }, 'East Oakland': { wealthMin: 2, wealthMax: 6 } };
const AS_H = ['POPID', 'First', 'Middle', 'Last', 'Tier', 'Position', 'Team', 'Salary'];
const OAKS_H = ['POPID', 'First', 'Last', 'Tier', 'Position', 'Team', 'Salary'];

console.log('\n1. the roster read:');
const rosterSS = (as, oaks) => ({ getSheetByName: (n) => (n === 'As_Roster' && as ? mkSheet(as) : n === 'Oaks_Roster' && oaks ? mkSheet(oaks) : null) });
const book = E.readRosterSalaries_(rosterSS(
  [AS_H, ['', 'Leo', '', 'Valdez', 4, 'C', "Oakland A's", '$28,500,000.00'], ['POP-00599', 'Jose', '', 'Colon', 3, 'C', "Oakland A's", '$3,500,000.00'],
    ['', 'Sam', '', 'Blank', 4, 'P', "Oakland A's", ''], ['', 'Twin', '', 'Name', 4, 'P', "Oakland A's", '$900,000.00'], ['', 'José', '', 'Núñez', 4, 'SS', "Oakland A's", '$750,000.00']],
  [OAKS_H, ['', 'Twin', 'Name', 2, 'G', 'The Oaks', 1200000], ['', 'Ava', 'Court', 2, 'F', 'The Oaks', 8000000]]));
check('1.1 "$28,500,000.00" parses', E.rosterSalaryFor_(book, 'Leo', 'Valdez') && E.rosterSalaryFor_(book, 'Leo', 'Valdez').salary === 28500000 && E.rosterSalaryFor_(book, 'Leo', 'Valdez').tab === 'As_Roster');
check('1.2 a bare number parses (Oaks_Roster)', E.rosterSalaryFor_(book, 'Ava', 'Court').salary === 8000000);
check('1.3 a roster row with a POPID is already a citizen — not read', E.rosterSalaryFor_(book, 'Jose', 'Colon') === null);
check('1.4 a blank salary is no salary', E.rosterSalaryFor_(book, 'Sam', 'Blank') === null);
check('1.5 a name on both rosters is ambiguous — no salary', E.rosterSalaryFor_(book, 'Twin', 'Name') === null);
check('1.6 Rico Valdez is not Leo Valdez', E.rosterSalaryFor_(book, 'Rico', 'Valdez') === null);
check('1.7 accents and case fold', E.rosterSalaryFor_(book, 'jose', 'NUNEZ') && E.rosterSalaryFor_(book, 'jose', 'NUNEZ').salary === 750000);
check('1.8 no roster tabs, or a tab with no Salary column, is no salary (no throw)',
  JSON.stringify(E.readRosterSalaries_({ getSheetByName: () => null })) === '{}' &&
  JSON.stringify(E.readRosterSalaries_(rosterSS([['POPID', 'First', 'Last'], ['', 'Leo', 'Valdez']], null))) === '{}');
check('1.9 a throwing tab is logged and skipped', (() => { const b = E.readRosterSalaries_({ getSheetByName: () => { throw new Error('boom'); } }); return JSON.stringify(b) === '{}' && logs.some(l => /readRosterSalaries_: As_Roster unreadable/.test(l)); })());
check('1.10 parse edge cases', E.parseRosterSalary_('$0.00') === 0 && E.parseRosterSalary_('n/a') === 0 && E.parseRosterSalary_(' 1,200 ') === 1200 && E.parseRosterSalary_(-5) === 0);

console.log('\n2. placement is the move\'s own pick:');
const hoods = {};
MAP.slice(1).forEach(r => { hoods[r[0]] = { trajectory: r[1], pressure: r[2], rent: r[3], income: r[4] }; });
const names = Object.keys(hoods).sort();
let same = 0, total = 0;
for (const inc of [60000, 100000, 250000, 750000, 3500000, 28500000]) {
  for (const nw of [0, 5000, 30000, 300000, 900000, 2250000, 60000000]) {
    total++;
    const a = E.placeBySalary_(hoods, BANDS, inc, nw);
    const wl = E.deriveWealthLevel_(0, 0, nw, 0);
    const b = E.bestHoodForMoney_(hoods, names, inc, wl, BANDS, null) || E.bestHoodForMoney_(hoods, names, inc, 0, BANDS, null);
    if ((a && a.name) === (b && b.name)) same++;
  }
}
check('2.1 placeBySalary_ = the move\'s pick at the arrival\'s band (42 pay × net-worth cases)', same === total, same + '/' + total);
check('2.2 at $28.5M and band 8 the band admits only Lake Merritt here', E.placeBySalary_(hoods, BANDS, 28500000, 1200000).name === 'Lake Merritt');
check('2.3 at band 6 KONO (growth) is the pick among admitted', E.placeBySalary_(hoods, BANDS, 28500000, 300000).name === 'KONO');
check('2.4 a band no hood admits → every hood the pay carries (band 1: KONO by score)', E.deriveWealthLevel_(0, 0, 5000, 0) === 1 && E.placeBySalary_(hoods, BANDS, 100000, 5000).name === E.bestHoodForMoney_(hoods, names, 100000, 0, BANDS, null).name);
check('2.5 a pay no hood\'s rent fits (rent > 40% of monthly) → null', E.placeBySalary_(hoods, BANDS, 40000, 0) === null);
check('2.6 no pay → null', E.placeBySalary_(hoods, BANDS, 0, 0) === null);
check('2.7 the move\'s pick skips the hood being left', E.bestHoodForMoney_(hoods, names, 28500000, 8, BANDS, 'Lake Merritt') === null);

console.log('\n3. the mint, end to end:');
const SL = ['POPID','First','Middle','Last','ClockMode','Tier','RoleType','Status','BirthYear','LifeHistory','Last Updated','CreatedAt','UsageCount','Neighborhood','HouseholdId','MaritalStatus','NumChildren','WealthLevel','Income','NetWorth','DebtLevel','EducationLevel','CareerStage','YearsInCareer','EconomicProfileKey','EmployerBizId','Gender','SkillTags','CIV (y/n)','MED (y/n)','UNI (y/n)'];
const col = (n) => SL.indexOf(n);
const ADV_H = ['First','Middle','Last','RoleType','Tier','ClockMode','CIV','MED','UNI','Notes','BirthYear','Neighborhood','MatchPopId','MatchType','MaidenName','EmployerBizId','OwnerOfBizId','Gender','CitizenBio','MatchName','HouseholdKey','IntakeStatus'];
const advRow = (o) => { const r = ADV_H.map(() => ''); Object.keys(o).forEach(k => { r[ADV_H.indexOf(k)] = o[k]; }); return r; };
const CYCLE = 120;
function world(rows, opts) {
  opts = opts || {};
  const sheets = {
    Advancement_Intake1: mkSheet([ADV_H.slice()].concat(rows)),
    LifeHistory_Log: mkSheet([['Timestamp','POPID','Name','EventTag','EventText','Neighborhood','Cycle']]),
    Business_Ledger: mkSheet([['BIZ_ID','Name','Sector','Neighborhood','Employee_Count','Avg_Salary','Annual_Revenue','Growth_Rate','Key_Personnel'],
      ['BIZ-00005', 'Oakland Athletics', 'Sports Franchise', 'Baylight District', 520, 3342924, 54078571, 6.55, '']]),
    Generic_Citizens: mkSheet([['First','Last','Age','BirthYear','Neighborhood','Occupation','EmergenceCount','EmergedCycle','EmergenceContext','Status','Sex','EmployerBizId','FamilyOf','FamilyRole','MaidenName']]),
    Neighborhood_Map: mkSheet(MAP.map(r => r.slice())),
    As_Roster: mkSheet([AS_H, ['', 'Leo', '', 'Valdez', 4, 'C', "Oakland A's", '$28,500,000.00'], ['', 'Pat', '', 'Minor', 4, 'P', "Oakland A's", '']]),
    Oaks_Roster: mkSheet([OAKS_H]),
  };
  if (opts.noRosters) { delete sheets.As_Roster; delete sheets.Oaks_Roster; }
  let i = 0; const seq = [0.3, 0.7, 0.5];
  const ctx = {
    ledger: { headers: SL.slice(), rows: [], dirty: false },
    summary: { cycleId: CYCLE, neighborhoodState: JSON.parse(JSON.stringify(BANDS)), storyHooks: [], careerSignals: { businessDeltas: {} } },
    config: { cycleCount: CYCLE, unemploymentBenefitShare: 0.40, unemploymentBenefitCycles: 26, unemployedCatchUpCycle: 0, unemployedCatchUpSkip: 'POP-00508,POP-00509,POP-00510,POP-01058' /* engine.390 dials */ }, now: 'C' + CYCLE,
    rng: () => seq[(i++) % seq.length],
    ss: { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => { sheets[n] = mkSheet([]); return sheets[n]; } },
  };
  return { ctx, sheets };
}
const run = (w) => { logs.length = 0; return E.processAdvancementRows_(w.ctx, 'C' + CYCLE, CYCLE); };
const byName = (w, f, l) => w.ctx.ledger.rows.find(r => r[col('First')] === f && r[col('Last')] === l);
const status = (w, k) => w.sheets.Advancement_Intake1.rows[k + 1][ADV_H.indexOf('IntakeStatus')];
const LEO = { First: 'Leo', Last: 'Valdez', RoleType: "Catcher, Oakland A's", Tier: 4, ClockMode: 'GAME', BirthYear: 2016, Notes: 'signed' };
{
  const w = world([advRow(LEO)]);
  run(w);
  const v = byName(w, 'Leo', 'Valdez');
  check('3.1 Leo Valdez is minted with no Neighborhood on his row', !!v, logs.slice(-3).join(' | '));
  if (v) {
    check('3.2 at his roster salary, not the base', Number(v[col('Income')]) === 28500000, v[col('Income')]);
    const nw = Number(v[col('NetWorth')]);
    const want = E.placeBySalary_({ 'Lake Merritt': hoods['Lake Merritt'], KONO: hoods.KONO, Temescal: hoods.Temescal, 'East Oakland': hoods['East Oakland'] }, BANDS, 28500000, nw);
    check('3.3 in the hood the move\'s pick gives at his minted NetWorth', v[col('Neighborhood')] === want.name, v[col('Neighborhood')] + ' vs ' + want.name + ' (NW ' + nw + ')');
    check('3.4 his NetWorth is the mint\'s own derivation at that salary', nw > 0 && nw % 1000 === 0);
    const line = w.sheets.LifeHistory_Log.rows.find(r => r[1] === v[col('POPID')] && r[3] === 'Promotion');
    check('3.5 the log line names the pay source and the placement', line && /Income 28500000 from As_Roster; placed in .+ by salary\./.test(line[4]), line && line[4]);
    check('3.6 the arrival is kept in place for the week (mintedThisCycle)', w.ctx.mintedThisCycle && w.ctx.mintedThisCycle.pops[v[col('POPID')]] === true);
    check('3.7 the intake row is cleared, not waiting', !/waiting/.test(String(status(w, 0) || '')), status(w, 0));
  }
}
{
  const w = world([advRow(Object.assign({}, LEO, { Neighborhood: 'Jack London' }))]);
  w.sheets.Neighborhood_Map.rows.push(['Jack London', 'growth', 10, 3034, 121346]);
  run(w);
  const v = byName(w, 'Leo', 'Valdez');
  check('3.8 a row that names its hood keeps it, and still takes the roster salary', v && v[col('Neighborhood')] === 'Jack London' && Number(v[col('Income')]) === 28500000, v && (v[col('Neighborhood')] + ' / ' + v[col('Income')]));
}
{
  const w = world([advRow({ First: 'Pat', Last: 'Minor', RoleType: "Starting Pitcher, Oakland A's", Tier: 4, ClockMode: 'GAME', BirthYear: 2018, Notes: 'x' }),
    advRow({ First: 'Gail', Last: 'Ordinary', RoleType: 'Plumber', Tier: 4, ClockMode: 'ENGINE', BirthYear: 1990, Notes: 'x' }),
    advRow({ First: 'Nobody', Last: 'Listed', RoleType: "Catcher, Oakland A's", Tier: 4, ClockMode: 'GAME', BirthYear: 2016, Notes: 'x' })]);
  run(w);
  check('3.9 a GAME row whose roster salary is blank still waits for Neighborhood', !byName(w, 'Pat', 'Minor') && /needs Neighborhood/.test(status(w, 0)), status(w, 0));
  check('3.10 a non-GAME row with no Neighborhood still waits', !byName(w, 'Gail', 'Ordinary') && /needs Neighborhood/.test(status(w, 1)), status(w, 1));
  check('3.11 a GAME row on no roster still waits', !byName(w, 'Nobody', 'Listed') && /needs Neighborhood/.test(status(w, 2)), status(w, 2));
}
{
  const w = world([advRow(Object.assign({}, LEO, { Neighborhood: 'Temescal' })), advRow({ First: 'Nobody', Last: 'Listed', RoleType: "Catcher, Oakland A's", Tier: 4, ClockMode: 'GAME', BirthYear: 2016, Neighborhood: 'Temescal', Notes: 'x' })], { noRosters: true });
  run(w);
  const v = byName(w, 'Leo', 'Valdez'), n = byName(w, 'Nobody', 'Listed');
  check('3.12 no roster tabs → a named-hood GAME row mints at the base, as before', v && Number(v[col('Income')]) === E.SPORTS_BASE_SALARY && n && Number(n[col('Income')]) === E.SPORTS_BASE_SALARY);
  const line = n && w.sheets.LifeHistory_Log.rows.find(r => r[1] === n[col('POPID')] && r[3] === 'Promotion');
  check('3.13 its log line says the base', line && /Income the base, no roster salary\./.test(line[4]), line && line[4]);
}
{
  const w = world([advRow(Object.assign({}, LEO, { First: 'Low', Last: 'Pay' }))]);
  w.sheets.As_Roster.rows.push(['', 'Low', '', 'Pay', 4, 'P', "Oakland A's", '$40,000.00']);
  run(w);
  check('3.14 a roster pay no hood\'s rent fits waits for Neighborhood (no POPID drawn)', !byName(w, 'Low', 'Pay') && /needs Neighborhood/.test(status(w, 0)) && w.ctx.ledger.rows.length === 0, status(w, 0));
}

console.log('\n4. the move is unchanged by the refactor:');
const mt = R('phase05-citizens/migrationTrackingEngine.js');
check('4.1 the move calls bestHoodForMoney_ with the hood it is leaving skipped', /var best = bestHoodForMoney_\(hoods, hoodNames, unit\.income, unitWealth, admissionState, unit\.hood\);/.test(mt));
check('4.2 the margin test still reads best.score', /if \(!best \|\| best\.score < currentFit\.score \+ RELOCATION\.MIN_SCORE_GAIN\) continue;/.test(mt));
// the old inline loop, kept here verbatim, against the helper on a sweep
function oldPick(income, wl, skip) {
  let best = null, bestName = '';
  for (const name of names) { if (name === skip) continue; if (!E.hoodAdmits_(BANDS[name], wl)) continue; const fit = E.scoreHoodFit_(income, hoods[name]); if (!fit || fit.burden > E.RELOCATION.MAX_BURDEN) continue; if (!best || fit.score > best.score) { best = fit; bestName = name; } }
  return best ? bestName + ':' + best.score : 'none';
}
let agree = 0, n4 = 0;
for (const inc of [50000, 80000, 120000, 200000, 600000, 5e6]) for (const wl of [0, 2, 4, 6, 8, 10]) for (const skip of [null, 'KONO', 'Temescal']) {
  n4++; const h = E.bestHoodForMoney_(hoods, names, inc, wl, BANDS, skip); if ((h ? h.name + ':' + h.score : 'none') === oldPick(inc, wl, skip)) agree++;
}
check('4.3 the helper = the old inline loop on 108 cases', agree === n4, agree + '/' + n4);

console.log('\n5. engine.379 — a press note for a citizen who has left the city lands on his record:');
{
  const ARCH_H = ['POPID', 'First', 'Last', 'Tier', 'UsageCount', 'ArchiveReason', 'ExitCycle', 'ReturnEligible'];
  const MESA = { First: 'Carmen', Last: 'Mesa', ClockMode: 'game', UNI: 'y', IntakeStatus: 'waiting — needs BirthYear, Neighborhood, RoleType (C119)' };
  const n1 = 'Media usage C117 (mentioned): a Bay Tribune sports desk piece, C116', n2 = 'Media usage C117 (quoted): a Bay Tribune sports desk piece, C116';
  const withArchive = (rows, arch) => { const w = world(rows); w.sheets.Citizen_Archive = mkSheet([ARCH_H].concat(arch)); return w; };
  const logFor = (w, pop) => w.sheets.LifeHistory_Log.rows.filter(r => r[1] === pop);
  const queued = (w) => w.sheets.Advancement_Intake1.rows.slice(1).filter(r => String(r[0] || '').trim()).length;
  {
    const w = withArchive([advRow(Object.assign({}, MESA, { Notes: n1 })), advRow(Object.assign({}, MESA, { Notes: n2 })), advRow(LEO)],
      [['POP-00081', 'Carmen', 'Mesa', 3, 7, 'traded-away', 117, 'TRUE']]);
    run(w);
    const lines = logFor(w, 'POP-00081');
    check('5.1 two lines under his POPID, the notes\' own words', lines.length === 2 && lines[0][4] === n1 && lines[1][4] === n2 && lines[0][3] === 'Advancement' && lines[0][6] === CYCLE, JSON.stringify(lines));
    check('5.2 no Carmen Mesa is minted', !byName(w, 'Carmen', 'Mesa'));
    check('5.3 both rows leave the queue, the mint beside them still happens', queued(w) === 0 && !!byName(w, 'Leo', 'Valdez'), 'queued ' + queued(w));
    check('5.4 the archive row is not written (count stays 7)', w.sheets.Citizen_Archive.rows[1][4] === 7);
  }
  {
    const w = withArchive([advRow(Object.assign({}, MESA, { Notes: n1 }))], []);
    run(w);
    check('5.5 a press note for a name that is not archived still waits', queued(w) === 1 && /waiting — needs BirthYear, Neighborhood, RoleType \(C120\)/.test(status(w, 0)) && w.sheets.LifeHistory_Log.rows.length === 1, status(w, 0));
  }
  {
    const w = withArchive([advRow(Object.assign({}, MESA, { Notes: 'signed back with the club' }))], [['POP-00081', 'Carmen', 'Mesa', 3, 7, 'traded-away', 117, 'TRUE']]);
    run(w);
    check('5.6 an authored row for an archived name (not a press note) keeps its hold', queued(w) === 1 && /waiting/.test(status(w, 0)) && logFor(w, 'POP-00081').length === 0, status(w, 0));
  }
  {
    const w = withArchive([advRow(Object.assign({}, MESA, { Notes: n1 }))], [['POP-00081', 'Carmen', 'Mesa', 3, 7, 'traded-away', 117, 'TRUE'], ['POP-09999', 'Carmen', 'Mesa', 4, 0, 'deceased', 90, 'FALSE']]);
    run(w);
    check('5.7 two archived citizens share the name → the row waits, nothing logged', queued(w) === 1 && /waiting/.test(status(w, 0)) && w.sheets.LifeHistory_Log.rows.length === 1, status(w, 0));
  }
  {
    const w = withArchive([advRow(Object.assign({}, MESA, { Notes: n1, HouseholdKey: 'HK1' }))], [['POP-00081', 'Carmen', 'Mesa', 3, 7, 'traded-away', 117, 'TRUE']]);
    run(w);
    check('5.8 a linked row is not treated as a press note', logFor(w, 'POP-00081').length === 0);
  }
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
