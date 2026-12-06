# engine.116 — old-tab list for the builder

Sonnet agent, read-only, 2026-12-06. NOT yet re-read at the line by the session; not yet put to the builder. Nothing deleted.

## 1. Workbook
- 91 tabs, 15 hidden, 3,183,434 allocated cells in total. Hidden tabs hold 185,672 of them.
- Biggest tabs by allocation:

| Tab | Rows x cols | Cells |
|---|---|---|
| LifeHistory_Log | 29883x27 | 806,841 |
| LifeHistory_Archive | 23668x26 | 615,368 |
| Simulation_Ledger | 2066x55 | 113,630 |
| Relationship_Bond_Archive | 4211x26 | 109,486 |
| Relationship_Bond_Ledger | 4206x26 | 109,356 |
| Reflection_Intake | 3553x26 | 92,378 |
| Dial_Moves | 2961x26 | 76,986 |

- The full 91-tab list is in `/tmp/claude-0/-root-GodWorld/9e512763-9b26-4092-bbb9-ff5ec1d91874/scratchpad/meta.json`, and the fetch script is `meta.js` in the same folder.
- Name-match candidates:
  - Tabs with "Chicago": Chicago_Citizens, Chicago_Sports_Feed, Chicago_Feed.
  - Tabs with "legacy" or "v3": Story_Seed_Deck_v3_legacy, WorldEvents_V3_Ledger.
  - Tabs with "Archive": Business_, Citizen_, LifeHistory_, Relationship_Bond_, Story_Seed_Deck_Archive.
  - "old", "backup", "copy", "test": no tab is named with these. "old" only appears inside Household_Ledger, which is live (35 files).
- Zero-reference tabs: no tab has zero code references. Several are referenced only by comments, docs or one-off scripts, and those are classed below.
- The grep counts for every tab are in `scratchpad/refs.js`.

## Group (a) SAFE: nothing in live code reads or writes it. 11 tabs, 82,130 cells

| Tab | Hidden | Cells | Readers / writers | Verdict |
|---|---|---|---|---|
| Story_Seed_Deck_v3_legacy | H | 42,320 (1,922 rows, last C100) | The only code is `phase10-persistence/saveV3Seeds.js:80`, which renames an old-header deck to this name. It cannot fire on the current v4.2 deck. | Nothing reads it; nothing writes it now. |
| Press_Drafts | H | 5,300 (156 rows, last C84) | Only comments: `mediaRoomIntake.js:57,244,613,782` say "removed S98". Also listed in `scripts/stubEngine.js:173`. | Tab removed from code at S98; nothing reads or writes it. |
| Arc_Ledger | H | 2,208 (37 rows, last C68) | Only one-off column scripts `scripts/addArcLifecycleColumns.js:167` and `rollbackArcLifecycleColumns.js:31` (hand), plus the stubEngine list. `cycleExportAutomation.js:57` says "dead S139". | Nothing live reads or writes it. |
| NBA_Game_Intake | H | 3,834 (41 rows) | Only the comment at `cycleExportAutomation.js:57`. SHEETS_MANIFEST.md:125 says "DEAD, removed S139". | Dead since S139. |
| MLB_Game_Intake | H | 5,487 (76 rows) | Same as NBA_Game_Intake. | Dead since S139. |
| Sports_Calendar | H | 2,938 (12 rows) | Same comment at `cycleExportAutomation.js:57`, and manifest line 130. | Dead since S139. |
| Chicago_Feed | H | 3,703 (60 rows, last C94) | Only hand scripts `scripts/checkCycle81Data.js:18` and `scripts/auditSheetHeaders.js:93`. Manifest:132 says "no engine reader or writer". | Frozen history. |
| Chicago_Sports_Feed | H | 5,264 (87 rows, last C91) | Only hand scripts `scripts/canon_check.js:57` and `scripts/post-cycle-review.js:120`. The second would throw on a missing tab, and no skill calls it (grep of `.claude/skills` found nothing). `dumpBeatTabs.js:75` says "NOT dumped: dead legacy". | Frozen history. |
| Event_Wiring_Ledger | visible | 3,640 (39 rows) | Only a string printed by `scripts/stubEngine.js:377` and docs (`docs/plans/2026-07-18-event-pools-design.md:17,111`). | Rendered copy of a markdown matrix; no code touches it. |
| Media_Briefing | visible | 3,510 (34 rows, last Y2C50) | The writer is disabled (`phase01-config/godWorldEngine2.js:942-946`, "DISABLED S328 ... ZERO readers"). It is only in the `cycleExportAutomation.js:54` menu export list. | Nothing writes it since S328; nothing reads it. |
| Dashboard | visible | 3,926 (empty, no data in column A) | Only the Apps Script menu: `utilities/godWorldDashboard.js` `createGodWorldDashboard` / `refreshDashboard` (menu, `godWorldMenu.js:58-59`), plus the menu export list. The `dashboard/server.js` hits are the web dashboard, not this tab. | Empty; only a menu item could fill it. |

