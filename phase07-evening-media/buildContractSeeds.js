/**
 * buildContractSeeds.js — Seed contract v2 builder (Phase 7, in-cycle).
 *
 * [engine/sheet] Mike's seed contract (verbatim source: docs/research/2026-07-05-mike-seed-contract.md):
 * a seed = an engine event. The packet says "here's what happened and to whom —
 * search canon to support and write an article." Exact citizens / neighborhoods /
 * businesses attached at generation. No JSON carries logic; sheets are the world.
 * The row directs nothing (no voice, no angle, no byline).
 *
 * Runs at Phase 7 AFTER all Phase 2-5 effect computes + event generators:
 *  - causes come from S.rippleEvents (accumulated by recordRipple_ at compute sites)
 *  - citizens come from THIS CYCLE's LifeHistory_Log rows (the engine's own event
 *    writes, phases 4-5) — joined by exact POPID target first, neighborhood second.
 *    Read-only sheet access (reads are unrestricted; writes stay Phase-10 intents).
 *
 * Promotion rule (engine.340): a seed is class "major" when any unit group is big
 * for its own kind — CONTRACT_SEED_CLASS, one bar per causeType on that kind's own
 * scale. Everything else is class "texture" — available, not promoted. Counts
 * logged, no silent caps.
 * engine.334: magnitudes add only within one unit (CONTRACT_SEED_UNIT) — What,
 * Magnitude and the |magnitude| test read each unit group on its own.
 *
 * Output: S.contractSeeds — persisted by saveV3Seeds_ v4 (Phase 10) to
 * Story_Seed_Deck contract columns. No JSON artifact anywhere.
 *
 * Apps Script global style (clasped). Dual-use module guard for the Node test.
 */

// engine.340 (builder 2026-11-08: "why would fame and civic ever compete other than by content quality?"):
// a seed is major when the event is big FOR ITS OWN KIND. Each kind's ripples carry their own scale —
// an authored tag, a hook severity, an intensity, impact points, a head-count — so each kind has its own
// bar, read per unit group (engine.334). Rules: 'at' = |figure| >= bar; 'atOrSurge' = 'at', or n >= surge
// in the unit (the faith producers wrote the 3+ cluster as their surge story); 'atOrBelowZero' = 'at', or
// figure < 0; 'birth' = any non-carryover ripple; 'never' = the unit never decides class. Carryover
// ripples (the same event a later week, at its birth figure) never count toward a bar.
// Plan: docs/plans/2026-11-08-seed-builder-class-per-kind.md §Task 2 design (which bars the code holds).
var CONTRACT_SEED_CLASS = {
  // authored tags: 0.05 is the producers' solo-major tag, 0.01–0.02 their texture tag
  'chaos-event': { rule: 'at', bar: 0.05 },
  'fame-event': { rule: 'at', bar: 0.05 },
  'bond-event': { rule: 'at', bar: 0.05 },
  'weather-event': { rule: 'at', bar: 0.05 },
  'transit-event': { rule: 'at', bar: 0.05 },
  'crisis-event': { rule: 'at', bar: 0.05 },
  'youth-event': { rule: 'at', bar: 0.05 },
  'city-event': { rule: 'at', bar: 0.05 },
  'lifestyle-sighting': { rule: 'at', bar: 0.05 },
  'faith-event': { rule: 'atOrSurge', bar: 0.05, surge: 3 },
  'faith-join': { rule: 'atOrSurge', bar: 0.05, surge: 3 },
  // crime ladder: level 3 is the wave (applyCityDynamics.applyCrimeLadder_)
  'crime': { rule: 'at', bar: 3 },
  // initiatives: active phases (intensity >= 0.8) or a stalled / blocked one; a vote lands once
  'initiative-implementation': { rule: 'atOrBelowZero', bar: 0.8 },
  'initiative': { rule: 'birth' },
  // hook severities (story-hook ladder 5–8): forced move, exodus, boom, housing pressure
  'migration': { rule: 'at', bar: 7 },
  'trajectory': { rule: 'at', bar: 7 },
  'household': { rule: 'at', bar: 7 },
  'seat-filled': { rule: 'at', bar: 7 },
  'left-office': { rule: 'at', bar: 7 },
  'approval-ceiling': { rule: 'at', bar: 7 },
  'challenger-campaign': { rule: 'at', bar: 7 },
  'demotion': { rule: 'at', bar: 7 },
  // points
  'economic-event': { rule: 'at', bar: 10 },
  'approval-shift': { rule: 'at', bar: 3 },
  'coverage-reaction': { rule: 'at', bar: 3 },
  // dial fractions
  'edition-coverage': { rule: 'at', bar: 0.05 },
  'neighborhood-fold': { rule: 'at', bar: 0.05 },
  'sports': { rule: 'at', bar: 0.05 },
  // HousingPressure (0–10) change from moves
  'relocation-pressure': { rule: 'at', bar: 0.5 },
  // civic.51 M18 — the same scale: HousingPressure a passed housing motion took off its hood this Cycle
  'housing-motion': { rule: 'at', bar: 0.5 }
};
// effectType overrides where one cause carries two scales.
var CONTRACT_SEED_CLASS_EFFECT = {
  'transit-event|game-day-crowds': { rule: 'at', bar: 0.1 },  // ridership lift, not a tag
  'economic-event|business-closure': { rule: 'birth' },        // fixed −25 / −40: every closure
  'sports|game-night': { rule: 'never' },                      // head-counts: the game's mood decides
  'sports|game-night-household': { rule: 'never' },
  'sports|game-night-texture': { rule: 'never' }
};
var CONTRACT_SEED_MAX_CITIZENS = 6;   // exact-participant cap per seed row
var CONTRACT_SEED_FILL_N = 4;         // Grade 1: fill Citizens to this count via neighborhood draw
var CONTRACT_SEED_FILL_BIZ = 2;       // S313: fill Businesses to this count via neighborhood draw
var CONTRACT_SEED_FILL_OTHER = 1;     // S313: fill OtherEntities to this count via neighborhood draw
var CONTRACT_SEED_DOMAIN = {
  'initiative': 'CIVIC',
  'economic-event': 'ECONOMIC',
  'edition-coverage': 'COMMUNITY',
  'migration': 'COMMUNITY',
  'sports': 'SPORTS',
  'crime': 'SAFETY',
  'faith-event': 'COMMUNITY',        // T3 (research.24) — faithEventsEngine ripples
  'lifestyle-sighting': 'COMMUNITY', // T5 (research.24) — buildEveningFamous venue ripples
  'city-event': 'COMMUNITY',         // S329 R1 — buildCityEvents evening/festival ripples
  // V2-5 (S326) — the S325 physics enter the story surface:
  'chaos-event': 'SAFETY',           // chaosCarsEngine: consequence-class citizen hits + narrative-seeded business/hood hits (engine.41)
  'fame-event': 'COMMUNITY',         // FAME_WATCH rise + engine.69 tier decay
  'bond-event': 'COMMUNITY',         // weddings (all three paths via marryCitizens_)
  'faith-join': 'COMMUNITY',         // bondEngine congregation growth (per-org aggregate)
  'youth-event': 'COMMUNITY',        // school-wide events (graduation/homecoming/kickoff)
  // engine.70 (S327) — weather and transit enter the story surface:
  'weather-event': 'SAFETY',         // storm/flood/heat-wave + coupled citizen/business hits
  'transit-event': 'CIVIC',          // service-disruption / gridlock-day
  // engine.71 (S327) — detected neighborhood crises (onset/peak/resolved):
  'crisis-event': 'SAFETY',
  'housing-motion': 'CIVIC'          // civic.51 M18 — housing the council passed eased a hood's pressure
};

