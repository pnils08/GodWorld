// engine.411 live write (builder 2026-12-14: "Rewrite them to the new word"): every Simulation_Ledger MigrationReason that reads
// 'cost' or 'displaced' becomes 'rent'. Only that cell; life lines untouched. Run AFTER the engine.411 PROD push (so no new
// 'cost' is written behind it). Each cell checked before the write, read back after.   node reasons-live.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
(async () => {
  const id = process.env.GODWORLD_SHEET_ID; if (!id || id === BENCH) throw new Error('live id unset or = bench');
  const c = await sheets.getClient();
  const t = (await c.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  if (t !== 'Simulation_Narrative') throw new Error('title ' + t);
  const read = async () => (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'Simulation_Ledger' })).data.values;
  const v = await read(); const h = v[0]; const iR = h.indexOf('MigrationReason'), iP = h.indexOf('POPID');
  if (iR < 0 || iP < 0) throw new Error('header');
  let colL = ''; let n = iR + 1; while (n > 0) { const m = (n - 1) % 26; colL = String.fromCharCode(65 + m) + colL; n = Math.floor((n - 1) / 26); }
  const hits = v.map((r, i) => [r, i]).filter(([r], i) => i > 0 && /^(cost|displaced)$/i.test(String(r[iR] || '').trim())).map(([r, i]) => ({ row: i + 1, pop: r[iP], was: r[iR] }));
  console.log('target', t, 'column', colL, '— ' + hits.length + ' cells:', hits.map(x => x.pop + ':' + x.was).join(' '));
  if (!process.argv.includes('--apply')) return console.log('dry run');
  const data = hits.map(x => ({ range: 'Simulation_Ledger!' + colL + x.row, values: [['rent']] }));
  if (data.length) await c.spreadsheets.values.batchUpdate({ spreadsheetId: id, requestBody: { valueInputOption: 'RAW', data } });
  const b = await read(); let ok = 0;
  hits.forEach(x => { if (b[x.row - 1][iP] === x.pop && b[x.row - 1][iR] === 'rent') ok++; });
  const left = b.filter((r, i) => i > 0 && /^(cost|displaced)$/i.test(String(r[iR] || '').trim())).length;
  console.log('READBACK ' + ok + '/' + hits.length + ' rent; cost / displaced left: ' + left);
  if (ok !== hits.length || left) process.exit(1);
})().catch(e => { console.error('STOP', e.message); process.exit(1); });
