/**
 * ============================================================================
 * GOD WORLD ENGINE v2.15
 * ============================================================================
 *
 * v2.15 Changes:
 * - engine.94 code-carried Sheet contract runs before cache/world mutation
 * - First production Cycle self-arms missing config rows and civic headers
 *
 * v2.14 Changes:
 * - Replaced Math.random() with ctx.rng in updateWorldPopulation_ (23 instances)
 * - Deterministic RNG for reproducible population dynamics
 *
 * v2.13 Changes:
 * - Added compressLifeHistory_ call in Phase 9 for TraitProfile generation
 * - Enables archetype-aware event generation in generateCitizensEvents v2.7
 * - Compresses LifeHistory column to TraitProfile (column R) periodically
 *
 * v2.12 Changes:
 * - Wired up cycle modes (dry-run, replay) from utilities/cycleModes.js
 * - Calls initializeModeFlags_() and initializeSeededRng_() at cycle start
 * - Calls saveCycleSeed_() in Phase 10 for replay capability
 * - Added runDryRunCycle() wrapper for testing without writes
 * - Added replayCycle(cycleId) wrapper for deterministic replay
 *
 * v2.11 Changes:
 * - Identity normalization in existsInLedger_() prevents duplicates
 * - Uses normalizeIdentity_() from utilities/utilityFunctions.js
 * - Handles case differences, extra whitespace consistently
 *
 * v2.10 Changes:
 * - Added Sheets API caching layer (ctx.cache)
 * - Reduces API calls from ~1,347 to ~100 per cycle
 * - See utilities/sheetCache.js for cache API
 *
 * v2.9 Changes:
 * - Added error handling wrapper to runWorldCycle()
 * - Errors are logged to Logger and Engine_Errors sheet (if available)
 * - Cycle continues to attempt recovery after non-fatal errors
 *
 * v2.8 Changes:
 * - BUGFIX: Added column bounds checking in updateWorldPopulation_
 * - Prevents crash if World_Population columns are missing
 *
 * v2.7 Changes:
 * - FIXED: ensureWorldEventsV3Ledger_ bug (was missing parentheses)
 * - UPDATED: updateWorldPopulation_ v2.1 with full calendar integration
 * - All 30+ holidays now affect population dynamics
 * - First Friday, Creation Day, sports season awareness
 * 
 * Tabs used:
 * - World_Config
 * - World_Population
 * - Simulation_Ledger
 * - Intake
 * - Riley_Digest
 * - LifeHistory_Log
 * 
 * ============================================================================
 */

/**
 * Logs engine errors to Logger and optionally to Engine_Errors sheet.
 * No schema impact - creates sheet only if it doesn't exist.
 *
 * Phase 42 §B5 audit-miss 3 carve-out (S237): TWO direct sheet writes here
 * are intentional, not migration candidates:
 *   (1) L88-94 insertSheet + header appendRow — schema-setup carve-out per
 *       engine.md §Phase 42 §1.1 (fires ≤1× per spreadsheet lifetime,
 *       outside cycle-write path).
 *   (2) L99-110 errSheet.appendRow(error row) — error-path transactional
 *       carve-out. Cannot route through writeIntents/Phase 10 because Phase
 *       10 itself can throw (recorded by this function); deferred error log
 *       on a Phase 10 failure would never persist. Meta-error class. Same
 *       reasoning as Apps Script try/catch persistence pattern in lib/
 *       diagnosticLedger.js (companion node-side reader on Engine_Errors).
 */
function logEngineError_(ctx, phase, error) {
  var msg = 'GodWorld Engine Error [' + phase + ']: ' + error.message;
  Logger.log(msg);
  Logger.log('Stack: ' + (error.stack || 'N/A'));

  // Track in context for summary (push string, not object, to avoid [object Object] in join)
  if (ctx && ctx.summary && ctx.summary.auditIssues) {
    ctx.summary.auditIssues.push('[' + phase + '] ' + error.message);
  }

  // G-RC6 (engine.19, S226): dedicated counter for cycle-close reporting.
  // auditIssues is shared with crisis-bucket pushes (generateCrisisBuckets +
  // others), so `auditIssues.length` overcounts the "Errors logged" close-
  // statement label vs the actual Engine_Errors sheet append count. This
  // counter increments ONCE per logEngineError_ call → exactly matches the
  // number of Engine_Errors rows appended this cycle.
  if (ctx && ctx.summary) {
    ctx.summary.engineErrorCount = (ctx.summary.engineErrorCount || 0) + 1;
  }

  // Optionally write to Engine_Errors sheet (creates if missing).
  // S216 engine.15 Phase 3 — sheet expanded from 5 → 10 cols. Writer now
  // populates Class/Source/Severity/Resolved/Hash for cross-class diagnostic
  // ledger consistency (lib/diagnosticLedger reads same sheet). Severity
  // 'high' for FATAL phases, 'medium' for non-fatal phase failures.
  try {
    // engine.119: no runtime tab creation, not even here — a missing Engine_Errors
    // is logged, never inserted mid-run (the insert is the wedge class itself).
    var errSheet = (ctx && ctx.ss) ? ctx.ss.getSheetByName('Engine_Errors') : null;
    if (ctx && ctx.ss && !errSheet) {
      Logger.log('logEngineError_: Engine_Errors tab missing — row NOT persisted (engine.119: the cycle never creates tabs). ' +
        phase + ': ' + (error && error.message));
    }
    if (errSheet) {
      var cycleId = (ctx.summary && ctx.summary.cycleId) ? ctx.summary.cycleId : 'Unknown';
      var severity = /FATAL/i.test(phase) ? 'high' : 'medium';
      var hashInput = 'engine-error|' + phase + '|' + (error.message || '').substring(0, 100);
      var hash = computeShortHash_(hashInput);
      errSheet.appendRow([
        new Date().toISOString(),
        cycleId,
        phase,
        error.message,
        (error.stack || 'N/A').substring(0, 500),
        'engine-error',
        phase,
        severity,
        '',
        hash
      ]);
    }
  } catch (logErr) {
    Logger.log('Could not write to Engine_Errors sheet: ' + logErr.message);
  }
}

/**
 * Short hash for Engine_Errors dedup. Apps Script doesn't have crypto;
 * use Utilities.computeDigest with SHA1 and return first 12 hex chars.
 * Mirrors lib/diagnosticLedger.computeHash() so node-side dedup matches
 * engine-side writes.
 */
function computeShortHash_(input) {
  try {
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, input);
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
      var s = b.toString(16);
      hex += s.length === 1 ? '0' + s : s;
    }
    return hex.substring(0, 12);
  } catch (e) {
    return '';
  }
}

/**
 * Safely executes a phase function with error handling.
 * Returns true if successful, false if error occurred.
 */
function safePhaseCall_(ctx, phaseName, fn) {
  var t0 = new Date().getTime();
  try {
    fn();
    recordPhaseTiming_(ctx, phaseName, new Date().getTime() - t0, true);
    return true;
  } catch (e) {
    recordPhaseTiming_(ctx, phaseName, new Date().getTime() - t0, false);
    logEngineError_(ctx, phaseName, e);
    return false;
  }
}

/**
 * engine.95 Task 2: per-phase timing collection (observation only).
 * Accumulates {phase, ms, ok} into ctx.summary.phaseTimings. In-memory
 * only — ctx.summary never persists to Sheets, so zero sheet impact.
 * Emitted at cycle close by emitPhaseTimings_.
 */
function recordPhaseTiming_(ctx, phaseName, ms, ok) {
  if (!ctx || !ctx.summary) return;
  var timings = ctx.summary.phaseTimings || (ctx.summary.phaseTimings = []);
  timings.push({ phase: phaseName, ms: ms, ok: ok });
}

/**
 * engine.95 Task 2: emit collected phase timings as a Logger marker
 * block, PHASE42_VERIFY_BEGIN/END pattern (:1659-1667), and stash the
 * same payload in ENGINE95_TIMING_DIAG for the web-trigger response
 * (ENGINE59_DIAG channel — the script has no GCP project, so `clasp
 * logs` can't pull the Logger block; the fire response is the
 * terminal-reachable surface). Wall-distance baseline for Task 3.
 */
var ENGINE95_TIMING_DIAG = null;
function emitPhaseTimings_(ctx) {
  if (!ctx || !ctx.summary || !ctx.summary.phaseTimings) return;
  var timings = ctx.summary.phaseTimings;
  var total = 0;
  for (var i = 0; i < timings.length; i++) total += timings[i].ms;
  var slowest = timings.slice().sort(function(a, b) { return b.ms - a.ms; }).slice(0, 5);
  var payload = {
    cycle: ctx.summary.cycleId || 'Unknown',
    totalMs: total,
    phaseCount: timings.length,
    slowest: slowest,
    timings: timings
  };
  ENGINE95_TIMING_DIAG = payload;
  Logger.log('PHASE_TIMING_BEGIN');
  Logger.log(JSON.stringify(payload));
  Logger.log('PHASE_TIMING_END');
}

// ============================================================================
// engine.275 — A CYCLE CANNOT FIRE TWICE
// ----------------------------------------------------------------------------
// One trigger call ran two Cycles on the bench (2026-10-01, C157-C158), and the
// menu path held no lock at all. Every caller now passes through runWorldCycle:
//   1. the script lock — an overlapping fire is refused;
//   2. admission — read straight from the sheet and from this script's own record
//      (FIRE_ADMISSION_JSON, epoch ms), BEFORE any contract seed or world write:
//      a fire inside fireGuardMinutes of the last one is refused; a web fire must
//      say which cycleCount it expects;
//   3. close — the sheet is flushed, cycleCount is read back, and the record is
//      marked done / failed / unpersisted / unverified / aborted; then the lock is
//      released. Anything but a verified done is reported to the caller.
// A refused fire advances nothing. A Cycle the record already names is never admitted
// again, whatever the clock says: the counter did not move, so the last run needs a
// look (fix World_Config.cycleCount, or clear the record) before another fire.
// Deliberate re-fire of the NEXT Cycle inside the window: set script property
// FIRE_GUARD_OVERRIDE to the Cycle number about to run (one shot).
// ============================================================================
var FIRE_GUARD_DEFAULT_MINUTES = 60;        // also the ENGINE275_CONFIG_SEEDS seed
var FIRE_ADMISSION_PROP = 'FIRE_ADMISSION_JSON';
var FIRE_OVERRIDE_PROP = 'FIRE_GUARD_OVERRIDE';
var FIRE_GUARD_MAX_MINUTES = 1440;           // the contract's upper bound
var FIRE_CLOCK_SLACK_MS = 5 * 60000;        // a record dated further ahead than this is not one we wrote
var FIRE_STATES = { running: true, done: true, failed: true, unpersisted: true, unverified: true, aborted: true, checkpointed: true };   // engine.95: checkpointed = saved at the commit boundary, tail pending

function fireGuardRefuse_(ss, cycleId, message) {
  var err = new Error(message);
  try { logEngineError_({ ss: ss, summary: { cycleId: cycleId } }, 'Phase1-FireGuard', err); } catch (logErr) { /* best effort */ }
  throw err;
}

// World_Config read directly (never through loadConfig_, which parseFloats strings and
// is wrapped — an unreadable config must stop the fire, not run on as Cycle 1).
function readFireGuardConfig_(ss) {
  var sheet = ss.getSheetByName('World_Config');
  if (!sheet) fireGuardRefuse_(ss, null, 'engine.275: World_Config not found — refusing to fire');
  var values = sheet.getDataRange().getValues();
  var counts = [], guards = [];
  for (var r = 1; r < values.length; r++) {
    var k = (values[r][0] || '').toString().trim();
    if (k === 'cycleCount') counts.push(values[r][1]);
    if (k === 'fireGuardMinutes') guards.push(values[r][1]);
  }
  function num(raw) {
    if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean' || raw instanceof Date) return NaN;
    return Number(raw);
  }
  if (counts.length !== 1) fireGuardRefuse_(ss, null, 'engine.275: World_Config.cycleCount appears ' + counts.length + ' times — refusing to fire');
  var cycleCount = num(counts[0]);
  if (!isFinite(cycleCount) || cycleCount < 0 || Math.floor(cycleCount) !== cycleCount) {
    fireGuardRefuse_(ss, null, 'engine.275: World_Config.cycleCount is not a whole number (' + String(counts[0]) + ') — refusing to fire');
  }
  var guardMinutes = FIRE_GUARD_DEFAULT_MINUTES;   // key absent: the seed value; the contract seeds it after admission
  if (guards.length > 1) fireGuardRefuse_(ss, cycleCount + 1, 'engine.275: World_Config.fireGuardMinutes appears ' + guards.length + ' times — refusing to fire');
  if (guards.length === 1) {
    guardMinutes = num(guards[0]);
    if (!isFinite(guardMinutes) || guardMinutes < 0 || guardMinutes > FIRE_GUARD_MAX_MINUTES) {
      fireGuardRefuse_(ss, cycleCount + 1, 'engine.275: World_Config.fireGuardMinutes is not a number from 0 to ' + FIRE_GUARD_MAX_MINUTES + ' (' + String(guards[0]) + ') — refusing to fire');
    }
  }
  return { cycleCount: cycleCount, guardMinutes: guardMinutes };
}

// The builder's own door for a LIVE sheet rolled back behind its fire record (2026-11-15: live was rewound from C116 to
// C115 by version history; the record still named 116 and refused every fire; the Script Properties page did not keep
// the delete the refusal message asks for). Run by hand from the Apps Script editor — never from the web door, never by
// a Cycle. Narrow on purpose, the same checks as the bench `clearfire`: under the fire lock; the record must be readable
// and FINISHED (done / failed / unpersisted / unverified — never running or checkpointed, a Cycle may be mid-flight);
// and the sheet's counter must be BEHIND the record. Anything else throws and clears nothing.
function clearFireRecordAfterRollback() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw new Error('a Cycle is running — fire record not cleared');
  try {
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(FIRE_ADMISSION_PROP);
    var rec = null; try { rec = JSON.parse(raw); } catch (parseErr) { rec = null; }
    if (!rec || typeof rec.cycle !== 'number') throw new Error('no readable fire record to clear');
    if (rec.state === 'running' || rec.state === 'checkpointed') throw new Error('the fire record says Cycle ' + rec.cycle + ' is ' + rec.state + ' — not cleared');
    var cfg = readFireGuardConfig_(openSimSpreadsheet_());
    if (!(cfg.cycleCount < rec.cycle)) throw new Error('cycleCount ' + cfg.cycleCount + ' is not behind the record (Cycle ' + rec.cycle + ') — nothing to reconcile');
    props.deleteProperty(FIRE_ADMISSION_PROP);
    Logger.log('clearFireRecordAfterRollback: cleared ' + raw + ' — the sheet reads cycleCount ' + cfg.cycleCount + '; the next fire runs Cycle ' + (cfg.cycleCount + 1));
    return raw;
  } finally {
    lock.releaseLock();
  }
}

// Admit or refuse this fire. Returns the admission record; throws to refuse.
function admitCycleFire_(ss, webOpts, nowMs, allOpts) {
  var cfg = readFireGuardConfig_(ss);
  var target = cfg.cycleCount + 1;   // the Cycle this fire would produce

  // engine.95 — the checkpoint manifest is read BEFORE every other test: a held
  // checkpoint turns this fire into the resume of that Cycle, never a new one.
  var manifest = readCheckpointManifest_(ss);
  if (manifest) {
    var routed = routeCheckpointAtAdmission_(ss, manifest, cfg, webOpts, allOpts, nowMs);
    if (routed) return routed;
  } else if (allOpts && allOpts.resumeOnly) {
    fireGuardRefuse_(ss, target, 'engine.95: nothing to resume — no checkpoint is held');
  }

  if (webOpts) {
    if (typeof webOpts.expect !== 'number' || !isFinite(webOpts.expect)) {
      fireGuardRefuse_(ss, target, 'engine.275: a web fire must carry expect=<cycleCount> (cycleCount is ' + cfg.cycleCount + ') — refusing');
    }
    if (webOpts.expect !== cfg.cycleCount) {
      fireGuardRefuse_(ss, target, 'engine.275: cycleCount is ' + cfg.cycleCount + ', caller expected ' + webOpts.expect + ' — refusing a repeated or stale fire');
    }
  }

  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(FIRE_ADMISSION_PROP);
  var prior = null;
  if (raw !== null && raw !== undefined) {   // present — even an empty string — must be a record this code wrote
    try { prior = JSON.parse(raw); } catch (parseErr) { prior = null; }
    var wholeMs = function(v) { return typeof v === 'number' && isFinite(v) && v > 0 && Math.floor(v) === v; };
    var shapeOk = prior && typeof prior === 'object' && !Array.isArray(prior) &&
      typeof prior.cycle === 'number' && isFinite(prior.cycle) && prior.cycle >= 1 && Math.floor(prior.cycle) === prior.cycle &&
      wholeMs(prior.startedMs) && prior.startedMs <= nowMs + FIRE_CLOCK_SLACK_MS &&
      typeof prior.state === 'string' && FIRE_STATES[prior.state] === true &&
      ((prior.state === 'running' || prior.state === 'checkpointed') ? prior.finishedMs === undefined : (wholeMs(prior.finishedMs) && prior.finishedMs >= prior.startedMs));
    if (!shapeOk) {
      fireGuardRefuse_(ss, target, 'engine.275: the fire record (script property ' + FIRE_ADMISSION_PROP + ') is unreadable — refusing to fire. ' +
        'Inspect it; to fire deliberately, delete that property.');
    }
  }

  // A Cycle the record already names is never admitted twice. The counter on the sheet
  // has not moved past it (a write that failed, or a sheet rolled back), so another run
  // would be that Cycle again — whatever the clock or the guard window says.
  if (prior && prior.state !== 'aborted' && prior.cycle >= target) {
    fireGuardRefuse_(ss, target, 'engine.275: Cycle ' + prior.cycle + ' was already admitted (' + prior.state + ') and World_Config.cycleCount is still ' +
      cfg.cycleCount + ' — refusing to run it again. If Cycle ' + prior.cycle + ' did run, set cycleCount to ' + prior.cycle +
      '; if it did not, clear script property ' + FIRE_ADMISSION_PROP + '. Then fire.');
  }

  var notes = [];
  var consumeOverride = false;
  if (prior && prior.state !== 'aborted' && cfg.guardMinutes > 0) {
    var ageMin = (nowMs - Number(prior.startedMs)) / 60000;
    if (ageMin < cfg.guardMinutes) {
      var override = props.getProperty(FIRE_OVERRIDE_PROP);
      if (override !== null && String(override).trim() === String(target)) {
        consumeOverride = true;
        notes.push('one-shot override consumed: Cycle ' + target + ' fired ' + Math.max(0, Math.round(ageMin)) + ' min after Cycle ' + prior.cycle + ' started');
      } else {
        fireGuardRefuse_(ss, target, 'engine.275: Cycle ' + prior.cycle + ' started ' + Math.max(0, Math.round(ageMin)) + ' min ago — refusing a second fire inside ' +
          cfg.guardMinutes + ' min. If this re-fire is deliberate, set script property ' + FIRE_OVERRIDE_PROP + '=' + target + ' and fire again.');
      }
    }
  }
  if (prior && prior.state !== 'done' && prior.state !== 'aborted') notes.push('the previous fire (Cycle ' + prior.cycle + ') was left ' + prior.state);

  var admission = { cycle: target, startedMs: nowMs, state: 'running' };
  props.setProperty(FIRE_ADMISSION_PROP, JSON.stringify(admission));
  if (consumeOverride) props.deleteProperty(FIRE_OVERRIDE_PROP);   // only once the fire is on record
  for (var n = 0; n < notes.length; n++) {
    try { logEngineError_({ ss: ss, summary: { cycleId: target } }, 'Phase1-FireGuard', new Error('engine.275: ' + notes[n])); } catch (noteErr) { /* best effort */ }
  }
  admission.guardMinutes = cfg.guardMinutes;
  return admission;
}

