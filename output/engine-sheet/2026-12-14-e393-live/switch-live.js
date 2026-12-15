// engine.393 Task 9 step 4 (last): World_Config careLinePoolsOn = 1 on the LIVE sheet (builder 2026-12-14: "Care lines switch
// approved"), the 3-column shape ensureEngine393Config_ writes (the contract then finds the key present and seeds nothing).
//   node switch-live.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const DESC = "engine.393 1 = a citizen in hospital, mending or custody draws only their own care.<group> lines that week and nobody else's line names them; 0 = off, today's week";
(async () => {
  const id = process.env.GODWORLD_SHEET_ID; if (!id || id === BENCH) throw new Error('live id unset or = bench');
  const c = await sheets.getClient();
  const t = (await c.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  if (t !== 'Simulation_Narrative') throw new Error('title ' + t);
  const v = (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  if (v.some(r => r[0] === 'careLinePoolsOn')) throw new Error('key already present');
  const row = v.length + 1; console.log('target', t, 'last data row', v.length, '-> row', row);
  if (!process.argv.includes('--apply')) return console.log('dry run');
  await c.spreadsheets.values.update({ spreadsheetId: id, range: `World_Config!A${row}:C${row}`, valueInputOption: 'RAW', requestBody: { values: [['careLinePoolsOn', 1, DESC]] } });
  const all = (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'World_Config!A:B', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const m = all.filter(r => r[0] === 'careLinePoolsOn');
  console.log('READBACK', JSON.stringify(m), m.length === 1 && m[0][1] === 1 ? 'exact' : 'MISMATCH');
  if (!(m.length === 1 && m[0][1] === 1)) process.exit(1);
})().catch(e => { console.error('STOP', e.message); process.exit(1); });
