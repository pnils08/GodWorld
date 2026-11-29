# Adversarial Diff Review — civic.51 Task 0 (`9bdb1a971`)

- **Date:** 2026-11-29
- **Lane:** agy (Antigravity)
- **Target:** commit `9bdb1a971` (`phase05-citizens/civicInitiativeEngine.js:394-408`), bench `output/engine-sheet/2026-11-29-c51/` (`read.js`, `run.sh`, `read-base.out`; `read-full.out` still in flight at review time)
- **Plan:** `docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md` Task 0
- **Verdict:** **SHIP-WITH-FIXES** — `9bdb1a971` is **safe to ship for today's C118 live fire** (none of the findings trigger on live `INIT-009` or any other live row), provided you verify `read-full.out` directly for the 9-seat roll call and zero new `Engine_Errors` rows. Fold Findings 1–4 in follow-up.

---

## Findings

### F1 — Overdue `proposed` row (`0 < voteCycle < cycle`) is still silently promoted to `active` and stranded forever
- **Pointer:** `phase05-citizens/civicInitiativeEngine.js:402` and `phase05-citizens/civicInitiativeEngine.js:543-548`
- **Input → wrong output:** A `proposed` row with `VoteCycle = 117` entering fire `C118` (e.g. a skipped fire, a late Sunday write, or a row already overdue). Line `402` (`voteCycle === cycle`) is `false`. Line `417` (`voteCycle === cycle`) is `false`. Then line `543` (`status === 'proposed' && voteCycle > 0 && (voteCycle - cycle) <= 3`) evaluates `117 - 118 = -1 <= 3` as **true**, flips `Status` from `proposed` → `active`, and writes no warning. On C119+ the row sits `active` with `VoteCycle = 117 !== cycle` and can never vote again. (Compare Job 6 renewals at `civicInitiativeEngine.js:656-657`, which explicitly handle overdue cycles.)
- **Live C118 impact:** None today — `INIT-009` has `VoteCycle = 118`; the other 6 live `proposed` rows (`INIT-008, 011, 012, 013, 014, 015`) have blank `VoteCycle`.
- **Fix:** Either guard line `543` with `voteCycle >= cycle && (voteCycle - cycle) <= 3` (and log an overdue warning), or handle `voteCycle <= cycle` at line `402` if overdue proposals should resolve on the next fire.

### F2 — Silent fallback to `0` on text-formatted `VoteCycle` (`"C118"` / `"Cycle 118"`), compounded by unvalidated Sunday write
- **Pointer:** `phase05-citizens/civicInitiativeEngine.js:280` and `scripts/applyTrackerUpdates.js:280-282`
- **Input → wrong output:** Unlike `NextActionCycle` (`applyTrackerUpdates.js:270`), `LastWorkCycle` (`:297`), and `RenewalVoteCycle` (`:312`), which all validate via `parseInt(..., 10)`, `applyTrackerUpdates.js:282` writes `tu.VoteCycle` verbatim (`if (emittedVote) setField('VoteCycle', tu.VoteCycle)`). If a model or hand edit writes `"C118"` or `"Cycle 118"`, `civicInitiativeEngine.js:280` (`Number(row[iVoteCycle]) || 0`) silently coerces `NaN` → `0`, skipping both line `402` and line `417` with zero log.
- **Live C118 impact:** None today — `INIT-009` carries `"118"` (`Number("118") === 118`).
- **Fix:** Validate/normalize `VoteCycle` with `parseInt` (stripping a leading `C` if desired, or refusing non-numeric) in `applyTrackerUpdates.js:280-282`, and log a warning in `civicInitiativeEngine.js:280` when `row[iVoteCycle]` is non-blank and `NaN`.

### F3 — Untrimmed `Status` read can silently skip the vote trigger
- **Pointer:** `phase05-citizens/civicInitiativeEngine.js:279`
- **Input → wrong output:** `var status = (row[iStatus] || '').toString().toLowerCase();` does not call `.trim()` (unlike `initiativeVoted_` at `:99`, `applyInitiativeImplementationEffects.js:424`, and `updateCivicApprovalRatings.js:496`). A cell containing `"proposed "` or `" pending-vote"` fails `status === 'proposed'` (`:402`) and `status === 'active' || status === 'pending-vote'` (`:417`) silently.
- **Live C118 impact:** None today — `INIT-009` is exact `"proposed"`.
- **Fix:** Add `.trim()` at `civicInitiativeEngine.js:279`.

