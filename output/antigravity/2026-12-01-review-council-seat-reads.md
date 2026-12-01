# Adversarial review — Task 11 council-seat reads (`Reads done 2026-12-01`)

**Target:** `docs/plans/2026-11-10-role-citizens-wake-as-themselves.md` §"Task 11 — the council, hold lifted 2026-12-01" → "Reads done 2026-12-01" (lines 81–109)  
**Brief:** `docs/for-claude-review/2026-12-01-es-brief-agy-council-seat-reads.md`  
**Verdict: SOUND-WITH-CORRECTIONS**

The overall direction and diagnosis hold: the two Mobley rejections are accurately cited, the four persona-file wake points are real, and the floor is closed until `World_Config.civicMotionsOn = 1`. However, the reads miss two live citizen-self wake paths, omit three weekday-record readers while citing one dead reader, understate what `runWorkerDatawake` must carry for seat moves, miss a live double-rota and Sunday-hearing coupling on `workerWake.hasFill`, and do not flag that Codex's Finding 2 is still live inside `scripts/workerWake.js`.

---

## 1. The wake points (brief item 1)

### Finding 1.1 — Two live citizen-self wake points for `COUNCIL-D*` holders are omitted (plus batch hearing transport)
- **Pointers:**
  - `scripts/citizen-wake.js:254-326, 401, 441`
  - `scripts/citizenVoice.js:200-233, 260-306, 330-331` (invoked by `scripts/cron-desk-run.js:544, 612, 3682, 3805, 3892`)
  - `scripts/cron-civic-run.js:2140-2177` (`batchSubmitHearing`)
- **Input:** A council member's POPID (e.g., `POP-00043` Janae Rivers) is drawn by the daily rotating citizen wake or interviewed by a reporter during `cron-desk-run.js`; or a hearing seat runs on a model listed in `BATCH_PROFILES`.
- **What is wrong:** The table claims a seat is woken in "four entry points, all on the old persona files." There are **six** live model-call paths for a council member (four office wakes on persona files, two citizen-self wakes off the sheet/page), plus a second hearing transport:
  1. `scripts/cron-civic-run.js:3937, 3994` (`runDatawake`) — system turn: `readPersonaDir(civicSeat.personaDirFor(office, ROOT) || office.agentDir)` (shared `LENS.md` + `RULES.md` + seat `IDENTITY.md`).
  2. `scripts/cron-work-wake.js:274-298, 300-332` (`autoPackages`) — system turn: `roleLine` + `voiceNotesFor` (`agentIdentityNotes` 700-char cut of `IDENTITY.md` incl. `How you decide:` + voice texture + disposition).
  3. `scripts/cron-civic-run.js:1799-1807, 2027` (`runHearing`) and `:2174` (`batchSubmitHearing`) — system turn: `voiceIdentity(dir, officeMap)` → `readPersonaDir(...)` while the seat has no `workerWake.hasFill`. (`BATCH_PROFILES` at `:2085-2094` currently only lists `google/gemini-3.7-flash`, while D6–D8 are on `google/gemini-3.8-flash`, so batch is currently inactive for council seats, but `:2174` is still a live hearing caller.)
  4. `scripts/civicFloor.js:214` (`run`) — system turn: `civic.readPersonaDir(seat.agentDir)` directly (bypasses both `voiceIdentity` and `civicSeat.personaDirFor`).
  5. `scripts/citizen-wake.js:322-326, 401, 441` — system turn: `buildVoicePrompts` (`lib/citizenWakePrompt.js`) with `c.office` from `loadOfficeHolders()` (sheet/dials/neighborhood/page memory; no persona dir). Council members are not excluded from the pool (`:254`).
  6. `scripts/citizenVoice.js:200-233` (`wakeForInterview`, seat-file reporters in `cron-desk-run.js:544`) and `:260-306` (legacy `cron-desk-run.js` quote asks / `--pop`) — system turn: `buildVoicePrompts` (in `wakeForInterview`) or ledger `identity` + last 6 `office-position` posts via `officeWall.loadPositionWall` (`:285-291`) + own feed + page memory (no persona dir).
