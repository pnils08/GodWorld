# agy brief — civic.52 plan review (engine-sheet, 2026-12-07)

Adversarial review of a PLAN before the build. Read-only. Write your review to `output/antigravity/2026-12-07-review-civic52-plan.md`.

**Plan:** `docs/plans/2026-12-07-city-hall-before-the-fire.md` (read it whole).
**Code:** the civic chain script in `scripts/` (cron-civic-run.js: runChain ~:4739, runTick ~:5231, shouldLaunchChain ~:4944, engineInputsMissing ~:4973, engineFireInfo ~:4989, refreshWeekState ~:5001, decideApply ~:5091, moveWeekForClose ~:3673, directiveMaterial ~:1474, runPrep ~:539), `scripts/civicFloor.js`, `scripts/applyTrackerUpdates.js` (~:183-360), `scripts/runCycle.js` STEPS, `phase05-citizens/civicInitiativeEngine.js` (~:4122-4131, ~:3602-3640), `phase05-citizens/updateCivicApprovalRatings.js` (~:685-690), readers named in plan Task 4. Read only; run nothing.

**The claim to attack:** chain cK (reads Cycle K's results) can move from "right after fire K" to "end of week K, before fire K+1" with its K label and every stamp it writes unchanged, and NO engine (phase*/utilities/lib) change, because the engine already expects chain K's writes at fire K+1.

Find:
1. Any place (engine or Node) whose correctness depends on chain cK running within hours of fire K — the cutoff clock, the tick's week state (`detectCycle` flips to K+1 at fire K+1's Step 5), the hourly tracker refresh, `buildInitiativePackets` (Step 5.7 reads C-1), `compactCycleOutput` (Sun 22:30), the Sun 15:00 status line, `cityFeedWriter`, Supermemory doc ids, Reflection_Intake rows the engine reads.
2. Readers Task 4 missed (anything that reads `_c{current}` of a chain file during the week).
3. The fold change (Task 2): moves filed during week K (`moves_cK`) now fold at close cK; the C119 carry (fold_c119 folded moves_c118). Double-fold or orphan risk; the floor kept on its old week — does that collide with the close's week?
4. Task 1 guards (72 h after fire K by the Step 3 time; refuse after fire K+1) and Task 5's run-cycle gate: any way the fire gets stuck, or a hall runs after a fire.
5. Anything in Tasks 1–7 that is not needed for the goal.

Each finding: file:line, the failure scenario, severity. Verdict line: `**Verdict:** SHIP / SHIP-WITH-FIXES / HOLD`.
