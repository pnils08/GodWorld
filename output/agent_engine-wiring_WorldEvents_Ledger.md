WIRING CARD — WorldEvents_Ledger (tab)   map: 2026-12-04 / 179 files / 1841 functions   MAP STALE? no (newest commit on recordWorldEventsv25.js: 2026-09-06)

Scan note: the first unfiltered grep also matched `.claude/worktrees/*` and `output/*` copies (16149 files scanned). Those are not live code and are excluded below. Live-tree sweeps were re-run per directory (`phase*/`, `scripts/*.js`, `utilities/*.js`, `lib/*.js`, `phase10-persistence/*.js`, `scripts/engine-auditor/*.js`).

DEFINITION
  phase10-persistence/recordWorldEventsv25.js:31  recordWorldEvents25_(ctx) — header says v2.3 (:3, :9); its Logger line says "v2.2" (:110). VERSION DRIFT: header v2.3 vs log v2.2.
  phase10-persistence/recordWorldEventsv25.js:125  ensureWorldEventsLedger_(ctx) → `return requireTab_(ctx.ss,'WorldEvents_Ledger')` (:128); no creation.
  phase10-persistence/recordWorldEventsv25.js:143  upgradeWorldEventsLedger_(ctx) — DIRECT writer; zero live callers (see CALLERS).

PHASE POSITION
  Writer recordWorldEvents25_:
    production entry : Phase10-RecordEvents25 @ godWorldEngine2.js:921 — BEFORE Phase10-ExecuteIntents (:970)
    cycle-phases     : Phase10-RecordEvents25 @ godWorldEngine2.js:2641 — BEFORE Phase10-ExecuteIntents (:2676)
  Reader worldEventsEngine_ (phase04-events/worldEventsEngine.js:47):
    production entry : Phase4-WorldEvents @ godWorldEngine2.js:704 — BEFORE Phase10-ExecuteIntents (:970)
    cycle-phases     : Phase4-WorldEvents @ godWorldEngine2.js:2432 — BEFORE Phase10-ExecuteIntents (:2676)
  Ensure ensureWorldEventsLedger_:
    production entry : Phase5-EnsureEventsLedger @ godWorldEngine2.js:726 — BEFORE :970
    cycle-phases     : Phase5-EnsureEventsLedger @ godWorldEngine2.js:2454 — BEFORE :2676
  upgradeWorldEventsLedger_: NOT FOUND in any phase entry (no caller in the live tree).

