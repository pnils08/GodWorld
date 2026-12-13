# agy brief — plan review, engine.399 the reported crime count (research-build, 2026-12-12)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet script. Write to `output/antigravity/2026-12-12-review-e399-plan.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-12-the-reported-crime-count.md` — read all of it. Code on `main` in `/root/GodWorld`.

Ruled and not to be argued (owner, 2026-12-12): readers see the reported incident count only (A); the clearance rate a reader sees is arrests divided by the reported count (B); arrests stay drawn from the full count; no reader is told how the record is made.

## Attack these

1. **G4 — the columns keep their meaning.** Confirm every engine read of a Crime_Metrics row (grep `getCrimeMetrics_`, `IncidentCount`, `ClearanceRate`, `incidentCount`, `clearanceRate` across phase*, utilities, lib). Is any engine read missing from the plan that a new column, or the header append, would disturb (positional reads, `getLastColumn`, `crimeMetricsRowData_` length checks, the header ensure)?
2. **Design 2 — the Phase 4 write.** `careJusticeDemand_` (`phase04-events/careJusticeService.js`) has no Crime_Metrics row map. What is the cleanest way to queue one cell per hood on column 16: does the Phase 3 range intent (`utilities/ensureCrimeMetrics.js` `batchUpdateCrimeMetrics_`, `queueRangeIntent_`) and a Phase 4 cell intent on the same row conflict in the Phase 10 executor (`utilities/writeIntents.js` and its executor)? A brand-new hood appended in Phase 3 has no row number yet — what then? The dry-run / replay entry (`runCyclePhases_` in `phase01-config/godWorldEngine2.js`)?
3. **The reader table.** Find any reader of incidents or clearance the table misses — scripts, lib, dashboard, world-view, the godworld MCP (`scripts/godworld-mcp.py`), Discord (`lib/discordLookups.js`), the gate prompts, any tool that hands a desk or worker the raw Crime_Metrics row or a cycle file carrying `totalIncidents` / `avgClearanceRate` / `incidentCount`. Name file:line.
4. **ReportingRate (G7).** Any path where it, or the full count, still reaches a desk, worker, council voice or citizen wake after the drops in Design 4?
5. **B's arithmetic.** G6 used the base rate 0.62. Can a real week (storm, celebration, chaos, media surge — `deriveReportingSignal_`) make reported 0 with arrests > 0, or arrests > reported? Give the input. Is "blank, no cap" the right engineering answer, and how does each reader print a blank?
6. **The switch week.** Readers that compare to the previous dump (`output/beats/prev/`): safety slice deltas, the chief's Citywide by Cycle, Civis journal. Can any of them print a 134 → 84 "drop"?
7. Anything in the plan wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
