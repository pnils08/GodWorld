---
title: The Reported Crime Count Plan
created: 2026-12-12
updated: 2026-12-12
type: plan
tags: [engine, crime, newsroom, civic, draft]
sources:
  - docs/research/2026-12-09-grok-crime-system.md §Builder ruling, finding 3
  - docs/plans/2026-12-10-crime-readers-know-the-data-set.md G17, Q2, Changelog 2026-12-10
  - phase03-population/updateCrimeMetrics.js:683-711 (reporting model), :959-995 (deriveReportingSignal_)
  - utilities/ensureCrimeMetrics.js:220-236 (crimeMetricsRowData_, 13 columns)
  - output/beats/Crime_Metrics.jsonl (git history C106–C119), Care_Justice_Census.jsonl (C110–C119)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.399"
  - "[[2026-12-10-crime-readers-know-the-data-set]] — where the row came from"
---

# The Reported Crime Count Plan

**Builder's words (2026-12-10):** "Save it" (the reported count, asked who should see it; grok research §Builder ruling). **(2026-12-12),** asked what the police chief and the crime desk see — A the reported count only, B both side by side, C the full count for everyone and the reported count for the chief only: **"A,"** · asked what the clearance rate means to a reader under A (C119: 84 reported × 0.22 ≈ 18 against 30 arrests) — A leave the rate as it is, B show readers arrests divided by the reported count (≈ 0.36): **"B"** · Varek's Civis journal, full or reported: **"Stay full count"** · close engine.376 (the cleared-case count) into this row: **"Yes"**

Bound rulings: arrests stay drawn from all crime ("All crime", 2026-12-10, no change to the arrest base; the 2026-09-29 rarity stands). A cron is a life in the world; never hand it Civis's method (2026-12-10, memory untracked-crime-is-the-city-not-a-gap).

**Goal:** each Cycle every hood's reported incidents, the reporting rate and the clearance a reader sees (arrests ÷ reported) are saved on Crime_Metrics; every reader path that shows incidents or clearance today shows the reported pair instead; the full count and the engine's clearance keep driving charges, arrests and next week's carry, and reach no reader.

