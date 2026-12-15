// engine.390 re-bench: R1-R7 of output/engine-sheet/2026-12-10-e390-u8/rebench-predictions.md on one post-fire snapshot (read-only, local gz snaps).
//   node u8.js <label> <cycle>
// U8 line = a LifeHistory_Log row of the Cycle whose EventText is one of the 18 (lines.js LINES) — auth:es-1210 counted beside it.
// R4 recipient Status read on the post-fire ledger (Career runs before CitizenEvents, so end-of-Cycle Status = Status at event time
// except a death after the events: the archive row is read then). Family: married = MaritalStatus "married"; parent = NumChildren >= 1
// and age 26-50 (generateCitizensEvents.js:4148-4149, 4358-4359). R5: the six FIX heads on an Unemployed or Retired row.
// R6: every line of the Cycle on an Unemployed row (or care/custody with UnemployedSinceCycle > 0): workLines.js's two rules (worktree
// e390) + reach2.js's word list + act:shift; Bond lines counted apart. R7: tag head = the graded tag lines.js prints (logs/lines-validate.out).
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SN = '/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e390rb/snaps/';
const GZ = (l, t) => JSON.parse(zlib.gunzipSync(fs.readFileSync(SN + l + '/' + t + '.json.gz')));
const WL = new Function(fs.readFileSync('/root/GodWorld-e390/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_ };')();
const WORDS = /\b(at work|to work|from work|lunch break|the office|on shift|clocked|coworker|co-worker|boss|payday|paycheck)\b/i;
const [label, cS] = process.argv.slice(2); const N = Number(cS); if (!label || !N) throw new Error('usage');
const src = fs.readFileSync(path.join(__dirname, 'lines.js'), 'utf8');
const MARRIED = 'married', PARENT = 'children>=1; age>=26; age<=50';
const LINES = eval(src.slice(src.indexOf('const LINES = [') + 'const LINES = '.length, src.indexOf('\n];', src.indexOf('const LINES = [')) + 3));
const FIXHEADS = eval(src.slice(src.indexOf('const FIXES = [') + 'const FIXES = '.length, src.indexOf('\n];', src.indexOf('const FIXES = [')) + 3)).map(f => f[2]);
const want = {}; fs.readFileSync(path.join(__dirname, 'logs/lines-validate.out'), 'utf8').split('\n').forEach(l => { const m = l.match(/^(unemployed\.\S+)\s+\[([^\]]+)\]\s+(\{[^}]*\})\s+(.*)$/); if (m) want[m[4].trim()] = { pk: m[1], tag: m[2], fx: m[3] }; });
if (Object.keys(want).length !== 18) throw new Error('want 18 expected tags, got ' + Object.keys(want).length);
const byText = {}; LINES.forEach(([dial, dir, text, , cond]) => byText[text] = { dial, dir, cond });
const objs = v => { const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim(); const num = v => Number(String(v).replace(/^C/, ''));
const led = Object.fromEntries(objs(GZ(label, 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
const arc = Object.fromEntries(objs(GZ(label, 'Citizen_Archive')).map(r => [s(r.POPID), r]));
const year = 2040 + (Math.ceil(N / 52) - 1);
const log = objs(GZ(label, 'LifeHistory_Log')).filter(r => num(r.Cycle) === N);
const outOfWork = r => r && (s(r.Status).toLowerCase() === 'unemployed' || (Number(r.UnemployedSinceCycle) > 0 && !/^(active|retired|deceased)$/i.test(s(r.Status))));
const out = { label, cycle: N, logRows: log.length, u8: 0, authEs1210: 0, byPool: {}, R4: { bad: [] }, R5: { hits: [] }, R6: { linesOnUnemployed: 0, unemployedRows: 0, hits: [], bond: [] }, R7: { bad: [] }, rows: [] };
out.R6.unemployedRows = Object.values(led).filter(outOfWork).length;
for (const r of log) {
  const p = s(r.POPID), t = s(r.EventText), tagFull = s(r.EventTag), tag = tagFull.split('|')[0];
  const row = led[p] || arc[p], where = led[p] ? 'ledger' : (arc[p] ? 'archive' : 'none');
  if (/auth:es-1210/.test(tagFull)) out.authEs1210++;
  const L = byText[t];
  if (L) {
    out.u8++; out.byPool['unemployed.' + L.dial] = (out.byPool['unemployed.' + L.dial] || 0) + 1;
    const age = row ? year - (Number(row.BirthYear) || 0) : null;
    const rec = { pop: p, where, status: row ? s(row.Status) : '?', since: row ? s(row.UnemployedSinceCycle) : '', age, married: row ? s(row.MaritalStatus) : '', kids: row ? Number(row.NumChildren) || 0 : 0, tag, text: t };
    out.rows.push(rec);
    if (!outOfWork(row)) out.R4.bad.push(Object.assign({ why: 'recipient not out of work' }, rec));
    if (L.cond === MARRIED && rec.married.toLowerCase() !== 'married') out.R4.bad.push(Object.assign({ why: 'family-married line on a non-married row' }, rec));
    if (L.cond === PARENT && !(rec.kids >= 1 && age >= 26 && age <= 50)) out.R4.bad.push(Object.assign({ why: 'family-parent line outside children>=1, 26-50' }, rec));
    if (tag !== want[t].tag) out.R7.bad.push(Object.assign({ wantTag: want[t].tag }, rec));
  }
  if (FIXHEADS.some(h => t.indexOf(h) === 0) && row && /^(unemployed|retired)$/i.test(s(row.Status))) out.R5.hits.push({ pop: p, status: s(row.Status), text: t });
  if (outOfWork(led[p])) {
    out.R6.linesOnUnemployed++;
    const why = []; if (WL.isWorkLifeLine_(t)) why.push('worklife'); if (WL.isWorkplaceLine_(t)) why.push('workplace'); if (WORDS.test(t)) why.push('word'); if (/act:shift/.test(tagFull)) why.push('act:shift');
    if (why.length) (tag === 'Bond' ? out.R6.bond : out.R6.hits).push({ pop: p, tag, why, text: t.slice(0, 120) });
  }
}
fs.mkdirSync(path.join(__dirname, 'reads'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'reads', 'u8-' + label + '-c' + N + '.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ label, cycle: N, logRows: out.logRows, u8Lines: out.u8, authEs1210: out.authEs1210, byPool: out.byPool, unemployedRows: out.R6.unemployedRows,
  R4bad: out.R4.bad.length, R5hits: out.R5.hits.length, R6: { linesOnUnemployed: out.R6.linesOnUnemployed, atWork: out.R6.hits.length, bond: out.R6.bond.length }, R7bad: out.R7.bad.length }));
out.R4.bad.concat(out.R5.hits, out.R6.hits, out.R7.bad).slice(0, 20).forEach(x => console.log('FLAG', JSON.stringify(x)));
