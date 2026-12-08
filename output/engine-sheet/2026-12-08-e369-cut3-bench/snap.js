// engine.369 Cut 3 bench: read-only snapshot of the BENCH tabs the readback needs. usage: node snap.js <label>
// Whole: Simulation_Ledger, World_Config, Household_Ledger, Engine_Errors, Engine_Run_Log, Relationship_Bonds,
// Hospital_Ledger, Generic_Citizens, Citizen_Archive. Tail (Cycle >= 119): LifeHistory_Log, Story_Hook_Deck.
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const label = process.argv[2]; if (!label) throw new Error('label');
const DIR = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut3-bench/snaps/' + label;
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  fs.mkdirSync(DIR, { recursive: true });
  const tabs = ['Simulation_Ledger', 'World_Config', 'Household_Ledger', 'Engine_Errors', 'Engine_Run_Log', 'Relationship_Bonds',
    'Hospital_Ledger', 'Generic_Citizens', 'Citizen_Archive', 'LifeHistory_Log', 'Story_Hook_Deck', 'Riley_Digest'];
  const out = {}; let wc = [];
  for (const tab of tabs) {
    const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
    let rows = v;
    if (tab === 'LifeHistory_Log' || tab === 'Story_Hook_Deck') { const h = v[0]; const ic = h.indexOf('Cycle'); rows = [h].concat(v.slice(1).filter(r => Number(r[ic]) >= 119)); out[tab + '_total'] = v.length - 1; }
    if (tab === 'World_Config') wc = v;
    fs.writeFileSync(DIR + '/' + tab + '.json', JSON.stringify(rows));
    out[tab] = rows.length - 1;
  }
  const g = k => { const r = wc.find(x => x[0] === k); return r ? r[1] : 'absent'; };
  console.log('SNAP ' + label + ' target ' + BENCH + ' ' + JSON.stringify(out));
  console.log('WC ' + JSON.stringify({ cycleCount: g('cycleCount'), pensionShare: g('pensionShare'), pensionShareMediaCivic: g('pensionShareMediaCivic'), fireGuardMinutes: g('fireGuardMinutes'), checkpointForce: g('checkpointForce') }));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
