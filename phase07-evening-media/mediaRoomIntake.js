/**
 * ============================================================================
 * MEDIA ROOM INTAKE v2.7
 * ============================================================================
 *
 * Aligned with MEDIA_ROOM_INSTRUCTIONS v2.0 and GodWorld Calendar v1.0
 *
 * v2.7 Changes (S184 — ENGINE_REPAIR Row 15):
 * - citizenFameTracker retired. The cross-tab fame propagator was a no-op
 *   for many cycles because the expected columns (FameScore, MediaMentions,
 *   FameTrend, etc.) were never added to Simulation_Ledger / Generic_Citizens
 *   / Chicago_Citizens; tracker logged "FameScore column not found" and
 *   returned. The signal it tried to compute is already covered by the tier
 *   system + UsageCount (SL appearance counter, drives tier promotion) +
 *   EmergenceCount (GC, drives generic → SL promotion). Cultural_Ledger keeps
 *   its own independent FameScore — that system is live and read by
 *   recordMediaLedger / compileHandoff / citizenContextBuilder.
 *
 * v2.5 Enhancements:
 * - routeCitizenUsageToIntake_: Routes Citizen_Media_Usage rows to Intake (new)
 *   or Advancement_Intake1 (existing) based on Simulation_Ledger lookup.
 *   Uses separate "Routed" column so processMediaUsage_ (Phase 5) still sees
 *   unprocessed rows for usage counting and tier promotions.
 * - Wired into processAllIntakeSheets_ after processCitizenUsageIntake_
 * - Handles backlog: all unrouted rows processed on first run
 *
 * v2.4 Enhancements:
 * - Storyline lifecycle: "resolved" type in Storyline_Intake now finds and
 *   closes matching active storylines in Storyline_Tracker instead of appending
 * - Continuity pipeline removed: Continuity_Loop and Continuity_Intake eliminated.
 *   Direct quotes from edition route to LifeHistory_Log. All other continuity
 *   notes stay in the edition text for auditing only — no sheet storage.
 * - Template alignment: CYCLE_PULSE_TEMPLATE v1.2 pipe-separated format
 *
 * v2.3 Enhancements:
 * - processMediaIntake_(ctx): Engine-callable entry point for Phase 11
 * - processAllIntakeSheets_(): Shared processing logic
 * - Consolidated: processMediaIntake.js (v2.1) deleted — this is the single processor
 *
 * v2.2 Enhancements:
 * - Raw citizen usage log parsing (paste full log, auto-route)
 * - Citizen existence check against Simulation_Ledger
 * - Automatic routing: New → Intake, Existing → Advancement_Intake
 * - Category detection: UNI (Universe/athletes), MED (Media), CIV (Civic)
 * - Quote extraction to LifeHistory_Log
 * - Full demographic parsing (age, neighborhood, occupation)
 *
 * v2.1 Enhancements:
 * - Calendar columns in all output sheets
 * - getCurrentCalendarContext_() helper
 * - Calendar signal sources (holiday, first-friday, creation-day)
 * - Calendar story types (holiday, festival)
 * - Calendar context in Media_Ledger
 * - Upgrade functions for existing sheets
 *
 * Handles four intake streams from Media Room:
 * 1. Article Table → cultural mentions to Media_Ledger (Press_Drafts removed S98)
 * 2. Storylines Carried Forward — RETIRED engine.266 (Storyline_Tracker discontinued)
 * 3. Citizen Usage Log → Citizen_Media_Usage (12 columns)
 * 4. Continuity Notes → LifeHistory_Log (direct quotes only; everything else is audit-only in edition)
 *
 * SETUP:
 * 1. Add to Simulation_Narrative Apps Script
 * 2. Run setupMediaIntakeV2() once to create all sheets
 * 3. After each cycle: paste Media Room outputs, run processMediaIntakeV2()
 *
 * ============================================================================
 */

// ════════════════════════════════════════════════════════════════════════════
// MAIN PROCESSING FUNCTIONS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Engine-callable function — called from Phase 11 in godWorldEngine2.js.
 * Processes all unprocessed rows in the four intake sheets.
 * @param {Object} ctx - Engine context (ctx.ss, ctx.config.cycleCount)
 */
function processMediaIntake_(ctx) {
  var ss = ctx.ss;
  var cycle = ctx.config.cycleCount || 0;
  var cal = getCurrentCalendarContext_(ctx);

  Logger.log('processMediaIntake_ v2.6: Starting intake processing for cycle ' + cycle);

  // Phase 42 §5.6: pass ctx so SL-reader sub-functions can route via ctx.ledger.
  var results = processAllIntakeSheets_(ctx, ss, cycle, cal);

  ctx.summary.intakeProcessed = results;

  var routing = results.citizenRouting || {};
  var fame = results.fameTracking || {};
  Logger.log('processMediaIntake_ v2.6: Complete. ' +
    'Articles: ' + results.articles +
    ', Citizens: ' + results.citizenUsage +
    ', Routed: ' + (routing.routed || 0) +
    ' (new: ' + (routing.newCitizens || 0) + ', existing: ' + (routing.existingCitizens || 0) + ')' +
    ', Fame: ' + (fame.processed || 0) + ' mentions → ' + (fame.simulationUpdates || 0) + ' updates');

  return results;
}


/**
 * Menu-callable function — run manually from Apps Script UI.
 * No underscore = visible in script menu.
 */
function processMediaIntakeV2() {

  var ss = openSimSpreadsheet_(); // v2.14: Use configured spreadsheet ID
  var cycle = getCurrentCycleFromConfig_(ss);
  // Manual menu path — no engine ctx; calendar context defaults to empty.
  // Engine-driven processMediaIntake_ above passes real ctx.
  var cal = getCurrentCalendarContext_(null);

  // Manual path — no ctx.ledger. Sub-functions fall back to direct sheet read.
  var results = processAllIntakeSheets_(null, ss, cycle, cal);

  var routing = results.citizenRouting || {};
  var fame = results.fameTracking || {};

  var summary = 'Media Intake v2.6 Complete:\n' +
    '- Articles: ' + results.articles + '\n' +
    '- Citizen Usage: ' + results.citizenUsage + '\n' +
    '- Routed: ' + (routing.routed || 0) + ' (new: ' + (routing.newCitizens || 0) + ', existing: ' + (routing.existingCitizens || 0) + ')\n' +
    '- Fame Tracking: ' + (fame.processed || 0) + ' mentions → ' + (fame.simulationUpdates || 0) + ' updates, ' + (fame.genericPromotions || 0) + ' promotions\n' +
    '- Holiday: ' + cal.holiday + '\n' +
    '- Sports: ' + cal.sportsSeason;

  Logger.log(summary);
  SpreadsheetApp.getUi().alert(summary);

  return results;
}


/**
 * Shared processing logic — called by both processMediaIntake_(ctx) and processMediaIntakeV2().
 * @param {Object|null} ctx - Engine context (cycle path) or null (manual menu).
 */
function processAllIntakeSheets_(ctx, ss, cycle, cal) {
  var results = {
    articles: 0,
    citizenUsage: 0
  };

  results.articles = processArticleIntake_(ss, cycle, cal);
  results.citizenUsage = processCitizenUsageIntake_(ss, cycle, cal, ctx);
  results.citizenRouting = routeCitizenUsageToIntake_(ctx, ss, cycle, cal);

  // v2.7 (S184 — Row 15): citizenFameTracker retired. Tier system + UsageCount
  // + EmergenceCount cover the same signal. Cultural_Ledger fame intact.

  // Continuity pipeline removed — quotes route to LifeHistory_Log via
  // parseContinuityNotes_ in parseMediaRoomMarkdown.js during parse step.

  return results;
}


// ════════════════════════════════════════════════════════════════════════════
// v2.2: CALENDAR CONTEXT HELPER (S203 — read from ctx.summary, not sheet)
// ════════════════════════════════════════════════════════════════════════════
// S203 [engine-sheet] header-drift detector + caller-graph audit found this
// helper had been silent-failing since v1.1: it read calendar fields from the
// World_Population sheet, but those columns were never added to that sheet's
// schema. Every caller (line ~80, ~110, ~1430+) has been operating on
// defaults — calendar/holiday/sportsSeason routing data lost for many cycles.
// Phase 1 advanceSimulationCalendar_ populates ctx.summary fresh each cycle
// (S.season/holiday/holidayPriority/isFirstFriday/isCreationDay + Phase 2
// applySportsSeason adds S.sportsSeason). Read from there directly.

