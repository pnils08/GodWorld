# Re-review — engine.380 Task 4 fold (`0077bde70` in `/root/GodWorld-e380`)

**Verdict: SHIP-WITH-FIXES**

Read-only inspection of commit `0077bde70` (`e380`) against `output/antigravity/2026-12-09-review-e380-task4-diff.md` (no scripts, sheet reads, tests, or network run).

---

## Prior Findings (1–6)

1. **Finding 1 (Harnesses missing `utilities/workLines.js` & `retiredNoCoworkers.test.js` regex): FIXED** (latent harness gap remains)
   - `scripts/testNeighborhoodLoop.js:86`: loads `'../utilities/workLines.js'` in `SCOPE_SRC`.
   - `scripts/coverageReport.js:56-57`: prepends `'../utilities/workLines.js'` in `loadEngine`.
   - `scripts/retiredNoCoworkers.test.js:32`: regex updated to accept the optional `!workLineFits_(` third arm.
   - *(Latent)* `scripts/retirementEventPath.test.js:18-22` still omits `utilities/workLines.js` (still passes only while `ctx.rng` stays `() => 0.6`).

2. **Finding 2 (`[Adulthood]` employer name reading `ctx.cache` instead of `ctx.ss`): FIXED**
   - `phase05-citizens/educationCareerEngine.js:810, 813, 820, 832, 846, 1375`: `buildSettleBizPool_` collects `nameById` from the same `ctx.ss.getSheetByName('Business_Ledger')` read (`Name` column), and `settleAdulthood_` reads `bizPool.nameById[settledBiz]`.

3. **Finding 3 (`workLineFits_` / `worksAtAll_` retiree-in-care, self-employed retiree, blank-age gaps): FIXED-WITH-NEW-ISSUE**
   - `utilities/workLines.js:56-59, 68, 76-77`: `retiredLife_(roleType, status)` and the `!retiredLife_` guard in `worksAtAll_` handle hospitalized/detained retirees and `SELF_EMPLOYED` retirees, **but** `retiredLife_` applies its title regex regardless of `status` (see New Defect 1).
   - `utilities/workLines.js:69`: `typeof age === 'number' && isFinite(age) && age < 18` handles blank/`NaN` age as unknown.

4. **Finding 4 (Whitespace-only `ClockMode` in ECL `clock` condition): FIXED-WITH-NEW-ISSUE**
   - `phase05-citizens/generateCitizensEvents.js:4348`: `clock: String(mode).trim().toLowerCase() || "engine"` fixes `condScopes.clock` for `"   "` and mixed-case values, **but** `:3654` (`var mode = row[iClock] || "ENGINE";`) is unchanged, leaving `:4023` and `:4211, :4215` broken for whitespace/lowercase `ClockMode` (see New Defect 4).

5. **Finding 5 (Regex / R9 pool edge cases): FIXED-WITH-NEW-ISSUE**
   - `utilities/workLines.js:40`: removes `shift-change`, adds `(?!-)`, and removes `night` so `runCareerEngine.js:704, 708` neighborhood lines stay out of `WORK_LIFE_LINE_RE_`, **but** removing `night` also prevents matching `"a/the night shift"` (see New Defect 2).
   - `utilities/workLines.js:40, 47`: moves `employer'?s accounts` from `WORKPLACE_LINE_RE_` to `WORK_LIFE_LINE_RE_`, cutting it for `SELF_EMPLOYED` in `runConductEngine.js:147, 243-245` (minor side effects noted in New Defect 2).

6. **Finding 6 (Source-text checks instead of execution): PARTIALLY FIXED**
   - `scripts/educationLoop.test.js:296` (cross-referenced at `scripts/workLines.test.js:113`): **FIXED** — runs `settleAdulthood_` end-to-end without `ctx.cache` and asserts `at Temescal Clinic`.
   - `scripts/employerCondition.test.js:91-95`: **NOT FIXED** — lifts only `:4348`'s expression via regex and calls `eval(clockExpr)` in isolation rather than running `generateCitizensEvents_`, missing the `:3654` / `:4023` mismatch.
   - *(Not owed per brief)* `scripts/workLines.test.js:79-86` leaves `runCareerEngine.js:1636-1638`, `runConductEngine.js:242-245`, and `applyGameNightMoments.js:629` on source-text checks plus pure helper unit tests. Because those three callers assemble `age`, `roleType`, `employerBizId`, and `status` inline before calling `workLineFits_`/`worksAtAll_`, an inline column/fallback typo there (like `cRole = ... : 'job'` vs `''`) would not be caught by `workLines.test.js`, though the pure helpers themselves are covered.

