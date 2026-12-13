/**
 * Task 7: same-Cycle, hood-table care and justice demand. Numbers only; Task 8
 * owns census persistence and other-resident occupancy. Apps Script globals.
 */

function careJusticeRate_(config, key) {
  var raw = config ? config[key] : undefined;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    throw new Error('careJusticeDemand: World_Config key "' + key + '" missing');
  }
  var value = Number(raw);
  if (!isFinite(value) || value < 0 || value > 1) {
    throw new Error('careJusticeDemand: World_Config key "' + key + '" must be finite and in [0, 1]');
  }
  return value;
}

function careJusticeNumber_(value, field, hood, positive) {
  var number = Number(value);
  if (value === '' || value === null || value === undefined || !isFinite(number) ||
      (positive ? number <= 0 : number < 0)) {
    throw new Error('careJusticeDemand: ' + (hood ? hood + ' ' : '') + field +
      (positive ? ' must be finite and > 0' : ' must be finite and >= 0'));
  }
  return number;
}

// engine.364 (builder 2026-11-23, "the carried fraction seems to be more in line
// with the sim"): a hood's admissions are the whole part of its sick × rate plus
// what it carried; the remainder carries on. A hood with nothing carried starts
// at one half, which is Math.round exactly — the first Cycle on this code moves
// no number. Lake Merritt at 17 sick (0.34 a week) admits about one in three
// weeks instead of none, ever.
var CARE_JUSTICE_ADMIT_CARRY_START = 0.5;
var CARE_JUSTICE_ADMIT_CARRY_PLACES = 1e6;

// engine.365: arrests carry the same way — label 'arrest' names which carry broke.
function careJusticeAdmitCarryIn_(carried, hood, label) {
  var hoods = carried && carried.hoods;
  if (!hoods || !hoods.hasOwnProperty(hood)) return null;
  var v = hoods[hood];
  // A carried value is a number the save wrote; anything else (a string, false, []) is a lost carry, not 0.
  if (typeof v !== 'number' || !isFinite(v) || v < 0 || v >= 1) {
    throw new Error('careJusticeDemand: carried ' + (label || 'admission') + ' fraction for ' + hood + ' must be in [0, 1), got ' + hoods[hood]);
  }
  return v;
}

function careJusticeAdmitSplit_(sick, admitRate, carryIn) {
  var places = CARE_JUSTICE_ADMIT_CARRY_PLACES;
  var expected = Math.round((sick * admitRate + carryIn) * places) / places;
  var whole = Math.floor(expected);
  return { expected: expected, intakes: whole, carryOut: Math.round((expected - whole) * places) / places };
}

function careJusticeOariConfig_() {
  if (typeof loadChaosCarsConfig_ !== 'function') {
    throw new Error('careJusticeDemand: loadChaosCarsConfig_ missing');
  }
  var configs = loadChaosCarsConfig_();
  for (var i = 0; i < configs.length; i++) {
    if (configs[i].name !== 'oari_van') continue;
    var vehicle = configs[i];
    if (!vehicle.initiativeId) throw new Error('careJusticeDemand: oari_van.initiativeId missing');
    var probability = 0;
    for (var j = 0; j < vehicle.textureOutcomes.length; j++) {
      var outcome = vehicle.textureOutcomes[j];
      if (outcome.coverageContribution === true) {
        probability += careJusticeNumber_(outcome.weight, 'oari_van outcome weight', '', false);
      }
    }
    if (probability > 1) throw new Error('careJusticeDemand: oari_van diversion probability > 1');
    return { initiativeId: String(vehicle.initiativeId), diversionProbability: probability };
  }
  throw new Error('careJusticeDemand: oari_van config missing');
}

