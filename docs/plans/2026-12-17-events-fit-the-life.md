---
title: Events Fit the Life They Land On Plan
created: 2026-12-17
updated: 2026-12-17
type: plan
tags: [engine, draft]
sources:
  - output/antigravity/2026-12-16-review-engine-feelings-vs-events.md — agy's audit (HOLD), the claim list
  - output/engine-sheet/2026-12-17-e413-vet/A-wake-side.md, B-citizens-events.md, C-phase45-engines.md, D-world-hooks.md, E-line-ledger.md — every claim checked against HEAD and the live sheets, 2026-12-17
  - output/engine-sheet/2026-12-16-forced-narrative/FINDINGS.md — the four-lane sweep the audit builds on
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.413"
---

# Events Fit the Life They Land On Plan

**Builder's words (2026-12-17):** "the engine data sets the world scene, the cron gives the event a human emotion so the events shouldn't force either of those . And your seeing from the examples events need to be weighted on the citizens data not just random , the ECL is a good place for Variety" · "we aren't trying to dumb down the sim to fit the legacy engines , we are trying to fix the code and untangle it" · "a lot of these engines where built before we had so much data , so the way it is now we can have vague color events but you can have very Gaga specific events , so when the crons are used in and interview they have specific memory of the citizens situation" · "it's not just about finding what agy got wrong but more how you're seeing the claim and what's all broken ... we can get this written up in. Way you can spawn out agents to apply this fix we settle on" · "you can argue a 3 year old wouldn't really have events , their dials would be moved based on their household , 3 year old couldn't be interviewed . Maybe wouldn't even wake" (floated, not ruled).

**Goal:** every event path reads the citizen it lands on (or the data behind the scene it states); nothing is cut to get there. One fix pattern per kind of break, settled on one example with him, then applied spot by spot.

**Rows:** engine.413 · **Owner:** engine-sheet

**Standing limits:** no pool is removed and no line reworded on this plan's authority. A fix pattern is built only after his yes on its picture. agy's dispositions (PURE REMOVAL / STRIP) are not adopted; its claims are the map. The lines approved word for word (12-12 pressure lines `b673b42ad`, the ten child lines, R1172, R938) keep their words; only who draws them is in question.

## The kinds of break