CALLERS
  worldEventsEngine_ — godWorldEngine2.js:704 and :2432 (the two Phase4-WorldEvents lines above); phase04-events/worldEventsEngine.js:47 is its definition.
  recordWorldEvents25_ — godWorldEngine2.js:921, :2641.
  ensureWorldEventsLedger_ — godWorldEngine2.js:726, :2454.
  upgradeWorldEventsLedger_ — NOT FOUND in phase*/, scripts/*.js, utilities/*.js, lib/*.js, phase10-persistence/*.js, scripts/engine-auditor/*.js. (ENGINE_STUB_REVERSE lists it as a reader, which its body does not support: it writes.)

TABS
  WorldEvents_Ledger
    writers (map): recordWorldEvents25_ (recordWorldEventsv25.js) — INTENT
                   upgradeWorldEventsLedger_ (recordWorldEventsv25.js:143) — DIRECT; map does not list it as a writer (see WRITE PATH)
    readers (map): worldEventsEngine_ (worldEventsEngine.js); ensureWorldEventsLedger_ and upgradeWorldEventsLedger_ (recordWorldEventsv25.js)
    manifest: docs/engine/SHEETS_MANIFEST.md:65 (§6 Narrative: "Major global events (e.g. weather, crises)"). No §9 carve-out row names this tab (grep of the manifest: only line 65 matches).
    other live sites:
      phase04-events/worldEventsEngine.js:238  ctx.ss.getSheetByName('WorldEvents_Ledger') — READ
      phase04-events/worldEventsEngine.js:240  evLedger.getDataRange().getValues() — READ (cross-cycle dedup, last 5 cycles, :245–251)
      phase10-persistence/recordWorldEventsv25.js:32  getSheetByName — existence check only
      phase10-persistence/cycleExportAutomation.js:56  EXPORT_SHEETS list literal (export, no direct read seen)
      scripts/checkCycle81Data.js:14  list literal
      scripts/checkCycleNumber.js:32  sheets.getSheetData('WorldEvents_Ledger') — READ
      scripts/engineAuditor.js:84  list literal
      scripts/post-cycle-review.js:61  get('WorldEvents_Ledger!A1:Z') — READ
      scripts/stubEngine.js:169  list literal
      scripts/engine-auditor/detectLedgerCompleteness.js:65  audit config row {cycleColumn:'Cycle', zeroRowSeverity:'medium'} — READ by the auditor
      utilities/sheetNames.js:24  WORLD_EVENTS_LEDGER constant — NO live importer found (phase*/, scripts/*.js, utilities/*.js, lib/*.js all return no use of WORLD_EVENTS_LEDGER)

WRITE PATH
  INTENT  queueBatchAppendIntent_ @ phase10-persistence/recordWorldEventsv25.js:101 → WorldEvents_Ledger (batch 100; rows A–V built at :70–98; 22 columns; before the executor at both entry points)
  DIRECT  setValues / setFontWeight @ recordWorldEventsv25.js:158, :159, :168 (inside upgradeWorldEventsLedger_) → WorldEvents_Ledger   [after-executor? N/A — no caller; not listed in SHEETS_MANIFEST §9]
  Math.random: none in recordWorldEventsv25.js (grep: no matches).
               worldEventsEngine.js:55 — comment only ("else Math.random"). Actual RNG: ctx.rng (:56) → seeded mulberry32_ (:57–58) → throws (:59). No Math.random call found.

OPEN WORK
  docs/engine/ROLLOUT_PLAN.md — NOT FOUND (grep "WorldEvents|recordWorldEvents|worldEventsEngine": no matches)
  docs/plans/2026-07-18-event-pools-design.md:216 — "WorldEvents_Ledger read for dedup only (L289-308)" — live dedup read is worldEventsEngine.js:235–257 (drift in the plan's line cite)
  docs/plans/2026-09-29-sim-holiday-calendar.md:240 — SecondDawn scan; WorldEvents_Ledger Holiday column 11
  docs/plans/2026-08-17-sheet-weight-reduction.md:56 — superseded-pair candidate WorldEvents_Ledger vs WorldEvents_V3_Ledger
  docs/plans/2026-06-24-engine-output-canon-coverage.md:34 — "WorldEvents_Ledger (v2.5 dupe of V3)"
  docs/plans/2026-11-16-evening-reaches-the-hoods.md:49 — names WorldEvents_Ledger among the seed-count readers of S.storySeeds

HISTORY (recordWorldEventsv25.js; map_lookup returned 4, not 6)
  3b8b51b49 S428 engine.119 Wave A — the cycle never creates a tab; the C104 crash site gets retry; pre-mortem diffs required tabs against the sheet
  9a9802139 ES5 fixes batch 3 - upgrade functions in persistence layer
  507cc9515 Implement Tier 5 V3 Completion - Write-intents, Replay, Dry-run modes
  3cb7b3235 Reorganize scripts by engine phase
  (worldEventsEngine.js history, map_lookup returned 6: c3c38aa00 engine.273 wave 2 A; eb7ef6d61 S271 in-world dates; 154031178 S199 Phase B.5 dedup; af402828a Math.random silent-fallback sweep; 4790f52ca Fix 5 engine bugs; 11facc06a Complete cooldown integration)

FILES OPENED
  docs/engine/SHEETS_MANIFEST.md (read 1–200, 63–66; grep WorldEvents_Ledger)
  phase10-persistence/recordWorldEventsv25.js (read 1–200, 200–209; grep Math.random)
  phase04-events/worldEventsEngine.js (read 47–62, 225–264; grep Math.random)
  phase10-persistence/cycleExportAutomation.js (read 45–69)
  phase01-config/godWorldEngine2.js (grep)
  docs/engine/ROLLOUT_PLAN.md (grep)
  docs/plans/ (grep)
  Greps over: repo root (unfiltered, incl. worktree/output copies, excluded), phase*/*.js, scripts/*.js, utilities/*.js, lib/*.js, phase10-persistence/*.js, scripts/engine-auditor/*.js
  map_lookup: sheet, gitlog ×2, mapmeta (ctxmap and sfield not used; tab procedure does not call for them)

---

## Coverage (measured by the harness, not claimed by the agent)

- engine phase files in repo: **127**
- opened by this run: **127** (100%)
- never opened: **0**


_agent=engine-wiring model=anthropic/claude-haiku-5.5 provider=openrouter turns=7 toolCalls=26 in=445127 out=15689_
_Any count in the report above that disagrees with this footer is the agent's claim, not a measurement._