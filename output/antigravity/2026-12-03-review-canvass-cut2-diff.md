# Adversarial Review — Council Door-Knock, Cut 2 (`cut2.diff`)

- **Reviewer:** Antigravity (agy)
- **Date:** 2026-12-03
- **Brief:** `docs/for-claude-review/2026-12-03-es-brief-agy-canvass-cut2-diff.md`
- **Scope:** `output/engine-sheet/2026-12-03-t11-canvass/cut2.diff` (commit `bae329301` on `main` — `lib/citizenPage.js`, `scripts/buildLivesSlice.js`, `scripts/canvassDoors.js`, `scripts/citizenVoice.js`, `scripts/cron-civic-run.js`, `scripts/scanCitizenPages.js`, `scripts/seatWake.js`)
- **Mode:** Read-only code & diff inspection (no tests run, no scripts executed, no code edited)

---

## Verdict: `SHIP-WITH-FIXES`

With `CANVASS_LIVE` empty, the cut is completely inert on live runs. Before flipping any seat onto `CANVASS_LIVE`, two real bugs should be fixed: (1) `namedDoors` does not deduplicate `people`, allowing one knock to wake the same resident twice in parallel; and (2) `generate()`'s `r.json().catch(...)` swallows `AbortSignal.timeout(90000)` if a response stalls after headers, letting a 429/5xx stall retry up to 290 s and blow past the seat loop's 180 s timeout. Three minor edge cases / label callouts (including `CANVASS` admission into `buildVoicesSlice` and `buildCitizenWeekDigest`) are also documented below.

---

## Findings

### 1. [BUG — Medium] `namedDoors` does not deduplicate `people`, so naming one resident twice wakes them twice in parallel

- **Location:** `scripts/canvassDoors.js:135-142`, `scripts/canvassDoors.js:159-171`, `scripts/seatWake.js:730-731`
- **Input:** A seat calls `canvass` with `people: ['POP-00123', 'POP-00123']` or `people: ['Maya Lin', 'POP-00123']` (where `POP-00123` is Maya Lin in that neighborhood).
- **What breaks:** `namedDoors` maps each entry of `people` independently without deduplicating matched residents by `POPID`. `knockDoors` then runs `Promise.all(plan.map(...))`, calling `voiceOne` twice concurrently for the same resident — paying two OpenRouter calls, returning two different answers from the same person in `doorsText` and `rec.canvass`, and recording the same `POPID` twice in `payload.answered` (`seatWake.js:730`). At `commitDoors` (`canvassDoors.js:197-200`), the first answer records and `already.add(x.popid)` skips the second, silently dropping one of the two answers the councilmember was handed.
- **Duplicate-name note (`canvassDoors.js:139`):** Three live `(hood, name)` pairs in `output/simulation_ledger_snapshot.jsonl` have two living shaped adults with the exact same name in the same neighborhood (`Downtown`: Bruce Wright `POP-00965`/`POP-01085`; `Adams Point`: Elijah Campbell `POP-00969`/`POP-01217`; `Ivy Hill`: Victor Baker `POP-01198`/`POP-01227`). `residents.find(...)` deterministically picks the lowest `POPID` (because `residentsAtHome` sorts by `POPID`), which is clean enough for a name lookup, though she has no way to tell if she meant the other one unless she passes the `POPID`.
- **Fix:** Deduplicate matched `POPID`s in `namedDoors` (skipping or collapsing a second reference to a resident already in `plan`).

---

### 2. [BUG — Medium] `AbortSignal.timeout(90000)` is swallowed by `r.json().catch(...)` on post-header stalls, and retries reset the 90 s clock

- **Location:** `scripts/citizenVoice.js:163-178`, `scripts/canvassDoors.js:64, :163-170`
- **Input:** OpenRouter sends HTTP 502/503/429 (or 200) headers, then stalls while streaming the response body until `AbortSignal.timeout(90000)` fires during `await r.json()`.
- **What breaks:** When the timeout fires during `fetch(...)`, `TimeoutError` escapes `generate()` and is caught per door at `canvassDoors.js:168` (`{ popid, name, reached: false, fault: e.message }`). However, if the abort fires during `await r.json()`, line `173` catches and discards the `TimeoutError`:
  `j = await r.json().catch(() => ({ error: { code: r.status, message: 'unreadable reply (HTTP ' + r.status + ')' } }));`
  When `r.status` is `429` or `>= 500`, line `175` treats that swallowed timeout as a retryable provider-busy error and retries up to 2 more times (`BUSY_WAITS_MS = [5000, 15000]`), each with a fresh 90 s `AbortSignal.timeout`, letting a single door hang for up to `3 × 90 s + 20 s = 290 s` — exceeding `cron-civic-run.js:4354`'s 180 s seat-loop timeout. (On a stalled HTTP 200 body, it still fails out of `generate`, but with the misleading message `'voice: unreadable reply (HTTP 200)'` instead of a timeout.) Even without a body stall, `timeoutMs` is per attempt rather than per door total.
