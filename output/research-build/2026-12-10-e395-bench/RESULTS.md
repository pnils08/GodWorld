# engine.395 bench — RESULTS (2026-12-10, research-build)

SANDBOX 1004. Each arm from a fresh live sync (C119) + feed seed + the 179 approved chaos lines on the bench Event_Content_Ledger (read back exact, rows 1318–1496, loader skipped 1 → 1, every pool exact). (a) PROD stage 115 C120: PASS, 265 s. (b) stage 115 + 8 files at `9e8a19b7b` C120: checkpointed at the commit boundary at 193 s and resumed (engine.95 — the two Engine_Errors rows are the checkpoint / resume notes, not faults); (b2) C121 on (b)'s C120: PASS, 286 s. Final sync back to live C119. `read.js`:

| # | Result |
|---|---|
| P1 | (a) 2 chaos life lines, old shape. (b) 1, (b2) 1 — each an approved line of its pool ("missed the bus connection while the sweeper held the lane…", "handed cash across the window…"), tag `…|chaosOutcome:<o>` |
| P2 | (b2) 1 scene on Chaos_Cars, an approved one ("Neighbors watch from stoops as the walk to a waiting cruiser…") |
| P3 | (a) the one chaos row SAFETY. (b2) the hood arrest → SAFETY / civic, ` · drawn` (no citizen target), one row per hood per desk |
| P4 | 0 approved chaos lines on non-chaos rows |
| P6 | carry: C120 `chaosLastHits` null (no scene hit that Cycle — by design); C121 `{"c":121,"hits":["Jack London|arrested"]}` |
| P7 | no repeat drawn (organic) |
| P8 | 0 parking tickets drawn |
| P9 | 0 fault rows (Engine_Errors 10 → 12 = the checkpoint + resume notes only) |

Organic coverage was thin (the draw hit train, sweeper, inspector, fire, cop, PG&E, ambulance; one scene). The map lines, the ship at both ends, the block party, "again", store errors and the loader are proven through the real functions in `scripts/engine395ChaosDesk.test.js` (35/35); the wake pin and the safety reader in `lib/wakePerception.test.js` and the dial suite.