---

## New Defects Introduced by the Fold

1. **`retiredLife_` misclassifies active working titles starting with `Ex-` (and civic `Former <Title>`)**
   - `utilities/workLines.js:56-59` vs `utilities/citizenDerivation.js:101`, `phase05-citizens/processAdvancementIntake.js:92`, `data/role_mapping.json:102`
   - **Input → wrong output:** An `Active` citizen whose canonical title is `'Ex-Offender Reentry Counselor'` with blank `EmployerBizId` (`workLineFits_('', 'Ex-Offender Reentry Counselor', 'Active', 35)`) or `SELF_EMPLOYED` (`worksAtAll_('SELF_EMPLOYED', 'Ex-Offender Reentry Counselor', 'Active', 35)`) matches `/^\s*(?:retired|former|ex-)/i` because `retiredLife_` does not exclude active status (`citizenContextBuilder.js:81` gates non-`Status=Retired` checks on `statusNorm !== "" && statusNorm !== "active"`). Both return `false`, dropping work-life and workplace lines for an active worker. (A civic-demoted `Active` citizen holding `'Former <Title>'` via `phase05-citizens/updateCivicApprovalRatings.js:1552` is treated the same way, whereas `phase05-citizens/applyGameNightMoments.js:298, 337` intentionally uses `'Former ' + role` with `Status = Active` to drop baseball shift lines.)

2. **`(?!-)` lookahead, dropped `night`, and moved `employer'?s accounts`**
   - `utilities/workLines.js:40, 47`
   - **Lookahead `(?!-)`:** Placed before `\b` on `shifts?`, `(?!-)` cleanly blocks hyphenated compounds (`the shift-change rhythm around work` at `runCareerEngine.js:708`, `shift-cut` at `generateCitizensEvents.js:2839`); no hyphenated personal shift line exists in the pools.
   - **Dropped `night` (new latent gap):** Removing `night` from `(?:late|early|...|one)\s+shifts?(?!-)` excludes `"the district shifting toward its night shift"`, but also causes any personal `"a night shift"` / `"the night shift"` / `"before night shift"` line to return `false` from `isWorkLifeLine_` (because `night` sits between the article and `shift`). No current pool line uses `"a/the night shift"`, so latent for future or ECL lines.
   - **Moved `employer'?s accounts`:** Moving `employer'?s accounts` from `WORKPLACE_LINE_RE_` (`:47`) to `WORK_LIFE_LINE_RE_` (`:40`) fixes `SELF_EMPLOYED` in `runConductEngine.js`. No defect on current callers; however, `isWorkplaceLine_` (`:47`) no longer matches it if `workLinePool_(pool, true, false)` is ever called on a conduct-style pool, and comments at `utilities/workLines.js:16` and `phase05-citizens/runConductEngine.js:239` still list `"an employer's accounts"` under R9 / `WORKPLACE_LINE_RE_`.

3. **`nameById` in `buildSettleBizPool_`: no new defect found**
   - `phase05-citizens/educationCareerEngine.js:810, 813, 820, 832, 846, 1375`: reads `Name` in the same `Business_Ledger` scan, keys `nameById` by the exact trimmed `BIZ_ID` pushed into `pools`/`catById`, and falls back safely to `''` when `Name` or `nameById` is absent.

4. **Clock fallback splits `ClockMode` semantics inside `generateCitizensEvents_`**
   - `phase05-citizens/generateCitizensEvents.js:3654, 4023, 4211, 4215, 4348`
   - **Input → wrong output:** A citizen row with whitespace-only `ClockMode` (`"   "`) or non-uppercase `"engine"` / `" Engine "` gets `condScopes.clock = "engine"` at `:4348`, yet `:3654` leaves `mode = "   "` / `"engine"`, so `:4023` (`mode === "ENGINE"`) skips the occupation work-texture pool and `:4211, :4215` (`!isNamed && mode === "ENGINE"`) skip the GC surface pool.
