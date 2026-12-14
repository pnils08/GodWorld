// engine.402 bench: plant Leo Valdez's intake row on SANDBOX 1004 ONLY (after the resync, before the fire). Trial row, bench only.
//   node plant.js valdez [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const ROW = { First: 'Leo', Last: 'Valdez', RoleType: "Catcher, Oakland A's", Tier: 4, ClockMode: 'GAME', BirthYear: 2016, Notes: 'engine.402 bench plant (2042 card: age 26, contract 2042 $28.5M)' };
(async () => {
  const apply = process.argv.includes('--apply');
  if (BENCH === LIVE) throw new Error('bench = live');
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const adv = await get('Advancement_Intake1!A1:AH400');
  const h = adv[0].map(String);
  if (adv.some(r => r[h.indexOf('First')] === 'Leo' && r[h.indexOf('Last')] === 'Valdez')) throw new Error('Valdez already queued on the bench');
  const sl = await get('Simulation_Ledger!A1:E2000'); const sh = sl[0];
  if (sl.some(r => r[sh.indexOf('First')] === 'Leo' && r[sh.indexOf('Last')] === 'Valdez')) throw new Error('Leo Valdez already on the bench ledger');
  const row = h.map(k => (ROW[k] === undefined ? '' : ROW[k]));
  const at = adv.length + 1;
  console.log('PLANT row ' + at + ': ' + JSON.stringify(ROW));
  if (!apply) { console.log('dry'); return; }
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'Advancement_Intake1!A' + at, valueInputOption: 'RAW', requestBody: { values: [row] } });
  const back = (await get('Advancement_Intake1!A' + at + ':AH' + at))[0] || [];
  const ok = back[h.indexOf('First')] === 'Leo' && back[h.indexOf('Last')] === 'Valdez' && back[h.indexOf('ClockMode')] === 'GAME' && !back[h.indexOf('Neighborhood')];
  console.log(ok ? 'READ BACK ok row ' + at : 'READ BACK MISMATCH ' + JSON.stringify(back));
})().catch(e => { console.error('PLANT FAILED', e.message); process.exit(1); });
