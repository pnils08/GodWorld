# ROLLOUT chase B — 2026-12-06 (read-only; code and artifacts read at HEAD, beats mirror at C118)

Seven rows: engine.204, pipeline.69, governance.51, civic.24, infrastructure.6, engine.27, engine.322.
Verdicts: DONE / STILL OPEN / CANNOT TELL. Substrate = phase*/, utilities/, lib/, schemas/.
No test run, no sheet write, no commit, ROLLOUT_PLAN.md untouched.

---

## engine.204 — game-economy columns

Plan: docs/research/2026-10-03-engine-204-205-game-day-economy-read-before.md §4 ruling 2026-10-22, §5. Ruling read as four pieces: (1) delete HomeNeighborhood + EconomicFootprint; (2) wire FranchiseStability + CommunityInvestment so they move numbers; (3) dashboard intake gains WeekRecord control + the 11 sheet-only EventTypes; (4) recurring off-list trigger words become hooks.

| task | verdict | evidence |
|---|---|---|
| Engine stops reading HomeNeighborhood / EconomicFootprint (the number-moving reads) | DONE | commit a0ccd111b (slice E, 2026-10-03); phase02-world-state/applySportsSeason.js:826-833 ("no longer read here"); updateTransitMetrics.js:26 "The typed HomeNeighborhood is no longer read"; cityEveningSystems.js:407 |
| Delete the two columns from the Oakland_Sports_Feed tab + dropdown setup + dashboard | STILL OPEN | applySportsSeason.js:197,201 still find the columns; utilities/setupSportsFeedValidation.js:302-304,378,406-409 still build their dropdowns; dashboard/sportsRoutes.js:582,1040-1043 still serves them; dashboard/src/components/SportsIntakeWorkspace.jsx:986-989 still renders them; beats mirror Oakland_Sports_Feed.jsonl keeps both columns, 212 rows with a HomeNeighborhood value, 193 with EconomicFootprint |
| Wire FranchiseStability to move a number (engine.209 authored drift input) | STILL OPEN | applySportsSeason.js:257-259 only copies the value into the entry; parseFranchiseStability_ (:1267) and parseCommunityInvestment_ (:1253) have zero callers in phase*/utilities/lib/scripts (grep). utilities/sportsWeekRecord.js:198-289 drifts the franchise weight from results only (engine.209, archived as live). Slice E's own comment (:826-833) says both columns "are no longer read here" — it ends where the 2026-10-22 ruling says wire |
| Wire CommunityInvestment to venue community-program pressure | STILL OPEN | same lines; no consumer. Only readers are text slices: scripts/buildOaksBeatSlice.js:54, scripts/buildSimonSlice.js:60 |
| Dashboard intake: WeekRecord control | STILL OPEN | server side exists (dashboard/sportsRoutes.js:882, scripts/sportsFeedContract.js:30,314,782, engine.202 a887b5da0) but dashboard/src/components/SportsIntakeWorkspace.jsx has no WeekRecord field (only Streak, :970) |
| Dashboard intake: the 11 sheet-only EventTypes | STILL OPEN | EVENT_TYPES (contract) has 17 values and the server sends all 17 (sportsRoutes.js:1036), but the form offers 9 workflow modes covering 6 EventTypes (SportsIntakeWorkspace.jsx:18-26). Missing from the form: front-office, fan-civic, injury, trade-recap, team-update, re-signing, rumor, draft, breaking-news, awards, community-outreach (11) |
| Recurring off-list trigger words become hooks | DONE (moved to engine.331) | docs/plans/2026-11-05-sports-feed-triggers.md:44 "takes over engine.204's off-list triggers piece; engine.204 keeps the column work"; 42 dropdown words + aliases (awards->award, draft->draft-night, call-up->debut, spring-training->camp-opens, blockbuster-trade->traded) in setupSportsFeedValidation.js; engine.331 PROD stage 38 (DEPLOY_HISTORY.md:97). `breaking-news` deliberately stays an EventType (plan :141) |
| Slices A-E of the read-before (week object, band, venue, bars) | DONE | commits d33e62526, 9a64c3d22, 29648b1e0, e24ee501d, a0ccd111b; ROLLOUT_ARCHIVE.md:1013-1014 (engine.205/281 live 2026-10-06) |

