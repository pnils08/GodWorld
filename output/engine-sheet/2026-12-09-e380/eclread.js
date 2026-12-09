// engine.380 Task 1: read-only pull of the live Event_Content_Ledger; every active row whose line text speaks of a job
// (boss, coworker, colleague, paycheck, shift, workplace, hired, the job, at/to/after work, crew, office). Writes eclread.json.
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const WORK = /\b(boss|coworkers?|co-workers?|colleagues?|paycheck|supervisor|foreman|overtime|workplace|hired|clocked|employer|the job|a job|their job|first job|at work|to work|after work|from work|shift|break room|old crew|the crew|the office)\b/i;
(async () => {
  const d = await getSheetData('Event_Content_Ledger'); const H = d[0].map(String); const ix = n => H.indexOf(n);
  console.log('header', JSON.stringify(H)); console.log('rows', d.length - 1);
  const textCols = H.map((h, i) => i).filter(i => /line|text|variant|fragment/i.test(H[i]));
  const out = [];
  for (const r of d.slice(1)) {
    const active = ix('Active') < 0 || !/^no$/i.test(String(r[ix('Active')]).trim());
    const texts = textCols.map(i => String(r[i] || '')).filter(t => WORK.test(t));
    if (!active || !texts.length) continue;
    out.push({ pool: r[ix('PoolKey')], kind: r[ix('Kind')], tags: r[ix('Tags')], cond: r[ix('Conditions')], text: texts.join(' / ').slice(0, 200) });
  }
  const has = (o, re) => re.test(String(o.cond || ''));
  const sum = { rows: out.length, employer: out.filter(o => has(o, /employer/i)).length, occupation: out.filter(o => has(o, /occupation/i)).length,
    workingOnly: out.filter(o => has(o, /lifestate=working/i) && !has(o, /employer|occupation/i)).length, none: out.filter(o => !has(o, /lifestate=working|employer|occupation/i)).length,
    sourceOccupation: out.filter(o => /source:occupation/.test(String(o.tags))).length, withCoworker: out.filter(o => /with:coworker/.test(String(o.tags))).length };
  fs.writeFileSync(__dirname + '/eclread.json', JSON.stringify({ textCols: textCols.map(i => H[i]), sum, rows: out }, null, 1));
  console.log('text columns', textCols.map(i => H[i]).join(', ')); console.log(JSON.stringify(sum));
})().catch(e => { console.error(e.message); process.exit(1); });
