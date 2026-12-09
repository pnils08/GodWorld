# Adversarial Review — engine.369 Cut 1 diff (`main..e369-cut1`)

**Target:** `git diff main..e369-cut1` (head `3673e87c5`, engine edits at `ca56aff33`)
**Plan:** `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` Task 1
**Bench:** `output/engine-sheet/2026-12-08-e369-cut1-bench/RESULTS.md`, `commutePredict.json`

**Verdict: SHIP-WITH-FIXES**

---

## 1. Engine edits & edge cases

1. **Missing `.trim()` on `Status` in two of the three code edits**
   - `phase02-world-state/commuteFlowEngine.js:159`: `st = String(row[iStatus] || '').toLowerCase();`
   - `phase05-citizens/educationCareerEngine.js:607`: `var status = (row[iStatus] || 'active').toString().toLowerCase();`
   - **Input → failure:** `Status = "Retired "` or `" retired"`. `st === 'retired'` and `status === 'retired'` both evaluate `false`. The retiree still commutes across town to their leftover `BIZ-` / counts `offLedger`, gets stamped `CareerMobility = 'stagnant'`, and rolls `rng() < 0.005` for `CAREER_STAGNATION`. (Compare `phase05-citizens/generateCitizensEvents.js:3450`, which calls `.trim().toLowerCase()`.)

2. **Hospitalized or detained retirees fall through all three cuts**
   - A `Retired` citizen can be admitted with `Status = 'hospitalized'` / `'serious-condition'` / `'injured'` (`phase04-events/generationalEventsEngine.js:686-747`) or arrested to `Status = 'detained'` (`phase04-events/chaosCarsEngine.js:800-806`, with `PriorStatus = 'Retired'` per `phase05-citizens/judicialLifecycle.js:599-601`).
   - **Input → failure:**
     - `phase02-world-state/commuteFlowEngine.js:159-168`: `st` is `'hospitalized'` or `'detained'`, so `st === 'retired'` is `false` and their old `BIZ-` key still resolves a commute into their former employer's hood.
     - `phase05-citizens/educationCareerEngine.js:612`: `status === 'retired'` is `false`, so `detectCareerMobility_` still stamps `'stagnant'` and rolls `rng() < 0.005` against their old job. (Plan N7 holds hospitalized retirees to Task 2 via `CareerStage === 'retired'` + non-Active; detained retirees are the same case.)
     - `phase05-citizens/generateCitizensEvents.js:3692`: `status === "retired"` is `false`, so on a `vol >= 7` night a hospitalized/detained retiree still gets `"overheard coworkers talking about last night's scene"`.

3. **Blank `Status`, `GAME`-clock rows, and `SELF_EMPLOYED` / `UNTRACKED` / blank employer keys**
   - **Blank `Status`:** `commuteFlowEngine.js:159` → `''`; `educationCareerEngine.js:607` → `'active'`; `generateCitizensEvents.js:3450` → `''`. Treated as active/non-retired (existing contract).
   - **`GAME`-clock rows:** `commuteFlowEngine.js` and `educationCareerEngine.js:604-648` do not read `ClockMode` (a `Retired` `GAME` row would be treated like any `Retired` row; on C119 `counts.json`, all 39 Retired rows are `ENGINE`). `generateCitizensEvents.js:3469-3470` admits Tier 1–4 `GAME` rows and passes `status === "retired"`. `phase05-citizens/generationalWealthEngine.js:617-618` skips `isSportsLayerRow_` before `:625, :632`, and the comment edit at `:615-616` accurately describes `:625, :632` (`Status 'retired'` tested, `CareerStage` not read).
   - **Retired + `SELF_EMPLOYED` / blank / `UNTRACKED`:** `commuteFlowEngine.js:168-174` leaves `SELF_EMPLOYED` and blank-key retirees unchanged (already landed on diagonal `work = home`, `stats.noEmployer++`, `stats.sameHood++`), and moves `UNTRACKED` retirees (4 on C119) out of `unresolved`/`offLedger` onto the diagonal (`resolved++`, `noEmployer++`, `sameHood++`, `S.commuteInbound[home]++`).

