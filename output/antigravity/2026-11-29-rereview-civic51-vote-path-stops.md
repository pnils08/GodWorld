# Adversarial Re-Review — civic.51 Vote-Path Stops (`f22a449b3`)

- **Date:** 2026-11-29
- **Lane:** agy (Antigravity)
- **Target:** commit `f22a449b3` (`phase05-citizens/civicInitiativeEngine.js`, `scripts/applyTrackerUpdates.js`), folding Task 0 review F1/F2/F3/F5 on top of stage 92 (`9bdb1a971`)
- **Verified against:** `output/engine-sheet/2026-11-29-c51/before-full.json` (14 live rows), `scripts/applyTrackerUpdates.gate.test.js` (34/34 PASS), `scripts/civicInitiativeVote.test.js` (17/17 PASS), `scripts/civicApprovalState.test.js` (68/68 PASS)
- **Verdict:** **SHIP-WITH-FIXES** — **safe to ship `f22a449b3` for today's C118 live fire** (zero false throws on all 14 live rows; clean `INIT-009` path; 119/119 existing unit tests pass). Fold F1 and F2 (two latent crash traps on non-live shapes) in follow-up.

---

## Findings

### F1 — Self-induced permanent crash on a legacy vetoed education row
- **Pointer:** `phase05-citizens/civicInitiativeEngine.js:148-151` vs `phase05-citizens/civicInitiativeEngine.js:664-673`
- **Input → wrong output:** A row with `PolicyDomain = 'education'`, `Status = 'vetoed'`, `OverrideVoteCycle = 118` enters Fire 118. The `civic.43 Task 3` guard at `:664-673` keeps `Status = 'vetoed'` and blanks `row[iOverrideVoteCycle] = ''` (`:669`). On Fire 119, `civicTrackerUnreadable_` (`:148-151`) sees `st === 'vetoed'` and `civicCycleCell_('').n === 0 < 1`, and **throws**, halting all initiative processing on every future fire until manually repaired. (`scripts/civicApprovalState.test.js:368` `T3.16` tests this exact write and only passes because it runs one fire.)
- **Live C118 impact:** None today — 0 live rows have `Status = 'vetoed'`.
- **Fix:** Exempt `isBoardDomain_(row[ix.policyDomain])` at `:148` (passing `policyDomain: iPolicyDomain` into `civicTrackerUnreadable_`), OR have `:669` also transition `Status` out of `'vetoed'` (e.g. `'failed'` / `'inactive'`).

### F2 — `createInitiative` still permits minting `Type = 'program'` on an open `proposed` row, which will crash the next fire
- **Pointer:** `scripts/createInitiative.js:37, 167-168` and `lib/initiativePhaseContract.js:55` vs `phase05-citizens/civicInitiativeEngine.js:114, 144-147`
- **Input → wrong output:** `createInitiative.js:37` defines `TYPES = ['vote', 'visioning', 'program']` and mints `Status = 'proposed'`. `CIVIC_TRACKER_TYPE_` (`:114`) intentionally excludes `'program'`. Any caller minting `type: 'program'` produces an open-status row that crashes `civicTrackerUnreadable_` (`:146`) on the next fire, stopping every initiative.
- **Live C118 impact:** None today — `applyTrackerUpdates.js:765` hardcodes `type: 'vote'` for Sunday proposals, and all 7 live `proposed` rows are `Type = 'vote'` (`INIT-007` is `program` + `passed`, which `:144` skips).
- **Fix:** Remove `'program'` from `scripts/createInitiative.js:37` (or reject it when minting new rows) so the mint contract matches `CIVIC_TRACKER_TYPE_`.

### F3 — Missing `OverrideVoteCycle` column skips validation and runs override on the veto fire
- **Pointer:** `phase05-citizens/civicInitiativeEngine.js:148` vs `phase05-citizens/civicInitiativeEngine.js:654-658`
- **Input → wrong output:** `OverrideVoteCycle` is not in `required` (`:290-293`). On a sheet without `OverrideVoteCycle` (`iOverrideVoteCycle === -1`), `:148` skips validation, `:589` writes to `row[-1]`, and `:654` evaluates `civicCycleCell_(row[-1]).n === 0 <= cycle`, firing the override immediately in the same cycle as the veto.
- **Live C118 impact:** None — live `Initiative_Tracker` carries `OverrideVoteCycle`.
- **Fix:** Guard `:654` with `if (iOverrideVoteCycle < 0) continue;` (or add `if (overrideVoteCycle < 1) continue;`).

### F4 — Mid-loop throw in `checkMayoralVeto_` leaves ghost `ctx.summary` mutations without sheet write-back
- **Pointer:** `phase05-citizens/civicInitiativeEngine.js:553, 571, 581, 835, 2811-2814`
- **Input → wrong output:** If `checkMayoralVeto_` (`:2813`) ever throws on row `k`, `sheet.getRange(...).setValues(rows)` (`:835`) never runs, so `Initiative_Tracker` is untouched on disk. However, `S.initiativeEvents` (`:553`), `S.votesThisCycle` (`:571`), `S.grantsThisCycle` (`:573`) for row `k` (and any earlier resolved rows), plus `S.cityDynamics`/`S.initiativeRipples` for earlier resolved rows, have already been mutated in `ctx.summary` and will be read by Phase 5–7 downstream consumers after `safePhaseCall_` catches the error.
- **Live C118 impact:** None — `resolveCouncilVote_` (`:1498-1499`) always returns finite integer `yesVotes`/`noVotes`, so `:2813` is a defensive invariant throw that does not fire on normal runs.
- **Fix:** Call `checkMayoralVeto_` before pushing to `S.initiativeEvents`/`S.votesThisCycle`, or validate `result.yesVotes`/`result.noVotes` before mutating `S`.

