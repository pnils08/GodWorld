// engine.371 — the change moves words only: the week fired on stage 90 (base) and on the candidate (full), from the same
// live sync, gives every log row (POPID, EventTag, EventText, hood) identical, in order, once the six old strings in the
// base are read as the six new ones.
//   node compare.js
const fs = require('fs');
const PAIRS = [['a campus quad', 'a warehouse-campus yard'], ['a student cafe', 'a converted-warehouse cafe'], ['a student organization', 'a warehouse-campus front desk'],
  ['sat in on an open campus lecture', 'sat in on an open talk at a warehouse campus'], ['browsed the campus bookstore', 'browsed the reading shelf at a converted-warehouse cafe'],
  ['heard student voices drifting past', 'heard the campus lunch crowd drifting past']];
const [a, b] = ['base', 'full'].map(l => JSON.parse(fs.readFileSync(__dirname + '/after-' + l + '.json', 'utf8')).log);
const m = t => PAIRS.reduce((s, p) => s.split(p[0]).join(p[1]), t), k = r => r.join('|');
const diff = []; let ld = 0, first = '', reworded = 0;
if (a.length !== b.length) diff.push('log rows ' + a.length + ' vs ' + b.length);
for (let i = 0; i < Math.min(a.length, b.length); i++) {
  const x = [a[i][0], a[i][1], m(a[i][2]), a[i][3]];
  if (k(x) !== k(b[i])) { ld++; if (!first) first = i + ': ' + k(x).slice(0, 200) + '  ||  ' + k(b[i]).slice(0, 200); }
  else if (a[i][2] !== b[i][2]) reworded++;
}
if (ld) diff.push(ld + ' log rows differ; first ' + first);
if (!a.length) diff.push('no rows — identical proves nothing');
console.log(JSON.stringify({ logRows: a.length, rowsReworded: reworded, differences: diff.length, first: diff.slice(0, 6),
  verdict: diff.length ? 'FAIL' : reworded ? 'IDENTICAL but for the six lines' : 'IDENTICAL, NOT PROVEN: no reworded row in the week' }, null, 1));
process.exit(diff.length ? 1 : 0);
