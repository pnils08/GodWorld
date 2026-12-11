// engine.380 Task 4: active Event_Content_Ledger rows whose text the work-lines rule (utilities/workLines.js) reads as a boss / coworker / shift / paycheck line. Read-only.
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const fs = require('fs');
const W = new Function(fs.readFileSync(process.argv[2] || '/root/GodWorld-e380/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_ };')();
(async () => { const d = await getSheetData('Event_Content_Ledger'); const H = d[0].map(String), ix = n => H.indexOf(n);
  const act = d.slice(1).filter(r => !/^(n|no|false|0)$/i.test(String(r[ix('Active')]).trim()));
  const hit = act.filter(r => W.isWorkLifeLine_(r[ix('Text')]));
  console.log('active rows', act.length, '— work-life text', hit.length);
  const byCond = {};
  hit.forEach(r => { const c = String(r[ix('Conditions')] || '-'); const k = /occupation=/.test(c) ? 'occupation=' : /lifestate=working/.test(c) ? 'lifestate=working' : /employer/.test(c) ? 'employer*' : c === '-' ? 'blank' : 'other'; byCond[k] = (byCond[k] || 0) + 1; });
  console.log('by condition', JSON.stringify(byCond));
  hit.forEach(r => console.log([r[ix('PoolKey')], 'cond=' + (r[ix('Conditions')] || '-'), String(r[ix('Text')]).slice(0, 90)].join(' | ')));
})().catch(e => { console.error(e.message); process.exit(1); });
