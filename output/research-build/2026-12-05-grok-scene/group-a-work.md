# Group A — grok scene notes vetted: business, food, health, transit, public safety (C118)

Read-only. (a) stored data the slice drops; (b) shared sentence needing label/share count; (c) new engine data or builder's call; (d) constrains citizen speech; (e) wrong/stale. ENGINE = substrate, marked not designed. One bucket per row. (Card rewritten once after advisor review; no other writes.)

## Read first: the citizen is not shown the "packet"
All five desks are seat-file (`cron-desk-run.js:63-75`). Every landed C118 interview has `claims.basis:"own-wake"` (all 10 landed quotes across the five packet.json). `citizenVoice.js:500-515` passes `ownWake` to `voiceOne`; `:297-298` runs `wakeForInterview`; `:359` `const system = woke ? woke.system : …` — `inputPacket.known` is never in the prompt. The citizen sees `lib/citizenWakePrompt.js:52-100`: occupation, hood, age, own record (`renderOwnRecord`, wakePerception.js:834-860, wired :89; `buildPool` live-sheet `Income`, :728-775), life block. Not shown: employer (`employerBizId` pooled at :761, never rendered), seed, slice facts. `newsroomInterviewContract.js:129-149` strips story evidence on purpose (builder 2026-11-24). Own-week now whole Cycle (pipeline.124, 1650b3fac); all C118 runs predate it.
So "packet = three facts" is true of the packet file only. Reporter side is live: `formatMarkdown` (beatSliceKit.js:281) prints `profile — why`; the reporter/planner picks the person and writes the question from it.

## Business
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Seed person lines show no employer (Ron = BIZ-00020, asked about the casino) | a | snapshot `EmployerBizId:"BIZ-00020"`; line "Ron Arenson — Maintenance Tech — Baylight District — [colour]" | seam 1 |
| Roster workers at the seed's own business (3 at BIZ-00100) | a | seed `Businesses` carries "BIZ-00100"; roster 3 rows | seedRecord.js:80-95 |
| Put roster workers ahead of seed citizens | c | pipeline.118 header: seed citizens first (builder 11-27); who the seed lists = ENGINE phase07 | Mike's call |
| Colour glued to the employment sentence | b | seedRecord.js:60-66 | seam 2 |
| "down" means growth rate | b | buildEconomySlice.js:84-88 counts `dg<0`; 272 down/6 up on rate, headcount fell 6, rose 0 | one-desk |
| Fact line omits pay | a | :92-103 prints emp/revenue/growth; row `Avg_Salary:"70000"` | seam 3 |
| Shift schedule | c | no column | — |
| Bet printed with POP id | e | fixed 12-02 f6d8e114c; rebuild: "Marisol Ibarra won a bet on David Okonkwo to win UNDOCKED's night"; C118 json ran 11-30 | — |
| Marisol's 2nd wager "voided that cycle" | e | Casino_Ledger 45346d66cb8ec61d `CyclePlaced:"115" CycleSettled:"116" Status:"void-gate"` | — |
| Jemeal "has no pay" / Ron's packet has no pay | e | snapshot `Income:"52600"`, Ron `"140024"`; in wake record. Employer avg is a different number (66,868) | — |
Verified true: 94->90, roster names 3 (Mims "Organized Crime", Rodriguez, Owens), Ron/Pooja not casino staff, Marisol bet 282/776. Leavers unnamed and blank revenue = design.

## Food
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Print pay; blank owner stays blank | a | buildFoodSlice.js:59-63; `Avg_Salary:"39000"`; Key_Personnel blank 94/99 | seam 3 |
| Read the place tag | a | LifeHistory_Log `PlaceId` read by no slice (grep 0); C118 490 lines, 223 on the 99 houses; Clara Dubois "sat with a book at Ivy Hill Cafe" PlaceId BIZ-00151 | seam 6 |
| 211 of 223 place lines are 5 shared sentences | b | counted | share-count helper (none exists) |
| Spot-card template sentences stay field sentences | b | generateCitizensEvents.js:298-314; EventTag has `spot:quiet` | slice label |
| Store the week's cause / the spot card | c | applyBusinessDynamics.js:416-524, :758 (log gated ≥ `bizSettleMinStaff`), :837-844; ENGINE. Precedent: Transit_Metrics.Factors | builder |
| Spot lines name no place id | c | C118 `source:nbhdState|spot:quiet` rows: PlaceId "" ; ENGINE writer | builder |
| Kitchen seed routes on "market" | a | seedRecord.js:30; d3f37ee4 = Lake Merritt First Friday Art Market | seam 2 |
| Keep the name when stated count falls | c | roster has no row for BIZ-00151/154; no name stored | design |
| Service record (covers, line) | c | no column | builder |
| Casino rows ride the food slice | a | `FOOD_SECTOR` matches "nightlife" (:36); intended per business desk note | none |
| Omar/Samuel "known facts" | e | not shown to citizen (:359) | — |
| "Do not ask the interview for flat-top, tickets, block"; "interview speaks from the house card" | d | verdict, way 6 | none |
Verified true: 99 houses; 2 stated-zero; 43 roster rows/23 houses; 97 differ; -$410 = rate/52 (:520); Yuki Ji PlaceId BIZ-00036, Thi Tadesse same sentence none.

