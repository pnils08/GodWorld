// engine.381 bench (A's proof): BENCH ONLY. Raise Income on six flagged (planning) Active rows in pressure-10 hoods
// to ~1.6x their hood median, so the pressure lane meets units past the move-up bar. Same plant both arms.
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
const PLANT = { 'POP-00359': 200000, 'POP-00334': 200000, 'POP-00471': 195000, 'POP-00457': 165000, 'POP-00488': 165000, 'POP-00756': 165000 };
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'Simulation_Ledger', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const h = v[0], iP = h.indexOf('POPID'), iI = h.indexOf('Income'), iM = h.indexOf('MigrationIntent');
  if (iP < 0 || iI < 0) throw new Error('cols');
  const col = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const data = [];
  for (const [pop, inc] of Object.entries(PLANT)) {
    const r = v.findIndex(x => x[iP] === pop); if (r < 1) throw new Error('missing ' + pop);
    if (!/planning/i.test(v[r][iM])) throw new Error(pop + ' not planning: ' + v[r][iM]);
    console.log('plant', pop, 'row', r + 1, 'Income', v[r][iI], '->', inc);
    data.push({ range: `Simulation_Ledger!${col(iI)}${r + 1}`, values: [[inc]] });
  }
  await api.spreadsheets.values.batchUpdate({ spreadsheetId: BENCH, requestBody: { valueInputOption: 'RAW', data } });
  const b = (await api.spreadsheets.values.batchGet({ spreadsheetId: BENCH, ranges: data.map(d => d.range), valueRenderOption: 'UNFORMATTED_VALUE' })).data.valueRanges;
  b.forEach((x, k) => { if (x.values[0][0] !== data[k].values[0][0]) throw new Error('read-back ' + data[k].range); });
  console.log('planted', data.length, 'read back exact');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
