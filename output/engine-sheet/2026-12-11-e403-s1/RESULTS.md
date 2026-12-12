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

- **Planning matches the plan's recount** (22 → about 2). Arm b's planners: Beverly and Robert Hayes (West Oakland, rent 3,691 a month on 58,000 / 59,600, risk 5) at C120 only; Marisol Rivera (Rockridge, rent 4,040 a month on 97,792) all four Cycles.
- **Rivera plans at risk 1.** The intent step flags planning on `ctx._unitBurden >= 0.50` (`updateMigrationIntent_`), the score gives +4 only above half by its own rent read (`assessDisplacementRisk_`). Two reads of the same rent disagree at the edge (her rent is 49.6% of her own income). Not changed by step 1.
- **None of arm b's 43 movers was a planner in arm a** (arm a before each fire: none 29, considering 14, planning 0). Every one moved on the move-up lane (`lane = unit.planning ? 'pressure' : misfit`, `processRelocations_`), which step 1 does not touch. That lane rolls 15% a Cycle per eligible household from the Cycle's one random stream; fewer planners ahead of a household shifts its roll. 7 of b's 43 moved in arm a the same Cycle. One run per arm does not separate 34 against 21 households from the dice.
- **A second move a week after the first is open on stage 124 too**: `processRelocations_` reads no MigratedCycle guard; the best-fit destination turned from Piedmont Ave (C120) to Lake Merritt (C121 on) in both arms. Arm a's C120 arrivals did not roll again; two of arm b's did.
- **Cost moves end.** The two in arm a were flagged by the hood number, the degree and the age terms (their incomes: 89,600 and 64,707); with money only neither is flagged.
- Readers of the smaller score: MASS_EXODUS / FORCED_MIGRATION fire on planners and go quiet; HOUSING_PRESSURE_HIGH still reads the growth counter (step 2; its words are held as B).
