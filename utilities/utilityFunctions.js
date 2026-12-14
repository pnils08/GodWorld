/**
 * ============================================================================
 * UTILITY FUNCTIONS - Canonical Location
 * ============================================================================
 *
 * v2.15 Changes (S180, ENGINE_REPAIR Row 12):
 * - pickRandom_, pickRandomSet_, maybePick_ now require an `rng` parameter
 *   and throw if missing. Matches S156 Phase 40.3 Path 1 pattern (closes
 *   the reference-pass Math.random sites the af40282 invocation-only
 *   sweep missed).
 *
 * v2.9 Consolidation:
 * All shared utility functions should be defined here ONLY.
 * Do not duplicate these functions in other files.
 *
 * Available functions:
 * - pickRandom_(arr, rng) - Pick random element from array
 * - pickRandomSet_(arr, count, rng) - Pick multiple unique random elements
 * - maybePick_(arr, rng) - 50% chance to pick random element
 * - shortId_() - Generate 8-char uppercase UUID
 * - ensureSheet_(ss, name, headers) - Get or create sheet
 * - colIndex_(letter) - Convert column letter to index (A=1)
 * - safeGet_(sheet, row, col) - Safe getValue with null handling
 * - getSimSpreadsheetId_() - Get spreadsheet ID from config (v2.14)
 * - openSimSpreadsheet_() - Open spreadsheet using config ID (v2.14)
 *
 * ============================================================================
 */

function pickRandom_(arr, rng) {
  if (typeof rng !== 'function') throw new Error('pickRandom_: rng parameter required (Phase 40.3 Path 1)');
  if (!arr || arr.length === 0) return null;
  var idx = Math.floor(rng() * arr.length);
  return arr[idx];
}

function pickRandomSet_(arr, count, rng) {
  if (typeof rng !== 'function') throw new Error('pickRandomSet_: rng parameter required (Phase 40.3 Path 1)');
  if (!arr || arr.length === 0) return [];
  if (count >= arr.length) return arr.slice();

  var copy = arr.slice();
  var result = [];

  for (var i = 0; i < count; i++) {
    var idx = Math.floor(rng() * copy.length);
    result.push(copy[idx]);
    copy.splice(idx, 1);
  }

  return result;
}

// engine.391 (builder 2026-12-09: "Better known citizens should have more impact being seen, maybe a slight
// increase"): draw `count` entries without replacement, each by its share of the remaining weight. One rng() per
// pick, as pickRandomSet_. A non-finite or negative weight is a caller bug and throws; an all-zero remainder
// stops the draw short (no entry has a chance left).
function pickWeightedSet_(arr, weights, count, rng) {
  if (typeof rng !== 'function') throw new Error('pickWeightedSet_: rng parameter required');
  if (!arr || !arr.length) return [];
  if (!weights || weights.length !== arr.length) throw new Error('pickWeightedSet_: one weight per entry required');
  var items = arr.slice(), w = [];
  for (var i = 0; i < weights.length; i++) {
    var x = Number(weights[i]);
    if (!isFinite(x) || x < 0) throw new Error('pickWeightedSet_: bad weight ' + weights[i] + ' at ' + i);
    w.push(x);
  }
  var out = [];
  while (out.length < count && items.length) {
    var total = 0;
    for (var t = 0; t < w.length; t++) total += w[t];
    if (!(total > 0)) break;
    var roll = rng() * total, pick = w.length - 1;
    for (var k = 0; k < w.length; k++) {
      roll -= w[k];
      if (roll < 0) { pick = k; break; }
    }
    out.push(items[pick]);
    items.splice(pick, 1);
    w.splice(pick, 1);
  }
  return out;
}

// engine.391: World_Config reads for the night draw and the scandal roll. Seeded by ensureEngine391Config_ at
// open; a missing or out-of-range value stops the phase by name (ADR-0015 §4), never a default.
function engine391Num_(ctx, key, min, max) {
  var raw = ctx && ctx.config ? ctx.config[key] : undefined;
  var n = Number(raw);
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean' || !isFinite(n) || n < min || n > max) {
    throw new Error('engine.391: World_Config ' + key + ' missing or outside ' + min + '..' + max + ' (' + raw + ') — ensureEngine391Config_ did not run (ADR-0015)');
  }
  return n;
}
function engine391Str_(ctx, key, shape) {
  var raw = ctx && ctx.config ? ctx.config[key] : undefined;
  var s = typeof raw === 'string' ? raw.trim() : '';
  if (!s || (shape && !shape.test(s))) {
    throw new Error('engine.391: World_Config ' + key + ' missing or not its shape (' + raw + ') — ensureEngine391Config_ did not run (ADR-0015)');
  }
  return s;
}

