/**
 * ============================================================================
 * finalizeCycleState_ v1.1
 * ============================================================================
 *
 * Purpose:
 * - Creates a comprehensive snapshot of the current cycle's final state
 * - Stores it as S.previousCycleState for next cycle comparisons
 * - Runs AFTER all analysis (shock/pattern/arcs/recovery/weight) but BEFORE persistence
 *
 * v1.1 Enhancements:
 * - Uses S.cycleFinalState instead of S.currentCycleState (avoid ShockMonitor conflict)
 * - Expanded snapshot with cycleWeight, calendar, recovery, civicLoad, weather
 * - Idempotence guard to prevent double-finalize on reruns
 * - Standardized cycle ID resolution
 *
 * Why this exists:
 * - ShockMonitor, PatternDetection, and other scripts need previousCycleState
 * - Without explicit rollover, comparisons use stale or undefined data
 * - This guarantees writers capture final cycle context including Phase 9 outputs
 *
 * Outputs:
 * - S.previousCycleState: authoritative snapshot for next cycle's comparisons
 * - S.cycleFinalState: snapshot for debugging this run (does not clobber ShockMonitor)
 * - S.cycleFinalizedAt: timestamp
 *
 * Pipeline placement:
 * - Phase9-FinalizeCycleState (after analysis, before Phase10 persistence)
 *
 * ============================================================================
 */

/**
 * engine.290 move 5 — the carried train hits, worst delay first, at most four.
 */
function compactChaosTransit_(ct) {
  if (!ct || !ct.hits || !ct.hits.length) return null;
  var hits = ct.hits.slice().sort(function(a, b) { return (Number(b.d) || 0) - (Number(a.d) || 0); }).slice(0, 4);
  return { c: ct.cycle, hits: hits };
}

function finalizeCycleState_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  var dynamics = S.cityDynamics || { sentiment: 0 };
  var weather = S.weather || {};
  var worldEvents = Array.isArray(S.worldEvents) ? S.worldEvents : [];

  // Standardized cycle ID resolution (prefer cycleId, fallback to config)
  var cycle = S.cycleId || S.cycle || (ctx.config && ctx.config.cycleCount) || 0;

  // v1.1: Idempotence guard - prevent double-finalize on reruns
  if (S.previousCycleState && S.previousCycleState.cycle === cycle) {
    return;
  }

  // engine.301 F1: one compaction feeds both crime carries, so crimeWaveHoods
  // can only name a hood that crimeSpikes carries too.
  var crimeCarry = compactCrimeSpikes_(S.crimeMetrics);

  // Build comprehensive final snapshot of this cycle
  var snapshot = {
    // Core identifiers
    cycle: cycle,

    // Event metrics
    events: (typeof S.eventsGenerated === 'number') ? S.eventsGenerated : worldEvents.length,
    chaosCount: worldEvents.length,

    // City dynamics
    sentiment: (typeof dynamics.sentiment === 'number') ? dynamics.sentiment : 0,
    econMood: (typeof S.economicMood === 'number') ? S.economicMood : 50,

    // Pattern/Shock state
    pattern: S.patternFlag || "none",
    shockFlag: S.shockFlag || "none",
    shockStartCycle: S.shockStartCycle || 0,

    // v1.1: Civic load
    civicLoad: S.civicLoad || "stable",
    civicLoadScore: S.civicLoadScore || 0,

    // v1.1: Weather context
    weatherType: weather.type || "clear",
    weatherImpact: weather.impact || 1,

    // v1.1: Cycle weight (from Phase 9)
    cycleWeight: S.cycleWeight || "low-signal",
    cycleWeightScore: S.cycleWeightScore || 0,

    // v1.1: Recovery/cooldown state
    recoveryLevel: S.recoveryLevel || "none",
    overloadScore: S.overloadScore || 0,
    activeCooldowns: S.activeCooldowns || "none",

    // v1.1: Calendar context
    holiday: S.holiday || "none",
    holidayPriority: S.holidayPriority || "none",
    isFirstFriday: !!S.isFirstFriday,
    isCreationDay: !!S.isCreationDay,
    sportsSeason: S.sportsSeason || "off-season",
    season: S.season || "Spring",

    // v1.2: Media effects for next cycle's city dynamics feedback
    mediaEffects: compactMediaEffects_(S.mediaEffects),

    // v1.3: Neighborhood dynamics for cross-cycle momentum
    neighborhoodDynamics: compactNeighborhoodDynamics_(S.neighborhoodDynamics),

    // v1.4: Domain presence for editorial balance cooldowns
    domainPresence: S.domainPresence || null,
    dominantDomain: S.dominantDomain || null,

    // v1.5 (engine.45 T2): active ripples survive the cycle boundary — the decay/
    // expiry code in processActiveRipples_/applyActiveInitiativeRipples_ was
    // unreachable because these arrays died with ctx every cycle (traces E1/E2/C2).
    economicRipples: compactEconomicRipples_(S.economicRipples, cycle),
    initiativeRipples: compactInitiativeRipples_(S.initiativeRipples, cycle),

    // v1.9 (engine.139 / G-PF34): last cycle's ImplementationPhase per initiative.
    // updateCivicApprovalRatings_ needs the PRIOR phase to tell a transition from
    // a state — advancement pays, standing still does not. Written at Phase 5 from
    // the tracker read that engine already does; ~6 short keys, same carry class as
    // migrationDrift. Without it the approval engine degrades to "no transition
    // detected", which is the conservative direction (nothing new pays).
    initiativePhases: S.initiativePhases || null,

    // civic.38 Task 4 (plan ruling 7): the phase a row LEFT when the Phase-5 stage
    // handler moved it this Cycle. initiativePhases above already holds the NEW
    // phase (approval snapshots the sheet after the handler wrote it), so next
    // Cycle's Phase-2 transition detector would read old == new and the business
    // lift would never fire for an engine-written advance. A handful of short
    // keys, same carry class; approval never reads it, so nothing pays twice.
    initiativeEnginePhaseMoves: S.initiativeEnginePhaseMoves || null,

    // engine.213 (S455): smoothed hood mood for the approval level. City
    // sentiment sawtooths ±0.5 Cycle to Cycle (engine.165); a poll built on
    // the raw read would swing a seat's target 20 points on one noisy week.
    // ~22 short numbers, same carry class as initiativePhases.
    approvalHoodMoodEma: S.approvalHoodMoodEma || null,

    // engine.250: the per-hood approval bus. updateCivicApprovalRatings_ fills
    // S.approvalNeighborhoodEffects in Phase 5; its only reader is the Phase-2
    // fold in applyCityDynamics_, which has already run — so without this carry
    // the deltas died with ctx every Cycle (0 approval-fold ripples, ever). The
    // next Cycle's fold reads it from here, gated on the blob being one Cycle old.
    approvalNeighborhoodEffects: compactApprovalNeighborhoodEffects_(S.approvalNeighborhoodEffects),

    // civic.55 T3: the Mayor's school and business visits land the next Cycle (their readers ran before Phase 7);
    // a school's half rides one Cycle more. Read back by mayorVisitLift_ on the same one-Cycle-old gate.
    mayorVisitCarry: (typeof mayorVisitCarryOut_ === 'function') ? mayorVisitCarryOut_(ctx) : null,

    // v1.5 (engine.45 T2): migration→mood loop — economicRippleEngine reads
    // previousCycleState.migrationDrift, which was never serialized (always 0).
    migrationDrift: (typeof S.migrationDrift === 'number') ? S.migrationDrift : 0,
    migrationDriftFactors: (S.migrationDriftFactors || []).slice(0, 5),

    // v1.8 (engine.61 T1): the bank rate survives the cycle boundary — the
    // walk needs its prior position or it resets to the mean every cycle.
    // ~15 bytes; same carry class as migrationDrift/weatherTracking.
    bankRate: (typeof S.bankRate === 'number') ? S.bankRate : null,

    // v1.6 (engine.45 T3b): crime spikes for next cycle's city dynamics — the
    // crime branch inputs (S.crimeSpikes/S.crimeByNeighborhood) had no writer
    // (trace K gap G1); Phase-2 position means prev-cycle is the honest grain.
    // Same channel as migrationDrift. Increase-shifts only, responseTime excluded.
    crimeSpikes: crimeCarry,

    // engine.301 F1 (builder 2026-10-25, "(a)"): the hoods whose crime rose this
    // Cycle AND the Cycle before; next Cycle's ladder reads them at rung 3 (a
    // wave). "The Cycle before" is the Phase-2 published level: the same frozen
    // prior-rise signal this Cycle's ladder used, unset (so no wave) when
    // Phase2-CityDynamics failed.
    crimeWaveHoods: compactCrimeWaveHoods_(crimeCarry, S.crimeByNeighborhood),

    // v1.7 (engine.44 Class 3): weather streak state survives the cycle
    // boundary — applyWeatherModel's streak-gated alerts (heat_wave ≥6,
    // prolonged_rain ≥4, cold_snap ≥5, fog_advisory ≥3) and comfort-streak
    // mood effects (≥3) were unreachable because S.weatherTracking was reborn
    // every cycle, pinning currentStreak at 1. Same failure class as the v1.5
    // ripple carry. Cycle_Weather cols E (Advisory) / H (Alerts) never filled
    // as a result. ~150 bytes.
    weatherTracking: compactWeatherTracking_(S.weatherTracking),

    // v1.9 (engine.70 W-1): the Markov front chain survives the cycle
    // boundary — applyWeatherModel_'s multi-day fronts (the whole point of
    // v3.5) were reborn every cycle because weatherFrontTracking was never
    // serialized: frontStreak pinned at ~1, frontStrength reset to 0.55
    // baseline, STORM/HEAT fronts couldn't build. Bench-proven (400-yr Node
    // harness): heat_wave alert unreachable (max hot streak 2 vs bar 6),
    // major storms 0.24/yr. With carry: storms ~1.1/yr, heat streaks build.
    // Same failure class as the v1.7 weatherTracking carry. ~120 bytes.
    weatherFrontTracking: compactFrontTracking_(S.weatherFrontTracking),

    // engine.374: each WeatherZone's last sky survives the cycle boundary —
    // applyWeatherModel_ holds a zone's fog week to week off it (f) and counts
    // its streak (t, n). One short object per zone (10 zones, ~25 bytes each).
    hoodWeatherTracking: compactHoodWeatherTracking_(S.hoodWeatherTracking),

    // v1.9 (engine.70 T-1): one boolean — updateTransitMetrics' salience pass
    // dedupes consecutive disruption cycles against it (a 3-cycle storm is one
    // disruption story, not three).
    transitDisrupted: !!(S.transitState && S.transitState.disruptionOngoing),
    // engine.290 move 3: which base the transit engine computed from this Cycle
    // (2 = the ledger share). A next Cycle that reads anything else marks every
    // Transit_Metrics row `rebased` and the slice prints no deltas. 1 byte.
    transitBaseVersion: (S.transitMetrics && S.transitMetrics.baseVersion) || 0,
    // engine.290 move 5: this Cycle's BART-train chaos hits, read by next Cycle's
    // transit (Phase 2) only when c === its cycle − 1. Compact keys, worst four
    // by delay (Phase 2 applies the max per station), null when none. ~60 B a hit.
    chaosTransit: compactChaosTransit_(S.chaosTransit),
    // engine.395 Task 3d (builder 2026-12-10: "Repeat hits"): this Cycle's chaos hits as "<hood>|<outcome>", read by
    // next Cycle's chaos engine (chaosHitAgain_) only when c === its cycle − 1. 3–15 short strings; null when none.
    chaosLastHits: (S.chaosHitsThisCycle && S.chaosHitsThisCycle.length) ? { c: S.cycleId || S.cycle || 0, hits: S.chaosHitsThisCycle.slice(0, 20) } : null,

    // v1.9 (engine.71 CR-2/3): crisis arcs live across cycles on this carry
    // (weatherFrontTracking pattern — the detector re-evaluates channel state
    // each cycle; mean-reversion IS the recovery physics). hospitalEvents
    // carry one cycle so the detector's hospital-cluster channel has the
    // prev-cycle grain (Hospital_Ledger is lazy-created — absent until the
    // first admission — so the tab can't be the reliable read).
    crisisArcs: compactCrisisArcs_(S.crisisArcsActive),
    // engine.243: the city's memory of crises that ENDED, so a later onset in the
    // same hood can say what the last one was. Capped at CRISIS_MEMORY_CAP (6) by
    // rememberCrisis_ — ~90 bytes an entry against the 9KB budget.
    crisisMemory: (S.crisisMemoryActive || S.crisisMemory || []),
    hospitalEvents: compactHospitalEvents_(S.hospitalEvents),

    // engine.96 Task 5 (S413): per-business distress streak + success window
    // ({ BIZ_ID: [streak, win] }, nonzero entries only) — applyBusinessDynamics_
    // reads it back next Cycle; a blob reset rebuilds from zero. ~20 bytes/row.
    businessDynamics: S.businessDynamicsState || {},
    // engine.193 cut 3b: the running ship episode (runChaosShip_) — ~120 bytes, null when none.
    chaosShip: S.chaosShip || null,

  };

  // This is what downstream scripts read next cycle
  S.previousCycleState = snapshot;

  // v1.1: Use cycleFinalState for debugging (doesn't clobber ShockMonitor's currentCycleState)
  S.cycleFinalState = snapshot;

  S.cycleFinalizedAt = ctx.now || new Date();
  ctx.summary = S;
}


