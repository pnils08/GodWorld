// Builder 2026-12-08: "yes mint the business" — Tao Lee's house, Lake Merritt Mindfulness Sangha, onto the business ledger
// through the same door as the 11-24 four (Business_Intake staged -> processBusinessIntake.js), then his EmployerBizId.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const NAME = 'Lake Merritt Mindfulness Sangha';
(async () => {
  const it = await sheets.getSheetData('Business_Intake');
  if (JSON.stringify(it[0]) !== JSON.stringify(['Name', 'Sector', 'Neighborhood', 'Description', 'SourceEdition', 'SourceCycle', 'Status'])) throw new Error('Business_Intake header moved: ' + JSON.stringify(it[0]));
  if (it.slice(1).some(r => String(r[0]).trim() === NAME)) throw new Error('already on Business_Intake');
  const bl = await sheets.getSheetData('Business_Ledger'); const iN = bl[0].indexOf('Name');
  if (bl.slice(1).some(r => String(r[iN]).trim() === NAME)) throw new Error('already on Business_Ledger');
  const fo = await sheets.getSheetAsObjects('Faith_Organizations'); const house = fo.find(o => String(o.Organization).trim() === NAME);
  if (!house) throw new Error('no Faith_Organizations row'); console.log('house:', house.Neighborhood, '| leader', house.Leader, house.LeaderPOPID);
  let at = it.length + 1; for (let i = 1; i < it.length; i++) if (!it[i].some(c => String(c || '').trim())) { at = i + 1; break; }
  const row = [NAME, 'Faith Organization', house.Neighborhood, 'congregation on Faith_Organizations with no ledger row (builder 2026-12-08)', 'Faith_Organizations', '119', 'staged'];
  if (!process.argv.includes('--apply')) return console.log('dry: would write Business_Intake row', at, JSON.stringify(row));
  await sheets.updateRange('Business_Intake!A' + at + ':G' + at, [row]);
  const back = (await sheets.getSheetData('Business_Intake'))[at - 1];
  console.log('read back row', at, JSON.stringify(back), JSON.stringify(back) === JSON.stringify(row) ? 'OK' : 'MISMATCH');
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