- **Fix:** In `citizenVoice.js:173`, rethrow abort/timeout errors (`e && (e.name === 'TimeoutError' || e.name === 'AbortError')`) instead of folding them into `{ error: { code: r.status } }`, and optionally share one `AbortSignal.timeout(timeoutMs)` across the retry loop so `DOOR_TIMEOUT_MS` caps the whole door call.

---

### 3. [MINOR] `canvassMove` locks out the wake's canvass slot and spends a move even when 0 doors answer (e.g., all 3 doors time out)

- **Location:** `scripts/seatWake.js:704-710`, `scripts/seatWake.js:721-732`
- **Input:** Seat calls `canvass` on a valid hood in her district; all 3 doors fail with OpenRouter timeouts (`fault` set, `answered.length === 0`) or the hood has no adults at home (`k.none`).
- **What happens:**
  - `state.moves++` ran at `seatWake.js:708` before `canvassMove`, so a refused canvass (bad hood, missing `ask`, or `knock()` throwing) spends 1 of her `MOVES_PER_WAKE` (3) moves — consistent with all other move tools in `seatExecutor`, and `state.canvass` stays empty so she can retry.
  - A second canvass after a knock hits `if (name === 'canvass' && state.canvass.length) return CANVASSED;` at `:706` **before** `state.moves++`, so it does not spend a move (it only spends 1 `openRouterToolLoop` call, which `LOOP_CALLS` budgets headroom for).
  - However, when `knock()` returns 0 answers (`answered.length === 0`), line `:729` still pushes to `state.canvass` (tripping `CANVASSED` for the rest of the wake) while line `:731` skips `state.accepted.push(...)`. For an empty hood that is arguably faithful ("you knocked, nobody was home"), but when all 3 doors fail due to transient provider faults (`k.doors.every(x => x.fault)`), she loses both her 1-per-wake canvass and 1 move with nothing filed.

---

### 4. [MINOR] `residentsAtHome` vs `buildPool` age source and pool-membership gap

