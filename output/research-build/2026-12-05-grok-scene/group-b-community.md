# Group B (community): faith, education, liaison, lives, opinion
Read-only check of grok's notes against code and C118 data. Buckets: a script drops stored data; b shared sentence needs label/share count; c new engine data or numbers; d constrains citizen speech; e grok wrong/stale. Slices read output/ only. Engine substrate (phase*/, utilities/, lib/ engine side) is marked, not designed.

## Mechanism (changes where fixes go)
All landed C118 quotes on these desks are `claims.basis: own-wake` (five *_packet.json). In own-wake the citizen's user message is the wake question only (`user = woke.user`, citizenVoice.js:359-373; the PACKET_JSON ask is not sent). The system prompt is built by wakeForInterview (citizenVoice.js:246-286): the whole week (wakePerception.js:150-163, cap 30), bonds, family, card, and the home record with rent and income (`renderOwnRecord` called at citizenWakePrompt.js:89, filled at wakePerception.js:772). It reads no employer (EmployerBizId used only for next-chapter, :729/:761) and no PlaceId. So the interview packet `known` is audit; slice `facts` and person `profile` feed the W1 planner and W3 writer. Fixes to slices/packet builders improve planner and writer. Workplace in the citizen's own wake is lib/ engine-side: marked.
Clip limits: W1 candidate profile 300 chars, W3 approvedSubjects profile 300 (livedExperiencePacket.js:518 region, livedExperiencePacketV2.js approvedSubjects), W2 fact 500. Current profiles are 97-192 chars; adding employer, home, week, place overflows 300. So new person data belongs in slice fact lines, not `profile`.

## FAITH (buildFaithSlice.js)
| claim/proposal | bucket | evidence | seam |
|---|---|---|---|
| Slice counts members, never names them (POP-00327, POP-00463) | a | :102; MembersList in Faith_Organizations (tabs :42) | faith org loop :101-109 |
| Open business row BIZ-00082 (staff 22, pay 56,000, rev 1,914,276; 0 roster rows) | a | Business_Ledger not in tabs :42. Join church by Organization = Business_Ledger.Name or PlaceId; Jaston's EmployerBizId is BIZ-00028 (Community Center) | faith-only; `K.bizCard` shared |
| Place id dropped from faith line `why` | a | :125; all 5 faith rows carry PlaceId BIZ-00082/00093 | life-line helper (Cross 2) |
| Name Community_Programs (PRG-024 lunch, Foothill PRG-022/023/030) | a (per code comment :14, :85-87 "sheet tool", 2026-11-23, not checked against Mike; his to reopen) | tabs :42 omit | faith-only |
| Pantry sentence at New Covenant is pool: label it | b | 29/25/3 shared sentences verified; Faith_Ledger rows have no program id; pool engine ensureFaithLedger.js:227-272 | slice label: match Organization+keyword to PRG or "no program" |
| Share count on shared sentences (hymn 14 people) | b | verified | share-count helper |
| Put leader's own week on leader | a | :115-122 `why` is the church's event only; Jaston's C118 rows (transit, OARI, gym bag) in LifeHistory_Log unread | week helper |
| Say when a house had no event | a | :48-68: 35 in window, 15 dropped (11 program, 2 regular, 2 outreach); Foothill, gurdwara 0 events; Interfaith Council 2 events, 0 org rows | faith-only |
| Leader title on card (rabbi/imam/bhai read "Senior Pastor / Faith Leader") | a | RoleType is that string for 15 of 16 leaders; title in Faith_Organizations.Leader; :119 passes ledger role | faith-only |
| Show city flag with the week | a | `K.calendarContext` beatSliceKit.js:711-717 cuts "First Friday: true" (world_summary line 6) | calendarContext |
| Show the month (April) | c | month on no output file (summary says Spring); derived advanceSimulationCalendar.js:64-88 (April = cycles 14-17, confirmed) | engine data |
Bucket d: "do not ask the interview for a regular, a wife, a count of faces."