4. **Downstream readers of `S.commuteFlowStats`, `S.commuteInbound`, `S.commuteFlows`**
   - Because `commuteFlowEngine.js:168` sets `emp = ''` instead of skipping Retired rows at `:160`, all 39 retirees remain in `stats.citizens` (`1085`), `stats.resolved` (`830 → 843`), `stats.noEmployer` (`355 → 384`, mixing +25 `BIZ-` and +4 `UNTRACKED` retirees into the unemployed/self-employed bucket), `stats.sameHood` (`450 → 476`), `S.commuteFlows[home][home]`, and `S.commuteInbound[home]` (`+26` across residential hoods; `-13` at former cross-hood employer hoods).
   - `phase02-world-state/applyCityDynamics.js:1565-1571`: `dayLift = Math.min(1, inWorkers / 40)` reads `S.commuteInbound[cHood]` (which includes the diagonal), shifting up to +12% retail / +8% traffic lift from former employer hoods to retirees' home hoods (feeding Phase 4/5 event chances).
   - `phase02-world-state/updateTransitMetrics.js:247-272`: `sumK` rises `830 → 843`, shifting `k(h) = inbound[h] / sumK` toward residential hoods. At `:581`, `commuteOriginsFor_(S, directHoods[dh], 3)` skips `origins[i] === hood`, so removing 13 cross-hood retirees can drop a border origin hood below the 3-worker threshold for station-disruption `affectedHoods`.

---

## 2. Random stream (`detectCareerMobility_`)

- `phase05-citizens/educationCareerEngine.js:171, 631`: `detectCareerMobility_` shares `ctx.rng` via `safeRand_(ctx)`. Skipping `status === 'retired'` at `:612` removes 1 `rng()` draw per Retired row holding `^BIZ-` with `cyclesSincePromotion >= 40` (up to 25 draws on C119).
- **Later draws that move from the same seed:**
  1. Remaining `Active` `^BIZ-` rows (`cyclesSincePromotion >= 40`) later in `rows` within `detectCareerMobility_` (`educationCareerEngine.js:631`).
  2. `settleAdulthood_` (`educationCareerEngine.js:222, 1251-1341`: score jitter, dropout roll, `settleField_`, fallback role, income, employer).
  3. Downstream `ctx.rng` / `safeRand_(ctx)` phases in `phase01-config/godWorldEngine2.js:773-921`: `Phase5-MigrationTracking` (`migrationTrackingEngine.js:629`), `Phase6-EconomicRipple` (`economicRippleEngine.js:185`), `Phase6-Migration` (`applyMigrationDrift.js:128`), `Phase6-Textures` (`textureTriggers.js:49`), `Phase7-CityEvents` (`buildCityEvents.js:46`), `Phase7-Nightlife` (`buildNightLife.js:47`), `Phase7-Sports` (`sportsStreaming.js:29`), `Phase7-Food` (`buildEveningFood.js:37`), `Phase7-Famous` (`buildEveningFamous.js:108`), `Phase7-EveningMedia` (`buildEveningMedia.js:40`), `Phase7-ContractSeeds` (`buildContractSeeds.js:677,707`), `Phase8-V3Integration` (`mediaFeedbackEngine.js:1256`), `Phase10-RecordEventsV3` (`recordWorldEventsv3.js:72`). (`Phase5-Trajectory` uses no `rng`.)
- **Assertions:** No test in `scripts/*.test.js` or `phase*/*.test.js` asserts on `detectCareerMobility_` draw counts or downstream seeded outcomes (`scripts/educationLoop.test.js:161-174` calls `processEducationCareer_` only for minor school stages and calls `settleAdulthood_` directly).

---

## 3. The three tests

