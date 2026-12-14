---
title: grok review — school system, what is wired and the public/private path
created: 2026-12-10
updated: 2026-12-10
type: research
verdict: watch
tags: [engine, education, civic, research]
sources:
  - grok lane, read-only review (moved here from docs/for-claude-review/ 2026-12-10)
  - research-build check at the line 2026-12-10 (Sonnet checker per claim; rb re-opened the corrections and the load-bearing lines)
pointers:
  - "[[index]] — registered"
---

## Builder rulings (2026-12-10, verbatim)

- The child's score: **"Child gets own score"** — the hood keeps its school table; each child carries their own path score.
- Public / private: "my idea is that the world has a public system and a private system, if some specific school names branch off so be it,  but for ease on the system its essestially those 2 paths, public is a city expense, private is a citizen expense, the city and citizen expense is a scale like home values in a hood. so a family would need more money to have kids in a affluent hood, but also the affluent hood scores the school quality higher, more likely to go to college, get better jobs,"

## Checked at the line (research-build, 2026-12-10)

38 claims: 34 held, 4 corrected. No finding fixed or tracked except civic.43 (board held for this review). rb re-opened: credentialBand_ (utilities/citizenMemory.js:515), the jobReferencePay_ hire calls (runCareerEngine.js:1995, :2063), educationCareerEngine.js:40-43, lib/citizenDerivation.js:232.

| # | grok claim | Verdict | Evidence |
|---|---|---|---|
| — | Hood school table drift, funding bands, Students stock, crisis hooks, birthday draw, later graduation, stage restamp, hire / promotion / layoff, savings, courtship, displacement, board, media surfaces, no tuition (claims 1-16, 18, 20-24, 26-32, 34-38) | held | checker table, cited lines within 1-2 of grok's |
| 2 | Quality moves ≤ 0.1 a Cycle | held, understated — a fifth term `cfg.pull*(fundingLevel-q)` can exceed 0.1 | updateNeighborhoodDemographics.js fn :706 |
| 5 | Funding values are seed bands | held except Rockridge 15000 (not in the seed list; source unverified) | backfillNeighborhoodEducation.js:53-57 |
| 16 | Blank adult rolls 85/10/5 | held, narrower — ages 22+; 18-21 roll 80 diploma / 20 dropout | educationCareerEngine.js:241-308 |
| 17 | A child stage scores 0 on all three ordinals | **corrected** — `credentialBand_` maps 'high school' to −1 | utilities/citizenMemory.js:515 |
| 19 | 32 district staff "tracked on the roster dump" | held, stale source — Employment_Roster is a March copy; the ledger snapshot agrees (32 Active + 4 Retired on BIZ-00016) | output/simulation_ledger_snapshot.jsonl |
| 25 | "Credential does not move the paycheck until something else happens" | **corrected, wider** — the credential prices pay at hire, unpriced fill, out-of-sector floor and intake | runCareerEngine.js:1995, :2063; generationalWealthEngine.js:682, :842; processAdvancementIntake.js:974, :1047, :1208 |
| 33 | Doctorate's only writer is the blank-cell MED flag | **corrected** — intake mints draw EducationLevel by frequency and can draw doctorate | lib/citizenDerivation.js:232-270 |

**New (checker):** `updateMinorSchoolQuality_` has no GAME-clock skip (a player-minor with a household gets a stamp; educationCareerEngine.js:678-724); Angela's slice lists Employment_Roster in `tabs` (buildSchoolsSlice.js:27) — **not stale**: that dump is built from Simulation_Ledger.EmployerBizId (dumpBeatTabs.js:109-110; corrected by the engine.396 plan 2026-12-10); the comment at educationCareerEngine.js:668-677 (backfill at quality ≥ 7) is stale after drift; district leaders on hs-diploma (engine.144: education is a cause, not a door).

# School system — what is wired, and the public/private path

**What this addresses:** the school system is half built. Hoods carry a school table. A child does not attend a school. The builder wants one type that runs from kindergarten through a master's, split into Oakland public (free) and Oakland private (a price per level), with a finished private path scoring school quality 10 and a child who does not finish K–8 scoring 1, and that score playing into the job.

