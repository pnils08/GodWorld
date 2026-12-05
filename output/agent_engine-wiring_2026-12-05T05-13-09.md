WIRING CARD — Reflection_Intake (tab)   map: 2026-12-04 / 179 files / 1841 functions   MAP STALE? no. godWorldEngine2.js newest commit 2026-12-04, not newer than `generated`. compressLifeHistory.js and updateCivicApprovalRatings.js were not run through the mapmeta check. Map is INCOMPLETE on writers (see WRITE PATH and TABS).

DEFINITION
  Tab, not a function. Tab name constant: utilities/compressLifeHistory.js:125 `REFLECTION_INTAKE_TAB = 'Reflection_Intake'`
  Column layout (A–K): utilities/compressLifeHistory.js:128-133 (RI_COL_* constants)
  Manifest: docs/engine/SHEETS_MANIFEST.md:13 (A ts … K resolves; "Writers (Node, direct append)")
  Sheet map: ENGINE_STUB_REVERSE.json sheets["Reflection_Intake"] — writers: phase05-citizens/updateCivicApprovalRatings.js::updateCivicApprovalRatings_, utilities/compressLifeHistory.js::compressLifeHistory_; readers: updateCivicApprovalRatings_, compressLifeHistory_, getGriefConfig_, readPendingReflections_

PHASE POSITION (functions that touch the tab)
  updateCivicApprovalRatings_ (phase05-citizens/updateCivicApprovalRatings.js:499)
    production entry : Phase5-ApprovalRatings @ godWorldEngine2.js:737 — BEFORE Phase10-ExecuteIntents (:969)
    cycle-phases     : Phase5-ApprovalRatings @ godWorldEngine2.js:2458 — BEFORE Phase10-ExecuteIntents (:2668)
  compressLifeHistory_ (utilities/compressLifeHistory.js:480)
    production entry : Phase9-CompressLifeHistory @ godWorldEngine2.js:910 — BEFORE Phase10-ExecuteIntents (:969)
    cycle-phases     : Phase9-CompressLifeHistory @ godWorldEngine2.js:2623 — BEFORE Phase10-ExecuteIntents (:2668)
  readPendingReflections_ (utilities/compressLifeHistory.js:421), called from compressLifeHistory.js:537 (inside compressLifeHistory_, so same phase as above)
  getGriefConfig_ (utilities/compressLifeHistory.js:100): no Reflection_Intake reference in its body (:100-112). See MAP DISCREPANCIES.
  Phase10-ExecuteIntents: production :969, cycle-phases :2668 (executePersistIntents_)

CALLERS (tab-level sweep, grep "'Reflection_Intake'|\"Reflection_Intake\"" over phase*/ lib/ utilities/ scripts/)
  Engine phases: no direct call sites beyond the constant at compressLifeHistory.js:424 (readPendingReflections_) and updateCivicApprovalRatings.js:688 (getSheetByName).
  Other readers/writers listed under TABS below.

S FIELDS
  Not applicable to a tab card; no S.field work done.

OTHER CTX
  ctx.ss @ utilities/compressLifeHistory.js:423-424 (readPendingReflections_: ctx.ss.getSheetByName)
  ctx.ss @ phase05-citizens/updateCivicApprovalRatings.js:688 (ss.getSheetByName)
  ctx._griefConfig @ utilities/compressLifeHistory.js:101,110 (cache for getGriefConfig_, not a Reflection_Intake read)

