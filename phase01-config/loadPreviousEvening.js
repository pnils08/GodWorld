/**
 * loadPreviousEvening.js v1.0
 *
 * Loads the previous cycle's evening snapshot from PropertiesService.
 * Called in Phase 1 after loadConfig_. Sets ctx.summary.previousEvening
 * so Phase 5 citizen event generators can reference last night's
 * crowd hotspots, nightlife vibe, safety, sports, famous sightings, etc.
 *
 * People's days are shaped by what happened yesterday, not what's
 * happening tonight. This is the carry-forward mechanism.
 */

// ════════════════════════════════════════════════════════════════════════════
// Carry-forward triple redundancy (engine.122, 2026-08-19)
//
// Layer 1: script properties (fast path, original mechanism).
// Layer 2: Carry_Forward_Store sheet tab — rides the spreadsheet's version
//          history and backups, so a version restore or props wipe no longer
//          erases the cross-cycle memory. Written by the Phase-10 savers.
// Layer 3: output/carry_forward_c{XX}.json on disk, exported per-cycle by
//          scripts/engineAuditor.js from the sheet tab (git-tracked).
//
// Loaders fall back prop → sheet (re-seeding the prop on recovery), and
// assertCarryForwardPresent_ hard-aborts the cycle when BOTH layers are empty
// past cycle 1 — a missing memory is a fatal condition, never a silent
// "first cycle" shrug. (Born from the 2026-08-19 C104 incident: the S380
// recovery deleted the props and the cycle ran without C103's memory.)
// ════════════════════════════════════════════════════════════════════════════

var CARRY_FORWARD_STORE_SHEET = 'Carry_Forward_Store';
// engine.119 Task 3: rows kept per key on the sheet layer. A ring, not a log —
// slots are overwritten in place (the oldest Cycle goes first), never deleted:
// deleteRow is a structural mutation, the same wedge class as insertSheet.
var CARRY_FORWARD_RING = 3;
// engine.119 T3 diag-emit (same pattern as ENGINE59_DIAG / ENGINE95_TIMING_DIAG):
// every ghost skip and sheet recovery is recorded here and rides the fire response
// (utilities/webTrigger.js) — there is no GCP project, so clasp logs are unreachable
// and Logger.log alone cannot prove a recovery from outside.
var CARRY_FORWARD_DIAG = [];

/**
 * Mirror one carry-forward blob into the Carry_Forward_Store tab.
 * Direct write — Phase-10-location carve-out (same class as bondEngine
 * L1469); the tab is engine-owned state, never read mid-cycle by any phase
 * between this write and end-of-cycle. Writes run under retry (engine.119 T2).
 *
 * engine.119 T3: one row per (key, cycle) inside a CARRY_FORWARD_RING-slot ring.
 * Before this the mirror upserted by key alone, so a crashed run's blob (the
 * self-ghost, see loadCarryForwardBlob_) overwrote the only copy of the last
 * GOOD cycle on both layers — which is why recovery needed a manual property
 * wipe plus a version-history restore. Now the good cycle's row survives the
 * ghost and the loader can step back to it.
 */
function mirrorCarryForwardToSheet_(ctx, key, json, cycle) {
  try {
    if (!ctx || !ctx.ss) return;
    var sheet = ctx.ss.getSheetByName(CARRY_FORWARD_STORE_SHEET);
    if (!sheet) {
      // engine.119: never insertSheet mid-run. The prop layer still holds the blob;
      // assertCarryForwardPresent_ is the loud gate if BOTH layers end up empty.
      Logger.log('mirrorCarryForwardToSheet_: ' + CARRY_FORWARD_STORE_SHEET + ' tab missing — mirror for ' + key + ' skipped (pre-create the tab)');
      return;
    }
    var cyc = Number(cycle) || 0;
    var values = sheet.getDataRange().getValues();
    var slots = [];   // { rowIndex (1-based), cycle }
    for (var r = 1; r < values.length; r++) {
      if (String(values[r][0]) === key) slots.push({ rowIndex: r + 1, cycle: Number(values[r][1]) || 0 });
    }
    var target = -1;
    for (var s = 0; s < slots.length; s++) {
      if (slots[s].cycle === cyc) { target = slots[s].rowIndex; break; }   // same cycle → overwrite in place
    }
    if (target < 0 && slots.length >= CARRY_FORWARD_RING) {
      var oldest = slots[0];
      for (var o = 1; o < slots.length; o++) if (slots[o].cycle < oldest.cycle) oldest = slots[o];
      target = oldest.rowIndex;                                             // ring full → reuse the oldest slot
    }
    var row = [key, cyc || '', new Date().toISOString(), json];
    if (target > 0) {
      persistWithRetry_(function() { sheet.getRange(target, 1, 1, 4).setValues([row]); }, 'Carry_Forward_Store ' + key);
    } else {
      appendRowWithRetry_(sheet, row, 'Carry_Forward_Store ' + key);           // ring not full → new slot
    }
  } catch (e) {
    Logger.log('mirrorCarryForwardToSheet_: Failed for ' + key + ' - ' + e.message);
  }
}

