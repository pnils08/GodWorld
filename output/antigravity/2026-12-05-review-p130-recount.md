# agy review — UNDOCKED board recount after the fire (pipeline.130)

- **Date:** 2026-12-05
- **Scope:** `output/engine-sheet/2026-12-05-p129/p130-if-behind.diff` (commit `3a464f87d`, `scripts/undockedStandings.js`); `docs/plans/2026-12-05-undocked-board-recount-after-fire.md` (§Design). Read-only inspection of code and local files only (no scripts, tests, sheet reads, model calls, or crontab changes run).
- **Verdict:** **SHIP-WITH-FIXES**

The `--if-behind` design is sound across all six attack surfaces. Once `World_Config.cycleCount` moves at the end of a fire (`flushCacheAndVerify_`), nothing in the engine writes `Undocked_Feed` or `undockedGamePointsFrom`, and all six downstream readers handle the post-recount `week: {}` state cleanly without double-counting. Three low-severity issues surfaced — all easy to harden before or alongside installing the `*/5` cron: the `FATAL` catch line lacks a timestamp for `logs/undocked-recount.log`, the fixed `standings.json.tmp` path has no PID suffix under concurrent runs, and `verify failed` (`startsWith('POP-')`) is stricter than `compute()` if a non-`POP-` ID ever lands in `Undocked_Feed`.

---

## Findings

### 1. [LOW] `FATAL` log line has no timestamp on a `*/5` cron (Attack 5)

- **Where:** `scripts/undockedStandings.js:353-355` (vs `:269, 273`)
- **Input:** `World_Config` read fails (Sheets API 503/429/network error) or `cycleCount` is unreadable while `*/5 * * * * ... >> logs/undocked-recount.log 2>&1` runs.
- **What breaks:** Lines `:269` and `:273` prefix `[standings <ISO>]`, whereas `:354` prints `[standings] FATAL: <msg>` with no timestamp. During an outage or credential lapse, `logs/undocked-recount.log` receives an un-timestamped `FATAL:` line every 5 minutes (12/hr), making it impossible to tell from the log when the failure window began or cleared.
- **Fix:** Include `new Date().toISOString()` in `:354` (`console.error('[standings ' + new Date().toISOString() + '] FATAL: ' + (e && e.message || e))`).

### 2. [LOW] Fixed `standings.json.tmp` and `POP-` verify asymmetry (Attack 1)

- **Where:** `scripts/undockedStandings.js:112-115, 311-318, 325, 346`
- **Input:**
  - (a) Two `undockedStandings.js` processes overlap (e.g., an operator runs `node scripts/undockedStandings.js` manually during a `*/5` recount, or a slow `20:30` `:30` startup overlaps).
  - (b) A row in `Undocked_Feed` with `TargetCycle <= cycle`, non-empty `EpisodeId`, and a `POPID` that does not start with `POP-`.
- **What breaks:**
  - (a) Both processes write and rename the exact same `SIDECAR + '.tmp'` (`:325, 330, 346`), creating a classic tmp-file race (`renameSync` `ENOENT` or torn JSON before rename).
  - (b) `compute()` (`:112-115`) accepts any non-empty `POPID`, while the verify step (`:315`) counts `String(r[1] || '').startsWith('POP-')`. If a non-`POP-` row exists, `writeGrown` (`:311`) rewrites `Undocked_Standings` every 5 minutes and `:317` throws `verify failed` before `fs.renameSync(tmp, SIDECAR)` (`:346`), keeping `airedThrough` behind forever. (Transient verify/network errors between `:311` and `:346` behave properly: `airedThrough` stays old and the next 5-minute run retries and heals.)
- **Fix:** Use `SIDECAR + '.tmp.' + process.pid` (cleaned up on error) for `(a)`. For `(b)`, count non-empty `r[1]` rows excluding header (`back.slice(1).filter(r => String(r[1] || '').trim()).length`) or enforce `/^POP-/` in `compute()`.

### 3. [LOW] `20:30` pre-lock startup window and PID reuse on stale `.orchestrator.lock` (Attack 2)

- **Where:** `scripts/undockedStandings.js:248-254, 268-274`; `scripts/cron-undocked-run.js:372-417`; `lib/sheets.js:53`
- **Input:**
  - (a) At `20:30:00`, both `cron-undocked-run.js` and `*/5` `--if-behind` launch in the same second when the board is behind (e.g., a fire landed at `20:26–20:29`, or on a pre-`/3` sidecar).
  - (b) A previous `cron-undocked-run.js` died via `SIGKILL`/OOM/reboot leaving `.orchestrator.lock`, and the OS reused that PID for another live process.
