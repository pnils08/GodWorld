---
title: Campus Lines Say What Canon Says Plan
created: 2026-11-29
updated: 2026-11-29
type: plan
tags: [engine, active]
sources:
  - docs/canon/INSTITUTIONS.md:364 (West Oakland, authored 2026-08-16, civic.23)
  - commit 9fa4cf43b (2026-09-05, engine.148 P3 — the `campus` pools were written here)
  - output/production_log_run_cycle_c117_gaps.md (world-view I9 read, 2026-11-29)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.371"
---

# Campus Lines Say What Canon Says Plan

**Builder's words (2026-11-29):** told "The engine treats 'campus' as a university. West Oakland citizens get lines about lectures and student voices, while canon means tech firms in old warehouses" — "I'm off to bed so finish those 2 overnight".

**Goal:** no life line calls a `campus` street a college; the six lines that do say what canon says a campus is.

**Rows:** engine.371 · **Owner:** engine-sheet

## Read before the cut

- Canon: "warehouses and rail yards that became the first campuses … a working landscape that got rich … brick and crane, not glass" (INSTITUTIONS.md:364). The one college campus in canon is Oakland City College, Laurel (`:76`); Laurel's label is `schools-retail`.
- `campus` is carried by one street, West Oakland (`Neighborhood_Map.EmployerCharacter`, C117).
- The engine elsewhere reads the label as canon does: sectors `tech, manufacturing, construction` (`economicRippleEngine.js:126`), "the first campuses — a working landscape that got rich" (`v3NeighborhoodWriter.js:144`), West Oakland's own lines "warehouse campus", "converted-warehouse cafes" (`runNeighborhoodEngine.js:132`).
- Six lines in three files read it as a college, all written in 9fa4cf43b, after the canon line.
- Life log, West Oakland (631 rows, 135 people over C116–C117): "near a campus quad" 3 + 6, "near a student cafe" 5 + 2. The other four lines did not print in those two Cycles; the household line is in the `plain` list (drawn, never written).
- Nothing else keys on the wording: each string occurs once in `phase*/ utilities/ lib/`, except the two education lines (pool + their dial rows) and the household line (pool + `plain` list).

## The cut

Same list, same position, same length, same dial rows: every draw and every odds stay as they were.

| File | Was | Is |
|---|---|---|
| `generateCitizensEvents.js` venues | a campus quad | a warehouse-campus yard |
| `generateCitizensEvents.js` venues | a student cafe | a converted-warehouse cafe |
| `generateCitizensEvents.js` institutions | a student organization | a warehouse-campus front desk |
| `runEducationEngine.js` (openness up) | sat in on an open campus lecture | sat in on an open talk at a warehouse campus |
| `runEducationEngine.js` (out and about up) | browsed the campus bookstore | browsed the reading shelf at a converted-warehouse cafe |
| `runHouseholdEngine.js` (plain) | heard student voices drifting past | heard the campus lunch crowd drifting past |

The words are canon's and the engine's own West Oakland lines; the wording is the builder's to change. Not touched: "campus crowd", "young energy", "new construction" lines (canon: "brick and crane"); the youth engine's college lines (a college student's, not a street's); lines already in the life log.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Replace the six lines (three files) | es | done `1b2a17b9d` |
| 2 | Bench pair from one live sync: stage 90 (base) and the candidate (full); `read.js` (no old string on the fired Cycle, new strings only on a `campus` street), `compare.js` (every log row identical but for the six lines). Scripts `output/engine-sheet/2026-11-29-e371/` | es | done 2026-11-29: base and full C118 PASS, 3,420 rows each, IDENTICAL, Engine_Errors 10 = 10; none of the six lines drawn |
| 3 | PROD stage 91 push (pattern `../2026-11-26-e356v/push.sh`), DEPLOY_HISTORY, PIN | es | done: PROD stage 91 @226, pull-back byte-identical |

## Acceptance

1. A fired Cycle's `LifeHistory_Log` has no "campus quad", "student cafe", "student organization", "campus lecture", "campus bookstore" on a `campus` street — proven by the bench read.
2. The fire is `ok`, no new `Engine_Errors` row.

## Changelog

- 2026-11-29 (engine-sheet) — Plan written from the read; six lines replaced. The test suite is behind the test guard; proof is the read above and the bench fire.
- 2026-11-29 (engine-sheet) — Bench scripts written; the first sandbox command was refused by the test guard (builder 2026-11-21: "in the block state the only reading code passes a fix"). Not worked around. PROD stays stage 90; C118 fires on the old lines unless unlocked first.
- 2026-11-29 (engine-sheet) — Builder unlocked the guard. Bench pair identical; PROD stage 91 @226. Found on the bench: since engine.370's places, West Oakland venues are real spots, so quad / student cafe no longer print even on stage 90; the six lines are fallbacks. Acceptance 1 unproven until one is drawn.