- **Verified not waking `COUNCIL-D*`:** `runMayorOpen` (`cron-civic-run.js:1951`, Mayor only), `runMayorGavel` (`:2380`, Mayor only), `runProjects` (`:2480`, `projectSeats` only), `runDirective` (`:1385`, Mara Vance only), `dashboard/` (no model calls), `lib/personaProvider.js:532` (indexes `.claude/agents/citizen-voice-*` only), `scripts/modelFitRun.js:139` (offline eval harness, not a cron).

### Finding 1.2 — Adding a council seat to `workerWake.js` `FILLS` causes a double-rota collision and an unintended Sunday hearing flip, while leaving `civicFloor.js` on old persona files
- **Pointers:** `scripts/cron-civic-run.js:1799-1805, 2794, 2799-2827, 3752, 3911`; `scripts/cron-work-wake.js:318`; `scripts/civicFloor.js:214`
- **Input:** `COUNCIL-D5` is added to `workerWake.js` `FILLS` (`workerWake.hasFill('COUNCIL-D5') === true`) as the first council seat on the worker mold.
- **What is wrong:** Four different callers key on `workerWake.hasFill(officeId)` with incompatible assumptions:
  1. **Double-rota collision (`cron-civic-run.js:2794, 2802, 2821, 3911`):** `CHIEF-POLICE` avoided this because `DATAWAKE_SEAT` (`/^(MAYOR-01|COUNCIL-D\d)$/`) excludes it. `COUNCIL-D5` matches **both** `datawakeRota` (`:2821`) and `workerRota` (`:2802`), and `runDatawake:3911` concatenates `datawakeRota(...).concat(workerRota(...))` with no deduplication — `COUNCIL-D5` can wake twice in one day and consume a slot from the 4/day worker rota.
  2. **Premature Sunday hearing switch (`cron-civic-run.js:1801-1802`):** `voiceIdentity` immediately switches any office with `workerWake.hasFill(o.officeId)` to `workerWake.identity(...)` on Sunday. That contradicts the plan's own sequencing (*"the hearing is the larger change and comes after the weekday wake"*, line 103).
  3. **Thursday work wake auto-skip (`cron-work-wake.js:318`):** `autoPackages` immediately skips `COUNCIL-D5` once `hasFill` is true. (Side note: `:318` checks `of.officeId` rather than `of.officeId || of.projectId`, so project directors are not skipped by `:318` — only by `taken` at `:315`.)
  4. **Floor ballot stays on old persona files (`civicFloor.js:214`):** `civicFloor.js` calls `civic.readPersonaDir(seat.agentDir)` directly, not `voiceIdentity`, so it will keep loading shared `LENS.md` + `RULES.md` + `IDENTITY.md` even after the seat moves off them.

---

## 2. The readers of `output/cron-civic/datawake/*.json` (brief item 2)

### Finding 2.1 — `scripts/civicSpendRead.js` reads a non-existent directory (`datawakes` plural) and is dead for weekday records
- **Pointers:** `scripts/civicSpendRead.js:3, 18-20`; `scripts/cron-civic-run.js:2778`
- **Input:** `node scripts/civicSpendRead.js --date=2026-12-01`
- **What is wrong:** `cron-civic-run.js:2778` writes weekday records to `output/cron-civic/datawake` (singular). `civicSpendRead.js:18` reads `path.join(CIVIC, 'datawakes')` (plural), which does not exist on disk. It exits at `:20` with `no weekday records for <date>` for every date — seat or worker. Listing it as a live reader that the worker runner keeps fed is false.

### Finding 2.2 — Three live readers of `output/cron-civic/datawake/*.json` are omitted from the reads section
- **Pointers:**
  - `scripts/cron-civic-run.js:1213-1222, 1266-1269, 1459` (`directiveMaterial` / `renderWeekday` in `runDirective`)
  - `scripts/newsroom-digest.js:93, 114-116`
  - `scripts/workerWake.js:576-590` (`lastReport`)
