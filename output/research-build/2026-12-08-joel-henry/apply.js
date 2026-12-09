// Joel Henry (POP-00299), Plumber, Uptown — EmployerBizId BIZ-00018 (Bay Tribune) → BIZ-00056 (Coastline Construction).
// Builder 2026-12-08: "put joel at a plumbing company"; none exists on Business_Ledger → "A construction firm"
// (the engine's own field rule for a plumber, pickMintEmployer_). A wrong link corrected — a data fix, not a life change.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
(async () => {
  const data = await sheets.getSheetData('Simulation_Ledger');
  const h = data[0], c = n => h.indexOf(n);
  const i = data.findIndex((r, k) => k > 0 && String(r[c('POPID')]).trim() === 'POP-00299');
  const cur = String(data[i][c('EmployerBizId')]).trim();
  console.log('before', data[i][c('First')], data[i][c('Last')], '|', data[i][c('RoleType')], '|', cur);
  if (cur !== 'BIZ-00018' || String(data[i][c('RoleType')]).trim() !== 'Plumber') throw new Error('row is not as read — stop');
  if (!process.argv.includes('--apply')) return console.log('dry');
  await sheets.updateCell('Simulation_Ledger', i + 1, 'EmployerBizId', 'BIZ-00056');
  const back = await sheets.getSheetData('Simulation_Ledger');
  console.log('read back', String(back[i][c('POPID')]), String(back[i][c('EmployerBizId')]).trim() === 'BIZ-00056' ? 'MATCH BIZ-00056' : 'MISMATCH');
})().catch(e => { console.error(e.message); process.exit(1); });
