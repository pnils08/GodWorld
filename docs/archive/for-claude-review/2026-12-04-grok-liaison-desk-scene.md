---
title: Cultural liaison desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, culture, liaison, active]
sources:
  - builder 2026-12-04 — Cultural Liason
  - output/slices/c118/maria-keen.md
  - output/cron-compare/culture_c118_maria-keen_packet-v2_story.md
  - output/cron-compare/culture_c118_maria-keen_packet-v2_packet.json
  - output/cron-compare/culture_c118_maria-keen_packet-v2_asks.json
  - output/cron-compare/staged/culture_c118_maria-keen_packet-v2_anthropic-claude-sonnet-5-5.staged.md
  - output/neighborhood_texture_c118.md
  - output/beats/Community_Programs.jsonl
  - output/beats/Neighborhood_Demographics.jsonl
  - output/beats/prev/Neighborhood_Demographics.jsonl
  - output/beats/Neighborhood_Map.jsonl
  - output/beats/prev/Neighborhood_Map.jsonl
  - output/beats/LifeHistory_Log.jsonl — C118
  - output/beats/Story_Seed_Deck.jsonl — 0805ffc2, b9e2d96a, ea8cdcda, 47be4cbc, d9a383e2
  - output/beats/Business_Ledger.jsonl — BIZ-00045, BIZ-00059, BIZ-00063, BIZ-00081, BIZ-00292
  - scripts/buildNeighborhoodSlice.js
  - scripts/buildNeighborhoodTexture.js
  - scripts/seedRecord.js
  - scripts/newsroom-wake-packages.json — maria-neighborhoods-v2
  - scripts/newsroom-fanout.js — WEEK_GRID
  - scripts/cron-desk-run.js
  - phase05-citizens/migrationTrackingEngine.js — planning-to-leave, MASS_EXODUS
  - schemas/bay_tribune_roster.json
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — a sentence shared by a field stays a field sentence"
  - "[[2026-12-04-grok-faith-desk-scene]] — Easter draw, the gurdwara, holiday none, First Friday on"
  - "[[2026-12-04-grok-trends-desk-scene]] — Piedmont adults plus students; this desk already prints the three columns"
  - "[[2026-12-04-grok-transit-desk-scene]] — the hub record stays that desk"
---

# Cultural liaison desk scene — research

**What this addresses:** Maria Keen's neighborhood page, one block and the people on it. C118 has a Fruitvale count of residents planning to leave, three program rows, and the hood's own rent and headcount. The piece asks two people about weeks that are not the count, and the quotes build rooms those rows do not name.

**Builder's words (2026-12-04):** "Cultural Liason."

## Extraction

**Friday is her day, and the piece ran.** The week grid seats Maria Keen (POP-00013) on weekday 5 (`scripts/newsroom-fanout.js:54`). The record is `scripts/buildNeighborhoodSlice.js` (HOOD-SLICE-7). The package is maria-neighborhoods-v2, sourcing street, domain CULTURE_GROUND (`scripts/newsroom-wake-packages.json:586–618`). The stance line is culture ground, first person, one block one truth (`scripts/cron-desk-run.js:927–929`). The angle is Fruitvale, the rent pressure, the people holding the block through mutual aid, and 10 residents planning to leave for a better income fit. Four calls. Two quotes landed: Marisol Achebe and Rafael Pilgrim. Miguel King's call died on a page write at Simulation_Ledger!AW413. Lillian Gebre's died at AW667. Rhea passed the piece. The writer used six tools: canon recall twice, citizen lookup twice, sheet read twice. Brenda Okoro is quoted in the staged piece and is not one of the four asks.

The roster role is Cultural Liaison. The byline is Bay Tribune Cultural Liaison. Her C118 life-log occupation stamp reads "Journalist, Cultural Liason," and the neighborhood on that stamp is Lake Merritt. The roster background says she grew up in Fruitvale.

**The scene she was handed is one sentence, and the ten have no names on it.** Seed 0805ffc2, culture, Fruitvale, class major, what `MASS_EXODUS +8`: "10 residents in Fruitvale planning to leave for a better household-income fit." The citizens glued to that sentence are Marisol Achebe, Lillian Gebre, Rafael Pilgrim, and Miguel King. The businesses on it are Foothill Builders and Fruitvale Diner. The other entity on it is the Fruitvale Summer Speed Series. The slice prints that sentence first (`output/slices/c118/maria-keen.md:11`).