function careJusticeOariHoods_(ctx, initiativeId) {
  if (!ctx.cache || typeof ctx.cache.getData !== 'function') {
    throw new Error('careJusticeDemand: Initiative_Tracker cache missing');
  }
  var cached = ctx.cache.getData('Initiative_Tracker');
  if (!cached || !cached.exists || !cached.values || cached.values.length < 1) {
    throw new Error('careJusticeDemand: Initiative_Tracker tab missing from cache');
  }
  var values = cached.values;
  var headers = values[0];
  var names = ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods'];
  var cols = {};
  for (var n = 0; n < names.length; n++) {
    var found = -1;
    for (var c = 0; c < headers.length; c++) {
      if (String(headers[c] || '').trim().toLowerCase() === names[n].toLowerCase()) {
        found = c;
        break;
      }
    }
    if (found < 0) throw new Error('careJusticeDemand: Initiative_Tracker.' + names[n] + ' column missing');
    cols[names[n]] = found;
  }
  if (typeof initiativePhaseIntensity_ !== 'function') {
    throw new Error('careJusticeDemand: initiativePhaseIntensity_ missing');
  }
  // civic.51 M20 (1): World_Config civicStandStartCycle, 0 / absent = off (the phase word alone, as before).
  if (typeof civicStandStart_ !== 'function' || typeof civicStandingRow_ !== 'function' || typeof civicStandPhase_ !== 'function') {
    throw new Error('careJusticeDemand: civic standing helpers missing (engine94SheetContract.js)');
  }
  var standStart = civicStandStart_(ctx);
  var standCycle = Number((ctx.summary && (ctx.summary.absoluteCycle || ctx.summary.cycleId)) || (ctx.config && ctx.config.cycleCount) || 0);
  var optColCache = {};
  var optCol = function (name) {
    if (optColCache.hasOwnProperty(name)) return optColCache[name];
    var at = -1;
    for (var oc = 0; oc < headers.length; oc++) {
      if (String(headers[oc] || '').trim().toLowerCase() === name.toLowerCase()) { at = oc; break; }
    }
    optColCache[name] = at;
    return at;
  };
  var matches = 0;
  var deployed = {};
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (String(row[cols.InitiativeID] || '').trim() !== initiativeId) continue;
    matches++;
    var phase = String(row[cols.ImplementationPhase] || '').trim().toLowerCase();
    // civic.51 M20 (1): a standing program's vans do not leave on a failing phase word.
    if (standStart > 0 && civicStandingRow_(optCol('Stage') >= 0 ? row[optCol('Stage')] : '', optCol('Status') >= 0 ? row[optCol('Status')] : '', standCycle, standStart)) {
      phase = civicStandPhase_(phase, optCol('PriorPhase') >= 0 ? row[optCol('PriorPhase')] : '');
    }
    var intensity = initiativePhaseIntensity_(phase);
    if (intensity <= 0) continue;
    // civic.51 M20 (2): a Cycle the city could pay nothing toward it (Phase 2, S.civicUpkeep), the vans do not go out.
    var upRows = ctx && ctx.summary && ctx.summary.civicUpkeep && ctx.summary.civicUpkeep.rows ? ctx.summary.civicUpkeep.rows : [];
    var unpaid = false;
    for (var ur = 0; ur < upRows.length; ur++) { if (upRows[ur].initiativeId === initiativeId && upRows[ur].share === 0) unpaid = true; }
    if (unpaid) continue;
    var parts = String(row[cols.AffectedNeighborhoods] || '').split(/[,;]+/);
    for (var h = 0; h < parts.length; h++) {
      var hood = parts[h].replace(/^\s+|\s+$/g, '');
      if (hood) deployed[hood] = true;
    }
  }
  if (!matches) throw new Error('careJusticeDemand: Initiative_Tracker row ' + initiativeId + ' missing');
  return deployed;
}

// kimi F2 (2026-09-29): a tracker hood that misses the demand table is not an
// error (the tracker is a civic-written cell) but it must not vanish quietly.
function careJusticeLogUnknownHoods_(deployed, hoodSet, cycle) {
  for (var name in deployed) {
    if (deployed.hasOwnProperty(name) && !hoodSet.hasOwnProperty(name)) {
      Logger.log('careJusticeDemand C' + cycle + ' OARI hood "' + name + '" listed in Initiative_Tracker but not in the demand table — no weight');
    }
  }
}

