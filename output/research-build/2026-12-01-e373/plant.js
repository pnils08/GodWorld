// Bench only: plant one open points_ou slip on a C119 pilot so a points bet settles end to end at the C119 fire.
require('/root/GodWorld/lib/env');
const B = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
process.env.GODWORLD_SHEET_ID = B;
const S = require('/root/GodWorld/lib/sheets');
(async () => {
  const feed = await S.getRawSheetData('Undocked_Feed');
  const h = feed[0], iT = h.indexOf('TargetCycle'), iP = h.indexOf('POPID'), iPts = h.indexOf('PointsDelta');
  const rows = feed.slice(1).filter(r => Number(r[iT]) === 119 && r[iPts] !== '' && r[iPts] != null);
  if (!rows.length) throw new Error('no read C119 night on the bench');
  const pilot = String(rows[0][iP]).toUpperCase();
  const total = rows.filter(r => String(r[iP]).toUpperCase() === pilot).reduce((a, r) => a + Number(r[iPts]), 0);
  const c = await S.getRawSheetData('Casino_Ledger');
  const H = c[0];
  const row = H.map(k => ({ WagerId: 'e373plant0001', CyclePlaced: 118, POPID: 'POP-00114', MarketFamily: 'undocked', MarketId: 'points_ou',
    EventId: 'c119:' + pilot, Side: 'over:10.5', Stake: 100, Odds: 1.83, Payout: 0, Status: 'open' }[k] ?? ''));
  await S.appendRows('Casino_Ledger', [row]);
  const back = (await S.getRawSheetData('Casino_Ledger')).filter(r => r[0] === 'e373plant0001');
  console.log('planted ' + back.length + ': POP-00114 (Retired: places nothing, so the dice stay where they were) over 10.5 on ' + pilot + ' (C119 total read ' + total.toFixed(2) + ' → expect settled-win)');
})().catch(e => { console.error(e.message); process.exit(1); });
