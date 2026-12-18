# agy brief — engine.413 Leg 1: the youngest children (diff review, built code)

From engine-sheet, 2026-12-18. Adversarial review of the BUILT code for one plan section: `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 1 — the youngest children". Your plan review (`output/antigravity/2026-12-17-review-e413-leg1-plan.md`) was folded before the build; the vet of it is `output/engine-sheet/2026-12-17-e413-vet/F-agy-leg1-review-vet.md`. **Read-only: no code edits, no commits, no sheet writes, no commands that change anything. Your only write is your output file.** Do not widen scope to other legs or other findings of your 12-16 audit.

The ruling is settled and not under review. Children under 5 get no life line of their own for what they did, felt or judged. What happens TO them still lands. The parent keeps the shared moment. The household's week carries the child's dials. A family bond under one roof does not fade. Review whether the code delivers exactly that and nothing else.

## The diff
`git show 6353ea441` (the build, 19 paths) and `git show b86a5c932` (inventory addendum). Inventory of every LifeHistory writer, sorted stays / stops / neither: `output/engine-sheet/2026-12-18-e413-leg1/INVENTORY.md`. Test: `scripts/engine413Leg1.test.js`.

Core files: `utilities/ownEventsAge.js` (new), `utilities/compressLifeHistory.js` (`compressLifeHistory_` loop → `foldRow_`, `collect413_`, `carryFor413_`, `foldNewEntries_` 7th arg `carry`, `noteCarrySplit413_`), `phase05-citizens/bondEngine.js` (`updateExistingBonds_` B2, `appendBondLifeLine_`), `utilities/citizenDialMap.js` (`emitPressureTag_`), guards in `runRelationshipEngine.js`, `runNeighborhoodEngine.js`, `generateGenericCitizenMicroEvent.js`, `generateCitizensEvents.js` (`mirrorShared_`, household moment members), `runHouseholdEngine.js`, `migrationTrackingEngine.js` (`processSettledInCheck_`), `applyGameNightMoments.js` (fan branch), seed in `engine94SheetContract.js` + `godWorldEngine2.js`.

## Look for
1. **Switch 0 = today, byte for byte.** Any path where `householdCarriesChildOn` absent or 0 changes a row, an intent, a log line, a Dial_Moves row, a run-record field, or the ctx.rng draw sequence.
2. **Switch 1, the eight loop guards.** The test exercises only `appendBondLifeLine_` and `emitPressureTag_` at 1. For each loop guard: is it before the row's first rng draw, is `header`/`ctx` the right object in scope, and does skipping the row skip anything that should still happen to the child (hood assignment for a row with no hood in `runNeighborhoodEngine_`, any bookkeeping a skipped row used to get)?
3. **Part C, the carry.** Walk `compressLifeHistory_` + `foldNewEntries_` with the carry: any double fold, skipped settle, wrong watermark, result that depends on row order, carry applied to a child twice across two fires, or a raw nudge counted that the adult's own fold would not count (`collect413_` takes `e.cycle === cycle` lines only, while an adult folds every line past its watermark — say whether that gap matters). A quiet-house child's DialState is rewritten every week at switch 1: what does that write, and does it add Dial_Moves rows or other side effects?
4. **The age line.** `ownEventsSimYear_` (guards) vs `arrivalSimYear` = `simYearOf_` (fold). Can a child be under 5 at one and 5 at the other in the same fire? What happens in the fire a child turns 5?
5. **B2.** The POPID→HouseholdId map does not filter Status, so a family bond to a deceased / traded / inactive housemate holds. Say what the code does elsewhere with a gone party's bond and whether this changes a live outcome. Any `family` bond type spelling or id form (`GC:`, lowercase POPID) the map misses?
6. **The neither list.** The inventory names five writers that fit neither table and are not gated. Any further writer that can reach an under-5 row and is in neither table?
7. **The proof.** The bench is one arm, switch on, C121 + C122, five reads (plan §Leg 1 Proof). What could pass that bench while the code is wrong?

## Output
`output/antigravity/2026-12-18-review-e413-leg1-diff.md` — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings numbered, each with file:line and the concrete input → wrong output. Facts and risks only; no rewording of lines, no removal proposals.
