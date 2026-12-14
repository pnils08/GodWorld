# Faith congregations (engine.350) and leadership succession (engine.378): ground truth

Read-only collection, 2026-12-12. No code, doc or sheet changed.

**What was read.** The code at the cited lines on `main` @ 540ed22b9. The beats dump `output/beats/*.jsonl` (cycle 119, files dated Dec 6 19:49). The ledger snapshot `output/simulation_ledger_snapshot.jsonl` (1,085 rows, Dec 6 19:49, AsOf c119).

**What was not read.** The live sheets (no network). World_Config values and the live Event_Content_Ledger rows are therefore INFERRED wherever they appear.

**Ages.** Every age uses sim year 2042, from `simYearFromCycle_` at `phase01-config/advanceSimulationCalendar.js:331-335`: 2040 + ceil(c/52) − 1, which gives 2042 at C119 and at C120.

**Where the houses and their events live.** The houses are the rows of `Faith_Organizations`. `Faith_Ledger` is only the weekly event log.

**What changed after the snapshot.** Ledger cells written after Dec 6 are recorded in docs and not visible in the snapshot:
- 12-08: RoleType titles on 15 leaders (`output/research-build/2026-12-05-grok-scene/fix-map.md:207`).
- 12-08: CareerStage on 60 rows (`output/research-build/2026-12-08-stale-retired/plan.json`).
- `FormerEmployerBizId` column added (engine.369 Cut 2).

---

## 0. Where the rulings sit

The rulings are paraphrased here and are not quoted. Each one sits at the cited line.

| # | Ruling (date) | Where |
|---|---|---|
| R1 | 11-21. The Task 16 members-only cut is withdrawn and replaced. Faith works like school: each hood has one generic congregation with no denomination. Congregation size is not read from tracked citizens. | docs/plans/2026-11-16-every-saved-word-reaches-the-dials.md:956 |
| R2 | 11-21. The plan's own note records a hood's congregation size as **unruled**. It names sizing by a share of the hood's population only as a proposal. | same file :963 |
| R3 | 12-10. One generic congregation per hood. It may take a name, provided the name is not real-world Oakland. Houses open and close like businesses. Each hood carries a count of the citizens who belong. Keep it simple. The hold is released, and Task 16 is to be planned at pickup. The doc's own reading then adds a share-of-population count set on World_Config, to be confirmed at the plan; that part is the doc's reading, not the ruling. | same file :964 |
| R4 | 11-24. Faith events fire on members only (members-only mapping is correct). Who joins, and the dial behind it, is a gap in the join code (engine.367). | docs/plans/2026-11-21-a-moment-has-a-place.md:325 |
| R5 | 11-29. Faith houses with tradition names are a backlog item; the trigger is the owner's word, and the names are the owner's. | docs/plans/BACKLOG.md:509 |
| R6 | 11-23. Community programs are kept off the faith desk's morning (they are the reporter's sheet tool; commit 7109f6cf7). It still stands after the agy reconcile. | output/research-build/2026-12-05-grok-scene/fix-map.md:46 (§2), :69 (§7 B1) |
| R7 | Faith items in the fix-map's backlog index, unbuilt: MembersList names; the church's business row; Interfaith Council with no org row. | fix-map.md:75 (§7 F5) |
| R8 | 12-05. Vermeer is set Retired; the house keeps him as its named leader until succession exists. engine.378 is filed. | fix-map.md:158-163 (§8) |
| R9 | 12-06 / 12-08. Faith leaders' RoleType names their role. 15 titles were written 12-08, and Vermeer carries "Bishop, Cathedral of the Living Word". | fix-map.md:190, :207 |
| R10 | 12-08. The Active rows carrying the old age-65 "retired" CareerStage are settled by their record: 60 rows go retired → senior, including Solano, Han, Sterling, Goldstein and Bishop. | fix-map.md:178; docs/for-claude-review/2026-12-08-rb-note-es-stale-retired-settled.md:1-8; output/research-build/2026-12-08-stale-retired/plan.json |
| R11 | 12-09. Vermeer is left like the two retired players who keep their jobs (`retireeKeepsJob`). Who follows him belongs to engine.378. Built on branch `e369-task3`, not on main. | docs/plans/2026-12-08-retirement-is-a-whole-life-change.md:248 |
| R12 | 12-11. Schools hold: nothing about schools is touched. Paraphrased; recorded only in the ROLLOUT row and commit. | docs/engine/ROLLOUT_PLAN.md:28; commit 1f502cbcb |

## 0a. The 16 houses (Faith_Organizations C119 + Business_Ledger C119 + snapshot; ages in 2042)

BL figures are Employee_Count / Annual_Revenue / Growth_Rate.

