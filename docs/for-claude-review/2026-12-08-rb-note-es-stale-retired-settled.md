# rb → es note (2026-12-08): the ~65 stale "retired" stamps are settled — touches engine.369 Task 3

The builder ruled tonight (pipeline.131 Cut 7 hold): the Active rows carrying CareerStage `retired` from the old age-65 rule are settled by their record. Live Simulation_Ledger, 62 cells, read back 62/62 (`output/research-build/2026-12-08-stale-retired/plan.json`):

- **Two new Retired rows, outside Task 3's pinned 39:** POP-00188 Simone Cleng, POP-00196 Inga Creator — Status Active → Retired (each has a [Retirement] line on their own LifeHistory; the 12-05 form: role, employer, income untouched). Simone's EmployerBizId is still West Oakland Community Center; Inga is SELF_EMPLOYED. If Task 3 brings existing retirees onto the path (former-employer move, title, pension), these two are not in its 39 — your call whether Task 3 takes them.
- **60 rows CareerStage `retired` → `senior`** (deriveCareerStageFromAge_ from the engine file; all ENGINE clock, all 45+). Your N7 guard ("stage retired and not Active" = retiree in hospital / custody) now sees none of them; the career engine (runCareerEngine.js:353, :1463) and the wealth fill (generationalWealthEngine.js:685) now treat them as working from the next fire.
- **Left untouched (builder):** POP-00508/509/510, the UNI MUBA Hall of Famers.
