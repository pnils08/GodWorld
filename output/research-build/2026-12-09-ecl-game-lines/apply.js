// Two Event_Content_Ledger evening lines state a game with no condition (a Jack London resident can draw them in a
// week with no game). Builder 2026-12-09: "switch them both off for now and add to the plan to fire on conditions".
// Active → 'no' (the loader's kill switch — skipped silently, not an authoring error). Read first, write, read back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const TEXTS = [
  'left the playoff watch party with hoarse vocals and sticky shoes',
  'a bartender wipes down the counter, their movements practiced as the crowd hums with post-game energy'
];
(async () => {
  const data = await sheets.getSheetData('Event_Content_Ledger');
  const h = data[0], c = n => h.indexOf(n);
  const hits = [];
  for (const t of TEXTS) {
    const idx = data.map((r, i) => (i > 0 && String(r[c('Text')]).trim() === t) ? i : -1).filter(i => i > 0);
    if (idx.length !== 1) throw new Error('expected exactly one row for: ' + t + ' — found ' + idx.length);
    hits.push(idx[0]);
  }
  for (const i of hits) console.log('row', i + 1, '|', data[i][c('PoolKey')], '|', data[i][c('Conditions')], '| Active:', JSON.stringify(data[i][c('Active')]), '|', String(data[i][c('Text')]).slice(0, 60));
  if (!process.argv.includes('--apply')) return console.log('dry');
  for (const i of hits) await sheets.updateCell('Event_Content_Ledger', i + 1, 'Active', 'no');
  const back = await sheets.getSheetData('Event_Content_Ledger');
  for (const i of hits) console.log('read back row', i + 1, String(back[i][c('Active')]) === 'no' && String(back[i][c('Text')]).trim() === String(data[i][c('Text')]).trim() ? 'MATCH no' : 'MISMATCH');
})().catch(e => { console.error(e.message); process.exit(1); });