// Desk routing (T4 purpose, in-sheet): which desk's packet this row belongs to.
// Letters desk additionally reads ANY row with a non-empty Citizens column —
// its writers are the named citizens, no separate slice needed.
// engine.395 Task 1 (builder 2026-12-10, the map "Draft as shown"): a chaos lead's Domain by the desk the chaos
// engine named on its ripple (chaosCarsEngine.js chaosDesk_) — who it hit first, then the vehicle.
var CHAOS_DESK_DOMAIN = {
  business: 'ECONOMIC', health: 'HEALTH', safety: 'SAFETY', lives: 'LIVES',
  transit: 'TRANSIT', neighborhood: 'NEIGHBORHOOD', culture: 'COMMUNITY'
};

var CONTRACT_SEED_DESK = {
  'HEALTH': 'civic',        // engine.395: Dr. Lila Mezran's route reads the Domain (scripts/seedRecord.js)
  'TRANSIT': 'civic',       // engine.395: Trevor Shimizu's route reads the Domain
  'NEIGHBORHOOD': 'culture', // engine.395: Maria Keen (desk culture + Domain NEIGHBORHOOD)
  'LIVES': 'culture',       // engine.395: Tamsin Pruitt's slice reads every deck row's citizens
  'CIVIC': 'civic',
  'SAFETY': 'civic',
  'ECONOMIC': 'business',
  'SPORTS': 'sports',
  'COMMUNITY': 'culture',
  'GENERAL': 'civic'
};

// engine.332: a coverage-reaction seed goes to the desk of the beat that was
// covered (builder 2026-11-07), not one desk for the cause type. Beat → deck
// domain is the newsroom's beat → lane table (bayTribuneRoster.js
// LANE_BY_DOMAIN) read through CONTRACT_SEED_DESK; CRIME / HOUSING / TRANSIT
// follow the engine's coverage normalizer (priorityEngine.js
// COVERAGE_DOMAIN_NORMALIZE), BUSINESS is ECONOMIC's alias (rosterLookup.js).
// A beat not listed is GENERAL — desk civic, the deck's existing default.
var CONTRACT_SEED_COVERAGE_DOMAIN = {
  'CIVIC': 'CIVIC',
  'HEALTH': 'CIVIC',
  'INFRASTRUCTURE': 'CIVIC',
  'HOUSING': 'CIVIC',
  'TRANSIT': 'CIVIC',
  'SAFETY': 'SAFETY',
  'CRIME': 'SAFETY',
  'ECONOMIC': 'ECONOMIC',
  'BUSINESS': 'ECONOMIC',
  'CULTURE': 'COMMUNITY',
  'COMMUNITY': 'COMMUNITY',
  'EDUCATION': 'COMMUNITY',
  'ENVIRONMENT': 'COMMUNITY',
  'SPORTS': 'SPORTS',
  'GENERAL': 'GENERAL'
};

/** Deck domain for a coverage-reaction ripple; causeId is '<BEAT>:C<cycle>' or a bare beat. */
function contractSeedCoverageDomain_(causeId) {
  var beat = String(causeId || '').split(':')[0].trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(CONTRACT_SEED_COVERAGE_DOMAIN, beat)
    ? CONTRACT_SEED_COVERAGE_DOMAIN[beat] : 'GENERAL';
}

