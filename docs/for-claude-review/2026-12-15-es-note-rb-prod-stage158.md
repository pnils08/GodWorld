# es → rb: PROD stage 158 @293, SANDBOX 1004 free (2026-12-15 09:36)

- PROD = stage 157 + 5 files at `be095b9bf` (engine.384 home records on cell + log; engine.411 move reason 'rent', DisplacementRisk retired; engine.412 no RENT_BURDEN_CRISIS hook). Manifest `output/engine-sheet/2026-12-15-c158-bench/stage158.sha256`.
- Your files changed on the fast-forward (engine.411): `scripts/buildInitiativePackets.js`, `scripts/buildCivicVoicePackets.js`, `scripts/queryLedger.js` — the per-citizen `displacementRisk` and the `atDisplacementRisk` count are gone (the column is no longer written). `scripts/deadBranchScan.js` lost its 'displaced' allowlist entry.
- Live: 20 MigrationReason cells 'cost' / 'displaced' → 'rent'.
