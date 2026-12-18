/**
 * ============================================================================
 * compressLifeHistory.js v2.0 — citizen dial engine (engine.31 Phase 2, S253)
 * ============================================================================
 *
 * Scans LifeHistory and ACCRETES it into a per-citizen 7-dial trait profile.
 * TraitProfile is now the DERIVED readable face; the machine state (base+streak)
 * lives in the DialState column.
 *
 * v2.0 — STATEFUL inversion (the spine): the old behavior recomputed TraitProfile
 * from scratch every run (erase-and-rebuild — identity wiped each cycle). v2.0
 * never erases. It folds events LEAVING the raw-20 window into permanent `base`
 * dials (fold-on-trim — each event folded exactly once by construction, no
 * watermark / no double-count), runs the harden-on-streak mechanic, and derives
 * the readable face (Archetype + dials + Conduct seam) from `base`. Crime =
 * erosion of the integrity dial. Dial logic lives in citizenMemory.js +
 * citizenDialMap.js (globals in Apps Script; injected by the Node test).
 * REQUIRES a DialState column — inert no-op without it (never wipes; the column
 * is added at deploy alongside Phase 3 back-dating, which seeds `base` for all).
 * The v1.x trait-axis machinery below (TAG_TRAIT_MAP/computeProfile_/ARCHETYPES/
 * assignArchetype_/getModifiers_/extractMotifs_) is now DEAD — retained for a
 * separate measure-twiced cleanup commit, not wired into the v2.0 path.
 *
 * Scans LifeHistory and compresses accumulated events into a personality profile
 * stored in TraitProfile (or OriginVault fallback).
 *
 * v1.4 Upgrades (additive, ES5 safe):
 * - CivicRole space bug fix: 'Civic Role' (with space) added alongside 'CivicRole'
 * - 7 milestone tags: Graduation, Wedding, Birth, Promotion, Retirement, Health, Divorce
 * - 2 named-citizen tags: Lifestyle, Reputation
 * - 1 cultural tag: Cultural (written by 3 engines)
 * - 7 Education/Household subtags matching Career subtag pattern
 * - 12 dead mappings removed (source:*, relationship:*, arc:generic, qol:low/high)
 * - Compression frequency reduced 10→5 cycles (aligns with KEEP_RAW_ENTRIES window)
 *
 * v1.3 Upgrades (additive, ES5 safe):
 * - LifeHistory alignment: 14 missing tags added to TAG_TRAIT_MAP
 * - PostCareer cluster (10 variants) for retirement personality
 * - CivicRole + Civic Perception for civic service visibility
 * - GAME-Micro for sports integration, Quoted for journalist observations
 *
 * v1.2 Upgrades (additive, ES5 safe):
 * - Career Engine integration: TAG_TRAIT_MAP includes Career tags
 * - CareerState lines protected from trim (persist across compression)
 *
 * v1.1 Upgrades (additive, ES5 safe):
 * - Robust parsing (timestamps optional; supports [Tag] without timestamp)
 * - Detects and respects existing [Compressed: ...] blocks
 * - Optional time-aware decay via cycle timestamps (Basis:cycle) when present
 * - Adds metadata tokens: V, Basis, Hash (no schema changes)
 * - Motif extraction safer + slightly smarter
 * - Profile formatting more consistent, still pipe-delimited
 *
 * v1.0 Features (retained):
 * - Tag counting with 0.95 decay
 * - 7 archetypes: Connector, Watcher, Striver, Anchor, Catalyst, Caretaker, Drifter
 * - 5 trait axes: social, reflective, driven, grounded, volatile
 * - History trimming (keeps last 20 entries)
 *
 * Output example:
 * Archetype:Watcher|Mods:curious,steady|reflective:0.73|social:0.45|TopTags:Neighborhood,Weather,Arc|Motifs:coffee,gallery|Entries:47|Basis:entries|V:1.1|Hash:8f2c1a|Updated:c47
 *
 * @version 3.0
 * @phase utilities
 * ============================================================================
 */

// ============================================================================
// CONSTANTS
// ============================================================================

var COMPRESS_VERSION = '3.0'; // engine.177 (S438): watermark fold every cycle, mood persisted + settled

// Decay per unit (entry or cycle depending on basis)
var TAG_DECAY_RATE = 0.95;

// Keep last N raw entries in LifeHistory
var KEEP_RAW_ENTRIES = 20;

// Minimum cycles between compression runs per citizen
var MIN_CYCLES_BETWEEN_COMPRESS = 5;

// engine.94 Task 3 — grief calibration is required World_Config state, not
// deploy-time code tuning (ADR-0015). Structural rules stay in code; these six
// values are loaded once per Cycle into ctx.config by loadConfig_. Every caller
// uses this one validator so Phase 4 duration and Phase 5 consumption cannot
// drift. Missing/malformed keys fail loud; there are deliberately no defaults.
function griefConfigNumber_(ctx, key, min, max, integerOnly) {
  var raw = ctx && ctx.config ? ctx.config[key] : undefined;
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean') {
    throw new Error('engine.94 grief config missing World_Config.' + key);
  }
  var n = Number(raw);
  if (!isFinite(n) || n < min || n > max || (integerOnly && Math.floor(n) !== n)) {
    throw new Error('engine.94 grief config invalid World_Config.' + key + ': ' + String(raw));
  }
  return n;
}

function getGriefConfig_(ctx) {
  if (ctx && ctx._griefConfig) return ctx._griefConfig;
  var cfg = {
    durationCycles: griefConfigNumber_(ctx, 'griefDurationCycles', 1, 52, true),
    holidayDurationCycles: griefConfigNumber_(ctx, 'griefHolidayDurationCycles', 1, 52, true),
    participationMultiplier: griefConfigNumber_(ctx, 'griefParticipationMultiplier', 0, 2, false),
    publicActivityMultiplier: griefConfigNumber_(ctx, 'griefPublicActivityMultiplier', 0, 2, false),
    supportMultiplier: griefConfigNumber_(ctx, 'griefSupportMultiplier', 0, 2, false),
    responseChance: griefConfigNumber_(ctx, 'griefResponseChance', 0, 1, false)
  };
  if (ctx) ctx._griefConfig = cfg;
  return cfg;
}

// --- Reflection write-back drain (citizen-loop research.14, S269) ---------------
// Wake reflections land a frozen dual tag in Reflection_Intake; the drain (composed
// INTO this compressor's per-row RMW — NOT a Phase-9 sibling, which would re-read
// pre-Phase-10 DialState and clobber the objective fold) accretes a small bounded
// fraction of the composed dual-tag deltas DIRECTLY into base (mood evaporates each
// compress; base is the only durable axis). REFLECTION_MULT discounts a subjective
// reflection below an objective event; REFLECTION_ACCRETION_FRAC sets how much of that
// reaches durable base per wake. Net per-dial base move = mapDelta x MULT x FRAC.
// Both are TUNABLE against the population composure distribution (S262 baseline:
// 0 volatile / 86% neutral / positive-skew) — a lone reflection must be a fraction of a
// band; a sustained run over N wakes a band move. Calibrate at smoke, not from theory.
var REFLECTION_INTAKE_TAB = 'Reflection_Intake';
var REFLECTION_MULT = 0.45;
var REFLECTION_ACCRETION_FRAC = 0.5;
// Reflection_Intake column layout (1-based): A ts | B popId | C cycle | D wake |
// E event | F snippet | G applied | H affect | I bondTarget | J tension | K resolves.
// A-H: citizen-wake.js writer, S262. I-K: engine.101 bond write-back (additive —
// rows predating it read as ''). Writers: citizen-wake.js, citizen-exchange.js.
// L: engine.286 N31 the stated aim (one closed word; maneuverEngine.js reads it). The live
// header stops at H; I-L are written headerless and a row may be shorter than L.
var RI_COL_POPID = 2, RI_COL_EVENT = 5, RI_COL_SNIPPET = 6, RI_COL_APPLIED = 7, RI_COL_AFFECT = 8;
var RI_COL_BOND_TARGET = 9, RI_COL_TENSION = 10, RI_COL_RESOLVES = 11, RI_COL_AIM = 12;

// engine.101 bond write-back (research 2026-08-03 §Addendum 2 — "tension/resolves
// are relationship signals"): a reflection naming a bonded citizen (intake col I)
// nudges that bond's Intensity by interaction outcome. v1 signal = affect valence
// ONLY; cols J/K persist tension/resolves for audit and future consumers but are
// deliberately NOT consumed for intensity yet. The nudge mutates the IN-MEMORY
// ctx.summary.relationshipBonds entries — Phase 10 full-replaces Relationship_Bonds
// from that array AFTER Phase 9, so a queued cell intent would be overwritten.
// Same gate, same applied='yes' audit as the dial drain above.
var BOND_NUDGE = 0.25;             // per named-reflection nudge, signed by valence
var BOND_NUDGE_CYCLE_CAP = 0.5;    // max |total| per bond pair per cycle (both directions)
var BOND_INTENSITY_MIN = 0, BOND_INTENSITY_MAX = 10;
var AFFECT_VALENCE = {             // the closed affect vocab (reflectionClassifier): 10 moods + flat
  frustrated: -1, irritable: -1, anxious: -1, angry: -1, resentful: -1,
  excited: 1, energized: 1, content: 1, calm: 1,
  flat: 0,                         // engine.347: no feeling shown — the named bond is not nudged
  sad: 0                           // engine.347 Task 13: sorrow over someone is not a cooler bond — not nudged
};

// Default decay basis
var DEFAULT_DECAY_BASIS = 'entries';

// Stopwords for motif extraction
var MOTIF_STOPWORDS = {
  'the': true, 'and': true, 'with': true, 'from': true, 'into': true,
  'again': true, 'today': true, 'tonight': true, 'around': true, 'near': true
};

// Tag → Trait axis mappings
var TAG_TRAIT_MAP = {
  // Relationship-oriented
  'Relationship': { social: 0.8, reflective: 0.2 },
  'Alliance': { social: 0.8, driven: 0.3 },
  'Rivalry': { volatile: 0.6, driven: 0.4 },
  'Mentorship': { social: 0.5, reflective: 0.5 },

  // Community/Neighborhood
  'Neighborhood': { grounded: 0.7, social: 0.3 },
  'Community': { social: 0.7, grounded: 0.4 },

  // Reflective/Internal
  'Daily': { grounded: 0.5, reflective: 0.3 },
  'Background': { grounded: 0.4, reflective: 0.2 },
  'Household': { grounded: 0.6, social: 0.2 },
  'Education': { reflective: 0.7, driven: 0.4 },

  // Work/Achievement
  'Work': { driven: 0.8, grounded: 0.3 },
  'Arc': { driven: 0.5, volatile: 0.3 },

  // External/Reactive
  'Weather': { reflective: 0.4, grounded: 0.3 },
  'Media': { reflective: 0.5, volatile: 0.2 },

  // Calendar/Cultural
  'Holiday': { social: 0.5, grounded: 0.4 },
  'FirstFriday': { social: 0.6, reflective: 0.3 },
  'CreationDay': { grounded: 0.7, reflective: 0.3 },
  'Sports': { social: 0.5, volatile: 0.3 },

  // QoL
  'QoL': { grounded: 0.4, volatile: 0.3 },

  // Continuity
  'Continuity': { driven: 0.4, reflective: 0.3 },

  // Career (v1.2: Career Engine integration)
  'Career': { driven: 0.6, grounded: 0.3 },
  'Career-Transition': { volatile: 0.5, driven: 0.4 },
  'Career-Training': { driven: 0.5, reflective: 0.3 },
  'Career-FirstFriday': { social: 0.4, reflective: 0.3 },
  'Career-CreationDay': { grounded: 0.5, reflective: 0.4 },
  'Career-Holiday': { social: 0.4, grounded: 0.3 },

  // PostCareer / Retirement Lifestyle (v1.3)
  'PostCareer': { reflective: 0.5, grounded: 0.4 },
  'PostCareer-FirstFriday': { social: 0.6, reflective: 0.3 },
  'PostCareer-CreationDay': { grounded: 0.7, reflective: 0.3 },
  'PostCareer-Holiday': { social: 0.5, grounded: 0.4 },
  'PostCareer-Sports': { social: 0.5, volatile: 0.3 },
  'PostCareer-Travel': { reflective: 0.6, driven: 0.2 },
  'PostCareer-Fundraiser': { social: 0.7, driven: 0.4 },
  'PostCareer-Community': { social: 0.7, grounded: 0.4 },
  'PostCareer-Influence': { driven: 0.6, social: 0.3 },
  'PostCareer-Wellness': { grounded: 0.6, reflective: 0.4 },

  // Civic & Public Role (v1.3 + v1.4 space bug fix)
  'CivicRole': { driven: 0.6, social: 0.5 },
  'Civic Role': { driven: 0.6, social: 0.5 },
  'Civic Perception': { social: 0.6, reflective: 0.3 },

  // Media & Sports Integration (v1.3)
  'GAME-Micro': { social: 0.4, volatile: 0.3 },
  'Quoted': { reflective: 0.7, grounded: 0.3 },

  // Milestone Events (v1.4: from generationalEventsEngine.js)
  'Graduation': { driven: 0.7, reflective: 0.4 },
  'Wedding': { social: 0.8, grounded: 0.5 },
  'Birth': { grounded: 0.7, social: 0.5 },
  'Promotion': { driven: 0.8, grounded: 0.3 },
  'Retirement': { reflective: 0.6, grounded: 0.5 },
  'Health': { grounded: 0.4, volatile: 0.4 },
  'Care-Visit': { grounded: 0.4, volatile: 0.4 },   // engine.404: a small visit to care reads as the everyday health line does
  'Crime-Hurt': { grounded: 0.4, volatile: 0.4 },   // engine.398: hurt in a crime, seen at a clinic, home the same week — as Care-Visit (v1.x map; the v2.0 fold reads DIAL_MAP)
  'Divorce': { volatile: 0.6, reflective: 0.4 },

  // Named-Citizen Tags (v1.4; source generateNamedCitizensEvents.js DELETED
  // engine.38 — now emitted by generateCitizensEvents_ via source:fame ->
  // Reputation and nbhd-state -> Lifestyle/Community routing)
  'Lifestyle': { grounded: 0.5, social: 0.4 },
  'Reputation': { social: 0.5, driven: 0.4 },

  // Cultural Events (v1.4: written by 3 engines)
  'Cultural': { reflective: 0.5, social: 0.4 },

  // Education Subtags (v1.4: matching Career subtag pattern)
  'Education-FirstFriday': { social: 0.5, reflective: 0.3 },
  'Education-CreationDay': { grounded: 0.5, reflective: 0.4 },
  'Education-Holiday': { social: 0.4, reflective: 0.3 },
  'Education-Cultural': { reflective: 0.6, social: 0.3 },

  // Household Subtags (v1.4: matching Career subtag pattern)
  'Household-FirstFriday': { social: 0.5, grounded: 0.3 },
  'Household-CreationDay': { grounded: 0.6, social: 0.3 },
  'Household-Holiday': { social: 0.5, grounded: 0.4 },

  // Previous Evening carry-forward (v1.5: citizens reacting to last night's city)
  'PrevEvening': { social: 0.4, grounded: 0.3 }
};

