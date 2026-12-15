// engine.409 bench read (local, read-only). PASS rule (written before the fire), C121 from live C120:
//  b (candidate + the two rows planted): 0 C121 LifeHistory_Log lines with a ruled work text on a citizen the work rules say
//  has no work (worksAtAll_; the take-credit line by workLineFits_; the two household hospital lines by any household member
//  at work); 0 C121 injuries caused by 'a workplace accident' on a citizen without work; rows 1107 / 1605 only on a citizen
//  with work (1605: workLineFits_). a (PROD 152): the same counts, reported (not a rule). Engine_Errors equal; ghost-skips alike.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { load } = require('./tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const obj = (v) => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim();
const sb = { console }; vm.createContext(sb); vm.runInContext(fs.readFileSync('/root/GodWorld-e409/utilities/workLines.js', 'utf8'), sb);
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const OWN = [/counted the register twice before closing up/, /took a night class after a shift/, /learned a new skill on the job/, /read during the commute/, /worked the campus job and studied on the clock/, /signed up for the shift and sent word the night before/];
const PLACE = [/had every chance to take credit for someone's work/, /locked the work door early when a shouting match/];
const HOUSE = [/the household juggled shifts to cover the hospital stay/, /the family traded hospital visits between work and school runs/];
function count(arm) {
  const pre = obj(T(arm + '-pre', 'Simulation_Ledger')), byP = Object.fromEntries(pre.map(r => [s(r.POPID), r]));
  const yr = 2039 + 3; // advisor 12-14: real ages (worldYearBase 2039 + SimYear 3, World_Config / Simulation_Calendar at a-pre) — education and youth reach teens
  const ageOf = r => { const b = Number(r.BirthYear); return isFinite(b) && b > 0 ? yr - b : null; };
  const works = r => sb.worksAtAll_(r.EmployerBizId, r.RoleType, r.Status, ageOf(r), r.UnemployedSinceCycle);
  const fits = r => sb.workLineFits_(r.EmployerBizId, r.RoleType, r.Status, ageOf(r), r.UnemployedSinceCycle);
  const hhWorks = {}; pre.forEach(r => { const st = s(r.Status).toLowerCase(); if (['traded', 'pending', 'inactive'].includes(st)) return; const h = s(r.HouseholdId); if (h && works(r)) hhWorks[h] = true; });
  const lh = obj(T(arm + '-post', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === 121);
  const bad = [];
  lh.forEach(l => { const r = byP[s(l.POPID)]; if (!r) return; const t = s(l.EventText);
    if (OWN.some(re => re.test(t)) && !works(r)) bad.push(['own', l.POPID, r.Status, r.EmployerBizId, r.RoleType, t.slice(0, 50)]);
    if (PLACE.some(re => re.test(t)) && !fits(r)) bad.push(['place', l.POPID, r.Status, r.EmployerBizId, r.RoleType, t.slice(0, 50)]);
    if (HOUSE.some(re => re.test(t)) && !(s(r.HouseholdId) ? hhWorks[s(r.HouseholdId)] : works(r))) bad.push(['house', l.POPID, r.Status, r.HouseholdId, t.slice(0, 50)]); });
  const post = obj(T(arm + '-post', 'Simulation_Ledger'));
  const wa = post.filter(r => /a workplace accident/.test(s(r.HealthCause)) && byP[s(r.POPID)] && !/a workplace accident/.test(s(byP[s(r.POPID)].HealthCause)) && !works(byP[s(r.POPID)]));
  wa.forEach(r => bad.push(['cause', r.POPID, byP[s(r.POPID)].Status, r.HealthCause]));
  const hits = lh.filter(l => OWN.concat(PLACE, HOUSE).some(re => re.test(s(l.EventText)))).length;
  return { bad, hits, ee: T(arm + '-post', 'Engine_Errors').length - 1 };
}
const A = count('a'), B = count('b');
console.log('a: ruled-text lines ' + A.hits + ', on a citizen without work ' + A.bad.length); A.bad.slice(0, 12).forEach(x => console.log('   a ' + JSON.stringify(x)));
console.log('b: ruled-text lines ' + B.hits + ', on a citizen without work ' + B.bad.length); B.bad.forEach(x => console.log('   b ' + JSON.stringify(x)));
chk('b: no ruled work line or cause on a citizen without work', B.bad.length === 0, B.bad.length);
chk('Engine_Errors equal across arms', A.ee === B.ee, A.ee + '/' + B.ee);
const ecl = obj(T('b-post', 'Event_Content_Ledger'));
chk('b: rows 1107 / 1605 carry lifestate=working on the bench tab', /lifestate=working/.test(s((ecl[1105] || {}).Conditions)) && /lifestate=working/.test(s((ecl[1603] || {}).Conditions)), [s((ecl[1105] || {}).Conditions), s((ecl[1603] || {}).Conditions)].join(' / '));
for (const arm of ['a', 'b']) { const f = path.join(__dirname, 'logs', 'fire-' + arm + '.out'); console.log('ghost-skipped in fire-' + arm + ': ' + (fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(/ghost-skipped/g) || []).length : 'n/a')); }
console.log(fail ? 'READ FAIL (' + fail + ')' : 'READ PASS');
process.exit(fail ? 1 : 0);