| House | Hood | Congregation | BL row (staff/revenue/growth) | Leader (age, Status, residence) | Members on the ledger (age) |
|---|---|---|---|---|---|
| Telegraph Presbyterian Fellowship | Downtown | 450 | BIZ-00093 5/293,228/5.09 | POP-00753 Eunice Marston (57, Active, Downtown) | POP-00603 (39), POP-00335 (60) |
| Foothill Baptist Tabernacle | East Oakland | 5000 | BIZ-00078 26/2,421,433/3.08 | POP-00754 Ophelia Brenner (63, Active, Fruitvale) | — |
| Cathedral of the Living Word | Lake Merritt | 2000 | BIZ-00088 8/504,312/2.45 | POP-00755 Antoine Vermeer (71, **Retired**, Lake Merritt) | POP-01094 (61), POP-00665 (55), POP-00697 (40), POP-00211 (66) |
| St. Esperanza Parish | Fruitvale | 800 | BIZ-00081 11/788,009/4.72 | POP-00756 Ramon Solano (66, Active, Fruitvale) | — |
| Adams Point United Methodist | Adams Point | 300 | BIZ-00061 1/350,218/−0.93 | POP-00757 Daniel Han (68, Active, Lake Merritt) | — |
| New Covenant Pentecostal Assembly | West Oakland | 1200 | BIZ-00082 22/1,915,914/4.45 | POP-00758 Robert Jaston (63, Active, West Oakland) | POP-00327 (53), POP-00463 (51) |
| Temple Beth Or | Rockridge | 700 | BIZ-00085 12/960,110/3.04 | POP-00759 Naomi Sterling (67, Active, Rockridge) | POP-00124 (32), POP-00510 (53) |
| B'nai Tikvah Synagogue | Piedmont Ave | 250 | BIZ-00092 6/382,693/2.07 | POP-00760 Yael Bauer (50, Active, Piedmont Ave) | — |
| Temescal Islamic Center | Temescal | 600 | BIZ-00080 6/343,592/2.26 | POP-00761 Idris Karim (55, Active, Temescal) | — |
| Masjid An-Nur Oakland | East Oakland | 400 | BIZ-00079 5/262,227/2.85 | POP-00762 Aziz Rahimi (51, Active, Fruitvale) | — |
| Bay Pure Land Buddhist Temple | Chinatown | 300 | BIZ-00290 8/600,248/0.85 | POP-00763 Kenji Tanaka (45, Active, Chinatown) | POP-00816 (50) |
| Lake Merritt Mindfulness Sangha | Downtown | 500 | BIZ-00087 4/213,906/7.15 | POP-00764 Tao Lee (56, Active, Downtown) | POP-00224 (57), POP-00180 (52) |
| Bharat Mandir of the East Bay | Montclair (BL row: Piedmont Ave) | 400 | BIZ-00291 8/600,302/1.34 | POP-00765 Anand Krishnamurthy (44, Active, Rockridge) | — |
| Gurdwara Singh Sabha Fruitvale | Fruitvale | 350 | BIZ-00292 8/600,437/1.59 | POP-00766 Manjit Singh (49, Active, Fruitvale) | — |
| Or Hashalom Renewal Community | Grand Lake | 400 | BIZ-00293 8/600,321/1.18 | POP-00767 Miriam Goldstein (67, Active, Lake Merritt) | — |
| Lakeshore Unitarian Universalist Fellowship | Lake Merritt | 350 | BIZ-00084 9/624,525/1.79 | POP-00768 Eleanor Bishop (68, Active, Lake Merritt) | POP-00046 (43), POP-00079 (22), POP-00707 (54), POP-00783 (49) |

## A. engine.350 — "Faith like school"

### A1. Faith as it exists

