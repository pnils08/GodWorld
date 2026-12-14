// engine.393 bench arm c: plant World_Config careLinePoolsOn = 1 (a number) on SANDBOX 1004, the 3-column shape ensureEngine393Config_ writes. BENCH ONLY.
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
const DESC = "engine.393 1 = a citizen in hospital, mending or custody draws only their own care.<group> lines that week and nobody else's line names them; 0 = off, today's week";
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  console.log('target', BENCH, t);
  const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  if (v.some(r => r[0] === 'careLinePoolsOn')) throw new Error('key already present');
  const row = v.length + 1; console.log('last data row', v.length, '-> writing row', row);
  await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: `World_Config!A${row}:C${row}`, valueInputOption: 'RAW', requestBody: { values: [['careLinePoolsOn', 1, DESC]] } });
  const b = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: `World_Config!A${row}:C${row}`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values[0];
  console.log('read back', JSON.stringify([b[0], b[1], typeof b[1], String(b[2]).slice(0, 40)]));
  if (b[0] !== 'careLinePoolsOn' || b[1] !== 1) throw new Error('read back mismatch');
  const all = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:B', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  console.log('cycleCount', all.find(r => r[0] === 'cycleCount')[1], 'count of key', all.filter(r => r[0] === 'careLinePoolsOn').length);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
