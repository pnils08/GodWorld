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

**Ruling (2026-12-17):** put to him — "the youngest children get no events of their own; shared moments stay on the parent's record naming the child; the child's dials follow the household's week." His answer: "Sounds right to me".

**The line.** "Youngest" = under school age: age < 5 from BirthYear and the sim year. 5 is the floor the youth engine already uses (`YOUTH_EVENT_LIMITS.MIN_AGE`, `runYouthEngine.js:43`); from 5 a child has a school week of their own. The wake floor (`MIN_WAKE_AGE` 7, `scripts/citizen-wake.js:90`) is a different thing — who can speak — and is not touched. Live: 13 citizens under 5, all with a HouseholdId and a DialState; 20 life-log rows on them in C119–C120.

**Part A — no line of their own.** One helper, `ownEventsMinAge_()` (returns 5) + `underOwnEventsAge_(birthYear, simYear)` in `utilities/`; the youth engine's floor reads the same helper. Every writer that can put a line on an under-5 row asks it and writes nothing:

| Writer | Today | Live rows C119–C120 |
|---|---|---|
| `runRelationshipEngine.js` eligibility loop | no age read | 2 |
| `runNeighborhoodEngine.js` event loop | no age read | 2 |
| `generateGenericCitizenMicroEvent.js` loop | no age read | 3 (Holiday / Background) |
| `generateCitizensEvents.js` `mirrorShared_` — the twin of an adult's shared moment | a minor takes child lines (`childLine_`) | 2 |
| `bondEngine.js` `noteBondConnectionShift_` / `appendBondLifeLine_` — "had not really talked to <parent>" | no age read | 2 |
| `generateCitizensEvents.js` household shared moment (HH pools, written to every member before the minor skip) | no age read | 0 seen |
| `runHouseholdEngine.js` | no age read (walk stops before any minor — spot 1.6) | 0 seen |

The build's first step is an inventory of every LifeHistory / LifeHistory_Log writer (grep the five code dirs) with its under-5 handling stated; the table above is the known set, not a proof of completeness. Record lines stay: a birth, an intake / Advancement row, a death. Lines already on a child's history stay as written.

**Part B — the parent keeps the moment.** No change: the adult who draws a child line still names the child (`withCandidates_` / `minorFitsLine_` unchanged); only the twin on the under-5 row is not written. The under-5 child is not marked active by it (already true for minors).

**Part C — the household carries the dials.** In the Phase-9 fold (`utilities/compressLifeHistory.js` `compressLifeHistory_`): the row loop already nets each citizen's new lines into per-dial nudges (`foldNewEntries_` → `applyCycleEffects_`). Added: while folding, the loop keeps per HouseholdId the sum of this Cycle's net nudges and the count of members aged 5+ (a member with no lines counts as zero). Under-5 rows are held to a second pass after the loop (row order must not matter) and take the household's mean per dial through the same path — settle, `lineScale`, `directShare`, `applyCycleEffects_` — so a child moves as one average member of the house did, never more. A child with no household or no member 5+ only settles. Dial_Moves names the kind `household`. One switch on World_Config, `householdCarriesChildOn`, seeded 0: off = today's code path exactly.

**Not in this leg:** ages 5–17 in the three old engines (their own picture, next); the household engine's row-0 walk (1.6); who a child line may name (1.3).

**Proof (one arm, C121 on a live sync, switch on):** 0 new life-log rows on the 13 under-5 POPIDs other than record tags; every under-5 child whose household moved has a `household` Dial_Moves row equal to the mean of its members' moves, and none without; parents' child lines still written and naming the child; switch off = PROD row for row; 0 new Engine_Errors. Unit: helper boundaries (4 / 5), second-pass order independence, a one-adult and a no-adult household.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Vet every audit claim against HEAD and the live sheets — five reports in `output/engine-sheet/2026-12-17-e413-vet/` | es (5 Sonnet readers) | done |
| 2 | Leg 1 — the youngest children (1.1, 1.2, 4.7): ruled 12-17; §Leg 1 written; agy review of the leg, then build (Opus agent on main), bench, live | es | review out |
| 3 | Settle K2 on one picture (2.1 Friction or 2.7 the 51 years) | es → him | not started |
| 4 | Settle K3 on one picture | es → him | not started |
| 5 | Settle K4 per spot (4.3 the stale paper first — a plain bug) | es → him | not started |
| 6 | Per settled kind: a build brief per spot (file, field ignored, pattern, the test that proves it), Opus agents on main, each diff read; one external review (agy, read-only brief); sandbox proof; live | es | not started |

## Acceptance

1. Per settled spot: a bench C121 read shows the line only on citizens whose record fits it (the read named in the spot's brief), 0 new Engine_Errors.
2. No pool or approved line removed; any line that stops reaching anyone is listed for him, not cut.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Feelings vs events audit | agy | `output/antigravity/2026-12-16-review-engine-feelings-vs-events.md` | HOLD; every claim vetted — A: 16 confirmed / 7 partly / 4 wrong / 1 fixed; B: 15 / 18 / 0; C: 49 / 12 / 2 wrong / 1 fixed / 1 not called; D: 11 / 9; E: 177 of 180 named rows active, gaps 2, 3, 5 confirmed, 1 and 4 partly |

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
