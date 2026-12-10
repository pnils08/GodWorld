// engine.390 outcome check (read-only, live): hiring openings per Cycle by field (the matcher's own arithmetic,
// gapFactor 1) against the catch-up's 57 by field — how fast the out-of-work would be hired. Same-field only (E3).
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const fs = require('fs'), vm = require('vm');
(async () => {
  const econ = await getSheetData('Economic_Parameters');
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js']) vm.runInContext(fs.readFileSync('/root/GodWorld-e390/' + f, 'utf8'), sb, { filename: f });
  const B = await getSheetData('Business_Ledger'); const h = B[0], c = n => h.indexOf(n);
  const perField = {}; let total = 0;
  for (const r of B.slice(1)) {
    const stated = Number(r[c('Employee_Count')]), g = Number(r[c('Growth_Rate')]);
    if (!(stated > 0) || !(g > 0)) continue;
    const per = stated * g / 100 / 52;
    const cat = sb.sectorCategory_(r[c('Sector')]);
    perField[cat] = (perField[cat] || 0) + per; total += per;
  }
  const sel = JSON.parse(fs.readFileSync('/root/GodWorld/output/engine-sheet/2026-12-09-e390/catchupPredict-c119.json'));
  const L = await getSheetData('Simulation_Ledger'); const lh = L[0];
  const olds = new Set(sel.retire65.map(x => x[0])), skip = new Set(['POP-00508', 'POP-00509', 'POP-00510', 'POP-01058', 'POP-00972']);
  const byField = {};
  for (const r of L.slice(1)) {
    const g = n => String(r[lh.indexOf(n)] == null ? '' : r[lh.indexOf(n)]).trim();
    if (g('ClockMode').toUpperCase() !== 'ENGINE' || g('Status').toLowerCase() !== 'active' || !g('RoleType') || g('RoleType').toLowerCase() === 'student' || g('EmployerBizId')) continue;
    if (2042 - Number(g('BirthYear')) < 18 || skip.has(g('POPID')) || olds.has(g('POPID'))) continue;
    const f0 = sb.roleFieldOf_(g('RoleType')) || 'none'; const f = (sb.skillTagField_ && sb.skillTagField_(f0)) || f0; // the matcher's alias (tagsMatchCategory_)
    byField[f] = (byField[f] || 0) + 1;
  }
  const out = Object.keys(Object.assign({}, perField, byField)).sort().map(f => ({ field: f, waiting: byField[f] || 0, openingsPerCycle: Math.round((perField[f] || 0) * 100) / 100,
    cyclesToHireAll: byField[f] ? (perField[f] ? Math.round(byField[f] / perField[f] * 10) / 10 : 'never') : '' }));
  console.log(JSON.stringify({ totalOpeningsPerCycle: Math.round(total * 100) / 100, waiting: Object.values(byField).reduce((a, b) => a + b, 0), fields: out.filter(o => o.waiting) }, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
