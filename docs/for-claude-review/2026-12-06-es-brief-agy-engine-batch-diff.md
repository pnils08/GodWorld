---
title: agy brief — engine batch candidate c23e83805 (engine.362, engine.322, engine.214 8b, engine.323 T1)
created: 2026-12-06
type: brief
tags: [review, engine-sheet, engine]
---

# agy: adversarial review of one commit, read-only

**Commit:** `c23e83805` — `git show c23e83805`. Engine substrate, not on PROD; sandbox proof follows.

**Claims**
1. `phase07-evening-media/culturalLedger.js` (engine.362): `sightExisting_` now writes the live columns by name — Holiday + HolidayPriority when the Cycle has a holiday, SportsSeason on every sighting — via the same `put` / `r.intents` re-target as LastSeenCycle. The retired lookups `LastSeenHoliday` / `CalendarContext` are gone; the pending-create repeat keeps the CREATE row's values (same Cycle). Evidence: `output/engine-sheet/2026-12-06-e362-header-drift/findings.md`.
2. `phase05-citizens/civicInitiativeEngine.js` (engine.322): `stageIx` gains `nextAction` / `nextActionCycle`; `applyCivicStageMove_` blanks both row cells on a move (persisted by the tab block write at ~:1118). Live case: INIT-009 Funded at C118 still reads the roll-call line. Evidence: `output/engine-sheet/2026-12-06-rollout-chase/chase-B.md` §engine.322.
3. `phase05-citizens/generateCitizensEvents.js` (engine.214 8b): `pickVenue_` drops spots whose `chaos` holds `forced_temporary_closure` before the act filter and the draw; `hoodHasSpotFor_` ignores them too. With no shut spot the array object and every `roll()` are unchanged.
4. `phase02-world-state/applyInitiativeImplementationEffects.js` (engine.323 T1): comment + log label only.

**Attack these**
- Claim 2: every reader of a blank NextScheduledAction / NextActionCycle on a Funded or Standing row — `applyEngineClockHold_` (:3637-3650, :644, :756: does it re-stamp a blank or treat blank as due / silent?), the legacy visioning reschedule (:688-690), `updateCivicApprovalRatings.js` (:580-591 silence), `scripts/applyTrackerUpdates.js` (:269-272, :289, :346-352), `buildCivicOfficeSlice.js` (:831, :884), `runCycle.js:80`, `preflightInputCheck.js:534`, `cron-civic-gate.js`, `validateTrackerUpdates.js`, `maraPromises.js`. A move that should NOT blank (revival? Delivering? a same-Cycle seat write that just set the next action — order of the three call sites :621, :886, :961 vs who wrote the cell this fire). `lib/initiativePhaseContract.test.js` fixtures that pin a moved row.
- Claim 1: does a refreshed Holiday change a reader that meant "first seen" (`scripts/buildCulturalCards.js`, any other); the `ctx.manualRun` path (no Phase 10); HolidayPriority when `holidayPriority` is "none"; a row sighted twice in one Cycle (intent re-target); a tab missing one of the three columns.
- Claim 3: a hood whose only fitting spot is shut (falls to texture words — acceptable or wrong act?); `citizenSpotFor_` when the citizen's picked spot is the shut one; other readers of `S.hoodSpots` that still offer the shut spot (`citizenSpotLines_`, :3690 ownSpot, Spot_Picks goal lines, `lib/spotPick.js`); determinism when no spot is shut.
- Anything in the diff that changes behaviour beyond the four claims.

**Output:** `output/antigravity/2026-12-06-review-engine-batch.md` — verdict per claim (SHIP / SHIP-WITH-FIXES / HOLD), numbered findings each with file:line and a concrete failing input. Read-only: do not edit code.