- **What breaks:**
  - (a) `cron-undocked-run.js` runs `currentCycle()` (`:372`), `dials.read()` (`:377`), and `loadCast(cycle)` (`:379`, up to 60s retry on `Undocked_Draw` failure) **before** writing `.orchestrator.lock` (`:416`). Thus `--if-behind` at `20:30:00` sees `runHolding(RUN_LOCK) === false` and proceeds. Normally `--if-behind` finishes in ~2–5s, ~25+ minutes before `gateAndPush` (`:522`, after the flight + `ARRIVAL_WAIT_S = 300s`) and step 7 (`:460`). Only in the extreme case where `--if-behind` hung >5–25+ min in an untimed `lib/sheets.js` HTTP call (`:53`) could it write `standings.json` after step 7 and drop tonight's `week` entry. (If `--if-behind` finishes at `20:30:02` right before `--rescore-points` at `:431` and all pilots fail to fly so step 7 is skipped at `:455`, `airedThrough` already matches `cycle` and `--if-behind` won't pick up the rescored points — same as `cron-undocked-run.js` skipping step 7 today.)
  - (b) `runHolding(RUN_LOCK)` (`:253`) only calls `process.kill(pid, 0)`, so PID reuse causes `--if-behind` to log `standing down` every 5 minutes indefinitely and never recount after a fire until manual removal of `.orchestrator.lock` (matching `undockedEpisode.lockHeld` at `scripts/undockedEpisode.js:201-210`, which also blocks the 20:30 runner itself).
- **Note:** Both are edge cases; offsetting the cron off `:30` (e.g. `2-59/5 * * * *`) also avoids colliding with `:00`/`:30` crons (`cron-undocked-run`, `citizen-wake`, `gridironFeedQuestions`) at the exact second.

---

## Attack-by-Attack Verification

1. **The behind test (`boardBehind`, `scripts/undockedStandings.js:237-239`):**
   - `!(sidecar && Number(sidecar.airedThrough) === Number(cycle))` paired with `Number.isFinite(cycle) && cycle >= 1` (`:264`) handles `null` (absent/unreadable JSON), `UNDOCKED-STANDINGS/2` (`airedThrough` undefined → `NaN !== cycle`), `null`/`""` (`0 !== cycle`), behind (`118 !== 119`), ahead/rollback (`120 !== 119`), and numeric strings (`"119"`).
   - Verified via `git grep`: only `scripts/undockedStandings.js` writes `output/spacemolt-show/standings.json` (`airedThrough` has no other writer).
   - Verified live local `output/spacemolt-show/standings.json`: currently `"v": "UNDOCKED-STANDINGS/2"` (`computedAt: "2026-12-05T02:55:45.755Z"`, no `airedThrough`), confirming Plan Task 3's ordering (install cron after tonight's 20:30 run writes the first `/3` sidecar and 21:30 wake reads it).
   - See Finding 2 for `tmp` collision and `POP-` verify asymmetry.

