// engine.399 bench read (local, read-only) off the snapshots: plan Task 5 / Acceptance 1 / P1.   node read.js
const fs = require('fs'), path = require('path');
const { load, cmp } = require('./tabdiff.js');
const D = __dirname, CYC = 120;
const tab = (l, t) => load(l, t + '.json.gz');
const objs = v => { if (!v || !v.length) return []; const h = v[0].map(String); return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i] === undefined ? '' : r[i]; }); return o; }); };
const have = l => fs.existsSync(path.join(D, 'snaps', l + '.json'));
const r2 = x => Math.round(x * 100) / 100;
const fire = a => { const f = D + '/logs/fire-' + a + '.out'; const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; return { verdict: (s.match(/"verdict": "([^"]+)"/) || [])[1], newEE: (s.match(/"newEE": (\[[^\]]*\])/) || [])[1] }; };
const arrests = l => { const m = {}; objs(tab(l, 'Care_Justice_Census')).filter(r => Number(r.Cycle) === CYC && r.System === 'judicial' && r.GeographicScope === 'neighborhood' && r.IntakeType === 'all').forEach(r => { m[r.Neighborhood] = Number(r.TotalIntakes); }); return m; };
function candRows(arm) {
  const l = arm + '-post'; const v = tab(l, 'Crime_Metrics'); const h = v[0].map(String); const rows = objs(v); const arr = arrests(l);
  const bad = []; let withRep = 0, blanks = 0, over1 = 0, sumRep = 0, sumInc = 0, sumArr = 0; const rates = new Set();
  for (const r of rows) {
    const rep = r.ReportedIncidents, inc = Number(r.IncidentCount), rate = Number(r.ReportingRate), rc = r.ReportedClearance, a = arr[r.Neighborhood];
    if (rep === '' || rep === undefined) { bad.push(r.Neighborhood + ': no ReportedIncidents'); continue; }
    withRep++; sumRep += Number(rep); sumInc += inc; sumArr += (a || 0); rates.add(rate);
    if (Number(r.LastUpdated) !== CYC) bad.push(r.Neighborhood + ': LastUpdated ' + r.LastUpdated);
    if (!(Number(rep) <= inc)) bad.push(r.Neighborhood + ': reported ' + rep + ' > incidents ' + inc);
    if (!(rate >= 0.2 && rate <= 0.9)) bad.push(r.Neighborhood + ': rate ' + rate);
    if (a === undefined) { bad.push(r.Neighborhood + ': no census arrests row'); continue; }
    if (Number(rep) === 0) { if (rc !== '') bad.push(r.Neighborhood + ': reported 0 but clearance "' + rc + '"'); else blanks++; }
    else { if (rc === '' || Number(rc) !== r2(a / Number(rep))) bad.push(r.Neighborhood + ': clearance "' + rc + '" != ' + a + ' / ' + rep + ' = ' + r2(a / Number(rep))); if (Number(rc) > 1) over1++; }
  }
  console.log('  header cols ' + h.length + ' [..' + h.slice(-3).join(', ') + ']; rows ' + rows.length + ', with the reported columns ' + withRep + '; blank clearance (reported 0) ' + blanks + '; over 1: ' + over1);
  console.log('  city: incidents ' + sumInc + ', reported ' + sumRep + ', arrests ' + sumArr + ', arrests/reported ' + (sumRep ? r2(sumArr / sumRep) : '') + '; reporting rate(s) ' + [...rates].join(','));
  console.log('  row checks failed: ' + bad.length + (bad.length ? '\n    ' + bad.join('\n    ') : ''));
  return rows;
}
for (const a of ['a', 'b', 'c']) { if (!have(a + '-post')) { console.log('arm ' + a + ': no post snapshot'); continue; } const f = fire(a); console.log('\n== arm ' + a + ' C' + CYC + ': verdict ' + f.verdict + ', newEE ' + f.newEE); if (a !== 'a') candRows(a); else { const h = tab('a-post', 'Crime_Metrics')[0]; console.log('  base header cols ' + h.length); } }
if (have('a-pre') && have('b-pre')) {
  const A = JSON.parse(fs.readFileSync(D + '/snaps/a-pre.json')), B = JSON.parse(fs.readFileSync(D + '/snaps/b-pre.json'));
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  console.log('\n== STARTING STATE a-pre vs b-pre: tabs that differ ' + diff.length + (diff.length ? ' — ' + diff.join(', ') + '  (the live sheet moved between the syncs; a vs b below is then NOT a clean comparison on those tabs)' : ' — the two arms started from one state'));
}
if (have('a-post') && have('b-post')) {
  const a = tab('a-post', 'Crime_Metrics'), b = tab('b-post', 'Crime_Metrics'); const n = a[0].length;
  const cut = v => v.map(r => { const x = r.slice(0, n); while (x.length < n) x.push(''); return x; });
  console.log('\n== a vs b, Crime_Metrics first ' + n + ' columns (the engine\'s own): ' + (JSON.stringify(cut(a)) === JSON.stringify(cut(b)) ? 'IDENTICAL' : 'DIFFERENT'));
  const cj = l => JSON.stringify(objs(tab(l, 'Care_Justice_Census')).filter(r => Number(r.Cycle) === CYC));
  console.log('== a vs b, Care_Justice_Census C' + CYC + ' rows: ' + (cj('a-post') === cj('b-post') ? 'IDENTICAL' : 'DIFFERENT'));
  const tabs = fs.readdirSync(require('./tabdiff.js').FULL + '/a-post'); const by = { IDENTICAL: [], 'SAME-BUT-TIME': [], DIFFERENT: [] };
  for (const t of tabs) { const x = load('a-post', t), y = load('b-post', t); if (!y) continue; const c = cmp(x, y); by[c.v].push(t.replace('.json.gz', '') + (c.v === 'DIFFERENT' ? ' (rows ' + c.rowsA + '/' + c.rowsB + ', only-a ' + c.onlyA + ', only-b ' + c.onlyB + ')' : '')); }
  console.log('== a vs b, every tab: identical ' + by.IDENTICAL.length + ', same but for time stamps ' + by['SAME-BUT-TIME'].length + ', different ' + by.DIFFERENT.length + '\n   DIFFERENT: ' + by.DIFFERENT.join('; '));
}
if (have('c-post')) {
  const hood = fs.existsSync(D + '/logs/dropped-hood.txt') ? fs.readFileSync(D + '/logs/dropped-hood.txt', 'utf8') : '?';
  const pre = objs(tab('c-pre', 'Crime_Metrics')), post = objs(tab('c-post', 'Crime_Metrics')); const i = post.findIndex(r => r.Neighborhood === hood);
  console.log('\n== arm c, the appended hood "' + hood + '": in pre ' + pre.some(r => r.Neighborhood === hood) + ' (rows ' + pre.length + '); post rows ' + post.length + ', at row ' + (i + 2) + ': ' + JSON.stringify(post[i]));
}