function contractSeedHash_(input) {
  // Deterministic short id — same shape as computeShortHash_ but self-contained
  // so the Node test doesn't need the engine core loaded.
  var h = 0;
  var s = String(input);
  for (var i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}

function contractSeedTrend_(r) {
  var dur = Number(r.duration) || 1;
  var rem = (r.remainingStrength === '' || r.remainingStrength === null || r.remainingStrength === undefined)
    ? null : Number(r.remainingStrength);
  if (dur <= 1) return 'single-cycle';
  if (rem === null || isNaN(rem)) return 'multi-cycle (' + dur + ')';
  return 'carrying, ' + rem.toFixed(2) + ' strength left of ' + dur + '-cycle run';
}

/** engine.340: the class rule for a kind, effectType override first; null when the kind is not in the table. */
function contractSeedClassRule_(causeType, effectType) {
  var ek = String(causeType || '') + '|' + String(effectType || '');
  if (Object.prototype.hasOwnProperty.call(CONTRACT_SEED_CLASS_EFFECT, ek)) return CONTRACT_SEED_CLASS_EFFECT[ek];
  var ct = String(causeType || '');
  return Object.prototype.hasOwnProperty.call(CONTRACT_SEED_CLASS, ct) ? CONTRACT_SEED_CLASS[ct] : null;
}

/**
 * engine.340: is one unit group big for its own kind? ug = a contractSeedUnitGroups_ entry
 * ({causeType, effectType, classFigure, classN}: carryovers excluded). Returns true / false, or null
 * when the kind has no rule (the caller logs it and writes texture).
 */
function contractSeedIsMajor_(ug) {
  var rule = contractSeedClassRule_(ug && ug.causeType, ug && ug.effectType);
  if (!rule) return null;
  var n = Number(ug.classN) || 0;
  if (!n || rule.rule === 'never') return false;
  if (rule.rule === 'birth') return true;
  var f = Number(ug.classFigure) || 0;
  if (Math.abs(f) >= rule.bar) return true;
  if (rule.rule === 'atOrSurge' && n >= rule.surge) return true;
  if (rule.rule === 'atOrBelowZero' && f < 0) return true;
  return false;
}

// engine.334: a ripple's magnitude has no single unit — a dial delta, a head-count, ripple points, or a
// fixed tag / severity — so a seed adds only like with like (C114: city mood 0.058 + 35 game-night citizens
// + 1 household printed "sentiment +36.06"). causeType → how its ripples add: 'sum' = one unit across the
// cause (economic ripple points, a birth beside a carryover — engine.206; approval points in one district,
// each feeding the same hood mood); 'effect' = sum within each effectType, never across (sports). A cause
// not listed is a level: fixed tags (chaos 0.05, faith 0.01), hook severities (migration 5, trajectory 7),
// an initiative's intensity — each effectType shows its count and its peak, never a total.
var CONTRACT_SEED_UNIT = {
  'economic-event': 'sum',
  'approval-shift': 'sum',
  'sports': 'effect'
};

// effectType overrides inside a 'sum' cause: a closure is filed as economic-event but carries a fixed
// −25 / −40 by the closing business's size (applyBusinessDynamics.js), not ripple points (codex F1).
var CONTRACT_SEED_UNIT_EFFECT = {
  'business-closure': 'level'
};

/** engine.334: {key, kind} — ripples sharing a key share a unit; 'sum' adds, 'level' counts and takes the peak. */
function contractSeedUnit_(rp) {
  var eff = String((rp && rp.effectType) || '');
  if (Object.prototype.hasOwnProperty.call(CONTRACT_SEED_UNIT_EFFECT, eff)) {
    return { key: 'effect:' + eff, kind: CONTRACT_SEED_UNIT_EFFECT[eff] };
  }
  var mode = CONTRACT_SEED_UNIT[rp && rp.causeType] || 'level';
  if (mode === 'sum') return { key: 'cause', kind: 'sum' };
  return { key: 'effect:' + eff, kind: mode === 'effect' ? 'sum' : 'level' };
}

/**
 * engine.334: a cluster split into unit groups, the lead's group first, the rest in arrival order.
 * Each group: label (its first non-carryover effectType — engine.206's lead rule inside the group),
 * kind, n, figure (the sum for 'sum', the signed largest |magnitude| for 'level'; unrounded).
 */
function contractSeedUnitGroups_(group, lead) {
  var byKey = {};
  var keys = [];
  for (var i = 0; i < group.length; i++) {
    var rp = group[i];
    var u = contractSeedUnit_(rp);
    var ug = byKey[u.key];
    if (!ug) {
      ug = byKey[u.key] = { kind: u.kind, label: '', first: rp.effectType || rp.causeType, n: 0, figure: 0,
        causeType: rp.causeType || '', effectType: '', classFigure: 0, classN: 0 };
      keys.push(u.key);
    }
    if (!ug.label && rp.effectType !== 'carryover') ug.label = rp.effectType || rp.causeType;
    var m = Number(rp.magnitude) || 0;
    if (u.kind === 'sum') ug.figure += m;
    else if (Math.abs(m) > Math.abs(ug.figure)) ug.figure = m;
    ug.n++;
    // engine.340: the class reads this week's own effects only — a carryover is an earlier week's event
    if (rp.effectType !== 'carryover') {
      if (!ug.effectType) ug.effectType = rp.effectType || '';
      if (u.kind === 'sum') ug.classFigure += m;
      else if (Math.abs(m) > Math.abs(ug.classFigure)) ug.classFigure = m;
      ug.classN++;
    }
  }
  var leadKey = contractSeedUnit_(lead).key;
  var out = [byKey[leadKey]];
  for (var k = 0; k < keys.length; k++) {
    if (keys[k] !== leadKey) out.push(byKey[keys[k]]);
  }
  for (var g = 0; g < out.length; g++) {
    if (!out[g].label) out[g].label = out[g].first; // all carryover: as before
  }
  return out;
}

/** engine.334: one unit group as What text — a level seen more than once is a count, never a total. */
function contractSeedUnitText_(ug) {
  if (ug.kind === 'level' && ug.n > 1) return ug.label + ' ×' + ug.n;
  var f = ug.figure;
  return ug.label + (f ? ' ' + (f > 0 ? '+' : '') + (Math.round(f * 100) / 100) : '');
}

/**
 * Read THIS cycle's citizen events from LifeHistory_Log.
 * Returns [] on any failure — the seed still ships with cause data (fail-soft,
 * same discipline as recordRipple_).
 */
function contractSeedCycleEvents_(ctx, cycle) {
  var out = [];
  try {
    if (!ctx || !ctx.ss || typeof ctx.ss.getSheetByName !== 'function') return out;
    var log = ctx.ss.getSheetByName('LifeHistory_Log');
    if (!log || log.getLastRow() < 2) return out;
    var vals = log.getDataRange().getValues();
    var h = vals[0];
    var iPop = h.indexOf('POPID');
    var iName = h.indexOf('Name');
    var iTag = h.indexOf('EventTag');
    var iText = h.indexOf('EventText');
    var iHood = h.indexOf('Neighborhood');
    var iCyc = h.indexOf('Cycle');
    if (iPop < 0 || iCyc < 0) return out;
    for (var r = 1; r < vals.length; r++) {
      if (String(vals[r][iCyc]) !== String(cycle)) continue;
      out.push({
        popId: String(vals[r][iPop] || ''),
        name: String(iName >= 0 ? (vals[r][iName] || '') : ''),
        tag: String(iTag >= 0 ? (vals[r][iTag] || '') : ''),
        text: String(iText >= 0 ? (vals[r][iText] || '') : ''),
        hood: String(iHood >= 0 ? (vals[r][iHood] || '') : '')
      });
    }
  } catch (err) {
    try { if (typeof Logger !== 'undefined') Logger.log('contractSeedCycleEvents_ read failed: ' + err); } catch (ignored) {}
  }
  // engine.395 Task 2 (agy F1): this Cycle's lines still queued as LifeHistory_Log append intents (Phase 4's chaos
  // hits, Phase 5's lines) land on the sheet only at Phase 10 — read them from the queue too (the
  // processAdvancementIntake.js bumpPendingCellIntent_ precedent). Columns as the tab: stamp, POPID, Name, EventTag,
  // EventText, Neighborhood, Cycle.
  try {
    var ups = (ctx && ctx.persist && Array.isArray(ctx.persist.updates)) ? ctx.persist.updates : [];
    for (var u = 0; u < ups.length; u++) {
      var it = ups[u];
      if (!it || it.kind !== 'append' || it.tab !== 'LifeHistory_Log' || !Array.isArray(it.values)) continue;
      for (var v = 0; v < it.values.length; v++) {
        var row = it.values[v];
        if (!row || String(row[6]) !== String(cycle) || !row[1]) continue;
        out.push({ popId: String(row[1]), name: String(row[2] || ''), tag: String(row[3] || ''),
          text: String(row[4] || ''), hood: String(row[5] || '') });
      }
    }
  } catch (err2) {
    try { if (typeof Logger !== 'undefined') Logger.log('contractSeedCycleEvents_ queue read failed: ' + err2); } catch (ignored2) {}
  }
  return out;
}

function contractSeedNormHood_(name) {
  return String(name || '').toLowerCase().replace(/[^a-z]/g, '');
}

// Cause family → what a thematically-relevant citizen event looks like.
// Used to PREFER matching citizens/events; generic hood events remain the fallback.
var CONTRACT_SEED_EVENT_HINTS = {
  'crime': /crime|theft|break-?in|incident|police|patrol|safe|robber|vandal|siren/i,
  'initiative': /council|initiative|program|civic|vote|clinic|transit|fund|meeting/i,
  'sports': /game|playoff|team|stadium|ballpark|fan|score|inning/i,
  'economic-event': /work|job|shift|business|market|shop|hire|wage|customer|vendor/i,
  'migration': /moving|leave|leaving|goodbye|arriv|relocat|farewell/i,
  'edition-coverage': /read|paper|article|news|tribune|coverage/i,
  'coverage-reaction': /read|paper|article|news|tribune|coverage/i, // engine.332
  'city-event': /festival|market|night|concert|gallery|music|walk|series|fair|parade|celebrat/i,
  // engine.395 Task 2 (grok §2, agy F1): the car's own line beside the person it hit — its EventTag carries
  // `<dialTag>|chaos_cars|<vehicle>` (chaosCarsEngine.js writeCitizenEvent_)
  'chaos-event': /\|chaos_cars\|/i
};

/** One citizen object per POPID: {popId, name, events:[{tag,text,hood}]} */
function contractSeedCitizenIndex_(events) {
  var byPop = {};
  var hoodCitizens = {}; // hoodKey → [citizen] unique, insertion order
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (!ev.popId) continue;
    var c = byPop[ev.popId];
    if (!c) {
      c = byPop[ev.popId] = { popId: ev.popId, name: ev.name, events: [] };
      var hk = contractSeedNormHood_(ev.hood);
      if (hk) {
        if (!hoodCitizens[hk]) hoodCitizens[hk] = [];
        hoodCitizens[hk].push(c);
      }
    }
    c.events.push(ev);
  }
  return { byPop: byPop, hoodCitizens: hoodCitizens };
}

