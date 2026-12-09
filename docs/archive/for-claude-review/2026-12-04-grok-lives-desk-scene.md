---
title: Lives desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, citizens, active]
sources:
  - builder 2026-12-03 — thin cron beats against sports depth; write the lives finding, then weather, then the rest
  - output/cron-compare/culture_c118_tamsin-pruitt_packet-v2_packet.json — the C118 interview packet
  - output/cron-compare/sports_c118_talia-finch_packet-v2_asks.json — the player packet and the room packet
  - output/beats/Household_Ledger.jsonl — HH-0118-F007
  - output/beats/LifeHistory_Log.jsonl — C118 rows at PRG-004
  - output/beats/Employment_Roster.jsonl — POP-00810
  - output/beats/Business_Ledger.jsonl — BIZ-00034
  - output/beats/Community_Programs.jsonl — PRG-004
  - output/beats/Oakland_Sports_Feed.jsonl — C118 Notes
  - scripts/buildLivesSlice.js
  - scripts/buildSimonSlice.js
  - scripts/buildEnvironmentSlice.js
  - scripts/worldViewCheck.js
  - phase05-citizens/generateCitizensEvents.js — lifeLogEdgeCells_
pointers:
  - "[[../plans/2026-10-11-media-extension]] — pipeline.73, the seat's unattended-write row; this finding is not that row"
  - "[[../plans/2026-09-07-beat-slices-from-sheets-plan]] — beat slices from their own tabs"
---

# Lives desk scene — research

**What this addresses:** A cron beat that is trying to cover a citizen the way sports covers a player, and does not have a scene to hand the interview. Sports is the comparison, not the subject. Weather and the other thin beats are next; they are named here only where the same read already showed them.

**Builder's words (2026-12-03):** "a good place to look is what media cron beat is very thin and gives a good sense of what code is needed to add, a example is the sports media, if you look at the level of content in sports story as the players become deep characters to the world, so a beat is trying to use depth of character it what its trying to cover, what they are covering, who is the citizen they interview, but they need to be able to have that data and some dont even have enough to set a real scene." **(2026-12-04):** "yes this is great perspective, write it up, then we can do weather and move through the rest."

## Extraction

**A game note is a scene. A life line is a sentence.** The C118 sports feed has 7 notes. The Notes field runs 1008, 1334, 1531, 1663, 1798, 1900 and 2072 characters. A note names who was on the floor, the score, the building they have history in, and what happened the last time. Talia Finch's interview of Dillon Brooks (POP-01079) was handed five of those notes (about 8,000 characters of known facts). The barista asked in the same piece, Irene Fay (POP-00794), was handed two facts: "Irene Fay — Barista" and the calendar (291 characters). She then spoke about a coffee shop the packet does not name.

**The lives desk is the beat that is trying to do the player job for an ordinary week.** Tamsin Pruitt's C118 pick was An Lopez (POP-00810): first place of their own in Fruitvale, renting, in the same cycle the housing job grew past the description. Across C114–C118 the seat usually did get interviews (about two a cycle, and quote text with them). C118 asked one person and landed none. The call failed before a quote existed: `ensurePagePointer_: write verify failed at Simulation_Ledger!AW641` (`culture_c118_tamsin-pruitt_packet-v2_packet.json`, interviews[0].fallback). That failure is why the story has no words. It is not why the packet cannot set a room. The packet was already written when the call failed.

**What the packet was given.** Seven facts (`inputPacket.known` on that same interview):

1. Moved into a place of their own in Fruitvale, renting (C118). Source: the household dump.
2. C117: pulled into a bigger conversation at Oakland Housing Authority than the job description covers.
3. C118: wondered when exactly they became the adult in the room.
4. C118: ran drills with Vladimir Gonzalez at Fruitvale Summer Speed Series until the coach sent everyone home.
5. C118: recognized a name in the Tribune and decided against mentioning it.
6. The ledger profile: Disability Rights Advocate, Fruitvale.
7. The calendar.

The question asked what they did first in the new place, and what a neighbor should know about it. Nothing in the seven facts is the inside of the place.

**What the same rows already hold, and the passage drops.**