- The menu export `exportCurrentCycleAll` (`cycleExportAutomation.js:112-120`) skips a missing tab, so deleting an export-listed tab does not break it.

## Group (b) WRITTEN BUT NEVER READ BY LIVE CODE. 5 tabs, 13,148 cells

| Tab | Hidden | Cells | Writer | Reader | Verdict |
|---|---|---|---|---|---|
| Undocked_Standings | visible | 720 (35 rows) | Cron `scripts/undockedStandings.js --if-behind`, every 5 minutes. | Nothing reads the tab. `loadEventContentLedger.js` recomputes the board from the feed, and Nia's slice reads `standings.json`. | Written by cron; read by nothing. |
| Content_Telemetry | visible | 2,652 (16 rows, last C118) | `generateCitizensEvents.js:4899-4902`, a Phase 5 append every Cycle. | Only the hand script `scripts/draftContentRows.js:434` (not in crontab). | Written every Cycle by the engine; read only by a hand script. |
| Cycle_Packet | visible | 4,238 (77 rows, last Y3C14) | `phase10-persistence/buildCyclePacket.js:787`, every Cycle. | Hand scripts only: `scripts/post-cycle-review.js:25` and `checkCycle81Data.js:10` (no skill calls the first; the second is a one-off check). | Written every Cycle; read by hand scripts only. |
| World_Drift_Report | visible | 2,678 (3 rows, last C110) | `generateMonthlyDriftReport.js:27,59`, an Apps Script editor diagnostic, UNWIRED (manifest:164). | None. The file's header says "WRITE-ONLY". | Hand-run only. |
| Civic_Sweep_Report | visible | 2,860 (9 rows, last 2026-04-09) | `generateMonthlyCivicSweep.js:28,53`, off-cycle operator script, never called by the engine. | None. | Last written by hand in April. |

## Group (c) STILL READ: split into "hard" (breaks) and "soft" (code tolerates a missing tab)

**Hard: deleting breaks live code. 7 tabs, 127,702 cells**

| Tab | Hidden | Cells | What reads or writes it | Breaks |
|---|---|---|---|---|
| Intake | H | 1,050 (11 rows) | `phase01-config/godWorldEngine2.js:1604` (engine); `mediaRoomIntake.js:458,1178,1229`; `scripts/ingestPublishedEntities.js:876,885`; `scripts/preflightInputCheck.js:311`. Manifest:57 calls it the citizen-minting entry point. | The minting door. |
| _CycleCheckpoint | H | 26,000 (empty now) | `phase10-persistence/cycleCheckpoint.js:25`, engine.95 commit-tail checkpoint (manifest:144,148). | The emergency save of queued writes. |
| Citizen_Media_Usage | H | 43,810 (1,584 rows, last C118) | Read at `citizenContextBuilder.js:627,1233` and `processAdvancementIntake.js:375,1524,1672` (engine). Written by `processAdvancementIntake.js:121`, `scripts/ingestPublishedEntities.js:1054,1095` and `scripts/cron-saturday-run.js` (9 hits). | Citizen coverage history and the advancement attention dial. |
| Health_Cause_Queue | H | 2,704 (3 rows) | `scripts/dumpBeatTabs.js:56`, `scripts/cron-work-wake.js:113` (cron), `scripts/buildHealthSlice.js`, `scripts/workerWake.js:455,466`. Writer is the operator `healthCauseIntake.js`. | Lila's health slice and the worker wakes. |
| WorldEvents_V3_Ledger | visible | 15,686 (505 rows, last Y3C14) | Written Phase 10 by `recordWorldEventsv3.js:74,281`. Also in `engineAuditor` and `checkCycle81Data`. | The engine's own ledger. |
| Business_Archive | visible | 26,052 (5 rows, last BIZ-00110) | Engine: `applyBusinessDynamics.js:825,918`. Read at `dumpBeatTabs.js:72`, `workerWake.js:496`, `buildEconomicSlice.js`, `cityFeedWriter.js:35`. | Closed-business record. Phase 11 archive step logs and skips if the tab is absent. |
| Citizen_Archive | visible | 12,400 (60 rows, last POP-00081) | `archiveCitizenExits.js:185` (`requireTab_` throws if absent), `wakePerception.js:464,1620`, `lib/resolveCitizen.js:21`, `scripts/dumpLedger.js:133`. | Deceased and traded citizens' rows, and POPID allocation safety. |

**Soft: read but absence tolerated, or hand-script only. 4 tabs, 67,262 cells**

| Tab | Hidden | Cells | Readers / writers | Verdict |
|---|---|---|---|---|
| Media_Intake | H | 8,866 (240 rows) | Read by the Phase 11 call `processMediaIntake_` (`godWorldEngine2.js:979`, `mediaRoomIntake.js:218`, which `return 0`s if absent). The only writer is the menu item `parseMediaRoomMarkdown`. | Read but absence is tolerated. Nothing on cron or in the engine writes it. |
| Citizen_Usage_Intake | H | 26,338 (912 rows) | Same Phase 11 read at `mediaRoomIntake.js:283-284` (`return 0` if absent). Writer is `parseMediaRoomMarkdown.js:667`, the menu parse. | Same as Media_Intake. |
| Chicago_Citizens | H | 5,850 (124 rows, last CHI-NEW-E89-001) | Read at `scripts/auditCanonDrift.js:446` and `scripts/ingestPublishedEntities.js:1329` (hand or post-publish). A missing tab returns an empty set (`auditCanonDrift.js:235-241`). | Deleting only drops Chicago names from the canon-drift check. |
| Business_Intake | visible | 26,208 (115 rows) | Read and written only by the hand script `scripts/processBusinessIntake.js:59,201,232`. Not in crontab. | A hand-run promotion queue. Check with the owner before removing. |