/** The citizen's single most cause-relevant event line. */
function contractSeedPickEvent_(citizen, causeType) {
  var hint = CONTRACT_SEED_EVENT_HINTS[causeType];
  if (hint) {
    for (var i = 0; i < citizen.events.length; i++) {
      var ev = citizen.events[i];
      if (hint.test(ev.tag) || hint.test(ev.text)) return ev;
    }
  }
  return citizen.events[0];
}

/**
 * Exact targets first, then a neighborhood draw (Grade 1 — Mike-direct
 * 2026-07-06, supersedes the earlier exact-only rule): a citizen does NOT
 * need to have received the event to testify — attach POPIDs from the seed's
 * neighborhood and the voice speaks from that citizen's own LifeHistory. The
 * event is disposable; the testimony is the asset. Exact engine targets
 * (targetScope 'citizen') still lead and are never displaced; the draw only
 * fills behind them up to CONTRACT_SEED_FILL_N (cap CONTRACT_SEED_MAX_CITIZENS).
 * Citywide / unknown-hood seeds draw across all citizens with events this
 * cycle. Draw order: unused-by-other-seeds first (cross-seed spread), via
 * ctx.rng when provided (deterministic replay), insertion order otherwise.
 * Exposure weighting is Grade 2; participation events are Grade 3 — see
 * docs/research/2026-07-06-city-citizen-seam-audit.md.
 */