| # | Fact | Evidence |
|---|---|---|
| 1 | `Faith_Organizations` has 16 rows. Header: Organization, FaithTradition, Neighborhood, Founded, Congregation, Leader, Character, ActiveStatus, LeaderPOPID, MembersList. All 16 rows read `active`. Congregation values run from 250 to 5,000 and sum to 14,000. | output/beats/Faith_Organizations.jsonl (16 rows) |
| 2 | The schema constant lists only the first 8 of those columns. LeaderPOPID was added by a hand-run script. MembersList is self-armed by `processFaithJoins_`. | utilities/ensureFaithLedger.js:32-41; scripts/integrateFaithLeaders.js:1-20; phase05-citizens/bondEngine.js:1160-1164 |
| 3 | Houses per hood: Downtown 2, Fruitvale 2, Lake Merritt 2, East Oakland 2; Temescal, West Oakland, Rockridge, Adams Point, Grand Lake, Piedmont Ave and Chinatown 1 each; Montclair 1. | Faith_Organizations.jsonl |
| 4 | 11 of the 22 hoods in `Neighborhood_Demographics` have no house: Laurel, Jack London, Brooklyn, Eastlake, Glenview, Dimond, Ivy Hill, San Antonio, Uptown, KONO, Baylight District. The snapshot puts 320 ledger rows in those 11 hoods. | Neighborhood_Demographics.jsonl (22 rows); snapshot count |
| 5 | Montclair is not a hood row. It is a ChildArea of Piedmont Ave, and no snapshot citizen has Neighborhood = Montclair. | Neighborhood_Map.jsonl (Piedmont Ave ChildAreas); snapshot |
| 6 | `Faith_Ledger` has 265 rows from C78 to C119, all Status `occurred`. Header: Timestamp, Cycle, Organization, FaithTradition, EventType, EventDescription, Neighborhood, Attendance, Status. 33 distinct Organization names appear: the 16 houses, plus "Interfaith Council" (last seen C115), plus 16 legacy names whose last rows are C79–C93. From C82 on there are exactly 5 rows per Cycle. | Faith_Ledger.jsonl; utilities/ensureFaithLedger.js:20-30 |
| 7 | **Event writer.** `runFaithEventsEngine_` runs at Phase4-FaithEvents. | phase01-config/godWorldEngine2.js:708 / :2439 |
| 8 | Per house, per Cycle, the base odds are: holy day 0.7 when the tradition has one that month; service 0.4; program 0.25; outreach 0.15; crisis 0.05, only when a crisis is detected. Four things move them. Season multiplies service, program, outreach and holy-day odds. A program is ×1.3 when Congregation > 300. Outreach is ×1.4 when city sentiment < −0.2. A crisis is ×2 when Congregation > 500. Interfaith events run 0–2 a Cycle. The whole city is then capped at 5 events, ordered crisis > holy_day > interfaith > program. | phase04-events/faithEventsEngine.js:39-66, 247-334 (:274, :287-289, :302-304, :318-320), 344-386, 148-157 |
| 9 | Attendance = Congregation × 0.3 × a type multiplier × 0.8–1.2. Congregation has no engine writer. It is read at ensureFaithLedger.js:426 and from nowhere else in phase*/utilities/lib. | utilities/ensureFaithLedger.js:641-657; grep `'Congregation'` |
| 10 | Holy days exist only for the Christian and Unitarian traditions (Easter and Christmas). Every other tradition has none. | utilities/ensureFaithLedger.js:308-322 |
| 11 | Each emitted event produces three things: a hood pulse (`Faith`, or `Faith-Crisis` for a crisis); a ripple (0.01, or 0.02 for a crisis); and an entry in `S.faithEvents.events` and `S.worldEvents` (domain FAITH). | faithEventsEngine.js:168-230; utilities/neighborhoodPulseMap.js:46-47 |
| 12 | **What a drawn faith line is.** `faithPool_` gives a citizen up to 2 lines a Cycle. The lines come only from this Cycle's faith events in the citizen's own hood, matched by exact string: `fev.neighborhood !== neighborhood`, where neighborhood is the raw ledger cell. | phase05-citizens/generateCitizensEvents.js:2594-2622, 3660, 3963-3966 |
| 13 | Each such line carries `source:faith` and a signed dial tag: warmth up, or composure up for a service. A line also carries `place:<BIZ_ID>` when the house's name is on Business_Ledger. | generateCitizensEvents.js:2603-2619 |
| 14 | Faith-line content can also come from Event_Content_Ledger rows. The loader whitelists `source:faith` (loadEventContentLedger.js:49). The snapshot shows `[Faith]` lines this code does not write, for example the "incense … temple doors" line on POP-00046, POP-00211 and others. Which ECL rows carry `source:faith` is INFERRED: the live tab was not read. | loadEventContentLedger.js:47-56; snapshot LifeHistory |
| 15 | A drawn line tagged `source:faith` does three things: it routes to the `Faith` kind (generateCitizensEvents.js:1323); it pulses the hood sentiment +1 (neighborhoodPulseMap.js:74); and it pushes `{popId, hood}` to `S.faithExposures` (generateCitizensEvents.js:4960-4963). This happens whether or not the citizen is a member. Each line is logged graded, e.g. `Faith-Warmth-Up-S\|source:faith\|faith:holy-day`: 5 rows at C118 and 3 at C119 in LifeHistory_Log, and Faith is graded-only (generateCitizensEvents.js:2592-2593). Beside that, the bare `Faith` kind map reads warmth +3, composure +2. | utilities/citizenDialMap.js:96; output/beats/LifeHistory_Log.jsonl |
| 15a | The Montclair house's events carry Neighborhood "Montclair". No ledger citizen's Neighborhood is "Montclair", and both the fan-out and the join compare exact strings. So that house's events reach no citizen, and nobody can join it. | generateCitizensEvents.js:2600; bondEngine.js:1190; snapshot |
| 16 | **The 8% join roll.** `processFaithJoins_` runs at Phase5-Bonds, after Phase5-CitizenEvents (godWorldEngine2.js:761 → 771). For each exposure, a citizen not already in any MembersList rolls `FAITH_JOIN_CHANCE` 0.08. The house they join is **a random active house in their own hood**, not necessarily the house whose event they drew. Example: POP-00665 drew a Lakeshore UU program line and joined Cathedral of the Living Word, Y3C7. A citizen with no house in their hood never joins. Members drift at 0.003 per member per Cycle. Writes: a life line `[Faith]` / `[Faith-Drift]`, a 0.01 `faith-join` ripple, and a direct `setValue` of MembersList. `S.faithJoins` is set and nothing reads it (grep). | phase05-citizens/bondEngine.js:1145-1251, 356; snapshot POP-00665 |
| 17 | MembersList holds 17 POPIDs across 7 houses (Telegraph 2, Cathedral 4, New Covenant 2, Temple Beth Or 2, Bay Pure Land 1, Sangha 2, Lakeshore 4). 9 houses have none. The snapshot carries 12 "joined the congregation" lines and one drift (POP-00244). | Faith_Organizations.jsonl; snapshot |
| 18 | **What membership gives a member's week.** The `$CONGREGATION` slot and the `place:congregation` tag place a line at the member's own house, and a non-member is never offered the line (generateCitizensEvents.js:2035-2037, 2064-2078, 4454-4456, 4886-4891). The content DSL has no member or congregation term: `CONTENT_LEDGER_DSL_FIELDS` at loadEventContentLedger.js:77-110 lists wealth, children, …, employer, clock, tier, heritage and no faith term. | as cited |
| 19 | Members are never dropped when they move hoods. POP-01094 lives in West Oakland and is on the Lake Merritt Cathedral list. | bondEngine.js:1166-1171 (no hood check on existing members); snapshot |
| 20 | **ActiveStatus is read seven different ways** (see the A1a table below). | as cited there |
| 21 | **Faith houses on Business_Ledger.** All 16 have a row with a matching Name: BIZ-00061, 00078–00082, 00084, 00085, 00087, 00088, 00092, 00093, 00290–00293. Sector reads "Faith Organization" on 13 rows, "Faith / Methodist" (00061), "Synagogue" (00092) and "Church" (00093). Employee_Count runs 1–26, Annual_Revenue 213,906–2,421,433. Bharat Mandir's BL row says Piedmont Ave; its Faith_Organizations row says Montclair. | output/beats/Business_Ledger.jsonl |
| 22 | Key_Personnel names the leader on three rows: BIZ-00088 "Bishop Antoine Vermeer (POP-00755)", BIZ-00079 "Imam Aziz Rahimi (POP-00762)", and BIZ-00061 "Rev. Daniel Han" (no POPID). The other 13 are blank. | Business_Ledger.jsonl |
| 23 | The business engine already classes faith rows. `BIZ_SECTOR_CLASSES` has a `faith` class (faith, church, temple, mosque, synagogue, congregation, ministry, parish), mint size emp 8 / sal 52,000 / rev 600,000. There are `bizVol_faith` and `bizClassMiddle_faith` dials. | phase05-citizens/applyBusinessDynamics.js:84, 63, 73, 102, 211 |
| 24 | **Leaders on the ledger** (snapshot): all 16 LeaderPOPIDs are Tier 2, CIV no, ClockMode ENGINE. 15 have EmployerBizId = their own house; Tao Lee POP-00764 is on BIZ-00028. On the snapshot, RoleType reads "Senior Pastor / Faith Leader" on 15 rows and "Community Organizer" on Tao Lee. The 12-08 titles are in fix-map:207 and not in the snapshot. | snapshot; fix-map.md:98-99 (employer fix 12-05), :207 |
| 25 | **No faith chaos car.** `output/beats/Chaos_Cars.jsonl` has 0 "faith" matches. Of the chaos code files, phase04-events/chaosCarsEngine.js, utilities/chaosCarsConfig.js, utilities/chaosCarsDecay.js and utilities/saveChaosCars.js have 0 "faith" matches. | `grep -lic faith` on each |
| 26 | Six Community_Programs rows are named for a house: PRG-022 and PRG-023 (Foothill food pantry, seniors lunch); PRG-024 (New Covenant seniors lunch); PRG-025 (Masjid An-Nur emergency fund); PRG-026 (Temescal Islamic Center food pantry); PRG-030 (Foothill academy). All are active, and all have Founder_POPID blank. | output/beats/Community_Programs.jsonl (34 rows) |
| 27 | Every engine file with the word "faith" (`grep -rlic faith phase* utilities lib`, tests excluded) is accounted for. Four do the faith-specific work: faithEventsEngine, ensureFaithLedger, bondEngine and generateCitizensEvents. The rest use the word without touching the faith tabs: field and sector maps for faith jobs (`Faith & Community` in runCareerEngine.js:85, generationalWealthEngine.js:913/926, educationCareerEngine.js:994/1098/1112, godWorldEngine2.js:1888-1910, processAdvancementIntake.js:83/2725); the business faith class (applyBusinessDynamics.js, engine94SheetContract.js:71/120); routing of the FAITH domain to the culture desk and Graye (storyHook.js:116, 187; priorityEngine.js:53; bylineEngine.js:49; rosterLookup.js:326); a FAITH texture sub-cap (applyStorySeeds.js:1392); seed backdrop (buildContractSeeds.js); the migration anchor; the title regex (updateCivicApprovalRatings.js:1626); the pulse and dial maps; and comments or texture only (generateCrisisSpikes.js:28, v3NeighborhoodWriter.js:74, tier1EssenceEvents.js, citizenMemory.js:399, restoreCarryForward103.js, canonNeighborhoods.js:30, jobStatementRows.js:44, reflectionClassifier.js:50, photoGenerator.js:213, canonBlocklist.js). None of them writes Faith_Organizations or Faith_Ledger. | grep, each file opened at the hit |
| 28 | No engine path appends a Faith_Organizations row (no append or `setValues` on that tab in phase*/utilities/lib). The heritage path has never opened a faith business: no BL row has Sector "Community Organization", and the two "Fellowship" names are canon houses. | grep; Business_Ledger.jsonl |

