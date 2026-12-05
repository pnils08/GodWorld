# agy adversarial review — UNDOCKED build plan (pipeline.125)

**Target:** `output/engine-sheet/2026-12-04-p125-review/build-plan.md`
**Brief:** `docs/for-claude-review/2026-12-04-es-brief-agy-p125-build-plan.md`
**Plan:** `docs/plans/2026-12-04-undocked-spends-its-budget.md`
**Date:** 2026-12-04
**Verdict:** **BUILD-WITH-CHANGES**

The overall decomposition (C1–C5, E1, S1–S3, `PointsShare` column, `World_Config` dials, `onPayload` request tag) is clean and its `file:line` pointers check out. Seven concrete defects/ambiguities need fixing in the spec before building — five of them (B1–B5) would cause wrong settlements, a mixed replay board, `null` live costs, false pilot life lines, or a cast-guard collapse if implemented verbatim.

---

## Findings

### B1 — Straddle `points_ou` fallback mixes scales when `PointsShare` is blank
- **Where:** `build-plan.md:155`; `phase05-citizens/casinoLedgerEngine.js:287-295`; `scripts/cron-undocked-run.js:392-395`
- **Input:** A night airing at `TargetCycle = K` whose pre-flight `--snapshot-progress` failed (non-fatal at `cron-undocked-run.js:395`), leaving `PointsShare` blank and `PointsDelta` on game points, while an open `points_ou` slip placed at `CyclePlaced = K−1` carries a share-scale house line (~42.5).
- **What breaks:** E1's rule `K>0 and wager.cyclePlaced < K → value = pointsShare ?? pointsDelta` silently falls back from blank `PointsShare` to game-scale `PointsDelta`, settling a share-scale line against game points (guaranteed `under` win).
- **Fix:** For `TargetCycle >= K` rows settling a `CyclePlaced < K` slip, read `pointsShare` only — blank `pointsShare` must void `points-unread`, never fall back to game `pointsDelta`. (Reserve `pointsShare ?? pointsDelta` strictly for `TargetCycle < K` rows.)

### B2 — Standings replay needs two accumulators across `c = K`, and `standings.js` flips a week early
- **Where:** `build-plan.md:138`, `:151`; `scripts/undockedStandings.js:110-133`; `phase02-world-state/loadEventContentLedger.js:393-444`
- **Input:** (a) Replaying `CyclesLed` across `c < 114`, `114 <= c < K`, and `c >= K`; (b) running `undockedStandings.js` on the first night after fire `K−1` (when the first `TargetCycle = K` row is pushed).
- **What breaks:**
  1. `undockedStandings.js:112` has one `runningPts` accumulator across the cycle loop. Switching what gets added at `c = K` (`PointsShare ?? PointsDelta` before `K`, `PointsDelta` at `>= K`) would leave `c >= K` ranking on **share + game** instead of pure game `Σ PointsDelta`. Must keep two accumulators: `runningSharePts` (for `114 <= c < K`) and `runningGamePts` (summing `PointsDelta` over all `c' <= c`, used for `c >= K`).
  2. `build-plan.md:138` flips the ranked board "when the latest cycle >= K", whereas E1 (`:151`) flips when `cycle >= K`. Because `undockedStandings.js` has no `TargetCycle <= cycle` filter (F7), `standings.json` flips on the first night after fire `K−1`, while `$LEADER` in the engine stays on the old tiebreak until fire `K` — a 6-day leader split between Nia/wakes/audit and the engine.

### B3 — C2 `costUsd: null` on `cacheUnpriced: true` breaks `estCostUsd` on live Haiku flights
- **Where:** `build-plan.md:97`, `:221` (P4); `scripts/undockedEpisode.js:265`; `scripts/undockedEpisodeAdapter.js:86`
- **Input:** C2 ships while Haiku 5.5's `cacheRead` price is still unknown (P4: `dashboard/costRoutes.js:93-101` reads only in/out).
- **What breaks:** `build-plan.md:97` reads `unknown → costUsd: null, cacheUnpriced: true` and `keeps estCostUsd = costUsd`. If an unknown `cacheRead` price sets `costUsd: null`, then C2 immediately turns live Haiku `estCostUsd` from `~$0.0238` to `null` (breaking "off means off" and `runner.estCostUsd` before C3 lands).
- **Fix:** Specify `costUsd: null` only when the model's `in`/`out` price is unknown; when only `cacheRead` is unpriced, compute `in/out` cost as today and set `cacheUnpriced: true` (or resolve P4 before C2).

