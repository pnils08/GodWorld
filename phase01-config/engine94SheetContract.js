/**
 * engine94SheetContract.js — code-carried Sheet contract for engine.94.
 *
 * A production deploy carries Apps Script code, not sandbox Sheet mutations.
 * Before the first cache read or Cycle mutation, this guard:
 *   - seeds missing engine.94 World_Config rows with the approved calibration;
 *   - appends the three approval-ceiling state headers when missing;
 *   - preserves valid operator-tuned config values;
 *   - rejects duplicates, malformed values, or schema conflicts before writing.
 *
 * The seed values are one-time migration payload, not runtime fallbacks.
 * Consumers continue to read and validate ctx.config every Cycle.
 */

var ENGINE94_CONFIG_SEEDS = [
  ['folkMemoryWindow', 8, 'engine.94 Cycles of recent folk memory (runtime capped at 12)', 1, 52, true],
  ['griefDurationCycles', 3, 'engine.94 ordinary grief duration in Cycles', 1, 52, true],
  ['griefHolidayDurationCycles', 5, 'engine.94 stress-holiday grief duration in Cycles', 1, 52, true],
  ['griefParticipationMultiplier', 0.80, 'engine.94 active-grief atmospheric participation multiplier', 0, 2, false],
  ['griefPublicActivityMultiplier', 0.75, 'engine.94 public and out-and-about pool multiplier', 0, 2, false],
  ['griefSupportMultiplier', 1.25, 'engine.94 living-support pool multiplier', 0, 2, false],
  ['griefResponseChance', 0.35, 'engine.94 maximum-one reserved response probability', 0, 1, false],
  ['approvalCeilingThreshold', 80, 'engine.94 approval at or above this value advances the high-approval streak', 1, 100, false],
  ['approvalCeilingMinStreakCycles', 3, 'engine.94 minimum consecutive high-approval Cycles before scandal rolls', 1, 1000, true],
  ['approvalCeilingBaseChance', 0.05, 'engine.94 scandal probability at the minimum streak', 0, 1, false],
  ['approvalCeilingChanceStep', 0.05, 'engine.94 added scandal probability per high-approval Cycle beyond the minimum', 0, 1, false],
  ['approvalCeilingMaxChance', 0.30, 'engine.94 maximum per-Cycle high-approval scandal probability', 0, 1, false],
  ['approvalCeilingScandalDurationCycles', 3, 'engine.94 auto-scandal duration in Cycles', 1, 1000, true],
  ['approvalCeilingApprovalDrop', 12, 'engine.94 immediate approval-point drop when an auto-scandal fires', 0, 100, false],
  ['approvalCeilingElectionPenalty', 25, 'engine.94 incumbent-score penalty while Status is scandal', 0, 100, false]
];

// engine.133 — city health system physics (docs/plans/2026-08-29-city-health-system.md D6).
// Same self-arm contract as engine.94 (seeded when missing, validated when
// present), carried as its own list so the engine.94 fourteen stay exact.
var ENGINE133_CONFIG_SEEDS = [
  ['illnessBaseline', 0.035, 'engine.133 city illness rate resting level; the attractor pulls the rate here', 0, 0.15, false],
  ['illnessAttractorPull', 0.12, 'engine.133 fraction of the (baseline - rate) gap closed per Cycle', 0, 1, false],
  ['illnessEventStrain', 0.015, 'engine.133 city-rate bump per salient weather event that Cycle (frost/snow at half)', 0, 0.1, false],
  ['illnessHoodWeightMin', 0.5, 'engine.133 lower clamp on a hood structural illness weight before envelope normalization', 0.1, 1, false],
  ['illnessHoodWeightMax', 2.0, 'engine.133 upper clamp on a hood structural illness weight before envelope normalization', 1, 5, false],
  // engine.215 — both were read by updateNeighborhoodDemographics with a default
  // and never seeded, so every Cycle filed a missing-config notice that the
  // repeating-event detector then reported as a recurring civic issue.
  ['illnessConvergenceRate', 0.25, 'engine.102 fraction of a hood sick-count gap closed per Cycle (floor 3 per Cycle)', 0, 1, false],
  ['illnessInitiativeRelief', 0.25, 'engine.133 share of a hood expected sick count a health initiative relieves at full strength', 0, 1, false]
];

// engine.96 (S413) — business lifecycle tunables, the Task 3 table signed off by the
// builder 2026-08-01 (docs/plans/2026-08-01-business-lifecycle-generator.md). Same
// self-arm contract as engine.133: seeded once, read from ctx.config each Cycle,
// tuned by editing the sheet cell. applyBusinessDynamics_ asserts every key.
var ENGINE96_CONFIG_SEEDS = [
  ['bizDriftMaxUp', 1.0, 'engine.96 max +pp Growth_Rate move per Cycle', 0, 10, false],
  ['bizDriftMaxDown', 1.0, 'engine.96 max -pp Growth_Rate move per Cycle', 0, 10, false],
  ['bizGrowthCeil', 40, 'engine.96 Growth_Rate ceiling (pp)', 0, 100, false],
  ['bizGrowthFloor', -10, 'engine.96 Growth_Rate floor (pp)', -100, 0, false],
  ['bizNoiseBound', 0.25, 'engine.96 seeded noise half-width (pp), texture only', 0, 2, false],
  ['bizCoverageUnit', 0.10, 'engine.193 edition-coverage deviation from its own 6-week mean that pays the full +-0.5 event term (continuous)', 0.01, 1, false],
  ['bizVitalityGain', 0.15, 'engine.96 pp drift per vitality point from the city median hood RetailVitality (engine.193; clamped +-0.5)', 0, 1, false],
  ['bizSuccessWindow', 3, 'engine.96 consecutive prosperous Cycles before success pressure bites (27.10)', 1, 52, false],
  ['bizSuccessVitalityHigh', 9.0, 'engine.96 hood RetailVitality that counts as prosperous', 0, 10, false],
  ['bizSuccessApprovalHigh', 85, 'engine.96 mayor approval that counts as golden-era', 0, 100, false],
  ['bizSuccessPenalty', 0.3, 'engine.96 pp drift penalty on incumbents under sustained success', 0, 5, false],
  ['bizDisruptBaseChance', 2, 'engine.96 % per-Cycle disruption-shock chance per business (seeded)', 0, 100, false],
  ['bizDisruptSuccessMult', 3, 'engine.96 disruption-chance multiplier while the success window is active', 1, 10, false],
  ['bizDisruptShock', 2.0, 'engine.96 pp one-Cycle negative shock on disruption', 0, 10, false],
  ['bizClosureStreak', 8, 'engine.96 consecutive negative-growth Cycles for closure eligibility (Task 7)', 1, 104, false],
  ['bizClosureRevenueFloorPct', 40, 'engine.96 revenue below this % of the sector mint median closes (Task 7, with the streak)', 0, 100, false],
  ['bizEventShockScale', 1.0, 'engine.96 scale of each event-driven pp contribution; event term capped +-2.0', 0, 5, false],
  ['bizVol_faith', 0.5, 'engine.96 sector volatility multiplier: faith', 0, 5, false],
  ['bizVol_retail', 1.2, 'engine.96 sector volatility multiplier: retail', 0, 5, false],
  ['bizVol_food', 1.3, 'engine.96 sector volatility multiplier: food / nightlife', 0, 5, false],
  ['bizVol_health', 0.7, 'engine.96 sector volatility multiplier: health', 0, 5, false],
  ['bizVol_tech', 1.5, 'engine.96 sector volatility multiplier: tech', 0, 5, false],
  ['bizVol_professional', 0.8, 'engine.96 sector volatility multiplier: professional', 0, 5, false],
  ['bizVol_construction', 1.1, 'engine.96 sector volatility multiplier: construction', 0, 5, false],
  ['bizVol_arts', 1.2, 'engine.96 sector volatility multiplier: arts / media', 0, 5, false],
  ['bizVol_education', 0.6, 'engine.96 sector volatility multiplier: education', 0, 5, false],
  ['bizVol_default', 1.0, 'engine.96 sector volatility multiplier: small neighborhood business (fallback)', 0, 5, false],
  ['bizInitiativeStallDrag', 0.5, 'engine.250: share of bizEventShockScale a stalled / blocked / suspended / defunded initiative drains from every business in its hoods, each Cycle it stands (builder-ruled half weight; 1 = as hard as chaos at the business, 0 = off)', 0, 2, false],
  ['treasuryOpeningBalance', 100000000, 'engine.262 city treasury opening balance — general fund, Baylight apart (builder 2026-09-28); read once, when City_Treasury is empty', 0, 100000000000, false],
  ['treasuryWeeklyAllocation', 5000000, 'engine.262 weekly budget allocation credited to the city treasury every fire (builder 2026-09-28)', 0, 1000000000, false],
  ['bizSportsWeekPp', 2.0, 'engine.205 slice D (bars fill): Growth_Rate event (pp, before sector volatility and the weekly drift cap) a bar or restaurant takes from a full-strength game week — signed 1 at its own venue, or a nightlife hood at the round\'s reach; a losing week cuts. The read-before\'s signed x 0.02, in the column\'s whole-percent units', 0, 10, false],
  ['bizShipEchoShare', 0.15,'engine.193 cut 3b: share of a ship episode Growth_Rate offset felt by businesses off the port (port, retail, food, construction take it at full strength; builder default: small citywide echo)', 0, 1, false],
  ['bizSettleRate', 0.05, 'engine.193 (b): share of the gap between an institution\'s Growth_Rate and its class normal (the mint table: education/faith/retail 2, health/food/arts 3, professional 4, construction 5, tech 8, other 2) closed per Cycle — ~half the gap in a sim quarter. 0 = off', 0, 1, false],
  ['bizSettleMinStaff', 1000, 'engine.193 (b): stated Employee_Count at which a business counts as an institution whose growth settles (1000 = the nine big employers at C110: OUSD, Kaiser, Oakland Hospital, AC Transit, EBMUD, Peralta, Port, PG&E, City of Oakland)', 0, 100000, true],
  ['chaosShipChancePerCycle', 0.18, 'engine.193 cut 3b: chance a ship episode starts in a Cycle with none running (~1 per 5-6 quiet weeks; builder: 1 per 4-8)', 0, 1, false],
  ['bizDeclineStreak', 4, 'engine.96 Task 6: consecutive negative-growth Cycles before a business sheds headcount (proposed S413, not in the signed table)', 1, 52, false],
  // engine.96 Task 12 (S440, builder go 2026-09-08): the owner door
  ['bizOwnerMintP', 0.2, 'engine.96 Task 12: per open drip slot, the chance the owner door fires this Cycle (the family door\'s own odds)', 0, 1, false],
  ['bizOwnerMaxStaff', 250, 'engine.96 Task 12: Employee_Count above which a business is an institution and never draws an owner', 1, 100000, true],
  ['bizOwnerMinAge', 35, 'engine.96 Task 12: youngest a Generic citizen can be to draw as a business owner', 18, 90, true],
  // engine.356 (builder 2026-11-21: "their success should stem from how the hood performs"; terms approved the same night)
  ['bizHoodWeight_vitality', 1, 'engine.356: weight of vitality in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_vitality', 8, 'engine.356: distance that counts as a full hood-performance point: RetailVitality (shop health) from the city median hood; C116 spread -4.4..+7.7', 0.0001, 1000000, false],
  ['bizHoodWeight_sentiment', 1, 'engine.356: weight of sentiment in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_sentiment', 0.35, 'engine.356: distance that counts as a full hood-performance point: Sentiment (mood) from the city median hood; C116 spread -0.12..+0.33', 0.0001, 1000000, false],
  ['bizHoodWeight_crime', 1, 'engine.356: weight of crime in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_crime', 0.2, 'engine.356: distance that counts as a full hood-performance point: CrimeIndex from the city median hood, counted against; C116 spread -0.07..+0.09', 0.0001, 1000000, false],
  ['bizHoodWeight_momentum', 1, 'engine.356: weight of momentum in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_momentum', 5, 'engine.356: distance that counts as a full hood-performance point: TrajectoryMomentum (rising / falling) from 5, its neutral; 0-10', 0.0001, 1000000, false],
  ['bizHoodWeight_events', 1, 'engine.356: weight of events in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_events', 5, 'engine.356: distance that counts as a full hood-performance point: EventAttractiveness from the city median hood; C116 spread -2.1..+4.9', 0.0001, 1000000, false],
  ['bizHoodWeight_migration', 1, 'engine.356: weight of migration in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_migration', 5, 'engine.356: distance that counts as a full hood-performance point: MigrationFlow (people moving in / out) from 0; -5..+5', 0.0001, 1000000, false],
  ['bizHoodWeight_income', 1, 'engine.356: weight of income in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_income', 80000, 'engine.356: distance that counts as a full hood-performance point: MedianIncome (spending power) from the city median hood; C116 spread -28k..+89k', 0.0001, 1000000, false],
  ['bizHoodWeight_boom', 1, 'engine.356: weight of boom in a hood\'s business-performance score (0 = off)', 0, 10, false],
  ['bizHoodUnit_boom', 1, 'engine.356: distance that counts as a full hood-performance point: BoomIndex (boom exposure, engine.135 B1) from the city median hood; -1..+1', 0.0001, 1000000, false],
  ['bizHoodSpan', 5, 'engine.356: pp above / below its class middle a business rests at in a hood scoring +1 / -1', 0, 40, false],
  ['bizHoodPull', 0.2, 'engine.356: share of the gap to the hood-set resting level a business closes per Cycle', 0, 1, false],
  ['bizHoodMaxPp', 1.5, 'engine.356: cap on the hood term per Cycle (pp, before sector volatility and the weekly drift cap)', 0, 10, false],
  ['bizEventCap', 1.0, 'engine.356: cap on the summed event term per Cycle (pp; was 2.0 in code) - the week\'s news on top of the hood', 0, 10, false],
  ['bizWeatherPp', 1.0, 'engine.356: pp a hood-following business loses per point of weekly weather impact above 1 (S.weather.impact; C107-C116 ran 1.00-1.33)', 0, 10, false],
  ['bizClassMiddle_arts', 5.14, 'engine.356: where a arts business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following arts businesses', -10, 40, false],
  ['bizClassMiddle_construction', 9.02, 'engine.356: where a construction business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following construction businesses', -10, 40, false],
  ['bizClassMiddle_default', 4.03, 'engine.356: where a default business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following default businesses', -10, 40, false],
  ['bizClassMiddle_education', 0.67, 'engine.356: where a education business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following education businesses', -10, 40, false],
  ['bizClassMiddle_faith', 3.99, 'engine.356: where a faith business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following faith businesses', -10, 40, false],
  ['bizClassMiddle_food', 5.52, 'engine.356: where a food business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following food businesses', -10, 40, false],
  ['bizClassMiddle_health', 2.42, 'engine.356: where a health business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following health businesses', -10, 40, false],
  ['bizClassMiddle_professional', 6.42, 'engine.356: where a professional business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following professional businesses', -10, 40, false],
  ['bizClassMiddle_retail', 4.11, 'engine.356: where a retail business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following retail businesses', -10, 40, false],
  ['bizClassMiddle_tech', 11.59, 'engine.356: where a tech business sits in this city (pp) - the anchor its hood-set resting level is measured from; seeded at the C116 median of hood-following tech businesses', -10, 40, false],
  ['bizOwnerMinProfit', 0, 'engine.96 Task 12: profit floor (Annual_Revenue - payroll) below which a business never draws an owner; 0 = the profit weight alone orders the pool', 0, 1000000000, false]
];

