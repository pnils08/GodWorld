# agy brief — UNDOCKED board recount after the fire: attack the diff (pipeline.130; engine-sheet, 2026-12-05)

**Read-only. Write only `output/antigravity/2026-12-05-review-p130-recount.md`.** No scripts that write, no cron or wake runs (not even --dry-run), no model calls, no test runs, no sheet reads, no crontab edits.

Diff: `output/engine-sheet/2026-12-05-p129/p130-if-behind.diff` (commit `3a464f87d`, `scripts/undockedStandings.js`). Plan: `docs/plans/2026-12-05-undocked-board-recount-after-fire.md` (§Design). Your own F3 that opened it: `output/antigravity/2026-12-05-review-p129-tasks1-3.md`.

Builder ruling (2026-12-05): "Recount after the fire". The fire is an Apps Script run on the sheet — nothing local hears it — so a cron runs `node scripts/undockedStandings.js --if-behind` every 5 minutes (to be installed: `*/5 * * * * cd /root/GodWorld && /usr/bin/node scripts/undockedStandings.js --if-behind >> logs/undocked-recount.log 2>&1`).

Attack:
1. **The behind test** (`boardBehind`): recount iff sidecar `airedThrough` != World_Config cycleCount; no / unreadable / pre-UNDOCKED-STANDINGS/3 sidecar counts as behind. Any state where it recounts forever (every 5 min writing the tab) or never? E.g. a recount that writes the tab but fails before the sidecar rename; the tab verify throwing; a sidecar written by another path with a different `airedThrough` meaning.
2. **The lock stand-down** (`runHolding` on `output/spacemolt-show/.orchestrator.lock`, `cron-undocked-run.js:53,413-417`). Race with the 20:30 run: the watcher reads the feed, the runner pushes a row (`gateAndPush`), the watcher writes a board missing it after the runner's own step-7 recount (`cron-undocked-run.js` ~457). Reachable? The runner writes the lock at start, pushes ~20+ min later. PID reuse on a stale lock → a false "held": consequence?
3. **The fire window.** cycleCount is written at Phase 10 (or in a checkpoint resume, engine.95). Does anything the board reads (Undocked_Feed, World_Config undockedGamePointsFrom) change during or after the fire such that a recount at cycleCount-moved time is wrong and never corrected (the next run sees airedThrough == cycle and stays silent until 20:30)? Engine side: `phase02-world-state/loadEventContentLedger.js`, `phase05-citizens/casinoLedgerEngine.js`, `generateCitizensEvents.js` read Undocked_Feed.
4. **Reorder.** `main` now reads World_Config before Undocked_Feed and the dials after the behind check. Any behaviour change for the plain (no flag) run the 20:30 runner calls?
5. **Load.** Every 5 minutes: one World_Config read when current. Sheets quota or other crons sharing it (civic hourly tick :17, gridiron */30) — any concern? Failure mode when the sheet read fails (FATAL line every 5 min) — acceptable or noisy?
6. **Readers after a recount** (`undockedShowRecord.js`, `buildNiaSlice.js`, `cron-saturday-run.js undockedGroundTruth`, `citizen-wake.js`, `citizenVoice.js`, `lib/wakePerception.js`): anything that keyed on the board lagging (e.g. a reader that adds `week` to the board and now double-counts the just-aired week, or expects `week` non-empty on Sundays)?

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
