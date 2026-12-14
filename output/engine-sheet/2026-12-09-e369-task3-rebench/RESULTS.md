# engine.369 Task 3 re-bench: PROD stage 112 + 3 files at 968f16029 on SANDBOX 1004 (2026-12-09, engine-sheet bench runner)

Bench run only. Nothing went to live or to PROD, nothing was committed, and no branch was switched (`/root/GodWorld` stayed on main). Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` §Task 3 in detail. The kit is the stage-107 run's (`output/engine-sheet/2026-12-08-e369-task3-bench/`), copied and re-pointed; the old folder is untouched.

**Verdict: PASS. The mechanism holds on stage 112 and every number matches the prediction, POP-00308 at 74,360 included.**

- C120: the pass did not run. C121: it ran once. C122: it did not run again.
- C120 and C122 returned PASS. C121 checkpointed at the commit boundary (engine.95) and resumed (the script's HALT on "bench advanced 0" is the checkpoint, not a failure; fire.sh waited read-only and did not re-fire). After the resume the bench read cycleCount 121.
- Engine_Errors: 10 before, 12 after C121, 12 after C122. The two new rows are the engine's own checkpoint markers (`Phase10-Checkpoint`, `Phase11-CheckpointResumed`, engine.95), none names engine.369. C120 and C122 added 0.
- C121 against the prediction made on the post-C120 bench: counts line equal, 200 of 200 checked cells on the 40 rows still on the ledger matched, 0 mismatches. The 41st row (POP-00831) died later in the same Cycle and was archived; the archive row shows the pass's cells.
- The three ruled pensions held: POP-00308 **74,360**, POP-00594 **80,800**, POP-00310 **46,120**. Written at C121, unchanged through C122.
- The predictor on the fresh stage-112 bench at C119 equals the committed C119 live prediction on all 41 rows: 0 diffs.

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@325** = PROD stage 112 + 3 GAS files at `968f16029` (branch `e369-task3`, worktree `/root/GodWorld-e369t3`).
- PROD pull = `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256` (167 files). The pull-back equals `bench-pushed.sha256` byte for byte.
- By sha256 exactly these three differ from stage 112: `phase01-config/engine94SheetContract.js`, `phase04-events/generationalEventsEngine.js`, `utilities/citizenDialMap.js`. The marker `engine.369 Task 3` is in all three.
- Version cut 2026-12-09 22:19:21 CST. @324 (stage 111) was the bench before. Bench code stays at @325 (the candidate); I did not restore it.
- Bench data at close: synced back to live C119 (guard 60, Engine_Errors 10). **The fire record reads C122 done (finishedMs 1796877865352), so `clearfire cycle=122` is due before the next bench fire.**

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free | no clasp / sync / seed / fire process; bench 119 = live 119; guard 0; `clasp deployments` showed @324 "PROD stage 111" | `state.js` |
| Dry run, push | PROD pull = stage112.sha256; exactly the 3 files differ; marker in all 3; @324 to **@325**; pull-back byte-identical | `logs/push-dry.log`, `logs/push.log` |
| Sync from live | 91 tabs, read-back verified. FormerEmployerBizId is column 55 on the bench ledger (0 non-blank, as on live) | `logs/sync-pre.out` |
| Prep | guard 0 (cycleCount 119, a number); the door read **record null**, so no clearfire was needed or sent; `clearcheckpoint` ok, `triggersDeleted` 0 | `logs/prep.log` |
| Predict C119 (bench) | 41 / 25 / 37 / 29 / 34 / 3, archiveRead true; 0 diffs vs `2026-12-08-e369-task3-bench/predict-full-livec119.json` | `predict-full-bench-c119.json`, `logs/predict-c119.out` |
| Snapshot pre120 | all tabs incl. Engine_Run_Log | `snaps/pre120` |
| Fire C120 | PASS, 243 s | `logs/run-c120.log`, `check-c120.out` |
| Predict C121 (bench, post-C120) | 41 / **24** / 36 / 28 / 33 / 3, archiveRead true | `predict-bench-c121.json`, `logs/predict-c121.out` |
| Fire C121 | checkpointed at 207 s, resumed after 203 s of read-only waiting ("132 logical phases, resume 102 s"); cycleCount 121; no re-fire | `logs/run-c121.log`, `check-c121.out` |
| Engine.380 rule C121 | see "Check 7b" | `logs/e380-rule-c121.out`, `logs/blanked-c121.out` |
| Fire C122 | PASS, 216 s, no checkpoint | `logs/run-c122.log`, `check-c122.out` |
| Engine.380 rule C122 | see "Check 7b" | `logs/e380-rule-c122.out`, `logs/blanked-c122.out` |
| Snapshots (trap 9) | `pre120`, `post120`, `post121`, `post122`, all taken before the closing sync; Engine_Run_Log included | `snaps/` |
| Close | synced back from live (91 tabs, verified); guard 60 | `logs/sync-final.out` |

## Predictor row diff

- Fresh bench at C119 vs the C119 live prediction from the stage-107 run: **0 rows moved**, counts equal. POP-00308 74,360, POP-00594 80,800, POP-00310 46,120.
- Post-C120 bench prediction vs the C119 one (the same three rows moved the stage-107 run's sequence moved, plus one price):
  - POP-00846 died at C120: row gone (one line, one employer, one title, one pension fewer).
  - POP-00341 Emilia Wurford retired by the die at C120 (Task 2 path): in the pass, nothing to move.
  - POP-00302 Toto Foto: 36,120 to **36,160** (a price move of 40; the stage-107 run moved 308, 440 and 819 by tens instead). The three ruled rows did not move.

## C120: the pass must not run

| Check | Result |
|---|---|
| World_Config keys on the bench | `retireeCatchUpCycle` **121 (number)**, `retireeKeepsJob` "POP-00128,POP-00129,POP-00755", pension shares 0.4 / 0.6; Engine_Run_Log "engine.369 config ready: seeded 4 row(s)". Proves @325 was served |
| Catch-up log line (Engine_Run_Log) | absent |
| LifeHistory_Log C120 EventTag `Retired` | 0 |
| Pass-row cells (Income, employer, former, title, stage, status) | 0 changed; only DialState moved, on all 40 survivors |
| Engine_Errors | 10 to 10 |
| Other | POP-00341 retired by the die; POP-00846 (Retired) died and was archived. Story_Seed_Deck / Story_Hook_Deck "some time back" 0 / 0 |

## C121: the pass runs

Engine_Run_Log line: `engine.369 Task 3 catch-up C121: {"retired":41,"lines":24,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}`. One line in total (not repeated by the resume). It equals the bench prediction, and **archiveRead is true**.

| Check | Predicted | Read back |
|---|---|---|
| Retired rows in the pass | 41 | 41 (one, POP-00831, died later in the Cycle: archived) |
| `[Retired]` lines: LifeHistory_Log, EventTag `Retired`, Cycle 121 | 24 | **24**, one per row, wording exact; none on a row that already had one; none outside the pass |
| Line also in the LifeHistory cell | 24 | in the cell on all 23 rows still on the ledger (0 "line not in cell"); POP-00831's cell is gone with her row (her line is in the log) |
| Employers moved to FormerEmployerBizId | 36 | 36 (35 on the ledger, POP-00831's in the archive row) |
| Titles "Retired ..." | 28 | 28 |
| Pensions written | 33 | 33 (32 on the ledger equal the prediction; POP-00831 archived at Income 0, the death path) |
| Cells compared (Income, employer, former, title, stage on the 40 rows on the ledger) | 200 | **200 matched, 0 mismatches** |
| CareerStage | retired on all | retired on all |
| Status of every pass row | unchanged | unchanged |
| Kept rows 128 / 129 / 755 | unchanged | unchanged (BIZ-00104 / BIZ-00103 / BIZ-00088; former blank) |
| Non-Retired rows with former employer or a Retired title moved | 0 | 0 |
| Story_Seed_Deck C121 "some time back" / "Retired from" | 0 | **0 / 0** (Story_Hook_Deck also 0 / 0) |
| Engine_Errors | 0 new | 2 new, both engine.95 checkpoint markers (10 to 12); none names engine.369 |
| Dial_Moves | `(Retired)` on 0 | `(Retired)` on 0 rows; the line moved no dial (DialState changed on 23 of the 23 lines' rows still on the ledger; the check did not split the cause row by row this time, the stage-107 run showed other C121 lines and mood fade) |

- Not in the pass, retired by the die at C121: none (the stage-107 run had POP-00339). POP-00831 Yvette Hwang died at C121 after the pass wrote her line (tags `Retired`, `Death`).
- POP-00308 Cathy Skeet: "Retired Elder Tech Liaison", BIZ-00034 moved to former, Income **74,360** = the engine's price (ruling 16).

### Check 7a: pension overwritten later in the Cycle

None. Every pass row's end-of-C121 Income equals the pass's value: 32 of 32 rows on the ledger, 0 differ (stage 109's tax-adjusted owner draws did not touch them). The same 32 hold at end of C122. Rows with a self-employed or business former employer (the owner-draw candidates) are in that count. POP-00831 is the one row gone (archived). I did not need Key_Personnel: nothing differed.

### Check 7b: engine.380 work-line rule (`check-e380.js` = the `2026-12-09-e380-bench/check.js` rule, loading `utilities/workLines.js` from main, byte-equal to the stage-112 copy; plus `blanked.js`, which reads the same regexes on rows the pass blanked)

| | C121 | C122 |
|---|---|---|
| Work-life / workplace lines read | 46 | 59 |
| Violations | 1 | 1 |
| Rows the pass blanked (35) with a boss / coworker / shift / paycheck line | **0** non-bond lines | **0** non-bond lines |
| Bond lines on blanked rows that name "colleague" | 1 (POP-00336: "became a real friend, not just a colleague") | 2 (POP-00336, POP-00321, same wording) |

- Bond lines are the rule's R3 (kept as they are); none is a boss, shift or paycheck line.
- C121 violation: POP-01013, a minor with a title and no employer, "volunteered a shift at Oakland Sound Archive and stayed past it". Not a pass row (a minor, not Retired). Outside this job.
- C122 violation: POP-00547 (self-employed), "stayed in and watched Late Shift Live last night": the show name hits the rule's "late shift" pattern. Not a pass row. Outside this job.

## C122: the pass must not run again

| Check | Result |
|---|---|
| Catch-up log line | absent |
| LifeHistory_Log C122 EventTag `Retired` | 0 |
| Pass rows (40 Retired before the fire) with any Income / employer / former / title / stage / status change | **0** (DialState only, on all 40); POP-00308's 74,360 held |
| Kept rows | unchanged |
| Engine_Errors | 12 to 12 (0 new) |
| Other | POP-00496 Rosa Simon retired by the die (Task 2 path). Story decks "some time back" 0 |

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl` gained `e369t3-c120`, `e369t3-c121` and `e369t3-c122` (the c121 row is the checkpointed first leg; the script's HALT is the checkpoint).
- `output/engine-sheet/benchfire-raw/e369t3-c12{0,1,2}-*.json`.
- Scratchpad: `e369t3r-*` staging dirs, `dep/` (a `.clasp.json` for the bench script used to read the deployment list), `col.js`.
- Worktree `/root/GodWorld-e369t3` untouched (predictFull.js loads from it read-only; `git status` shows only the pre-existing `node_modules`).
- `.clasp.json` in every staging dir was the bench id with the PROD id absent, checked by the push script before each push.