// Archetypes
var ARCHETYPES = {
  'Connector': { social: 0.7, grounded: 0.4 },
  'Watcher': { reflective: 0.7, grounded: 0.3 },
  'Striver': { driven: 0.7, volatile: 0.3 },
  'Anchor': { grounded: 0.8, social: 0.3 },
  'Catalyst': { volatile: 0.6, social: 0.4 },
  'Caretaker': { social: 0.5, grounded: 0.5, reflective: 0.3 },
  'Drifter': { reflective: 0.4, volatile: 0.4 }
};

// Modifiers
var TRAIT_MODIFIERS = {
  social: ['warm', 'outgoing', 'connected'],
  reflective: ['thoughtful', 'observant', 'curious'],
  driven: ['ambitious', 'focused', 'determined'],
  grounded: ['steady', 'reliable', 'rooted'],
  volatile: ['restless', 'reactive', 'intense']
};

// ============================================================================
// MAIN FUNCTION
// ============================================================================

// engine.349 — the dial speed keys, read once a Cycle. ensureEngine349Config_ seeds and validates
// them before the Cycle; a value that is still unusable here is logged to Engine_Errors and the
// seed value is used — never a throw, which safePhaseCall_ would swallow while the Cycle commits
// with the whole dial fold skipped (the integrityWearRate pattern below). Absent keys (a harness
// with no config) = the seed values, quietly, so every pre-349 test folds as it did.
var DIAL_TUNING_KEYS = [
  // [World_Config key, field, seed, min, max]
  ['dialLineScale', 'lineScale', 1, 0, 10],
  ['dialDirectShare', 'directShare', 0, 0, 1],
  ['dialMoodFade', 'moodFade', 0.8, 0, 0.99],
  ['dialHardenShare', 'hardenShare', 0.4, 0, 1],
  ['dialReflectionShare', 'reflectionShare', REFLECTION_MULT * REFLECTION_ACCRETION_FRAC, 0, 2]
];
function readDialTuning_(ctx) {
  var out = {};
  for (var i = 0; i < DIAL_TUNING_KEYS.length; i++) {
    var spec = DIAL_TUNING_KEYS[i];
    var raw = ctx && ctx.config ? ctx.config[spec[0]] : undefined;
    out[spec[1]] = spec[2];
    if (raw === undefined) continue;
    var n = (raw === '' || raw === null || typeof raw === 'boolean') ? NaN : Number(raw);
    if (isFinite(n) && n >= spec[3] && n <= spec[4]) { out[spec[1]] = n; continue; }
    var tuneErr = new Error('engine.349: World_Config ' + spec[0] + ' not usable (' + String(raw) + ') — using ' + spec[2] + ' this Cycle');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-DialTuning', tuneErr);
    Logger.log(tuneErr.message);
  }
  return out;
}

// engine.349 — Dial_Moves (this Cycle's movers, the tab replaced each Cycle) and Dial_Pulse (one kept
// row a Cycle). A move is measured on the permanent dial (base), against the copy of DialState taken
// when the ledger opened (ctx.dialOpen, initSimulationLedger_), so whatever moved a citizen anywhere
// in the Cycle is in the row. "Why" splits it by what the fold itself did (lines, voice = reflections,
// wear, the first-fold fandom start); what is left over happened before Phase 9 (a chaos break).
var DIAL_MOVES_TAB = 'Dial_Moves';
var DIAL_PULSE_TAB = 'Dial_Pulse';
var DIAL_MOVE_MIN = 0.05;
var DIAL_MOVES_HEADERS = ['Cycle', 'POPID', 'Name', 'Dial', 'From', 'To', 'Change', 'BandFrom', 'BandTo', 'Felt', 'Why'];
function dialPulseHeaders_() {
  var h = ['Cycle', 'Citizens', 'Moved', 'CrossedBand', 'AllMiddle', 'AnyLow', 'AnyHigh'];
  for (var i = 0; i < DIALS.length; i++) { h.push(DIALS[i] + 'Up'); h.push(DIALS[i] + 'Down'); }
  h.push('LinesFolded'); h.push('Reflections'); h.push('Worn'); h.push('Regained');
  return h;
}
function copyDialBase_(base) {
  var o = {};
  for (var i = 0; i < DIALS.length; i++) o[DIALS[i]] = (base && base[DIALS[i]] != null) ? Number(base[DIALS[i]]) : MIDPOINT;
  return o;
}
// every dial present on a base is a finite number (an absent dial reads 50, as everywhere else)
function dialBaseReadable_(base) {
  for (var i = 0; i < DIALS.length; i++) {
    var v = base[DIALS[i]];
    if (v != null && !isFinite(Number(v))) return false;
  }
  return true;
}
// what one step of the fold did to base, added under `label` in this citizen's tally
function noteDialStep_(tally, label, before, base) {
  for (var i = 0; i < DIALS.length; i++) {
    var d = DIALS[i], delta = base[d] - before[d];
    if (!delta) continue;
    if (!tally[d]) tally[d] = {};
    tally[d][label] = (tally[d][label] || 0) + delta;
    before[d] = base[d];
  }
}
// engine.413: the fold step of a child who carried the household's week — each dial's base move split between
// `household` (the carried share of the raw push) and `lines` (the child's own lines)
function noteCarrySplit413_(tally, before, base, share) {
  for (var i = 0; i < DIALS.length; i++) {
    var d = DIALS[i], delta = base[d] - before[d];
    if (!delta) continue;
    if (!tally[d]) tally[d] = {};
    var hPart = delta * (share[d] || 0), lPart = delta - hPart;
    if (hPart) tally[d].household = (tally[d].household || 0) + hPart;
    if (lPart) tally[d].lines = (tally[d].lines || 0) + lPart;
    before[d] = base[d];
  }
}
function signed2_(n) { var v = Math.round(n * 100) / 100; return (v > 0 ? '+' : '') + v; }
// rows = ledger rows after the fold; tallies = {POPID: {dial: {label: delta}}}; kinds = {POPID: {dial: {kind: 1}}}
function buildDialMoves_(ctx, rows, idxs, cycle, tallies, kinds, counts) {
  var moveRows = [], moved = 0, crossed = 0, allMiddle = 0, anyLow = 0, anyHigh = 0, citizens = 0, unreadable = 0;
  var up = {}, down = {};
  for (var r = 0; r < rows.length; r++) {
    var pop = String(rows[r][idxs.iPopID] || '').trim().toUpperCase();
    if (!pop || !rows[r][idxs.iDialState]) continue;
    var nowDs = parseDialState_(String(rows[r][idxs.iDialState]));
    if (!nowDs || !nowDs.base) continue;
    citizens++;
    var hadOpen = ctx.dialOpen.hasOwnProperty(pop) && ctx.dialOpen[pop];
    var openDs = hadOpen ? parseDialState_(ctx.dialOpen[pop]) : null;
    // a cell that opened unreadable, or a dial that is not a number on either side, cannot be measured:
    // counted, never written as a move from 50 or as NaN
    if ((hadOpen && (!openDs || !openDs.base)) || !dialBaseReadable_(nowDs.base) || (openDs && openDs.base && !dialBaseReadable_(openDs.base))) { unreadable++; continue; }
    var from = copyDialBase_(openDs && openDs.base), to = copyDialBase_(nowDs.base);
    var any = false, anyCross = false, mid = true, low = false, high = false;
    // the ledger's Name cell is blank on most rows; First + Last is the name everyone else reads
    var moveName = idxs.iName >= 0 ? String(rows[r][idxs.iName] || '').trim() : '';
    if (!moveName) moveName = ((idxs.iFirst >= 0 ? String(rows[r][idxs.iFirst] || '') : '') + ' ' + (idxs.iLast >= 0 ? String(rows[r][idxs.iLast] || '') : '')).trim();
    for (var i = 0; i < DIALS.length; i++) {
      var d = DIALS[i], bTo = bandIndex_(to[d]) - 2;
      if (bTo < 0) low = true;
      if (bTo > 0) high = true;
      if (d !== 'fandom' && bTo !== 0) mid = false;
      var change = to[d] - from[d];
      if (Math.abs(change) < DIAL_MOVE_MIN) continue;
      any = true;
      if (change > 0) up[d] = (up[d] || 0) + 1; else down[d] = (down[d] || 0) + 1;
      var bFrom = bandIndex_(from[d]) - 2;
      if (bFrom !== bTo) anyCross = true;
      var parts = [], seen = 0, t = (tallies[pop] && tallies[pop][d]) || {};
      for (var label in t) {
        if (!t.hasOwnProperty(label) || Math.abs(t[label]) < 0.005) continue;
        seen += t[label];
        var part = label + ' ' + signed2_(t[label]);
        if (label === 'lines' && kinds[pop] && kinds[pop][d]) {
          var ks = [];
          for (var kn in kinds[pop][d]) { if (kinds[pop][d].hasOwnProperty(kn) && ks.length < 3) ks.push(kn); }
          if (ks.length) part += ' (' + ks.join(', ') + ')';
        }
        parts.push(part);
      }
      if (!hadOpen) parts.push('new this Cycle');
      else if (Math.abs(change - seen) >= DIAL_MOVE_MIN) parts.push('earlier in the Cycle ' + signed2_(change - seen));
      var mood = (nowDs.mood && nowDs.mood[d] != null) ? Number(nowDs.mood[d]) : 0;
      moveRows.push([cycle, pop, moveName, d,
        round1_(from[d]), round1_(to[d]), Math.round(change * 100) / 100, bFrom, bTo,
        round1_(clamp100_(to[d] + mood)), parts.join('; ')]);
    }
    if (any) moved++;
    if (anyCross) crossed++;
    if (mid) allMiddle++;
    if (low) anyLow++;
    if (high) anyHigh++;
  }
  var pulse = [cycle, citizens, moved, crossed, allMiddle, anyLow, anyHigh];
  for (var p = 0; p < DIALS.length; p++) { pulse.push(up[DIALS[p]] || 0); pulse.push(down[DIALS[p]] || 0); }
  pulse.push(counts.linesFolded || 0); pulse.push(counts.reflections || 0); pulse.push(counts.worn || 0); pulse.push(counts.regained || 0);
  return { moveRows: moveRows, pulse: pulse, citizens: citizens, moved: moved, crossed: crossed, allMiddle: allMiddle, anyLow: anyLow, anyHigh: anyHigh, unreadable: unreadable };
}

// Read unprocessed (applied != 'yes') Reflection_Intake rows, grouped by popId.
// Apps-Script-only sheet read (ctx.ss). Returns {} when ss/tab is absent (Node tests,
// fresh spreadsheet) so the objective compress path is byte-identical without reflections.
// NOTE: reads the full tab each cycle; the unprocessed set is small (~1k rows/yr at 3
// wakes/day) — a periodic prune of applied='yes' rows is a future hygiene item.
function readPendingReflections_(ctx) {
  var out = {};
  if (!ctx || !ctx.ss || typeof ctx.ss.getSheetByName !== 'function') return out;
  var sh = ctx.ss.getSheetByName(REFLECTION_INTAKE_TAB);
  if (!sh) return out;
  var values = sh.getDataRange().getValues();
  for (var r = 1; r < values.length; r++) {           // row 0 = header
    var vrow = values[r];
    var popId = vrow[RI_COL_POPID - 1];
    if (!popId) continue;
    if (String(vrow[RI_COL_APPLIED - 1] || '').toLowerCase() === 'yes') continue;
    var event = vrow[RI_COL_EVENT - 1];
    var affect = vrow[RI_COL_AFFECT - 1];
    if (!event && !affect) continue;                   // nothing composable
    if (!out[popId]) out[popId] = [];
    out[popId].push({
      rowNum: r + 1,                                   // 1-based sheet row
      event: event,
      affect: affect,
      text: vrow[RI_COL_SNIPPET - 1] || '',
      bondTarget: String(vrow[RI_COL_BOND_TARGET - 1] || '').trim().toUpperCase(), // engine.101
      tension: vrow[RI_COL_TENSION - 1] || '',         // engine.101 (audit/future; not consumed v1)
      resolves: vrow[RI_COL_RESOLVES - 1] || ''        // engine.101 (audit/future; not consumed v1)
    });
    // engine.286 N31: the stated aim (col L), only when the row carries a word other than NONE
    var aimW = (vrow.length >= RI_COL_AIM && typeof maneuverAimWord_ === 'function') ? maneuverAimWord_(vrow[RI_COL_AIM - 1]) : '';
    if (aimW && aimW !== 'NONE') {
      var pend = out[popId][out[popId].length - 1];
      pend.aim = aimW;
      pend.aimPerson = pend.bondTarget;
    }
  }
  return out;
}

// engine.101 — find the active bond for an unordered POPID pair and apply a
// capped, signed intensity nudge IN MEMORY (Phase-10 replace persists it).
// `totals` ({pairKey: signedTotal}) enforces BOND_NUDGE_CYCLE_CAP across both
// directions (A names B and B names A in the same cycle). Misses (pair unknown,
// severed between wake and drain) are a stat, never a throw.
// Returns 'nudged' | 'capped' | 'missed'.
function nudgeBondIntensity_(bonds, totals, fromPop, toPop, delta, cycle) {
  var a = String(fromPop || '').trim().toUpperCase();
  var b = String(toPop || '').trim().toUpperCase();
  if (!a || !b || a === b || !delta) return 'missed';
  var key = a < b ? a + '|' + b : b + '|' + a;
  for (var i = 0; i < bonds.length; i++) {
    var bond = bonds[i];
    if (!bond) continue;
    var ba = String(bond.citizenA || '').trim().toUpperCase();
    var bb = String(bond.citizenB || '').trim().toUpperCase();
    if (!((ba === a && bb === b) || (ba === b && bb === a))) continue;
    // engine.397: a status the engine does not tick (anything but active / dormant) takes no nudge. A
    // dormant bond does: a warm thought is how it climbs back to 3, where updateExistingBonds_ wakes it.
    var st397 = String(bond.status || 'active').trim().toLowerCase();
    if (st397 !== 'active' && st397 !== 'dormant') return 'missed';
    // engine.397 (builder 2026-12-10: "Anger heats, calm cools"): on a feud the number is heat, not
    // closeness — an angry thought raises it, a calm one lowers it. Before, anger cooled a rivalry.
    var ty397 = String(bond.bondType || '').trim().toLowerCase();
    if (ty397 === 'rivalry' || ty397 === 'tension' || ty397 === 'sports_rival') delta = -delta;
    var used = totals[key] || 0;
    var room = BOND_NUDGE_CYCLE_CAP - Math.abs(used);
    if (room <= 0) return 'capped';
    var applied = Math.abs(delta) > room ? (delta < 0 ? -room : room) : delta;
    var cur = Number(bond.intensity);
    if (!isFinite(cur)) cur = 5;
    bond.intensity = Math.max(BOND_INTENSITY_MIN, Math.min(BOND_INTENSITY_MAX, Math.round((cur + applied) * 100) / 100));
    // engine.397: no lastUpdate stamp. A stamp appends a Relationship_Bond_Ledger row at Phase10-Bonds
    // (saveV3BondsToLedger_), and a quarter-point is under the 2.0 the bond engine logs (v2.7).
    totals[key] = used + applied;
    return 'nudged';
  }
  return 'missed';
}

