# /run-cycle Gap Log — Cycle 120

**Generated:** 2026-12-14T00:41:09.242Z
**Script:** `scripts/engineCycleAudit.js` (mechanical V1)
**Plan:** `docs/archive/plans/2026-05-03-run-cycle-gap-log-surface.md`

**Cycle headline metrics:** 1 HIGH / 5 MED / 3 LOW patterns flagged by engineAuditor; 0 improvements; 0 incoherence findings. Pattern types: stuck-initiative=6, math-imbalance=2, coverage-gap=1.

**Mechanical pass:** 38 entries (HIGH 0, MED 19, LOW 18). 4 V2-runtime classes appended below.

**Taxonomy** (9 classes): `phase-skip` `writeback-drift` `cohort-collision` `math-anomaly` `determinism-break` `phase-ordering` `silent-fail` `cross-cycle-debt` `header-drift`.

---

### G-EC1 — Domain "faith" produced 5 events this cycle with zero Tribune coverage last cycle [mechanical] [coverage-gap] [MED]

- **Source:** output/engine_audit_c120.json (pattern type=coverage-gap)
- **Diagnosis:** Sheet: `WorldEvents_V3_Ledger` • Fields: domain="faith", coverageDomain="faith", eventCount=5, priorCycleCoverage=0 • Mitigator: none (no-mitigator)
- **Status:** OPEN

### G-EC2 — Initiative "Dimond Revitalization Initiative" in phase "announced" for 6 cycles (6 cycles) [mechanical] [cross-cycle-debt] [MED]

- **Source:** output/engine_audit_c120.json (pattern type=stuck-initiative, cyclesInState=6)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 12 • Fields: InitiativeID="INIT-012", Name="Dimond Revitalization Initiative", Status="proposed", ImplementationPhase="announced" • Affected: init=INIT-012 / nbhd=Dimond
- **Status:** OPEN

### G-EC3 — updateTransitMetrics.js field 'Cycle' not on target 'Simulation_Ledger' (exists on Care_Justice_Census, Carry_Forward_Store, City_Treasury) [mechanical] [header-drift] [MED]

- **Source:** phase02-world-state/updateTransitMetrics.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Simulation_Ledger'; field 'Cycle' is absent from that sheet's headers but exists on: Care_Justice_Census, Carry_Forward_Store, City_Treasury. Either wrong sheet target, missing schema migration on 'Simulation_Ledger', or dead code path.
- **Status:** OPEN

### G-EC4 — updateTransitMetrics.js field 'Domain' not on target 'Simulation_Ledger' (exists on Edition_Coverage_Ratings, Story_Hook_Deck, Story_Seed_Deck) [mechanical] [header-drift] [MED]

- **Source:** phase02-world-state/updateTransitMetrics.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Simulation_Ledger'; field 'Domain' is absent from that sheet's headers but exists on: Edition_Coverage_Ratings, Story_Hook_Deck, Story_Seed_Deck. Either wrong sheet target, missing schema migration on 'Simulation_Ledger', or dead code path.
- **Status:** OPEN

### G-EC5 — updateTransitMetrics.js field 'Severity' not on target 'Simulation_Ledger' (exists on Engine_Errors, WorldEvents_Ledger, WorldEvents_V3_Ledger) [mechanical] [header-drift] [MED]

- **Source:** phase02-world-state/updateTransitMetrics.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Simulation_Ledger'; field 'Severity' is absent from that sheet's headers but exists on: Engine_Errors, WorldEvents_Ledger, WorldEvents_V3_Ledger. Either wrong sheet target, missing schema migration on 'Simulation_Ledger', or dead code path.
- **Status:** OPEN

