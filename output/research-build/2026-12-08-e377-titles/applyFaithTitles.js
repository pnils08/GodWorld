// engine.377 step 3 (builder 2026-12-06: "Faith leaders' job title names their role", "Yes" to the plan;
// 2026-12-08: "Write all 15, Vermeer 'Bishop'"). RoleType on the 15 leaders' Simulation_Ledger rows,
// "Senior Pastor / Faith Leader" -> "<house's Leader title>, <house>". Engine rules that read the title
// learned the new words at PROD stage 104 (@239). Dry run by default; --apply writes and reads back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const { EXACT15, OLD_TITLE } = require('../2026-12-07-e377-review/titles.js');
const APPLY = process.argv.includes('--apply');
(async () => {
  const data = await sheets.getSheetData('Simulation_Ledger');
  const h = data[0]; const iPop = h.indexOf('POPID'), iRole = h.indexOf('RoleType');
  if (iPop < 0 || iRole < 0) throw new Error('header missing');
  const plan = [];
  for (const [pop, to] of Object.entries(EXACT15)) {
    const idxs = data.map((r, i) => String(r[iPop]).trim() === pop ? i : -1).filter(i => i > 0);
    if (idxs.length !== 1) throw new Error(pop + ' rows found: ' + idxs.length);
    const from = String(data[idxs[0]][iRole]).trim();
    if (from !== OLD_TITLE) throw new Error(pop + ' RoleType now "' + from + '", expected "' + OLD_TITLE + '"');
    plan.push({ pop, sheetRow: idxs[0] + 1, from, to });
  }
  if (plan.length !== 15) throw new Error('planned ' + plan.length + ', expected 15');
  console.log(plan.map(p => `${p.pop} row ${p.sheetRow}: "${p.from}" -> "${p.to}"`).join('\n'));
  if (!APPLY) return console.log('dry run, ' + plan.length + ' planned');
  for (const p of plan) await sheets.updateCell('Simulation_Ledger', p.sheetRow, 'RoleType', p.to);
  const back = await sheets.getSheetData('Simulation_Ledger');
  let ok = 0;
  for (const p of plan) {
    const r = back[p.sheetRow - 1];
    if (String(r[iPop]).trim() === p.pop && String(r[iRole]).trim() === p.to) ok++;
    else console.log('READBACK MISMATCH', p.pop, JSON.stringify(r[iRole]));
  }
  console.log('WROTE ' + plan.length + ', read back ' + ok + ' of ' + plan.length);
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