/**
 * Gets current calendar context from ctx.summary (post-Phase-1 / -Phase-2).
 * Returns defaults when ctx is unavailable (manual menu paths).
 *
 * @param {Object|null} ctx - Engine context with ctx.summary, or null.
 */
function getCurrentCalendarContext_(ctx) {
  var defaults = {
    season: '',
    holiday: 'none',
    holidayPriority: 'none',
    isFirstFriday: false,
    isCreationDay: false,
    sportsSeason: 'off-season',
    month: 0,
    simYear: 0
  };

  try {
    if (!ctx || !ctx.summary) return defaults;
    var S = ctx.summary;
    return {
      season: S.season || defaults.season,
      holiday: S.holiday || defaults.holiday,
      holidayPriority: S.holidayPriority || defaults.holidayPriority,
      isFirstFriday: !!S.isFirstFriday,
      isCreationDay: !!S.isCreationDay,
      sportsSeason: S.sportsSeason || defaults.sportsSeason,
      month: Number(S.simMonth || S.month) || defaults.month,
      simYear: Number(S.simYear) || defaults.simYear
    };

  } catch (e) {
    Logger.log('getCurrentCalendarContext_ ERROR: ' + e.message);
    return defaults;
  }
}


// ════════════════════════════════════════════════════════════════════════════
// 1. ARTICLE TABLE PROCESSING
// ════════════════════════════════════════════════════════════════════════════

function processArticleIntake_(ss, cycle, cal) {

  var intakeSheet = ss.getSheetByName('Media_Intake');
  if (!intakeSheet) return 0;

  var data = intakeSheet.getDataRange().getValues();
  var drafts = [], draftIdx = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];

    // Skip empty or processed rows
    if (!row[0] && !row[1] && !row[2]) continue;
    if (row[6] === 'processed') continue;

    drafts.push({
      reporter: row[0] || 'Unknown',
      storyType: row[1] || 'general',
      signalSource: row[2] || 'editorial',
      headline: row[3] || '',
      articleText: row[4] || '',
      culturalMentions: row[5] || ''
    });
    draftIdx.push(i);
  }

  if (drafts.length === 0) return 0;

  // Press_Drafts tab removed S98 — drafts are processed in-memory only.
  // Cultural mentions still route to Media_Ledger below.

  // Process cultural mentions → Media_Ledger
  for (var k = 0; k < drafts.length; k++) {
    var draft = drafts[k];
    if (draft.culturalMentions) {
      var mentions = draft.culturalMentions.split(',');
      for (var m = 0; m < mentions.length; m++) {
        var name = mentions[m].trim();
        if (name) {
          logCulturalMention_(ss, cycle, draft.reporter, name, cal);
        }
      }
    }
  }

  // engine.285 (4/6): marked processed AFTER the mentions land (was before — a kill in
  // between lost them); a kill now can repeat a mention, never drop one.
  markRowRuns_(intakeSheet, draftIdx, 7, 'processed');

  return drafts.length;
}


// ════════════════════════════════════════════════════════════════════════════
// 2. STORYLINES CARRIED FORWARD — RETIRED (engine.266)
// ════════════════════════════════════════════════════════════════════════════
// processStorylineIntake_ moved Storyline_Intake rows into Storyline_Tracker.
// Both tabs belong to the discontinued storyline system; Storyline_Ledger is
// fed from article sidecars by scripts/cron-saturday-run.js step 6b.


// ════════════════════════════════════════════════════════════════════════════
// 3. CITIZEN USAGE LOG
// ════════════════════════════════════════════════════════════════════════════

function processCitizenUsageIntake_(ss, cycle, cal, ctx) {

  var intakeSheet = ss.getSheetByName('Citizen_Usage_Intake');
  if (!intakeSheet) return 0;

  var data = intakeSheet.getDataRange().getValues();
  // engine.318: columns by header name. Live carries POPID in B (the retired Node
  // writer appended by name), so the positional read took the POPID for the type
  // and marked Reporter processed. A missing column throws before any write.
  var col = usageIntakeColumns_(data[0] || []);
  var usages = [], usageIdx = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];

    // Skip empty or processed
    if (!row[col.CitizenName]) continue;
    if (row[col.Status] === 'processed') continue;

    usages.push({
      citizenName: row[col.CitizenName] || '',
      usageType: row[col.UsageType] || 'mentioned',  // mentioned / quoted / profiled / featured
      context: row[col.Context] || '',
      reporter: row[col.Reporter] || ''
    });
    usageIdx.push(i);
  }

  if (usages.length === 0) return 0;

  // Write to Citizen_Media_Usage (v2.1: 12 columns with calendar)
  var usageSheet = ensureCitizenMediaUsage_(ss);
  var now = 'C' + cycle; // S290 in-world, not wall-clock (engine.44)

  var rows = [];
  var seen = [];   // infrastructure.22: the profiled / featured usages, for the citizen's own line below
  for (var j = 0; j < usages.length; j++) {
    var u = usages[j];
    rows.push([
      now,                    // A  Timestamp
      cycle,                  // B  Cycle
      u.citizenName,          // C  CitizenName
      u.usageType,            // D  UsageType
      u.context,              // E  Context
      u.reporter,             // F  Reporter
      // v2.1: Calendar columns
      cal.season,             // G  Season
      cal.holiday,            // H  Holiday
      cal.holidayPriority,    // I  HolidayPriority
      cal.isFirstFriday,      // J  IsFirstFriday
      cal.isCreationDay,      // K  IsCreationDay
      cal.sportsSeason        // L  SportsSeason
    ]);

    // infrastructure.22 (owner 2026-12-13): a profiled / featured usage no longer queues an
    // Advancement_Intake1 row (flagCitizenForTierReview_ wrote [full name, …, 'pending', note] into
    // First / Middle / Last / RoleType / Tier / ClockMode / CIV / MED — held as incomplete, or minted
    // as a second person). The citizen gets one line on their own record instead (writeMediaSeenLines_).
    if (MEDIA_SEEN_LINES_.hasOwnProperty(u.usageType)) seen.push(u);
  }

  // engine.312 R2.1(a): this copy carries no print check (arbitrary intake
  // types), so each row names its source — 'media-room' scores no fame
  // (paperFameDelta_). One write per batch: the row runs out to the Source
  // column, the cells between blank as on any new row. The header self-arms
  // like Phase 5's (schema-setup).
  var usageHeader = usageSheet.getRange(1, 1, 1, Math.max(1, usageSheet.getLastColumn())).getValues()[0];
  var srcIdx = -1;
  for (var hi = 0; hi < usageHeader.length; hi++) if (String(usageHeader[hi]).trim() === 'Source') srcIdx = hi;
  if (srcIdx < 0) {
    srcIdx = Math.max(usageHeader.length, 12);
    usageSheet.getRange(1, srcIdx + 1).setValue('Source');
  }
  for (var rw = 0; rw < rows.length; rw++) {
    while (rows[rw].length < srcIdx) rows[rw].push('');
    rows[rw][srcIdx] = 'media-room';
  }

  var startRow = usageSheet.getLastRow() + 1;
  usageSheet.getRange(startRow, 1, rows.length, srcIdx + 1).setValues(rows);
  // infrastructure.22: the lines go after the usage rows land and before the processed mark, so a
  // kill repeats them (the cell check skips a line already there), never drops them. A failure here
  // is logged and never holds the mark — an unmarked batch re-lands its usage rows next run.
  if (seen.length) {
    try {
      writeMediaSeenLines_(ctx, ss, seen, cycle);
    } catch (seenErr) {
      Logger.log('writeMediaSeenLines_ ERROR: ' + seenErr.message);
      if (ctx && typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase11-MediaSeenLines', seenErr);
    }
  }
  // engine.285 (4/6): marked processed AFTER the usage rows land (was before — a kill in
  // between lost them); a kill now can repeat a usage, never drop one.
  markRowRuns_(intakeSheet, usageIdx, col.Status + 1, 'processed');

  return usages.length;
}