function contractSeedPickCitizens_(index, targetPops, hood, causeType, usedPop, max, roll) {
  var picked = [];
  var seen = {};
  for (var i = 0; i < targetPops.length && picked.length < max; i++) {
    var c = index.byPop[targetPops[i]];
    if (c && !seen[c.popId]) { seen[c.popId] = true; picked.push(c); }
  }

  if (picked.length < CONTRACT_SEED_FILL_N) {
    var hk = contractSeedNormHood_(hood);
    var pool = (hk && hk !== 'citywide' && index.hoodCitizens[hk]) ? index.hoodCitizens[hk] : null;
    if (!pool) {
      pool = [];
      for (var pid in index.byPop) pool.push(index.byPop[pid]);
    }
    var unused = [];
    var reused = [];
    for (var u = 0; u < pool.length; u++) {
      if (seen[pool[u].popId]) continue;
      (usedPop[pool[u].popId] ? reused : unused).push(pool[u]);
    }
    var candidates = unused.concat(reused);
    while (picked.length < CONTRACT_SEED_FILL_N && candidates.length) {
      var at = (typeof roll === 'function') ? Math.floor(roll() * candidates.length) : 0;
      var drawn = candidates.splice(at, 1)[0];
      seen[drawn.popId] = true;
      picked.push(drawn);
    }
  }

  for (var p = 0; p < picked.length; p++) usedPop[picked[p].popId] = true;
  return picked;
}

// S313 journalist pre-match (Mike-direct): harvested from the retired hook
// deck's roster matching (storyHook.js makeHook -> rosterLookup). Deterministic
// roster work the engine does for free — a token-saving HINT for /sift, never
// direction (amends the v2 "row directs nothing" clause by Mike's ruling:
// suggestions ride the row; Mags still assigns). Domain -> signal map is the
// hook engine's domain fallback, restricted to contract-seed domains.
var CONTRACT_SEED_SIGNAL = {
  'HEALTH': 'civic', 'TRANSIT': 'civic', 'NEIGHBORHOOD': 'community', 'LIVES': 'human_interest', // engine.395
  'CIVIC': 'civic',
  'ECONOMIC': 'business',
  'SAFETY': 'crime',
  'SPORTS': 'sports',
  'COMMUNITY': 'community',
  'GENERAL': 'human_interest'
};

/** Roster pre-match for a seed domain. Fail-soft null when the rosterLookup
 *  globals are absent (Node tests) or matching throws — seed ships without.
 *  usageCounts (S329 engine.78c): recent-use tally passed to suggestStoryAngle_
 *  so a fixed domain vocabulary rotates instead of electing the same winner. */
function contractSeedJournalist_(domain, usageCounts, excludeNames) {
  try {
    if (typeof getThemeKeywordsForDomain_ !== 'function' ||
        typeof suggestStoryAngle_ !== 'function') return null;
    var themes = getThemeKeywordsForDomain_(domain, 'signal');
    return suggestStoryAngle_(themes, CONTRACT_SEED_SIGNAL[domain] || 'human_interest', usageCounts || null, excludeNames || null);
  } catch (e) {
    // infrastructure.22: a matcher that threw looked the same as "no match" — say so. The seed still ships without.
    Logger.log('contractSeedJournalist_: roster pre-match for ' + domain + ' threw (' + (e && e.message) + ') — seed ships with no suggestion');
    return null;
  }
}

/** S329 engine.78c: tally SuggestedJournalist over the deck's last 3 cycles so
 *  the pre-match rotates bylines instead of re-electing the same argmax winner
 *  (C101: P Slayer on every SPORTS metric seed). Header-name resolved (v4
 *  discipline — never positional). Fail-soft {} on any error: suggestion
 *  behavior degrades to pre-S329, never blocks the seed build. */
function contractSeedUsageTally_(ctx, cycle) {
  var tally = {};
  try {
    if (!ctx || !ctx.ss || typeof ctx.ss.getSheetByName !== 'function') return tally;
    var sheet = ctx.ss.getSheetByName('Story_Seed_Deck');
    if (!sheet || sheet.getLastRow() < 2) return tally;
    var vals = sheet.getDataRange().getValues();
    var head = vals[0];
    var iCycle = head.indexOf('Cycle');
    var iJourno = head.indexOf('SuggestedJournalist');
    if (iCycle < 0 || iJourno < 0) return tally;
    var floor = Number(cycle) - 3;
    for (var r = 1; r < vals.length; r++) {
      var c = Number(vals[r][iCycle]);
      if (!c || c < floor) continue;
      var name = String(vals[r][iJourno] || '').trim();
      if (!name) continue;
      tally[name] = (tally[name] || 0) + 1;
    }
  } catch (e) {
    try { Logger.log('contractSeedUsageTally_ fail-soft: ' + e); } catch (ig) {}
  }
  return tally;
}

/**
 * Backdrop entity index (S313, Mike-direct): Business_Ledger + Faith_Organizations
 * keyed by neighborhood, so a neighborhood seed can attach the entities that are
 * ALSO in that neighborhood — backdrop available to the story, canon built through
 * usage (same Grade-1 move as the citizen draw). Fail-soft per sheet, same
 * discipline as contractSeedCycleEvents_ — a missing tab never blocks the seed.
 */
