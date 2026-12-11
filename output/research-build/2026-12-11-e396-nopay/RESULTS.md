# engine.396 no city school payment — bench read (SANDBOX 1004, 2026-12-11)

Candidate: branch `e396-nopay` at `516ed87da` (3 GAS files). Base: PROD stage 120 @255.

| Arm | Code | Fire | Verdict |
|---|---|---|---|
| a | stage 120 | C120 from a fresh live sync, 16:39Z | PASS, 312 s, 0 new Engine_Errors |
| b | candidate, live config | C120 from a fresh live sync, 16:52Z; checkpointed at the commit boundary and resumed (engine.95) | PASS, 0 new Engine_Errors beyond engine.95's own checkpoint / resume notice rows |
| c | candidate, C120 planted as a school quarter + the old `publicSchoolYearlyCostPerChild` at 13000 | 17:02Z | PASS (fire-c.out: newEE []), **after-snapshot never taken** — the session was cut after the fire (no c-post, no final sync, no guard / benchclear / clearcp). engine-sheet's e381 bench re-synced the sandbox at 11:28 CST; arm c's after-state is gone. |

## a vs b (read 2026-12-11 11:3x CST, research-build; tabdiff.js on the previous session's full snapshots)

- 81 tabs byte-identical; 4 equal once time stamps are dropped (Carry_Forward_Store, Citizen_Archive, Initiative_Tracker, WorldEvents_Ledger).
- Simulation_Ledger: engine differences = `LastUpdated` only; `CitizenBio` (10 rows) and `OrginCity` (3) already differed between the two pre-fire copies — live was written between syncs.
- World_Config: `lastRun`, and `privateSchoolYearlyCost` 0 (a) vs 13000 (b) — live was set to 13000 between the two syncs (output/research-build/2026-12-11-e396-private-on/). C120 is week 16, not a school quarter, so the bill does not run in either arm.
- Engine_Errors: b adds the Phase10-Checkpoint and Phase11-CheckpointResumed notice rows (engine.95 logs both as rows); nothing else.
- Engine_Run_Log: b's checkpoint + resume rows.
- Cultural_Ledger (`CUL-ID`, 1 row), Story_Hook_Deck (`HookId`, 61 rows), Riley_Digest (`WorldEvents`: event time stamps only): generated ids and times.

**Verdict:** the candidate at live config leaves the world as stage 120 does. The proof that the retired dial no longer posts a payment rests on the suite (schoolDrift.test.js — fails on main, passes on the branch) and on no engine reader of `publicSchoolYearlyCostPerChild` remaining (grep 2026-12-11: only a comment, engine94SheetContract.js:281). Arm c can be re-fired when the sandbox is free.

`compare.js` stops at the missing `c-post`; this file replaces its output.
