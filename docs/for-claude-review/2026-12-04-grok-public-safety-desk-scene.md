---
title: Public safety desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, safety, active]
sources:
  - builder 2026-12-04 — public safety next
  - output/cron-compare/safety_slice_c118.json
  - output/cron-compare/civic_c118_rachel-torres_packet-v2_packet.json
  - output/cron-compare/civic_c118_rachel-torres_packet-v2_angle.json
  - output/cron-compare/civic_c118_rachel-torres_packet-v2_story.md
  - output/cron-compare/civic_c118_rachel-torres_packet-v2_anthropic-claude-sonnet-5-5.md
  - output/beats/Crime_Metrics.jsonl
  - output/beats/prev/Crime_Metrics.jsonl
  - output/beats/Care_Justice_Census.jsonl — judicial, C118
  - output/beats/Judicial_Ledger.jsonl
  - output/beats/Business_Ledger.jsonl — BIZ-00024, BIZ-00095, BIZ-00023
  - output/beats/Employment_Roster.jsonl — POP-00481, POP-00811
  - output/beats/LifeHistory_Log.jsonl — the four asked, POP-00021, C118
  - output/world_summary_c118.md — Chaos Events
  - output/simulation_ledger_snapshot.jsonl — POP-00481, POP-00811
  - scripts/buildSafetySlice.js
  - scripts/beatSliceKit.js — censusTrail, courtCases
  - scripts/seedRecord.js
  - scripts/cron-desk-run.js
  - phase03-population/updateCrimeMetrics.js
  - utilities/ensureCrimeMetrics.js — crimeMetricsRowData_
pointers:
  - "[[2026-12-04-grok-health-desk-scene]] — a census count of other residents, and an office answer treated as an interview"
  - "[[2026-12-04-grok-transit-desk-scene]] — a threshold sentence asked to become an incident"
  - "[[2026-12-04-grok-education-desk-scene]] — staff handed a title and one week line"
  - "[[2026-12-04-grok-business-desk-scene]] — colour glued onto the fact, and the wrong person asked"
---

# Public safety desk scene — research

**What this addresses:** Sgt. Rachel Torres's public-safety desk, read the same way. C118's piece was Fruitvale's 18% clearance, set against a rate that is not a count of cases and a week of calls the slice never printed.

**Builder's words (2026-12-04):** "public safety next."

## Extraction

**Fruitvale is the low clearance, and the rate is not a count of the seven.** The sheet has 136 incidents across 22 neighborhoods. Fruitvale is 7, down 1 from 8, response 10.5 minutes, clearance 0.18, property index 39, violent index 29, pressure ratio 1.02, trend steady, hotspot blank (`output/beats/Crime_Metrics.jsonl`). Last cycle's row is clearance 0.19, 8 incidents, response 10, violent index 32, trend falling. Fruitvale is the low clearance in both dumps. This cycle the high is 0.26, shared by several hoods. Last cycle the low was also Fruitvale at 0.19 and the high was West Oakland at 0.26. The printed fact shows the incident delta only (`scripts/buildSafetySlice.js:43–47`). It does not say the clearance was 19%, the response was 10, or the violent index was 32.

The rate is a carried number. `updateCrimeMetrics.js` builds a same-cycle reading from load and enforcement, moves last cycle's rate halfway toward that reading, adds a small random step, and clamps the result between 0.15 and 0.70 (`:667–695`, `CLEARANCE_ADJUST` 0.5 at `:66`). The comment's "same-cycle" is that reading. It is not a rule that counts incidents cleared this cycle against incidents reported this cycle. `IncidentCount` on the sheet is the generated true count (`:696`, written by `crimeMetricsRowData_` at `utilities/ensureCrimeMetrics.js:220–236`). The reported count is computed beside it and is not a column the slice reads. One of seven would be 14%. Two would be 29%. The sheet's 18% is the carried rate. It has no numerator.

Violent index, high to low at the top: East Oakland 33, Glenview 32, Brooklyn 30, Fruitvale 29. Response runs from 9.5 (Downtown and Eastlake) to 11 (Jack London). Every hood's trend is steady. Every hood's hotspot cell is blank, so the slice's hotspot sentence and its rising/easing sentence are both absent. Pressure is on every row. The only sentence that would have printed it sits inside the hotspot fact (`scripts/buildSafetySlice.js:54–57`), so a hood at 1.02 with a blank hotspot never says its pressure.

**Custody is a census of other residents, and the hood line drops the open and the exit.** Citywide judicial census, IntakeType `all`, C118: opening 52, 29 arrests, 24 left, closing 57. Tracked arrests 0, tracked occupancy 0, other residents 29 and 57. The typed city row is `arrest`, 29, tracked 0. The slice prints "29 arrests (0 tracked, 29 other residents); 57 in custody at the close; 24 left" and does not print the opening 52 (`scripts/beatSliceKit.js:554–563` prints demand, intakes, and the close; exits are on the city line only).

