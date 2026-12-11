# Review — engine.380 Task 4 diff (`1e71ac064..e380` in `/root/GodWorld-e380`)

**Verdict: HOLD**

Reviewed commits `9167b2bcc`, `ea2242514`, `32527240e`, `c9a5f014f`, and the conflict resolution in `9cfa4358a` (`generateCitizensEvents.js` `CONTENT_ENTITY_SLOTS` / `employerNameOf_`) against `docs/plans/2026-12-09-work-lines-know-the-job.md` (read-only; no scripts, sheet reads, tests, or network run).

---

## Findings

### 1. Existing test/report harnesses fail on this diff

- **`scripts/testNeighborhoodLoop.js:86-103` (calls at `:302, :304, :454, :484, :486, :591, :683, :830, :843`)**
  - **Input:** `node scripts/testNeighborhoodLoop.js`
  - **What breaks:** `SCOPE_SRC` loads `generateCitizensEvents.js` and `runConductEngine.js` without `utilities/workLines.js`. Calling `generateCitizensEvents_(ctx)` (`phase05-citizens/generateCitizensEvents.js:3909`) or `runConductEngine_(ctx)` (`phase05-citizens/runConductEngine.js:243`) throws `ReferenceError: workLineFits_ is not defined`.
- **`scripts/coverageReport.js:59-60, :133`**
  - **Input:** `node scripts/coverageReport.js`
  - **What breaks:** Loads `phase05-citizens/generateCitizensEvents.js` alone without `utilities/workLines.js` and invokes `generateCitizensEvents_(ctx)`, throwing `ReferenceError: workLineFits_ is not defined`.
- **`scripts/retiredNoCoworkers.test.js:31`**
  - **Input:** `node scripts/retiredNoCoworkers.test.js`
  - **What breaks:** Asserts the exact source regex `/previousEveningPool_\([^;]*citizenHood,\s*status === "retired" \|\| \(status !== "" && status !== "active" && iStageRet369 >= 0 && String\(row\[iStageRet369\] \|\| ""\)\.trim\(\)\.toLowerCase\(\) === "retired"\)\);/`. Commit `ea2242514` added `|| !workLineFits_(...)` inside that call (`phase05-citizens/generateCitizensEvents.js:3906-3909`), so the assertion fails.
- *(Latent)* **`scripts/retirementEventPath.test.js:18-22, :42`**: Loads `runCareerEngine.js` without `utilities/workLines.js`; survives only because `ctx.rng` is fixed at `() => 0.6` (`> 0.14` `chance` cap), never reaching `phase05-citizens/runCareerEngine.js:1637`.

### 2. `[Adulthood]` employer name reads `ctx.cache`, while hiring reads `ctx.ss`

- **`phase05-citizens/educationCareerEngine.js:806, :1373` and `utilities/workLines.js:94-109`**
  - **Input:** `settleAdulthood_` on a `ctx` where `Business_Ledger` is present on `ctx.ss` and `ctx.cache` is absent (for example `scripts/educationLoop.test.js:272-294`, which populates `ss.getSheetByName('Business_Ledger')` with `['BIZ-1', 'Temescal Clinic', ...]` and omits `ctx.cache`), or where `ctx.cache` is stale relative to `ctx.ss`.
  - **What breaks:** `buildSettleBizPool_(ctx)` (`educationCareerEngine.js:806`) reads `ctx.ss.getSheetByName('Business_Ledger')` and sets `settledBiz = 'BIZ-1'` (`row[iEmployer] = 'BIZ-1'`), while `employerNameById_(ctx, settledBiz)` (`utilities/workLines.js:99`) reads only `ctx.cache.getData('Business_Ledger')` and caches `{}` on `ctx._workLinesBizName`. `settledName` resolves to `''`, so the `[Adulthood]` line omits `' at Temescal Clinic'` even though the citizen was hired there. `buildSettleBizPool_` already fetches `Business_Ledger` and could return `nameById` from that same read (or `employerNameById_` could fall back to `ctx.ss`).

