# Adversarial Review — `engine.373` Build Design (`a-bet-is-a-life-event`)

**Target:** `docs/plans/2026-12-01-a-bet-is-a-life-event.md` (§Build design D1–D6, incl. D2b at `HEAD` `6577d57ba`)
**Brief:** `docs/for-claude-review/2026-12-01-rb-brief-agy-engine373-plan.md`
**Wiring card:** `output/agent_engine-wiring_2026-12-02T05-08-48.md` (`processCasinoLedger_`, `loadUndockedFeed_`, `S.undockedBoard`, `S.sportsSeasonByTeam`, `Casino_Ledger`; 127/127 engine phase files opened, all targets execute before `Phase10-ExecuteIntents` on both entry points)
**Reviewer:** Antigravity (`agy` lane, read-only; no code or sheet edits, no live sheets/APIs)
**Verdict: REWORK**

D3–D6 are structurally sound once the missed `VOID_GATE` fallthroughs and existing test expectations are updated, and `Casino-Bet` / `Casino-Void` as `{}` do **not** trip `scripts/deadBranchScan.js`. However, **D1** and **D2/D2b** each have design-level defects against live data and `applySportsSeason.js` that will misprice almost every `points_ou` slip (~100% over), break field-median lookup, leave `.50` ties undefined, mis-handle A's off-season slips when only the Oaks log rows, and omit `sports:oaks` from D4's `{on}` wording.

---

## Findings