## EDUCATION (buildSchoolsSlice.js)
| claim/proposal | bucket | evidence | seam |
|---|---|---|---|
| Print grad/college/teacher moves with "was" | a | :71 `prevBy` keeps only sqi+students; :85-90. Verified vs C117: students 17 hoods, index 21, grad 20, college 22, teacher 22, funding 0 | schools + `K.prevTabRows` (beatSliceKit.js:96) delta helper |
| Header :6-10 "quality table static" is stale | a (comment edit) | drift exists, updateNeighborhoodDemographics.js:706-757 (engine, untouched) | comment |
| District card omits pay 74,000 | a | :107-108 | schools-only |
| Pipeline as the tracker holds it (stalled, $12.5M unspent, next 119) | a | Initiative_Tracker not in tabs :32; INIT-007 row confirmed | reuse `initiativeRecordFacts` buildCivicDomainSlice.js:328 (exported :1165) |
| Each person's whole week, not first line | a | :149 `life.find` takes first row; Rick Walker 3 C118 rows, Lo Thoop 5 (job line last) | week helper |
| Hood's enrollment/index on the person's card | a | hood rows built :64-70; person.neighborhood present | schools `add` :121-130 |
| `schoolHooks` has no caller | a | :45-57; :170 `hooks: []` | wire or delete |
| Superintendent's tool shows no prior index | a (worker kit, not slice) | workerWake.js:292-295 reads current rows; prior on disk output/beats/prev | workerWake |
| Shared lines: stayed-after 80 rows/78 people, assembly 18, pipeline flyer 40+40 | b | verified | share-count helper |
Bucket d: "do not ask the interview to supply a child, a placement, a headcount."

