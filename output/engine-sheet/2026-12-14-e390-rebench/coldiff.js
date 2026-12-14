// read-only: per-column cell differences between two snapshots of a keyed tab. node coldiff.js <labelA> <labelB> <Tab> [keyCol]
const { load } = require('./tabdiff.js');
const [la, lb, tab, keyCol] = process.argv.slice(2);
const a = load(la, tab + '.json.gz'), b = load(lb, tab + '.json.gz');
const h = a[0].map(String), hb = b[0].map(String), k = keyCol ? h.indexOf(keyCol) : 0, kb = keyCol ? hb.indexOf(keyCol) : 0;
const B = new Map(b.slice(1).map(r => [String(r[kb]), r]));
const cols = {}, ex = {}; let onlyA = 0, matched = 0;
for (const r of a.slice(1)) { const r2 = B.get(String(r[k])); if (!r2) { onlyA++; continue; } matched++; B.delete(String(r[k]));
  h.forEach((c, i) => { const j = hb.indexOf(c); const x = r[i] === undefined ? '' : r[i], y = r2[j] === undefined ? '' : r2[j]; if (String(x) !== String(y)) { cols[c] = (cols[c] || 0) + 1; if (!ex[c]) ex[c] = [r[k], String(x).slice(-160), String(y).slice(-160)]; } }); }
console.log(JSON.stringify({ tab, matched, onlyA, onlyB: B.size, onlyBkeys: [...B.keys()].slice(0, 10), colsDiffering: cols }));
Object.entries(ex).forEach(([c, e]) => console.log('EG', c, JSON.stringify(e)));
