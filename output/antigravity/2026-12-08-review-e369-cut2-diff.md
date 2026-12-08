# Adversarial Review — engine.369 Cut 2 diff (`main..e369-cut2`)

**Target:** `git diff main..e369-cut2` (branch `e369-cut2`, head `c30fff6dd`)
**Plan:** `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` §Task 2 in detail, §Builder rulings (2026-12-08)

**Verdict: SHIP-WITH-FIXES**

---

## 1. `applyRetirementLife_` & dial / error handling

1. **Mid-loop throw after `Status = "Retired"` persists a half-retired row at full pay**
   - `phase04-events/generationalEventsEngine.js:658-667, 1450` · `phase01-config/godWorldEngine2.js:159-170, 748`
   - **Input:** `World_Config.pensionShare` or `pensionShareMediaCivic` is missing or invalid when an `Active`, non-sports, Tier 3–4 row with `Income > 0` retires at `:649` (e.g. `ensureEngine369Config_` skipped or config mutated).
   - **What breaks:** `applyMilestone_` (`:658-660`) has already appended `[Retirement]` to `row[iLife]` and queued a `LifeHistory_Log` append intent, and `:662` has already mutated `row[iStatus] = "Retired"` before `applyRetirementLife_` throws inside `pensionShareFor_` (`:1450`). `EmployerBizId`, `RoleType`, and `CareerStage` never move, and remaining rows in `runGenerationalEngine_` abort. Because `Phase5-Generational` runs inside `safePhaseCall_` (`godWorldEngine2.js:159-170, 748`), the throw is caught and the Cycle continues: `calculateCitizenIncomes_` (`generationalWealthEngine.js:635`) no longer zeroes `Retired` rows, and `ctx.ledger.dirty` is already `true` from `Phase5-Career`, so Phase 10 persists `Status = "Retired"` + `[Retirement]` with **100% working pay**, old `EmployerBizId`, old `RoleType`, and old `CareerStage` — and next Cycle `:648` skips `Status = "Retired"`. (`scripts/retirementEventPath.test.js:554` calls `runGenerationalEngine_` directly without `safePhaseCall_`, so it passes while missing the live swallow.)

2. **Whitespace-only `World_Config` dial passes `inspectEngine94Config_` and silently sets pension to `0`**
   - `phase01-config/engine94SheetContract.js:1055-1059` · `phase01-config/godWorldEngine2.js:1031-1036` · `phase04-events/generationalEventsEngine.js:1436-1438`
   - **Input:** `World_Config.pensionShare` or `pensionShareMediaCivic` is `"   "` (spaces).
   - **What breaks:** `inspectEngine94Config_` checks `raw === ''` (`false`) and `Number("   ") = 0`, which passes `0..1`. `loadConfig_` gets `parseFloat("   ") = NaN` and stores `"   "` into `ctx.config[key]`. In `pensionShareFor_` (`:1436-1438`), `ctx.config[key] === ''` is `false` and `Number("   ") = 0`, silently writing `Income = 0` instead of throwing ADR-0015. (Without `ensureEngine369Config_`, text `"0.40%"` also passes `loadConfig_` via `parseFloat("0.40%") = 0.4`, while `"40%"` yields `40` and throws.)

3. **Earlier Career pass (`Phase5-Career`) & `Employee_Count`**
   - `phase05-citizens/runCareerEngine.js:458, 472, 2127-2188` · `phase04-events/generationalEventsEngine.js:665, 1453-1458`
   - **Input:** An `Active` citizen is laid off or promoted in `Phase5-Career` (`godWorldEngine2.js:744`), then retires in `Phase5-Generational` (`:748`); or a tracked `BIZ-` employee retires.
   - **What breaks:** A same-Cycle layoff blanks `EmployerBizId` and cuts `Income` 12–20% before `applyRetirementLife_` runs, so `FormerEmployerBizId` stays `''` and pension prices off the cut pay. On a normal retirement, `applyRetirementLife_` blanks `EmployerBizId` without queueing a `Business_Ledger.Employee_Count` decrement: the business's stated `Employee_Count` (and `applyOwnerDraw_` payroll `Employee_Count * Avg_Salary` at `generationalWealthEngine.js:1116`) still counts the retiree's seat, while `reconcileBusinessHeadcounts_` Half 2 (`runCareerEngine.js:2184`) counts only `Status === 'Active'` so no false shortfall occurs.

