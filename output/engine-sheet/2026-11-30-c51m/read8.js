// read8 = read7 plus one mode for civic.51 M20 (2) — the city carries a standing program whose own money runs short. Bench only.
//   node read8.js low002     on the BENCH tracker: INIT-002 (OARI) BudgetRemaining -> 100000 (under one week of its $240,385), read back
//   any other mode           read7.js, unchanged
const MODE = process.argv[2];
if (MODE !== 'low002') { require('./read7.js'); } else {
  require('/root/GodWorld/lib/env');
  const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
  process.env.GODWORLD_SHEET_ID = BENCH; // the bench, never live; set after lib/env (DEPLOY.md trap 2b)
  const sheets = require('/root/GodWorld/lib/sheets');
  const s = v => String(v == null ? '' : v).trim();
  (async () => {
    if (process.env.GODWORLD_SHEET_ID !== BENCH) throw new Error('aim is not the bench');
    const raw = await sheets.getRawSheetData('Initiative_Tracker'); const head = raw[0].map(s);
    const iId = head.indexOf('InitiativeID'), iRem = head.indexOf('BudgetRemaining'), iTot = head.indexOf('BudgetTotal'), iSt = head.indexOf('Stage'), iStat = head.indexOf('Status');
    if (iId < 0 || iRem < 0 || iTot < 0 || iSt < 0 || iStat < 0) throw new Error('tracker lacks InitiativeID / BudgetRemaining / BudgetTotal / Stage / Status');
    const at = raw.findIndex((r, i) => i > 0 && s(r[iId]) === 'INIT-002'); if (at < 0) throw new Error('INIT-002 not on the bench tracker');
    if (!/^(standing|delivering)$/i.test(s(raw[at][iSt])) || !/^(passed|override-passed)$/i.test(s(raw[at][iStat]))) throw new Error('INIT-002 is not a standing row on the bench — the plant would prove nothing');
    const was = Number(raw[at][iRem]); if (!(was > 1000000)) throw new Error('INIT-002 BudgetRemaining reads ' + raw[at][iRem] + ' — already planted? sync first');
    await sheets.updateRowFields('Initiative_Tracker', at + 1, { BudgetRemaining: 100000 });
    const back = (await sheets.getRawSheetData('Initiative_Tracker'))[at];
    console.log('low002: INIT-002 row ' + (at + 1) + ' BudgetRemaining ' + was + ' -> ' + s(back[iRem]) + ' (BudgetTotal ' + s(back[iTot]) + ', Stage ' + s(back[iSt]) + ')');
    if (Number(back[iRem]) !== 100000) process.exit(2);
  })().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
}
