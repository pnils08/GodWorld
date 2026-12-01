// civic.51 third candidate (3b7c85886: M11 hood retail/nightlife + a pass is news once). Reads snap-m11-*.json, log-m11-*.txt and the
// second round's control (snap-m13-control-*.json).   node output/engine-sheet/2026-11-30-c51m/compare4.js
const fs = require('fs'), path = require('path');
const rd = l => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'snap-' + l + '.json'), 'utf8')); } catch (_) { return null; } };
const lg = l => { try { return fs.readFileSync(path.join(__dirname, 'log-' + l + '.txt'), 'utf8').split('\n'); } catch (_) { return null; } };
const f3 = n => (n >= 0 ? '+' : '') + n.toFixed(3);
const bal = s => s.treasury.length ? Number(s.treasury[s.treasury.length - 1].BalanceAfter) : NaN;
const cells = (a, b) => { let n = 0, w = 0; for (const h of Object.keys(a.hoods)) for (const k of Object.keys(a.hoods[h])) { const d = Math.abs(a.hoods[h][k] - b.hoods[h][k]); if (d > 1e-9) { n++; w = Math.max(w, d); } } return { n, w }; };
const draws = l => { const m = (l || []).map(x => /rng draws?[^0-9]*(\d+)/i.exec(x) || /(\d+) draws/i.exec(x)).filter(Boolean); return m.length ? m[m.length - 1][1] : '?'; };

console.log('#1 M11 off (no hoodOwn start Cycle, no motions) against the second round\'s control — must be the same world');
for (const i of [1, 2, 3, 4]) {
  const a = rd('m11-off-' + i), b = rd('m13-control-' + i); if (!a || !b) { console.log('  fire ' + i + ': snapshot missing'); continue; }
  const c = cells(a, b); const dm = Object.keys(a.demo).filter(h => JSON.stringify(a.demo[h]) !== JSON.stringify(b.demo[h])).length;
  console.log('  fire ' + i + ' C' + a.cycle + ': hood cells differing ' + c.n + (c.n ? ' (largest ' + c.w.toFixed(3) + ')' : '') + ' | demographics rows differing ' + dm + ' | approvals ' + (JSON.stringify(a.offices) === JSON.stringify(b.offices) ? 'same' : 'DIFFER') +
    ' | treasury ' + (bal(a) === bal(b) ? 'same' : bal(a) + ' vs ' + bal(b)) + ' | Engine_Errors ' + a.engineErrors + ' / ' + b.engineErrors);
}

