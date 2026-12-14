// engine.393 bench reader (read-only, local gz snaps). PREDICTIONS.md P-b 4 and P-c 2-9 on one post-fire snapshot.
//   node read.js <label> [preLabel]       e.g. node read.js c-post c-pre
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SN = '/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e393/snaps/';
const GZ = (l, t) => { const f = SN + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const WL = new Function(fs.readFileSync('/root/GodWorld-e393/utilities/workLines.js', 'utf8') + ';return { employerClassOf_ };')();
const L = require('./lines.js');
const [label, pre] = process.argv.slice(2); const N = 121;
const objs = v => { const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim();
const GROUP = { hospitalized: 'hospital', critical: 'hospital', injured: 'mending', 'serious-condition': 'mending', recovering: 'mending', detained: 'custody' };
const byText = {}; L.rows().forEach(({ n, row }) => { byText[row[3]] = { n, pk: row[1] }; });
const ledRows = objs(GZ(label, 'Simulation_Ledger')); const led = Object.fromEntries(ledRows.map(r => [s(r.POPID), r]));
const preLed = pre ? Object.fromEntries(objs(GZ(pre, 'Simulation_Ledger')).map(r => [s(r.POPID), r])) : {};
const arcV = GZ(label, 'Citizen_Archive'); const arc = arcV ? Object.fromEntries(objs(arcV).map(r => [s(r.POPID), r])) : {};
const log = objs(GZ(label, 'LifeHistory_Log')).filter(r => Number(String(r.Cycle).replace(/^C/, '')) === N);
const ecl = GZ(label, 'Event_Content_Ledger'); const wc = GZ(label, 'World_Config');
const out = { label, logRowsC121: log.length,
  eclPoolRows: ecl.slice(1).filter(r => s(r[0]).toLowerCase() === 'pool').length,
  eclPlantedRows: ecl.slice(1).filter(r => /^(sports\.week\.|care\.)/.test(s(r[1]))).length,
  careLinePoolsOn: (wc.find(r => r[0] === 'careLinePoolsOn') || [])[1], byPool: {}, perRowMax: 0, onGAME: [], workBad: [], careElsewhere: [], careWrongGroup: [] };
const perRow = {};
const yearOf = 2040 + (Math.ceil(N / 52) - 1);
for (const r of log) {
  const t = s(r.EventText), hit = byText[t]; if (!hit) continue;
  out.byPool[hit.pk] = (out.byPool[hit.pk] || 0) + 1; perRow[t] = (perRow[t] || 0) + 1;
  const p = s(r.POPID), row = led[p] || arc[p] || {};
  if (/^sports/.test(hit.pk) && s(row.ClockMode).toUpperCase() === 'GAME') out.onGAME.push(p + ' #' + hit.n);
  if (hit.n === 3 || hit.n === 9 || [15, 21, 29, 34].includes(hit.n)) {
    const cls = WL.employerClassOf_(row.EmployerBizId), st = s(row.Status).toLowerCase(), age = yearOf - (Number(row.BirthYear) || 0);
    const r1 = [3, 15, 34].includes(hit.n);
    const ok = st === 'active' && age >= 18 && (r1 ? (cls === 'biz' || cls === 'untracked') : (cls === 'biz' || cls === 'untracked' || cls === 'self'));
    (out.work = out.work || []).push(p + ' #' + hit.n + ' ' + st + ' ' + cls + ' age ' + age + (ok ? '' : ' BAD'));
    if (!ok) out.workBad.push(p + ' #' + hit.n);
  }
  if (/^care\./.test(hit.pk)) {
    const g = GROUP[s(row.Status).toLowerCase()], gp = GROUP[s((preLed[p] || {}).Status).toLowerCase()];
    if (!g && !gp) out.careElsewhere.push(p + ' ' + s(row.Status) + ' #' + hit.n);
    else if ('care.' + (g || gp) !== hit.pk) out.careWrongGroup.push(p + ' ' + s(row.Status) + ' ' + hit.pk);
  }
}
out.perRowMax = Math.max(0, ...Object.values(perRow)); out.distinctRowsDrawn = Object.keys(perRow).length;
// care: who is in care (post / pre), every C121 row of theirs, and others' rows naming them
const inCare = {};
for (const p of new Set(Object.keys(led).concat(Object.keys(preLed)))) {
  const g = GROUP[s((led[p] || {}).Status).toLowerCase()], gp = GROUP[s((preLed[p] || {}).Status).toLowerCase()];
  if (g || gp) { const r = led[p] || preLed[p]; inCare[p] = { name: (s(r.First) + ' ' + s(r.Last)).trim(), pre: s((preLed[p] || {}).Status), post: s((led[p] || {}).Status) || '(off ledger)', clock: s(r.ClockMode), rows: [], namedBy: [] }; }
}
for (const r of log) {
  const p = s(r.POPID);
  if (inCare[p]) { const hit = byText[s(r.EventText)]; inCare[p].rows.push((hit ? '[' + hit.pk + '] ' : '') + s(r.EventTag) + ' | ' + s(r.EventText).slice(0, 140)); }
  for (const q in inCare) {
    if (q === p) continue;
    const c = inCare[q];
    if ((c.name && s(r.EventText).indexOf(c.name) >= 0) || s(r.WithPopId).toUpperCase() === q || s(r.EventTag).indexOf(q) >= 0)
      c.namedBy.push(p + ' ' + s(r.EventTag) + ' | ' + s(r.EventText).slice(0, 140));
  }
}
out.inCare = inCare;
console.log(JSON.stringify(out, null, 1));
