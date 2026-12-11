// engine.386 bench: read-only snapshot of the BENCH tabs the A/B reads. usage: node snap.js <label>
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const label = process.argv[2]; if (!label) throw new Error('label');
const DIR = __dirname + '/snaps/' + label;
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const meta = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const have = new Set(meta.sheets.map(s => s.properties.title));
  fs.mkdirSync(DIR, { recursive: true });
  const tabs = ['Business_Ledger', 'Business_Archive', 'City_Treasury', 'Neighborhood_Map', 'Simulation_Ledger', 'World_Config', 'Engine_Errors',
    'Carry_Forward_Store', 'Riley_Digest', 'LifeHistory_Log', 'Story_Hook_Deck', 'Story_Seed_Deck', 'Household_Ledger', 'Dial_Moves', 'WorldEvents_V3_Ledger'];
  const tails = ['LifeHistory_Log', 'Story_Hook_Deck', 'Story_Seed_Deck', 'Dial_Moves', 'WorldEvents_V3_Ledger'];
  const out = {};
  for (const tab of tabs) {
    if (!have.has(tab)) { out[tab] = 'absent'; continue; }
    const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
    let rows = v;
    if (tails.includes(tab)) { const h = v[0] || []; const ic = h.indexOf('Cycle'); out[tab + '_total'] = v.length - 1;
      rows = ic < 0 ? v : [h].concat(v.slice(1).filter(r => Number(String(r[ic]).replace(/^C/, '')) >= 119)); if (ic < 0) out[tab + '_noCycleCol'] = true; }
    fs.writeFileSync(DIR + '/' + tab + '.json', JSON.stringify(rows));
    out[tab] = rows.length - 1;
  }
  console.log('SNAP ' + label + ' target ' + BENCH + ' ' + JSON.stringify(out));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
