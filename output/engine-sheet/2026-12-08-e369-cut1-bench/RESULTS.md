# engine.369 Cut 1 bench: PROD stage 104 + 4 files at ca56aff33 on SANDBOX 1004 (2026-12-08, engine-sheet agent)

Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` Task 1. One C120 fire on the bench, using last night's method (`../2026-12-08-stage104-bench/`). Nothing was written to live or pushed to PROD. Nothing is committed.

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@299 = PROD stage 104 + engine.369 Cut 1**. That is the PROD pull (166 files, equal to `output/research-build/2026-12-07-e377-prod/stage104.sha256`) with four files overlaid from `git show ca56aff33:<path>`:
- `phase02-world-state/commuteFlowEngine.js`
- `phase05-citizens/educationCareerEngine.js`
- `phase05-citizens/generateCitizensEvents.js`
- `phase05-citizens/generationalWealthEngine.js` (a comment-only change)

Checks on the staged tree:
- By sha256, exactly those 4 files differ from stage104.sha256.
- The marker `engine.369 Cut 1` is in the first three files.
- The bench pull-back is byte-identical to `bench-pushed.sha256`.

**The bench code stays at this candidate, not PROD-equal.** The bench data is synced back to live C119.

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free? | Before any step, `ps` showed no clasp, sync, fire or seed process; the only process running was the 05:00 helper-lanes backup tar. Bench C119, live C119, EE 10 / 10, fire record C120 done (last night's), `fireGuardMinutes` 60. This is the state DEPLOY.md Current state describes. | `state.js` |
| Push | PROD pull = stage104.sha256; overlay of the 4 files; pull-back identical; deployment @298 → **@299** at 05:16:57 | `bench-push.sh`, `logs/push.log`, `bench-pushed.sha256` |
| Sync from live | 05:17. 91 tabs, 98,728 rows (the same row count as last night); the 5 biggest tabs read back OK | `logs/sync-pre.out` |
| Prep | `fireGuardMinutes` 0; cycleCount formatted "119" (trap 8 clear). Fire record C120 done, `clearfire cycle=120` → `ok, cleared {cycle 120, done}`. `clearcheckpoint` ok. The door then reads record `null`. | `logs/prep.log` |
| Feeds | The same seed as last night: 4 coverage ratings, 29 media-usage rows (live C118), 2 sports rows for C120 | `logs/seed.log` |
| Snapshot pre | Ledger 1,085 rows; EE 10; Story_Hook_Deck 2,370; Transit_Metrics 756. Simulation_Ledger, World_Config, Business_Ledger, Initiative_Tracker, Cultural_Ledger and LifeHistory_Log (C119 and later) are **identical** to last night's pre snapshot. | `snaps/pre/` (git-ignored) |
| Fire C120 | 319 s after the version cut (the window is about 300 s). HTTP 200, `ok:true`, **`state: checkpointed`**, ranMs 190,801, wall 196 s. The checkpoint was taken **on the clock (`forced:false`, `late:false`)** at the commit boundary: 184 s elapsed, save 3,110 ms, 142 chunks, gen `c120-1796729132222`, resume trigger armed. persistErrors: not in a checkpointed response. `benchfire.js` reported HALT, "bench advanced 0". That is expected for a checkpoint and is not a failure. **Not re-fired.** | `fire.log`, `logs/fire-c120.out` |
| Resume | Waited read-only with `../2026-12-05-gec101-bench/read.js resumed 120 c120-1796729132222 600`: **RESUMED C120** after 201 s, "132 logical phases, resume 110 s". Then: bench cycleCount 120, Riley last 120, live still 119, fire record C120 done (finishedMs 1796729366721). | `logs/resume-c120.out` |
| Snapshot post + readback | — | `snaps/post/`, `check.js`, `check.out` |
| Close | 05:30, before the 06:10 write window. Synced back from live: bench = live C119, `fireGuardMinutes` 60, `checkpointForce` 0, EE 10, Riley last 119. The **fire record reads C120 done (finishedMs 1796729366721) over a C119 sheet**, so the next bench fire needs `clearfire cycle=120` first (trap 6). `clearfire` was not re-run at close, because the guard is back at 60 and would refuse it. | `logs/sync-final.out` |

## Readback (predicted, then read, on the SANDBOX sheet)

### 1. Fire result: PASS, by the checkpoint path, not an unbroken run
- Ran: `ok:true`, checkpointed at 184 s elapsed (ranMs 190,801 for the first leg), then resumed and committed (resume 110 s). cycleCount went 119 → 120, Riley went 119 → 120, and the ledger is 1,085 rows before and after.
- Engine_Errors went 10 → **12**. The 2 new rows are the engine.95 lifecycle notes. They are not faults:
  - `Phase10-Checkpoint` "engine.95: Cycle 120 checkpointed at the commit boundary — gen c120-1796729132222, 184 s elapsed, save 3 s, 142 chunk(s), 5675809 chars; resume trigger 5072769164809076736 armed"
  - `Phase11-CheckpointResumed` "engine.95: Cycle 120 resumed from gen c120-1796729132222 — 132 logical phases, resume 110 s"
- No other new rows, and no phase failure was reported.
- **The ledger commit landed through the resume.** Simulation_Ledger had 4,903 cells change from pre to post. Last night had 4,905. The top columns are the same: LastUpdated 1,085, DialState 1,085, LifeHistory 1,053, NetWorth 996, DisplacementRisk 230, TraitProfile 194, SchoolQuality 53, UsageCount 52, DebtLevel 36, Income 34. Story_Hook_Deck gained 56 rows and LifeHistory_Log gained 3,434 C120 lines.
- Persist errors: a checkpointed response carries no `persist` block, and the resume's result is not returned over HTTP. The sheet advanced exactly once, and the resumed row is resumeCore_'s last write.
- Predicted: 0 new EE and an unbroken run like last night (214 s, no checkpoint). **The checkpoint is the surprise (item 7).**

### 2. CareerMobility on pre-Retired rows: PASS, but this does not discriminate
- 39 rows were Retired pre. CareerMobility was `stagnant` ×39 pre and `stagnant` ×39 post: **0 differ**.
- All 39 are still Retired; 25 hold a BIZ- EmployerBizId.
- 0 citizens were newly Retired this fire. CareerMobility changed on **0** rows ledger-wide.
- **Why this does not discriminate:** the old code stamped every Retired row `stagnant` every Cycle, so all 39 already held `stagnant`. Stage 104 alone gives the same result: last night's pre and post were also `stagnant` ×39 / ×40. This shows the cell is kept. It cannot show the skip ran.

### 3. CAREER_STAGNATION hooks: PASS, but this does not discriminate in one fire
- Hooks land on Story_Hook_Deck. `detectCareerMobility_` puts the name in `description`, and `storyHookEngine_` copies it to `text` → HookText.
- C120 wrote 56 hook rows. **2** are CAREER_STAGNATION:
  - "Curtis Boone has not advanced in 60 years" → POP-00797, Active, BIZ-00012
  - "Mireya Pinckney has not advanced in 60 years" → POP-00890, Active, BIZ-00028
- **0 name a pre-Retired citizen.**
- Why this does not discriminate: under the old code the 25 Retired BIZ- holders roll at 0.5% each, about 0.125 hooks expected per fire. History shows the hazard was real: 5 of 154 CAREER_STAGNATION rows ever written name a citizen who is Retired now. They may not have been Retired at the time.

### 4. Life lines: PASS (the line exists this fire), but this does not discriminate in one fire
- The C120 LifeHistory_Log has 3,434 lines: 96 on pre-Retired citizens and 3,337 on pre-Active ones.
- "overheard coworkers talking about last night's scene": **0 on pre-Retired** and **8 on pre-Active**, so the line was in the pool this fire, on the vol ≥ 7 nightlife branch.
- Pre-Retired citizens drew 4 previous-evening lines (crowds, gridlock, tense, watchful) and none was the coworkers line.
- Last night (stage 104, the same 39 pre-Retired set): 102 C120 lines on pre-Retired, 0 coworker lines on Retired, 7 on Active.
- Why this does not discriminate: about 8 in 113 previous-evening lines are the coworkers line. With 4 such lines on Retired rows, the old code expects about 0.3 per fire. In the current LifeHistory_Log (the Archive was not read), 8 of 96 coworker lines sit on citizens who are Retired now.

### 5. Commute stats: NOT CAPTURED on the first fire. **Captured on the second fire, below.**
- Where the line goes: the `buildCommuteFlows_ v1.1 …` line is logged at `commuteFlowEngine.js:227`. The engine.358 run record (`writeRunRecord_`, `godWorldEngine2.js:494-531`) copies `Logger.getLog()` into the **`Engine_Run_Log`** tab as chunked JSON (`record.log`). Neither fire's HTTP JSON carries the stats.
- **Not captured:** I did not snapshot `Engine_Run_Log` before the closing sync. Engine_Run_Log is one of the 91 synced tabs, so the sync replaced it with live's copy, which holds only the live C119 record. Tonight's C120 record is gone, and last night's was lost the same way. A re-fire to recover it is out of scope.
- **Reference only, not this fire:** live C119 (PROD code before the Cut, fired 2026-12-06 15:46 CST) logged `829/1084 commuters resolved (380 cross-hood, 449 local), 115 origin-destination pairs, 255 unresolved (181 city-wide/non-hood, 74 off-ledger, 0 dangling biz-id, 0 biz without hood)`.
- `S.commuteInbound` also feeds `updateTransitMetrics.js` (the ridership weight k(h), `:247-271`) and `applyCityDynamics.js` (the daytime retail and traffic lift, `:1509`, `:1565`). Their outputs are derived numbers, not the stats. Tonight's Transit_Metrics C120 rows (18) are in `check.out`. Last night did not snapshot Transit_Metrics, so there is nothing to compare against.
- **resolved / sameHood / crossHood / unresolved for this fire: not captured.** The 12-06 expectation (about 14 fewer cross-hood, the unresolved Retired rows resolved at home) is unverified. **Next bench: snapshot `Engine_Run_Log` after the fire, before the sync.** Grep `record.log` for `buildCommuteFlows_`. A checkpointed run's Phase-2 line is in the first leg's log, so check which leg's record carries it.

### 6. Random stream, side by side: NOT A CONTROLLED COMPARISON
The inputs were the same as last night: identical ledger, config and C119-and-later LifeHistory pre snapshots; the same seed feeds; and the seed is the cycleId. Three things still differ:
- **Carries:** tonight the PropertiesService carries were stamped 120 by last night's fire, so all 12 were ghost-skipped and recovered from the sheet.
- **Run path:** tonight ran checkpoint + resume.
- **Code:** the Cut's stream shift.

| C120 | this fire (stage 104 + Cut 1) | last night (stage 104) |
|---|---|---|
| Status changes | 0 | 2 (POP-00174 Active→hospitalized, POP-01200 Active→Retired) |
| `Retirement` lines | 0 | 1 (POP-01200) |
| `Promotion` lines | 0 | 2 |
| `LifeEvent-Promotion*` tagged lines | 23 | 19 |
| layoff / settlement lines | 0 / 0 | 0 / 0 |
| ledger rows added (mints) | 0 | 2 |
| C120 life lines | 3,434 | 3,416 |
| previous-evening lines | 113 (no `dinedOut`) | 131 |

No difference is attributed to any one cause. All three causes above reach Phase 4:
- The carry recovery changes Phase-1 inputs.
- The checkpoint and resume change the run path.
- The Cut's `commuteFlowEngine.js` runs in Phase 2 and feeds `applyCityDynamics` before the Phase-4 retirement roll.

### 7. Unexpected
- **The fire checkpointed on the clock.** `forced:false`, the first leg was 184 s elapsed, and resume took 110 s. Last night the same inputs ran unbroken in 214 s. The resume path worked end to end.
  - Timing: the phases timed in tonight's first leg add up to 173.4 s. The same phases took 133.0 s last night.
  - Biggest differences: Phase5-CitizenEvents 20.9 s vs 14.5 s; Phase4-WorldEvents 5.4 s vs 0.7 s; Phase1-PrevCycleState 5.5 s vs 0.8 s (the carry recovery from the sheet); GenerationalWealth 9.6 s vs 6.5 s; ContractSeeds 9.5 s vs 6.5 s; Advancement 15.2 s vs 12.3 s. HouseholdFormation was the other way, 7.8 s vs 11.3 s.
  - The slowdown is spread across many phases and is not traced to any one of them. The extra ~40 s pushed the commit boundary past the checkpoint gate. A clean-run reference like last night's was not available tonight, so items 1 and 6 are read through checkpoint + resume.
- All 12 carry keys were ghost-skipped and recovered from the sheet (see item 6). This is expected after a re-fire of the same Cycle on a bench whose PropertiesService the sync does not touch.
- There were no Engine_Errors other than the 2 lifecycle notes, and no phase failure.
- **No positive sign on the sheet that @299 ran.** Every Cut-1 claim reads as an absence. The fire went 319 s after the version cut, past the roughly 300 s window, to the deployment pinned at @299.

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl`: one appended record, label `e369c1-c120`, verdict HALT ("bench advanced 0", the checkpoint).
- `output/engine-sheet/benchfire-raw/e369c1-c120-c120.json`: the checkpointed response.
- Both were written by the shared `benchfire.js`.
- The bench script's fire record says C120 done over a C119 sheet.
- The resume trigger ran (the resumed row is present). Whether it deleted itself was not checked from here.