- **Input:** A council seat runs on `runWorkerDatawake` and writes `output/cron-civic/datawake/civic-office-council-d5_<date>.json`.
- **What is wrong:**
  1. `directiveMaterial` (`cron-civic-run.js:1213-1222`) loads the previous cycle's weekday records for every office in `opts.roster`, and `renderWeekday` (`:1266-1269`) renders `holder`, `statement`, **and `moves`** (`m.type`, `m.payload`) into Mara Vance's Sunday directive prompt (`:1459`). Because `runWorkerDatawake:3820` only stages `patrol`, a seat on the unmodified worker runner feeds Mara `moves: []`.
  2. `newsroom-digest.js:93, 114-116` reads `date`, `holder`, `title`, `numberMoved`, `statement`, `action`.
  3. `workerWake.js:576-590` (`lastReport`) reads `output/cron-civic/datawake/<agentDir>_<date>.json` and filters strictly on `rec.template === 'worker/2' && ['stop', 'end_turn'].includes(rec.finishReason) && String(rec.statement || '').trim()` (`:586`). If council seats write a different `rec.template` tag (e.g., `seat/1`), `lastReport` will silently return `null` on every subsequent wake.
- **Note on move-ledger readers:** `foldMovesIntoDecisions` (`cron-civic-run.js:3319`) and `workerWake.js` `pastDecisions` / `loadMoves` (`:66-103`) read `output/cron-civic/moves/moves_c*.jsonl`, not `datawake/*.json`.

### Finding 2.3 — Record-shape and `positionWall` differences between `runDatawake` and `runWorkerDatawake`
- **Pointers:** `scripts/cron-civic-run.js:2920-2931, 3827-3862, 4113-4132`; `scripts/officeWall.js:216-223`; `scripts/buildCivicDomainSlice.js:546`; `scripts/cron-desk-run.js:1391`; `scripts/newsroom-digest.js:115`
- **Input:** Comparing a seat record from `runDatawake:4113-4132` against a worker record from `runWorkerDatawake:3827-3862`.
- **What is wrong:**
  - **Missing/nulled fields on worker records:** `runWorkerDatawake:3827` hardcodes `numberMoved: null`, and omits `evidenceGenerationHash`, `evidenceReads`, `provider`, and `elapsedMs` (written by `runDatawake:4114-4118`). None of the inspected readers crash on `numberMoved: null` (`officeWall.js:219`, `buildCivicDomainSlice.js:546`, `cron-desk-run.js:1391`, `newsroom-digest.js:115` all fall back to `statement` or omit `signal`), and `evidenceReads` / `evidenceGenerationHash` are only used inside `runDatawake` itself (`:4086, 4124`). However, newsroom labels lose the concise `numberMoved` headline and `officeWall` drops `signal` metadata.
  - **Unmentioned extra fields on worker records:** The reads (line 101) say the worker record is `datawakeRecord` plus `template`, `toolTrace`, `memory`; `runWorkerDatawake:3835-3839, 3856` also writes `figuresNotHanded`, `finishReason`, `dutyKind`, `eventKeys`, `decisionSchema: 'legacy'`, and `positionWall`.
  - **`positionWall` truncation and queue tag diverge:** `runWorkerDatawake:3856-3860` writes the full statement (`maxChars: 12000`) directly via `officeWall.recordPosition` and calls `queueJobStatement(..., 'worker ' + rec.agentDir)`, whereas `runDatawake:4131` calls `positionWallRecordDatawake` → `officeWall.lineFromDatawake` (`officeWall.js:221`), which truncates to 600 chars and tags `'datawake ' + rec.agentDir`.

---

## 3. The moves gate and duplicate `propose` (brief item 3)

