const fs = require('fs'), path = require('path');
const A = process.argv[2], B = process.argv[3];
const rd = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : null;
for (const f of fs.readdirSync(B).filter(f => /\.jsonl$/.test(f)).sort()) {
  const a = rd(path.join(A, f)), b = rd(path.join(B, f)); if (!a) { console.log(f, 'MISSING in A'); continue; }
  const cols = {}; let n = Math.min(a.length, b.length), diffRows = 0;
  for (let i = 0; i < n; i++) { let d = false; for (const k of new Set([...Object.keys(a[i]), ...Object.keys(b[i])])) if (String(a[i][k]) !== String(b[i][k])) { d = true; (cols[k] = cols[k] || { n: 0, ex: [] }).n++; if (cols[k].ex.length < 2) cols[k].ex.push(JSON.stringify([a[i][k], b[i][k]]).slice(0, 110)); } if (d) diffRows++; }
  const ks = Object.keys(cols);
  console.log(f.replace('.jsonl', ''), 'rows', a.length, b.length, 'diffRows', diffRows, ks.length ? '\n   ' + ks.map(k => k + ' x' + cols[k].n + ' ' + cols[k].ex.join(' ')).join('\n   ') : '');
}
