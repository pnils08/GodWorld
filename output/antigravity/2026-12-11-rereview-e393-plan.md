# Adversarial Re-Review — Fold of `engine.393` Plan

- **Plan reviewed:** `docs/plans/2026-12-10-ecl-is-the-source-with-weight.md` (post-fold, 2026-12-11)
- **Brief:** `docs/for-claude-review/2026-12-11-es-brief-agy-e393-rereview.md`
- **Verdict:** **HOLD**

The major fixes from round 1 landed cleanly — **§Order** (`careLinePoolsOn 1` last, positive `care=<group>`), **switch-0 identity** (`Acceptance 1`), and **`Kind=pool` / `clubphase` / `care` loader & script guards** check out — except for **seven fold/half-fold breaks** across the `Weight=0` implementation spec (`RF1`), blank/duplicate `Kind=pool` rows (`RF2`), the half-folded sports fan lean (`RF3`), `inCareOrCustody_` vs Q2 / minors / non-generator tests (`RF4`–`RF6`), and unanswered couplings in Q1–Q4 (`RF7`).

---

## 1. Folded Wrong or Broken by the Fold

### `RF1` — Weight `0` + `ledgerTotal` breaks on 4 seams inside `generateCitizensEvents.js`
- **Where:** `plan:91` + `phase05-citizens/generateCitizensEvents.js:85, :90-94, :1539, :4487-4504, :4688, :4712`
- **Input:** Any citizen with an eligible `PoolKey` carrying `Kind=pool, Weight=0` (including `baseDaily.rehearsal Weight=60` turned off to `0`), paired with active keys at `w=1` (or `w≠1`).
- **What breaks:**
  1. **`balanceContentLedgerPoolWeights_(usePool)` (`:4712`) never sees dropped `w=0` rows:** If `w=0` rows stay out of `pool` at injection (`:4472`), `usePool` contains none of them, so `:91` cannot sum their mass from `usePool`. Passing a flat side-channel sum from injection misses the dial/grief/continuity multipliers at `:4605-4652` and breaks `w=0` keys whose lines would have been filtered by `mem.recentTexts` (`:4688`).
  2. **The `"no key carries w ≠ 1"` bypass triggers wrongly (`plan:91`):** With `k_off` (`w=0`) omitted from `pool` and all remaining keys in `pool` at `w=1`, no key *in `usePool`* carries `w ≠ 1`, so `balanceContentLedgerPoolWeights_` takes the legacy path (`:94`) and drops `k_off` from `ledgerTotal` after all.
  3. **`keys.length < 2` (`:85`):** If a citizen has only 2 eligible ECL keys (`k1` at `w=1`, `k2` at `w=0`), `usePool` has `keys.length === 1`; `:85` returns early and `k1` never inherits `k2`'s mass.
  4. **Leaving `w=0` rows in `pool` until `:4712` breaks three gates:** `filtered.length >= 6` (`:4688`) counts non-drawable `w=0` rows toward the 6-fresh-lines threshold; `eclExclusivePools` (`:4496`) suppresses hardcoded domain lines for a turned-off pool; and `drawMass_` (`:1539`: `Math.max(0.001, Number(e.weight || 1))`) clamps `weight=0` up to `0.001` so zero-weight rows can still draw (or falls through to `arr[arr.length - 1]` at `:1551` if `total === 0`).
  *(Design consequence of `plan:91`: summing eligible `w=0` rows into `ledgerTotal` also means pre-authoring an inactive pool like `sports.week.playoffs Weight=0` inflates `ledgerTotal` against hardcoded lines, unlike `Active=no`.)*

### `RF2` — Blank `Weight` coercion (`Number("") === 0`) and single-pass `contentHash` on duplicate `Kind=pool` rows
- **Where:** `plan:89` + `phase02-world-state/loadEventContentLedger.js:315-317, :335, :353`
- **Input 1:** An Active `Kind=pool` row whose `Weight` cell is blank (`""`), e.g. an unfinished draft `Kind=pool, PoolKey=sports.week.game, Weight=`.
  - *What breaks:* For `line`/`fragment`, `:316` maps `wRaw === '' ? 1 : Number(wRaw)`. `plan:89` says `"Weight must be a finite number ≥ 0, else skip + count"` without banning `""`. In JS, `Number("") === 0` (`isFinite(0) && 0 >= 0`), silently setting the pool weight to **`0`** (turning the pool OFF) instead of skipping. Task 3 must explicitly reject `wRaw === ''` on `Kind=pool`.
