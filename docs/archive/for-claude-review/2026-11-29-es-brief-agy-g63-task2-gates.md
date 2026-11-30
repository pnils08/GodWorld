# agy brief — governance.63 Task 2: gates that passed on nothing (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-g63-task2-gates.md`.** No step scripts, no sheet writes, no model calls.

Commit `3288a1c83` — `scripts/runCycle.js`, `scripts/preflightInputCheck.js`, `scripts/preMortemScan.js`, `.claude/skills/run-cycle/SKILL.md`. Plan: `docs/plans/2026-11-29-run-cycle-serves-the-crons.md` Task 2. It acts on your ready-to-fire and post-fire findings on weak gates. (Your Task 1 read is folded in `027dea2d1`.)

What changed:
- Pre-flight: a `loadSheet` failure on Sports Feed, Intake, Initiative Tracker or Coverage Ratings goes to `readFailed`, which sets NOT READY (exit 1). Was a warning, exit 0. Proof run: a planted Intake failure → `NOT READY`, exit 1.
- Pre-mortem: `tp.error` (live tab list unavailable) is pushed to `critical`. Was a warning under SAFE TO RUN.
- Step 1 detail: regex now takes `<Team>_Player_Data: N players written…` and `<Team>: no players in the folder…`, plus a count of the lines under `skipped:`.
- Step 4: `baseline_briefs_c{N}.json` must be written this run and parse as a list.
- Step 5: writer exit 0; summary and desk signal both mtime ≥ step start; `desk_signal.meta.cycle === N`; the summary contains `Neighborhood_Map cycle N`.
- Step 5.5: lines `<hood>: possible metric/system-word leak` on stderr → first run `ok:false, outcome 'retry'`; a run whose prior record is `retry` and still warns → `ok:true, outcome 'warned'`.
- Step 5.8: exit 0 and `base_context.json` written this run, then the cycle stamp.

Attack:
1. False stops at a real fire. Each new condition against what the script really writes on a good run: does `buildWorldSummary.js` ever exit non-zero after writing both files (a late warning path)? Is `Neighborhood_Map cycle N` printed on every summary, including a week with a sparse map? Is `baseline_briefs` always an array (not `{briefs: []}`) — check `engineAuditor.js`'s writer and `cron-civic-run.js`'s `mustJson` reader. Does `buildDeskPackets.js` rewrite `base_context.json` every run or skip when unchanged? Does `engineAuditor.js` skip rewriting the briefs on an idempotent re-run (mtime < t0 → false stop)?
2. Pre-flight: tabs the fire reads that are still loaded outside `loadSheet` or inside a `.catch` that returns `[]` — a failed read reported as "0 rows". `Advancement_Intake1`, `World_Config`, any optional read. The runner's quota retry (`QUOTA_RE`, Step 1 in `QUOTA_RETRY_STEPS`): does the READ FAILED line carry text the regex matches, so a quota blip retries instead of stopping?
3. Pre-mortem: other fail-open paths left — `changesSinceLast` git error, `known_gaps.json` unreadable (treated as empty: more warnings or fewer criticals?), bench tab list, an unresolved since-date. Which of them can hide a CRITICAL.
4. Step 5.5's two arms: `prior` is the record of the last run of this step — after a `retry` then a clean run then a later re-run that warns, which arm? A `retry` record left from a previous attempt hours earlier. stderr format: is the leak line exactly two-space indented under `[warn] metric/system-word check:` (`buildNeighborhoodTexture.js:629`)? Does the texture file from the FIRST (warned) run stay on disk for the wakes while the step reads failed — and is that worse or the same as before?
5. Step 1 regex: a team name with a space or apostrophe; the `skipped:` block's shape (`gridironCards.js:294`) against my split.
6. SKILL gate lines against the code for Steps 1, 2, 5, 5.5.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
