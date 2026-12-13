/**
 * ensureCrimeMetrics.js
 *
 * Crime and public safety metrics per neighborhood.
 *
 * Depends on:
 * - Neighborhood_Demographics (Tier 3)
 * - World Events engine (Tier 2)
 *
 * @version 1.0
 * @tier 6.1
 */

// ============================================================================
// SCHEMA DEFINITION (Append-Safe)
// ============================================================================

var CRIME_METRICS_HEADERS = [
  'Neighborhood',
  'PropertyCrimeIndex',    // 0-100 scale (higher = more crime) — OBSERVED this cycle (level × transient overlay)
  'ViolentCrimeIndex',     // 0-100 scale (higher = more crime) — observed
  'ResponseTimeAvg',       // Minutes (lower = better)
  'ClearanceRate',         // 0-1 decimal (higher = more cases solved)
  'IncidentCount',         // Total incidents this cycle
  'LastUpdated',           // CycleID
  // engine.212 (S451): the hood's PERSISTENT crime level, carried forward cycle to cycle and moved
  // only by signed causes (unemployment, lagged economic stress, hotspot spillover, chaos residue,
  // enforcement) plus a slow pull toward the CITY'S OWN median. The authored profile seeds a hood
  // with no row and is never read again. Self-arming append-only columns H–J (blank on first read
  // → seeded from that row's last observed index).
  'PropertyLevel',
  'ViolentLevel',
  'QolLevel',
  // engine.235 (S470): the engine's own read of the hood this cycle, persisted so the newsroom sees
  // what the engine saw (was memory-only — Rachel Torres diffed the tab herself). Self-arming K–M.
  //   Trend         rising / falling / steady — this cycle's property/violent shifts
  //   Hotspot       hotspot score when the hood is over the city's hotspot bar, else blank
  //   PressureRatio the hood's mean(property, violent) index ÷ the city median (1 = the city's middle)
  'Trend',
  'Hotspot',
  'PressureRatio',
  // engine.399 (builder 2026-12-12, "A," then "B"): what a reader is shown. Every crime reader sees the
  // reported pair, never IncidentCount / ClearanceRate (the engine's own, still read back each Cycle)
  // or ReportingRate (reported ÷ rate gives the full count back). Self-arming N–P.
  //   ReportedIncidents  the incidents called in this Cycle (true × the citywide reporting signal)
  //   ReportingRate      that signal's rate — the engine's record, dropped from every reader path
  //   ReportedClearance  arrests ÷ ReportedIncidents, written from Phase 4 (careJusticeDemand_), where
  //                      the arrests are made; blank when nothing was reported
  'ReportedIncidents',
  'ReportingRate',
  'ReportedClearance',
  // engine.400 (builder 2026-12-10 "Split by kind"; 2026-12-12 the week's total unchanged, split by the
  // three levels' shares): what the week was made of. Self-arming Q–X.
  //   PropertyIncidents / ViolentIncidents / DisorderIncidents   IncidentCount's three whole numbers (the engine's own)
  //   KindCarry          the split's three signed remainders "p,v,d" (sum 0), read back next Cycle so a
  //                      small hood's violent share is not rounded to 0 every week
  //   ReportedProperty / ReportedViolent / ReportedDisorder      ReportedIncidents' three (what a reader is shown)
  //   ReportedKindCarry  that split's remainders
  'PropertyIncidents',
  'ViolentIncidents',
  'DisorderIncidents',
  'KindCarry',
  'ReportedProperty',
  'ReportedViolent',
  'ReportedDisorder',
  'ReportedKindCarry'
];

// engine.399: the engine's columns no reader is handed (scripts/beatSliceKit.js CRIME_ENGINE_COLS is
// the readers' copy of this list; scripts/beatSlices.test.js pins the two equal).
var CRIME_ENGINE_COLS = ['IncidentCount', 'ClearanceRate', 'ReportingRate',
  'PropertyIncidents', 'ViolentIncidents', 'DisorderIncidents', 'KindCarry', 'ReportedKindCarry']; // engine.400: the full-count kinds and the carries

var CRIME_METRICS_SHEET_NAME = 'Crime_Metrics';

// ============================================================================
// NEIGHBORHOOD CRIME PROFILES
// ============================================================================

/**
 * Base crime profiles per neighborhood.
 * Modifiers affect baseline crime rates (1.0 = average).
 *
 * propertyCrimeMod: Theft, vandalism, burglary
 * violentCrimeMod: Assault, robbery, homicide
 * responseMod: Police response efficiency (higher = faster)
 * baseIncidents: Expected incidents per cycle at equilibrium
 */