Fruitvale's own census row: opening 3, 1 arrest, 1 left, closing 3. Tracked 0. The printed line is "7 charges → 1 arrest → 3 in custody at the close (0 tracked, 3 other residents); tracked: none tracked." The 7 is the incident count, relabeled "charges" (`scripts/beatSliceKit.js:550–551`). It is the same 7 as the crime row. `Judicial_Ledger.jsonl` is empty. The slice's court state is `NO_CASES`. There is no defendant, no fine, and no case file. "None tracked" here means the tracked occupancy is 0. The 29 arrests are other residents, and the record does not name them.

**The week's calls are a table, and the slice looks for a bullet.** `output/world_summary_c118.md` prints seven chaos rows as a table. An OARI van, welfare check, neighborhood Fruitvale. A cop car, ticket, citizen POP-00481. A street sweeper, parking ticket, citizen POP-00811. A fire engine, false alarm, Chinatown. A fire engine, minor fire, Piedmont Ave. A building inspector, passed, BIZ-00166. A cargo ship, the port. `buildSafetySlice.js:94–97` keeps a chaos line only when the line starts with `- ` and matches a safety word. A table row starts with `|`. None of the seven became a fact. The second pass (`:98–100`) wants a bullet of the shape `deescalated |`. The table is not that either.

POP-00481 is Kelvon Ochoa, AI safety researcher, Lake Merritt. POP-00811 is Inez Mendoza, nonprofit executive director, Lake Merritt. Neither target is Fruitvale. The Fruitvale vehicle is the OARI van. Both ticket rows record setback 0. Neither row carries a dollar amount or the words "traffic stop."

**The people asked include the chief, and they were handed a title.** Four calls, three landed. Juan White died on the page write (`Simulation_Ledger!AW476`). That failure is separate from the thin packet. The cron maps Rachel Torres to `buildSafetySlice` (`scripts/cron-desk-run.js:67`). The three who landed are Oakland Police Department leadership. Their known facts are the profile and the calendar (Y3C14, Spring, holiday none). The crime row, the census, the chaos table, and their own weeks were not in the packets.

Rafael Montez (POP-00136), police chief, age 45. His own log has no C118 line. At C117 he is in Piedmont Ave. The C118 line that names him is Darrin Davis (POP-00021), the tag calling Davis a left fielder, stopping by Rafael Montez's place in Piedmont Ave and staying longer than planned (`HH-0084-046`). Davis was not asked. The angle wake had already asked Montez, office-style (`ask_worker`), before the interview. That reply says the 18% is one of the seven incidents, rounded; that two people were already in custody and nobody left; that 29 cleared charges were fined through the courts; that Fruitvale's only event was a patrol-car traffic stop; that a street sweeper's ticket money came off Fruitvale; that the violent index is the highest outside East Oakland; that clearance has sat between 0.18 and 0.26 for nine cycles; that First Friday is live there. The sheet and the census contradict those sentences, as above. Two of them are true and were not what he was handed in the interview: the hotspot cell is blank, and the pressure ratio is 1.02. The reply then promises to take follow-through to a command-staff review. The interview question treats that review as already held ("After the command staff review this week") and asks him what he will tell residents. The quote that landed supplies a named detective and a named supervisor on every open case, a phone call for families, weekly command-staff tracking, a 30-day status update, and a count of tips. None of that is on a row. His fact ids are empty.

Kimberly Cho (POP-00137), deputy chief of operations, age 56. Her C118 week is an old friend on the walk home, coffee from the cart outside the hospital, a quiet minute at Pleasant Valley Menswear, the couch while a street fair started, and crossing the street rather than pass Weston Herrin. None of that was in her packet. The question states that Operations holds the clearance portfolio and asks whether the in-cycle measure hides cases that close a cycle later. The quote says she cannot say who owns Fruitvale follow-up, then supplies the portfolio, cases that close a cycle later, and an offer to pull the list. There is no list. The court ledger is empty.

Dolores Nwachukwu (POP-01141), police captain, age 48. Her C118 line is that she soaked in the community arts scene. The question asks what happens to a case open at the close of a cycle, and whether a single-cycle number rewards quick closes. The quote supplies twenty-two years, detectives passing on an easy arrest, and cases that stay on the books and get reassigned. The age is on the profile. The twenty-two years are not.

