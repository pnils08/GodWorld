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
- **Moves.** a 28 people / 21 households, b 34 / 23 — all `opportunity`, 0 cost moves in either. Destinations a: Piedmont Ave 11, Lake Merritt 7, West Oakland 4, Rockridge 4, Baylight 1, Downtown 1. b: Rockridge 13, Downtown 8, West Oakland 8, Piedmont Ave 2, Lake Merritt 2, Jack London 1. Into the seven hoods at 7–10 today: 5 → 17 (the destination score no longer takes pressure/4 off them). The arms roll in a different order after the first difference; one run each does not separate the number's effect from the dice. People moved per Cycle a / b: 9 / 5, 8 / 12, 5 / 7, 6 / 10; three people moved in both arms. One household moved in the same Cycle in both with a different destination: POP-00120, C120, Rockridge → Piedmont Ave (a) / → Downtown (b).
- **Readers, from C121 (they read last Cycle's cell).** HOUSING_PRESSURE_HIGH hooks 5–6 → 0. Hood `Friction` tags (`runNeighborhoodEngine.js:701`, bar 3) a 17 / 27 / 34, b 1 / 0 / 1. Citizen rent lines ("compared rent notes…", "ran the numbers on staying put…") a 39 / 36 / 35, b 0. Rows saying housing pressure / rents climbing in hooks, seeds, world events a 10–12, b 0. NEIGHBORHOOD_BOOM unchanged (8/7/6/6 against 8/8/7/5). Crisis evidence naming housing pressure 0 in both. `Strain` 28–37 in both.
- **Schools (G-EC62).** SchoolQualityIndex C119 → C123, a against b: Downtown 7.04 → 6.73 / 7.14; West Oakland 7.73 → 7.37 / 7.75; Fruitvale 7.02 → 6.67 / 6.96; Jack London 7.14 → 6.82 / 7.23; Uptown 6.85 → 6.51 / 6.82; Grand Lake 6.91 → 6.57 / 6.85. Hoods at 0 before are the same in both (Lake Merritt 8.23, Temescal 6.08). The growth counter was costing the six hoods their schools at the step cap every Cycle; on the new number it stops.
- **Credit (`creditFactorFor_`, + (pressure − 7) × 0.03).** a: Downtown, Fruitvale, Jack London, Uptown +0.09 and West Oakland +0.05–0.09 every Cycle, Grand Lake +0.02–0.05 from C121. b: the same five at C120 (the C119 cell), none from C121.
- **Ten-week verdict (`processSettledInCheck_`, a cost move worked if the hood reads under 7).** Lines a 22 / 14 / 12 / 2, b 23 / 15 / 15 / 5; every person in both arms carries the same verdict; the three cost-move verdicts are the same (POP-00711, Fruitvale, "same problems" at C120 on the C119 cell in both). The extra lines in b are people who moved again in a.
- **Crime quality of life (composite).** Not saved on any tab (`QolLevel` on Crime_Metrics is the crime level: identical in a and b, all 22 hoods, all four Cycles). By the code the housing term for a hood at 10 with the city median at 0 is −0.5 × 0.10 ÷ √0.195 = −0.113 on the 0.05–0.95 composite; at 0 it is 0. Its readers' output was not separated from the dice (seeds naming quality of life: 0 in both).
- **The household engine's own rent-crisis hook** (`RENT_BURDEN_CRISIS`, not this number): a 0 / 0 / 0 / 0, b 0 / 0 / 0 / 1, c 6 / 4 / 2 / 2. The one in b: HH-0123-F005, Lake Merritt, formed at C123 (Zofia Reyes POP-01268, Income 1,860,949, NetWorth 432,281; books income 88,700, savings cell blank in the forming Cycle) — the household engine reads 63% and prints "Household in Lake Merritt spending 63% of income on housing"; the new rent read takes her own money and counts nobody. The forming-Cycle gap of the step 1 bench note, on the household engine's side.
- **Other hook types, C121–C123 a / b:** CITIZEN_RELOCATED 13 / 19, CITIZEN_SCANDAL 6 / 3, DEBT_DEFAULT 1 / 4, NEIGHBORHOOD_COOLING 4 / 1; seeds major 72 / 68, texture 78 / 69. One run each.
- **Run time.** a 216 / 196 / 220 / 217 s, b 229 / 195 / 249 / 234 s, c 199 (checkpointed at the boundary, 192 s in) / 213 / 225 / 207 s. Phase5-Trajectory + Phase5-MigrationTracking at C120: a 5.0 s, b 2.4 s (one rent read, not two). The slower b fires are Phase5-CitizenEvents and Phase5-Advancement, which this change does not touch.

## The test rows (arm c, not canon)

**Read these as a proof of the arithmetic only.** The test rows raise a sitting household's rent, which the sim never does: `MonthlyRent` is written at forming (`estimateRent_`), at a move (`updateHouseholdLedgerMove_`) and at a purchase, nowhere else. They are not a picture of anything the world can produce. In the sim a household reaches a high rent share through its income falling or by forming / moving into a hood. The hook's words "rents climbing" state something the sim does not do (reader words, Task 7).

- **Squeeze reads.** C120: Eastlake 8.33 (1 of 12), Dimond 7.69 (1 of 13), Lake Merritt 2.88 (3 of 104), Fruitvale 1.9 (2 of 105), Temescal 1.75 (1 of 57), Piedmont Ave 1.32 (1 of 76). Every other hood 0.
- **Small hood.** Eastlake: one household of one, squeezed all four Cycles, reads 8.33 and fires `HOUSING_PRESSURE_HIGH` each Cycle ("Eastlake housing pressure at 8.33/10: rents climbing, households stretching to stay"). Crisis evidence naming housing pressure: 3 rows at C121.
- **Cost move and window.** C120: the Ramas household (3, Lake Merritt → Jack London) and Jose Wright (Temescal → Uptown) move for cost; ring `{"120":{"Temescal":1,"Lake Merritt":3}}`. Lake Merritt 3.06 / 3.12 and Temescal 1.79 / 1.82 at C121 / C122 from the carried moves alone; both 0 at C123 (2-Cycle window closed; ring `{}`).
- **Planning without moving.** Akua Pinckney (Piedmont Ave) and Theo Rahimi (Eastlake) plan for four Cycles and do not move (35% roll, a better fit required).
- **The household engine dissolved two test households at C121** (`detectHouseholdStress_` reads the books' income and the savings cell; `dissolveStressedHouseholds_` rolls 10% per crisis household per Cycle — householdFormationEngine.js:1609-1704; Eastlake's and Piedmont Ave's did not roll): Dimond (Kira Liu, born 2037, a child's household on two untracked parents' pay) and Fruitvale (Isaac and Mei Renteria). Their members hold no household after it, read no rent, and both hoods read 0 from C121. Existing behaviour, reached by the test rent; gap log.

## Not shown by this bench

- Which moves are the number and which are the dice (one run per arm).
- The quality-of-life composite's readers, old against new (the composite is not saved).
- A passed council housing motion against a non-zero hood on live data (unit-tested only: 5 → 3.5).
- The 4-Cycle window on its seeded value (arm c ran 2).
