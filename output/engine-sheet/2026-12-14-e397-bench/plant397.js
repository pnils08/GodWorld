// engine.397 bench arm b: plant the seven engine.397 World_Config keys at NEUTRAL on SANDBOX 1004 (same 3-column shape the
// contract writes), so the candidate runs as today but for the unconditional parts (off-record courtship no fade, nudge, summary).
// BENCH ONLY.   node plant397.js [--apply]
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
const KEYS = [
  ['bondRomanceCarry', 1, 'engine.397 BENCH NEUTRAL (arm b): 1 = the friendship number carries whole, as today'],
  ['bondRomanceStepChanceOffRecord', 0.1, 'engine.397 BENCH NEUTRAL (arm b): 0.1 = the apart chance an off-record romance stepped at before'],
  ['bondFeudEndChance', 0, 'engine.397 BENCH NEUTRAL (arm b): 0 = feuds never end, no roll'],
  ['bondFeudTruceShare', 0.55, 'engine.397 BENCH (arm b): seed (unused at end chance 0)'],
  ['bondFeudSeverShare', 0.35, 'engine.397 BENCH (arm b): seed (unused at end chance 0)'],
  ['bondFeudAllyShare', 0.1, 'engine.397 BENCH (arm b): seed (unused at end chance 0)'],
  ['bondAllyBoostScale', 0, 'engine.397 BENCH NEUTRAL (arm b): 0 = no ally lift'],
];
const apply = process.argv.includes('--apply');
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const present = KEYS.filter(k => v.some(r => r[0] === k[0]));
  if (present.length) throw new Error('already present: ' + present.map(k => k[0]).join(','));
  const row = v.length + 1; console.log('target', t, 'last data row', v.length, '-> rows', row, '-', row + KEYS.length - 1);
  if (!apply) return console.log('dry run');
  await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: `World_Config!A${row}:C${row + KEYS.length - 1}`, valueInputOption: 'RAW', requestBody: { values: KEYS } });
  const all = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:B', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  let ok = 0; KEYS.forEach(k => { const m = all.filter(r => r[0] === k[0]); if (m.length === 1 && m[0][1] === k[1]) ok++; else console.log('MISMATCH', k[0], JSON.stringify(m)); });
  console.log('PLANTED ' + ok + ' of ' + KEYS.length + '; cycleCount', all.find(r => r[0] === 'cycleCount')[1]);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