Juan White (POP-00639), electrician, Fruitvale. He was not reached. His week on the slice is running the numbers on staying put another year. The same cycle he also weighed a weekend against the water heater, and ran into Bria Ramirez at Mercado Fruitvale. The question asks whether he calls the police when something goes wrong on his block. His known facts are the coverage-rating seed, that profile, and the calendar.

**The seed is a rating, and the colour lines lead.** Same glue (`scripts/seedRecord.js:23`, `:60–66`, `:81–95`). The safety route keeps a SAFETY-domain seed. The lead fact is last week's Tribune safety coverage rated −5, one article, Sgt. Rachel Torres, then the citizens. Elijah Nguyen, taxi driver, felt heard at a Fruitvale Transit Hub session. Blaire Jackson, midwife, took Ariana Lee to the game and explained the infield fly rule. Eunice Marston, pastor, disagreed with a Tribune column to an empty kitchen. Juan is the fourth, and the only one called. None of those weeks is an incident.

The department rows are not on the slice. Oakland Police Department, city-wide, 701 employees, average pay 78,682, growing 10.14% a year (BIZ-00024). Oakland Alternative Response Initiative, Downtown, 47 employees, average pay 74,000, growing 6.9% (BIZ-00095). Oakland Fire Department, city-wide, 452 employees, average pay 79,948, growing 9.19% (BIZ-00023). Leadership is added as "works at" with no week (`scripts/buildSafetySlice.js:68`). Not asked: Leonard Briggs, deputy chief of community engagement; Samantha Viteri, internal affairs; Tomas Reinholt, lieutenant; Vanessa Tran-Muñoz, OARI program director, and the three OARI team leads; the fire chiefs, including Priya Narang. The Fruitvale call on the chaos table is an OARI van. The OARI leads were on the list.

The lived-safety pass keeps twelve residents whose line matches a safety word (`:102–110`). Three of those shapes are a field sentence: an OARI team de-escalating on a corner, 23 C118 rows; OARI "making waves" and residents feeling safer, 26 rows; the OARI van idling, 11 rows. A fourth match is the word "ticket" on "framed an old ticket stub," 8 rows, including the medical examiner and the public defender. A framed stub is not a citation. The slice returns `hooks: []`.

The article prints Fruitvale as having cleared 18% of its incidents, then notes that seven incidents cannot produce 18% and still carries the chief's "call it one, rounding." It also prints his violent-index ranking, which the sheet does not support, and says so. The office reply is not an interview record. The landed quotes are a second conversation, asked to confirm a counting rule and a review the rows do not contain.

## Not applicable / hazard

- Do not read 18% as one of the seven incidents, rounded. The rate is carried from last cycle toward a reading, then clamped between 15% and 70%. The sheet has no numerator. Do not ask the chief to supply one.
- Do not read the 7 as charges on a docket. The trail uses that word for the incident count. The court ledger is empty. No fine, no defendant, no named detective.
- Do not read the 29 arrests as named people the beat dropped. Tracked is 0. The phrase is "other residents." Fruitvale's custody row is opening 3, one arrest, one left, closing 3. The printed hood line drops the open and the exit. The office reply's "two already in, nobody left" does not match that row.
- Do not place the cop-car ticket or the street-sweeper ticket in Fruitvale. Kelvon Ochoa and Inez Mendoza are Lake Merritt. The Fruitvale vehicle is the OARI van, a welfare check, and it names no citizen. The ticket rows do not carry a dollar amount or a traffic stop.
- Do not carry the nine-cycle band, the nightlife figure, or "First Friday is live in Fruitvale." This note read two cycles of the crime tab. The summary's First Friday events are the Uptown art walk and the Lake Merritt art market. The calendar flag is citywide.
- Do not treat the command-staff review as held. The office reply promises it. The interview asks for its result. The quote invents the result.
- Do not glue the coverage-rating colour lines into the clearance sentence. A taxi driver, a midwife, and a pastor were not the call. Juan's week is the water heater and the mercado. The page-write failure is why his quote is empty.
- A sentence shared by the field stays a field sentence. The ticket-stub match is the word "ticket," and it is not a citation.
- `buildSafetySlice.js`, `seedRecord.js`, and `beatSliceKit.js` are scripts. `updateCrimeMetrics.js` is engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the hood's incident count, the clearance rate as the carried rate it is, the response time, and the custody line with its open and its exit, on the officer whose job is that department, and put that officer's own week on them too. Keep the chaos table's cars: the Fruitvale OARI welfare check on the OARI leads, and the cop-car ticket on the person it names. The 29 arrests are other residents, and the court ledger names nobody. Do not ask the interview to supply a numerator, a detective, or a case the docket does not have.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 Fruitvale clearance against a carried rate, an empty court, and a chaos table the slice does not read.
