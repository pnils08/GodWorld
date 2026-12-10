# engine.390 Task 1 — every reader of a citizen's Status (read-only survey, 2026-12-09)

Scope: `phase*/`, `utilities/`, `lib/`, `scripts/` (non-test), `dashboard/`, plus `world-view/build.js`. Only the **Simulation_Ledger citizen `Status`** column. Other tabs' own Status columns (initiatives, bonds, households, offices, programs, Generic_Citizens, Hospital/judicial cases, Employment_Roster) are listed in the last section and are NOT counted. Every row was read in the code, with the line numbers from `grep -n` on 2026-12-09 (working tree, main).

## How to read "if Status were 'Unemployed' today"

Values are lowercased before comparing nearly everywhere, so `Unemployed` becomes `unemployed`. Three code shapes decide what happens:

- **Deny-list** (`=== 'deceased' || 'inactive' || 'traded' || 'pending' [|| 'detained']` → skip): `unemployed` is not in the list, so the citizen is **treated as living and active** by that code. This is the shape of most "life happens" systems.
- **Allow-list** (`!== 'active' → continue`, `=== 'active'`, `FORMS_STATUS = {active, retired, recovering}`): `unemployed` falls out, so the citizen is **dropped from that system as if gone**. engine.369 had to widen exactly these for `Retired` (bondEngine `buildBondLedgerIndex_`, householdFormation, heat wave, ambulance).
- **Default branch** (`else` after hospital/retired tests): `unemployed` reaches the default, which is the "working adult" branch.

Classes: **COUNTS-AS-ACTIVE** = reads as active as written, life keeps happening, no change needed. **SKIP-OK** = the skip is right for an Unemployed citizen (GAME-clock sports rows, employer-keyed staff lists they are not on, reporter-only paths). **NEEDS-RULING** = a sim judgment (pay, work lines, hiring, events, money, media, world-view). **BREAKS** = the code would treat an Unemployed citizen as gone / dead / retired / not a resident (an allow-list that drops a living adult from a core life system), or throws. "BREAKS" rows are mechanical defects of the same kind engine.369 fixed for Retired; they have one answer ("Unemployed counts like Active here") unless the builder rules otherwise.

## Facts the table rests on (read, not assumed)

- **No code writes `Unemployed` to Status today.** A layoff leaves Status untouched (`careerRecordLayoff_`, `runCareerEngine.js:254-266`: blanks `EmployerBizId`, stamps LastUpdated, one `[Career-Layoff]` line, one log row, the engine.276 debt note). A hire leaves Status untouched too (the matcher writes `EmployerBizId`, income, `[Career-Hired]`).
- **Unemployed already exists as a word in four places:** (1) the hire matcher's pool, called "the unemployed pool" (`runCareerEngine.js:1794`), Active + blank employer + 18-64 + tagged; (2) a **pressure event** `unemployed` (`runCareerEngine.js:2105-2121`, `emitPressureTag_`, lines "another week of applications and no callback", `citizenDialMap.js:607`; dial `drive -1`, `citizenDialMap.js:277`; first-week Stumble, `:483`) on every pool member the windows did not take who is laid off or has Income 0; (3) `householdFormationEngine.js:1050` reads that pressure as `into.jobless` stress; (4) `utilities/ensureNeighborhoodDemographics.js:437` counts `occupation === 'unemployed' || 'seeking work' || status === 'unemployed'` toward hood `unemployed`, but only in the one-time seed of an empty Neighborhood_Demographics tab (`updateNeighborhoodDemographics.js:55`); the live ledger has no Occupation column (`lib/wakePerception.js:719`), so today this counts 0 from the ledger; `status === 'unemployed'` would be the only trigger.
- **Hospital and custody carry the prior Status through, as free text.** Admission records the row's raw Status as `PriorStatus` (`generationalEventsEngine.js:728-729, 753-754`; `chaosCarsEngine.js:549, 579`); discharge writes it back as given (`:451-458`, via `hospitalPriorStatusForDischarge_`); custody release writes `c.PriorStatus || 'active'` (`judicialLifecycle.js:676`). Neither validates the value (only `detained` is refused, `buildCyclePacket.js:963`). So Unemployed survives a hospital stay or an arrest without code change.
- **Layoff paths (all five go through `careerRecordLayoff_`, the one blanking write):** `applyEmployerSuccess_` layoff (`runCareerEngine.js:683` → `careerApplyLayoff_` `:471`), the promotion die L-down (`:601` → `careerApplyLayoff_`), `applyCustodyDismissals_` (`:380`), `reconcileBusinessHeadcounts_` Half 2 (`:2210`). `applyBusinessDynamics.js` writes no layoff of its own: it sets `S.businessDeclines`, and the career engine's Half 2 fires the workers. Layoff gates: `careerEmployerBook_` requires Status `active` (`:441`), reconcile requires `Active` strict (`:2184`); **custody dismissal requires Status `detained` or a health state** (`:337`), so on that path the row is never Active at layoff time.
- **Hire paths (every write of a tracked/sentinel employer onto an existing or new row):** `matchUnemployedToOpenings_` unemployed hire (`runCareerEngine.js:1965` `hRow[iEmployerBizId] = bizId2`) and civic open-slot mover (`:2041`, already employed, not an Unemployed event), `settleAdulthood_` (`educationCareerEngine.js:1349`, first job at 18; its no-room branch leaves the employer blank and writes "seeking work (no tracked opening)" into the `[Adulthood]` line, `:1372`), `processAdvancementIntake.js` mint (`:1297` tracked pick/carried, `:1307` sentinel, or `Seeking work (no tracked opening ...)` appended to LifeHistory with the employer blank `:1309`), the intake existing-row door (`:1001`, writes the employer onto an existing row, never Status), and the GC→SL mints in `bondEngine.js:2813/3030` (Active). Intake mints write Status `Active` (`:1175`); `godWorldEngine2.js:1841` writes `Active` to Generic_Citizens, not the ledger.
- **Sequence in a fire (Phase 5, `godWorldEngine2.js:743-776`, repeated at `:2468-2503` for the second entry point):** BusinessDynamics → CivicRoles → Maneuver → **Career** (layoff + hire) → Education → Household → Conduct → **Generational** (event die, hospital) → Judicial → Youth → Intake → NamedCitizens → CitizenEvents → Promotions → **Bonds** → Advancement (intake mints) → **HouseholdFormation** → **GenerationalWealth** (money loop, income rule, D3/D4 floors) → EducationCareer → Trajectory → MigrationTracking. A layoff that set Status Unemployed in Career is read by every later phase **the same Cycle**; the hire sets Active in Career, so the money loop that follows it reads Active the same Cycle.

## Summary

**Count.** 166 table rows = **223 file:line sites in 102 files** (the plan's "99 checks across 35 files" counted `=== 'active'`-style compares in engine files; this survey counts every read of a citizen's Status: deny-lists, allow-lists, health-state tests, restores and displays, plus the cron scripts and hand tools). By class — rows / sites:

| class | rows | sites |
|---|---|---|
| COUNTS-AS-ACTIVE | 76 | 100 |
| SKIP-OK | 28 | 47 |
| NEEDS-RULING | 44 | 57 |
| BREAKS | 18 | 19 |

Of the 223 sites, 157 are in engine-run code (`phase*/`, `utilities/`, `lib/`): 75 count-as-active, 25 skip-ok, 38 needs-ruling, 19 break. The other 66 are scripts (the crons that feed the desks, hand tools, one-off migrations): 25 / 22 / 19 / 0.

**BREAKS (all 18 rows are allow-lists on `active`, like the Retired gaps engine.369 closed; each has one answer, "an Unemployed adult counts like Active here").**