function contractSeedBackdropIndex_(ctx) {
  var idx = { bizByHood: {}, bizById: {}, faithByHood: {}, programsByHood: {} };
  if (!ctx || !ctx.ss || typeof ctx.ss.getSheetByName !== 'function') return idx;
  try {
    var bs = ctx.ss.getSheetByName('Business_Ledger');
    if (bs && bs.getLastRow() > 1) {
      var bv = bs.getDataRange().getValues();
      var bh = bv[0];
      var iBid = bh.indexOf('BIZ_ID');
      var iBname = bh.indexOf('Name');
      var iBhood = bh.indexOf('Neighborhood');
      if (iBid >= 0 && iBname >= 0 && iBhood >= 0) {
        for (var r = 1; r < bv.length; r++) {
          var bid = String(bv[r][iBid] || '');
          var bname = String(bv[r][iBname] || '');
          if (!bid && !bname) continue;
          var biz = { key: bid || bname, id: bid, name: bname };
          if (bid) idx.bizById[bid] = biz;
          var bhk = contractSeedNormHood_(bv[r][iBhood]);
          if (bhk) {
            if (!idx.bizByHood[bhk]) idx.bizByHood[bhk] = [];
            idx.bizByHood[bhk].push(biz);
          }
        }
      }
    }
  } catch (e1) {
    try { if (typeof Logger !== 'undefined') Logger.log('contractSeedBackdropIndex_ Business_Ledger read failed: ' + e1); } catch (ig1) {}
  }
  try {
    var fsh = ctx.ss.getSheetByName('Faith_Organizations');
    if (fsh && fsh.getLastRow() > 1) {
      var fv = fsh.getDataRange().getValues();
      var fh = fv[0];
      var iOrg = fh.indexOf('Organization');
      var iFhood = fh.indexOf('Neighborhood');
      var iStatus = fh.indexOf('ActiveStatus');
      if (iOrg >= 0 && iFhood >= 0) {
        for (var f = 1; f < fv.length; f++) {
          var org = String(fv[f][iOrg] || '');
          if (!org) continue;
          if (iStatus >= 0 && /inactive|closed|defunct/i.test(String(fv[f][iStatus] || ''))) continue;
          var fhk = contractSeedNormHood_(fv[f][iFhood]);
          if (fhk) {
            if (!idx.faithByHood[fhk]) idx.faithByHood[fhk] = [];
            idx.faithByHood[fhk].push({ key: org, name: org, kind: 'faith' });
          }
        }
      }
    }
  } catch (e2) {
    try { if (typeof Logger !== 'undefined') Logger.log('contractSeedBackdropIndex_ Faith_Organizations read failed: ' + e2); } catch (ig2) {}
  }
  try {
    // T2 (research.24): Community_Programs — canon programs (galas, youth
    // leagues, academies) join the OtherEntities backdrop pool beside faith.
    var psh = ctx.ss.getSheetByName('Community_Programs');
    if (psh && psh.getLastRow() > 1) {
      var pv = psh.getDataRange().getValues();
      var ph = pv[0];
      var iPname = ph.indexOf('Name');
      var iPhood = ph.indexOf('Neighborhood');
      var iPstatus = ph.indexOf('Status');
      if (iPname >= 0 && iPhood >= 0) {
        for (var p = 1; p < pv.length; p++) {
          var pname = String(pv[p][iPname] || '');
          if (!pname) continue;
          if (iPstatus >= 0 && String(pv[p][iPstatus] || '').toLowerCase() !== 'active') continue;
          var phk = contractSeedNormHood_(pv[p][iPhood]);
          if (phk) {
            if (!idx.programsByHood[phk]) idx.programsByHood[phk] = [];
            idx.programsByHood[phk].push({ key: pname, name: pname, kind: 'program' });
          }
        }
      }
    }
  } catch (e3) {
    try { if (typeof Logger !== 'undefined') Logger.log('contractSeedBackdropIndex_ Community_Programs read failed: ' + e3); } catch (ig3) {}
  }
  return idx;
}

/**
 * Backdrop draw (S313): fill behind exact targets from the seed's neighborhood
 * pool, up to fillN entries. Real-neighborhood pools only — the caller passes no
 * pool for citywide seeds (an arbitrary citywide business has no story
 * connection; citizens differ because they carry their own event lines).
 * Unused-by-other-seeds first (cross-seed spread), ctx.rng when provided
 * (deterministic replay), insertion order otherwise. Never displaces exacts.
 */
function contractSeedBackdropDraw_(pool, excludeKeys, used, fillN, roll) {
  var out = [];
  if (!pool || !pool.length || fillN <= 0) return out;
  var unused = [];
  var reused = [];
  for (var i = 0; i < pool.length; i++) {
    var p = pool[i];
    if (excludeKeys[p.key]) continue;
    (used[p.key] ? reused : unused).push(p);
  }
  var candidates = unused.concat(reused);
  while (out.length < fillN && candidates.length) {
    var at = (typeof roll === 'function') ? Math.floor(roll() * candidates.length) : 0;
    var drawn = candidates.splice(at, 1)[0];
    used[drawn.key] = true;
    out.push(drawn);
  }
  return out;
}

/**
 * Phase-7 entry. Joins S.rippleEvents (causes) with this cycle's LifeHistory
 * events (people) into S.contractSeeds. Clusters same-family causes per T5.
 */
