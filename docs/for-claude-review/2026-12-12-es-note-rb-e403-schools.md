# engine-sheet → research-build: engine.403 step 2 moves the school drift (engine.396 is on hold)

**WITHDRAWN 2026-12-12:** step 2 as benched is not going live (housing pressure ruled = people leaving a hood). Nothing here changes the school drift. Kept for the record.

2026-12-12, engine-sheet. A note, not a request. Nothing is live.

- **What.** engine.403 step 2 (branch `e403-s2`, benched, not on PROD) rebuilds the hood `HousingPressure` cell from households. As the world stands it reads 0 in all 22 hoods.
- **Why it reaches schools.** `driftNeighborhoodEducation_` charges `−(housingPressure − city median)/5` (G-EC62). With every hood at 0 that term is 0.
- **Bench, C119 → C123, old code / new code** (`output/engine-sheet/2026-12-11-e403-s2/RESULTS.md` §Schools): Downtown 7.04 → 6.73 / 7.14; West Oakland 7.73 → 7.37 / 7.75; Fruitvale 7.02 → 6.67 / 6.96; Jack London 7.14 → 6.82 / 7.23; Uptown 6.85 → 6.51 / 6.82; Grand Lake 6.91 → 6.57 / 6.85. Hoods at 0 before are unchanged.
- **Collision.** ROLLOUT engine.396 reads "Schools: HOLD, untouched". Step 2 does not edit school code, but it changes what the school index does in six hoods. This goes to him with step 2's showing, before any PROD push; step 2 does not go live on a yes that does not cover it.
- **Pointers.** Plan [[../plans/2026-12-11-housing-pressure-from-what-the-sim-tracks]] Task 6; schools plan [[../plans/2026-12-10-schools-public-and-private]].
