# Review — engine.380 Task 3 (a)(b): `employerclass` + `$EMPLOYER` slot (`e380`)

**Verdict: SHIP-WITH-FIXES**

- **Target:** `git diff main...e380` (`/root/GodWorld-e380`, commit `7165c1e6f`)
- **Files changed:** `phase02-world-state/loadEventContentLedger.js`, `phase05-citizens/generateCitizensEvents.js`, `scripts/employerCondition.test.js`
- **Method:** Static inspection only (no scripts, sheet reads, tests, or network).

---

## Findings

1. **Case-sensitivity mismatch between `employerNameOf_` and `employerClassOf_` / `employer=`**
   - `phase05-citizens/generateCitizensEvents.js:1548,1550` vs `:456`, `:1591`
   - **Input:** citizen row with `EmployerBizId = "biz-00015"` (lowercase prefix, or mixed case) while `S.bizIdByName` maps `'Oakland Hospital': 'BIZ-00015'`.
   - **What breaks:** `employerClassOf_` (`:456`) uses `/^BIZ-/i` and returns `"biz"`, and `evalContentConditions_` (`:1591`) lowercases `employer` so `employer=BIZ-00015` matches; `employerNameOf_` (`:1548`) checks `/^BIZ-/` (case-sensitive) and looks up `bizNameById_[id]` (exact case), returning `""`. `contentSlotsFillable_` (`:1631`) then drops every `$EMPLOYER` row for that citizen. Normalize `id` to `.toUpperCase()` in both the regex/inversion and lookup.

2. **Same-name businesses lost when inverting `S.bizIdByName`**
   - `phase05-citizens/applyBusinessDynamics.js:734,821` + `phase05-citizens/generateCitizensEvents.js:1549`
   - **Input:** two open rows in `Business_Ledger` sharing a trimmed `Name` (e.g., `BIZ-00010` and `BIZ-00025` both named `"Corner Market"`), or the second one closing (`closesNow` at `:821`).
   - **What breaks:** `S.bizIdByName` is keyed by business name (`idByName[name] = id`), so the later open row overwrites the earlier ID (`BIZ-00010`), and if `BIZ-00025` closes (`closesNow`), `:821` deletes the name key completely. Inverting `S.bizIdByName` in `generateCitizensEvents.js:1549` leaves `bizNameById_["BIZ-00010"]` undefined, so `employerNameOf_("BIZ-00010")` returns `""` and silently bars every worker at `BIZ-00010` from `$EMPLOYER` rows. `applyBusinessDynamics_` already iterates every `Business_Ledger` row and should publish `S.bizNameById` keyed by unique `id` instead of inverting `S.bizIdByName`.

3. **Missing `EmployerBizId` column does not fail closed for `employerclass`**
   - `phase05-citizens/generateCitizensEvents.js:4154` vs `:4153`, `:1577`
   - **Input:** a ledger missing the `EmployerBizId` column (`iEmployerBizCond < 0`, e.g., test fixtures such as `scripts/contentLedgerCompose.test.js:70-72`).
   - **What breaks:** `condScopes.employer` (`:4153`) becomes `""` so every `employer` term (including `!=`) fails closed at `:1577`; `condScopes.employerclass` (`:4154`) calls `employerClassOf_("")` and becomes `"none"`, so rows conditioned on `employerclass=none` or `employerclass!=biz` evaluate `true` on missing schema instead of failing closed. Pass `""` when `iEmployerBizCond < 0` so `!=` and `=none` fail closed when the column is absent.

4. **Test suite has a main-passing assertion and zero runtime `$EMPLOYER` / `condScopes.employerclass` coverage**
   - `scripts/employerCondition.test.js:44-58`
   - **Input:** running `scripts/employerCondition.test.js` on `main` vs `e380`, or introducing a regression in `condScopes.employerclass`, `loadEventContentLedger_`, lowercase `biz-`, or `composeContentLine_` slot rendering.
   - **What breaks:**
     - `:45` (`parseContentConditions_('employerclass=salaried') === null`) **passes on `main`** because `employerclass` is an unknown field on `main`.
     - `:53` is a source-text-only regex check: nothing executes `generateCitizensEvents_` or `loadEventContentLedger_` with `employerclass` (`self`, `untracked`, uppercase `BIZ` rejection, `|`) or `$EMPLOYER` (actual `LifeHistory` rendering, compose-null drop, `condScopes.employerclass` wiring).

---

## Attack Check Summary