// engine.299 Task 7 (builder 2026-10-18, verbatim: "we shouldn't be using real world Oakland as that triggers
// everything after it to use real world Oakland lens to fill in the gaps. These should be aligned to my sims
// reality and allowed to drift as the cycles roll."): the authored per-hood crime numbers are gone. They only
// ever SEEDED a hood with no Crime_Metrics row (engine.212 carries every live hood forward from its own last
// level; engine.237 took responseMod off the per-cycle path), and all 22 live hoods have rows — so no live
// number moves. A hood the map gains tomorrow seeds from its own Neighborhood_Map boom index (crimeProfileFor_).
// The empty table stays as an identifier so a stale reader fails soft, never on a real-Oakland ranking.
var NEIGHBORHOOD_CRIME_PROFILES = {};

// ============================================================================
// ITERATION SET + PROFILE LOOKUP (engine.134 Task 4, S423)
// ============================================================================

/**
 * The hoods the crime engine simulates: the Neighborhood_Map SET seeded at
 * Phase 1 (S.canonHoods.list, ADR-0016) — never the profile table's keys, which
 * is how ghosts (Coliseum, Elmhurst, Montclair) got live crime numbers and five
 * canon hoods got none. Without a ctx.summary seed (the ensure-and-boot path runs
 * before Phase 1) the profile keys are the only set available.
 */
function crimeIterationHoods_(S) {
  if (S && S.canonHoods && S.canonHoods.list && S.canonHoods.list.length) {
    return S.canonHoods.list.slice();
  }
  // engine.299: no authored table to fall back on — the hoods Phase 2 loaded from Neighborhood_Map.
  return (S && S.neighborhoodState) ? Object.keys(S.neighborhoodState) : [];
}

/**
 * Profile for a hood: DERIVED from the hood's
 * Neighborhood_Map boom index (S.neighborhoodState, engine.135 B1) so a hood the
 * ledger gains tomorrow simulates from its own register on day one instead of
 * throwing on profile.propertyCrimeMod. Boom lowers crime a little; a blank
 * boom index reads 0 (the flat register), never a guess.
 */
function crimeProfileFor_(hood, S) {
  // engine.299: every hood's seed is derived from the sim's own Neighborhood_Map boom index (no authored table).
  var ns = S && S.neighborhoodState && S.neighborhoodState[hood];
  var boom = ns && typeof ns.boomIndex === 'number' && isFinite(ns.boomIndex) ? ns.boomIndex : 0;
  var round2 = function(n) { return Math.round(n * 100) / 100; };
  return {
    propertyCrimeMod: round2(1.0 - 0.2 * boom),
    violentCrimeMod: round2(0.8 - 0.2 * boom),
    responseMod: 1.0,
    baseIncidents: Math.max(2, Math.round(5 - 2 * boom)),
    character: 'derived from Neighborhood_Map boom index',
    derived: true
  };
}

// ============================================================================
// SCHEMA MANAGEMENT
// ============================================================================

/**
 * Ensure Crime_Metrics sheet exists with correct headers.
 * Append-safe: only adds missing columns at end.
 *
 * @param {SpreadsheetApp.Spreadsheet} ss - Spreadsheet instance
 * @return {SpreadsheetApp.Sheet} The sheet
 */
function ensureCrimeMetricsSchema_(ss) {
  if (!ss) {
    throw new Error('ensureCrimeMetricsSchema_: spreadsheet required');
  }

  // engine.119: no runtime create — the tab is pre-created; missing header
  // columns still self-arm below (append-only, ≤1× per column).
  var sheet = requireTab_(ss, CRIME_METRICS_SHEET_NAME);

  // Check for missing headers (append-safe)
  var existingHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var missing = [];

  for (var i = 0; i < CRIME_METRICS_HEADERS.length; i++) {
    var h = CRIME_METRICS_HEADERS[i];
    if (existingHeaders.indexOf(h) === -1) {
      missing.push(h);
    }
  }

  if (missing.length > 0) {
    var lastCol = sheet.getLastColumn();
    for (var j = 0; j < missing.length; j++) {
      sheet.getRange(1, lastCol + j + 1).setValue(missing[j]);
    }
  }

  return sheet;
}

// ============================================================================
// DATA ACCESS FUNCTIONS
// ============================================================================

/**
 * Get all crime metrics data.
 *
 * @param {SpreadsheetApp.Spreadsheet} ss - Spreadsheet instance
 * @return {Object} Map of neighborhood -> metrics object
 */
