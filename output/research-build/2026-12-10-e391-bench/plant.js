// engine.391 Task 4: World_Config plants on SANDBOX 1004 ONLY, written after each resync (the sync wipes them) and
// before the fire. The candidate's ensureEngine391Config_ seeds only MISSING keys (inspectEngine94Config_ additions),
// so a planted key keeps its value and the rest arrive at the defaults.
//   node plant.js neutral [--apply]   arm (b): famousFameTilt 0, famousPilotWeight 0, famousCountMode ladder, scandalBaseChance 0
//   node plant.js hot [--apply]       arm (c): scandalBaseChance 1, scandalIntegrityHigh 1, scandalOutaboutLow 1
//                                     -> every dial multiplier >= 1, every weight >= 1, so chance = min(1, ...) = 1 for
//                                        every eligible citizen (citizenScandal.js:115): every eligible one is hit.
//   node plant.js check <mode>        read only: the keys hold the planted values (after the fire too)
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const SETS = {
  neutral: [['famousFameTilt', 0], ['famousPilotWeight', 0], ['famousCountMode', 'ladder'], ['scandalBaseChance', 0]],
  hot: [['scandalBaseChance', 1], ['scandalIntegrityHigh', 1], ['scandalOutaboutLow', 1]],
};
const NOTE = 'E391-BENCH NON-CANON plant (engine.391 Task 4)';
(async () => {
  const check = process.argv[2] === 'check';
  const mode = check ? process.argv[3] : process.argv[2], apply = process.argv.includes('--apply');
  const set = SETS[mode]; if (!set) throw new Error('mode neutral|hot');
  if (BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A1:C600', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  let wc = await read();
  if (String(wc[0][0]) !== 'Key' || String(wc[0][1]) !== 'Value') throw new Error('World_Config header ' + JSON.stringify(wc[0]));
  const at = k => wc.findIndex(r => String(r[0]).trim() === k);
  if (check) {
    let bad = 0;
    for (const [k, v] of set) { const i = at(k); const got = i < 0 ? '(absent)' : wc[i][1]; const ok = got === v; if (!ok) bad++; console.log((ok ? 'OK  ' : 'BAD ') + k + ' = ' + JSON.stringify(got) + (ok ? '' : ' (want ' + JSON.stringify(v) + ')')); }
    const all391 = wc.filter(r => /^(famous(FameTilt|Pilot|Count)|scandal)/.test(String(r[0]))).length;
    console.log('CHECK ' + mode + ': ' + (bad ? bad + ' wrong' : 'all planted values held') + '; engine.391 keys on the tab: ' + all391);
    process.exit(bad ? 1 : 0);
  }
  const pre = set.filter(([k]) => at(k) >= 0);
  if (pre.length) throw new Error('already on the tab (the resync should have cleared them): ' + pre.map(x => x[0]).join(', '));
  const last = wc.length; // rows 1..last are filled (header included); write at column A from last+1
  const rows = set.map(([k, v]) => [k, v, NOTE]);
  console.log('TARGET ' + BENCH + ' "' + t + '" World_Config rows ' + (last + 1) + '-' + (last + rows.length) + (apply ? ' (WRITE)' : ' (dry)'));
  rows.forEach(r => console.log('  ' + JSON.stringify(r)));
  if (!apply) return;
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + (last + 1) + ':C' + (last + rows.length), valueInputOption: 'RAW', requestBody: { values: rows } });
  wc = await read();
  let bad = 0;
  for (const [k, v] of set) { const i = at(k); if (i < 0 || wc[i][1] !== v) { bad++; console.log('READ BACK BAD ' + k + ' ' + (i < 0 ? 'absent' : JSON.stringify(wc[i][1]))); } }
  if (bad) { console.log('PLANT FAILED'); process.exit(1); }
  console.log('READ BACK planted ' + set.length + ' keys at column A, values exact');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
