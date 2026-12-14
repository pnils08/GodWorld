// engine.390 LIVE (his go 2026-12-14, switch at C122): unemployedCatchUpCycle = 122 (a number) on the live World_Config, the 3-column shape ensureEngine390Config_ writes. Copy of plant.js retargeted.
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = process.env.GODWORLD_SHEET_ID, TITLE = 'Simulation_Narrative'; // name kept from the bench copy: this is the LIVE id
if (!BENCH || BENCH === '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA') throw new Error('not the live id');
const DESC = 'engine.390: the one Cycle at which the titled Active adults with no employer are brought onto the status (65+ retire, the rest Unemployed; builder U9, U11). 0 = never; set to the ship Cycle';
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  console.log('target', BENCH, t);
  const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  if (v.some(r => r[0] === 'unemployedCatchUpCycle')) throw new Error('key already present');
  const row = v.length + 1; console.log('last data row', v.length, '-> writing row', row);
  await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: `World_Config!A${row}:C${row}`, valueInputOption: 'RAW', requestBody: { values: [['unemployedCatchUpCycle', 122, DESC]] } });
  const b = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: `World_Config!A${row}:C${row}`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values[0];
  console.log('read back', JSON.stringify([b[0], b[1], typeof b[1], String(b[2]).slice(0, 40)]));
  const all = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:B', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  console.log('cycleCount', all.find(r => r[0] === 'cycleCount')[1], 'count of key', all.filter(r => r[0] === 'unemployedCatchUpCycle').length);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
