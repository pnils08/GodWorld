---
title: Housing Pressure From What the Sim Tracks Plan
created: 2026-12-11
updated: 2026-12-12
type: plan
tags: [engine, neighborhoods, draft]
sources:
  - phase05-citizens/neighborhoodTrajectoryEngine.js:234-276 (the only writer of HousingPressure)
  - live LifeHistory_Log Relocation-* lines C112–C119, Neighborhood_Map and Household_Ledger (read 2026-12-11, S848)
  - docs/plans/2026-12-11-a-move-is-the-memory.md (engine.381 — where this began; B, D, E)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.403"
  - "[[2026-12-11-a-move-is-the-memory]] — engine.381: the move line, the week count (MIGRATION_WEEK, live @257)"
  - "[[../research/2026-12-08-grok-housing-pressure]] — earlier pressure rulings (engine.382, engine.383 are its other rows)"
---

# Housing Pressure From What the Sim Tracks Plan

**Decided (2026-12-11, S848):** a hood's HousingPressure is rebuilt from what the sim tracks; it gets its own row and plan; the design is shown before any build. The shape asked for: borrows how a city reads housing pressure, worked to the sim, simple, particular to this world.

**Goal (ruled 2026-12-12, afternoon):** the hood number stays as built and is housing demand — how wanted a hood is. No desk, line or reader carries it as displacement. A move's line matches the move and says whether the household moved up or down. (Earlier shapes below — money only, then the leaver count — are the record; step 1 of money-only is live, nothing else of them is built into PROD.)

**Rows:** engine.403 · **Owner:** engine-sheet

**Decided 2026-12-11 (S848):** the hood's HousingPressure is rebuilt from what the sim tracks, design shown before any build. B is held behind it (the hook's words follow whatever the number becomes).

**Today (code read S848):** HousingPressure is a growth counter — growth +0.5 / +1 a Cycle, steady −0.5, decay −1, +0.1 per arriving household, −0.05 per leaving one, minus a passed housing motion (`neighborhoodTrajectoryEngine.js:234-276`). Its readers: engine — DisplacementRisk +pressure/2 (`migrationTrackingEngine.js:247`), destination score −pressure/4 (`:585`), the ten-week verdict for cost moves (`:511-519`), the hood Friction tag and its rent lines (`runNeighborhoodEngine.js:701`, `citizenDialMap.js:608`), two rent-worry event lines (`generateCitizensEvents.js:2517`), the debt lean (`generationalWealthEngine.js:383`), school drift (`updateNeighborhoodDemographics.js:821`), the QoL index (`updateCrimeMetrics.js:1119`), the crisis channel 'Housing Squeeze' (`generateCrisisBuckets.js:106,321`); text — the hook, reporter / economy / civic slices (`beatSliceKit.js:493`), neighborhoodSlice, texture grounding, cards, both packets, `draftContentRows.js:227` (as `displacement`), workerWake, civicBrief, civisJournal, cron-civic-run, the two auditors, the dashboard.

**Live data (read S848):** 73 citizen moves C112–C119 (people, each member logged). By destination against origin (C119 MedianIncome; rent is the hood rent share of it, so a lower median is a cheaper hood): 47 to a richer hood, 26 to a cheaper one. By the engine's own tag: 46 Drive-Up (all richer), 19 Composure-Up "leaving X for a better fit" (all cheaper), 8 Composure-Down cost / displaced (7 cheaper, 1 richer — Elle Lilo, A's case). Out-moves to a cheaper hood by origin: Rockridge 11 of 12, Jack London 7 of 11, Uptown 3 of 7, Downtown 2 of 8, Adams Point / Chinatown / Lake Merritt 1 each, every other hood 0 (Fruitvale 0 of 5). Rent over half of income with under a year saved: 1 active household citywide (Lake Merritt). The cost / displaced tag is the contaminated measure (only the planning flag, which the growth counter feeds, produces it); the destination's cost is not.

**Draft shape:**
1. A hood's number reads its own households over recent Cycles: (a) the hood's households that fell back for money — the engine's own cost moves, clean once the leaving score stops reading the hood number (§The picture: 'to a cheaper hood' counted rich households re-sorting); (b) the hood's households paying over half their income in rent with under a year saved. No growth term — growth stays on momentum and NEIGHBORHOOD_BOOM.
2. Window and weights are World_Config dials, seeded from the C112–C119 data.
3. Separate change, shown on its own: the leaving score stops reading the hood number (else the number makes the moves that make the number). Today's +pressure/2 term was put before and parked; it changes who moves.
4. The beat gets the week's moves as a count: moved, up, sideways, back — city and hood.
5. Every engine reader above (leaving score, destination penalty, Friction and rent lines, debt, schools, QoL, crisis channel) then reads a different number, so who moves and where changes — a multi-Cycle bench, old against new, before any build. Every reader keeps reading the column; the words each shows it under come to him one reader at a time.

## The picture (Task 1, read 2026-12-11 S848, live record, read-only)

