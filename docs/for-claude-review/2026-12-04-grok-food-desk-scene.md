---
title: Food and hospitality desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, food, active]
sources:
  - builder 2026-12-04 — Food & Hospitality, and ways to deepen the data
  - output/cron-compare/food_slice_c118.json
  - output/cron-compare/culture_c118_mason-ortega_packet-v2_packet.json
  - output/cron-compare/culture_c118_mason-ortega_packet-v2_story.md
  - output/cron-compare/culture_c118_mason-ortega_packet-v2_x-ai-grok-4-3.md
  - output/cron-compare/culture_c117_mason-ortega_packet-v2_packet.json
  - output/cron-compare/culture_c117_mason-ortega_packet-v2_x-ai-grok-4-3.md
  - output/beats/Business_Ledger.jsonl — BIZ-00151, BIZ-00154, BIZ-00036, BIZ-00041, BIZ-00047
  - output/beats/prev/Business_Ledger.jsonl — BIZ-00151, BIZ-00154
  - output/beats/Employment_Roster.jsonl
  - output/beats/LifeHistory_Log.jsonl — C117, C118
  - scripts/buildFoodSlice.js
  - scripts/seedRecord.js
  - scripts/cron-desk-run.js
  - phase05-citizens/applyBusinessDynamics.js
  - phase05-citizens/generateCitizensEvents.js — citizenSpotLines_
pointers:
  - "[[2026-12-04-grok-business-desk-scene]] — the pay left off the row, and a seed citizen's week kept as their week"
  - "[[2026-12-04-grok-arts-desk-scene]] — the interview asked for a room the packet did not hold"
  - "[[2026-12-04-grok-lives-desk-scene]] — a sentence shared by a field stays a field sentence"
---

# Food and hospitality desk scene — research

**What this addresses:** Mason Ortega's food desk, the city's restaurants, cafés, bars and food businesses as workplaces. C118 has the record and a piece. The piece is two houses in Ivy Hill that still book revenue with nobody on the payroll. The three people asked do not work there. The service in the piece is not on the row. The ways to deepen the data are the cause the engine already computes, the visit the slice does not read, and a service record the ledger does not have.

**Builder's words (2026-12-04):** "Food & Hospitality, dont forget to add ways to deepen the data."

## Extraction

**Friday is his day, and the piece ran.** The week grid seats him on weekday 5 (`scripts/newsroom-fanout.js:49–54`). C118's culture piece is his: angle "Hillcrest Kitchen, Ivy Hill: a restaurant on the ledger with revenue and no workers." Three calls, none landed. Each failed `ensurePagePointer_` write verify (`Simulation_Ledger!AW962`, `AW987`, `AW1053`). The article was written with no quote. Rhea passed it. That page-write failure is separate from what the packet holds.

**The record is 99 houses. Two of them say zero staff. The roster is not the payroll.** `scripts/buildFoodSlice.js:36–37` keeps a business whose sector reads as restaurant, café, bar, bakery, grocery, or nightlife. C118 has 99. The fact prints stated headcount, revenue, and yearly growth, and the move since last cycle. It does not print the pay or the owner (`:59–63`). Pay is on the row (`Avg_Salary`). The owner cell is blank on 94 of the 99.

The stated headcount and the roster are different numbers. The roster has 43 active rows, on 23 of the 99 houses. On 97 houses the stated count and the active roster count differ. A house that says 30 and names five is not empty. The five are the tracked staff. The rest are the untracked city. A stated zero is a different fact. Two houses say zero, and the roster has no row for either, former or current:

- Ivy Hill Cafe, cafe / dining, Ivy Hill (BIZ-00151). Stated staff 0. Pay 39,000. Revenue 310,875. Growth −2.87% a year. Owner blank. Last cycle the same zero, revenue 311,047, growth −2.44. The slice reads it as 0 employees, revenue $311k, growing −2.9% a year, and since C117 the yearly rate −0.4 points and revenue −$172.
- Hillcrest Kitchen, restaurant and dining, Ivy Hill (BIZ-00154). Stated staff 0. Pay 41,000. Revenue 571,524. Growth −3.73% a year. Owner blank. Last cycle already zero, revenue 571,934, growth −3.31. The slice reads $572k, −3.7% a year, rate −0.4 points, revenue −$410. The C117 slice, comparing that cycle to C116, is the record of the stated count falling by one. This cycle's roster does not name that person.

