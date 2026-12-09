// engine.389 hold bench readback: pre<N-1> vs post<N> on the bench. The 37 held: Income must not move by a floor (an event
// may still move it — named); every other Income move listed; Engine_Run_Log's Phase5-GenerationalWealth line. usage: node check.js <pre> <post>
const fs = require('fs');
const [a, b] = process.argv.slice(2);
const pre = JSON.parse(fs.readFileSync('snaps/' + a + '/Simulation_Ledger.json')), post = JSON.parse(fs.readFileSync('snaps/' + b + '/Simulation_Ledger.json'));
const held = fs.readFileSync('../2026-12-09-g-ec54-tech-title/holdcell.txt', 'utf8').trim().split(',');
const pred = new Set(['POP-00132', 'POP-00234', 'POP-00239', 'POP-00266', 'POP-00292', 'POP-00350', 'POP-00522', 'POP-00535', 'POP-00676', 'POP-00677', 'POP-00812', 'POP-00836', 'POP-00868', 'POP-00872', 'POP-00899']);
const H = pre[0], iI = H.indexOf('Income'), iS = H.indexOf('Status'), iR = H.indexOf('RoleType'), iE = H.indexOf('EmployerBizId'), iC = H.indexOf('CareerStage');
const P = {}; post.slice(1).forEach(r => P[r[0]] = r);
let heldMoved = 0;
held.forEach(p => { const r0 = pre.find(r => r[0] === p), r1 = P[p];
  if (!r1) { console.log('HELD gone from ledger', p); return; }
  if (Number(r0[iI]) !== Number(r1[iI])) { heldMoved++; console.log('HELD MOVED', p, r0[iI], '→', r1[iI], '|', r0[iS], '→', r1[iS], '|', r0[iR], '→', r1[iR], '|', r0[iE], '→', r1[iE], '|', r0[iC], '→', r1[iC]); } });
console.log('held 37: Income moved', heldMoved);
const moves = pre.slice(1).filter(r => P[r[0]] && Number(r[iI]) !== Number(P[r[0]][iI])).map(r => [r[0], r[iI], P[r[0]][iI], r[iS] + '→' + P[r[0]][iS], String(r[iR]).slice(0, 30) + (r[iR] !== P[r[0]][iR] ? ' → ' + String(P[r[0]][iR]).slice(0, 30) : '')]);
console.log('all Income moves', moves.length, '| predicted floor moves seen', moves.filter(m => pred.has(m[0])).length, 'of', pred.size);
moves.filter(m => !pred.has(m[0])).forEach(m => console.log('  other', m.join(' | ')));
pred.forEach(p => { const m = moves.find(x => x[0] === p); if (!m) console.log('  predicted, not moved:', p); });
const RL = JSON.parse(fs.readFileSync('snaps/' + b + '/Engine_Run_Log.json')); const last = RL[RL.length - 1]; const s = String(last[6]);
console.log('run log', last[0], (s.match(/\{"phase":"Phase5-GenerationalWealth"[^}]*\}/) || ['no wealth line'])[0]);
const EE = JSON.parse(fs.readFileSync('snaps/' + b + '/Engine_Errors.json')); console.log('Engine_Errors rows', EE.length - 1);
