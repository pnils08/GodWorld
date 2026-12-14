// engine.396 Task 1 bench read (local, read-only on the two post snapshots): what differs between arm a (PROD) and arm b (candidate).
const { load } = require('./tabdiff.js');
const DIALS = ['privateSchoolQuality', 'settleHouseholdTwoAt', 'settleHouseholdOneAt', 'settleSchoolTwoAt', 'settleSchoolOneAt', 'settleRoughDropoutShare', 'graduationFourYearAt'];
const wc = (l) => load(l, 'World_Config.json.gz'), sl = (l) => load(l, 'Simulation_Ledger.json.gz'), ee = (l) => load(l, 'Engine_Errors.json.gz');
for (const l of ['a-pre', 'a-post', 'b-pre', 'b-post']) { const w = wc(l); console.log(l + ' World_Config dial rows: ' + DIALS.map(k => { const r = w.find(x => x[0] === k); return k + '=' + (r ? r[1] : '—'); }).join(' ')); }
const keysA = new Set(wc('a-post').map(r => r[0])), onlyB = wc('b-post').filter(r => !keysA.has(r[0])).map(r => r[0]);
console.log('World_Config keys only on b-post: ' + JSON.stringify(onlyB));
const A = sl('a-post'), B = sl('b-post'), P = sl('b-pre'), h = A[0], iP = h.indexOf('POPID');
const TIME = /^(lastupdated|timestamp)$/i;
let diffRows = 0; const cells = {};
const bByPop = new Map(B.slice(1).map(r => [r[iP], r])), pByPop = new Map(P.slice(1).map(r => [r[iP], r]));
for (const r of A.slice(1)) { const s = bByPop.get(r[iP]); if (!s) { console.log('row missing on b: ' + r[iP]); continue; }
  const d = h.filter((k, i) => !TIME.test(k) && JSON.stringify(r[i] === undefined ? '' : r[i]) !== JSON.stringify(s[i] === undefined ? '' : s[i]));
  if (d.length) { diffRows++; d.forEach(k => { (cells[k] = cells[k] || []).push(r[iP] + ' a=' + JSON.stringify(r[h.indexOf(k)]).slice(0, 80) + ' b=' + JSON.stringify(s[h.indexOf(k)]).slice(0, 80) + ' pre=' + JSON.stringify((pByPop.get(r[iP]) || [])[h.indexOf(k)]).slice(0, 80)); }); } }
console.log('Simulation_Ledger rows ' + (A.length - 1) + '/' + (B.length - 1) + '; rows differing a vs b (time columns aside): ' + diffRows);
Object.keys(cells).forEach(k => { console.log('  ' + k + ': ' + cells[k].length); cells[k].slice(0, 8).forEach(x => console.log('     ' + x)); });
const iB = h.indexOf('BirthYear'), iC = h.indexOf('ClockMode'), iQ = h.indexOf('SchoolQuality'), iS = h.indexOf('Status');
const minors = (T) => T.slice(1).filter(r => Number(r[iB]) > 2024 && !/deceased|inactive/i.test(String(r[iS])));
console.log('minors a ' + minors(A).length + ' b ' + minors(B).length + '; GAME minors on b: ' + minors(B).filter(r => String(r[iC]).toUpperCase() === 'GAME').map(r => r[iP] + ' pre ' + (pByPop.get(r[iP]) || [])[iQ] + ' a ' + (A.slice(1).find(x => x[iP] === r[iP]) || [])[iQ] + ' b ' + r[iQ]).join('; '));
console.log('Engine_Errors rows: a-pre ' + (ee('a-pre').length - 1) + ' a-post ' + (ee('a-post').length - 1) + ' b-pre ' + (ee('b-pre').length - 1) + ' b-post ' + (ee('b-post').length - 1));
const eA = new Set(ee('a-post').slice(1).map(r => JSON.stringify(r.slice(1, 4)))); ee('b-post').slice(1).filter(r => !eA.has(JSON.stringify(r.slice(1, 4)))).forEach(r => console.log('  only on b: ' + JSON.stringify(r).slice(0, 300)));