/**
 * engine.318: Citizen_Usage_Intake's columns by exact header name, for its reader
 * (above) and its writer (parseCitizenUsage_). Throws on a missing one — no
 * positional fallback.
 */
function usageIntakeColumns_(header) {
  var names = ['CitizenName', 'UsageType', 'Context', 'Reporter', 'Status'];
  var col = {}, missing = [];
  for (var k = 0; k < names.length; k++) {
    var at = -1;
    for (var h = 0; h < header.length; h++) if (String(header[h]).trim() === names[k]) { at = h; break; }
    if (at < 0) missing.push(names[k]); else col[names[k]] = at;
  }
  if (missing.length) throw new Error('Citizen_Usage_Intake: no ' + missing.join(' / ') + ' column (engine.318 reads it by header name)');
  return col;
}


// ════════════════════════════════════════════════════════════════════════════
// 3B. CITIZEN USAGE ROUTING (v2.5)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Route unrouted Citizen_Media_Usage rows to Intake (new) or Advancement_Intake1 (existing).
 * Uses a separate "Routed" column so processMediaUsage_ (Phase 5) still sees rows
 * for usage counting and tier promotions via the "Processed" column.
 *
 * @param {Spreadsheet} ss
 * @param {number} cycle
 * @param {Object} cal - Calendar context
 * @return {{ routed: number, newCitizens: number, existingCitizens: number }}
 */
function routeCitizenUsageToIntake_(ctx, ss, cycle, cal) {
  var results = { routed: 0, newCitizens: 0, existingCitizens: 0 };

  var usageSheet = ss.getSheetByName('Citizen_Media_Usage');
  if (!usageSheet) return results;

  var data = usageSheet.getDataRange().getValues();
  if (data.length < 2) return results;

  var headers = data[0];

  // Find or create Routed column
  var routedCol = -1;
  for (var h = 0; h < headers.length; h++) {
    if (String(headers[h]).trim() === 'Routed') { routedCol = h; break; }
  }
  if (routedCol < 0) {
    routedCol = headers.length;
    usageSheet.getRange(1, routedCol + 1).setValue('Routed');
  }

  // Find CitizenName and UsageType columns
  var nameCol = -1;
  var usageTypeCol = -1;
  var contextCol = -1;
  for (var c = 0; c < headers.length; c++) {
    var hdr = String(headers[c]).trim();
    if (hdr === 'CitizenName' || hdr === 'Name') nameCol = c;
    if (hdr === 'UsageType') usageTypeCol = c;
    if (hdr === 'Context') contextCol = c;
  }
  if (nameCol < 0) return results;

  // Phase 42 §5.6: cycle path reads via ctx.ledger; manual path falls back to sheet.
  var ledgerData;
  if (ctx && ctx.ledger) {
    ledgerData = [ctx.ledger.headers].concat(ctx.ledger.rows);
  } else {
    var ledger = ss.getSheetByName('Simulation_Ledger');
    ledgerData = ledger ? ledger.getDataRange().getValues() : [];
  }

  // engine.58 (S320): GC-aware routing — a name already in the Generic_Citizens
  // waiting room must NOT route to Intake as "new": processMediaUsage_ already
  // ticks its EmergenceCount from this same usage row, and an Intake route
  // would double-count the mention (and pre-S320 it direct-minted a duplicate
  // SL citizen — the double-entry bug).
  var gcNames = {};
  var gcTab = ss.getSheetByName('Generic_Citizens');
  if (gcTab) {
    var gcData = gcTab.getDataRange().getValues();
    var gcF = gcData[0].indexOf('First'), gcL = gcData[0].indexOf('Last');
    for (var gj = 1; gj < gcData.length; gj++) {
      var gnk = String(gcData[gj][gcF] || '').trim().toLowerCase() + ' ' +
                String(gcData[gj][gcL] || '').trim().toLowerCase();
      if (gnk.trim()) gcNames[gnk] = true;
    }
  }

  // Get target sheets
  var intakeSheet = ss.getSheetByName('Intake');
  var advSheet = requireTab_(ss, 'Advancement_Intake1'); // engine.119: no runtime create (Phase 11)

  // engine.285 (4/6): routes are buffered, then written as ONE block per target
  // (advancementLogBuffer_, Phase 5's writer: tail fixed, setValues under retry — a
  // timed-out-but-landed block is rewritten in place, never doubled), then the Routed
  // marks in contiguous runs — was an appendRow + a mark
  // per row, 2N calls in Phase 11. A row is marked only after its block landed (S302).
  // Exactly-once across a kill between the block and the marks needs a receipt the
  // Phase-5 consumer honours (it clears consumed rows, so the target cannot be searched):
  // engine.95's Phase-11 receipts.
  var advBuf = advancementLogBuffer_(advSheet, 'Advancement_Intake1 media routes');
  var newBuf = advancementLogBuffer_(intakeSheet, 'Intake media routes');
  var advSrc = [], newSrc = [], markOnly = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];

    // Skip already routed
    if (routedCol < row.length && row[routedCol] === 'Y') continue;

    var citizenName = nameCol >= 0 ? String(row[nameCol] || '').trim() : '';
    if (!citizenName) continue;

    var usageType = usageTypeCol >= 0 ? String(row[usageTypeCol] || '').trim() : '';
    var context = contextCol >= 0 ? String(row[contextCol] || '').trim() : '';

    var nameParts = splitName_(citizenName);
    // Live C106–C109: "Dr. Lila Mezran" split to First "Dr." / Last "Lila Mezran", missed
    // the ledger, and filed a new-citizen Intake row the processor parks in review — every
    // cycle. One leading honorific comes off when a first and last remain behind it; a
    // two-token name is left alone ("Deacon Seymour" is a first name, not a title).
    if (citizenName.split(/\s+/).length >= 3 && typeof splitUsageName_ === 'function') {
      var strippedParts = splitUsageName_(citizenName);
      if (strippedParts) nameParts = strippedParts;
    }
    // engine.304 D10: a citizen's own words about family were counted as the background citizen's usage by
    // processMediaUsage_; they are not a media appearance and route nowhere.
    if (typeof isFamilyUsage_ === 'function' && isFamilyUsage_(usageType)) {
      results.familySkipped = (results.familySkipped || 0) + 1;
      markOnly.push(i);
      continue;
    }
    var exists = citizenExistsInLedger_(ledgerData, nameParts.first, nameParts.last);

    if (exists) {
      // Existing citizen → Advancement_Intake1
      if (advSheet) {
        advSrc.push(i);
        advBuf.sheet.appendRow([
          nameParts.first,          // A: First
          '',                       // B: Middle
          nameParts.last,           // C: Last
          '',                       // D: RoleType (keep existing)
          '',                       // E: Tier (keep existing)
          '',                       // F: ClockMode (keep existing)
          '',                       // G: CIV
          '',                       // H: MED
          '',                       // I: UNI
          'Media usage C' + cycle + ' (' + usageType + '): ' + describeUsageContext_(context) // J: Notes — engine.163: in-world text, never the packet stem
        ]);
      }
    } else if (gcNames[nameParts.first.toLowerCase() + ' ' + nameParts.last.toLowerCase()]) {
      // engine.58: GC citizen — emergence already counted by processMediaUsage_
      // from this usage row; no Intake route, no duplicate. Mark routed.
      results.gcSkipped = (results.gcSkipped || 0) + 1;
      markOnly.push(i);
    } else {
      // New citizen → Intake (engine.51 lean shape; processor routes to GC —
      // engine.58: Intake no longer direct-mints SL rows)
      if (intakeSheet) {
        newSrc.push(i);
        appendLeanIntakeRow_(newBuf.sheet, {
          first: nameParts.first,
          last: nameParts.last,
          notes: 'Introduced via Media Room C' + cycle + '. ' + describeUsageContext_(context) // engine.163: same seam, in-world text
        });
      }
    }
  }

  // S302 data-loss guard: only mark Routed when the row actually landed —
  // the old unconditional mark discarded every new-citizen mention while
  // the Intake tab didn't exist (research §12.7 / engine.51 discovery).
  // Each target's rows are marked as soon as ITS block lands — an Intake failure never
  // leaves the Advancement rows that already landed unmarked (codex 2026-10-16).
  var markRouted = function(idx) { markRowRuns_(usageSheet, idx, routedCol + 1, 'Y'); results.routed += idx.length; };
  if (advSrc.length) { advBuf.flush(); results.existingCitizens += advSrc.length; }
  markRouted(markOnly.concat(advSrc));
  if (newSrc.length) { newBuf.flush(); results.newCitizens += newSrc.length; markRouted(newSrc); }

  Logger.log('routeCitizenUsageToIntake_: Routed ' + results.routed +
    ' citizens (new: ' + results.newCitizens + ', existing: ' + results.existingCitizens + ')');

  return results;
}


