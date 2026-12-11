---
title: Arts and entertainment desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, arts, active]
sources:
  - builder 2026-12-04 — Arts & Entertainment
  - output/cron-compare/arts_slice_c118.json
  - output/cron-compare/fanout-2026-12-04.json
  - output/cron-compare/fanout-2026-12-04.angle.results.json
  - output/cron-compare/fanout-2026-12-04.report.results.json
  - output/cron-compare/culture_c117_kai-marston_packet-v2_packet.json
  - output/cron-compare/culture_c117_kai-marston_packet-v2_story.md
  - output/cron-compare/culture_c117_kai-marston_packet-v2_anthropic-claude-haiku-5-5.md
  - output/beats/Cultural_Ledger.jsonl — CUL-0FBABAC4, CUL-CEF9BF70, CUL-978D65AE
  - output/beats/LifeHistory_Log.jsonl — C118
  - output/beats/Business_Ledger.jsonl — BIZ-00064, BIZ-00179, BIZ-00210
  - scripts/buildArtsSlice.js
  - scripts/beatSliceKit.js — figureHood
  - scripts/seedRecord.js
  - scripts/newsroom-fanout.js — WEEK_GRID
  - scripts/cron-desk-run.js
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — a sentence shared by a field stays a field sentence"
  - "[[2026-12-04-grok-business-desk-scene]] — colour glued onto the fact, and the pay left off the row"
  - "[[2026-12-04-grok-education-desk-scene]] — the staff were handed a title and one week line"
  - "[[2026-12-04-grok-public-safety-desk-scene]] — the week's calls were on a table the slice did not read"
---

# Arts and entertainment desk scene — research

**What this addresses:** Kai Marston's arts desk, the record of the city's artists and its other media. C118 has the record. It does not have his piece. The last piece, C117, asked three of them for a room the packet did not hold.

**Builder's words (2026-12-04):** "Arts & Entertainment."

## Extraction

**Friday is his day, and the angle returned no piece.** The week grid seats him on weekday 5 (`scripts/newsroom-fanout.js:49–54`). The 2026-12-04 fanout is that day, cycle 118, and his assignment is on it, `gridDay` 5, beat `beat-arts`. The angle stage for him failed: "model returned no JSON object" (`fanout-2026-12-04.angle.results.json`). The report stage then found no angle file. There is no `culture_c118_kai-marston` story, packet, or article. Mason, Sharon, Maria, Celeste, Tamsin, Ines, and Nia all cleared the angle stage the same morning. This failure is separate from how thin the packet is. The record the angle would have read is on the slice.

**The culture row is a fame card, and the week line is capped at two.** Active rows in Arts, Music, Media, and Literature, linked to a citizen, sorted by fame (`scripts/buildArtsSlice.js:46–64`). Sports rows are off by that filter. Vinnie Keane is on the ledger as an A's player, Sports, fame 56, cooling, 7 mentions (CUL-978D65AE). He is not in the people list. The arts list's top is Marin Tao, Celebrity, Chinatown, viral, fame 17, 25 mentions (CUL-0FBABAC4). Then Jade Orion, musician, Lake Merritt, viral, fame 14, 18 mentions. Theo Banks, rapper, Uptown, cooling, fame 6, 8 mentions. The C117 packet handed Marin fame 18 and the same 25 mentions. The current row is 17. Fame and mentions are not the same scale: Dax Monroe is fame 0 with 20 mentions, established; Rico Valez is fame 4 with 20 mentions, stable. The fact prints the culture role, the citizen's neighborhood, the trajectory, the fame, and the mentions. The culture role and the job are not always the same row. Derek Obi is "reporter" on the culture card and IT support on the citizen row. Marcus Webb is "novelist" on the card and an OEWD program director on the citizen row.

Each figure keeps two life lines, the first two in the log (`LINES_PER_FIGURE` at `:29` and `:44`). Marin has three. The slice keeps catch with Soria Herrin, and tickets left unused on the counter. It drops the Oaks starting five on the BART ride. Jade keeps the morning shuttles and a question to Tank Fiester. It drops a split plate with Ximena Mehta at Lakeside Rowing Club. Mei Chen, gallery curator, Chinatown, surging, fame 0, 5 mentions, keeps takeout on a Friday and an old friend who got the meetup date wrong. It drops "noticed increased cultural activity in the area," a sentence on 17 C118 rows. Dante Reyes, artist, Jack London, ascending, fame 0, 8 mentions, has two lines and both are kept: he went to the art walk alone, spoke to no one, and left before the music started; and he felt the creative buzz of Jack London's nightlife. The art-walk sentence is identical on five C118 rows (Martin Richards, Lemante Naruto, April Nelson, Dante Reyes, Denise Simmons). The unused-tickets sentence is on four (Teri Mitchell, Marin Tao, Reggio Leo, Devika Desai). Catch until dark is on 80. A sentence shared by the field stays a field sentence.

