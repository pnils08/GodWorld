---
title: A Paper Mention Restarts the Fade Plan
created: 2026-12-13
updated: 2026-12-13
type: plan
tags: [engine, active]
sources:
  - phase07-evening-media/culturalLedger.js (decayCulturalFame_, culturalFameAccum_, paperFameDelta_)
  - phase05-citizens/processAdvancementIntake.js (processMediaUsage_ whole-record pass, S.paperFameByPop)
  - docs/plans/2026-10-16-celeste-dead-slice-legends-and-interview-guards.md §engine.312 (fame from the paper)
  - output/production_log_run_cycle_c119_gaps.md G-EC67
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.405"
---

# A Paper Mention Restarts the Fade Plan

**Ruling (2026-12-13):** a paper mention restarts the fade clock, as a sighting does. The fade itself is unchanged: ten quiet Cycles, then one point a Cycle. What a mention and a sighting each add is unchanged.

**Goal:** a fame row fades only after ten Cycles with neither a sighting of its citizen nor a printed naming of them.

**Rows:** engine.405 · **Owner:** engine-sheet

## What the code does today (read 2026-12-13)

- `decayCulturalFame_` (Phase 7, before the night's sightings): a row with FameScore > 0 and `cycle − LastSeenCycle > 10` takes −1 on the Cycle's accumulator. `LastSeenCycle` blank or 0 → the row never fades (G-EC67).
- Only a sighting writes `LastSeenCycle` (`sightExisting_`, and the pending-row path).
- A printed naming adds fame in Phase 5 (`culturalFameAddPaper_`, by `paperFameDelta_`: print source, a coverage type — mentioned, quoted, featured, referenced, new_citizen, existing_new_role — positive +5, neutral +1, negative −2; a reporter's own byline scores 0 and is not a naming). It does not touch the clock.
- The same Phase-5 function already walks every `Citizen_Media_Usage` row once for the whole paper record (`S.paperFameByPop`). The tab carries each row's `Cycle`.

## Design

No new column, no stored state: the last-named Cycle is read from the record each Cycle.

1. **Phase 5, the whole-record pass:** alongside `paperFameByPop`, build `S.paperLastCycleByPop` — for each citizen, the highest `Cycle` of a row that pass counts (same rule: `paperFameDelta_` non-zero, not a family row, the name resolving to exactly one ledger citizen). A negative-light naming is a naming. A byline is not (it scores 0 today and stays out).
2. **Phase 7, `decayCulturalFame_`:** the row's quiet clock starts at the later of its `LastSeenCycle` and its citizen's last-named Cycle, for the row the paper credits (`culturalTargetIdxByPop_`'s target). A row with neither still never fades.
3. `LastSeenCycle` keeps meaning "last sighted" — its readers (the trends slice, the cultural cards) are not told a naming was a sighting.
4. If the Phase-5 pass did not run or left no map this Cycle, the fade must not silently run on sightings alone: decide in the build between skipping the fade that Cycle with an Engine_Errors row, or reading as today with one — and say which and why (review item).

## Consequences to read on the bench

- A citizen named in the paper within the last ten Cycles stops losing the weekly point.
- **G-EC67 changes for a row never sighted but named:** its clock now starts at the last naming. Three live rows at 25 have a blank `LastSeenCycle` (POP-00008, POP-00011, POP-00153). The bench read says what each does (held by the famous floor, fading, or untouched) before anything goes live.
- A last-named Cycle later than the Cycle being run (a row filed ahead) must not push the clock into the future: cap at the Cycle being run.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Wiring card for `decayCulturalFame_` and the Phase-5 media pass at both entry points; confirm Phase 5 runs before the Phase-7 fade on each | es | not started |
| 2 | Build on a worktree branch: `S.paperLastCycleByPop` (processAdvancementIntake.js), the fade's clock (culturalLedger.js); tests failing first; coupling map line | es (Opus agent) | not started |
| 3 | agy diff review, verified and folded | es / agy | not started |
| 4 | Bench SANDBOX 1004 (a = PROD, b = candidate): the pass rule written before the fire; read every row whose fade differs between the arms, and the three never-sighted rows | es | not started |
| 5 | PROD push, records; §2 read at the first live fire on it | es | not started |

## Acceptance

1. A row whose citizen was named in print within ten Cycles takes no fade; one silent in both for more than ten takes −1 — proven by unit tests failing before the change and by the bench's a vs b fade lists.
2. No row's score changes for any reason other than the fade it no longer takes (or newly takes, the never-sighted case) — proven by the bench tab comparison.
3. 0 new Engine_Errors on the bench.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|

### Agreed

### Needs proof

### New concepts

## Changelog

- 2026-12-13 (engine-sheet) — plan written from the ruling and a read of the two files.