// ════════════════════════════════════════════════════════════════════════════
// 4. CONTINUITY NOTES
// ════════════════════════════════════════════════════════════════════════════

/**
 * DEPRECATED — Continuity pipeline removed.
 * Continuity notes stay in the edition for auditing.
 * Direct quotes route to LifeHistory_Log via parseContinuityNotes_ in parseMediaRoomMarkdown.js.
 * This stub exists only for backwards compatibility if called from old code.
 */
/**
 * engine.163 — the Citizen_Media_Usage Context column is an OPS key: the
 * writer-wake packet stem (`<desk>_c<N>_<persona>`, model name off since
 * pipeline.99), kept there because recordBylineUsage() dedupes on it. It is NOT
 * world text: folded raw into the Advancement_Intake1 note it reached
 * LifeHistory_Log EventText — 58 live rows carried model-provider ids and
 * internal filenames in a citizen's life record (measured C105). This is the
 * one seam where the stem becomes a life-record sentence. Stem → "a Bay
 * Tribune <desk> desk piece, C<N>". Anything that is not a stem (the human
 * contexts: roles, teams, "first published byline…") passes through unchanged.
 */
function describeUsageContext_(context) {
  var c = String(context || '').trim();
  var m = c.match(/^([a-z][a-z-]*)_c(\d+)_/i);
  if (!m) return c;
  var desk = m[1].toLowerCase();
  var label = desk === 'undocked' ? 'an UNDOCKED show segment' : 'a Bay Tribune ' + desk + ' desk piece';
  return label + ', C' + m[2];
}

function processContinuityIntake_(ss, cycle, cal) {
  Logger.log('processContinuityIntake_: DEPRECATED — continuity pipeline removed. Quotes route via parseMediaRoomMarkdown.');
  return 0;
}


// ════════════════════════════════════════════════════════════════════════════
// SETUP FUNCTION — Creates all intake sheets
// ════════════════════════════════════════════════════════════════════════════

function setupMediaIntakeV2() {

  var ss = openSimSpreadsheet_() // v2.14: Use configured spreadsheet ID;
  var created = [];

  // 1. Media_Intake (Articles)
  var articleSheet = requireTab_(ss, 'Media_Intake'); // engine.119: no runtime create

  // 2. Storyline_Intake — deleted engine.268 (tab retired with Storyline_Tracker)

  // 3. Citizen_Usage_Intake
  var usageSheet = requireTab_(ss, 'Citizen_Usage_Intake'); // engine.119: no runtime create

  // 4. Continuity_Intake — REMOVED (continuity pipeline eliminated)
  // Quotes route to LifeHistory_Log via parseMediaRoomMarkdown.js

  // Ensure output sheets exist too (v2.1 versions with calendar columns)
  // Press_Drafts removed S98 — no longer created
  ensureCitizenMediaUsage_(ss);

  var msg = created.length > 0
    ? 'Created sheets: ' + created.join(', ')
    : 'All intake sheets already exist';

  Logger.log('setupMediaIntakeV2: ' + msg);
  SpreadsheetApp.getUi().alert('Media Intake v2.2 Setup Complete\n\n' + msg);
}


// ════════════════════════════════════════════════════════════════════════════
// VALIDATION SETUP (v2.1: includes calendar story types and signals)
// ════════════════════════════════════════════════════════════════════════════

function setupArticleValidation_(sheet) {
  // v2.1: StoryType with holiday/festival
  var storyTypes = SpreadsheetApp.newDataValidation()
    .requireValueInList(['breaking', 'feature', 'profile', 'opinion', 'analysis', 'sports', 'culture', 'civic', 'health', 'recap', 'holiday', 'festival'])
    .build();
  sheet.getRange('B2:B100').setDataValidation(storyTypes);

  // v2.1: SignalSource with calendar signals
  var signals = SpreadsheetApp.newDataValidation()
    .requireValueInList(['shock-flag', 'health-crisis', 'pattern-wave', 'crisis-arc', 'story-seed', 'world-event', 'citizen-event', 'cultural-entity', 'sports-season', 'weather', 'editorial', 'continuity', 'holiday', 'first-friday', 'creation-day', 'championship', 'playoffs'])
    .build();
  sheet.getRange('C2:C100').setDataValidation(signals);

  sheet.setColumnWidth(1, 120);
  sheet.setColumnWidth(4, 250);
  sheet.setColumnWidth(5, 400);
  sheet.setColumnWidth(6, 150);
}

function setupStorylineValidation_(sheet) {
  // v2.1: Added holiday-related storyline types
  var types = SpreadsheetApp.newDataValidation()
    .requireValueInList(['arc', 'question', 'thread', 'mystery', 'developing', 'seasonal', 'festival', 'sports'])
    .build();
  sheet.getRange('A2:A100').setDataValidation(types);

  var priorities = SpreadsheetApp.newDataValidation()
    .requireValueInList(['urgent', 'high', 'normal', 'low', 'background'])
    .build();
  sheet.getRange('E2:E100').setDataValidation(priorities);

  sheet.setColumnWidth(2, 300);
}

function setupUsageValidation_(sheet) {
  var types = SpreadsheetApp.newDataValidation()
    .requireValueInList(['mentioned', 'quoted', 'profiled', 'featured', 'background'])
    .build();
  sheet.getRange('B2:B100').setDataValidation(types);

  sheet.setColumnWidth(1, 150);
  sheet.setColumnWidth(3, 250);
}

// S185 dead-code scan removals: setupContinuityValidation_, ensurePressDraftsSheet_
// — setup helpers from a path no longer invoked.


// ════════════════════════════════════════════════════════════════════════════
// OUTPUT SHEET CREATION (v2.1: with calendar columns)
// ════════════════════════════════════════════════════════════════════════════

function ensureCitizenMediaUsage_(ss) {
  var sheet = requireTab_(ss, 'Citizen_Media_Usage'); // engine.119: no runtime create (v2.5 header lives on the tab)
  return sheet;
}

// ensureContinuityLoop_ — REMOVED (continuity pipeline eliminated)


// ════════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ════════════════════════════════════════════════════════════════════════════

// getCurrentCycleFromConfig_ def deleted S199 (Phase B.5 collision dedup) —
// canonical impl lives in phase05-citizens/processAdvancementIntake.js (winner adds String().trim() — defensive),
// resolved via Apps Script flat namespace.


/**
 * v2.1: Updated to include calendar context
 */
