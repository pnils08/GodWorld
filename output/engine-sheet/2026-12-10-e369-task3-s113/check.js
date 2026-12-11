// engine.369 Task 3 bench readback (read-only, local snapshots only). usage: node check.js <120|121|122>
// Reads snaps/<pre>/ and snaps/post<N>/ (pre = pre120 for 120, post<N-1> otherwise) and, at 121, predict-bench-c121.json.
const fs = require('fs'), path = require('path');
const N = Number(process.argv[2]); const S = path.join(__dirname, 'snaps');
const preL = N === 120 ? 'pre120' : 'post' + (N - 1), postL = 'post' + N;
const ld = (l, t) => { const f = path.join(S, l, t + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const objs = v => { if (!v || !v.length) return []; const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const cyc = v => Number(String(v).replace(/^C/, '').trim());
const s = v => String(v == null ? '' : v).trim();
const W = ['Status', 'Income', 'EmployerBizId', 'FormerEmployerBizId', 'RoleType', 'CareerStage', 'DialState', 'StatusStartCycle'];
const out = []; const p = (...a) => out.push(a.join(' '));
const L0 = objs(ld(preL, 'Simulation_Ledger')), L1 = objs(ld(postL, 'Simulation_Ledger'));
const by0 = Object.fromEntries(L0.map(r => [s(r.POPID), r])), by1 = Object.fromEntries(L1.map(r => [s(r.POPID), r]));
const LH = objs(ld(postL, 'LifeHistory_Log')).filter(r => cyc(r.Cycle) === N);
const lhBy = {}; LH.forEach(r => (lhBy[s(r.POPID)] = lhBy[s(r.POPID)] || []).push(s(r.EventTag)));
const retiredLH = LH.filter(r => s(r.EventTag) === 'Retired');
const wc = ld(postL, 'World_Config') || []; const g = k => { const r = wc.find(x => x[0] === k); return r ? r[1] : 'absent'; };
p(`== C${N} readback (${preL} -> ${postL})`);
p('WC retireeCatchUpCycle', JSON.stringify(g('retireeCatchUpCycle')), typeof g('retireeCatchUpCycle'), '| retireeKeepsJob', JSON.stringify(g('retireeKeepsJob')), '| cycleCount', g('cycleCount'));
// Engine_Errors
const E0 = (ld(preL, 'Engine_Errors') || []).slice(1).map(r => JSON.stringify(r)); const E1 = (ld(postL, 'Engine_Errors') || []).slice(1);
const newE = E1.filter(r => !E0.includes(JSON.stringify(r)));
p('Engine_Errors', E0.length, '->', E1.length, '| new', newE.length, '| naming engine.369/generational/catch-up', newE.filter(r => /engine\.369|generational|catch-?up|retiree/i.test(JSON.stringify(r))).length);
newE.forEach(r => p('  EE', JSON.stringify([r[1], r[2], s(r[3]).slice(0, 200)])));
// Engine_Run_Log: the Logger line
const RL = JSON.stringify((ld(postL, 'Engine_Run_Log') || []).filter(r => s(r[0]).replace(/^~/, '') === String(N)));
const m = RL.match(/engine\.369 Task 3 catch-up C\d+: \{[^}]*\}/g);
p('Engine_Run_Log C' + N + ' rows', (ld(postL, 'Engine_Run_Log') || []).filter(r => s(r[0]).replace(/^~/, '') === String(N)).length, '| catch-up log line', m ? JSON.stringify(m) : 'absent', '| "engine.369 config ready" seen', /engine\.369 config ready: seeded \d+/.test(RL) ? RL.match(/engine\.369 config ready: seeded \d+ row\(s\)/g).join(',') : 'absent');
p('LifeHistory_Log C' + N + ' rows', LH.length, '| EventTag Retired', retiredLH.length, '| EventTag Retirement', LH.filter(r => s(r.EventTag) === 'Retirement').length);
// Retired rows in the pass = Status Retired BEFORE this fire
const passPops = L0.filter(r => s(r.Status).toLowerCase() === 'retired').map(r => s(r.POPID));
p('Retired before fire', passPops.length, '| Retired after', L1.filter(r => s(r.Status).toLowerCase() === 'retired').length);
L1.filter(r => s(r.Status).toLowerCase() === 'retired' && !passPops.includes(s(r.POPID))).forEach(r => p('  NEWLY RETIRED this fire (not in pass):', s(r.POPID), s(r.First), s(r.Last), '| was', by0[s(r.POPID)] ? s(by0[s(r.POPID)].Status) : 'new row', '| tags', JSON.stringify(lhBy[s(r.POPID)] || [])));
passPops.filter(pp => !by1[pp] || s(by1[pp].Status).toLowerCase() !== 'retired').forEach(pp => p('  LEFT RETIRED:', pp, by1[pp] ? s(by1[pp].Status) : 'row gone', JSON.stringify(lhBy[pp] || [])));
// Cell changes on pass rows
let pred = null; if (N === 121) pred = JSON.parse(fs.readFileSync(path.join(__dirname, 'predict-bench-c121.json'), 'utf8'));
const pBy = pred ? Object.fromEntries(pred.rows.map(r => [r.pop, r])) : {};
const cols = ['Income', 'EmployerBizId', 'FormerEmployerBizId', 'RoleType', 'CareerStage'];
let mism = 0, match = 0, changedRows = 0, dsOnly = 0;
for (const pp of passPops) {
  const a = by0[pp], b = by1[pp]; if (!b) continue;
  const ch = W.filter(c => s(a[c]) !== s(b[c]));
  if (pred) {
    const pr = pBy[pp]; if (!pr) { p('  NO PREDICTION ROW', pp); mism++; continue; }
    for (const c of cols) { const want = pr.moved[c] ? s(pr.moved[c][1]) : s(a[c]); if (s(b[c]) !== want) { mism++; p('  MISMATCH', pp, c, 'pred', JSON.stringify(want), 'got', JSON.stringify(s(b[c])), '| tags', JSON.stringify(lhBy[pp] || [])); } else match++; }
    const lines = retiredLH.filter(r => s(r.POPID) === pp).map(r => s(r.EventText));
    if (pr.line === null && lines.length) { mism++; p('  LINE NOT PREDICTED', pp, JSON.stringify(lines)); }
    if (pr.line !== null && (lines.length !== 1 || lines[0] !== pr.line)) { mism++; p('  LINE MISMATCH', pp, 'pred', JSON.stringify(pr.line), 'got', JSON.stringify(lines)); }
    if (pr.line !== null) { const cell = s(b.LifeHistory); if (cell.indexOf(pr.line) < 0) p('  note: line not in cell', pp, '(folded?)', cell.indexOf('[Retired]') >= 0 ? 'cell has [Retired]' : 'no [Retired] in cell'); }
  }
  if (ch.length) { changedRows++; if (ch.every(c => c === 'DialState')) { dsOnly++; continue; } if (!pred || ch.some(c => !cols.includes(c))) p('  ' + pp, s(b.First), s(b.Last), ch.map(c => c === 'DialState' ? 'DialState' : `${c} ${JSON.stringify(s(a[c]))}->${JSON.stringify(s(b[c]))}`).join('; '), '| C' + N + ' tags', JSON.stringify(lhBy[pp] || [])); }
}
p('pass rows with any watched cell changed', changedRows, '| of which DialState only', dsOnly, pred ? `| predicted cells matched ${match}, mismatches ${mism}` : '');
// Retired lines on rows outside the pass / duplicates
const perPop = {}; retiredLH.forEach(r => perPop[s(r.POPID)] = (perPop[s(r.POPID)] || 0) + 1);
Object.entries(perPop).filter(([k, v]) => v > 1 || !passPops.includes(k)).forEach(([k, v]) => p('  RETIRED LINE ANOMALY', k, 'count', v, passPops.includes(k) ? '' : 'not a pass row'));
// Kept rows
for (const k of ['POP-00128', 'POP-00129', 'POP-00755']) { const a = by0[k], b = by1[k]; if (a && b) p('kept', k, 'employer', JSON.stringify(s(a.EmployerBizId)), '->', JSON.stringify(s(b.EmployerBizId)), '| title', JSON.stringify(s(a.RoleType)), '->', JSON.stringify(s(b.RoleType)), '| former', JSON.stringify(s(b.FormerEmployerBizId))); }
// Active rows: FormerEmployerBizId or a Retired prefix moved without leaving Active
const actTouched = L1.filter(r => { const a = by0[s(r.POPID)]; return a && s(a.Status).toLowerCase() !== 'retired' && s(r.Status).toLowerCase() !== 'retired' && (s(a.FormerEmployerBizId) !== s(r.FormerEmployerBizId) || (/^retired /i.test(s(r.RoleType)) && !/^retired /i.test(s(a.RoleType)))); });
p('non-Retired rows with FormerEmployerBizId or Retired-title moved', actTouched.length); actTouched.forEach(r => p('  ', s(r.POPID), s(r.Status), JSON.stringify(lhBy[s(r.POPID)] || [])));
// DialState on rows that got a Retired line
const dsCh = retiredLH.map(r => s(r.POPID)).filter(pp => by0[pp] && by1[pp] && s(by0[pp].DialState) !== s(by1[pp].DialState));
p('rows with a Retired line:', retiredLH.length, '| DialState changed on', dsCh.length);
dsCh.forEach(pp => { let d = ''; try { const a = JSON.parse(s(by0[pp].DialState)), b = JSON.parse(s(by1[pp].DialState)); d = Object.keys(Object.assign({}, a, b)).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(k => k + ' ' + JSON.stringify(a[k]) + '->' + JSON.stringify(b[k])).join('; '); } catch (e) { d = 'unparsed'; } p('  DS', pp, d.slice(0, 300), '| other C' + N + ' tags', JSON.stringify((lhBy[pp] || []).filter(t => t !== 'Retired'))); });
// Dial_Moves
const DM = ld(postL, 'Dial_Moves');
if (!DM) p('Dial_Moves absent'); else { const h = DM[0]; const hit = DM.slice(1).filter(r => r.some(x => /^Retired$/.test(s(x)) || /\bRetired\b/.test(s(x)) && /tag/i.test(h.join()))); p('Dial_Moves rows whose Why names (Retired)', DM.slice(1).filter(r => /\(Retired\)|\bRetired\b/.test(s(r[10]))).length, '| Why naming (Retirement)', DM.slice(1).filter(r => /Retirement/.test(s(r[10]))).map(r => s(r[1])).filter((x, i, a) => a.indexOf(x) === i).join(',')); p('Dial_Moves header', JSON.stringify(h), '| rows', DM.length - 1, '| rows with a cell exactly "Retired"', DM.slice(1).filter(r => r.some(x => s(x) === 'Retired')).length); }
// Story decks: "some time back"
for (const t of ['Story_Seed_Deck', 'Story_Hook_Deck']) { const v = ld(postL, t); if (!v) { p(t, 'absent'); continue; } const h = v[0]; const ic = h.indexOf('Cycle'); const rows = v.slice(1).filter(r => ic < 0 || cyc(r[ic]) === N); p(t, 'C' + N + ' rows', rows.length, '| containing "some time back"', rows.filter(r => /some time back/i.test(JSON.stringify(r))).length, '| containing "Retired from"', rows.filter(r => /Retired from/i.test(JSON.stringify(r))).length); }
console.log(out.join('\n'));
