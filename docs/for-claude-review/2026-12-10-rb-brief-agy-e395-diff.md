# agy brief — built-diff review, engine.395 chaos reaches the right desk (research-build, 2026-12-10)

**Read-only. Do not edit any file. Do not run any cron, wake or sandbox script. Write to `output/antigravity/2026-12-10-review-e395-diff.md`.**

Plan (Tasks 1–7, your plan review and re-review folded): `/root/GodWorld/docs/plans/2026-12-10-chaos-reaches-the-right-desk.md`. Diff: worktree `/root/GodWorld-e395`, branch `e395`, `git -C /root/GodWorld-e395 diff 3f5ee409b b7c6f997c` (11 files). New suite: `node scripts/engine395ChaosDesk.test.js` in the worktree (26/26; node_modules linked). Lines the builder approved: `/root/GodWorld/output/research-build/2026-12-10-e395-lines/lines.json`; loader `.../apply.js` (not run with --apply).

## Attack these

1. **rng.** `chaosEclPick_` draws from `ctx.rng` inside `runChaosEvent_` and `chaosShipWorldEvent_`. Any path where the draw count differs between a fire and its replay (checkpoint / resume), or where an absent pool still draws? Anything that now runs with `ctx.rng` absent?
2. **The life line text.** `text` now comes from the pool for a citizen hit. Every reader of that text and of the Chaos_Cars row / LifeHistory_Log line: `writeCitizenEvent_`, the Chaos_Cars row, `lib/wakePerception.js:1225-1236` (the wake reads the chaos tab and the bracket line), `buildSafetySlice.js:124` (theft word scan), `buildWorldSummary.js` chaos table, `dumpChaosCascade.js`. Does anything parse the old `<Vehicle>: <outcome>.` shape?
3. **`payload.narrativeSeed` = the drawn scene.** Chaos_Cars col K, `applyStorySeeds.js` chaos seeds, `buildTransitSlice.js` / `buildSafetySlice.js` / the world summary — any reader that keys on the fixed authored text (dedupe, regex, equality with config)?
4. **Seed builder.** Cluster key + `chaosDesk`; `seedDomain` for chaos; `moodNegative`; ` · drawn` on `what`; the queued-intent read in `contractSeedCycleEvents_` — can a queued line double-count a sheet line, or land a line from another Cycle? Does `contractSeedPickCitizens_` hood fill now see the queued lines too (intended?) and does that change who fills non-chaos seeds?
5. **Carry and mood.** `compactStorySeeds_` drop; `compactContractSeeds_` SAFETY for moodNegative; `chaosLastHits` size on the carry blob (any size cap on the snapshot?).
6. **Removed reads.** `updateCrimeMetrics.js` storySeeds = [] and `bondEngine.js` source 2 removed — any test or diagnostic reading `diagnostics.sources` or `storySeedCount`?
7. **The ship ripple** at both ends: `targetScope: 'port'`, `targetIds: ['Port of Oakland']` → `otherEntities`; the leaving ripple's text is the world event's own description — does that line already reach a desk elsewhere (double)?
8. **Tests.** Does each new check fail on main's code? What wrong build still passes?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
