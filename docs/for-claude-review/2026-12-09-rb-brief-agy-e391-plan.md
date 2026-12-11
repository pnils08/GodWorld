# agy brief — plan review, engine.391 who the night sees (research-build, 2026-12-09)

**Read-only. Do not edit any file. Do not run any cron, wake, clasp or sheet-writing script. Write to `output/antigravity/2026-12-09-review-e391-plan.md`.**

Plan: `docs/plans/2026-12-09-who-the-night-sees.md` (read §Design D1–D4 and the World_Config table). Source review: `docs/research/2026-12-09-grok-fame-system.md`. Nothing is built yet. Attack the design before the build starts.

## Attack these

1. **Neutral = PROD, byte for byte.** The plan claims that with `famousFameTilt 0`, `famousPilotWeight 0`, `famousCountMode ladder` and `scandalBaseChance 0`, the night draws and the random stream match PROD (`phase07-evening-media/buildEveningFamous.js:392-415`, `utilities/utilityFunctions.js:37-51`). Find any rng draw the new code would add or move at neutral, including the FameScore lookup, the pilot add, a new phase call, or helper re-ordering in `culturalLedger.js:619-629`.
2. **The weighted draw.** Weight = `1 + tilt × FameScore/100`, looked up by POPID (`culturalTargetIdxByPop_`), else by exact name, else 0. Which entries in the pool have no POPID and a name that differs from their cultural row (`culturalSightingBuckets_` `:46-96`, the fame-bar add `:225-248`, legends `:185-201`)? What do they get, and does it matter?
3. **Pilots.** Airing pilots come from `S.undockedPilots` (`phase02-world-state/loadEventContentLedger.js:383-560`). Rank comes from `S.undockedBoard` (points, then totals, then POPID). Check: is that the board's real order after `undockedGamePointsFrom` K (the K branch adds a rise tiebreak)? Can a pilot's cultural row, minted on a sighting with role `UNDOCKED pilot`, ever land in a bucket (`classifyRole`, `culturalLedger.js:361-413`; the bucket fallback at `buildEveningFamous.js:77`)?
4. **The count.** Hot streak is `S.sportsWeek[club].hotCold === 'hot'` (`utilities/sportsWeekRecord.js:473-482`). A booming hood is `S.neighborhoodTrajectory[hood]`, trajectory growth with momentum ≥ 8 (`phase05-citizens/neighborhoodTrajectoryEngine.js`). Are both set before `Phase7-Famous` on both entry points (`phase01-config/godWorldEngine2.js:842`, `:2568`), including a checkpoint resume (engine.95)? Check that the field names and shapes are the ones the plan names.
5. **Scandal facts.** The plan reads this Cycle's lines from the citizen's `LifeHistory` cell on `ctx.ledger`: graded `*-Integrity-Down-*`, `Setback`, `Transgression-*`. It also reads a new `S.hardLightPops` from `processAdvancementIntake.js:482`. Find:
   - fact lines that never reach the cell (written only to `LifeHistory_Log`);
   - lines whose stamp does not resolve to a Cycle;
   - Setback or Transgression lines written after Phase 7;
   - casino Setback text without a bracketed tag (`casinoLedgerEngine.js:1119-1122`).
6. **Scandal write path.** The line goes on the cell plus a `LifeHistory_Log` append (the `appendBondLifeLine_` pattern, `bondEngine.js:2177`). The tag is `Scandal-Composure-Down-M` (`utilities/citizenDialMap.js:350-372`). Does a Phase-7 cell line fold into the dials the same Cycle (Phase 9 compressor), or next Cycle? Does any reader (wake milestone, Lives desk, auditor, offender scan for bare kinds) mis-handle a new `Scandal-` kind?
7. **Fame term.** A new `scandal` term on the accumulator (`culturalLedger.js:173-191`, flush `:228-276`). Does anything else construct or sum those entries, such as `culturalFamePendingFinal_` or tests?
8. **Helpers after flush (D4).** Trend, spread and tier move from direct writes in Phase 7 to cell intents after the flush. Check whether anything reads those cells in between, within the same Cycle (`recordMediaLedger.js`, Phase 10 order `godWorldEngine2.js:949-971`). Check whether moving them off `docs/engine/SHEETS_MANIFEST.md` §9 breaks the pre-commit direct-write check.
9. **Calibration.** About 55 eligible a week (C118/C119 `output/beats/LifeHistory_Log.jsonl`). Base 0.004 × weights 1/3/3 × integrity ×3/×0.3 × outabout ×0.75/×1.5 gives about one a month. Recompute it, and say whether lapse lines cluster on low-integrity citizens enough to skew it.
10. Anything in the plan the code contradicts.

Each finding: file:line, the breaking input, and whether it changes what a citizen lives or only a number on a tab. Verdict SHIP / SHIP-WITH-FIXES / HOLD. Mark anything you did not open as unverified.
