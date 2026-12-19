# GodWorld Engine Map

**What this is:** Every function the engine calls, in execution order. What file it lives in, what it does.

**Source:** `phase01-config/godWorldEngine2.js` v2.14 — two identical engine paths (live + dry-run/replay).

**Last verified:** 2026-10-23, S596 (engine-sheet — PROD @159 → @160 = stage 23: `culturalSightingBuckets_` fallback scoped to blank/unknown categories, Status column required; no function added. Prior: PROD @158 → @159 = stage 22. **Functions added:** `culturalSightingBuckets_(ctx)` (`phase07-evening-media/buildEveningFamous.js`, engine.297: Active Cultural_Ledger rows into the twelve sighting buckets, living linked citizens only); `classifyRole(role)` moved to file scope in `culturalLedger.js` unchanged. Previous stamp: 2026-10-22, S592 (engine-sheet — PROD @157 → @158 = stage 21. **Functions added:** `heritageLineBizCap_(livingN, tier)` + `heritageLastOpenedFromLife_(lifeText)` + `HERITAGE_BIZ_CITIZEN_CAP` / `HERITAGE_BIZ_COOLDOWN` (`phase05-citizens/generationalWealthEngine.js`, engine.308) — `updateHeritage_`'s business roll gates on the line cap, the citizen cap and the 12-Cycle clock (new Heritage_Ledger column `LastBizOpenedCycle`); `HERITAGE_BIZ_ROLL` drops `max`; STUB_MAP regenerated in `c88b5012`. Earlier same day: PROD @156 → @157 = stage 20. **Function added:** `sportsHireBars_(sector, role, tags)` + `SPORTS_SECTOR_RE_` / `SPORTS_PLAYER_ROLE_RE_` (`phase05-citizens/runCareerEngine.js`, engine.307) — the employer book and the rehire matcher's three lists bar a row tagged athlete or whose role reads as a player / coach at a sports org; `sectorCategory_` fields a sports Sector as Small Business; no phase-order change, no S fields added; STUB_MAP last regenerated in `60a055c6`. Earlier same day: PROD @155 → @156 = stage 19. **Function added:** `eventAttractBase_(S)` + `EVENT_ATTRACT_EVENT_WORDS` / `EVENT_ATTRACT_STORY_WORDS` (`phase08-v3-chicago/v3NeighborhoodWriter.js`, engine.310) — `saveV3NeighborhoodMap_` takes its EventAttractiveness base from it: every staged city event once, whole words for the rest. No phase-order change, no S fields added; STUB_MAP regenerated in `ffad3bf8`.)
**Prior (S502):** 2026-09-28, S502 (engine-sheet /session-end audit — PROD @120 = `8d605260` → @121 = `f7263611`. **Functions added:** carry seeds `seedCarriedCityDynamics_` / `seedCarriedRelocationFlow_` (loadPreviousEvening.js), `seedCarriedMediaEffects_` (mediaFeedbackEngine.js), savers `compactCityDynamicsCarrier_` / `compactRelocationFlow_` (finalizeCycleState.js); `relocationTransfer249_` (updateNeighborhoodDemographics.js, Phase 3); engine.262 treasury `readTreasuryLedger_` / `treasuryDraw_` / `treasuryMoney_` / `treasuryIsVotedProgram_` (applyInitiativeImplementationEffects.js, Phase 2 — City_Treasury tab); `stampLifeHistorySimClock_` (archiveLifeHistory.js, Phase 11); `isWallClockStamp_` (persistenceExecutor.js). No phase calls added or removed.)
**Prior (S483):** 2026-09-21, S483 (engine-sheet /session-end audit — PROD @111→@116 = `78eb6935`, version 103. **Phase call added:** `Phase2-CivicStageCohort` → `freezeCivicStageCohort_(ctx)` in both entry points, immediately before `Phase2-InitiativeEffects` (read-only; freezes last Cycle's committed hood-metric rows for the Delivering gate; no read while every Stage is blank). **Functions added**, all in `phase05-citizens/civicInitiativeEngine.js`: `civicStageBaselineFrom_`, `civicDeliveryEdge_`, `civicDeliveryHoldStep_`, `civicStallClock_`, `civicReviveDecision_` (text-identical mirrors of the lib's `stageBaselineFrom` / `deliveryEdge` / `deliveryHoldStep` / `stallClock` / `reviveDecision`, parity-tested), `freezeCivicStageCohort_`, `civicStageCohortFor_`, `getCivicDeliverDials_`, `getCivicStallDials_`, `civicStageHoldRead_`, `applyCivicStageBaseline_`, `applyCivicDeliveryStep_`, `applyCivicStallEntry_`, `applyCivicRevival_`, `applyCivicStageMove_` (the former `applyCivicStageStep_` body); `applyCivicStageStep_` is now the orchestrator (revival → move → baseline → delivery → stall). `civicFirstDeliveredCycle_` in `updateCivicApprovalRatings.js`. **Changed:** `classifyInitiativeMotion_` takes a fifth `staged` argument (staged rows are `sitting`, never `silence`); both `applyEngineClockHold_` call sites and the v1.9 reschedule are gated on a blank Stage; T7 in `applyInitiativeImplementationEffects_` yields on any staged row; `INITIATIVE_STAGE_COLUMNS_` is seven (`StageHold`). Seeds: `civicDeliverRegressShare` 0.5, `civicStageUntendedStallCycles` 12, `civicDeliverMargin_health` 0.10.)
**Prior (S820):** 2026-12-08, S820 (engine-sheet /session-end audit — PROD @240→@242 = stages 105–107, engine.369 Cuts 1–3. **Functions added:** `applyRetirementLife_`, `pensionShareFor_` (`generationalEventsEngine.js`), `ensureEngine369Config_` (`engine94SheetContract.js`, wired in `runWorldCycleLocked_`), `mintedRetireeIncome_`, `mintedRetireeTitle_` (`bondEngine.js`). Column added: Simulation_Ledger/Citizen_Archive `FormerEmployerBizId`. `deriveLifeState_` takes `careerStage`.)
**Prior (S481):** 2026-09-21, S481 (engine-sheet /session-end audit — PROD @110→@111 = `f78561d0`, version 98. **Functions added**, both in `phase02-world-state/applyInitiativeImplementationEffects.js`, civic.38 Task 4 upkeep: `civicTendFactor_(t)` (text-identical mirror of `lib/initiativePhaseContract.js` `tendFactor`, parity-tested over 675 inputs — a Standing/Delivering row pays phase intensity x a tend factor: full through `civicTendGraceCycles` after the later of `LastWorkCycle` / `LastStageChangeCycle`, then linear decay to `civicTendFloor`; returns `{factor, untended, reference}`) + `getCivicTendDials_(ctx)` (lazy, fail-loud, cached on `ctx._civicTendDials`; read only when a staged row with positive intensity exists). **Changed:** `applyInitiativeImplementationEffects_` reads three more tracker columns (`Stage`, `LastWorkCycle`, `LastStageChangeCycle`), scales positive intensity by the factor before every consumer, publishes `tend` on each `S.initiativeImplementationEffects.transit` entry; `initiativeTransitEffects_` (`updateTransitMetrics.js`) scales the open-phase station lift by `tend` and tags the slip, construction unchanged. Three `civicTend*` seeds + `civicDeliverMargin_health` in `ENGINE213_CONFIG_SEEDS`. No new `S.` field, no new write path, no tab change. STUB maps regenerated in `f78561d0`.)
**Prior (S480):** 2026-09-21, S480 (engine-sheet /session-end audit — PROD @108→@110 = `9da4d5cc`. **Functions added**, all in `phase05-citizens/civicInitiativeEngine.js` unless noted, civic.38 Task 4: `missingInitiativeStageColumns_(header)` + `ensureInitiativeStageColumns_(sheet, header)` (six stage columns self-arm on the cycle path, called from `runCivicInitiativeEngine_` before the header is indexed; schema-setup + own-tab carve-out); `civicStageRequirementWith_(catalogByDomain, input)` + `civicStageRequirement_(input)` (text-identical mirror of `lib/initiativePhaseContract.js` `stageRequirementWith`, pinned by the stage parity block in `lib/initiativePhaseContract.test.js`); `civicStageStep_(st)` (pure: Proposed → Funded on a signed pass or override, Funded → Standing on the work gate) + `applyCivicStageStep_(ctx, row, ix, cycle)` (three call sites in `runCivicInitiativeEngine_`; writes phase `operational` and `S.initiativeEnginePhaseMoves`); `initiativePrevPhaseFor_(prevPhases, enginePhaseMoves, initKey)` in `phase02-world-state/applyInitiativeImplementationEffects.js` (the Phase-2 transition detector reads the phase an engine-moved row LEFT). **Constants added:** `INITIATIVE_STAGE_COLUMNS_`, `CIVIC_STAGE_CATALOG_`, `CIVIC_STANDING_PHASE_`. **Carry added:** `previousCycleState.initiativeEnginePhaseMoves` (`finalizeCycleState.js`). **Config seeded** in `ENGINE213_CONFIG_SEEDS`: `civicStageStallCycles`, `civicDeliverMargin`, `civicDeliverMargin_health`, `civicDeliverHoldCycles`. No phase added, removed or reordered; nothing renamed or removed.)
**Prior (S471):** 2026-09-20, S471 (engine-sheet /session-end audit — PROD @101→@102 = `e1ef6465`. **Functions added:** `isActiveShock_(flag)` (`applyShockMonitor.js`, engine.187 part 3 — the one predicate for "is the city IN a shock right now": `shock-flag`/`shock-fading`/`shock-chronic` true, `shock-resolved` FALSE. Four readers had tested `flag && flag !== 'none'` and so read the one-cycle all-clear as an active emergency; callers now are `storyHook.js`, `applyStorySeeds.js`, `mediaFeedbackEngine.js`, `applyCycleWeight.js`, `applyCivicLoadIndicator.js`). **Global added:** `ENGINE187_DIAG` (`applyShockMonitor.js`, part 4b — ENGINE59/61/95 diag-emit idiom; `utilities/webTrigger.js` emits it as `out.diag187`, carrying the fired reasons plus every number the monitor read. shockReasons lives only in memory and the packet's SHOCK CONTEXT section is trimmed by S328 `KEEP_SECTIONS`, so three sessions had reverse-engineered the cause). **Changed, no signature change:** `applyShockMonitor_` lost its two classifier restatements (`civicLoad === 'load-strain'`, `patternFlag === 'strain-trend'`) AND the `civicLoadScore >= 15` term — no civic-load term remains; chaos saturation, medium-severity wave and migration surge are now relative to the city's own volume/mix/population (`chaosRef`, 60% mix share, `population × 0.005`); generic `coverageIntensity === 'saturated'` cut, `crisisSaturation >= 0.8` kept. `applyCivicLoadIndicator_` severity cap 12→8, volume term is a surge vs `previousCycleState.chaosCount`, self-feeding strain/shock terms removed. `applyPatternDetection_` strain-trend needs a RUN of 2 or a window majority. `v3NeighborhoodWriter` reads hood canon (`hoodProfileFromCanon_`, `HOOD_CHARACTER_MODS`, `hoodBusinessFactor_`); `updateCrimeMetrics` gained `applyHoodLifeQuality_` (QoL composite + `safetyIndex` + `qolParts`). engine.240 cut the last hood-literal lists across ripples/media/world-events/seeds/city-events/crowd-map/venues. **No phase-order change. No S fields added** (`qolParts`/`safetyIndex` ride `S.crimeMetrics.context.byHood`; `S.hoodBusinessMomentum` added at engine.242b). STUB_MAP regenerated: 184 files / 1433 functions / 353 `S.*` / 57 sheets. PROD @102 = live = repo `e1ef6465`; bench SANDBOX 0908 @70 = `54165d22` at C111.) Previous: 2026-09-16, S466 (engine-sheet /session-end audit — engine.202 Task 1 landed in repo, NOT deployed: **NEW FILE** `utilities/sportsWeekRecord.js` (`parseSportsWeekRecord_`, `sportsWeekForEntry_`, `sportsWeeklyResult_` — pure, dual-runtime, clasp-pushed); **changed:** `readOaklandFeedEntries_` carries `entry.weekRecord` when a `WeekRecord` header exists (none on PROD yet → inert) and rejects a bad cell per ROW into Engine_Errors (`Phase2-SportsSeason:WeekRecord`), never throwing — a throw there left every `S.sports*` field unset for 64 readers; `normalizeOaklandFeedTeam_` treats NBA/Warriors as RETIRED pre-Oaks labels → `''` (Mike ruling 2026-09-16; 8 live rows C84–C92 are real-NBA canon), the `strict` arg from the first cut is gone; `casinoParseSports_` consults the weekly summary first, legacy first-parseable-Streak path unchanged; Node `franchiseAliases` matches identity only. No phase-order change, no S fields added (a phantom `S.sports` minted from a block comment was reverted — engine.234, second instance). STUB_MAP 184 files / 1410 functions / 352 `S.*`. PROD stays @96 = `0a8013fc`; bench @52 = `44cf056f` at C114.) Previous: 2026-09-16, S465 (engine-sheet /session-end audit — engine.210, `44cf056f`: **no functions added, removed or renamed.** **Phase order changed:** `Phase2-SportsSeason` now runs BEFORE `Phase2-SeasonalWeights` in BOTH Cycle entry paths (`godWorldEngine2.js:288-289`, `:2037-2038`) — the Phase-2 step table above is reordered to match. **Changed:** `applySeasonalWeights_` admits the recorded feed phase when `S.sportsSource === 'oakland-feed'`, alongside the pre-existing `S.sportsAtmosphereEnabled` override; every coefficient unchanged. Before this the gate read `S.sportsSeason` one phase too early, so it was always undefined and no sports multiplier in that file had ever fired. **New S read:** `S.sportsSource` by `applySeasonalWeights_` (its only other readers stay `worldEventsEngine_` + `applyShockMonitor_`). `S.seasonal` still has exactly ONE engine reader, `worldEventsEngine.js:60` — that is the whole blast radius. STUB_MAP regenerated; the same pass cleared 5 FALSE edges on `applySportsSeason.js::findColumnIndex_` that came from the file's trailing docstring (engine.234 — `stubEngine.js` scans a closing block comment as the last function's body). Consequence: `S.sportsFeedSeasonType` now correctly shows ZERO readers. PROD stays @96 = repo `0a8013fc`; bench SANDBOX 0908 @52 = `44cf056f` at C114.) Previous: 2026-09-15, S463 (engine-sheet /session-end audit — PROD @93→@96: **functions added:** `driftNeighborhoodEducation_`, `schoolDriftMedian_`, `schoolDriftConfig_` (`updateNeighborhoodDemographics.js`, engine.192 — the five education columns drift at Phase3-NeighborhoodDemo off causes relative to the city median; `getNeighborhoodDemographics_` carries them as `.education`, `batchUpdateNeighborhoodDemographics_` persists them), `ensureEngine192Config_` + `ENGINE192_CONFIG_SEEDS` (`engine94SheetContract.js`, 4 `school*` keys), `onDesk_` (`rosterLookup.js`, engine.232 — `suggestStoryAngle_` gains a 5th `deskKeys` arg); **nested in `storyHookEngine_`:** `DOMAIN_DESKS_` / `deskEntry_` (one desk table mirroring buildDeskPackets DOMAIN_TO_DESKS; the old `deskMap` and its phantom desks are gone), `matchJournalist_` (the one match path for makeHook and the Phase-5 carry-over: desk-scoped scorer, domain seat before hookType signal, in-Cycle usage tally + 25% cap, least-used-on-desk fallback), `hookUsage_` / `hookNamed_`; **changed:** the carry-over normalises hookId / suggestedDesks / journalist / cycle and never copies hookType into Domain (engine.231); 20 Phase-5/7 hook producers carry `domain` at the source; the world-event loop hooks 'high' severity (engine.190); closures are BUSINESS + one `recordRipple_`; `runConductEngine_` pushes CITIZEN_TRANSGRESSION (engine.233); `checkSchoolQuality_` fires on a crossing; `applyInitiativeImplementationEffects_` education effects carry `schoolQuality`. **S fields:** `S.schoolDrift` (Phase 3 → Phase 5). STUB_MAP regenerated (183 files / 1407 functions / 352 `S.*`). PROD @96 = live = repo `0a8013fc`; bench SANDBOX 0908 @51 at C113.) Previous: 2026-09-06, S428 (engine-sheet /session-end audit — engine.119 PROD @59/@60 + engine.90 Commits 1–5 + 9 on the bench (@62, C108–C110): **NEW FILES** `utilities/popIdAllocator.js` (`nextPopIdLocked_`, `persistPopIdHighWater_`, `popIdNext_`, `popIdActiveMax_`, `popIdFormat_`; step **10-PopIdHighWater** before CommitLedger at both entry points), `utilities/archiveCitizenExits.js` (`archiveCitizenExits_` @ **11-CitizenArchive** after BusinessArchive, `citizenArchiveCandidates_`, `citizenArchiveRow_`, `citizenArchiveHeaders_`, `restoreCitizenPlan_`, `CITIZEN_ARCHIVE_META_HEADERS`, `CITIZEN_ARCHIVE_DIAG`), `utilities/resolveCitizen.js` (`resolveCitizen_` pure core; Node half `lib/resolveCitizen.js`); **engine.119:** `requireTab_` (`utilityFunctions.js` — the cycle never creates a tab; 33 sites), `appendRowWithRetry_` (`persistenceExecutor.js`), `saveCarryForwardBlob_` / `loadCarryForwardBlob_` / `carryForwardCycleId_` / `CARRY_FORWARD_RING` / `CARRY_FORWARD_DIAG` (`loadPreviousEvening.js` — cycle-stamped blobs, 3-slot `Carry_Forward_Store` ring, self-ghost guard; fire JSON `carryForward`); **removed:** `getMaxPopId_` (0 callers), `nextChallengerPopId_`, the `ctx._maxPopN` / `popCounter` / `maxPop` / `++maxN` local mints (six sites → `nextPopIdLocked_`); **config:** `ctx.config.popIdHighWater`, `citizenArchiveEnabled`, `citizenArchiveTabLive`; **tabs:** `Citizen_Archive` (62 cols; bench only until the builder's live ensure). PROD @60 = live (engine.90 NOT yet on live); bench @62 at C110. Previous: 2026-09-05, S427 (engine.148 P3 landed, PROD @57/@58: `canonNeighborhoodLoader.js` gained `parseSceneTags_`, `getHoodCharacter_`, `getHoodScenes_`, `hoodSceneWeight_`, `hoodsWithScene_`, `hoodNamesWithScene_`, `hoodTexturePool_` (reads `EmployerCharacter` + new `Scenes` col AI into `S.canonHoods.character` / `.scenes`); the seven texture engines (`runNeighborhoodEngine`, `runCareerEngine`, `runEducationEngine`, `runHouseholdEngine`, `runAsUniversePipeline`, `runCivicRoleEngine`, `generateCitizensEvents`) hoist `*_BY_CHARACTER_` (17 label pools) + `*_BESPOKE_` (the twelve) file-scope tables and draw through `hoodTexturePool_`; `genericEvents` and the venue string defaults removed; `bondEngine` `ARTS_DISTRICT_NEIGHBORHOODS`/`FESTIVAL_NEIGHBORHOODS` and `cityEveningSystems` `HOLIDAY_CROWD` removed for Scenes lookups; `processAdvancementIntake_` folds an authored hood via `resolveHoodOrChild_` and throws off-map. Previous: S425 — engine.148 P1/P1c/P2 landed: `canonNeighborhoodLoader.js` gained headcount/deficit/weather-zone/adjacency/attention accessors, `engine94SheetContract.js` `ensureEngine148Config_`, 5-GenericCitizens row un-struck (it was never disabled on the cycle path); previous: 2026-09-04, S416 (engine-sheet /session-end audit — **NEW FILE** `phase05-citizens/maneuverEngine.js` (engine.157, bloodline cut 9): `runManeuverEngine_` @ **Phase5-Maneuver** (after `Phase5-BusinessDynamics`, before `Phase5-Career`, both entry points), plus `maneuverConfig_`, `maneuverParseDial_`, `maneuverDials_`, `maneuverAmbition_`, `maneuverGoal_`, `maneuverTierBars_`, `maneuverLineNearBar_`, `maneuverPosture_`, `maneuverGoalPhrase_`, `maneuverLine_`, `maneuverStamp_`, `maneuverHouseholds_`, `maneuverLines_`, and the read surface `maneuverPostureOf_` / `maneuverFactor_` / `maneuverWillingCrossField_` + `MANEUVER_CONFIG_KEYS`, `MANEUVER_TIER_BARS_FALLBACK`. **functions added elsewhere:** `ensureEngine157Config_` + `ENGINE157_CONFIG_SEEDS` (6 keys) and `ensureEngine161Config_` + `ENGINE161_CONFIG_SEEDS` (`relocationMaxShare`) in `engine94SheetContract.js`; `relocationCap_` in `migrationTrackingEngine.js` (engine.161 — the per-cycle move ceiling is a share of the movable units, replacing the flat `MAX_UNITS_PER_CYCLE: 2`). **changed:** `casinoStake_` takes a posture and widens the climb band (and `casinoDrive_` now reads `base.drive` — `current` was never persisted); `formCriteriaHouseholds_` solo door × the establish-goal factor; `trackHomeOwnership_` roll × the head's home-goal factor and reads `HeadOfHousehold`; `applyOwnerDraw_` routes heritage treatment through the active-line map (`heritageTierByPop_`) instead of `LineageId` alone — the engine.156 dormancy seam; `updateMigrationIntent_` reads the household rent burden beside the risk score (`RENT_BURDEN_CRISIS`/`WARNING`) and `assessDisplacementRisk_` stashes it on `ctx._unitBurden`; `processRelocations_` uses `relocationCap_` and applies the maneuver factor to the MISFIT lane only; `matchUnemployedToOpenings_` may fill a zero-same-field window with a willing climber; `deserialize_`/`serializeDialState_` pass an additive `maneuver` field through the Phase-9 fold. **S fields:** `S.maneuver` (`byPop`/`counts`/`byGoal`). **Simulation_Ledger:** `DialState` gains an additive `maneuver: {p,g,a,c}` (chaosExposure pattern, no new column). PROD @45 = live; bench SANDBOX 0831 @39 at C111. Prior S415 audit — (engine-sheet /session-end audit — **functions added:** `heritageStanding_` (`generationalWealthEngine.js`, engine.156 — the one standing formula: 10×log10(NetWorth/$1M) + gens + civic + fame + 4×businesses + 2×homes − 5×scandal); **changed:** `updateHeritage_` — `HeritageScore` is STANDING (recomputed, can fall; the lifetime counter is retired), `HERITAGE_TIERS` 0/30/50/70, tenure (`TenureCycles`/`TierTenure`/`PeakTier`), dormancy (`EmptyCycles` ≥ 4 or `LowCycles` ≥ 52 for an ever-Established line → `Status` dormant + blank tier) and revival by any door for the line's own members; one `Business_Ledger` read per cycle (active BIZ_ID set + `Key_Personnel` ownership via `parseKeyPersonnelOwners_`/`resolveOwnerRow_`) replaces the roll's lazy read; reads `Civic_Office_Ledger` `PopId`/`Status` for scandal; hooks `HERITAGE_FALL`/`HERITAGE_DORMANT`/`HERITAGE_REVIVED`; `ensureHeritageSchema_` appends missing `HERITAGE_HEADERS` columns to an existing tab (schema-setup carve-out, now in `SHEETS_MANIFEST` §9); `heritageTierByPop_` skips dormant rows; **constants added:** `HERITAGE_EMPTY_CYCLES`, `HERITAGE_LOW_STANDING`, `HERITAGE_LOW_CYCLES`; **S fields:** `S.heritage` gains `demoted`, `dormant`, `revived`, `demotedLines`, `dormantLines`, `revivedLines`; **tabs:** `Heritage_Ledger` 16 → 23 columns (self-arm at the first fire). PROD @43 = live; bench SANDBOX 0831 @37 at C127. Prior S414 audit — **functions added:** `hoodRentFromIncome_` (`loadNeighborhoodState.js`, engine.160 — the one hood rent rule: `hoodRentShare` × `MedianIncome` / 12), `ensureEngine160Config_` + `ENGINE160_CONFIG_SEEDS` (`engine94SheetContract.js`); **changed:** `estimateRent_(hood, ctx)` reads `S.neighborhoodState[hood].medianRent` and throws off-ledger (the 12-hood table is gone), `medianRent` is DERIVED at Phase 2 not read from the cell, `neighborhoodTrajectoryEngine` renders the `MedianRent` cell (`'canon rent render'`) instead of drifting it; **removed:** `HOME_PRICES_BY_NEIGHBORHOOD`, `TRAJECTORY_DRIFT.RENT_GROWTH/RENT_DECAY/RENT_PRESSURE_KICKER`, the three `: 1700` guards. Prior S413 audit — **functions added:** `tierPayFactor_` + `TIER_PAY` (`processAdvancementIntake.js`, engine.151 — Tier pays); `tierPayOf_`, `promotionWait_` (`runCareerEngine.js`, engine.151 — `promotionOrder_` takes `iTier, cycle`, `hireIncomeBand_` takes `tier`; the engine.96 Task 6 fold of `S.businessDeclines` into `careerSignals.businessDeltas`); `courtshipTierBoost_`, `bondWealthTerm_`, `bondProsperityTerm_`, `bondSpouseQuality_`, `spouseNetWorthFor_`, `hoodEducationFreq_` (`bondEngine.js`, engine.151/.154 — the romance gate resolves POPID→name, the door had been welded shut since S325); `homeBuyChance_`, `netWorthForBand_` + `WEALTH_BAND_FLOORS`, `parseKeyPersonnelOwners_`, `ownerNameKey_`, `resolveOwnerRow_`, `businessProfit_`, `applyOwnerDraw_` (`generationalWealthEngine.js`, engine.151/.154/.96 T10 — Step 1.7 the owner's draw; Door C in `updateHeritage_` at $50M / owned / no Tier; the heritage business roll reads `heritageBusinessField_`/`heritageBusinessBirth_` and `HERITAGE_BIZ_SECTORS` is retired); NEW FILE `applyBusinessDynamics.js` (engine.96 Tasks 5–7, 11): `applyBusinessDynamics_` @ **Phase5-BusinessDynamics** (before Career), `archiveClosedBusinesses_` @ **Phase11-BusinessArchive** (after MediaIntake; §9 carve-out), `bizDriftOne_`, `bizDynamicsConfig_`, `bizMayorApproval_`, `bizSectorClass_`, `bizParseGrowth_`, `bizParseRevenue_`, `bizClamp_`, `bizRowFields_`, `bizHoodMix_`, `heritageBusinessField_`, `heritageBusinessBirth_` + `BIZ_CLASS_MINT`, `BIZ_FIELD_BIRTH`, `BIZ_ARCHIVE_HEADERS`, `BIZ_DYNAMICS_REQUIRED_KEYS`; `ensureEngine96Config_` + `ENGINE96_CONFIG_SEEDS` (28 World_Config keys, self-arm at open — `engine94SheetContract.js`); **S fields added:** `S.businessDynamicsState` (carried as `previousCycleState.businessDynamics`), `S.businessDeclines`, `S.businessClosures`; **tabs:** `Business_Archive` (lazy, Phase-10 ensure intent at the first closure). PROD @40 = live; bench SANDBOX 0831 @33 at C117. Prior stamp S412 kept in git.)
**Prior (S881):** 2026-12-18 (engine-sheet — **functions added:** `youthPoolFor_`, `youthTypeForAge_` (`runYouthEngine.js`, engine.413 Leg 3 Part A); `pickYouthEvent_` takes a fifth argument `ageStepsOn`; table `YOUTH_LINE_MIN_AGE`; PROD @308 stage 173; STUB_MAP regenerated). **Prior (S411):** 2026-09-02, S411 (engine-sheet /session-end audit — **functions added:** `settleField_`, `settleYouthCounts_`, `settleFieldClause_`, `isSettleField_`, `skillTagField_`, `tagsMatchCategory_`, `roleFieldOf_`, `setCurrentField_` (`educationCareerEngine.js`, engine.144 loops 1+2 / engine.145 / engine.146); `tagsInCategory_` (`runCareerEngine.js`); `youthStage_`, `youthTypeCalendarMult_`, `selectYouthEventType_`, `pickYouthEvent_`, `generateYouthOutcome_`, `assignSchoolForYouth_` (`runYouthEngine.js`, engine.144 loop 4 — the S357-missing helpers rebuilt); **S fields added:** `S.minorsSkippedTexture`, `S.youthTexture`; **behavior:** `generateCitizensEvents_` steps aside for minors, `trackHomeOwnership_` [Home] line adults-only, `buildSettleBizPool_` returns byHood/cityWide/catById, `getNamedYouth_` reads `S.simYear`; **PROD @21** = @16 + engine.144 loops 1–4 + engine.145 + engine.146; STUB_MAP regenerated (186 files / 1236 functions / 346 S.* fields)). **Prior:** S410 (engine-sheet /session-end audit — **functions added:** `applyEngineClockHold_` (`civicInitiativeEngine.js`, G-PF33 v2.1: the hold body shared by the signed-row skip and the main seam), `credentialRank_` (`educationCareerEngine.js`, engine.144 ordinal over the live vocab), `credentialRankOf_` / `promotionOrder_` / `hireIncomeBand_` / `hireSlotOrder_` (`runCareerEngine.js`, engine.144 E2/E3 sort keys); **removed:** none; no phase-dispatch change. STUB_MAP regenerated S410 (186 files / 1232 functions / 344 `S.*` fields). Everything LIVE at PROD @16, pull-back byte-verified; `Casino_Ledger` armed on live so `processCasinoLedger_` is no longer a no-op. Prior: 2026-09-01, S409 (**functions added:** `schoolStageForAge_`, `canonicalEducationWrite_`, `deriveMinorEducationStage_` (`educationCareerEngine.js`, engine.143; Step 1b of `processEducationCareer_` v2.2) and `graduationCredential_` (`generationalEventsEngine.js`, the `[Graduation]` credential writer); **removed:** `writeCycleWeightToDigest_` (`applyCycleWeight.js`, dead direct writer, G-PF31); `runCyclePhases_` gained `Phase7-StorylineWeaving` + `Phase9-DigestSummary` so dry-run/replay match production (G-PF30); `engineClockHold_` clear-branch fix (G-PF33 amendment 3). STUB_MAP regenerated S409 (186 files / 1222 functions / 344 `S.*` fields, reverse map no longer counts `===` as a write). Everything LIVE at PROD @14 except the hold fix, committed undeployed. Prior: S408 (**no engine functions added or removed**; S408 added first-line `@cycle-status` header comments to 29 off-cycle/retired files and corrected the 5-Intake and domainTracker rows, see G-PF32; S407: the change is a phase-dispatch disable, `Phase8-StorylineStatus` commented at both entry points per engine.140, plus three corrections to rows that were wrong before this session: `updateStorylineStatus_`'s phantom `ctx.summary.storylineUpdates` write, the same field's row in the ctx-field table, and `monitorStorylineHealth_`'s file path, which named a `hookLifecycleEngine.js` that is not on disk. STUB_MAP NOT regenerated — no signature changed. Prior: 2026-08-31, S406 (engine-sheet /session-end audit — civic scoring re-wire engine.139 + two new top-level functions: `engineClockHold_` in `civicInitiativeEngine.js` and `processCasinoLedger_` in `casinoLedgerEngine.js`, the latter called from a new `generationalWealthEngine` Step 2.45 ahead of the money loop. STUB_MAP regenerated same session: 186 files / 1223 functions / 344 `S.*` fields, one new carried field `initiativePhases` Phase 5 → Phase 9). Prior: 2026-08-31, S403 (engine-sheet /session-end audit — added the cycle-close block: engine.136 flush isolation + cycleCount read-back/repair)). Prior full verify: 2026-05-30, Session 248 (engine-sheet /doc-audit engine). **Phase dispatch sequence changes since S120**: S188 §5.6 redesign added Phase 1 `initSimulationLedger_(ctx)` pre-phase-04 + Phase 10 `commitSimulationLedger_(ctx)` bookends for shared `ctx.ledger` shape; S205 commented out `Phase5-GenericCitizens` call sites (2 of them — `runCyclePhases_` line 192 + `runWorldCycle_` line 1501) per Path B no-grow-legacy decision (generator file retained for reversibility); **S229 commented out `Phase8-ChicagoCitizens` + `Phase10-Chicago` call sites** (4 of them across production + cycle-phases entry points) per Path B no-grow-legacy decision (Chicago canonically dead in sim; generator file `phase05-citizens/generateChicagoCitizensv1.js` retained for reversibility). All other Phase 5/7/8/10 entries unchanged. **S207→S248 engine-sheet touches:**
- **S229** `7b68695` (Phase 42 §3.5 batch 1 — runCivicElectionsv1 v1.1→v1.2: L394 appendRow → queueAppendIntent_(Election_Log), L432 setValues → queueRangeIntent_(Civic_Office_Ledger), L213-219 lazy-create stays direct as schema-setup carve-out), `5d25656` (§3.5 batch 2 — generateChicagoCitizens L173 inline carve-out comment; bondEngine L1417 dead-fallback REMOVED + replaced with fail-loud throw), `a1eb569` (§3.5 batch 3 — **Chicago Path B DISABLE**: 4 safePhaseCall_ sites commented in godWorldEngine2.js), `7ab89ab` (engine.4 Faith_Ledger orphan-status closed via S180-consumer audit, doc-only), `c3809cc` (engine.11 chaos-cars Phase 1 T1.4 — `lib/chaosCarsConfig.js` shipped, 158 LOC, 21-token FORBIDDEN_OUTCOMES, 66 assertions across 8 test groups). 2 clasp deploys live S229.
- **S232** Node-side only — `d5fae07` (canon.3 T6 buildCitizenCards.js Errors-gate + emitErrorGateDump helper + cycle resolution chain + 10-assertion test suite), `796ec36` (T8 auditCanonDrift.js proper-noun extraction + 25-assertion test suite), `7b5a9cb` (T9 canon3_backfill_t9.js dry-run-then-apply: 2 squatter updates + 16 appends POP-00958..00973), `17a228f` (followup squatter realignment POP-00954..00957), `c027d61` (**ingestPublishedEntities.js root-cause fix** — extractLetterFooterSignals + detectGenderFromPronouns + enrichCandidateWithProseSignals integration + 15-assertion test suite). Sim_Ledger 836→858 rows.
- **S233** Node-side only — `87c0096` (canon.3 T7 ingest-side bay-tribune cross-check + buildBayTribuneNameIndex/loadSimLedgerNames/loadSheetNameColumn export refactor on auditCanonDrift.js + 13-assertion test suite), `9368ae2` (T10 INSTITUTIONS.md Citizens § + Corrections Forward subsection + CANON_RULES.md active-maps list), `50be447` (T11 POPID alias resolver — `POPID_ALIASES = { 'POP-00020': { canonicalPopId: 'POP-00003', surfaceNamePattern: /^mark\s+aitken$/i } }` + resolvePopIdAlias helper + name-scoped to prevent Elena-Vásquez no-contamination case + 13-assertion test suite). No clasp deploys.
- **S234** Node-side only — `9a5d0c5` (/doc-audit engine + data pass — substrate-state refresh: TERMINAL §Current Engine State C92→C94 + LEDGER_AUDIT S199→S234 with 22-row delta + LEDGER_HEAT_MAP stamp-pass + ENGINE_REPAIR stamp + 3 log entries + Row 8 §3.5 closure update + SIMULATION_LEDGER + SPREADSHEET stamps + AUDITS.md run history + /doc-audit tracker), `a5072fe` (engine.26 closed — assertParserSanity helper extracted at `ingestPublishedEntities.js` mirroring engine.24 NAMES INDEX guard pattern + BUSINESSES NAMED guard at callsite + 14-assertion test suite covering silent-pass + throw + empirical-regression + edge cases; 3 scope corrections caught pre-write — filed-scope file-name typo + S229 dry-run claim inaccuracy + irrelevant line-number reference), `aa8ba49` (engine.25 G-PR6 closed — `normalizeSectionId(s)` helper at `generate-edition-pdf.js` collapsing `[_\s]+` runs into single space + symmetric application at 4 comparison sites — `findPhotoForSection` + `photoSections` index + missing-sections scan + module.exports + require.main guard for testability + 17-assertion test suite covering pure-function exhaustive + findPhotoForSection wiring + empirical C94 manifest fixture). No clasp deploys.
- **S312** `e914e855`+`380e3594` (**engine.52 Oakland_Hospital** — `generationalEventsEngine` v2.7→v2.8: health lifecycle moved ABOVE the mode gate (all modes transition; milestones stay ENGINE/CIVIC), `checkHealthEvent_` incidence ×(illnessRate/0.05) + severity shift ≥0.08, moderate→injured/serious-condition 30% branch with status-matched log lines, `ctx.summary.hospitalEvents` collector; `buildCyclePacket` +`persistHospitalLedger_` — lazy-creates Hospital_Ledger, open/close admission rows, `ctx.summary.hospitalCensus` + packet census line; `runCareerEngine` hospital gate + one-time income hit ([IncomeHit A{n}] marker); `runHouseholdEngine` hospital-strain pool. SL schema 50→52 cols AY/AZ), `2d7aabc4` (**bond-key repair** — `bondPersistence` +`normalizeBondCitizenId_` at persist boundary; `bondEngine` `makeBond_` POPID-canonical + dual-shape membership map preserving Row-33 intensity updates). **Phase dispatch sequence UNCHANGED.** Deploys: sandbox only (byte-OK); prod rides C102-smoke batch.
- **S248** `d173310` (**engine.5 Phase 2b Track 1 — `generationalEventsEngine` v2.6→v2.7**: milestone events now mutate structural state — wedding→`MaritalStatus='married'`, birth→`NumChildren++` (off-sample per Mike's seam decision); 2 indices added (iMarital/iNumChildren) + 2 in-place `row[]` mutations at the wedding/birth call-sites. **DEPLOY HELD for C96** — NOT live; phase dispatch sequence + function set UNCHANGED, so the call-order map below still holds), `7ee5d87` + `9a532ad` (doc-only — ENGINE_REPAIR Rows 24/25 + `docs/plans/2026-05-30-citizen-lifecycle-fame-system` + ROLLOUT engine.29). No clasp deploys (Track 1 committed local, awaits C96 deploy window).

**S186→S206 engine-sheet touches:**
- **S188** `0e31e66..6609c4a` (9 commits) — §5.6 phase05-ledger redesign: 23 cycle-path SL touchers + Phase 1 init + Phase 10 commit handler migrated to shared `ctx.ledger`; cohort-A/B writers + spec'd readers + audit-miss readers + processIntake_ Phase 10 clobber fix.
- **S199** `2cbe045..eb3cbcb` (~28 commits, 6 workstreams) — civicInitiativeEngine v1.9 (G-R11 vote-trigger reschedule), Phase 19 collisions cleared 16→0 (auditFunctionCollisions.js detector + 11 commits Phase A/B.1-B.6), recordWorldEventsv3 v3.7 ev.domain UPPERCASE, ledger-doc refresh.
- **S200** `a829c7f..12cf9ce` (6 commits) — ENGINE_REPAIR Row 18 cohort-C migration: householdFormationEngine v1.2 + generationalWealthEngine v2.1 + educationCareerEngine v2.1 + migrationTrackingEngine v1.1 all routed through `ctx.ledger`; A7 amendment for file-name-vs-`process*_`-name dispatch lesson.
- **S204** `40981ee..3f3ac3c` (9 commits) — Phase 42 B2 batch CLOSED (8 of 8) + Row 21 §5.6 half-migration FIX (`fd9758e` runNeighborhoodEngine v2.5 read-side aliasing).
- **S205** `dc465c6` (Phase 42 B3-B7 deferred-list triage CLOSED, 5 files / 11 sites classified), `d89693f` (**Phase5-GenericCitizens DISABLED — both call sites commented out**), `0f89860` (Path B reader rewire — runYouthEngine drops getGenericYouth_ + citizenContextBuilder drops findInGenericCitizens_ + buildDeskPackets dead read removed), `aff403c` (hookLifecycle stale-pointer fix).
- **S206** `dc8ff22` (T2.6 + T2.7 Engine A wired into applyStorySeeds v3.10→v3.11 + saveV3Seeds v3.5→v3.6 + Story_Seed_Deck cols 12→15), `3fead54` (T3.5a + T3.6 + T3.7 Engine B wired into applyStorySeeds v3.11→v3.12 + saveV3Seeds v3.6→v3.7 + Story_Seed_Deck 15→18 + Storyline_Tracker 25→26 AssignedReporter col).

**S180/S181 verification preserved:** Phase 38 auditor, Phase 39 reviewer lanes, and Phase 40 architecture hardening all shipped S146-S156 as cross-cutting work OUTSIDE this map: Phase 38 auditor runs as Node script `scripts/engineAuditor.js` (post-cycle), Phase 39 reviewers run as Node scripts (`finalArbiter.js`, `rheaTwoPass.js`, `capabilityReviewer.js`, `rewardHackingScanner.js`, `tierClassifier.js`) in the edition review lane, Phase 40 is hooks + settings + credential layout + `utilities/safeRand.js` helper. None alter the phase*/ dispatch below. **Phase 42 (writer consolidation §5.6 + B-batch migrations) DOES touch the dispatch via the Phase 1 init + Phase 10 commit bookends added S188** — see `docs/engine/archive/PHASE_42_PATTERNS.md` Changelog for full history.

**S156 helper added:** `utilities/safeRand.js` — `safeRand_(ctx)` is the canonical deterministic RNG resolver called from every phase. Returns `ctx.rng` or throws; never silently falls back to `Math.random`. Replaces 57 inline fallbacks across phases. See `docs/engine/tech_debt_audits/2026-04-15.md`.

---

## Phase 1: CONFIG + TIME

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 1-LoadConfig | `loadConfig_()` | godWorldEngine2.js | Load World_Config sheet, set ctx.config |
| 1-AdvanceTime | `advanceWorldTime_()` | godWorldEngine2.js | Increment cycle counter, set simulation date |
| 1-Calendar | `advanceSimulationCalendar_()` | phase01-config/advanceSimulationCalendar.js | Set holiday, season, isFirstFriday, isCreationDay on ctx.summary |
| 1-ResetAudit | `resetCycleAuditIssues_()` | godWorldEngine2.js | Clear previous cycle's audit flags |
| 1-PrevEvening | `loadPreviousEvening_()` | phase01-config/loadPreviousEvening.js | Load previous cycle's evening snapshot from PropertiesService. **S116** |
| 1-PrevCycleState (seeds) | `seedCarriedEconomicMood_()` · `seedCarriedNeighborhoodEconomies_()` · `seedCarriedActivityObservations_()` · `seedCarriedCityDynamics_()` · `seedCarriedRelocationFlow_()` · `seedCarriedHospitalAdmitCarry_()` · `seedCarriedArrestCarry_()` · `seedCarriedMediaEffects_()` | phase01-config/loadPreviousEvening.js | Open the Cycle on last Cycle's city econ mood (engine.221), per-hood econ moods from `PREV_HOOD_ECON_JSON` (engine.219) and the activity history from `PREV_ACTIVITY_OBS_JSON` (engine.228, S462) — each its own carry key, missing blob = graceful no-op; S502: city mood carrier from `PREV_CITY_DYN_JSON` (engine.195), last Cycle's per-hood net tracked movers from `PREV_RELOC_FLOW_JSON` (engine.249), last week's media climate pools onto `S.carriedMediaEffects` (G-EC59); each hood's carried hospital-admission fraction from `PREV_HOSP_ADMIT_CARRY_JSON` onto `S.previousHospitalAdmitCarry` (engine.364); the arrest fraction from `PREV_ARREST_CARRY_JSON` onto `S.previousArrestCarry` (engine.365) |

**ctx.summary after Phase 1:** `cycleId`, `simDate`, `simYear`, `season`, `holiday`, `holidayPriority`, `isFirstFriday`, `isCreationDay`, `previousEvening`

---

## Phase 2: WORLD STATE

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 2-SportsSeason | `applySportsSeason_()` | phase02-world-state/applySportsSeason.js | Read Oakland_Sports_Feed, set sportsSeason from SeasonType, store sportsFeedEntries (v3.0). **engine.210:** moved ahead of 2-SeasonalWeights in both Cycle entry paths so the recorded phase is readable when weights are computed |
| 2-SeasonalWeights | `applySeasonalWeights_()` | phase02-world-state/applySeasonWeights.js | Season-based multipliers for event domains. **engine.210:** admits the recorded feed phase (`S.sportsSource === 'oakland-feed'`) alongside the explicit atmosphere override; coefficients unchanged |
| 2-SportsFeed | `applySportsFeedTriggers_()` | phase02-world-state/applySportsSeason.js | Oakland feed → sentiment, triggers, neighborhood effects. Now wires FanSentiment, PlayerMood, FranchiseStability, EconomicFootprint, CommunityInvestment, MediaProfile (v3.0 S137b) |
| 2-CivicSentiment | `loadCivicVoiceSentiment_()` | phase02-world-state/applyInitiativeImplementationEffects.js | Load civic voice sentiment from decision files. Sets S.civicVoiceSentiment for EditionCoverage compounding (v1.0 S137b) |
| 2-EditionCoverage | `applyEditionCoverageEffects_()` | phase02-world-state/applyEditionCoverageEffects.js | Per-domain media ratings (-5 to +5) → sentiment, domain cooldowns, neighborhood effects, story triggers. Compounds with civic voice sentiment (v2.0 S137b) |
| 2-InitiativeEffects | `applyInitiativeImplementationEffects_()` | phase02-world-state/applyInitiativeImplementationEffects.js | Reads ImplementationPhase from Initiative_Tracker → domain ripples into AffectedNeighborhoods. Active programs benefit, stalled programs harm (v1.0 S137b) |
| 2-Weather | `applyWeatherModel_()` | phase02-world-state/applyWeatherModel.js | Temperature, precipitation, visibility, wind, fronts; per-hood micro-climate for every hood on Neighborhood_Map via `WeatherZone` → `WEATHER_ZONES_` (engine.148 P2) |
| 2-CityDynamics | `applyCityDynamics_()` | phase02-world-state/applyCityDynamics.js | Sentiment, cultural activity, community engagement, nightlife **engine.225 (S462):** hood-economy terms price a hood by its delta from the hoods' own median (`hoodMoodMedian_`, nested); descriptor via `describeHoodEconomy_`. **engine.228b:** reads the carried activity history — last night = now, the nights before = baseline; no Phase-2 push. |
| 2-Transit | `updateTransitMetrics_Phase2_()` | phase02-world-state/updateTransitMetrics.js | Transit ridership, delays, construction status |

**ctx.summary after Phase 2:** adds `weather`, `sportsSeason`, `sportsFeedEntries`, `activeSports`, `cityDynamics`, `seasonal`, `sportsSource`, `sportsSeasonByTeam`, `transitMetrics`, `editionSentimentBoost`, `editionDomainBalance`, `editionCoverageTriggers`, `editionNeighborhoodEffects`, `editionCoverageEffects`, `civicVoiceSentiment`, `initiativeImplementationEffects`, `initiativeNeighborhoodEffects`, `initiativeImplementationTriggers`

---

## Phase 3: POPULATION + DEMOGRAPHICS

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 3-Population | `updateWorldPopulation_()` | godWorldEngine2.js | Birth/death/migration numbers for World_Population |
| 3-Demographics | `applyDemographicDrift_()` | phase03-population/applyDemographicDrift.js | Age/income/education shifts across neighborhoods; owns the two city dials — `illnessRate` (engine.133: attractor + salient-weather strain) and `employmentRate` (engine.135 A: pulled toward `World_Config.employmentAttractor` 0.96 by `employmentAttractorPull`, floor 0.88; = employed share of ND Adults 23–64) |
| 3-CrisisSpikes | `generateCrisisSpikes_()` | phase03-population/generateCrisisSpikes.js | Acute crisis events (housing, health, etc.); hood weight earned by `crisisHoodWeight_` from IncomeTier + CrimeIndex (engine.148 P2) |
| 3-CrisisBuckets | `generateCrisisBuckets_()` | phase03-population/generateCrisisBuckets.js | Categorize crisis events by domain |
| 3-Crime | `updateCrimeMetrics_Phase3_()` | phase03-population/updateCrimeMetrics.js | QoL index, patrol strategy, hotspots, enforcement capacity |
| 3-NeighborhoodDemo | `updateNeighborhoodDemographics_()` | phase03-population/updateNeighborhoodDemographics.js | Per-neighborhood population/income/age stats. Sick and Unemployed are ENVELOPES of the city dials filled unevenly: `buildHoodEmploymentWeights_` (engine.135 B2 — income × boom × tracked-employer depth from `S.hoodEmployerDepth`, Σ hood unemployed = (1 − rate) × Σ adults, converge `employmentConvergenceRate`) and the illness twin (engine.133). `ensureEngine135Config_` self-arms the 4 physics keys. Reads the B1 hood profile from `S.neighborhoodState` — engine.192 (S463): before the batch write, `driftNeighborhoodEducation_` moves SchoolQualityIndex / GraduationRate / CollegeReadinessRate / TeacherQuality / Funding off signed causes relative to the city median (reads `S.neighborhoodState`, `S.crimeMetrics.byNeighborhood`, `S.initiativeNeighborhoodEffects`; writes `S.schoolDrift`) |

**ctx.summary after Phase 3:** adds `populationMetrics`, `demographicDrift`, `crisisSpikes`, `crisisBuckets`, `crimeMetrics`

---

## Phase 4: RECOVERY + WORLD EVENTS

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 4-CycleRecovery | `applyCycleRecovery_()` | phase08-v3-chicago/applyCycleRecovery.js | Recover stale/stuck state from previous cycles |
| 4-DomainCooldowns | `applyDomainCooldowns_()` | phase08-v3-chicago/applyDomainCooldowns.js | Prevent domain event spam (cooldown timers) |
| 4-WorldEvents | `worldEventsEngine_()` | phase04-events/worldEventsEngine.js | Generate chaos/crisis world events |
| 4-FaithEvents | `runFaithEventsEngine_()` | phase04-events/faithEventsEngine.js | Faith community events |

**ctx.summary after Phase 4:** adds `worldEvents`, `faithEvents`, `domainCooldowns`

---

## Phase 5: CITIZENS + RELATIONSHIPS (largest phase)

### 5a: Event Generation

| Step | Function | File | Who it processes | Gate |
|------|----------|------|-----------------|------|
| 5-GenericCitizens | `generateGenericCitizens_()` | phase05-citizens/generateGenericCitizens.js | **LIVE** (the S205 'disabled' note was stale — the phase runs at `godWorldEngine2.js` Phase5-GenericCitizens). Refills the Generic_Citizens waiting room while a sex-side is under its World_Config floor (`gcPoolFloorFemale` 120 / `gcPoolFloorMale` 40, engine.148), hood drawn by `feederHoodWeights_` (CoreSimRank order × floor deficit); both call sites commented out at `phase01-config/godWorldEngine2.js:192` + `:1501`. Generator file retained for reversibility. | — |
| 5-GenericMicroEvents | `generateGenericCitizenMicroEvents_()` | phase04-events/generateGenericCitizenMicroEvent.js | Tier 3-4 ENGINE citizens | ClockMode check |
| 5-GameModeMicroEvents | `generateGameModeMicroEvents_()` | phase04-events/generateGameModeMicroEvents.js | GAME mode citizens | `mode !== "GAME"` skip |
| 5-CivicModeEvents | `generateCivicModeEvents_()` | phase05-citizens/generateCivicModeEvents.js | CIVIC mode citizens | `mode !== "CIVIC"` skip |
| 5-MediaModeEvents | `generateMediaModeEvents_()` | phase05-citizens/generateMediaModeEvents.js | MEDIA mode citizens | `mode !== "MEDIA"` skip |

### 5b: Schema Ensure (idempotent setup)

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 5-EnsureEventsLedger | `ensureWorldEventsLedger_()` | phase04-events/worldEventsLedger.js | Ensure World_Events sheet exists |
| 5-EnsureMediaLedger | `ensureMediaLedger_()` | utilities/ensureMediaLedger.js | Ensure Media_Ledger sheet exists |
| 5-EnsureEventsV3 | `ensureWorldEventsV3Ledger_()` | utilities/ensureWorldEventsV3Ledger.js | Ensure v3 events ledger exists |
| 5-EnsureBonds | `ensureRelationshipBondSchemas_()` | utilities/ensureRelationshipBonds.js | Ensure bond sheets exist |

### 5c: Relationship + Civic Systems

| Step | Function | File | Who it processes | Gate |
|------|----------|------|-----------------|------|
| 5-LoadBonds | `loadRelationshipBonds_()` | phase05-citizens/bondPersistence.js | All citizens | — |
| 5-SeedBonds | `seedRelationshipBonds_()` | phase05-citizens/seedRelationBondsv1.js | Citizens without bonds | — |
| 5-Relationships | `runRelationshipEngine_()` | phase05-citizens/runRelationshipEngine.js | ENGINE citizens without UNI/MED/CIV flags | `isUNI\|\|isMED\|\|isCIV` skip |
| 5-Neighborhoods | `runNeighborhoodEngine_()` | phase05-citizens/runNeighborhoodEngine.js | ENGINE citizens without UNI/MED/CIV flags | `isUNI\|\|isMED\|\|isCIV` skip |
| 5-Universe | `runAsUniversePipeline_()` | phase05-citizens/runAsUniversePipeline.js | UNI-flagged citizens ONLY | `!isUNI` skip |
| 5-CivicRoles | `runCivicRoleEngine_()` | phase05-citizens/runCivicRoleEngine.js | CIV-flagged citizens | CIV check |
| 5-Initiatives | `runCivicInitiativeEngine_()` | phase05-citizens/civicInitiativeEngine.js | Initiative_Tracker sheet | — |
| 5-ApprovalRatings | `updateCivicApprovalRatings_()` | phase05-citizens/updateCivicApprovalRatings.js | Dynamic approval from initiative performance + media + district alignment. Writes to Civic_Office_Ledger Approval column. Under 40 a challenger is named on the row; under 30 the named challenger takes the seat (engine.94 B.3 v3, 2026-10-08); can't-serve and vacant elected seats fill the same way; popular (>80) | — |

### 5d: Lifecycle Engines (ENGINE mode only, flag-excluded)

| Step | Function | File | Gate |
|------|----------|------|------|
| 5-Career | `runCareerEngine_()` | phase05-citizens/runCareerEngine.js | `isUNI\|\|isMED\|\|isCIV` skip |
| 5-Education | `runEducationEngine_()` | phase05-citizens/runEducationEngine.js | `isUNI\|\|isMED\|\|isCIV` skip |
| 5-Household | `runHouseholdEngine_()` | phase05-citizens/runHouseholdEngine.js | `isUNI\|\|isMED\|\|isCIV` skip |
| 5-Generational | `runGenerationalEngine_()` | phase04-events/generationalEventsEngine.js | `mode !== "ENGINE" && mode !== "CIVIC"` skip |
| 5-Youth | `runYouthEngine_()` | phase05-citizens/runYouthEngine.js | Age-gated |

### 5e: Bond Processing

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 5-Bonds | `runBondEngine_()` | phase05-citizens/bondEngine.js | Process alliance/rivalry/mentorship bonds |

### 5f: Intake + Named Citizen Updates

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 5-Intake | `processIntake_()` | phase01-config/godWorldEngine2.js:1202 | Process new citizen intake rows. (`processIntakeV3.js`, the write-intent rewrite that never landed, deleted engine.142 S419) |
| 5-NamedCitizens | `updateNamedCitizens_()` | godWorldEngine2.js | Update named citizen status/fields |
| 5-CitizenEvents | `generateCitizensEvents_()` | phase05-citizens/generateCitizensEvents.js | ENGINE-only citizen life events (rich pipeline) |
| 5-Promotions | `checkForPromotions_()` | phase05-citizens/checkForPromotions.js | Generic_Citizens → Simulation_Ledger emergence: the engine.58 lottery (EmergenceCount ≥ 3) + the engine.148 **migration wave** (`selectFloorWaveRows_`: `hoodFloorPromotePerCycle` rows into under-floor hoods, most-deficient first, under-represented sex first, one-cycle seasoning) |
| 5-Advancement | `processAdvancementIntake_()` | phase05-citizens/processAdvancementIntake.js | Process advancement intake rows. engine.230 (S462): processed rows cleared in contiguous runs, EmergenceCount written as one column — was one Sheets call per row, the slowest phase (48–152 s) | **⚠ AUDIT:** Writes `ctx.summary.advancementResults` — nothing reads it. |

### 5g: Tier-5 Engines (direct sheet writes)

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 5-HouseholdFormation | `processHouseholdFormation_()` | phase05-citizens/householdFormationEngine.js | Marriage, household creation |
| 5-GenerationalWealth | `processGenerationalWealth_()` | phase05-citizens/generationalWealthEngine.js | Wealth accumulation, inheritance. `calculateCitizenIncomes_` fills unseeded Income only and zeroes retired/deceased (engine.135 D5, sports layer exempt); `deriveWealthLevel_` = pure NetWorth bands 0–12 (engine.135 D1: 10 ≥$50M · 11 ≥$250M · 12 ≥$1B) |
| 5-EducationCareer | `processEducationCareer_()` | phase05-citizens/educationCareerEngine.js | Education-career link. `updateCareerProgression_` DERIVES CareerStage from age via `deriveCareerStageFromAge_` (engine.135 E1: student <22 · entry 22–29 · mid 30–44 · senior 45–64 · retired ≥65, YearsInCareer tie-breaks downward; no calendar promotion rolls, no rng); sports-layer rows untouched; `stampPromotion_` stays for the employer-success path (Phase E2) |
| 5-Trajectory | `processNeighborhoodTrajectory_()` | phase05-citizens/neighborhoodTrajectoryEngine.js | Neighborhood trajectory (decay/steady/growth), housing pressure, rent/income drift (S315, was gentrificationEngine). engine.356 (S773): crime scores vs the city mean ± World_Config `trajectoryCrimeBand`; a blank cell is no term (`trajectoryCellNum_`) |
| 5-MigrationTracking | `processMigrationTracking_()` | phase05-citizens/migrationTrackingEngine.js | Migration intent, movement |

---

## Phase 6: ANALYSIS + PATTERN DETECTION

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 6-FilterNoise | `filterNoiseEvents_()` | phase06-analysis/filterNoiseEvents.js | Remove low-signal events |
| 6-Prioritize | `prioritizeEvents_()` | phase06-analysis/prioritizeEvents.js | Rank events by importance |
| 6-Spotlights | `applyNamedCitizenSpotlights_()` | phase05-citizens/applyNamedCitizenSpotlight.js | Highlight named citizens for coverage |
| 6-RecurringCitizens | `computeRecurringCitizens_()` | phase06-analysis/computeRecurringCitizens.js | Identify citizens appearing in multiple data sources |
| 6-CivicLoad | `applyCivicLoadIndicator_()` | phase06-analysis/applyCivicLoadIndicator.js | Civic system strain level |
| 6-EconomicRipple | `runEconomicRippleEngine_()` | phase06-analysis/economicRippleEngine.js | Business economic triggers. Reads `S.careerSignals` from Career Engine, writes `S.economicMood`. `detectNewRipples_` reads WORLD events only (engine.226, S462: citizen lines never matched); `isBusinessClosure_` (222) and `isConstructionBoom_` (226) type the closure / construction keywords; `S.weatherEvents` salient events file NATURAL_DISASTER (flood) / INFRASTRUCTURE_FAILURE (storm, heat wave) on their own hoods (engine.229). |
| 6-InitiativeRipple | `applyActiveInitiativeRipples_()` | (conditional) | Initiative cascading effects |
| 6-Migration | `applyMigrationDrift_()` | phase06-analysis/applyMigrationDrift.js | Population movement trends. Reads `S.economicMood` from Economic Ripple. engine.225 (S462): hood mood band is a ±1.5 offset from the hood median (not a ratio); hood moods keep one decimal; descriptor via `describeHoodEconomy_`. engine.356 (S773): crime vs median ± `migrationCrimeBand` (`migrationCrimeTerm_`, edge-safe); blank cells null (`migrationCellNum_`). |
| 6-PatternDetect | `applyPatternDetection_()` | phase06-analysis/applyPatternDetection.js | Multi-cycle pattern recognition. Writes `S.patternFlag` (9+ readers). `S.patternCalendarContext` is orphaned. |
| 6-ShockMonitor | `applyShockMonitor_()` | phase06-analysis/applyShockMonitor.js | Detect sudden state changes |
| ~~6-ArcLifecycle~~ | ~~`processArcLifecycle_()`~~ | — | **Moved to Phase 8** (S116). Was no-op here — arcs load in Phase 8. |
| ~~6-StorylineStatus~~ | ~~`updateStorylineStatus_()`~~ | — | **Moved to Phase 8** (S116). Depends on arc data. |
| 6-Textures | `textureTriggerEngine_()` | phase07-evening-media/textureTriggers.js | Generate neighborhood texture triggers |
| 6-TransitSignals | `getTransitStorySignals_()` | (conditional) | Transit-related story signals |
| 6-FaithSignals | `getFaithStorySignals_()` | (conditional) | Faith-related story signals |
| 6.5-Validation | `prePublicationValidation_()` | phase06-analysis/prePublicationValidation.js | Data integrity checks |

---

## Phase 7: EVENING MEDIA + STORY GENERATION

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 7-CityEvents | `buildCityEvents_()` | phase04-events/buildCityEvents.js | City-level event compilation. **SETS** `S.cityEvents` |
| 7-Nightlife | `buildNightlife_()` | phase07-evening-media/buildNightLife.js | Nightlife scene generation. engine.356 (2026-11-21, repo — not on PROD at stage 68): the spots are a weighted draw over `Business_Ledger` nightlife rows (`buildEveningFoodIndex_`), leaned by hood; no name list left in the file. **SETS** `S.nightlife`, `S.nightlifeVolume` |
| 7-Sports | `buildEveningSportsAndStreaming_()` | phase07-evening-media/sportsStreaming.js | Feed-driven S.eveningSports from sportsFeedEntries + streaming trends (v3.0) |
| 7-Food | `buildEveningFood_()` | phase07-evening-media/buildEveningFood.js | Restaurant/food scene events. v2.5 (engine.134): every name is a live `Business_Ledger` food/nightlife/quick-service row (fail-soft read); calendar/sports/mood bias the weighted draw by hood (`S.neighborhoodState` employerCharacter, `S.sportsZones`). Reads `S.nightlifeVolume` |
| 7-Famous | `buildEveningFamous_()` | phase07-evening-media/buildEveningFamous.js | Celebrity/famous citizen sightings. Reads `S.eveningSports` |
| 7-EveningMedia | `buildEveningMedia_()` | phase07-evening-media/buildEveningMedia.js | TV, movies, streaming selection. Reads `S.eveningSports` |
| 7-CitySystems | `buildCityEveningSystems_()` | phase07-evening-media/cityEveningSystems.js | Infrastructure/transit evening updates. Reads `S.nightlife`, `S.eveningSports`, `S.cityEvents` |
| 7-MediaPacket | `buildMediaPacket_()` | phase07-evening-media/buildMediaPacket.js | Compile media room briefing packet |
| 7-MediaFeedback | `runMediaFeedbackEngine_()` | phase07-evening-media/mediaFeedbackEngine.js | Media coverage feedback loops |
| 7-SeasonalSeeds | `applySeasonalStorySeeds_()` | phase07-evening-media/buildEveningMedia.js | Season-specific story prompts |
| 7-ChaosWeights | `applyChaosCategoryWeights_()` | phase02-world-state/calendarChaosWeights.js | Holiday/calendar chaos modifiers |
| 7-StorySeeds | `applyStorySeeds_()` | phase07-evening-media/applyStorySeeds.js | Inject story seeds for next cycle |

---

## Phase 8: V3 INTEGRATION + CHICAGO

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 8-CycleWeight | `applyCycleWeightForLatestCycle_()` | phase09-digest/applyCycleWeightForLatestCycle.js | Signal scoring (low/medium/high) |
| 8-V3Preload | `v3PreloadContext_()` | phase08-v3-chicago/v3preLoader.js | Load domain/neighborhood state from ledgers. `loadActiveArcsFromLedger_` **DISABLED S313** — `S.eventArcs` no longer re-ingested (in-cycle crisis-bucket arcs only) |
| ~~8-ArcLifecycle~~ | ~~`processArcLifecycle_()`~~ | ~~phase06-analysis/processArcLifeCyclev1.js~~ (deleted engine.142 S419) | **DISABLED S313 (Mike-direct)** — arc loop retired: stories are seeded, never re-ingested. Zombie loop (spawner off-path since S185; 36 arcs stuck at peak C82–C101). Call sites commented, retained for reversibility. Was: advance arc phases. |
| ~~8-StorylineStatus~~ | ~~`updateStorylineStatus_()`~~ | ~~phase06-analysis/updateStorylineStatusv1.2.js~~ (deleted engine.141 S419) | **DISABLED S407 (engine.140)** — it aged `Storyline_Tracker`, DISCONTINUED 2026-08-05 and superseded by `Storyline_Ledger`; its C105 line (9 abandoned, 0 concluded) read as "storylines have no way to end" and opened a chase. Last reader repointed at the live ledger the same session, so the tab is readerless. Call sites commented at BOTH entry points (:493, :2206), retained for reversibility. Was: moved from Phase 6 S116. | **AUDIT CORRECTED S407:** the prior note claimed it writes `ctx.summary.storylineUpdates`. **It does not** — grep for `storylineUpdates`, `ctx.summary` and `S.` in that file returns nothing, and no reader exists anywhere in `phase*/`, `scripts/` or `lib/`. Pure sheet + Logger, which is why removing it cascades nowhere. |
| ~~8-StorylineHealth~~ | ~~`monitorStorylineHealth_()`~~ | ~~phase06-analysis/storylineHealthEngine.js~~ | **DISABLED + file deleted engine.141 S419** — read the discontinued `Storyline_Tracker` (239/239 rows abandoned on live → 0 processed every cycle); `S.storylineHealth` had no reader. Was: Monitor storyline decay. **Moved from Phase 6 S116.** File path CORRECTED S407 — this row named `hookLifecycleEngine.js`, which does not exist on disk. **⚠ engine.141:** still ACTIVE and still reads the DISCONTINUED `Storyline_Tracker`, publishing `S.storyHooks` + `S.storylineHealth` into ctx from it — the one live path still carrying that tab's data into the world. Needs its own caller-graph pass before it can follow engine.140. |
| 8-V3Integration | `v3Integration_()` | phase08-v3-chicago/v3Integration.js | V3 module orchestrator (arcs, domains, textures, hooks) |
| 8-DemographicDrift | `deriveDemographicDrift_()` | phase03-population/deriveDemographicDrift.js | Derive drift metrics |
| 8-ChicagoCitizens | `generateChicagoCitizens_()` | phase05-citizens/generateChicagoCitizensv1.js | Chicago bureau citizen generation | **⚠ AUDIT:** Writes `ctx.summary.chicagoPopulation` — nothing reads the count (chicagoCitizens array IS read). |

---

## Phase 9: DIGEST + COMPRESSION

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 9-DigestSummary | `applyCompressedDigestSummary_()` | phase09-digest/applyCompressionDigestSummary.js | Compress cycle data for summary |
| 9-CompressLifeHistory | `compressLifeHistory_()` | utilities/compressLifeHistory.js | LifeHistory → TraitProfile compression (v1.5) |
| 9-FinalizePopulation | `finalizeWorldPopulation_()` | phase03-population/finalizeWorldPopulation.js | Lock population numbers |
| 9-EveningSnapshot | `snapshotEveningForCarryForward_()` | phase09-digest/finalizeCycleState.js | Snapshot evening data for next cycle's citizen events. **S116**. engine.356 (PROD stage 67): also carries the night's restaurants, fast food, night spots (name, hood, BIZ_ID), TV titles, films, the sports show and sightings (`eveningCarryPlaces_`, `eveningCarryTitles_`); read by `previousEveningPool_` |
| 9-FinalizeCycleState | `finalizeCycleState_()` | phase09-digest/finalizeCycleState.js | Lock cycle state |
| 9/10-CycleState (carry) | `savePreviousCycleState_()` → `compactNeighborhoodEconomies_()` · `compactActivityObservations_(S)` · `compactCityDynamicsCarrier_(S)` · `compactRelocationFlow_(S)` · `compactHospitalAdmitCarry_(S)` · `compactArrestCarry_(S)` | phase09-digest/finalizeCycleState.js | `PREV_CYCLE_STATE_JSON` (9 KB prop cap, engine.223 guard) + own keys `PREV_HOOD_ECON_JSON` (219) and `PREV_ACTIVITY_OBS_JSON` (228b: this Cycle's real end-of-Cycle counts appended to the carried history, ≤12 entries); S502 own keys `PREV_CITY_DYN_JSON` (195), `PREV_RELOC_FLOW_JSON` (249), `PREV_HOSP_ADMIT_CARRY_JSON` (364), `PREV_ARREST_CARRY_JSON` (365) |

---

## Phase 10: PERSISTENCE

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 10-WriteDigest | `writeDigest_()` | godWorldEngine2.js | Write cycle digest to sheet |
| 10-CycleWeather | `recordCycleWeather_()` | phase10-persistence/recordCycleWeather.js | Archive weather to ledger |
| 10-RecordEvents25 | `recordWorldEvents25_()` | phase10-persistence/recordWorldEventsv25.js | Archive events (v2.5 format) |
| 10-RecordEventsV3 | `recordWorldEventsv3_()` | phase10-persistence/recordWorldEventsv3.js | Archive events (v3 format) |
| 10-NeighborhoodMap | `saveV3NeighborhoodMap_()` | phase08-v3-chicago/v3NeighborhoodWriter.js | Persist neighborhood state |
| ~~10-Arcs~~ | ~~`saveV3ArcsToLedger_()`~~ | ~~phase08-v3-chicago/v3LedgerWriter.js~~ (deleted engine.142 S419) | **DISABLED S313** — Event_Arc_Ledger frozen at 653 rows as historical data. See 8-ArcLifecycle note. |
| 10-Bonds | `saveRelationshipBonds_()` | phase05-citizens/bondPersistence.js | Persist bonds to sheet |
| 10-BondLedger | `saveV3BondsToLedger_()` | phase05-citizens/bondEngine.js:2621 | Persist bonds (v3 format) — row corrected S419: the writer was never in v3LedgerWriter.js |
| 10-Domains | `saveV3Domains_()` | phase08-v3-chicago/v3DomainWriter.js | Persist domain state |
| 10-Seeds | `saveV3Seeds_()` | phase10-persistence/saveV3Seeds.js | Persist story seeds |
| 10-Hooks | `saveV3Hooks_()` | phase08-v3-chicago/v3StoryHookWriter.js | Persist story hooks |
| 10-Textures | `saveV3Textures_()` | phase08-v3-chicago/v3TextureWriter.js | Persist texture triggers |
| 10-Chicago | `saveV3Chicago_()` | phase08-v3-chicago/v3ChicagoWriter.js | Persist Chicago state |
| 10-CyclePacket | `buildCyclePacket_()` | phase10-persistence/buildCyclePacket.js | Build JSON cycle packet |
| ~~10-MediaBriefing~~ | ~~`generateMediaBriefing_()`~~ | ~~phase07-evening-media/mediaRoomBriefingGenerator.js~~ | **DISABLED S328 W2a** — Media_Briefing had zero readers; file deleted engine.142 S419 |
| 10-MediaLedger | `recordMediaLedger_()` | phase10-persistence/recordMediaLedger.js | Archive media events |
| 10-CycleSeed | `saveCycleSeed_()` | phase10-persistence/saveV3Seeds.js | Save RNG seed for replay |
| 10-EveningSnapshot | `saveEveningSnapshot_()` | phase09-digest/finalizeCycleState.js | Save evening snapshot to PropertiesService (~800 bytes). **S116** |
| 10-PopIdHighWater | `persistPopIdHighWater_()` | utilities/popIdAllocator.js | **engine.90 (S428)** — queue the cycle's highest minted POPID into World_Config `popIdHighWater` (monotonic; row missing → Logger line, no write). Every cycle-path minter draws from `nextPopIdLocked_(ctx)` — one counter per cycle seeded from max(mark, active SL max)+1 |
| 10-CommitLedger | `commitSimulationLedger_()` | phase10-persistence/commitSimulationLedger.js | Queue the consolidated `ctx.ledger.rows` body write (row 2 down) when any writer flipped `ctx.ledger.dirty` |
| 10-ExecuteIntents | `executePersistIntents_()` | utilities/writeIntents.js | Execute all deferred write-intents |

---

## Phase 11: MEDIA INTAKE

| Step | Function | File | Purpose |
|------|----------|------|---------|
| 11-MediaIntake | `processMediaIntake_()` | phase07-evening-media/mediaRoomIntake.js | Process media-room intake rows |
| 11-BusinessArchive | `archiveClosedBusinesses_()` | phase05-citizens/applyBusinessDynamics.js | engine.96 Task 7 — copy → read-back → remove for drained closures (SHEETS_MANIFEST §9) |
| 11-CitizenArchive | `archiveCitizenExits_()` | utilities/archiveCitizenExits.js | **engine.90 (S428)** — gated on World_Config `citizenArchiveEnabled=1`: every `deceased` / `Traded` row on the COMMITTED sheet → Citizen_Archive (A–BC verbatim + 7 metadata) → read back by POPID+ExitCycle → `deleteRows` bottom-up. `requireTab_` inside the gate; counters in the fire JSON as `citizenArchive`. Restore = `restoreCitizenPlan_` (same file) via `scripts/restoreCitizen.js` |
| 11-MaintainLifeHistoryLog | `maintainLifeHistoryLog_()` | phase11-media-intake/ | engine.38 B1 — bound LifeHistory_Log; MUST be last, it rewrites the whole tab; S502 first stamps this Cycle's life lines with the sim clock (`stampLifeHistorySimClock_`, G-EC71) |

## Cycle close (runs in the `finally` of `runWorldCycle`, after every phase)

| Step | Function | File | Purpose |
|------|----------|------|---------|
| close-CacheFlush | `ctx.cache.flush()` | utilities/sheetCache.js | Flush the cached World_Config / World_Population scalar writes. **engine.136 (S403)** — each write is isolated, so one transient costs one cell instead of abandoning the queue; failures are enumerated into `stats.errors` and raised to Engine_Errors by both call sites |
| close-VerifyCycleCount | `verifyCycleCountPersisted_()` | phase01-config/godWorldEngine2.js | **engine.136 (S403)** — reads World_Config.cycleCount back off the spreadsheet (never the cache) after the flush. Skips dry-run and replay; never throws |
| close-RepairCycleCount | `repairCycleCount_()` | phase01-config/godWorldEngine2.js | **engine.136 (S403)** — rewrites the counter when the read-back shows the exact stall signature (`expected - 1`); any other value is reported, never overwritten. Direct write, error-path carve-out (SHEETS_MANIFEST §9). Logs on success as well as failure |

---

## Post-Engine Pipeline (Local Node.js — runs AFTER engine cycle)

These scripts run locally on the droplet after the GAS engine completes. They transform engine output into agent workspaces and close the feedback loop. Full pipeline order in `/run-cycle` SKILL.md Steps 4a-4f.

| Step | Script | Purpose |
|------|--------|---------|
| 4a | `buildDeskPackets.js` | Split Cycle_Packet into per-desk JSON packets + truesource + citizen archive |
| 4b | `buildInitiativePackets.js` | Per-initiative packets from 7 sheets + previous voice decisions |
| 4c | `buildInitiativeWorkspaces.js` | Populate initiative agent workspaces |
| 4c.5 | `applyTrackerUpdates.js` | **Write initiative decisions back to Initiative_Tracker sheet.** Closes the world-action loop. Dry run by default, `--apply` for live writes. |
| 4c.6 | `buildDecisionQueue.js` | Map initiative blockers to voice agent offices. Writes `pending_decisions.md` with A/B/C options and consequences. |
| 4d | `buildVoiceWorkspaces.js` | Per-agent workspaces with domain briefings, RD political lens injection |
| 4e | `buildDeskFolders.js` | Per-desk workspaces with voice distribution, briefings, errata, RD creative lens injection |
| 4f | `checkSupplementalTriggers.js` | Scan civic data for supplemental edition candidates |

**Added S113:** Steps 4c.5 and 4c.6 close the voice-agent-world-action-pipeline. Initiative agents make operational decisions → `applyTrackerUpdates.js` writes them to the sheet → `buildDecisionQueue.js` maps blockers to voice agents → voice agents read `pending_decisions.md` and respond → their decisions feed into the next cycle via `buildInitiativePackets.js`. The city moves itself.

---

## Files NOT Called by the Engine

These exist in the codebase but are NOT in the engine call chain:

| File | Status |
|------|--------|
| `phase05-citizens/generateNamedCitizensEvents.js` | **Dead code** — never called |
| `phase05-citizens/generateMonthlyCivicSweep.js` | Not in engine — standalone script? |
| `phase05-citizens/updateCivicLedgerFactions.js` | Not in engine — setup script |
| `phase06-analysis/hookLifecycleEngine.js` | Not in engine |
| `phase07-evening-media/culturalLedger.js` | Not in engine |
| `phase07-evening-media/citizenFameTracker.js` | Not in engine |
| `phase07-evening-media/domainTracker.js` | Runs every cycle at Phase8-V3Integration — `v3Integration_` dispatches `domainTracker_`, `storyHookEngine_` (`storyHook.js`) and `chicagoSatelliteEngine_` (`chicagoSatellite.js`) by string through its `V3_FUNCTIONS` registry (`v3Integration.js:93-96`). Corrected S408 (G-PF32) |
| `phase07-evening-media/updateMediaSpread.js` | Not in engine |
| `phase07-evening-media/updateTrendTrajectory.js` | Not in engine |
| `phase07-evening-media/parseMediaRoomMarkdown.js` | Helper |

---

## Bond Engine Bug Fixes (S83, Phase 23.8)

| Bug | File | Fix |
|-----|------|-----|
| POPID vs name lookup | seedRelationBondsv1.js | Seeder now reads `First`/`Last` columns (not `Name`), composes full name. POPIDs normalized to trimmed uppercase on store. |
| Header collision guard too narrow | bondPersistence.js | `isLedgerSchema_` now case-insensitive, also checks `action`/`changetype` columns. |
| Full replace wipe | bondPersistence.js | `saveRelationshipBonds_` skips save if ctx has 0 bonds but sheet has existing rows. Prevents accidental wipe. |
| Inconsistent ID normalization | bondPersistence.js, runRelationshipEngine.js | `getCitizenBondsFromStorage_`, `getBondBetween_`, `getCitizenBonds_` all normalize IDs to trimmed uppercase before comparison. |

---

## CIVIC Clock Mode Activation (S83, Phase 22.1)

6 council members flipped from GAME→CIVIC, Tier 3→2:
- Avery Santana (Mayor), Marcus Osei, Elliott Crane, Ramon Vega, Aaron Whitfield, Theo Park
- `generateCivicModeEvents_` already wired at Phase 5 — now has citizens to process
- `generateCivicModeEvents.js` hex literal fix: `0xC1V1C` → `0xC1C1C` (invalid hex digit)
- Crane Status="recovering", Osei Status="serious-condition" — enables healthPenalty logic

## MEDIA Clock Mode Activation (S94, Phase 24.1)

16 Bay Tribune journalists migrated GAME→MEDIA:
- Mags Corliss (EIC), Hal Richmond, P Slayer, Jordan Velez, Lila Mezran, Trevor Shimizu, Angela Reyes, Noah Tan, Kai Marston, Sharon Okafor, Mason Ortega, Farrah Del Rio, Reed Thompson, Celeste Tran, Arman Gutierrez, Elliot Marbury
- `generateMediaModeEvents_` wired at Phase 5a after CivicModeEvents
- 7 role-specific event pools: editor, columnist, reporter, podcast-host, photographer, analyst, media-staff
- Base chance 20%, T1 +10%, T2 +5%, cap 45%
- Context-aware: reads civic load, sentiment, crime, weather, sports season, cultural activity
- 87 A's players expanded from bare position abbreviations to "Position, Team" format
- 62 T3 minor leaguers assigned to farm teams (AAA/AA/A affiliates)

**Current (S484):** 2026-09-22, S484 (engine-sheet /session-end audit — PROD @116→@119 = `51b2817f`. **Functions added** (engine.251 housing lever): `getCivicHousingDials_`, `buildHousingReliefSlice_` (`applyInitiativeImplementationEffects.js`, publish `S.initiativeHousingRelief`); `ensureHousingReliefColumns_`, `netRentFromGross_`, `housingReliefForHood_`, `applyHousingRelief_`, `applyHousingReliefBody_` (`householdFormationEngine.js`, relief pass before stress, four self-armed Household_Ledger columns); `civicHousingBurdenCohort_`, `civicCohortForBaseline_` (`civicInitiativeEngine.js`, housing stage-3 cohort at read time + judge narrowed to the baseline city). **Changed:** `freezeCivicStageCohort_` Household_Ledger branch; `updateHouseholdLedgerMove_` lease invariant + refuses owned rows; `processRelocations_` anchors non-rented units (G-EC70); `trackHomeOwnership_` prices on gross, clears relief on purchase; `CIVIC_STAGE_CATALOG_.housing.playable` true (Task 9). Seeds: `civicHousingReliefEnabled` 0, `civicHousingReliefRate` 0.20, `civicHousingCohortMinRenters` 10, `civicDeliverMargin_housing` 0.15. STUB_MAP regenerated.)
**Prior ClockMode breakdown (S105 audit):** ENGINE 509, GAME 91, CIVIC 46, MEDIA 29, LIFE 0

---

## Arc Engine Investigation (S83, Phase 22.2)

All 37 arcs stuck at phase "early" despite tension ≥3. Diagnostic logging added to `eventArcEngine_` v3.7.
- Phase progression code is correct: `early→rising (t≥3)→peak (t≥5)→decline (t≤4)→resolved (t≤1.5)`
- Staleness pruning (8+ cycles at early) also not firing
- Tension IS changing between cycles, confirming engine runs
- Root cause likely deployment drift — all code synced via `clasp push` S83
- Batch report found: `involvedCitizens` hardcoded to `[]` in `v3preLoader.js:208`, arcs excluded from desk packets

---

## Known Classification Issues (updated S106)

| Issue | Count | Description |
|-------|-------|-------------|
| `LIFE` mode citizens | 0 | S105 audit found 0 LIFE-mode citizens on live sheet. Previously 25. Likely reclassified during S94 recovery. |
| MED+CIV double flag | 3 | Undefined behavior — both flags trigger the same exclusions |
| GAME + no flags | 7 | Get GAME micro-events but classified as generic public-figure type |
| Tier 1-2 with zero processing | varies | Any Tier 1-2 with conflicting flag/mode |
| **RESOLVED (S106):** UNI/MED/CIV flag check | 9 files | Flag comparison fixed from `=== "y"` to `.startsWith("y")`. Skip gates now fire correctly. Deployed to GAS. |
| **RESOLVED (S94):** MEDIA mode | 16→29 | Bay Tribune journalists processed by `generateMediaModeEvents_`. Count updated S105 (29 on live sheet). |

---

## ctx.summary Field Health (Audit 2026-03-26, Rev 2)

### Connected Pipelines (verified working)

| Chain | Writer | Field | Reader |
|-------|--------|-------|--------|
| Career → Economic | runCareerEngine.js | `S.careerSignals` | economicRippleEngine.js |
| Economic → Migration | economicRippleEngine.js | `S.economicMood` | applyMigrationDrift.js |
| Pattern → Downstream | applyPatternDetection.js | `S.patternFlag` | 9+ reader files |

Note: All engine files use `var S = ctx.summary`. Grep for `S.fieldName`, not `ctx.summary.fieldName`.

### Orphaned Fields (written but never read — WARNING)

| Field | Writer | Line(s) | Notes |
|-------|--------|---------|-------|
| `patternCalendarContext` | applyPatternDetection.js | 36, 46 | Always {} |
| ~~`storylineUpdates`~~ | ~~updateStorylineStatusv1.2.js~~ | — | **REMOVED S407 — this field never existed.** The file writes no ctx field at all (verified by grep for the name, `ctx.summary` and `S.`), and nothing reads it across `phase*/`, `scripts/`, `lib/`. A phantom row that made a pure sheet-writer look like a ctx producer. |
| `arcResolutions` | processArcLifeCyclev1.js | 200 | File deleted engine.142 S419 (arc loop retired S313) |
| `arcPhaseChanges` | processArcLifeCyclev1.js | 201 | File deleted engine.142 S419 (arc loop retired S313) |
| `advancementResults` | processAdvancementIntake.js | 53 | |
| `chicagoPopulation` | generateChicagoCitizensv1.js | 161 | chicagoCitizens array IS read |

### Math.random() Fallbacks (determinism risk)

| File | Line | Status |
|------|------|--------|
| ~~generateGenericCitizens.js~~ | ~~96~~ | ~~**FIXED S120**~~ — generator DISABLED S205; throw guard preserved on file but cycle-path off |
| generationalEventsEngine.js | 105, 111 | **FIXED S120** — logs warning |
| v2DeprecationGuide.js | 202 | Open — deprecated helper |

Full audit: `docs/engine/tech_debt_audits/2026-03-26.md`
