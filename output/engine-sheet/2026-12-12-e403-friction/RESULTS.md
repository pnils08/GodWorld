# engine.403 Friction-tint bench — the housing number no longer tints a resident's hood line. SANDBOX 1004, 2026-12-12 21:54–22:18 (engine-sheet)

j = PROD stage 132. k = stage 132 + 1 file at `73b5f1f26` (`phase05-citizens/runNeighborhoodEngine.js`). Each arm: fresh live sync, one C120 fire. Both PASS, 0 new Engine_Errors. Bench restored to stage 132, resynced, cleared.

Read by counts (`frictionread.js`), not tab equality: the tint ends a citizen's turn early so dice shift after it, and the live Simulation_Ledger differed between the two syncs again (Neighborhood_Map and Household_Ledger identical).

| C120 LifeHistory_Log | j (PROD) | k (candidate) |
|---|---|---|
| hood-pressure lines (`PRESSURE_TEXT.hood`) | 34 — West Oakland 7, Fruitvale 6, Rockridge 5, Downtown 5, Uptown 5, Jack London 4, Grand Lake 2 | 0 |
| ordinary neighborhood lines (`Neighborhood-Outabout-Up|Down-S`) | 35 | 50 |
| rent-cause pressure lines | 3 | 2 |
| debt / unemployed / overwork pressure lines | 0 / 0 / 31 | 0 / 0 / 31 |
| life rows | 3,495 | 3,483 |

- No hood cleared the crime bar, so k's zero is the whole tint: crime is the one trigger left and it did not fire.
- The freed 'housing' slot did not fill with rent-cause lines (3 → 2).