/**
 * Read one carry-forward blob from the sheet layer: the row for `key` with the
 * highest Cycle strictly below `beforeCycle` (any cycle when beforeCycle is 0).
 * Returns { json, cycle } or null.
 */
function readCarryForwardFromSheet_(ctx, key, beforeCycle) {
  try {
    if (!ctx || !ctx.ss) return null;
    var sheet = ctx.ss.getSheetByName(CARRY_FORWARD_STORE_SHEET);
    if (!sheet) return null;
    var bound = Number(beforeCycle) || 0;
    var values = sheet.getDataRange().getValues();
    var best = null;
    for (var r = 1; r < values.length; r++) {
      if (String(values[r][0]) !== key) continue;
      var json = values[r][3];
      if (!json || !String(json).length) continue;
      var cyc = Number(values[r][1]) || 0;
      if (bound && cyc >= bound) continue;
      if (!best || cyc > best.cycle) best = { json: String(json), cycle: cyc };
    }
    return best;
  } catch (e) {
    Logger.log('readCarryForwardFromSheet_: Failed for ' + key + ' - ' + e.message);
    return null;
  }
}

/**
 * engine.119 T3 — the one writer for a carry-forward blob. Sets the prop, stamps
 * the cycle the blob belongs to in a sibling prop (`<key>_CYCLE`, so a blob with
 * no cycle field of its own — the chaos fold — can still be dated), and mirrors
 * to the sheet ring. Folds the three set+mirror pairs that used to live in
 * saveEveningSnapshot_ / savePreviousCycleState_ / writeChaosNeighborhoodStore_.
 */
function saveCarryForwardBlob_(ctx, key, json, cycle) {
  var props = PropertiesService.getScriptProperties();
  // engine.223: PropertiesService caps a value at 9 KB. Before this, an oversize
  // blob threw HERE, before the sheet mirror ran — the ring never got the Cycle,
  // the prop kept the prior Cycle's stamp (no ghost), and the next fire opened on
  // a two-Cycle-old world. Now the prop layer is best-effort: when it refuses,
  // the stale prop is deleted so the loader's sheet fallback engages, and the
  // ring (49,900-char cells) is always written.
  try {
    props.setProperty(key, json);
    props.setProperty(key + '_CYCLE', String(Number(cycle) || 0));
  } catch (e) {
    try { props.deleteProperty(key); props.deleteProperty(key + '_CYCLE'); } catch (e2) {}
    Logger.log('saveCarryForwardBlob_: ' + key + ' prop refused (' + json.length + ' chars: ' + e.message + ') — prop cleared, Carry_Forward_Store ring carries cycle ' + cycle);
    CARRY_FORWARD_DIAG.push({ key: key, event: 'prop-too-large', bytes: json.length, cycle: Number(cycle) || 0 });
  }
  mirrorCarryForwardToSheet_(ctx, key, json, cycle);
}

/**
 * Load a carry-forward blob for the cycle about to run. Prop first, sheet
 * fallback; a sheet recovery re-seeds the prop so layer 1 heals itself.
 *
 * engine.119 T3 — self-ghost guard. A run that crashes in Phase 10 has already
 * saved PREV_* for the cycle it was producing (Phase 9), but cycleCount never
 * advanced — so the re-fire is producing THAT SAME cycle and would read the
 * crashed run's half-world as "yesterday". A prop stamped at or past the cycle
 * about to run is that ghost: it is ignored and the sheet ring is asked for the
 * newest row BELOW the cycle (the last good one), which re-seeds the prop. The
 * manual property wipe that recovery used to need is gone. `cycleId` is the
 * cycle about to run; 0 = unknown → no ghost check (dry-run / replay / cold).
 * Legacy props with no `_CYCLE` stamp are trusted (one fire on this code
 * stamps them).
 */