- **Input 2:** Two Active `Kind=pool` rows for the same exact key or family (`"two rows ... both skip + count"`).
  - *What breaks:* If `contentHash` (`:335`) is stepped when reading row 1 (as `line` rows do), rejecting both rows upon reading row 2 cannot undo row 1's hash step. `Kind=pool` candidates must be buffered, deduplicated, and folded into `poolWeights` and `contentHash` only after survivor checks.

### `RF3` — Half-folded sports fan lean (`plan:104` vs `plan:102`) & ambiguous `fandom` term behavior
- **Where:** `plan:104` vs `plan:102`, `plan:131` (Q1), `plan:163` (Acceptance 3) + `generateCitizensEvents.js:81-102, :1739, :1762-1765`
- **Input:** Authoring `sports.week.*` rows per `(b)` and Q1.
- **What breaks:**
  1. **Direct plan contradiction:** `plan:104` was not updated in the fold and still claims `"First tag source:sports ... leans them to fans by the fandom dial"`, right below `plan:102` proving `source:sports` cancels and does NOT lean to fans.
  2. **All-rows vs some-rows `fandom` term breaks Q1's intent either way:** Under `CONTENT_DIAL_RAMP = 10` (`:1762`):
     - If **all** `sports.week.*` rows carry a `fandom` term (e.g. `fandom>=50`), citizens with `fandom <= 40` fail `:1739` and draw **0** `sports.week.*` lines ("discussed the game with coworkers" vanishes for non-fans), while mid-fandom citizens (`fandom=50`) shrink total ECL draw mass (`bucket_k` stays reserved in `ledgerTotal` while `drawMass_` multiplies by `0.5`).
     - If **only some** rows carry a `fandom` term while plain coworker rows do not (`group.open = 1` at `:82`), non-fans still draw `sports.week.game` at the **same frequency** as fans (`:102`: `bucketMass * 1 * (rowWeight / group.offered)` shifts the whole bucket onto the plain rows). Neither `plan:102` nor Q1 states which behavior Task 5 should draft.
  3. **Acceptance 3 (`plan:163`) vs live feed phase:** Acceptance 3 expects `sports.week.game` draws from copying an even week in each club's `"last live phase"` (`DEPLOY.md:224`). If that live phase was `playoffs` or `championship`, `clubphase!=championship|playoffs|post-season` blocks `sports.week.game` (`0` draws) unless a regular-season feed row is planted (`plan:205`).