### 3. `workLineFits_` / `worksAtAll_` retiree-in-care and self-employed retiree gaps

- **`utilities/workLines.js:53-68` vs `phase05-citizens/citizenContextBuilder.js:81-83`**
  - **Input:** A retired citizen currently in hospital, recovery, or custody with a blank `EmployerBizId` — e.g. `workLineFits_('', 'Retired Nurse', 'hospitalized', 70)` (note `runConductEngine.js` admits `hospitalized` / `detained` rows via `conductCohortRow_`, and `applyGameNightMoments.js:609-630` admits living non-`GAME` fans).
  - **What breaks:** `workLineFits_` only checks `st === 'retired'` (`:59`), not `CareerStage === 'retired'` or a `Retired ` title when `status` is `'hospitalized'` / `'detained'`. It returns `true` (`roleType` is non-empty), offering coworker/shift/paycheck and workplace lines to a retiree in care. (In `generateCitizensEvents.js:3907`, `previousEveningPool_` keeps its own `iStageRet369` guard, while `:4023` `status !== "retired"` also lets a hospitalized retiree reach `occupationPoolFor_`.)
- **`utilities/workLines.js:65-68`**
  - **Input:** `worksAtAll_('SELF_EMPLOYED', 'Retired Plumber', 'Retired', 70)` in `runConductEngine.js:243` or `applyGameNightMoments.js:629`.
  - **What breaks:** `worksAtAll_` checks `employerClassOf_(employerBizId) === 'self' && st !== 'deceased'` without checking `st !== 'retired'`, returning `true` for a `Retired` row that still carries `SELF_EMPLOYED`, keeping `called in sick` / `expense report` / `at work` lines.
- **`utilities/workLines.js:60` (defensive)**
  - **Input:** `workLineFits_('', 'Line Cook', 'Active', '')`.
  - **What breaks:** `age !== null && age !== undefined && age < 18` evaluates `'' < 18` as `true`, returning `false` instead of treating blank as unknown. Current callers convert blank `BirthYear` to `null`, so no caller triggers this today.

### 4. Whitespace-only `ClockMode` fails every `clock` ECL condition

- **`phase05-citizens/generateCitizensEvents.js:3654, :4348`**
  - **Input:** A citizen row whose `ClockMode` cell is whitespace-only (e.g. `"   "`).
  - **What breaks:** `var mode = row[iClock] || "ENGINE";` (`:3654`) treats `"   "` as truthy, so `clock: String(mode).trim().toLowerCase()` (`:4348`) sets `condScopes.clock = ""` instead of `"engine"` (contrary to `loadEventContentLedger.js:100`: `a blank cell reads engine`). `evalContentConditions_` (`:1735`) treats `""` as missing data and fails every `clock` term (`clock=engine` and `clock!=game` both return `false`). (Line `:4023` `mode === "ENGINE"` also skips `"   "` or lowercase `"engine"`.)

### 5. Regex / R9 pool edge cases

- **`phase05-citizens/runCareerEngine.js:704` vs `utilities/workLines.js:39`**
  - **Input:** Self-employed (or blank-title) citizen in a `nightlife` neighborhood (`Jack London`, `Uptown`) in `runCareerEngine_`.
  - **What breaks:** `CAREER_TEXTURE_BY_CHARACTER_.nightlife` has `"noticed the district shifting toward its night shift"`, which matches `WORK_LIFE_LINE_RE_` (`night shift`). That cuts a district-atmosphere observation (`the district shifting toward its night shift`) rather than a personal shift line. *(Note: `CAREER_TEXTURE_BY_CHARACTER_.medical` at `:708` has `"noticed the shift-change rhythm around work"`, also a neighborhood observation, though `scripts/workLines.test.js:22` explicitly tests it as a work-life line.)*