WRITE PATH
  Engine-phase writes:
  INTENT  queueCellIntent_(ctx, REFLECTION_INTAKE_TAB, pending[p].rowNum, RI_COL_APPLIED, 'yes', …) @ utilities/compressLifeHistory.js:833 → Reflection_Intake col G (applied=yes). Inside compressLifeHistory_ (Phase 9, BEFORE Phase10 executor).
  DIRECT  none in updateCivicApprovalRatings.js. Line :688 is getSheetByName + getDataRange().getValues() (READ) only; no setValue/appendRow/queue call on the tab in that file.
  DIRECT  none in utilities/compressLifeHistory.js. Grep for setValue|setValues|appendRow|clearContent|deleteRows returned no matches for that file.
  Math.random: none found in updateCivicApprovalRatings.js or compressLifeHistory.js (not exhaustively grepped beyond the write-pattern sweep; the pattern sweep did not include Math.random).

  Direct appends OUTSIDE engine phases (sheets.appendRows, not intents; none listed in the map's writers):
  lib/personaProvider.js:206 `sheets.appendRows('Reflection_Intake', [[…]])` — inside drainConversationReflection_ (lib/personaProvider.js:128)
  scripts/citizen-exchange.js:211 appendRows
  scripts/citizen-wake.js:598 appendRows
  scripts/citizenVoice.js:476 appendRows
  scripts/cron-work-wake.js:507 appendRows
  scripts/cron-saturday-run.js:658 appendRows(out.rows)
  scripts/civisJournal.js:543 `appendRows: (rows) => …appendRows('Reflection_Intake', rows)` (wrapper)
  scripts/cron-civic-run.js:97 appendRows wrapper
  scripts/discord-reflection.js:389 appendRow wrapper
  scripts/citizenVoice.readMemo.test.js:22 (test fixture)
  Not in phase order; they run from cron/scripts, so the Phase-10 BEFORE/AFTER test does not apply to them.

TABS
  Reflection_Intake  writers (map): updateCivicApprovalRatings_, compressLifeHistory_ (see discrepancy). Writers (grep, direct appends): the 9 scripts/lib sites above. Readers (map): updateCivicApprovalRatings_, compressLifeHistory_, getGriefConfig_, readPendingReflections_. Readers (grep, non-engine): scripts/buildCitizenWeekDigest.js:92; scripts/canvassDoors.js:170; scripts/civicPetitions.js:260; scripts/civisJournal.js:542; scripts/cron-civic-run.js:96; scripts/cron-saturday-run.js:656; scripts/dumpBeatTabs.js:79 (beat export); scripts/drainReflectionBacklog.js:43; scripts/extractBondsFromWakes.js:257; scripts/seatWake.js:243; scripts/worldViewCheck.js:232; scripts/stubEngine.js:173 (listing); scripts/discord-reflection.js:388; lib/personaProvider.js:138 (read before append, INTERVIEW dedupe); lib/jobStatementRows.test.js:235 (test).
  manifest: SHEETS_MANIFEST.md:13

MAP DISCREPANCIES (verified against bodies)
  1. updateCivicApprovalRatings_ is listed as a WRITER in sheets["Reflection_Intake"], but its only tab touch is a READ at updateCivicApprovalRatings.js:688-689.
  2. getGriefConfig_ is listed as a READER, but its body (compressLifeHistory.js:100-112) does not touch the tab.
  3. The map lists no writers for the 9 direct appends above (including lib/personaProvider.js:206 and scripts/citizen-wake.js:598). compressLifeHistory.js:130-131 comment also names only citizen-wake.js and citizen-exchange.js as writers.
  4. docs/plans/2026-06-21-tier1-dial-essence-backfill.md:28 says "no engine phase reads Reflection_Intake." That is now false: compressLifeHistory.js:424 reads it inside Phase 9.

OPEN WORK
  ROLLOUT_PLAN.md: grep for "Reflection_Intake" and "research.14" returned no matches.
  Adjacent (not naming the tab):
  engine.349  Dials move: the middle counts LIVE stage 58. C118: 2,960 Dial_Moves rows…   (ROLLOUT_PLAN.md:69)
  engine.351  Intake complete or it waits: LIVE stage 65. C118: first held row (Carmen Mesa)…   (ROLLOUT_PLAN.md:71)
  infrastructure.20  Shared sheet append starts at column A (builder 11-24): rows land shifted on sparse tabs, twice on the intake tab. Read the ~45 callers first   (ROLLOUT_PLAN.md:112)
  Plan docs (grep -rln over docs/plans/, 205 files scanned):
  docs/plans/2026-06-04-mags-citizen-loop.md
  docs/plans/2026-06-21-tier1-dial-essence-backfill.md
  docs/plans/2026-06-26-citizen-signal-story-emergence.md
  docs/plans/2026-06-29-citizen-signal-detector-build.md
  docs/plans/2026-07-01-persistence-seams-content-ledger.md
  docs/plans/2026-07-04-voice-dial-sync-contract-build.md
  docs/plans/2026-07-06-citizen-loop-deepening.md
  docs/plans/2026-07-11-citizen-voice-quote-supply.md
  docs/plans/2026-09-10-inactivity-is-regression.md
  docs/plans/2026-09-16-work-wake-packs.md
  docs/plans/2026-09-19-civic-wake-game-loop.md
  docs/plans/2026-11-10-role-citizens-wake-as-themselves.md
  docs/plans/2026-11-16-every-saved-word-reaches-the-dials.md
  docs/plans/2026-11-16-page-labels-off-citizens-memory.md
  (plus others that mention it in passing)

HISTORY (utilities/compressLifeHistory.js, the drain file; no single file covers the tab)
  8b558e9e7 engine.351 Task 11 built (…an incomplete intake waits on its tab…)
  f270182a0 Revert this engine-sheet session (…reverts a13939f02 bdc31f0e4 … 37caa50ec d9254860a 0172cb4d8…)
  0172cb4d8 engine.355 cut put back as it was at 7b6405d58
  d9254860a engine.355 reverted (reverts 7b6405d58)
  7b6405d58 engine.355: no hard-coded marriage or divorce
  5ec30058e engine.350 Task 15 pile 1 (unbenched, 10 test files red)
  (lib/personaProvider.js gitlog: 2cd349ec5, 42db7becf, c6711da54, f0c24ec17, 042ff2bab, 273005395)
  (phase05-citizens/updateCivicApprovalRatings.js gitlog: e1fa73d81, 16c655dba, 31ed0bf61, a701ded16, e39a38052, e87362b49)

NOT DONE
  Second target: none given.
  Map freshness not run for utilities/compressLifeHistory.js or lib/personaProvider.js.

FILES OPENED
  docs/engine/SHEETS_MANIFEST.md (grep)
  docs/engine/ROLLOUT_PLAN.md (grep ×2)
  docs/plans/ (grep, 205 files scanned)
  phase01-config/godWorldEngine2.js (grep; read :905-914)
  phase05-citizens/ (grep)
  phase05-citizens/updateCivicApprovalRatings.js (read :670-719; grep)
  utilities/ (grep, 52 files scanned)
  utilities/compressLifeHistory.js (read :96-111, :110-139, :280-324, :421-480 partial; grep)
  utilities/citizenMemory.js (grep, no match)
  lib/personaProvider.js (read :130-219; grep)
  lib/ (grep, 71 files scanned)
  scripts/ (grep, 840 files scanned)
  scripts/stubEngine.js (grep)
  phase*/*.js (grep, 127 files scanned)
  map_lookup: sheet, gitlog ×2, mapmeta ×2

---

## Coverage (measured by the harness, not claimed by the agent)

- engine phase files in repo: **127**
- opened by this run: **127** (100%)
- never opened: **0**


_agent=engine-wiring model=anthropic/claude-haiku-5.5 provider=openrouter turns=5 toolCalls=28 in=168208 out=12013_
_Any count in the report above that disagrees with this footer is the agent's claim, not a measurement._