---

## 2. Downstream readers of the five cells

1. **Off-heritage owner with `profit <= 0` drops to `$0`; profitable owner gets a spurious `"books raised the draw"` line**
   - `phase05-citizens/generationalWealthEngine.js:1169, 1216-1234` · `phase04-events/generationalEventsEngine.js:1448-1452`
   - **Input:** A Tier 3–4 off-heritage `Key_Personnel` owner with non-blank `Annual_Revenue` retires.
   - **What breaks:** `applyRetirementLife_` cuts `Income` from `W` to `0.40 * W` (`0.60 * W`). Later that Cycle, `applyOwnerDraw_` (`generationalWealthEngine.js:1216-1234`) computes `share = Math.max(0, Math.round(profit * drawShare / ownerRows.length))`:
     - When `Annual_Revenue <= Employee_Count * Avg_Salary` (`profit <= 0`), `draw = 0` overwrites the pension to **`$0`** and logs `[Business-Composure-Down-L] ... paid its owner $0 this year — the books cut the draw` (`:1232`). (Plan §Task 2 `:108` accounted only for blank revenue `:1177`.)
     - When `profit > 0`, `was` is the just-written pension (`0.4 * W`), so `Math.abs(draw - was) / was >= 0.10` (`:1224`) logs a false `[Business-Drive-Up-L] ... the books raised the draw` line on the retirement Cycle even with flat profits.

2. **Recovering / hospitalized / detained retirees read as `working: "working"` in `deriveLifeState_`**
   - `phase05-citizens/citizenContextBuilder.js:74-81, 128` · `phase04-events/chaosCarsEngine.js:143, 272-277, 531` · `phase05-citizens/generateCitizensEvents.js:3490`
   - **Input:** A retiree (`RoleType = "Retired Plumber"`, `EmployerBizId = ""`, `CareerStage = "retired"`) is in care (`Status = "recovering"`, `"hospitalized"`, `"critical"`, `"serious-condition"`, `"injured"`) or `"detained"`.
   - **What breaks:** `deriveLifeState_` (`citizenContextBuilder.js:78-80`) sets `working = "retired"` only when `statusNorm === "retired"`, and otherwise sets `working = "working"` whenever `occupation` (`RoleType`) is non-empty. Consequently:
     - When an ambulance hits a `'recovering'` retiree (`chaosCarsEngine.js:531` admits `'recovering'`), `CHAOS_OUTCOME_GATES.workplace_accident` (`:143`) sees `ls.working === 'working'` as **`true`** and can assign `workplace_accident` (`HealthCause = 'a workplace accident'`) to a retiree with a blank `EmployerBizId`; transit-served vehicles (`:272-277`) can also pick them.
     - In `generateCitizensEvents.js:3025, 3224, 3490`, `isEventEligible_(ls, 'work')` is **`true`** (`source:occupation` work lines pass) and `isEventEligible_(ls, 'retirement')` (`:134`) is **`false`**.

3. **`"Retired <title>"` breaks engine.377's anchored faith-leader rule**
   - `phase05-citizens/generationalWealthEngine.js:865-866` · `phase05-citizens/educationCareerEngine.js:998-1008`
   - **Input:** `"Imam, Temescal Islamic Center"` retires and `applyRetirementLife_` (`generationalEventsEngine.js:1461`) rewrites `RoleType` to `"Retired Imam, Temescal Islamic Center"`.
   - **What breaks:** `ROLE_SECTOR_HINTS_[0]` (`generationalWealthEngine.js:865`: `/^(?:senior pastor|pastor|...|imam|...)\b/i`) is `^`-anchored and fails on `"Retired Imam..."`, falling through to `:866` (`/\b(...|center|...)\b/i` → `null`). `roleSectorCategory_` and `roleFieldOf_` return `null` (sports) instead of `'Faith & Community'` (harmless to `jobReferencePay_` while `CareerStage === 'retired'`, `:972`, but affects `roleFieldOf_` callers such as `applyBusinessDynamics.js:127` when `SkillTags` is blank).

