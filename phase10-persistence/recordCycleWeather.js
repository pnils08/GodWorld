/**
 * ============================================================================
 * recordCycleWeather_ v1.2 - Write-Intent Based
 * ============================================================================
 *
 * Writes weather data to centralized Cycle_Weather sheet.
 * This is the single source of truth for weather by cycle.
 * Uses V3 write-intents model for persistence.
 *
 * v1.2 Changes:
 * - Uses queueAppendIntent_ instead of direct appendRow
 * - Full dryRun/replay mode support
 * - ES5 compatible
 *
 * Schema:
 *   CycleID | Type | Temp | Impact | Advisory | Comfort | Mood | Alerts
 *
 * Other ledgers may still embed weather for self-contained readability,
 * but this sheet is the canonical source for historical weather lookups.
 *
 * ============================================================================
 */

var CYCLE_WEATHER_HEADERS = [
  'CycleID',      // Cycle number
  'Type',         // clear, fog, rain, storm, heatwave, etc.
  'Temp',         // Temperature in Fahrenheit
  'Impact',       // Mood modifier (1.0 = neutral)
  'Advisory',     // Alert text if any
  'Comfort',      // Comfort index 0-1
  'Mood',         // Primary mood effect
  'Alerts',       // Active weather alerts (comma-separated)
  'Streak',       // Current weather streak count
  'StreakType',   // Type of streak (rain, hot, etc.)
  'Timestamp'     // When recorded
];


/**
 * Records weather for the current cycle to Cycle_Weather sheet
 * v1.2: Uses write-intents model
 * @param {Object} ctx - Engine context with ss and summary
 */
function recordCycleWeather_(ctx) {
  var ss = ctx.ss;
  var S = ctx.summary;

  if (!S || !S.weather) {
    Logger.log('recordCycleWeather_: No weather data to record');
    return;
  }

  // Initialize persist context if needed
  if (!ctx.persist) {
    initializePersistContext_(ctx);
  }

  var weather = S.weather;
  var weatherSum = S.weatherSummary || {};
  var tracking = S.weatherTracking || {};
  var cycleId = S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;

  // Ensure sheet exists with headers
  var sheet = ensureCycleWeatherSheet_(ss);
  if (!sheet) {
    Logger.log('recordCycleWeather_: Could not create/access Cycle_Weather sheet');
    return;
  }

  // Check if this cycle already has a weather record (avoid duplicates)
  // Uses TextFinder for performance - avoids reading entire sheet
  var found = sheet.createTextFinder(String(cycleId)).matchEntireCell(true).findNext();
  if (found && found.getColumn() === 1) {
    Logger.log('recordCycleWeather_: Cycle ' + cycleId + ' already recorded, skipping');
    // agy F3 (2026-12-17): the hood rows keep their own guard — a re-run fills a Cycle whose hood rows never landed.
    recordNeighborhoodWeather_(ctx, cycleId);
    return;
  }

  // Build advisory text from alerts
  var alerts = tracking.activeAlerts || weatherSum.alerts || [];
  var advisory = '';
  if (alerts.length > 0) {
    var alertTexts = [];
    for (var i = 0; i < alerts.length; i++) {
      alertTexts.push(alerts[i].replace(/_/g, ' ').toUpperCase());
    }
    advisory = alertTexts.join('; ');
  }

  // Build row
  var row = [
    cycleId,                                    // CycleID
    weather.type || 'clear',                    // Type
    weather.temp || weather.temperature || 65,  // Temp
    weather.impact || 1.0,                      // Impact
    advisory,                                   // Advisory
    weatherSum.comfort || 0.5,                  // Comfort
    weatherSum.mood || 'neutral',               // Mood
    alerts.join(', '),                          // Alerts
    tracking.currentStreak || 1,                // Streak
    tracking.streakType || weather.type,        // StreakType
    inWorldStamp_(ctx)                       // Timestamp (native Date for Sheets)
  ];

  // Queue append intent
  queueAppendIntent_(
    ctx,
    'Cycle_Weather',
    row,
    'Record weather for cycle ' + cycleId + ' - ' + weather.type,
    'world',
    100
  );

  Logger.log('recordCycleWeather_ v1.2: Queued weather for cycle ' + cycleId +
             ' - ' + weather.type + ' ' + (weather.temp || 65) + '°F');

  // engine.374: the same Cycle's weather by neighborhood, behind its own
  // duplicate guard on Neighborhood_Weather (agy F3).
  recordNeighborhoodWeather_(ctx, cycleId);
}


/**
 * engine.374 — Neighborhood_Weather: one row per canon hood per Cycle, the
 * hood's own sky from applyWeatherModel_ PART 6 (S.neighborhoodWeather).
 * Append-only, Cycle-stamped. The tab is created with its header by an ensure
 * intent on the first fire that writes it (the engine.349 Dial_Pulse pattern);
 * nothing needs pre-creating.
 *
 * Schema:
 *   CycleID | Neighborhood | WeatherZone | Type | Temp | Visibility | Streak | StreakType | Front | Timestamp
 */