function logCulturalMention_(ss, cycle, journalist, entityName, cal) {
  var mediaSheet = requireTab_(ss, 'Media_Ledger'); // engine.119: no runtime create (v2.1 header lives on the tab)

  // Look up entity
  var culSheet = ss.getSheetByName('Cultural_Ledger');
  var entityData = {};

  if (culSheet) {
    var data = culSheet.getDataRange().getValues();
    var headers = data[0];
    var col = function(n) { return headers.indexOf(n); };

    for (var i = 1; i < data.length; i++) {
      if (data[i][col('Name')] === entityName) {
        entityData = {
          fameCategory: data[i][col('FameCategory')] || '',
          domain: data[i][col('CulturalDomain')] || '',
          fameScore: data[i][col('FameScore')] || '',
          trend: data[i][col('TrendTrajectory')] || '',
          spread: data[i][col('MediaSpread')] || '',
          tier: data[i][col('CityTier')] || '',
          neighborhood: data[i][col('Neighborhood')] || ''
        };
        break;
      }
    }
  }

  // v2.1: Include calendar context
  cal = cal || { season: '', holiday: 'none', holidayPriority: 'none', isFirstFriday: false, isCreationDay: false, sportsSeason: 'off-season', month: 0 };

  mediaSheet.appendRow([
    'C' + cycle, cycle, journalist, entityName,
    entityData.fameCategory || '', entityData.domain || '',
    entityData.fameScore || '', entityData.trend || '',
    entityData.spread || '', entityData.tier || '',
    entityData.neighborhood || '',
    '', '', '', '', '', '', '', '', '', '', '', '', '', '',
    // v2.1: Calendar columns
    cal.season, cal.holiday, cal.holidayPriority,
    cal.isFirstFriday, cal.isCreationDay, cal.sportsSeason, cal.month
  ]);
}


// ════════════════════════════════════════════════════════════════════════════
// infrastructure.22 — A CITIZEN KNOWS THEY WERE IN THE PAPER
// ════════════════════════════════════════════════════════════════════════════
// Owner 2026-12-13 (the two lines approved word for word): a followed citizen the media room
// records as profiled or featured gets one line on their own record. No tier change, no intake
// row, no new citizen; the Citizen_Media_Usage row and the paper's fame (paperFameDelta_) are
// untouched. Replaces flagCitizenForTierReview_ (its Advancement_Intake1 row is gone).
//
// Tag: the media family's graded form, sociability up one step (citizenDialMap gradedNudges_ →
// { sociability: +1 }) — being in the paper is being seen, the same small step the sports 'named'
// pool takes for a name in the papers (Sports-Sociability-Up-S, applyGameNightMoments.js). The bare
// [Media] key is sociability +4 (engine.349), and a {} kind may not be written (engine.299). On the
// card (world-view kindOf) the Media family is an ordinary line at rank 9: it leads nothing.
//
// Write path: this runs at Phase 11, after Phase10-ExecuteIntents has landed the ledger range and
// cleared the queue — a ctx.ledger change or a queued intent here is never committed. So the write
// is direct (phase11 class, SHEETS_MANIFEST §9), off the COMMITTED sheet like archiveCitizenExits_:
// the row is found on the sheet at write time and the line appended to the cell as read there,
// never ctx.ledger's copy (if the Phase-10 range did not land, the sheet is last week's and
// ctx.ledger's row would push unlanded cells). Nothing later in the fire rewrites
// Simulation_Ledger (the end-of-fire cache flush carries World_Config / World_Population only).
var MEDIA_SEEN_LINES_ = {
  profiled: 'read their own profile in the Bay Tribune',
  featured: 'saw themselves featured in the Bay Tribune'
};
var MEDIA_SEEN_TAG_ = 'Media-Sociability-Up-S';

/**
 * Every Simulation_Ledger row whose First / Last match, by the matcher citizenExistsInLedger_
 * uses (normalizeCitizenName_). citizenExistsInLedger_ stops at the first hit, so it cannot
 * tell one person from two; this returns them all. [] when the header lacks First / Last.
 */
function citizenLedgerMatches_(ledgerData, firstName, lastName) {
  var hits = [];
  if (!ledgerData || ledgerData.length < 2) return hits;
  var headers = ledgerData[0];
  var firstCol = headers.indexOf('First');
  var lastCol = headers.indexOf('Last');
  if (firstCol < 0 || lastCol < 0) return hits;
  var normFirst = normalizeCitizenName_(firstName);
  var normLast = normalizeCitizenName_(lastName);
  if (!normFirst || !normLast) return hits;
  for (var r = 1; r < ledgerData.length; r++) {
    if (normalizeCitizenName_(ledgerData[r][firstCol]) === normFirst &&
        normalizeCitizenName_(ledgerData[r][lastCol]) === normLast) hits.push(r);
  }
  return hits;
}

/**
 * One line per profiled / featured usage on the citizen's own LifeHistory cell, and one
 * LifeHistory_Log row. The name splits as routeCitizenUsageToIntake_ splits it (one leading
 * honorific off a three-token name); no match, two or more matches, or a name without a first
 * and a last writes nothing and logs one line — never a guessed person. A deceased citizen
 * cannot read the paper: nothing written, one line logged. A line already in the cell (a re-run
 * after a kill) is not written twice.
 * @param {Object|null} ctx - engine ctx (in-world stamp), or null on the operator menu path
 * @param {Array<{citizenName:string, usageType:string}>} seen
 * @return {{written:number, unmatched:number, ambiguous:number, deceased:number, already:number}}
 */
function writeMediaSeenLines_(ctx, ss, seen, cycle) {
  var out = { written: 0, unmatched: 0, ambiguous: 0, deceased: 0, already: 0 };
  if (!seen || !seen.length) return out;

  var sl = requireTab_(ss, 'Simulation_Ledger');
  var logSheet = requireTab_(ss, 'LifeHistory_Log');
  var data = sl.getDataRange().getValues();
  var header = data[0] || [];
  var iPop = header.indexOf('POPID'), iFirst = header.indexOf('First'), iLast = header.indexOf('Last');
  var iLife = header.indexOf('LifeHistory'), iStatus = header.indexOf('Status'), iHood = header.indexOf('Neighborhood');
  if (iPop < 0 || iLife < 0 || iFirst < 0 || iLast < 0) {
    throw new Error('infrastructure.22: Simulation_Ledger has no POPID / First / Last / LifeHistory column — no media line written');
  }
  var stamp = (ctx && typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);

  for (var s = 0; s < seen.length; s++) {
    var name = String(seen[s].citizenName || '').trim();
    var usageType = seen[s].usageType;
    var words = MEDIA_SEEN_LINES_[usageType];
    if (!words) continue;

    var parts = splitName_(name);
    if (name.split(/\s+/).length >= 3 && typeof splitUsageName_ === 'function') {
      var stripped = splitUsageName_(name);
      if (stripped) parts = stripped;
    }
    var hits = citizenLedgerMatches_(data, parts.first, parts.last);
    if (hits.length !== 1) {
      if (hits.length === 0) out.unmatched++; else out.ambiguous++;
      Logger.log('writeMediaSeenLines_: "' + name + '" (' + usageType + ') ' +
        (hits.length === 0 ? 'matches no one on Simulation_Ledger' : 'matches ' + hits.length + ' people on Simulation_Ledger') +
        ' — no line written');
      continue;
    }
    var r = hits[0];
    var row = data[r];
    if (iStatus >= 0 && String(row[iStatus] || '').trim().toLowerCase() === 'deceased') {
      out.deceased++;
      Logger.log('writeMediaSeenLines_: ' + row[iPop] + ' "' + name + '" (' + usageType + ') is deceased — no line written');
      continue;
    }

    var line = stamp + ' — [' + MEDIA_SEEN_TAG_ + '] ' + words;
    var cell = String(row[iLife] == null ? '' : row[iLife]);
    if (cell.split('\n').indexOf(line) >= 0) { out.already++; continue; }

    // LifeHistory_Log first, then the cell: a kill between them repeats the log row on the
    // re-run, never drops the line (engine.285). All nine columns filled from the row itself —
    // a direct append never passes the executor's stamp / Name / Neighborhood fill (engine.361).
    logSheet.appendRow([
      stamp,                                                                  // A Timestamp
      row[iPop],                                                              // B POPID
      (String(row[iFirst] || '').trim() + ' ' + String(row[iLast] || '').trim()).trim(), // C Name
      MEDIA_SEEN_TAG_ + '|media_room|' + usageType,                           // D EventTag
      words,                                                                  // E EventText
      iHood >= 0 ? String(row[iHood] || '').trim() : '',                      // F Neighborhood
      cycle,                                                                  // G Cycle
      '',                                                                     // H PlaceId
      ''                                                                      // I WithPopId
    ]);
    var next = (cell ? cell + '\n' : '') + line;
    sl.getRange(r + 1, iLife + 1).setValue(next);   // Phase-11 direct write (§9: phase11), one cell
    row[iLife] = next;   // a second usage for the same citizen in this batch reads the cell as written
    out.written++;
  }

  Logger.log('writeMediaSeenLines_: ' + out.written + ' written, ' + out.unmatched + ' unmatched, ' +
    out.ambiguous + ' ambiguous, ' + out.deceased + ' deceased, ' + out.already + ' already on the record');
  return out;
}