## Second fire (commute capture), coordinator request

This fire was run only to capture the commute line. It went to the same @299 with no push.

### Sequence (05:36–05:41 CST, outside 06:10–06:50)
1. Confirmed the bench at C119 (live C119, EE 10, guard 60).
2. `fireGuardMinutes` 0 (cycleCount formatted "119").
3. `clearfire cycle=120` → `ok, cleared {120, done}`.
4. `clearcheckpoint` → `ok, cleared null, triggersDeleted 0`.
5. Door read: record `null`.
6. The same seed as before: 4 / 29 / 2 rows. `logs/prep2.log`, `logs/seed2.log`.
7. Fired once at 05:37.
8. Snapshotted `Engine_Run_Log` before any sync (`runlog.js post2 120` → `snaps/post2/Engine_Run_Log.json`, `logs/runlog-c120.out`).
9. Closing sync at 05:41.

### Fire result: PASS, unbroken, no checkpoint
- HTTP 200, `ok:true`, `state: done`, ranMs 196,983, wall 202 s. The timing block totals 185.9 s.
- **No checkpoint**: null before and after.
- persistErrors `[]`. **0 new Engine_Errors** (10 → 10).
- Bench went 119 → 120, Riley went 119 → 120, live stayed at 119.
- The 12 carry keys were ghost-skipped and recovered from the sheet again.
- Files: `fire2.log`, `logs/fire2-c120.out`, `../benchfire-raw/e369c1b-c120-c120.json`.
- Engine_Run_Log C120 record: state done, lifecycle run, wallMs 196,630, engineErrors 0, 299 log lines.

