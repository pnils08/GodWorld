// Forced-sale words (builder 2026-12-14: "Keep the sale, drop the hardship words"; the set approved as drafted): three
// lifeEvent.home.down.L rows Active = no on the LIVE Event_Content_Ledger. Each row found by exact PoolKey + Text, Active
// read before the write (must be on), read back after.   node ecl-off.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const OFF = ['Had to sell the place in {hood}; renting in the same neighborhood now',
  'Sold up in {hood} to get out from under the payments and rented nearby',
  'Sold the home in {hood} before the bank made the decision for them'];
(async () => {
  const id = process.env.GODWORLD_SHEET_ID; if (!id || id === BENCH) throw new Error('live id unset or = bench');
  const c = await sheets.getClient();
  const t = (await c.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  if (t !== 'Simulation_Narrative') throw new Error('title ' + t);
  const read = async () => (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'Event_Content_Ledger' })).data.values;
  const v = await read(); const h = v[0]; const iK = h.indexOf('PoolKey'), iT = h.indexOf('Text'), iA = h.indexOf('Active');
  if (iK < 0 || iT < 0 || iA < 0) throw new Error('header');
  const colA = String.fromCharCode(65 + iA);
  const rows = OFF.map(txt => { const m = v.map((r, i) => [r, i]).filter(([r]) => r[iK] === 'lifeEvent.home.down.L' && r[iT] === txt); if (m.length !== 1) throw new Error('not exactly one row: ' + txt); return { txt, row: m[0][1] + 1, active: String(m[0][0][iA] || '') }; });
  rows.forEach(r => console.log('row ' + r.row + ' Active "' + r.active + '" -> "no" | ' + r.txt));
  if (rows.some(r => r.active.toLowerCase() !== 'yes')) throw new Error('a row is not on');
  if (!process.argv.includes('--apply')) return console.log('dry run');
  for (const r of rows) await c.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!' + colA + r.row, valueInputOption: 'RAW', requestBody: { values: [['no']] } });
  const b = await read(); let ok = 0;
  rows.forEach(r => { if (b[r.row - 1][iA] === 'no' && b[r.row - 1][iT] === r.txt) ok++; });
  const onL = b.filter(r => r[iK] === 'lifeEvent.home.down.L' && String(r[iA]).toLowerCase() === 'yes').map(r => r[iT]);
  console.log('READBACK ' + ok + '/3 off; lifeEvent.home.down.L still on: ' + onL.length + ' — ' + onL.join(' | '));
  if (ok !== 3) process.exit(1);
})().catch(e => { console.error('STOP', e.message); process.exit(1); });
