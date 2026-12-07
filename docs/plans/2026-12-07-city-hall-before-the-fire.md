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
| 1 | **Launch before the fire, never after.** `cron-civic-run.js`: remove the tick's chain launch (`shouldLaunchChain` / `launchChainDetached` from `runTick`). `runChain` cK refuses when fire K+1 has happened (live `cycleCount` > K or `world_summary_c{K+1}` on disk) and when fire K is under 72 h old by the Step 3 time in `output/run-cycle/cK.json` (not the summary's mtime — a rebuild moves it), so a Sunday slot right after an early fire does not run next week's hall. Sun 14:30 slot stays; 21:00 retry stays under the same guards. A week whose hall did not run (fired first, refused, or blocked) carries its office moves to the next hall (Task 2) — (§Engineering calls Q2). | es | not started |
| 2 | **Fold the week just filed.** The close's week becomes K, plus K−1 when `fold_c{K−1}.json` did not fold week K−1 (its `moveCycle` ≠ K−1 — the C119 carry: fold_c119 folded moves_c118, and moves_c119 is being filed this week; also any week whose hall did not run). On disk today: moves_c115–118, fold_c115–119 (older weeks compacted). Close-side users: fold, call-vote / patrol / renew sweeps, clerk candidates, directive weekProposals. **`civicFloor.js` keeps its own week (today's `moveWeekForClose` = last fire − 1) (§Engineering calls Q4) — it is civic.51's first live floor week.** Check that a folded week leaves no pending line. Same shift for the chain's "the week before" reads: `directiveMaterial` weekdayIndex / answer moves (N−1 → N), directive header, `maraPromises.js:205-211` premise. Each user listed with its line in the commit. | es | not started |
| 3 | **Clock and tick.** Verdict cutoff counts from the chain's prep record, not the fire (`engineFireInfo` / `refreshWeekState` / `decideApply` / `runClose`); value 1 h (C115–C119 verdicts landed in under 15 min). The cutoff starts at the first launch attempt, so a chain that dies before prep still reaches a decision. The tick does not advance close-det or the apply for a week whose chain has not started (today `cutoffExpired` from the fire would run close-det mid-week with no hearing). | es | not started |
| 4 | **Readers ask for the hall the fire ran (current − 1).** `cron-desk-run.js` `loadLane` (:1334/:1376), `buildCivicSlice.js:30-41`, `buildInvestigationsSlice.js`, `buildOpinionSlice.js`, `newsroomSourcing.js:145-175` (via cron-desk-run and `cron-rhea-gate.js:653`), `buildCivicDomainSlice.js:531-545`; check `buildCivicOfficeSlice` (decisions newest), `workerWake.js` (C, C−1, C−2), `buildWorldSummary.js:403-422` (city-hall section line), `gapLogGate.js:66-67`, `cityFeedWriter.js:296-310`. Coupled to Task 1: shipped with it, live before Mon 2026-12-14 05:45 (datawake) / 06:15 (angle), and never between an angle and its 18:15 write. This week unchanged (Q3). | es | not started |
| 5 | **Run-cycle gate.** New step before Step 1: "City hall C{XX−1} done" — apply done, directive done (not partial), no batch seat in flight (the tick drops week XX−1 once C{XX} lands), else launch the chain and wait. Holds the fire (§Engineering calls Q1); a week with no hall carries its moves (Q2); a fire that came first passes as `fired-before-check`, like Steps 1 and 2.5. Step 1's tracker check then reads what city hall wrote. SKILL.md §Enforced order, §What Happens After (the civic.42 paragraph) and the Sun 15:00 status line checked against the new order. | es | not started |
| 6 | **Proof.** Offline: a fixture week (fire K, Mon–Thu moves_cK, Sunday chain cK) — the fold carries moves_cK; a tick after fire K launches nothing; a chain run inside 72 h or after fire K+1 refuses. Dry chain on live C119 files (`--stage=chain` without `--apply`, after moving nothing) to show prep / fold / gate read the right weeks. Suites: civic chain tests touched by Tasks 1–3. Live: Sun 2026-12-13 — no chain c120 after the C120 fire; Sun 2026-12-20 14:30 — chain c120 runs before the C121 fire, folds moves_c119 + moves_c120, run-cycle gate passes. | es | not started |
| 7 | **Count the contamination for the builder's ruling.** Per after-the-fire week (C103–C119, and the record on the hand-run weeks before C103 — the April 2026 run-cycle ran city hall after the fire too): what chain cK wrote (tracker cells and rows, World_Config keys, voices, directives, Reflection_Intake rows, Supermemory docs `cp-…-cK-CIVIC-cascade-*` / Mara directive notes), and what week K+1 printed or filed citing it before fire K+1 (desk stories, editions, datawake moves, citizen pages, canon ingests). One table to the builder. Nothing deleted without his ruling; his ruling (2026-12-07): deleted outright, no copy. | es | not started |

