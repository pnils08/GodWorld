// engine.396: live World_Config schoolMissedK8Chance -> 0 (builder 2026-12-11: "So real world struggle shit as usual"). One cell, read back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
(async () => {
  const id = process.env.GODWORLD_SHEET_ID; const c = await sheets.getClient();
  const get = async () => (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'World_Config!A1:B700', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  let v = await get(); const i = v.findIndex(r => r[0] === 'schoolMissedK8Chance');
  if (i < 0) throw new Error('row missing');
  console.log('row', i + 1, 'was', v[i][1]);
  await c.spreadsheets.values.update({ spreadsheetId: id, range: 'World_Config!B' + (i + 1), valueInputOption: 'RAW', requestBody: { values: [[0]] } });
  v = await get(); console.log('READ BACK row', i + 1, v[i][0], '=', v[i][1]);
})();
