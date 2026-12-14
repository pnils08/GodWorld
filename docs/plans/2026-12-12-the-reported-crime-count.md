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

**Builder's words (2026-12-10):** "Save it" (the reported count, asked who should see it; grok research §Builder ruling). **(2026-12-12),** asked what the police chief and the crime desk see — A the reported count only, B both side by side, C the full count for everyone and the reported count for the chief only: **"A,"** · asked what the clearance rate means to a reader under A (C119: 84 reported × 0.22 ≈ 18 against 30 arrests) — A leave the rate as it is, B show readers arrests divided by the reported count (≈ 0.36): **"B"** · Varek's Civis journal, full or reported: **"Stay full count"** · close engine.376 (the cleared-case count) into this row: **"Yes"** · the Oakland week flight, reported pair or full count: **"Probably the reported pair"** · the storm-week seed, keep / stop / new words ("Calls to police ran low this week. Why aren't residents calling it in?"): **"New words approved"** · the milder seed, "Fewer calls to police than usual this week. Trust or fatigue? Community voices needed.": **"Your words approved"**

Bound rulings: arrests stay drawn from all crime ("All crime", 2026-12-10, no change to the arrest base; the 2026-09-29 rarity stands). A cron is a life in the world; never hand it Civis's method (2026-12-10, memory untracked-crime-is-the-city-not-a-gap).

**Goal:** each Cycle every hood's reported incidents, the reporting rate and the clearance a reader sees (arrests ÷ reported) are saved on Crime_Metrics; every reader path that shows incidents or clearance today shows the reported pair instead; the full count and the engine's clearance keep driving charges, arrests and next week's carry, and reach no reader.