**The places are on the seeds and on three business rows, and the colour lines lead.** Same glue (`scripts/seedRecord.js:29`, `:60–66`, `:81–95`). The arts route keeps a seed whose reason matches a gallery, a theatre, the arts, a mural, a concert, a festival, or a cultural center. Three seeds lead the slice. First Friday arts-district activity in Uptown, then the Uptown First Friday Art Walk, then the Lake Merritt First Friday Art Market. The citizens on those seeds come before the artists. Karina Lai, a plumber, took a job at the back of a fellowship hall. Tyler Filet walked past health-center renderings. Leonard Briggs turned a game off. Saniya Washington explained the infield fly rule. Jocelyn Santo played catch. Those weeks are not a show.

The same seeds name the rooms. Night Walk Records, Uptown, retail, 6 employees, average pay 53,000, growing 6.29% (BIZ-00179). Nineteenth Street Gallery, Uptown, art gallery, 9 employees, average pay 55,000, growing 5.48% (BIZ-00210). Art Walk Cafe, Uptown, cafe and gallery, 30 employees, average pay 48,000, growing 9.59% (BIZ-00064). The fact names the businesses. It does not print the headcount or the pay. Shawn Gown, a taxi driver, is the one C118 row that says he attended an artist talk at a gallery. His log also says he had dinner with Juliette Park at Art Walk Cafe. The slice keeps the artist talk, because that is the seed's line for him, and not the dinner. Dyami Mitchell, a graffiti restoration artist, ran into Aaliyah Santos at Night Walk Records and stayed. That is the seed's line. Charolette Flores, a music venue operator, met Coen Cartier for coffee at Telegraph Supper Club. The seed keeps that coffee. It does not read the rest of her week.

Three programs are on the slice, all since C101. West Oakland Mural Collective. Oakland Sound Archive, Uptown. Keane Gala Arts Fund, Baylight District, founded by Vinnie Keane. The fund is how his name reaches the desk. His sports row does not.

The slice returns `hooks: []`. The neighborhood printed on a figure is the citizen's own (`scripts/beatSliceKit.js:193–200`). The ledger's neighborhood is a sighting, and the citizen row wins when it has one.

**The last piece asked for a room the facts did not contain.** C117, three calls, three landed. Each known list is the fame card, one week line, and the calendar (Y3C13, Spring, holiday none).

Marin Tao was handed fame 18, 25 mentions, and the pipeline flyer, the shared civic line. The question asks what the night felt like when the crowd first stopped in front of the work. The quote supplies eyes half-closed, people standing still, the silence between songs, and a wave of attention. The flyer is not a room.

Jade Orion was handed fame 14, 18 mentions, cranes counted from a bus stop, and a block erupting through a window. The question asks about a set on the waterfront or up on 23rd, and who came back. The quote supplies a railing, a lamppost, a woman with a greyhound, kids who had never seen a live guitar, and a late shift. None of that is in the three facts. 23rd is in the question.

Mei Chen was handed fame 0, 5 mentions, a stranger's phone, and coffee from the cart outside the hospital. That coffee sentence is on 40 C118 rows. The question asks who gets left out when one name pulls a crowd. The quote supplies ten years of grinding, a five-minute walk past a quieter piece, and a tide. The hospital coffee is not the door of the gallery.

The article prints the fame numbers, which were on the cards, and prints the rooms, which were not. Chinatown and Lake Merritt and the curator title were on the cards. The quiet, the greyhound, and the door to the street were not.

## Not applicable / hazard

- Do not treat the missing C118 piece as a thin record. The slice has 25 figures, three programs, and three First Friday seeds. The angle stage returned no JSON object. The report stage had no angle file to read. That failure is separate from what a packet holds.
- Do not ask the interview for a crowd, a stage, a greyhound, or a street the row does not name. C117's questions planted the waterfront and 23rd. The quotes built the rest. Marin's handed week was the flyer. Jade's was cranes. Mei's was hospital coffee.
- Do not read the art-walk sentence as Dante's private night. Five people have that exact line. Do not read the unused tickets as Marin's private counter. Four people have that line. Shawn's artist talk is one row. His dinner at Art Walk Cafe is on his log and not on the slice.
- Do not rank Marin as the city's most famous name. He is the top of the arts, music, media, and literature list. Vinnie Keane's sports row is fame 56, and the filter leaves sports off. The fund still names Vinnie.
- Do not treat fame 17 and 25 mentions as the same fact, or fame 0 as nobody. Dax Monroe is fame 0 with 20 mentions. The C117 card said Marin was at 18. The current row says 17.
- The two-line cap drops a later line. Jade's meal at Lakeside Rowing Club and Mei's cultural-activity line are on the log and not on the slice. A seed citizen gets the seed's one event, not the rest of the week.
- The evening screen slate is Sharon Okafor's seat (`scripts/buildArtsSlice.js:11`). This note does not take it.
- A sentence shared by the field stays a field sentence. The culture role on the card and the job on the citizen row can differ. Print the one the sentence is using.
- `buildArtsSlice.js` and `seedRecord.js` are scripts. The fame writer is engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the fame card (role, trajectory, fame, mentions) and the week line that names a place on the person whose name is on that card, and put the cafe, the gallery, and the record shop on the person who was there, with the headcount and the pay the business row already stores. Keep a sentence five people share as a field sentence. Keep the sports row off this list, and keep Vinnie on the fund that names him. Do not ask the interview to supply a room, a crowd, or a street the row does not name.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 arts record against a Friday angle that returned no piece, and the C117 room the packets did not hold.
