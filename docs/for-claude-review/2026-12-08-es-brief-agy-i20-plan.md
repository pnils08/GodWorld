# agy brief — attack the plan: the shared sheet append lands at column A (infrastructure.20; engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-i20-plan.md`.** No scripts, no sheet reads, no tests, no network.

Plan: `docs/plans/2026-12-06-sheet-append-lands-at-column-a.md` (read whole). Evidence already gathered: `output/engine-sheet/2026-12-08-i20-task1/RESULTS.md` (+ `matrix.js`, `matrix2.js`, `matrix*.json`) — on SANDBOX 1004 the lib's bare-name `values.append` landed a row at column J on the 12-06 intake layout (G-EC70), `'Tab!A1'` landed inside blank rows and pushed rows down, `appendCells` landed at A of last+1 everywhere; a row wider than the grid needs `appendDimension` first. Code: `lib/sheets.js:196-241` (`appendRowsDetailed`, `appendRows`), `:377` `getSheetIds`, `:411` `batchUpdateSpreadsheet`. The plan's caller table names the 44 call sites.

The design (plan §The fix + Task 3): `appendRowsDetailed` sends one batchUpdate — `appendDimension` COLUMNS when a row is wider than the cached `columnCount`, then `appendCells` (`fields: 'userEnteredValue'`, cells typed for RAW parity) — then reads the tab back UNFORMATTED and finds the block from the bottom; not found → throws. Same signature and return shape.

Attack:
1. **RAW parity of the typing** (plan §The fix bullets): every value type the 44 callers send (numbers, booleans, Dates, null, '', strings that look like numbers / formulas / dates, '=…' strings, very long strings, objects). Does `stringValue` vs `values.append RAW` store and read back identically? What does UNFORMATTED read return for each — will the read-back compare match, or throw a false miss on a row that did land?
2. **The read-back.** Full-tab read per call on large tabs (LifeHistory_Archive 23,667 rows; chunked callers). Concurrent writers on Reflection_Intake (nine crons): can two appends interleave so the bottom-up match finds the wrong block, or none? An identical earlier row. A caller appending many rows at once.
3. **The cache.** sheetId + columnCount cached per process: a long-lived process (daemons, `wdCardsDaemon.js`, the Discord bot) after another writer widens / deletes / recreates the tab. A tab renamed or missing.
4. **Callers.** Any of the 44 that depend on `tableRange`, on INSERT_ROWS inserting grid rows mid-tab, on the call not throwing, or that retry on a throw (duplicate rows). The engine's Reflection_Intake row-number contract (`compressLifeHistory.js:437`, `:833`): does appendCells ever move an existing row?
5. **Tests and proof plan** (Tasks 2, 4, 5, 6, 7): what would still be unproven on go-live? Is the live step (Node-only lib change, crons pick it up on their next run) reversible and observable enough?
6. **Anything the plan dresses as technical that is a sim call.**

Each finding: file:line, the input, what breaks. Verdict on the plan: SHIP / SHIP-WITH-FIXES / HOLD.
