# Adversarial Review: `engine.377` Engine Diff (`Retirement → Status = Retired`; Faith Titles)

**Verdict:** SHIP-WITH-FIXES
**Patch reviewed:** `output/research-build/2026-12-07-e377-review/e377.patch` (91 lines across `phase04-events/generationalEventsEngine.js`, `phase05-citizens/bondEngine.js`, `phase05-citizens/generationalWealthEngine.js`, `phase05-citizens/updateCivicApprovalRatings.js`, and `docs/SIMULATION_LEDGER.md`; `git apply --check` clean on `main`).
**Proof checked:** `output/research-build/2026-12-07-e377-review/harness.out.txt` (84 passed on author's worktree commit `d1d571925`), `rxSweep.js --diff` and live title sweep (209 files, 0 parse failures), live C118 snapshot checks on `output/simulation_ledger_snapshot.jsonl` (`1085` rows), `Household_Ledger.jsonl`, `Business_Ledger.jsonl`, `Civic_Office_Ledger.jsonl`, and `Faith_Organizations.jsonl`. Wiring card generated via pre-approved Haiku 5.5 (`runGenerationalEngine_` → `127/127` engine phase files).
**Scope:** Strictly read-only on repo code.

---

## Findings

### F1 — Same-cycle arrest + retirement and `detained` + retirement revert citizens to `Active` on release `(a)`
- **Severity:** fix
- **Evidence:**
  - Phase 4 `chaosCarsEngine.js:559-579` creates a `judicialReceipt` when an `Active` citizen is arrested on patrol, recording `priorStatus: String(row[iStatusW] || '').trim()` (`"Active"`) **without** setting `row[iStatusW] = 'detained'`.
  - Phase 5-Generational (`godWorldEngine2.js:748`) runs **before** Phase 5-Judicial (`godWorldEngine2.js:749`). When `runGenerationalEngine_` (`generationalEventsEngine.js:642-652` with patch) fires `[Retirement]` on that citizen, `row[iStatus]` becomes `"Retired"` and `[Retirement]` is written to `LifeHistory`.
  - Next, `runJudicialLifecycle_` (`judicialLifecycle.js:671-676`) opens the custody receipt (`c.PriorStatus = 'Active'`, `c.StatusNow = 'pending'` or `'held'`). Its guard (`!judicialHealthStatus_(lower) && lower !== 'detained' && lower !== 'traded' && lower !== 'inactive' && lower !== 'pending'`) does **not** exclude `'retired'`, so `:675` overwrites `row[iStatus] = 'detained'`.
  - Separately, `runGenerationalEngine_` lets an already-`detained` citizen (`status === 'detained'`) reach `:642` (only `deceased`/`inactive`/`traded`/`pending` skip at `:415`, and health states skip at `:505`). With `e377.patch`, `retireResult.newStatus` is `null` so `row[iStatus]` stays `'detained'`, while `[Retirement]` is still appended to `LifeHistory` and `triggerRetirementCascade_` still runs.
  - On later custody release (`judicialLifecycle.js:666-670`), `judicialSetStatus_(ctx, row, c.PriorStatus || 'active', ...)` writes `Active` back over `Status`, and `checkRetirement_` (`generationalEventsEngine.js:1379`) skips any row containing `[Retirement]`.
- **Concrete failure scenario:**
  - **Input:** An `Active`, `ENGINE`, `CIV=no`, age `>= 68` citizen is arrested in Phase 4 and draws `[Retirement]` in Phase 5-Generational (or enters `runGenerationalEngine_` with `Status = 'detained'`, `PriorStatus = 'Active'`).
  - **Wrong output:** Custody closes weeks later and restores `Status = "Active"` permanently while `[Retirement]` remains in `LifeHistory` — the exact split-state bug `engine.377` was built to end. Fix: skip `:642` when `status !== "active"` (covers `detained` cleanly, see also F2) AND skip anyone with an open `kind === 'intake'` event in `ctx.summary.judicialEvents` for the current Cycle (or have `judicialLifecycle.js:229,675` preserve `'Retired'` as `PriorStatus` when opening custody on a newly retired citizen).

### F2 — Already-`Retired` rows without `[Retirement]` (`23` eligible on live snapshot) burn `limits.retirements = 1` `(a)`
- **Severity:** fix
- **Evidence:**
  - `output/simulation_ledger_snapshot.jsonl` contains `39` `Retired` rows (`1045` `Active`, `39` `Retired`, `1` `injured`): `8` carry `[Retirement]` in `LifeHistory` and **`31` do not** (note `harness.js:115` cites `32` from an earlier snapshot).
  - Of those `31`, **`23`** meet `checkRetirement_` (`age >= 68` at `AGE_RANGES.RETIREMENT.min = 68` per `generationalEventsEngine.js:83,1380`; `ClockMode` in `{ENGINE, CIVIC}`; `CIV != y` — e.g. `POP-00288`, `POP-00308`, `POP-00310`, `POP-00321`).
  - `getSeasonalLimits_` (`generationalEventsEngine.js:948`) sets `limits.retirements = 1` per Cycle, and `:642` does not require `status === "active"`.
- **Concrete failure scenario:**
  - **Input:** One of the `23` already-`Retired` citizens without a `[Retirement]` line rolls `checkRetirement_` (`2%–5%/cycle`).
  - **Wrong output:** `runGenerationalEngine_` writes a duplicate retirement milestone + `LifeHistory_Log` entry, increments `counts.retirements` to `1` (blocking any `Active` citizen later in row order from retiring that Cycle), and has a `30%` chance (`:1644`) to spawn a `power-vacuum` `eventArc` for someone already retired. Fix: gate `:642` on `status === "active"` (`if (status === "active" && counts.retirements < limits.retirements && ...)`).

### F3 — Same-Cycle Money Consequences for Newly `Retired` Tier 3–4 Rows + `applyOwnerDraw_` & Hospital-Bypass Gaps `(b)`
- **Severity:** fix
- **Evidence (Code & Live Snapshot at `AGE_RANGES.RETIREMENT.min = 68`):**
  - On C118 `output/simulation_ledger_snapshot.jsonl`, **`36`** `Active` Tier 3–4 citizens satisfy `age >= 68`, `ENGINE`/`CIVIC`, `CIV != y`, no `[Retirement]`, and **all `36` carry `Income > 0`**. **`19`** belong to a `Household_Ledger.jsonl` row (`5` owners, `14` renters: `13` solo-earner renters and `1` multi-member renting household), and `17` carry no `HouseholdId`.
  - **Real affected rows & full same-Cycle chain (`Phase5-Generational` → `Phase5-Bonds` → `Phase5-GenerationalWealth` → `Phase5-MigrationTracking`):**
    1. **Solo renter (`POP-00312`, `Wiu Wiu`, Tier 4, Age 70, `High School Science Teacher`, `BIZ-00016`, `Income = 90850`, `NetWorth = 2081453`, `DebtLevel = 0`, `HH-0107-F010` Rockridge `rented` `MonthlyRent = 4016`):**
       - `Phase5-Bonds`: immediately excluded from `ctx._bondNameLookup` (`bondEngine.js:494`) and `buildBondLedgerIndex_` (`bondEngine.js:2356`), exiting new bond formation and courting/marriage the same Cycle.
       - `calculateCitizenIncomes_` (`generationalWealthEngine.js:625`): D5 zeroes `Income` (`90850 → 0`). `applyTrackedEmployerFloor_` (`:792`) and `applyUntrackedJobReference_` (`:1025`) skip `'retired'`.
       - `calculateCitizenWealth_` (`:1267`): still runs (`status !== 'deceased'`), keeping `WealthLevel = 8` (pure `NetWorth` band).
       - `processMoneyLoop_` (`:415`) & `trackWealthMobility_` (`:1718`): **skip `status !== 'active'`** — exits weekly `weekSaving` accrual, `debtDrag_`, `debtLean_` paydown/rise, shocks, defaults, and mobility events. *(For indebted eligible retirees like `POP-00196 Inga Creator` Age 72 `DebtLevel = 1` or `POP-00305 Rico Fister` Age 69 `DebtLevel = 1`, debt freezes permanently unless moved by court/tax charges.)*
       - `updateHouseholdWealth_` (`:1654-1664`): overwrites `Household_Ledger.HouseholdIncome` (`90850 → 0`).
       - `trackHomeOwnership_` (`:2095`): `homeCarries_` rejects home buying at `HouseholdIncome = 0`.
       - `assessDisplacementRisk_` (`migrationTrackingEngine.js:258`): guards rent burden with `if (!buffered && annualIncome > 0)` — so an unbuffered `$0`-income solo retiree drops from `+5` rent-burden risk to **`0`** and stops receiving `rent` pressure tags, and `processRelocations_` (`:719`) freezes any `unit.income <= 0` unit in place. Next Cycle's `detectHouseholdStress_` (`householdFormationEngine.js:1615`) likewise skips `householdIncome === 0`.
    2. **Multi-earner household (`POP-00679`, `Amear Thompson`, Tier 4, Age 69, `Income = 52847`, `DebtLevel = 2`, `HH-0084-072` couple with `POP-00162 Reed Thompson` `Income = 95000`, `rented`, `MonthlyRent = 3654`, `HouseholdIncome = 147847`, `HouseholdSavings = 800123`):**
       - `HouseholdIncome` falls `147847 → 95000`; annual rent burden jumps from `29.7%` to `46.2%` (`HouseholdSavings >= 12 * 3654` buffers `HH-0084-072` in C118, whereas any unbuffered multi-member household with a surviving earner immediately takes `+1` to `+5` `DisplacementRisk`, `rent` pressure tag, and `considering`/`planning-to-leave` intent). `DebtLevel = 2` freezes (`processMoneyLoop_` exit).
    3. **Homeowner (`POP-00684`, `Jarko Freako`, Tier 4, Age 68, `Income = 51415`, `NetWorth = 832677`, `HH-0084-467` West Oakland `owned`, `MonthlyRent = 3647`, `HousingCost = 781440`, `HouseholdIncome = 99415`):**
       - Once `HouseholdIncome` drops to `0` (sole earner), `homeDieOwned_` (`generationalWealthEngine.js:2250`) evaluates `inc > 0 ? ... : true` → **`stretched = true` immediately**! All `5` eligible owners in C118 happen to hold `NetWorth >= 0.8 * HousingCost` (`832677 >= 625152`, `savingsCovered`), **but** any future Tier 3–4 homeowner retiring below `0.8 * basis` enters the forced-sale `atRisk` pool (`homeLossChance`) the same Cycle they retire.
  - **Code bugs exposed:**
    1. **`applyOwnerDraw_` (`generationalWealthEngine.js:1140`) ignores `'retired'`:** `applyOwnerDraw_` only skips `status === 'deceased'`. While none of C118's `36` `age >= 68` Tier 3–4 eligibles currently appears in `Business_Ledger.jsonl` `Key_Personnel`, `BIZ-00088` (`POP-00755`) and `BIZ-00104` (`POP-00128`) show retired citizens do sit in `Key_Personnel`. If an off-heritage Tier 3–4 owner retires, Step 1 D5 (`:625`) zeroes `Income = 0`, and Step 1.7 (`:1204`) immediately overwrites `Income = draw` (`was = 0`) and appends `[Business-Drive-Up-L]` `"the books raised the draw"` **every single Cycle**.
    2. **Same-cycle Retire + Hospital Admission (`generationalEventsEngine.js:642,708`) bypasses D5:** If a citizen draws `[Retirement]` and is admitted (`admitStatus = 'hospitalized'`) in the same Cycle, `row[iStatus]` becomes `'hospitalized'` (`PriorStatus = 'Retired'`). `calculateCitizenIncomes_:625` only zeroes `status === 'retired'`, so the citizen keeps full `Income` while hospitalized — and because `e377` preserves `CareerStage = 'senior'`, `runCareerEngine_:1463,1492` can still levy a `-3%..-8%` `[Career-Health]` pay cut on cycles `2+` before discharge to `Retired` finally zeroes it.
- **Concrete failure scenario:**
  - **Input:** An off-heritage Tier 3–4 `Key_Personnel` owner (e.g., future aging owner) retires under `e377`.
  - **Wrong output:** `calculateCitizenIncomes_` sets `Income = 0`, then `applyOwnerDraw_` immediately pays `draw` from `$0` and stamps `[Business-Drive-Up-L]` every Cycle indefinitely. Fix: decide whether retired Tier 3–4 owners still draw business income (like Tier 1–2) or add `status === 'retired'` skip at `generationalWealthEngine.js:1140`.

### F4 — `ROLE_SECTOR_HINTS_` `Center` sports collision on prefixed titles and `Deacon` `(c)`
- **Severity:** fix
- **Evidence:**
  - `rxSweep.js --diff` (`209` files, `0` parse failures) and a full sweep over C118's `516` distinct `RoleType` and `23` distinct `SkillTags` values confirm **0** non-clergy rows change classification across `CIVIC_ROLE_RE_`, `ROLE_SECTOR_HINTS_`, and `BOND_JOB_FAMILIES`. `bondEngine.js:1050` (`(^|[^i])shop`) cleanly exempts `Bishop`/`Archbishop` while matching `Workshop`/`Barbershop`/`Bookshop`/`Shop`.
  - `e377.patch` places `[/^(?:senior pastor|...)\b/i, 'Faith & Community']` at `ROLE_SECTOR_HINTS_[0]` (`generationalWealthEngine.js:862`) ahead of rule `[1]` (`/\b(...|forward|center|...)\b/i, null`), rescuing exact `"Imam, Temescal Islamic Center"` from bare `center`.
  - However, any prefix on a `Center` house — such as `"Former Imam, Temescal Islamic Center"` (written by `updateCivicApprovalRatings.js:1552` `turnoverLedger_` demotion) or `"Associate Pastor, ... Center"` — misses rule `[0]`'s `^` anchor and hits rule `[1]` (`\bcenter\b` → `null`). Likewise `"Deacon, Temescal Islamic Center"` (`deacon` is in `CIVIC_ROLE_RE_` at `updateCivicApprovalRatings.js:1624` but omitted from `ROLE_SECTOR_HINTS_[0]`/`[12]`) hits rule `[1]` → `null`. *(Already on `main`, `"Community Director, West Oakland Community Center"` and `"Health Center Project Director"` fall into rule `[1]`'s bare `center` → `null`.)*
  - Also note `runCareerEngine.js:109` (`SPORTS_PLAYER_ROLE_RE_`) carries bare `\bcenter\b`, so `"..., Temescal Islamic Center"` triggers `sportsHireBars_` (`rxSweep.js --diff` `8/121`) if ever considered for stadium-staff hiring into a `SPORTS_SECTOR_RE_` business.