1. **"Nothing draws differently" (`plan:80`):**
   - **Code mechanics:** PASS, *conditioned on zero live rows using `employerclass` or `$EMPLOYER`*. `contentSlotTokens_` (`generateCitizensEvents.js:1566`, `/\$([A-Z_]+)/g`) and `composeContentLine_` (`:1697`, `new RegExp("\\$" + slot + "(?![A-Z_])", "g")`) isolate `$EMPLOYER` from `$EMPLOYER_*` / `$EMPLOYERS` neighbors. Adding `employerclass` to `condScopes` (`:4154`) does not affect `evalContentConditions_` (`:1576`), `contentDialShare_` (`:1615`), `eclTelemetry` (`:4257,4570,4580`), or `contentHash` (`loadEventContentLedger.js:300,308`).
   - **Gap in Task 1 proof (`output/engine-sheet/2026-12-09-e380/eclread.js:6,14-16`):** Task 1 pre-filtered rows by `WORK.test(Text)` (and truncated `Text` to 200 chars), so it did not audit the ~1,179 non-work-word active rows for an existing `employerclass=` in `Conditions` (previously skipped by `parseContentConditions_` at `loadEventContentLedger.js:268`, now loaded) or `Slot=EMPLOYER` fragment rows (now bypassed because `EMPLOYER` is in `CONTENT_ENTITY_SLOTS` at `generateCitizensEvents.js:1542`). An existing `Kind=line` row with `$EMPLOYER` and no `EMPLOYER` fragments would shift from always-unfillable (`false`) to offered for `BIZ-*` workers, though `$EMPLOYER` in `Text` matches `WORK` (`\bemployer\b`) and did not appear in the first 200 chars of `eclread.json`.
2. **`S.bizIdByName` phase order, scope, spaces, closed businesses:**
   - **Phase order:** PASS across all paths. `applyBusinessDynamics_` writes `S.bizIdByName` (`applyBusinessDynamics.js:940`) at `Phase5-BusinessDynamics` strictly before `generateCitizensEvents_` at `Phase5-CitizenEvents` in both `runWorldCycleLocked_` (`phase01-config/godWorldEngine2.js:742,758`) and `runCyclePhases_` (`:2470,2486`, covering `runDryRunCycle` `:2231` and `replayCycle` `:2341`). `checkpointGate_` fires in Phase 10 (`:966`), and `resumeCore_` (`phase10-persistence/cycleCheckpoint.js:466-520`) runs only Phase 10 intents + Phase 11, never `generateCitizensEvents_`. If `applyBusinessDynamics_` fails `safePhaseCall_`, `S.bizIdByName` is `undefined`, and `employerNameOf_` fails closed (`""`).
   - **Open vs closed & closed-business citizens:** `S.bizIdByName` holds **open businesses only** (`!ps.closed` at `applyBusinessDynamics.js:734` and not `closesNow` at `:821`). Citizens still holding `EmployerBizId = BIZ-*` at a winding-down/closing (or archived) business get `employerclass = "biz"` (`generateCitizensEvents.js:456`) but `employerNameOf_ = ""` (`:1550`), so `$EMPLOYER` rows are dropped for them at `:1631` (matching `place:BIZ-*` suppression via `S.bizOpenIds` at `:4240`, though asymmetric with `employerclass=biz`).
   - **Trailing spaces:** `applyBusinessDynamics.js:734` trims business names (`String(row[iNm]).trim()`) when populating `S.bizIdByName`, and `employerNameOf_` (`generateCitizensEvents.js:1547,1549`) trims both `bizId` and `bn[nm]`. (Untrimmed keys in a synthetic mock `S.bizIdByName` would keep trailing spaces.)
   - **Same-name businesses:** FAIL — see Finding 2.
3. **`bizNameById_` cache staleness (`generateCitizensEvents.js:1545-1551`):**
   - **PASS.** `var bizNameById_ = null;` is scoped inside `generateCitizensEvents_(ctx)`, so each invocation starts fresh. Within a single invocation, `S.bizIdByName` has only one writer (`applyBusinessDynamics.js:940`), which runs earlier in Phase 5, so `S.bizIdByName` does not mutate between calls to `employerNameOf_`.
4. **Enum check & `!=` semantics (`loadEventContentLedger.js:96,208-210`, `generateCitizensEvents.js:454-460,1577,4154`):**
   - **Case & unknown values:** `parseContentConditions_` (`loadEventContentLedger.js:209`) checks `spec.values[valRaw]` case-sensitively: `employerclass=biz` parses; `employerclass=BIZ` and `employerclass=salaried` return `null` (row skipped at `:268`, matching `lifestate`/`band`/`heritage`/`hoodtrend`). Multi-value `|` (e.g. `employerclass=biz|untracked`) also returns `null` at parse (`:209`), so authors must use `;` negation (`employerclass!=self; employerclass!=none`).
   - **`!=` semantic change on blank `EmployerBizId`:** Because `employerClassOf_("")` returns `"none"` (never `""`), `employerclass!=none` fails blank as intended, **but `employerclass!=self` / `!=biz` / `!=untracked` bypasses `:1577` (`actual === ""`) and evaluates `true` for blank `EmployerBizId`** (unlike `employer!=...`, which fails blank; same pattern as `lifestate` `:4150` and `heritage` `:4156`). Also note any non-blank unrecognized sentinel (e.g. legacy `SPORTS_OTHER` noted at `:4633`) collapses into `"none"`. Missing column `iEmployerBizCond < 0` is Finding 3.
5. **Tests (`scripts/employerCondition.test.js:44-58`):**
   - FAIL — see Finding 4.
