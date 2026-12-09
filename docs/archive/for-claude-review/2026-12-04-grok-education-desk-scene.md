---
title: Education desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, education, active]
sources:
  - builder 2026-12-04 — education next
  - output/cron-compare/schools_slice_c118.json
  - output/cron-compare/civic_c118_angela-reyes_packet-v2_packet.json
  - output/cron-compare/civic_c118_angela-reyes_packet-v2_angle.json
  - output/cron-compare/civic_c118_angela-reyes_packet-v2_story.md
  - output/cron-compare/civic_c118_angela-reyes_packet-v2_anthropic-claude-sonnet-5-5.md
  - output/cron-compare/culture_c118_ines-sorensen_packet-v2_story.md
  - output/beats/Neighborhood_Demographics.jsonl
  - output/beats/prev/Neighborhood_Demographics.jsonl
  - output/beats/Business_Ledger.jsonl — BIZ-00016, BIZ-00098, BIZ-00017
  - output/beats/Employment_Roster.jsonl — POP-00038
  - output/beats/Initiative_Tracker.jsonl — INIT-007
  - output/beats/LifeHistory_Log.jsonl — the four asked, the flyer line, C118
  - scripts/buildSchoolsSlice.js
  - scripts/buildCivicDomainSlice.js — publicEducationFact
  - scripts/seedRecord.js
  - scripts/cron-desk-run.js
  - phase03-population/updateNeighborhoodDemographics.js — driftNeighborhoodEducation_
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — the row holds the scene and the packet keeps a sentence"
  - "[[2026-12-04-grok-business-desk-scene]] — colour glued onto the fact, and the wrong person asked"
  - "[[2026-12-04-grok-health-desk-scene]] — the same glue, and an office answer treated as an interview"
  - "[[2026-12-04-grok-transit-desk-scene]] — the table is a real week and the worker was handed a title"
---

# Education desk scene — research

**What this addresses:** Angela Reyes's schools desk, read the same way. C118's piece was the stalled youth apprenticeship program, set against four district staff whose packets carried a title and one week line.

**Builder's words (2026-12-04):** "education next."

## Extraction

**The people asked do work for the district.** Unlike the business desk and the health desk, the four calls are Oakland City Schools staff (BIZ-00016). All four quotes landed (`quotesRequested` 4, `quotesLanded` 4). There is no page-write failure on this desk. What each packet held is still not the school week.

The cron maps Angela Reyes to `buildSchoolsSlice` (`scripts/cron-desk-run.js:64`). A second writer, `publicEducationFact` in `scripts/buildCivicDomainSlice.js:711–727`, turns one civic label into one sentence. The C118 interview packets are neither that sentence nor the schools table.

**The school week is the neighborhood table, and the index moved.** Enrollment leads the slice. Against C117, seventeen hoods moved: East Oakland +4, Piedmont Ave +3, Baylight District −1, Brooklyn +1, Adams Point +1, West Oakland +1, Jack London +1, Downtown +1, Fruitvale −1, Grand Lake +1, Dimond +1, KONO −1, Chinatown +1, Glenview +1, Ivy Hill +1, San Antonio +1, Temescal +1. The printed student counts are the hood table's Students column. East Oakland 490, Fruitvale 426, West Oakland 328, Piedmont Ave 259. The small hoods are KONO 59, Lake Merritt 59, Uptown 63, Baylight District 64. That column is not one school's roster, and it is not the tracked names.

The quality line prints every hood (`scripts/buildSchoolsSlice.js:85–101`). Twenty-one of twenty-two indexes moved against C117. The steep end is about a tenth: West Oakland 7.92 → 7.82, Fruitvale 7.2 → 7.11, Grand Lake 7.09 → 7, Uptown 7.03 → 6.94, Downtown 7.2 → 7.12, Jack London 7.3 → 7.22. East Oakland, one of the three hoods the program names, moved less: 6.57 → 6.53. Three hoods rose: Lake Merritt 8.04 → 8.08, Baylight District 8.33 → 8.36, Brooklyn 8.22 → 8.24. Piedmont Ave's index held at 8.3, which is why that line has no "was." The rest of Piedmont Ave's row did not hold. Graduation 91.69 → 91.67, college-ready 68.53 → 68.43, teacher quality 8.2 → 8.22, students 256 → 259. Across the table, graduation moved in 20 hoods, college-ready in all 22, teacher quality in all 22. Funding did not move in any hood. The printed fact shows only the index against last cycle. Graduation, college-ready, and teacher quality moved and the line does not say so.

