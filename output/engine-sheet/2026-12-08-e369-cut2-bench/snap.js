// engine.369 Cut 2 bench: read-only snapshot of the BENCH tabs the readback needs. usage: node snap.js <label>
// Whole: Simulation_Ledger, World_Config, Household_Ledger, Engine_Errors, Engine_Run_Log, Citizen_Archive.
// Tail (Cycle >= 119): LifeHistory_Log, Story_Hook_Deck. Prints the contract checks (FormerEmployerBizId on both
// tabs; Citizen_Archive header = Simulation_Ledger header + the 7 metadata columns; pension dials on World_Config).
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const META = ['ArchiveReason', 'ExitCycle', 'SourceEventId', 'LastActiveStatus', 'ReturnEligible', 'SchemaVersion', 'ArchiveNote'];
const label = process.argv[2]; if (!label) throw new Error('label');
const DIR = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut2-bench/snaps/' + label;
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  fs.mkdirSync(DIR, { recursive: true });
  const tabs = ['Simulation_Ledger', 'World_Config', 'Household_Ledger', 'Engine_Errors', 'Engine_Run_Log', 'Citizen_Archive', 'LifeHistory_Log', 'Story_Hook_Deck', 'Riley_Digest'];
  const out = {}, got = {};
  for (const tab of tabs) {
    const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
    let rows = v;
    if (tab === 'LifeHistory_Log' || tab === 'Story_Hook_Deck') { const h = v[0]; const ic = h.indexOf('Cycle'); rows = [h].concat(v.slice(1).filter(r => Number(r[ic]) >= 119)); out[tab + '_total'] = v.length - 1; }
    fs.writeFileSync(DIR + '/' + tab + '.json', JSON.stringify(rows));
    out[tab] = rows.length - 1; got[tab] = v;
  }
  const sl = got.Simulation_Ledger[0], ca = got.Citizen_Archive[0] || [];
  const want = sl.concat(META);
  const wc = {}; got.World_Config.forEach(r => { wc[r[0]] = r[1]; });
  const chk = {
    target: BENCH, title: t,
    ledgerFormerEmployerCol: sl.indexOf('FormerEmployerBizId'), ledgerCols: sl.length,
    archiveFormerEmployerCol: ca.indexOf('FormerEmployerBizId'), archiveCols: ca.length,
    archiveContract: JSON.stringify(ca.map(String)) === JSON.stringify(want.map(String)),
    archiveColBeforeReason: ca[ca.indexOf('ArchiveReason') - 1],
    cycleCount: wc.cycleCount, pensionShare: wc.pensionShare === undefined ? 'absent' : wc.pensionShare,
    pensionShareMediaCivic: wc.pensionShareMediaCivic === undefined ? 'absent' : wc.pensionShareMediaCivic,
    fireGuardMinutes: wc.fireGuardMinutes, checkpointForce: wc.checkpointForce
  };
  console.log('SNAP ' + label + ' ' + JSON.stringify(out));
  console.log('CHECK ' + JSON.stringify(chk));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
