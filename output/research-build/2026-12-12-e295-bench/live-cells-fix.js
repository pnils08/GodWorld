// engine.295 Task 5 repair (2026-12-12): live-cells.js's append treated World_Config rows 1-18 as the table and INSERTED the dial
// row at 19, pushing every row below down one. This puts the tab back as it was (deletes that one inserted row, checked by its
// content) and writes the dial as a new last row. LIVE sheet.   node live-cells-fix.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const LIVE = process.env.GODWORLD_SHEET_ID, BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const COSTS = 105000002, KEY = 'clubRunningCosts_BIZ-00074';
(async () => {
  const apply = process.argv.includes('--apply');
  if (!LIVE || LIVE === BENCH) throw new Error('not the live sheet');
  const client = await sheets.getClient();
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: LIVE, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const meta = (await client.spreadsheets.get({ spreadsheetId: LIVE, fields: 'sheets(properties(title,sheetId,gridProperties))' })).data.sheets.find(s => s.properties.title === 'World_Config').properties;
  const wc = await get('World_Config!A1:C600');
  const hits = wc.map((r, i) => r[0] === KEY ? i + 1 : 0).filter(Boolean);
  console.log('grid rows ' + meta.gridProperties.rowCount + ', value rows ' + wc.length + ', key at rows [' + hits + '], row 18 ' + JSON.stringify((wc[17] || [])[0]) + ', row 20 ' + JSON.stringify(wc[19] || []) + ', row 22 ' + JSON.stringify((wc[21] || [])[0]));
  if (hits.length !== 1 || hits[0] !== 19 || wc[18][1] !== COSTS) throw new Error('the inserted row is not where expected — stop');
  if (wc[17][0] !== 'lifeEventHomeCarryBar' || (wc[19] && wc[19].length) || wc[21][0] !== 'migrationRate' || wc.length !== 366 || meta.gridProperties.rowCount !== 366) throw new Error('neighbours differ — stop');
  const row = wc[18].slice(0, 3);
  if (!apply) { console.log('dry: would delete row 19, add one grid row, write ' + JSON.stringify(row.slice(0, 2)) + ' at row 366'); return; }
  await client.spreadsheets.batchUpdate({ spreadsheetId: LIVE, requestBody: { requests: [
    { deleteDimension: { range: { sheetId: meta.sheetId, dimension: 'ROWS', startIndex: 18, endIndex: 19 } } },
    { appendDimension: { sheetId: meta.sheetId, dimension: 'ROWS', length: 1 } } ] } });
  await client.spreadsheets.values.update({ spreadsheetId: LIVE, range: 'World_Config!A366:C366', valueInputOption: 'RAW', requestBody: { values: [row] } });
  const after = await get('World_Config!A1:C600');
  const ok = after.length === 366 && after[365][0] === KEY && after[365][1] === COSTS && typeof after[365][1] === 'number' && after[17][0] === 'lifeEventHomeCarryBar' &&
    !(after[18] && after[18].length) && !(after[19] && after[19].length) && after[20][0] === 'migrationRate' && after[364][0] === 'schoolMissedK8Chance' &&
    after.filter(r => r[0] === KEY).length === 1;
  console.log((ok ? 'READ BACK ok' : 'READ BACK MISMATCH') + ': rows ' + after.length + ', 18 ' + after[17][0] + ', 19 ' + JSON.stringify(after[18] || []) + ', 20 ' + JSON.stringify(after[19] || []) + ', 21 ' + after[20][0] + ', 365 ' + after[364][0] + ', 366 ' + JSON.stringify(after[365].slice(0, 2)) + ' (' + typeof after[365][1] + ')');
  if (!ok) process.exit(1);
})().catch(e => { console.error('FIX FAILED', e.message); process.exit(1); });
