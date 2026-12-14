# engine.369 Task 3 bench on stage 147 → PROD stage 148 (2026-12-13, engine-sheet)

**Verdict: PASS.** a = PROD stage 147, b = + 3 files at `b544289cf`; a / b one C121 fire each from a fresh live sync (live C120); b2 = C122 on b. Three fires PASS, Engine_Errors 10 / 10 / 10. a and b ghost-skip alike (13 / 13).

- `read.js` (pass rule written before the fire): READ PASS — `RESULTS-read.txt` is the rerun output; catch-up C121 `{"retired":43,"lines":25,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}` = `predict-full-livec120.json`; 25 `Retired` lines, words exact; 134 cells; b2 none.
- Tab diff a vs b (`RESULTS-tabdiff.txt`): the pass citizens' rows and lines; household incomes and hood medians from the pensions; outside the pass, LifeHistory C121 differs in 5 / 6 lines — moves up 3 (a) vs 5 lines / 4 households (b), none sharing a home with a pensioned retiree (the hood incomes the move picker reads moved), one scandal on another citizen, one care visit.
- Prediction vs the 12-10 bench: pensions drifted with today's going rates (POP-00594 80,800 → 80,160, ruling 17 = the engine's numbers); POP-00001 Keane CareerStage → retired (no line, no pension); POP-01263 Bethany Ramone (arrived C120, Retired) gets 'Retired some time back.'
- PROD: `prod-push.sh 4c64f968b` — staged = bench arm b manifest; stage 148 @283 22:07; pull-back identical (`stage148.sha256`).