// The two unwrapped checks inside the body that make "aborted" mean what it says.
// Phase1-LoadConfig and Phase1-AdvanceTime are wrapped (a throw is logged and the run
// goes on): without these, an unreadable config would advance to Cycle 1, and a failed
// AdvanceTime would let every later phase run with no Cycle number.
function assertFireConfigLoaded_(ctx, fire) {
  if (!fire || !fire.admission) return;
  var loaded = Number(ctx && ctx.config ? ctx.config.cycleCount : NaN);
  if (loaded !== fire.admission.cycle - 1) {
    throw new Error('engine.275: Phase1-LoadConfig read cycleCount ' + String(ctx && ctx.config ? ctx.config.cycleCount : undefined) +
      ' but this fire was admitted for Cycle ' + fire.admission.cycle + ' — stopping before time advances');
  }
}
function assertFireAdvanced_(ctx, fire, advanceOk) {
  if (!fire || !fire.admission) return;
  if (advanceOk === false) {   // the wrapped phase threw — possibly after it set the Cycle number and before the counter was queued
    throw new Error('engine.275: Phase1-AdvanceTime failed for Cycle ' + fire.admission.cycle + ' — stopping before any world phase runs');
  }
  if (Number(ctx && ctx.summary ? ctx.summary.cycleId : NaN) !== fire.admission.cycle) {
    throw new Error('engine.275: Phase1-AdvanceTime did not produce Cycle ' + fire.admission.cycle + ' (summary.cycleId is ' +
      String(ctx && ctx.summary ? ctx.summary.cycleId : undefined) + ') — stopping before any world phase runs');
  }
}

// Close the record AFTER the sheet is flushed, from evidence: did the run reach
// AdvanceTime, and does the sheet now hold its Cycle number?
//   aborted     — stopped before AdvanceTime: nothing advanced; a re-fire is free.
//   done        — advanced, no throw, flush ok, cycleCount read back == this Cycle.
//   failed      — advanced and the body threw, or a queued write is known not to have landed.
//   unpersisted — advanced, but cycleCount on the sheet is not this Cycle.
//   unverified  — advanced, but the flush or the read-back itself failed.
// Returns { state, problem } — problem is a message for the caller when the run did not
// throw yet is not a verified done.
function closeCycleFire_(fire, threw, ss, flushErr) {
  if (!fire || !fire.admission) return null;
  var cycle = fire.admission.cycle;
  // engine.95 — a checkpointed fire closes as `checkpointed` (no finish: the tail is pending); a failed save or a
  // resume that died closes as `failed` naming the checkpoint, whatever the counter reads.
  if (fire.lifecycle === 'checkpointed') {
    PropertiesService.getScriptProperties().setProperty(FIRE_ADMISSION_PROP, JSON.stringify({ cycle: cycle, startedMs: fire.admission.startedMs, state: 'checkpointed' }));
    return { state: 'checkpointed', problem: null };
  }
  if (fire.lifecycle === 'resumed' && fire.commitProblem) {
    // the resume's executor reported a failed write (commit-failed) or its flush did: the counter may read N-1 by design,
    // so this is judged before the counter test — the manifest holds the state and the payload.
    var rsProblem = 'engine.95: Cycle ' + cycle + ' resume stopped — ' + fire.commitProblem + '; the checkpoint tab holds the state (' +
      ((fire.admission.manifest && fire.admission.manifest.state) || '?') + '), reconcile by hand before any fire';
    PropertiesService.getScriptProperties().setProperty(FIRE_ADMISSION_PROP, JSON.stringify({ cycle: cycle, startedMs: fire.admission.startedMs, state: 'failed', finishedMs: Date.now() }));
    try { logEngineError_({ ss: ss, summary: { cycleId: cycle } }, 'Phase11-FireGuardClose', new Error(rsProblem)); } catch (logErr) { /* best effort */ }
    return { state: 'failed', problem: rsProblem };
  }
  if (fire.lifecycle === 'save-failed' || fire.lifecycle === 'checkpointing' || (fire.lifecycle === 'resuming' && threw)) {
    var ckProblem = fire.lifecycle === 'resuming'
      ? 'engine.95: Cycle ' + cycle + ' resume died (stage ' + ((fire.admission.manifest && fire.admission.manifest.stage) || '?') + ') — the checkpoint tab holds the state; reconcile by hand before any fire'
      : 'engine.95: Cycle ' + cycle + ' stopped at the commit boundary — ' + (fire.commitProblem || 'the checkpoint did not complete') + '. The producers landed, the counter did not advance; clear the fire record and the checkpoint tab, then fire again';
    PropertiesService.getScriptProperties().setProperty(FIRE_ADMISSION_PROP, JSON.stringify({ cycle: cycle, startedMs: fire.admission.startedMs, state: 'failed', finishedMs: Date.now() }));
    try { logEngineError_({ ss: ss, summary: { cycleId: cycle } }, 'Phase11-FireGuardClose', new Error(ckProblem)); } catch (logErr) { /* best effort */ }
    return { state: 'failed', problem: ckProblem };
  }
  var advanced = !!(fire.ctx && fire.ctx.summary && Number(fire.ctx.summary.cycleId) === cycle);
  var state, problem = null;
  if (!advanced) {
    state = 'aborted';
  } else {
    var onSheet = null, readErr = null;
    try {
      var values = ss.getSheetByName('World_Config').getDataRange().getValues();
      for (var r = 1; r < values.length; r++) {
        if ((values[r][0] || '').toString().trim() === 'cycleCount') { onSheet = Number(values[r][1]); break; }
      }
    } catch (e) { readErr = e; }
    if (flushErr || readErr || onSheet === null) {
      state = 'unverified';
      problem = 'engine.275: Cycle ' + cycle + ' ran but its persistence could not be verified (' +
        String((flushErr && flushErr.message) || (readErr && readErr.message) || 'cycleCount not found') + ')';
    } else if (onSheet !== cycle) {
      state = 'unpersisted';
      problem = 'engine.275: Cycle ' + cycle + ' ran but World_Config.cycleCount reads ' + onSheet + ' — the counter did not persist';
    } else if (fire.commitProblem) {
      state = 'failed';
      problem = 'engine.275: Cycle ' + cycle + ' advanced but ' + fire.commitProblem + ' — the world is partly written';
    } else {
      state = threw ? 'failed' : 'done';
    }
  }
  var record = { cycle: cycle, startedMs: fire.admission.startedMs, state: state, finishedMs: Date.now() };
  PropertiesService.getScriptProperties().setProperty(FIRE_ADMISSION_PROP, JSON.stringify(record));
  if (problem) { try { logEngineError_({ ss: ss, summary: { cycleId: cycle } }, 'Phase11-FireGuardClose', new Error(problem)); } catch (logErr) { /* best effort */ } }
  return { state: state, problem: problem };
}

// ============================================================================
// engine.358 — THE RUN RECORD (builder 2026-11-23: "item 10" · "should this be json? and the
// goal would be to automate as much as possible"). One JSON record per admitted fire on
// Engine_Run_Log — the run's numbers, its phase timings, every Logger line — so run-cycle
// Step 3.5 writes the execution log from the sheet and nobody exports it by hand.
// Called from runWorldCycle's finally after the fire record closes. Never throws, never
// retries (the 360 s wall), never writes Engine_Errors. A direct write after the Phase-10
// executor — SHEETS_MANIFEST §9, the logEngineError_ class. Cells start with '~' (the
// checkpoint chunk prefix) so Sheets never coerces them; long records split by
// chunkEncoded_ (cycleCheckpoint.js, surrogate-safe) across rows Part 1..Parts.
// ============================================================================
var RUN_RECORD_TAB = 'Engine_Run_Log';
var RUN_RECORD_CHUNK_CHARS = 45000;

function runRecordLogLines_(raw) {
  var out = [], lines = String(raw || '').split('\n');
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    if (!l) continue;
    // the renderer writes these once, from the record — never from a stray copy in the log
    if (/PHASE_TIMING_(BEGIN|END)/.test(l) || /"totalMs"/.test(l) || /Cycle completed\./.test(l)) continue;
    out.push(l);
  }
  return out;
}

function writeRunRecord_(ss, fire, outcome) {
  try {
    if (!ss || !fire || !fire.admission) return;   // refused or never admitted: no run to record
    var sh = ss.getSheetByName(RUN_RECORD_TAB);
    if (!sh) { Logger.log('engine.358: ' + RUN_RECORD_TAB + ' tab missing — run record not written'); return; }
    var ctx = fire.ctx || null, S = (ctx && ctx.summary) || {};
    var nowMs = Date.now();
    var runStart = Number(fire.entryMs) || nowMs;
    var gen = (fire.checkpoint && fire.checkpoint.gen) ||
      (ctx && ctx.resumed && ctx.resumed.gen) ||
      (fire.admission.manifest && fire.admission.manifest.gen) || null;
    var draws = (ctx && ctx.rng && typeof ctx.rng.draws === 'number') ? ctx.rng.draws
      : (ctx && ctx.resumed && typeof ctx.resumed.draws === 'number') ? ctx.resumed.draws : null;
    var record = {
      cycle: fire.admission.cycle,
      runStartedAt: new Date(runStart).toISOString(),
      admissionStartedAt: fire.admission.startedMs ? new Date(Number(fire.admission.startedMs)).toISOString() : null,
      finishedAt: new Date(nowMs).toISOString(),
      state: (outcome && outcome.state) || 'unclosed',
      lifecycle: fire.lifecycle || 'run',
      checkpointGen: gen,
      wallMs: nowMs - runStart,
      timing: ENGINE95_TIMING_DIAG || null,
      // the counter is set only when an error is logged (logEngineError_): a run with a context and no count had none
      engineErrors: typeof S.engineErrorCount === 'number' ? S.engineErrorCount : (ctx ? 0 : null),
      auditIssues: S.auditIssues ? S.auditIssues.length : null,
      rngDraws: draws,
      log: runRecordLogLines_(Logger.getLog())
    };
    var chunks = chunkEncoded_(JSON.stringify(record), RUN_RECORD_CHUNK_CHARS);
    var rows = [];
    for (var i = 0; i < chunks.length; i++) {
      rows.push(['~' + record.cycle, '~' + record.runStartedAt, '~' + record.state, '~' + record.lifecycle,
        '~' + (i + 1), '~' + chunks.length, '~' + chunks[i]]);
    }
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, 7).setValues(rows);
    SpreadsheetApp.flush();
  } catch (e) {
    try { Logger.log('engine.358: run record not written — ' + (e && e.message)); } catch (_) { /* nothing left to do */ }
  }
}

// The one production entry: the sheet menu, the web trigger, any installed trigger.
// opts is read only when the web trigger built it ({ web: true, expect: n }) — a menu
// or trigger event object is ignored.
function runWorldCycle(opts) {
  var entryMs = Date.now();   // engine.95: the lock + open cost before admission is stamped counts against the wall too
  ENGINE95_TIMING_DIAG = null;   // engine.358: a record never carries an earlier fire's timing
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw new Error('engine.275: a Cycle is already running — refusing an overlapping fire');
  var fire = { admission: null, ctx: null, entryMs: entryMs, lifecycle: null, checkpoint: null };
  var threw = false, ss = null, outcome = null, closeProblem = null;
  try {
    ss = openSimSpreadsheet_();  // v2.14: Use configured spreadsheet ID
    fire.admission = admitCycleFire_(ss, (opts && opts.web === true) ? opts : null, Date.now(), opts || {});
    if (fire.admission.resume) {
      fire.lifecycle = 'resuming';          // engine.95: a held checkpoint resumes under the lock this fire already holds
      resumeCore_(ss, fire);
    } else {
      fire.checkpoint = runWorldCycleLocked_(ss, fire) || null;
    }
  } catch (e) {
    threw = true;
    throw e;
  } finally {
    // Flush first, then judge the run from what the sheet holds, then let go of the lock.
    var flushErr = null;
    try { SpreadsheetApp.flush(); } catch (fe) { flushErr = fe; }
    try { outcome = closeCycleFire_(fire, threw, ss, flushErr); }
    catch (closeErr) { closeProblem = 'engine.275: the fire record could not be closed (' + closeErr.message + ')'; }
    writeRunRecord_(ss, fire, outcome);   // engine.358 — best effort, never throws
    try { lock.releaseLock(); } catch (relErr) { /* released at execution end regardless */ }
  }
  // Reached only when the body did not throw: a run that ended but is not a verified
  // done is reported to the caller instead of answering ok.
  if (outcome && outcome.problem) throw new Error(outcome.problem);
  if (closeProblem) throw new Error(closeProblem);
  // engine.95: the caller (menu, web, trigger) learns whether this fire ran its tail, saved it, or resumed one
  return { state: outcome ? outcome.state : null, lifecycle: fire.lifecycle, checkpoint: fire.checkpoint, cycle: fire.admission ? fire.admission.cycle : null };
}

