// agy re-review §1: two batches of blank-A rows (['', POPID, …], the seed scripts' shape), then a normal row, on a
// LifeHistory_Archive-shaped scratch tab (SANDBOX 1004, zz_i20_*, deleted after). Ranges: 'Tab'!A:A vs 'Tab'!A:B.
require('/root/GodWorld/lib/env');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (process.env.GODWORLD_SHEET_ID === BENCH) throw new Error('env already bench');
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = async t => (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: `'${t}'`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
const out = {};
(async () => {
  const H = ['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle'];
  const base = [H]; for (let i = 0; i < 30; i++) base.push(['2026-12-01T00:00:00Z', 'POP-0' + (1000 + i), 'N', 'Tag', 'text ' + i, 'Hood', 119]);
  for (const mode of ['AA', 'AB']) {
    const t = 'zz_i20_bt_' + mode;
    await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ addSheet: { properties: { title: t, gridProperties: { rowCount: 100, columnCount: 10 } } } }] } });
    try {
      await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: `'${t}'!A1`, valueInputOption: 'RAW', requestBody: { values: base } });
      const range = mode === 'AA' ? `'${t}'!A:A` : `'${t}'!A:B`;
      const app = rows => api.spreadsheets.values.append({ spreadsheetId: BENCH, range, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: rows } });
      const b1 = [0, 1, 2].map(i => ['', 'POP-B1' + i, 'seed', 'Ess', 'batch1 ' + i, 'Hood', 2]);
      const b2 = [0, 1, 2].map(i => ['', 'POP-B2' + i, 'seed', 'Ess', 'batch2 ' + i, 'Hood', 2]);
      await app(b1); await app(b2); await app([['2026-12-08T00:00:00Z', 'POP-NORM', 'N', 'Tag', 'normal', 'Hood', 120]]);
      const v = await read(t);
      const order = v.slice(31).map(r => r[1]);
      out[mode] = { order, ok: JSON.stringify(order) === JSON.stringify(['POP-B10', 'POP-B11', 'POP-B12', 'POP-B20', 'POP-B21', 'POP-B22', 'POP-NORM']) && v.slice(1, 31).every((r, i) => r[1] === 'POP-0' + (1000 + i)) };
      console.log(mode, out[mode].ok ? 'IN ORDER' : 'MOVED', order.join(' '));
    } finally {
      const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
      const s = m.sheets.find(x => x.properties.title === t);
      if (s) await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ deleteSheet: { sheetId: s.properties.sheetId } }] } });
    }
    await sleep(10000);
  }
  require('fs').writeFileSync(__dirname + '/blankATail.json', JSON.stringify(out, null, 2));
})();