**Verdict:** watch — this file is the map civic.43 asked for. It is not a plan and it is not a build. A plan starts when the builder rules the open calls in §6. Trigger: he names the price, whether quality 1 is allowed in a prosperity city, and whether the child's school-quality cell stops being a copy of the hood.

**Ignited plans:** none new. The waiting row is civic.43 (`docs/plans/2026-10-04-school-board.md`). Do not seat the board from this file.

Read-only. No sheet, no cycle, no wiring-card model call. Callers were grepped. Beats numbers are the files on disk stamped LastUpdated 119.

**Builder's words (2026-12-10):** "create a universal type system, oakland public and oakland private, k - masters, public will be free, private will cost per, private from k-masters would be school quality 10, not finishing k-8 would be school quality 1, this would play into the job quality." Also: deepen it, fix and add code, chase misaligned code, and see how the media covers it and how the world consumes it.

**Builder's words (2026-10-07), already on civic.43:** "the school system is half built, we track school data per hood but no schools in those hoods… all teachers can work for a Oakland School System, but the added work would likely have to incorporate a school to align with the school grades simulation ledger uses… deep review on data the media can connect and the engine can use to determine outcomes."

## 1. Four mechanisms, not one system

### 1.1 The hood table is a weather system

`Neighborhood_Demographics` carries five education columns: `SchoolQualityIndex`, `GraduationRate`, `CollegeReadinessRate`, `TeacherQuality`, `Funding`. Phase 3 loads them in `getNeighborhoodDemographics_` (`utilities/ensureNeighborhoodDemographics.js:153-178`) and `driftNeighborhoodEducation_` moves them before the write (`phase03-population/updateNeighborhoodDemographics.js:323`, function at `:706-757`).

The move is deterministic. Quality and teacher quality step at most `schoolDriftStep` (0.1) from four causes against the city middle: housing pressure, crime, funding, and a delivering education initiative (`:736-745`). Graduation lags quality toward `50 + 5q`. College readiness lags toward `12q − 32`. Funding moves only while an initiative is delivering in that hood (`schoolFundingInitiativePct`, 2% a cycle) (`:750`, dials in `phase01-config/engine94SheetContract.js:248-251`). Bounds: quality and teacher 1–10, graduation 40–99, readiness 20–95.

On the C119 beats dump, 22 hoods, none of those bounds are doing work. Quality runs from 6.16 (Temescal) to 8.39 (Baylight District). Graduation runs from 83.02 to 93.21. Five hoods are at or above 8: Lake Merritt 8.11, Brooklyn 8.26, Piedmont Ave 8.28, Rockridge 8.29, Baylight District 8.39. Funding is six round figures (11000, 11500, 12000, 13000, 14500, 15000), the seed bands, because nothing has been delivering an education initiative into them. Student stock runs from 59 (Lake Merritt) to 491 (East Oakland).

`Students` is not the ledger's children and not a school's enrollment. Each cycle there is a 1-in-10 chance one student in a hood becomes an adult, and a smaller chance of a birth (`updateNeighborhoodDemographics.js:294-314`). Angela's slice prints a change in that stock as "Enrollment moved" (`scripts/buildSchoolsSlice.js:79-83`).

The crisis hooks watch this table, not a child. Quality under 3 raises `SCHOOL_QUALITY_CRISIS`. Graduation under 65 raises `DROPOUT_WAVE`. They fire on a crossing, or every 8th cycle while the hood stays under (`educationCareerEngine.js:1404-1466`). The comment at `:668-677` says both are off-canon in this prosperity city and must not be fed by lowering the numbers. The C119 dump is entirely above both bars.

An education initiative's repair target is this table. `schoolQuality` on `S.initiativeNeighborhoodEffects` is an input to the drift (`lib/initiativePhaseContract.js:240-244`). The Phase-2 bus is no longer cleared before Phase 3 (engine.250; `phase05-citizens/applyBusinessDynamics.test.js:288` asserts the empty-assignment is gone). I did not re-walk every write in `applyCityDynamics.js`.

### 1.2 The child' s school quality is a copy of the hood

