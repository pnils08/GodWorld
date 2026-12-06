// Builder 2026-12-06: "So you made them worse" · "MUBA came from me so your removing things no one asked you too".
// Undo applyBioFixes.js: each of the 21 CitizenBio cells back to exactly the text before that edit (the duet's, `now`
// in _bios_fixed.json). Current value must equal what applyBioFixes wrote (else STOP); read back.
require('/root/GodWorld/lib/env'); const sheets = require('/root/GodWorld/lib/sheets'); const fs = require('fs');
const fixes = JSON.parse(fs.readFileSync(__dirname + '/_bios_fixed.json', 'utf8'));
for (const f of fixes) if (f.popid === 'POP-00598') f.fixed = 'Steady in the clubhouse.';
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0]; const iP = h.indexOf('POPID'), iB = h.indexOf('CitizenBio');
  const plan = [];
  for (const f of fixes) {
    const i = d.findIndex((r, k) => k > 0 && String(r[iP]).trim() === f.popid);
    if (String(d[i][iB] || '').trim() !== f.fixed.trim()) throw new Error(f.popid + ' is not the text my edit wrote — STOP');
    plan.push({ popid: f.popid, row: i + 1, back: f.now });
  }
  for (const p of plan) await sheets.updateCell('Simulation_Ledger', p.row, 'CitizenBio', p.back);
  const b = await sheets.getSheetData('Simulation_Ledger'); let ok = 0;
  for (const p of plan) if (String(b[p.row - 1][iB] || '').trim() === String(p.back).trim()) ok++; else console.log('MISMATCH', p.popid);
  console.log('RESTORED ' + plan.length + ', read back ' + ok);
})().catch((e) => { console.error('STOP:', e.message); process.exit(1); });
