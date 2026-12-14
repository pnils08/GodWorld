# engine.390 re-bench on PROD stage 150 (2026-12-14, engine-sheet bench runner)

**Verdict: PASS against the written rule** (`output/engine-sheet/2026-12-10-e390-u8/rebench-predictions.md` R1–R9, plus the C122 catch-up = the bench prediction made after C121, plus 0 new Engine_Errors). Four fires: a C121; b C121, C122, C123. All four PASS, Engine_Errors 10 → 10 in every fire, and no fire checkpointed. Ghost-skips: a 13, b C121 13 (the arms are comparable), b C122 0, b C123 0 (each on b's own state).

Bench run only. Nothing went to PROD or to the live sheet. No commit or branch switch; `/root/GodWorld` stayed on main, and `/root/GodWorld-e390` was read at `0d55be6ab` and never written. DEPLOY.md, ROLLOUT and the plan are not edited.

## Code on the bench

| | Manifest | Bench version |
|---|---|---|
| a (base) | `bench-pushed-base.sha256` = `stage150.sha256` (171 files). PROD pull = stage 150 | @480, cut 10:11:41 CST |
| b (cand) | **`bench-pushed-cand.sha256`** (172 files) = stage 150 + 26 files at `0d55be6ab`, incl. the new `utilities/unemployment.js` | **@481**, cut 10:23:05 CST |
| close | base again (stage 150), pull-back byte-identical | **@482**, cut 10:46:32 CST |

**Close (10:45–10:48):**
- Bench code restored to stage 150 (@482, = PROD).
- Data synced to live C120 (read-back verified).
- Fire record C123 cleared; 121, 122 and 124 had none. Checkpoint cleared; guard 0.
- Re-read after: cycleCount 120, no `unemployedCatchUpCycle`, 0 marked rows, no `unemployed.*` rows on the ECL, the 6 condition rows as live (`logs/close.log`).
- **SANDBOX 1004 is free for the lead to mark.**

`push.sh` checks:
- PROD equals main in all 25 changed files.
- The staged list is the base list plus `./utilities/unemployment.js`.
- Exactly the 26 files differ from base.
- The marker `engine.390` is in all 26.
- The base has no `unemployment.js` and no `runUnemployedCatchUp_`.
- The pull-back from the bench is byte-identical to the manifest (both arms).

Main has not moved in engine files since the branch's merge base `8d17a0cce`.

## Plant (b only, after the sync, before the first fire)

- `cols.js`: the ledger has 58 columns, with `UnemployedSinceCycle` and `LastPay` present and 0 rows marked; Citizen_Archive carries both columns.
- `plant.js`: World_Config row 412 `unemployedCatchUpCycle` = 122, a number, read back.
- `lines.js --target bench --apply`: **READBACK 18/18 rows exact; fixes 6/6; loader lines 1490 → 1508, skipped 1 → 1 (R8)**.

**Attempt 1 failed before any fire.** The bench Event_Content_Ledger grid was exactly 1,617 rows, and the 18-row append past it returned "exceeds grid limits". The 6 condition edits had already landed. I added an `appendDimension` step to this folder's copy of `lines.js` (it prints `GRID ...`), re-ran from a fresh live sync and re-planted (`logs/b121-attempt1/`). **The live write (`lines.js --target live --apply`, after the PROD push) will hit the same error if live's tab grid is also full.** The original in `2026-12-10-e390-u8/` lacks the step. This copy also finds the two helpers that are now top-level in `generateCitizensEvents.js` (`grab()`); the original throws "no contentDialTermShare_" against `0d55be6ab`.

## C122 catch-up vs the prediction (`predict-bench-c121-for122.json`, made on the bench after C121)

| | Predicted | Read back |
|---|---|---|
| Counts line | 72 / 11 retire / 61 Unemployed / 1 skipped | `engine.390 catch-up C122: {"selected":72,"retired":11,"unemployed":61,"skipped":1}` |
| Cells (`check-catchup.js`) | 576 | **576 / 576**, 0 mismatched rows; 0 other rows marked or newly Retired |
| `[Retired]` / `[Unemployed]` lines | 11 / 61 | 11 / 61, none outside the prediction |
| Skip list POP-00508/509/510/01058 | unchanged | unchanged |

- The 11 retirees are the plan's U11 ids.
- The selection is the 12-10 68 plus four rows:
  - **POP-00135** and **POP-00954**: Active with no employer on live now.
  - **POP-01130**: the same, and his C121 diff below differs in title as well.
  - **POP-00972**: RoleType now reads **"Unemployed"** on live (it was "Waterfront Resident" at 12-09). The plan's rule (§Task 3 step 8, "left") no longer holds for him; the code selected him and put him on benefit (Income 33,440 → 13,376). This is a sim call for the lead / builder, not a bench defect.
- C121 and C123 carry no catch-up line.

## U8 lines (R1–R8)

| | b C121 | b C122 | b C123 |
|---|---|---|---|
| `unemployed.*` lines (R1 0 / R2 3–25 / R3 1–15) | **0** | **12** (composure 2, warmth 3, openness 2, outabout 2, sociability 1, drive 1, integrity 1) | **3** |
| R4 on a non-Unemployed row / family rule broken | 0 | 0 | 0 |
| R5 FIX lines on an Unemployed or Retired row | 0 | 0 | 0 (arm a, without the fixes: 2, on retirees POP-00440 and POP-00755) |
| R6 at-work lines on Unemployed rows (workLines' two rules + reach2's word list) | 0 / 0 rows | 0 of 225 lines | 0 of 105 lines |
| R7 tag ≠ the graded tag | 0 | 0 | 0 |

- R9: `scripts/unemployment.test.js` passes 63/63, including 5.7 (`logs/unemployment-test.out`).
- Outside R6's readers: one coded line tagged `act:shift`, "counted the register twice before closing up, just in case", fell on an Unemployed Barista (POP-01235) at C122. It is the crime-carry pool at `generateCitizensEvents.js:2549`, open to every resident of the hood, and is on PROD as well. It is a candidate for the U22-style treatment.
- `check-workflag`: the `place:BIZ` tags on Unemployed rows are customer errands (C122: 6, C123: 3).

## Status and pay (`reads/b12*-post-c12*.json`)

- C122 transitions: Active → Unemployed 61, Active → Retired 11. 61 rows carry both columns.
- C123:
  - 32 of the 61 hired: all Active, with both columns cleared.
  - Pay: 29 hired at ≥ 1.05 × LastPay. The other 3 are field changes onto the new field's priced entry job: POP-01137 and POP-01233 (Youth mentor → Records Clerk, 0.99 / 1.00 × LastPay, the same as 12-10) and POP-01130 (Electrician → Sales Associate, 0.62).
  - Tags: `Career-Hired` 26, `Career-FieldChange` 6.
  - The 29 still out have Income unchanged.
  - One layoff, POP-00884 (Oakland Hospital, 127,400), matched all five cells: Unemployed, LastPay 127,400, Income 50,960, Former BIZ-00015, since 123.
- No `[Benefit-Ended]` line (R9 holds: it cannot fire within 26 Cycles).
- Seed deck: C122 has 2 carryover seed rows whose CitizenEvents quote "Still looking for steady work." (12-10: 0). C123: 0. Hooks: 0. Outside the rule; noted.
- The engine.380 rule (`check-e380.js`) has 1–2 violations a fire, none on an Unemployed row: minors who "volunteered a shift", a catch-up retiree's PostCareer "old coworker" line, and an archived recipient (POP-00851).

## engine.369 Task 3 at C121

a and b log the same line, `{"retired":43,"lines":25,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}`, which equals the 12-13 bench. Both arms have 25 `[Retired]` lines.

## a vs b at C121 (`RESULTS-tabdiff-c121.txt`)

60 tabs are identical, 2 are the same but for time stamps, 31 differ.

- **Planted:** World_Config (the plant + 3 engine.390 dials seeded + lastRun) and Event_Content_Ledger (+18 rows, 6 condition edits).
- **First divergence: the career-phase matcher.** Base arm a hired three Active rows with no employer: POP-00135 (BIZ-00003), POP-00954 (BIZ-00093) and POP-01130 (BIZ-00005, as Sales Associate). In b the hire pool is Status Unemployed only, so they wait and are caught up at C122. Everything before it is equal: world-event names, Chaos_Cars, and Phase-4 retirement / birth / death / hospital lines.
- **Downstream of that draw:** the night's media, sighting, food and city events; V3 event neighborhoods; MigrationDrift 13 vs −2; household formation and moves; casino, bonds, dial folds; decks; Business_Ledger headcounts (the three hires); Care_Justice_Census (1 visit). The 18 new pools also change every ECL key's share.

## Files

- Logs: `logs/stage{1..4}.log`, `logs/fire-*.out`, `logs/push-*.log`, `logs/close.log`, `logs/predict-c122.out`, `logs/catchup-c122.out`
- Reads: `reads/`
- Snapshot hashes: `snaps/`
- Full snapshots: `/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e390rb/snaps/`
- Kit adapted from `2026-12-14-e408-bench/` and `2026-12-10-e390-bench/`; the originals are untouched.
- Readers new to this folder: `u8.js` (R1–R7), `cols.js`, `coldiff.js`.
