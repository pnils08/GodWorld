# agy brief — engine.381 plan: a move's logged line is the memory (engine-sheet, 2026-12-11)

Adversarial read of a PLAN (nothing built). Read-only. Write findings to `output/antigravity/2026-12-11-review-e381-plan.md`.

Inputs: plan `docs/plans/2026-12-11-a-move-is-the-memory.md`; code `phase05-citizens/migrationTrackingEngine.js` (risk ~:240-290, intent ~:400-440, units ~:650-680, lanes ~:740-760, reason ~:806-825, line/hook ~:838-880); `lib/wakePerception.js` (SALIENT_TAG :677, lifeTailPlain :691, weekLinesFrom :125, shownLifeOf :156); rulings `docs/research/2026-12-08-grok-housing-pressure.md` §Note; doctrine `docs/plans/2026-10-18-event-engines-move-dials.md` §14 + Task 7.

Questions:
1. Task 1: is `unit.income >= current.income x misfitRatio` the right reading of "earning enough to move up"? Does putting it above the displaced branch change who moves, where they go, or any ledger cell besides MigrationReason, the LifeHistory line/tag and the hook? Any reader of `reason` / the tag that breaks?
2. Task 3: with `Relocation-*` salient, can a move crowd a wedding/birth/death out of the three salient slots in a way that matters? Is there any other wake path (citizenVoice, personaProvider, discord-reflection, worker wake) that builds its life block another way and still drops the move?
3. The plan's facts: Elle Lilo POP-00177 (C116 Jack London -> Lake Merritt, logged as cost), "22 planning units, 0 clear the bar at C119", "46 / 19 / 8" move lines since C112. Check against `output/simulation_ledger_snapshot.jsonl`, `output/beats/Neighborhood_Map.jsonl`, `output/beats/Household_Ledger.jsonl`.
4. The two drafted phrases (plan §Open calls 1): do either break the engine.299 income-fit doctrine (no priced-out / displacement premise)? Are they true for a planner whose risk came from hood pressure + schooling + age, with no rent burden?
5. Anything the plan misses.

Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Every claim cited file:line.