#### A1a. ActiveStatus: one table

| Reader | Test | `closed` | `inactive` |
|---|---|---|---|
| faithEventsEngine.js:120 | `=== 'inactive'` | still generates events | skipped |
| bondEngine.js:1188-1189 (join candidates) | `indexOf('active') < 0` → skip | skipped | **kept** ("inactive" contains "active") |
| generateCitizensEvents.js:2069-2071 (places) | `indexOf('active')<0` then `indexOf('inactive')>=0` | skipped | skipped |
| migrationTrackingEngine.js:679 (anchor) | `!== 'active'` | not anchored | not anchored |
| buildContractSeeds.js:557 | `/inactive\|closed\|defunct/` | excluded | excluded |
| scripts/buildFaithSlice.js:73 | `/inactive\|closed/` | excluded | excluded |
| ensureFaithLedger.js:446 / :460 (no callers) | `=== 'active'` | excluded | excluded |

### A2. "Like school": the school model as code holds it

| # | Fact | Evidence |
|---|---|---|
| 1 | No per-school rows exist. The hood row carries the school: Students, SchoolQualityIndex, GraduationRate, CollegeReadinessRate, TeacherQuality, Funding. Adults, Seniors, Unemployed and Sick sit beside them. | Neighborhood_Demographics.jsonl header |
| 2 | Students is a hood head-count. It is not built from ledger children. Each Cycle it moves by migration × the hood's age mix, plus ±1 dice: student→adult at 0.1, birth at 0.03. | phase03-population/updateNeighborhoodDemographics.js:191-219, 294-314 |
| 3 | The school columns drift each Cycle from causes (pressure, crime, funding, initiatives) and are read from no head-count. | updateNeighborhoodDemographics.js:810-830 (drift reads funding/pressure/crime); no Students/Adults/Seniors read in 812-960 |
| 4 | **Public.** Each tracked child (<18, in a household) carries SchoolQuality = their hood's SchoolQualityIndex, +1 for an Established+ heritage line, cap 10. Sports-layer rows are skipped. | phase05-citizens/educationCareerEngine.js:857-905 |
| 5 | **Private.** A household is private when its adults' summed NetWorth is strictly over the median of its hood's Active households (`schoolPathPlan_`). The mark is written to Household_Ledger SchoolPath / SchoolPathCycle. Each adult pays a quarterly bill: children 5–17 × `privateSchoolYearlyCost`/4 × hood rent ratio, through `cityChargeNetWorth_`, with a "[Family] paid $… at private school in <hood>" line. A private child reads `privateSchoolQuality`. When `privateSchoolYearlyCost` is 0, nobody is private. | phase05-citizens/generationalWealthEngine.js:2090-2145, 2145-2279; educationCareerEngine.js:707-724, 864 |
| 6 | **Who attends what, without naming each child.** The hood count (Students) is the city's pupils. Tracked children carry a score, and the path is a household mark. No code names a school per child. | as above |
| 7 | School places in code: a generic "an Oakland City Schools high school in <hood>" for 6 hoods, used only for school-wide events. On Business_Ledger: one district (BIZ-00016 Oakland City Schools, City-wide, 5,201 staff), BIZ-00035, a Laurel campus BIZ-00284, and BIZ-00226 Hillside Preparatory (Sector "Private School"). No engine school code reads BIZ-00226 (grep `schoolPublicBizIds` / private place: 0 hits). | phase05-citizens/runYouthEngine.js:76-93; Business_Ledger.jsonl |
| 8 | `postPublicSchools_` is on main: bills Students × `publicSchoolYearlyCostPerChild`/4 × rent ratio to the treasury, sets Funding. It returns null when the dial is ≤ 0. The live dial reads 0 per the p133 plan G10 (INFERRED, not read). | updateNeighborhoodDemographics.js:323, 758-807 |
| 9 | **The schools hold.** The engine.396 row records a hold: schools are left untouched, and PROD @255 stays as it is. Commit 1f502cbcb (2026-12-11) wrote that hold in, in the owner's words, adding no bench, no push and no live write. Before the hold, the row recorded the private bill on and K–8 off; those live values are INFERRED, since World_Config was not read. The schools plan file carries no hold line. civic.43 (board seating and its rename) is held under the same hold. Unmerged branches behind it: `e396-nopay` (the `postPublicSchools_` retirement, plan :77) and `e396-billline`. | docs/engine/ROLLOUT_PLAN.md:28, :14; `git show 1f502cbcb`; `git branch --no-merged main` |