function getCrimeMetrics_(ss) {
  var sheet = ss.getSheetByName(CRIME_METRICS_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) {
    return {};
  }

  var data = sheet.getDataRange().getValues();
  var header = data[0];
  var rows = data.slice(1);

  var idx = function(name) { return header.indexOf(name); };

  var iNeighborhood = idx('Neighborhood');
  var iPropertyCrime = idx('PropertyCrimeIndex');
  var iViolentCrime = idx('ViolentCrimeIndex');
  var iResponseTime = idx('ResponseTimeAvg');
  var iClearanceRate = idx('ClearanceRate');
  var iIncidentCount = idx('IncidentCount');
  var iLastUpdated = idx('LastUpdated');
  var iPropertyLevel = idx('PropertyLevel');   // engine.212 — may be -1 on a tab the ensure has not armed yet
  var iViolentLevel = idx('ViolentLevel');
  var iQolLevel = idx('QolLevel');
  var iKindCarry = idx('KindCarry'), iReportedKindCarry = idx('ReportedKindCarry'); // engine.400 — -1 before the ensure arms them

  var result = {};

  // engine.212: a level cell that is blank / non-numeric reads as null, never 0 — the engine
  // seeds it from the row's last observed index (crimeLevelFrom_), so a fresh column is not a
  // crime-free city.
  var levelOf = function(row, i) {
    if (i < 0) return null;
    var v = row[i];
    if (v === '' || v === null || v === undefined) return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  };

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var neighborhood = String(row[iNeighborhood] || '').trim();
    if (!neighborhood) continue;

    result[neighborhood] = {
      neighborhood: neighborhood,
      propertyCrimeIndex: Number(row[iPropertyCrime]) || 0,
      violentCrimeIndex: Number(row[iViolentCrime]) || 0,
      responseTimeAvg: Number(row[iResponseTime]) || 0,
      clearanceRate: Number(row[iClearanceRate]) || 0,
      incidentCount: Number(row[iIncidentCount]) || 0,
      lastUpdated: Number(row[iLastUpdated]) || 0,
      propertyLevel: levelOf(row, iPropertyLevel),
      violentLevel: levelOf(row, iViolentLevel),
      qolLevel: levelOf(row, iQolLevel),
      kindCarry: iKindCarry >= 0 ? row[iKindCarry] : '',
      reportedKindCarry: iReportedKindCarry >= 0 ? row[iReportedKindCarry] : ''
    };
  }

  return result;
}

// engine.212: one row's persisted values, in CRIME_METRICS_HEADERS order (positional write from
// column A — the ensure appends any missing header at the end, so the order here IS the tab's).
function crimeMetricsRowData_(neighborhood, m, cycle) {
  var lv = function(v) { return (v === null || v === undefined || !isFinite(Number(v))) ? '' : Math.round(Number(v) * 100) / 100; };
  var kc = function(o, k) { return (o && isFinite(Number(o[k]))) ? Number(o[k]) : ''; };
  // a reading is a number, or a numeric string that is not blank — '' / '   ' / null are a missing reading (agy diff F5)
  var reading = function(v) { return (typeof v === 'number' && isFinite(v)) ? v : ((typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) ? Number(v) : ''); };
  return [
    neighborhood,
    m.propertyCrimeIndex || 0,
    m.violentCrimeIndex || 0,
    // engine.400: a missing reading is written blank, never an invented 8 minutes / 35%
    reading(m.responseTimeAvg),
    reading(m.clearanceRate),
    m.incidentCount || 0,
    cycle,
    lv(m.propertyLevel),
    lv(m.violentLevel),
    lv(m.qolLevel),
    m.trend || '',
    (m.hotspotScore === null || m.hotspotScore === undefined) ? '' : m.hotspotScore,
    lv(m.pressureRatio),
    // engine.399: '' when a caller passes no reported fields; the
    // reader clearance is filled into this same array by Phase 4 before Phase 10 writes it
    (m.reportedIncidentCount === null || m.reportedIncidentCount === undefined || !isFinite(Number(m.reportedIncidentCount))) ? '' : Number(m.reportedIncidentCount),
    lv(m.reportingRate),
    (m.reportedClearance === null || m.reportedClearance === undefined) ? '' : m.reportedClearance,
    // engine.400: the kinds — '' when a caller passes none
    kc(m.kinds, 'property'), kc(m.kinds, 'violent'), kc(m.kinds, 'disorder'), m.kindCarry || '',
    kc(m.reportedKinds, 'property'), kc(m.reportedKinds, 'violent'), kc(m.reportedKinds, 'disorder'), m.reportedKindCarry || ''
  ];
}

// ============================================================================
// UPDATE FUNCTIONS
// ============================================================================

/**
 * Batch update crime metrics for multiple neighborhoods.
 * More efficient than individual updates.
 *
 * @param {Object} ctx - Engine context
 * @param {Object} metricsMap - Map of neighborhood -> metrics
 */
