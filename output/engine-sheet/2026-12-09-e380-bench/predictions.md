# engine.380 Task 6 — predictions, written before any fire (engine-sheet, 2026-12-09)

Plan: `docs/plans/2026-12-09-work-lines-know-the-job.md` Task 6. Bench SANDBOX 1004, every arm from one live sync (C119),
one fire each to C120 (simYear 2042). Code: base = PROD stage 110; cand = stage 110 + the 8 engine.380 files at
`b478eb422` (7 changed + `utilities/workLines.js`). Arm 3 (plant) = cand + the Task 5 set on the bench ECL (`plant.js`:
15 edits, 2 `$EMPLOYER` twins; preflight through the candidate loader: skipped 1 → 1, lineCount +2; the same set through
the stage-110 loader: skipped 1 → 17 — the reason the live write follows the PROD push).

Readback `check.js <arm> 120` → `reads/<arm>-c120.json`. Selftest on the bench's copy of live C119
(`reads/selftest-live119-c119.json`): 55 work lines, 5 violations (2 overheard-coworkers and 1 jobless-teen first
paycheck — Task 4's; 2 ECL boss / coworker rows to self-employed — Task 5's), the coworker shift rows to 6 GAME-clock
recipients, CareerState rows 3 of 3 a size class.

| # | Check | base | cand | plant |
|---|---|---|---|---|
| 1 | fire PASS (or checkpoint + resume), 0 Engine_Errors at C120 | yes | yes | yes |
| 2 | violations from code-drawn writers (PrevEvening, career texture, conduct, youth, fan week) | some likely (C119 had 3) | **0** | **0** |
| 3 | violations from ECL rows on the Task 5 list | some likely | some possible (not planted) | **0** |
| 4 | shared copies (`with:coworker` partner rows) | reported, not judged | reported | reported — the partner did not draw it; listed for the builder if any is self-employed or GAME |
| 5 | kept-side exposure: work lines to biz, untracked, none+title | > 0 | **> 0 each where the population drew any** | > 0 |
| 6 | es-1124 shift lines drawn by a GAME-clock citizen (`shiftByClock`, drawer rows) | likely > 0 | likely > 0 (not planted) | **0** |
| 7 | `$EMPLOYER` twin lines: name = the recipient's Business_Ledger employer | n/a | n/a | every one (read by hand from `reads/plant-c120.json` + the log) |
| 8 | CareerState log rows: employer= a size class | all | **0** (named / self-employed / off-ledger / none) | 0 |
| 9 | [Adulthood] lines this Cycle: placed → " at <business>"; seeking → no "first paycheck in hand" | as before | as ruled (0 lines possible: nobody turns 18) | as ruled |

The stream claim is not tested as "kept citizens draw identically" (a changed generator pick can move later draws); base vs
cand tab hashes (`snaps/`) are recorded, not judged. Acceptance = rows 1, 2, 3 (plant), 5, 6 (plant), 7, 8.
