---
title: Business desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, economy, active]
sources:
  - builder 2026-12-04 — business next, the same way
  - output/cron-compare/economy_slice_c118.json
  - output/cron-compare/business_c118_business-desk_packet-v2_asks.json
  - output/cron-compare/business_c118_business-desk_packet-v2_packet.json
  - output/beats/Business_Ledger.jsonl — BIZ-00100, BIZ-00020, BIZ-00024
  - output/beats/prev/Business_Ledger.jsonl — casino headcount 94
  - output/beats/Employment_Roster.jsonl
  - output/beats/Casino_Ledger.jsonl — wagers e11484894fb29e73, 00a165506dc22dad
  - output/beats/Story_Seed_Deck.jsonl — seed d732410c
  - scripts/buildEconomySlice.js
  - scripts/seedRecord.js
  - scripts/buildEconomicSlice.js — businessFactLine
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — lives: the row holds the scene and the packet keeps a sentence"
  - "[[2026-12-04-grok-weather-desk-climate]] — weather: the scene was never kept"
---

# Business desk scene — research

**What this addresses:** Jordan Velez's business desk, read the same way as lives and weather. The question is whether a workplace, a lost job, or a wager can be put in a room. C118's piece was the casino shed in Baylight.

**Builder's words (2026-12-04):** "lets do business next same way."

## Extraction

**The headcount is real. The people asked about it do not work there.** Oakland Casino Town is Baylight, nightlife, 90 employees, average pay 70,000, no revenue on the row. Last cycle the headcount was 94. The slice says so: 90 employees, growth −1.0% a year, −4 since C117 (`economy_slice_c118.json`, the BIZ-00100 fact). The roster's active staff at that house are three people: Philly Rodriguez, casino manager; Manfred Owens, booky; Gregory Mims, whose role on the roster is the words "Organized Crime." The four who left are a count. The roster does not name them.

The interviews went to four other people. Ron Arenson is a maintenance tech at Baylight Construction Authority (451 employees, average pay 66,868), not at the casino. Pooja Coleman is not on the roster. The question to Ron was what he sees of the casino's headcount from the floor. The question to Pooja was whether the people leaving the casino are landing warehouse work. Both calls failed before a quote (`ensurePagePointer_` write verify, same break as the lives interview). The packet was already the wrong room.

**A colour line is glued onto the business fact, and those people are put first.** Seed d732410c is the casino losing 4 employees. Its citizen list is Ernesto Quintero, Ron Arenson, Rico Valdez, Pooja Coleman, and each one carries a week that is not the shed: coffee from a cart, a good suit for Sunday service, a bowl passed along, a recreation-center sign-up sheet. `seedText` writes that into one sentence — the hood, the lost employees, then "Citizens on this seed:" and those lines (`scripts/seedRecord.js:60–66`). `leadWithSeeds` puts those four ahead of everyone who actually works the house (`:81–95`). The older slice writer still labels the same lines "colour, not fact" (`scripts/buildEconomicSlice.js:267`). The path that feeds the interview does not. Ron's packet is three facts: that glued sentence, his profile plus the Sunday suit, and the calendar. No employer, no pay, no shift.

The three who do work there are on the slice, behind the seed. Each one's line is still not the shed. Philly Rodriguez's is the creative energy of First Friday. Manfred Owens grabbed coffee outside the hospital. Gregory Mims checked the front door lock. The headcount change is attached to the role. The week they lived is a different sentence, the same shape as the lives desk.

**A stake is a number with no week beside it.** Jemeal Brim's ledger row is a settled loss, stake 253, payout 0 (wager e11484894fb29e73). He is not on the roster. His packet is that loss, his profile as a bakery worker in Piedmont Ave, and the calendar. The question asked what 253 is against his week. The packet has no week's pay. The one quote that landed refused the bet. Marisol Ibarra is a detective at the Oakland Police Department. Her settled win is stake 282, payout 776. A second wager of hers that cycle was voided. Her packet has the win, and the thing the bet was on printed as another person's id because the name did not resolve. It does not have her pay, which sits on the department row at 78,682 average and never enters the fact. Three of the four calls failed on the page write. That is why the story has one quote. It is not why the packets cannot set the room.

**"Down" in the citywide line is the growth rate, not the jobs.** The sector sentence the desk led with counts a business down when its yearly growth rate fell since last cycle (`scripts/buildEconomySlice.js:81–88`). Against the prior dump that is 272 businesses down and 6 up. Headcount fell at 6 businesses and rose at none. The casino is one of the six. The line reads as a city of businesses going under. The rows are a city whose growth rates ticked down, and six houses that lost people.

## Not applicable / hazard

- Do not invent the four who left. The count is 94 to 90. The roster still names three people there. A scene of the shed needs those names from the record, or it stays a count.
- Do not treat a seed citizen as the employee. Ron's Sunday suit is his week. His job is the construction authority. The casino's floor is the three roster rows.
- Do not leave the colour line inside the employment sentence. The older writer already calls it colour. The lead path should too.
- A stake without a week's pay cannot answer "what is that against your week." The pay is the employer's average on the business row, where the person is on the roster. Jemeal is not on the roster, so his week has no pay to carry.
- The sector word "down" should say growth rate. Written as jobs, the desk covers a collapse the headcount does not show.
- The empty interviews are the page-write failure. Separate from the thin packet.
- `buildEconomySlice.js` and `seedRecord.js` are scripts. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put the employer, the pay, and the headcount change on the person who works there; keep a seed citizen's week as their week; put a stake next to a week's pay when the roster has one; and say growth rate when the citywide line means the rate. The four who left are still only a count.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 casino shed against the roster, the seed colour, and the growth-rate line.