`Simulation_Ledger.SchoolQuality` is a number. For a minor under 18 who has a household, `updateMinorSchoolQuality_` (`educationCareerEngine.js:678-724`) writes the hood's `SchoolQualityIndex` onto the child every cycle. A heritage line at Established or above adds 1, capped at 10 (`:718-719`). Adults are not restamped. A minor with no household is skipped (`:715`), so they reach 18 with a blank or a leftover.

That number is then used twice, and only twice:

- At the 18th birthday, `settleAdulthood_` (`:1231-1262`) adds 2 if it is at least 8, and 1 if it is at least 6. Household income adds 2 at or above $140k and 1 at or above $60k. The better parent's `eduRank_` adds 0, 1, or 2. Heritage adds 1 or 2. A random 0 to 1.5 is added upward. Total at least 5 is the rich start (credential `bachelors`, roles such as lab assistant and paralegal, income $55k–$72k). At least 2 is solid (`some-college`, $38k–$52k). Below that is rough (`hs-diploma`, or a 15% chance of `hs-dropout`, $28k–$36k) (`ADULT_START_BANDS` at `:738-761`, the dropout coin at `:1265`).
- Later, if the adult credential is still `hs-diploma`, `graduationCredential_` (`phase04-events/generationalEventsEngine.js:1016-1024`) writes `bachelors` when the frozen number is at least 8, otherwise `associates`. A trade field (`Trades`, `Construction & Baylight`, `Port & Labor`, `Transit & Infrastructure`) writes `trade-cert` instead and ignores the number.

A rich-band 18-year-old is already `bachelors`. The later graduation (age 22–28, `AGE_RANGES.GRADUATION` at `generationalEventsEngine.js:79`) follows the ladder `bachelors → masters` and never reads school quality (`GRADUATION_LADDER_` at `:999-1005`). `masters` and `doctorate` keep their cell. The ladder never writes `doctorate`.

So school quality 1 and school quality 5.9 add the same 0 at 18. School quality 10 adds 2. That 2 can change the starting band. It does not have to. After the birthday, the number sits on the row and the job does not read it.

### 1.3 The credential is a second, older type

`EducationLevel` holds two vocabularies in one cell (`educationCareerEngine.js:72-87`, ledger doc `docs/SIMULATION_LEDGER.md` column AF):

- Under 18, restamped from age every cycle (`deriveMinorEducationStage_` `:328-354`, `schoolStageForAge_` `:104-111`): under 5 `Pre-K`, 5–10 `Elementary`, 11–13 `Middle School`, 14–17 `High School`. A 16-year-old cannot be in elementary. There is no "did not finish."
- From 18, a credential, written by the birthday settlement and by `[Graduation]`: `hs-dropout`, `hs-diploma`, `some-college`, `associates`, `trade-cert`, `bachelors`, `masters`, `doctorate`.

`deriveEducationLevels_` (`:241-308`) fills a blank cell only. A blank adult still rolls 85% diploma, 10% some-college, 5% dropout. A `MED` flag writes `doctorate`. A `UNI` flag, or the word Graduation in the life history, writes `bachelors`. That is a side door, not the path.

Three different ordinals read the same cell:

| Reader | Scale | What associates / trade-cert score | What a child stage scores |
|---|---|---|---|
| `eduRank_` (`educationCareerEngine.js:1125-1129`) | 0–2 | 0, same as a dropout | 0 |
| `credentialRank_` (`:1138-1147`) | 0–6 | 3 | 0 |
| `credentialBand_` (`utilities/citizenMemory.js:513-525`) | −2 to +2 | 0, same as some-college | 0 (no key) |

`eduRank_` is the parent's gift at the 18th birthday. `credentialRank_` is the job. `credentialBand_` is the last contested opening. They disagree on an associate's degree.

### 1.4 The places

Canon (`docs/canon/INSTITUTIONS.md:74-94`): Oakland City Schools (`BIZ-00016`) is the K–12 public district, city-wide. Oakland Community College District (`BIZ-00035`) is city-wide. Oakland City College — Laurel Campus (`BIZ-00284`) is the one named college campus. The section still says no K–12 campus exists, so youth copy says "an Oakland City Schools high school in [neighborhood]." Real school names (Oakland Tech, Skyline, McClymonds, Mills, Holy Names) stay contaminants. UC Berkeley is an out-of-city credential mention, never an actor.

