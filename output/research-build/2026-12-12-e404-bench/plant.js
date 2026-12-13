// engine.404 bench: set World_Config careVisitPerResident on SANDBOX 1004 ONLY (after the resync, before the fire). Bench only.
//   node plant.js <value> [--apply]     value 0 (arm b) or 0.001 (arms c, d)
// A missing row is appended (Key, Value, Description as the candidate's seed writes it); an existing row's value is set.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const KEY = 'careVisitPerResident';
const DESC = "engine.404 share of a neighborhood's residents treated for something small and sent home the same week (0.001 = about 417 citywide a week). 0 = no modelled visits";
(async () => {
  const value = Number(process.argv[2]); const apply = process.argv.includes('--apply');
  if (!(value === 0 || value === 0.001)) throw new Error('value 0 | 0.001');
  if (BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (title !== TITLE) throw new Error('title ' + title);
  const get = async () => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A1:C2000', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const wc = await get();
  if (String(wc[0][0]) !== 'Key' || String(wc[0][1]) !== 'Value') throw new Error('World_Config header ' + JSON.stringify(wc[0]));
  const hits = wc.map((r, i) => [r, i]).filter(([r]) => String(r[0]).trim() === KEY);
  if (hits.length > 1) throw new Error('two ' + KEY + ' rows');
  let row;
  if (hits.length) { row = hits[0][1] + 1; console.log('existing row ' + row + ' value ' + hits[0][0][1] + ' -> ' + value); }
  else { row = wc.length + 1; console.log('no row; append at ' + row); }
  if (!apply) { console.log('dry'); return; }
  const vals = hits.length ? [[KEY, value]] : [[KEY, value, DESC]];
  const range = 'World_Config!A' + row + ':' + (hits.length ? 'B' : 'C') + row;
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range, valueInputOption: 'RAW', requestBody: { values: vals } });
  const back = await get();
  const got = back.filter(r => String(r[0]).trim() === KEY);
  if (got.length === 1 && Number(got[0][1]) === value) console.log('READ BACK ok ' + KEY + ' = ' + value + ' (row ' + row + ')');
  else { console.log('READ BACK FAILED ' + JSON.stringify(got)); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