### G-EC6 — civicInitiativeEngine.js references field-name 'Ballots' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/civicInitiativeEngine.js
- **Diagnosis:** Type 2. Writer touches Business_Ledger, Community_Programs, Civic_Office_Ledger, Initiative_Tracker, World_Config, Simulation_Ledger. 'Ballots' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC7 — civicInitiativeEngine.js references field-name 'Mold' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/civicInitiativeEngine.js
- **Diagnosis:** Type 2. Writer touches Business_Ledger, Community_Programs, Civic_Office_Ledger, Initiative_Tracker, World_Config, Simulation_Ledger. 'Mold' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC8 — generateMonthlyCivicSweep.js references field-name 'FullName' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/generateMonthlyCivicSweep.js
- **Diagnosis:** Type 2. Writer touches Simulation_Ledger, World_Population, Civic_Sweep_Report. 'FullName' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC9 — runYouthEngine.js case-mismatch (multi-sheet): 'PopID' vs live As_Player_Data:'POPID', As_Roster:'POPID', Bay_Tribune_Oakland:'POPID' [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/runYouthEngine.js
- **Diagnosis:** Type 2 (case mismatch, multi-sheet). Writer touches multiple sheets: Community_Programs, Generic_Citizens, Simulation_Ledger. Case-variant of 'PopID' exists on: As_Player_Data:'POPID', As_Roster:'POPID', Bay_Tribune_Oakland:'POPID'. `headers.indexOf` is case-sensitive — confirm which sheet the literal targets and whether the case is correct.
- **Status:** OPEN

### G-EC10 — runYouthEngine.js references field-name 'ID' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/runYouthEngine.js
- **Diagnosis:** Type 2. Writer touches Community_Programs, Generic_Citizens, Simulation_Ledger. 'ID' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC11 — updateCivicApprovalRatings.js references field-name 'FullName' not in any live header [mechanical] [header-drift] [MED]

- **Source:** phase05-citizens/updateCivicApprovalRatings.js
- **Diagnosis:** Type 2. Writer touches Civic_Office_Ledger, Initiative_Tracker, Reflection_Intake, Generic_Citizens, Simulation_Ledger. 'FullName' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC12 — bylineEngine.js references field-name 'BylineCandidate' not in any live header [mechanical] [header-drift] [MED]

- **Source:** utilities/bylineEngine.js
- **Diagnosis:** Type 2. Writer touches no detected sheet target. 'BylineCandidate' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC13 — citizenDerivation.js field 'Neighborhood' not on target 'Economic_Parameters' (exists on Advancement_Intake1, Business_Archive, Business_Intake) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'Neighborhood' is absent from that sheet's headers but exists on: Advancement_Intake1, Business_Archive, Business_Intake. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC14 — citizenDerivation.js field 'RoleType' not on target 'Economic_Parameters' (exists on Advancement_Intake1, Bay_Tribune_Oakland, Citizen_Archive) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'RoleType' is absent from that sheet's headers but exists on: Advancement_Intake1, Bay_Tribune_Oakland, Citizen_Archive. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC15 — citizenDerivation.js field 'EducationLevel' not on target 'Economic_Parameters' (exists on Citizen_Archive, Simulation_Ledger) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'EducationLevel' is absent from that sheet's headers but exists on: Citizen_Archive, Simulation_Ledger. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC16 — citizenDerivation.js field 'BirthYear' not on target 'Economic_Parameters' (exists on Advancement_Intake1, Citizen_Archive, Generic_Citizens) [mechanical] [header-drift] [MED]

- **Source:** utilities/citizenDerivation.js
- **Diagnosis:** Type 2 (target-sheet mismatch). Writer targets 'Economic_Parameters'; field 'BirthYear' is absent from that sheet's headers but exists on: Advancement_Intake1, Citizen_Archive, Generic_Citizens. Either wrong sheet target, missing schema migration on 'Economic_Parameters', or dead code path.
- **Status:** OPEN

### G-EC17 — ensureCrimeMetrics.js references field-name 'KindCarry' not in any live header [mechanical] [header-drift] [MED]

- **Source:** utilities/ensureCrimeMetrics.js
- **Diagnosis:** Type 2. Writer touches no detected sheet target. 'KindCarry' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC18 — ensureCrimeMetrics.js references field-name 'ReportedKindCarry' not in any live header [mechanical] [header-drift] [MED]

- **Source:** utilities/ensureCrimeMetrics.js
- **Diagnosis:** Type 2. Writer touches no detected sheet target. 'ReportedKindCarry' is absent from every sheet in SCHEMA_HEADERS. Defensive-fallback literal or dead code.
- **Status:** OPEN

### G-EC19 — Laurel: decay [Sentiment -0.270, RetailVitality -1.84] — Sentiment now -0.2 (21 of 22, city median 0.04); RetailVitality now 5.6 (22 of 22,  [mechanical] [math-anomaly] [MED]

- **Source:** output/engine_audit_c120.json (pattern type=math-imbalance)
- **Diagnosis:** Sheet: `Neighborhood_Map` • Rows: 4 • Fields: Neighborhood="Laurel", decaySignals=["Sentiment -0.270","RetailVitality -1.84"], standing={"Sentiment":{"current":-0.2,"rank":21,"of":22,"cityMedian":0.04},"RetailVitality":{"current":5.6,"rank":22,"of":22,"cityMedian":9.675}}, matchingActiveInitiatives=[] • Mitigator: none (no-mitigator) • Affected: nbhd=Laurel
- **Status:** OPEN

### G-EC20 — Initiative "Oakland Youth Apprenticeship Pipeline" in phase "stalled" for 3 cycles (3 cycles) [mechanical] [cross-cycle-debt] [LOW]

- **Source:** output/engine_audit_c120.json (pattern type=stuck-initiative, cyclesInState=3)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 7 • Fields: InitiativeID="INIT-007", Name="Oakland Youth Apprenticeship Pipeline", Status="passed", ImplementationPhase="stalled" • Affected: init=INIT-007 / nbhd=West Oakland,East Oakland,Fruitvale
- **Status:** OPEN

### G-EC21 — Initiative "Commercial Stabilization for Grand Lake" in phase "vote-scheduled" for 4 cycles (4 cycles) [mechanical] [cross-cycle-debt] [LOW]

- **Source:** output/engine_audit_c120.json (pattern type=stuck-initiative, cyclesInState=4)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 9 • Fields: InitiativeID="INIT-009", Name="Commercial Stabilization for Grand Lake", Status="passed", ImplementationPhase="vote-scheduled" • Affected: init=INIT-009 / nbhd=Grand Lake
- **Status:** OPEN

### G-EC22 — Initiative "Ivy Hill Revitalization Initiative" in phase "legislation-filed" for 3 cycles (3 cycles) [mechanical] [cross-cycle-debt] [LOW]

- **Source:** output/engine_audit_c120.json (pattern type=stuck-initiative, cyclesInState=3)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 11 • Fields: InitiativeID="INIT-011", Name="Ivy Hill Revitalization Initiative", Status="proposed", ImplementationPhase="legislation-filed" • Affected: init=INIT-011 / nbhd=Ivy Hill
- **Status:** OPEN

### G-EC23 — Initiative "Ivy Hill Community Support Initiative" in phase "vote-scheduled" for 4 cycles (4 cycles) [mechanical] [cross-cycle-debt] [LOW]

- **Source:** output/engine_audit_c120.json (pattern type=stuck-initiative, cyclesInState=4)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 14 • Fields: InitiativeID="INIT-014", Name="Ivy Hill Community Support Initiative", Status="proposed", ImplementationPhase="vote-scheduled" • Affected: init=INIT-014 / nbhd=Ivy Hill
- **Status:** OPEN

### G-EC24 — Initiative "Laurel Neighborhood Patch and Clean-Up" in phase "announced" for 4 cycles (4 cycles) [mechanical] [cross-cycle-debt] [LOW]

- **Source:** output/engine_audit_c120.json (pattern type=stuck-initiative, cyclesInState=4)
- **Diagnosis:** Sheet: `Initiative_Tracker` • Rows: 15 • Fields: InitiativeID="INIT-015", Name="Laurel Neighborhood Patch and Clean-Up", Status="proposed", ImplementationPhase="announced" • Mitigator: none (no-mitigator) • Affected: init=INIT-015 / nbhd=Laurel
- **Status:** OPEN

### G-EC25 — generationalEventsEngine.js defensive-fallback literal 'TierRole' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase04-events/generationalEventsEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'TierRole' which has no exact live-header match, but a nearby sibling literal 'RoleType' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC26 — bondEngine.js defensive-fallback literal 'NH' (sibling 'Neighborhood' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/bondEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'NH' which has no exact live-header match, but a nearby sibling literal 'Neighborhood' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC27 — citizenContextBuilder.js defensive-fallback literal 'OriginCity' (sibling 'OrginCity' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'OriginCity' which has no exact live-header match, but a nearby sibling literal 'OrginCity' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC28 — citizenContextBuilder.js defensive-fallback literal 'EngineCycle' (sibling 'Cycle' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'EngineCycle' which has no exact live-header match, but a nearby sibling literal 'Cycle' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC29 — citizenContextBuilder.js defensive-fallback literal 'UsageType' (sibling 'Name' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'UsageType' which has no exact live-header match, but a nearby sibling literal 'Name' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC30 — citizenContextBuilder.js defensive-fallback literal 'Context' (sibling 'Name' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/citizenContextBuilder.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'Context' which has no exact live-header match, but a nearby sibling literal 'Name' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC31 — crimeVictimEngine.js defensive-fallback literal 'Occupation' on 'Simulation_Ledger' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/crimeVictimEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling). Writer targets 'Simulation_Ledger'; 'Occupation' isn't on it, but a nearby sibling literal 'RoleType' exact-matches the live header. Acceptable noise.
- **Status:** OPEN

### G-EC32 — crimeVictimEngine.js defensive-fallback literal 'TierRole' on 'Simulation_Ledger' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/crimeVictimEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling). Writer targets 'Simulation_Ledger'; 'TierRole' isn't on it, but a nearby sibling literal 'RoleType' exact-matches the live header. Acceptable noise.
- **Status:** OPEN

### G-EC33 — runCareerEngine.js defensive-fallback literal 'TierRole' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/runCareerEngine.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'TierRole' which has no exact live-header match, but a nearby sibling literal 'RoleType' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC34 — updateCivicApprovalRatings.js defensive-fallback literal 'TierRole' (sibling 'RoleType' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase05-citizens/updateCivicApprovalRatings.js
- **Diagnosis:** Type 2 (defensive-fallback sibling, multi-sheet). Writer references 'TierRole' which has no exact live-header match, but a nearby sibling literal 'RoleType' exact-matches a live header on one of the writer's target sheets. Acceptable noise.
- **Status:** OPEN

### G-EC35 — cycleExportAutomation.js defensive-fallback literal 'Cycle' on 'World_Population' (sibling 'cycle' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase10-persistence/cycleExportAutomation.js
- **Diagnosis:** Type 2 (defensive-fallback sibling). Writer's literal 'Cycle' has a case-variant 'cycle' on 'World_Population', AND a nearby sibling literal 'cycle' exact-matches the live header. The fallback chain handles both cases — 'Cycle' is defensive, not silent-fail. Acceptable noise; no fix needed.
- **Status:** OPEN

### G-EC36 — cycleExportAutomation.js defensive-fallback literal 'AbsoluteCycle' on 'World_Population' (sibling 'cycle' matches) [mechanical] [header-drift] [LOW]

- **Source:** phase10-persistence/cycleExportAutomation.js
- **Diagnosis:** Type 2 (defensive-fallback sibling). Writer targets 'World_Population'; 'AbsoluteCycle' isn't on it, but a nearby sibling literal 'cycle' exact-matches the live header. Acceptable noise.
- **Status:** OPEN

### G-EC37 — West Oakland: decay [Sentiment -0.080, RetailVitality -1.67] — Sentiment now 0.32 (1 of 22, city median 0.04); RetailVitality now 14.03 (6 o [mechanical] [math-anomaly] [LOW]

- **Source:** output/engine_audit_c120.json (pattern type=math-imbalance)
- **Diagnosis:** Sheet: `Neighborhood_Map` • Rows: 5 • Fields: Neighborhood="West Oakland", decaySignals=["Sentiment -0.080","RetailVitality -1.67"], standing={"Sentiment":{"current":0.32,"rank":1,"of":22,"cityMedian":0.04},"RetailVitality":{"current":14.03,"rank":6,"of":22,"cityMedian":9.675}}, matchingActiveInitiatives=["INIT-001"] • Affected: init=INIT-001 / nbhd=West Oakland
- **Status:** OPEN

### G-EC38 — cohort-collision — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [cohort-collision] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

### G-EC39 — Prior cycle's gap log (C119) had 70 entries — manual review for repeats recommended [mechanical] [cross-cycle-debt] [INFO]

- **Diagnosis:** Cross-cycle pattern detection beyond stuck-initiative is judgment-layer work. Read output/production_log_run_cycle_c119_gaps.md OPEN entries and flag any that recur in this cycle's findings.
- **Status:** OPEN

### G-EC40 — phase-ordering — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [phase-ordering] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

### G-EC41 — phase-skip — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [phase-skip] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

### G-EC42 — silent-fail — V2-runtime (engine-run-log ingest path not yet built) [mechanical] [silent-fail] [INFO]

- **Diagnosis:** Detection requires Apps Script execution-log capture into the local repo. /run-cycle Step 3 currently runs engine in Google's cloud and does not persist execution logs locally. When that ingest path lands, this class becomes mechanically detectable.
- **Status:** V2-PENDING

<!-- end mechanical pass — judgment entries below this line are preserved across re-runs -->

## Judgment-layer entries (engine-sheet appends here)

*Coder voice: terse, mechanical, commit-message style. Tag each entry `[judgment]`. Use G-EC{N+} numbering continuing from the mechanical pass.*


### G-EC41 [judgment] 34 Incomes changed on the live ledger between the C119 close and the C120 fire, no written record — MED
- **What:** the C120 audit files 37 income anomalies. 3 are the fire's own (POP-00341 retirement 74,544 → 29,818; owner draws POP-01259 → 1,036,968, POP-01260 → 951,571). 34 carry an Income already on live at 17:47 CST, before the 18:28 fire (the engine.379 bench's sync); the C116–C119 audits and a 12-09 live copy carry the old figure. 26 did not move at the fire; 8 moved again at it (POP-00223, -00256, -00267, -00512, -00640, -00646, -00648, -00651).
- **Ruled 2026-12-13:** a ledger true-up made during the week; in the world, companies aligned pay scales on tax day. World event (engine review §Calls).
- **Open:** no DEPLOY_HISTORY / ROLLOUT "written to live" line names the write; Step 2.5 reads three tabs and not Simulation_Ledger, so a between-fire ledger write reaches the audit as an anomaly. The fire's own step on the eight is not attributed (generational wealth logged "Income: 3").

