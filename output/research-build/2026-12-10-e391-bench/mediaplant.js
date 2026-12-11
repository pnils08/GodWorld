// engine.391 Task 4 arm (c) ONLY: one bench-only hard-light Citizen_Media_Usage row, so the bad-press fact path
// (processAdvancementIntake.js hard-light branch -> noteScandalFact_ 'badpress') and the scandal's fame term on an
// existing cultural row both have a case. The bench (synced from live C119) holds 14 pending rows, none negative.
// Shape copied from live's own negative rows (C118: "mentioned", Reporter, Processed blank, Sentiment negative).
// Marin Tao, POP-00537: Active, born 2009, ENGINE Musician, Cultural_Ledger row FameScore 16, not a pillar.
//   node mediaplant.js [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const sheets = require('/root/GodWorld/lib/sheets');
const ROW = ['C119', 119, 'Marin Tao', 'mentioned', 'E391-BENCH NON-CANON hard-light plant', 'Celeste Tran', '', '', '', '', '', '', '', '', '', 'negative', 'E391-BENCH NON-CANON'];
(async () => {
  if (BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'Citizen_Media_Usage', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const mu = await read();
  const H = ['Timestamp', 'Cycle', 'CitizenName', 'UsageType', 'Context', 'Reporter', 'Season', 'Holiday', 'HolidayPriority', 'IsFirstFriday', 'IsCreationDay', 'SportsSeason', 'Processed', 'Routed', 'FameProcessed', 'Sentiment', 'Source'];
  if (JSON.stringify(mu[0].map(String)) !== JSON.stringify(H)) throw new Error('header ' + JSON.stringify(mu[0]));
  if (mu.some(r => String(r[16] || '').indexOf('E391-BENCH') === 0)) throw new Error('plant already on the tab');
  const at = mu.length + 1;
  console.log('TARGET ' + BENCH + ' Citizen_Media_Usage row ' + at + (process.argv.includes('--apply') ? ' (WRITE)' : ' (dry)') + ' ' + JSON.stringify(ROW));
  if (!process.argv.includes('--apply')) return;
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'Citizen_Media_Usage!A' + at + ':Q' + at, valueInputOption: 'RAW', requestBody: { values: [ROW] } });
  const back = (await read())[at - 1] || [];
  const ok = JSON.stringify(back.map(String)) === JSON.stringify(ROW.map(String).map(s => s)) || back[2] === 'Marin Tao' && back[15] === 'negative';
  console.log('READ BACK ' + (ok ? 'ok' : 'MISMATCH ' + JSON.stringify(back)));
  if (!ok) process.exit(1);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
