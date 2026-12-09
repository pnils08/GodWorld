WIRING CARD — WorldEvents_V3_Ledger (tab)   map: 2026-12-04 / 179 files / 1841 functions   MAP STALE: phase01-config/godWorldEngine2.js last committed 2026-12-08, after map generation. Phase lines below come from a live grep; the tab entries come from the map.

DEFINITION
  utilities/sheetNames.js:25  WORLD_EVENTS_V3_LEDGER: 'WorldEvents_V3_Ledger'
  scripts/auditSheetHeaders.js:35  'WorldEvents_V3_Ledger': { (header contract)
  utilities/ensureWorldEventsV3Ledger.js:22  requireTab_(ss, 'WorldEvents_V3_Ledger')   (no create; header lives on the tab)
  phase10-persistence/recordWorldEventsv3.js:74  ctx.ss.getSheetByName('WorldEvents_V3_Ledger')   (writer, v3.7)

PHASE POSITION
  production entry : Phase5-EnsureEventsV3 @ godWorldEngine2.js:728 — BEFORE Phase10-ExecuteIntents (:970)
  production entry : Phase2-Transit @ godWorldEngine2.js:687 — BEFORE Phase10-ExecuteIntents (:970)
  production entry : Phase10-RecordEventsV3 @ godWorldEngine2.js:922 — BEFORE Phase10-ExecuteIntents (:970)
  cycle-phases     : Phase2-Transit @ godWorldEngine2.js:2415 — BEFORE Phase10-ExecuteIntents (:2676)
  cycle-phases     : Phase5-EnsureEventsV3 @ godWorldEngine2.js:2456 — BEFORE Phase10-ExecuteIntents (:2676)
  cycle-phases     : Phase10-RecordEventsV3 @ godWorldEngine2.js:2642 — BEFORE Phase10-ExecuteIntents (:2676)
  (Phase10-ExecuteIntents: production :970, cycle-phases :2676. Both entries wire all three labels.)

CALLERS (WRITERS AND READERS OF THE TAB)
  godWorldEngine2.js:728          ensureWorldEventsV3Ledger_(ctx)       (no data read; returns the tab handle)
  godWorldEngine2.js:922          recordWorldEventsv3_(ctx)             (production)
  godWorldEngine2.js:2456         ensureWorldEventsV3Ledger_(ctx)       (cycle-phases)
  godWorldEngine2.js:2642         recordWorldEventsv3_(ctx)             (cycle-phases)
  phase02-world-state/updateTransitMetrics.js:409   loadPreviousCycleEvents_(ctx, cycle)   (called inside updateTransitMetrics_Phase2_, reached via godWorldEngine2.js:687 / :2415)

WRITE PATH
  INTENT  queueBatchAppendIntent_(ctx, 'WorldEvents_V3_Ledger', rows, …, 'events', 100) @ phase10-persistence/recordWorldEventsv3.js:279-286 → WorldEvents_V3_Ledger   (queued before executor in both entries; executed at Phase10-ExecuteIntents)
  DIRECT  none found in the sweep of phase*/, lib/, utilities/, scripts/
  Writes only columns A–G; H–AC are written as '' (recordWorldEventsv3.js:244-273).
  Math.random: none in the writer body (recordWorldEventsv3.js:71-290). Line 44 is a comment only. Uses safeRand_(ctx) at :72 and ctx rng at :242.

READ PATH
  DIRECT  loadPreviousCycleEvents_ @ phase02-world-state/updateTransitMetrics.js:1010-1045: getSheetByName :1019, getDataRange().getValues() :1022; reads Cycle, Domain, Severity, Neighborhood (:1026-1029), filters to prevCycle (:1035).
  HANDLE  ensureWorldEventsV3Ledger_ (utilities/ensureWorldEventsV3Ledger.js:22) — requireTab_ only.
  HANDLE  recordWorldEventsv3_ (recordWorldEventsv3.js:74-75) — getSheetByName and return-if-missing only; reads no data.
  SCRIPT READERS (grep; not in the map's readers list)
    scripts/buildCivicVoicePackets.js:351  getSheetData('WorldEvents_V3_Ledger')
    scripts/buildDeskPackets.js:436        safeGet('WorldEvents_V3_Ledger')
    scripts/queryLedger.js:479             getSheetAsObjects('WorldEvents_V3_Ledger')
    scripts/workerWake.js:251              rows('WorldEvents_V3_Ledger') filtered on Domain
    scripts/worldViewCheck.js:60           readRows(…'WorldEvents_V3_Ledger.jsonl')
    scripts/worldViewCheck.js:668          arr(sources.world, 'WorldEvents_V3_Ledger') — Domain, EventDescription, EventType
    scripts/transitCauses.test.js:38       fixture (test only)
    Plus name-list references (no read shown): scripts/checkCycle81Data.js:15, scripts/cityFeedWriter.js:38, scripts/dumpBeatTabs.js:87, scripts/engineAuditor.js:65, scripts/stubEngine.js:169, scripts/queryLedger.js:656, scripts/workerWake.js:719, phase10-persistence/cycleExportAutomation.js:55.
    (Not classified as PROSE-PARSER: the tab-field procedure in the spec covers field readers only.)

TABS
  WorldEvents_V3_Ledger  writers: phase10-persistence/recordWorldEventsv3.js::recordWorldEventsv3_ (INTENT)
                         readers: phase02-world-state/updateTransitMetrics.js::loadPreviousCycleEvents_ ; utilities/ensureWorldEventsV3Ledger.js::ensureWorldEventsV3Ledger_ (handle only) ; phase10-persistence/recordWorldEventsv3.js::recordWorldEventsv3_ (handle only)
  manifest: docs/engine/SHEETS_MANIFEST.md:65 — "`WorldEvents_Ledger` / `WorldEvents_V3_Ledger`: Major global events (e.g. weather, crises)."
  Name-only in the map: the STUB map's sheets entry lists the same writer and three readers (node map_lookup sheet). Nothing else.

OPEN WORK
  ROLLOUT_PLAN.md: NOT FOUND (no match for WorldEvents_V3_Ledger, recordWorldEventsv3, ensureWorldEventsV3Ledger, updateTransitMetrics)
  docs/plans/2026-09-09-transit-hood-alignment-plan.md:39 — "WorldEvents_V3_Ledger columns A–G: Timestamp, Cycle, Desc, Type, Domain, Severity, Neighborhood (recordWorldEventsv3.js:41…)"
  docs/plans/2026-09-09-transit-hood-alignment-plan.md:78 — "loadPreviousCycleEvents_ → read WorldEvents_V3_Ledger …"
  docs/plans/2026-09-13-run-cycle-packages-the-world.md:228 — crisisSaturation reads live WorldEvents_V3_Ledger C101–C107 (SAFETY-domain counts)
  docs/plans/2026-08-17-sheet-weight-reduction.md:56, :133 — superseded-pair candidate WorldEvents_Ledger vs WorldEvents_V3_Ledger
  docs/plans/2026-04-28-phase-42-writer-consolidation.md:236 — recordWorldEventsv3.deriveDomain keyword classifier polish (separate ROLLOUT followup, S184)
  docs/plans/2026-08-02-neighborhood-truth-source-migration.md:173 and 2026-08-15-civic-edge-truth-migration.md:493 — name recordWorldEventsv3 in a list

HISTORY
  recordWorldEventsv3.js (writer):
    b9c85cc4f engine.240c: a hoodless world event is recorded on a canon hood, not a real-Oakland domain pool
    07d61a454 S352 engine.99 Cohort 2 — core-sim subset becomes 

---

## Coverage (measured by the harness, not claimed by the agent)

- engine phase files in repo: **127**
- opened by this run: **127** (100%)
- never opened: **0**


_agent=engine-wiring model=anthropic/claude-haiku-5.5 provider=openrouter turns=4 toolCalls=21 in=88440 out=11575_
_Any count in the report above that disagrees with this footer is the agent's claim, not a measurement._