function maybePick_(arr, rng) {
  if (typeof rng !== 'function') throw new Error('maybePick_: rng parameter required (Phase 40.3 Path 1)');
  if (rng() < 0.5) return null;
  return pickRandom_(arr, rng);
}

function shortId_() {
  return Utilities.getUuid().slice(0, 8).toUpperCase();
}

// Setup-only creator: menu/operator paths may create a tab.
// Nothing on the cycle path calls this any more — see requireTab_ (engine.119).
function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length > 0) sheet.appendRow(headers);
  }
  return sheet;
}

// engine.119 Task 1 — the cycle path never creates a tab. insertSheet is a
// whole-document structural mutation; attempted ~100s into the Phase-10 write
// storm on a ~17 MB doc it timed out and wedged the Spreadsheets service, twice
// (C104, 2026-08-18: Hospital_Ledger). A missing tab is a setup defect: the throw
// reaches safePhaseCall_, which writes one Engine_Errors row and skips the phase.
// Tabs are created deliberately — the deploy protocol (docs/reference/DEPLOY.md)
// or a queued ensure-intent, which the executor drains first, before the storm.
// Call with a string literal so scripts/preMortemScan.js can diff the literals
// against the live tab list before a fire.
function requireTab_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('engine.119: tab "' + name + '" is missing — the cycle never creates tabs; ' +
      'pre-create it before the fire (docs/reference/DEPLOY.md)');
  }
  return sheet;
}

function colIndex_(letter) {
  return letter.toUpperCase().charCodeAt(0) - 64;
}

function safeGet_(sheet, row, col) {
  var v = sheet.getRange(row, col).getValue();
  return v === "" || v === null || typeof v === "undefined" ? null : v;
}

/**
 * ============================================================================
 * IDENTITY NORMALIZATION (v2.11)
 * ============================================================================
 * Normalizes name strings for consistent duplicate detection.
 * - Trims whitespace
 * - Converts to lowercase
 * - Collapses multiple spaces to single space
 *
 * Usage:
 *   normalizeIdentity_("  John   DOE  ") => "john doe"
 */