The −$410 is the year's rate divided into the week. Revenue moves as `revenue × (1 + growth / 100 / 52)` (`phase05-citizens/applyBusinessDynamics.js:520`). It is not a lost night. Both houses are still on the open ledger. Closure takes a long decline streak and revenue under the class floor (`:789–790`). The quiet line below only says the cafe's streak was at least two weeks. It does not say how close either house is to closing.

**The week's cause is computed and not kept.** Every business is moved by the hood, the weather, chaos at the door, a game week at a bar, a disruption, and noise (`bizDriftOne_`, `:416–524`). The parts come back on the result. The log line that prints them runs only for an institution, stated staff at least 1,000 (`:758`, `bizSettleMinStaff`). A kitchen never gets that line. What survives on the ledger is the new rate and the new revenue. A spot card is built for food and retail in the same pass: decline streak, jobs shed, a game-week lift, a fire or a forced closure (`:837–844`). It is not written to a tab the slice reads. It becomes a template sentence if someone draws it, about one cycle in ten (`generateCitizensEvents.js:298–314`): "has watched [the house] go quiet lately" at streak of 2 or more, "heard [the house] let some staff go," "felt a lift at [the house] after the win."

C117, that sentence is on Samuel Adeyemi, fire inspector, and on Omar Clark, mechanic: "has watched Ivy Hill Cafe go quiet lately." C118, Omar Clark has it again. Two people have "has watched Oakland Casino Town go quiet lately." Nobody's week names Hillcrest Kitchen. The slice does not go find these lines. It keeps two life lines for a rostered worker, work lines first (`buildFoodSlice.js:98–101`). One C118 line among the 43 food-roster workers is tagged from work: Yuki Ji, bartender at Blue Lantern Bar, "cut someone off at the bar and smoothly handed them a glass of water before they could argue," place the bar (BIZ-00036). The same sentence is on Thi Tadesse, bartender, and that row names no place. Blue Lantern states 31 employees, pay 65,000, and names an owner, Oscar Ruiz. The piece did not use that house.

**A visit names the place. The slice never reads it.** C118 has 223 life lines whose place tag is one of the 99 houses. 211 of them are five sentences: met someone for coffee and lost track of the hour (74), had dinner with someone (52), split a plate and argued over the bill (46), found a quiet minute (25), ran into someone and stayed (14). A sentence shared by the field stays a field sentence. The place and the two names are the scene. Clara Dubois, an urban garden worker, sat with a book at Ivy Hill Cafe (place BIZ-00151). That line is one row. She is not on the roster. Hillcrest has no place line at all.

**The people in front do not work a kitchen, because the route matches the word market.** Two seeds lead (`scripts/seedRecord.js:30`, `:60–66`, `:81–95`). The art-market seed is a First Friday market at Lake Merritt, and the people on it walked past health-center renderings, turned a game off, explained an infield fly, and played catch. The Ivy Hill seed is Anthony Raines spotted at Ivy Hill Market. Its businesses are the market and Ivy Cleaners. Omar Lopez had Oakland Sports Tonight on. Victor Baker recognized a coat at a clothing drive. Samuel Adeyemi brought home a plant. Those three are who the piece called. Omar's question asks what Hillcrest looked like before it went quiet, and when he last saw the kitchen lights. His known facts are the market seed, the sports show, and the calendar. Samuel's question asks whether either house has come through his inspection rounds. His known facts are the same seed, the plant, and the calendar. His quiet line about the cafe is last cycle's template, and it is not in the packet. The angle's plan says Omar told the paper last cycle that he had watched the place go quiet. The C117 piece does not quote him. The template names the cafe, and it names Samuel and Omar Clark.

The only business events on the slice are the casino's carryover and the casino losing 4 employees. That shed is the business desk's. Nightlife as a night is Sharon Okafor's seat (`scripts/cron-desk-run.js:1851–1854`). A bar reaches this desk as a workplace.