function loadCarryForwardBlob_(ctx, key, cycleId) {
  var props = PropertiesService.getScriptProperties();
  var target = Number(cycleId) || 0;
  // Replay rewinds cycleCount to a past cycle, so every live prop would read as a
  // ghost and a 3-slot ring has nothing older to offer — same skip as the assert.
  // engine.366: a replay opens on the memory BELOW the Cycle it replays (the ring's row for the
  // Cycle before); a dry run previews on the newest.
  if (ctx && ctx.mode && ctx.mode.replay) target = Number(ctx.mode.replayCycleId) || 0;
  else if (ctx && ctx.mode && ctx.mode.dryRun) target = 0;
  var json = props.getProperty(key);
  if (json) {
    var stamped = Number(props.getProperty(key + '_CYCLE')) || 0;
    if (!(target && stamped && stamped >= target)) return json;
    Logger.log('loadCarryForwardBlob_: ' + key + ' prop is a SELF-GHOST (stamped cycle ' + stamped +
      ' >= cycle ' + target + ' about to run — a crashed run wrote it); ignoring, stepping back to the sheet ring');
    CARRY_FORWARD_DIAG.push({ key: key, event: 'ghost-skipped', stamped: stamped, cycleId: target });
  }
  var rec = readCarryForwardFromSheet_(ctx, key, target);
  if (rec && rec.json) {
    // engine.366: a replay reads an older Cycle's row and must not write it back — the next real
    // fire would open on that older memory.
    if (ctx && ctx.mode && ctx.mode.replay) {
      Logger.log('loadCarryForwardBlob_: ' + key + ' replay read cycle ' + rec.cycle + ' from Carry_Forward_Store (prop left as it was)');
      return rec.json;
    }
    // engine.223: the re-seed is best-effort too — a ring row past the 9 KB prop
    // cap is still the Cycle's memory; the sheet stays the layer that holds it.
    try {
      props.setProperty(key, rec.json);
      props.setProperty(key + '_CYCLE', String(rec.cycle || 0));
    } catch (e) {
      Logger.log('loadCarryForwardBlob_: ' + key + ' re-seed refused (' + rec.json.length + ' chars: ' + e.message + ') — serving the ring row directly');
      CARRY_FORWARD_DIAG.push({ key: key, event: 'prop-too-large', bytes: rec.json.length, cycle: rec.cycle || 0, at: 'load' });
    }
    Logger.log('loadCarryForwardBlob_: ' + key + ' RECOVERED cycle ' + rec.cycle + ' from Carry_Forward_Store (re-seeded the prop)');
    CARRY_FORWARD_DIAG.push({ key: key, event: 'recovered-from-sheet', cycle: rec.cycle, cycleId: target });
    return rec.json;
  }
  if (target) CARRY_FORWARD_DIAG.push({ key: key, event: 'missing', cycleId: target });
  return null;
}

/**
 * Hard gate: past cycle 1, a cycle MUST see the previous cycle's memory in at
 * least one layer, or the run aborts. Called UNWRAPPED (not via
 * safePhaseCall_) so the throw reaches the fatal handler, and placed
 * IMMEDIATELY after Phase1-LoadConfig — before AdvanceTime queues the
 * cycleCount/lastRun bump — so an abort leaves ZERO writes queued (the
 * finally-block cache flush would otherwise commit the counter bump of a
 * run that never happened). Reads ctx.config.cycleCount (last completed
 * cycle), which LoadConfig has just populated.
 * Skips: dry-run, replay, cycleCount < 1. One-shot operator override for a
 * legitimate cold start (fresh bench, S328): set script property
 * CARRY_FORWARD_COLD_START_OK=1 — consumed on use.
 */
function assertCarryForwardPresent_(ctx) {
  if (ctx.mode && (ctx.mode.dryRun || ctx.mode.replay)) return;
  var lastCycle = Number(ctx.config && ctx.config.cycleCount) || 0;
  if (lastCycle < 1) return;
  var cycleId = lastCycle + 1;  // the cycle this run is about to produce
  var props = PropertiesService.getScriptProperties();
  var override = props.getProperty('CARRY_FORWARD_COLD_START_OK');
  if (override) {
    props.deleteProperty('CARRY_FORWARD_COLD_START_OK');
    Logger.log('assertCarryForwardPresent_: cold start explicitly allowed (one-shot override consumed)');
    return;
  }
  // engine.119 T3: the authoritative "cycle about to run", computed BEFORE
  // AdvanceTime bumps ctx.config.cycleCount in memory; the Phase-1/4 loaders read it.
  ctx.carryForwardCycleId = cycleId;
  var missing = [];
  if (!loadCarryForwardBlob_(ctx, 'PREV_EVENING_JSON', cycleId)) missing.push('PREV_EVENING_JSON');
  if (!loadCarryForwardBlob_(ctx, 'PREV_CYCLE_STATE_JSON', cycleId)) missing.push('PREV_CYCLE_STATE_JSON');
  if (missing.length) {
    throw new Error('FATAL: carry-forward memory missing for cycle ' + cycleId + ' (' + missing.join(', ') +
      ') in BOTH script properties and Carry_Forward_Store. The world must not run without yesterday. ' +
      'If this is a deliberate cold start (fresh bench), set script property CARRY_FORWARD_COLD_START_OK=1 and re-fire.');
  }
}

/** The cycle about to run: the assert's stash, else the post-AdvanceTime cycleCount. */
function carryForwardCycleId_(ctx) {
  if (ctx && ctx.carryForwardCycleId) return Number(ctx.carryForwardCycleId) || 0;
  return Number(ctx && ctx.config && ctx.config.cycleCount) || 0;
}

function loadPreviousEvening_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  try {
    var json = loadCarryForwardBlob_(ctx, 'PREV_EVENING_JSON', carryForwardCycleId_(ctx));
    if (json) {
      S.previousEvening = JSON.parse(json);
      Logger.log('loadPreviousEvening_: Loaded evening data from cycle ' + (S.previousEvening.cycle || '?'));
    } else {
      S.previousEvening = null;
      Logger.log('loadPreviousEvening_: No previous evening data found (first cycle or cleared)');
    }
  } catch (e) {
    S.previousEvening = null;
    Logger.log('loadPreviousEvening_: Failed - ' + e.message);
    // infrastructure.22: the Cycle opened on no evening with only a Logger line — now an Engine_Errors row too.
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase1-LoadPrevEvening', e);
  }
}


