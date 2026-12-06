// pipeline.131 Cut 3 — before/after diff summary. usage: node diff.js
const fs = require('fs');
const D = __dirname + '/';
const B = JSON.parse(fs.readFileSync(D + 'before.json', 'utf8'));
const A = JSON.parse(fs.readFileSync(D + 'after.json', 'utf8'));
const L = [];
L.push('# pipeline.131 Cut 3 — before/after (offline, C118 dump copy, no model call)', '');
L.push('Built by `K.wire(SEAT).build(118, { root: <scratch copy of output/ at the C118 dump + world_summary_c118 + the 72 staged C118 pages> })` for the seven kit seats Cut 3 touches, and `buildEconomicSlice(118, { root })` in both variants (the non-seat-file business desk; Mason off his seat file). BEFORE on the merged main code (Cut 1 in), AFTER on the Cut 3 code. W1 = `buildAnglePacket({ free: { rows: true } })`, the seat-file morning; `known` is its fact count. Files: harness.js, before.json, after.json.', '');
L.push('| Seat | version | facts | citizens (lines changed) | slice bytes | W1 known | W1 bytes |', '|---|---|---|---|---|---|---|');
for (const k of Object.keys(A.slices)) {
  const b = B.slices[k], a = A.slices[k];
  if (!a.facts || !b.facts) { L.push('| ' + k + ' | ' + JSON.stringify(a.error || a.reason) + ' |'); continue; }
  const cDiff = a.citizens.filter((t) => !b.citizens.includes(t)).length + b.citizens.filter((t) => !a.citizens.includes(t)).length;
  L.push('| ' + k + ' | ' + b.version + ' → ' + a.version + ' | ' + b.facts.length + ' → ' + a.facts.length + ' | ' + b.citizens.length + ' → ' + a.citizens.length + ' (' + cDiff + ') | ' +
    b.sliceBytes + ' → ' + a.sliceBytes + ' | ' + (b.w1Known != null ? b.w1Known + ' → ' + a.w1Known : '—') + ' | ' + (b.w1Bytes != null ? b.w1Bytes + ' → ' + a.w1Bytes : '—') + ' |');
}
L.push('', '## Fact lines per seat — every line out and every line in (text ⟵ src)', '');
for (const k of Object.keys(A.slices)) {
  const b = B.slices[k], a = A.slices[k];
  if (!a.facts || !b.facts) continue;
  const key = (f) => f.text + '\u0000' + f.src;
  const bk = new Set(b.facts.map(key)), ak = new Set(a.facts.map(key));
  const gone = b.facts.filter((f) => !ak.has(key(f))), added = a.facts.filter((f) => !bk.has(key(f)));
  L.push('### ' + k + ' — ' + gone.length + ' out, ' + added.length + ' in', '');
  for (const f of gone) L.push('- − ' + f.text + '  ⟵ `' + f.src + '`');
  for (const f of added) L.push('- + ' + f.text + '  ⟵ `' + f.src + '`');
  L.push('');
}
L.push('## The shared chaos parser on every summary on disk (C113–C118)', '');
for (const c of ['C113', 'C114', 'C115', 'C116', 'C117', 'C118']) {
  const t = A.chaosParse[c];
  if (!t) continue;
  L.push('- ' + c + ': ' + (t.found ? t.rows.length + ' rows, ' + t.seeds.length + ' seed lines' : 'no ## Chaos Events section'));
  for (const s of ['safety', 'health']) for (const x of A.chaosParse[c + ' ' + s] || []) L.push('  - ' + s + ': ' + x);
}
fs.writeFileSync(D + 'diff-summary.md', L.join('\n') + '\n');
console.log(L.join('\n'));
