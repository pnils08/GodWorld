# agy diff review — engine.413 Leg 3 Part A: age steps inside the teen band (2026-12-18)

Target: `git show 6589b10a3` (`phase05-citizens/runYouthEngine.js`, `scripts/engine413Leg3.test.js`, `scripts/workLines.test.js`) against `docs/for-claude-review/2026-12-18-es-brief-agy-e413-leg3a-diff.md` and `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 3" Part A.
Wiring card: `output/agent_engine-wiring_2026-12-19T01-32-32.md` (`runYouthEngine_`, `anthropic/claude-haiku-5.5`, 132/132 phase files opened).

**Verdict: SHIP-WITH-FIXES**

Read-only checks run before writing:
- `node --check phase05-citizens/runYouthEngine.js && node --check scripts/engine413Leg3.test.js && node --check scripts/workLines.test.js`: exit 0.
- `node scripts/engine413Leg3.test.js`: 24 passed, 0 failed.
- `node scripts/workLines.test.js`: 102 assertions passed.
- `node scripts/educationLoop.test.js`: 172/172 passed.
- `node scripts/educationTextureSign.test.js`: 837 assertions passed.
- `node scripts/engine409WorkLinesForWorkers.test.js`: 23 passed, 0 failed.
- `output/engine-sheet/2026-12-18-e413-leg3-bench/RESULTS-read.txt` is not present (`snaps/` is empty at review time), so the bench kit was reviewed from `read.js` and `run.sh`.

---

## Findings

### 1. Dead `pool === whole` re-strip guard in `youthPoolFor_` (`phase05-citizens/runYouthEngine.js:334-342`)
- **Mechanism:** `youthPoolFor_` saves `var whole = pool;` (`:334`), calls `pool = workLinePool_(pool, hasJob === true);` (`:335`), and then for `hasJob !== true` runs `var noJob409 = pool.filter(function (t) { return !/\bcampus job\b|\bon the clock\b/i.test(String(t)); }); if (noJob409.length) pool = noJob409;` (`:338`). When `workLinePool_` empties a pool of `isWorkLifeLine_` strings, `utilities/workLines.js:121` returns `whole` (`pool` by reference). Immediately afterward, `:338` calls `pool.filter(...)`, which allocates a **new Array instance** whenever `noJob409.length > 0`, reassigning `pool = noJob409`. Consequently, `pool === whole` on `:341` evaluates to `false` for every all-work pool that does not also match `campus job` / `on the clock` on every line.
- **Concrete failure (`input -> wrong output`):** None of the existing `YOUTH_TEXTURE_POOLS` pools are 100% `isWorkLifeLine_` today (`teen.clubs` has 1/6 and `teen.coming_of_age` has 1/5), so this is latent under current pools. However, on any pool consisting solely of `isWorkLifeLine_` entries (the exact condition `:340-341` was written to guard), `youthPoolFor_(type, 16, false, true)` -> `workLinePool_` hands back `whole`, `:338` copies it into `noJob409` (`pool !== whole`), `:341` does not run, and a jobless teen draws a first-job line instead of falling back to `academic`.

### 2. `scripts/engine413Leg3.test.js` does not execute `runYouthEngine_` or `generateYouthEventForCitizen_` (`scripts/engine413Leg3.test.js:11-12, 70`; `phase05-citizens/runYouthEngine.js:506, 548, 566-567, 826-828`)
- **Mechanism:** `engine413Leg3.test.js:11-12` exports only `pickYouthEvent_`, `youthPoolFor_`, `youthTypeForAge_`, `YOUTH_TEXTURE_POOLS`, `YOUTH_LINE_MIN_AGE`, `YOUTH_TYPE_ORDER`, and `isWorkLifeLine_`. Caller wiring in `O6` (`:70`) is a regex over source text (`(src.match(/ctx\.config\.youthTextureOnlyOn\) === 1/g) || []).length === 2`). Neither caller (`runYouthEngine_` texture pass `:548, 566-567`, nor `runYouthEngine_` event layer `:506` -> `generateYouthEventForCitizen_` `:826-828`) is executed under `youthTextureOnlyOn = 1` or `0`/absent.
- **Concrete failure (`input -> wrong output`):**
  - If `runYouthEngine_:506` dropped `ageSteps` from `qolContext` or `generateYouthEventForCitizen_:826` misread `qolContext.ageSteps`, `runYouthEngine_(ctx)` with `youthTextureOnlyOn: 1` would continue serving `"drove alone"` / `"senior portrait"` to 13–15 teens on the event layer while `engine413Leg3.test.js` passes `24/24`.
  - If `youthTypeForAge_` were omitted at `:566` or `:827`, a jobless 13–15 teen rolling `coming_of_age` would draw an `academic` string via `pickYouthEvent_:357`'s fallback while keeping `eventType = 'coming_of_age'`, writing `[Personal-<Dial>-<Dir>-S]` and `|youth-coming_of_age` on an academic line while `engine413Leg3.test.js` still passes `24/24`.

### 3. Bench kit `read.js` and `run.sh` can pass with broken gating/relabelling and cover only one arm (`output/engine-sheet/2026-12-18-e413-leg3-bench/read.js:13, 28-41`; `run.sh:9-15`)
- **Mechanism:**
  1. `read.js:28-31` checks only `bad.length === 0` (no stepped line below its `min` age) and `onTeen.length > 0` (`:38`, any youth line on teens). With only 17 teens over 2 cycles, if `youthPoolFor_` or `YOUTH_LINE_MIN_AGE` accidentally excluded all 6 gated strings for all ages 13–17 (or none of the 6 happened to roll), `:31` prints `'stepped lines that landed: none'` and exits `READ PASS`.
  2. `read.js:39-40` logs `byType` from `EventTag` (`|youth-<type>`) without verifying that the written `[<Kind>-...]` / `|youth-<type>` matches the pool of `EventText`, and does not inspect `Summary.engine299.noDial`. If `youthTypeForAge_` failed to relabel `coming_of_age` -> `academic`, `[Personal-...]` + `|youth-coming_of_age` on an academic line (or a silent drop by `recordYouthLifeHistory_:1248`) would still `READ PASS`.
  3. `read.js:13` hardcodes `SIMYEAR = 2042`, `:29, :34` skips rows with `ageOf[POPID] === null` (`BirthYear` blank, whereas `getNamedYouth_` at `runYouthEngine.js:741-742` falls back to `Age`), and `run.sh` runs only arm `e` (`youthTextureOnlyOn = 1`), leaving switch-0 parity unverified on the bench.

---

## Brief items verified

1. **Switch absent / 0 = today, byte for byte (`runYouthEngine.js:330-359, 506, 510, 548, 566-567, 826-828`):**
   - When `ctx.config.youthTextureOnlyOn` is absent or `0`, `ageSteps413` (`:548`) and `qolContext.ageSteps` (`:506`) are `false`, and `steps413` (`:826`) is `false`. `youthTypeForAge_` (`:349`) returns `type` unchanged, and `youthPoolFor_` (`:339`) skips the age-step filter so `pickYouthEvent_` draws from the exact same non-empty pool with the exact same 1 `rng()` call (`:358`).
   - `event.qolContext` now carries `ageSteps: false` (`:506, 510`). Across `phase*/`, `utilities/`, `lib/`, and `scripts/`, no caller or reader serializes, compares, or inspects `event.qolContext`: `godWorldEngine2.js:762, 2506` runs `runYouthEngine_` inside `safePhaseCall_` (`:159-164`), which discards the return value; `countYouthEventsByType_` (`:1029`), `countYouthEventsByLevel_` (`:1044`), and `recordYouthLifeHistory_` (`:1227`) do not read `qolContext`; and `batchRecordYouthEvents_` (`:595`) is undefined.

2. **Switch 1 — `ctx.rng` draws, empty-pool relabel, and downstream tag/count consumers (`runYouthEngine.js:330-359, 566-567, 600-605, 826-828, 1073-1280`):**
   - **RNG draws:** `youthTypeForAge_` (`:348-351`) takes no `rng` and makes 0 draws. `pickYouthEvent_` (`:355-359`) calls `rng()` once (`:358`), and `youthPoolFor_('academic', ...)` always has >= 5 lines for `teen` (1 of 6 gated at 16, 0 work lines), 6 for `child`, and 4 for `college`. Total `ctx.rng` draws per youth are unchanged in both the event layer and the texture pass.
   - **Empty-pool relabel reach:** For jobless teens aged 13–15, `teen.coming_of_age` (`:263-269`) empties after `workLinePool_` drops `"picked up the first paycheck..."` and `YOUTH_LINE_MIN_AGE` drops the remaining four 16+/17+ lines. Both callers assign `tType = youthTypeForAge_(...)` (`:566`) / `eventType = youthTypeForAge_(...)` (`:827`) to `'academic'` before `pickYouthEvent_`. Downstream:
     - `YOUTH_DIAL_TAG['academic']` -> `'Education'` (`:1074`); `YOUTH_BARE_KINDS['Education']` is `true` (`:1103`).
     - All 6 `teen.academic` lines are present in `YOUTH_SIGN_BY_TEXT` (`:1113-1118`), so `youthWrittenTag_` (`:1219`) produces `Education-<Dial>-<Up|Down>-S` (never empty, never dropped by `engine.299` at `:1248`) and `LifeHistory_Log` records `|youth-academic` (`:1273`).
     - `S.youthEvents.byType` (`:603, 1029`) counts the relabelled event under `academic` (and `getYouthStorySignals_` at `:1292` reads `byType`, though `getYouthStorySignals_` has no callers in `phase*/`).
     - Note (consequence, not bug): `selectYouthEventType_` (`:146`) still rolls `coming_of_age` using `youthTypeCalendarMult_` (`:129`, `0.5` in May/June, `1.0` otherwise), so those draws fold into `academic` rather than being redistributed across all non-empty types; and in `educationCareerEngine.js:1145, 1218`, `[Education-...]` counts toward `Education` field settlement (`SETTLE_YOUTH_FIELD`), whereas `coming_of_age` (`Personal`) did not.

3. **First-job lines (`workLinePool_`) with `ageStepsOn` (`runYouthEngine.js:248-269, 330-345`):**
   - Aside from the latent `pool === whole` defect in Finding 1 (for a hypothetical all-work pool), no jobless teen draws a first-job line and no working teen loses one under current `YOUTH_TEXTURE_POOLS`.
   - For working teens (`hasJob === true`) aged 13–15, `teen.coming_of_age` shrinks from 5 lines to 1 (`"picked up the first paycheck and stood in the bank line like an adult"`, not in `YOUTH_LINE_MIN_AGE`, per plan §Leg 3 Part A:187 and `engine413Leg3.test.js` E3).

4. **Other writers of the six strings:**
   - None. Repo-wide grep across `phase*/`, `utilities/`, `lib/`, `scripts/`, and the live `Event_Content_Ledger` snapshot (`output/engine-sheet/2026-12-14-e390-rebench/ecl-live.json`) finds 0 matches for the six strings outside `phase05-citizens/runYouthEngine.js`, `phase04-events/generationalEventsEngine.js:1089-1092` (`COMING_OF_AGE_NOT_GRADUATION_` exclusion list inside `hasGraduated_`, read-only), and unit tests.
   - Near-neighbor `Event_Content_Ledger` `age.teen` row `R100` (`"practiced a driving-permit parallel park in an empty lot after dark"`, `band=teen`, `Active: yes`) is unreachable because `generateCitizensEvents.js:3770-3771` skips all `< 18` rows before building the ECL pool and `runYouthEngine.js` does not read `S.contentLedger`.

5. **Program-line override (`runYouthEngine.js:569-583`, `tTemplates`; `:848-863`, `programTemplates`):**
   - In the texture pass, `tTemplates` (`:574-580`) replaces `tType`, `tText`, and `tSign` after `youthTypeForAge_` / `pickYouthEvent_`. None of the three child (`5–12`) or three teen (`13–17`) templates are in `YOUTH_LINE_MIN_AGE`, and none contain driving, college, acceptance, or senior-portrait content. (Note: `"volunteered a shift at " + tProg + " and stayed past it"` at `:579` contains `"a shift"`, which matches `WORK_LIFE_LINE_RE_` if ever tested with `isWorkLifeLine_`, though in context it is unpaid program volunteering rather than an employer-of-record job.)