### F4 — `read.js` has fail-open paths that can return exit 0 (`PASS`) on an unproven or erroring bench run
- **Pointer:** `output/engine-sheet/2026-11-29-c51/read.js:41, 48-50, 61, 78-84`
- **Input → wrong output:**
  1. **Unproven log check exits 0 (`read.js:78-84`):** If `Engine_Run_Log` is unreadable or has no record for `C`, `typeof held !== 'number'` does not push to `problems`; `read.js` prints `"PASS on the rows; the log line not counted"` and exits `0`.
  2. **`Engine_Errors` never asserted (`read.js:80`):** `engineErrorRows` is printed (`10` in `read-base.out`) but never compared against `before` or `base`. A new exception in `Phase5-Initiatives` or any downstream phase still exits `0`.
  3. **Missing `after-base.json` silently skipped (`read.js:61`):** If `after-base.json` is absent, cross-row parity is skipped and `read.js` still exits `0`.
  4. **Weak vote proof on the dated row (`read.js:41, 48-50`):** `voteNote` only tests `Notes.indexOf('Cycle ' + C + ':') >= 0` (any note with that prefix passes, even without a council vote or 9-seat roll call); `read.js` never checks `Votes:` in the `Engine_Run_Log` summary line, never checks `MayoralActionCycle === String(C)` or `LastStageChangeCycle === String(C)` on a signed pass, and `read.js:49` (`MayoralAction !== 'signed'`) would falsely fail a valid school-board (`education`) or `grant` pass (not triggered on `INIT-009`, which is `economic`/`vote`).
- **Live C118 impact:** Do not rely on `read.js` exit code alone — inspect `read-full.out` directly to confirm `engineErrorRows === 10` (no new errors), `voteHeldLines === 1`, `Votes: 1` in `engineLines`, and 9 distinct seat votes in `notesTail`.

### F5 — Pre-existing adjacent defects surfaced during trace (not introduced by `9bdb1a971`)
- **`phase05-citizens/civicInitiativeEngine.js:2718` (`checkMayoralVeto_`):** Computes `var voteMargin = voteResult.yesVotes - voteResult.noVotes;`, but `resolveCouncilVote_` (`:1406-1417`) returns `voteCount` (string `'6-3'`), not numeric `yesVotes`/`noVotes`. `voteMargin` is `NaN`, so the overwhelming-support veto deterrent (`voteMargin >= 7`, `-0.15` at `:2765`) never fires.
- **`phase05-citizens/civicInitiativeEngine.js:435, 479, 498` (`Type` fallback):** Any non-`vote`/`council-vote`/`grant`/`visioning` type (e.g. `program`) falls into `resolveCouncilVote_` at `:435`, then misses `S.votesThisCycle` (`:479`), `checkMayoralVeto_` (`:498`), and `applyCivicStageStep_` (`:530`). Unreachable on live today (all 7 `proposed` rows have `Type = 'vote'`).

---

## Attack-by-Attack Verification

1. **New paths on `proposed` + `VoteCycle === cycle` (`INIT-009`):** Verified clean.
   - `resolveCouncilVote_` (`:1136-1453`) with `LeadFaction = IND`, `OppositionFaction = ''` (defaults to `CRC` at `:1160`), `VoteRequirement = ''` (defaults to `5-4` / `votesNeeded = 5` at `:1153, 1170`): civic.49 (`f99ad848a`, `:1256-1263`, `:1371-1396`) counts 2 IND yes, 3 CRC no, marks IND in `processedIndMembers`, and rolls the 4 OPP seats once each via `thirdFactions`. Total = 9 seats, each once. Nothing assumes prior `active`/`pending-vote` state.
   - `checkMayoralVeto_` (`:2698-2826`): reads `BudgetTotal` (`2500000` on `INIT-009`; `backfillInitiativeBudgets_` also ran at `:180`), `LeadFaction`, `Projection`, `getCouncilState_`. No prior-fire dependency. (See F5 for pre-existing `voteMargin = NaN`.)
   - Post-sign `applyCivicStageStep_` (`:530`): `applyCivicStageMove_` steps `Proposed -> Funded`, stamps `LastStageChangeCycle = 118`, leaves `ImplementationPhase = 'vote-scheduled'`. `applyCivicStageBaseline_` is a no-op for `economic` (`playable: false`); for playable domains (`health`, `transit`, `education`), `freezeCivicStageCohort_` in Phase 2 already froze the N-1 cohort because `Stage` was already non-blank (`Proposed`). `applyCivicStallEntry_` sees `elapsed = 118 - 118 = 0`, cannot stall.
   - `applyInitiativeConsequences_` (`:1792-1837`): applies ±0.05 sentiment and neighborhood ripple; no prior-fire dependency.
   - Budget/treasury: `BudgetTotal`/`BudgetRemaining` already populated (`2500000`); treasury appropriation (`engine.262`, `applyInitiativeImplementationEffects.js:433`) runs at C119 Phase 2, identical to any other `pending-vote` row.
