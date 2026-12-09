# Review — engine.369 Cut 3 (`main..e369-cut3`, `090f38f8c`)

**Verdict: HOLD**

## Findings

### 1. GC spouse mint at ages 65–68 creates `Active` + `CareerStage: 'retired'` rows at flat `$48,000`
- **Where:** `phase05-citizens/bondEngine.js:2791-2813` (`processGCCourtship_`; dormant `processGCMarriageLottery_` has the same code at `:2999-3024`), activated by `phase04-events/generationalEventsEngine.js:80` (`AGE_RANGES.WEDDING.max = 68`).
- **Input:** A citizen aged 58–68 marries a `Generic_Citizens` partner aged **65–68** (previously unreachable when `WEDDING.max` was 58).
- **What breaks:** `dRetired = gAgeM >= 65` (`:2804`) is `true`, so `processGCCourtship_` writes `Status = 'Active'` (`:2792`), `CareerStage = 'retired'` (`:2808-2809`), unprefixed `RoleType` (`:2791`), and blank `EmployerBizId` / `FormerEmployerBizId`. Because `jobReferencePay_` (`phase05-citizens/generationalWealthEngine.js:980-981`) returns `null` for stage `'retired'`, `spInc` ignores the GC's `Occupation` and always falls back to `GC_SPOUSE_INCOME` (`$48,000`, `:2812`). The minted spouse enters `Simulation_Ledger` as an `Active` citizen with `CareerStage = 'retired'` (the exact split state `engine.377`/`e369` eliminates): skipped by `runCareerEngine_` (`:1463`) and the hire pool (`:1810`), treated as an active worker by `generationalWealthEngine.js:617-666`, and if `gAgeM === 68`, eligible for `checkRetirement_` (`generationalEventsEngine.js:652`) to retire them a second time at 40% of `$48,000` (`$19,200`) with blank `FormerEmployerBizId`.

### 2. Retirees without a `"Retired "` title prefix draw `workplace_accident` while `recovering`
- **Where:** `phase05-citizens/citizenContextBuilder.js:80` (`deriveLifeState_`), read by `phase04-events/chaosCarsEngine.js:143, 162, 277` and `phase04-events/careJusticeService.js:173`.
- **Input:** A Retired citizen whose `RoleType` does not begin with `Retired` (e.g., a Cut 2 retiree whose title already began `Former ` or `Ex-`, skipped from prefixing at `phase04-events/generationalEventsEngine.js:1467`, or any pre-Task-3 retiree lacking the prefix) admitted by heat wave or ambulance and currently `recovering`.
- **What breaks:** While `Status` is `Retired`, `deriveLifeState_` returns `working: 'retired'` (`:81`), blocking `workplace_accident` (`chaosCarsEngine.js:143`). Once in care with `Status = 'recovering'`, `retiredInCare` (`citizenContextBuilder.js:80`) checks only `/^retired\b/` on `roleLc`/`occ` and evaluates `false`, returning `working: 'working'`. Because `recovering` rows stay in `careJusticeResidentIndex_` (`careJusticeService.js:173`), `pickCitizenTarget_` (`chaosCarsEngine.js:265`), and the ambulance admission guard (`chaosCarsEngine.js:531`), an `ambulance` hitting that recovering retiree can roll `workplace_accident` (`weight: 0.20`) and re-hospitalize them on a workplace injury, and `bart_train` (`:277`) can draw them as a commuter.

### 3. Untrimmed `Status` in `_bondNameLookup` and stale `65` wedding fallback literals
- **Where:** `phase05-citizens/bondEngine.js:493-496` (`ensureBondEngineData_`); `phase05-citizens/bondEngine.js:2435-2436, 2916-2917`.
- **Input:** (a) A ledger row with whitespace around `Status` (e.g. `' deceased '`, `' traded '`); (b) running `processRomanceAndMarriage_` or `processGCMarriageLottery_` without `AGE_RANGES` loaded.
- **What breaks:** (a) Unlike `buildBondLedgerIndex_` (`:2357`, trimmed), `:493` calls `.toLowerCase()` without `.trim()`, admitting whitespace-padded `deceased`/`inactive`/`traded`/`pending` rows into `_bondNameLookup`. (b) Both `:2436` and `:2917` still carry `: 65` (and `: 20` min) as the fallback when `AGE_RANGES` is undefined instead of throwing like `processGCCourtship_` (`:2719`) or matching `24–68`.

### 4. Test gaps (assertions fail on `main`, but Cut 3 behaviors are only partially exercised)
- **Where:** `scripts/retireeBondsAndCare.test.js:10-49`, `scripts/retirementEventPath.test.js:121-130`, `scripts/chaosCarsCitizenDial.test.js:154-158`, `scripts/engine302Marital.test.js:270-276, 358-365`.
- **Input:** Running the suite on `e369-cut3`.
- **What breaks:** None of the changed assertions pass on `main`, so they are not trick tests, but three Cut 3 paths go untested:
  1. `retireeBondsAndCare.test.js:10-22` never calls `ensureBondEngineData_` (`bondEngine.js:494`), `detectNewBonds_`, `processRomanceAndMarriage_`, or `processGCCourtship_` on a `Retired` row, and `engine302Marital.test.js:358-365` tests a 68-year-old `POP-01` marrying a 50-year-old GC (`ageA: 68`) and a 69-year-old GC waiting, skipping a **65–68 GC spouse mint** (Finding 1).
  2. `retireeBondsAndCare.test.js:35-48` and `chaosCarsCitizenDial.test.js:154-158` call `writeCitizenEvent_` directly with a fixed `medical_emergency` outcome, bypassing `rollOutcome_`/`deriveLifeState_` (Finding 2), `persistHospitalLedger_`, and discharge back to `Retired`.
  3. `retirementEventPath.test.js:121-130` checks heat-wave admission and same-Cycle pension preservation, not discharge back to `Retired` or a second hit while `recovering`.

## Checked clean (no defect found)
- **8 callers of `buildBondLedgerIndex_` & household formation (`bondEngine.js:649, 859, 2141, 2399, 2437, 2730, 2918, 3095`; `householdFormationEngine.js`):** None assumes a job/Active Status or writes back `Status`, `CareerStage`, or `Income` onto existing retirees; `marryCitizens_` sums pension income into `HouseholdIncome`. (`detectNewBonds_` `:1504-1505` still reads `bondJobFamily_` on `"Retired <title>"` and `sharedDomains`, matching "bonds like any adult".)
- **68-year-old marrying into a birth roll (`generationalEventsEngine.js:575-582, 609, 1142`):** Blocked on both sides — `checkBirth_` (`:1142`) and single-motherhood (`:609`) cap at `AGE_RANGES.BIRTH.max` (`40`), and `spouseFits339` (`:580`) blocks a younger spouse's birth roll when the on-ledger spouse is over `40`.
- **Heat-wave / ambulance discharge, lowercase `'retired'`, second hit while `recovering`, and Career pass (`generationalEventsEngine.js:344, 452-458`; `chaosCarsEngine.js:520-550`; `buildCyclePacket.js:948-962`; `runCareerEngine.js:353, 1463`; `judicialLifecycle.js:399-400`):** Exact cell casing (`Retired` or `retired`) is carried through `PriorStatus` and restored by `hospitalPriorStatusForDischarge_`; death in care sets `deceased`; transfers and second hits while `recovering` hit `openRow >= 0` (`buildCyclePacket.js:949`) and keep `PriorStatus`; `CareerStage === 'retired'` blocks hospital pay cuts and custody dismissals, and `judicialSettleLostPay_` skips `PriorStatus` `retired`.
