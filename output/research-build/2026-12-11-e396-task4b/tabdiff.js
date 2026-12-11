// engine.391 Task 4 (copied from engine.387): every-tab comparison of two full snapshots (local, read-only). usage: node tabdiff.js <labelA> <labelB>
// Per tab: IDENTICAL (byte-equal values), SAME-BUT-TIME (equal once columns named like a time stamp are dropped and rows are
// compared as a multiset), or DIFFERENT (rows only in A / only in B). Prints a summary line per tab and a JSON file.
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/-root-GodWorld/1cf27083-4b24-44db-aec2-5036861f67a7/scratchpad/e396t4b-snaps';
const TIME = /^(timestamp|lastupdated|updatedat|startedat|createdat|lastrun|recordjson)$/i;
const load = (l, t) => { const f = FULL + '/' + l + '/' + t; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
function cmp(a, b) {
  if (JSON.stringify(a) === JSON.stringify(b)) return { v: 'IDENTICAL' };
  const h = (a[0] || []).map(String), hb = (b[0] || []).map(String);
  const keep = h.map((k, i) => TIME.test(k.trim()) ? -1 : i).filter(i => i >= 0);
  const key = (r, hh) => JSON.stringify(keep.map(i => { const j = hh.indexOf(h[i]); return j < 0 ? null : (r[j] === undefined ? '' : r[j]); }));
  const A = a.slice(1).map(r => key(r, h)), B = b.slice(1).map(r => key(r, hb));
  const m = new Map(); A.forEach(x => m.set(x, (m.get(x) || 0) + 1));
  const onlyB = []; B.forEach(x => { const c = m.get(x) || 0; if (c > 0) m.set(x, c - 1); else onlyB.push(x); });
  const onlyA = []; m.forEach((c, x) => { for (let i = 0; i < c; i++) onlyA.push(x); });
  if (!onlyA.length && !onlyB.length && JSON.stringify(h) === JSON.stringify(hb)) return { v: 'SAME-BUT-TIME', dropped: keep.length < h.length ? h.filter((k, i) => !keep.includes(i)) : [] };
  return { v: 'DIFFERENT', rowsA: A.length, rowsB: B.length, onlyA: onlyA.length, onlyB: onlyB.length, egA: onlyA.slice(0, 3).map(s => s.slice(0, 400)), egB: onlyB.slice(0, 3).map(s => s.slice(0, 400)) };
}
if (require.main === module) {
  const [la, lb] = process.argv.slice(2);
  const tabs = [...new Set(fs.readdirSync(FULL + '/' + la).concat(fs.readdirSync(FULL + '/' + lb)))].sort();
  const out = {};
  for (const t of tabs) { const a = load(la, t), b = load(lb, t); out[t.replace('.json.gz', '')] = (!a || !b) ? { v: 'MISSING-ON-ONE' } : cmp(a, b); }
  const by = v => Object.keys(out).filter(k => out[k].v === v);
  console.log(la + ' vs ' + lb + ': IDENTICAL ' + by('IDENTICAL').length + ', SAME-BUT-TIME ' + by('SAME-BUT-TIME').length + ', DIFFERENT ' + by('DIFFERENT').length + ', MISSING ' + by('MISSING-ON-ONE').length);
  console.log('IDENTICAL: ' + by('IDENTICAL').join(', '));
  console.log('SAME-BUT-TIME: ' + by('SAME-BUT-TIME').map(k => k + (out[k].dropped && out[k].dropped.length ? '[' + out[k].dropped.join('/') + ']' : '')).join(', '));
  by('DIFFERENT').forEach(k => console.log('DIFFERENT ' + k + ': rows ' + out[k].rowsA + '/' + out[k].rowsB + ', only-A ' + out[k].onlyA + ', only-B ' + out[k].onlyB));
  by('MISSING-ON-ONE').forEach(k => console.log('MISSING ' + k));
  fs.writeFileSync(__dirname + '/logs/tabdiff-' + la + '-vs-' + lb + '.json', JSON.stringify(out, null, 1));
}
module.exports = { load, cmp, FULL };
