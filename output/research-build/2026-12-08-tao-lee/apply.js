// Builder 2026-12-08: "a and add to his bio b" — Tao Lee (POP-00764) takes his house as employer and its leader's title
// (option A), and his bio keeps the day job (option B). Three cells, each checked against its current value, read back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const ADD = ' By day he is a community organizer with the West Oakland Community Center.';
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0];
  const c = n => { const i = h.indexOf(n); if (i < 0) throw new Error('no column ' + n); return i; };
  const iPop = c('POPID'), iEmp = c('EmployerBizId'), iRole = c('RoleType'), iBio = c('CitizenBio'), iF = c('First'), iL = c('Last');
  const at = d.map((r, i) => String(r[iPop]).trim() === 'POP-00764' ? i : -1).filter(i => i > 0);
  if (at.length !== 1) throw new Error('rows ' + at.length);
  const r = d[at[0]], row = at[0] + 1;
  if (String(r[iF]).trim() + ' ' + String(r[iL]).trim() !== 'Tao Lee') throw new Error('name ' + r[iF] + ' ' + r[iL]);
  if (String(r[iEmp]).trim() !== 'BIZ-00028') throw new Error('employer ' + r[iEmp]);
  if (String(r[iRole]).trim() !== 'Community Organizer') throw new Error('role ' + r[iRole]);
  const bio = String(r[iBio] || '').trim();
  if (!bio.startsWith('Helps run a Buddhist sangha') || bio.includes('community organizer with the West Oakland')) throw new Error('bio not as read');
  const plan = { EmployerBizId: 'BIZ-00087', RoleType: 'Reverend, Lake Merritt Mindfulness Sangha', CitizenBio: bio + ADD };
  if (!process.argv.includes('--apply')) return console.log('dry: row', row, JSON.stringify(plan).slice(0, 300));
  for (const [k, v] of Object.entries(plan)) await sheets.updateCell('Simulation_Ledger', row, k, v);
  const b = (await sheets.getSheetData('Simulation_Ledger'))[at[0]];
  const ok = b[iEmp] === plan.EmployerBizId && b[iRole] === plan.RoleType && b[iBio] === plan.CitizenBio;
  console.log('read back 3 cells:', ok ? 'OK' : 'MISMATCH', '|', b[iEmp], '|', b[iRole], '|', String(b[iBio]).slice(-90));
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