function normalizeIdentity_(name) {
  if (!name) return '';
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Compares two names for identity match (normalized)
 */
function identityMatch_(name1, name2) {
  return normalizeIdentity_(name1) === normalizeIdentity_(name2);
}

/**
 * ============================================================================
 * DOMAIN COOLDOWN GATE (v2.12)
 * ============================================================================
 * Checks if a domain is allowed based on S.suppressDomains from applyDomainCooldowns_.
 *
 * Usage in generators:
 *   if (!domainAllowed_(ctx, 'HEALTH')) return; // skip suppressed domain
 *
 * Handles case variations (HEALTH, Health, health all match).
 */
function domainAllowed_(ctx, domain) {
  var S = ctx.summary || {};
  var sup = S.suppressDomains || {};
  if (!domain) return true;
  var d = domain.toString();
  return !(sup[d] || sup[d.toUpperCase()] || sup[d.toLowerCase()]);
}

/**
 * ============================================================================
 * DOMAIN NORMALIZATION (v2.13)
 * ============================================================================
 * Normalizes domain strings to consistent Title Case for clean output.
 *
 * Usage:
 *   normalizeDomain_('HEALTH') => 'Health'
 *   normalizeDomain_('safety') => 'Safety'
 *   normalizeDomain_('ARTS') => 'Culture' (mapped alias)
 */
function normalizeDomain_(d) {
  if (!d) return 'General';
  var s = d.toString().trim();
  var up = s.toUpperCase();

  // Known domain mappings (uppercase key → Title Case value)
  var map = {
    'HEALTH': 'Health',
    'SAFETY': 'Safety',
    'INFRASTRUCTURE': 'Infrastructure',
    'WEATHER': 'Weather',
    'SPORTS': 'Sports',
    'CIVIC': 'Civic',
    'CULTURE': 'Culture',
    'COMMUNITY': 'Community',
    'BUSINESS': 'Business',
    'FESTIVAL': 'Festival',
    'HOLIDAY': 'Holiday',
    'TECHNOLOGY': 'Technology',
    'ENVIRONMENT': 'Environment',
    'NIGHTLIFE': 'Nightlife',
    'ARTS': 'Culture',
    'CELEBRITY': 'Celebrity',
    'EDUCATION': 'Education',
    'TRAFFIC': 'Traffic',
    'GENERAL': 'General'
  };

  return map[up] || (up[0] + up.slice(1).toLowerCase());
}

/**
 * ============================================================================
 * SPREADSHEET ID CONFIG (v2.14)
 * ============================================================================
 * Returns the simulation spreadsheet ID from Script Properties or fallback.
 *
 * To deploy to a different spreadsheet:
 *   1. Open Script Editor → Project Settings → Script Properties
 *   2. Add property: SIM_SSID = your-new-spreadsheet-id
 *
 * If no property is set, uses the default production spreadsheet.
 */
var DEFAULT_SIM_SSID = '1-0GNeCzqrDmmOy1wOScryzdRd82syq0Z_wZ7dTH8Bjk';

function getSimSpreadsheetId_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var customId = props.getProperty('SIM_SSID');
    if (customId && customId.length > 10) {
      return customId;
    }
  } catch (e) {
    // PropertiesService not available (e.g., testing context)
    // infrastructure.22: in Apps Script this falls back to the LIVE id without a word — say so. Fallback unchanged.
    if (typeof Logger !== 'undefined') Logger.log('AIM-GUARD: getSimSpreadsheetId_ could not read SIM_SSID (' + (e && e.message) + ') — using the default (live) spreadsheet id');
  }
  return DEFAULT_SIM_SSID;
}

/**
 * Opens the simulation spreadsheet using configured ID.
 * Use this instead of hardcoding SpreadsheetApp.openById(...).
 *
 * AIM-GUARD (S289): a copied bound script inherits this code but NOT its aim —
 * script properties don't copy, so an unaimed sheet-copy falls back to the
 * hardcoded LIVE id and writes production from what looks like a sandbox
 * (the C101 misfire, 2026-07-02). If this script is bound to a sheet that is
 * not the write target, refuse to open:
 *   - sandbox copy aimed at itself (SIM_SSID = own id)  -> passes
 *   - live sheet, no property                            -> passes (self-aim)
 *   - unaimed copy (defaults to live)                    -> BLOCKED
 *   - deliberate cross-write                             -> set ALLOW_CROSS_TARGET=1
 * Contexts where the binding can't be determined (no container, Properties
 * unavailable) do not block — the guard protects the known-dangerous state,
 * it doesn't gamble on unknown ones.
 */
function openSimSpreadsheet_() {
  var targetId = getSimSpreadsheetId_();
  var container = null;
  try { container = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { container = null; }
  if (container && container.getId && container.getId() !== targetId) {
    var allow = null;
    try { allow = PropertiesService.getScriptProperties().getProperty('ALLOW_CROSS_TARGET'); } catch (e2) {
      allow = '1';
      // infrastructure.22: the guard stood down here silently (unknown state does not block) — say so. Fallback unchanged.
      if (typeof Logger !== 'undefined') Logger.log('AIM-GUARD: openSimSpreadsheet_ could not read ALLOW_CROSS_TARGET (' + (e2 && e2.message) + ') — not blocking; bound to ' + container.getId() + ', aimed at ' + targetId);
    }
    if (allow !== '1') {
      throw new Error('AIM-GUARD: this script is bound to sheet ' + container.getId() +
        ' but is aimed at ' + targetId + '. Nothing was written. If this is a sandbox copy, ' +
        'set Script Property SIM_SSID to THIS sheet\'s id. For a deliberate cross-sheet run, ' +
        'set ALLOW_CROSS_TARGET=1.');
    }
  }
  return SpreadsheetApp.openById(targetId);
}