/**
 * Compact weatherTracking to the streak fields applyWeatherModel_ re-seeds
 * from next cycle (v1.7, engine.44 Class 3). history[] deliberately excluded —
 * per-cycle rebuild, would bloat the 9KB PropertiesService budget.
 */
function compactWeatherTracking_(t) {
  if (!t) return null;
  return {
    currentStreak: t.currentStreak || 0,
    streakType: t.streakType || '',
    consecutiveUncomfortableDays: t.consecutiveUncomfortableDays || 0,
    consecutiveComfortableDays: t.consecutiveComfortableDays || 0,
    seasonFirsts: t.seasonFirsts || {}
  };
}


/**
 * Compact weatherFrontTracking to the fields applyWeatherModel_ re-seeds from
 * next cycle (v1.9, engine.70 W-1). history[] deliberately excluded — per-cycle
 * rebuild, same budget rule as compactWeatherTracking_. The wetRun* fields are
 * the engine.70 salience-pass accumulators (storm/flood once-per-front-run
 * dedup + cumulative precip) — they live on the carried object so a wet front
 * spanning cycles can't double-fire its event.
 */
function compactFrontTracking_(ft) {
  if (!ft) return null;
  return {
    frontState: ft.frontState || 'CLEAR',
    frontStreak: ft.frontStreak || 1,
    frontStrength: ft.frontStrength || 0.55,
    lastTransitionCycle: ft.lastTransitionCycle || 0,
    wetRunLen: ft.wetRunLen || 0,
    wetRunPrecip: ft.wetRunPrecip || 0,
    wetRunStormFired: !!ft.wetRunStormFired,
    wetRunFloodFired: !!ft.wetRunFloodFired,
    heatEventFired: !!ft.heatEventFired
  };
}


/**
 * engine.374: compact the per-WeatherZone sky carry { zone: { t, n, f } } —
 * streak type, streak length, fog flag. null when the weather phase did not
 * write it (applyWeatherModel_ then starts every zone fresh).
 */
