---
title: Transit desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, transit, active]
sources:
  - builder 2026-12-04 — transit next, the same way
  - output/beats/Transit_Metrics.jsonl — C117 and C118 station and corridor rows
  - output/cron-compare/civic_c118_trevor-shimizu_packet-v2_asks.json
  - output/cron-compare/civic_c118_trevor-shimizu_packet-v2_story.md
  - output/beats/Employment_Roster.jsonl — POP-00617, POP-01212, POP-00791, POP-00573
  - output/beats/Business_Ledger.jsonl — BIZ-00013, BIZ-00014, BIZ-00096
  - output/beats/LifeHistory_Log.jsonl — those four, C118
  - scripts/buildTransitSlice.js
  - phase02-world-state/updateTransitMetrics.js — crowded platforms, generateStationNotes_
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — the row holds the scene and the packet keeps a sentence"
  - "[[2026-12-04-grok-weather-desk-climate]] — a number computed and not kept as a place"
  - "[[2026-12-04-grok-business-desk-scene]] — colour glued onto the fact, and the wrong person asked"
---

# Transit desk scene — research

**What this addresses:** Trevor Shimizu's transit desk, read the same way. C118's piece was crowding against the schedule: ridership up, on-time down at five stations, and no incident behind the two that say "service delays."

**Builder's words (2026-12-04):** "transit next."

## Extraction

**The station table is a real week. It is not a platform.** Eight BART stations and ten corridors are on the record for C118. Station ridership went from 71,090 to 89,584, 26%. On-time fell at Lake Merritt (84 to 81), Fruitvale (85 to 81), West Oakland (86 to 79), MacArthur (85 to 74) and Rockridge (82 to 74). 12th Street held at 77. 19th Street rose from 81 to 82. The columns are ridership, on-time, a traffic index on the corridors, notes, and a factors string (`schemas/SCHEMA_HEADERS.md` Transit_Metrics). There is no dwell, no doors, no headway, no named train, no count of people on a platform.

"Service delays" is the note written when on-time goes under 0.75 (`phase02-world-state/updateTransitMetrics.js:1251–1252`). MacArthur and Rockridge are at 0.74, so the note says it. Nothing else is logged behind those two words. "Crowded platforms (city transit congestion 0.30)" is one city number, copied onto every station (`:809–812`). It is not eight platforms measured. A cause the engine can name — a crew member short, last week's train — has a place in that factors string. This week the only train line is Lake Merritt's "clean run (last week)." No one is named short.

**The reporter was handed that table. The people he asked were handed their titles.** The four are real workers. Eleanor Rivera is a BART station manager and Marisol Quintero a BART train conductor, both at BART Oakland Division (Downtown, 900 employees, average pay 86,086). Elena Soria Dominguez is the planning lead at Fruitvale Transit Hub Authority (Fruitvale, 18 employees, average pay 92,000). Calvin Mwangi drives for AC Transit (Downtown, 2,101 employees, average pay 78,000). Eleanor's packet is her title and the calendar. So are Elena's and Calvin's. The station numbers, the delay note, and the congestion stamp are not in them. Their own weeks are not in them either. Eleanor's log that cycle is coffee, a weekly thing she stopped going to, and grumbling about the neighborhood. Elena had dinner at Northgate Kitchen and ran into someone at a bakery. Calvin listened to music he usually skips and had coffee at Parkway Press & Bowl. Marisol told a friend a course was probably full.

Marisol's packet leads with a gridlock seed about the traffic index and I-880, then that course line. The question asks what a packed platform at Fruitvale does to her run. Fruitvale's ridership and on-time are not in the three facts. Same glue as the business desk: a colour line in the lead, and the question treats her as the station.

The questions then ask for the columns that do not exist. Eleanor is asked where the lost minutes happen — dwell, holding, or the schedule — and what was different at MacArthur and Rockridge. Elena is asked to stand by a sentence the question says she already told him, that the sheet does not split crowding and that she has asked for the split. Nothing in her packet is that sentence. Calvin is asked if the buses ran late. AC Transit has no lateness on these rows. All four calls landed. The quotes name doors, a forty-second dwell, a 4:30 rush, and coordination meetings. None of that is in the packets or on the station rows.

The slice itself does carry the stations (`scripts/buildTransitSlice.js:150–158`). They stop at the reporter. They do not become the worker's known facts.

## Not applicable / hazard

- Do not read "service delays" as an incident. It is on-time under 0.75. MacArthur and Rockridge have the phrase because they are at 74. There is no event row behind it.
- Do not read 0.30 as a platform. It is the city's transit congestion, stamped on every station the same way.
- Do not ask a worker to explain dwell, doors, or a breakdown the columns do not have. Putting the station table on the person is the carry. Inventing the missing columns is the weather mistake: the record was never a per-platform sky.
- A named incident, a dwell, or a per-station crowd would be new data. This note does not invent them. The engine can already name a short crew and last week's train, and this week it named neither as a delay.
- The person's own week (the coffee, the dinner, the course) is on the life log and not in the packet. That is the lives finding, on these four.
- `buildTransitSlice.js` is a script. `updateTransitMetrics.js` is engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put each station's ridership, on-time, notes, and the one congestion number on the worker whose job is that system, and put that worker's own week on them too. Keep "service delays" as the on-time threshold it is. A dwell, a door count, or a logged incident is not on the row, and the interview should not be asked to supply it.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 stations against the four title-only packets and the delay note.
