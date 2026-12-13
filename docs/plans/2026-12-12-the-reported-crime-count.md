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
  - output/beats/Crime_Metrics.jsonl, Care_Justice_Census.jsonl (C119 dump)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.399"
  - "[[2026-12-10-crime-readers-know-the-data-set]] — where the row came from"
---

# The Reported Crime Count Plan

**Builder's words (2026-12-10):** "Save it" (the reported count, asked who should see it; grok research §Builder ruling). **(2026-12-12),** asked what the police chief and the crime desk see — A the reported count only, B both side by side, C the full count for everyone and the reported count for the chief only: **"A,"** · asked what the clearance rate means to a reader under A (C119: 84 reported × 0.22 ≈ 18 against 30 arrests) — A leave the rate as it is, B show readers arrests divided by the reported count (≈ 0.36): **"B"**

Bound rulings: arrests stay drawn from all crime ("All crime", 2026-12-10, no change to the arrest base; the 2026-09-29 rarity stands). A cron is a life in the world; never hand it Civis's method (2026-12-10, memory untracked-crime-is-the-city-not-a-gap).

**Goal:** each Cycle every hood's reported incident count and the reporting rate are saved on Crime_Metrics, and every crime reader (Torres's safety slice, the chief's and DA's wakes, the work-wake pack, civic voice and initiative packets, the civic office slice, the Civis journal) is shown the reported count where it shows incidents today; the full count keeps driving charges and arrests unseen.

**Rows:** engine.399 · **Owner:** research-build

## Ground truth (2026-12-12, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Reported count = round(true × reportingRate × reportingMult) per hood; rate and mult are one citywide signal (base 0.62; storm / celebration lower it, chaos / media raise it; rate clamped 0.2–0.9, mult 0.5–1.5) | updateCrimeMetrics.js:683-690, :959-995 |
| G2 | `out.reportedIncidentCount`, `reportingRate`, `reportingMultiplier` exist in memory on each hood's metrics; the sheet row is 13 columns, none of them | updateCrimeMetrics.js:705-709; ensureCrimeMetrics.js:220-236 |
| G3 | Phase 4 charges read `S.crimeMetrics.byNeighborhood[h].incidentCount` (the full count) in memory, not the sheet | careJusticeService.js:219, :273 |
| G4 | C119: full 134; reported at the base rate ≈ 84; arrests 30; mean clearance shown 0.22. 30 / 84 = 0.36 | C119 dump, computed 2026-12-12 |
| G5 | Readers of IncidentCount: buildSafetySlice.js:32, :42 (deltas vs prev) and the custody trail (beatSliceKit.js:1008); workerWake.js:393, :459; cron-work-wake.js:140; buildCivicVoicePackets.js:399; buildInitiativePackets.js:389; buildCivicOfficeSlice.js:315, :321; civisJournal.js:217-218 | grep of the five dirs 2026-12-12 |
| G6 | Reporting-gap story seeds already compare reported to true in the same Cycle ("Significant gap between reported and actual incidents") | applyStorySeeds.js:828-841 |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Builder's call on what the clearance rate means to a reader under A (Q1) | rb · builder | done — "B" 2026-12-12 |
| 2 | Engine: ReportedIncidentCount + ReportingRate appended to CRIME_METRICS_HEADERS and crimeMetricsRowData_; ensure appends the headers; IncidentCount unchanged | rb | not started |
| 3 | Readers (G5) show the reported count where they show incidents; prior-week deltas read the prior row's reported count, absent → no delta | rb | not started |
| 4 | Offline A/B on the C119 dump with planted reported counts; suites | rb | not started |
| 5 | Sandbox fire on the exact candidate after C120 (live-synced): 22 rows carry both columns, IncidentCount and Phase 4 arrests identical to base | rb | not started |
| 6 | PROD; read C121 | rb | not started |

## Acceptance

1. Sandbox: every Crime_Metrics row has ReportedIncidentCount ≤ IncidentCount-scale and ReportingRate in 0.2–0.9; the census's judicial intakes and court money identical to the base arm.
2. Offline: each G5 reader prints the reported count, never IncidentCount; every other slice byte-identical.
3. Live C121: Torres's packet and the chief's pack carry the reported count.

## Open questions

- ~~Q1~~ **Ruled 2026-12-12: "B"** (readers see arrests ÷ reported). Was: arrests come from the full count, so a reader who multiplies the reported count by the clearance rate gets fewer arrests than the week shows (C119: 84 × 0.22 ≈ 18 against 30). Leave the rate as it is, or show readers arrests over reported?

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok crime-system review | grok | [[../research/2026-12-09-grok-crime-system]] | read-only; finding 3 is this row |

## Changelog

- 2026-12-12 (research-build) — Created; builder chose A (readers see the reported count only). Q1 on the clearance rate put to him.
- 2026-12-12 (research-build) — Q1 ruled "B": the clearance rate a reader sees is arrests divided by the reported count. Design next: hood-level series C110–C119, every raw path to the row.