2. **Types (no `Type` test at `:402`):** Verified. All 7 live `proposed` rows are `Type = 'vote'`, and `applyTrackerUpdates.js:765` mints new proposals as `vote`, so `grant`/`external`/`visioning`/`input` are unreachable on live today. Note that the pre-existing proximity ladder (`:543-555`) also has no `Type` test — `proposed` visioning/grant rows were always meant to resolve on their `VoteCycle`. (See F5 for `Type = 'program'`.)
3. **Local `status` / double-acting in same fire:** Verified clean. Line `:404` updates local `status = 'pending-vote'`, so `engineWillAct` (`:410`) is `true` (clock hold skipped/cleared), line `:417` fires once, and neither proximity branch at `:543` (`status === 'proposed'`) nor `:550` (`status === 'active' && voteCycle === cycle + 1`) can match after resolution (including on `delayed` or `failed`). Veto sets `OverrideVoteCycle = cycle + 2` (`:2821`), so the override loop (`:562-637`) cannot fire in the same cycle. Renewal loop (`:650-747`) requires `RenewalVoteCycle <= cycle` (blank on new proposals) and `Standing`/`Delivering` eligibility.
4. **Top-of-loop `applyCivicStageStep_` (`:292`) on pre-flip `Proposed` row:** Verified clean. Every mutating sub-step gates on `initiativeVoted_` (`:4069, 4110, 4496, 4547, 4597`) or `stage === 'Funded' || stage === 'Standing'` (`:4440`), all `false` for `Status = 'proposed'`, `Stage = 'Proposed'`. Neither stall entry nor revival can touch the row before the vote.
5. **RNG stream (`safeRand_(ctx)`):** Verified. `INIT-009` now draws 4 values in `resolveCouncilVote_` (`:1386`, 4 OPP seats) plus 1 in `checkMayoralVeto_` (`:2773`) if passed and 1 more (`:2813`) if vetoed (4–6 draws total). Every stochastic engine after `Phase5-Initiatives` (`godWorldEngine2.js:734` — approval scandal rolls, civic/media mode events, civic roles, career/education/household/youth, citizen events, promotions, bonds, migration, economic ripples, evening/media builders, `recordWorldEventsv3_`) shares `ctx.rng`, so C118's downstream rolls shift — the exact same effect as any real vote firing on its date, with full seed determinism preserved and no invariant broken. The other 13 `Initiative_Tracker` rows do not draw from `rng` in C118, so `Initiative_Tracker` parity with `base` holds.
6. **Downstream `Status` readers (same fire & Sunday chain):** Verified clean.
   - `updateCivicApprovalRatings.js:448-509` reads `Initiative_Tracker` fresh after `civicInitiativeEngine.js:751` (`setValues`), and never branches on initiative `Status` (only `phase`, `nextActionCycle`, `Stage`, `StageHold`, factions/proposer).
   - `generateCivicModeEvents_` / `generateMediaModeEvents_` read `S.votesThisCycle` and `S.initiativeEvents`.
   - `applyActiveInitiativeRipples_` reads `S.initiativeRipples`.
   - `getInitiativeSummaryForMedia_` (`:2600-2667`) places `passed`/`failed` rows with `voteCycle >= cycle - 3` directly into `summary.recent`.
   - `applyInitiativeImplementationEffects.js:433, 627, 640` gates appropriation and spending on `passed`+`signed` (or `override-passed`), never requiring a prior `active` cycle.
   - `cron-civic-run.js:2982, 3424, 3510` and `applyTrackerUpdates.js:334-338` exclude non-`proposed` rows from petition/call-vote and block model `Status` mutations cleanly.