The header on `scripts/buildSchoolsSlice.js:6–10` still says the quality table is static backfill and that the fact should say so when nothing moved. That comment is stale. `driftNeighborhoodEducation_` (`phase03-population/updateNeighborhoodDemographics.js:706–757`) moves quality, teacher quality, graduation, and college-ready from housing pressure, crime, funding against the median, and an initiative school effect. Funding on the row changes only when that initiative effect is above zero (`:750`). This cycle it was not. The log line in that function is `engine.192`.

The district card on the slice is "Oakland City Schools (Education), City-wide — 5,201 employees, growing 6.2% a year." The business row is average pay 74,000 and growth 6.21 (`output/beats/Business_Ledger.jsonl`, BIZ-00016). The fact prints the headcount and the rate. It does not print the pay (`scripts/buildSchoolsSlice.js:107–108`).

**The program is the tracker row, and the tracker has no applicant count.** INIT-007, Oakland Youth Apprenticeship Pipeline. Type program, status passed, phase stalled. Budget $12.5M, BudgetTotal 12500000, BudgetRemaining 12500000, LastDisburseCycle empty. Affected neighborhoods West Oakland, East Oakland, Fruitvale. BizID BIZ-00098. Consequences: announced C73 as part of the Baylight package, and not a standalone council vote. Notes: 3 tracks, 8 trades, 400+ Baylight placements by Year 3, and the Oakland City Schools MOU (C76), the college-district MOU (C78), the budget allocation (C80), and the A's commitment (C83) grouped as unverified. Milestones: C107 town hall and intake operational; C113 first cohort placement report published; C114–C115 gap analysis directed, with West Oakland and Fruitvale review; C116 recorded stalled pending that publication; C117 the same; C118 the publishing office unresolved and the two neighborhood submissions still required. Next action is to confirm the publishing office and publish the gap analysis with owners, dates, and the next checkpoint. NextActionCycle 119. LastWorkCycle 118. The row does not carry a vote tally, an application count, a placement count, or a screened-out count.

Two other lines name the same program and do not match the tracker. The slice's program row is "Oakland Youth Apprenticeship Pipeline (economic), Baylight District, since C86." The business row BIZ-00098 is Downtown, Workforce Development, 11 employees, average pay 0, revenue 12,657,404, growth 7.57. The schools-business filter does not pick that row up (`scripts/buildSchoolsSlice.js:104`). This note leaves the three lines as three lines.

**The colour lines lead, and those people were not asked.** Same glue as business and health (`scripts/seedRecord.js:26`, `:60–66`, `:81–95`). The schools route keeps a seed whose reason matches school, youth, apprentice, student, tutoring, or classroom. Seed `5fcd368b` is the lead fact: the pipeline is stalled, with ongoing workforce effects in West Oakland, East Oakland, and Fruitvale, then "Citizens on this seed." Those four are first among the people the seat can call. Terrence Wussin, security guard, Jack London, stayed at Adams & Daughters Antiques with Blair Patel. John Ellis, A's pitcher, Laurel, left a covered dish for Rosalind Young. Jerome Jessup, record shop owner, Uptown, drilled with Rose Delgado at the Fruitvale Summer Speed Series. Yael Bauer, pastor, Piedmont Ave, played catch with Xiu Cello. None of them was interviewed. None of those weeks is an application.

**Each interview was a title, one week line, and a question the row cannot answer.** The limits say never invent a named person, a count, or a public event. The quotes did. Fact ids on the landed quotes are empty.

Karem Asante (POP-00739), youth counselor, West Oakland, age 34. His C118 line, and the only one in this log, is a minor disagreement with someone he knows. Known facts: that profile, and the calendar (Y3C14, Spring, holiday none). The question asks whether a West Oakland student raised the pipeline, an application, or a trade pathway, and what he told them. The quote says the pipeline has not come up, then supplies flyers around the center, a teenager called Marcus who is not his real name, carpentry hands, lights out, Friday, and a mom.

