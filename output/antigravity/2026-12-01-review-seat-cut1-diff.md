# Adversarial review — Task 11 cut 1: council seat wake (`cut1.diff`, `2026-12-01`)

**Target:** `output/engine-sheet/2026-12-01-t11/cut1.diff` (branch `worktree-agent-a928e0eedefe31790`)  
**Spec:** `output/engine-sheet/2026-12-01-t11/d5-seat-build-spec.md`  
**Brief:** `docs/for-claude-review/2026-12-01-es-brief-agy-seat-cut1-diff.md`  
**Verdict: SHIP-WITH-FIXES**

Static read-only review (no tests or scripts executed, per brief). The cut is inert with `SEAT_LIVE` empty, load-safe with no require cycle, puppet-free, faithful to the spec, and all 25 tests in `seatWake.inert.test.js` and `seatWake.test.js` trace cleanly. Two small defects should be fixed before landing: a wall-clock calendar date leaks into Block 8 of her prompt, and `City_Treasury` read failures in Blocks 5 and 6 are omitted from `w.unreadable`.

---

## Findings

### Finding 1 — Calendar date (`YYYY-MM-DD`) leaks into her user prompt in Block 8
- **Pointers:** `scripts/seatWake.js:304` (diff line 734); `scripts/seatWake.test.js:201` (diff line 1070)
- **Input:** A move ledger line with `{ cycle: 116, date: '2026-11-24', type: 'work', ... }`.
- **What breaks:** Line 304 formats each move as:
  `'- Cycle ' + s(m.cycle) + (m.date ? ' (' + m.date + ')' : '') + ', ' + ...`
  producing `- Cycle 116 (2026-11-24), work: ...` directly in `w.user`. World-facing prompts use in-world Cycles only, never wall-clock dates (`AGENTS.md`; `workerWake.js:157` / `workerWake.test.js:297` explicitly assert `!/2026-/.test(w.user)`).
- **Fix:** Drop `(m.date ? ' (' + m.date + ')' : '')` from `seatWake.js:304` and update the assertion at `seatWake.test.js:201`.

### Finding 2 — `City_Treasury` read failures in Blocks 5 and 6 are omitted from `w.unreadable`
- **Pointers:** `scripts/seatWake.js:262-270` (diff lines 692–700) and `:281-285` (diff lines 711–715)
- **Input:** `sheets.getSheetAsObjects('City_Treasury')` throws during `buildWake`.
- **What breaks:** Both blocks catch the error and print `unavailable (<err>)` inside the block text (good — never shown as empty), **but** neither block starts with `unavailable`/`unreadable` (`:169`, diff line 599) nor pushes the fault into `unread` (`:270`, `:283`). As a result, `w.unreadable` and `rec.unreadable` stay `[]` and operator logs never surface the `City_Treasury` read failure.
- **Fix:** Push `'City_Treasury: ' + e.message` into `unread` in Block 5 (`:270`) and return `{ pack, whole: pack, unread }` in Block 6 (`:283`).

### Finding 3 (minor) — Multiple open confrontations: only `confrontations[0]` is ever shown or answerable
- **Pointers:** `scripts/seatWake.js:293` (diff line 723), `:374` (diff line 804), `:403` (diff line 833)
- **Input:** Mara has two unanswered confrontations open for D5 across consecutive weeks (`gate.confrontations = [CONF-116, CONF-117]`).
- **What breaks:** Block 7 (`:293`) renders only `confrontations[0]`, and `moveFrom('answer')` (`:403`) always binds `confrontations[0].id`. After answering `CONF-116`, a second `answer` call hits `directive-already-answered` via `stagedGate` (`:346`) and `CONF-117` cannot be seen or answered until the next wake.
- **Note:** Low impact when at most one confrontation is open per seat, but worth noting if an unanswered directive carries over.

### Note on duplicate `propose` (requested by brief line 5; not counted as a finding)
- Because `seatExecutor` (`seatWake.js:418`, diff line 848) calls `validate([move], ...)` one move at a time, the legacy 1-consequential-move cap (`cron-civic-run.js:3185`) never triggers between two `propose` calls in one wake (up to `MOVES_PER_WAKE = 3`), and `moveLedgerLines(..., { perMoveIds: true })` (`cron-civic-run.js:3239`, diff line 45) assigns them distinct IDs (`MV-<c>-<dir>-<date>` and `MV-<c>-<dir>-<date>:2`).
- **Downstream with floor closed (`civicMotionsOn = 0`):** Both enter `foldMovesIntoDecisions` as separate candidates; at `applyTrackerUpdates.js:782-785`, the first mints a tracker row and the second is skipped by `existingKeys.has(key)` — no duplicate Sheet row, but the second is still stamped `applied` (`candidateOutcome[moveId] = true`) on the move ledger.
- **Downstream with floor open (`civicMotionsOn = 1`):** `civicFloor.js:37, 66-68` (`planFloor`, pre-existing gap G-EC94) checks `minted` against existing tracker rows only and does not add queued moves to `minted` inside the loop — so **both** land on the floor as two separate ballot items (`MV-...` and `MV-...:2`), all 9 seats vote on both, and if both pass, two duplicate motion rows are minted on `Initiative_Tracker`.
- *(Related side effect of per-call validation: two identical `work` calls on the same initiative in one wake both return `'filed'` and write two ledger lines; `foldMovesIntoDecisions:3341` deduplicates seats cleanly via `new Set`.)*

