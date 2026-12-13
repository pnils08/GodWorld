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

No new column, no stored state: the last-named Cycle is read from the record each Cycle. **Narrow rule: a naming can only move an existing clock later.** A row never sighted has no clock today and gets none from this change (the ruling restarts a clock; it does not start one — G-EC67 stays as logged).

1. **Phase 5, the whole-record pass:** alongside `paperFameByPop`, build `S.paperLastCycleByPop` — for each citizen, the highest `Cycle` of a row that pass counts (same rule: `paperFameDelta_` non-zero, not a family row, the name resolving to exactly one ledger citizen). A negative-light naming is a naming. A byline is not (it scores 0 today and stays out). Set in the same two places `paperFameByPop` is set: `{}` = the pass ran and named nobody; absent = it did not run.
2. **Phase 7, `decayCulturalFame_`:** for a row with a `LastSeenCycle`, the quiet clock starts at the later of `LastSeenCycle` and its citizen's last-named Cycle (a naming dated after the Cycle being run is ignored — not yet printed, or a cell that is not a Cycle), on the row the paper credits (`culturalTargetIdxByPop_`'s target). Any other row linked to the citizen (a dynasty row, a second row) fades as today.
3. `LastSeenCycle` keeps meaning "last sighted" — its readers (the trends slice, the cultural cards) are not told a naming was a sighting.
4. **The map absent** (the Phase-5 pass did not run): no fade is taken that Cycle and one Engine_Errors row says so. A point wrongly taken cannot be put back without a hand edit; a fade skipped one Cycle is taken the next.

## Read on the live sheets (2026-12-13, C119 → C120; names matched by a scratch script, not the engine's resolver)

- `Citizen_Media_Usage.Cycle`: 1,038 counted naming rows, every one a plain number, none blank.
- 57 fame rows link a citizen. **13 fade at C120 today. 12 stop under this rule** (last named within ten Cycles): POP-01057, POP-00543, POP-00790, POP-00533, POP-00597, POP-00599, POP-00025, POP-00003, POP-00033, POP-00018, POP-00019, POP-00527. **1 still fades:** POP-00537 (last sighted C104, last named C108).
- Never sighted: POP-00008, POP-00011, POP-00153 — untouched by the narrow rule. (A wide rule would start a clock on POP-00153, last named C84; not built.)

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Wiring card for `decayCulturalFame_` and the Phase-5 media pass at both entry points; confirm Phase 5 runs before the Phase-7 fade on each | es | done (two cards, 2026-12-13) |
| 2 | Build on a worktree branch: `S.paperLastCycleByPop` (processAdvancementIntake.js), the fade's clock (culturalLedger.js); tests failing first; coupling map line | es (Opus agent) | done on branch e405-paper-fade (not benched, not on PROD) |
| 3 | agy diff review (the one external review), verified and folded | es / agy | done 2026-12-13 |
| 4 | Bench SANDBOX 1004 (a = PROD, b = candidate): the pass rule written before the fire; read every row whose fade differs between the arms, and the three never-sighted rows | es | done 2026-12-13 |
| 5 | PROD push, records; §2 read at the first live fire on it | es | done 2026-12-13 (PROD stage 145 @280; §2 read open) |

## Acceptance

1. Unit tests, failing before the change: named within ten Cycles → no fade; silent in both for more than ten → −1; never sighted → no fade, named or not; a second / dynasty row of a named citizen still fades; a naming dated after the Cycle being run is ignored; a byline alone moves nothing; the map absent → no fade and one Engine_Errors row.
2. Bench C120, b vs a: `Cultural_Ledger.FameScore` differs only on the rows the live read predicts stop fading (the engine's own resolver decides the final list), each by the one point not taken; every other tab equal but for what follows from those scores. C121 is read by rule (the night's weighted draw moves with fame), not by equality.
3. 0 new Engine_Errors on the bench.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Diff review of `fbbc1198a` | agy | `output/antigravity/2026-12-13-review-e405-paper-fade.md` | PASS · 1 FIX, 4 NOTE |

### Agreed

- #1 FIX: no First / Last column on the ledger left the map `{}` — now absent (verified at the set line; test added).
- #2 NOTE: a Cycle cell reading as a date was clamped to the run Cycle and spared the row for ever — a naming dated after the run Cycle is now ignored (tests changed to say so).
- #3, #4 NOTE: unresolved names keep the sighting clock; a missing `Cycle` header skips the fade with an Engine_Errors row each Cycle — as designed, no change.
- #5 NOTE: the cap had no test that failed without it — moot, the cap is gone; First / Last cases added.

### Needs proof

### New concepts

## Changelog

- 2026-12-13 (engine-sheet) — plan written from the ruling and a read of the two files.
- 2026-12-13 (engine-sheet) — advisor read folded: narrow rule (a naming moves a clock, never starts one); map-absent = skip the fade + Engine_Errors; acceptance 2 by rule; live fade table added; one external review (the diff).
- 2026-12-13 (engine-sheet) — Task 2 built on e405-paper-fade: Phase 5 writes S.paperLastCycleByPop (absent when the pass cannot run, incl. no Cycle / POPID column); the fade reads it on the credit row; the fade's catch now logs to Engine_Errors. scripts/paperMentionFade.test.js 26/26.
- 2026-12-13 (engine-sheet) — agy diff review (PASS, 1 FIX, 4 NOTE) folded: map absent without First / Last; a naming dated after the run Cycle ignored, not capped.
- 2026-12-13 (engine-sheet) — bench PASS (exactly the 12 predicted rows keep the point at C120; POP-00599 fades at C121 once archived, by design); PROD stage 145 @280; landed on main.
