// engine.95 G-EC101 bench plant. BENCH ONLY (SANDBOX 1004 sheet). The write names the bench id explicitly, after a title
// check and a refusal of the live id; it is read back.
//   node plant.js force <0|1>  → World_Config checkpointForce = n, written IN PLACE on its own row (never values.append on
//                                World_Config: DEPLOY.md trap 8), read back UNFORMATTED, cycleCount re-read as a number.
// The key: engine94SheetContract.js:414 seeds `checkpointForce` 0 (engine.95, bench only; 0 on live); the gate reads it at
// cycleCheckpoint.js:294 as Number(cfg.checkpointForce) — 1 = take the checkpoint branch whatever the clock (also overrides
// arming), 2 = the late branch. On the live-synced bench tonight it sat at World_Config row 219 (snap control-0); the row is
// found by key at run time, never assumed.
// Pattern: output/engine-sheet/2026-12-04-p125-review/bench/plant.js.
require('/root/GodWorld/lib/env');
const B = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const LIVE = process.env.GODWORLD_SHEET_ID;
if (!LIVE || LIVE === B) throw new Error('env not the live id — refusing');
process.env.GODWORLD_SHEET_ID = B;
const S = require('/root/GodWorld/lib/sheets');

let cl = null;
async function api() {
  if (cl) return cl;
  cl = await S.getClient();
  const t = (await cl.spreadsheets.get({ spreadsheetId: B, fields: 'properties.title' })).data.properties.title;
  if (t !== BENCH_TITLE) throw new Error('title check failed: ' + t);
  return cl;
}
async function get(tab, unformatted) {
  const r = await (await api()).spreadsheets.values.get(Object.assign({ spreadsheetId: B, range: tab },
    unformatted ? { valueRenderOption: 'UNFORMATTED_VALUE' } : {}));
  return r.data.values || [];
}
async function put(range, values) {
  await (await api()).spreadsheets.values.update({ spreadsheetId: B, range, valueInputOption: 'RAW', requestBody: { values } });
}
const cfgOf = wc => { const o = {}; wc.slice(1).forEach((r, i) => { if (r[0] !== undefined && r[0] !== '') o[String(r[0])] = { v: r[1], row: i + 2 }; }); return o; };

async function force(nArg) {
  const n = Number(nArg);
  if (!(nArg === '0' || nArg === '1')) throw new Error('force takes 0 or 1');
  const c = cfgOf(await get('World_Config', true));
  if (!c.checkpointForce) throw new Error('checkpointForce row absent on the bench World_Config — the engine.95 contract seeds it; stop');
  if (!c.cycleCount) throw new Error('cycleCount row absent');
  const was = c.checkpointForce.v, row = c.checkpointForce.row;
  await put('World_Config!B' + row, [[n]]);
  const c2 = cfgOf(await get('World_Config', true));
  if (!c2.checkpointForce || c2.checkpointForce.row !== row || c2.checkpointForce.v !== n) throw new Error('read-back ' + JSON.stringify(c2.checkpointForce));
  if (typeof c2.cycleCount.v !== 'number') throw new Error('cycleCount no longer reads as a number: ' + JSON.stringify(c2.cycleCount.v));
  console.log('checkpointForce: World_Config!B' + row + ' = ' + n + ' (read back; was ' + JSON.stringify(was) + '); cycleCount ' + c2.cycleCount.v);
}

(async () => {
  const cmd = process.argv[2];
  if (cmd === 'force') return force(process.argv[3]);
  throw new Error('usage: force <0|1>');
})().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
