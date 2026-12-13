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

**Rows:** engine.400 · **Owner:** research-build · **Base:** `main` (engine.399 is on PROD, stage 134).

## Ground truth (2026-12-12, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Order in a Cycle: Phase3-Crime (incident count) → Phase4-CareJusticeDemand (charges, arrests) → Phase4-ChaosCars (named arrests) → Phase5-Conduct (moral tests) → Phase5-Judicial (cases, fines) → Phase10 census. A moral-test crime happens after the week's incidents and arrests are fixed | godWorldEngine2.js:700, :713, :714, :752, :754, :950 |
| G2 | A committed moral test writes a life line, a LifeHistory_Log row, a scandal fact, a pulse on the map's CrimeIndex; Serious / Grave file a SAFETY hook. Nothing reaches incidentCount, S.judicialEvents or the census | runConductEngine.js:289-360 |
| G3 | The crime door: `crimeReach` = 0 at integrity 30 and above — unless integrity is under 50 with composure under 30 (the second path: 0.25 at integrity 45 / composure 10); 0.5 at 20, 1 at 10. Commit odds = reach × ladder | compressLifeHistory.js:1508-1509; citizenMemory.js:265, :270; runConductEngine.js:232-236 (agy §7.1, held) |
| G4 | **No one on the live ledger can commit one today.** 1,085 citizens carry dials; lowest base integrity 39.6, 14 at or under 40, 909 at or under 50, median 50. LifeHistory_Log C108–C119 (31,217 rows): no citizen has composure under 30, so the second path is shut too. Transgression-* 0, Resisted 0, BoundaryKept 26, BoundaryCompromised 10. A test fires ~3 a Cycle (cap); every one resolved as an ordinary temptation | live sheet read 2026-12-12 |
| G5 | Integrity moves −1 on a slip, +1 on a kept boundary; 10 slips against 26 kept in 12 Cycles citywide — the cohort drifts up, away from the door | G4 counts; runConductEngine.js:256-267; citizenDialMap.js:269-270 |
| G6 | The case door takes a receipt with a POPID and a SourceEventId and makes one case per person per Cycle; Conduct runs before Judicial, so a receipt pushed in Conduct can open the same Cycle | judicialLifecycle.js:182-215; G1 |
| G7 | IncidentCount is one integer; the three carried levels (property, violent, quality-of-life) move separately and are on the row | updateCrimeMetrics.js:652-712 |
| G8 | Unnamed cleared charges: every one fined at `cityFine_(median, 'minor')`; a hood with charges and no median income is skipped with no word; the treasury note says "N cleared charges, fined at the hood rate" | judicialLifecycle.js:509-530, :709 |
| G9 | `cityFine_` already prices minor / serious / grave; named cases carry a ChargeGravity from the chaos outcome | judicialLifecycle.js:455; chaosCarsEngine.js:114, :635 |
| G10 | Short model: tracked arrests > modelled → other 0, total revised up, `overdrawn: true`, one log line; the census row's Completeness is complete / incomplete / unavailable and has checks tied to those three values | careJusticeService.js:381-400; careJusticeAccounting.js:291-302, :417-449, :908 |
| G11 | 0 callers in phase*, utilities, scripts, lib, dashboard, world-view: `getCrimeProfile_`, `getHighCrimeNeighborhoods_`, `seedCrimeMetricsFromProfiles_`, `getCityWideCrimeStats_`, `getCrimeMetricsForNeighborhood_`, `updateCrimeMetrics_` (exact name). Stale "inert" comments: runConductEngine.js:44-46, :194-195; godWorldEngine2.js:752, :2485 | grep 2026-12-12; agy §6, §7.4 (held; Apps Script triggers outside the repo not inspected) |
| G12 | The incident count is built from the property and violent levels only (plus event and noise terms); the quality-of-life level adds no incident | updateCrimeMetrics.js:589, :690 (agy 3a, held) |
| G13 | C119: cleared unnamed charges are 1 or 2 a hood (14 hoods at 1, 8 at 2; 30 in all); violent < property < quality-of-life level in 22 of 22 hoods — a per-hood whole-number split gives 0 violent citywide. COURT C119 = $131,534 | Crime_Metrics, Care_Justice_Census, City_Treasury C119 dumps (agy 3b, reproduced) |
| G14 | By Conduct, the week is fixed: cityWide and category totals, the reader context, the queued row (ReportedIncidents, ReportingRate), Phase 4's charges / arrests / ReportedClearance, the cop-car draw. After it: the court take and the census read `S.careJusticeDemand.hoods[h].judicialIntakes`; `other = max(0, cleared − tracked)`, `overdrawn = tracked > modelled` | updateCrimeMetrics.js:316-319, :373; careJusticeService.js:280-305, :389-390; judicialLifecycle.js:522-523 (agy §1, held) |
| G15 | The conduct cohort excludes only the Deceased: a citizen in custody, with an open case, or in a hospital state can be tested. The cop-car pass withholds a receipt for a health state; a second receipt in a Cycle becomes a transition | compressLifeHistory.js:~1522; chaosCarsEngine.js:628; judicialLifecycle.js:186-194, :597, :609-611, :684 (agy 2a, held) |
| G16 | The census header check throws on a missing column (no self-arming append); four loops index the header array by position; the test pins 22 columns; `CENSUS_SPLIT_COLS` (the split kept from readers) lives in two files | buildCyclePacket.js:1131-1138; careJusticeAccounting.js:463, :605, :902, :959; careJusticeAccounting.test.js:66; cron-desk-writer.js:990; cityFeedWriter.js:157 (agy §4, held) |

