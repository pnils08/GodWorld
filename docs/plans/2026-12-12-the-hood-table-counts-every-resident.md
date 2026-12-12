---
title: The Hood Table Counts Every Resident Plan
created: 2026-12-12
updated: 2026-12-12
type: plan
tags: [engine, population, health, newsroom, draft]
sources:
  - output/research-build/2026-12-12-p133-one-city/REPORT.md (Opus prep report, mechanism F; its main numbers re-checked at the line by rb)
  - docs/plans/2026-12-10-crime-readers-know-the-data-set.md §Ground truth — what each city number stands for (B1–B7)
  - engine-wiring card for Neighborhood_Demographics / S.neighborhoodDemographics (2026-12-12, in-session; every reader below re-opened by rb)
  - output/execution_log_c110…c119 (the engine's own `careJusticeNamed` lines)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.133"
  - "[[2026-12-10-crime-readers-know-the-data-set]] — the design session this came out of"
---

# The Hood Table Counts Every Resident Plan

**Ruling (2026-12-12):** a neighborhood's people, sick and patients count everyone who lives there — the whole hood population. Shown first as one picture of week 119 before and after. This reverses the premise of the 2026-09-20 engine.249 ruling as the code holds it ("this table tracks ~11% of the city", updateNeighborhoodDemographics.js:118-119) and the 2026-10-01 reading that the census covers a sampled table.

**Goal:** Neighborhood_Demographics adds up to World_Population every Cycle, so every count a reader meets — residents, students, sick, out of work, admissions, in care — is the city's; incidents, arrests, court money, tax-day scaling and the odds of arrest for a ledger citizen do not move; the week it changes does not read, to the engine or to a desk, as a boom or a hospital surge.

**Rows:** pipeline.133 · **Owner:** research-build

## Ground truth (2026-12-12, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | C119: table 44,781 (Students + Adults + Seniors over 22 hoods), city 412,688, ledger 1,085 living, all in table hoods. k = city ÷ table = 9.216 | output/beats/Neighborhood_Demographics.jsonl; simulation_ledger_snapshot.jsonl; World_Population |
| G2 | The city grows each Cycle by births − deaths + migration (godWorldEngine2.js:1504); the table takes only migration × table ÷ city (updateNeighborhoodDemographics.js:135) plus ±1 dice per hood (:295-313). The table can never reach the city by itself | code |
| G3 | Phase order, both entries: Phase3-Population (:695 / :2426) sets S.worldPopulation → Phase3-Crime (:699) reads last Cycle's table off the sheet → Phase3-NeighborhoodDemo (:700 / :2431) writes the table direct (ensureNeighborhoodDemographics.js:350) → Phase 4 demand reads S.neighborhoodDemographics | godWorldEngine2.js; wiring card |
| G4 | Scale-free readers (a uniform ×k cancels), each opened: incidents (`residents ÷ mean`, updateCrimeMetrics.js:471-490) and every crime ratio (:455-458, :511-513, :1113, :1208); transit (`adults ÷ Σ adults`, updateTransitMetrics.js:265); `ratePopulation = hood ÷ table × city` and `trackedShare` (careJusticeService.js:286-295) — so named arrests and OARI calls, court money and `cityHoodMultipliers_`; a citizen's own illness odds (`sick ÷ hoodPop`, generationalEventsEngine.js:1551); illness and employment envelopes (weights over means; employer depth is `(employees ÷ adults) ÷ city depth`, updateNeighborhoodDemographics.js:528-545); applyCityDynamics aggregate (:679-685, ratios); getDemographicWeightedNeighborhoods_ (same-row comparisons and ratios, ensureNeighborhoodDemographics.js:589-618); civic initiative influence (ratios, civicInitiativeEngine.js:1971-1977); initiative delivery (`hood reading ÷ city median`, now against baseline, lib/initiativePhaseContract.js:641-689); the sick story seed (`sick ÷ people` vs 0.06, applyStorySeeds.js:1171-1176); petitions (`sick ≥ people × band`, scripts/civicPetitions.js:198-213); the shift check (percent change, ensureNeighborhoodDemographics.js:514-556) | code |
| G5 | Counts that move with the table: `sick` → `careJusticeAdmitSplit_(sick, admitRate, carry)` (careJusticeService.js:270-274; `careJusticeAdmitPerSick` live 0.02) — C119 34 illness admissions → about 310; the unnamed in-care stock is a 2-Cycle window of those intakes (`careJusticeOtherHospitalStayCycles` live 2; careJusticeAccounting.js:563-570) — about 69 → 345 (switch week) → 620; BedsOccupied the same; CoveredPopulation on the census = the table | code; World_Config live read |
| G6 | **Ambulance on ledger citizens moves ×9.2.** The named pass draws Binomial(hood `hospitalIntakes`, trackedShare × dial) (chaosCarsEngine.js:977-1022; chaosCarsConfig.js:206). The engine's own expectation: 0.074–0.080 named calls a Cycle C110–C118, 0.107 at C119 (2 drawn that week, both minor). At city size: about 0.78 a Cycle (rb arithmetic on the C119 dump: 0.084 → 0.777). Outcomes: 55% minor injury, 25% medical emergency → Status `critical`, 20% workplace accident → `hospitalized` (chaosCarsConfig.js:208-211; chaosCarsEngine.js:582-583). A critical citizen rolls 40% deceased a Cycle (60% past three Cycles) (generationalEventsEngine.js:112-115, :858-869). Per sim year, expected: calls 4 → 40; hospital-grade 2 → 18; critical 1 → 10. Record so far: Hospital_Ledger holds 5 admissions ever (3 at C105–C106, 2 Oaks injuries at C119); the ledger snapshot holds no deceased row | execution logs; code; Hospital_Ledger live read 2026-12-12 |
| G7 | Hospital talk-back: `careJusticeHospitalStrain_` = last Cycle's city beds ÷ the mean of up to 8 contiguous complete Cycles before it; excess over `hospitalStrainBand` (live 0.25) × gain (0.02), capped, is added to the illness rate (careJusticeAccounting.js:930-1000; applyDemographicDrift.js:219-236). Unguarded, beds 68 → 345 → 620 read as ratio 5–9 for weeks. MethodVersion is written on every census row and read by nothing (grep) | code |
| G8 | Reader scripts that put this week's counts beside last week's: `K.prevTabRows(root, 'Neighborhood_Demographics')` in buildHealthSlice.js:88 (and :55 spike share — a ratio), buildNeighborhoodSlice.js:86, buildTrendsSlice.js:129, buildSchoolsSlice.js:90; scripts/civisJournal.js:194-203 (its own read); lib/discordLookups.js:449 (`prevDemo`). One function (beatSliceKit.js:208) serves four of the six | code |
| G9 | The census line a desk reads carries its own arithmetic: "N in care at the open; … admissions → … left care → … in care at the close" (beatSliceKit.js:1000-1012). A ramp through the 2-Cycle window keeps that arithmetic whole; a one-step restatement would need a Corrections entry the line does not print | code |
| G10 | School money: `postPublicSchools_` bills Students × `publicSchoolYearlyCostPerChild` ÷ 4 (updateNeighborhoodDemographics.js:758-780). The dial is 0 on live (read 2026-12-12); engine.396 is engine-sheet's row. A per-child cost is sized right by a full head-count | code; World_Config |
| G11 | The census city row's CoveredPopulation = Σ hoods + ledger citizens living outside the table hoods (`outsideTracked`, buildCyclePacket.js:1158-1165; 0 today, G1) | code |

Print-only readers (the count is the point; nothing to change): workerWake.js, seatWake.js, buildCivicVoicePackets.js, buildInitiativePackets.js, buildNeighborhoodCards.js, lib/discordLookups.js:176-191, dashboard/server.js:998, world-view/build.js:389, cascadeAudit.js (its table-vs-city line now agrees).

## Design (engineering calls)

1. **One tie, every Cycle, no switch branch.** At the end of `updateNeighborhoodDemographics_`'s hood loop, before the schools step and the write: k = S.worldPopulation.totalPopulation ÷ Σ(Students + Adults + Seniors). Every hood's five counts × k; the people columns settled by largest remainder so the table sums to the rounded city figure exactly; Sick ≤ people and Unemployed ≤ Adults kept. The week it ships k ≈ 9.2; every week after k ≈ 1.002 (G2). No threshold, no flag, no number to tune.
2. **The shift check compares like with like.** The snapshot taken at the top (:58-70) is multiplied by the same k before `calculateDemographicShifts_` — a restatement of the count is not a hood growing.
3. **The census says its basis changed, and the hospital's unnamed stock steps once.** `CARE_JUSTICE_METHOD_VERSION` cj-2 → cj-3 in the same push. In the first cj-3 Cycle the hospital window reads old-method history as no number (the first-census rule, careJusticeCensus.test.js case 1): in care = stay × this Cycle's intakes, the difference from the opening a Correction, the block balanced. Custody's window is untouched. The talk-back's middle ends at a version change the way it ends at a non-complete Cycle; four Cycles `warming`, then a middle of city-size beds (ratio ≈ 1). The reader's hospital line that one Cycle carries admissions and the close — no opening, no exits (beatSliceKit.js `censusTrail`).
4. **Last week is not a baseline across the change.** `prevTabRows` for Neighborhood_Demographics leaves the five head-counts off the prior rows when the census MethodVersion at the prev dump's Cycle differs from the current dump's (lib/censusBasis.js); the school columns still read against last week; the neighborhood slice prints every hood's line uncompared; civisJournal.js and discordLookups.js take the same test. One week, then normal. If the change Cycle's census row is missing the test claims no change (known hole; Task 6 reads for it).
5. **Migration.** `appliedMigration249 = migration × table ÷ city` stays; it now reads ≈ 1. The end tie absorbs the difference, so this week's migration still decides which hoods gain, and the total is the city's.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **The tie.** phase03-population/updateNeighborhoodDemographics.js: a pure `tieHoodTableToCity_(demographics, previous, cityPopulation)` (Design 1–2) called after the hood loop; throws on a city figure ≤ 0 (the :134 guard already does); one log line (table before, city, k). Comments :118-135 and the header trued; version tag bumped. New suite `hoodTableCity.test.js`: exact sum; each hood's share and its sick / unemployed / student ratios within rounding; a pure rescale yields 0 shifts; a k ≈ 1 week; caps hold; a seeded (tiny) table lands at city size the same fire. Existing suites green: illnessEnvelope, employmentEnvelope, perHoodDynamics, hoodIdentityRemainder, schoolDrift, crimeCarryForward | rb | built `bfc61e63b` on p133-one-city — hoodTableCity 45/0; on week 119's real table: sum 412,688, sick 15,485, shares held |
| 2 | **The census version and the talk-back.** utilities/careJusticeAccounting.js: cj-3; `careJusticeHospitalStrain_` reads MethodVersion per city row and ends the middle where it differs from the head row's. phase03-population/applyDemographicDrift.js `readHospitalCensusTail_`: MethodVersion added to `names`. Suite cases: 8 cj-2 Cycles at ~68 then cj-3 345, 620, 620… → `warming` × 4 then `ok` with applied 0; an all-cj-2 tail reads as today. `basis: 'hood-table'` strings stay (still the hood table; CENSUS_SPLIT_COLS readers untouched) | rb | built `9aec006de` — hospitalTalkback 79/0 |
| 3 | **Readers across the change.** scripts/beatSliceKit.js `prevTabRows` (Design 4) + scripts/civisJournal.js:194 + lib/discordLookups.js `prevDemo`; stale words trued: buildWorldSummary.js:222-225, judicialLifecycle.js:503-506 comment. beatSlices.test.js / civisJournal.test.js cases: a cj-2 prev against a cj-3 current prints no week-over-week figure on the four slices; same-version weeks unchanged | rb | built `8f0e4f9ad` + `15193f03a` — beatSlices PASS, discordLookups 72/0; civisJournal.test.js not run (spend guard) |
| 4 | **Bench, SANDBOX 1004, the exact candidate, fresh live sync.** Fire A (the switch week): table sum = city exactly; every hood's share of the table as before to rounding; Crime_Metrics IncidentCount, arrests, COURT money, the named cop-car expectation, tax multipliers = the base arm; illness admissions ≈ sick × 0.02; `demographicShifts` no larger than the base arm's; talk-back `warming`, applied 0; 0 new Engine_Errors. Fire B (the next Cycle on that state): k within 1% of 1; in care ≈ 2 × admissions; no drift in any ratio. The `careJusticeNamed … ambulance expected=` line recorded from both. Queues behind the bench's version clearing and engine.286's wide arms **Done 12-12:** three fires PASS, 0 new errors, every check met — `output/research-build/2026-12-12-p133-bench/RESULTS.md` | rb | done |
| 5 | **Shown, then PROD.** The bench's before / after per hood shown first (the weekly write is 22 rows × 5 columns — an engine write, on his go). Unblocked 12-12 (both calls ruled); waits on Task 4. PROD push, DEPLOY_HISTORY §PROD, stub map, SHEETS_MANIFEST (Neighborhood_Demographics line), ENGINE_COUPLING_MAP, the engine.249 note **Done 12-12 14:06:** each hood shown, go given; main fast-forwarded (`9fb6b4a80`), PROD stage 127 @262, truth docs written | rb | done |
| 6 | **Live read**, the first fire after PROD and the fourth after it: table = city; desks' first slices carry no week-over-week jump; the talk-back leaves `warming` with applied 0; named ambulance draws against the expectation in G6 **How the desks cover it (2026-12-12: tracked, nothing said to them):** for the first four weeks on the full count, what the health, neighborhood, schools and trends desks, the Lives desk, the hospital and EMS workers and the weekly summary print about residents, sick, admissions and in care — each read beside what it was handed, and reported | rb | not started |

## Acceptance

1. Table sum = World_Population.totalPopulation on every fire — bench fires A and B, then live.
2. Base arm vs candidate on fire A: Crime_Metrics, the census's judicial intakes and the `careJusticeNamed cop_car` expectation identical (all settled before the ambulance's named draws move the random stream — P3); COURT rows and tax-day multipliers read for size; Neighborhood_Demographics ratios (sick ÷ people, unemployed ÷ adults, age mix) per hood within rounding.
3. No `hospital-strain` change and no demographic-shift hook attributable to the restatement on fire A, B, or the first four live fires.
4. The health, neighborhood, schools and trends slices built offline on the bench dumps for the switch week print no "vs C<N>" count comparison across the version change; the week after they do.
5. Suites green (Task 1–3 lists).

