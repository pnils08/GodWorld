# agy brief — governance.63 Task 1: the dumps before the summary, the week page its own step (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-g63-task1-order.md`.** No step scripts, no sheet writes.

Commit `7382af691` — `scripts/runCycle.js`, `.claude/skills/run-cycle/SKILL.md`. Plan: `docs/plans/2026-11-29-run-cycle-serves-the-crons.md`. It acts on your post-fire finding 3. The runner suite's order assertion is edited in the working tree, not committed (guard).

What changed:
- STEPS order is now `4.1 → 5.56 → 5 → 5.57 → 5.5 …` (was `4.1 → 5 → 5.56 → 5.5`). 5.56 (dumpLedger, dumpBeatTabs, the roster gate) is unchanged apart from losing the world-view build.
- New step `5.57` "Oakland week page": `world-view/build.js` then `scripts/worldViewCheck.js`; always `ok: true`; outcome `pass` or `page-not-ready` with the first two FAIL lines. `scripts: []` so a by-hand rebuild is not blocked by the guard.
- Run on the closed C118 chain: `step 5.57 118` PASS; status still reads closed.

Attack:
1. Anything Step 5.56 reads that Step 5 or a later step writes — `dumpLedger.js`, `dumpBeatTabs.js` and everything they require (`lib/employmentRoster.js`, the Lived_Events and LifeHistory window builders): a read of `world_summary_c*`, `desk_signal_c*`, `neighborhood_texture`, `world_state.json`, `base_context`.
2. Anything that relied on the summary existing before the dumps: `lib/getCurrentCycle.js` reads the newest world summary — does either dump call it and stamp the PREVIOUS cycle when C{N}'s summary is not on disk yet? Both take the cycle as an argument — check the argument wins everywhere, including the prev/ rotation and the monotonic-stamp rule.
3. The civic tick: `cron-civic-run.js` engineInputsMissing / engineFireInfo. With the summary last, is there a window where a tick sees beats at C{N} + audit at C{N} + LAST week's summary and acts (a reader that takes "newest summary" rather than `world_summary_c{N}`)? Any other cron that keys off `beats/meta.json` alone and now runs minutes earlier relative to the summary (cron-desk-run, cron-work-wake, citizen-wake's spot pick, the dashboard).
4. The runner: `isClosed`, `nextStep`, the guard's NAMES (`scripts/runCycleGuard.js`), `closeOutcome`, `civisOutcome` — anything keyed on step position or on 5.56 coming after 5. A chain record written under the old order (C116, C117, C118) read by the new STEPS: does a closed chain now report open (no `5.57` entry) and block scripts by hand? Step id `5.57` was once the world-state fold (SKILL §5.85 note) — any old record or doc carrying a `5.57` entry with another meaning.
5. Step 5.57 always passing: a build that throws mid-write and leaves a half page; `PASS world-view C{N}` matched on stale check output; the outcome string a reader of the record expects (`status`, `closeOutcome`).
6. The SKILL text against the code: any line that still tells the session to run 5 before 5.56, or names 5.56 as the page's step.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
