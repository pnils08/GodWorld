// Builder 2026-12-08: Winston Clarke (POP-00623) "Still teaching" — RoleType "Retired Teacher" -> "Teacher". One cell, checked as read, read back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0];
  const iPop = h.indexOf('POPID'), iRole = h.indexOf('RoleType'), iSt = h.indexOf('Status'), iEmp = h.indexOf('EmployerBizId');
  const at = d.map((r, i) => String(r[iPop]).trim() === 'POP-00623' ? i : -1).filter(i => i > 0);
  if (at.length !== 1) throw new Error('rows ' + at.length);
  const r = d[at[0]];
  if (r[iRole] !== 'Retired Teacher' || r[iSt] !== 'Active' || r[iEmp] !== 'BIZ-00016') throw new Error('row not as read: ' + [r[iRole], r[iSt], r[iEmp]]);
  if (!process.argv.includes('--apply')) return console.log('dry: row', at[0] + 1, 'RoleType -> Teacher');
  await sheets.updateCell('Simulation_Ledger', at[0] + 1, 'RoleType', 'Teacher');
  const b = (await sheets.getSheetData('Simulation_Ledger'))[at[0]];
  console.log('read back:', b[iPop], b[iRole] === 'Teacher' ? 'OK' : 'MISMATCH ' + b[iRole]);
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
