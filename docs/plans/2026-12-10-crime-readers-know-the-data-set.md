---
title: Crime Readers Know the Data Set Plan
created: 2026-12-10
updated: 2026-12-10
type: plan
tags: [newsroom, civic, crime, justice, draft]
sources:
  - docs/research/2026-12-09-grok-crime-system.md (grok review, checked at the line 2026-12-10; builder ruling there)
  - docs/plans/2026-09-21-care-and-justice-system.md:534 (2026-09-29 rulings: the rarity; "none tracked" is the packet's line)
  - output/beats/*.jsonl C119 dump (meta.json cycle 119) — every count below read 2026-12-10
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.132"
  - "[[../research/2026-12-09-grok-crime-system]] — the review and the checks"
---

# Crime Readers Know the Data Set Plan

**Builder's words (2026-12-10):** "the way it comes out in media is that is a tracking error , when in fact its that \"civis\" engine doesnt track every citizen , so tier 5 citizens make up for most if the crime but their life is not tracked like a tier 1-4, but as crime numbers rise the threat of crime effecting tier 1-4 increases, so the crons tend to see these as data discrepancies but its not understanding the data set"

Bound rulings: 2026-09-29 (care-and-justice-system.md:534) — "the rarity is accurate, so we don't end up arresting everyone in the sim"; "none tracked" is the packet's line until the thin hoods fill. Rule (sl-rules, 2026-10-02): city-scale and tracked-scale numbers are loosely coupled, "with explicit scale attribution". In-world the record is Civis Systems', never "the engine".

**Goal:** every crime reader — Sgt. Torres's slice, the police chief's and the DA's wakes — is told, in one approved set of words from one source, what the custody numbers count: Civis Systems follows a share of the city by name, most arrests are residents it does not follow, the case ledger holds only the followed, and more incidents bring more police calls to the followed. Nothing about how often the city arrests changes.

**Rows:** pipeline.132 · **Owner:** research-build

## Ground truth (2026-12-10, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Tracked arrests 0 in every hood, every Cycle C110–C119; other-resident arrests = the total (C119: 30 of 30; custody 59, 0 tracked); Judicial_Ledger 0 rows | output/beats/Care_Justice_Census.jsonl, Judicial_Ledger.jsonl |
| G2 | Hood custody line: intakes carry "(N tracked)" only when N is truthy; the tail is names, else "tracked residents not named on this beat" when tracked occupancy > 0 (lost write / sports clock), else "none tracked". The city line already prints "(0 tracked, 30 other residents)". Shared by the hospital system (buildHealthSlice.js:152-158) | beatSliceKit.js:997-1009, :1003, :1008, :1026-1027 |
| G3 | C119 safety slice: 58 facts; the citywide custody line is fact 30, then 22 judicial hood lines (31–52), all 22 end "tracked: none tracked"; no `note` | output/cron-compare/safety_slice_c119.json |
| G4 | Torres's C119 angle input packet carries the block (22 "none tracked"); her C119 draft printed "Neither intake was a tracked individual. Both were \"other residents.\"" C115 printed "None are tracked residents. All four are \"other residents,\" in the census's wording." | output/cron-compare/civic_c119_rachel-torres_packet-v2_angle.json `inputPacket`; …_anthropic-claude-sonnet-5-5.md; output/notebooklm/daily/c115/55e3fba90f5c/sources/05-article.md |
| G5 | Torres also reads Care_Justice_Census raw by `sheet_read` (C119 tool trace) — the slice's words do not ride that read | output/cron-compare/civic_c119_packet-v2_rachel-torres.tooltrace.json; cron-desk-writer.js:786 |
| G6 | Safety slice joins only `COURT-NAMED` (named fines by case); it never calls `treasuryWeek`, so the `COURT` lump (other residents' cleared charges) is not on her slice | beatSliceKit.js:906-912; buildSafetySlice.js:87 |
| G7 | `COURT` = per hood, cleared charges less tracked arrests, each at the minor fine on the hood median; note "N cleared charges, fined at the hood rate". C110–C119 the note's N = census other-resident arrests every Cycle (the no-median skip at :523 never fired) | judicialLifecycle.js:502-527, :707; City_Treasury.jsonl vs census |
| G8 | Chief and DA census block: citywide table hands Intakes / Start / End / **Beds** / Transfers / Exits — no Tracked / Other columns; Beds blank on every judicial row (the hood table already drops beds, :349-350) | workerWake.js:338-343, :349-352 |
| G9 | Chief's "Citywide by Cycle": `Arrests: r.TotalIntakes`, no split | workerWake.js:398-404 |
| G10 | `highLow` keeps a column only when every row is a number; Hotspot is blank by design when a hood is under the city's bar (21 of 22 at C119; Temescal 51), so Hotspot never reaches his high/low; the full table hands the blank cells with no word on what blank means | workerWake.js:69-76, :384-386; ensureCrimeMetrics.js:37-38, :234 |
| G11 | The misread, in the DA's words (C118 report): "The case ledger still contains no entries. That remains a limitation of the record"; "No case-level identifiers have been supplied connecting those charges to this cycle's arrests"; "complete the charge-by-charge reconciliation"; "The bed-capacity field is still blank" | output/cron-civic/datawake/civic-office-district-attorney_2026-12-03.json |
| G12 | Offline pack rebuild works: a script calls `FILLS['CHIEF-POLICE' / 'DA-01'].build(119, { deps: { root, sheets: { getSheetAsObjects: tab => rows of output/beats/<tab>.jsonl }, readPrev: tab => output/beats/prev/<tab>.jsonl }, window: 1, cache: {} })` — the shim the suite uses; no sheet, no model. Run once 2026-12-10 on main; showed G8–G10 as handed. A second hand-run was refused by the spend guard (workerWake.js is a wake script) — the proof needs the builder's unlock | workerWake.test.js deps pattern; spend-guard hook |
| G13 | Worker rule: a worker is handed records and a task, never words or a conclusion; a title names its data. Precedent for a line that says what a row is: "(City-wide: the businesses the ledger places in no one neighborhood.)" | workerWake.js:13-21, :332 |
| G14 | Precedent for one approved sentence in one place: `HOLIDAY_MEANING` (builder-approved words) | beatSliceKit.js:1146-1153 |
| G15 | **Risk to the followed, as the code has it.** Named cop-car calls (p = share × dial at chaosCarsEngine.js:1005) per hood = Binomial(**IncidentCount** (`charges`, before clearance), trackedShare × `careJusticeExposureDial`); dial live = 1. Each named call rolls ticket 0.40 / warning 0.20 / helped by police 0.25 / arrested 0.15 (no arrest for a minor). More incidents → more calls on followed residents, a share of them arrests. The hood's crime carry and crime index also put watchful lines in followed lives | chaosCarsEngine.js:978-1013; chaosCarsConfig.js:179-185; careJusticeService.js:265, :295; generateCitizensEvents.js:2524-2535, :2558-2565; World_Config live read |
| G16 | **No crime-victim path found that scales with incidents.** Two of the four named cop-car outcomes carry `role: 'victim'` (ticket, helped by police; chaosCarsConfig.js:181, :183) — the field has no reader in chaosCarsEngine.js (grep), and the helped-by-police life line (line library) was **not opened**, so whether it reads as a crime victim helped is unknown. Mail theft (role victim) is on the mail truck, which has no `namedCallsField` (crime-blind); `victims` in generationalEventsEngine.js are heat admissions, in runCareerEngine.js layoffs; youth / civic-mode / media-mode read QoL and hotspots for texture. A crime spike makes a followed citizen's own moral test lean to resisting | chaosCarsConfig.js:181-183, :260-268; generationalEventsEngine.js:309; runCareerEngine.js:676; runYouthEngine.js:370-380; generateCivicModeEvents.js:230-243; runConductEngine.js:36-42, :102-119 |
| G17 | Reported count and reporting rate are computed each Cycle and live only in memory; the sheet row is 13 columns | updateCrimeMetrics.js:690, :707-709; ensureCrimeMetrics.js:220-236 |
| G18 | The work-wake `crime-metrics` node is dead: its one pack (district-attorney) is filtered out because DA-01 has a worker fill; 0 wakes of POP-00143 in the work-wake log | cron-work-wake.js:134-140, :321, :427; work-wake-packages.json:180-188; logs/cron-work-wake.log |
| G19 | Torres's seat file says "the engine's public-safety record" and "every neighborhood's charges" (the slice's word is "incidents" since pipeline.131 Cut 1) | .claude/agents/rachel-torres/SEAT.md:3 |

Readers opened and left as they are (no custody split, no misread found): civic voice packets (crime per hood, manual city-hall skill path; buildCivicVoicePackets.js:394-399), world summary (CrimeIndex only, buildWorldSummary.js:393-397), cycle packet crime block (phase10, buildCyclePacket.js:508-545), civisJournal.js:207-219 (incident deltas), story seeds (0 reporting-gap seeds in Story_Seed_Deck C101–C119; applyStorySeeds.js:826-840). Greps only, **not opened**: buildCivicOfficeSlice.js:311-331, buildInitiativePackets.js:389, dashboard/server.js:977, civicPetitions.js:200.

## Ground truth — what each city number stands for (2026-12-11, pipeline.133 design session)

Opus read-only trace, C119 dumps; rows marked ✓ re-opened at the line by research-build. The session's frame (builder 2026-12-11): on-ledger citizens are covered as people, off-ledger residents as the city as a whole.

| # | Fact | Evidence |
|---|---|---|
| B1 | Three population figures at C119: the hood table 44,781 (Students + Adults + Seniors on Neighborhood_Demographics; printed on census rows as CoveredPopulation); the city 412,688 (S.worldPopulation, world_summary_c119.md:10); the ledger 1,085. City / table = 9.22; city / ledger ≈ 380. The 1:448 figure is a comment only (engine94SheetContract.js:221); no code computes it | ✓ careJusticeService.js:229-241; godWorldEngine2.js:1537 |
| B2 | IncidentCount is sized to no population: (property level + violent level) / 2 / 5.5 per hood, × the hood's residents over the mean hood's residents — the table size cancels, so the city total sits near 22 hoods × mean level / 5.5 whatever the population is. C119: 134 | ✓ updateCrimeMetrics.js:410, :479-488, :612-615 |
| B3 | Sick is sized to the hood table: table population × illnessRate × the hood's envelope share. C119: 1,680 = 3.75% of 44,781 (the printed 'Illness 3.8%'); the same rate on 412,688 would be about 15,700 | ✓ updateNeighborhoodDemographics.js:236-266 |
| B4 | Arrests = incidents × clearance with a carry (30); admissions = sick × the admit rate (34 illness) plus on-ledger intakes added on top (2 Oaks injuries from the sports feed, applyGameNightMoments.js:394); custody / in care / beds inherit their intake base (59 / 69 / 68) | ✓ careJusticeService.js:267-282; careJusticeAccounting.js:558-569 (not re-opened) |
| B5 | An on-ledger citizen's own odds are sized to the CITY figure: trackedShare = ledger residents in the hood / (hood's table share × city population); the named pass draws at trackedShare × the exposure dial against the hood's charges / intakes. C119 expected: 0.055 named arrests a Cycle (about 1 in 18), 0.048 named ambulance admissions. On the table base they would be about 0.50 and 0.44 | ✓ careJusticeService.js:286-295; chaosCarsEngine.js:984-1022 (not re-opened) |
| B6 | So the counts readers get as "the city's" sit on two bases (a per-hood constant; the 44,781 table), neither the 412,688 printed beside them: 'Pop 412,688 \| Illness 3.8% \| Hospital 36 admissions, 69 in care' (buildWorldSummary.js:245, :377); council packets carry hood incidents and totalPopulation together (buildCivicVoicePackets.js:399, :420); desks can open raw Care_Justice_Census (CoveredPopulation 44,781) | agent's pointers, not re-opened |
| B7 | Two code comments disagree on what the table is: a sample of the city (updateNeighborhoodDemographics.js:133-135; buildWorldSummary.js:222-225) vs incidents 'already the city's … nothing is scaled' (judicialLifecycle.js:503-506). Task/Changelog line :128 of this plan ('arrests are at city scale') is not what the code does | agent's pointers, not re-opened |

Ways the code could stand for one city (mechanism only; none chosen): **A** scale at the demand step (charges and sick × 9.22; engine, bench) — C119 would read arrests ~276, custody ~544, admissions ~315, in care ~628; named arrests rise to ~0.50 a Cycle against the 2026-09-29 rarity ruling; court revenue ×9.2. **B** the table is the city (population 44,781; engine, bench) — counts as printed; named arrests ~0.50; tax-day multipliers ÷9.2. **C** scale at print only (scripts) — printed numbers as A while the engine's court and treasury lines stay at ~30 cases. **D** the on-ledger share on the table base (engine, bench) — counts as printed, named arrests ~0.50, '36 beside 412,688' still printed. Not verified: the live admit-rate and exposure-dial values (34 / 1,680 = 0.020 as a check); which population figure Phase 4 reads (the C119 log shows ~410,451, the summary 412,688).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **The words, approved, in one place.** Draft below goes to the builder word for word (sim judgment, CLAUDE rule 1). On his word: `CUSTODY_DATA_SET` (the paragraph), `CUSTODY_HOOD_NONE` (the judicial hood tail) and the two column names live beside `HOLIDAY_MEANING` in scripts/beatSliceKit.js, exported; Tasks 2–4 read them, nothing copies them. Draft: *"Civis Systems follows a share of Oakland's residents by name. Most arrests in a week are residents it does not follow: they are counted as other residents, with no name and no case file — that is the city, not a gap in the record. The case ledger holds only the cases of residents Civis Systems follows. The more incidents a neighborhood has, the more often a police call reaches a resident Civis Systems follows — help, a warning, a ticket or an arrest."* Hood tail draft: *"followed by name: none — every arrest here a resident Civis Systems does not follow"*. Columns: *"Arrests, followed by name"* / *"Arrests, other residents"*. Task 3's court sentence (below) is in the same approval. One word choice for him: the hood line's parenthesis says "tracked" today ("0 tracked, N other residents") — keep "tracked" there or use "followed by name" in both places. Every clause is G1, G7, G15; no share figure (no sheet holds one). The last clause waits on Q1. | rb · builder | not started |
| 2 | **The safety slice says it (judicial only).** beatSliceKit.js `trailLine` / `censusFacts`, judicial branch: the hood line's arrests carry "(0 tracked, N other residents)" as the city line does; the tail "none tracked" → `CUSTODY_HOOD_NONE` when no names and tracked occupancy 0; the lost-write branch (:1008 middle) unchanged; hospital lines untouched. buildSafetySlice.js:99-104: `CUSTODY_DATA_SET` pushed once, immediately before the citywide custody line, so it rides wherever the block rides. Tests: beatSlices.test.js:372 re-pinned on purpose; :309 (hospital) unchanged; a pin for the data-set fact's position. | rb | not started |
| 3 | **The court's other-resident money on her slice.** buildSafetySlice.js beside the COURT cases (:87-96): one fact off `K.treasuryWeek(...).income.COURT` (read, `treasuryWeek` unchanged): "Court money this cycle: $131,534 on 30 cleared charges against residents Civis Systems does not follow, each fined at its neighborhood's rate" (G7). No row → no fact. | rb | not started |
| 4 | **The chief and the DA get the split and the definitions.** scripts/workerWake.js: (a) `census()` citywide table, judicial only: + the two Task 1 columns (TrackedIntakes, OtherResidentIntakes), − Beds (G8; hospital tables unchanged); (b) chief's "Citywide by Cycle": Arrests split the same way (G9); (c) `CUSTODY_DATA_SET` as a line under the judicial census block — a definition of the record, the :332 precedent, not a conclusion (G13); (d) under the chief's crime table one line: "Hotspot is filled only for a neighborhood over the city's hotspot bar; blank is under it" (ensureCrimeMetrics.js:37), and `highLow` reads Hotspot over the filled rows, saying how many of the 22 (G10). Comment :384 trued. workerWake.test.js: pins for (a)–(d), hospital census tables unchanged. | rb | not started |
| 5 | **Her seat file stops saying "the engine".** .claude/agents/rachel-torres/SEAT.md:3 — "the engine's public-safety record" → "the city's public-safety record"; "every neighborhood's charges, arrests and custody" → "incidents, arrests and custody" (G19). In scope here: the newsroom wake (newsroom-wake-packages.json:941 `seatFile`) runs on this file and this row owns the edit. Proof: newsroomWakePackages.test.js. | rb | not started |

Not in this job — engine side (phase03/04/05/07/10, utilities). Each is a new row on the builder's word, none needed for the goal: persist reported count / rate (G17, see Q2); clear on reported only (grok #2 — moves the arrest base; the rarity ruling binds); the `COURT` note's own words and the no-median skip (judicialLifecycle.js:523, :707 — never fired C110–C119); `overdrawn` onto the census row (careJusticeService.js:340-363 — cannot fire while tracked is 0); applyStorySeeds.js:254-259 `||` defaults; IncidentCount by kind; dead helpers `getCrimeProfile_` / `getHighCrimeNeighborhoods_` / `seedCrimeMetricsFromProfiles_` (0 callers across the five dirs), the stale "INERT PRE-DEPLOY" header (runConductEngine.js:44), `crimeMetricsRowData_` 0 → 8 / 0.35 (ensureCrimeMetrics.js:226-227).

## Acceptance

1. Task 1: the builder's word on the paragraph, the hood tail and the column names, quoted into this plan's Changelog — before Tasks 2–4 merge.
2. Offline A/B on the C119 dump (main worktree vs the branch, build without write), saved to `output/research-build/<date>-p132/`: the safety slice differs by exactly 1 data-set fact + 1 court-money fact + the 22 judicial hood lines, each whole and uncut (the per-fact cap on the packet path that carried the block at C119 — `inputPacket`, not `brief.facts`, which was empty — **not opened**; the `note` slot is cut at 200, livedExperiencePacket.js:252, so the paragraph does not ride there); the health, civic-domain and economic slices are byte-identical.
3. Offline A/B of every worker fill (17 in FILLS, grep) on the C119 dump, lean and whole: CHIEF-POLICE and DA-01 differ only in the judicial citywide census table, the data-set line, the chief's "Citywide by Cycle", the Hotspot line and high/low row; every other fill byte-identical (the judicial census is called only at workerWake.js:410, :456; the hospital calls :430, :435, :465 must not move; seatWake.js has no census call).
4. Suites green: beatSlices.test.js (PASS on main 2026-12-10), engine395ChaosDesk.test.js (35/35 on main), newsroomWakePackages.test.js, workerWake.test.js (needs the builder's spend unlock — the guard blocks a hand run; not routed around).
5. Live, Torres: the first weekday angle wake after merge (06:15 Mon–Fri) — its angle record's `inputPacket` holds the data-set fact once, whole, and 0 judicial hood lines ending "none tracked".
6. Live, chief / DA: the first datawake of each after merge (Mon–Thu 05:45; the rota picker in cron-civic-run.js not opened) — the pack, rebuilt offline for that date, carries the split and the lines; the statement is read for "limitation of the record" / "reconciliation" / "blank" on the untracked share, empty case ledger, Beds or Hotspot and reported to the builder. A read, not a gate: a worker's words are its own.

## Pre-mortem

1. **"The line is a conclusion handed to a worker."** workerWake.js:13-21 forbids handing words or conclusions. Attack: the line says what the count counts (G13 precedent), carries no judgment of the week, and the builder approves its words (Task 1).
2. **"`trailLine` is shared."** The hospital census uses the same function (G2). Attack: judicial branch only; the health slice byte-identical in Acceptance 2; hospital wording held (N9).
3. **"The 09-29 ruling made 'none tracked' the line."** Attack: the fact (0 followed) stays on the line; only its words change, and only on the 12-10 ruling plus the Task 1 approval.
4. **"The risk clause says more than the code."** G16: no victim path scales with incidents. Attack: the clause names police calls only; Q1 asks the builder.
5. **"She reads the census raw."** G5. Attack: none in this job; the tool description is another pipeline's file (N6, held).
6. **"Fixed words go stale."** If the rarity dial or the case rule changes, the paragraph can lie. Attack: the const's comment names careJusticeService.js:265/295, chaosCarsEngine.js:1005 and judicialLifecycle.js:202 as the facts it rests on.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok crime-system review | grok | [[../research/2026-12-09-grok-crime-system]] | read-only; checked at the line 2026-12-10 (rb), re-checked here |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Hood lines say "none tracked" for an ordinary week (grok #1) | grok · rb · builder | research §1; G2, G3 |
| A2 | Chief / DA never see the tracked / other split (grok #3) | grok · rb | research §2; G8, G9 |
| A3 | Hotspot never reaches the high/low; blank is by design (grok #3) | grok · rb | research §2; G10 |
| A4 | Safety slice lacks the `COURT` lump (grok #5) | grok · rb | research §4; G6 |
| A5 | Rarity stays; no case without a person | grok · rb · builder | research §6; care-and-justice-system.md:534; judicialLifecycle.js:200-204 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The approved words stop the misread | rb | Acceptance 5–6 reads | G4, G11 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Save the reported count; clear on reported only | grok #2 | the gap the seeds name | held — engine; Q2 for the count; clearing on reported parked (moves the arrest base) |
| N2 | Keep a model miss visible (`overdrawn` on the row) | grok #4 | — | parked (trigger: the first tracked arrest; cannot fire at 0 tracked) |
| N3 | Name the no-median hood; reword the `COURT` note at its writer | grok #5 | — | parked — engine; never fired C110–C119 (G7) |
| N4 | IncidentCount split by kind | grok #6 | "four were property" | held for builder — engine |
| N5 | An unnamed incident row; moral-test crime joins the hood's count | grok #7, #8 | a call the paper can point at | held for builder |
| N6 | One line in the `sheet_read` descriptions for Care_Justice_Census / Crime_Metrics | rb, G5 | the raw read carries the definition | held — cron-desk-writer.js is the newsroom pipeline's file |
| N7 | Filtered treasury hands BalanceAfter; the DA tried to reconcile "$5,000,790" | rb, G11 | same misread, money side; shared by every fill's `k.treasury` | held — its own row |
| N8 | A neighborhood-scope cop-car `arrested` row names no one (C119 West Oakland); the chief reported it as an arrest; whether it is one of the census's arrests is said nowhere | rb, Chaos_Cars C119; chief C119 report | — | held — not opened past runChaosEvent_ (chaosCarsEngine.js:793-840: no receipt at hood scope) |
| N9 | Hospital lines say "(0 tracked)" / "none tracked" the same way | rb, G2 | same words for the health beat | held — Q3 |
| N10 | Mags's Discord `lookup_neighborhood` custody line has no split | rb, lib/discordLookups.js:392-393 | — | held — lib/ |
| N11 | Dead work-wake `crime-metrics` node | rb, G18 | — | parked (trigger: a pack that uses it is switched on) |

## Open questions

- Q1: As incidents rise the code brings more police calls (help, warning, ticket, arrest) and more watchful days to followed residents (G15); no path found makes one the victim of a counted crime, unless "helped by police" is that (G16, its line not opened) — is "the threat of crime" the police calls (built), or a victim path (a new row)? Blocks Task 1's last clause.
- Q2: The reported count is computed each Cycle and never saved (G17) — should the chief and the desks get it? Yes is an engine row; does not block.
- Q3: Hospital census lines carry the same "none tracked" (N9) — same words for the health beat? Does not block.

## Changelog

- 2026-12-11 (research-build S851) — Reader cut approved by the builder as shown and merged to main (p133-city-and-people, main merged in first; suites green). First reads: the Mon 2026-12-14 06:15 records and the workers' next wakes. Left in this session: the city numbers' bases (§Ground truth — what each city number stands for).
- 2026-12-11 (research-build S851) — Reader cut built on branch p133-city-and-people (`d20e4e8aa`, fold `49c92feaa`; Opus agent, checked): the tracked / other split and the 'tracked:' tail off the safety and health records, the census reads, the world summary and the EMS table; a ledger person held or in care is named under the line's own word ('in care: Harry Hayward'); every count unchanged (C119 rebuilt offline, safety 227 / health 110 lines matched; `output/research-build/2026-12-11-p133-reader-cut/`). 16/17 suites pass, maraM1 8 fail on the base too. Not merged; shown to the builder first. Left out on purpose: the business desk's 'tracked residents carry debt' count, the tax-day hook text, CoveredPopulation on the census reads, the gate prompts.
- 2026-12-11 (research-build S851) — pipeline.133 design session opened. The builder named the gap: how on-ledger citizens and off-ledger residents (the city as a whole) are covered. Bases traced (§Ground truth — what each city number stands for): incidents on a per-hood constant, sick on the 44,781 table, on-ledger odds on the 412,688 city. Reader-side cut (the tracked / other count out, named people as people) being built on branch p133-city-and-people, not landed.
- 2026-12-10 (research-build) — **Direction change (builder, three turns).** Revised words put to him; his answers, verbatim: "If you’re handing this to a cron then you aren’t really getting what this all is" · "The cron is a life in the world , what's handing it that doing ?" · "The point still exists that the media and concil don't know this and see everything and a data discrepancy" · "its more probably a good memory to save and if its a nee job to log it, but i think just adding these elements to it now and using a future session on the best way to pass along the civis system and how it tracks or how we ask the data to be covered". Reading: a cron is a life in the world; a paragraph explaining Civis's measurement hands it a secret it cannot know and scripts its reading — **Task 1's paragraph approach is withdrawn, and with it the reader-facing "followed / tracked" wording in Tasks 2 and 4**. The real fault: readers are handed numbers at two scales with no mark (city scale — arrests, crime, treasury; sample scale, 1 followed citizen ≈ 448 residents — hospital stays, case files, named staff, tracked/other), so their "discrepancy" reading is correct about what they get. How Civis's measurement reaches the media and council, and how coverage of the data is asked for, is a future design session — new row pipeline.133. This plan waits on it; the Hotspot note, the court money fact and Torres's seat-file wording (Tasks 3, 4d, 5) are not affected and may ride either way.
- 2026-12-10 (research-build) — **Builder rulings, verbatim.** Words: "Correct , Civis systems has full undisclosed access to a data set  of citizens to micro trends while maintaining the city as a macro as data, Civis proprietary algorithms uses that mix to not overload the energy grid". Threat: **"Add a victim path"** → new engine row. Reported count: **"Save it"** → new engine row. Wording: "Whatever fits the answer to 1 as this is how civis systems works , it’s not meant to share every citizens intimate details , it tracks 1:448 and treats each micro tracked citizens as the weight of 448, so when a media or council says only 3 bodies are in the hospital , civis systems tracks that closer to 1500". The 1:448 ratio is already the engine's own (engine94SheetContract.js:221). Task 1's draft is revised to carry the weight and goes back to him word for word.
- 2026-12-10 (research-build) — Created from grok's crime review and the 12-10 ruling; every fact re-read at the line on the C119 dump; Q1 (victim path) found; engine-side items listed out of scope.
- 2026-12-12 (research-build) — One-city prep report saved: `output/research-build/2026-12-12-p133-one-city/REPORT.md` (an Opus agent's read; not yet checked at the line by rb). It verifies B1–B7, closes the 410,451 question (that was C118; C119 read 412,688), computes mechanisms A–D at C119, and proposes a fifth (F): the neighborhood table counts every resident, tied to the city figure weekly — people and sick ×9.2, admissions and in care ×9.1, incidents, arrests, court money, tax multipliers and named arrests unchanged, named ambulance stays 0.048 → 0.348 a week; two guards (hospital-strain middle ends at a method-version change; the shift check's previous values rebased). F reverses the engine.249 premise ("table tracks ~11% of the city") — a world call, to be shown as one picture after rb checks the report's main numbers.
- 2026-12-12 (research-build) — One-city question ruled: a hood's people, sick and patients count everyone who lives there. The build has its own plan: [[2026-12-12-the-hood-table-counts-every-resident]]. B1, B3, B6 and mechanisms A–D above are superseded by it.