Rick Walker (POP-00198), K-8 teacher and former line cook, Fruitvale, age 59. The packet's week is turning the game off early. His log also has, the same cycle, a quiet pride and catch with Rico Valez (POP-00632). Those two lines were not handed to him. Known facts: the profile and the calendar. The question asks what Fruitvale families say about trades or Baylight jobs, and whether anyone in his classroom applied or was placed. The quote says not one, then supplies 314 kids, thirty years, a pickup line, empty lots on International, a seventh grader who fixes motors, and a fifth grader who draws buildings. Fruitvale's table count is 426 students. 314 is not that count, and it was not in his packet.

Marcus Whitfield (POP-00532), youth basketball coach, Fruitvale, age 34. His packet is the one that carried a program: "Eastside Hoopers Coalition (youth-sports), East Oakland — founded by Marcus Whitfield, since C101" (PRG-005), plus the profile and the calendar. His week on that profile is a long dinner. The same cycle he also skipped the Saturday market, overheard coworkers, and noticed new streetlights. Those were not in the packet. The question asks whether the young people he coaches know the pipeline, and whether a player or older sibling went through intake. The quote says they know it, then supplies a point guard named Darnell, nineteen, intake, and six months. The coalition is real and was handed to him. Darnell is not on the row.

Lo Thoop (POP-00667), creative writing teacher, Jack London, age 68. The packet's week is staying after school with Theo Park to finish the project due in the morning. That sentence shape is on 80 C118 life rows. Theo Park's own row (POP-00038) says it back: he stayed after school with Lo Thoop. Theo Park is Communications Director at City of Oakland Municipal Government (BIZ-00017), active. He is not a teacher and not a student. Lo's log has a line that is his job and is not the shared sentence: he was asked to run the morning meeting at Oakland City Schools while the lead was out. One row in this dump. It was not in his known facts. The question asks what makes a school-to-work program reach students, and what happens when the paperwork stalls. The quote sets the scene at the Green & Gold, claims thirty years, and turns the after-school line into an old writing workshop about port layoffs and a six-week funding stall.

The other district staff on the slice were not asked. Their weeks are also one line, and several of those lines are not a classroom: Simone Adesanya, principal, Rockridge, age 56, the bullpen order at the barbershop; Lee Coo, school psychologist, Piedmont Ave, age 45, sorting a box; Rico Fister, high school science teacher, Rockridge, age 69; Lila Bennington, elementary teacher, Fruitvale, age 53, the fence at the Fruitvale Summer Speed Series with Bodhi Davis; Isabel Lopes, ESL teacher, Fruitvale, age 42; Kaila Jordache, GED instructor, Piedmont Ave, age 42, catch with Howard Travis; Winston Clarke, retired teacher, Laurel, age 65; Ripley Court, STEM coordinator, Rockridge, age 46; Maya Torres-Dillon, science teacher, Piedmont Ave, age 32, a school assembly beside Benji Dillon; Imogen Soto, after-school director, Uptown, age 39; Mei Wong, after-school aide, Rockridge, age 42, the infield fly rule with Aaron Whitfield.

**The students on the slice have a school line, and they were not asked.** Cap 10 (`scripts/buildSchoolsSlice.js:157`). Santiago Carter, 7, Downtown, stayed after school with Derlik Green — the same sentence shape as Lo's, on a child. Sadie Williams, 8, Chinatown, Kwame Jumper, 17, Downtown, and Camila Brooks, 17, Jack London, share the assembly sentence (18 C118 rows carry it). Jun Leu, 12, Temescal, wore new cleats to school with no practice. Mariana Kapoor, 11, Chinatown, started a club at recess. Santiago Shelton, 11, Lake Merritt, Theo Rahimi, 12, Eastlake, and Chris Foster, 5, Uptown, share the after-school room. A sentence shared across the field stays a field sentence. The named other person on a row is that row's person. The sentence is not a private classroom the beat discovered.