### B4 — S1 condition `"held when selling…" → pilotcredits=0` still fabricates a result
- **Where:** `build-plan.md:184`, `:183`; `scripts/undockedEclPool.js:47`, `:49`
- **Input:** A pilot flies 20 minutes exploring (no mining, no trading, 0 cargo) or stalls/dies with 0 credits → `pilotcredits = 0`.
- **What breaks:** `pilotcredits = 0` does not mean the pilot held cargo instead of selling; conditioning `"held when selling would have been easier and did not explain it to anyone"` (`undockedEclPool.js:47`) on `pilotcredits=0` violates R1 ("lines follow the night") on every non-trading night. By the plan's own rule for `"did not take the cheap shot…"` (`:185`), hold `"held when selling…"` (`Active no`) unless backed by `open_escrow` or unsold cargo. (Note also: `"the belt paid…"` at `:183` on `pilotcredits>0` assumes mining, whereas trading/missions also produce `pilotcredits>0`.)

### B5 — Cast guard collapses `dial = 3` back to `1`, and `citizen-wake.js:60` is synchronous top-level
- **Where:** `build-plan.md:120`, `:123`, `X3 (:38)`; `scripts/citizen-wake.js:60`
- **Input:** (a) Raising `undockedPilotsPerNight` to `3` while `undockedCastN` is `6`; (b) reading `World_Config` at `citizen-wake.js:60`.
- **What breaks:**
  1. `n = dial > 1 && roster.cast.length >= 3 * dial ? dial : 1` evaluates `6 >= 9` → `false`, silently dropping flights from `3` all the way to **`1`** instead of capping at `2`. Use `Math.max(1, Math.min(dial, Math.floor(roster.cast.length / 3)))`.
  2. `scripts/citizen-wake.js:60` is a synchronous top-level `const SHOW_RES = ...`, and `citizen-wake.js` does not read `World_Config` today. The `World_Config` read is async (`sheets.getSheetAsObjects`) and must be resolved inside `main()`, not at `:60`.

