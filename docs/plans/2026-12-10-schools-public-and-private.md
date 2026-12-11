---
title: Schools, Public and Private Plan
created: 2026-12-10
updated: 2026-12-11
type: plan
tags: [engine, education, civic, draft]
sources:
  - docs/research/2026-12-10-grok-school-system.md (grok map, checked at the line 2026-12-10; builder rulings there)
  - docs/plans/2026-10-04-school-board.md (civic.43 — board seating held for this review)
  - docs/canon/INSTITUTIONS.md §Education (:74-94)
  - docs/research/2026-08-30-education-system.md; docs/archive/plans/2026-09-01-education-career-connection.md (engine.144)
  - output/simulation_ledger_snapshot.jsonl + output/beats @C119 (offline reads 2026-12-10)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.396"
  - "[[../research/2026-12-10-grok-school-system]] — the map and the checks"
  - "[[2026-10-04-school-board]] — civic.43, seating stays a separate go"
---

# Schools, Public and Private Plan

**Builder's words (2026-12-10, to grok):** "create a universal type system, oakland public and oakland private, k - masters, public will be free, private will cost per, private from k-masters would be school quality 10, not finishing k-8 would be school quality 1, this would play into the job quality."

**Builder's rulings (2026-12-10):** the child's score — "Child gets own score" (the hood keeps its school table; each child carries their own path score). Public / private — "my idea is that the world has a public system and a private system, if some specific school names branch off so be it,  but for ease on the system its essestially those 2 paths, public is a city expense, private is a citizen expense, the city and citizen expense is a scale like home values in a hood. so a family would need more money to have kids in a affluent hood, but also the affluent hood scores the school quality higher, more likely to go to college, get better jobs,"

**Builder (2026-12-10, on faith, same shape):** "similar to how schools is being set up, faith is 1 thing … its nice to have the element exist but dont want it to beceom over complex" — two paths, not a campus per child.

**Builder (2026-10-07, civic.43, verbatim from the school-board plan):** "this reality of this build is the school system is half built, we track school data per hood but no schools in those hoods, so as I agree all teachers can work for a "Oakland School System", but the added work would likely to have to incorporate a school to align with the school grades simualtion ledger uses. this is another one that will need some deep review on data the media can connect and the engine can use to determine outcomes"

