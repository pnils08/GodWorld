# Engine Stub Map

**Generated:** 2026-12-18 by `scripts/stubEngine.js` (mechanical scan — no LLM, no memory).

**Purpose:** Per-function ctx footprint + sheet targets + RNG usage across every engine JS file. Regenerate with `node scripts/stubEngine.js` after any engine change.

**Reverse index (field/sheet → functions):** [[ENGINE_STUB_REVERSE]] + `ENGINE_STUB_REVERSE.json`

**Entrypoint:** [[COUPLING_INDEX]]

**Convention:** `S.X` is an alias for `ctx.summary.X` used throughout the engine.

---

## Phase 1: Config + Time (`phase01-config/`)

### advanceSimulationCalendar.js
- **advanceSimulationCalendar_(ctx)**
  Reads: S.cycleId, S.holidayPriority, S.weather, S.weatherMood
  Writes: S.absoluteCycle, S.creationDayAnniversary, S.cycleInMonth, S.cycleOfYear, S.cycleRef, S.godWorldYear, S.holiday, S.holidayDetails, S.holidayLabel, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.isWeekend, S.month, S.season, S.simDay, S.simMonth, S.simYear, S.weather, S.weatherMood
  Config: ctx.config.cycleCount
  Sheets: Simulation_Calendar
  RNG: ctx.rng / safeRand_(ctx)

- **inWorldStamp_(ctx)**
  Reads: S.absoluteCycle, S.cycle, S.cycleRef

- **simYearFromCycle_(cycle)**

- **simYearOf_(ctx, cycle)**
  Reads: S.absoluteCycle, S.cycleId, S.simYear
  Config: ctx.config.cycleCount

### canonNeighborhoodLoader.js
- **loadCanonNeighborhoods_(ctx)**
  Writes: S.canonHoodCount, S.canonHoods, S.neighborhoodAdjacency
  Sheets: Neighborhood_Map

- **buildAdjacencyFromSheet_(ctx, raw)**
  Reads: S.canonHoods

- **getAdjacentHoods_(ctx, hood)**
  Reads: S.neighborhoodAdjacency

- **parseSceneTags_(hood, raw)**

- **getHoodCharacter_(ctx, hood)**
  Reads: S.canonHoods

- **getHoodScenes_(ctx, hood)**
  Reads: S.canonHoods

- **hoodSceneWeight_(ctx, hood, tag)**

- **hoodsWithScene_(ctx, tag)**
  Reads: S.canonHoods

- **hoodNamesWithScene_(ctx, tag)**

- **hoodTexturePool_(ctx, rawHood, byCharacter, bespokeByHood, caller)**

- **getHoodWeatherZone_(ctx, hood)**
  Reads: S.canonHoods

- **getHoodAttention_(ctx, hood)**
  Reads: S.canonHoods

- **eventHoodOrNull_(ctx, name)**

- **countTrackedByHood_(ctx)**
  Reads: S.canonHoods

- **getHoodHeadcount_(ctx, hood)**
  Reads: S.canonHoods, S.hoodHeadcount
  Writes: S.hoodHeadcount

- **hoodFloorDeficit_(ctx, hood)**
  Config: ctx.config.hoodCitizenFloor

- **underFloorHoods_(ctx)**

- **getDistrictHoods_(ctx, districtId)**
  Reads: S.canonHoods

- **getCanonNeighborhoods_(ctx)**
  Reads: S.canonHoods

- **getCoreSimNeighborhoods_(ctx)**
  Reads: S.canonHoods

- **isCanonNeighborhood_(ctx, name)**
  Reads: S.canonHoods

- **resolveHoodOrChild_(ctx, name)**
  Reads: S.canonHoods

### engine94SheetContract.js
- **ensureEngine160Config_(ss)**
  Sheets: World_Config

- **ensureEngine213Config_(ss)**
  Sheets: World_Config

- **ensureEngine192Config_(ss)**
  Sheets: World_Config

- **ensureEngine396Config_(ss)**
  Sheets: World_Config

- **ensureEngine286Config_(ss)**
  Sheets: World_Config

- **ensureEngine221Config_(ss)**
  Sheets: World_Config

- **ensureEngine209Config_(ss)**
  Sheets: World_Config

- **ensureEngine290Config_(ss)**
  Sheets: World_Config

- **ensureEngine275Config_(ss)**
  Sheets: World_Config

- **ensureEngine369Config_(ss)**
  Sheets: World_Config

- **ensureEngine390Config_(ss)**
  Sheets: World_Config

- **ensureEngine95Config_(ss)**
  Sheets: World_Config

- **ensureEngine272Config_(ss)**
  Sheets: World_Config

- **ensureEngine349Config_(ss)**
  Sheets: World_Config

- **ensureEngine276Config_(ss)**
  Sheets: World_Config

- **ensureEngine338Config_(ss)**
  Sheets: World_Config

- **ensurePipeline125Config_(ss)**
  Sheets: World_Config

- **ensureEngine387Config_(ss)**
  Sheets: World_Config

- **ensureEngine391Config_(ss)**
  Sheets: World_Config

- **ensureEngine393Config_(ss)**
  Sheets: World_Config

- **ensureEngine413Config_(ss)**
  Sheets: World_Config

- **engine374BandProblems_(normalized)**

- **ensureEngine374Config_(ss)**
  Sheets: World_Config

- **civicStandStart_(ctx)**
  Config: ctx.config.civicStandStartCycle

- **civicFailingPhaseWord_(phase)**

- **civicStandingRow_(stage, status, cycle, standStart)**

- **civicStandPhase_(phase, priorPhase)**

- **ensureCivic51Config_(ss)**
  Sheets: World_Config

- **parseCivicMold_(text)**

- **parseCivicMoldStand_(text)**

- **civicMoldStands_(ctx)**

- **civicMolds_(ctx)**

- **civicMayorSignConfig_(source)**

- **civicMotionSignGated_(cfg, voteCycle)**

- **civicMotionStart_(cfg, r)**

- **ensureEngine356Config_(ss)**
  Sheets: World_Config

- **ensureEngine271Config_(ss)**
  Sheets: World_Config

- **ensureEngine254Config_(ss)**
  Sheets: World_Config

- **ensureEngine404Config_(ss)**
  Sheets: World_Config

- **ensureCivic55VisitConfig_(ss)**
  Sheets: World_Config

- **ensureEngine176Config_(ss)**
  Sheets: World_Config

- **ensureEngine178Config_(ss)**
  Sheets: World_Config

- **ensureEngine148Config_(ss)**
  Sheets: World_Config

- **ensureEngine161Config_(ss)**
  Sheets: World_Config

- **ensureEngine157Config_(ss)**
  Sheets: World_Config

- **ensureEngine96Config_(ss)**
  Sheets: World_Config

- **inspectEngine94Config_(values, seedList)**

- **inspectEngine94CivicHeader_(header)**

- **readEngine94CivicHeader_(sheet)**

- **ensureEngine94SheetContract_(ss)**
  Sheets: Civic_Office_Ledger, World_Config

- **ensureEngine135Config_(ss)**
  Sheets: World_Config

- **ensureEngine133Config_(ss)**
  Sheets: World_Config

### godWorldEngine2.cycleCount.test.js
- **check(name, cond)**

- **mkCtx(sheetValue, opts)**
  Sheets: Engine_Errors

### godWorldEngine2.js
- **logEngineError_(ctx, phase, error)**
  Reads: S.auditIssues, S.cycleId, S.engineErrorCount
  Writes: S.auditIssues, S.engineErrorCount
  Sheets: Engine_Errors

- **computeShortHash_(input)**

- **safePhaseCall_(ctx, phaseName, fn)**

- **recordPhaseTiming_(ctx, phaseName, ms, ok)**
  Reads: S.phaseTimings
  Writes: S.phaseTimings

- **emitPhaseTimings_(ctx)**
  Reads: S.cycleId, S.phaseTimings

- **fireGuardRefuse_(ss, cycleId, message)**

- **readFireGuardConfig_(ss)**
  Sheets: World_Config

- **clearFireRecordAfterRollback()**

- **admitCycleFire_(ss, webOpts, nowMs, allOpts)**

- **assertFireConfigLoaded_(ctx, fire)**
  Config: ctx.config.cycleCount

- **assertFireAdvanced_(ctx, fire, advanceOk)**
  Reads: S.cycleId

- **closeCycleFire_(fire, threw, ss, flushErr)**
  Sheets: World_Config

- **runRecordLogLines_(raw)**

- **writeRunRecord_(ss, fire, outcome)**
  Reads: S.auditIssues, S.engineErrorCount
  Sheets: Engine_Run_Log
  RNG: ctx.rng / safeRand_(ctx)

- **runWorldCycle(opts)**

- **runWorldCycleLocked_(ss, fire)**
  Reads: S.auditIssues, S.careRule, S.citizenEvents, S.cityEvents, S.contractSeeds, S.domainPresence, S.engineErrorCount, S.eveningSports, S.mediaEffects, S.mediaIntake, S.nightlife, S.nightlifeVolume, S.rippleEvents, S.storyHooks, S.storylineHealth, S.undockedFeedEntries
  Writes: S.transitStorySignals, S.validationReport
  RNG: ctx.rng / safeRand_(ctx)

- **loadConfig_(ctx)**

- **advanceWorldTime_(ctx)**
  Writes: S.cycleId
  Config: ctx.config.cycleCount

- **flushCacheAndVerify_(ctx, fire)**

- **checkExecutorStats_(ctx, fire)**

- **verifyCycleCountPersisted_(ctx)**
  Reads: S.cycleId
  Sheets: World_Config

- **repairCycleCount_(ctx, sheet, rowNum, expected, sawValue)**

- **updateWorldPopulation_(ctx)**
  Reads: S.cityDynamics, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsCity, S.sportsSeason, S.weather, S.worldEvents, S.worldPopulation
  Writes: S.worldPopulation
  Sheets: World_Population
  RNG: ctx.rng / safeRand_(ctx)

- **padStart_(str, targetLength, padChar)**

- **processIntake_(ctx)**
  Reads: S.cycle, S.cycleId, S.intakeProcessed
  Writes: S.intakeProcessed
  Sheets: Generic_Citizens, Intake, LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

- **normalizeIntakeCategory_(raw)**

- **buildIntakeSalaryPools_(ctx)**

- **drawIntakeProfile_(pools, category, givenRole, rng)**

- **existsInLedger_(ledgerValues, first, last)**

- **updateNamedCitizens_(ctx)**
  Reads: S.citizensUpdated
  Writes: S.citizensUpdated

- **writeDigest_(ctx)**
  Reads: S.auditIssues, S.citizensUpdated, S.cityDynamics, S.cityEvents, S.civicLoad, S.cycleId, S.cycleWeight, S.cycleWeightReason, S.eveningFood, S.eveningMedia, S.eveningSports, S.eventsGenerated, S.famousPeople, S.intakeProcessed, S.migrationDrift, S.nightlife, S.patternFlag, S.shockFlag, S.storySeeds, S.streamingTrend, S.weather, S.worldEvents
  Sheets: Riley_Digest

- **runDryRunCycle()**
  Reads: S.cycleId

- **computePhase42PerWriter_(ctx)**

- **replayCycle(cycleId)**

- **runCyclePhases_(ctx)**
  Reads: S.careRule, S.citizenEvents, S.cityEvents, S.compressedLine, S.contractSeeds, S.cycleSummary, S.domainPresence, S.eveningSports, S.mediaEffects, S.nightlife, S.nightlifeVolume, S.rippleEvents, S.storyHooks, S.storylineHealth, S.undockedFeedEntries
  Writes: S.transitStorySignals, S.validationReport
  RNG: ctx.rng / safeRand_(ctx)

### initSimulationLedger.js
- **initSimulationLedger_(ctx)**
  Sheets: Simulation_Ledger

### loadPreviousEvening.js
- **mirrorCarryForwardToSheet_(ctx, key, json, cycle)**
  Sheets: Carry_Forward_Store

- **readCarryForwardFromSheet_(ctx, key, beforeCycle)**
  Sheets: Carry_Forward_Store

- **saveCarryForwardBlob_(ctx, key, json, cycle)**

- **loadCarryForwardBlob_(ctx, key, cycleId)**

- **assertCarryForwardPresent_(ctx)**
  Config: ctx.config.cycleCount

- **carryForwardCycleId_(ctx)**
  Config: ctx.config.cycleCount

- **loadPreviousEvening_(ctx)**
  Reads: S.previousEvening
  Writes: S.previousEvening

- **loadPreviousCycleState_(ctx)**
  Reads: S.previousCycleState
  Writes: S.previousCycleState

- **seedCarriedEconomicMood_(S)**
  Reads: S.economicMood, S.previousCycleState
  Writes: S.economicMood, S.economicMoodDesc

- **seedCarriedNeighborhoodEconomies_(ctx, S)**
  Reads: S.neighborhoodEconomies
  Writes: S.neighborhoodEconomies

- **seedCarriedFranchiseWeight_(ctx, S)**
  Reads: S.franchiseWeight
  Writes: S.franchiseWeight, S.franchiseWeightCarry

- **seedCarriedStorySeeds_(ctx, S)**
  Reads: S.contractSeedsCarried

- **seedListEstablished_(S, mixBit)**
  Reads: S.activityObservations

- **seedCarriedSeedList_(ctx, S, key, field, label, mixBit)**

- **storySeedsCarryFault_(ctx, key, target, event, message)**

- **seedCarriedActivityObservations_(ctx, S)**
  Reads: S.activityObservations
  Writes: S.activityObservations

- **seedCarriedRelocationFlow_(ctx, S)**
  Reads: S.previousRelocationFlow
  Writes: S.previousRelocationFlow

- **seedCarriedHospitalAdmitCarry_(ctx, S)**

- **seedCarriedArrestCarry_(ctx, S)**

- **seedCarriedCareVisitCarry_(ctx, S)**

- **seedCarriedCareJusticeCarry_(ctx, S, key, field, label)**

- **seedCarriedCityDynamics_(ctx, S)**
  Reads: S.previousCityDynamics
  Writes: S.previousCityDynamics

- **restoreCarriedRipples_(S)**
  Reads: S.economicRipples, S.initiativeRipples, S.previousCycleState
  Writes: S.economicRipples, S.initiativeRipples

## Phase 2: World State (`phase02-world-state/`)

### applyCityDynamics.js
- **hoodProfile_(ctx, hood)**
  Reads: S.neighborhoodState

- **hoodCharacterRowValid_(row)**

- **hoodCharacterBase_(profile)**

- **applyCityDynamics_(ctx)**
  Reads: S.absoluteCycle, S.activityObservations, S.approvalNeighborhoodEffects, S.cityCapacity, S.cityDynamics, S.cityDynamicsLag, S.commuteInbound, S.contractSeedsCarried, S.crimeByNeighborhood, S.crimeEvents, S.crimeSpikes, S.cycleId, S.editionNeighborhoodEffects, S.editionSentimentBoost, S.eventsGenerated, S.holiday, S.holidayPriority, S.initiativeImplementationEffects, S.initiativeNeighborhoodEffects, S.isCreationDay, S.isFirstFriday, S.manualDynamicsInputs, S.mediaCount, S.mediaCoverage, S.neighborhoodDemographics, S.neighborhoodDynamics, S.neighborhoodEconomies, S.neighborhoodState, S.neighborhoodWeather, S.previousCityDynamics, S.previousCycleState, S.resetDynamicsMomentum, S.season, S.shockFlag, S.sportsCity, S.sportsSeason, S.sportsSentimentBoost, S.sportsWeek, S.storySeeds, S.storySeedsCarried, S.weather, S.weatherEvents, S.worldEvents
  Writes: S.activityObservations, S.cityDynamics, S.cityDynamicsCapacity, S.cityDynamicsLag, S.crimeByNeighborhood, S.neighborhoodCharacterBase, S.neighborhoodDemographics, S.neighborhoodDynamics, S.previousCityDynamics, S.previousNeighborhoodDynamics, S.resetDynamicsMomentum, S.storySeedSignals
  Config: ctx.config.cityCapacity, ctx.config.cycleCount, ctx.config.manualDynamicsInputs

- **getNeighborhoodDynamics_(ctx, neighborhood)**
  Reads: S.cityDynamics, S.neighborhoodDynamics

### applyEditionCoverageEffects.js
- **applyEditionCoverageEffects_(ctx)**
  Reads: S.civicVoiceSentiment, S.cycle, S.cycleId, S.domainCooldowns, S.editionSentimentBoost, S.sentiment
  Writes: S.domainCooldowns, S.editionCoverageEffects, S.editionCoverageTriggers, S.editionDomainBalance, S.editionNeighborhoodEffects, S.editionSentimentBoost
  Sheets: Edition_Coverage_Ratings

- **findCoverageCol_(headers, possibleNames)**

- **coverageReactionDetail_(e, currentCycle)**

### applyEditionCoverageEffects.test.js
- **assert(name, cond)**

- **run(rows, cycle)**
  Reads: S.rippleEvents

### applyInitiativeImplementationEffects.js
- **loadCivicVoiceSentiment_(ctx)**
  Reads: S.cycle, S.cycleId
  Writes: S.civicVoiceSentiment

- **isBaylightInitiative_(name)**

- **sportsHasOpenedBaylight_(S)**
  Reads: S.sportsZones

- **initiativePhaseIntensity_(phase)**

- **civicTendFactor_(t)**

- **getCivicTendDials_(ctx)**

- **applyInitiativeImplementationEffects_(ctx)**
  Reads: S.absoluteCycle, S.civicMotionLanded, S.civicStandRead, S.civicUpkeep, S.cycleId, S.initiativeDisbursement, S.initiativeImplementationEffects, S.initiativeImplementationTriggers, S.initiativeNeighborhoodEffects, S.previousCycleState, S.sentiment, S.sportsZones
  Writes: S.civicMotionLanded, S.civicStandRead, S.civicStanding, S.civicUpkeep, S.initiativeDisbursement, S.initiativeHealthRelief, S.initiativeImplementationEffects, S.initiativeNeighborhoodEffects, S.initiativeRenewalCredits, S.initiativeSpend, S.schoolStandingLift, S.sentiment, S.treasury
  Config: ctx.config.cycleCount, ctx.config.treasuryOpeningBalance, ctx.config.treasuryWeeklyAllocation
  Sheets: City_Treasury, Initiative_Tracker

- **getCivicSpendDials_(ctx)**

- **planRenewalCredit_(input)**

- **civicUpkeepNeed_(input)**

- **civicUpkeepDraw_(ctx, treasury, input)**
  Reads: S.canonHoods

- **planInitiativeSpend_(input)**

- **getCivicDisburseDials_(ctx)**

- **buildDisbursementSlice_(ctx, pending)**
  Reads: S.canonHoods

- **readTreasuryLedger_(rows)**

- **cityRevenueConfig_(ctx)**

- **taxDayDue_(ctx, cycle, cfg, lastCycle)**
  Reads: S.cycleOfYear

- **businessTaxRateToday_(ctx, cycle)**
  Reads: S.treasury

- **cityFine_(income, level, cfg)**

- **cityChargeNetWorth_(row, iNW, iDebt, amount)**

- **postTreasuryRevenue_(ctx, counterparty, amount, note, allowZero)**
  Reads: S.treasury
  Sheets: City_Treasury

- **cityHoodMultipliers_(demand, floor)**

- **planMotionEffect_(cfg, r)**

- **civicMotionCost_(mold, proposingOffice, hoodsStr)**

- **motionChannelLanding_(key, plan, funded)**

- **motionHealthIntensity_(plan, funded)**

- **treasuryDraw_(balance, amount)**

- **treasuryMoney_(n)**

- **treasuryFundedBeforeOpening_(openedCycle, signCycle, voteCycle)**

- **treasuryIsVotedProgram_(status, mayoral)**

- **findImplCol_(headers, possibleNames)**

- **initiativePrevPhaseFor_(prevPhases, enginePhaseMoves, initKey)**

### applySeasonWeights.js
- **applySeasonalWeights_(ctx)**
  Reads: S.cycleOfYear, S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.isWeekend, S.mediaEffects, S.previousCycleState, S.season, S.sportsAtmosphereEnabled, S.sportsCity, S.sportsSeason, S.sportsSource, S.weatherMood
  Writes: S.creationDayActive, S.seasonal

### applySportsSeason.js
- **applySportsSeason_(ctx)**
  Reads: S.activeSports, S.baylightOpenings, S.cycle, S.cycleId, S.franchiseWeight, S.sportsSeason, S.sportsSeasonByTeam, S.sportsWeek
  Writes: S.activeSports, S.baylightOpenings, S.sportsAtmosphereEnabled, S.sportsCity, S.sportsFeedEntries, S.sportsFeedSeasonType, S.sportsSeason, S.sportsSeasonByTeam, S.sportsSeasonOakland, S.sportsSource, S.sportsWeek, S.sportsZones
  Config: ctx.config.sportsStateOakland, ctx.config.sportsState_Oakland

- **readOaklandFeedEntries_(ctx, currentCycle)**
  Sheets: Oakland_Sports_Feed

- **deriveSportsWeekFromFeed_(entries, history, currentCycle)**

- **sportsLensDepth_(raw)**

- **deriveSportsIntensity_(weeks, history, lensHistory, openings, currentCycle, weights)**

- **getColVal_(row, colIdx)**

- **sportsRecordText_(raw, tz)**

- **sportsFeedTimeZone_(ssOrSheet)**

- **normalizeOaklandFeedTeam_(value)**
  Reads: S.sportsSeason, S.sportsWeek

- **canonicalSportsPhase_(rawSeasonType)**

- **deriveSeasonByTeamFromFeed_(entries)**

- **deepestSportsPhase_(byTeam)**

- **describeSeasonByTeam_(byTeam)**

- **deriveBaylightOpenings_(ctx, currentCycle)**
  Sheets: Oakland_Sports_Feed

- **deriveSportsZones_(opened)**

- **deriveActiveSportsFromFeed_(entries)**

- **buildActiveSportsFromOverride_(oaklandState)**

- **applySportsFeedTriggers_(ctx)**
  Reads: S.cycle, S.cycleId, S.franchiseWeight, S.sentiment, S.sportsAftermath, S.sportsFeedEntries, S.sportsSentimentBoost, S.sportsWeek
  Writes: S.sportsAftermath, S.sportsEventTriggers, S.sportsSentimentBoost
  Sheets: Oakland_Sports_Feed

- **processFeedSheet_(sheet, currentCycle, weeks, history, entries)**

- **feedMoments_(entries, weeks)**

- **canonicalFeedTrigger_(value)**

- **reduceFeedTeamState_(data, cols, uptoCycle, feedTz)**

- **feedTeamShare_(state, wk)**

- **parseWinPercentage_(record)**

- **parseStreakBonus_(streak)**

- **parseFanSentiment_(val)**

- **parseMediaProfile_(val)**

- **parseEconomicFootprint_(val)**

- **parseCommunityInvestment_(val)**

- **parseFranchiseStability_(val)**

- **findColumnIndex_(headers, possibleNames)**

### applyWeatherModel.js
- **hoodWeatherProfile_(ctx, hood)**

- **hoodWeatherDials_(ctx)**

- **marineAffinity_(front)**

- **drawZoneWeather_(w, zr)**

- **weatherExposedHoods_(ctx, dialKey, zoneList)**

- **applyWeatherModel_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.cycleOfYear, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.neighborhoodWeather, S.previousCycleState, S.previousSeason, S.season, S.simMonth, S.weather, S.weatherEventPools, S.weatherEvents, S.weatherFrontTracking, S.weatherSummary, S.weatherTracking
  Writes: S.hoodWeatherTracking, S.neighborhoodWeather, S.previousSeason, S.weather, S.weatherEventPools, S.weatherEvents, S.weatherFrontTracking, S.weatherMood, S.weatherSummary, S.weatherTracking
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  RNG: ctx.rng / safeRand_(ctx)

- **normalizeWeatherType_(type)**

- **getBaseWeatherEvents_(weatherType)**

- **getWeatherEvent_(ctx, preferSpecial)**
  Reads: S.weatherEventPools
  RNG: ctx.rng / safeRand_(ctx)

- **getNeighborhoodWeatherEvent_(ctx, neighborhood)**
  Reads: S.weatherEventPools
  RNG: ctx.rng / safeRand_(ctx)

- **getWeatherEventModifier_(ctx, eventCategory)**
  Reads: S.weatherMood

- **hasWeatherCondition_(ctx, condition)**
  Reads: S.isCreationDay, S.isFirstFriday, S.weatherEvents, S.weatherMood, S.weatherTracking

- **getNeighborhoodTemp_(ctx, neighborhood)**
  Reads: S.neighborhoodWeather, S.weather

- **getTransitWeatherModifier_(ctx)**
  Reads: S.weather

- **getCrimeWeatherModifier_(ctx)**
  Reads: S.weather, S.weatherTracking

- **getFrontMediaName_(ctx, frontStateOverride, strengthOverride)**
  Reads: S.weather

