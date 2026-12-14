# engine.399 bench — the reported crime count (SANDBOX 1004, 2026-12-12 22:24–22:54, research-build)

Base = PROD stage 133 (@268). Candidate = stage 133 + 6 files at `07f6c793d` (branch e399). Three C120 fires, each from a fresh live sync. All PASS, 0 new Engine_Errors. Read: `read.js` → `RESULTS-read.txt`.

| Arm | Code | Result |
|---|---|---|
| a | base | PASS; Crime_Metrics 13 columns |
| b | candidate | PASS; 16 columns; 22 of 22 rows carry ReportedIncidents, ReportingRate 0.62, ReportedClearance; every row: reported ≤ incidents, clearance = census arrests ÷ reported to 2 dp; no blank, none over 1. City: incidents 135, reported 83, arrests 28, 0.34 |
| c | candidate, Temescal's row taken off the bench tab first | PASS; Temescal appended at row 23 with all 16 cells (incidents 11, reported 7, rate 0.62, clearance 0.43) — plan P1, the Phase 4 fill reaches an appended row |

**a vs b.** The two arms started from one state (a-pre vs b-pre: 0 of 93 tabs differ). After: 81 tabs identical, 6 equal but for time stamps. The 6 that differ: Crime_Metrics (the three new columns; the first 13 identical), Cycle_Packet (one cell — `Incidents: 135 → 83`, `ClearanceRate: 0.22 → 0.34`, the reported pair), and four that differ only in run-made ids or times (Cultural_Ledger id, Story_Hook_Deck HookId × 68, Riley_Digest event time stamps, one World_Config time value). Care_Justice_Census C120, City_Treasury, Judicial_Ledger, LifeHistory_Log, Neighborhood_Map, Story_Seed_Deck identical; Simulation_Ledger equal but for time stamps.

Bench restored to stage 133 (`bench-pushed-base.sha256`, pull-back byte-identical), resynced to live C119, guard 0, fire record cleared.

**PROD stage 134 @269** (22:55): staged tree = arm b's manifest byte for byte (`stage134.sha256`); pull-back byte-identical; log `logs/prod-push.log`.
