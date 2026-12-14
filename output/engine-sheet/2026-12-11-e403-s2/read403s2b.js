// engine.403 step 2 bench — the readers read403s2.js did not count:
// crime quality of life, the credit factor, the ten-week verdict, household rent-crisis rows, moves per Cycle, run times.
const fs = require('fs');
const { load } = require('./tabdiff.js');
const objs = (l, t) => { const x = load(l, t + '.json.gz'); return x.slice(1).map((r) => Object.fromEntries(x[0].map((h, i) => [h, r[i]]))); };
const CY = [120, 121, 122, 123], ARMS = ['a', 'b', 'c'];
const HIGH = ['West Oakland', 'Fruitvale', 'Downtown', 'Uptown', 'Jack London', 'Grand Lake', 'Piedmont Ave', 'KONO', 'Rockridge'];

console.log('== 7. Crime quality of life (QolLevel) in the hoods that read above 0 on the old number; C119 | a C120..C123 | b C120..C123');
const q = (l) => Object.fromEntries(objs(l, 'Crime_Metrics').map((r) => [r.Neighborhood, r.QolLevel]));
const q0 = q('a120-pre');
for (const h of HIGH.concat(['Lake Merritt', 'Temescal', 'Laurel', 'Chinatown'])) {
  console.log('  ' + h.padEnd(14), String(q0[h]).padStart(5), '|', CY.map((N) => String(q('a' + N + '-post')[h]).padStart(5)).join(' '), '|', CY.map((N) => String(q('b' + N + '-post')[h]).padStart(5)).join(' '));
}
const bandOf = (v) => (v < 0.35 ? 'A<.35' : v < 0.45 ? 'B<.45' : v < 0.65 ? 'C mid' : v < 0.75 ? 'D<.75' : 'E>=.75');
for (const a of ['a', 'b']) console.log('  arm ' + a + ' hoods per band at C123:', JSON.stringify(Object.values(q(a + '123-post')).reduce((o, v) => { const k = bandOf(Number(v)); o[k] = (o[k] || 0) + 1; return o; }, {})));

console.log('\n== 8. Credit factor term from the pressure cell (max(0, pressure − 7) × 0.03), per hood, as read at each fire (last Cycle\'s cell)');
for (const a of ['a', 'b']) {
  for (const N of CY) {
    const m = objs(a + N + '-pre', 'Neighborhood_Map'); const last = {};
    m.forEach((r) => { last[r.Neighborhood] = Number(r.HousingPressure) || 0; });
    const hit = Object.entries(last).filter(([, p]) => p > 7).map(([h, p]) => h + ' +' + (Math.round((p - 7) * 3) / 100));
    console.log('  arm ' + a + ' C' + N + ': ' + (hit.length ? hit.join(', ') : 'none'));
  }
}

console.log('\n== 9. Ten-week verdict lines written per fire (LifeHistory: "ten weeks in")');
for (const a of ARMS) console.log('  arm ' + a + ': ' + CY.map((N) => {
  const stamp = 'Y' + (Math.floor((N - 1) / 52) + 1) + 'C' + (((N - 1) % 52) + 1) + ' — ';
  const L = objs(a + N + '-post', 'Simulation_Ledger'); let w = 0, s = 0; const who = [];
  L.forEach((r) => { String(r.LifeHistory || '').split('\n').forEach((ln) => { if (ln.indexOf(stamp) === 0 && /ten weeks in/.test(ln)) { if (/the move worked/.test(ln)) w++; else s++; who.push(r.POPID + ' ' + r.MigrationReason + ' ' + r.Neighborhood); } }); });
  return 'C' + N + ' worked ' + w + ' / same problems ' + s + (who.length ? ' [' + who.join('; ') + ']' : '');
}).join(' | '));

console.log('\n== 10. The household engine\'s own rent-crisis rows per fire (RENT_BURDEN_CRISIS hooks, HOUSEHOLD_DISSOLVED hooks, households dissolved)');
for (const a of ARMS) console.log('  arm ' + a + ': ' + CY.map((N) => {
  const H = objs(a + N + '-post', 'Story_Hook_Deck').filter((h) => Number(h.Cycle) === N);
  const D = objs(a + N + '-post', 'Household_Ledger').filter((h) => Number(h.DissolvedCycle) === N);
  return 'C' + N + ' crisis ' + H.filter((h) => h.HookType === 'RENT_BURDEN_CRISIS').length + ', dissolved-hook ' + H.filter((h) => h.HookType === 'HOUSEHOLD_DISSOLVED').length + ', rows dissolved ' + D.length;
}).join(' | '));

console.log('\n== 11. Moves per Cycle: households that moved in both a and b, and where each went');
for (const N of CY) {
  const mv = (a) => { const pre = Object.fromEntries(objs(a + N + '-pre', 'Simulation_Ledger').map((r) => [r.POPID, r.Neighborhood])); const o = {}; objs(a + N + '-post', 'Simulation_Ledger').forEach((r) => { if (Number(r.MigratedCycle) === N && pre[r.POPID] && pre[r.POPID] !== r.Neighborhood) o[r.POPID] = pre[r.POPID] + ' -> ' + r.Neighborhood; }); return o; };
  const A = mv('a'), B = mv('b'); const both = Object.keys(A).filter((p) => B[p]);
  console.log('  C' + N + ': a ' + Object.keys(A).length + ' people, b ' + Object.keys(B).length + ', in both ' + both.length + (both.length ? ' — ' + both.map((p) => p + ' a: ' + A[p] + ' / b: ' + B[p]).join('; ') : ''));
}

console.log('\n== 12. Run time per fire (ms)');
for (const a of ARMS) console.log('  arm ' + a + ': ' + CY.map((N) => { try { const j = JSON.parse(fs.readFileSync('logs/fire-' + a + N + '.out', 'utf8').split('\n').filter((l) => !/injected env/.test(l)).join('\n')); return 'C' + N + ' ' + j.resp.ranMs + ' (' + j.resp.state + ')'; } catch (e) { return 'C' + N + ' ?'; } }).join(', '));
