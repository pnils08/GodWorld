# engine.398 bench results (research-build, 2026-12-13)

SANDBOX 1004, C120 from a fresh live sync each arm. a = PROD stage 139; b = + 8 files at `5458eb470` (one new); c = b + bench plant (`plant.js`: the 24 approved crime.victim lines on the bench ECL, careJusticeExposureDial 40). All PASS, 0 new Engine_Errors. Readout `RESULTS-read.txt` (1 FAIL — the readout's own NetWorth check, see below); run log `logs/run.out`.

- b vs a: no victim (no pool on the bench); every outcome tab identical (Simulation_Ledger differs in time stamps only); differences are random HookIds, the Riley digest and World_Config lastRun.
- c: 14 victims — property 2, violent 1, disorder 11. Each row carries its kind's tag and an approved line word for word; one event a person; each in their own hood; none in care / custody at the week's start; none under 18; no offender; the two work lines and the coworkers line only to people they fit.
- Property money: POP-01259 `[Money] replacing what was taken cost $500` (the ticket cap: an owner draw raised their income earlier the same week; NetWorth rose overall from that draw); POP-00271 `$324` = min(64,807 × 0.005, 500), NetWorth −289 with ~$35 of the week's ordinary savings in. The readout's check assumed no other money moved — its FAIL is the check, not the engine.
- Violent: one CITIZEN_CRIME_VICTIM hook on the deck; the hood's tracked visits include the victim's clinic visit.
- Bench restored to stage 139 code, data resynced to live C119, guard 0, fire record cleared.
