# agy brief — plan + diff review, engine.392 fame moves refresh trend and tier (research-build, 2026-12-10)

**Read-only. Do not edit any file. Do not run any cron, wake or sandbox script. Write to `output/antigravity/2026-12-10-review-e392-plan-diff.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-10-fame-moves-refresh-trend-and-tier.md`. Diff: worktree `/root/GodWorld-e392`, branch `e392`, one commit `9f8f9df1d` (`git -C /root/GodWorld-e392 show 9f8f9df1d`). Builder 2026-12-10 ("Yes, new job"): any week a Cultural_Ledger name's FameScore moves, its TrendTrajectory and CityTier are recomputed. Before it, only rows sighted that week were (engine.391 D4, PROD stage 113).

## Attack these

1. `phase07-evening-media/culturalLedger.js` `flushCulturalFame_` gate `e.help || fin !== e.base`: can a row be refreshed that did not move (base read wrong, a pending CREATE, a dynasty / institution row, the floor already met, clamp at 0 or 100)? Can a moved row be missed (a move that lands on a row not in `acc.rows`, a move after the flush)? Every fame writer and its phase vs `Phase7-FameFlush` at both entry points in `godWorldEngine2.js`.
2. `culturalFameDerived_` no-sighting branch: MediaCount from the pre-Cycle cell (`acc.iMedia`), source `''` → `mediaSpreadAfter_` returns the old spread, so no MediaSpread / FirstRefSource cell. Any path where `e.help` is unset but MediaCount did move this Cycle? Is `e.base` the right "prev score" for the trend on every path?
3. `recordMediaLedger_` (Phase 10, before the executor) and `logCulturalMention_` (Phase 11): do they carry the refreshed values for a moved unsighted row, and nothing wrong for an unmoved one?
4. The manual operator path (`runAdvancementIntakeManual`, `ctx.manualRun`): direct `setValue` of trend / tier on a moved row — on SHEETS_MANIFEST §9 (the diff edits that row)? Any reader of the Cultural_Ledger columns (plan §Writers and readers) that breaks on a `cooling` / tier drop wave the first week (e.g. `scripts/integrateCelebrities.js` gating on CityTier)?
5. Tests: `node scripts/sportsWeekCity.test.js`, `scripts/engine391WhoTheNightSees.test.js`, `scripts/tierLadderState.test.js` in the worktree; do the new engine.392 pins fail on main's `culturalLedger.js`? Is any changed assertion weakened (the roster-only check now asserts on intents instead of the fake sheet — is that stronger or weaker)?
6. The plan's Task 5 bench shape (two arms, no plants, prediction set from arm (a)'s own pre/post): does it prove the claims, or can a wrong build pass it?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
