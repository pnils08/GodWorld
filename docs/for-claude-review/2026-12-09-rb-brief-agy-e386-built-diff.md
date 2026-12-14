# agy brief — built-diff review, engine.386 business tax leaves the firm (research-build, 2026-12-09)

**Read-only. Do not edit any file. Do not run any cron, wake, clasp or sheet-writing script, nor the test file of any wake script (read it, do not execute it). Write only `output/antigravity/2026-12-09-review-e386-built-diff.md`.**

You reviewed the plan (`output/antigravity/2026-12-09-review-e386-plan.md`). The build is done on two branches, neither on main. Attack the code, not the plan.

- Engine side: `git -C /root/gw-e386 diff main...e386-business-tax` (worktree `/root/gw-e386`).
- Reader side: `git -C /root/gw-e386-readers diff main...e386-readers-name-the-tax` (worktree `/root/gw-e386-readers`).
- Plan: `docs/plans/2026-12-09-business-tax-leaves-the-firm.md`.

## Attack these

1. **Debit without credit, credit without debit.** In `phase05-citizens/applyBusinessDynamics.js` find any path on tax day where a firm's Annual_Revenue is cut and the BUSINESS-TAX row is not posted, or the row's amount differs from the sum of what the rows written lose. Include: the winding-down path, a firm closing this Cycle, a levy clamped by `bizDriftOne_` because drift took revenue below the levy, the throw when `postTreasuryRevenue_` returns null (is the range intent really not queued yet?), a resumed fire.
2. **Twice or never.** `businessTaxRateToday_` and `taxDayDue_` in `phase02-world-state/applyInitiativeImplementationEffects.js`: a fire where firms are charged twice (retry after a failed property side, a rerun of the same Cycle, resume) or never on a true tax day (treasury unread, `S.cycleOfYear` missing, dial blank / 0 / a string).
3. **Did the property side change?** `collectPropertyTax_` in `phase05-citizens/generationalWealthEngine.js` now calls `taxDayDue_` and reads `S.businessTax`. Show any input where the PROPERTY-TAX amount, its gate, or its throw differs from main.
4. **What a citizen lives.** Anything besides Annual_Revenue, the closure-floor test and next Cycle's owner draw that the levy now moves: hood business momentum (the diff claims pre-tax), Growth_Rate, decline streak, shed, any LifeHistory line.
5. **Weak or trick tests.** In the touched test files on both branches: an assert that passes with the change removed, a stub that hides the real path, a fixture that cannot fail.
6. **Reader side.** `businessTaxNote` (scripts/beatSliceKit.js) keys on a REVENUE row, Counterparty BUSINESS-TAX, this Cycle, Amount > 0. Any dump shape (string amounts with commas or `$`, lower-case entry, a row for another Cycle) where the note prints on a non-tax Cycle or is missing on tax day. Any print site of a per-firm revenue move the cut missed.

Each finding: file:line, the breaking input, and whether it changes what a citizen lives or only a number on a tab. Verdict SHIP / SHIP-WITH-FIXES / HOLD. Mark anything you did not open as unverified.
