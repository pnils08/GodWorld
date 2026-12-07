# engine.377 — Claude's check of agy's re-review claims (research-build, 2026-12-07)

Source: `output/antigravity/2026-12-07-rereview-e377-fold.md` (verdict SHIP, fold `3d002a4cf` + `f422b218f`). HANDOFF.md owed step 1. Each claim read at the code; harnesses run by Claude, not taken from agy.

| Claim | Result |
|---|---|
| Proof: `harness.js` 84/84 with `E377_BASE=3d002a4cf~1`; default base fails 1 | CONFIRMED by run: 84 passed / 0 failed with the env; 83 passed / 1 failed on the default (`harness.js:23` defaults to `HEAD~1`). `judicialHarness.js` 4/4. |
| (a) live patrol arrests set Status detained in Phase 4, so the judicial receipt fix is defensive-only | HOLDS IN SUBSTANCE, phase label imprecise. `detained` is written by the Phase 5 judicial pass (`judicialLifecycle.js` `judicialSetStatus_` :682, run by `runJudicialLifecycle_` at `godWorldEngine2.js:749` / :2477); Phase 4 chaos cars only admits the receipt. Same fire, so a retired citizen arrested the same Cycle is the only path the receipt fix reaches. |
| (b) the `status === "active"` gate starves 0 rows on the C118 snapshot | CONFIRMED. Gate at `generationalEventsEngine.js:645`; `status` is lower-cased and a blank reads active (:399-400). Measured on the ledger snapshot (12-06, 1,085 rows; Status values Active 1,045, Retired 39, injured 1): among rows 68+ that are not CIV and carry no `[Retirement]` line, every Status is Active or Retired (2041 basis: 27 + 23; 2042 basis: 38 + 23). 0 rows starved by the gate. |
| (c) 28 Retired rows never get a `[Retirement]` line and nothing reads that line as a gate | FIRST HALF measured: 39 Retired rows, 8 with a `[Retirement]` line, 31 without (agy said 28; the 23 that were rolling again match the code comment). SECOND HALF WRONG: `checkRetirement_` (`generationalEventsEngine.js:1394`) reads `[Retirement]` as its never-twice gate for Active rows. For Retired rows the :645 status gate stops them before `checkRetirement_`, so the missing line changes nothing for them. |
| (d) harness needs `E377_BASE=3d002a4cf~1` once commits are on main | CONFIRMED (see first row). |

## Manifest
`e377-touched.sha256`: 4 of 5 files OK. `phase05-citizens/generationalWealthEngine.js` mismatches because engine.370 (`5d8e9d12b`, PROD stage 103) changed that file on main after the manifest was written; working tree equals HEAD. Not a defect in the candidate. Regenerate the manifest against HEAD before the sandbox proof, and remember PROD stage 103's copy of that file carries the engine.370 hunk but NOT engine.377's faith-title lines.

## Stale pointers found at boot
- SESSION_CONTEXT NEXT[research-build] names `d1d571925` as the sandbox candidate. The exact candidate is the post-fold set (`3d002a4cf` + `f422b218f`), per HANDOFF.md.
- ROLLOUT row engine.377 still reads "Plan next"; the engine half is built and folded.
- NEXT says the bio audit is partial and relaunches on the builder's word; HANDOFF.md (same day, earlier) says "The bio audit is dropped". The 2026-12-06 ruling was "measure it, bring the classes of split with a direction, correct the sheet forward on his word". Builder to say which stands.

## Sandbox
Not run. The test guard blocks a sandbox run (builder's standing ruling: reading the code is the test; agy's two reviews stand in for it). Stage 102 and 103 shipped the same way. The faith-title files (wealth, civic approval, bond) can go live alone; the retirement files wait on the builder's word.
