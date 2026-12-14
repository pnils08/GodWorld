// engine.295 bench arm 4: on SANDBOX 1004 ONLY (after the resync, before the fire) set the Oaks' takings cell (S1) and add the
// running-costs dial row (S2). Bench only; the live cells are written after the showing.   node plant.js [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const TAKINGS = 278529984, KEY = 'clubRunningCosts_BIZ-00074', COSTS = 105000002;
const colA1 = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
(async () => {
  const apply = process.argv.includes('--apply');
  if (BENCH === LIVE) throw new Error('bench = live');
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const bl = await get('Business_Ledger!A1:Z600'); const h = bl[0].map(String);
  const r = bl.findIndex(x => x[h.indexOf('BIZ_ID')] === 'BIZ-00074'); if (r < 1) throw new Error('no Oaks row');
  const cell = 'Business_Ledger!' + colA1(h.indexOf('Annual_Revenue')) + (r + 1);
  const wc = await get('World_Config!A1:F600');
  if (wc.some(x => x[0] === KEY)) throw new Error(KEY + ' already on the bench');
  const at = wc.length + 1;
  console.log('PLANT ' + cell + ': ' + bl[r][h.indexOf('Annual_Revenue')] + ' -> ' + TAKINGS + ' (' + bl[r][h.indexOf('Name')] + '); World_Config row ' + at + ' [' + KEY + ', ' + COSTS + ']; header ' + JSON.stringify(wc[0]));
  if (!apply) { console.log('dry'); return; }
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: cell, valueInputOption: 'RAW', requestBody: { values: [[TAKINGS]] } });
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + at, valueInputOption: 'RAW', requestBody: { values: [[KEY, COSTS]] } });
  const b1 = (await get(cell))[0][0], b2 = (await get('World_Config!A' + at + ':B' + at))[0];
  const ok = b1 === TAKINGS && b2[0] === KEY && b2[1] === COSTS && typeof b2[1] === 'number';
  console.log(ok ? 'READ BACK ok ' + cell + ' = ' + b1 + '; ' + b2[0] + ' = ' + b2[1] : 'READ BACK MISMATCH ' + JSON.stringify([b1, b2]));
})().catch(e => { console.error('PLANT FAILED', e.message); process.exit(1); });
