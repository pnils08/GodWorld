# engine.375 draft bench — a business's week on its own row (research-build, 2026-12-11)

SANDBOX 1004. Base = PROD stage 123; candidate = stage 123 + `phase05-citizens/applyBusinessDynamics.js` at `87a11470a` (DRAFT Factors cell, not approved). Both pull-backs byte-identical. Each C120 arm from a fresh live sync (C119), no plant.

| Arm | Code | Fire | Result |
|---|---|---|---|
| a | PROD 123 | C120 PASS | 0 new Engine_Errors |
| b | cand | C120 PASS | 0 new Engine_Errors |

a-post vs b-post: 83 tabs identical, 5 equal but time stamps; different: Business_Ledger (the new `Factors` header + 292 filled cells; the nine existing columns equal on all 292 rows — revenue and growth unchanged), World_Config lastRun, Riley_Digest event timestamp, Story_Hook_Deck HookIds, Simulation_Ledger 7 CitizenBio cells that already differed pre-fire (live drift). Business_Archive: no business closed at C120, so the archive copy of Factors was not exercised (no unit test either — owed before PROD).

Cells (`logs/samples.out`): 292 filled, 70–207 chars (median 115); 285 carry tax day (C120 is a tax day), 47 food/retail rows carry the spot card; the parts shown sum to each row's growth change (checked by hand on five: Romano's, Nino's, KONO Hardware, Anthropic, Estuary Power & Gas). No game-week or chaos part this Cycle. After the bench: 'Disrupted this week.' dropped (`d9b7ecfa7`) — the disruption part already names it.

Final: bench data synced to live C119, fire record C120 cleared, guard 0; bench code restored to stage 123.
