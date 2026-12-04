---
title: Health desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, health, active]
sources:
  - builder 2026-12-04 — do health next
  - output/cron-compare/health_slice_c118.json
  - output/cron-compare/civic_c118_lila-mezran_packet-v2_packet.json
  - output/cron-compare/civic_c118_lila-mezran_packet-v2_angle.json
  - output/cron-compare/civic_c118_lila-mezran_packet-v2_anthropic-claude-sonnet-5-5.md
  - output/beats/Care_Justice_Census.jsonl — hospital, C110–C118
  - output/beats/Hospital_Ledger.jsonl
  - output/beats/Health_Cause_Queue.jsonl
  - output/beats/Neighborhood_Demographics via the C118 health slice
  - output/beats/Employment_Roster.jsonl — POP-00141, POP-00640, POP-00782, POP-00238, POP-00792
  - output/beats/Business_Ledger.jsonl — BIZ-00023, BIZ-00097, BIZ-00051, BIZ-00129
  - output/beats/Business_Archive.jsonl — BIZ-00110, BIZ-00141
  - output/beats/WorldEvents_V3_Ledger.jsonl — C118 Laurel health event, the two dental closures
  - output/beats/Story_Seed_Deck.jsonl — 49d7a071, b814bd1c, 5f9ce4e1, 5211801d
  - output/beats/LifeHistory_Log.jsonl — the four asked, C118
  - output/world_summary_c118.md
  - scripts/buildHealthSlice.js
  - scripts/seedRecord.js
  - scripts/beatSliceKit.js — censusTrail
  - phase03-population/generateCrisisSpikes.js
  - phase03-population/updateNeighborhoodDemographics.js
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — the row holds the scene and the packet keeps a sentence"
  - "[[2026-12-04-grok-weather-desk-climate]] — a number computed and not kept as a place"
  - "[[2026-12-04-grok-business-desk-scene]] — colour glued onto the fact, and the wrong person asked"
  - "[[2026-12-04-grok-transit-desk-scene]] — the table is a real week and the worker was handed a title"
---

# Health desk scene — research

**What this addresses:** Dr. Lila Mezran's health desk, read the same way. C118's piece was Laurel's sick count and a medium health spike, set against a hospital line that names nobody.

**Builder's words (2026-12-04):** "do health next."

## Extraction

**The sick count and the hospital count are a real week. They are not a patient.** The neighborhood table has 1,702 sick across 22 neighborhoods, out of 44,626 residents on that table, 3.8%. The city line prints illness at 3.9% beside a population of 410,451 (`output/world_summary_c118.md`). The hood counts are that city rate spread across the table (`phase03-population/updateNeighborhoodDemographics.js:227–245`), and this cycle the table sits a little under the printed rate. 1,702 is not 3.9% of 410,451. Chinatown is the high count, 130, down 3. Then East Oakland 112, Ivy Hill 109, Fruitvale 106, San Antonio 103, Laurel 102 (up 1), Grand Lake 97, Rockridge 97. Laurel's share is 4.6%. Chinatown's is 5.8%. The slice's own watch is 6% of a hood, or up a quarter on the prior cycle. Nothing cleared it (`health_slice_c118.json` `spikeHood: null`).

The hospital census is separate, and it does have a kind. Citywide C118: 34 admissions, 0 tracked, 34 other residents, 68 in care, 68 beds, 34 left. Every one of the 34 is IntakeType illness. Injury, heat, mental-health-crisis, substance-treatment, and unclassified are 0. That is true of the city row in every cycle this dump holds, C110 through C118. The hood sentence the desk prints does not say "illness." It is read off the IntakeType `all` rows only (`scripts/beatSliceKit.js:516–526`), so Laurel's printed line is "102 sick residents → 2 admissions → 4 in care → 4 beds; tracked: none tracked." Fourteen hoods sit on that 2-and-4 line this cycle. Chinatown is 3 and 6. Downtown, Jack London, and Brooklyn are 1 and 2. Baylight District, KONO, Lake Merritt, and Uptown are 0. "None tracked" here means the tracked occupancy is 0 (`:562`). It is not a name the beat lost.

Laurel's own hospital line is 2 admissions and 4 in care in every cycle from C110 through C118. The city total is not flat: 38 admissions and 77 in care at C110, then 37, 36, 35, 35, and 34, holding at 34 and 68 from C116 through C118. East Oakland, Downtown, Jack London, and Brooklyn moved inside the same dump. "Unchanged since C110" is Laurel's line.

**The spike sentence is not that count.** The event row is "Medium-severity health spike in Laurel," severity medium (`output/beats/WorldEvents_V3_Ledger.jsonl`, C118). The summary prints impact 27 on it. That sentence is the spike generator's own wording: severity, the word "health," and a picked neighborhood (`phase03-population/generateCrisisSpikes.js:45–49`). A medium score there is 30, swung by up to 10 (`:370–372`). The generator does not read the hood's sick count. Laurel was picked, and Laurel's sick count did not cross the watch.

**Nobody in a bed is named.** Hospital_Ledger has three rows, all discharged before C118: Yu Zen (Rockridge, workplace accident, admitted 105, discharged 109, recovered), Deacon Seymour (Lake Merritt, workplace accident, admitted 105, discharged 107, recovered), Maurice Franklin (Rockridge, severe seasonal flu, admitted 106, discharged 111, recovered). Each row still says StatusNow active. The slice uses the discharge cycle, so they are off the beat (`scripts/buildHealthSlice.js:102–108`). Health_Cause_Queue has three rows and the slice skips all three: StatusStartCycle is 0 and the counters are zero, which the code calls fossils of a retired export (`:120–123`). Those rows name Marcus Osei (car accident), Elliott Crane (broken leg), and Ariana Lee (Cancer). They are not this cycle's patients, and the desk is not failing by leaving them off. The one named sick week on the slice is Xavier Ramington, an herbalist in West Oakland, who skipped plans to rest off a stubborn bug. He was not asked.

