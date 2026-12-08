// engine.369 Cut 1 — the commute line predicted before the fire: buildCommuteFlows_ from main (stage 104) and from the
// candidate (branch e369-cut1), each run in a vm against the SANDBOX's Simulation_Ledger + Business_Ledger. Read only.
require('/root/GodWorld/lib/env');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
process.env.GODWORLD_SHEET_ID = BENCH;
const fs = require('fs'), vm = require('vm');
const { getRawSheetData } = require('/root/GodWorld/lib/sheets');
const WT = '/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/gw-e369';
(async () => {
  console.log('sheet', process.env.GODWORLD_SHEET_ID === BENCH ? 'BENCH' : 'NOT BENCH');
  const sl = await getRawSheetData('Simulation_Ledger'), biz = await getRawSheetData('Business_Ledger');
  const nm = await getRawSheetData('Neighborhood_Map');
  const sheetOf = v => ({ getDataRange: () => ({ getValues: () => v }), getLastRow: () => v.length, getLastColumn: () => v[0].length,
    getRange: (r, c, nr, nc) => ({ getValues: () => v.slice(r - 1, r - 1 + nr).map(x => { const y = x.slice(c - 1, c - 1 + nc); while (y.length < nc) y.push(''); return y; }) }) });
  const out = {};
  for (const [tag, root] of [['stage104', '/root/GodWorld'], ['candidate', WT]]) {
    const logs = [];
    const sb = { Logger: { log: m => logs.push(String(m)) }, console };
    vm.createContext(sb);
    vm.runInContext(fs.readFileSync(root + '/phase01-config/canonNeighborhoodLoader.js', 'utf8'), sb);
    vm.runInContext(fs.readFileSync(root + '/phase02-world-state/commuteFlowEngine.js', 'utf8'), sb);
    const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Business_Ledger' ? sheetOf(biz) : n === 'Neighborhood_Map' ? sheetOf(nm) : null },
      ledger: { headers: sl[0], rows: sl.slice(1).map(r => { const x = r.slice(); while (x.length < sl[0].length) x.push(''); return x; }) } };
    sb.loadCanonNeighborhoods_(ctx);
    sb.buildCommuteFlows_(ctx);
    out[tag] = { stats: ctx.summary.commuteFlowStats, line: logs.find(l => /buildCommuteFlows_ v1\.1/.test(l)) };
    console.log(tag, out[tag].line);
  }
  fs.writeFileSync(__dirname + '/commutePredict.json', JSON.stringify(out, null, 1));
})().catch(e => { console.error(String(e.stack || e).slice(0, 600)); process.exit(1); });
