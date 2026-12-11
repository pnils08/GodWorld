// engine.396 Task 1 offline replay: main's engine files vs the candidate's, on the C119 snapshot + beats.
// node replay.js <mainRoot> <candRoot>
const fs = require('fs'), path = require('path');
const [mainRoot, candRoot] = process.argv.slice(2);
const DATA = '/root/GodWorld/output';
const jl = (f) => fs.readFileSync(path.join(DATA, f), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const snap = jl('simulation_ledger_snapshot.jsonl');
const tab = (f) => { const rows = jl(f); const h = Object.keys(rows[0]); return [h].concat(rows.map(r => h.map(k => r[k]))); };
const tabs = { Neighborhood_Demographics: tab('beats/Neighborhood_Demographics.jsonl'), Household_Ledger: tab('beats/Household_Ledger.jsonl'), Business_Ledger: tab('beats/Business_Ledger.jsonl') };
const H = Object.keys(snap[0]);
const DIALS = { privateSchoolQuality: 10, settleHouseholdTwoAt: 140000, settleHouseholdOneAt: 60000, settleSchoolTwoAt: 8, settleSchoolOneAt: 6, settleRoughDropoutShare: 0.15, graduationFourYearAt: 8 };
global.Logger = { log() {} }; global.heritageRank_ = () => 0; global.heritageTierByPop_ = () => ({});
global.deriveDebtLevel_ = () => 'low'; global.deriveNetWorth_ = () => 1000;
global.economicParameters_ = () => JSON.parse(fs.readFileSync('/root/GodWorld/data/economic_parameters.json', 'utf8'));
global.sectorCategory_ = (s, strict) => strict ? null : 'Small Business';
function load(root) {
  const R = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const E = new Function(R('phase01-config/advanceSimulationCalendar.js') + '\n' + R('utilities/workLines.js') + R('phase05-citizens/educationCareerEngine.js') + '\nreturn { updateMinorSchoolQuality_, settleAdulthood_ };')();
  const G = new Function(R('phase01-config/advanceSimulationCalendar.js') + '\n' + R('phase04-events/generationalEventsEngine.js') + '\nreturn { graduationCredential_ };')();
  return { E, G };
}
function mul(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function ctxOf(cycle, seed, extraTabs) {
  const t = Object.assign({}, tabs, extraTabs || {});
  const ss = { getSheetByName(n) { return t[n] ? { getDataRange() { return { getValues() { return t[n].map(r => r.slice()); } }; } } : null; } };
  let draws = 0; const r = mul(seed);
  const ctx = { ledger: { headers: H.slice(), rows: snap.map(o => H.map(k => o[k])), dirty: false }, summary: { cycleId: cycle }, config: Object.assign({ cycleCount: cycle }, DIALS), rng: () => { draws++; return r(); }, now: 'now', ss };
  ctx.draws = () => draws; return ctx;
}
const M = load(mainRoot), C = load(candRoot);
const iP = H.indexOf('POPID'), iSQ = H.indexOf('SchoolQuality');
// 1. the stamp at C120 (sim year 2042), no SchoolPath column
{
  const a = ctxOf(120, 1), b = ctxOf(120, 1);
  const na = M.E.updateMinorSchoolQuality_(a.ss, a, 120), nb = C.E.updateMinorSchoolQuality_(b.ss, b, 120);
  const diff = []; a.ledger.rows.forEach((r, i) => { const s = b.ledger.rows[i]; if (JSON.stringify(r) !== JSON.stringify(s)) diff.push(r[iP] + ' ' + snap[i].First + ' ' + snap[i].Last + ' cell now ' + snap[i].SchoolQuality + ': main writes ' + r[iSQ] + ', candidate ' + s[iSQ]); });
  console.log('1. stamp, C120, no SchoolPath column — main moved ' + na + ' cells, candidate ' + nb + '; rows that differ: ' + diff.length); diff.forEach(d => console.log('   ' + d));
}
// 2. the 18 draw at the next year turn (C157 = week 1 of sim year 2043), 20 seeds
{
  let same = 0, settled = 0, drawsSame = 0; const N = 20;
  for (let s = 1; s <= N; s++) {
    const a = ctxOf(157, s), b = ctxOf(157, s);
    const ra = M.E.settleAdulthood_(a, 157, a.rng), rb = C.E.settleAdulthood_(b, 157, b.rng);
    if (JSON.stringify(a.ledger.rows) === JSON.stringify(b.ledger.rows) && JSON.stringify(ra) === JSON.stringify(rb)) same++;
    if (a.draws() === b.draws()) drawsSame++; settled = ra.settled;
  }
  console.log('2. 18th-birthday draw, C157, ' + N + ' seeds — settled per run ' + settled + '; ledgers identical ' + same + '/' + N + '; rng draw counts identical ' + drawsSame + '/' + N);
}
// 3. the graduation credential for every row and every score 0..10 x trade/not
{
  let n = 0, bad = 0;
  for (const o of snap) for (let sq = 0; sq <= 10; sq += 0.5) for (const tags of [o.SkillTags || '', 'Trades']) {
    n++; if (M.G.graduationCredential_(o.EducationLevel, sq, tags) !== C.G.graduationCredential_(o.EducationLevel, sq, tags, DIALS.graduationFourYearAt)) bad++;
  }
  console.log('3. graduation credential, ' + n + ' cases (every ledger row x school score 0-10 x field) — differing: ' + bad);
}
// 4. candidate only: mark the 17 over-line families' households private -> who moves
{
  const hh = tabs.Household_Ledger.map(r => r.slice()); hh[0].push('SchoolPath');
  for (let i = 1; i < hh.length; i++) hh[i].push('');
  console.log('4. (candidate, SchoolPath header present, every cell blank) rows that differ from no-column: ' + (() => { const a = ctxOf(120, 1), b = ctxOf(120, 1, { Household_Ledger: hh }); C.E.updateMinorSchoolQuality_(a.ss, a, 120); C.E.updateMinorSchoolQuality_(b.ss, b, 120); return a.ledger.rows.filter((r, i) => JSON.stringify(r) !== JSON.stringify(b.ledger.rows[i])).length; })());
}
