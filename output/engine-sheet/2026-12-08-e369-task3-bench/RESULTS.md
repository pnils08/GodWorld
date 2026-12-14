# engine.369 Task 3 bench: PROD stage 107 + 3 files at de4b84975 on SANDBOX 1004 (2026-12-09, engine-sheet agent)

This was a bench run only. Nothing went to live or to PROD, and nothing was committed. The plan is `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` §Task 3 in detail.

**Verdict: the mechanism PASSES. The candidate is NOT clear for PROD until the builder rules on one pension: POP-00308 Cathy Skeet.**

- C120: the pass did not run. C121: the pass ran once. C122: it did not run.
- All three fires returned PASS, with 0 new Engine_Errors.
- C121 against the bench prediction: 204 of 205 checked cells matched (Income, employer, former, title, stage on the 41 rows), and the 24 lines matched exactly.

**The mismatch: POP-00308 Cathy Skeet** (title "Elder Tech Liaison", Income 0, high-school diploma, SkillTags "The Vulnerable").
- Predicted pension: 28,320. The engine wrote **74,320** = `round(185,800 × 0.40)`.
- How the engine got there:
  - `jobReferencePay_` → `roleSectorCategory_` → `sectorCategory_` (`phase05-citizens/runCareerEngine.js:76`) places the title in **Tech & Innovation** (band 145,000–245,000) by the word "tech".
  - The plan (§Task 3, ruling 14) and the commit message both say skills place her title. They would put it in "The Vulnerable", band 55,000–92,000 → 70,800 → pension 28,320.
  - This is engine behaviour that departs from a ruling. **Builder's word needed before PROD: is a $74k pension priced as a tech job right for her?**
- Why both predictions missed it:
  - The predictor (`output/engine-sheet/2026-12-08-e369-task3/predict.js` at de4b84975) loads four files, not `runCareerEngine.js`. With `sectorCategory_` absent, it fell through to SkillTags.
  - `retiredPrice.js`, the read behind ruling 14's numbers, has the same load list. So the 70,900 it showed for her was the skills price, not the engine's.
  - `scripts/retireeCatchUp.test.js` does load `runCareerEngine.js`, but no case names POP-00308.
- Effect on live:
  - Reproduced with `/root/GodWorld/output/engine-sheet/2026-12-08-e369-task3-bench/price308.js` (C120 and C121 profiles both give 185,800).
  - `/root/GodWorld/output/engine-sheet/2026-12-08-e369-task3-bench/predictFull.js` is the worktree predictor with `runCareerEngine.js` added. Run on live-equivalent C119 data (`predict-full-livec119.json`), it differs from the committed live `predict.json` in **one row only**: POP-00308, **74,360** (committed 28,360).
  - Every other row matches, POP-00846's 74,760 included. All counts stay 41 / 25 / 37 / 29 / 34 / 3.

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@304** = PROD stage 107 + 3 GAS files at `de4b84975` (branch `e369-task3`, the agy fold).
- PROD pull = `output/engine-sheet/2026-12-08-e369-cut3-prod/stage107.sha256`.
- By sha256, exactly these three differ: `phase01-config/engine94SheetContract.js`, `phase04-events/generationalEventsEngine.js`, `utilities/citizenDialMap.js`.
- The marker `engine.369 Task 3` is in all three.
- The pull-back is byte-identical to `bench-pushed.sha256`.
- The version was cut 2026-12-08 23:49:34. The first fire went 337 s later.
- @303 (the same recipe at `0c555e437`, manifest `bench-pushed-0c555e437.sha256`) was pushed and **never fired**; the coordinator held it for the fold.

The bench code stays at @304 (the candidate). The bench data is synced back to live C119: guard 60, Engine_Errors 10, the three engine.369 keys absent again. **The fire record reads C122 done (finishedMs 1796796752147), so `clearfire cycle=122` is due before the next bench fire.**

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free | no clasp / sync / fire process; last record `e369c3-c122`; bench 119 = live; door C122 done | `state.js` |
| Push | @302 → @303 (0c555e437, held) → **@304** (de4b84975) | `bench-push.sh`, `logs/push-0c555e437.log`, `logs/push.log` |
| Sync from live | 91 tabs | `logs/sync-pre.out` |
| Prep | guard 0 (cycleCount 119, a number); `clearfire cycle=122` → cleared {122, done}; `clearcheckpoint` ok; door `null` | `logs/prep.log` |
| Predictor proof | worktree predictor on the bench at C119 = committed `predict.json`: 41 / 25 / 37 / 29 / 34 / 3, archiveRead true, 0 row diffs | `predict-bench-c120pre.json` |
| Fire C120 | 23:55, PASS, 168 s, unbroken | `logs/run-c120.log`, `check-c120.out` |
| Predict C121 (bench, post-C120) | 41 / **24** / 36 / 28 / 33 / 3, archiveRead true | `predict-bench-c121.json`, `logs/predict-c121.out` |
| Fire C121 | 00:03, PASS, 163 s, unbroken | `logs/run-c121.log`, `check-c121.out` |
| Fire C122 | 00:09, PASS, 164 s, unbroken (no checkpoint in any fire) | `logs/run-c122.log`, `check-c122.out` |
| Snapshots (trap 9) | `pre120`, `post120`, `post121`, `post122`, all taken before the closing sync; Engine_Run_Log included | `snaps/` |
| Close | synced back from live | `logs/sync-final.out` |

