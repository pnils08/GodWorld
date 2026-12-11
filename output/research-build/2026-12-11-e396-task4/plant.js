// engine.396 Task 4: plants on SANDBOX 1004 ONLY (arm c), after the resync and before the fire. Trial values, not canon.
//   World_Config schoolMissedK8Chance 1 (every hard week is a miss).
//   School_Roll: a reading dated C119 for three children aged 5–13 picked off the sandbox ledger —
//     MONEY: one household member's DebtLevel (3 or more on the ledger) written as 0  → a hard week (money)
//     MOVE : the child's hood written as another hood                                  → a hard week (move)
//     QUIET: the true reading                                                          → no hard week, no draw
//   node plant.js trial [--apply] | node plant.js check | node plant.js clean --apply (delete the tab)
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const fs = require('fs');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const HEADER = ['POPID', 'Neighborhood', 'HouseholdSeen', 'SeenCycle', 'MissedK8Cycle'];
(async () => {
  const mode = process.argv[2], apply = process.argv.includes('--apply');
  if (BENCH === LIVE) throw new Error('bench = live');
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const tab = meta.sheets.find(s => s.properties.title === 'School_Roll');
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  if (mode === 'clean') {
    if (!tab) { console.log('CLEAN: no School_Roll tab'); return; }
    if (!apply) { console.log('CLEAN (dry): would delete School_Roll'); return; }
    await client.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ deleteSheet: { sheetId: tab.properties.sheetId } }] } });
    console.log('CLEAN: School_Roll deleted from the sandbox'); return;
  }
  if (mode === 'check') {
    const picks = JSON.parse(fs.readFileSync(__dirname + '/logs/picks.json', 'utf8'));
    const roll = tab ? await get('School_Roll!A1:E200') : [];
    const L = await get('Simulation_Ledger!A1:BZ1200'); const h = L[0];
    for (const k of ['MONEY', 'MOVE', 'QUIET']) { const r = roll.find(x => x[0] === picks[k]) || []; const l = L.find(x => x[h.indexOf('POPID')] === picks[k]);
      console.log(k, picks[k], 'roll MissedK8Cycle=' + JSON.stringify(r[4] === undefined ? '' : r[4]), 'SeenCycle=' + r[3], 'SchoolQuality=' + l[h.indexOf('SchoolQuality')], 'last line: ' + String(l[h.indexOf('LifeHistory')]).split('\n').pop().slice(0, 110)); }
    console.log('roll rows', roll.length - 1, 'marked', roll.slice(1).filter(r => Number(r[4]) > 0).length);
    return;
  }
  if (mode === 'chance') { // arm d: the chance on and NO tab — the engine has to create School_Roll itself
    if (tab) throw new Error('School_Roll is on the sandbox — clean first');
    const wc0 = await get('World_Config!A1:C700');
    if (wc0.some(r => String(r[0]).trim() === 'schoolMissedK8Chance')) throw new Error('schoolMissedK8Chance already on the tab');
    console.log('World_Config row ' + (wc0.length + 1) + ': schoolMissedK8Chance = 1' + (apply ? ' (WRITE)' : ' (dry)'));
    if (!apply) return;
    await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + (wc0.length + 1) + ':C' + (wc0.length + 1), valueInputOption: 'RAW', requestBody: { values: [['schoolMissedK8Chance', 1, 'E396-BENCH NON-CANON plant (engine.396 Task 4)']] } });
    const wb0 = await get('World_Config!A1:C700');
    console.log(wb0.some(r => r[0] === 'schoolMissedK8Chance' && r[1] === 1) ? 'READ BACK planted the chance only, no tab' : 'PLANT FAILED'); return;
  }
  if (mode === 'rollread') { const roll = tab ? await get('School_Roll!A1:E200') : null; console.log(roll ? 'School_Roll made by the engine: header ' + JSON.stringify(roll[0]) + ', ' + (roll.length - 1) + ' readings, marked ' + roll.slice(1).filter(r => Number(r[4]) > 0).length + ', all SeenCycle 120: ' + roll.slice(1).every(r => Number(r[3]) === 120) : 'NO School_Roll tab'); return; }
  if (mode !== 'trial') throw new Error('mode trial|check|clean');
  const wc = await get('World_Config!A1:C700');
  if (wc.some(r => String(r[0]).trim() === 'schoolMissedK8Chance')) throw new Error('schoolMissedK8Chance already on the tab');
  const L = await get('Simulation_Ledger!A1:BZ1200'); const h = L[0]; const c = n => h.indexOf(n);
  const live = r => !/deceased|inactive|traded/i.test(String(r[c('Status')]));
  const byHH = {}; L.slice(1).forEach(r => { const id = String(r[c('HouseholdId')] || '').trim(); if (id && live(r)) (byHH[id] = byHH[id] || []).push(r); });
  const kids = L.slice(1).filter(r => { const by = Number(r[c('BirthYear')]); const a = 2042 - by; return by > 1900 && a >= 5 && a <= 13 && live(r) && String(r[c('HouseholdId')] || '').trim() && String(r[c('ClockMode')]).toUpperCase() !== 'GAME' && String(r[c('EconomicProfileKey')]) !== 'SPORTS_OVERRIDE'; });
  const seenOf = k => { const o = {}; byHH[String(k[c('HouseholdId')]).trim()].forEach(m => { if (m[c('POPID')] !== k[c('POPID')]) o[m[c('POPID')]] = Number(m[c('DebtLevel')]) || 0; }); return o; };
  const money = kids.find(k => Object.values(seenOf(k)).some(d => d >= 3)); // 3+ written as 0: a one-step fall this Cycle still reads as a rise
  const move = kids.find(k => k !== money && String(k[c('HouseholdId')]) !== String(money[c('HouseholdId')]));
  const quiet = kids.find(k => k !== money && k !== move && String(k[c('HouseholdId')]) !== String(money[c('HouseholdId')]) && String(k[c('HouseholdId')]) !== String(move[c('HouseholdId')]));
  if (!money || !move || !quiet) throw new Error('could not pick three children');
  const mSeen = seenOf(money); const who = Object.keys(mSeen).find(p => mSeen[p] >= 3); mSeen[who] = 0;
  const otherHood = String(move[c('Neighborhood')]) === 'Temescal' ? 'Laurel' : 'Temescal';
  const rows = [HEADER,
    [money[c('POPID')], money[c('Neighborhood')], JSON.stringify(mSeen), 119, ''],
    [move[c('POPID')], otherHood, JSON.stringify(seenOf(move)), 119, ''],
    [quiet[c('POPID')], quiet[c('Neighborhood')], JSON.stringify(seenOf(quiet)), 119, '']];
  const picks = { MONEY: money[c('POPID')], MOVE: move[c('POPID')], QUIET: quiet[c('POPID')] };
  console.log('TARGET ' + BENCH + ' "' + meta.properties.title + '"' + (apply ? ' (WRITE)' : ' (dry)')); rows.forEach(r => console.log('  ' + JSON.stringify(r)));
  console.log('  World_Config row ' + (wc.length + 1) + ': schoolMissedK8Chance = 1');
  if (!apply) return;
  fs.writeFileSync(__dirname + '/logs/picks.json', JSON.stringify(picks));
  if (tab) await client.spreadsheets.values.clear({ spreadsheetId: BENCH, range: 'School_Roll!A1:Z500' });
  else await client.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ addSheet: { properties: { title: 'School_Roll' } } }] } });
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'School_Roll!A1:E4', valueInputOption: 'RAW', requestBody: { values: rows } });
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + (wc.length + 1) + ':C' + (wc.length + 1), valueInputOption: 'RAW', requestBody: { values: [['schoolMissedK8Chance', 1, 'E396-BENCH NON-CANON plant (engine.396 Task 4)']] } });
  const back = await get('School_Roll!A1:E4'); const wb = await get('World_Config!A1:C700');
  const norm = g => JSON.stringify(g.map(r => HEADER.map((_, i) => r[i] === undefined ? '' : r[i])));
  const ok = norm(back) === norm(rows) && wb.some(r => r[0] === 'schoolMissedK8Chance' && r[1] === 1);
  console.log(ok ? 'READ BACK planted School_Roll (3 readings) and the chance, values exact' : 'PLANT FAILED'); process.exit(ok ? 0 : 1);
})();