/**
 * loadPreviousCycleState_ v1.0
 *
 * Restores the previous cycle's finalized state from PropertiesService.
 * Called in Phase 1 after loadConfig_. Sets ctx.summary.previousCycleState
 * so Phase 6 analyzers (ShockMonitor, PatternDetection, CivicLoad) can
 * compare against last cycle's state.
 *
 * Without this, multi-cycle shock arcs, pattern escalation, recovery
 * trajectories, and civic load history are lost between sessions.
 */

function loadPreviousCycleState_(ctx) {
  var S = ctx.summary || (ctx.summary = {});

  // Don't overwrite if already set (e.g., by back-to-back cycle runs)
  if (S.previousCycleState && S.previousCycleState.cycle) {
    Logger.log('loadPreviousCycleState_: Already set for cycle ' + S.previousCycleState.cycle + ' (skipping restore)');
    return;
  }

  try {
    var json = loadCarryForwardBlob_(ctx, 'PREV_CYCLE_STATE_JSON', carryForwardCycleId_(ctx));
    if (json) {
      S.previousCycleState = JSON.parse(json);
      Logger.log('loadPreviousCycleState_: Restored state from cycle ' + (S.previousCycleState.cycle || '?'));
      restoreCarriedRipples_(S);
      seedCarriedEconomicMood_(S);
      seedCarriedNeighborhoodEconomies_(ctx, S);
      seedCarriedActivityObservations_(ctx, S);   // engine.228
      seedCarriedStorySeeds_(ctx, S);             // engine.214 Task 18a + engine.288 (both seed lists)
      seedCarriedCityDynamics_(ctx, S);           // engine.195
      seedCarriedRelocationFlow_(ctx, S);         // engine.249
      seedCarriedHospitalAdmitCarry_(ctx, S);     // engine.364
      seedCarriedArrestCarry_(ctx, S);            // engine.365
      seedCarriedCareVisitCarry_(ctx, S);         // engine.404
      seedCarriedFranchiseWeight_(ctx, S);        // engine.209
      if (typeof seedCarriedMediaEffects_ === 'function') seedCarriedMediaEffects_(ctx, S); // G-EC59
    } else {
      S.previousCycleState = null;
      Logger.log('loadPreviousCycleState_: No previous cycle state found (first cycle or cleared)');
    }
  } catch (e) {
    S.previousCycleState = null;
    Logger.log('loadPreviousCycleState_: Failed - ' + e.message);
    // infrastructure.22: the Cycle opened on no memory with only a Logger line — now an Engine_Errors row too.
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase1-LoadPrevCycleState', e);
  }
}


/**
 * seedCarriedEconomicMood_ (engine.221)
 *
 * The Cycle opens on last Cycle's persisted city economic mood. Before this,
 * nothing wrote S.economicMood until Phase 6, so all 41 Phase 2-5 readers
 * (`S.economicMood || 50`) saw 50 every Cycle and Phase 6 recomputed the mood
 * from base 50 - the carry was serialized (finalizeCycleState_) and read only
 * by the money loop and the shock monitor. A carried 0 is a value: typeof, not
 * falsiness. Only seeds when Phase 6 has not run yet (back-to-back runs in one
 * execution keep their in-memory mood).
 */
function seedCarriedEconomicMood_(S) {
  var prev = S.previousCycleState || {};
  if (typeof prev.econMood !== 'number' || !isFinite(prev.econMood)) return;
  if (typeof S.economicMood === 'number') return;
  S.economicMood = prev.econMood;
  S.economicMoodDesc = describeEconomicMood_(prev.econMood);
}


/**
 * seedCarriedNeighborhoodEconomies_ (engine.219)
 *
 * The Cycle opens on last Cycle's per-hood economic mood. Phase 2
 * (applyCityDynamics_) reads S.neighborhoodEconomies before the Phase-6
 * producer runs and nothing carried it, so it was `{}` every Cycle — the
 * cluster-economy and per-hood micro branches never fired, and migration's
 * post-Phase-6 ±2 died at the boundary. Own key (PREV_HOOD_ECON_JSON, ~400
 * chars); a missing blob (first fire on this code) is a graceful no-op, not an
 * abort — assertCarryForwardPresent_ gates only the two original keys. Phase 6
 * replaces the carried set with this Cycle's production (no stacking).
 */
