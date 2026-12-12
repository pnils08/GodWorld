# engine.394 Task 4 bench — the feed form says what the engine does (research-build, 2026-12-11)

SANDBOX 1004. Base = PROD stage 122 (`bench-pushed-base.sha256`, pull-back byte-identical); candidate = stage 122 + 3 files at `cb457dd0f` (`bench-pushed-cand.sha256`, pull-back byte-identical): `utilities/setupSportsFeedValidation.js` (HEADER_NOTES text, one comment), comment lines in `phase02-world-state/applySportsSeason.js` and `phase02-world-state/updateTransitMetrics.js`. Each C120 arm from a fresh live sync (C119), feeds seeded, no plant.

| Arm | Code | Fire | Result |
|---|---|---|---|
| a | PROD 122 | C120 PASS 188 s | 0 new Engine_Errors |
| b | cand | C120 PASS 186 s | 0 new Engine_Errors |

a-post vs b-post (`logs/tabdiff-a-post-vs-b-post.json`): 84 tabs identical, 5 equal but for time stamps, 4 different — World_Config lastRun; Riley_Digest WorldEvents (one event timestamp); Story_Hook_Deck HookId (64, ids only); Simulation_Ledger LastUpdated (1,072) and CitizenBio (41). The 41 CitizenBio cells already differed in the pre-fire snapshots (a-pre vs b-pre: 41 cells, CitizenBio only; all 41 post diffs among them) — live bios changed between the two syncs (17:28 and 17:38), not the fire. The candidate moves nothing in a Cycle.

Notes (`notes-proof.js` / `.out`): the setup run against a stand-in sheet with the live 19 feed headers writes 19 notes; 7 change, 12 unchanged. The live tab's notes change only when the feed setup is run from the sheet menu.

PROD: stage 123 @258, 2026-12-11 17:51 CST (`prod-push.sh`, `logs/prod-push.log`; staged tree = arm b's manifest; PROD pull-back byte-identical to `stage123.sha256`). Main fast-forwarded to `7370e3476` (the three files equal `cb457dd0f`).

Final: bench data synced to live C119, fire record C120 cleared, guard 0; bench code = candidate = PROD stage 123.
