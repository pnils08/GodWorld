# agy brief — diff review: older initiatives join the stage ladder (engine-sheet, 2026-12-14, civic.56)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-14-review-c56-legacy-stages.md`, committed alone. No sheet read or write, no cron, no fire.** Advice, not a gate.

## The diff
`git -C /root/GodWorld show 3269028ab`. Plan: `docs/plans/2026-12-14-older-initiatives-join-the-stage-ladder.md` (the rulings are the builder's — attack the code, not the rulings). Runner: `output/engine-sheet/2026-09-22-convertInitiativeStages.js` (unchanged; dry run on live: exactly INIT-003 and INIT-007 would be written).

## What to attack — each finding with file:line and the input that breaks it
1. `legacyStageConversion` (`lib/initiativePhaseContract.js` ~370-420): `signCycle` only when VoteCycle is blank; a row with both; the StageHold write — is the JSON the shape the engine's hold reader (`phase05-citizens/civicInitiativeEngine.js` ~5020-5035) and `applyCivicRevival_` (~4994-5016) parse; does an existing non-blank StageHold get overwritten (it must not).
2. The engine at the first fires after the write: with Stage Funded, phase `stalled`, StageHold st = 121, LastStageChangeCycle 121, MayoralAction signed — trace `applyCivicStallEntry_`, `applyCivicRevival_`, `civicStageStep_` / `applyCivicStageStep_`, the stall clock and approval (`updateCivicApprovalRatings.js` classify) for C121 and C122, with and without a seat's work stamped 121 / 122. Any path that misreads the converted row, double-stalls it, or steps it the same fire as the conversion.
3. Money: Phase 2 (`phase02-world-state/applyInitiativeImplementationEffects.js` ~681-835) once Standing — own budget first? any path that draws on the treasury at once?
4. Readers of Stage / MayoralAction that change for these two rows (board, seat wakes, cron-civic-run, world-view, buildWorldSummary): anything that would print something false.
5. Board text: `scripts/buildCivicOfficeSlice.js` ~823 — the blank-Stage branch; INIT-006 (blank, not stalled) unaffected?
6. Tests: does each new assertion fail when its piece is removed.

## Form
A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then clean checks. Then one line: HOLD or PASS.
