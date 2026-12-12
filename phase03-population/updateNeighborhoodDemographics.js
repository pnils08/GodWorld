/**
 * ============================================================================
 * updateNeighborhoodDemographics_ v1.5-p133
 * ============================================================================
 *
 * Tier 3.2 Implementation: Phase 3 (Population) demographics integration.
 *
 * v1.5-p133 (pipeline.133, ruled 2026-12-12): the table counts everyone who
 * lives in each hood. After the hood loop, tieHoodTableToCity_ multiplies every
 * hood's Students / Adults / Seniors / Unemployed / Sick by k = city ÷ table, so
 * Σ hood people = round(S.worldPopulation.totalPopulation) exactly every Cycle
 * (k ≈ 9.2 the first Cycle, ≈ 1.002 after). The shift check's snapshot takes
 * the same k, so a restatement is not read as a hood growing.
 *
 * v1.4-e135 (engine.135): hood Unemployed is an adults-normalized ENVELOPE of the
 * city rate, pointed by the authored hood profile (Neighborhood_Map IncomeTier /
 * BoomIndex / MedianIncome) and tracked employer depth (S.hoodEmployerDepth).
 * v1.3-e133 (engine.133): hood Sick is a population-normalized ENVELOPE of the
 * city rate — structural weight (age mix × NoiseIndex × MedianIncome, the hood's
 * own canon) × same-cycle causes, Σ hood sick = cityRate × Σ pop; relief after
 * normalization; storm joins heat/flood. Plan docs/plans/2026-08-29-city-health-system.md D3.
 *
 * v1.2-W2a (engine.102): migration divisor is the live ND hood count with
 * Σ inflowMod normalization — Σ hood migration deltas ≈ city migration.
 *
 * Updates Neighborhood_Demographics based on:
 * - Migration (the city's, scaled to the table's share; the tie restores the total)
 * - Status changes (employment, illness)
 * - Calendar events (holidays affect demographic movement)
 * - The tie to World_Population (births, deaths and migration reach the hoods
 *   through it; the per-hood ±1 aging / birth / death dice are texture)
 *
 * Runs as part of Phase 3 after applyDemographicDrift_.
 *
 * ============================================================================
 */

