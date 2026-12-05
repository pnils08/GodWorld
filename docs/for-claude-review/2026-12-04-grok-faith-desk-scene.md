---
title: Ethics and faith desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, faith, active]
sources:
  - builder 2026-12-04 — Ethics & Faith Journalist
  - output/cron-compare/faith_slice_c118.json
  - output/slices/c118/elliot-graye.md
  - output/cron-compare/culture_c118_elliot-graye_packet-v2_packet.json
  - output/cron-compare/culture_c118_elliot-graye_packet-v2_story.md
  - output/cron-compare/staged/culture_c118_elliot-graye_packet-v2_anthropic-claude-sonnet-5-5.staged.md
  - output/world_summary_c118.md — Calendar context, faith-event
  - output/beats/Faith_Ledger.jsonl
  - output/beats/Faith_Organizations.jsonl
  - output/beats/LifeHistory_Log.jsonl — C118
  - output/beats/Community_Programs.jsonl
  - output/beats/Business_Ledger.jsonl — BIZ-00082
  - output/beats/Employment_Roster.jsonl
  - output/beats/Household_Ledger.jsonl — HH-0084-263
  - output/beats/Initiative_Tracker.jsonl — INIT-010
  - scripts/buildFaithSlice.js
  - scripts/seedRecord.js
  - scripts/beatSliceKit.js — personFromProfile
  - phase04-events/faithEventsEngine.js
  - utilities/ensureFaithLedger.js — event pool, holy-day month, attendance draw
  - phase01-config/advanceSimulationCalendar.js
  - phase05-citizens/generateCitizensEvents.js — faithPool_
  - phase05-citizens/bondEngine.js — processFaithJoins_
pointers:
  - "[[2026-12-04-grok-lifestyle-desk-scene]] — a named place stays on the person whose line names it"
  - "[[2026-12-04-grok-food-desk-scene]] — a stated count and a roster are different counts"
  - "[[2026-12-04-grok-lives-desk-scene]] — a sentence shared by a field stays a field sentence"
---

# Ethics and faith desk scene — research

**What this addresses:** Elliot Graye's ethics and faith desk. C118 has the faith record and a piece about one West Oakland church's Easter crowd. The record can name the house, the draw, the program, and the person who drew the line. The piece asks whether three draws are the same faces. The rows do not store that.

**Builder's words (2026-12-04):** "Ethics & Faith Journalist."

## Extraction

**Thursday is his day, and the piece ran.** The week grid seats him on weekday 4 (`scripts/newsroom-fanout.js:53`). The record is `scripts/buildFaithSlice.js` (FAITH-SLICE-4). C118's angle is New Covenant Pentecostal Assembly in West Oakland: whether the Easter crowd of 776 is the same community as the C116 seniors lunch (153) and the C117 pantry (129). Three calls. Two quotes landed: Bishop Robert Jaston and Sammie Soft. Carla Edmonds failed `ensurePagePointer_` write verify (`Simulation_Ledger!AW569`). That page-write failure is separate from what the packet holds. Rhea passed the piece.

**The week is April, and the city flag is none.** Cycle 118 is year 3, cycle-of-year 14. That week is the first of April (`phase01-config/advanceSimulationCalendar.js:64–88`). Christian traditions draw Easter for every week of April (`utilities/ensureFaithLedger.js:305–321`). The city holiday flag on the same cycle is none, and First Friday is on (`output/world_summary_c118.md`). Both are the week. His known calendar line is "Y3C14, Spring, holiday=none." The faith lines say Easter.

**A faith event is a drawn sentence and a drawn count.** Each cycle keeps five events. Crisis, then a holy day, then interfaith, then a community program, then the rest (`phase04-events/faithEventsEngine.js:148–157`). The words come from a pool of four to six sentences (`ensureFaithLedger.js:227–272`). Attendance is the stated congregation times 0.3, times a type multiplier, times a variance from 0.8 to 1.2 (`:641–656`). A holy day multiplies by 1.8. A community program multiplies by 0.4. For a stated 1,200, the holy-day band is about 518 to 778 and the program band is about 115 to 173. The ledger's 776, 153, and 129 sit inside those bands. They are three draws. Nothing on the row says who was in more than one of them.