The business dump at the same stamp also holds places the education section does not name. The builder approved them as hood businesses on 2026-10-21 (`docs/plans/2026-10-10-engine-214-mood-per-hood.md:226-240`):

| Business | Sector | Hood | Stated staff | Tracked on the roster dump |
|---|---|---|---|---|
| Oakland City Schools `BIZ-00016` | Education | City-wide | 5201 | 32 (principals, teachers, aides, a retired teacher still Active) |
| Oakland Community College District `BIZ-00035` | Education | City-wide | 1800 | 0 |
| Oakland City College — Laurel Campus `BIZ-00284` | Education | Laurel | 15 | 0 |
| Hillside Preparatory `BIZ-00226` | Private School | Rockridge | 15 | 0 |
| Harrison Street Chinese School `BIZ-00207` | Education | Chinatown | 15 | 0 |
| Early Shift Childcare `BIZ-00261` | Preschool & Early Education | San Antonio | 15 | 0 |
| MacArthur Tutoring Center `BIZ-00279` | Tutoring | Laurel | 15 | 0 |
| Laurel Music School `BIZ-00281` | Music School | Laurel | 9 | 0 |

No engine function reads `Sector === "Private School"`. No citizen column points at a school. Hillside is a workplace with a headcount and no tracked teacher and no enrolled child. Grep of `phase*/**/*.js` finds the name nowhere.

Youth school-wide events use six invented high-school phrases in West Oakland, Temescal, Laurel, Fruitvale, East Oakland, and Lake Merritt (`runYouthEngine.js:85-93`). They are not business rows. Graduation month and homecoming month can emit "graduation ceremony at an Oakland City Schools high school in Temescal" (`:856-914`). The other sixteen hoods never host one. Hillside never hosts one.

`getSchoolLevel_` (`:929-935`) maps 5–10 elementary, 11–13 middle, 14–17 high, 18–22 college, and anything else, including under 5, to elementary. The texture pass that writes a minor's week stops at 17 (`:515`). The capped event pass runs to 22 (`YOUTH_EVENT_LIMITS.MAX_AGE` at `:44`). College is a rare event, not a year in school. A GAME-clock citizen is skipped entirely (`getNamedYouth_` `:715-717`, builder 2026-11-20). Sports rows also skip the age restamp and the 18th-birthday draw.

## 2. How the job uses school, and how it does not

There is no job-quality column.

The paycheck formula is `jobReferencePay_` (`phase05-citizens/generationalWealthEngine.js:1006-1036`). Position inside the job's pay band is mostly years. The credential adds or subtracts 0.05 of the band per rank against what that field expects (`PAY_EXPECTED_CREDENTIAL_` at `:958-963`: professional, healthcare, tech, education, and the 2041 field expect 4, a bachelor's; trades and construction expect 3; port, small business, and food expect 1). Drive, tier, and the employer's growth move it too. School quality is not an input. A student or a retired person gets no reference pay.

That formula raises self-employed and off-ledger workers who sit under it (`applyUntrackedJobReference_` `:1049-1079`). A tracked employee's credential does not move the paycheck until something else happens.

Two employer events use `credentialRank_` as a tie-break, never a gate (`runCareerEngine.js:137-151`):

- A promotion goes to whoever has waited longest, then the higher credential, then the lower earner (`promotionOrder_` `:169-182`). The life line says the credential counted only when the wait was equal (`:667-672`).
- A hire into an opening takes the poorest $10k band first, then the higher credential (`hireSlotOrder_` `:185-201`). The last opening, when two people share a need, is a two-term contest: drive and `credentialBand_` (`:1943-1944`). Rank 0 is still eligible. That was the ruling on engine.144: education is a cause, not a door.

A layoff ignores education. The victim is the lowest career level, then the lowest income (`:676-683`).

The other consumers of the credential, none of which read school quality:

- Savings yield is 1.1 for `bachelors` and 1.2 for `masters` or `doctorate`, and 1.0 for everyone else (`generationalWealthEngine.js:244`). An associate's saves like a dropout.
- Courtship fitness adds 0.15 for master's or doctorate and 0.08 for a bachelor's (`bondEngine.js:2292-2301`). Associates, trade certificates, and school quality add nothing.
- Displacement risk adds a "no college" weight for `hs-dropout`, `hs-diploma`, and `none` (`migrationTrackingEngine.js:277-279`).