### A3. "Opens and closes like a business": what the code does

| # | Fact | Evidence |
|---|---|---|
| 1 | **Opening paths** (all through `queueAppendIntent_` to Business_Ledger): (a) a heritage line stakes a business born in the family's field. `Faith & Community` births a "<Family> Fellowship", Sector "Community Organization", cls faith. (b) A passed civic motion stands up a place at the class mint size (`civicStandUp_`). The owner door assigns owners to existing rows only and excludes faith sectors. | generationalWealthEngine.js:3703-3766; applyBusinessDynamics.js:118, 197-203; civicInitiativeEngine.js:194-215; processAdvancementIntake.js:2719-2726 |
| 2 | An opening leaves: the BL row, a founder line in the staker's LifeHistory, a HERITAGE_BUSINESS_OPENING hook, and BusinessesOwned on the lineage. | generationalWealthEngine.js:3738-3762 |
| 3 | **Closing.** `applyBusinessDynamics_` closes a row when its decline streak ≥ `bizClosureStreak` (+ owner room) AND revenue < `bizClosureRevenueFloorPct`% of the class mint revenue (faith: 600,000). The streak counts consecutive Cycles of negative growth (:587). Seeds: streak 8, floor 40% (240,000 for faith), shedding starts at a 4-Cycle streak. An institution that settles instead of following its hood needs 1,000 staff, which no house has (engine94SheetContract.js:68-69, 87, 89). Live World_Config values are INFERRED. No faith or sector exemption appears in the loop. At C119 Adams Point UM is the one house with negative growth (−0.93), and the Sangha's revenue (213,906) is under the seeded floor while its growth is positive. | applyBusinessDynamics.js:41-50, 587, 773-885 (closure test :876-878) |
| 4 | A closing row gets growth pinned at the floor, sheds its stated headcount, sends a BUSINESS world event and an economic ripple, and adds a "[RoutineRetrenched] watched <biz> close its doors" line to Key_Personnel owners. | applyBusinessDynamics.js:879-917, 356-392 |
| 5 | **What happens to its people.** The career engine's headcount reconcile fires up to 2 Active tracked workers per business per Cycle when the tracked count exceeds the stated count. It has **no tier gate**: a Tier-2 leader employed at the house is in scope. Each firing writes a Career-Layoff line, cuts income 12–20%, and clears the employer. The employer-success layoff path does exclude Tier 1–2. | phase05-citizens/runCareerEngine.js:1058-1070, 2191-2225; :436-447 |
| 6 | `archiveClosedBusinesses_` (Phase 11) copies the row to Business_Archive once stated = 0 and no Active tracked worker remains. It writes ArchiveReason `closed`, ExitCycle and ClosedCycle, then removes the row. BIZ-IDs are never reissued. | applyBusinessDynamics.js:1020-1100, 206 |
| 7 | Business_Archive holds 5 rows. Two are faith rows, but they are `canon-duplicate-of:` exits (C108), not closures. Three are dental closures (C117–C118). | output/beats/Business_Archive.jsonl |
| 8 | **Nothing ties a BL faith closure to Faith_Organizations.** No closure code reads or writes that tab (grep). A house closed on BL would keep ActiveStatus `active` and keep generating events. | grep; faithEventsEngine.js:120 |

### A4. Head-counts the faith and school paths read

| # | Fact | Evidence |
|---|---|---|
| 1 | No faith engine path reads a hood head-count. Events read `org.congregation`; joins read no count. | faithEventsEngine.js:79-233; bondEngine.js:1148-1251 |
| 2 | School paths that read a head-count: `postPublicSchools_` reads `demographics[hood].students`, which is sized by the hood count. `buildSchoolsSlice.js` prints Students and its week-over-week move. The p133 plan's Task 3 adds the version guard to `prevTabRows`. | updateNeighborhoodDemographics.js:774-776; scripts/buildSchoolsSlice.js:84-121; p133 plan G8, G10 |
| 3 | **Size comparison, C119 (with `k` = 9.216).** The C119 table sums to 44,781 people; p133 G1 gives the city as 412,688, so `k` = 9.216. Today, each hood's summed Congregation sits beside its table people (Students + Adults + Seniors) and that figure × `k`. East Oakland: 5,400 vs 2,399 (×k 22,109). Lake Merritt: 2,350 vs 616 (5,677). Downtown: 950 vs 2,817 (25,961). Temescal: 600 vs 2,784 (25,657). Today's Congregation already exceeds the hood's table people in East Oakland and in Lake Merritt. | Faith_Organizations.jsonl; Neighborhood_Demographics.jsonl; docs/plans/2026-12-12-the-hood-table-counts-every-resident.md G1 |
| 4 | The p133 tie is not on main. It sits on unmerged branch `p133-one-city`, Task 1 of the plan. | `git branch --no-merged main`; p133 plan Tasks |

