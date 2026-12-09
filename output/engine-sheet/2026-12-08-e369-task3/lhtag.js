// read-only: who among the live Retired carries a bare Retirement EventTag on LifeHistory_Log vs a [Retirement] line in their cell
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const rows = require('./retiredPrice.json');
(async () => {
  const L = await getSheetData('LifeHistory_Log'); const H = L[0], ip = H.indexOf('POPID'), it = H.indexOf('EventTag'), ic = H.indexOf('Cycle');
  const log = {}; L.slice(1).forEach(r => { if (/^Retirement$/i.test(String(r[it]).trim())) (log[r[ip]] = log[r[ip]] || []).push(r[ic]); });
  const out = rows.map(x => ({ pop: x.pop, cell: x.hasLine, log: log[x.pop] || [] }));
  console.log('cell line', out.filter(o => o.cell).length, '| log tag', out.filter(o => o.log.length).length, '| either', out.filter(o => o.cell || o.log.length).length, '| neither', out.filter(o => !o.cell && !o.log.length).length);
  out.filter(o => o.cell !== (o.log.length > 0)).forEach(o => console.log(' differ', o.pop, 'cell', o.cell, 'log', JSON.stringify(o.log)));
  console.log('neither:', out.filter(o => !o.cell && !o.log.length).map(o => o.pop).join(' '));
  const tabs = ['Faith_Organizations']; for (const t of tabs) { try { const F = await getSheetData(t); console.log(t, JSON.stringify(F[0])); F.slice(1).filter(r => /Living Word|Vermeer|POP-00755/i.test(r.join(' '))).forEach(r => console.log(' ', JSON.stringify(r).slice(0, 300))); } catch (e) { console.log(t, 'no tab'); } }
})().catch(e => { console.error(e); process.exit(1); });
