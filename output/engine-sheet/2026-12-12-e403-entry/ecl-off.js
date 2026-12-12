// engine.403 (ruled 2026-12-12): five library rows that state a rent rise with no trigger are switched off (Active = no). Live sheet.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const WANT = {
  776: ['lifeEvent.home.up', 'The rent in {hood} went up again and for the first time that felt like an argument for buying.'],
  783: ['lifeEvent.home.down', 'The rent on the {hood} place went up again and the down-payment folder got thinner by the same amount.'],
  792: ['lifeEvent.home.down', 'The landlord in {hood} mentioned a renovation and what rent looks like after one.'],
  807: ['lifeEvent.home.down.M', 'The landlord in {hood} raised the rent enough that the house fund went backward this month.'],
  1288: ['hood.downtown', 'the sound of construction mixes with frustrated murmurs about rising rents near the revitalization site'],
};
(async () => {
  const APPLY = process.argv.includes('--apply');
  const read = async () => await sheets.getSheetData('Event_Content_Ledger');
  let d = await read(); const H = d[0], iK = H.indexOf('PoolKey'), iT = H.indexOf('Text'), iA = H.indexOf('Active');
  console.log('sandbox id in use:', String(process.env.GODWORLD_SHEET_ID || '').indexOf('1tByPp') === 0, 'rows', d.length, 'Active col', iA + 1);
  if (iA !== 8) throw new Error('Active is not column I');
  for (const [row, [k, t]] of Object.entries(WANT)) {
    const r = d[row - 1];
    if (!r || r[iK] !== k || r[iT] !== t) throw new Error('row ' + row + ' is not the expected line: ' + JSON.stringify(r && [r[iK], r[iT]]));
    console.log('row', row, k, '| Active before:', r[iA]);
  }
  const inactiveSpelling = [...new Set(d.slice(1).map((r) => String(r[iA])).filter((v) => !/^y/i.test(v)))];
  console.log('how inactive rows are spelled on the tab:', JSON.stringify(inactiveSpelling));
  if (!APPLY) { console.log('dry run'); return; }
  for (const row of Object.keys(WANT)) await sheets.updateRange('Event_Content_Ledger!I' + row, [['no']]);
  d = await read();
  for (const [row, [k, t]] of Object.entries(WANT)) { const r = d[row - 1]; console.log('read back row', row, r[iK] === k && r[iT] === t ? 'same line' : 'LINE CHANGED', '| Active now:', r[iA]); }
  for (const k of ['lifeEvent.home.up', 'lifeEvent.home.down', 'lifeEvent.home.down.M', 'hood.downtown']) { const p = d.slice(1).filter((r) => r[iK] === k); console.log(k, 'rows', p.length, 'active', p.filter((r) => /^y/i.test(String(r[iA]))).length); }
  console.log('rows on the tab', d.length);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