**Goal:** every tracked child carries their own school score from one of two paths (public = the hood's index, private = a World_Config quality); a household pays for private out of its own money, scaled by its hood's home value; the city books public as an expense, scaled the same way; the score reaches college odds and the first job through the inputs that already read it; the schools seat can print who is on which path and what it cost.

**Rows:** engine.396 · **Owner:** research-build

## Ground truth (2026-12-10, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | The child's `SchoolQuality` cell is already per child; it is written as a copy of the hood's `SchoolQualityIndex` every Cycle for every minor with a HouseholdId (heritage Established+ adds 1, cap 10). The hood table is read off the sheet, not ctx. | educationCareerEngine.js:678-724 (read :690-697, household gate :715, heritage :718-719); called at :218 |
| G2 | That stamp has no GAME-clock skip. Live: Coen Carr POP-01026 (GAME, 16, `SG / The Oaks`) holds SchoolQuality 6.85; he is also the one minor holding `associates`. The other two education steps skip sports rows. | educationCareerEngine.js:678-724 vs :345, :1204 (`isSportsLayerRow_` :404-408); runYouthEngine.js:715; snapshot |
| G3 | 53 minors on the snapshot (51 ENGINE, 1 MEDIA, 1 GAME), all with a HouseholdId; 51 households with a non-GAME minor; ages 0–17; scores 6.16–9.28. | output/simulation_ledger_snapshot.jsonl, sim year 2042 (advanceSimulationCalendar.js:331-335) |
| G4 | The score is read twice. (a) 18th birthday: household income ≥140k +2 / ≥60k +1; score ≥8 +2 / ≥6 +1; best parent `eduRank_` 0–2; heritage +1/+2; + U[0,1.5); ≥5 rich (`bachelors`), ≥2 solid (`some-college`), else rough (`hs-diploma`, 15% `hs-dropout`). (b) The one [Graduation] (22–28) reads the adult's frozen cell: from `hs-diploma`, ≥8 → `bachelors` else `associates` (trade field → `trade-cert`). Every threshold is hard-coded. | educationCareerEngine.js:1235, :1237, :1261-1262, :1265, `ADULT_START_BANDS` :738-761; generationalEventsEngine.js:533, :1016-1024, `AGE_RANGES.GRADUATION` :79 |
| G5 | One graduation per life; the ladder steps `bachelors → masters`, never writes `doctorate`. A rich 18-year-old (`bachelors`) is the only route to `masters` by the ladder. | generationalEventsEngine.js:999-1005, `hasGraduated_` :1042, `checkGraduation_` :1052 |
| G6 | The credential prices pay: ±0.05 of the band per `credentialRank_` step against the field's expected credential; also hire/promotion tie-breaks. School quality is not a pay input. | generationalWealthEngine.js:958-963, :1026; runCareerEngine.js:1995, :2064; processAdvancementIntake.js:974, :1047, :1209 |
| G7 | Offline replay of the deterministic part of the birthday draw (snapshot + beats Household_Ledger, heritage left out — Heritage_Ledger not in the dump, heritage only adds): at today's hood scores 16 of 52 children can reach rich (4 base-2, 5 base-3, 7 base-4). Household income is today's, not the income at 18. At 10: 20 children in hoods under 8 with base 2 go from 0 to a 1-in-3 rich chance; 2 base-3 children go from 1-in-3 to certain; 16 base-1 children do not move. At 1: 7 base-4 children still reach rich (`bachelors` at 18) 1 time in 3; 16 base-1 children fall to rough 2 times in 3. | replay script, scratch; G4 formula |
| G8 | No tuition anywhere; minors hold no money loop. The household money path is `cityChargeNetWorth_`: savings cover it, else NetWorth to 0 and DebtLevel +1. Property tax uses it once a year, split across the household's adults by net-worth share, minors skipped, a `[Home]` LifeHistory line each. | generationalWealthEngine.js:421; applyInitiativeImplementationEffects.js:1414-1428; generationalWealthEngine.js:1907-2003 (charge :1979) |
| G9 | Hood home value on tax day = `homeMarketRent_(ctx, hood, 0)` × 12 × `HOME_PRICE_TO_RENT` (22), i.e. Neighborhood_Map MedianRent via `S.neighborhoodState`. C119 MedianRent: Lake Merritt 4644 … Rockridge 4056 … East Oakland 1558; median of 22 hoods 2414.5. | generationalWealthEngine.js:1831, :1863-1867, :1949; output/beats/Neighborhood_Map.jsonl |
| G10 | City books: REVENUE from the weekly allocation, court, tickets, property and business tax; EXPENSE only from Phase 2 (`civicUpkeepDraw_` through the Phase-2 treasury closure — pays what it holds, never under 0). From later phases only `postTreasuryRevenue_` exists. Tracked counts scale to the city by `cityHoodMultipliers_` (population ÷ tracked residents per hood; hoods under `taxThinHoodFloor` 20 pooled). | applyInitiativeImplementationEffects.js:1169-1200, :1440-1455, :1464, `treasuryDraw_` :1540 |
| G11 | The $5M weekly allocation stops for good once a PROPERTY-TAX row lands. `taxDayCyclePosition` seeds 16 = C120 (week 16 of year 3; the live World_Config cell not read); the tab holds no PROPERTY-TAX row at C119, so C120 is the first tax day. After it the treasury refills once a year. Balance C119: $144,643,315. | applyInitiativeImplementationEffects.js:331-336, :1323-1325; engine94SheetContract.js:83, :918; output/beats/City_Treasury.jsonl |
| G12 | A passed civic.51 school motion already stands up an Education business with city upkeep $153,846 a Cycle. | engine94SheetContract.js:711, :721 |
| G13 | Hood `Funding` (11000–15000, the seed bands) is the only lever on quality besides the causes; it moves only while an education initiative delivers. | updateNeighborhoodDemographics.js:706-757 (funding :750); backfillNeighborhoodEducation.js:53-57 |
| G14 | Education businesses @C119: Oakland City Schools BIZ-00016 (City-wide, 5201), OCC District BIZ-00035 (1800), Laurel Campus BIZ-00284 (15), Hillside Preparatory BIZ-00226 (`Private School`, Rockridge, 15), Harrison Street Chinese School BIZ-00207, Early Shift Childcare BIZ-00261, MacArthur Tutoring BIZ-00279, Laurel Music School BIZ-00281. No engine code reads `Sector === 'Private School'`. Canon: no university in the city; UC Berkeley is an out-of-city credential mention only. | output/beats/Business_Ledger.jsonl; INSTITUTIONS.md:74-82 |
| G15 | Household_Ledger has 16 columns; engine.259 appended three columns by an ensure function (direct own-tab write, Phase-5 class). | output/beats/Household_Ledger.jsonl keys; householdFormationEngine.js:1385-1399 |
| G16 | Angela's slice reads `output/beats/Employment_Roster.jsonl`, which the dump builds from Simulation_Ledger.EmployerBizId — not the stale tab. The research's "stale tab" finding does not hold. | buildSchoolsSlice.js:27, :139; buildEconomicSlice.js:112-134; dumpBeatTabs.js:109-110, :246; lib/employmentRoster.js:1-30 |
| G17 | Both engine entry points run `processEducationCareer_` after `processGenerationalWealth_` in Phase 5. | godWorldEngine2.js:773-774, :2504-2505 |
| G18 | World_Config dials self-arm by seed table + ensure function, called at engine open; readers throw on a missing key (ADR-0015). | engine94SheetContract.js:247-266; godWorldEngine2.js:593, :604; applyInitiativeImplementationEffects.js:1350-1360 |
| G19 | 39 tracked children aged 5–17 (non-GAME) live in 15 of 22 hoods; 7 hoods hold none. | snapshot |
| G20 | Stage-from-age was built on purpose (engine.143: "a description of where they are, not a dice promotion"; "No new column"). | docs/archive/plans/2026-08-31-education-loop.md:25, :103, :160 |
| G21 | Standing rules: no sweeping or constant fills on Simulation_Ledger, diffs only; a column that never moves is scenery. | brainSearch `rule` hits 2026-09-24 (sl-rules) |
| G22 | Line drift vs the research: the second hire pricing call is runCareerEngine.js:2064 (research :2063), the intake call processAdvancementIntake.js:1209 (research :1208). | grep 2026-12-10 |
| G23 | The path join, on the stamp's own keys (child's `HouseholdId` → Household_Ledger row → `Members` adults' NetWorth summed, the tax-day `combined`): 39 children 5–17 (non-GAME) in 38 families; 17 families (18 children) sit over their hood's median household NetWorth, 21 under; 3 families hold no adult (NetWorth 0 → public). `HouseholdSavings` is not this number (differs on 683 of 706 active households). Two over-line families are in hoods with 5 and 6 households (Brooklyn, San Antonio); Rockridge's 3 families are all under (Hillside has no tracked pupil). | output/research-build/2026-12-11-e396-design/families.txt (path2.js) |
| G24 | A private bill of $10k / $20k / $40k per child at a city-median hood: $207k / $413k / $826k across the 17 families; 0 / 0 / 1 family falls under its line after paying; none borrows. | same |
| G25 | `Funding` moves quality only relative to the city's median Funding (`fundRel`); a raise every hood shares moves nothing. Neighborhood_Demographics is written whole-row in Phase 3 after the drift; `S.treasury` is open from Phase 2 — the public spend can post beside the drift, where Students and Funding are in hand. | updateNeighborhoodDemographics.js:323, :724-737; ensureNeighborhoodDemographics.js:329-350; godWorldEngine2.js:678, :699 |
| G26 | **Live: hoods at high HousingPressure lose school quality at the step cap every Cycle.** C118→C119: Downtown −0.08, West Oakland −0.09, Fruitvale −0.09, Jack London −0.08, Uptown −0.09, Grand Lake −0.09 (pressure 6.5–10; city median 0). 52 Cycles through the real function with C119 pressure and crime held: West Oakland 7.73 → 4.71, Downtown 7.04 → 4.47, Uptown 6.85 → 4.03, Rockridge 8.29 → 7.29. A public child's score is this number. Gap log G-EC62. | output/beats/prev vs output/beats Neighborhood_Demographics; output/research-build/2026-12-11-e396-design/drift-52.txt (drift.js) |
| G27 | The same replay with Funding set from city spend at year start: flat per child (every hood 13000) — Rockridge 5.77, low-rent hoods up ~1.2; full rent-scaled — five high-rent hoods at 10, seven low-rent hoods 3.3–3.9; half rent-scaled between. Pressure hoods fall under every mapping. | drift-52.txt |
| G28 | The 18 draw's once-only mark is `EconomicProfileKey` (the `[Adulthood]` line is compressed away); hire, employer and pay are written only inside that draw. `CareerStage` 'student' is stamped on every under-22. Active non-GAME 18–28: 61 (33 `hs-diploma`, 9 `bachelors`, 7 `associates`, 4 `masters`, 3 `trade-cert`, 2 `some-college`, 2 `doctorate`, 1 `hs-dropout`); 12 hold a [Graduation] line. 8 children turn 18 within two years. | educationCareerEngine.js:1196-1228, :1304-1306; checkForPromotions.js:385; families.txt |
| G29 | Full rent-scaled Funding run until it settles (pressure and crime held at C119): one year is not the floor. Settled: Lake Merritt, Rockridge, Piedmont Ave, Baylight, Brooklyn 10; West Oakland 7.4; nine hoods under the school-crisis line of 3 with graduation under the dropout line of 65 — Fruitvale 2.95, Uptown 2.87, KONO 2.74, Temescal 2.91, Glenview 2.49, San Antonio 2.35, Dimond 2.36, Ivy Hill 2.23, East Oakland 1.86 (educationCareerEngine.js:1438, :1454; the note above `updateMinorSchoolQuality_` calls those hooks off-canon). The same run at half the per-child spend is identical to the cent: the size of the city's spend moves nothing, only its shape across hoods. | output/research-build/2026-12-11-e396-design/drift-settle.txt |

## Design (rewritten 2026-12-11 on the 12-10 / 12-11 rulings; the 12-10 draft is in git)

**The child's score ("Child gets own score", "Snap").** No new ledger column. Each Cycle the stamp (G1) writes the child's path number: public → the hood index (+ heritage, as today); private → `privateSchoolQuality`. A GAME-clock row is skipped. The first restamp after deploy is the only backfill.

**The school quarter ("Quarterly now").** School money moves on the Cycles where the week of the sim year minus `schoolQuarterOffset` divides by `schoolQuarterCycles` (seed 13; 0 = never). Yearly dials are charged a quarter at a time. A last-billed Cycle on `S.treasury` (public) and the newest `SchoolPath` write (private) stop a moved dial billing twice inside half a quarter — the `TAX_DAY_MIN_GAP` shape.

**The line ("Each hood's own", "Always its own").** A household's NetWorth = its adult members' NetWorth summed (child's `HouseholdId` → Household_Ledger `Members`; the tax-day `combined`, G23). A hood's line = the median of that number over every active household in the hood with an adult, GAME rows included as tax day includes them. Strictly over → private; at or under → public; a lone household is its own line → public. Every family's path is decided against one reading of the lines before any bill is charged (G23: row order must not move a line). No income test, no "can they cover it" test — the ruling is the line; a family over it that cannot cover a quarter borrows by the shock rule (G8; none at the three trial bills, G24).

**Private money (Phase 5).** Per private household, each school quarter: Σ children 5–17 × `privateSchoolYearlyCost` ÷ 4 × the hood's rent ratio (hood MedianRent ÷ the city's median MedianRent, G9), charged to the adults by net-worth share through `cityChargeNetWorth_`, WealthLevel re-derived, minors skipped. Leaves the household; no treasury line. `SchoolPath` written `private` / blank on Household_Ledger by `ensureSchoolPathColumn_` + an own-tab write (header ruled "Yes, add it"). The bill line names the hood's `Private School` business when one exists (Hillside in Rockridge), else Oakland Private Schools.

**Public money (Phase 3, beside the drift — G25; "City books it now", "Raises funding", "Scaled by home values").** On the school quarter, before `driftNeighborhoodEducation_`: each hood's bill = its `Students` × `publicSchoolYearlyCostPerChild` ÷ 4 × its rent ratio; one `EXPENSE` row `PUBLIC-SCHOOLS` through a new `postTreasuryExpense_` (pays what the treasury holds, never under 0; a shortfall is prorated across hoods by bill and written to the row note and Engine_Errors). The hood's `Funding` is set to what the city paid per student at a yearly rate (dial × ratio × the share paid). Between quarters a delivering education initiative still compounds its +2 % a Cycle on that figure; the next quarter sets it again. With `publicSchoolYearlyCostPerChild` 0 nothing posts and Funding is untouched (today). A fire with no treasury, or a quarter on which nothing was paid, also leaves Funding untouched — never a 0. **Ruled 2026-12-11 on G29:** "Hold it, with a floor" — the funding level the drift pulls toward (`fundingLevel`) never reads under `schoolFundingFloor`; and "Yes, size counts" — `schoolFullFundingPerChild` is the fully-funded mark: the drift reads each hood's Funding against that mark × the city's median rent ratio's worth instead of against the other hoods' median, so paying more lifts every hood and a short treasury sags every hood. With the mark unset (0) the drift reads the city median, as today.

**What moves a hood's schools ("Both").** The drift's three weights move to World_Config at today's values: `schoolPressureWeight` 0.2 (the ÷5), `schoolFundingWeight` 2, `schoolInitiativeWeight` 10. A passed school motion lifts school quality in its hoods while it runs: the `civicMoldStand_school` mold gains a `schoolQuality` effect (the channel lands on a key the hood's effect object already carries — applyInitiativeImplementationEffects.js:531-541; to prove at the cut), sized by the mold cell.

