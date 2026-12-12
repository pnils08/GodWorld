// engine.286 N31 bench read (local, read-only, from the full snapshots): the aim on each planted citizen, the fire's aim lines,
// the planted rows' applied flag.   node read.js
const { load } = require('./tabdiff.js');
const tab = (l, t) => load(l, t + '.json.gz');
const POPS = ['POP-00539', 'POP-00784', 'POP-00798', 'POP-00874', 'POP-00795', 'POP-00643', 'POP-00797', 'POP-00963', 'POP-00029', 'POP-00025', 'POP-00052', 'POP-00743'];
for (const l of ['a-post', 'b-post', 'c-pre', 'c-post', 'd-pre', 'd-post']) {
  const sl = tab(l, 'Simulation_Ledger'); if (!sl) { console.log(l + ': no snapshot'); continue; }
  const h = sl[0].map(String), iP = h.indexOf('POPID'), iD = h.indexOf('DialState'), iF = h.indexOf('First'), iL = h.indexOf('Last');
  const cols = ['MaritalStatus', 'HouseholdId', 'NumChildren', 'LastPromotionCycle', 'EmployerBizId', 'DebtLevel'].map(c => [c, h.indexOf(c)]);
  console.log('== ' + l);
  for (const p of POPS) {
    const r = sl.find(x => x[iP] === p); if (!r) { console.log('  ' + p + ' missing'); continue; }
    let m = {}; try { m = JSON.parse(r[iD] || '{}').maneuver || {}; } catch (e) { m = { unreadable: true }; }
    console.log('  ' + p + ' ' + (r[iF] + ' ' + r[iL]).padEnd(20) + ' maneuver ' + JSON.stringify(m).padEnd(70) + ' ' + cols.map(c => c[0].slice(0, 5) + '=' + (r[c[1]] === undefined ? '' : r[c[1]])).join(' '));
  }
  const ri = tab(l, 'Reflection_Intake');
  const br = ri.filter(r => String(r[5] || '').indexOf('engine.286 bench') === 0);
  console.log('  bench intake rows ' + br.length + ': ' + br.map(r => r[1].slice(-5) + ':' + (r[11] || '-') + ':' + r[6]).join(' '));
  if (/post/.test(l)) {
    const rl = tab(l, 'Engine_Run_Log') || [];
    const hits = []; rl.forEach(r => r.forEach(c => { String(c).split('\n').forEach(line => { if (/engine\.286 aim|aim sites|aims \{/.test(line)) hits.push(line.slice(0, 700)); }); }));
    [...new Set(hits)].slice(-6).forEach(x => console.log('  LOG ' + x));
    const ee = tab(l, 'Engine_Errors'), pre = tab(l.replace('post', 'pre'), 'Engine_Errors');
    console.log('  Engine_Errors ' + (pre ? pre.length - 1 : '?') + ' -> ' + (ee.length - 1));
  }
}
