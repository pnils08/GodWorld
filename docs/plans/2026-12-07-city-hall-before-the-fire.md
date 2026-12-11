---
title: City Hall Before the Fire Plan
created: 2026-12-07
updated: 2026-12-07
type: plan
tags: [civic, draft]
sources:
  - commit 661a1f930 (row opened, builder's words)
  - scripts/cron-civic-run.js (runChain :4739, runTick :5231, moveWeekForClose :3673, refreshWeekState :5001, decideApply :5091)
  - Explore inventory 2026-12-07 (readers and writers of the chain's per-Cycle files) — summarised in §Map
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — civic.52"
---

# City Hall Before the Fire Plan

> **Status 2026-12-10: city hall is ACTIVE — monitored, built and debugged (builder). The 12-07 "nothing more is built on city hall" is superseded (§Builder rulings).**

**Builder's words (2026-12-07):** "City hall runs before the cycle , always has"; "I fired 119 today and city hall ran off c118 data , city hall is always a cycle behind the rest sof the sim"; "How can the city fall run after the fire ? The engine didn't take that in so what is the media covering"; "Worse it's using last cycle data with council wakes that ran a city hall and all the data they see all week is not reflective of what the current city hall did , so they ran a city hall the sim doesn't have any data to support"; "So every cycle that did this is contamination and cs t stay as it's damaging Godwrold"; "No copy no replication of this , no way I'm paying for that"; "Ok I think this goes back to c103". Proposed to him in that session and not yet answered: run-cycle holds the fire until that week's city hall has written; the start-after-the-fire trigger removed.

**Goal:** the city hall that reads Cycle K's results runs at the end of week K, after the week's office work and before fire K+1, so the fire runs its decisions and nobody in week K+1 sees a decision the engine has not run; then the C103–C119 after-the-fire weeks are counted for the builder's delete ruling.

**Rows:** civic.52 · **Owner:** engine-sheet

## Map (what the code does today)

- Chain cK (prep → mayor-open → hearing → mayor-gavel → projects → close → directive) reads `world_summary_cK`, `engine_audit_cK`, `baseline_briefs_cK`, beats at K. It launches the first hourly tick after fire K's three files land (civic.42, `shouldLaunchChain`), or the Sun 14:30 / 21:00 slots. C115–C119: prep 9–145 min after the fire, applied within the hour.
- Its writes reach fire K+1: Initiative_Tracker (`applyTrackerUpdates.js` WRITEBACK_FIELDS + candidate rows; VoteCycle / RenewalVoteCycle / NextActionCycle stamped K+1, LastWorkCycle K), World_Config `civicVoiceSentiment*` (engine accepts age ≤ 1) and `patrolStrategy`.
- **The engine's arithmetic already assumes chain K feeds fire K+1** (`civicInitiativeEngine.js:4126-4130`, `:3606-3612`; `updateCivicApprovalRatings.js:689`). Moving the run to the end of week K keeps every stamp and every engine read as it is. **No engine (phase*/utilities/lib) change.**
- What breaks the order is the week between: Mon–Thu datawakes (`detectCycle` = K) and the Mon–Fri desks read chain cK's files (`decisions_lane_cK`, `civic-voice/*_cK`) — decisions fire K+1 has not run. And the week's office moves (`moves_cK`) fold one week late: `moveWeekForClose(K) = K−1`, so chain K+1 (after fire K+1) folds them and fire K+2 is the first to run them.
- Reader fact: after the change, during week K+1 the hall the fire just ran is cK — readers that ask for `_c{current}` must ask for `_c{current−1}`.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **One switch-over rule.** `scripts/civicHallCycle.js`: CUTOVER = 120 (hall c120, Sun 2026-12-20, is the first before its fire); `closeWeek(K)` (the office week a close folds: K from the cutover, K−1 before); `hallFedInto(C)` (the hall a reader in week C reads: C−1 from the cutover, C before). Every piece below flips on the Cycle number, so it ships now and changes nothing until the C120 fire. | es | done |
| 2 | **Launch before the fire, never after.** `runTick`: from the cutover it starts no hall, advances nothing for a week whose hall has not started (`chainStartedAt`), and nothing once the live sheet has moved past the hall (agy F1). `runChain`: `preFireRefusal` refuses after fire K+1 (summary on disk or live cycleCount > K), on an unreadable cycleCount, and on the day of its own fire unless launched `--pre-fire`; writes `chainStartedAt`. `applyTrackerUpdates.js --apply` writes only while the live sheet reads its own Cycle (every path, every hall). Sun 14:30 / 21:00 slots unchanged (crons stay as they are). | es | done |
| 3 | **Fold the week just filed.** `moveWeekForClose(K)` = `closeWeek(K)`; the directive's office week (weekday statements, answer moves, header) and `maraPromises.resolveSource` the same (agy F2). No carry: the C119 office week (filed after the old-order c119 close) and any week whose hall does not run are not folded — named in the count (Task 8). The floor keeps its own week (`civicFloor.js floorWeek` = last fire − 1, unchanged). | es | done |
| 4 | **Clock.** `cutoffClock`: old halls 6 h from the fire; from the cutover 1 h from `chainStartedAt` (none → no clock → nothing advances). `runClose`, `refreshWeekState`, `decideApply` read it. | es | done |
| 5 | **Readers ask for the hall the fire ran.** `hallFedInto` in `cron-desk-run.js loadLane`, `buildCivicSlice.cycleStatements` (Investigations, Opinion), `newsroomSourcing.officeSources` + `verifyOfficeRecord` (desk W2/W3, Rhea — agy F3), `buildCivicDomainSlice` decisions lane. Left on purpose: `buildCivicOfficeSlice` (newest decisions), `workerWake` (C, C−1, C−2), `buildInitiativePackets` (already C−1), `ingestCivicWiki` (manual, legacy), `cityFeedWriter` (no cron, no caller). | es | done |
| 6 | **Run-cycle holds the fire** — inside Step 1, not a new step (the hall's tracker writes are the fire's inputs; the pre-flight after it reads them). `hallBeforeFireStatus(XX−1)`: done (wrote the tracker; directive complete or absent) → on; running / partial directive / apply ready / waiting on checks → NOT READY; not run → launched `--pre-fire`, NOT READY, re-run in ~10 min; stopped by its own checks or 3 launches → `no-hall`, the fire goes. A pre-cutover hall passes as `old-order` (the C120 run). One deadline: cutoff + 1 h from the hall's first start, then the fire goes (written = done with what is open; unwritten = `no-hall`) — no state holds the fire forever (advisor 2026-12-07). Step 1 starting a paid model chain from the session is intended: it is the hall the Sunday slot would have run, and the line Mike sees names it. Sun 15:00 status line knows "fired today — runs at the week's end". | es | done |
| 7 | **Proof.** Test runner locked (test-guard, builder unlock). Suites that pin the old order and will fail when run: the civic tick suite (synthetic CYCLE 500 ≥ cutover: cutoff-from-fire cases) and the newsroom sourcing suite line 186 (cycle 999 → hall 998). Live: the hourly tick loads the changed file every hour from 2026-12-07 09:17; Acceptance 1–3. | es | in progress |
| 9 | **DROPPED 2026-12-07** (builder "nothing more is built on city hall", then "whatever you want" on this task): a week whose hall misses its run is not carried; its moves stay unfolded and are named in the count (Task 8). Was: **A missed week's office work carries (weeks from the cutover only).** Close K also folds any week W ≥ CUTOVER, W < K, with no fold record (a week whose hall was `no-hall`). Needs per-week outcome lines: `applyTrackerUpdates.js:814-866` posts every outcome under one `manifest.moveCycle` (agy F4) — post each under its move's own `cycle`; the fold, the four sweeps, clerk candidates and the directive's weekProposals read the same week list. The C119 week (before the cutover, filed against a hall the engine had not run) never carries — the builder's count ruling decides it. Due before hall c121 (Sun 2026-12-27), the first that could need it. | es | not started |
| 8 | **Count the contamination for the builder's ruling.** Per after-the-fire week (C103–C119; the hand-run halls before C103 also ran after the fire): what hall cK wrote and what week K+1 printed or filed citing it before fire K+1; the C119 office week's unfolded moves. One table. Nothing deleted without his ruling (2026-12-07: deleted outright, no copy; CLAUDE.md Rule 2 raised with the table). | es | not started |

Must be live before the C120 fire (Sun 2026-12-13), or the tick launches the after-the-fire chain c120. In the tree 2026-12-07 (crons read it from disk).

## Acceptance

1. After the C120 fire, no chain c120 starts that Sunday (civic-cron.log, no `prep_c120.json`) — proven Sun 2026-12-13.
2. Chain c120 runs Sun 2026-12-20 before the C121 fire, folds the C120 office week (`fold_c120.json` moveCycle 120), applies; run-cycle Step 1 passes on it; fire C121 runs its decisions.
3. Week of C121: desks and datawakes read the c120 hall (`decisions_lane_c120`, `civic-voice/*_c120`) — proven by the first Mon desk wake's slice.
4. The contamination table is in front of the builder.

## Builder rulings

- 2026-12-07 — City hall runs before the fire. The run-cycle hold and the removal of the after-fire start were proposed to him in that session, answered 2026-12-07 "Idk I’m lost" — settled as engineering calls (§Engineering calls).
- 2026-12-07 — Contamination: "No keeping contamination is an awful idea"; "No copy no replication"; scope "back to c103" — the count comes first, the delete ruling after.

- 2026-12-07 — "To me it's / Propose / Vote / Pass/fail / I don't pay any attention to city hall"; "you built an over complicated system that has not ran with my sim yet". Nothing more is built on city hall.
- **2026-12-10 — SUPERSEDES the 12-07 line above. City hall is ACTIVE: being monitored, built and debugged.** Builder: "Bring city hall back"; "All five, now" (the five city hall crons back on 12-10); "make sure the current notes are that city hall is active and being monitored and built and debugged". Work on city hall is open again; Task 9 and the Task 8 count stand as written until he rules on them.

## Engineering calls (builder 2026-12-07 on Q1–Q4: "Idk I’m lost" ×3; on the floor: "Idk city hall been garbage the whole time, it’s a separate sim that has nothing to do with my world")

Per CLAUDE.md ("Technical decisions Mike can't evaluate are figured out and shown as results"):
- Q1 — run-cycle holds the fire while the week's hall is running or can still finish (launched, waiting on verdicts inside the cutoff); a hall that is blocked (deterministic gate, clerk or sanity FAIL) passes the step as `no-hall` under Q2; a fire that came first passes as `fired-before-check`.
- Q2 — a week whose hall cannot run before the fire: the fire goes (builder 2026-11-29: nothing may break a cycle run), the week has no hall, Nothing runs after a fire. Its office moves are not carried (agy F4: a two-week fold breaks the per-week outcome lines) — they stay unfolded and are named in the count.
- Q3 — readers switch with the rest before the C120 fire; this week stays as it is and is counted in Task 7.
- Q4 — the floor is left as it is in this job (no change is the smallest step); his line on city hall is recorded for the count (Task 7), not acted on here.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Plan | agy | `output/antigravity/2026-12-07-review-civic52-plan.md` (brief `docs/archive/for-claude-review/2026-12-07-es-brief-agy-civic52-plan.md`) | HOLD. Each checked against the code: **F1 confirmed** (detectCycle stays K until Step 5 of fire K+1) — tick and apply-path guards. **F2 confirmed** (`maraPromises.js:160`) — office week. **F3 confirmed** (`verifyOfficeRecord` exact cycle) — both functions take the reader's week and resolve the hall. **F4 confirmed** (scalar moveCycle; the floor called `moveWeekForClose`) — no carry; floor on its own week. **F5 confirmed** (72 h vs the gate; the Sun 15:00 line) — 72 h replaced by "not on its own fire day" + `--pre-fire`; status line fixed; a missing Step 3 time falls back to the summary time. **F6 confirmed** — a post-apply directive failure is not no-hall; launch is detached + re-run; C120 reads the old-order c119 record. **F7 partly right** — `cityFeedWriter` and `ingestCivicWiki` have no cron or live caller, left; compaction moot without a carry. **F8 partly right** — a Monday-stamped hall statement counts as a working day (`updateCivicApprovalRatings.js:164-180`); pre-existing for any Monday hall (C109), the slot is Sunday; recorded, engine unchanged. **F9** agreed. |
| Built diff (1634fc31e, 007f4fd93) | agy | `output/antigravity/2026-12-07-review-civic52-built.md` (brief `docs/archive/for-claude-review/2026-12-07-es-brief-agy-civic52-built-diff.md`) | HOLD. **F1 confirmed** (a close with no gate record read as waiting forever) — waiting only with a gate record, else relaunch; deadline falls back to close/prep time. **F2 confirmed** (overdue before the lock; stale start time) — lock first; every chain run restarts the clock. **F3 confirmed** — the tick, newsroom-sourcing and Mara M1 suites pin the old order (synthetic cycles 500/999/1000); owed on the builder's test unlock. **F4 confirmed** (calendar-day guard) — 72h since the fire, run-cycle's --pre-fire overrides. **F5** left (prior-directive lookup is Task 9's; status-line wording). Last review round. |

## Changelog

- 2026-12-10 (engine-sheet, S834) — City hall crons back on, builder "Bring city hall back" / "All five, now": datawake Mon–Thu 05:45, chain Sun 14:30 + 21:00, status Sun 15:00, hourly tick — uncommented as they were (backup `output/engine-sheet/2026-12-10-t11-trial2/crontab-before-city-hall-return.txt`). The civic.52 code governs from disk: Acceptance 1 is read Sun 12-13, 2 Sun 12-20.
- 2026-12-07 (engine-sheet, S820) — Task 9 dropped, Task 8 kept (the count after the two Sunday reads). Builder: "No clue how this sim works , so whatever you want".

- 2026-12-07 (engine-sheet, S819) — agy re-review HOLD folded (F1, F2, F4); F3 suites owed on the test unlock. Builder: "Just run it before a cycle , I'm failing to see what needs a plan".

- 2026-12-07 (engine-sheet, S819) — Built on the builder's "So all that and you r leaving it broke?": agy's findings checked and folded (no carry; floor on its own week; the fire check inside Step 1). In the tree; flips at C120.

- 2026-12-07 (engine-sheet, S819) — agy HOLD filed unverified. Builder stepped away ("Do what you want you already lost my interest in this all"); build not started, nothing live changed.

- 2026-12-07 (engine-sheet, S819) — Plan drafted from the code map: the hall keeps its K label and its stamps; it moves to the end of week K. No engine change.