function batchUpdateCrimeMetrics_(ctx, metricsMap) {
  var ss = ctx.ss;
  var sheet = ensureCrimeMetricsSchema_(ss);
  var data = sheet.getDataRange().getValues();
  var header = data[0];
  var existingRows = data.slice(1);

  var idx = function(name) { return header.indexOf(name); };
  var iNeighborhood = idx('Neighborhood');

  var cycle = (ctx.summary && ctx.summary.absoluteCycle) || 0;

  // Build existing neighborhood map
  var existingMap = {};
  for (var r = 0; r < existingRows.length; r++) {
    var hood = String(existingRows[r][iNeighborhood] || '').trim();
    if (hood) {
      existingMap[hood] = r + 2; // 1-indexed + header
    }
  }

  var updates = [];
  var appends = [];
  var neighborhoods = Object.keys(metricsMap);

  for (var i = 0; i < neighborhoods.length; i++) {
    var neighborhood = neighborhoods[i];
    var m = metricsMap[neighborhood];

    var rowData = crimeMetricsRowData_(neighborhood, m, cycle); // engine.212: carries the level columns
    // engine.399: the queued intent holds this array by reference (writeIntents.js createWriteIntent_),
    // so Phase 4 fills ReportedClearance into it — for an update and an appended hood alike
    if (ctx.summary) {
      ctx.summary.crimeMetricsRowCells = ctx.summary.crimeMetricsRowCells || {};
      ctx.summary.crimeMetricsRowCells[neighborhood] = rowData;
    }

    if (existingMap[neighborhood]) {
      updates.push({ row: existingMap[neighborhood], data: rowData });
    } else {
      appends.push(rowData);
    }
  }

  // Execute updates
  for (var u = 0; u < updates.length; u++) {
    if (typeof queueRangeIntent_ === 'function') {
      queueRangeIntent_(ctx, CRIME_METRICS_SHEET_NAME, updates[u].row, 1, [updates[u].data],
        'batch update crime metrics', 'neighborhoods', 100);
    } else {
      sheet.getRange(updates[u].row, 1, 1, updates[u].data.length).setValues([updates[u].data]);
    }
  }

  // Execute appends
  if (appends.length > 0) {
    if (typeof queueBatchAppendIntent_ === 'function') {
      queueBatchAppendIntent_(ctx, CRIME_METRICS_SHEET_NAME, appends,
        'batch append crime metrics', 'neighborhoods', 100);
    } else {
      for (var a = 0; a < appends.length; a++) {
        sheet.appendRow(appends[a]);
      }
    }
  }
}

// ============================================================================
// CRIME EVENT DETECTION (for story signals)
// ============================================================================

/**
 * Calculate crime shifts between two snapshots.
 * Returns significant changes for story generation.
 *
 * @param {Object} prevMetrics - Previous cycle metrics
 * @param {Object} currMetrics - Current cycle metrics
 * @return {Array} Array of shift objects
 */
function calculateCrimeShifts_(prevMetrics, currMetrics) {
  var shifts = [];
  var THRESHOLD = 5; // 5-point change considered significant

  var neighborhoods = Object.keys(currMetrics);

  for (var i = 0; i < neighborhoods.length; i++) {
    var hood = neighborhoods[i];
    var prev = prevMetrics[hood] || { propertyCrimeIndex: 50, violentCrimeIndex: 50 };
    var curr = currMetrics[hood];

    var propertyDelta = curr.propertyCrimeIndex - prev.propertyCrimeIndex;
    var violentDelta = curr.violentCrimeIndex - prev.violentCrimeIndex;
    var responseDelta = curr.responseTimeAvg - (prev.responseTimeAvg || 8);

    if (Math.abs(propertyDelta) >= THRESHOLD) {
      shifts.push({
        neighborhood: hood,
        metric: 'propertyCrime',
        direction: propertyDelta > 0 ? 'increase' : 'decrease',
        magnitude: Math.abs(propertyDelta),
        newValue: curr.propertyCrimeIndex
      });
    }

    if (Math.abs(violentDelta) >= THRESHOLD) {
      shifts.push({
        neighborhood: hood,
        metric: 'violentCrime',
        direction: violentDelta > 0 ? 'increase' : 'decrease',
        magnitude: Math.abs(violentDelta),
        newValue: curr.violentCrimeIndex
      });
    }

    if (Math.abs(responseDelta) >= 1) { // 1 minute change significant
      shifts.push({
        neighborhood: hood,
        metric: 'responseTime',
        direction: responseDelta > 0 ? 'slower' : 'faster',
        magnitude: Math.abs(responseDelta),
        newValue: curr.responseTimeAvg
      });
    }
  }

  return shifts;
}
