# agy Re-Review — Unemployed Is a Status Plan Fold (engine.390)

**Reviewed:** `docs/plans/2026-12-09-unemployed-is-a-status.md` (U11–U13, §Task 3 in detail steps 1–12, §Reviews reconciled)
**Brief:** `docs/for-claude-review/2026-12-09-es-brief-agy-e390-fold-rereview.md`
**Prior review:** `output/antigravity/2026-12-09-review-e390-plan.md` (HOLD)
**Verdict: HOLD**

All thirteen areas from the first review were checked and folded (plus U11–U13). However, **six defects introduced by the fold itself** — two of which are structurally unreachable or impossible as written — still break the design if built literally.

---

## 1. Check of prior findings (dropped or mis-folded)

Every finding from `output/antigravity/2026-12-09-review-e390-plan.md` reached its named step in §Task 3 (steps 1–11), with five mis-folds detailed in §2 below (`Step 2` `settleSkillTag_`, `Step 3` `hospitalPriorStatusForDischarge_` / blank `PriorStatus`, `Step 4` owner-draw order, `Step 6` cross-field `LastPay`, `Step 9` `deriveLifeState_` callers) and two minor omissions in Step 10:
- `scripts/workerWake.js:777` (which builds neighborhood resident lists with `RoleType` and no out-of-work note, unlike `lib/wakePerception.js`) and `scripts/aggregateNeighborhoodEconomics.js:57` (which folds kept/0 `Income` into hood medians) are not named in Step 10.
- `world-view/build.js:95-117` and `world-view/template.html:2686` are not cited by line in Step 10 (`"world-view shows the Status"`).

---

## 2. What the fold itself breaks

### 2.1 Step 4 — `calculateCitizenIncomes_` runs *before* `applyOwnerDraw_`, so it cannot skip "a row paid by `applyOwnerDraw_` this Cycle" (`phase05-citizens/generationalWealthEngine.js:127, 148, 632-694, 1157-1275`)
- *Input:* An `Unemployed` off-heritage business owner (`Business_Ledger.Key_Personnel`) whose `cycle - UnemployedSinceCycle >= 26` and whose business pays a positive draw (`> 0`).
- *What breaks:* Inside `processGenerationalWealth_`, `calculateCitizenIncomes_` runs at `:127` and `applyOwnerDraw_` runs later at `:148` (intentionally after D5/D3/D4 so the draw overrides floors). When `calculateCitizenIncomes_` runs at `:127`, `applyOwnerDraw_` has **not run yet** and `calculateCitizenIncomes_` does not read `Business_Ledger`.
  - In Cycle `since + 26`, `calculateCitizenIncomes_` sets `Income = 0` and writes `[Benefit-Ended]`; then `:148` writes `Income = draw` (`> 0`) and `[Business-Drive-Up-L]`.
  - In Cycle `since + 27`, `calculateCitizenIncomes_` runs at `:127` again, sees `Income > 0` (`draw`), and has no signal from `:148` yet — so it zeroes `Income` to `0` and appends `[Benefit-Ended]` again, before `:148` raises it back to `draw`.
- *Fix needed:* Either move the benefit-end check into a pass *after* `applyOwnerDraw_` (`:148`) gated on a `this-Cycle owner draw` map, or have `calculateCitizenIncomes_` resolve `Key_Personnel` + `businessProfit_` (or off-heritage active-line owners) directly before zeroing.