1. `canonNeighborhoodLoader.js:331` — hood tracked headcount skips non-Active; drives `hoodCitizenFloor`, so a hood of laid-off residents reads under-floor and the generic feeder over-draws it.
2. `generationalWealthEngine.js:419` — the **money loop** skips the row: no saving, no debt lean, no shocks or windfalls, no default; and the engine.276 job-loss debt step lives inside it (`:471`), so a layoff that sets Unemployed in Career loses its own debt step the same Cycle.
3. `generationalWealthEngine.js:1773` — no wealth-mobility arc (a fall in WealthLevel after the job loss is never read).
4. `householdFormationEngine.js:566` — `loadCitizens_` Active-only: no births, marriages, household income or stress pass for the citizen.
5. `householdFormationEngine.js:383` — `FORMS_STATUS = {active, retired, recovering}`: no criteria household formed or joined.
6. `bondEngine.js:2376` — `buildBondLedgerIndex_` Active/Retired only: no bonds, courtship or marriage.
7. `generationalEventsEngine.js:326` — heat wave pool Active/recovering/Retired only: an Unemployed 70+ is exempt.
8. `chaosCarsEngine.js:533` — ambulance admits Active/blank/recovering/Retired only: the emergency lands with no Status change, hook or hospital receipt.
9. `migrationTrackingEngine.js:499` — no post-move "settled in" verdict.
10. `checkForPromotions.js:705` — not counted in the arrival wave's sex balance.
11-16. `processAdvancementIntake.js:1568, :1611, :2327, :2432/:2478, :3343, :3394` — Famous floor and tier ladder skip them; `familyAnchorOf_` returns null for a non-Active, non-deceased anchor so a pending family arrival is released as "spot closed"; the family-promotion draw never picks them; a dead one's household is not inherited; emergence-bond names do not resolve to them.
17-18. `phase07-evening-media/buildEveningFamous.js:90, :238` — an Unemployed cultural figure or fame-bar citizen is never sighted out on the town (the file lists "died, left or in hospital" as the reasons to drop).

None of the 18 throws. No site reads Unemployed as `deceased`, `retired` or archived: the dead-words (`deceased`/`traded`/`pending`/`inactive`/`departed`) are exact-match everywhere; the only regex that could catch a new word is `scripts/canvassDoors.js:33` `/deceased|archived|moved|traded/i` and it does not. `deriveLifeState_` has no Unemployed branch: a titled adult reads `working`, an untitled one `none`.

**NEEDS-RULING, by topic (44 rows).**

- **Pay (7).** Nothing makes Unemployed mean no pay. A layoff cuts Income 12-20% and leaves it; the income rule keeps it (`generationalWealthEngine.js:632-668`: kept when the row has an `EconomicProfileKey` or any Income above 0); D3 floors only `BIZ-` employers and cannot touch a blank employer; D4 raises SELF_EMPLOYED/UNTRACKED rows (so the 61 moved to `UNTRACKED` and left paid get raised every fire unless Status is tested); D2 re-prices only a keyless Income-0 row as a wage (`:688`); household income reads the kept Income (`householdFormationEngine.js:1314`); custody lost-pay/fine settlement and the two seed/aggregate scripts read Income too. Rulings: pay while Unemployed (none / a benefit / kept), what D4 does to Unemployed + UNTRACKED, how long.
- **Hiring (6).** The matcher pool is "Active + blank employer" (`runCareerEngine.js:1799`); who is in it after the flip (Unemployed only, or Unemployed plus the Active blank-employer 61) is the first ruling. Then the writers: custody dismissal fires on a `detained`/in-care row and cannot set Status without clobbering custody (`:337`); a no-room 18th-birthday settle (`educationCareerEngine.js:1190, :1372`) and a no-room mint (`processAdvancementIntake.js:1175, :1309`) both leave an adult Active with a blank employer and say "seeking work"; the intake existing-row door (`:1001`) and `linkCitizensToEmployers.js:154` can hand an employer to a row and leave its Status as it was.
- **Events / lines (14).** Retirement is rolled only by `active` rows (`generationalEventsEngine.js:654`): an Unemployed 62-year-old cannot retire. The only looking-for-work event today is the `unemployed` pressure line (`runCareerEngine.js:2105-2121`: laid-off or Income-0 pool members, one line a Cycle, Stumble then Strain, dial drive -1; `householdFormationEngine.js:1050` reads it as `jobless` stress; the wear cause exists in `citizenMemory.js:451`). Its input is the Active pool, so it moves to the Unemployed pool with the flip. Work lines for someone out of work: `deriveLifeState_` makes a titled Unemployed adult `working` (`citizenContextBuilder.js:85`), so the ECL work class, the occupation texture pool (`generateCitizensEvents.js:3996`), the transit-disruption line (`:4269`), workplace-accident and commute-train hits (`chaosCarsEngine.js:143, :278`) and the career-event loop (`runCareerEngine.js:1472`) all still treat them as at work. The ECL vocabulary has `retired` and `lifestate`, no `unemployed` (`loadEventContentLedger.js:78-93`). Also: the evening pool flag (`generateCitizensEvents.js:3882`), CareerMobility `stagnant` (`educationCareerEngine.js:608`), the UNDOCKED cast (`casinoLedgerEngine.js:709`, `undockedDraw.js:92`).
- **Money / savings (3).** The money loop BREAKS row above; casino and slips (`casinoLedgerEngine.js:456`, `scripts/casinoLedger.js:88`); does a household with an out-of-work earner still buy a home (`generationalWealthEngine.js:1961`).
- **Media / desks / voices (9).** Desk sourcing and packets read Active only (`newsroomSourcing.js:352/394/430`, `cron-desk-run.js:3143`, `buildJaxSlice.js:292`, `livedExperiencePacket.js:752/797`, `buildCivicVoicePackets.js:359`, `engine-auditor/resolveAffectedCitizens.js:47`); what voices are told (`wakePerception.js` record carries kept Income and a blank employer; `personaProvider.js:280` prints "status Unemployed"; `workerWake.js:777`).
- **World-view (1) and world numbers / audits (2).** `world-view/build.js:100-112, :144` shows no employer and no Status for them. `ensureNeighborhoodDemographics.js:437` is the one reader that already says `status === 'unemployed'` (hood `unemployed` count, ledger seed only; live hood unemployment is modeled in `updateNeighborhoodDemographics.js:275-287`); `cascadeAudit.js:261/271` counts Active and blank employers.
- **Civic (2 rows, 3 sites).** A named challenger and candidate pools require Active (`updateCivicApprovalRatings.js:1495, :1715, :1855`).

**Writer sites** — see "Exact writer sites" at the end: layoff is `careerRecordLayoff_` (`runCareerEngine.js:254-266`, the one function that blanks `EmployerBizId`), four callers (`:683`, `:601`, `:2210`, `:380`); only the custody dismissal fires on a non-Active row. Hire is `runCareerEngine.js:1965` (the matcher), with `educationCareerEngine.js:1349`, `processAdvancementIntake.js:1297/:1307` and the existing-row door `:1001` as the other employer writes; the hospital and custody restores already carry any Status string through as free text.


## The table

Columns: `file:line` | what it does with Status (condition quoted) | if Status were `Unemployed` today | class.

