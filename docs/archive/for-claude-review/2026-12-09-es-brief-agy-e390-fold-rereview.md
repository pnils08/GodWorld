# agy brief — re-review the fold: unemployed is a status (engine.390; engine-sheet, 2026-12-09)

**Read-only. Write only `output/antigravity/2026-12-09-rereview-e390-plan.md`.** No scripts, no sheet reads, no tests, no network.

Your review `output/antigravity/2026-12-09-review-e390-plan.md` (HOLD) was checked claim by claim and folded. Plan: `docs/plans/2026-12-09-unemployed-is-a-status.md` — read §Builder rulings (U11–U13 are new: the builder ruled your three sim calls) and §Task 3 in detail (rewritten, steps 1–12) and §Reviews reconciled.

This is the one re-review. Check only:
1. Each of your findings: is it carried out by the step that now claims it, at the lines you cited? Name any finding dropped or mis-folded.
2. What the fold itself breaks. Especially: step 3 (restores read the row's `UnemployedSinceCycle`, not PriorStatus — do the three restore writers have the ledger row and that column in hand: `phase05-citizens/judicialLifecycle.js:599-601, 676`, `phase04-events/generationalEventsEngine.js:454`); step 4's owner skip (how does the income rule, which runs before `applyOwnerDraw_`, know the row is a draw-paid owner this Cycle); step 6's rehire priced off `LastPay` (cross-field branch `runCareerEngine.js:1999-2003`); step 8's catch-up order (retire vs Unemployed, before the career phase) and its use of `MINT_NO_EMPLOYMENT_ROLE` (`processAdvancementIntake.js:1933`) from a phase-4/5 pass; step 9's `deriveLifeState_` reading a column it may not be handed.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
