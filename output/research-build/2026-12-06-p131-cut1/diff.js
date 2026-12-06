const fs = require('fs');
const D = '/root/GodWorld/.claude/worktrees/agent-a49f666fa5e79913d/output/research-build/2026-12-06-p131-cut1/';
const B = JSON.parse(fs.readFileSync(D + 'before.json', 'utf8'));
const A = JSON.parse(fs.readFileSync(D + 'after.json', 'utf8'));
const L = [];
L.push('# pipeline.131 Cut 1 — before/after (offline, C118 dump copy, no model call)', '');
L.push('Built by `K.wire(SEAT).build(118, { root: <scratch copy of output/> })` for every routed seat (14), BEFORE on the unedited code, AFTER on the Cut 1 code. Route counts from `seedsForSeat` on Story_Seed_Deck C115–C118 with Business_Ledger; `uncapped` = before the MAX_SEEDS (10) cut. Files: before.json, after.json.', '');
L.push('## Seeds per seat per cycle (before → after; uncapped in brackets when different)', '', '| Seat | C115 | C116 | C117 | C118 |', '|---|---|---|---|---|');
for (const slug of Object.keys(B.routes)) {
  const cells = ['C115', 'C116', 'C117', 'C118'].map((c) => {
    const b = B.routes[slug][c], a = A.routes[slug][c];
    const s = b.seeds === a.seeds ? String(a.seeds) : '**' + b.seeds + ' → ' + a.seeds + '**';
    return s + (b.uncapped !== b.seeds || a.uncapped !== a.seeds ? ' [' + b.uncapped + '→' + a.uncapped + ']' : '');
  });
  L.push('| ' + slug + ' | ' + cells.join(' | ') + ' |');
}
L.push('', '## Seeds dropped per seat', '');
for (const slug of Object.keys(B.routes)) for (const c of ['C115', 'C116', 'C117', 'C118']) {
  const gone = B.routes[slug][c].ids.filter((i) => !A.routes[slug][c].ids.includes(i));
  const added = A.routes[slug][c].ids.filter((i) => !B.routes[slug][c].ids.includes(i));
  if (gone.length || added.length) L.push('- ' + slug + ' ' + c + ': dropped ' + (gone.join(', ') || '—') + (added.length ? '; added ' + added.join(', ') : ''));
}
L.push('', '## Calendar line (K.calendarContext)', '');
for (const c of Object.keys(B.calendar)) L.push('- ' + c + ': `' + B.calendar[c] + '` → `' + A.calendar[c] + '`' + (B.calendar[c] === A.calendar[c] ? ' (same)' : ''));
L.push('', '## C118 slice lines changed per seat', '');
for (const slug of Object.keys(B.slices)) {
  const b = B.slices[slug], a = A.slices[slug];
  if (b.error || a.error || b.empty || a.empty) { L.push('### ' + slug, '', 'before: ' + JSON.stringify(b.error || b.empty) + ' after: ' + JSON.stringify(a.error || a.empty), ''); continue; }
  const fGone = b.facts.filter((t) => !a.facts.includes(t)), fNew = a.facts.filter((t) => !b.facts.includes(t));
  const cGone = b.citizens.filter((t) => !a.citizens.includes(t)), cNew = a.citizens.filter((t) => !b.citizens.includes(t));
  if (!fGone.length && !fNew.length && !cGone.length && !cNew.length) { L.push('- ' + slug + ': no change'); continue; }
  L.push('', '### ' + slug + ' — facts ' + b.facts.length + ' → ' + a.facts.length + ', citizens ' + b.citizens.length + ' → ' + a.citizens.length + ', seeds ' + b.seeds.length + ' → ' + a.seeds.length, '');
  const cut = (t) => (t.length > 200 ? t.slice(0, 200) + '…' : t);
  L.push('- facts: ' + fGone.length + ' lines out, ' + fNew.length + ' in (first 3 each; whole lists in before/after.json)');
  for (const t of fGone.slice(0, 3)) L.push('  - − ' + cut(t));
  for (const t of fNew.slice(0, 3)) L.push('  - + ' + cut(t));
  L.push('- citizens: ' + cGone.length + ' lines out, ' + cNew.length + ' in');
  for (const t of cGone.slice(0, 2)) L.push('  - − ' + cut(t));
  for (const t of cNew.slice(0, 2)) L.push('  - + ' + cut(t));
  L.push('');
}
fs.writeFileSync(D + 'diff-summary.md', L.join('\n') + '\n');
console.log(L.join('\n'));
