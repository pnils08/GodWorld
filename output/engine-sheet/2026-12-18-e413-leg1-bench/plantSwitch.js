// engine.413 Leg 1 bench: householdCarriesChildOn = 1 on the bench's World_Config (appended; the fire's ensure finds it
// and seeds nothing). BENCH ONLY — refuses any sheet but SANDBOX 1004. node plantSwitch.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const apply = process.argv.includes('--apply');
(async () => {
  if (process.env.GODWORLD_SHEET_ID === BENCH) throw new Error('env already points at the bench — expected live in env');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (title !== BENCH_TITLE) throw new Error('title ' + title);
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const cfg = await read();
  if (cfg.some(r => String(r[0] || '').trim() === 'householdCarriesChildOn')) throw new Error('householdCarriesChildOn already on the bench World_Config — stop');
  console.log('World_Config rows ' + cfg.length + '; adding householdCarriesChildOn = 1' + (apply ? '' : ' (dry)'));
  if (!apply) return;
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + (cfg.length + 1) + ':C' + (cfg.length + 1), valueInputOption: 'RAW',
    requestBody: { values: [['householdCarriesChildOn', 1, 'engine.413 BENCH: the youngest children (switched on)']] } });
  const row = (await read()).find(r => String(r[0] || '').trim() === 'householdCarriesChildOn');
  if (!row || Number(row[1]) !== 1) throw new Error('switch read-back failed');
  console.log('PLANTED OK: householdCarriesChildOn 1');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
