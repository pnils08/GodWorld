// engine.403 step 2 bench, ARM C ONLY. Bench-only test rows on SANDBOX 1004 — NOT canon, never run against live;
// the bench's final sync from live wipes them. They exist to drive the non-zero path of the new hood number
// through the real engine entry point: a squeezed household (small hood and large hood), a cost move, the window close.
//   1. Household_Ledger.MonthlyRent on six renting households without a year saved -> 60% of the household's income / 12.
//   2. World_Config housingPressureWindowCycles = 2 (appended before the first fire; the engine's self-arm keeps a valid row).
//   node plant.js            writes, reads back, saves plants-c.json
require('/root/GodWorld/lib/env');
const fs = require('fs');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const sh = require('/root/GodWorld/lib/sheets');
const OUT = __dirname + '/plants-c.json';
const PLANTS = ['HH-0116-F009', 'HH-0115-F014', 'HH-0114-F015', 'HH-0107-F023', 'HH-0101-K002', 'HH-0101-K001'];
const num = v => Number(String(v == null ? '' : v).replace(/[$,\s]/g, '')) || 0;
const col = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
(async () => {
  if (!LIVE || BENCH === LIVE) throw new Error('bench = live, or live id unknown');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sh.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (title !== BENCH_TITLE) throw new Error('title check failed: ' + title);
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const hh = await get('Household_Ledger'), sl = await get('Simulation_Ledger');
  const H = hh[0].map(String), S = sl[0].map(String);
  const iId = H.indexOf('HouseholdId'), iRent = H.indexOf('MonthlyRent'), iInc = H.indexOf('HouseholdIncome'), iType = H.indexOf('HousingType'), iSt = H.indexOf('Status'), iHood = H.indexOf('Neighborhood');
  const sHH = S.indexOf('HouseholdId'), sInc = S.indexOf('Income'), sSt = S.indexOf('Status');
  if ([iId, iRent, iInc, iType, sHH, sInc].some(i => i < 0)) throw new Error('a column is missing');
  const memberSum = {};
  sl.slice(1).forEach(r => { if (/^deceased$/i.test(String(r[sSt] || '')) || !r[sHH]) return; memberSum[r[sHH]] = (memberSum[r[sHH]] || 0) + num(r[sInc]); });
  const done = [];
  for (const id of PLANTS) {
    const ri = hh.findIndex((r, k) => k > 0 && String(r[iId]) === id);
    if (ri < 0) throw new Error(id + ' not on the bench Household_Ledger');
    const row = hh[ri];
    if (String(row[iType]).toLowerCase() === 'owned' || /dissolved/i.test(String(row[iSt]))) throw new Error(id + ' is not an active renting household');
    const income = Math.max(num(row[iInc]), memberSum[id] || 0);
    if (!(income > 0)) throw new Error(id + ' has no income');
    const rent = Math.round(0.60 * income / 12), range = 'Household_Ledger!' + col(iRent) + (ri + 1);
    await sh.updateRange(range, [[rent]]);
    const back = (await get(range))[0][0];
    if (Number(back) !== rent) throw new Error(id + ' read-back ' + back + ' != ' + rent);
    done.push({ householdId: id, hood: row[iHood], income, rentWas: num(row[iRent]), rentPlanted: rent, range });
  }
  const wc = await get('World_Config!A1:C2000');
  if (String(wc[0][0]) !== 'Key' || String(wc[0][1]) !== 'Value') throw new Error('World_Config header');
  const KEY = 'housingPressureWindowCycles';
  let dial;
  const wi = wc.findIndex(r => String(r[0]).trim() === KEY);
  if (wi >= 0) { await sh.updateRange('World_Config!B' + (wi + 1), [[2]]); dial = { key: KEY, row: wi + 1, was: wc[wi][1], now: 2 }; }
  else { await sh.updateRange('World_Config!A' + (wc.length + 1) + ':C' + (wc.length + 1), [[KEY, 2, 'BENCH PLANT (engine.403 step 2 arm c): a 2-Cycle window so four fires reach the window close']]); dial = { key: KEY, row: wc.length + 1, was: null, now: 2 }; }
  const wcBack = await get('World_Config!A' + dial.row + ':B' + dial.row);
  if (String(wcBack[0][0]) !== KEY || Number(wcBack[0][1]) !== 2) throw new Error('dial read-back failed: ' + JSON.stringify(wcBack));
  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), target: BENCH, note: 'bench-only, non-canon, wiped by the final sync', households: done, dial }, null, 1));
  console.log('planted ' + done.length + ' rent cells + ' + KEY + ' = 2 on the sandbox (' + done.map(d => d.householdId + ' ' + d.hood + ' ' + d.rentWas + '->' + d.rentPlanted).join('; ') + ')');
})().catch(e => { console.error('PLANT FAILED: ' + e.message); process.exit(1); });