function compressLifeHistory_(ctx, options) {
  // DRY-RUN FIX: Skip direct sheet writes in dry-run mode
  var isDryRun = ctx.mode && ctx.mode.dryRun;
  if (isDryRun) {
    Logger.log('compressLifeHistory_: Skipping (dry-run mode)');
    return;
  }

  options = options || {};
  var trimHistory = options.trimHistory !== false;
  var forceAll = options.forceAll || false;

  // Phase 42 §5.6 (A3): SL read/mutate via shared ctx.ledger; commit at Phase 10.
  // Phase 9 — runs after all phase05 mutations; reads + writes route through
  // ctx.ledger. Phase 10 commit captures compress's mutations along with
  // every other writer's.
  if (!ctx.ledger) {
    throw new Error('compressLifeHistory_: ctx.ledger not initialized');
  }
  var S = ctx.summary || {};
  var cycle = S.absoluteCycle || S.cycleId || 0;

  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  if (!rows.length) return;

  function idx(n) { return header.indexOf(n); }

  var iPopID = idx('POPID');
  var iLifeHistory = idx('LifeHistory');
  var iTraitProfile = idx('TraitProfile');
  if (iTraitProfile < 0) iTraitProfile = idx('OriginVault');
  var iDialState = idx('DialState');
  var iMemoryRegisters = idx('MemoryRegisters'); // engine.38 B1 (S283) — bias/unlived registers, col AX

  if (iPopID < 0 || iLifeHistory < 0) {
    Logger.log('compressLifeHistory_: Missing required columns');
    return;
  }
  if (iTraitProfile < 0) {
    Logger.log('compressLifeHistory_: No TraitProfile or OriginVault column found');
    return;
  }
  // v2.0 stateful accretion REQUIRES a persistence column. Without it the dial
  // engine cannot carry `base` across runs — re-deriving from neutral every cycle
  // would silently WIPE back-dated identity. Inert no-op until DialState exists
  // (added at deploy alongside Phase 3 back-dating). Fail-safe: never wipe.
  if (iDialState < 0) {
    Logger.log('compressLifeHistory_ v' + COMPRESS_VERSION + ': DialState column absent — inert (no-op) until added (deploy w/ back-dating).');
    return;
  }

  var updated = 0;
  var skipped = 0;

  // Reflection write-back drain (research.14 S269): one cheap read of the intake tab,
  // grouped by popId. {} when ss/tab absent — keeps the objective path byte-identical.
  var pendingByPop = readPendingReflections_(ctx);
  // composer is an Apps Script global; typeof-guard keeps the objective path alive in any
  // harness where the reflection surface isn't loaded (drain simply stays dormant).
  var reflectionDialMap = (typeof nudgesForReflection_ !== 'undefined') ? { nudgesForReflection_: nudgesForReflection_ } : null;
  var reflectionsMoved = 0, reflectionCitizens = 0;
  // engine.349: the speed keys, once. The two the dial logic owns go to citizenMemory.js; the fold
  // keeps lineScale / directShare / reflectionShare. At the seed values every path below is the
  // pre-349 arithmetic.
  var dialTune = readDialTuning_(ctx);
  if (typeof setDialTuning_ === 'function') setDialTuning_({ moodFade: dialTune.moodFade, hardenShare: dialTune.hardenShare });
  else {
    // on Apps Script citizenMemory.js is always loaded; reaching here means the fade and harden keys are not in force
    var tuneMissing = new Error('engine.349: setDialTuning_ not loaded — dialMoodFade / dialHardenShare not applied this Cycle');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-DialTuning', tuneMissing);
    Logger.log(tuneMissing.message);
  }
  var reflectionMult = dialTune.reflectionShare / REFLECTION_ACCRETION_FRAC;
  // engine.349: Dial_Moves bookkeeping — off without the open-of-Cycle copy (a harness that never
  // ran initSimulationLedger_), so the fold itself is unchanged there.
  var movesOn = !!(ctx.dialOpen && typeof ctx.dialOpen === 'object');
  var moveTallies = {}, moveKinds = {};
  // engine.101: per-cycle per-pair nudge totals (cap) + outcome stats.
  var bondNudgeTotals = {};
  var bondsNudged = 0, bondTargetsMissed = 0;

  // engine.38 B1 (S283): bias-intent drain. Phase-5 generators tally drawn
  // opinion events into S.biasIntents {popId: [{t,s,o}]}; the tally is
  // cycle-scoped (dies with ctx.summary), so it drains HERE unconditionally —
  // same shape as the reflection drain: a compress-skipped or cadence-gated
  // citizen must not lose intents. Inert when the MemoryRegisters column is
  // absent (fail-safe, never wipe — the DialState precedent).
  var biasIntentsByPop = (iMemoryRegisters >= 0 && S.biasIntents) ? S.biasIntents : {};
  if (iMemoryRegisters < 0 && S.biasIntents) {
    Logger.log('compressLifeHistory_: MemoryRegisters column absent — bias intents dropped this cycle.');
  }
  var biasApplied = 0, biasCitizens = 0;
  var unlivedApplied = 0; // engine.38 B3 (S283) — branch events captured at fold
  var foldedEntries = 0, settled = 0; // engine.177 — watermark fold + mood settle counts
  var futureStampedEntries = 0, futureWatermarkRows = 0; // engine.197 — clock errors, counted not folded
  var pushesQueued = 0; // engine.180 — resolves that name an action
  var aimDrain = null; // engine.286 N31 — what the drain did with stated aims (created on the first)

  // engine.94 Task 3: Phase-4 grief cascades drain into the same single-writer
  // MemoryRegisters RMW as biases/unlived. Group by normalized survivor POPID;
  // the raw ctx tally dies after this Cycle, so even compress-ineligible rows
  // must drain. A missing carrier is a loud format failure, not a dropped loss.
  var griefByPop = {};
  var rawCascades = Array.isArray(S.pendingCascades) ? S.pendingCascades : [];
  for (var gc = 0; gc < rawCascades.length; gc++) {
    var cascade = rawCascades[gc];
    if (!cascade || cascade.type !== 'grief' || cascade.effect !== 'grief_period') continue;
    var griefPop = String(cascade.citizenId || '').trim().toUpperCase();
    if (!griefPop) throw new Error('engine.94 grief cascade missing citizenId');
    if (!griefByPop[griefPop]) griefByPop[griefPop] = [];
    griefByPop[griefPop].push(cascade);
  }
  if (iMemoryRegisters < 0 && Object.keys(griefByPop).length) {
    throw new Error('compressLifeHistory_: MemoryRegisters column absent — cannot persist grief');
  }
  var griefTargetCount = Object.keys(griefByPop).length;
  if (griefTargetCount) {
    var griefLedgerMatches = {};
    for (var gr = 0; gr < rows.length; gr++) {
      var griefLedgerPop = String(rows[gr][iPopID] || '').trim().toUpperCase();
      if (griefByPop[griefLedgerPop]) griefLedgerMatches[griefLedgerPop] = (griefLedgerMatches[griefLedgerPop] || 0) + 1;
    }
    var griefMatchCount = 0;
    var griefTargets = Object.keys(griefByPop);
    for (var gt = 0; gt < griefTargets.length; gt++) {
      if (griefLedgerMatches[griefTargets[gt]] === 1) griefMatchCount++;
    }
    if (griefMatchCount !== griefTargetCount) {
      throw new Error('compressLifeHistory_: grief survivor missing/duplicate in Simulation_Ledger (' + griefMatchCount + '/' + griefTargetCount + ')');
    }
  }
  var griefApplied = 0, griefCitizens = 0, griefExpired = 0;

  // engine.272: integrity wear dials, read once. ensureEngine272Config_ seeds and validates
  // both keys before the Cycle; a value that is still not a finite number here means no
  // wear this Cycle and an Engine_Errors row — never a throw, which safePhaseCall_ would
  // swallow while the Cycle commits with the whole dial fold skipped. Absent keys (a
  // harness with no config) = off, quietly. Rate 0 = off: no row enters the RMW for wear.
  var wearRate = 0, wearFloor = 0;
  var wearRawRate = ctx.config ? ctx.config.integrityWearRate : undefined;
  var wearRawFloor = ctx.config ? ctx.config.integrityWearFloor : undefined;
  if (wearRawRate !== undefined || wearRawFloor !== undefined) {
    var wearNumRate = (wearRawRate === '' || wearRawRate === null || typeof wearRawRate === 'boolean') ? NaN : Number(wearRawRate);
    var wearNumFloor = (wearRawFloor === '' || wearRawFloor === null || typeof wearRawFloor === 'boolean') ? NaN : Number(wearRawFloor);
    if (isFinite(wearNumRate) && wearNumRate >= 0 && isFinite(wearNumFloor) && wearNumFloor >= 0 && wearNumFloor <= 100) {
      wearRate = wearNumRate; wearFloor = wearNumFloor;
    } else {
      var wearCfgErr = new Error('engine.272: World_Config integrityWearRate/integrityWearFloor not usable (' +
        String(wearRawRate) + ' / ' + String(wearRawFloor) + ') — no integrity wear this Cycle');
      if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-IntegrityWear', wearCfgErr);
      Logger.log(wearCfgErr.message);
    }
  }
  var wearCols = null, wearSimYear = 0, wearSteps = 0, regainSteps = 0;
  if (wearRate > 0) {
    wearCols = { iStatus: idx('Status'), iTier: idx('Tier'), iClock: idx('ClockMode'), iUNI: idx('UNI (y/n)'),
                 iMED: idx('MED (y/n)'), iCIV: idx('CIV (y/n)'), iBirthYear: idx('BirthYear') };
    wearSimYear = simYearOf_(ctx, cycle);
  }

  // engine.208 C8: a citizen the dials have never met (blank DialState: a mint, a birth, an arrival)
  // takes fandom from the household on this fold — families start as fans (builder 2026-10-03).
  // Donors are BASE fans (>= 60), indexed once.
  var fandomIdx = { iSpouse: idx('SpouseId'), iParents: idx('ParentIds'), iChildren: idx('ChildrenIds'), iHousehold: idx('HouseholdId'),
                    iClock: idx('ClockMode'), iEmployer: idx('EmployerBizId'), iRole: idx('RoleType'), iBirthYear: idx('BirthYear') };
  var fandomDonors = buildFandomDonors_(rows, iPopID, iDialState, fandomIdx.iHousehold);
  var fandomSeeded = 0, fandomInheritedFans = 0;
  // engine.351 Task 11: an adult the dials have never met starts from their age, work and household
  var arrivalSimYear = simYearOf_(ctx, cycle), arrivalSeeded = 0;

  // engine.413 Leg 1 Part C (his go 2026-12-18): the household carries the youngest child's dials. Behind
  // householdCarriesChildOn; off (absent or 0) = hh413 stays null and every row folds in order as before.
  // A child = BirthYear and age < 5 (utilities/ownEventsAge.js). Without a BirthYear or a HouseholdId column
  // there is no child and no carry. Under-5 rows are held to a second pass, so every counted member's lines
  // are collected before any child folds, whatever the row order; each row still folds exactly once.
  var hh413 = null;
  if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1) {
    var iBirth413 = idx('BirthYear'), iHH413 = idx('HouseholdId'), iStatus413 = idx('Status');
    if (iBirth413 >= 0 && iHH413 >= 0) {
      hh413 = { iBirth: iBirth413, iHH: iHH413, iStatus: iStatus413, deferred: {}, order: [], withChild: {},
                sum: {}, count: {}, children: 0, carried: 0 };
      for (var cr = 0; cr < rows.length; cr++) {
        if (!rows[cr][iPopID] || !underOwnEventsAge_(rows[cr][iBirth413], arrivalSimYear)) continue;
        hh413.deferred[cr] = true;
        hh413.order.push(cr);
        var crHH = String(rows[cr][iHH413] || '').trim();
        if (crHH) hh413.withChild[crHH] = true;
      }
    }
  }
  function goneStatus413_(row) {
    if (!hh413 || hh413.iStatus < 0) return false;
    var st = String(row[hh413.iStatus] || '').trim().toLowerCase();
    return st === 'deceased' || st === 'inactive' || st === 'traded' || st === 'pending';
  }
  // first pass: a counted member (5+ or no BirthYear, not gone) of a household holding a child adds one to the
  // count and the raw nudges (before lineScale / directShare, fandom left out) of its lines stamped THIS Cycle,
  // plus any earlier line past its own watermark that it folds now (a line stamped after last week's fold;
  // agy 12-18 #2) — the member's week as its own fold sees it. A line stamped past this Cycle is never counted.
  function collect413_(row, entries, memberMark) {
    var hh = String(row[hh413.iHH] || '').trim();
    if (!hh || !hh413.withChild[hh] || goneStatus413_(row)) return;
    hh413.count[hh] = (hh413.count[hh] || 0) + 1;
    var sum = hh413.sum[hh] || (hh413.sum[hh] = {});
    if (!entries || !(cycle > 0)) return;
    for (var ce = 0; ce < entries.length; ce++) {
      var e = entries[ce];
      if (e.tag === 'CareerState' || e.tag === 'HospitalIncomeState') continue;
      if (!(e.cycle === cycle || (e.cycle > memberMark && e.cycle < cycle))) continue;
      var fx = nudgesForEvent_(e.tag, 1, e.text);
      for (var d in fx) {
        if (!fx.hasOwnProperty(d) || !fx[d] || d === 'fandom') continue;
        sum[d] = (sum[d] || 0) + fx[d];
      }
    }
  }
  // second pass: the household's mean per dial, or null (no household, no counted member, a gone child)
  function carryFor413_(row) {
    var hh = String(row[hh413.iHH] || '').trim();
    if (!hh || !hh413.count[hh] || goneStatus413_(row) || !(cycle > 0)) return null;
    var n = hh413.count[hh], sum = hh413.sum[hh] || {}, mean = {};
    var any = false;
    for (var d in sum) { if (sum.hasOwnProperty(d) && sum[d]) { mean[d] = sum[d] / n; any = true; } }
    // a quiet house carries nothing: the child folds as before (settles if a mood is pending) and the row is
    // not rewritten for an empty carry (agy 12-18 #1)
    return any ? { cycle: cycle, fx: mean } : null;
  }

  for (var r = 0; r < rows.length; r++) {
    if (hh413 && hh413.deferred[r]) continue;
    foldRow_(r, null);
  }
  if (hh413) {
    for (var dr = 0; dr < hh413.order.length; dr++) {
      hh413.children++;
      foldRow_(hh413.order[dr], carryFor413_(rows[hh413.order[dr]]));
    }
  }

  // One row: read, settle, fold, write — once. carry (engine.413) is null except for a child in the second pass.
  function foldRow_(r, carry) {
    var row = rows[r];
    var popId = row[iPopID];
    if (!popId) return;

    var lifeHistory = row[iLifeHistory] ? String(row[iLifeHistory]) : '';
    var existingProfile = row[iTraitProfile] ? String(row[iTraitProfile]) : '';
    var existingDialState = row[iDialState] ? String(row[iDialState]) : '';
    var pending = pendingByPop[popId] || [];
    var biasPending = biasIntentsByPop[popId] || [];
    var griefPending = griefByPop[String(popId).trim().toUpperCase()] || [];

    // Active grief needs no Phase-9 rewrite. Only a pending cascade, malformed
    // envelope, or envelope past throughCycle enters maintenance; this keeps an
    // unchanged MemoryRegisters cell and DialState byte-identical between edges.
    var preParsedRegs = null;
    var griefNeedsMaintenance = false;
    if (iMemoryRegisters >= 0 && row[iMemoryRegisters] && String(row[iMemoryRegisters]).indexOf('"grief"') >= 0) {
      preParsedRegs = parseMemoryRegisters_(row[iMemoryRegisters]);
      if (Object.prototype.hasOwnProperty.call(preParsedRegs, 'grief')) {
        var preG = preParsedRegs.grief;
        var preStart = preG && griefCycleNumber_(preG.startCycle);
        var preThrough = preG && griefCycleNumber_(preG.throughCycle);
        griefNeedsMaintenance = !preG || typeof preG !== 'object' || Array.isArray(preG) ||
          preStart === null || preThrough === null || preThrough < preStart || cycle > preThrough;
      }
    }

    // Compress eligibility — gates ONLY the objective fold/face/trim, NOT the reflection
    // drain. A sparsely-active (<3 entries) or cadence-skipped citizen still accretes
    // pending reflections into base, else the sparsest-woken — the ones the loop exists
    // to reach — would never durably register a reflection (S269 finding 2).
    var compressEligible = !!lifeHistory;
    if (compressEligible && !forceAll && existingProfile) {
      // cadence guard: at most once per MIN_CYCLES_BETWEEN_COMPRESS (reads Updated:cN off the face)
      var lastUpdate = parseLastUpdateCycle_(existingProfile);
      if (lastUpdate > 0 && (cycle - lastUpdate) < MIN_CYCLES_BETWEEN_COMPRESS) compressEligible = false;
    }
    var entries = lifeHistory ? parseLifeHistoryEntries_(lifeHistory).entries : null;
    var eventEntries = entries ? entries.filter(function(entry) { return entry.tag !== 'HospitalIncomeState'; }) : [];
    if (compressEligible && eventEntries.length < 3) compressEligible = false;

    // engine.177 (S438): the WATERMARK fold. Every stamped entry (Y<n>C<m> -> entry.cycle)
    // newer than DialState.folded folds THIS cycle, whatever the trim cadence says. The
    // 20-line raw window the wake journal reads is untouched; trim still runs on its
    // own cadence and folds only the LEGACY (unstamped) lines, once, as before.
    // Also: a row carrying residual mood must be settled (decayed) even on a quiet cycle.
    var parsedDial = parseDialState_(existingDialState);
    // engine.208 C8: a BLANK DialState is a citizen the dials have never met (a mint, a birth, an
    // arrival) — seed fandom from the household on this first fold. An existing row without fandom
    // reads 50 and is left byte-identical (grief / wear stability); the one-time seed writes those.
    var fandomSeedDue = !existingDialState;
    var foldedMark = (parsedDial && parsedDial.folded > 0) ? parsedDial.folded : 0;
    // engine.197 (codex dial review 2026-10-17, hunt 1c): a line stamped AFTER the current Cycle is a
    // clock error, never an event — the engine57 spouse migration stamped Y3C29 (= C133) at C101 and
    // the fold advanced 13 watermarks to 133, so every later line was skipped. It does not fold and
    // does not move the watermark; it is counted. A watermark already past the current Cycle is
    // counted too (repair is a separate, reviewed data correction — not done here).
    if (cycle > 0 && foldedMark > cycle) futureWatermarkRows++;
    var newEntries = [];
    if (entries && entries.length) {
      for (var ne = 0; ne < entries.length; ne++) {
        var neC = entries[ne].cycle;
        if (neC != null && cycle > 0 && neC > cycle) { futureStampedEntries++; continue; }
        if (neC != null && neC > 0 && neC > foldedMark && entries[ne].tag !== 'CareerState' && entries[ne].tag !== 'HospitalIncomeState') newEntries.push(entries[ne]); // cycle <= 0 (C0 / C?) = legacy, folds at trim
      }
    }
    var moodPending = false;
    if (parsedDial && parsedDial.mood) {
      // engine.349: any live swing is pending — the settle floor now scales with the room the swing has
      // (citizenMemory.js settleCycle_), so a swing under 0.5 near an edge is still felt and must fade.
      for (var md in parsedDial.mood) { if (parsedDial.mood.hasOwnProperty(md) && (Number(parsedDial.mood[md]) || 0) !== 0) { moodPending = true; break; } }
    }

    // engine.272: a quiet citizen under a standing hardship (or regaining after one) is
    // exactly who the tests above would skip. integrityWearDue_ is null at rate 0, without
    // a parsed base, or when no step would move — those rows stay skipped, bytes untouched.
    var wearMode = (wearRate > 0 && conductCohortRow_(row, wearCols, wearSimYear))
      ? integrityWearDue_(parsedDial, cycle, wearRate, wearFloor) : null;

    // engine.413: the first pass collects before any skip — a quiet member still counts toward the mean.
    // A child's carry is taken once: a watermark already at this Cycle has had its week.
    if (hh413 && !hh413.deferred[r]) collect413_(row, entries, foldedMark);
    if (carry && !(foldedMark < carry.cycle)) carry = null;

    if (!compressEligible && !newEntries.length && !moodPending && !pending.length && !biasPending.length && !griefPending.length && !griefNeedsMaintenance && !wearMode && !fandomSeedDue && !carry) { skipped++; return; }

    // Grief-only maintenance must not even normalize the DialState cell. Existing
    // compressor/reflection/bias paths keep their prior RMW behavior; an envelope
    // insert/expiry by itself is strictly a MemoryRegisters change.
    var dialRmwNeeded = compressEligible || newEntries.length || moodPending || pending.length || biasPending.length || !!wearMode || fandomSeedDue || !!carry;
    var c = dialRmwNeeded ? deserialize_(parsedDial) : null;
    var movePop = String(popId).trim().toUpperCase();
    var stepBase = (movesOn && c) ? copyDialBase_(c.base) : null;
    var stepTally = stepBase ? (moveTallies[movePop] || (moveTallies[movePop] = {})) : null;
    if (c && fandomSeedDue) {
      var arrivalStart = arrivalStartDials_(row, fandomIdx, arrivalSimYear, String(popId).trim().toUpperCase());
      if (arrivalStart) {
        for (var asd in arrivalStart) c.base[asd] = arrivalStart[asd];
        arrivalSeeded++;
        if (stepBase) noteDialStep_(stepTally, 'arrival start', stepBase, c.base);
      }
      var inherited = inheritFandom_(row, String(popId).trim().toUpperCase(), fandomIdx, fandomDonors);
      // athletes start as fans (builder 2026-10-03): a GAME-clock player or staff member of a
      // franchise (sportsStaffTeams_, applyGameNightMoments.js — the one employer table) starts at 65
      var staffTeams = (fandomIdx.iClock >= 0 && String(row[fandomIdx.iClock] || '').toUpperCase() === 'GAME' &&
        typeof sportsStaffTeams_ === 'function')
        ? sportsStaffTeams_(fandomIdx.iEmployer >= 0 ? String(row[fandomIdx.iEmployer] || '').trim() : '', fandomIdx.iRole >= 0 ? row[fandomIdx.iRole] : '')
        : null;
      if (staffTeams && (staffTeams["A's"] || staffTeams.Oaks)) {
        inherited = { v: inherited.v > 65 ? inherited.v : 65,
                      t: (staffTeams["A's"] && staffTeams.Oaks) ? 'both' : (staffTeams.Oaks ? 'oaks' : 'as') };
      }
      c.base.fandom = inherited.v;
      if (inherited.t) { c.fan = inherited.t; fandomInheritedFans++; }
      fandomSeeded++;
      if (stepBase) noteDialStep_(stepTally, 'fandom start', stepBase, c.base);
    }
    if (c && foldedMark) c.folded = foldedMark;

    // engine.42 chaos-trauma (S275): chaos-free time heals. Lazily fade the persisted
    // chaos accumulator (and lift the labeled break) so positive folds + quiet weeks recover
    // a citizen instead of locking trauma — the symmetric counterpart to chaos-cars accrual.
    // Gap-based, so a citizen compressed every few cycles still decays at the right rate.
    if (dialRmwNeeded) decayChaosExposure_(c, cycle);

    // engine.177: the temporary swing fades toward the permanent self once per cycle,
    // BEFORE this cycle's events land (settleCycle_ — MOOD_DECAY 0.8, citizenMemory.js).
    // First production caller; until S438 the fold zeroed mood outright.
    if (dialRmwNeeded) { settleCycle_(c); settled++; }

    // engine.272: one wear (or regain) step, in base, after the settle and before this
    // Cycle's events land on top.
    if (wearMode && applyIntegrityWear_(c, wearMode === 'wear', cycle, wearRate, wearFloor)) {
      if (wearMode === 'wear') wearSteps++; else regainSteps++;
      if (stepBase) noteDialStep_(stepTally, 'wear', stepBase, c.base);
    }

    // engine.38 B1+B3 (S283): ONE parse of the register cell serves both the
    // unlived capture (fold-time, below) and the bias drain; written back only
    // when a fold actually changed it — blank cells stay blank, no churn.
    var regs = (iMemoryRegisters >= 0 && (compressEligible || newEntries.length || biasPending.length || griefPending.length || griefNeedsMaintenance))
      ? (preParsedRegs || parseMemoryRegisters_(row[iMemoryRegisters])) : null;
    var regsDirty = false;

    // engine.177: fold the new stamped entries (oldest first) and move the watermark.
    // engine.38 B3 unlived capture rides THIS walk now (arrival), not the trim.
    if (newEntries.length || carry) {
      // engine.413: a child's carry rides the same call — added to this Cycle's raw net, scaled once,
      // room-scaled by the child's own position, and the watermark moves to this Cycle on a carry-only week
      var wmCaptured = carry
        ? foldNewEntries_(c, newEntries, regs, dialTune, movesOn ? (moveKinds[movePop] || (moveKinds[movePop] = {})) : null, cycle, carry)
        : foldNewEntries_(c, newEntries, regs, dialTune, movesOn ? (moveKinds[movePop] || (moveKinds[movePop] = {})) : null, cycle);
      if (wmCaptured > 0) { unlivedApplied += wmCaptured; regsDirty = true; }
      foldedEntries += newEntries.length;
      if (carry) {
        hh413.carried++;
        if (stepBase) noteCarrySplit413_(stepTally, stepBase, c.base, carry.share || {});
      }
    }

    if (regs && pruneExpiredGrief_(regs, cycle)) {
      griefExpired++;
      regsDirty = true;
    }

    var griefStampDue = false;
    if (griefPending.length && regs) {
      var griefN = foldGriefCascades_(regs, griefPending);
      if (griefN > 0) { griefApplied += griefN; regsDirty = true; }
      // The active envelope expires; this stamp survives for history conditions.
      griefStampDue = griefN > 0;
      griefCitizens++;
    }

    if (compressEligible) {
      // FOLD-ON-TRIM, LEGACY ONLY (engine.177): entries leaving the raw-20 window that
      // carry NO cycle stamp (timestamp-era / bare lines, ~7% of live) fold here, once,
      // exactly as v2.0 did. Stamped entries were already folded by the watermark above
      // and are skipped. Mood is no longer zeroed — it persists and decays (settleCycle_).
      var unlivedCaptured = foldAgedOutEntries_(c, entries, KEEP_RAW_ENTRIES, regs, true);
      if (unlivedCaptured > 0) { unlivedApplied += unlivedCaptured; regsDirty = true; }
    }
    if (stepBase) noteDialStep_(stepTally, 'lines', stepBase, c.base);

    // Accrete pending reflections into base BEFORE deriving the face, so the readable
    // face and DialState agree in-cycle. Mark each drained row applied='yes' via a
    // Phase-10 cell intent — idempotent ACROSS cycles (next cycle skips applied='yes').
    // NOT atomic with the DialState (ledger) write: the two land in separate per-tab
    // executeSheetIntents_ passes, so a mid-Phase-10 crash leaves a bounded sub-point
    // single-dial double-/under-count window — accepted (see header note + plan).
    if (pending.length) {
      reflectionsMoved += accreteReflectionsIntoBase_(c, pending, reflectionDialMap, reflectionMult, REFLECTION_ACCRETION_FRAC);
      reflectionCitizens++;
      if (stepBase) noteDialStep_(stepTally, 'voice', stepBase, c.base);
      for (var p = 0; p < pending.length; p++) {
        queueCellIntent_(ctx, REFLECTION_INTAKE_TAB, pending[p].rowNum, RI_COL_APPLIED, 'yes',
          'reflection-drain accreted (citizen-loop)', 'citizens', 100);
      }
      // engine.180 (S438): a resolve that names an ACTION pushes next cycle's posture one
      // notch — queued on DialState.maneuver.push, applied by Phase5-Maneuver AFTER its own
      // recompute and never over a cause-held retreat (the clamp lives there). One cycle.
      for (var pr = 0; pr < pending.length; pr++) {
        var pd = pushFromResolves_(pending[pr].resolves);
        if (!pd) continue;
        c.maneuver = c.maneuver || {};
        c.maneuver.push = { d: pd, u: cycle + 1 };
        pushesQueued++;
        break; // one push per citizen per drain
      }
      // engine.286 N31: the stated aim of a row Phase5-Maneuver did not see (a wake landing
      // mid-fire), or the same row again — kept as Phase 5 took it. maneuverEngine.js holds the rule.
      if (typeof maneuverStoreAimAtDrain_ === 'function') {
        var aimDid = maneuverStoreAimAtDrain_(ctx, header, row, c, pending);
        if (aimDid) { aimDrain = aimDrain || {}; aimDrain[aimDid] = (aimDrain[aimDid] || 0) + 1; }
      }
      // engine.101 bond write-back: same drain, same gate. Nudge the named bond's
      // intensity IN MEMORY — Phase 10 full-replaces Relationship_Bonds from
      // ctx.summary.relationshipBonds, so only an in-memory mutation survives.
      if (Array.isArray(S.relationshipBonds)) {
        for (var bn = 0; bn < pending.length; bn++) {
          var btRow = pending[bn];
          if (!btRow.bondTarget) continue;
          var valence = AFFECT_VALENCE[String(btRow.affect || '').toLowerCase()] || 0;
          if (!valence) continue;
          var nRes = nudgeBondIntensity_(S.relationshipBonds, bondNudgeTotals, popId, btRow.bondTarget, valence * BOND_NUDGE, cycle);
          if (nRes === 'nudged') bondsNudged++;
          else if (nRes === 'missed') bondTargetsMissed++;
        }
      }
    }

    // engine.38 B1 (S283): fold this citizen's bias intents into the register.
    // Sentiment lives in MemoryRegisters.biases ONLY — it never touches `c`
    // (dials): opinion is not identity. Fold-once by construction: the tally
    // is drained exactly once per cycle and dies with ctx.summary.
    if (biasPending.length && regs) {
      var biasN = foldBiasIntents_(regs, biasPending, cycle);
      if (biasN > 0) { biasApplied += biasN; regsDirty = true; }
      biasCitizens++;
    }

    if (regsDirty) row[iMemoryRegisters] = JSON.stringify(regs);

    if (compressEligible) {
      // derive the readable face from BASE (stable identity, no run-to-run flicker)
      row[iTraitProfile] = formatDialFace_(c, eventEntries, cycle);
      if (trimHistory && eventEntries.length > KEEP_RAW_ENTRIES) {
        row[iLifeHistory] = trimLifeHistory_(entries, KEEP_RAW_ENTRIES, dialFaceShim_(c), cycle);
      }
    }

    if (dialRmwNeeded) row[iDialState] = serializeDialState_(c);
    if (griefStampDue) {
      // Grief-only maintenance keeps the rest of DialState, including unknown
      // additive fields, without normalizing the dial body.
      var stampedDial = parseDialState_(row[iDialState] ? String(row[iDialState]) : '');
      stampedDial.grief = { l: cycle };
      row[iDialState] = JSON.stringify(stampedDial);
    }
    rows[r] = row;
    updated++;
  }

  // Phase 42 §5.6: flip ctx.ledger.dirty; consolidated commit at Phase 10.
  if (updated > 0) {
    ctx.ledger.dirty = true;
  }

  // engine.349: Dial_Moves (replaced) + Dial_Pulse (one row). Queued here, in Phase 9, so the
  // Phase-10 executor writes them; both tabs are ensured first. Never fatal to the fold.
  var dialMoves = null, dialMovesQueued = false;
  if (movesOn) {
    try {
      dialMoves = buildDialMoves_(ctx, rows, { iPopID: iPopID, iDialState: iDialState, iName: idx('Name'), iFirst: idx('First'), iLast: idx('Last') }, cycle,
        moveTallies, moveKinds, { linesFolded: foldedEntries, reflections: reflectionsMoved, worn: wearSteps, regained: regainSteps });
      if (typeof queueEnsureTabIntent_ === 'function' && typeof queueReplaceIntent_ === 'function' && typeof queueAppendIntent_ === 'function') {
        queueEnsureTabIntent_(ctx, DIAL_MOVES_TAB, DIAL_MOVES_HEADERS, 'engine.349 dial moves tab', 'citizens');
        queueEnsureTabIntent_(ctx, DIAL_PULSE_TAB, dialPulseHeaders_(), 'engine.349 dial pulse tab', 'citizens');
        queueReplaceIntent_(ctx, DIAL_MOVES_TAB, [DIAL_MOVES_HEADERS].concat(dialMoves.moveRows), 'engine.349 this Cycle\'s dial moves', 'citizens');
        queueAppendIntent_(ctx, DIAL_PULSE_TAB, dialMoves.pulse, 'engine.349 the Cycle\'s dial pulse', 'citizens');
        dialMovesQueued = true;
      } else {
        var queueMissing = new Error('engine.349: intent helpers not loaded — Dial_Moves / Dial_Pulse built but not written this Cycle');
        if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-DialMoves', queueMissing);
        Logger.log(queueMissing.message);
      }
      if (dialMoves.unreadable) {
        var unreadableErr = new Error('engine.349: ' + dialMoves.unreadable + ' DialState cell(s) unreadable — left out of Dial_Moves');
        if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-DialMoves', unreadableErr);
        Logger.log(unreadableErr.message);
      }
    } catch (moveErr) {
      dialMoves = null;
      if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase9-DialMoves', moveErr);
      Logger.log('engine.349 dial moves not written: ' + moveErr.message);
    }
  }

  S.lifeHistoryCompression = {
    cycle: cycle,
    updated: updated,
    skipped: skipped,
    reflectionsMoved: reflectionsMoved,
    reflectionCitizens: reflectionCitizens,
    bondsNudged: bondsNudged,
    bondTargetsMissed: bondTargetsMissed,
    biasApplied: biasApplied,
    biasCitizens: biasCitizens,
    unlivedApplied: unlivedApplied,
    foldedEntries: foldedEntries,
    futureStamped: { entries: futureStampedEntries, watermarkRows: futureWatermarkRows }, // engine.197
    settled: settled,
    pushesQueued: pushesQueued,
    griefApplied: griefApplied,
    griefCitizens: griefCitizens,
    griefExpired: griefExpired,
    integrityWear: { rate: wearRate, floor: wearFloor, worn: wearSteps, regained: regainSteps }, // engine.272
    fandomSeeded: { rows: fandomSeeded, fans: fandomInheritedFans }, // engine.208 C8
    arrivalSeeded: arrivalSeeded, // engine.351 Task 11
    dialTuning: dialTune, // engine.349 the speed this Cycle folded at
    dialMoves: dialMoves ? { rows: dialMoves.moveRows.length, moved: dialMoves.moved, crossed: dialMoves.crossed, allMiddle: dialMoves.allMiddle, anyLow: dialMoves.anyLow, unreadable: dialMoves.unreadable, queued: dialMovesQueued } : null, // engine.349
    version: COMPRESS_VERSION
  };
  if (aimDrain) S.lifeHistoryCompression.aims = aimDrain; // engine.286 N31 — absent when no row carried an aim
  if (hh413) S.lifeHistoryCompression.householdCarry = { children: hh413.children, carried: hh413.carried }; // engine.413 — absent when off

  ctx.summary = S;
  Logger.log('compressLifeHistory_ v' + COMPRESS_VERSION + ': Updated ' + updated + ', skipped ' + skipped +
    ', reflections ' + reflectionsMoved + '/' + reflectionCitizens + ' citizens' +
    ', biases ' + biasApplied + '/' + biasCitizens + ' citizens' +
    ', folded ' + foldedEntries + ' entries, settled ' + settled +
    (futureStampedEntries || futureWatermarkRows ? ', FUTURE-STAMPED ' + futureStampedEntries + ' lines / ' + futureWatermarkRows + ' watermarks past C' + cycle : '') + // engine.197
    ', fandom seeded ' + fandomSeeded + ' (' + fandomInheritedFans + ' as household fans)' + // engine.208 C8
    ', arrivals started ' + arrivalSeeded + // engine.351 Task 11
    (S.pressureCounts ? ', pressure ' + JSON.stringify(S.pressureCounts) : ', pressure none') + // engine.176 per-emitter counts (S.pressureCounts)
    (S.contests ? ', contests ' + JSON.stringify(S.contests) : ', contests none') + // engine.179 (S.contests)
    ', pushes ' + pushesQueued + // engine.180
    ', integrity wear ' + wearSteps + '/' + regainSteps + ' at rate ' + wearRate + // engine.272 worn/regained
    ', unlived ' + unlivedApplied +
    (dialMoves ? ', dial moves ' + (dialMovesQueued ? '' : 'NOT QUEUED ') + dialMoves.moved + ' citizens / ' + dialMoves.moveRows.length + ' rows, ' + dialMoves.crossed + ' crossed a band, ' + dialMoves.allMiddle + ' all-middle' : ', dial moves off') + // engine.349
    ', speed x' + dialTune.lineScale + ' direct ' + dialTune.directShare + // engine.349
    ', bonds nudged ' + bondsNudged + (bondTargetsMissed ? ' (missed ' + bondTargetsMissed + ')' : '') +
    (hh413 ? ', household carry ' + hh413.carried + '/' + hh413.children + ' children' : '') + // engine.413
    (aimDrain ? ', aims ' + JSON.stringify(aimDrain) : '') + // engine.286 N31
    // the fire's aimed rolls by call site (counted at each roll since Phase 5) — absent when no citizen aims
    ((S.maneuver && S.maneuver.counts && S.maneuver.counts.aim) ? ', aim sites ' + JSON.stringify(S.maneuver.counts.aim.sites) : ''));
}