## Pre-mortem

1. **"Rounding breaks a hood."** A 526-person hood ×9.216 with five rounded columns can leave Sick > people or shift a share. Attack: largest remainder on the people columns, caps, share test per hood (Task 1).
2. **"The census rejects the new table."** `planCareJusticeCensus_` invariants (opening = last closing; beds ≤ in care) do not read CoveredPopulation across Cycles (careJusticeAccounting.js:355-366). Attack: fire A's census `complete`.
3. **"Four warming weeks hide a real surge."** The talk-back is off for four Cycles. Attack: stated here; the alternative (rescaling history rows) rewrites recorded census rows — not done.
4. **"A desk still sees the jump."** Reporter memory, canon search and the raw `sheet_read` carry last week's printed counts; the scripts' guard does not reach those. Q2.
5. **"The ±1 dice are now meaningless."** Aging / birth / death dice (:295-313) move single people in hoods of 25,000. True; they were texture at table size and are noise at city size. Not in this job.
6. **"Twice the migration."** City migration is already in the city total; the table adds it again before the tie. Attack: Design 5 — the tie rescales to the exact total; fire B's k shows it.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| One-city prep report | Opus agent | `output/research-build/2026-12-12-p133-one-city/REPORT.md` | read-only; F recommended; its "ambulance stays 0.048 → 0.348" are hospital-grade outcomes, not calls (G6) |
| Wiring card | engine-wiring | in-session 2026-12-12 | read-only; every non-print reader re-opened (G4, G5, G8) |
| Diff review | Opus agent | in-session 2026-12-12 (codex-rb not up; agy-rb on its quota screen) | SHIP-WITH-FIXES — 5 findings, each checked at the line by rb; 3 folded `50dfb2b21`, 2 are Q1 / Q2 |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The table counts every resident, tied weekly | ruling 2026-12-12 · rb | this plan; REPORT §4 |
| A2 | Incidents, arrests, court money, tax multipliers and named arrests are scale-free | agent · rb | G4 |