### Finding 1 (`blocker`) — D1 sets a single-night house line against a Cycle-sum settlement (~100% `over` on live C114–C117)
- **Evidence:** `docs/plans/2026-12-01-a-bet-is-a-life-event.md:53`; `output/spacemolt-show/feed/c110.json`–`c118.json`; `scripts/undockedEpisodeAdapter.js:817-837`
- **Input:** Any `points_ou` slip placed for Cycle `N+1` under D1 (`mean PointsDelta over their last three aired nights` or `field's median of the last aired Cycle's nights`, settled on `the sum of the pilot's PointsDelta for that Cycle`).
- **Failure:** Every pilot flies **2–3 nights per Cycle** in C110–C117 (`c114.json`–`c117.json`), and `Undocked_Draw` draws fresh pilots most Cycles (only 4 multi-cycle pilots out of 38 across C103–C118). Comparing a **single-night** line to a **Cycle sum** makes the line 2×–3× too low:
  - C114: night median `10.22` → line `10.5`; Cycle sums `45.19`, `40.57`, `38.15` (**3/3 over**)
  - C115: night median `24.93` → line `24.5` (from C114's `10.5`); Cycle sums `38.35`, `36.76`, `43.86` (**3/3 over**)
  - C116: night median `11.92` → line `11.5`; Cycle sums `49.08`, `39.25`, `27.43` (**3/3 over**)
  - C117: night median `13.33` → line `13.5`; Cycle sums `43.30`, `35.15`, `42.45` (**3/3 over**)
  Across C114–C117, **12 of 12** pilot-cycles cleared the prior Cycle's single-night median line (`over` wins 100%, `under` loses 100%). Even for a repeat pilot, their 3-night single-night mean (~15–20) is half their 2–3-night Cycle sum (~35–49) — and any repeat pilot whose earlier nights came from the C103–C112 unlock-only era (`0 / 5 / 10` in `c103.json`–`c112.json`) carries a stale `0.5`–`5.5` line into the `7–31`/night progress-meter era (`undockedEpisodeAdapter.js:817-837`).
- **Fix:** Match units between line and settlement: set the house line from **Cycle totals** (pilot's mean Cycle sum over their last N aired Cycles, or field median of the last aired Cycle's per-pilot sums), and exclude pre-progress-meter (`TargetCycle < 114`) nights from the line baseline.

---

### Finding 2 (`blocker`) — D1 `S.undockedBoard.nights[pop]` loses `TargetCycle`, `loadUndockedFeed_` walks sheet order, and 2-decimal `PointsDelta` allows exact `.50` ties
- **Evidence:** `docs/plans/2026-12-01-a-bet-is-a-life-event.md:53`; `phase02-world-state/loadEventContentLedger.js:329-331, 350-351, 390-418`; `phase05-citizens/casinoLedgerEngine.js:271-277`; `scripts/undockedEpisodeAdapter.js:836`
- **Input:**
  1. Phase 5 needs `the field's median of the last aired Cycle's nights` from `S.undockedBoard.nights[pop] = aired PointsDelta values in TargetCycle order`.
  2. Late-approved `Undocked_Feed` rows appended at the bottom with a higher or reordered `TargetCycle` (`loadEventContentLedger.js:329-331`).
  3. Two nights whose 2-decimal `PointsDelta` (`Math.round(total * 100) / 100` in `undockedEpisodeAdapter.js:836`) sum to `.50` (e.g., `11.13 + 16.37 = 27.50` against line `27.5`).
  4. A settle Cycle where one night has `PointsDelta = null` and another has `12.5` (`loadUndockedFeed_:403, 412`).
- **Failure:**
  1. Storing only a flat array of numbers in `S.undockedBoard.nights[pop]` discards `TargetCycle`, so Phase 5 cannot isolate "the last aired Cycle's nights" for the field median (and cannot tell which aired Cycle came last when a Cycle had `null` points).
  2. `loadUndockedFeed_:390-403` iterates in sheet row order without sorting by `TargetCycle`, so `nights[pop]` is not guaranteed to be in `TargetCycle` order.
  3. D1 assumes `floor(x) + 0.5` guarantees `(no push)`. With 2-decimal `PointsDelta` (live since C113), `sum === line` is reachable; `sum > line` vs `sum < line` either makes both sides lose or asymmetrically gives ties to `under`.
  4. *(Null-check guard)* `loadUndockedFeed_:403, 412` only loads `TargetCycle === cycle` rows into `S.undockedFeedEntries`, with `pointsDelta: null` (or `undefined` when the tab lacks `PointsDelta`). Unlike `credits_sign` (`casinoLedgerEngine.js:272` `continue` on null), `points_ou` must void immediately on `rows[i].pointsDelta == null || rows[i].pointsDelta === ''` (catching `undefined` too) with `points-unread`.
- **Fix:** Store `{ cycle, points }` objects (sorted by `TargetCycle`) or track `lastAiredCycle` + `lastCycleNights` directly on `S.undockedBoard`; define exact-tie `sum === line` as a push (`VOID_GATE`, reason `even`); explicitly distinguish `points_ou`'s fail-on-any-null from `credits_sign`'s `continue`.

---

### Finding 3 (`blocker`) — D2 / D2b vs `S.sportsSeasonByTeam`: real A's off-season when only Oaks log, `World_Config` override, odds lookup, and missing Oaks `{on}` text
- **Evidence:** `docs/plans/2026-12-01-a-bet-is-a-life-event.md:55, 57, 61`; `phase02-world-state/applySportsSeason.js:52, 101, 147, 485-503, 584-599`; `phase05-citizens/casinoLedgerEngine.js:318-327, 926-942`; `scripts/casinoLedgerEngine.test.js:383-444`
- **Shape of `S.sportsSeasonByTeam` at Phase 5:** `applySportsSeason_` (`Phase2-SportsSeason`, `godWorldEngine2.js:666, 2387`) runs before `processCasinoLedger_` (`Phase5-GenerationalWealth`, `:769, 2490`). `deriveSeasonByTeamFromFeed_` (`applySportsSeason.js:584-599`) keys by `normalizeOaklandFeedTeam_` (`"A's"` and `"Oaks"` — **not** `'as'` / `'oaks'`), skipping rows with blank `SeasonType` (`:589`). Both `World_Config` override (`:52`) and empty feed (`:147`) reset `S.sportsSeasonByTeam = {}`.
- **Failures:**
  1. **Oaks-only Cycles in A's off-season:** D2b says `"A team missing from the map this Cycle (no feed row) is not off-season and not in season: open slips carry, no new slips."` That protects in-season bye weeks from wrong voids, **but** if `Oakland_Sports_Feed` during basketball season carries only `Oaks` rows (no explicit `A's` `SeasonType = 'off-season'` row), `S.sportsSeasonByTeam["A's"]` is `undefined` — so open A's slips (`6577d57ba` changelog: 49 open) still carry for 3 Cycles instead of voiding `season-over`.
  2. **`World_Config` `sportsState_Oakland` override & test harnesses:** Override sets `S.sportsSeasonByTeam = {}` even when `S.sportsSeason = 'championship'` (`applySportsSeason.js:52`). Under D2b, override Cycles place zero sports slips, and existing sports tests (`casinoLedgerEngine.test.js:383-444`, `sportsWeekRecord.test.js:204`) that omit `S.sportsSeasonByTeam` place zero sports slips unless updated or defaulted.
  3. **Oaks placement odds & `EventId`:** `casinoLedgerEngine.js:926-942` hardcodes `sportsAs` (`'as'`, `'next-as'`). D2b needs per-team record lookup (`sports:oaks` → `'oaks'` record, `EventId: 'next-oaks'`).
  4. **Missing D4 wording for Oaks:** D4 (`docs/plans/2026-12-01-a-bet-is-a-life-event.md:61`) defines `{on}` for sports only as `the A's to win their next game / to lose`. A `sports:oaks` slip has no `{on}` template in D4 (would either misname the A's or fall back to `a bet`).
