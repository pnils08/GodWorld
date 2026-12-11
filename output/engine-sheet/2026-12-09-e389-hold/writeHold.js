// engine.389 hold: one World_Config row on the LIVE sheet — payFloorHold = the 37 POPIDs (holdcell.txt). Refuses if the key
// exists; appends at column A, reads back the whole tab and checks the row's three cells. Builder ruling 2026-12-09.
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { getSheetData, appendRowsDetailed } = require('/root/GodWorld/lib/sheets');
const cell = fs.readFileSync('/root/GodWorld/output/engine-sheet/2026-12-09-g-ec54-tech-title/holdcell.txt', 'utf8').trim();
const DESC = 'engine.389 (builder 2026-12-09, "Hold until the title rulings"): POPIDs the weekly pay floors (D3 tracked employer, D4 self-employed / untracked) do not raise; none = nobody. The 37 whose CareerStage went retired → senior on 12-08 (G-EC56). engine.389\'s deploy sets it to none.';
(async () => {
  console.log('sheet', process.env.GODWORLD_SHEET_ID);
  if (cell.split(',').length !== 37) throw new Error('cell does not hold 37 POPIDs');
  const before = await getSheetData('World_Config');
  if (before.some(r => r[0] === 'payFloorHold')) throw new Error('payFloorHold already on World_Config — stop');
  const res = await appendRowsDetailed('World_Config', [['payFloorHold', cell, DESC]]);
  console.log('append', JSON.stringify(res));
  const after = await getSheetData('World_Config');
  const rows = after.filter(r => r[0] === 'payFloorHold');
  if (rows.length !== 1) throw new Error('read-back: ' + rows.length + ' payFloorHold rows');
  const r = rows[0];
  if (r[1] !== cell || r[2] !== DESC) throw new Error('read-back mismatch: ' + JSON.stringify(r).slice(0, 200));
  if (after.length !== before.length + 1) throw new Error('row count ' + before.length + ' → ' + after.length);
  console.log('READBACK OK row', after.indexOf(r) + 1, 'of', after.length, '| value', r[1].split(',').length, 'POPIDs');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