**Rows:** engine.399 (engine.376 closed into it 2026-12-12) · **Owner:** research-build · **Files owned by this row outside the engine:** world-view/build.js + world-view/template.html (`NUM_CRIME` and its labels, engine-sheet's infrastructure.19 told by note 2026-12-12: docs/for-claude-review/2026-12-12-rb-note-es-e399-flight-crime-card.md), phase07-evening-media/applyStorySeeds.js (the two reporting-gap seed lines), scripts/cron-desk-writer.js (`privateRowsOff`, the newsroom pipeline's file) and scripts/cityFeedWriter.js (`rowLine`, the daily news pipeline's file) — one column drop each.

## Ground truth (2026-12-12, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Reported count = round(true × reportingRate × reportingMult) per hood; rate and mult are one citywide signal (base 0.62; storm / celebration lower it, chaos / media raise it; the clamps are 0.2–0.9 and 0.6–1.4, but the lowest the signal reaches is storm + celebration, rate 0.44 × mult 0.87 = 0.38; agy F5 §5) | updateCrimeMetrics.js:683-690, :959-995 |
| G2 | `out.reportedIncidentCount`, `reportingRate`, `reportingMultiplier` exist in memory on each hood's metrics; the sheet row is 13 columns, none of them | updateCrimeMetrics.js:705-709; ensureCrimeMetrics.js:220-236 |
| G3 | Phase 4 charges read the full count in memory (`S.crimeMetrics.byNeighborhood[h].incidentCount`), not the sheet | careJusticeService.js:219, :273 |
| G4 | The engine reads last week's row back: `prev.clearanceRate` (the carried clearance) and `prevM.incidentCount` — IncidentCount and ClearanceRate keep their meaning; the reader pair goes in new columns | updateCrimeMetrics.js:679, :252; ensureCrimeMetrics.js:200-212 |
| G5 | Crime_Metrics is written as a range intent from column A in Phase 3 (executed Phase 10); arrests (`judicialIntakes`) exist only from Phase 4 | ensureCrimeMetrics.js:353-400; careJusticeService.js:288-290 |
| G6 | B on C110–C119 at the base rate 0.62 (the real weekly rate was never saved): 220 hood-weeks, reported 0 never, arrests > reported never; hood quantiles 0.25–0.50, small hoods jump (Baylight 0.0 → 1.0 at C118–C119); city 0.30–0.37, equal to the engine's mean clearance ÷ 0.62 within 0.05 | Crime_Metrics git history + Care_Justice_Census, computed 2026-12-12 |
| G7 | ReportingRate gives the full count back (reported ÷ rate); it is saved on the row and dropped from every reader path | consequence of A |
| G8 | Table-dump readers print every column: the chief's table (`Object.keys(crime[0])`); the reporters' sheet_read (`toolSheetRead`, applies `privateRowsOff` + `SHEET_READ_DROP_COLS`); the workers' sheet_read (`workerWake.sheetRead`, applies `privateRowsOff` only — agy F1); the city feed writer's record_read (`rowLine`, strips only the census split — agy F2). `privateRowsOff` is the one function both sheet_reads share; it already takes the census split off Care_Justice_Census | workerWake.js:384-386, :830-837; cron-desk-writer.js:950, :991-1005, :1027-1031; cityFeedWriter.js:35, :155-160 |
| G9 | Intents keep their values by reference: `createWriteIntent_` stores the array it is handed (no copy) for range and append alike, and nothing executes before Phase 10 | writeIntents.js:66-71, :120-134, :175-188 |
| G10 | A storm week can make reported 0 with an arrest (a 2-incident hood: storm cuts incidents to 1, 1 × 0.46 rounds to 0, carry gives 1 arrest) or arrests over reported (3 incidents, storm + celebration: reported 1, arrests 2) — agy F5 §5, on C119 rows. No storm C100–C119 (Cycle_Weather), which is why G6 saw neither | agy review §5; Cycle_Weather.jsonl |

### Every reader of incidents or clearance (grep of the five dirs, each line opened)

| Reader | Today | Under A + B |
|---|---|---|
| Safety slice (Torres) | IncidentCount, ClearanceRate per hood + deltas vs prev; the custody trail's demand number | ReportedIncidents, ReportedClearance; deltas read prev's reported columns, absent → no delta |
| Chief (worker wake) | whole tab; high/low per column; Citywide by Cycle: incidents total, mean clearance | whole tab less IncidentCount, ClearanceRate, ReportingRate; Citywide: reported total, arrests ÷ reported |
| DA (worker wake) | Neighborhood, IncidentCount, ClearanceRate, … | ReportedIncidents, ReportedClearance |
| Work-wake crime pack | IncidentCount, ClearanceRate | the reported pair (the pack is dead today — no wake runs it) |
| Civic voice packets | incidents, clearanceRate per hood; totals, mean | the reported pair; city clearance = Σ arrests ÷ Σ reported |
| Initiative packets | incidents | ReportedIncidents |
| Civic office slice | incidents per hood, city mean | ReportedIncidents |
| Cycle packet (Phase 10; read by desk packets, post-cycle review) | Incidents, ClearanceRate (city) | reported total, Σ arrests ÷ Σ reported |
| Export artifacts | totalIncidents, avgClearanceRate | the same two as the cycle packet |
| sheet_read — reporters and workers (`privateRowsOff`) | the raw row | the raw row less IncidentCount, ClearanceRate, ReportingRate |
| City feed writer record_read (`rowLine`) | the raw row | the raw row less the same three |
| Oakland week flight (world-view build + template) | Incidents, Clearance rate on each hood's card | the reported pair (Q3); `NUM_CRIME` + the label map, owned by this row, engine-sheet told by note |
| Civis journal (Varek) | "recorded incidents rose / fell" on IncidentCount | unchanged — full count ("Stay full count", Q2) |
| Voice workspaces crime table | `eveningCtx.crimeSnapshot` | unchanged — no writer anywhere (grep), a dead input |
| Dashboard `/api/neighborhoods` | ClearanceRate | unchanged — the builder's own screen (visual-qa reads it) |
| Reporting-gap story seed | "Significant gap between reported and actual incidents" — fires on a storm week (agy F4; gap 0.62 − 0.46 = 0.16 ≥ 0.12) | the strong seed's words → "Calls to police ran low this week. Why aren't residents calling it in?" (Q4); the milder seed → "Fewer calls to police than usual this week. Trust or fatigue? Community voices needed." (Q5) |

## Design (engineering calls)

1. **Phase 3, the row.** CRIME_METRICS_HEADERS gains `ReportedIncidents`, `ReportingRate`, `ReportedClearance` at the end (the ensure appends missing headers); `crimeMetricsRowData_` writes the first two (15 cells); IncidentCount and ClearanceRate untouched. `cityWide` gains `totalReportedIncidents`.
2. **Phase 4, the clearance a reader sees (revised for agy F5).** Phase 3's `crimeMetricsRowData_` writes all 16 cells, the last blank, and `batchUpdateCrimeMetrics_` keeps each hood's queued row array on `S.crimeMetricsRowCells[hood]` (the same array the range or append intent holds, G9). In `careJusticeDemand_`, beside `judicialIntakes`: `reportedClearance = round2(judicialIntakes ÷ reported)`, reported 0 → blank; written into that array at `header.indexOf('ReportedClearance')`, never a hard 16. No sheet read in Phase 4 (the suite's ctx has no `ss`); a missing array is one log line and the cell stays blank. A new hood's append carries the cell the same way. City: Σ arrests ÷ Σ reported on `S.careJusticeDemand.city`. No cap: the quotient is what adds up; over 1 is possible in a storm week (G10) and is printed as it is.
3. **One helper for scripts.** `beatSliceKit` exports `reportedCrime(row)` → `{ incidents, clearance }` off the two new columns; every script reader calls it; a row without the columns (the switch week's prev) returns nulls and the reader prints no delta.
4. **Drops (revised for agy F1–F2).** One const, `CRIME_ENGINE_COLS = ['IncidentCount', 'ClearanceRate', 'ReportingRate']`, exported from the kit. `privateRowsOff` takes them off Crime_Metrics (both sheet_reads, as it does the census split); `rowLine` in the city feed writer skips them on Crime_Metrics; the chief's table filters them.
5. **A blank is said, never a zero (agy F6).** The chief's Citywide by Cycle reads the reported columns only; a Cycle whose rows lack them prints blank, not 0 (the switch week's prev). `highLow` computes ReportedClearance over the rows that have one and says how many of 22. The DA's column list names the reported pair. Civic voice packets parse a blank clearance as null, not 0, and the city clearance is Σ arrests ÷ Σ reported. The work-wake pack prints no clearance clause on a blank. The safety slice already drops a blank clearance (K.num('') is null).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Builder's call on what the clearance rate means to a reader under A (Q1) | rb · builder | done — "B" 2026-12-12 |
| 2 | Engine, Design 1–2: ensureCrimeMetrics.js, updateCrimeMetrics.js, careJusticeService.js; buildCyclePacket.js and exportCycleArtifacts.js city lines. Node harness: row data 16 cells (blank last; '' when a caller passes no reported fields — `seedCrimeMetricsFromProfiles_`), the quotient lands in the queued array for an update row and an appended hood, blank at 0 reported, over 1 kept, no `ss` in Phase 4 | rb | done on branch e399 `dd2d2e76c` (engine399ReportedCrime 21/0; crimeCarryForward 62/0 with two pins moved on purpose; careJusticeService 42/0) |
| 3 | Readers per the table, Design 3–5; each changed line shown to the builder before it lands | rb | built on e399 `0b28a6f3d` + `fc63e8441`: each reader switches on the column (a row with ReportedIncidents → the reported pair and the drops; without → as today), so readers land with the engine push and no window opens; unplanted C119 slice byte-identical to main. Lines shown to the builder 2026-12-12 |
| 4 | Offline A/B on the C119 dump, the three columns planted (base rate 0.62, census arrests), switch week and week two | rb | done 2026-12-12 on e399 `3908eb7a8`: with no columns every reader is byte-identical to main (safety slice, chief, DA, both sheet_reads, record_read, flight); planted: the reported pair everywhere, engine three off every raw path, switch-week blanks, week-two deltas. Caught and fixed: a comment had swallowed record_read's map; the chief's label changed before the switch. Suites: engine399ReportedCrime 22/0, crimeCarryForward 62/0, careJusticeService 42/0, careJusticeCensus 122/0, judicialLifecycle 157/0, beatSlices PASS, engine395ChaosDesk 35/0, workerWake 41/0, cityFeedWriter 23, cron-desk-writer PASS, cron-work-wake 58/0, newsroomWakePackages PASS (guarded suites under the builder's unlock, no model call) |
| 5 | Sandbox fire on the exact candidate after C120, live-synced: 22 rows carry the three columns; IncidentCount, ClearanceRate, census judicial intakes, COURT money identical to the base arm; 0 new Engine_Errors | rb | done 2026-12-12 (not held for C120 — no ruling behind the wait): base stage 133 vs `07f6c793d`, three C120 fires PASS, 0 new errors; arms from one state; engine columns, census, treasury identical; 22 of 22 rows filled; appended hood filled (P1) — `output/research-build/2026-12-12-e399-bench/RESULTS.md` |
| 6 | PROD; read C120 (the first live fire with the columns) | rb | PROD stage 134 @269 2026-12-12 22:55, readers on main `924f09c22`; read C120 Sun 2026-12-13 |

## Acceptance

1. Sandbox: every row has ReportedIncidents ≤ IncidentCount, ReportingRate 0.2–0.9, ReportedClearance = census arrests ÷ ReportedIncidents to 2 dp (blank where reported 0); Phase 4 numbers identical to base.
2. Offline: no reader in the table prints IncidentCount, ClearanceRate or ReportingRate; the reporters' sheet_read, the workers' sheet_read and record_read on Crime_Metrics return none of the three; the chief's switch-week Citywide row prints blank, not 0.
3. Live C121: Torres's packet and the chief's and DA's packs carry the reported pair; nothing else in them moved.

## Pre-mortem (three Cycles after deploy)

1. **The switch week reads as a crime drop.** Readers comparing to last week would see 134 → 84. Guard: prior-week deltas read only the reported columns; the switch week has none, so no delta prints.
2. **Small hoods swing.** Baylight's 2 incidents give 0% one week and 100% the next (G6). That is the arithmetic of two incidents, and the numbers add up; not smoothed.
3. **A storm week pushes the rate past 100%, or leaves it blank.** Possible (G10), not seen C100–C119 (no storm). Read each Cycle for four weeks; a case goes to the builder, not a hidden cap.
4. **A raw path missed.** The first draft missed two (agy F1, F2) and the flight (F3). Guard: one const, applied in the shared `privateRowsOff`; Acceptance 2 checks every raw path directly; a new tool that reads Crime_Metrics raw must take the const.
5. **IncidentTrend and enforcement headroom stay on the full count.** The cycle packet's two context ratios (agy §3) are ratios, not counts; in a storm week the reported count falls while the trend holds. Held, New concepts N2.

## Open questions

- ~~Q1~~ **Ruled 2026-12-12: "B"** (readers see arrests ÷ reported). Was: arrests come from the full count, so a reader who multiplies the reported count by the clearance rate gets fewer arrests than the week shows (C119: 84 × 0.22 ≈ 18 against 30). Leave the rate as it is, or show readers arrests over reported?
- ~~Q2~~ **Ruled 2026-12-12: "Stay full count".** Was: Varek's Civis journal says whether "recorded incidents" rose or fell. Civis is his company and holds the full count. Keep it on the full count, or the reported count like everyone else?
- ~~Q3~~ **Ruled 2026-12-12: "Probably the reported pair".** Was: The Oakland week flight shows each neighborhood's incidents and clearance rate on its card. Show the reported pair there too, or the full count (it is a page for people, like your dashboard)? The flight is engine-sheet's job (infrastructure.19); a change rides there.
- ~~Q4~~ **Ruled 2026-12-12: "New words approved"** — "Calls to police ran low this week. Why aren't residents calling it in?" Was: The underreporting story seed fires on a storm week with the words "Significant gap between reported and actual incidents. Why aren't residents calling it in?" (and a milder one). Under A no desk is handed an "actual" count. Keep the seed as it is, stop it, or new words for your approval?
- ~~Q5~~ **Ruled 2026-12-12: "Your words approved".** Was: The milder storm seed reads "Underreporting pattern detected. Trust or fatigue? Community voices needed." Draft: "Fewer calls to police than usual this week. Trust or fatigue? Community voices needed."
- ~~engine.376~~ **Ruled 2026-12-12: "Yes"** — closed into this row: the cleared-case count is the census's per-hood arrests, saved every Cycle, B's numerator.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok crime-system review | grok | [[../research/2026-12-09-grok-crime-system]] | read-only; finding 3 is this row |
| agy plan review | agy | `output/antigravity/2026-12-12-review-e399-plan.md` | HOLD — F1–F6 checked at the line, all held, folded |
| agy diff review | agy | `output/antigravity/2026-12-12-review-e399-diff.md` | SHIP-WITH-FIXES — F1–F4 held, folded `021f84483`; test gaps G1 (chief / DA packs) and G2 (record_read) closed by new tests; G3 (flight fixture) and G4 (executor run) left to the A/B and the bench |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | IncidentCount / ClearanceRate keep their meaning; three new columns at the end | agy · rb | review §1; G4 |
| A2 | Workers' sheet_read skips `SHEET_READ_DROP_COLS`; drop in `privateRowsOff` | agy · rb | F1; workerWake.js:837, cron-desk-writer.js:998 |
| A3 | City feed writer's record_read hands the raw row | agy · rb | F2; cityFeedWriter.js:35, :159 |
| A4 | The flight shows Incidents and Clearance rate | agy · rb | F3; world-view/build.js:423, template.html:1663 |
| A5 | The reporting-gap seed fires on a storm week | agy · rb | F4; updateCrimeMetrics.js:1075, applyStorySeeds.js:830-840 |
| A6 | A Phase 4 cell intent has no row for an appended hood and no `ss` in the suite → patch the queued array | agy · rb | F5; G9 |
| A7 | Switch-week 0, highLow drop on a blank, DA list, parseNum 0, mean-of-rates, work-wake blank | agy · rb | F6; Design 5 |
| A8 | Lowest reachable signal 0.38, not 0.2; reported 0 with an arrest and arrests > reported are reachable | agy · rb | review §5; G1, G10 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Patching the queued array reaches the sheet for both the range and the append intent | rb | **proven 2026-12-12** — bench arm b (22 updated rows) and arm c (Temescal appended, 16 cells) | G9 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Torres's tool frame still says Crime_Metrics holds "clearance rate, incident count" | agy §3 | words match the dropped surface | held — words stay true of the reported pair |
| N2 | IncidentTrend / EnforcementHeadroom off the reported count | agy §3 | storm-week consistency | held — ratios, not counts |
| N3 | `getCityWideCrimeStats_` returns engine figures if ever called | agy §1 | — | held — no caller (dead-helper cleanup is engine.400) |

## Changelog

- 2026-12-12 (research-build) — Created; builder chose A (readers see the reported count only). Q1 on the clearance rate put to him.
- 2026-12-12 (research-build) — Q1 ruled "B": the clearance rate a reader sees is arrests divided by the reported count. Design next: hood-level series C110–C119, every raw path to the row.
- 2026-12-12 (research-build) — Design written: three new columns (reported incidents, reporting rate, reader clearance from Phase 4), one kit helper, sheet_read and the chief's table drop the engine's three. Hood series C110–C119 checked (G6). Q2 (Civis journal) open.
- 2026-12-12 (research-build) — Q2 ruled "Stay full count" (Civis journal unchanged); engine.376 closed into this row ("Yes"). agy plan review in flight.
- 2026-12-12 (research-build) — agy plan review HOLD (F1–F6), every finding checked at the line and held; folded: drops in privateRowsOff + record_read, Phase 4 writes into the queued row array, blanks said never zero, G1 trued, G9–G10. Q3 (flight) and Q4 (storm seed) to the builder.
- 2026-12-12 (research-build) — Q3 ruled "Probably the reported pair" (the flight switches); Q4 "New words approved" (strong storm seed). Q5, the milder seed's words, to the builder.
- 2026-12-12 (research-build) — Built on branch e399 (worktree /root/GodWorld-e399): engine half `dd2d2e76c`, readers `0b28a6f3d`. Readers land after C121 (first Cycle with N–P). Guarded A/B waits on the unlock; Q5 open.
- 2026-12-12 (research-build) — Advisor fold: checkpoint saves only after every producer (godWorldEngine2.js checkpointGate_ after Phase10-CommitLedger), so the Phase 4 fill rides the queued array into any resume; readers reworked to switch on the column and land with the engine (`fc63e8441`); voice workspaces' crime input has no writer (left); engine-sheet noted on the flight.
- 2026-12-12 (research-build) — Q5 ruled "Your words approved" (milder storm seed, on e399). Builder OK'd the one-hour spend unlock for the guarded offline A/B (no model call).
- 2026-12-12 (research-build) — Task 4 done under the builder's unlock (no model call): guarded A/B and suites green; two reader bugs caught and fixed. agy diff review next; bench after C120.
- 2026-12-12 (research-build) — agy diff review SHIP-WITH-FIXES folded (`021f84483`): export blank, failed-write blanks never 0, blank clauses dropped, comment trued; chief / DA and record_read tests added. Next: Task 5 bench after C120, slot agreed with engine-sheet.
- 2026-12-12 (research-build) — Task 5 bench PASS (three arms, one starting state, engine numbers identical to base, appended hood proven); PROD stage 134 @269 with the readers on main. Read C120 Sun 2026-12-13: acceptance 3 moves to the switch week (C120), deltas from C121.
