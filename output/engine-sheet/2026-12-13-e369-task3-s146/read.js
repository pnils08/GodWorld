// engine.369 Task 3 bench read on stage 147 (local, read-only, from the post snapshots). PASS rule (written before the fire):
//  a (PROD 147) C121: no catch-up log line; 0 'Retired' lines at C121.
//  b (candidate) C121: one catch-up log line whose counts = predict-full-livec120.json; 'Retired' lines at C121 = the
//    predicted lines, one per citizen, words exact; every predicted cell (Income, EmployerBizId, FormerEmployerBizId, RoleType,
//    CareerStage) on the rows still on the ledger = the predicted value. b2 C122: no catch-up line, 0 'Retired' lines.
//  Engine_Errors: b and b2 add none over a.
const fs = require('fs'), path = require('path');
const { load } = require('./tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const obj = (v) => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const P = JSON.parse(fs.readFileSync(path.join(__dirname, 'predict-full-livec120.json'), 'utf8'));
const s = v => String(v == null ? '' : v).trim();
// the Logger line sits inside a run record's RecordJSON log array (escaped quotes): pull 'catch-up C<n>: {...}' out of it
const catchLines = l => { const out = []; T(l, 'Engine_Run_Log').forEach(r => { const j = r.join(' ').replace(/\\"/g, '"'); const re = /engine\.369 Task 3 catch-up C(\d+): (\{[^}]*\})/g; let m; while ((m = re.exec(j))) out.push('C' + m[1] + ' ' + m[2]); }); return Array.from(new Set(out)); };
const retiredAt = (l, c) => obj(T(l, 'LifeHistory_Log')).filter(r => s(r.EventTag) === 'Retired' && Number(r.Cycle) === c);
const ee = l => T(l, 'Engine_Errors').length - 1;
const A = catchLines('a-post'), B = catchLines('b-post'), B2 = catchLines('b2-post');
chk('a: no catch-up line', A.length === 0, A.join(' | '));
chk('a: 0 Retired lines at C121', retiredAt('a-post', 121).length === 0, retiredAt('a-post', 121).length);
chk('b: exactly one catch-up line', B.length === 1, B.join(' | '));
const m = B[0] && B[0].match(/\{.*\}/); const got = m ? JSON.parse(m[0]) : null; chk('b: the line is for C121', /^C121 /.test(B[0] || ''), B[0]);
chk('b: counts = live prediction', got && JSON.stringify(got) === JSON.stringify(P.counts), JSON.stringify(got) + ' vs ' + JSON.stringify(P.counts));
const bl = retiredAt('b-post', 121), want = P.rows.filter(r => r.line);
chk('b: Retired lines at C121 = predicted count', bl.length === want.length, bl.length + ' vs ' + want.length);
const byPop = {}; bl.forEach(r => (byPop[s(r.POPID)] = byPop[s(r.POPID)] || []).push(s(r.EventText)));
const wrong = want.filter(w => !byPop[w.pop] || byPop[w.pop].length !== 1 || byPop[w.pop][0] !== w.line);
chk('b: one line per predicted citizen, words exact', wrong.length === 0, wrong.map(w => w.pop + ' ' + JSON.stringify(byPop[w.pop])).join('; '));
const sl = Object.fromEntries(obj(T('b-post', 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
let cells = 0, bad = [], gone = [];
P.rows.forEach(r => { const row = sl[r.pop]; if (!row) { gone.push(r.pop); return; }
  Object.entries(r.moved).forEach(([c, v]) => { cells++; if (s(row[c]) !== s(v[1])) bad.push(r.pop + ' ' + c + ' ' + s(row[c]) + ' != ' + s(v[1])); }); });
chk('b: predicted cells hold at the end of C121', bad.length === 0, cells + ' cells, ' + bad.length + ' off' + (bad.length ? ': ' + bad.slice(0, 8).join('; ') : '') + (gone.length ? ' | not on ledger: ' + gone.join(',') : ''));
chk('b2: no catch-up line at C122', B2.length === 0 || B2.every(x => B.indexOf(x) >= 0), B2.length);
chk('b2: 0 Retired lines at C122', retiredAt('b2-post', 122).length === 0, retiredAt('b2-post', 122).length);
chk('Engine_Errors: b and b2 add none over a', ee('b-post') === ee('a-post') && ee('b2-post') === ee('b-post'), ee('a-post') + '/' + ee('b-post') + '/' + ee('b2-post'));
for (const arm of ['a', 'b', 'b2']) { const f = path.join(__dirname, 'logs', 'fire-' + arm + '.out'); const g = fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(/ghost-skipped/g) || []).length : 'n/a'; console.log('ghost-skipped in fire-' + arm + ': ' + g); }
console.log(fail ? 'READ FAIL (' + fail + ')' : 'READ PASS');
process.exit(fail ? 1 : 0);
