# engine.413 Leg 2 bench — ages 5–17 off the adult texture pools (2026-12-18, engine-sheet)

One arm: b = PROD stage 170 + the Leg 2 commit's own diff in 8 engine files (`2bc470f7a`), youthTextureOnlyOn = 1 planted on the bench; one live sync; C121 then C122. First attempt stopped at the push guard (research-build pushed PROD stage 170 between the dry run and the run); kit rebased on stage 170 (`stage170.sha256` = the PROD pull, its two new files equal main at `641cdf18c`), rerun.

- C121 PASS 167 s, C122 PASS, 0 new Engine_Errors.
- `read.js` READ PASS:
  - (1) 0 adult-pool lines on the 38 rows aged 5–17, log and cell, both Cycles (the same read on the Leg 1 bench snapshots, Leg 2 off, found 6 and 4).
  - (2) youth-engine lines still land: 36 / 47; minors' other lines are shared moments (10 / 13) and bond lines (8 / 4).
  - (3) adults still take the six pools (C121: Neighborhood 920, Background 127, Community 12, Home 14, Relationship 5, Household 4, Friction 2).
  - (4) under-5 rows clean (one family-move line C122).
  - (5) 0 new Engine_Errors.
- Shared-moment texts on minors C121–C122 all read true both ways (R1218 no longer mirrors).
- Restored to stage 170 (pull-back identical), final live sync verified, C121–C124 cleared. Log `logs/run.log`, read `RESULTS-read.txt`.