// ════════════════════════════════════════════════════════════════════════════
// v2.1: UPGRADE FUNCTIONS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Upgrades all output sheets to v2.1 format with calendar columns.
 * Run once to upgrade existing v2.0 sheets.
 */
function upgradeMediaIntakeSheets() {
  var ss = openSimSpreadsheet_() // v2.14: Use configured spreadsheet ID;
  var upgraded = [];

  // Press_Drafts removed S98 — no upgrade needed

  // Upgrade Citizen_Media_Usage
  if (upgradeSheetWithCalendarColumns_(ss, 'Citizen_Media_Usage', 6)) {
    upgraded.push('Citizen_Media_Usage');
  }

  // Continuity_Loop — REMOVED (continuity pipeline eliminated)

  // Upgrade Media_Ledger (7 columns including Month)
  if (upgradeMediaLedgerWithCalendar_(ss)) {
    upgraded.push('Media_Ledger');
  }

  var msg = upgraded.length > 0
    ? 'Upgraded sheets: ' + upgraded.join(', ')
    : 'All sheets already have calendar columns';

  Logger.log('upgradeMediaIntakeSheets: ' + msg);
  SpreadsheetApp.getUi().alert('Upgrade Complete\n\n' + msg);
}


function upgradeSheetWithCalendarColumns_(ss, sheetName, expectedOriginalCols) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return false;

  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

  // Check if already upgraded
  if (headers.indexOf('Season') >= 0) return false;

  var lastCol = sheet.getLastColumn();
  var newHeaders = ['Season', 'Holiday', 'HolidayPriority', 'IsFirstFriday', 'IsCreationDay', 'SportsSeason'];

  sheet.getRange(1, lastCol + 1, 1, newHeaders.length).setValues([newHeaders]);
  sheet.getRange(1, lastCol + 1, 1, newHeaders.length).setFontWeight('bold');

  // Set defaults for existing rows
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var defaults = [];
    for (var i = 2; i <= lastRow; i++) {
      defaults.push(['', 'none', 'none', false, false, 'off-season']);
    }
    sheet.getRange(2, lastCol + 1, lastRow - 1, 6).setValues(defaults);
  }

  Logger.log('upgradeSheetWithCalendarColumns_: Upgraded ' + sheetName);
  return true;
}


function upgradeMediaLedgerWithCalendar_(ss) {
  var sheet = ss.getSheetByName('Media_Ledger');
  if (!sheet) return false;

  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

  // Check if already upgraded
  if (headers.indexOf('Season') >= 0) return false;

  var lastCol = sheet.getLastColumn();
  var newHeaders = ['Season', 'Holiday', 'HolidayPriority', 'IsFirstFriday', 'IsCreationDay', 'SportsSeason', 'Month'];

  sheet.getRange(1, lastCol + 1, 1, newHeaders.length).setValues([newHeaders]);
  sheet.getRange(1, lastCol + 1, 1, newHeaders.length).setFontWeight('bold');

  // Set defaults for existing rows
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var defaults = [];
    for (var i = 2; i <= lastRow; i++) {
      defaults.push(['', 'none', 'none', false, false, 'off-season', 0]);
    }
    sheet.getRange(2, lastCol + 1, lastRow - 1, 7).setValues(defaults);
  }

  Logger.log('upgradeMediaLedgerWithCalendar_: Upgraded Media_Ledger');
  return true;
}


// ════════════════════════════════════════════════════════════════════════════
// CLEANUP FUNCTIONS
// ════════════════════════════════════════════════════════════════════════════

function clearAllProcessedIntake() {
  var ss = openSimSpreadsheet_() // v2.14: Use configured spreadsheet ID;
  var sheets = ['Media_Intake', 'Citizen_Usage_Intake']; // engine.268: Storyline_Intake deleted
  var total = 0;

  for (var s = 0; s < sheets.length; s++) {
    var sheet = ss.getSheetByName(sheets[s]);
    if (!sheet) continue;

    var data = sheet.getDataRange().getValues();
    var statusCol = data[0].length; // Last column is status

    for (var i = data.length - 1; i >= 1; i--) {
      if (data[i][statusCol - 1] === 'processed') {
        sheet.deleteRow(i + 1);
        total++;
      }
    }
  }

  Logger.log('Cleared ' + total + ' processed rows across intake sheets');
}


// ════════════════════════════════════════════════════════════════════════════
// v2.2: RAW CITIZEN USAGE LOG PARSING & ROUTING
// ════════════════════════════════════════════════════════════════════════════

/**
 * Parse raw citizen usage log text and route citizens appropriately.
 *
 * Input format sections:
 * - CIVIC OFFICIALS: → CIV category
 * - SPORTS — [TEAM]: → UNI category
 * - JOURNALISTS: → MED category
 * - CITIZENS QUOTED IN ARTICLES (NEW): → Quote extraction + intake/advancement
 * - CITIZENS IN LETTERS (NEW): → Standard intake/advancement
 *
 * Flow:
 * 1. Parse text into structured citizen data
 * 2. Check if citizen exists in Simulation_Ledger
 * 3. Route: New → Intake sheet, Existing → Advancement_Intake
 * 4. Log quotes to LifeHistory_Log
 */
function processRawCitizenUsageLog_(ctx, ss, rawText, cycle, cal) {
  var results = {
    parsed: 0,
    newCitizens: 0,
    existingCitizens: 0,
    quotesLogged: 0,
    errors: []
  };

  if (!rawText || rawText.trim() === '') return results;

  // Parse raw text into structured sections
  var parsed = parseRawCitizenUsageLog_(rawText);
  results.parsed = parsed.totalCount;

  // Phase 42 §5.6: cycle path reads via ctx.ledger; manual path falls back to sheet.
  var ledgerData;
  if (ctx && ctx.ledger) {
    ledgerData = [ctx.ledger.headers].concat(ctx.ledger.rows);
  } else {
    var ledger = ss.getSheetByName('Simulation_Ledger');
    ledgerData = ledger ? ledger.getDataRange().getValues() : [];
  }

  // Process each category
  results = processCategoryEntries_(ss, parsed.civic, 'CIV', ledgerData, cycle, cal, results);
  results = processCategoryEntries_(ss, parsed.sports, 'UNI', ledgerData, cycle, cal, results);
  results = processCategoryEntries_(ss, parsed.journalists, 'MED', ledgerData, cycle, cal, results);
  results = processQuotedCitizens_(ss, parsed.quotedNew, ledgerData, cycle, cal, results);
  results = processQuotedCitizens_(ss, parsed.lettersNew, ledgerData, cycle, cal, results);

  Logger.log('processRawCitizenUsageLog_: ' + JSON.stringify(results));
  return results;
}


/**
 * Parse raw citizen usage log text into structured data.
 */