### A5. Readers of faith

| # | Fact | Evidence |
|---|---|---|
| 1 | `buildFaithSlice.js` (FAITH-SLICE-5) feeds Elliot Graye with: the last 7 Cycles of Faith_Ledger (≤40, crisis first); every non-closed house with its tradition, hood, Congregation, age of house, "led today by <Leader>", "<n> members on the ledger" and Character; every `POP-` LeaderPOPID as a person; and this Cycle's `source:faith` LifeHistory_Log rows. | scripts/buildFaithSlice.js:57-120 |
| 2 | Seat files (read only): the elliot-graye SEAT gives `sheet_read` on Faith_Organizations and Faith_Ledger, and `ask_worker` with the Deputy Mayor for community development answering for faith communities. That worker reads Faith_Organizations (Organization, FaithTradition, Neighborhood, Congregation, Leader, ActiveStatus) and FAITH events. The culture-desk LENS names a Buddhist temple in Eastlake, a hood with no house. | .claude/agents/elliot-graye/SEAT.md:3-12; scripts/workerWake.js:484-492; .claude/agents/culture-desk/LENS.md:55 |
| 3 | `lib/discordLookups.js` has **no** faith lookup (grep "faith": 0). The MCP `lookup_faith_org` searches Supermemory `wd-faith` cards built by `scripts/buildFaithCards.js`. `dashboard/server.js:1612-1620` serves `/api/faith` from the live tab. | scripts/godworld-mcp.py:794-800 |
| 4 | Story seeds: `buildContractSeeds` indexes active houses by hood as backdrop `OtherEntities`. `faith-event` and `faith-join` ripples are COMMUNITY seeds, surge at 3. | phase07-evening-media/buildContractSeeds.js:48-49, 96, 103, 544-566 |
| 5 | Canon: INSTITUTIONS §Faith says no real churches and no real clergy. Its substitution table maps the 16 houses and leaders. Every named house in that table has a Faith_Organizations row and a Business_Ledger row. | docs/canon/INSTITUTIONS.md:232-262; Business_Ledger.jsonl |

---

## B. engine.378: Leadership succession

### B1. Where a leader is recorded and what happens when they leave

| # | Fact | Evidence |
|---|---|---|
| 1 | A leader is held in four places: Faith_Organizations Leader (titled name) and LeaderPOPID; BL Key_Personnel (3 of 16); Simulation_Ledger EmployerBizId (own house on 15); and RoleType. No faith leader is on Civic_Office_Ledger. | Faith_Organizations.jsonl; Business_Ledger.jsonl; snapshot; Civic_Office_Ledger.jsonl (0 matches) |
| 2 | **No engine path writes Leader or LeaderPOPID.** Only `migrationTrackingEngine.js:677` reads LeaderPOPID in the engine; Leader is read at ensureFaithLedger.js:427. The only writers are the hand-run scripts `integrateFaithLeaders.js` and `applyFaithCanonSubsP3.js`. | grep `'LeaderPOPID'`/`'Leader'` in phase*/utilities/lib |
| 3 | `getFaithLeader_` reads the hard-coded seed constant (legacy names) and has no callers. | utilities/ensureFaithLedger.js:665-672; grep |
| 4 | **Retirement.** `checkRetirement_` fires from age 68 (`AGE_RANGES.RETIREMENT.min`) at 2%/Cycle (5% at 70+; halved at Tier ≥ 4; ×2 December, ×1.5 January). It never fires twice. It is limited citywide to 1 a Cycle, or 2 in months 12 and 1 (`getSeasonalLimits_`). Only Status Active rows, and not CIV rows, roll. | phase04-events/generationalEventsEngine.js:1420-1440, 83, 972-989, 657 |
| 5 | On a retirement the branch writes Status "Retired" (engine.377, LIVE stage 104 @239). It then runs `applyRetirementLife_` (engine.369 Cut 2, LIVE stage 106 @241): EmployerBizId → FormerEmployerBizId and blanked; RoleType → "Retired <title>"; CareerStage retired; Tier 3–4 income becomes a pension. | generationalEventsEngine.js:655-686, 1442-1486; docs/reference/DEPLOY_HISTORY.md:76, :80 |
| 6 | So a leader who retires today loses the employer link to the house and takes a "Retired" title, while Faith_Organizations Leader/LeaderPOPID and Key_Personnel stay untouched. All 16 leaders are Tier 2, so the pension step leaves their Income alone (`t !== 1 && t !== 2`). The retired title still matches the wealth engine's faith-field rule, which allows an optional `retired` prefix. | generationalEventsEngine.js:1469; generationalWealthEngine.js:913; B1.2 |
| 7 | `triggerRetirementCascade_` opens a 30% "power-vacuum" arc. Its text is "<name>'s retirement leaves a void in leadership." It names no institution, no successor, and makes no sheet write. | generationalEventsEngine.js:1720-1749 |
| 8 | **Death.** `checkDeath_` runs at 0.001/Cycle at 65+, 0.005 at 75+, and up (more with a [Health] line, in winter, or on a stress holiday). Status becomes "deceased". `triggerDeathCascade_` severs bonds, sets grief, opens a power-vacuum arc for Tier ≤ 2, 20% opens an inheritance arc, and widows the spouse. None of it touches an institution. | generationalEventsEngine.js:1488-1500, 688-696, 1751-1830 |
| 9 | A deceased (or traded) row leaves Simulation_Ledger at Phase11-CitizenArchive. When that happens to a leader, LeaderPOPID still names them, and the faith slice's fallback (`K.person(popid, Leader, 'Faith leader', …)`) would still list them as a person when no profile resolves. That fallback behaviour is INFERRED: `K.person` was not opened. | godWorldEngine2.js:988 / :2694; utilities/archiveCitizenExits.js:53; scripts/buildFaithSlice.js:103 |
| 10 | Phase order: ApprovalRatings (741) → BusinessDynamics (745) → Career (748) → Generational (752) → CitizenEvents (761) → Bonds (771) → GenerationalWealth (774) → EducationCareer (775) → MigrationTracking (777) → Phase 11 archives (987-988). | phase01-config/godWorldEngine2.js |
| 11 | The migration anchor protects every active house's LeaderPOPID from relocation whatever that citizen's Status is. Retired Vermeer is still anchored. | migrationTrackingEngine.js:667-704 |
| 12 | **engine.369 Task 3** (branch `e369-task3`, not on main; ROLLOUT :75 blocked to after the C120 read) seeds World_Config `retireeKeepsJob` = POP-00128, POP-00129, POP-00755. The bench shows Vermeer keeping BIZ-00088 and "Bishop, Cathedral of the Living Word". That is ruling 15 of 2026-12-09, which leaves who follows him to engine.378. | docs/plans/2026-12-08-retirement-is-a-whole-life-change.md:134, :248; output/engine-sheet/2026-12-10-e369-task3-s113/check-c120.out:2, :12 |
| 13 | The faith slice prints "led today by <Leader>" from the tab cell whatever the person's Status. | scripts/buildFaithSlice.js:90, 99-105 |

