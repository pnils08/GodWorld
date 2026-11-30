// engine.372 follow-up (builder 2026-11-29: "go"): the A's jersey line gets its own mood slot, so an Oaks win
// never reads as an A's win. Live Event_Content_Ledger: D7 $MOOD -> $ASMOOD, four ASMOOD fragments written at
// explicit rows after the last row (no values.append — it can shift columns). Read back.
require('/root/GodWorld/lib/env');
const s = require('/root/GodWorld/lib/sheets');
const T = 'Event_Content_Ledger';
const FRAGS = [
  ['fragment', '', 'ASMOOD', "let the week's noise settle", '1', '', '', '', 'yes'],
  ['fragment', '', 'ASMOOD', 'felt the season starting to turn', '1', '', '', '', 'yes'],
  ['fragment', '', 'ASMOOD', 'counted what was going right for once', '1', 'wealth<=3', '', '', 'yes'],
  ['fragment', '', 'ASMOOD', "still riding the high from last night's win", '1', 'asstreak>0', 'source:sports,auth:auto,dial:fandom:up', '', 'yes']
];
(async () => {
  let d = await s.getSheetData(T);
  console.log('sheet', String(process.env.GODWORLD_SHEET_ID).slice(0, 8), 'rows', d.length);
  if (d[6][3] !== "bought a new A's jersey and $MOOD") throw new Error('row 7 moved: ' + d[6][3]);
  if (d.some((r) => r[2] === 'ASMOOD')) throw new Error('ASMOOD already present');
  const first = d.length + 1;
  await s.updateRange(T + '!A' + first + ':I' + (first + FRAGS.length - 1), FRAGS);
  await s.updateRange(T + '!D7', [["bought a new A's jersey and $ASMOOD"]]);
  d = await s.getSheetData(T);
  console.log('row7', d[6][3]);
  for (let i = 0; i < FRAGS.length; i++) {
    const got = d[first - 1 + i] || [];
    console.log('row', first + i, JSON.stringify(got) === JSON.stringify(FRAGS[i]) ? 'OK' : 'MISMATCH ' + JSON.stringify(got));
  }
})().catch((e) => { console.error('STOP', e.message); process.exit(1); });