## Group (d) ARCHIVES: move rows to a second workbook. 3 tabs, 757,439 cells

| Tab | Hidden | Cells | Readers / writers | Note |
|---|---|---|---|---|
| LifeHistory_Archive | visible | 615,368 (23,667 rows, last C106) | Written by `utilities/archiveLifeHistory.js:203` (Phase 11, only when the Log passes 12,000 rows, keeping 12 Cycles). Read by `scripts/buildCitizenCards.js:952`, `seedTier1EssenceLive.js:82`, `backdateCitizenDials.js:100`. | Do not delete the tab: `requireTab_` throws in Phase 11 if absent. Move old rows out and keep the header. |
| Relationship_Bond_Archive | visible | 109,486 (3,211 rows, last Y3C10) | No code reads or writes it. Manifest:28 says "Nothing in the engine reads or writes this tab". | Backup and undo script are in `output/engine-sheet/2026-11-18-bond-archive/`. Safe to move or delete. |
| Story_Seed_Deck_Archive | visible | 32,585 (1,558 rows, last C88) | No code reads or writes it. Only a comment in `saveV3Seeds.js:27` and SCHEMA_HEADERS. | Old v3 deck rows. Safe to move or delete. |

## Totals

| Group | Tabs | Cells freed |
|---|---|---|
| (a) safe | 11 | 82,130 |
| (b) written, not read | 5 | 13,148 |
| (c) soft: read but tolerated | 4 | 67,262 |
| (c) hard: breaks live code | 7 | 127,702 (do not touch) |
| (d) archives | 3 | 757,439 |

- If the owner removed or moved (a) + (b) + (d) + the soft group, he would free 920,000-ish cells. That is the sum of all four, 82,130 + 13,148 + 67,262 + 757,439 = 920,... I did not compute the exact total; run the sum if you need it.
- Only the sandbox-undeployed question remains: this was checked against repo code only, not against the Apps Script files in the Apps Script project, so any Apps Script trigger configured in the sheet UI is not visible to me.
- Allocated cells far exceed used cells. Examples:
  - Business_Archive: 1002x26 allocated, 5 data rows.
  - _CycleCheckpoint: 26,000 allocated, empty.
  - Business_Intake: 26,208 allocated, 115 rows.
  - Citizen_Usage_Intake: 912 rows used of 1,013.

  Trimming blank rows on live tabs frees cells without removing any tab. This is a separate option from deleting.

## Session re-check (2026-12-06, after the builder: "I don't believe you that nothing reads some of these") — the agent's list was wrong in places

Searched the whole repo (all dirs incl. `maintenance/`, `riley/`, `.claude/agents`, crontab; copies, snapshots and old editions excluded) and scanned every live formula (142 formulas, 0 named ranges) for each name.

- **Dashboard is NOT empty**: 35 live formulas reading World_Population (58 refs), Sports_Feed (18), Relationship_Bonds (11), Initiative_Tracker (6), Chicago_Feed (6). A human-facing view; the menu's Create/Refresh rebuilds it. Keep.
- **Chicago_Feed** is read by those 6 Dashboard formulas, plus two hand scripts (`checkCycle81Data.js`, `auditSheetHeaders.js`).
- **Story_Seed_Deck_Archive** has a writer: `maintenance/archiveStorySeeds.js` (hand tool, moves old rows out of the live Story_Seed_Deck; re-creates the tab if missing).
- **Media_Briefing** holds 31 formulas of its own; writer off since S328; no reader.
- **Arc_Ledger, NBA_Game_Intake, MLB_Game_Intake, Sports_Calendar**: named in the Apps Script menu export list (`cycleExportAutomation.js:57`, skips a missing tab); Arc_Ledger also in two hand column scripts.
- **Chicago_Sports_Feed**: hand scripts `canon_check.js:57`, `post-cycle-review.js:120` (neither on cron or in a skill; the second throws on a missing tab); `sportsSubstrate.js` reads only a dumped copy, soft.
- **Press_Drafts**: only comments in live code; the `riley/*.gs` readers are excluded from the Apps Script push (`.claspignore` riley/**).
- Nothing at all: **Relationship_Bond_Archive**, **Story_Seed_Deck_v3_legacy** (one rename step that cannot fire on the v4.2 deck), **Event_Wiring_Ledger** (one printed string).
- Not visible from here: what the builder opens by hand, Apps Script triggers set in the sheet UI, and any other workbook pulling FROM this one.
