# engine.374 bench — weather by neighborhood (SANDBOX 1004, 2026-12-17 13:58–14:35, research-build)

a = PROD stage 161; b = stage 161 + the branch's own diff in 5 engine files (d012acd1f..a51560c39). Each arm one live sync + C121; b also C122 on its own state.

**READ PASS.**
- Pre snapshots a/b identical (tabdiff a-c121-pre b-c121-pre: 0 DIFFERENT) — no input confound.
- Cycle_Weather identical a/b (C121 mild 56°F, front clear). C122 (b) mild 64°F.
- Neighborhood_Weather only in b: 22 rows C121, 44 after C122, 0 duplicate (cycle, hood) keys — including through b's C121 checkpoint + resume.
- World_Config: +22 rows in b (hoodWxFogReach, hoodWxOwnSpread, hoodWxLow_/High_ × 10 zones); otherwise only lastRun / popIdHighWater.
- Engine_Errors: 0 new failures; b's 2 rows are engine.95 checkpoint + resume notes (b's C121 crossed the time split, a's did not; resumed RESUMED C121 after 265 s).
- C121 every hood mild (zones 52–58°F vs city 56); C122 every hood mild ×2 (streak carried), 61–67°F vs city 64.

**Why 32 tabs differ (a no-change bench differs in 7):** ctx.rng draw count is unchanged (engine374HoodWeather T1 compares old/new draw counts over a chained run); ctx.rngFor builds an independent stream (utilities/cycleModes.js:209). Phase 2–3 outputs are identical a/b: Cycle_Weather, Transit_Metrics, Crime_Metrics, City_Treasury, Business_Ledger, Neighborhood_Demographics, WorldEvents_V3_Ledger. The split starts at the citizen phases: hood temps now differ from the city by up to ±4°F (Rockridge 52 vs 56), which changes the Phase 4 micro-event pool (generateGenericCitizenMicroEvent.js:604-612, cool/warm pocket at |gap| ≥ 4) and so every later pick. Neighborhood_Map moves follow from the Phase 5–8 writers. This is the accepted side effect (plan F2).

**Not proven on the bench:** both weeks were all-mild — fog, a held fog, and a fog week's hood rows rest on the unit tests only.

**Left for a later commit (outside the five benched files):** the "temp gap ≥4°F only at heat-front extremes" comments at phase04-events/generateGenericCitizenMicroEvent.js:599-602 and phase05-citizens/generateCitizensEvents.js:2266-2268 are now false; generateCitizensEvents.js:2272-2274 computes dTemp and never uses it.
