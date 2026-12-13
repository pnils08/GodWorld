# agy brief — diff review, engine.399 the reported crime count (research-build, 2026-12-12)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet script. Write to `output/antigravity/2026-12-12-review-e399-diff.md`.**

Branch `e399`, worktree `/root/GodWorld-e399`. Review `git -C /root/GodWorld-e399 diff main...e399`. Plan: `/root/GodWorld/docs/plans/2026-12-12-the-reported-crime-count.md` — Design 1–5, the reader table, Acceptance, Pre-mortem. Your plan review (`output/antigravity/2026-12-12-review-e399-plan.md`) was folded; check the fold held.

Ruled and not to be argued (owner, 2026-12-12): readers see reported incidents and arrests ÷ reported; the Civis journal and the dashboard stay on the full count; the flight shows the reported pair; the two storm seeds' new words.

## Attack these

1. **The Phase 4 fill.** `phase04-events/careJusticeService.js` writes into `S.crimeMetricsRowCells[hood]` at `CRIME_METRICS_HEADERS.indexOf('ReportedClearance')`. Prove or break: that array is the one the Phase 3 range / append intent holds when Phase 10 executes (`utilities/writeIntents.js`, the executor; any copy, serialize or re-queue between Phase 3 and Phase 10 — dedupe, priority sort, the engine.95 checkpoint save and resume in `phase01-config/godWorldEngine2.js`). Is any path where the positional row write is longer or shorter than the live tab's header (the ensure appends N–P at the end; is the live tab's header order guaranteed equal to `CRIME_METRICS_HEADERS`)?
2. **The column switch.** Each reader picks the reported pair when its row/header has `ReportedIncidents`, else today's columns (`scripts/beatSliceKit.js` `hasReportedCrime` / `reportedCrime` / `withoutCrimeEngineCols`, and the inline `'ReportedIncidents' in r` checks). Find a reader that can show the full count or `ReportingRate` once the column exists, or that mixes bases in a delta or a total (safety slice prev deltas, the chief's Citywide by Cycle, `highLow`).
3. **Raw paths.** `scripts/cron-desk-writer.js` `privateRowsOff` → `crimeEngineColsOff`; `scripts/cityFeedWriter.js` `rowLine`; the chief's table. Any other path that hands Crime_Metrics or `S.crimeMetrics` (incidentCount, clearanceRate, reportingRate, trueIncidentCount) to a desk, worker, council voice, citizen wake or the flight?
4. **Blanks.** ReportedClearance blank at 0 reported: how each reader prints it (no "0%", no "null", no "undefined", no dropped column).
5. **Tests.** `scripts/engine399ReportedCrime.test.js`, the re-pinned `crimeCarryForward.test.js` 1d/12b, the new `beatSlices.test.js` and `workerWake.test.js` cases — does any prove less than its label?
6. Anything the diff gets wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
