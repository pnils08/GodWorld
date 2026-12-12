# engine.403 entry-only bench — SANDBOX 1004, 2026-12-12 15:19–16:03 (engine-sheet)

a = PROD stage 128. b = stage 128 + 1 file at `00b552588` (e403-entry with main merged). Each arm from a fresh live sync (C119), C120–C123 in a row. Eight fires, all PASS, 0 new Engine_Errors. Bench restored to stage 128, resynced, cleared. (An earlier arm a on stage 127 is kept in `stage127-arm-a/`; PROD moved mid-run.)

| | a (live code) | b (entry-only) |
|---|---|---|
| household moves, four Cycles | 35 (43 people) | 13 (19 people) |
| by Cycle | 12 / 9 / 8 / 6 | 4 / 2 / 3 / 4 |
| to a richer hood / a lower-priced one | 29 / 6 | 12 / 1 |
| left West Oakland (8.5–10) | 14 | 0 |
| left a hood at 10 | 7 | 1 (Fruitvale → West Oakland) |
| moved into a hood at 8.5 or above | 5 | 6 |
| reason | 34 opportunity, 1 cost | 13 opportunity |

- Who moved: `RESULTS-read.txt` (`readentry.js`). Leave-flag households: `RESULTS-planners.txt` (`planners.js`).
- The 22 `planning-to-leave` rows on the live C119 sheet are from before step 1 went live; the first fire rescored 21 of them to staying in both arms.
- Seen, both arms, not this change: Marisol Rivera (POP-01062, Rockridge, rent 4,040 on 97,792) carries the leave flag all four Cycles and never moves.
- Arm c (entry-only + the two ruled wordings, `run-words.sh`): see `RESULTS-compare-words.txt`.