function seedCarriedNeighborhoodEconomies_(ctx, S) {
  if (S.neighborhoodEconomies && Object.keys(S.neighborhoodEconomies).length) return;
  var json = null;
  // infrastructure.22: a read that throws or a blob that will not parse was silent (read as "no blob"). Both now say
  // so — Logger + a CARRY_FORWARD_DIAG event, storySeedsCarryFault_'s shape — and fall through exactly as before.
  try { json = loadCarryForwardBlob_(ctx, 'PREV_HOOD_ECON_JSON', carryForwardCycleId_(ctx)); } catch (e) {
    json = null;
    Logger.log('seedCarriedNeighborhoodEconomies_: PREV_HOOD_ECON_JSON read failed (' + e.message + ') — no hood opens on a carried mood');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_HOOD_ECON_JSON', event: 'read-failed', cycleId: carryForwardCycleId_(ctx) });
  }
  if (!json) return;
  var carried;
  try { carried = JSON.parse(json); } catch (e) {
    Logger.log('seedCarriedNeighborhoodEconomies_: PREV_HOOD_ECON_JSON does not parse (' + e.message + ') — no hood opens on a carried mood');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_HOOD_ECON_JSON', event: 'malformed', cycleId: carryForwardCycleId_(ctx) });
    return;
  }
  if (!carried || typeof carried !== 'object') return;
  var out = {};
  var n = 0;
  for (var hood in carried) {
    if (!carried.hasOwnProperty(hood)) continue;
    var mood = Number(carried[hood]);
    if (!isFinite(mood)) continue;
    out[hood] = { mood: mood, descriptor: describeHoodEconomy_(mood), activeRipples: 0, sectors: [], isHolidayZone: false, isSportsZone: false, carried: true };
    n++;
  }
  if (n) {
    S.neighborhoodEconomies = out;
    Logger.log('seedCarriedNeighborhoodEconomies_: ' + n + ' hood(s) opened on last Cycle\'s economic mood');
  }
}


/**
 * engine.209: each franchise's weight on the city — derived, drifting, carried on its OWN key
 * (PREV_FRANCHISE_WEIGHT_JSON = { f: { w, weeks, fans } }, written by Phase 9's
 * driftFranchiseWeight_). Publishes S.franchiseWeight = { f: w } for Phase 2's week reader and
 * S.franchiseWeightCarry (the blob) for Phase 9's drift. No blob (first fire on this code, or a
 * fresh bench) → nothing published; the reader falls back to the ruled constants.
 */
function seedCarriedFranchiseWeight_(ctx, S) {
  if (S.franchiseWeight && Object.keys(S.franchiseWeight).length) return;
  var json = null;
  // infrastructure.22: read failure / unparsable blob now reported (Logger + CARRY_FORWARD_DIAG); control flow unchanged.
  try { json = loadCarryForwardBlob_(ctx, 'PREV_FRANCHISE_WEIGHT_JSON', carryForwardCycleId_(ctx)); } catch (e) {
    json = null;
    Logger.log('seedCarriedFranchiseWeight_: PREV_FRANCHISE_WEIGHT_JSON read failed (' + e.message + ') — no weights carried, the ruled constants stand');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_FRANCHISE_WEIGHT_JSON', event: 'read-failed', cycleId: carryForwardCycleId_(ctx) });
  }
  if (!json) return;
  var carried;
  try { carried = JSON.parse(json); } catch (e) {
    Logger.log('seedCarriedFranchiseWeight_: PREV_FRANCHISE_WEIGHT_JSON does not parse (' + e.message + ') — no weights carried, the ruled constants stand');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_FRANCHISE_WEIGHT_JSON', event: 'malformed', cycleId: carryForwardCycleId_(ctx) });
    return;
  }
  if (!carried || typeof carried !== 'object') return;
  var weights = {}, n = 0;
  for (var f in carried) {
    if (!carried.hasOwnProperty(f) || !carried[f]) continue;
    var w = Number(carried[f].w);
    if (!isFinite(w) || w < 0) continue;
    weights[f] = w;
    n++;
  }
  if (n) {
    S.franchiseWeight = weights;
    S.franchiseWeightCarry = carried;
    Logger.log('seedCarriedFranchiseWeight_: ' + n + ' franchise weight(s) carried: ' + JSON.stringify(weights));
  }
}

/**
 * engine.214 Task 18a: last night's story seeds (PREV_STORY_SEEDS_JSON, written by Phase 9's
 * compactStorySeeds_) opened as `S.storySeedsCarried` for Phase 2's seed gates. Never `S.storySeeds`:
 * Phase 3 (updateCrimeMetrics) and Phase 5 (bondEngine) read that key for THIS Cycle's seeds and
 * Phase 7 owns it. Each carried seed is re-shaped to what seedWeight_ reads (neighborhood, domain,
 * priority, seedType, calendarContext); a missing blob (first fire on this code) is a graceful no-op —
 * Phase 2 then reads no seeds and every seed ratio is 1, as it was on every live fire before this.
 * Codex task18 review F4/F5: the blob must be LAST NIGHT's (stamped cycle = the Cycle about to run − 1) —
 * an older one is stale (Phase 9 did not save) and is refused, not replayed; a blob that is present but
 * unreadable or mis-shaped is an Engine_Errors row and a CARRY_FORWARD_DIAG event, never a silent no-input.
 * Replay / dry-run (target 0) skips the stamp check as loadCarryForwardBlob_ does.
 */