function updateNeighborhoodDemographics_(ctx) {
  var rng = safeRand_(ctx);

  // Defensive guard
  if (!ctx || !ctx.ss) return;
  if (!ctx.summary) ctx.summary = {};

  var ss = ctx.ss;
  var S = ctx.summary;
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;

  // Get current demographics
  var demographics = getNeighborhoodDemographics_(ss);

  // Check if we need to seed initial data
  var needsSeed = true;
  for (var hood in demographics) {
    if (demographics.hasOwnProperty(hood)) {
      needsSeed = false;
      break;
    }
  }

  if (needsSeed) {
    Logger.log('updateNeighborhoodDemographics_: No demographics found, seeding from ledger');
    demographics = seedNeighborhoodDemographicsFromLedger_(ss, cycle, simYearOf_(ctx, cycle)); // engine.164
  }

  // Store previous demographics for shift calculation
  var previousDemographics = {};
  for (var hood in demographics) {
    if (demographics.hasOwnProperty(hood)) {
      previousDemographics[hood] = {
        students: demographics[hood].students,
        adults: demographics[hood].adults,
        seniors: demographics[hood].seniors,
        unemployed: demographics[hood].unemployed,
        sick: demographics[hood].sick
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var demographicDrift = S.demographicDrift || {};
  var driftFactors = S.demographicDriftFactors || [];
  // engine.102 W2b — fallbacks read World_Config; missing keys are LOUD. The
  // README sweep cited only the employment site, but the illness twin on the
  // next line is the same free-number class (acceptance criterion 2).
  var illnessFallbackRate = Number(ctx.config && ctx.config.illnessFallbackRate);
  if (isNaN(illnessFallbackRate)) {
    illnessFallbackRate = 0.05;
    pushMissingConfigWarning_(ctx, 'illnessFallbackRate', 0.05);
  }
  var employmentFallbackRate = Number(ctx.config && ctx.config.employmentFallbackRate);
  if (isNaN(employmentFallbackRate)) {
    employmentFallbackRate = 0.91;
    pushMissingConfigWarning_(ctx, 'employmentFallbackRate', 0.91);
  }
  var migration = (typeof demographicDrift === 'object') ? (demographicDrift.migration || 0) : demographicDrift;
  var illnessRate = (typeof demographicDrift === 'object') ? (demographicDrift.illnessRate || illnessFallbackRate) : illnessFallbackRate;
  var employmentRate = (typeof demographicDrift === 'object') ? (demographicDrift.employmentRate || employmentFallbackRate) : employmentFallbackRate;

  var holiday = S.holiday || 'none';
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;
  var sportsSeason = (S.sportsAtmosphereEnabled === true) ? (S.sportsSeason || 'off-season') : ''; // S302 gate

  // ═══════════════════════════════════════════════════════════════════════════
  // APPLY DRIFT TO NEIGHBORHOODS
  // ═══════════════════════════════════════════════════════════════════════════

  // Determine neighborhood-specific modifiers based on calendar context
  var neighborhoodModifiers = buildNeighborhoodDemographicModifiers_(holiday, isFirstFriday, isCreationDay, sportsSeason);

  // W2a (engine.102): pre-compute live hood count and total inflowMod for
  // migration normalization. The loaded demographics object is the canonical
  // hood set — this function writes the ND layer, so it counts ND hoods.
  var liveHoodNames = [];
  var inflowModSum = 0;
  for (var hName in demographics) {
    if (!demographics.hasOwnProperty(hName)) continue;
    liveHoodNames.push(hName);
    var hModifier = neighborhoodModifiers[hName] || { inflowMod: 1, outflowMod: 1 };
    inflowModSum += Number(hModifier.inflowMod) || 0;
  }
  var liveHoodCount = liveHoodNames.length;
  // engine.249 (2026-09-20, items 1 and 3; size half of item 2): the applied
  // migration is the city's scaled by table ÷ city, recomputed each cycle; each
  // hood's share is its own size × inflowMod; people arrive and leave in the
  // hood's own age mix. The flow-signed split rides last Cycle's tracked
  // relocations (relocationTransfer249_ below, 2026-09-28).
  // pipeline.133 (2026-12-12): the table counts every resident, so table ÷ city
  // reads ≈ 1 once the tie below has run a Cycle (≈ 0.11 before the first tie).
  // The scaling stays: this week's migration decides which hoods gain, and the
  // tie after the hood loop sets the total to the city's.
  var tableSum249 = 0, sizeWeightSum249 = 0;
  for (var h249 = 0; h249 < liveHoodNames.length; h249++) {
    var d249 = demographics[liveHoodNames[h249]];
    var pop249 = (Number(d249.students) || 0) + (Number(d249.adults) || 0) + (Number(d249.seniors) || 0);
    tableSum249 += pop249;
    var mod249 = neighborhoodModifiers[liveHoodNames[h249]] || { inflowMod: 1 };
    sizeWeightSum249 += pop249 * (Number(mod249.inflowMod) || 0);
  }
  var cityPop249 = Number(S.worldPopulation && S.worldPopulation.totalPopulation);
  if (!(cityPop249 > 0)) throw new Error('updateNeighborhoodDemographics_: S.worldPopulation.totalPopulation missing or not positive — cannot scale migration or tie the hood table to the city (engine.249, pipeline.133)');
  var appliedMigration249 = migration * (tableSum249 / cityPop249);
  // engine.249 flow half (builder 2026-09-28, sign-only): last Cycle's tracked
  // relocations point this Cycle's transfer between hoods. Bounded by each hood's
  // own share of city migration; conserves the table total.
  var shareWeights249 = {};
  for (var sw = 0; sw < liveHoodNames.length; sw++) {
    var dsw = demographics[liveHoodNames[sw]];
    var psw = (Number(dsw.students) || 0) + (Number(dsw.adults) || 0) + (Number(dsw.seniors) || 0);
    var msw = neighborhoodModifiers[liveHoodNames[sw]] || { inflowMod: 1 };
    shareWeights249[liveHoodNames[sw]] = sizeWeightSum249 > 0 ? psw * (Number(msw.inflowMod) || 0) / sizeWeightSum249 : 0;
  }
  var transfer249 = relocationTransfer249_(S.previousRelocationFlow, appliedMigration249, shareWeights249);
  Logger.log('updateNeighborhoodDemographics_: city migration ' + migration + ' → table ' +
             Math.round(appliedMigration249) + ' (table ' + tableSum249 + ' / city ' + cityPop249 + ')');
  if (liveHoodCount === 0) {
    Logger.log('updateNeighborhoodDemographics_: no live neighborhoods, defaulting to 1');
    liveHoodCount = 1;
  }
  if (inflowModSum === 0) {
    Logger.log('updateNeighborhoodDemographics_: inflowModSum is zero, defaulting to live hood count');
    inflowModSum = liveHoodCount;
  }
  Logger.log('updateNeighborhoodDemographics_: liveHoodCount=' + liveHoodCount +
             ' inflowModSum=' + inflowModSum + ' | Cycle ' + cycle);

  // engine.133 D3 — the city rate is an ENVELOPE the hoods fill unevenly, not
  // a constant copied 22 times. Pre-pass: every hood's illness weight (its own
  // canon data × this cycle's real causes), then the population-weighted mean
  // so Σ hood expectedSick = cityRate × Σ pop exactly (modulo rounding) — the
  // same normalization W2a gave migration above. Plan D3.
  var illnessWeights = buildHoodIllnessWeights_(ctx, S, demographics);
  // engine.135 B2 — same shape for unemployment: the city rate is an envelope
  // the hoods fill unevenly, pointed by the authored canon profile (income
  // tier, boom exposure) and the tracked employer depth. Σ hood unemployed =
  // (1 − cityRate) × Σ adults exactly (modulo rounding).
  var employmentWeights = buildHoodEmploymentWeights_(ctx, S, demographics);

  // Apply changes to each neighborhood
  for (var neighborhood in demographics) {
    if (!demographics.hasOwnProperty(neighborhood)) continue;

    var demo = demographics[neighborhood];
    var modifier = neighborhoodModifiers[neighborhood] || { inflowMod: 1, outflowMod: 1 };

    var totalPop = demo.students + demo.adults + demo.seniors;
    if (totalPop === 0) totalPop = 100; // Avoid division by zero

    // ─────────────────────────────────────────────────────────────────────────
    // MIGRATION EFFECTS
    // ─────────────────────────────────────────────────────────────────────────
    // W2a (engine.102): divisor was a constant 17 from the 17-hood era — live
    // ND has 21 hoods, so the hood layer over-allocated ~1.24x before holiday
    // mods. Divisor is now the live hood count, normalized by Σ inflowMod so
    // Σ hood deltas ≈ city migration (exact modulo rounding); with all mods at
    // 1.0 this collapses to migration / liveHoodCount, and holiday mods
    // self-temper the denominator.
    var hoodPop249 = demo.students + demo.adults + demo.seniors;
    var neighborhoodMigration = sizeWeightSum249 > 0 ? Math.round(
      appliedMigration249 * (hoodPop249 * (Number(modifier.inflowMod) || 0)) / sizeWeightSum249
    ) : 0;
    var mixS = hoodPop249 > 0 ? demo.students / hoodPop249 : 0.15;
    var mixA = hoodPop249 > 0 ? demo.adults / hoodPop249 : 0.70;
    var mixSr = hoodPop249 > 0 ? demo.seniors / hoodPop249 : 0.15;

    if (neighborhoodMigration > 0) {
      // Inflow: arrivals take the hood's own age mix (engine.249 item 3)
      demo.students += Math.round(neighborhoodMigration * mixS);
      demo.adults += Math.round(neighborhoodMigration * mixA);
      demo.seniors += Math.round(neighborhoodMigration * mixSr);
    } else if (neighborhoodMigration < 0) {
      // Outflow: leavers in the same mix, with the calendar outflow modifier
      var outflow = Math.abs(neighborhoodMigration) * modifier.outflowMod;
      demo.students = Math.max(0, demo.students - Math.round(outflow * mixS));
      demo.adults = Math.max(0, demo.adults - Math.round(outflow * mixA));
      demo.seniors = Math.max(0, demo.seniors - Math.round(outflow * mixSr));
    }
    // engine.249 flow half: the between-hood transfer, in the hood's own age mix, no
    // calendar modifier (it is people moving within the table, not arriving/leaving).
    var t249 = Math.round(transfer249[neighborhood] || 0);
    if (t249 > 0) {
      demo.students += Math.round(t249 * mixS);
      demo.adults += Math.round(t249 * mixA);
      demo.seniors += Math.round(t249 * mixSr);
    } else if (t249 < 0) {
      demo.students = Math.max(0, demo.students - Math.round(-t249 * mixS));
      demo.adults = Math.max(0, demo.adults - Math.round(-t249 * mixA));
      demo.seniors = Math.max(0, demo.seniors - Math.round(-t249 * mixSr));
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ILLNESS EFFECTS
    // ─────────────────────────────────────────────────────────────────────────
    // engine.71 CR-1 (S327) made the per-hood number come from REAL same-cycle
    // causes (heat wave, flood, chronic QoL) instead of a flat smear. engine.132
    // wired a delivering health initiative in as relief. engine.133 D3 finishes
    // the shape: the hood's share of the city rate is its structural weight
    // (age mix, density, income — its own canon data) × those same-cycle
    // causes, normalized across the loaded hood set so the hoods SUM to the
    // city envelope and never copy it. Relief applies AFTER normalization — a
    // clinic pulls its hood under its share and the aggregate sits under the
    // envelope; it does not push its patients onto the next hood over.
    var wRec = illnessWeights.byHood[neighborhood] || { weight: 1, structural: 1, event: 1 };
    var envelopeShare = wRec.weight / illnessWeights.mean;
    var expectedSick = totalPop * illnessRate * envelopeShare;

    var healthRelief71 = S.initiativeHealthRelief && S.initiativeHealthRelief[neighborhood];
    if (healthRelief71) {
      var reliefCoef133 = cfgNum_(ctx, ctx.config, 'illnessInitiativeRelief', 0.25) * healthRelief71;
      expectedSick = expectedSick * Math.max(0, 1 - reliefCoef133);
    }
    expectedSick = Math.round(expectedSick);
    var sickDelta = expectedSick - demo.sick;

    // engine.132 — converge on a STORY timescale, not a geological one.
    //
    // This was a flat +/-3 per cycle. Correct as a no-wild-swings guard, fatal as
    // a rate: Temescal sits 137 sick below its own population-scaled target, so
    // at 3/cycle the number needed ~46 cycles to arrive. Nothing in this project
    // survives 46 cycles — the crons read the last couple of cycles at each wake,
    // so a change that slow is invisible to every consumer and produces no story
    // at any point along the way. It is also why the largest hoods all sat at an
    // identical ~104: the residue of the pre-CR-1 flat writer, still crawling.
    //
    // Now a fraction of the remaining gap per cycle, so a real event resolves in
    // about 4-5 cycles and a citizen can live it. The old 3 becomes the FLOOR so
    // small gaps still close and the anti-swing intent survives.
    var convergeRate = cfgNum_(ctx, ctx.config, 'illnessConvergenceRate', 0.25);
    var maxStep = Math.max(3, Math.ceil(Math.abs(sickDelta) * convergeRate));
    if (Math.abs(sickDelta) > maxStep) {
      sickDelta = sickDelta > 0 ? maxStep : -maxStep;
    }
    demo.sick = Math.max(0, demo.sick + sickDelta);

    // ─────────────────────────────────────────────────────────────────────────
    // UNEMPLOYMENT EFFECTS
    // ─────────────────────────────────────────────────────────────────────────
    // Apply employment rate to working-age population
    // engine.135 B2 — envelope share, never a flat copy (was adults × rate ± 3,
    // 21 identical numbers, the pre-engine.133 illness shape).
    var workingPop = demo.adults;
    var unemploymentRate = 1 - employmentRate;
    var wEmp = employmentWeights.byHood[neighborhood] || { weight: 1, structural: 1, event: 1 };
    var expectedUnemployed = Math.round(workingPop * unemploymentRate * (wEmp.weight / employmentWeights.mean));
    var unemployedDelta = expectedUnemployed - demo.unemployed;

    // Converge on the engine.132/133 timescale: a fraction of the gap per
    // cycle, floor 3, so a hood 100 off its target moves in ~10 cycles.
    var convergeRate135 = cfgNum_(ctx, ctx.config, 'employmentConvergenceRate', 0.25);
    var maxStep135 = Math.max(3, Math.ceil(Math.abs(unemployedDelta) * convergeRate135));
    if (Math.abs(unemployedDelta) > maxStep135) {
      unemployedDelta = unemployedDelta > 0 ? maxStep135 : -maxStep135;
    }
    demo.unemployed = Math.max(0, demo.unemployed + unemployedDelta);

    // ─────────────────────────────────────────────────────────────────────────
    // NATURAL POPULATION CHANGES
    // ─────────────────────────────────────────────────────────────────────────
    // Small natural aging/transitions each cycle

    // Students aging into adults (very slow)
    if (demo.students > 10 && rng() < 0.1) {
      demo.students--;
      demo.adults++;
    }

    // Adults aging into seniors (very slow)
    if (demo.adults > 10 && rng() < 0.05) {
      demo.adults--;
      demo.seniors++;
    }

    // Senior mortality (very rare)
    if (demo.seniors > 10 && rng() < 0.02) {
      demo.seniors--;
    }

    // Birth rate (very rare, adds to students)
    if (demo.adults > 20 && rng() < 0.03) {
      demo.students++;
    }

    // Store updated demographics
    demographics[neighborhood] = demo;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TIE THE TABLE TO THE CITY (pipeline.133)
  // ═══════════════════════════════════════════════════════════════════════════
  // Before the schools step and the write, so the sheet, S.neighborhoodDemographics
  // and the shift check all carry city-size counts; the snapshot taken at the top
  // takes the same k so calculateDemographicShifts_ compares like with like.
  var tie133 = tieHoodTableToCity_(demographics, previousDemographics, cityPop249);
  Logger.log('updateNeighborhoodDemographics_ v1.5-p133: tie table ' + tie133.tableBefore +
             ' → city ' + tie133.tableAfter + ' (k ' + Math.round(tie133.k * 10000) / 10000 + ')');

  // ═══════════════════════════════════════════════════════════════════════════
  // WRITE UPDATES
  // ═══════════════════════════════════════════════════════════════════════════
  postPublicSchools_(ctx, demographics, cycle);     // engine.396 — on a school quarter the city pays and sets Funding, before the drift reads it
  driftNeighborhoodEducation_(ctx, demographics);   // engine.192 — the school table breathes before the write
  batchUpdateNeighborhoodDemographics_(ss, demographics, cycle);

  // ═══════════════════════════════════════════════════════════════════════════
  // CALCULATE SHIFTS FOR STORY SIGNALS
  // ═══════════════════════════════════════════════════════════════════════════
  var demographicShifts = calculateDemographicShifts_(previousDemographics, demographics);

  // ═══════════════════════════════════════════════════════════════════════════
  // SUMMARY OUTPUT
  // ═══════════════════════════════════════════════════════════════════════════
  S.neighborhoodDemographics = demographics;
  // engine.134 Task 7 (S423): S.neighborhoodIllnessWeights / S.neighborhoodEmploymentWeights
  // were published here "for audit + story consumers" (engine.133 / engine.135) and
  // never read by anything — ctxMap: ORPHANED WRITE on both. The weights still
  // drive the envelopes above; the ctx publication is gone, not the mechanism.
  S.demographicShifts = demographicShifts;
  S.demographicShiftsCount = demographicShifts.length;

  // Log significant shifts
  var significantShifts = demographicShifts.filter(function(s) {
    return s.percentage && s.percentage >= 8;
  });

  if (significantShifts.length > 0) {
    Logger.log('updateNeighborhoodDemographics_: ' + significantShifts.length + ' significant shifts detected');
    for (var i = 0; i < significantShifts.length; i++) {
      Logger.log('  - ' + significantShifts[i].description);
    }
  }

  ctx.summary = S;
  Logger.log('updateNeighborhoodDemographics_ v1.5-p133: Updated ' + Object.keys(demographics).length + ' neighborhoods | Cycle ' + cycle);
}


/**
 * tieHoodTableToCity_ — pipeline.133 (2026-12-12): a hood's people, sick and
 * unemployed count everyone who lives there, so the table adds up to the city.
 *
 * demographics: { hood: { students, adults, seniors, unemployed, sick, … } },
 *   changed in place.
 * previous: the same five fields per hood (the shift check's snapshot), changed
 *   in place by the same k with plain rounding.
 * cityPopulation: S.worldPopulation.totalPopulation.
 *
 * k = city ÷ Σ(students + adults + seniors). Every hood's five counts × k. The
 * three people columns are settled across the whole table by largest remainder
 * (floor every cell, then +1 to the largest fractions, ties in table order then
 * students / adults / seniors), so Σ people = round(city) exactly. Sick and
 * Unemployed round on their own, then Sick ≤ the hood's people and Unemployed ≤
 * its adults. Other fields on a hood row are left as they are.
 *
 * Throws on a city figure that is not a positive number, or a table with no
 * people. Returns { k, tableBefore, tableAfter }.
 */
function tieHoodTableToCity_(demographics, previous, cityPopulation) {
  var city = Number(cityPopulation);
  if (!(city > 0) || !isFinite(city)) {
    throw new Error('tieHoodTableToCity_: city population "' + cityPopulation + '" is not a positive number — cannot tie the hood table to the city (pipeline.133)');
  }
  var COLS = ['students', 'adults', 'seniors'];
  var hoods = [];
  var tableBefore = 0;
  for (var h in demographics) {
    if (!demographics.hasOwnProperty(h)) continue;
    hoods.push(h);
    // A count that is not a finite number >= 0 is an upstream defect — said out loud, never written as 0.
    var FIVE0 = ['students', 'adults', 'seniors', 'unemployed', 'sick'];
    for (var q = 0; q < FIVE0.length; q++) {
      var v0 = demographics[h][FIVE0[q]];
      if (typeof v0 !== 'number' || !isFinite(v0) || v0 < 0) {
        throw new Error('tieHoodTableToCity_: ' + h + ' ' + FIVE0[q] + ' is "' + v0 + '" — not a count (pipeline.133)');
      }
    }
    for (var c0 = 0; c0 < COLS.length; c0++) tableBefore += demographics[h][COLS[c0]];
  }
  if (!(tableBefore > 0)) {
    throw new Error('tieHoodTableToCity_: the hood table holds no people (' + hoods.length + ' hoods) — cannot tie it to the city (pipeline.133)');
  }
  var k = city / tableBefore;
  var target = Math.round(city);

  // People: floor every cell, then hand the remainder to the largest fractions.
  var cells = [];
  var floorSum = 0;
  for (var i = 0; i < hoods.length; i++) {
    for (var c = 0; c < COLS.length; c++) {
      var exact = demographics[hoods[i]][COLS[c]] * k;
      var fl = Math.floor(exact);
      cells.push({ hood: hoods[i], col: COLS[c], value: fl, frac: exact - fl, order: cells.length });
      floorSum += fl;
    }
  }
  var remainder = target - floorSum;
  if (remainder < 0 || remainder > cells.length) {
    throw new Error('tieHoodTableToCity_: remainder ' + remainder + ' outside 0-' + cells.length + ' (table ' + tableBefore + ', city ' + city + ')');
  }
  var ranked = cells.slice().sort(function(a, b) { return (b.frac - a.frac) || (a.order - b.order); });
  for (var r = 0; r < remainder; r++) ranked[r].value += 1;
  var tableAfter = 0;
  for (var j = 0; j < cells.length; j++) {
    demographics[cells[j].hood][cells[j].col] = cells[j].value;
    tableAfter += cells[j].value;
  }

  // Sick and Unemployed: same k, held inside the hood's people and adults.
  for (var m = 0; m < hoods.length; m++) {
    var d = demographics[hoods[m]];
    var people = d.students + d.adults + d.seniors;
    d.sick = Math.min(people, Math.round(d.sick * k));
    d.unemployed = Math.min(d.adults, Math.round(d.unemployed * k));
  }

  // The shift check's snapshot, same k.
  var FIVE = ['students', 'adults', 'seniors', 'unemployed', 'sick'];
  for (var p in previous) {
    if (!previous.hasOwnProperty(p) || !previous[p]) continue;
    for (var f = 0; f < FIVE.length; f++) {
      var pv = previous[p][FIVE[f]];
      if (typeof pv === 'number' && isFinite(pv)) previous[p][FIVE[f]] = Math.round(pv * k);
    }
  }

  return { k: k, tableBefore: tableBefore, tableAfter: tableAfter };
}

/**
 * engine.133 D3 — per-hood illness weights for the city envelope.
 *
 * structural (the hood's own canon, full-coverage layers only — verified 22/22
 * populated on live C104; HousingPressure is 8/22 and Business_Ledger is the
 * tracked subset, both excluded on purpose):
 *   age      seniors share vs the city's seniors share   (Neighborhood_Demographics)
 *   density  NoiseIndex vs the pop-weighted city mean     (Neighborhood_Map via S.neighborhoodState)
 *   income   pop-weighted city mean / MedianIncome        (Neighborhood_Map via S.neighborhoodState)
 * each a bounded factor around 1.0; product clamped [illnessHoodWeightMin, Max].
 *
 * event (this cycle's real causes, engine.71 CR-1 lineage): engine.70 salient
 * weather touching the hood — heat wave +0.25, storm/flood +0.15 — and chronic
 * QoL ±0.10 (Phase3-Crime runs before this at both entry points).
 *
 * Returns { byHood: { hood: { weight, structural, event } }, mean } where mean is
 * Σ(weight × pop) / Σ pop over the LOADED hood set (W2a rule — the loaded
 * demographics object is the canonical hood set, never a hand list).
 */
/**
 * relocationTransfer249_ — engine.249 flow half, sign-only (builder 2026-09-28).
 *
 * prevFlow: { hood: net tracked movers last Cycle } (processRelocations_).
 * appliedMigration: this Cycle's city migration scaled to the table.
 * shareWeights: { hood: that hood's share of appliedMigration } (size × inflowMod, Σ = 1).
 *
 * Each hood's transfer is capped at 2 × its own share × |f| / max|f| — the hood the
 * tracked citizens leave hardest ends the week losing about what it would have
 * gained; no hood moves by more than twice its own share. Losers give, gainers
 * receive, the smaller side sets the total, so Σ transfer = 0 (the table total is
 * the city's migration, untouched). No tracked moves → {} (no transfer).
 */
function relocationTransfer249_(prevFlow, appliedMigration, shareWeights) {
  var out = {};
  if (!prevFlow || typeof prevFlow !== 'object') return out;
  var mag = Math.abs(Number(appliedMigration) || 0);
  if (!(mag > 0)) return out;
  var maxAbs = 0, h;
  for (h in prevFlow) if (prevFlow.hasOwnProperty(h) && shareWeights[h] !== undefined) maxAbs = Math.max(maxAbs, Math.abs(Number(prevFlow[h]) || 0));
  if (!(maxAbs > 0)) return out;
  var caps = {}, lose = 0, gain = 0;
  for (h in prevFlow) {
    if (!prevFlow.hasOwnProperty(h) || shareWeights[h] === undefined) continue;
    var f = Number(prevFlow[h]) || 0;
    if (!f) continue;
    var cap = 2 * mag * shareWeights[h] * Math.abs(f) / maxAbs;
    caps[h] = f < 0 ? -cap : cap;
    if (f < 0) lose += cap; else gain += cap;
  }
  var total = Math.min(lose, gain);
  if (!(total > 0)) return out;
  for (h in caps) {
    if (!caps.hasOwnProperty(h)) continue;
    out[h] = caps[h] < 0 ? -total * (-caps[h]) / lose : total * caps[h] / gain;
  }
  return out;
}

function buildHoodIllnessWeights_(ctx, S, demographics) {
  var wMin = cfgNum_(ctx, ctx.config, 'illnessHoodWeightMin', 0.5);
  var wMax = cfgNum_(ctx, ctx.config, 'illnessHoodWeightMax', 2.0);
  var nState = S.neighborhoodState || {};
  var clamp = function(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };

  // City means, population-weighted, over the loaded set.
  var totalPop = 0, totalSeniors = 0, noiseWeighted = 0, incomeWeighted = 0, noisePop = 0, incomePop = 0;
  var hood;
  for (hood in demographics) {
    if (!demographics.hasOwnProperty(hood)) continue;
    var d = demographics[hood];
    var pop = (Number(d.students) || 0) + (Number(d.adults) || 0) + (Number(d.seniors) || 0);
    if (pop <= 0) continue;
    totalPop += pop;
    totalSeniors += Number(d.seniors) || 0;
    var ns = nState[hood] || {};
    if (ns.noiseIndex !== null && ns.noiseIndex !== undefined && isFinite(Number(ns.noiseIndex))) { noiseWeighted += Number(ns.noiseIndex) * pop; noisePop += pop; }
    if (ns.medianIncome && isFinite(Number(ns.medianIncome)) && Number(ns.medianIncome) > 0) { incomeWeighted += Number(ns.medianIncome) * pop; incomePop += pop; }
  }
  var citySeniorShare = totalPop > 0 ? totalSeniors / totalPop : 0;
  var cityNoise = noisePop > 0 ? noiseWeighted / noisePop : null;
  var cityIncome = incomePop > 0 ? incomeWeighted / incomePop : null;

  var byHood = {};
  var weightedSum = 0, popSum = 0;
  var wEvts = S.weatherEvents || [];
  // engine.237: the crime reader contract (0–1, higher = safer). neighborhoodBreakdown was never
  // written, and its /100 fallback below read the crime layer's DISORDER index as a quality score —
  // inverted: the roughest hood would have read as the healthiest.
  var qolMap = S.crimeMetrics && S.crimeMetrics.context && S.crimeMetrics.context.byHood;
  for (hood in demographics) {
    if (!demographics.hasOwnProperty(hood)) continue;
    var dd = demographics[hood];
    var hoodPop = (Number(dd.students) || 0) + (Number(dd.adults) || 0) + (Number(dd.seniors) || 0);
    var st = nState[hood] || {};

    // structural — a missing layer is neutral (1.0), never a guess
    var ageF = 1, densF = 1, incF = 1;
    if (hoodPop > 0 && citySeniorShare > 0) ageF = clamp(((Number(dd.seniors) || 0) / hoodPop) / citySeniorShare, 0.6, 1.6);
    if (cityNoise && st.noiseIndex !== null && st.noiseIndex !== undefined && isFinite(Number(st.noiseIndex))) densF = clamp(1 + 0.35 * (Number(st.noiseIndex) / cityNoise - 1), 0.6, 1.6);
    if (cityIncome && st.medianIncome && Number(st.medianIncome) > 0) incF = clamp(1 + 0.35 * (cityIncome / Number(st.medianIncome) - 1), 0.6, 1.6);
    var structural = clamp(ageF * densF * incF, wMin, wMax);

    // event — the engine.71 causes, storm joining heat/flood (engine.133 D1)
    var event = 1.0;
    for (var w = 0; w < wEvts.length; w++) {
      var ev = wEvts[w];
      if (!ev || !ev.salient || !ev.hoods) continue;
      if (ev.hoods.indexOf(hood) < 0) continue;
      if (ev.type === 'heat_wave') event += 0.25;
      else if (ev.type === 'flood_conditions' || ev.type === 'storm') event += 0.15;
    }
    var nbQoL = qolMap && qolMap[hood];
    // 2026-09-19: safety only — qualityOfLifeIndex is now a composite that includes
    // joblessness, and reading it here would loop unemployment back into itself.
    var nbSafety = nbQoL ? (typeof nbQoL.safetyIndex === 'number' ? nbQoL.safetyIndex : nbQoL.qualityOfLifeIndex) : null;
    if (typeof nbSafety === 'number') {
      var qol = nbSafety;
      if (qol <= 0.35) event += 0.10;
      else if (qol >= 0.65) event -= 0.10;
    }
    event = clamp(event, 0.75, 1.5);

    var weight = structural * event;
    byHood[hood] = { weight: weight, structural: structural, event: event };
    if (hoodPop > 0) { weightedSum += weight * hoodPop; popSum += hoodPop; }
  }
  var mean = popSum > 0 ? weightedSum / popSum : 1;
  if (!(mean > 0)) mean = 1;
  return { byHood: byHood, mean: mean, citySeniorShare: citySeniorShare, cityNoise: cityNoise, cityIncome: cityIncome };
}


/**
 * engine.135 B2 — per-hood employment weights for the city envelope.
 *
 * structural (the authored canon profile, Neighborhood_Map cols via
 * S.neighborhoodState — a missing layer is neutral 1.0, never a guess):
 *   income   pop-weighted city mean / MedianIncome  (poorer hood → more unemployment)
 *   boom     1 − 0.35 × BoomIndex                   (born/anchor → less; behind/skipped → more)
 *   depth    tracked employer depth vs city mean, log-scaled and tight — the
 *            Business_Ledger is the TRACKED subset (~0.25%), so this is a
 *            presence signal, not a census: no rows → neutral, never "no jobs".
 * each bounded around 1.0; product clamped [employmentHoodWeightMin, Max].
 *
 * event: reserved (1.0 this wave) — chaos business cuts and economic
 * initiatives land with Phase E (employer success as the cause).
 *
 * Returns { byHood: { hood: { weight, structural, event } }, mean } where mean
 * is Σ(weight × adults) / Σ adults over the LOADED hood set.
 */
function buildHoodEmploymentWeights_(ctx, S, demographics) {
  var wMin = cfgNum_(ctx, ctx.config, 'employmentHoodWeightMin', 0.5);
  var wMax = cfgNum_(ctx, ctx.config, 'employmentHoodWeightMax', 2.0);
  var nState = S.neighborhoodState || {};
  var depthMap = S.hoodEmployerDepth || {};
  var clamp = function(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  var hood, ns, adults;

  // City means over the loaded set, adults-weighted.
  var totalAdults = 0, incomeWeighted = 0, incomeAdults = 0, depthWeighted = 0, depthAdults = 0;
  for (hood in demographics) {
    if (!demographics.hasOwnProperty(hood)) continue;
    adults = Number(demographics[hood].adults) || 0;
    if (adults <= 0) continue;
    totalAdults += adults;
    ns = nState[hood] || {};
    if (ns.medianIncome && isFinite(Number(ns.medianIncome)) && Number(ns.medianIncome) > 0) { incomeWeighted += Number(ns.medianIncome) * adults; incomeAdults += adults; }
    var dRec = depthMap[hood];
    if (dRec && Number(dRec.employees) > 0) { depthWeighted += (Number(dRec.employees) / adults) * adults; depthAdults += adults; }
  }
  var cityIncome = incomeAdults > 0 ? incomeWeighted / incomeAdults : null;
  var cityDepth = depthAdults > 0 ? depthWeighted / depthAdults : null;   // jobs per adult, tracked

  var byHood = {};
  var weightedSum = 0, adultsSum = 0;
  for (hood in demographics) {
    if (!demographics.hasOwnProperty(hood)) continue;
    adults = Number(demographics[hood].adults) || 0;
    ns = nState[hood] || {};

    var incF = 1, boomF = 1, depthF = 1;
    if (cityIncome && ns.medianIncome && Number(ns.medianIncome) > 0) incF = clamp(1 + 0.5 * (cityIncome / Number(ns.medianIncome) - 1), 0.5, 1.8);
    if (ns.boomIndex !== null && ns.boomIndex !== undefined && isFinite(Number(ns.boomIndex))) boomF = clamp(1 - 0.35 * Number(ns.boomIndex), 0.6, 1.4);
    var d = depthMap[hood];
    if (cityDepth && d && Number(d.employees) > 0 && adults > 0) {
      var ratio = (Number(d.employees) / adults) / cityDepth;
      depthF = clamp(1 - 0.15 * (Math.log(ratio) / Math.LN2), 0.8, 1.2);
    }
    var structural = clamp(incF * boomF * depthF, wMin, wMax);
    var event = 1.0;
    var weight = structural * event;
    byHood[hood] = { weight: weight, structural: structural, event: event, incF: incF, boomF: boomF, depthF: depthF };
    if (adults > 0) { weightedSum += weight * adults; adultsSum += adults; }
  }
  var mean = adultsSum > 0 ? weightedSum / adultsSum : 1;
  if (!(mean > 0)) mean = 1;
  return { byHood: byHood, mean: mean, cityIncome: cityIncome, cityDepth: cityDepth };
}


/**
 * Builds neighborhood-specific modifiers based on calendar context.
 * Certain holidays affect specific neighborhoods more than others.
 *
 * @param {string} holiday - Current holiday
 * @param {boolean} isFirstFriday - First Friday flag
 * @param {boolean} isCreationDay - Creation Day flag
 * @param {string} sportsSeason - Current sports season
 * @return {Object} Map of neighborhood -> { inflowMod, outflowMod }
 */
function buildNeighborhoodDemographicModifiers_(holiday, isFirstFriday, isCreationDay, sportsSeason) {
  var modifiers = {};

  // Default modifiers
  for (var i = 0; i < DEMO_NEIGHBORHOODS.length; i++) {
    var hood = DEMO_NEIGHBORHOODS[i];
    modifiers[hood] = { inflowMod: 1.0, outflowMod: 1.0 };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // HOLIDAY-SPECIFIC MODIFIERS
  // ─────────────────────────────────────────────────────────────────────────







  // ─────────────────────────────────────────────────────────────────────────
  // FIRST FRIDAY MODIFIERS (arts districts)
  // ─────────────────────────────────────────────────────────────────────────
  if (isFirstFriday) {
    modifiers['Temescal'] = modifiers['Temescal'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Temescal'].inflowMod *= 1.5;
    modifiers['Temescal'].outflowMod *= 0.7;

    modifiers['Downtown'] = modifiers['Downtown'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Downtown'].inflowMod *= 1.3;

    modifiers['Jack London'] = modifiers['Jack London'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Jack London'].inflowMod *= 1.2;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CREATION DAY MODIFIERS
  // ─────────────────────────────────────────────────────────────────────────
  if (isCreationDay) {
    modifiers['Downtown'] = modifiers['Downtown'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Downtown'].inflowMod *= 1.4;
    modifiers['Downtown'].outflowMod *= 0.6;

    // Settling energy - reduce outflow everywhere
    for (var hood in modifiers) {
      if (modifiers.hasOwnProperty(hood)) {
        modifiers[hood].outflowMod *= 0.8;
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SPORTS SEASON MODIFIERS
  // ─────────────────────────────────────────────────────────────────────────
  if (sportsSeason === 'championship') {
    modifiers['Jack London'] = modifiers['Jack London'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Jack London'].inflowMod *= 2.0;
    modifiers['Jack London'].outflowMod *= 0.3;

    modifiers['Downtown'] = modifiers['Downtown'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Downtown'].inflowMod *= 1.5;
  } else if (sportsSeason === 'playoffs' || sportsSeason === 'post-season') {
    modifiers['Jack London'] = modifiers['Jack London'] || { inflowMod: 1.0, outflowMod: 1.0 };
    modifiers['Jack London'].inflowMod *= 1.5;
    modifiers['Jack London'].outflowMod *= 0.5;
  }

  return modifiers;
}


/**
 * ============================================================================
 * REFERENCE
 * ============================================================================
 *
 * DEMOGRAPHIC UPDATE FLOW:
 * 1. Get current demographics from sheet
 * 2. If empty, seed from Simulation_Ledger
 * 3. Store previous state for shift calculation
 * 4. Apply migration effects (distributed by neighborhood character)
 * 5. Apply illness/unemployment rate changes
 * 6. Apply natural population changes (aging, mortality, births)
 * 7. Write updated demographics
 * 8. Calculate demographic shifts for story signals
 *
 * CALENDAR MODIFIERS:
 * - First Friday: Temescal +50%, Downtown +30% inflow
 * - Creation Day: Downtown +40% inflow, global -20% outflow
 * - Championship: Jack London +100% inflow
 * - Playoffs: Jack London +50% inflow
 *
 * OUTPUT:
 * - ctx.summary.neighborhoodDemographics: Current demographics map
 * - ctx.summary.neighborhoodIllnessWeights: { hood: { weight, structural, event } } (engine.133)
 * - ctx.summary.demographicShifts: Array of significant shifts
 * - ctx.summary.demographicShiftsCount: Number of shifts detected
 *
 * ============================================================================
 */


// ════════════════════════════════════════════════════════════════════════════
// engine.192 (S463) — SCHOOL DRIFT: the five education columns move per Cycle
// off causes, relative to the city's own middle (SIM_DOCTRINE §16 drift over
// backfill; the engine.212 crime-carry shape — signed causes, a step cap, a
// slow pull, no literal equilibrium).
//
//   quality  += clamp(step × Σcauses, ±step) + pull × (fundingLevel − quality)
//     causes: −(housingPressure − city median)/5, −(crime level / city median − 1),
//             +(funding / city median − 1) × 2, +education initiative effect × 10
//     fundingLevel = 7.5 + 5 × (funding / city median − 1)  — what the money says
//   teacher  += clamp(step × (fundingCause + ½ initiativeCause), ±step) + pull × (fundingLevel − teacher)
//   gradRate  lags quality: target 50 + 5q, moves 10% of the gap, capped ±gradStep
//   readiness lags quality: target 12q − 32 (20–95), same lag
//   funding   moves ONLY with a delivering education initiative in the hood (+pct/Cycle)
// Bounds: quality/teacher 1–10, gradRate 40–99, readiness 20–95. Deterministic —
// causes, no dice. Publishes S.schoolDrift[hood] = {prev, now, causes} for the
// Phase-5 alert gate (checkSchoolQuality_ fires on a crossing, not every Cycle).
// ════════════════════════════════════════════════════════════════════════════
function schoolDriftMedian_(arr) {
  var a = arr.filter(function(v) { return typeof v === 'number' && !isNaN(v); }).sort(function(x, y) { return x - y; });
  if (!a.length) return 0;
  var m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function schoolDriftConfig_(ctx) {
  var cfg = (ctx && ctx.config) || {};
  function num(k, d) { var v = Number(cfg[k]); return isNaN(v) ? d : v; }
  return {
    step: num('schoolDriftStep', 0.1),
    pull: num('schoolDriftPull', 0.02),
    gradStep: num('schoolGradStep', 0.5),
    fundingPct: num('schoolFundingInitiativePct', 2),
    // engine.396 Task 2a: the three weights the drift carried in code, the funding floor and the fully-funded
    // mark. Seeded by ensureEngine396Config_ at today's values; a missing cell throws by name (ADR-0015).
    pressureWeight: schoolMoneyDial_(ctx, 'schoolPressureWeight', 0, 5),
    fundingWeight: schoolMoneyDial_(ctx, 'schoolFundingWeight', 0, 20),
    initiativeWeight: schoolMoneyDial_(ctx, 'schoolInitiativeWeight', 0, 100),
    fundingFloor: schoolMoneyDial_(ctx, 'schoolFundingFloor', 1, 10),
    fullFunding: schoolMoneyDial_(ctx, 'schoolFullFundingPerChild', 0, 1000000)
  };
}
function schoolMoneyDial_(ctx, key, min, max, integerOnly) {
  var raw = ctx && ctx.config ? ctx.config[key] : null;
  var v = (raw == null || String(raw).trim() === '' || typeof raw === 'boolean') ? NaN : Number(raw); // a blank cell is missing, not 0
  if (!isFinite(v) || v < min || v > max || (integerOnly && Math.floor(v) !== v)) {
    throw new Error('engine.396: World_Config ' + key + ' missing or outside ' + min + '..' + max + ' (' + raw + ') — ensureEngine396Config_ did not run (ADR-0015)');
  }
  return v;
}

// ════════════════════════════════════════════════════════════════════════════
// engine.396 Task 2a — THE PUBLIC-SCHOOL QUARTER (builder 2026-12-10/11: "City books it now", "Raises
// funding", "Scaled by home values", "Quarterly now"). On a school quarter, before the drift: each hood's
// bill = its Students x publicSchoolYearlyCostPerChild / 4 x its rent ratio (hood MedianRent over the city's
// median MedianRent); ONE City_Treasury EXPENSE row PUBLIC-SCHOOLS for the lot. The treasury pays what it
// holds, never under 0; a shortfall is shared across hoods by bill (never first-come) and written to the row
// note and Engine_Errors. Each billed hood's Funding is set to what the city paid per student at a yearly
// rate (dial x ratio x the share paid). Left untouched — never a 0: the dial at 0, no treasury this fire, a
// quarter on which nothing was paid, a hood with no students or no rent reading. Deterministic, no dice.
// Publishes S.publicSchools for the readers.
// ════════════════════════════════════════════════════════════════════════════
function schoolQuarterDue_(ctx, cycle, quarterCycles, offset, lastCycle) {
  if (!(quarterCycles > 0)) return false;
  var S = (ctx && ctx.summary) || {};
  var position = Number(S.cycleOfYear) || (((Number(cycle) - 1) % 52) + 1);
  if (((position - offset) % quarterCycles) !== 0) return false;
  var last = Number(lastCycle) || 0;
  // inside half a quarter of the last bill nobody is billed again (a moved dial cannot bill twice — the tax-day shape)
  return !(last > 0 && Number(cycle) - last < Math.ceil(quarterCycles / 2));
}
// One definition for both school bills (public, Phase 3; private, Phase 5): a hood's MedianRent over the median
// MedianRent of every hood on S.neighborhoodState that carries one.
function schoolRentRatios_(ctx) {
  var nState = (ctx && ctx.summary && ctx.summary.neighborhoodState) || {};
  var rents = {}, list = [];
  for (var hn in nState) {
    if (!nState.hasOwnProperty(hn)) continue;
    var rent = nState[hn] ? (Number(nState[hn].medianRent) || 0) : 0;
    if (rent > 0) { rents[hn] = rent; list.push(rent); }
  }
  var med = schoolDriftMedian_(list);
  var out = {};
  if (!(med > 0)) return out;
  for (var h in rents) if (rents.hasOwnProperty(h)) out[h] = rents[h] / med;
  return out;
}
function postPublicSchools_(ctx, demographics, cycle) {
  var S = ctx.summary;
  var quarterCycles = schoolMoneyDial_(ctx, 'schoolQuarterCycles', 0, 52, true);
  var offset = schoolMoneyDial_(ctx, 'schoolQuarterOffset', 0, 51, true);
  var perChild = schoolMoneyDial_(ctx, 'publicSchoolYearlyCostPerChild', 0, 1000000);
  S.publicSchools = null;
  if (!(perChild > 0)) return null;
  var t = S.treasury;
  if (!schoolQuarterDue_(ctx, cycle, quarterCycles, offset, t ? t.lastSchoolCycle : 0)) return null;
  var hoods = [];
  for (var h in demographics) if (demographics.hasOwnProperty(h) && demographics[h].education) hoods.push(h);
  hoods.sort();
  var ratios = schoolRentRatios_(ctx);
  var bills = {}, total = 0, skipped = [];
  for (var i = 0; i < hoods.length; i++) {
    var hood = hoods[i];
    var students = Number(demographics[hood].students) || 0;
    if (!(students > 0) || !(ratios[hood] > 0)) { skipped.push(hood); continue; }
    bills[hood] = students * perChild / 4 * ratios[hood];
    total += bills[hood];
  }
  if (!(total > 0)) return null;
  var want = Math.round(total);
  var held = (t && isFinite(Number(t.balance))) ? Math.max(0, Number(t.balance)) : 0;
  var willPay = Math.min(want, Math.round(held));
  var note = 'public schools, quarter: ' + Object.keys(bills).length + ' hoods' +
    (willPay < want ? '; short $' + (want - willPay) + ' of $' + want + ', shared across hoods by bill' : '') +
    (skipped.length ? '; not billed (no students or no rent reading): ' + skipped.join(', ') : '');
  var post = postTreasuryExpense_(ctx, 'PUBLIC-SCHOOLS', want, note, true);
  if (!post) return null; // no treasury this fire — logged by name there; Funding untouched
  S.treasury.lastSchoolCycle = Number(cycle);
  var share = want > 0 ? post.paid / want : 0;
  var byHood = {};
  for (var b in bills) {
    if (!bills.hasOwnProperty(b)) continue;
    byHood[b] = { bill: Math.round(bills[b]), paid: Math.round(bills[b] * share), ratio: Math.round(ratios[b] * 1000) / 1000, funding: null };
    if (post.paid > 0) {
      var f = Math.round(perChild * ratios[b] * share);
      demographics[b].education.funding = f;
      byHood[b].funding = f;
    }
  }
  if (post.short > 0) {
    var shortErr = new Error('engine.396: PUBLIC-SCHOOLS quarter short — paid $' + post.paid + ' of $' + want + ' (C' + cycle + '); Funding set from what was paid');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase3-PublicSchools', shortErr);
    else Logger.log(shortErr.message);
  }
  S.publicSchools = { cycle: Number(cycle), want: want, paid: post.paid, short: post.short, share: Math.round(share * 10000) / 10000, perChild: perChild, byHood: byHood, skipped: skipped };
  Logger.log('postPublicSchools_ engine.396: C' + cycle + ' paid $' + post.paid + ' of $' + want + ' across ' + Object.keys(bills).length + ' hoods');
  return S.publicSchools;
}

function driftNeighborhoodEducation_(ctx, demographics) {
  var S = ctx.summary;
  var cfg = schoolDriftConfig_(ctx);
  var nState = S.neighborhoodState || {};
  var crimeBy = (S.crimeMetrics && S.crimeMetrics.byNeighborhood) || {};
  var initEff = S.initiativeNeighborhoodEffects || {};
  var standing = S.schoolStandingLift || {}; // engine.396: a standing school's lift (Phase 2) — moves quality, never grows Funding
  var hoods = [];
  for (var h in demographics) if (demographics.hasOwnProperty(h) && demographics[h].education) hoods.push(h);
  if (!hoods.length) { S.schoolDrift = {}; return { drifted: 0, hoods: 0 }; }

  function pressureOf(h) { var st = nState[h]; return st ? (Number(st.housingPressure) || 0) : 0; }
  function crimeOf(h) {
    var cm = crimeBy[h];
    if (cm && (cm.propertyLevel !== undefined || cm.violentLevel !== undefined)) return ((Number(cm.propertyLevel) || 0) + (Number(cm.violentLevel) || 0)) / 2;
    var st = nState[h]; return st ? (Number(st.crimeIndex) || 0) : 0;
  }
  var medPressure = schoolDriftMedian_(hoods.map(pressureOf));
  var medCrime = schoolDriftMedian_(hoods.map(crimeOf));
  var medFunding = schoolDriftMedian_(hoods.map(function(hh) { return demographics[hh].education.funding; }));
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function r2(v) { return Math.round(v * 100) / 100; }

  var out = {}; var drifted = 0;
  for (var i = 0; i < hoods.length; i++) {
    var hood = hoods[i];
    var e = demographics[hood].education;
    var prev = { quality: e.quality, gradRate: e.gradRate, readiness: e.readiness, teacher: e.teacher, funding: e.funding };
    // engine.396 ("Yes, size counts"): with the fully-funded mark set, Funding is read against the mark, so
    // the size of the city's spend moves every hood; unset (0), against the city median, as before.
    var fundRef = cfg.fullFunding > 0 ? cfg.fullFunding : medFunding;
    var fundRel = fundRef > 0 ? e.funding / fundRef : 1;
    var crimeRel = medCrime > 0 ? crimeOf(hood) / medCrime : 1;
    var initiative = Number((initEff[hood] || {}).schoolQuality) || 0;
    var causes = {
      // the weight divides as 1/weight so the seed 0.2 is the same arithmetic as the "/ 5" this line carried
      // (1 / 0.2 === 5 exactly); weight 0 divides by Infinity = no pressure term
      pressure: -(pressureOf(hood) - medPressure) / (1 / cfg.pressureWeight),
      crime: -(crimeRel - 1),
      funding: (fundRel - 1) * cfg.fundingWeight,
      initiative: (initiative + (Number(standing[hood]) || 0)) * cfg.initiativeWeight
    };
    // engine.396 ("Hold it, with a floor"): the level money pulls toward never reads under the floor
    var fundingLevel = Math.max(cfg.fundingFloor, 7.5 + 5 * (fundRel - 1));
    var sum = causes.pressure + causes.crime + causes.funding + causes.initiative;
    var q = clamp(e.quality + clamp(cfg.step * sum, -cfg.step, cfg.step) + cfg.pull * (fundingLevel - e.quality), 1, 10);
    var t = clamp(e.teacher + clamp(cfg.step * (causes.funding + 0.5 * causes.initiative), -cfg.step, cfg.step) + cfg.pull * (fundingLevel - e.teacher), 1, 10);
    var gTarget = 50 + 5 * q;
    var g = clamp(e.gradRate + clamp(0.1 * (gTarget - e.gradRate), -cfg.gradStep, cfg.gradStep), 40, 99);
    var cTarget = clamp(12 * q - 32, 20, 95);
    var c = clamp(e.readiness + clamp(0.1 * (cTarget - e.readiness), -cfg.gradStep, cfg.gradStep), 20, 95);
    var f = initiative > 0 ? Math.round(e.funding * (1 + cfg.fundingPct / 100)) : e.funding;
    e.quality = r2(q); e.teacher = r2(t); e.gradRate = r2(g); e.readiness = r2(c); e.funding = f;
    out[hood] = { prev: prev, now: { quality: e.quality, gradRate: e.gradRate, readiness: e.readiness, teacher: e.teacher, funding: e.funding }, causes: causes };
    if (e.quality !== prev.quality || e.gradRate !== prev.gradRate || e.funding !== prev.funding) drifted++;
  }
  S.schoolDrift = out;
  Logger.log('driftNeighborhoodEducation_ engine.192: ' + drifted + '/' + hoods.length + ' hoods moved (medians pressure ' + medPressure + ' crime ' + r2(medCrime) + ' funding ' + medFunding + ')');
  return { drifted: drifted, hoods: hoods.length };
}
