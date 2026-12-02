# Adversarial review — Task 11 cut 2: council seat `canvass` as a door-knock (`2026-12-01`)

**Target:** `docs/plans/2026-11-10-role-citizens-wake-as-themselves.md` §Task 11 "(3) Canvass is kept and made real" (lines 191–200)  
**Brief:** `docs/for-claude-review/2026-12-01-es-brief-agy-canvass-door-knock.md`  
**Verdict: BUILD-WITH-CHANGES**

The door-knock design is sound, clean of puppeting, and reuses the right citizen-voice and move-ledger seams. Before building cut 2, seven concrete code-level issues must be addressed: `citizenVoice.js` is not importable and hardcodes both `"from the Bay Tribune"` and `daypart: 'PRESS'`; recording during the tool loop breaks `--no-write` and orphans writes on wake failure/retry; `Reflection_Intake` has no rerun idempotence or drain cap; `OWN_WORDS_SLOT_RE` must learn the new daypart; and `canvass({ neighborhood })` must map to `hood` for the move gate and downstream readers.

---

## 1. The label and every reader (brief item 1)

### Finding 1.1 — `citizenVoice.js` hardcodes `daypart: 'PRESS'` in four places, and `lib/citizenPage.js` `OWN_WORDS_SLOT_RE` must learn the new daypart
- **Pointers:** `scripts/citizenVoice.js:365, 386, 396, 412`; `lib/citizenPage.js:104-109`
- **Input:** A councilmember knocks on a resident's door and records the conversation through `citizenVoice.js` `--record`.
- **What breaks:**
  1. `citizenVoice.js` hardcodes `daypart: 'PRESS'` on the reflection page doc (`:365`), tension-resolved doc (`:386`), tension-open doc (`:396`), and `Reflection_Intake` column D (`:412`). Labeling a council door-knock `'PRESS'` misattributes civic constituent contact as press interviews.
  2. Changing it to a dedicated daypart — **`'CANVASS'`** — breaks `engine.304` (`family-own-words` emergence) unless `lib/citizenPage.js:104` is updated:
     `const OWN_WORDS_SLOT_RE = /^(?:morning|midday|afternoon|evening|night|work|PRESS|CONVO|INTERVIEW|DISCORD)$/;`
     Without `CANVASS` in `OWN_WORDS_SLOT_RE`, `isOwnWords_` (`:107-109`) returns `false` and silently skips family-member emergence mentions in canvass answers.
