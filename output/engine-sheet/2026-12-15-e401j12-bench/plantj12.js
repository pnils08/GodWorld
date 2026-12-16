// engine.401 J12 bench, both arms: set the four engine.397 feud keys on SANDBOX 1004 so every feud that confronts ends in a
// cut-off (end chance 1, the shares all on severed). Live has not fired since stage 154, so the keys are not on World_Config
// yet (the contract seeds an absent key at the fire); a missing key is appended in the contract's 3-column shape, a present
// one updated in place. BENCH ONLY.   node plantj12.js [--apply]
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
const SET = { bondFeudEndChance: 1, bondFeudSeverShare: 1, bondFeudTruceShare: 0, bondFeudAllyShare: 0 };
const apply = process.argv.includes('--apply');
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:B', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const data = [], append = [];
  for (const k of Object.keys(SET)) {
    const rows = v.map((r, i) => [r, i]).filter(([r]) => r[0] === k);
    if (rows.length > 1) throw new Error(k + ' rows ' + rows.length);
    if (rows.length === 1) { console.log(k, 'row', rows[0][1] + 1, 'was', rows[0][0][1], '->', SET[k]); data.push({ range: `World_Config!B${rows[0][1] + 1}`, values: [[SET[k]]] }); }
    else { console.log(k, 'absent -> append', SET[k]); append.push([k, SET[k], 'engine.401 J12 BENCH ONLY: every confronting feud ends in a cut-off']); }
  }
  if (!apply) return console.log('dry run');
  if (data.length) await api.spreadsheets.values.batchUpdate({ spreadsheetId: BENCH, requestBody: { valueInputOption: 'RAW', data } });
  if (append.length) { const row = v.length + 1; await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: `World_Config!A${row}:C${row + append.length - 1}`, valueInputOption: 'RAW', requestBody: { values: append } }); }
  const all = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:B', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  let ok = 0; Object.keys(SET).forEach(k => { const m = all.filter(r => r[0] === k); if (m.length === 1 && m[0][1] === SET[k]) ok++; else console.log('MISMATCH', k, JSON.stringify(m)); });
  console.log('PLANTED ' + ok + ' of ' + Object.keys(SET).length + '; cycleCount', all.find(r => r[0] === 'cycleCount')[1]);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
