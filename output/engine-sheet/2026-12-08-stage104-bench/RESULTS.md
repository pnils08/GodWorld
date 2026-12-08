# Stage-104 bench — PROD stages 102 / 103 / 104 on SANDBOX 1004 (2026-12-08, engine-sheet agent)

Builder 2026-12-08: "run the sandbox ... I was force pushing fixes, let an opus agent sit with the bench and report back."
Stages 102 (@237), 103 (@238) and 104 (@239) went to PROD without a sandbox fire. This is that fire. Nothing was written to live or pushed to PROD. Nothing is committed.

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@298 = PROD stage 104**: PROD's pull, byte for byte (166 files = `output/research-build/2026-12-07-e377-prod/stage104.sha256`; main's engine tree = the same manifest by `sha256sum -c`). The pull-back from the bench is byte-identical, and the manifest is `bench-pushed.sha256`. The bench data was synced from live C119, one C120 fire was run, and the bench was synced back to live C119.

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free? | bench at C118 (last gec101 arm's sync), fire record C119 done 2026-12-05 01:51; no bench dir since; research-build on pipeline.131 scripts in its own worktree; no sync/fire/clasp process | — |
| Push | PROD pull = stage104.sha256; bench pull-back identical; deployment @297 → **@298** at 02:07:10 | `bench-push.sh`, `logs/push.log` |
| Sync from live | 91 tabs, 5 biggest read back OK | `logs/sync-pre.out` |
| Prep | fireGuardMinutes 0; cycleCount formatted "119" (trap 8 clear); fire record C119 done, `clearfire` not needed ("not behind"); `clearcheckpoint` ok | `logs/prep.log` |
| Feeds | 4 coverage ratings, 29 media-usage rows (from live C118 — live has no C119 rows), 2 sports rows for C120 | `logs/seed.log` |
| Snapshot pre | ledger 1,085 rows; EE 10 | `snaps/pre/` (git-ignored) |
| Fire C120 | **PASS**, http 200, `ok:true state:done`, ranMs 214,842 (wall 218 s), **no checkpoint** (checkpoint null before and after), persist errors none, **0 new Engine_Errors** (10 → 10), live counter untouched (119) | `fire.log`, `logs/fire-raw-c120.json` |
| Snapshot post + readback | — | `snaps/post/`, `check.js`, `check.out` |
| Close | synced back from live: bench = live C119, fireGuardMinutes 60, checkpointForce 0, EE 10 | `logs/sync-final.out` |

**Timing slip:** the fire started 279 s after the version cut. DEPLOY.md's window is about 300 s. The readback shows the new code ran anyway, so this fire counts: Ellis Shaw's single combined owner-pay line is the stage-103 code, and Mina Kapoor's Status flip to Retired is the stage-104 code. Neither can come from @297 (stage 101).

## Per stage

### Stage 104 / engine.377: PASS on what fired. The arrest case was NOT EXERCISED.
- One generational retirement fired: **POP-01200 Mina Kapoor** (Tier 4, Hair stylist). Status went from Active to **Retired** on her ledger row. Her `[Retirement]` line is on both LifeHistory_Log and her LifeHistory cell (`Y3C16`). RoleType was kept. Her EmployerBizId was blank before and after.
- 39 citizens were Retired before the fire. **0 of them rolled a `[Retirement]` line.** (Ordinary lines on retired citizens carry `occupation:Retired…` in their tags. Those are not rolls.)
- Status changes this fire: 2 (POP-01200 Active → Retired; POP-00174 Active → hospitalized).
- Same-Cycle arrest of a newly retired citizen: **NOT EXERCISED**. Judicial_Ledger has 0 rows for C120, and 0 rows carry PriorStatus Retired. The offline `judicialHarness.js` passes 4/4.
- Known gap count: **1** newly Retired Tier 3–4 citizen had Income go to 0 (POP-01200, $60,000 → $0).

### Stage 103 / engine.370: PASS
- POP-01259 Ellis Shaw: Income **$95,896 → $1,036,968**.
- He has one owner-pay line: `Y3C16 — [Business-Drive-Up-L] SpeedyBurger and SpeedyBurger West Oakland paid their owner $1036968 this year — the books raised the draw`. There is no cut line.
- Across the ledger there are 3 owner-pay lines at C120. One is a multi-business line, and no owner has more than one.

### Stage 102
- **engine.362 Cultural_Ledger: PASS**
  - The header has neither `LastSeenHoliday` nor `CalendarContext`.
  - 3 existing rows were sighted at C120. Each has SportsSeason written by name as `early-season`. CUL-187CFCE7 Danny Horn moved from `mid-season` to `early-season`, which shows the sighting refresh writing by name.
  - Holiday / HolidayPriority were kept on all three rows. C120 sets no holiday, and the design leaves the last holiday standing on an ordinary week.
  - No row anywhere has HolidayPriority `none`.
  - Secondary evidence from live C119 (pre snapshot): CUL-3913E3E5 (first seen C16) was refreshed at C119 to Easter / major / early-season.
- **engine.322 stage move clears NextScheduledAction: NOT EXERCISED.** 0 Initiative_Tracker stage moves at C120, and 0 at live C119 (no LastStageChangeCycle 119). INIT-006's NextActionCycle 119 → 121 came from the engine clock with no stage move, so it is not this rule.
- **engine.214 8b no visit to a spot chaos shut: NOT EXERCISED.** C120 has 0 "temporarily shut pending an inspection" lines, so no spot was seen shut. 389 C120 life rows carry a BIZ- PlaceId. A shut spot with no citizen hearing of it cannot be seen on the sheet, because chaos business events are not persisted.
- **engine.354 role tags:**
  - Kept-job pay at 18: **NOT EXERCISED by construction**. It runs only in week 1 of the sim year (C105, C157), and C120 is week 16.
  - 0 EconomicProfileKey changes this fire, and 0 rows lost a tag while holding a BIZ- job.
  - Two new mints (POP-01261 "Owner, Two Tables Kitchen", POP-01262 "Owner, Calderon-Nishi") have a blank key. The mint path writes no EconomicProfileKey, and stage 102 did not change it. This is not a regression and is noted only.

## Suites (test guard on hold; spend guard on)

99 run, 90 pass. 2 not run because the spend guard blocks them: `scripts/civicFloor.test.js` and `scripts/seatWake.test.js` (both reach `scripts/cron-civic-run.js` → openrouter). The full list is in `suites.txt`, the outcome per suite in `logs/suites-summary.txt`, and raw output in `logs/suites/`.

Each failing suite was re-run on a stage-101 baseline: a temporary worktree at HEAD with the 13 stage-102–104 engine files set back to `48e8b4ff3`, checked equal to `gec101-prod.sha256` file by file. The worktree has been removed.

**New with stage 102–104. Each one is a test pinning the old rule, not an engine fault:**
| Suite | Stage 104 | Stage 101 | Rule pinned |
|---|---|---|---|
| `scripts/sportsWeekCity.test.js` | 137/138 | 138/138 | `:764` "engine.314: on a v2.2 header the repeat writes LastSeenHoliday / CalendarContext by name" (engine.362 retired it; commit 7ed857810 names `:751-767` to drop) |
| `scripts/intakeExistingRowDoor.test.js` | 64/69 | 68/69 | `:108` "EconomicProfileKey = the catalog key of the new title", `:136` "key follows the new catalog title", `:176` "Junior Accountant → key Accountant / CPA", the "one Advancement line names every cell that moved" check. The harness sandbox (`:17-35`) injects `catalogRoleKey_` but not `roleTagFor_`. `processAdvancementIntake.js:1032` now calls `roleTagFor_` behind a `typeof` guard, so the door writes `''` in the harness. Commit a3f315c7c: "the intake-door suite pins the old key contract". |
| `output/research-build/2026-12-07-e377-review/harness.js` | 82/84 (base pinned to `3d002a4cf~1`) | — | "detained citizen: life line written, Status stays detained" and "already Retired with no line: line written". The agy fold (c68489888) changed both to "only an Active citizen retires". This copy is the pre-fold review harness. |
| `output/research-build/2026-12-06-e377-engine/harness.js` | 83/84 by default; **84/84** with `E377_BASE=3d002a4cf~1` | — | The default `BASE = HEAD~1` (`:23`) now resolves to a commit that already holds the fix, so "BEFORE: the same roll left Status Active" fails. It is the harness's base, not the code. |

**Already failing at stage 101, not from these stages:** `scripts/sportsWeekRecord.test.js` 59/61 (fixture lacks World_Config `undockedGamePointsFrom`, pipeline.125); `scripts/hoodBlindDoors.test.js` 23/24 ("a title no field places … QA tester, Youth mentor"; engine.323 T5 catalog rows); `scripts/mintEmployerPick.test.js` 79/80 (6.5); `scripts/intakeExistingRowDoor.test.js` "six pool titles sit at the catalog tail" (engine.323 T5 appended 15 rows after); `phase07-evening-media/buildContractSeeds.test.js` 3 FAIL (2c, 3b, 13c); `scripts/occupationDialTags.test.js` (asserts 101 rows, has 109).

**Pass:** `judicialHarness.js` 4/4, `hoodIncome`, `judicialLifecycle`, `careerStage`, `educationLoop`, `civicInitiativeVote`, `civicMotion`, `cycleCheckpoint*`, `generationalWealth` callers (`hospitalIncomePersistence`, `businessOwnerDials`, `moneyLineSign`, `homeSale`), and the rest of the 90.

## Not checked, and why
- engine.377 same-Cycle arrest of a newly retired citizen, engine.322, engine.214 8b and engine.354's week-1 pay did not occur in one fire. Planting rows or firing a second Cycle was out of scope.
- engine.214 8b: the sheet does not record which spots chaos shut. Only a citizen's "heard … shut" line shows one.
- `civicFloor.test.js` and `seatWake.test.js` were not run (spend guard).
- The 15 faith titles were written to live this morning and are on the synced bench. This fire was not read for faith-title role rules, because no smoke test names one.

## Side effects outside this dir
`output/engine-sheet/2026-10-19-benchfires.jsonl` (one appended record) and `output/engine-sheet/benchfire-raw/s104-c120-c120.json`, both written by the shared `benchfire.js`. The bench script's fire record now says C120 done while the bench sheet is at C119. The next bench fire needs `clearfire cycle=120` first (DEPLOY.md trap 6).