### `RF4` — Hardcoding `"the six statuses"` in `inCareOrCustody_` breaks Q2 = `(A)`
- **Where:** `plan:117`, `plan:150` vs `plan:132` (Q2), `plan:111, :113`
- **Input:** Builder selects Q2 = `(A)` (`bed and custody only`: `hospitalized`, `critical`, `detained`) AND Q3 = `(A)` (`only their own pool`).
- **What breaks:** For `injured`, `serious-condition`, and `recovering`, `condScopes.care` evaluates to `'none'`, so `generateCitizensEvents_` (`:113`) gives them the **ordinary** week. Yet `plan:117` specifies: `"Under (A) each skips the six statuses through one shared predicate inCareOrCustody_(status)"` — causing all ~17–19 other Phase 4/5 engines (`runYouthEngine_`, `runNeighborhoodEngine_`, `runCareerEngine_`, etc.) to skip those three statuses while `generateCitizensEvents_` does not. `inCareOrCustody_` (and Q4's `withIdx_.live` check) must consult the ruled Q2 membership (`careOfStatus_(status, config) !== 'none'`), and `plan:111` must pin the canonical `care` enum names (currently `"e.g. hospital, mending, custody"`).

### `RF5` — Contradiction between `plan:117` (`youth`) and `plan:207` leaves in-care minors with 0 lines
- **Where:** `plan:117` vs `plan:207` + `phase05-citizens/generateCitizensEvents.js:3726-3727` + `phase05-citizens/runYouthEngine.js:640-641`
- **Input:** A minor (`age < 18`) with `Status = hospitalized` (or `recovering`/`detained`), `careLinePoolsOn = 1`, Q3 = `(A)`.
- **What breaks:** `plan:117` adds `inCareOrCustody_` to `runYouthEngine_`, while `plan:207` (unfolded in Open Questions) still says `"Minors in care draw from the youth engine, untouched here"`. Meanwhile, `generateCitizensEvents.js:3727` runs `if (isMinor) { minorsSkipped++; continue; }` **before** pool assembly and care narrowing (`:4513+`). If `runYouthEngine_` skips in-care minors per `plan:117` and `generateCitizensEvents_` still skips all minors at `:3727`, hospitalized/detained minors receive **0 `care.*` lines AND 0 `youth` lines**.

### `RF6` — Fail-loud `careLinePoolsOn` inside `inCareOrCustody_` breaks ~45 non-generator Phase 4/5 test harnesses (and `Acceptance 4` misses those writers)
- **Where:** `plan:112, :117, :150, :164, :192` + `utilities/utilityFunctions.js:87-94` + `scripts/retireeBondsAndCare.test.js:36-48` (and other Phase 4/5 test callers)
- **Input:** Putting `inCareOrCustody_(ctx, status)` (with ADR-0015 fail-loud read of `careLinePoolsOn` per `plan:112`, `:117`) into the ~16–19 Phase 4/5 writer files (`generateGenericCitizenMicroEvent`, `generateGameModeMicroEvents`, `generateCivicModeEvents`, `generateMediaModeEvents`, `runNeighborhoodEngine`, `runHouseholdEngine`, `runEducationEngine`, `runRelationshipEngine`, `runConductEngine`, `runCareerEngine`, `maneuverEngine`, `runYouthEngine`, `migrationTrackingEngine`, `applyGameNightMoments`, `bondEngine`, `generationalWealthEngine`, `casinoLedgerEngine`).
- **What breaks:**
  1. **Test suites omitted from Task 3:** Task 3 (`plan:150`) updates only `"the 8 generator harnesses"` (actually naming **9** `generateCitizensEvents_` harnesses — all of which will also need `inCareOrCustody_` loaded if used at `:3201`/`:3590` — while `gameNightFans.test.js:30` already loads `applySportsSeason.js` for `normalizeOaklandFeedTeam_` only). Grep of `scripts/` finds **~80 files** referencing those 17 Phase 4/5 engines (including dozens of `.test.js` suites such as `retireeBondsAndCare.test.js`, `careerEngineReach.test.js`, `conductEngine.test.js`, `maneuverEngine.test.js`, `householdEngine.t4.test.js`, `casinoLedgerEngine.test.js`, `gameNightMoments.test.js`, `educationLoop.test.js`, `genericMicroVariety.test.js`, `testNeighborhoodLoop.js`, etc.) that build minimal `ctx` without `careLinePoolsOn` or `utilities/` loaded. Every one of them will throw unless updated or routed safely. (`dryRunCycle`/`replayCycle` at `P7` `plan:192` will likewise throw across every Phase 4/5 phase on an unseeded sheet.)
  2. **`applyGameNightMoments_` (`:609`) & Acceptance 4 (`plan:164`):** `plan:117` must specify guarding ONLY section 2/3 (`STAFF`/`FANS` at `:609`) in `applyGameNightMoments_`, preserving section 1 (`NAMED` `injury`/`injury-return`), and `Acceptance 4` (`plan:164`) still checks `"from this generator"` only, leaving all ~17 other writers unverified by either offline tests or bench readback.

---

## 2. Verified Clean in the Fold (Math, Switch-0 Identity, §Order, Scripts)

- **Switch-0 / nothing-set identity (`Acceptance 1`, `plan:27, :112, :161`):** Verified intact. With no `Kind=pool` rows, no `clubphase`/`care` rows, and `careLinePoolsOn = 0`, `balanceContentLedgerPoolWeights_` takes its bit-identical legacy branch, `care` stays `'none'`, `inCareOrCustody_` is inert, `canonicalSportsPhase_` consumes 0 RNG (1 `Logger.log` on `unknown`), and removing `mediaFeedbackEngine.js:560-581, :1293-1301, :1337-1342` changes 0 RNG calls at Phase 5 because `S.carriedMediaEffects.eventPools.sports` was always `[]`.
- **`sports.week.*` pool math & `K=30` shares (`plan:91, :102, :131`):** `1/(30+1) ≈ 3.2%`, `2/(30+2) = 1/16 ≈ 6.25%`, `3/(30+3) = 1/11 ≈ 9.1%` match `rate.js`'s `~3%` retiree-week baseline (`retirement.depth`) within rounding, and `8w/(29+8w)` for `unemployed.*` is exact.
- **Family-row collision rules (`plan:89`):** Exact-beats-family, longest-prefix-wins among families, skip+count for duplicate exact/family rows, and rejecting `occupation.*` / owner-family wildcards resolve `F6.4` cleanly (pending `RF2` blank-weight & hash-order fixes).
- **Push order (`plan:122-125`):** Retracting `"game week needs no code"` (`plan:142`), shipping code at switch `0` in Step 3, and flipping `careLinePoolsOn 1` **last** in Step 4 after `sports-week rows -> care rows -> pool-weight rows` eliminates the Step 4 `w=1` care-draw window.
- **Script fixes (`plan:150`):** Updating `scripts/draftContentRows.js:368` (`loaderAccepts`) fixes `repairContentLedgerCivicTags.js:102`, and exempting `care.*` in `scripts/deadBranchScan.js:289` fixes `LIFE` (`\bhospitaliz\w*\b` at `:117`). Building the offline live-fixture A/B harness explicitly in Task 4 (`plan:151`) resolves `F1.3` (note: Task 4 still needs a live `Simulation_Ledger` JSON fixture exported, as `output/engine-sheet/2026-12-10-e390-u8/` contains only `ecl-live.json`).

---

## 3. Are the Four Builder Questions (`plan:131-134`) Answerable and Complete?

| Question | Answerable? | What is missing / broken if sent as worded (`RF7`) |
|---|---|---|
| **Q1** (`plan:131`) — Sports-week rate & fan lean | **Partial** | Bundles pool weights (`1/2/3`) with a one-sided recommendation (`"and leaning to fans by a fandom condition on the rows"`) without offering options for non-fans (exclude `<=40` vs split plain coworker lines vs flat). Leaves Task 5 without a threshold and leaves `"1 in 33 for a fan"` ambiguous against `RF3`. |
| **Q2** (`plan:132`) — Who counts as in care | **Yes (with minor fix)** | Options `(A)`/`(B)`/`(C)` are clear, provided `inCareOrCustody_` (`RF4`) follows Q2 instead of hardcoding 6 statuses, and `plan:111` locks exact group literals (`hospital`, `mending`, `custody`, or single `care`). |
| **Q3** (`plan:133`) — Whole-week ordinary lines | **Incomplete** | Three omissions block execution:<br>1. Open Question `plan:206` (`UNDOCKED` pilot in hospital: care pool first vs flight) says `"for the builder with Q3"`, yet Q3 never asks it.<br>2. Minor/youth tension (`RF5`: `plan:117` vs `plan:207` vs `:3727`) is unasked.<br>3. Mixes pure line emitters with stateful/financial engines (`migrationTrackingEngine_` rent/moves, `bondEngine_` ConnectionWithdrawn/Faith-Drift, `casinoLedgerEngine_` bet settlement) without saying whether Q3=`(A)` suppresses only the `LifeHistory` line or also the state mutation. |
| **Q4** (`plan:134`) — Others' lines naming them (`withIdx_`) | **Coupled to Q3** | Selecting Q3 = `(A)` (`"only their own pool"`) + Q4 = `(B)` (`"yes, as now"`) creates an impossible pair: `mirrorShared_` (`generateCitizensEvents.js:3429-3444`) and `$CONTACT` write ordinary mirrored lines onto the in-care citizen's record, violating Q3 = `(A)` and `Acceptance 4` (`plan:164`). State explicitly that Q4 = `(B)` drops mirroring (`mirrorShared_`) onto in-care citizens when Q3 = `(A)`, or gate Q4 on Q3 ≠ `(A)`. |
