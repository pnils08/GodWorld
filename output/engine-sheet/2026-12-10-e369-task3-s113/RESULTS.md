# engine.369 Task 3 re-bench on stage 113: PROD stage 113 + 3 files at d7b465f73 on SANDBOX 1004 (2026-12-10, engine-sheet bench runner)

Bench run only. Nothing went to live or to PROD, nothing was committed, no branch was switched (`/root/GodWorld` stayed on main). Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` §Task 3 in detail. Kit = `output/engine-sheet/2026-12-09-e369-task3-rebench/` copied and re-pointed (base manifest, commit, messages, paths); the old folder is untouched.

**Verdict: PASS. The mechanism holds on a stage-113 base and every number equals the prediction, POP-00308 at 74,360 included.**

- C120: the pass did not run. C121: it ran once. C122: it did not run again. All three fires returned PASS (no checkpoint this time: C121 completed in one leg, 180 s).
- Engine_Errors: 10 before, 10 after C120, C121 and C122. 0 new rows (yesterday's C121 had two engine.95 checkpoint markers; none today).
- C121 counts line `{"retired":41,"lines":24,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}` = the post-C120 bench prediction exactly. 200 of 200 checked cells on the 40 rows still on the ledger matched, 0 mismatches (the 41st, POP-00831, died later in the Cycle and is in Citizen_Archive).
- The three ruled pensions held: POP-00308 **74,360**, POP-00594 **80,800**, POP-00310 **46,120**. Written at C121, unchanged through C122.
- Predictor on the fresh stage-113 bench at C119 = the committed C119 live prediction (`2026-12-08-e369-task3-bench/predict-full-livec119.json`): **0 diffs** on all 41 rows. The post-C120 prediction also equals yesterday's post-C120 prediction row for row (0 diffs).

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@329** = PROD stage 113 + 3 GAS files at `d7b465f73` (branch `e369-task3`, worktree `/root/GodWorld-e369t3`, main merged in).
- PROD pull = `output/research-build/2026-12-10-e391-prod/stage113.sha256` (168 files). The pull-back equals `bench-pushed.sha256` byte for byte.
- By sha256 exactly these three differ from stage 113: `phase01-config/engine94SheetContract.js`, `phase04-events/generationalEventsEngine.js`, `utilities/citizenDialMap.js`. Marker `engine.369 Task 3` in all three.
- Version cut 2026-12-10 01:28:29 CST. @328 (engine.390 candidate on stage 112) was the bench before. Bench code stays at @329 (the candidate); not restored.
- Bench data at close: synced back to live C119 (91 tabs, read-back verified; cycleCount 119, guard 60, Engine_Errors 10). **The fire record reads C122 done (finishedMs 1796888874082), so `clearfire cycle=122` is due before the next bench fire.**
- One stray command: after the closing sync I ran `benchclear.js 0` (a clearfire with a wrong cycle, meant as a no-op read). The record is intact (door read afterwards: C122 done) and Engine_Errors stays 10.

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free | no clasp / sync / seed / fire process; bench 119 = live 119; guard 0; `clasp deployments` showed @328 | `state.js` |
| Dry run, push | PROD pull = stage113.sha256 (168 files); exactly the 3 files differ; marker in all 3; @328 to **@329**; pull-back byte-identical | `logs/push-dry.log`, `logs/push.log` |
| Sync from live | 91 tabs, read-back verified. Ledger 58 columns: FormerEmployerBizId col 56, UnemployedSinceCycle col 57, LastPay col 58 (0 non-blank each, as on live) | `logs/sync-pre.out`, `logs/cols.out` |
| Prep | guard 0, cycleCount a number; the door read C123 done (yesterday's engine.390 fire), so `clearfire cycle=123` ok; `clearcheckpoint` ok, `triggersDeleted` 0; door null | `logs/prep.log` |
| Predict C119 (bench) | 41 / 25 / 37 / 29 / 34 / 3, archiveRead true; 0 diffs vs the C119 live prediction | `predict-full-bench-c119.json`, `logs/predict-c119.out` |
| Snapshot pre120 | all tabs incl. Engine_Run_Log | `snaps/pre120` |
| Fire C120 | PASS, 187 s | `logs/run-c120.log`, `check-c120.out` |
| Predict C121 (bench, post-C120) | 41 / **24** / 36 / 28 / 33 / 3, archiveRead true | `predict-bench-c121.json`, `logs/predict-c121.out` |
| Fire C121 | PASS, 184 s, one leg, no checkpoint | `logs/run-c121.log`, `check-c121.out` |
| Engine.380 rule C121 | see 7b | `logs/e380-rule-c121.out`, `logs/blanked-c121.out` |
| Fire C122 | PASS | `logs/run-c122.log`, `check-c122.out` |
| Engine.380 rule C122 | see 7b | `logs/e380-rule-c122.out`, `logs/blanked-c122.out` |
| Snapshots | `pre120`, `post120`, `post121`, `post122`, each taken right after its fire and before the closing sync; Engine_Run_Log included | `snaps/` |
| Close | synced back from live (91 tabs, verified); guard 60 | `logs/sync-final.out`, `logs/door-final.out` |

## Predictor row diff

- Fresh stage-113 bench at C119 vs the C119 live prediction: **0 rows moved**, counts equal. POP-00308 74,360, POP-00594 80,800, POP-00310 46,120.
- Post-C120 bench prediction vs the C119 one: POP-00846 died at C120 (row gone); POP-00341 retired by the die at C120 (Task 2 path, nothing for the pass); POP-00302 Toto Foto 36,120 to **36,160** (a price move of 40, same as yesterday). The three ruled rows did not move.

## C120: the pass must not run

| Check | Result |
|---|---|
| World_Config keys on the bench | `retireeCatchUpCycle` **121 (number)**, `retireeKeepsJob` "POP-00128,POP-00129,POP-00755", shares 0.4 / 0.6; Engine_Run_Log "engine.369 config ready: seeded 4 row(s)" (proves @329 was served) |
| Catch-up log line | absent |
| LifeHistory_Log C120 EventTag `Retired` | 0 |
| Pass-row cells | 0 changed; DialState only, on all 40 survivors |
| Engine_Errors | 10 to 10 |
| Other | POP-00341 retired by the die; POP-00846 died and was archived. Story decks "some time back" 0 / 0 |

## C121: the pass runs

Engine_Run_Log line: `engine.369 Task 3 catch-up C121: {"retired":41,"lines":24,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}`. One line in total. Equals the bench prediction; **archiveRead true**.

| Check | Predicted | Read back |
|---|---|---|
| Retired rows in the pass | 41 | 41 (POP-00831 died later in the Cycle: archived) |
| `[Retired]` lines, LifeHistory_Log, Cycle 121 | 24 | **24**, one per row, wording exact; none duplicated; none outside the pass |
| Line in the LifeHistory cell | 24 | on all rows still on the ledger (23 DialState changes accompany them) |
| Cells compared (Income, employer, former, title, stage on the 40 rows on the ledger) | 200 | **200 matched, 0 mismatches** |
| Kept rows 128 / 129 / 755 | unchanged | unchanged (BIZ-00104 / BIZ-00103 / BIZ-00088; former blank) |
| Non-Retired rows with former employer or a Retired title moved | 0 | 0 |
| Story_Seed_Deck / Story_Hook_Deck C121 "some time back" / "Retired from" | 0 | **0 / 0** and 0 / 0 |
| Engine_Errors | 0 new | 0 new (10 to 10) |
| Dial_Moves | `(Retired)` on 0 | 0 |

- POP-00308 Cathy Skeet: "Retired Elder Tech Liaison", BIZ-00034 moved to former, Income **74,360** (ruling 16). POP-00594 80,800 and POP-00310 46,120 as ruled.
- Not in the pass, retired by the die at C121: none. POP-00831 Yvette Hwang died at C121 after the pass wrote her line (tags `Retired`, `Death`); her archive row exists.

### Check 7a: pension overwritten later in the Cycle

None. The 200-cell comparison reads the ledger at the end of C121, after the whole Cycle (wealth engine and stage-109 owner draws included): every pass row's Income equals the pass's value. At the end of C122: 40 of 40 Retired rows on both snapshots, 0 Income differences. Rows with a self-employed or business former employer are in that count.

### Check 7b: engine.380 work-line rule (`check-e380.js`, loading `utilities/workLines.js` from main; `blanked.js` reads the same regexes on rows the pass blanked)

| | C121 | C122 |
|---|---|---|
| Work-life / workplace lines read | 37 | 56 |
| Violations | 1 | 1 |
| Rows the pass blanked (35) with a boss / coworker / shift / paycheck / workplace line | **0** | **0** non-bond lines |
| Bond lines on blanked rows naming "colleague" | 0 | 2 (POP-00336, POP-00321: "became a real friend, not just a colleague") |

- Bond lines are the rule's R3 (kept as they are); none is a boss, shift or paycheck line.
- C121 violation: POP-01013, a minor with a title and no employer, "volunteered a shift at Oakland Sound Archive and stayed past it". C122 violation: POP-00981, a minor, "volunteered a shift at Elders in Place Program and stayed past it". Neither is a pass row (minors, not Retired). Outside this job.

## C122: the pass must not run again

| Check | Result |
|---|---|
| Catch-up log line | absent (`config ready: seeded 0 row(s)`) |
| LifeHistory_Log C122 EventTag `Retired` | 0 |
| Pass rows (40 Retired before the fire) with any Income / employer / former / title / stage / status change | **0** (DialState only, on all 40); POP-00308 74,360 held |
| Kept rows | unchanged |
| Engine_Errors | 10 to 10 (0 new) |
| Other | Story decks "some time back" 0 / 0 |

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl` gained `e369t3-c120`, `e369t3-c121`, `e369t3-c122`; `output/engine-sheet/benchfire-raw/e369t3-c12{0,1,2}-*.json`.
- Scratchpad: `e369s113-*` staging dirs, `cols113.js`, `dep/.clasp.json` (bench id, for reading the deployment list).
- Worktree `/root/GodWorld-e369t3` untouched (predictFull.js loads from it read-only).
- `.clasp.json` in the staging dir carried the bench id and not the PROD id, checked by the push script before each push.
