// engine.369 Task 3 bench: read-only snapshot of the BENCH tabs the readback needs. usage: node snap.js <label>
// Whole: Simulation_Ledger, World_Config, Household_Ledger, Engine_Errors, Engine_Run_Log, Generic_Citizens, Citizen_Archive,
// Riley_Digest, Dial_Moves (if present). Tail (Cycle >= 119): LifeHistory_Log, Story_Hook_Deck, Story_Seed_Deck.
// Adapted from ../2026-12-08-e369-cut3-bench/snap.js (DIR moved to this folder).
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const label = process.argv[2]; if (!label) throw new Error('label');
const DIR = '/root/GodWorld/output/engine-sheet/2026-12-10-e390-bench/snaps/' + label;
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const meta = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const have = new Set(meta.sheets.map(s => s.properties.title));
  fs.mkdirSync(DIR, { recursive: true });
  const tabs = ['Simulation_Ledger', 'World_Config', 'Household_Ledger', 'Engine_Errors', 'Engine_Run_Log', 'Generic_Citizens',
    'Citizen_Archive', 'LifeHistory_Log', 'Story_Hook_Deck', 'Story_Seed_Deck', 'Riley_Digest', 'Dial_Moves'];
  const tails = ['LifeHistory_Log', 'Story_Hook_Deck', 'Story_Seed_Deck'];
  const out = {}; let wc = [];
  for (const tab of tabs) {
    if (!have.has(tab)) { out[tab] = 'absent'; continue; }
    const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
    let rows = v;
    if (tails.includes(tab)) { const h = v[0] || []; const ic = h.indexOf('Cycle'); out[tab + '_total'] = v.length - 1;
      rows = ic < 0 ? v : [h].concat(v.slice(1).filter(r => Number(String(r[ic]).replace(/^C/, '')) >= 119)); if (ic < 0) out[tab + '_noCycleCol'] = true; }
    if (tab === 'World_Config') wc = v;
    fs.writeFileSync(DIR + '/' + tab + '.json', JSON.stringify(rows));
    out[tab] = rows.length - 1;
  }
  const g = k => { const r = wc.find(x => x[0] === k); return r ? r[1] : 'absent'; };
  console.log('SNAP ' + label + ' target ' + BENCH + ' ' + JSON.stringify(out));
  console.log('WC ' + JSON.stringify({ cycleCount: g('cycleCount'), retireeCatchUpCycle: g('retireeCatchUpCycle'), retireeCatchUpCycleType: typeof g('retireeCatchUpCycle'),
    retireeKeepsJob: g('retireeKeepsJob'), unemployedCatchUpCycle: g('unemployedCatchUpCycle'), unemployedCatchUpCycleType: typeof g('unemployedCatchUpCycle'), unemployedCatchUpSkip: g('unemployedCatchUpSkip'), unemploymentBenefitShare: g('unemploymentBenefitShare'), unemploymentBenefitCycles: g('unemploymentBenefitCycles'), pensionShare: g('pensionShare'), pensionShareMediaCivic: g('pensionShareMediaCivic'), fireGuardMinutes: g('fireGuardMinutes'), checkpointForce: g('checkpointForce') }));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
