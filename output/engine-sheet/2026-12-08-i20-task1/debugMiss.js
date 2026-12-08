// one-off: why did the Reflection_Intake read-back miss? (bench scratch tab, deleted at the end)
require('/root/GodWorld/lib/env');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (process.env.GODWORLD_SHEET_ID === BENCH) throw new Error('env already bench');
process.env.GODWORLD_SHEET_ID = BENCH;
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const S = require('/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/gw-i20/lib/sheets.js');
(async () => {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const src = m.sheets.find(s => s.properties.title === 'Reflection_Intake');
  console.log('grid', JSON.stringify(src.properties.gridProperties));
  await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: src.properties.sheetId, newSheetName: 'zz_i20_dbg' } }] } });
  try {
    const before = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: "'zz_i20_dbg'", valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
    console.log('rows before', before.length, 'header', JSON.stringify(before[0]));
    let err = null; try { await S.appendRows('zz_i20_dbg', [['T5Wa-0', 'POP-99999', 'task5 concurrent', 0, '', '', '', '']]); } catch (e) { err = e.message; }
    console.log('single append err:', err);
    const after = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: "'zz_i20_dbg'", valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
    console.log('rows after', after.length);
    const i = after.findIndex(r => r && r[0] === 'T5Wa-0');
    console.log('found at', i + 1, JSON.stringify(after[i]));
    console.log('last 2', JSON.stringify(after.slice(-2)));
  } finally {
    const m2 = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
    const z = m2.sheets.filter(s => s.properties.title.startsWith('zz_i20_'));
    if (z.length) await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: z.map(s => ({ deleteSheet: { sheetId: s.properties.sheetId } })) } });
    console.log('deleted', z.length);
  }
})();