function compactHoodWeatherTracking_(hw) {
  if (!hw || typeof hw !== 'object') return null;
  var out = {};
  var any = false;
  for (var zone in hw) {
    if (!Object.prototype.hasOwnProperty.call(hw, zone) || !hw[zone]) continue;
    out[zone] = { t: String(hw[zone].t || ''), n: Number(hw[zone].n) || 1, f: hw[zone].f ? 1 : 0 };
    any = true;
  }
  return any ? out : null;
}


/**
 * Compact active crisis arcs for carry-forward (v1.9, engine.71). Resolved
 * arcs never carry; citizens capped 6 (bounded accumulator); evidence prose
 * excluded — the detector rebuilds it from live channels each cycle.
 */
var SNAPSHOT_CRISIS_ARC_CAP = 8;

function compactCrisisArcs_(arcs) {
  if (!Array.isArray(arcs)) return [];
  var out = [];
  for (var i = 0; i < arcs.length && out.length < SNAPSHOT_CRISIS_ARC_CAP; i++) {
    var a = arcs[i];
    if (!a || a.phase === 'resolved') continue;
    out.push({
      arcId: a.arcId,
      // engine.243: the name is minted once at onset. If it does not survive the
      // carry the arc is re-anonymised every cycle and nothing can reference it.
      name: a.name || '',
      nameChannel: a.nameChannel || '',
      type: a.type,
      phase: a.phase,
      tension: a.tension,
      neighborhood: a.neighborhood,
      domainTag: a.domainTag,
      domain: a.domain,
      summary: String(a.summary || '').slice(0, 160),
      citizens: (a.citizens || []).slice(0, 6),
      consecutiveBad: a.consecutiveBad || 0,
      // engine.186: the recovery counter has to survive the carry or an arc can
      // never close — it was stripped here on the first bench, restarted at 0
      // every cycle, and Brooklyn sat in 'decline' for three clean cycles
      // without ever reaching RESOLVE_CYCLES. (consecutiveBad || 1 above also
      // re-armed a zeroed bad-counter to 1 on every carry; now || 0.)
      consecutiveGood: a.consecutiveGood || 0,
      cycleCreated: a.cycleCreated,
      phaseStartCycle: a.phaseStartCycle || a.cycleCreated,
      source: a.source || 'DETECTED'
    });
  }
  return out;
}

/**
 * Compact this cycle's hospital admissions for the detector's prev-cycle
 * cluster channel (v1.9, engine.71). popId + neighborhood only; capped 12.
 */
function compactHospitalEvents_(events) {
  if (!Array.isArray(events)) return [];
  var out = [];
  for (var i = 0; i < events.length && out.length < 12; i++) {
    var e = events[i];
    if (!e || !e.neighborhood) continue;
    out.push({ popId: e.popId || '', neighborhood: e.neighborhood });
  }
  return out;
}

/**
 * Compact mediaEffects to only the fields needed for next cycle's
 * city dynamics feedback. Full object is too large for PropertiesService.
 */
function compactMediaEffects_(mediaEffects) {
  if (!mediaEffects) return null;
  return {
    sentimentPressure: mediaEffects.sentimentPressure || 0,
    anxietyFactor: mediaEffects.anxietyFactor || 0,
    hopeFactor: mediaEffects.hopeFactor || 0,
    crisisSaturation: mediaEffects.crisisSaturation || 0,
    celebrityBuzz: mediaEffects.celebrityBuzz || 0,
    coverageIntensity: mediaEffects.coverageIntensity || '',   // engine.227: last night's paper for Phase 2/6
    neighborhoodEffects: mediaEffects.neighborhoodEffects || {}
  };
}


/**
 * ============================================================================
 * snapshotEveningForCarryForward_ v1.0
 * ============================================================================
 *
 * Builds a compact snapshot of this cycle's evening data for carry-forward
 * to the next cycle. Citizens in Phase 5 can't see Phase 7 evening data,
 * so we snapshot it here (Phase 9, after Phase 7 is done) and restore it
 * next cycle via loadPreviousEvening_.
 *
 * People's days are shaped by what happened yesterday, not tonight.
 *
 * Estimated snapshot size: 500-1500 bytes JSON.
 * Storage: PropertiesService (9KB per-property limit, 500KB total).
 *
 * ============================================================================
 */

/** engine.356: an evening's places as { name, neighborhood, bizId }, first n; a bare name string is kept as a name. */
function eveningCarryPlaces_(details, n) {
  var out = [];
  if (!Array.isArray(details)) return out;
  for (var i = 0; i < details.length && out.length < n; i++) {
    var d = details[i];
    if (!d) continue;
    var name = (typeof d === 'string') ? d : d.name;
    if (!name) continue;
    var place = {
      name: String(name),
      neighborhood: (typeof d === 'object' && d.neighborhood) ? String(d.neighborhood) : '',
      bizId: (typeof d === 'object' && d.bizId) ? String(d.bizId) : ''
    };
    if (typeof d === 'object' && d.gameWeek === true) place.gameWeek = true;   // engine.387: a bar or room the game week moved
    out.push(place);
  }
  return out;
}

/** engine.387: a carried city event's tags, source:* first, then pool:*, then the rest, first n — so source:firstFriday survives a holiday First Friday's calendar tags. */
function eveningCarryEventTags_(tags, n) {
  var list = Array.isArray(tags) ? tags : [];
  var src = [], pool = [], rest = [];
  for (var i = 0; i < list.length; i++) {
    var t = String(list[i]);
    if (t.indexOf('source:') === 0) src.push(t);
    else if (t.indexOf('pool:') === 0) pool.push(t);
    else rest.push(t);
  }
  return src.concat(pool, rest).slice(0, n);
}

/**
 * engine.387: the night's clubs, as next Cycle's DSL reads them (nightclubplayed / nightasplayed /
 * nightoaksplayed / nightclubphase). played = the feed's own games test, S.sportsWeek[club].g > 0;
 * phase = the SeasonType of the club's marked game rows (gamePhase, Phase 2), post-season read as playoffs.
 * Under the Maker override S.sportsWeek is {}, so neither club played.
 */
function eveningClubNight_(S) {
  var weeks = S.sportsWeek || {};
  var out = {};
  var clubs = ["A's", 'Oaks'];
  for (var i = 0; i < clubs.length; i++) {
    var wk = weeks[clubs[i]];
    var phase = (wk && wk.gamePhase) ? String(wk.gamePhase) : '';
    out[clubs[i]] = { played: !!(wk && wk.g > 0), phase: phase === 'post-season' ? 'playoffs' : phase };
  }
  return out;
}

/** engine.356: an evening's programme titles, first n non-empty strings. */
function eveningCarryTitles_(titles, n) {
  var out = [];
  if (!Array.isArray(titles)) return out;
  for (var i = 0; i < titles.length && out.length < n; i++) {
    var t = (typeof titles[i] === 'string') ? titles[i].trim() : '';
    if (t && out.indexOf(t) < 0) out.push(t);
  }
  return out;
}

