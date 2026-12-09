# engine.389 hold — bench and PROD record (engine-sheet, 2026-12-09)

Builder ruling 2026-12-09 on G-EC56: "Hold until the title rulings" — the 37 whose CareerStage went retired → senior on 12-08 stay at their pay until the job-title fields are ruled.

| Step | Result | File |
|---|---|---|
| Code | `payFloorHold_` + a hold argument on D3 / D4 (`phase05-citizens/generationalWealthEngine.js`, branch `e389-hold` 834f9347c); `scripts/payFloorHold.test.js` 14/14; careerStage 84, hospitalIncomePersistence 82, retirementEventPath 13, hoodIncome 77, retirementLife 41 | — |
| Prediction | live ledger (snap389) with the hold: 15 floor moves, 0 of the 37 | `../2026-12-09-g-ec54-tech-title/holdpredict.js` |
| Live config | World_Config row 362 `payFloorHold` = 37 POPIDs, read back | `writeHold.js` |
| Push | @304 → **@305** = stage 107 + the one file; pull-back identical | `bench-push.sh`, `logs/push.log` |
| Sync, prep | 91 tabs from live; guard 0; `clearfire cycle=122`; clearcheckpoint; bench carries the row | `logs/sync-pre.out`, `logs/prep.log` |
| Fire C120 | PASS 271 s, 0 new Engine_Errors, Phase5-GenerationalWealth ok | `logs/run-c120.log`, `check-c120.out` |
| Fire C121 | PASS 261 s, 0 new Engine_Errors | `logs/run-c121.log`, `check-c121.out` |
| Close | synced back from live | `logs/sync-final.out` |
| PROD | stage 108 @243, pull-back = `../2026-12-09-e389-hold-prod/stage108.sha256` = this bench manifest | `../2026-12-09-e389-hold-prod/` |

Readback. C120: 36 of the 37 unchanged; POP-00341 Emilia Wurford retired by the die (Active → Retired, 74,544 → pension 29,818 — the same retirement yesterday's Task 3 bench saw); 14 of 15 predicted floor moves (POP-00239, Income 0, did not move here or on the cut3 bench — the floor raises him and the owner's draw, which the harness does not run, puts him back to 0: he owns Mayday Movers and its books run negative; agy Q3, checked). The other moves are owner draws (engine.370). C121: none of the 37 moved.
