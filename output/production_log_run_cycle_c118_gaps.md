# /run-cycle Gap Log — Cycle 118

**Generated:** 2026-11-30T00:32:52.534Z
**Script:** `scripts/engineCycleAudit.js` (mechanical V1)
**Plan:** `docs/archive/plans/2026-05-03-run-cycle-gap-log-surface.md`

**Cycle headline metrics:** 1 HIGH / 7 MED / 1 LOW patterns flagged by engineAuditor; 1 improvements; 0 incoherence findings. Pattern types: stuck-initiative=1, math-imbalance=3, coverage-gap=1, production-imbalance=1, setback=2, improvement=1.

**Mechanical pass:** 30 entries (HIGH 1, MED 18, LOW 10). 4 V2-runtime classes appended below.

**Taxonomy** (9 classes): `phase-skip` `writeback-drift` `cohort-collision` `math-anomaly` `determinism-break` `phase-ordering` `silent-fail` `cross-cycle-debt` `header-drift`.

---

### G-EC1 — Piedmont Ave: decay [Sentiment -0.180, RetailVitality -1.41, HousingPressure +1.000] — Sentiment now 0.04 (20 of 22, city median 0.1); Retai [mechanical] [math-anomaly] [HIGH]

- **Source:** output/engine_audit_c118.json (pattern type=math-imbalance)
- **Diagnosis:** Sheet: `Neighborhood_Map` • Rows: 11 • Fields: Neighborhood="Piedmont Ave", decaySignals=["Sentiment -0.180","RetailVitality -1.41","HousingPressure +1.000"], standing={"Sentiment":{"current":0.04,"rank":20,"of":22,"cityMedian":0.1},"RetailVitality":{"current":14.16,"rank":6,"of":22,"cityMedian":9.61},"HousingPressure":{"current":2.5,"rank":15,"of":22,"cityMedian":0}}, matchingActiveInitiatives=[] • Mitigator: none (no-mitigator) • Affected: nbhd=Piedmont Ave
- **Status:** OPEN

### G-EC2 — Domain "faith" produced 5 events this cycle with zero Tribune coverage last cycle [mechanical] [coverage-gap] [MED]

- **Source:** output/engine_audit_c118.json (pattern type=coverage-gap)
- **Diagnosis:** Sheet: `WorldEvents_V3_Ledger` • Fields: domain="faith", eventCount=5, priorCycleCoverage=0, subCheck="production-without-consumption" • Mitigator: none (no-mitigator)
- **Status:** OPEN

### G-EC3 — Initiative "Dimond Revitalization Initiative" in phase "announced" for 5 cycles (5 cycles) [mechanical] [cross-cycle-debt] [MED]

- **Source:** output/engine_audit_c118.json (pattern type=stuck-initiative, cyclesInState=5)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 12 • Fields: InitiativeID="INIT-012", Name="Dimond Revitalization Initiative", Status="proposed", ImplementationPhase="announced" • Affected: init=INIT-012 / nbhd=Dimond
- **Status:** OPEN

### G-EC4 — updateTransitMetrics.js field 'Cycle' not on target 'Simulation_Ledger' (exists on Care_Justice_Census, Carry_Forward_Store, City_Treasury) [mechanical] [header-drift] [MED]

- **Source:** phase02-world-state/updateTransitMetrics.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Simulation_Ledger'; field 'Cycle' is absent from that sheet's headers but exists on: Care_Justice_Census, Carry_Forward_Store, City_Treasury. Either wrong sheet target, missing schema migration on 'Simulation_Ledger', or dead code path.
- **Status:** OPEN

### G-EC5 — updateTransitMetrics.js field 'Domain' not on target 'Simulation_Ledger' (exists on Edition_Coverage_Ratings, Story_Hook_Deck, Story_Seed_Deck) [mechanical] [header-drift] [MED]

- **Source:** phase02-world-state/updateTransitMetrics.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Simulation_Ledger'; field 'Domain' is absent from that sheet's headers but exists on: Edition_Coverage_Ratings, Story_Hook_Deck, Story_Seed_Deck. Either wrong sheet target, missing schema migration on 'Simulation_Ledger', or dead code path.
- **Status:** OPEN

### G-EC6 — updateTransitMetrics.js field 'Severity' not on target 'Simulation_Ledger' (exists on Engine_Errors, WorldEvents_Ledger, WorldEvents_V3_Ledger) [mechanical] [header-drift] [MED]

- **Source:** phase02-world-state/updateTransitMetrics.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Simulation_Ledger'; field 'Severity' is absent from that sheet's headers but exists on: Engine_Errors, WorldEvents_Ledger, WorldEvents_V3_Ledger. Either wrong sheet target, missing schema migration on 'Simulation_Ledger', or dead code path.
- **Status:** OPEN