### 2.2 Step 2 — `settleSkillTag_` mis-tags the 57 catch-up citizens and laid-off workers (`phase05-citizens/educationCareerEngine.js:869-878, 1004`, `output/simulation_ledger_snapshot.jsonl`)
- *Input:* Any of the 57 catch-up citizens (or a laid-off worker with blank `SkillTags`) enters `beginUnemployment_`, which stamps `SkillTags` with `settleSkillTag_(role)` (`educationCareerEngine.js:869`).
- *What breaks:* `settleSkillTag_` is only a small keyword fallback for `ADULT_START_BANDS`; it falls through to `'Small Business'` for nearly every non-food/non-retail/non-warehouse title on the C119 snapshot and mis-routes regex substrings:
  - `Teacher` (`POP-01126`), `Nurse` (`POP-01246`), `Plumber` (`POP-01139`), `Electrician` (`POP-01205`), `Bartender` (`POP-01129`), `Taxi driver` (`POP-01100`), `Bus driver` (`POP-01102`), `Fleet dispatcher` (`POP-01104`), `Mechanic` (`POP-01135`), `QA tester` (`POP-01105`), `Security guard` (`POP-01116`) → all get **`'Small Business'`** instead of `Education`, `Healthcare`, `Construction & Baylight`, `Food & Culture`, `Transit & Infrastructure`, etc.
  - `Construction laborer` (`POP-01136`) matches `/labor/` → `'Port & Labor'` instead of `'Construction & Baylight'`.
  - `After-school program aide` (`POP-01140`) matches `/aide/` → `'Healthcare'` instead of `'Education'`.
- *Fix needed:* Use `roleFieldOf_(role)` (`educationCareerEngine.js:1004`, as `processAdvancementIntake.js:1321` does) first, falling back to `settleSkillTag_` only when `roleFieldOf_` returns `null` (and check that `runCareerEngine.js` tests still load it or guard with `typeof`).

