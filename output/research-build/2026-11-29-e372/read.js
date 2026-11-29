// engine.372 bench read. Bench only.  node read.js <firedCycle>
// Predictions (bench = live C117 synced, the live C118 feed: A's rows off-season with no game row; Oaks L1, L2, W1):
//  P1 no A's result line: "third straight win", "day game", "ninth inning on the porch radio", "A’s playoff chances",
//     "the A's series from the press box" — 0 each.
//  P2 no baseball word on any line written to an Oaks citizen (EmployerBizId BIZ-00074) this Cycle.
//  P3 no new Engine_Errors row.
//  Info: Oaks press-row lines, clubplayed / oaksstreak>0 / clubwon lines that drew (the terms reached the citizens).
require('/root/GodWorld/lib/env');
process.env.GODWORLD_SHEET_ID = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA'; // the bench, after lib/env (trap 2b)
const sheets = require('/root/GodWorld/lib/sheets');
const C = String(process.argv[2] || '');
(async () => {
  const meta = await sheets.getSheetData('World_Config');
  console.log('bench cycleCount', (meta.find(r => r[0] === 'cycleCount') || [])[1], '| reading Cycle', C);
  const led = await sheets.getSheetAsObjects('Simulation_Ledger');
  const oaks = new Set(led.filter(r => String(r.EmployerBizId).trim() === 'BIZ-00074').map(r => String(r.POPID)));
  const log = (await sheets.getSheetData('LifeHistory_Log')).slice(1).filter(r => String(r[6]) === C);
  console.log('LifeHistory_Log rows this Cycle', log.length, '| Oaks citizens', oaks.size);
  let bad = 0;
  const count = (frag) => log.filter(r => String(r[4]).includes(frag)).length;
  for (const f of ["third straight win", "around a day game", "ninth inning on the porch radio", "A’s playoff chances", "the A's series from the press box", "dugout"]) {
    const n = count(f); console.log((n ? 'FAIL' : 'ok  ') + ' P1 ' + JSON.stringify(f) + ' ' + n); if (n) bad++;
  }
  const BB = /\b(inning|bullpen|pitch(es)?|at-bat|batting|cage|glove|dugout|clubhouse|ballpark|baseball|the park|diamond|mound|\btee\b)\b/i;
  const oaksRows = log.filter(r => oaks.has(String(r[1])));
  const oaksBad = oaksRows.filter(r => BB.test(String(r[4])));
  console.log((oaksBad.length ? 'FAIL' : 'ok  ') + ' P2 Oaks lines ' + oaksRows.length + ', baseball-worded ' + oaksBad.length);
  oaksBad.forEach(r => console.log('     ', r[1], r[3], '::', String(r[4]).slice(0, 120)));
  if (oaksBad.length) bad++;
  const swapped = ['locker room', 'locker-room', 'from the arena', 'driveway hoop', 'every possession', 'basketball court', 'away from the arena', 'worked handles'];
  console.log('info Oaks basketball-worded lines', oaksRows.filter(r => swapped.some(w => String(r[4]).includes(w))).length);
  oaksRows.filter(r => /source:sports|Sports/.test(String(r[3]))).slice(0, 8).forEach(r => console.log('      ', r[3].split('|')[0], '::', String(r[4]).slice(0, 110)));
  for (const f of ['followed the Oaks from press row', 'Oaks bench during a timeout', 'Oaks pull off a last-minute play', "riding the high from last night's win",
    'game replay on the bar tv', "recap of last night's game", 'bench depth', 'starting five for the Oaks', 'Civis Systems Field livestream']) console.log('info ' + JSON.stringify(f) + ' ' + count(f));
  const ee = (await sheets.getSheetData('Engine_Errors')).slice(1).filter(r => r.join(' ').includes('C' + C) || String(r[1]) === C || String(r[2]) === C);
  console.log((ee.length ? 'CHECK' : 'ok  ') + ' P3 Engine_Errors rows naming C' + C + ': ' + ee.length); ee.slice(0, 5).forEach(r => console.log('     ', r.join(' | ').slice(0, 200)));
  console.log(bad ? 'READ FAIL ' + bad : 'READ PASS');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('read error', e.message); process.exit(2); });