### G-EC7 — generateMonthlyCivicSweep.js references field-name 'FullName' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/generateMonthlyCivicSweep.js
- **Diagnosis:** Type 2. Writer touches Simulation_Ledger, World_Population, Civic_Sweep_Report. 'FullName' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC8 — runYouthEngine.js case-mismatch (multi-sheet): 'PopID' vs live As_Roster:'POPID', Bay_Tribune_Oakland:'POPID', Casino_Ledger:'POPID' [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/runYouthEngine.js
- **Diagnosis:** Type 2 (case mismatch, multi-sheet). Writer touches multiple sheets: Community_Programs, Generic_Citizens, Simulation_Ledger. Case-variant of 'PopID' exists on: As_Roster:'POPID', Bay_Tribune_Oakland:'POPID', Casino_Ledger:'POPID'. `headers.indexOf` is case-sensitive — confirm which sheet the literal targets and whether the case is correct.
- **Status:** OPEN

### G-EC9 — runYouthEngine.js references field-name 'ID' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/runYouthEngine.js
- **Diagnosis:** Type 2. Writer touches Community_Programs, Generic_Citizens, Simulation_Ledger. 'ID' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC10 — updateCivicApprovalRatings.js references field-name 'FullName' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/updateCivicApprovalRatings.js
- **Diagnosis:** Type 2. Writer touches Civic_Office_Ledger, Initiative_Tracker, Generic_Citizens, Simulation_Ledger. 'FullName' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC11 — culturalLedger.js references field-name 'LastSeenHoliday' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase07-evening-media/culturalLedger.js
- **Diagnosis:** Type 2. Writer touches Cultural_Ledger, Simulation_Ledger. 'LastSeenHoliday' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC12 — culturalLedger.js references field-name 'CalendarContext' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase07-evening-media/culturalLedger.js
- **Diagnosis:** Type 2. Writer touches Cultural_Ledger, Simulation_Ledger. 'CalendarContext' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC13 — bylineEngine.js references field-name 'BylineCandidate' not in any live header [mechanical] [header-drift] [MED]

- **Source:** utilities/bylineEngine.js
- **Diagnosis:** Type 2. Writer touches no detected sheet target. 'BylineCandidate' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC14 — citizenDerivation.js field 'Neighborhood' not on target 'Economic_Parameters' (exists on Advancement_Intake1, Business_Archive, Business_Ledger) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'Neighborhood' is absent from that sheet's headers but exists on: Advancement_Intake1, Business_Archive, Business_Ledger. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC15 — citizenDerivation.js field 'RoleType' not on target 'Economic_Parameters' (exists on Advancement_Intake1, Bay_Tribune_Oakland, Citizen_Archive) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'RoleType' is absent from that sheet's headers but exists on: Advancement_Intake1, Bay_Tribune_Oakland, Citizen_Archive. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC16 — citizenDerivation.js field 'EducationLevel' not on target 'Economic_Parameters' (exists on Citizen_Archive, Simulation_Ledger) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'EducationLevel' is absent from that sheet's headers but exists on: Citizen_Archive, Simulation_Ledger. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC17 — citizenDerivation.js field 'BirthYear' not on target 'Economic_Parameters' (exists on Advancement_Intake1, Citizen_Archive, Generic_Citizens) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'BirthYear' is absent from that sheet's headers but exists on: Advancement_Intake1, Citizen_Archive, Generic_Citizens. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC18 — Rockridge: decay [Sentiment -0.030, HousingPressure +0.500] — Sentiment now 0.05 (18 of 22, city median 0.1); HousingPressure now 4 (16 of 2 [mechanical] [math-anomaly] [MED]

- **Source:** output/engine_audit_c118.json (pattern type=math-imbalance)
- **Diagnosis:** Sheet: `Neighborhood_Map` • Rows: 8 • Fields: Neighborhood="Rockridge", decaySignals=["Sentiment -0.030","HousingPressure +0.500"], standing={"Sentiment":{"current":0.05,"rank":18,"of":22,"cityMedian":0.1},"HousingPressure":{"current":4,"rank":16,"of":22,"cityMedian":0}}, matchingActiveInitiatives=[] • Mitigator: none (no-mitigator) • Affected: nbhd=Rockridge
- **Status:** OPEN

### G-EC19 — Glenview: decay [Sentiment -0.030, RetailVitality -1.01] — Sentiment now 0.09 (13 of 22, city median 0.1); RetailVitality now 5.2 (22 of 22, [mechanical] [math-anomaly] [MED]

- **Source:** output/engine_audit_c118.json (pattern type=math-imbalance)
- **Diagnosis:** Sheet: `Neighborhood_Map` • Rows: 15 • Fields: Neighborhood="Glenview", decaySignals=["Sentiment -0.030","RetailVitality -1.01"], standing={"Sentiment":{"current":0.09,"rank":13,"of":22,"cityMedian":0.1},"RetailVitality":{"current":5.2,"rank":22,"of":22,"cityMedian":9.61}}, matchingActiveInitiatives=[] • Mitigator: none (no-mitigator) • Affected: nbhd=Glenview
- **Status:** OPEN

### G-EC20 — generationalEventsEngine.js defensive-fallback literal 'TierRole' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase04-events/generationalEventsEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'TierRole' which has no exact live-header match, but a nearby sibling literal 'RoleType' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC21 — bondEngine.js defensive-fallback literal 'NH' (sibling 'Neighborhood' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/bondEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'NH' which has no exact live-header match, but a nearby sibling literal 'Neighborhood' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC22 — citizenContextBuilder.js defensive-fallback literal 'OriginCity' (sibling 'OrginCity' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'OriginCity' which has no exact live-header match, but a nearby sibling literal 'OrginCity' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC23 — citizenContextBuilder.js defensive-fallback literal 'EngineCycle' (sibling 'Cycle' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'EngineCycle' which has no exact live-header match, but a nearby sibling literal 'Cycle' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC24 — citizenContextBuilder.js defensive-fallback literal 'UsageType' (sibling 'Name' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'UsageType' which has no exact live-header match, but a nearby sibling literal 'Name' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC25 — citizenContextBuilder.js defensive-fallback literal 'Context' (sibling 'Name' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'Context' which has no exact live-header match, but a nearby sibling literal 'Name' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC26 — runCareerEngine.js defensive-fallback literal 'TierRole' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/runCareerEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'TierRole' which has no exact live-header match, but a nearby sibling literal 'RoleType' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC27 — updateCivicApprovalRatings.js defensive-fallback literal 'TierRole' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/updateCivicApprovalRatings.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'TierRole' which has no exact live-header match, but a nearby sibling literal 'RoleType' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC28 — cycleExportAutomation.js defensive-fallback literal 'Cycle' on 'World_Population' (sibling 'cycle' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase10-persistence/cycleExportAutomation.js
- **Diagnosis:** Type 2 (defensive-fallback sibling). Writer's literal 'Cycle' has a case-variant 'cycle' on 'World_Population', AND a nearby sibling literal 'cycle' exact-matches the live header. The fallback chain handles both cases — 'Cycle' is defensive, not silent-fail. Acceptable noise; no fix needed.
- **Status:** OPEN

### G-EC29 — cycleExportAutomation.js defensive-fallback literal 'AbsoluteCycle' on 'World_Population' (sibling 'cycle' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase10-persistence/cycleExportAutomation.js
- **Diagnosis:** Type 2 (defensive-fallback sibling). Writer targets 'World_Population'; 'AbsoluteCycle' isn't on it, but a nearby sibling literal 'cycle' exact-matches the live header. Acceptable noise.
- **Status:** OPEN

### G-EC30 — cohort-collision — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [cohort-collision] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

### G-EC31 — Prior cycle's gap log (C117) had 63 entries — manual review for repeats recommended [mechanical] [cross-cycle-debt] [INFO]

- **Diagnosis:** Cross-cycle pattern detection beyond stuck-initiative is judgment-layer work. Read output/production_log_run_cycle_c117_gaps.md OPEN entries and flag any that recur in this cycle's findings.
- **Status:** OPEN

### G-EC32 — phase-ordering — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [phase-ordering] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

### G-EC33 — phase-skip — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [phase-skip] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

### G-EC34 — silent-fail — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [silent-fail] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

<!-- end mechanical pass — judgment entries below this line are preserved across re-runs -->
### G-EC82 — an A's "third straight win" line in the A's off-season, read 2026-11-29 [fix] (research-build)
- Event_Content_Ledger row 244, pool `sports.citywide`: "the city buzzes with energy after the A's third straight win, fans wearing green and gold everywhere." Conditions blank, Active yes, `auth:auto`. LifeHistory_Log: C106 10, C107 7, C108 8, C109 7, C110 5, C111 9, C112 9, C113 10, C114 11, C115 9, C116 13, C117 22. Oakland_Sports_Feed: every A's row C114–C118 is SeasonType off-season, Streak blank.
- No Conditions term can gate it: the DSL (`loadEventContentLedger.js` CONTENT_LEDGER_DSL_FIELDS) has no field for a team's games, results or streak. The hardcoded game-night lines (generateCitizensEvents, runHouseholdEngine, applyGameNightMoments) are gated on games played and the row's Streak — not the source.
- Builder 2026-11-29: "if that can't have proper conditions set we need to turn it off." Active set to `no` (one cell, read back). Kill switch, not a delete.
- Same shape, left on: row 337, MOOD fragment "still riding the high from last night's win", unconditioned (C108–C117, 4–11 a Cycle). The Oaks are in season, so a win may exist; the line names no team.
- 2026-12-07 engine-sheet: engine.372 closed on the C119 read — 0 A's result lines in the off-season.

### G-EC83 — four older faults on the vote path, found by agy's read of civic.51 Task 0, 2026-11-29 [fix] (engine-sheet)
- **FIXED, LIVE PROD stage 94 @229 (2026-11-29, `f22a449b3` + `960ae4fae` + `fe999cc3e`)** — F1, F2, F3, F5 below, and the `program` Type's missing after-vote steps found in the re-read.
- Review: `output/antigravity/2026-11-29-review-civic51-vote-at-its-date.md`. Each checked against the code; none is on the stage 92 candidate, none is reachable on today's tracker (one dated row, VoteCycle 118, Status exact, Type vote).
- F1 `civicInitiativeEngine.js` proximity ladder (`status === 'proposed' && voteCycle > 0 && (voteCycle - cycle) <= 3`): a proposed row whose VoteCycle is already behind the fire still turns `active` and never votes. Stage 92 holds the exact date only. What an overdue vote does (held late, or dead) is the builder's call; civic.51 Task 3 replaces the ladder.
- F2 `applyTrackerUpdates.js` G-PREP1: an emitted VoteCycle is written as given (`setField('VoteCycle', tu.VoteCycle)`), no integer check; the engine reads `Number(cell) || 0`, so `C118` reads as undated, no log line.
- F3 `civicInitiativeEngine.js` Status read is lower-cased, not trimmed; a trailing space misses every status test.
- F5 `checkMayoralVeto_`: `voteMargin = voteResult.yesVotes - voteResult.noVotes`, and `resolveCouncilVote_` returns `voteCount` only — the margin is NaN and the wide-margin veto deterrent never applies. Every council pass since the veto was built rolled the veto without it.
- F4 (the bench read's weak checks: Engine_Errors printed not compared, the log line optional, the note test loose) — the four values were read from `read-full.out` by eye: errors 10 = 10, `vote held now` 1, `Votes: 1`, nine seats in the note.

- engine.372 built (builder 2026-11-29: "Add the conditions, make sure oaks is a basketball team and A's and baseball team in their events, have agy adverse review it"). agy review `docs/archive/for-claude-review/2026-11-29-agy-engine372-review.md` (SHIP-WITH-FIXES), each finding checked against the code:
  - F1 real (live feed: C110 A's and C116 Oaks game rows with a blank WeekRecord): fixed — the run terms read the week's last game row (`lastGameRun`, Phase 2), and a run the week's own record contradicts is 0. The headline streak is unchanged.
  - F2 is how the feed already works: no carry from earlier weeks, and the last row wins. A week with no A's row reads not-in-season, so the line stays quiet. Not changed.
  - F3 fixed: the game-mode player pools are under test. The two-club GM is employed by the A's and keeps the A's wording.
  - F4 fixed: newsroom lines follow each club's own season (Oaks press-row lines added, "series" made neutral), and the Oaks unlock the basketball TV. The A's-universe "baseball season" lines left alone: 0 written since C110 (their admission gate drops them).
  - F5 fixed: every game-night write goes through the sport swap. F6 fixed: no sports week means the run terms are null and fail closed.
  - Sheet rows: 1160 "Oaks pull off a last-minute play" takes `oaksstreak>0`, not `oaksplayed` (the line states a win). Left as a note: a MOOD fragment can fill a team line, so "bought a new A's jersey and still riding the high from last night's win" can compose in an Oaks-win week.
- engine.372 LIVE stage 95 @230 (builder 2026-11-29: "academy line is fine, push it now"). Bench C118 PASS; Event_Content_Ledger 13 cells on live. Read at C118: 0 A's result lines, Oaks lines in basketball.


## Judgment-layer entries (engine-sheet appends here)

*Coder voice: terse, mechanical, commit-message style. Tag each entry `[judgment]`. Use G-EC{N+} numbering continuing from the mechanical pass.*


### G-EC84 — coverage ratings for C117 never landed; one seat's beat stopped the rater for every desk [judgment] [fixed]
Saturday 4b exited 2 on `Farrah Del Rio -> OPINION` (persona-map, seated 11-24). Rater now leaves that seat unrated and rates the rest (`16d94e18e`); agy fold: tone words matched inside words ('swings', 'winter' → SPORTS +5), tie read 'positive' (`935adfe97`). Five C117 rows landed, then re-landed corrected, before the fire; all Processed TRUE after it. Open: a one-desk week moves every seat's approval at full weight (`updateCivicApprovalRatings.js` mediaScore_); the rater counts words ('arrest' ×18 → SAFETY −5); rater tests not run (test guard).

### G-EC85 — the fire's time budget and its mint queue are checked by no step [judgment] [open]
agy pre-fire read (`output/antigravity/2026-11-29-review-c118-ready-to-fire.md`). First LifeHistory_Log trim at C118; bench 83 s, one bench run killed at 362 s uncheckpointed. tailReserveMs 60000 → 150000 on live before the fire (builder). Live: 208 s, trim 44 s, no checkpoint. Advancement_Intake1 rows 261–263 had no Neighborhood (would have waited); set Downtown (builder), minted POP-01255/6/7. Pre-flight reads neither. Also unverified by any step: World_Config required keys, Initiative_Tracker against the vote stops, a sheet READ FAILED passes Step 1 as a warning, Step 2.5 covers 4 tabs.

### G-EC86 — a mint's life line carries the seat's build notes; the builder named in four citizens' records [judgment] [HIGH] [part fixed]
`processAdvancementIntake.js:1340` writes 'Added to Simulation_Ledger as Tier N. ' + the intake row's Notes. Notes on four C118 rows were build provenance: POP-01253, POP-01254 '(pipeline.111, builder 2026-11-24)'; POP-01258 '(builder 2026-11-27: "mint ruiz")'; POP-01259 'Authored by the builder 2026-11-27 (engine.370):'. On LifeHistory_Log, the four LifeHistory cells, the ledger snapshot, the beat dump. World summary '## Who Lived It' printed them; scrubbed there and rebuilt 18:35 before the civic tick (`worldLine_`). Open: the four citizens' own lines (builder's go), the first wd-summary doc (Zi9oc9R4CpD4AY9e4fhN2r), the engine line, an intake-Notes check at Step 1. A mint also logs under EventTag `Promotion` (7 rows this fire are arrivals).

### G-EC87 — audit findings that are counting artifacts reach the world as findings [judgment] [open]
C118-4 'faith: zero Tribune coverage' — a faith piece ran; the rater files by reporter domain (COMMUNITY), no `faith` row can exist. C118-5 '20 hoods, zero economic events' — the detector's definition. §Calls in engine_review is read by no cron; the audit's patterns go to the desk signal, the civic briefs, Jax's slice. Varek's C118 journal already says it: "People moved in or out of twenty districts, and the instrument logged n…".

### G-EC88 — unvoted proposals docked as stalled projects [judgment] [open → civic.51]
INIT-008, INIT-013: Status proposed, ImplementationPhase `stalled` (C117 Sunday apply). Phase2-InitiativeEffects and the approval pass read the phase without the Status; Downtown and Ivy Hill docked at C118. INIT-009 passed at this fire, Stage Funded, ImplementationPhase still `vote-scheduled`. INIT-012, INIT-014 NextActionCycle 117.

### G-EC89 — reads on live, C118 [judgment]
- engine.372: one A's fan line 'still riding the high from last night's win' in the off-season (Sports-Fandom-Up-S). Expected 0.
- engine.356: Spot_Picks 0 rows. 50 `Bond` rows ('became a real friend') carry no WithPopId and no PlaceId; 800 other rows name a person, 490 a place.
- engine.351: Carmen Mesa held (BirthYear, Neighborhood, RoleType), the hold logged twice in one fire.
- engine.364: demand log hosp=34 citywide; Hospital_Ledger admits 0, open 0.
- world summary is built (Step 5) before the ledger snapshot refresh (5.56): its notes say Tommy Fry 'does NOT resolve' the fire he was minted.
- neighborhood texture passed with a metric-word warning (Rockridge, KONO: 'Retail activity is picking up').
- Gridiron card pull: 9 Oaks cards skipped, `parseCard` reads baseball cards only; the step detail showed only the A's line.
- world-view: check FAIL, 8 people who moved this fire (ledger hood ≠ the hood on their rows) have timed rows and no day. Page not published; last week's stays up.
- Step 3.5: the Drive export of the log is no longer read; the engine's own record is.

### G-EC90 — after the close, 2026-11-29 [judgment]
- G-EC86 closed on live (builder: "we need to clean up those life lines"): the build notes off 8 cells — LifeHistory on Simulation_Ledger rows 1079, 1080, 1084, 1085 and EventText on LifeHistory_Log rows 29402, 29403, 29407, 29408 (POP-01253, -01254, -01258, -01259); read back, 0 left on either tab. Ledger snapshot and beat dump re-made 18:50; wd-summary doc Zi9oc9R4CpD4AY9e4fhN2r deleted (404 after). The civic chain had not launched for C118. Rows queued by both terminals: Ruiz, Shaw engine-sheet (`b3b78793c`, `91e18f9a1`); Clerk, Culture research-build (pipeline.111).
- world-view: the check counted a person's timed rows citywide; the page files a line under the row's own hood. 8 movers. Check trued (`scripts/worldViewCheck.js`), PASS C118, published.
- Spot_Picks re-read bare: 0 rows, header only — a real zero.
- The gaps are governance.63 (`docs/plans/2026-11-29-run-cycle-serves-the-crons.md`).

### G-EC91 — a hood's retail carries a chaos residual on top of its own read, 2026-12-01 [judgment] [note, civic.51 bench]
- Found reading the civic.51 M11 bench: the hood writer adds the carried chaos fold to RetailVitality after every factor (`v3NeighborhoodWriter.js:550, 562`). Live `Carry_Forward_Store` at C118: Dimond −3.94, Laurel −1.52, Brooklyn −1.23, San Antonio −1.01, fading ×0.85 a Cycle. Dimond's retail of 6.5 is about 9.8 less that residual.
- Designed carry, not a fault. Recorded because a hood reading low on retail may be reading an old chaos event, not its shops — whoever reads a low hood next should look at the carry first.

### G-EC92 — three old failures in the seed builder's test, 2026-12-01 [mechanical] [note]
- `node phase07-evening-media/buildContractSeeds.test.js`: 2c (texture below thresholds), 3b (cluster promoted major), 13c (a level seen 15 times is a count) fail on the tree as it stood before today's change to that file. Not read further; whoever opens the seed builder next owns them.

### G-EC93 — no printed piece marks anyone its subject; malformed usage rows, 2026-12-01 [mechanical] [note]
- Found building the pipeline.122 coverage watch. C117's staged filings name 117 people in their INTAKE: 59 `quoted-source`, 58 `mentioned`, 0 `subject`. `ROLE_TO_USAGE` (`scripts/cron-saturday-run.js`) turns `subject` into `featured`, so the person a piece is about earns `mentioned` or `quoted`, never `featured`. Live `Citizen_Media_Usage`: 20 `featured` rows of 1,512.
- Same sheet: about 35 rows carry a POPID in the UsageType column (POP-00576, POP-00034, POP-00790..00798 and others) — rows written with their columns shifted. Not touched.
- Builder 2026-12-01 on the subject credit (pipeline.123): "the simple answer is no . Someone being covered as a headline is already being covered a lot they don't need escalators". One citation per printed piece stays, whoever the piece is about; no subject weight, no judge-named subject. Not to be raised again. The shifted usage rows are still unread.

### G-EC94 — the floor puts one seat's same-title motion on twice in a week, 2026-12-01 [mechanical] [open → civic.51]
- `scripts/civicFloor.js:37, 66` (`planFloor`): `minted` is built from tracker rows only and never grows inside the moves loop. A seat that files the same mold proposal on Monday and on Thursday (two wakes, two `moveId`s) puts two items on the floor, each balloted and each minted. Off on live until `civicMotionsOn` = 1. Found by agy (pipeline.110 Task 11 reads review, finding 3.2), checked at the line.

### G-EC95 — the spend read looks in a folder that does not exist, 2026-12-01 [mechanical] [note]
- `scripts/civicSpendRead.js:18` reads `output/cron-civic/datawakes`; the weekday records are in `output/cron-civic/datawake`. `--date` prints "no weekday records" for every date. No cron runs it. Found by agy (same review, finding 2.1), checked.

### G-EC96 — the civic gate guard does not see a worktree, 2026-12-01 [mechanical] [open]
- `.claude/hooks/civic-gate-guard.sh` takes a file's path relative to /root/GodWorld and matches `^scripts/…`; a file edited in `.claude/worktrees/<name>/scripts/…` is `.claude/worktrees/…` relative, so the PreToolUse check never runs on it, and `--staged` reads main's index, not a worktree's. pipeline.110 Task 11 cut 1 was built in a worktree; its added lines were checked by hand against the guard's patterns (clean). Fix belongs to the guard's owner; not touched here.

### G-EC97 — the civic batch profile names only Gemini 3.7; CRC runs 3.8, 2026-12-04 [mechanical] [note]
- `scripts/cron-civic-run.js:2462` `BATCH_PROFILES` holds `google/gemini-3.7-flash` only; D6–D8 run `google/gemini-3.8-flash` (`scripts/civic-office-map.json`), so the batch hearing path takes no seat. Found by agy's infrastructure.21 read (`output/antigravity/2026-12-04-review-model-map-plan.md` F5). research-build.

### G-EC98 — the work reflection's 340-token cap cuts replies mid-sentence, 2026-12-04 [mechanical] [fixed 12-04, infrastructure.21]
- `scripts/cron-work-wake.js:446` `max_tokens: 340`, no finish-reason check. Live reflections on DeepSeek 0731 end mid-sentence ("And on San Antonio—it's climbing, not collapsing. The"); the V4.1 dry run of Varek did the same ("You can't"). The citizen wake fixed the same cap in pipeline.124 (260 → 400). research-build, infrastructure.21 dry run. Fixed 12-04 on the builder's word ("widen the cap on the reflections, allow them to get their message out"): 800, a log line on a length stop, and one naming the provider when a reply ends unfinished under the cap (a watch). Correction 12-04: the V4.1 dry runs that looked cut were whole — the reading command clipped the line; V4.1 did not truncate. The live 0731 endings stand (read uncut).

### G-EC99 — interview answers fail the format check on the field name, 2026-12-04 [mechanical] [fixed 12-04, infrastructure.21]
- 24 of 104 C115–C118 interview packets carry `contract-invalid: … answer must be quote|abstain` (23) or the 80-word cap: the model writes its words into `answer` instead of setting `answer` to "quote" and the words beside it. Tanya Cruz live C118: 4 of 4 lost — to the 80-word rule on correct envelopes, not the field slip (diagnosis 12-04). The field slip on V4.1 (dry run 12-04: 1 of 4, Paulson). Validator `newsroomInterviewContract.js`; prompt `citizenVoice.js` non-woke branch. research-build, infrastructure.21 dry run.

### G-EC101 — a fire that checkpoints and resumes writes its later life lines with no name or neighborhood, 2026-12-04 [mechanical] [fixed 12-05, LIVE stage 101 @236 → engine.95]
- pipeline.125 E1 bench, Leg A (`output/engine-sheet/2026-12-04-p125-review/bench/logs/compareA.out`, snaps `control-1` vs `cand-1`): the stage-99 control fire checkpointed at the commit boundary (`Phase10-Checkpoint`, 200 s elapsed) and resumed; the candidate fire did not. Both wrote the same 1,484 LifeHistory_Log rows — same POPID, tag, text, cycle — but 176 of the control's rows (new-row index 1050 → 1483, every tag family) carry a blank `Name` and 181 a blank `Neighborhood`; the candidate has 0. So the resumed half of a checkpointed fire drops the two columns. Live C118 did not checkpoint (208 s); a live fire that does would write its later life lines unnamed. engine-sheet, found 12-04 night; not pipeline.125's cut.
- Diagnosis 12-05 (Opus agent, read at the line): the executor fills blank Name / Neighborhood from `lifeHistoryWhoMap_` (`persistenceExecutor.js:54-67`, `:479`), which reads `ctx.ledger`; `resumeCore_` (`cycleCheckpoint.js:487-514`) runs the executor with no ledger and reloads it only after, and the payload carried no map. Fix: the payload carries the map, the resume hands it over (`48e8b4ff3`). **No live Cycle has checkpointed** (no checkpoint rows on live Engine_Errors; Engine_Run_Log C118 checkpointGen null; trip point 180 s at the gate with reserve 150; C112–C118 reached the gate at 95–169 s). The C107–C117 live blanks (129–187 Names a Cycle, spread through each Cycle) are the older writer gap engine.361 closed at stage 76 — C118 its first fire, 0 blanks. Historic rows stay (Rule 4). The 24 no-Cycle rows are wholly empty rows between youth lines (C107–C116, none since) — another cause, unidentified.

## LEG: /city-hall (G-R)

- G-R (AUTO): sanity-read FAIL-SCOPED — INIT-006, INIT-009, INIT-012, INIT-014, INIT-015 excluded from the write, rest applied — see output/cron-civic/gate_c118.json
- G-R (AUTO): clerk verdict fail — see clerk_audit_c118.json
- G-R (AUTO): 2 voice(s) pending this window: council_d3, council_d5
- C118 live (builder 2026-11-29: "as always fake works"): "bought a new A's jersey and still riding the high from last night's win" (POP-00040) — the shared MOOD fragment, true for the Oaks' W1, slotted into an A's line (agy had flagged it; left as a note). Fixed on live, builder's go: row 7 now $ASMOOD; ASMOOD fragments rows 1229–1232 (three neutral copies, the win line under asstreak>0). Read back. The C118 line stands (engine output).

### G-EC-p125a — the weekly UNDOCKED digest's usage label prints the desk key [mechanical] [open]
`phase07-evening-media/mediaRoomIntake.js:577-584` `describeUsageContext_` labels only desk `undocked` as "an UNDOCKED show segment"; the weekly digest's `undocked-digest` prints "a Bay Tribune undocked-digest desk piece" in a pilot's life record. Found by pipeline.125's review (F25); left out of its engine cut (agy B6). One-string fix in the next engine cut that touches phase07.

### G-EC-p125b — a pilot's in-game plan is lost when the runner cuts the night [mechanical] [open]
pipeline.125 review F4 (`output/engine-sheet/2026-12-04-p125-review/review.md`): 22 of 34 nights end at "Shutting down gracefully" — the runner SIGKILLs 15 s after SIGINT (`scripts/undockedEpisode.js:42`, `:239-243`), so the pilot's handoff note never saves; the brief promises "you pick up where you left off" (`undockedMissionBrief.js:65`). The ship carries over, the plan does not. Two nights a pilot a week (S2) doubles the exposure. Left out of the build (not a ruling's need).

### G-EC-p125c — standings.json counts nights that have not aired; the engine's board does not [mechanical] [open]
pipeline.125 review F7: `undockedStandings.js` (ranked board) sums every tab row; the engine loader counts TargetCycle ≤ cycle (`loadEventContentLedger.js`). A mid-week night that tips the lead → Nia, the wakes and the Saturday audit name one leader, the `$LEADER` life lines and the house line another. The C5 leader replay counts aired rows only; the ranked board still does not.

### G-EC-p125d — the nightly cast falls back to the August draw on a tab read failure [mechanical] [open]
pipeline.125 review F11: `cron-undocked-run.js` `loadCast` falls back to `output/spacemolt-show/draws/draw-1.json` (Aug 16) on any Undocked_Draw read failure — one Sheets hiccup flies an August pilot and mints credentials on demand. More pilots a night, more reads.

### G-EC-p125e — a returning pilot is briefed from their first draw [mechanical] [open]
pipeline.125 review F12: `ensureBrief` keeps a brief whose first-line marker matches; the C4 marker carries the dials (`/7 m= n= b=`), not the pilot's facts, so a re-drawn citizen with a new job or hood keeps the old brief after tonight's one /7 regeneration. Chance a week's cast of six holds a past pilot ≈ 21%. The fix point: add the pilot's facts to the marker (build plan N4).

### G-EC-p125f — a fire that lands mid-flight-run misses that run's nights [mechanical] [open]
pipeline.125 review F23: `cron-undocked-run.js` reads the cycle once at start; a fire landing mid-run pushes rows at TargetCycle = old + 1 after the engine read the tab — on the board, never in `S.undockedFeedEntries` (no lines, no settled bets). Two a night widens the run from ~25 to ~51 min (20:30 → ~21:22). Live fires run by day today.

### G-EC-p125f2 — a night re-read while a fire is running still misses its airing [mechanical] [recorded, left — builder 12-05]
pipeline.129 Task 5 (agent report, `output/engine-sheet/2026-12-05-p129/task5/`): the runner now re-reads cycleCount per pilot and airs a night whose fire landed mid-run at the next Cycle. A re-read inside a fire still returns the old Cycle: the engine reads Undocked_Feed at Phase 2 (`godWorldEngine2.js:685`) and writes cycleCount at Phase 10 — ~2–4 min in one execution; a checkpointed fire lands the counter in its resume (+60 s, no tab re-read); a failed resume holds it until reconciled. Node has no sheet signal of a fire in flight. Builder 2026-12-05: record it, leave it (fires run by day; the show runs 20:30–~21:22). The fix if it bites: an engine marker at Phase 2 (substrate, sandbox), its own row.

### G-EC-p125g — game points are front-loaded against returning guests [judgment] [ruled 12-05: leave it]
pipeline.125 review F20: game points come from achievements a captain earns once (a first dock, a first jump, ten systems); a newcomer's first night scores 15–20 on the cheap ones, a returning guest who already holds them scores less for the same night. Collides with the builder's "repeat guests" ruling. Put to the builder 12-05. **Ruled 2026-12-05: "1" — leave it** (a returning guest plays for the harder achievements; the board rewards firsts; the account carries). Closed.

### G-EC100 — the reporter-morning cap check counts reasoning as reply, 2026-12-04 [mechanical] [open]
`scripts/cron-desk-run.js:1564-1567` `angleCapHit` flags CAP HIT when `completion >= maxTokens`; OpenRouter's `completion_tokens` include reasoning tokens, so a reasoning seat model on the 4 no-seat-file mornings (`citizenVoice --seat-file`, `REPORTER_WAKE`) whose reply stopped on its own (`finish: stop`) reads as cut. The `finish === 'length'` half is right. Found by agy's infrastructure.21 Task 2 review (F3); not in that row's scope (W3). The 4 seats move to seat files in pipeline.126.

- G-EC102 (research-build 2026-12-05, seen at the lore-ingest re-validate): `notebooklmCanonSourcesValidate.js` fails on `excludedSourceIds contains unknown ID 086a5fa7-…` — the 00_AUDIO_DIRECTION_GUIDE source, which is no longer in the notebook after today's Saturday audio step (inventory has 0 guide sources). The policy keeps the old id; the strict audit throws. Not a gate: canon search reads the policy without the validator (`notebooklmCanonSearch.js:155`). Open: the audio step should drop the old id when it removes or re-uploads the guide. LOW.

### G-EC103 — the show record a pilot remembers cuts the night short, 2026-12-05 [mechanical] [open]
Found on pipeline.127's Task 3 read (grok C118 UNDOCKED scene). (a) `captainsLog` (`scripts/undockedShowRecord.js:153-160`) keeps the last windowed entry cut at 300 chars (`LOG_CAP`): Trevor Henderson's Wednesday (C118) ends "my pulse laser only reaches…", the drone and the lesson cut; this text feeds his page (`pageText`), his wake and his interview (`nightLine`). His C118 interview answered about Wednesday from Monday's mast, which his Monday log carries early. (b) `nightClauses` :121-122 says "got into five fights" with no outcome when kills and deaths are both 0 (the log: another pilot's drone took both kills). (c) Nia's working packet / angle / story files are one name per Cycle and rewritten each day; staged pieces keep a numbered copy, the interview behind a past piece survives only on the pilot's page. (d) the archive lists `captains_log.entries` newest first (index 0 = latest, e.g. C119 night 12-06: 0 handoff 02:50, 1 02:47, 2 02:39, 3 02:31), so `captainsLog`'s "last entry" is the night's FIRST entry, not its sign-off; on a one-entry night the same. Shared reader (pages, wakes, the world-view check) — not pipeline.127's build. Fix owner: a row at pickup.

- G-EC103 (research-build 2026-12-06, found by the pipeline.131 Cut 1 agent): G-EC86's 11-29 cleanup missed one cell — live Story_Seed_Deck row 711 (C118 seed 838d69b3, "Gridlock day") CitizenEvents still carries "Ellis Shaw — Added to Simulation_Ledger as Tier 3. Authored by the builder 2026-11-27 (engine.370): …". It reached Trevor Shimizu's C118 slice, angle, packet and asks (output/cron-compare/civic_c118_trevor-shimizu_*, transit_slice_c118.json, output/slices/c118/trevor-shimizu.md); 0 staged articles and 0 editions carry it. Fix proposed to the builder: strip the clause as 11-29 did ("Ellis Shaw — Added to Simulation_Ledger as Tier 3. founder and owner of SpeedyBurger, …"). The write was held for his go. HIGH (Rule 3).
- G-EC103 fixed on the builder's word (2026-12-06, "Clean the cell of the builder reference"): Story_Seed_Deck row 711 CitizenEvents, Ellis Shaw's part now his own C118 life line "Became the owner of SpeedyBurger — Downtown" (LifeHistory_Log); read back, no builder reference.
- G-EC102 (cont., research-build 2026-12-06): two policy ids gone from the live notebook removed from scripts/notebooklmCanonSources.json — 086a5fa7 (00_AUDIO_DIRECTION_GUIDE, excluded) and 0824ce7c (Lore: AUTOSAVE … deep-dive on hal, Y3C1, allowed). The strict validator then reports 67 inventory sources the policy never classified (ids: output/research-build/2026-12-05-grok-scene/notebook-unclassified-67.txt) — the builder's uploads: 2040–41 TrueSource files and data pages, deep dives, the C111 Civis journal, team pages. A canon-gate question for the builder, not classified here. Among them "marcus_osei_deep_dive.md" (word_doc): the lore piece the gate rejected 12-05 (old "City Council Member" title, C91 frame) is in the canon notebook by a direct upload.
