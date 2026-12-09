// engine.369 Cut 3 — read-only: price mintedRetireeIncome_ with the real pay table over the live Generic_Citizens rows aged 65–68.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path'), vm = require('vm');
const W = process.argv[2];
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => {
  const gc = await getSheetData('Generic_Citizens');
  const H = gc[0]; const iAge = H.indexOf('Age'), iOcc = H.indexOf('Occupation'), iSt = H.indexOf('Status');
  const econ = await getSheetData('Economic_Parameters');
  const iB = H.indexOf('BirthYear');
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) }; vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js', 'phase05-citizens/bondEngine.js'])
    { try { vm.runInContext(fs.readFileSync(path.join(W, f), 'utf8'), sb, { filename: f }); } catch (e) { console.log('load', f, String(e.message).slice(0, 120)); } }
  const ctx = { config: { pensionShare: 0.4, pensionShareMediaCivic: 0.6 } };
  const out = { header: H, total: gc.length - 1, byStatus: {}, aged: [] };
  for (const r of gc.slice(1)) {
    const st = String(r[iSt] || ''); out.byStatus[st] = (out.byStatus[st] || 0) + 1;
    const age = Number(r[iB]) ? 2042 - Number(r[iB]) : Number(r[iAge]); if (!/^(active|emerged|courting)$/i.test(st)) continue; if (!(age >= 59 && age <= 68)) continue;
    const occ = String(r[iOcc] || '').trim(); let inc, err = '';
    try { inc = sb.mintedRetireeIncome_(ctx, occ, 'seed|' + occ); } catch (e) { err = String(e.message).slice(0, 100); }
    let debt, nw; try { debt = sb.deriveDebtLevel_('s', age, inc || 0); nw = sb.deriveNetWorth_('s', age, inc || 0, 'retired'); } catch (e) { err += ' d:' + String(e.message).slice(0, 80); }
    out.aged.push({ age, occ, st, title: sb.mintedRetireeTitle_(occ), pension: inc, debt, nw, err });
  }
  fs.writeFileSync(__dirname + '/mintPrice.json', JSON.stringify(out, null, 1));
  const a = out.aged.filter(x => x.age >= 65);
  console.log('GC rows', out.total, 'status', JSON.stringify(out.byStatus));
  console.log('aged 59-64:', out.aged.length - a.length, '| aged 65-68:', a.length, '| priced', a.filter(x => x.pension > 0).length, '| zero', a.filter(x => x.pension === 0).length, '| blank occupation', a.filter(x => !x.occ).length, '| errors', a.filter(x => x.err).length);
  a.slice(0, 12).forEach(x => console.log(' ', x.age, '|', x.occ, '->', x.title, '| pension', x.pension, '| debt', x.debt, '| nw', x.nw, x.err));
  console.log('zero-priced titles:', [...new Set(a.filter(x => x.pension === 0).map(x => x.occ || '(blank)'))].join('; '));
})().catch(e => { console.error(e); process.exit(1); });