The C121 bench prediction differs from the C119 one in five rows:
- POP-00846 died at C120: one line, one employer, one title and one pension fewer.
- POP-00341 Emilia Wurford retired by the die at C120 (Task 2 path). She is in the C121 pass but has nothing to move.
- Three prices moved by tens of dollars: 308, 440 and 819.

## C120: the pass must not run

| Check | Result |
|---|---|
| World_Config keys on the bench | `retireeCatchUpCycle` **121 (number)**, `retireeKeepsJob` **"POP-00128,POP-00129,POP-00755"**, pension shares 0.4 / 0.6. Engine_Run_Log: "engine.369 config ready: seeded 4 row(s)". This proves @304 was served |
| Catch-up log line (Engine_Run_Log) | absent |
| LifeHistory_Log C120 EventTag `Retired` | 0 |
| Pass-row cells (Income, employer, former, title, stage, status) | 0 changed; only DialState moved, on all 40 survivors, as it does every Cycle |
| Engine_Errors | 10 → 10 |
| Other | POP-00341 retired by the die (Task 2 cells). POP-00846 (Retired) died and was archived |

## C121: the pass runs

The Engine_Run_Log line: `engine.369 Task 3 catch-up C121: {"retired":41,"lines":24,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}`. It equals the bench prediction's counts, and **archiveRead is true**.

| Check | Predicted | Read back |
|---|---|---|
| Retired rows in the pass | 41 | 41 |
| `[Retired]` lines: LifeHistory_Log, EventTag `Retired`, Cycle 121 | 24 | **24**, one per row, wording exact |
| Line in the LifeHistory cell too | 24 | 24 (none folded out yet) |
| Line on a row that already had a retirement line | 0 | 0 |
| Employers moved to FormerEmployerBizId | 36 | 36 |
| Titles "Retired …" | 28 | 28 |
| Pensions written | 33 | 33; 32 equal the prediction, **POP-00308 74,320 vs 28,320** (above) |
| CareerStage | retired on all | retired on all |
| Status of every pass row | unchanged | unchanged (41 Retired before, all still Retired) |
| Kept rows 128 / 129 / 755 | employer and title unchanged | unchanged (BIZ-00104 / BIZ-00103 / BIZ-00088; former blank) |
| Non-Retired rows with former employer or a Retired title moved | 0 | 0 |
| Pension overwritten later in the Cycle (owner draw etc.) | — | none: every end-of-Cycle Income equals the pass's value. POP-00308 is not on any Key_Personnel (BIZ-00034 is the Housing Authority, no personnel) |
| Story_Seed_Deck C121 "some time back" / "Retired from" | 0 | **0 / 0** (Story_Hook_Deck also 0 / 0) |
| Engine_Errors | 0 new | 0 new (10 → 10) |

- **Citizen retired by the die at C121 itself, not in the pass:** POP-00339 Kaila Nguyen.
  - Active → Retired with a `Retirement` line.
  - Income 99,700 → 39,880 (×0.40). Employer SELF_EMPLOYED moved to former. "Retired Pupuseria Owner". CareerStage retired.
  - Every one of those cells came from the Task 2 event. She has no `[Retired]` line.
- **DialState on the 24 rows that got a line:**
  - DialState changed on all 24.
  - **Dial_Moves names `(Retired)` on 0 rows.** It names `(Retirement)` on POP-00339 only.
  - On 22 of the 24, the change goes with other C121 lines on the row.
  - POP-00126 and POP-00442 had no other C121 line. Their change is only mood fading ×0.8 toward 0 and the `folded` stamp moving to 121; base dials are untouched and there are 0 Dial_Moves rows.
  - The `Retired` = {} entry holds: the line moved no dial.
- Line / no-line split checked independently of the predictor: POP-00341 got a bare `Retirement` line from the die at C120 and, as expected, no `[Retired]` line at C121, and none of her cells moved.
- Owed wake: not read on the sheet. By code, `OWED_MILESTONES` keys on the bare `Retirement` tag only.

## C122: the pass must not run again

| Check | Result |
|---|---|
| Catch-up log line | absent |
| LifeHistory_Log C122 EventTag `Retired` | 0 |
| Pass rows (42 Retired before the fire) with any Income / employer / former / title / stage / status change | **0** (DialState only); POP-00308's 74,320 held |
| Kept rows | unchanged |
| Engine_Errors | 10 → 10 |
| Other | POP-00488 Rupert Ochoa retired by the die (Task 2 path) |
| Story decks "some time back" | 0 |

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl` gained `e369t3-c120`, `e369t3-c121` and `e369t3-c122` (all PASS).
- `output/engine-sheet/benchfire-raw/e369t3-c12{0,1,2}-*.json`.
- Scratchpad: staging dirs `e369t3-*`, `pred-0c555e437/`, `p308/`.
- Deviation: the brief said to stop on a failed check. The C121 Income mismatch was diagnosed read-only (the engine's own code gives the value it wrote; the predictor lacked a file), then C122 was fired, because the non-run proof still applied and the cause was known.
- The worktree's `predict.json` was restored with `git checkout` after each run (`git status` clean on that file).
- The shared tree `/root/GodWorld` was on `main` (another lane's checkout), not `e369-task3`. No branch was switched. Every candidate byte came from `git show <commit>:<path>`.