---

## Verification checklist (brief items 1–7)

1. **Inert until switched & load safety (brief item 1):**
   - `SEAT_LIVE` ships empty (`seatWake.js:26`). `datawakeRoute` (`cron-civic-run.js:3884`), all three `runDatawake` branches (`--dry-run`, `--no-write`, live), `moveLedgerLines` (default `opts` unset), `workerAsk.askWorkerTool()` / `askerLineFor` (no opts / no `asker.line`), `cron-work-wake.js:320` (`autoPackages`), `civicFloor.js:216`, and untouched `voiceIdentity` (Sunday hearing) all preserve exact pre-cut behavior.
   - **Load safety (`cron-civic-run.js:65`):** `seatWake.js` top-level requires are only `fs`, `path`, `./workerWake`, `../lib/districtMap`, and `../lib/jobStatementRows` (all already loaded by `cron-civic-run.js`). It never requires `cron-civic-run.js` (`validateDatawakeMoves` is injected), performs no top-level I/O, and cannot introduce a cycle or top-level throw.
2. **Job & tools (brief item 2):**
   - All 8 blocks match `d5-seat-build-spec.md:25-34` in order and are exposed in `w.records` for `record_read`.
   - `propose`, `answer`, `work`, `call_vote`, and `renew` enums match `validateDatawakeMoves` (with `renew` showing exact bands from `BUDGET_BANDS` and `answer` binding `confrontationId`). `READS_PER_WAKE = 6`, `MOVES_PER_WAKE = 3`, `LOOP_CALLS = 15`, `LATE_CALL = 'No more tool calls this wake.'`.
   - `stagedGate` (`seatWake.js:341-349`) overlays accepted moves onto `moveLedger` and `answeredConfrontationIds` so duplicate `answer`, `call_vote`, and `renew` in one wake are refused identically to cross-wake refusals.
   - `workerAsk.js:40, 60` excludes `GRIDIRON` for seats (`opts.seat: true` / `asker.line`); update the plan line 186 note (*"`ask_worker` = 15 workers + Gridiron"*) to match this deliberate exclusion.
3. **Gate context (`seatGateContext`, brief item 3):**
   - Exact 13-for-13 field match with `runDatawake:4088-4105` (`office`, `moldCfg`, `boardIds`, `childToParent`, `geographyIssue`, `cycle`, `confrontations`, `answeredConfrontationIds`, `answerEvidenceAvailable`, `civic47Pilot: false`, `trackerRows`, `moveLedger`, `loadPetitionData`).
   - Verified none of `buildGameBlocks`'s prose (`boardText`, `petitionPool.text`, `lastMove.text`, `workingCity.text`, `patrol.text`, `categories.text`) reaches her prompt.
4. **The record (`runSeatDatawake`, brief item 4):**
   - `moveLedgerLines(..., { perMoveIds: true })` produces opaque `moveId`s (`base`, `base:2`, `base:3`, `base:answer:<id>`, `base:rej0`) compatible with all readers.
   - `rec.template = 'seat/1'` and `workerWake.js:622` (`lastReport`) accepts `'worker/2' || 'seat/1'`.
   - Page write (`maxChars: 12000`) + `queueJobStatement(rec.popid, rec.cycle, 'CIVIC', statement, 'seat ' + rec.agentDir)` feeds `updateCivicApprovalRatings.js:172` (`civicWorkdayWakes_`), flushed by `runDatawake:4149`.
   - `rec.toolTrace` keeps `ask_worker` `result` whole (`cron-civic-run.js:3968`).
   - `--no-write` returns at `cron-civic-run.js:3976-3983` before any disk, ledger, page, or `Reflection_Intake` write, and `runDatawake:4108-4114` exits before `resultsFile` and `flushJobStatements()`.
5. **Unreadable said as unreadable (brief item 5):**
   - All reads (`readPrevMeta`, `readPrev`, `Neighborhood_Map`, `childToParent`, `Reflection_Intake`, `ledgerRows`, `foldedMoves`, `Ballots`, `lastReport`) report unreadable explicitly in both block text and `w.unreadable`, except `City_Treasury` in Blocks 5–6 (Finding 2).
6. **Puppet check (brief item 6):**
   - Job sentence (`seatWake.js:94-98`), block titles, tool descriptions (`:365-387`), seat `ask_worker` description (`workerAsk.js:44`), `READS_SPENT` / `MOVES_SPENT` / `LATE_CALL` (`seatWake.js:41-43`), and task line (`:330`): **clean** — no stance, no conclusion, no press framing.
7. **Tests (brief item 7):**
   - Traced all 7 tests in `scripts/seatWake.inert.test.js` and all 18 tests in `scripts/seatWake.test.js`: every assertion matches the implementation and should pass cleanly. The inert suite pins all modified shared paths (`SEAT_LIVE`, `validateDatawakeMoves`, `moveLedgerLines`, `openRouterToolLoop`, `workerAsk`, `autoPackages`, `civicFloor`, and `datawakeRota`/`workerRota`/`datawakeRoute`).
