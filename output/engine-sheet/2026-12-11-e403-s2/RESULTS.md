# engine.403 step 2 bench — the hood number counted from its households

SANDBOX 1004, 2026-12-11 23:03 – 2026-12-12 00:22 (engine-sheet). Kit: this folder (`run.sh`). Read: `RESULTS-read.txt` (`read403s2.js`), `RESULTS-compare.txt` (`compare.js`).

| Arm | Code | Data | Fires |
|---|---|---|---|
| a | PROD stage 125 (@385) | fresh live C119 sync | C120–C123, 4 PASS, 0 new Engine_Errors |
| b | stage 125 + 7 files at `c9e8efdbc` (branch e403-s2, @386) | fresh live C119 sync | C120–C123, 4 PASS, 0 new Engine_Errors |
| c | as b | fresh live C119 sync + `plant.js` (bench-only: six rent cells at 60% of income, `housingPressureWindowCycles` 2 — `plants-c.json`) | C120 checkpointed at the commit boundary and resumed (engine.95, its two own rows); C121–C123 PASS |

Restored: bench code = stage 125 (@387, pull-back byte-identical to `bench-pushed-base.sha256` = `stage125.sha256`), data synced to live C119 (read-back verified), guard 0, fire record C123 cleared. Script properties keep arm c's `PREV_COST_MOVES_JSON` stamped 123 (a later fire skips it as a ghost).

## The world as it stands (a against b)

- **HousingPressure.** a: West Oakland, Fruitvale, Downtown, Uptown, Jack London at 9.5–10 every Cycle; Grand Lake 7.5–8.5; Piedmont Ave climbs 3 → 6; KONO 4 → 6; Rockridge 2.5–3. b: 0 in all 22 hoods, all four Cycles (acceptance 1).
- **First fire on the new code.** Dials self-armed (4, 0.1); carry note `missing` for `PREV_COST_MOVES_JSON` (arm b) / `ghost-skipped` then `missing` (arm c, arm b's props); ring row saved every Cycle (`{}`); 0 Engine_Errors.
- **The leaving flag** (the rent read's income and savings change). Planning: a 3/1/1/1, b 1/1/1/1 — Beverly and Robert Hayes not flagged in b (their forming household holds the year; on one income each read 76% / 74%). Considering: a 6/5/5/6, b 4/4/4/4 — Matilda Okonkwo (Temescal, 42% on one income, 21% on the books) and Idalia Okonkwo (C120 only) out; Malot Bielo (C123, a only). Marisol Rivera (49.6%) planning in both.
- **Moves.** a 28 people / 21 households, b 34 / 23 — all `opportunity`, 0 cost moves in either. Destinations a: Piedmont Ave 11, Lake Merritt 7, West Oakland 4, Rockridge 4, Baylight 1, Downtown 1. b: Rockridge 13, Downtown 8, West Oakland 8, Piedmont Ave 2, Lake Merritt 2, Jack London 1. Into the seven hoods at 7–10 today: 5 → 17 (the destination score no longer takes pressure/4 off them). The arms roll in a different order after the first difference; one run each does not separate the number's effect from the dice.
- **Readers, from C121 (they read last Cycle's cell).** HOUSING_PRESSURE_HIGH hooks 5–6 → 0. Hood `Friction` tags (`runNeighborhoodEngine.js:701`, bar 3) a 17 / 27 / 34, b 1 / 0 / 1. Citizen rent lines ("compared rent notes…", "ran the numbers on staying put…") a 39 / 36 / 35, b 0. Rows saying housing pressure / rents climbing in hooks, seeds, world events a 10–12, b 0. NEIGHBORHOOD_BOOM unchanged (8/7/6/6 against 8/8/7/5). Crisis evidence naming housing pressure 0 in both. `Strain` 28–37 in both.
- **Schools (G-EC62).** SchoolQualityIndex C119 → C123, a against b: Downtown 7.04 → 6.73 / 7.14; West Oakland 7.73 → 7.37 / 7.75; Fruitvale 7.02 → 6.67 / 6.96; Jack London 7.14 → 6.82 / 7.23; Uptown 6.85 → 6.51 / 6.82; Grand Lake 6.91 → 6.57 / 6.85. Hoods at 0 before are the same in both (Lake Merritt 8.23, Temescal 6.08). The growth counter was costing the six hoods their schools at the step cap every Cycle; on the new number it stops.

## The test rows (arm c, not canon)

- **Squeeze reads.** C120: Eastlake 8.33 (1 of 12), Dimond 7.69 (1 of 13), Lake Merritt 2.88 (3 of 104), Fruitvale 1.9 (2 of 105), Temescal 1.75 (1 of 57), Piedmont Ave 1.32 (1 of 76). Every other hood 0.
- **Small hood.** Eastlake: one household of one, squeezed all four Cycles, reads 8.33 and fires `HOUSING_PRESSURE_HIGH` each Cycle ("Eastlake housing pressure at 8.33/10: rents climbing, households stretching to stay"). Crisis evidence naming housing pressure: 3 rows at C121.
- **Cost move and window.** C120: the Ramas household (3, Lake Merritt → Jack London) and Jose Wright (Temescal → Uptown) move for cost; ring `{"120":{"Temescal":1,"Lake Merritt":3}}`. Lake Merritt 3.06 / 3.12 and Temescal 1.79 / 1.82 at C121 / C122 from the carried moves alone; both 0 at C123 (2-Cycle window closed; ring `{}`).
- **Planning without moving.** Akua Pinckney (Piedmont Ave) and Theo Rahimi (Eastlake) plan for four Cycles and do not move (35% roll, a better fit required).
- **The household engine dissolved two test households at C121** (its own rent-crisis rule): Dimond (Kira Liu, born 2037, a child's household on two untracked parents' pay) and Fruitvale (Isaac and Mei Renteria). Their members hold no household after it, read no rent, and both hoods read 0 from C121. Existing behaviour, reached by the test rent; gap log.

## Not shown by this bench

- Which moves are the number and which are the dice (one run per arm).
- A passed council housing motion against a non-zero hood on live data (unit-tested only: 5 → 3.5).
- The 4-Cycle window on its seeded value (arm c ran 2).
