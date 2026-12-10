// engine.369 Task 3 rebench: the worktree predictor (968f16029 = stage 112 + Task 3) with phase05-citizens/runCareerEngine.js also loaded (sectorCategory_), writing predict-full-<tag>.json here. Read-only. usage: node predictFull.js <codeTree> <sheetId> <tag>
// engine.369 Task 3 — read-only predictor: runRetireeCatchUp_ from a code tree (arg 1, default repo) on an in-memory copy of a
// spreadsheet's Simulation_Ledger + LifeHistory_Log (GODWORLD_SHEET_ID as set by env, or arg 2). Writes nothing to any sheet.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path'), vm = require('vm');
const W = process.argv[2] || '/root/GodWorld';
if (process.argv[3]) process.env.GODWORLD_SHEET_ID = process.argv[3];
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => {
  const [L, LOG, ARC, econ] = [await getSheetData('Simulation_Ledger'), await getSheetData('LifeHistory_Log'), await getSheetData('LifeHistory_Archive'), await getSheetData('Economic_Parameters')];
  const tab = T => ({ getLastRow: () => T.length, getLastColumn: () => T[0].length, getRange: (r, c, nr, nc) => ({ getValues: () => T.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }) });
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'utilities/unemployment.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js', 'phase05-citizens/runCareerEngine.js'])
    vm.runInContext(fs.readFileSync(path.join(W, f), 'utf8'), sb, { filename: f });
  const H = L[0], i = n => H.indexOf(n);
  const rows = L.slice(1).map(r => r.slice());
  const logRows = [];
  const ctx = { config: { pensionShare: 0.4, pensionShareMediaCivic: 0.6, retireeCatchUpCycle: 121, retireeKeepsJob: 'POP-00128,POP-00129,POP-00755' }, now: 'predict', summary: { cycleId: 121 },
    ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'LifeHistory_Log' ? tab(LOG) : n === 'LifeHistory_Archive' ? tab(ARC) : null } };
  sb.queueAppendIntent_ = (c, tab, row) => logRows.push(row); sb.inWorldStamp_ = () => 'Y3C17';
  const dials = sb.retireeCatchUpDials_(ctx);
  const res = sb.runRetireeCatchUp_(ctx, dials, { pop: i('POPID'), status: i('Status'), life: i('LifeHistory'), lastU: i('LastUpdated'), first: i('First'), last: i('Last'),
    hood: i('Neighborhood'), tier: i('Tier'), clock: i('ClockMode'), econ: i('EconomicProfileKey'), income: i('Income'), employer: i('EmployerBizId'),
    former: i('FormerEmployerBizId'), role: i('RoleType'), stage: i('CareerStage'), tags: i('SkillTags') }, 121, {});
  const cols = ['Income', 'EmployerBizId', 'FormerEmployerBizId', 'RoleType', 'CareerStage'];
  const out = [];
  L.slice(1).forEach((r0, k) => { const r1 = rows[k]; if (r0[i('Status')] !== r1[i('Status')] || String(r0[i('Status')]).trim().toLowerCase() !== 'retired') return;
    const d = {}; cols.forEach(c => { if (String(r0[i(c)]) !== String(r1[i(c)])) d[c] = [r0[i(c)], r1[i(c)]]; });
    const line = logRows.find(x => x[1] === r1[i('POPID')]); out.push({ pop: r1[i('POPID')], name: r1[i('First')] + ' ' + r1[i('Last')], moved: d, line: line ? line[4] : null }); });
  fs.writeFileSync(path.join(__dirname, 'predict-full-' + (process.argv[4] || 'run') + '.json'), JSON.stringify({ counts: res.counts, rows: out }, null, 1));
  console.log('counts', JSON.stringify(res.counts), '| rows changed', res.rows.length);
  out.forEach(o => console.log(o.pop, o.name, '|', o.line || '-', '|', Object.entries(o.moved).map(([c, v]) => c + ' ' + v[0] + '→' + v[1]).join('; ')));
})().catch(e => { console.error(e); process.exit(1); });
