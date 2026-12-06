// Builder 2026-12-06: "Fix them" — the 21 flagged duet bios corrected by edits only (cut made-up / contradicted claims
// and stat lines, restore dropped facts in the old bio's words; _bios_fixed.json). Vladimir Gonzalez: the one true
// line left after the cuts. Each CitizenBio must still equal what the check read (else STOP); written in place; read back.
require('/root/GodWorld/lib/env'); const sheets = require('/root/GodWorld/lib/sheets'); const fs = require('fs');
const APPLY = process.argv.includes('--apply');
const fixes = JSON.parse(fs.readFileSync(__dirname + '/_bios_fixed.json', 'utf8'));
for (const f of fixes) if (f.popid === 'POP-00598') f.fixed = 'Steady in the clubhouse.';
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0]; const iP = h.indexOf('POPID'), iB = h.indexOf('CitizenBio');
  const plan = [];
  for (const f of fixes) {
    const hits = d.map((r, i) => (String(r[iP]).trim() === f.popid ? i : -1)).filter((i) => i > 0);
    if (hits.length !== 1) throw new Error(f.popid + ' rows ' + hits.length);
    const cur = String(d[hits[0]][iB] || '').trim();
    if (cur !== String(f.now || '').trim()) throw new Error(f.popid + ' bio changed since the check — STOP');
    plan.push({ popid: f.popid, name: f.name, row: hits[0] + 1, fixed: f.fixed });
  }
  console.log('planned', plan.length);
  if (!APPLY) return;
  for (const p of plan) await sheets.updateCell('Simulation_Ledger', p.row, 'CitizenBio', p.fixed);
  const back = await sheets.getSheetData('Simulation_Ledger'); let ok = 0;
  for (const p of plan) if (String(back[p.row - 1][iB] || '').trim() === p.fixed.trim() && String(back[p.row - 1][iP]).trim() === p.popid) ok++; else console.log('MISMATCH', p.popid);
  console.log('WROTE ' + plan.length + ', read back ' + ok);
})().catch((e) => { console.error('STOP:', e.message); process.exit(1); });
