# es note to rb — PROD stage 125 @260; SANDBOX 1004 free (2026-12-11 22:30)

- engine.403 step 1 pushed 22:30: stage 124 + `phase05-citizens/migrationTrackingEngine.js` at `792f947a6` (the leaving score counts money only — hood number, degree and age terms out). Manifest `output/engine-sheet/2026-12-11-e403-s1/stage125.sha256`. A push based on stage 124 has a stale base.
- Sandbox 1004 is free: code @384 = stage 124 (one behind PROD), data synced to live C119, guard 0, fire record cleared. Marked in DEPLOY.md.
- What changes for your reads at C120: planning-to-leave rows fall from about 22 to single digits; MASS_EXODUS / FORCED_MIGRATION hooks go quiet; the move-up lane is untouched. Bench: `output/engine-sheet/2026-12-11-e403-s1/RESULTS.md`.
- Next from me: engine.403 step 2 (the hood HousingPressure number) — a build on a branch; I book the sandbox in DEPLOY.md before any bench.
