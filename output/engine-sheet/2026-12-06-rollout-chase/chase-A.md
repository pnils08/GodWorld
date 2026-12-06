# ROLLOUT chase A — engine.214, .193, .290, .116, .91, .99 (read-only, 2026-12-06)

Method: rows and plans read as claims; each task checked against code, git, output/ artifacts, and (read-only) the live workbook (tab metadata, World_Config, Event_Content_Ledger) and crontab/log files. No file edited but this one; no tests run; no sheet written.
Verdicts: DONE / STILL OPEN / CANNOT TELL.

---------------------------------------------------------------------------

## engine.214 — Mood per hood (plan 2026-10-10-engine-214-mood-per-hood)

Row says "Next: 8b `$VENUE` draws the citizen's spot (build)". That text is stale.

| Task | Verdict | Evidence |
|---|---|---|
| Plan Tasks 1-10, 14-20 (per-hood pass, bleed, capacity, clusters retired, Cut A/B/C, rate, 287/288) | DONE | Plan task table all `done <sha>`; PROD stages 5/15/16/17 (`output/engine-sheet/stage{5-e214,15-e214b,16-e214c,17-e214c-rate}.sha256`, `push-e214c-rate-prod.DONE`); commit 410ecfa82 (Cut C rate LIVE @154); first live read C113 in plan §Status log |
| 8b `$VENUE` draws the citizen's own spot | DONE (as engine.356 cut A1) | `phase05-citizens/generateCitizensEvents.js:1788-1806` `pickVenue_(neighborhood, popId, act)`: own spot via `citizenSpotFor_` when `roll() < 0.5`, else another hood spot from `S.hoodSpots`; commits 910ce2e07 (A1), d7cca3de6 (A2), 366883880; LIVE at PROD stage 80 (DEPLOY_HISTORY.md:344), the citizen's own Spot_Picks pick at stage 90 (:260). Own-spot share is 0.5, the plan text said "2 of 3" |
| Plan step 8 "8b inherits": the venue draw must not send a citizen to a spot hit by `forced_temporary_closure` that Cycle | STILL OPEN | The spot record carries the hit (`phase05-citizens/applyBusinessDynamics.js:306,683,842` `chaos: spotChaos[id]`), but `pickVenue_` (`generateCitizensEvents.js:1788-1806`) and `spotFitsAct_` / `hoodHasSpotFor_` never read `sp.chaos` (the only `.chaos` reader is the spot-news lines, `:305`). Only a permanent closing is excluded (`applyBusinessDynamics.js:794` `delete openIds[id]`). A temp-shut spot can be drawn as the citizen's place that Cycle |
| Task 12 delete five `clusterAnchors_*` World_Config rows | DONE | Live World_Config read 2026-12-06: 0 rows matching `clusterAnchors`; `grep clusterAnchors` over phase* utilities scripts lib dashboard = 0 non-test hits; plan Task 12 `468bafb8` |
| Task 11 (rb reads bench readback; "in-progress") and Task 13 (STUB_MAP regen, SHEETS_MANIFEST, parent plan status, ROLLOUT row to done-pending-archive) | STILL OPEN (bookkeeping only) | Plan Tasks table rows 11 / 13 still say in-progress / not started; the work they describe is long since live. Not a code gap |
| Cut C spot-line rate re-measure "when 8b or another cut moves the pool's size" (plan step 8: "re-measure ... the taps are the instrument") | CANNOT TELL | Only measurement on file is C113 (7.4%, plan §Status log). 8b/engine.356 moved the venue pool; no later spot-rate read in `output/production_log_run_cycle_c114..c118_gaps.md` or `output/engine_review_c117/118.md`. The taps are bench-only; a live read would need the LifeHistory_Log spot lines counted per holder |
| engine.316 / .327 / .306 hood texture, hood events, business mints (plan sub-sections) | DONE | `docs/engine/ROLLOUT_ARCHIVE.md:1170-1171` (done-pending-archive) |
| engine.289 crime third rung / nightlife review, engine.301 F1, engine.287 (plan Open questions) | DONE as far as this row goes (each has its own live-observing row) | `docs/engine/ROLLOUT_PLAN.md:48,62,65`; not part of the engine.214 row |