function buildContractSeeds_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  var cycle = S.cycleId || S.cycle || (ctx.config && ctx.config.cycleCount) || 0;
  var ripples = S.rippleEvents || [];
  var events = contractSeedCycleEvents_(ctx, cycle);

  // Index citizen events: one citizen object per POPID, hood pools for fallback.
  var index = contractSeedCitizenIndex_(events);
  var usedPop = {}; // cross-seed spread — same hood's seeds name different people

  // S313 backdrop entities: businesses + faith orgs keyed by neighborhood.
  var backdrop = contractSeedBackdropIndex_(ctx);
  var usedBiz = {};   // cross-seed spread, same as usedPop
  var usedOther = {}; // shared across faith + programs (one OtherEntities pool)

  // S329 engine.78c: byline rotation — seed the tally from the deck's last 3
  // cycles, then increment in-cycle so multiple same-domain seeds this cycle
  // also spread across the roster instead of stacking on one name.
  var journoTally = contractSeedUsageTally_(ctx, cycle);
  var hintWins = {};   // S331: in-cycle SuggestedJournalist emissions per name
  var hintTotal = 0;   // S331: total non-blank hints emitted this cycle

  // Cluster ripples by causeType + neighborhood (T5 family grouping).
  var clusters = {};
  var order = [];
  for (var j = 0; j < ripples.length; j++) {
    var r = ripples[j];
    var key = (r.causeType || 'unknown') + '|' + contractSeedNormHood_(r.neighborhood || 'citywide');
    // engine.332: one row per covered beat — every beat's reaction is citywide.
    if (r.causeType === 'coverage-reaction') key += '|' + (r.causeId || '');
    // engine.340 Task 3: an initiative reaching more than one hood carries a blank neighborhood
    // (applyInitiativeImplementationEffects.js); each initiative is its own seed, never merged citywide.
    if (r.causeType === 'initiative-implementation' && !String(r.neighborhood || '').trim()) key += '|' + (r.causeId || '');
    // engine.395 Task 1: one chaos row per hood per desk (a blaze and an arrest on one block are two desks' leads)
    if (r.causeType === 'chaos-event') key += '|' + (r.chaosDesk || 'safety');
    if (!clusters[key]) { clusters[key] = []; order.push(key); }
    clusters[key].push(r);
  }

  var seeds = [];
  var unlistedKinds = {}; // engine.340: one Engine_Errors row per unruled kind per Cycle
  var majorCount = 0;
  var textureCount = 0;

  for (var k = 0; k < order.length; k++) {
    var group = clusters[order[k]];
    var lead = group[0];
    // engine.206: a restored carryover sits first in S.economicRipples, so a hood's economic
    // seed read 'carryover +N' with the week's own cause buried inside it. The first birth leads.
    for (var li = 0; li < group.length; li++) {
      if (group[li].effectType !== 'carryover') { lead = group[li]; break; }
    }
    var unitGroups = contractSeedUnitGroups_(group, lead); // engine.334: no sum crosses a unit
    var causeLines = [];
    var targetPops = [];
    var businesses = [];
    var otherEntities = [];

    for (var g = 0; g < group.length; g++) {
      var rp = group[g];
      var line = (rp.causeDetail || (rp.causeType + (rp.causeId ? ' ' + rp.causeId : '')));
      if (causeLines.indexOf(line) < 0) causeLines.push(line);

      var tids = rp.targetIds || [];
      for (var t = 0; t < tids.length; t++) {
        var tid = String(tids[t]);
        if (rp.targetScope === 'citizen' && targetPops.indexOf(tid) < 0) {
          targetPops.push(tid);
        } else if (rp.targetScope === 'business' && businesses.indexOf(tid) < 0) {
          businesses.push(tid);
        } else if (rp.targetScope !== 'citizen' && rp.targetScope !== 'business' &&
                   rp.targetScope !== 'neighborhood' && rp.targetScope !== 'citywide' &&
                   otherEntities.indexOf(tid) < 0) {
          otherEntities.push(tid);
        }
      }
    }

    // Exact-target citizens first; else the engine's own events in that
    // neighborhood this cycle (cause-relevant events preferred, citizens not
    // already named by another seed preferred — never invented).
    var picked = contractSeedPickCitizens_(
      index, targetPops, lead.neighborhood, lead.causeType, usedPop, CONTRACT_SEED_MAX_CITIZENS,
      (typeof ctx.rng === 'function') ? ctx.rng : null);

    // engine.340: major when any one unit is big for its own kind (engine.334: merging never demotes an
    // effect, unlike units never add up to a promotion; the cluster's size is no bar — engine.340).
    // A kind with no rule writes texture and one Engine_Errors row per kind per Cycle.
    var isMajor = false;
    for (var ui = 0; ui < unitGroups.length && !isMajor; ui++) {
      var uMajor = contractSeedIsMajor_(unitGroups[ui]);
      if (uMajor === null) {
        var uk = unitGroups[ui].causeType + '|' + unitGroups[ui].effectType;
        if (!unlistedKinds[uk]) {
          unlistedKinds[uk] = true;
          if (typeof logEngineError_ === 'function') {
            logEngineError_(ctx, 'Phase7-SeedClass', new Error('engine.340: ripple kind ' + uk +
              ' has no class rule in CONTRACT_SEED_CLASS — its seed written as texture'));
          }
        }
      } else if (uMajor) {
        isMajor = true;
      }
    }
    if (isMajor) majorCount++; else textureCount++;

    // S313 backdrop fill — same Grade-1 move as citizens: the entities that are
    // ALSO in the seed's neighborhood attach as backdrop the story can use.
    // Exact ripple targets lead (name-resolved via Business_Ledger when known,
    // passed through verbatim otherwise) and are never displaced; the draw only
    // fills behind them. Citywide / unknown-hood seeds get no backdrop draw.
    var hoodKey = contractSeedNormHood_(lead.neighborhood || '');
    var isRealHood = hoodKey && hoodKey !== 'citywide';
    var rollFn = (typeof ctx.rng === 'function') ? ctx.rng : null;

    var bizLabels = [];
    var seenBizKeys = {};
    for (var xb = 0; xb < businesses.length; xb++) {
      var exactBiz = backdrop.bizById[businesses[xb]];
      seenBizKeys[businesses[xb]] = true;
      if (exactBiz) {
        seenBizKeys[exactBiz.key] = true;
        bizLabels.push((exactBiz.id ? exactBiz.id + ' ' : '') + exactBiz.name);
      } else {
        bizLabels.push(businesses[xb]);
      }
    }
    if (isRealHood) {
      var bizFill = contractSeedBackdropDraw_(
        backdrop.bizByHood[hoodKey], seenBizKeys, usedBiz,
        CONTRACT_SEED_FILL_BIZ - bizLabels.length, rollFn);
      for (var db = 0; db < bizFill.length; db++) {
        bizLabels.push((bizFill[db].id ? bizFill[db].id + ' ' : '') + bizFill[db].name);
      }
    }

    var otherLabels = otherEntities.slice(); // exact non-biz scopes pass through
    var seenOtherKeys = {};
    for (var xo = 0; xo < otherEntities.length; xo++) seenOtherKeys[otherEntities[xo]] = true;
    if (isRealHood) {
      var otherPool = (backdrop.faithByHood[hoodKey] || []).concat(backdrop.programsByHood[hoodKey] || []);
      var otherFill = contractSeedBackdropDraw_(
        otherPool, seenOtherKeys, usedOther,
        CONTRACT_SEED_FILL_OTHER - otherLabels.length, rollFn);
      for (var df = 0; df < otherFill.length; df++) {
        otherLabels.push(otherFill[df].name + ' (' + (otherFill[df].kind || 'faith') + ')');
      }
    }

    var seedDomain = lead.causeType === 'coverage-reaction'
      ? contractSeedCoverageDomain_(lead.causeId)
      : (lead.causeType === 'chaos-event' && CHAOS_DESK_DOMAIN[lead.chaosDesk]) ? CHAOS_DESK_DOMAIN[lead.chaosDesk] // engine.395
      : (CONTRACT_SEED_DOMAIN[lead.causeType] || 'GENERAL');
    var isChaos = lead.causeType === 'chaos-event';
    var chaosBad = false;
    for (var cb = 0; isChaos && cb < group.length; cb++) if (group[cb].moodNegative) chaosBad = true;
    // S331 engine.80b/c: in-cycle hint cap — one name may take at most 25% of
    // this cycle's seeds (floor 2; denominator = seeds built so far, matching
    // checkBylineCadence's %-of-cycle metric). The 78c penalty cap (max -4)
    // prevents lockout but cannot suppress a raw theme-score lead > 4: bench
    // C110 fired 21 COMMUNITY seeds and Maria Keen (raw 8, capped to 4) took
    // 20/40 = 50%. Capped names are EXCLUDED from scoring (79c) rather than
    // blanked after the fact (80b bench C111: discard-not-exclude starved
    // COMMUNITY to 13/16 blank while Sharon Okafor sat eligible behind the
    // capped winner). Next-best / signal fallback surfaces; blank only when
    // nobody eligible clears the floor — the deck column is a HINT.
    var hintCapN = Math.max(2, Math.floor((seeds.length + 1) * 0.25)); // floor, not ceil — ceil let a name land 10/39 = 25.6%, a hair over checkBylineCadence's strict 25% (bench C112)
    var cappedNames = {};
    for (var hn in hintWins) {
      if (hintWins[hn] >= hintCapN) cappedNames[hn] = true;
    }
    var match = contractSeedJournalist_(seedDomain, journoTally, cappedNames); // S313 pre-match, fail-soft; S329 rotation
    if (match && match.journalist) {
      journoTally[match.journalist] = (journoTally[match.journalist] || 0) + 1;
      hintWins[match.journalist] = (hintWins[match.journalist] || 0) + 1;
      hintTotal += 1;
    }
    seeds.push({
      seedId: contractSeedHash_(cycle + '|' + order[k] + '|' + lead.causeId),
      cycle: cycle,
      causeType: lead.causeType, // engine.332: not a deck column; compactContractSeeds_ reads it
      moodNegative: chaosBad,    // engine.395: not a deck column; a bad chaos hit carries to mood as SAFETY
      desk: CONTRACT_SEED_DESK[seedDomain] || 'civic',
      domain: seedDomain,
      neighborhood: lead.neighborhood || 'Citywide',
      what: unitGroups.map(contractSeedUnitText_).join('; ') +
            (group.length > 1 ? ' (' + group.length + ' related effects this cycle)' : '') +
            (isChaos && !targetPops.length ? ' · drawn' : ''), // engine.395 Task 2: the event named no one; the people are a draw (seedRecord.js says so)
      why: causeLines.join(' | '),
      citizens: picked.map(function (p) { return p.popId + ' ' + p.name; }).join('; '),
      citizenEvents: picked.map(function (p) {
        var ev = contractSeedPickEvent_(p, lead.causeType);
        return p.name + ' — ' + ev.text;
      }).join(' | '),
      businesses: bizLabels.join('; '),
      otherEntities: otherLabels.join('; '),
      magnitude: Math.round(unitGroups[0].figure * 100) / 100, // the lead's unit: its sum, or a level's peak
      trend: contractSeedTrend_(lead),
      seedClass: isMajor ? 'major' : 'texture',
      suggestedJournalist: match && match.journalist ? match.journalist : '',
      suggestedAngle: match && match.angle ? match.angle : '',
      matchConfidence: match && match.confidence ? match.confidence : ''
    });
  }

  S.contractSeeds = seeds;
  try {
    if (typeof Logger !== 'undefined') {
      var containerId = '';
      try { containerId = (ctx.ss && typeof ctx.ss.getId === 'function') ? ctx.ss.getId() : ''; } catch (ig2) {}
      Logger.log('buildContractSeeds_: ' + seeds.length + ' seeds (' + majorCount +
        ' major / ' + textureCount + ' texture) from ' + ripples.length +
        ' ripples + ' + events.length + ' citizen events, cycle ' + cycle +
        (containerId ? ' | container=' + containerId : ''));
    }
  } catch (ignored) {}
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CHAOS_DESK_DOMAIN: CHAOS_DESK_DOMAIN, CONTRACT_SEED_DESK: CONTRACT_SEED_DESK, // engine.395
    buildContractSeeds_: buildContractSeeds_,
    contractSeedCycleEvents_: contractSeedCycleEvents_,
    contractSeedIsMajor_: contractSeedIsMajor_,
    contractSeedClassRule_: contractSeedClassRule_,
    CONTRACT_SEED_CLASS: CONTRACT_SEED_CLASS,
    CONTRACT_SEED_CLASS_EFFECT: CONTRACT_SEED_CLASS_EFFECT,
    contractSeedUnit_: contractSeedUnit_,
    contractSeedUnitGroups_: contractSeedUnitGroups_,
    CONTRACT_SEED_UNIT: CONTRACT_SEED_UNIT,
    contractSeedTrend_: contractSeedTrend_,
    contractSeedHash_: contractSeedHash_,
    contractSeedCoverageDomain_: contractSeedCoverageDomain_,
    CONTRACT_SEED_DOMAIN: CONTRACT_SEED_DOMAIN,
    CONTRACT_SEED_DESK: CONTRACT_SEED_DESK,
    CONTRACT_SEED_COVERAGE_DOMAIN: CONTRACT_SEED_COVERAGE_DOMAIN
  };
}