### 2.3 Step 6 — Pricing from `LastPay` at `:1999-2003` would clobber the cross-field `jobReferencePay_` (`phase05-citizens/runCareerEngine.js:1981-2003`)
- *Input:* An `Unemployed` citizen with `LastPay = 112000` (e.g., Plumber) is hired into a different field (`curField !== cat`, e.g., Retail Clerk) at `matchUnemployedToOpenings_`.
- *What breaks:* At `:1995`, the cross-field branch sets `hRow[iIncome] = np` (the new entry role's `jobReferencePay_`). If Step 6 substitutes `LastPay` into `hInc` at `:1999-2003` (after `:1998`), it **overwrites `np`** with the old job's `LastPay` (paying a new Retail Clerk $112,000 × 0.95–1.05).
- *Fix needed:* Resolve `base = LastPay > 0 ? LastPay : jobReferencePay_(curRole, ...)` **before** `:1981` (or only when `:1995` did not set `np`), so `:1995` wins when switching to a priced cross-field entry role and `base` governs same-field hires (and unpriced cross-field fallbacks).

### 2.4 Step 3 (N-P2) — `hospitalPriorStatusForDischarge_` has no `row`, and blank `PriorStatus` (`''`) is missed (`phase04-events/generationalEventsEngine.js:177-204, 454`, `phase05-citizens/judicialLifecycle.js:599-601, 620, 676`)
- *Proof for N-P2:*
  - `judicialLifecycle.js:599-601` and `:676`: **YES** — `citizen` (`rows` indexed by `POPID`, `:583`), `row = citizen[id]` (`:632`), and `header` (`:558`) are all in hand.
  - `generationalEventsEngine.js:454`: `runGenerationalEngine_` has `header`, `row`, and `iEmpRet` (`:219, 254, 412`), **but `hospitalPriorStatusForDischarge_(ctx, popId)` (`:177`) does NOT**: it takes only `(ctx, popId)` and reads `Hospital_Ledger` from `ctx.cache` (`:181`), never `ctx.ledger`. Either `hospitalPriorStatusForDischarge_` must read `ctx.ledger` (when present) or `:454` must apply the `UnemployedSinceCycle > 0 && EmployerBizId === ''` check on `row` after calling `hospitalPriorStatusForDischarge_`.
- *What breaks on blank `PriorStatus`:* Reconcile cases (`judicialLifecycle.js:620`, `priorStatus: ''`) and legacy hospital rows (`generationalEventsEngine.js:202, 454`: `hospitalPriorStatusForDischarge_ || 'active'`) carry `''`, not `'Active'`. Step 3's condition `"when the prior Status is active"` must test `(prior === '' || prior === 'active')` (lowercased/trimmed) before the `|| 'active'` fallback, or those rows restore to `Active`.

### 2.5 Step 9 — None of the four `deriveLifeState_` callers passes `UnemployedSinceCycle`, leaving care/custody and `workLineFits_` broken (`phase05-citizens/citizenContextBuilder.js:81-86`, `phase05-citizens/generateCitizensEvents.js:3238, 3706`, `phase04-events/chaosCarsEngine.js:272, 300`, `utilities/workLines.js:66-82`)
- *Input:* An `Unemployed` citizen with a `RoleType` is admitted to care (`Status = 'hospitalized'`/`'recovering'`) or detained (`Status = 'detained'`).
- *What breaks:*
  1. Step 9 relies on `deriveLifeState_` checking `f.unemployedSinceCycle > 0` for rows in care/custody, **but none of the four engine call sites passes `unemployedSinceCycle`**: `generateCitizensEvents.js:3238-3246` (`lifeStateOfRow_`), `generateCitizensEvents.js:3706-3716`, `chaosCarsEngine.js:272-277`, and `chaosCarsEngine.js:300-307`. Without updating all four callers (and passing `UnemployedSinceCycle` into `deriveLifeState_`), `f.unemployedSinceCycle` is `undefined`, so hospitalized/recovering/detained `Unemployed` citizens still derive `working = 'working'` (`chaosCarsEngine.js:143` `workplace_accident`, `:278` transit hit, `generateCitizensEvents.js:4347` `lifestate=working`).
  2. Similarly, `utilities/workLines.js:66-82` (`workLineFits_`, `worksAtAll_`) takes `(employerBizId, roleType, status, age)`. For a `recovering`/`detained`/`hospitalized` `Unemployed` citizen (`employerBizId === ''`, `roleType !== ''`), `retiredLife_` (`:58`) is `false` and `:74` returns `true` — so `runConductEngine.js:244-246`, `generateCitizensEvents.js:3913` (`previousEveningPool_`), and `runCareerEngine.js:1637` (for `recovering`/`injured`/`serious-condition`, which are not skipped at `:1477-1479`) still treat them as working unless `unemployedSinceCycle` is passed or `runCareerEngine.js:1479` skips all care states.

### 2.6 Step 8 — Catch-up retirees' life line/cascade is unspecified, and cross-file `var` dependencies (`phase04-events/generationalEventsEngine.js:664-675, 1448`, `phase05-citizens/processAdvancementIntake.js:1933`)
- *What is ambiguous:* Step 8 retires the 11 aged 65+ (`POP-01117..01234`, `"the engine.369 path"`) before `Phase5-Career`, without specifying whether they get:
  - engine.369 Task 2's `[Retirement]` line + `triggerRetirementCascade_` + `OWED_MILESTONES` (which has a 6-per-Cycle cap, engine.369 A15 — 11 `[Retirement]` lines drop 5 wakes and fire 11 cascades), or
  - engine.369 Task 3's quiet `[Retired]` line (`{}` in `citizenDialMap.js`, no cascade, no wake).
- *Order check:* Running Step 8 before `Phase5-Career` works cleanly for the 11 (they become `Retired` before `Phase5-Generational` `:654`, so no double roll; `applyRetirementLife_:1459-1464` keeps `FormerEmployerBizId` blank) and for the 57 (`UnemployedSinceCycle === cycle` keeps them out of `matchUnemployedToOpenings_` and `[Pressure-unemployed]` on the switch Cycle, entering the pool the Cycle after). Note that `MINT_NO_EMPLOYMENT_ROLE` (`processAdvancementIntake.js:1933`), `applyRetirementLife_` (`generationalEventsEngine.js:1448`), and `roleFieldOf_` (`educationCareerEngine.js:1004`) live in three different phase files — fine in Apps Script's shared global scope, but any Node unit test for the catch-up must load all three (or use small local/shared guards).
