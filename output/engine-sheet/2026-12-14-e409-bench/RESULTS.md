# engine.409 bench — work lines only for workers (rerun 2026-12-14 17:33–17:58, engine-sheet)

The 13:21 run was stopped mid-fire (logs in `logs-aborted/`); this rerun reset first (each arm: live sync, clear C121–C124 + checkpoint, guard0).

- a = PROD stage 152 (`stage152.sha256`), b = + 7 files at `36f3c31a9` (branch e409-work-lines) + bench plant: Event_Content_Ledger rows 1107 / 1605 → lifestate=working (read back exact).
- Pushes: PROD pull = stage 152 both times; staged b differs in exactly the 7 files; pull-backs byte-identical (`bench-pushed-base.sha256`, `bench-pushed-cand.sha256`). Base restored after, pull-back identical; final live sync verified; C121–C124 cleared.
- Fires: a C121 PASS 230 s, b C121 PASS ~230 s; Engine_Errors 10/10, no new; ghost-skips 13/13.
- `read.js` READ PASS: b — 0 ruled work lines / 'a workplace accident' on a citizen without work (4 ruled-text lines, all on citizens with work); a — 1 ruled-text line, 0 on a citizen without work (this week's live base did not hit the case; the fix's catch is proven by the suite, 23/23); rows 1107 / 1605 carry lifestate=working on the bench tab.
- `RESULTS-tabdiff.txt` (a vs b): 59 tabs identical, 2 by time stamps, 32 differ; C121 life lines a 3,468 / b 3,422, 1,016 citizens' lines differ; first split 71 lines into the week (a worker's sports.as draw).
- Arm c (advisor 12-14, `run-c.sh`, 18:01–18:15): candidate code, NO plant, C121 from the same live sync. PASS, 0 new Engine_Errors. `RESULTS-tabdiff-ac.txt` (a vs c): 81 identical, 4 by time stamps, 8 differ, LifeHistory_Log 1 line: POP-00824 (Retired, UNTRACKED, Security Guard) 'stayed cautious after hearing last night felt tense' → 'noticed the neighborhood was still buzzing from last night' — his pool lost the shift line, the same roll landed on another allowed line; the rest follows from that one line (dials, hooks, digest). So the code keeps the draw count; the a/b cascade is the plant — row 1107 leaving retirees' pools for every working citizen's pool shifts their picks under the same rolls. Expected of a pool change.
- `read.js` re-run with real ages (worldYearBase 2039 + SimYear 3; teens reach education / youth): unchanged, READ PASS.
- Sandbox: base restored (pull-back identical), final live sync verified, C121–C124 cleared.
