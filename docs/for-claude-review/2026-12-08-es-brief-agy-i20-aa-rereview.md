# agy brief — re-review: the shared append fix changed (infrastructure.20; engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-rereview-i20-aa.md`.** No runs of any kind.

Your plan review (`output/antigravity/2026-12-08-review-i20-plan.md`, SHIP-WITH-FIXES) called the appendCells design sound. It is not: on SANDBOX 1004, three concurrent appendCells batches on one tab kept 5 of 15 rows in three trials (each lands at last+1; the last wins) — `output/engine-sheet/2026-12-08-i20-task1/concurrent.json` — while values.append by tab name and by `A:A` kept 15 of 15 (`concurrent-values-*.json`). That design is held.

The fix now: `lib/sheets.js` `appendRange_` — `values.append` with range `'Tab'!A:A` instead of the bare tab name; same RAW + INSERT_ROWS; no read-back; a caller-supplied range (contains `!`) untouched. Branch `i20-aa` commit `24b87312b`, worktree `/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/gw-i20aa` (`git -C <worktree> diff main -- lib/`). Evidence: `decide.js/.json` (12 lib-appended tabs × {bare, A:A} × {50 real rows, three writers at once, a blank-A row then a normal row}: all pass), `matrix2.json` (12-06 intake layout: bare → column J; A:A → A of last+1), `proveAA.json` (the exact file: 6/6). Plan: `docs/plans/2026-12-06-sheet-append-lands-at-column-a.md` (head of §The fix, Tasks 3b and 7).

Attack only this:
1. Where can `'Tab'!A:A` table detection still pick the wrong block? Think of tabs the 44 callers write whose column A has interior gaps or a blank tail (LifeHistory_Archive's 977 blank-Timestamp rows; `seedTier1EssenceLive.js:145` sends `['', pop, …]`; Citizen_Media_Usage's 14). Name the layout and what happens, and whether any live tab has it now (the Task 6 scan `shiftScan.json` lists blank-A rows per tab).
2. `appendRange_` quoting and the `!` passthrough: any caller name it mangles (grep the 44 call sites' first argument and the constants they pass).
3. Anything else in `appendRowsDetailed`'s return values or callers that the range change alters.
4. Task 7's go-live as written: reversible and observable enough?

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. This is the one re-review.
