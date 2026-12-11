# agy brief — built-diff review, engine.391 who the night sees (research-build, 2026-12-09)

**Read-only. Do not edit any file. Do not run any cron, wake, clasp or sheet-writing script. Write to `output/antigravity/2026-12-09-review-e391-diff.md`.**

The diff is `git diff main...e391` in worktree `/root/GodWorld-e391`, commits `3abfdd559` and `2c7571160`. Plan: `docs/plans/2026-12-09-who-the-night-sees.md`; your plan review was folded as A5–A10. Tests to run: `node scripts/engine391WhoTheNightSees.test.js`, plus the five writer suites named in the plan's Task 2 row. Look for trick code, weakened asserts and silent fallbacks.

## Attack these

1. **The five `typeof noteScandalFact_ === 'function'` guards** at the fact writers (`chaosCarsEngine.js`, `casinoLedgerEngine.js`, `judicialLifecycle.js`, `runConductEngine.js`, `processAdvancementIntake.js`). They exist so a suite that loads one file still runs. In Apps Script every file is global.
   - Is there any path where the function is missing live, so facts are silently dropped?
   - Does each new writer test (chaosCarsEngine.test.js §engine.391, casinoLedgerEngine.test.js, cityRevenue.test.js 7.1b/c, conductEngine.test.js 391.1, engine304FamilyLottery.test.js) actually reach the real call, not a stub?
2. **The three test edits that change existing assertions.**
   - `sportsWeekCity.test.js`: the helper wrap became a `culturalFameDerived_` wrap, and the phase-order regex now allows `Phase7-Scandal`.
   - `eveningSameHouse.test.js` and `sportsPlayedPhase.test.js`: the neutral keys are merged into the config.

   Did any of these weaken what was proven before? In particular, the old suite proved the helpers ran once per row on the first sighting. Does the new one prove the derived cells are computed once per row, from the final score, including on a second same-night sighting?
3. **Lookup order.** `nightFameOf_` (`buildEveningFamous.js`) and `recordMediaLedger_` go POPID first, then exact name. The registrar's sighting path (`registerCulturalEntity_`) goes exact name first, then POPID (engine.313). Find an input where the draw weighs one row, the sighting credits another, and the media log copies a third. Does it change what a citizen lives?
4. **Neutral = PROD.** `famousFameTilt 0`, `famousPilotWeight 0`, `famousCountMode ladder`, `scandalBaseChance 0`. Find any added rng draw, any reordering, or any new throw at neutral: a key read that throws when the key is absent but the mode would not use it, or `nightFameIndex_` throwing on a tab with no FameScore when the tilt is 0.
5. **Scandal roll** (`phase07-evening-media/citizenScandal.js`). Check:
   - eligibility: Active or Retired, the exempt list, this Cycle's lapse lines by stamp with the early `break`;
   - the heaviest fact wins;
   - the chance (`scandalDialMult_`) and the cap;
   - the ECL urn call (`eclUrnPick_` with an empty band);
   - the line: cell plus a `LifeHistory_Log` append with 9 columns. Is that the log's real width? Compare `bondEngine.js:2177-2215`;
   - the hook fields, and that `storyHookEngine_` (Phase 8, `storyHook.js:1426-1450`) routes a COMMUNITY hook to a desk;
   - the fame call before the flush.
6. **Derived cells** (`culturalFameDerived_` in `culturalLedger.js`):
   - only rows with `e.help`;
   - cells written only when changed;
   - FirstRefSource never set from `SystemEngine`;
   - the media ledger's `famAcc.rows[hit + 1]` row-number match against a fresh sheet read in Phase 10.

   Does any reader of TrendTrajectory / CityTier / MediaSpread inside the same Cycle now see an older value than before?
7. **Board ranking** (`loadEventContentLedger.js`): the sort comparator against the leader loops, before and from K. Floats? A pilot with points but no rise row?
8. **Config** (`engine94SheetContract.js` `ENGINE391_CONFIG_SEEDS`): ranges, integer flags, and the string shapes. Does `loadConfig_` (`godWorldEngine2.js:1023`) turn any seeded string into a number? For example `M`, or the POPID list.
9. **Doctrine check, report only:** `scandalMaxPerCycle` is a cap on a world output. Say what the roll would do without it at 0.01 on a week like C118 (about 56 eligible).

Each finding: file:line, the breaking input, and whether it changes what a citizen lives or only a number on a tab. Verdict SHIP / SHIP-WITH-FIXES / HOLD. Mark anything you did not open as unverified. Every claim you make, including a clean one, will be checked at the line.