Left to do: one small fix, the temp-closed-spot skip in `pickVenue_` (plain code from the plan's own "8b inherits" line); then close the row. Optional: re-read the Cut C spot-line rate after 8b.
Owner's question, if any: none. (The 1-in-10 rate was his 2026-10-20 call; re-measuring it is a read, not a decision.)
Substrate: yes, the skip is a `phase05-citizens/generateCitizensEvents.js` edit (sandbox proof before PROD).

---------------------------------------------------------------------------

## engine.193 — Adversity tiers / downturn generators (plan 2026-09-10-inactivity-is-regression §engine.193)

| Task | Verdict | Evidence |
|---|---|---|
| Cut 1 tier reads unemployment over adults | DONE | `phase02-world-state/applyCityDynamics.js:682` `totalAdults > 0 ? totalUnemp / totalAdults` |
| Cut 2 business coverage read against its own baseline | DONE | `phase05-citizens/applyBusinessDynamics.js:248-260, 440-447` `bizCoverageDeviation_` |
| Cut 3 employment target reads business-ledger distress | DONE | commit 89e4f179a; `phase03-population/applyDemographicDrift.js` header line ~600 "Sentiment/econMood gates removed (engine.193)" |
| Cut 3b chaos downturn causes + cargo ship | DONE | `utilities/chaosCarsConfig.js:348-352` `cargo_ship`; commit e03c94018 (test brought to cut 3b config) |
| (b) institutions' growth settles to class norm | DONE and LIVE | `applyBusinessDynamics.js:510-514` settle term; commits e3a858538, c9f551afb (PROD stage 3); `output/execution_log_c118.txt:152-160` nine `engine.193b settle:` lines (Port 13.38 to 8.68 etc.) |
| `employmentFloor` 0.88 to 0.85 so the 12% tier is reachable (plan cut 3 proposal) | DONE (on the live sheet) | Live World_Config read 2026-12-06: `employmentFloor = 0.85`; the code default `applyDemographicDrift.js:88` is only the fallback (0.88) and `:326` clamps at whatever `cfgNum_` returns. Row/plan text not updated; the code-default comment at `:600,610` still says 0.88 |
| (a) public-employer budget squeeze (weak tax year squeezes public employers / hospitals) | STILL OPEN | `grep -i "budget squeeze\|publicEmployer\|catProbab"` over phase* utilities lib scripts: 0 hits; `applyBusinessDynamics.js` has no budget/tax reader |
| Cut 4 illness: hospital capacity scaled to the tracked sample | DONE | Replaced by hospital talk-back `applyDemographicDrift.js:216-240` (engine.254 Task 10, commit 9baec7c59, "no capacity number", builder 2026-10-01) |
| Cut 4 illness: outbreak impulse | STILL OPEN | Only salient-weather strain exists (`applyDemographicDrift.js:152-164`, engine.133). `grep outbreak` in the file = 0 |
| CAT layer (tracked catastrophe probability that ticks up each Cycle; hood/district reach) | STILL OPEN (design only, "builder sees it before build") | `grep catastrophe` shows only the weather flag `applyCityDynamics.js:1253-1266`; no CAT state/probability anywhere |
| Row note: settle lines "read, not written up (G-EC50)" | DONE (the lines exist; a write-up is not code) | `output/execution_log_c118.txt:152-160` |

Left to do: (a) public-employer budget squeeze has direction ("b first then a", builder 2026-10-07) so its next step is a mechanism plan; illness outbreak impulse likewise needs a plan; CAT layer is "design first, builder sees it before build" (same date).
Owner's question: the CAT layer's rules and how often a citywide bad stretch should occur (what the sim does to citizens), shown as a design before any build. Budget squeeze size and outbreak size are rates, also his.
Substrate: yes when built (`phase05-citizens/applyBusinessDynamics.js`, `phase03-population/applyDemographicDrift.js`, chaos cars config, World_Config dials).

---------------------------------------------------------------------------

## engine.290 — Transit rides the sim (plan 2026-10-15-engine-290-transit-rides-the-sim)

| Task | Verdict | Evidence |
|---|---|---|
| Tasks 1-10 (ledger-based riders, dials, chaos train, commute ECL rows, crew felt, Trevor slice) | DONE and LIVE | PROD stage 4d `588b0bc5`; live ECL has 10 active `occupation.transit` rows (read 2026-12-06); `output/cron-compare/transit_slice_c114..c118.json` and `Transit_Metrics` 739 rows on live |
| Four crew citizens minted, Active at BIZ-00014 | DONE | `output/simulation_ledger_snapshot.jsonl` (12-01): POP-01212 Conductor, -01213 Operator, -01214 Dispatcher, -01215 Track Maintenance Tech, all Active, BIZ-00014 |
| Sequencing 4 precondition: four rows Active AND role regexes classify all four | DONE (precondition met) | `phase02-world-state/updateTransitMetrics.js:141-146` classes; I ran the conductor / operator / dispatcher regexes on the three titles, each classifies; maintenance regex `/track\|maintenance\|systems tech/i` matches "BART Track Maintenance Technician" by inspection |
| Arm staffing governor (World_Config `transitStaffingGovernor` = 1) | STILL OPEN | Live World_Config read 2026-12-06: `transitStaffingGovernor = 0`; code reads it at `updateTransitMetrics.js:768`, `chaosCarsEngine.js:208`; seed ships 0 (`engine94SheetContract.js:370`). Plan Sequencing 4 makes arming es's own step once preconditions hold; with all four classes present it changes nothing today (it only bites if a class empties); re-check the four rows Active at flip time (snapshot is 12-01) |
| Crew ECL rows (`occupation.bartCrew`) | STILL OPEN | Live ECL (1,273 grid rows) PoolKey counts: `occupation.transit` 10, `civic.transit-hub` 3, no `occupation.bartCrew`. 8 crew rows are authored (2 per title, `scripts/transitEclPool.js:45-84`; `counts()` = `{occupation.transit:10, occupation.bartCrew:8}`) but carry no sign (`:34-36`): `scripts/occupationDialTags.js:1-14` (engine.350 Task 7) writes an occupation line only under the one dial it moves and which way, "read off its text" (builder 2026-11-16 rule), so unsigned crew rows would not be written |
| Trevor's slice write-up (first live read of TRANSIT-SLICE-2) | SUPERSEDED | The slice is now TRANSIT-SLICE-3 and Trevor was rebuilt on a read of C117 (commit b8e0e9208, pipeline.111, "C117: 23 lines, 22 people"); later slice commits e17ebc04e, 2c374c93f. Data on disk `output/cron-compare/transit_slice_c112..c118.json`; no separate write-up note exists, and none is a code gap |

Left to do: (1) sign the 8 crew rows in `occupationDialTags.js`/the pool and write them with `undockedEclPoolApply.js --pool transit --poolkey occupation.bartCrew`; (2) arm the governor (one World_Config cell, es's own step, readback next Cycle).
Owner's question: none new. Signs follow his standing 2026-11-16 "a line moves a dial by what it says" rule; show him the 8 signs with the write since they move citizen dials.
Substrate: no engine file (sheet rows + one World_Config cell + `scripts/`); an ECL sheet write of 8 rows is small.

---------------------------------------------------------------------------

## engine.116 — Spreadsheet weight (plan 2026-08-17-sheet-weight-reduction)

Live workbook read 2026-12-06 (tab metadata): 91 tabs, 3,183,434 allocated cells (plan Acceptance: under 700k). Largest: LifeHistory_Log 806,841; LifeHistory_Archive 615,368; Simulation_Ledger 113,630. "Rows" below are allocated grid rows, not data rows (Spot_Picks shows 1,002 grid rows and holds 0).

| Task | Verdict | Evidence |
|---|---|---|
| T1 reclaim trailing empty rows | DONE | commit 79bea8e94; plan State |
| T2 data half (Engine_Errors archived + cleared) | DONE | `output/engine_errors_archive_2026-08-18.json`; live Engine_Errors now 671 grid rows / 17,446 cells |
| T2 code half (separate error book; repoint writers + `diagnosticLedger`) | STILL OPEN | `phase01-config/godWorldEngine2.js:106` `ctx.ss.getSheetByName('Engine_Errors')`; `lib/diagnosticLedger.js:52,106` `SHEET_NAME='Engine_Errors'` appended in the main workbook; no error-book id anywhere |
| T3 LifeHistory_Archive to archive workbook (+ repoint `tier1EssenceEvents`, `seedTier1EssenceLive.js:82,188`, `backdateCitizenDials.js:100`; writer `utilities/archiveLifeHistory.js:203`) | STILL OPEN | Writer still `requireTab_(ss,'LifeHistory_Archive')`; tab on live is 615,368 cells, the biggest single recoverable block |
| T3 Story_Seed_Deck_Archive (32,585 cells) to archive book | STILL OPEN | Tab on live; engine ref `phase10-persistence/saveV3Seeds.js:27` |
| T3 / T5 Story_Seed_Deck_v3_legacy export + delete | STILL OPEN, and the row text "v3_legacy gone" is wrong | Live tab list contains `Story_Seed_Deck_v3_legacy` (hidden, 2,116 grid rows, 42,320 cells); created by `saveV3Seeds.js:80` park-on-migrate |
| T4 Chicago (consumers, dashboard, desk, engine satellite) | DONE for code | commits b259ffab4, baa304a7 / d54b57ac, 4d4dfee03, f8d2abdf8; no phase*/lib consumer remains (only comments) |
| T4/T5 Chicago tabs themselves | STILL OPEN | Live hidden tabs `Chicago_Citizens` (225 grid rows), `Chicago_Sports_Feed` (188), `Chicago_Feed` (161). Readers found by untruncated grep of phase* utilities lib scripts dashboard: `scripts/canon_check.js:57` (`getSheetData('Chicago_Sports_Feed')`), `scripts/auditCanonDrift.js:446` and `scripts/ingestPublishedEntities.js:1329` (`loadSheetNameColumn('Chicago_Citizens')`, the Chicago-name set), `scripts/checkCycle81Data.js:18`, header audits `auditSheetHeaders.js:93`, `auditRemainingHeaders.js:42`, column scripts `addCitizenFameColumns.js:231`, `rollbackCitizenFameColumns.js:53`. Deleting the tabs means repointing the canon-drift / entity-ingest readers first. Tab deletion = schema deletion (needs his explicit go) |
| T5 Storyline pair deleted (engine.268) | DONE for Storyline_Tracker | commits aa6fe71eb, d9f13e8e1; `Storyline_Tracker` absent from live. `Storyline_Ledger` is still live (229 rows) and still read (`scripts/buildWorldSummary.js:1586`): it is the surviving one, not part of the deleted pair |
| T5 WorldEvents_Ledger vs WorldEvents_V3_Ledger dual-write | STILL OPEN | Both written every Cycle: `godWorldEngine2.js:920` (`recordWorldEvents25_`, queues to `WorldEvents_Ledger` at `recordWorldEventsv25.js:103`) and `:921` (`recordWorldEventsv3_`); live WorldEvents_Ledger has rows through C118. It also has a reader: `phase04-events/worldEventsEngine.js:238` cross-cycle dedup, so merging needs that repointed first |
| T5 hidden tabs (16 candidates) | STILL OPEN / partly pruned | Live hidden tabs now 15: Citizen_Media_Usage, Story_Seed_Deck_v3_legacy, Citizen_Usage_Intake, _CycleCheckpoint, Media_Intake, Chicago_Citizens, MLB_Game_Intake, Press_Drafts, Chicago_Sports_Feed, NBA_Game_Intake, Chicago_Feed, Sports_Calendar, Health_Cause_Queue, Arc_Ledger, Intake. No per-tab caller-graph pass on file for them |
| Acceptance: allocated cells under 700k | STILL OPEN | 3,183,434 now. LifeHistory_Log alone is 806,841, so even with Archive moved out (about 2.57M left) the number is far above 700k |

Left to do: T2 code half, T3 relocations (LifeHistory_Archive first, then Story_Seed_Deck_Archive), WorldEvents_Ledger consolidation (repoint the `worldEventsEngine.js:238` dedup reader first), then export-and-delete Story_Seed_Deck_v3_legacy / Chicago tabs / unread hidden tabs after the per-tab caller pass.
Owner's question (sim design): none. Separate, not a sim question: tab deletions are schema deletions and need his explicit go (export-first, reversible, per the plan's own method). Code-side decision, not his: whether to keep the 700k target (it cannot be met while LifeHistory_Log alone is 806,841).
Substrate: yes for T2 code half, LifeHistory_Archive writer, WorldEvents consolidation (`phase01-config/`, `phase10-persistence/`, `utilities/`); tab deletions and Chicago-script repoints are not.

---------------------------------------------------------------------------

## engine.91 — Canon ingest (plan 2026-07-31-canon-ingest-backfill §S502)

| Task | Verdict | Evidence |
|---|---|---|
| T1 customId idempotency | DONE | `scripts/ingestEdition.js:343-350,429` `deriveCustomId` (`<type>-c<cycle>-<slug>-<chunk>`) |
| T2 sweep script | DONE | `scripts/sweepCanonIngest.js` (rewritten S502) |
| T3 published-vs-draft marker | SUPERSEDED | the `output/reporters/` corpus no longer exists (plan S502 re-survey) |
| T4 weekly sweep cron | DONE and RUNNING | crontab `30 17 * * 6 ... sweepCanonIngest.js --apply`; `logs/canon-sweep.log.1.gz` (12-05 17:30): "present: 125 | missing: 0, ingested 0 files, 0 failed"; weekly gz files back to 11-14 |
| T5 scope decision | DONE | builder ruling 2026-09-27 (plan) |
| T6 backfill | DONE | plan S502: 125 files, 129 chunks, 0 failed |
| T7 single-artifact ingest path (kimi P5: customId-keyed, tag-schema'd; P5 was routed here by `.claude/skills/deep-dispatch/SKILL.md:157`; the kimi file `output/kimi/deep-dispatch-guardrail-proposals.md` no longer exists) | DONE | `scripts/ingestEdition.js` takes one file, `--type` incl. `lore` (`:26,51-53,445`), customId `<type>-c<cycle>-<slug>-<chunk>` (`:343-350,429`), per-chunk byline/desk extraction for filterable tags (`:284-290`, engine.46). Cron path: `scripts/cron-saturday-run.js:277-298` `articleCustomId` + tags (container, `journalist-<POPID>`, `cycle-N`, desk), daily gate-passed ingest M-F (crontab `--step daily`, commit d5f8556e0); lore wiring 3c5be5d5f. Only the legacy manual deep-dispatch route (`output/desks/{desk}/articles/` then `/post-publish`) is unexercised, and it uses this same script |
| Follow-up named in S502: `ingestEditionWiki.js` / `ingestCivicWiki.js` write bay-tribune with no customId (reruns duplicate) | STILL OPEN (small) | `grep -c customId` = 0 in both; neither is in crontab or any `cron-*.js`; only the manual `/post-publish` skill calls them (`.claude/skills/post-publish/SKILL.md:104,241`) |

Left to do: add a customId to `ingestEditionWiki.js` / `ingestCivicWiki.js` (they write bay-tribune and a rerun duplicates), or note them legacy-manual and close; the T7 line can close now.
Owner's question: none (plain code).
Substrate: no (`scripts/` only).

---------------------------------------------------------------------------

## engine.99 — Hood truth-source long tail (plan 2026-08-02-neighborhood-truth-source-migration)

| Task | Verdict | Evidence |
|---|---|---|
| Cohort 1 (loader, accessors, detector) | DONE | commit e5b0745cd; `scripts/auditHoodDrift.js` |
| Cohort 2 (shared 12-hood literal group, CoreSimRank) | DONE | commit 07d61a454; plan S352 |
| Finding #9 child areas ledger truth | DONE | commit 835cb0974, PROD @53 |
| Cohort 3 blocker (ripple mapper 18-to-11 collapse) | DONE (the mapper no longer collapses) | `phase06-analysis/economicRippleEngine.js:416-423` `mapToCanonicalNeighborhood_` returns `resolveHoodOrChild_`; plan Open question (18 to 11 intent) is moot in code |
| First named site `NEIGHBORHOOD_GENDER_VARIANCE_` (20 keys, 5 hoods absent) | DONE (table deleted) | `grep GENDER_VARIANCE` = 0 hits; commit bdccc08bd (engine.148 P2b, "numeric hood tables derived, gender table deleted") |
| Detector clean on the migrated scope | DONE | I ran `node scripts/auditHoodDrift.js --offline` (read-only): "0 drift findings" (offline skips the live-sheet reconcile) |
| Long tail: files still carrying canon hood-name literals | STILL OPEN, size re-measured | My count (hood list identical to `lib/canonNeighborhoods.js` MAP_NEIGHBORHOODS, 22 names, checked), non-test .js in phase* utilities scripts lib, quoted canon names: 79 files with at least 1, 28 with at least 8 distinct hoods (14 of those in phase*/utilities). Different detector from the row's "67 by plain grep"; counts are not comparable one-for-one. Largest: `phase08-v3-chicago/v3NeighborhoodWriter.js`, `utilities/ensureNeighborhoodDemographics.js`, `utilities/ensureTransitMetrics.js` (25 literals), `phase05-citizens/runNeighborhoodEngine.js` (11), `scripts/testNeighborhoodLoop.js` |
| Cohort 3 six-file group + oddballs (beyond `economicRippleEngine`) | CANNOT TELL | The plan names only the ripple engine; the six files are not listed in plan lines 76-216 (Tasks / Findings). The original S349 signature clustering is not stored in the plan ("do not re-derive"). Re-running the signature clustering would settle it |
| Cohort 4 (17 Node scripts) | CANNOT TELL per-script | Several scripts still carry full hood lists (`scripts/cleanupSimulationLedger.js` 21, `scripts/addEducationCareerColumns.js` 15, `scripts/chaosCarsDryRun.js` 12); migration list `MIGRATED_FILES` in `auditHoodDrift.js:52` covers only Cohort 1/2 files. Need a per-file read to say which are structure and which are authored content |

Caveat: a literal count is not a defect count. Many of those literals are authored content keyed by hood (drift/texture lines) or one-time migration scripts, which stay. The detector only flags drifted spellings, not canonical literals.
Left to do: a per-file classification of the 28 structural files (engine-run vs one-shot script vs authored content), then migrate only the engine-run ones; extend `MIGRATED_FILES` as each lands.
Owner's question: none. (Migrate-on-touch vs schedule the 14 engine files is a code-order call; any file whose hood list feeds a seeded draw needs bench proof that determinism did not move, plan Cohort 2 hazard.)
Substrate: yes for the engine files (phase*/utilities); the Node scripts are not.