4. **Verified clean on other downstream readers:** `applyTrackedEmployerFloor_` (`generationalWealthEngine.js:792, 797, 800`) and `applyUntrackedJobReference_` (`:1028, 1033, 972`) skip retirees even when hospitalized/detained via blank `EmployerBizId` and `CareerStage = 'retired'`. `matchUnemployedToOpenings_` (`runCareerEngine.js:1799, 1810`) skips non-Active and age `>= 65`. `judicialSettleLostPay_` (`judicialLifecycle.js:399-400`) skips `PriorStatus = 'Retired'`. `hospitalPriorStatusForDischarge_` (`generationalEventsEngine.js:445`) and `judicialLifecycle.js:599-601, 676` restore `'Retired'`. `householdFormationEngine.js:1433, 1615` and `migrationTrackingEngine.js:258` weigh pension households as specified in §Task 2.

---

## 3. The stage-and-not-Active guard in four files

1. **`generationalWealthEngine.js:610` lacks `.trim()` and `educationCareerEngine.js:607` diverges on whitespace-only `Status`**
   - `phase05-citizens/generationalWealthEngine.js:610, 628, 635, 684-685` · `phase05-citizens/educationCareerEngine.js:607, 614-615`
   - **Input:** `Status = " Retired "`, `" deceased "`, or `" Active "` in `calculateCitizenIncomes_`; or `Status = "   "` in `detectCareerMobility_`.
   - **What breaks:**
     - `generationalWealthEngine.js:610` uses `(row[iStatus] || 'active').toString().toLowerCase()` without `.trim()`. `" deceased "` skips `:628`; `" retired "` with `CareerStage = 'senior'` skips `:635` and `:684` (wage-filled if `Income <= 0` and unseeded); and `" Active "` with stale `CareerStage = 'retired'`, `EconomicProfileKey = ''`, `Income = 0` matches `status !== 'active'` at `:684` and stays `0`.
     - `educationCareerEngine.js:607` treats truthy `"   "` as non-blank (`|| 'active'` bypassed), trims to `''`, and triggers `status !== 'active'` (`:615`), whereas `commuteFlowEngine.js:169` and `generateCitizensEvents.js:3693` guard `st !== '' && st !== 'active'`.
   - **Health / custody statuses & stale-stage Active rows:** All four guards (`commuteFlowEngine.js:169-170`, `educationCareerEngine.js:614-615`, `generateCitizensEvents.js:3693-3694`, `generationalWealthEngine.js:684-685`) catch `hospitalized`, `critical`, `serious-condition`, `injured`, `recovering`, and `detained` on retirees (`CareerStage = 'retired'`). Conversely, if any of the ~65 `Active` rows with stale `CareerStage = 'retired'` becomes `hospitalized` or `detained`, all four guards catch it for the duration of care/custody (stopping commute, stagnation stamps/rolls, coworker lines, and legacy band fill if `Income <= 0 && EconKey === ''`), returning to normal when restored to `Active`.

---

## 4. Tests (`retirementLife.test.js`, `retirementEventPath.test.js`, Cut 1 tests, `careerStage.test.js`)

1. **`scripts/retirementEventPath.test.js:556-563` (case `(d)`) skips on non-admission, never checks `PriorStatus`, and cannot exercise the hospital pay cut or `0`-pension guard**
   - **Input:** Run `scripts/retirementEventPath.test.js` with `E369_DIE_D=0.01` (or `0.0001`), or remove `ix.stage = 'retired'` (`generationalEventsEngine.js:1463`) and the `generationalWealthEngine.js:684` guard.
   - **What breaks:**
     - Line `:559` returns early without failing whenever `c.status` is not `hospital|serious|injured` (`console.log('   (no admission at this die: ...)'); return;`), turning a missed admission or death into a pass.
     - Although labeled `"PriorStatus Retired, pension kept, not re-priced"`, `:557-563` never inspects `ctx.summary.hospitalEvents[0].priorStatus`.
     - At `:561`, `next(ctx, CYCLE + 1)` tests `cycle - admitC === 1`, whereas `runCareerEngine_` (`:1490`) only applies the extended-stay hospital pay cut at `(cycle - admitC) >= 2`. And `make()` sets `EconomicProfileKey: 'synthetic-priced'` with `Income > 0`, so `generationalWealthEngine.js:657, 664, 684` are never reached. Line `:562` still passes if `CareerStage = 'retired'` and `:684` are both removed.
