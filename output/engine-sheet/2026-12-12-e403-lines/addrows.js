// engine.403 Task 13: append the 38 approved move lines to Event_Content_Ledger. SANDBOX by default; the live sheet only with --live.
//   node addrows.js [--live] [--apply]      (idempotent: a row whose PoolKey + Text is already on the tab is not appended again)
require('/root/GodWorld/lib/env');
const LIVE = process.argv.includes('--live'), APPLY = process.argv.includes('--apply');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const liveId = process.env.GODWORLD_SHEET_ID;
if (!LIVE) process.env.GODWORLD_SHEET_ID = BENCH;
if (LIVE && liveId === BENCH) throw new Error('live asked for but the env sheet is the bench');
const sheets = require('/root/GodWorld/lib/sheets');
const rows = require('./rows.json');
(async () => {
  const d = await sheets.getSheetData('Event_Content_Ledger');
  if (JSON.stringify(d[0]) !== JSON.stringify(['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'])) throw new Error('header changed');
  const have = new Set(d.slice(1).map((r) => r[1] + '|' + r[3]));
  const add = rows.filter((r) => !have.has(r[1] + '|' + r[3]));
  console.log((LIVE ? 'LIVE' : 'SANDBOX') + ' Event_Content_Ledger rows ' + d.length + '; move lines on the tab ' + (rows.length - add.length) + '; to append ' + add.length);
  if (!APPLY || !add.length) { console.log(APPLY ? 'nothing to append' : 'dry run'); return; }
  await sheets.appendRows('Event_Content_Ledger', add);
  const e = await sheets.getSheetData('Event_Content_Ledger');
  const now = e.slice(1).filter((r) => String(r[1]).indexOf('lifeEvent.move') === 0);
  const by = {}; now.forEach((r) => { by[r[1]] = (by[r[1]] || 0) + 1; });
  const ok = rows.every((r) => now.some((n) => JSON.stringify(n.slice(0, 9)) === JSON.stringify(r)));
  console.log('read back: rows ' + e.length + ' (+' + (e.length - d.length) + '); lifeEvent.move rows ' + now.length + ' ' + JSON.stringify(by) + '; every approved row present byte for byte: ' + ok);
  if (!ok || now.length !== rows.length) process.exit(1);
})().catch((err) => { console.error('ERROR', err.message); process.exit(1); });
