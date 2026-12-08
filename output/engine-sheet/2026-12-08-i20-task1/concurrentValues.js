// one-off: do two concurrent appendCells batches on one tab collide? (bench scratch tab, deleted at the end)
require('/root/GodWorld/lib/env');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (process.env.GODWORLD_SHEET_ID === BENCH) throw new Error('env already bench');
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const MODE = process.argv[2] || 'bare';
const cd = v => v === '' ? {} : typeof v === 'number' ? { userEnteredValue: { numberValue: v } } : { userEnteredValue: { stringValue: String(v) } };
(async () => {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const src = m.sheets.find(s => s.properties.title === 'Reflection_Intake');
  const d = await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: src.properties.sheetId, newSheetName: 'zz_i20_cv' } }] } });
  const id = d.data.replies[0].duplicateSheet.properties.sheetId;
  const res = {};
  try {
    for (let trial = 1; trial <= 3; trial++) {
      const mk = w => Array.from({ length: 5 }, (_, i) => ({ values: [`T${trial}${w}-${i}`, 'POP-99999', 'cc', i].map(cd) }));
      const send = w => api.spreadsheets.values.append({ spreadsheetId: BENCH, range: MODE === 'AA' ? "'zz_i20_cv'!A:A" : "'zz_i20_cv'", valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: Array.from({ length: 5 }, (_, i) => [`T${trial}${w}-${i}`, 'POP-99999', 'cc', i]) } });
      await Promise.all([send('a'), send('b'), send('c')]);
      const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: "'zz_i20_cv'", valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
      const mine = v.map((r, i) => [i + 1, r && r[0]]).filter(x => new RegExp('^T' + trial + '[abc]-').test(String(x[1])));
      res['trial' + trial] = { present: mine.length, of: 15, rows: mine.map(x => x[0] + ':' + x[1]).join(' ') };
      console.log('trial', trial, 'present', mine.length, '/15 ', res['trial' + trial].rows.slice(0, 200));
    }
  } finally {
    await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ deleteSheet: { sheetId: id } }] } });
    require('fs').writeFileSync(__dirname + '/concurrent-values-' + MODE + '.json', JSON.stringify(res, null, 2));
    console.log('deleted scratch');
  }
})();