function parseRawCitizenUsageLog_(rawText) {
  var result = {
    civic: [],
    sports: [],
    journalists: [],
    quotedNew: [],
    lettersNew: [],
    totalCount: 0
  };

  var lines = rawText.split('\n');
  var currentSection = null;
  var currentTeam = null;

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line || line.indexOf('###') === 0) continue;

    // Detect section headers
    if (line.indexOf('CIVIC OFFICIALS') === 0) {
      currentSection = 'civic';
      currentTeam = null;
      continue;
    }
    if (line.indexOf('SPORTS') === 0) {
      currentSection = 'sports';
      // Extract team name: "SPORTS — A'S:" or "SPORTS — BULLS:"
      var teamMatch = line.match(/SPORTS\s*[—–-]\s*([^:]+)/i);
      currentTeam = teamMatch ? teamMatch[1].trim() : 'Unknown';
      continue;
    }
    if (line.indexOf('JOURNALISTS') === 0) {
      currentSection = 'journalists';
      currentTeam = null;
      continue;
    }
    if (line.indexOf('CITIZENS QUOTED IN ARTICLES') >= 0) {
      currentSection = 'quotedNew';
      currentTeam = null;
      continue;
    }
    if (line.indexOf('CITIZENS IN LETTERS') >= 0) {
      currentSection = 'lettersNew';
      currentTeam = null;
      continue;
    }

    // Skip section separator lines
    if (line.indexOf('-----') === 0) continue;

    // Parse citizen entry (starts with — or -)
    if (line.indexOf('—') === 0 || line.indexOf('-') === 0) {
      var entry = line.replace(/^[—–-]\s*/, '').trim();
      if (!entry) continue;

      var citizen = parseCitizenEntry_(entry, currentSection, currentTeam);
      if (citizen) {
        result[currentSection].push(citizen);
        result.totalCount++;
      }
    }
  }

  return result;
}


/**
 * Parse a single citizen entry based on section type.
 */
function parseCitizenEntry_(entry, section, team) {
  var citizen = {
    name: '',
    role: '',
    team: team || '',
    age: '',
    neighborhood: '',
    occupation: '',
    context: '',
    articleCount: 0
  };

  if (section === 'civic') {
    // Format: "Name (Role)" e.g., "Avery Santana (Mayor)"
    var civicMatch = entry.match(/^([^(]+)\s*\(([^)]+)\)/);
    if (civicMatch) {
      citizen.name = civicMatch[1].trim();
      citizen.role = civicMatch[2].trim();
    } else {
      citizen.name = entry;
    }
  } else if (section === 'sports') {
    // Format: "Name (Position)" e.g., "Vinnie Keane (3B)"
    var sportsMatch = entry.match(/^([^(]+)\s*\(([^)]+)\)/);
    if (sportsMatch) {
      citizen.name = sportsMatch[1].trim();
      citizen.role = sportsMatch[2].trim();
    } else {
      citizen.name = entry;
    }
  } else if (section === 'journalists') {
    // Format: "Name (N article[s])" e.g., "Maria Keen (1 article)"
    var journoMatch = entry.match(/^([^(]+)\s*\((\d+)\s*article/i);
    if (journoMatch) {
      citizen.name = journoMatch[1].trim();
      citizen.articleCount = parseInt(journoMatch[2], 10);
      citizen.role = 'Journalist';
    } else {
      citizen.name = entry;
      citizen.role = 'Journalist';
    }
  } else if (section === 'quotedNew' || section === 'lettersNew') {
    // Format: "Name, Age, Neighborhood, Occupation (Article context)"
    // or: "Javier Harris, 57, West Oakland, Electrician (Stabilization Fund)"
    var quotedMatch = entry.match(/^([^,]+),\s*(\d+)?,?\s*([^,]+),\s*([^(]+)\s*\(([^)]+)\)/);
    if (quotedMatch) {
      citizen.name = quotedMatch[1].trim();
      citizen.age = quotedMatch[2] ? quotedMatch[2].trim() : '';
      citizen.neighborhood = quotedMatch[3].trim();
      citizen.occupation = quotedMatch[4].trim();
      citizen.context = quotedMatch[5].trim();
    } else {
      // Try simpler format: "Name, Neighborhood, Occupation (context)"
      var simpleMatch = entry.match(/^([^,]+),\s*([^,]+),\s*([^(]+)\s*\(([^)]+)\)/);
      if (simpleMatch) {
        citizen.name = simpleMatch[1].trim();
        citizen.neighborhood = simpleMatch[2].trim();
        citizen.occupation = simpleMatch[3].trim();
        citizen.context = simpleMatch[4].trim();
      } else {
        // Fallback: just use the whole entry as name
        citizen.name = entry.replace(/\s*\([^)]*\)\s*$/, '').trim();
        var ctxMatch = entry.match(/\(([^)]+)\)/);
        if (ctxMatch) citizen.context = ctxMatch[1].trim();
      }
    }
  }

  return citizen.name ? citizen : null;
}


/**
 * Check if citizen exists in ledger (normalized comparison).
 */
function citizenExistsInLedger_(ledgerData, firstName, lastName) {
  if (ledgerData.length < 2) return null;

  var headers = ledgerData[0];
  var firstCol = headers.indexOf('First');
  var lastCol = headers.indexOf('Last');
  var popIdCol = headers.indexOf('POPID');

  if (firstCol < 0 || lastCol < 0) return null;

  // S302 engine.51 T4: shared normalized matcher (accent/apostrophe/case-safe,
  // from processAdvancementIntake.js) replaces normalizeIdentity_ here so the
  // router and the intake processor agree on who already exists.
  var normFirst = normalizeCitizenName_(firstName);
  var normLast = normalizeCitizenName_(lastName);

  for (var r = 1; r < ledgerData.length; r++) {
    var f = normalizeCitizenName_(ledgerData[r][firstCol]);
    var l = normalizeCitizenName_(ledgerData[r][lastCol]);
    if (f === normFirst && l === normLast) {
      return {
        row: r,
        popId: popIdCol >= 0 ? ledgerData[r][popIdCol] : '',
        data: ledgerData[r]
      };
    }
  }
  return null;
}


/**
 * engine.51 T4 (S302): single writer for the lean 9-col Intake schema —
 * First | Last | Age | Neighborhood | RoleType | Category | Family | Notes | IntakeStatus.
 * processIntake_ v3 derives everything else (salary, BirthYear, education,
 * tier); IntakeStatus left blank so the processor picks the row up.
 */
/**
 * engine.285: write `value` into column `col` (1-based) of the given data rows
 * (0-based data indices, sheet row = index + 1), one setValues per contiguous run.
 */
function markRowRuns_(sheet, idx, col, value) {
  idx = idx.slice().sort(function(a, b) { return a - b; });
  for (var m = 0; m < idx.length; ) {
    var run = 1;
    while (m + run < idx.length && idx[m + run] === idx[m] + run) run++;
    var marks = [];
    for (var mk = 0; mk < run; mk++) marks.push([value]);
    sheet.getRange(idx[m] + 1, col, run, 1).setValues(marks);
    m += run;
  }
}

function appendLeanIntakeRow_(intakeSheet, f) {
  intakeSheet.appendRow([
    f.first || '', f.last || '', f.age || '', f.neighborhood || '',
    f.roleType || '', f.category || '', f.family || '', f.notes || '', ''
  ]);
}

/**
 * Split full name into first and last.
 */
function splitName_(fullName) {
  var parts = String(fullName).trim().split(/\s+/);
  if (parts.length === 1) {
    return { first: parts[0], last: '' };
  }
  return {
    first: parts[0],
    last: parts.slice(1).join(' ')
  };
}


/**
 * Process category entries (CIV, UNI, MED) and route appropriately.
 */
function processCategoryEntries_(ss, entries, category, ledgerData, cycle, cal, results) {
  if (!entries || entries.length === 0) return results;

  var intakeSheet = ss.getSheetByName('Intake');
  var advSheet = ss.getSheetByName('Advancement_Intake1');

  for (var i = 0; i < entries.length; i++) {
    var citizen = entries[i];
    var nameParts = splitName_(citizen.name);
    var exists = citizenExistsInLedger_(ledgerData, nameParts.first, nameParts.last);

    if (exists) {
      // Send to Advancement_Intake
      if (advSheet) {
        advSheet.appendRow([
          nameParts.first,          // A: First
          '',                       // B: Middle
          nameParts.last,           // C: Last
          citizen.role || '',       // D: RoleType
          '',                       // E: Tier (keep existing)
          '',                       // F: ClockMode (keep existing)
          category === 'CIV' ? 'yes' : '', // G: CIV
          category === 'MED' ? 'yes' : '', // H: MED
          category === 'UNI' ? 'yes' : '', // I: UNI
          'Media usage C' + cycle + ': ' + (citizen.role || citizen.team || '') // J: Notes
        ]);
        results.existingCitizens++;
      }
    } else {
      // Send to Intake for new citizen creation (engine.51 lean shape).
      // Tier now earns via usage (processor mints T4) — the old hardcoded T3 is gone.
      if (intakeSheet) {
        appendLeanIntakeRow_(intakeSheet, {
          first: nameParts.first,
          last: nameParts.last,
          roleType: citizen.role || '',
          category: citizen.team ? 'sports' : (category === 'CIV' ? 'civic' : (category === 'MED' ? 'media' : '')),
          notes: 'Media Room C' + cycle + ' (' + category + '): ' + (citizen.role || citizen.team || '')
        });
        results.newCitizens++;
      }
    }
  }

  return results;
}


