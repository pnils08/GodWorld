// engine.390 C122 catch-up, cell by cell vs the prediction made on the post-C121 bench (local snaps; read-only).
// node check-catchup.js <preLabel> <postLabel> <cycle> <predictionFile>
const fs = require('fs'), path = require('path');
const [preL, postL, cycS, predF] = process.argv.slice(2); const N = Number(cycS);
const S = path.join(__dirname, 'snaps');
const GZ_ = (l, t) => JSON.parse(require('zlib').gunzipSync(require('fs').readFileSync('/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e390rb/snaps/' + l + '/' + t.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json.gz'))); // 2026-12-14 re-bench copy: reads snap.js's gz snapshots
const ld = GZ_;
const objs = v => { const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim(); const num = v => Number(String(v).replace(/^C/, ''));
const pred = JSON.parse(fs.readFileSync(path.join(__dirname, predF), 'utf8'));
const pre = Object.fromEntries(objs(ld(preL, 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
const now = Object.fromEntries(objs(ld(postL, 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
const arch = Object.fromEntries(objs(ld(postL, 'Citizen_Archive')).map(r => [s(r.POPID), r]));
const log = objs(ld(postL, 'LifeHistory_Log')).filter(r => num(r.Cycle) === N);
const linesBy = {}; log.forEach(r => { (linesBy[s(r.POPID)] = linesBy[s(r.POPID)] || []).push([s(r.EventTag).split('|')[0], s(r.EventText)]); });
const res = { predicted: pred.counts, cells: 0, matched: 0, mismatches: [], gone: [], rows: [] };
const chk = (p, name, exp, got, rec) => { res.cells++; const ok = String(exp) === String(got); if (ok) res.matched++; else rec.push(name + ': expected ' + exp + ' got ' + got); };
for (const x of pred.rows) {
  const p = x.pop; let r = now[p], where = 'ledger'; if (!r) { r = arch[p]; where = 'archive'; } const a = pre[p];
  const rec = []; if (!r) { res.gone.push(p); continue; }
  const L = linesBy[p] || [];
  if (x.kind === 'retire') {
    chk(p, 'Status', 'Retired', s(r.Status), rec); chk(p, 'RoleType', x.expTitle, s(r.RoleType), rec); chk(p, 'Income', x.expIncome, Number(r.Income), rec);
    chk(p, 'CareerStage', 'retired', s(r.CareerStage), rec); chk(p, 'EmployerBizId', '', s(r.EmployerBizId), rec);
    const ls = L.filter(l => l[0] === 'Retired'); chk(p, '[Retired] lines', 1, ls.length, rec); chk(p, '[Retired] text', 'Retired from ' + x.role + '.', ls[0] ? ls[0][1] : '(none)', rec);
    chk(p, 'since', '', s(r.UnemployedSinceCycle), rec);
  } else {
    chk(p, 'Status', 'Unemployed', s(r.Status), rec); chk(p, 'Income', x.expIncome, Number(r.Income), rec); chk(p, 'LastPay', x.expLastPay, Number(r.LastPay), rec);
    chk(p, 'UnemployedSinceCycle', N, Number(r.UnemployedSinceCycle), rec); chk(p, 'EmployerBizId', '', s(r.EmployerBizId), rec);
    chk(p, 'SkillTags non-blank', 'true', String(!!s(r.SkillTags)), rec);
    const ls = L.filter(l => l[0] === 'Unemployed'); chk(p, '[Unemployed] lines', 1, ls.length, rec); chk(p, '[Unemployed] text', 'Still looking for steady work.', ls[0] ? ls[0][1] : '(none)', rec);
  }
  res.rows.push({ pop: p, kind: x.kind, where, ok: rec.length === 0, preIncome: a ? Number(a.Income) : null, income: Number(r.Income), status: s(r.Status), tags: s(r.SkillTags) });
  if (rec.length) res.mismatches.push({ pop: p, kind: x.kind, where, rec, preIncomeSnap: a ? a.Income : null, predictedFromIncome: x.income });
}
// nobody else moved by the pass: marked since==N or new Retired status, not in the predicted set, and the skip list / 972
const predSet = new Set(pred.rows.map(x => x.pop));
res.otherMarked = Object.values(now).filter(r => num(r.UnemployedSinceCycle) === N && !predSet.has(s(r.POPID))).map(r => s(r.POPID));
res.otherNewRetired = Object.values(now).filter(r => pre[s(r.POPID)] && s(pre[s(r.POPID)].Status).toLowerCase() !== 'retired' && s(r.Status).toLowerCase() === 'retired' && !predSet.has(s(r.POPID))).map(r => s(r.POPID));
res.catchupTagLines = { Retired: log.filter(r => s(r.EventTag).split('|')[0] === 'Retired').length, Unemployed: log.filter(r => s(r.EventTag).split('|')[0] === 'Unemployed').length,
  RetiredOnPredictedOnly: log.filter(r => s(r.EventTag).split('|')[0] === 'Retired' && !predSet.has(s(r.POPID))).map(r => s(r.POPID)), UnemployedOnOther: log.filter(r => s(r.EventTag).split('|')[0] === 'Unemployed' && !predSet.has(s(r.POPID))).map(r => s(r.POPID)) };
const keep = ['POP-00508', 'POP-00509', 'POP-00510', 'POP-01058', 'POP-00972'];
res.skipUnchanged = keep.map(p => { const a = pre[p], b = now[p]; if (!a) return { pop: p, note: 'not on pre ledger' }; if (!b) return { pop: p, note: 'gone from ledger now' };
  const same = ['Status', 'Income', 'EmployerBizId', 'RoleType', 'CareerStage', 'UnemployedSinceCycle', 'LastPay'].every(c => s(a[c]) === s(b[c])); return { pop: p, preStatus: s(a.Status), nowStatus: s(b.Status), sameCells: same, preIncome: s(a.Income), nowIncome: s(b.Income) }; });
fs.writeFileSync(path.join(__dirname, 'reads', 'catchup-c' + N + '.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify({ predicted: res.predicted, cells: res.cells, matched: res.matched, mismatchRows: res.mismatches.length, gone: res.gone, otherMarked: res.otherMarked, otherNewRetired: res.otherNewRetired, catchupTagLines: res.catchupTagLines, skipUnchanged: res.skipUnchanged }, null, 1));
res.mismatches.slice(0, 40).forEach(m => console.log('MISMATCH', JSON.stringify(m)));