function snapshotEveningForCarryForward_(ctx) {
  var S = ctx.summary || {};
  var nightlife = S.nightlife || {};
  var food = S.eveningFood || {};
  var sightings = S.famousSightings || [];

  var snapshot = {
    cycle: S.cycleId || 0,
    crowdHotspots: S.crowdHotspots || [],
    nightlifeVolume: S.nightlifeVolume || 0,
    nightlifeVibe: nightlife.vibe || 'normal',
    eveningSafety: S.eveningSafety || 'normal',
    eveningTraffic: S.eveningTraffic || 'light',
    foodTrend: (food.trend && food.trend !== 'none') ? food.trend : '',
    streamingTrend: S.streamingTrend || '',
    eveningSports: S.eveningSports || '',
    famousNames: []
  };

  // Compact: just name + neighborhood for first 3 sightings
  for (var i = 0; i < Math.min(sightings.length, 3); i++) {
    var s = sightings[i];
    if (s && s.name) {
      // T5 (research.24): venue rides the carry-forward line when present
      snapshot.famousNames.push(s.name + (s.venue && s.venue.name ? ' at ' + s.venue.name : '') + (s.neighborhood ? ' in ' + s.neighborhood : ''));
    }
  }

  // engine.32 T8 — carry the SPECIFIC city events forward so next cycle's
  // citizen generators can fan them out (attendance / heard-about memories).
  // Until now only crowd scores/vibe survived the cycle boundary; the events
  // themselves were dropped. Compact: first 3 events, up to 3 tags each.
  snapshot.cityEvents = [];
  var cityDetails = S.cityEventDetails || [];
  for (var cei = 0; cei < Math.min(cityDetails.length, 3); cei++) {
    var ce = cityDetails[cei];
    if (ce && ce.name) {
      snapshot.cityEvents.push({
        name: ce.name,
        neighborhood: ce.neighborhood || '',
        tags: eveningCarryEventTags_(ce.tags, 3)   // engine.387: source, pool, rest
      });
    }
  }

  // engine.356 (builder 2026-11-21: "Who watched the top shows this week, who ate at the trending
  // restaurants") — carry what the evening actually had: where people ate and drank, what was on,
  // who was seen and where. Until now only the trend, the vibe and the crowd score crossed the Cycle
  // boundary, so no citizen's line could name any of it. Compact: three of each, name + hood + BIZ_ID.
  var eveMedia = S.eveningMedia || {};
  snapshot.restaurants = eveningCarryPlaces_(food.restaurantDetails || food.restaurants, 3);
  snapshot.fastFood = eveningCarryPlaces_(food.fastDetails || food.fast, 1);
  snapshot.nightSpots = eveningCarryPlaces_(nightlife.spotDetails || nightlife.spots, 3);
  snapshot.tv = eveningCarryTitles_(eveMedia.tv, 3);
  snapshot.movies = eveningCarryTitles_(eveMedia.movies, 2);
  snapshot.sportsBroadcast = (typeof eveMedia.sportsBroadcast === 'string') ? eveMedia.sportsBroadcast : '';
  snapshot.famousSeen = [];
  for (var fsi = 0; fsi < Math.min(sightings.length, 3); fsi++) {
    var fs = sightings[fsi];
    if (fs && fs.name) {
      var fsCarry = {
        name: String(fs.name),
        neighborhood: fs.neighborhood || '',
        venue: (fs.venue && fs.venue.name) ? String(fs.venue.name) : '',
        bizId: (fs.venue && fs.venue.bizId) ? String(fs.venue.bizId) : ''   // the venue is a Business_Ledger row (buildEveningFamous venuesByHood)
      };
      // infrastructure.19 (who was seen): the seen citizen's id, when the night's entry had one; no key otherwise
      var fsPopCarry = String(fs.pop || '').trim();
      if (fsPopCarry) fsCarry.pop = fsPopCarry;
      snapshot.famousSeen.push(fsCarry);
    }
  }

  // engine.387 (builder 2026-12-09: "the events should fire based on what Oakland Sports Feed tells you the
  // games are doing"): the night's club facts. A source:prevEvening line describes this snapshot's Cycle, so
  // it reads these, never next Cycle's own S.sportsWeek.
  snapshot.clubNight = eveningClubNight_(S);
  snapshot.nightClubPhase = playedClubPhase_(S);

  // Compact crowd: top 4 neighborhoods with scores
  var crowdMap = S.crowdMap || {};
  var crowdKeys = Object.keys(crowdMap);
  var crowdPairs = [];
  for (var ci = 0; ci < crowdKeys.length; ci++) {
    crowdPairs.push({ hood: crowdKeys[ci], score: crowdMap[crowdKeys[ci]] });
  }
  crowdPairs.sort(function(a, b) { return b.score - a.score; });
  snapshot.topCrowds = {};
  for (var ti = 0; ti < Math.min(crowdPairs.length, 4); ti++) {
    snapshot.topCrowds[crowdPairs[ti].hood] = crowdPairs[ti].score;
  }

  S.eveningSnapshot = snapshot;
  ctx.summary = S;
  Logger.log('snapshotEveningForCarryForward_: Built snapshot for cycle ' + snapshot.cycle +
    ' (' + snapshot.crowdHotspots.length + ' hotspots, vol=' + snapshot.nightlifeVolume +
    ', safety=' + snapshot.eveningSafety + ')');
}


function saveEveningSnapshot_(ctx) {
  var isDryRun = ctx.mode && (ctx.mode.dryRun || ctx.mode.replay);   // engine.366: a replay saves no memory
  if (isDryRun) {
    Logger.log('saveEveningSnapshot_: Skipped (dry-run / replay mode)');
    return;
  }

  var S = ctx.summary || {};
  var snapshot = S.eveningSnapshot;
  if (!snapshot) {
    Logger.log('saveEveningSnapshot_: No snapshot to save');
    return;
  }

  try {
    var json = JSON.stringify(snapshot);
    saveCarryForwardBlob_(ctx, 'PREV_EVENING_JSON', json, snapshot.cycle);  // engine.122 layer 2 + engine.119 T3 cycle stamp
    Logger.log('saveEveningSnapshot_: Saved ' + json.length + ' bytes for cycle ' + snapshot.cycle);
  } catch (e) {
    Logger.log('saveEveningSnapshot_: Failed - ' + e.message);
    // infrastructure.22: the failure was Logger-only — the next Cycle opened on no evening with no row saying why.
    // Still not rethrown: the Cycle's later phases run as before.
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase10-EveningSnapshot', e);
  }
}



/**
 * compactRelocationFlow_ (engine.249) — S.relocationNetFlow reduced to its
 * nonzero integer entries. Null when no tracked unit moved.
 */
function compactRelocationFlow_(S) {
  var src = S && S.relocationNetFlow;
  if (!src || typeof src !== 'object') return null;
  var out = {}, n = 0;
  for (var k in src) {
    if (!src.hasOwnProperty(k)) continue;
    var v = Math.round(Number(src[k]) || 0);
    if (v) { out[k] = v; n++; }
  }
  return n ? out : null;
}

/**
 * compactHospitalAdmitCarry_ (engine.364) — S.careJusticeDemand.hospitalCarry,
 * each hood's remainder in [0, 1). Null when the demand did not run this Cycle.
 */
function compactHospitalAdmitCarry_(S) { return compactCareJusticeCarry_(S, 'hospitalCarry'); }

/** compactArrestCarry_ (engine.365) — S.careJusticeDemand.arrestCarry, the same shape. */
function compactArrestCarry_(S) { return compactCareJusticeCarry_(S, 'arrestCarry'); }

/** compactCareVisitCarry_ (engine.404) — S.careJusticeDemand.visitCarry, the same shape. */
function compactCareVisitCarry_(S) { return compactCareJusticeCarry_(S, 'visitCarry'); }

function compactCareJusticeCarry_(S, field) {
  var src = S && S.careJusticeDemand && S.careJusticeDemand[field];
  if (!src || !src.hoods || typeof src.hoods !== 'object') return null;
  var out = { cycle: Number(src.cycle) || 0, hoods: {} }, n = 0;
  for (var k in src.hoods) {
    if (!src.hoods.hasOwnProperty(k)) continue;
    var v = Number(src.hoods[k]);
    if (!isFinite(v) || v < 0 || v >= 1) continue;
    out.hoods[k] = v;
    n++;
  }
  return n ? out : null;
}

/**
 * compactCityDynamicsCarrier_ (engine.195)
 *
 * S.previousCityDynamics — the pre-boost blended city metrics applyCityDynamics_
 * leaves for the next Cycle's momentum blend — reduced to its finite numbers,
 * two decimals. Null when there is nothing to carry.
 */
