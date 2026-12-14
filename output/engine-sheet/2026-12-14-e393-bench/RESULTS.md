# engine.393 bench on PROD stage 151 (2026-12-14, engine-sheet bench runner)

**Verdict: PASS with one deviation** from the written predictions (`PREDICTIONS.md`, written before any fire). Three C121 fires, each from a fresh live sync (live C120). a: benchfire HALT at the engine.95 checkpoint, then RESUMED and complete. b PASS. c PASS. The deviation is P-b 1: Engine_Errors 12 vs 10. a's two extra rows are its checkpoint and resume notices, not faults. LifeHistory_Log and Simulation_Ledger are identical a/b, so the bench went on to arm c. Ghost-skips 13 / 13 / 13. Bench only: nothing went to PROD or to the live sheet; DEPLOY.md, ROLLOUT and the plan are not edited.

## Code

| | Manifest | Bench version |
|---|---|---|
| a (base) | `bench-pushed-base.sha256` = `stage151.sha256` (172 files) | @483 (12:05) |
| b, c (cand) | **`bench-pushed-cand.sha256`** (173 files) = stage 151 + 19 files at **`bddfffeac`** (branch `e393`), incl. the new `utilities/careRule.js` | @484 (12:20) |
| close | base again, pull-back byte-identical | @485 (12:37) |

