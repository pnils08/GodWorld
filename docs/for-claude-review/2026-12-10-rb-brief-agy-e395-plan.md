# agy brief — plan review, engine.395 chaos reaches the right desk (research-build, 2026-12-10)

**Read-only. Do not edit any file. Do not run any cron, wake or sandbox script. Write to `output/antigravity/2026-12-10-review-e395-plan.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-10-chaos-reaches-the-right-desk.md`. Research + builder rulings + checks: `/root/GodWorld/docs/research/2026-12-10-grok-chaos-cars-story-seeds.md`. No code yet. The builder ruled the scopes and the cop car stay as built (do not argue them); his routing map is in the plan.

## Attack these

1. **Routing reaches the seat.** For each line of the map, trace a chaos ripple → `phase07-evening-media/buildContractSeeds.js` (grouping at ~:596, domain :100, desk :116-122) → Story_Seed_Deck → `scripts/seedRecord.js` routes (:24-40) and every slice that reads the deck (business slice desk filter `buildEconomicSlice.js:258`, Lives citizens-on-seeds, neighborhood). Which map lines would land on no seat with the plan as written? What must change in the routes?
2. **Mood gates.** `finalizeCycleState.js` `compactContractSeeds_` / `compactStorySeeds_` (:840-880) and `applyCityDynamics.js` (:216-218, :1198-1223): what does a new Domain value (HEALTH, TRANSIT, ECONOMIC, COMMUNITY on a chaos row) do to next Cycle's mood? Is Task 4 (drop chaos from the engine-list carry) safe — does anything else read those carried chaos entries (`applyCityDynamics`, the neighborhood writer's event pull, the digest seed count)?
3. **Grouping.** Splitting one `chaos-event` row per hood into one per desk: row counts per seat vs `MAX_SEEDS` (10), the dedupe and the 25% name cap (~:746), the class bar (magnitude 0.05).
4. **Task 2:** is there a reliable marker on the car's own life line (tag / source written in `chaosCarsEngine.js` citizen writeback ~:442-816) for the line picker to match? Name it.
5. **Task 3:** the ship (`:1135-1149`), the ice-cream outcome in `utilities/chaosCarsConfig.js`, and where a prior-week hit for the "again" test is actually held (residual store `:651-679`, Chaos_Cars tab, carry). Which is cheapest and true?
6. **Task 4/5:** `updateCrimeMetrics.js:168`, `bondEngine.js:409` — reading last Cycle's carry instead: does any test or reader depend on the count being 0? `cron-civic-run.js:738` — what should an error do on that path (cron, not engine)?
7. Anything the plan gets wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