### G-EC42 [judgment] engine.370: Ellis Shaw's draw is right, no life line carries it — MED
- Income 95,896 → 1,036,968 at C120 (predicted about $1.04M). His three C120 life lines are everyday lines; none names the draw or the two stores. The read asked for one line naming both. Row re-dated C121.

### G-EC43 [judgment] Step 1 held on two things; both fixed before the fire — MED
- Pre-flight's mint-queue mirror did not know engine.402 (a GAME row with a paying roster row is placed by pay): Leo Valdez read as a hold. Fixed `364f0a7a5`.
- Carmen Mesa's two press-note rows (G-EC41 of C119): ruled 2026-12-13, built, benched two arms PASS, PROD stage 146 @281 at 18:11, fire 18:28. Live: two LifeHistory_Log lines under POP-00081, 0 Mesa rows on the queue, no Carmen Mesa on the ledger.

### G-EC44 [judgment] Pre-mortem report cut off on disk — LOW, fixed
- Through the runner's pipe, `process.exit()` dropped everything after the commit list (372 lines, no CRITICAL / RECOMMENDATION section); the exit code was right. Fixed (drain before exit); re-run: SAFE TO RUN, 0 critical. 389 engine-path commits since the C119 fire.

### G-EC45 [judgment] Week page failed its check on an archived citizen's line — LOW, fixed
- `missing-person "POP-00081"`: the two engine.379 lines sit under someone who left at C117; the page knew only ledger citizens and this Cycle's exits. Build and check now leave such lines off the page and report them (`AWAY n line(s)`). Step 5.57 re-run: PASS C120; phone run SMOKE PASS.