/**
 * Process quoted citizens with full demographic data.
 */
function processQuotedCitizens_(ss, entries, ledgerData, cycle, cal, results) {
  if (!entries || entries.length === 0) return results;

  var intakeSheet = ss.getSheetByName('Intake');
  var advSheet = ss.getSheetByName('Advancement_Intake1');
  var logSheet = ss.getSheetByName('LifeHistory_Log');

  for (var i = 0; i < entries.length; i++) {
    var citizen = entries[i];
    var nameParts = splitName_(citizen.name);
    var exists = citizenExistsInLedger_(ledgerData, nameParts.first, nameParts.last);

    if (exists) {
      // Send to Advancement_Intake with quote context
      if (advSheet) {
        advSheet.appendRow([
          nameParts.first,
          '',
          nameParts.last,
          citizen.occupation || '',
          '',  // Tier
          '',  // ClockMode
          '',  // CIV
          '',  // MED
          '',  // UNI
          'Quoted in article C' + cycle + ': "' + citizen.context + '"'
        ]);
        results.existingCitizens++;
      }

      // Log quote to LifeHistory_Log
      if (logSheet && citizen.context) {
        logSheet.appendRow([
          'C' + cycle,             // A: Timestamp (S290 in-world)
          exists.popId,             // B: POPID
          '',                       // C: Name (deprecated)
          'Quoted',                 // D: EventTag
          'Quoted in article: ' + citizen.context, // E: EventText
          '',                       // F: Neighborhood (deprecated)
          cycle,                    // G: Cycle
          '',                       // H: (empty)
          ''                        // I: (empty)
        ]);
        results.quotesLogged++;
      }
    } else {
      // Send to Intake for new citizen creation (engine.51 lean shape —
      // Age passes through; processIntake_ anchors BirthYear itself)
      if (intakeSheet) {
        appendLeanIntakeRow_(intakeSheet, {
          first: nameParts.first,
          last: nameParts.last,
          age: citizen.age || '',
          neighborhood: citizen.neighborhood || '',
          roleType: citizen.occupation || '',
          notes: 'First quoted in Media Room C' + cycle + ': ' + citizen.context
        });
        results.newCitizens++;
      }

      // Log quote to LifeHistory_Log (new citizen, no POPID yet)
      if (logSheet && citizen.context) {
        logSheet.appendRow([
          'C' + cycle,
          '',                       // No POPID yet
          '',                       // Name (deprecated)
          'Quoted',
          'First quoted in article: ' + citizen.context,
          '',                       // Neighborhood (deprecated)
          cycle,
          '',
          ''
        ]);
        results.quotesLogged++;
      }
    }
  }

  return results;
}


/**
 * Manual runner for raw citizen usage log processing.
 * Paste log into MediaRoom_Paste sheet, then run this.
 */
function processRawCitizenUsageLogManual() {
  var ss = openSimSpreadsheet_() // v2.14: Use configured spreadsheet ID;
  var cycle = getCurrentCycleFromConfig_(ss);
  // Manual menu path — no engine ctx; calendar context defaults to empty.
  var cal = getCurrentCalendarContext_(null);

  // Get raw text from MediaRoom_Paste sheet
  var pasteSheet = ss.getSheetByName('MediaRoom_Paste');
  if (!pasteSheet) {
    SpreadsheetApp.getUi().alert('MediaRoom_Paste sheet not found');
    return;
  }

  var rawText = pasteSheet.getRange('A2').getValue();
  if (!rawText) {
    SpreadsheetApp.getUi().alert('No text found in MediaRoom_Paste A2');
    return;
  }

  // Manual menu path — no ctx.ledger. Helper falls back to direct sheet read.
  var results = processRawCitizenUsageLog_(null, ss, rawText, cycle, cal);

  var summary = 'Citizen Usage Log v2.2 Complete:\n' +
    '- Parsed: ' + results.parsed + ' entries\n' +
    '- New Citizens → Intake: ' + results.newCitizens + '\n' +
    '- Existing → Advancement: ' + results.existingCitizens + '\n' +
    '- Quotes Logged: ' + results.quotesLogged;

  if (results.errors.length > 0) {
    summary += '\n- Errors: ' + results.errors.length;
  }

  Logger.log(summary);
  SpreadsheetApp.getUi().alert(summary);

  // Mark as parsed
  pasteSheet.getRange('A1').setValue('Last parsed: ' + new Date().toLocaleString());
}


/**
 * ============================================================================
 * MEDIA ROOM INTAKE REFERENCE v2.2
 * ============================================================================
 *
 * v2.2 ADDITIONS:
 * - parseRawCitizenUsageLog_(): Parse raw text format into structured data
 * - citizenExistsInLedger_(): Check for existing citizens (normalized)
 * - processCategoryEntries_(): Route CIV/UNI/MED citizens to intake or advancement
 * - processQuotedCitizens_(): Handle quoted citizens with demographics + life history
 * - processRawCitizenUsageLogManual(): Manual runner from MediaRoom_Paste
 *
 * CATEGORIES:
 * - UNI = Universe (game players/athletes)
 * - MED = Media (journalists)
 * - CIV = Civic (officials, council members)
 *
 * INPUT FORMAT (paste into MediaRoom_Paste A2):
 * ############################################################
 * CITIZEN USAGE LOG
 * ############################################################
 *
 * CIVIC OFFICIALS:
 * — Name (Role)
 *
 * SPORTS — [TEAM]:
 * — Name (Position)
 *
 * JOURNALISTS:
 * — Name (N article[s])
 *
 * CITIZENS QUOTED IN ARTICLES (NEW):
 * — Name, Age, Neighborhood, Occupation (Article context)
 *
 * CITIZENS IN LETTERS (NEW):
 * — Name, Age, Neighborhood, Occupation
 *
 * ROUTING:
 * - New citizens → Intake sheet (for processIntakeV3_ to create in ledger)
 * - Existing citizens → Advancement_Intake1 (for processAdvancementIntake_ to update)
 * - Quotes → LifeHistory_Log
 *
 * ============================================================================
 */


/**
 * ============================================================================
 * MEDIA ROOM INTAKE REFERENCE v2.1
 * ============================================================================
 *
 * OUTPUT SHEET COLUMNS:
 *
 * Press_Drafts (14):
 * A-H: Original columns
 * I-N: Season, Holiday, HolidayPriority, IsFirstFriday, IsCreationDay, SportsSeason
 *
 * Storyline_Tracker (14):
 * A-H: Original columns
 * I-N: Season, Holiday, HolidayPriority, IsFirstFriday, IsCreationDay, SportsSeason
 *
 * Citizen_Media_Usage (12):
 * A-F: Original columns
 * G-L: Season, Holiday, HolidayPriority, IsFirstFriday, IsCreationDay, SportsSeason
 *
 * Continuity_Loop: REMOVED — continuity pipeline eliminated.
 * Direct quotes route to LifeHistory_Log via parseMediaRoomMarkdown.js.
 *
 * Media_Ledger (32):
 * A-Y: Original columns (25)
 * Z-AF: Season, Holiday, HolidayPriority, IsFirstFriday, IsCreationDay, SportsSeason, Month
 *
 * NEW VALIDATION OPTIONS:
 * - StoryTypes: holiday, festival
 * - SignalSources: holiday, first-friday, creation-day, championship, playoffs
 * - StorylineTypes: seasonal, festival, sports
 * - ContinuityTypes: seasonal
 *
 * UPGRADE: Run upgradeMediaIntakeSheets() once to add calendar columns to existing sheets
 *
 * ============================================================================
 */