## Health
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Intake kind not printed | a | `censusTrail` keeps `IntakeType==='all'` (beatSliceKit.js:526); all 34 are `illness`, other types 0 C110-118 | seam 4 |
| Clinic staff not on slice (POP-00792, POP-00238 at BIZ-00097) | a | roster rows; buildHealthSlice.js:30 tabs lack Employment_Roster/Business_Ledger | seam 3 |
| Interviewee employer (Bryce BIZ-00129, Devon BIZ-00051) | a | `EmployerBizId` | seam 1 |
| Colour-line glue | b | seedRecord.js:60-66 | seam 2 |
| Finer cause than illness | c | Hospital_Ledger `IntakeType:""` | builder |
| Station/census numbers on the worker | e | bypassed; pipeline.111 cut | — |
| "Do not ask a line cook to be the patient"; interview not asked to supply one | d | verdict | none |
Verified true: 1,702/44,626 = 3.8% vs 3.9% of 410,451 (design: table scope); Chinatown 130, Laurel 102; `spikeHood:null`; Laurel 2/4 every cycle C110-118 while city 38->34 (Narang's "unchanged since C110" is Laurel only); spike wording ENGINE (generateCrisisSpikes.js:45-49, :370-372); discharged stays off beat by design (:105-108, engine.364); dental closures unnamed = design.

## Transit
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Put station Notes on the slice | a | `causeOf = r.Factors || r.Notes` (buildTransitSlice.js:52); all 8 rows have Factors; `grep -c "service delays" transit_slice_c118.json` = 0 | one-desk |
| Employer headcount/pay for the four | a | roster people built with `K.person` (:168-169), no Business_Ledger row (BIZ-00014 `"900"`/`"86086"`) | seam 3 |
| Worker's own week | a | reporter side: roster people carry only "works at …"; LifeHistory_Log is in tabs (:24); economy (:150) and food (:98-101) attach own lines | seam 5 |
| Lead seeds: 3 of 5 are false "traffic" hits | a | 633fd806 "traffic +0.02" (edition lift), 71ad314b/223b0847 "foot traffic down" | seam 2 |
| Station table in the worker's packet | e | not shown (:359); pipeline.111 | Mike's call to reopen |
| Citizen's own week "not in the packet" | e | wake carries it; pipeline.124 | — |
| Questions ask dwell/doors/headway | d | reporter's own questions; no such column | none |
| Named incident / dwell / platform crowd | c | not stored | builder |
Verified true: 8 stations, 71,090->89,584, on-time deltas; "service delays" = on-time <0.75 (updateTransitMetrics.js:1251-1252); 0.30 city number on every station (:809-812); transit already parses the chaos table (:108-123).

## Public safety
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Prior clearance/response/violent not printed | a | `prevBy` keeps incidents+response (buildSafetySlice.js:38); `fmt` :43-47 prints delta only | one-desk |
| Pressure prints only inside hotspot fact | a | read :33, printed :55; 0 hotspots, pressure on all 22 | one-desk |
| Custody line drops opening and hood exit | a | `read()` skips `OpeningOccupancy` (beatSliceKit.js:528-538); exits city-only (:571-573); Fruitvale open 3/exit 1 | seam 4 |
| "7 charges" is the incident count | b | `TRAIL_WORDS.judicial.demand:'charges'` (:551); Judicial_Ledger 0 rows | seam 4 |
| Chaos table unread | a | world_summary_c118.md:399-409 table; safety reads `^- ` only (:95-100) | seam 5 |
| Dept rows (OPD 701/78,682/10.14%) | a | Business_Ledger in tabs (:22) used for sector match only | seam 3 |
| Own week of leads | a | roster leads "works at …" (:64-68) | seam 5 |
| "ticket" false match | a | SAFETY_LINE (:102) hits "framed an old ticket stub" x8 incl. ME, PD | one-desk |
| Lived-safety = 3 field sentences | b | 60 of 77 C118 matches (OARI waves 26, de-escalate 23, van 11) | share-count helper |
| Carried rate has no numerator | c | updateCrimeMetrics.js:667-695, :66; reportedIncidents computed not stored; ENGINE | builder |
| Seed = coverage rating + colour | b | seedRecord.js:23, :60-66 | seam 2 |
| "Do not ask for a numerator/detective/case"; review not held | d | verdict | none |
| Officers' packet lacks crime row | e | not shown (:359) | — |
Verified true: Fruitvale 7/10.5/0.18/39/29/1.02/steady/blank hotspot; prev 0.19/8/10/32/falling; 0.26 high; East Oakland 33, Glenview 32, Brooklyn 30; Ochoa/Mendoza are Lake Merritt, OARI van is Fruitvale; leaders Briggs, Viteri, Reinholt, OARI leads are on the slice (the reporter's pick).

## Cross-desk seams
1. Employer on every person: a post-pass in `wire().build` (beatSliceKit.js:316-322, after `leadWithSeeds`) reaches seed-led people (`personFromProfile`, seedRecord.js:90), roster people built by `K.person` (transit :169, safety :68) and health at once; `personFromProfile` (:179) alone cannot (it sees only `profiles`; transit/safety bypass it). Resolve `EmployerBizId` against Business_Ledger (local output/), write name + headcount + employer-average pay into `profile`; label pay as employer average (Ron Income 140,024 vs 66,868). Slice citizens with a resolving BIZ employer but no `business` field (missing/with-employer): business 25/25, health 9/9, transit 14/29, safety 9/25, food 5/45. Roster is derived from the same snapshot (`dumpBeatTabs.js:246`, `lib/employmentRoster.js`), so its 633 = 655 minus 22 Retired (A's alumni); agreement is not independent. Post-pass needs a slice VERSION bump (`wire().load` serves cached copies of the same version). Desks: all five. `rowFromPerson` (livedExperiencePacket.js:64-73) drops `business`, so bake into `profile`. Citizen-side employer = `identityLine` (wakePerception.js:304), shared with the daily wake: heavier.
2. `seedRecord.js`, all 14 routed seats: `seedText` glue :60-66 (b); ROUTES keyword false hits `traffic` :24, `market` :30 (a); roster join on seed `Businesses` ids :80-95 (a).
3. `rosterAtSectors` (beatSliceKit.js:110-120) keeps the business row only for its name. Return the row: transit, safety, (health with tabs). Economy :92-103, Food :55-76 and Economic `businessFactLine` :362 each hand-roll a business line; none prints `Avg_Salary`.
4. `censusTrail`/`trailLine`/`TRAIL_WORDS` (beatSliceKit.js:525-563): intake kind, opening, hood exits, "charges". Health + safety.
5. Own-week lines for roster people: one kit helper (economy :150 and food :98-101 are the pattern), transit/safety/health. Risk: grok's own business-desk complaint (a week is not the shed) — label, do not glue.
6. LifeHistory_Log `PlaceId`/`WithPopId` (800 C118 lines): food, business retail; health 2 lines.
7. Chaos-table parser: inline in buildTransitSlice.js:108-123; safety, health read bullets only. C118 table: OARI van Fruitvale, two citizen tickets, two fire engines, inspector BIZ-00166, cargo ship Growth -7. Safety, business, health.

## Broken claims (e)
- Bet subject as POP id: stale — `casinoBetWords_` now returns "David Okonkwo to have a mishap on UNDOCKED" (f6d8e114c).
- Marisol's second wager "that cycle": `CycleSettled:"116"`.
- "No pay": `Income:"52600"` (Jemeal), `"140024"` (Ron), in wake.
- "Packet is what the citizen knows": `citizenVoice.js:359`.
- Own-week missing: stale since 1650b3fac; C118 runs ran earlier.
- buildEconomicSlice.js:267 "colour, not fact" is a source comment, not printed text.
- Prior-cycle clearance high was shared 0.26 (West Oakland, Grand Lake, San Antonio), not West Oakland alone.