### F5 — Secondary raw reads still untrimmed / bypassing `civicCycleCell_`, and no new unit tests for `f22a449b3`
- **Pointer:**
  - `phase05-citizens/civicInitiativeEngine.js:2479-2480` (`manualRunVote`: `status` and `type` untrimmed)
  - `phase05-citizens/civicInitiativeEngine.js:2716-2717` (`getInitiativeSummaryForMedia_`: `status` untrimmed, `voteCycle` still raw `Number(...) || 0`)
  - `phase05-citizens/civicInitiativeEngine.js:776` (renewal loop: `rRow[iType]` untrimmed)
  - `phase05-citizens/civicInitiativeEngine.js:332-341` vs `:138-139` (`civicTrackerUnreadable_` trims `id`/`name` when skipping blank tail rows; main loop `:332-341` does not, so a whitespace-only cell would be skipped by validation but enter the loop)
- **Test gap:** Existing suites pass (`34 + 17 + 68 = 119/119`), but `f22a449b3` adds no unit tests for `civicTrackerUnreadable_`, `civicCycleCell_`, the overdue vote path, the `checkMayoralVeto_` throw, or the `applyTrackerUpdates.js:285-288` bad-`VoteCycle` rejection.

---

## Attack-by-Attack Verification

1. **Live C118 throw risk (`before-full.json`, 14 rows) & all `Status` writers:** Verified safe.
   - All 14 live rows: 7 `passed` (`INIT-001, 002, 003, 005, 006, 007, 010`), 7 `proposed` (`INIT-008, 009, 011, 012, 013, 014, 015`) — all in `CIVIC_TRACKER_STATUS_`.
   - `VoteCycle`: integer strings `"78", "82", "86", "80", "83", "118", "112"` (numbers in Apps Script `getValues()`) and `""` — all pass `civicCycleCell_` (`typeof === 'number'` whole >= 0, or string `''`/`'-'`/`/^[0-9]+$/`).
   - `Type` on open rows: all 7 `proposed` rows are `'vote'`. (`INIT-007` is `'program'` + `'passed'` → skipped by `:144`.)
   - `OverrideVoteCycle`: 0 live rows are `'vetoed'`.
   - Every `Status` writer in `phase*/`, `scripts/`, `lib/` (`civicInitiativeEngine.js`, `applyTrackerUpdates.js`, `createInitiative.js`, `createInitiative_.engine.js`, `manualRunVote`) only writes values inside `CIVIC_TRACKER_STATUS_`.
2. **Open-status `Type` minted by writers:** See F2 (`scripts/createInitiative.js:37` still lists `'program'`).
3. **Overdue block (`:473-483`) & rewriting `VoteCycle`:** Verified clean.
   - `delayed` retry (`:392-401`) sets `voteCycle = cycle` before `:473` → not touched.
   - `visioning-complete` reschedule (`:424-453`) sets `voteCycle = nextCycle >= cycle` (or stays `visioning-complete`, not in the `:473` status set) → not touched.
   - Staged rows and Sunday-fold writes never legitimately leave `0 < VoteCycle < cycle` on an unvoted row.
   - Rewriting `row[iVoteCycle] = cycle`: improves `getInitiativeSummaryForMedia_` (`:2752` `voteCycle >= cycle - 3`), aligns `civicBuildOpenStep_` fallback (`:4195`), and has no adverse effect on treasury (`applyInitiativeImplementationEffects.js`) or `cron-civic-run.js`.
4. **Override loop (`:644-674`):** Veto fire sets `OverrideVoteCycle = cycle + 2 > cycle` (`:2918`) → skipped at `:655`. Completed overrides set `override-passed`/`override-failed` → skipped at `:649`. See F1 (legacy vetoed education row) and F3 (missing column).
5. **`checkMayoralVeto_` throw (`:2811-2814`) & working `voteMargin`:** Only one caller (`civicInitiativeEngine.js:581`, council passes only; `manualRunVote`, renewals, school board, and delayed votes never call it). `resolveCouncilVote_` (`:1498-1499`) always returns finite integer `yesVotes`/`noVotes`. `baseVetoProb` remains clamped to `[0.05, 0.75]` (`:2868-2869`), and no reader assumes the old NaN-broken probability. (See F4 for theoretical mid-loop throw ordering.)
6. **`scripts/applyTrackerUpdates.js:279-290`:** Verified clean. Numeric `VoteCycle` (`101`), space-padded string (`' 99 '`), and call-vote / petition staging (`Number(cycle) + 1`) all pass `/^[0-9]+$/` and `voteN > cycle`, setting `updates.VoteCycle` so `stampsVote` (`:339`) stays `true`. Refused non-forward/garbage values warn and fall back to `cycle + 1` when `curVote` is blank/`'-'`. `applyTrackerUpdates.gate.test.js` passes 34/34.
7. **Half-done / partial mutations / tests:** See F4 and F5. Also note `ensureInitiative*Columns_`, `backfillInitiative*`, and `publishCivicOpenSlots_` (`:209-248`) run before `civicTrackerUnreadable_` (`:321`) — harmless/idempotent schema self-arms and career-slot publish, though slightly ahead of the `:314` comment "before any row is touched."

---

## Wiring Card Reference

`runCivicInitiativeEngine_` wiring card (Haiku, `output/agent_engine-wiring_2026-11-29T20-04-11.md`) was attached in the Task 0 review (`output/antigravity/2026-11-29-review-civic51-vote-at-its-date.md`); `f22a449b3` adds no new callers, `S.` fields, or tab writers/readers.
