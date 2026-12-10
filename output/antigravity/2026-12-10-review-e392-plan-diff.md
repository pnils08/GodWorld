# agy review — engine.392 fame moves refresh trend and tier (plan + diff)

- **Date:** 2026-12-10
- **Scope:** Plan `docs/plans/2026-12-10-fame-moves-refresh-trend-and-tier.md`; diff in worktree `/root/GodWorld-e392`, branch `e392`, commit `9f8f9df1d` (6 files, +62 / −15).
- **Wiring card:** `output/agent_engine-wiring_2026-12-10T08-07-42.md` (`flushCulturalFame_`, Haiku 5.5, 128/128 engine phase files opened; no collision; both entry points `godWorldEngine2.js:850` / `:2579` precede `Phase10-ExecuteIntents` `:975` / `:2684`; manual operator direct path `processAdvancementIntake.js:233` on `SHEETS_MANIFEST.md:203`).
- **Verdict:** **SHIP-WITH-FIXES**

The engine change in `phase07-evening-media/culturalLedger.js` is clean and sound — no engine bug found across attack points 1–4. Two concrete test gaps (F1, F2) and one bench-script guard (F3) should be folded before Task 5 / PROD push.

---

## Findings

### F1 (Medium) — No unit test exercises `acc.iMedia >= 5` on the no-sighting branch
- **Pointer:** `phase07-evening-media/culturalLedger.js:318` vs `scripts/engine391WhoTheNightSees.test.js:248,267` and `scripts/sportsWeekCity.test.js:869,1017`
- **Failure / breaking mutation:** On the no-sighting branch, `culturalFameDerived_` reads `acc.iMedia >= 0 ? (Number(src[acc.iMedia]) || 0) : 0`. Every unsighted moved row in both test suites has `MediaCount = 3` — below `cityTierFor_`'s first MediaCount threshold (`mc >= 5`, `phase03-population/updateCityTier.js:21`) and below `trendTrajectoryFor_`'s thresholds (`mc >= 10 / 15 / 20`, `phase07-evening-media/updateTrendTrajectory.js:31-35`). Replacing the no-sighting branch at `culturalLedger.js:318` with hardcoded `0` still passes all 242 unit assertions across the three suites, while breaking live high-MediaCount rows:
  - **Input:** unsighted fade `FameScore 16 → 15`, `MediaCount = 25`, `MediaSpread = 12` (Marin Tao's C120 shape, plan D6).
  - **Wrong output if `acc.iMedia` is dropped:** `trend = 'cooling'`, `tier = 'National'` instead of `trend = 'established'`, `tier = 'Global'`.
- **Fix:** Add one unsighted moved unit case with `MediaCount >= 20` (e.g., `16 → 15`, `MediaCount 25`, `MediaSpread 12` → `established` / `Global`) so breaking `acc.iMedia` fails the suite.

### F2 (Medium) — Plan Task 2(a) / Acceptance 5 omitted: no end-to-end `flushCulturalFame_` → `recordMediaLedger_` test for an unsighted moved row
- **Pointer:** `docs/plans/2026-12-10-fame-moves-refresh-trend-and-tier.md:129,142` vs `scripts/engine391WhoTheNightSees.test.js:278-299`
- **Failure:** Plan Task 2(a) commits to *"Extend §6 so an unsighted moved row in `mediaIntake` carries its derived pair"*, and Acceptance 5 cites unit + bench ("where a name is present"). Commit `9f8f9df1d` did not touch §6; the existing test at `engine391WhoTheNightSees.test.js:288` mocks `_culturalFame.rows[2]` by hand with `sightings: 1` and a pre-populated `derived` object rather than running `flushCulturalFame_` on an unsighted moved row. Because Plan D4 (`:98`) notes that the no-plants bench had 0 unsighted moved names in `Media_Ledger` at C120, Acceptance 5 currently has no end-to-end test proving an unsighted moved row's `e.derived` reaches `recordMediaLedger_` (and that an unmoved row falls back to the pre-Cycle sheet values).
- **Fix:** Add a §6 case in `engine391WhoTheNightSees.test.js` that runs `culturalFameAddScandal_` (or fade/paper) + `flushCulturalFame_` (no sighting) + `recordMediaLedger_` on the same `ctx`, asserting the appended `Media_Ledger` row carries the flushed score, trend, spread, and tier.

### F3 (Low) — Task 5 `accept-g58.js` prediction-set rule needs an `a-pre` membership guard; no-plants bench coverage limit
- **Pointer:** `docs/plans/2026-12-10-fame-moves-refresh-trend-and-tier.md:132`
- **Failure:**
  1. The prediction set is specified as *"rows with LastSeenCycle ≠ N and FameScore post ≠ pre"*. If `accept-g58.js` iterates `a-post` without restricting to rows already present in `a-pre` (keyed by CUL-ID / row number), a `roster` CREATE appended in Cycle N (`LastSeenCycle = '' ≠ N`, `FameScore = 25 ≠ undefined`) will false-positive into the prediction set and fail the `derivedUnsighted` count check (pending CREATEs are not in `acc.rows` and are intentionally excluded by D5/N2).
  2. With no plants, if Cycle C<N> only has fade moves (as in C120 arm b: 11/11 fade, 0 paper/floor/scandal, 0 unsighted `Media_Ledger` rows), a broken build gated on `e.decay < 0` instead of `fin !== e.base` would pass Task 5 completely. That is acceptable **only** because unit tests cover paper, floor, scandal, and (once F2 is folded) `Media_Ledger` — record explicitly in Task 5's report which move causes actually appeared in C<N>.
- **Fix:** Pin in Task 5 / `accept-g58.js` that the prediction set is computed strictly over rows present in `a-pre`, and log the breakdown of move causes present in C<N>.

### F4 (Low) — Plan prose inaccuracies vs code and commit
- **Pointer:** `docs/plans/2026-12-10-fame-moves-refresh-trend-and-tier.md:90,111,129`
- **Items:**
  1. **D3 (`:90`)** lists `clamp at 100 (99 + 5)` as an example of `fin === e.base` (not moved). `99 + 5` clamps to `100 !== 99`, which **is** a move (and refreshes `CityTier` in the manual-run test at `sportsWeekCity.test.js:1017`). Only `100 + 5` (correctly used in `sportsWeekCity.test.js:875,879`) is a clamped no-change.
  2. **D6 (`:111`)** says `integrateCelebrities.js` gates on `Iconic/National`, echoing the stale header comment at `scripts/integrateCelebrities.js:15`; the live code at `:33` gates on `['Iconic', 'National', 'Global']`.
  3. **Task 2(b)/(c) (`:129`)**: Task 2(b) promised the failure-path check (`sportsWeekCity.test.js:981`) would assert both `row 3 derived cells` and `row 3 owed 100 (was 99)`; `:981` still checks only the latter. Task 2(c) stated `tierLadderState.test.js` would be unchanged; the commit rightly added the 3 pure helper files (`:21-22`) because `culturalFameDerived_` calls them unconditionally before checking `acc.iTrend >= 0` / `acc.iTier >= 0`.

---

## Attack-Point Verification Matrix

1. **Flush gate `e.help || fin !== e.base` (`phase07-evening-media/culturalLedger.js:266`) — VERIFIED.**
   - *Cannot refresh an unmoved unsighted row:* `e.base` is read once from `acc.data` (`:183`); `culturalFameFinal_` applies all terms + floor + clamp 0..100 (`:191-195`). Net-zero, floor-already-met, clamp at 0 (`0 - 2 → 0`), clamp at 100 (`100 + 5 → 100`), and roster-only calls all yield `fin === e.base` with `!e.help`, so the gate is false. Pending CREATEs live in `acc.pending` (`:845`), never `acc.rows`. Dynasty/institution rows are excluded from `culturalTargetIdxByPop_` (`:147-148`) and only enter `acc.rows` via `decayCulturalFame_` (`:370-377`) when they actually fade (`fin = e.base - 1 !== e.base`), matching D5.
   - *Cannot miss a moved existing row:* Grepped all `culturalFame*`, `registerCulturalEntity_`, `decayCulturalFame_`, `flushCulturalFame_`, and `Cultural_Ledger` references across `phase*/`, `utilities/`, `lib/`. Every fame writer runs before `Phase7-FameFlush` at both entry points in `godWorldEngine2.js`: `Phase5-Advancement` (`:771`/`:2502`) → `Phase7-Famous` (`:844`/`:2573`) → `Phase7-Scandal` (`:847`/`:2576`) → `Phase7-FameFlush` (`:850`/`:2579`) → `Phase10-MediaLedger` (`:954`/`:2673`) → `Phase10-ExecuteIntents` (`:975`/`:2684`) → `Phase11-MediaIntake` (`:985`/`:2691`). No fame writer runs after the flush.
2. **`culturalFameDerived_` no-sighting branch (`culturalLedger.js:315-335`) — VERIFIED.**
   - Grepped `MediaCount` across `phase*/`, `utilities/`, `lib/`: the only writers to existing rows are `sightExisting_` (`:654-666`), always paired with `helpExisting_` (`:693`, `:773`). No path moves `MediaCount` on an existing row without setting `e.help`.
   - `source = ''` → `mediaSpreadAfter_(spreadPrev, '')` returns `spreadPrev` (`updateMediaSpread.js:12`), so `spread !== spreadPrev` (`:327`) is false and `!src[acc.iFirstRef] && source ...` (`:329`) is false — neither `MediaSpread` nor `FirstRefSource` is written.
   - `e.base` is the pre-Cycle (or pre-manual-run) committed `FameScore` on every path, so `fin - e.base` is the exact net move.
   - `spreadPrev = 0` (e.g., a fading dynasty row) passes `spread || 1` to `trendTrajectoryFor_` / `cityTierFor_` while holding `MediaSpread = 0` on the sheet (`0 !== 0` false).
3. **`recordMediaLedger_` (Phase 10) and `logCulturalMention_` (Phase 11) — VERIFIED (code); GAP IN UNIT TEST (F2).**
   - `phase10-persistence/recordMediaLedger.js:103-108` reads `famRow.derived` when present (now set for moved unsighted rows too) and falls back to `culVals` (pre-Cycle sheet values) when `famRow` is absent or `famRow.derived` is unset (unmoved rows).
   - `phase07-evening-media/mediaRoomIntake.js:701-727` (`logCulturalMention_`) runs at Phase 11 after `Phase10-ExecuteIntents`, reading the refreshed cells from the sheet.
4. **Manual operator path & Cultural_Ledger readers — VERIFIED.**
   - `processAdvancementIntake.js:205-238` (`runAdvancementIntakeManual`, `ctx.manualRun = true`) calls `flushCulturalFame_(ctx)` → `directSheet = culturalLedgerSheetDirect_(ctx)` → direct `setValue` of `TrendTrajectory` / `CityTier` (when changed) and `FameScore` on moved rows, matching the updated `docs/engine/SHEETS_MANIFEST.md:203` (§9) and `:53`.
   - Checked `scripts/integrateCelebrities.js:32-33,220-240,282`: a tier drop moves rows cleanly into `rejected` (`reason: 'tier (...)'`); no crash or corruption.
   - Checked `buildTrendsSlice.js:76`, `buildArtsSlice.js:53`, `buildCulturalCards.js:576-579`, `buildCitizenCards.js:920`, `workerWake.js:541`, `worldViewCheck.js:659`: all pass through / format the string values without gating or branching on `TrendTrajectory` or `CityTier`.
5. **Unit tests — VERIFIED (ran in `/root/GodWorld-e392`), WITH GAPS F1 & F2.**
   - Ran `node scripts/sportsWeekCity.test.js` (140 passed, 0 failed), `node scripts/engine391WhoTheNightSees.test.js` (50 passed, 0 failed), `node scripts/tierLadderState.test.js` (52/52 passed).
   - Ran `engine391WhoTheNightSees.test.js` and `sportsWeekCity.test.js` in-memory against `git show main:phase07-evening-media/culturalLedger.js`: all 3 positive engine.392 pins fail on `main`'s code (`engine391WhoTheNightSees.test.js:267`, `sportsWeekCity.test.js:869`, `sportsWeekCity.test.js:1017`).
   - Changed assertion at `sportsWeekCity.test.js:918-920` (roster-only check): **STRONGER**, not weaker. The previous assertion (`o.cul.v[2][C('TrendTrajectory') - 1] === 'stable'`) read the fake sheet array, which cell intents never mutate — it was vacuous after engine.391. Checking `!updatesOf(o.ctx).some(...)` across all 4 derived columns actually verifies the intent queue.
   - Changed spy at `sportsWeekCity.test.js:590`: null-safe guard only (`e.help ? e.help.accum.mediaCount : 'unsighted'`), no assertion weakened.
6. **Task 5 bench shape — PARTIAL (see F3).**
   - Two-arm `a-post` vs `b-post` diff with transcribed rules in `accept-g58.js` and `derivedUnsighted` count check is sound once `a-pre` membership is enforced (F3), with the caveat that a no-plants Cycle may only exercise fade moves on the bench.

---

## Unverified
- Full repo test sweep (`scripts/*.test.js` + `phase*/*.test.js` beyond the three fame suites) was not run in this review.
- Sandbox bench (Task 5) and live Cycle read (Task 7) have not been run yet.