The count is `MigrationIntent` equal to `planning-to-leave`, five or more in one neighborhood (`phase05-citizens/migrationTrackingEngine.js:1043–1080`). The hook stores the count and the neighborhood. It does not store the ids. The intent ladder stops at planning-to-leave. A node does not leave (`phase05-citizens/migrationTrackingEngine.js:60–67`). No C118 seed on the deck uses the individual line "planning a move from Fruitvale." The four glued weeks are not labeled as those ten rows. Uptown is the same shape on the same page: five residents planning to leave (seed b9e2d96a), four glued weeks, none of them the math. The piece does not use it. The headline says ten households. The seed says ten residents.

**One of the four weeks is the table. One is the math. Two are a shared sentence about something else.**

Marisol Achebe, Mutual Aid Network Organizer, Fruitvale. C118: "walked a neighbor over to Fruitvale Transit Corridor Mutual Aid and waited with them until their name was called." That wording is on one life-log row in the file, this cycle, PlaceId PRG-010. The plan dates the walk to C114. The row is C118. Her other C118 lines are a produce trade with no place, a quiet minute at Fruitvale Diner (BIZ-00045), and an UNDOCKED argument with no place. The question asks what she sees at the table and whether people are talking about leaving. The quote adds years of the same faces, Stockton, Antioch, Sacramento, kids, and a hub that does not put food on tables.

Miguel King, Warehouse Worker, Fruitvale. C118: "ran the numbers on staying put another year." That wording is on 16 C118 rows. Place id blank on all 16. His call did not land. The question asks what the numbers said and what would make staying an easy yes. The row has no figure.

Rafael Pilgrim, Server, Fruitvale. C118: "heard someone at the cafe complain about the Baylight District noise and bit their tongue." That wording is on 10 C118 rows. Place id blank on all 10. His other C118 lines name Sage Vienta's steps (HH-0110-F014), drills at Vinnie Keane Firehouse 29 West Oakland Baseball Academy (PRG-002), and a pipeline flyer with no place. The quote adds the Fruitvale station at 6 a.m., bus brakes, a Tuesday birthday party, and a hub that still says "coming soon."

Lillian Gebre, Physical Therapist, Fruitvale. C118: "checked the Civis Systems Field livestream just to see if the grass had been laid down yet." That wording is on 14 C118 rows, place id blank, and on 8 rows the cycle before, including Maria Keen's own. Civis Systems Field "The Town" (BIZ-00063) is in the Baylight District, stated staff 110, key personnel blank. Lillian's other C118 line with a place is the fence at Fruitvale Summer Speed Series (PRG-004), with Miguel Allen. Her call did not land. The question asks what that field means to her block, and whether she is staying.

**The hood row already has the dollars the piece went to the sheet for.** Her builder does not read Neighborhood_Map. It prints students, adults, and seniors, and a move only when one of those three changed (`scripts/buildNeighborhoodSlice.js:48–84`). Fruitvale prints 426 students, 1,581 adults, 356 seniors, moved versus C117: −1 students, +3 adults. Seniors held at 356, so that column is absent from the move clause. The same demographics row, unprinted: unemployed 58 (was 60), sick 106 (was 108). School quality, graduation, college readiness, teacher quality, and funding are on that row and stay the education desk.

The C118 map row, unprinted: housing pressure 10, momentum 10, trajectory start 107, migration +2, marker mild inflow, trajectory growth, median income 100,378, median rent 2,509, rent share 0.3, holiday none, First Friday true. The C117 map row is pressure 10, momentum 10, start 107, migration 0, marker Stable, income 100,178, rent 2,504, rent share 0.3. Rent share 0.3 is the month times twelve over the annual income (2,509 × 12 / 100,378). The staged piece says pressure has sat at nine and a half or ten for a fourth straight cycle, and it attributes that sentence to Brenda Okoro. The two map files on disk both read 10. They do not show four cycles. Start cycle 107 is the trajectory's start, not a pressure streak.

Rockridge is the one demographics hood whose three headcounts held: 250 students, 1,513 adults, 458 seniors, same as C117. The builder skips the whole line. Unemployed on that row moved 46 to 45, and sick moved 96 to 97. Those moves do not print. Piedmont Ave prints all three columns, +3 students, +15 adults, +4 seniors. The trends desk already summed adults and students and left seniors out. This desk has the three columns.