// ============================================================================
// PARSING
// ============================================================================

function parseLifeHistoryEntries_(historyStr) {
  var entries = [];
  var lines = String(historyStr || '').split('\n');
  var hasCycleMarkers = false;

  for (var i = 0; i < lines.length; i++) {
    var line = String(lines[i] || '').trim();
    if (!line) continue;

    var entry = parseHistoryLine_(line);
    if (entry) {
      if (entry.cycle !== null && entry.cycle !== undefined) hasCycleMarkers = true;
      entries.push(entry);
    }
  }

  return { entries: entries, hasCycleMarkers: hasCycleMarkers };
}

function parseHistoryLine_(line) {
  // Existing compressed block
  if (line.indexOf('[Compressed:') === 0) {
    return {
      timestamp: null,
      cycle: null,
      tag: 'Compressed',
      text: line,
      raw: line
    };
  }

  // Standard: "YYYY-MM-DD HH:MM — [Tag] text"
  var standardMatch = line.match(/^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s*[—-]\s*\[([^\]]+)\]\s*(.*)$/);
  if (standardMatch) {
    var cycleNum = extractCycleNumber_(standardMatch[3]);
    return {
      timestamp: standardMatch[1],
      cycle: cycleNum,
      tag: standardMatch[2],
      text: standardMatch[3],
      raw: line
    };
  }

  // In-world stamps: "Y2C48 — [Tag] text" / "C100 — [Tag] text" / "C? — [Tag] text"
  // — inWorldStamp_ (advanceSimulationCalendar.js) formats used by EVERY Phase 4/5
  // LifeHistory writer since S264 ES-1. Without this branch these lines parsed as
  // Untagged: fold tag-routing degraded to content-regex fallback, TopTags filled
  // with Untagged, and the B3 unlived capture would never fire (S283 measure-twice
  // find). Cycle comes from the stamp itself: absolute for "C100"; "Y2C48" converts
  // via the calendar canon absolute = (year-1)*52 + cycleOfYear; "C?" -> null.
  var inWorldMatch = line.match(/^(?:Y(\d+))?C(\d+|\?)\s*[—-]\s*\[([^\]]+)\]\s*(.*)$/);
  if (inWorldMatch) {
    var inWorldCycle = null;
    if (inWorldMatch[2] !== '?') {
      inWorldCycle = parseInt(inWorldMatch[2], 10);
      if (inWorldMatch[1]) inWorldCycle = (parseInt(inWorldMatch[1], 10) - 1) * 52 + inWorldCycle;
    }
    return {
      timestamp: null,
      cycle: inWorldCycle,
      tag: inWorldMatch[3],
      text: inWorldMatch[4],
      raw: line
    };
  }

  // Alternate: "[Tag] text" (no timestamp)
  var tagOnly = line.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (tagOnly) {
    var cycleNum2 = extractCycleNumber_(tagOnly[2]);
    return {
      timestamp: null,
      cycle: cycleNum2,
      tag: tagOnly[1],
      text: tagOnly[2],
      raw: line
    };
  }

  // Engine event format
  var engineMatch = line.match(/^Engine\s+Event:\s*(.*)$/i);
  if (engineMatch) {
    return {
      timestamp: null,
      cycle: extractCycleNumber_(engineMatch[1]),
      tag: 'EngineEvent',
      text: engineMatch[1],
      raw: line
    };
  }

  // Birth line
  if (/^Born\s+into\s+population/i.test(line)) {
    return { timestamp: null, cycle: extractCycleNumber_(line), tag: 'Birth', text: line, raw: line };
  }

  // Arrival format. engine.349: any "Arrived in <place> …" opening (the migration-wave mint writes the
  // hood, not "Oakland" — checkForPromotions.js) is an arrival, not an untagged line for the word-match.
  if (/^Arrived\s+in\s+\S/i.test(line)) {
    return { timestamp: null, cycle: extractCycleNumber_(line), tag: 'Arrival', text: line, raw: line };
  }

  // engine.349 (builder 2026-11-16, wrong reads): the ledger admitting a name is bookkeeping, not an
  // event in the life — "Promoted to Tier N in Cycle C. <role, employer>" (processAdvancementIntake.js)
  // and "The record catches up: …" (checkForPromotions.js). As untagged lines they went to the prose
  // word-match, where the employer's name decided the dial: "Oakland Hospital" read as an illness
  // (composure -6, 11 hires), "Promoted" as a job promotion. Intake maps to {} in citizenDialMap.js.
  if (/^(Promoted\s+to\s+Tier\s+\d+\s+in\s+Cycle|The\s+record\s+catches\s+up:)/i.test(line)) {
    return { timestamp: null, cycle: extractCycleNumber_(line), tag: 'Intake', text: line, raw: line };
  }

  // Fallback: untagged
  return {
    timestamp: null,
    cycle: extractCycleNumber_(line),
    tag: 'Untagged',
    text: line,
    raw: line
  };
}

