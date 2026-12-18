// engine.413 Leg 1: householdCarriesChildOn = 1 on LIVE World_Config (one row appended; his go 2026-12-18, from C121). The C121 fire
// open finds the row and seeds nothing (bench-proven: plantSwitch.js did the same). node switch-on-live.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const LIVE = process.env.GODWORLD_SHEET_ID, BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const apply = process.argv.includes('--apply');
(async () => {
  if (!LIVE || LIVE === BENCH) throw new Error('live id unset or = bench');
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: LIVE, fields: 'properties.title' })).data.properties.title;
  if (title !== 'Simulation_Narrative') throw new Error('title ' + title);
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: LIVE, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const cfg = await read();
  const have = cfg.filter(r => /^householdCarriesChildOn$/.test(String(r[0] || '').trim()));
  if (have.length) throw new Error('householdCarriesChildOn already on live: ' + have.map(r => r[0] + '=' + r[1]).join(' ') + ' — stop');
  console.log('LIVE "' + title + '" World_Config rows ' + cfg.length + '; adding householdCarriesChildOn = 1 at row ' + (cfg.length + 1) + (apply ? '' : ' (dry)'));
  if (!apply) return;
  await client.spreadsheets.values.update({ spreadsheetId: LIVE, range: 'World_Config!A' + (cfg.length + 1) + ':C' + (cfg.length + 1), valueInputOption: 'RAW',
    requestBody: { values: [["householdCarriesChildOn", 1, "engine.413 1 = a child under 5 gets no line of their own for what they did, felt or judged (what happens to them still lands); the household mean week carries the child dials; a family bond under one roof does not fade (on from C121, his go 2026-12-18)"]] } });
  const back = (await read()).filter(r => String(r[0] || '').trim() === "householdCarriesChildOn");
  if (back.length !== 1 || Number(back[0][1]) !== 1) throw new Error('read-back failed');
  console.log('READ BACK householdCarriesChildOn = 1 (one row)');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