The household row HH-0118-F007 is solo, rented, Fruitvale, formed C118, rent 2504, household income 93600. Savings and housing-cost cells are empty. There is no street. `buildLivesSlice.js` reads Members, head, housing type and neighborhood (`:300–313`) and the passage says only who, "moved into a place of their own", the neighborhood, and ", renting" (`:440–445`). Rent, income, and solo never leave the row.

The job row is real and unread by this slice. Employment roster: An Lopez, Disability Rights Advocate, active, at BIZ-00034. The business row is Oakland Housing Authority, housing and social services, city-wide, 320 employees. The slice's own header lists Lived_Events, LifeHistory_Log, Hospital_Ledger, Household_Ledger, Casino_Ledger, Story_Seed_Deck, Story_Hook_Deck (`buildLivesSlice.js:6–16`). It does not list the roster or the business tab. The authority appears only because a C117 life line happens to name it.

The afternoon at the field is on the life row, in columns the thread does not read. An's drill row stores PlaceId `PRG-004`, WithPopId `POP-00598`, and tags `when:afternoon`, `at:field`, `with:neighbor`. `plainLife` returns the sentence and nothing else (`:61–69`). `threadFor` pushes that sentence (`:259`). It never reads PlaceId or WithPopId. The city view already does: `worldViewCheck.js:555–562` takes PlaceId, else the `place:` tag, the part of day, and the other person. `lifeLogEdgeCells_` (`phase05-citizens/generateCitizensEvents.js:255–268`) is what wrote those two cells. The program row for `PRG-004` is Fruitvale Summer Speed Series, youth sports, a field, Fruitvale, founded C101, still active, no founder. The packet's sentence already contains the program's name, because the life text does. It does not contain "afternoon", "field", or that the place is a program row rather than a street.

**The partner is mutual. The sentence is not theirs alone.** Vladimir Gonzalez's own C118 row at that field names An back, same drill sentence. He also has a mutual drill row with Rosario Medina. At `PRG-004` this cycle there are 30 life rows and 5 sentence shapes: 14 "stood at the fence with <person> for a Saturday game…", 12 "ran drills with <person>… until the coach sent everyone home", 2 raked the infield, 1 stood at the fence alone, 1 watched someone ride the bench and bought the ice cream. Twelve people share An's sentence shape. The fact that is only An's is the new household. The passage leaves the rent, the income, and solo on the table, and hands the interview a sentence twelve other people could have said.

**The same hole, smaller, already visible. Not this write-up's subject.**

- Weather, Noah Tan. `buildEnvironmentSlice.js` has no `scene`. Lila Patty's C118 interview packet is two facts: the profile line "felt energy from seasonal change", and the calendar. The breeze and the end of the clear run, which are the assignment, are not in her packet.
- Simon Leary. `buildSimonSlice.js:106–122` hardcodes the missing list (why the role changed, history, intention, a clubhouse or a crowd) and sets the scene to "No witnessed room or scene is supplied." Austin Reaves, handed to him at C118, got the record line "10-2" (683 characters). The same cycle's feed notes on the Oaks run past 1,500.
- The room around a game. Irene Fay, above.

## Not applicable / hazard

- Do not invent a street. The household tab has no street. The place the life row stores is a program id. Resolving it names the program and the kind of place (a field). It does not name a block.
- Do not treat the C118 empty interview as the finding. The page-write failure is a separate break. The packet was thin before the call.
- Do not treat a template line shared across a field as a private scene. Passing PlaceId and WithPopId through is still one afternoon at a program with thirty rows. The household and the job are the parts that are this person.
- Do not write new life prose in the engine to imitate a game note. The rows already hold the household, the workplace, the part of day, the field, and the partner. The sports note is the standard for what a scene contains. It is not a shape to copy onto life lines.
- pipeline.73 is the seat's unattended-write row (`needs-info`, research-build, citizens' slices and minted journalists). This finding does not extend that row.
- Weather is the next beat, on the builder's word. It is not researched here.

## Verdict

**Verdict:** adopt — the lives passage should carry the household as the row writes it (who lives there, rent, income), the workplace row it does not read today, and the part of day, the field, and the partner the life row already stores. A sentence shared by a field stays a field sentence.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 lives packet against the household, job, field, and sports notes.
