// read-only: retirement rows on LifeHistory_Log for the 41 live Retired; Faith_Ledger rows naming Vermeer / BIZ-00088
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const ids = require('./retiredPrice.json').map(x => x.pop);
(async () => {
  const L = await getSheetData('LifeHistory_Log'); const H = L[0]; console.log('LH header', JSON.stringify(H));
  const ip = H.indexOf('POPID'), it = H.indexOf('EventTag');
  const hits = L.slice(1).filter(r => ids.includes(r[ip]) && /retire/i.test(String(r[it]) + ' ' + r.join(' ')));
  const by = {}; hits.forEach(r => { by[r[ip]] = (by[r[ip]] || 0) + 1; });
  console.log('LH retirement rows by POPID', JSON.stringify(by));
  hits.filter(r => ['POP-00196', 'POP-00188'].includes(r[ip])).forEach(r => console.log(' ', JSON.stringify(r).slice(0, 300)));
  const F = await getSheetData('Faith_Ledger'); console.log('Faith header', JSON.stringify(F[0]));
  F.slice(1).filter(r => /Vermeer|POP-00755|BIZ-00088|Living Word/i.test(r.join(' '))).forEach(r => console.log(' F', JSON.stringify(r).slice(0, 400)));
})().catch(e => { console.error(e); process.exit(1); });