- **Every other reader checked against `'CANVASS'`:**
  - `lib/jobStatementRows.js:35, 56` (`JOB_DAYPARTS = ['CIVIC', 'directive', 'journal']`): **keep `'CANVASS'` OUT** — it is a resident's own voice, not an official's job statement.
  - `phase05-citizens/updateCivicApprovalRatings.js:172` (M16 `civicWorkdayWakes_`): checks `Daypart.toUpperCase() === 'CIVIC'`. **Safe** — a resident's `'CANVASS'` row can never be mistaken for a seat's working-day row.
  - `scripts/buildCitizenWeekDigest.js:28, 148, 230, 315`: `isJobDaypart` (`:148`) lets `'CANVASS'` through; `isFilingRow` (`:28`) only drops `PRESS` + `FILED_TAG`. **Safe** (optional: decide whether `:230`'s `+3` vignette score boost for `CONVO`/`DISCORD`/`INTERVIEW`/`DEBATE` should include `CANVASS`).
  - `scripts/civicPetitions.js:108-142` (`visibility`): `countPetition` computes hardship/support from `Hospital_Ledger`, `Neighborhood_Demographics`, `Crime_Metrics`, and `Household_Ledger` — **not** `Reflection_Intake`. A `'CANVASS'` row tagged `Civic` only increments `visibility()` counts (`civicRows` / `complaintRows` / `uniqueCitizens`), never petition support or hardship.
  - `scripts/buildCivicOfficeSlice.js:1073-1094` (`loadPetitionPool`): for legacy seats still on `buildPack`, a `'CANVASS'` row classified `Tag === 'Civic'` with negative affect is shown as a complaint (`officePopids` excluded at `:1079`). For switched seats, `d5-seat-build-spec.md:29` takes all non-job `Reflection_Intake` rows intentionally.
  - `scripts/extractBondsFromWakes.js:49, 267`: default scans `WAKE_DAYPARTS` only (`morning`/`midday`/`evening`); `--all-dayparts` includes all. **Safe.**
  - `utilities/compressLifeHistory.js:421-447` (`readPendingReflections_`): filters on `applied != 'yes'`, not daypart. **Drains `'CANVASS'` into dials automatically.**

---

## 2. The engine side: drain and double-counting (brief item 2)

### Finding 2.1 — Phase 9 drains every `applied != 'yes'` row with no per-citizen cap, and `citizenVoice.js:411-414` appends `Reflection_Intake` non-idempotently
- **Pointers:** `utilities/compressLifeHistory.js:421-447` (`readPendingReflections_`); `utilities/citizenMemory.js:198-206` (`accreteReflectionsIntoBase_`); `scripts/citizenVoice.js:363, 411-414`
- **Input:** (a) A resident is canvassed on Monday, interviewed by a reporter on Wednesday, and drawn by `citizen-wake.js` on Friday; OR (b) a seat's wake is retried/rerun on the same day after Door 1 already ran `--record`.
- **What breaks:**
  1. Phase 9 (`compressLifeHistory.js:427-446`) collects every unprocessed `Reflection_Intake` row per `popId` with **no per-citizen per-Cycle cap** and applies all of them additively to `base` dials (`MULT = 0.45`, `FRAC = 0.5`; bond intensity nudges capped by `BOND_NUDGE_CYCLE_CAP` at `:455-470`). Distinct events in a week (canvass + press + wake) all move dials — acceptable if intended, though a resident canvassed twice in one Cycle would double-drain.
  2. Worse, on a **same-day rerun**, `citizenVoice.js:363-375` deduplicates the Supermemory **page doc** via `day` + `ref`, **but `citizenVoice.js:411-414` (`sheets.appendRows('Reflection_Intake', ...)`) has no duplicate check** — it appends a second identical `applied='no'` row that double-moves the resident's `base` dials at Phase 9.
- **Fix:** Check `Reflection_Intake` for an existing row with the same `(POPID, Cycle, Daypart='CANVASS', excerpt/ask)` before appending, and exclude residents already canvassed this Cycle (from `moves_c<N>.jsonl`) from being drawn again in the same Cycle.

---

## 3. Who is drawn (brief item 3)

### Finding 3.1 — Snapshot has `BirthYear` (no `Age` column), keeps active hospital/custody citizens as `Active`, and includes the seat's own POPID and unvoiceable/thin-hood edge cases
- **Pointers:** `output/simulation_ledger_snapshot.jsonl`; `lib/wakePerception.js:692`; `lib/citizenDerivation.js:31, 43`; `scripts/citizenVoice.js:239, 453`
- **Input:** Drawing up to 3 adult residents from `output/simulation_ledger_snapshot.jsonl` for a district hood, or resolving seat-named `people?`.
- **What breaks:**
  1. **Age:** `simulation_ledger_snapshot.jsonl` has **no `Age` column** — only `BirthYear`. Compute age via `require('./citizenDerivation').currentSimYear() - Number(r.BirthYear)` (matching `lib/wakePerception.js:692`), requiring `>= 18` and rejecting blank/non-finite `BirthYear`.
  2. **Status & voiceability:** Live snapshot has `Active` (1049) and `Retired` (35). Still defensively filter out `/deceased|archived|moved|traded/i` AND require non-empty `r.DialState`, `r.Name`, and `r.Neighborhood` — otherwise the random draw can pick a citizen `citizenVoice.js:239` rejects with `code: 2` (`no DialState`).
  3. **Hospitalized citizens:** Active `Hospital_Ledger` patients (`StatusNow === 'active'`) remain `Status: 'Active'` in the snapshot. Decide whether to exclude them from a door-knock (since they aren't at home) or allow them (`wakeForInterview` loads `healthLine` at `citizenVoice.js:213`).
  4. **Child areas:** Must fold `r.Neighborhood` through `childToParent` (e.g., `Coliseum`, `Elmhurst` → `East Oakland`), failing closed if `childToParent` is unavailable.
  5. **Self / officeholders / reporters:** Must exclude the canvassing seat's own `popid` (`POP-00043`) from the draw so she cannot knock on her own door. Decide explicitly whether other `civic-office-map.json` officeholders are excluded from the random draw (note: East Oakland's 17 snapshot residents include a Police Sergeant `POP-01143`, Fire Lieutenant `POP-01154`, and OARI Team Lead `POP-01164`, who are ordinary residents, not map officeholders).
  6. **Fewer than 3 adults & `code: 2` refusals:** Handle 0, 1, or 2 eligible adults cleanly (`0` → return a plain message, no move filed). When the seat names `people?` and one is missing, outside her hood, or throws `code: 2` (`no DialState`), return a per-person plain message (`"<name>: could not be reached"`) instead of aborting the other doors.

---

## 4. Writes inside a seat's wake (brief item 4)

### Finding 4.1 — Running `citizenVoice` `--record` inside the tool loop breaks `--no-write`, orphans resident writes on wake failure/retry, and duplicates tensions/intake rows
- **Pointers:** `scripts/citizenVoice.js:319-324, 342-420`; `scripts/cron-civic-run.js:3793-3812`
- **Input:** (a) A `--no-write` seat wake calls `canvass`; OR (b) Door 1 records to Supermemory + `logs/citizen-tensions.json` + `Reflection_Intake`, then Door 2 throws or the seat's own reply ends mid-lookup and triggers `attempt = 2` / model fallback / wake abort.
- **What breaks:**
  1. **Under `--no-write`:** Passing `dry: true` to `citizenVoice.js:319-324` skips the model call and returns `text: null` (breaking the `--no-write` print test). Passing `record: true` writes real page docs, tensions, and `Reflection_Intake` rows during `--no-write`. You must pass `record: false, dry: false`.
  2. **Partial failure / retry inside the tool loop:** `runWorkerDatawake:3793-3812` retries failed attempts and falls back across models. If `canvass` commits `--record` writes during the tool call, a failed Door 2 or failed seat reply leaves orphaned page docs, `logs/citizen-tensions.json` mutations, and `Reflection_Intake` rows for a wake that never landed — and a retry can knock again and duplicate `Reflection_Intake` rows.
- **Fix:** Run `voiceOne` with **`record: false`** during the tool loop (so the seat receives the residents' real answers immediately), stage the transcripts on `stage.canvass`, and commit the page + tension + `Reflection_Intake` writes **only after the seat's wake succeeds** (skipped entirely under `--no-write`).

---

## 5. Puppet check (brief item 5)

### Finding 5.1 — `citizenVoice.js:230` hardcodes `"from the Bay Tribune"`; the door-knock framing itself is clean
- **Pointer:** `scripts/citizenVoice.js:230` (`wakeForInterview`)
- **Input:** Calling `wakeForInterview` with `ownWake: { reporter: 'Councilmember Janae Rivers', question: '...' }`.
- **What breaks:** Line 230 builds:
  `const asked = reporter + ' from the Bay Tribune asks you: "' + ...`
  which tells the resident Councilmember Janae Rivers is `"from the Bay Tribune"`.
- **Puppet check:** Once parameterized to identify the seat (e.g., `"Councilmember Janae Rivers (District 5) is at your door and asks you: \"<question>\" Answer in your own words; if it has not happened to you, say so."`), the framing is **clean** — no stance, no emotion cue, no words put in the resident's mouth.

---

## 6. Cost and time (brief item 6)

### Finding 6.1 — `citizenVoice.js:150` has no `fetch` timeout, and spawning 3 CLI processes risks Sheets read-quota 429s at 05:45
- **Pointers:** `scripts/citizenVoice.js:147-163, 195-199`; `scripts/cron-civic-run.js:3799`
- **Input:** Three seats on the 05:45 weekday rota each call `canvass` (3 doors = 9 citizen wakes), or one upstream OpenRouter request stalls.
- **What breaks:**
  1. `citizenVoice.js:150` calls `fetch('https://openrouter.ai/api/v1/chat/completions', ...)` with **no `AbortSignal.timeout`**. One hung connection can stall a door indefinitely and block the entire 05:45 cron run.
  2. `citizenVoice.js:195-199` specifically added `RUN_CACHE` because 4 separate interviews hit the **Sheets per-minute read quota** (`Quota exceeded ... Read requests per minute`). Running 3 doors as 3 separate CLI processes re-runs `buildPool` + `loadOfficeHolders` + `loadLivedEvents` + `loadSportsSlice` 3× per seat (9× across 3 seats).
- **Fix:** Add `AbortSignal.timeout(45000)` (or 60s) to `citizenVoice.js:150`, run the 3 doors **in-process in parallel** (`Promise.all`) sharing one `pool` and `RUN_CACHE` (and clearing `RUN_CACHE` per wake/test), and keep token cost low (~340 max tokens × 3 doors on `deepseek-v4-flash-0731`).

---

## 7. What the code cannot do as stated (brief item 7)

### Finding 7.1 — `citizenVoice.js` cannot be `require()`d, and `canvass({ neighborhood })` mismatches `hood` in `validateDatawakeMoves` and downstream readers
- **Pointers:** `scripts/citizenVoice.js:461-510`; `scripts/cron-civic-run.js:3152-3155`; `scripts/civicProblemContinuity.js:19`; `scripts/buildCivicOfficeSlice.js:982`
- **Input:**
  1. `seatWake.js` runs `const cv = require('./citizenVoice')` to call `voiceOne` / `wakeForInterview`.
  2. The tool passes `{ type: 'canvass', neighborhood: 'East Oakland', ask: '...', answered: [...] }` to `validateDatawakeMoves`.
- **What breaks:**
  1. `scripts/citizenVoice.js:461-510` has **no `require.main === module` guard and no `module.exports`**. Requiring it immediately runs the CLI IIFE and calls `process.exit(1)`. It must be guarded and export `voiceOne` / `wakeForInterview` (plus a `clearRunCache` helper for tests).
  2. `validateDatawakeMoves` (`cron-civic-run.js:3153`) checks `m.hood` (`canvass-missing-hood`), and both `civicProblemContinuity.js:19` (`names = [p.hood]`) and `buildCivicOfficeSlice.js:982` (`'canvass ' + p.hood`) read `payload.hood`. The tool executor must map `input.neighborhood` → `hood` (folded canonical hood name) before validating and filing, or every canvass move is rejected and both readers break.
