---
title: Social trends desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, trends, active]
sources:
  - builder 2026-12-04 — next Social Trends
  - output/slices/c118/celeste-tran.md
  - output/cron-compare/trends_slice_c118.json
  - output/cron-compare/wire_c118_celeste-tran_packet-v2_story.md
  - output/cron-compare/wire_c118_celeste-tran_packet-v2_packet.json
  - output/cron-compare/staged/wire_c118_celeste-tran_packet-v2_x-ai-grok-4-3.staged.md
  - output/cron-compare/pulse_c118.json
  - output/world_summary_c118.md — Evening Texture, game-night-texture
  - output/beats/LifeHistory_Log.jsonl — C118
  - output/beats/Cultural_Ledger.jsonl
  - output/beats/prev/Cultural_Ledger.jsonl
  - output/beats/Neighborhood_Demographics.jsonl
  - output/beats/prev/Neighborhood_Demographics.jsonl
  - scripts/buildTrendsSlice.js
  - scripts/buildPulseSlice.js
  - scripts/seedRecord.js
  - scripts/undockedEclPool.js
  - scripts/beatSliceKit.js — isMediaStaff
pointers:
  - "[[2026-12-04-grok-lifestyle-desk-scene]] — the evening titles, and a shared game-night sentence"
  - "[[2026-12-04-grok-undocked-desk-scene]] — the show's own night; this note is the audience"
  - "[[2026-12-04-grok-lives-desk-scene]] — a sentence shared by a field stays a field sentence"
---

# Social trends desk scene — research

**What this addresses:** Celeste Tran's social-trends desk, what Oakland is watching and doing together. C118 has the audience count and a piece about UNDOCKED. The lines name a show, a kind, and a sentence. They do not name a room. The piece builds the rooms.

**Builder's words (2026-12-04):** "next Social Trends."

## Extraction

**Friday is her day, and the piece ran.** The week grid seats her on weekday 5 (`scripts/newsroom-fanout.js:54`). The record is `scripts/buildTrendsSlice.js` (TRENDS-SLICE-7), desk wire. The angle is UNDOCKED as a citywide watch-and-argue habit: who is watching, where the arguments happen, and a board-versus-credits debate. Four calls. Four quotes landed: Kaila Braun, Helena Morr, Baxter Thompson, Brianna Lee. No page-write failure. Rhea passed the piece. Her stance asks for a window and a number from the slice (`scripts/cron-desk-run.js:955`).

**The audience is 62 lines, 32 wordings, and no place.** C118 life rows tagged `Undocked-Audience` are 62 citizens in 19 neighborhoods: 22 watch, 19 argue, 10 wager, 10 lottery, 1 love. That split is the fact (`buildTrendsSlice.js:168–174`). Every one of the 62 has an empty place id. The people list takes the first 12 in log order, not the most shared sentence and not a room (`:175`). The sentences are a pool with slots for the pilot, the pilot's job, and the board leader (`scripts/undockedEclPool.js:36–41`, `:114`, `:125`). A row marked `grain:city` is a field sentence. The slice prints the kind counts and drops the grain, the share count, and the empty place.

Kaila Braun, immigrant legal aid, Fruitvale, is one of five people with the credits sentence: the board counts what the galaxy writes down, a first jump, ten systems seen, fuel handed to another captain, and credits only break a tie. The tag is `ecl:kind:watch`, `grain:city`. Her other C118 line is that she felt the creative energy of First Friday. The question asks what she said at the table. The quote dates it to First Friday a couple of weeks back and adds her casework. The line is this cycle. It does not name a week-old table. The piece prints the quote.

Helena Morr, city ombudsman, Jack London, has "asked Manfred whether David Okonkwo was on the board and then pretended they were asking for a friend." That exact sentence is on two people. The other is Mayor Avery Santana. The tag is `ecl:kind:wager`, `grain:citizen`, no place. Manfred is the name written into the pool line, not a slot. David Okonkwo is the pilot slot. He is POP-00957, a retired insurance adjuster in Lake Merritt, and his own C118 lines are the chair: he was already running the next night before he docked, and the belt paid and the chair still felt like a job. He was not asked. Helena's quote refuses the friend and moves him onto a Port Authority board, the shipping slowdown, and the rent. Her week also has a minute at Third Street Late Kitchen, a visit, and an argument about the Oaks bench. None of that is the known fact. The known fact is the one audience sentence and the calendar.

Baxter Thompson, construction laborer, Rockridge, is the only person this cycle with "told anyone who would listen David Okonkwo was going to get noticed this time." The tag is `ecl:kind:love`, `grain:citizen`, no place. The quote puts a block party and a ballplayer's fire under it, and says he was not part of the argument. Brianna Lee, historic preservation carpenter, Laurel, is one of three with "said a retired insurance adjuster flies like a retired insurance adjuster and would not say whether that was praise." The tag is `ecl:kind:argue`, `grain:city`, no place. That job title is David Okonkwo's occupation in the role slot. The quote puts a bar, a mound, and thirty years at a desk under it. Her other line is that she heard Uptown was packed. The piece calls the 62 watchers, turns the one love line into a couple on a date, and sets the arguments at bar tables and block parties.