function careJusticeResidentIndex_(ctx) {
  if (!ctx.ledger || !ctx.ledger.headers || !ctx.ledger.rows) {
    throw new Error('careJusticeDemand: ctx.ledger missing');
  }
  var headers = ctx.ledger.headers;
  var iHood = headers.indexOf('Neighborhood');
  var iStatus = headers.indexOf('Status');
  var iPop = headers.indexOf('POPID');
  if (iHood < 0) throw new Error('careJusticeDemand: Simulation_Ledger.Neighborhood missing');
  if (iStatus < 0) throw new Error('careJusticeDemand: Simulation_Ledger.Status missing');
  if (iPop < 0) throw new Error('careJusticeDemand: Simulation_Ledger.POPID missing');
  var index = {};
  for (var i = 0; i < ctx.ledger.rows.length; i++) {
    var row = ctx.ledger.rows[i];
    var status = String(row[iStatus] || '').trim().toLowerCase();
    if (status === 'deceased' || status === 'inactive' || status === 'traded' || status === 'pending' || status === 'detained') continue;
    if (!String(row[iPop] || '').trim()) throw new Error('careJusticeDemand: Simulation_Ledger.POPID empty at row ' + (i + 2));
    var hood = String(row[iHood] || '').trim();
    if (!index[hood]) index[hood] = [];
    index[hood].push(i);
  }
  return index;
}

function careJusticeTrackedByHood_(ctx) {
  var index = careJusticeResidentIndex_(ctx);
  var counts = {};
  for (var hood in index) if (index.hasOwnProperty(hood)) counts[hood] = index[hood].length;
  return counts;
}

