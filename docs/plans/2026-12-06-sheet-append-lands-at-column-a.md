---
title: Sheet Append Lands At Column A Plan
created: 2026-12-06
updated: 2026-12-06
type: plan
tags: [infrastructure, draft]
sources:
  - output/production_log_run_cycle_c116_gaps.md G-EC70
  - lib/sheets.js:196-241 (appendRowsDetailed / appendRows)
  - commit 9481db2cf (the wake's column-A write, 2026-11-21)
  - commit 28504a27d (row opened, 2026-11-24)
  - docs/reference/DEPLOY.md trap 8 (INSERT_ROWS append shifts World_Config formats)
  - live sheet read 2026-12-06 (read-only scan, scratchpad script)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — infrastructure.20"
---

# Sheet Append Lands At Column A Plan

**Builder's words (2026-11-24):** "open a row for 3" (commit `28504a27d`). The row title ("Shared sheet append starts at column A … rows land shifted on sparse tabs, twice on the intake tab. Read the ~45 callers first") is the row's wording, not a quote.

**Goal:** every row written through `lib/sheets.js` `appendRows` / `appendRowsDetailed` lands at column A of the first row after the tab's last row with data — never mid-tab, never shifted right, never moving rows below it — and the function reads it back, with no caller changing.

**Rows:** infrastructure.20 · **Owner:** engine-sheet

## How the append works today

- `lib/sheets.js:196-230` `appendRowsDetailed(sheetName, rows)` calls `spreadsheets.values.append` with `range: sheetName` (the bare tab name), `valueInputOption: 'RAW'`, `insertDataOption: 'INSERT_ROWS'`. It returns `tableRange`, `updatedRange`, `updatedRows`, `updatedColumns`, `updatedCells` from the response. No read-back.
- `lib/sheets.js:238-241` `appendRows` wraps it and returns `updatedRows`. No other append sibling in the lib: `appendColumns` (`:513`) is a header `values.update` at an explicit cell; `batchUpdateSpreadsheet` (`:411`) is the raw batchUpdate the sports writer uses for `appendCells`.
- `values.append` places the rows after the "table" it detects inside the range. With a bare tab name the detected table can be any contiguous block: G-EC70 (2026-11-17 wake) put Wilson Shepard's row at Advancement_Intake1 row 165 (A–I blank, `Wilson` in J, `Shepard` in L) — nine columns right. Whether row 165 was then the bottom of the tab is not recorded. `processAdvancementRowsBody_` skips a row with no First and no Last and never clears it.
- `INSERT_ROWS` inserts grid rows at the landing point. DEPLOY.md trap 8 records the effect, not the mechanism: after an `INSERT_ROWS` append on SANDBOX 1004 World_Config (2026-10-30), B24 `lastRun` and B25 `cycleCount` had traded number formats, `cycleCount` read as a date and the fire was refused. Whether rows below the landing point moved is for Task 1 to show.
- **What G-EC70's fix changed** (`9481db2cf`, `scripts/citizen-wake.js` `fileNextChapter`, now `:268-280`): that one write no longer calls `appendRows`; it reads the tab, writes with `updateRangeByPosition(tab, length+1, 0, [row])` and reads the row back, throwing on a mismatch. `lib/sheets.js` was not changed. Later `2b8501c8c` (same day) stopped the question wake from filing intake rows at all. Two other scripts already avoid the append the same way: `scripts/seedBusinessOwners.js:109` ("appendRows' bare-sheet-name range bug, S438b") and `scripts/undockedDials.js:131-140` (trap 8).
- The second intake shift named by the row (commit `28504a27d`: "11-24 (clerk intake)") has no other record in the gap logs, the plans or brainSearch, and no lib caller writes Advancement_Intake1; the only other script that ever called `appendRows('Advancement_Intake1'` is the 11-08 bench `output/engine-sheet/2026-11-08-e338b-bench.js`. It is the commit message's claim only.

## Callers

44 call sites in 35 files call the lib append (`grep -rn "appendRows\|appendRowsDetailed" scripts lib phase* utilities dashboard`, minus tests, mocks, `scripts/maraPromises.js`'s own local `appendRows` (a file writer), and `seedTier1EssenceLive.js`'s local array of that name). No `phase*/`, `utilities/` or `dashboard/` file calls it; the engine writes through Apps Script `Sheet.appendRow` (57 sites), which appends at column A after the last row and is not touched here.

Live scan (2026-12-06, read-only): "sparse" = header blank columns, interior blank rows, or blank column A on data rows.

| Rank | Tab | Call sites | Live shape | Shifted row's fate downstream |
|---|---|---|---|---|
| 1 | Reflection_Intake | `citizen-wake.js:612`, `cron-work-wake.js:507`, `citizen-exchange.js:211`, `citizenVoice.js:476`, `discord-reflection.js:401`, `lib/personaProvider.js:206`, `cron-saturday-run.js:658`, `civisJournal.js:543` + `cron-civic-run.js:97` (both via `lib/jobStatementRows.js:267`) | 3,452 rows, dense, col A full; 1,264 rows run to I–K past the 8-cell header by design (`compressLifeHistory.js:133` RI_COL 9–11) | `readPendingReflections_` (`utilities/compressLifeHistory.js:430`) `if (!popId) continue;` — the citizen's words never move a dial, silently. Nine writers on crons: the most-written tab. |
| 2 | World_Config | `applyTrackerUpdates.js:94`, `:126`; `lib/sheets.js:298` (`setBizIdHighWater` self-seed) | 326 rows; **blank rows 19–20** | Trap 8: an `INSERT_ROWS` append shifted formats and the fire was refused. A shifted key cell: the loader skips a blank key (`godWorldEngine2.js:1029`). |
| 3 | Simulation_Ledger, Household_Ledger, Family_Relationships | `integrateCelebrities.js:362`, `seedYouthBalance.js:278`, `integrateFaithLeaders.js:274`, `ingestFemaleCitizensBalance.js:386`, `canon3_backfill_t9.js:218`, `migrations/engine57_spouse_backfill.js:228,230`, `migrations/engine57_kids_backfill.js:400-403`, `migrations/engine57_register_fix.js:26` | dense (1,084 / 960 / 171 rows, col A full) | Not read (inference: a row with no POPID in A is a person the engine keys nowhere). One-shot scripts; rare, worst harm if so. |
| 4 | Citizen_Media_Usage | `cron-desk-run.js:376`, `cron-saturday-run.js:638`, `lib/citizenPage.js:149` | 1,584 rows; 14 rows (488–501, C84) carry a blank Timestamp, aligned | Not read (engine readers at `citizenContextBuilder.js:627`, `:1233`, `processAdvancementIntake.js:375`). |
| 5 | Initiative_Tracker | `civicFloor.js:286`, `applyTrackerUpdates.js:795` | 14 rows, dense | Not read. |
| 6 | Storyline_Ledger, Spot_Picks, Undocked_Feed, Event_Content_Ledger, Business_Ledger, Relationship_Bonds, Economic_Parameters, Neighborhood_Map | `cron-saturday-run.js:1031`, `lib/spotPick.js:142`, `undockedShowGate.js:314`, `undockedEclPoolApply.js:81`, `processBusinessIntake.js:189`, `mintCanonBonds.js:413`, `syncEconomicParameters.js:111`, `seedNeighborhoodDistrict.js:168` | all dense, col A full | Read: Spot_Picks (`generateCitizensEvents.js:547-550`, blank POPID skipped) and Undocked_Feed (`loadEventContentLedger.js:369-375`, by header). Others not read (Event_Content_Ledger loader `loadEventContentLedger.js:225`). Four callers already read back by key and would throw (`undockedEclPoolApply.js:82-86`, `mintCanonBonds.js:416-424`, `syncEconomicParameters.js:114-117`, `cityFeedWriter.js:366-368`). |
| 7 | Engine_Errors, LifeHistory_Archive, City_Feed | `lib/diagnosticLedger.js:106,113,123`, `wdCardsDaemon.js:266`; `seedTier1EssenceLive.js:188`, `backdateCitizenDials.js:185`; `cityFeedWriter.js:365` | Engine_Errors dense; LifeHistory_Archive 976 rows with blank Timestamp (POPID in B, aligned, by writer design) + row 3 holding only Cycle=2; **City_Feed does not exist on live** (the writer refuses without it) | diagnostic / archive; low. |
| — | sandbox only | `seedSandboxFeeds.js:333` (Edition_Coverage_Ratings, Citizen_Media_Usage, Oakland_Sports_Feed on SANDBOX 1004) | — | — |
| — | Advancement_Intake1 | **no lib append caller left** (wake: column-A update since `9481db2cf`; `seedBusinessOwners.js`: explicit A range). Engine writes it with `appendRow` (`mediaRoomIntake.js:507,765,1189,1241`) | header blank at P, W–AE; **rows 2–221 blank**; 73 rows at 222–307, each filling First (A), Last (C) and Notes (J) only; IntakeStatus (AF) on 2 | the G-EC70 shape. Exposure through the lib is zero today; any new Node writer would hit it. |

**Live damage, measured 2026-12-06:** 0 shifted rows on every tab above (no data row whose first value sits right of its own header; no Advancement_Intake1 row without First and Last; no Shepard row on the tab). Rows with a blank column A that are aligned under their own headers (not shifts, reported only): LifeHistory_Archive 976 + 1 (row 3), Citizen_Media_Usage 14 (rows 488–501). How the 11-21 Shepard row left the tab is not in any record read; the 11-24 second shift is not recorded anywhere but the row's commit. Nothing here proposes touching an existing row.

**Not covered by the lib fix — 10 direct `values.append` sites in 7 scripts, each with its own client and an explicit `--sheet` id:** `applyGriefWorldConfig.js:109` (`World_Config!A:C`), `applyApprovalCeilingConfig.js:182` (`World_Config!A:C`), `ensureCitizenArchive.js:72` (`World_Config!A:B`), `restoreCitizen.js:61,67` (`Simulation_Ledger!A:A`, `LifeHistory_Log!A:G` — LifeHistory_Log has 24 interior blank rows), `ingestPublishedEntities.js:874,953,1093` (`Intake!A1`, `Business_Ledger!A1`, `Citizen_Media_Usage!A1`), `rateEditionCoverage.js:769` (`Edition_Coverage_Ratings!A2`), `draftContentRows.js:509` (`Event_Content_Ledger!A1`). Same defect class (table detection + INSERT_ROWS); none is on a cron. Out of this row (see Open questions).

## The fix

> **2026-12-08: the fix is `'Tab'!A:A`, built on branch `i20-aa` `24b87312b` (not on main).** The appendCells candidate below is HELD and never merges (branch `i20-append`): concurrent appendCells calls on one tab overwrite each other (5 of 15 rows kept, three trials). The decision table on SANDBOX 1004 (`output/engine-sheet/2026-12-08-i20-task1/decide.json`): `values.append` by tab name and by `A:A` both pass all 17 lib-appended tabs (12 + the five seed-script tabs in `decide-extra.json`: 50 real rows, three writers at once, a blank-A row then a normal one — nothing moved, nothing lost); only `A:A` passes the 12-06 intake layout, where the bare name landed at J. So the change is one range string (`appendRange_`): same request, same INSERT_ROWS, no read-back, no new throw (agy F3's duplicate-on-throw cannot arise). Proof on the exact file: `proveAA.json` 6/6. What the appendCells text below says stays as the record of the rejected design.

Lead candidate: `appendRowsDetailed` sends one `spreadsheets.batchUpdate` with an `appendCells` request (`sheetId` from `getSheetIds`, cached per process; `fields: 'userEnteredValue'`). `appendCells` appends after the last row with data, from column A, adding grid rows only at the bottom — no table detection, no mid-tab insert, one server-side request so two writers cannot overwrite each other. `scripts/sportsFeedWriter.js:351` already writes Oakland_Sports_Feed this way since 2026-08-02; live scan: 316 rows, 5 interior blank rows, 0 shifted.

- Cells typed for RAW parity: finite number → `numberValue`; boolean → `boolValue`; `null` / `undefined` / `''` → `{}`; Date → ISO string; anything else → `stringValue: String(v)` (a string that looks like a number or a formula stays a string, as RAW stores it).
- Read-back inside the function: read the tab with `valueRenderOption: UNFORMATTED_VALUE`, find the written block from the bottom (contiguous, normalized compare, missing trailing cells = ''), set `updatedRange` from it; not found → throw `append not found on read-back`. Later rows from another writer below the block are allowed.
- Return shape kept (`updatedRows` = rows.length on success; `tableRange` ''). No caller reads `updatedRange` / `tableRange` (grep); three read the count (`undockedEclPoolApply.js:81`, `syncEconomicParameters.js:111`, `seedSandboxFeeds.js:333`).
- No header-width check: 1,264 Reflection_Intake rows legitimately run past the header.

**Risk.**
- *Engine vs Node on one tab.* The engine reads Reflection_Intake once (`readPendingReflections_` keeps `rowNum`, `compressLifeHistory.js:437`) and Phase 10 later writes `Applied=yes` to that row number (`:833` `queueCellIntent_` → `utilities/writeIntents.js:91`, `{row, col}`). A Node append between the read and the write is harmless only if it moves no existing row. Today that holds while the tab stays dense (append lands at the bottom); an `INSERT_ROWS` landing above any pending row would put `Applied=yes` on the wrong reflection. `appendCells` adds rows only after the last data row, so no existing row number moves. The engine's own writes (`Sheet.appendRow`, Phase-10 intents) are not changed.
- *Two Node writers.* `appendCells` is one request each; the Sheets server orders them. The read-back tolerates another writer's rows below the block.
- *Read-back cost.* A full UNFORMATTED read per call: LifeHistory_Archive is 23,667 rows and `backdateCitizenDials.js:185` appends in chunks, one full read per chunk. Task 5 times it on the largest scratch copy; if it is too slow, the read is bounded to the tail (the last data row is known from the read itself only, so the bound is a fixed window, e.g. last 2,000 rows, widened once on a miss).
- *False miss.* See §Tasks note on retries.

Rejected: `range: 'Tab!A:A'` / `'Tab!A1'` — still table detection and still INSERT_ROWS (the seven direct scripts use these). Read-length-then-update (the G-EC70 wake pattern) — not atomic; Reflection_Intake has nine cron writers, two overlapping wakes would write the same row and one citizen's words would be lost, which is worse than a shifted row. The flip: if Task 1 shows `appendCells` landing anywhere but A of last-data-row + 1, or moving any format, the fallback is the update-at-computed-row write with a re-read that the target row is empty and the read-back; it carries the overwrite race named above and needs its own lock design (a Node lock would not cover the engine's `appendRow`).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Proof matrix on SANDBOX 1004, throwaway tab copied from the live Advancement_Intake1 shape (blank header cols, blank rows 2–221, sparse bottom block) and one from World_Config (blank rows 19–20, B-column number formats): one append each by bare-name `values.append`, `A:A`, `A1`, `appendCells`; record `tableRange` / `updatedRange`, landing row and column, and `FORMATTED_VALUE` of the `lastRun` / `cycleCount` cells before and after. Also: a row wider than the grid's column count; two concurrent `appendCells` of 5 rows each. Control: the bare-name leg must reproduce a shift on the intake duplicate (first value not in A); if it lands clean, the duplicate is not the failing shape and P1 stays open. Needs the test-guard unlock. Tabs removed after. | es | done 12-08 (`output/engine-sheet/2026-12-08-i20-task1/RESULTS.md`): bare name lands at J on the 12-06 intake layout (G-EC70 reproduced); `A1` lands inside blank rows and pushes 73 / 341 rows down (trap 8); appendCells lands at A of last+1 on all shapes, 0 rows or formats moved; wider than the grid refused unless `appendDimension` first |
| 2 | ~~Pure helpers in `lib/sheets.js`: `toCellData_(v)` (the typing above) and `locateAppended_(values, rows)` (bottom-up block match); offline tests in `lib/sheets.test.js` — every type, trailing empties, a later writer's rows below, an identical earlier row, not-found. | es | built on branch `i20-append` `0b85122a2` — HELD, never merges (the appendCells design loses rows under concurrent writers) |
| 3 | `appendRowsDetailed` → `appendCells` + read-back via the helpers; sheetId + columnCount cache (one `spreadsheets.get`); a row wider than the grid sends `appendDimension` COLUMNS first in the same batchUpdate (P2); same signature and return shape. `appendRows` unchanged. Built in a worktree: crons run from the main tree, so an edit there is live at the next tick. | es | HELD with Task 2 — branch not merged |
| 3b | The fix as built: `appendRange_(sheetName)` → `'Tab'!A:A` (quoted, a caller's own `!` range untouched) in `appendRowsDetailed`; `lib/sheets.test.js` 35/35 | es | built on branch `i20-aa` (`24b87312b` + agy fold `d90d09ada`: empty name throws; a fake client proves the range sent); `lib/sheets.test.js` 38/38; proven on the exact file (`proveAA.json` 6/6) |
| 4 | Offline: run every existing test that mocks or wraps `appendRows` (`diagnosticLedger.test`, `civicFloor.test`, `civisJournal.test`, `jobStatementRows.test`, `citizenPage.test`, `citizenVoice.readMemo.test`, `engine299ModeWriters.test`, `sheets.test`) — all unchanged and passing. | es | on `i20-aa`: sheets 38/38, diagnosticLedger 29/29, citizenPage 73/73, engine299ModeWriters pass; jobStatementRows, citizenVoice.readMemo, civicFloor, civisJournal held behind the spend guard (they mock the append; the range change does not reach them) |
| 5 | Sandbox proof on the exact candidate: with `GODWORLD_SHEET_ID` set to SANDBOX 1004 after requiring env, call the real `sheets.appendRows` on the Task-1 intake-shaped tab, on a World_Config duplicate (duplicateSheet keeps formats), and two concurrent calls on Reflection_Intake-shaped scratch rows; read back: column A, last+1, no format moved, all 10 concurrent rows present. Then the false-miss check on real rows: the last ~50 live rows of each appended tab (Reflection_Intake's wide rows included) appended through the candidate to scratch copies — every read-back matches, 0 throws. The script asserts the sandbox id before every write and prints the `sheets` module path it loaded (the worktree's, not main's). | es | not started |
| 6 | Shift scan as a read-only one-off in `output/engine-sheet/` (no new `scripts/` file): per appended tab, a row counts as shifted only when its first value sits right of column A **and** fails the alignment test (its key column per header — POPID pattern in a POPID column, a number in Cycle — is blank while the value that belongs there sits in another column); aligned blank-key rows are listed apart. Baseline run before Task 7 must give 0 shifted and the 991 aligned rows listed. | es | baseline done 12-08 (`output/engine-sheet/2026-12-08-i20-task1/shiftScan.js`, `shiftScan.json`): 18 tabs, 0 shifted; aligned blank-A 991 = LifeHistory_Archive 977 + Citizen_Media_Usage 14. Its key kinds are POPID / Cycle / Timestamp — a G-EC70-type intake row (First in J) is not a key kind it reads; no lib caller writes that tab |
| 7 | Live: merge `i20-aa` to main (Node only; crons load it on their next run; PM2 daemons mags-bot / wd-cards-daemon keep the old lib until restarted) after research-build's pipeline.131 Cut 2 (merge waiting on the builder's prompt) has had its first live run read clean, and never 20:15–21:45; tell research-build first; land it with a plain `git merge` (the ask prompt decides), never by copying files. After the first cron appends, re-run the Task 6 scan: shifted 0 **and** aligned blank-A unchanged per tab (LifeHistory_Archive 977, Citizen_Media_Usage 14, every other tab 0 — any rise is a shift the scan's key kinds cannot name, agy re-review §4); the newest row on Reflection_Intake / Citizen_Media_Usage starts at column A; 0 range errors in the cron logs. DEPLOY_HISTORY note. Revert = `git revert` the merge, then `pm2 restart` any daemon restarted since the merge | es | merged 2026-12-08 08:15 after research-build's clean-read message (plain `git merge`, the ask prompt fired); lib suite 38/38 on main; **done 2026-12-08 12:47**: rescan of 18 live tabs shifted 0, aligned blank-A unchanged (LifeHistory_Archive 977, Citizen_Media_Usage 14; `…i20-task1/shiftScan-postmerge-1247.json`); one live append since the merge (Reflection_Intake row 3523, 12:30 citizen wake) at column A; 0 range errors in the 8 cron logs written since 08:15 |

Callers needing no code change: all 44. One behaviour change: the lib now throws when the read-back misses. A false miss after a landed row duplicates it only where the caller retries without a sheet check: `wdCardsDaemon.js:266` (retries next tick → a duplicate Engine_Errors row). The spool writers re-read the sheet before re-appending (`discord-reflection.js:401` via `flushNightlySpool`; `lib/jobStatementRows.js:267`), so they do not double; `lib/diagnosticLedger.js:106-123` has no catch. Callers that bypassed the append (`citizen-wake.js:268-280`, `seedBusinessOwners.js:109`, `undockedDials.js:131-140`) stay as they are.

## Acceptance

1. A row appended through `sheets.appendRows` to a tab shaped like live Advancement_Intake1 lands at column A of the row after the last data row — proven by Task 5 read-back on SANDBOX 1004.
2. An append to World_Config moves no existing row and no format (`lastRun` / `cycleCount` `FORMATTED_VALUE` unchanged on the duplicate) — proven by Task 5.
3. Two concurrent appends lose no row — proven by Task 5 (10 of 10).
4. ~~A write that does not land where expected throws from the lib~~ — dropped with the appendCells design: no read-back, no new throw (agy F3: a throw after a landed row duplicates it in civicFloor / cron-work-wake). Replaced by: the lib sends `'Tab'!A:A` — fake-client test, `lib/sheets.test.js` Test 10.
5. Live rows after the change start at column A; shifted count 0 — proven by the Task 6 scan, re-run in Task 7 after the first cron run.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| advisor (in-session, 2026-12-06) | es | this plan §The fix | read-only |
| plan review | agy | `output/antigravity/2026-12-08-review-i20-plan.md` (brief `docs/archive/for-claude-review/2026-12-08-es-brief-agy-i20-plan.md`) | SHIP-WITH-FIXES — read at the code: F1 cache key / width / refresh already in the branch build, tab-delete invalidation not; F2 trailing all-empty rows can never read back, objects throw under RAW but stringify here — both true; F3 a throw after a landed row duplicates it — verified at `civicFloor.js:291-294` (state saved after the append) and `cron-work-wake.js:507` / `:536-540`; F4 a bottom-anchored tail read has no range syntax — true, moot; F5 identical earlier row matches — true, bounded; F6 Task 1 had no concurrent leg — true, and running it broke the design (concurrent appendCells overwrite); PM2 daemons need a restart at go-live — true. agy called the architecture sound and missed the overwrite. |
| fix re-review (`'Tab'!A:A`, `i20-aa`) | agy | `output/antigravity/2026-12-08-rereview-i20-aa.md` (brief `docs/archive/for-claude-review/2026-12-08-es-brief-agy-i20-aa-rereview.md`) | SHIP-WITH-FIXES, read at the code: §1 blank-A layouts that can still mislay a row — tested (`blankATail.json`): two consecutive blank-A batches then a normal row stay in order under A:A (column B links them); left: rows blank in both A and B, or a fully blank row above a blank-A block — on live, the last row of both blank-A tabs has column A filled (LifeHistory_Archive 25,682, Citizen_Media_Usage 1,592), so none today. §2 no caller name mangled; empty name now throws. §3 fake-client test added. §4 Task 7 check tightened (aligned unchanged per tab) and the revert names the PM2 restart; plan drift fixed |
| concurrency proof | es | `output/engine-sheet/2026-12-08-i20-task1/concurrent*.json` | appendCells 5 of 15 kept ×3; values.append bare and A:A 15 of 15 ×3 → lead design HELD |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The G-EC70 read-then-update pattern is not the shared fix (not atomic on a nine-writer tab) | es · advisor | `citizen-wake.js:268-280`; §Callers rank 1 |
| A2 | No header-width check in the shared append | es · advisor | live Reflection_Intake widths 8–11; `compressLifeHistory.js:133` |
| A3 | No row-repair task; existing rows are reported, never moved | es · builder rule | CLAUDE.md Rule 4 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | `appendCells` lands at A of last-data-row + 1 on the intake shape and moves no format — **held** (Task 1), **but concurrent appendCells overwrite each other: 5 of 15 rows kept in three trials; values.append bare / A:A kept 15 of 15** (`output/engine-sheet/2026-12-08-i20-task1/concurrent*.json`) | es | Task 1 | `sportsFeedWriter.js:351`; live Oakland_Sports_Feed scan |
| P2 | `appendCells` with a row wider than the grid columns: grows or fails — **fails**; `appendDimension` COLUMNS first in the same batchUpdate lands it whole (Task 1) → Task 3 reads columnCount with the sheetId and widens when needed | es | Task 1 | — |
| P3 | UNFORMATTED read-back compares equal for every RAW type callers send | es | Task 2 | — |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Route the 10 direct `values.append` sites through the lib (needs a spreadsheet-id argument on the lib) | es · §Callers | closes the same defect outside the lib | held for builder |

## Open questions

- ~~Task 1 and Task 5 need the test unlock~~ — test guard on hold (builder 2026-12-08); Task 1 ran.
- The 10 direct `values.append` sites in 7 scripts (N1) carry the same defect, three on World_Config. Recommended: a new ROLLOUT row, not this one. — blocks nothing; for the builder.

## Changelog

- 2026-12-09 (engine-sheet, S824, 14:0x) — infrastructure.22 done: the builder's spend unlock; `draftContentRows.js:509` → `'Event_Content_Ledger'!A:A` (the tab in infrastructure.20's resumed proof, all steps PASS). Parse-checked; `draftContentRows.test.js` 59/59. 9 of 9 sites.
- 2026-12-09 (engine-sheet, S824, overnight, later still) — infrastructure.22 proof done and re-applied: the earlier '10 tabs' read missed the resumed run (`decide-from-Storyline_Ledger.json` covers Business_Ledger and Event_Content_Ledger, all steps PASS); the three left — Edition_Coverage_Ratings, Intake, LifeHistory_Log — proven on SANDBOX 1004 with infrastructure.20's script (`output/engine-sheet/2026-12-09-i22/decide.js` → `decide-i22.json`, `decide-i22.log`): bare and A:A both PASS S1 real rows / S2 three writers / S3 blank-A, 0 leftovers. The four edits re-applied (`rateEditionCoverage.js:771`, `restoreCitizen.js:67`, `ingestPublishedEntities.js:903,982`). 8 of 9 sites done; `draftContentRows.js` waits on the unlock (its tab, Event_Content_Ledger, is proven).
- 2026-12-09 (engine-sheet, S824, overnight, later) — infrastructure.22 narrowed (advisor): infrastructure.20's A:A proof covered 10 tabs (`decide.json` / `decide-extra.json`: Reflection_Intake, World_Config, Citizen_Media_Usage, Initiative_Tracker, Storyline_Ledger, Simulation_Ledger, Household_Ledger, Family_Relationships, Economic_Parameters, Neighborhood_Map) — not Edition_Coverage_Ratings, Business_Ledger, Intake or LifeHistory_Log. The four edits on those tabs reverted (`rateEditionCoverage.js`, the Saturday-cron one, and `restoreCitizen.js` byte-identical to before); kept: the three World_Config sites and `ingestPublishedEntities.js:1122` (Citizen_Media_Usage). Next: prove A:A on the four on SANDBOX 1004 (`decide.js`), then re-apply.
- 2026-12-09 (engine-sheet, S824, overnight) — infrastructure.22: the direct `values.append` ranges anchor on column A (`'Tab'!A:A`, the range infrastructure.20 proved on every tab incl. Edition_Coverage_Ratings): `applyGriefWorldConfig.js:111`, `applyApprovalCeilingConfig.js:184`, `ensureCitizenArchive.js:72`, `restoreCitizen.js:67` (`:61` already `A:A`), `ingestPublishedEntities.js:903,982,1122`, `rateEditionCoverage.js:771`. Correction to §The 10: `rateEditionCoverage.js` IS on a cron (`cron-saturday-run.js:2232`, Saturdays). Held: `draftContentRows.js:509` (`Event_Content_Ledger!A1`) — the spend guard blocks any command naming that script; editing it needs the builder's unlock. Parse-checked; `lib/sheets.test.js` 38, `lib.coverageAnchorRetirements.test.js` 40 pass; not run against a sheet (none of these runs before Saturday's cron).
- 2026-12-08 (engine-sheet, S820) — Decision table completed: Simulation_Ledger, Household_Ledger, Family_Relationships, Economic_Parameters, Neighborhood_Map pass under both ranges (`decide-extra.json`); 17 of 17 lib-appended tabs.

- 2026-12-08 (engine-sheet, S820) — agy re-review SHIP-WITH-FIXES folded (`d90d09ada`; blank-A batches proven in order); ready for Task 7 after research-build's 06:15 read.

- 2026-12-08 (engine-sheet, S820) — Design changed on evidence: `'Tab'!A:A` (branch `i20-aa`), proven on the sandbox; appendCells held. agy re-review next, then live per Task 7.

- 2026-12-08 (engine-sheet, S820) — **HOLD on the lead design:** concurrent appendCells overwrite each other (3 writers × 5 rows: 5 of 15 kept, three trials); values.append bare and A:A keep 15 of 15. Branch `i20-append` not to be merged as built. Evidence `concurrent*.js/json`.

- 2026-12-08 (engine-sheet, S820) — Tasks 2–3 built on branch `i20-append`; Task 4 partial (4 suites spend-guarded); Task 6 baseline 0 shifted, 991 aligned. Main untouched until go-live.

- 2026-12-08 (engine-sheet, S820) — Task 1 done on SANDBOX 1004: G-EC70 reproduced (bare name → column J on the 12-06 layout), `A1` pushes rows down, appendCells clean; P2 needs appendDimension. Live intake tab is dense today (82 rows).

- 2026-12-06 (engine-sheet) — Created: append mapped (`lib/sheets.js:196-241`), 44 callers ranked, live scan 0 shifted rows; lead candidate `appendCells` + read-back, proof first.
- 2026-12-08 (engine-sheet) — Task 7: `i20-aa` merged to main 08:15 on research-build's clean read of its 06:15 run; rescan after the 12:00 cron appends.
- 2026-12-08 (engine-sheet) — Task 7 done 12:47: post-merge rescan shifted 0, blank-A counts unchanged, the one live append since 08:15 (Reflection_Intake, 12:30 wake) at column A, 0 range errors in cron logs. Row → done-pending-archive; infrastructure.22 next.