console.log('\n#2 M11 on (full weight from fire 1) against off — RetailVitality and NightlifeProfile, every hood, fire 1');
{
  const a = rd('m11-on-1'), b = rd('m11-off-1');
  if (a && b) {
    const rows = Object.keys(b.hoods).map(h => ({ h, r0: b.hoods[h].RetailVitality, r1: a.hoods[h].RetailVitality, n0: b.hoods[h].NightlifeProfile, n1: a.hoods[h].NightlifeProfile, s: a.hoods[h].Sentiment - b.hoods[h].Sentiment, e: a.hoods[h].EventAttractiveness - b.hoods[h].EventAttractiveness }));
    rows.sort((x, y) => y.r1 / y.r0 - x.r1 / x.r0);
    rows.forEach(r => console.log('  ' + r.h.padEnd(18) + 'retail ' + r.r0.toFixed(2).padStart(6) + ' → ' + r.r1.toFixed(2).padStart(6) + ' (×' + (r.r1 / r.r0).toFixed(3) + ') | nightlife ' + r.n0.toFixed(2).padStart(6) + ' → ' + r.n1.toFixed(2).padStart(6) + ' (×' + (r.n0 ? (r.n1 / r.n0).toFixed(3) : '-') + ') | mood ' + f3(r.s) + ' event ' + f3(r.e)));
    const sum = k => [Object.values(b.hoods).reduce((t, x) => t + x[k], 0), Object.values(a.hoods).reduce((t, x) => t + x[k], 0)];
    console.log('  city sum retail off / on: ' + sum('RetailVitality').map(x => x.toFixed(2)).join(' / ') + ' | nightlife: ' + sum('NightlifeProfile').map(x => x.toFixed(2)).join(' / '));
    console.log('  approvals ' + (JSON.stringify(a.offices) === JSON.stringify(b.offices) ? 'same' : 'differ: ' + a.offices.join(', ') + ' || ' + b.offices.join(', ')) + ' | treasury ' + (bal(a) === bal(b) ? 'same' : bal(a) + ' vs ' + bal(b)));
    const la = lg('m11-on-1') || [], lb = lg('m11-off-1') || [];
    la.filter(l => /M11/.test(l)).forEach(l => console.log('  on log: ' + l.slice(0, 900)));
    console.log('  off log M11 lines: ' + lb.filter(l => /M11/.test(l)).length);
    const skip = l => /M11|civic\.51 config|\bms\b|totalMs|elapsed|\d+ s\b|checkpoint|resum|^source: Engine_Run_Log|^Execution started|^\s*$/i.test(l);
    const A = la.filter(l => !skip(l)), B = lb.filter(l => !skip(l)); let k = 0; while (k < A.length && k < B.length && A[k] === B[k]) k++;
    console.log('  fire-1 run log on vs off: ' + (k >= A.length && k >= B.length ? 'the same line for line apart from the M11 line' : 'same for ' + k + ' of ' + A.length + '/' + B.length + ' lines, then\n     on : ' + String(A[k]).slice(0, 240) + '\n     off: ' + String(B[k]).slice(0, 240)));
  } else console.log('  snapshot missing');
  for (const i of [2, 3, 4]) { const a = rd('m11-on-' + i), b = rd('m11-off-' + i); if (!a || !b) continue; const r = h => (a.hoods[h].RetailVitality / b.hoods[h].RetailVitality).toFixed(3);
    console.log('  fire ' + i + ' retail on ÷ off: ' + Object.keys(b.hoods).map(h => h.slice(0, 9) + ' ' + r(h)).join(', ') + ' | Engine_Errors ' + a.engineErrors + ' / ' + b.engineErrors); }
}

console.log('\n#3 M11 on with motions (shopping passes on Dimond) against M11 on, no motions');
const TARGET = { Rockridge: 'event passed', Glenview: 'park failed', Dimond: 'shopping passed', Laurel: 'school passed', Fruitvale: 'clinic passed' };
for (const i of [1, 2, 3, 4]) {
  const m = rd('m11-onmotions-' + i), c = rd('m11-on-' + i); if (!m || !c) { console.log('  fire ' + i + ': snapshot missing'); continue; }
  console.log('  == fire ' + i + ' C' + m.cycle + ' | treasury motions − none ' + (bal(m) - bal(c)) + ' | Engine_Errors ' + m.engineErrors + ' / ' + c.engineErrors + ' | approvals ' + (JSON.stringify(m.offices) === JSON.stringify(c.offices) ? 'same' : 'differ'));
  const cols = Object.keys(c.hoods[Object.keys(c.hoods)[0]]); let others = 0;
  for (const h of Object.keys(c.hoods)) {
    const d = {}; cols.forEach(k => { d[k] = m.hoods[h][k] - c.hoods[h][k]; });
    if (TARGET[h]) console.log('     ' + (h + ' (' + TARGET[h] + ')').padEnd(28) + cols.map(k => k.slice(0, 9) + ' ' + f3(d[k])).join(' | ') + ' | retail ×' + (m.hoods[h].RetailVitality / c.hoods[h].RetailVitality).toFixed(4));
    else if (cols.some(k => Math.abs(d[k]) > 1e-9)) others++;
  }
  console.log('     other hoods differing: ' + others);
  const a = lg('m11-onmotions-' + i) || [], b = lg('m11-on-' + i) || [];
  const pick = (L, re) => L.filter(l => re.test(l)).map(l => l.slice(0, 600));
  pick(a, /initiative lift/).forEach(l => console.log('     motions: ' + (/initiative lift[^,;]*/.exec(l) || [l])[0])); pick(b, /initiative lift/).forEach(l => console.log('     none   : ' + (/initiative lift[^,;]*/.exec(l) || [l])[0]));
  pick(a, /M11/).forEach(l => console.log('     motions M11: ' + l.slice(0, 500)));
  pick(a, /motion INIT|motion lapsed|motion not held|motion run over|Passed|Failed/).slice(0, 8).forEach(l => console.log('     ' + l.slice(0, 200)));
}
