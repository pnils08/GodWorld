# engine.380 Task 6 — sandbox proof, SANDBOX 1004, 2026-12-09 (engine-sheet, S827)

Bench only until the PROD push below. Every sheet write targeted the bench sheet (`1tByPpT8…8YcA`, printed before each
write: `logs/run-all.log`). Predictions written first: `predictions.md`.

**Verdict: PASS.** Acceptance rows 1, 2, 3 (plant), 5, 6 (plant), 7, 8 met on real bench rows; row 9 untested (nobody
turned 18 at C120 — 0 [Adulthood] lines in every arm; the line is proven by `scripts/educationLoop.test.js`, run end to end).

## What ran

One live sync (C119) before each arm (`reset.sh`: `syncSandboxFromLive.js` read-back verified, guard 0, clear fire C120,
clear checkpoint); one fire each to C120 (simYear 2042), all PASS with no checkpoint, 0 Engine_Errors at C120 (the tab's
10 rows are old). Final: bench re-synced to live C119 and pushed back to stage 110 (@322).

| Arm | Code | Bench version | ECL |
|---|---|---|---|
| base | PROD stage 110 | @320 | live copy |
| cand | stage 110 + 8 files at `b478eb422` (manifest `bench-pushed-cand.sha256`, 167 files) | @321 | live copy |
| plant | the same @321 | @321 | + the Task 5 set (`plant.js --apply`: 15 edits, 2 `$EMPLOYER` twins; read back 15/15, 2/2, loader skipped 1 → 1) |

## Readback (`check.js`, `reads/<arm>-c120.json`)

| | base | cand | plant |
|---|---|---|---|
| work lines checked | 54 | 56 | 55 |
| kept (biz / untracked / none+title) | 19 / 1 / 3 | 24 / 1 / 1 | 23 (+1 Retired holding a job) / 2 / 1 |
| **violations** | 5 — 4 ECL boss/coworker rows to self-employed (rb-1117), 1 overheard-coworkers to self-employed (code) | **4 — all ECL rows on the Task 5 list** (rb-1117 coworker / boss to self-employed); 0 from code | **0** |
| es-1124 shift lines by recipient clock | GAME 4, CIVIC 8, ENGINE 20 | GAME 4, CIVIC 5, ENGINE 16, MEDIA 1 | **GAME 0**, CIVIC 11, ENGINE 16, MEDIA 1 |
| `$EMPLOYER` twins | — | — | 28 of the 28 shift lines named; **28/28 name = the recipient's Business_Ledger employer** (every recipient held a BIZ employer, so the unnamed rows drew 0 this fire) |
| CareerState log employer= | size class 1/1 | named 1/1 | named 1/1 |
| Bond "not just a colleague" (R3, untouched) | 26 | 26 | 28 |

The stream claim was not judged (a changed generator pick can move later draws); the arms' tab hashes are in `snaps/`.

The live order confirmed: the same Task 5 set through the stage-110 loader rejects 16 rows (skipped 1 → 17), so the live
write follows the PROD push.