The file header on the education engine still says education does not touch income (`educationCareerEngine.js:40-43`, `:201-205`). That is true inside that file. The paycheck formula lives in the wealth engine and does touch income, for the untracked and the self-employed, by credential rank.

What the builder's 10 and 1 would do if they were written into today's `SchoolQuality` cell:

- At 18, 10 adds 2 and 1 adds 0. Same as today's "at least 8" versus "under 6." A household at $140k already adds 2. The school term can lose to the household.
- A private path that also arrived as `masters` would then sit one rank above a bachelor's field (plus 0.05 of the band) and two ranks above in a hire tie. A K–8 non-finisher who arrived as `hs-dropout` would sit four ranks under a bachelor's field (minus 0.20 of the band, before the clamp). That spread is the credential's, and it already exists. School quality would have done its only work at the birthday.
- If the private path is written `bachelors` at 18 the way the rich band already is, the later graduation promotes it to `masters` without ever looking at the 10.

Putting 1 and 10 into the paycheck as their own term would be a new coefficient. None exists. The size is the builder's.

## 3. Misaligned code

Each is input → wrong output. None of these is a reason to lower a hood's index or to seat the board.

1. **The child's school is the hood.** A Rockridge minor and a Temescal minor differ because the hood table differs (8.29 vs 6.16 on this dump), plus heritage. Hillside Preparatory, sitting in Rockridge, changes neither child. Input: any schooled minor. Output: `SchoolQuality` equals the hood index. `updateMinorSchoolQuality_` `:716-720`.

2. **K–8 cannot be failed.** Age restamps the stage every cycle. Input: a 14-year-old. Output: `High School`, whatever the previous cell said. `schoolStageForAge_` `:104-111`. The only dropout is a 15% coin inside the rough band at 18, or a fill of a blank adult. Neither is "did not finish K–8."

3. **A bachelor's can be awarded at 18 with no college years.** Input: settlement total at least 5. Output: `EducationLevel = bachelors` the week they turn 18 (`:1265`). The ceremony that sounds like college is a later dice, ages 22–28, base chance half a percent (`checkGraduation_` `:1052-1063`).

4. **School quality decides the college credential only for someone still holding a diploma.** Input: `bachelors` plus school quality 1. Output: the next graduation writes `masters`. Input: a trade field plus school quality 10. Output: `trade-cert`. `graduationCredential_` `:1016-1024`.

5. **An associate's is invisible to the parent's gift and to courtship, and visible to the paycheck.** Input: parent `EducationLevel = associates`. Output: `eduRank_` returns 0, so the child gets nothing from that parent at 18 (`:1125-1129`). The same word returns 3 from `credentialRank_` and moves a hire and a paycheck.

6. **`doctorate` is readable and almost unwritable.** The ladder returns null for `masters` (`generationalEventsEngine.js:1004`). A doctorate still scores 6 on the job rank and 1.2 on savings. The writer is the blank-cell `MED` flag (`educationCareerEngine.js:284-285`).

7. **Six high schools that are not places, and one private school that is not a school.** Youth events name campuses that are not on `Business_Ledger` (`runYouthEngine.js:85-93`). Hillside is on `Business_Ledger` and is named by no youth event and no enrollment.

8. **College texture stops at 17 while college events run to 22.** A 19-year-old can draw a capped youth event (`MAX_AGE` 22) and cannot draw the weekly texture line (`runYouthEngine.js:515`). `getSchoolLevel_` also labels ages under 5 as elementary (`:935`).

9. **The board code is ahead of the schools.** Education initiatives are voted by `BOARD-OUSD-*` rows, 4 of 7, and if none are seated the initiative waits (`docs/plans/2026-10-04-school-board.md` Task 3, bench-proven). The canon name is Oakland City Schools. The builder already said the office id should move off "Oakland Unified" before anyone is seated, and that seating waits on this review. No seats are on the office ledger as of that plan's last line.

10. **The education-engine header and the paycheck disagree.** A reader of `educationCareerEngine.js:40-43` will say education does not touch income. `jobReferencePay_` does, by credential, for workers with no tracked employer.

