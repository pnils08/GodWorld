// engine.295 Task 5, the two live cells (approved 2026-12-12): the Oaks' yearly takings on Business_Ledger and the Oaks'
// running-costs dial on World_Config. LIVE sheet. Reads first, refuses anything unexpected, writes bare numbers (RAW), reads back
// value and type.   node live-cells.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const LIVE = process.env.GODWORLD_SHEET_ID, BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const TAKINGS = 278529984, COSTS = 105000002, KEY = 'clubRunningCosts_BIZ-00074';
const DESC = "engine.295 the Oaks' yearly running costs outside the people it pays (finance screen 2026-12-12: 93,750,026 listed + 11,249,976 unitemized). Blank or 0 = no running costs";
(async () => {
  const apply = process.argv.includes('--apply');
  if (!LIVE || LIVE === BENCH) throw new Error('not the live sheet');
  const client = await sheets.getClient();
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: LIVE, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const bl = await get('Business_Ledger!A1:J400'); const h = bl[0];
  const iId = h.indexOf('BIZ_ID'), iRev = h.indexOf('Annual_Revenue');
  const r = bl.findIndex(x => x[iId] === 'BIZ-00074');
  if (r < 0 || iRev < 0) throw new Error('Oaks row or Annual_Revenue column not found');
  const col = String.fromCharCode(65 + iRev), cell = 'Business_Ledger!' + col + (r + 1);
  console.log('Oaks row ' + (r + 1) + ' "' + bl[r][h.indexOf('Name')] + '" ' + cell + ' now ' + JSON.stringify(bl[r][iRev]) + ' (' + typeof bl[r][iRev] + ')');
  if (bl[r][h.indexOf('Name')] !== 'Oakland Oaks') throw new Error('row is not the Oakland Oaks');
  const wc = await get('World_Config!A1:C600');
  if (JSON.stringify(wc[0]) !== JSON.stringify(['Key', 'Value', 'Description'])) throw new Error('World_Config header ' + JSON.stringify(wc[0]));
  const at = wc.findIndex(x => x[0] === KEY);
  const row = at >= 0 ? at + 1 : wc.length + 1;
  console.log('World_Config rows ' + wc.length + '; ' + KEY + (at >= 0 ? ' exists at row ' + row + ' = ' + JSON.stringify(wc[at][1]) : ' absent → new row ' + row) + '; last row ' + JSON.stringify(wc[wc.length - 1]).slice(0, 120));
  // a new row past the grid's last row is appended (the grid grows by one); a row inside the grid must be empty
  let pastGrid = false;
  if (at < 0) { try { if ((await get('World_Config!A' + row + ':C' + row)).length) throw new Error('row ' + row + ' is not empty'); } catch (e) { if (/exceeds grid limits/.test(e.message)) pastGrid = true; else throw e; } }
  console.log(at < 0 ? (pastGrid ? 'row ' + row + ' is past the grid: append' : 'row ' + row + ' is inside the grid and empty: update') : 'key exists: update in place');
  if (!apply) { console.log('dry'); return; }
  await client.spreadsheets.values.update({ spreadsheetId: LIVE, range: cell, valueInputOption: 'RAW', requestBody: { values: [[TAKINGS]] } });
  // 2026-12-12: values.append is NOT used — it found a 'table' at rows 1-18 (rows 19-20 are blank) and inserted the row at 19,
  // shifting every row below. A row past the grid is one appendDimension row, then a plain update at that row (live-cells-fix.js).
  if (pastGrid) {
    const sid = (await client.spreadsheets.get({ spreadsheetId: LIVE, fields: 'sheets(properties(title,sheetId))' })).data.sheets.find(x => x.properties.title === 'World_Config').properties.sheetId;
    await client.spreadsheets.batchUpdate({ spreadsheetId: LIVE, requestBody: { requests: [{ appendDimension: { sheetId: sid, dimension: 'ROWS', length: 1 } }] } });
  }
  await client.spreadsheets.values.update({ spreadsheetId: LIVE, range: 'World_Config!A' + row + ':C' + row, valueInputOption: 'RAW', requestBody: { values: [[KEY, COSTS, DESC]] } });
  const b1 = (await get(cell))[0][0], b2 = (await get('World_Config!A' + row + ':C' + row))[0];
  const ok = b1 === TAKINGS && typeof b1 === 'number' && b2[0] === KEY && b2[1] === COSTS && typeof b2[1] === 'number';
  console.log((ok ? 'READ BACK ok ' : 'READ BACK MISMATCH ') + cell + ' = ' + JSON.stringify(b1) + ' (' + typeof b1 + '); World_Config row ' + row + ' = ' + JSON.stringify(b2.slice(0, 2)) + ' (' + typeof b2[1] + ')');
  if (!ok) process.exit(1);
})().catch(e => { console.error('LIVE CELLS FAILED', e.message); process.exit(1); });