function seedCarriedStorySeeds_(ctx, S) {
  seedCarriedSeedList_(ctx, S, 'PREV_STORY_SEEDS_JSON', 'storySeedsCarried', 'story seed', 1);
  // engine.288: the newsroom's hooded contract deck, same shape, own key → S.contractSeedsCarried
  seedCarriedSeedList_(ctx, S, 'PREV_CONTRACT_SEEDS_JSON', 'contractSeedsCarried', 'contract seed', 2);
}

/** engine.288 (codex F6): has this list ever been read on a carried Cycle? — any activity entry whose seedMix carries its bit. */
function seedListEstablished_(S, mixBit) {
  var hist = (S && S.activityObservations && Array.isArray(S.activityObservations.history)) ? S.activityObservations.history : [];
  for (var i = 0; i < hist.length; i++) {
    var h = hist[i];
    if (!h || h.seedMix === undefined || h.seedMix === null) continue;
    if ((Number(h.seedMix) & mixBit) === mixBit) return true;
  }
  return false;
}

function seedCarriedSeedList_(ctx, S, key, field, label, mixBit) {
  if (Array.isArray(S[field]) && S[field].length) return;
  var target = carryForwardCycleId_(ctx);
  if (ctx && ctx.mode && ctx.mode.replay) target = Number(ctx.mode.replayCycleId) || 0;   // engine.366
  else if (ctx && ctx.mode && ctx.mode.dryRun) target = 0;
  var json = null;
  var readErr = null;
  try { json = loadCarryForwardBlob_(ctx, key, target); } catch (e) { json = null; readErr = e; }
  if (readErr) { storySeedsCarryFault_(ctx, key, target, 'read-failed', key + ' read failed: ' + (readErr && readErr.message)); return; }
  if (!json) {
    // First fire on this code: no blob anywhere — graceful, no seeds, every seed ratio 1. But once the list has
    // been read on a carried Cycle (the history says so), a missing blob is Phase 9 failing to save, not adoption
    // (codex F6): an Engine_Errors row, the Cycle reads no seeds from this list.
    if (target && seedListEstablished_(S, mixBit)) storySeedsCarryFault_(ctx, key, target, 'missing', key + ' missing for cycle ' + target + ' though the list was read on earlier Cycles — Phase 9 did not save it');
    return;
  }
  var carried;
  try { carried = JSON.parse(json); } catch (e) { storySeedsCarryFault_(ctx, key, target, 'malformed', key + ' is not JSON (' + json.length + ' chars)'); return; }
  if (!carried || typeof carried !== 'object' || !Array.isArray(carried.seeds)) { storySeedsCarryFault_(ctx, key, target, 'malformed', key + ' has no seeds array'); return; }
  var stamped = Number(carried.cycle) || 0;
  // codex F3: on a normal fire the payload must say it is last night's — a zero / missing stamp is refused like a stale one.
  if (target && stamped !== target - 1) {
    storySeedsCarryFault_(ctx, key, target, stamped ? 'stale' : 'unstamped', key + ' is from cycle ' + (stamped || '(unstamped)') + ', not last night (' + (target - 1) + ') — Phase 9 did not save; not replayed');
    return;
  }
  if (!carried.seeds.length) { Logger.log('seedCarriedSeedList_: ' + key + ' cycle ' + stamped + ' produced no seeds — Phase 2 reads none'); return; }
  var cc = (carried.calendarContext && typeof carried.calendarContext === 'object') ? carried.calendarContext : null;
  var out = [];
  for (var i = 0; i < carried.seeds.length; i++) {
    var sd = carried.seeds[i];
    if (!sd || typeof sd !== 'object') continue;
    out.push({
      text: 'carried seed',
      neighborhood: String(sd.n || ''),
      domain: String(sd.d || 'GENERAL'),
      priority: isFinite(Number(sd.p)) && Number(sd.p) > 0 ? Number(sd.p) : 1,
      seedType: String(sd.t || 'signal'),
      magnitude: isFinite(Number(sd.m)) ? Number(sd.m) : undefined,   // engine.288: the deck's magnitude rides along for the record
      calendarContext: cc,
      carriedFromCycle: Number(carried.cycle) || 0
    });
  }
  if (out.length) {
    S[field] = out;
    Logger.log('seedCarriedSeedList_: ' + out.length + ' ' + label + '(s) from cycle ' + (carried.cycle || '?') + ' opened as S.' + field + ' for Phase 2 (the seed gates\' input)');
  }
}

/** engine.214 Task 18a fault path: a carry diagnostic + an Engine_Errors row (the loader keeps running — the Cycle reads no seeds). */
function storySeedsCarryFault_(ctx, key, target, event, message) {
  CARRY_FORWARD_DIAG.push({ key: key, event: event, cycleId: target });
  Logger.log('seedCarriedStorySeeds_: ' + message);
  if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase1-PrevCycleState', new Error('seedCarriedStorySeeds_: ' + message));
}

