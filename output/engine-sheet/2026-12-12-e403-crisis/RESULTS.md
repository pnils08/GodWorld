# engine.403 crisis-sign bench — the housing number out of the crisis channels. SANDBOX 1004, 2026-12-12 20:51–21:41 (engine-sheet)

Base = PROD stage 131. Candidate = stage 131 + 1 file at `3c92d3c30` (`phase03-population/generateCrisisBuckets.js`). Each arm: fresh live sync, one C120 fire.

| Run | Base arm | Candidate arm | Usable as a comparison |
|---|---|---|---|
| 1 (20:51–21:15) | f: PASS, 0 new Engine_Errors | g: fire done; 1 new Engine_Error `[120, Phase11-MaintainLifeHistoryLog, "Service Spreadsheets failed while accessing document …"]` (bench Sheets service failure; LifeHistory_Log 34,712 rows vs 32,879) | No — the LIVE Simulation_Ledger changed between the two syncs (17 rows) |
| 2 (21:17–21:41) | h: PASS, 0 new | i: PASS, 0 new | No — live changed again between the syncs (50 rows) |

- **What the bench shows:** the exact candidate tree (pull-back byte-identical to `bench-pushed-cand.sha256`) fires C120 on live-synced state, PASS, 0 new Engine_Errors (arm i). The run-1 service error did not recur.
- **What it does not show:** a tab-by-tab equality of the arms. Both tab diffs (`logs/run1/RESULTS-tabdiff.txt`, `RESULTS-tabdiff-run2.txt`) are between arms that started from different ledgers; no row in them is attributed to this change.
- **Crisis output, all four arms:** 0 C120 rows on a crisis, 0 rows citing the housing number, carried `crisisArcs []`, Event_Arc_Ledger 0 C120 rows. The change was not exercised by C120 on the bench.
- **Why the arms are equal by construction at C120:** `evalChannels_` has two call sites — the lifecycle of a carried arc (none carried, live and bench) and onset (`count < ONSET_CHANNELS → continue`); the file draws no dice and writes nothing without an arc. A hood whose only base channel is the housing number yields nothing in either arm.
- **Proof the channel is off:** `scripts/crisisNaming.test.js` 8c — the C114 Downtown week replayed through the real function: no arc; two real signs still open one. Four of its checks fail on main's file.
- **Live rows that changed under the bench:** `RUN1-live-ledger-changed-between-syncs.txt` (17: POP-00685…00794); run 2: 50 rows POP-00342…00547 (EducationLevel 17, YearsInCareer 31, Income 7, NumChildren 1, EmployerBizId 1). Read back on live 21:43: POP-00744 BirthYear 2008 (2026 at the 20:52 sync). Writer not on this machine's process list.
- Bench restored to stage 131, resynced, cleared.
