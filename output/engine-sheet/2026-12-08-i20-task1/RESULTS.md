# infrastructure.20 Task 1 — append proof matrix (SANDBOX 1004, 2026-12-08, engine-sheet)

Scripts: `matrix.js` (copies of the bench's own Advancement_Intake1 and World_Config, formats kept by duplicateSheet), `matrix2.js` (the 12-06 intake layout from the plan rebuilt on a scratch tab: live header + rows 2–221 blank + 73 rows holding A/C/J only — today's live tab is dense, 82 rows, 0 blank). Raw: `matrix.json`, `matrix2.json`. Every scratch tab `zz_i20_*` deleted; bench tab count 92 before and after both runs. Live read only.

| Method | 12-06 intake layout | Bench intake (dense, 82 rows) | World_Config (blank rows 19–20) |
|---|---|---|---|
| bare tab name (`lib/sheets.js` today) | tableRange J222:J294 → **landed row 295, column J** (9 right: G-EC70) | A83, ok | A362, ok; lastRun / cycleCount text and rows unchanged |
| `'Tab!A:A'` | A295, ok | A83, ok | A362, ok |
| `'Tab!A1'` | tableRange A1:U1 → **landed row 2, 73 rows pushed down** | A83, ok | tableRange A1:C18 → **landed row 19, 341 rows pushed down** (lastRun row 24→25, cycleCount 25→26: trap 8's mechanism) |
| `appendCells` (candidate) | A295, 0 rows changed | A83, 0 changed | A362, 0 changed, formats unchanged |

P1 (appendCells lands at A of last data row + 1, moves no row or format): **held** on all three shapes.
P2 (appendCells wider than the grid): **refused** — "Attempting to write column: 38, beyond the last requested column of: 37". With `appendDimension COLUMNS` (the overflow) first in the same batchUpdate: landed whole, last cell past the old grid present, directly after the probe row.

Design consequence: the lib reads the tab's gridProperties.columnCount with the sheetId (one `spreadsheets.get`, cached per process with the id), and when a row is wider it sends `appendDimension` before `appendCells` in the one batchUpdate. `A:A` also landed right on these shapes but is still table detection on column A (LifeHistory_Archive carries 976 aligned rows with a blank column A) — stays rejected.
