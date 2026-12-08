---
title: UNDOCKED Spends Its Budget Plan
created: 2026-12-04
updated: 2026-12-04
type: plan
tags: [pipeline, undocked, active]
sources:
  - docs/plans/2026-11-18-undocked-tells-its-nights-in-points.md (pipeline.113 — the owed read of 13 flights, 2026-12-04)
  - output/spacemolt-show/episodes/*.json (per-flight sidecars, estCostUsd)
  - docs/plans/2026-12-03-model-map.md (price list 2026-12-02)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.125"
  - "[[2026-11-18-undocked-tells-its-nights-in-points]] — pipeline.113, closed 2026-12-04; the read this rests on"
---

# UNDOCKED Spends Its Budget Plan

**Builder's words (2026-12-04):** "I think the show can run 7-8!dollars as its purpose is become the sims most revered reality show"

**Goal:** the show spends its $7–8 a month (about 25 cents a night) where it makes the nights worth watching. Today it spends about $0.70 a month (13 flights since 2026-11-22, 2.3 cents a night on average by the sidecars' own estimate; Nia's writing a few cents).

**Rows:** pipeline.125 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: what a night spends and where (pilot model, tokens in/out, thinking, night length, pilots a night, Nia's model), real prices for each option off the live price list | es | not started — after C119 (Sun 2026-12-06) |
| 2 | Options put to the builder, each with its price a night and what a night would look like | builder | done 2026-12-04 (§Builder rulings on the deep review) |
| 3 | Carried from pipeline.113's open calls: which number the board ranks by; a longer night or more nights in the chair; points in a pilot's life lines and the bets | builder | board and night shape ruled 2026-12-04 (below); life lines and bets wait on the deep review |
| 1a | Deep review (builder 2026-12-04) — done: `output/engine-sheet/2026-12-04-p125-review/review.md`, agy folded.: the show end to end — draw, flight, board, sidecars, Nia, and where a night lands in the sim (life lines, bets, dials, usage) — so the sim knows how to absorb it. Opus agent's read, then one agy review | es | done |
| 4 | Build his pick; one agy review; read the first nights against the budget | es | built 2026-12-04 (Opus agents, es read at the line): E1 on main (not benched); C1/C4/C5 and C2 on branches, merge 09:00–19:00; C3 on the commander's `p125-meter`; agy review of the built cuts out. Owed: E1 bench (builder's test unlock), C3 proof flight + post-merge dry runs (spend unlock), red suites (test unlock) |

## Builder rulings (2026-12-04, verbatim)

- Board: "We can move to game points but this needs a deeper review to get this game show locked down so the sim knows how to absorb it"
- The spend: "A mix of longer nights , more pilots a night and the lottery being open to new and repeat guests ."

## Builder rulings on the deep review (2026-12-04, picked from options)

- Pilot life: **lines follow the night** — a pilot's life lines come from what the night really did (points, credits, a contract, nothing); money and standing untouched.
- The draw: **bigger cast, chance repeats** — about 6 a week (engine change, sandbox first); a past pilot returns only by the uniform draw (~11% a week today).
- Night shape: **2 × 20 min now, then grow** — fix the meter (cached tokens, tokens on abort), read a week against the bill, then longer or a third pilot.
- Board switch: **keep weeks already awarded; ties broken by credits, then first to reach the score.**
- Carried by es from his 10-30 ruling ("being on undocked should also guarantee a wake"): the show's wake reserve follows the cast (3 → 6), not a new question.

## Acceptance

1. A week of nights runs inside $7–8 a month, read off the sidecars and the provider's bill.
2. The change he picked is visible in the episodes (named at build).

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Whole-show deep review | agy | `output/antigravity/2026-12-04-review-p125-undocked.md` | SOUND-WITH-CORRECTIONS — 7 findings checked at the line, all real, folded into the review (§agy review folded) |
| Built cuts | agy | `output/antigravity/2026-12-04-review-p125-built-diff.md`; re-review `…-rereview-p125-fold.md` | SHIP-WITH-FIXES → all 5 folded CLOSED (F1 history cap at two a night, F2 back-score archive, F3 canary 1-of-2, F7b weekly angle cap, F8 label); not taken: F6 (S3 sequencing), F7a (pipeline.127), null share on a failed after-read (slip voids), error retries counted |

## Sequencing (es, 2026-12-04)

- ~~The board moves after C120 settles, so no slip crosses the switch~~ — wrong (advisor, read at `casinoLedgerEngine.js:1236-1240`, `:621-659`): every fire settles last week's `points_ou` slips and places next week's, so a week of slips always straddles the switch. Builder 2026-12-04: **settle them on the old scale** (that week's slips decided as placed; the next week's line on the new scale).
- Two pilots a night switches on with the first week drawn at six, behind a dial defaulting to 1 — at cast 3 it is 4.7 nights each (F14 on the first slips, the brief's "about two nights" false).
- Keep led weeks: reuse the last board change's gate (`undockedStandings.js` `POINTS_FROM_CYCLE` — Cycles before the switch rank by the old rule). Tiebreak "first to reach the score": the night's episode id carries its flight time.

## Changelog

- 2026-12-08 (engine-sheet, S820) — Builder "2": back-score applied (36 PointsDelta + 35 PointsShare, 38 night sets, read back agree); board recounted, still on share until C120. F19: share sentence out of Nia's SEAT.md:7 and bag :20.

- 2026-12-05 (engine-sheet) — Moved to live-observing (§2). The review's deferred faults filed to the C118 gap log (G-EC-p125b–g). Builder on F20 (game points front-loaded vs repeat guests): **"1" — leave it**; the account carries, returning guests play for the harder achievements.
- 2026-12-05 (engine-sheet, 02:10) — Builder: "1. Yes , 2 , ok , 3 yes". **S1/S2/S3 on live** (`output/engine-sheet/2026-12-05-p125-switches/`): the approved pilot line set written to Event_Content_Ledger (5 edits, 4 rows, read back); World_Config undockedPilotLinesFromNight 1, undockedPilotsPerNight 2, undockedCastN 6, undockedGamePointsFrom **K = 120** (read back). Before S3's first game night: Nia's history matcher attaches points (`faccd25b5`). Engine.95 G-EC101 also fixed live (stage 101) the same night. **Owed:** Sun C119 read (pilot lines vs each pilot's nights, c120 draw = six, C119-placed slips priced on share history); between the C119 and C120 fires — `node scripts/undockedEpisodeAdapter.js --rescore-points --to-game --apply`, read the tab back, `node scripts/undockedStandings.js`, and the same day SEAT.md:7 / bag :20 (F19: drop the share sentence; ties by credits, then first to reach); the two-a-night week's sidecars + activity vs $1.87 (Acceptance 3, P5 run end before 21:30, P6).
- 2026-12-05 (engine-sheet, 00:30) — **E1 LIVE: PROD stage 100 @235**, every switch off (DEPLOY_HISTORY §PROD). Bench under the builder's test unlock: Leg A identical on content (the only differences: blank names in the control's resumed half — engine.95, G-EC101), bad cell stops by name, Leg B PASS (`bench/RESULTS.md`). Suites trued + new asserts (engine, show, meter). Both node branches rebased on research-build's infrastructure.21 Task 3 (`2cd349ec5`, class keys + `godworld-<class>` user tag): the flight tag is now `tagFor('W9')` = `godworld-W9`, the meter's spawn keeps their class key; P2/N2 met by Task 3 itself. The dial seed writes in place below World_Config's last row, never an INSERT_ROWS append (DEPLOY.md trap 8). Owed at the spend unlock: the C3 proof flight, the price refresh (cache-read), `cron-undocked-run.js --dry-run`, the nightly-script suite (now spend-guarded through the runner's key code). Before S1's go: fire Leg B again until the `pilotcredits<0` and nothing rows and a points pilot are judged.
- 2026-12-04 (engine-sheet, night) — agy's built-diff review read at the line, every finding real; five folded on the node branch and closed on re-review. **Before S3 (owed):** `livedExperiencePacketV2.js:707-720` attaches a history fact to Nia's sentence by credits / combat / mishaps / systems, not points — a sentence citing only a pilot's points carries no history fact for Rhea; the matcher gains points (newsroom lib, shared — checked against research-build's open edits first). Watch at more than two a night: the writer tool loop cuts a tool result at 8,000 chars (`cron-desk-writer.js:1234`), 42 history lines run ~12k. Merge window for the node branch: Sat 12-05 after Nia's weekly gate (10:15) and before 19:00, so no packet straddles the history-line change; SEAT.md:21 tool line gains points in the same merge.
- 2026-12-04 (engine-sheet, night) — Built by three Opus agents, each diff read by es at the line. **E1** `c9a476ad5` on main: three engine dials seeded at today's values, the night fold, pilot-only lines at the switch, cast from the dial, the straddle settle on PointsShare (blank voids), the game-board tiebreak; offline harness on the live tab identical at K=0. **C2** meter (branch): re-parse of 106 sidecars equal; Haiku price carried from 10-30 (the live list read is spend-locked; cache-read unpriced until it is). **C3** client `0950366` (commander `p125-meter`): usage event per call, cached tokens, request tag; tsc no new errors, 20 tests pass. **C1/C4/C5** (branch): six dials, pilots a night behind the cast guard, the window dial, `/7` brief marker, reserve read in the wake, PointsShare + contract flag, two accumulators, `--to-game` dry run (35 nights, 71 cells; at K the game board opens on a five-way tie at 30, broken by credits, then first to reach), F10 points in Nia's history; request tag `godworld-w9-undocked-pilot` set at the flight spawn (infrastructure.21 Task 3). P1 checked: 105 of 105 tab rows in flight order. Copy F26 + pilots-a-night fixed in Nia's seat and bag (`f7f67c152`). The E1 bench is blocked by the test guard (sandbox runs are the builder's unlock); its run is written ahead.
- 2026-12-04 (engine-sheet) — F10 pulled IN (es): Nia's history tool has no points and Rhea's gate reads it (`cron-rhea-gate.js:459-461`), so a board on game points is not reportable or checkable without it — `undockedHistory.js:37-46` adds PointsDelta, in C5. Nia's coverage itself opened as pipeline.127 (builder).
- 2026-12-04 (engine-sheet) — agy's build-plan read: 7 of 7 real, folded (build plan §agy review folded). Builder: "Approve the fix" — sold-the-haul on trading credits only, belt line reworded to "the night paid", held-when-selling retired. Next: build C1 (dials), then C2, C3, C4, C5; E1 to the sandbox when it is free.
- 2026-12-04 (engine-sheet) — Builder: "Approve the set" — the pilot life lines (four new, three kept on conditions, four neutral, one retired; texts in the build plan §Switches). Board preview on game points shown; the back-score go waits on C5's dry diff.
- 2026-12-04 (engine-sheet) — Build plan (Opus Plan agent, advisor points folded): 5 node cuts, 1 engine cut, 3 switches; F-scope 14 IN / 12 OUT; no builder question, two touchpoints (pilot-line texts + ECL write; back-score dry diff). agy review out.
- 2026-12-04 (engine-sheet) — Correction put to the builder: no slip-free week exists at the switch; builder: settle the straddling slips on the old scale. Two a night waits for cast 6.
- 2026-12-04 (engine-sheet) — Builder ruled the four: lines follow the night; bigger cast (~6), chance repeats; 2 × 20 min then grow; keep led weeks, credits break ties. Task 2 done; build plan next.
- 2026-12-04 (engine-sheet) — Deep review done (26 faults; cost 2.6–11.8¢ a pilot-night; Mix A 2 × 20 min fits even at the ceiling); agy 7 of 7 confirmed and folded; builder questions trimmed to seven.
- 2026-12-04 (engine-sheet) — Builder ruled the board (game points, after a deep review) and the spend (longer nights, more pilots a night, the draw open to new and repeat guests). Task 1a, the deep review, out to an Opus agent; Task 1 folds into it. Started before C119 on his answers.
- 2026-12-04 (engine-sheet) — Opened on the builder's budget ruling; pipeline.113 closed (its owed read done). Plan after C119.
