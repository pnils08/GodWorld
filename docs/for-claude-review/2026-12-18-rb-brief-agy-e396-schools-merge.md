# agy brief — engine.396 schools, merged and live (research-build, 2026-12-18)

**Read-only. Do not edit any file. Do not fire the sandbox, clasp push, write to any sheet, or run anything that calls a model or the network.** You may run, from /root/GodWorld: `node scripts/schoolDrift.test.js`, `node scripts/educationLoop.test.js`, `node scripts/cityTreasury.test.js`, `node scripts/engine94SheetContract.test.js`.

Diff: `git diff cb393b217 467ee1951 -- phase01-config phase02-world-state phase03-population phase05-citizens` (5 engine files; 467ee1951 is the merge of branch e396-billline onto main). LIVE since PROD stage 168 @303 (2026-12-17 20:35); first live fire C121 Sun 2026-12-20. Plan: `docs/plans/2026-12-10-schools-public-and-private.md`.

What it does: the city pays nothing for public school (postPublicSchools_ / postTreasuryExpense_ retired — public school is part of the hood tax); every adult of a private family carries one line naming the whole quarter's bill and the hood's private place (World_Config schoolPrivateBizIds), no borrow tail; every child 5-17 reads the hood's SchoolQualityIndex (+1 heritage), the private 10 retired; the missed-K-8 money cause words now 'the year the household took on debt'.

Two hunks were resolved by hand:
- `phase01-config/engine94SheetContract.js` seeds: both publicSchoolYearlyCostPerChild (retired by this branch) and schoolPressureWeight (retired on main by engine.403) are out.
- `phase02-world-state/applyInitiativeImplementationEffects.js` `readTreasuryLedger_`: keeps main's civic.56 `openedCycle`, drops the branch-retired `lastSchoolCycle`.

## Attack only these
1. **The two hunks.** Does anything on merged main still read `lastSchoolCycle`, `schoolPressureWeight`, `publicSchoolYearlyCostPerChild`, `privateSchoolQuality`, `privateSchoolHouseholds_`, `postTreasuryExpense_` or `postPublicSchools_` (all five dirs: phase*, utilities, scripts, lib, dashboard)? Does civic.56's openedCycle path still read and write as before?
2. **The every-Cycle path at C121.** updateMinorSchoolQuality_ and the school drift run every Cycle; the quarter (collectPrivateSchool_) only on quarter weeks. Walk C121 on live (no SchoolPath column on Household_Ledger yet, schoolPrivateBizIds self-armed at fire open, privateSchoolYearlyCost 13000): anything that throws, writes twice, or reads a column that is absent?
3. **Engine rules** (`.claude/rules/engine.md`): silent fallback, a hard-coded dial, a write outside its owner's path.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding. Write to `output/antigravity/2026-12-18-review-e396-schools-merge.md`.
