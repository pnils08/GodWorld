// engine.399 bench (plan P1, the append path): take ONE hood's row off Crime_Metrics on SANDBOX 1004 ONLY, after the resync and
// before the fire, so the candidate appends that hood as a new row. Bench only; the next resync puts the row back.
//   node drophood.js [--apply]     drops the hood with the highest IncidentCount (so reported > 0 and the quotient is a number)
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative', TAB = 'Crime_Metrics';
(async () => {
  const apply = process.argv.includes('--apply');
  if (BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties(title,sheetId)' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const sheetId = meta.sheets.find(s => s.properties.title === TAB).properties.sheetId;
  const get = async () => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: TAB, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const v = await get(); const h = v[0].map(String); const iN = h.indexOf('Neighborhood'), iC = h.indexOf('IncidentCount');
  if (iN < 0 || iC < 0) throw new Error('header ' + JSON.stringify(h));
  let best = -1; for (let r = 1; r < v.length; r++) if (best < 0 || Number(v[r][iC]) > Number(v[best][iC])) best = r;
  const hood = String(v[best][iN]);
  console.log('rows ' + (v.length - 1) + '; drop row ' + (best + 1) + ' "' + hood + '" IncidentCount ' + v[best][iC]);
  if (!apply) { console.log('dry'); return; }
  await client.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: best, endIndex: best + 1 } } }] } });
  const back = await get();
  const gone = !back.slice(1).some(r => String(r[iN]) === hood);
  require('fs').writeFileSync(__dirname + '/logs/dropped-hood.txt', hood);
  if (gone && back.length === v.length - 1) console.log('READ BACK ok dropped "' + hood + '" (' + (back.length - 1) + ' rows left)');
  else { console.log('READ BACK FAILED'); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
