// read-only: Generic_Citizens ages as the mint reads them (BirthYear first), against the live cycle's sim year
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => {
  const gc = await getSheetData('Generic_Citizens'); const H = gc[0];
  const iA = H.indexOf('Age'), iB = H.indexOf('BirthYear'), iS = H.indexOf('Status'), iO = H.indexOf('Occupation');
  const by = gc.slice(1).map(r => Number(r[iB]) || 0).filter(Boolean);
  console.log('rows', gc.length - 1, '| with BirthYear', by.length, '| BirthYear min', Math.min(...by), 'max', Math.max(...by), '| Age max', Math.max(...gc.slice(1).map(r => Number(r[iA]) || 0)));
  for (const simYear of [2042, 2043]) {
    const ages = gc.slice(1).map(r => ({ a: Number(r[iB]) ? simYear - Number(r[iB]) : (Number(r[iA]) || 0), s: String(r[iS]), o: String(r[iO] || '') }));
    const pool = ages.filter(x => /^(active|emerged|courting)$/i.test(x.s));
    console.log('simYear', simYear, '| 59-64:', pool.filter(x => x.a >= 59 && x.a <= 64).length, '| 65-68:', pool.filter(x => x.a >= 65 && x.a <= 68).length, '| 69+:', pool.filter(x => x.a >= 69).length, '| blank occupation 59-68:', pool.filter(x => x.a >= 59 && x.a <= 68 && !x.o.trim()).length);
    console.log('   65-68 occupations:', pool.filter(x => x.a >= 65 && x.a <= 68).map(x => x.a + ' ' + x.o).join('; '));
  }
})().catch(e => { console.error(e); process.exit(1); });