- **Location:** `scripts/canvassDoors.js:72, :120-125, :158`, `lib/wakePerception.js:665-667, :692`
- **Input:** (a) A run whose `--cycle` is in a different sim year than `simulation_ledger_snapshot.jsonl`'s `currentCycle()` (e.g., year-rollover boundary `C156 → C157` or historical trial); or (b) a resident present on the snapshot who is missing from the live `Simulation_Ledger` tab or whose `DialState` is non-blank (`!blank(r.DialState)`) but `< 5` chars or unparseable by `dials.currentDials()`.
- **What breaks:**
  - (a) `residentsAtHome` derives age from `simYearFromCycle(cycle)` (`canvassDoors.js:72`), whereas `buildPool` derives `c.age` from `currentSimYear()` (`lib/wakePerception.js:692`, read from the snapshot's cycle). They match during normal live runs (both 2042 for C105–C156), but diverge by 1 year across a sim-year boundary.
  - (b) A resident drawn from the snapshot who is absent from `buildPool` throws `POP-XXXXX not voiceable` in `voiceOne` (`citizenVoice.js:260`); `knockDoors:168` catches it per door and degrades to `{ popid, name, reached: false, fault }`, so nothing crashes, though it consumes one of the 3 draw slots. (Verified on today's live snapshot: 0 non-blank unparseable `DialState` rows out of 1,084.)

---

### 5. [OBSERVATION — Label scope] `CANVASS` is admitted by `buildVoicesSlice` and `buildCitizenWeekDigest` (confirm intended)

- **Location:** `scripts/scanCitizenPages.js:60, :66`, `scripts/buildLivesSlice.js:85-98`, `scripts/buildVoicesSlice.js:45`, `scripts/buildCitizenWeekDigest.js:148, :230`
- **What happens:**
  - **Admitted (as intended):** `scanCitizenPages.js:60, :66` (`SLOT_RE`, `DAY_SPLIT_RE`), `lib/citizenPage.js:11` (`OWN_WORDS_SLOT_RE`), `scripts/buildLivesSlice.js:98` (`SLOT_WORD.CANVASS = 'to their councilmember at the door'`).
  - **Kept out (as intended):** `lib/jobStatementRows.js:35` (`JOB_DAYPARTS = ['CIVIC', 'directive', 'journal']` — M16's working-day term never sees `CANVASS`); `scripts/extractBondsFromWakes.js:267` (`WAKE_DAYPARTS` default excludes `CANVASS` unless `--all-dayparts` is passed).
  - **Also admitted (flagging against brief item 7):**
    1. `scripts/buildVoicesSlice.js:45` calls `lives.pageSlot(d.slot, 'voices', every)` with `EVERY_PAGE = true` (`buildLivesSlice.js:85, :90`), which tests `scan().SLOT_RE.test(s)`. Because `cut2.diff` added `CANVASS` to `SLOT_RE`, **`buildVoicesSlice` (Ines Sorensen) admits `CANVASS`** (credited `'to their councilmember at the door'`). That aligns with builder 2026-10-30 ("everything should be available to the media, I think Ines and Tamsin should have access to all this") and 2026-12-03 ("Yes, quotable, credited to the door"), but does **not** keep `CANVASS` out of `buildVoicesSlice`.
    2. `scripts/buildCitizenWeekDigest.js:148` only excludes `isJobDaypart(r[ri.kind])` and `isFilingRow(rf)`. Because `CANVASS` is not in `JOB_DAYPARTS`, **`buildCitizenWeekDigest` admits `CANVASS` rows** from `Reflection_Intake` into citizens' weekly reflections (without the `+3` salience bonus at `:230`, which checks `CONVO|DISCORD|INTERVIEW|DEBATE`).
  - **Direct `'PRESS'` matches:** Grepped all of `phase*/`, `utilities/`, `lib/`, `scripts/`, `dashboard/`. The only other `'PRESS'` check is `buildCitizenWeekDigest.js:28` (`isFilingRow`: `rf.kind === 'PRESS' && rf.event === FILED_TAG`), which targets reporters' `filed:` lines and should not match `CANVASS`. Nothing matching `PRESS` misses a door answer it should see or misclassifies one.

---

## Brief Checklist — Verified Clean

1. **Inert with `CANVASS_LIVE` empty (`scripts/seatWake.js:31`, `scripts/cron-civic-run.js:4332-4337`):**
   - `CANVASS_LIVE` is empty; with `--canvass` absent, `canvassOn` is `false`, `doors` is `null`, and `toolsFor` emits the byte-for-byte prior toolset.
   - If a model calls `canvass` when unoffered, `seatWake.js:705` (`if (name === 'canvass' && !o.doors) return 'unknown tool ' + name;`) returns the exact prior unknown-tool reply without incrementing `state.moves` or touching `state.canvass`/`accepted`/`rejected`.
   - `require('./canvassDoors')` at `cron-civic-run.js:4333` has zero load-time side effects: top-level only requires `fs`, `path`, `crypto`; `citizenVoice` is required lazily inside `voiceKit()` only when `knockDoors` or `commitDoors` runs.
2. **`citizenVoice.js` as a module (`scripts/citizenVoice.js:49-92, :105-122, :483-496`):**
   - CLI memoization: `if (require.main === module) { installReadMemo(); (async () => { ... })(); }` installs the memo synchronously before `buildPool`, `coResidents`, or `once()` makes any sheet read.
   - `withReadMemo(fn)` (`:89-92`) restores `sheets.getRawSheetData`, `sheets.getSheetAsObjects`, and `memoOn = false` inside `finally`, so throws always restore the originals.
   - No concurrent sheet reads during doors: `runDatawake` (`cron-civic-run.js:4525-4545`) runs seats sequentially (`for ... await`), and `openRouterToolLoop` runs tool calls sequentially.
   - `process.argv` reads at load (`:105-121, :320`): `DRY`, `JSON_OUT`, `RECORD`, `EVIDENCE_BOUND`, `MODEL` are only used in `runBatch` and the `require.main === module` CLI block — never in `voiceOne`, `wakeForInterview`, or `recordSaid`. `SEAT_FILE_ARG`/`REPORTER_WAKE`/`REPORTER_SEAT` and `--no-essence` do not collide with any `cron-civic-run.js` flag, and `woke` (`ownWake`) takes precedence over both in `voiceOne`.
   - `require.main === module` guard: grepped every reference to `citizenVoice` across the repo — all CLI callers (`cron-desk-run.js:612`, `reporterWall.js`, etc.) spawn it as a subprocess (`execFileSync('node', ...)`); none `require` it expecting CLI execution.
3. **`recordSaid` split (`scripts/citizenVoice.js:330, :357-475`):**
   - Diffed the extracted `recordSaid` against the old `voiceOne` record block line by line: every variable from `voiceOne`'s scope (`c`, `said`, `ask`, `cycle`, `daypart: label`, `bondPairs`, `preText`, `preKind`, `preScore`, `preMax`, `pageKey`) is passed and behaves identically for `--record-text` `filed:` and `graded:` lines.
   - New return fields on `voiceOne` (`spoken`, `abstain`, `bondPairs` at `:330`): verified neither `runBatch` nor `--json` (`:537`) spreads or serializes `r` whole.
4. **The draw — hospital & custody rules (`scripts/canvassDoors.js:67, :105-113`):**
   - `Hospital_Ledger`: checking `blank(r.DischargeCycle) && blank(r.Outcome)` is verified right against live `output/beats/Hospital_Ledger.jsonl` — all 3 discharged rows carry `StatusNow: "active"` alongside non-blank `DischargeCycle` and `Outcome: "recovered"`, so this excludes all 3 without relying on `civicPetitions.js`'s `OPEN_CARE` status set (which would miss an active admission whose `StatusNow` is `"active"`).
   - `Judicial_Ledger`: `CUSTODY_RE = /^(pending|held)$/i` matches `scripts/beatSliceKit.js:472` `CUSTODY_STATES` (right for "not at home"; live `Judicial_Ledger.jsonl` has 0 rows).
   - Named resident outside her hood returns `{ asked: w }` → `{ name: w, reached: false }` ("could not be reached", never revealing why). POPID matching is case-insensitive (`.toUpperCase()`), and `buildPool` (`lib/wakePerception.js:684`) stores `popId` uppercase.
5. **Writes only after her wake (`scripts/cron-civic-run.js:4346-4419`, `scripts/canvassDoors.js:184-213`):**
   - Attempt 1 knocks then fails → Attempt 2 constructs a fresh `seatExecutor` (`:4348`), nothing was written (`record: false`), nothing carries over, and Attempt 2 draws the same seed and doors.
   - Wake throws after the loop (`:4363, :4366`) or `--no-write` (`:4389-4396`) → exits before move ledger and `commitDoors`; zero writes.
   - Position wall fails (`:4405-4411`) → caught in its own `try/catch`; `commitDoors` still runs at `:4415` because her wake (`outPath` + move ledger) already landed at `:4401-4402`.
   - `commitDoors` dedupe (`canvassDoors.js:192-200`): reads `Reflection_Intake` fresh (outside `withReadMemo`), checks `Daypart === 'CANVASS' && Number(Cycle) === Number(o.cycle)`, skips existing rows, and adds recorded POPIDs to `already`.
   - Second wake same Cycle (`knockedThisCycle` at `canvassDoors.js:207-213`): verified `loadMoveLedgerFolded` (`cron-civic-run.js:3692`) merges per-field (`Object.assign({}, byId.get(m.moveId), m)`), and Sunday fold status lines carry no `payload` — so `m.payload.answered` survives the fold intact.
6. **The gate and its readers (`scripts/cron-civic-run.js:3549-3551, :1550-1554, :3733-3736`, `scripts/civicProblemContinuity.js:12, :19`, `scripts/buildCivicOfficeSlice.js:982`):**
   - `validateDatawakeMoves` checks `m.hood`, `ctx.geographyIssue`, and `hoodAuthorityReason`.
   - `civicProblemContinuity.js` (`p.hood`), `buildCivicOfficeSlice.js:982` (`'canvass ' + p.hood`), Mara's `renderWeekday` (`JSON.stringify(shown)`), and the Sunday fold (ignores `canvass`) all handle `{ hood, note, answered }` cleanly.
7. **Puppet check (`scripts/seatWake.js:667-671`, `scripts/citizenVoice.js:275-276`, `scripts/canvassDoors.js:155, :176-179`):**
   - Purely factual tool description, door framing, and return text; no steer on when to canvass or what a resident should say.
8. **Sheets quota (`scripts/canvassDoors.js:156-173`, `scripts/citizenVoice.js:58-86`):**
   - Three doors in parallel share one `withReadMemo` (`memo`, `objMemo`) and `RUN_CACHE` (`once()`), so each sheet tab is read once per seat knock (~6–8 reads/seat; 3 sequential seats ≈ 18–24 reads/morning plus 1 fresh `Reflection_Intake` read and up to 3 appends per seat at `commitDoors`), well inside the 60/min quota and backed by `QUOTA_WAITS_MS` retry.
9. **The guard (`.claude/hooks/civic-gate-guard.sh`):**
   - Verified every added line in `scripts/cron-civic-run.js` in `cut2.diff` against `GATE_RE`: **0 hits**.
   - The new refusal lines in `scripts/seatWake.js:723-728` (`canvass-missing-ask`, `canvass-unavailable(...)`) are outside `SCOPE_RE` and already belong to the `ALLOWED_RE` input-unreadable class (`missing`, `unavailable`); none is a policy/idea gate.