var NEIGHBORHOOD_WEATHER_TAB = 'Neighborhood_Weather';
var NEIGHBORHOOD_WEATHER_HEADERS = [
  'CycleID',      // Cycle number
  'Neighborhood', // canon hood (Neighborhood_Map)
  'WeatherZone',  // the hood's Neighborhood_Map.WeatherZone
  'Type',         // the hood's sky this Cycle (fog, clear, mild, hot, rain …)
  'Temp',         // °F
  'Visibility',   // miles (fog 1-6, clear 10)
  'Streak',       // Cycles in a row the hood's zone has had this kind of sky
  'StreakType',   // that kind (clear, fog, overcast, hot, rain, cold, wind)
  'Front',        // the city's front this Cycle (Cycle_Weather's week)
  'Timestamp'     // in-world stamp
];

function recordNeighborhoodWeather_(ctx, cycleId) {
  var S = ctx.summary || {};
  var nhw = S.neighborhoodWeather || {};
  var hoods = Object.keys(nhw);
  if (hoods.length === 0) {
    // Phase2-Weather threw before PART 6 (safePhaseCall_ logged it): no hood sky exists to keep.
    Logger.log('recordNeighborhoodWeather_: no S.neighborhoodWeather for cycle ' + cycleId + ' — nothing queued');
    return 0;
  }
  // agy F3: Neighborhood_Weather's own guard, on its CycleID column only.
  var nwSheet = ctx.ss && ctx.ss.getSheetByName(NEIGHBORHOOD_WEATHER_TAB);
  if (nwSheet && nwSheet.getLastRow() > 1 &&
      nwSheet.getRange(2, 1, nwSheet.getLastRow() - 1, 1).createTextFinder(String(cycleId)).matchEntireCell(true).findNext()) {
    Logger.log('recordNeighborhoodWeather_: cycle ' + cycleId + ' already on ' + NEIGHBORHOOD_WEATHER_TAB + ', skipping');
    return 0;
  }
  var front = (S.weather && S.weather.frontState) || '';
  var stamp = inWorldStamp_(ctx);
  var rows = [];
  for (var i = 0; i < hoods.length; i++) {
    var h = hoods[i];
    var w = nhw[h] || {};
    rows.push([
      cycleId,
      h,
      w.weatherZone || '',
      w.type || '',
      w.temp,
      w.visibility,
      w.streak,
      w.streakType || '',
      front,
      stamp
    ]);
  }
  queueEnsureTabIntent_(ctx, NEIGHBORHOOD_WEATHER_TAB, NEIGHBORHOOD_WEATHER_HEADERS, 'engine.374 neighborhood weather tab', 'world');
  queueBatchAppendIntent_(ctx, NEIGHBORHOOD_WEATHER_TAB, rows,
    'engine.374 weather by neighborhood for cycle ' + cycleId, 'world', 100);
  Logger.log('recordNeighborhoodWeather_: queued ' + rows.length + ' hood rows for cycle ' + cycleId);
  return rows.length;
}


/**
 * Ensures Cycle_Weather sheet exists with proper headers
 * @param {SpreadsheetApp.Spreadsheet} ss
 * @returns {SpreadsheetApp.Sheet}
 */
function ensureCycleWeatherSheet_(ss) {
  return requireTab_(ss, 'Cycle_Weather'); // engine.119: no runtime create
}


/**
 * Looks up weather for a specific cycle from Cycle_Weather sheet
 * @param {SpreadsheetApp.Spreadsheet} ss
 * @param {number} cycleId - The cycle to look up
 * @returns {Object|null} Weather data or null if not found
 */
function getWeatherForCycle_(ss, cycleId) {
  var sheet = ss.getSheetByName('Cycle_Weather');
  if (!sheet) return null;

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return null;

  var headers = data[0];

  var targetCycle = Number(cycleId);
  for (var i = 1; i < data.length; i++) {
    if (Number(data[i][0]) === targetCycle) {
      var weather = {};
      for (var j = 0; j < headers.length; j++) {
        weather[headers[j]] = data[i][j];
      }
      return weather;
    }
  }

  return null;
}


/**
 * Gets weather history for a range of cycles
 * @param {SpreadsheetApp.Spreadsheet} ss
 * @param {number} startCycle - First cycle to include
 * @param {number} endCycle - Last cycle to include
 * @returns {Array} Array of weather objects
 */
function getWeatherHistory_(ss, startCycle, endCycle) {
  var sheet = ss.getSheetByName('Cycle_Weather');
  if (!sheet) return [];

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  var headers = data[0];
  var history = [];
  var start = Number(startCycle);
  var end = Number(endCycle);

  for (var i = 1; i < data.length; i++) {
    var cycleId = Number(data[i][0]);
    if (cycleId >= start && cycleId <= end) {
      var weather = {};
      for (var j = 0; j < headers.length; j++) {
        weather[headers[j]] = data[i][j];
      }
      history.push(weather);
    }
  }

  // Sort by cycle
  history.sort(function(a, b) {
    return a.CycleID - b.CycleID;
  });

  return history;
}
