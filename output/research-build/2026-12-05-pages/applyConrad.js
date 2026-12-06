// engine.377 — builder's four rulings 2026-12-05 on the page sweep:
// "1. Yes if they retire their events should fire as a retired citizen, 2. The child counts should likely return as they remember their children, 3. Yes, 4. We should fix these"
// Only cells whose value is clear from the citizen's own page plus the row's earlier value (Aug 12 snapshot / Jan 19 export).
// Each write: current value must equal `from` (else STOP), write in place by POPID, read back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const FIX = [
  ['POP-00124', 'BirthYear', '2005', '2010'],   // Steve Conrad — card age 29 at his last season 2039; builder 2026-12-06: active in 2042, "Yes"
  ['POP-00124', 'Status', 'Retired', 'Active'],
  ['POP-00124', 'RoleType', 'Ex-As Star - RF', 'Right Fielder, Philadelphia Phillies'],
  ['POP-00124', 'ClockMode', 'ENGINE', 'GAME'],
  ['POP-00124', 'EconomicProfileKey', 'Retired', 'SPORTS_OVERRIDE'],
  ['POP-00124', 'CareerStage', 'retired', 'senior'],
];
const _UNUSED = [
  // 1. retirement event on the row's own LifeHistory; Status follows (the form the 9 retired rows carry: Status Retired, role kept)
  ['POP-00470', 'Status', 'Active', 'Retired'],   // Maren Johns, C111 [Retirement]
  ['POP-00177', 'Status', 'Active', 'Retired'],   // Elle Lilo, C115
  ['POP-00302', 'Status', 'Active', 'Retired'],   // Toto Foto, Y3C14
  ['POP-00705', 'Status', 'Active', 'Retired'],   // Jessie Berry, C109
  // 2. child counts return to the Aug 12 value the citizen remembers
  ['POP-00192', 'NumChildren', '0', '2'],   // Bea Cartier "my oldest daughter", "the kids are grown"
  ['POP-00197', 'NumChildren', '0', '3'],   // Rigo Ryno "my daughter"
  ['POP-00323', 'NumChildren', '0', '1'],   // Cooper Erazmo "my daughter"
  ['POP-00769', 'NumChildren', '0', '2'],   // Dax Monroe "my kids growing up"
  ['POP-00789', 'NumChildren', '0', '1'],   // Elias Varek "my daughter" x3
  // 3. widowed
  ['POP-00802', 'MaritalStatus', 'married', 'widowed'],   // Funmi Shah "after my husband passed"
  // 4. back to the earlier row value the page was written against
  ['POP-00004', 'BirthYear', '1987', '1977'],   // Lucia Polito "sixty-four years in Fruitvale" (Aug 1977)
  ['POP-00050', 'OrginCity', 'Pennsylvania', 'Oakland'],   // Ernesto Quintero "I grew up in West Oakland" (Jan + Aug Oakland)
];
const APPLY = process.argv.includes('--apply');
(async () => {
  const data = await sheets.getSheetData('Simulation_Ledger');
  const h = data[0]; const iPop = h.indexOf('POPID');
  const plan = [];
  for (const [pop, col, from, to] of FIX) {
    const ic = h.indexOf(col); if (ic < 0) throw new Error('no column ' + col);
    const hits = data.map((r, i) => (String(r[iPop]).trim() === pop ? i : -1)).filter((i) => i > 0);
    if (hits.length !== 1) throw new Error(pop + ' rows ' + hits.length);
    const cur = String(data[hits[0]][ic]).trim();
    if (cur !== from) throw new Error(`${pop} ${col} is "${cur}", expected "${from}" — STOP`);
    plan.push({ pop, col, row: hits[0] + 1, from, to, ic });
  }
  plan.forEach((p) => console.log(`${p.pop} row ${p.row} ${p.col}: ${p.from} -> ${p.to}`));
  if (!APPLY) return console.log('dry run, ' + plan.length);
  for (const p of plan) await sheets.updateCell('Simulation_Ledger', p.row, p.col, p.to);
  const back = await sheets.getSheetData('Simulation_Ledger');
  let ok = 0; for (const p of plan) { const r = back[p.row - 1]; if (String(r[iPop]).trim() === p.pop && String(r[p.ic]).trim() === p.to) ok++; else console.log('MISMATCH', p.pop, p.col); }
  console.log('WROTE ' + plan.length + ', read back ' + ok);
})().catch((e) => { console.error('STOP:', e.message); process.exit(1); });