**Not finishing K–8 ("Hard family times").** On a Cycle a child 5–13's household takes a money hit (an adult borrowed to cover a charge, or DebtLevel rose), loses a member to death, or moves hoods: one roll at `schoolMissedK8Chance`; a hit writes `schoolMissedK8Quality` to the child's cell and a mark the stamp respects (the mark's home is designed with Task 4 — the cell alone cannot say "sticky").

**College years (Task 5; rulings 12-10 evening, 12-11).** Switch `collegeYearsOn` (0 = today's code path, not one extra rng draw).
- *Who enrolls:* the 18 draw as today (household income, own school score, best parent's education, heritage, jitter) plus two parent-work terms ("Both"): `settleParentDegreeFieldBonus` when a parent's field expects a bachelor's (`PAY_EXPECTED_CREDENTIAL_` ≥ 4), `settleParentRankBonus` when a parent is senior in their career or owns a business. Total ≥ `collegeEnrollAt` (seed 2, today's solid line) enrolls; under it goes to work as today's rough band (`hs-diploma`, the dropout coin).
- *Which college:* the K–12 line — household NetWorth over the hood's line → Oakland Private College; else Oakland City College (free).
- *The record ("New tab"):* `College_Roll` — POPID, College, EnrolledCycle, Credential (last landed), Status (enrolled / finished / stopped), LastCycle. Engine-written, own tab. A row on the roll is the once-only mark of the 18 draw for a student with no job (G28).
- *Work ("Public works, private doesn't"):* a City College student takes the first job at 18 through today's draw (field, employer, pay) holding `hs-diploma`; a Private College student holds no job, no employer, no pay, `CareerStage` student, until the degree lands or they stop — then the first-job draw runs. **Ruled 2026-12-11: "Re-draw the job at the degree"** — when a degree lands, the graduate gets a fresh job draw for their field at the level that degree earns (a City College student may leave the first job for it; the private student's first job is drawn then). Today's draw picks role and pay from the score band and never reads a credential (G6), so the band-by-credential table is new and goes on World_Config; a student who stops with no degree draws as today's rough band.
- *The clock ("From enrollment"):* `associates` at EnrolledCycle + 26, `bachelors` at + 52, `masters` at + 104; a trade-field student takes `trade-cert` at 26 and finishes (engine.149). At each landing one roll on the student's own school score decides stop or go on (`collegeGoOnAt*` dials); `EducationLevel` only ever holds a credential already in the live vocabulary (no new token for the readers — bondEngine.js:2282, citizenMemory.js:516, generationalWealthEngine `PAY_EXPECTED_CREDENTIAL_`, buildCitizenCards.js:556).
- *What retires ("Old rule retires, no catch-up"):* with the switch on, the 22–28 [Graduation] chance (`checkGraduation_`) ends for everyone and the 18 draw awards no `bachelors` / `some-college` on the spot. The 61 adults 18–28 keep what they hold. A degree landing writes the [Graduation] line.
- *Places ("Two citywide bodies"):* Business_Ledger rows Oakland Private Schools (K–12) and Oakland Private College, City-wide, minted through the business door on this ruling; Hillside Preparatory stays Rockridge's.

**Life lines.** A family pays a private quarter; a child changes path; a missed K–8; enrolling; each degree; stopping. Wording through the ECL pools (grok drafts, agy checks, the builder approves word for word).

**Not taken.** Per-child path, a campus per child, private money credited to a school's revenue (N9), a school term in pay (N6), school cost in the move math and a household hood tax (later rows, his word).

## Dials (World_Config — the builder sets every number; a seed is today's behaviour)

| Dial | Seed | What it does |
|---|---|---|
| `schoolQuarterCycles` / `schoolQuarterOffset` | 13 / 0 | the school quarter; cycles 0 = school money never moves |
| `privateSchoolYearlyCost` | 0 (off) | per child per year at a city-median hood; 0 = no family is billed and none is marked private |
| `publicSchoolYearlyCostPerChild` | 0 (off) | the city's per-student yearly spend at a city-median hood; becomes hood Funding |
| `privateSchoolQuality` | 10 (builder's word) | the private path's score |
| `schoolMissedK8Quality` / `schoolMissedK8Chance` | 1 (builder's word) / 0 (off) | the score and the odds of a missed K–8 on a hard family Cycle |
| `schoolPressureWeight` / `schoolFundingWeight` / `schoolInitiativeWeight` | 0.2 / 2 / 10 | today's drift weights |
| `schoolFundingFloor` | 1 (today: no floor above the scale's own) | the lowest funding level money alone can pull a hood's schools toward |
| `schoolFullFundingPerChild` | 0 (off: Funding reads against the city median, as today) | the per-student yearly figure that counts as fully funded |
| `degreeJobBand_associates` / `_bachelors` / `_masters` | unset until Task 5's table — rough / solid / rich are today's three bands | the job band a landed degree re-draws at |
| `civicMoldStand_school` … `schoolQuality=` | 0 (absent today) | what a passed school lifts in its hoods |
| `settleHouseholdTwoAt` / `settleHouseholdOneAt` | 140000 / 60000 | today's household bands at 18 (:1235) |
| `settleSchoolTwoAt` / `settleSchoolOneAt` | 8 / 6 | today's school bands at 18 (:1237) |
| `settleRoughDropoutShare` | 0.15 | today's dropout coin (:1265) |
| `graduationFourYearAt` | 8 | today's bachelors-vs-associates line at the 22–28 [Graduation], which runs while `collegeYearsOn` is 0 (generationalEventsEngine.js:1020) |
| `settleParentDegreeFieldBonus` / `settleParentRankBonus` | 0 / 0 | the parents'-work terms |
| `collegeYearsOn` | 0 (off) | the college years; 0 = today's 18 award and 22–28 graduation |
| `collegeEnrollAt` | 2 | the draw total that enrolls |
| `collegeGoOnAtAssociates` / `collegeGoOnAtBachelors` | 6 / 8 (today's two school lines: :1237, generationalEventsEngine.js:1020) | the school score a student needs to go on past each step; the builder sets them from the Task 5 replay table |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **The child's own score (engine).** `updateMinorSchoolQuality_`: skip `isSportsLayerRow_`; read Household_Ledger `SchoolPath` (absent column = all public); private child aged 5–17 → `privateSchoolQuality`; public → hood index + heritage (unchanged). Stale comments trued (:40-43, :668-677). Thresholds G4 read from the dials above (seed table + ensure, ADR-0015). Steps stay inside `processEducationCareer_` (G17: no entry-list change). Dials armed by a new ensure beside `ensureEngine192Config_` at godWorldEngine2.js:593 (G18). Docs trued: docs/SIMULATION_LEDGER.md:251 (AG), the Household_Ledger schema note. Proof: educationLoop.test.js additions — GAME minor untouched, private child gets the dial, public child the hood, no column = today; a missing dial throws by name; each fails on main. Offline replay on the snapshot + beats: with no `SchoolPath` column and seeded dials, every minor's cell equals today's except Coen Carr (left at 6.85); settlement and graduation unchanged. Bench: PROD vs candidate on the same Cycle, live-synced → only Coen Carr's stamp differs, 0 new Engine_Errors. | rb | not started |
| 2 | **School money, each quarter (engine; two candidates).** **2a, Phase 3:** the drift's three weights to World_Config at today's values; the PUBLIC-SCHOOLS expense and the Funding set (Design §Public money) with `postTreasuryExpense_` and its suite; the school motion's `schoolQuality` mold effect. **2b, Phase 5:** the line, the path decision before any charge, the private bill, `SchoolPath` (Design §The line, §Private money). Wiring cards first: `driftNeighborhoodEducation_`, `Neighborhood_Demographics`, `City_Treasury`, `updateMinorSchoolQuality_`, `cityChargeNetWorth_`, `Household_Ledger`. Proof: suites (expense never under 0; shortfall prorated and recorded; weights at seed = byte-same drift; minors never charged; decide-then-bill order-independent; a lone household public); offline for the builder — the 52-Cycle quality table (drift-52 method) at his pressure / funding / school-lift numbers and the family table at his private cost; bench per candidate: two arms on a school-quarter Cycle with trial dials → the predicted cells and one PUBLIC-SCHOOLS row move, nothing else, 0 new Engine_Errors. Dials at seed for PROD until he sets them. | rb | designed 2026-12-11; not started |
| 3 | **Readers.** buildSchoolsSlice.js: per hood the tracked children on each path (Household_Ledger `SchoolPath` + the slice's people source — not opened), the PUBLIC-SCHOOLS line from City_Treasury, the private-bill lines through its life-line filter; the `Employment_Roster` comment says it is the ledger-derived file (G16; no data change). After Task 5: who is enrolled where, from `College_Roll`. Proof: rebuild the slice on the bench's dump; diff = the new lines only. civic.43 seating stays its own go; Discord / dashboard readers held (N8). | rb | not started |
| 4 | **Not finishing K–8 ("Hard family times").** The three triggers, the roll, the sticky mark's home (Design); wiring card on each trigger's writer first. | rb | ruled; design at pickup |
| 5 | **College years (engine).** Design §College years: `College_Roll` (ensure + own-tab writes), the enroll draw and the two parent-work terms, the first-job draw split out of `settleAdulthood_` so it can run at 18 (public) or at the roll row's close (private), the 26 / 52 / 104 landings, the private-college quarter bill, `checkGraduation_` and the 18 award behind `collegeYearsOn`, the two Business_Ledger rows. Before the cut: wiring cards on `settleAdulthood_`, `checkGraduation_`, `EducationLevel`; read engine.390's out-of-work predicate (branch e390) and engine.380's work-line rule against a private student with no job; every `EducationLevel` reader in scripts/ and dashboard/. Proof: suite (switch off = today's draws exactly; roll row stops a redraw; each landing; stop; private no-job → job at close); a replay table for the go-on dials; bench two arms with the switch on and planted 18-year-olds. | rb | designed 2026-12-11, state unverified (the jobless student is a new state: `calculateCitizenIncomes_` re-derives income on a blank EconomicProfileKey — educationCareerEngine.js:1309-1312; who is billed when a student leaves the parents' household); not started |

## Acceptance

1. After Task 1 PROD, no GAME-clock minor is restamped; every other minor's score equals today's until a family is private — bench, then the next live fire.
2. After Task 2 with the builder's numbers, on a school quarter: a family over its hood's line pays a quarter and its children read `privateSchoolQuality`; a family at or under stays public; City_Treasury carries one PUBLIC-SCHOOLS row and each hood's Funding reads what was paid — bench, then the first live school quarter.
3. With the drift weights at seed the hood table moves exactly as today; at his numbers the 52-Cycle table he was shown is what the bench quarter starts — offline, then bench.
4. A child settled at 18 after the switch draws with their own path's score; with `collegeYearsOn`, an enrolled 18-year-old is on `College_Roll`, a private student holds no job until the row closes, and each credential lands on its Cycle — bench, then the first live 18.
5. Angela's slice prints the path counts and the quarter's costs — the slice after the first live school quarter.

## Pre-mortem

1. **"10 is a pull."** In a hood already ≥8, public and private both add +2 at 18 (G7): private buys nothing there under today's thresholds. Attack: the thresholds are dials (Task 1); the replay table goes to the builder with the numbers.
2. **"1 is a penalty."** A base-4 child at 1 still reaches `bachelors` at 18 one time in three (G7); the draw's jitter is upward-only by prosperity rule. A real penalty is a new term — Q2, not a quiet change.
3. **"The city can pay."** After C120 the treasury stops the weekly $5M and refills once a year (G11). A PUBLIC-SCHOOLS line sized to the whole city (multiplier) can empty it and starve initiatives. Attack: seeded 0; the offline table shows the line against the balance; the expense pays only what is held and says the shortfall.
4. **"The stamp flaps."** A household near the line could flip each year. Attack: decided once a quarter, not weekly (pre-mortem 11); a switching child's score snaps by ruling.
5. **"The sheet is there."** `updateMinorSchoolQuality_` reads the sheet, not ctx (G1); a missing `SchoolPath` column must read as all public, never throw — pinned in Task 1's suite.
6. **"The dials are there."** Task 1 turns the hard-coded numbers on the birthday path into throw-on-missing reads; a fire whose open skipped the ensure would stop the settlement. Attack: the ensure runs at engine open beside engine.192's (godWorldEngine2.js:593); the bench fire proves the rows land.
7. **"Shared sandbox."** One unproven change in flight across both terminals; Task 1 and Task 2 are separate candidates.

8. **"Funding set from spend is safe at switch-on."** The first quarter moves every hood's Funding from the seed bands (11000–15000) to dial × rent ratio in one step; G27 shows seven low-rent hoods near 3.5 in a year at full scaling — ruled with that table in front of him, and the weights are dials. Attack: the offline table at his numbers before PROD; the crisis hooks (quality < 3) checked in it.
9. **"The initiative's funding raise survives."** The quarter's set overwrites a compounding +2 %; the initiative keeps its cause term and the weeks between quarters. If he wants the raise to last, it is a term on the set, not a silent change.
10. **"The first-job draw can move."** Hire, employer and pay live inside `settleAdulthood_` behind one once-only mark (G28); splitting it for the private student is the riskiest cut in Task 5. Attack: switch off = byte-same draws pinned first; the roll row as the mark; engine.390's out-of-work rule read against a jobless student before the cut.
11. **"Quarterly bills do not flap."** The line is re-read every 13 Cycles and the bill itself lowers NetWorth; one family crosses at $40k a child (G24). Attack: the family table at his cost shows who crosses; a child's score snaps by ruling, so a crossing is a visible event, not noise.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok school-system map | grok | [[../research/2026-12-10-grok-school-system]] | read-only; 38 claims checked (34 held, 4 corrected); re-opened here at the line |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The hood index stays the public weather; the child's cell stops being a pure copy (grok §6.1, §7.3) | builder · grok · rb | ruling "Child gets own score"; G1 |
| A2 | Public writes no household money event; private is one household event on the shock path (§6.2, §7.4) | builder · grok · rb | G8 |
| A3 | GAME-clock youth stay out (§3.12, §6.8) | builder (engine.353) · grok · rb | G2 |
| A4 | Named schools optional; Hillside can be named without enrollment (§6.5, §7.1) | builder · grok · rb | ruling; G14 |
| A5 | The board stays seated-later (§6.7) | builder · grok · rb | civic.43 §Builder's words 2026-10-07 |
| A6 | The crisis hooks keep watching the hood; a child at 1 does not pull a hood under 3 (§7.8) | grok · rb | educationCareerEngine.js:1404-1466 |
| A7 | No new sheet needed for the score (§7) — reuse `SchoolQuality`; one Household_Ledger header for the path | grok · rb | G1, G15 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Angela's slice reads the stale Employment_Roster tab | research checker | settled — false: the dump derives the file from EmployerBizId | G16 |
| P2 | The ladder alone delivers "K–masters" for a private child | rb | a bench or replay count of private children reaching `masters` by 28 | G5 |
| P3 | Rockridge Funding 15000 has an unknown source | grok | not opened; out of scope | research §Checked #5 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Path score written once at the end of the path (§7.3) | grok | a frozen end score | not taken — the cell already freezes at 18; Q3 covers mid-path switches |
| N2 | A missed year sticks so the stage is not pure age (§6.3, §7.2) | grok | a life cause for 1 | held — Q2 |
| N3 | Fold the three ordinals toward `credentialRank_`; `eduRank_` scores associates 0 (§3.5, §7.5) | grok | a parent with an associate's helps at 18 | held — own row; `credentialBand_` not opened |
| N4 | Replace the six phrase-schools in the youth engine with businesses or label them phrases (§3.7, §7.7) | grok | one list of places | held — complexity |
| N5 | Bachelor's at 18 with no college years; college texture stops at 17 (§3.3, §3.8) | grok | a real college stretch | held — Q5 |
| N6 | A school term inside `jobReferencePay_` (§6.6) | grok | quality after the first job | held — the credential carries it; a coefficient is the builder's if wanted |
| N7 | Public spend feeds hood `Funding` so money moves quality | rb | a causal city loop | held — Q4 |
| N8 | Discord prints no teacher quality/funding; dashboard drops `SchoolQuality` (§4) | grok | readers of the cell | held — not opened |
| N9 | Private money credited to the hood's private school (Hillside revenue) | rb | money stays in the city | held — complexity |
| N10 | A share of qualifying families stays public by choice | rb | variety | not taken — the ruling is money |
| N11 | Doctorate almost unwritable (§3.6); intake mints can draw it (checker #33) | grok · checker | — | held — `citizenDerivation.js:232` not opened |
| N12 | "Enrollment" in the slice is the hood stock (§3.11) | grok | true wording | held — Task 3 may retitle; builder's call on the seat |

## Open questions

**Builder rulings (2026-12-10, verbatim) — Task 2 is redesigned against these before build:**
- Q1 (who pays, how often): "If we use networth as the sole driver in a hood we can determine what tracked kids on the ledgers belong to what system , starting a median of what’s middle class line , under it public and schools are apart of your hood tax rate, over it private and you paying the hoods private school rate per child,  this will ultimately be apart of the “move” math. You wouldn’t necessarily move up if that mean rent and your kid goes from private to public . Also eventually we need to move to quarterly taxes and expenses, this way the economy becomes a quarterly tax and expenses per hood system , and tuition would be an expense , public school is a hood tax". Reading: the path is decided by household NetWorth against a hood middle-class line (median-based; the line is a dial); under it public, paid inside the hood's tax rate; over it private at the hood's private rate per child; the school cost enters the move decision; quarterly taxes and expenses per hood is a later, separate economy row (not this plan).
- Q2 (what stops a child finishing K–8): **"Hard family times"** — a small chance when the household hits money trouble, a death, or a mid-year move; odds on World_Config.
- Q4 (city spend): **"Raises funding"** — public school money feeds the hood's school Funding that quality follows.
- Q1 follow-ups (2026-12-10 evening): the middle-class line is **"Each hood's own"** median household NetWorth; public cost — **"City books it now"** (treasury pays the hood's public-school spend, it raises the hood's school Funding; no household tax change until the quarterly-tax row); school cost in the move decision — **later** (a later row, not this plan).
- Q3: **"Snap"** — the child's score is this year's path number.
- Q5 (2026-12-10 evening, verbatim): "We could always crest an Oakland Private College and Oakland Public College , it can be the same for highschool , grade-school." · on the private bill past 18: "agree" · "College we can make free (26 cycles = associates , 52 cycles= a bachelors , 104 cycles = masters". Checked at the line: no code names a school by hood today; Business_Ledger holds Oakland City Schools (BIZ-00016, public, city-wide), Oakland Community College District (BIZ-00035), Oakland City College — Laurel Campus (BIZ-00284), Hillside Preparatory (BIZ-00226, private, Rockridge). Follow-ups ruled the same evening: names — **"Keep public, add private"** (public = Oakland City Schools K–12 and Oakland City College; add Oakland Private College and a private grade / high school; Hillside Preparatory stays Rockridge's); who enrolls — "Maybe when they turn 18 it runs their household and the income determines ? Maybe what their parents do weigh on them" (the birthday draw already reads household income and the best parent's education, G4 — the same draw decides enrollment instead of awarding a degree, with the parents' work added as a term; builder: "That's sounds right"); private or public college — the K–12 line (household NetWorth over the hood's median → private; builder: "That's sounds right"); how far — **"School score decides"** (the student's own score sets the odds of stopping at associates / bachelor's / master's); money — **"Private college bills"** (public college free; Oakland Private College charges the hood rate until the degree lands).

(The five questions as first posed, 2026-12-10, are in git; each is ruled above.)

**Design findings for the Task 2 redesign and Task 5 (2026-12-11) — nothing built; the calls marked ► are the builder's:**
- Fixed by the code, no call: the path is decided for every family against one reading of the hood lines before anyone is charged (row order must not move a line); a treasury shortfall is prorated across hoods, never first-come; the public spend posts from Phase 3 beside the drift (G25), the private bill and the `SchoolPath` write stay in Phase 5; the hood line reads every active household with an adult, GAME rows included as tax day does (a median shrugs one outlier).
- **Ruled 2026-12-11** — city money to hood Funding: **"Scaled by home values"** (the hood's per-child public spend = the dial × the hood's rent ratio; that paid figure is the hood's Funding. Replay G27: five high-rent hoods to 10, seven low-rent hoods 3.3–3.9 in a year — shown to him with the pick).
- **Ruled 2026-12-11** — thin hoods: **"Always its own"** (every hood's line is its own median household NetWorth; a lone household is never over its own line → public).
- **Ruled 2026-12-11** — the bill week: **"Quarterly now"** (school money moves every 13 Cycles from the start; yearly dials divide by four; the path is re-decided each quarter).
- **Ruled 2026-12-11** — the pressure fall (G26) — builder 2026-12-11: "Is this a realistic way to use housing pressure to reduce school quality? If so we should keep it and what would off set it ? More schools in the hood ?" Read at the line: HousingPressure is growth strain (neighborhoodTrajectoryEngine.js:236-238: + while the hood grows, − when steady or households leave, eased by a passed housing motion :258-266). Against schools it weighs −(pressure − city median)/5 = up to −2; the offsets in code are an education initiative (+0.5, Funding +2% a Cycle) and Funding over the median (+0.31 at Rockridge today) — together under the −1 the step cap already spends, so nothing offsets a hood at 10. A passed school motion (`civicMoldStand_school`, engine94SheetContract.js:721) leaves a school business, sentiment and engagement — no `schoolQuality`. Ruled: **"Both"** — the pressure term stays; a passed school motion lifts school quality in its hoods while it runs, and Funding counts; the pressure weight, the school lift and the funding weight sit on World_Config at today's values.
- **Ruled 2026-12-11** — `SchoolPath` header on Household_Ledger: **"Yes, add it"**.
- **Ruled 2026-12-11** — college clock: **"From enrollment"** (associate's at 26 Cycles, bachelor's at 52, master's at 104, each counted from the enrolling Cycle).
- **Ruled 2026-12-11** — work while enrolled: **"Public works, private doesn't"** (an Oakland City College student takes the first job at 18 and studies beside it; an Oakland Private College student holds no job until the degree lands or they stop).
- **Ruled 2026-12-11** — the private places: **"Two citywide bodies"** (Oakland Private Schools, K–12, and Oakland Private College, both City-wide; Hillside stays Rockridge's). The 61 adults 18–28: **"Old rule retires, no catch-up"**. The college record: **"New tab"** (`College_Roll`). Parents' work at 18: **"Both"** (a parent in a degree field; a parent's rank at work; each on its own dial).
- **Ruled 2026-12-11** (after the settled replay, G29): funding **"Hold it, with a floor"**; spend **"Yes, size counts"**; private college **"Yes, 10 while enrolled"**; the degree **"Re-draw the job at the degree"**.
- **Builder 2026-12-11 (verbatim):** "Schools that already exist just get classified as part of the public system or the private system , the better the neighborhood they live in the better the schools is". On the sheet today (C119 dump): Oakland City Schools BIZ-00016, Oakland Community College District BIZ-00035, Oakland City College — Laurel Campus BIZ-00284 (city-run); Hillside Preparatory BIZ-00226, Harrison Street Chinese School BIZ-00207, Early Shift Childcare BIZ-00261, MacArthur Tutoring Center BIZ-00279, Laurel Music School BIZ-00281 (paid places). Whether this replaces "Two citywide bodies" (no new rows; no private college exists on the sheet) is put back to him.
- Open for the builder: every number on §Dials (the offline tables come with Task 2 and Task 5).

**Not opened:** `credentialBand_`, `citizenDerivation.js:232`, Discord / dashboard / worldEvents / storyHook readers, Heritage_Ledger, the slice's people source, the economy slice's treasury lines.

## Changelog

- 2026-12-11 (research-build) — Builder: existing schools are classified public or private; a better hood, a better school. Recorded verbatim; its reach over the two new citywide rows asked.
- 2026-12-11 (research-build) — Builder ruled on G29 and the two open lines: "Hold it, with a floor", "Yes, size counts", "Yes, 10 while enrolled", "Re-draw the job at the degree". Design and dials carry them. Task 5's status stays designed, state unverified.
- 2026-12-11 (research-build) — The funding replay run to its floor (G29): full rent-scaling settles nine hoods under the crisis line, and the spend's size cancels. Two design lines that no ruling carried (the private-college score; what a degree does to the job) marked open; stale text trued (old question list, yearly wording, dial seeds, Task 3's roll read). Put to the builder.
- 2026-12-11 (research-build) — Builder ruled the private places ("Two citywide bodies"), the 61 ("Old rule retires, no catch-up"), `College_Roll` ("New tab"), parents' work ("Both"). §Design and §Dials rewritten on all 12-10 / 12-11 rulings; Task 2 split 2a (Phase 3: public money, weights, school lift) / 2b (Phase 5: line, path, private bill); Task 4 unblocked; Task 5 designed. Dropped from the 12-10 draft: the income-share test and the yearly bill week. Nothing built.
- 2026-12-11 (research-build) — Builder ruled: pressure offset "Both" (a built school lifts its hood; funding counts; weights on dials); `SchoolPath` header "Yes, add it"; college clock "From enrollment"; "Public works, private doesn't".
- 2026-12-11 (research-build) — Builder ruled: Funding "Scaled by home values"; thin hoods "Always its own"; "Quarterly now". On the pressure fall he asked whether it holds and what offsets it — read at the line (nothing in code offsets a hood at 10; a school motion carries no school-quality effect), put back to him.
- 2026-12-11 (research-build) — Design read for the Task 2 redesign and Task 5, at the line and on the C119 data (G23–G28; proofs output/research-build/2026-12-11-e396-design/). Found live: pressure hoods' school quality falls at the cap each Cycle (G26, G-EC62). Calls put to the builder (§Open questions, 2026-12-11 block); no design written past what the code fixes.
- 2026-12-10 (research-build) — Builder confirmed enrollment by the birthday draw + parents' work and the K–12 line for private college ("That's sounds right"). Task 5 (college years) added; Q5 closed.
- 2026-12-10 (research-build) — Builder on Q5: named public and private schools and colleges; college free; 26 / 52 / 104 Cycles for associates / bachelor's / master's. Follow-ups asked.
- 2026-12-10 (research-build) — Builder ruled the Q1 follow-ups (each hood's own median NetWorth line; city books the public spend now, feeding Funding; move math later) and Q3 (snap). Task 2 redesign proceeds on these.
- 2026-12-10 (research-build) — Builder ruled Q1 (NetWorth vs a hood middle-class line decides the path; public inside the hood tax, private at the hood rate per child; school cost in the move math; quarterly per-hood taxes later), Q2 (hard family times), Q4 (raises funding). Task 2 to be redesigned; the UC Berkeley mention struck (real-world).
- 2026-12-10 (research-build) — Created from the grok map, re-opened at the line; birthday draw replayed on the snapshot; Employment_Roster finding corrected (ledger-derived file).
