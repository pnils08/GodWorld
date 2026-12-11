# Re-review — engine.369 Cut 3 fold (`090f38f8c..b53dce431` on `e369-cut3`)

**Verdict: SHIP** (note: two F4 test gaps remain, and `bondEngine.js:2805` leaves the "working vs minted Retired" policy question open for the builder; all checks below are from reading `b53dce431`, no tests/scripts run per brief).

## Findings 1–4 status

1. **F1 (`Active` + `CareerStage: 'retired'` at `$48,000` for 65–68 GC spouses) — Fixed (code).**
   `phase05-citizens/bondEngine.js:2806` (`processGCCourtship_`) and `:3017` (`processGCMarriageLottery_`) set `dRetired = false`. Minted 65–68 spouses land as `Status = 'Active'`, `CareerStage = 'mid-career'` (`:2810, :3021`), working-curve `YearsInCareer` (`:2807-2808, :3018-3019`), `jobReferencePay_`-priced `Income` (`:2813, :3024`, `$48,000` only if blank/unplaced), and non-retired `NetWorth` (`:2824, :3029`). Builder policy ("working, or minted Retired") is marked `OPEN` at `:2805`.
2. **F2 (Unprefixed retirees in care drawing `workplace_accident` / `bart_train`) — Fixed.**
   `phase05-citizens/citizenContextBuilder.js:81-82` (`deriveLifeState_`) adds `String(f.careerStage || "").trim().toLowerCase() === "retired"` to `retiredInCare`. All four engine callers now pass `careerStage`: `phase04-events/chaosCarsEngine.js:276` (`pickCitizenTarget_`), `:306` (`chaosCitizenTargetAt_`), and `phase05-citizens/generateCitizensEvents.js:3029` (`lifeStateOfRow_`), `:3496` (citizen loop).
3. **F3 (Untrimmed `Status` in `_bondNameLookup` & stale `65` wedding fallbacks) — Fixed.**
   `phase05-citizens/bondEngine.js:493` trims `Status` before `.toLowerCase()`. `phase05-citizens/bondEngine.js:2436` and `:2919` update `AGE_RANGES.WEDDING` `ageMax` fallbacks from `65` to `68`.
4. **F4 (Test gaps) — Part-fixed.**
   - Closed: `scripts/engine302Marital.test.js:363-366` tests a 66-year-old GC spouse mint (`Status === 'Active'`, `CareerStage !== 'retired'`, though `jobReferencePay_`/`deriveYearsInCareer_`/`deriveNetWorth_` are stubbed at `:300-301`); `scripts/retireeBondsAndCare.test.js:50-59` tests `deriveLifeState_` for `'Former …'` recovering vs working vs `Active` with stale `'retired'`, plus `WEDDING.max : 68`.
   - Still open: no end-to-end `pickCitizenTarget_` → `rollOutcome_` test on a `recovering` retiree (`chaosCarsCitizenDial.test.js:154-158` still calls `writeCitizenEvent_` directly), no `ensureBondEngineData_` (`bondEngine.js:493`) test, and no `persistHospitalLedger_`/discharge-back-to-`Retired` or second-hit-while-`recovering` test (`retirementEventPath.test.js:121-130`).

## Fold attack

1. **F1 fold (`dRetired = false` at ages 65–68):**
   - **Mint derivations:** None throw or return invalid values at 65–68. `deriveYearsInCareer_` (`utilities/citizenDerivation.js:302-317`) uses `maxYears = age - 18` (`47..50`) and returns `9.4..45.0` years (so `dStage` at `bondEngine.js:2810, 3021` is always `'mid-career'`, same as 23–64 spouses). `jobReferencePay_` (`phase05-citizens/generationalWealthEngine.js:979-1010`) receives `'mid-career'` (`careerStageClass_` → `'MID'`, `educationCareerEngine.js:125`), defaults `years = 12` (age unused), and prices the GC's `Occupation` cleanly (or returns `null` → `$48,000` if blank/unplaced). `deriveEducationLevel_` (`utilities/citizenDerivation.js:144` → `'60-74'`), `deriveDebtLevel_` (`:330`, `age >= 65` `-1.5`), and `deriveNetWorth_` (`:346, 354`, `ageBase = 600000`, no `1.4x` retired multiplier) are all safe.
   - **Downstream life:**
     - *Retirement roll:* `phase04-events/generationalEventsEngine.js:654` (`status === "active"`) enters `checkRetirement_` (`:1405-1407`), which gates at `AGE_RANGES.RETIREMENT.min` (`68`, `:83`). So 65–67 do not roll retirement; at 68 they roll retirement normally (`applyRetirementLife_` sets `Status = 'Retired'`, `CareerStage = 'retired'`, `RoleType = 'Retired …'`, 40% pension).
     - *Hire:* `phase05-citizens/runCareerEngine.js:1810` (`matchUnemployedToOpenings_`) and `:1845` (`civicMovers`) both skip `uAge >= 65`, and `EmployerBizId` is minted blank, so a 65–68 spouse is never hired into a tracked business (and `applyUntrackedJobReference_` `:1042` skips blank `EmployerBizId`), while `runCareerEngine_` main loop (`:1459-1463`) still gives them career drift/XP until retirement.
     - *Commute:* `chaosCarsEngine.js:272-278` (`bart_train`) and `:143` (`workplace_accident`) read `deriveLifeState_` → `band: 'senior'`, `working: 'working'` (`citizenContextBuilder.js:73, 85`), so they draw commutes and workplace accidents like any other working 65–68 `Active` citizen.

2. **F2 fold (`careerStage` in `deriveLifeState_` and callers):**
   - **Missed callers:** None in the engine. `git grep` across `b53dce431` shows only the four updated engine call sites (`chaosCarsEngine.js:272, 300`; `generateCitizensEvents.js:3026, 3491`). The sole other non-test caller (`scripts/worldViewCheck.js:89`) reads `.band` only.
   - **Active rows with stale `CareerStage = 'retired'`:** `citizenContextBuilder.js:81` gates `retiredInCare` on `statusNorm !== "" && statusNorm !== "active"`. While `Status` is `'Active'` (or blank), `retiredInCare` is `false` and a non-student with an occupation reads `working: 'working'` (`:85`). (Minor edge case: if one of those ~65 `Active`-with-stale-`'retired'` citizens is hospitalized/recovering, `statusNorm` is no longer `'active'`, so `retiredInCare` turns `true` and treats them as `'retired'` during care — identical to the pre-existing Cut 2 predicate at `generateCitizensEvents.js:3696`.)

3. **Regressions introduced by the fold:**
   - None found in `090f38f8c..b53dce431`. (Trivial perf nit: `chaosCarsEngine.js:276` calls `header.indexOf('CareerStage')` inside the per-row loop instead of hoisting alongside `iBY`/`iRT` at `:260`.)
