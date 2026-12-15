# engine.402 bench — a new player arrives at his salary (research-build, 2026-12-11)

SANDBOX 1004. Base = PROD stage 120 (`bench-pushed-base.sha256`); candidate = stage 120 + 2 files at `53c0372bf` (`bench-pushed-cand.sha256`, pull-back byte-identical). Each C120 arm from a fresh live sync (C119). Plant: one Advancement_Intake1 row — Leo Valdez, "Catcher, Oakland A's", Tier 4, GAME, BirthYear 2016 (2042 card: age 26), Neighborhood blank.

| Arm | Code | Plant | Fire | Result |
|---|---|---|---|---|
| a | PROD | Valdez | C120 PASS 179 s, 0 new Engine_Errors | held: "waiting — needs Neighborhood (C120)", not minted |
| b | cand | Valdez | C120 PASS 173 s, 0 new | minted POP-01261: Income 28,500,000 (As_Roster), Chinatown, A's (BIZ-00005), Tier 4, GAME; log "Income 28500000 from As_Roster; placed in Chinatown by salary." Solo household HH-0120-F010, rented, Chinatown, $1,980 (the engine.73 solo door's roll, same Cycle) |
| c | cand | — (b's state) | C121 PASS 149 s, 0 new | still Chinatown; WealthLevel 8 (NetWorth 1,123,819); his hood fit 0.000, best other admitted Rockridge 0.625, move bar 1.500 → no hood clears it |
| d | cand | none | C120 PASS, 0 new | control vs a: Simulation_Ledger equal but LastUpdated; differences only lastRun, digest event timestamps, HookIds, one Cultural_Ledger id hash, and Valdez's held intake row (a only) |

Placement check (`check.js b c`): mint NetWorth 984,000 (seed Leo|Valdez|POP-01261, age 26, stage mid) → WealthLevel band 7; admitted at 7 on the pre-fire map: Chinatown 0.00 best (steady, pressure 0), Piedmont Ave −0.50, West Oakland −0.63, Rockridge −0.88, … → Chinatown = MATCH. Lake Merritt (band 8–12) is not admitted at 7. The row's NetWorth after the Cycle (1,054,987) is a week's money later.

a vs b differ in 25 tabs: one extra ledger row shifts every later draw (19 moves, NetWorth on 959 rows, dials); arm d shows the code alone changes nothing.

Final: bench data synced to live C119, fire records cleared, guard 0; bench code = candidate @360 (base was @359).