**The show titles are a list with no person on this slice.** The evening block copies four texture lines: seven TV titles, five movies, Oakland Sports Tonight, and the streaming trend "arts documentaries" (`buildTrendsSlice.js:159–163`). The header of the builder says no row on her record says who watched which show. She does not read the life lines. Last night's carry is already a line on some of those titles: "stayed in and watched New Bloom" and "had Oakland Sports Tonight on" are `source:prevEvening` rows dated C118. This cycle's own first titles, Gallery Hour, Cultural Spotlight, and Crisis Desk, do not appear in the C118 life text. The night those carries belong to is the lifestyle desk's. This slice leaves both the carry and the new titles as a bare list.

**What leads the record is not the audience.** Her route matches "keeps saying the name," a spotlight move, a tier, "watched," or "trending" (`scripts/seedRecord.js:32`). Six seeds lead. They are fame-tier moves and the sports week, "the town watched," with each seed's citizens and their weeks glued on. Paper staff drop off the people list when the ledger marks them media (`beatSliceKit.js:88–92`) and stay inside the fact sentence. Players and the GM stay on the people list. The culture block keeps a sports-domain gain off, and a media-staff flag keeps a paper employee off (`buildTrendsSlice.js:101`). Three names gained a mention against the prior dump, one each. Vladimir Gonzalez is sports and does not print. Anthony Raines is domain Media and does not print. Marcus Duval, actor, gained 1 mention (3 total), stable, fame 1. That is the talked-about list.

Hood movement is adults plus students against C117, and the fact calls the sum people (`buildTrendsSlice.js:132–145`). Piedmont Ave is +15 adults and +3 students, printed as +18 people. Downtown, Temescal, and East Oakland are +11 on that same sum. Seniors, sick, and unemployed are columns on the row and are not in it. No name moves with the number.

The pages are a separate window, C111 through C118, eight cycles (`scripts/buildPulseSlice.js:37`). The line calls it the last two months. The counts are on the pulse and not in the sentence: the A's 74 citizens, rent 37, transit 38, the Oaks 15, the clinic 26. The words are "most of the city," "dozens," and "a dozen or so." The section says the page line is colour, not an interview, and not a number. The Oaks sentence still carries the figure the citizen wrote. Vinnie Keane's C116 page line is the loudest on the A's. Omar Amici (rent, C115) and Eleanor Rivera (transit, C118) are offered as people. The piece did not ask them. City mood on the slice is 0.09, then 0.22, then 0.17. The game-night fact is the same 28-person line the lifestyle desk carries, and this list takes the first eight ids.

## Ways to deepen the data

1. **Put the share, the grain, and the place on the audience line.** 62 people, 32 wordings, zero places. A `grain:city` line stays a field sentence. The credits sentence is five people. The board question about David Okonkwo is two, and one of them is the mayor. The job-title sentence is three. Baxter's notice line is one. Kind counts stay the tally. They do not make 62 watchers or a couple.
2. **Keep the slot on the person it names.** David Okonkwo is the retired insurance adjuster whose week is the chair. "Flies like a retired insurance adjuster" is that job in the role slot. "On the board" is the show's board. His chair lines are the scene if the piece is about him. He was not asked. Manfred stays the name in the pool line until a row says who that is.
3. **A title needs the person whose line names it.** Last night's carry already has "stayed in and watched New Bloom" and "had Oakland Sports Tonight on." This desk does not read those rows. This cycle's new titles have no line. A list of titles is the slate. It is not yet a trend. The night itself stays the lifestyle desk's.
4. **Print the two columns the move actually sums.** Adults and students, each way, against last cycle. "People" can wait until the other columns are in the sum. A move with no name stays a hood total.
5. **One gained mention is the talked-about list.** Marcus Duval gained 1. Say so. A sports-domain gain stays the sports desk. The paper's staff stay off the source list. A seed that matches "watched" or a tier should not put a colour week, a player, or the GM ahead of the audience.
6. **Print the page count next to the words.** Eight cycles, C111–C118. 74, 37, 38, 15, and 26 are the window. "Most of the city" and "dozens" can sit beside them. The page sentence stays colour. The loudest voice is a person with a cycle and an excerpt, not an interview.

## Not applicable / hazard

- Do not read 62 as 62 watchers, or the one love line as a couple. The kinds are 22, 19, 10, 10, and 1. The love line is one sentence about clearing the night for the show.
- Do not read Kaila's sentence as her private table a couple of weeks ago. Five people have it. It is this cycle. It names no room.
- Do not read Helena's sentence as the Port Authority. Two people have it, the mayor included. David Okonkwo's week is the chair. The shipping slowdown and the rent are not this known fact.
- Do not read "flies like" as a mound. Three people have that job-title sentence. It names no bar.
- Do not treat Baxter's one line as a block party or a ballplayer. It names no place.
- Do not treat the TV list as proof someone watched Gallery Hour. The lines that name a programme are last night's carry, and this slice does not open them.
- Do not treat +18 people as every column on the hood. It is adults plus students.
- The show's own night stays the undocked desk. Kitchens, congregations, and the evening rooms stay where they were filed. This note is the audience and the counts.
- `buildTrendsSlice.js` and `undockedEclPool.js` are scripts. The draw that fills the slots is engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the audience sentence on the people who share it, with the kind, the grain, and the empty place, and keep a slot on the person it names. A title without a watcher stays a list. A hood move stays the two columns it summed. One gained mention stays one mention. A page count can sit beside the words, and the page sentence stays colour. Do not ask the interview for a bar, a block party, a port board, or a week-old table the row does not name.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 audience lines against empty places, a pilot slot, and a title list with no watcher.