| A3 | The neighborhood slice dropped every hood's line across the change, and its test passed on nothing (review #1) | reviewer · rb | folded `50dfb2b21` |
| A4 | The tie wrote a non-number count as 0 (review #5) | reviewer · rb | folded `50dfb2b21` — throws |
| A5 | The in-care stock ramped over two Cycles (69 → 345 → 620), a second surge week the reader guard did not cover (review #2, part) | reviewer · rb | folded `50dfb2b21` — one step, Design 3 |

| A6 | Ledger citizens take the city's ambulance odds (shown per year: about 40 calls, 18 hospital stays, 10 critical, about 6 deaths, against 4 / 2 / 1 / under 1 today). The hospital serves small to large issues; minor ones (a cold, a sprained wrist) are fine to track | ruling 2026-12-12 | G6 |

| A7 | Nothing is said to the newsroom on the change week. Last week's paper printed 36 admissions and 69 in care (C119 health copy); what a desk writes beside the new figures is its own | ruling 2026-12-12 | output/cron-compare/civic_c119_lila-mezran_packet-v2_anthropic-claude-sonnet-5-5.md |
| A8 | What the old table counted: seeded 2026-01 as the ledger's own citizens per hood (ensureNeighborhoodDemographics.js:371-466), then each hood took an equal slice of the whole city's migration every Cycle (`migration / liveHoodCount`, removed by engine.249 `c15e4d3e7`), then grew at the city's pace. It matched no group: C119 Temescal 2,784 on the table, 57 ledger citizens, about 25,700 at city size. "~11% of the city" was its measured size on 2026-09-20, not a design | rb, at the line | git show c15e4d3e7; G1 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The ramp never clears the talk-back band | rb | Task 2 suite case + fires A, B | Design 3 |
| P2 | Named ambulance calls land near 0.78 a Cycle | rb | the `careJusticeNamed` line on fires A, B | G6 |
| P3 | More named ambulance draws shift the random stream after Phase 4, so the base arm and the candidate differ downstream for that reason alone (review #3) | reviewer · rb | fire A: compare Phase 3 tabs and the census's judicial intakes exactly; read Phase 5+ tabs for size, not equality | chaosCarsEngine.js:1005-1018 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Hold the ambulance's reach on ledger citizens where it is (a second, ambulance-only exposure dial on World_Config, set from the measured table ÷ city) | REPORT §3.3 · rb | named hospital stays and deaths stay at today's rarity | dropped — ruled 2026-12-12: ledger citizens take the city's odds |
| N2 | The ±1 aging / birth / death dice at city size | rb | — | parked (trigger: a hood's age mix is asked to move) |
| N3 | `publicSchoolYearlyCostPerChild` bills the full student count (×9.2 against a value sized to the old table); 0 on live (review #4) | reviewer · rb | the dial is set per child of the whole city when engine.396 arms it | held — engine.396's hold; noted on its plan at Task 5 |
| N4 | The workers' census-by-Cycle tables (workerWake.js:338-361) and the weekly summary line print admissions 36 → about 310 with nothing said (review #2, rest) | reviewer · rb | — | closed — ruled 2026-12-12: nothing is said to the newsroom; what a desk writes about the change week is its own |
| N5 | A named draw is with replacement: at ten times the draws one citizen can be hit twice in a Cycle | reviewer (inferred) | — | parked (trigger: two hits on one citizen in a Cycle are seen) |

## Open questions

- None open.

## Changelog

- 2026-12-12 (research-build) — Created on the one-city ruling. Readers opened from the wiring card; ambulance consequence measured from the engine's own logs (G6) and put as Q1; design: one weekly tie, census version bump, talk-back middle ends at the version change, last week no baseline across it.
- 2026-12-12 (research-build) — Tasks 1–3 built on branch p133-one-city (worktree /root/gw-p133; Opus agent, checked at the line by rb). Design 4 changed in the build: across the method change the prior hood rows keep every column but the five head-counts (no state word on a desk's page; the school table still reads against last week). Suites green beside main; civisJournal.test.js blocked by the spend guard, not routed around. G1 note: the tracked dump in a fresh worktree is C117 (table 44,471); the C119 figures are main's working copy.
- 2026-12-12 (research-build) — Diff review (Opus agent, adversarial) folded on the branch `50dfb2b21`: hood lines print uncompared across the change; the hospital stock steps once with a Correction instead of ramping; the tie throws on a non-number count. Acceptance 2 narrowed for the random-stream shift. Bench scripts ready (`output/research-build/2026-12-12-p133-bench/`, dry run clean against stage 126); the bench waits on the sandbox's version clearing.
- 2026-12-12 (research-build) — Q1 ruled: ledger citizens take the city's ambulance odds; N1 (the hold) dropped. Said with it: the hospital helps with small to large issues and minor ones are fine to track — today a minor ambulance call writes no hospital record (chaosCarsEngine.js:582-583); no row opened for that. Bench started 12:31 (a = stage 126, b / c = `50dfb2b21`).
- 2026-12-12 (research-build) — Q2 ruled: nothing is said to the newsroom. Asked what the old count counted — traced (A8). No open questions; PROD waits on the bench.
- 2026-12-12 (research-build) — Task 6 widened: how the desks and workers cover the full count is tracked for four weeks and reported; nothing is said to them.
- 2026-12-12 (research-build) — Task 4 done: bench a / b / c PASS on `50dfb2b21`. Table = city on both candidate fires (k 9.234, then 1.002); shares and rates held; crime, transit, judicial and every ledger citizen identical to the base arm; admissions 35 → 308; in care 69 → 614 in one step with 238 corrections, then 619; talk-back warming on the next fire; named ambulance expected 0.069 → 0.756. Bench back on stage 126, resynced.
- 2026-12-12 (research-build) — Reader side run on the bench's own tabs (RESULTS.md §Reader side): change week prints no head-count comparison, no hospital opening or exits; the week after they return. Merged with main in the worktree (`fdc779732`, the four engine files byte-equal to the benched ones), suites green. Noted: a minor ambulance line carries `[Health]` (natural-death roll ×1.5 while it is in the life text) — under one death a year at ten times the calls, inferred. Left before the merge to main: `civisJournal.test.js` (spend guard — unlock asked).
- 2026-12-12 (research-build) — Task 5 done. Each neighborhood's people and sick shown before / after (18 hoods at about 20–26 thousand; Uptown, Lake Merritt, KONO and Baylight near 5 thousand — the old table's shares, kept); go given: full counts for city data. Landed on main by fast-forward, PROD stage 127 @262 at 14:06 (staged tree = the bench manifest, pull-back byte-identical). The Civis journal change shipped with its suite not run (spend guard). Row to §2: read C120.
- 2026-12-12 (research-build) — G6 correction: for a target not in work the ambulance's accident outcome is gated off, so the split is small call 68.75% / emergency 31.25% (0.55 / 0.25 of 0.80; chaosCarsConfig.js:205-213, engine.404 plan G4). The small-visit work moved to engine.404.