**Programs are a count. The three Fruitvale rows have names.** Active programs: 34. The slice prints the per-hood counts and says the names and founders are on Community_Programs (`scripts/buildNeighborhoodSlice.js:67–74`). The file header still says two residents a hood, and that the record includes each hood's programs and founders (`scripts/buildNeighborhoodSlice.js:8–10`). The code keeps one resident. A later comment says programs leave the morning and one count per hood stays (`scripts/buildNeighborhoodSlice.js:31`, `:67–68`).

Fruitvale's three active rows:

| Id | Name | Founder | Founded | Type |
|---|---|---|---|---|
| PRG-010 | Fruitvale Transit Corridor Mutual Aid | blank | 101 | mutual-aid |
| PRG-004 | Fruitvale Summer Speed Series | blank | 101 | youth-sports |
| PRG-034 | Darrin Davis Youth Community Events — Fruitvale | POP-00021 | blank | youth |

The staged piece says the mutual aid has been on the books since Cycle 101, and that two others arrived that cycle: the speed series and Darrin Davis Youth Community Events. The speed series is founded 101. The Fruitvale Darrin Davis row has a founder and an empty founded cycle. The piece shortens that row's name and drops the Fruitvale suffix.

Three C118 life lines carry the occupation Mutual Aid Network Organizer: Marisol Achebe, Toby Lamont (POP-00183), and Rupert Ochoa (POP-00488). The mutual-aid program's founder cell is empty. Toby's C118 line is a question at dinner. Rupert's are a face from years ago, a secret, and a calendar. Only Marisol's week is the table. The piece says the ledger lists her alongside Toby and Rupert. The occupation stamp does. The founder cell does not.

The quote also names Carmen Solis, Javier Trenton, and Chole Kim, Fr. Ramon Solano at St. Esperanza Parish, and Bhai Manjit Singh at Gurdwara Singh Sabha Fruitvale. None of those names is a founder on the three Fruitvale program rows. St. Esperanza Parish (BIZ-00081, Fruitvale, stated staff 11) and the gurdwara (BIZ-00292, Fruitvale, stated staff 8) have blank key personnel. Whether either house held a service, and what the congregation drew, stays the faith desk. A C118 culture seed (d9a383e2) says a special Easter service fills the sanctuary and names St. Esperanza as its other entity. Her route does not match that why, so it is not one of her ten lead facts.

**The texture file is perception, and she files it as fact, including the credit line.** The generator says the file is wake input, not for publication, and that a quiet line means no engine signal (`scripts/buildNeighborhoodTexture.js`). Her reader keeps the current hood for every non-heading line (`scripts/buildNeighborhoodSlice.js:35–44`). Fruitvale's paragraph says the Transit Hub Phase II is in design, Easter services filled the sanctuary, rents are climbing, and some residents are considering moving. The map holiday is none. First Friday is on. The sanctuary sentence is generated prose. It is not an attendance row. The faith desk already holds the congregation bands.

Chinatown, Brooklyn, Eastlake, and Dimond carry the quiet sentence. That is the four quiet hoods in the file's own footer. After East Oakland's real paragraph, the slice files two more East Oakland facts: a line that is only `---`, and the generator credit for v1.2.0, "18/22 hoods with engine signal; 4 quiet."

**One block is the stance. The page is the whole city, and the route is wide.** Her route matches a culture seed whose why mentions moved from, married, household, planning to leave, block party, briefing, market, or residents (`scripts/seedRecord.js:33`). That is why a block party, an art market, a market sighting, two leave-counts, and a stack of completed moves all lead. Seeds prepend, and the brief cap rises to 30 (`scripts/seedRecord.js:96`; the C118 angle records peopleCap 30). The markdown still lists 40 seed citizens and then 21 residents, one per hood that had a neighborhood-source line. Jack London has a texture paragraph and no one in that tail. The resident cap inside the life-log loop is 22, and the header comment still says two.

The named Fruitvale departure on this page is Teodoro Villalpando, Fruitvale to West Oakland, "moving up" (seed 6414893b). His glued week is getting dressed, sitting down, and staying. The lives desk already has that clipping. The same page names moves into Piedmont Ave, Grand Lake, KONO, and Rockridge. The staged piece says the record names one departure this cycle. That is the Fruitvale outbound relocation. It is not the only move on her page. The ten are a planning count, not those relocations.

Okoro's quoted exits match older seeds that are not on this slice. Cycle 115, seed ea8cdcda: Brielle Lewis moved from Fruitvale to West Oakland, moving up, sold the house to rent up. Cycle 117, seed 47be4cbc: the Richards household (2) moved from Fruitvale to Piedmont Ave, moving up. The quote's "higher-cost blocks" and "not people pushed to the street" are her speech. The why lines say moving up.