**Rows:** engine.399 (engine.376 closed into it 2026-12-12) · **Owner:** research-build · **Files owned by this row outside the engine:** scripts/cron-desk-writer.js (one entry in `SHEET_READ_DROP_COLS`, the newsroom pipeline's file).

## Ground truth (2026-12-12, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Reported count = round(true × reportingRate × reportingMult) per hood; rate and mult are one citywide signal (base 0.62; storm / celebration lower it, chaos / media raise it; rate 0.2–0.9, mult 0.6–1.4 at the source) | updateCrimeMetrics.js:683-690, :959-995 |
| G2 | `out.reportedIncidentCount`, `reportingRate`, `reportingMultiplier` exist in memory on each hood's metrics; the sheet row is 13 columns, none of them | updateCrimeMetrics.js:705-709; ensureCrimeMetrics.js:220-236 |
| G3 | Phase 4 charges read the full count in memory (`S.crimeMetrics.byNeighborhood[h].incidentCount`), not the sheet | careJusticeService.js:219, :273 |
| G4 | The engine reads last week's row back: `prev.clearanceRate` (the carried clearance) and `prevM.incidentCount` — IncidentCount and ClearanceRate keep their meaning; the reader pair goes in new columns | updateCrimeMetrics.js:679, :252; ensureCrimeMetrics.js:200-212 |
| G5 | Crime_Metrics is written as a range intent from column A in Phase 3 (executed Phase 10); arrests (`judicialIntakes`) exist only from Phase 4 | ensureCrimeMetrics.js:353-400; careJusticeService.js:288-290 |
| G6 | B on C110–C119 at the base rate 0.62 (the real weekly rate was never saved): 220 hood-weeks, reported 0 never, arrests > reported never; hood quantiles 0.25–0.50, small hoods jump (Baylight 0.0 → 1.0 at C118–C119); city 0.30–0.37, equal to the engine's mean clearance ÷ 0.62 within 0.05 | Crime_Metrics git history + Care_Justice_Census, computed 2026-12-12 |
| G7 | ReportingRate gives the full count back (reported ÷ rate); it is saved on the row and dropped from every reader path | consequence of A |
| G8 | Table-dump readers print every column: the chief's table (`Object.keys(crime[0])`), and sheet_read, which allowlists Crime_Metrics and drops per-tab columns through `SHEET_READ_DROP_COLS` | workerWake.js:384-386; cron-desk-writer.js:940, :950, :1027-1031 |

### Every reader of incidents or clearance (grep of the five dirs, each line opened)

| Reader | Today | Under A + B |
|---|---|---|
| Safety slice (Torres) | IncidentCount, ClearanceRate per hood + deltas vs prev; the custody trail's demand number | ReportedIncidents, ReportedClearance; deltas read prev's reported columns, absent → no delta |
| Chief (worker wake) | whole tab; high/low per column; Citywide by Cycle: incidents total, mean clearance | whole tab less IncidentCount, ClearanceRate, ReportingRate; Citywide: reported total, arrests ÷ reported |
| DA (worker wake) | Neighborhood, IncidentCount, ClearanceRate, … | ReportedIncidents, ReportedClearance |
| Work-wake crime pack | IncidentCount, ClearanceRate | the reported pair (the pack is dead today — no wake runs it) |
| Civic voice packets (+ voice workspaces) | incidents, clearanceRate per hood; totals, mean | the reported pair; city clearance = Σ arrests ÷ Σ reported |
| Initiative packets | incidents | ReportedIncidents |
| Civic office slice | incidents per hood, city mean | ReportedIncidents |
| Cycle packet (Phase 10; read by desk packets, post-cycle review) | Incidents, ClearanceRate (city) | reported total, Σ arrests ÷ Σ reported |
| Export artifacts | totalIncidents, avgClearanceRate | the same two as the cycle packet |
| sheet_read (every desk with the tool) | the raw row | the raw row less IncidentCount, ClearanceRate, ReportingRate |
| Civis journal (Varek) | "recorded incidents rose / fell" on IncidentCount | unchanged — full count ("Stay full count", Q2) |
| Dashboard `/api/neighborhoods` | ClearanceRate | unchanged — the builder's own screen (visual-qa reads it) |
| Reporting-gap story seed | "gap between reported and actual incidents" | held — never fired C101–C119 (crime-readers plan) |

## Design (engineering calls)

1. **Phase 3, the row.** CRIME_METRICS_HEADERS gains `ReportedIncidents`, `ReportingRate`, `ReportedClearance` at the end (the ensure appends missing headers); `crimeMetricsRowData_` writes the first two (15 cells); IncidentCount and ClearanceRate untouched. `cityWide` gains `totalReportedIncidents`.
2. **Phase 4, the clearance a reader sees.** In `careJusticeDemand_`, beside `judicialIntakes`: `reportedClearance = round2(judicialIntakes ÷ reported)`; reported 0 → blank (no rate). No cap: the quotient is what adds up (G6: never over 1). One cell intent per hood on column 16 of that hood's row; Phase 3's range write ends at column 15, so the two never overlap. City: Σ arrests ÷ Σ reported on `S.careJusticeDemand.city`.
3. **One helper for scripts.** `beatSliceKit` exports `reportedCrime(row)` → `{ incidents, clearance }` off the two new columns; every script reader calls it; a row without the columns (the switch week's prev) returns nulls and the reader prints no delta.
4. **Drops.** sheet_read: `SHEET_READ_DROP_COLS.Crime_Metrics = ['IncidentCount', 'ClearanceRate', 'ReportingRate']`; the chief's table filters the same three by one const exported from the kit.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Builder's call on what the clearance rate means to a reader under A (Q1) | rb · builder | done — "B" 2026-12-12 |
| 2 | Engine, Design 1–2: ensureCrimeMetrics.js, updateCrimeMetrics.js, careJusticeService.js; buildCyclePacket.js and exportCycleArtifacts.js city lines. Node harness: row data 15 cells, the Phase 4 quotient, blank at 0 reported | rb | not started |
| 3 | Readers per the table, Design 3–4; each changed line shown to the builder before it lands | rb | not started |
| 4 | Offline A/B on the C119 dump with the three columns planted from the harness: each reader in the table differs only in its crime lines; every other slice and worker fill byte-identical; suites (beatSlices, workerWake under the spend unlock, newsroomWakePackages) | rb | not started |
| 5 | Sandbox fire on the exact candidate after C120, live-synced: 22 rows carry the three columns; IncidentCount, ClearanceRate, census judicial intakes, COURT money identical to the base arm; 0 new Engine_Errors | rb | not started |
| 6 | PROD; read C121 | rb | not started |

## Acceptance

1. Sandbox: every row has ReportedIncidents ≤ IncidentCount, ReportingRate 0.2–0.9, ReportedClearance = census arrests ÷ ReportedIncidents to 2 dp (blank where reported 0); Phase 4 numbers identical to base.
2. Offline: no reader in the table prints IncidentCount, ClearanceRate or ReportingRate; sheet_read on Crime_Metrics returns none of the three.
3. Live C121: Torres's packet and the chief's and DA's packs carry the reported pair; nothing else in them moved.

## Pre-mortem (three Cycles after deploy)

1. **The switch week reads as a crime drop.** Readers comparing to last week would see 134 → 84. Guard: prior-week deltas read only the reported columns; the switch week has none, so no delta prints.
2. **Small hoods swing.** Baylight's 2 incidents give 0% one week and 100% the next (G6). That is the arithmetic of two incidents, and the numbers add up; not smoothed.
3. **A storm week pushes the rate past 100%.** The reporting rate drops toward 0.25 in a storm while arrests come from the full count. Not seen C110–C119; read each Cycle for four weeks; a case goes to the builder, not a hidden cap.
4. **A raw path missed.** A reader that dumps the tab whole shows the full count. Guard: the reader table is the grep of all five dirs; Acceptance 2 checks sheet_read and the chief's table directly.

## Open questions

- ~~Q1~~ **Ruled 2026-12-12: "B"** (readers see arrests ÷ reported). Was: arrests come from the full count, so a reader who multiplies the reported count by the clearance rate gets fewer arrests than the week shows (C119: 84 × 0.22 ≈ 18 against 30). Leave the rate as it is, or show readers arrests over reported?
- ~~Q2~~ **Ruled 2026-12-12: "Stay full count".** Was: Varek's Civis journal says whether "recorded incidents" rose or fell. Civis is his company and holds the full count. Keep it on the full count, or the reported count like everyone else?
- ~~engine.376~~ **Ruled 2026-12-12: "Yes"** — closed into this row: the cleared-case count is the census's per-hood arrests, saved every Cycle, B's numerator.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok crime-system review | grok | [[../research/2026-12-09-grok-crime-system]] | read-only; finding 3 is this row |

## Changelog

- 2026-12-12 (research-build) — Created; builder chose A (readers see the reported count only). Q1 on the clearance rate put to him.
- 2026-12-12 (research-build) — Q1 ruled "B": the clearance rate a reader sees is arrests divided by the reported count. Design next: hood-level series C110–C119, every raw path to the row.
- 2026-12-12 (research-build) — Design written: three new columns (reported incidents, reporting rate, reader clearance from Phase 4), one kit helper, sheet_read and the chief's table drop the engine's three. Hood series C110–C119 checked (G6). Q2 (Civis journal) open.
- 2026-12-12 (research-build) — Q2 ruled "Stay full count" (Civis journal unchanged); engine.376 closed into this row ("Yes"). agy plan review in flight.