### Finding 3.1 — `runWorkerDatawake` passes empty validation context and stages only `patrol`; every council move fails or bypasses checks
- **Pointers:** `scripts/cron-civic-run.js:3788, 3794, 3820-3824` vs `:4088-4105`; `validateDatawakeMoves` at `:3082-3216`
- **Input:** A council seat on `runWorkerDatawake` attempts any of `propose`, `work`, `answer`, `canvass`, `call-vote`, or `renew`.
- **What is wrong:** `runWorkerDatawake` initializes `stage = { patrol: [] }` (`:3788, 3794`) and passes empty/stubbed context to `validateDatawakeMoves` (`:3821-3824`). For a seat's moves to pass the same gate as `runDatawake:4088-4105`, the runner must carry:
  1. **Staging slots + tools** for each allowed seat move (currently only `patrol_set` → `stage.patrol`, `workerWake.js:826-831`).
  2. **`moldCfg`** (`require('../lib/civicMolds').loadMoldsFromBeats(ROOT)`, `cron-civic-run.js:4090`): absent in `runWorkerDatawake:3821-3824`, so any motion `propose` skips `:3123` and fails `categoryIssue` at `:3124`.
  3. **`boardIds`** (`cron-civic-run.js:4091`): `new Set()` in `runWorkerDatawake:3822`, so every `work` (`:3140`), `call-vote` (`:3158`), and `renew` (`:3166`) is rejected with `initiative-not-on-board`.
  4. **`childToParent` and `geographyIssue`** (`cron-civic-run.js:4092-4093`): `{}` / omitted in `runWorkerDatawake:3822`, so any child neighborhood (e.g., `Old Oakland` → `Downtown`) fails `hoodAuthorityReason` (`:3065-3078`) on `propose`, `canvass`, `call-vote`, and `renew`, and a missing map is not fail-closed at `:3115`, `:3002`, `:3051`.
  5. **`confrontations`, `answeredConfrontationIds`, `answerEvidenceAvailable`** (`cron-civic-run.js:4095-4097`): `[]`, `new Set()`, `false` in `runWorkerDatawake:3822-3823`, so every `answer` fails `:3143` (`answer-evidence-unavailable`).
  6. **`trackerRows`, `moveLedger`, `loadPetitionData`** (`cron-civic-run.js:4102-4104`): `[]`, `null`, `() => ({})` in `runWorkerDatawake:3823`, so every `call-vote` (`:2985`) and `renew` (`:3036`) fails `*-row-not-found`, and cross-seat same-week duplicate `call-vote` (`:2990-2996`) / `renew` (`:3040-3046`) checks are silently skipped.

### Finding 3.2 — Duplicate `propose` is only blocked by the legacy 1-move cap; cross-wake duplicates and `civicFloor.js` `planFloor` are unguarded
- **Pointers:** `scripts/cron-civic-run.js:3119-3136, 3184-3189, 3231-3238`; `scripts/civicFloor.js:37, 66-68`; `scripts/applyTrackerUpdates.js:782-785`
- **Input:** (a) A seat calls a propose tool twice in one wake with the same title when the 1-move cap is relaxed (or `civic47Pilot === true`), OR (b) a seat files the same-title `propose` on Monday and again on Thursday of the same week.
- **What is wrong:**
  - Today, on the live legacy path (`civic47Pilot === false`), a second `propose` in **one wake** IS caught at `cron-civic-run.js:3185-3188` (`second-consequential-move`).
  - It is **not** caught if `civic47Pilot === true` (`:3185`), nor if a tool-loop wake calls `validateDatawakeMoves` per tool call or relaxes the 1-move cap. `validateDatawakeMoves:3119-3136` never checks `ctx.moveLedger` for same-title `propose` (unlike `call-vote` at `:2989-2996` and `renew` at `:3039-3046`).
  - Furthermore, `moveLedgerLines` (`cron-civic-run.js:3232-3235`) assigns the same base `moveId` (`MV-<cycle>-<agentDir>-<date>`) to every non-`answer` move in one wake, so two accepted non-`answer` moves in one wake would silently overwrite each other on last-line-wins fold (`:3286`).
  - Downstream on the **old close path**, `applyTrackerUpdates.js:782-785` skips the second same-title candidate via `existingKeys.has(key)` but still marks `candidateOutcome[moveId] = true` (recorded as succeeded).
  - Downstream on the **new floor**, `civicFloor.js:37, 66-68` builds `minted` from existing `trackerRows` only and **never adds accepted `moves` to `minted` inside the loop** — so two same-title pending mold proposals from the same seat in one week (distinct `moveId`s) both enter `plan.items` as two separate ballot items.

---

## 4. The floor and `civicMotionsOn` (brief item 4)

### Finding 4.1 — Floor gating and C119 seed defaults match the reads, with a mid-week config-skew caveat
- **Verified:**
  - `phase01-config/engine94SheetContract.js:595-650` (`ensureCivic51Config_`, called at `phase01-config/godWorldEngine2.js:602`) seeds 32 `World_Config` rows: 7 `civicMold_*`, 6 `civicMoldStand_*`, and 19 numeric dials with `civicMotionsOn = 0` (`:615`), `civicStandStartCycle = 0` (`:618`), `hoodOwnRampStartCycle = 0` (`:623`), and all 10 `approval*` dials at `0` (`:628-637`).
  - `scripts/civicFloor.js:151-162` reads `World_Config` live and returns `{ on: false, told }` with zero model calls when `civicMotionsOn !== 1` (unless `opts.force`).
  - `scripts/buildCivicOfficeSlice.js:1232-1262` (`loadCategoryMenu`) reads `output/beats/Civic_Motion_Config.jsonl` via `lib/civicMolds.js:86-94` (`loadMoldsFromBeats`). When that file is absent or `civicMotionsOn !== 1`, it falls back to the 8 `PROPOSAL_CATEGORIES` in `lib/initiativePhaseContract.js:179-188` with `motions` unset.
