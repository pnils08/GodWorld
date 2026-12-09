// engine.369 Cut 2 — the commute line predicted before each fire: buildCommuteFlows_ from stage 105 (main) and from the
// candidate (git show 3bfc18863, staged in the scratchpad), each run in a vm against the SANDBOX's Simulation_Ledger +
// Business_Ledger + Neighborhood_Map as they stand now. Also counts the rows the candidate's rule sends home
// (Status trimmed = retired, OR Status non-blank, not active, and CareerStage retired) that hold an employer key.
// Read only.  usage: node commutePredict.js <label>
require('/root/GodWorld/lib/env');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
process.env.GODWORLD_SHEET_ID = BENCH;
const fs = require('fs'), vm = require('vm');
const { getRawSheetData } = require('/root/GodWorld/lib/sheets');
const CAND = '/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/e369c2b-cand';
const label = process.argv[2] || 'now';
(async () => {
  console.log('sheet', process.env.GODWORLD_SHEET_ID === BENCH ? 'BENCH' : 'NOT BENCH');
  const sl = await getRawSheetData('Simulation_Ledger'), biz = await getRawSheetData('Business_Ledger');
  const nm = await getRawSheetData('Neighborhood_Map');
  const wc = await getRawSheetData('World_Config'); const cc = (wc.find(r => r[0] === 'cycleCount') || [])[1];
  console.log('bench cycleCount', cc);
  const sheetOf = v => ({ getDataRange: () => ({ getValues: () => v }), getLastRow: () => v.length, getLastColumn: () => v[0].length,
    getRange: (r, c, nr, nc) => ({ getValues: () => v.slice(r - 1, r - 1 + nr).map(x => { const y = x.slice(c - 1, c - 1 + nc); while (y.length < nc) y.push(''); return y; }) }) });
  const out = { label, cycleCount: cc };
  for (const [tag, root] of [['stage105', '/root/GodWorld'], ['candidate', CAND]]) {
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
  const h = sl[0], iS = h.indexOf('Status'), iC = h.indexOf('CareerStage'), iE = h.indexOf('EmployerBizId');
  const home = sl.slice(1).filter(r => { const st = String(r[iS] || '').trim().toLowerCase(); const cs = String(r[iC] || '').trim().toLowerCase();
    return st === 'retired' || (st !== '' && st !== 'active' && cs === 'retired'); });
  out.ruleHome = { rows: home.length, withEmployerKey: home.filter(r => String(r[iE] || '').trim()).length,
    notStatusRetired: home.filter(r => String(r[iS] || '').trim().toLowerCase() !== 'retired').map(r => r[0] + ':' + r[iS]) };
  console.log('rule home rows', JSON.stringify(out.ruleHome));
  fs.writeFileSync(__dirname + '/commutePredict-' + label + '.json', JSON.stringify(out, null, 1));
})().catch(e => { console.error(String(e.stack || e).slice(0, 600)); process.exit(1); });
