---
title: agy brief — three small diffs from engine-sheet 12-05/06 (engine.270, governance.64, governance.59 N2)
created: 2026-12-06
type: brief
tags: [review, engine-sheet]
---

# agy: adversarial review of three commits, read-only

## A. engine.270 — `3125d2517` (`scripts/buildWorldSummary.js`, `scripts/beatSliceKit.js`)
Plan: `docs/plans/2026-12-05-uncovered-storyline-reaches-its-beat.md`. Builder rulings: an open engine storyline no article has covered goes in its beat's slice; covered = any article on Storyline_Ledger; shown after one Saturday close; seats Carmen Delaine and Maria Keen; reporters still pick.
Claims: `buildStorylineRegistry` adds `coverage {onRecordSince, articles}` from the ledger rows it already holds; `uncoveredStorylineFacts` selects open entries with `articles === 0` and `0 < onRecordSince < cycle` routed by `desks` through `STORYLINE_BEAT_SEATS`; `withUncoveredStorylines` splices them after the seat's seeds, raises `factCap`, stamps `storylinesVersion`; `wire().build` reads `output/desk_signal_c<N>.json` and logs + leaves the record on any failure; `load()` rebuilds a cached slice without the stamp.
Attack: every reader of `storylineRegistry` and of a slice's `facts`/`seeds`/`prewrite` (incl. `cron-saturday-run.js` checkStorylineRegistry / attach / merge, `cron-desk-run.js:1313`, the slice markdown writer, the angle packet fact path); the splice index when `slice.seeds` is missing or not an array; a closed-this-week entry; a crisis entry with no `stage`; the id extraction in `slice.uncoveredStorylines`; Maria Keen's slice shape (`buildNeighborhoodSlice.js`) — does she have `prewrite.factCap`, `seeds`; the cache rebuild loop for a seat whose build is empty; what a desk_signal from the wrong cycle does.

## B. governance.64 — `7c347bc34` (`scripts/engine-auditor/detectCascadeFailures.js` 1.1.0, `detectRepeatingEvents.js` 1.3.0)
Builder 11-30: two detectors that fire by definition. Claims: cascade "silent" = no events this cycle AND Sentiment and RetailVitality not up vs the prior audit's Neighborhood_Map snapshot; no prior snapshot -> returns nothing. Repeating fires only when a matching initiative is stuck (`stuck.length === 0 -> continue`). Replay C110–C118 old 4+2 findings, new 0+0.
Attack: how `prior` reaches `detect(ctx)` in `scripts/engineAuditor.js` (shape, order, cycle-1 present?); a hood missing from the prior snapshot; a real cascade the new rule now misses (an active initiative whose hoods are all falling — still fires?); downstream readers of these pattern types (`cron-civic-run.js:385-389`, `civisJournal.js:80,106`, `stink-scanner.js:40`, `buildCivicDomainSlice.js:64`, `resolveAffectedCitizens.js:86`, `measureRemedies.js`) — does any depend on the old always-on findings; the existing suites (`detectCascadeFailures.test.js`, `detectRepeatingEvents.test.js`) that pin the old rules.

## C. governance.59 N2 — in `c20c52133` (`scripts/runCycle.js` step 2.5, `.claude/skills/run-cycle/SKILL.md`)
Builder 12-05 "Allow, recorded": a fire before Step 2.5 ran passes the step as `fired-before-check`. Attack: `scripts/runCycleGuard.js` and the chain-close logic (`passed`, `nextStep`) — does anything treat an outcome other than 'pass' as a failure; does any later step (4 audit, 5.x) assume 2.5 captured the prior close (e.g. a baseline file it writes) and now break or mislead; the regex `missing — live reads C(\d+)` vs `engineAuditor.js --hand-write-check` output today.

**Output:** `output/antigravity/2026-12-06-review-e270-g64-g59.md` — a verdict per part (SHIP / SHIP-WITH-FIXES / HOLD), numbered findings each with file:line and a concrete failing input. Read-only: do not edit code.