7. **`read.js`:** See F4.
8. **Silent fallbacks / second ways to miss a vote date:** See F1, F2, F3.

---

## Wiring Card — `runCivicInitiativeEngine_`

Generated via `node scripts/runEngineAgent.js --agent engine-wiring --model anthropic/claude-haiku-4.5 --task "Target: runCivicInitiativeEngine_"` (`output/agent_engine-wiring_2026-11-29T20-04-11.md`):

```text
WIRING CARD — runCivicInitiativeEngine_ (function)   map: 2026-11-26 / 179 files

DEFINITION
  phase05-citizens/civicInitiativeEngine.js:110  function runCivicInitiativeEngine_(ctx)
  File header: civicInitiativeEngine_ v1.9
  Function log line 766: civicInitiativeEngine v2.1
  VERSION DRIFT: header v1.9 vs runtime Logger v2.1

PHASE POSITION
  production entry : Phase5-Initiatives @ godWorldEngine2.js:734  — BEFORE Phase10-ExecuteIntents (godWorldEngine2.js:967)
  cycle-phases     : Phase5-Initiatives @ godWorldEngine2.js:2455  — BEFORE Phase10-ExecuteIntents (godWorldEngine2.js:2666)

CALLERS (2)
  phase01-config/godWorldEngine2.js:734  safePhaseCall_(ctx, 'Phase5-Initiatives', function() { runCivicInitiativeEngine_(ctx); });
  phase01-config/godWorldEngine2.js:2455  safePhaseCall_(ctx, 'Phase5-Initiatives', function() { runCivicInitiativeEngine_(ctx); });

S FIELDS
  READ  cycleId   @ :121   writers: advanceWorldTime_, v3Integration_, … (117 total)
  READ  cityDynamics  @ :141   writers: applyCityDynamics_, applyActiveInitiativeRipples_, applyInitiativeConsequences_, applyNeighborhoodRipple_
  WRITE initiativeEvents  @ :151 (init), :470 (push)   readers: generateCitizensEvents_, generateCivicModeEvents_, storyHookEngine_, buildCycleContextPack_
  WRITE votesThisCycle  @ :152 (init), :488 (push)   readers: generateCivicModeEvents_, generateMediaModeEvents_, storyHookEngine_, buildContinuityHints_, buildCycleContextPack_
  WRITE grantsThisCycle  @ :153 (init), :490 (push)   readers: generateCivicModeEvents_, generateMediaModeEvents_, buildCycleContextPack_
  WRITE civicDemographicContext  @ :758   readers: (none)   [ORPHAN]

OTHER CTX
  ctx.ss  @ :112, :118
  ctx.config  @ :121
  ctx.rng  @ :114 (via safeRand_)
  ctx.now  @ :371, :458, :545, :552, :634, :701, :743
  ctx.summary  @ :120, :151, :152, :153, :470, :488, :490, :755, :758
  ctx.ledger  @ :1014, :1015, :1017, :1018 (getCouncilState_ fallback)

WRITE PATH
  DIRECT  sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows)  @ :751  → Initiative_Tracker
    [VIOLATION: Phase 5 direct sheet write (setValues) BEFORE Phase10-ExecuteIntents; must use queueRangeIntent_]
  Math.random  @ NOT FOUND

TABS
  Initiative_Tracker
    writers: createInitiative_, applyInitiativeImplementationEffects_, runCareerEngine_, updateCivicApprovalRatings_, householdFormationEngine::applyFundDisbursementBody_
    readers: runCivicInitiativeEngine_, freezeCivicStageCohort_, getInitiativeSummaryForMedia_, manualRunVote, createInitiativeTrackerSheet_, addSwingVoter2Columns, seedInitiativeTracker_
    manifest: docs/engine/SHEETS_MANIFEST.md:39, :172

  Civic_Office_Ledger
    writers: updateCivicApprovalRatings_, updateHeritage_
    readers: getCouncilState_, getBoardState_, lookupAuthoringSeat_, buildOfficeLookup_, civicRoleApprovalByPop_, runCivicRoleEngine_, updateCivicLedgerFactions_, updateCivicOfficeLedgerFactions_, getCivicContextForPacket_, exportCivicOfficials_
    manifest: docs/engine/SHEETS_MANIFEST.md:37, :174, :176
```