function runCareJusticeDemand_(ctx) {
  var S = ctx && ctx.summary;
  if (S) delete S.careJusticeDemand;
  if (!S || !S.crimeMetrics || !S.crimeMetrics.byNeighborhood) {
    throw new Error('careJusticeDemand: S.crimeMetrics.byNeighborhood missing');
  }
  if (!S.neighborhoodDemographics) {
    throw new Error('careJusticeDemand: S.neighborhoodDemographics missing');
  }
  if (!S.worldPopulation || S.worldPopulation.totalPopulation === undefined ||
      S.worldPopulation.totalPopulation === null || S.worldPopulation.totalPopulation === '') {
    throw new Error('careJusticeDemand: S.worldPopulation.totalPopulation missing');
  }
  var cityPopulation = careJusticeNumber_(S.worldPopulation.totalPopulation,
    'S.worldPopulation.totalPopulation', '', true);
  var admitRate = careJusticeRate_(ctx.config, 'careJusticeAdmitPerSick');
  var oariShare = careJusticeRate_(ctx.config, 'careJusticeOariEligibleShare');
  // engine.404: small visits to care — the share of a hood's residents treated and sent home in a
  // week. 0 = no modelled visits. A missing key throws by name, as the admission rate does.
  var visitRate = careJusticeRate_(ctx.config, 'careVisitPerResident');
  var exposureDial = ctx.config && ctx.config.careJusticeExposureDial;
  if (exposureDial === undefined || exposureDial === null || String(exposureDial).trim() === '') {
    throw new Error('careJusticeDemand: World_Config key "careJusticeExposureDial" missing');
  }
  exposureDial = Number(exposureDial);
  if (!isFinite(exposureDial) || exposureDial < 0) {
    throw new Error('careJusticeDemand: World_Config key "careJusticeExposureDial" must be finite and >= 0');
  }
  var oariConfig = careJusticeOariConfig_();
  var oariHoods = careJusticeOariHoods_(ctx, oariConfig.initiativeId);
  var crime = S.crimeMetrics.byNeighborhood;
  var demographics = S.neighborhoodDemographics;
  var hoods = Object.keys(crime);
  var tableTotal = 0;
  var partsByHood = {};
  for (var d in demographics) {
    if (demographics.hasOwnProperty(d) && !crime.hasOwnProperty(d)) {
      throw new Error('careJusticeDemand: hood ' + d + ' in S.neighborhoodDemographics but not S.crimeMetrics');
    }
  }
  for (var i = 0; i < hoods.length; i++) {
    var hood = hoods[i];
    if (!demographics.hasOwnProperty(hood)) {
      throw new Error('careJusticeDemand: hood ' + hood + ' in S.crimeMetrics but not S.neighborhoodDemographics');
    }
    var demo = demographics[hood];
    var students = careJusticeNumber_(demo.students, 'students', hood, false);
    var adults = careJusticeNumber_(demo.adults, 'adults', hood, false);
    var seniors = careJusticeNumber_(demo.seniors, 'seniors', hood, false);
    var tablePopulation = students + adults + seniors;
    // A part can be 0; the hood's table count cannot — it is the rate denominator.
    if (!(tablePopulation > 0)) {
      throw new Error('careJusticeDemand: ' + hood + ' tablePopulation must be > 0 (blank-as-zero parts)');
    }
    partsByHood[hood] = tablePopulation;
    tableTotal += tablePopulation;
  }
  if (!(tableTotal > 0)) throw new Error('careJusticeDemand: table population sum must be > 0');
  var tracked = careJusticeTrackedByHood_(ctx);
  var cycle = (S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || ctx.cycle);
  careJusticeLogUnknownHoods_(oariHoods, crime, cycle);
  // engine.364: last Cycle's per-hood remainder, seeded in Phase 1 from
  // PREV_HOSP_ADMIT_CARRY_JSON (seedCarriedHospitalAdmitCarry_).
  var carried = S.previousHospitalAdmitCarry || null;
  var carryFresh = [];
  // engine.365: the arrest remainder, the same pattern on PREV_ARREST_CARRY_JSON.
  var carriedArrests = S.previousArrestCarry || null;
  var arrestFresh = [];
  // engine.404: the visit remainder, the same pattern on PREV_VISIT_CARRY_JSON.
  var carriedVisits = S.previousCareVisitCarry || null;
  var visitFresh = [];
  var demand = {
    cycle: cycle, methodVersion: 'demand-v3', basis: 'hood-table', exposureDial: exposureDial, hoods: {},
    hospitalCarry: { cycle: cycle, hoods: {} },
    arrestCarry: { cycle: cycle, hoods: {} },
    visitRate: visitRate,
    visitCarry: { cycle: cycle, hoods: {} },
    unallocated: { status: 'unavailable' },
    city: { charges: 0, judicialIntakes: 0, sick: 0, hospitalIntakes: 0,
      oariEligible: 0, oariDiversions: 0, oariHoods: [], careVisits: 0,
      reportedIncidents: 0, reportedClearance: '' }
  };
  // engine.399 (builder 2026-12-12, "B"): the clearance a reader is shown is this Cycle's arrests ÷ the
  // incidents called in. Filled into the Crime_Metrics row Phase 3 queued (batchUpdateCrimeMetrics_ keeps
  // the array on S.crimeMetricsRowCells); no sheet read here. Blank when nothing was reported; no cap.
  var rowCells = S.crimeMetricsRowCells || {};
  var iReportedClearance = (typeof CRIME_METRICS_HEADERS !== 'undefined') ? CRIME_METRICS_HEADERS.indexOf('ReportedClearance') : -1;
  var reportedUnfilled = [];
  for (var k = 0; k < hoods.length; k++) {
    var name = hoods[k];
    var m = crime[name];
    var charges = careJusticeNumber_(m.incidentCount, 'incidentCount', name, false);
    // engine.365 (agy F3): one incident is one charge — a whole number, as the cop-car pass requires.
    if (Math.floor(charges) !== charges) throw new Error('careJusticeDemand: ' + name + ' incidentCount must be a whole number, got ' + charges);
    var clearance = careJusticeNumber_(m.clearanceRate, 'clearanceRate', name, true);
    if (clearance > 1) throw new Error('careJusticeDemand: ' + name + ' clearanceRate must be <= 1');
    var sick = careJusticeNumber_(demographics[name].sick, 'sick', name, false);
    var deployed = oariHoods[name] === true;
    var carryIn = careJusticeAdmitCarryIn_(carried, name);
    if (carryIn === null) { carryIn = CARE_JUSTICE_ADMIT_CARRY_START; carryFresh.push(name); }
    var admit = careJusticeAdmitSplit_(sick, admitRate, carryIn);
    var hospitalIntakes = admit.intakes;
    demand.hospitalCarry.hoods[name] = admit.carryOut;
    var oariEligible = deployed ? Math.round(charges * oariShare) : 0;
    var oariDiversions = Math.round(oariEligible * oariConfig.diversionProbability);
    // engine.365 (builder 2026-11-24, "from charges before clearance"): a diverted call never
    // became a charge; clearance applies to the rest, and the arrest fraction carries.
    var arrestCarryIn = careJusticeAdmitCarryIn_(carriedArrests, name, 'arrest');
    if (arrestCarryIn === null) { arrestCarryIn = CARE_JUSTICE_ADMIT_CARRY_START; arrestFresh.push(name); }
    var arrest = careJusticeAdmitSplit_(charges - oariDiversions, clearance, arrestCarryIn);
    var judicialIntakes = arrest.intakes;
    demand.arrestCarry.hoods[name] = arrest.carryOut;
    var reported = Number(m.reportedIncidentCount);
    var reportedKnown = m.reportedIncidentCount !== null && m.reportedIncidentCount !== undefined && m.reportedIncidentCount !== '' && isFinite(reported);
    var reportedClearance = (reportedKnown && reported > 0) ? Math.round(judicialIntakes / reported * 100) / 100 : '';
    if (reportedKnown) demand.city.reportedIncidents += reported;
    if (rowCells[name] && iReportedClearance >= 0) rowCells[name][iReportedClearance] = reportedClearance;
    else reportedUnfilled.push(name);
    // engine.404: a hood's visits are the whole part of its residents × the visit rate plus what it
    // carried. Residents = the hood's table count (students + adults + seniors). No draw is taken here.
    var visitCarryIn = careJusticeAdmitCarryIn_(carriedVisits, name, 'visit');
    if (visitCarryIn === null) { visitCarryIn = CARE_JUSTICE_ADMIT_CARRY_START; visitFresh.push(name); }
    var visit = careJusticeAdmitSplit_(partsByHood[name], visitRate, visitCarryIn);
    demand.visitCarry.hoods[name] = visit.carryOut;
    var ratePopulation = partsByHood[name] / tableTotal * cityPopulation;
    var residentCount = tracked[name] || 0;
    var rowDemand = {
      charges: charges, clearance: clearance, judicialIntakes: judicialIntakes,
      arrestCarryIn: arrestCarryIn, arrestExpected: arrest.expected, arrestCarryOut: arrest.carryOut,
      sick: sick, hospitalIntakes: hospitalIntakes, hospitalIntakeType: 'illness',
      hospitalCarryIn: carryIn, hospitalExpected: admit.expected, hospitalCarryOut: admit.carryOut,
      oariDeployed: deployed, oariEligible: oariEligible, oariDiversions: oariDiversions,
      careVisits: visit.intakes, careVisitCarryIn: visitCarryIn, careVisitExpected: visit.expected,
      careVisitCarryOut: visit.carryOut,
      reportedIncidents: reportedKnown ? reported : null, reportedClearance: reportedClearance,
      // engine.400: the hood's three kind shares this Cycle — the court prices its unnamed charges by them
      kindShares: m.kindShares || null,
      trackedResidents: residentCount, tablePopulation: partsByHood[name],
      ratePopulation: ratePopulation, trackedShare: residentCount / ratePopulation
    };
    demand.hoods[name] = rowDemand;
    demand.city.charges += charges;
    demand.city.judicialIntakes += judicialIntakes;
    demand.city.sick += sick;
    demand.city.hospitalIntakes += hospitalIntakes;
    demand.city.oariEligible += oariEligible;
    demand.city.oariDiversions += oariDiversions;
    demand.city.careVisits += visit.intakes;
    if (deployed) demand.city.oariHoods.push(name);
    Logger.log('careJusticeDemand C' + cycle + ' ' + name + ' charges=' + charges +
      ' clr=' + clearance + ' jud=' + judicialIntakes + ' jcarry=' + arrestCarryIn + '->' + arrest.carryOut + ' sick=' + sick +
      ' hosp=' + hospitalIntakes + ' carry=' + carryIn + '->' + admit.carryOut +
      ' oari=' + (deployed ? 'deployed' : '-') +
      '/' + oariEligible + '/' + oariDiversions + ' tracked=' + residentCount +
      ' table=' + partsByHood[name] + ' rate=' + ratePopulation +
      ' share=' + rowDemand.trackedShare +
      ' visits=' + visit.intakes + ' vcarry=' + visitCarryIn + '->' + visit.carryOut);
  }
  demand.city.reportedClearance = demand.city.reportedIncidents > 0
    ? Math.round(demand.city.judicialIntakes / demand.city.reportedIncidents * 100) / 100 : '';
  Logger.log('careJusticeDemand C' + cycle + ' city charges=' + demand.city.charges +
    ' reported=' + demand.city.reportedIncidents + ' reported clearance=' + demand.city.reportedClearance +
    (reportedUnfilled.length ? ' (ReportedClearance not filled — no queued Crime_Metrics row this run: ' +
      reportedUnfilled.join(', ') + ')' : '') +
    ' jud=' + demand.city.judicialIntakes + ' sick=' + demand.city.sick +
    ' hosp=' + demand.city.hospitalIntakes + ' oari=' + demand.city.oariHoods.join(',') +
    '/' + demand.city.oariEligible + '/' + demand.city.oariDiversions +
    ' admission carry: ' + (carried ? 'from C' + carried.cycle : 'none carried') +
    (carryFresh.length ? '; started at ' + CARE_JUSTICE_ADMIT_CARRY_START + ' (= rounding) for ' +
      carryFresh.length + ' hood(s): ' + carryFresh.join(', ') : '') +
    '; arrest carry: ' + (carriedArrests ? 'from C' + carriedArrests.cycle : 'none carried') +
    (arrestFresh.length ? '; started at ' + CARE_JUSTICE_ADMIT_CARRY_START + ' for ' + arrestFresh.length + ' hood(s)' : '') +
    '; visits=' + demand.city.careVisits + ' at ' + visitRate + ' a resident, visit carry: ' +
    (carriedVisits ? 'from C' + carriedVisits.cycle : 'none carried') +
    (visitFresh.length ? '; started at ' + CARE_JUSTICE_ADMIT_CARRY_START + ' for ' + visitFresh.length + ' hood(s)' : ''));
  S.careJusticeDemand = demand;
  return demand;
}