### G-EC46 [judgment] The spend unlock lapsed mid-chain — LOW
- The 60-minute unlock set before Step 1 ran out between Step 4 and Step 4.1 (the engine.379 build and bench sat inside it). The runner was blocked until it was set again; audit and briefs were already on disk, the summary and beat dump were not.

### G-EC47 [judgment] Seen, not built — LOW
- Hook deck C120: RENT_BURDEN_CRISIS ×4, DEBT_CRISIS ×1, DEBT_DEFAULT ×1. Bethany and Amber Ramone (POP-01263 / -01264, arrived C120, Lake Merritt) each drew a rent Friction line the week they arrived. For engine.403's reading.
- Leo Valdez POP-01265 minted with a blank HouseholdId.
- Texture: the grounding gate rewrote KONO and Uptown once; passed.
- Sports feed names with no citizen: Ty Jerome, Jae'Sean Tate, Ben Simmons.
- City hall: 8 initiatives carry a next action dated before C120.
- The archive sweep ran at this close for three rows (engine.405, engine.379, engine.402), so the ROLLOUT lint would pass.

### C120 reads (engine-sheet, 2026-12-13)
- engine.403 PASS, closed: hood rent lines 28 → 0, hood tint 0, QoL housing 0, 1 move worded up, HOUSING_DEMAND_HIGH ×5 ruled words. G-EC47: the Ramone rent lines are not the number — four one-member households formed for two on-ledger married couples (SpouseId unread by formCriteriaHouseholds_), 48,000 stand-in spouse, rent 4,644, no savings; new row on his word.
- engine.254: Phase10-CareJusticeCensus 6,693 ms (C119 5,220) — not flat; re-dated.
- engine.405 PASS: Engine_Errors 0 rows for C120; the 12 rows' FameScore C119 → C120: none lower (POP-00597 22→24, -00599 2→4, -00019 27→32, -00527 33→39, eight equal). Closed.
- engine.379 PASS: two "has left the city … press note logged" log lines; two lines under POP-00081; queue clear of Mesa. Closed.
- engine.402 PASS (research-build's row): Leo Valdez POP-01265, Tier 4, Lake Merritt, Income 28,500,000, NetWorth 1,457,800, line "Income 28500000 from As_Roster; placed in Lake Merritt by salary." Closed.
- engine.271 PASS: collectPropertyTax_ 131 households, 143 payers, 1,131,232 collected, 0 borrowed; City_Treasury PROPERTY-TAX 257,698,729, BUSINESS-TAX 98,141,911 (285 firms), COURT 321,916, three tickets. 15 TAX_DAY hooks.
- engine.95: unbroken, 166.4 s, the life-history trim ran (31.2 s), no checkpoint.
- engine.206: Oaks W1 (17-5), bar 5, no headline. A's 0 games.
- engine.301 / engine.287: 1 spike carried; no wave line; the citywide gate logs nothing.
- engine.319 / engine.320 / engine.351: mints Valdez (GAME) and Long Joshi POP-01266 (owner door, Clay Street Law Group, Downtown); no refusal; 0 rows waiting. No MEDIA mint.
- engine.339 / engine.359: 0 births.
- engine.349: POP-00170, -00198, -00210, -00231 still at base sociability 100.
- engine.370: G-EC42.
- engine.373: 14 wagers settled (sports 4 win / 5 loss on `120|Oaks|week|1|W`; UNDOCKED points 1 / 4), 30 placed, float 249,291. No bet life line found by text search; not conclusive.
- engine.290: crew POP-01212..01215 drew 8 lines; POP-01212 one Work line at BART Oakland Division (the shared shift line); none from the crew set.
- engine.381 PASS: 1 unit relocated; MIGRATION_WEEK hook "This week 1 moved: 1 to a richer neighborhood"; 0 errors.
- engine.380: 41 Work lines, employer named in the ones read; `check.js` reads the bench, not run on live.
- pipeline.115: 0 build words in 3,509 life lines (57 regex hits in-world: "bench", "session").
- pipeline.74: Tanya, Noah, P Slayer each have a C119 story in `output/cron-compare/`.
- governance.63: Edition_Coverage_Ratings C119 = HEALTH 3, COMMUNITY 1, SPORTS 1, GENERAL −5, CULTURE 1, all taken in; no FAITH row.
- engine.208: 150 Sports life lines; game-night fan lines 0.
- Not read at this close, re-dated C121: engine.201, engine.197, pipeline.125, civic.51 (the C120 hall has not run), research.30.
- research-build's rows, the fire's own numbers only (owner reads the rest): engine.377 one retirement, 43 Retired; engine.391 3 sighted, 57 scandal rolls, 0 hits; engine.392 7 unsighted fame rows moved (Marin Tao 16→15, viral→established, Iconic→Global); engine.387 evening saved, 120 last-night lines; engine.295 Oaks books profit −757,827; pipeline.133 census 264 rows, city sick 15,439, hosp 307; engine.404 416 visits, 3 named (POP-00596 earache, POP-00239 stomach bug, POP-00297 minor burn); engine.399 135 charges, 83 reported, clearance 0.34; engine.400 court 28 cleared, 321,916; engine.398 0 named of 0.36 expected; engine.395 15 chaos events, 5 businesses hit.

- 2026-12-14 (research-build, pipeline.135, from agy's plan review §5) — logs/citizen-tension-state.json has four writers (citizen-wake, citizenVoice, citizen-exchange, lib/personaProvider) that read-modify-write it with no shared lock; a write can be lost between them. Stored-question expiry differs by reader: the wake drops at 12 Cycles (`>= 12`), cron-desk-run keeps one more (`<= 12`, ~:729), personaProvider has none. Not in pipeline.135's scope.
- 2026-12-14 (research-build, pipeline.135, agy diff review #5) — Wake loaders that fail quietly and return empty: loadOwnPageReadback, readFeedBeats / loadOwnFeedLines, loadEditionSlice, loadFamily, loadBonds, loadHealthState, loadLifeArc, loadSportsSlice, loadBizOwners (lib/wakePerception.js, lib/citizenWakePrompt.js). A failed read changes which question a citizen is asked with no log line. Pre-existing; not in pipeline.135's scope.

- 2026-12-15 (research-build, infrastructure.21) — Rhea passed a draft that was tool-call markup (`<｜DSML｜ calls>`, an ask_worker call as text) with 0 flags: Rachel Torres, C120 18:15 write on DeepSeek V4.1, 90 words, then 97 on the send-back. It was flagged only by the 150-word thin floor, so the same output over the floor would stage. DeepSeek V4.1 also writes for Jax, Trevor, Marbury, Maria Keen and Angela Reyes; Jax's Wed 12-16 piece gets read for the same markup with the pipeline.114 read. Not built.
- 2026-12-15 (research-build, infrastructure.21) — Writer planning talk staged above the headline, delivered to Discord and upserted to canon: Angela Reyes (DeepSeek V4.1, civic C120) and Tamsin Pruitt (Inkling 2 Small, culture C120), both 12-15 18:15. Staged pieces since 12-01 with first-person talk before the first heading: 0 of 79 before the 12-14 model move, 2 of 5 after. No check held either piece. Built 2026-12-16: the writer cuts it before saving (model-map plan changelog); the two printed pieces left as they are.
- 2026-12-17 (engine-sheet, civic.55; corrected the same night) — Test files that fail the same way on main as on the civic.55 branch. Corrected: they do not predate civic.55 by much — a scoping read (git archive of d012acd1f^ vs d012acd1f) found 16 test files that pass at the parent and fail on d012acd1f (codedPoolDownSide, contentLedgerCompose, educationTextureSign, employerCondition, engine299Graded, engine409WorkLinesForWorkers, homeSocialLineSign, occupationDialTags, workLines, debtLean, engine393LineLibrary, hoodCrimeBandsBlank, fundDisbursement, gameNightMoments, unlivedFold, griefPeriod); maraM1 and educationLoop fail at the parent too. The list as first written: debtLean 81 pass / 7 fail, educationLoop 177 / 181, engine299Graded 16 / 3, engine393LineLibrary 40 / 1, hoodCrimeBandsBlank 16 / 1, maraM1 40 / 8 (tests 5, 6, 25, 29, 30, 31, 33, 46; test 25 stops before its ballot checks), fundDisbursement and gameNightMoments stop on an assertion. Not in civic.55's scope.
- 2026-12-17 (engine-sheet, civic.55) — main holds d012acd1f (00:12, about 25 engine files, "strip engine-fired feelings") that is not on PROD @295; PROD's applyInitiativeImplementationEffects.js lacks its one-line change. The civic.55 bench and deploy carry only civic.55's own diff; d012acd1f waits for its owner's bench.

## 2026-12-17 engine-sheet — two council suites fail the same on main and on civic.55 T4
- `scripts/cron-civic-tick.test.js`: 9 failing (acceptance 7 cutoff, callVoteSweep x4, renewSweep x3, engine.238 patrol close) — identical list on main and on branch c55-citywide.
- `scripts/maraM1.test.js`: 40 pass / 8 fail on both trees.
- Not caused by civic.55; owner unassigned — a ROLLOUT row on the owner's word.
- Resolved 2026-12-17 (engine.414): both suites pinned the pre-civic.52 order (1634fc31e moved the office week to closeWeek(K) = K and the verdict cutoff to 1h from chainStartedAt). Tests moved to the new order: tick 76/76, Mara 48/48; checks swapped one for one, none dropped.

## 2026-12-18 research-build — Tamsin Pruitt wrote Beverly Hayes's renewal letter twice
- Wed batch (run by hand 12-17 00:32, Inkling 2 Small): "The Letter on the Kitchen Table: Beverly Hayes Stayed" — graded A.
- Thu 12-17 18:15 cron (Inkling 2 Small): "The Letter on the Table" — the same person and the same letter, retold from scratch (not a follow-up; no new event).
- Both off C120 records. Whether the Lives seat should skip a citizen it profiled the day before is the builder's call; a ROLLOUT row only on his word.

## 2026-12-19 research-build — the Hayes move that did not happen
- The Lives record tells the reporter "moved into a place of their own" for any household row formed this Cycle with one listed member (scripts/buildLivesSlice.js:464). HH-0120-F004 (Beverly Hayes) and HH-0120-F005 (Robert Hayes) are HouseholdType `couple` with one member listed; six C120 rows have that shape. Both told the reporters they did not move.
- Four pieces in three days on the two of them (Tamsin Wed, Thu, Fri; Maria Fri), Farrah quoted Beverly Thu. Builder 2026-12-19: yes to reporters skipping someone just profiled. Not built yet.
- Fri 12-18 gate: Maria, Tamsin and Ines held by displacement-import, all on a quoted or reported citizen's words or the fund's own criterion. The gate's 12-14 rule (prose or quote) and the 12-16 ruling (a citizen, or a writer quoting one, may say it) disagree; his call.