## Ways to deepen the data

1. **Put the planning ids on the leave line.** The hook already counts `planning-to-leave` and stores the count. Copy the ids onto that hook, and the seed can name the ten or say the count and stop. A planning flag stays a flag. A completed move stays the relocation line, which already names both neighborhoods and the person. Do not ask a glued week whether that person is one of the ten. Do not ask an interview to finish the flag into a departure.
2. **Print the map on the hood line she already builds.** Pressure, momentum, migration, the marker, rent, income, and rent share are on the row. Say the rent figure is the month. Rent share is the cell (0.3), which is the month times twelve over the annual income. Two map files are on disk, so a streak is those cells in order. Sick and unemployed are on the demographics row next to the three headcounts. A hood whose three headcounts held is skipped today, so Rockridge's sick and unemployed moves never print. School indexes stay off this line.
3. **Open the program rows for the block she picks.** Name, type, founder, founded cycle. A blank founder stays blank. A blank founded cycle stays blank. Fruitvale is the mutual-aid table and the speed series, both founded 101 with no founder, and the Darrin Davis Fruitvale row, founder POP-00021, founded cycle empty. The occupation stamp is a separate list: Marisol, Toby Lamont, Rupert Ochoa. Only the week with PlaceId PRG-010 is the table.
4. **Ask the week that can answer.** Marisol's aid line is one row, this cycle, at PRG-010. Miguel's math line is shared by 16 people and has no place and no figure. Rafael's cafe line is shared by 10 and has no place. Lillian's livestream is shared by 14 and has no place, and the field's business row is Baylight. Her Fruitvale hour on the log is the speed series. A shared sentence stays shared. The station, the birthday, the cities people might move to, and "coming soon" are not on those rows.
5. **Stop the texture reader at the next heading.** Do not file a generated paragraph, a quiet line, or the generator credit as a hood fact. A quiet hood means the generator found no signal. Holiday none and First Friday true are map cells. A sanctuary sentence is not a congregation count.

A seed for this desk is a hood line that names the person and the place the count is about. The block party, the art market, and the market sighting lead because the route matches those words. One block one truth can keep Fruitvale. The other leave-count and the other moves stay on the page as other blocks.

## Not applicable / hazard

- Do not read the ten as ten departures, and do not read Teodoro as the only move in the city. The ten are a planning count with no ids on the hook. Teodoro is the named Fruitvale outbound relocation. Piedmont Ave, Grand Lake, KONO, and Rockridge have their own move lines on this page. The lives desk already has his clipping.
- Do not date Marisol's walk to C114. The life row is C118, once, PlaceId PRG-010.
- Do not treat Lillian's livestream as a Fruitvale field, or as her answer about staying. The field is in Baylight. The sentence is a pool. Her placed Fruitvale hour is the speed series.
- Do not treat the cafe line as the station, the brakes, or a birthday. Ten people have it. No place id. Rafael's placed hours are a household step and a West Oakland academy.
- Do not treat "fourth straight cycle" as a cell. Okoro says it. The maps on disk are C117 at 10 and C118 at 10. Trajectory start 107 is not that streak.
- Do not file the East Oakland credit line, the `---` line, or "Easter services filled the sanctuary" as a count. The map holiday is none. Congregation draws stay the faith desk. The gurdwara and the parish have blank key personnel.
- Do not put Carmen Solis, Javier Trenton, Chole Kim, a priest, or a bhai on the program row. The founder cells are blank, blank, and POP-00021.
- The hub's phase stays the transit desk. The texture sentence is what this page printed.
- School scores stay the education desk. The Glenview kitchen line in the resident tail stays the food desk. Civic sentences glued onto other seeds stay the opinion desk. This note does not recount those pools.
- Miguel and Lillian did not land. The failure is the page write. The lines they were asked about are still on the log.
- `buildNeighborhoodSlice.js` is a script. The intent ladder is engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the planning ids on the leave line, and leave the flag a flag. Print rent, pressure, migration, income, rent share, sick, and unemployed on the hood line this builder already walks. Open the three program rows (name, founder, founded cycle) and leave a blank cell blank. Keep a glued week as that person's week, with its place and its share count. Do not ask the aid table, the cafe, or the livestream whether that person is one of the ten.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 Fruitvale leave-count against three program rows and a hood line that skips the map.