Left to do: (a) dashboard form: WeekRecord field + the 11 EventType modes (dashboard code, not substrate); (b) wire FranchiseStability and CommunityInvestment to a number; (c) drop the two columns from tab/dropdown/readers/dashboard (sheet schema deletion, needs the owner's explicit go; touches utilities/ + phase02).
Owner's question: yes, for (b). The ruling says what each column is for (drift input / venue community-program pressure) but not how a stability or investment word moves which number, nor how much. That is sim design. Also (c): the 10-22 ruling is a go to delete, but a tab column drop is a sheet-schema deletion.
Substrate: (b) and (c) touch phase02-world-state/ and utilities/ (yes). (a) does not.

---

## pipeline.69 — run-cycle packages the world

Plan: docs/plans/2026-09-13-run-cycle-packages-the-world.md (Tasks 1-5; T6 ruled, T7 done).

| task | verdict | evidence |
|---|---|---|
| T1 texture reads citizen life events per hood | STILL OPEN | scripts/buildNeighborhoodTexture.js reads Riley_Digest, Neighborhood_Map, Simulation_Ledger, Story_Seed_Deck only (:520-525); zero hits for LifeHistory / SEEN. SCRIPT_VERSION 1.2.0 (:52) is the G-EC38 prompt change (d722b6b3c), not T1. Data now exists on disk: output/beats/meta.json says the dump carries a LifeHistory_Log window (C117-118) |
| T2 wake carries the citizen's own seed event (relocation case) | DONE by other rows | the relocation case is on the citizen's own record: phase05-citizens/migrationTrackingEngine.js:841-851 (engine.299 writes "moved from X to Y" to each member's LifeHistory cell and LifeHistory_Log); the wake reads the whole week of that log: scripts/citizen-wake.js:386-391 (pipeline.124, 1650b3fac), lib/wakePerception.js:150. No loadOwnSeedLine anywhere. Not covered: a seed-only event with no life-log line (promotion). CANNOT TELL whether any exists: needs a seed-vs-LifeHistory diff on one cycle |
| T3 seed floor per hood (decide) | STILL OPEN (decision never written) | phase07-evening-media/buildContractSeeds.js has no per-hood texture floor (grep floor: only a cycle-window floor :461); plan Changelog has no T3 decision |
| T4 one hood roster sweep | MOVED | row text says = engine.99 (ROLLOUT_PLAN.md:145, open, 67 files) — not this row |
| T5 slice readback table | STILL OPEN, and moot as written | plan asks for the C108 slices; output/slices/c108 is an empty directory (0 tracked files). Current: output/slices/c118 has 27 files, 0 contain NO_PRIOR_CYCLE. Table never written |
| T6 thin-hood population | DONE (ruled, no build) | plan :177-181 |
| T7 / engine.217 one economy pass | DONE | plan :183-196; committed 9189addf, PROD per plan changelog |

Left to do: T1 (texture reads LifeHistory in the package, one boundary function, six-line cap), T3 written decision, T5 re-aimed at a current cycle; T2 can be closed on engine.299 + pipeline.124.
Owner's question: T3 only if a floor is wanted (how many texture seeds a thin hood should always surface is a sim call). T1/T5 plain code and a read.
Substrate: T1/T5 no (scripts/). T3 yes if built (phase07-evening-media/).

---

## governance.51 — boot docs, T8

Plan: docs/plans/2026-08-29-boot-doc-consolidation.md T8 (line 65). Two halves: (a) memory-write hook requiring a brainSearch marker; (b) rotate memories into Supermemory so persistence is retrieval, not boot load; "design it first".

| task | verdict | evidence |
|---|---|---|
| (a) write-gate hook requiring a brainSearch marker | DONE the other way / removed by the owner | row text: removed 2026-10-07 (3b40ab48). Replaced by .claude/hooks/memory-write-guard.sh (all memory writes blocked without the owner's unlock, 2026-11-01), registered .claude/settings.json:144-148 |
| (b) rotation of memories into Supermemory | DONE in substance, as the sl-rules mirror | scripts/brainSearch.js:14-18,44-95 `--sync` mirrors every memory/*.md, SIM_DOCTRINE section and ADR into Supermemory `sl-rules` (one doc per file, keyed by path, hash-skip dedup, deleted files removed); cron `15 4 * * *` (crontab); manifest ~/.cache/godworld/sl-rules-manifest.json holds 152 memory docs (156 files on disk; nightly run due 04:15) ; `rule` hits = current law (TERMINAL.md fact-source table). Design points: qualifies = every file, cadence nightly, dedup = customId + sha1. Container is `sl-rules`, not the plan's `sl-memories` |
| (c) "not front-loaded every session" | STILL OPEN (partly) | /root/.claude/projects/-root-GodWorld/memory/MEMORY.md still autoloads, 133 lines; 156 memory files exist beside it. Mirror makes them searchable; the load was not reduced past the 98-line cut of 2026-10-28 (plan changelog) |
| T3 dedup, CLAUDE.md restore | DONE | per row; plan changelog 2026-10-22, 10-28 |

Left to do: nothing buildable is certain. The row can close once the owner says whether the autoloaded MEMORY.md index stays at 133 lines or shrinks to a core with the rest retrieval-only.
Owner's question: yes — how much of the memory index should load at boot versus come by search (a rules/judgment call about what Claude must always carry). Not code.
Substrate: no.

---

## civic.24 — nine-seat table, Task 10

Plan: docs/plans/2026-08-16-city-hall-nine-seat-table.md Task 10 (:311-320): engine-sheet adds `City_Hall_Ledger` sheet tab from the disk contract; dry-run -> apply -> read-back.

| task | verdict | evidence |
|---|---|---|
| Tasks 1-9 | DONE | plan status lines; disk ledger runs each Sunday: output/cron-civic/city-hall-ledger_c115..c118.json exist; c118 holds 10 hearing rows, 0 votes, a gavel; written by scripts/cron-civic-run.js:2377-2430,2672-2677 via scripts/cityHallLedger.js |
| Task 10 the sheet tab | STILL OPEN | `City_Hall_Ledger` appears in no .js/.json file, schema or ensure-script (grep, excluding worktrees); only in plans/reviews. No reader of the disk ledger exists except the writer and its tests (grep city-hall-ledger in scripts/lib/utilities/phase*/dashboard) |
| Task 9 gate "Task 10 only after one clean dry Sunday" | MET | C104 dry (plan :308) and live `--apply` Sundays since (plan changelog 2026-10-28) |

Left to do: ensure-script + tab + a writer from the disk JSON (hearing rows, votes, gavel), sandbox dry-run -> apply -> read-back.
Owner's question: yes — does the sim need the room's minutes (who sat, who said no) on a sheet at all? Nothing reads the tab today; the disk file already carries it. Whether it is worth a new sheet is his; creating a tab is a sheet-schema addition.
Substrate: yes if built (an ensure-function in phase01-config/ or schema in schemas/, plus a persistence writer).

---

## infrastructure.6 — sim-health observability

Plan: docs/plans/2026-07-31-engine-observability-integrity.md. Track A = /api/sim-health + panel (Tasks 1-3). Track B done.

| task | verdict | evidence |
|---|---|---|
| Track B ghost tabs + tab-reference test | DONE | row commits c3fe1780, 86f43999, 1240a80a; scripts/tabReferenceIntegrity.test.js exists (not run) |
| T1 payload shape | STILL OPEN (never recorded) | plan :39-43 not started. Inputs exist: output/engine_audit_c118.json, engine_anomalies_c118.json, baseline_briefs_c118.json |
| T2 /api/sim-health route | STILL OPEN | dashboard/server.js has only `/api/health` (:707, liveness); zero hits for sim-health / engine_audit / engine_anomal in dashboard/server.js and dashboard/src |
| T3 dashboard panel | STILL OPEN | nothing in dashboard/src reads audit files (NewsroomTab "Mara Vance — Audit" is the edition grade, a different audit) |
| Open question "auditor runs on demand?" | ANSWERED by later work | run-cycle Step 4 now runs engineAuditor.js every Cycle (.claude/skills/run-cycle/SKILL.md:107, runCycle.js step 4); output/engine_audit_c115..c118 present; governance.62 drafts output/engine_review_c{XX}.md from it. The panel would now never be older than the last fire |

Left to do: Tasks 1-3, about one route + one component reading the latest audit JSONs with the cycle stamp and a stale flag.
Owner's question: yes — is a dashboard panel wanted at all, given engine_review_c{XX}.md already reaches the builder every Cycle? (That is a want, not sim design.)
Substrate: no (dashboard/ only).

---

## engine.27 — wd-card auto-invalidation, Phase B

Plan: docs/plans/2026-05-26-engine-27-wd-card-auto-invalidation.md. Phase A (daemon) done; Phase B = marker tab + Phase-10 emit + daemon drain + cycle smoke.

| task | verdict | evidence |
|---|---|---|
| Phase A daemon | DONE and healthy | scripts/wdCardsDaemon.js; pm2 `wd-cards-daemon` online; logs/wd-cards-daemon-out.log tick #6369, 2026-12-06 01:10, failures 0, rebuilds firing (POP-00011, -00528, -00636, -01056) |
| B1 Wd_Card_Rebuild_Queue tab | STILL OPEN | `Wd_Card_Rebuild_Queue` in no .js file (grep, excluding worktrees) |
| B2/B2a Phase-10 marker emit | STILL OPEN | no emitWdCardMarker, no queueAppendIntent_ to that tab |
| B3 daemon drains marker tab | STILL OPEN | wdCardsDaemon.js has no marker read |
| B4 cycle smoke | STILL OPEN | depends on B1-B3 |
| Phase C monitoring | STILL OPEN | plan :303-332 unchecked |

What Phase B buys is cutting the cycle-handoff lag from up to 300s (poll) to about 30s (plan acceptance 3, :36). The poll already catches every change; no failure observed in the log tail.
Left to do: B1-B4 (engine-substrate hook in Phase 10 + clasp push + sandbox smoke) — or close Phase B as not worth cycle-critical-path code.
Owner's question: yes, but a want-vs-cost one — is a <=5 min card lag after a Sunday cycle worth new code on the Phase-10 critical path? Not a sim-design question.
Substrate: yes (phase10-persistence/, godWorldEngine2.js, utilities/writeIntents.js if B2a).

---

## engine.322 — stage step leaves the next-action fields stale

Read: phase05-citizens/civicInitiativeEngine.js (note: the row's line 4137 is now :4597).

What `applyCivicStageStep_` (:4597-4614) does: revival (applyCivicRevival_), stage move (applyCivicStageMove_ :4540-4580 -> civicStageStep_ :4440), build-open (:4482), baseline stamp, delivery step, stall entry. Across those it writes: Stage, LastStageChangeCycle, ImplementationPhase (Funded->Standing writes `operational` or `construction-active`; Proposed->Funded leaves phase alone by design, :4403-4404), OpensCycle, MilestoneNotes (only on build-open :4530), StageBaseline/StageHold/PriorPhase (their steps), LastUpdated.

Fields it leaves stale on a stage change:
1. **NextScheduledAction** — never read or written by any of the six steps. The stage-index object `stageIx` (:519-527) has no column for it. In the engine only the row-creation path writes it (:3550-3551). After that, only the Sunday civic chain rewrites it (scripts/applyTrackerUpdates.js:232-239 from seat trackerUpdates). So between the fire that funds / stands a row up and the next Sunday statement, the cell carries pre-vote text.
2. **NextActionCycle** — also not in `stageIx`. For a staged row the engine's clock hold is skipped (`!isStagedRow` at :644, :687, :756), so nothing advances it; applyTrackerUpdates only moves it on a Sunday write (G-PREP2 :347-352).
3. **MilestoneNotes** — no line is appended at Proposed->Funded or Funded->Standing (only at build-open). Seat text such as "no vote outcome claimed" stays as the last word.
(ImplementationPhase on a Funded row stays at `vote-scheduled` — by design, :4403-4404 — but together with NSA it reads as "vote still ahead".)

Is the cited symptom still there? The INIT-010 text is gone: Initiative_Tracker mirror shows INIT-010 NextScheduledAction = "Publish the legal-support analysis and document tenant-defense intake opening ...", MilestoneNotes "C116 correction: ... no committee decision is pending" (seat statements fixed it at C116, three Cycles after the C113 stand-up). **The same pattern is live today on INIT-009**: Status passed, Outcome PASSED, MayoralAction signed, Stage Funded since C118, ImplementationPhase `vote-scheduled`, NextScheduledAction "Hold and Clerk-certify the full-council roll call with all Chen–Vega conditions", NextActionCycle 119, MilestoneNotes C118 "no roll-call outcome or enactment is claimed". The engine funded it at C118; the next-action cell still says the roll call is ahead.

Readers that surface the stale pair: buildDeskPackets.js:269,639; buildOpinionSlice.js:72; buildInvestigationsSlice.js:51; buildCivicDomainSlice.js:348; cron-work-wake.js:194; queryLedger.js:388-389 (MCP lookup_initiative); buildInitiativeCards.js:441 (prints a due-cycle even when the text is blank, "(unspecified)"); buildWorldSummary.js:1391 (prints "next action C{N}" off NextActionCycle alone). No phase*/utilities/lib step reads NextScheduledAction. NextActionCycle is read by updateCivicApprovalRatings.js:631 but a staged row is classed `sitting` and never `silence` there (:1394 via `staged`, civic.38 ruling 2), so blanking it moves no approval number.

Smallest fix inside `applyCivicStageStep_` (describe only): add `nextAction: idx('NextScheduledAction')` and `nextCycle: idx('NextActionCycle')` to the `stageIx` object (:519-527); in `applyCivicStageStep_`, when `applyCivicStageMove_` returns true (a Proposed->Funded or Funded->Standing move, including an override at :961 and the two other call sites :621, :886), blank `row[ix.nextAction]` and `row[ix.nextCycle]` (guarded `>= 0`). The step is idempotent per Cycle, so the three call sites are safe. Blank both, not only the text, or buildInitiativeCards/buildWorldSummary still print a due cycle with no action. Cost: the cells stay empty until the next Sunday statement writes a real one (the seat's word, as today). Needs an engine-wiring card, sandbox bench on a staged row, codex review.
Owner's question: only if the engine should write a replacement line in the world's words (e.g. "funded; awaits work") instead of blanking — that is wording the sim speaks, his. Blanking invents nothing. Also whether MilestoneNotes should get a stage-change line like the build-open line (:4530).
Substrate: yes (phase05-citizens/civicInitiativeEngine.js).

## Builder rulings (2026-12-06, asked from this chase and chase-A)

- civic.24 Task 10 (City_Hall_Ledger tab), infrastructure.6 Track A (sim-health panel), engine.27 Phase B (card marker): "Close all three".
- governance.51 T8 memory index: "Keep as is, close the row".
- pipeline.69 T3 per-hood seed floor: "No floor" — task dropped.
- engine.204 FranchiseStability / CommunityInvestment: "Leave unread for now". HomeNeighborhood / EconomicFootprint columns: "Leave them" (no deletion).
- engine.116 old tabs: "List first, then I decide".
- engine.290 the 8 BART crew lines: "Yes, draft and show me" (marks drafted, shown before any write).
- infrastructure.10 citizen-pages namespace: builder: "Idk know that this means" — decided as a technical call by the session: write each page to the citizen's own space AND the shared `citizen-pages` space (no reader loses anything).
- engine.193 hard times: "Send out opus agents" (measure, bring options).