11. **"Enrollment" in the paper is the hood's student stock.** Input: the dice at `updateNeighborhoodDemographics.js:295` turns one student into an adult. Output: Angela's fact line says enrollment moved (`buildSchoolsSlice.js:81`).

12. **Athletes have no school life, on purpose.** A GAME-clock row is not restamped, not given youth lines, and not settled at 18. A universal K–masters type that forgets this will put a midterm on a player. Builder, 2026-11-20, engine.353.

## 4. How the media covers it

Angela Reyes is the schools seat. Her slice (`scripts/buildSchoolsSlice.js`) reads the hood table, education-ish businesses, active youth programs, education and youth initiatives, the district's tracked staff (round-robin, cap 15), and life-history lines that look like school. She prints all 22 hoods in name order, with the change since the previous cycle when one exists. She cannot print the school a child attends, because no cell holds it. She can print "Hillside Preparatory (Private School), Rockridge — 15 employees" as a business card, the same way she prints the district. The C118 slice did (`output/slices/c118/angela-reyes.md`).

Her bag (`docs/media/ANGELA_EDUCATION_BAG.md`) says schools and programs come from the packet, never a borrowed campus, and no invented test scores. The youth engine's six generic high-school names are exactly that rule. They are also the reason a story cannot follow one school across a year.

The civic desk does not have a seated board to cover. Task 4 of civic.43 (one line each for Angela and Carmen) is still waiting on the seats.

Other surfaces, and what they drop:

- Discord neighborhood lookup prints quality, graduation, and college-ready. It does not print teacher quality or funding (`lib/discordLookups.js:195`, the sentence at `:396`).
- The dashboard citizen payload sends `EducationLevel` and does not send `SchoolQuality` (`dashboard/server.js:832`, `:2191`).
- World-view has no school. Laurel's line is houses and the words "schools, small commercial, ordinary streets" (`world-view/hoods.js:32`).
- Culture seeds already attach Hillside as a Rockridge business on community seeds (`output/beats/Story_Seed_Deck.jsonl`, cycles 116). That is a storefront in the scene, not a child enrolled.
- Canned city events include "test score spike", "school-board dispute", "field trip mishap", "teacher highlight" (`phase04-events/worldEventsEngine.js:108`). They are not read off the hood table or off Hillside.
- Story hooks can angle a student-stock shift at an education desk (`phase07-evening-media/storyHook.js`, the education domain map). The shift is the same stock Angela calls enrollment.

The paper can already say how a hood's schools moved this cycle, who on the district payroll had a week, and that a private school and a Chinese school and a childcare and a tutoring room exist as employers. It cannot say who goes there, what a family pays, or whether a child finished the grade.

## 5. How the world consumes it

A tracked child's week is a texture line ("turned the walk home from school into an expedition" and the rest of `YOUTH_TEXTURE_POOLS` in `runYouthEngine.js`). The line has a hood and an age. It does not have a school id, a sector, or a bill.

A household does not pay for school. Nothing in the money loop is tuition. The shocks that do take money are a court fine, a ticket, and property tax (`docs/SIMULATION_LEDGER.md` on `DebtLevel` / `NetWorth`). Public-is-free, today, is "no event," not a priced zero.

A neighborhood consumes the hood table. Housing pressure and crime pull quality down relative to the city's middle. An education initiative is the only thing that raises funding, and funding is what quality is slowly pulled toward. That is the public system the city government can already steer. It steers a hood, not a campus. With no board seated, an education initiative does not get a vote (`civic.43` Task 3: delayed, never sent to the council).

A business consumes school only as a sector. Education businesses drift like other businesses (the education class middle and volume dials live in `applyBusinessDynamics.js`). Hillside's growth on this dump is 1.35%. That number is the firm's year, not a student's.

An adult consumes the credential, not the school. The job, the savings yield, the courtship pace, and the displacement risk all read `EducationLevel`. The school they supposedly attended is a frozen number from the week they were 17, and only the birthday draw and one rung of the graduation ladder ever looked at it.

The untracked city consumes the student stock. Those hundreds per hood are the people the ledger does not hold. The ledger is the tracked slice. A story that treats Fruitvale's 426 students as 426 ledger children is reading the wrong table.

