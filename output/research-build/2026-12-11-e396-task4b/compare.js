// engine.396 Task 4 bench read: a = stage 118, b = candidate at seeds, c = chance 1 + a planted reading.
const { load } = require('./tabdiff.js');
const T = (arm, tab) => { try { return load(arm, tab + '.json.gz'); } catch (e) { return null; } };
const objs = t => t.slice(1).map(r => Object.fromEntries(t[0].map((h, i) => [h, r[i]])));
for (const arm of ['a-post', 'b-post', 'c-post']) { const w = T(arm, 'World_Config'); if (!w) continue; console.log(arm, ['schoolMissedK8Quality', 'schoolMissedK8Chance'].map(k => { const r = w.find(x => x[0] === k); return k + '=' + (r ? r[1] : '—'); }).join(' '), '| School_Roll tab:', T(arm, 'School_Roll') ? 'yes' : 'no'); }
const diff = (x, y) => { const A = T(x, 'Simulation_Ledger'), B = T(y, 'Simulation_Ledger'), AP = T(x.replace('post', 'pre'), 'Simulation_Ledger'), BP = T(y.replace('post', 'pre'), 'Simulation_Ledger'); const h = A[0], ip = h.indexOf('POPID');
  const m = t => new Map(t.slice(1).map(r => [r[ip], r])); const bm = m(B), apm = m(AP), bpm = m(BP); const cols = {}, pre = {}; const ids = [];
  for (const r of A.slice(1)) { const o = bm.get(r[ip]); if (!o) continue; h.forEach((c, i) => { if (/time|stamp|updated/i.test(c)) return; if (String(r[i]) !== String(o[i])) { const p1 = apm.get(r[ip]), p2 = bpm.get(r[ip]); if (p1 && p2 && String(p1[i]) !== String(p2[i])) pre[c] = (pre[c] || 0) + 1; else { cols[c] = (cols[c] || 0) + 1; if (!ids.includes(r[ip])) ids.push(r[ip]); } } }); }
  return { engineDiffs: cols, alreadyDifferentBeforeTheFire: pre, ids: ids.slice(0, 12) }; };
console.log('ledger a vs b:', JSON.stringify(diff('a-post', 'b-post')));
for (const arm of ['a', 'b', 'c']) { const pre = T(arm + '-pre', 'Engine_Errors'), post = T(arm + '-post', 'Engine_Errors'); if (pre && post) { console.log('Engine_Errors', arm, pre.length - 1, '→', post.length - 1); post.slice(pre.length).forEach(r => console.log('   NEW', JSON.stringify(r).slice(0, 220))); } }
if (T('c-post', 'School_Roll')) { console.log('ledger a vs c:', JSON.stringify(diff('a-post', 'c-post')));
  const roll = objs(T('c-post', 'School_Roll')); console.log('roll rows', roll.length, 'marked', roll.filter(r => Number(r.MissedK8Cycle) > 0).map(r => r.POPID + '@' + r.MissedK8Cycle).join(' '), '| readings at 120:', roll.filter(r => Number(r.SeenCycle) === 120).length); }