- **Fix:** Add `the Oaks to win their next game` / `to lose` to D4; make D2 explicitly state whether `Oakland_Sports_Feed` must carry an `A's` `off-season` row (or whether Oaks-in-season implies A's off-season when `A's` is absent); specify fallback when `S.sportsSource === 'config-override'` (or `S.sportsSeasonByTeam == null` in unit fixtures); update `:926-942` to price both `as` and `oaks`.

---

### Finding 4 (`fix`) — D3 misses 3 `VOID_GATE` fallthroughs, conflates `night_winner` reasons, and leaves `casinoCycleGate_` unmapped
- **Evidence:** `phase05-citizens/casinoLedgerEngine.js:190-223, 240, 255, 268, 277, 280, 291, 295, 301, 303, 304, 309, 311, 315, 336, 768`; `docs/plans/2026-12-01-a-bet-is-a-life-event.md:59`
- **All current `VOID_GATE` returns + D3 mapping check:**
  - `:240` `casinoCycleGate_(target, cycle)` (`cycle > target`, called by `night_winner` at `:251` and `c<N>:<POPID>` at `:264`) → **unmapped in D3** (for `night_winner` past its cycle, `no-flight` is inaccurate; should be `stale` or its own reason).
  - `:255` `night_winner` (`!winner`) → **conflated**: `casinoNightWinner_` (`:190-223`) returns `null` for **three** distinct reasons: empty `feed` (`:199`), any pilot with `pointsDelta === null || ''` (`:210`), and no positive points/credits (`:213`). Returning `no-winner` blindly at `:255` mislabels an unread-points void (`:210`) that should be `points-unread`!
  - `:268` pilot `c<N>:<POPID>`, `!rows.length` → `no-flight` (mapped).
  - `:277` pilot `credits_sign`, `!seen` → `no-reading` (mapped).
  - `:280` pilot `credits_sign`, `sum === 0` → `even` (mapped).
  - `:291` pilot `mishap`, `!seen` → `no-reading` (mapped).
  - `:295` pilot `c<N>:<POPID>`, unknown `market` → **unmapped in D3**.
  - `:301, :303` legacy `ep` `credits_sign`, null/`NaN` → `no-reading` (mapped).
  - `:304` legacy `ep` `credits_sign`, `d === 0` → `even` (mapped).
  - `:309, :311` legacy `ep` `mishap`, null/`NaN` → `no-reading` (mapped).
  - `:315` legacy `ep` unknown `market` → **unmapped in D3**.
  - `:336` `casinoResolve_` unknown `marketFamily` → **unmapped in D3**.
  - `:768` `processCasinoLedger_` (`cycle - w.cyclePlaced >= CASINO_VOID_AFTER`) → `stale` (mapped).
  - *(New D1)* `points_ou` any null `pointsDelta` → `points-unread` (mapped); unparseable `Side` (not `over|under:<num>`) and exact tie `sum === line` → **need reasons**.
- **Fix:** Return `{ status: VOID_GATE, reason }` from `casinoNightWinner_` (separating `points-unread`, `no-flight`, `no-winner`), assign `stale` to `:240`, and give unknown-market/family/side fallthroughs (`:295, :315, :336`) an explicit fallback reason (`stale` or `unknown-market`) with plain-word copy.

---

### Finding 5 (`fix`) — Existing tests and `scripts/casinoLedger.js` sync break on D4 sentence changes; `deadBranchScan.js` does not trip
- **Evidence:** `scripts/casinoLedgerEngine.test.js:143, 158, 168`; `scripts/sportsWeekRecord.test.js:218, 227, 231`; `phase05-citizens/casinoLedgerEngine.js:6`; `scripts/casinoLedger.js:246-299`; `scripts/deadBranchScan.js:106-113, 193-233, 266-278`; `lib/wakePerception.js:595, 1122-1126`; `scripts/newsroomSourcing.js:14-16`
- **Failures / checks:**
  1. `scripts/casinoLedgerEngine.test.js:143` asserts exact end-of-line `/ — \[Casino-Win-S\] the window paid — the week changed color$/`, `:158-160` calls `E.casinoLine_(st[0], sz)`, and `:168` checks `E.casinoLine_('void-house', 'L')`; `scripts/sportsWeekRecord.test.js:218, 227` assert `/\[Casino-Win-[SML]\] the window paid/` and `/\[Casino-Loss-[SML]\] the slip came back empty/`. All five assertions break when D4 updates `casinoLine_` wording and avoids `CONTENT_RULES` phrases (`docs/plans/2026-12-01-a-bet-is-a-life-event.md:77`). (Note `scripts/pressureTags.test.js:100-101` and `lib/wakePerception.test.js:239-404` test old lines directly against `citizenDialMap.js` / `wakePerception.js` and remain valid.)
  2. `casinoLedgerEngine.js:6` requires keeping `scripts/casinoLedger.js` in sync (`sportsWeekRecord.test.js:231` tests it). Adding `points_ou` and `VOID_GATE` reasons only to `casinoLedgerEngine.js` drifts `scripts/casinoLedger.js` unless synced or retired.
  3. **`deadBranchScan.js` check (clean):** Adding `'Casino-Bet': {}` and `'Casino-Void': {}` to `DIAL_MAP` (`utilities/citizenDialMap.js`) does **not** trip `scripts/deadBranchScan.js --offenders`. `deadBranchScan.js` scans `LifeHistory_Log` rows for `inert.total` (`:184-232`) and `scanEmitters` for `inert.codeSites` (`:266-278`); `casinoLedgerEngine.js` writes only to `Simulation_Ledger.LifeHistory` (`citizen.row[iLife]`), is not in `EMITTERS` (`:106-113`), and never writes `LifeHistory_Log` (`:198`). *(Caveat: if anything later logs `Casino-Bet` / `Casino-Void` to `LifeHistory_Log`, `deadBranchScan.js:212` `REPORT_MARKERS` would flag them unless added.)*
  4. **D6 `CASINO_PIN` & `CONTENT_RULES`:** Tag matching `^\[Casino-Win-[SML]\]` and `^\[Casino-Loss-[SML]\]` plus keeping bare `[Casino]` and `[Setback]` prefixes (`wakePerception.js:1122-1126`) works cleanly when `[Setback]` and `[Casino]` house-void append the bet/money after the original sentence (preserving `CONTENT_RULES` `:298` `{ composure: -3 }` on house-void because `"window closed before"` matches first). `streetKind_` (`newsroomSourcing.js:14`) intentionally excludes `Casino-Bet` / `Casino-Void` from `STREET_TAGS`.
- **Fix:** Update the 5 assertions in `casinoLedgerEngine.test.js` and `sportsWeekRecord.test.js` in the same commit, and sync or deprecate `scripts/casinoLedger.js`.

---

### Finding 6 (`fix`) — D5 ECL loader guard, pool fallback order, `Weight` handling, and `ctx.ledger.dirty` on placement/void
- **Evidence:** `phase05-citizens/runCivicRoleEngine.js:235-247, 263-294`; `phase05-citizens/casinoLedgerEngine.js:810-816, 830, 861, 977-986, 999-1015, 1045-1050`; `scripts/deadBranchScan.js:281-292`
- **Details:**
  1. **RNG check:** With an empty ECL tab, D5's wager-id hash picker consumes **0** `ctx.rng` draws, and D1 (`points_ou` replacing `credits_sign`, fallback to `mishap`) preserves the exact 1-draw `side` roll (`casinoLedgerEngine.js:1003, 1008`). **However**, D2/D2b (`no sports slip` when neither team is in season) changes `wantSports` (`:978`) → `sportsF` (`:982`) and skips the `rng() < 0.5` market-pick draw (`:986`), shifting `ctx.rng` draws downstream in placement and `processMoneyLoop_` whenever no team is in season (expected from closing the market, not from D5).
  2. **`eclPoolLines_` availability & pool fallback:** `eclPoolLines_` lives in `runCivicRoleEngine.js:235-247` and is not loaded in `scripts/casinoLedgerEngine.test.js`. `casinoLedgerEngine.js` must guard `typeof eclPoolLines_ === 'function'` (or define a small local helper) and follow `eclUrnPick_`'s fallback chain (`casino.win.<sz>` → `casino.win` → hardcoded fallback). Also specify whether the wager-id hash indexes weighted tickets (`Math.round(weight)`) or uniform rows so `Weight` in `Event_Content_Ledger` isn't silently ignored.
  3. **`ctx.ledger.dirty`:** Current `VOID_GATE` (`:810-816`) and placement (`:1045-1050`) do not set `ctx.ledger.dirty = true` (only `VOID_HOUSE` `:830` and settle `:861` do). Writing `[Casino-Bet]` and `[Casino-Void]` to `citizen.row[iLife]` must set `ctx.ledger.dirty = true` or Phase 10 drops the edits when no settle occurred.
  4. **ECL `LIFE` verb scan:** `scripts/deadBranchScan.js:289` only exempts `/^(lifeEvent|civicRole)\./` from `LIFE` verb flagging (`divorce|married|...`) on active ECL rows, not `casino.*`. Safe if authored `casino.*` rows avoid those words (or add `casino.` to `:289`).

---

### Finding 7 (`note`, brief item 6) — Money / HouseFloat / `Dial_Moves` unchanged in formula, but settled volume shifts sharply under D1
- **Evidence:** `phase05-citizens/casinoLedgerEngine.js:344-369, 780-785, 835, 841-844`; `utilities/compressLifeHistory.js:355-413, 1889-1940`; `utilities/citizenMemory.js:157-165`; `output/spacemolt-show/feed/c114.json`–`c117.json`
- **Check:**
  - `casinoApplyMoney_`, `casinoHouseholdDelta_`, `houseFloat` updates (`:780-785, 835`), and `DIAL_MAP` deltas (`Casino-Win-S|M|L`, `Casino-Loss-S|M|L`, `[Setback]`, `[Casino]` house-void) are unchanged.
  - `Casino-Bet` and `Casino-Void` as `{}` add no dial deltas and no `Dial_Moves` rows (`applyCycleEffects_(c, {})` in `compressLifeHistory.js:1929` is a no-op on `mood`/`streak`, though `c.folded` advances to `cy` if `newEntries` contains only `{}` lines for that Cycle).
  - **Real behavioral shift:** `credits_sign` pushed at zero money (`sum === 0`) on most C114–C117 pilots (~64% of C114–C117 nights had `CreditsDelta = 0`). Replacing `credits_sign` (55% of show slips) with `points_ou` (non-zero almost every night since C114) converts those frequent zero-money pushes into settled wins/losses, increasing `NetWorth`, `HouseFloat`, and `Dial_Moves` activity per Cycle.
