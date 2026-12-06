// Builder 2026-12-06: "Both take canon and if named they get minted". Canon C88: "Jerome Banks, 14, a ninth-grader at
// OUASA whose father is Theo Banks". One Advancement_Intake1 row; the next fire's intake door mints him and wires him as
// Theo Banks's child (wireFamilyMatch_). Written at column A of the first row past the data (G-EC70), read back.
require('/root/GodWorld/lib/env'); const sheets = require('/root/GodWorld/lib/sheets');
const APPLY = process.argv.includes('--apply');
(async () => {
  const d = await sheets.getSheetData('Advancement_Intake1'); const h = d[0];
  const iF = h.indexOf('First'), iL = h.indexOf('Last');
  if (d.slice(1).some((r) => String(r[iF]).trim() === 'Elise' && String(r[iL]).trim() === 'Santana')) throw new Error('already queued');
  const v = { First: 'Elise', Last: 'Santana', RoleType: 'Physician', Tier: '4', ClockMode: 'ENGINE', BirthYear: '2017', Neighborhood: 'Rockridge',
    MatchPopId: 'POP-00034', MatchType: 'child', Gender: 'female',
    Notes: 'canon E100 (C89 profile): "Elise, 24, who completed residency at Highland Hospital" (24 in 2041 → born 2017); the Mayor Avery Santana is her mother; Rockridge by the family-home rule; builder 2026-12-06: named children get minted' };
  const row = h.map((k) => (k && v[k] != null ? v[k] : ''));
  let last = d.length; while (last > 1 && !d[last - 1].some((c) => String(c).trim())) last--;
  const at = last;   // 0-based row index of the first row past the data
  console.log('write at sheet row', at + 1, '|', h.map((k, i) => (k && row[i] ? k + '=' + row[i] : '')).filter(Boolean).join(' | '));
  if (!APPLY) return console.log('dry');
  await sheets.updateRangeByPosition('Advancement_Intake1', at + 1, 0, [row]);   // the function takes a 1-based sheet row
  const back = await sheets.getSheetData('Advancement_Intake1'); const b = back[at] || [];
  console.log('read back:', String(b[iF]) === 'Elise' && String(b[iL]) === 'Santana' && String(b[h.indexOf('MatchPopId')]) === 'POP-00034' ? 'ok' : 'MISMATCH ' + b.slice(0, 15).join('|'));
})().catch((e) => { console.error('STOP', e.message); process.exit(1); });