function extractCycleNumber_(text) {
  if (!text) return null;
  var m = String(text).match(/Cycle\s+(\d+)/i);
  if (m && m[1]) return parseInt(m[1], 10);
  return null;
}

function parseLastUpdateCycle_(profileStr) {
  var match = String(profileStr || '').match(/Updated:c(\d+)/);
  if (match) return parseInt(match[1], 10);
  return 0;
}

// ============================================================================
// PROFILE COMPUTATION
// ============================================================================

function computeProfile_(entries, currentCycle, basis) {
  var tagCounts = {};
  var traitScores = { social: 0, reflective: 0, driven: 0, grounded: 0, volatile: 0 };
  var motifCounts = {};

  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i];

    var weight = 1;
    if (basis === 'cycle') {
      var entryCycle = (entry.cycle !== null && entry.cycle !== undefined) ? entry.cycle : null;
      var ageCycles = (entryCycle !== null) ? Math.max(0, currentCycle - entryCycle) : (entries.length - i);
      weight = Math.pow(TAG_DECAY_RATE, ageCycles);
    } else {
      var ageEntries = (entries.length - i);
      weight = Math.pow(TAG_DECAY_RATE, ageEntries);
    }

    var tag = String(entry.tag || 'Untagged');
    tagCounts[tag] = (tagCounts[tag] || 0) + weight;

    applyTagToTraits_(tag, weight, traitScores);
    extractMotifs_(entry.text, weight, motifCounts);
  }

  // Normalize trait scores
  var maxTrait = 0;
  for (var t in traitScores) {
    if (traitScores.hasOwnProperty(t) && traitScores[t] > maxTrait) maxTrait = traitScores[t];
  }
  if (maxTrait > 0) {
    for (var t2 in traitScores) {
      if (!traitScores.hasOwnProperty(t2)) continue;
      traitScores[t2] = round2_(traitScores[t2] / maxTrait);
    }
  }

  var archetype = assignArchetype_(traitScores);
  var modifiers = getModifiers_(traitScores, archetype);

  var topTags = getTopN_(tagCounts, 5);
  var topMotifs = getTopN_(motifCounts, 3);

  return {
    archetype: archetype,
    modifiers: modifiers,
    traitScores: traitScores,
    topTags: topTags,
    topMotifs: topMotifs,
    entryCount: entries.length
  };
}

function applyTagToTraits_(tag, weight, traitScores) {
  var mapping = TAG_TRAIT_MAP[tag];
  if (!mapping) return;
  for (var trait in mapping) {
    if (!mapping.hasOwnProperty(trait)) continue;
    traitScores[trait] = (traitScores[trait] || 0) + (mapping[trait] * weight);
  }
}

