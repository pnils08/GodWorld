// engine.390 work-line check, stricter than the e380 regex rule (local snaps; read-only): on every row Unemployed AT THE END of the fired
// Cycle (Career runs before CitizenEvents, godWorldEngine2.js:747/760, so end-of-Cycle Status = Status at event time, except a row hired in
// the same Career phase which is employed at event time), report any life line with source:occupation / act:shift / with:coworker / place:BIZ- /
// a work-life or workplace regex hit (utilities/workLines.js at 7dfb54bd4). Hired-this-Cycle rows are scanned apart (employed at event time).
// node check-workflag.js <preLabel> <postLabel> <cycle>
const fs = require('fs'), path = require('path');
const W = new Function(fs.readFileSync('/root/GodWorld-e390/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_ };')();
const [preL, postL, cS] = process.argv.slice(2); const N = Number(cS);
const GZ_ = (l, t) => JSON.parse(require('zlib').gunzipSync(require('fs').readFileSync('/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e390rb/snaps/' + l + '/' + t.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json.gz'))); // 2026-12-14 re-bench copy: reads snap.js's gz snapshots
const ld = GZ_;
const objs = v => { const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim(); const num = v => Number(String(v).replace(/^C/, ''));
const pre = Object.fromEntries(objs(ld(preL, 'Simulation_Ledger')).map(r => [s(r.POPID), r])); const now = Object.fromEntries(objs(ld(postL, 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
const log = objs(ld(postL, 'LifeHistory_Log')).filter(r => num(r.Cycle) === N);
const stillOut = new Set(Object.keys(now).filter(p => s(now[p].Status).toLowerCase() === 'unemployed'));
const hired = new Set(Object.keys(now).filter(p => pre[p] && s(pre[p].Status).toLowerCase() === 'unemployed' && s(now[p].EmployerBizId)));
const flag = r => { const t = s(r.EventText), tg = s(r.EventTag); const why = [];
  if (W.isWorkLifeLine_(t)) why.push('worklife-regex'); if (W.isWorkplaceLine_(t)) why.push('workplace-regex');
  if (/source:occupation/.test(tg)) why.push('source:occupation'); if (/act:shift/.test(tg)) why.push('act:shift'); if (/with:coworker/.test(tg)) why.push('with:coworker'); if (/place:BIZ-/.test(tg)) why.push('place:BIZ');
  return why; };
const res = { cycle: N, stillUnemployedRows: stillOut.size, hiredRows: hired.size, linesOnStillUnemployed: 0, flaggedStill: [], linesOnHired: 0, flaggedHired: 0, flaggedHiredSample: [] };
log.forEach(r => { const p = s(r.POPID); const w = flag(r);
  if (stillOut.has(p)) { res.linesOnStillUnemployed++; if (w.length) { const tg = s(r.EventTag).split('|')[0]; res.flaggedStill.push({ pop: p, tag: tg, why: w, t: s(r.EventText).slice(0, 110), bond: tg === 'Bond' }); } }
  else if (hired.has(p)) { res.linesOnHired++; if (w.length) { res.flaggedHired++; if (res.flaggedHiredSample.length < 6) res.flaggedHiredSample.push({ pop: p, why: w, t: s(r.EventText).slice(0, 90), emp: s(now[p].EmployerBizId) }); } } });
fs.writeFileSync(path.join(__dirname, 'reads', 'workflag-c' + N + '.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