/**
 * engine.228: Phase 2's activity history — the 6-Cycle baseline every engine.185/188
 * relative gate divides by (events, seeds, media, crime, shock "more than usual?") — was
 * built fresh every Cycle (`applyCityDynamics.js`: `if (!S.activityObservations) … history: []`)
 * and nothing carried it, so the history held one entry, every rolling average equalled this
 * Cycle's own count, and every ratio read exactly 1: none of those gates has ever fired, up or
 * down. Own key (PREV_ACTIVITY_OBS_JSON, ≤12 entries, ~850 chars — never inside the 9 KB
 * PREV_CYCLE_STATE_JSON); a missing blob (first fire on this code) is a graceful no-op. Phase 2
 * pushes this Cycle's observation on top of the carried ones (cap 12) as before.
 */
function seedCarriedActivityObservations_(ctx, S) {
  if (S.activityObservations && S.activityObservations.history && S.activityObservations.history.length) return;
  var json = null;
  // infrastructure.22: read failure / unparsable blob now reported (Logger + CARRY_FORWARD_DIAG); control flow unchanged.
  try { json = loadCarryForwardBlob_(ctx, 'PREV_ACTIVITY_OBS_JSON', carryForwardCycleId_(ctx)); } catch (e) {
    json = null;
    Logger.log('seedCarriedActivityObservations_: PREV_ACTIVITY_OBS_JSON read failed (' + e.message + ') — no activity history carried');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_ACTIVITY_OBS_JSON', event: 'read-failed', cycleId: carryForwardCycleId_(ctx) });
  }
  if (!json) return;
  var carried;
  try { carried = JSON.parse(json); } catch (e) {
    Logger.log('seedCarriedActivityObservations_: PREV_ACTIVITY_OBS_JSON does not parse (' + e.message + ') — no activity history carried');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_ACTIVITY_OBS_JSON', event: 'malformed', cycleId: carryForwardCycleId_(ctx) });
    return;
  }
  if (!carried || !Array.isArray(carried.history)) return;
  var hist = [];
  for (var i = 0; i < carried.history.length; i++) {
    var o = carried.history[i];
    if (o && typeof o === 'object') hist.push(o);
  }
  if (hist.length) {
    S.activityObservations = { history: hist.slice(-12), carried: true };
    Logger.log('seedCarriedActivityObservations_: ' + hist.length + ' Cycle(s) of activity history opened (baseline for the relative gates)');
  }
}


/**
 * seedCarriedRelocationFlow_ (engine.249, builder 2026-09-28 sign-only)
 *
 * Last Cycle's per-hood net tracked movers (processRelocations_) onto
 * S.previousRelocationFlow for Phase-3 demographics. Missing blob = no
 * transfer this Cycle (graceful).
 */
function seedCarriedRelocationFlow_(ctx, S) {
  if (S.previousRelocationFlow) return;
  var json = null;
  // infrastructure.22: read failure / unparsable blob now reported (Logger + CARRY_FORWARD_DIAG); control flow unchanged.
  try { json = loadCarryForwardBlob_(ctx, 'PREV_RELOC_FLOW_JSON', carryForwardCycleId_(ctx)); } catch (e) {
    json = null;
    Logger.log('seedCarriedRelocationFlow_: PREV_RELOC_FLOW_JSON read failed (' + e.message + ') — no relocation flow carried');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_RELOC_FLOW_JSON', event: 'read-failed', cycleId: carryForwardCycleId_(ctx) });
  }
  if (!json) return;
  var carried;
  try { carried = JSON.parse(json); } catch (e) {
    Logger.log('seedCarriedRelocationFlow_: PREV_RELOC_FLOW_JSON does not parse (' + e.message + ') — no relocation flow carried');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_RELOC_FLOW_JSON', event: 'malformed', cycleId: carryForwardCycleId_(ctx) });
    return;
  }
  if (!carried || typeof carried !== 'object') return;
  var out = {}, n = 0;
  for (var k in carried) {
    if (!carried.hasOwnProperty(k)) continue;
    var v = Number(carried[k]);
    if (isFinite(v) && v) { out[k] = v; n++; }
  }
  if (n) S.previousRelocationFlow = out;
}


/**
 * seedCarriedHospitalAdmitCarry_ (engine.364, builder 2026-11-23 "the carried fraction")
 *
 * Last Cycle's per-hood admission remainder onto S.previousHospitalAdmitCarry
 * for Phase-4 care demand. Missing blob (first fire on this code) leaves it
 * unset and the demand starts each hood at one half, which is today's rounding;
 * the demand logs which hoods started fresh. A blob that will not parse is a
 * lost week of memory and says so.
 */
function seedCarriedHospitalAdmitCarry_(ctx, S) {
  seedCarriedCareJusticeCarry_(ctx, S, 'PREV_HOSP_ADMIT_CARRY_JSON', 'previousHospitalAdmitCarry', 'admission');
}

/** seedCarriedArrestCarry_ (engine.365) — the arrest remainder onto S.previousArrestCarry, the same rules. */
function seedCarriedArrestCarry_(ctx, S) {
  seedCarriedCareJusticeCarry_(ctx, S, 'PREV_ARREST_CARRY_JSON', 'previousArrestCarry', 'arrest');
}

