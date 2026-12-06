# engine.369 — retirement paths, read-only map (2026-12-06)

Row: `docs/engine/ROLLOUT_PLAN.md:121` — builder 11-25 "complete or recode the retirement path"; "read every path first; 22 Retired rows keep an employer". Pointer: `docs/for-claude-review/2026-11-25-es-map-retired-employer-key.md` (the 11-25 map) + G-EC75 (`output/production_log_run_cycle_c117_gaps.md:315`).

This file re-reads the code at today's line numbers. The 11-25 map's line numbers have moved (e.g. `sportsRetire_` :301 → :318, coworker index :2888 → :2981, casino gates :412/:483 → :456/:709), so none of its line numbers is used here unless re-read. A row marked "(11-25, not re-read)" is that map's claim, not checked again.

## 0. Sources

| tag | what | as of |
|---|---|---|
| LIVE | `Simulation_Ledger` 1084 rows, `Business_Ledger` 292 rows, `Event_Content_Ledger` 1273 rows, read through `lib/sheets` getSheetAsObjects (read-only) | 2026-12-06 01:15 CST; the world is at C118, C119 has not fired (0 `Y3C15` lines on the ledger; `output/beats/meta.json` cycle 118) |
| SNAP | `output/simulation_ledger_snapshot.jsonl` | mtime 2026-12-01 |
| GITSNAP | the snapshot file in git, 33 commits 08-12 → 11-26 | per commit |
| BEATS | `output/beats/LifeHistory_Log.jsonl` (C117–C118 window) | C118 |
| code | `phase*`, `utilities`, `lib`, `scripts`, `world-view` working tree | today |

---

## 1. Writers — what retires a citizen

### 1A. Writers of `Status = Retired`

**No engine code writes Status Retired.** `grep` of `'Retired'` / `"Retired"` / `= 'retired'` across `phase*`, `utilities`, `lib` finds no Status write. The only writers are scripts and hand writes.

| # | writer | file:line | trigger | Status | RoleType | EmployerBizId | Income | EconomicProfileKey | CareerStage | ClockMode | Bio | life line / log | Business_Ledger |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1 | hand ledger write (engine.377, builder rulings 2026-12-05) | `output/research-build/2026-12-05-pages/applyPageFixes.js:9-12` (POP-00470, 00177, 00302, 00705); `applyPageFixes6.js:8` (POP-00755); commits `153334481`, `b60127637` | each row's own engine `[Retirement]` line; builder: "Yes if they retire their events should fire as a retired citizen" | → Retired | kept | kept | kept (D5 zeroes Tier 3–4 at the next fire, §2) | kept | kept (already `retired` from the old stamp) | kept | kept | none | none |
| W2 | hand edits, 2026-08-12 → 08-17 (40 rows flipped) | not in code. `git log -S` and `git grep` at `04b11e223` find no writer (11-25 map). Commit `79bea8e94` (08-17) records "a desynced tab took ~12hr of manual ledger corrections on 2026-08-16" and "no cron writes Simulation_Ledger" | not recorded per row | → Retired | kept | kept | kept (D5 zeroed Tier 3–4 later, e.g. POP-00440 255081 → 0 between 08-29 and 08-31) | kept | kept | kept | kept | none | none |
| W3 | `scripts/prepAthleteIntegration.js:185-212` (one-off, 2026-03-01 `3bdec2e9d`) | four named players POP-00125/126/127/128 | farewell season | → Retired | kept | kept | kept | kept | kept | → GAME | — | none | none |
| W4 | `scripts/cleanupSimulationLedger.js:290-301` (one-off, 2026-03-01 `43a5d414a`) | Status normalization | `retired`, `Inactive`, `deceased` → Retired; for players `Traded`, `Departed` → Retired | → Retired | kept | kept | kept | kept | kept | kept | — | none | none |
| W5 | `scripts/integrateAthletes.js:179,205` | reads Retired only (no write found at those lines) | — | — | — | — | — | — | — | — | — | — | — |

The 40 live Retired rows by writer (GITSNAP + live): 5 Retired at 08-12 (POP-00114, 125, 126, 128, 129; W3/W4 era), 30 flipped 08-12 → 08-17 (W2), 5 flipped 2026-12-05 (W1). Live 40 = SNAP 35 + {POP-00177, 00302, 00470, 00705, 00755}; 0 removed.

### 1B. Writers that "retire" someone without setting Status

