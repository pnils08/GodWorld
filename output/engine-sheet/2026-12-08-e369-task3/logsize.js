// read-only: LifeHistory_Log size / cycle span, and LifeHistory_Archive size + its retirement rows for the 41
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const ids = require('./retiredPrice.json').map(x => x.pop);
(async () => {
  const L = await getSheetData('LifeHistory_Log'); const ic = L[0].indexOf('Cycle');
  const by = {}; L.slice(1).forEach(r => { by[r[ic]] = (by[r[ic]] || 0) + 1; });
  console.log('LifeHistory_Log rows', L.length - 1, '| per cycle', JSON.stringify(by));
  try { const A = await getSheetData('LifeHistory_Archive'); const ip = A[0].indexOf('POPID'), it = A[0].indexOf('EventTag');
    const hits = A.slice(1).filter(r => ids.includes(r[ip]) && /^Retirement$/i.test(String(r[it]).trim()));
    console.log('LifeHistory_Archive rows', A.length - 1, 'header', JSON.stringify(A[0]), '| bare Retirement rows for the 41:', hits.length, [...new Set(hits.map(r => r[ip]))].join(' '));
  } catch (e) { console.log('archive read failed', e.message); }
})().catch(e => { console.error(e); process.exit(1); });