### B6 — "Off means off" is not byte-identical in C4/C5, and F25 is out-of-ruling engine scope
- **Where:** `build-plan.md:72`, `:121`, `:125`, `:133-134`, `:156`
- **Input:** Landing C4 (`undockedPilotsPerNight=1`, `undockedWindowMinutes=20`), C5 (`K=0`), and E1 (defaults).
- **What breaks / drifts before any switch turns:**
  1. **C5 with `K = 0`** immediately widens the live `Undocked_Feed` Google Sheet tab from 13 to 14 columns (`ensureFeedHeader` appending `PointsShare`), writes `PointsShare` on new rows, and adds `contract` to `Flags` on mission-completion nights. Call this out explicitly as an additive live-tab change at C5 rather than "off = byte-identical".
  2. **C4 with dials at default** immediately bumps `BRIEF_VERSION` from `/6` to `/7` (regenerating every pilot's brief once) and edits Nia's `SEAT.md`/bag copy.
  3. **Scope:** **F25** (`phase07-evening-media/mediaRoomIntake.js:582`) is an engine-substrate edit not required by any of the four rulings (though `describeUsageContext_` is verified stateless — pure string formatting, no downstream parser).

### B7 — C3 proof pass criterion `exit 0` vs `sidecar.exitCode: null`, and P1 physical row index
- **Where:** `build-plan.md:111`, `:138`, `:151`, `:218`; `scripts/undockedEpisode.js:239-245`
- **Input:** (a) Running the 3-minute C3 proof flight (`--minutes 3`); (b) computing "first to reach" in both `undockedStandings.js` and `loadEventContentLedger.js`.
- **What breaks:**
  1. A 3-minute flight **does** prove mid-turn abort token retention (the cap fires mid-turn before `turn_end`, so every `usage` event is after the last `turn_end`), **but** `22` of `34` live Haiku flights hit `SIGKILL` during handoff and record `sidecar.exitCode: null` (`window:null`). Clarify that `Pass: exit 0` means the `undockedEpisode.js` process exit code, not `sidecar.exitCode`.
  2. All `feed/c*.json` events on disk currently match timestamp order (`0` out-of-order rows), **but** future parked/manually-approved nights or out-of-order pushes would append late and diverge from flight time. To keep `standings.js` (which groups by `TargetCycle`) and `loadEventContentLedger.js` (which scans tab rows) identical, both must record the **physical tab row index `r`** where a pilot's running total strictly rose (`delta > 0`, defaulting to `Infinity` when total is `0`).

---

## Attack-by-Attack Verification Summary

| # | Attack | Result | Verified details |
|---|---|---|---|
| 1 | **Off means off** | **C2, C4, C5 caveats (B3, B6)** | C2 `parseLog` is backward-compatible on old logs, but `cacheUnpriced` → `costUsd: null` would null live Haiku `estCostUsd` (**B3**). C4 bumps `/6` → `/7` and edits Nia copy immediately; C5 widens `Undocked_Feed` and writes `PointsShare`/`Flags` at `K=0` (**B6**). E1 leg A is clean except F25; `describeUsageContext_` (`mediaRoomIntake.js:577-584`) is verified stateless (pure string formatter, no parser reads it back). |
| 2 | **Straddle & led weeks** | **Two bugs (B1, B2)** | K−1 → K house-line timing holds (`casinoLedgerEngine.js:629` reads `n < cycle`, so K−1 reads pre-backscore share history and K reads back-scored game history). Blank `PointsShare` on a `TargetCycle = K` night must not fall back to game `PointsDelta` (**B1**). Standings replay needs two accumulators (`runningSharePts` + `runningGamePts`), and `latest cycle >= K` flips `standings.json` 6 days before E1 (**B2**). |
| 3 | **Row order as "first to reach" (P1)** | **Clarify (B7)** | `0` out-of-order rows in `output/spacemolt-show/feed/c*.json` on disk today; parked/retried pushes can still break order later. Under non-negative game points, "row index where running total last rose" (`delta > 0`, `Infinity` for 0-pt pilots) matches "first to reach" provided both `standings.js` and `loadEventContentLedger.js` use physical tab row index `r` (**B7**). |
| 4 | **The client (C3)** | **Holds with B7** | `bun.lock:93` pins `@mariozechner/pi-ai@0.52.9` while `package.json:10` says `"latest"`, so symlinking `node_modules` is right. `openai-completions.js:69` passes `params` by reference to `onPayload`. Cron runs `COMMANDER` (`undockedEpisode.js:39`), never the worktree unless `--commander` is passed. Rollback (`git checkout 19182e5 -- src/`) needs no cron change because C2 reads both `turn_end` and `usage`. 3-min flight proves abort token capture; clarify `exit 0` vs `sidecar.exitCode: null` (**B7**). |
| 5 | **Cast guard & wake reserve** | **Two fixes (B5)** | Cast guard works for `dial = 2` (flips on the first night after fire draws 6 cast; fallback `draw-1.json` has 3 cast → drops to 1), but collapses `dial = 3` at cast 6 to `1` instead of `2` (**B5**). Reserve math is safe: `6 show + 6 owed (wakePerception.js:1162) + 3 spot (:1399) = 15 <= 21` weekly wakes (6 rotation wakes remain; no reserve starved). `citizen-wake.js:60` is synchronous top-level and must move into async `main()` (**B5**). |
| 6 | **Lines follow the night (E1/S1)** | **One bad row (B4)** | `TargetCycle == cycle` matches the exact week's flown nights. Blank `PointsDelta` → `points: null` fails closed on `pilotpoints` terms while leaving the 4 neutral `undockedpilot` rows reachable (never an empty pool). `"held when selling…"` on `pilotcredits=0` still fabricates a hold on non-trading nights (**B4**). |
| 7 | **Scope** | **Holds with F25 note (B6)** | No OUT fault blocks any of the four rulings. F25 (`mediaRoomIntake.js:582`) is the one IN engine-substrate edit not required by a ruling (**B6**). |
| 8 | **File:line audit** | **Clean** | Verified accurate: `engine94SheetContract.js:15`, `:433-450`; `godWorldEngine2.js:583-603`; `loadEventContentLedger.js:140-190`, `:372-444`; `generateCitizensEvents.js:4126-4149`, `:4261-4276`; `casinoLedgerEngine.js:282-295`, `:361`, `:621-659`, `:750-779`, `:1251`; `undockedEclPoolApply.js:111-132`; `dashboard/costRoutes.js:93-101`; `commander/src/benchmark.ts:27-34`; `commander/bun.lock:93`. |
