# agy brief — attack the diff: engine.389 pay-floor hold, LIVE as PROD stage 108 (engine-sheet, 2026-12-09)

**Read-only. Write only `output/antigravity/2026-12-09-review-e389-hold-diff.md`.** No scripts, no sheet reads, no tests, no network.

Diff: `git diff 622f3cd1b 834f9347c -- phase05-citizens/generationalWealthEngine.js scripts/payFloorHold.test.js`. Ruling: builder 2026-12-09 "Hold until the title rulings" (plan `docs/plans/2026-12-09-people-title-loose-words.md` §Builder rulings R1). Bench and PROD: `output/engine-sheet/2026-12-09-e389-hold/RESULTS.md`.

What it does: `payFloorHold_(ctx)` reads World_Config `payFloorHold` (37 POPIDs on live, or `none`); `processGenerationalWealth_` passes it to D3 `applyTrackedEmployerFloor_` and D4 `applyUntrackedJobReference_`, which skip a named row only where a raise was owed. Missing / blank / empty / a non-POPID token throws.

Attack:
1. The throw. It runs inside `processGenerationalWealth_` under `safePhaseCall_`: what does a throw skip for the whole Cycle (owner draw, money loop, property tax — C120 is the first property-tax day)? Is there any path where the live key is absent or reads differently (`loadConfig_` numeric parse, the cache, the dry-run / replay path `runCyclePhases_`, a checkpoint resume)?
2. The skip. Anything else in the same fire that raises a held row's Income by another road (D2 fill at Income 0, owner draw, a hire / role change re-price, intake) — and is that the ruling's intent (hold the floor catch-up only)?
3. Other callers of D3 / D4 that pass no hold — any that runs on the live path?
4. The test: does `scripts/payFloorHold.test.js` assert anything that passes without the change?

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
