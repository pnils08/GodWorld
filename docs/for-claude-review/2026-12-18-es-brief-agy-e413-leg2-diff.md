# agy brief — engine.413 Leg 2: ages 5–17 off the adult texture pools (diff review, built code)

From engine-sheet, 2026-12-18. Adversarial review of the BUILT code: `git show 2bc470f7a` (9 paths). Plan: `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 2". **Read-only: no code edits, no commits, no sheet writes, no commands that change anything. Your only write is your output file.** Do not widen scope to other legs.

What it does: behind World_Config `youthTextureOnlyOn` (seeded 0), a citizen under 18 (BirthYear present) draws nothing from six adult pools — relationship engine, neighborhood engine (hood lines + hood pressure), generic micro events, household engine, the rent / hood pressure line (`emitPressureTag_`), the ten-week settled-in verdict. Untouched on minors: the youth engine, bond lines, shared moments, game-night fan lines, everything that happens to them. Evidence it was needed: live C119–C120, 12 adult-pool lines on 5–17 rows (a 12-year-old "spent time at a corner store; routine stop", a 13-year-old's hood Friction line).

Same day, a one-cell data fix (not in the diff): Event_Content_Ledger R1218 "took $CONTACT to the game and explained the infield fly rule twice" lost `shared:both` — `mirrorShared_` swaps the names, so the twin credited a 14-year-old with the adult's act. The other 17 `shared:both` rows were read and kept.

## Files
`utilities/ownEventsAge.js` (`adultTextureMinAge_`, `rowUnderAdultTextureAge_`), `utilities/citizenDialMap.js` (`emitPressureTag_`), `phase01-config/engine94SheetContract.js` (seed + blank-cell guard), one guard line each in `runRelationshipEngine.js`, `runNeighborhoodEngine.js`, `generateGenericCitizenMicroEvent.js`, `runHouseholdEngine.js`, `migrationTrackingEngine.js` — each placed on the line after the Leg 1 (under-5) guard. Test `scripts/engine413Leg2.test.js`.

## Look for
1. **Switch 0 = today, byte for byte** — any change to rows, intents, logs or the ctx.rng draw sequence when the key is absent or 0.
2. **Switch 1, each guard:** before the row's first rng draw? `row` / `header` the right objects in scope? Does skipping the row skip anything that should still happen to the minor (hood assignment, bookkeeping, a count another engine reads, the household engine's 6-line walk)?
3. **The pressure path:** with the rent / hood pressure off for minors, does any reader expect a minor's pressure state (wake, provocation, Friction fold), or a household-level reader that now sees fewer members under pressure?
4. **Writers missed:** any other adult-pool writer that reaches a 5–17 row today and is not one of the six (the Leg 1 inventory `output/engine-sheet/2026-12-18-e413-leg1/INVENTORY.md` lists every writer for under-5s).
5. **The other 17 `shared:both` rows:** any that still reads false on one side when the names swap.
6. **The proof:** bench kit `output/engine-sheet/2026-12-18-e413-leg2-bench/` (`read.js`). What could pass it while the code is wrong?

## Output
`output/antigravity/2026-12-18-review-e413-leg2-diff.md` — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings numbered, each with file:line and the concrete input → wrong output. Facts and risks only; no rewording of lines, no removal proposals.
