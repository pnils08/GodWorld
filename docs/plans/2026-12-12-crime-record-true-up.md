---
title: Crime Record True-Up Plan
created: 2026-12-12
updated: 2026-12-12
type: plan
tags: [engine, crime, justice, draft]
sources:
  - docs/research/2026-12-09-grok-crime-system.md §Builder ruling (2026-12-10), findings 4–7
  - phase05-citizens/runConductEngine.js:205-370 (moral test, write path)
  - utilities/compressLifeHistory.js:1505-1509 (crimeReach)
  - phase03-population/updateCrimeMetrics.js:652-712 (levels, incident count)
  - phase04-events/careJusticeService.js:277-300, :354-400 (charges, the short model)
  - phase05-citizens/judicialLifecycle.js:182-215, :501-530, :695-712 (case door, court take)
  - live Simulation_Ledger DialState + LifeHistory_Log, read 2026-12-12
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.400"
  - "[[2026-12-12-the-reported-crime-count]] — engine.399, the base this is cut on"
  - "[[2026-12-10-crime-readers-know-the-data-set]] — where the row came from"
---

# Crime Record True-Up Plan

**Rulings (2026-12-10, docs/research/2026-12-09-grok-crime-system.md §Builder ruling):** a tracked citizen's own crime — **"Count it"** (adds to the hood's incidents, can become a charge and a court case) · incident kinds — **"Split by kind"** (property, violent, disorder) · fines — **"Fines by severity"** (a cleared unnamed charge priced by its kind's severity, not all minor) · the census — **"Mark short weeks"** (a week the model came up short shows on the row) · arrest base — **"All crime"**, no change. The dead-helper and stale-header cleanup rides this row.

Bound rulings: readers see the reported pair only (engine.399, 2026-12-12); a cron is never handed Civis's method; a case never opens without a person (judicialLifecycle.js:182-204 stays); hardship is the rarest event (2026-12-12).

**Goal:** the crime record adds up — a citizen's own crime is in the neighborhood's week, the week says what kinds of crime it was, the court's take follows the kind, and a short model week is on the census row — with no change to how much crime there is.

**Rows:** engine.400 · **Owner:** research-build · **Base:** branch e399 (engine.399 must be on PROD first; the same six files).

## Ground truth (2026-12-12, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Order in a Cycle: Phase3-Crime (incident count) → Phase4-CareJusticeDemand (charges, arrests) → Phase4-ChaosCars (named arrests) → Phase5-Conduct (moral tests) → Phase5-Judicial (cases, fines) → Phase10 census. A moral-test crime happens after the week's incidents and arrests are fixed | godWorldEngine2.js:700, :713, :714, :752, :754, :950 |
| G2 | A committed moral test writes a life line, a LifeHistory_Log row, a scandal fact, a pulse on the map's CrimeIndex; Serious / Grave file a SAFETY hook. Nothing reaches incidentCount, S.judicialEvents or the census | runConductEngine.js:300-362 |
| G3 | The crime door: `crimeReach` = 0 at integrity 30 and above (unless integrity is under 40 with composure at the bottom), 0.5 at 20, 1 at 10. Commit odds = reach × ladder | compressLifeHistory.js:1505-1509; runConductEngine.js:232-236 |
| G4 | **No one on the live ledger can commit one today.** 1,085 citizens carry dials; lowest base integrity 39.6, 14 at or under 40, 909 at or under 50, median 50. LifeHistory_Log C108–C119 (31,217 rows): Transgression-* 0, Resisted 0, BoundaryKept 26, BoundaryCompromised 10. A test fires ~3 a Cycle (cap); every one resolved as an ordinary temptation | live sheet read 2026-12-12 |
| G5 | Integrity moves −1 on a slip, +1 on a kept boundary; 10 slips against 26 kept in 12 Cycles citywide — the cohort drifts up, away from the door | G4 counts; runConductEngine.js:253-262 |
| G6 | The case door takes a receipt with a POPID and a SourceEventId and makes one case per person per Cycle; Conduct runs before Judicial, so a receipt pushed in Conduct can open the same Cycle | judicialLifecycle.js:182-215; G1 |
| G7 | IncidentCount is one integer; the three carried levels (property, violent, quality-of-life) move separately and are on the row | updateCrimeMetrics.js:652-712 |
| G8 | Unnamed cleared charges: every one fined at `cityFine_(median, 'minor')`; a hood with charges and no median income is skipped with no word; the treasury note says "N cleared charges, fined at the hood rate" | judicialLifecycle.js:501-530, :707 |
| G9 | `cityFine_` already prices minor / serious / grave; named cases carry a ChargeGravity from the chaos outcome | judicialLifecycle.js:455; chaosCarsEngine.js:114, :635 |
| G10 | Short model: tracked arrests > modelled → other 0, total revised up, `overdrawn: true`, one log line; the census row's Completeness is complete / incomplete / unavailable and has checks tied to those three values | careJusticeService.js:381-400; careJusticeAccounting.js:291-302, :417-449, :908 |
| G11 | 0 callers in phase*, utilities, scripts, lib, dashboard: `getCrimeProfile_`, `getHighCrimeNeighborhoods_`, `seedCrimeMetricsFromProfiles_` (tests only), `getCityWideCrimeStats_`. Conduct header still says "INERT PRE-DEPLOY"; the phase runner's comment says "inert until DialState deploys" | grep 2026-12-12; runConductEngine.js:44-46; godWorldEngine2.js:752 |

## Design (engineering calls — draft, before agy)

1. **A citizen's crime is in the week (ruling "Count it").** In Conduct, a Transgression-* adds 1 to the hood's incident count where every later reader takes it: `S.crimeMetrics.byNeighborhood[hood].incidentCount`, the queued Crime_Metrics row (engine.399's `S.crimeMetricsRowCells`, the same by-reference array), and the kind split (Design 2: Petty → disorder or property by its line's pool, Serious → property, Grave → violent — Q3). Whether it is cleared: one draw at the hood's own clearance rate, on a seeded rng keyed to the event (no other engine's draws move). Cleared → a receipt through `admitJudicialReceipt_` with the citizen's POPID, ChargeGravity = the test's severity, the same Cycle (G6); the census counts it as a tracked intake. Not cleared → an incident and a life line, no case. The cap, the odds and the door are not touched by this row.
2. **Kinds (ruling "Split by kind").** Phase 3 splits each hood's incident count into three whole numbers by the three levels' shares (largest remainder, no new rng draw), saved as three columns at the end of the row. Readers get the split of the reported count (engine.399 A), from the same shares.
3. **Fines by severity.** Each hood's unnamed cleared charges are split by the same shares into kinds; each kind is fined at its severity (Q2 is the kind → severity table). A hood with charges and no median income is named in the court row's `unavailable`, not skipped. The treasury note says what the charges were.
4. **Short weeks.** A marker on the census row when tracked exceeded the model — a new column, not a fourth Completeness value (G10's checks key on the three).
6. **Lower-severity crimes happen now and then (ruled 2026-12-12, Q1).** Draft, for agy to attack and one picture to the owner before the build. Today a test on a citizen above the door (everyone, G4) resolves on one roll into a kept boundary or an ordinary slip (2026-09-13 ruling 3: the slip is non-criminal, integrity −1). Proposal: a share of that slip band is a petty crime instead — `Transgression-Petty`, the petty pool's line, Design 1's count and clearance draw — the share a World_Config dial (0 = today), cut from the same roll so no draw is added or moved. Serious and Grave stay behind the door. Open at the line: (a) the petty pool mixes crimes with non-crimes ("took credit for a coworker's idea", "lied about plans") — only a line that is a crime may count as an incident (Q4, each line shown); (b) `Transgression-Petty` is integrity −4 against the slip's −1 (citizenDialMap.js:156, :270): more petty crimes pull the cohort toward the door, the cascade the conduct header's counterweight exists to stop — the share must be read against G5's drift; (c) rate at the cap of 3 resolved tests a Cycle and 10 slips in 12 Cycles: a share of one half is about one petty crime every two to three Cycles citywide.
5. **Cleanup.** The four dead helpers out (the engine.399 test that calls `seedCrimeMetricsFromProfiles_` re-pinned on `crimeMetricsRowData_`); the two stale "inert" comments trued; the 0 → 0.35 / 0 → 8 substitutions in `crimeMetricsRowData_` removed.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Q1 to the builder (G4: the door is shut for everyone) | rb · builder | done — ruled 2026-12-12: lower-severity crimes happen now and then (Design 6) |
| 2 | Wiring cards: `runConductEngine_`, `S.judicialEvents`, `cityCourtRevenue_`, Crime_Metrics readers after engine.399; Q2, Q3 to the builder one at a time | rb | not started |
| 3 | agy plan review; fold | rb · agy | sent 2026-12-12 (`docs/for-claude-review/2026-12-12-rb-brief-agy-e400-plan.md`) |
| 4 | Build on a branch cut from e399 after engine.399 is on PROD; node suites | rb | not started |
| 5 | Sandbox: base vs candidate, incident totals / arrests / census identical where no citizen crime fires; a planted bench-only low-integrity citizen for the Count-it path | rb | not started |
| 6 | PROD; read the next live Cycle | rb | not started |

## Acceptance

1. Per hood, the three kinds sum to IncidentCount, and the reported kinds to ReportedIncidents, every Cycle.
2. City incident total, arrests and census rows identical to base on a week with no citizen crime.
3. A planted citizen crime on the bench: hood incidents +1, on the row and in the kind split; cleared → one case with the POPID, one tracked intake on the census; not cleared → no case.
4. COURT row: amount = Σ kinds × that kind's fine; a hood with no median is named.
5. A bench week with tracked > modelled carries the short-week marker on its census row.

## Pre-mortem

1. **Count-it ships and never fires** (G4). The wiring is proven on the bench only; live shows nothing. Q1.
2. **The +1 lands after Phase 4** — the week's modelled arrests were drawn before the citizen's incident existed. The citizen's own clearance draw is the arrest for that incident; the hood's modelled arrests are not re-run. Census identity (other = modelled − tracked) must hold when the tracked intake is one the model did not count: Task 2 reads `careJusticeOtherResident_` for it; this is the short-week case (Design 4) by construction.
3. **Court money moves.** Fines by severity changes the COURT take every Cycle; the size depends on Q2. Shown to the builder as one before / after on C119 before the build.
4. **Readers and kinds.** Three more columns on a row whose engine columns are dropped for readers (engine.399 `CRIME_ENGINE_COLS`): the full-count kinds join the drop list; the reported kinds are the readers'.

## Open questions

- ~~Q1~~ **Ruled 2026-12-12:** lower-severity crimes by followed citizens happen now and then (Design 6). Was: No followed citizen can commit a crime today: the door opens under integrity 30, the lowest anyone has is about 40, and none was committed in the last twelve weeks. "Count it" would be wired and silent. Leave the door where it is, or should a followed citizen's crime be something that happens now and then?
- **Q2 (builder, after Q1).** Which severity each kind is fined at — property, violent, disorder against minor, serious, grave.
- **Q4 (builder).** Which petty lines are crimes and count as an incident — each line shown.
- **Q3 (builder, after Q2).** Which kind each of a citizen's three crime levels (petty, serious, grave) counts as.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok crime-system review | grok | [[../research/2026-12-09-grok-crime-system]] | read-only; findings 4–7 and the 12-10 rulings are this row |

## Changelog

- 2026-12-12 (research-build) — Created at pickup while engine.399 waits on the sandbox. Code read at the line; live read: the crime door is shut for every citizen (G4). Q1 to the builder.
- 2026-12-12 (research-build) — Q1 ruled: lower-severity crimes happen now and then. Design 6 drafted (a share of the ordinary slip band becomes a petty crime, dial on World_Config); Q4 added (which petty lines are crimes). agy plan review sent.
