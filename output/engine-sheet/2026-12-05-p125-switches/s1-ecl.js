// pipeline.125 S1 — the approved pilot line set on LIVE Event_Content_Ledger (builder 2026-12-04 "Approve the set" +
// "Approve the fix"; S1 go 2026-12-05 "1. Yes"). Same edits the E1 bench planted (bench/plant.js §7, Leg B PASS).
//   node s1-ecl.js            dry run: prints every edit and new row, writes nothing
//   node s1-ecl.js --apply    writes, then reads back every cell
// Edits find rows by exact Text (one match each or stop). New rows copy the "sat the chair" pilot row's cells and
// replace Text, Weight and Conditions; they are written in place below the last row (grid grown at the bottom).
require('/root/GodWorld/lib/env');
const S = require('/root/GodWorld/lib/sheets');
const TAB = 'Event_Content_Ledger';
const APPLY = process.argv.includes('--apply');
const norm = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase();
const colA1 = i => { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

(async () => {
  let d = await S.getSheetData(TAB);
  const h = d[0], ci = n => { const i = h.indexOf(n); if (i < 0) throw new Error('no column ' + n); return i; };
  const find = t => d.slice(1).map((r, i) => norm(r[ci('Text')]) === norm(t) ? i + 2 : 0).filter(Boolean);
  const one = t => { const x = find(t); if (x.length !== 1) throw new Error('"' + t + '" matches ' + x.length + ' rows'); return x[0]; };

  const edits = [];
  edits.push({ row: one('sold the haul and then watched the tank price sit down on them'), col: 'Conditions', val: 'pilotcredits>0;pilotcontracts=0' });
  const beltOld = 'the belt paid and the chair still felt like a job', beltNew = 'the night paid and the chair still felt like a job';
  const beltRow = find(beltNew).length ? one(beltNew) : one(beltOld);
  edits.push({ row: beltRow, col: 'Text', val: beltNew }, { row: beltRow, col: 'Conditions', val: 'pilotcredits>0' });
  edits.push({ row: one('held when selling would have been easier and did not explain it to anyone'), col: 'Active', val: 'no' });
  edits.push({ row: one('did not take the cheap shot and knew the hallway would still have an opinion'), col: 'Active', val: 'no' });

  const NEW = [
    ['came home with a new mark on the board and kept it to themselves for a day', 'pilotpoints>0'],
    ['closed out a contract out there and felt the work land like a real shift', 'pilotcontracts>=1'],
    ['spent more than the night paid and did the math twice on the way home', 'pilotcredits<0'],
    ['flew the whole night and came back with nothing to show but the hours', 'pilotpoints=0;pilotcredits<=0;pilotcontracts=0']
  ];
  const tmpl = d[one('sat the chair and felt the night get small around the instruments') - 1];
  const add = NEW.filter(([t]) => !find(t).length).map(([t, cond]) => {
    const r = h.map((_, i) => tmpl[i] == null ? '' : tmpl[i]);
    r[ci('Text')] = t; r[ci('Weight')] = '1.5'; r[ci('Conditions')] = cond; r[ci('Active')] = 'yes';
    return r;
  });

  edits.forEach(e => console.log('edit R' + e.row + ' ' + e.col + ': ' + JSON.stringify(d[e.row - 1][ci(e.col)]) + ' -> ' + JSON.stringify(e.val)));
  const first = d.length + 1;
  add.forEach((r, k) => console.log('new  R' + (first + k) + ' ' + JSON.stringify(r)));
  if (!APPLY) { console.log('dry run — nothing written (add --apply)'); return; }

  for (const e of edits) await S.updateRange(TAB + '!' + colA1(ci(e.col)) + e.row, [[e.val]]);
  if (add.length) {
    try { await S.updateRangeByPosition(TAB, first, 0, add); } catch (e) {
      if (!/exceeds grid limits/.test(e && e.message || '')) throw e;
      const ids = await S.getSheetIds([TAB]);
      await S.batchUpdateSpreadsheet([{ appendDimension: { sheetId: ids[TAB], dimension: 'ROWS', length: add.length } }]);
      await S.updateRangeByPosition(TAB, first, 0, add);
    }
  }
  d = await S.getSheetData(TAB);
  for (const e of edits) { const v = String(d[e.row - 1][ci(e.col)] == null ? '' : d[e.row - 1][ci(e.col)]); if (v !== e.val) throw new Error('read-back R' + e.row + ' ' + e.col + ' ' + JSON.stringify(v)); }
  for (const [t, cond] of NEW) { const x = find(t); if (x.length !== 1 || d[x[0] - 1][ci('Conditions')] !== cond) throw new Error('new row read-back: ' + t); }
  const active = d.slice(1).filter(r => /ecl:kind:pilot/.test(String(r[ci('Tags')])) && norm(r[ci('Active')]) !== 'no');
  console.log('WROTE ' + edits.length + ' edits + ' + add.length + ' rows; read back; ' + TAB + ' rows ' + d.length + '; active pilot rows ' + active.length + ':');
  active.forEach(r => console.log('  [' + r[ci('Conditions')] + '] ' + r[ci('Text')]));
})().catch(e => { console.error('FATAL ' + (e && e.message || e)); process.exit(1); });