### The commute line, verbatim (bench C120, @299)
```
Tue Dec 08 05:37:27 CST 2026 INFO: buildCommuteFlows_ v1.1: 843/1085 commuters resolved (367 cross-hood, 476 local), 115 origin-destination pairs, 242 unresolved (172 city-wide/non-hood, 70 off-ledger, 0 dangling biz-id, 0 biz without hood)
```

The reference is not a controlled comparison. It is live C119, run on the old code over the ledger as it stood before C119 (1,084 citizens):

| | live C119 (old code) | bench C120 (Cut 1) | move |
|---|---|---|---|
| citizens | 1,084 | 1,085 | +1 |
| resolved | 829 | 843 | +14 |
| cross-hood | 380 | 367 | **−13** |
| local | 449 | 476 | +27 |
| unresolved | 255 (181 city-wide, 74 off-ledger) | 242 (172 city-wide, 70 off-ledger) | **−13** (−9 / −4) |
| O-D pairs | 115 | 115 | 0 |

This matches the 12-06 map's expectation of about 14 fewer cross-hood, with the Retired rows that were "unresolved" now counted local. The two runs are on different ledgers (C119 before its run vs C120 before its run), so the moves are not attributed one for one.

### The resume trigger from the first fire
- The `clearcheckpoint` before this fire reported **`triggersDeleted: 0`**, so the first fire's resume trigger was no longer installed. It had removed itself.
- The checkpoint read was `null` before and after this fire.

### Closing state (after the second fire)
- Synced back from live at 05:41: bench = live C119, `fireGuardMinutes` 60, `checkpointForce` 0, EE 10, Riley 119.
- **The fire record reads C120 done (finishedMs 1796730028041) over a C119 sheet.** The next bench fire needs `clearfire cycle=120` first.
- Bench code stays at @299, the candidate.
- Side effects: one more `2026-10-19-benchfires.jsonl` record (label `e369c1b-c120`, PASS) and `benchfire-raw/e369c1b-c120-c120.json`.
