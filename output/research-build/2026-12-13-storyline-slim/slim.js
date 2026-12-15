// pipeline.134 Task 2 — save Storyline_Ledger whole, then remove the legacy hood-citizen-kind rows (one block).
// Approved 2026-12-13. Dry run by default; --apply writes. Refuses unless the live layout is exactly the one read:
// header 12 cols, every legacy row above every engine-id row, counts as expected.
//   node output/research-build/2026-12-13-storyline-slim/slim.js [--apply]
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path');
const sheets = require('/root/GodWorld/lib/sheets');
const TAB = 'Storyline_Ledger', DIR = __dirname, APPLY = process.argv.includes('--apply');
const EXPECT = { legacy: 97, engine: 32 };
const ENGINE_ID = /^([A-Z]+-\d+):(.+)$|^CRISIS-\d+-[A-Z0-9]+$/;   // the ids buildStorylineRegistry keys on (buildWorldSummary.js:975, :1001)
const isEngine = r => ENGINE_ID.test(String(r[0] || '').trim());

(async () => {
  const raw = await sheets.getRawSheetData(TAB);
  const header = raw[0], rows = raw.slice(1);
  if (header.length !== 12 || String(header[0]).trim() !== 'StorylineId') throw new Error('header is not the 12-col ledger header — stop');
  if (rows.some(r => !String(r[0] || '').trim())) throw new Error('a blank StorylineId row — stop');
  const legacy = rows.filter(r => !isEngine(r)), engine = rows.filter(isEngine);
  const firstEngine = rows.findIndex(isEngine);
  if (legacy.length !== EXPECT.legacy || engine.length !== EXPECT.engine) throw new Error(`counts ${legacy.length}/${engine.length}, expected ${EXPECT.legacy}/${EXPECT.engine} — stop`);
  if (firstEngine !== EXPECT.legacy || rows.slice(firstEngine).some(r => !isEngine(r))) throw new Error('legacy rows are not one block above the engine rows — stop');
  // sheet rows 2..98 (0-based 1..98, end exclusive) are the legacy block
  const start = 1, end = 1 + EXPECT.legacy;
  console.log(`${TAB}: ${rows.length} rows — legacy ${legacy.length} at sheet rows 2–${end}, engine ${engine.length} at ${end + 1}–${rows.length + 1}`);

  const before = path.join(DIR, 'ledger-before.json');
  if (!fs.existsSync(before)) fs.writeFileSync(before, JSON.stringify({ tab: TAB, savedAt: new Date().toISOString(), rows: raw }, null, 1) + '\n');
  const saved = JSON.parse(fs.readFileSync(before, 'utf8')).rows;
  if (JSON.stringify(saved) !== JSON.stringify(raw)) throw new Error('ledger-before.json differs from the live tab — stop (re-check before overwriting the save)');
  console.log('saved: ' + path.relative('/root/GodWorld', before) + ' (' + (saved.length - 1) + ' rows + header), equal to live');

  if (!APPLY) { console.log('dry run: would delete sheet rows 2–' + end + ' (' + EXPECT.legacy + ' rows)'); return; }
  const ids = await sheets.getSheetIds([TAB]);
  const sheetId = ids[TAB];
  if (sheetId == null) throw new Error('no sheetId for ' + TAB);
  await sheets.batchUpdateSpreadsheet([{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: start, endIndex: end } } }]);

  const after = await sheets.getRawSheetData(TAB);
  const want = [header].concat(engine);
  const ok = JSON.stringify(after) === JSON.stringify(want);
  console.log('readback: ' + (after.length - 1) + ' rows; header + 32 engine rows byte for byte: ' + (ok ? 'MATCH' : 'MISMATCH'));
  if (!ok) process.exit(1);
})().catch(e => { console.error(e.message); process.exit(1); });