/** seedCarriedCareVisitCarry_ (engine.404) — the small-visit remainder onto S.previousCareVisitCarry, the same rules. */
function seedCarriedCareVisitCarry_(ctx, S) {
  seedCarriedCareJusticeCarry_(ctx, S, 'PREV_VISIT_CARRY_JSON', 'previousCareVisitCarry', 'visit');
}

function seedCarriedCareJusticeCarry_(ctx, S, key, field, label) {
  if (S[field]) return;
  var json = loadCarryForwardBlob_(ctx, key, carryForwardCycleId_(ctx));
  if (!json) {
    Logger.log('seedCarried ' + label + ' carry: no ' + key + ' — every hood starts at one half (= rounding)');
    return;
  }
  var carried;
  try { carried = JSON.parse(json); } catch (e) {
    Logger.log('seedCarried ' + label + ' carry: ' + key + ' does not parse (' + e.message + ') — every hood starts at one half');
    return;
  }
  if (!carried || typeof carried !== 'object' || !carried.hoods || typeof carried.hoods !== 'object') {
    Logger.log('seedCarried ' + label + ' carry: ' + key + ' has no hoods — every hood starts at one half');
    return;
  }
  S[field] = { cycle: Number(carried.cycle) || 0, hoods: carried.hoods };
  Logger.log('seedCarried ' + label + ' carry: ' + Object.keys(carried.hoods).length +
    ' hood fraction(s) from C' + S[field].cycle);
}


/**
 * seedCarriedCityDynamics_ (engine.195)
 *
 * The Cycle opens on last Cycle's city mood carrier, so applyCityDynamics_'s
 * momentum blend has a prev to lean on (builder 2026-09-27: "Yes week to week,
 * this way articles serve as persistence"). Own key PREV_CITY_DYN_JSON; a
 * missing blob (first fire on this code, or a reset) is a graceful no-op — the
 * blend falls back to the raw level exactly as before.
 */
function seedCarriedCityDynamics_(ctx, S) {
  if (S.previousCityDynamics) return;
  var json = null;
  // infrastructure.22: read failure / unparsable blob now reported (Logger + CARRY_FORWARD_DIAG); control flow unchanged.
  try { json = loadCarryForwardBlob_(ctx, 'PREV_CITY_DYN_JSON', carryForwardCycleId_(ctx)); } catch (e) {
    json = null;
    Logger.log('seedCarriedCityDynamics_: PREV_CITY_DYN_JSON read failed (' + e.message + ') — the blend falls back to the raw level');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_CITY_DYN_JSON', event: 'read-failed', cycleId: carryForwardCycleId_(ctx) });
  }
  if (!json) return;
  var carried;
  try { carried = JSON.parse(json); } catch (e) {
    Logger.log('seedCarriedCityDynamics_: PREV_CITY_DYN_JSON does not parse (' + e.message + ') — the blend falls back to the raw level');
    CARRY_FORWARD_DIAG.push({ key: 'PREV_CITY_DYN_JSON', event: 'malformed', cycleId: carryForwardCycleId_(ctx) });
    return;
  }
  if (!carried || typeof carried !== 'object') return;
  var out = {}, n = 0;
  for (var k in carried) {
    if (!carried.hasOwnProperty(k)) continue;
    if (typeof carried[k] === 'number' && isFinite(carried[k])) { out[k] = carried[k]; n++; }
  }
  if (!n) return;
  S.previousCityDynamics = out;
  Logger.log('seedCarriedCityDynamics_: city mood carrier opened (' + n + ' metrics, sentiment ' + out.sentiment + ')');
}


/**
 * restoreCarriedRipples_ v1.0 (engine.45 T2)
 *
 * Seeds the live ripple arrays from the restored snapshot so the decay/expiry
 * code in processActiveRipples_ (Phase 6) and applyActiveInitiativeRipples_
 * (post-Phase-6) sees prior-cycle ripples. Before this, both arrays were born
 * empty every cycle and every ripple died at its birth cycle regardless of
 * duration (traces E1/E2/C2) — this is the first multi-cycle ripple mechanism
 * in the sim's history.
 *
 * Only seeds when the live array is empty (back-to-back runs in one execution
 * keep their in-memory state; the snapshot is the cold-start path). Expiry is
 * NOT filtered here — the consumers own expiry semantics.
 */
function restoreCarriedRipples_(S) {
  var prev = S.previousCycleState || {};
  var econ = Array.isArray(prev.economicRipples) ? prev.economicRipples : [];
  var init = Array.isArray(prev.initiativeRipples) ? prev.initiativeRipples : [];

  if (econ.length && !(Array.isArray(S.economicRipples) && S.economicRipples.length)) {
    S.economicRipples = econ;
  }
  if (init.length && !(Array.isArray(S.initiativeRipples) && S.initiativeRipples.length)) {
    S.initiativeRipples = init;
  }
  if (econ.length || init.length) {
    Logger.log('restoreCarriedRipples_: carried ' + econ.length + ' economic + ' +
      init.length + ' initiative ripple(s) from cycle ' + (prev.cycle || '?'));
  }
}

// Dual-use module guard for the Node round-trip test (claspignored *.test.js).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    restoreCarriedRipples_: restoreCarriedRipples_
  };
}