- **Concrete failure scenario:**
  - **Input:** An Islamic Center leader is demoted from a civic seat (`Former Imam, Temescal Islamic Center`) or titled `Deacon, Temescal Islamic Center` and hits `roleFieldOf_` / `roleSectorCategory_`.
  - **Wrong output:** Rule `[0]`'s `^` misses and rule `[1]` (`\bcenter\b`) classifies the role as a sports position (`null`) instead of `'Faith & Community'`. Fix: move sports `center` behind a sports/team/position context (or match `faith`/`islamic`/`synagogue`/titles before bare `center` even without `^`, and add `deacon` to `ROLE_SECTOR_HINTS_`).

### F5 — Same-Cycle `Retirement` + `Death` Fires `triggerRetirementCascade_` Before Death `(a)`
- **Severity:** note
- **Evidence:** In `generationalEventsEngine.js:642-665`, `[Retirement]` calls `triggerRetirementCascade_` (`:648`, `30%` chance to open a `power-vacuum` `eventArc` `"leaves a void in leadership"`) and increments `counts.retirements++` **before** `checkDeath_` (`:655`) sets `row[iStatus] = "deceased"` and calls `triggerDeathCascade_`. `Status` lands correctly on `"deceased"`, and `:669` blocks hospital admission.
- **Concrete failure scenario:** Rare same-Cycle double roll on an elderly citizen emits a retirement `power-vacuum` arc in the same week they die (`triggerRetirementCascade_` before `checkDeath_`).

