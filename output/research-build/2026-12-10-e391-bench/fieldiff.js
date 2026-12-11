// engine.391 Task 4: for a DIFFERENT tab, pair rows by position and print which columns differ. node fieldiff.js A B Tab [max]
const { load } = require('./tabdiff');
const [la, lb, tab, max] = process.argv.slice(2);
const a = load(la, tab + '.json.gz'), b = load(lb, tab + '.json.gz'), h = a[0].map(String);
const cols = {}; let n = 0;
for (let i = 1; i < Math.max(a.length, b.length); i++) {
  const ra = a[i] || [], rb = b[i] || [];
  const d = h.map((k, j) => JSON.stringify(ra[j]) === JSON.stringify(rb[j]) ? null : k).filter(Boolean);
  if (!d.length) continue;
  d.forEach(k => cols[k] = (cols[k] || 0) + 1);
  if (n++ < Number(max || 4)) console.log('row ' + (i + 1) + ': ' + d.map(k => k + ' ' + JSON.stringify(ra[h.indexOf(k)]).slice(0, 90) + ' -> ' + JSON.stringify(rb[h.indexOf(k)]).slice(0, 90)).join(' | '));
}
console.log(tab + ': ' + n + ' rows differ; by column ' + JSON.stringify(cols));