function careJusticeOtherResident_(demand, trackedIntakesByHood, everyHood) {
  if (!demand || !demand.hoods) throw new Error('careJusticeOtherResident: demand.hoods missing');
  var input = trackedIntakesByHood || {};
  var result = { hoods: {}, city: { hospital: { illness: { other: 0, total: 0, tracked: 0,
    overdrawn: false, modelledTotal: 0 } }, judicial: { arrest: { other: 0, total: 0,
    tracked: 0, overdrawn: false, modelledTotal: 0 } } } };
  var systems = [
    { system: 'hospital', type: 'illness', field: 'hospitalIntakes' },
    { system: 'judicial', type: 'arrest', field: 'judicialIntakes' }
  ];
  for (var hood in demand.hoods) {
    if (!demand.hoods.hasOwnProperty(hood)) continue;
    result.hoods[hood] = { hospital: {}, judicial: {} };
    for (var i = 0; i < systems.length; i++) {
      var item = systems[i];
      var modelled = careJusticeNumber_(demand.hoods[hood][item.field], item.field, hood, false);
      var raw = input[hood] && input[hood][item.system] && input[hood][item.system][item.type];
      // The census passes every table hood, zero written out: an absent entry
      // there is a lost count, not a zero (Task 8, decision 11).
      if (everyHood && raw === undefined) {
        throw new Error('careJusticeOtherResident: tracked ' + item.system + '/' + item.type + ' count missing for ' + hood);
      }
      var tracked = raw === undefined ? 0 : careJusticeNumber_(raw, 'tracked ' + item.type, hood, false);
      var overdrawn = tracked > modelled;
      var cell = { other: Math.max(0, modelled - tracked), total: Math.max(modelled, tracked),
        tracked: tracked, overdrawn: overdrawn, modelledTotal: modelled };
      result.hoods[hood][item.system][item.type] = cell;
      var cityCell = result.city[item.system][item.type];
      cityCell.other += cell.other;
      cityCell.total += cell.total;
      cityCell.tracked += tracked;
      cityCell.modelledTotal += modelled;
      if (overdrawn) {
        cityCell.overdrawn = true;
        Logger.log('careJusticeOtherResident C' + demand.cycle + ' ' + hood + ' ' +
          item.system + '/' + item.type + ' overdrawn modelled=' + modelled +
          ' tracked=' + tracked + ' revised=' + cell.total);
      }
    }
  }
  return result;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    careJusticeResidentIndex_: careJusticeResidentIndex_,
    runCareJusticeDemand_: runCareJusticeDemand_,
    careJusticeOtherResident_: careJusticeOtherResident_,
    careJusticeOariHoods_: careJusticeOariHoods_
  };
}