2. **Checks that pass on `main` / source-text-only checks**
   - `scripts/retirementEventPath.test.js:546` (`MEDIA` clock never rolls retirement) passes on `main` (`generationalEventsEngine.js:510` unchanged).
   - `scripts/retirementLife.test.js:658, 660-664` (`P2`, `P4`, `P5`, `P6`, `P8`) pass on `main`; `P1`, `P3`, `P7` fail on `main` and prove the Cut 2 wealth changes.
   - `scripts/retiredNoCoworkers.test.js:30-31` remains a source-text-only regex on `generateCitizensEvents.js` without executing the caller.

---

## 5. Node readers

1. **Missing `FormerEmployerBizId` column:** Checked all 8 modified readers (`lib/wakePerception.js:729, 763`, `scripts/buildCitizenCards.js:895, 1057`, `scripts/buildJaxSlice.js:214`, `scripts/buildNiaSlice.js:133`, `scripts/canon-name-check.js:177, 200`, `scripts/cascadeAudit.js:271`, `scripts/queryLedger.js:159`, `world-view/build.js:109`). None throw when the column is absent; all default cleanly to `''` / `null`.
2. **Raw `BIZ-` IDs & partial reader wiring:**
   - `scripts/buildCitizenCards.js:676`: falls back to `'Formerly: ' + fmr` (raw `BIZ-` ID) when a former employer closed and moved out of `Business_Ledger` into `Business_Archive` (whereas `world-view/build.js:110` omits `o.fmr`).
   - `scripts/buildJaxSlice.js:214` and `scripts/canon-name-check.js:177, 200`: print `formerEmployerBiz: BIZ-...` raw IDs (matching `employerBiz: BIZ-...` above it); `buildJaxSlice.js:248, 455` omits `formerEmployerBizId` from the JSON candidate objects.
   - `scripts/buildNiaSlice.js:133`: populates `formerEmployerBizId` in `citizenInfoFor()`, but nothing in `buildNiaSlice.js` (`who` `:291`, `pilots` `:346`, `whoFacts`, `whoLine`, `inChair`) reads or outputs it.
   - `scripts/cascadeAudit.js:271-275`: keys only on `/^retired$/i.test(status)`, so a hospitalized/detained retiree with a blank `EmployerBizId` still increments `sl.employment.empty` (`ledgerUnempRate`).
   - `scripts/linkCitizensToEmployers.js:154, 164`: skips `status === 'retired'` and `NO_EMPLOYMENT_ROLE` (`retired`), so a hospitalized/detained retiree keeping a `"Former ..."` or `"Ex-..."` title (`generationalEventsEngine.js:1461`) is not skipped.

---

## Fixes before landing

1. **Validate `pensionShareFor_` before mutating the row** (or at the top of `runGenerationalEngine_`) so a bad/missing dial cannot leave `row[iStatus] = "Retired"` + `[Retirement]` with full working pay when `safePhaseCall_` catches the throw (`generationalEventsEngine.js:658-667, 1450`), and reject whitespace-only values in `inspectEngine94Config_` (`engine94SheetContract.js:1056`: `String(raw).trim() === ''`).
2. **Fix `retirementEventPath.test.js` case `(d)` (`:556-563`)**: remove the silent `return;` at `:559`, assert `ctx.summary.hospitalEvents.find(e => e.kind === 'intake').priorStatus === 'Retired'`, and advance to `CYCLE + 2` (plus a `0`-pension unseeded variant) so `runCareerEngine_:1490` (`>= 2` cycles) and `generationalWealthEngine.js:684` are actually exercised.
3. **Add `.trim()` at `generationalWealthEngine.js:610`** and align `educationCareerEngine.js:607, 615` (`status !== '' && status !== 'active'`) with `commuteFlowEngine.js` and `generateCitizensEvents.js`.
4. **Update `deriveLifeState_` (`citizenContextBuilder.js:78`)** (e.g. `statusNorm === "retired" || /^retired\b/i.test(roleLc)`) so hospitalized/recovering/detained retirees do not become `working: "working"` (`workplace_accident`, `source:occupation`), and **relax `ROLE_SECTOR_HINTS_[0]` (`generationalWealthEngine.js:865`)** to allow an optional `Retired ` prefix so `"Retired Imam, Temescal Islamic Center"` does not fall through to `center -> null`.
5. **(Record or fix)** Decide whether off-heritage owners with `profit <= 0` should drop to `$0` (`applyOwnerDraw_`) and whether `buildNiaSlice.js` / `buildJaxSlice.js` JSON objects should surface `formerEmployerBizId`.
