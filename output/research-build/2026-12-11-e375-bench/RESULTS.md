# engine.375 draft bench — a business's week on its own row (research-build, 2026-12-11)

SANDBOX 1004. Base = PROD stage 123; candidate = stage 123 + `phase05-citizens/applyBusinessDynamics.js` at `87a11470a` (DRAFT Factors cell, not approved). Both pull-backs byte-identical. Each C120 arm from a fresh live sync (C119), no plant.

| Arm | Code | Fire | Result |
|---|---|---|---|
| a | PROD 123 | C120 PASS | 0 new Engine_Errors |
| b | cand | C120 PASS | 0 new Engine_Errors |

a-post vs b-post: 83 tabs identical, 5 equal but time stamps; different: Business_Ledger (the new `Factors` header + 292 filled cells; the nine existing columns equal on all 292 rows — revenue and growth unchanged), World_Config lastRun, Riley_Digest event timestamp, Story_Hook_Deck HookIds, Simulation_Ledger 7 CitizenBio cells that already differed pre-fire (live drift). Business_Archive: no business closed at C120, so the archive copy of Factors was not exercised (no unit test either — owed before PROD).

Cells (`logs/samples.out`): 292 filled, 70–207 chars (median 115); 285 carry tax day (C120 is a tax day), 47 food/retail rows carry the spot card; the parts shown sum to each row's growth change (checked by hand on five: Romano's, Nino's, KONO Hardware, Anthropic, Estuary Power & Gas). No game-week or chaos part this Cycle. After the bench: 'Disrupted this week.' dropped (`d9b7ecfa7`) — the disruption part already names it.

Final: bench data synced to live C119, fire record C120 cleared, guard 0; bench code restored to stage 123.

## Final candidate `94bbce781` (approved cell, archive tests) — 2026-12-11 20:58–21:16

The 20:36 run (a2/b2) is void: booked over engine-sheet's live engine.403 bench; a2's post snapshot read an emptied sheet, b2 stopped before firing. Clean rerun a3 (stage 123) / b3 (candidate), each from a fresh live sync, engine-sheet off the sandbox: both C120 PASS, 0 new Engine_Errors. a3-post vs b3-post: Business_Ledger's nine columns equal on all 292 rows (blank-padded), 292 Factors cells, none with the dropped sentence. 13 other tabs differ by one row or one draw — all trace to one Undocked_Feed episode (Ricky Wilton, POP-00215, `undocked-pop00215-Y3C15-e2`) written on live between the two syncs (a3-pre vs b3-pre differ in that tab only): his life line and ledger row, one casino bet's reference, and the seeded evening-famous sighting (Benji Dillon vs Isley Kelley → Cultural_Ledger, Media_Ledger, Ripple_Ledger, Story_Seed_Deck, Carry_Forward_Store, Content_Telemetry, Riley_Digest). The candidate's only engine change since the clean 19:13 run is the dropped string.

PROD: stage 124 @259, 2026-12-11 21:17 CST (`prod-push.sh`, `logs/prod-push.log`; staged tree = b3's manifest; pull-back byte-identical to `stage124.sha256`). Main: e375 fast-forwarded (`97768f81e`), then the two readers (Tasks 4a, 4c).

Final: bench data synced to live C119, fire record C120 cleared, guard 0; bench code restored to stage 123 (one behind PROD; the next push bases on stage 124).
