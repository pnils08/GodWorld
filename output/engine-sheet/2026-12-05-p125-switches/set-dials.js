// pipeline.125 S1/S2/S3 switches on LIVE World_Config (builder 2026-12-05: "1. Yes , 2 , ok , 3 yes"). Each key is set
// in place on its own row (never an append: DEPLOY.md trap 8), then read back; cycleCount must still read a number.
//   node set-dials.js            dry run      node set-dials.js --apply
require('/root/GodWorld/lib/env');
const S = require('/root/GodWorld/lib/sheets');
const SET = { undockedPilotLinesFromNight: 1, undockedPilotsPerNight: 2, undockedCastN: 6, undockedGamePointsFrom: 120 };
(async () => {
  let d = await S.getSheetData('World_Config');
  const rowOf = k => { const i = d.findIndex(r => r[0] === k); if (i < 1) throw new Error(k + ' not on World_Config'); return i + 1; };
  for (const [k, v] of Object.entries(SET)) console.log(k + ' R' + rowOf(k) + ': ' + JSON.stringify(d[rowOf(k) - 1][1]) + ' -> ' + v);
  if (!process.argv.includes('--apply')) { console.log('dry run'); return; }
  for (const [k, v] of Object.entries(SET)) await S.updateRange('World_Config!B' + rowOf(k), [[v]]);
  d = await S.getSheetData('World_Config');
  for (const [k, v] of Object.entries(SET)) { const got = d[rowOf(k) - 1][1]; if (String(got) !== String(v)) throw new Error('read-back ' + k + ' ' + JSON.stringify(got)); }
  const cc = d[rowOf('cycleCount') - 1][1];
  if (!/^\d+$/.test(String(cc))) throw new Error('cycleCount reads ' + JSON.stringify(cc));
  console.log('WROTE + read back; cycleCount ' + cc);
})().catch(e => { console.error('FATAL ' + (e && e.message || e)); process.exit(1); });
