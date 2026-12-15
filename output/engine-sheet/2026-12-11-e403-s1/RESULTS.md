# engine.403 step 1 bench — the leaving score counts money only (2026-12-11 21:25–22:18, engine-sheet)

SANDBOX 1004. Arm a = PROD stage 124 (@382). Arm b = stage 124 + `phase05-citizens/migrationTrackingEngine.js` at `792f947a6` (@383, branch e403-s1). Each arm: a fresh live sync (C119), then C120, C121, C122, C123 in a row, nothing planted. Eight fires PASS, 0 new Engine_Errors (10 → 10 every fire). Code restored to stage 124 (@384), data synced to live C119. Per-Cycle detail: `RESULTS-compare.txt`; the read below: `RESULTS-read.txt` (`read403.js`, local snapshots, read-only). The 20:29 run's files are in `void-2026-12-11-2029/` — a sandbox collision, not a result.

| | a — stage 124 | b — + step 1 |
|---|---|---|
| Rows planning to leave after C120 / C121 / C122 / C123 | 24 / 21 / 31 / 31 | 3 / 1 / 1 / 1 |
| Rows considering | 410 / 411 / 451 / 448 | 6 / 6 / 6 / 6 |
| DisplacementRisk above 0 after C123 | 910 of 1,085 (top 8) | 13 of 1,078 (all at 1) |
| People moved, four Cycles (households) | 30 (21) | 43 (34) |
| Moves with a reason other than `opportunity` | 2 cost — Thomas Reeves POP-01051 Fruitvale → KONO (C121, income 89,600), Beth Hayes POP-00576 West Oakland → Chinatown (C122, 64,707) | 0 — both stay put, intent `staying`, risk 0 |
| MASS_EXODUS / FORCED_MIGRATION hooks | 2+2 / 2 / 3 / 3 | 0 |
| HOUSING_PRESSURE_HIGH hooks | 5 / 6 / 6 / 6 | 5 / 6 / 6 / 6 (the hood number is step 2) |
| People who moved twice | 0 | 2 (POP-00555, POP-01027: to Piedmont Ave at C120, on to Lake Merritt at C121) |

## Read

- **Planning matches the plan's recount** (22 → about 2). Arm b's planners: Beverly and Robert Hayes (West Oakland) at C120 only; Marisol Rivera (Rockridge) all four Cycles.
- **Rivera:** rent 4,040 a month on 97,792 = 49.6%, rounded to 50 (`assessDisplacementRisk_` `Math.round`), savings 1,400–1,599. The score adds +4 only above 50 (`rentBurden > 50`) so she scores 1; the intent step plans at 50 or more (`burden >= burdenPlan`, `updateMigrationIntent_`). One rent read, two bars one point apart. Not changed by step 1.
- **The Hayes pair:** at C120 each sits alone in a new household row (HH-0120-F003, HH-0120-F004), each carrying the full 3,691 rent against one income (76% / 74%) → score 5, planning. By C121 they are one household of two (117,700, 38%, savings on the row) → 0, staying. A household forming is scored for one Cycle as two singles each paying the whole rent. Same in both arms (arm a logged a FORCED_MIGRATION hook for each). Gap log.
- **The move-up lane is not touched** (`RESULTS-pool.txt`, `pool403.js`; units built as `processRelocations_` builds them, the openness dials not replayed). Households not flagged and earning 1.5x their hood median: a 94 / 98 / 97 / 96, b 94 / 96 / 90 / 90 — equal at C120, lower in b later only because more of them had moved. Flagged households earning past the bar: 0 in both arms every Cycle, so the flag kept nobody out of the lane. The cap (relocationMaxShare 0.05, about 47 households) was never near (most in a Cycle: 14). After C120 the arms' DialState differs on 17 rows — the movers.
- **Who moves up, by the dice.** The lane rolls 15% a Cycle per eligible household off the Cycle's one random stream, in row order; arm a's rented planners each take a roll, so every household after them in the order gets a different roll in arm b. Households moved from the pool: a 9 / 1 / 3 / 5, b 11 / 14 / 4 / 5. 19 of arm a's 30 movers also move in arm b (7 the same Cycle). One run per arm does not say whether 34 against 18 is more than the roll order.
- **A second move a week after the first is open on stage 124 too**: `processRelocations_` reads no MigratedCycle guard; the best-fit destination turned from Piedmont Ave (C120) to Lake Merritt (C121 on) in both arms. Arm a's C120 arrivals did not roll again; two of arm b's did. Gap log.
- **Cost moves end.** Arm a's two (Thomas Reeves 89,600; Beth Hayes 64,707) were flagged households that did not earn past the bar; with money only neither is flagged, both stay.
- Readers of the smaller score: MASS_EXODUS / FORCED_MIGRATION fire on planners and go quiet; HOUSING_PRESSURE_HIGH still reads the growth counter (step 2; its words are held as B).