function runWorldCycleLocked_(ss, fire) {
  var ctx;

  try {
    // engine.94 code-carried migration: production receives code, not sandbox
    // Sheet mutations. Seed/verify the required rows and headers before cache
    // creation, time advance, ledger initialization, or any other Cycle write.
    ensureEngine94SheetContract_(ss);
    ensureEngine133Config_(ss);  // engine.133 city-health physics keys, same self-arm contract
    ensureEngine135Config_(ss);  // engine.135 employment envelope keys, same self-arm contract
    ensureEngine96Config_(ss);   // engine.96 business lifecycle keys, same self-arm contract
    ensureEngine160Config_(ss);  // engine.160 hoodRentShare — the one hood rent rule, same self-arm contract
    ensureEngine213Config_(ss);  // engine.213 approval-reads-the-city keys, same self-arm contract
    ensureEngine157Config_(ss);  // engine.157 maneuver posture keys, same self-arm contract
    ensureEngine161Config_(ss);  // engine.161 relocationMaxShare — the stampede guard, same self-arm contract
    ensureEngine148Config_(ss);  // engine.148 hood floor + GC surfacing dials, same self-arm contract
    ensureEngine176Config_(ss);  // engine.176 pressure-tag bars (rent burden, hood pressure/crime, setback loss), same self-arm contract
    ensureEngine178Config_(ss);  // engine.178 dial gates (misfit move, owner room/expansion, integrity on the scandal ceiling), same self-arm contract
    ensureEngine192Config_(ss);  // engine.192 school drift - step, pull, grad lag, initiative funding %, same self-arm contract
    ensureEngine221Config_(ss);  // engine.221 econMoodInertia - the city economic mood's memory, same self-arm contract
    ensureEngine272Config_(ss);  // engine.272 integrity wear rate + floor (seeded off), same self-arm contract
    ensureEngine275Config_(ss);  // engine.275 fireGuardMinutes — the double-fire window, same self-arm contract
    ensureEngine209Config_(ss);  // engine.209 franchise-weight drift dials, same self-arm contract
    ensureEngine286Config_(ss);  // engine.286 civic role sign / weight odds, same self-arm contract
    ensureEngine276Config_(ss);  // engine.276 debt line, rise/fall rates, drag cap, default chance + mark, same self-arm contract
    ensureEngine338Config_(ss);  // engine.338 post-career Income by Tier at the sports retirement flip, same self-arm contract
    ensureEngine356Config_(ss);  // engine.356 crime bands for the hood trajectory and migration, same self-arm contract
    ensureCivic51Config_(ss);    // civic.51 motion molds + vote dials, same self-arm contract
    ensureEngine349Config_(ss);  // engine.349 dial speed keys, seeded at the values the code carried, same self-arm contract
    ensureEngine271Config_(ss);  // engine.271 fine rates and caps, property and business tax rates, tax day, thin-hood floor, same self-arm contract
    ensureEngine290Config_(ss);  // engine.290 transit dials (ridership share, clocks, crew governor seeded 0, chaos train weight), same self-arm contract
    ensureEngine254Config_(ss);  // engine.254 Task 10 hospital talk-back window, band, gain, same self-arm contract
    ensureEngine404Config_(ss);  // engine.404 small visits to care: the per-resident weekly visit share, same self-arm contract
    ensureEngine95Config_(ss);   // engine.95 wall budget, tail reserve, checkpoint save cost (seeded 0 = gate disarmed) + bench force/fault keys, same self-arm contract
    ensureEngine369Config_(ss);  // engine.369 pension shares (0.40; 0.60 media / civic), same self-arm contract
    ensureEngine390Config_(ss);  // engine.390 unemployment benefit (0.40 x 26 Cycles), the one-fire catch-up Cycle (seeded 0 = off) and its skip list, same self-arm contract
    ensurePipeline125Config_(ss); // pipeline.125 UNDOCKED cast size, game-points Cycle K (0 = off), pilot lines from the night (0 = off), same self-arm contract
    ensureEngine387Config_(ss);  // engine.387 same-house slots for the night's spots and dinners, UNDOCKED on the TV slate, same self-arm contract
    ensureEngine391Config_(ss);  // engine.391 the night draw's fame tilt, pilots, world count; the scandal roll's rate, weights, dials, band, exempt pillars
    ensureEngine396Config_(ss);  // engine.396 the private places list (schoolPrivateBizIds); the 18th-birthday bands and the graduation line at the values the code carried, same self-arm contract
    ensureEngine393Config_(ss);  // engine.393 careLinePoolsOn (seeded 0 = off), same self-arm contract
    ensureEngine374Config_(ss);  // engine.374 weather by WeatherZone: fog reach, own spread, each zone's band edges, same self-arm contract
    ensureCivic55VisitConfig_(ss); // civic.55 the Mayor's visits (seeded 0 = off), same self-arm contract
    ensureEngine413Config_(ss);  // engine.413 Leg 1 householdCarriesChildOn (seeded 0 = off), same self-arm contract
  } catch (e) {
    Logger.log('FATAL: Cannot prepare spreadsheet: ' + e.message);
    throw e; // Cannot continue without spreadsheet
  }

  var now = new Date();

  // Initialize sheet cache for reduced API calls (v2.10)
  var cache = createSheetCache_(ss);

  ctx = {
    ss: ss,
    cache: cache,  // v2.10: Sheets API caching layer
    now: now,
    config: {},
    summary: {
      cycleId: null,
      intakeProcessed: 0,
      citizensUpdated: 0,
      eventsGenerated: 0,
      auditIssues: []
    }
  };
  if (fire) fire.ctx = ctx;  // engine.275: the wrapper reads summary.cycleId to close the fire record

  // v2.12: Initialize mode flags for replay/dry-run support.
  // Seeded RNG moved to Phase1-SeedRng (after AdvanceTime) — initializing here
  // ran before cycleId/cycleCount existed, so every cycle seeded as 1.
  initializeModeFlags_(ctx);

  // Phase 42 §5.6: shared in-memory Simulation_Ledger. All cycle-path
  // SL writers/readers route through ctx.ledger.rows. Phase 10 commits
  // the final state via a single queueRangeIntent_. Must precede every
  // SL toucher in the cycle.
  initSimulationLedger_(ctx);

  try {
  // ═══════════════════════════════════════════════════════════
  // PHASE 1: CORE TIME + CONFIG
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase1-LoadConfig', function() { loadConfig_(ctx); });
  assertFireConfigLoaded_(ctx, fire);  // engine.275: UNWRAPPED — the config must show the count this fire was admitted on
  // engine.122: UNWRAPPED — missing carry-forward past cycle 1 aborts the run
  // BEFORE AdvanceTime queues the counter bump (abort = zero writes; skips
  // dry-run/replay internally; see loadPreviousEvening.js).
  assertCarryForwardPresent_(ctx);
  safePhaseCall_(ctx, 'Phase1-CanonHoods', function() { loadCanonNeighborhoods_(ctx); });  // engine.99 — ADR-0016 canonical hood set from Neighborhood_Map
  var advanceOk = safePhaseCall_(ctx, 'Phase1-AdvanceTime', function() { advanceWorldTime_(ctx); });
  assertFireAdvanced_(ctx, fire, advanceOk);  // engine.275: UNWRAPPED — no world phase runs unless AdvanceTime finished and produced the admitted Cycle
  safePhaseCall_(ctx, 'Phase1-SeedRng', function() { initializeSeededRng_(ctx); });  // after AdvanceTime so seed = real cycleId (fixes dry-run seed-1 too; replay keeps its stored seed)
  safePhaseCall_(ctx, 'Phase1-Calendar', function() { advanceSimulationCalendar_(ctx); });
  safePhaseCall_(ctx, 'Phase1-ResetAudit', function() { resetCycleAuditIssues_(ctx); });
  safePhaseCall_(ctx, 'Phase1-PrevEvening', function() { loadPreviousEvening_(ctx); });
  safePhaseCall_(ctx, 'Phase1-PrevCycleState', function() { loadPreviousCycleState_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 2: WORLD STATE (MUST run BEFORE population/events)
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase2-SportsSeason', function() { applySportsSeason_(ctx); });
  safePhaseCall_(ctx, 'Phase2-SeasonalWeights', function() { applySeasonalWeights_(ctx); });
  safePhaseCall_(ctx, 'Phase2-SportsFeed', function() { applySportsFeedTriggers_(ctx); });  // v2.14
  safePhaseCall_(ctx, 'Phase2-CivicSentiment', function() { loadCivicVoiceSentiment_(ctx); });  // v1.0 S137b
  safePhaseCall_(ctx, 'Phase2-EditionCoverage', function() { applyEditionCoverageEffects_(ctx); });  // v2.0 S137b
  // civic.38 Task 4 (2): freeze last Cycle's committed gate observations BEFORE any
  // producer of this fire writes (Phase 3 demographics, Phase 10 hood map). Reads only.
  safePhaseCall_(ctx, 'Phase2-CivicStageCohort', function() { freezeCivicStageCohort_(ctx); });
  safePhaseCall_(ctx, 'Phase2-InitiativeEffects', function() { applyInitiativeImplementationEffects_(ctx); });  // v1.0 S137b
  safePhaseCall_(ctx, 'Phase2-Weather', function() { applyWeatherModel_(ctx); });
  // engine.93 Task 9: build the home-hood -> work-hood matrix BEFORE the
  // consumers that need it (CityDynamics daytime lift, Transit ridership +
  // disruption blast-radius). Read-and-aggregate over ctx.ledger (loaded
  // Phase 1) + Business_Ledger; deterministic, writes no sheet.
  safePhaseCall_(ctx, 'Phase2-CommuteFlows', function() { buildCommuteFlows_(ctx); });
  safePhaseCall_(ctx, 'Phase2-NeighborhoodState', function() { loadNeighborhoodState_(ctx); });  // engine.33 — inbound loop (prev cycle's Neighborhood_Map); 2026-09-19: before CityDynamics, which carries a first-tracked hood's mood from it
  safePhaseCall_(ctx, 'Phase2-CityDynamics', function() { applyCityDynamics_(ctx); });
  safePhaseCall_(ctx, 'Phase2-ContentLedger', function() { loadEventContentLedger_(ctx); });  // engine.38 Design A — sheet-resident event content (missing tab = no-op)
  safePhaseCall_(ctx, 'Phase2-CareRule', function() { loadCareRule_(ctx); });  // engine.393 (c): S.careRule from World_Config careLinePoolsOn (utilities/careRule.js); a throw leaves the rule off
  safePhaseCall_(ctx, 'Phase2-UndockedFeed', function() { loadUndockedFeed_(ctx); });  // research.27 2.3 — approved show feed -> S.undockedFeedEntries (missing tab = no-op)
  safePhaseCall_(ctx, 'Phase2-Transit', function() { updateTransitMetrics_Phase2_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 3: POPULATION + CRISIS
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase3-Population', function() { updateWorldPopulation_(ctx); });
  safePhaseCall_(ctx, 'Phase3-Demographics', function() { applyDemographicDrift_(ctx); });
  safePhaseCall_(ctx, 'Phase3-CrisisSpikes', function() { generateCrisisSpikes_(ctx); });
  safePhaseCall_(ctx, 'Phase3-CrisisBuckets', function() { generateCrisisBuckets_(ctx); });
  safePhaseCall_(ctx, 'Phase3-Crime', function() { updateCrimeMetrics_Phase3_(ctx); });
  safePhaseCall_(ctx, 'Phase3-NeighborhoodDemo', function() { updateNeighborhoodDemographics_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 4: RECOVERY + WORLD EVENTS
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase4-CycleRecovery', function() { applyCycleRecovery_(ctx); });
  safePhaseCall_(ctx, 'Phase4-DomainCooldowns', function() { applyDomainCooldowns_(ctx); });
  safePhaseCall_(ctx, 'Phase4-WorldEvents', function() { worldEventsEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase4-FaithEvents', function() { runFaithEventsEngine_(ctx); });
  // engine.11 chaos-cars (T3.13) — stochastic event injection. Last Phase-4 step: after
  // Phase-3 demographic drift, before Phase-5 citizen engines + Phase-6 storyline weaving
  // (so chaos events are visible to arc creation + the Tier-1 cascade same cycle).
  safePhaseCall_(ctx, 'Phase4-CareJusticeDemand', function() { runCareJusticeDemand_(ctx); });
  safePhaseCall_(ctx, 'Phase4-ChaosCars', function() { runChaosCarsEngine_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 5: CITIZENS + RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════
  // S320: Phase5-GenericCitizens REACTIVATED (was S205-disabled). GC is the
  // Tier-5 feeder pool for spouse-drip + engine-lottery promotion (Mike-direct
  // S320). Generator v2.8 fixed the S205 defects: writes Sex, sex-tagged name
  // pools, pool-floor gate (F60/M40, max 8/cycle) preserves no-grow when fed.
  safePhaseCall_(ctx, 'Phase5-GenericCitizens', function() { generateGenericCitizens_(ctx); });
  safePhaseCall_(ctx, 'Phase5-GenericMicroEvents', function() { generateGenericCitizenMicroEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase5-GameModeMicroEvents', function() { generateGameModeMicroEvents_(ctx); });
  // S296 going-home spec: Mike's game session (feed namesUsed) reaches the
  // named players' own rows. Fires only on cycles with feed entries.
  safePhaseCall_(ctx, 'Phase5-GameNightMoments', function() { applyGameNightMoments_(ctx); });

  safePhaseCall_(ctx, 'Phase5-EnsureEventsLedger', function() { ensureWorldEventsLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EnsureMediaLedger', function() { ensureMediaLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EnsureEventsV3', function() { ensureWorldEventsV3Ledger_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EnsureBonds', function() { ensureRelationshipBondSchemas_(ctx); });

  safePhaseCall_(ctx, 'Phase5-LoadBonds', function() { loadRelationshipBonds_(ctx); });
  safePhaseCall_(ctx, 'Phase5-SeedBonds', function() { seedRelationshipBonds_(ctx); });
  safePhaseCall_(ctx, 'Phase5-AllianceBenefits', function() { applyAllianceBenefits_(ctx); });   // engine.397: before its readers

  safePhaseCall_(ctx, 'Phase5-Relationships', function() { runRelationshipEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Neighborhoods', function() { runNeighborhoodEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Universe', function() { runAsUniversePipeline_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Initiatives', function() { runCivicInitiativeEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-ApprovalRatings', function() { updateCivicApprovalRatings_(ctx); });  // v1.0 S137b
  safePhaseCall_(ctx, 'Phase5-CivicModeEvents', function() { generateCivicModeEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase5-MediaModeEvents', function() { generateMediaModeEvents_(ctx); });

  safePhaseCall_(ctx, 'Phase5-BusinessDynamics', function() { applyBusinessDynamics_(ctx); }); // engine.96 Task 5 — before Career so Task 6's decline records land in careerSignals
  safePhaseCall_(ctx, 'Phase5-CivicRoles', function() { runCivicRoleEngine_(ctx); }); // engine.286 Task 6 — after business dynamics: this Cycle's closures + hood momentum are the premise
  safePhaseCall_(ctx, 'Phase5-Maneuver', function() { runManeuverEngine_(ctx); }); // engine.157 — the cycle's risk posture, before every Phase-5 roll that reads it (career, solo door, casino, home, relocation)
  safePhaseCall_(ctx, 'Phase5-Career', function() { runCareerEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Education', function() { runEducationEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Household', function() { runHouseholdEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Conduct', function() { runConductEngine_(ctx); }); // engine.32 T7 — moral tests; engine.400: a crime joins the hood's week and may open a case (before Phase5-Judicial)
  safePhaseCall_(ctx, 'Phase5-Generational', function() { runGenerationalEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Judicial', function() { runJudicialLifecycle_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Youth', function() { runYouthEngine_(ctx); });

  // eventArcEngine_ removed from Phase 5 — arcs load at Phase 8 preload,
  // so this was always a no-op. Arc processing happens via v3Integration.

  safePhaseCall_(ctx, 'Phase5-Intake', function() { processIntake_(ctx); });
  safePhaseCall_(ctx, 'Phase5-NamedCitizens', function() { updateNamedCitizens_(ctx); });
  safePhaseCall_(ctx, 'Phase5-CitizenEvents', function() { generateCitizensEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Promotions', function() { checkForPromotions_(ctx); });

  // ENGINE_REPAIR Row 33 (S301): Bonds moved AFTER CitizenEvents+Promotions —
  // its active-citizen pool builds from S.citizenEvents, which is published by
  // generateCitizensEvents_ above. At the old slot (before every producer) the
  // pool was empty every cycle and detectNewBonds_ never landed a bond.
  // Bond-output consumers all run Phase 6+ (computeRecurringCitizens, briefing
  // generator, storyHook) or read the LoadBonds snapshot (runRelationshipEngine,
  // unchanged, still earlier) — caller-graph clean for this move.
  safePhaseCall_(ctx, 'Phase5-Bonds', function() { runBondEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Advancement', function() { processAdvancementIntake_(ctx); });
  safePhaseCall_(ctx, 'Phase5-HouseholdFormation', function() { processHouseholdFormation_(ctx); });
  safePhaseCall_(ctx, 'Phase5-GenerationalWealth', function() { processGenerationalWealth_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EducationCareer', function() { processEducationCareer_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Trajectory', function() { processNeighborhoodTrajectory_(ctx); });
  safePhaseCall_(ctx, 'Phase5-MigrationTracking', function() { processMigrationTracking_(ctx); });
  // engine.398: crime has victims — after conduct (a citizen's own crime is in the count) and right before the visit
  // pass (a violent victim's clinic visit is counted there); its own seeded streams, no ctx.rng draw.
  safePhaseCall_(ctx, 'Phase5-CrimeVictims', function() { runCrimeVictimPass_(ctx); });
  // engine.404: small visits to care — last in Phase 5, so Phases 1-5 draw as they did; no draw at dial 0.
  safePhaseCall_(ctx, 'Phase5-CareVisits', function() { runCareVisitPass_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 6: EVENT PROCESSING + ANALYSIS
  // ═══════════════════════════════════════════════════════════
  // NOTE: Phase 5 Tier-5 engines (HouseholdFormation, GenerationalWealth,
  // EducationCareer, MigrationTracking) historically used direct sheet
  // writes; the original Session-30 rationale was that subsequent engines
  // read from sheets updated by prior engines. Phase 42 §5.6 (S188) replaced
  // sheet-as-IPC with shared ctx.ledger (the chain still exists, but as
  // in-memory mutation). Cohort-C migration completed S200 (commits a829c7f,
  // ed25ea8, 7f95521, 93cd3a4). See PHASE_42_PATTERNS.md §5.6 + per-engine
  // file headers. Phase 6 engines below have their own write semantics —
  // not audited as part of S200 cohort-C work.
  // engine.193 (S496): Phase5-ChaosDecay retired — Annual_Revenue is owned by
  // applyBusinessDynamics_ (engine.96); the decay's cell intents (priority 100) landed
  // after the dynamics range (90) and overwrote the week's revenue with $1-25 residuals.
  safePhaseCall_(ctx, 'Phase6-FilterNoise', function() { filterNoiseEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase6-Prioritize', function() { prioritizeEvents_(ctx); });

  safePhaseCall_(ctx, 'Phase6-Spotlights', function() { applyNamedCitizenSpotlights_(ctx); });
  safePhaseCall_(ctx, 'Phase6-RecurringCitizens', function() { computeRecurringCitizens_(ctx); });
  safePhaseCall_(ctx, 'Phase6-CivicLoad', function() { applyCivicLoadIndicator_(ctx); });
  safePhaseCall_(ctx, 'Phase6-EconomicRipple', function() { runEconomicRippleEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase6-InitiativeRipple', function() {
    if (typeof applyActiveInitiativeRipples_ === 'function') {
      applyActiveInitiativeRipples_(ctx);
    }
  });
  safePhaseCall_(ctx, 'Phase6-Migration', function() { applyMigrationDrift_(ctx); });
  safePhaseCall_(ctx, 'Phase6-PatternDetect', function() { applyPatternDetection_(ctx); });
  safePhaseCall_(ctx, 'Phase6-ShockMonitor', function() { applyShockMonitor_(ctx); });

  // Arc lifecycle moved to Phase 8 (after v3PreloadContext_ loads eventArcs)
  // Was here as Phase6-ArcLifecycle — but arcs aren't loaded until Phase 8.
  safePhaseCall_(ctx, 'Phase6-Textures', function() { textureTriggerEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase6-TransitSignals', function() {
    if (typeof getTransitStorySignals_ === 'function') {
      var signals = getTransitStorySignals_(ctx);
      if (signals.length > 0) {
        var S = ctx.summary || {};
        S.transitStorySignals = signals;
      }
    }
  });

  // ═══════════════════════════════════════════════════════════
  // PHASE 6.5: PRE-PUBLICATION VALIDATION
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase6.5-Validation', function() {
    if (typeof runPrePublicationValidation_ === 'function') {
      var validationReport = runPrePublicationValidation_(ctx);
      ctx.summary.validationReport = validationReport;
      Logger.log('Phase 6.5: Validation complete - ' + validationReport.overallStatus);
    }
  });

  // ═══════════════════════════════════════════════════════════
  // PHASE 7: EVENING + MEDIA SYSTEMS
  // ═══════════════════════════════════════════════════════════
  // Phase 7 ordering: producers before consumers
  // CityEvents/Nightlife/Sports SET S.cityEvents, S.nightlife, S.nightlifeVolume, S.eveningSports
  // Food READS S.nightlifeVolume; Famous/EveningMedia READ S.eveningSports
  // CitySystems READS S.nightlife, S.eveningSports, S.cityEvents (all three)
  safePhaseCall_(ctx, 'Phase7-CityEvents', function() { buildCityEvents_(ctx); });
  // civic.55 T3: the Mayor visits what happened this week — after the city events exist, before the Phase 10 pulse fold and bond save
  safePhaseCall_(ctx, 'Phase7-MayorVisits', function() { runMayorVisits_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Nightlife', function() { buildNightlife_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Sports', function() { buildEveningSportsAndStreaming_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Food', function() { buildEveningFood_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Famous', function() { buildEveningFamous_(ctx); });
  // engine.391 D3: a dial-weighted scandal on a citizen with a fact on the record this Cycle (pillars out). Before
  // the flush so its fame hit lands in this Cycle's one FameScore write; its own phase so a throw keeps the night.
  safePhaseCall_(ctx, 'Phase7-Scandal', function() { rollCitizenScandals_(ctx); });
  // engine.312 R2.1(d): its own phase, so a Famous-phase throw still persists the Phase-5
  // paper credit beside its Processed marks — one FameScore intent per touched Cultural_Ledger row.
  safePhaseCall_(ctx, 'Phase7-FameFlush', function() { flushCulturalFame_(ctx); });
  safePhaseCall_(ctx, 'Phase7-EveningMedia', function() { buildEveningMedia_(ctx); });
  safePhaseCall_(ctx, 'Phase7-CitySystems', function() { buildCityEveningSystems_(ctx); });
  safePhaseCall_(ctx, 'Phase7-MediaPacket', function() { buildMediaPacket_(ctx); });
  // engine.220 (S461): media feedback runs ONCE per Cycle, inside Phase8-V3Integration.
  // The Phase-7 slot that used to sit here doubled arc.tension and the media
  // sentiment shift every Cycle.
  // engine.266: Phase7-StorylineWeaving and Phase7-ChaosArcs retired with the
  // discontinued Storyline_Tracker (their only input and output).

  safePhaseCall_(ctx, 'Phase7-SeasonalSeeds', function() { applySeasonalStorySeeds_(ctx); });
  safePhaseCall_(ctx, 'Phase7-ChaosWeights', function() { applyChaosCategoryWeights_(ctx); });
  safePhaseCall_(ctx, 'Phase7-StorySeeds', function() { applyStorySeeds_(ctx); });
  // Seed contract v2 (Mike-direct 2026-07-05): joins S.rippleEvents causes with
  // this cycle's LifeHistory citizen events into S.contractSeeds → deck at Phase 10.
  safePhaseCall_(ctx, 'Phase7-ContractSeeds', function() { buildContractSeeds_(ctx); });


  // ═══════════════════════════════════════════════════════════
  // PHASE 8: V3 INTEGRATION + CHICAGO
  // (CycleWeight SIGNAL moved here from Phase 9 so arc engine has the
  // weight/reason/score on ctx.summary. S237: was calling
  // applyCycleWeightForLatestCycle_ — wrapper that ALSO wrote to
  // Riley_Digest before Phase 10 had appended this cycle's row →
  // corrupted previous cycle's row via lastRow fallback. Wrapper +
  // file retired; direct call to applyCycleWeight_ gives the signal
  // with no side effects. writeDigest_ at Phase 10 now writes the
  // canonical cycle row including CycleWeight + Reason from
  // ctx.summary populated here.)
  // ═══════════════════════════════════════════════════════════
  // engine.224 (S461): Phase8-CycleWeightSignal moved AFTER Phase8-V3Integration — the scorer
  // reads S.mediaEffects, S.domainPresence and S.storyHooks, all written inside the integration.
  safePhaseCall_(ctx, 'Phase8-V3Preload', function() { v3PreloadContext_(ctx); });
  // Arc loop DISABLED S313 (Mike-direct): stories are seeded, never re-ingested.
  // Zombie loop — spawner off-path since S185, 36 arcs stuck at peak re-injecting
  // C82-C101. Companion disables: loadActiveArcsFromLedger_ (v3preLoader) +
  // Phase10-Arcs below. processArcLifeCyclev1.js deleted engine.142 S419 (git-reversible).
  // safePhaseCall_(ctx, 'Phase8-ArcLifecycle', function() { processArcLifecycle_(ctx); });
  // Storyline ager DISABLED S407: it worked Storyline_Tracker, DISCONTINUED
  // 2026-08-05 and superseded by Storyline_Ledger. Its C105 line — 9 abandoned,
  // 0 concluded — read as "storylines have no way to end" and opened a chase;
  // it was ageing a tab nothing maintains. The last reader (buildDeskPackets)
  // was repointed at the live ledger the same session, so this now writes to a
  // tab with no readers at all. Writes nothing to ctx — pure sheet-side, so the
  // removal cascades nowhere. Retained for reversibility.
  // engine.141 (S419): both files deleted. updateStorylineStatusv1.2.js had no
  // caller; storylineHealthEngine.js read the same dead tab — on live every one
  // of its 239 rows is Status=abandoned, so the monitor returned at "0 active"
  // every cycle and S.storylineHealth had no reader anywhere. The tab's other
  // engine reader (storyHook.js loadStorylines_) filtered to status=active too
  // and emitted nothing; that block is gone in the same commit. The successor
  // (Storyline_Ledger) is consumed newsroom-side by buildWorldSummary openThreads.
  // safePhaseCall_(ctx, 'Phase8-StorylineStatus', function() { updateStorylineStatus_(ctx); });
  // safePhaseCall_(ctx, 'Phase8-StorylineHealth', function() { monitorStorylineHealth_(ctx); });
  safePhaseCall_(ctx, 'Phase8-V3Integration', function() { v3Integration_(ctx); });
  safePhaseCall_(ctx, 'Phase8-CycleWeightSignal', function() { applyCycleWeight_(ctx); });
  safePhaseCall_(ctx, 'Phase8-DemographicDrift', function() { deriveDemographicDrift_(ctx); });

  // Chicago retired from the sim: the citizen generator (disabled S229) and its
  // files are gone (2026-09-27); Chicago_* tabs stay on the sheet as frozen history.

  // ═══════════════════════════════════════════════════════════
  // PHASE 9: FINAL ANALYSIS + DIGEST
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase9-DigestSummary', function() { applyCompressedDigestSummary_(ctx); });
  // v2.13: Compress LifeHistory into TraitProfiles for archetype-aware event generation
  safePhaseCall_(ctx, 'Phase9-CompressLifeHistory', function() { compressLifeHistory_(ctx); });
  safePhaseCall_(ctx, 'Phase9-FinalizePopulation', function() { finalizeWorldPopulation_(ctx); });
  safePhaseCall_(ctx, 'Phase9-EveningSnapshot', function() { snapshotEveningForCarryForward_(ctx); });
  safePhaseCall_(ctx, 'Phase9-FinalizeCycleState', function() { finalizeCycleState_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 10: PERSISTENCE (write to sheets)
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase10-WriteDigest', function() { writeDigest_(ctx); });
  safePhaseCall_(ctx, 'Phase10-CycleWeather', function() { recordCycleWeather_(ctx); });
  safePhaseCall_(ctx, 'Phase10-RecordEvents25', function() { recordWorldEvents25_(ctx); });
  safePhaseCall_(ctx, 'Phase10-RecordEventsV3', function() { recordWorldEventsv3_(ctx); });

  // engine.11 chaos-cars — resolve the persisted neighborhood residual (load→decay→add fresh→
  // save) BEFORE the writer folds it. Must precede Phase10-NeighborhoodMap; reads this cycle's
  // fresh swings (generator Phase 4) + prior residual (PropertiesService).
  safePhaseCall_(ctx, 'Phase10-ChaosNbhdResolve', function() { resolveChaosNeighborhoodFold_(ctx); });
  safePhaseCall_(ctx, 'Phase10-NeighborhoodMap', function() { saveV3NeighborhoodMap_(ctx); });
  // Arc writer DISABLED S313 (Mike-direct) — Event_Arc_Ledger frozen at 653 rows
  // as historical data. v3LedgerWriter.js deleted engine.142 S419.
  // safePhaseCall_(ctx, 'Phase10-Arcs', function() { saveV3ArcsToLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Bonds', function() { saveRelationshipBonds_(ctx); });
  safePhaseCall_(ctx, 'Phase10-BondLedger', function() { saveV3BondsToLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Domains', function() { saveV3Domains_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Seeds', function() { saveV3Seeds_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Hooks', function() { saveV3Hooks_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Textures', function() { saveV3Textures_(ctx); });

  safePhaseCall_(ctx, 'Phase10-CyclePacket', function() { buildCyclePacket_(ctx); });
  // engine.254 Task 8: the census reads the two care ledgers after their writers ran.
  safePhaseCall_(ctx, 'Phase10-CareJusticeCensus', function() { persistCareJusticeCensus_(ctx); });
  // safePhaseCall_(ctx, 'Phase10-MediaBriefing', function() { generateMediaBriefing_(ctx); });
  // ^ DISABLED S328 W2a (compile-layer rebuild, Mike-approved): Media_Briefing had
  //   ZERO readers in the current pipeline (only its own writer + retired exporters)
  //   while writing 50-60k-char cells every cycle. Retained for reversibility —
  //   same disable pattern as Phase8-ChicagoCitizens (S229).

  // Media Ledger - records cultural entity media mentions (uses ctx.summary.mediaIntake from buildMediaPacket_)
  safePhaseCall_(ctx, 'Phase10-MediaLedger', function() { recordMediaLedger_(ctx); });

  // v2.12: Save cycle seed for replay capability
  safePhaseCall_(ctx, 'Phase10-CycleSeed', function() { saveCycleSeed_(ctx); });

  // Save evening snapshot for next cycle's citizen events
  safePhaseCall_(ctx, 'Phase10-EveningSnapshot', function() { saveEveningSnapshot_(ctx); });
  // Save cycle state for next cycle's analyzers (shock, pattern, recovery)
  safePhaseCall_(ctx, 'Phase10-CycleState', function() { savePreviousCycleState_(ctx); });
  // Phase 42 §5.6: consolidated Simulation_Ledger commit (matches runCyclePhases_).
  safePhaseCall_(ctx, 'Phase10-PopIdHighWater', function() { persistPopIdHighWater_(ctx); }); // engine.90 — mint mark rides the World_Config flush
  safePhaseCall_(ctx, 'Phase10-CommitLedger', function() { commitSimulationLedger_(ctx); });

  // engine.95 — the commit-boundary gate. Every producer has written; what remains is the executor, Phase 11,
  // the flush and the close. If that tail will not fit the wall, the queued writes are saved to _CycleCheckpoint
  // and a one-shot trigger finishes the tail in a fresh execution. Unwrapped by design: its own failure is the
  // save-failed branch. A non-null outcome returns here; both finalizers honour fire.lifecycle.
  var ckOutcome = checkpointGate_(ctx, fire);
  if (ckOutcome) return ckOutcome;

  // Execute all queued write intents (V3 persistence model)
  safePhaseCall_(ctx, 'Phase10-ExecuteIntents', function() { executePersistIntents_(ctx); });
  checkExecutorStats_(ctx, fire);   // engine.95 part 9: a required write that did not land is a failed Cycle, not a silent stat

  // v3.2 REMOVED: appendPopulationHistory_ had a cache-flush ordering bug —
  // it read row 2 before cache.flush(), capturing stale previous-cycle values.
  // Nothing reads the history rows. World_Population is a single-row state sheet.

  // ═══════════════════════════════════════════════════════════
  // PHASE 11: MEDIA INTAKE — process any unprocessed intake rows
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase11-MediaIntake', function() { processMediaIntake_(ctx); });
  safePhaseCall_(ctx, 'Phase11-BusinessArchive', function() { archiveClosedBusinesses_(ctx); }); // engine.96 Task 7 — post-commit copy-verify-remove of drained closures
  safePhaseCall_(ctx, 'Phase11-CitizenArchive', function() { archiveCitizenExits_(ctx); }); // engine.90 — deceased/Traded rows leave Simulation_Ledger for Citizen_Archive (flag citizenArchiveEnabled)

  // engine.38 B1 — final step: bound LifeHistory_Log (full-population coverage
  // grows it ~600-750 rows/cycle). Cheap getLastRow gate; heavy trim only above
  // CYCLE_TRIGGER_ROWS. MUST be last — it rewrites the whole log tab.
  safePhaseCall_(ctx, 'Phase11-MaintainLifeHistoryLog', function() { maintainLifeHistoryLog_(ctx); });

  } catch (fatalError) {
    // Log fatal error that crashed the entire cycle
    logEngineError_(ctx, 'FATAL-CycleError', fatalError);
    throw fatalError; // Re-throw so Apps Script logs it
  } finally {
    // v2.10: Flush cached writes to sheets. engine.95: a fire that checkpointed (or failed to) never flushes
    // the world's queued writes or repairs the counter — the queue is in the checkpoint, or the Cycle stopped.
    if (ctx && ctx.cache && !(fire && fire.lifecycle)) {
      flushCacheAndVerify_(ctx, fire);
    }

    // Log cycle completion summary. G-RC6 (engine.19, S226): report
    // engineErrorCount (Engine_Errors sheet append count) — NOT
    // auditIssues.length, which conflates errors with crisis-bucket pushes
    // and produced the "errors logged: 2 vs Engine_Errors row: 1" gap.
    var engineErrors = (ctx && ctx.summary && ctx.summary.engineErrorCount) || 0;
    var auditIssueCount = (ctx && ctx.summary && ctx.summary.auditIssues) ? ctx.summary.auditIssues.length : 0;
    emitPhaseTimings_(ctx);  // engine.95 Task 2 — PHASE_TIMING markers (clasp logs pattern)
    // engine.128 — report how many times the cycle drew from ctx.rng. The old
    // PRNG fell into a shared 10,466-value ring somewhere around draw 5,700-8,800,
    // so this number is what sizes how much of a cycle was inside it. The RNG is
    // fixed; this stays as the standing entropy-exposure gauge.
    var rngDraws = (ctx && ctx.rng && typeof ctx.rng.draws === 'number') ? ctx.rng.draws : 'n/a';
    Logger.log('Cycle completed. Engine errors logged: ' + engineErrors + '; audit issues tracked: ' + auditIssueCount + '; rng draws: ' + rngDraws);
  }
}


/**
 * ============================================================================
 * LOAD CONFIG (v2.10 - uses cache)
 * ============================================================================
 */
function loadConfig_(ctx) {
  // v2.10: Use cache instead of direct sheet access
  var cached = ctx.cache.getData('World_Config');
  if (!cached.exists) return;

  var values = cached.values;
  for (var r = 1; r < values.length; r++) {
    var key = (values[r][0] || '').toString().trim();
    if (!key) continue;

    var val = values[r][1];
    if (typeof val === 'string') {
      var num = parseFloat(val);
      if (!isNaN(num)) val = num;
    }
    ctx.config[key] = val;
  }
}


/**
 * ============================================================================
 * ADVANCE WORLD TIME (v2.10 - uses cache)
 * ============================================================================
 */
function advanceWorldTime_(ctx) {
  // v2.10: Use cache for reads, queue writes
  var cached = ctx.cache.getData('World_Config');
  if (!cached.exists) return;

  var values = cached.values;

  var cycleRow = null;
  var lastRunRow = null;

  for (var r = 1; r < values.length; r++) {
    var k = (values[r][0] || '').toString().trim();
    if (k === 'cycleCount') cycleRow = r + 1;
    if (k === 'lastRun') lastRunRow = r + 1;
  }

  var cycle = Number(ctx.config.cycleCount || 0);

  // DRY-RUN FIX: Don't increment cycle in dry-run mode
  var isDryRun = ctx.mode && ctx.mode.dryRun;
  if (!isDryRun) {
    cycle++;
  }

  ctx.summary.cycleId = cycle;

  // v2.10: Queue writes instead of immediate writes
  // DRY-RUN FIX: Don't queue writes in dry-run mode (executePersistIntents will skip anyway, but be explicit)
  if (!isDryRun) {
    if (cycleRow) ctx.cache.queueWrite('World_Config', cycleRow, 2, cycle);
    if (lastRunRow) ctx.cache.queueWrite('World_Config', lastRunRow, 2, ctx.now);
  }

  ctx.config.cycleCount = cycle;
}


/**
 * engine.136 — read-back guard on the one write the whole cycle's identity
 * rides on.
 *
 * advanceWorldTime_ QUEUES World_Config.cycleCount in Phase 1; the value does
 * not reach the sheet until the end-of-cycle ctx.cache.flush(). A flush that
 * threw used to be Logger-only, so the cycle reported success while the sheet
 * still held the previous cycleCount and every other tab held the new one —
 * bench C110 (2026-08-30): a Google transient ate the flush and the response,
 * leaving World_Config at 109 against LifeHistory_Log / Carry_Forward_Store /
 * World_Population at 110. Nothing in Engine_Errors said so.
 *
 * Reads the cell back off the spreadsheet, never the cache — the cache is what
 * just failed, and its queue is cleared by the flush either way.
 *
 * Never throws: a failure here must not become the thing that breaks close.
 */
/**
 * engine.95 — the end-of-cycle flush + counter verify, shared by the runner's finally and the resume.
 * The partial-flush and thrown-flush branches are engine.136's; fire.commitProblem is engine.275's.
 */
function flushCacheAndVerify_(ctx, fire) {
  try {
    var flushStats = ctx.cache.flush();
    Logger.log('Cache flush: ' + flushStats.writes + ' writes, ' + flushStats.appends + ' appends');
    if (flushStats.errors && flushStats.errors.length > 0) {
      // engine.136 — a PARTIAL flush is as silent as a failed one: these
      // rows were queued all cycle and never landed. Logger-only before.
      logEngineError_(ctx, 'Phase11-CacheFlushPartial', new Error(
        flushStats.errors.length + ' queued write(s) did not land: ' + flushStats.errors.join(', ')));
      if (fire) fire.commitProblem = flushStats.errors.length + ' queued write(s) did not land';  // engine.275: a known missing write is not a done
    }
  } catch (flushErr) {
    // engine.136 — was Logger-only. Every queued write of the cycle is lost
    // here, cycleCount included; that has to reach Engine_Errors.
    logEngineError_(ctx, 'FATAL-CacheFlush', flushErr);
    if (fire) fire.commitProblem = 'the cache flush threw: ' + flushErr.message;  // engine.275
  }
  // engine.136 — runs after either branch: a flush can also report success
  // and still not have moved the cell (C110's transient took the response too).
  verifyCycleCountPersisted_(ctx);
}

/**
 * engine.95 part 9 — the executor collects failures into stats.errors and clears every queue regardless
 * (persistenceExecutor.js); the runner used to discard the return. A missing stats object (the phase threw)
 * or a non-empty errors list is a required write that did not land: fire.commitProblem, so the close reads
 * `failed`, and one Engine_Errors row naming the sheets. The fire response carries the stats (out.persist).
 */
var ENGINE95_PERSIST_DIAG = null;
function checkExecutorStats_(ctx, fire) {
  var stats = ctx && ctx.persist ? ctx.persist.executionStats : null;
  var problem = null;
  if (!stats) problem = 'the intent executor reported no stats (it threw before finishing)';
  else if (stats.errors && stats.errors.length > 0) {
    problem = stats.errors.length + ' queued intent(s) did not land: ' + stats.errors.slice(0, 3).join('; ') + (stats.errors.length > 3 ? ' …' : '');
  }
  ENGINE95_PERSIST_DIAG = { executed: stats ? stats.executed : 0, errors: stats && stats.errors ? stats.errors.slice() : ['no stats'] };
  if (problem) {
    if (fire) fire.commitProblem = problem;
    logEngineError_(ctx, 'Phase10-ExecuteIntents', new Error('engine.95: ' + problem));
  }
  return problem;
}

function verifyCycleCountPersisted_(ctx) {
  if (!ctx || !ctx.ss || !ctx.summary) return;
  if (ctx.mode && (ctx.mode.dryRun || ctx.mode.replay)) return;

  var expected = Number(ctx.summary.cycleId);
  if (!isFinite(expected) || expected <= 0) return;

  try {
    var sheet = ctx.ss.getSheetByName('World_Config');
    if (!sheet) return;
    var values = sheet.getDataRange().getValues();
    for (var r = 1; r < values.length; r++) {
      if ((values[r][0] || '').toString().trim() !== 'cycleCount') continue;
      var actual = Number(values[r][1]);
      if (actual === expected) return;

      // The stall signature, and the only shape we repair: the sheet still
      // holds the cycle we just advanced FROM. Anything else -- a jump, a
      // manual edit, a value ahead of us -- is someone else's intent and gets
      // reported, never overwritten.
      if (actual !== expected - 1) {
        logEngineError_(ctx, 'FATAL-CycleCountUnexpected', new Error(
          'World_Config.cycleCount read back as ' + values[r][1] + ' after flush, expected ' +
          expected + '. Not the stall signature (' + (expected - 1) + '), so it was NOT ' +
          'repaired automatically. Reconcile the cell by hand before the next fire.'));
        return;
      }

      repairCycleCount_(ctx, sheet, r + 1, expected, values[r][1]);
      return;
    }
  } catch (e) {
    Logger.log('cycleCount read-back failed: ' + e.message);
  }
}


/**
 * engine.136 -- writes the cycle counter the flush failed to land, direct.
 *
 * Error-path carve-out, same class and same reasoning as logEngineError_'s
 * Engine_Errors append: the deferred channel is the thing that just failed, so
 * a queued repair would be swallowed by the same fault. One cell, one shape,
 * guarded by the caller. Listed in docs/engine/SHEETS_MANIFEST.md section 9.
 *
 * Why repair rather than only report: nothing guards a re-run. The next fire
 * reads cycleCount off this cell, so a stall at N-1 sends the engine through
 * cycle N a second time over a world whose every other tab already lived it --
 * doubled life-history rows, doubled ageing, doubled employment transitions.
 * Detection alone only helps if a human reads Engine_Errors between fires, and
 * the whole direction of this build is that nobody has to.
 *
 * Logs either way. An auto-repair nobody can see is its own silent failure.
 */
function repairCycleCount_(ctx, sheet, rowNum, expected, sawValue) {
  var repaired = false;
  var readBack = null;

  try {
    sheet.getRange(rowNum, 2).setValue(expected);
    readBack = Number(sheet.getRange(rowNum, 2).getValue());
    repaired = (readBack === expected);
  } catch (e) {
    Logger.log('cycleCount repair write failed: ' + e.message);
  }

  if (repaired) {
    logEngineError_(ctx, 'Phase11-CycleCountRepaired', new Error(
      'World_Config.cycleCount read back as ' + sawValue + ' after flush, expected ' +
      expected + ' -- the flush lost it. Rewritten to ' + expected + ' and verified. ' +
      'The cycle data itself landed through Phase 10; only the counter stalled.'));
  } else {
    logEngineError_(ctx, 'FATAL-CycleCountRepairFailed', new Error(
      'World_Config.cycleCount is ' + sawValue + ', expected ' + expected +
      ', and the repair write did not take (read back ' + readBack + '). The next ' +
      'fire will re-run cycle ' + expected + ' over a world already past it. ' +
      'Set the cell to ' + expected + ' by hand before firing.'));
  }
}


/**
 * ============================================================================
 * UPDATE WORLD POPULATION v2.3 (v2.14 - deterministic RNG)
 * ============================================================================
 *
 * Safe, realistic city-level population update with GodWorld Calendar integration.
 *
 * v2.2 Enhancements (v2.10):
 * - Uses sheet cache for reads, queued writes for batching
 *
 * v2.1 Enhancements:
 * - Full 30+ holiday awareness for migration patterns
 * - First Friday population dynamics
 * - Creation Day settling effects
 * - Sports season crowd impacts
 * - Cultural activity and community engagement modifiers
 * - Holiday-specific illness patterns
 *
 * Still NEVER touches:
 * - Named citizens
 * - Roles
 * - Status
 * - Neighborhoods
 * - Simulation_Ledger
 */
function updateWorldPopulation_(ctx) {

  var rng = safeRand_(ctx);

  // v2.10: Use cache for reads
  var cached = ctx.cache.getData('World_Population');
  if (!cached.exists) return;

  var values = cached.values;
  if (values.length < 2) return;

  var header = values[0];
  var row = values[1];

  // v2.10: Use createColIndex_ for efficient lookups
  var idx = createColIndex_(header);

  var iTotal = idx('totalPopulation');
  var iIll = idx('illnessRate');
  var iEmp = idx('employmentRate');
  var iMig = idx('migration');
  var iEcon = idx('economy');

  var total = Number(row[iTotal] || 0);
  var ill = Number(row[iIll] || 0.05);
  var emp = Number(row[iEmp] || 0.91);
  var mig = Number(row[iMig] || 0);
  var econ = (row[iEcon] || "stable").toString();

  // ═══════════════════════════════════════════════════════════════════════════
  // PULL WORLD CONTEXT
  // ═══════════════════════════════════════════════════════════════════════════
  var S = ctx.summary;

  var season = S.season;
  var weather = S.weather || { type: "clear", impact: 1 };
  var chaos = S.worldEvents || [];
  var dynamics = S.cityDynamics || {
    sentiment: 0, publicSpaces: 1, traffic: 1,
    culturalActivity: 1, communityEngagement: 1
  };
  var sports = S.sportsSeason || "off-season";

  // Calendar context
  var holiday = S.holiday || "none";
  var holidayPriority = S.holidayPriority || "none";
  var isFirstFriday = S.isFirstFriday || false;
  var isCreationDay = S.isCreationDay || false;

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. ILLNESS UPDATE
  // ═══════════════════════════════════════════════════════════════════════════

  // Random micro-shift
  ill += (rng() - 0.5) * 0.001;

  // Seasonal illness pressure
  if (season === "Winter") ill += 0.0008;
  if (season === "Spring") ill -= 0.0003;

  // Weather influence
  if (weather.type === "fog") ill += 0.0005;
  if (weather.type === "rain") ill += 0.0004;
  if (weather.type === "heatwave") ill += 0.0006;
  if (weather.type === "storm") ill += 0.0003;

  // City mood
  if (dynamics.sentiment <= -0.5) ill += 0.0004;

  // Holiday illness patterns - large gatherings increase transmission
  var gatheringHolidays = [
    "Thanksgiving", "Holiday", "NewYearsEve", "NewYear"
  ];
  if (gatheringHolidays.indexOf(holiday) >= 0) {
    ill += 0.0006;
  }

  // Post-holiday illness bump (winter holidays especially)
  var winterHolidays = ["Holiday", "NewYear"];
  if (winterHolidays.indexOf(holiday) >= 0 && season === "Winter") {
    ill += 0.0004;
  }

  // First Friday - slight increase from crowds
  if (isFirstFriday) {
    ill += 0.0002;
  }

  // High community engagement can improve health awareness
  if (dynamics.communityEngagement >= 1.4) {
    ill -= 0.0002;
  }

  if (ill < 0) ill = 0;
  if (ill > 0.15) ill = 0.15;

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. EMPLOYMENT RATE UPDATE
  // ═══════════════════════════════════════════════════════════════════════════

  // Slight drift to stay realistic
  emp += (rng() - 0.5) * 0.0012;

  // Sentiment influence
  if (dynamics.sentiment <= -0.4) emp -= 0.0008;
  if (dynamics.sentiment >= 0.4) emp += 0.0006;

  // Weather → work disruptions
  if (weather.impact >= 1.3) emp -= 0.0005;

  // Holiday employment effects - retail holidays boost employment
  var retailHolidays = ["Holiday", "Valentine", "MothersDay", "FathersDay"];
  if (retailHolidays.indexOf(holiday) >= 0) {
    emp += 0.0008;
  }

  // Summer/outdoor event holidays boost service employment

  // Sports employment — engine.204/205 §2.2: game-week volume, not the phase word
  // (championship-week constant .001 at intensity 1; a week without games adds nothing)
  var sportsCity = S.sportsCity || {};
  var sportsIntensity = Number(sportsCity.intensity) || 0;
  emp += 0.001 * sportsIntensity;

  // First Friday boosts arts/service employment
  if (isFirstFriday) {
    emp += 0.0004;
  }

  // High cultural activity boosts employment
  if (dynamics.culturalActivity >= 1.4) {
    emp += 0.0004;
  }

  if (emp < 0) emp = 0;
  if (emp > 1) emp = 1;

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. BIRTHS & DEATHS (SEASON-ADJUSTED + ILLNESS-COUPLED v2.11)
  // ═══════════════════════════════════════════════════════════════════════════

  var baseBirthRate = 0.010;
  var baseDeathRate = 0.008;

  // Seasonal patterns
  if (season === "Summer") baseBirthRate += 0.002;
  if (season === "Winter") baseDeathRate += 0.002;

  // More births expected in Fall (9 months after winter holidays)
  if (season === "Fall") baseBirthRate += 0.001;

  // Severe weather increases death rate slightly
  if (weather.impact >= 1.5) baseDeathRate += 0.001;

  // v2.11: Illness coupled to mortality
  // Higher illness rates increase death rate proportionally
  // At 5% illness (baseline): no modifier
  // At 10% illness: +0.001 death rate
  // At 15% illness (max): +0.002 death rate
  var ILLNESS_MORTALITY_FACTOR = 0.02; // 2% of illness rate adds to death rate
  var illnessDeathModifier = Math.max(0, (ill - 0.05)) * ILLNESS_MORTALITY_FACTOR;
  baseDeathRate += illnessDeathModifier;

  var births = Math.round(total * baseBirthRate);
  var deaths = Math.round(total * baseDeathRate);

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. MIGRATION UPDATE (Full Calendar Awareness)
  // ═══════════════════════════════════════════════════════════════════════════

  // Base fluctuation
  mig += Math.round((rng() - 0.5) * 20);

  // TRAVEL HOLIDAYS - High movement volatility
  var travelHolidays = [
    "Thanksgiving", "Holiday", "NewYear", "NewYearsEve"
  ];
  if (travelHolidays.indexOf(holiday) >= 0) {
    mig += Math.round((rng() - 0.5) * 50);
  }

  // GATHERING HOLIDAYS - Net inflow for celebrations

  // CULTURAL HOLIDAYS - Diaspora visitors

  // MINOR HOLIDAYS - Slight local movement
  var minorHolidays = [
    "Valentine", "Easter", "Halloween",
    "MothersDay", "FathersDay"
  ];
  if (minorHolidays.indexOf(holiday) >= 0) {
    mig += Math.round((rng() - 0.5) * 20);
  }

  // CIVIC OBSERVATION HOLIDAYS - Reduced movement

  // HOLIDAY PRIORITY EFFECTS
  if (holidayPriority === "major") {
    mig += Math.round((rng() - 0.5) * 30);
  } else if (holidayPriority === "oakland") {
    mig += Math.round(rng() * 35);
  } else if (holidayPriority === "cultural") {
    mig += Math.round(rng() * 20);
  }

  // FIRST FRIDAY - Draws visitors to arts districts
  if (isFirstFriday) {
    mig += Math.round(rng() * 30);
  }

  // CREATION DAY - Settling effect
  if (isCreationDay) {
    mig += Math.round(rng() * 15);
  }

  // SPORTS — engine.204/205 §2.2: visitors follow the week's volume at its reach; no
  // games, no draw (the rng is only consumed when a game week can move anyone)
  var sportsPull = sportsIntensity * (Number(sportsCity.reach) || 0);
  if (sportsPull > 0) mig += Math.round(rng() * 60 * sportsPull);

  // CHAOS → MOVEMENT VOLATILITY
  if (chaos.length > 0) mig += Math.round((rng() - 0.5) * 30);
  if (chaos.length >= 5) mig += Math.round((rng() - 0.5) * 20);

  // CITY DYNAMICS
  if (dynamics.publicSpaces >= 1.4) mig += Math.round((rng() - 0.5) * 20);
  if (dynamics.culturalActivity >= 1.4) mig += Math.round(rng() * 15);
  if (dynamics.communityEngagement >= 1.3) mig += Math.round(rng() * 10);

  // WEATHER PUSH
  if (weather.impact >= 1.3) mig += Math.round((rng() - 0.5) * 15);
  if (weather.impact >= 1.5) mig += Math.round((rng() - 0.5) * 25);

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. NEW TOTAL POPULATION (v2.11: migration clamped)
  // ═══════════════════════════════════════════════════════════════════════════

  // v2.11: Clamp migration to prevent unrealistic swings
  // Max migration per cycle = 0.5% of total population
  var MAX_MIGRATION_RATE = 0.005;
  var maxMigration = Math.round(total * MAX_MIGRATION_RATE);
  mig = Math.max(-maxMigration, Math.min(maxMigration, mig));

  total = total + births - deaths + mig;
  if (total < 0) total = 0;

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. ECONOMY LABEL — engine.281 (d): one label, one owner. applyDemographicDrift_
  // (Phase3-Demographics, the next phase; engine.102 sole owner of the sheet cell) sets the
  // Cycle's label from economic mood + chaos + holiday + the sports week and publishes it
  // to S.worldPopulation.economy. Until it runs, econ is last Cycle's label as read from
  // the sheet row. (This function used to derive its own label from employment, so the
  // packet / story seeds and the sheet / media packet could print two economies.)
  // ═══════════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════════
  // WRITE BACK TO SHEET (v2.10: queued writes with column bounds checking)
  // ═══════════════════════════════════════════════════════════════════════════
  // engine.102 ownership fix (S361): illnessRate/employmentRate/economy writes
  // REMOVED. applyDemographicDrift_ (Phase3-Demographics, config-driven per
  // World_Config W2b keys) is the sole owner of those three stats. This
  // function's queued writes flush at cycle-end (the `finally` cache.flush) and
  // silently overwrote the drift engine's values every cycle since the v2.10
  // cache refactor (d02dbf8d, 2026-01-21) flipped the last-writer. Local ill/
  // emp/econ stay as READS for the births-deaths coupling and summary below.
  // This function still owns totalPopulation + migration (v2.3 separation).

  // S409 (A7): births/deaths/mig are all Math.round'd, so total only carried
  // decimals because the stored seed value did (live 389122.0135). A count is
  // integral; rounding here heals the legacy fraction forward, loses nothing.
  if (iTotal >= 0) ctx.cache.queueWrite('World_Population', 2, iTotal + 1, Math.round(total));
  if (iMig >= 0) ctx.cache.queueWrite('World_Population', 2, iMig + 1, mig);

  // ═══════════════════════════════════════════════════════════════════════════
  // STORE IN CTX FOR DOWNSTREAM USE
  // ═══════════════════════════════════════════════════════════════════════════
  S.worldPopulation = {
    totalPopulation: total,
    illnessRate: ill,
    employmentRate: emp,
    migration: mig,
    economy: econ,
    calendarFactors: {
      holiday: holiday,
      holidayPriority: holidayPriority,
      isFirstFriday: isFirstFriday,
      isCreationDay: isCreationDay,
      sportsSeason: sports
    }
  };
  
  ctx.summary = S;
}


// S237 REMOVED: `appendPopulationHistory_` (was here at L897-938). Two
// v3.2-removed comment markers at the cycle-phases entry points (L438 +
// L1738 — both kept as archaeology) confirmed the function had been
// unreachable since v3.2. Caller graph audit verified zero callers
// project-wide; only references left were the two removal markers and
// the function's own Logger.log strings. Body was a Phase-10-following
// step that copied World_Population row 2 → end-of-sheet for trend
// history; superseded by the explicit cache-flush-aware history path
// noted in the L438 marker. Surfaced during Phase 42 §B5 audit-miss 3
// per-site classification as the 3rd dead-function in same audit pass
// (alongside applyCycleWeightForLatestCycle_ stub + determineNoteType_).
// Pattern: feedback_measure-twice-cascading-effects (cohort-C scope
// expansion class — dead writers masquerading as migration candidates).


/**
 * ============================================================================
 * PROCESS INTAKE v2.11 — Transactional (stage-then-commit)
 * ============================================================================
 * Stages all valid rows in memory first, then batch writes.
 * Prevents partial intake corruption if cycle crashes mid-execution.
 */
/**
 * Helper: Pad string to specified length (ES5-compatible padStart replacement)
 */
function padStart_(str, targetLength, padChar) {
  str = String(str);
  padChar = padChar || '0';
  while (str.length < targetLength) {
    str = padChar + str;
  }
  return str;
}

/**
 * Phase 42 §B5 audit-miss 3 carve-out (S237): the `intake.getRange(...).
 * clearContent()` direct write at L1085 is intentional. Intake is an
 * operator-fed source tab; processIntake_'s stage-then-clear pattern is
 * transactional with its own ledger.rows push. Deferring the clear to
 * Phase 10 would split that transaction across phases (stage commits, but
 * clear waits; if Phase 10 partial-fails the source rows live on and are
 * re-staged next cycle → duplicates). The writeIntents API also has no
 * clear intent type; introducing one would be invasive for a single
 * use-case. Same reasoning as the (since retired, 2026-09-09)
 * healthCauseIntake operator-fired carve-out documented in engine.md
 * §Phase 11 media intake (S236).
 */
function processIntake_(ctx) {
  // Phase 42 §5.6: SL writes via shared ctx.ledger (push staged rows;
  // Phase 10 consolidated commit auto-extends the sheet). Direct
  // sheet-append removed — would clobber checkForPromotions /
  // processAdvancementIntake pushes that ran later in Phase 5.
  if (!ctx.ledger) {
    throw new Error('processIntake_: ctx.ledger not initialized');
  }
  var intake = ctx.ss.getSheetByName('Intake');
  if (!intake) return;

  var intakeVals = intake.getDataRange().getValues();
  if (intakeVals.length < 2) return;

  var intakeHeader = intakeVals[0];
  var ledgerHeader = ctx.ledger.headers;
  // (ledgerVals composite removed engine.58 — getMaxPopId_ was only needed by
  // the direct-SL-mint path, which now routes to Generic_Citizens instead.)

  var idxI = function(name) { return intakeHeader.indexOf(name); };
  var idxL = function(name) { return ledgerHeader.indexOf(name); };

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 1 (engine.51 v3, S302): lean intake schema — First | Last | Age |
  // Neighborhood | RoleType | Category | Family | Notes | IntakeStatus.
  // Operator/story supplies what the story established; code derives the rest
  // (category salary from Economic_Parameters, BirthYear, neighborhood,
  // education). Existing names bump UsageCount + apply non-blank edits —
  // never mint duplicates. Ambiguity → IntakeStatus=review, never guess.
  // ═══════════════════════════════════════════════════════════════════════════
  var iF = idxI('First'), iLa = idxI('Last'), iAge = idxI('Age'),
      iNbhd = idxI('Neighborhood'), iRole = idxI('RoleType'),
      iCat = idxI('Category'), iFam = idxI('Family'),
      iNotes = idxI('Notes'), iStat = idxI('IntakeStatus');
  if (iF < 0 || iLa < 0 || iStat < 0) {
    Logger.log('processIntake_ v3: Intake tab is not on the lean engine.51 schema (needs First/Last/IntakeStatus) — skipping');
    return;
  }

  var S = ctx.summary || (ctx.summary = {});
  var cycle = S.cycleId || S.cycle || 0;
  var rng = ctx.rng;
  if (typeof rng !== 'function') throw new Error('processIntake_ v3: ctx.rng required');

  var econPools = buildIntakeSalaryPools_(ctx);
  var lFirstCol = idxL('First'), lLastCol = idxL('Last');
  var nameIndex = buildNameIndex_(ctx.ledger.rows, lFirstCol, lLastCol, null, 0);
  var logSheet = ctx.ss.getSheetByName('LifeHistory_Log');
  var stamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);

  // engine.58 (S320): GC-as-entry — unknown names route to Generic_Citizens
  // (Tier-5 waiting room), never direct SL mint (Mike-ruled: "there should be
  // a reason we are tracking you"). Known GC names tick EmergenceCount instead
  // of duplicating; SL row is earned at EmergenceCount 3 (Phase 5 checkpoint).
  // engine.148 (builder-ruled 2026-09-05): the migration wave is the one
  // exception — an under-floor hood fills from the waiting room without the
  // tick gate (checkForPromotions_ → selectFloorWaveRows_, World_Config
  // hoodFloorPromotePerCycle). The lottery road stays for everyone else.
  var gcSheet = ctx.ss.getSheetByName('Generic_Citizens');
  var gcVals = gcSheet ? gcSheet.getDataRange().getValues() : [['First', 'Last']];
  var gcHeader = gcVals[0];
  var idxG = function(name) { return gcHeader.indexOf(name); };
  var gEmerCol = idxG('EmergenceCount');
  var gcIndex = {};   // normKey -> GC sheet row (1-based); -1 = queued this batch
  var gcCounts = {};  // GC sheet row -> pending EmergenceCount value
  for (var gg = 1; gg < gcVals.length; gg++) {
    var gKey = normalizeCitizenName_((gcVals[gg][idxG('First')] || '').toString()) + ' ' +
               normalizeCitizenName_((gcVals[gg][idxG('Last')] || '').toString());
    if (gKey.trim()) gcIndex[gKey] = gg + 1;
  }

  var statusWrites = [];   // [row1, text] — audit trail; rows are never cleared
  var minted = 0, updated = 0;
  // engine.109 (S419): THE HOUSEHOLD DOOR — the one bounded exception to the
  // S320 rule below. A complete household (a head plus spouse / children /
  // parents sharing one Family key, every one new to the ledger) mints to
  // Simulation_Ledger through the same promotion populator a Tier-5 ascent
  // uses: rows queued to Advancement_Intake1 here, minted + wired by
  // processAdvancementRows_ at Phase5-Advancement later this Phase. The family
  // is the reason. Every other row on this tab keeps earning its row. Boundary
  // and rules: queueHouseholdIntake_ (processAdvancementIntake.js).
  var hhPlan = (typeof queueHouseholdIntake_ === 'function')
    ? queueHouseholdIntake_(ctx, intake, intakeVals, intakeHeader, nameIndex, cycle)
    : { rows: {}, statusWrites: [] };
  for (var hw = 0; hw < hhPlan.statusWrites.length; hw++) statusWrites.push(hhPlan.statusWrites[hw]);

  for (var r = 1; r < intakeVals.length; r++) {
    var row = intakeVals[r];

    var first = (row[iF] || '').toString().trim();
    var last = (row[iLa] || '').toString().trim();
    if (!first && !last) continue;
    var statNow = (row[iStat] || '').toString().trim();
    if (statNow && !/^waiting —/.test(statNow)) continue; // already minted/updated/review; engine.351: a waiting row is read again
    if (hhPlan.rows[r + 1]) continue; // engine.109: this row went through the household door

    if (!first || !last) {
      statusWrites.push([r + 1, 'review — needs both First and Last']);
      continue;
    }
    // Honorific-as-first-name is the POP-01021 mint vector ("Dr." + "Keane") —
    // unidentifiable, route to review (Row 30 discipline; RE shared from
    // processAdvancementIntake.js).
    if (typeof USAGE_HONORIFIC_RE !== 'undefined' && USAGE_HONORIFIC_RE.test(first)) {
      statusWrites.push([r + 1, 'review — "' + first + '" is an honorific, not a first name']);
      continue;
    }

    var age = Number(row[iAge]) || 0;
    var nbhd = iNbhd >= 0 ? (row[iNbhd] || '').toString().trim() : '';
    var givenRole = iRole >= 0 ? (row[iRole] || '').toString().trim() : '';
    var rawCat = iCat >= 0 ? (row[iCat] || '').toString().trim() : '';
    var family = iFam >= 0 ? (row[iFam] || '').toString().trim() : '';
    var notes = iNotes >= 0 ? (row[iNotes] || '').toString().trim() : '';

    var category = normalizeIntakeCategory_(rawCat);
    if (category === null) {
      statusWrites.push([r + 1, 'review — unknown category "' + rawCat + '"']);
      continue;
    }

    var normKey = normalizeCitizenName_(first) + ' ' + normalizeCitizenName_(last);
    var hits = nameIndex[normKey] || [];

    if (hits.length > 1) {
      statusWrites.push([r + 1, 'review — name matches ' + hits.length + ' existing citizens']);
      continue;
    }

    if (hits.length === 1) {
      // EXISTING CITIZEN — bump usage, apply non-blank fields as edits
      var lr = hits[0];
      var lRow = ctx.ledger.rows[lr];
      var popIdE = idxL('POPID') >= 0 ? lRow[idxL('POPID')] : '';
      var edits = [];
      if (idxL('UsageCount') >= 0) {
        lRow[idxL('UsageCount')] = (Number(lRow[idxL('UsageCount')]) || 0) + 1;
      }
      if (nbhd && idxL('Neighborhood') >= 0 && String(lRow[idxL('Neighborhood')]).trim() !== nbhd) {
        edits.push('Neighborhood: ' + String(lRow[idxL('Neighborhood')]).trim() + ' -> ' + nbhd);
        lRow[idxL('Neighborhood')] = nbhd;
      }
      if (givenRole && idxL('RoleType') >= 0 && String(lRow[idxL('RoleType')]).trim() !== givenRole) {
        edits.push('RoleType: ' + String(lRow[idxL('RoleType')]).trim() + ' -> ' + givenRole);
        lRow[idxL('RoleType')] = givenRole;
        // engine.354 (builder 2026-12-06): the tag follows the title by the one rule — a row that carries a tag
        // takes the new title's; a row with none keeps none; the sports sentinel is never touched.
        if (idxL('EconomicProfileKey') >= 0 && typeof roleTagFor_ === 'function') {
          var oldKey354 = String(lRow[idxL('EconomicProfileKey')] || '').trim();
          var newKey354 = (oldKey354 && oldKey354 !== 'SPORTS_OVERRIDE') ? roleTagFor_(givenRole) : oldKey354;
          if (newKey354 !== oldKey354) { edits.push('EconomicProfileKey: ' + oldKey354 + ' -> ' + newKey354); lRow[idxL('EconomicProfileKey')] = newKey354; }
        }
        // engine.146 (S411): the new role's field becomes the CURRENT truth on
        // SkillTags; the field they trained in stays as the second token.
        if (idxL('SkillTags') >= 0 && typeof setCurrentField_ === 'function' && typeof roleFieldOf_ === 'function') {
          var oldTags146 = String(lRow[idxL('SkillTags')] || '');
          var newTags146 = setCurrentField_(oldTags146, roleFieldOf_(givenRole));
          if (newTags146 !== oldTags146) { edits.push('SkillTags: ' + oldTags146 + ' -> ' + newTags146); lRow[idxL('SkillTags')] = newTags146; }
        }
        // Role change re-derives income (retirement / career-change case)
        var redraw = drawIntakeProfile_(econPools, category || 'service', givenRole, rng);
        if (redraw && idxL('Income') >= 0) {
          // engine.135 D2 (S399), re-based 2026-09-07: the job's catalog band prices the new role when it can.
          var hoodPay = (typeof jobReferencePay_ === 'function') ? jobReferencePay_(
            givenRole, idxL('SkillTags') >= 0 ? lRow[idxL('SkillTags')] : '',
            idxL('CareerStage') >= 0 ? lRow[idxL('CareerStage')] : '', popIdE,
            (typeof payProfileFromRow_ === 'function') ? payProfileFromRow_(ctx.ledger.headers, lRow, null) : null) : null; // engine.172
          var newInc = hoodPay !== null ? hoodPay : redraw.income;
          edits.push('Income -> ' + newInc);
          lRow[idxL('Income')] = newInc;
        }
      }
      if (age > 0 && idxL('BirthYear') >= 0) {
        var by = simYearOf_(ctx) - age; // engine.164: the calendar's year, never a literal
        if (Number(lRow[idxL('BirthYear')]) !== by) {
          edits.push('BirthYear: ' + lRow[idxL('BirthYear')] + ' -> ' + by);
          lRow[idxL('BirthYear')] = by;
        }
      }
      if (idxL('LastUpdated') >= 0) lRow[idxL('LastUpdated')] = stamp;  // infrastructure.22: in-world, not wall-clock
      ctx.ledger.dirty = true;
      if (edits.length && logSheet) {
        logSheet.appendRow([stamp, popIdE, first + ' ' + last, 'IntakeEdit',
          'Story-driven update: ' + edits.join('; ') + (notes ? ' — ' + notes : ''), nbhd, cycle]);
      }
      statusWrites.push([r + 1, 'updated ' + popIdE + (edits.length ? ' (' + edits.join('; ') + ')' : ' (usage+1)')]);
      updated++;
      continue;
    }

    // (No separate intra-batch dup check: a minted citizen is added to
    // nameIndex immediately, so a same-name row later in the batch routes
    // through the existing-citizen bump+edit branch — Mike's repeat-mention
    // semantics.)

    // NEW CITIZEN — derive everything the story didn't establish
    if (!category) {
      // Mike's spec: missing category dice-rolls among the three broad ones
      category = ['blue-collar', 'white-collar', 'service'][Math.floor(rng() * 3)];
    }
    var draw = drawIntakeProfile_(econPools, category, givenRole, rng);
    if (!draw) {
      statusWrites.push([r + 1, 'review — no salary source for category "' + category + '" (sports/roster intakes carry their own salary)']);
      continue;
    }
    // engine.58 (S320): name already in the GC waiting room → emergence tick,
    // never a duplicate row. Promotion to SL happens at the Phase 5 checkpoint
    // (EmergenceCount >= 3).
    var gcRow = gcIndex[normKey];
    if (gcRow) {
      if (gcRow < 0) {
        statusWrites.push([r + 1, 'GC row queued earlier this batch — no double-mint']);
        continue;
      }
      var curCount = gcCounts[gcRow] !== undefined ? gcCounts[gcRow]
        : (Number(gcVals[gcRow - 1][gEmerCol]) || 0);
      gcCounts[gcRow] = curCount + 1;
      statusWrites.push([r + 1, 'GC emergence +1 (count ' + gcCounts[gcRow] + ') — earns SL row at 3']);
      continue;
    }

    // engine.58 (S320): unknown name → Generic_Citizens row, NOT an SL mint.
    // Profile draw survives for Occupation; income/education are derived at
    // promotion time by processAdvancementRows_.
    var intakeYear = simYearOf_(ctx); // engine.164
    var birthYear = age > 0 ? (intakeYear - age) : (intakeYear - (22 + Math.floor(rng() * 44))); // adult band 22-65
    // engine.99 Cohort 2 — core-sim hoods from Neighborhood_Map CoreSimRank (ADR-0016)
    if (!nbhd) {
      var intakeHoods = getCoreSimNeighborhoods_(ctx);
      nbhd = intakeHoods[Math.floor(rng() * intakeHoods.length)];
    }

    var gcNew = new Array(gcHeader.length).fill('');
    var setG = function(name, val) { var gi2 = idxG(name); if (gi2 >= 0) gcNew[gi2] = val; };
    setG('First', first);
    setG('Last', last);
    setG('Age', age > 0 ? age : (intakeYear - birthYear));
    setG('BirthYear', birthYear);
    setG('Neighborhood', nbhd);
    setG('Occupation', draw.role);
    setG('EmergenceCount', 1);
    setG('EmergedCycle', 'Cycle ' + cycle);
    setG('EmergenceContext', ('Intake C' + cycle + (notes ? ': ' + notes : '') + (family ? ' Family: ' + family + '.' : '')).slice(0, 250));
    setG('Status', 'Active');
    setG('Sex', (typeof inferSexFromFirstName_ === 'function') ? inferSexFromFirstName_(first) : '');
    queueAppendIntent_(ctx, 'Generic_Citizens', gcNew, 'engine.58 intake->GC entry', 'population', 50);
    gcIndex[normKey] = -1; // later batch rows with this name skip to the guard above
    statusWrites.push([r + 1, 'routed to GC (Tier-5): ' + draw.role + ', ' + category + ', ' + nbhd + ' — earns SL row at EmergenceCount 3']);
    minted++;
  }

  // engine.58: queue accumulated GC emergence ticks (one intent per row —
  // intra-batch re-mentions accumulate locally so intents never race).
  for (var gRowKey in gcCounts) {
    queueCellIntent_(ctx, 'Generic_Citizens', Number(gRowKey), gEmerCol + 1, gcCounts[gRowKey], 'engine.58 intake GC emergence', 'population', 50);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STAGE 2 (engine.51): IntakeStatus write-back — audit trail replaces the
  // old clearContent wipe. Direct write to the operator-source Intake tab is
  // the same transactional carve-out class as the old stage-then-clear
  // (engine.md Phase-1 exception (c)); rows push to ctx.ledger per §5.6.
  // ═══════════════════════════════════════════════════════════════════════════
  for (var w = 0; w < statusWrites.length; w++) {
    intake.getRange(statusWrites[w][0], iStat + 1).setValue(statusWrites[w][1]);
  }
  // Household-door members count as processed intake (live C109: a family of four
  // arrived and Riley_Digest IntakeProcessed read 0).
  ctx.summary.intakeProcessed = (ctx.summary.intakeProcessed || 0) + minted + (Number(hhPlan.members) || 0);
  if (minted || updated || statusWrites.length) {
    Logger.log('processIntake_ v3: minted ' + minted + ', updated ' + updated +
      ', flagged ' + (statusWrites.length - minted - updated) + ' for review');
  }
}

/**
 * engine.51 helpers — intake category → Economic_Parameters salary pools.
 */
// INTAKE_NEIGHBORHOODS removed engine.99 Cohort 2 — intake hood fallback now
// draws from getCoreSimNeighborhoods_(ctx) at the use site (ADR-0016).

var INTAKE_CATEGORY_ECON_MAP = {
  'blue-collar':  ['Port & Labor', 'Construction & Baylight', 'Trades', 'Transit & Infrastructure'],
  'white-collar': ['Professional', 'Tech & Innovation', 'Healthcare', 'Education'],
  'service':      ['Small Business', 'Food & Culture'],
  'faith':        ['Faith & Community'],
  'civic':        ['Government & Civic'],
  'media':        ['Creative & Arts'],
  'sports':       []  // roster feeds carry their own salaries → review, never invent
};

var INTAKE_CATEGORY_EDUCATION = {
  'blue-collar':  ['hs-diploma', 'hs-diploma', 'College'],
  'white-collar': ['bachelors', 'bachelors', 'masters'],
  'service':      ['hs-diploma', 'College', 'associates'],
  'faith':        ['bachelors', 'masters'],
  'civic':        ['bachelors', 'masters'],
  'media':        ['bachelors', 'College']
};

/** Blank → '' (dice-roll downstream); recognized synonym → canonical; unknown → null (review). */
function normalizeIntakeCategory_(raw) {
  var c = String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!c) return '';
  if (c === 'bluecollar' || c === 'blue') return 'blue-collar';
  if (c === 'whitecollar' || c === 'white') return 'white-collar';
  if (c === 'service') return 'service';
  if (c === 'faith') return 'faith';
  if (c === 'civic') return 'civic';
  if (c === 'media') return 'media';
  if (c === 'sports') return 'sports';
  return null;
}

/** engine.199: intake-category → [{role, min, max}] pools off the one catalog read (economicParameters_). */
function buildIntakeSalaryPools_(ctx) {
  var pools = {};
  for (var k in INTAKE_CATEGORY_ECON_MAP) pools[k] = [];
  var E = economicParameters_(); // outside any catch — a missing catalog stops the run here, not three phases later
  for (var r = 0; r < E.length; r++) {
    var econCat = E[r].category;
    if (!E[r].role || !econCat) continue;
    var entry = { role: E[r].role, min: Number(E[r].incomeRange[0]) || 0, max: Number(E[r].incomeRange[1]) || 0 };
    for (var ic in INTAKE_CATEGORY_ECON_MAP) {
      if (INTAKE_CATEGORY_ECON_MAP[ic].indexOf(econCat) !== -1) pools[ic].push(entry);
    }
  }
  return pools;
}

/**
 * Draw {role, income, education} for a category. Given role: match an
 * Economic_Parameters row (exact-then-contains) for its income band; no
 * match keeps the story's role and draws income from the category pool.
 * Empty pool (sports) → null → caller routes to review.
 */
function drawIntakeProfile_(pools, category, givenRole, rng) {
  var pool = pools[category];
  if (!pool || !pool.length) return null;
  var pick = null;
  if (givenRole) {
    var g = givenRole.toLowerCase();
    for (var i = 0; i < pool.length; i++) {
      if (pool[i].role.toLowerCase() === g) { pick = pool[i]; break; }
    }
    if (!pick) {
      for (var j = 0; j < pool.length; j++) {
        if (pool[j].role.toLowerCase().indexOf(g) !== -1 || g.indexOf(pool[j].role.toLowerCase()) !== -1) { pick = pool[j]; break; }
      }
    }
  }
  if (!pick) pick = pool[Math.floor(rng() * pool.length)];
  var income = Math.round((pick.min + rng() * Math.max(0, pick.max - pick.min)) / 100) * 100;
  var eduPool = INTAKE_CATEGORY_EDUCATION[category] || ['hs-diploma'];
  return {
    role: givenRole || pick.role,
    income: income,
    education: eduPool[Math.floor(rng() * eduPool.length)]
  };
}


/**
 * ============================================================================
 * DUPLICATE CHECKER (v2.11 - with identity normalization)
 * ============================================================================
 * Uses normalizeIdentity_() for consistent duplicate detection.
 * Prevents duplicates from case differences or extra whitespace.
 */
function existsInLedger_(ledgerValues, first, last) {
  if (ledgerValues.length < 2) return false;

  var header = ledgerValues[0];
  var idxFirst = header.indexOf('First');
  var idxLast = header.indexOf('Last');

  // Normalize input names
  var normFirst = normalizeIdentity_(first);
  var normLast = normalizeIdentity_(last);

  for (var r = 1; r < ledgerValues.length; r++) {
    var f = normalizeIdentity_(ledgerValues[r][idxFirst]);
    var l = normalizeIdentity_(ledgerValues[r][idxLast]);
    if (f === normFirst && l === normLast) return true;
  }
  return false;
}


// S185 dead-code scan removal: nextPopIdSafe_ — superseded by other POPID
// generators; no callers verified.


/**
 * ============================================================================
 * UPDATE NAMED CITIZENS — SAFE, NO RANDOM EVENTS
 * ============================================================================
 */
function updateNamedCitizens_(ctx) {
  // Phase 42 §5.6: SL read/mutate via shared ctx.ledger; commit at Phase 10.
  // Audit-miss: §5.6.6 spec did not list this writer (it's in godWorldEngine2.js
  // itself). Migrated S188 to keep its LastUpdated mutations from being
  // clobbered by the consolidated commit. Spec table A1 entry #11
  // (`generateNamedCitizensEvents.js`) was a zero-caller orphan — DELETED
  // engine.38 S264; named citizens now route through generateCitizensEvents_
  // (Tier-1/2 participation gate), which already emits Reputation/Lifestyle.
  if (!ctx.ledger) {
    throw new Error('updateNamedCitizens_: ctx.ledger not initialized');
  }
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;

  var idx = function(name) { return header.indexOf(name); };

  var iClock = idx('ClockMode');
  var iStatus = idx('Status');
  var iLast = idx('LastUpdated');
  var stamp = inWorldStamp_(ctx);  // infrastructure.22: in-world, not wall-clock
  // infrastructure.22: a missing column made row[-1] = ... a silent loss; refuse by name instead.
  if (iLast < 0) throw new Error('updateNamedCitizens_: Simulation_Ledger missing LastUpdated');

  var updated = 0;
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];

    var mode = row[iClock] || 'ENGINE';
    var status = row[iStatus] || 'Active';

    // infrastructure.22: the ledger writes 'deceased' lowercase; the capital-D test re-stamped every dead row each fire
    if (String(status).trim().toLowerCase() === 'deceased') continue;
    if (mode !== 'ENGINE') continue;

    row[iLast] = stamp;

    rows[i] = row;
    ctx.summary.citizensUpdated++;
    updated++;
  }

  if (updated > 0) {
    ctx.ledger.dirty = true;
  }
}


/**
 * ============================================================================
 * UTILITY FUNCTIONS - See utilities/utilityFunctions.js
 * ============================================================================
 * Consolidated in v2.9: pickRandom_, pickRandomSet_, maybePick_, shortId_,
 * ensureSheet_, colIndex_, safeGet_ are now defined in utilityFunctions.js
 */


/**
 * ============================================================================
 * DIGEST WRITER
 * ============================================================================
 */
function writeDigest_(ctx) {
  // S237 Phase 42 §B5 audit-miss 3 cohort close: appendRow → queueAppendIntent_.
  // dryRun guard dropped — write-intents respect dryRun at Phase 10 flush time
  // (same pattern as applyEditionCoverageEffects v2.1 / advanceSimulationCalendar
  // v2.4 / finalizeWorldPopulation v1.3 from S236). The pre-existing
  // `getSheetByName('Riley_Digest')` + null-guard returned early when the tab
  // was missing — queueAppendIntent_ + persistenceExecutor will auto-create
  // the sheet at flush time, so the guard is no longer load-bearing.
  // Companion fix: `applyCycleWeightForLatestCycle_` (phase09-digest, deleted
  // this commit) was writing CycleWeight/Reason to Riley_Digest in Phase 8 —
  // before this function appended the cycle row. That corrupted PREVIOUS
  // cycle's row via lastRow fallback. ctx.summary.cycleWeight + Reason are
  // now produced by the slim Phase 8 `applyCycleWeight_` call and consumed
  // here at row[6]/row[7] of the canonical append.

  var S = ctx.summary;

  var row = [
    // A – Timestamp
    inWorldStamp_(ctx), // S290 in-world (engine.44)

    // B – Cycle
    S.cycleId,

    // C – IntakeProcessed
    S.intakeProcessed,

    // D – CitizensAged (updated)
    S.citizensUpdated,

    // E – EventsGenerated
    S.eventsGenerated,

    // F – Issues
    S.auditIssues ? S.auditIssues.join(", ") : "",

    // G – CycleWeight
    S.cycleWeight || "",

    // H - CycleWeightReason
    S.cycleWeightReason || "",

    // I – CivicLoad
    S.civicLoad || "",

    // J – MigrationDrift
    S.migrationDrift || 0,

    // K – PatternFlag
    S.patternFlag || "",

    // L – ShockFlag
    S.shockFlag || "",

    // M – StorySeedCount
    S.storySeeds ? S.storySeeds.length : 0,

    // N – EveningMedia
    S.eveningMedia ? JSON.stringify(S.eveningMedia) : "",

    // O – FamousPeople
    S.famousPeople ? S.famousPeople.join(", ") : "",

    // P – EveningFood
    S.eveningFood ? JSON.stringify(S.eveningFood) : "",

    // Q – CityEvents
    S.cityEvents ? S.cityEvents.join(", ") : "",

    // R – Nightlife
    S.nightlife ? JSON.stringify(S.nightlife) : "",

    // S – Sports
    S.eveningSports || "",

    // T – StreamingTrend
    S.streamingTrend || "",

    // U – WorldEvents
    JSON.stringify(S.worldEvents || []),

    // V – Weather
    JSON.stringify(S.weather || {}),

    // W – CityTraffic
    S.cityDynamics ? S.cityDynamics.traffic : "",

    // X – RetailLoad
    S.cityDynamics ? S.cityDynamics.retail : "",

    // Y – TourismLoad
    S.cityDynamics ? S.cityDynamics.tourism : "",

    // Z – NightlifeLoad
    S.cityDynamics ? S.cityDynamics.nightlife : "",

    // AA – PublicSpaceLoad
    S.cityDynamics ? S.cityDynamics.publicSpaces : "",

    // AB – Sentiment
    S.cityDynamics ? S.cityDynamics.sentiment : ""
  ];

  queueAppendIntent_(ctx, 'Riley_Digest', row, 'writeDigest_: cycle digest append', 'audit');
}


// S237 REMOVED: stub `applyCycleWeightForLatestCycle_` definition.
// Collided with the canonical v2.3 impl in
// phase09-digest/applyCycleWeightForLatestCycle.js (Apps Script flat namespace
// — one def silently overrides the other based on load order). The stub:
//   - Read EventsGenerated col 5 + wrote CycleWeight col 7 only
//   - Hardcoded thresholds (events ≥20 → high-signal, ≥5 → medium-signal)
//   - Wrote to lastRow without cycle-safe row targeting
// vs phase09-digest v2.3:
//   - Calls applyCycleWeight_(ctx) for full scoring (sets
//     S.cycleWeight/Reason/Score on ctx.summary)
//   - Cycle-safe row targeting (lastIndexOf cycle in Cycle col → targetRow)
//   - Writes 9 columns: CycleWeight + CycleWeightReason + CycleWeightScore +
//     6 calendar columns (Holiday/HolidayPriority/FirstFriday/CreationDay/
//     SportsSeason/Season/CalendarSummary)
// The two cycle-phases call sites at L372/L1694 now bind unambiguously to
// the v2.3 impl. Caller graph: only those two sites + a doc-comment ref in
// phase03-population/finalizeWorldPopulation.js (already accurate). Surfaced
// during Phase 42 §B5 audit-miss 3 per-site classification work — exact
// Phase A reversal class (S199 recordWorldEventsv25). Pattern:
// feedback_measure-twice-cascading-effects.


/**
 * ============================================================================
 * DRY-RUN CYCLE (v2.12)
 * ============================================================================
 * Runs a full cycle without writing to sheets.
 * All intents are logged but not executed.
 * Use this to test cycle logic without side effects.
 *
 * Usage (from Apps Script editor):
 *   runDryRunCycle()
 *
 * Returns: Intent summary showing what would have been written
 */
function runDryRunCycle() {
  var ss, ctx;

  try {
    ss = openSimSpreadsheet_();  // v2.14: Use configured spreadsheet ID
  } catch (e) {
    Logger.log('FATAL: Cannot open spreadsheet: ' + e.message);
    throw e;
  }

  var now = new Date();
  var cache = createSheetCache_(ss);

  ctx = {
    ss: ss,
    cache: cache,
    now: now,
    config: {},
    summary: {
      cycleId: null,
      intakeProcessed: 0,
      citizensUpdated: 0,
      eventsGenerated: 0,
      auditIssues: []
    }
  };

  // Enable dry-run mode
  initializeDryRunMode_(ctx);
  initializeSeededRng_(ctx);

  Logger.log('═══════════════════════════════════════════════════════════');
  Logger.log('DRY-RUN CYCLE STARTED');
  Logger.log('═══════════════════════════════════════════════════════════');

  // Run the cycle (writes will be logged but not executed)
  runCyclePhases_(ctx);

  // Get intent summary (from utilities/writeIntents.js)
  var summary = getIntentSummary_(ctx);

  Logger.log('═══════════════════════════════════════════════════════════');
  Logger.log('DRY-RUN COMPLETE - Intent Summary:');
  Logger.log('  Total intents: ' + summary.totalIntents);
  Logger.log('  Replace ops: ' + summary.replaceOps);
  Logger.log('  Updates: ' + summary.updates);
  Logger.log('  Logs: ' + summary.logs);
  Logger.log('  Sheets affected: ' + Object.keys(summary.bySheet || {}).length);
  Logger.log('═══════════════════════════════════════════════════════════');

  // Phase 42 verification harness — structured snapshot between markers.
  // Capture via `clasp logs` then grep PHASE42_VERIFY_BEGIN..END for the JSON.
  // Per-writer breakdown surfaces beyond the byDomain/bySheet tallies in summary.
  var perWriter = computePhase42PerWriter_(ctx);
  Logger.log('PHASE42_VERIFY_BEGIN');
  Logger.log(JSON.stringify({
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    cycleId: ctx.summary && ctx.summary.cycleId,
    summary: summary,
    perWriter: perWriter
  }));
  Logger.log('PHASE42_VERIFY_END');

  return summary;
}


/**
 * Per-writer intent counts for the Phase 42 verification harness. Walks all
 * pending intents and groups by (tab, kind, domain) — that's the diff axis
 * for verifying a migration changes only the intended writer's intent shape.
 * @param {Object} ctx - Engine context (post-cycle, intents not yet cleared)
 * @returns {Object} { 'tab|kind|domain': count, ... }
 */
function computePhase42PerWriter_(ctx) {
  var out = {};
  if (!ctx.persist) return out;
  var all = []
    .concat(ctx.persist.replaceOps || [])
    .concat(ctx.persist.updates || [])
    .concat(ctx.persist.logs || []);
  for (var i = 0; i < all.length; i++) {
    var it = all[i];
    var key = (it.tab || '?') + '|' + (it.kind || '?') + '|' + (it.domain || '?');
    out[key] = (out[key] || 0) + 1;
  }
  return out;
}


/**
 * ============================================================================
 * REPLAY CYCLE (v2.12)
 * ============================================================================
 * Re-runs a past cycle using the same seed for deterministic output.
 * Compares output to original cycle checksum.
 * Use this to verify cycle logic is deterministic.
 *
 * Usage (from Apps Script editor):
 *   replayCycle(75)  // Replay cycle 75
 *
 * @param {number} cycleId - The cycle ID to replay
 * @returns {Object} Comparison result with match status
 */
function replayCycle(cycleId) {
  if (!cycleId || typeof cycleId !== 'number') {
    Logger.log('ERROR: replayCycle requires a numeric cycleId');
    return { error: 'Invalid cycleId' };
  }

  var ss, ctx;

  try {
    ss = openSimSpreadsheet_();  // v2.14: Use configured spreadsheet ID
  } catch (e) {
    Logger.log('FATAL: Cannot open spreadsheet: ' + e.message);
    throw e;
  }

  var now = new Date();
  var cache = createSheetCache_(ss);

  ctx = {
    ss: ss,
    cache: cache,
    now: now,
    config: {},
    summary: {
      cycleId: null,
      intakeProcessed: 0,
      citizensUpdated: 0,
      eventsGenerated: 0,
      auditIssues: []
    }
  };

  // Enable replay mode for the specified cycle
  initializeReplayMode_(ctx, cycleId);

  Logger.log('═══════════════════════════════════════════════════════════');
  Logger.log('REPLAY CYCLE ' + cycleId + ' STARTED');
  Logger.log('Using seed: ' + (ctx.replaySeed ? ctx.replaySeed.seed : cycleId));
  Logger.log('═══════════════════════════════════════════════════════════');

  // Run the cycle (writes will be logged but not executed)
  runCyclePhases_(ctx);

  // Compare output to original
  var comparison = compareReplayOutput_(ctx);

  Logger.log('═══════════════════════════════════════════════════════════');
  Logger.log('REPLAY COMPLETE - Comparison Result:');
  Logger.log('  Match: ' + (comparison.match ? 'YES ✓' : 'NO ✗'));
  if (!comparison.match && comparison.differences) {
    Logger.log('  Differences:');
    for (var i = 0; i < comparison.differences.length; i++) {
      Logger.log('    - ' + comparison.differences[i]);
    }
  }
  Logger.log('═══════════════════════════════════════════════════════════');

  return comparison;
}


/**
 * ============================================================================
 * RUN CYCLE PHASES (v2.12 - internal helper)
 * ============================================================================
 * Extracted cycle phase execution for reuse by wrapper functions.
 * @param {Object} ctx - Engine context
 */
function runCyclePhases_(ctx) {
  // Phase 42 §5.6: shared in-memory Simulation_Ledger (matches runWorldCycle).
  // All cycle-path SL writers/readers route through ctx.ledger.rows; Phase 10
  // commits the final state via a single queueRangeIntent_.
  initSimulationLedger_(ctx);

  // ═══════════════════════════════════════════════════════════
  // PHASE 1: CORE TIME + CONFIG
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase1-LoadConfig', function() { loadConfig_(ctx); });
  // engine.122: UNWRAPPED on purpose — a cycle past 1 with no carry-forward in
  // any layer must ABORT (throw reaches the fatal handler; safePhaseCall_
  // would swallow it into a log line). MUST run before Phase1-AdvanceTime:
  // AdvanceTime queues the cycleCount/lastRun bump into the cache, and the
  // finally-block flush would commit it even on an aborted run. Here the
  // queue is empty, so an abort leaves the world byte-identical.
  assertCarryForwardPresent_(ctx);
  safePhaseCall_(ctx, 'Phase1-CanonHoods', function() { loadCanonNeighborhoods_(ctx); });  // engine.99 — ADR-0016 canonical hood set from Neighborhood_Map
  safePhaseCall_(ctx, 'Phase1-AdvanceTime', function() { advanceWorldTime_(ctx); });
  safePhaseCall_(ctx, 'Phase1-SeedRng', function() { initializeSeededRng_(ctx); });  // after AdvanceTime so seed = real cycleId, not the pre-config fallback 1
  safePhaseCall_(ctx, 'Phase1-Calendar', function() { advanceSimulationCalendar_(ctx); });
  safePhaseCall_(ctx, 'Phase1-ResetAudit', function() { resetCycleAuditIssues_(ctx); });
  safePhaseCall_(ctx, 'Phase1-PrevEvening', function() { loadPreviousEvening_(ctx); });
  safePhaseCall_(ctx, 'Phase1-PrevCycleState', function() { loadPreviousCycleState_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 2: WORLD STATE
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase2-SportsSeason', function() { applySportsSeason_(ctx); });
  safePhaseCall_(ctx, 'Phase2-SeasonalWeights', function() { applySeasonalWeights_(ctx); });
  safePhaseCall_(ctx, 'Phase2-SportsFeed', function() { applySportsFeedTriggers_(ctx); });  // v2.14
  safePhaseCall_(ctx, 'Phase2-CivicSentiment', function() { loadCivicVoiceSentiment_(ctx); });  // v1.0 S137b
  safePhaseCall_(ctx, 'Phase2-EditionCoverage', function() { applyEditionCoverageEffects_(ctx); });  // v2.0 S137b
  // civic.38 Task 4 (2): freeze last Cycle's committed gate observations BEFORE any
  // producer of this fire writes (Phase 3 demographics, Phase 10 hood map). Reads only.
  safePhaseCall_(ctx, 'Phase2-CivicStageCohort', function() { freezeCivicStageCohort_(ctx); });
  safePhaseCall_(ctx, 'Phase2-InitiativeEffects', function() { applyInitiativeImplementationEffects_(ctx); });  // v1.0 S137b
  safePhaseCall_(ctx, 'Phase2-Weather', function() { applyWeatherModel_(ctx); });
  // engine.93 Task 9: build the home-hood -> work-hood matrix BEFORE the
  // consumers that need it (CityDynamics daytime lift, Transit ridership +
  // disruption blast-radius). Read-and-aggregate over ctx.ledger (loaded
  // Phase 1) + Business_Ledger; deterministic, writes no sheet.
  safePhaseCall_(ctx, 'Phase2-CommuteFlows', function() { buildCommuteFlows_(ctx); });
  safePhaseCall_(ctx, 'Phase2-NeighborhoodState', function() { loadNeighborhoodState_(ctx); });  // engine.33 — inbound loop (prev cycle's Neighborhood_Map); 2026-09-19: before CityDynamics, which carries a first-tracked hood's mood from it
  safePhaseCall_(ctx, 'Phase2-CityDynamics', function() { applyCityDynamics_(ctx); });
  safePhaseCall_(ctx, 'Phase2-ContentLedger', function() { loadEventContentLedger_(ctx); });  // engine.38 Design A — sheet-resident event content (missing tab = no-op)
  safePhaseCall_(ctx, 'Phase2-CareRule', function() { loadCareRule_(ctx); });  // engine.393 (c): S.careRule from World_Config careLinePoolsOn (utilities/careRule.js); a throw leaves the rule off
  safePhaseCall_(ctx, 'Phase2-UndockedFeed', function() { loadUndockedFeed_(ctx); });  // research.27 2.3 — approved show feed -> S.undockedFeedEntries (missing tab = no-op)
  safePhaseCall_(ctx, 'Phase2-Transit', function() { updateTransitMetrics_Phase2_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 3: POPULATION + CRISIS
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase3-Population', function() { updateWorldPopulation_(ctx); });
  safePhaseCall_(ctx, 'Phase3-Demographics', function() { applyDemographicDrift_(ctx); });
  safePhaseCall_(ctx, 'Phase3-CrisisSpikes', function() { generateCrisisSpikes_(ctx); });
  safePhaseCall_(ctx, 'Phase3-CrisisBuckets', function() { generateCrisisBuckets_(ctx); });
  safePhaseCall_(ctx, 'Phase3-Crime', function() { updateCrimeMetrics_Phase3_(ctx); });
  safePhaseCall_(ctx, 'Phase3-NeighborhoodDemo', function() { updateNeighborhoodDemographics_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 4: RECOVERY + WORLD EVENTS
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase4-CycleRecovery', function() { applyCycleRecovery_(ctx); });
  safePhaseCall_(ctx, 'Phase4-DomainCooldowns', function() { applyDomainCooldowns_(ctx); });
  safePhaseCall_(ctx, 'Phase4-WorldEvents', function() { worldEventsEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase4-FaithEvents', function() { runFaithEventsEngine_(ctx); });
  // engine.11 chaos-cars (T3.13) — stochastic event injection. Last Phase-4 step: after
  // Phase-3 demographic drift, before Phase-5 citizen engines + Phase-6 storyline weaving
  // (so chaos events are visible to arc creation + the Tier-1 cascade same cycle).
  safePhaseCall_(ctx, 'Phase4-CareJusticeDemand', function() { runCareJusticeDemand_(ctx); });
  safePhaseCall_(ctx, 'Phase4-ChaosCars', function() { runChaosCarsEngine_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 5: CITIZENS + RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════
  // S320: Phase5-GenericCitizens REACTIVATED (was S205-disabled). GC is the
  // Tier-5 feeder pool for spouse-drip + engine-lottery promotion (Mike-direct
  // S320). Generator v2.8 fixed the S205 defects: writes Sex, sex-tagged name
  // pools, pool-floor gate (F60/M40, max 8/cycle) preserves no-grow when fed.
  safePhaseCall_(ctx, 'Phase5-GenericCitizens', function() { generateGenericCitizens_(ctx); });
  safePhaseCall_(ctx, 'Phase5-GenericMicroEvents', function() { generateGenericCitizenMicroEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase5-GameModeMicroEvents', function() { generateGameModeMicroEvents_(ctx); });
  // S296 going-home spec: Mike's game session (feed namesUsed) reaches the
  // named players' own rows. Fires only on cycles with feed entries.
  safePhaseCall_(ctx, 'Phase5-GameNightMoments', function() { applyGameNightMoments_(ctx); });

  safePhaseCall_(ctx, 'Phase5-EnsureEventsLedger', function() { ensureWorldEventsLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EnsureMediaLedger', function() { ensureMediaLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EnsureEventsV3', function() { ensureWorldEventsV3Ledger_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EnsureBonds', function() { ensureRelationshipBondSchemas_(ctx); });

  safePhaseCall_(ctx, 'Phase5-LoadBonds', function() { loadRelationshipBonds_(ctx); });
  safePhaseCall_(ctx, 'Phase5-SeedBonds', function() { seedRelationshipBonds_(ctx); });
  safePhaseCall_(ctx, 'Phase5-AllianceBenefits', function() { applyAllianceBenefits_(ctx); });   // engine.397: before its readers

  safePhaseCall_(ctx, 'Phase5-Relationships', function() { runRelationshipEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Neighborhoods', function() { runNeighborhoodEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Universe', function() { runAsUniversePipeline_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Initiatives', function() { runCivicInitiativeEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-ApprovalRatings', function() { updateCivicApprovalRatings_(ctx); });  // v1.0 S137b
  safePhaseCall_(ctx, 'Phase5-CivicModeEvents', function() { generateCivicModeEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase5-MediaModeEvents', function() { generateMediaModeEvents_(ctx); });

  safePhaseCall_(ctx, 'Phase5-BusinessDynamics', function() { applyBusinessDynamics_(ctx); }); // engine.96 Task 5 — before Career so Task 6's decline records land in careerSignals
  safePhaseCall_(ctx, 'Phase5-CivicRoles', function() { runCivicRoleEngine_(ctx); }); // engine.286 Task 6 — after business dynamics: this Cycle's closures + hood momentum are the premise
  safePhaseCall_(ctx, 'Phase5-Maneuver', function() { runManeuverEngine_(ctx); }); // engine.157 — the cycle's risk posture, before every Phase-5 roll that reads it (career, solo door, casino, home, relocation)
  safePhaseCall_(ctx, 'Phase5-Career', function() { runCareerEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Education', function() { runEducationEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Household', function() { runHouseholdEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Conduct', function() { runConductEngine_(ctx); }); // engine.32 T7 — moral tests; engine.400: a crime joins the hood's week and may open a case (before Phase5-Judicial)
  safePhaseCall_(ctx, 'Phase5-Generational', function() { runGenerationalEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Judicial', function() { runJudicialLifecycle_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Youth', function() { runYouthEngine_(ctx); });

  // eventArcEngine_ removed from Phase 5 — arcs load at Phase 8 preload,
  // so this was always a no-op. Arc processing happens via v3Integration.

  safePhaseCall_(ctx, 'Phase5-Intake', function() { processIntake_(ctx); });
  safePhaseCall_(ctx, 'Phase5-NamedCitizens', function() { updateNamedCitizens_(ctx); });
  safePhaseCall_(ctx, 'Phase5-CitizenEvents', function() { generateCitizensEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Promotions', function() { checkForPromotions_(ctx); });

  // ENGINE_REPAIR Row 33 (S301): Bonds moved AFTER CitizenEvents+Promotions —
  // its active-citizen pool builds from S.citizenEvents, which is published by
  // generateCitizensEvents_ above. At the old slot (before every producer) the
  // pool was empty every cycle and detectNewBonds_ never landed a bond.
  // Bond-output consumers all run Phase 6+ (computeRecurringCitizens, briefing
  // generator, storyHook) or read the LoadBonds snapshot (runRelationshipEngine,
  // unchanged, still earlier) — caller-graph clean for this move.
  safePhaseCall_(ctx, 'Phase5-Bonds', function() { runBondEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Advancement', function() { processAdvancementIntake_(ctx); });
  safePhaseCall_(ctx, 'Phase5-HouseholdFormation', function() { processHouseholdFormation_(ctx); });
  safePhaseCall_(ctx, 'Phase5-GenerationalWealth', function() { processGenerationalWealth_(ctx); });
  safePhaseCall_(ctx, 'Phase5-EducationCareer', function() { processEducationCareer_(ctx); });
  safePhaseCall_(ctx, 'Phase5-Trajectory', function() { processNeighborhoodTrajectory_(ctx); });
  safePhaseCall_(ctx, 'Phase5-MigrationTracking', function() { processMigrationTracking_(ctx); });
  // engine.398: crime has victims — after conduct (a citizen's own crime is in the count) and right before the visit
  // pass (a violent victim's clinic visit is counted there); its own seeded streams, no ctx.rng draw.
  safePhaseCall_(ctx, 'Phase5-CrimeVictims', function() { runCrimeVictimPass_(ctx); });
  // engine.404: small visits to care — last in Phase 5, so Phases 1-5 draw as they did; no draw at dial 0.
  safePhaseCall_(ctx, 'Phase5-CareVisits', function() { runCareVisitPass_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 6: EVENT PROCESSING + ANALYSIS
  // ═══════════════════════════════════════════════════════════
  // NOTE: Phase 5 Tier-5 engines (HouseholdFormation, GenerationalWealth,
  // EducationCareer, MigrationTracking) historically used direct sheet
  // writes; the original Session-30 rationale was that subsequent engines
  // read from sheets updated by prior engines. Phase 42 §5.6 (S188) replaced
  // sheet-as-IPC with shared ctx.ledger (the chain still exists, but as
  // in-memory mutation). Cohort-C migration completed S200 (commits a829c7f,
  // ed25ea8, 7f95521, 93cd3a4). See PHASE_42_PATTERNS.md §5.6 + per-engine
  // file headers. Phase 6 engines below have their own write semantics —
  // not audited as part of S200 cohort-C work.
  // engine.193 (S496): Phase5-ChaosDecay retired — Annual_Revenue is owned by
  // applyBusinessDynamics_ (engine.96); the decay's cell intents (priority 100) landed
  // after the dynamics range (90) and overwrote the week's revenue with $1-25 residuals.
  safePhaseCall_(ctx, 'Phase6-FilterNoise', function() { filterNoiseEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase6-Prioritize', function() { prioritizeEvents_(ctx); });
  safePhaseCall_(ctx, 'Phase6-Spotlights', function() { applyNamedCitizenSpotlights_(ctx); });
  safePhaseCall_(ctx, 'Phase6-RecurringCitizens', function() { computeRecurringCitizens_(ctx); });
  safePhaseCall_(ctx, 'Phase6-CivicLoad', function() { applyCivicLoadIndicator_(ctx); });
  safePhaseCall_(ctx, 'Phase6-EconomicRipple', function() { runEconomicRippleEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase6-InitiativeRipple', function() {
    if (typeof applyActiveInitiativeRipples_ === 'function') {
      applyActiveInitiativeRipples_(ctx);
    }
  });
  safePhaseCall_(ctx, 'Phase6-Migration', function() { applyMigrationDrift_(ctx); });
  safePhaseCall_(ctx, 'Phase6-PatternDetect', function() { applyPatternDetection_(ctx); });
  safePhaseCall_(ctx, 'Phase6-ShockMonitor', function() { applyShockMonitor_(ctx); });
  // Arc lifecycle moved to Phase 8 (after v3PreloadContext_ loads eventArcs)
  // Was here as Phase6-ArcLifecycle — but arcs aren't loaded until Phase 8.
  safePhaseCall_(ctx, 'Phase6-Textures', function() { textureTriggerEngine_(ctx); });
  safePhaseCall_(ctx, 'Phase6-TransitSignals', function() {
    if (typeof getTransitStorySignals_ === 'function') {
      var signals = getTransitStorySignals_(ctx);
      if (signals.length > 0) {
        var S = ctx.summary || {};
        S.transitStorySignals = signals;
      }
    }
  });

  // ═══════════════════════════════════════════════════════════
  // PHASE 6.5: PRE-PUBLICATION VALIDATION
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase6.5-Validation', function() {
    if (typeof runPrePublicationValidation_ === 'function') {
      var validationReport = runPrePublicationValidation_(ctx);
      ctx.summary.validationReport = validationReport;
      Logger.log('Phase 6.5: Validation complete - ' + validationReport.overallStatus);
    }
  });

  // ═══════════════════════════════════════════════════════════
  // PHASE 7: EVENING + MEDIA SYSTEMS
  // ═══════════════════════════════════════════════════════════
  // Phase 7 ordering: producers before consumers
  // CityEvents/Nightlife/Sports SET S.cityEvents, S.nightlife, S.nightlifeVolume, S.eveningSports
  // Food READS S.nightlifeVolume; Famous/EveningMedia READ S.eveningSports
  // CitySystems READS S.nightlife, S.eveningSports, S.cityEvents (all three)
  safePhaseCall_(ctx, 'Phase7-CityEvents', function() { buildCityEvents_(ctx); });
  // civic.55 T3: the Mayor visits what happened this week — after the city events exist, before the Phase 10 pulse fold and bond save
  safePhaseCall_(ctx, 'Phase7-MayorVisits', function() { runMayorVisits_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Nightlife', function() { buildNightlife_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Sports', function() { buildEveningSportsAndStreaming_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Food', function() { buildEveningFood_(ctx); });
  safePhaseCall_(ctx, 'Phase7-Famous', function() { buildEveningFamous_(ctx); });
  // engine.391 D3: a dial-weighted scandal on a citizen with a fact on the record this Cycle (pillars out). Before
  // the flush so its fame hit lands in this Cycle's one FameScore write; its own phase so a throw keeps the night.
  safePhaseCall_(ctx, 'Phase7-Scandal', function() { rollCitizenScandals_(ctx); });
  // engine.312 R2.1(d): its own phase, so a Famous-phase throw still persists the Phase-5
  // paper credit beside its Processed marks — one FameScore intent per touched Cultural_Ledger row.
  safePhaseCall_(ctx, 'Phase7-FameFlush', function() { flushCulturalFame_(ctx); });
  safePhaseCall_(ctx, 'Phase7-EveningMedia', function() { buildEveningMedia_(ctx); });
  safePhaseCall_(ctx, 'Phase7-CitySystems', function() { buildCityEveningSystems_(ctx); });
  safePhaseCall_(ctx, 'Phase7-MediaPacket', function() { buildMediaPacket_(ctx); });
  // engine.220 (S461): media feedback runs ONCE per Cycle, inside Phase8-V3Integration.
  // The Phase-7 slot that used to sit here doubled arc.tension and the media
  // sentiment shift every Cycle.
  // engine.266: Phase7-StorylineWeaving and Phase7-ChaosArcs retired with the
  // discontinued Storyline_Tracker (their only input and output).
  safePhaseCall_(ctx, 'Phase7-SeasonalSeeds', function() { applySeasonalStorySeeds_(ctx); });
  safePhaseCall_(ctx, 'Phase7-ChaosWeights', function() { applyChaosCategoryWeights_(ctx); });
  safePhaseCall_(ctx, 'Phase7-StorySeeds', function() { applyStorySeeds_(ctx); });
  // Seed contract v2 (Mike-direct 2026-07-05): joins S.rippleEvents causes with
  // this cycle's LifeHistory citizen events into S.contractSeeds → deck at Phase 10.
  safePhaseCall_(ctx, 'Phase7-ContractSeeds', function() { buildContractSeeds_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 8: V3 INTEGRATION + CHICAGO
  // (CycleWeight SIGNAL moved here from Phase 9 so arc engine has the
  // weight/reason/score on ctx.summary. S237: was calling
  // applyCycleWeightForLatestCycle_ — wrapper that ALSO wrote to
  // Riley_Digest before Phase 10 had appended this cycle's row →
  // corrupted previous cycle's row via lastRow fallback. Wrapper +
  // file retired; direct call to applyCycleWeight_ gives the signal
  // with no side effects. writeDigest_ at Phase 10 now writes the
  // canonical cycle row including CycleWeight + Reason from
  // ctx.summary populated here.)
  // ═══════════════════════════════════════════════════════════
  // engine.224 (S461): Phase8-CycleWeightSignal moved AFTER Phase8-V3Integration — the scorer
  // reads S.mediaEffects, S.domainPresence and S.storyHooks, all written inside the integration.
  safePhaseCall_(ctx, 'Phase8-V3Preload', function() { v3PreloadContext_(ctx); });
  // Arc loop DISABLED S313 (Mike-direct): stories are seeded, never re-ingested.
  // Zombie loop — spawner off-path since S185, 36 arcs stuck at peak re-injecting
  // C82-C101. Companion disables: loadActiveArcsFromLedger_ (v3preLoader) +
  // Phase10-Arcs below. processArcLifeCyclev1.js deleted engine.142 S419 (git-reversible).
  // safePhaseCall_(ctx, 'Phase8-ArcLifecycle', function() { processArcLifecycle_(ctx); });
  // Storyline ager DISABLED S407: it worked Storyline_Tracker, DISCONTINUED
  // 2026-08-05 and superseded by Storyline_Ledger. Its C105 line — 9 abandoned,
  // 0 concluded — read as "storylines have no way to end" and opened a chase;
  // it was ageing a tab nothing maintains. The last reader (buildDeskPackets)
  // was repointed at the live ledger the same session, so this now writes to a
  // tab with no readers at all. Writes nothing to ctx — pure sheet-side, so the
  // removal cascades nowhere. Retained for reversibility.
  // engine.141 (S419): both files deleted. updateStorylineStatusv1.2.js had no
  // caller; storylineHealthEngine.js read the same dead tab — on live every one
  // of its 239 rows is Status=abandoned, so the monitor returned at "0 active"
  // every cycle and S.storylineHealth had no reader anywhere. The tab's other
  // engine reader (storyHook.js loadStorylines_) filtered to status=active too
  // and emitted nothing; that block is gone in the same commit. The successor
  // (Storyline_Ledger) is consumed newsroom-side by buildWorldSummary openThreads.
  // safePhaseCall_(ctx, 'Phase8-StorylineStatus', function() { updateStorylineStatus_(ctx); });
  // safePhaseCall_(ctx, 'Phase8-StorylineHealth', function() { monitorStorylineHealth_(ctx); });
  safePhaseCall_(ctx, 'Phase8-V3Integration', function() { v3Integration_(ctx); });
  safePhaseCall_(ctx, 'Phase8-CycleWeightSignal', function() { applyCycleWeight_(ctx); });
  safePhaseCall_(ctx, 'Phase8-DemographicDrift', function() { deriveDemographicDrift_(ctx); });
  // S409 (G-PF30): was missing from this list only — production runs it.
  // Writes S.compressedLine / S.cycleSummary, which buildCyclePacket_ reads at
  // Phase 10 — so the dry-run packet was missing fields the live one has.
  safePhaseCall_(ctx, 'Phase9-DigestSummary', function() { applyCompressedDigestSummary_(ctx); });
  // v2.13: Compress LifeHistory into TraitProfiles for archetype-aware event generation
  safePhaseCall_(ctx, 'Phase9-CompressLifeHistory', function() { compressLifeHistory_(ctx); });
  safePhaseCall_(ctx, 'Phase9-FinalizePopulation', function() { finalizeWorldPopulation_(ctx); });
  safePhaseCall_(ctx, 'Phase9-EveningSnapshot', function() { snapshotEveningForCarryForward_(ctx); });
  safePhaseCall_(ctx, 'Phase9-FinalizeCycleState', function() { finalizeCycleState_(ctx); });

  // ═══════════════════════════════════════════════════════════
  // PHASE 10: PERSISTENCE
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase10-WriteDigest', function() { writeDigest_(ctx); });
  safePhaseCall_(ctx, 'Phase10-CycleWeather', function() { recordCycleWeather_(ctx); });
  safePhaseCall_(ctx, 'Phase10-RecordEvents25', function() { recordWorldEvents25_(ctx); });
  safePhaseCall_(ctx, 'Phase10-RecordEventsV3', function() { recordWorldEventsv3_(ctx); });
  // engine.11 chaos-cars — resolve the persisted neighborhood residual (load→decay→add fresh→
  // save) BEFORE the writer folds it. Must precede Phase10-NeighborhoodMap; reads this cycle's
  // fresh swings (generator Phase 4) + prior residual (PropertiesService).
  safePhaseCall_(ctx, 'Phase10-ChaosNbhdResolve', function() { resolveChaosNeighborhoodFold_(ctx); });
  safePhaseCall_(ctx, 'Phase10-NeighborhoodMap', function() { saveV3NeighborhoodMap_(ctx); });
  // Arc writer DISABLED S313 (Mike-direct) — Event_Arc_Ledger frozen at 653 rows
  // as historical data. v3LedgerWriter.js deleted engine.142 S419.
  // safePhaseCall_(ctx, 'Phase10-Arcs', function() { saveV3ArcsToLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Bonds', function() { saveRelationshipBonds_(ctx); });
  safePhaseCall_(ctx, 'Phase10-BondLedger', function() { saveV3BondsToLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Domains', function() { saveV3Domains_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Seeds', function() { saveV3Seeds_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Hooks', function() { saveV3Hooks_(ctx); });
  safePhaseCall_(ctx, 'Phase10-Textures', function() { saveV3Textures_(ctx); });
  safePhaseCall_(ctx, 'Phase10-CyclePacket', function() { buildCyclePacket_(ctx); });
  // engine.254 Task 8: the census reads the two care ledgers after their writers ran.
  safePhaseCall_(ctx, 'Phase10-CareJusticeCensus', function() { persistCareJusticeCensus_(ctx); });
  // safePhaseCall_(ctx, 'Phase10-MediaBriefing', function() { generateMediaBriefing_(ctx); });
  // ^ DISABLED S328 W2a (compile-layer rebuild, Mike-approved): Media_Briefing had
  //   ZERO readers in the current pipeline (only its own writer + retired exporters)
  //   while writing 50-60k-char cells every cycle. Retained for reversibility —
  //   same disable pattern as Phase8-ChicagoCitizens (S229).
  safePhaseCall_(ctx, 'Phase10-MediaLedger', function() { recordMediaLedger_(ctx); });
  safePhaseCall_(ctx, 'Phase10-CycleSeed', function() { saveCycleSeed_(ctx); });

  // Save evening snapshot for next cycle's citizen events
  safePhaseCall_(ctx, 'Phase10-EveningSnapshot', function() { saveEveningSnapshot_(ctx); });
  // Save cycle state for next cycle's analyzers (shock, pattern, recovery)
  safePhaseCall_(ctx, 'Phase10-CycleState', function() { savePreviousCycleState_(ctx); });
  // Phase 42 §5.6: consolidated Simulation_Ledger commit (matches runWorldCycle).
  safePhaseCall_(ctx, 'Phase10-PopIdHighWater', function() { persistPopIdHighWater_(ctx); }); // engine.90 — mint mark rides the World_Config flush
  safePhaseCall_(ctx, 'Phase10-CommitLedger', function() { commitSimulationLedger_(ctx); });
  // Execute all queued write intents (V3 persistence model)
  safePhaseCall_(ctx, 'Phase10-ExecuteIntents', function() { executePersistIntents_(ctx); });

  // v3.2 REMOVED: appendPopulationHistory_ (cache-flush ordering bug, no readers)

  // ═══════════════════════════════════════════════════════════
  // PHASE 11: MEDIA INTAKE — process any unprocessed intake rows
  // ═══════════════════════════════════════════════════════════
  safePhaseCall_(ctx, 'Phase11-MediaIntake', function() { processMediaIntake_(ctx); });
  safePhaseCall_(ctx, 'Phase11-BusinessArchive', function() { archiveClosedBusinesses_(ctx); }); // engine.96 Task 7 — post-commit copy-verify-remove of drained closures
  safePhaseCall_(ctx, 'Phase11-CitizenArchive', function() { archiveCitizenExits_(ctx); }); // engine.90 — deceased/Traded rows leave Simulation_Ledger for Citizen_Archive (flag citizenArchiveEnabled)

  // engine.38 B1 — final step: bound LifeHistory_Log (see first entry point).
  // Cheap getLastRow gate; heavy trim only above CYCLE_TRIGGER_ROWS. Last write.
  safePhaseCall_(ctx, 'Phase11-MaintainLifeHistoryLog', function() { maintainLifeHistoryLog_(ctx); });

  // Flush cache
  if (ctx.cache) {
    try {
      // engine.136 — dry-run / replay path (runDryRunCycle, replayCycle). No
      // cycleCount read-back here: dry-run never queues the bump, and a replay
      // is not a live advance. Lost writes still have to be raised, and since
      // flush() now isolates each write they arrive in stats, not as a throw —
      // checking only the catch would report nothing.
      var flushStats = ctx.cache.flush();
      if (flushStats && flushStats.errors && flushStats.errors.length > 0) {
        logEngineError_(ctx, 'Phase11-CacheFlushPartial', new Error(
          flushStats.errors.length + ' queued write(s) did not land: ' + flushStats.errors.join(', ')));
      }
    } catch (e) {
      logEngineError_(ctx, 'Phase11-CacheFlush', e);
    }
  }
}