| # | writer | file:line | trigger | what it changes | what it leaves |
|---|---|---|---|---|---|
| R1 | engine retirement die `checkRetirement_` → `applyMilestone_` | called `phase04-events/generationalEventsEngine.js:642-652`; die `:1378-1398`; writer `:1810-1833`; runs as Phase5-Generational (`godWorldEngine2.js:748`) | age ≥ 68 (`:1380`, `AGE_RANGES.RETIREMENT` `:83`), 2% (5% at 70+), ×0.5 Tier 4, ×2 December, ×1.5 January (`:1382-1387`); CIV ≠ y (`:642`); no `[Retirement]` line yet (`:1379`); cap 1 a Cycle, 2 in Dec/Jan (`:948,:958`), first rows in ledger order take it; Status skip list is deceased / inactive / traded / pending only (`:414-416`), so **a Retired row can draw it**; mode ENGINE/CIVIC (`:510`) | LifeHistory `[Retirement]` + one of three sentences (`:1391-1395`); LastUpdated; LifeHistory_Log row tag `Retirement` (`:1823-1830`); 30% chance of a `power-vacuum` arc "<name>'s retirement leaves a void in leadership", no successor, no sheet write (`triggerRetirementCascade_` `:1632-1661`) | **Status, CareerStage, RoleType, EmployerBizId, Income, EconomicProfileKey, Bio, Business_Ledger: all untouched.** (The death branch beside it does set Status `deceased`, `:659`.) |
| R2 | sports retirement `sportsRetire_` | `phase05-citizens/applyGameNightMoments.js:318-351`, called `:574-577` | Oakland_Sports_Feed row, EventTrigger `retirement`, team A's / Oaks (`:572`), named row on GAME clock (`:321`) with Status Active or blank (`:322`) | ClockMode → ENGINE (`:334`); EconomicProfileKey `SPORTS_OVERRIDE` → blank (`:335`); RoleType → `Former <role>` (`:337`); Income → World_Config `postCareerIncomeTier1` 250000 / `Tier2` 120000 for Tier 1–2 (`:309-316`, `:341`); `[Retirement]` life line + log row (`:345`); CitizenBio `Now: … ; retired C<N>.` (`:346-349`) | **Status stays Active** (builder 2026-11-05, comment `:296-297`); CareerStage untouched; EmployerBizId kept; Tier 3–4 Income kept (`:308`); Business_Ledger untouched |
| R3 | universe pipeline post-career step | `phase05-citizens/runAsUniversePipeline.js:552-576` | UNI = yes, Status Retired, ClockMode GAME | ClockMode → ENGINE; LifeHistory note "Transitioned from active simulation to post-career life." (no stamp, no `[tag]`); log row tag `Retirement` "Moved into post-career life." | everything else. Live: 0 rows match (all 40 Retired are ENGINE). |
| R4 | civic seat exit | `phase05-citizens/updateCivicApprovalRatings.js:752-830`; `turnoverLedger_` `:1531-1548` | office row Status `retired`/`deceased`, or the holder's ledger Status Retired/deceased (`:753-756`) | seat filled or set vacant on Civic_Office_Ledger; departed holder's CIV → `no` (`:1542`); hooks `CIVIC_SEAT_FILLED` / `CIVIC_LEFT_OFFICE` | departed holder's RoleType kept (only `demotion` writes `Former <title>`, `:1543`); Status, employer, Income untouched. **No code writes `retired` onto an office row** (grep of the four civic engines + civic crons: readers only, `updateCivicLedgerFactions.js:270`, `civicInitiativeEngine.js:1246,1344,1460`). The die skips CIV = y (`generationalEventsEngine.js:642`), so an office holder is never retired by the engine. |
| R5 | intake existing-row door | `phase05-citizens/processAdvancementIntake.js:937-1060` | an Advancement_Intake row naming an existing citizen | can change RoleType (e.g. to "Retired …"), re-price Income (`:968-976`), EmployerBizId (non-blank `BIZ-`/SELF_EMPLOYED/UNTRACKED only, `:1004-1023`), EconomicProfileKey → `catalogRoleKey_(role)` (`:1029-1038`), ClockMode | **cannot write Status** (no Status column in the branch); cannot blank EmployerBizId (blank keeps, `:1006`). Comment `:957-958` names "retirement / career-change case" for the Income re-derive. |
| R6 | mints (citizen, spouse, derived) | `processAdvancementIntake.js:1175` (Status `Active`), `:1246-1249` (CareerStage `retired` from the derivation lib's `retired`); `lib/citizenDerivation.js:99`, `utilities/citizenDerivation.js:158` (age ≥ 65 → stage `retired`); `bondEngine.js:2802-2806, 3013-3017`; `checkForPromotions.js:382-385` | a new row aged ≥ 65 | CareerStage `retired`; no Income at mint when stage retired (`processAdvancementIntake.js:1208-1209`) | Status Active; employer still picked unless RoleType matches `MINT_NO_EMPLOYMENT_ROLE` (`:1933`: `/^student$|retired|hall of famer|\bresident$/i`) |
| R7 | `EconomicProfileKey = 'Retired'` | `scripts/applyEconomicProfiles.js:174` (`lib/economicLookup.js:137-140` `isRetiredRole` = RoleType starts "Retired"; Income × 0.55–0.65, `:87`) | one-off script | Income, key | — . Engine readers of the key `Retired`: none (engine reads the key only for `SPORTS_OVERRIDE` and the settlement, `educationCareerEngine.js:1133`). Live: 4 Retired rows carry it. |

`CareerStage` is never re-derived for a retired row: `educationCareerEngine.js:540-545` leaves Status Retired and stage `retired` alone ("Retirement changes by event (Status), never by this derivation").

---

## 2. Readers — who treats a retiree differently

Signal column: **S** = keys on Status Retired; **C** = keys on CareerStage `retired`; **A** = Active-only gate (excludes Retired by not being Active); **R** = RoleType text; **none** = reaches retirees like anyone.

### 2A. Money

| site | does | signal | effect on a Retired row |
|---|---|---|---|
| `generationalWealthEngine.js:625-631` (D5, step 1) | Income → 0 | S, Tier 3–4 only | Tier 3–4: Income 0 every fire. Tier 1–2: kept whatever it is (comment `:616-620`: "a retired star's $220k is Paulson's call"). Comment `:615-616` says "Status 'retired' or CareerStage 'retired' both count"; the code tests Status only. |
| `generationalWealthEngine.js:632` | rest of the income step | S | skipped |
| `:792` tracked-employer floor, `:801` stage floor | floor pay | S + C | skipped |
| `:1025` untracked job reference | SELF_EMPLOYED/UNTRACKED pay | S | skipped |
| `:969` `jobReferencePay_` | job band price | C | null for stage `retired` |
| `:1117-1205` `applyOwnerDraw_` (step 1.7, after D5) | owner's Income from the books (Tier 3–4) or heritage NetWorth gain | none (skips deceased only, `:1140`) | a Retired Tier 3–4 owner named in Key_Personnel gets Income re-set after D5 zeroed it. Live: 0 such rows (POP-00128 is an owner of BIZ-00104 but Tier 2, skipped `:1190`). |
| `:413-415` `processMoneyLoop_` | weekly saving into NetWorth, debt lean, shock/windfall, default | A | **skipped entirely: NetWorth and DebtLevel never move.** Tier 1–2 retiree pay is never saved either. |
| `:1718` wealth mobility | 2-rung moves | A | skipped |
| `:1449-1545` inheritance (`findHeirs_`, survivors) | heirs' NetWorth | none (deceased only) | retirees inherit |
| `:1650-1663` `updateHouseholdWealth_` | HouseholdIncome = Σ member Income | none | a Tier 3–4 retiree adds 0 |
| `householdFormationEngine.js:1228-1275` `updateHouseholdIncomes_` / `buildCitizenMoneyLookup_` `:1337-1355` | HouseholdIncome, HouseholdSavings (Σ NetWorth) | none | retiree's frozen NetWorth sits in the household's savings buffer |
| `householdFormationEngine.js:1615` rent stress | rent burden | — | a household whose income is 0 is skipped (`continue`) — a retired Tier 3–4 living alone never meets rent stress |
| `householdFormationEngine.js:1433` fund disbursement | community-fund grants | A | never a recipient |
| `casinoLedgerEngine.js:456`, `:709` | casino / UNDOCKED draw | A | never drawn |

**Pension / savings draw: none exists.** No code reads a retiree's NetWorth to pay living costs or a pension; no code pays a retiree an income except the Tier 1–2 exemption and the sports post-career figure (R2, which goes to Active rows).

### 2B. Career, hiring, headcount

| site | does | signal | effect |
|---|---|---|---|
| `runCareerEngine.js:1463` | main career loop | C | skipped |
| `runCareerEngine.js:1476-1477` | main career loop | S | skipped |
| `runCareerEngine.js:353` | custody dismissal | C | skipped |
| `runCareerEngine.js:404-448` `careerEmployerBook_` → `applyPromotionDie_` `:539`, `applyEmployerSuccess_` `:627` | promotion die, employer success/layoff | A, **no stage test** | Retired: out. **Active rows with stage `retired` are in**: POP-00470 drew `[Promotion] Promoted at Oakland Hospital after 49 years` at Y3C9, two cycles after her C111 `[Retirement]` line. Live: 65 Active rows carry stage `retired`, 34 of them hold a `BIZ-` and pay. |
| `runCareerEngine.js:1799-1812` hire pool | unemployed matcher | A (`:1799`), age < 65 (`:1810`), blank employer | never in the pool |
| `runCareerEngine.js:2184` headcount reconcile | layoffs when tracked staff > stated | A | not counted |
| `educationCareerEngine.js:1279` settlement room | new adult placement | A | not counted |
| `processAdvancementIntake.js:1272-1278` mint room | slot count | A | not counted |
| `applyBusinessDynamics.js:926` closed-business archive gate | tracked workers block archive | A | not counted |
| `lib/employmentRoster.js:25` derived roster | roster rows | A | not listed |
| `updateTransitMetrics.js:184` BART staffing | crew count | A | not counted |
| `educationCareerEngine.js:540-545` stage derivation | stage | S + C | left alone |
| `educationCareerEngine.js:608-642` `detectCareerMobility_` | CareerMobility `stagnant` write on every row; `CAREER_STAGNATION` hook at 0.5%/cycle for a `BIZ-` holder | none (deceased only, `:607`) | **reached.** Live: 24 of the 26 Retired-with-`BIZ-` rows meet the 40-cycle bar at C119 and draw the 0.5% hook die every cycle ("<name> has not advanced in N years"). |
| `checkForPromotions.js:316`, `processAdvancementIntake.js:1568,1611,2153` | tier ladder / emergence | A | never promoted a Tier |
| `runCivicRoleEngine.js:396` | civic roles | A | none |
| `updateCivicApprovalRatings.js:1705, 1845` | office candidates / challengers | A | never a candidate |
| `updateCivicApprovalRatings.js:753-756` | seat holder who is Retired | S | seat vacated or filled (R4) |

### 2C. Life events, bonds, health

| site | does | signal | effect |
|---|---|---|---|
| `generationalEventsEngine.js:414-416, 510` | births, graduations, retirement die, death, health events | none (skip list excludes Retired) | reached; **the retirement die can fire a second retirement on a Retired row** (live: 23 Retired rows are die-eligible at C119; BEATS: POP-00440 drew `[Retirement]` at C116 while Retired since 08-17; POP-00360 C108 and POP-00366 C113 likewise per 11-25 map) |
| `generationalEventsEngine.js:430-505` hospital lifecycle | discharge restores PriorStatus | — | a hospitalized retiree returns to Retired |
| `generationalEventsEngine.js:317` heat-wave admission | age 70+ in hot hoods | A (+ recovering) | **retirees excluded** from the heat-wave admission |
| `chaosCarsEngine.js:531` ambulance | Status → critical/hospitalized | A (+ blank, recovering) | a retiree hit gets the line, not the admission |
| `generationalEventsEngine.js:670-700` generic health admission | Status → hospitalized etc. | none | admits retirees (disagrees with the two rows above) |
| `generateCitizensEvents.js:3458` | daily life lines | none (deceased/traded/pending skip) | reached |
| `generateCitizensEvents.js:3790` | occupation work texture | S | no work lines |
| `generateCitizensEvents.js:3806-3819` | 7-line retired pool, `source:retirement`, total weight 5 | S | retiree-only lines |
| `citizenContextBuilder.js:78, 128, 134` | lifestate `retired`; `work` class only for `working`; `retirement` class only for Retired | S | gates content rows |
| `loadEventContentLedger.js:76, 84`; `generateCitizensEvents.js:4102` | `retired` flag and `lifestate=retired` conditions on content rows | S | LIVE ECL: 18 rows aim at retirees (12 `retirement.depth`, 4 `down.*`, 1 hood, 1 program) vs 116 `lifestate=working` |
| `generateCitizensEvents.js:2157` | "overheard coworkers talking about last night's scene" (`source:prevEvening` → class `eveningOut`, teen+) | none | reaches retirees: POP-00443 Y3C8, POP-00827 Y3C12 carry it while Retired |
| `generateCitizensEvents.js:2981` coworker index | with-whom coworkers | S | excluded (11-25 patch) |
| `bondEngine.js:494` `ensureBondEngineData_` name lookup; `bondEngine.js:2356` `buildBondLedgerIndex_` → `bondsFromSharedMoments_` `:648`, `updateExistingBonds_` `:858`, `processRomanceAndMarriage_` `:2435`, `processGCCourtship_` `:2728`, `processGCMarriageLottery_` `:2916`, `detectTriangleRivalries_` `:3093` | bonds, romance, marriage | S / A | retirees are outside the bond index: no new bonds from shared moments, no courtship or marriage |
| `householdFormationEngine.js:373, 383` | household formation | Retired allowed (`FORMS_STATUS`) | forms households (S322 ruling) |
| `runConductEngine.js:186` (`conductCohortRow_`) | conduct events | Retired allowed (comment) | reached |
| `generateGameModeMicroEvents.js:500` | game-mode micro events | S | excluded |
| `runAsUniversePipeline.js:578-600` | 2% PostCareer texture for UNI Retired ENGINE | S | UNI only (live: 6 Retired UNI rows — the five ex-A's + Kinder) |
| `utilities/citizenDialMap.js:108, 448` | `[Retirement]` folds family +4 / drive −4 once; a reflection tagged Retirement is an echo | tag | once per line |
| `lib/wakePerception.js:1195` | a bare `Retirement` log tag owes the citizen a wake | tag | the die (R1), R2 and R3 all write that tag |

### 2D. Display and scripts (no Status test unless stated)

| site | does | reach |
|---|---|---|
| `phase02-world-state/commuteFlowEngine.js:159` → `applyCityDynamics.js:1509-1566`, `updateTransitMetrics.js:247` | commute matrix → daytime lift, station load | **no Retired skip.** Live: of the 26 `BIZ-` retirees, 9 City-wide employers drop as `nonHoodWorkplace`, 17 enter (14 cross-hood, 3 same-hood); 9 SELF_EMPLOYED + 1 blank enter on their home diagonal (`:166`); 4 UNTRACKED unresolved. 27 Retired rows enter the matrix. |
| `scripts/buildCitizenCards.js:653-669` | card prints Status and `Employer:` line | all 26 |
| `world-view/build.js:107, 139-141` | person employer; business staff panel lists every ledger row with that key, Status shown | all 26; BIZ-00048, 00088, 00103, 00104 list only the retiree |
| `scripts/cascadeAudit.js:254-302` | blank-employer "unemployment" | counts retirees as employed (11-25, not re-read past `:254`) |
| `utilities/archiveCitizenExits.js:53, 120` | exits are deceased / traded only | a Retired row never exits |
| `phase07-evening-media/buildEveningFamous.js:87, 188` | famous list | Active or Retired |
| `generateMonthlyCivicSweep.js:117` | counts Retired rows | count only |

---

## 3. Live counts (LIVE, 2026-12-06 01:15 CST, before C119)

| measure | count |
|---|---|
| Status Retired | **40** (Active 1044). SNAP 35 → 40: the five W1 rows. |
| Retired with a `BIZ-` EmployerBizId | **26** (11-25: 22; +POP-00177, 00470, 00705, 00755). Others: SELF_EMPLOYED 9, UNTRACKED 4, blank 1 |
| Retired with Income > 0 | **11**: Tier 1 ×2, Tier 2 ×5, Tier 3 ×2, Tier 4 ×2. The four Tier 3–4 (POP-00177 246097, 00470 110684, 00302 65279, 00705 308853) are the W1 rows; D5 (`generationalWealthEngine.js:625`) sets them to 0 at the C119 fire. The seven Tier 1–2 keep pay indefinitely. |
| Retired with `BIZ-` and Income > 0 | 10 (all 11 except POP-00302, SELF_EMPLOYED) |
| Engine headcounts that count a Retired row | **0** (every engine count is Active-only, §2B) |
| Displays that list them as staff | world-view staff panel + cards: all 26 |
| Business_Ledger Key_Personnel naming a retiree | 2: BIZ-00104 "POP-00128 Kris Bubic" (owner form), BIZ-00088 "Bishop Antoine Vermeer (POP-00755)" (leader; not an owner tag) |
| Businesses whose only ledger link is a retiree (0 Active tracked) | 4: BIZ-00048, 00088, 00103, 00104 |
| Retired RoleType | 12 name the retirement ("Former…", "Retired…", "Ex-…"), 28 still the job title |
| Retired CareerStage / ClockMode | 40/40 `retired` / 40/40 ENGINE |
| Retired with an `[Retirement]` life line | 8 (00177, 00302, 00360, 00366, 00440, 00470, 00705, 00755) — 32 have none |
| Active with an `[Retirement]` line | 2: POP-00001 (sports path R2, ruled Active), POP-00510 (die R1, C109 "announced their retirement after a long career"; RoleType "Former MUBA player, Hall of Famer", stage `retired`, Income 70000, no employer) |
| Active with CareerStage `retired` | 65 (34 with `BIZ-` and pay) |
| Die-eligible at C119 (age ≥ 68 in 2042, no `[Retirement]` line, CIV ≠ y) | Active+stage retired 33, Active+working stage 6, **Retired 23** |
| C118 life lines | Retired 116 on 39 of 40 rows (2.90/row); Active 3330 on 1005 of 1044 (3.19/row) |

### The 26 Retired rows with a `BIZ-` key

| POPID | Name | RoleType | Employer | Tier | Income | how retired |
|---|---|---|---|---|---|---|
| POP-00114 | Mike Kinder | Former Manager, Oakland A's | BIZ-00005 Oakland Athletics | 1 | 0 | Retired by 08-12; pay 0 by hand 11-20 (`adc469f71`, 11-25 map) |
| POP-00124 | Steve Conrad | Ex-As Star - RF | BIZ-00005 | 1 | 149730 | W2 era |
| POP-00125 | Paul Skenes | Retired former As | BIZ-00005 | 1 | 223635 | W3 (prepAthleteIntegration) |
| POP-00126 | Orion Kerkering | Retired former As | BIZ-00005 | 2 | 225264 | W3 |
| POP-00128 | Kris Bubic | Retired former As / Bubic Burgers | BIZ-00104 Bubic Burgers (his own) | 2 | 243121 | W3 |
| POP-00129 | Dalton Rushing | Retired former As, Youth Baseball Coach | BIZ-00103 Firehouse 29 WO Baseball Academy (current work) | 2 | 118019 | Retired by 08-12 |
| POP-00177 | Elle Lilo | Harbor Tugboat Captain | BIZ-00012 Port of Oakland | 3 | 246097 | die C115 → W1 12-05 |
| POP-00288 | Marcus Wright | Server | BIZ-00048 West Side Cafe | 2 | 38788 | W2 |
| POP-00308 | Cathy Skeet | Elder Tech Liaison | BIZ-00034 Oakland Housing Authority | 4 | 0 | W2 |
| POP-00310 | Arnie Carter | Immigrant Legal Aid Worker | BIZ-00022 Alameda County Courts | 4 | 0 | W2 |
| POP-00321 | Jee Lei | After-School Program Director | BIZ-00016 Oakland City Schools | 4 | 0 | W2 |
| POP-00349 | Jiu Wong | Carpet Installer | BIZ-00020 Baylight Construction Authority | 4 | 0 | W2 |
| POP-00440 | Xing Patel | Ship Repair Foreman | BIZ-00012 | 3 | 0 | W2, then die again C116 |
| POP-00442 | Daire Green | Transit Operator (AC Transit) | BIZ-00013 AC Transit | 3 | 0 | W2 |
| POP-00443 | Ace Hill | ESL Teacher | BIZ-00016 | 3 | 0 | W2 |
| POP-00448 | Ray Neal | AC Transit Bus Operator | BIZ-00013 | 3 | 0 | W2 |
| POP-00470 | Maren Johns | Psychotherapist | BIZ-00015 Oakland Hospital | 3 | 110684 | die C111 → promoted Y3C9 → W1 12-05 |
| POP-00472 | Josie Wong | Commercial Painter | BIZ-00020 | 4 | 0 | W2 |
| POP-00473 | Destiny Ochoa | Disability Rights Advocate | BIZ-00034 | 4 | 0 | W2 |
| POP-00594 | Robert Corliss | Retired Estuary Power & Gas Engineer | BIZ-00032 Estuary Power & Gas | 3 | 0 | W2 |
| POP-00705 | Jessie Berry | Harbor Tugboat Captain | BIZ-00012 | 4 | 308853 | die C109 → W1 12-05 |
| POP-00729 | Patricia Nolan | Retired teacher | BIZ-00015 | 4 | 0 | W2 |
| POP-00733 | Dorothy Rios | Retired | BIZ-00016 | 4 | 0 | W2 |
| POP-00755 | Antoine Vermeer | Senior Pastor / Faith Leader | BIZ-00088 Cathedral of the Living Word | 2 | 141777 | die C112 → W1 12-05 |
| POP-00827 | Gloria Liu | School Principal | BIZ-00016 | 4 | 0 | W2 |
| POP-00863 | Charlene Gutierrez | Dental Hygienist | BIZ-00025 Piedmont Avenue Medical Center | 4 | 0 | W2 |

### Traces (GITSNAP + BEATS + LIVE)

| POPID | path |
|---|---|
| POP-00440 Xing Patel | 08-12 `Active\|BIZ-00012\|255081\|stage retired` → 08-17 `Retired`, all else same (W2) → Income 0 between 08-29 and 08-31 (D5) → C116 engine `[Retirement]` "transitioned into retirement" on an already-Retired row (BEATS `Y3C12`, Cycle 116) → today same: RoleType still "Ship Repair Foreman", key BIZ-00012 |
| POP-00470 Maren Johns | stage `senior` 08-17 → `retired` 08-21 (before any event) → C111 die `[Retirement]`, Status stays Active, Income 104144 → 110684 by 10-27 → Y3C9 `[Promotion] Promoted at Oakland Hospital after 49 years as a Psychotherapist` (employer book has no stage test) → W1 Status Retired 12-05 → live Income 110684 until C119 |
| POP-00125 Paul Skenes | Retired at the 08-12 capture (W3 script queued it) → key BIZ-00030 → BIZ-00005 between 08-22 captures (writer not traced, 11-25 map) → Tier 1, Income 223635 unchanged since |
| POP-00288 Marcus Wright | 08-12 Active → 08-17 Retired (W2), Tier 2 so D5 exempt, Income 38788 kept → key BIZ-00030 → BIZ-00048 between 09-26 and 10-12 (writer not traced) → sole ledger link of West Side Cafe |
| POP-00755 Antoine Vermeer | 08-12 Active, key BIZ-00028 → C112 die "announced their retirement after a long career", Status stays Active → W1 12-05 → key now BIZ-00088 (Cathedral), Key_Personnel still names him as Bishop; no successor (engine.378) |

---

## 4. Gaps, as facts

### 4A. What a Retired citizen's week is in the engine

Each fire, a Retired row: draws ~3 daily life lines (atmospheric core, no work texture, 7-line code pool + 18 content rows aimed at retirees); can be hospitalized by the generic health die (not by heat wave or ambulance), can die, can give birth if in range, can draw the retirement die again; forms households; has CareerMobility written `stagnant` and, if it holds a `BIZ-`, a 0.5% stagnation hook; counts in the commute matrix. It does **not**: save, spend, take debt, take a money shock or windfall (money loop Active-only); bond, court or marry (bond index Active-only); get hired, promoted, laid off; enter the casino; run for office; move tiers. Its Income is 0 (Tier 3–4) or frozen (Tier 1–2); its NetWorth never moves except by inheritance or a heritage owner gain. Nothing releases its employer, rewrites its RoleType, or writes a bio line.

### 4B. Where the path is incomplete

| # | gap | evidence |
|---|---|---|
| G1 | The engine's own retirement event never sets Status. The code's stated intent is "Retirement is an EVENT: Status=Retired" (`educationCareerEngine.js:449-453`, `generationalWealthEngine.js:617-621`); the event writes a line only. 5 rows needed hand writes on 12-05; POP-00510 is still Active with the line. | `generationalEventsEngine.js:642-652` vs death `:659`. **Already owned:** engine.377 fix-map `output/research-build/2026-12-05-grok-scene/fix-map.md:164` ("Owed in engine.377: the retirement event sets Status Retired … sandbox after the C119 fire"). |
| G2 | The die re-fires on rows already Retired (no Status test; only the `[Retirement]` line guards). 23 Retired rows eligible now; 3 have already drawn it. | `:414-416`, `:1379` |
| G3 | No path releases the employer. No writer clears EmployerBizId on a Retired row (the layoff clear `careerRecordLayoff_` is Active-only; the intake door cannot blank). 26 keep a key; 4 businesses' only link is a retiree. | §2B; `processAdvancementIntake.js:1006` |
| G4 | No income source after retirement for Tier 3–4: D5 zeroes Income; no pension; the money loop skips the row, so NetWorth is frozen rather than drawn down. | `generationalWealthEngine.js:625, 413-415` |
| G5 | Tier 1–2 retirees keep a salary the engine never re-prices or saves. | `:625` exemption + `:415` |
| G6 | RoleType keeps the job on 28 of 40 Retired rows; nothing writes "Retired"/"Former" except the sports path. | §1B |
| G7 | No `Now:` bio line at an engine retirement (only R2 writes one). **Already owned:** engine.336 (`ROLLOUT_PLAN.md:133`, `Now:` lines for ledger-changing moments). | `applyGameNightMoments.js:346-349` |
| G8 | A retired leader stays the leader. **Already owned:** engine.378 (`ROLLOUT_PLAN.md:110`). | `triggerRetirementCascade_` writes no successor |
| G9 | 65 Active rows carry CareerStage `retired` from the old age-65 stamp; **already put to the builder** in engine.377 (fix-map `:178`, "re-derive these rows' stage from age"). | §3 |

### 4C. Where two writers or readers disagree

| # | disagreement | sites |
|---|---|---|
| D1 | Retirement signal: career main loop and custody read CareerStage (`runCareerEngine.js:353, 1463`); the employer book that drives promotions and success layoffs reads Status only (`:404-448`); the wealth engine reads Status but its comment says both (`generationalWealthEngine.js:615` vs `:625`); content gating reads Status (`citizenContextBuilder.js:78`). Result: POP-00470 retired by event, then promoted. | listed |
| D2 | Sports retirement keeps Status Active and pays a post-career figure; the engine retirement sets nothing; the hand writes set Status Retired and leave pay to D5. Three outcomes for one life event. | R1, R2, W1 |
| D3 | Health admission: generic health die admits retirees; heat wave (age 70+) and ambulance admit only Active/recovering. | `generationalEventsEngine.js:317`, `chaosCarsEngine.js:531` vs `:670-700` |
| D4 | D5 zeroes a Retired Tier 3–4 Income at step 1; the owner draw at step 1.7 re-sets an owner's Income with no Status test. (0 live rows today.) | `generationalWealthEngine.js:625` vs `:1117-1205` |
| D5 | Households form with retirees (`FORMS_STATUS`), but retirees are outside the bond index, so they never court or marry. | `householdFormationEngine.js:373` vs `bondEngine.js:2356` |
| D6 | Text written for workers reaches retirees: "overheard coworkers…" (`generateCitizensEvents.js:2157`, class `eveningOut`). | POP-00443, POP-00827 |

### 4D. Earlier records the code contradicts

| record | claim | code |
|---|---|---|
| commit `fdf34db78` / fix-map `:139` | "The retirement event sets CareerStage only" | the die writes LifeHistory + LastUpdated + a log row; no CareerStage write (`generationalEventsEngine.js:1810-1833`). The rows' `retired` stage predates their events (POP-00470: stage `retired` at the 08-21 capture, event C111). Fix-map `:149` ("writes the [Retirement] line only") is the correct read. |
| G-EC75 (`production_log_run_cycle_c117_gaps.md:315`) | `applyGameNightMoments.js:333` writes a retired stage | `sportsRetire_` (`:318-351`) writes no CareerStage; `:333` is the EconomicProfileKey read. `utilities/citizenDerivation.js:158` and `processAdvancementIntake.js:1247` do write `retired`, at mint only (R6). |
| 11-25 map §2 | "no cell changes" from the die | correct (LastUpdated aside) |
| `generationalWealthEngine.js:615-616` comment | Status or CareerStage retired both count | code tests Status only (`:625, :632, :792, :1025`) |

---

## 5. Owner questions vs code defects

### 5A. Already ruled — not questions

| date | ruling (verbatim) | source |
|---|---|---|
| 2026-08-30 | "just cause a citizen is 65 doesn't automatically retire them" | `educationCareerEngine.js:449-450` |
| S398 (2026-08-29/30) | retired or deceased → Income 0; Tier 1–2 exempt ("a retired star's $220k is Paulson's call") | `generationalWealthEngine.js:612-621` |
| S322 | Retired/Recovering residents form households | `householdFormationEngine.js:368-373` |
| S277 / S280 | retirement changes what they get — no work texture, a retired pool instead | `generateCitizensEvents.js:3785-3805` |
| 2026-11-05 | sports retirement: Status stays Active — "Vinnie is 38 … putting him off Undocked and in a retirement event loop doesn't make sense" | `applyGameNightMoments.js:296-297` |
| 2026-11-07 | engine.338 post-career Income by Tier at the sports flip; "newest life altering moments should add a line atop the bio" | `applyGameNightMoments.js:283, 306-310` |
| 2026-11-17 | retiring hits the dials "Once" | `utilities/citizenDialMap.js:444-448` |
| 2026-12-05 | "Yes if they retire their events should fire as a retired citizen" | fix-map `:147` |
| 2026-10-17 (rule) | "Engine hires solely from blank employer cells"; correcting a wrong link "is a data fix, not a life change" | brainSearch `rule` hits |

The 11-25 remark stays open: "employer key would have to switch to something else perhaps and its employer go into bio ? Probably another odd job needing to be looked into" (G-EC75).

### 5B. Owner questions (judgments about the world) — not answered here

1. When a citizen retires, what happens to their employer?
   - (a) The key is cleared and the employer is named in their history (bio `Now:` line or life line).
   - (b) The key stays, and every reader that means "works there" skips Retired rows.
   - (c) The key moves to a separate "former employer" field.
2. What does a retired Tier 3–4 citizen live on?
   - (a) Nothing new: Income stays 0 and savings sit untouched (today).
   - (b) A pension or Social-Security-like Income set from their last pay or a World_Config dial.
   - (c) Income 0, but the money loop draws their living costs from NetWorth each week.
3. Should a retired Tier 1–2 citizen's Income stay as it is, or follow a post-career figure like the sports flip?
   - (a) Keep as is (the S398 exemption).
   - (b) Same World_Config post-career figure as engine.338.
   - (c) Zero like Tier 3–4.
4. What does RoleType say after retirement?
   - (a) "Retired <old title>".
   - (b) "Former <old title>" (the sports convention).
   - (c) Unchanged; the retirement lives in Status and the bio.
5. Can a retired citizen still have a love life — court, marry, form new bonds?
   - (a) Yes, like any adult (bond index includes Retired).
   - (b) Existing bonds only, no new romance.
   - (c) As today: outside the bond engine.
6. Should a retiree's money still move week to week — savings yield, shocks, windfalls, debt?
   - (a) Yes, same money loop as working adults.
   - (b) Shocks and windfalls only, no saving.
   - (c) As today: frozen.
7. Can a retired citizen un-retire — take a job again, start a business, take a seat?
   - (a) Yes, through the hire pool / intake with Status back to Active.
   - (b) Only by an authored intake row.
   - (c) Never.
8. Who retires by the engine's die — does it stay one rule for everyone at 68+, or change by job, Tier or wealth?
   - (a) Keep the current die (age ≥ 68, Tier 4 half rate).
   - (b) Odds read from job, wealth and health (dials on World_Config).
   - (c) Only by authored events.
9. Should the 23 rows that are already Retired but have no `[Retirement]` line (the 08-16 flips and scripts) get a life line for it?
   - (a) Leave their history as is.
   - (b) One engine-written line on the next fire.
   - (c) A builder-written line per row.
10. Should a retired citizen still be hospitalized by heat waves and ambulance events like the generic health die does?
    - (a) Yes, all three admit retirees.
    - (b) Only the generic die (today).
    - (c) Heat wave yes (age 70+ is its target), ambulance no.

### 5C. Code defects with one answer from the code's own intent

| # | defect | intent in code | where |
|---|---|---|---|
| C1 | the retirement event does not set Status Retired | "Retirement is an EVENT: Status=Retired" | `generationalEventsEngine.js:642-652` (engine.377 owns it) |
| C2 | the die fires on rows already Retired | `:416` comment "Retired stay (they live here)" + the one-retirement guard `:1379` | add a Status test at `:642` |
| C3 | the employer book has no stage/Status-retired test, so stage-retired Active rows draw promotions | the main loop's "either signal ends the career path" (`runCareerEngine.js:1474-1477`) | `runCareerEngine.js:404-448` (depends on G9's builder answer for the 65 rows) |
| C4 | `detectCareerMobility_` writes `stagnant` and draws stagnation hooks for Retired rows | the hook is "for a tracked employee (an employer that could have promoted them)" (`educationCareerEngine.js:619-621`) | `:607` |
| C5 | the commute matrix counts Retired rows as commuters | the matrix is "work hood" (`commuteFlowEngine.js`) | `:159` |
| C6 | worker-only text reaches retirees ("overheard coworkers…") | the lifestate gate's "no work moments for … retired" (`citizenContextBuilder.js:128`) | `generateCitizensEvents.js:2157` |
| C7 | `generationalWealthEngine.js:615-616` comment says CareerStage retired counts; the code does not | comment vs code | doc fix, or code per G9 |

Not traced: what desks did with stagnation hooks naming retirees; the live Employment_Roster tab; the owner of the 08-16 hand flips per row (only the commit note); `cascadeAudit.js` and `buildJaxSlice.js` beyond the 11-25 map.

Filed by the session from the Opus agent's returned text (the agent could not write files); read-only map, 2026-12-06.

## Builder rulings (2026-12-06, asked one by one from §5B)

1. Employer at retirement: "Moved to a 'former employer' field" — a new ledger column; EmployerBizId released.
2. Ordinary (Tier 3–4) retiree's income: "A pension from last pay" — the share a World_Config dial.
3. Star (Tier 1–2) retiree's income: "This is wrong", then "There is code for this to read". Read: engine.338 (builder 2026-11-07), `applyGameNightMoments.js:300-316, 331-341` — a GAME-clock Tier 1–2 player's playing salary ends at the feed's retirement flip and Income becomes World_Config `postCareerIncomeTier1` / `postCareerIncomeTier2` (250,000 / 120,000; `engine94SheetContract.js:510-511`). So a retiring star player IS re-priced; the question's "nothing re-prices it" was wrong. Not covered by that code: Tier 1–2 rows retired before it or off the GAME clock (live: 00124, 00125, 00126, 00128, 00129, 00288, 00755). No new ruling taken; the S398 exemption stands for them.
4. Title: "Retired <old title>".
5. Bonds: "Yes, like any adult" — retirees enter the bond index (friendship, courtship, marriage).
6. Coming back: "Yes, through the normal doors" — hire, business, seat; Status back to Active when it happens.
7. Who retires: "Odds from their life, as dials" — age plus job, savings, health; numbers on World_Config.
8. The 32 Retired rows with no retirement line: "One engine line at the next fire" (engine-written, no hand edit).
9. Money week to week: "Yes, the same money life" — pension in, costs out, savings/debt/shocks/windfalls.
10. Health: "All three admit them" — heat wave and ambulance treat a retiree like the generic health roll.
