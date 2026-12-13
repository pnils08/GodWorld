# engine.403 schools + quality of life bench. SANDBOX 1004, 2026-12-13 01:29–01:41 (engine-sheet)

One arm: s = PROD stage 138 + 4 files at `fdc094064` (branch e403-qol on e403-school), fresh live sync, one C120 fire. PASS, 0 new Engine_Errors. Bench restored to stage 138, resynced, cleared.

- C120 LifeHistory_Log: 3,557 life rows; 14 quality-of-life lines, 0 of the three removed housing lines.
- School quality C119 → C120: Downtown 7.04 → 7.10, Jack London 7.14 → 7.20, Fruitvale 7.02 → 7.03, Uptown 6.85 → 6.87, West Oakland 7.73 → 7.76; Temescal 6.16 → 6.14; Baylight 8.39 → 8.42.
- The changes themselves are proven by schoolDrift.test.js, crimeCarryForward.test.js and codedPoolDownSide.test.js (each fails on the old files). One arm only: the live ledger is edited between syncs.
- An earlier stage-137 cut of this kit (same 4 files at `cd4641fb4`) was never run; research-build's engine.400 went live first and the branch was merged onto it (`fdc094064`, no conflicts).