## LIAISON (buildNeighborhoodSlice.js)
| claim/proposal | bucket | evidence | seam |
|---|---|---|---|
| Name the ten planning-to-leave | a | snapshot has `MigrationIntent`; observed match: 10 Fruitvale "planning-to-leave" rows in output/simulation_ledger_snapshot.jsonl (4 are status Retired; snapshot cycle not checked). Marisol, Miguel, Rafael, Lillian are "considering" | `seedRecord.leadWithSeeds` :68 or neighborhood-only |
| Carry the ids on the engine hook | c (engine substrate) | migrationTrackingEngine.js:1043-1080 stores count+hood; marked only | none |
| Print Neighborhood_Map (pressure, momentum, migration, marker, rent, income, share) | a | tabs :25 omit; Fruitvale C118 rent 2509, income 100,378, share 0.3, migration +2. Only C117 prior on disk, so a streak is not computable (both read pressure 10) | `populationLine` :48-60 + `K.prevTabRows` |
| Print sick/unemployed; stop skipping Rockridge | a | :79-82; Rockridge unemployed 46→45, sick 96→97 | same |
| Open program rows (name, founder, founded) | a (per comment :31, :67 "programs leave the morning", 2026-11-23, unchecked; Mike's to reopen) | Fruitvale PRG-010/004/034 verified | neighborhood-only |
| Stop texture reader at next heading | a | :35-46 files `---` and generator credit under East Oakland (md lines 43-44); copy at buildEnvironmentSlice.js:76-84 | shared `K` texture helper |
| Only Marisol's week is the table | a | PlaceId on 490 of 3,490 C118 rows; Miguel 16 rows, Rafael 10, Lillian 14, all place-blank | Cross 2 incl. seeds |
| Share counts 16/10/14 | b | verified | share-count helper |
| Header :8-11 stale ("two residents a hood") | a (comment edit) | PER_HOOD=1 :31 | comment |
Bucket d: "do not ask the aid table, cafe or livestream whether that person is one of the ten."

## LIVES (buildLivesSlice.js)
| claim/proposal | bucket | evidence | seam |
|---|---|---|---|
| Household rent/income/solo unread | a | :300-313, :440-445; HH-0118-F007 MonthlyRent 2504, HouseholdIncome 93600, solo. Wake already hands rent+income | lives household passage |
| Workplace row unread (An Lopez, BIZ-00034 Housing Authority) | a | tabs :38 lack roster/Business_Ledger; EmployerBizId on 926 of 1,049 active snapshot rows | Cross 1 |
| PlaceId, WithPopId, part of day dropped from thread | a | `threadFor` :259 pushes text only; row has PRG-004, POP-00598, `when:afternoon`; consumer worldViewCheck.js:555-562 | `threadFor` + Cross 2 |
| Name PRG-004 (field, founded 101) | a | Community_Programs not in tabs :38 | helper |
| Drill sentence shared (12 people; PRG-004 30 rows, 5 shapes 14/12/2/1/1) | b | verified | share-count helper |
Bucket d: none proposed ("do not write life prose" is a hazard). Irene Fay (2 facts) verified; her EmployerBizId is BIZ-00130 Sunrise Cafe, named by neither packet nor wake.

## OPINION (buildOpinionSlice.js)
| claim/proposal | bucket | evidence | seam |
|---|---|---|---|
| Print vote cells (Outcome, VoteCycle, MayoralAction, Notes roll, Proposer) | a | :68-73 omit; INIT-009 holds all (5-4, Crane/Ashford/Chen no) | `initiativeRecordFacts` buildCivicDomainSlice.js:328-348 |
| Open office statement past 200-char cut | a | :81; 27 of 80 longer; Janae pipeline 281 loses "no publishing office" clause; quote, fullStatement, actionAsked, file-level cascadeSummary unread | opinion-only; `cycleStatements` buildCivicSlice.js:30 |
| Mark mayor's two passes (16 gavel, 16 open) | a | file kept in tuple :78, used only for src | opinion-only |
| Official's week = their decision, not pool line | a | people loop :88-96 uses Civic life line | opinion people loop |
| Civic resident lines: 319 rows, 277 people, 49 wordings, 0 place ids; felt-heard 23, delay flyer 17, pipeline flyer 40 | b | verified; empty place is engine design | share-count helper |
Bucket d: "do not ask for sticky notes, flyer text, or a filer." Verified, no fix: 6 of 14 last-work seats blank (slugs when filled), no seed route (seedRecord.js:19-34), "hold" in 27 of 80, Whitfield/Osei absent (:76-82).

## Cross-desk seams
1. `K.personFromProfile`/`K.person` (beatSliceKit.js:172-184): person card = name, role, hood plus caller `why`; never EmployerBizId, HouseholdId, Income, all on the snapshot row it already loads. Used by all five desks (faith :119,:126; schools :124; lives :419; opinion :94; neighborhood :100; seedRecord :90) and ~15 other builders. Employer prints as stored: Sammie Soft, Robert Jaston, Marisol Achebe are all BIZ-00028; faith leaders need the church join. Output goes in fact lines (clip above).
2. One life-line helper. Every builder rebuilds `'C'+cycle+': '+EventText` from the first matching LifeHistory row (faith :125, neighborhood :99, opinion :94, schools :149-162, lives :259). It could carry all of a person's week, resolve PlaceId to program/business and Place_Kind, and add a cycle share count. Second entry point: Maria's glued weeks come from Story_Seed_Deck.CitizenEvents at seedRecord.js:84-92 (`why = evs[i]`) and never touch LifeHistory_Log, so `leadWithSeeds` must join back by popid+text.
3. `K.calendarContext` (beatSliceKit.js:711-717, used via livedExperiencePacket.js:908): First Friday dropped. Faith, liaison.
4. `K.prevTabRows` (:96) plus hand-rolled deltas: schools :71/:85-90, neighborhood :48-60.
5. `initiativeRecordFacts`: reuse for opinion and schools.
6. Texture reader copy (neighborhood, environment).
7. Program names out by 2026-11-23 comments: faith, liaison, lives PRG-004 all wait on Mike or a lookup-only helper.

## Broken claims (e)
- Rick Walker flyer. Grok's literal statement (no flyer row in the C117-118 log) is true. "Do not assign the flyer to Rick Walker" is contradicted: his ledger LifeHistory cell holds "Y3C11 — read the flyer for the Oakland Youth Apprenticeship Pipeline and wondered who was actually going to get those spots". Y3C14 = C118, so Y3C11 = C115. The article's "C111" is a misread of Y3C11; the entry is real.
- "The packet is what the citizen knows": wrong for own-wake quotes. Rick's quiet pride/catch, Marcus's skipped market, Lo's morning-meeting line are in the wake's week and the home rent/income too; only planner/writer lacked them.
- Lives note's An Lopez packet (AW641, HH-0118-F007) is a superseded run: current tamsin packet is Sabah Cruz POP-00870 (AW699, 7 facts, rebuilt 12-04 18:19).
- Line cites opened and confirmed: fanout :53-54, bondEngine :1131, generateCitizensEvents :1302/:2373, generateCivicModeEvents :127, migration :60-67, publicEducationFact :711, cron-desk-run :64/:927-929, wake-packages :586/:1573. Texture header says "wake-input-only, never published" (line 32; grok paraphrased).
- Not re-verified: Achterberg's reply text, "mayor none match", 27/12/5 seed counts, sports-note lengths, Okoro's older seeds (C115 ea8cdcda, C117 47be4cbc), article attributions beyond those quoted.