- **Caveat / failure shape (`scripts/civicFloor.js:151` vs `lib/civicMolds.js:86-94`, `scripts/dumpBeatTabs.js:244`):**
  - **Input:** After C119 seeds `World_Config` with `civicMotionsOn = 0`, the builder flips `civicMotionsOn = 1` on `World_Config` mid-week without re-running `dumpBeatTabs.js`.
  - **What is wrong:** `civicFloor.js:151` reads live `World_Config` and immediately treats the floor as open, while `buildCivicOfficeSlice.js:1235`, `cron-civic-run.js:4090` (`validateDatawakeMoves`), and `cron-civic-run.js:3272` (`motionProposalTest`) read `output/beats/Civic_Motion_Config.jsonl` and still see `on = false` until the next beat dump. Also, any seat moved off `buildPack` onto `workerWake` will bypass `buildCivicOfficeSlice.js:1235` entirely and must read `lib/civicMolds.js` (and `City_Treasury.jsonl`) itself.

---

## 5. Codex's three findings in `scripts/workerWake.js` (brief item 5)

### Finding 5.1 — Codex Finding 2 (unreadable snapshot reported as empty) IS LIVE in `scripts/workerWake.js`
- **Pointers:** `scripts/workerWake.js:43-48` (`readJsonl`), `:690-694` (`ledgerSnapshot`), `:713-715` (`neighborhoodRead`); also `:40` (`readPrev`), `:66-75` (`loadMoves`)
- **Input:** `output/simulation_ledger_snapshot.jsonl` is missing or unreadable, and a seat on `workerWake` calls `neighborhood_read({ neighborhood: "Fruitvale" })`.
- **What is wrong:** `readJsonl` (`:44`) catches every `fs.readFileSync` error and returns `[]`. `ledgerSnapshot` (`:693`) passes that `[]` straight to `neighborhoodRead` (`:713-715`), which replies to the seat:
  `Residents on the city's ledger who live there (0):\nnone`
  instead of saying the resident snapshot is unavailable — the exact silent-empty failure from Codex Finding 2. (The same `catch { return []; }` pattern appears in `loadMoves` at `:68`, which turns an unreadable moves directory into `- nothing on record` at `:635`, and in `readPrev` at `:40`.)
- **Codex Finding 1 (raw-JSON fallback leaking build fields):** Verified **not present** in `scripts/workerWake.js` (no `JSON.stringify` fallback on event/record objects; all blocks render explicit columns via `table()`).
- **Codex Finding 3 (duplicate `propose`):** Covered in Finding 3.2 above — `workerWake.js` has no `propose` tool yet, so any new seat move tool must enforce per-wake and same-week deduplication before staging.

---

## 6. Other factual mismatches in `Reads done 2026-12-01` (brief item 6)

### Finding 6.1 — Worker count is 17 in `workerWake.js` (14 on `workerRota`), not "15 workers" running `runWorkerDatawake`
- **Pointers:** `docs/plans/2026-11-10-role-citizens-wake-as-themselves.md:101`; `scripts/workerWake.js:540-558`; `scripts/civic-office-map.json:610-620`; `scripts/cron-civic-run.js:2799-2803`
- **Input:** Plan line 101 states: *"The mold, as it runs for the 15 workers (`workerWake.buildWake`, `runWorkerDatawake`)."*
- **What is wrong:** `workerWake.js` has **17** entries in `FILLS`/`JOBS` (`:540-558`). Of those, **15** appear in `civic-office-map.json` (`CULTURE-DIR` and `CLERK-01` are not yet in `civic-office-map.json`), and only **14** actually run on `runWorkerDatawake` because `SUPT-SCHOOLS` (`civic-office-map.json:618`) has `answersOnly: true` and is filtered out by `workerRota` (`cron-civic-run.js:2802`).
