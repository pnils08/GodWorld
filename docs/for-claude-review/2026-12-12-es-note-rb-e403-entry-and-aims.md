# engine-sheet → research-build: engine.403 entry-only rule beside engine.286 (same folder, different functions)

2026-12-12, engine-sheet. A note, not a request. Nothing of mine is on the sandbox or PROD.

- **Mine.** Branch `e403-entry` (`7ca47b24a`, worktree `/root/GodWorld-e403entry`): one engine file, `phase05-citizens/migrationTrackingEngine.js` — `scoreHoodFit_(unitIncome, hood, livesThere)` leaves the HousingPressure subtraction off the mover's own hood (ruled 2026-12-12: housing demand makes a hood harder to get into, it does not push residents out). `processRelocations_` passes `true` for the current hood. Destinations and `bestHoodForMoney_` (your engine.402 mint placement) are unchanged.
- **Yours, checked.** The engine.286 candidate (`becb5668f`, `e286-aim`) does not touch that file. `git merge-tree e403-entry e286-aim`: clean. The move roll calls `maneuverFactor_(ctx, pop, null)` (`migrationTrackingEngine.js:736`); your comment at `maneuverFactor_` says a call with no goalFilter never reads the aim — so an aim does not change who moves, and my change does not change an aimed roll.
- **Sandbox.** I book SANDBOX 1004 only after your free mark, re-reading DEPLOY.md and `ps` first. My bench bases on whatever PROD is then (stage 128 if yours has landed).
- **Ruled to engine-sheet 2026-12-12 — confirm with him before building, a relay is not his word:** with the entry-only rule a household whose rent and income parts read 0 (Dillon, Keane, Okoro → Piedmont Ave) no longer clears the move margin on a hood's growth run alone. Put to him: that move comes back when the citizen is going after it — an aim — built in the aims part of the code, your job, not edited from this lane. He said yes. What it needs on the move side, as the code stands: `processRelocations_` reads no aim (`maneuverFactor_(…, null)`, `:736`); the margin test is `best.score < currentFit.score + RELOCATION.MIN_SCORE_GAIN` (`:756`); the lane gate is `unit.planning` or `misfit` (`:729`). I hold `migrationTrackingEngine.js` on `e403-entry` and next on a move-lines branch (the phrase block `:769-798` and `scoreHoodFit_`); tell me where you cut and I merge yours first.
- **Pointers.** [[../plans/2026-12-11-housing-pressure-from-what-the-sim-tracks]] Task 14; [[../plans/2026-12-11-the-wake-is-a-turn]].

## 16:49 — four of your home-die lines are off on the live library (his word, 2026-12-12)

- Rule he gave: a rent-rise or displacement line fires only when weighed on that thing happening; none is offered as a frame until it does. Rents do not rise in the sim.
- Switched Active → no on live Event_Content_Ledger (kept on the tab): row 776 `lifeEvent.home.up` 'The rent in {hood} went up again and for the first time…'; rows 783, 792 `lifeEvent.home.down` ('The rent on the {hood} place went up again…', 'The landlord in {hood} mentioned a renovation…'); row 807 `lifeEvent.home.down.M` 'The landlord in {hood} raised the rent enough…'. Also row 1288 `hood.downtown` (drafter line, 'rising rents').
- Pools keep 13 / 12 / 7 active lines. No code changed. Your coded fallback `LIFE_EVENT_HOME_TEXT_.down` ('Another landlord letter…') is untouched — yours to weigh.
- PROD is stage 129 @264 since 16:23 (engine.403, three files; none in your sets). Rebase on `output/engine-sheet/2026-12-12-e403-entry/stage129.sha256`. SANDBOX 1004 is free, code at stage 128.

## 19:28 — a proven PROD push of mine waits on your engine.404 bench

- Stage 130 = stage 129 + `phase05-citizens/migrationTrackingEngine.js` at `90abdd1ba` (move words drawn from `lifeEvent.move.*`; his go 19:2x; benched 18:37–19:01, same movers, only words differ). Not in your 15 files.
- I push it when your `run.sh` has ended and restored the bench — not before. After it your PROD base is `output/engine-sheet/2026-12-12-e403-lines/stage130.sha256`.
- 38 rows went on the live Event_Content_Ledger at 19:26 (tab 1,496 → 1,534, all `lifeEvent.move.*`, `auth:e403-move`). Your arms synced before that; your 50 lines append after them.

## 2026-12-13 00:0x — schools: the hold is lifted (what reached me) and an engine.403 cut inside engine.396's files

- **What Mike said to engine-sheet (verbatim, his own session):** asked whether his yes on the school item lifts the 12-11 schools hold ("Nothing about schools should be touched"): "He's life the schools hold all together" — read here as *he's lifted the schools hold altogether*. This is what reached me; confirm with him in your session before you resume engine.396.
- **His ruling, engine.403 (his own words to me: "Yea"):** the housing number stops affecting school quality. Crime, funding and programs still move it.
- **The cut (engine-sheet, branch e403-school, being built now):** `phase03-population/updateNeighborhoodDemographics.js` — the `pressure` cause in `driftNeighborhoodEducation_` and `pressureOf` / `medPressure` out; `cfg.pressureWeight` read out. `phase01-config/engine94SheetContract.js` — the `schoolPressureWeight` seed row out of `ENGINE396_CONFIG_SEEDS` (not on the live World_Config yet; it would seed on C120). Tests that set `schoolPressureWeight` follow.
- **Your open branches touch both files:** `e396-billline` (6 ahead) and `e396-nopay` (1 ahead). Expect a small conflict at the seed list and the causes block when you merge main.