**The last piece built a service the packet did not hold.** C117, two calls, both landed. Andre Turner, line cook at Miso Metro, was handed age 56, the house, and a week: he wore the green-and-gold cap to the corner store and got three nods, and Vince Okoye became a friend. The question asks what changed on the line the nights he wore the cap. The article puts him on a flat-top at the dinner push, tickets three deep, two salmon bowls. Miso Metro states 2 employees. The roster names Andre. Trenton Nawan, server at Green & Gold Tavern, was handed age 52 and a week: he checked the scores twice a day, and stood by the bar at a ferry-adjacent corner nodding to a DJ. The question asks how many times he checked during a shift. The article puts the phone in an apron, five or six checks on a double shift, a rail three deep, and a kitchen with no comps. The tavern states 30 employees and pay 61,000. The roster names him and four others.

C118's article prints the revenue and the zero, which were on the cards, and prints flat-top calibration, ticket counts, and mise en place, which were not. It calls the cafe next door and the market and the cleaners the same block. Both houses are Ivy Hill. The rows do not give a block. The stance still says the people on the slice are real and the rest of the room is his (`scripts/cron-desk-run.js:936–937`). The wake forbids an invented data point.

## Ways to deepen the data

1. **Keep the week's cause on the house.** The split is already computed: hood, weather, chaos at the door, a game week at a bar, a disruption, noise. Store it where the slice can read it. The institution log is the shape. A kitchen is under the staff cutoff, so today the piece can only say the rate moved.
2. **Keep the spot card on the house, and put the template on the person who drew it.** Streak, jobs shed, a lift after a win, a fire or a forced closure. "Has watched the cafe go quiet" stays a field sentence, on Samuel and on Omar Clark, about the cafe. It is not a quote, and it is not Hillcrest.
3. **Read the place tag.** A visit that names a food house goes on the person who was there, with that house's stated staff, pay, revenue, and the week's move. Clara at the cafe is the one. Hillcrest has none. The five shared sentences stay field sentences.
4. **Print the pay, and leave a blank owner blank.** Both Ivy Hill houses have a pay and no owner. 94 of 99 owner cells are empty. Blue Lantern is one that has a name. An owner is that cell, or nobody.
5. **When the stated count falls, keep the name.** Hillcrest's stated staff fell by one between C116 and C117. The roster now has no row. A zero with no name is a count. The tracked-staff gap is the other case: stated 30 and five names means five people can speak, and the other 25 are not a missing scene.
6. **A service record is new.** Covers, who was on the line, what left the pass, whether the door was open that night. C117 and C118 both wrote that service without a column. The numbers would be the builder's. Until the column exists, the interview speaks from the house card, the cause, the spot card, and the visit.
7. **A kitchen seed should be a kitchen.** The route matches the word market, so an art market and a grocery sighting lead, and those people are asked about a restaurant. A seed whose businesses are a market and a cleaner is that sighting.

## Not applicable / hazard

- Do not read a stated 30 with a handful of roster names as an empty kitchen. The roster is the tracked staff. A stated zero is Ivy Hill Cafe and Hillcrest Kitchen.
- Do not read the −$410 as a lost service. It is the yearly rate divided into the week. The rate and the revenue are both on the row. The cause of the rate's move is not.
- Do not read the quiet sentence as something Omar Lopez told the paper. It is the streak template. His week is the sports show. Samuel's packet holds the plant, not the cafe line, and not an inspection.
- Do not read Clara's book as a staffed service. She is a visitor. Do not put her inside Hillcrest. No line places anyone there.
- Do not call the cafe next door, or the market and the cleaners the same block. The rows give Ivy Hill.
- The casino lines on this slice are the business desk's shed. The night itself is Sharon's. This note does not take her slate. Yuki's shift line is this desk's: a workplace, a named bar, a sentence one other bartender shares.
- The empty interviews are the page-write failure. Separate from the thin packet.
- `buildFoodSlice.js` and `seedRecord.js` are scripts. The dynamics writer and the spot lines are engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the house card (stated staff, pay, revenue, the week's rate-move) and the week line that names the place on the person who works there or who was placed there. Keep a sentence dozens of people share as a field sentence. Keep a stated zero as a zero, and keep the roster as the tracked staff. Keep the week's cause and the spot card, which the engine already computes and does not store for a kitchen. A bar reaches this desk as a workplace when the person works there. Do not ask the interview for a flat-top, a ticket stack, a rail, or a block the row does not name. A service record is new data, and its numbers are the builder's.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 kitchens against a zero-payroll house, market seeds in front, and a service the row does not store.
