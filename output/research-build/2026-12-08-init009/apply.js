// pipeline.131 — INIT-009 Notes said "in C109" while ProposedCycle is 110.
// Builder 2026-12-08: "Cycle 110 (the field)" — fix the notes line, one cell.
// Reads the live cell first; writes only if it holds exactly one "in C109" and ProposedCycle is 110; reads back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
(async () => {
  const data = await sheets.getSheetData('Initiative_Tracker');
  const head = data[0];
  const ci = n => head.indexOf(n);
  const i = data.findIndex((r, k) => k > 0 && String(r[ci('InitiativeID')]).trim() === 'INIT-009');
  if (i < 1) throw new Error('INIT-009 not found');
  const notes = String(data[i][ci('Notes')]);
  const pc = String(data[i][ci('ProposedCycle')]).trim();
  console.log('before ProposedCycle', pc, '| Notes:', JSON.stringify(notes.slice(0, 120)));
  if (pc !== '110') throw new Error('ProposedCycle is not 110 — stop');
  if ((notes.match(/in C109\b/g) || []).length !== 1) throw new Error('Notes does not hold exactly one "in C109" — stop');
  const next = notes.replace(/in C109\b/, 'in C110');
  if (process.argv.includes('--apply')) {
    await sheets.updateCell('Initiative_Tracker', i + 1, 'Notes', next);
    const back = await sheets.getSheetData('Initiative_Tracker');
    const got = String(back[i][ci('Notes')]);
    console.log('read back', got === next ? 'MATCH' : 'MISMATCH', JSON.stringify(got.slice(0, 120)));
  } else console.log('dry — would write:', JSON.stringify(next.slice(0, 120)));
})().catch(e => { console.error(e.message); process.exit(1); });