// engine.160 (S414) — one hood rent rule. A hood's MedianRent is this share of
// its Neighborhood_Map MedianIncome (the INSTITUTIONS §Neighborhoods profile,
// engine.135 B1) divided by twelve. The same share as HOME_CARRY_MAX: housing is
// this much of a household's income, whether it rents or carries a mortgage.
// Retired by this rule: the 12-hood 2026 rent table in estimateRent_, the dead
// HOME_PRICES_BY_NEIGHBORHOOD table, and the trajectory engine's multiplicative
// rent drift (rent now follows income; income still drifts).
var ENGINE160_CONFIG_SEEDS = [
  ['hoodRentShare', 0.30, 'engine.160 hood MedianRent = this share of Neighborhood_Map MedianIncome / 12; the one rent rule every lease and house price reads', 0.05, 0.6, false]
];

function ensureEngine160Config_(ss) {
  if (!ss) throw new Error('engine.160 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.160 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE160_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE160_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.160 config: post-write verification failed');
  }
  Logger.log('engine.160 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.213 (S455, Mike-direct 2026-09-13) — approval reads the city. Council
// seats move on their district against the city middle plus a share of the
// city's level; the Mayor on the city's level; everyone on the week's press
// across every desk. Same self-arm contract; updateCivicApprovalRatings_
// asserts every key.
var ENGINE213_CONFIG_SEEDS = [
  ['approvalLevelBase', 50, 'engine.213 the level a seat sits at when its district/city read exactly the middle and the press is flat', 10, 95, false],
  ['approvalLevelInertia', 0.2, 'engine.213 share of the gap to the target level closed each Cycle (a poll with memory; 0.2 ≈ 5 Cycles to settle)', 0.05, 1, false],
  ['approvalStateGainDistrict', 5, 'engine.213 target-level points per unit of district composite vs city middle (momentum/crime/sentiment/¼retail, in [-2,2]); ordering term, council seats', 0, 30, false],
  ['approvalStateGainCity', 8, 'engine.213 target-level points per unit of MOOD (mean hood Sentiment / approvalStateCitySentimentUnit, [-2,2]); Mayor = city, council = councilCityShare×city + rest×own district', 0, 30, false],
  ['approvalStateGainPress', 3, 'engine.213 target-level points per press step (steps ±1/±2)', 0, 15, false],
  ['approvalStateCouncilCityShare', 0.5, 'engine.213 share of the city-level term a council seat receives', 0, 1, false],
  ['approvalMoodSmoothing', 0.3, 'engine.213 EMA weight of THIS Cycle\'s hood Sentiment in the smoothed mood the approval level reads (0.3 ≈ a 3-4 Cycle season; city sentiment sawtooths ±0.5/Cycle)', 0.05, 1, false],
  ['approvalStateCitySentimentUnit', 0.25, 'engine.213 mean hood Sentiment that counts as one unit of city level (live C104-C106 means ran +0.25..+0.45)', 0.01, 1, false],
  ['approvalMediaStep1', 1, 'engine.213 |press score| at which coverage moves approval +-1 (score = half CIVIC rating, half all-desk mean; live range -3..+5)', 0.1, 5, false],
  ['approvalMediaStep2', 3, 'engine.213 |press score| at which coverage moves approval +-2', 0.1, 5, false],
  // civic.38 Task 4 — the initiative stage model's three dials. They ride this civic
  // group so no new ensure function or cycle-open call is needed. Seeded here ahead
  // of their readers (the stall detector and the Delivering comparator land in later
  // cuts); until then they are inert rows the builder can already see and tune.
  ['civicStageStallCycles', 5, 'civic.38 Task 4: Cycles a staged initiative may sit on one stage before the losing clock sets it stalled (builder: 4-5 to start)', 1, 52, true],
  // Builder-ruled 2026-09-21 (plan ruling 17): at Standing and Delivering the clock counts
  // Cycles UNTENDED (ruling e) and must outlast the upkeep decay curve (grace 6 + 5 to the
  // floor = 11), or a neglected service fails before it is ever seen to weaken. Funded keeps
  // civicStageStallCycles: there work IS the gate and waiting is the failure. Reader lands
  // with the stall detector (Task 4 step 3).
  ['civicStageUntendedStallCycles', 12, 'civic.38 Task 4: Cycles UNTENDED a Standing/Delivering initiative may run before the losing clock sets it stalled (builder-ruled 12: longer than the upkeep decay curve, so a service visibly rots before it fails)', 1, 52, true],
  ['civicDeliverMargin', 0.20, 'civic.38 Task 4: how far a gate metric ratio to the city median must sit above its baseline ratio for Standing -> Delivering (builder-ruled; untreated hoods cleared 0.20 held 3 Cycles 0% of the time over C103-C108)', 0, 2, false],
  // Per-metric margin (builder ruling a): civicDeliverMargin_<policyDomain> wins over
  // the default above. Same shape as the bizVol_<sector> keys. Health is the first
  // measured domain: a clinic at full strength plateaus at an edge of 0.18-0.19, so
  // 0.20 could never deliver it. Unmeasured domains fall back to the default.
  ['civicDeliverMargin_health', 0.10, 'civic.38 Task 4: Delivering margin for health rows (Sick vs city median). Builder-ruled 0.10 (2026-09-21) off the own-baseline edge the gate measures — a clinic ran 0.06/0.12/0.14/0.17 over its first four Cycles, an untreated hood never above 0; 0.10 delivers five Cycles after standing under hold 3, 0.15 would take seven. Overrides civicDeliverMargin for PolicyDomain health', 0, 2, false],
  ['civicDeliverHoldCycles', 3, 'civic.38 Task 4: consecutive Cycles the margin must hold (builder-ruled; hold does more than margin)', 1, 12, true],
  // Regress hysteresis (civic.38 Task 4 part 2). A Delivering row slips back to
  // Standing only after the hold count of observations BELOW margin x this share —
  // a lower bar than the one it delivered at, so noise around the margin cannot
  // flap a row. 1 = regress the moment it stops clearing the margin; 0 = never.
  // Engine-sheet default, seeded like the margin was before it was ruled.
  ['civicDeliverRegressShare', 0.5, 'civic.38 Task 4: a Delivering initiative regresses to Standing after civicDeliverHoldCycles observations with its edge below margin x this share (hysteresis; builder-ruled 0.5, 2026-09-21)', 0, 1, false],
  // civic.38 Task 4 upkeep (builder rulings c/e/g): delivered is not forever. Read by
  // civicTendFactor_ in applyInitiativeImplementationEffects_, only for a row at
  // Standing or Delivering — inert while every Stage is blank.
  ['civicTendGraceCycles', 6, 'civic.38 Task 4 upkeep: Cycles a Standing/Delivering initiative holds full strength after its last work move or stage change (builder-ruled 6)', 0, 52, true],
  ['civicTendDecayPerCycle', 0.15, 'civic.38 Task 4 upkeep: share of full strength lost per Cycle untended past the grace, linear (builder-ruled 0.15 — floor reached 5 Cycles past grace)', 0, 1, false],
  // Initiatives in the World Job 3 (builder-ruled 2026-09-25): weeks a built thing
  // takes from stand-up to open, by PolicyDomain. Economic, workforce and safety have
  // no key — they open at stand-up. 0 opens at stand-up too. Read by getCivicBuildCycles_.
  ['civicBuildCycles_health', 8, 'Job 3: weeks a health initiative (clinic) builds before it opens and starts treating people (builder-ruled 8)', 0, 52, true],
  ['civicBuildCycles_education', 8, 'Job 3: weeks a school initiative builds before it opens (builder-ruled 8)', 0, 52, true],
  ['civicBuildCycles_transit', 10, 'Job 3: weeks a transit initiative (station, line) builds before it opens (builder-ruled 10)', 0, 52, true],
  ['civicBuildCycles_sports', 12, 'Job 3: weeks a sports initiative (stadium, rec) builds before it opens (builder-ruled 12)', 0, 52, true],
  ['civicBuildCycles_environment', 6, 'Job 3: weeks a parks/environment initiative builds before it opens (builder-ruled 6)', 0, 52, true],
  ['civicTendFloor', 0.3, 'civic.38 Task 4 upkeep: the least a neglected service pays, as a share of full strength (builder-ruled 0.3); one work move restores it', 0, 1, false],
  // Initiatives in the World Job 4 / engine.260 (builder-ruled 2026-09-25: "if we
  // leave a couple open"): tracked-hire openings seeded on a minted civic
  // establishment (Initiative_Tracker.OpenTrackedSlots) — the rest of its stated
  // Employee_Count is the untracked majority. Read by getCivicOpenSlots_.
  // Initiatives in the World Job 5 (builder-ruled 2026-09-26: "build + running both
  // spend"): a build spends this share of its budget across its build weeks; the rest
  // is operating runway spent over civicOperatingWeeks, closing at zero. Read by
  // getCivicSpendDials_.
  ['civicCapitalShare', 0.6, 'Job 5: share of a build initiative\'s budget spent across its build weeks; the rest is operating runway (engine-set first value, builder adjusts)', 0, 1, false],
  ['civicOperatingWeeks', 52, 'Job 5: weeks a running initiative\'s operating runway lasts before it closes unless renewed (engine-set first value, builder adjusts)', 1, 520, true],
  ['civicOpenSlots', 2, 'engine.260: tracked-hire openings a civic establishment starts with at mint (builder-ruled "a couple" = 2); the untracked city fills the rest of its stated headcount', 0, 10, true],
  // engine.259 (builder 2026-09-24: "the fund should move"): a Standing/Delivering
  // fund in `disbursement-active` spends a tranche every Cycle — mostly off-ledger
  // (the tracked ledger is ~1:448), and onto the few tracked households in its
  // hoods that need it. Values are engine.255's builder-approved dials, renamed off
  // housing: this is a fund, not a housing program.
  ['civicDisburseTranche', 400000, 'engine.259: dollars a fund in disbursement-active spends per Cycle at full tend (x the upkeep tend factor); BudgetRemaining falls by this whether or not tracked rows qualify — the untracked city is the rest of the spend', 0, 1000000000, false],
  ['civicGrantCapMonths', 12, 'engine.259: most months of a household\'s own monthly housing payment one grant may pay; the grant fills savings to the engine\'s 12-month buffer within this cap', 0, 60, false],
  ['civicGrantHeadroomMonths', 1, 'engine.259: months of payment a grant fills ABOVE the 12-month buffer, so the weekly money loop does not re-flag the row the next Cycle', 0, 12, false],
  ['civicGrantCooldownCycles', 26, 'engine.259: Cycles before ANY fund may grant the same household again (per household, not per fund)', 0, 520, true],
];

function ensureEngine213Config_(ss) {
  if (!ss) throw new Error('engine.213 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.213 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE213_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE213_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.213 config: post-write verification failed');
  }
  Logger.log('engine.213 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.221 (S461) - the city economic mood has memory. Phase 6 computes this
// Cycle's level from base 50 as before and the carried mood closes this share
// of the gap to it. Same self-arm contract; getEconMoodCarryConfig_ asserts it.
var ENGINE192_CONFIG_SEEDS = [
  ['schoolDriftStep', 0.1, 'engine.192 max move per Cycle of SchoolQualityIndex / TeacherQuality from signed causes (hood pressure, crime, funding, education initiatives - each relative to the city median)', 0.01, 1, false],
  ['schoolDriftPull', 0.02, 'engine.192 slow pull per Cycle of quality/teacher toward what the hood funding says (7.5 + 5 x (funding / city median - 1))', 0, 0.2, false],
  ['schoolGradStep', 0.5, 'engine.192 max move per Cycle of GraduationRate / CollegeReadinessRate as they lag quality', 0.1, 5, false],
  ['schoolFundingInitiativePct', 2, 'engine.192 % Funding growth per Cycle while a delivering education initiative targets the hood - the only thing that moves Funding', 0, 20, false]
];

function ensureEngine192Config_(ss) {
  if (!ss) throw new Error('engine.192 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.192 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE192_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE192_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.192 config: post-write verification failed');
  }
  Logger.log('engine.192 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.396 Task 1 (docs/plans/2026-12-10-schools-public-and-private.md; builder 2026-12-10: "Child gets own
// score", "private from k-masters would be school quality 10"): the private path's score, and the lines the
// 18th-birthday draw and the 22-28 graduation carried in code, seeded at those values — a fire at the seeds
// is today's draw with the same random stream. Readers throw by name (schoolDial_, graduationFourYearAt_).
var ENGINE396_CONFIG_SEEDS = [
  ['settleHouseholdTwoAt', 140000, 'engine.396 18th-birthday draw: HouseholdIncome at or over this adds 2 to the draw', 0, 10000000, false],
  ['settleHouseholdOneAt', 60000, 'engine.396 18th-birthday draw: HouseholdIncome at or over this (and under settleHouseholdTwoAt) adds 1', 0, 10000000, false],
  ['settleSchoolTwoAt', 8, 'engine.396 18th-birthday draw: the child\'s own SchoolQuality at or over this adds 2 (11 = never)', 0, 11, false],
  ['settleSchoolOneAt', 6, 'engine.396 18th-birthday draw: the child\'s own SchoolQuality at or over this (and under settleSchoolTwoAt) adds 1 (11 = never)', 0, 11, false],
  ['settleRoughDropoutShare', 0.15, 'engine.396 18th-birthday draw: share of rough-band 18-year-olds who start as hs-dropout instead of hs-diploma', 0, 1, false],
  ['graduationFourYearAt', 8, 'engine.396 the 22-28 [Graduation] from hs-diploma: SchoolQuality at or over this earns bachelors, under it associates (a trade field takes trade-cert either way; 11 = never bachelors)', 0, 11, false],
  // Task 2a — the school quarter and the drift's weights (builder 2026-12-11: "Quarterly now", "Both"). Public school is part of
  // the hood's tax — no city payment (builder 2026-12-11); publicSchoolYearlyCostPerChild retired. At these seeds the drift is today's.
  ['schoolQuarterCycles', 13, 'engine.396 the school quarter: school money moves on the weeks of the sim year where (week - schoolQuarterOffset) divides by this; 0 = school money never moves', 0, 52, true],
  ['schoolQuarterOffset', 0, 'engine.396 the school quarter: weeks the quarter is shifted by (0 with 13 = weeks 13, 26, 39, 52)', 0, 51, true],
  ['schoolFundingWeight', 2, 'engine.396 school drift: weight of a hood\'s Funding over the reference (the city median, or schoolFullFundingPerChild when set)', 0, 20, false],
  ['schoolInitiativeWeight', 10, 'engine.396 school drift: weight of a school-quality effect landing on the hood (a delivering education initiative, a passed school motion, a standing school)', 0, 100, false],
  ['schoolFundingFloor', 1, 'engine.396 school drift: the lowest level (1-10) money alone can pull a hood\'s schools toward; 1 = no floor above the scale\'s own', 1, 10, false],
  ['schoolFullFundingPerChild', 0, 'engine.396 school drift: the yearly per-student Funding that counts as fully funded - each hood\'s Funding is read against this instead of the city median, so paying more lifts every hood. 0 = read against the city median, as before', 0, 1000000, false],
  // Task 2b — the private side (builder 2026-12-10/11: NetWorth against "Each hood's own" line, "Always its own"; private "is a citizen expense").
  ['privateSchoolYearlyCost', 0, 'engine.396 the yearly private-school bill per child aged 5-17 at a city-median-rent hood (a family pays this x its hood rent ratio, a quarter at a time, out of the adults\' NetWorth). A household is private when its adults\' NetWorth is strictly over its hood\'s median household NetWorth. 0 = no family is billed and no child reads as private', 0, 1000000, false],
  ['schoolPrivateBizIds', 'BIZ-00226,BIZ-00207,BIZ-00261,BIZ-00279,BIZ-00281', 'engine.396 the Business_Ledger rows in the private school system (builder 2026-12-11: "Classify, plus the college"; the paid places "Private system"): comma-separated BIZ ids. A private family\'s bill line names its hood\'s place ("Name it if there is one"; two in one hood: the lower id)', 'string', /^BIZ-\d+(\s*,\s*BIZ-\d+)*$/],
  // Task 4 — not finishing K–8 (builder 2026-12-10: "Hard family times"; the score "1" is his word).
  ['schoolMissedK8Quality', 1, 'engine.396 the SchoolQuality a child carries to 18 once marked as not finishing K-8 (School_Roll MissedK8Cycle)', 1, 10, false],
  ['schoolMissedK8Chance', 0, 'engine.396 the odds a child aged 5-13 does not finish K-8 on a hard family Cycle (a household member\'s DebtLevel rose, a member died, or the child changed hood since last Cycle): one draw per child per such Cycle. 0 = no draw. Needs the School_Roll tab on the sheet first (made by setup; without it nobody is rolled and Engine_Errors says so)', 0, 1, false]
];

function ensureEngine396Config_(ss) {
  if (!ss) throw new Error('engine.396 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.396 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE396_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE396_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.396 config: post-write verification failed');
  }
  Logger.log('engine.396 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.286 Task 6 (builder 2026-10-09 / standing rules 2026-10-10): civic role events —
// skew up over down, the heavier the rarer (small >= medium >= large at every aura), fires less than every Cycle.
var ENGINE286_CONFIG_SEEDS = [
  ['civicRoleFireChance', 0.35, 'engine.286 civic role: per-citizen chance an official gets a hood event this Cycle at all (flat; aura drives size, not frequency)', 0.05, 1, false],
  ['civicRoleUpChance', 0.6, 'engine.286 civic role: base chance an official\'s hood event is up (a lift) rather than down (an obstacle), before the hood premise leans it; above 0.5 = skew up', 0.05, 0.95, false],
  ['civicRolePremiseLean', 0.2, 'engine.286 civic role: how far a good or bad hood premise (business, safety, city project, mood) moves the up chance', 0, 0.45, false],
  ['civicRoleMediumOdds', 0.12, 'engine.286 civic role: base odds of a medium-weight event at aura 1 (aura = 1.2 + approval, Tier, Famous raise it; small is squeezed no lower than medium)', 0, 0.9, false],
  ['civicRoleLargeOdds', 0.04, 'engine.286 civic role: base odds of a large-weight event at aura 1; must not exceed civicRoleMediumOdds', 0, 0.9, false],
  // engine.286 Task 2 — the pursuit dice (promotion, home). Builder 2026-10-11: rare — "we dont want such a volitale tracked popuation".
  ['lifeEventFireChance', 0.05, 'engine.286 life events: per-citizen (promotion) / per-household (home) chance a pursuit event fires this Cycle at all (aura drives size, not frequency)', 0, 1, false],
  ['lifeEventUpChance', 0.6, 'engine.286 life events: base chance the event is up (a break) rather than down (a setback), before the premise leans it; above 0.5 = skew up', 0.05, 0.95, false],
  ['lifeEventPremiseLean', 0.2, 'engine.286 life events: how far a good / bad premise (the employer in the top / bottom third by growth; the household carry) moves the up chance', 0, 0.45, false],
  ['lifeEventMediumOdds', 0.08, 'engine.286 life events: base odds of a medium event at aura 1 (the writer\'s odds move)', 0, 0.9, false],
  ['lifeEventLargeOdds', 0.01, 'engine.286 life events: base odds of a large event at aura 1 (the writer fires: promotion / layoff / purchase / forced sale); must not exceed lifeEventMediumOdds', 0, 0.9, false],
  ['lifeEventLiftCycles', 2, 'engine.286 life events: Cycles a medium promotion break or setback holds (the promotion queue lift, the own shot at a raise)', 1, 8, true],
  ['lifeEventPromotionLift', 1.5, 'engine.286 life events: promotion-queue wait multiplier while a medium break holds', 1, 4, false],
  ['lifeEventPromotionDrop', 0.5, 'engine.286 life events: promotion-queue wait multiplier while a medium setback holds (above 0 — a zero would read as no drop)', 0.05, 1, false],
  ['lifeEventPromotionOwnChance', 0.05, 'engine.286 life events: per-Cycle chance a citizen holding a medium break gets the raise through the writer', 0, 1, false],
  ['lifeEventHomeRollBoost', 3, 'engine.286 life events: multiplier on a qualified household\'s home-buying roll the Cycle a medium home break lands', 1, 20, false],
  ['homeLossChance', 0.017, 'engine.286 life events: per-Cycle chance an at-risk owned household (over lifeEventHomeCarryBar and savings short of the financed share, or a default mark) is forced to sell — a standing risk beside the weekly dice. Builder 2026-10-12: one sale in 20 Cycles citywide; at n at-risk households p = 1 - 0.95^(1/n) (n=3 at C111: .017); the rate rides n', 0, 0.5, false],
  ['lifeEventHomeCarryBar', 0.5, 'engine.286 life events: an owned household is at risk of a forced sale when its own payment plus property tax exceeds this share of HouseholdIncome, or a member carries a default mark', 0.1, 1, false]
];

function ensureEngine286Config_(ss) {
  if (!ss) throw new Error('engine.286 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.286 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE286_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE286_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.286 config: post-write verification failed');
  }
  Logger.log('engine.286 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE221_CONFIG_SEEDS = [
  ['econMoodInertia', 0.3, 'engine.221 share of the gap between last Cycle\'s carried city economic mood and this Cycle\'s computed level closed at Phase 6 (a mood with memory; 0.3 ≈ 3-4 Cycles to settle; 1 = no memory, the pre-221 behaviour)', 0.05, 1, false]
];

function ensureEngine221Config_(ss) {
  if (!ss) throw new Error('engine.221 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.221 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE221_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE221_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.221 config: post-write verification failed');
  }
  Logger.log('engine.221 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.209 (Mike S446, ruled starts 2026-10-03 §4) — the franchise weight drifts on results,
// tenure and attendance. Same self-arm contract; driftFranchiseWeight_ reads the five each
// Cycle, absent = these defaults, unusable = Engine_Errors row and no drift that Cycle.
var ENGINE209_CONFIG_SEEDS = [
  ['franchiseWeightResultRate', 0.02, 'engine.209 weight moved per game week by the franchise beating (+) or missing (−) its own expectation: rate × surprise, surprise in −1..1', 0, 1, false],
  ['franchiseWeightTenureRate', 0.004, 'engine.209 weight gained per game week just by playing, scaled by how far below the cap the franchise sits (rate × (1 − w/cap))', 0, 1, false],
  ['franchiseWeightFanRate', 0.01, 'engine.209 weight moved per game week by fan reach relative to the franchise\'s own trailing mean (rate × clamp(Δ/mean, −1, 1)); 0 while fandom is unseeded', 0, 1, false],
  ['franchiseWeightCap', 1.5, 'engine.209 the most any franchise can weigh on the city (the A\'s start at 1.0)', 0.1, 5, false],
  ['franchiseWeightFloor', 0.1, 'engine.209 the least any franchise can weigh once it has played (the Oaks start at 0.35)', 0, 1, false],
  // engine.206 cut 2 rides it too: sportsStreakHeadlineConfig_ reads it in Phase 2 (builder 2026-10-27: 5)
  ['sportsStreakHeadline', 5, 'engine.206 the run of straight wins or losses (the feed\'s Streak column, at the franchise\'s last row of the Cycle) that carries a game week to the business desk when the week alone sits under the .15 headline gate; wins file spending, losses a slump', 2, 30, true],
  // engine.203d rides this sports group's self-arm (no new ensure call): sportsAftermathShare_
  ['sportsFadeRate', 0.85, 'engine.203d how slowly the city lets go of a franchise\'s last game week once it stops playing: its mood share × rate per quiet Cycle (a title fades from week 1; a loss is held as an upset for one week, then fades). Lower = forgets faster', 0.01, 0.99, false]
];

function ensureEngine209Config_(ss) {
  if (!ss) throw new Error('engine.209 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.209 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE209_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE209_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.209 config: seed write did not land (' + verified.additions.length + ' still missing)');
    Logger.log('ensureEngine209Config_: seeded ' + plan.additions.length + ' franchise-weight key(s)');
  }
  if (plan.invalid && plan.invalid.length > 0) throw new Error('engine.209 config invalid: ' + plan.invalid.join('; '));
  return plan;
}

// engine.290 — transit rides the sim (docs/plans/2026-10-15-engine-290-transit-rides-the-sim.md).
// Same self-arm contract, its own list. updateTransitMetrics reads ctx.config
// each Cycle through transitDials_; a missing or out-of-range cell reads the
// seed below. transitStaffingGovernor ships 0 and is armed only after the BART
// crew Intake mints read back (plan §Sequencing step 4).
var ENGINE290_CONFIG_SEEDS = [
  ['transitCityRiders', 60000, 'engine.290 citywide BART riders the eight Oakland stations split by ledger share (residents, workers, retail hot spots)', 0, 1000000, true],
  ['transitCityTraffic', 50, 'engine.290 city-mean corridor traffic index; a corridor scales by its hoods traffic multiplier against the city mean', 0, 100, false],
  ['transitFreewayMult', 1.2, 'engine.290 freeway corridors carry this multiple of a surface street', 0.5, 3, false],
  ['transitResidentWeight', 0.5, 'engine.290 share of a hood rider weight from residents (Adults); the rest from who works there (commute matrix)', 0, 1, false],
  ['transitCatchmentShare', 0.3, 'engine.290 share of a hood riders that go to stations listing it only as catchment when the hood has its own station', 0, 1, false],
  ['transitRetailWeight', 0.2, 'engine.290 how far a retail hot spot (RetailVitality vs the city median, clamped +-0.5) lifts a hood rider weight', 0, 1, false],
  ['transitWeekendMult', 0.6, 'engine.290 ridership and corridor traffic in a weekend-dominant Cycle (S.isWeekend)', 0, 1.5, false],
  ['transitMajorHolidayMult', 0.4, 'engine.290 ridership and corridor traffic on a major holiday; minor and Oakland holidays cut nothing', 0, 1.5, false],
  ['transitHolidayHoodLift', 0.25, 'engine.290 lift on the station(s) and surface streets of the holiday hood', 0, 2, false],
  ['transitFirstFridayLift', 0.15, 'engine.290 First Friday lift on the stations serving KONO / Uptown / Downtown and on Telegraph + Broadway', 0, 2, false],
  ['transitCongestionOnTimeMult', 0.25, 'engine.290 on-time lost per unit of citywide transit congestion (S.cityDynamicsCapacity.transitCongestion, 0-0.38)', 0, 1, false],
  ['transitStaffingGovernor', 0, 'engine.290 1 = BART service feels a missing crew class (no conductor + no operator, no dispatcher, no maintenance); 0 = off. Armed only after the crew rows read back', 0, 1, true],
  ['transitNoCrewOnTimeDrop', 0.10, 'engine.290 on-time lost with no conductor and no operator on the ledger (governor armed)', 0, 0.5, false],
  ['transitNoCrewRidershipMult', 0.85, 'engine.290 ridership with no conductor and no operator on the ledger (governor armed)', 0, 1, false],
  ['transitNoDispatchOnTimeDrop', 0.05, 'engine.290 on-time lost with no dispatcher (governor armed); the rain/fog penalty doubles', 0, 0.5, false],
  ['transitChaosWeight', 0.5, 'engine.290 how often the BART train chaos car is drawn against the other vehicles (its baseFrequencyWeight)', 0, 5, false]
];

function ensureEngine290Config_(ss) {
  if (!ss) throw new Error('engine.290 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.290 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE290_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE290_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.290 config: seed write did not land (' + verified.additions.length + ' still missing)');
    Logger.log('ensureEngine290Config_: seeded ' + plan.additions.length + ' transit key(s)');
  }
  if (plan.invalid && plan.invalid.length > 0) throw new Error('engine.290 config invalid: ' + plan.invalid.join('; '));
  return plan;
}

var ENGINE275_CONFIG_SEEDS = [
  ['fireGuardMinutes', 60, 'engine.275 a Cycle is refused if the last one STARTED fewer than this many minutes ago (a Cycle cannot fire twice). Live stays 60. 0 = no time test — bench only, where back-to-back fires are deliberate and the web trigger\'s expect= guards repeats', 0, 1440, false]
];

function ensureEngine275Config_(ss) {
  if (!ss) throw new Error('engine.275 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.275 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE275_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE275_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.275 config: post-write verification failed');
  }
  Logger.log('engine.275 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE369_CONFIG_SEEDS = [
  ['pensionShare', 0.40, 'engine.369 share of last pay a Tier 3-4 citizen keeps as a pension at the retirement event (builder 2026-12-08: 40%)', 0, 1, false],
  ['pensionShareMediaCivic', 0.60, 'engine.369 the same share for a MEDIA or CIVIC clock citizen (builder 2026-12-08: media and civic 60%)', 0, 1, false],
  ['retireeCatchUpCycle', 121, 'engine.369 Task 3: the one Cycle at which every Retired citizen is brought onto retirement terms (quiet line, former employer, title, pension). 0 = never. Runs at this Cycle only', 0, 100000, true],
  ['retireeKeepsJob', 'POP-00128,POP-00129,POP-00755', 'engine.369 Task 3: Retired citizens who still hold a job and keep their employer and title at the catch-up (builder 2026-12-08 Bubic, Rushing; 2026-12-09 Vermeer)', 'string', /^POP-\d+(\s*,\s*POP-\d+)*$/]
];

function ensureEngine369Config_(ss) {
  if (!ss) throw new Error('engine.369 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.369 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE369_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE369_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.369 config: post-write verification failed');
  }
  Logger.log('engine.369 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE390_CONFIG_SEEDS = [
  ['unemploymentBenefitShare', 0.40, 'engine.390 share of last pay an Unemployed citizen draws as a benefit (builder 2026-12-09: "40% for 26 Cycles")', 0, 1, false],
  ['unemploymentBenefitCycles', 26, 'engine.390 Cycles the benefit runs from UnemployedSinceCycle; then Income 0 and savings carry them (builder 2026-12-09)', 0, 520, true],
  ['unemployedCatchUpCycle', 0, 'engine.390: the one Cycle at which the titled Active adults with no employer are brought onto the status (65+ retire, the rest Unemployed; builder U9, U11). 0 = never; set to the ship Cycle', 0, 100000, true],
  ['unemployedCatchUpSkip', 'POP-00508,POP-00509,POP-00510,POP-01058', 'engine.390: citizens the catch-up leaves as they are (builder 2026-12-09 U10: the four ex-players)', 'string', /^(none|POP-\d+(\s*,\s*POP-\d+)*)$/]
];

function ensureEngine390Config_(ss) {
  if (!ss) throw new Error('engine.390 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.390 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE390_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE390_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.390 config: post-write verification failed');
  }
  Logger.log('engine.390 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE95_CONFIG_SEEDS = [
  ['wallBudgetMs', 330000, 'engine.95 the Cycle budget in ms (Apps Script wall 360 s less the platform\'s own slack). The commit-boundary gate runs only when this, tailReserveMs and checkpointSaveMs are all nonzero', 0, 360000, true],
  ['tailReserveMs', 60000, 'engine.95 ms reserved for the commit tail (executor + Phase 11 + flush + close); elapsed + this within wallBudgetMs = run the tail', 0, 360000, true],
  ['checkpointSaveMs', 0, 'engine.95 measured ms of one complete checkpoint save (bench, x1.5). 0 = gate disarmed (seeded off; the builder sets it from the bench number)', 0, 360000, true],
  ['checkpointForce', 0, 'engine.95 BENCH ONLY: 1 = take the checkpoint branch regardless of the arithmetic (also overrides arming), 2 = the late branch. 0 on live', 0, 2, true],
  ['checkpointFaultAt', 0, 'engine.95 BENCH ONLY: throw/skip inside the save at 1 before-chunks, 2 mid-chunks, 3 after-ready, 4 at-record, 5 at-trigger (creation skipped). 0 on live', 0, 5, true],
  ['checkpointResumeFaultAt', 0, 'engine.95 BENCH ONLY: throw inside the resume at 1 before the executor, 2 after it, 3 after Phase 11, 4 before the flush. 0 on live', 0, 4, true]
];

function ensureEngine95Config_(ss) {
  if (!ss) throw new Error('engine.95 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.95 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE95_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE95_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.95 config: post-write verification failed');
  }
  Logger.log('engine.95 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE272_CONFIG_SEEDS = [
  ['integrityWearRate', 0, 'engine.272 integrity points a standing hardship (debt, rent, hood, no work) wears off a citizen\'s base each Cycle it holds, regained at the same rate when it lifts. 0 = off (seeded off; the builder sets it)', 0, 10, false],
  ['integrityWearFloor', 10, 'engine.272 the lowest integrity that wear alone can take a citizen (an event may still go lower). Under 20 a worn citizen becomes crime-reachable; 20-39 reads slippery; 40+ changes nothing visible', 0, 100, false]
];

function ensureEngine272Config_(ss) {
  if (!ss) throw new Error('engine.272 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.272 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE272_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE272_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.272 config: post-write verification failed');
  }
  Logger.log('engine.272 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.349 — the speed of the dials (builder 2026-11-16: "does world_config have dials for this?").
// Each is seeded at the value the code carried, so the Cycle after this deploy moves exactly as the
// Cycle before it; the builder turns them. Read once a Cycle by the Phase-9 fold
// (compressLifeHistory.js readDialTuning_), which logs an unusable value and uses the seed.
var ENGINE349_CONFIG_SEEDS = [
  ['dialLineScale', 1, 'engine.349 every life line\'s push on a dial is multiplied by this at the weekly fold (1 = a routine line is 1 point; 2 = doubled). Reflections and wear are not scaled by it', 0, 10, false],
  ['dialDirectShare', 0, 'engine.349 the share of a week\'s net push that goes straight into who the citizen is, with no wait for a third same-way week (0 = none, the rest still swings and fades; 0.25 = a quarter sticks)', 0, 1, false],
  ['dialMoodFade', 0.8, 'engine.349 how much of a swing is left a week later (0.8 = a fifth fades each Cycle). Fandom keeps its own slower fade', 0, 0.99, false],
  ['dialHardenShare', 0.4, 'engine.349 the share of a swing that becomes permanent when the same push has come three weeks running', 0, 1, false],
  ['dialReflectionShare', 0.225, 'engine.349 the share of a reflection\'s dial value that goes straight into who the citizen is (a wake, an interview answer, a work reflection, a conversation)', 0, 2, false]
];

function ensureEngine349Config_(ss) {
  if (!ss) throw new Error('engine.349 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.349 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE349_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE349_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.349 config: post-write verification failed');
  }
  Logger.log('engine.349 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.276 — debt follows net worth. The yardstick, both rates, the drag cap and
// the ending are the builder's dials; the starting values were measured on live C109
// rows (care-and-justice plan §engine.276 cut).
var ENGINE276_CONFIG_SEEDS = [
  ['debtLineMultiple', 1, 'engine.276 the debt line = this many years of the hood\'s Neighborhood_Map MedianIncome. Net worth under it, debt leans up; over it, debt leans down', 0.1, 10, false],
  ['debtRiseRate', 0.02, 'engine.276 chance per Cycle that debt goes up one level at net worth zero; shrinks to nothing as net worth nears the line; times the hood credit factor', 0, 1, false],
  ['debtFallRate', 0.08, 'engine.276 chance per Cycle that debt goes down one level at twice the line or more; shrinks to nothing as net worth nears the line from above', 0, 1, false],
  ['debtDragCapShare', 0.5, 'engine.276 the most a week\'s debt drag can take, as a share of what the citizen saved that week — below 1 a debtor always puts something by', 0, 1, false],
  ['debtDefaultCycles', 12, 'engine.276 Cycles the top debt level is held on average before default (a 1-in-this chance each Cycle; 0 = no defaults). Default: debt to 1, net worth to 0, a mark on the record', 0, 520, false],
  ['debtDefaultMarkCycles', 52, 'engine.276 Cycles after a default that the citizen\'s household cannot buy a home', 0, 520, true]
];

function ensureEngine276Config_(ss) {
  if (!ss) throw new Error('engine.276 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.276 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE276_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE276_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.276 config: post-write verification failed');
  }
  Logger.log('engine.276 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.338 — a former player's money after the career (builder 2026-11-07: "hardcode retirement
// income based on tier … the money paid out for events and appearances that dont show as a job").
// The sports retirement flip (applyGameNightMoments sportsRetire_) sets Income from these by Tier;
// Tier 3–4 are the hiring pools' and keep their pay. The figures are the builder's (Tier 1 250,000 ·
// Tier 2 120,000, ruled on the ledger's anchors: Mason Miller 130,000, the MUBA rows 70–145,000).
var ENGINE338_CONFIG_SEEDS = [
  ['postCareerIncomeTier1', 250000, 'engine.338 Income a Tier 1 player takes at the sports retirement flip — appearances, events, the name; not a job. The playing salary ends here', 0, 10000000, false],
  ['postCareerIncomeTier2', 120000, 'engine.338 Income a Tier 2 player takes at the sports retirement flip — appearances, events, the name; not a job. Tier 3–4 keep their pay (the pools re-price them)', 0, 10000000, false]
];

function ensureEngine338Config_(ss) {
  if (!ss) throw new Error('engine.338 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.338 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE338_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE338_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.338 config: post-write verification failed');
  }
  Logger.log('engine.338 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// pipeline.125 — UNDOCKED spends its budget (builder 2026-12-04: "bigger cast, chance repeats"; "lines follow the
// night"; "keep weeks already awarded; ties broken by credits, then first to reach the score"). Each seeded at the
// value the code carried, so the first fire after the deploy runs exactly as the fire before it; the switches are
// turned on the sheet (build plan §Switches S1–S3). Readers: undockedDrawCast_ (cast), loadUndockedFeed_ + the
// casino's points_ou settle (K), generateCitizensEvents_'s pilot pool (lines). Each reader throws by name on a
// missing value (ADR-0015 §4).
var PIPELINE125_CONFIG_SEEDS = [
  ['undockedCastN', 3, 'pipeline.125 UNDOCKED cast drawn each Cycle for the next (the alternates stay 3). The draw is uniform; a past pilot returns only by it', 1, 12, true],
  ['undockedGamePointsFrom', 0, 'pipeline.125 K = the first TargetCycle scored in game points (0 = off). From Cycle K the board breaks a points tie by credits, then by who reached the score first; a points over/under placed before K settles on the old (share) scale', 0, 100000, true],
  ['undockedPilotLinesFromNight', 0, 'pipeline.125 1 = a pilot airing this Cycle draws only pilot lines (ecl:kind:pilot), which read the night (pilotpoints, pilotcredits, pilotcontracts); 0 = any show line, as before', 0, 1, true]
];

function ensurePipeline125Config_(ss) {
  if (!ss) throw new Error('pipeline.125 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('pipeline.125 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), PIPELINE125_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), PIPELINE125_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('pipeline.125 config: post-write verification failed');
  }
  Logger.log('pipeline.125 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.387 (builder 2026-12-09: "Same house", "UNDOCKED on TV"). eveningSameHouseSlots = how many of the night's
// spots and of its dinners come first from the bars and rooms the game week moved (0 = off; readers
// eveningSameHouseDraw_ in buildEveningFood.js, for buildNightLife.js and buildEveningFood.js); eveningUndockedOnTv =
// 1 puts UNDOCKED first on the night's TV slate in a Cycle the show airs (0 = off; reader buildEveningMedia_). Each
// reader throws by name on a missing or out-of-range value (ADR-0015 §4).
var ENGINE387_CONFIG_SEEDS = [
  ['eveningSameHouseSlots', 1, 'engine.387 how many night spots and how many dinners are drawn first from the bars and rooms the game week moved (sportsWeekBars + hoodSpots lift, open only), at the same hood weights; the rest are drawn as before. 0 = off', 0, 4, true],
  ['eveningUndockedOnTv', 1, 'engine.387 1 = in a Cycle UNDOCKED airs (an Undocked_Feed row at TargetCycle), the title UNDOCKED leads the night\'s TV slate, inside the three titles the snapshot carries; 0 = off', 0, 1, true]
];

function ensureEngine387Config_(ss) {
  if (!ss) throw new Error('engine.387 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.387 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE387_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE387_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.387 config: post-write verification failed');
  }
  Logger.log('engine.387 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.391 (docs/plans/2026-12-09-who-the-night-sees.md; builder 2026-12-09: "Numbers look good", "Let make it 2-3 a
// month"): the night draw's weights and count, and the scandal roll. The neutral setting — famousFameTilt 0,
// famousPilotWeight 0, famousCountMode ladder, scandalBaseChance 0 — is today's night with the same random stream.
// Each reader throws by name on a missing or out-of-range value (engine391Num_ / engine391Str_, ADR-0015 §4).
var ENGINE391_CONFIG_SEEDS = [
  ['famousFameTilt', 1, 'engine.391 the night draw weight is 1 + this x FameScore/100 (fame 60 is drawn 1.6x as often as fame 0 at 1); 0 = uniform, today\'s draw', 0, 10, false],
  ['famousPilotWeight', 1, 'engine.391 an UNDOCKED pilot airing this Cycle joins the night draw at this weight (times the standing lean); 0 = pilots not added', 0, 10, false],
  ['famousPilotLeaderLean', 1, 'engine.391 standing lean: the board leader x(1 + this), last place x1, straight line between', 0, 10, false],
  ['famousCountMode', 'world', 'engine.391 world = the count follows the week (keys famousCount*); ladder = the fixed 2/3/4 ladder of before', 'string', /^(ladder|world)$/],
  ['famousCountBase', 1.5, 'engine.391 expected sightings on a week with nothing on', 0, 10, false],
  ['famousCountHotStreak', 1, 'engine.391 added per club on a hot streak (the 5-game bar)', 0, 5, false],
  ['famousCountHoliday', 1, 'engine.391 added on a major or Oakland holiday', 0, 5, false],
  ['famousCountFirstFriday', 1, 'engine.391 added on First Friday', 0, 5, false],
  ['famousCountChampionship', 2, 'engine.391 added on the championship rung', 0, 5, false],
  ['famousCountBoomHood', 0.1, 'engine.391 added per booming hood (growth, momentum >= 8)', 0, 2, false],
  ['famousCountChaos', 0.5, 'engine.391 added in a week with world events', 0, 5, false],
  ['famousCountWeather', 0.5, 'engine.391 added in heavy weather (impact >= 1.4)', 0, 5, false],
  ['famousCountMin', 1, 'engine.391 fewest sightings in a week', 0, 10, true],
  ['famousCountMax', 5, 'engine.391 most sightings in a week', 1, 10, true],
  ['scandalBaseChance', 0.01, 'engine.391 scandal chance per citizen with a fact this Cycle, before weights and dials (0.01 = about 2-3 a month citywide); 0 = off', 0, 1, false],
  ['scandalWeightLapse', 1, 'engine.391 weight of a lapse (an integrity-lowering line this Cycle)', 0, 20, false],
  ['scandalWeightSetback', 3, 'engine.391 weight of a ticket, a charge, a court fine or a casino setback this Cycle', 0, 20, false],
  ['scandalWeightBadPress', 3, 'engine.391 weight of a negative-light naming in print this Cycle', 0, 20, false],
  ['scandalIntegrityLow', 3, 'engine.391 chance multiplier at integrity -2 (straight line to 1 at 0)', 1, 10, false],
  ['scandalIntegrityHigh', 0.3, 'engine.391 chance multiplier at integrity +2', 0, 1, false],
  ['scandalOutaboutLow', 0.75, 'engine.391 chance multiplier at outabout -2', 0, 1, false],
  ['scandalOutaboutHigh', 1.5, 'engine.391 chance multiplier at outabout +2', 1, 10, false],
  ['scandalComposureBand', 'M', 'engine.391 the scandal line\'s composure band: S -1, M -2, L -4', 'string', /^[SML]$/],
  ['scandalFameHit', -2, 'engine.391 FameScore change on the citizen\'s fame row (none: nothing minted)', -10, 0, false],
  ['scandalHookSeverity', 5, 'engine.391 CITIZEN_SCANDAL story hook severity', 1, 10, true],
  ['scandalExemptPops', 'POP-00001,POP-00003,POP-00018,POP-00019,POP-00021', 'engine.391 never draw a scandal (builder 2026-12-09: "We can keep the pillars out" — the Five Goods)', 'string', /^POP-\d+(\s*,\s*POP-\d+)*$/]
];

function ensureEngine391Config_(ss) {
  if (!ss) throw new Error('engine.391 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.391 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE391_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE391_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.391 config: post-write verification failed');
  }
  Logger.log('engine.391 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.393 (c) (docs/plans/2026-12-10-ecl-is-the-source-with-weight.md; builder 2026-12-10 W2-W4): the care and
// custody line pools. Seeded 0: every citizen reads care=none and the week is today's. At 1 a citizen in hospital,
// mending or custody draws only their own care.<group> lines and the week's other moment writers skip them
// (utilities/careRule.js). Set to 1 only after the care rows are on Event_Content_Ledger (plan §Order step 4).
var ENGINE393_CONFIG_SEEDS = [
  ['careLinePoolsOn', 0, 'engine.393 1 = a citizen in hospital, mending or custody draws only their own care.<group> lines that week and nobody else\'s line names them; 0 = off, today\'s week', 0, 1, true]
];

function ensureEngine393Config_(ss) {
  if (!ss) throw new Error('engine.393 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.393 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE393_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE393_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.393 config: post-write verification failed');
  }
  // agy diff F1 + re-review: inspectEngine94Config_ throws by name on a value outside 0/1, but reads a cell of spaces
  // as 0 (Number('   ')). That shared reader is left as it is (every ensure reads through it); this key's own cell is
  // checked here, so a blank-looking switch stops the fire at open — never a silent off at Phase2-CareRule.
  var cfgVals = configSheet.getDataRange().getValues();
  for (var cv = 1; cv < cfgVals.length; cv++) {
    if (String(cfgVals[cv][0] || '').trim() !== 'careLinePoolsOn') continue;
    var cvRaw = cfgVals[cv][1];
    if (typeof cvRaw === 'string' && cvRaw.trim() === '') throw new Error('engine.393 config: World_Config careLinePoolsOn is blank (0 or 1)');
  }
  Logger.log('engine.393 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.413 Leg 1 (docs/plans/2026-12-17-events-fit-the-life.md §Leg 1; his go 2026-12-18): the youngest children.
// Seeded 0: today's week. At 1 a child under 5 draws no line of their own for something they did, felt or judged
// (relationship, hood, micro, mirror twin, household moment, household engine, bond, pressure, settled-in, fan
// lines); the household's mean week carries the child's dials at the Phase-9 fold; and a family bond whose two
// parties share a HouseholdId takes no absence fade (utilities/ownEventsAge.js, compressLifeHistory.js, bondEngine.js).
var ENGINE413_CONFIG_SEEDS = [
  ['householdCarriesChildOn', 0, 'engine.413 1 = a child under 5 gets no line of their own for what they did, felt or judged (what happens to them still lands); the household\'s mean week carries the child\'s dials; a family bond under one roof does not fade; 0 = off, today\'s week', 0, 1, true],
  // engine.413 Leg 2: a citizen 5-17 draws nothing from the adult texture pools; the youth engine is their week.
  ['youthTextureOnlyOn', 0, 'engine.413 1 = a citizen under 18 draws no relationship, hood, micro, household-engine, rent / hood pressure or settled-in line (the youth engine is their own week); 0 = off, today\'s week', 0, 1, true]
];

function ensureEngine413Config_(ss) {
  if (!ss) throw new Error('engine.413 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.413 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE413_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE413_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.413 config: post-write verification failed');
  }
  // the engine.393 F1 guard: a switch cell of spaces reads 0 through the shared reader; stop the open instead
  var cfgVals = configSheet.getDataRange().getValues();
  for (var cv = 1; cv < cfgVals.length; cv++) {
    var cvKey = String(cfgVals[cv][0] || '').trim();
    if (cvKey !== 'householdCarriesChildOn' && cvKey !== 'youthTextureOnlyOn') continue;
    var cvRaw = cfgVals[cv][1];
    if (typeof cvRaw === 'string' && cvRaw.trim() === '') throw new Error('engine.413 config: World_Config ' + cvKey + ' is blank (0 or 1)');
  }
  Logger.log('engine.413 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.374 (docs/plans/2026-12-17-engine-374-weather-by-neighborhood.md): weather by WeatherZone. Each zone's
// seasonal band is the city month's band (OAKLAND_MONTHLY_CLIMATE) with its low and high edges moved by these
// fractions of the band's width. Seeds: each band's middle lands on the zone's authored tempMod (WEATHER_ZONES_) at
// the year's mean band width (14.8°F); the width says how far the bay moderates a zone (narrow) or the inland
// sun and sheltered nights open it (wide). Provisional — set on World_Config at Mike's call (ROLLOUT engine.374).
var ENGINE374_CONFIG_SEEDS = [
  ['hoodWxFogReach', 2.5, 'engine.374 how far marine air reaches a zone: its chance of a fog week = its fogChance x this x how near the city week is to a marine week (1 on a MARINE week, 0.29 on a CLEAR one). 0 = no zone fog of its own', 0, 5, false],
  ['hoodWxOwnSpread', 0.35, 'engine.374 share of a zone\'s week-to-week temperature that is its own rather than the city\'s (0 = moves only with the city week, 1 = only on its own)', 0, 1, false],
  ['hoodWxLow_urban-core', 0.10, 'engine.374 urban-core band: low edge moved by this share of the city month band width (+ = warmer nights)', -1, 1, false],
  ['hoodWxHigh_urban-core', 0.15, 'engine.374 urban-core band: high edge moved by this share of the city month band width (+ = hotter days)', -1, 1, false],
  ['hoodWxLow_urban-corridor', 0.05, 'engine.374 urban-corridor band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_urban-corridor', 0.05, 'engine.374 urban-corridor band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_waterfront', 0.05, 'engine.374 waterfront band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_waterfront', -0.20, 'engine.374 waterfront band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_bay-fog', 0.10, 'engine.374 bay-fog band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_bay-fog', -0.10, 'engine.374 bay-fog band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_lake', 0.00, 'engine.374 lake band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_lake', -0.10, 'engine.374 lake band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_inland', -0.05, 'engine.374 inland band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_inland', 0.20, 'engine.374 inland band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_moderate', 0.00, 'engine.374 moderate band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_moderate', 0.00, 'engine.374 moderate band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_hills', -0.20, 'engine.374 hills band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_hills', -0.10, 'engine.374 hills band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_piedmont-edge', -0.10, 'engine.374 piedmont-edge band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_piedmont-edge', -0.05, 'engine.374 piedmont-edge band: high edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxLow_valley', -0.10, 'engine.374 valley band: low edge moved by this share of the city month band width', -1, 1, false],
  ['hoodWxHigh_valley', 0.20, 'engine.374 valley band: high edge moved by this share of the city month band width', -1, 1, false],
  // engine.374 Task 2 (ruled 2026-12-17): the WeatherZones a flood / a storm reaches; every hood in those zones is named
  ['hoodWxFloodZones', 'waterfront,bay-fog,lake', 'engine.374 the WeatherZones a flood reaches (comma-separated; every hood in them is named)', 'string', /^[a-z-]+(,[a-z-]+)*$/],
  ['hoodWxStormZones', 'waterfront,bay-fog,hills', 'engine.374 the WeatherZones a storm reaches (comma-separated; every hood in them is named)', 'string', /^[a-z-]+(,[a-z-]+)*$/]
];

// engine.374: a zone's band must keep at least 2°F in the narrowest month (12°F wide): 12 x (1 + high - low) >= 2.
function engine374BandProblems_(normalized) {
  var out = [];
  for (var i = 0; i < ENGINE374_CONFIG_SEEDS.length; i++) {
    var key = ENGINE374_CONFIG_SEEDS[i][0];
    if (key.indexOf('hoodWxLow_') !== 0) continue;
    var zone = key.slice('hoodWxLow_'.length);
    var lo = Number(normalized[key]), hi = Number(normalized['hoodWxHigh_' + zone]);
    if (!(12 * (1 + hi - lo) >= 2)) out.push(zone + ' (low ' + lo + ', high ' + hi + ')');
  }
  return out;
}

function ensureEngine374Config_(ss) {
  if (!ss) throw new Error('engine.374 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.374 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE374_CONFIG_SEEDS);
  var bad = engine374BandProblems_(plan.normalized);
  if (bad.length) throw new Error('engine.374 config: zone band under 2°F in the narrowest month: ' + bad.join('; '));
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE374_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.374 config: post-write verification failed');
  }
  Logger.log('engine.374 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// civic.51 motions (builder 2026-11-30: "how things affect their district once passed likely needs molds
// that represents the categories … so the ripple effect is known , if this passes expect this , if this
// fails expect this"). One row per mold, text so the whole mold reads on one line of the sheet:
// cost=<dollars>;run=<Cycles>;<channel>=<per-Cycle delta at full strength>[;…]. Channels are the ones a
// row can reach on a hood (applyCityDynamics fold + the education drift): sentiment, retail, nightlife,
// traffic, publicSpaces, communityEngagement, schoolQuality; health goes to the illness relief instead. A failed
// motion lands the same set times civicMoldFailFactor (health never). The numbers are the builder's to turn.
var CIVIC51_MOLD_SHAPE = /^cost=\d+;run=\d+(;(sentiment|retail|nightlife|traffic|publicSpaces|communityEngagement|schoolQuality|health|housing|business)=-?\d*\.?\d+)+$/;
// Sizes (builder 2026-12-01: "the Iniative should matter , and night event is likely easy to pass but a new school,
// doctors office, etc would have a longer lasting mood"): a hood's Sentiment moves a median 0.09 a Cycle on its own
// (C108-C118, 220 hood-weeks), so the lasting molds carry mood +0.10 for 16-20 Cycles; the event stays small and short.
// health (clinic only): a PASS eases illness in its hoods through S.initiativeHealthRelief (1 = a delivering health
// program's full relief); a failed clinic lands no illness.
/**
 * civic.51 M20 (1) — a standing thing reads its Stage, not a failing phase word.
 * Builder 2026-12-01: "some initiatives will be short lived , some will become ever present … The Oari vans
 * are in chaos cars , appear on world-view , it's an active element of how the sim operates".
 * Before: one `stalled` on a Standing / Delivering row — from the stall clock or the Sunday gavel — turned
 * its hood effect to a drag and took its vans, relief, grants and spend out of the city.
 * World_Config civicStandStartCycle: the first Cycle this holds; 0 / absent = off, every reader as before.
 */
function civicStandStart_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.civicStandStartCycle : undefined;
  if (raw === undefined || raw === null || String(raw).trim() === '') return 0;
  var n = Number(raw);
  if (!isFinite(n) || n < 0 || Math.floor(n) !== n) {
    throw new Error('civic standing: invalid World_Config.civicStandStartCycle "' + raw + '"');
  }
  return n;
}

/** The four failing phase words (the same four the approval step and the phase contract hold). */
function civicFailingPhaseWord_(phase) {
  var p = String(phase === undefined || phase === null ? '' : phase).toLowerCase();
  return p.indexOf('stalled') >= 0 || p.indexOf('blocked') >= 0 || p.indexOf('suspended') >= 0 || p.indexOf('defunded') >= 0;
}

/** Is this tracker row a standing thing this Cycle? Passed (or override-passed), Stage Standing / Delivering, switch on. */
function civicStandingRow_(stage, status, cycle, standStart) {
  if (!(Number(standStart) > 0) || !(Number(cycle) >= Number(standStart))) return false;
  var st = String(stage === undefined || stage === null ? '' : stage).replace(/^\s+|\s+$/g, '');
  if (st !== 'Standing' && st !== 'Delivering') return false;
  var s = String(status === undefined || status === null ? '' : status).replace(/^\s+|\s+$/g, '').toLowerCase();
  return s === 'passed' || s === 'override-passed';
}

/**
 * The phase a standing row is read at: its own word unless that word is a failing one (stalled / blocked /
 * suspended / defunded), then the phase it left (PriorPhase) when that is a working one, else `operational`.
 */
function civicStandPhase_(phase, priorPhase) {
  var p = String(phase === undefined || phase === null ? '' : phase).replace(/^\s+|\s+$/g, '').toLowerCase();
  if (!civicFailingPhaseWord_(p)) return p;
  var prior = String(priorPhase === undefined || priorPhase === null ? '' : priorPhase).replace(/^\s+|\s+$/g, '').toLowerCase();
  if (prior && !civicFailingPhaseWord_(prior)) return prior;
  return 'operational';
}

// civic.51 M20 (3) (builder 2026-12-01: "some initiatives will be short lived , some will become ever present";
// "the ledger will need to know what it's providing the sim , for how long"; "if they are trying to add a park
// it's not just a line of code , it's going into the hood"): what a passed motion of a kind LEAVES when its run
// is over. ledger = where the place goes (business → a Business_Ledger row of `sector`, sized by the class table
// BIZ_CLASS_MINT; program → a Community_Programs row of `placeKind`; none → no row). upkeep = what the city pays
// for it each Cycle. Any channel after that is what it gives its hood every Cycle it stands (no channel = its
// ledger row is what it gives). A kind with no stand row — an event — is short-lived and closes as before.
var CIVIC51_STAND_SHAPE = /^ledger=(business;sector=[A-Za-z][A-Za-z &\/-]*|program;placeKind=[a-z][a-z-]*|none);upkeep=\d+(;(sentiment|retail|nightlife|traffic|publicSpaces|communityEngagement|health|schoolQuality)=\d*\.?\d+)*$/; // engine.396 Task 2a: schoolQuality admitted (builder 2026-12-11 "Both": a built school lifts its hood's schools while it stands)
var CIVIC51_CONFIG_SEEDS = [
  ['civicMold_school', 'cost=20000000;run=16;sentiment=0.1;communityEngagement=0.06;schoolQuality=0.05', 'civic.51 mold — school. A passed motion lands these on its hoods each Cycle for run Cycles, fading; cost leaves the treasury once', 'string', CIVIC51_MOLD_SHAPE],
  ['civicMold_clinic', 'cost=25000000;run=16;health=0.6;sentiment=0.1;communityEngagement=0.04', 'civic.51 mold — clinic / doctors office (health = share of a health program\'s illness relief)', 'string', CIVIC51_MOLD_SHAPE],
  ['civicMold_housing', 'cost=40000000;run=16;sentiment=0.1;communityEngagement=0.06', 'civic.51 mold — housing', 'string', CIVIC51_MOLD_SHAPE],
  ['civicMold_shopping', 'cost=15000000;run=12;retail=0.12;traffic=0.05;sentiment=0.05', 'civic.51 mold — shopping', 'string', CIVIC51_MOLD_SHAPE],
  ['civicMold_building', 'cost=80000000;run=20;retail=0.08;traffic=0.06;nightlife=0.04;sentiment=0.06', 'civic.51 mold — new buildings', 'string', CIVIC51_MOLD_SHAPE],
  ['civicMold_park', 'cost=10000000;run=12;publicSpaces=0.1;sentiment=0.08;communityEngagement=0.05', 'civic.51 mold — new parks', 'string', CIVIC51_MOLD_SHAPE],
  ['civicMold_event', 'cost=1000000;run=3;nightlife=0.08;retail=0.05;sentiment=0.06;traffic=0.05', 'civic.51 mold — city events', 'string', CIVIC51_MOLD_SHAPE],
  // M20 (3): read only from World_Config civicStandStartCycle on. The steady channels are the mold's pass set at
  // 0.2 (the strength its fade ends at — nothing steps when the run is over), school quality left out (its reader
  // compounds). Shops, a building and homes state none: the place itself is what they give.
  ['civicMoldStand_school', 'ledger=business;sector=Education;upkeep=153846;sentiment=0.02;communityEngagement=0.012', 'civic.51 M20 — what a passed school leaves: a school on the Business_Ledger, the city pays upkeep each Cycle, these each Cycle on its hood', 'string', CIVIC51_STAND_SHAPE],
  ['civicMoldStand_clinic', 'ledger=business;sector=Healthcare;upkeep=192308;health=0.12;sentiment=0.02;communityEngagement=0.008', 'civic.51 M20 — what a passed clinic leaves: a clinic on the Business_Ledger (health = share of a health program\'s illness relief)', 'string', CIVIC51_STAND_SHAPE],
  ['civicMoldStand_shopping', 'ledger=business;sector=Retail;upkeep=0', 'civic.51 M20 — what passed shopping leaves: a shop on the Business_Ledger; a business, not a city cost', 'string', CIVIC51_STAND_SHAPE],
  ['civicMoldStand_building', 'ledger=business;sector=Professional Services;upkeep=0', 'civic.51 M20 — what a passed building leaves: an employer on the Business_Ledger; not a city cost', 'string', CIVIC51_STAND_SHAPE],
  ['civicMoldStand_park', 'ledger=program;placeKind=park;upkeep=76923;publicSpaces=0.02;sentiment=0.016;communityEngagement=0.01', 'civic.51 M20 — what a passed park leaves: a park on Community_Programs, the city pays upkeep each Cycle', 'string', CIVIC51_STAND_SHAPE],
  ['civicMoldStand_housing', 'ledger=none;upkeep=0', 'civic.51 M20 — what passed housing leaves: the homes are the households that fill them (Household_Ledger); no row of its own until parcels exist', 'string', CIVIC51_STAND_SHAPE]
];
var CIVIC51_NUMBER_SEEDS = [
  ['civicMoldFailFactor', -0.6, 'civic.51: a failed motion lands its mold times this on its hoods (the old vote ripple used -0.6)', -1, 0, false],
  ['civicMotionFloorCycles', 6, 'civic.51: a motion not voted within this many Cycles of its proposal leaves the floor (closed, nothing lands); 0 = it waits without end', 0, 52, true],
  ['civicMotionsOn', 0, 'civic.51: 1 = the council floor is open — seats propose motions by mold and the hourly tick collects their ballots; 0 = closed (the engine still counts any motion row already on the tracker)', 0, 1, true],
  ['civicMotionVotesNeeded', 5, 'civic.51: YES ballots a motion needs to pass; also the fewest YES+NO ballots for the vote to be held at all', 1, 9, true],
  // civic.55: the mayor signs or vetoes a passed motion; a veto goes back to the council. Seeded off.
  ['civicMayorSignOn', 0, 'civic.55: 1 = a motion the council passes lands only once the Mayor signs it (or the council carries her veto); 0 = it lands as passed, as before', 0, 1, true],
  ['civicMayorSignFromCycle', 0, 'civic.55: the first VoteCycle the Mayor is asked about — a motion voted earlier lands unsigned; 0 = never', 0, 100000, true],
  ['civicMotionOverrideVotes', 6, 'civic.55: council YES ballots that carry a Mayor\'s veto; short of it the motion closes, nothing lands', 1, 9, true],
  // civic.51 M20 (builder 2026-12-01: "some will become ever present … not just a cute vote game with bumps and drags")
  ['civicStandStartCycle', 0, 'civic.51 M20: the first Cycle standing things are in force — a standing program is read at its last working phase (never a failing word) and carried by the city once its own money is short; a passed motion stands up as a place when its run is over; 0 = off', 0, 100000, true],
  // civic.51 M11 (builder 2026-11-30 "make shopping touch retail, dont settle for misalignment"; 2026-12-01 "Build it"):
  // a hood's RetailVitality / NightlifeProfile follow the hood's own dynamics, not only the city's number × a label.
  ['hoodOwnNightlifeWeight', 1, 'civic.51 M11: how far a hood\'s NightlifeProfile follows its own nightlife against the hood mean, once the ramp is done (0 = the city number only, as before)', 0, 1, false],
  ['hoodOwnRampCycles', 4, 'civic.51 M11: Cycles the two weights take to come on from hoodOwnRampStartCycle (1 = at once)', 1, 52, true],
  ['hoodOwnRampStartCycle', 0, 'civic.51 M11: the first Cycle a hood\'s retail / nightlife read its own state; 0 = off, the row is written as before', 0, 100000, true],
  ['hoodOwnRetailWeight', 1, 'civic.51 M11: how far a hood\'s RetailVitality follows its own retail against the hood mean, once the ramp is done (0 = the city number only, as before)', 0, 1, false],
  // civic.51 M16 (builder 2026-12-01: "the bump , the drag and trying to improve their approval rating to keep their seat";
  // "I pay for 9 districts, a mayor … to wake up and run my world , if they don't their approval rating should fall").
  // Every size is seeded 0 = off: the approval step adds nothing until a row is set.
  ['approvalAbsenceCap', 0, 'civic.51 M16: the most approval a seat can lose in one Cycle to not showing (no ballot + nothing brought + no working day, summed); 0 = no cap', 0, 20, true],
  ['approvalIdle', 0, 'civic.51 M16: approval a council seat loses each Cycle it has brought no motion in approvalIdleCycles Cycles and has none on the floor or landing; 0 = off', 0, 10, true],
  ['approvalIdleCycles', 0, 'civic.51 M16: Cycles without a motion of its own before a council seat reads as bringing nothing; 0 = off', 0, 52, true],
  ['approvalIdleFromCycle', 0, 'civic.51 M16: the Cycle the floor opened — no seat is read as bringing nothing for weeks before it; 0 = never read', 0, 100000, true],
  ['approvalMotionFailed', 0, 'civic.51 M16: approval the proposing seat loses the Cycle its motion fails the vote; 0 = off', 0, 10, true],
  ['approvalMotionLanding', 0, 'civic.51 M16: approval the proposing seat gains (a pass) or loses (a fail) each Cycle its motion lands on its district at approvalMotionLandingFloor strength or more; 0 = off', 0, 10, true],
  ['approvalMotionLandingFloor', 0, 'civic.51 M16: the landing strength (0-1, faded, the share paid included) under which a motion no longer moves its proposer\'s approval', 0, 1, false],
  ['approvalMotionPassed', 0, 'civic.51 M16: approval the proposing seat gains the Cycle its motion passes the vote; 0 = off', 0, 10, true],
  ['approvalNoBallot', 0, 'civic.51 M16: approval a council seat loses for each motion dated for this Cycle\'s vote that it cast no ballot on (an abstention is a ballot); 0 = off', 0, 10, true],
  // civic.55: the Mayor's approval follows what she signs; seeded 0 = off, like M16's
  ['approvalMayorSignLanding', 0, 'civic.55: approval the Mayor gains each Cycle a motion she signed lands at approvalMotionLandingFloor strength or more; 0 = off', 0, 10, true],
  ['approvalMayorOverridden', 0, 'civic.55: approval the Mayor loses the Cycle the council carries her veto; 0 = off', 0, 10, true],
  ['approvalNoShow', 0, 'civic.51 M16: approval the Mayor or a council seat loses for a Cycle with none of their words in the job on record on any day but the Sunday sitting; 0 = off', 0, 10, true]
];

function ensureCivic51Config_(ss) {
  if (!ss) throw new Error('civic.51 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('civic.51 config: World_Config not found');
  var seeds = CIVIC51_CONFIG_SEEDS.concat(CIVIC51_NUMBER_SEEDS);
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), seeds);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), seeds);
    if (verified.additions.length > 0) throw new Error('civic.51 config: post-write verification failed');
  }
  Logger.log('civic.51 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// civic.51 — one mold's text → { cost, run, effects:{channel:delta} }. Throws on a cell that is not the
// shape (the ensure step already stopped the fire on one; this is the reader's own guard).
function parseCivicMold_(text) {
  var raw = String(text == null ? '' : text).trim();
  if (!CIVIC51_MOLD_SHAPE.test(raw)) throw new Error('civic.51: mold text is not cost=;run=;channel=… — "' + raw.slice(0, 60) + '"');
  var out = { cost: 0, run: 0, effects: {} };
  var parts = raw.split(';');
  for (var i = 0; i < parts.length; i++) {
    var kv = parts[i].split('=');
    var n = Number(kv[1]);
    if (kv[0] === 'cost') out.cost = n;
    else if (kv[0] === 'run') out.run = n;
    else out.effects[kv[0]] = n;
  }
  if (!(out.run >= 1)) throw new Error('civic.51: mold run must be at least 1 Cycle');
  return out;
}

// civic.51 M20 (3) — one stand row's text → { ledger, sector, placeKind, upkeep, effects:{channel:value} }.
function parseCivicMoldStand_(text) {
  var raw = String(text == null ? '' : text).trim();
  if (!CIVIC51_STAND_SHAPE.test(raw)) throw new Error('civic.51: stand text is not ledger=…;upkeep=…[;channel=…] — "' + raw.slice(0, 60) + '"');
  var out = { ledger: '', sector: '', placeKind: '', upkeep: 0, effects: {} };
  var parts = raw.split(';');
  for (var i = 0; i < parts.length; i++) {
    var at = parts[i].indexOf('=');
    var k = parts[i].slice(0, at), v = parts[i].slice(at + 1);
    if (k === 'ledger') out.ledger = v;
    else if (k === 'sector') out.sector = v.replace(/^\s+|\s+$/g, '');
    else if (k === 'placeKind') out.placeKind = v;
    else if (k === 'upkeep') out.upkeep = Number(v);
    else out.effects[k] = Number(v);
  }
  return out;
}

// civic.51 M20 (3) — every stand row on World_Config, keyed by its mold's short name. A mold with no stand row
// leaves nothing. Read only where the switch is on.
function civicMoldStands_(ctx) {
  if (ctx && ctx._civicMoldStands) return ctx._civicMoldStands;
  var source = ctx && ctx.config;
  if (!source) throw new Error('civic.51: ctx.config required');
  var stands = {};
  for (var key in source) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    var m = /^civicMoldStand_([a-z][a-z0-9-]*)$/.exec(key);
    if (m) stands[m[1]] = parseCivicMoldStand_(source[key]);
  }
  if (ctx) ctx._civicMoldStands = stands;
  return stands;
}

// civic.51 — every mold on World_Config, keyed by its short name (school, housing, …). Any
// civicMold_<name> row counts, so the builder adds a mold by adding a row.
function civicMolds_(ctx) {
  if (ctx && ctx._civicMolds) return ctx._civicMolds;
  var source = ctx && ctx.config;
  if (!source) throw new Error('civic.51: ctx.config required');
  var molds = {};
  for (var key in source) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    var m = /^civicMold_([a-z][a-z0-9-]*)$/.exec(key);
    if (m) molds[m[1]] = parseCivicMold_(source[key]);
  }
  var fail = Number(source.civicMoldFailFactor);
  var need = Number(source.civicMotionVotesNeeded);
  var floorCycles = Number(source.civicMotionFloorCycles);
  if (!(fail >= -1 && fail <= 0)) throw new Error('civic.51: World_Config civicMoldFailFactor missing or outside -1..0');
  if (!(need >= 1 && need <= 9 && Math.floor(need) === need)) throw new Error('civic.51: World_Config civicMotionVotesNeeded missing or not 1..9');
  if (!(floorCycles >= 0 && floorCycles <= 52 && Math.floor(floorCycles) === floorCycles)) throw new Error('civic.51: World_Config civicMotionFloorCycles missing or not 0..52');
  var out = { molds: molds, failFactor: fail, votesNeeded: need, floorCycles: floorCycles, sign: civicMayorSignConfig_(source) };
  if (ctx) ctx._civicMolds = out;
  return out;
}

/**
 * civic.55 — the mayor signs or vetoes what the floor passes. World_Config civicMayorSignOn (1 = on),
 * civicMayorSignFromCycle (the first VoteCycle she is asked about; 0 = never), civicMotionOverrideVotes
 * (council YES that carry a veto). Absent or off: { on: false } and every motion lands as before.
 */
function civicMayorSignConfig_(source) {
  var on = Number(source && source.civicMayorSignOn) === 1;
  var from = Number(source && source.civicMayorSignFromCycle);
  if (!on) return { on: false, from: 0, overrideVotes: 0 };
  if (!(from >= 1 && Math.floor(from) === from)) throw new Error('civic.55: World_Config civicMayorSignOn is 1 but civicMayorSignFromCycle is not a Cycle (>= 1)');
  var ov = Number(source.civicMotionOverrideVotes);
  if (!(ov >= 1 && ov <= 9 && Math.floor(ov) === ov)) throw new Error('civic.55: World_Config civicMotionOverrideVotes missing or not 1..9');
  return { on: true, from: from, overrideVotes: ov };
}

/** civic.55 — does the mayor's signature govern this motion? Only with the switch on and a vote on or after the from-cycle. */
function civicMotionSignGated_(cfg, voteCycle) {
  var sg = cfg && cfg.sign;
  return !!(sg && sg.on && sg.from >= 1 && Number(voteCycle) >= sg.from);
}

/**
 * civic.55 — the Cycle a voted motion's run counts from. A failed motion, or any motion the signature does not
 * govern: its VoteCycle (as before). A governed pass: MayoralActionCycle once signed, OverrideVoteCycle once the
 * council carried a veto; 0 while it waits on her (nothing lands). r: { status, voteCycle, mayoral,
 * mayoralCycle, overrideOutcome, overrideVoteCycle }. Pure.
 */
function civicMotionStart_(cfg, r) {
  var vc = Number(String(r.voteCycle == null ? '' : r.voteCycle).trim());
  var st = String(r.status == null ? '' : r.status).trim().toLowerCase();
  if (st !== 'passed' || !civicMotionSignGated_(cfg, vc)) return vc;
  var whole = function (v) { var n = Number(String(v == null ? '' : v).trim()); return n >= 1 && Math.floor(n) === n ? n : 0; };
  if (String(r.mayoral == null ? '' : r.mayoral).trim().toLowerCase() === 'signed') return whole(r.mayoralCycle);
  if (String(r.overrideOutcome == null ? '' : r.overrideOutcome).trim().toUpperCase() === 'PASSED') return whole(r.overrideVoteCycle);
  return 0;
}

// engine.356 gaps (builder 2026-11-21 "Go on these"): crime reads against the city's middle in the hood
// trajectory and in migration, on bands the builder can turn (both were dead: written for an older CrimeIndex
// scale / a ratio band wider than the city's whole crime spread).
// engine.356 cut A4: kind=part[,part] joined by ";" — a kind is letters and hyphens (so loadConfig_ never reads the cell as a number), a part is one of the three
var MOMENT_WHEN_SHAPE_ = /^\s*[A-Za-z][A-Za-z-]*\s*=\s*(morning|afternoon|evening)(\s*,\s*(morning|afternoon|evening))*(\s*;\s*[A-Za-z][A-Za-z-]*\s*=\s*(morning|afternoon|evening)(\s*,\s*(morning|afternoon|evening))*)*\s*;?\s*$/i;
var ENGINE356_CONFIG_SEEDS = [
  ['trajectoryCrimeBand', 0.05, 'engine.356: CrimeIndex distance from the city mean that scores a hood -1 (rougher) / +1 (safer) in its trajectory, like mood\'s 0.05 (C116 crime 0.57-0.73, mean 0.65: 8 of 22 hoods outside it)', 0.001, 5, false],
  // engine.360 (builder 2026-11-23: "Move the 0.5 onto World_Config"; rides this self-arm so no new ensure call is needed)
  ['ownerDrawShare', 0.5, 'engine.360: share of a business\'s profit (revenue minus payroll) paid to an off-heritage owner (Tier 3-4) as annual Income, split among the owners (was OWNER_DRAW_SHARE 0.5 in generationalWealthEngine.js)'],
  // engine.356 bond-called moments (builder 2026-11-24: "Move config numbers to world_config for cleaner adjustment without code edits")
  ['bondMomentMaxPerWeek', 3, 'engine.356: shared moments a citizen\'s bonds may call in one Cycle, on top of their ordinary lines (builder: "1 of these a week per bond up to 3"). 0 turns bond-called moments off', 0, 10, true],
  ['bondMomentChanceScale', 1, 'engine.356: a bond calls a shared moment in a Cycle with chance = its Intensity / 10 x this (1 = a bond at 7 calls 7 weeks in 10; 0.5 halves every bond\'s calls)', 0, 5, false],
  ['bondMomentDialSize', 2, 'engine.356: how much a line that names its person moves its dial: 1 = an ordinary line, 2 = double (builder: "counts double to a dial"), 4 = four times', 1, 4, true],
  ['bondMomentStepPartner', 0.25, 'engine.356: Intensity a romantic bond gains in a Cycle the couple shared a moment (a romance starts at 5.5 and marries at 8 — about 10 weeks of moments; builder: "Marriage at 10 weeks is good")', 0, 5, false],
  ['bondMomentStepFriend', 0.2, 'engine.356: Intensity a friendship / alliance / mentorship / neighbor / professional / festival bond gains in a Cycle the two shared a moment, on top of the weekly upkeep', 0, 5, false],
  ['bondMomentStepFamily', 0.1, 'engine.356: Intensity a family bond gains in a Cycle the two shared a moment, on top of the weekly upkeep', 0, 5, false],
  ['bondMomentStepRival', 0.1, 'engine.356: Intensity a rivalry / tension / sports rivalry gains in a Cycle the two crossed paths; it does not hold off the fade (builder: "lower it so we don\'t get eveyone hating each other but it\'s ok to have some rivalries"; was 0.25 for one bench)', 0, 5, false],
  // engine.356 (builder 2026-11-24: "the cleaner way is to have the 'variants' outside of the code into world_config"): the bond engine's weekly numbers, at the values the code held
  ['bondWeeklyRival', 1.5, 'engine.356: a rivalry or tension gains in a Cycle both people lived (was 1.5 in code)', 0, 5, false],
  ['bondWeeklySportsRival', 1, 'engine.356: a sports rivalry gains in a Cycle both people lived (was 1.0 in code)', 0, 5, false],
  ['bondWeeklyAlliance', 0.5, 'engine.356: an alliance gains in a Cycle both people lived (was 0.5 in code)', 0, 5, false],
  ['bondWeeklyMentor', 0.3, 'engine.356: a mentorship gains in a Cycle both people lived (was 0.3 in code)', 0, 5, false],
  ['bondWeeklyFestival', 0.3, 'engine.356: a festival acquaintance gains in a Cycle both people lived (was 0.3 in code)', 0, 5, false],
  ['bondWeeklyFriend', 0.4, 'engine.356: a friendship, neighbor or colleague bond gains in a Cycle both people lived, x the warmth of the pair (was FRIENDSHIP_GROWTH 0.4)', 0, 5, false],
  ['bondWeeklyUpkeep', 0.15, 'engine.356: a family bond gains in a Cycle both people lived, x the warmth of the pair (was BOND_MAINTAIN 0.15)', 0, 5, false],
  ['bondFadeOneAbsent', 0.5, 'engine.356: a bond loses in a Cycle only one of the two lived, x (2 - warmth) (was BOND_FADE_ONE_ABSENT 0.5)', 0, 5, false],
  ['bondFadeBothAbsent', 0.7, 'engine.356: a bond loses in a Cycle neither of the two lived, x (2 - warmth) (was BOND_FADE_BOTH_ABSENT 0.7)', 0, 5, false],
  ['bondEncounterChance', 0.1, 'engine.356: weekly chance a citizen meets one other citizen, x sociability x calendar (was BOND_ENCOUNTER_CHANCE 0.1)', 0, 1, false],
  ['bondDeepenAt', 6, 'engine.356: Intensity at which a neighbor, colleague or festival bond becomes a friendship in a Cycle both lived (was BOND_DEEPEN_AT 6)', 0, 10, false],
  ['bondRomanceAt', 5.5, 'engine.356: Intensity a friendship needs before it can turn romantic (was ROMANCE_THRESHOLD 5.5)', 0, 10, false],
  ['bondRomanceChance', 0.1, 'engine.356: weekly chance a friendship past bondRomanceAt turns romantic, x tier x fitness x family trait (was ROMANCE_CHANCE 0.10)', 0, 1, false],
  ['bondRomanceStepChance', 0.2, 'engine.356: weekly chance a romance takes a step in a Cycle both lived, before the home and tier boosts (was 0.20 in code)', 0, 1, false],
  ['bondRomanceStepChanceApart', 0.1, 'engine.356: weekly chance a romance takes a step in a Cycle they did not both live (was 0.10 in code)', 0, 1, false],
  ['bondRomanceStep', 0.25, 'engine.356: Intensity a romance gains on a weekly step (was 0.25 in code)', 0, 5, false],
  ['bondMarriageAt', 8, 'engine.356: Intensity at which a romance marries (was MARRIAGE_THRESHOLD 8)', 0, 10, false],
  ['bondRomanceCarry', 0.5, 'engine.397: share of the closeness above bondRomanceAt a friendship keeps when it turns romantic (builder 2026-12-10: courtship about a month). 1 = all of it (a pair at 8+ weds the next Cycle); 0 = every romance starts at bondRomanceAt', 0, 1, false],
  ['bondRomanceStepChanceOffRecord', 0.7, 'engine.397: weekly chance an off-record (GC:) romance takes a step in a Cycle she lived (builder 2026-12-10 "Speed it up": about three months from 5.5 to 8; at 0.1, the apart chance it used before, about a year)', 0, 1, false],
  ['bondFeudEndChance', 0.25, 'engine.397: chance a feud ends at a confrontation, x 0.5-1.5 by the pair\'s composure and warmth (builder 2026-12-10: "1 in 4" — about four confrontations, half a year). 0 = feuds never end, no roll', 0, 1, false],
  ['bondFeudTruceShare', 0.55, 'engine.397: of the feuds that end, the share that reach a truce (a tension at 3 that no longer grows on its own); warm pairs lean here. The three shares are weighed against each other', 0, 1, false],
  ['bondFeudSeverShare', 0.35, 'engine.397: of the feuds that end, the share that cut each other off for good (the row stays, the two never bond again); cold pairs lean here', 0, 1, false],
  ['bondFeudAllyShare', 0.1, 'engine.397: of the feuds that end, the share that become allies (an alliance at 6); warm pairs lean here', 0, 1, false],
  ['bondAllyBoostScale', 0.5, 'engine.397: strength of the lift a citizen\'s allies, mentors, neighbors and festival ties give to how often events find them (builder 2026-12-10 "Turn it on", strength "I\'ll let you decide": half, because it lifts every citizen-event draw, not only relationship events; 1 = mentor x1.3, ally x1.2, festival x1.15, neighbor x1.1, multiplied, capped x2). 0 = off, as it always ran before', 0, 3, false],
  // engine.356 cut A4 (builder 2026-11-25, on the rules: "approved , procced on all"): the parts of the day each kind of moment can happen in
  ['momentWhenByKind', 'service=morning;shift=morning,afternoon;errand=morning,afternoon;meal=afternoon,evening;visit=afternoon,evening;drink=evening;rest=evening;walk=morning,afternoon,evening;game=evening;youth-game=afternoon', 'engine.356: the parts of the day (morning, afternoon, evening) a moment of each kind can happen in, as kind=part,part;kind=part. A line of that kind carries one of them as when:<part>, spread over the person\'s day. youth-game = a game at a field, court, school or youth program. A kind left out gets no time; a line row\'s own when: tag rules over this. A cell not of this shape stops the fire', 'string', MOMENT_WHEN_SHAPE_],
  // engine.356 cut B (builder 2026-11-25: "approved on 3"): a bond from a shared moment
  ['bondFromMomentCoworker', 3, 'engine.356: Intensity of the professional bond two coworkers with no bond get on their first shared moment (the engine starts most new bonds at 3 or 4; scale 0-10). 0 = no bond is made', 0, 10, false],
  ['bondFromMomentHousemate', 3, 'engine.356: Intensity of the friendship two housemates who are not family and hold no bond get on their first shared moment. 0 = no bond is made', 0, 10, false],
  ['migrationCrimeBand', 0.05, 'engine.356: CrimeIndex distance from the city median at which crime pushes people out of / pulls them into a hood in migration drift (was a +-15% ratio band that caught no hood)', 0.001, 5, false]
];

function ensureEngine356Config_(ss) {
  if (!ss) throw new Error('engine.356 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.356 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE356_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE356_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.356 config: post-write verification failed');
  }
  Logger.log('engine.356 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.271 — city revenue (builder rulings 2026-09-29 and 2026-10-02). Fines
// are a share of the citizen's salary by level, capped below the grave level;
// property tax is a share of the hood's home value, paid once a sim year on tax
// day; the tracked collections scale to the city by hood. Starting values in the
// care-and-justice plan §engine.271.
var ENGINE271_CONFIG_SEEDS = [
  ['fineRateTicket', 0.005, 'engine.271 a ticket\'s fine as a share of the citizen\'s yearly salary (cop-car ticket, parking ticket)', 0, 1, false],
  ['fineCapTicket', 500, 'engine.271 the most a ticket can cost, in dollars', 0, 1000000, false],
  ['fineRateMinor', 0.05, 'engine.271 fine on a minor charge as a share of yearly salary; also the fine the city collects per cleared charge, on the hood\'s median income', 0, 1, false],
  ['fineCapMinor', 5000, 'engine.271 the most a minor-charge fine can cost, in dollars', 0, 100000000, false],
  ['fineRateSerious', 0.10, 'engine.271 fine on a serious charge as a share of yearly salary', 0, 1, false],
  ['fineCapSerious', 25000, 'engine.271 the most a serious-charge fine can cost, in dollars', 0, 100000000, false],
  ['fineRateGrave', 0.25, 'engine.271 fine on a grave charge as a share of yearly salary — no cap (builder 2026-09-29)', 0, 1, false],
  ['propertyTaxRate', 0.01, 'engine.271 yearly property tax as a share of the hood\'s home value (rent x 12 x 22), paid by owner households on tax day; also enters the test for whether a household can carry a house', 0, 1, false],
  ['businessTaxRate', 0.01, 'engine.271 yearly business tax as a share of Business_Ledger Annual_Revenue, credited to the treasury on tax day (builder 2026-10-02: 1%). 0 = off', 0, 1, false],
  ['taxDayCyclePosition', 16, 'engine.271 the week of the sim year (1-52) on which property and business tax are collected. 0 = never', 0, 52, true],
  ['taxThinHoodFloor', 20, 'engine.271 a hood with fewer tracked residents than this shares one pooled city multiplier with the other thin hoods, so one household cannot swing the city\'s income', 0, 1000, true]
];

function ensureEngine271Config_(ss) {
  if (!ss) throw new Error('engine.271 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.271 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE271_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE271_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.271 config: post-write verification failed');
  }
  Logger.log('engine.271 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.254 Task 10 — the hospital talk-back reads the census city beds
// against their own recent middle (care-and-justice plan §Task 10 talk-back
// cut). Gain capped at 0.02: with the excess cap 0.5 the push is at most 0.01 a
// Cycle, half one salient weather event.
var ENGINE254_CONFIG_SEEDS = [
  ['hospitalStrainWindow', 8, 'engine.254 Cycles of census city beds averaged into the ward\'s middle (contiguous complete Cycles; fewer than 4 = warming, no push)', 4, 26, true],
  ['hospitalStrainBand', 0.25, 'engine.254 how far above its middle the ward runs before it pushes illness up (0.25 = beds 25% over the middle)', 0, 2, false],
  ['hospitalStrainGain', 0.02, 'engine.254 illness added per unit of ratio over the band (excess capped at 0.5, so at most gain x 0.5 a Cycle). 0 = talk-back off', 0, 0.02, false]
];

function ensureEngine254Config_(ss) {
  if (!ss) throw new Error('engine.254 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.254 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE254_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE254_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.254 config: post-write verification failed');
  }
  Logger.log('engine.254 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// engine.404 — small visits to care: the share of a hood's residents treated and sent home in a
// week. Seeded at the ruled ordinary week (2026-12-12): about 417 citywide. The cap 0.01 keeps a
// mistyped cell from reading as one resident in a hundred seen every week.
var ENGINE404_CONFIG_SEEDS = [
  ['careVisitPerResident', 0.001, 'engine.404 share of a neighborhood\'s residents treated for something small and sent home the same week (0.001 = about 417 citywide a week). 0 = no modelled visits', 0, 0.01, false]
];

function ensureEngine404Config_(ss) {
  if (!ss) throw new Error('engine.404 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.404 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE404_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE404_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.404 config: post-write verification failed');
  }
  Logger.log('engine.404 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

// civic.55 Task 3 — the Mayor's visits (ruled 2026-12-17: games, community events, schools, top businesses; a brief,
// capped lift). Seeded off. The lifts are sized at what the engine already gives the like event: a school visit a
// school motion's week (0.05), a business visit half the bizEventCap, the hood pulse the Community line's size.
var CIVIC55_VISIT_CONFIG_SEEDS = [
  ['mayorVisitsOn', 0, 'civic.55 the Mayor visits what happened this week (games, community events, schools, top businesses): 1 on, 0 off', 0, 1, true],
  ['mayorVisitsPerCycle', 2, 'civic.55 how many visits the Mayor makes a week', 0, 7, true],
  ['mayorVisitTopBiz', 10, 'civic.55 the top businesses by Annual_Revenue she may visit (her own employer left out)', 1, 50, true],
  ['mayorVisitSchoolLift', 0.05, 'civic.55 a school visit lifts its neighborhood\'s school drift by this the next Cycle, and half of it the one after', 0, 0.5, false],
  ['mayorVisitBizPp', 0.5, 'civic.55 a business visit adds this (growth points) to its event term the next Cycle, inside bizEventCap', 0, 2, false],
  ['mayorVisitBondStep', 1, 'civic.55 a visit steps the Mayor\'s bond with the citizen she met by this (cap 10)', 0, 5, false],
  ['mayorVisitBondStart', 3, 'civic.55 a visit with no bond between them makes a professional bond at this strength', 1, 10, false]
];

function ensureCivic55VisitConfig_(ss) {
  if (!ss) throw new Error('civic.55 visit config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('civic.55 visit config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), CIVIC55_VISIT_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), CIVIC55_VISIT_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('civic.55 visit config: post-write verification failed');
  }
  Logger.log('civic.55 visit config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE176_CONFIG_SEEDS = [
  ['dialFrictionRentBurden', 50, 'engine.176 rent as % of household income above which an unbuffered renter takes a pressure tag (Friction, then Strain) — the negative pole from a cause', 10, 90, false],
  ['dialSetbackLossPct', 5, 'engine.176 a lost casino stake at/over this % of the citizen\'s net worth logs [Setback] instead of the ordinary [Casino] loss line', 1, 50, false],
  ['dialBetMediumPct', 10, 'engine.350 a settled bet whose net winnings or lost stake is at/over this % of one week of the bettor\'s pay is a medium bet (win composure +3 drive +1; loss composure -4); under it, small (+2 +1; -3)', 1, 100, false],
  ['dialBetLargePct', 20, 'engine.350 the same share OVER this % is a large bet (win composure +4 drive +2; loss composure -5 drive -1)', 1, 500, false],
  ['dialHoodPressureBar', 3, 'engine.176 Neighborhood_Map HousingPressure (persisted, read via S.neighborhoodState) at/over which a Neighborhood line tints to Friction instead of sociability — live C106: 5 of 22 hoods at/over 3, max 4.5', 0, 10, false],
  ['dialHoodCrimeBar', 1.45, 'engine.176/212 MULTIPLE of the city median Neighborhood_Map CrimeIndex (persisted snapshot) at/over which the same tint applies — relative, so the bar cannot rot as the city drifts. Seeded so C107 catches the same 4 hoods the old absolute 1.0 did: live C106 median 0.675 × 1.45 = 0.98', 1, 4, false]
];

function ensureEngine176Config_(ss) {
  if (!ss) throw new Error('engine.176 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.176 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE176_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE176_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.176 config: post-write verification failed');
  }
  Logger.log('engine.176 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE178_CONFIG_SEEDS = [
  ['dialOpenMoveThresholdMult', 0.8, 'engine.178 an openness +2 citizen clears the misfit-move income ratio at this multiple of MISFIT_INCOME_RATIO (openness -2 never takes the misfit lane)', 0.5, 1, false],
  ['dialOwnerStreakRoom', 1, 'engine.178 decline cycles a steady owner (composure +1/+2) adds before closure, and a volatile owner (-1/-2) loses', 0, 3, true],
  ['dialOwnerDriveExpandMult', 1.25, 'engine.178 multiplier on a POSITIVE growth drift when the owner sits in the drive +2 band', 1, 2, false],
  ['dialIntegrityScandalLow', 1.5, 'engine.178 approval-ceiling scandal chance multiplier for an officeholder in the integrity -2 band (-1 band = halfway)', 1, 3, false],
  ['dialIntegrityScandalHigh', 0.5, 'engine.178 the same multiplier for the integrity +2 band (+1 band = halfway)', 0, 1, false],
  ['dialBurnoutHealthMult', 2, 'engine.182 health-event chance multiplier for a citizen whose composure sits in the bottom band (burnout opens the hospital path)', 1, 5, false]
];

function ensureEngine178Config_(ss) {
  if (!ss) throw new Error('engine.178 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.178 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE178_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE178_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.178 config: post-write verification failed');
  }
  Logger.log('engine.178 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE157_CONFIG_SEEDS = [
  ['maneuverClimbBar', 60, 'engine.157 ambition (drive-weighted blend of drive + openness, 0-100) at/over which a citizen plays to climb; also the openness bar for a willing field change', 50, 90, false],
  ['maneuverRetreatDebt', 6, 'engine.157 DebtLevel at/over which a citizen pulls in (retreat) whatever their ambition', 3, 9, false],
  ['maneuverStandingMargin', 5, 'engine.157 a heritage line whose standing sits within this many points of the bar below its tier puts its members in retreat', 0, 20, false],
  ['maneuverClimbOdds', 1.5, 'engine.157 odds multiplier a climb posture applies to the casino placement, solo door, home purchase and relocation rolls', 1, 3, false],
  ['maneuverRetreatOdds', 0.5, 'engine.157 odds multiplier a retreat posture applies to the same rolls', 0, 1, false],
  ['maneuverDriveWeight', 0.7, 'engine.157 weight of drive in the ambition blend (openness carries the rest)', 0, 1, false]
];

var ENGINE161_CONFIG_SEEDS = [
  ['relocationMaxShare', 0.05, 'engine.161 per-cycle relocation ceiling as a share of the movable units (households + solo citizens with income) — a stampede guard, never a quota; ≈43 of 849 at C105', 0.005, 0.5, false]
];

var ENGINE148_CONFIG_SEEDS = [
  ['hoodCitizenFloor', 12, 'engine.148 tracked (Active Simulation_Ledger) citizens a neighborhood should hold; below it the hood is under-floor: the generic feeder draws it heavier and the surfacing quota points at it', 0, 500, true],
  ['gcSurfaceChance', 0.06, 'engine.58/148 per unnamed ENGINE citizen event, chance the week crosses a Generic_Citizens name — the emergence lottery dial (was the GC_SURFACE_CHANCE code literal)', 0, 1, false],
  ['hoodFloorPromotePerCycle', 6, 'engine.148 migration wave (builder-ruled 2026-09-05: the slow drip will not fill ten hoods) — per cycle, Active Generic_Citizens rows promoted straight to the ledger from under-floor hoods, most-deficient hood first, no EmergenceCount gate. 0 disables', 0, 100, true],
  ['gcPoolFloorFemale', 120, 'engine.148 (builder 2026-09-05: the sim runs male-heavy, the waiting room should skew female) — Active female Generic_Citizens rows the feeder keeps the pool at; it grows only while a side is under its floor', 0, 500, true],
  ['gcPoolFloorMale', 40, 'engine.148 — Active male Generic_Citizens rows the feeder keeps the pool at', 0, 500, true],
  ['gcPoolFloorYouth', 40, 'engine.304 (builder 2026-10-19: kids into the background) — Active Generic_Citizens rows under 18 the feeder keeps the pool at; youth slots alternate sex; the female/male floors count adults only', 0, 500, true],
  ['gcPoolMaxPerCycle', 12, 'engine.304 (builder 2026-10-19: add more women) — rows the feeder may mint a cycle while a floor or a hood line is short (was the MAX_PER_CYCLE 8 literal)', 0, 100, true],
  ['hoodFloorSurfaceQuota', 20, 'engine.148 per cycle, unnamed ENGINE citizen events whose GC crossing is forced and drawn from under-floor hoods (deficit-weighted); ~45% of offerings tick, 3 ticks earn the row (engine.58). 0 disables', 0, 500, true]
];

function ensureEngine148Config_(ss) {
  if (!ss) throw new Error('engine.148 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.148 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE148_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE148_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.148 config: post-write verification failed');
  }
  Logger.log('engine.148 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

function ensureEngine161Config_(ss) {
  if (!ss) throw new Error('engine.161 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.161 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE161_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE161_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.161 config: post-write verification failed');
  }
  Logger.log('engine.161 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

function ensureEngine157Config_(ss) {
  if (!ss) throw new Error('engine.157 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.157 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE157_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE157_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.157 config: post-write verification failed');
  }
  Logger.log('engine.157 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

function ensureEngine96Config_(ss) {
  if (!ss) throw new Error('engine.96 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.96 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE96_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE96_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.96 config: post-write verification failed');
  }
  Logger.log('engine.96 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

var ENGINE135_CONFIG_SEEDS = [
  ['employmentAttractorPull', 0.12, 'engine.135 fraction of the (attractor - rate) gap the city employment dial closes per Cycle', 0, 1, false],
  ['employmentHoodWeightMin', 0.5, 'engine.135 lower clamp on a hood structural employment weight before envelope normalization', 0.1, 1, false],
  ['employmentHoodWeightMax', 2.0, 'engine.135 upper clamp on a hood structural employment weight before envelope normalization', 1, 5, false],
  ['employmentConvergenceRate', 0.25, 'engine.135 fraction of a hood Unemployed gap closed per Cycle (floor 3)', 0.05, 1, false],
  ['employmentDistressGain', 0.3, 'engine.193 employment target drop per unit share of stated jobs at businesses with negative growth last week (target = attractor - gain x share)', 0, 1, false]
];

var ENGINE94_CIVIC_STATE_COLUMNS = [
  'HighApprovalStreak',
  'AutoScandalUntilCycle',
  'AutoScandalSource'
];

function inspectEngine94Config_(values, seedList) {
  var seeds = seedList || ENGINE94_CONFIG_SEEDS;
  var header = values[0] || [];
  if (header[0] !== 'Key' || header[1] !== 'Value' || header[2] !== 'Description') {
    throw new Error('engine.94 Sheet contract: World_Config A:C header must be Key, Value, Description');
  }

  var byKey = {};
  for (var r = 1; r < values.length; r++) {
    var key = String((values[r] || [])[0] || '').trim();
    if (!key) continue;
    if (Object.prototype.hasOwnProperty.call(byKey, key)) {
      throw new Error('engine.94 Sheet contract: duplicate World_Config key ' + key);
    }
    byKey[key] = { rowNumber: r + 1, row: values[r] };
  }

  var additions = [];
  var existing = [];
  var normalized = {};
  for (var i = 0; i < seeds.length; i++) {
    var spec = seeds[i];
    var current = byKey[spec[0]];
    if (!current) {
      additions.push([spec[0], spec[1], spec[2]]);
      normalized[spec[0]] = spec[1];
      continue;
    }
    var raw = current.row[1];
    // engine.214: a string-valued seed ([key, text, description, 'string']) is a
    // non-empty string, trimmed; a number, boolean or blank cell is invalid. The
    // numeric lists all carry a number in spec[3], so this branch never sees them.
    if (spec[3] === 'string') {
      if (typeof raw !== 'string' || raw.trim() === '') {
        throw new Error('engine.94 Sheet contract: invalid World_Config.' + spec[0] + ' (expected non-empty text)');
      }
      // a string seed may carry the shape its text must have (spec[4], a RegExp): a cell that is text but
      // not that shape stops the fire by name, as a blank one does (agy 2026-11-25 §2)
      if (spec[4] && !spec[4].test(raw.trim())) {
        throw new Error('engine.94 Sheet contract: invalid World_Config.' + spec[0] + ' (not the shape its description gives)');
      }
      existing.push({ key: spec[0], rowNumber: current.rowNumber, value: raw.trim() });
      normalized[spec[0]] = raw.trim();
      continue;
    }
    var value = Number(raw);
    if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean' ||
        !isFinite(value) || value < spec[3] || value > spec[4] ||
        (spec[5] && Math.floor(value) !== value)) {
      throw new Error('engine.94 Sheet contract: invalid World_Config.' + spec[0]);
    }
    existing.push({ key: spec[0], rowNumber: current.rowNumber, value: value });
    normalized[spec[0]] = value;
  }
  if (normalized.famousCountMin != null && normalized.famousCountMax != null && normalized.famousCountMin > normalized.famousCountMax) {
    throw new Error('engine.94 Sheet contract: famousCountMin exceeds famousCountMax');   // engine.391 (agy diff review F4)
  }
  if (normalized.approvalCeilingBaseChance > normalized.approvalCeilingMaxChance) {
    throw new Error('engine.94 Sheet contract: approvalCeilingBaseChance exceeds approvalCeilingMaxChance');
  }
  return { additions: additions, existing: existing, normalized: normalized };
}
function inspectEngine94CivicHeader_(header) {
  var required = ['OfficeId', 'Status', 'Approval'];
  for (var r = 0; r < required.length; r++) {
    if (header.indexOf(required[r]) < 0) {
      throw new Error('engine.94 Sheet contract: Civic_Office_Ledger missing ' + required[r]);
    }
  }

  var positions = [];
  for (var i = 0; i < ENGINE94_CIVIC_STATE_COLUMNS.length; i++) {
    var name = ENGINE94_CIVIC_STATE_COLUMNS[i];
    var count = 0;
    var position = -1;
    for (var h = 0; h < header.length; h++) {
      if (header[h] === name) {
        count++;
        position = h;
      }
    }
    if (count > 1) throw new Error('engine.94 Sheet contract: duplicate civic header ' + name);
    positions.push(position);
  }

  var lastNonBlank = -1;
  for (var j = 0; j < header.length; j++) {
    if (String(header[j] || '').trim()) lastNonBlank = j;
  }
  var presentCount = 0;
  for (var p = 0; p < positions.length; p++) if (positions[p] >= 0) presentCount++;

  if (presentCount === positions.length) {
    if (positions[1] !== positions[0] + 1 || positions[2] !== positions[1] + 1) {
      throw new Error('engine.94 Sheet contract: civic state headers are not contiguous/in order');
    }
    return { additions: [], existing: ENGINE94_CIVIC_STATE_COLUMNS.slice(), startIndex: positions[0] };
  }

  if (presentCount > 0) {
    for (var q = 0; q < presentCount; q++) {
      if (positions[q] < 0) {
        throw new Error('engine.94 Sheet contract: civic state header prefix is incomplete');
      }
    }
    if (positions[presentCount - 1] !== lastNonBlank) {
      throw new Error('engine.94 Sheet contract: partial civic state headers are not at the append edge');
    }
    return {
      additions: ENGINE94_CIVIC_STATE_COLUMNS.slice(presentCount),
      existing: ENGINE94_CIVIC_STATE_COLUMNS.slice(0, presentCount),
      startIndex: positions[0]
    };
  }

  return {
    additions: ENGINE94_CIVIC_STATE_COLUMNS.slice(),
    existing: [],
    startIndex: lastNonBlank + 1
  };
}

function readEngine94CivicHeader_(sheet) {
  var width = Math.max(1, sheet.getLastColumn());
  return sheet.getRange(1, 1, 1, width).getValues()[0] || [];
}

function ensureEngine94SheetContract_(ss) {
  if (!ss) throw new Error('engine.94 Sheet contract: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  var civicSheet = ss.getSheetByName('Civic_Office_Ledger');
  if (!configSheet) throw new Error('engine.94 Sheet contract: World_Config not found');
  if (!civicSheet) throw new Error('engine.94 Sheet contract: Civic_Office_Ledger not found');

  // Inspect both surfaces before the first write. A conflict leaves the Sheet
  // and the world untouched.
  var configPlan = inspectEngine94Config_(configSheet.getDataRange().getValues());
  var headerPlan = inspectEngine94CivicHeader_(readEngine94CivicHeader_(civicSheet));

  if (configPlan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, configPlan.additions.length, 3)
      .setValues(configPlan.additions);
  }

  if (headerPlan.additions.length > 0) {
    var startColumn = headerPlan.startIndex + headerPlan.existing.length + 1;
    var endColumn = startColumn + headerPlan.additions.length - 1;
    var maxColumns = civicSheet.getMaxColumns();
    if (endColumn > maxColumns) {
      civicSheet.insertColumnsAfter(maxColumns, endColumn - maxColumns);
    }
    civicSheet.getRange(1, startColumn, 1, headerPlan.additions.length)
      .setValues([headerPlan.additions]);
  }

  if (configPlan.additions.length > 0 || headerPlan.additions.length > 0) {
    var verifiedConfig = inspectEngine94Config_(configSheet.getDataRange().getValues());
    var verifiedHeader = inspectEngine94CivicHeader_(readEngine94CivicHeader_(civicSheet));
    if (verifiedConfig.additions.length > 0 || verifiedHeader.additions.length > 0) {
      throw new Error('engine.94 Sheet contract: post-write verification failed');
    }
  }

  Logger.log('engine.94 Sheet contract ready: seeded ' + configPlan.additions.length +
    ' config row(s), added ' + headerPlan.additions.length + ' civic header(s)');
  return {
    configSeeded: configPlan.additions.length,
    civicHeadersAdded: headerPlan.additions.length
  };
}

// engine.133 — self-arm the city-health physics keys. Runs right after the
// engine.94 contract at the same call site; same inspect → append → verify shape.
function ensureEngine135Config_(ss) {
  if (!ss) throw new Error('engine.135 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.135 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE135_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE135_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.135 config: post-write verification failed');
  }
  Logger.log('engine.135 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}

function ensureEngine133Config_(ss) {
  if (!ss) throw new Error('engine.133 config: spreadsheet required');
  var configSheet = ss.getSheetByName('World_Config');
  if (!configSheet) throw new Error('engine.133 config: World_Config not found');
  var plan = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE133_CONFIG_SEEDS);
  if (plan.additions.length > 0) {
    configSheet.getRange(configSheet.getLastRow() + 1, 1, plan.additions.length, 3).setValues(plan.additions);
    var verified = inspectEngine94Config_(configSheet.getDataRange().getValues(), ENGINE133_CONFIG_SEEDS);
    if (verified.additions.length > 0) throw new Error('engine.133 config: post-write verification failed');
  }
  Logger.log('engine.133 config ready: seeded ' + plan.additions.length + ' row(s)');
  return { configSeeded: plan.additions.length };
}
