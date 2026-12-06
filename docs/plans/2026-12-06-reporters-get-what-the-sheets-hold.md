---
title: Reporters Get What the Sheets Hold Plan
created: 2026-12-06
updated: 2026-12-06
type: plan
tags: [newsroom, slices, draft]
sources:
  - output/research-build/2026-12-05-grok-scene/fix-map.md (§1 seams S1–S10, §7 agy reconciled — §7 overrides §0–§4)
  - output/research-build/2026-12-05-grok-scene/group-a-work.md, group-b-community.md, group-c-culture.md (the backlog; the map is their index)
  - output/antigravity/2026-12-05-review-grok-scene-fixmap.md (agy, REWORK)
  - commit ab52a4f6a (row filed), c346f1b9a (engine.377 filed "before pipeline.131's person card")
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.131"
  - "[[2026-11-26-city-feed]] — pipeline.118 (seeds lead the record; cityFeedWriter reads slice.facts)"
  - "[[2026-12-04-nia-covers-undocked-whole]] — pipeline.127 (Nia's log; overlap, not this job)"
---

# Reporters Get What the Sheets Hold Plan

**Builder's words (2026-12-05):** none verbatim on file for this row. The map records the builder's picks in paraphrase (fix-map.md:19: "the seams are a new job (pipeline.131); the citizen's own wake names their workplace — yes"); commit ab52a4f6a the same. Rulings this plan binds to, each checked at its source: seeds "They go to their slice like I told you when we started" (2026-11-27, `7fd9b881f` body); faith "1 - keep it 2 go 3 go" (2026-11-23, `7109f6cf7` — the picked option took programs off his morning; "programs are his sheet tool" is the commit's own wording); liaison "go, do jordan and maria" (2026-11-23, `d504b94cd`); Nia's log "Give her the log as record" (2026-12-04, docs/plans/2026-12-04-nia-covers-undocked-whole.md:19); Employment_Roster tab "Yes tell duet to stop using it" (2026-12-06, fix-map.md:166).

**Goal:** every person and fact a reporter's morning (W1) and writer (W3) receive carries what output/ already holds about them — workplace, the whole week, the room, who was there, how many shared the line — read by scripts from output/ only, with no restriction on what a citizen says; last, the citizen's own wake names their workplace.

**Rows:** pipeline.131 · **Owner:** research-build · **Sequencing:** the row's "after the credit move" — the only credit move on ROLLOUT is infrastructure.21 "then Mags to the credit" (row 32); read as that, lead confirms. engine.377 (record splits; c346f1b9a: "before pipeline.131's person card") gates the cuts that print who a citizen is: Cut 2 (workplace), Cut 5 (their week), Cut 7 (the wake line). Cuts 1, 3, 4, 6 print no identity field and do not wait. Cut 2 reads the row's `EmployerBizId` (ADR-0007: ledger authoritative for structured fields) and proves on the first dump after the C119 fire (Sun 2026-12-06), which carries the 15 faith-leader employer fixes (the C118 snapshot, 2026-12-01 23:15, predates them: 47 rows on BIZ-00028).

## Ground truth read for this plan (2026-12-06, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Seat-file seats run the FREE W1: `FREE_ANGLE = TEST_ANGLE \|\| (SEAT_FILE ? 'free-rows' : null)`; `buildAnglePacket` → `buildFreeAnglePacket` when `free` | cron-desk-run.js:223, :2323-2332; livedExperiencePacket.js:437 |
| G2 | The free W1 pushes every `anchorFact`, no `factCap` slice (`maxChars = factChars \|\| 8000`) | livedExperiencePacket.js:375-386; C118 Lila angle: `known` 36 vs slice facts 35, basis `own-pick` |
| G3 | `factCap \|\| 12` cuts only: assigned W1 creativeBrief (:211), lane-state brief (non-packet, cron-desk-run.js:992), legacy ask (:2269, overwritten by the packet when `PACKET_ACTIVE`, :224) | — |
| G4 | The live W1 people are the sourcing pool, not the slice rows: `buildPool` (cron-desk-run.js:2052-2055) is passed as `candidates` (:2326), so `candidateRows`/`rowFromPerson` run only when no pool is passed. `named()` reads `packetSeat.citizens`, `citizens`, `players`, `candidates`; `frozen()` keeps only pop, name, role, hood, profile, mode, sourceKind, evidence — `why` and any added field are dropped. Drop points for a new person field: `frozen()` newsroomSourcing.js:66-77 (via `named()` :82-111 and the `workplace`/`offices`/`street` adds :421-437); W1 candidate maps livedExperiencePacket.js:403-405 (free), :517-519 (assigned); `reporterPickCandidate` :719-728 (off-pool picks); W3 subjects :1087-1088 (+ ledger fallback :1072-1082); V2 `approvedSubjects` livedExperiencePacketV2.js:351-356; `rowFromPerson` :64-74 on the no-pool path | C118 Lila angle: `sourcingPool` key, 12 candidates |
| G5 | `auditArticle` approves numbers only from approvedFacts, quotes and subject `profile`; it never fails a draft — findings ride to Rhea as cues | livedExperiencePacketV2.js:807-818; cron-desk-writer.js:1919-1929 |
| G6 | `profile` clipped 300 at W1 (:403, :517) and V2 (:353); `why` is not clipped | — |
| G7 | Snapshot 1,084 rows: EmployerBizId BIZ resolving 655, SELF_EMPLOYED 231, UNTRACKED 74, blank 124; 35 Status Retired, 22 of them keep a BIZ employer | output/simulation_ledger_snapshot.jsonl × output/beats/Business_Ledger.jsonl (292) |
| G8 | Roster rule: Active only, built from the ledger, never the tab | lib/employmentRoster.js:11, :28 |
| G9 | C118 W1-visible people with a BIZ employer (first `peopleCap \|\| 12`): arts 18/36, civic 17/30, economy 10/27, environment 14/25, faith 19/21, food 37/40, health 4/12, investigations 20/27, jax_record 28/40, lifestyle 24/30, lives 8/11, neighborhood 19/30, oaks_beat 5/5, opinion 24/25, pslayer_record 17/17, safety 23/25, schools 19/30, transit 20/27, trends 33/40, voices 337/532 | scratch measure over output/cron-compare/*_slice_c118.json |
| G10 | Non-wired builders carrying ledger people at C118 (the `named()` pools): Tanya `players` 6 (6 BIZ), Simon `players` 1 (1 BIZ). Evening `candidates` 12, none a ledger POPID. Nia, Pulse, SeasonFeel, CivicDomain, Economic: 0 people or feed a wired builder. Tanya/Simon load at cron-desk-run.js:1918, :1947 → `typedSlice` → `buildPool`, so a pool-level attach reaches them with no by-hand edit | same; newsroomSourcing.js:96-111 |
| G11 | PlaceId read by no slice builder (grep 0 over build*Slice.js, beatSliceKit.js, seedRecord.js) | — |
| G12 | trends' shared-line counter prints `rs.length` — rows, not distinct citizens — as "citizens" | buildTrendsSlice.js:185-196 (:194) |
| G13 | `calendarContext` regex drops the whole `\| Sports season … \| First Friday: true` tail (set by pipeline.86 `d997b422e`) | beatSliceKit.js:715; world_summary_c118.md:6 |
| G14 | No cron mints a business from a desk article. `resolveBusinesses` (Business_Ledger only) runs from `ingestPublishedEntities.js`, named by the manual /post-publish and /write-edition skills; `cron-saturday-run.js` spawns ingestEdition, buildArticleIndex, rateEditionCoverage, saveToDrive, never it. `articleIntake.parse(...).businesses` is read only by cron-desk-writer.js:1914 (contract check) and emitFormatContractSections.js (edition sections); no file in the five dirs writes Business_Intake (processBusinessIntake.js only reads it) | ingestPublishedEntities.js:759-823; grep `Business_Intake` and `.businesses` over phase* utilities scripts lib dashboard |
| G15 | worldViewCheck.js reads no slice. It reads LifeHistory_Log directly and is the precedent parser for PlaceId / `place:` / `when:` / `with:` / `contactPopId:` | worldViewCheck.js:559-562 |
| G16 | The wake: `identityLine` prints occupation + hood; `employerBizId` pooled, unused; `buildPool` reads no Status column; lib/spotPick.js already reads output/beats/Business_Ledger.jsonl from a wake path (`dumpRows`, :151-153) | lib/wakePerception.js:304-313, :702-775 (:729, :761) |
| G17 | Lifestyle's evening people are `source:prevEvening` rows — the prior cycle's night carried by PREV_EVENING_JSON — yet labelled `'C' + cycle + ' evening'` | buildLifestyleSlice.js:51-53, :88; finalizeCycleState.js:505; loadPreviousEvening.js:248 |

## Readers of every changed output

| Output | Reader | What it reads |
|---|---|---|
| slice JSON `output/cron-compare/<artifact>_slice_c<N>.json` (via `wire().load`) | cron-desk-run.js:985-995 (`buildLaneState`, non-packet), :1731 (`sitsOutWhenEmpty`), :2010/:2039 (beatSlice → W1), :2269 (legacy ask), :2560-2570 (angle artifact snapshot) | facts, citizens[].profile, prewrite |
| | newsroomSourcing.js `buildPool` :421 → `named()` :82 → `frozen()` :66 (the live W1 people, G4); cron-desk-run.js:1918, :1947 (Tanya, Simon loads), :2052 (the pool) | citizens, players, candidates |
| | livedExperiencePacket.js `candidateRows` :76, `creativeBriefFromSlice` :203-220, `buildFreeAnglePacket` :365, `buildAnglePacket` :436 → W2 `buildReportPacket` :913 → W3 `buildWritePacket` :1026 → V2 :238 / `approvedSubjects` :351 / `auditArticle` :807 / `renderRecordsBrief` :471 / `renderSourceBrief` :569 | citizens, prewrite.anchorFacts |
| | newsroom-fanout.js:470, :624 (`enrichAssignment` → prewrite, story) | prewrite, story |
| | cityFeedWriter.js:252 (`slice.facts` → the W8 city-feed model) | facts — every fact-side cut changes this input |
| | sportsSubstrate.js:416-422 (sports seats' slice paths) | sports slices |
| | testReporterDay.sh:63, :91; testReporterWrite.sh:42 (copy into the test shell) | whole file |
| | compactCycleOutput.js:48 (archives `output/slices`) | md |
| slice md `output/slices/c<N>/<slug>.md` (`formatMarkdown`) | humans, compactCycleOutput | person line `profile — why` |
| `buildLivesSlice` exports | buildVoicesSlice.js:27 (`citizenText`) | Lives changes reach Voices' module |
| `identityLine` (Cut 7) | lib/citizenWakePrompt.js:98 → scripts/citizen-wake.js:112 (daily citizen wake), scripts/citizenVoice.js:248 (interview own-wake, door-knock) | the system prompt's first sentence |
| `resolveBusinesses` (Cut 4) | ingestPublishedEntities.js:1298 (manual skills only, G14) | matched / candidates / mismatches |

Not a reader: worldViewCheck.js (G15; group-b card's "consumer worldViewCheck.js:555-562" is wrong).

## Tasks

Each cut ships alone, scripts only, deploys by commit (crons run from the repo). Land a cut outside 06:15–18:15 on weekdays (angle 06:15 → report 13:15 → write 18:15): a cache-busting cut rebuilds the slice on the next load, and a rebuild between angle and report can move the people W1 showed. Proof for every cut, offline, no model call: (1) copy the current-cycle slice JSONs (`output/beats/meta.json` cycle) aside as BEFORE; (2) rebuild each through `K.wire(require('./buildX').SEAT).build(cycle)` — never `main()`/`load()`, which overwrite the cached file; (3) build the pool as the cron does — `newsroomSourcing.buildPool({ mode: wakePackages.sourcingFor(<seat package>), story: slice.story, slice, cycle, seat })` — then the W1 packet with `buildAnglePacket({ ..., candidates: pool.candidates, free: { rows: true } })`, and a W3 packet from a synthetic plan (two pool targets) + one planted quote through V2 `buildWritePacket`; (4) diff BEFORE/AFTER for slice facts, `citizens[]`, W1 `exposure.candidates[]` + `known[]`, W3 `manifest.approvedSubjects[]`, plus packet byte size per seat. Then the real entry point on the next weekday fire: read that day's `*_angle.json` for the changed fields. Suites that pin touched code are re-pinned only under the builder's test unlock (named per cut).

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Cut 1 — labels and routes (S4, S6 wording, S7, S8).** (a) `scripts/seedRecord.js` ROUTES :24-33: `trevor-shimizu` keeps `traffic index`/`gridlock`, drops `foot traffic` and the coverage tally; `mason-ortega` and `maria-keen` `market` exclude `Art Market\|Garden Market`, keep `spotted at … Market`; `sharon-okafor` drops the coverage tally and `spotted at` a non-night place (Business_Ledger sector of the named place, passed in from `leadWithSeeds`); `celeste-tran` `watched` stops matching SPORTS-domain seeds (4be1c5fe). Coverage tally = a `happened()` part starting `Edition coverage lifted the city:` — excluded from route matching for every seat, kept in the seed's text. Tighten, never delete a word. (b) `seedText` :60-66: `Citizens on this seed:` → a label that says these are the people drawn in that hood with their own lines; `Businesses there:` → `Businesses in <hood>:` (seedRecord.js:17-18: the hood's, not the event's). Bump `SEEDS.VERSION` (cache: beatSliceKit.js:337). (c) `beatSliceKit.js` `TRAIL_WORDS.judicial.demand` 'charges' → the incident word its source counts (read the safety caller's `demandByHood` first). (d) `calendarContext` :716 keeps `First Friday` when true (sports season stays out, pipeline.86). (e) lifestyle :88: `source:prevEvening` rows labelled as the prior cycle's night (G17); trends :195 uses the same wording when the shared line is a `source:prevEvening` row. Proof: per-route seed counts C115–C118 BEFORE/AFTER in the commit (agy F3 table is the BEFORE); every C118 W1/W3 `Calendar:` fact. Suites: buildWorldSummary.test.js:206-209, livedExperiencePacket.test.js:393. | rb | not started |
| 2 | **Cut 2 — the person's workplace (S1) + one carrier for person fields.** (a) `beatSliceKit.js`: `bizIndex(root)` reads output/beats/Business_Ledger.jsonl once; `workOf(profileRow, idx)` → `{ bizId, name, sector, hood, staff: Employee_Count, avgPay: Avg_Salary }` only when Status is Active (G8) and EmployerBizId resolves; SELF_EMPLOYED / UNTRACKED / blank / unresolved / Retired → nothing (design). `workLine(w)`: "works at <Name> (<Sector>, <Hood>) — <staff> on staff; the employer's average pay is $<avgPay>" — pay always the employer's average, never the person's. (b) `wire().build` post-pass after `leadWithSeeds` (:318-322): `c.work` on the first `prewrite.peopleCap \|\| 12` citizens; never `profile`, never `facts` (G6). `SEAT.workCard === false` opts out and is stamped on the slice — set on Voices (532 people). (c) `KIT_VERSION` stamped on the slice; `load` rebuilds when `cached.kitVersion !== KIT_VERSION` (beside the `SEEDS.VERSION` check :337) — no seat version bump, beatSlices.test.js:259 untouched. (d) The carrier: two fields, `work` and `week` (`week` empty until Cut 5), at every drop point in G4 — newsroomSourcing.js `frozen()` takes both from the slice row; `buildPool` attaches `work` from the snapshot (`workOf`) to every pool candidate the slice row did not carry (workplace/offices/street adds; Tanya/Simon `players`), unless the slice says `workCard: false`; livedExperiencePacket.js W1 candidate maps (:403, :517), `reporterPickCandidate` (:719-728), `rowFromPerson` (:64-74), W3 subjects (:1087) and ledger fallback (:1072-1082); `buildReportPacket` pushes a FACT `work` line beside the profile claim (:932), so a non-seat desk's citizen (Tanya, Simon — agy F1) sees it; livedExperiencePacketV2.js `approvedSubjects` carries both, and `auditArticle`'s `approvedText` adds them so the card's numbers raise no observation. `formatMarkdown` and cron-desk-run.js:995 print `work` under the person. Faith leaders' own houses arrive through the row: today's 15 employer fixes point each leader at their house, so the card names it from the post-C119 dump with no faith-only code. Proof: the harness; AFTER W1 `candidates[].work` present only on Active BIZ rows, Tanya's players included; a planted W3 draft printing the staff number raises no `NEW_NUMBER` observation; byte growth per seat in the commit. Suites: livedExperiencePacket.test.js, beatSlices.test.js, any newsroomSourcing suite (pins only). | rb | not started |
| 3 | **Cut 3 — fact-side joins (S5, S6, S9, S10).** (a) `rosterAtSectors` (beatSliceKit.js:110-120) returns the Business_Ledger row beside the name (additive `biz`); transit :168-169, safety :64-68 print one line per employer: staff, average pay, growth. (b) `censusTrail` :525-548: hospital typed intake rows (`IntakeType` ≠ 'all', Care_Justice_Census) as an intake-kind line; `OpeningOccupancy`; hood exits; health and safety. (c) One chaos-table parser in the kit from buildTransitSlice.js's inline reader (:9-12 header, the `## Chaos Events` table); safety :92-99 and health read it. (d) `initiativeRecordFacts` (buildCivicDomainSlice.js:328, exported :1165) on opinion (vote, who voted no, proposer, Notes) and schools (Initiative_Tracker into its tabs :32). Proof: harness facts diff on health, safety, transit, opinion, schools; cityFeedWriter input diff (its `facts` list). | rb | not started |
| 4 | **Cut 4 — the canon door keeps programs out of Business_Ledger (agy F2, before Cut 5).** `ingestPublishedEntities.js` `resolveBusinesses` :759: read Community_Programs names beside Business_Ledger (:767); a BIZ name matching a program → `mismatches` reason "a Community_Programs program — not a business", never `candidates`. Proof: `--dry-run` (default) on a planted article whose INTAKE names "Fruitvale Summer Speed Series" → listed as mismatch, 0 candidates; a real business name still matches. Readers: G14. | rb | not started |
| 5 | **Cut 5 — one life-line helper with the share count (S3 + S2).** `beatSliceKit.js` `lifeLines(beats, cycle, popid, { idx, programs, allowPrograms })` → the person's whole C<N> week in part-of-day order, each `{ text, part, place, withName }`: PlaceId (else first `place:<id>` tag, the worldViewCheck rule G15) → Business_Ledger name; PRG-* → program name only when `allowPrograms` (false on elliot-graye and maria-keen — 2026-11-23 rulings; true on lives, arts, schools); WithPopId → snapshot Name. `sharedCounts(lifeRows)` keyed on the normalised sentence (trends' ` near …` strip), counting DISTINCT citizens and hoods (G12); printed only in the trends form "one of N citizens in M neighborhoods this cycle"; no label carries "simulation" or a raw tag token (cron-rhea-gate.js:208-209). The week rides the person as `c.week` (array, ≤ the person's own C<N> rows) through the drop points Cut 2 opened for `week` (G4 list); it does not replace `why`. Wire into faith :126, schools :149, opinion :94, neighborhood :100, lives `threadFor`, arts :43-44, lifestyle :51-60, trends :167; trends :185-196 moves to `sharedCounts`. `leadWithSeeds` joins seed citizens back to their LifeHistory rows by POPID + text (seedRecord.js:84-92; agy F5 #10). Not touched: buildPulseSlice ("words, never counts", :23), `pageVoices`. Proof: harness; faith and liaison AFTER carry 0 PRG names; trends counts change rows → citizens (list each); W3 approvedSubjects carry the week. | rb | not started |
| 6 | **Cut 6 — single-desk records (one commit per desk, each alone).** From map §1 and the cards, each re-read at the line before its edit: transit station Notes (`causeOf`, :52 — all 8 rows have Factors, so print both); safety prior clearance/response/violent + pressure outside hotspots + the `ticket` false match (SAFETY_LINE :102); schools grad/college/teacher deltas (`prevBy` :71), district pay, retire `schoolHooks` (:45, `hooks: []` :170); opinion statement past the 200 cut (:81), the mayor's two passes, an official's decision as their week; faith leader titles from Faith_Organizations.Leader, MembersList names, "no event this window" houses, retire `faithHooks` (:72, :133); liaison texture reader stops at the next heading (buildNeighborhoodSlice.js:35-46, copy buildEnvironmentSlice.js:76-84), Neighborhood_Map rent/income/migration, MigrationIntent names, sick/unemployed, the Rockridge skip; economy "down" = growth rate (:84-88); environment keyword filter (:29) and world_summary wind/humidity/visibility (world_summary_c118.md:3); arts two-line cap; lifestyle named room over mood, carry_forward evening fields, the cycle's Oaks results; trends watchers, Seniors/Sick/Unemployed; lives household rent/income/solo + Community_Programs in its tabs (:38; no ruling withholds it); the copied `add()` closures (arts :36, lifestyle :75, trends :149) → one kit helper. Proof per desk: harness diff for that seat only. | rb | not started |
| 7 | **Cut 7 — the citizen's own wake names their workplace (lib, last).** `lib/wakePerception.js` `buildPool` (:702-775): the pool entry gets `employerName` from output/beats/Business_Ledger.jsonl (the spotPick `dumpRows` precedent, G16) when Status is Active and EmployerBizId resolves — `buildPool` must first read `Status`, which it reads nowhere today (G16); `identityLine` (:304-313) renders "You are <name>, <age>, a <occ> at <employer>, living in <hood>, Oakland." Byte-identical output when no employer resolves, and for office holders (wakePerception.test.js:840-846, citizenModel.test.js:60 pin it). Readers: Readers table. Proof: offline `identityLine` on 5 snapshot rows (Active BIZ, SELF_EMPLOYED, Retired-with-BIZ, office holder, blank); then `node scripts/citizen-wake.js --dry-run --pop=<POP>` — makes a model call, so the lead runs it. lib/ is engine substrate by TERMINAL.md; this path is node-only (no Apps Script), so its proof is the dry-run wake, not the bench. | rb | not started |

## Acceptance

1. A seat-file reporter's W1 shows, for each Active employed person, where they work with the employer's staff and average pay labelled — proven by the next weekday `*_angle.json` after Cut 2.
2. W3 `approvedSubjects` carry `work` (and `week` after Cut 5); `auditArticle` raises no `NEW_NUMBER` observation on a draft that prints the employer's staff count — proven by the harness and the first write after Cut 2.
3. Seeds route by what happened: per-route C115–C118 counts in the Cut 1 commit, Mason keeps ≥1 seed where he had one from a `spotted at … Market` line.
4. Faith and liaison mornings carry no program name after Cut 5 (harness grep); Lives may.
5. Every share count reads "N citizens in M neighborhoods", N distinct POPIDs.
6. A woken citizen with an Active BIZ employer reads their workplace in their first sentence; every other identity line is byte-identical — offline + one dry-run wake.

## Pre-mortem — the weakest assumptions

1. **"EmployerBizId is where the person works."** engine.377 exists because rows, cards and canon split; 22 Retired rows keep a BIZ employer (G7); the C118 snapshot predates today's 15 faith-leader fixes. Attack: Active-only rule (G8); prove on the post-C119 dump; the line says "works at", never a tenure or role there; any split engine.377 finds is fixed on the row, never in the card code.
2. **"Adding fields to the person is free."** The carrier has 7 drop points (G4) — the first, `frozen()` in the sourcing pool, sits outside the packet files — and one approval list (G5); a missed one leaves the card off the live morning while the slice shows it, or turns the writer's use of it into a Rhea cue. Size: 40 people × a work line + a week is real tokens on every seat-file morning. Attack: the harness diffs all 5 points and the audit; byte growth per seat in the Cut 2 and Cut 5 commits; Voices opts out at W1.
3. **"A cut can land any time."** Cuts bust the slice cache (KIT_VERSION / SEEDS.VERSION). A commit between 06:15 angle and 13:15 report rebuilds the slice and can reorder the people W1 named, so W2 asks someone off a different pool. Attack: land outside 06:15–18:15 weekdays; the commit names its landing time.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Grok desk-scene notes (15) | grok | docs/for-claude-review/2026-12-04-grok-*-desk-scene.md | read-only |
| Three verified cards | rb (Sonnet agents) | output/research-build/2026-12-05-grok-scene/group-{a-work,b-community,c-culture}.md | read-only |
| Verified fix map | rb | output/research-build/2026-12-05-grok-scene/fix-map.md | read-only |
| agy adversarial review of the map | agy | output/antigravity/2026-12-05-review-grok-scene-fixmap.md | REWORK (folded, map §7) |
| Plan-author read at the line | rb | this plan §Ground truth | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | B1(1) Nia's log is not withheld — builder reversed it 2026-12-04; overlap with pipeline.127, not this job | agy · rb | agy B1; map §7; nia plan :19, :30 |
| A2 | B1(2) Lives has no ruling withholding Community_Programs — bucket (a); Cut 6 lives, Cut 5 `allowPrograms` | agy · rb | agy B1; buildLivesSlice.js:38 |
| A3 | B1(3) the trends `watched` seed is a route false hit, not a reversal of "seeds go to their slice" — Cut 1 | agy · rb | agy B1; seedRecord.js:32 |
| A4 | B1(4) Pulse "words, never counts" stands — Cut 5 leaves buildPulseSlice alone | agy · rb | buildPulseSlice.js:23 |
| A5 | B2 the card rides a person field, first `peopleCap` only; kit-level version, not 24 seat bumps; non-wired builders named by hand | agy · rb | agy B2; Task 2 |
| A6 | B2 count trued: 655 BIZ / 231 SELF_EMPLOYED / 74 UNTRACKED / 124 blank | agy · rb | G7 |
| A7 | F1 own-wake is seat-file only; non-seat desks' citizens see `known` — Cut 2 (d) puts the work line in W2 `known` | agy · rb | cron-desk-run.js:557-562; G10 |
| A8 | F2 share counts in the trends form; no "simulation" or tag-token labels | agy · rb | buildTrendsSlice.js:194; cron-rhea-gate.js:208-209 |
| A9 | F3 tighten routes, never delete; seed `Businesses` roster join struck | agy · rb | agy F3; seedRecord.js:17-18 |
| A10 | F4 hospital intake kind is stored (Care_Justice_Census typed rows) — Cut 3 (b); world_summary wind/humidity/visibility — Cut 6 | agy · rb | agy F4 |
| A11 | agy N1 `schoolHooks` / `faithHooks` dead — retired in Cut 6 | agy · rb | buildSchoolsSlice.js:45, :170; buildFaithSlice.js:72, :133 |
| A12 | agy N2 EBMUD (BIZ-00019) stays grounded only inside the write packet — a Cut 2 card that reaches W3 grounds it | agy · rb | articleContamination.js:31 |
| A13 | B2 the person card never lengthens `profile` (300 clip, G6) | agy · rb | agy B2; Task 2 (b) |
| A14 | Employer is Simulation_Ledger.EmployerBizId; the Employment_Roster tab is a stale March copy no code reads | builder 2026-12-06 · rb | fix-map.md:166; lib/employmentRoster.js |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Lifestyle/trends evening rows are the prior night (C<N-1>) | map S8 · group-c | settled for lifestyle (G17: it reads only `source:prevEvening`); trends' shared lines mix tags — Cut 1 (e) labels by tag | buildLifestyleSlice.js:51-53, :88 |
| P2 | B2's "an appended fact card is cut at factCap 12" | agy | settled against for seat-file seats (G1–G3): the free W1 carries every fact; true only for the assigned W1 brief, lane state and the legacy ask. The person-field design stands on peopleCap, the 300 clip and Voices size, not on the cap | livedExperiencePacket.js:375-386; C118 Lila angle |
| P3 | F2's mint hazard at the canon door | agy | narrowed (G14): only the manual /post-publish and /write-edition runs reach `resolveBusinesses`; Cut 4 closes it anyway | ingestPublishedEntities.js:759; cron-saturday-run.js |
| P4 | The judicial "demand" number is the incident count | group-a | read the safety slice's `demandByHood` source before Cut 1 (c) | beatSliceKit.js:551; buildSafetySlice.js |
| P5 | Sharon's `spotted at` tightening cost (C115 2→0, C116 6→3, C117 3→1, C118 4→2) | agy F3 | per-route counts in the Cut 1 commit; if a seat drops to 0 on a cycle, the commit says so | agy F3 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Roster people's own week (transit, safety, health) | agy F5 #1 · group-a seam 5 | the worker's week beside "works at" | adopted into Task 5 (`lifeLines` on every wired person) |
| N2 | Casino rows ride the food slice (`FOOD_SECTOR` matches nightlife) | agy F5 #2 · group-a | — | held: group-a marks it intended per the business desk note; no change |
| N3 | carry_forward evening fields; the cycle's Oaks results on lifestyle | agy F5 #3 | hotspots, safety, traffic, food trend, famous seen | adopted into Task 6 (lifestyle) |
| N4 | Trends watchers + stale header; Seniors/Sick/Unemployed; name-in-line → ledger resolver (refuse the 6 duplicate names); copied `add()` closures | agy F5 #4 | — | watchers, hood moves, `add()` adopted into Task 6; the name resolver held for the trends cut's own read (David Okonkwo slot, Manfred) |
| N5 | Faith MembersList names, the church's own business row, Interfaith Council with no org row | agy F5 #5 | — | MembersList + titles adopted into Task 6; church business row adopted (Cut 2 `bizIndex` join by name); Interfaith Council held (no org row — engine data) |
| N6 | Schools hood numbers on the person; superintendent's prior baseline | agy F5 #6 | — | hood numbers adopted into Task 6; superintendent baseline held (workerWake.js:292-295 is the worker lane, not a slice) |
| N7 | Liaison MigrationIntent names, sick/unemployed, Rockridge skip | agy F5 #7 | — | adopted into Task 6 |
| N8 | Lives household rent/income/solo | agy F5 #8 | — | adopted into Task 6 |
| N9 | Opinion: mayor's two passes; an official's decision as their week | agy F5 #9 | — | adopted into Task 6 |
| N10 | Seed citizens joined back to LifeHistory by POPID + text | agy F5 #10 | room, company, share count for seed-led people | adopted into Task 5 |
| N11 | The month derived from the cycle on the calendar line | agy F4 | "April" beside Y3C14 | held for builder: newsroom rule "the simulation tracks progress in cycles, not months"; a calendar month invites calendar-driven stories |
| N12 | A business card (staff, pay) on each seed's `Businesses` | map S4 · group-c | — | held: those are the hood's businesses, not the event's (seedRecord.js:17-18); a card invites the writer to tie them to the event. Cut 1 relabels them instead |
| N13 | Work line on the citizen's own wake | builder 2026-12-05 (map §0, §8) | the citizen knows where they work | adopted into Task 7 |
| N14 | Existing profile overrun: civic 381, food 312, schools 301 chars at C118 — builders glue `why` onto `profile` (seedRecord.js:91; arts :40 "the reason rides where every packet prints the person") because `frozen()` drops `why` (G4) | agy B2 · rb measure | carry `why` through `frozen()` and stop the glue, so the 300 clip stops cutting the reason | held: touches every builder's glue; its own read once Cut 2 opens the carrier |
| N15 | Voices' picked page-owners get a work line at W3 | rb | Ines' "one plain clause on who they are" | held: Voices' W3 subjects come only from quotes and officials (livedExperiencePacket.js:1072-1088; cron-desk-run.js:3342-3353), so no fallback reaches page-owners — own read |

## Open questions

- None for the builder that blocks a cut. N11 and N12 are held for his word; the plan builds without them.

## Changelog

- 2026-12-06 (research-build) — Created from the map (§7 governs), the cards and agy's review, re-read at the line. Seven cuts; seat-file W1 uncapped (G2); live W1 people come from the sourcing pool (G4); mint path manual-only (G14); trends counts rows (G12).
