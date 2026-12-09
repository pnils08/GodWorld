// Builder 2026-12-08 ("yes mint the business"): the sangha is already BIZ-00087 (Lake Merritt Mindfulness Sangha, Faith
// Organization, Downtown); the 12-05 employer fix (faithEmployerFix.js) pointed 15 leaders at their houses and left Tao Lee
// (POP-00764) on BIZ-00028. One cell: his EmployerBizId -> BIZ-00087, checked before, read back after.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0];
  const iPop = h.indexOf('POPID'), iEmp = h.indexOf('EmployerBizId'), iRole = h.indexOf('RoleType'), iStat = h.indexOf('Status'), iName = h.indexOf('Name');
  const idx = d.map((r, i) => String(r[iPop]).trim() === 'POP-00764' ? i : -1).filter(i => i > 0);
  if (idx.length !== 1) throw new Error('rows ' + idx.length);
  const r = d[idx[0]]; console.log('now:', r[iName], '|', r[iStat], '|', r[iRole], '|', r[iEmp]);
  if (String(r[iEmp]).trim() !== 'BIZ-00028') throw new Error('employer is ' + r[iEmp] + ', expected BIZ-00028');
  const bl = await sheets.getSheetAsObjects('Business_Ledger'); const b = bl.find(x => x.BIZ_ID === 'BIZ-00087');
  if (!b || String(b.Name).trim() !== 'Lake Merritt Mindfulness Sangha') throw new Error('BIZ-00087 is ' + (b && b.Name));
  if (!process.argv.includes('--apply')) return console.log('dry: would set row', idx[0] + 1, 'EmployerBizId BIZ-00028 -> BIZ-00087');
  await sheets.updateCell('Simulation_Ledger', idx[0] + 1, 'EmployerBizId', 'BIZ-00087');
  const back = (await sheets.getSheetData('Simulation_Ledger'))[idx[0]];
  console.log('read back:', back[iPop], back[iEmp], back[iEmp] === 'BIZ-00087' ? 'OK' : 'MISMATCH');
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
