// Read-only snapshot of the bench tabs the engine.369 Cut 1 checks need. usage: node snap.js <label>
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const label = process.argv[2]; if (!label) throw new Error('label');
const DIR = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut1-bench/snaps/' + label;
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  fs.mkdirSync(DIR, { recursive: true });
  const tabs = ['Simulation_Ledger', 'Engine_Errors', 'Cultural_Ledger', 'Business_Ledger', 'Initiative_Tracker', 'World_Config', 'LifeHistory_Log', 'Riley_Digest', 'Judicial_Ledger', 'Story_Hook_Deck', 'Transit_Metrics'];
  const out = {};
  for (const tab of tabs) {
    const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
    let rows = v;
    if (tab === 'LifeHistory_Log') { const h = v[0]; const ic = h.indexOf('Cycle'); rows = [h].concat(v.slice(1).filter(r => Number(r[ic]) >= 119 || /overheard coworkers/.test(String(r[h.indexOf('EventText')])))); out[tab + '_total'] = v.length - 1; }
    fs.writeFileSync(DIR + '/' + tab + '.json', JSON.stringify(rows));
    out[tab] = rows.length - 1;
  }
  console.log('SNAP ' + label + ' ' + JSON.stringify(out));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
