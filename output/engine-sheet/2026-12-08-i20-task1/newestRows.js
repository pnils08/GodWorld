// infrastructure.20 Task 7 — read-only: the newest rows of two live tabs, where each row's first filled cell sits
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => { for (const t of ['Reflection_Intake', 'Citizen_Media_Usage']) {
  const v = await getSheetData(t); console.log(t, 'rows', v.length - 1, 'header', v[0].slice(0, 4).join(','));
  v.slice(-6).forEach((r, i) => console.log('  row', v.length - 5 + i, 'first filled col', r.findIndex(c => String(c).trim() !== '') + 1, '|', r.slice(0, 4).map(c => String(c).slice(0, 28)).join(' | ')));
} })().catch(e => { console.error(e); process.exit(1); });
