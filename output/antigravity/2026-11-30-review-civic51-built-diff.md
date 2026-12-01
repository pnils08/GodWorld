# Review: civic.51 Built Diff (`0704d555e..HEAD`)

**Diff:** `git diff 0704d555e..HEAD` (13 in-scope files, `+723 / -14`, plus test files inspected read-only)
**Brief:** [2026-11-30-es-brief-agy-civic51-built-diff.md](file:///root/GodWorld/docs/for-claude-review/2026-11-30-es-brief-agy-civic51-built-diff.md)
**Prior Review:** [2026-11-30-review-civic51-motion-plan.md](file:///root/GodWorld/output/antigravity/2026-11-30-review-civic51-motion-plan.md)
**Scope:** Read-only code audit; sandbox not fired or synced; no live Sheet, Drive, or OpenRouter calls executed.

## Verdict: HOLD

Two defects break first live use and accepted seat proposals once `civicMotionsOn = 1`, and neither is caught by the current test suite:
1. `scripts/civicFloor.js:204` passes a 1-indexed `head.length + 1` column index to `lib/sheets.js:appendColumns` (which is 0-indexed), exceeding the `resizeSheet` column count on the first `--apply` self-arm of `Ballots` and `Mold` (masked because `scripts/civicFloor.test.js:129` ignores `col` and `resizeSheet`).
2. `scripts/cron-civic-run.js:3131,3199` accepts weekday district proposals naming child neighborhoods and writes unfolded names to `moves_c<N>.jsonl`, where `motionProposalTest` hides them from the Sunday fold and `scripts/civicFloor.js:57-63` rejects them as outside the district.

---

## Findings (ordered by severity)

### 1. [HIGH · Attack 1 & 7] `civicFloor.js:204` passes `head.length + 1` to 0-indexed `appendColumns` — self-arm crashes on first live `--apply`

- **Files:** `scripts/civicFloor.js:201-206`, `lib/sheets.js:509-529,624-634`, `scripts/civicFloor.test.js:129` (compare existing caller `scripts/seedNeighborhoodDistrict.js:108-109`: `appendColumns(SHEET_NAME, 1, header.length, ['District'])`).
- **Mechanism:**
  - `lib/sheets.js:509` documents `@param {number} startCol - Column index to start (0-indexed)` and calls `columnIndexToLetter(startCol)` (`0 -> 'A'`, `47 -> 'AV'`, `48 -> 'AW'`, `49 -> 'AX'`).
  - `scripts/civicFloor.js:203` calls `sheets.resizeSheet('Initiative_Tracker', head.length + needCols.length, null)`. When a 48-column tracker (`A..AV`, indices `0..47`) is missing `['Ballots', 'Mold']`, `resizeSheet` sets `columnCount = 50` (`A..AX`, indices `0..49`).
  - `scripts/civicFloor.js:204` immediately calls `sheets.appendColumns('Initiative_Tracker', 1, head.length + 1, needCols)` — passing `startCol = 49` (`AX`) for a 2-column write (`AX1:AY1`, columns `49` and `50`).
- **Input -> What breaks:**
  - First `civicFloor.js --apply` (or hourly `--stage=tick --apply` once `civicMotionsOn = 1`) against any `Initiative_Tracker` lacking `Ballots` and `Mold` whose grid width is `<= head.length + needCols.length` (the exact case `resizeSheet` exists to handle).
  - Sheets API rejects `values.update` at `Initiative_Tracker!AX1` (`2` columns on a `50`-column grid exceeds `Max columns: 50`), aborting `civicFloor.run` before writing any ballots or minting any row (`runTick` catches non-fatally and repeats the crash every hour).
  - Even if the tab happened to hold spare empty grid columns (`>= 51`) or only 1 column were appended, column `48` (`AW1`) is left blank while `Ballots` lands in `49` (`AX1`), whereas `scripts/civicFloor.js:205` executes `head = head.concat(needCols)` putting `'Ballots'` at index `48` — causing `appendRows` (`L240`) to write newly minted rows' `Ballots` JSON into the blank `AW` column instead of `AX`.
  - **Why missed (`Attack 7`):** `scripts/civicFloor.test.js:129` mocks `async resizeSheet() {}` as a no-op and `async appendColumns(tab, row, col, hs) { hs.forEach(h => tracker[0].push(h)); }`, ignoring both `col` and grid bounds.

### 2. [HIGH · Attack 4 & 1] Child-neighborhood proposals are accepted by `validateDatawakeMoves`, skipped by the Sunday fold, and rejected by `civicFloor`

- **Files:** `scripts/cron-civic-run.js:3065-3078,3130-3134,3199,3271-3274`, `scripts/civicFloor.js:57-63,213-217`, `scripts/civicSeat.js:82-84`, `lib/districtMap.js:23-47` (compare `scripts/applyTrackerUpdates.js:767`).
- **Mechanism:**
  - `validateDatawakeMoves` (`scripts/cron-civic-run.js:3131`) checks district authority via `hoodAuthorityReason(office, h, c2p)` (`L3066`), which folds child neighborhoods (`childToParent`) to their canonical parent before checking `getDistrictForNeighborhood`, and then writes the **unfolded** `r.hoods` (`proposeHoods`) into `moves_c<N>.jsonl` (`L3199`).
  - `motionProposalTest` (`scripts/cron-civic-run.js:3271-3274`) matches those moves by `agentDir` + `payload.category` in `molds`, so `foldMovesIntoDecisions`, `runClose` (`clerkCandidates`), and `runDirective` (`pendingProposals`) all skip them.
  - `scripts/civicFloor.js:57-63` checks `turf = civicSeat.districtHoods(seat.district)` (the 22 canonical parent names from `lib/districtMap.js` with no `childToParent` fold) and rejects any `hoods` entry not literally in `turf`.
- **Input -> What breaks:**
  - A district seat files `{ type: "propose", category: "event", reach: "hood", hoods: ["Coliseum"] }` (for `COUNCIL-D5` -> parent `East Oakland`) or `"Old Oakland"` (for `COUNCIL-D2` -> parent `Downtown`).
  - `validateDatawakeMoves` accepts the move (`status: 'pending'` in `moves_c<N>.jsonl`), the Sunday fold leaves it untouched, and `civicFloor.js:63,215` rejects it on the first post-`N+1` tick with `outside D<n>: <child>` (`status: 'rejected'`).

### 3. [MEDIUM · Attack 4 & 1] Live `World_Config` vs fire-time `Civic_Motion_Config.jsonl` split strands accepted moves on mid-week switch-off

- **Files:** `scripts/civicFloor.js:134-141`, `scripts/dumpBeatTabs.js:239,250`, `lib/civicMolds.js:60-68`, `scripts/cron-civic-run.js:3123,3271-3274,4090,4799`.
- **Mechanism:**
  - `civicFloor.js` reads `civicMotionsOn` and `civicMold_*` **live** from `World_Config`.
  - `buildCivicOfficeSlice.js:1233`, `validateDatawakeMoves` (`cron-civic-run.js:4090`), and `motionProposalTest` (`cron-civic-run.js:3272`) read `output/beats/Civic_Motion_Config.jsonl` via `loadMoldsFromBeats`.
  - `dumpBeatTabs.js:239,250` writes `Civic_Motion_Config.jsonl` **only at engine fire**; hourly `trackerSnapshot.refreshFromLive` (`cron-civic-run.js:4799`) refreshes `Initiative_Tracker` only.
- **Input -> What breaks:**
  - If `World_Config.civicMotionsOn` was `1` at fire `N+1`'s `dumpBeatTabs` (so `Civic_Motion_Config.jsonl` says `on: true`) and is flipped `1 -> 0` on `World_Config` before the floor / Sunday chain runs — or flipped `1 -> 0` mid-week after seats already filed mold `propose` moves with `budget: undefined` in `moves_c<N>.jsonl`:
    - `civicFloor.js:137` reads live `World_Config` (`0`) and closes without minting or marking `status: 'floor'`.
    - `motionProposalTest` (`L3272`) reads `Civic_Motion_Config.jsonl` (`on: true`) and excludes those exact moves from `foldMovesIntoDecisions`, `clerkCandidates`, and `pendingProposals`.
    - **Result:** Accepted mold moves sit in `moves_c<N>.jsonl` with `status: 'pending'` — neither the floor nor the Sunday fold ever acts on them.

### 4. [MEDIUM · Attack 2] Inline `runTick` wiring can stall an unrelated tick for up to 27 minutes and permanently mutes seats after 6 failed hourly calls

- **Files:** `scripts/cron-civic-run.js:949,4667-4690,4701-4775,4799`, `scripts/civicFloor.js:19,154,167-187,199`.
- **Mechanism & Input -> What breaks:**
  1. **27-minute blocking before unrelated tick work (`cron-civic-run.js:4667-4676`, `949`, `civicFloor.js:167-187`):** `runTick` awaits `civicFloor.run(...)` **before** resuming a partial directive commit (`L4679`), checking `state.stages.apply.status === 'done'` (`L4686`), launching the Sunday chain (`L4701`), polling `batchCollectHearing` (`L4724`), running `close-det`/`apply` (`L4740,4756`), or running `trackerSnapshot.refreshFromLive` (`L4799`). `civicFloor.js:167` asks missing seats sequentially using `callOpenRouter` (`timeout: 180000` at `cron-civic-run.js:949`). When `civicMotionsOn = 1` and >=1 item is on the floor, an unresponsive OpenRouter endpoint across 9 seats stalls all downstream tick stages for up to `9 * 180s = 27` minutes.
  2. **6-try Cycle mute (`civicFloor.js:19,172`):** A transient 6-hour OpenRouter outage or misconfigured `OPENROUTER_API_KEY` increments `state.calls[seat].tries` to `MAX_TRIES = 6` across 6 hourly ticks, after which that seat is never asked again for the remainder of that Cycle (`L172`), even if the API recovers in hour 7.
  3. **Unguarded `floor_c<N>.json` parse (`civicFloor.js:154`) & dry-tick file write (`civicFloor.js:199`):** A truncated/corrupt `floor_c<N>.json` throws `JSON.parse` before any check on every hourly tick of that Cycle (`runTick` catches non-fatally). On dry ticks (`!APPLY`, `noCalls: true`) when `plan.items.length > 0`, `civicFloor.js:199` still writes `floor_c<N>.json` (and `cron-civic-run.js:4674` sets `state.floor` before `saveWeekState`), so dry ticks are not disk-read-only when items exist.
  - **Clean paths verified:** When `civicMotionsOn = 0` or pre-civic.51 `World_Config` lacks `civicMotionsOn`, `civicFloor.js:136-139` returns after 1 `World_Config` read with 0 model calls and 0 writes (`civicFloor.test.js:145-153`). When the sheet is unreachable, `cron-civic-run.js:4676` catches and logs `[tick][floor] failed (non-fatal)` and continues `runTick`.

### 5. [MEDIUM · Attack 3] All-ballots-in with `< 5` `YES+NO` (e.g., `>= 5 ABSTAIN`) traps a motion in a permanent `pending-vote` re-date loop

- **Files:** `scripts/civicFloor.js:18,37-46,158-169,231-233`, `phase05-citizens/civicInitiativeEngine.js:180-189`.
- **Mechanism:** `VOTES` (`['YES', 'NO', 'ABSTAIN']`) includes `'ABSTAIN'`, so `civicFloor.js:159-160` treats `'ABSTAIN'` on a waiting row's `Ballots` cell as a cast ballot (`need` becomes empty at `L169`). Meanwhile `civicMotionStep_` (`civicInitiativeEngine.js:180`) checks `tally.yes + tally.no < cfg.votesNeeded` (`5`) to hold the vote.
- **Input -> What breaks:** A motion collects e.g. `2 YES, 2 NO, 5 ABSTAIN` across 9 seats. Fire `N+2` does not hold the vote, leaves `Status = 'pending-vote'`, and appends `vote not held` to `Notes`. Next tick (`cycle = N+2`), `civicFloor` sees all 9 seats answered (`asked = 0`), sees `Number(cur.r.VoteCycle) !== voteCycle` (`N+2 !== N+3` at `L231`), and bumps `VoteCycle` to `N+3` with the identical `Ballots` cell. Because `ABSTAIN` seats are never re-asked, this repeats every Cycle indefinitely.
- *(Ordinary `< 5` partial-response case works as intended: `'NO-CALL'` is not in `VOTES`, so failed/unanswered seats ARE asked again in `N+2` with a fresh `floor_c(N+2).json` (`tries: 0`) while prior `YES`/`NO` votes from `r.Ballots` carry over.)*

### 6. [MEDIUM · Attack 1] Concurrent ID allocation race when `civicFloor` runs outside the chain lock or alongside `--stage=close` / `applyTrackerUpdates.js`

- **Files:** `scripts/civicFloor.js:218-246`, `scripts/createInitiative.js:75-84`, `scripts/applyTrackerUpdates.js:613,789-795`, `scripts/cron-civic-run.js:4198,4669`.
- **Mechanism & Input -> What breaks:**
  - Inside `cron-civic-run.js`, `--stage=tick` yields the floor step when `chainLockHeld(cycle)` is present (`L4669`). However, only `runChain()` takes the lock (`L4198`) — `--stage=close` and direct `node scripts/applyTrackerUpdates.js --apply` do not, and direct CLI `node scripts/civicFloor.js --cycle N --apply` does not check `chainLockHeld`.
  - Because `applyTrackerUpdates.js:613,789-795` computes candidate IDs from its initial `trackerRows` snapshot while `civicFloor.js:218,235-240` calls `nextInitiativeId` against its `fresh` read, running `civicFloor --apply` concurrently with candidate minting in `applyTrackerUpdates --apply` causes both to allocate and append the **same** `INIT-(max+1)`.

### 7. [LOW · Attack 5] Same-cycle underfunded re-fire delivers 100% pass effect despite partial appropriation

- **Files:** `phase02-world-state/applyInitiativeImplementationEffects.js:449-463,1261-1268` (`planMotionEffect_`).
- **Mechanism & Input -> What breaks:** On a passed motion's first landing fire (`age = 1`), if `City_Treasury` can fund only part of `mold.cost` (e.g., `$5M` of `$20M`), `APPROPRIATION` (`-5000000`) and `BudgetTotal = 20000000` / `BudgetRemaining = 5000000` commit at Phase 10, while `mFunded` on fire 1 is computed at `L459` (`0.25`). If that same cycle (`age = 1`) is re-fired after Phase 10 committed (e.g., following a Phase 11 halt before `cycleCount` bumped), `treasury.appropriated[mId]` is `true` so `L452` skips re-charging (correct), **but** `planMotionEffect_` (`L1263`) gates `remaining / total` on `age > 1` — returning `funded: 1` (`100%` pass effect instead of `0.25`). *(On `engine.95` checkpoint/resume, `phase10-persistence/cycleCheckpoint.js:462-535` does NOT re-run Phase 2, so checkpoint/resume is safe.)*

---

## Per-Attack Verification Summary

### Attack 1: `scripts/civicFloor.js` writes
- **Decided / non-motion rows:** Skipped both in `planFloor` (`L38-40,50`) and on the fresh pre-write re-check (`L230`: `!isMotion(cur.r) || (st !== 'proposed' && st !== 'pending-vote')`).
- **Wrong sheet row:** Safe against concurrent row insertions during the 9 model calls — `L218-219` re-reads `Initiative_Tracker` (`freshById[id].sheetRow`) right before updating (`L232`).
- **Second mint of same proposal:** `minted` (`L35-36`) keys `[ProposingOffice, ProposedCycle, normName(Name)]` across all `Type = motion` rows (including decided/resolved), `L225` checks `state.minted[it.key]`, `L243` persists `floor_c<N>.json` immediately after `appendRows`, and `L245` appends `status: 'floor'` to `moves_c<N>.jsonl`. *(Exception: if a motion row were manually deleted from the sheet AND `appendMoveLedger` at `L245` failed while `floor_c<N>.json` was absent/reset.)*
- **Mint ID collision with `applyTrackerUpdates.js`:** **Finding 6** (`--stage=close` and direct CLI do not share `chainLock`).
- **Write after fire begun:** `L210-211` re-reads `World_Config.cycleCount` after model calls and aborts without writing if `nowCycle !== cycle`. *(Only a ~1s HTTP race remains between `L211` and `L240`.)*
- **Header self-arm (`resizeSheet` + `appendColumns`):** **Finding 1** (`startCol = head.length + 1` is off by one against 0-indexed `lib/sheets.js:appendColumns`).
- **`floor_c<N>.json` across ticks & Cycles:** Cycle-keyed (`floor_c<N>.json`), so per-Cycle call counters reset cleanly on re-floored Cycles; **Finding 4** covers corrupt-JSON and dry-run file write behavior.

### Attack 2: Tick wiring (`scripts/cron-civic-run.js:4667-4676`)
- **Finding 4:** `civicMotionsOn = 0`, unseeded `World_Config`, and unreachable Sheets are safe and non-fatal; however, an active floor with hanging OpenRouter can block unrelated tick stages for up to 27 min (`9 * 180s`), `MAX_TRIES = 6` permanently mutes a seat for the Cycle after a 6-tick outage, and dry ticks write `floor_c<N>.json` when items exist.

### Attack 3: End-to-end timing (`propose` after `N` -> floor after `N+1` -> count at `N+2` -> land `N+3..`)
- **Verified cycle-by-cycle:**
  1. Post-fire `N`: seat proposes mold -> `moves_c<N>.jsonl` (`cycle: N`, `status: 'pending'`). `civicFloor` for `N` reads `moveWeekForClose(N) = N - 1`, so it does not touch `moves_c<N>` yet.
  2. Post-fire `N+1`: `moveWeekForClose(N+1) = N` -> `civicFloor --cycle (N+1)` asks 9 seats, mints row with `Status: 'pending-vote'`, **`VoteCycle: N+2`**.
  3. Fire `N+2`: Phase 2 runs before Phase 5; `planMotionEffect_` sees `Status = 'pending-vote'` -> `{ active: false }` (no charge, no land). Phase 5 `civicMotionStep_` counts `Ballots` (`VoteCycle === N+2`):
     - If `yes + no >= votesNeeded`: sets `passed`/`failed`, `Outcome = PASSED/FAILED`, `VoteCycle = N+2`.
     - If `yes + no < votesNeeded`: keeps `'pending-vote'` and `VoteCycle = N+2`, logs `vote not held` once (`voteCycle === cycle` at `L182`). After fire `N+2`, `civicFloor --cycle (N+2)` sees the row on the tracker, keeps `YES`/`NO`/`ABSTAIN` from `Ballots` (`L159-160`), re-asks only `'NO-CALL'` seats (fresh `floor_c(N+2).json`, `tries: 0`), and bumps `VoteCycle` to `N+3`. **(Watch **Finding 5** if all 9 answered with `>= 5 ABSTAIN`.)**
  4. Fires `N+3 .. N+2+run` (`age = 1..run`): Phase 2 lands `mold.effects * strength * funded` (`strength = 1 * fade` or `failFactor * fade`, `fade = 1 - ((age - 1) / run) * 0.8`), charging `City_Treasury` once at `age === 1` on `passed`. On the final fire (`age === run`, e.g., `N+2+run`), Phase 2 lands fire `run` first, and Phase 5 `civicMotionStep_` (`cycle - voteCycle >= mold.run`) transitions the row to `Status = 'resolved'`. No double-land or premature resolve.

### Attack 4: Sunday close with floor open
- `motionProposalTest` (`cron-civic-run.js:3271-3274`), `foldMovesIntoDecisions` (`L3329-3330`), clerk (`L2604`), and directive (`L1405-1406`) all exclude `COUNCIL-D1..D9` mold proposals uniformly when `Civic_Motion_Config.jsonl` matches live `World_Config`.
- `loadCategoryMenu` (`buildCivicOfficeSlice.js:1231-1240`) and `datawakeUserPrompt` (`cron-civic-run.js:2904-2905`) show molds + no-budget rules only to `COUNCIL-D1..D9` when `on` is true; `validateDatawakeMoves` (`cron-civic-run.js:3123`) requires `^COUNCIL-D[1-9]$` and still enforces `reachHoods` + `hoodAuthorityReason` (rejecting `reach: 'all'` cleanly for district seats via `civicInterventionValidation.js:55`).
- `boardRowsFor` (`buildCivicOfficeSlice.js:900`) skips motions and `motionsBlock` (`L933-951`) lists active/decided motions accurately (minor UI quirk: a manually added `proposed` motion with blank `VoteCycle` prints `"vote at C"`, and a Monday-accepted `pending` motion prints `"awaiting the Sunday fold"` in `moveSummaryLine` until `civicFloor` marks it `'floor'`).
- **Two broken cases found:** **Finding 2** (child-hood proposals accepted at wake, excluded at close, then rejected by `civicFloor`) and **Finding 3** (mid-week `1 -> 0` flip strands accepted moves in `'pending'`).

### Attack 5: Engine half vs prior findings 1–7
Verified directly in the `.js` implementation (not plan prose):
- **Finding 1 (`preflightInputCheck.js`):** Fixed at `preflightInputCheck.js:122-123` (`['Status', 'AffectedNeighborhoods', 'Mold']` for `Type === 'motion'`).
- **Finding 2 (`civicInitiativeEngine.js`):** `'motion': 1` added to `CIVIC_TRACKER_TYPE_` (`L114`); `civicMotionStep_` (`L155-202`) runs above stage step (`L461-473`) with unconditional `continue` (`L472`), stamps `row[ix.voteCycle] = cycle` on decision (`L193`), override (`L787`) and renewal (`L886`) loops skip `civicIsMotionType_`, and `manualRunVote` (`L2626`) refuses motions. *(Note: if a hand-added `Type = motion` row runs before `civicFloor.js` ever creates `Ballots`/`Mold`, `civicMotionStep_` `L159` logs missing-column error to `Engine_Errors` cleanly without stopping the fire — unlike other columns, `civicInitiativeEngine.js` has no `ensureInitiativeMotionColumns_`.)*
- **Finding 3 & 4:** Replaced by `civicFloor.js` on `runTick` (see Findings 1, 4, 6).
- **Finding 5 (`Type = motion` readers):**
  - `updateCivicApprovalRatings.js:486` skips `motion` rows (`no silence` penalty).
  - `detectStuckInitiatives.js:198` and `generateBaselineBriefs.js:191` skip `motion` / unheld motions.
  - `petitionGateSweep` (`cron-civic-run.js:3441`) and `callVoteSweep` (`L3527`) skip `Type === 'motion'`. (`renewSweep` delegates to `renewRowIssue`, which requires `MayoralAction === 'signed'` + `Stage === 'Standing'|'Delivering'`.)
  - `civicInitiativeEngine.js:3918-3943` (`backfillInitiativeBudgets_`) leaves blank `Budget` rows untouched on motions.
  - `applyBusinessDynamics.js:738` interaction from prior Finding 5 (a failed motion pushing `neighborhoodEffects[hood].sentiment < 0` triggers `bizInitiativeStallDrag`) remains an intentional consequence of negative hood sentiment rather than a code bug.
- **Finding 6 (Treasury & `engine.95`):** `planMotionEffect_` scales `funded` by `BudgetRemaining / BudgetTotal` (`L1263`), charges treasury at `passed && age === 1` (`L1267`) guarded by `!treasury.appropriated[mId]` (`L452`), posts via `queueAppendIntent_` (`L885`) and `queueCellIntent_` (`L461-462`), and `resumeCore_` (`phase10-persistence/cycleCheckpoint.js:462-535`) never re-runs Phase 2. See **Finding 7** for the narrow same-cycle (`age === 1`) re-fire `funded` gap.
- **`resolved` timing:** Phase 2 runs before Phase 5 (`godWorldEngine2.js:674,735`); on fire `voteCycle + mold.run`, Phase 2 lands the final (`run`-th) faded effect while `Status` is still `passed`/`failed`, and Phase 5 `civicMotionStep_` transitions it to `resolved` immediately after.

### Attack 6: `ballotPrompt` (`scripts/civicFloor.js:78-89`)
- **No vote steering:** Neutrally states `votesNeeded` of 9, treasury pay + pass/fail rules, and `"Vote as yourself."` allowing `YES|NO|ABSTAIN`.
- **No engine/builder leaks:** Prompt and `lib/civicMolds.js:52-56` (`moldLine`) use plain civic terms (`Cycle`, `fading`, channel names); no implementation identifiers (`civic.51`, `World_Config`, `MAX_TRIES`) appear. (`"id \"MV-1\""` is present solely as the JSON key.)
- **No leaked unavailable numbers:** Shows only current-Cycle (`maxC`) `Neighborhood_Map` metrics for the seat's **own district** (`L165,176`) plus the mold's configured cost/effect line. On re-floored motions (`source: 'row'`), `planFloor` (`L45`) slices `Notes.split('\n')[0]`, stripping any `Cycle N: vote not held — ... D1 yes` lines appended by `civicInitiativeEngine.js:183` so seats are not shown how other seats voted earlier.

### Attack 7: Trick code / tests (`scripts/civicFloor.test.js`, `scripts/civicInitiativeVote.test.js`)
- **`scripts/civicFloor.test.js:129` masks Finding 1:** `resizeSheet()` is empty and `appendColumns()` ignores `col` and appends directly onto `tracker[0]`.
- **Untested engine paths:** Neither `civicFloor.test.js` nor `civicInitiativeVote.test.js` executes `civicMotionStep_` (`civicInitiativeEngine.js:155`) or `planMotionEffect_` (`applyInitiativeImplementationEffects.js:1248`) — `civicFloor.test.js:66` loads `civicInitiativeEngine.js` via `vm` solely to call `civicCountBallots_`. (`civicInitiativeVote.test.js` is untouched pre-existing `civic.49` tests.)
- **Missing edge-case tests in `civicFloor.test.js`:** child-hood `validateDatawakeMoves -> planFloor` handoff (Finding 2), mid-week `World_Config` vs `Civic_Motion_Config.jsonl` skew (Finding 3), multi-Cycle `< 5` ballot re-flooring + `>= 5 ABSTAIN` loop (Finding 5), `ballotPrompt` on a multi-line `Notes` retry row, and `callOpenRouter` / `MAX_TRIES` exhaustion.
- **No trick fallbacks or silent catches in production code**, except the noted `MAX_TRIES = 6` cycle mute and unguarded `JSON.parse(floor_c<N>.json)` (`L154`) in Finding 4.

---

## Local Verification Run (Pure Offline Only)

1. `node --check lib/civicMolds.js scripts/civicFloor.js scripts/cron-civic-run.js scripts/buildCivicOfficeSlice.js scripts/dumpBeatTabs.js scripts/preflightInputCheck.js scripts/engine-auditor/detectStuckInitiatives.js scripts/engine-auditor/generateBaselineBriefs.js` — **exit 0**.
2. `node --check phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/civicInitiativeEngine.js phase05-citizens/updateCivicApprovalRatings.js` — **exit 0**.
3. `node scripts/civicFloor.test.js` — **`civicFloor: 21 passed, 0 failed`**.
4. `node scripts/civicInitiativeVote.test.js` — **`civicInitiativeVote: 17 passed, 0 failed`**.
5. `node scripts/preflightInputCheck.test.js` — **`12 passed, 0 failed`**.
6. `node scripts/engine-auditor/detectStuckInitiatives.test.js` — **`61 passed, 0 failed`**.
7. `node scripts/cron-civic-tick.test.js` — **`76 passed, 0 failed`**.
8. `node scripts/cron-civic-game.test.js` — **`57 passed, 0 failed`**.
9. `node scripts/buildCivicOfficeSlice.test.js` — **`30 passed, 0 failed` (`ok civic office pack`)**.
*(Note: No script contacting live Sheets, Drive, OpenRouter, or the sandbox bench was run.)*