- Main = stage 151 in all 171 code files (hash check). PROD pull = stage 151 in every push; PROD = main in the 18 changed files; marker `engine.393` in all 19; base has no `careRule.js` / `ensureEngine393Config_`; every pull-back byte-identical.
- Branch head after the bench: `0f6cfb188` (stub maps regenerated, docs only — the Apps Script files are `bddfffeac`'s).

## Branch work before the bench

- `57c9fbb4c` merge main (stage 151). One conflict: `godWorldEngine2.js` ensure list, kept both (`ensureEngine396Config_` then `ensureEngine393Config_`). Stub maps took main's. Every e393 hunk carried over at the same size.
- `bddfffeac` post-merge fixes:
  - `CONTENT_LEDGER_POOL_OWNED_` gains `chaos.`, `chaosScene.`, `careVisit.`, `crime.victim.`, the owner skips main added to the generator after the cut. A pool row for one of those is now skipped and counted (plan §(a) owner rule). Code added after the agy review cap.
  - `engine393LineLibrary.test.js`: its grabber finds main's hoisted functions, and +5 owned rows. 41/41; a mutant on the old list fails 2.
- `0f6cfb188` stub maps regenerated.
- Suites (`runSuites.js`, both trees): main 354 PASS / 59 spend-guard skips. e393 354 PASS + `engine393LineLibrary` PASS, and one FAIL, `employerSuccess`: the engine.286 wake case, the known worktree-only red. No other difference.
- A/B (`../2026-12-10-e393/ab.js`, base = main, cand = `bddfffeac`): seeds 393 / 7 / 2041 IDENTICAL (RNG 12851 / 13612 / 12873, 0 cells differ).
- New writers on main since the cut, checked for W3: `careVisitEngine` and `crimeVictimEngine` already exclude every care state and detained. Main's other new life-line writes are fact lines: Business-Gain / Loss and the infrastructure.22 media-seen line.

## P-b: a vs b (switch off) — `RESULTS-tabdiff-ab.txt`

83 IDENTICAL, 3 SAME-BUT-TIME, 7 DIFFERENT. **LifeHistory_Log and Simulation_Ledger IDENTICAL.** 0 planted texts, 0 pool rows in either arm.

Each difference, traced:

| Tab | Cause |
|---|---|
| World_Config | b +1 `careLinePoolsOn` = 0 (predicted), plus the `lastRun` stamp |
| Cultural_Ledger (2 rows) | `CUL-ID` only |
| Story_Hook_Deck (38 rows) | `HookId` only |
| Riley_Digest | a timestamp inside `WorldEvents` JSON |
| Engine_Errors 12 / 10, Engine_Run_Log 9 / 8, `_CycleCheckpoint` 1 / 0 | a hit the engine.95 wall budget (183 s), checkpointed and resumed; b ran straight through. a's two "new" errors are the checkpoint and resume notices, not faults. This deviates from P-b 1 ("Engine_Errors equal") only by the run lifecycle |

## P-c: arm c (switch on, 72 rows + 3 pool rows planted) — `logs/read-c.json`

Plant read back: 75 / 75 rows exact, loader lines 1508 → 1580, skipped 1 → 1, 3 pool weights; `careLinePoolsOn` = 1. The ECL grid was full (1635): grown by 75 first.

| Check | Predicted | Read |
|---|---|---|
| `sports.week.game` | 12–55 (offline 21 / 30 / 34) | **25** |
| `.playoffs` / `.championship` | 0 / 0 | 0 / 0 |
| on GAME clock | 0 | 0 |
| work rows #3 (R1) / #9 (R9) | biz / untracked; + self | 3 rows, 0 bad |
| per-row max | ≤ 40 | 4 (13 rows drawn) |
| `care.*` outside the group / wrong group | 0 / 0 | 0 / 0 |
| W4: others naming an in-care citizen | 0 | **0** (arm b, switch off, same two citizens: 4 — `contactPopId` game / catch / two dinners) |

- In care, n = 2: no Status was planted (plan §Open questions, the builder's call), and C121 brought no new admission or arrest.
  - POP-00174 Tariq Jello, hospitalized (ENGINE): 1 row, `care.hospital`.
  - POP-01027 Austin Reaves, injured (GAME): 2 `care.mending` rows and 1 `Advancement` media-seen line, a fact line on the allowed list.
- Custody: nobody was detained in any arm. Whole-generator cover on the merged head: `ab.js --care` (bench copy, base main) plants hospitalized / injured / detained. Each drew only its own group's line, careNarrowed 5, careEmpty 0, and 0 lines from others name them.
- For contrast, arm b (switch off): the same two drew 4 and 9 ordinary moments ("took Hazel Lanning to the game", "had dinner … at SpeedyBurger").
- b vs c, 32 tabs differ (`RESULTS-tabdiff-bc.txt`):
  - Phase 1–4 tabs (Chaos_Cars, Crime_Metrics, Judicial_Ledger, Cycle_Weather, Transit_Metrics) are IDENTICAL.
  - Planted: ECL +75, World_Config.
  - The rest follows from the switch. The Phase-5 writers skip the two in care, which changes the shared RNG stream from Phase-5 GenericMicroEvents onward, and the new keys change every pool's share. Downstream: both citizens' C121 health rolls came out differently (b discharged Reaves and moved Jello to recovering; c kept both). Read at the code: `processHealthLifecycle_` takes status, duration, age, tier, cause and season, none of which a care-skipping writer sets, and draws on the shared `ctx.rng`. So the stream moved; recovery odds did not, Undocked_Draw, casino, bonds, households, decks, Dial_Moves, migration drift. Content_Telemetry shows the new line count and hash.

## Close (12:36–12:38)

Bench code restored to stage 151 (@485, = PROD). Synced to live C120 (read-back verified). Fire record C121 cleared, checkpoint cleared, guard 0. Re-read: cycleCount 120, no `careLinePoolsOn`, no `sports.week.*` / `care.*` / pool rows. **SANDBOX 1004 is free for the lead to mark.**

## Files

- Kit: `push.sh`, `fire.sh`, `run.sh` (ab / c / close), `lines.js` (bench copy; words read from `../2026-12-10-e393/lines.js`), `plant.js`, `predict.js`, `read.js`, `snap.js`, `tabdiff.js`, `benchfire.js`.
- Logs: `logs/`. Snapshot hashes: `snaps/`. Full snapshots: `/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e393/snaps/`.