- **getWeatherMediaBrief_(ctx)**
  Reads: S.weather, S.weatherSummary, S.weatherTracking

### calendarChaosWeights.js
- **applyChaosCategoryWeights_(ctx)**
  Reads: S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsAtmosphereEnabled, S.sportsSeason, S.weatherMood
  Writes: S.chaosCategoryMap, S.chaosCategoryWeights

### calendarStorySeeds.js
- **applySeasonalStorySeeds_(ctx)**
  Reads: S.cityDynamics, S.creationDayAnniversary, S.cycleOfYear, S.economicMood, S.holiday, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.weather, S.weatherMood, S.worldEvents
  Writes: S.seasonalStorySeeds

### commuteFlowEngine.js
- **buildCommuteFlows_(ctx)**
  Reads: S.commuteFlows
  Writes: S.commuteFlowStats, S.commuteFlows, S.commuteInbound, S.hoodEmployerDepth
  Sheets: Business_Ledger

- **commuteInboundExternal_(S, hood)**
  Reads: S.commuteFlows

- **commuteOriginsFor_(S, hood, minWorkers)**
  Reads: S.commuteFlows

- **indexOfStr_(arr, v)**

### getSimHoliday.js
- **getSimHoliday_(cycleOfYear)**

- **getSimHolidayDetails_(cycleOfYear)**

- **isFirstFridayCycle_(cycleOfYear)**

- **getCycleOfYear_(absoluteCycle)**

- **getGodWorldYear_(absoluteCycle)**

### getsimseason.js
- **getSimSeason_(month)**

- **getSeasonFromCycle_(cycleOfYear)**

### loadEventContentLedger.js
- **parseContentConditions_(raw)**

- **contentLedgerHashStep_(h, s)**

- **contentLedgerPoolRowKey_(poolKey)**

- **contentLedgerPoolWeightOf_(poolWeights, poolKey)**

- **loadEventContentLedger_(ctx)**
  Reads: S.contentLedger
  Writes: S.contentLedger
  Sheets: Event_Content_Ledger

- **loadUndockedFeed_(ctx)**
  Reads: S.cycle, S.undockedBoard, S.undockedFeedEntries, S.undockedPilotNight, S.undockedPilots
  Writes: S.undockedBoard, S.undockedFeedEntries, S.undockedPilotNight, S.undockedPilots
  Config: ctx.config.cycleCount, ctx.config.undockedGamePointsFrom
  Sheets: Undocked_Feed

### loadNeighborhoodState.js
- **hoodRentFromIncome_(ctx, medianIncome, hoodShare)**
  Config: ctx.config.hoodRentShare

- **loadNeighborhoodState_(ctx)**
  Reads: S.neighborhoodState
  Writes: S.neighborhoodState, S.neighborhoodStateCount
  Sheets: Neighborhood_Map

- **hoodAdmits_(hoodState, wealthLevel)**

### updateTransitMetrics.js
- **transitDials_(ctx)**

- **transitDayMult_(context)**

- **transitCrewClass_(roleType)**

- **transitStaffing_(ctx)**

- **transitChaosCarry_(S, cycle)**
  Reads: S.previousCycleState

- **transitChaosWords_(outcome)**

- **transitStationShares_(ctx, demographics, dials, stations)**
  Reads: S.canonHoods, S.commuteInbound, S.neighborhoodState

- **transitCorridorBase_(S, dials)**
  Reads: S.canonHoods, S.neighborhoodDynamics

- **transitCorridorBaseFor_(corridor, cb, dials)**

- **transitBaseCauses_(context, missing)**

- **updateTransitMetrics_Phase2_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamicsCapacity, S.commuteFlows, S.holiday, S.holidayLabel, S.holidayNeighborhood, S.holidayPriority, S.isFirstFriday, S.isWeekend, S.previousCycleState, S.season, S.sportsWeek, S.transitMetrics, S.transitState, S.weather
  Writes: S.transitMetrics, S.transitStaffing, S.transitState
  RNG: ctx.rng / safeRand_(ctx)

- **calculateStationMetrics_(station, context, demographics, rng)**

- **intersectHoods_(a, b)**

- **factorsString_(context, causes)**

- **rowCauses_(allMetrics)**

- **calculateCorridorTraffic_(corridor, context, rng)**

- **calculateRidershipModLocal_(context)**

- **calculateTrafficModLocal_(context)**

- **loadPreviousCycleEvents_(ctx, currentCycle)**
  Sheets: WorldEvents_V3_Ledger

- **summarizePrevCycleEvents_(worldEvents)**

- **gameDayHoodsFor_(S)**

- **gameDayLoadByHood_(S)**
  Reads: S.sportsWeek

- **gameDayLoadAt_(hoods, load)**

- **initiativeTransitEffects_(S)**
  Reads: S.initiativeImplementationEffects

- **countMajorEvents_(worldEvents)**

- **isGameDay_(ctx)**

- **sumRidership_(stationMetrics)**

- **avgOnTime_(stationMetrics)**

- **avgTraffic_(corridorMetrics)**

- **generateStationNotes_(station, ridership, onTime, gameDayHere, base)**

- **generateCorridorNotes_(context, traffic, gameDayHere)**

- **generateTransitAlerts_(stationMetrics, corridorMetrics, context)**

- **createTransitSignalChain_(detected, value, context)**

- **transitDriversPhrase_(factors)**

- **alertsWithCauses_(alerts, causes)**

- **getTransitStorySignals_(ctx)**
  Reads: S.transitMetrics

## Phase 3: Population (`phase03-population/`)

### applyDemographicDrift.js
- **applyDemographicDrift_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsAtmosphereEnabled, S.sportsCity, S.sportsSeason, S.weather, S.weatherEvents, S.weatherMood, S.worldEvents, S.worldPopulation
  Writes: S.demographicDrift, S.employmentDistress, S.hospitalTalkback, S.migrationClamps
  Sheets: World_Population
  RNG: ctx.rng / safeRand_(ctx)

- **businessDistressShare_(ctx, S)**
  Reads: S.previousCycleState
  Sheets: Business_Ledger

- **readHospitalCensusTail_(ctx, cfg)**
  Reads: S.absoluteCycle, S.cycleId
  Sheets: Care_Justice_Census

- **hospitalStrainCfg_(cfg, key, lo, hi, whole)**

- **hospitalTalkbackError_(ctx, err)**

- **cfgNum_(ctx, cfg, key, defaultValue)**

- **pushMissingConfigWarning_(ctx, key, defaultValue)**
  Reads: S._configMissingWarnings, S.auditIssues
  Writes: S._configMissingWarnings, S.auditIssues

- **sportsEconomyLabel_(econ, city)**

### deriveDemographicDrift.js
- **deriveDemographicDrift_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.civicLoadScore, S.demographicDrift, S.economicMood, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.nightlifeVolume, S.shockFlag, S.sportsAtmosphereEnabled, S.sportsSeason, S.storyHooks, S.textureTriggers, S.weatherMood, S.worldEvents
  Writes: S.demographicDriftFactors, S.demographicDriftLabel, S.demographicDriftSummary

### finalizeWorldPopulation.js
- **finalizeWorldPopulation_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.cycleId, S.cycleWeight, S.cycleWeightReason, S.holiday, S.migrationDrift, S.patternFlag, S.season, S.shockFlag, S.sportsSeason, S.weather, S.worldEvents
  Sheets: World_Population

### generateCrisisBuckets.js
- **crisisNameChannel_(evidence)**

- **crisisNameFromDomain_(hood, domainTag)**

- **crisisArcName_(hood, evidence)**

- **crisisNamed_(arc, body)**

- **pushCrisisLifecycleEvent_(ctx, arc, stage, description, severity, cycle)**
  Reads: S.eventsGenerated, S.worldEvents
  Writes: S.eventsGenerated, S.worldEvents

- **rememberCrisis_(S, arc, cycle)**
  Reads: S.crisisMemory, S.cycleRef
  Writes: S.crisisMemory

- **lastCrisisIn_(S, hood)**
  Reads: S.crisisMemory

- **generateCrisisBuckets_(ctx)**
  Reads: S.absoluteCycle, S.auditIssues, S.crisisMemory, S.cycleId, S.cycleRef, S.eventArcs, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.neighborhoodState, S.previousCycleState, S.season, S.sportsSeason, S.transitState, S.weatherEvents, S.worldEvents
  Writes: S.auditIssues, S.crisisArcsActive, S.crisisMemory, S.crisisMemoryActive, S.eventArcs, S.eventsGenerated, S.worldEvents
  Config: ctx.config.cycleCount
  Sheets: Event_Arc_Ledger

- **getResolutionConditions_(category)**

### generateCrisisSpikes.js
- **crisisSpikeDescription_(domain, severity, neighborhood)**

- **generateCrisisSpikes_(ctx)**
  Reads: S.cityDynamics, S.cycleId, S.economicMood, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsCity, S.sportsSeason, S.sportsWeek, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eventsGenerated, S.worldEvents
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **crisisHoodWeight_(ctx, hood)**
  Reads: S.neighborhoodState

### generateMonthlyDriftReport.js
- **generateMonthlyDriftReport(ssOverride)**
  Sheets: World_Drift_Report, World_Population

### updateCityTier.js
- **cityTierFor_(fameScore, mediaCount, spread, trend)**

### updateCrimeMetrics.js
- **updateCrimeMetrics_Phase3_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamics, S.crimeLag, S.enforcement, S.mediaCount, S.mediaCoverage, S.neighborhoodDynamics, S.neighborhoodState, S.season, S.storySeeds, S.weather, S.worldEvents
  Writes: S.crimeLag, S.crimeMetrics
  Config: ctx.config.enforcement
  RNG: ctx.rng / safeRand_(ctx)

- **crimeLevelFrom_(prev, levelKey, indexKey, seed)**

- **crimeMedian_(arr)**

- **crimeCityMedianLevels_(currentMetrics)**

- **crimeCityMedianDemo_(demographics, hoods)**

- **crimeClampLevel_(n)**

- **crimeCapPush_(n)**

- **crimeResidentFactor_(neighborhood, residents, advanced)**

- **crimeCityMeanResidents_(demographics, neighborhoods)**

- **crimeKindShares_(levelProperty, levelViolent, levelQoL)**

- **crimeKindCarryParse_(cell)**

- **crimeKindSplit_(count, shares, carryCell, caps)**

- **crimeAddCitizenIncident_(ctx, hood, kind, cleared)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.crimeMetrics, S.crimeMetricsRowCells, S.cycleId

- **calculateNeighborhoodCrime_(neighborhood, profile, demo, prev, context, events, advanced, rng)**

- **calculateCityWideFromMap_(metricsMap)**

- **calculateCityWideCategoriesFromMap_(metricsMap)**

- **derivePatrolStrategy_(ctx, S)**
  Reads: S.patrolStrategy
  Config: ctx.config.patrolStrategy

- **clamp01_(n)**

- **buildCrimeAdjacencyGraph_(S)**
  Reads: S.neighborhoodAdjacency

- **crimeHotspotScore_(m)**

- **crimeHotspotThreshold_(metricsMap, hoods)**

- **computeHotspotPressure_(currentMetrics, adjacency, hoods)**

- **calculateCrimeHotspots_(metricsMap, adjacency)**

- **deriveReportingSignal_(input)**

- **buildCrimeReaderContext_(metricsMap, hotspots, cityWide, categoryCityWide, prevIncidents, policingCapacity, patrolStrategy, shifts)**

- **applyHoodLifeQuality_(context, demographics, nState, hoods)**

- **derivePolicingCapacity_(cfg, hoodCount)**

- **computeCityEnforcementLoad_(policingCapacity, predictedCityIncidents)**

- **updateCrimeLagState_(S, demographics, neighborhoodDynamics)**
  Reads: S.crimeLag

- **getNeighborhoodLag_(S, neighborhood)**
  Reads: S.crimeLag

### updateNeighborhoodDemographics.js
- **updateNeighborhoodDemographics_(ctx)**
  Reads: S.cycleId, S.demographicDrift, S.demographicDriftFactors, S.holiday, S.initiativeHealthRelief, S.isCreationDay, S.isFirstFriday, S.neighborhoodDemographics, S.neighborhoodEmploymentWeights, S.neighborhoodIllnessWeights, S.previousRelocationFlow, S.sportsAtmosphereEnabled, S.sportsSeason, S.worldPopulation
  Writes: S.demographicShifts, S.demographicShiftsCount, S.neighborhoodDemographics
  Config: ctx.config.cycleCount, ctx.config.employmentFallbackRate, ctx.config.illnessFallbackRate
  RNG: ctx.rng / safeRand_(ctx)

- **tieHoodTableToCity_(demographics, previous, cityPopulation)**

- **relocationTransfer249_(prevFlow, appliedMigration, shareWeights)**

- **buildHoodIllnessWeights_(ctx, S, demographics)**
  Reads: S.crimeMetrics, S.neighborhoodState, S.weatherEvents

- **buildHoodEmploymentWeights_(ctx, S, demographics)**
  Reads: S.hoodEmployerDepth, S.neighborhoodState

- **buildNeighborhoodDemographicModifiers_(holiday, isFirstFriday, isCreationDay, sportsSeason)**

- **schoolDriftMedian_(arr)**

- **schoolDriftConfig_(ctx)**

- **schoolMoneyDial_(ctx, key, min, max, integerOnly)**

- **schoolQuarterDue_(ctx, cycle, quarterCycles, offset, lastCycle)**
  Reads: S.cycleOfYear

- **schoolRentRatios_(ctx)**
  Reads: S.neighborhoodState

- **driftNeighborhoodEducation_(ctx, demographics)**
  Reads: S.crimeMetrics, S.initiativeNeighborhoodEffects, S.neighborhoodState, S.schoolStandingLift
  Writes: S.schoolDrift

## Phase 4: Events (`phase04-events/`)

### buildCityEvents.js
- **buildCityEvents_(ctx)**
  Reads: S.cityDynamics, S.cityEventDetails, S.cityEvents, S.cycleId, S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.neighborhoodDynamics, S.neighborhoodEconomies, S.season, S.sportsAtmosphereEnabled, S.sportsSeason, S.storySeeds, S.weather, S.weatherMood, S.worldEvents
  Writes: S.cityEventDetails, S.cityEvents, S.cityEventsCalendarContext
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: Heritage_Ledger
  RNG: ctx.rng / safeRand_(ctx)

### careJusticeService.js
- **careJusticeRate_(config, key)**

- **careJusticeNumber_(value, field, hood, positive)**

- **careJusticeAdmitCarryIn_(carried, hood, label)**

- **careJusticeAdmitSplit_(sick, admitRate, carryIn)**

- **careJusticeOariConfig_()**

- **careJusticeOariHoods_(ctx, initiativeId)**
  Reads: S.absoluteCycle, S.civicUpkeep, S.cycleId
  Config: ctx.config.cycleCount
  Sheets: Initiative_Tracker

- **careJusticeLogUnknownHoods_(deployed, hoodSet, cycle)**

- **careJusticeResidentIndex_(ctx)**

- **careJusticeTrackedByHood_(ctx)**

- **runCareJusticeDemand_(ctx)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.crimeMetrics, S.crimeMetricsRowCells, S.cycleId, S.neighborhoodDemographics, S.previousArrestCarry, S.previousCareVisitCarry, S.previousHospitalAdmitCarry, S.worldPopulation
  Writes: S.careJusticeDemand
  Config: ctx.config.careJusticeExposureDial, ctx.config.cycleCount

- **careJusticeOtherResident_(demand, trackedIntakesByHood, everyHood)**

### chaosCarsEngine.js
- **chaosDesk_(vehicleName, scope)**

- **chaosMoodNegative_(scope, outcome)**

- **chaosEclPick_(ctx, rng, family, vehicleName, outcomeName, fallback)**
  Reads: S.chaosEclDraws
  Writes: S.chaosEclDraws

- **chaosHitAgain_(S, cycle, hood, outcomeName)**
  Reads: S.previousCycleState

- **chaosTicketFine_(ctx, row, cycle, cfg)**

- **chaosChargeGravity_(outcome)**

- **chaosEventId_(rng)**

- **pickFromArrayChaos_(rng, arr)**

- **weightedPickChaos_(rng, items, weightFn)**

- **pickEventCount_(rng)**

- **chaosLoopScopes_(vehicle)**

- **chaosLoopWeight_(vehicle)**

- **pickVehicle_(rng, configs)**

- **rollOutcome_(rng, vehicle, scope, target)**

- **sampleMagnitude_(rng, impact)**

- **impactsForScope_(vehicle, scope, outcomeName)**

- **chaosConfigsForCycle_(ctx, configs)**
  Reads: S.transitStaffing

- **chaosTransitServedHoods_()**

- **chaosTransitStationsFor_(hood)**

- **pickCitizenTarget_(rng, ctx, vehicle)**

- **chaosCitizenTargetAt_(ctx, r)**

- **loadBusinessRows_(ctx)**
  Sheets: Business_Ledger

- **pickBusinessTarget_(rng, ctx)**

- **loadNeighborhoodNames_(ctx)**
  Sheets: Neighborhood_Map

- **pickNeighborhoodTarget_(rng, ctx, vehicle)**

- **pickCareJusticeTarget_(rng, ctx, scope, vehicle)**
  Reads: S.careJusticeDemand

- **writeCitizenEvent_(ctx, target, vehicle, outcome, cycle, text)**
  Sheets: LifeHistory_Log

- **accumulateBusinessEvent_(ctx, bizId, bizEvent)**
  Reads: S.chaosBusinessFold
  Writes: S.chaosBusinessFold

- **accumulateNeighborhoodFold_(ctx, hood, impacts, magnitudesByColumn)**
  Reads: S.chaosNeighborhoodFold
  Writes: S.chaosNeighborhoodFold

- **readChaosNeighborhoodStore_(ctx)**