**The people asked do not work the clinics, and the colour line is the packet.** Same glue as the business desk (`scripts/seedRecord.js:60–66`, `:81–95`). The health route keeps any seed whose reason matches a health word (`:25`), puts those colour lines in the lead fact, and puts those citizens first. Four calls, two landed. Bryce Lee and Valentina Xu died on the page write (`Simulation_Ledger!AW477`, `AW1057`). That failure is separate from the thin packet.

Kevin Nelson (POP-00269) is a line cook in Temescal. He is not on the employment roster. His week is the Oakland Alternative Response Initiative line, turning down a ride because of laundry, and an old photograph. His three facts are the health-center seed (with those colour lines, plus Priya Marchetti's plants, Rigo Ryno's cockpit argument, and Bryce's accounts), his profile, and the calendar. The question asks whether neighbors and co-workers are sick and whether people use the center. The quote that landed names line cooks calling in, a sinus thing, a stomach bug, flyers, a grown daughter, and pharmacy bags. None of that is in the three facts. The seed also names Da Dough beside the center. Kevin is not on Da Dough's roster.

Bryce Lee (POP-00640) is a retail worker at Eastside Family Market (East Oakland, 13 employees, average pay 40,000). He lives in Temescal. His week is moving money between accounts and leaving a cousin's birthday card unsigned. The question asks whether the cost of care changed how people handle being sick. He was not reached.

Valentina Xu (POP-01231) is a warehouse worker in Glenview. She is not on the roster. Her week is a small promise and noticing neighbors more watchful. The question asks where she and her neighbors get dental care now that Hillside Family Dental closed. She was not reached.

Devon Willis (POP-00782) is a server at SpeedyBurger (Downtown, 31 employees, average pay 58,000). He lives in Adams Point. His week is pile drivers, a new plant, three boxes off a pantry truck, and the smell of rain. The question asks who the Northshore Dental closure hit, and whether people around him are sick. The quote that landed names a Tuesday burger regular, insurance, and flu seasons a few years back.

The closures are real. Northshore Dental (Adams Point) closed this cycle; the event says one job goes with it. The prior business row had one employee and average pay 90,000. The archive row at close has zero. That person is not named. Hillside Family Dental (Glenview) closed with zero jobs; the prior row already had zero employees and average pay 78,000. Temescal Community Health Center is open: 14 employees, average pay 88,000. The roster names Bobby Chen-Ramirez, the project director, and Clearence Leighton, a physical therapist. Neither was asked.

A fourth seed, a sighting of Vladimir Gonzalez at Dillon Clinic (Rockridge, 38 employees), is on the slice. Its citizens are other people's unrelated weeks, including Maurice Franklin checking whether grass had been laid. He is the closed flu stay, not a patient this cycle. Nobody from that seed was asked.

The piece quotes Priya Narang, EMS director (POP-00141, Oakland Fire Department, city-wide, 452 employees, average pay 79,948). She was reached by an office ask inside the angle wake (`ask_worker`, office EMS-DIR). She is not one of the four interview calls. The article writes that reply as her interview ("I asked Narang why"). The illness split and Laurel's flat 2-and-4 are on the census, and they do not need her reply to be true. Her reply also says the city hospital count is unchanged since C110, and it gives an event-tracker comparison (15 events against 8 or 9 around C85–C101). The city count moved, as above. This note does not use the tracker count.

The neighbour-to-quote path is an empty list on purpose (`scripts/buildHealthSlice.js:172–173`). This cycle it had nothing to pick anyway.

## Not applicable / hazard

- Do not read the 34 as named patients the beat dropped. Tracked is 0. The phrase is "other residents." Inventing a name for one of them is the weather mistake: the column was never a person.
- Do not put Yu Zen, Deacon Seymour, or Maurice Franklin back in a bed. StatusNow says active. The discharge cycle says they left, recovered, before C118. A cause on a closed stay is not this week's intake.
- Do not quote the cause-queue rows as this week's patients. Start cycle 0 is why the slice skips them. Cancer, a broken leg, and a car accident are on those three rows, and they are not a live chart the desk failed to open.
- Do not read "Medium-severity health spike in Laurel" as the sick count crossing a bar. No hood crossed the 6% watch. The sentence is a generated event. Impact 27 is the summary's figure on that event.
- Do not glue a colour line into the clinic sentence, and do not ask a line cook, a retail worker, a warehouse worker, or a burger server to be the patient or the dentist. The center's named staff, and the one unnamed dental job, are the people the closure and the center actually touch. Xavier's bug is the named sick week, and he was not the call.
- A cause finer than illness (flu against food poisoning) is not an IntakeType. The census kind stops at illness, injury, heat, mental-health crisis, substance treatment, and unclassified. Naming the 34, or splitting illness further, would be new data. This note does not invent it.
- The two empty interviews are the page-write failure. Separate from the thin packet.
- Priya's angle-wake reply is not an interview record. Use the census for the kind of intake. Do not carry her event-tracker count or her "city unchanged since C110."
- `buildHealthSlice.js`, `seedRecord.js`, and `beatSliceKit.js` are scripts. `generateCrisisSpikes.js` and the census writer are engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the hood's sick count, the hospital line, and the intake kind on the person whose job is that clinic, and put that person's own week on them too. Keep a neighbour's week as their week. The 34 admissions are other residents, and the record does not name them. Keep the Laurel spike as the generated event it is. A cause finer than illness is not on the row, and the interview should not be asked to supply a patient.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 sick counts and the all-illness census against four colour-line packets and an unnamed hospital count.