- **`phase05-citizens/runConductEngine.js:147, :243-245` vs `utilities/workLines.js:46`**
  - **Input:** `SELF_EMPLOYED` citizen rolling `Transgression-Grave` in `runConductEngine_`.
  - **What breaks:** `"moved money out of an employer's accounts and covered the trail"` is matched by `WORKPLACE_LINE_RE_` (`employer's accounts`), not `WORK_LIFE_LINE_RE_`. Because `worksAtAll_('SELF_EMPLOYED', ...)` is `true`, `workLinePool_(gravePool, false, true)` keeps `"moved money out of an employer's accounts and covered the trail"` for a citizen with no employer.

### 6. Tests rely on source-text checks over execution for 5 of 6 callers

- **`scripts/workLines.test.js:72-89, :103-106`**
  - **Input:** Regression in any of `runCareerEngine.js`, `runConductEngine.js`, `applyGameNightMoments.js`, `generateCitizensEvents.js`, or `educationCareerEngine.js`.
  - **What breaks:** Only `runYouthEngine.js` (`pickYouthEvent_`) is tested end-to-end (`:92-101`). The other five callers are checked solely with `indexOf` / regex matches on source text, even though all five have existing VM/Function harnesses. That hid Finding 2 (`educationLoop.test.js:272-294` passes without `ctx.cache` because `workLines.test.js` never ran `settleAdulthood_`).
- **`scripts/employerCondition.test.js:91`**
  - **Input:** Regression in `generateCitizensEvents_` `condScopes.clock` or `mode` normalization.
  - **What breaks:** Asserts `gce.indexOf('clock: String(mode).trim().toLowerCase(),') > 0` by source text rather than running `generateCitizensEvents_` with a `clock!=game` ECL row and `GAME` / `ENGINE` / blank / whitespace `ClockMode` citizens.

---

## Claims & Scope Check

- **Claim 1 (RNG draw count unchanged):** **Verified by inspection.** Every caller cuts its pool via `workLinePool_` (pure, never empties a non-empty pool) or `noCoworkers` before its single `Math.floor(roll() * ...)` / `pickWeighted_` draw.
- **Claim 2 (kept citizens draw identically):** **Verified by inspection** for `runCareerEngine_`, `runConductEngine_`, `runYouthEngine_`, `applyGameNightMoments_`, and `generateCitizensEvents_` (`BIZ-` / `UNTRACKED` / titled blank-employer adults). Caveats: `settleAdulthood_` drops `' at <Name>'` without `ctx.cache` (Finding 2), and `generateCitizensEvents_:3907, :4023` intentionally still exclude `Retired` rows even with a `BIZ-` employer.
- **Claim 3 (no live row uses `clock` yet):** Repo `scripts/` grep shows 0 `clock=` / `clock!=` usages; live `Event_Content_Ledger` Sheet not read (read-only rule).
- **Merge `9cfa4358a` (`generateCitizensEvents.js` `CONTENT_ENTITY_SLOTS` / `employerNameOf_`):** Clean; `EMPLOYER: 1` sits alongside the engine.387 night slots (`:1589`), `contentSlotsFillable_` gates on `employerNameOf_(scopes.employer)` (`:1789`), and `composeContentLine_` binds `EMPLOYER` (`:4797`).
- **`runCareerEngine.js` column & `CareerState` log (`R8`):** Passes `RoleType` (`iRoleW380`, `:995, :1636`), not `TierRole`. `LifeHistory` cell retains `|employer=` size class (`:1662`), `LifeHistory_Log` `CareerState` row writes `employerOfRecordLabel_` (`:1699`); repo `CareerState` readers on `LifeHistory_Log` skip it or don't parse `employer=`.
- **Youth `hasJob` (`R4`):** `getNamedYouth_` sets `hasJob` via `hasJobOfRecord_` (`runYouthEngine.js:739`); `getGenericYouth_` is unused archaeology (`:424`), and `generateYouthEventForCitizen_` passes `youth.hasJob === true` (`:789`), defaulting generic/omitted objects to `false`.