### N1 — `(d)` Other `Status` Writers/Comments & `SIMULATION_LEDGER.md:204`
- **Severity:** note
- **Evidence:**
  - `docs/SIMULATION_LEDGER.md:204` (`L / Status`) still lists `runCareerEngine` under `Writers` (it only reads `Status`), omits `applyGameNightMoments` (`sportsInjure_` writes `'injured'`, `sportsReturn_` restores `PriorStatus`), claims `All event generators (skip non-Active)` under `S321 Verdict` (whereas `runGenerationalEngine_:414`, `generateCitizensEvents.js:3821`, and `buildEveningFamous.js:87` operate on `Retired`), and points to `generationalWealthEngine.js:286` (which is `debtConfig_`; D5 sits at `:581,:625`).
  - `generationalEventsEngine.js:516` header comment still says `REGULAR MILESTONE CHECKS (active citizens)`.
  - `applyGameNightMoments.js:334` (`sportsRetire_`, `engine.338`) intentionally leaves `Status = 'Active'` (while flipping `ClockMode = 'ENGINE'`, `RoleType = 'Former ...'`) so MLB/Oaks retirees retain post-career appearance pay; not contradicted by `e377`, which is scoped to `generationalEventsEngine.js`.

### N2 — `(a)`/`(e)` Wake Card, `Employment_Roster`, Intake Door, Schemas, and Stage 102 (`roleTagFor_`)
- **Severity:** note
- **Evidence:**
  - **Stage 102 (`roleTagFor_`, `settleAdulthood_`):** None of the 15 `<Title>, <house>` strings exist in `data/economic_parameters.json` (while `"Senior Pastor / Faith Leader"` does: `med = 82000`, `[55000, 135000]`). `roleTagFor_` (`educationCareerEngine.js:944`) returns `<Title>, <house>` unchanged (non-empty), so `godWorldEngine2.js:1745`, `processAdvancementIntake.js:1046`, `updateCivicApprovalRatings.js:1538`, and `runCareerEngine.js:1984,2052` keep `EconomicProfileKey` populated (`calculateCitizenIncomes_:654` stays externally managed). On an intake role-change re-price via `jobReferencePay_` (`godWorldEngine2.js:1759`, `processAdvancementIntake.js:1058`), pay falls back from exact `byRole` (`96300` senior in `harness.out.txt:127`) to the `Faith & Community` category median (`68800` senior). All 15 settled titles resolve to `'Faith & Community'` in `roleFieldOf_` (`runCareerEngine.js:1973,2046` keeps their title on faith-org hires). `settleAdulthood_.isChildRole_` (`educationCareerEngine.js:952`) does not misread any faith title as a student. Note that `Faith_Organizations.jsonl` has `16` rows (`POP-00753..00768`), of which `POP-00764` (`Tao Lee`) is `RoleType = "Community Organizer"` (already in `CIVIC_ROLE_RE_`, `ROLE_SECTOR_HINTS_`, and `BOND_JOB_FAMILIES`), explaining `titles.js`'s 15-leader list.
  - **Civic seat exit (`updateCivicApprovalRatings.js:755`):** All `39` active holders in `Civic_Office_Ledger.jsonl` carry `CIV = yes` and `ClockMode = CIVIC` in C118, so `civFlag.charAt(0) !== "y"` (`generationalEventsEngine.js:642`) prevents random retirement on officeholders.
  - **Wake/Card, Roster, Dashboards, Schemas:** `lib/wakePerception.js:702-783` (`buildPool`) does not read `Status`, so a `Retired` citizen wakes with `c.occ` = their kept `RoleType` (`"You are ..., a <RoleType>..."`) and `renderOwnRecord` (`:841`) `"No income right now."` (`"an Imam, ..."` via `articleFor` `:302`). `lib/employmentRoster.js:25` and `runCareerEngine.js:2184` filter `Status === 'Active'`, so a newly `Retired` worker drops from `Employment_Roster` even with `EmployerBizId` kept. `dashboard/src/App.jsx:953` displays `{l.Status}` cleanly; `schemas/` imposes no enum that rejects `'Retired'`.