### phase01-config

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `canonNeighborhoodLoader.js:331` | `countTrackedByHood_`: `String(row[iS]).trim().toLowerCase() !== 'active'` → skip | not counted in any hood's tracked headcount; that count is the denominator for `hoodCitizenFloor` ("tracked (Active Simulation_Ledger) citizens a neighborhood should hold", `engine94SheetContract.js:973`) → a hood full of laid-off residents reads under-floor and the generic feeder over-draws it | BREAKS |
| `godWorldEngine2.js:2024` | `updateNamedCitizens_`: `status === 'Deceased'` (capital D) → skip; else stamps LastUpdated | passes; stamped like any ENGINE row (the capital-D test never matches the engine's lowercase `deceased` anyway — existing, not an Unemployed issue) | COUNTS-AS-ACTIVE |

### phase02-world-state

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `commuteFlowEngine.js:161` | deny `deceased`/`inactive`/`departed`/`traded` → skip | counted as a living commuter (`stats.citizens++`) | COUNTS-AS-ACTIVE |
| `commuteFlowEngine.js:171` | `st === 'retired' \|\| (st !== '' && st !== 'active' && stage === 'retired')` → employer treated as blank | not retired → falls to the normal path; the layoff already blanked the employer, so `!emp` → "works from or near home … someone between jobs" (the file's own comment, `:175-176`) and is counted at home | COUNTS-AS-ACTIVE |
| `updateTransitMetrics.js:184` | `transitStaffing_`: `status === 'active'` counts crew at the transit employer; `TRANSIT_CREW_OUT_STATUSES` (hospitalized … detained) listed as short | a laid-off crew member has a blank employer, so the row is skipped at `:180` before Status is read; never crew, never listed short | SKIP-OK |

### phase04-events

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `careJusticeService.js:173` | `careJusticeDemand`: deny `deceased`/`inactive`/`traded`/`pending`/`detained` → skip | in the hood care-demand index like any adult | COUNTS-AS-ACTIVE |
| `chaosCarsEngine.js:265` | citizen target pool: same deny-list incl. `detained` | can be hit by a chaos vehicle | COUNTS-AS-ACTIVE |
| `chaosCarsEngine.js:278` (+ `:143`) | transit-served vehicle and `workplace_accident` need `deriveLifeState_(...).working === 'working'` | `working` comes from the title (`occ`), not the employer (`citizenContextBuilder.js:85`): an Unemployed adult who keeps a RoleType reads "working" and can take a workplace accident or the commute-train hit; with a blank title reads `none` and cannot | NEEDS-RULING (work lines) |
| `chaosCarsEngine.js:533` | ambulance admission only when `curStatusW === '' \|\| 'active' \|\| 'recovering' \|\| 'retired'` | not admitted: the ambulance outcome line and ripple still land (`:815-830`, "not conditional on the status flip") but Status never flips to critical/hospitalized, no `CITIZEN_HOSPITALIZED` hook and no hospital receipt are cut (all three sit inside the `:533` block) — a medical emergency with no patient | BREAKS |
| `chaosCarsEngine.js:571, :805` | arrest: receipt unless `CHAOS_HEALTH_STATES` has the status; then `jr[js] = 'detained'` unless health state / deceased / GAME | Unemployed is arrested and detained; `priorStatus` = the row's raw Status, so release writes `Unemployed` back (`judicialLifecycle.js:676`) | COUNTS-AS-ACTIVE |
| `generateGameModeMicroEvents.js:500` | GAME clock only; skip `inactive`/`deceased`/`retired`/`traded`/`pending` | GAME rows are never laid off | SKIP-OK |
| `generateGenericCitizenMicroEvent.js:524` | deny `deceased`/`inactive`/`traded`/`pending` | draws the daily micro-event texture; the pool is not work-gated here | COUNTS-AS-ACTIVE |
| `generationalEventsEngine.js:326` | heat-wave victim pool: `hStatus !== '' && !== 'active' && !== 'recovering' && !== 'retired'` → skip | an Unemployed 70+ is exempt from the heat wave (engine.369 widened this one line for Retired) | BREAKS |
| `generationalEventsEngine.js:424` | main row loop: `status === "deceased" \|\| "inactive" \|\| "traded" \|\| "pending"` → skip | processed as a living adult: health roll, death roll, births, marriages' downstream lines | COUNTS-AS-ACTIVE |
| `generationalEventsEngine.js:437-461` | hospital state machine (`hospitalized`/`critical`/`recovering`/`injured`/`serious-condition`); discharge `newStatus === 'active'` is replaced by the carried PriorStatus (`:451-458`) | Unemployed is not a health state → admitted as a new intake at `:735` with `priorStatus: ledgerStatus` (`:728-729`, raw `Unemployed`); discharge restores `Unemployed` | COUNTS-AS-ACTIVE |
| `generationalEventsEngine.js:654` | retirement die only when `status === "active"` | an Unemployed adult never rolls retirement (a 62-year-old out of work cannot retire; they wait for a hire or stay Unemployed to death) | NEEDS-RULING (events) |
| `generationalEventsEngine.js:687, :696` | death sets `deceased`; `row[iStatus] === "deceased"` skips the admission | unchanged; an Unemployed death is a death | COUNTS-AS-ACTIVE |
| `generationalEventsEngine.js:1832` | `widowSurvivingSpouse_`: skip `deceased` | Unemployed spouse widowed normally | COUNTS-AS-ACTIVE |

### phase05-citizens — career, hire, layoff (`runCareerEngine.js`)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `runCareerEngine.js:297` | `applyCustodyDismissals_` row maps: `lower0 !== 'deceased'` → row kept for the owner-draw lookups | in the maps | COUNTS-AS-ACTIVE |
| `runCareerEngine.js:304` | same function: `Status === 'Active'` (case-sensitive) counts a seat at `BIZ-` | an Unemployed row has no `BIZ-` key; no effect | SKIP-OK |
| `runCareerEngine.js:337` | custody dismissal stage: only a row whose Status is `detained` or a health state (`judicialHealthStatus_`) is dismissed; any other Status "skipped this Cycle" | the dismissed citizen is `detained` (or in care) at the moment of layoff, never Active. A layoff that wrote Status Unemployed here would overwrite `detained`/health Status mid-case: judicial `:678-682` re-asserts `detained` next Cycle and release writes the case's `PriorStatus` (the Status before the arrest), so the Unemployed flag would be lost and a dismissed citizen would come out Active with a blank employer | NEEDS-RULING (hiring/layoff writer) |
| `runCareerEngine.js:441` | `careerEmployerBook_`: `!== 'active'` → skip (staff of tracked employers for the promotion die and employer-success) | a laid-off row has no employer so it is never in the book; the book's own gate is the right gate (only Active employed staff are promoted or laid off) | SKIP-OK |
| `runCareerEngine.js:1472-1477` | career event loop: `healthStatus` `traded`/`pending`/`detained`/`deceased`/`retired` → no career rolls; `hospitalized`/`critical` → pay-cut branch | Unemployed reaches the default branch: Tier 3-4 ENGINE adults draw career texture (`[Career]` lines, transitions, work events keyed off RoleType/industry), with a blank employer | NEEDS-RULING (work lines) |
| `runCareerEngine.js:1799` | rehire matcher pool: `safeStr(uRow[iStatus]).trim() !== 'Active'` → skip, then blank employer, 18-64, tagged | **Unemployed is not in the pool, so nobody would be rehired** — the pool is today's definition of "unemployed" (Active + blank employer) and must read `Unemployed` instead (or both while the 61 never-placed stay Active) | NEEDS-RULING (hiring) |
| `runCareerEngine.js:1839` | civic open-slot mover pool: `!== 'Active'` → skip; employer must be non-blank | movers are employed; Unemployed excluded and has no employer anyway | SKIP-OK |
| `runCareerEngine.js:2105-2121` | unmatched pool members get the `unemployed` pressure line when laid off (`latestCareerMoveIsLayoff_`) or Income 0 (`:2113-2119`) | the existing "looking for work" event: one `[Pressure-unemployed]` line a Cycle (Stumble first week, Strain after), dial `drive -1`, hood tint; fires only on Active pool members | NEEDS-RULING (events) |
| `runCareerEngine.js:2184` | reconcile Half 2: `trackedBy` counts `!== 'Active'` → skip | counts tracked staff per `BIZ-`; Unemployed has none | SKIP-OK |

### phase05-citizens — education / career engine (`educationCareerEngine.js`)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `educationCareerEngine.js:265` | `deriveEducationLevels_`: skip `deceased` | fills blank EducationLevel | COUNTS-AS-ACTIVE |
| `educationCareerEngine.js:342` | `deriveMinorEducationStage_`: skip `deceased` | adults not touched; n/a | COUNTS-AS-ACTIVE |
| `educationCareerEngine.js:498, :540` | `updateCareerProgression_`: skip `deceased`; `status === 'retired' \|\| stage RETIRED` → stage left alone, else CareerStage re-derived from age | CareerStage re-derived from age like any working adult (an Unemployed 50-year-old stays `senior`) | COUNTS-AS-ACTIVE |
| `educationCareerEngine.js:608, :614-615` | `detectCareerMobility_`: skip `deceased`; skip `retired` (and non-Active with stage retired) | stamped CareerMobility `stagnant`/`advancing` on the promotion clock like an employed citizen; the stagnation hook needs a `BIZ-` key (`:633-634`) so none fires | NEEDS-RULING (events: should out-of-work read "stagnant"?) |
| `educationCareerEngine.js:710` | SchoolQuality for minors: skip `deceased`/`inactive` | minors only; n/a | COUNTS-AS-ACTIVE |
| `educationCareerEngine.js:1190` | `settleAdulthood_` (the 18th-birthday first-job writer): `!== 'active'` → skip | only Active 18-year-olds are settled; a no-room settle today stays Active with a blank employer and the words "seeking work (no tracked opening)" (`:1372`) — the one hire writer that already names the unemployed-at-birth case | NEEDS-RULING (hiring: should a no-room settle be Unemployed?) |
| `educationCareerEngine.js:1326` | tracked headcount per `BIZ-` for settle capacity: `!== 'active'` → skip | counts employed Active staff only; Unemployed has none | SKIP-OK |

### phase05-citizens — events, life state (`generateCitizensEvents.js`, `citizenContextBuilder.js`)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `generateCitizensEvents.js:787` | public-figure slots: skip `deceased`/`traded`/`pending` | eligible | COUNTS-AS-ACTIVE |
| `generateCitizensEvents.js:3176` | coworker / household index (`withIdx_.live`): skip `deceased`/`traded`/`pending`/`inactive` | live; the coworker line needs a shared employer (`:3182-3184`) so no coworker lines | COUNTS-AS-ACTIVE |
| `generateCitizensEvents.js:3561` | household-member index: skip `deceased`/`traded`/`pending`/`inactive` | in the household pool | COUNTS-AS-ACTIVE |
| `generateCitizensEvents.js:3662` | main citizen loop: skip `deceased`/`traded`/`pending` | draws atmospheric events like any adult | COUNTS-AS-ACTIVE |
| `generateCitizensEvents.js:3996` | occupation work-texture pool only when `occupation && mode === "ENGINE" && status !== "retired"` | an Unemployed row that keeps a RoleType draws the same "busy day at work as a [job]" lines as an employed one — the exact contradiction engine.350 closed for retirees | NEEDS-RULING (work lines) |
| `generateCitizensEvents.js:4012` | retired pool (`status === "retired"`) | not retired: no retirement lines (correct); a looking-for-work pool would be a new branch here | NEEDS-RULING (events) |
| `generateCitizensEvents.js:3882` | `previousEveningPool_(... retired flag)`: `status === "retired" \|\| (stage retired and not Active)` | Unemployed reads as not retired: draws the evening pool as a worker | NEEDS-RULING (evening) |
| `generateCitizensEvents.js:4269` | transit-disruption line needs `lifeState.working === 'working'` | titled Unemployed reads working; hit by "commute disrupted" lines | NEEDS-RULING (work lines) |
| `generateCitizensEvents.js:4316, :4308` | ECL condition inputs: `lifestate: lifeState.working`, `retired: status === "retired"` | ECL rows with `lifestate=working` reach an Unemployed titled adult; there is no `unemployed` term in the ECL vocabulary (`loadEventContentLedger.js:78-93`: `retired` flag, `lifestate` ∈ student/working/retired/none) | NEEDS-RULING (events) |
| `generateCitizensEvents.js:3209, :3413, :4479` | `isEventEligible_(lifeState, class)` hard gates on the pool, the child line and the final pool | see `citizenContextBuilder.js:131-139` below | NEEDS-RULING (events) |
| `citizenContextBuilder.js:81-85` | `deriveLifeState_`: `statusNorm === "retired"` or retired-in-care → `working = "retired"`; minors/students → `student`; else `occ ? "working" : "none"` | **Unemployed is not a branch**: a titled adult is `working`, an untitled one is `none`. Unemployed with a title gets work-class events (`case "work": ls.working === "working"`, `:133`) | NEEDS-RULING (work lines) |
| `citizenContextBuilder.js:131` | `isEventEligible_`: `statusNorm` `deceased`/`traded`/`pending` → no event of any class | Unemployed eligible for every class its `working`/age allows | COUNTS-AS-ACTIVE |
| `citizenContextBuilder.js:139` | `case "retirement": ls.statusNorm === "retired"` | no retirement lines (correct) | COUNTS-AS-ACTIVE |

### phase05-citizens — money, pay floors (`generationalWealthEngine.js`; order inside the wealth phase: income rule → D3 → D4 → owner draw → wealth level → casino → money loop, `:127-148`)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `generationalWealthEngine.js:419` | `processMoneyLoop_`: `String(row[iStatus] \|\| 'active').toLowerCase() !== 'active'` → skip the whole row | **no savings accrual, no debt lean, no shock/windfall, no debt default for an Unemployed adult.** The engine.276 job-loss debt step (`jobLosses[popD] === cycle` → `debt++`, `:471`, fed by `careerRecordLayoff_`'s `S.jobLosses`) sits inside this loop, so a layoff that sets Unemployed in Career would skip its own debt step the same Cycle. Money would freeze for exactly the citizens the engine is meant to hurt | BREAKS |
| `generationalWealthEngine.js:632, :639` | income rule (D5): `status === 'deceased'` → Income 0; `status === 'inactive' \|\| 'retired'` → skip the rest | Unemployed continues to the age gate, then: Income **kept as is** if the row carries an `EconomicProfileKey` (`:661`, "managed externally") or any Income above 0 (`:668`); only a keyless Income-0 row is re-priced as a wage by the fallback (`jobReferencePay_`, `:682`) | NEEDS-RULING (pay) |
| `generationalWealthEngine.js:688` | wage fallback skip: `income === null && status !== 'active' && stage === 'retired'` | a non-pension Unemployed row is not skipped: an unpriced Unemployed citizen (no key, Income 0) is paid a job wage by D2; no 'unemployed = no pay' rule exists anywhere | NEEDS-RULING (pay) |
| `generationalWealthEngine.js:826` (D3, `applyTrackedEmployerFloor_`) | `status === 'deceased' \|\| 'retired' \|\| 'inactive'` → skip, then `^BIZ-\d+$` employer required | no effect: Unemployed has a blank employer, `continue` at `:831`. The floor can never lift a laid-off row | COUNTS-AS-ACTIVE |
| `generationalWealthEngine.js:1064` (D4, `applyUntrackedJobReference_`) | same deny-list, then employer must be `SELF_EMPLOYED` or `UNTRACKED` | no effect on a blank employer (the file's own comment: "Blank employer = unemployed, not in scope (a layoff's cut stays a cut)", `:1043`). **If the 61 never-placed rows are moved to `UNTRACKED` and left Active, D4 raises them to the job's reference pay each fire; if they are Unemployed with `UNTRACKED`, D4 would still raise them (Status is not tested, only the key).** A pay rule for Unemployed + UNTRACKED is needed or the key left blank | NEEDS-RULING (pay) |
| `generationalWealthEngine.js:1180` | `applyOwnerDraw_`: row maps skip `deceased` | an Unemployed owner (their business pays a draw) is still resolved and paid by the books — the custody dismissal never dismisses an owner (`runCareerEngine.js:367`); the employer-success layoff and reconcile have no owner test, so an owner can be laid off and would then be Unemployed with a draw still written by the books | COUNTS-AS-ACTIVE |
| `generationalWealthEngine.js:1322` | `calculateCitizenWealth_`: skip `deceased` | WealthLevel recomputed from Income/NW/debt like any adult | COUNTS-AS-ACTIVE |
| `generationalWealthEngine.js:1520, :1566` | `findHeirs_` / household survivors: skip `deceased` | an Unemployed heir/survivor inherits | COUNTS-AS-ACTIVE |
| `generationalWealthEngine.js:1773` | `trackWealthMobility_`: `!== 'active'` → skip | no wealth-mobility arc (`[Wealth-Up/Down]` lines) for an Unemployed adult; a job loss that drops WealthLevel would never be read as a fall | BREAKS |
| `generationalWealthEngine.js:1961` | home-purchase members: skip `deceased`/`inactive`/`traded` | an Unemployed member counts toward household income/NW for the buy roll (`:1960-1965`) | NEEDS-RULING (money: does a household with an out-of-work earner still buy) |
| `generationalWealthEngine.js:2162, :2285, :2411` | rent/own sale and distress passes: skip `deceased` | Unemployed members in the household rolls; their NetWorth counts as savings | COUNTS-AS-ACTIVE |
| `generationalWealthEngine.js:2807` | `updateHeritage_` living filter: `!== 'deceased'` | counts in the line | COUNTS-AS-ACTIVE |

### phase05-citizens — households, bonds, relationships, migration, youth, civic

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `householdFormationEngine.js:566` | `loadCitizens_`: `String(citizen.status).toLowerCase() === 'active'` → only these enter the pool for births, marriages, household income and stress (`:179-229`); the file's own note says it is "Active-only" by design | **an Unemployed adult is out of births, marriage-by-lottery/courtship pool downstream, divorce reload and the household income/stress pass** — dropped as if gone | BREAKS |
| `householdFormationEngine.js:383` | `formCriteriaHouseholds_`: `FORMS_STATUS = { active, retired, recovering }` (`:373`) | Unemployed does not form or join a criteria household | BREAKS |
| `householdFormationEngine.js:651` | `reconcileHouseholds_` `alive()`: `!== 'deceased'` | in the member rebuild and spouse-merge | COUNTS-AS-ACTIVE |
| `householdFormationEngine.js:1062` | divorce/household health flag: `hospitalized`/`critical`/`serious-condition` | not a health flag | COUNTS-AS-ACTIVE |
| `householdFormationEngine.js:1050` | pressure `unemployed` within window → `into.jobless` (stress cause) | an existing jobless stress already reads the pressure line, not Status | COUNTS-AS-ACTIVE |
| `householdFormationEngine.js:1314-1340` | `buildCitizenMoneyLookup_`: no Status test | Unemployed Income/NetWorth count toward HouseholdIncome/Savings; the kept income (≈ the pre-layoff pay less 12-20%) keeps the household afloat | NEEDS-RULING (pay) |
| `runHouseholdEngine.js:602` | household event loop: deny `deceased`/`inactive`/`traded`/`pending`/`detained` | draws household lines; `:681` hospital strain pool only for `hospitalized`/`critical` | COUNTS-AS-ACTIVE |
| `bondEngine.js:495-496` | lookup of citizen names for bond text: deny `deceased`/`inactive`/`traded`/`pending` (engine.369 let Retired in) | in the name lookup | COUNTS-AS-ACTIVE |
| `bondEngine.js:2376` | `buildBondLedgerIndex_`: `status !== 'active' && status !== 'retired'` → skip (the marriage-market and courtship index) | **no neighbor/housemate/community/rivalry/romance bonds, courtship or marriage for an Unemployed adult** — exactly the gap engine.369 Cut 3 closed for Retired | BREAKS |
| `bondEngine.js:2114` | `hoodEducationFreq_`: skip `deceased` | in the hood education frequency | COUNTS-AS-ACTIVE |
| `runRelationshipEngine.js:436` | social drift pool (feeds `S.cycleActiveCitizens`): deny `deceased`/`inactive`/`traded`/`pending` | drifts and forms bonds as an Active citizen | COUNTS-AS-ACTIVE |
| `seedRelationBondsv1.js:93-95` | seed script: `status === 'active' \|\| ''` | an Unemployed citizen would not be seeded a bond (seed-time only; not in the Cycle run) | SKIP-OK |
| `migrationTrackingEngine.js:220, :234, :415, :657, :989, :1030` | displacement risk, move intent, household move, hooks: skip `deceased`/`traded` | an Unemployed citizen carries displacement risk and move intent (unemployed + rent stress is the natural mover) | COUNTS-AS-ACTIVE |
| `migrationTrackingEngine.js:499` | `processSettledInCheck_`: `!== 'active'` → skip | an Unemployed mover is never given the post-move "settled in" verdict line (`processSettledInCheck_`, `:499-` appends one verdict line to LifeHistory) | BREAKS |
| `runYouthEngine.js:638, :728` | youth civic participation: age 14-17 band, skip `deceased`/`inactive`/`traded`/`pending` | minors only | COUNTS-AS-ACTIVE |
| `runEducationEngine.js:480` | learning texture: skip `deceased`/`inactive`/`traded`/`pending` | draws learning lines | COUNTS-AS-ACTIVE |
| `runNeighborhoodEngine.js:522` | block-walk texture: skip `deceased`/`inactive`/`traded`/`pending` | walks the block (more, by day) | COUNTS-AS-ACTIVE |
| `generateMediaModeEvents.js:361`, `generateCivicModeEvents.js:398` | MEDIA / CIVIC clock rows: deny `inactive`/`deceased`/`traded`/`pending`/`detained` | MEDIA/CIVIC rows are outside the ENGINE-clock layoff scope | SKIP-OK |
| `runCivicRoleEngine.js:396` | `status !== "active"` → skip, only for CIV-flag rows | CIV rows are outside the layoff scope (`careerEmployerBook_` is ENGINE-clock only) | SKIP-OK |
| `checkForPromotions.js:705` | `waveSexPreference_`: `!== 'active'` → not counted in the female/male tally | an Unemployed adult is not counted in the arrival-wave sex balance (tiny drift in who arrives) | BREAKS |
| `runConductEngine.js:88` → `compressLifeHistory.js:1502` | `conductCohortRow_`: `(row[iStatus] \|\| 'Active') === 'Deceased'` (capital D) → out | moral tests and the integrity wear reach an Unemployed adult (the wear cause `unemployed` already exists: `citizenMemory.js:451`) | COUNTS-AS-ACTIVE |
| `applyBusinessDynamics.js:367` | owner lookup for a closed venture: `VENTURE_GONE_STATUS` `deceased`/`inactive`/`traded`/`pending` | an Unemployed owner still gets the "venture closed" line | COUNTS-AS-ACTIVE |
| `applyBusinessDynamics.js:970` | `archiveClosedBusinesses_`: `!== 'active'` → not counted as tracked staff of a closing business | a worker laid off by a closing business is Unemployed with a blank employer and is not counted either way; the closure's "no tracked worker remains" test is unchanged | SKIP-OK |
| `casinoLedgerEngine.js:456` | `casinoEligible_`: `!== 'active'` → false | Unemployed cannot place a casino or UNDOCKED slip (engine.369 plan Task 4 lists this line for Retired) | NEEDS-RULING (money) |
| `casinoLedgerEngine.js:709` | `undockedEligible_`: `!== 'Active'` strict → false | not in the UNDOCKED draw cast | NEEDS-RULING (events) |
| `casinoLedgerEngine.js:1028` | wager void on `deceased` | n/a | COUNTS-AS-ACTIVE |
| `judicialLifecycle.js:599-601` | arrest receipt `priorStatus` forced to `Retired` for a retired row | no Unemployed analogue: a same-Cycle layoff after the arrest receipt cannot happen (a detained row is not Active for the layoff gates), so the receipt's own `priorStatus` (the raw Status at arrest) is right | COUNTS-AS-ACTIVE |
| `judicialLifecycle.js:634-646` | case advance: `lower` `deceased`/`traded`/`inactive` closes the case | Unemployed advances the case normally | COUNTS-AS-ACTIVE |
| `judicialLifecycle.js:673-682` | release/custody: `!judicialHealthStatus_(lower) && lower !== 'deceased'/'traded'/'inactive'/'pending'` → set `detained` or restore `c.PriorStatus` | Unemployed is arrested, held and restored to `Unemployed` (or whatever `PriorStatus` carries) | COUNTS-AS-ACTIVE |
| `judicialLifecycle.js:396-401, :463-466` | lost-pay and fine settlement run only when `statusBefore` is `detained` or a health state | custody only; the settlement reads the row's Income (kept after layoff) | NEEDS-RULING (pay) |
| `civicInitiativeEngine.js:1416-1440` | council fallback from the ledger: `available: status !== 'hospitalized' && !== 'deceased'` | n/a (council seats are CIV rows) | COUNTS-AS-ACTIVE |
| `updateCivicApprovalRatings.js:755` | seat cannot be served when holder ledger Status is `retired`/`deceased` | n/a for CIV holders | COUNTS-AS-ACTIVE |
| `updateCivicApprovalRatings.js:1495` | named challenger must be `Active` (`!== 'active'` → "cannot serve") | an Unemployed named challenger is refused | NEEDS-RULING (civic: may an out-of-work citizen run) |
| `updateCivicApprovalRatings.js:1715-1716, :1855-1856` | office-candidate pools from the ledger and Generic_Citizens: `st && st !== 'active'` → skip | an Unemployed citizen is never drawn as a council candidate | NEEDS-RULING (civic) |

### phase05-citizens — intake, promotion, tier ladder (`processAdvancementIntake.js`) and the sports / GAME-clock rows

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `processAdvancementIntake.js:1175` | intake mint writes `Status = 'Active'` | a mint is Active; a minted adult who "Seeks work (no tracked opening)" (`:1309`) is Active with a blank employer — the third place (with settle and the matcher pool) where "out of work and Active" is made | NEEDS-RULING (hiring: should a no-room mint be Unemployed?) |
| `processAdvancementIntake.js:1001` | intake existing-row door writes `EmployerBizId` onto an existing row; Status never written | an Unemployed row that is hired through this door (a wake "next chapter" move, a Mags intake row) gets an employer and **stays Unemployed** — the same hole engine.369 names for Retired (its Task 6) | NEEDS-RULING (hiring: the second hire door) |
| `processAdvancementIntake.js:1272` | mint capacity: Active staff per `BIZ-` | Unemployed has none | SKIP-OK |
| `processAdvancementIntake.js:1568` | `applyTierLadderState_` fame floor: `fst !== 'active'` → skip | a Famous Unemployed citizen does not get the fame floor (Tier) | BREAKS |
| `processAdvancementIntake.js:1611` | tier ladder: `st !== 'active'` → skip | an Unemployed citizen named in print again and again never climbs the tier ladder (Tier 4→3 on UsageCount bars) | BREAKS |
| `processAdvancementIntake.js:1722` | `decayMediaAttention_`: skip `deceased`/`traded`/`pending`/`inactive` | attention decays normally | COUNTS-AS-ACTIVE |
| `processAdvancementIntake.js:2327` | `familyAnchorOf_`: `st === 'active'` → anchor; `deceased` → dead anchor; **else null** | an Unemployed anchor returns null ("no anchor"): a pending family arrival for them is treated as the spot closed and released (`:1108, :2170, :2453`) | BREAKS |
| `processAdvancementIntake.js:2432, :2478` | family-promotion draw: `active(row)` → only Active rows are drawn as anchors (`checkFamilyMatchPromotions_`, D2) | an Unemployed citizen is never the source of an arriving family member | BREAKS |
| `processAdvancementIntake.js:2679` | `buildOwnerDoorPool_`: Active staff counted per `BIZ-` for owner-door capacity | no employer | SKIP-OK |
| `processAdvancementIntake.js:3343` | `wireFamilyToDeceased_`: household member must be `active` to inherit the dead one's HouseholdId | an Unemployed housemate is passed over; the arrival takes another member's household or none | BREAKS |
| `processAdvancementIntake.js:3394` | `seedEmergenceBonds_` name→row map: `!== 'active'` → skip | a bond line naming an Unemployed citizen does not resolve to them | BREAKS |
| `maneuverEngine.js:251` | posture rows: skip `deceased`, skip GAME | Unemployed gets a posture (the posture feeds the hire matcher's "climb" pool and the cross-field willingness) | COUNTS-AS-ACTIVE |
| `runAsUniversePipeline.js:543, :552, :578` | GAME / ENGINE retirement path for UNI rows | UNI/GAME rows only | SKIP-OK |
| `applyGameNightMoments.js:322, :373-382, :406` | sports retire/injure/return: only Active rows (`status !== 'active' && status !== ''` → "status:x"), injury restores `PriorStatus` | named sports-feed rows; an Unemployed row named on an injury line gets "line-only" and nothing else | SKIP-OK |

### phase06 / phase07 / phase10

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `phase06-analysis/prePublicationValidation.js:248-251` | continuity check: citizen `Status` `hospitalized`/`deceased` appearing in an event is a conflict | dead path: `loadActiveCitizens_` is defined nowhere in the repo (grep, 2026-12-09), the `typeof` guard leaves `citizens = []`; no row is ever read | SKIP-OK |
| `phase07-evening-media/buildEveningFamous.js:90` | cultural sighting with a linked citizen: `/^(active\|retired)$/i.test(Status)` else the figure "died, left, or lies in hospital" and is not sighted | a Cultural_Ledger figure linked to an Unemployed citizen is not out on the town (the comment's own list of gone states: died / left / hospital) | BREAKS |
| `phase07-evening-media/buildEveningFamous.js:238` | fame-bar citizens join the sighting pool only when `fStat68 === 'active'` | an Unemployed citizen at FameScore ≥ 25 is never sighted | BREAKS |
| `phase07-evening-media/buildEveningFamous.js:188, :204` | A's legend: `pStat === "retired"`; GAME-clock player: `pStat !== "active"` | GAME-clock MLB rows only | SKIP-OK |
| `phase10-persistence/buildCyclePacket.js:883` | hospital patients: `HOSPITAL_OPEN_STATES.indexOf(pSt)` | not a patient | COUNTS-AS-ACTIVE |
| `phase10-persistence/buildCyclePacket.js:1030-1033` | ghost-release: an open Hospital_Ledger row whose citizen's Status is not a health state is closed `recovered` unless `deceased` | an Unemployed citizen with a stale open bed is closed `recovered` — correct | COUNTS-AS-ACTIVE |
| `phase10-persistence/buildCyclePacket.js:1164` | `careJusticeCensus`: skip `deceased` when counting residents outside tracked hoods | counted | COUNTS-AS-ACTIVE |
| `phase10-persistence/buildCyclePacket.js:963-964` | Hospital_Ledger PriorStatus `detained` refused | `Unemployed` accepted as free text | COUNTS-AS-ACTIVE |

### utilities

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `utilities/ensureNeighborhoodDemographics.js:436-437` | hood-demographics **seed from the ledger** (`seedNeighborhoodDemographicsFromLedger_`, reached only when the tab is empty, `updateNeighborhoodDemographics.js:55`): `status === 'unemployed'` (or an Occupation of `unemployed`/`seeking work`) → hood `unemployed++` | the one reader that already says `unemployed`: a seed run after the flip would count every Unemployed citizen into the hood's unemployed figure (today the count from the ledger is 0 because the ledger has no Occupation column); live hood unemployment is otherwise a modeled number (`updateNeighborhoodDemographics.js:275-287`), not ledger-derived — a ruling on whether the ledger's count ever feeds it | NEEDS-RULING (world numbers) |
| `utilities/archiveCitizenExits.js:152-170` | `CITIZEN_ARCHIVE_REASON_BY_STATUS = { deceased, traded }`; only those move to Citizen_Archive | Unemployed is never archived | COUNTS-AS-ACTIVE |
| `utilities/archiveCitizenExits.js:313-316` | `restore`: only a `traded` row flips to Active | n/a | COUNTS-AS-ACTIVE |
| `utilities/archiveCitizenExits.js:138-141` | archive row records the Status at exit (`LastActiveStatus`) | records `Unemployed` if a citizen dies unemployed | COUNTS-AS-ACTIVE |
| `utilities/resolveCitizen.js:63` | `living = !RESOLVE_TERMINAL_STATUS[st]` (`{deceased, dead}`) | living | COUNTS-AS-ACTIVE |
| `utilities/compressLifeHistory.js:1502` | `conductCohortRow_` — see `runConductEngine` row above | in the cohort | COUNTS-AS-ACTIVE |

### lib

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `lib/employmentRoster.js:25` | `rosterFromLedger`: `!== 'active'` → skip, and `^BIZ-` employer required; writes roster Status `Active` | an Unemployed citizen has no employer and no roster row (correct: the roster is a workplace list) | SKIP-OK |
| `lib/wakePerception.js:944-956` | wake perception: health sentence only when `HEALTH_STATES` matches | no health line; the wake pool itself reads no Status (`:715-780`), so an Unemployed citizen is wakeable; its `record` carries `income` (kept pay) and `employerBizId` blank | NEEDS-RULING (wake / media: what the voice is told about being out of work) |
| `lib/wakePerception.js:1029-1033` | deaths' living-neighbors map: skip `deceased`/`archived` | in | COUNTS-AS-ACTIVE |
| `lib/personaProvider.js:280` | voice facts line: `row.Status && 'status ' + row.Status` | the voice is told "status Unemployed" verbatim | NEEDS-RULING (voices) |
| `lib/discordLookups.js:135, :363` | citizen lookup shows `status` | Mags/Discord shows "status Unemployed" | COUNTS-AS-ACTIVE |
| `lib/mags.js:230` | A's-roster display: `p.status !== 'Active' ? ' — ' + p.status` | GAME-clock players only (council line `:239` is the Civic ledger) | SKIP-OK |
| `lib/mags.js:836-841` | Mags' family live-status block: prints `Status: <member.Status>` for the family POPIDs | prints "Status: Unemployed" (display only) | COUNTS-AS-ACTIVE |

### scripts — what the crons and desks read (these run daily or per Cycle)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `scripts/newsroomSourcing.js:352, :394, :430` | street-life, page and turn sourcing over ledger rows: `clean(row.Status).toLowerCase() !== 'active'` → skip | an Unemployed citizen's lived week (street lines, their own page, their voice turn) is never sourced to the desks — the newsroom can never quote the person a layoff happened to | NEEDS-RULING (media / desks) |
| `scripts/cron-desk-run.js:3143` | named-pair floor credit: `row.Status !== 'Active'` → no credit | an Unemployed citizen earns no floor credit when a desk names them | NEEDS-RULING (media / desks) |
| `scripts/buildJaxSlice.js:292` | Jax's interview bench fill: ledger `Status` `!== 'active'` → skip (`:168` is the bond tab's Status, not counted) | Unemployed citizens are not on the "city-resident" fallback bench | NEEDS-RULING (media / desks) |
| `scripts/livedExperiencePacket.js:752, :797` | reporter pick refusal ("target is not an active citizen"), neighbors-from-ledger | an Unemployed citizen cannot be picked as a reporter's target or neighbor | NEEDS-RULING (media / desks) |
| `scripts/buildCivicVoicePackets.js:359` | civic voice packets: citizens filtered `Status === 'active' \|\| 'Active'` | an Unemployed citizen is never a civic voice for an initiative (a layoff is the case that voice would speak to) | NEEDS-RULING (media / desks) |
| `scripts/undockedDraw.js:92` | UNDOCKED cast draw: `String(r.Status).trim() !== 'Active'` → skip (strict case) | not in the cast; the engine-side `undockedEligible_` (`casinoLedgerEngine.js:709`) agrees | NEEDS-RULING (events) |
| `scripts/canvassDoors.js:33, :90` | canvass residents: `GONE_RE = /deceased\|archived\|moved\|traded/i` → out | Unemployed residents are doors the canvass can knock (deny-list) | COUNTS-AS-ACTIVE |
| `scripts/beatSliceKit.js:227, :276` | roster at a business / `workOf`: `Status` upper-case `=== 'ACTIVE'` (Employment_Roster row; ledger profile row) | roster is workplace-keyed (no Unemployed row); `workOf` returns null for a non-Active profile — an Unemployed citizen reads as having no work (correct) | SKIP-OK |
| `scripts/buildHealthSlice.js:72, :198` | health beat: skip `deceased`/`dead`/`hospital` players; roster ACTIVE | in the beat | COUNTS-AS-ACTIVE |
| `scripts/loreTargetSelect.js:33` | lore targets: `row.Status !== 'Deceased'` (capital D) | in the pool | COUNTS-AS-ACTIVE |
| `scripts/workerWake.js:777` | neighborhood residents: skip `deceased`/`archived` | listed with their RoleType (a title, no "out of work") | NEEDS-RULING (voices) |
| `scripts/buildCitizenCards.js:654` | card header prints `Status: <x>` when not `active` | prints `Status: Unemployed` (the `Employer:` line is absent; the retiree "formerly at" branch `:669` reads `FormerEmployerBizId`) | COUNTS-AS-ACTIVE |
| `scripts/buildMaraReference.js:82` | reference table prints Status | prints Unemployed | COUNTS-AS-ACTIVE |
| `scripts/queryLedger.js:136` | query_ledger returns `status` | returns Unemployed | COUNTS-AS-ACTIVE |
| `scripts/worldViewCheck.js:138` | world-view check: GAME-clock staff of a business `Status === 'Active'` strict | GAME rows only | SKIP-OK |
| `world-view/build.js:100-112, :144` | person panel and staff list built from `EmployerBizId` and the ledger row; no Status read | an Unemployed citizen shows no `emp` and appears on no staff list; Status is never shown on the panel | NEEDS-RULING (world-view) |

### scripts — tools, audits, seeds (run by hand; the audits read the ledger)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `scripts/linkCitizensToEmployers.js:154` | preview: skip `deceased`/`inactive`/`departed`/`retired` | previews an employer link for an Unemployed citizen (the tool that would hand a blank-employer row a job) | NEEDS-RULING (hiring: a third hire door, preview-only) |
| `scripts/aggregateNeighborhoodEconomics.js:57` | hood income aggregation: skip `deceased`/`inactive`/`departed` | in the hood's income median with their kept Income | NEEDS-RULING (pay) |
| `scripts/applyEconomicProfiles.js:127` | one-time seed: skip `deceased`/`inactive`/`departed`; prices Income by role | seeds an Unemployed row a job-priced Income | NEEDS-RULING (pay) |
| `scripts/seedHouseholds.js:83` | household seed: skip `deceased`/`inactive`/`departed` | seeded into households | COUNTS-AS-ACTIVE |
| `scripts/cascadeAudit.js:261, :271` | `status === 'Active'` → `ledgerActiveCount`; blank employer and not Retired → `employment.empty` | the audit's Active count drops by the number of Unemployed; they land in `employment.empty` (today's bucket for blank employers); `scale table: ledgerActiveCount` shifts | NEEDS-RULING (audit reads) |
| `scripts/auditSimulationLedger.js:93, :154` | archive-integrity (`traded`/`deceased` rows) and the Status enum census | `statusEnum` lists `Unemployed` as a new value; no enum is enforced | COUNTS-AS-ACTIVE |
| `scripts/inventoryCitizenArchiveCandidates.js:91-92` | counts statuses that are neither Active nor traded/deceased as "not treated as an exit" | listed under skipped statuses | COUNTS-AS-ACTIVE |
| `scripts/cleanupSimulationLedger.js:307-316` | one-time repair map: `active→Active`, `retired→Retired`, `Inactive→Retired`, `deceased→Retired` (and `Traded/Departed → Retired`) | `Unemployed` is in neither map, left alone | COUNTS-AS-ACTIVE |
| `scripts/engineAuditor.js:214, :255` | per-citizen state `s`; counts `died` on `deceased` | n/a | COUNTS-AS-ACTIVE |
| `scripts/engine-auditor/resolveAffectedCitizens.js:47` | affected-citizen resolver: `status && status !== 'active' && status !== ''` → skip | the engine auditor's brief builder (`affectedEntities.citizens`, which the desks read) can never name an Unemployed citizen as someone a pattern affected — it would miss exactly the people a business decline puts out of work | NEEDS-RULING (media / desks) |
| `scripts/seedYouthBalance.js:139` | seed hosts: `status !== 'active'` → skip | one-time seed | SKIP-OK |
| `scripts/mintCanonBonds.js:87, :220` | canon bond mint: `NON_BONDING_STATUS` = `deceased`/`retired`/`inactive`/`traded`/`pending` | Unemployed bonds (the list's `retired` is stale since engine.369 Cut 3; not an Unemployed issue) | COUNTS-AS-ACTIVE |
| `scripts/seedSandboxFeeds.js:112` | `isLiving`: not `deceased`/`dead` | living | COUNTS-AS-ACTIVE |
| `scripts/casinoLedger.js:88-89` | offline mirror of `casinoEligible_`: `!== 'active'` → false | same as `casinoLedgerEngine.js:456` | NEEDS-RULING (money) |
| `scripts/sportsFeedWriter.js:461`, `scripts/sportsFeedContract.js:478, :518`, `dashboard/sportsRoutes.js:766` | sports-feed stat capture / call-up / injury: participant Status must be `active` or `recovering` | GAME-clock players; an Unemployed row named on a stat line is refused (422) | SKIP-OK |
| `dashboard/server.js:823` | citizen API returns `status` | returns Unemployed | COUNTS-AS-ACTIVE |

### one-off migrations and ingest writers (Status written or read once; not on any cron)

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `scripts/migrations/engine82_repairCareerStage.js:59-67` | repair: Status `deceased` skip | one-off | SKIP-OK |
| `scripts/migrations/engine57_singles_clear.js:23`, `engine57_kids_backfill.js:63`, `engine57_spouse_backfill.js` , `s320_edu_media_civic.js:12` | `alive = Status !== 'deceased'`; mints write `Active` | one-off | SKIP-OK |
| `scripts/ingestFemaleCitizensBalance.js:314`, `scripts/seedYouthBalance.js:210`, `scripts/integrateCelebrities.js:307`, `scripts/integrateFaithLeaders.js:231`, `scripts/registerEchoRoster.js:32`, `scripts/engineCycleAuditTest.js:99` | write `Active` on a new ledger row | one-off mints; none hires into an employer | SKIP-OK |
| `scripts/prepAthleteIntegration.js:97-208`, `scripts/integrateAthletes.js:146-206` | GAME-athlete Status writes (`Active`/`Retired`) | GAME rows only | SKIP-OK |
| `scripts/restoreCitizen.js:71-73`, `utilities/archiveCitizenExits.js:364` | restore a `Traded` row to `Active` | n/a | SKIP-OK |

### scripts — display-only readers

| file:line | what it does | if Unemployed today | class |
|---|---|---|---|
| `scripts/daily-reflection.js:70`, `scripts/findProspects.js:22`, `scripts/lookupPOPIDs.js:52-85`, `scripts/queryFamily.js:69`, `scripts/canon_check.js:27`, `scripts/check-youth-citizens.js:40-114` | print the ledger Status in a line or table | prints `Unemployed` | COUNTS-AS-ACTIVE |

## Status columns on other tabs (read, NOT counted; Unemployed never lands in them)

Initiative_Tracker (`civicInitiativeEngine.js`, `applyInitiativeImplementationEffects.js`, `lib/initiativePhaseContract.js`, `scripts/buildInitiativePackets.js`, `buildInitiativeCards.js`, `buildInitiativeWorkspaces.js`, `createInitiative*.js`, `civic47*.js`, `cron-civic-run.js`, `cron-civic-gate.js`, `applyTrackerUpdates.js`, `validateTrackerUpdates.js`, `engine-auditor/detect*.js`), Civic_Office_Ledger (`updateCivicLedgerFactions.js`, `updateCivicApprovalRatings.js` seat rows, `generateMonthlyCivicSweep.js`, `buildCyclePacket.js:1400-1420`, `buildCivicOfficeSlice.js`, `cityHallLedger.js`, `wakePerception.js:271`, `exportCitizensSnapshot.js`), Household_Ledger (`householdFormationEngine.js:812/1432`, `generationalWealthEngine.js:410/1945/2148/2276`, `bondEngine.js:2578`, `educationCareerEngine.js:1170`, `maneuverEngine.js:190`, `wakePerception.js:817`), Relationship_Bonds (`bondEngine.js`, `bondPersistence.js`, `seedRelationBondsv1.js`, `runRelationshipEngine.js:657`, `generateCitizensEvents.js:460`, `buildCitizenBondGraph.js`, `citizen-exchange.js:247`, `buildJaxSlice.js:168`, `worldViewCheck.js:463`), Generic_Citizens (`generateGenericCitizens.js`, `checkForPromotions.js:313`, `godWorldEngine2.js:1841`, `processAdvancementIntake.js:423/2260/2509/3438`, `auditGenericCitizens.js`), Community_Programs / Cultural_Ledger / Faith orgs / Business_Ledger / Employment_Roster / Casino_Ledger wagers / Hospital_Ledger / judicial case `StatusNow` (`buildContractSeeds.js`, `culturalLedger.js`, `faithEventsEngine.js`, `ensureFaithLedger.js`, `buildArtsSlice.js`, `buildSchoolsSlice.js`, `buildFaithSlice.js`, `buildPulseSlice.js`, `buildFoodSlice.js`, `buildNeighborhoodSlice.js`, `buildLivesSlice.js`, `buildEconomySlice.js`, `buildEconomicSlice.js`, `buildCivicDomainSlice.js`, `careJusticeAccounting.js`), Storyline / Media / Citizen_Usage intake tabs (`mediaRoomIntake.js`, `parseMediaRoomMarkdown.js`, `storyHook.js`), sports players (`buildPlayerIndex.js`, `gridiron.js`, `gridironCards.js`), engine-internal ripple records (`finalizeCycleState.js:1083`), HTTP / process statuses everywhere else. Copies under `.claude/worktrees/` are not repo code and were not read.

## Exact writer sites

**A layoff would change (set Status Unemployed) at one place and one place only for three of four paths:** `careerRecordLayoff_` (`phase05-citizens/runCareerEngine.js:254-266`) is the single function that blanks `EmployerBizId` (`:255`). It is called by:

| caller | line | Status of the row when it fires |
|---|---|---|
| `careerApplyLayoff_` ← `applyEmployerSuccess_` (employer shrinks) | `:473` ← `:683` | `active` (`careerEmployerBook_` `:441`) |
| `careerApplyLayoff_` ← `applyPromotionDie_` L-down | `:473` ← `:601` | `active` (same book) |
| `reconcileBusinessHeadcounts_` Half 2 | `:2210` | `Active` strict (`:2184`) |
| `applyCustodyDismissals_` | `:380` | **`detained` or a health state** (`:337`) — setting Status here overwrites custody; the case's `PriorStatus` (read at release, `judicialLifecycle.js:676`) is what would have to carry `Unemployed` |

`applyBusinessDynamics.js` shedding and closure wind-down write no layoff; they feed `S.businessDeclines`, which Half 2 and the headcount write-back turn into firings through the same function. Retirement (`applyRetirementLife_`, called at `generationalEventsEngine.js:667`) blanks the employer into `FormerEmployerBizId` by its own path, not through `careerRecordLayoff_`.

**A hire would change (set Status Active) at:**

| hire path | line | notes |
|---|---|---|
| `matchUnemployedToOpenings_` unemployed hire | `runCareerEngine.js:1965` (`hRow[iEmployerBizId] = bizId2`), tag `Career-Hired`/`Career-FieldChange` `:1997-2007` | pool at `:1794-1810` (Active, blank employer, 18-64, tagged, not SPORTS_OVERRIDE, not GAME) |
| civic open-slot mover | `:2041` | already employed: not an Unemployed event; leave Status alone |
| `settleAdulthood_` first job | `educationCareerEngine.js:1349`; no-room branch writes "seeking work" `:1372`, Status stays Active | the 18th-birthday case |
| mint employer pick | `processAdvancementIntake.js:1297 / :1307`; no-room `:1309` | Status written `Active` at `:1175` |
| intake existing-row door | `processAdvancementIntake.js:1001` | writes employer on an existing row; never touches Status |
| GC→SL spouse/arrival mints | `bondEngine.js:2813, :3030` | write `Active`; not hires |

**Status writers of other values today** (the new value must not collide with their restore rules): `generationalEventsEngine.js:346/668/687/735` (hospitalized, Retired, deceased, admit), `chaosCarsEngine.js:534/805` (critical/hospitalized, detained), `judicialLifecycle.js:527-532` (`judicialSetStatus_`, restores `PriorStatus`), `applyGameNightMoments.js:382, :408` (injured, restore), `utilities/archiveCitizenExits.js:364` (Active), `processAdvancementIntake.js:1175`, `bondEngine.js:2813/2837/3030/3055`, `updateCivicApprovalRatings.js:1792`.
