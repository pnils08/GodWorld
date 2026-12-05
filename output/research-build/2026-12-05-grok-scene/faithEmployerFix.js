// Builder 2026-12-05: "The 16th faith leader just need their employer changed to the correct business".
// 15 leaders -> their own house's BIZ (Faith_Organizations.Leader -> Organization -> Business_Ledger.Name). Rev. Han (POP-00954) has no house: untouched.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const MAP = {
  'POP-00753':'BIZ-00093','POP-00754':'BIZ-00078','POP-00755':'BIZ-00088','POP-00756':'BIZ-00081','POP-00757':'BIZ-00061',
  'POP-00758':'BIZ-00082','POP-00759':'BIZ-00085','POP-00760':'BIZ-00092','POP-00761':'BIZ-00080','POP-00762':'BIZ-00079',
  'POP-00763':'BIZ-00290','POP-00765':'BIZ-00291','POP-00766':'BIZ-00292','POP-00767':'BIZ-00293','POP-00768':'BIZ-00084'};
const APPLY = process.argv.includes('--apply');
(async () => {
  const data = await sheets.getSheetData('Simulation_Ledger');
  const h = data[0]; const iPop = h.indexOf('POPID'), iEmp = h.indexOf('EmployerBizId'), iRole = h.indexOf('RoleType');
  if (iPop < 0 || iEmp < 0) throw new Error('header missing');
  const biz = await sheets.getSheetData('Business_Ledger'); const bh = biz[0]; const bi = bh.indexOf('BIZ_ID');
  const bizIds = new Set(biz.slice(1).map(r => String(r[bi]).trim()));
  const plan = [];
  for (const [pop, to] of Object.entries(MAP)) {
    const idxs = data.map((r, i) => String(r[iPop]).trim() === pop ? i : -1).filter(i => i > 0);
    if (idxs.length !== 1) throw new Error(pop + ' rows found: ' + idxs.length);
    const r = data[idxs[0]];
    if (String(r[iEmp]).trim() !== 'BIZ-00028') throw new Error(pop + ' employer now ' + r[iEmp] + ', expected BIZ-00028');
    if (!/faith leader|pastor/i.test(r[iRole])) throw new Error(pop + ' role ' + r[iRole]);
    if (!bizIds.has(to)) throw new Error(to + ' not on Business_Ledger');
    plan.push({ pop, sheetRow: idxs[0] + 1, from: r[iEmp], to });
  }
  console.log(plan.map(p => `${p.pop} row ${p.sheetRow}: ${p.from} -> ${p.to}`).join('\n'));
  if (!APPLY) return console.log('dry run, ' + plan.length + ' planned');
  for (const p of plan) await sheets.updateCell('Simulation_Ledger', p.sheetRow, 'EmployerBizId', p.to);
  const back = await sheets.getSheetData('Simulation_Ledger');
  let ok = 0; for (const p of plan) { const r = back[p.sheetRow - 1]; if (String(r[iPop]).trim() === p.pop && String(r[iEmp]).trim() === p.to) ok++; else console.log('READBACK MISMATCH', p.pop); }
  console.log('WROTE ' + plan.length + ', read back ' + ok + ' of ' + plan.length);
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