- **"To a cheaper hood" is the wrong measure.** Of the 26 moves to a cheaper hood since C112, 18 are the misfit lane — households earning 1.5x+ their hood median re-sorting to a better fit (Benji Dillon's household, $13M, Rockridge → Piedmont Ave; Pablo Almanzar $780k, Jack London → Chinatown). Measured that way Rockridge read highest (8.3). Withdrawn.
- **The engine's own fall-backs are the boom's echo.** The 8 cost / displaced moves since C112 (the only path down): Elle Lilo (251 months of rent saved), Coen Cartier (398), Cilla Hall (101), Jem Steele (41), Mesi Westin (13) were buffered — the rent term cannot have flagged them; they were flagged on the growth counter +5, no degree +2, over 65 +1. Graciela Foster and Riley Boon have no household row. Juliet Choi (C112, 10 months saved) is the one that may have been rent. Rents after the move: 18–31% of income.
- **Squeezed now:** 1 household citywide (Lake Merritt) pays over half its income in rent with under a year saved.
- **So on the sim's own money data almost nobody fell back in eight Cycles,** and a number built from real fall-backs reads ~0 in every hood today, where the growth counter reads 10 in Downtown, Fruitvale, Jack London, Uptown and 8.5 in West Oakland.
- **Order that follows:** the fall-back count is only clean once the leaving score stops counting the hood number (and the degree, E). Until then the number would be fed by the moves the old number made.
- Draft scale used for the picture (a starting dial, World_Config): 10 x (fall-back moves out in the last 4 Cycles + people in squeezed households) / (10% of the hood's tracked residents), capped at 10. Script: scratchpad `picture403b.js` (read-only).

## Move lines from the line library (Task 13 — direction given 2026-12-12; design by engine-sheet, not built)

**Direction:** the coded move phrases come out; a move's line is drawn from Event_Content_Ledger by weight, chosen by what the move was. Housing demand keeps an effect on moving. A move to a lower-priced hood is not ruled out.

**What a move is, in the code's own parts.** `scoreHoodFit_` (`migrationTrackingEngine.js:546-562`) adds four parts for a household in a hood: rent near 30% of its income (0–4), the hood's run (+1.5 growth, −2 decay), minus the demand number ÷ 4, the household's income near the hood median (0–3). A move happens when the best admitted hood beats the household's own by 1.5. The household's own hood takes the same subtraction as any other.

**Worked on the record (hood state from the C116 / C117 beat files):** Benji Dillon, C117, Rockridge → Piedmont Ave. At his income the rent and income parts read 0 in every hood. Rockridge: steady, number 3.5 → −0.88. Piedmont Ave: growth, number 1.5 → +1.13. Margin 2.0: 1.5 from Piedmont Ave's growth run, 0.5 from its lower number — and 0.88 of the margin is Rockridge's own number counted against it; without that he stays (1.13). The line said "leaving Rockridge for a better fit". On today's values the Jack London, Uptown and Downtown leavers (Almanzar, Morton, Torres, Soto, Mooney) turn on the number at 10 taking 2.5 off the hood they live in.

**Design:**
1. `scoreHoodFit_` also returns its four parts. At a move, **why** = the part with the largest gain, destination over origin: `rent`, `growth`, `level` (a fixed order breaks a tie; under the entry-only rule the demand part of a destination is never a gain). **Direction** = `up` when the destination's MedianIncome is above the origin's, else `down` — the test the engine uses today.
2. The line = one pick from the pool `lifeEvent.move.<why>.<up|down>` on Event_Content_Ledger, by row weight, placeholders `{from}` `{to}`. The pick is seeded from POPID and Cycle (the engine.295 loss-row pattern), not the run's dice — who moves and where is byte-equal to before; only the words change. The owner's receipt ("sold the house in … ") stays appended; it is a fact.
3. No coded phrase remains. An empty pool writes the bare fact ("moved from A to B") and one counted log line. The rows go on the live tab before the PROD push.
4. Eight pools. Lines: grok drafts, agy checks, he approves word for word (the ECL line route). `lifeEvent.` is already kept out of the weekly citizen draw and `source:lifeEvent` is on the loader's list.
5. Unchanged in this task: the dial tag a move carries (engine.299), the CITIZEN_RELOCATED hook's shape (it takes the new phrase), the week's count line, who moves.
6. Open with him: whether the demand number counts against a hood for the people already living in it, or only for people trying to get in.

**Counted on week-of hood state (beat files C115–C119; household incomes are today's; 33 household moves, all 33 reproduce the 1.5 margin; the 28 people moved C112–C114 have no hood state on file):**
- Why × direction: up — rent 7, growth 7, demand 7, level 2; down — demand 4, growth 3, rent 3.
- 18 of the 33 clear the 1.5 margin only because the number is taken off the hood they live in (Dillon: 2.00 → 1.13 without it; Keane, Grand Lake → Piedmont Ave: 2.72 → 1.47). 12 of the 18 left a hood at 10.
- If the number counted only against a hood being entered, `demand` could still be the largest gain only through the destination side; the pool list follows the ruling. Draft only pools the record fires.
- Mechanics to carry into the build (advisor 2026-12-12): key the pools `lifeEvent.move.<up|down>.<why>` so the urn's own fallback lands on the plain `lifeEvent.move.<up|down>` pool (two approved pools can go live, no bare line, no coded line); one pick per household, from a seeded stream for the Cycle passed to `eclUrnPick_` (the urn keeps its no-repeat), not the run's dice.

## The shape of 2026-12-12 morning: people leaving — SHELVED the same afternoon (the number stays as built)

**Ruled:** housing pressure is how many people are leaving a hood. People wanting in is housing demand, a different thing. Hardship is the rarest event. Rents do not rise. Step 2 below (the rent-strain count) is not taken.

**Draft design (engine-sheet 2026-12-12, shown before any build — Task 9):**

1. **The number** = the hood's people who moved out in the last `housingPressureWindowCycles` Cycles (World_Config, seeded 4), one person one point, capped at 10. Each household member counts (the ruling says people). No growth term, no arrivals term, no share of residents: a small hood reads no higher than a large one for the same move, and it does not read the hood table's people columns (pipeline.133 steps those about 9x on its change week). The largest single household move in the 73 was 3 people (four times) — one household alone reaches the bar-3 readers; that goes into the first reader call.
2. **Source.** A living ledger citizen's neighborhood changes in one place: a move (`processRelocations_`, `migrationTrackingEngine.js:804`; the household row `:965`) — checked across the engine, no other writer. An intake mint sets a new row's hood (an arrival). A row also leaves the active ledger by death, a trade or the archive; those are not moves to another neighborhood and are not in this count — whether they count as leaving is his call, later. The hood table moves on net migration and has no leaving figure of its own.
3. **Carry.** Gross departures per hood per Cycle (`S.relocationNetFlow` is net: five in and five out read 0). Phase5-Trajectory runs before the moves, so the count rides a saved ring to the next Cycle — the `e403-s2` cost-move carry (`compactCostMoves_` / `seedCarriedCostMoves_`) widened from cost moves to every move. A move lands on the number the Cycle after it.
4. **Branch.** New worktree branch off main; `e403-s2` stays unmerged as the record of the dropped design.
5. **The readers are each his call, one at a time, after the number's picture** (Task 10). Each was written against another meaning. On the last four live weeks' count with the readers untouched: the hood Friction tag and the citizen rent lines (bar 3) would print in Rockridge, Jack London, Fruitvale and Downtown; the paper's line (bar 8) nowhere this week (Rockridge read 8 a week earlier); the crisis channel reads the outlier hoods (z 1.5); the destination score takes pressure/4 off a hood people are leaving; school drift and quality of life read it against the city middle; credit over 7; the ten-week verdict under 7; the civic.51 housing motion takes points off it.

**The picture (live LifeHistory_Log, C112–C119, 73 moves, all on the map; followed = living ledger rows C119):**

| Hood | Followed | Left C112–C119 | Arrived | Left C116–C119 (the number) | Cell today |
|---|---|---|---|---|---|
| Rockridge | 86 | 12 | 2 | 7 | 3.5 |
| Jack London | 70 | 11 | 3 | 5 | 10 |
| Fruitvale | 105 | 5 | 3 | 4 | 10 |
| Downtown | 87 | 8 | 3 | 3 | 10 |
| Temescal | 57 | 9 | 0 | 2 | 0 |
| Laurel | 55 | 4 | 0 | 2 | 0 |
| East Oakland | 16 | 3 | 3 | 2 | 0 |
| Grand Lake | 13 | 2 | 2 | 2 | 6.5 |
| Uptown | 83 | 7 | 0 | 1 | 10 |
| Chinatown | 66 | 6 | 4 | 1 | 0 |
| West Oakland | 137 | 1 | 23 | 1 | 8.5 |
| KONO | 25 | 0 | 8 | 0 | 3 |
| Piedmont Ave | 76 | 0 | 19 | 0 | 2 |
| the other nine | 12–103 | 0–1 | 0–3 | 0 | 0 |

- Four-week count at C115 / C116 / C117 / C118 / C119: Rockridge 5 5 7 8 7; Jack London 6 6 5 7 5; Temescal 7 4 3 3 2; Downtown 5 5 3 3 3; Uptown 6 4 4 4 1; Chinatown 5 4 4 2 1; Fruitvale 1 1 3 4 4. No hood reached the cap.
- The 30 who left in C116–C119 by the engine's own tag: 18 moving up, 7 a better fit, 5 income fit (4 of them Jack London) — all five before step 1 went live (C120 is its first live week).
- Script: scratchpad `picture.js` (read-only).

## The shape (decided 2026-12-11, S848: money only) — step 1 live, step 2 superseded by the ruling above

1. **Step 1 — the leaving score counts money only.** `assessDisplacementRisk_` (`migrationTrackingEngine.js:183-300`) keeps the rent terms (rent over half of income +4, over 30% +1, only for a renter without a year of rent saved) and drops the hood-number term (`:246-247`), the degree term (`:277-280`, engine.381 E) and the over-65 term (`:282-285`). The intent step (`updateMigrationIntent_`) is unchanged: at a max score of 5 the score-8 bar is never met, so planning = rent at half of income or more, considering = 40% or more — the household's own rent. C119 recount (engine.381 E notes): planning 22 → about 2. Changes who moves. Readers of the column to check at the build: `generateCitizensEvents.js:4159,4343` (`displacement` as an ECL condition field), `buildInitiativePackets.js:345` / `buildCivicVoicePackets.js:167` (count > 0 as at risk), `queryLedger.js:168`.
2. **Step 2 — the hood number from real fall-backs.** The trajectory engine writes HousingPressure from the hood's own cost moves out (last 4 Cycles, read from the migration engine's moves) plus people in its households over half their income in rent with under a year saved, against 10% of its tracked residents, capped 10 — window and bar as World_Config dials. No growth term; growth stays on momentum and NEIGHBORHOOD_BOOM.
3. Each built alone, benched over several Cycles old against new, shown to him before PROD. agy plan read first (quota back ~2026-12-12 evening).

### Step 2 as built (candidate `e403-s2`, 2026-12-11 S850, not benched)

- **The number.** `HousingPressure = min(10, 10 × (squeezed + fellBack) / max(1, housingPressureFullShare × tracked residents))`, then the civic.51 housing ease, 2dp. Rebuilt each Cycle; nothing carried in the cell; no growth term. `housingPressureFromHouseholds_` (pure), `neighborhoodTrajectoryEngine.js`. `S.neighborhoodTrajectory[hood]` gains `squeezed`, `fellBack`.
- **squeezed** = living, not-traded ledger rows of the hood whose household rents, holds under `SAVINGS_BUFFER_MONTHS` (12) of rent, and pays `RENT_BURDEN_CRISIS` (0.50) of its income or more — the plain fraction. `hoodHousingCounts_` over `readHouseholdRent_` (`migrationTrackingEngine.js`): one Household_Ledger read a fire, held on `ctx._rentRead`, reused by `assessDisplacementRisk_`, dropped when that walk ends.
- **fellBack** = people who left the hood with reason cost / displaced in the `housingPressureWindowCycles` Cycles before the one running. `processRelocations_` → `S.costMovesOut{hood: people}` → `compactCostMoves_` → `PREV_COST_MOVES_JSON` `{cycle: {hood: people}}` (saved every Cycle, last in `savePreviousCycleState_`) → `seedCarriedCostMoves_` → `S.previousCostMoves` → `costMovesInWindow_` (skips entries at or past the Cycle running). A move lands on the number from the next Cycle (Phase5-Trajectory runs before the relocations).
- **Dials** (World_Config, self-armed by `ensureEngine403Config_`): `housingPressureWindowCycles` 4, `housingPressureFullShare` 0.1 — this plan's draft values. A missing dial stops the writer by name.
- **Three choices the shape did not state, decided from the code:**
  1. *Household income = the greater of the household's books and its tracked members' sum.* The rent read took the tracked members' sum first (S316, when `HouseholdIncome` was a stale estimate). The books are rewritten every Cycle before this read (`updateHouseholdIncomes_`) and count the pay of a spouse the ledger does not track (engine.57, `GENERIC_SPOUSE_SALARY`); the household engine's own stress check reads the books. Step 1 bench C120: Beverly and Robert Hayes each formed a couple household priced at 76% / 74% on one income, 42% / 41% on the books; HH-0102-F054 (Temescal) 42% → 21%. **This changes step 1's live read too** (who is considering / planning), not only the hood number.
  2. *Savings = the greater of the `HouseholdSavings` cell and the tracked members' NetWorth.* The cell is blank in a household's forming Cycle; the fund already reads it this way (`planFundDisbursement_`). Step 1 bench C119: HH-0119-F006 (Lake Merritt, 58%) drops out.
  3. *The hood counts half or more on the plain fraction; the leaving score and intent keep the whole-percent read they had.* Marisol Rivera (POP-01062, 49.6%) rounds to 50 and stays planning-to-leave; the hood does not count her. Changing her flag is not in this step.
- **Removed:** the engine.93 Task 10 per-move deltas at all three ends — `S.relocationPressureDeltas` publish (`migrationTrackingEngine.js`), read + `relocation-pressure` ripple (`neighborhoodTrajectoryEngine.js`), the `relocation-pressure` seed class (`buildContractSeeds.js`).
- **Readers at an all-zero city (read 2026-12-11, counts owed to Task 6):** `generateCrisisBuckets.js` — `hp > 0 && z ≥ 1.5`, sd floored: with most hoods at 0 any hood above 0 is one crisis channel (onset needs 2); `updateCrimeMetrics.js` QoL and `updateNeighborhoodDemographics.js` school drift — median-relative, 0 at the median; `runNeighborhoodEngine.js:701` friction tint and `generateCitizensEvents.js` rent lines — at `dialHoodPressureBar` (3); `generationalWealthEngine.js` credit factor — over 7 only; `scoreHoodFit_` — −pressure/4 on a destination (today's 10s lose a 2.5 penalty); ten-week verdict — cost move worked if under 7. No rent kicker exists: MedianRent renders from MedianIncome (engine.160). All 1,077 living tracked rows sit in one of the 22 map hoods (C119).
- **On the step 1 bench data the new number reads 0 in all 22 hoods for four Cycles** (one squeezed household citywide under the corrected read is Rivera at 49.6%; arm b had 0 cost moves). Task 6 therefore needs planted bench rows to exercise the squeeze, the cost-move carry and the window close.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | The picture: today's number against the draft number per hood, C112–C119, from the live record (read-only) | es | done S848 (§The picture) |
| 2 | Design shown; his word on the shape | es | done S848 — money only (§The shape) |
| 3 | agy plan read — advice, not a gate | es | not sent: the brief covers the money-only step 2, which is not taken. A fresh read goes out on the Task 11 diff |
| 4 | Build the writer (`neighborhoodTrajectoryEngine.js`); dials on World_Config | es | built on `e403-s2` (`e0940b32e`, `c9e8efdbc`; worktree `/root/GodWorld-e403s2`), not benched — §Step 2 as built. housingPressure403 46/46, migrationRelocation 111/111, 65 test files loading the changed files pass |
| 5 | Step 1: the leaving score counts money only (hood number, degree, age out) — built alone, benched, its own before / after to him | es | built on `e403-s1` (`792f947a6`, on stage 124); migrationRelocation 107/107. **Benched 2026-12-11 21:25–22:18:** stage 124 vs + step 1, C120–C123 each arm, eight fires PASS, 0 new Engine_Errors — `output/engine-sheet/2026-12-11-e403-s1/RESULTS.md`. Planning 24/21/31/31 → 3/1/1/1; considering ~430 → 6; cost moves 2 → 0; MASS_EXODUS / FORCED_MIGRATION hooks → 0; the move-up pool equal in both arms (94 = 94 households at C120; no flagged household earned past the bar; cap never near) — who moves up differs by the roll order, 18 vs 34 households, not separable in one run. The 20:29 run was void (collision). Shown and approved 2026-12-11. **LIVE PROD stage 125 @260** (22:30; main `44d0e2661`); smoke C120 in DEPLOY_HISTORY §PROD stage 125 |
| 6 | Multi-Cycle bench, old against new: who plans, who moves, where; every engine reader's output | es | **benched 2026-12-11 23:03 – 12-12 00:22**, C120–C123, three arms (stage 125 / + step 2 / + step 2 with bench-only test rows), 12 fires, 0 new Engine_Errors — `output/engine-sheet/2026-12-11-e403-s2/RESULTS.md`. New number 0 in all 22 hoods as the world stands; HOUSING_PRESSURE_HIGH 5–6 → 0; hood Friction tags 17–34 → 0–1; rent lines 35–39 → 0; school quality in the six growth hoods stops falling (G-EC62); credit's pressure term (+0.09 in five hoods) gone from C121; ten-week verdicts the same; quality-of-life composite not saved, its readers not separated. Moves into the seven high hoods 5 of 28 against 17 of 34 people — one run each, three people moved in both, so the dice are not separated from the number (one household, C120: Rockridge → Piedmont Ave old, → Downtown new). Hayes pair and two Okonkwo off the leaving flag; the books' income also opens reads the member sum did not (a household whose tracked members earn nothing). **Schools are on hold (engine.396) and this moves their drift** — [[../for-claude-review/2026-12-12-es-note-rb-e403-schools]]; his word covers it before PROD. Test rows: squeeze reads, a cost move carries and the window closes; one squeezed person in a 12-resident hood reads 8.33 and fires the hook. Not shown to him yet |
| 7 | Each reader's words (hook, slices, packets, cards, brief, journal, dashboard), one at a time to him | es | folded into Task 10 |
| 8 | Plan trued to the ruling; the ordinary-week picture of the leaver count from the live record (read-only) | es | done 2026-12-12 (§The shape (ruled 2026-12-12)) |
| 9 | The picture shown (people who moved to another neighborhood, last four weeks, beside today's cell) | es | shown 2026-12-12 — not taken: the number stays as built, as housing demand |
| 10 | Each reader, one at a time to him, before / after: what it does and says with the number as housing demand (Friction + rent lines, the paper's line, crisis channel, destination score, schools, quality of life, credit, ten-week verdict, the housing motion; then the text readers) | es | not started |
| 11 | ~~Build the leaver count~~ | es | dropped 2026-12-12 (writer unchanged) |
| 14 | Demand counts on the way in, not against the hood a household lives in (ruled 2026-12-12) — `scoreHoodFit_(…, livesThere)` | es | built on `e403-entry` (`7ca47b24a`, worktree `/root/GodWorld-e403entry`), 1 engine file; migrationRelocation 112/112 (two new cases fail on main), the four other suites loading the file pass. Replay on the record (C115–C119, week-of hood state, today's incomes): 33 household moves (23 up, 10 down) → 15 (by week 12/5/4/9/3 → 8/0/1/4/2); the 15 are 13 up, 2 down; inputs and output frozen in `output/engine-sheet/2026-12-12-e403-entry/`; pulled by rent 8, growth run 6, income level 1. Dillon (1.13), Keane (1.47), Okoro (1.11) fall under the 1.5 margin — the growth run alone no longer carries a household whose rent and income parts read 0. Not benched: SANDBOX 1004 is research-build's (engine.286). Shown to him 12-12 |
| 12 | Bench each reader change that alters engine behaviour, ordinary weeks, shown before PROD | es | not started |
| 13 | Move lines match the move and say up or down. Live C112–C119 check (73 moves): 46 'moving up' all to a richer hood; 19 'leaving X for a better fit' all to a lower-priced hood, every household out-earning the hood it left by 1.5x or more; 8 income / cost lines 7 lower, 1 richer (Jack London → Lake Merritt). On today's hood values the 19 turn on the destination score's growth (+1.5) and −pressure/4 terms — the money and class terms read 0 or near it for these incomes | es | check done 2026-12-12. **Built on `e403-lines`** (`1923efc31`, on `e403-entry`; worktree `/root/GodWorld-e403lines`): parts on the score, `moveWhy_`, `moveLine_` through the shared urn on a Cycle-seeded stream, hook fields `moveDirection` / `moveWhy`, coded phrases out; migrationRelocation 131/131, ten suites touching moves pass. Owed: stub map at the merge; the lines — brief written ([[../for-claude-review/2026-12-12-es-brief-agy-move-lines]], six pools); grok not available — agy drafts when its quota returns (~17:00 12-12), engine-sheet checks each line against the brief's rules; his word on every line; rows on the live tab before PROD; bench with e403-entry. A leave-flag move draws the plain pool of its direction only (`e0e97d64c`; 132/132). **The lines branch does not go to PROD with empty pools** — a bare move says neither up nor down; entry-only can go live alone. The one parser of a move line (`buildNeighborhoodTexture.js:117`) reads a bare move, a worded one and a line with a dash in it. Seen, his call later: a cost-lane move keeps its Composure-Down tag whichever way it went |
| B | engine.381 B — the HOUSING_PRESSURE_HIGH line (branch `e381-two`); its words follow what the number becomes | es | held |
| D | engine.381 D — MASS_EXODUS / FORCED_MIGRATION lines (branch `e381-flagline`); they count the flag the number feeds | es | held |
| E | engine.381 E — the degree term out of the leaving score (branch `e381-degree`) | es | held |

## Acceptance

1. No engine line, hook, slice or packet hands the number over as displacement, rent rising or households pushed out — read on a live Cycle's deck, slices and citizen lines.
2. Who moves and where, old against new, shown to him before PROD — bench counts.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Wiring card: `S.relocationPressureDeltas` | engine-wiring agent | in-session 2026-12-11 (not filed) | read-only — headline checked in code |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | `S.relocationPressureDeltas` never crosses a Cycle: `ctx.summary` is rebuilt each fire (`godWorldEngine2.js:628`), the trajectory engine reads it (`neighborhoodTrajectoryEngine.js:173,249`) before the migration engine writes it (`migrationTrackingEngine.js:918-922`; phase order `godWorldEngine2.js:776-777`), and no carry saves it. The arrival / departure part of today's HousingPressure has never run — the number is the growth counter alone. Step 2 replaces it | engine-wiring card · es (checked in code) | wiring card 2026-12-11; the lines named |
| A2 | Step 2's carry copies the working sibling: `S.relocationNetFlow` → `compactRelocationFlow_` (`finalizeCycleState.js:560`, saved `:692` as PREV_RELOC_FLOW_JSON via `saveCarryForwardBlob_`, `loadPreviousEvening.js:125`) → `seedCarriedRelocationFlow_` (`loadPreviousEvening.js:518`). Per-hood ints, well under the 9 KB prop cap | engine-wiring card | the lines named |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The tracked sample is small (73 people moved in eight Cycles; 0–12 per hood), so a hood number from moves needs a window of several Cycles to mean anything | es | Task 1 picture | live read S848 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|

## Open questions

- None open. (Task 14, ruled 2026-12-12: the entry-only rule stays as built; a move to a hood on a good run comes back through the citizen's own aim — engine.286's part of the code, research-build's job, note filed.)

## Changelog

- 2026-12-12 23:55 (engine-sheet, S852) — Ruled: the housing number out of the debt cost. **LIVE: PROD stage 137 @272** = stage 136 + 1 file at `c9bb6f43b` (`creditFactorFor_`: momentum alone); on main. Bench one arm PASS, 0 new errors; proof `debtLean.test.js`. **Next to show him: reader (3), school drift** — `updateNeighborhoodDemographics.js:958` `pressure: -(number − city median) × schoolPressureWeight`; the median of the 22 hoods is 0, so a hood at 10 carries −2.0 against a weekly step of 0.1 (crime's term is about ±0.3): Downtown, Fruitvale, Jack London, Uptown, West Oakland, Grand Lake, Rockridge, KONO have their school quality pulled down each Cycle by their demand. The weight is engine.396's World_Config dial (research-build's row; seed 0.2 in `ENGINE396_CONFIG_SEEDS`, '0 = pressure does not touch schools'); not on the live tab yet — seeded on the first fire carrying engine.396. Whichever way he rules, the build is coordinated with research-build.

- 2026-12-12 23:36 (engine-sheet, S852) — All ten crime lines approved as drafted. **LIVE: PROD stage 136 @271** = stage 135 + 1 file at `b673b42ad` (`PRESSURE_TEXT.hood` = the kept line + ten); on main `543cc456e`. In code, not on the line library, because every fold reads a pressure line's cause off its exact text. Bench: one arm, PASS, 0 new errors, pool not drawn. Next to show him: reader (2), `creditFactorFor_` — each point over 7 adds 3% to the chance a debt grows and to what paying it down costs (`debtLean_` :312, payoff :473); on the C119 map five hoods are over 7 (four at 10, West Oakland 8.5), 486 tracked citizens live there, 295 carry debt.

- 2026-12-12 23:14 (engine-sheet, S852) — Ruled: the crime-triggered hood line loses its two rent lines. **LIVE: PROD stage 135 @270** = stage 134 (research-build's engine.399, pushed 22:55) + 1 file at `411ae0c50` (`utilities/citizenDialMap.js`); on main `6bcaec5ae`. The two lines sit in `PRESSURE_TEXT_RETIRED.hood` so lines already on lives fold and count as before. Bench: one arm, PASS, 0 new errors, pool not drawn (no hood over the crime bar). agy drafted ten replacement crime lines (`89e9444d9`); mechanical check clean on all ten (no rent/housing/money word, no invented crime, no digit, no repeated opener, none reuses 'corner' / 'crowd' / 'after dark'); shown to him, awaiting word per line. Where approved lines live (code pool or line library with the cause lookup extended) is decided at the build. Seen, not built: `generateCitizensEvents.js:2159` quality-of-life pool `LOW.housing` ('heard the rent talk on the block turn anxious', 'watched a neighbor pack up for somewhere cheaper') and `HIGH.housing` ('…the rent is holding') — drawn when the hood's quality-of-life part `housing` is its weakest / strongest; 0 uses C117–C119. It hangs on reader (4), the quality-of-life part.

- 2026-12-12 22:19 (engine-sheet, S852) — Ruled: nothing hard-codes a crisis that does not exist. **Friction tint LIVE: PROD stage 133 @268** = stage 132 + 1 file at `73b5f1f26` (`runNeighborhoodEngine.js`: the housing arm of the engine.176 tint out, crime the one trigger); on main `cda2567b6`. Bench C120: hood-pressure lines 34 → 0, ordinary neighborhood lines 35 → 50, rent-cause 3 → 2; both arms PASS, 0 new errors. C120 read adds: 0 `PRESSURE_TEXT.hood` lines unless a hood clears the crime bar. Seen, not built: the crime trigger draws from the same three-line pool, two of them rent lines ('heard the rent talk on the block turn sharp', 'the for-rent signs outnumbered the welcome mats this month'); World_Config `dialHoodPressureBar` has no reader (row left on the sheet). Left on the row, each a world call: credit cost over 7 (`creditFactorFor_`), school drift, the quality-of-life part.

- 2026-12-12 21:45 (engine-sheet, S852) — **Crisis sign LIVE: PROD stage 132 @267** = stage 131 + 1 file at `3c92d3c30`; on main `47bac7365` with the coupling map. Bench (two runs, `output/engine-sheet/2026-12-12-e403-crisis/RESULTS.md`): candidate PASS, 0 new errors; no tab-by-tab comparison — the live Simulation_Ledger changed between the arms' syncs both times (17 rows, 50 rows; gap log); no arm had a crisis row. Equality at C120 rests on the read (two call sites of `evalChannels_`, no carried arc, no dice), the change on test 8c. C120 read adds: no crisis line cites the housing number; a crisis, if one opens, lists two real signs. Left on the row, each a world call, shown one at a time: the Friction tag (39 citizen lines at C119), credit cost over 7, school drift, quality-of-life part.

- 2026-12-12 21:05 (engine-sheet, S852) — Ruled: housing demand is never a crisis sign. Cut on branch e403-crisis `3c92d3c30` (1 engine file, `generateCrisisBuckets.js`: channel, `HOUSING_Z`, the mean/sd of the number, the 'Housing Squeeze' name row); `crisisNaming.test.js` 64/64, its new 8c replays the C114 Downtown week (no arc) and 4 of its checks fail on main's file. Read before the cut: live carry holds no crisis arc; the file draws no dice; no other code parses the evidence line. Bench on stage 131 booked 20:50. **The number's four other engine readers, read in code (each a world call, none built):** (1) `runNeighborhoodEngine.js:701` — a citizen in a hood at or over `dialHoodPressureBar` (3) can have the week's neighborhood line replaced by a `[Friction]` tag from `PRESSURE_TEXT.hood` ('heard the rent talk on the block turn sharp' / 'noticed the corner had a different crowd after dark' / 'the for-rent signs outnumbered the welcome mats this month'), `outabout` −1; the same branch fires on the hood crime bar. Live LifeHistory_Log: C118 21 lines, C119 39 (West Oakland 10, Rockridge 8, Jack London 6, Uptown 6, Fruitvale 6, Downtown 3; 37 Friction, 2 Strain). (2) `generationalWealthEngine.js:383` `creditFactorFor_` — each point over 7 adds 3% to the cost of paying debt down. (3) `updateNeighborhoodDemographics.js:932` school drift — a number over the city median pulls the hood's schools down (`schoolPressureWeight`). (4) `updateCrimeMetrics.js:1135` quality of life — `parts.housing = -(number − median)/20`.

- 2026-12-12 20:40 (engine-sheet, S852) — Stabilization Fund seat's charge says 'housing demand' (ruled; landed on main, `scripts/workerWake.js:595`). Crisis channel read further — corrects the 20:10 entry's '0 uses': the NAME 'Housing Squeeze' has 0 uses, but the evidence line has fired. `generateCrisisBuckets.js:322-325` counts a hood at z ≥ 1.5 over the city's HousingPressure as one channel; onset takes 2 (`ONSET_CHANNELS`). C114: 'The Downtown Transit Snarl — Downtown under strain: transit disruption; housing pressure 10.00 (city 2.41)' — WorldEvents_V3_Ledger 1 row, Story_Seed_Deck 1 (major), Story_Hook_Deck C114–C116 ('easing but still strained: housing pressure 10.00 (city 2.52)'). The demand number was the second channel. On the C119 map (22 hoods, mean 2.89, sd 4.03, bar 8.92) four hoods clear it: Downtown, Fruitvale, Jack London, Uptown, all at 10. Whether demand is crisis evidence: put to him.

- 2026-12-12 20:10 (engine-sheet, S852) — Remaining 'housing pressure' words, read in code. (1) `scripts/workerWake.js:595` Stabilization Fund seat's charge — live prompt, to be shown. (2) `lib/civicMolds.js:61` '; housing pressure eases there' — dormant: the live `civicMold_housing` carries no `housing=` effect (`output/beats/Civic_Motion_Config.jsonl`), so the clause is never printed and `motionHousingEase_` returns 0. (3) `phase03-population/generateCrisisBuckets.js:106,322-325` — a hood whose number sits `CRISIS_DETECT.HOUSING_Z` above the city's counts as one piece of crisis evidence and can name the crisis 'The <hood> Housing Squeeze'; 0 uses of that name in the current beats (WorldEvents_V3_Ledger, LifeHistory_Log, Story_Hook_Deck). Whether demand is crisis evidence at all is a world call, not a label. (4) `neighborhoodTrajectoryEngine.js:297` — the cell write's reason string, no reader.

- 2026-12-12 19:55 (engine-sheet, S852) — Ruled and landed on main (Node side): 'Housing demand' on the neighborhood cards (`buildNeighborhoodCards.js:553`) and in the workers' section title (`workerWake.js:425`). Rule store re-synced from the memory files (7 upserted); the superseding note ranks first on a housing-pressure search, older derived snippets remain below it. Left: the Stabilization Fund seat's charge ('the rent and housing pressure in the neighborhoods'), the housing motion's line ('housing pressure eases there'), and the number's other readers.

- 2026-12-12 19:38 (engine-sheet, S852) — **Task 13 LIVE: PROD stage 130 @265** = stage 129 + 1 file at `90abdd1ba`; landed on main `f1c87a3bc` with the coupling map and stub map. On his go: 38 approved rows on the live Event_Content_Ledger 19:26 (read back), then the push — held from 19:28 to 19:37 while research-build's engine.404 bench ran on the stage 129 base. C120 read: every household move carries one of the 38 lines (or the owner's receipt after it), none bare (`S.moveLines.bare` 0), hooks carry direction and why, 0 new errors. Left on this row: the remaining 'pressure' words — neighborhood cards, the workers' section title and the Stabilization Fund seat, the housing motion's line — and the other readers of the number (Friction tag, crisis 'Housing Squeeze', schools, QoL, credit, ten-week verdict).

- 2026-12-12 19:05 (engine-sheet, S852) — Task 13 benched on stage 129: d = PROD, e = + the move lines (`90abdd1ba`), 38 approved rows on the bench tab. Both PASS, 0 new errors; the same five people move the same way; 81 tabs identical, every differing row traced to the move words (HookIds and one time stamp aside); lines drawn: `up.growth` 2, plain `down` 3, all from the approved 38, none bare. Owed before PROD: the 38 rows on the live tab (his go).

- 2026-12-12 17:58 (engine-sheet, S852) — Move lines: pool `lifeEvent.move.up` approved, all eight as drafted. Pool 2 (`lifeEvent.move.down`) approved 18:00, all eight as drafted. Pool 3 (`lifeEvent.move.up.rent`) ruled 18:03: lines 1, 2, 4, 5, 6 approved as drafted; line 3 ('earning past {from}, they took a step up…') out. Pool 4 (`lifeEvent.move.up.growth`) ruled 18:06: lines 1, 2, 3, 5, 6 approved as drafted; line 4 ('found a calmer, more affluent neighborhood…than the streets they left behind') out. Pool 5 (`lifeEvent.move.up.level`) approved 18:09, all six as drafted. Pool 6 (`lifeEvent.move.down.rent`) approved 18:12, all six as drafted. **38 lines approved** (8, 8, 5, 5, 6, 6): `output/engine-sheet/2026-12-12-e403-lines/rows.json`.

- 2026-12-12 17:50 (engine-sheet, S852) — Move lines: agy drafted six pools, 40 lines, 17:34 (`output/antigravity/2026-12-12-review-move-lines-draft.md`, `9ebf4168f`, one file). Checked line by line: no full stop, capital, number, unknown token, engine word, hardship or rent-rise word; no repeated opener in a pool; direction plain in all 40. Read against the code: 'pricier' is true of a richer hood (rent is rendered from income); `up.growth` #4 says the streets left were less calm — not something the move knows. e403-lines `90abdd1ba`: a growth line is drawn only when the hood moved to is on a growth run. Approval word for word, one pool at a time: pool 1 (`lifeEvent.move.up`) shown.

- 2026-12-12 17:27 (engine-sheet, S852) — The weekly line drafter (run-cycle step 5.6) landed on main (`a99a17de7`, merge `3b7ab7342`): each hood is handed as `housingDemand` + `trajectory`; `displacement` is out of the facts and out of the gate list the model is offered; the offline backend's two lines from the number are gone. Its offline test 60/60 (run on the spend unlock set by hand 17:24; no paid call); the two other suites loading it pass. Not run: the script itself against live facts — the step guard holds it to the run-cycle chain; first real run is C120's step 5.6. The loader still accepts a `displacement` gate (0 rows use it).

- 2026-12-12 17:20 (engine-sheet, S852) — Ruled and landed on main (`67299a6b3`, Node side, no deploy): the label is 'housing demand' in the reporters' hood notes (`lib/neighborhoodSlice.js`, `buildNeighborhoodTexture.js`), the beat desks (`beatSliceKit.js` `pressureText`), the city hall office slice, the civic run's felt line and the Civis journal. Live read: Downtown prints 'housing demand 10 (a growing block — growth raises this number)'. Not shown to him yet, untouched: `buildNeighborhoodCards.js:553` 'Housing pressure: N', `workerWake.js:425` section title and `:595` the Stabilization Fund seat, `lib/civicMolds.js:61` 'housing pressure eases there', the slice field name `housingPressure`. Seen: cron-civic-tick, maraM1 and wakeHealthPerception tests fail on main (not this change).

- 2026-12-12 16:49 (engine-sheet, S852) — Ruled and done on live Event_Content_Ledger: rows 776, 783, 792, 807, 1288 (the five lines stating a rent rise) Active yes → no; each read back as the same line, off (`output/engine-sheet/2026-12-12-e403-entry/ecl-rent-rows-off.txt`). Kept on the tab for the day a rent rise exists to trigger them. Pools after: `lifeEvent.home.up` 13 active of 14, `.down` 12 of 14, `.down.M` 7 of 8, `hood.downtown` 3 of 6. The loader skips Active = no (`loadEventContentLedger.js:298`). Rows 776–807 are engine.286's lines (research-build): told in the note file. The coded fallback 'Another landlord letter in {hood}…' fires only if the pool is empty.

- 2026-12-12 16:55 (engine-sheet, S852) — Ruled: the sim may have periods of distress; the fault is forcing that framing. A rent-rise or displacement line fires only when weighed on that thing happening; displacement is not offered as an event until it does. Follows: (a) the weekly drafter stops handing the hood number as `displacement` and stops offering it as a gate — held on the spend guard (the file names a paid endpoint; the unlock is set by hand); (b) five active library rows state a rent rise with no trigger (rows 776, 783, 792, 807 on the home pools — engine.286's, research-build's lines; row 1288 `hood.downtown`) — shown word for word, switched off only on his word.

- 2026-12-12 16:45 (engine-sheet, S852) — After-push checks on arm c (`check3.js`): the five HOUSING_DEMAND_HIGH hooks carry Culture Desk and a journalist at priority 7 as before, and five seeds are made from them; no code, agent prompt or skill reads the old type name. Second route for the number to a citizen: none live — 0 of 1,495 library rows carry a `displacement` condition, 0 drafter stub lines in the life log. Still open, runs inside Sunday's cycle: the weekly content-ledger drafter (run-cycle step 5.6) hands the model each hood as `displacement: <HousingPressure>, gentriPhase: <trajectory>` and offers `displacement` as a gate; its stub backend carries two lines ('pricing a move off the block', 'counted the moving trucks'). Seen on the library, not built (rents do not rise): active rows saying a rent went up — `lifeEvent.home.up` ×1, `lifeEvent.home.down` ×2, `lifeEvent.home.down.M` ×1 (`auth:lifeEvent-t2`), `hood.downtown` 'frustrated murmurs about rising rents' (`auth:auto`).

- 2026-12-12 16:23 (engine-sheet, S852) — **LIVE: PROD stage 129 @264** = stage 128 + 3 files at `bf0bfc9c7` (entry-only rule, the hood line in the ruled words, the two rent lines out); landed on main `57976f174` with the coupling map and stub map. Bench: nine fires PASS, 0 new errors — household moves C120–C123 35 on live code, 13 under the rule; West Oakland loses 14, then none; moves into a hood at 8.5 or above 5, then 6 (`output/engine-sheet/2026-12-12-e403-entry/RESULTS.md`). C120 read: the moves are few, no wave out of a hood at 8 or above, HOUSING_DEMAND_HIGH in the ruled words, 0 rent lines, 0 new errors; engine.381's read that week carries two changes (step 1 and this). Seen on the bench in both arms, not built: Marisol Rivera (POP-01062) carries the leave flag four Cycles and never moves. Open: move lines (e403-lines, rebase on stage 129); remaining readers — slice labels 'housing pressure', the drafter's `displacement` field and its two stub lines, Friction tag, crisis 'Housing Squeeze', schools, QoL, credit, ten-week verdict, the housing motion's words.

- 2026-12-12 (engine-sheet, S852) — Readers' words, second: ruled — the two citizen rent lines at dialHoodPressureBar come out (34–40 a week live; 74 over C118–C119). Built on `e403-words` (`bf0bfc9c7`); `testNeighborhoodLoop` C2g asserts none fires; its C2g3 / C8f fail on main the same way (gap log). Bench: arm c = stage 128 + entry-only + both wordings, one C120 fire (`run-words.sh`) after the two-arm run.

- 2026-12-12 (engine-sheet, S852) — Readers' words, first: the hood line at 8 or above ruled word for word — 'X housing demand at N/10: one of the most wanted neighborhoods in the city, hard to get into', type HOUSING_DEMAND_HIGH. Built on `e403-words` (`9fd33efd5`, on e403-entry; worktree `/root/GodWorld-e403words`); one file, no reader keys on the type name. Bench: one fire with e403-entry after the two-arm run.

- 2026-12-12 (engine-sheet, S852) — Task 13 built on e403-lines: a move's words from lifeEvent.move pools by direction and why, coded phrases out, the run's dice untouched. Line brief written for six pools; grok is not signed in.

- 2026-12-12 (engine-sheet, S852) — Ruled: the entry-only rule stays as built; the move for a hood's good run returns through the citizen's aim (engine.286, research-build). With no own-hood term `demand` cannot be a move's largest gain: the whys are rent, growth, level.

- 2026-12-12 (engine-sheet, S852) — Ruled: demand makes a hood harder to get into; it does not count against a household's own hood. Built on e403-entry (Task 14), tests pass, replay 33 → 15 household moves over C115–C119. Bench waits on the sandbox.

- 2026-12-12 (engine-sheet, S852) — Direction: coded move phrases out, a move's line drawn by weight from Event_Content_Ledger by what the move was; demand keeps an effect on moving. Design written (§Move lines from the line library): why from the destination score's own parts, eight pools, seeded pick. Dillon's C117 move worked from the beat files: growth run 1.5 of the 2.0 margin, lower number 0.5.

- 2026-12-12 (engine-sheet, S852) — Ruled: the number stays as built and is housing demand; move lines must match the move and say up or down. Leaver count shelved (Tasks 9, 11). Move check on the live record added as Task 13.

- 2026-12-12 (engine-sheet, S852) — Open at the showing: whether the number is demand (as the live cell behaves) or leaving. Read for it: the engine's own words carry the displacement reading to the desks — the HOUSING_PRESSURE_HIGH line ("rents climbing, households stretching to stay"), `draftContentRows.js:227` (the cell passed under the key `displacement`), the two citizen rent lines, the bare `housing pressure: N` in `neighborhoodSlice.js:91`. A hood average of the citizens' intent figure: C119 ledger (pre step 1) considering = Fruitvale 98 of 106, Downtown 84 of 88, Uptown 79 of 84, West Oakland 73 of 138, Jack London 65 of 70 — the hood cell pushed onto its citizens; since step 1 the figure reads only the household's own rent, income and savings (bench: 1–3 planning, about 6 considering citywide). Task 9's leaver count waits on this.

- 2026-12-12 (engine-sheet, S852) — Plan trued to the ruling: goal, shape and tasks 8–12 for the leaver count; picture from the live record (C116–C119: Rockridge 7, Jack London 5, Fruitvale 4, Downtown 3). The agy brief for the dropped step 2 is not sent.

- 2026-12-12 (engine-sheet, S850) — Offline replay, live C112–C119, households leaving per hood in 4 Cycles: max 6 (Temescal); 34 of 36 leaving units were moving up. At 1 household = 1 point the bar-3 rent lines would fire in 3–6 hoods a week, the paper line never.

- 2026-12-12 (engine-sheet, S850) — Ruled at the showing: housing pressure is how many people are leaving a hood; demand is separate; hardship is the rarest event. Step 2 as benched (rent-strain count) not taken, stays on e403-s2 unmerged. Live cell counts arrivals/growth: runs backwards.
- 2026-12-12 (engine-sheet, S850) — Live C112–C119 from LifeHistory_Log: 73 moves, 65 moving up / better fit, 8 income fit. Left: Rockridge 12, Jack London 11, Temescal 9, Downtown 8, Uptown 7. West Oakland 1 left / 23 arrived, cell 8.5; Temescal cell 0.

- 2026-12-12 (engine-sheet, S850) — Ruled at the showing: rents do not rise in the sim. Code agrees (rent set at forming, move, purchase only). The bench's raised-rent rows are arithmetic proof, not a world picture; the hook's "rents climbing" is wrong words (Task 7).

- 2026-12-12 (engine-sheet, S850) — Bench read completed: credit, verdict, rent-crisis hook, moves per Cycle, run time added to RESULTS. Step 2 stops the school slide in six hoods; schools are on hold, so that goes to him first.

- 2026-12-12 (engine-sheet, S850) — Step 2 benched, three arms C120–C123, 12 fires, 0 new errors: 0 in all 22 hoods as the world stands; test rows prove squeeze, cost-move carry, window close. Detail in Task 6 and RESULTS.md.

- 2026-12-11 (engine-sheet, S850) — Step 2 built on `e403-s2` (not benched): the hood number counted from its households, one shared rent read, cost-move carry, two dials; three choices recorded in §Step 2 as built.

- 2026-12-11 (engine-sheet, S850) — Step 1 LIVE: PROD stage 125 @260 (22:30), approved after the bench picture; merged to main `44d0e2661`. Smoke at C120. Step 2 (the hood number) starts on his word.

- 2026-12-11 (engine-sheet, S850) — Step 1 benched on stage 124, C120–C123 each arm, eight fires PASS: planning 24–31 → 1–3, cost moves 2 → 0, exodus hooks → 0; move-ups untouched. Sandbox free. Shown to him next.

- 2026-12-11 (engine-sheet, S850) — Step 1's first bench void (research-build booked the sandbox at 20:36 during it; both C120 arms HALT on an emptied bench sheet; live untouched). Row and Task 5 trued; the re-run waits on the free mark.

- 2026-12-11 (engine-sheet, S848) — Wiring card on the move carry: the relocation pressure deltas never reach the next Cycle (dead since engine.93); step 2's carry copies PREV_RELOC_FLOW_JSON's path.

- 2026-12-11 (engine-sheet, S848) — Step 1 built now on his word (agy read stays owed, advice not a gate): rent terms kept, hood number / degree / age terms and the Neighborhood_Map read out. Bench: PROD stage 123 vs + step 1, C120–C123 each arm.

- 2026-12-11 (engine-sheet, S848) — Shape decided: money only. Step 1 the leaving score (rent and savings; hood number, degree, age out); step 2 the hood number from real fall-backs and rent squeezes. agy plan read next, then step 1 alone.

- 2026-12-11 (engine-sheet, S848) — Task 1 picture: 'to a cheaper hood' withdrawn (18 of 26 were rich households re-sorting); the 8 engine fall-backs were flagged by the growth counter, degree and age, not rent; real squeezes: 1 household. A real-data number reads ~0 everywhere today.

- 2026-12-11 (engine-sheet, S848) — Created from engine.381 on his word (own plan). Readers mapped, C112–C119 data read, draft shape carried over; B, D, E held here.