2. **The lock stand-down (`runHolding`, `scripts/undockedStandings.js:248-254`):**
   - Dead-PID or junk `.orchestrator.lock` returns `false` (watcher does not wedge and never unlinks the runner's lock). Live-PID lock stands down cleanly before reading `Undocked_Feed`.
   - `cron-undocked-run.js` holds `LOCK` from `:416` through `--rescore-points` (`:431`), `flyOne` (`:446`), `gateAndPush` (`:522`), step 7 `undockedStandings.js` (`:460`), and step 8 `pageNights` (`:464`) until process exit (`:417`).
   - See Finding 3 for the pre-lock `20:30:00` startup window and PID reuse.

3. **The fire window (`phase01-config/godWorldEngine2.js`, `phase10-persistence/cycleCheckpoint.js`, `phase02-world-state/loadEventContentLedger.js`, `phase05-citizens/casinoLedgerEngine.js`, `phase05-citizens/generateCitizensEvents.js`):**
   - **Normal fire:** `ensurePipeline125Config_` (`godWorldEngine2.js:608`) seeds `undockedGamePointsFrom` before Phase 1. `advanceWorldTime_` (`:1075`) queues `World_Config.cycleCount` in `ctx.cache` without writing the sheet. `loadUndockedFeed_` (`Phase2-UndockedFeed`, `loadEventContentLedger.js:346-522`), `casinoLedgerEngine.js` (`:29-30, 907-917`), and `generateCitizensEvents.js` (`:4143-4172`) only read `Undocked_Feed` and `undockedGamePointsFrom`; none write `Undocked_Feed` or `World_Config`. `Phase10-CommitLedger` and `Phase10-ExecuteIntents` (`godWorldEngine2.js:959, 969`) and Phase 11 (`:979-986`) finish before `finally -> flushCacheAndVerify_` (`:996, 1104-1124`) flushes `cycleCount` to `World_Config`.
   - **Checkpointed fire (`engine.95`):** `checkpointGate_` (`godWorldEngine2.js:965`, `cycleCheckpoint.js:310-354`) sets `fire.lifecycle = 'checkpointed'`, so `finally` (`:995`) skips `flushCacheAndVerify_` — `cycleCount` does not move yet. `resumeCore_` (`cycleCheckpoint.js:466-551`) runs `Phase10-ExecuteIntents`, reloads `Simulation_Ledger`, runs Phase 11, and calls `flushCacheAndVerify_` (`:531`) at the end.
   - **Result:** At the moment `cycleCount` moves on `World_Config`, `Undocked_Feed`, `undockedGamePointsFrom`, and `Simulation_Ledger` are already settled for that fire. (Pre-existing note: if the builder edits `undockedGamePointsFrom` on the sheet or runs `undockedEpisodeAdapter.js --rescore-points` manually without `cycleCount` moving, `--if-behind` stays silent until 20:30 or manual recount, as designed.)

4. **Reorder (`scripts/undockedStandings.js:260-280`):**
   - Reading `World_Config` before `Undocked_Feed` and parsing dials after `if (ifBehind)` produces zero behavioral change on healthy plain (`node scripts/undockedStandings.js`) runs used by step 7 (`cron-undocked-run.js:460`). Only error precedence changes if multiple tabs fail simultaneously (`cycleCount` → `dials` → `Undocked_Feed`, previously `Undocked_Feed` → `dials` → `cycleCount`).

5. **Load & failure noise (`scripts/undockedStandings.js:260`, `docs/OPERATIONS.md:46-88`):**
   - When current, `--if-behind` makes **1** `values.get` call (`World_Config`) every 5 minutes (12 reads/hr, ~0.2/min vs Sheets API 60/min/user and 300/min/project limits). Civic hourly tick runs at `:17` (`cron-civic-run.js --stage=tick --apply`, never hits `*/5`). `gridironFeedQuestions.js` (`*/30`, 1 read of `Oakland_Sports_Feed` at `:70`) and `citizen-wake.js` / `cron-undocked-run.js` at `:30` share `:00`/`:30` minutes safely under the 60/min quota.
   - See Finding 1 for the un-timestamped `FATAL:` line every 5 minutes on sheet-read failure.

6. **Readers after a recount (`week: {}` on Sunday after `airedThrough` advances to `cycleCount`):**
   - `scripts/undockedShowRecord.js:65-75, 200-233`: `loadStanding` sets `week = null`; `showBlock` skips `:226` (`if (w && Number(w.Nights) > 0)`), prints the updated `rows` standing, and renders `mine` (`n.cycle <= cycle`, e.g. `118` under `Last week:` when `cycle = 119`). No double-counting; does not require `week` non-empty.
   - `scripts/buildNiaSlice.js:65-93, 257, 308, 339, 385`: `weekFact` checks `if (!pops.length) return ''` (`:81`); callers omit `week` when empty and read `rows` Rank 1 via `standingsLeader`. No double-counting.
   - `scripts/cron-saturday-run.js:1266-1285, 1458-1465`: `undockedGroundTruth` omits `THIS WEEK SO FAR` when `weekLines` is empty; `undockedBoardCandidates` appends `[]` when `s.week` is `{}`. No double-counting.
   - `scripts/citizen-wake.js:408`, `scripts/citizenVoice.js:229`: both consume `showRecord.showBlockFor` only; neither reads `standings.json` directly.
   - `lib/wakePerception.js:1360-1372`: `owedFromShow` reads `showRecord.loadNights()` only; never reads `standings.json`.