| Kind | What it is | Fix pattern (to settle with him, one picture each) |
|---|---|---|
| K1 | A draw that never looks at the citizen — or only ever reaches one slice of the city | the draw reads the citizen's own fields before it lands; color lines get a fit check; where the sim now holds the data, the spot becomes specific (named employer, named kin, own money) |
| K2 | A label that outruns the record — the event is real, what the citizen is told about it is not | the wake / hook text is built from the event's own record (cause, bond type, status), not from the tag alone |
| K3 | A scene stated without the data — a city or hood condition from a roll, a fixed rule or a stale authored row | the string fires only from a data reading that shows it, hood by hood; a row about a record (an initiative, a hood's trend) follows that record |
| K4 | Wiring that is dead, stale or disconnected — rolled and dropped, written and never read, read from the wrong place | per spot: connect it to its reader, or stop rolling it; never a silent drop |

## Broken spots

Evidence columns: **live** = seen on the live log or sheet 2026-12-17; **code** = reachable in code, not seen in C119–C120. Vet file + row in the last column.

### K1 — the draw never looks at the citizen

| # | Spot | What it ignores | Evidence | Source |
|---|---|---|---|---|
| 1.1 | `runRelationshipEngine.js` eligibility, `runNeighborhoodEngine.js` event loop, `generateGenericCitizenMicroEvent.js` (whole file) | BirthYear — no age read at all | live: age 0 "connected with new people as spring began", age 3 "squeezed onto a busier train", age 0 "appreciated the neighborhood's cultural vibrancy" | C rows P1; scratch minors read |
| 1.2 | Shared family moments written on the child's own row (`source:familyLife`, `auth:es-1125`) | the child's age; the moment is the adult's | live: age 0 "sat through the school assembly beside Marcus Whitfield" | scratch minors read |
| 1.3 | ECL `with.child` rows R1209–R1218; `withCandidates_` never requires the contact to be a minor | the contact's BirthYear | live: contact set all-adult for 93 of 147 citizens (R1209/1210/1214), 583 of 656 (R1213/1217) | E gap 3 |
| 1.4 | `runYouthEngine.js` teen pool — driving lines to anyone 13–17 | age inside the band | live: 14, 15 and 16-year-olds drew "drove alone" / "learned to drive" | C P8 |
| 1.5 | `runYouthEngine.js` college pool — all 18–22 | work and school state | code | C P8 |
| 1.6 | `runHouseholdEngine.js` walks from row 0, stops at 6 lines (`:607`) | everyone past ~row 250 of 1,080 | live: C119 ended by row 188, C120 by row 242 | C notes |
| 1.7 | `runHouseholdEngine.js` game-night "let the kids stay up" (`:568, :573`), Mother's/Father's Day, citywide econMood budget lines | NumChildren, ChildrenIds / ParentIds, own WealthLevel / DebtLevel | code | C P7 |
| 1.8 | `faithPool_` "joined the observance at <org>" | Faith_Organizations.MembersList (`congregationFor_` is only called for the `$CONGREGATION` slot) — and the line feeds `processFaithJoins_` | live: all 6 recipients C119–C120 are non-members | B D1 |
| 1.9 | ECL `faith.*`: 11 of 17 rows lack `$CONGREGATION` (R166, R195, R238–R243, R1155–R1157) | the same membership | live sheet | E gap 2 |
| 1.10 | "counted the register twice" (`generateCitizensEvents.js:2563`) | Occupation / RoleType — any worker | live: a waterfront developer, a warehouse worker | B C1 |
| 1.11 | ECL work rows R173–R175 (named office, school hallway, Baylight site) | EmployerBizId | live: 0 of the tracked janitors / guards work there | E #2–4 |
| 1.12 | Household lottery: "anniversary dinner", "word of a windfall" (`:3615–3616`) | MaritalStatus / SpouseId; no money moves | code: HH-0084-449, two singles, hashes to the anniversary | B C3/C4 |
| 1.13 | "noticed the listing price on a place like theirs" (`:4214`) | WealthLevel, HousingType — gate is DebtLevel alone | live: 3 rows | B F1 |
| 1.14 | "wind rattling the window frame", "smell of rain" (`:2698, :2714`) | S.weather, read elsewhere in the same file | live: 17 rows | B B5 |
| 1.15 | "the week had passed without a single thing worth retelling" (`:2715`) | the citizen's own other events that cycle | live: 5 of 6 recipients had 1–5 others | B B7 |
| 1.16 | ECL R117 "since the kids left home" | NumChildren = 0 on 10 retirees | live sheet | E #5 |
| 1.17 | Pressure lines (porch light, folding chairs, patio tables), `citizenDialMap.js:636–644` | fire on hood crime bar alone; words approved 12-12 — the draw is the question | code | D #4 |
| 1.18 | ECL condition language has no field for HousingType, MonthlyRent, DebtLevel, ParentIds, ChildrenIds, SpouseId, NumChildren (55 fields, none of these) | the columns exist; lines cannot ask for them | code | E gap 1 |
| 1.19 | `runEducationEngine.js` (age ≥ 15, no student / parent / retiree read), `runCareerEngine.js` sector lines, `applyGameNightMoments.js` family lines | role, family | code | C §2.3 |
| 1.20 | Bias lines: a 50/50 opinion of a public figure, no bond read | Relationship_Bonds | code (see 4.1 — currently dropped) | A, B |

### K2 — the label outruns the record

| # | Spot | What happens | Evidence | Source |
|---|---|---|---|---|
| 2.1 | `lib/citizenDials.js:123` + `thrown()` — every Friction tag becomes "a hard squeeze on the money" | 38 of 45 live Friction lines are not rent or debt; two citizens over 160k income, debt 0, carry it | live | A #1 |
| 2.2 | `lib/wakePerception.js:256` stationLine — Owner / Manager / Coach / Director in RoleType → "People in this city know your name" | 193 rows match, 108 Tier 4 | live | A #2 |
| 2.3 | `wakePerception.js:1234, :1251` — a bonded death is always "someone close to you" | BondType not read | code (no live case today) | A #3 |
| 2.4 | `citizenDials.js:22` "working themselves thin" at drive ≥ 80 | Status — 3 Retired citizens | live | A #4 |
| 2.5 | `wakePerception.js:57` MILESTONE_TAGS omits Divorce → "Your life so far: married X" on the divorced | | code | A |
| 2.6 | `scripts/citizen-wake.js:428` blank affect → "they seemed preoccupied" | | code | A #5 |
| 2.7 | `educationCareerEngine.js:646` weeks ÷ 2 printed as years; blank LastPromotionCycle (483 of 637) counts from cycle 0 | 156 live hooks "has not advanced in 51 / 52 years" | live | C #6 |
| 2.8 | `identityLine` "out of work and looking"; composure "sleeps badly"; `provocationBank.js:128` `workOf` omits injured / recovering | status the record does not hold | code | A |
| 2.9 | Tacked-on verdicts on real events: bondEngine "— and it stings", generationalWealth "— sleep comes harder now", applyBusinessDynamics "went back to what they knew", settled-in "same problems, new address" (from hood third, not the citizen's own rent) | the cron's emotion, written by the engine | code | C §3.2, §4 |

### K3 — a scene stated without the data

| # | Spot | What states it | Evidence | Source |
|---|---|---|---|---|
| 3.1 | `v3NeighborhoodWriter.js:837` "Shock event zone" | citywide flag, stamped on every institutional hood (only Downtown) | code | D #1 |
| 3.2 | `deriveDemographicDrift.js:176, :192` "Family outflow (safety concerns)", "Elder outflow (civic strain)" | event counts, no move read; no reader | code | D #2 |
| 3.3 | `economicRippleEngine.js:1118` "sports bars quieter" | no nightlife read, fires on away weeks; no reader | code | D #3 |
| 3.4 | `textureTriggers.js:372` hood textures | a plain roll; 6–7 rows a cycle in Texture_Trigger_Log | live | D #5 |
| 3.5 | ECL R252 "West Oakland feels quieter" (WO is the top hood on sentiment and growth); R248 / R1159 Temescal Health Center "rising" / "renderings" (INIT-005 open since C109); R247, R210 / R1158, R938, R165 same pattern | authored row no longer true to its record | live sheet | E #6–8 |
| 3.6 | 26 `auth:auto` ECL rows, active by default, never read line by line | drafter script | live sheet | E approval trail |
| 3.7 | `runCivicRoleEngine.js` "Quiet registers" / "slow weeks" from the relative bottom third; "damage from a rough night" with no incident | relative label | code | C §2.3 |
| 3.8 | `chaosCarsConfig.js:276, :368`, `applyInitiativeImplementationEffects.js:968` "the city feels it" (50 Story_Seed_Deck rows), calendar / evening classifier strings ("Championship fever", "Wallets tightening") | authored mood on a real event | live (968) / code | D #6, §3.3 |

### K4 — dead, stale or disconnected wiring

| # | Spot | State | Evidence | Source |
|---|---|---|---|---|
| 4.1 | Admission (`generateCitizensEvents.js:~5002`): a line with no dial sign is rolled, then dropped. Still rolled every week: chaos household variants, civicNews, hood texture tables (`:331–364`), bias lines, TONE_BEATS / templates, tested chaosReaction_ lines. The drop is the engine.299 rule working; the tangle is whole pools kept alive behind it | none on a life since ~C110 | live | B main finding |
| 4.2 | Weather pools (`applyWeatherModel.js`): 74 strings drawn, 0 written (`source:weather` has no sign). Per-hood pools from engine.374 have no reader (`getNeighborhoodWeatherEvent_` uncalled); storm lines push citywide | a storm reaches nobody's week | live | D context |
| 4.3 | `lib/citizenWakePrompt.js:28` reads only `cycle_pulse_edition_N` — stops at 102; 17 editions `cycle_pulse_c103–c119` unseen. Every wake says "this week" about edition 102 | checked by hand | live | A, own read |
| 4.4 | engine.413's first change (`1adbbb51f`, chaosReaction_ triggers, LIVE stage 167 by research-build 12-17) edits lines of which the three tested are dropped by 4.1 — the rest to confirm line by line (P1) | | partly tested | B |
| 4.5 | ECL rows that can reach no one: `band=child / teen` rows R87–R110 (Phase 5 skips every minor), R168 (occupation string never matches), VENUE fragments R205–R208 / R979 (never read), R778 (its only reader skips conditioned rows), R292 (loader skip) | 13 rows | live sheet | E |
| 4.6 | Dead code: `citizenContextBuilder.js` media-room builders (no caller), `lib/nextChapter.js` questionFrame (tests only), carried media climate rebuilt empty, Catalyst hook (0 Catalysts), `proj-health-center` / `proj-transit-hub` / Aitken work packs | no effect | code | A, C, D |
| 4.7 | The sim has no household → small-child dial path; children under 7 never wake (`MIN_WAKE_AGE`), youth events start at 5 (`MIN_AGE`) — two floors | | code | own read |

### Not broken — color

Lines agy called contradictions that rest on something the sim does not record (car, commute, porch, garage, pet, apartment vs house, religion, enrollment, sibling, grandchild) or on a blank family field (ParentIds blank on 965 of 975 adults; 410 of 627 one-row households are typed couple). They fit anyone they land on. Listed per row in B, C and E. No work.

## Leg 1 — the youngest children (K1; ruled 2026-12-17)

**Rulings (2026-12-17):** put to him — "the youngest children get no events of their own; shared moments stay on the parent's record naming the child; the child's dials follow the household's week." His answer: "Sounds right to me". Then put to him — "Should things that happen *to* a small child — sick, hurt, the family moved — stay on the child's own record?" His answer: "Yeah I see what you mean that kids still need even to fire on them". Then put to him — the same-household family bond change and "is Leg 1 a go to build?" His answer (2026-12-18): "Go".

**The line.** "Youngest" = under school age: age < 5 from BirthYear and the sim year; a row with no BirthYear is not a child. 5 is the youth engine's own floor (`YOUTH_EVENT_LIMITS.MIN_AGE`, `runYouthEngine.js:43`). The wake floor (`MIN_WAKE_AGE` 7) is who can speak and is not touched. Live: 13 under-5 rows, all with HouseholdId and DialState.

**One switch.** `householdCarriesChildOn` on World_Config, seeded 0 in `phase01-config/engine94SheetContract.js`, read `Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1` (absent = off). Every part below sits behind it; off = today's code path and today's rng draws (agy 21, 22).

**Part A — what still lands on an under-5 row, and what stops.** One helper in `utilities/`: `ownEventsMinAge_()` (5) and `underOwnEventsAge_(birthYear, simYear)`.

| Stays — it happened to the child or the family | Writer |
|---|---|
| Birth, death, intake / Advancement / family wiring | `generationalEventsEngine.js` `createChildRow_`, `checkDeath_`; `processAdvancementIntake.js`; `checkForPromotions.js` |
| A health hit, a hospital stay and its course | `generationalEventsEngine.js` `checkHealthEvent_`, `processHealthLifecycle_` |
| A small visit to care | `careVisitEngine.js` |
| Street chaos (its own outcome gates already keep tickets, arrests and the like off children) | `chaosCarsEngine.js` |
| The family's move ("moved from X to Y") | `migrationTrackingEngine.js` relocation loop |
| The family line founded / risen | `generationalWealthEngine.js` `updateHeritage_` |
| A paper mention, fame | `processAdvancementIntake.js` media paths |

| Stops under 5 — something the child "did", felt or judged | Writer and where the check goes |
|---|---|
| Relationship lines | `runRelationshipEngine.js` — eligibility, before any rng draw for the row |
| Hood lines and the hood pressure line | `runNeighborhoodEngine.js` — top of the citizen loop, before `emitPressureTag_` (`:711`) |
| Micro events (Holiday / Background) | `generateGenericCitizenMicroEvent.js` — top of the loop |
| The twin of an adult's shared moment | `generateCitizensEvents.js` `mirrorShared_` — before the `childLine_` allowance |
| Household shared moment | `generateCitizensEvents.js` HH pools — the under-5 member is skipped as a recipient and not counted toward "two present members" |
| Household engine lines | `runHouseholdEngine.js` loop |
| Bond lines ("had not really talked to…", truces, faith drift…) | `bondEngine.js` `appendBondLifeLine_` — one guard covers all 14 callers (agy 9) |
| Rent / hood pressure lines and their pressure state | `utilities/citizenDialMap.js` `emitPressureTag_` — one guard covers the rent path (`migrationTrackingEngine.js:224-256`) and the hood path |
| The ten-week settled-in verdict | `migrationTrackingEngine.js` `processSettledInCheck_` |
| Game-night fan lines | `applyGameNightMoments.js` fan section |

The build's first step is an inventory of every LifeHistory-cell and LifeHistory_Log writer in `phase*/ utilities/ lib/ scripts/`, each placed in one of the two tables; a writer in neither is shown to him before it is gated. Lines already on a child's history stay as written.

**Part B — the parent keeps the moment.** Unchanged code: the adult who draws a child line still names the child; only the twin on the under-5 row is not written.

**Part B2 — a household holds its family bonds.** Found by the review (agy 23) and worse than it said: it is live today. `bondEngine.js` `updateExistingBonds_` fades any bond when a party was not "active" that week; children almost never are, and no rule exempts kin under one roof. Live: adult–adult family bonds mean 8.66; parent–child (5–17) 2.38 with 8 dormant; parent–under-5 2.04 with 1 dormant; "had not really talked to Amina Pilgrim" sits on her father. Fix: a `family` bond whose two parties share a HouseholdId takes no absence fade. All ages. Nothing is hand-restored; a dormant pair comes back by the engine's own shared moments.

**Part C — the household carries the dials** (`utilities/compressLifeHistory.js`). The row loop's body becomes one function; under-5 rows are held to a second pass after the loop so row order cannot matter (agy 11). Each row is still read, settled, folded and written exactly once.

- **Collector (first pass):** per HouseholdId, the sum per dial of each counted member's raw nudges from lines of *this* Cycle only — taken before `lineScale` / `directShare` (agy 13) — and the count of counted members. Counted = age 5+ (or no BirthYear), Status not deceased / inactive / traded / pending (agy 19). A counted member with no lines adds zero to the sum and one to the count.
- **Carry (second pass):** the child's own new lines (the "stays" table — a hospital week moves the child's own dials) fold as today, and the household mean per dial is added to this Cycle's raw net inside the same `foldNewEntries_` call — so it is scaled once, room-scaled by the child's own position, settled once, and the `folded` watermark advances to this Cycle even on a carry-only week (agy 10, 18). No household or no counted member: the row only settles.
- **Fandom is not carried** (agy 16, 17): the fold is team-blind and a child can sit between an A's parent and an Oaks parent. Fandom keeps its own household path (`inheritFandom_`).
- **Known and accepted (agy 20):** in a house of three or more counted members, one small push on one member averages below the settle floor and leaves no streak on the child. A child moves when the house moves, not when one person has one small day.
- Dial_Moves labels the base part of a carried move `household`. A missing BirthYear / HouseholdId column (unit harnesses) = no child, no carry (agy 14).

**Not in this leg:** ages 5–17 in the three old engines (next picture); the household engine's row-0 walk (1.6); who a child line may name (1.3); the seeded `professional` / friendship bonds on toddlers.

**Proof.** Unit (literal file names): helper at 4 / 5 / no BirthYear; second pass independent of row order; carry scaled once at `lineScale` 2 / `directShare` 0.25; settle once on a quiet house; a gone member out of the count; fandom untouched; `folded` = this Cycle after a carry-only week and a `[Birth]` not re-folded at 5; same-household family bond does not fade, a cross-household one does; switch absent or 0 = byte-identical output to today on the existing suites. Bench, one arm, switch on, C121 then C122 on a live sync: (1) on the 13 under-5 rows, new lines in the **cell and the log** carry only "stays" tags (agy 25), and rows aged 5+ still take relationship / hood / micro / household lines at about their C120 count (agy diff 7); (2) each child's DialState (`base`, `mood`, `folded`) equals a recomputation from its household members' logged lines — read from DialState, not Dial_Moves (agy 26); (3) no same-household family bond between living housemates lost intensity over the two weeks and no "had not really talked to" between housemates, while cross-household family bonds and same-household friendships still fade (agy diff 7); (4) parents' child lines still written, naming the child; (5) 0 new Engine_Errors. What one bench cannot show — a birth in-week, a fifth birthday — is the unit tests' job (agy 27, 28).

## Leg 2 — ages 5–17 off the adult texture pools (K1; built 2026-12-18)

**His word (2026-12-18):** "Nothing I ruled on in September has any relevance today … The theater of work instead actually work" — build from today's evidence, not past rulings.

**Evidence (live C119–C120):** 38 citizens aged 5–17 drew 123 lines: 74 youth engine, 20 bond, 17 shared moments, 12 from the adult pools — e.g. 12-year-old "spent time at a corner store; routine stop", 6-year-old "felt neighbors more engaged with each other", 13-year-old hood Friction "noticed the corner had a different crowd after dark" (a wake reads every Friction as money pressure, 2.1).

**Change.** Behind World_Config `youthTextureOnlyOn` (seeded 0, self-armed with `householdCarriesChildOn`): under 18 by BirthYear (no BirthYear = not a minor; `rowUnderAdultTextureAge_`, `utilities/ownEventsAge.js`) draws nothing from six adult pools — relationship engine, neighborhood engine (hood lines + hood pressure), generic micro events, household engine, the rent / hood pressure line (`emitPressureTag_`), the settled-in verdict. Each guard sits on the line after the Leg 1 guard, before the row's draw. Untouched: the youth engine (their own week), bond lines, shared moments, game-night fan lines, everything that happens to them. Their dials stay their own (no household carry).

**Found on the way — the twin that flips who acted.** `mirrorShared_` swaps the two names and keeps the verb: ECL R1218 "took $CONTACT to the game and explained the infield fly rule twice" put the adult's act on 14-year-old Hazel Lanning (C120). Fixed in data 2026-12-18: R1218 loses `shared:both` (one cell, read back). The other 17 `shared:both` rows read true both ways.

**Not in this leg:** lines inside the youth engine that do not fit the age (1.4 driving at 13–15; teen civic lines; 1.5 college pool) — next.

**Proof.** Unit `scripts/engine413Leg2.test.js` 17/17 (helper at 17 / 18 / no BirthYear; pressure null on a 12-year-old, adult untouched, switch 0 = today; each guard placed after Leg 1's). Bench one arm, switch on, C121 + C122 from a live sync, `output/engine-sheet/2026-12-18-e413-leg2-bench/read.js`: (1) 0 adult-pool lines on 5–17 rows, log and cell; (2) youth-engine lines still land; (3) adults still take the six pools; (4) under-5 still clean; (5) 0 new Engine_Errors. The read was run first on the Leg 1 bench snapshots (switch off for Leg 2) and caught 6 + 4 adult-pool lines on minors.

## Leg 3 — the youth engine's own lines fit the age and the record (K1; Part A built and LIVE 2026-12-18; Parts B, C not ruled to build)

**His words (2026-12-18):** on driving — "Age steps"; on teen civic — "Tie to the week's real civic data"; on college — "we are adding a new college system on and currently no one is actively using it … kids growing up in the sim would have a choice but city college is paid by the city so the path becomes can you go to private school, and at 19 or 20 can you afford to have no job, these are elements we are trying to make more deliberate and less vague color, so many decisions lay with what a real 10 year old life is but growing up in this sim".

**Evidence (2026-12-18).** `YOUTH_TEXTURE_POOLS.teen` (`runYouthEngine.js:223-285`) is one band 13–17; `youthTypeCalendarMult_` age ≥ 16 is a weight, not a gate. Live C119–C120: "drove alone" on a 14- and a 16-year-old, "learned to drive" on a 15-year-old, "spoke … at the council meeting" on a 14-year-old, "wrote a letter to the Tribune about the bus route" on two 14-year-olds (vet C, S1-P8-TEEN / CIVIC). 17 tracked teens 13–17 on the snapshot.

**Part A — age steps inside the teen band (words unchanged; who draws them changes). LIVE @308.** A per-line minimum age read from BirthYear (`YOUTH_LINE_MIN_AGE`, `youthPoolFor_`), behind youthTextureOnlyOn at both callers, the pool shortened before the one roll. The map, put to him 2026-12-18 — his answer: "That looks good as when we are aligned the broken code becomes more obvious":

| Line | Opens at |
|---|---|
| learned to drive in the empty lot on Sunday with a parent gripping the door | 15 |
| drove alone for the first time and took the long way home on purpose | 16 |
| started the college list and crossed off half of it by dinner | 16 |
| stayed up past everyone talking about what comes after this | 16 |
| got the acceptance email at lunch and let the table read it first | 17 |
| sat for the senior portrait and did not recognize the adult in it | 17 |
| took the first shift at the corner store … / picked up the first paycheck … | job of record (engine.380 R4, as today) — age floor his call |

Every other teen line stays open 13–17. The child pool (5–12) is not split in this part.

**The emptied pool (for his ruling).** A jobless 13–15-year-old has no coming_of_age line left (the paycheck needs a job, the other four are 16+ / 17+). That roll now draws an academic line and is tagged academic (`youthTypeForAge_`). Consequence (agy, checked: `educationCareerEngine.js:1145, :1257`): an `[Education]` youth line counts toward the Education field at the 18 draw (school years capped at 3 across all tags), a `[Personal]` coming-of-age line counted toward none. Bench C121: one such draw (a 14-year-old). The two first-job lines open at 15 with a job of record (his word 2026-12-19: "yes 15 is good"; LIVE @309) — no tracked minor holds a job today, so they reach nobody until the sim gives teens work.

**Part B — teen civic lines from the hood's own civic record.** Source: Initiative_Tracker `AffectedNeighborhoods` + `Name` (readable at Phase5-Youth the way Community_Programs already is, `runYouthEngine.js:397-420`). No existing line matches a citizen's hood to an initiative (`generateCitizensEvents.js:3020-3050` names one citywide; `S.initiativeEvents` has no hood) — the join is new. Live C120: 14 initiatives (8 passed, 6 proposed); 7 of 22 hoods carry a passed item; 7 of 17 teens live in one (2 of 17 if the item must have been worked in the last two Cycles); last council vote C118, so a vote-night line has no trigger most weeks. To settle with him on one picture: which of the five teen civic lines need the hood's item (council speech, the Tribune letter, the advisory board) and which are plain color (food drive, block cleanup); a line that names the initiative is new text → Event_Content_Ledger row, his word-for-word approval (rule 12-13).

**Part D — WITHDRAWN 2026-12-19 (agy UNSOUND, checked and agreed; see Reviews reconciled). Kept below as the record of what was tried; nothing built, nothing to build from it.** The basis table is the kind-fixed push engine.350 retired, one level down; the counts under it were wrong (of the 16 composure lines called outcome-based, about 6 are); every dial, not only composure, is worded to the wake as temperament. What stands: the per-line sign, signed from what the line says, and no invented sign for a line that moves nothing. The signs on the approved new lines are therefore set line by line and shown to him with the lines.

**Part D as drafted — how a youth line earns its dial move (DESIGN DRAFT 2026-12-19; his word: "the third id leave to you if thats a better way to move dials, od have agy and the advisor check on it"). Nothing built.**

*What exists (read 2026-12-19).* Every youth line is one small step on one dial, by its own text (`YOUTH_SIGN_BY_TEXT`, `youthWrittenTag_`, `runYouthEngine.js`): engine.350 Task 7, his ruling 2026-11-16 "a line moves a dial by what it says, down as often as up" — it replaced a push fixed by the pool's kind (a school line was drive +5 "whatever it said"). A line with no sign is never written (engine.299). 95 pool lines, 0 unsigned, 10 down. The tag kind (Education / Team / Cultural / Civic / Community / Personal) is separate and feeds the field draw at 18 (`SETTLE_YOUTH_FIELD`) — not touched here.

*Not proposed:* a fixed push per pool or per class of line. That is the mechanism engine.350 retired. The per-line sign stays.

*Proposed — a basis for each sign, checked by a test.* Each line's sign names its basis, read off the line's own words:

| Basis | What the line states | Dial it may move |
|---|---|---|
| act: effort | worked at it, practiced, finished, showed up — or skipped, coasted | drive up / down |
| act: out | went somewhere, got around on their own | outabout up |
| act: new | tried something new, asked, made something | openness up |
| act: peers | did it with friends or classmates | sociability up |
| act: gave / got help | helped someone, or was helped by a neighbor | warmth up |
| act: household | did it with or for the family | family up |
| act: rule | kept a commitment or a rule, owned up | integrity up |
| outcome | something landed: won, lost, got in, got cut, got hurt, held their own | composure up (it went their way) / down (it did not) |

Why composure is the outcome dial only: the wake words every other dial as a way of behaving ("driven, hard to sit still", "often out in the neighborhood"); composure is worded as an inner state ("frayed, feels everything hard and sleeps badly", `lib/citizenDials.js` POLES). An everyday act cannot defensibly move it; a result can — the adult map does the same (Promotion, a demotion, a home: `utilities/citizenDialMap.js`).

*The result on today's 95 lines.* 74 already sit on a behaviour dial named by their act. 21 are signed composure: 16 rest on a stated outcome (lost the pickup game, iced a rolled ankle, got the honors letter, held their own) and stand; 5 rest on an assumed inner state and are listed for him — "kept the good-luck rock in a pocket through the whole hard stretch" (down), "rewrote a text three times before sending it" (down), "sat for the senior portrait and did not recognize the adult in it" (down), "got the long-division thing, finally, and explained it to the cat" (up), "got picked first for once and pretended not to notice" (up). No words change on this part's authority (the feeling clauses inside existing lines are a later area, line by line).

*Admission — one picture for him.* A true occurrence with no defensible move ("caught their reflection in the storefront glass") has no sign, so engine.299 never writes it. Under §19 that is right: a line that tells the cron nothing and moves nothing has no purpose. The picture: such a line is listed and not loaded — never given an invented sign to stay alive.

*Build (when reviewed):* a `basis` beside each sign (one table, same file), `scripts/educationTextureSign.test.js` extended to fail a sign outside its basis row; agy's draft signs on the new pools are void — each new line is signed from the table.

**The approved new lines, in one place (2026-12-19).** His word-for-word approval is on these; a change of words goes back to him.

- *Coming of age 13–15 (replaces the academic fallback):* rode the bus across town alone and knew which transfer corner to wait on without asking (13+, act: out) · stayed at the table when the adults started talking seriously and nobody asked them to leave (15+, act: household) · cooked dinner for the whole household on a weeknight and timed every dish right (13+, act: household) · stood their ground in the checkout line when a grown-up tried to step ahead of them (14+, outcome) · guided a younger kid across the busy avenue (13+, act: gave help) · pointed a lost new student toward the right hallway (15+, act: gave help).
- *Cut on his word ("im with you on the open items"):* A3 the reflection, A7 the person they liked.
- *To him before load:* the door line rebuilt on data — fires only when every adult in the teen's household holds a job of record; words to be drafted and approved. A5 "walked past the older kids outside the corner store and got a real nod back instead of a look" — done to them, no defensible move; listed.
- *Teen civic, with `$INITIATIVE` = the item's name up to the dash:* B1–B7, B10–B12 as drafted; B8 "jotted $INITIATIVE down on a scrap of paper after seeing a notice for it taped in a shop window"; B9 "sat in the back row of the council chamber for the vote on $INITIATIVE and wrote down who stood up to speak". Signs from the table above, not the draft.

**Part C — the college pool waits for the college system.** Not gated here. Live: 19 living non-GAME citizens 18–22, 17 with an employer; `settleAdulthood_` (`educationCareerEngine.js:1327`) draws a job at 18 and has no school branch; `CareerStage` 'student' is an age stamp. Who is in college, at which school, and whether a 19-year-old holds a job is engine.396 Task 5 (`College_Roll`, research-build; designed, not built). When the roll exists the college lines follow it: school lines for a row on the roll, by school; job lines by job of record. Until then the pool stays as is (0 college-pool lines in C119–C120).

**The wider frame (his, not yet a task):** a child's lines should come from the life the sim holds for that child — school path (Household_Ledger `SchoolPath`, engine.396), the hood's programs, the household's money — not a stage-wide pool. Parts A and B are the first two cuts of that.

**Proof, Part A.** Unit `scripts/engine413Leg3.test.js` 32/32 (the map word for word; ages 13–17 × job: no line above its age, every open line reachable; the emptied pool; switch off = today on every draw, one roll; an all-work pool; the event-layer caller executed on 15,000 events, on and off). Bench two rounds (`6589b10a3`, then the fold `2bc98e8f9`), C121 + C122, `output/engine-sheet/2026-12-18-e413-leg3-bench/` READ PASS; the same read FAILS on the stage-172 snapshots of the same weeks (14-year-old "stayed up past everyone…", 13-year-old "started the college list…"). Not benched: a switch-off arm (unit O1–O5 and the baseline snapshots stand for it); the texture-pass caller is proven by the bench, not a unit run.

**Proof, Parts B / C (when ruled).** Unit: each gated line absent below its age and present at it; same rng draw count; switch off = today. Bench C121 + C122: 0 gated lines under age on the log and the cell; teen line volume about the C120 count; a civic line that names an item only on a teen of that item's hood; 0 new Engine_Errors.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Vet every audit claim against HEAD and the live sheets — five reports in `output/engine-sheet/2026-12-17-e413-vet/` | es (5 Sonnet readers) | done |
| 2 | Leg 1 — the youngest children (1.1, 1.2, 4.7 + household family bonds): ruled 12-17, go 12-18; built, agy diff review folded, bench C121 + C122 PASS, LIVE @304 (stage 169) with the switch on from C121; read C121 | es | live — read C121 |
| 2b | Leg 2 — ages 5–17 off the six adult pools (1.1 for 5–17) + the R1218 twin: built `2bc470f7a`; bench C121 + C122 READ PASS; LIVE @306 (stage 171); agy diff review SHIP-WITH-FIXES folded (education pool + storefront founder under 18), round 2 bench PASS, LIVE @307 (stage 172); youthTextureOnlyOn = 1 on live World_Config (row 421, read back) from C121 | es | live — read C121
| 2c | Leg 3 — youth engine lines by age and record: Part A age steps built `6589b10a3` + agy fold `2bc98e8f9`, bench two rounds READ PASS, LIVE @308 (stage 173); the emptied-pool fallback and the first-job age floor to him. Part B teen civic from the hood's tracker rows (picture to settle). Part C college pool waits on engine.396 Task 5 | es → him | A live — read C121; B, C not ruled |
| 3 | Settle K2 on one picture (2.1 Friction or 2.7 the 51 years) | es → him | not started |
| 4 | Settle K3 on one picture | es → him | not started |
| 5 | Settle K4 per spot. 4.3 the stale paper: fixed 2026-12-18 (code bug, no picture) — the wake reader (`loadEditionSlice`) reads `cycle_pulse_edition_N` and `cycle_pulse_cN`; a cN edition has no NAMES INDEX, so the named line comes from `archive/ARTICLE_INDEX.jsonl` printed pieces: 'The Tribune wrote about you this week, in "<headline>" by <reporter>.' Test `scripts/citizenWakePrompt.editionSlice.test.js`. Same stale name, not fixed: `scripts/citizen-exchange.js` freshestEdition (street-interview format dormant since C104; reviving it is a cost call for him); `lib/mags.js` loadLatestEdition (no caller) | es → him | 4.3 done; rest not started |
| 6 | Per settled kind: a build brief per spot (file, field ignored, pattern, the test that proves it), Opus agents on main, each diff read; one external review (agy, read-only brief); sandbox proof; live | es | not started |

## Acceptance

1. Per settled spot: a bench C121 read shows the line only on citizens whose record fits it (the read named in the spot's brief), 0 new Engine_Errors.
2. No pool or approved line removed; any line that stops reaching anyone is listed for him, not cut.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Feelings vs events audit | agy | `output/antigravity/2026-12-16-review-engine-feelings-vs-events.md` | HOLD; every claim vetted — A: 16 confirmed / 7 partly / 4 wrong / 1 fixed; B: 15 / 18 / 0; C: 49 / 12 / 2 wrong / 1 fixed / 1 not called; D: 11 / 9; E: 177 of 180 named rows active, gaps 2, 3, 5 confirmed, 1 and 4 partly |
| Leg 3 Part D design review | agy | `output/antigravity/2026-12-19-review-e413-partD-sign-basis.md` | UNSOUND; checked against the lines and `lib/citizenDials.js` and agreed: 1 the basis table forces one dial per class "whatever it said" ("lost the season and showed up to the banquet anyway" flips to composure down; up-only rows cannot hold today's downs) — confirmed; 2 the plan's 74 / 16 / 5 count wrong — confirmed on the 21 composure lines read in place (about 6 rest on a stated result), 12 non-composure signs have no row, 32+ fit two rows; 3 every dial's POLES / LEANS is temperament, not composure alone — confirmed (the plan had read POLES in part); 4–5 downs collapse, silenced lines starve the count at 18 — follow from 1, not built so not tested; 6 approved lines: A2's "knew which transfer corner…" states a thought, A4 / A6 / A8 two readings — to him with the signs; 7 scope — moot. Part D withdrawn |
| Leg 3 Part A diff review | agy | `output/antigravity/2026-12-18-review-e413-leg3a-diff.md` | SHIP-WITH-FIXES; 3 findings checked against the code: 1 the `pool === whole` re-strip could never run (the engine.409 filter copies the pool) — latent, fixed, test W; 2 the test never executed a caller — the event layer now runs 15,000 events on and off (C1–C4), the texture pass by source shape + the bench; 3 the bench read could pass on a mislabel — tag-vs-pool check added (2b), the read proven on a failing baseline; left as is: no switch-off bench arm, the read's fixed sim year 2042. Consequence noted: the emptied coming_of_age roll lands as an Education line (§Leg 3, to him) |
| Leg 2 diff review | agy | `output/antigravity/2026-12-18-review-e413-leg2-diff.md` | SHIP-WITH-FIXES; 4 findings checked against the code: 1 the education engine's adult pool reached 15–17 — guarded; the storefront-founder pick skipped under-5 only — guarded; 2 the bench read made an allow-list; 3 R1211 / R1213 / R1216 adult-to-adult = spot 1.3, not this leg; 4 consequences read (minors' wakes lose the money-squeeze line, by design) |
| Leg 1 diff review | agy | `output/antigravity/2026-12-18-review-e413-leg1-diff.md` | SHIP-WITH-FIXES; 7 findings, every one checked against the code, all confirmed and fixed in place: 1 an empty carry no longer rewrites a quiet-house child; 2 a member's catch-up line folded this week is carried; 3 the Dial_Moves split is bounded by size; 4 the hood guard sits after the missing-neighborhood assignment; 5 a gone housemate is not under the roof; 6 the storefront pick skips an under-5, and the benefits-ended writer is listed with the intake-only class; 7 bench reads (1) and (3) widened. Tests C11, C12, B6 added (51/51) |
| Leg 1 plan review | agy | `output/antigravity/2026-12-17-review-e413-leg1-plan.md`; vet `output/engine-sheet/2026-12-17-e413-vet/F-agy-leg1-review-vet.md` | HOLD; 28 findings, every one checked: 1–9, 11, 13, 14, 16–22, 24–26 confirmed, 10 / 12 / 15 / 23 partly (23 understated — already live), two function names and one config value wrong; all folded into §Leg 1 |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Spots 1.1–1.20, 2.1–2.9, 3.1–3.8 exist in HEAD as described | agy · es | vet A–E |
| A2 | agy's "remove" dispositions are not the fix | builder | words above |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Every line `1adbbb51f` touches is dropped at admission | es (partly tested) | run each chaosReaction_ line's tags through `gradedTagFor_` | B "Not run" |
| P2 | Class C posture systems (maneuver, conduct, casino, feud endings, demotion grudge) — event or the cron's move | agy | his ruling, one system at a time, after K1–K4 | audit §4; C §4 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Household engine reaches only the top of the ledger (1.6) | es · C | a draw bias agy did not list | in K1 |
| N2 | Wakes read an 18-week-old edition (4.3) | es · A | a stale reader | Task 5 |
| N3 | Whole pools rolled behind the admission drop (4.1, 4.2) | es · B, D | explains thin city-event lines on lives | Task 5 |
| N4 | 51-year stagnation hooks (2.7) | agy · C | 156 live hooks | Task 3 |

## Open questions

- None open. (Youngest children answered 2026-12-17 — §Leg 1.)

## Changelog

- 2026-12-17 (engine-sheet) — Created from the five-reader vet of agy's audit; kinds K1–K4, spots listed, no build approved.
- 2026-12-17 (engine-sheet) — Leg 1 written from the code after his yes: under-5 no own lines, parent keeps the moment, household mean carries the dials behind a switch; to agy before build.
- 2026-12-18 (engine-sheet) — Leg 1 rewritten: agy's 28 findings vetted and folded; second ruling (what happens to a child stays on their record); Part B2 added — same-household family bonds do not fade (live decay found).
- 2026-12-18 (engine-sheet) — His go on Leg 1 incl. the same-household bond change; build started.
- 2026-12-18 (engine-sheet) — Leg 1 built (switch seeded 0); agy diff review SHIP-WITH-FIXES, 7 findings checked and fixed in place; next the sandbox bench.
- 2026-12-18 (engine-sheet) — Bench C121 + C122 PASS (one arm, switch on); PROD stage 169 @304; householdCarriesChildOn = 1 on live from C121.
- 2026-12-18 (engine-sheet) — 4.3 fixed: the wake reads both edition names; a cN edition's named line comes from the article archive (headline + reporter). Detail in Task 5.
- 2026-12-18 (engine-sheet) — His call on the six writers outside both tables (INVENTORY §For the owner): all stay ungated — the mode / flag and benefits-ended writers cannot reach a child (ENGINE clock, no CIV / MED / UNI flag); the rest are a memory of an event, which a child may carry.
- 2026-12-18 (engine-sheet) — Leg 2 built on his word ("actually work"): ages 5–17 off the six adult pools behind youthTextureOnlyOn; R1218 shared:both removed live (the twin flipped who acted). Bench + agy next.
- 2026-12-18 (engine-sheet) — Leg 2 bench C121 + C122 READ PASS (0 adult-pool lines on 5–17, youth lines land, adults unchanged); PROD stage 171 @306.
- 2026-12-18 (engine-sheet) — agy Leg 2 review folded (education pool + storefront founder); round 2 bench PASS; PROD stage 172 @307.
- 2026-12-18 (engine-sheet) — youthTextureOnlyOn = 1 on live World_Config (his OK), on from C121.
- 2026-12-18 (engine-sheet) — Leg 3 drafted (not ruled to build): age steps inside the teen band, teen civic lines from the hood's tracker rows, the college pool waits on engine.396 Task 5 (his words on the college system).
- 2026-12-18 (engine-sheet) — Leg 3 Part A built on his yes to the age map; agy SHIP-WITH-FIXES folded; bench two rounds READ PASS; PROD stage 173 @308. Open to him: the emptied-pool fallback, the first-job age floor, Part B's picture.
- 2026-12-18 (engine-sheet) — His word on the three open items: "1. give this to agy to draw up youth events, 2- first job lines probaby require a max and minimum age? 3 - add this the agy review to build out". agy briefed to draft a 13–15 coming-of-age pool and teen civic lines carrying `$INITIATIVE` (`docs/for-claude-review/2026-12-18-es-brief-agy-e413-youth-lines.md` → `output/antigravity/2026-12-18-youth-lines-draft.md`); his word-for-word approval before any load. First-job lines: live read — no tracked minor holds a job of record, so the two lines reach nobody today; an age band (proposed 15–17) put to him.
- 2026-12-19 (engine-sheet) — First-job lines from 15 built `cbf066566`, bench C121 + C122 READ PASS, PROD stage 174 @309. His aim, same day: "we are trying to builf this logical youth path out now that their are kids are our sims will be having kids"; "how does someone become a doctor vs store clerk" — read from the code: the title is written once, at the 18 draw (`settleAdulthood_`, band × field), a promotion is pay only, a later degree never changes the title; the 4 physician rows are minted. A teen job and a per-field job ladder put to him as a new row (not opened).
- 2026-12-19 (engine-sheet) — agy's draft (`output/antigravity/2026-12-18-youth-lines-draft.md`, Pool A 10 lines, Pool B 12 lines) put to him line by line; his word: "apprpved and agree to sharpen the items for my eye". Approved as written: Pool A 1–10, Pool B 1–7 and 10–12. To sharpen, new words back to him before load: B8 (a notice for the item, not its name, taped in the window), B9 ("a notebook full of names"), and the slot text for a name with a tail ("Baylight District — Final Council Vote" → the name up to the dash). Part B build (hood join, the pools, the 13–15 coming-of-age pool replacing the academic fallback) not started.
- 2026-12-19 (engine-sheet) — His yes on B8 / B9 reworded and the name-up-to-the-dash rule, with the frame restated: "keeping events tied to what the data says in the sim, events, weather, crisis, etc and there cam be vague color, but not telling them what to say of think, the data sets the scene and the event sets the occurrence and the cron reacts with feeling, once we have that understading you can use some agents and start attacking areas at a time". Read against that frame, four approved Pool A lines end on a feeling or a thought the engine states (A1 "heard how quiet the place really was", A3 "noticed they looked older than they felt", A9 "felt how long it had been since anyone held their hand", A10 "knew they were the older kid now") — put back to him before load.
- 2026-12-19 (engine-sheet) — His ruling on the four flagged lines: "a cron is a version of you, in a wake its told its events but its also given its dials which guide their temperment … if given 2 conflicting 'facts' it chooses which to use. so we cant assume how they felt … 'so guided a kid across the busy avenue' but the second part rewrites a citizen by making it choose what is true, if they are married and the event says 'felt how long it has been since anyone held thier hand' just implied thier is marriage issues. so adding an emotion or reaction is overstepping". Pool A as it loads: A1 "unlocked the front door alone", A3 "caught their reflection in the storefront glass", A9 "guided a younger kid across the busy avenue", A10 "pointed a lost new student toward the right hallway"; the rest as approved. A7 ("the person they liked" states a liking the record does not hold) put to him. The test for every later line: an occurrence only — no feeling, thought, verdict or implied fact about the citizen.
- 2026-12-19 (engine-sheet) — His word on the open items: "im with you on the open items, first 2 start to align with what we just doctrinized and the third id leave to you if thats a better way to move dials, od have agy and the advisor check on it". A3 and A7 cut; the door line to be rebuilt on working-parents data; Part D drafted (a basis for each sign — act or outcome — with composure the outcome dial only; the per-line sign of engine.350 kept); advisor consulted, agy briefed to attack it. SIM_DOCTRINE §19 SCENE-EVENT-VOICE written the same day.
- 2026-12-19 (engine-sheet) — agy on Part D: UNSOUND, agreed on the code; Part D withdrawn, SIM_DOCTRINE §19 and the engine rule corrected (the dial move is read off the line, never from a class table). TERMINAL.md trued on his word: agy is the adversarial reviewer, other guests only when he names one.
