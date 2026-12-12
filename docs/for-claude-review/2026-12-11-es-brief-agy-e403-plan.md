# agy brief — engine.403 plan read (engine-sheet, 2026-12-11)

Adversarial read of the PLAN. Read-only on code. Write findings to `output/antigravity/2026-12-12-review-e403-plan.md`.

Plan: `docs/plans/2026-12-11-housing-pressure-from-what-the-sim-tracks.md` — read §The picture and §The shape first. Code: `phase05-citizens/migrationTrackingEngine.js` (`assessDisplacementRisk_`, `updateMigrationIntent_`, `processRelocations_`), `phase05-citizens/neighborhoodTrajectoryEngine.js:180-300` (the only HousingPressure writer).

Questions:
1. Step 1: with the hood-number, degree and age terms out, is the intent step really rent-only (max score 5 vs the 8 / 5 bars; `ctx._unitBurden`)? Any path where a citizen with no household row, or income 0, is still flagged or now never can be? Name file:line.
2. Step 1: every reader of DisplacementRisk / MigrationIntent (phase*, utilities, lib, scripts, Event_Content_Ledger condition field `displacement`) — what changes for it when the score tops out at 5 and most rows read 0?
3. Step 2: phase order — the trajectory engine runs before the migration engine each Cycle (`godWorldEngine2.js` ~:353). How would it read last Cycles' cost moves (which store, which ctx field, carry-forward)? Any existing per-hood carry of moves (`relocationPressureDeltas`, `relocationNetFlow`, PREV_RELOC_FLOW_JSON) that already does this?
4. Step 2: with ~0 everywhere, what do the engine readers of HousingPressure do (destination score `-pressure/4`, settled-in verdict, Friction hood tag at `dialHoodPressureBar` 3, two rent-worry event lines, debt lean `max(0, press-7)` with missing = 5, school drift vs city median, QoL vs median, crisis channel z-score)? Any that divide by a zero spread, or flip behaviour when every hood is 0?
5. Is a 4-Cycle window on a tracked sample this small (0–12 movers per hood in 8 Cycles) going to swing a hood 0 → 10 on one household? Say what the data supports.
6. Anything in §The picture you can show is wrong from the live record or the code.

Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Every claim cited file:line.