The same sentences sit on many houses. "Food pantry serves neighbors in need" is on 29 ledger rows. "Seniors lunch program marks milestone" is on 25, and the milestone is unnamed. Three C118 churches share "special Easter service fills the sanctuary." New Covenant's own Easter sentence is "Easter observance brings community together." The slice keeps the last seven cycles, crisis and holy days first, and stops at 20 (`buildFaithSlice.js:48–68`). The window holds 35 events. Fifteen never reach him, including every regular service in the window. Foothill Baptist Tabernacle (stated congregation 5,000, East Oakland) and Gurdwara Singh Sabha Fruitvale have no event in those seven cycles. Their leaders are still on the people list, with no week attached. Interfaith Council has two events, in Chinatown and Adams Point, and no organization row.

**The house has four counts, and the slice prints two of them.** New Covenant is Pentecostal, West Oakland, stated congregation 1,200, founded 70 years ago, led today by Bishop Robert Jaston, character "charismatic worship, youth outreach." The organization line says 2 members on the ledger. Those two are Bambi Wart (POP-00327) and Rosie Piru (POP-00463). The slice counts them and does not name them (`buildFaithSlice.js:102`). The same house is a business, BIZ-00082, sector Faith Organization: stated staff 22, pay 56,000, revenue 1,914,276, growth 4.49% a year, key personnel blank. The employment roster has no row for that id. The slice does not open the business row. The life line that names the church carries `place:BIZ-00082`. The slice's why text drops the place.

Membership is a different record from the week's line. A drawn faith line can roll into a join, and the join picks a congregation in that person's hood (`phase05-citizens/bondEngine.js:1131–1187`). The stored names are the members. This cycle's five faith lines are not those names.

**Five people drew a faith line, and it is one sentence each.** The pool offers a hood's residents up to two faith lines, then a citizen draws (`generateCitizensEvents.js:2356–2382`). C118's drawn lines are five, and two wordings: three people joined the Easter observance at Telegraph Presbyterian Fellowship, and two joined it at New Covenant. Sammie Soft and Carla Edmonds are the New Covenant two. Theo Burkes, Marcus Webb, and Ruth Gaines are the Telegraph three. Nobody drew a pantry line or a lunch line. The two New Covenant members did not draw the Easter line. Telegraph's two members, Amir Delia and Imie Calero, are not the three who did.

**The bishop's week is not the pulpit.** Robert Jaston lives in West Oakland and leads the church. He is not one of the two members. His C118 lines are a Fruitvale Transit Hub feedback session, a sentence about the Oakland Alternative Response Initiative, and a gym bag left by the door. No faith tag. His known facts are the organization card, the line that he leads the church, and the calendar. They do not include the 776, the 153, or the 129. The question asks who is in those rooms and how many Easter faces he knows from the pantry or the lunch. The quote names Ms. Delores, a young father at the port, seniors from St. Paul's Towers, Mr. Chen, and Sister Mae, and it estimates half the Easter faces. His week and his known facts do not name them. The piece prints the quote and says the ledger cannot confirm the half.

**Sammie's known fact is the one Easter sentence.** The question asks whether Sammie came as a congregant, a neighbor, or an organizer, and what the church does that does not make the news. The quote supplies a wife, years of Sundays, a basement, deacons and pharmacy rides, a youth garden, and a pew conversation about the Tenant Defense Fund and the Stabilization Fund. The household row is type couple and lists only Sammie (HH-0084-263). The Tenant Defense Fund is a real passed measure (INIT-010, West Oakland). The Stabilization Fund sentence on a member's week is Rosie's civic-news line, and Rosie was not asked. Sammie's other C118 lines are knocking on doors for a petition, and leaving by the side aisle during the last hymn to miss the talk in the parking lot. That hymn sentence is on 14 C118 rows. It names no church. It was not in the known facts.