`schoolHooks` (`scripts/buildSchoolsSlice.js:45–57`) is defined and has no caller. The slice returns `hooks: []` (`:170`), and the C118 artifact's hook list is empty. Youth_Events is not read. The file header says that tab's last row is C102.

**The superintendent is an office ask, the same class as the health and transit desks.** Rosalind Achterberg (POP-01183), Superintendent of Schools, office SUPT-SCHOOLS, inside the angle wake (`ask_worker`). She is not one of the four interviews. The question asks her for the district's role, a pathway count from the three named hoods, and whether her sheet shows the index falling about a tenth in those six hoods. Her reply restates the tracker, declines a count, and says her sheet does not record movement and holds current standings only. The schools slice does record the prior index, on 21 hoods. The current standings she names match the slice. The "no prior-cycle sheet" sentence does not. This note does not treat her reply as an interview and does not carry a pathway count the tracker does not have.

The article prints two claims this tracker row does not carry: a 9-0 council passage in C98 coverage, and a C101 fill report of 86 applied, 31 placed, 40 still in intake, 15 screened out. The row's own consequences line says it was not a standalone council vote. C113 says a placement report was published and gives no figures. The article also says Walker's C111 life-history entry is the pipeline flyer. The flyer sentence ("read the flyer for the Oakland Youth Apprenticeship Pipeline and wondered who was actually going to get those spots") is a shared library line, `auth:library-s325`, source civic news, 40 rows at C117 and 40 at C118. None of them is POP-00198. His rows in this log are C117 and C118, and none is that sentence. Reading the flyer is not an application.

The culture desk asked Rick Walker, Marcus Whitfield, and Karem Asante the same cycle (`culture_c118_ines-sorensen_packet-v2_story.md`). That is Ines Sorensen's piece. Walker's quote there is a different quote. This note does not merge the two.

## Not applicable / hazard

- Do not invent a student, an applicant, or a headcount. The tracker has no intake count. Fruitvale's 426 is the hood table. Rick's 314 was not in his packet. The ten named students are the tracked people with a school line, cap 10, not the hood's enrollment. The ledger is the tracked slice of the city.
- Do not ask the interview to supply a child, a placement, or a bar. Karem's week is a disagreement. Rick's handed week is a game turned off. Marcus's handed week is a dinner, and the coalition he founded was already on his packet. Lo's job line this cycle is the morning meeting. The Green & Gold, the thirty years, Darnell, the unnamed Marcus, International, and the six-week stall are not in the packets.
- Do not assign the flyer to Rick Walker. It is a shared civic-perception line. It is not evidence someone applied.
- Do not read the slice header as the quality table being static. Twenty-one indexes moved. Funding held this cycle because the drift changes it only when an initiative school effect is above zero. Graduation, college-ready, and teacher quality moved, and the printed line omits those deltas. Piedmont Ave's missing "was" is the index holding at 8.3, not the whole row holding.
- Do not reconcile the program's three origin lines. Tracker: announced C73, West Oakland, East Oakland, Fruitvale. Program row: Baylight District, since C86. Business row: Downtown, 11 employees. The article's 9-0 and the 86/31/40/15 are not this tracker row.
- Do not treat Achterberg's angle-wake reply as an interview. Do not carry her "the sheet does not record movement." The slice has the prior index. Do not carry a pathway count.
- Do not merge Ines Sorensen's culture piece with Angela's. Same cycle, same three staff, a different quote.
- The four quotes landed. Do not copy the health desk's page-write failure onto this one.
- A sentence shared by the field stays a field sentence. The stayed-after line is on 80 C118 rows. The assembly line is on 18.
- `buildSchoolsSlice.js`, `seedRecord.js`, `cron-desk-run.js`, and `buildCivicDomainSlice.js` are scripts. `driftNeighborhoodEducation_` is engine substrate. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put that hood's enrollment move and the index that moved, and the student's own week, on the teacher whose job is that district, and put that teacher's own week on them too. Keep the pipeline as the tracker states it: stalled, the milestones unverified, no published gap analysis, nothing of the $12.5M recorded as paid out, checkpoint next cycle. Keep the program he founded on the coach. Do not ask the interview to supply an applicant, a headcount, or a child the roster does not name.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 school table and a stalled pipeline against four district staff handed a title and one week line.