## Design (engineering calls — after the agy HOLD and its re-review; no third round)

1. **A citizen's crime is in the week ("Count it"), through one function.** `crimeAddCitizenIncident_(ctx, hood, kind, cleared)` in updateCrimeMetrics.js is the only writer, called from Conduct on a Transgression-* whose line is a crime (Task 3: each line carries its kind, or none). It moves these together or nothing: the hood's `incidentCount`, `trueIncidentCount` and that kind's count +1; `reportedIncidentCount` and the reported kind +1 when cleared (an arrest is a reported crime), else `max(current, round(true × rate × mult))` — never down, so a second crime cannot erase the first one's arrest (agy re-review 2); the queued row's cells for all of these; `cityWide` and the category totals; the reader context's two counts and `reportingGap`; `S.careJusticeDemand.hoods[h]` `charges`, `reportedIncidents` and, when cleared, `judicialIntakes`; `demand.city` `charges`, `judicialIntakes`, `reportedIncidents`; then `reportedClearance` for the hood, the row cell and the city by engine.399's arithmetic. Not moved, on purpose: the arrest carry and the OARI counts (a citizen's draw must not bleed into next week's modelled arrests), the cop-car pass (already run), and the context's trend / capacity ratios (Phase 3 readings against last week). A hood not on the table: one log line, no count.
2. **Whether it is cleared, and who can be charged.** One draw at the hood's clearance rate on `ctx.rngFor` / `seededRngFor_`, salt `conduct-clearance:C<cycle>:<popId>`. No draw — the incident still counts — for a citizen whose Status is `detained` or a health state (`judicialHealthStatus_`), who has an intake in `S.judicialEvents` this Cycle, or an open case in `judicialCaseData_(ctx).open` (an investigation leaves Status Active). The conduct test fixture gains a `ctx.cache`; a missing cache stays a throw. Cleared → a receipt through `admitJudicialReceipt_` (`sourceSystem: 'conduct'`, gravity = the test's severity); the case opens the same Cycle.
3. **Kinds ("Split by kind"; Q2 ruled).** Three kinds — property, violent, disorder (the quality-of-life level) — by the three levels' shares of the week's unchanged total. Exact every Cycle: `target_k = carry_k + share_k × count`, the count's whole numbers given out by largest remainder of the targets, `carry_k' = target_k − given_k`; the three carries are signed, start at 0 and always sum to 0 (the arrest carry's floor pattern does not sum — agy re-review 6). The carries live in three columns on Crime_Metrics, so a checkpoint resume and a bench resync carry them with the row (PropertiesService would not — re-review 7). Reported kinds: the same method on ReportedIncidents from the same shares, its own three carries. Full-count kinds and all carries join `CRIME_ENGINE_COLS`; the reported kinds are the readers'. The comments at updateCrimeMetrics.js:410, :589 say the total comes from the property and violent levels and the kinds are its reading by the three levels' shares (ruled).
4. **Fines by severity (Q3 ruled A: disorder minor, property serious, violent grave).** Money needs no whole-number split: each hood's unnamed take = cleared × Σ(kind share × that kind's fine). Shares ride on `S.careJusticeDemand.hoods[h]` from Phase 4 (a fixture without them → all minor, as today). The treasury note keeps `<N> cleared` at its first character (beatSliceKit.js:901 reads it there) and appends the kinds and any hood skipped for no median; skipped hoods go in a `skipped` list on the court result, not `unavailable` (which logs "no court row this Cycle").
5. **Short weeks.** One census column at the end, set on a judicial row when tracked exceeded the model. With it: an append-only header ensure before the Phase 10 check; '' on every other row and on blanked rows; out of the count fields; the 22-column test pin moved on purpose; the column added to `CENSUS_SPLIT_COLS` in both files (G16).
6. **Cleanup.** The six dead helpers out and the comment at ensureCrimeMetrics.js:250 with them; the four stale "inert" comments trued; `crimeMetricsRowData_` writes '' for a missing response time or clearance instead of 8 / 0.35, with a new pin on those two cells (crimeCarryForward.test.js:94, :100 pin only the length and the tail; both move with the new columns).
7. **Dropped 2026-12-12: lower-severity crimes now and then.** Left to fit; it does not fit this row: four of the eight petty lines are not crimes; a petty tag is integrity −4 against the slip's −1, three times the scandal weight, a crime pulse on the hood's map, a salient wake slot; the conduct counterweight does not reach the slip band (agy §5, every claim held). Count-it stays wired and silent until a citizen reaches the door (G4).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Q1 (G4: the door is shut for everyone) | rb · owner | done — ruled 2026-12-12: lower-severity crimes now and then, then left to fit; dropped (Design 7) |
| 2 | agy plan review, fold, one re-review of the fold | rb · agy | done 2026-12-12 — HOLD (33 claims, all held) folded; re-review HOLD (13 findings, the load-bearing nine opened at the line, all held) folded in place; no third round |
| 3 | Q2 (kinds), Q3 (fine levels, A) and the conduct lines' kinds ruled | rb · owner | done 2026-12-12 — all 18 marks approved as shown |
| 4 | Build on a branch cut from main (engine.399 is on PROD); node suites; agy diff review | rb | done 2026-12-12 — branch e400 (worktree /root/GodWorld-e400), 8 engine files + 3 node readers; suites pass; agy SHIP-WITH-FIXES, five findings opened at the line, all folded (a47b0eddb) |
| 5 | Sandbox: a = PROD, b = candidate, c = candidate + bench plant | rb | done 2026-12-13 — all PASS, 0 new Engine_Errors; Acceptance 1–4 met (b = a in incidents, arrests, census, cases; kinds sum; COURT by kind reproduced); c: three citizen crimes counted and cleared by the seeded draw into three cases. Acceptance 5's short week did not occur on the bench (0 rows); proven in node (careJusticeCensus 400-5..7). The not-cleared path proven in node only (all three planted crimes cleared) |
| 6 | PROD; read the next live Cycle | rb | LIVE stage 138 @273 (2026-12-13 00:33); read C120 |

## Acceptance

1. Per hood, the kinds sum to IncidentCount and the reported kinds to ReportedIncidents every Cycle; over 12 bench Cycles a hood's kinds track its shares.
2. City incident total, arrests and census rows identical to base on a week with no citizen crime.
3. A planted citizen crime on the bench: every G14 field moves together (row, city totals, reported pair, demand); cleared → one case with the POPID, one tracked intake, the court's unnamed count unchanged; not cleared → no case; a citizen in custody or hospital → counted, no draw.
4. COURT row: amount = Σ hoods cleared × Σ(share × fine); a hood with no median named in the note; no "no court row" error.
5. A bench week with tracked > modelled carries the short-week mark; `sheet_read` and `record_read` on the census return no such column.

## Pre-mortem

1. **Count-it ships and never fires** (G4). Proven on the bench only; live shows nothing until someone falls that far. Accepted (Design 7).
2. **One field missed in the +1.** The first draft moved one number and left six stale (agy 1a). Guard: one function, and Acceptance 3 reads every G14 field.
3. **Court money moves every Cycle** — C119 $131.5k → roughly $170k–$490k depending on Q2 / Q3. Shown to the owner as one before / after before the build.
4. **The census column breaks the Phase 10 write** on a sheet without it (G16). Guard: the header ensure, proven on the bench from a live-synced tab.

## Open questions

- ~~Q1~~ **Ruled 2026-12-12:** lower-severity crimes by followed citizens happen now and then; then left to fit the world. Dropped from this row (Design 7).
- ~~Q2~~ **Ruled 2026-12-12: yes** — three kinds; each week's total stays as it is and is split by the three levels' shares (C119: 134 incidents = property 47, violent 35, disorder 52). Disorder is the engine's quality-of-life level (nightlife, public spaces, unemployment, youth share, mood; updateCrimeMetrics.js:524-640). Was: the count is made of property and violent crime only — two kinds, or a third that would need its own source?
- ~~Q3~~ **Ruled 2026-12-12: A** — disorder at the minor fine, property at the serious, violent at the grave (C119: $131,500 → $343,042), chosen over B (violent at serious, $234,392) with the fact in front of him. Reopened the same day: The yes was conditional on it making sense, and the check behind it overstated: the three fine levels and rates are shared, but every named arrest today comes from the cop car and is graded serious (chaosCarsConfig.js:184) — no named person has been fined at minor or grave, and no violent call produces an arrest (agy re-review 9, held). C119, 30 unnamed cleared charges, today $131,500: disorder minor / property serious / violent grave → $343,042; disorder minor / property serious / violent serious → $234,392. Nothing reads the court line or the treasury balance as a gate (re-review 10).

## The conduct lines' kinds (approved 2026-12-12, as shown)

| Pool | Line | Kind |
|---|---|---|
| Petty | kept the extra change a cashier handed over by mistake | not a crime |
| Petty | took credit for a coworker's idea in a small meeting | not a crime |
| Petty | slipped a paperback into their bag without paying | property |
| Petty | fudged a number on a reimbursement form | property |
| Petty | let a friend cover a shared bill and never settled up | not a crime |
| Petty | took home office supplies that weren't theirs | property |
| Petty | lied about plans to dodge a commitment they'd made | not a crime |
| Petty | rode transit on an expired pass and shrugged it off | disorder |
| Serious | padded an expense report over several weeks | property |
| Serious | pocketed merchandise from a local shop | property |
| Serious | forged a signature to push a personal claim through | property |
| Serious | siphoned small amounts from a shared fund | property |
| Serious | sold a borrowed item and denied ever having it | property |
| Serious | took a package from a neighbor's doorstep | property |
| Grave | moved money out of an employer's accounts and covered the trail | property |
| Grave | broke into a storage unit and took what they could carry | property |
| Grave | got into a confrontation that left someone hurt | violent |
| Grave | ran a small fraud on online buyers before going quiet | property |

A line marked not a crime lands on the citizen's record as today and adds no incident and no case.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok crime-system review | grok | [[../research/2026-12-09-grok-crime-system]] | read-only; findings 4–7 and the 12-10 rulings are this row |
| agy diff review | agy | `output/antigravity/2026-12-12-review-e400-diff.md` | SHIP-WITH-FIXES — F1 conduct could arrest an inactive / traded citizen (held at the line: the patrol car excludes them, the conduct cohort does not; none exist today) → same exclusions as the patrol car; F2 independent rounding walked the carry sum (held) → third carry = minus the other two; F3 Phase 4 hood reported count skipped when null (unreachable live) → always moved; F4 malformed kind shares priced $0 (unreachable) → minor and named; F5 whitespace reading (edge) → blank. Noted, not changed: re-running a pre-engine.400 Cycle that was complete and short refuses as before (replay only) |
| agy re-review of the fold | agy | `output/antigravity/2026-12-12-review-e400-plan-rereview.md` | HOLD — 13 findings; 1–7, 9, 10, 13 opened at the line and held (5: a thrown Error, not a TypeError); folded in place: kind argument, reported never down, the full demand / context field list, guards' sources, exact split with zero-sum carries on the row, note format, base and line cites. 8 is the ruled Q2 (comments trued). 9 reopens Q3 |
| agy plan review | agy | `output/antigravity/2026-12-12-review-e400-plan.md` | HOLD — 33 claims checked at the line (Opus checker; rb re-ran the door count live): 21 held, 12 held with a correction, 0 failed; folded into G3, G11–G16 and Design 1–7. Corrections kept: a conduct test is 3–4 draws, not 2; the flight's fallback tag is "an ordinary week", not green; 2-way unrounded court take $486k |

## Changelog

- 2026-12-12 (research-build) — Created at pickup while engine.399 waits on the sandbox. Code read at the line; live read: the crime door is shut for every citizen (G4). Q1 to the builder.
- 2026-12-12 (research-build) — Q1 ruled: lower-severity crimes happen now and then. Design 6 drafted (a share of the ordinary slip band becomes a petty crime, dial on World_Config); Q4 added (which petty lines are crimes). agy plan review sent.
- 2026-12-12 (research-build) — agy HOLD folded: Count-it through one function that moves every fixed field; custody / hospital guards; kinds carry a remainder; fines as shares, no rounding; the census column's four hazards. Petty crimes dropped (left to fit; does not). Q2 to the owner.
- 2026-12-12 (research-build) — Q2 ruled yes: three kinds, the week's total unchanged, split by the three levels. Q3 (court take, C119 $131.5k → $343k) shown.
- 2026-12-12 (research-build) — Q3 ruled yes on the coherence check (same levels and rates as named defendants; court line 2.6% → 6.7% of weekly city revenue). No open questions; the build waits on engine.399's PROD.
- 2026-12-12 (research-build) — agy re-review HOLD folded in place (Design 1–4, 6); no third round. Q3 reopened: named arrests are all graded serious today, so the first coherence check overstated; two court-take pictures to the owner.
- 2026-12-12 (research-build) — Q3 ruled A. The 18 conduct lines' kinds shown to the owner.
- 2026-12-12 (research-build) — The 18 conduct lines' kinds approved as shown. No open questions; Task 4 (build) starts on branch e400 from main.
- 2026-12-12 (research-build) — Built on e400; agy diff review SHIP-WITH-FIXES, five findings folded. Acceptance 1's 12-Cycle share check is a node run (40 and 20,000 Cycles on live shares) rather than 12 bench fires. Bench harness ready.
- 2026-12-13 (research-build) — Bench PASS (three arms); PROD stage 138 @273; landed on main `9f353730b`. Read C120.
- 2026-12-13 (research-build) — Post-live reader check (static; the desk writers are spend-guarded and were not run by rb): `cron-desk-writer.js` sheet_read and `cityFeedWriter.js` record_read drop every `CRIME_ENGINE_COLS` column by header — the full-count kinds and both carries never reach a reader; a desk sees ReportedProperty / ReportedViolent / ReportedDisorder as plain fields. buildSafetySlice maps named fields only (no kind column reaches it). Acceptance 5's reader half is **code-read, not run** (agy ran cron-desk-writer.test / cityFeedWriter.test; rb did not). The run-cycle chain (preflightInputCheck, preMortemScan, engineAuditor, worldViewCheck, buildWorldSummary) reads both tabs by name — no header-count alarm; the pre-mortem's manual §4 header audit, if run before C120, will show Care_Justice_Census one column short of the code (the header ensure writes it in the fire) — expected, not a fault.