### B2. Existing succession paths for other seats

| # | Fact | Evidence |
|---|---|---|
| 1 | **Civic seats (the one live succession).** This covers COUNCIL / MAYOR / BOARD-OUSD only. When the office row or the holder's ledger row reads retired or deceased, or the seat is vacant: first the seat's own named challenger, else `pickCampaignChallenger_`. The pick is seated the same Cycle through `seatSuccessor`, which writes Holder, PopId, VotingPower yes, Approval 50 and Status active by Phase-10 intents. It adds a CIVIC_SEAT_FILLED hook plus a ripple. | phase05-citizens/updateCivicApprovalRatings.js:707-723, 743-800 |
| 2 | If nobody qualifies, the seat goes Holder TBD / vacant with a CIVIC_LEFT_OFFICE hook, and a vacant seat retries every Cycle. | updateCivicApprovalRatings.js:800-836 |
| 3 | `turnoverLedger_` sets the successor's CIV to yes and RoleType to the title, and the departed holder's CIV to no. On a demotion only, the departed holder becomes "Former <title>". | updateCivicApprovalRatings.js:1540-1557 |
| 4 | The civic scorer takes Active, non-CIV, Tier 2–4, age 25–70 rows that pass the dial bars. Nothing excludes a current LeaderPOPID. `CIVIC_ROLE_RE_` matches pastor, rabbi, imam, bishop, reverend, father, pandit and bhai. A faith leader can be picked for council while still leading a house (the +20 civic-role weight is INFERRED from the plan's description; the regex was read). | updateCivicApprovalRatings.js:1707-1747, 1626 |
| 5 | Because ApprovalRatings runs before Generational, a holder retired or killed this Cycle is caught next Cycle. | godWorldEngine2.js:741, 752 |
| 6 | **Business owners.** Key_Personnel is the ownership link. `applyOwnerDraw_` skips a deceased owner. The one engine writer of Key_Personnel, `wireBusinessOwners_`, skips any cell that is not blank, so nothing clears or refills an existing cell. The owner door draws only blank-Key_Personnel rows and never a faith sector. | generationalWealthEngine.js:1268-1295; processAdvancementIntake.js:2894-2920 (skip :2913), 2719-2745 |
| 7 | **Household head.** When a couple splits, headship passes to the one who stays, and the next reconcile rebuilds the head from an adult member. No other "successor / succession" code exists outside civic seats (`grep -rli successor\|succession` in phase*/utilities/lib: godWorldEngine2.js comment, updateCivicApprovalRatings.js, initiativePhaseContract.js comment). No team manager or coach seat has a succession path. | phase05-citizens/householdFormationEngine.js:1142-1149, 1162-1164; grep |

### B3. The people (snapshot, ages in 2042)

| # | Fact | Evidence |
|---|---|---|
| 1 | Leaders by age: Vermeer 71 (Status **Retired** on the snapshot, [Retirement] line C112, EmployerBizId still BIZ-00088); Han 68; Bishop 68; Sterling 67; Goldstein 67; Solano 66; Brenner 63; Jaston 63; Marston 57; Lee 56; Karim 55; Rahimi 51; Bauer 50; Singh 49; Tanaka 45; Krishnamurthy 44. | snapshot BirthYear/Status |
| 2 | **8 leaders are 60 or older.** Retirement-eligible now (Active, ≥ 68): Han and Bishop. All 15 non-Vermeer leaders are Status Active. | snapshot; generationalEventsEngine.js:83 |
| 3 | CareerStage on the snapshot reads "retired" on Vermeer, Solano, Han, Sterling, Goldstein and Bishop. On 12-08 the five other than Vermeer were moved to "senior" on live, so live CareerStage `retired` is Vermeer alone (INFERRED; the live sheet was not read). | snapshot; output/research-build/2026-12-08-stale-retired/plan.json |
| 4 | Leaders whose residence is not their house's hood: Brenner (Fruitvale / East Oakland), Han (Lake Merritt / Adams Point), Rahimi (Fruitvale / East Oakland), Krishnamurthy (Rockridge / Montclair), Goldstein (Lake Merritt / Grand Lake). | snapshot vs Faith_Organizations.jsonl |
| 5 | **The 16 leaders not in MembersList: confirmed.** 0 of the 16 LeaderPOPIDs appear in any MembersList. The gap in code: MembersList grows only from `S.faithExposures` rolls (bondEngine.js:1181-1197). `memberOf` is built from MembersList alone (:1165-1171), so a leader is never seeded as a member. Because they are not in `memberOf`, a leader who draws a faith line can roll to join any house in their residence hood, including another house. | Faith_Organizations.jsonl; bondEngine.js |
| 6 | Members (17), all Active, ages 22–66: POP-00603 (39), 00335 (60), 01094 (61), 00665 (55), 00697 (40), 00211 (66), 00327 (53), 00463 (51), 00124 (32), 00510 (53), 00816 (50), 00224 (57), 00180 (52), 00046 (43), 00079 (22), 00707 (54), 00783 (49). | snapshot |
| 7 | Ledger staff at a house other than its leader: 1 (POP-01048, Telegraph Presbyterian). | snapshot EmployerBizId |
| 8 | Faith-titled RoleTypes outside the 16: POP-00734 (parish priest, BIZ-00028, in no house) and POP-00954 (titled "Rev. Han", BIZ-00028, in no house). | snapshot |

---

## Claims in the docs that no longer hold

**Succession plan** (`docs/plans/2026-12-06-leadership-succession.md`):
- It says the retirement branch does not write Status and that this is owed to engine.377. It now writes "Retired": generationalEventsEngine.js:665-672, LIVE @239.
- It predates engine.369 Cut 2 (LIVE @241). A retirement now blanks EmployerBizId into FormerEmployerBizId and prefixes the title "Retired ", so a retiring leader leaves the house's payroll while the house still names them leader.
- Its count of 15 of 16 leaders on the generic pastor RoleType is stale: titles were written 12-08 (fix-map:207).
- Its count of 6 of 16 on CareerStage retired is stale: five were moved to senior 12-08.
- It says 2 retirements a Cycle in December/January; that still holds (:988).
- Pre-mortem 1 (engine.377 not yet live) no longer applies.

**Line numbers.** Every line number cited in the succession plan, the Task 16 section of `docs/plans/2026-11-16-every-saved-word-reaches-the-dials.md` and the kimi engine.248 doc has shifted:

| Item | Cited | Now |
|---|---|---|
| `checkRetirement_` | 1378 | 1420 |
| Retirement branch | 642-652 | 655-686 |
| `triggerRetirementCascade_` | 1632 | 1720 |
| `triggerDeathCascade_` | 1663 | 1751 |
| `getSeasonalLimits_` | 942 | 972 |
| `processFaithJoins_` | 997 / 998 / 1142 | 1148 |
| `processFaithJoins_` call | 326 | 356 |
| Faith exposure push | generateCitizensEvents 4063 | 4962 |
| `faithPool_` | 2064-2088 | 2594-2622 |
| Migration anchor | 701-713 | 667-704 |
| `pickCampaignChallenger_` | 1968 | 1979 |
| Office scorer | 1696 | 1707 |
| `turnoverLedger_` | 1531 | 1540 |
| `applyOwnerDraw_` | 1117 | 1268 |
| `Faith` dial map | citizenDialMap 94 | 96 |
| Phase calls | 737 / 748 / 767 / 981 | 741 / 752 / 771 / 988 |

**engine.248 pointer doc** (`docs/research/2026-09-10-kimi-faith-lane-routing.md:143-145`):
- All 16 leaders on BIZ-00028: 15 were repointed 12-05; Tao Lee remains on BIZ-00028.
- Karim living in Rockridge: the snapshot reads Temescal.
- 15 POPIDs in MembersList: now 17.
- Six faith-run programs: still six (PRG-022–026, 030).

**INSTITUTIONS.md:**
- :308 (BIZ-00028 shared employer) is stale for 15 of 16.
- :310 lists 4 FO/SL hood-drift rows; the snapshot shows 5 (adds Krishnamurthy).

**Other docs:**
- **G-EC72 (11-24):** five congregations had no same-name ledger row. All 16 now have Business_Ledger rows (a-moment-has-a-place plan :324).
- **Task 16 read (11-21, every-saved-word plan):**
  - The 6 houses with members (:935) are now 7.
  - The seeded-constant reading of Congregation (:958) is only half right. The constant is a fallback used only when the tab is empty (ensureFaithLedger.js:393-406), and the live tab's Congregation cells have no engine writer.
- **Schools plan :77:** it records `postPublicSchools_` as retired. That retirement sits on unmerged branch `e396-nopay`; main still calls it (updateNeighborhoodDemographics.js:323).
- **SHEETS_MANIFEST.md:51:** it calls Faith_Organizations a tab of static definitions. MembersList is engine-written each Cycle (bondEngine.js:1246-1248; manifest :196 lists that carve-out).

**This brief's own premises:**
- Faith_Ledger as the house tab: the houses are on Faith_Organizations.
- Faith lookups in lib/discordLookups.js: there are none.
- The private-school function's real name: it is `collectPrivateSchool_`, as named.

## What the code cannot answer

**engine.350:**
1. When each hood carries one generic congregation, what becomes of the 16 named houses (including the second house in the four hoods that hold two), their Business_Ledger rows, their leaders and their members?
2. What makes a hood's member count rise or fall from one week to the next?
3. Does a tracked citizen's own membership and the join roll stay, and if so, is it membership in the hood's generic congregation?
4. What opens a new congregation in a hood and what closes one: the business rules on its Business_Ledger row, its member count, or something else?
5. Does a generic congregation have a leader who is a ledger citizen?
6. When a congregation closes, what happens to its members and its leader?

**engine.378:**
1. Is succession built for today's 16 named houses, or only for the congregations engine.350 makes?
2. Who can become a house's next leader?
3. Does a house get its new leader the week the old one leaves, or later?
4. Besides retiring or dying, does anything else end a leader's tenure: moving away, a long hospital stay, custody, or taking a council seat?
5. What does a leader who steps down keep: their title, a place in the congregation, their tie to the house?
6. Where does a new leader's title come from?
7. If no one can lead, does the house sit without a leader, and does that change anything about it?
8. When a faith leader retires through the engine, should they stay employed at the house or leave it as every other retiree does?
9. Do business owners and other led institutions belong in this row or in rows of their own?