Must be live before the C120 fire (Sun 2026-12-13), or the tick launches the after-the-fire chain c120.

## Acceptance

1. After the C120 fire, no chain c120 starts that Sunday (civic-cron.log, no `prep_c120.json`) — proven Sun 2026-12-13.
2. Chain c120 runs Sun 2026-12-20 before the C121 fire, folds the C119 and C120 office weeks, applies; run-cycle's gate passes on it; fire C121 runs its decisions — proven by fold_c120.json, close_c120.json and the C121 fire.
3. Week of C121: desks and datawakes read the c120 hall (`decisions_lane_c120`, `civic-voice/*_c120`) — proven by the first Mon desk wake's slice.
4. The contamination table is in front of the builder.

## Builder rulings

- 2026-12-07 — City hall runs before the fire. The run-cycle hold and the removal of the after-fire start were proposed to him in that session, answered 2026-12-07 "Idk I’m lost" — settled as engineering calls (§Engineering calls).
- 2026-12-07 — Contamination: "No keeping contamination is an awful idea"; "No copy no replication"; scope "back to c103" — the count comes first, the delete ruling after.

## Engineering calls (builder 2026-12-07 on Q1–Q4: "Idk I’m lost" ×3; on the floor: "Idk city hall been garbage the whole time, it’s a separate sim that has nothing to do with my world")

Per CLAUDE.md ("Technical decisions Mike can't evaluate are figured out and shown as results"):
- Q1 — run-cycle holds the fire while the week's hall is running or can still finish (launched, waiting on verdicts inside the cutoff); a hall that is blocked (deterministic gate, clerk or sanity FAIL) passes the step as `no-hall` under Q2; a fire that came first passes as `fired-before-check`.
- Q2 — a week whose hall cannot run before the fire: the fire goes (builder 2026-11-29: nothing may break a cycle run), the week has no hall, its office moves carry to the next hall. Nothing runs after a fire.
- Q3 — readers switch with the rest before the C120 fire; this week stays as it is and is counted in Task 7.
- Q4 — the floor is left as it is in this job (no change is the smallest step); his line on city hall is recorded for the count (Task 7), not acted on here.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Plan | agy | `output/antigravity/2026-12-07-review-civic52-plan.md` (brief `docs/for-claude-review/2026-12-07-es-brief-agy-civic52-plan.md`) | HOLD, 6 HIGH + 2 MEDIUM (tick can apply cK after fire K+1 before Step 5; maraPromises rejects week-K citations; verifyOfficeRecord + desk W2/W3 missed; carry vs applyTrackerUpdates moveCycle and the floor; 72 h guard vs the run-cycle gate; gate misclassifies a post-apply directive failure; cityFeedWriter; post-midnight cascade rows as working-day credit). **Not yet verified against the code, not folded** — builder 2026-12-07 stopped the job here. |

## Changelog

- 2026-12-07 (engine-sheet, S819) — agy HOLD filed unverified. Builder stepped away ("Do what you want you already lost my interest in this all"); build not started, nothing live changed.

- 2026-12-07 (engine-sheet, S819) — Plan drafted from the code map: the hall keeps its K label and its stamps; it moves to the end of week K. No engine change.
