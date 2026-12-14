# agy brief — diff review, engine.400 crime record true-up (research-build, 2026-12-12)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet script (node test files under scripts/ that make no model call are fine). Write to `output/antigravity/2026-12-12-review-e400-diff.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-12-crime-record-true-up.md` (G1–G16, Design 1–7, the 18 line marks, Acceptance). Code: worktree `/root/GodWorld-e400`, branch `e400`; the diff is `git -C /root/GodWorld-e400 diff main...e400` (18 files). Rulings are settled, not to be argued: three kinds by the levels' shares, the total unchanged; fines disorder minor / property serious / violent grave; the 18 marks as listed.

## Attack only these

1. **`crimeAddCitizenIncident_` (phase03-population/updateCrimeMetrics.js).** Does it move every copy of the week that a later reader sees — and nothing it should not? Find a reader after Phase 5-Conduct (Phase 5-Judicial, Phase 8 Neighborhood_Map, Phase 10 packet / census / exports, the queued Crime_Metrics row) that still reads a stale number. Is "reported never lowered, at most +1 when not cleared" right in every case?
2. **`crimeKindSplit_` / `crimeKindShares_`.** Breaking input: a count and carry where the kinds do not sum to the count, a carry that drifts without bound, the reported kinds exceeding the full kinds, or the cap throw firing on real inputs.
3. **The conduct wiring (phase05-citizens/runConductEngine.js `conductCountCrime_`).** Guards: custody, health state, arrested this Cycle, open case. Does the clearance draw take anything from the shared `ctx.rng` stream? Does a cleared citizen reach Phase 5-Judicial as a normal patrol arrest would (receipt fields, Status / StatusStartCycle, case id)? What happens in the second entry point (godWorldEngine2.js ~:2485)?
4. **The court (phase05-citizens/judicialLifecycle.js `cityCourtRevenue_` / `cityCourtNote_`).** Money by kind; the note still starting "<N> cleared" for scripts/beatSliceKit.js; `skipped` vs `unavailable`.
5. **The census column (utilities/careJusticeAccounting.js `ModelShortBy`, phase10-persistence/buildCyclePacket.js header ensure).** Can the ensure write a header on a tab whose 22 headers do not all match? Does the column break the equal-compare / skip path, the validator, or a reader that indexes the census by position?
6. **The crime tab (utilities/ensureCrimeMetrics.js).** 24 columns; blank, not 8 / 0.35, for a missing response time / clearance — does any reader treat '' as 0 and change behavior? Did removing the six helpers strand a caller anywhere (phase*, utilities, scripts, lib, dashboard, world-view)?
7. Anything else wrong at the line: trick code, weakened asserts, silent fallbacks.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
