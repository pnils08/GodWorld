// engine.380 agy fold check: any live ECL row already carrying an employerclass term, an EMPLOYER fragment slot, or $EMPLOYER text.
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => { const d = await getSheetData('Event_Content_Ledger'); const H = d[0].map(String), ix = n => H.indexOf(n);
  const hits = d.slice(1).filter(r => /employerclass/i.test(String(r[ix('Conditions')])) || /^EMPLOYER$/i.test(String(r[ix('Slot')]).trim()) || /\$EMPLOYER/.test(String(r[ix('Text')])));
  console.log('rows', d.length - 1, '| employerclass / EMPLOYER slot / $EMPLOYER rows:', hits.length); hits.forEach(r => console.log(JSON.stringify(r).slice(0, 200)));
})().catch(e => { console.error(e.message); process.exit(1); });