function compactCityDynamicsCarrier_(S) {
  var src = S && S.previousCityDynamics;
  if (!src || typeof src !== 'object') return null;
  var out = {}, n = 0;
  for (var k in src) {
    if (!src.hasOwnProperty(k)) continue;
    var v = src[k];
    if (typeof v !== 'number' || !isFinite(v)) continue;
    out[k] = Math.round(v * 100) / 100;
    n++;
  }
  return n ? out : null;
}

/**
 * ============================================================================
 * savePreviousCycleState_ v1.0
 * ============================================================================
 *
 * Persists S.previousCycleState to PropertiesService so it survives across
 * spreadsheet close/reopen. Without this, shock arcs, pattern escalation,
 * recovery trajectories, and civic load history are lost between sessions.
 *
 * Mirrors saveEveningSnapshot_ pattern. Called in Phase 10 after
 * finalizeCycleState_ has built the snapshot.
 *
 * Storage: PropertiesService (9KB per-property limit, 500KB total).
 * Estimated size: 400-800 bytes JSON.
 *
 * ============================================================================
 */

function savePreviousCycleState_(ctx) {
  var isDryRun = ctx.mode && (ctx.mode.dryRun || ctx.mode.replay);   // engine.366: a replay saves no memory
  if (isDryRun) {
    Logger.log('savePreviousCycleState_: Skipped (dry-run / replay mode)');
    return;
  }

  var S = ctx.summary || {};
  var snapshot = S.previousCycleState;
  if (!snapshot) {
    Logger.log('savePreviousCycleState_: No snapshot to save');
    return;
  }

  try {
    var json = JSON.stringify(snapshot);
    saveCarryForwardBlob_(ctx, 'PREV_CYCLE_STATE_JSON', json, snapshot.cycle);  // engine.122 layer 2 + engine.119 T3 cycle stamp
    Logger.log('savePreviousCycleState_: Saved ' + json.length + ' bytes for cycle ' + snapshot.cycle);
    // engine.219: the per-hood economic mood rides its OWN key — PREV_CYCLE_STATE_JSON
    // sits ~8.2 KB against the 9 KB prop cap; 22 hoods here are ~400 chars.
    var hoodEcon = compactNeighborhoodEconomies_(S.neighborhoodEconomies);
    if (hoodEcon) {
      var hoodJson = JSON.stringify(hoodEcon);
      saveCarryForwardBlob_(ctx, 'PREV_HOOD_ECON_JSON', hoodJson, snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved ' + hoodJson.length + ' bytes of hood economies for cycle ' + snapshot.cycle);
    }
    // engine.228: the Phase-2 activity history rides its OWN key (≤12 entries, ~850 chars) —
    // the baseline the relative gates divide by; without it every ratio read 1.
    var actObs = compactActivityObservations_(S);
    if (actObs) {
      var actJson = JSON.stringify(actObs);
      saveCarryForwardBlob_(ctx, 'PREV_ACTIVITY_OBS_JSON', actJson, snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved ' + actJson.length + ' bytes of activity history for cycle ' + snapshot.cycle);
    }
    // engine.214 Task 18a: last night's story seeds ride their OWN key for Phase 2's seed gates —
    // Phase 2 reads seeds before Phase 7 writes them, so the per-hood seed gate and the citywide
    // term ran on [] every live fire (the engine.228 class). ~52 seeds × 4 fields, ~3–4 KB.
    var seedCarry = compactStorySeeds_(S);   // never null: an empty deck saves an empty, stamped blob
    if (seedCarry) {
      var seedJson = JSON.stringify(seedCarry);
      saveCarryForwardBlob_(ctx, 'PREV_STORY_SEEDS_JSON', seedJson, snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved ' + seedJson.length + ' bytes of story seeds (' + seedCarry.seeds.length + ' of ' + seedCarry.count + ') for cycle ' + snapshot.cycle);
    }
    // engine.288 (builder 2026-10-10 evening, "both lists"): the newsroom's hooded contract deck rides
    // its own key on the same shape, so a hood that makes the paper feels it in Phase 2.
    var deckCarry = compactContractSeeds_(S);
    if (deckCarry) {
      var deckJson = JSON.stringify(deckCarry);
      saveCarryForwardBlob_(ctx, 'PREV_CONTRACT_SEEDS_JSON', deckJson, snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved ' + deckJson.length + ' bytes of contract seeds (' + deckCarry.seeds.length + ' of ' + deckCarry.count + ') for cycle ' + snapshot.cycle);
    }
    // engine.195 (builder 2026-09-27, mood inertia): the city dynamics momentum carrier rides its
    // OWN key (~10 numbers, ~200 chars). Without it the Phase-2 momentum blend always saw prev =
    // null — each Cycle opened on a city with no memory of last week's mood.
    // engine.249 (sign-only): last Cycle's per-hood net tracked movers, for next Cycle's
    // Phase-3 demographics (which runs before this Cycle's relocations). ~22 small ints.
    var relocFlow = compactRelocationFlow_(S);
    if (relocFlow) {
      saveCarryForwardBlob_(ctx, 'PREV_RELOC_FLOW_JSON', JSON.stringify(relocFlow), snapshot.cycle);
    }
    // engine.364: each hood's carried admission fraction (~22 numbers, ~600 chars)
    // rides its OWN key, read by next Cycle's Phase-4 care demand.
    var admitCarry = compactHospitalAdmitCarry_(S);
    if (admitCarry) {
      var admitJson = JSON.stringify(admitCarry);
      saveCarryForwardBlob_(ctx, 'PREV_HOSP_ADMIT_CARRY_JSON', admitJson, snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved ' + admitJson.length + ' bytes of admission carry (' +
        Object.keys(admitCarry.hoods).length + ' hoods) for cycle ' + snapshot.cycle);
    } else {
      Logger.log('savePreviousCycleState_: no admission carry this cycle (S.careJusticeDemand missing) — next cycle reads the newest older one');
    }
    // engine.365: the arrest remainder, its own key.
    var arrestCarry = compactArrestCarry_(S);
    if (arrestCarry) {
      saveCarryForwardBlob_(ctx, 'PREV_ARREST_CARRY_JSON', JSON.stringify(arrestCarry), snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved arrest carry (' + Object.keys(arrestCarry.hoods).length + ' hoods) for cycle ' + snapshot.cycle);
    } else {
      Logger.log('savePreviousCycleState_: no arrest carry this cycle (S.careJusticeDemand missing) — next cycle reads the newest older one');
    }
    // engine.404: the small-visit remainder, its own key.
    var visitCarry = compactCareVisitCarry_(S);
    if (visitCarry) {
      saveCarryForwardBlob_(ctx, 'PREV_VISIT_CARRY_JSON', JSON.stringify(visitCarry), snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved visit carry (' + Object.keys(visitCarry.hoods).length + ' hoods) for cycle ' + snapshot.cycle);
    } else {
      Logger.log('savePreviousCycleState_: no visit carry this cycle (S.careJusticeDemand missing) — next cycle reads the newest older one');
    }
    // engine.209: the franchise weight drifts on the week just played (results, tenure, fan
    // reach) and rides its OWN key (~2 franchises, ~120 chars). Phase 1 seeds S.franchiseWeight
    // from it; Phase 2 reads the week at that weight. Null = dials unusable, nothing saved.
    if (typeof driftFranchiseWeight_ === 'function') {
      var franchiseWeights = driftFranchiseWeight_(ctx, S);
      if (franchiseWeights) {
        var fwJson = JSON.stringify(franchiseWeights);
        saveCarryForwardBlob_(ctx, 'PREV_FRANCHISE_WEIGHT_JSON', fwJson, snapshot.cycle);
        Logger.log('savePreviousCycleState_: Saved franchise weights ' + fwJson + ' for cycle ' + snapshot.cycle);
      }
    }
    var cityDyn = compactCityDynamicsCarrier_(S);
    if (cityDyn) {
      var cityDynJson = JSON.stringify(cityDyn);
      saveCarryForwardBlob_(ctx, 'PREV_CITY_DYN_JSON', cityDynJson, snapshot.cycle);
      Logger.log('savePreviousCycleState_: Saved ' + cityDynJson.length + ' bytes of city dynamics carrier for cycle ' + snapshot.cycle);
    }
  } catch (e) {
    Logger.log('savePreviousCycleState_: Failed - ' + e.message);
    // infrastructure.22: the failure was Logger-only — a partial save left the next Cycle's memory short with no
    // row saying why. Still not rethrown: the Cycle's later phases run as before.
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase10-CycleState', e);
  }
}


/**
 * Compact neighborhoodDynamics to core metrics for next cycle's momentum blend.
 * Keeps sentiment, nightlife, retail, tourism per neighborhood.
 */

/**
 * engine.250 — the approval bus for the carry: {hood: {sentiment, communityEngagement}},
 * four decimals, hoods whose deltas both round to zero dropped. null when empty
 * so a quiet Cycle adds nothing to the blob.
 */
function compactApprovalNeighborhoodEffects_(bus) {
  if (!bus || typeof bus !== 'object') return null;
  var out = {}; var n = 0;
  for (var hood in bus) {
    if (!Object.prototype.hasOwnProperty.call(bus, hood)) continue;
    var e = bus[hood] || {};
    var s = Math.round((Number(e.sentiment) || 0) * 10000) / 10000;
    var c = Math.round((Number(e.communityEngagement) || 0) * 10000) / 10000;
    if (s === 0 && c === 0) continue;
    out[hood] = { sentiment: s, communityEngagement: c };
    n++;
  }
  return n ? out : null;
}

/**
 * engine.219: {hood: mood} to one decimal — the one number Phase 2 reads next
 * Cycle. Descriptor, ripple count, sectors and zone flags are recomputed by the
 * producer every Cycle and by the seed on load (describeHoodEconomy_).
 */
function compactNeighborhoodEconomies_(ne) {
  if (!ne) return null;
  var out = {};
  var n = 0;
  for (var hood in ne) {
    if (!ne.hasOwnProperty(hood) || !ne[hood]) continue;
    var mood = Number(ne[hood].mood);
    if (!isFinite(mood)) continue;
    out[hood] = Math.round(mood * 10) / 10;
    n++;
  }
  return n ? out : null;
}

/**
 * engine.228: this Cycle's activity observation, taken HERE (Phase 9) where the counts exist —
 * events, story seeds, media, crime spikes and world events are all written by Phases 3–8, so
 * the observation Phase 2 used to record was {0,0,0,0,0} every Cycle (bench C108 @41 carried
 * exactly that). Appended to the carried history (last 12, six numbers each, ~850 chars); Phase 2
 * reads the last entry as "last night" and the entries before it as the baseline. `media` has no
 * count writer anywhere (S.mediaCoverage / S.mediaCount) and stays 0 — recorded, not invented.
 */
function compactActivityObservations_(S) {
  if (!S) return null;
  var keys = ['cycle', 'events', 'storySeedCount', 'media', 'crime', 'shockCount'];
  // engine.193: `coverage` (the edition coverage score) rides the same history as the
  // business-drift baseline. Kept ABSENT on entries that predate it — a 0 would fake a
  // flat baseline and hand the first carried weeks a free lift.
  var cycle = Number(S.cycleId || S.cycle || 0);
  var worldEvents = S.worldEvents || [];
  var crime = S.crimeSpikes || S.crimeEvents || ((S.crimeMetrics && typeof compactCrimeSpikes_ === 'function') ? compactCrimeSpikes_(S.crimeMetrics) : []);
  var entry = {
    cycle: cycle,
    events: (typeof S.eventsGenerated === 'number') ? S.eventsGenerated : worldEvents.length,
    storySeedCount: (S.storySeeds || []).length,
    media: Number(S.mediaCoverage || S.mediaCount || 0),
    crime: Array.isArray(crime) ? crime.length : Number(crime || 0),
    shockCount: worldEvents.length,
    coverage: isFinite(Number(S.editionSentimentBoost)) ? Number(S.editionSentimentBoost) : 0
  };
  // engine.227: the media coverage score is the baseline for next Cycle's coverage level.
  // Absent when Phase 8 wrote none — never a fake 0.
  var covScore = S.mediaEffects ? Number(S.mediaEffects.coverageIntensityScore) : NaN;
  if (isFinite(covScore)) entry.coverageScore = covScore;
  // engine.214 Task 18b: the citywide seed weight Phase 2 READ this Cycle (last night's hood-less
  // seeds, summed by seedWeight_) is next Cycle's baseline for the citywide seed lift, and
  // seedHoodsActive (hoods with any seed weight) proves the per-hood path had input. Recorded only
  // when Phase 2 ran on carried seeds — a Cycle that had none yet would write a fake 0 into the
  // baseline and hand the next real week a free top tier.
  var ss = S.storySeedSignals;
  var seedMix = ss ? Number(ss.seedMix) : 0;
  if (ss && seedMix > 0 && isFinite(Number(ss.citywideWeighted))) {
    entry.citywideSeedWeight = Math.round(Number(ss.citywideWeighted) * 100) / 100;
    entry.seedMix = seedMix;   // engine.288: list identity — 1 engine list, 2 contract deck, 3 both; the baseline reads only entries of the same identity
    var active = 0;
    for (var hk in (ss.byHood || {})) { if (ss.byHood.hasOwnProperty(hk) && Number(ss.byHood[hk] && ss.byHood[hk].weighted) > 0) active++; }
    entry.seedHoodsActive = active;
  }
  var prior = (S.activityObservations && Array.isArray(S.activityObservations.history)) ? S.activityObservations.history : [];
  var out = [];
  for (var i = 0; i < prior.length; i++) {
    var h = prior[i];
    if (!h || Number(h.cycle) === cycle) continue;   // never two entries for one Cycle
    var o = {};
    for (var k = 0; k < keys.length; k++) { var v = Number(h[keys[k]]); o[keys[k]] = isFinite(v) ? v : 0; }
    if (h.coverage !== undefined && h.coverage !== null && isFinite(Number(h.coverage))) o.coverage = Number(h.coverage);
    if (h.coverageScore !== undefined && h.coverageScore !== null && isFinite(Number(h.coverageScore))) o.coverageScore = Number(h.coverageScore);
    if (h.citywideSeedWeight !== undefined && h.citywideSeedWeight !== null && isFinite(Number(h.citywideSeedWeight))) o.citywideSeedWeight = Number(h.citywideSeedWeight);   // engine.214 Task 18b
    if (h.seedHoodsActive !== undefined && h.seedHoodsActive !== null && isFinite(Number(h.seedHoodsActive))) o.seedHoodsActive = Number(h.seedHoodsActive);
    if (h.seedMix !== undefined && h.seedMix !== null && isFinite(Number(h.seedMix))) o.seedMix = Number(h.seedMix);   // engine.288
    out.push(o);
  }
  out.push(entry);
  return { history: out.slice(-12) };
}

/**
 * engine.214 Task 18a: this Cycle's story seeds, compacted for next Cycle's Phase 2 (applyCityDynamics_
 * reads `S.storySeedsCarried`). Phase 7 writes S.storySeeds AFTER Phase 2 ran, so without this carry
 * buildSeedSignals_ saw [] on every live fire: every per-hood seed weight 0, citywideWeighted 0, the
 * seed gates never fired. Per seed: n (neighborhood), d (domain), p (priority), t (seedType) — the four
 * inputs seedWeight_ reads; the Cycle's calendarContext once per blob. Cap 60 by priority (the live deck
 * runs 28–58); seeds without text are skipped as buildSeedSignals_ skips them. A Cycle with no seeds
 * saves an EMPTY blob with its own stamp (codex task18 review F4): a null here would leave last Cycle's
 * blob in place, and the loader would reopen a two-Cycle-old deck as "last night".
 */
function compactStorySeeds_(S) {
  // engine.395 Task 4 (grok §6): a chaos hit rides next Cycle's mood once — on the deck's carry (compactContractSeeds_,
  // as SAFETY when it is a bad hit) — so the engine list's copy of it ('chaos', the Tier-1 'chaos-cascade') stays off
  // this carry (the engine.332 coverage-reaction precedent). Every Tier-1 hit is a high-severity citizen hit, and every
  // such outcome records a ripple (chaosCarsEngine.js CHAOS_RIPPLE_OUTCOMES), so it has its deck row.
  var engineList = ((S && Array.isArray(S.storySeeds)) ? S.storySeeds : []).filter(function(sd) {
    return !(sd && (sd.seedType === 'chaos' || sd.seedType === 'chaos-cascade'));
  });
  return compactSeedList_(S, engineList, function(sd) {
    return { n: String(sd.neighborhood || ''), d: String(sd.domain || 'GENERAL'),
      p: isFinite(Number(sd.priority)) && Number(sd.priority) > 0 ? Number(sd.priority) : 1, t: String(sd.seedType || 'signal') };
  });
}

/**
 * engine.288 (builder 2026-10-10 evening: "Agree with you on the second option" — the mood gates read the
 * newsroom's hooded contract deck AS WELL AS the engine's own list). S.contractSeeds (Phase7-ContractSeeds →
 * Story_Seed_Deck) carries desk / domain / neighborhood / magnitude / seedClass, not priority or seedType, so
 * each row is mapped onto the engine list's OWN live levels, not a new rate: seedClass `major` → priority 3
 * (the engine list's top level on the bench, C111–C113: 1 ×11–16, 2 ×16–17, 3 ×2–3), `texture` → 2 (the
 * engine's own texture seeds sit at 2); seedType `contract-major` / `contract-texture` (no type multiplier);
 * domain ECONOMIC → BUSINESS (the deck's business desk is the gate's BUSINESS domain), the rest as written.
 * `Citywide` / `CITYWIDE` / a council district stay as written and fall to the citywide term in Phase 2.
 */
function compactContractSeeds_(S) {
  // engine.332 (codex review F1): a coverage-reaction row stays off this carry. Its cause already rides the engine
  // list's S202 seed (applyStorySeeds_ → compactStorySeeds_), so carrying the deck row too would count one rating
  // twice in next Cycle's seed gates — and a seed's weight is unsigned, so a grim rating would add lift.
  var deck = ((S && Array.isArray(S.contractSeeds)) ? S.contractSeeds : []).filter(function(sd) {
    return !(sd && sd.causeType === 'coverage-reaction');
  });
  return compactSeedList_(S, deck, function(sd) {
    var cls = String(sd.seedClass || 'texture').toLowerCase();
    var dom = String(sd.domain || 'GENERAL').toUpperCase();
    // engine.395 (builder 2026-12-10, "Bad hits still drag"): a bad chaos hit moves the block's mood as SAFETY
    // whatever desk writes it; a good one (the ship's surge, the block party) under its own desk's domain
    if (sd.causeType === 'chaos-event' && sd.moodNegative) dom = 'SAFETY';
    if (dom === 'ECONOMIC') dom = 'BUSINESS';
    return { n: String(sd.neighborhood || ''), d: dom, p: cls === 'major' ? 3 : 2, t: 'contract-' + (cls === 'major' ? 'major' : 'texture'),
      m: isFinite(Number(sd.magnitude)) ? Math.round(Number(sd.magnitude) * 100) / 100 : 0 };
  });
}

/** Shared compactor for the two seed carries (engine.214 Task 18a / engine.288): text-bearing rows only, mapped, sorted by priority, cap 60. */
function compactSeedList_(S, seeds, mapRow) {
  var out = [];
  for (var i = 0; i < seeds.length; i++) {
    var sd = seeds[i];
    if (!sd || typeof sd !== 'object' || !(sd.text || sd.what)) continue;   // the engine list carries `text`, the contract deck `what`
    out.push(mapRow(sd));
  }
  // agy 2026-10-19 F2: the calendar is the Cycle's, not a seed's. makeSeed's calendarContext carries no
  // holidayPriority and the contract deck carries no calendar at all, so seedCalendarBoost_'s holiday
  // branches could never fire on a carried seed. Read once from S (advanceSimulationCalendar, applySportsSeason).
  var cc = out.length ? {
    holiday: String(S.holiday || ''),
    holidayPriority: String(S.holidayPriority || ''),
    isFirstFriday: !!S.isFirstFriday,
    isCreationDay: !!S.isCreationDay,
    sportsSeason: String(S.sportsSeason || '')
  } : null;
  out.sort(function(a, b) { return b.p - a.p; });
  if (out.length > 60) out = out.slice(0, 60);
  return { cycle: Number(S.cycleId || S.cycle || 0), count: seeds.length, calendarContext: cc, seeds: out };
}

function compactNeighborhoodDynamics_(nd) {
  if (!nd) return null;
  var compact = {};
  for (var hood in nd) {
    if (!nd.hasOwnProperty(hood)) continue;
    var n = nd[hood];
    if (!n) continue;
    compact[hood] = {
      sentiment: n.sentiment || 0,
      nightlife: n.nightlife || 1,
      retail: n.retail || 1,
      tourism: n.tourism || 1,
      publicSpaces: n.publicSpaces || 1,
      communityEngagement: n.communityEngagement || 1
    };
  }
  return compact;
}


/**
 * ============================================================================
 * v1.5 (engine.45 T2): RIPPLE COMPACTORS
 * ============================================================================
 *
 * Bounded accumulators — active-only, strongest-first, hard caps — so the
 * PropertiesService payload stays well under the 9KB per-property limit
 * (pre-T2 snapshot ~400-800 bytes; worst case with both caps hit ~5KB).
 * Explicit field copy also strips transient flags (_ledgered, _carryLedgered)
 * so per-cycle ledger dedup guards reset naturally at the boundary.
 */

var SNAPSHOT_ECON_RIPPLE_CAP = 12;
var SNAPSHOT_INIT_RIPPLE_CAP = 12;

/**
 * engine.45 T3b: compact this cycle's crime increase-shifts for carry-forward.
 * Next cycle's applyCityDynamics_ derives both consumer shapes from this one
 * list: crimeSpikes (array → citywide rolling-average count) and
 * crimeByNeighborhood (per-hood counts → cluster ripple thresholds 1/2/3).
 * responseTime shifts and decreases are not spikes — excluded. Capped at 12
 * (bounded accumulator; snapshot shares the 9KB PropertiesService limit).
 */
function compactCrimeSpikes_(crimeMetrics) {
  var shifts = (crimeMetrics && Array.isArray(crimeMetrics.shifts)) ? crimeMetrics.shifts : [];
  var out = [];
  for (var i = 0; i < shifts.length; i++) {
    var s = shifts[i];
    if (!s || s.direction !== 'increase') continue;
    if (s.metric !== 'propertyCrime' && s.metric !== 'violentCrime') continue;
    out.push({
      neighborhood: s.neighborhood,
      metric: s.metric,
      magnitude: s.magnitude,
      newValue: s.newValue
    });
  }
  out.sort(function(a, b) { return (b.magnitude || 0) - (a.magnitude || 0); });
  if (out.length > 12) {
    if (typeof Logger !== 'undefined') {
      Logger.log('compactCrimeSpikes_: capped ' + out.length + ' → 12 (weakest dropped)');
    }
    out = out.slice(0, 12);
  }
  if (out.length && typeof Logger !== 'undefined') {
    Logger.log('compactCrimeSpikes_: carrying ' + out.length + ' crime spike(s) to next cycle');
  }
  return out;
}

/**
 * engine.301 F1: the carried crime-wave list. A hood is on it when this Cycle's
 * carried spikes (compactCrimeSpikes_, post-cap) name it and its Phase-2 ladder
 * level — last Cycle's counted rises, published as S.crimeByNeighborhood — is
 * at least 1: a rise in back-to-back Cycles. Sorted, unique; at most 22 names.
 */
function compactCrimeWaveHoods_(spikes, levelByHood) {
  if (!Array.isArray(spikes) || !levelByHood || typeof levelByHood !== 'object') return [];
  var out = [];
  for (var i = 0; i < spikes.length; i++) {
    var hood = spikes[i] && spikes[i].neighborhood;
    if (hood && Number(levelByHood[hood]) >= 1 && out.indexOf(hood) === -1) out.push(hood);
  }
  out.sort();
  if (out.length && typeof Logger !== 'undefined') {
    Logger.log('compactCrimeWaveHoods_: ' + out.join(', ') + ' rose two Cycles running');
  }
  return out;
}

/**
 * Trim active economic ripples for carry-forward. Keeps every field the
 * next-cycle consumers read: processActiveRipples_ (startCycle/endCycle/impact/
 * currentStrength), calculateNeighborhoodEconomies_ (neighborhoods/
 * primaryNeighborhood/currentStrength), applyMigrationDrift (impact sign),
 * createRipple_ dedup (id), T1 ledger loop (id/source/sectors).
 */
function compactEconomicRipples_(ripples, cycle) {
  if (!Array.isArray(ripples)) return [];
  var active = [];
  for (var i = 0; i < ripples.length; i++) {
    var r = ripples[i];
    if (!r || typeof r.endCycle !== 'number') continue;
    if (r.endCycle <= cycle) continue;
    active.push(r);
  }
  active.sort(function(a, b) {
    return Math.abs(b.currentStrength || 0) - Math.abs(a.currentStrength || 0);
  });
  if (active.length > SNAPSHOT_ECON_RIPPLE_CAP) {
    if (typeof Logger !== 'undefined') {
      Logger.log('compactEconomicRipples_: capped ' + active.length + ' → ' +
        SNAPSHOT_ECON_RIPPLE_CAP + ' (weakest dropped)');
    }
    active = active.slice(0, SNAPSHOT_ECON_RIPPLE_CAP);
  }
  var out = [];
  for (var j = 0; j < active.length; j++) {
    var a = active[j];
    out.push({
      id: a.id,
      type: a.type,
      impact: a.impact,
      sectors: a.sectors || [],
      neighborhoods: a.neighborhoods || [],
      primaryNeighborhood: a.primaryNeighborhood || '',
      startCycle: a.startCycle,
      endCycle: a.endCycle,
      currentStrength: a.currentStrength,
      source: String(a.source || 'System').slice(0, 80),
      // T4 (research.24, S313): business-threaded ripples keep their scope
      // across the cycle boundary — carryover ledger rows stay business-scoped.
      bizId: a.bizId || '',
      bizName: a.bizName || ''
    });
  }
  return out;
}

/**
 * Trim active initiative ripples for carry-forward. Keeps every field
 * applyActiveInitiativeRipples_ reads (status/startCycle/endCycle/duration/
 * effects/initiativeName/rippleType/affectedNeighborhoods) plus direction/
 * strength for carryover ledger magnitude.
 */
function compactInitiativeRipples_(ripples, cycle) {
  if (!Array.isArray(ripples)) return [];
  var active = [];
  for (var i = 0; i < ripples.length; i++) {
    var r = ripples[i];
    if (!r || typeof r.endCycle !== 'number') continue;
    if (r.endCycle <= cycle) continue;
    if (r.status === 'expired' || r.status === 'completed') continue;
    active.push(r);
  }
  active.sort(function(a, b) {
    return Math.abs(b.strength || 0) - Math.abs(a.strength || 0);
  });
  if (active.length > SNAPSHOT_INIT_RIPPLE_CAP) {
    if (typeof Logger !== 'undefined') {
      Logger.log('compactInitiativeRipples_: capped ' + active.length + ' → ' +
        SNAPSHOT_INIT_RIPPLE_CAP + ' (weakest dropped)');
    }
    active = active.slice(0, SNAPSHOT_INIT_RIPPLE_CAP);
  }
  var out = [];
  for (var j = 0; j < active.length; j++) {
    var a = active[j];
    out.push({
      initiativeName: a.initiativeName,
      rippleType: a.rippleType,
      direction: a.direction,
      strength: a.strength,
      effects: a.effects || {},
      affectedNeighborhoods: a.affectedNeighborhoods || [],
      startCycle: a.startCycle,
      duration: a.duration,
      endCycle: a.endCycle,
      status: 'active'
    });
  }
  return out;
}

// Dual-use module guard for the Node round-trip test (claspignored *.test.js).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    finalizeCycleState_: finalizeCycleState_,
    compactStorySeeds_: compactStorySeeds_, compactContractSeeds_: compactContractSeeds_, // engine.395
    snapshotEveningForCarryForward_: snapshotEveningForCarryForward_,
    eveningCarryPlaces_: eveningCarryPlaces_,
    eveningCarryEventTags_: eveningCarryEventTags_,
    eveningClubNight_: eveningClubNight_,
    compactEconomicRipples_: compactEconomicRipples_,
    compactInitiativeRipples_: compactInitiativeRipples_,
    compactCrimeSpikes_: compactCrimeSpikes_,
    compactCrimeWaveHoods_: compactCrimeWaveHoods_,
    compactWeatherTracking_: compactWeatherTracking_,
    compactFrontTracking_: compactFrontTracking_,
    compactCrisisArcs_: compactCrisisArcs_,
    compactHospitalEvents_: compactHospitalEvents_,
    compactApprovalNeighborhoodEffects_: compactApprovalNeighborhoodEffects_,
    SNAPSHOT_ECON_RIPPLE_CAP: SNAPSHOT_ECON_RIPPLE_CAP,
    SNAPSHOT_INIT_RIPPLE_CAP: SNAPSHOT_INIT_RIPPLE_CAP
  };
}


/**
 * ============================================================================
 * FINALIZE CYCLE STATE REFERENCE
 * ============================================================================
 *
 * SNAPSHOT FIELDS:
 *
 * Core:
 * - cycle: Current cycle ID
 * - events: Number of events generated
 * - chaosCount: Total world events
 *
 * Dynamics:
 * - sentiment: City sentiment (-1 to 1)
 * - econMood: Economic mood (0-100)
 * - civicLoad: "stable", "minor-variance", "load-strain"
 * - civicLoadScore: Numeric score
 *
 * Pattern/Shock:
 * - pattern: "none", "micro-event-wave", "strain-trend", etc.
 * - shockFlag: "none", "shock-flag", "shock-fading", "shock-chronic"
 * - shockStartCycle: When shock began (0 if none)
 *
 * Weather:
 * - weatherType: "clear", "rain", "storm", etc.
 * - weatherImpact: 1.0 = normal, >1.3 = significant
 *
 * Cycle Weight:
 * - cycleWeight: "low-signal", "medium-signal", "high-signal"
 * - cycleWeightScore: Numeric score
 *
 * Recovery:
 * - recoveryLevel: "none", "mild", "moderate", "heavy"
 * - overloadScore: Numeric overload score
 * - activeCooldowns: String summary of active domain cooldowns
 *
 * Calendar:
 * - holiday: Holiday name or "none"
 * - holidayPriority: "major", "oakland", "cultural", "minor", "none"
 * - isFirstFriday: Boolean
 * - isCreationDay: Boolean
 * - sportsSeason: "off-season", "late-season", "playoffs", "championship"
 * - season: "Spring", "Summer", "Fall", "Winter"
 *
 * OUTPUTS:
 * - S.previousCycleState: Read by next cycle's analyzers
 * - S.cycleFinalState: Debug snapshot (doesn't conflict with ShockMonitor)
 * - S.cycleFinalizedAt: Timestamp
 *
 * ============================================================================
 */