- **writeChaosNeighborhoodStore_(fold, ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **resolveChaosNeighborhoodFold_(ctx)**
  Reads: S.chaosNeighborhoodFold
  Writes: S.chaosNeighborhoodFold

- **pickTargetByScope_(rng, ctx, scope, vehicle)**

- **runChaosEvent_(ctx, rng, cycle, vehicle, scope, target, friction, label)**
  Reads: S.chaosCarsEvents, S.chaosHitsThisCycle, S.chaosTransit, S.contractSeeds, S.hospitalEvents, S.judicialEvents, S.storySeeds, S.tier1ChaosEvents
  Writes: S.chaosCarsEvents, S.chaosHitsThisCycle, S.chaosTransit, S.hospitalEvents, S.judicialEvents, S.tier1ChaosEvents

- **chaosLog1p_(x)**

- **chaosBinomial_(rng, n, p, vehicle, hood)**

- **runChaosNamedPass_(ctx, rng, cycle, configs, friction)**
  Reads: S.careJusticeDemand

- **runChaosCarsEngine_(ctx)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.chaosBusinessFold, S.chaosCarsEvents, S.cycle, S.cycleId, S.tier1ChaosEvents, S.weatherEvents
  Writes: S.chaosCarsEvents, S.chaosTransit, S.tier1ChaosEvents
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **chaosShipFactor_(t, weeks)**

- **runChaosShip_(ctx, rng, cycle, configs)**
  Reads: S.chaosCarsEvents, S.previousCycleState
  Writes: S.chaosCarsEvents, S.chaosShip
  Config: ctx.config.chaosShipChancePerCycle

- **chaosShipWorldEvent_(ctx, cycle, ep, vehicle, starting, rng)**
  Reads: S.worldEvents
  Writes: S.worldEvents

- **chaosEventText_(vehicle, outcome, target, scope)**

- **writeChaosFrictionLog_(ctx, cycle, friction)**
  Writes: S.chaosFriction

### chaosCarsEngine.test.js
- **assert(label, cond, detail)**

- **rngFrom(seed)**

- **makeCtx(seed)**
  Sheets: Business_Ledger

- **reset()**
  Reads: S.chaosTransit
  Sheets: Business_Ledger, LifeHistory_Log, Neighborhood_Map

### faithEventsEngine.js
- **runFaithEventsEngine_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamics, S.season, S.simMonth, S.weather, S.worldEvents
  Writes: S.faithEvents, S.worldEvents
  RNG: ctx.rng / safeRand_(ctx)

- **generateOrgEvents_(org, context, rng)**

- **generateInterfaithEvents_(organizations, context, rng)**

- **detectCrisisConditions_(worldEvents, sentiment)**

- **formatFaithEventDescription_(event)**

- **countEventsByType_(events)**

- **shuffleFaithOrgs_(arr, rng)**

### generateGameModeMicroEvents.js
- **mulberry32GameMode_(seed)**

- **generateGameModeMicroEvents_(ctx)**
  Reads: S.careRule, S.cityDynamics, S.cycleId, S.engine299, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.sportsAtmosphereEnabled, S.sportsSeason, S.weather, S.worldEvents
  Writes: S.engine299, S.eventsGenerated, S.gameModeMicroEventDetails, S.gameModeMicroEvents
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### generateGenericCitizenMicroEvent.js
- **generateGenericCitizenMicroEvents_(ctx)**
  Reads: S.careRule, S.cityDynamics, S.cycleId, S.economicMood, S.engine299, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.microEvents, S.neighborhoodState, S.neighborhoodWeather, S.previousEvening, S.season, S.sportsAtmosphereEnabled, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.engine299, S.eventsGenerated, S.microEvents
  Config: ctx.config.cycleCount, ctx.config.householdCarriesChildOn, ctx.config.rngSeed, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### generationalEventsEngine.js
- **initRng_(ctx, cycle)**
  Config: ctx.config.rngSeed
  RNG: ctx.rng / safeRand_(ctx)

- **rand_(ctx)**
  RNG: ctx.rng / safeRand_(ctx)

- **chance_(ctx, p)**

- **pick_(ctx, arr)**

- **hospitalPriorStatusForDischarge_(ctx, popId)**
  Sheets: Hospital_Ledger

- **runGenerationalEngine_(ctx)**
  Reads: S.cycleId, S.generationalEvents, S.holiday, S.holidayPriority, S.hospitalEvents, S.isCreationDay, S.isFirstFriday, S.month, S.season, S.sportsSeason, S.storyHooks, S.weatherEvents
  Writes: S.generationalEvents, S.hospitalEvents, S.retireeCatchUp, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: Household_Ledger

- **processHealthLifecycle_(ctx, popId, name, currentStatus, duration, age, tier, cause, neighborhood, cycle, cal)**

- **getSeasonalLimits_(cal)**

- **graduationTradeTrack_(skillTags)**

- **graduationFourYearAt_(ctx)**
  Config: ctx.config.graduationFourYearAt

- **graduationCredential_(current, schoolQuality, skillTags, fourYearAt)**

- **hasGraduated_(lifeHistory)**

- **checkGraduation_(ctx, popId, age, lifeHistory, tier, cal)**

- **checkWedding_(ctx, popId, age, lifeHistory, cal, hasHousehold)**

- **checkBirth_(ctx, popId, age, lifeHistory, cal, hasHousehold, marital, hhType)**

- **createChildRow_(ctx, parentRowIdx, cycle)**
  Sheets: Family_Relationships, Household_Ledger, LifeHistory_Log

- **formSingleParentHousehold_(ctx, motherRowIdx, cycle)**
  Sheets: Family_Relationships, Household_Ledger

- **checkPromotion_(ctx, popId, age, lifeHistory, tier, tierRole, cal)**

- **checkRetirement_(ctx, popId, age, lifeHistory, tier, cal)**

- **pensionShareFor_(ctx, clockMode)**

- **applyRetirementLife_(ctx, row, tier, ix)**

- **retireeCatchUpDials_(ctx)**

- **retireeOldTitle_(title)**

- **retireeCatchUpLine_(title)**

- **retireeLoggedRetirements_(ctx)**
  Sheets: LifeHistory_Log

- **runRetireeCatchUp_(ctx, dials, ix, cycle, cal)**

- **checkDeath_(ctx, popId, age, lifeHistory, tier, cal)**

- **checkHealthEvent_(ctx, popId, age, lifeHistory, cal, neighborhood)**
  Reads: S.demographicDrift, S.neighborhoodDemographics
  Config: ctx.config.illnessFallbackRate

- **buildAdmissionCause_(ctx, admitStatus, healthResult, cal, works)**

- **triggerBirthCascade_(ctx, parentId, parentName, neighborhood, cycle, cal)**
  Reads: S.pendingCascades
  Writes: S.pendingCascades

- **triggerPromotionCascade_(ctx, promotedId, result, cycle)**
  Reads: S.relationshipBonds

- **arcInvolvedCitizens_(ctx, subjectPopId)**

- **triggerRetirementCascade_(ctx, retiredId, name, tierRole, neighborhood, cycle, cal)**
  Reads: S.eventArcs
  Writes: S.eventArcs

- **triggerDeathCascade_(ctx, deceasedId, name, tier, tierRole, neighborhood, cycle, cal)**
  Reads: S.eventArcs, S.pendingCascades, S.relationshipBonds
  Writes: S.eventArcs, S.pendingCascades

- **youthComesOfAge_(row, iMarital, birthYear, age)**

- **widowSurvivingSpouse_(ctx, deceasedId)**

- **generateGenerationalSummary_(ctx)**
  Reads: S.generationalEvents, S.pendingCascades
  Writes: S.generationalSummary

- **applyMilestone_(ctx, row, iLife, iLastU, milestone, name, popId, neighborhood, cycle, cal)**
  Reads: S.generationalEvents
  Sheets: LifeHistory_Log

- **getOrdinal_(n)**

- **createGenerationalBond_(ctx, citizenA, citizenB, bondType, source, arcId, neighborhood, notes)**
  Reads: S.relationshipBonds
  Writes: S.relationshipBonds

### worldEventsEngine.js
- **pickWeightedSafe_(cats, rng)**

- **worldEventsEngine_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamics, S.civicLoad, S.cycleId, S.eventSuppression, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.migrationDrift, S.nightlifeVolume, S.patternFlag, S.previousCycleState, S.recoveryLevel, S.seasonal, S.shockFlag, S.sportsSeason, S.sportsSource, S.weather, S.worldEvents
  Writes: S.eventsGenerated, S.worldEvents, S.worldEventsCalendarContext
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: WorldEvents_Ledger
  RNG: ctx.rng / safeRand_(ctx)

## Phase 5: Citizens (`phase05-citizens/`)

### applyBusinessDynamics.js
- **bizRowFields_(row, iTags, iRole)**

- **bizHoodMix_(ctx, hood)**
  Sheets: Business_Ledger

- **heritageBusinessField_(ctx, memberRows, stakeRow, iTags, iRole, hood, unit)**

- **heritageBusinessBirth_(field, familyName, stakeNetWorth)**

- **bizSectorClass_(sector)**

- **bizParseGrowth_(v)**

- **bizParseRevenue_(v)**

- **bizDynamicsConfig_(ctx)**

- **bizCoverageDeviation_(S)**
  Reads: S.activityObservations, S.cycle, S.cycleId, S.editionSentimentBoost

- **bizVitalityMedian_(ns)**

- **bizNightlifeMedian_(ns)**

- **bizIsBar_(sector)**

- **bizMayorApproval_(ctx)**
  Sheets: Civic_Office_Ledger

- **bizClamp_(n, lo, hi)**

- **bizTaxLevy_(storedRevenue, rate)**

- **noteVentureClosedOwners_(ctx, keyPersonnelCell, bizName, cycle)**

- **bizOwnerDials_(ctx, keyPersonnelCell)**

- **bizFmtPts_(x)**

- **bizFmtMoney_(x)**

- **bizWeekFactors_(cycle, before, d, cfg, spot)**

- **bizDriftOne_(cfg, biz, prevState, inputs, cycle)**
  Reads: S.weather

- **bizHoodNum_(v)**

- **bizHoodScores_(ns, cfg)**

- **bizMedian_(arr)**

- **bizIsFranchise_(id, sector)**

- **chaosHoodSign_(fold)**

- **bizShipOffset_(ship, sector, echoShare)**

- **applyBusinessDynamics_(ctx)**
  Reads: S.absoluteCycle, S.businessTax, S.canonHoods, S.chaosBusinessFold, S.chaosCarsEvents, S.chaosNeighborhoodFold, S.chaosShip, S.cycleId, S.hoodSpots, S.initiativeNeighborhoodEffects, S.neighborhoodState, S.previousCycleState, S.sportsWeek, S.treasury, S.weather, S.worldEvents
  Writes: S.bizIdByName, S.bizOpenIds, S.businessClosures, S.businessDeclines, S.businessDynamicsState, S.businessTax, S.hoodBusinessMomentum, S.hoodSpots, S.sportsWeekBars, S.worldEvents
  Config: ctx.config.cycleCount
  Sheets: Business_Ledger

- **archiveClosedBusinesses_(ctx)**
  Reads: S.businessClosures, S.cycleId
  Config: ctx.config.cycleCount
  Sheets: Business_Archive, Business_Ledger

### applyBusinessDynamics.test.js
- **gitShowOrNull(hash, rel)**

- **skipNoGit(hash, what)**

- **assert(label, cond, detail)**

- **ctxWith(o)**
  Reads: S.businessClosures, S.businessDeclines, S.businessDynamicsState, S.businessTax, S.initiativeNeighborhoodEffects, S.sportsWeek, S.sportsWeekBars, S.worldEvents
  Sheets: Business_Ledger, Civic_Office_Ledger, Initiative_Tracker

### applyGameNightMoments.js
- **gameNightMoodKey_(mood)**

- **gameNightMoodLookup_(table, mood)**

- **gameNightBucket_(entry, hotCold)**

- **parseNamesUsed_(entry)**

- **gameNightNameKey_(s)**

- **sportLineFor_(text, team)**

- **sportsQuestionText_(entry)**

- **sportsTriggerWord_(entry)**

- **sportsBioNow_(existing, sentence, cycle)**

- **postCareerIncome_(ctx, tier)**

- **sportsRetire_(ctx, row, cols, team, cycle, write, ri)**

- **sportsBedAlreadyFiled_(ctx, popId, cycle)**
  Reads: S.hospitalEvents

- **sportsInjure_(ctx, row, cols, team, cycle, entry, popId, name)**
  Reads: S.hospitalEvents
  Writes: S.hospitalEvents

- **sportsReturn_(ctx, row, cols, cycle, popId, name)**
  Reads: S.hospitalEvents
  Writes: S.hospitalEvents

- **sportsNamedRoute_(eventType, cls)**

- **sportsStaffTeams_(employerBizId, roleType)**

- **applyGameNightMoments_(ctx)**
  Reads: S.careRule, S.cycleId, S.sportsFeedEntries, S.sportsWeek
  Writes: S.sportsWeekReach
  Config: ctx.config.cycleCount, ctx.config.householdCarriesChildOn
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### applyNamedCitizenSpotlight.js
- **applyNamedCitizenSpotlights_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.economicMood, S.engineEvents, S.eventArcs, S.holiday, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.patternFlag, S.shockFlag, S.sportsCity, S.sportsSeason, S.weatherMood, S.worldEvents
  Writes: S.namedSpotlights, S.spotlightStats

### bondEngine.js
- **loadNeighborhoodsFromSheet_(ctx)**
  Sheets: Neighborhood_Map

- **resolveCitizenName_(ctx, raw)**

- **buildBondKeySet_(bonds)**

- **getBondKey_(citizenA, citizenB)**

- **loadBondDials_(ctx)**

- **bondDial_(key)**

- **runBondEngine_(ctx)**
  Reads: S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.relationshipBonds, S.relationshipBondsSevered, S.sportsSeason
  Writes: S.pendingConfrontations, S.relationshipBonds

- **ensureBondEngineData_(ctx)**
  Reads: S.careRule, S.citizenEvents, S.cycleActiveCitizens, S.eventArcs, S.storySeeds, S.worldEvents
  Writes: S.cycleActiveCitizens
  Sheets: Simulation_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **mintedRetireeIncome_(ctx, occupation, seed)**

- **mintedRetireeTitle_(occupation)**

- **findColIndex_(headers, possibleNames)**

- **bondMomentKey_(a, b, bondType)**

- **bondsFromSharedMoments_(ctx)**
  Reads: S.cycleId, S.relationshipBonds, S.sharedMoments
  Writes: S.bondsFromMoments, S.relationshipBonds
  Config: ctx.config.cycleCount

- **updateExistingBonds_(ctx)**
  Reads: S.cityDynamics, S.cycleActiveCitizens, S.cycleId, S.previousCycleState, S.relationshipBonds, S.sharedMoments, S.sportsCity
  Writes: S.bondMomentsUnstepped
  Config: ctx.config.cycleCount, ctx.config.householdCarriesChildOn
  RNG: ctx.rng / safeRand_(ctx)

- **bondJobFamily_(role)**

- **bondCompatibility_(dataA, dataB, ctx)**

- **bondSpouseQuality_(dataA, dataB, ctx)**

- **bondWealthTerm_(wlA, wlB)**

- **bondProsperityTerm_(ctx, hoodA, hoodB)**
  Reads: S.neighborhoodState

- **processFaithJoins_(ctx)**
  Reads: S._faithJoinRipple, S.cycleId, S.faithExposures
  Writes: S._faithJoinRipple, S.faithJoins
  Config: ctx.config.cycleCount
  Sheets: Faith_Organizations
  RNG: ctx.rng / safeRand_(ctx)

- **bondProximity_(ctx)**
  Reads: S.neighborhoodAdjacency

- **detectNewBonds_(ctx)**
  Reads: S.cycleActiveCitizens, S.cycleId, S.holidayLabel, S.sportsCity, S.sportsZones
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **lastConfrontationCycle_(notes)**

- **checkConfrontationTriggers_(ctx)**
  Reads: S.cycleId, S.relationshipBonds, S.sportsCity
  Config: ctx.config.cycleCount

- **applyAllianceBenefits_(ctx)**
  Reads: S.relationshipBonds
  Writes: S.allianceBenefits
  Config: ctx.config.bondAllyBoostScale

- **generateBondSummary_(ctx)**
  Reads: S.pendingConfrontations, S.relationshipBonds
  Writes: S.bondSummary

- **makeBond_(citizenA, citizenB, bondType, origin, domainTag, neighborhood, intensity, cycle, notes, ctx)**

- **generateBondId_(ctx)**
  Reads: S.relationshipBonds
  RNG: ctx.rng / safeRand_(ctx)

- **bondExists_(ctx, citizenA, citizenB)**
  Reads: S.relationshipBonds, S.relationshipBondsSevered

- **getRivalryIntensity_(ctx, citizenA, citizenB)**
  Reads: S.relationshipBonds

- **parseTierLevel_(tierRole)**

- **getBondCitizenArc_(ctx, citizenId)**
  Reads: S.eventArcs

- **bondUnderTruce_(bond)**

- **rollFeudEnding_(ctx, bond)**
  RNG: ctx.rng / safeRand_(ctx)

- **endFeud_(ctx, bond, outcome, cycle)**
  Reads: S.feudsEnded, S.storyHooks
  Writes: S.feudsEnded, S.storyHooks

- **resolveRivalry_(ctx, bondId, outcome)**
  Reads: S.cycleId, S.relationshipBonds
  Config: ctx.config.cycleCount

- **spouseNetWorthFor_(ctx, citizenNetWorth, hood, seed)**
  Reads: S.neighborhoodState

- **hoodEducationFreq_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **bondInWorldStamp_(cycle)**

- **noteBondConnectionShift_(ctx, bond, tag, cycle)**
  Reads: S.bondDialCounts, S.bondDialLined
  Writes: S.bondDialCounts, S.bondDialLined

- **appendBondLifeLine_(ctx, ledgerIdx, tag, text, cycle, withPop)**
  Config: ctx.config.householdCarriesChildOn
  Sheets: LifeHistory_Log

- **bondTraitOf_(ctx, popId, trait)**

- **bondDialPos_(ctx, popId, dial)**

- **bondPairFactor_(ctx, popA, popB, dial)**

- **bondWarmthFactor_(ctx, popA, popB)**

- **bondFamilyFactor_(ctx, popA, popB)**

- **bondFitnessOf_(person)**

- **householdTypeById_(ctx)**
  Sheets: Household_Ledger

- **householdHousingById_(ctx)**
  Sheets: Household_Ledger

- **courtshipHousingBoost_(housingA, housingB)**

- **courtshipTierBoost_(tierA, tierB)**

- **buildBondLedgerIndex_(ctx)**

- **bondCanCourt_(people, pid)**

- **deepenBondToFriendship_(ctx, bond, cycle)**

- **bondPairDivorced_(ctx, bond, A, B)**

- **processRomanceAndMarriage_(ctx)**
  Reads: S.cycleId, S.relationshipBonds, S.storyHooks
  Writes: S.storyHooks
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **marryCitizens_(ctx, bond, A, B, cycle)**
  Reads: S.cycleId, S.storyHooks
  Writes: S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: Family_Relationships, Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **processGCCourtship_(ctx)**
  Reads: S.cycleId, S.relationshipBonds
  Writes: S.relationshipBonds
  Config: ctx.config.cycleCount
  Sheets: Generic_Citizens
  RNG: ctx.rng / safeRand_(ctx)

- **processGCMarriageLottery_(ctx)**
  Reads: S.cycleId, S.relationshipBonds
  Writes: S.relationshipBonds
  Config: ctx.config.cycleCount
  Sheets: Generic_Citizens
  RNG: ctx.rng / safeRand_(ctx)

- **romanceTriangleIndex_(ctx, bonds)**

- **romanceRivalOf_(ctx, bonds, bond)**

- **romanceSuitorOf_(ctx, bonds, bond, rivalPop)**

- **detectTriangleRivalries_(ctx)**
  Reads: S.cycleId, S.relationshipBonds
  Config: ctx.config.cycleCount

- **createBond_(ctx, citizenA, citizenB, bondType, origin, domainTag, neighborhood, notes)**
  Reads: S.cycleId, S.relationshipBonds
  Writes: S.relationshipBonds
  Config: ctx.config.cycleCount

- **saveV3BondsToLedger_(ctx)**
  Reads: S.cycleId, S.relationshipBonds, S.relationshipBondsLoaded
  Config: ctx.config.cycleCount
  Sheets: Relationship_Bond_Ledger

- **diagnoseBondEngine()**
  Sheets: Relationship_Bonds, Simulation_Ledger

### bondPersistence.js
- **missingBondHeaders_(headers)**

- **asBool_(v)**

- **isLedgerSchema_(headers)**

- **loadRelationshipBonds_(ctx)**
  Reads: S.relationshipBonds, S.relationshipBondsSevered
  Writes: S.relationshipBonds, S.relationshipBondsLoaded, S.relationshipBondsSevered
  Sheets: Relationship_Bonds

- **normalizeBondCitizenId_(ctx, val)**

- **saveRelationshipBonds_(ctx)**
  Reads: S.cycleId, S.relationshipBonds, S.relationshipBondsLoaded, S.relationshipBondsSevered
  Config: ctx.config.cycleCount
  Sheets: Relationship_Bonds

- **getBondCounts_(ctx)**
  Reads: S.relationshipBonds

- **purgeInactiveBonds_(ctx, maxAge)**
  Reads: S.cycleId, S.relationshipBonds
  Writes: S.relationshipBonds
  Config: ctx.config.cycleCount

- **getCitizenBondsFromStorage_(ctx, citizenId)**
  Reads: S.relationshipBonds

- **getBondBetween_(ctx, citizenA, citizenB)**
  Reads: S.relationshipBonds

- **getBondsByNeighborhood_(ctx, neighborhood)**
  Reads: S.relationshipBonds

- **getHottestRivalries_(ctx, limit)**
  Reads: S.relationshipBonds

- **getStrongestAlliances_(ctx, limit)**
  Reads: S.relationshipBonds

- **getBondsByHoliday_(ctx, holiday)**
  Reads: S.relationshipBonds

- **getFirstFridayBonds_(ctx)**
  Reads: S.relationshipBonds

- **getCreationDayBonds_(ctx)**
  Reads: S.relationshipBonds

- **getBondsBySportsSeason_(ctx, sportsSeason)**
  Reads: S.relationshipBonds

- **getFestivalBonds_(ctx)**
  Reads: S.relationshipBonds

- **getSportsRivalries_(ctx)**
  Reads: S.relationshipBonds

- **getOaklandHolidayBonds_(ctx)**
  Reads: S.relationshipBonds

- **getBondsByOrigin_(ctx, origin)**
  Reads: S.relationshipBonds

- **getBondCalendarSummary_(ctx)**

- **migrateBondSchema_(ctx)**
  Reads: S.relationshipBonds

- **upgradeBondSheetSchema_(ctx)**
  Sheets: Relationship_Bonds

### careVisitEngine.js
- **careVisitEligibleIndex_(ctx)**

- **careVisitWordedKinds_(S)**

- **careVisitLine_(ctx, rng, kind)**
  Reads: S.careVisitEclDraws
  Writes: S.careVisitEclDraws

- **runCareVisitPass_(ctx)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.careVisitResult, S.careVisitSources, S.careVisits, S.cycle, S.cycleId, S.season
  Writes: S.careVisitResult, S.careVisits
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### casinoLedgerEngine.js
- **casinoClamp_(n, lo, hi)**

- **casinoRoundMoney_(n)**

- **casinoRoundOdds_(n)**

- **casinoJuicePrice_(fair)**

- **casinoSha1Hex_(s)**

- **casinoWagerId_(placeCycle, popId, marketId, eventId)**

- **casinoWeekly_(income)**

- **casinoTeamsMatch_(teamsUsed, franchiseId)**

- **casinoParseStreak_(streak)**

- **casinoParseSports_(feedEntries, franchiseId)**

- **casinoFindEpisode_(feed, episodeId)**

- **casinoNightWinner_(feed)**

- **casinoPilotRows_(feed, popId)**

- **casinoCycleGate_(target, cycle)**

- **casinoNightNoneReason_(feed)**

- **casinoResolveUndocked_(wager, feed, cycle, gamePointsFrom)**

- **casinoResolveSports_(wager, feed)**

- **casinoResolve_(wager, feeds, cycle)**

- **casinoNetWin_(stake, payout)**

- **casinoApplyMoney_(nw, debt, stake, payout, won)**

- **casinoHouseholdDelta_(weekly, stake, payout, won, savings)**

- **casinoOddsSports_(teamRecord)**

- **casinoPayout_(stake, odds)**

- **casinoStake_(income, netWorth, wealthLevel, rng, posture, tilt)**

- **casinoEligible_(status, age, income, netWorth, employerBizId, marketFamily, isPilot)**

- **casinoDrive_(dialState, traitProfile)**

- **casinoStamp_(cycle)**

- **casinoBetSize_(amount, weekly, mediumPct, largePct)**

- **casinoLine_(status, size, bet)**

- **casinoMoney_(n)**

- **casinoSlipPilot_(wager)**

- **casinoFranchise_(wager)**

- **casinoBetWords_(wager, nameOf)**

- **casinoVoidWhy_(reason, wager, nameOf)**

- **casinoFill_(text, bet)**

- **casinoEclText_(S, keys, wagerId, kind, fallback, bet, need)**
  Reads: S.contentLedger

- **casinoBetLine_(bet)**

- **casinoVoidLine_(bet)**

- **casinoParseOverUnder_(side)**

- **casinoHouseLine_(board, pop, cycle)**

- **casinoSeasonOf_(byTeam, fid)**

- **casinoCol_(header, name)**

- **undockedEligible_(row, li, ageYear)**

- **undockedDrawCast_(ctx, cycle)**
  Reads: S.undockedNextCast
  Writes: S.undockedNextCast
  Config: ctx.config.undockedCastN
  Sheets: Undocked_Draw
  RNG: ctx.rng / safeRand_(ctx)

- **casinoUpcoming_(S, cycle)**
  Reads: S.undockedNextCast

- **casinoCooldown_(history, cycle, weekly)**

- **processCasinoLedger_(ctx, cycle)**
  Reads: S.casinoGates, S.casinoSettlements, S.simYear, S.sportsFeedEntries, S.sportsSeasonByTeam, S.storyHooks, S.undockedBoard, S.undockedFeedEntries, S.undockedPilots
  Writes: S.casinoGates, S.casinoSettlements, S.storyHooks
  Config: ctx.config.undockedGamePointsFrom
  Sheets: Casino_Ledger, Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

### checkForPromotions.js
- **checkForPromotions_(ctx)**
  Reads: S.cityDynamics, S.cycleId, S.economicMood, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsCity, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eventsGenerated, S.hoodFloorWaveCount, S.promotions, S.promotionsCount
  Config: ctx.config.cycleCount
  Sheets: Generic_Citizens, LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

- **placePromotedAdult390_(ctx, newRow, idxL, occ, neigh, seed, cycle, state, age)**
  Reads: S.careerSignals

- **selectFloorWaveRows_(ctx, gVals, gNeigh, gStat, gSex, gEmergedCycle, cycle, rng, gBirthYear, gAge)**
  Config: ctx.config.hoodCitizenFloor, ctx.config.hoodFloorPromotePerCycle

- **waveSexPreference_(ctx)**

### citizenContextBuilder.js
- **ccbSimYear_(ss)**

- **deriveLifeState_(f)**

- **eventClassFromTags_(tags)**

- **isEventEligible_(ls, cls)**

- **buildCitizenContext(identifier, cache)**

- **getWorldState_(ss)**
  Sheets: Event_Arc_Ledger, World_Population

- **findCitizenBase_(ss, identifier)**

- **findInSimulationLedger_(ss, identifier)**
  Sheets: Simulation_Ledger

- **findInGenericCitizens_(ss, identifier)**
  Sheets: Generic_Citizens

- **getLifeHistory_(ss, name, id, cache)**
  Sheets: LifeHistory_Log

- **getRelationships_(ss, name, id, cache)**
  Sheets: Relationship_Bonds

- **getMediaAppearances_(ss, name)**
  Sheets: Citizen_Media_Usage

- **getArcExposure_(ss, neighborhood, currentCycle)**
  Sheets: Event_Arc_Ledger

- **getCulturalStatus_(ss, name)**
  Sheets: Cultural_Ledger

- **deriveVoice_(profile)**

- **deriveSentiment_(profile, worldState)**

- **deriveConcerns_(profile, worldState)**

- **formatCitizenForMediaRoom(identifier)**

- **testCitizenContext()**

- **lookupCitizen(name)**

- **listNamedCitizens()**
  Sheets: Simulation_Ledger

- **diagnoseLedgerStructure()**
  Sheets: Cultural_Ledger, Generic_Citizens, LifeHistory_Log, Relationship_Bonds, Simulation_Ledger, World_Population

- **getCitizensForQuotes(neighborhood, count)**
  Sheets: Generic_Citizens

- **getReturningCitizens(neighborhood, count)**
  Sheets: Citizen_Media_Usage

### civicInitiativeEngine.js
- **isBoardDomain_(policyDomain)**

- **initiativeVoted_(status, mayoralAction, policyDomain)**

- **civicCycleCell_(cell)**

- **civicIsMotionType_(cell)**

- **civicNextBizNum_(ctx)**
  Config: ctx.config.bizIdHighWater
  Sheets: Business_Ledger

- **civicStandUp_(ctx, row, ix, cycle, moldKey, mold, stand)**
  Sheets: Business_Ledger, Community_Programs

- **civicMotionStep_(ctx, row, ix, cycle)**

- **civicMotionOverrideStep_(ctx, row, ix, cycle, cfg, voteCycle)**

- **civicAppendLine_(cell, line)**

- **civicCountBallots_(cell)**

- **civicTrackerUnreadable_(rows, ix)**

- **runCivicInitiativeEngine_(ctx)**
  Reads: S.cityDynamics, S.cycleId, S.grantsThisCycle, S.initiativeEvents, S.storyHooks, S.votesThisCycle
  Writes: S.civicDemographicContext, S.grantsThisCycle, S.initiativeEvents, S.storyHooks, S.votesThisCycle
  Config: ctx.config.cycleCount
  Sheets: Initiative_Tracker
  RNG: ctx.rng / safeRand_(ctx)

- **getCouncilState_(ctx)**
  Sheets: Civic_Office_Ledger

- **getBoardState_(ctx, prefix)**
  Sheets: Civic_Office_Ledger

- **getCouncilStateFromSimLedger_(ctx)**

- **resolveCouncilVote_(ctx, row, header, councilState, sentiment, swingInfo, demoContext, rng, voteOpts)**

- **isSwingVoterAvailable_(voterName, councilState, availableIndMembers)**

- **calculateSwingProbability_(projection, sentiment, isSupermajority)**

- **calculateLeanProbability_(lean, sentiment)**

- **calculateDemographicInfluence_(demoContext)**

- **resolveExternalDecision_(ctx, row, header, sentiment, rng)**

- **resolveVisioningPhase_(ctx, row, header)**

- **applyInitiativeConsequences_(ctx, result, name, type)**
  Reads: S.cityDynamics, S.failedInitiatives, S.initiativeRipples, S.positiveInitiatives
  Writes: S.cityDynamics, S.failedInitiatives, S.initiativeRipples, S.positiveInitiatives

- **applyNeighborhoodRipple_(ctx, initiativeName, direction, affectedNeighborhoods, policyDomain)**
  Reads: S.absoluteCycle, S.cityDynamics, S.cycleId, S.initiativeRipples
  Writes: S.cityDynamics, S.initiativeRipples

- **applyActiveInitiativeRipples_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamics, S.cycleId, S.initiativeRipples
  Writes: S.activeRippleCount, S.activeRipples, S.cityDynamics, S.initiativeRipples

- **createInitiativeTrackerSheet_(ss)**
  Sheets: Initiative_Tracker

- **addSwingVoter2Columns()**
  Sheets: Initiative_Tracker

- **seedInitiativeTracker()**

- **manualRunVote(initiativeId)**
  Reads: S.cityDynamics
  Sheets: Initiative_Tracker, World_Config
  RNG: ctx.rng / safeRand_(ctx)

- **runVoteForInitiative()**

- **seedInitiativeTracker_()**
  Sheets: Initiative_Tracker

- **getInitiativeSummaryForMedia_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount
  Sheets: Initiative_Tracker

- **checkMayoralVeto_(ctx, row, header, voteResult, rng)**
  Reads: S.absoluteCycle, S.cycleId

- **processOverrideVote_(ctx, row, header, councilState, rng)**

- **generateVetoStoryHook_(ctx, row, header, vetoData)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **generateOverrideStoryHook_(ctx, name, overrideResult, mayorName)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **createInitiative_(ctx, spec)**
  Reads: S.cycleId
  Sheets: Initiative_Tracker

- **lookupAuthoringSeat_(ctx, officeId)**
  Sheets: Civic_Office_Ledger

- **applyEngineClockHold_(ctx, row, cycle, engineWillAct, initId, iNextActionCycle, iNotes, iLastUpdated)**

- **engineClockHold_(notes, nextActionCycle, cycle, engineWillAct)**
  Sheets: Neighborhood_Demographics, Neighborhood_Map

- **missingInitiativeStageColumns_(header)**

- **ensureInitiativeStageColumns_(sheet, header)**

- **parseBudgetMoney_(raw)**

- **missingInitiativeBudgetColumns_(header)**

- **ensureInitiativeBudgetColumns_(sheet, header)**

- **ensureInitiativeBuildColumns_(sheet, header)**

- **ensureInitiativeRenewalColumns_(sheet, header)**

- **renewalDryClosePhase_(notes)**

- **renewalMoneyText_(n)**

- **renewalEligibility_(r)**

- **ensureInitiativeLinkColumns_(sheet, header)**

- **planInitiativeBizLinkBackfill_(header, rows)**

- **backfillInitiativeBizLinks_(sheet, header, rows)**

- **planInitiativeOpenSlotsBackfill_(header, rows, startingSlots)**

- **backfillInitiativeOpenSlots_(ctx, sheet, header, rows)**

- **getCivicOpenSlots_(ctx)**
  Config: ctx.config.civicOpenSlots

- **publishCivicOpenSlots_(ctx, header, rows)**
  Reads: S.civicOpenSlots
  Writes: S.civicOpenSlots

- **planInitiativeBudgetBackfill_(header, rows)**

- **backfillInitiativeBudgets_(sheet, header, rows)**

- **civicStageRequirementWith_(catalogByDomain, input)**

- **civicStageRequirement_(input)**

- **civicStageBaselineFrom_(input)**

- **civicDeliveryEdge_(baseline, cohort)**

- **civicDeliveryHoldStep_(input)**

- **civicStallClock_(input)**

- **civicReviveDecision_(input)**

- **getCivicBuildCycles_(ctx, domain)**

- **civicStageStep_(st)**

- **civicBuildOpenStep_(st)**

- **applyCivicBuildOpen_(ctx, row, ix, cycle)**
  Reads: S.initiativeEnginePhaseMoves
  Writes: S.initiativeEnginePhaseMoves

- **applyCivicStageMove_(ctx, row, ix, cycle)**
  Reads: S.initiativeEnginePhaseMoves
  Writes: S.initiativeEnginePhaseMoves

- **applyCivicStageStep_(ctx, row, ix, cycle)**

- **civicTransitStageCohort_(data, observationCycle, canonHoods, stationDefs, resolveHood)**

- **freezeCivicStageCohort_(ctx)**
  Reads: S.canonHoods, S.cycleId
  Writes: S.civicStageCohort
  Config: ctx.config.cycleCount
  Sheets: Initiative_Tracker, Neighborhood_Map

- **getCivicDeliverDials_(ctx, domain)**

- **civicStageCohortFor_(ctx, tab)**
  Reads: S.civicStageCohort

- **applyCivicStageBaseline_(ctx, row, ix)**
  Reads: S.canonHoods, S.cycleId
  Config: ctx.config.cycleCount

- **applyCivicDeliveryStep_(ctx, row, ix, cycle)**

- **applyCivicStallEntry_(ctx, row, ix, cycle)**

- **applyCivicRevival_(ctx, row, ix, cycle)**

- **civicStageHoldRead_(cellValue)**

- **getCivicStallDials_(ctx)**

### crimeVictimEngine.js
- **crimeVictimPoolLines_(S, kind)**
  Reads: S.contentLedger

- **crimeVictimScopes_(row, cols, simYear, hood)**

- **crimeVictimLine_(rng, S, kind, lines, scopes)**
  Reads: S.crimeVictimDraws
  Writes: S.crimeVictimDraws

- **crimeVictimMoney_(ctx, row, cols)**

- **runCrimeVictimPass_(ctx)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.careVisitSources, S.conductEvents, S.crimeMetrics, S.crimeVictimDraws, S.crimeVictimResult, S.crimeVictims, S.cycle, S.cycleId, S.storyHooks
  Writes: S.careVisitSources, S.crimeVictimResult, S.crimeVictims, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### educationCareerEngine.js
- **canonicalEducationWrite_(v)**

- **schoolStageForAge_(age)**

- **careerStageClass_(v)**

- **processEducationCareer_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **deriveEducationLevels_(ctx, rng)**

- **deriveMinorEducationStage_(ctx, cycle)**

- **stampPromotion_(ctx, row, iLife, iLastU, iPop, iFirst, iLast, iNb, iOcc, verb, years, cycle)**
  Sheets: LifeHistory_Log

- **isSportsLayerRow_(row, iClock, iEcon)**

- **isEngineClockRow_(row, iClock)**

- **deriveCareerStageFromAge_(age, yearsInCareer, currentStage)**

- **updateCareerProgression_(ctx, cycle, rng)**

- **detectCareerMobility_(ctx, cycle, rng)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **schoolDial_(ctx, key, min, max)**

- **settleDials_(ctx)**

- **readSchoolRoll_(ss)**

- **hardFamilyWeek_(rec, hoodNow, rowByPop, iStatus, iDebt)**

- **missedK8Pass_(ss, ctx, cycle, rng, chance)**

- **updateMinorSchoolQuality_(ss, ctx, cycle, rng)**
  Reads: S.heritage
  Sheets: Neighborhood_Demographics

- **classifySettleSector_(sector)**

- **buildSettleBizPool_(ctx)**
  Sheets: Business_Ledger

- **settleSkillTag_(role)**

- **catalogRoleKey_(roleText)**

- **roleTagFor_(roleText)**

- **isChildRole_(roleText)**

- **isSettleField_(tag)**

- **skillTagField_(tag)**

- **roleFieldOf_(roleText)**

- **setCurrentField_(tagsStr, newField)**

- **tagsMatchCategory_(tagsStr, cat)**

- **settleYouthCounts_(lifeHistory)**

- **settleField_(ownTag, parents, hoodCats, cityCats, youthCounts, rng)**

- **settleFieldClause_(pick)**

- **eduRank_(v)**

- **credentialRank_(v)**

- **settleAdulthood_(ctx, cycle, rng)**
  Reads: S.careerSignals
  Sheets: Household_Ledger

- **checkSchoolQuality_(ss, ctx, cycle)**
  Reads: S.schoolDrift, S.storyHooks
  Writes: S.storyHooks
  Sheets: Neighborhood_Demographics

### generateCitizensEvents.js
- **balanceContentLedgerPoolWeights_(pool)**

- **transitCommuteMass_(pool)**

- **transitChaosTrainHoods_(S)**
  Reads: S.chaosTransit

- **applyGriefPoolWeights_(pool, griefConfig)**

- **hoodReactionSet_(trajectory, mass, neighborhood)**

- **hoodReactionMult_(reactTag, dm)**

- **spotRank_(popId, bizId)**

- **lifeLogEdgeCells_(tags)**

- **spotTag_(tags)**

- **citizenSpotFor_(hoodSpots, popId, pickedId)**

- **citizenSpotLines_(spot)**

- **folkMemoryAdd_(memory, pop, hood, tag, eventCycle)**

- **folkMemorySince_(stamp, cycle)**

- **folkMemoryScopes_(memory, pop, hood, cycle, dialCell, bonds)**

- **clubStreakScopes_(weeks, seasonByTeam)**

- **contentDialTermShare_(t, av)**

- **evalContentConditions_(terms, scopes)**

- **generateCitizensEvents_(ctx)**
  Reads: S.biasIntents, S.bizIdByName, S.bizOpenIds, S.businessClosures, S.canonHoods, S.careRule, S.chaosTransit, S.citizenEventMemory, S.citizenEvents, S.cityDynamics, S.contentLedger, S.crimeByNeighborhood, S.crimeMetrics, S.cycle, S.cycleActiveCitizens, S.cycleId, S.economicMood, S.engine299, S.engine393, S.eventsGenerated, S.faithEvents, S.faithExposures, S.holiday, S.holidayPriority, S.hoodSpots, S.initiativeEvents, S.isCreationDay, S.isFirstFriday, S.localEntities, S.neighborhoodDynamics, S.neighborhoodState, S.neighborhoodWeather, S.previousEvening, S.season, S.sharedMoments, S.sportsAftermath, S.sportsCity, S.sportsFeedEntries, S.sportsSeason, S.sportsSeasonByTeam, S.sportsSentimentBoost, S.sportsWeek, S.sportsWeekBars, S.storyHooks, S.templateCooldowns, S.transitState, S.undockedBoard, S.undockedFeedEntries, S.undockedPilotNight, S.undockedPilots, S.weather, S.worldEvents
  Writes: S.biasIntents, S.citizenEventMemory, S.citizenEvents, S.cycleActiveCitizens, S.engine299, S.engine393, S.eventsGenerated, S.faithExposures, S.folkMemory, S.householdMoments, S.minorsSkippedTexture, S.sharedMoments, S.spotPicks, S.storyHooks, S.templateCooldowns
  Config: ctx.config.cycleCount, ctx.config.eclExclusiveMinLines, ctx.config.eclExclusivePools, ctx.config.folkMemoryWindow, ctx.config.gcSurfaceChance, ctx.config.hoodFloorSurfaceQuota, ctx.config.householdCarriesChildOn, ctx.config.momentWhenByKind, ctx.config.rngSeed, ctx.config.undockedPilotLinesFromNight
  Sheets: Business_Ledger, Community_Programs, Content_Telemetry, Faith_Organizations, Generic_Citizens, LifeHistory_Log, Spot_Picks
  RNG: ctx.rng / safeRand_(ctx)

- **pickUnderFloorGc_(ctx, pool, rng)**

### generateCivicModeEvents.js
- **mulberry32CivicMode_(seed)**

- **generateCivicModeEvents_(ctx)**
  Reads: S.careRule, S.cityDynamics, S.civicLoad, S.crimeMetrics, S.cycleId, S.engine299, S.eventArcs, S.eventsGenerated, S.grantsThisCycle, S.holiday, S.holidayLabel, S.holidayPriority, S.initiativeEvents, S.sportsSeason, S.votesThisCycle, S.weather
  Writes: S.civicModeEventDetails, S.civicModeEvents, S.engine299, S.eventsGenerated
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

- **buildOfficeLookup_(ss)**
  Sheets: Civic_Office_Ledger

### generateGenericCitizens.js
- **gcInitNamePools_()**

- **inferSexFromFirstName_(first)**

- **generateGenericCitizens_(ctx)**
  Reads: S.cityDynamics, S.cycleId, S.economicMood, S.eventsGenerated, S.genericCitizensHoodShortfall, S.holiday, S.isCreationDay, S.isFirstFriday, S.season, S.sportsCity, S.sportsSeason, S.sportsZones, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eventsGenerated, S.genericCitizensDistribution, S.genericCitizensGenerated, S.genericCitizensHoodShortfall, S.newGenericCitizens
  Config: ctx.config.gcPoolFloorFemale, ctx.config.gcPoolFloorMale, ctx.config.gcPoolFloorYouth, ctx.config.gcPoolMaxPerCycle
  Sheets: Generic_Citizens
  RNG: ctx.rng / safeRand_(ctx)

- **feederHoodShortfall_(ctx, genericValues, iNeighborhood, iStatus)**
  Config: ctx.config.hoodCitizenFloor

- **feederHoodWeights_(ctx, coreHoods)**

- **planFeederSlots_(fillCount, deficitF, deficitM, deficitY, youthF, youthM, prefSex)**

### generateMediaModeEvents.js
- **mulberry32MediaMode_(seed)**

- **generateMediaModeEvents_(ctx)**
  Reads: S.careRule, S.cityDynamics, S.civicLoad, S.crimeMetrics, S.cycleId, S.engine299, S.eventArcs, S.eventsGenerated, S.grantsThisCycle, S.holiday, S.holidayLabel, S.holidayPriority, S.sportsSeason, S.sportsSeasonByTeam, S.votesThisCycle, S.weather
  Writes: S.engine299, S.eventsGenerated, S.mediaModeEventDetails, S.mediaModeEvents
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### generateMonthlyCivicSweep.js
- **generateMonthlyCivicSweep(ssOverride)**
  Sheets: Civic_Sweep_Report, Simulation_Ledger, World_Population

### generationalWealthEngine.js
- **processGenerationalWealth_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **debtConfig_(ctx)**

- **debtLean_(netWorth, line, cfg, creditF)**

- **debtDrag_(level, dragF, weekSaving, capShare)**

- **noteDebtDefault_(row, iDS, cycle)**

- **debtDefaultMarked_(dialStateCell, cycle, markCycles)**

- **processBankRate_(ctx, cycle)**
  Reads: S.bankRateDesc, S.previousCycleState
  Writes: S.bankRate, S.bankRateDesc
  RNG: ctx.rng / safeRand_(ctx)

- **creditFactorFor_(nbState, hood)**

- **processMoneyLoop_(ctx, cycle)**
  Reads: S.bankRate, S.jobLosses, S.neighborhoodState, S.storyHooks
  Writes: S.storyHooks
  Sheets: Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **calculateCitizenIncomes_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **hospitalIncomeHit_(status, statusStart, lifeHistory)**

- **setHospitalIncomeState_(lifeHistory, statusStart, hit)**

- **payFloorHold_(ctx)**
  Config: ctx.config.payFloorHold

- **applyTrackedEmployerFloor_(ctx, hold)**
  Sheets: Business_Ledger

- **extractIncomeBand_(lifeHistory)**

- **roleSectorCategory_(roleText)**

- **median_(a)**

- **seedUnit_(s)**

- **jobPayTable_()**

- **payProfileFromRow_(header, row, employerGrowth)**

- **jobReferencePay_(roleText, skillTags, careerStage, seed, profile)**

- **applyUntrackedJobReference_(ctx, hold)**

- **parseKeyPersonnelOwners_(cell)**

- **ownerNameKey_(v)**

- **resolveOwnerRow_(entry, rowByPop, rowByName)**

- **businessProfit_(rev, empCount, avgSalary)**
  Reads: S.sportsWeek

- **clubBooks_(bizId)**

- **clubPayroll_(bizId, employeeCount, sector, ledger, rosterRows)**

- **clubRunningCosts_(ctx, bizId)**

- **clubProfit_(rev, payroll, runningCosts)**

- **applyOwnerDraw_(ctx, cycle)**
  Config: ctx.config.ownerDrawShare
  Sheets: Business_Ledger, Heritage_Ledger, LifeHistory_Log

- **endUnemploymentBenefits_(ctx, cycle, drawRows)**
  Sheets: LifeHistory_Log

- **calculateIncomeFromBand_(incomeBand, tier, rng)**

- **calculateCitizenWealth_(ctx)**

- **deriveWealthLevel_(income, inheritance, netWorth, debt)**

- **netWorthForBand_(band, unit)**

- **processInheritance_(ctx, cycle)**
  Reads: S.generationalEvents, S.storyHooks
  Writes: S.storyHooks

- **getCitizenWealth_(ctx, popId)**

- **findHeirs_(ctx, deceasedId)**

- **findHouseholdSurvivors_(ctx, deceasedId)**

- **distributeInheritance_(ctx, heirs, amountPerHeir, deceasedId, cycle)**

- **recordInheritanceInFamily_(ctx, heirs, amount, deceasedId, cycle)**
  Sheets: Family_Relationships

- **updateHouseholdWealth_(ctx)**
  Sheets: Household_Ledger

- **captureWealthLevels_(ctx)**

- **trackWealthMobility_(ctx, cycle, prevLevels)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **homeBuyChance_(bestTier)**

- **homeMarketRent_(ctx, hood, ownRent)**
  Reads: S.neighborhoodState

- **homeHoodFloorAdmits_(ctx, hood, combinedNW)**
  Reads: S.neighborhoodState

- **homeCarries_(mortgageMonthly, householdIncome, annualTax)**

- **homeAnnualTax_(ctx, price)**
  Config: ctx.config.propertyTaxRate

- **ensureSchoolPathColumn_(sheet, header)**

- **schoolPathPlan_(households)**

- **schoolPrivatePlaceIds_(ctx)**
  Config: ctx.config.schoolPrivateBizIds

- **schoolPrivatePlaceByHood_(ss, ids)**
  Sheets: Business_Ledger

- **collectPrivateSchool_(ss, ctx, cycle)**
  Sheets: Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **S_privateSchoolPublish_(ctx, cycle, results, plan)**
  Writes: S.privateSchools

- **collectPropertyTax_(ss, ctx, cycle)**
  Reads: S.businessTax, S.careJusticeDemand, S.storyHooks, S.treasury
  Writes: S.storyHooks
  Sheets: Household_Ledger

- **homeLifeEventLines_(ctx, members, iLife, iBirth, cycle, tag, text)**

- **trackHomeOwnership_(ss, ctx, cycle)**
  Reads: S.lifeEventDice, S.storyHooks
  Writes: S.homesPurchasedByLine, S.lifeEventDice, S.storyHooks
  Sheets: Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **homeDieOwned_(ctx, hv, rowByPop, cycle, rng, cfg, die, dieText, hc, ic, markCycles)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **logHomeLine_(ctx, row, tag, text, hood, cycle)**
  Sheets: LifeHistory_Log

- **homeSaleProceeds_(st, household)**

- **sellHouseholdHome_(ctx, household, memberPopIds, cycle, opts)**
  Reads: S.heritage, S.homesSoldByLine, S.neighborhoodState, S.storyHooks
  Writes: S.homesSoldByLine, S.storyHooks

- **decrementHeritageHomesLate_(ctx, soldByLine)**
  Sheets: Heritage_Ledger

- **planOwnerMove_(ctx, household, memberRows, unitIncome, destHood)**
  Reads: S.neighborhoodState

- **executeOwnerMove_(ctx, plan, household, memberRows, destHood, cycle)**

- **heritageLineBizCap_(livingN, tier)**

- **heritageLastOpenedFromLife_(lifeText)**

- **heritageStanding_(totalNW, generations, civ, fame, businesses, homes, scandal)**

- **heritageTierFor_(score)**

- **heritageRank_(tierName)**

- **heritageTierByPop_(ss)**
  Sheets: Heritage_Ledger

- **heritageHash8_(s)**

- **ensureHeritageSchema_(ss, ctx)**
  Sheets: Simulation_Ledger

- **updateHeritage_(ss, ctx, cycle)**
  Reads: S.homesPurchasedByLine, S.homesSoldByLine, S.storyHooks
  Writes: S.heritage, S.storyHooks
  Config: ctx.config.bizIdHighWater, ctx.config.householdCarriesChildOn, ctx.config.youthTextureOnlyOn
  Sheets: Business_Ledger, Civic_Office_Ledger, Cultural_Ledger, Family_Relationships, Heritage_Ledger, Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

### householdFormationEngine.js
- **parseJSON(value, defaultValue)**

- **processHouseholdFormation_(ctx)**
  Reads: S.cycleId, S.storyHooks
  Writes: S.householdFormation, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: Family_Relationships, Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **deadParentSet_(ctx)**

- **livingOffcamParentSlots_(parentIds, deadSet)**

- **formCriteriaHouseholds_(ctx, households, cycle)**
  Sheets: Family_Relationships, Household_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **loadCitizens_(ctx)**

- **loadHouseholds_(ss)**
  Sheets: Household_Ledger

- **spousePopOf_(v)**

- **reconcileHouseholds_(ctx, cycle)**
  Sheets: Household_Ledger

- **formNewHouseholds_(ctx, citizens, existingHouseholds, cycle, rng)**
  Sheets: Household_Ledger

- **estimateRent_(neighborhood, ctx)**
  Reads: S.neighborhoodState

- **generateBirths_(ss, citizens, households, cycle)**

- **processMarriages_(ss, citizens, cycle)**

- **applyDivorceEditsToHouseholds_(households, divorces)**

- **divorceCrisisKinds_(row, h, cycle, into)**

- **processDivorces_(ctx, households, cycle)**
  Reads: S.relationshipBonds, S.relationshipBondsLoaded, S.storyHooks
  Writes: S.storyHooks

- **updateHouseholdIncomes_(ctx, households, citizens)**
  Sheets: Household_Ledger

- **buildCitizenMoneyLookup_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **ensureFundGrantColumns_(sheet, header)**

- **planFundDisbursement_(header, rows, program, cycle, hoodOf, savingsOf, outOfWorkOf)**

- **applyFundDisbursement_(ctx, cycle)**

- **applyFundDisbursementBody_(ctx, cycle, out)**
  Reads: S.canonHoods, S.initiativeDisbursement
  Sheets: Household_Ledger, Initiative_Tracker, LifeHistory_Log

- **detectHouseholdStress_(ss, households, outOfWork)**

- **dissolveStressedHouseholds_(ctx, stressedHouseholds, cycle, rng)**
  Sheets: Household_Ledger

- **generateHouseholdFormedHook_(household)**

- **generateHouseholdDissolvedHook_(household)**

- **generateRentBurdenHook_(stressed)**

### judicialLifecycle.js
- **judicialDecidePending_(c, cycle, rates, rng, priorArrests)**

- **judicialServeHeld_(c, cycle)**

- **judicialResolveInvestigation_(c, cycle, rates, rng)**

- **judicialClock_(c, field)**

- **judicialDraw_(rng, c)**

- **judicialClose_(c, cycle, outcome)**

- **judicialEntryType_(name)**

- **loadJudicialRates_(cfg)**

- **admitJudicialReceipt_(events, receipt)**

- **openCaseFromReceipt_(receipt)**

- **countPriorArrests_(cases, popId, arrestCycle, caseId)**

- **advanceCase_(caseIn, cycle, rates, rng, priorArrests)**

- **judicialCaseData_(ctx)**

- **judicialHealthStatus_(status)**

- **judicialPriorStatusForCare_(ctx, popId, from)**
  Reads: S.judicialEvents

- **loadJudicialDismissAfter_(cfg)**

- **judicialCustodyClock_(ctx, cycle)**
  Reads: S.judicialEvents

- **judicialSettleLostPay_(ctx, row, c, cycle, cols, statusBefore)**
  Sheets: LifeHistory_Log

- **judicialSettleFine_(ctx, row, c, cycle, cols, cfg, statusBefore)**
  Sheets: LifeHistory_Log

- **courtKindSharesOk_(shares)**

- **cityCourtRevenue_(ctx, cfg, trackedIntakesByHood)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.cycleId, S.neighborhoodState

- **cityCourtNote_(court)**

- **judicialSetStatus_(ctx, row, status, cycle, iStatus, iStart)**

- **judicialLifecycleReceipt_(c, kind, cycle)**

- **runJudicialLifecycle_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.judicialEvents, S.storyHooks
  Writes: S.judicialEvents, S.storyHooks
  Config: ctx.config.cycleCount

### maneuverEngine.js
- **maneuverConfig_(ctx)**

- **maneuverParseDial_(dialStateStr)**

- **maneuverDials_(dialStateStr, traitProfileStr)**

- **maneuverAmbition_(drive, openness, driveWeight)**

- **maneuverGoal_(householdId, owned, lineageId, lineStatus)**

- **maneuverTierBars_()**

- **maneuverLineNearBar_(line, margin)**

- **maneuverPosture_(cfg, ambition, debtLevel, line)**

- **maneuverApplyPush_(decided, push, cycle)**

- **maneuverGoalPhrase_(goal)**

- **maneuverLine_(posture, goal, reason)**

- **maneuverStamp_(ctx, cycle)**

- **maneuverHouseholds_(ctx)**
  Sheets: Household_Ledger

- **maneuverLines_(ctx)**
  Sheets: Heritage_Ledger

- **maneuverAimWord_(v)**

- **maneuverAimOfIntakeRow_(vrow)**

- **maneuverReadIntakeAims_(values)**

- **maneuverPickAim_(words, hhId, isGame, counts)**

- **maneuverAimSameWord_(a, b)**

- **maneuverPeekAims_(ctx)**
  Sheets: Reflection_Intake

- **maneuverAimKind_(word, hhId)**

- **maneuverAimEligible_(kind, isGame)**

- **maneuverAimCols_(header)**

- **maneuverAimNow_(kind, row, cols, households)**

- **maneuverAimReached_(aim, row, cols, households)**

- **maneuverAimTally_(counts)**

- **maneuverAimStep_(standing, peek, row, cols, hhId, households, isGame, cycle, counts)**

- **maneuverPutAim_(dialObj, aim)**

- **maneuverAimRuled_(result, peek)**

- **maneuverAimOnEntry_(entry, aim, block, counts, cycle)**

- **runManeuverEngine_(ctx)**
  Reads: S.careRule, S.cycleId, S.maneuver
  Writes: S.maneuver
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log

- **maneuverPostureOf_(ctx, popId)**
  Reads: S.maneuver

- **maneuverClimbOdds_(ctx)**

- **maneuverAimHit_(ctx, popId, kind, site)**
  Reads: S.maneuver

- **maneuverAimCount_(ctx, site, hit)**
  Reads: S.maneuver

- **maneuverAimFactor_(ctx, popId, kind, site)**

- **maneuverAtClimb_(ctx, popId, kind, site)**

- **maneuverFactor_(ctx, popId, goalFilter)**

- **maneuverPartnerNarrows_(popId, person, bonds)**

- **maneuverPartnerHit_(ctx, popId, otherPop, bonds)**
  Reads: S.maneuver

- **maneuverPartnerAimFor_(ctx, popId, otherPop, bonds)**

- **maneuverPairAimFactor_(ctx, popA, popB, bonds, site)**

- **maneuverWillingCrossField_(ctx, popId)**
  Config: ctx.config.maneuverClimbBar

- **maneuverAimRowFacts_(ctx, header, row)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **maneuverStoreAimAtDrain_(ctx, header, row, c, pending)**
  Reads: S.maneuver

### mayorVisitEngine.js
- **mayorVisitConfig_(ctx)**

- **mayorVisitLift_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.mayorVisitLift, S.previousCycleState
  Writes: S.mayorVisitLift
  Config: ctx.config.cycleCount, ctx.config.mayorVisitsOn

- **mayorVisitCarryOut_(ctx)**
  Reads: S.mayorVisitCarryOut, S.mayorVisitLift

- **mayorVisitHood_(ctx, name)**

- **mayorVisitWorded_(S, kind)**

- **mayorVisitVenues_(ctx, cfg)**
  Reads: S.baylightOpenings, S.bizOpenIds, S.cityEventDetails, S.faithEvents, S.sportsWeek

- **mayorVisitPopIdFromOffice_(ctx)**
  Sheets: Civic_Office_Ledger

- **runMayorVisits_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.mayorVisitCarryOut, S.mayorVisitEclDraws, S.mayorVisitResult, S.mayorVisits
  Writes: S.mayorVisitCarryOut, S.mayorVisitEclDraws, S.mayorVisitResult, S.mayorVisits
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

- **mayorVisitBond_(ctx, cfg, herId, theirId, hood, cycle, label, rng)**
  Reads: S.relationshipBonds, S.relationshipBondsLoaded, S.relationshipBondsSevered
  Writes: S.relationshipBonds

### migrationTrackingEngine.js
- **processMigrationTracking_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **assessDisplacementRisk_(ctx, cycle)**

- **buildHouseholdHousingMap_(ss)**
  Sheets: Household_Ledger

- **updateMigrationIntent_(ctx, cycle)**

- **processMigrationEvents_(ctx, cycle)**

- **processSettledInCheck_(ctx, cycle)**
  Reads: S.neighborhoodState
  Config: ctx.config.householdCarriesChildOn, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log

- **buildRelocationHoodState_(ctx)**
  Reads: S.neighborhoodTrajectory
  Sheets: Neighborhood_Map

- **scoreHoodFit_(unitIncome, hood, livesThere)**

- **moveWhy_(fromParts, toParts)**

- **moveLineStream_(cycle)**

- **moveLine_(ctx, cycle, dir, why, fromHood, toHood)**
  Reads: S.moveLines
  Writes: S.moveLines

- **bestHoodForMoney_(hoods, hoodNames, income, wealthLevel, admissionState, skipHood)**

- **relocationCap_(ctx, unitCount)**
  Config: ctx.config.relocationMaxShare

- **processRelocations_(ctx, cycle)**
  Reads: S.neighborhoodState, S.storyHooks
  Writes: S.storyHooks
  Sheets: Faith_Organizations, LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

- **migrationWeekHook_(count, cycle)**

- **updateHouseholdLedgerMove_(ctx, householdId, destHood, destRent, ownerReceipt)**
  Sheets: Household_Ledger

- **generateMigrationHooks_(ctx, cycle)**

### neighborhoodTrajectoryEngine.js
- **trajectoryCellNum_(v)**

- **motionHousingEase_(bus, hood)**

- **processNeighborhoodTrajectory_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **updateNeighborhoodTrajectories_(ctx, cycle)**
  Reads: S.initiativeNeighborhoodEffects, S.neighborhoodTrajectory, S.relocationPressureDeltas
  Writes: S.neighborhoodTrajectory, S.relocationPressureDeltas
  Config: ctx.config.trajectoryCrimeBand
  Sheets: Neighborhood_Map

- **emitTrajectoryHooks_(ctx, cycle, neighborhood, prevTrajectory, trajectory, momentum, pressure)**
  Reads: S.storyHooks
  Writes: S.storyHooks

### processAdvancementIntake.js
- **isFamilyUsage_(usageType)**

- **pickDemographicVoiceRole_(seed)**

- **markUsageProcessed_(ctx, usageSheet, row1, col1, value)**
  Sheets: Citizen_Media_Usage

- **processAdvancementIntake_(ctx)**
  Reads: S.cycleId, S.relationshipBonds
  Config: ctx.config.cycleCount

- **runAdvancementIntakeManual()**
  Sheets: Simulation_Ledger

- **getCurrentCycleFromConfig_(ss)**
  Sheets: World_Config

- **findColByName_(headers, name)**

- **isEmergenceUsage_(usageType)**

- **parseRosterSalary_(v)**

- **readRosterSalaries_(ss)**

- **rosterSalaryFor_(book, first, last)**

- **placeBySalary_(hoods, admissionState, income, netWorth)**

- **normalizeCitizenName_(name)**

- **splitUsageName_(rawName)**

- **rederiveIncomeForRole_(pools, role, rng)**

- **buildNameIndex_(rows, firstCol, lastCol, filterFn, startRow)**

- **processMediaUsage_(ctx, now, cycle)**
  Reads: S.paperFameByPop, S.paperLastCycleByPop
  Writes: S.paperFameByPop, S.paperLastCycleByPop
  Sheets: Citizen_Media_Usage, Generic_Citizens, LifeHistory_Log

- **lifeLogRowNormalizer_(ctx)**

- **advancementLogBuffer_(sheet, label, normalize)**

- **processAdvancementRows_(ctx, now, cycle)**
  Sheets: LifeHistory_Log

- **processAdvancementRowsBody_(ctx, now, cycle, log)**
  Reads: S.careerSignals, S.neighborhoodState
  Sheets: Advancement_Intake1, Business_Ledger, Generic_Citizens
  RNG: ctx.rng / safeRand_(ctx)

- **tierPayFactor_(tier)**

- **ensureFamousOnCulturalLedger_(ctx, popId, name, roleType, neighborhood)**

- **intakeTierForExisting_(existingTier, intakeRaw)**

- **tierForEarnedUsage_(earned)**

- **earnedCitationsByKey_(ctx)**
  Sheets: Citizen_Media_Usage

- **applyTierLadderState_(ctx, cycle)**
  Writes: S.tierLadder
  Sheets: LifeHistory_Log

- **decayMediaAttention_(ctx, cycle)**
  Writes: S.tierDecay
  Sheets: Citizen_Media_Usage, LifeHistory_Log

- **buildMintBizPool_(ss)**
  Sheets: Business_Ledger

- **mintNamedEmployer_(role)**

- **bumpPendingCellIntent_(ctx, tab, row, col, value, reason)**

- **readAdvBusinessBook_(ss)**
  Sheets: Business_Ledger

- **mintGameTeam_(role)**

- **mintSeedSlot_(seed, list)**

- **mintHoodFirst_(list, hood)**

- **pickMintEmployer_(roleType, hood, clockMode, seed, pool, hasRoom)**

- **checkEmergencePromotions_(ss, cycle, maxQueue, simYear, ctx)**
  Sheets: Generic_Citizens

- **familyPopCount_(v)**

- **gcFamilyLinks_(gData)**

- **familySpotsOpen_(L, row, simYear, linked, selfRow, forDraw)**

- **familyLedgerCols_(h)**

- **writeGcRow_(sheet, gData, r)**

- **noteGcContext_(gData, r, gC, note)**

- **familyAnchorOf_(ctx, L, rowByPop, pop)**

- **releaseFamilyLink_(sheet, gData, r, cols, gL, cycle)**

- **mintFamilyGcRow_(gData, c, type, wantSex, hood, taken, rowByPop, L, simYear, cycle, rng)**

- **checkFamilyMatchPromotions_(ctx, cycle)**
  Config: ctx.config.rngSeed
  Sheets: Advancement_Intake1, Generic_Citizens
  RNG: ctx.rng / safeRand_(ctx)

- **ownerDoorConfig_(ctx)**

- **buildOwnerDoorPool_(ctx, cfg)**
  Sheets: Business_Ledger

- **checkBusinessOwnerPromotions_(ctx, cycle, slots)**
  Config: ctx.config.rngSeed
  RNG: ctx.rng / safeRand_(ctx)

- **wireBusinessOwners_(ctx, mints, cycle, now, logSheet)**
  Reads: S.storyHooks
  Writes: S.storyHooks
  Sheets: Business_Ledger

- **ensureGridColumns_(sheet, needed)**

- **ensureHouseholdQueueSheet_(ss)**

- **queueHouseholdIntake_(ctx, intakeSheet, intakeVals, intakeHeader, nameIndex, cycle)**
  Reads: S.neighborhoodState

- **formIntakeHouseholds_(ctx, mints, cycle, now, logSheet)**
  Reads: S.storyHooks
  Writes: S.storyHooks
  Sheets: Family_Relationships, Household_Ledger

- **wireFamilyMatch_(ctx, newIdx, newPopId, targetPopId, matchType, now, cycle, logSheet, source)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **wireFamilyToDeceased_(ctx, newIdx, newPopId, deadPop, deadRow, matchType, now, cycle, logSheet)**
  Reads: S.storyHooks
  Writes: S.storyHooks

- **seedEmergenceBonds_(ctx, cycle)**
  Reads: S.relationshipBonds
  Writes: S.relationshipBonds
  Sheets: Generic_Citizens

- **markAsEmergedInGeneric_(ss, genericSheet, first, last, cycle, held, familyOf)**
  Sheets: Generic_Citizens

### runAsUniversePipeline.js
- **mulberry32_uni_(seed)**

- **postCareerKindLineTag_(kind, text)**

- **postCareerLineTag_(text)**

- **runAsUniversePipeline_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamics, S.cycleId, S.economicMood, S.engine299, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.weather, S.weatherMood, S.worldEvents
  Writes: S.canonSportsPhase, S.engine299, S.eventsGenerated, S.postCareerEvents
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runCareerEngine.js
- **sectorCategory_(sector, strict)**

- **sportsHireBars_(sector, role, tags)**

- **tagsInCategory_(tags, cat)**

- **hireRoleInField_(roleText, tags, cat)**

- **credentialRankOf_(row, iEdu)**

- **tierPayOf_(row, iTier)**

- **promotionWait_(row, iLastPromo, iTier, cycle, liftF)**

- **promotionOrder_(rows, iLastPromo, iEdu, iIncome, iPop, iTier, cycle, liftOf)**

- **hireIncomeBand_(income, tier)**

- **hireSlotOrder_(a, b)**

- **appendCareerLifeLine_(ctx, row, iLife, cycle, tag, text)**

- **noteRetrenchAfterFieldChange_(ctx, row, iLife, cycle)**

- **unemployedRunHeldLastCycle_(dialStateCell, cycle)**

- **latestCareerMoveIsLayoff_(lifeHistory)**

- **runUnemployedCatchUp_(ctx, cycle, logRows)**

- **careerRecordLayoff_(ctx, row, cols, cycle, text, logRows, payBefore)**

- **applyCustodyDismissals_(ctx, cycle, S, logRows)**
  Reads: S.careerSignals, S.eventsGenerated
  Writes: S.eventsGenerated
  Sheets: Business_Ledger

- **careerEmployerBook_(ctx)**
  Sheets: Business_Ledger

- **careerApplyPromotion_(ctx, S, row, c, cycle, roll, verb)**
  Reads: S.careerSignals, S.eventsGenerated
  Writes: S.eventsGenerated

- **careerApplyLayoff_(ctx, S, row, c, cycle, roll, text, logRows, bizId)**
  Reads: S.careerSignals, S.eventsGenerated
  Writes: S.eventsGenerated

- **lifeEventMarkOf_(row, iDS)**

- **lifeEventMarkValid_(mark)**

- **lifeEventCanHold_(row, iDS)**

- **lifeEventSetMark_(row, iDS, mark)**

- **lifeEventLiftOf_(S, pop)**
  Reads: S.lifeEventLift

- **applyPromotionDie_(ctx, cycle, rng, roll, logRows, S)**
  Reads: S.eventsGenerated, S.lifeEventDice, S.lifeEventLift, S.lifeEventTouched
  Writes: S.eventsGenerated, S.lifeEventDice, S.lifeEventLift, S.lifeEventTouched

- **applyEmployerSuccess_(ctx, cycle, roll, logRows, S, gapFactor)**
  Reads: S.careerSignals, S.engine299, S.lifeEventTouched

- **careerTextureTag_(text)**

- **runCareerEngine_(ctx)**
  Reads: S.absoluteCycle, S.businessDeclines, S.careRule, S.careerSignals, S.cityDynamics, S.civicOpenSlots, S.cycleId, S.demographicDrift, S.economicMood, S.engine299, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.weather, S.weatherMood, S.worldEvents
  Writes: S.careerEvents, S.careerSignals, S.engine299, S.eventsGenerated, S.unemployedCatchUp
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  Sheets: Business_Ledger, Initiative_Tracker, LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runCivicRoleEngine.js
- **civicRoleConfig_(ctx)**

- **civicRoleBands_(cfg, aura)**

- **civicRoleApprovalByPop_(ctx)**
  Sheets: Civic_Office_Ledger

- **civicRoleAura_(approval, tier, famous)**

- **civicRoleThirds_(byHood, field)**

- **civicRolePremises_(S, hood, bands)**
  Reads: S.businessClosures, S.crimeMetrics, S.initiativeNeighborhoodEffects

- **eclPoolLines_(S, key)**
  Reads: S.contentLedger

- **civicRoleEclLines_(S, premise, dir)**

- **eclUrnPick_(rng, S, base, dir, band, draws, hardLines, hardKey, strictBand)**

- **eclUrnStats_(draws)**

- **civicRolePickText_(rng, S, premise, dir, draws, band)**

- **lifeEventConfig_(ctx)**

- **lifeEventRoll_(rng, cfg, lean, aura)**

- **lifeEventTag_(kind, dir, band)**

- **runCivicRoleEngine_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.eventsGenerated, S.hoodBusinessMomentum, S.neighborhoodDynamics
  Writes: S.civicRoleDraws, S.eventsGenerated
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runConductEngine.js
- **conductCountCrime_(ctx, row, cols, eventTag, pick, neighborhood, cycle, courtRead)**
  Reads: S.crimeMetrics, S.judicialEvents
  Writes: S.judicialEvents
  RNG: ctx.rng / safeRand_(ctx)

- **runConductEngine_(ctx)**
  Reads: S.absoluteCycle, S.careRule, S.conductEvents, S.crimeMetrics, S.cycleId, S.economicMood, S.eventsGenerated, S.neighborhoodState, S.storyHooks
  Writes: S.conductEvents, S.eventsGenerated, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runEducationEngine.js
- **educationTextureTag_(text)**

- **runEducationEngine_(ctx)**
  Reads: S.absoluteCycle, S.careRule, S.cityDynamics, S.cycleId, S.economicMood, S.engine299, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsAtmosphereEnabled, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.educationEvents, S.engine299, S.eventsGenerated
  Config: ctx.config.cycleCount, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runHouseholdEngine.js
- **householdLineTag_(text)**

- **runHouseholdEngine_(ctx)**
  Reads: S.absoluteCycle, S.careRule, S.cityDynamics, S.cycleId, S.economicMood, S.engine299, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsFeedEntries, S.sportsSeason, S.sportsWeek, S.weather, S.weatherMood, S.worldEvents
  Writes: S.engine299, S.eventsGenerated, S.householdEvents
  Config: ctx.config.cycleCount, ctx.config.householdCarriesChildOn, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runNeighborhoodEngine.js
- **hoodCrimeBar_(ctx, S)**
  Reads: S.neighborhoodState

- **hoodStateMedian_(ctx, S, field)**
  Reads: S.neighborhoodState

- **runNeighborhoodEngine_(ctx)**
  Reads: S.absoluteCycle, S.careRule, S.cityDynamics, S.cycleId, S.economicMood, S.engine299, S.eventsGenerated, S.holiday, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.neighborhoodState, S.season, S.weather, S.weatherMood, S.worldEvents
  Writes: S.engine299, S.eventsGenerated, S.neighborhoodAssignments, S.neighborhoodDriftEvents
  Config: ctx.config.cycleCount, ctx.config.householdCarriesChildOn, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### runRelationshipEngine.js
- **relationshipSignIndex_(table)**

- **relationshipLineTag_(kind, text)**

- **runRelationshipEngine_(ctx)**
  Reads: S.absoluteCycle, S.careRule, S.cityDynamics, S.cycleActiveCitizens, S.cycleId, S.engine299, S.eventsGenerated, S.holiday, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.weather, S.worldEvents
  Writes: S.cycleActiveCitizens, S.engine299, S.eventsGenerated
  Config: ctx.config.householdCarriesChildOn, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

- **getCitizenBonds_(ctx, citizenId)**
  Reads: S.relationshipBonds

- **getCombinedEventBoost_(ctx, citizenId)**
  Reads: S.allianceBenefits

- **citizenInActiveArc_(ctx, citizenId)**
  Reads: S.eventArcs

### runYouthEngine.js
- **youthStage_(age)**

- **youthTypeCalendarMult_(type, period, age)**

- **selectYouthEventType_(age, month, rng)**

- **youthPoolFor_(type, ageOrStage, hasJob, ageStepsOn)**

- **youthTypeForAge_(type, age, hasJob, ageStepsOn)**

- **pickYouthEvent_(type, rng, ageOrStage, hasJob, ageStepsOn)**

- **generateYouthOutcome_(eventType, rng)**

- **assignSchoolForYouth_(age, neighborhood, rng)**

- **runYouthEngine_(ctx)**
  Reads: S.absoluteCycle, S.crimeMetrics, S.season, S.simMonth, S.youthEvents
  Writes: S.youthEvents, S.youthTexture
  Config: ctx.config.youthTextureOnlyOn
  Sheets: Community_Programs
  RNG: ctx.rng / safeRand_(ctx)

- **getGenericYouth_(ss)**
  Sheets: Generic_Citizens

- **getNamedYouth_(ctx)**

- **generateYouthEventForCitizen_(youth, month, rng, qolContext, programsByHood)**
  RNG: ctx.rng / safeRand_(ctx)

- **generateSchoolWideEvents_(ctx, month, rng)**
  Reads: S.simYear

- **getSchoolLevel_(age)**

- **adjustProbByCalendar_(baseProb, month, season)**

- **shuffleYouth_(arr, rng)**

- **countYouthEventsByType_(events)**

- **countYouthEventsByLevel_(events)**

- **youthWrittenTag_(kind, description, sign)**

- **recordYouthLifeHistory_(ctx, events)**
  Reads: S.absoluteCycle
  Sheets: LifeHistory_Log

- **getYouthStorySignals_(ctx)**
  Reads: S.youthEvents

### seedRelationBondsv1.js
- **seedRelationshipBonds_(ctx)**
  Reads: S.relationshipBonds
  Writes: S.bondSummary, S.relationshipBonds
  Config: ctx.config.cycleCount
  Sheets: Relationship_Bonds
  RNG: ctx.rng / safeRand_(ctx)

- **createRelationshipBondsSheet_(ss)**
  Sheets: Relationship_Bonds

- **createSeedBond_(citizenA, citizenB, type, intensity, origin, cycle, rng, ctx)**
  RNG: ctx.rng / safeRand_(ctx)

- **makeBondKey_(idA, idB)**

- **generateSeedBondId_(rng)**

- **findSeedColumnIndex_(headers, possibleNames)**

- **testBondSeeding_()**
  Reads: S.bondSummary

### updateCivicApprovalRatings.js
- **getApprovalCeilingConfig_(ctx)**

- **getApprovalMotionConfig_(ctx)**

- **getApprovalMayorSignConfig_(ctx)**

- **mayorSignApprovalTerms_(motions, cycle, cfg, landed)**

- **centralWeekday_(instant)**

- **civicWorkdayWakes_(values, week)**

- **motionApprovalTerms_(motions, seat, cycle, cfg, landed, wakes)**

- **getApprovalStateConfig_(ctx)**

- **districtMoodLevel_(S, hoods, cfg)**

- **cityStateMiddle_(S)**
  Reads: S.neighborhoodState

- **hoodStateComposite_(hoodState, middle)**

- **districtStateScore_(S, hoods, middle)**
  Reads: S.neighborhoodState

- **hoodMoodEma_(S, cfg, cycle)**
  Reads: S.neighborhoodState, S.previousCycleState

- **moodLevelOf_(S, hoods, cfg)**
  Reads: S.approvalHoodMoodEma

- **cityStateScore_(S, cfg)**
  Reads: S.approvalHoodMoodEma

- **mediaScore_(domainBalance)**

- **mediaDelta_(score, cfg)**

- **resolveApprovalCeilingLifecycle_(state, cycle)**

- **applyApprovalCeilingRisk_(state, config, rng)**

- **updateCivicApprovalRatings_(ctx)**
  Reads: S.absoluteCycle, S.approvalCeilingEvents, S.approvalNeighborhoodEffects, S.civicCampaigns, S.civicMotionLanded, S.cycleId, S.editionDomainBalance, S.neighborhoodState, S.officeDepartures, S.previousCycleState, S.storyHooks
  Writes: S.approvalCeilingEvents, S.approvalChanges, S.approvalHoodMoodEma, S.approvalNeighborhoodEffects, S.approvalTriggers, S.civicCampaigns, S.initiativePhases, S.officeDepartures, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: Civic_Office_Ledger, Initiative_Tracker, Reflection_Intake
  RNG: ctx.rng / safeRand_(ctx)

- **isPerforming_(phase)**

- **isFailing_(phase)**

- **civicFirstDeliveredCycle_(cellValue)**

- **classifyInitiativeMotion_(phase, nextActionCycle, cycle, prevPhase, staged)**

- **approvalDeltaForInitiative_(motion, owns, opposed)**

- **shouldLeaveOffice_(status, newApproval)**

- **shouldStartCampaign_(status, newApproval, existingCampaign)**

- **validateCampaign_(ctx, campaign, incumbentPop, officeId)**

- **ledgerRowByPop_(ctx, pop)**

- **civicRetag_(hit, newTitle)**

- **turnoverLedger_(ctx, successorPop, title, departedPop, kind)**

- **demotionGrudge_(ctx, challengerPop, incumbentPop, officeId, challengerName, holderName, cycle)**
  Reads: S.relationshipBondsLoaded

- **seedOccupiedPopIds_(ledgerData, iPopId, iStatus, iNotes)**

- **parseCampaignNote_(notes)**

- **stripCampaignNote_(notes)**

- **formatCampaignNote_(campaign, rest)**

- **civicHash_(s)**

- **dialBandIndexFromValue_(v)**

- **holderIntegrityPos_(ctx, holderName)**

- **readDialBase_(dialState, dial)**

- **challengerDialStateJson_()**

- **isCivicAdjacentText_(text)**

- **scoreLedgerCitizenForOffice_(row, headers, district, hoods, incumbentPopId, occupiedPopIds, simYear)**

- **mintChallengerOnLedger_(ctx, spec)**

- **pickGenericCitizenChallenger_(ctx, district, specBase)**
  Sheets: Generic_Citizens

- **mintOutOfTownChallenger_(ctx, district, officeId, cycle)**
  Sheets: Generic_Citizens

- **pickCampaignChallenger_(ctx, district, incumbentPopId, occupiedPopIds, officeId, cycle)**

- **findApprCol_(headers, possibleNames)**

### updateCivicLedgerFactions.js
- **updateCivicOfficeLedgerFactions()**

- **updateCivicOfficeLedgerFactions_(ss)**
  Sheets: Civic_Office_Ledger

- **getCouncilStateFromLedger_(ctx)**
  Sheets: Civic_Office_Ledger

## Phase 6: Analysis (`phase06-analysis/`)

### applyCivicLoadIndicator.js
- **applyCivicLoadIndicator_(ctx)**
  Reads: S.auditIssues, S.cityDynamics, S.cycleAuditIssues, S.cycleId, S.demographicDrift, S.economicMood, S.eventArcs, S.holiday, S.holidayLabel, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.patternFlag, S.previousCycleState, S.shockFlag, S.sportsCity, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.civicLoad, S.civicLoadCalendarFactors, S.civicLoadFactors, S.civicLoadScore
  Config: ctx.config.cycleCount

- **resetCycleAuditIssues_(ctx)**
  Reads: S.auditIssues
  Writes: S.auditIssues, S.cycleAuditIssues, S.previousCycleAuditIssues

### applyMigrationDrift.js
- **hashStringToUint32_(str)**

- **createSeededRng_(seed, stateOverride)**

- **migrationCellNum_(v)**

- **migrationCrimeTerm_(crime, med, band)**

- **applyMigrationDrift_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.economicMoodDesc, S.economicRipples, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.manualMigrationInputs, S.neighborhoodEconomies, S.rngState, S.sportsCity, S.sportsSeason, S.weather, S.worldEvents
  Writes: S.economicMood, S.economicMoodDesc, S.migrationDrift, S.migrationDriftFactors, S.migrationEconomicLink, S.neighborhoodEconomies, S.neighborhoodEconomyFeedback, S.neighborhoodMigration, S.rngState
  Config: ctx.config.enableMigrationEconomicFeedback, ctx.config.enableMigrationNeighborhoodEconomicFeedback, ctx.config.manualMigrationInputs, ctx.config.migrationCrimeBand, ctx.config.migrationEconomicFeedbackMaxDelta, ctx.config.migrationEconomicFeedbackScale, ctx.config.migrationNeighborhoodEconomicFeedbackMaxDelta, ctx.config.migrationNeighborhoodEconomicFeedbackScale, ctx.config.migrationPopulationFallback, ctx.config.rngSeed, ctx.config.rngState
  Sheets: Neighborhood_Map, World_Population
  RNG: ctx.rng / safeRand_(ctx)

- **renderMigrationBrief_(ctx)**
  Reads: S.migrationDrift, S.migrationDriftFactors, S.migrationEconomicLink, S.neighborhoodEconomyFeedback, S.neighborhoodMigration
  Writes: S.migrationBrief
  Config: ctx.config.migrationBriefIncludeEconDeltas, ctx.config.migrationBriefIncludeNeighborhoods, ctx.config.migrationBriefNeighborhoodCount

### applyPatternDetection.js
- **applyPatternDetection_(ctx)**
  Reads: S.cityDynamics, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.sportsCity, S.sportsSeason, S.worldEvents
  Writes: S.patternCalendarContext, S.patternFlag
  Sheets: Riley_Digest

### applyShockMonitor.js
- **applyShockMonitor_(ctx)**
  Reads: S.absoluteCycle, S.cityDynamics, S.civicLoad, S.civicLoadScore, S.currentCycleState, S.cycle, S.cycleId, S.demographicDrift, S.economicMood, S.eventArcs, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.patternFlag, S.previousCycleState, S.sportsCity, S.sportsSeason, S.sportsSource, S.weather, S.weatherMood, S.worldEvents, S.worldPopulation
  Writes: S.currentCycleState, S.previousCycleState, S.shockCalendarContext, S.shockDuration, S.shockFlag, S.shockReasons, S.shockScore, S.shockStartCycle
  Config: ctx.config.cycleCount, ctx.config.employmentFallbackRate

- **isActiveShock_(flag)**

### computeRecurringCitizens.js
- **computeRecurringCitizens_(ctx)**
  Reads: S.cycleActiveCitizens, S.eventArcs, S.namedSpotlights, S.relationshipBonds
  Writes: S.recurringCitizens

### economicRippleEngine.js
- **primarySportsZone_(cal)**
  Reads: S.neighborhoodState

- **sceneHoods_(ctx, tag)**
  Reads: S.canonHoods

- **hoodOfJobMoves_(ctx, field)**
  Reads: S._bizLookup, S.careerSignals

- **runEconomicRippleEngine_(ctx)**
  Reads: S.careerSignals, S.cycleId, S.economicMood, S.economicRipples, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.month, S.neighborhoodEconomies, S.previousCycleState, S.season, S.sportsSeason, S.sportsZones
  Writes: S._bizLookup, S._rng, S.economicMood, S.economicRipples, S.neighborhoodEconomies
  Config: ctx.config.cycleCount
  Sheets: Business_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **detectMigrationRipples_(ctx, currentCycle)**

- **detectCareerRipples_(ctx, currentCycle)**
  Reads: S._bizLookup, S.careerSignals
  Writes: S.careerChurn

- **mapToCanonicalNeighborhood_(blNeighborhood, ctx)**

- **detectCalendarRipples_(ctx, currentCycle)**
  Reads: S.economicRipples, S.holidayLabel, S.sportsWeek, S.sportsWeekBars

- **detectNewRipples_(ctx, currentCycle)**
  Reads: S.citizenEvents, S.crisisSpikes, S.domainPresence, S.weatherEvents, S.worldEvents

- **isConstructionBoom_(evt, evtText)**

- **isBusinessClosure_(evt, evtText)**

- **sportsWeekBarsFor_(weekBars, venueHoods, homeVenues, takeAway)**

- **createRipple_(S, triggerType, cycle, sourceEvent, eventNeighborhood, cal)**
  Reads: S.economicRipples, S.neighborhoodAdjacency
  Writes: S.economicRipples

- **processActiveRipples_(ctx, currentCycle)**
  Reads: S.economicRipples
  Writes: S.economicRipples

- **calculateEconomicMood_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.economicRipples, S.sportsCity
  Writes: S.economicMood, S.economicMoodDesc, S.economicMoodLevel

- **describeHoodEconomy_(mood)**

- **describeEconomicMood_(mood)**

- **getEconMoodCarryConfig_(ctx)**

- **deriveEmploymentRate_(ctx)**
  Reads: S.derivedEmploymentRate, S.economicMood
  Writes: S.derivedEmploymentRate

- **calculateNeighborhoodEconomies_(ctx)**
  Reads: S.economicMood, S.economicRipples, S.neighborhoodState, S.sportsWeek
  Writes: S.neighborhoodEconomies

- **generateEconomicSummary_(ctx)**
  Reads: S.derivedEmploymentRate, S.economicMood, S.economicMoodDesc, S.economicNarrative, S.economicRipples, S.neighborhoodEconomies
  Writes: S.economicNarrative, S.economicSummary

### filterNoiseEvents.js
- **filterNoiseEvents_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.engineEvents, S.holiday, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.patternFlag, S.sportsCity, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.engineEvents, S.noiseFilterStats

### prePublicationValidation.js
- **runPrePublicationValidation_(ctx)**

- **checkToneContradictions_(ctx)**
  Reads: S.civicLoad, S.economicMood, S.healthCrisis, S.weather, S.worldEvents

- **checkContinuity_(ctx)**
  Reads: S.worldEvents

- **checkDistribution_(ctx)**
  Reads: S.worldEvents

- **checkSensitivity_(ctx)**
  Reads: S.civicLoad, S.economicMood, S.healthCrisis, S.worldEvents

### prioritizeEvents.js
- **prioritizeEvents_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.demographicShifts, S.economicMood, S.engineEvents, S.holiday, S.holidayNeighborhood, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.neighborhoodDemographics, S.patternFlag, S.previousCycleState, S.season, S.shockFlag, S.sportsCity, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eventPrioritization

- **eventHoodWeight_(ctx, hood)**

## Phase 7: Evening Media (`phase07-evening-media/`)

### applyStorySeeds.js
- **applyStorySeeds_(ctx)**
  Reads: S.canonHoods, S.chaosCarsEvents, S.cityDynamics, S.cityEventDetails, S.cityEvents, S.civicLoad, S.crimeMetrics, S.cycleId, S.cycleWeight, S.cycleWeightReason, S.demographicDrift, S.domainPresence, S.editionCoverageTriggers, S.eveningFood, S.eveningMedia, S.eventArcs, S.famousPeople, S.famousSightings, S.generationalEvents, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.manualStoryInputs, S.migrationDrift, S.namedSpotlights, S.neighborhoodDemographics, S.neighborhoodDynamics, S.neighborhoodEconomies, S.neighborhoodMigration, S.neighborhoodPulse, S.nightlife, S.patternFlag, S.season, S.seasonalStorySeeds, S.shockFlag, S.sportsSeason, S.sportsZones, S.storySeeds, S.streamingTrend, S.textureTriggers, S.tier1ChaosEvents, S.weather, S.worldEvents, S.worldPopulation
  Writes: S.storySeeds
  Config: ctx.config.cycleCount, ctx.config.manualStoryInputs
  Sheets: Edition_Coverage_Ratings

- **renderStorySeedsForUI_(ctx, maxSeeds)**
  Reads: S.storySeeds
  Writes: S.storySeedsUI

- **generateHeadline_(text, domain)**

- **generateAngle_(seed)**

### buildContractSeeds.js
- **contractSeedCoverageDomain_(causeId)**

- **contractSeedHash_(input)**

- **contractSeedTrend_(r)**

- **contractSeedClassRule_(causeType, effectType)**

- **contractSeedIsMajor_(ug)**

- **contractSeedUnit_(rp)**

- **contractSeedUnitGroups_(group, lead)**

- **contractSeedUnitText_(ug)**

- **contractSeedCycleEvents_(ctx, cycle)**
  Sheets: LifeHistory_Log

- **contractSeedNormHood_(name)**

- **contractSeedCitizenIndex_(events)**

- **contractSeedPickEvent_(citizen, causeType)**

- **contractSeedPickCitizens_(index, targetPops, hood, causeType, usedPop, max, roll)**

- **contractSeedJournalist_(domain, usageCounts, excludeNames)**

- **contractSeedUsageTally_(ctx, cycle)**
  Sheets: Story_Seed_Deck

- **contractSeedBackdropIndex_(ctx)**
  Sheets: Business_Ledger, Community_Programs, Faith_Organizations

- **contractSeedBackdropDraw_(pool, excludeKeys, used, fillN, roll)**

- **buildContractSeeds_(ctx)**
  Reads: S.cycle, S.cycleId, S.economicRipples, S.rippleEvents
  Writes: S.contractSeeds
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

### buildContractSeeds.test.js
- **assert(name, cond)**

- **fakeSS(rows, extraSheets)**

### buildEveningFamous.js
- **culturalSightingBuckets_(ctx)**
  Sheets: Cultural_Ledger

- **buildEveningFamous_(ctx)**
  Reads: S.cityDynamics, S.cycleId, S.economicMood, S.eveningSports, S.famousPeople, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsCity, S.sportsSeason, S.sportsZones, S.undockedPilots, S.weather, S.weatherMood, S.worldEvents
  Writes: S.famousDrawLog, S.famousPeople, S.famousSightings, S.famousSightingsContext
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **nightFameIndex_(ctx)**
  Sheets: Cultural_Ledger

- **nightFameOf_(idx, ent)**

- **nightPilotMultipliers_(S, airing, lean)**
  Reads: S.undockedBoard

- **nightPilotEntries_(ctx, airing)**

- **nightWorldCount_(ctx, S, rng, w)**
  Reads: S.neighborhoodTrajectory, S.sportsWeek
  Writes: S.famousCountInputs

- **pickAthleteSightingHood_(S, rng)**
  Reads: S.sportsZones

### buildEveningFood.js
- **buildEveningFood_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.nightlife, S.nightlifeVolume, S.season, S.sportsCity, S.sportsSeason, S.sportsZones, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eveningFood
  RNG: ctx.rng / safeRand_(ctx)

- **buildEveningFoodIndex_(ctx)**
  Sheets: Business_Ledger

- **eveningFoodHoodsByCharacter_(S, labels)**
  Reads: S.neighborhoodState

- **weightedDrawWithoutReplacement_(items, weight, count, rng)**

- **eveningMovedIds_(S)**
  Reads: S.bizOpenIds, S.hoodSpots, S.sportsWeekBars

- **eveningSameHouseSlots_(ctx)**
  Config: ctx.config.eveningSameHouseSlots

- **eveningSameHouseDraw_(ctx, candidates, weight, count, rng, moved)**

- **dedupeByName_(arr)**

### buildEveningMedia.js
- **buildEveningMedia_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.eveningSports, S.holiday, S.holidayLabel, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.season, S.sportsFeedEntries, S.sportsSeason, S.streamingTrend, S.undockedFeedEntries, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eveningMedia
  RNG: ctx.rng / safeRand_(ctx)

- **eveningUndockedOnTv_(ctx)**
  Config: ctx.config.eveningUndockedOnTv

### buildMediaPacket.js
- **buildMediaPacket_(ctx)**
  Writes: S.mediaPacket

- **populateMediaIntake_(ctx)**

### buildNightLife.js
- **buildNightlife_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.neighborhoodDynamics, S.neighborhoodEconomies, S.season, S.sportsCity, S.sportsSeason, S.sportsZones, S.weather, S.weatherMood, S.worldEvents
  Writes: S.nightlife, S.nightlifeVolume
  RNG: ctx.rng / safeRand_(ctx)

### citizenScandal.js
- **noteScandalFact_(S, popId, kind, text)**
  Reads: S.scandalFacts
  Writes: S.scandalFacts

- **scandalDialMult_(pos, low, high)**

- **scandalLapseLines_(cell, thisCycle)**

- **rollCitizenScandals_(ctx)**
  Reads: S.citizenScandalRoll, S.citizenScandals, S.cycleId, S.scandalFacts, S.storyHooks
  Writes: S.citizenScandalRoll, S.citizenScandals, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: LifeHistory_Log
  RNG: ctx.rng / safeRand_(ctx)

### cityEveningSystems.js
- **buildCityEveningSystems_(ctx)**
  Reads: S.canonHoods, S.cityDynamics, S.cityEventDetails, S.cityEvents, S.civicLoad, S.crowdHotspots, S.economicMood, S.eveningSports, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.neighborhoodDynamics, S.neighborhoodEconomies, S.neighborhoodState, S.nightlife, S.nightlifeVolume, S.season, S.shockFlag, S.sportsCity, S.sportsNeighborhoodEffects, S.sportsSeason, S.sportsWeek, S.sportsZones, S.weather, S.weatherMood, S.worldEvents
  Writes: S.crowdHotspots, S.crowdMap, S.eveningSafety, S.eveningSystemsCalendarContext, S.eveningTraffic, S.nightShiftLoad, S.weatherImpact, S.weatherType
  Sheets: World_Population

### culturalLedger.js
- **paperFameDelta_(usageType, light, source)**

- **clampCulturalFame_(n)**

- **culturalTargetIdxByPop_(data, popId)**

- **culturalFameAccum_(ctx)**
  Sheets: Cultural_Ledger

- **culturalFameRow_(acc, rowNum)**

- **culturalFameFinal_(e)**

- **culturalFameAddPaper_(ctx, popId, delta)**

- **culturalFameMarkFloor_(ctx, popId)**

- **culturalFameAddScandal_(ctx, popId, delta)**

- **flushCulturalFame_(ctx)**
  Reads: S.paperFameByPop
  Writes: S.culturalFameFlush
  Sheets: Cultural_Ledger

- **culturalFameDerived_(ctx, acc, rowNum, e, fin, directSheet)**
  Sheets: Cultural_Ledger

- **culturalLedgerSheetDirect_(ctx)**
  Sheets: Cultural_Ledger

- **culturalFamePendingFinal_(acc, paperBy, pc)**

- **decayCulturalFame_(ctx)**
  Reads: S.cycleId, S.paperLastCycleByPop
  Config: ctx.config.cycleCount

- **culturalStatusByPop_(ctx)**
  Sheets: Cultural_Ledger

- **classifyRole(role)**

- **registerCulturalEntity_(ctx, name, roleType, journalistName, neighborhood, cause)**
  Reads: S.culturalEntityCreates, S.culturalEntityUpdates, S.culturalRegistry, S.cycleId, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.paperFameByPop, S.sportsSeason
  Writes: S.culturalEntityCreates, S.culturalEntityUpdates, S.culturalRegistry
  Config: ctx.config.cycleCount
  Sheets: Cultural_Ledger
  RNG: ctx.rng / safeRand_(ctx)

- **resolveLedgerPopId_(ctx, name)**
  Reads: S.culturalRegistry

### domainTracker.js
- **domainTracker_(ctx)**
  Reads: S.cityDynamics, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.previousCycleState, S.sportsCity, S.sportsSeason, S.weather, S.worldEvents
  Writes: S.domainCalendarContext, S.domainPresence, S.dominantDomain

### mediaFeedbackEngine.js
- **mediaHoods_(ctx)**
  Reads: S.canonHoods, S.neighborhoodState

- **mediaHoodWeight_(ctx, hood)**
  Reads: S.canonHoods

- **mediaSceneHoods_(ctx, tag)**
  Reads: S.canonHoods

- **runMediaFeedbackEngine_(ctx)**
  Reads: S.cycleId, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.month, S.season, S.sportsCity, S.sportsSeason
  Writes: S.mediaEffects
  Config: ctx.config.cycleCount

- **applyCalendarMediaModifiers_(ctx)**
  Reads: S.mediaEffects

- **analyzeWorldEventsCoverage_(ctx)**
  Reads: S.domainPresence, S.mediaEffects, S.worldEvents

- **analyzeEntertainmentSignals_(ctx)**
  Reads: S.eveningMedia, S.mediaEffects

- **analyzeCelebrityCoverage_(ctx)**
  Reads: S.eventArcs, S.famousPeople, S.mediaEffects, S.namedSpotlights

- **calculateCoverageIntensity_(ctx)**
  Reads: S.eventArcs, S.mediaEffects, S.patternFlag, S.worldEvents

- **coverageBaseline_(S)**
  Reads: S.activityObservations, S.cycle, S.cycleId

- **calculateSentimentPressure_(ctx)**
  Reads: S.mediaEffects

- **applyNeighborhoodMediaEffects_(ctx)**
  Reads: S.mediaEffects, S.sportsZones, S.worldEvents

- **amplifyArcsFromCoverage_(ctx, cycle)**
  Reads: S.eventArcs, S.mediaEffects

- **seedCarriedMediaEffects_(ctx, S)**
  Reads: S.previousCycleState
  Writes: S.carriedMediaEffects

- **generateMediaEventPools_(ctx)**
  Reads: S.mediaEffects

- **applyMediaToCityDynamics_(ctx)**
  Reads: S.cityDynamics, S.mediaEffects

- **generateMediaSummary_(ctx)**
  Reads: S.mediaEffects
  Writes: S.mediaSummary

- **getMediaInfluencedEvent_(ctx)**
  Reads: S.carriedMediaEffects, S.mediaEffects
  RNG: ctx.rng / safeRand_(ctx)

- **getMediaEventModifier_(ctx, eventCategory)**
  Reads: S.carriedMediaEffects, S.mediaEffects

- **isMediaSaturated_(ctx, topic)**
  Reads: S.mediaEffects

### mediaRoomIntake.js
- **processMediaIntake_(ctx)**
  Writes: S.intakeProcessed
  Config: ctx.config.cycleCount

- **processMediaIntakeV2()**

- **processAllIntakeSheets_(ctx, ss, cycle, cal)**

- **getCurrentCalendarContext_(ctx)**
  Reads: S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.month, S.season, S.simMonth, S.simYear, S.sportsSeason

- **processArticleIntake_(ss, cycle, cal)**
  Sheets: Media_Intake

- **processCitizenUsageIntake_(ss, cycle, cal)**
  Sheets: Citizen_Usage_Intake

- **usageIntakeColumns_(header)**

- **routeCitizenUsageToIntake_(ctx, ss, cycle, cal)**
  Sheets: Citizen_Media_Usage, Generic_Citizens, Intake, Simulation_Ledger

- **describeUsageContext_(context)**

- **processContinuityIntake_(ss, cycle, cal)**

- **setupMediaIntakeV2()**

- **setupArticleValidation_(sheet)**

- **setupUsageValidation_(sheet)**

- **ensureCitizenMediaUsage_(ss)**

- **logCulturalMention_(ss, cycle, journalist, entityName, cal)**
  Sheets: Cultural_Ledger

- **upgradeMediaIntakeSheets()**

- **upgradeSheetWithCalendarColumns_(ss, sheetName, expectedOriginalCols)**

- **upgradeMediaLedgerWithCalendar_(ss)**
  Sheets: Media_Ledger

- **clearAllProcessedIntake()**

- **processRawCitizenUsageLog_(ctx, ss, rawText, cycle, cal)**
  Sheets: Simulation_Ledger

- **parseRawCitizenUsageLog_(rawText)**

- **parseCitizenEntry_(entry, section, team)**

- **citizenExistsInLedger_(ledgerData, firstName, lastName)**

- **markRowRuns_(sheet, idx, col, value)**

- **appendLeanIntakeRow_(intakeSheet, f)**

- **splitName_(fullName)**

- **processCategoryEntries_(ss, entries, category, ledgerData, cycle, cal, results)**
  Sheets: Advancement_Intake1, Intake

- **processQuotedCitizens_(ss, entries, ledgerData, cycle, cal, results)**
  Sheets: Advancement_Intake1, Intake, LifeHistory_Log

- **processRawCitizenUsageLogManual()**
  Sheets: MediaRoom_Paste

### parseMediaRoomMarkdown.js
- **diagnosePasteSheet()**
  Sheets: MediaRoom_Paste

- **parseMediaRoomMarkdown()**
  Sheets: MediaRoom_Paste

- **parseAndProcessMediaRoom()**

- **parseAllSections_(ss, markdown)**

- **normalizeMarkdown_(text)**

- **extractSection_(markdown, sectionName)**

- **parseArticleTable_(ss, section)**

- **parseCitizenUsage_(ss, section)**

- **parseContinuityNotes_(ss, section)**
  Sheets: LifeHistory_Log, World_Config

- **extractCitizenNames_(line)**

- **ensureMediaIntakeSheet_(ss)**
  Sheets: Media_Intake

- **ensureCitizenUsageIntakeSheet_(ss)**
  Sheets: Citizen_Usage_Intake

### sportsStreaming.js
- **buildEveningSportsAndStreaming_(ctx)**
  Reads: S.cityDynamics, S.economicMood, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.nightlifeVolume, S.sportsFeedEntries, S.sportsSeason, S.weather, S.weatherMood, S.worldEvents
  Writes: S.eveningSports, S.eveningSportsCalendarContext, S.eveningSportsDetails, S.streamingTrend
  RNG: ctx.rng / safeRand_(ctx)

### storyHook.js
- **storyHookEngine_(ctx)**
  Reads: S.absoluteCycle, S.citizenBonds, S.cityDynamics, S.creationDayAnniversary, S.cycleId, S.cycleOfYear, S.demographicShifts, S.domainPresence, S.eventArcs, S.failedInitiatives, S.holiday, S.holidayLabel, S.holidayNeighborhood, S.holidayPriority, S.initiativeEvents, S.initiativeRipples, S.isCreationDay, S.isFirstFriday, S.migrationDrift, S.neighborhoodDemographics, S.patternFlag, S.positiveInitiatives, S.relationshipBonds, S.season, S.shockFlag, S.sportsEventTriggers, S.storyHooks, S.votesThisCycle, S.weather, S.weatherEvents, S.weatherMood, S.worldEvents
  Writes: S.storyHooks
  Config: ctx.config.cycleCount

### textureTriggers.js
- **mulberry32_(seed)**

- **textureTriggerEngine_(ctx)**
  Reads: S.cityDynamics, S.domainPresence, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.recoveryLevel, S.sportsSeason, S.weather, S.worldEvents
  Writes: S.textureCalendarContext, S.textureTriggers
  Config: ctx.config.rngSeed
  RNG: ctx.rng / safeRand_(ctx)

### updateMediaSpread.js
- **mediaSpreadAfter_(currentSpread, source)**

### updateTrendTrajectory.js
- **trendTrajectoryFor_(prevScore, fameScore, mediaCount, spread)**

## Phase 8: V3 Chicago (`phase08-v3-chicago/`)

### applyCycleRecovery.js
- **applyCycleRecovery_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.economicMood, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.previousCycleState, S.recoveryDuration, S.recoveryLevel, S.recoveryStartCycle, S.recoveryState, S.recoveryWindow, S.shockFlag, S.sportsSeason, S.storyHooks, S.textureTriggers, S.weatherMood, S.worldEvents
  Writes: S.eventSuppression, S.hookSuppression, S.overloadScore, S.recoveryCalendarContext, S.recoveryDuration, S.recoveryLevel, S.recoveryMode, S.recoveryStartCycle, S.recoveryState, S.recoveryThresholds, S.recoveryWindow, S.suppressEvents, S.suppressHooks, S.suppressTextures, S.textureSuppression
  Config: ctx.config.cycleCount

### applyDomainCooldowns.js
- **applyDomainCooldowns_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.domainCooldowns, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.sportsCity, S.sportsSeason, S.suppressDomains, S.worldEvents
  Writes: S.activeCooldowns, S.cooldownCalendarContext, S.domainCooldowns, S.suppressDomains
  Config: ctx.config.cycleCount

### v3DomainWriter.js
- **saveV3Domains_(ctx)**
  Reads: S.cycleId, S.domainPresence, S.dominantDomain, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.sportsSeason
  Config: ctx.config.cycleCount
  Sheets: Domain_Tracker

- **deriveDomainPresenceV34_(ctx)**
  Reads: S.cityDynamics, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.sportsCity, S.sportsSeason, S.storyHooks, S.storySeeds, S.weather, S.worldEvents

- **normalizeDomainV34_(domain)**

- **inferDomainFromTextV34_(text)**

- **cleanupDomainTrackerV34()**
  Sheets: Domain_Tracker

### v3Integration.js
- **economicRippleEngine_(ctx)**

- **mediaFeedbackEngine_(ctx)**

- **bondEngine_(ctx)**

- **v3Integration_(ctx)**
  Reads: S.cycleId, S.domainPresence, S.economicRipples, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.relationshipBonds, S.season, S.sportsSeason, S.textureTriggers, S.v3ModulesRan
  Writes: S.cycleId, S.eventArcs, S.v3CalendarContext, S.v3IntegrationComplete, S.v3ModulesRan
  Config: ctx.config.cycleCount

### v3NeighborhoodWriter.js
- **hoodClamp_(v, band)**

- **hoodMedian_(vals)**

- **hoodRetailRaw_(name, S, city, label)**
  Reads: S.hoodEmployerDepth, S.neighborhoodState

- **hoodLabelOf_(name, S)**
  Reads: S.neighborhoodState

- **hoodLabelMods_(name, S, label)**
  Reads: S.sportsZones

- **hoodCharacterCity_(S, hoods)**
  Reads: S.hoodEmployerDepth, S.neighborhoodState

- **hoodBusinessCity_(S)**
  Reads: S.hoodBusinessMomentum

- **hoodBusinessFactor_(name, S, cityGrowth)**
  Reads: S.hoodBusinessMomentum

- **hoodProfileFromCanon_(name, S, city)**

- **pulseFoldDelta_(pulse, key)**

- **eventAttractBase_(S)**
  Reads: S.cityEvents, S.storyHooks, S.storySeeds, S.worldEvents

- **saveV3NeighborhoodMap_(ctx)**
  Reads: S.chaosNeighborhoodFold, S.cityDynamics, S.crimeMetrics, S.cycleId, S.demographicDrift, S.eventArcs, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.migrationDrift, S.neighborhoodDynamics, S.neighborhoodMigration, S.neighborhoodPulse, S.sportsSeason, S.sportsWeek, S.sportsZones, S.v3Arcs, S.weather
  Config: ctx.config.cycleCount
  Sheets: Neighborhood_Map
  RNG: ctx.rng / safeRand_(ctx)

- **ensureNeighborhoodMapSchemaAppendOnly_(ss, sheetName, headers)**

- **hoodOwnFactors_(config, S, hoods, cycle)**
  Reads: S.neighborhoodCharacterBase, S.neighborhoodDynamics

- **buildHolidayNeighborhoodMods_(ctx, holiday, isFirstFriday, isCreationDay, sportsSeason, sportsWeek)**

- **topSceneHood_(summary, tag)**

- **getDemographicMarkerV35_(neighborhood, baseLabel, arcByNeighborhood, summary, holiday, isFirstFriday, isCreationDay)**

### v3StoryHookWriter.js
- **saveV3Hooks_(ctx)**
  Reads: S.cycleId, S.storyHooks
  Config: ctx.config.cycleCount
  Sheets: Story_Hook_Deck

### v3TextureWriter.js
- **saveV3Textures_(ctx)**
  Reads: S.cycleId, S.textureTriggers
  Config: ctx.config.cycleCount
  Sheets: Texture_Trigger_Log

### v3preLoader.js
- **v3PreloadContext_(ctx)**
  Reads: S.activeBonds, S.auditIssues, S.cityEventDetails, S.civicLoadFactors, S.crowdHotspots, S.crowdMap, S.domainPresence, S.domains, S.economicMood, S.economicRipples, S.eventArcs, S.famousSightings, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.namedSpotlights, S.neighborhoodPresence, S.newBonds, S.newCitizens, S.promotions, S.season, S.shockReasons, S.sportsSeason, S.storyHooks, S.storySeeds, S.textureTriggers, S.textures, S.weatherMood, S.worldEvents
  Writes: S.activeBonds, S.auditIssues, S.cityEventDetails, S.civicLoadFactors, S.crowdHotspots, S.crowdMap, S.domainPresence, S.domains, S.economicMood, S.economicRipples, S.eventArcs, S.famousSightings, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.namedSpotlights, S.neighborhoodPresence, S.newBonds, S.newCitizens, S.promotions, S.season, S.shockReasons, S.sportsSeason, S.storyHooks, S.storySeeds, S.textureTriggers, S.textures, S.weatherMood, S.worldEvents

- **loadActiveArcsFromLedger_(ctx)**
  Writes: S.eventArcs
  Sheets: Event_Arc_Ledger

## Phase 9: Digest (`phase09-digest/`)

### applyCompressionDigestSummary.js
- **applyCompressedDigestSummary_(ctx)**
  Reads: S.citizensGenerated, S.cityDynamics, S.civicLoad, S.civicLoadScore, S.cycle, S.cycleId, S.cycleWeight, S.cycleWeightScore, S.demographicDrift, S.domainCooldowns, S.economicMood, S.economicRipples, S.eventArcs, S.eventsGenerated, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.namedSpotlights, S.newBonds, S.overloadScore, S.patternFlag, S.promotionsCount, S.recoveryLevel, S.season, S.shockFlag, S.sportsSeason, S.storyHooks, S.storySeeds, S.weather, S.weatherMood, S.worldEvents
  Writes: S.compressedLine, S.cycleSummary
  Config: ctx.config.cycleCount

### applyCycleWeight.js
- **applyCycleWeight_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.cycle, S.cycleId, S.domainPresence, S.economicMood, S.economicRipples, S.eventArcs, S.holiday, S.holidayLabel, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.patternFlag, S.recoveryLevel, S.shockFlag, S.sportsCity, S.sportsSeason, S.storyHooks, S.storySeeds, S.weather, S.worldEvents
  Writes: S.cycleWeight, S.cycleWeightCalendarFactors, S.cycleWeightReason, S.cycleWeightScore
  Config: ctx.config.cycleCount

### finalizeCycleState.js
- **compactChaosTransit_(ct)**

- **finalizeCycleState_(ctx)**
  Reads: S.activeCooldowns, S.approvalHoodMoodEma, S.approvalNeighborhoodEffects, S.bankRate, S.businessDynamicsState, S.chaosHitsThisCycle, S.chaosShip, S.chaosTransit, S.cityDynamics, S.civicLoad, S.civicLoadScore, S.crimeByNeighborhood, S.crimeMetrics, S.crimeSpikes, S.crisisArcsActive, S.crisisMemory, S.crisisMemoryActive, S.cycle, S.cycleId, S.cycleWeight, S.cycleWeightScore, S.domainPresence, S.dominantDomain, S.economicMood, S.economicRipples, S.eventsGenerated, S.holiday, S.holidayPriority, S.hoodWeatherTracking, S.hospitalEvents, S.initiativeEnginePhaseMoves, S.initiativePhases, S.initiativeRipples, S.isCreationDay, S.isFirstFriday, S.mediaEffects, S.migrationDrift, S.migrationDriftFactors, S.neighborhoodDynamics, S.overloadScore, S.patternFlag, S.previousCycleState, S.recoveryLevel, S.season, S.shockFlag, S.shockStartCycle, S.sportsSeason, S.transitMetrics, S.transitState, S.weather, S.weatherFrontTracking, S.weatherTracking, S.worldEvents
  Writes: S.cycleFinalState, S.cycleFinalizedAt, S.previousCycleState
  Config: ctx.config.cycleCount

- **compactWeatherTracking_(t)**

- **compactFrontTracking_(ft)**

- **compactHoodWeatherTracking_(hw)**

- **compactCrisisArcs_(arcs)**

- **compactHospitalEvents_(events)**

- **compactMediaEffects_(mediaEffects)**

- **eveningCarryPlaces_(details, n)**

- **eveningCarryEventTags_(tags, n)**

- **eveningClubNight_(S)**
  Reads: S.sportsWeek

- **eveningCarryTitles_(titles, n)**

- **snapshotEveningForCarryForward_(ctx)**
  Reads: S.cityEventDetails, S.crowdHotspots, S.crowdMap, S.cycleId, S.eveningFood, S.eveningMedia, S.eveningSafety, S.eveningSports, S.eveningTraffic, S.famousSightings, S.nightlife, S.nightlifeVolume, S.sportsWeek, S.streamingTrend
  Writes: S.eveningSnapshot

- **saveEveningSnapshot_(ctx)**
  Reads: S.eveningSnapshot

- **compactRelocationFlow_(S)**
  Reads: S.relocationNetFlow

- **compactHospitalAdmitCarry_(S)**
  Reads: S.careJusticeDemand

- **compactArrestCarry_(S)**
  Reads: S.careJusticeDemand

- **compactCareVisitCarry_(S)**

- **compactCareJusticeCarry_(S, field)**
  Reads: S.careJusticeDemand

- **compactCityDynamicsCarrier_(S)**
  Reads: S.previousCityDynamics

- **savePreviousCycleState_(ctx)**
  Reads: S.careJusticeDemand, S.franchiseWeight, S.neighborhoodEconomies, S.previousCycleState

- **compactApprovalNeighborhoodEffects_(bus)**

- **compactNeighborhoodEconomies_(ne)**

- **compactActivityObservations_(S)**
  Reads: S.activityObservations, S.crimeEvents, S.crimeMetrics, S.crimeSpikes, S.cycle, S.cycleId, S.editionSentimentBoost, S.eventsGenerated, S.mediaCount, S.mediaCoverage, S.mediaEffects, S.storySeedSignals, S.storySeeds, S.worldEvents

- **compactStorySeeds_(S)**
  Reads: S.storySeeds

- **compactContractSeeds_(S)**
  Reads: S.contractSeeds

- **compactSeedList_(S, seeds, mapRow)**
  Reads: S.cycle, S.cycleId, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.sportsSeason

- **compactNeighborhoodDynamics_(nd)**

- **compactCrimeSpikes_(crimeMetrics)**

- **compactCrimeWaveHoods_(spikes, levelByHood)**

- **compactEconomicRipples_(ripples, cycle)**

- **compactInitiativeRipples_(ripples, cycle)**

### finalizeCycleState.test.js
- **assert(name, cond)**

- **approx(a, b)**

- **econRipple(overrides)**

- **initRipple(overrides)**

## Phase 10: Persistence (`phase10-persistence/`)

### buildCyclePacket.js
- **buildCyclePacket_(ctx)**
  Reads: S.absoluteCycle, S.bondSummary, S.careJusticeDemand, S.cityDynamics, S.cityEventDetails, S.civicLoad, S.civicLoadFactors, S.civicLoadScore, S.compressedLine, S.creationDayAnniversary, S.crimeMetrics, S.crowdHotspots, S.crowdMap, S.cycleId, S.cycleInMonth, S.cycleOfYear, S.cycleRef, S.cycleSummary, S.cycleWeight, S.cycleWeightReason, S.demographicDrift, S.demographicShifts, S.domainPresence, S.dominantDomain, S.economicSummary, S.eveningFood, S.eveningSafety, S.eveningTraffic, S.eventArcs, S.generationalEvents, S.generationalSummary, S.godWorldYear, S.holiday, S.holidayLabel, S.holidayNeighborhood, S.holidayPriority, S.hospitalTalkback, S.isCreationDay, S.isFirstFriday, S.mediaSummary, S.migrationBrief, S.migrationDrift, S.namedSpotlights, S.neighborhoodDynamics, S.neighborhoodEconomies, S.neighborhoodMigration, S.nightlife, S.patternFlag, S.season, S.shockDuration, S.shockFlag, S.shockReasons, S.shockScore, S.storyHooks, S.textureTriggers, S.transitMetrics, S.weather, S.weatherSummary, S.worldEvents, S.worldPopulation
  Writes: S.careJusticeWriteStatus, S.cyclePacket

- **hospitalCapacity_(ctx)**
  Reads: S.demographicDrift

- **hospitalClosedStatus_(outcome)**

- **hospitalIntakeType_(raw)**

- **hospitalReconcileEventId_(cycle, popId)**

- **careLedgerRowId_(taken, base)**

- **hospitalRowId_(taken, cycle, popId)**

- **persistHospitalLedger_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.hospitalEvents
  Writes: S.hospitalCensus
  Sheets: Hospital_Ledger

- **persistCareJusticeCensus_(ctx)**
  Reads: S.absoluteCycle, S.careJusticeDemand, S.careJusticeWriteStatus, S.careVisitResult, S.cycleId, S.hospitalEvents, S.judicialEvents
  Sheets: Hospital_Ledger

- **persistJudicialLedger_(ctx)**
  Reads: S.judicialEvents
  Writes: S.judicialCensus

- **getCivicContextForPacket_(ss, cycle, cal)**
  Sheets: Civic_Office_Ledger, Election_Log

### commitSimulationLedger.js
- **commitSimulationLedger_(ctx)**

### cycleCheckpoint.js
- **ckIsDate_(v)**

- **ckEncodeValue_(v, path)**

- **ckDecodeValue_(v)**

- **ckKeyCount_(o)**

- **encodeCheckpointPayload_(payload)**

- **decodeCheckpointPayload_(encoded)**

- **chunkEncoded_(encoded, maxChars)**

- **chunkRows_(gen, chunks)**

- **joinChunks_(rows, expected)**

- **checkpointDigest_(encoded)**

- **buildCheckpointPayload_(ctx, fire, diags, gen)**
  RNG: ctx.rng / safeRand_(ctx)

- **validateCheckpointPayload_(payload, manifest)**

- **getCheckpointSheet_(ss)**
  Sheets: _CycleCheckpoint

- **readCheckpointManifest_(ss)**

- **writeCheckpointManifest_(ss, manifest)**

- **clearCheckpointTab_(ss)**

- **clearCheckpointChunks_(ss)**

- **readCheckpointChunkRows_(ss, n)**

- **collectCheckpointDiags_()**

- **restoreCheckpointDiags_(d)**

- **checkpointGateDecision_(cfg, elapsedMs)**

- **checkpointGate_(ctx, fire)**

- **saveCycleCheckpoint_(ctx, fire, o)**

- **armResumeTrigger_()**

- **deleteResumeTriggers_(onlyId)**

- **routeCheckpointAtAdmission_(ss, manifest, cfg, webOpts, allOpts, nowMs)**

- **resumeCore_(ss, fire)**
  Reads: S.auditIssues, S.engineErrorCount, S.phaseTimings
  Writes: S.phaseTimings
  Config: ctx.config.checkpointResumeFaultAt

- **resumeWorldCycle()**

### cycleExportAutomation.js
- **exportCurrentCycleAll()**

- **updateAllMirrors()**

- **fullExportAndMirror()**

- **exportRileyDigest()**
  Sheets: Riley_Digest

- **exportWorldPopulation()**
  Sheets: World_Population

- **exportSimulationLedger()**
  Sheets: Simulation_Ledger

- **exportContinuityLog()**

- **exportSingleSheet_(sheetName)**

- **sheetToText_(sheet)**

- **formatMirrorEntry_(sheetName, cycle, sheet)**
  Sheets: Riley_Digest, World_Population

- **getOrCreateExportFolder_()**

- **saveTextFile_(folder, fileName, content)**

- **appendToMirror_(folder, fileName, newContent)**

- **getCurrentCycleFromPopulation_(ss)**
  Sheets: World_Population

- **openExportFolder()**

- **showConfig()**

- **showAlert_(title, message)**

- **setupAutoExportTrigger()**

- **removeAutoExportTrigger()**

### persistenceExecutor.js
- **isWallClockStamp_(v)**

- **bareCycleStampToInWorld_(v)**

- **lifeHistoryWhoMap_(ctx)**

- **executePersistIntents_(ctx)**

- **persistWithRetry_(fn, label)**

- **appendRowWithRetry_(sheet, row, label)**

- **executeEnsureIntent_(ctx, intent)**

- **executeReplaceIntent_(ctx, intent)**

- **executeSheetIntents_(ctx, sheetName, intents)**
  Sheets: LifeHistory_Log

- **groupIntentsBySheet_(intents)**

- **getTotalIntentCount_(ctx)**

- **logIntentSummary_(ctx)**

### recordCycleWeather.js
- **recordCycleWeather_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.weather, S.weatherSummary, S.weatherTracking
  Config: ctx.config.cycleCount
  Sheets: Cycle_Weather

- **recordNeighborhoodWeather_(ctx, cycleId)**
  Reads: S.neighborhoodWeather, S.weather
  Sheets: Neighborhood_Weather

- **ensureCycleWeatherSheet_(ss)**

- **getWeatherForCycle_(ss, cycleId)**
  Sheets: Cycle_Weather

- **getWeatherHistory_(ss, startCycle, endCycle)**
  Sheets: Cycle_Weather

### recordMediaLedger.js
- **recordMediaLedger_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.cycleId, S.cycleWeight, S.cycleWeightReason, S.domainPresence, S.economicMood, S.eventArcs, S.mediaEffects, S.mediaIntake, S.nightlifeVolume, S.patternFlag, S.shockFlag, S.storyHooks, S.storySeeds, S.textureTriggers, S.weather, S.weatherMood, S.worldEvents
  Config: ctx.config.cycleCount
  Sheets: Cultural_Ledger, Media_Ledger

### recordWorldEventsv25.js
- **recordWorldEvents25_(ctx)**
  Reads: S.cityDynamics, S.civicLoad, S.cycleId, S.holiday, S.holidayPriority, S.isCreationDay, S.isFirstFriday, S.migrationDrift, S.month, S.nightlifeVolume, S.patternFlag, S.season, S.shockFlag, S.sportsSeason, S.storySeeds, S.weather, S.worldEvents
  Sheets: WorldEvents_Ledger

- **ensureWorldEventsLedger_(ctx)**
  Sheets: WorldEvents_Ledger

- **upgradeWorldEventsLedger_(ctx)**
  Sheets: WorldEvents_Ledger

### recordWorldEventsv3.js
- **recordWorldEventsv3_(ctx)**
  Reads: S.cycleId, S.worldEvents
  Config: ctx.config.cycleCount
  Sheets: WorldEvents_V3_Ledger
  RNG: ctx.rng / safeRand_(ctx)

### recordWorldEventsv3.test.js
- **assert(name, ok, extra)**

- **load(draws)**

### saveChaosCars.js
- **chaosTimestampUtc_(ctx)**
  Reads: S.cycleRef

- **writeChaosCarsRow_(ctx, payload)**
  Sheets: Chaos_Cars

### saveChaosCars.test.js
- **assert(label, cond, detail)**

### saveV3Seeds.js
- **migrateSeedDeckV4_(ss)**
  Sheets: Story_Seed_Deck

- **saveV3Seeds_(ctx)**
  Reads: S.contractSeeds, S.cycleId
  Config: ctx.config.cycleCount
  Sheets: Story_Seed_Deck

## Utilities (`utilities/`)

### archiveCitizenExits.js
- **citizenArchiveHeaders_(slHeader)**

- **citizenArchiveEnabled_(ctx)**
  Config: ctx.config.citizenArchiveEnabled

- **citizenArchiveLatestByPop_(ctx, slHeader)**
  Sheets: Citizen_Archive

- **citizenArchiveSourceEventId_(reason, cycle, popId)**

- **citizenExitDefects_(header, row, simYear)**

- **citizenArchiveNote_(header, row, simYear)**

- **citizenArchiveRow_(slHeader, slRow, reason, cycle, simYear)**

- **citizenArchiveCandidates_(header, body)**

- **archiveCitizenExits_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount, ctx.config.popIdHighWater
  Sheets: Simulation_Ledger

- **restoreStampDate_(d)**

- **restoreCitizenPlan_(popId, src, cycle, opts)**

### archiveLifeHistory.js
- **archiveLifeHistory()**

- **archiveLifeHistoryDryRun()**

- **maintainLifeHistoryLog_(ctx)**
  Sheets: LifeHistory_Log

- **stampLifeHistorySimClock_(ctx, logSheet)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount

- **runArchive_(dryRun, opts)**
  Sheets: LifeHistory_Log

- **logCycleSummary_(rows, iCycle, label)**

### bondIdGuard.test.js
- **check(name, fn)**

### bylineEngine.js
- **categorizeConfidence_(topScore, secondScore)**

- **themeAxis_(seed, journalist)**

- **inferSeedFormat_(seed)**

- **formatFitScore_(journalistName, format)**

- **formatAxis_(seed, journalistName)**

- **loadCycleCadence_(targetCycle, deckData)**

- **cadenceMultiplier_(journalistName, cadence, totalSeeds)**

- **cadenceAxis_(journalistName, state)**

- **filterRosterForByline_(roster)**

- **scoreByline_(seed, journalistName, state)**

- **scoreAllBylines_(seed, state)**

- **_runBylineSelfTests_()**

### careJusticeAccounting.js
- **careJusticeIntakeType_(system, raw)**

- **foldCareJusticeReceipts_(receipts, seen)**

- **careJusticeCellKey_(system, scope, neighborhood, intakeType)**

- **careJusticeBlankCell_()**

- **buildCareJusticeCensus_(input)**

- **careJusticeRow_(cycle, system, scope, neighborhood, type, coveredPopulation)**

- **careJusticeAdd_(into, from)**

- **careJusticeBlank_(row)**

- **careJusticeVisitRows_(cycle, scopes, visits, blankCovered)**

- **validateCareJusticeCensus_(rows)**

- **careJusticeCensusRowValues_(row)**

- **careJusticeIsBlank_(v)**

- **careJusticeStay_(raw, key)**

- **careJusticeLedgerCols_(system, header)**

- **deriveCareJusticeMovements_(cycle, ledgers, hoodNames)**

- **careJusticeTailBlocks_(tailValues)**

- **careJusticeNumberedCells_(rows, system)**

- **careJusticeOtherWindow_(opening, intakes, history)**

- **planCareJusticeCensus_(args)**
  Reads: S.careJusticeDemand

- **careJusticeRowKey_(row)**

- **careJusticeCellText_(v)**

- **careJusticeWritePlan_(tail, firstTailRow, plan)**

- **careJusticeTargetProblem_(existing, startRow, replaces)**

- **careJusticeFirstContent_(rows, firstRow, from)**

- **careJusticeVerifyBlock_(tail, plan)**

- **careJusticeAnchorRow_(colA)**

- **careJusticeWhole_(v)**

- **careJusticeMethodVersion_(row)**

- **careJusticeHospitalStrain_(input)**

### careRule.js
- **careGroupOf_(status, careRule)**

- **inCareThisCycle_(status, careRule)**

- **loadCareRule_(ctx)**
  Writes: S.careRule
  Config: ctx.config.careLinePoolsOn

### careVisitConfig.js
- **careVisitKindByKey_(key, kinds)**

- **careVisitKindEligible_(kind, season, lifeState)**

- **careVisitKindFor_(rng, kinds, season, lifeState)**

- **careVisitPlaceFor_(biz, hood)**

### chaosCarsConfig.js
- **validateOutcome(outcomeText)**

- **validateVehicleConfig(config)**

- **escapeRegExpChaos_(s)**

- **isArrayChaos_(x)**

- **loadChaosCarsConfig_()**

- **chaosOutcomePool_(vehicle, scope)**

- **validateAllChaosConfigs_(configs)**

### chaosCarsConfig.test.js
- **assert(label, cond, detail)**

- **assertThrows(label, fn, expectedMessageFragment)**

### chaosCarsDecay.js
- **chaosDecayFraction_(column, residual)**

- **chaosDecayResidualOneCycle_(residual, column)**

- **chaosResidualAfter_(initialMagnitude, column, cyclesSince)**

### chaosCarsDecay.test.js
- **assert(label, cond, detail)**

### citizenDerivation.js
- **economicParameters_()**
  Sheets: Economic_Parameters

- **canonicalRolesSet_()**

- **hashSeed_(s)**

- **rand01_(seed, salt)**

- **pickFromCDF_(r, cdf)**

- **ageBracket_(age)**

- **lookupIncome_(roleType)**

- **computeCareerStage_(seed, age, roleType)**

- **buildLedgerFreqSnapshot_(headers, data, options)**

- **freqWeightedDraw_(r, counts)**

- **freqWeightedDrawCanonical_(r, counts)**

- **deriveRoleType_(seed, neighborhood, ledgerFreq)**

- **sanitizeEduCounts_(counts)**

- **deriveEducationLevel_(seed, neighborhood, age, ledgerFreq)**

- **deriveGender_(seed, neighborhood)**

- **deriveYearsInCareer_(seed, age, careerStage)**

- **deriveDebtLevel_(seed, age, income)**

- **deriveNetWorth_(seed, age, income, careerStage)**

- **lookupNeighborhood_(provided, seed, ledgerFreq)**

- **deriveCitizenProfile_(seed, age, neighborhood, ledgerFreq, options)**

### citizenDialMap.js
- **pressureCauseOfText_(text)**

- **gradedParts_(tag)**

- **gradedNudges_(tag)**

- **gradedTag_(kind, dial, up, band)**

- **baseTag_(tag)**

- **scale_(fx, mult)**

- **nudgesForEvent_(tag, severityMult, text)**

- **nudgesForReflection_(eventTag, affectTag, severityMult, text)**

- **hasTag_(tag, text)**

- **pressureAbsCycle_(line)**

- **pressureState_(lifeHistory, cycle)**

- **pressureBar_(ctx, key)**

- **pressureRun_(lifeHistory, cycle, cause)**

- **pressureRunFromState_(ctx, row, iLife, cause, cycle)**

- **emitPressureTag_(ctx, row, iLife, popId, cause, text, opts)**
  Reads: S.absoluteCycle, S.cycleId, S.pressureCounts, S.pressureTagged
  Writes: S.pressureCounts, S.pressureTagged
  Config: ctx.config.cycleCount, ctx.config.householdCarriesChildOn, ctx.config.youthTextureOnlyOn
  Sheets: LifeHistory_Log

- **pressureText_(cause, seed)**

### citizenMemory.js
- **setDialTuning_(t)**

- **clamp100_(n)**

- **round1_(n)**

- **newCitizen_(base)**

- **current_(c, dial)**

- **roomScaled_(cur, delta)**

- **applyEvent_(c, event)**

- **applyCycleEffects_(c, netFx)**

- **applyTaggedEvent_(c, tag, dialMap, severityMult)**

- **applyReflectionDualTag_(c, eventTag, affectTag, dialMap, severityMult)**

- **accreteReflectionsIntoBase_(c, reflections, dialMap, mult, frac)**

- **settleCycle_(c)**

- **bandIndex_(v)**

- **band_(c, dial)**

- **dialLadder_(v, table)**

- **dialPos_(v)**

- **dialHigh_(v, k)**

- **dialLow_(v, k)**

- **dialMultiplier_(c, dial)**

- **describe_(c)**

- **snapshot_(c)**

- **serialize_(c)**

- **deserialize_(obj)**

- **accrueChaos_(c, severity, type, cycle)**

- **checkChaosReaction_(c)**

- **applyChaosReaction_(c)**

- **decayChaosExposure_(c, currentCycle)**

- **rotatedScanStart_(n, cycle)**

- **integrityWornByPressure_(pressure, cycle)**

- **integrityWearDue_(ds, cycle, rate, floor)**

- **applyIntegrityWear_(c, worn, cycle, rate, floor)**

- **credentialBand_(edu)**

- **bandClamp_(v)**
  Writes: S.contests

- **contestRoll_(S, rng, aTerms, bTerms, site, aId, bId)**
  Reads: S.contests
  Writes: S.contests

### compressLifeHistory.js
- **griefConfigNumber_(ctx, key, min, max, integerOnly)**

- **getGriefConfig_(ctx)**
  Reads: S.relationshipBonds
  Sheets: Reflection_Intake

- **readDialTuning_(ctx)**

- **dialPulseHeaders_()**

- **copyDialBase_(base)**

- **dialBaseReadable_(base)**

- **noteDialStep_(tally, label, before, base)**

- **noteCarrySplit413_(tally, before, base, share)**

- **signed2_(n)**

- **buildDialMoves_(ctx, rows, idxs, cycle, tallies, kinds, counts)**

- **readPendingReflections_(ctx)**
  Sheets: Reflection_Intake

- **nudgeBondIntensity_(bonds, totals, fromPop, toPop, delta, cycle)**

- **compressLifeHistory_(ctx, options)**
  Reads: S.absoluteCycle, S.biasIntents, S.contests, S.cycleId, S.lifeHistoryCompression, S.maneuver, S.pendingCascades, S.pressureCounts, S.relationshipBonds
  Writes: S.lifeHistoryCompression
  Config: ctx.config.householdCarriesChildOn, ctx.config.integrityWearFloor, ctx.config.integrityWearRate
  Sheets: Dial_Pulse, Reflection_Intake

- **parseLifeHistoryEntries_(historyStr)**

- **parseHistoryLine_(line)**
  Sheets: Intake

- **extractCycleNumber_(text)**

- **parseLastUpdateCycle_(profileStr)**

- **computeProfile_(entries, currentCycle, basis)**

- **applyTagToTraits_(tag, weight, traitScores)**

- **extractMotifs_(text, weight, motifCounts)**

- **sanitizeMotif_(s)**

- **assignArchetype_(traitScores)**

- **getModifiers_(traitScores, archetype)**

- **getTopN_(counts, n)**

- **round2_(n)**

- **formatProfileString_(profile, cycle, basis)**

- **shortHash_(s)**

- **trimLifeHistory_(entries, keepCount, profile, cycle)**

- **createCompressedBlock_(oldEntries, profile, cycle)**

- **getCitizenArchetype_(ctx, popId)**

- **getCitizenDialBands_(ctx, popId, dialStrOpt)**

- **conductCohortRow_(row, cols, simYear)**

- **parseProfileString_(profileStr)**

- **parseDialState_(str)**

- **buildFandomDonors_(rows, iPopID, iDialState, iHousehold)**

- **arrivalStartDials_(row, idxs, simYear, popId)**

- **inheritFandom_(row, selfPop, idxs, donors)**

- **serializeDialState_(c)**

- **pushFromResolves_(text)**

- **zeroMood_(c)**

- **parseMemoryRegisters_(str)**

- **validGriefCycle_(n)**

- **griefCycleNumber_(raw)**

- **foldGriefCascades_(regs, cascades)**

- **pruneExpiredGrief_(regs, cycle)**

- **activeGriefFromRegisters_(str, cycle)**

- **foldBiasIntents_(regs, intents, cycle)**

- **foldAgedOutEntries_(c, entries, keepCount, regs, unstampedOnly)**

- **foldNewEntries_(c, newEntries, regs, tune, kindsOut, nowCycle, carry)**

- **foldOneEntry_(c, e, regs)**

- **captureUnlived_(e, regs)**

- **deriveArchetypeFromBands_(c)**

- **formatDialFace_(c, entries, cycle)**

- **dialFaceShim_(c)**

### cycleModes.js
- **seededRng_(seed)**
  RNG: ctx.rng / safeRand_(ctx)

- **seededRngFor_(seed, salt)**

- **hashInt32_(x)**

- **hashString_(str)**

- **initializeModeFlags_(ctx)**

- **cycleModeOffLive_(ctx, mode)**

- **initializeDryRunMode_(ctx)**

- **initializeReplayMode_(ctx, cycleId)**
  RNG: ctx.rng / safeRand_(ctx)

- **initializeSeededRng_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount
  RNG: ctx.rng / safeRand_(ctx)

- **saveCycleSeed_(ctx)**
  Reads: S.cycleId, S.holiday, S.weather, S.worldEvents, S.worldPopulation
  Config: ctx.config.cycleCount
  Sheets: Cycle_Seeds

- **loadCycleSeed_(ss, cycleId)**
  Sheets: Cycle_Seeds

- **buildCycleChecksum_(ctx)**
  Reads: S.holiday, S.relationshipBonds, S.storySeeds, S.weather, S.worldEvents, S.worldPopulation

- **compareReplayOutput_(ctx)**
  Reads: S.holiday, S.weather, S.worldEvents

- **initializeProfileMode_(ctx)**

### cycleModes.rng.test.js
- **check(name, fn)**

### diagnoseDashboardData.js
- **diagnoseDashboardData()**
  Sheets: Oakland_Sports_Feed

### ensureCrimeMetrics.js
- **crimeIterationHoods_(S)**
  Reads: S.canonHoods, S.neighborhoodState

- **crimeProfileFor_(hood, S)**
  Reads: S.neighborhoodState

- **ensureCrimeMetricsSchema_(ss)**

- **getCrimeMetrics_(ss)**
  Sheets: Crime_Metrics

- **crimeMetricsRowData_(neighborhood, m, cycle)**

- **batchUpdateCrimeMetrics_(ctx, metricsMap)**
  Reads: S.absoluteCycle, S.crimeMetricsRowCells
  Writes: S.crimeMetricsRowCells
  Sheets: Crime_Metrics

- **calculateCrimeShifts_(prevMetrics, currMetrics)**

### ensureCultureLedger.js
- **ensureCulturalLedger_(ctx)**
  Sheets: Cultural_Ledger

### ensureFaithLedger.js
- **faithVocabFor_(tradition)**

- **ensureFaithLedgerSchema_(ss)**

- **ensureFaithOrgsSchema_(ss)**
  Sheets: Faith_Organizations

- **getFaithOrganizations_(ss)**
  Sheets: Faith_Organizations

- **getFaithOrgsByNeighborhood_(ss, neighborhood)**

- **getFaithOrgsByTradition_(ss, tradition)**

- **getRecentFaithEvents_(ss, cyclesBack)**
  Sheets: Faith_Ledger

- **recordFaithEvent_(ctx, event)**
  Reads: S.absoluteCycle
  Sheets: Faith_Ledger

- **batchRecordFaithEvents_(ctx, events)**
  Reads: S.absoluteCycle
  Sheets: Faith_Ledger

- **getHolyDayForTradition_(tradition, month)**

- **pickFaithEvent_(eventType, rng, tradition)**

- **calculateAttendance_(congregation, eventType, rng)**

- **getFaithLeader_(organization)**

### ensureMediaLedger.js
- **ensureMediaLedger_(ctx)**

### ensureNeighborhoodDemographics.js
- **ensureNeighborhoodDemographicsSchema_(ss)**
  Sheets: Neighborhood_Demographics

- **getNeighborhoodDemographics_(ss)**
  Sheets: Neighborhood_Demographics

- **getNeighborhoodDemographic_(ss, neighborhood)**

- **updateSingleNeighborhoodDemographics_(ss, neighborhood, demographics, cycle)**

- **batchUpdateNeighborhoodDemographics_(ss, demographicsMap, cycle)**

- **seedNeighborhoodDemographicsFromLedger_(ss, cycle, simYear)**
  Sheets: Simulation_Ledger

- **calculateDemographicShifts_(previous, current)**

- **getDemographicWeightedNeighborhoods_(demographics, citizenType)**

### ensureRelationshipBonds.js
- **ensureRelationshipBondsSchema_(ss)**
  Sheets: Relationship_Bonds

- **ensureRelationshipBondLedgerSchema_(ss)**
  Sheets: Relationship_Bond_Ledger

- **ensureRelationshipBondSchemas_(ctx)**

- **validateRelationshipBondsSchema_(ss)**
  Sheets: Relationship_Bonds

### ensureTransitMetrics.js
- **ensureTransitMetricsSchema_(ss)**

- **getBARTStations_()**

- **getBARTStationForNeighborhood_(neighborhood)**

- **getACTransitLines_()**

- **getTrafficCorridors_()**

- **getTransitMetrics_(ss, cycle)**
  Sheets: Transit_Metrics

- **getTransitSummary_(ss, cycle)**

- **transitMetricsRow_(timestamp, cycle, m)**

- **recordTransitMetrics_(ctx, metrics)**
  Reads: S.absoluteCycle
  Sheets: Transit_Metrics

- **batchRecordTransitMetrics_(ctx, metricsArray)**
  Reads: S.absoluteCycle
  Sheets: Transit_Metrics

- **calculateRidershipModifier_(context)**

- **calculateTrafficModifier_(context)**

- **getNearestBARTStation_(neighborhood)**

### ensureWorldEventsV3Ledger.js
- **ensureWorldEventsV3Ledger_(ctx)**
  Sheets: WorldEvents_V3_Ledger

### exportCitizensSnapshot.js
- **exportCitizensSnapshot_()**
  Sheets: Simulation_Ledger

- **exportCivicOfficials_()**
  Sheets: Civic_Office_Ledger

- **exportAllCitizenData_()**

- **findCol_(colMap, names)**

- **ensureExportsFolder_()**

### exportCycleArtifacts.js
- **exportCycleArtifacts_(ctx, opts)**
  Reads: S.absoluteCycle, S.cycleId
  Config: ctx.config.cycleCount

- **normalizeSummarySnapshot_(S, ctx)**

- **buildCycleContextPack_(S, ctx, cycleId)**
  Reads: S.careJusticeDemand, S.cityDynamics, S.crimeMetrics, S.cycleActiveCitizens, S.economicMood, S.grantsThisCycle, S.initiativeEvents, S.season, S.votesThisCycle, S.weather, S.worldEvents

- **slimVotes_(votes)**

- **slimGrants_(grants)**

- **slimInitiativeEvents_(events)**

- **inferKeyCitizens_(votes, initiativeEvents, activeCitizens)**

- **buildContinuityHints_(S, ctx)**
  Reads: S.eventArcs, S.frequentCitizens, S.recurringCitizens, S.votesThisCycle

- **countDomains_(events, domains)**

- **ensureFolderByName_(name)**

- **writeOrUpdateFile_(folder, filename, contents, forceWrite)**

- **readJsonFile_(folder, filename)**

- **capManifestCycles_(manifest, maxCycles)**

- **sha256Hex_(str)**

- **pad2_(n)**

### exportSchemaHeaders.js
- **exportAndPushToGitHub()**

- **exportAllHeaders()**

- **exportSingleSheetHeaders(sheetName)**

- **columnToLetter_(col)**

### godWorldDashboard.js
- **createGodWorldDashboard()**
  Sheets: Dashboard

- **refreshDashboard()**
  Sheets: Dashboard

### godWorldMenu.js
- **onOpen()**

### neighborhoodPulseMap.js
- **mergeFx_(acc, fx)**

- **pulseForEvent_(tag, tags, text)**

- **recordPulse_(S, neighborhood, tag, tags, text)**
  Reads: S.neighborhoodPulse
  Writes: S.neighborhoodPulse

- **pulseKindLifts_(kind)**

- **pulseKindForLine_(lineKind, writtenTag)**

### neighborhoodPulseMap.test.js
- **check(name, cond)**

### ownEventsAge.js
- **ownEventsMinAge_()**

- **underOwnEventsAge_(birthYear, simYear)**

- **ownEventsSimYear_(ctx)**
  Reads: S.absoluteCycle, S.cycleId, S.simYear
  Config: ctx.config.cycleCount

- **rowUnderOwnEventsAge_(ctx, row, headers)**

- **adultTextureMinAge_()**

- **rowUnderAdultTextureAge_(ctx, row, headers)**

### popIdAllocator.js
- **popIdActiveMax_(rows, iPop)**

- **popIdFormat_(n)**

- **popIdNext_(highWater, activeMax)**

- **nextPopIdLocked_(ctx)**
  Config: ctx.config.popIdHighWater

- **persistPopIdHighWater_(ctx)**
  Config: ctx.config.popIdHighWater

### priorityEngine.js
- **normalizeCoverageDomain_(domain)**

- **parseCoverageRow_(row, headers)**

- **loadCoverageStateForDomain_(seedDomain, coverageData, currentCycle)**

- **computeCoverageMultiplier_(seedDomain, coverageState)**

- **computePriorityScore_(seed, auditPattern, coverageState)**

- **isConsequenceFloor_(seed, auditPattern, coverageState)**

- **_runPrioritySelfTests_()**

### resolveCitizen.js
- **resolveNameKey_(first, last)**

- **resolveRowObject_(headers, row)**

- **resolveIsPopId_(q)**

- **resolveCitizen_(query, src)**

### restoreCarryForward103.js
- **restoreCarryForward103()**

### rippleLedger.js
- **rippleCycleStamp_(ctx)**
  Reads: S.cycleRef

- **recordRipple_(ctx, e)**
  Reads: S.cycle, S.cycleId, S.rippleEvents
  Writes: S.rippleEvents
  Sheets: Ripple_Ledger

- **recordHookRipple_(ctx, causeType, hook, sourceEngine)**

### rippleLedger.test.js
- **assert(name, cond)**

### rosterLookup.js
- **loadRoster_()**

- **getRoster_()**

- **getJournalist_(name)**

- **getJournalistTone_(name)**

- **getJournalistDesk_(name)**

- **getJournalistBySignal_(signalType)**

- **getJournalistsByDesk_(deskName)**

- **formatJournalist_(name, suffix)**

- **formatJournalistShort_(name)**

- **getArcReporterFromRoster_(arcType, domain)**

- **getSportsAssignment_(sportsSeason)**

- **isValidJournalist_(name)**

- **getAllJournalistNames_()**

- **getJournalistOpeningStyle_(name)**

- **getJournalistThemes_(name)**

- **getJournalistSamplePhrases_(name)**

- **getJournalistBackground_(name)**

- **getVoiceGuidance_(journalistName, storyType)**

- **getFullVoiceProfile_(name)**

- **getVoiceProfileObject_(name)**

- **findJournalistsByTheme_(theme)**

- **getThemeKeywordsForDomain_(domain, hookType)**

- **bylineEligible_(name)**

- **onDesk_(name, deskKeys)**

- **suggestStoryAngle_(eventThemes, signalType, usageCounts, excludeNames, deskKeys)**

- **matchCitizenToJournalist_(citizenArchetype, neighborhoodContext, storyDomain)**

### safeRand.js
- **safeRand_(ctx)**
  Reads: S.cycleId
  Config: ctx.config.cycleCount, ctx.config.rngSeed
  RNG: ctx.rng / safeRand_(ctx)

- **uniqueGeneratedId_(ctx, bucket, genFn)**
  RNG: ctx.rng / safeRand_(ctx)

- **seedGeneratedIds_(ctx, bucket, ids)**

### setupCivicLedgerColumns.js
- **setupCivicLedgerColumns()**
  Sheets: Civic_Office_Ledger

- **fixElliottCraneStatus()**
  Sheets: Civic_Office_Ledger

- **fixElliottCraneStatus_(sheet, data, headers)**

### setupInitiativeTrackerValidation.js
- **setupInitiativeTrackerValidation()**
  Sheets: Initiative_Tracker

- **applyInitiativeDropdown_(sheet, startRow, col, numRows, values, name)**

- **clearInitiativeTrackerValidation()**
  Sheets: Initiative_Tracker

### setupSportsFeedValidation.js
- **isCitizenOnlyFeedEntry_(e)**

- **publicSportsFeedEntries_(entries)**

- **setupSportsFeedValidation()**
  Sheets: Oakland_Sports_Feed

- **setupOaklandFeedOnly()**
  Sheets: Oakland_Sports_Feed

- **setupFeedSheet_(sheet, city, teamValues, neighborhoodValues)**

- **mapNeighborhoods_(ss)**
  Sheets: Neighborhood_Map

- **feedHeaderRow_(sheet)**

- **applyDropdownValidation_(sheet, startRow, col, numRows, values, name)**

- **clearSportsFeedValidation()**

### sheetCache.js
- **createSheetCache_(ss)**

- **createColIndex_(header)**

- **safeColRead_(row, colIndex, defaultValue)**

### sheetCache.test.js
- **check(name, cond)**

- **mkSS(opts)**

### sheetNames.js
- **getSheet_(ss, sheetNameConstant)**

### sportsWeekRecord.js
- **parseSportsWeekRecord_(raw)**

- **sportsWeekForEntry_(entry)**

- **foldSportsWeeks_(first, next, label)**

- **sportsWeeklyResult_(entries, matchesTeam)**
  Reads: S.sportsSeason

- **buildSportsWeek_(franchise, weekly, lens, historyByCycle, currentCycle)**

- **sportsWeekClass_(franchise, wk)**

- **sportsMedian_(vals)**

- **sportsReach_(lens, phase)**

- **sportsFranchiseWeight_(franchise, weights)**

- **sportsUnsigned_(franchise, g, depth, weights)**

- **franchiseWeightConfig_(ctx)**

- **driftFranchiseWeight_(ctx, S)**
  Reads: S.franchiseWeightCarry, S.sportsWeek, S.sportsWeekReach

- **addSportsWeekIntensity_(franchise, wk, depth, phase, venue, pastUnsigned, weights)**

- **buildSportsCity_(weeks, pastCity)**

- **sportsBandAtLeast_(city, band)**

- **sportsRung_(lens, city)**

- **playedClubPhase_(S)**
  Reads: S.sportsAtmosphereEnabled, S.sportsSeason, S.sportsWeek

- **sportsBarTerm_(weeks, hood, nightlifeOn)**

- **sportsLastGameWeek_(historyByCycle, currentCycle)**

- **sportsAftermathKind_(lastWeek, rawLens)**

- **sportsAftermathShare_(lastShare, kind, quiet, rate)**

- **sportsFadeRateConfig_(ctx)**
  Config: ctx.config.sportsFadeRate

- **parseSportsStreak_(raw)**

- **sportsStreakHeadlineConfig_(ctx)**
  Config: ctx.config.sportsStreakHeadline

- **markSportsStreakHeadline_(weeks, bar)**

### textCrawler.js
- **crawlAllTxtFiles(rootFolderId, outputFileName)**

- **runTextCrawler()**

### tier1EssenceEvents.js
_No top-level function declarations found (helper/constants file)._

### unemployment.js
- **isUnemployedStatus_(status)**

- **unemployedSinceOf_(cell)**

- **outOfWork_(status, sinceCell)**

- **unemploymentDials_(ctx)**

- **unemployedCatchUpDials_(ctx)**

- **unemploymentCols_(header)**

- **requireUnemploymentCols_(ux, who)**

- **unemployedSkillTag_(role)**

- **beginUnemployment_(row, ux, cycle, payBefore, dials)**

- **endUnemployment_(row, ux)**

- **unemployedWageBase_(row, ux, header, popId, stage)**

- **restoreStatusFor_(prior, row, ux)**

- **unemployedPensionBase_(row, ux)**

- **outOfWorkPopIds_(header, rows)**

- **householdOutOfWork_(membersRaw, head, set)**

- **beginNoSeatArrival_(ctx, row, header, cycle, payBefore, dials, age)**

### utilityFunctions.js
- **pickRandom_(arr, rng)**

- **pickRandomSet_(arr, count, rng)**

- **pickWeightedSet_(arr, weights, count, rng)**

- **engine391Num_(ctx, key, min, max)**

- **engine391Str_(ctx, key, shape)**

- **maybePick_(arr, rng)**

- **shortId_()**

- **ensureSheet_(ss, name, headers)**

- **requireTab_(ss, name)**

- **colIndex_(letter)**

- **safeGet_(sheet, row, col)**

- **normalizeIdentity_(name)**

- **identityMatch_(name1, name2)**

- **domainAllowed_(ctx, domain)**
  Reads: S.suppressDomains

- **normalizeDomain_(d)**

- **getSimSpreadsheetId_()**

- **openSimSpreadsheet_()**

### v2DeprecationGuide.js
- **scanForDeprecatedPatterns_(code)**

- **v3Random_(ctx)**
  RNG: ctx.rng / safeRand_(ctx)

### webTrigger.js
- **webSha256Hex_(str)**

- **webKeysCollide_(props)**

- **readFireAdmission_(param)**

- **doGet(e)**

- **doPost(e)**

### workLines.js
- **employerClassOf_(employerBizId)**

- **isWorkLifeLine_(text)**

- **isWorkplaceLine_(text)**

- **retiredLife_(roleType, status)**

- **outOfWorkLine_(statusLower, unemployedSince)**

- **workLineFits_(employerBizId, roleType, status, age, unemployedSince)**

- **worksAtAll_(employerBizId, roleType, status, age, unemployedSince)**

- **hasJobOfRecord_(employerBizId)**

- **workLinePool_(pool, fits, works)**

- **employerNameById_(ctx, bizId)**
  Sheets: Business_Ledger

- **employerOfRecordLabel_(ctx, bizId)**

### writeIntents.js
- **initializePersistContext_(ctx)**

- **createWriteIntent_(tab, kind, address, values, reason, domain, priority)**

- **queueCellIntent_(ctx, tab, row, col, value, reason, domain, priority)**

- **queueRangeIntent_(ctx, tab, startRow, startCol, values, reason, domain, priority)**

- **queueAppendIntent_(ctx, tab, row, reason, domain, priority)**

- **queueBatchAppendIntent_(ctx, tab, rows, reason, domain, priority)**

- **queueReplaceIntent_(ctx, tab, allRows, reason, domain, priority)**

- **queueEnsureTabIntent_(ctx, tab, headers, reason, domain, priority)**

- **queueLogIntent_(ctx, tab, row, reason)**

- **getIntentsForSheet_(ctx, tab)**

- **getIntentCountsByDomain_(ctx)**

- **getIntentSummary_(ctx)**

- **clearAllIntents_(ctx)**

- **validateIntent_(intent)**

---

**Files scanned:** 189
**Functions mapped:** 2047
