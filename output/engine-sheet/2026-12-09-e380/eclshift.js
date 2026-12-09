// engine.380 Task 1: the live rows behind the C119 shift lines ("finish the count", "took a break") and every with:coworker row.
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => { const d = await getSheetData('Event_Content_Ledger'); const H = d[0].map(String), ix = n => H.indexOf(n);
  d.slice(1).filter(r => /finish the count|took a break|with:coworker|act:shift/i.test(String(r[ix('Text')]) + ' ' + String(r[ix('Tags')])))
   .forEach(r => console.log([r[ix('Kind')], r[ix('PoolKey')], 'active=' + r[ix('Active')], 'cond=' + (r[ix('Conditions')] || '-'), String(r[ix('Tags')]).slice(0, 110), String(r[ix('Text')]).slice(0, 70)].join(' | ')));
})().catch(e => { console.error(e.message); process.exit(1); });