1. **`scripts/retiredCareerMobility.test.js:18-22` — confounded `Status` vs `CareerStage`:**
   - `POP-R` has BOTH `Status: 'Retired'` AND `CareerStage: 'retired'`, while `POP-A`, `POP-H`, `POP-D` all have `CareerStage: 'senior'`. All 6 checks pass even if `detectCareerMobility_` checked `careerStage === 'retired'` instead of `status === 'retired'` (which would falsely skip the ~65 live `Active` rows carrying stale `CareerStage = 'retired'`). Checks on `POP-A`, `POP-H`, `POP-D` also pass on `main`.
2. **`scripts/retiredNoCoworkers.test.js:9-13, 25, 28` — naive brace lift & source-text caller check:**
   - The brace-matching loop (`:11-12`) does not skip string literals, comments, or regex literals. On today's `previousEveningPool_` (`generateCitizensEvents.js:2094-2264`) there are no `{` or `}` inside comments/strings/regexes, so it slices the exact function today; any future `{` or `}` in a string/comment/regex inside `previousEveningPool_` will silently truncate `fnSrc` or overrun into `neighborhoodStatePool_` (`:2275`).
   - Check 5 (`:28`, `/previousEveningPool_\([^;]*citizenHood, status === "retired"\);/.test(src)`) is a source-text-only check on the caller: it never executes `generateCitizensEvents_`, and `[^;]*` would still pass if the call were commented out or if `status` broke upstream. Check 2 (`:25`, `worker.includes(LINE)`) passes on `main`.
3. **`scripts/commuteFlowEngine.test.js:95`:**
   - `POP-20` (Active control) passes on `main` (`POP-21..23` fail on `main`). No case covers whitespace/lowercase `Status`, hospitalized/detained retirees, or `SELF_EMPLOYED`/blank-key retirees.

---

## 4. The proof

- **Bench commute match (verified):** `RESULTS.md:139` (`843/1085` resolved, `367` cross-hood, `476` local, `242` unresolved: `172` city-wide/non-hood, `70` off-ledger) matches `commutePredict.json`'s `candidate` prediction (`843 / 367 / 242`) and rules out stage 104 (`830 / 380 / 255`).
- **Stagnation skip & coworker line:** Proven offline only (`retiredCareerMobility.test.js`, `retiredNoCoworkers.test.js`). `RESULTS.md:47-66` correctly reports that the single C120 bench fire did not discriminate on either (`CareerMobility` already `stagnant` ×39; 0.125 hooks / ~0.3 coworker lines expected on stage 104).
- **Claims in plan Task 1 (`docs/plans/2026-12-08-retirement-is-a-whole-life-change.md:82`) not shown:**
  1. **"the count of settlement outcomes that differ from the same seed without the cut"** is NOT shown anywhere (`RESULTS.md:75-96` explicitly flags its side-by-side comparison as uncontrolled). Moreover, `output/engine-sheet/2026-12-08-e369-cut1-bench/check.js:95` searches `LifeHistory_Log` for `/settlement/i`, whereas `settleAdulthood_` writes `[Adulthood]` (`educationCareerEngine.js:1364`), so `check.js` would report `0` even when settlements fire.
  2. **"0 commute rows for a Retired POPID"** does not match the implementation: `commuteFlowEngine.js:168-174` emits 0 *cross-hood* rows for Retired POPIDs, while still counting all 39 Retired rows on the diagonal (`S.commuteFlows[home][home]` and `S.commuteInbound[home]`).

---

## Fixes before landing

1. Add `.trim()` at `phase02-world-state/commuteFlowEngine.js:159` and `phase05-citizens/educationCareerEngine.js:607`.
2. In `scripts/retiredCareerMobility.test.js`, add an `Active` row with `CareerStage: 'retired'` (must NOT be skipped) and a `Retired` row with `CareerStage: 'senior'` (must be skipped) so `Status` vs `CareerStage` is un-confounded.
3. Either run the offline same-seed `processEducationCareer_` / settlement comparison (and fix `/\[Adulthood\]/` in `check.js:95`) or update Plan Task 1 (`docs/plans/2026-12-08-retirement-is-a-whole-life-change.md:82`) to match what was actually verified (`0 cross-hood commute rows`, stream shift shown offline/stated without a controlled bench settlement count).
