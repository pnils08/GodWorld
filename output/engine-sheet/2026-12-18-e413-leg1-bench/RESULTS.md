# engine.413 Leg 1 bench — RESULTS (2026-12-18, engine-sheet)

One arm (b = PROD stage 168 + the 14 Leg 1 engine files `b82c4d415..880bb0468`, manifest `bench-pushed-cand.sha256`, pull-back identical), one live sync, `householdCarriesChildOn` = 1 planted on the bench World_Config, C121 then C122. Both fires PASS (264 s, 210 s), Engine_Errors 10 → 10 → 10. Base restored (pull-back identical to `bench-pushed-base.sha256` = stage 168), final live sync verified, C121–C124 cleared. Reader `read.js` → `RESULTS-read.txt`.

| Read | Result |
|---|---|
| (1) under-5 rows take only "stays" lines, cell and log | PASS both weeks. C121: 0 log rows on the 13 under-5 rows (C119–C120 live had relationship, hood, micro, bond, twin lines); the only cell changes are two `[Compressed]` trim headers. C122: one line, POP-01225 `[Relocation-Drive-Up-M]` — the family's move ("stays"). |
| (1) 5+ rows still take the gated engines' lines | PASS. C121 Neighborhood 920, Background 118, Micro 38, Relationship 7, Household 4; C122 954 / 121 / 22 / 6 / 4. |
| (2) each child's DialState follows the household's week | PASS. All 13 children folded to the Cycle both weeks. Sign check over both weeks (`nudgesForEvent_` on members' this-Cycle log lines vs the child's base move, dials with no own line): 59 agree, 0 disagree. One base move with no logged push (POP-00997 composure +1.0, C121) traced to the parent's cell-only `[Money-Composure-Up-M]` "the last debt cleared" — the carry reads the cell, as built (raw 2 × lineScale 2 × directShare 0.25 = +1.0). |
| (3) same-household family bonds between living housemates hold; no "had not really talked to" between housemates | PASS both weeks. 76 such bonds: 0 fell, 28 rose (C121) / 28 rose (C122). 0 ConnectionWithdrawn between housemates. |
| (3) cross-household family and same-house non-family bonds still fade | C121 PASS (1 cross-household family bond fell). C122 FAIL as written: the read's set is 2 cross-household family bonds (one rose, one held) and the same-house non-family bonds, which are all romantic couples (rose). The read rule was narrower than its purpose: fade outside B2 runs — C122 friendships 31 fell, professional 9, neighbor 8, romantic cross 1 (C121: 29 / 8 / 7 / 1). Not a defect of the code. |
| (4) parents' lines naming the child | C121 1 (POP-00697 "sat through the school assembly beside Omar Toto" — the parent's own line; a 3-year-old at a school assembly is a K1 draw for the 5–17 / content legs), C122 0. Parents keep the moment, nothing gated on the parent. |
| (5) 0 new Engine_Errors | PASS both weeks. |

Not exercised by these two weeks: the settled-in verdict, a game-night fan line on a child, a blank-hood child, the storefront pick, a birth in-week, a fifth birthday — unit tests (`scripts/engine413Leg1.test.js` 51/51) and the read of the code carry them.
