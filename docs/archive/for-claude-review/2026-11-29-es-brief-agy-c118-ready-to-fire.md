# agy brief — is C118 ready to fire: adversarial read of the run-cycle's first steps (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-c118-ready-to-fire.md`.** No sheet writes, no fire, no step scripts (`scripts/runCycleGuard.js` blocks them while the chain is open).

The builder fires C118 on live after this read. PROD is stage 96 @231 (`docs/reference/DEPLOY_HISTORY.md` line 22). Steps 1, 2, 2.5 of `.claude/skills/run-cycle/SKILL.md` passed today; record `output/run-cycle/c118.json`.

What each step said:
- Step 1 (`scripts/gridironCards.js --write-tabs`, `scripts/preflightInputCheck.js --cycle=118`): READY with warnings. Sports feed 8 entries; 5 names unresolved (Leo Valdez x2, Ty Jerome x2, Tommy Fry — Fry is queued on Advancement_Intake1 for this fire's mint, `c53f50d43`); Citizen Intake 0 pending; Initiative_Tracker 14 rows, INIT-012 and INIT-014 NextActionCycle = C117 (past due); coverage was missing for C117 and is now 5 rows on live, Processed FALSE (`16d94e18e`, `935adfe97`; a corrected re-land is with the builder). Card pull: A's 52 players written and read back; Oaks 0 players, 9 cards skipped "not a player card".
- Step 2 (`scripts/preMortemScan.js`, `output/pre_mortem_scan.txt`): no CRITICAL; 177 engine-path commits since C117; two acknowledged Math.random off-path. It lists three checks it does not run: ctx field dependency, sheet header alignment, write-intent target validation.
- Step 2.5 (`engineAuditor --hand-write-check`): Neighborhood_Map, Crime_Metrics, Civic_Office_Ledger 0 cells off the C117 close; Initiative_Tracker 57 cells moved (civic apply, left as the world event).

Attack 1 — the fire itself. Find what stops, corrupts or silently skips at C118 that these three steps did not look at:
1. The three unscanned checks, done by hand for the code that is new since C117 (stages 75-96; `git log --since=2026-11-22 -- phase* utilities lib schemas`): a `S.` / `ctx.summary` field read before any phase writes it; a writer whose header lookup does not match the live tab (`schemas/SCHEMA_HEADERS.md` vs the live sheet, read-only via `lib/sheets`); a write intent naming a tab or column live does not have.
2. Live inputs the fire reads that pre-flight does not: every World_Config key the stage 75-96 code requires (a missing or blank cell stops the phase by name — engine.356 bond numbers, engine.360 ownerDrawShare, civic.51); Initiative_Tracker against civic.51's new stops (`civicTrackerUnreadable_`: Status, VoteCycle, Type, OverrideVoteCycle, RenewalVoteCycle on all 14 live rows as `getValues()` returns them — INIT-009 votes at this fire); Advancement_Intake1 rows 261-263 (the three mints) against `processAdvancementIntake.js`'s completeness rule; the 8 Oakland_Sports_Feed rows against the engine's own validator and engine.372's result-line rule; Edition_Coverage_Ratings C117 rows against `applyEditionCoverageEffects.js`.
3. The 57 moved Initiative_Tracker cells: any that the fire will read as malformed, or that a human or cron wrote rather than the civic apply (`logs/civic-cron.log`, `output/cron-civic/`).
4. Time: C117 live ran with an 88.7 s tail against a 60 s reserve; the stage 96 bench ran 301-362 s with MaintainLifeHistoryLog at 83 s. What in stages 91-96 or the week's data growth pushes C118 past the 6-minute limit, and is checkpoint / resume (engine.95) sound if it does?
5. INIT-012 / INIT-014 past due, and the unresolved feed names: what the engine does with each at C118.

Attack 2 — the steps. For Steps 1, 2, 2.5 as written in the SKILL and as coded (`scripts/runCycle.js`, the three scripts):
6. What each check still verifies that nothing downstream needs (built for the old hand-run media chain), and what the fire or the crons that read its output need verified that no step checks. Name the reader for each.
7. A warning that should be a stop, or a stop that cannot fire (a gate that passes on an empty read, a READ FAILED treated as a warning, a check against repo code where live code differs).
8. Oaks cards: why `parseCard` returns null for the nine basketball cards and who reads the empty Oaks record (`output/gridiron/cards.json`, the `<Team>_Player_Data` tab, Selena / Talia / P Slayer seats, Gridiron's workers).

Each finding: file:line or tab / row, the input, what breaks. Rank fire-blocking first. Verdict on the fire: FIRE / FIRE-WITH-FIXES / HOLD.