**The named programs are a tab the slice does not open.** `Community_Programs` has 34 rows. Six are a congregation's own work, founder blank: Foothill's food pantry (a pantry), Foothill's seniors lunch (a lunch hall), Foothill's academy (a school), New Covenant's seniors lunch (a lunch hall, founded cycle 83), Masjid An-Nur's emergency assistance fund, and Temescal Islamic Center's food pantry. New Covenant has no pantry program. The C117 pantry sentence at that church is the pool. Foothill has the pantry, the lunch, and the academy, and no faith-ledger event in the seven cycles, so the piece never saw them. The header of the slice still names this tab. `build()` does not read it. `faithHooks` is never called. This cycle's seed list is empty. The route is armed for a seed that says pantry, vigil, faith, or seniors lunch (`scripts/seedRecord.js:28`).

The person card uses the citizen's home neighborhood and the ledger role. Ophelia Brenner shows Fruitvale while the tabernacle is East Oakland. Daniel Han shows Lake Merritt while the Methodist church is Adams Point. The organization line keeps Bishop, Rabbi, Imam, Fr., Rev., Pandit, and Bhai. The person card says Senior Pastor / Faith Leader for the rabbi, the imam, and the bhai. The interview role is that ledger role.

## Ways to deepen the data

1. **Put one card on the house, and label every count.** Tradition, hood, stated congregation, today's leader and title, the age of the house, the business row (stated staff, pay, revenue, the week's rate), and the member names. For this church that is 1,200, an Easter draw of 776, stated staff 22, and two named members. A stated staff with no roster row stays a stated staff. The slice already has the first two numbers and drops the names.
2. **Join the template to the named program when the house has one.** New Covenant's seniors lunch is a lunch hall on the programs tab and a milestone sentence on the ledger. A pantry sentence at a house with no pantry program stays the pool. Foothill's pantry, lunch, and academy are the quiet work, and the event window did not carry that house.
3. **Put the drawn line on the person, and keep the leader's week on the leader.** This cycle the drawn faith record is five people and two Easter sentences, with the place id on the tag. Robert's week is the transit session, the response-initiative sentence, and the gym bag. Ask him about that week, or about the house card. The attendance rows can be in his known facts when the question uses them.
4. **Keep a shared sentence a field sentence.** The pantry wording is on 29 rows. The lunch wording is on 25 and names no milestone. The hymn line is on 14 people this cycle and names no church. Three churches share one Easter wording.
5. **Show the month and the city flag together.** April draws Easter for Christian houses across the four weeks of the month. The city holiday flag this cycle is none. First Friday is on. A scene that says only one of those is half the week.
6. **Say when a house had no event.** The five-event cap and the twenty-line window drop ordinary services and, this window, Foothill and the gurdwara entirely. Interfaith Council has events and no organization row. Membership stays the named list. It is not the week's draw.

## Not applicable / hazard

- Do not read 776, 153, or 129 as headcounts of named people. They are three draws from a stated 1,200. The rows do not say who was in more than one.
- Do not read New Covenant's pantry sentence as a program. The named pantries are Foothill and Temescal. New Covenant's named program is the seniors lunch. Foothill's programs are real, and the seven-cycle window has no Foothill event.
- Do not treat the two members as the Easter crowd, or Sammie and Carla as the members. Bambi Wart and Rosie Piru are the list. They did not draw the Easter line.
- Do not read the hymn line as Sammie's service at New Covenant. Fourteen people have it. It names no church. The household row does not name a wife.
- Do not read holiday=none as the absence of the Easter sentence. The faith month is April. The flag is a different field.
- Do not send the gala, the youth leagues, or the other non-congregation programs onto this desk. Six congregation programs are the ones that match a house.
- The missing quote is the page-write. Robert and Sammie landed.
- `buildFaithSlice.js` is a script. The event pool, the attendance draw, the faith lines, and the join roll are engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the house card, the named program, and the person whose line names the observance on that observance. Label a draw as a draw. Keep a sentence many houses share as a field sentence. Keep the leader's own week on the leader. A pantry sentence at a house with no pantry program stays the template. Do not ask the interview for a regular, a wife, or a count of faces the row does not name.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 Easter draws against a named lunch program, two members, and a bishop whose week was not the pulpit.