function extractMotifs_(text, weight, motifCounts) {
  if (!text) return;
  var lower = String(text).toLowerCase();

  var venuePatterns = [
    'corner store', 'local park', 'coffee', 'cafe', 'gallery',
    'library', 'church', 'school', 'downtown', 'waterfront',
    'lake', 'lakeside', 'bart', 'theater', 'fox theater',
    'community', 'neighborhood'
  ];

  for (var i = 0; i < venuePatterns.length; i++) {
    var p = venuePatterns[i];
    if (lower.indexOf(p) >= 0) {
      motifCounts[p] = (motifCounts[p] || 0) + weight;
    }
  }

  var actionPatterns = [
    'reached out', 'quiet moment', 'reflected', 'noticed', 'adjusted',
    'tension', 'pressure', 'unwinding', 'supportive', 'collaborated'
  ];
  for (var j = 0; j < actionPatterns.length; j++) {
    var a = actionPatterns[j];
    if (lower.indexOf(a) >= 0) {
      motifCounts[a] = (motifCounts[a] || 0) + weight;
    }
  }

  var nearMatch = lower.match(/\b(near|at)\s+([a-z0-9'\s]{3,24})/i);
  if (nearMatch && nearMatch[2]) {
    var phrase = sanitizeMotif_(nearMatch[2]);
    if (phrase && !MOTIF_STOPWORDS[phrase]) {
      motifCounts[phrase] = (motifCounts[phrase] || 0) + (weight * 0.6);
    }
  }
}

function sanitizeMotif_(s) {
  if (!s) return null;
  var out = String(s).replace(/[^\w'\s]/g, '').trim();
  if (out.length < 3) return null;
  if (out.length > 24) out = out.substring(0, 24).trim();
  out = out.replace(/\s+/g, ' ');
  return out;
}

function assignArchetype_(traitScores) {
  var best = 'Drifter';
  var bestScore = -1;

  for (var a in ARCHETYPES) {
    if (!ARCHETYPES.hasOwnProperty(a)) continue;

    var req = ARCHETYPES[a];
    var score = 0;
    var matches = 0;

    for (var trait in req) {
      if (!req.hasOwnProperty(trait)) continue;
      var required = req[trait];
      var actual = traitScores[trait] || 0;
      if (actual >= required * 0.7) {
        score += actual;
        matches++;
      }
    }

    if (matches > 0 && score > bestScore) {
      bestScore = score;
      best = a;
    }
  }

  return best;
}

function getModifiers_(traitScores, archetype) {
  var sorted = [];
  for (var trait in traitScores) {
    if (!traitScores.hasOwnProperty(trait)) continue;
    sorted.push({ trait: trait, score: traitScores[trait] });
  }
  sorted.sort(function(a, b) { return b.score - a.score; });

  // Traits defining each archetype (don't repeat as modifiers)
  var archetypeCore = {
    Connector: { social: true },
    Watcher: { reflective: true },
    Striver: { driven: true },
    Anchor: { grounded: true },
    Catalyst: { volatile: true },
    Caretaker: { social: true, grounded: true },
    Drifter: {}
  };

  var skip = archetypeCore[archetype] || {};
  var modifiers = [];

  for (var i = 0; i < sorted.length && modifiers.length < 2; i++) {
    var tr = sorted[i].trait;
    var sc = sorted[i].score;
    if (sc < 0.3) continue;
    if (skip[tr]) continue;

    var words = TRAIT_MODIFIERS[tr];
    if (!words || !words.length) continue;

    var idx = (sc >= 0.7) ? 0 : (sc >= 0.5 ? 1 : 2);
    idx = Math.min(idx, words.length - 1);
    modifiers.push(words[idx]);
  }

  return modifiers;
}

function getTopN_(counts, n) {
  var items = [];
  for (var key in counts) {
    if (!counts.hasOwnProperty(key)) continue;
    items.push({ key: key, count: counts[key] });
  }
  items.sort(function(a, b) { return b.count - a.count; });

  var out = [];
  for (var i = 0; i < Math.min(n, items.length); i++) out.push(items[i].key);
  return out;
}

function round2_(n) {
  return Math.round(n * 100) / 100;
}

// ============================================================================
// OUTPUT FORMATTING
// ============================================================================

function formatProfileString_(profile, cycle, basis) {
  var parts = [];

  parts.push('Archetype:' + profile.archetype);

  if (profile.modifiers && profile.modifiers.length) {
    parts.push('Mods:' + profile.modifiers.join(','));
  }

  for (var trait in profile.traitScores) {
    if (!profile.traitScores.hasOwnProperty(trait)) continue;
    var score = profile.traitScores[trait];
    if (score >= 0.3) {
      parts.push(trait + ':' + score.toFixed(2));
    }
  }

  if (profile.topTags && profile.topTags.length) parts.push('TopTags:' + profile.topTags.join(','));
  if (profile.topMotifs && profile.topMotifs.length) parts.push('Motifs:' + profile.topMotifs.join(','));

  parts.push('Entries:' + profile.entryCount);
  parts.push('Basis:' + (basis || 'entries'));
  parts.push('V:' + COMPRESS_VERSION);
  parts.push('Hash:' + shortHash_(parts.join('|')));
  parts.push('Updated:c' + cycle);

  return parts.join('|');
}

function shortHash_(s) {
  s = String(s || '');
  var h = 5381;
  for (var i = 0; i < s.length; i++) {
    h = ((h << 5) + h) + s.charCodeAt(i);
    h = h & 0xFFFFFFFF;
  }
  var hex = (h >>> 0).toString(16);
  while (hex.length < 6) hex = '0' + hex;
  return hex.substring(0, 6);
}

// ============================================================================
// TRIMMING
// ============================================================================

function trimLifeHistory_(entries, keepCount, profile, cycle) {
  // Extract CareerState lines - these must persist (Career Engine reads them back)
  var careerStateEntry = null;
  var hospitalIncomeEntry = null;
  var filteredEntries = [];
  for (var k = 0; k < entries.length; k++) {
    if (entries[k].tag === 'CareerState') {
      careerStateEntry = entries[k]; // Keep most recent CareerState
    } else if (entries[k].tag === 'HospitalIncomeState') {
      hospitalIncomeEntry = entries[k]; // Causal pay state, never a foldable life event
    } else {
      filteredEntries.push(entries[k]);
    }
  }

  if (filteredEntries.length <= keepCount) {
    var lines = [];
    if (careerStateEntry) lines.push(careerStateEntry.raw);
    if (hospitalIncomeEntry) lines.push(hospitalIncomeEntry.raw);
    for (var i = 0; i < filteredEntries.length; i++) lines.push(filteredEntries[i].raw);
    return lines.join('\n');
  }

  var oldCount = filteredEntries.length - keepCount;
  var oldEntries = filteredEntries.slice(0, oldCount);
  var recentEntries = filteredEntries.slice(oldCount);

  var compressedLine = createCompressedBlock_(oldEntries, profile, cycle);

  var newLines = [];
  if (careerStateEntry) newLines.push(careerStateEntry.raw);
  if (hospitalIncomeEntry) newLines.push(hospitalIncomeEntry.raw);
  newLines.push(compressedLine);
  for (var j = 0; j < recentEntries.length; j++) newLines.push(recentEntries[j].raw);

  return newLines.join('\n');
}

function createCompressedBlock_(oldEntries, profile, cycle) {
  var tagCounts = {};
  for (var i = 0; i < oldEntries.length; i++) {
    var tag = oldEntries[i].tag;
    tagCounts[tag] = (tagCounts[tag] || 0) + 1;
  }

  var topTags = getTopN_(tagCounts, 3);

  var firstDate = '?';
  var lastDate = '?';
  for (var a = 0; a < oldEntries.length; a++) {
    if (oldEntries[a].timestamp) { firstDate = oldEntries[a].timestamp; break; }
  }
  for (var b = oldEntries.length - 1; b >= 0; b--) {
    if (oldEntries[b].timestamp) { lastDate = oldEntries[b].timestamp; break; }
  }

  var mods = (profile.modifiers && profile.modifiers.length) ? (' | Mods:' + profile.modifiers.join(',')) : '';
  var motifs = (profile.topMotifs && profile.topMotifs.length) ? (' | Motifs:' + profile.topMotifs.join(',')) : '';

  return '[Compressed: ' + oldEntries.length +
    ' entries | ' + firstDate + ' → ' + lastDate +
    ' | Dominant:' + topTags.join(',') +
    ' | Archetype:' + profile.archetype +
    mods + motifs +
    ' | AsOf:c' + cycle + ']';
}

// ============================================================================
// ACCESSOR (for event generation)
// ============================================================================

function getCitizenArchetype_(ctx, popId) {
  if (ctx._archetypeCache && ctx._archetypeCache[popId]) return ctx._archetypeCache[popId];
  if (!ctx._archetypeCache) ctx._archetypeCache = {};

  var citizen = ctx.citizenLookup && ctx.citizenLookup[popId];
  if (!citizen || !citizen.TraitProfile) return null;

  var profile = parseProfileString_(citizen.TraitProfile);
  ctx._archetypeCache[popId] = profile;
  return profile;
}

// engine.31 Phase 5 — the event-bias SEAM the generators read.
// Reads the AUTHORITATIVE DialState (machine truth), NOT the derived TraitProfile
// face string. Cached per ctx like the archetype. Returns null when DialState is
// absent/empty (a never-seeded citizen) — generators treat null as "use base rates."
// engine.349 Task 14 (builder 2026-11-18: "make the middle count"): the surface is the
// NUMBER, there is no band on it. current = the felt value 0-100 (base + mood);
// pos = the same on the signed scale -2..+2, unrounded; mult = the event-odds
// multiplier 0.5..1.5 off the number (citizenMemory.js dialLadder_). A yes / no door
// is read by dialHigh_ / dialLow_ on current, as a share. The name keeps "Bands"
// because forty files call it.
// dialStrOpt (engine.32 T5): generators that iterate ledger rows directly
// (phase04 + the phase05 life engines run before citizenLookup is built) pass
// the row's DialState cell — citizenLookup stays the lookup of record when
// present, the override fills the phase-order gap. Same cache either way.
function getCitizenDialBands_(ctx, popId, dialStrOpt) {
  if (!ctx._dialBandCache) ctx._dialBandCache = {};
  if (ctx._dialBandCache.hasOwnProperty(popId)) return ctx._dialBandCache[popId];

  var citizen = ctx.citizenLookup && ctx.citizenLookup[popId];
  var dialStr = (citizen && citizen.DialState) || dialStrOpt;
  if (!dialStr) { ctx._dialBandCache[popId] = null; return null; }

  var parsed = parseDialState_(dialStr);
  if (!parsed.base) { ctx._dialBandCache[popId] = null; return null; }

  var c = deserialize_(parsed);
  var current = {}, pos = {}, mult = {};
  for (var i = 0; i < DIALS.length; i++) {
    var d = DIALS[i];
    // current_() is the same base+mood clamp lib/citizenDials.js uses, so the sheet-side
    // vocabulary (the content tab's warmth>=60) and the Node-side reader cannot drift apart
    current[d] = current_(c, d);
    pos[d] = dialPos_(current[d]);
    mult[d] = dialMultiplier_(c, d);
  }

  var result = {
    current: current,
    pos: pos,
    mult: mult,
    // engine.182 (S438): low integrity opens crime; so does integrity slipping on a citizen
    // who has come apart (composure at the bottom). A share 0..1 — the conduct engine
    // multiplies its commit odds by it: 0 at integrity 30, 0.5 at 20 (the old edge), 1 at 10.
    crimeReach: Math.max(dialLow_(current.integrity, 2),
      Math.min(dialLow_(current.integrity, 1), dialLow_(current.composure, 2))),
    careerFreq: mult.drive,                                    // Drive -> career events
    familyFreq: mult.family                                    // Family-oriented -> birth/marriage
  };
  ctx._dialBandCache[popId] = result;
  return result;
}

// engine.272 — the conduct cohort, one definition. runConductEngine_ draws moral tests
// from these rows and the Phase-9 fold wears integrity on these rows, so the citizens
// who can wear are the citizens who can be tested: not Deceased, ENGINE clock, Tier 3/4,
// not UNI/MED/CIV, adult. cols = { iStatus, iTier, iClock, iUNI, iMED, iCIV, iBirthYear }
// (-1 for an absent column reads as blank, as the inline tests it replaces did).
function conductCohortRow_(row, cols, simYear) {
  if ((row[cols.iStatus] || 'Active') === 'Deceased') return false;
  if ((row[cols.iClock] || "").toString().trim() !== "ENGINE") return false;
  var tier = Number(row[cols.iTier] || 0);
  if (tier !== 3 && tier !== 4) return false;
  if ((row[cols.iUNI] || "").toString().toLowerCase().startsWith("y")) return false;
  if ((row[cols.iMED] || "").toString().toLowerCase().startsWith("y")) return false;
  if ((row[cols.iCIV] || "").toString().toLowerCase().startsWith("y")) return false;
  var birthYear = Number(row[cols.iBirthYear] || 0);
  if (birthYear > 0 && (simYear - birthYear) < 18) return false; // <18 = minor (S320 kid-age ruling)
  return true;
}

function parseProfileString_(profileStr) {
  if (!profileStr) return null;

  var result = { archetype: 'Drifter', modifiers: [], traits: {}, meta: {} };
  var parts = String(profileStr).split('|');

  for (var i = 0; i < parts.length; i++) {
    var part = parts[i];
    var colonIdx = part.indexOf(':');
    if (colonIdx < 0) continue;

    var key = part.substring(0, colonIdx);
    var value = part.substring(colonIdx + 1);

    if (key === 'Archetype') result.archetype = value;
    else if (key === 'Mods') result.modifiers = value ? value.split(',') : [];
    else if (key === 'TopTags' || key === 'Motifs' || key === 'Entries' || key === 'Updated' || key === 'Basis' || key === 'V' || key === 'Hash' || key === 'Conduct') {
      result.meta[key] = value;
    } else {
      result.traits[key] = parseFloat(value) || 0;
    }
  }
  return result;
}

// ============================================================================
// DIAL ENGINE BRIDGE (v2.0 — engine.31 Phase 2, S253)
// ----------------------------------------------------------------------------
// Pure-logic dial functions live in citizenMemory.js (newCitizen_/deserialize_/
// applyEvent_/band_/bandIndex_/describe_/DIALS) + citizenDialMap.js
// (nudgesForEvent_). In Apps Script all are globals (same project scope); in
// Node the test injects them onto global before requiring this file.
// ============================================================================

// DialState cell (JSON {base, streak}) -> object; corrupt/empty -> {} (neutral
// seed; back-dating re-seeds, so a parse failure degrades gracefully not loudly).
function parseDialState_(str) {
  if (!str) return {};
  try {
    var o = JSON.parse(str);
    return (o && typeof o === 'object') ? o : {};
  } catch (e) { return {}; }
}

// engine.208 C8 — household fandom donors: POPID -> { v: base.fandom, t: team } for every BASE fan
// (>= 60), plus HouseholdId -> [donor POPIDs]. A fan with no team recorded follows the A's.
function buildFandomDonors_(rows, iPopID, iDialState, iHousehold) {
  var byPop = {}, byHouse = {};
  for (var i = 0; i < rows.length; i++) {
    var pop = String(rows[i][iPopID] || '').trim().toUpperCase();
    if (!pop || iDialState < 0 || !rows[i][iDialState]) continue;
    var ds = parseDialState_(String(rows[i][iDialState]));
    if (!ds.base || !(ds.base.fandom >= 60)) continue;
    byPop[pop] = { v: ds.base.fandom, t: ds.fan || 'as' };
    var hh = iHousehold >= 0 ? String(rows[i][iHousehold] || '').trim() : '';
    if (hh) (byHouse[hh] = byHouse[hh] || []).push(pop);
  }
  return { byPop: byPop, byHouse: byHouse };
}

// engine.351 Task 11 (builder 2026-11-16: arrivals' dials start from their data) — the eight dials of an
// adult the dials have never met (blank DialState: a promotion, a wave arrival, a GC spouse) start from
// what the row says, not 50 x 8. Fandom keeps its own seed (inheritFandom_). Under 18 or no BirthYear:
// null, the start stays 50 (kids are engine.339's call). The spread is the POPID's own hash, never the
// cycle rng — the same citizen starts the same on a re-fire. Read 2026-11-21 (plan §Task 11 read):
// 148 arrivals replayed, 148 distinct starts.
var ARRIVAL_CLINICIAN_RE_ = /\b(nurse|physician|doctor|surgeon|paramedic|emt|firefighter|fire (lieutenant|captain|chief)|police|detective|sergeant|patrol officer)\b/i;
var ARRIVAL_DIALS_ = ['drive', 'sociability', 'warmth', 'openness', 'composure', 'integrity', 'family', 'outabout'];
function arrivalStartDials_(row, idxs, simYear, popId) {
  var by = idxs.iBirthYear >= 0 ? Number(row[idxs.iBirthYear]) || 0 : 0;
  if (!(by > 1900) || !(simYear > 0)) return null;
  var age = simYear - by;
  if (age < 18) return null;
  var p = {};
  var add = function(d, n) { p[d] = (p[d] || 0) + n; };
  // life stage
  if (age < 25) { add('openness', 6); add('outabout', 6); add('family', -4); }
  else if (age < 45) { add('drive', 4); }
  else if (age < 65) { add('composure', 4); add('family', 4); }
  else { add('family', 6); add('outabout', -6); add('drive', -6); }
  // work
  var clock = idxs.iClock >= 0 ? String(row[idxs.iClock] || '').trim().toUpperCase() : '';
  var role = idxs.iRole >= 0 ? String(row[idxs.iRole] || '').trim() : '';
  if (clock === 'MEDIA') { add('sociability', 6); add('openness', 4); }
  else if (clock === 'CIVIC') { add('integrity', 4); add('drive', 4); }
  else if (clock === 'GAME') { add('drive', 6); }
  if (/^owner\b/i.test(role)) { add('drive', 8); add('composure', 4); }
  if (ARRIVAL_CLINICIAN_RE_.test(role)) { add('composure', 6); }
  // household: arrived in one or wired into one
  var linked = false, cells = [idxs.iSpouse, idxs.iParents, idxs.iChildren, idxs.iHousehold];
  for (var k = 0; k < cells.length; k++) {
    if (cells[k] >= 0 && String(row[cells[k]] || '').trim() && String(row[cells[k]]).trim() !== '[]') { linked = true; break; }
  }
  if (linked) { add('family', 8); add('warmth', 4); } else { add('family', -2); }
  var out = {};
  for (var i = 0; i < ARRIVAL_DIALS_.length; i++) {
    var d = ARRIVAL_DIALS_[i];
    var hs = popId + '|start|' + d, h = 5381;
    for (var hc = 0; hc < hs.length; hc++) h = ((h << 5) + h + hs.charCodeAt(hc)) | 0;
    var spread = (Math.abs(h) % 11) - 5; // -5..+5, the citizen's own
    var v = 50 + (p[d] || 0) + spread;
    out[d] = v < 20 ? 20 : (v > 80 ? 80 : v);
  }
  return out;
}

// engine.208 C8 — a no-fandom citizen's start: the strongest fan among spouse, parents, children
// and household, capped at 65 (a real fan, not the donor's own devotion); else 50, no team.
// SpouseId may read 'POP-00123 Name', ParentIds is JSON — any POPID token in the cell counts.
function inheritFandom_(row, selfPop, idxs, donors) {
  var cand = [];
  var cells = [idxs.iSpouse, idxs.iParents, idxs.iChildren];
  for (var k = 0; k < cells.length; k++) {
    if (cells[k] < 0) continue;
    var m = String(row[cells[k]] || '').match(/POP-\d+/gi);
    if (m) for (var j = 0; j < m.length; j++) cand.push(m[j].toUpperCase());
  }
  var hh = idxs.iHousehold >= 0 ? String(row[idxs.iHousehold] || '').trim() : '';
  if (hh && donors.byHouse[hh]) cand = cand.concat(donors.byHouse[hh]);
  var best = null, as = false, oaks = false;
  for (var c = 0; c < cand.length; c++) {
    var d = donors.byPop[cand[c]];
    if (!d || cand[c] === selfPop) continue;
    if (best === null || d.v > best) best = d.v;
    if (d.t === 'both' || d.t === 'as') as = true;
    if (d.t === 'both' || d.t === 'oaks') oaks = true;
  }
  if (best === null) return { v: 50, t: null };
  return { v: best < 65 ? best : 65, t: (as && oaks) ? 'both' : (oaks ? 'oaks' : 'as') };
}

// persist base + streak + mood + folded (engine.177, S438: mood is the live swing that
// settleCycle_ decays each cycle; folded is the watermark cycle of the last stamped entry
// folded). Before S438 only {base, streak} persisted and mood was zeroed at fold.
// chaosExposure (engine.42 chaos-trauma, S275) rides along when present — additive,
// backward-compatible; old rows lack it and deserialize to no exposure.
function serializeDialState_(c) {
  var o = { base: c.base, streak: c.streak, mood: c.mood };
  if (c.folded > 0) o.folded = c.folded;
  if (c.chaosExposure) o.chaosExposure = c.chaosExposure;
  if (c.maneuver) o.maneuver = c.maneuver; // engine.157 posture memory {p, g, a, c} — additive, never wiped
  if (c.pressure) o.pressure = c.pressure; // engine.201 W1f per-cause pressure run {cause:{n,l}} — written by emitPressureTag_ in Phase 5
  if (c.wear) o.wear = c.wear; // engine.272 integrity wear {d, l} — points worn off, last step Cycle
  if (c.debtDefault) o.debtDefault = c.debtDefault; // engine.276 default mark {l, n} — written by the money loop in Phase 5, read by the home roll
  if (c.grief) o.grief = c.grief; // engine.94 B.1 durable bereavement stamp
  if (c.fan) o.fan = c.fan; // engine.208 the team a fan follows ('as' | 'oaks' | 'both')
  if (c.lifeEvent) o.lifeEvent = c.lifeEvent; // engine.286 Task 2 held medium event {k, d, c} — the promotion die writes it, the order + own roll read it
  if (c.pet) o.pet = c.pet; // engine.98 the household animal {k: 'cat'|'dog', l, n, name?} — survives every dial rewrite
  return JSON.stringify(o);
}

// engine.180 (S438): a Reflection_Intake `Resolves` text -> +1 (an action that reaches:
// look for / apply / open / move / save / start / ask / take / build), -1 (an action that
// pulls in: stop / wait / hold off / sit tight / rest / pull back / let it go), else 0.
var PUSH_UP_RE = /\b(look(ing)? for|apply|applied|open(ing)?( up)?|move|moving|save|saving|start(ing)?|ask(ing)? for|take the|build(ing)?|go for|put in for|sign up)\b/i;
var PUSH_DOWN_RE = /\b(stop|wait|hold off|sit tight|rest|pull(ing)? back|let it go|step back|slow down|not (now|yet)|stay put)\b/i;
function pushFromResolves_(text) {
  var t = String(text || '').trim();
  if (!t) return 0;
  if (PUSH_DOWN_RE.test(t)) return -1;
  if (PUSH_UP_RE.test(t)) return 1;
  return 0;
}

function zeroMood_(c) {
  for (var i = 0; i < DIALS.length; i++) c.mood[DIALS[i]] = 0;
}

// MemoryRegisters cell (JSON {biases:[], unlived:[], grief?:{...}}) -> object;
// corrupt/empty -> fresh registers (DialState-pattern degrade: graceful, never
// loud). Additive: unknown top-level fields survive the round-trip untouched.
function parseMemoryRegisters_(str) {
  var o = null;
  if (str) {
    try { o = JSON.parse(String(str)); } catch (e) { o = null; }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
  if (!Array.isArray(o.biases)) o.biases = [];
  if (!Array.isArray(o.unlived)) o.unlived = [];
  return o;
}

// engine.94 Task 3 — bounded situational grief state. The cascade's note is
// human prose and is NEVER parsed for identity; sourceCitizenId is mandatory.
// Record shape: {startCycle, throughCycle, sourceIds}. Multiple bonds to the
// same deceased dedupe. Distinct losses may extend the window but do not add a
// strength field or stack multipliers. Provenance is bounded to three POPIDs.
var GRIEF_SOURCE_CAP = 3;

function validGriefCycle_(n) {
  return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= 0;
}

function griefCycleNumber_(raw) {
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean') return null;
  var n = Number(raw);
  return validGriefCycle_(n) ? n : null;
}

function foldGriefCascades_(regs, cascades) {
  if (!regs || !cascades || !cascades.length) return 0;
  var changed = 0;
  for (var i = 0; i < cascades.length; i++) {
    var c = cascades[i];
    if (!c || c.type !== 'grief' || c.effect !== 'grief_period') continue;
    var sourceId = String(c.sourceCitizenId || '').trim().toUpperCase();
    var created = griefCycleNumber_(c.cycleCreated);
    var duration = griefCycleNumber_(c.duration);
    if (!sourceId) throw new Error('engine.94 grief cascade missing sourceCitizenId');
    if (created === null || duration === null || duration < 1 || duration > 52) {
      throw new Error('engine.94 grief cascade invalid cycle/duration for ' + sourceId);
    }

    var start = created + 1;
    var through = created + duration;
    var g = regs.grief;
    if (!g || typeof g !== 'object' || Array.isArray(g) ||
        griefCycleNumber_(g.startCycle) === null || griefCycleNumber_(g.throughCycle) === null ||
        griefCycleNumber_(g.throughCycle) < griefCycleNumber_(g.startCycle)) {
      regs.grief = { startCycle: start, throughCycle: through, sourceIds: [sourceId] };
      changed++;
      continue;
    }

    var beforeStart = griefCycleNumber_(g.startCycle);
    var beforeThrough = griefCycleNumber_(g.throughCycle);
    g.startCycle = Math.min(beforeStart, start);
    g.throughCycle = Math.max(beforeThrough, through);
    if (!Array.isArray(g.sourceIds)) g.sourceIds = [];
    var sourcesTrimmed = false;
    if (g.sourceIds.length > GRIEF_SOURCE_CAP) {
      g.sourceIds = g.sourceIds.slice(0, GRIEF_SOURCE_CAP);
      sourcesTrimmed = true;
    }
    var sourceSeen = false;
    for (var s = 0; s < g.sourceIds.length; s++) {
      if (String(g.sourceIds[s] || '').trim().toUpperCase() === sourceId) { sourceSeen = true; break; }
    }
    var sourceAdded = false;
    if (!sourceSeen && g.sourceIds.length < GRIEF_SOURCE_CAP) {
      g.sourceIds.push(sourceId);
      sourceAdded = true;
    }
    if (g.startCycle !== beforeStart || g.throughCycle !== beforeThrough || sourceAdded || sourcesTrimmed) changed++;
  }
  return changed;
}

function pruneExpiredGrief_(regs, cycle) {
  if (!regs || !Object.prototype.hasOwnProperty.call(regs, 'grief')) return false;
  var g = regs.grief;
  var start = g && griefCycleNumber_(g.startCycle);
  var through = g && griefCycleNumber_(g.throughCycle);
  if (!g || typeof g !== 'object' || Array.isArray(g) ||
      start === null || through === null || through < start ||
      (griefCycleNumber_(cycle) !== null && griefCycleNumber_(cycle) > through)) {
    delete regs.grief;
    return true;
  }
  return false;
}

function activeGriefFromRegisters_(str, cycle) {
  var current = griefCycleNumber_(cycle);
  if (current === null) return null;
  var regs = parseMemoryRegisters_(str);
  var g = regs.grief;
  if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
  var start = griefCycleNumber_(g.startCycle);
  var through = griefCycleNumber_(g.throughCycle);
  if (start === null || through === null || through < start) return null;
  if (current < start || current > through) return null;
  return {
    startCycle: start,
    throughCycle: through,
    sourceIds: Array.isArray(g.sourceIds) ? g.sourceIds.slice(0, GRIEF_SOURCE_CAP) : []
  };
}

// Design B1 asymmetric-bias fold (seams plan 2026-07-01). Record shape:
// {t: target, s: -3..3 sentiment, o: origin, r: reinforce-count,
//  c: challenge-count, cy: last-touched cycle}. Rules:
//   same sign (or undecided s==0) -> r++, s steps 0.5 toward the pole, |s|<=3
//   opposite sign -> c++, s steps 1.0 toward 0 — challenge OUTWEIGHS
//     reinforcement (the asymmetry); reaching/crossing 0 resets r/c to 0/0,
//     crossing flips allegiance
//   new target -> insert at intent sign; cap 5, evict lowest |s| oldest first
// Sentiment is bias-local — NEVER written to dials (opinion is not identity).
var BIAS_CAP = 5;
var BIAS_S_MAX = 3;
function foldBiasIntents_(regs, intents, cycle) {
  var applied = 0;
  for (var i = 0; i < intents.length; i++) {
    var it = intents[i];
    if (!it || !it.t) continue;
    var s = (Number(it.s) > 0) ? 1 : -1;
    var rec = null;
    for (var b = 0; b < regs.biases.length; b++) {
      if (regs.biases[b] && regs.biases[b].t === it.t) { rec = regs.biases[b]; break; }
    }
    if (!rec) {
      regs.biases.push({ t: String(it.t), s: s, o: String(it.o || ''), r: 0, c: 0, cy: cycle });
      applied++;
      continue;
    }
    var old = Number(rec.s) || 0;
    if (old === 0 || (old > 0) === (s > 0)) {
      rec.r = (Number(rec.r) || 0) + 1;
      rec.s = Math.max(-BIAS_S_MAX, Math.min(BIAS_S_MAX, old + 0.5 * s));
    } else {
      rec.c = (Number(rec.c) || 0) + 1;
      var next = old + 1.0 * s;
      if (old * next < 0 || next === 0) { rec.r = 0; rec.c = 0; } // hit/crossed zero: counters reset (flip on cross)
      rec.s = next;
    }
    rec.cy = cycle;
    applied++;
  }
  // cap: evict lowest |s|, oldest (smallest cy) breaking ties
  while (regs.biases.length > BIAS_CAP) {
    var evict = 0;
    for (var e = 1; e < regs.biases.length; e++) {
      var aAbs = Math.abs(Number(regs.biases[e].s) || 0);
      var wAbs = Math.abs(Number(regs.biases[evict].s) || 0);
      if (aAbs < wAbs || (aAbs === wAbs && (Number(regs.biases[e].cy) || 0) < (Number(regs.biases[evict].cy) || 0))) evict = e;
    }
    regs.biases.splice(evict, 1);
  }
  return applied;
}

// Fold LEGACY (unstamped) events LEAVING the raw window into base+streak. Mirrors
// the EXACT oldEntries split trimLifeHistory_ uses (CareerState excluded + persisted),
// so fold and trim agree on what ages out — each legacy event folds once. Stamped
// events fold at ARRIVAL via foldNewEntries_ (engine.177 watermark, S438).
//
// engine.38 B3 (seams Task 8, S283): the same walk captures branch-shaped events
// into regs.unlived — paths not taken, persisted as the ACTUAL recorded event
// ({tag, txt, cy}), never a counterfactual (the vague voice is composed at read
// time — lib/resonanceRecall.unlivedCandidates). Capture rides the fold-once
// trim path by construction: an event leaves the window exactly once. Cap 3,
// oldest evicted (captures append chronologically — entries fold oldest-first).
// regs is optional: null (column absent / caller predates B3) -> fold-only.
// Returns the number of unlived entries captured (0 when regs is null).
var UNLIVED_CAP = 3;
var UNLIVED_TXT_MAX = 120;
var UNLIVED_BRANCH_TAGS = { careershift: 1, relocation: 1, divorce: 1, retirement: 1, businessclose: 1, incomefitmove: 1 };
// Read old history tags; only a NEW capture uses the new key. Existing history
// and already-stored MemoryRegisters entries are not rewritten.
var UNLIVED_BRANCH_ALIASES = { displacementmove: 'incomefitmove' };
// engine.177 (S438): unstampedOnly=true skips entries that carry a cycle stamp — those
// were folded at arrival by foldNewEntries_ (the watermark); only legacy lines fold here.
function foldAgedOutEntries_(c, entries, keepCount, regs, unstampedOnly) {
  var filtered = [];
  for (var k = 0; k < entries.length; k++) {
    if (entries[k].tag !== 'CareerState' && entries[k].tag !== 'HospitalIncomeState') filtered.push(entries[k]);
  }
  if (filtered.length <= keepCount) return 0; // nothing ages out -> nothing folds
  var oldCount = filtered.length - keepCount;
  var captured = 0;
  for (var i = 0; i < oldCount; i++) {
    var e = filtered[i];
    if (unstampedOnly && e.cycle != null && e.cycle > 0) continue; // already folded at arrival (cycle <= 0 is legacy)
    captured += foldOneEntry_(c, e, regs);
  }
  return captured;
}

// engine.177 (S438): the watermark fold. newEntries = stamped entries with
// cycle > c.folded, in LifeHistory order (oldest first). Each folds exactly once
// because the watermark moves to the highest cycle folded. Returns unlived captured.
// engine.201 W1c (S449): entries fold PER CYCLE — each cycle's lines are netted per dial
// and applied once (applyCycleEffects_), so reinforcement counts experienced cycles, not
// log volume; a streak survives only while the last swing is still felt. Cycles apply in
// ascending order whatever order the lines sit in the cell.
// engine.413 Leg 1 Part C: carry = { cycle, fx: {dial: raw mean} } (a child under 5, the household's week) is
// added to that Cycle's raw net here, so it is scaled once, room-scaled once and the watermark reaches carry.cycle
// even when the child has no line of its own. carry.share (written here) = each dial's carried part of the raw
// push, for the Dial_Moves `household` label. Fandom is never carried. Absent carry = the path as before.
function foldNewEntries_(c, newEntries, regs, tune, kindsOut, nowCycle, carry) {
  var captured = 0, lastCycle = c.folded || 0;
  // engine.349: lineScale multiplies the Cycle's net push; directShare of it goes straight to base
  // (room-scaled, like a reflection) and the rest swings and fades as before. 1 and 0 = the old path.
  var lineScale = (tune && typeof tune.lineScale === 'number') ? tune.lineScale : 1;
  var directShare = (tune && typeof tune.directShare === 'number') ? tune.directShare : 0;
  var byCycle = {}, cycles = [];
  for (var i = 0; i < newEntries.length; i++) {
    var e = newEntries[i];
    captured += captureUnlived_(e, regs);
    if (!byCycle[e.cycle]) { byCycle[e.cycle] = {}; cycles.push(e.cycle); }
    var fx = nudgesForEvent_(e.tag, 1, e.text);
    for (var d in fx) {
      if (fx.hasOwnProperty(d) && fx[d]) {
        byCycle[e.cycle][d] = (byCycle[e.cycle][d] || 0) + fx[d];
        if (kindsOut) { if (!kindsOut[d]) kindsOut[d] = {}; kindsOut[d][typeof baseTag_ === 'function' ? baseTag_(e.tag) : e.tag] = 1; }
      }
    }
  }
  if (carry && carry.cycle > 0) {
    // the child's own raw push per dial (signed, every Cycle folded now), for the label split
    var ownNet = {};
    for (var oc in byCycle) {
      if (!byCycle.hasOwnProperty(oc)) continue;
      for (var od in byCycle[oc]) { if (byCycle[oc].hasOwnProperty(od)) ownNet[od] = (ownNet[od] || 0) + byCycle[oc][od]; }
    }
    if (!byCycle[carry.cycle]) { byCycle[carry.cycle] = {}; cycles.push(carry.cycle); }
    carry.share = {};
    var cfx = carry.fx || {};
    for (var cd in cfx) {
      if (!cfx.hasOwnProperty(cd) || !cfx[cd] || cd === 'fandom') continue;
      byCycle[carry.cycle][cd] = (byCycle[carry.cycle][cd] || 0) + cfx[cd];
      // by size, bounded 0..1: the carried part of the push against the child's own (agy 12-18 #3 — a signed
      // share blew past 1 when the two nearly cancelled); the label is a split of the move, not a second ledger
      var aC = Math.abs(cfx[cd]), aO = Math.abs(ownNet[cd] || 0);
      carry.share[cd] = (aC + aO) ? aC / (aC + aO) : 0;
    }
  }
  cycles.sort(function(a, b) { return a - b; });
  for (var k = 0; k < cycles.length; k++) {
    var cy = cycles[k];
    // engine.349: a catch-up fold (lines from more than one Cycle folding at once — a watermark set
    // back, a line that arrived late) lets the swing fade between those Cycles, as it would have
    // had each folded on time. One Cycle's lines (every ordinary fold) never enter this loop.
    if (k > 0) {
      var gap = cy - cycles[k - 1];
      for (var gs = 0; gs < gap && gs < 30; gs++) settleCycle_(c);
    }
    var netFx = byCycle[cy];
    if (lineScale !== 1 || directShare > 0) {
      var rest = {};
      for (var nd in netFx) {
        if (!netFx.hasOwnProperty(nd)) continue;
        var scaled = netFx[nd] * lineScale;
        if (directShare > 0 && c.base[nd] != null) c.base[nd] = clamp100_(c.base[nd] + roomScaled_(current_(c, nd), scaled * directShare));
        rest[nd] = scaled * (1 - directShare);
      }
      netFx = rest;
    }
    applyCycleEffects_(c, netFx);
    if (cy > lastCycle) lastCycle = cy;
  }
  // engine.349: the last line folded is older than this Cycle (a catch-up whose citizen has no line
  // this week): the swing fades for the Cycles since, so it enters next week as old as it is. A fold
  // whose newest line is this Cycle's — every ordinary fold — settles nothing here.
  if (nowCycle > 0 && cycles.length && cycles[cycles.length - 1] < nowCycle) {
    var trail = nowCycle - cycles[cycles.length - 1];
    for (var ts = 0; ts < trail && ts < 30; ts++) settleCycle_(c);
  }
  c.folded = lastCycle;
  return captured;
}

// One entry -> applyEvent_ (structural markers map to {} -> no-op) + B3 unlived capture.
function foldOneEntry_(c, e, regs) {
  applyEvent_(c, { label: e.tag, effects: nudgesForEvent_(e.tag, 1, e.text) });
  return captureUnlived_(e, regs);
}

// engine.38 B3 unlived capture for one entry (shared by the legacy and per-cycle folds).
function captureUnlived_(e, regs) {
  // engine.299: a graded tag (Relocation-Drive-Up-M) is read as its kind (baseTag_ strips the graded tail), and the
  // register stores the KIND, so the exact-key readers (generateCitizensEvents' echo, resonanceRecall) still match.
  var rawTag = String(e.tag || '');
  var gm = /^(.+)-(Drive|Sociability|Warmth|Openness|Composure|Integrity|Family|Outabout|Fandom)-(Up|Down)-(S|M|L)$/i.exec(rawTag);
  var kindTag = gm ? gm[1] : rawTag;   // same pattern as citizenDialMap.js GRADED_RE
  var key = kindTag.toLowerCase();
  key = UNLIVED_BRANCH_ALIASES[key] || key;
  if (regs && UNLIVED_BRANCH_TAGS[key]) {
    regs.unlived.push({
      tag: key === 'incomefitmove' ? key : kindTag,
      txt: String(e.text || '').slice(0, UNLIVED_TXT_MAX),
      cy: (e.cycle != null ? e.cycle : 0)
    });
    while (regs.unlived.length > UNLIVED_CAP) regs.unlived.shift();
    return 1;
  }
  return 0;
}

// Map the 7 dial bands -> one of the readable archetypes the 6 readers expect.
// Low integrity -> Outlaw (dark endpoint); low composure -> Catalyst; else the
// strongest HIGH-band dial wins; a neutral citizen is a Drifter (old default).
function deriveArchetypeFromBands_(c) {
  var b = c.base;
  if (bandIndex_(b.integrity) <= 0) return 'Outlaw';
  if (bandIndex_(b.composure) <= 0) return 'Catalyst';
  var cand = [
    { a: 'Striver',   v: b.drive },
    { a: 'Connector', v: b.sociability },
    { a: 'Caretaker', v: (b.warmth + b.family) / 2 },
    { a: 'Watcher',   v: b.openness },
    { a: 'Anchor',    v: b.composure },
    { a: 'Regular',   v: b.outabout }   // a fixture at the city's events
  ];
  var best = null;
  for (var i = 0; i < cand.length; i++) {
    if (bandIndex_(cand[i].v) >= 3 && (best === null || cand[i].v > best.v)) best = cand[i];
  }
  return best ? best.a : 'Drifter';
}

// Build the readable face from BASE. Holds the format contract: pipe-delimited +
// Archetype: token (the 6 readers parse only Archetype:/the whole string). Adds a
// Conduct: token (signed integrity band) as the engine.32 read-seam.
function formatDialFace_(c, entries, cycle) {
  var faceCitizen = newCitizen_(c.base); // mood 0 -> current == base
  var parts = [];
  parts.push('Archetype:' + deriveArchetypeFromBands_(c));
  var desc = describe_(faceCitizen);
  if (desc) parts.push('Mods:' + desc.split(', ').join(','));
  for (var i = 0; i < DIALS.length; i++) {
    parts.push(DIALS[i] + ':' + Math.round(c.base[DIALS[i]]));
  }
  parts.push('Conduct:b' + band_(faceCitizen, 'integrity'));
  // TopTags retained for desk texture (from the parsed window)
  var tagCounts = {};
  for (var t = 0; t < entries.length; t++) {
    var tg = entries[t].tag || 'Untagged';
    // engine.350 Task 15 (G-EC65): a graded tag counts as its kind — Neighborhood-Outabout-Up-S and
    // Neighborhood-Composure-Down-S are both Neighborhood (they split the count and crowded the top five).
    var tgParts = gradedParts_(tg);                       // citizenDialMap.js, co-loaded (nudgesForEvent_ above)
    if (tgParts) tg = tgParts.kind;
    tagCounts[tg] = (tagCounts[tg] || 0) + 1;
  }
  var topTags = getTopN_(tagCounts, 5);
  if (topTags.length) parts.push('TopTags:' + topTags.join(','));
  parts.push('Entries:' + entries.length);
  parts.push('V:' + COMPRESS_VERSION);
  parts.push('Hash:' + shortHash_(parts.join('|')));
  parts.push('Updated:c' + cycle);
  return parts.join('|');
}

// minimal profile shim so trimLifeHistory_'s [Compressed:] block keeps working
function dialFaceShim_(c) {
  var mods = describe_(newCitizen_(c.base));
  return {
    archetype: deriveArchetypeFromBands_(c),
    modifiers: mods ? mods.split(', ') : [],
    topMotifs: []
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    pushFromResolves_: pushFromResolves_,
    compressLifeHistory_: compressLifeHistory_,
    parseLifeHistoryEntries_: parseLifeHistoryEntries_,
    parseLastUpdateCycle_: parseLastUpdateCycle_,
    parseDialState_: parseDialState_,
    serializeDialState_: serializeDialState_,
    parseMemoryRegisters_: parseMemoryRegisters_,
    getGriefConfig_: getGriefConfig_,
    foldGriefCascades_: foldGriefCascades_,
    pruneExpiredGrief_: pruneExpiredGrief_,
    activeGriefFromRegisters_: activeGriefFromRegisters_,
    foldBiasIntents_: foldBiasIntents_,
    foldAgedOutEntries_: foldAgedOutEntries_,
    deriveArchetypeFromBands_: deriveArchetypeFromBands_,
    formatDialFace_: formatDialFace_,
    buildFandomDonors_: buildFandomDonors_,
    inheritFandom_: inheritFandom_,
    parseProfileString_: parseProfileString_,
    getCitizenDialBands_: getCitizenDialBands_,
    readDialTuning_: readDialTuning_, buildDialMoves_: buildDialMoves_, foldNewEntries_: foldNewEntries_,
    DIAL_MOVES_TAB: DIAL_MOVES_TAB, DIAL_PULSE_TAB: DIAL_PULSE_TAB, DIAL_MOVES_HEADERS: DIAL_MOVES_HEADERS, dialPulseHeaders_: dialPulseHeaders_,
    conductCohortRow_: conductCohortRow_,
    readPendingReflections_: readPendingReflections_,
    nudgeBondIntensity_: nudgeBondIntensity_,
    AFFECT_VALENCE: AFFECT_VALENCE,
    BOND_NUDGE: BOND_NUDGE,
    BOND_NUDGE_CYCLE_CAP: BOND_NUDGE_CYCLE_CAP,
    COMPRESS_VERSION: COMPRESS_VERSION,
    KEEP_RAW_ENTRIES: KEEP_RAW_ENTRIES,
    MIN_CYCLES_BETWEEN_COMPRESS: MIN_CYCLES_BETWEEN_COMPRESS,
    REFLECTION_MULT: REFLECTION_MULT,
    REFLECTION_ACCRETION_FRAC: REFLECTION_ACCRETION_FRAC
  };
}


/**
 * ============================================================================
 * COMPRESS LIFE HISTORY REFERENCE v1.4
 * ============================================================================
 *
 * v1.4 CHANGES:
 * - 18 new tag mappings (milestones, Lifestyle, Reputation, Cultural, subtags)
 * - 12 dead mappings removed (source:*, relationship:*, arc:generic, qol:*)
 * - CivicRole space bug fixed
 * - Compression frequency: 10 → 5 cycles
 *
 * v1.2 CHANGES:
 * - Career tag mappings: Career, Career-Transition, Career-Training, etc.
 * - CareerState lines protected from trim (always preserved in output)
 *
 * v1.1 CHANGES:
 * - Cycle-aware decay option (Basis:cycle when "Cycle N" markers present)
 * - Robust parsing (handles [Tag] without timestamp, [Compressed:] blocks)
 * - Metadata tokens: V:1.1, Basis, Hash for debugging
 * - Smarter modifier selection (avoids duplicating archetype-defining traits)
 * - Better motif extraction with stopword filtering
 *
 * OUTPUT FORMAT:
 * Archetype:Watcher|Mods:curious,steady|reflective:0.73|social:0.45|TopTags:...|Motifs:...|Entries:47|Basis:entries|V:1.1|Hash:8f2c1a|Updated:c47
 *
 * ARCHETYPES:
 * - Connector: High social, moderate grounded
 * - Watcher: High reflective, moderate grounded
 * - Striver: High driven, moderate volatile
 * - Anchor: High grounded, moderate social
 * - Catalyst: High volatile, moderate social
 * - Caretaker: Balanced social/grounded/reflective
 * - Drifter: Default/balanced
 *
 * TRAITS:
 * - social, reflective, driven, grounded, volatile (0-1 normalized)
 *
 * DECAY: 0.95 per unit (entry or cycle)
 * COMPRESS: Every 5 cycles (was 10 in v1.3)
 * TRIM: Keeps last 20 raw entries, compresses older into summary block
 *
 * ACCESSOR:
 * getCitizenArchetype_(ctx, popId) → { archetype, modifiers, traits, meta }
 * parseProfileString_(str) → { archetype, modifiers, traits, meta }
 *
 * ============================================================================
 */