## 6. Open calls before any code

These are the builder's. The map assumes nothing about them.

1. **Does `SchoolQuality` stay the hood's number?** Today the media's table and the child's cell are the same fact, copied. A private path at 10 and a K–8 miss at 1 are a different fact. Writing them into the same cell deletes the hood off the child, and the hood is what the paper prints. The clean split is: the hood index stays the public weather; the path score is written once, when the path ends, and the job reads that. Overloading the cell is the collision.

2. **What is "cost per"?** Per level crossed, per cycle, per year? The dollars are his. Public stays "no money event." A private bill has a home in the money loop next to a fine or the tax, as a household event with a cause. No price belongs in code until he says the number. Hillside's books (`Annual_Revenue` about $1.2 million, 15 staff, average pay $62,000) are a workplace, not a tuition schedule.

3. **Can a child fail K–8 in this city?** The prosperity rule forbids pushing a hood under quality 3 to manufacture a crisis. A person at quality 1 needs a cause of their own (a year missed, a leave, a choice), or it is invented struggle under a new name. Age-stamping makes failure impossible until that rule is changed on purpose.

4. **Where does a master's happen?** Laurel campus is the community college. Hillside is one K–12 private school in Rockridge. There is no university in the city. UC Berkeley is outside and not an actor. A K–masters path with no master's place will keep awarding the degree the way the ladder does now: a dice between 22 and 28, no campus.

5. **Is private one school or a type?** Hillside already exists, builder-approved, with no students. Harrison Street Chinese School, Early Shift Childcare, the tutoring center, and the music school are the same shape: a place the paper can name and a child cannot attend. A universal private type can start by enrolling into Hillside, or it can wait for him to name more campuses. New campuses do not reuse the real-world names INSTITUTIONS lists as contaminants.

6. **How hard does quality hit the job?** The credential already moves the paycheck by 0.05 of the band per rank, and breaks ties for promotions and hires, and never closes the door. School quality adds 0, 1, or 2 at the 18th birthday only. Making 1 versus 10 matter after the first job means a new term in `jobReferencePay_`, or writing a different credential. The weight is his. The standing rule is that the lowest rank still gets the job.

7. **The board stays seated-later.** civic.43 Tasks 1 and 3 are bench-proven. Task 2 was held for this review. The canon-name fix (`BOARD-OUSD` → the City Schools name) was agreed in principle and not done. Seating is a separate go, after a child has a school to govern.

8. **GAME-clock youth stay out.** Already ruled.

## 7. What a later plan can reuse

No new sheet is required to start. The pieces are:

- Sector and level words already live in `EDUCATION_LEVELS` and in business `Sector` (`Private School` is already a sector on one row). A child's pointer at a `BIZ-` id is the missing join. Public children can point at `BIZ-00016` until a public campus exists. That matches the 2026-10-07 line that teachers work for one system and the grades need a school behind them.
- The stage stops being a pure function of age only if a missed year is allowed to stick. That one change is what makes "did not finish K–8" a life. Until then, quality 1 has nowhere to come from except a birthday coin.
- The path score is written once, at the end of the path, and `jobReferencePay_` plus the birthday draw read it. The hood index keeps drifting for the paper and for initiatives. The two numbers stop being copies of each other.
- Public writes no money event. Private writes one household event when a level is crossed, amount from a dial he sets, collected by the existing shock path. Free is the absence of that event.
- The three ordinals fold toward `credentialRank_`, which the job already trusts. `eduRank_` treating an associate's as zero is the bug to fix when that code is touched, not a new scale.
- Angela's slice already prints the hood table and the school businesses. Giving her the child's school id and the household bill is the media join. She does not need a new desk. Discord and the dashboard are the two readers that drop the quality cell; they are small once the cell means something stable.
- The six phrase-schools in the youth engine are replaced by businesses, or they stay labeled as phrases and never get treated as campuses. They should not become a second list beside Hillside.
- The board vote, the initiative drift, and the crisis hooks stay. The hooks keep watching the hood, not the person. A person at 1 does not pull Temescal under 3.

## Changelog

- 2026-12-10 (grok) — Read-only map of the school wiring against the public/private K–masters type. Saved to the Claude inbox. No code, no rollout row.
