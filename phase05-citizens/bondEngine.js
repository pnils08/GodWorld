/**
 * ============================================================================
 * BOND ENGINE V2.7
 * ============================================================================
 *
 * Manages citizen relationships with calendar awareness.
 *
 * v2.7 Fixes:
 * - Ledger bloat fix: lastUpdate only stamped for meaningful changes
 *   (status change, type change, or intensity delta >= 2.0)
 * - Routine intensity ticks still apply to master state but don't
 *   trigger Relationship_Bond_Ledger rows (~90% write reduction)
 *
 * v2.6 Fixes:
 * - Replaced all Math.random() calls with ctx.rng for deterministic randomness
 * - Each ctx-receiving function initializes rng fallback: ctx.rng || Math.random
 * - generateBondId_ now accepts ctx parameter for deterministic ID generation
 *
 * v2.6 (ENGINE_REPAIR Row 33, S301):
 * - Lookups renamed to ctx._bondNameLookup / ctx._bondIdToName — the old
 *   ctx.citizenLookup name COLLIDED with the canonical popId-keyed lookup
 *   built by generateCitizensEvents_ (this engine's name-keyed shape, built
 *   first at Phase5-Bonds, made the events engine skip its build → blank
 *   LifeHistory_Log names + broken popId consumers in Phase 7).
 * - Runs AFTER Phase5-Promotions now (godWorldEngine2 reorder) so the
 *   S.citizenEvents pool published by generateCitizensEvents_ exists —
 *   detectNewBonds_ had never landed a bond (pool empty since landing).
 *
 * v2.5 Fixes:
 * - Added Simulation_Ledger fallback when Citizen_Directory doesn't exist
 * - New ctx._bondIdToName map for ID-to-name resolution
 * - Ensures the name lookup is populated even without Citizen_Directory sheet
 *
 * v2.4 Fixes:
 * - Citizen name/id resolver: handles id-based sources correctly
 * - Neighbor decay condition fixed (was backwards)
 * - Confrontation intensity now clamped after reduction
 * - bondExists_ optimized with O(1) set lookup
 * - Festival bonds only trigger for holidays with mapped neighborhoods
 * - Neighborhoods stored on ctx.neighborhoodList (not global)
 * - Cache header lookup made defensive
 * - Version strings corrected
 *
 * v2.3 Enhancements:
 * - Dynamic neighborhood loading from Neighborhood_Map sheet
 * - Removed hardcoded OAKLAND_NEIGHBORHOODS_BOND array
 * - Uses ctx.cache for efficient sheet access
 *
 * v2.2 Enhancements:
 * - Festival/celebration days spark more alliance/community bonds
 * - Holiday gatherings boost neighbor bond formation
 * - Sports seasons boost sports-related rivalry formation
 * - First Friday boosts professional/cultural bonds in arts districts
 * - Creation Day boosts community/neighbor bonds
 * - Calendar-specific bond origins
 * - Calendar context in bond summary and ledger
 * - Aligned with GodWorld Calendar v1.0
 *
 * Previous features (v2.1):
 * - Fallback population of cycleActiveCitizens
 * - Citizen_Directory lookup
 * - Diagnostic logging
 *
 * DEPENDENCIES:
 * - Citizen_Directory sheet (for citizenLookup)
 * - Neighborhood_Map sheet (for neighborhood list)
 * - ctx.summary.citizenEvents OR ctx.summary.storySeeds OR eventArcs
 *
 * ============================================================================
 */


// ============================================================
// BOND TYPES & CONSTANTS
// ============================================================

var BOND_TYPES = {
  RIVALRY: 'rivalry',
  ALLIANCE: 'alliance',
  TENSION: 'tension',
  MENTORSHIP: 'mentorship',
  ROMANTIC: 'romantic',
  PROFESSIONAL: 'professional',
  NEIGHBOR: 'neighbor',
  FESTIVAL: 'festival',      // v2.2: Festival connection
  SPORTS_RIVAL: 'sports_rival', // v2.2: Sports rivalry
  // engine.59 (S320): these types existed as sheet literals (174 friendship /
  // 72 family rows) but never as enum keys — so P5's romance flip compared
  // bondType === undefined and could NEVER fire. Third latent P5 bug found
  // by the autonomous fire loop (after threshold-unreachable and the
  // LifeHistory arg shift).
  FRIENDSHIP: 'friendship',
  FAMILY: 'family'
};

var BOND_ORIGINS = {
  CAREER_OVERLAP: 'career_overlap',
  NEIGHBORHOOD: 'neighborhood',
  ROMANTIC_TRIANGLE: 'romantic_triangle',
  IDEOLOGICAL: 'ideological',
  MENTOR_PROTEGE: 'mentor_protege',
  RANDOM_ENCOUNTER: 'random_encounter',
  ARC_PROXIMITY: 'arc_proximity',
  DOMAIN_CLUSTER: 'domain_cluster',
  // v2.2: Calendar-specific origins
  FESTIVAL_ENCOUNTER: 'festival_encounter',
  HOLIDAY_GATHERING: 'holiday_gathering',
  SPORTS_SEASON: 'sports_season',
  FIRST_FRIDAY: 'first_friday',
  CREATION_DAY: 'creation_day',
  PARADE_PROXIMITY: 'parade_proximity',
  // Bonds minted from published canon by scripts/mintCanonBonds.js — the return
  // edge in ENGINE_CRON_LOOP. Registered here in the same commit as the first
  // mint because engine.59 is the scar for sheet literals with no enum key:
  // friendship/family sat in the sheet for 100+ cycles without one, so the
  // romance flip compared bondType === undefined and could never fire.
  CANON: 'canon'
};

var BOND_STATUS = {
  ACTIVE: 'active',
  DORMANT: 'dormant',
  RESOLVED: 'resolved',
  SEVERED: 'severed'
};

// engine.148 P3: arts hoods and festival hosts are Neighborhood_Map.Scenes tags
// (`arts`, `<Holiday>:weight`) — read per cycle in detectNewBonds_, no literal.


// ============================================================
// NEIGHBORHOOD LOADER (v2.3)
// ============================================================

/**
 * Loads neighborhood names from Neighborhood_Map sheet.
 * Uses ctx.cache if available, falls back to direct sheet access.
 * Returns array of neighborhood names.
 */
function loadNeighborhoodsFromSheet_(ctx) {
  var neighborhoods = [];

  // Try cache first (v2.10+)
  if (ctx.cache) {
    var cached = ctx.cache.getData('Neighborhood_Map');
    if (cached.exists && cached.values && cached.values.length > 1) {
      // v2.4: Defensive header lookup
      var header = cached.header || cached.values[0] || [];
      var nhIdx = -1;
      for (var h = 0; h < header.length; h++) {
        if (header[h] === 'Neighborhood') {
          nhIdx = h;
          break;
        }
      }
      if (nhIdx >= 0) {
        var startRow = cached.header ? 0 : 1; // Skip header row if values[0] is header
        if (cached.header) startRow = 0;
        for (var r = startRow; r < cached.values.length; r++) {
          var nh = (cached.values[r][nhIdx] || '').toString().trim();
          if (nh && neighborhoods.indexOf(nh) < 0) {
            neighborhoods.push(nh);
          }
        }
      }
    }
  }

  // Fallback to direct sheet access
  if (neighborhoods.length === 0 && ctx.ss) {
    var sheet = ctx.ss.getSheetByName('Neighborhood_Map');
    if (sheet) {
      var values = sheet.getDataRange().getValues();
      if (values.length > 1) {
        var header = values[0];
        var nhIdx = -1;
        for (var hi = 0; hi < header.length; hi++) {
          if (header[hi] === 'Neighborhood') {
            nhIdx = hi;
            break;
          }
        }
        if (nhIdx >= 0) {
          for (var r = 1; r < values.length; r++) {
            var nh = (values[r][nhIdx] || '').toString().trim();
            if (nh && neighborhoods.indexOf(nh) < 0) {
              neighborhoods.push(nh);
            }
          }
        }
      }
    }
  }

  // engine.99 Cohort 2 — fail loud, no embedded fallback (ADR-0016). The old
  // default list here was a THIRD 12-hood variant (Adams Point/Grand Lake in
  // place of Uptown/KONO) — exactly the drift class this migration retires.
  if (neighborhoods.length === 0) {
    throw new Error('loadNeighborhoodsFromSheet_: no neighborhoods found in sheet — refusing embedded-list fallback (ADR-0016).');
  }

  return neighborhoods;
}


// ============================================================
// v2.4: CITIZEN NAME RESOLVER
// ============================================================

/**
 * Resolves a raw citizen identifier to a canonical name key.
 * Handles cases where arcs/seeds store IDs instead of names.
 */
function resolveCitizenName_(ctx, raw) {
  if (!raw) return '';
  var s = raw.toString().trim();
  if (!s) return '';

  // If it's already a valid name key in citizenLookup, use it
  if (ctx._bondNameLookup && ctx._bondNameLookup[s]) {
    return s;
  }

  // If we have an id-to-name map, try that
  if (ctx._bondIdToName && ctx._bondIdToName[s]) {
    return ctx._bondIdToName[s];
  }

  // Fallback: return as-is (may not resolve in lookup, but at least tracked)
  return s;
}


// ============================================================
// v2.4: BOND KEY SET (O(1) lookup)
// ============================================================

/**
 * Builds a set of bond keys for O(1) existence checks.
 */
function buildBondKeySet_(bonds) {
  var set = {};
  for (var i = 0; i < (bonds || []).length; i++) {
    var b = bonds[i];
    if (!b) continue;
    var a = b.citizenA;
    var c = b.citizenB;
    if (!a || !c) continue;
    var k = a < c ? (a + '|' + c) : (c + '|' + a);
    set[k] = true;
  }
  return set;
}

/**
 * Gets the bond key for a pair of citizens.
 */
function getBondKey_(citizenA, citizenB) {
  return citizenA < citizenB ? (citizenA + '|' + citizenB) : (citizenB + '|' + citizenA);
}


// ============================================================
// MAIN ENGINE
// ============================================================

// engine.356 (builder 2026-11-24: "the cleaner way is to have the 'variants' outside of the code into
// world_config"): the bond engine's weekly numbers live on World_Config (seeded at the values the code
// held, ENGINE356_CONFIG_SEEDS). Read once a run; a missing, blank or non-numeric cell stops the phase
// with its name — there is no in-code copy to fall back on.
var BOND_DIAL_KEYS_ = ['bondWeeklyRival', 'bondWeeklySportsRival', 'bondWeeklyAlliance', 'bondWeeklyMentor', 'bondWeeklyFestival',
  'bondWeeklyFriend', 'bondWeeklyUpkeep', 'bondFadeOneAbsent', 'bondFadeBothAbsent', 'bondEncounterChance', 'bondDeepenAt',
  'bondRomanceAt', 'bondRomanceChance', 'bondRomanceStepChance', 'bondRomanceStepChanceApart', 'bondRomanceStep', 'bondMarriageAt',
  'bondFromMomentCoworker', 'bondFromMomentHousemate',
  'bondRomanceCarry', 'bondFeudEndChance', 'bondFeudTruceShare', 'bondFeudSeverShare', 'bondFeudAllyShare', 'bondAllyBoostScale', 'bondRomanceStepChanceOffRecord'];   // engine.397
var BOND_DIALS_ = null;
function loadBondDials_(ctx) {
  var cfg = (ctx && ctx.config) || {}, out = {}, bad = [];
  for (var i = 0; i < BOND_DIAL_KEYS_.length; i++) {
    var k = BOND_DIAL_KEYS_[i], v = cfg[k];
    var n = (v === undefined || v === null || typeof v === 'boolean' || String(v).trim() === '') ? NaN : Number(v);
    if (!isFinite(n) || n < 0) bad.push(k); else out[k] = n;
  }
  if (bad.length) throw new Error('loadBondDials_: World_Config missing, blank or not a number: ' + bad.join(', ') + ' — ensureEngine356Config_ seeds them');
  BOND_DIALS_ = out;
  return out;
}
function bondDial_(key) {
  if (!BOND_DIALS_) throw new Error('bondDial_: ' + key + ' read before loadBondDials_ — the bond engine runs from runBondEngine_');
  if (!(key in BOND_DIALS_)) throw new Error('bondDial_: unknown key ' + key);
  return BOND_DIALS_[key];
}

function runBondEngine_(ctx) {
  var S = ctx.summary || {};
  loadBondDials_(ctx);

  // v2.4: Load neighborhoods to ctx (not global)
  ctx.neighborhoodList = loadNeighborhoodsFromSheet_(ctx);
  Logger.log('runBondEngine_ v2.4: Loaded ' + ctx.neighborhoodList.length + ' neighborhoods from Neighborhood_Map');

  // Initialize bonds array if needed
  ctx.summary.relationshipBonds = ctx.summary.relationshipBonds || [];

  // v2.4: Build bond key set for O(1) lookups
  ctx._bondKeySet = buildBondKeySet_(ctx.summary.relationshipBonds.concat(ctx.summary.relationshipBondsSevered || []));   // engine.397: a severed pair stays known

  // v2.2: Get calendar context
  var calendarContext = {
    holiday: S.holiday || 'none',
    holidayPriority: S.holidayPriority || 'none',
    isFirstFriday: S.isFirstFriday || false,
    isCreationDay: S.isCreationDay || false,
    sportsSeason: S.sportsSeason || 'off-season'
  };
  ctx.bondCalendarContext = calendarContext;

  // v2.1: Ensure we have the data we need
  var dataReady = ensureBondEngineData_(ctx);
  if (!dataReady) {
    Logger.log('runBondEngine_ v2.4: Insufficient data, skipping bond processing');
    return;
  }

  // Step 1: Update existing bonds (with calendar modifiers)
  updateExistingBonds_(ctx);

  // Step 1.5 (engine.356 cut B): a coworker or housemate with no bond who shared a moment gets one.
  bondsFromSharedMoments_(ctx);

  // Step 2: Detect new potential bonds (with calendar awareness)
  var newBonds = detectNewBonds_(ctx);

  // Step 3: Add new bonds (with duplicate check via set)
  for (var i = 0; i < newBonds.length; i++) {
    var bond = newBonds[i];
    var key = getBondKey_(bond.citizenA, bond.citizenB);
    if (!ctx._bondKeySet[key]) {
      ctx.summary.relationshipBonds.push(bond);
      ctx._bondKeySet[key] = true; // Add to set
      Logger.log('runBondEngine_ v2.4: Created bond ' + bond.citizenA + ' <-> ' + bond.citizenB + ' (' + bond.bondType + ')');
    }
  }

  // Step 3.5 (engine.57 P5): romance, marriage, and triangle-born hate.
  // Physics only — no caps, no quotas. What matures, marries; what collides,
  // feuds. Weddings live HERE now (Mike: "marriage comes from bonds not
  // events"); the generationalEventsEngine dice path is retired.
  processRomanceAndMarriage_(ctx);
  // engine.66b (S324, Mike-direct): GC marriage lottery DISABLED — a chance
  // roll that hands a single citizen a random Tier-5 body is a forced
  // marriage; no bond established it, nothing maintained it. Marriage now
  // comes ONLY from processRomanceAndMarriage_ (established + sustained
  // bonds). Function retained for reversibility (Path B no-grow pattern).
  // processGCMarriageLottery_(ctx); // engine.59 — the lottery door
  processGCCourtship_(ctx); // engine.66f — courtship with the waiting room (bond-grown, nothing instant)
  processFaithJoins_(ctx); // engine.67 step 9b — faith grows through lived exposure, chooses a ledger
  detectTriangleRivalries_(ctx);

  // Step 4: Check for confrontation triggers
  var confrontations = checkConfrontationTriggers_(ctx);
  ctx.summary.pendingConfrontations = confrontations;

  // Step 5 moved (engine.397): applyAllianceBenefits_ runs at Phase5-AllianceBenefits, before its two readers
  // (Phase5-Relationships, Phase5-CitizenEvents) — here it ran after both and the boost never applied.

  // Step 6: Generate bond summary for packet (with calendar context)
  generateBondSummary_(ctx);

  Logger.log('runBondEngine_ v2.4: Complete. Total bonds: ' + ctx.summary.relationshipBonds.length + ' | Calendar: ' + calendarContext.holiday);
}


// ============================================================
// v2.1: DATA POPULATION
// ============================================================

/**
 * Ensures ctx has the data needed for bond detection.
 * Returns true if we have enough data to proceed.
 */
function ensureBondEngineData_(ctx) {
  var S = ctx.summary || {};
  var diagnostics = {
    cycleActiveCitizens: 0,
    citizenLookup: 0,
    sources: []
  };

  // ─────────────────────────────────────────────────────────────
  // POPULATE cycleActiveCitizens (v2.4: with name resolver)
  // ─────────────────────────────────────────────────────────────
  if (!S.cycleActiveCitizens || S.cycleActiveCitizens.length === 0) {
    ctx.summary.cycleActiveCitizens = [];

    // Source 1: citizenEvents
    var citizenEvents = S.citizenEvents || [];
    for (var i = 0; i < citizenEvents.length; i++) {
      var ev = citizenEvents[i];
      if (!ev) continue;
      var name = ev.citizenName || ev.citizen || ev.name || '';
      var resolved = resolveCitizenName_(ctx, name);
      if (resolved && ctx.summary.cycleActiveCitizens.indexOf(resolved) === -1) {
        ctx.summary.cycleActiveCitizens.push(resolved);
      }
    }
    if (citizenEvents.length > 0) diagnostics.sources.push('citizenEvents');

    // Source 2 (storySeeds) removed — engine.395 Task 4 (grok §6, agy F4): Phase 7 writes S.storySeeds after this
    // phase, so the read was always []; the carry holds no citizen list.

    // Source 3: eventArcs
    var eventArcs = S.eventArcs || ctx.v3Arcs || [];
    for (var a = 0; a < eventArcs.length; a++) {
      var arc = eventArcs[a];
      if (!arc || arc.phase === 'resolved') continue;
      var arcCitizens = arc.involvedCitizens || [];
      for (var b = 0; b < arcCitizens.length; b++) {
        var ac = arcCitizens[b];
        var acName = typeof ac === 'string' ? ac : (ac.name || ac.id || '');
        var resolvedAc = resolveCitizenName_(ctx, acName);
        if (resolvedAc && ctx.summary.cycleActiveCitizens.indexOf(resolvedAc) === -1) {
          ctx.summary.cycleActiveCitizens.push(resolvedAc);
        }
      }
    }
    if (eventArcs.length > 0) diagnostics.sources.push('eventArcs');

    // Source 4: worldEvents with citizen mentions
    var worldEvents = S.worldEvents || [];
    for (var w = 0; w < worldEvents.length; w++) {
      var we = worldEvents[w];
      if (!we) continue;
      var weCitizens = we.citizens || we.involvedCitizens || [];
      for (var x = 0; x < weCitizens.length; x++) {
        var wc = weCitizens[x];
        var wcName = typeof wc === 'string' ? wc : (wc.name || wc.id || '');
        var resolvedWc = resolveCitizenName_(ctx, wcName);
        if (resolvedWc && ctx.summary.cycleActiveCitizens.indexOf(resolvedWc) === -1) {
          ctx.summary.cycleActiveCitizens.push(resolvedWc);
        }
      }
    }
    if (worldEvents.length > 0) diagnostics.sources.push('worldEvents');
  }

  diagnostics.cycleActiveCitizens = ctx.summary.cycleActiveCitizens.length;

  // ─────────────────────────────────────────────────────────────
  // POPULATE citizenLookup
  // ─────────────────────────────────────────────────────────────
  if (!ctx._bondNameLookup || Object.keys(ctx._bondNameLookup).length === 0) {
    ctx._bondNameLookup = {};
    ctx._bondIdToName = {};  // v2.5: ID-to-name lookup

    // Citizen_Directory ghost-read removed (infrastructure.6 Track B, 2026-08-16):
    // the tab never existed; the Simulation_Ledger fallback below is the only path.

    // v2.5: Fallback to Simulation_Ledger if no citizens loaded.
    // Phase 42 §5.6: read from shared ctx.ledger so any mid-cycle mutations
    // by phase04/phase05 writers are visible.
    if (Object.keys(ctx._bondNameLookup).length === 0 && ctx.ledger) {
      try {
        var ledgerRows = ctx.ledger.rows;
        if (ledgerRows.length > 0) {
          var lh = ctx.ledger.headers;
            var lFirst = findColIndex_(lh, ['First']);
            var lLast = findColIndex_(lh, ['Last']);
            var lNH = findColIndex_(lh, ['Neighborhood']);
            var lTier = findColIndex_(lh, ['Tier', 'TierRole']);
            var lUNI = findColIndex_(lh, ['UNI (y/n)', 'UNI']);
            var lMED = findColIndex_(lh, ['MED (y/n)', 'MED']);
            var lCIV = findColIndex_(lh, ['CIV (y/n)', 'CIV']);
            var lOcc = findColIndex_(lh, ['Occupation', 'RoleType']);
            var lStatus = findColIndex_(lh, ['Status']);
            var lPopId = findColIndex_(lh, ['POPID']);

            for (var lr = 0; lr < ledgerRows.length; lr++) {
              var lrow = ledgerRows[lr];
              var status = lStatus >= 0 ? String(lrow[lStatus] || '').trim().toLowerCase() : 'active';
              // engine.369 Cut 3 (builder 2026-12-06: bonds "Yes, like any adult"): a Retired citizen is in the lookup.
              if (status === 'deceased' || status === 'inactive' ||
                  status === 'traded' || status === 'pending') continue; // engine.64c: traded/pending form no bonds

              var first = lFirst >= 0 ? (lrow[lFirst] || '').toString().trim() : '';
              var last = lLast >= 0 ? (lrow[lLast] || '').toString().trim() : '';
              var fullName = (first + ' ' + last).trim();
              if (!fullName) continue;

              var popId = lPopId >= 0 ? (lrow[lPopId] || '').toString().trim() : '';

              ctx._bondNameLookup[fullName] = {
                Name: fullName,
                Neighborhood: lNH >= 0 ? (lrow[lNH] || '').toString().trim() : '',
                TierRole: lTier >= 0 ? (lrow[lTier] || '').toString().trim() : '',
                UNI: lUNI >= 0 ? (lrow[lUNI] || '').toString().trim() : '',
                MED: lMED >= 0 ? (lrow[lMED] || '').toString().trim() : '',
                CIV: lCIV >= 0 ? (lrow[lCIV] || '').toString().trim() : '',
                Occupation: lOcc >= 0 ? (lrow[lOcc] || '').toString().trim() : '',
                Status: status   // engine.393: the bond formation pool leaves out a citizen in care (below)
              };

              // v2.5: Build ID-to-name map
              if (popId) {
                ctx._bondIdToName[popId] = fullName;
              }
            }
            diagnostics.sources.push('Simulation_Ledger');
        }
      } catch (e2) {
        Logger.log('ensureBondEngineData_: Error loading Simulation_Ledger fallback - ' + e2.message);
      }
    }
  }

  // engine.67 step 9: BirthYear enrichment — the compatibility score's age
  // terms need it, and neither lookup path carried it (Citizen_Directory has
  // no BirthYear column; the SL fallback didn't read it). One pass over the
  // shared ledger fills it in by name for both paths; misses stay 0 and the
  // score's unknown-age branch handles them.
  if (ctx.ledger && ctx.ledger.rows && ctx.ledger.headers) {
    var eFirst = ctx.ledger.headers.indexOf('First');
    var eLast = ctx.ledger.headers.indexOf('Last');
    var eBY = ctx.ledger.headers.indexOf('BirthYear');
    var eWL = ctx.ledger.headers.indexOf('WealthLevel'); // engine.154: the net-worth band term
    if (eFirst >= 0 && eLast >= 0 && eBY >= 0) {
      for (var er = 0; er < ctx.ledger.rows.length; er++) {
        var eName = ((ctx.ledger.rows[er][eFirst] || '') + ' ' + (ctx.ledger.rows[er][eLast] || '')).toString().trim();
        var eEntry = eName && ctx._bondNameLookup[eName];
        if (eEntry && !eEntry.BirthYear) eEntry.BirthYear = Number(ctx.ledger.rows[er][eBY]) || 0;
        if (eEntry && eWL >= 0 && eEntry.WealthLevel === undefined) {
          var eWv = ctx.ledger.rows[er][eWL];
          eEntry.WealthLevel = (eWv === '' || eWv === null || eWv === undefined) ? null : (Number(eWv) || 0);
        }
      }
    }
  }

  diagnostics.citizenLookup = Object.keys(ctx._bondNameLookup).length;

  // ─────────────────────────────────────────────────────────────
  // v2.6 (Row 33 C121 follow-up): NORMALIZE THE POOL TO NAMES.
  // Producers publish S.cycleActiveCitizens as POPIDs
  // (generateCitizensEvents_ L235, runRelationshipEngine L583), but every
  // pair-metadata lookup in detectNewBonds_ is name-keyed — at C121 the
  // pool held 866 POPIDs, citizenData[popId] missed for all of them, and
  // 0 bonds formed from 374k pairs. Resolve into a bond-local pool
  // (never mutate the shared array — popId consumers read it downstream);
  // require lookup membership so unresolvable entries drop here, visibly.
  // ─────────────────────────────────────────────────────────────
  var rawPool = ctx.summary.cycleActiveCitizens || [];
  var seenPool = {};
  ctx._bondActivePool = [];
  for (var bp = 0; bp < rawPool.length; bp++) {
    var resolvedName = resolveCitizenName_(ctx, rawPool[bp]);
    // engine.393 W3 (agy diff F2): a citizen in care or custody who drew a care line is active this Cycle, but meets
    // nobody new at a gallery crawl — out of the formation pool while the switch is on. Existing bonds still shift.
    if (resolvedName && ctx._bondNameLookup[resolvedName] && typeof careGroupOf_ === 'function' &&
        careGroupOf_(ctx._bondNameLookup[resolvedName].Status, ctx.summary && ctx.summary.careRule) !== 'none') continue;
    if (resolvedName && ctx._bondNameLookup[resolvedName] && !seenPool[resolvedName]) {
      seenPool[resolvedName] = true;
      ctx._bondActivePool.push(resolvedName);
    }
  }

  // Deterministic shuffle (ctx.rng) — the detectNewBonds_ pair loop started at
  // index 0 under a per-cycle cap of 2-4, so an unshuffled pool handed every
  // cycle's whole bond budget to the same first citizen (C122: all 6 bonds
  // were Brianna Lee's). engine.302 retired the cap (each citizen meets one
  // other); the shuffle still varies the draw order week to week.
  var shuffleRng = safeRand_(ctx);
  for (var sh = ctx._bondActivePool.length - 1; sh > 0; sh--) {
    var sj = Math.floor(shuffleRng() * (sh + 1));
    var tmp = ctx._bondActivePool[sh];
    ctx._bondActivePool[sh] = ctx._bondActivePool[sj];
    ctx._bondActivePool[sj] = tmp;
  }
  diagnostics.bondPool = ctx._bondActivePool.length;

  // ─────────────────────────────────────────────────────────────
  // LOG DIAGNOSTICS
  // ─────────────────────────────────────────────────────────────
  Logger.log('ensureBondEngineData_ v2.6: ' +
    'activeCitizens=' + diagnostics.cycleActiveCitizens +
    ', bondPool=' + diagnostics.bondPool +
    ', citizenLookup=' + diagnostics.citizenLookup +
    ', sources=[' + diagnostics.sources.join(', ') + ']');

  // Need at least 2 resolvable citizens to form bonds
  return diagnostics.bondPool >= 2;
}


/**
 * engine.369 Cut 3 (builder 2026-12-08: "I'd have them be retired, unless the citizen is on ledger already and
 * working"): a brand-new spouse minted at 65+ arrives Retired — Status, a "Retired " title, stage retired, and a
 * pension priced from the old title's going rate at the ENGINE share (unpriceable -> 0, ruling 2). No employer,
 * no former employer on record. An on-ledger citizen is never touched here: this is the mint only.
 * Returns the Income to write. Throws on a missing dial (pensionShareFor_), never a silent default.
 */
function mintedRetireeIncome_(ctx, occupation, seed) {
  var last = (typeof jobReferencePay_ === 'function') ? jobReferencePay_(occupation || '', '', 'senior', seed) : null;
  if (!(last > 0)) return 0;
  return Math.round(last * pensionShareFor_(ctx, 'ENGINE'));
}
function mintedRetireeTitle_(occupation) {
  var t = String(occupation || '').trim();
  if (!t) return 'Retired';
  return /^(retired|former|ex-)/i.test(t) ? t : 'Retired ' + t;
}

/**
 * Helper: Find column index from possible header names
 */
function findColIndex_(headers, possibleNames) {
  for (var i = 0; i < possibleNames.length; i++) {
    for (var j = 0; j < headers.length; j++) {
      if (headers[j] && headers[j].toString().toLowerCase() === possibleNames[i].toLowerCase()) {
        return j;
      }
    }
  }
  return -1;
}


// ============================================================
// BOND UPDATES
// ============================================================

// engine.59 diag-emit: one global the web trigger returns in its JSON —
// the fire response carries the why (clasp logs unavailable, no GCP project)
var ENGINE59_DIAG = null;

// engine.356: one key for a pair's bond of one type, whichever side is A.
function bondMomentKey_(a, b, bondType) {
  var ka = String(a || '').trim().toUpperCase(), kb = String(b || '').trim().toUpperCase();
  return (ka < kb ? ka + '|' + kb : kb + '|' + ka) + '|' + String(bondType || '').trim().toLowerCase();
}

// engine.356 cut B (builder 2026-11-25, on the four rules: "approved on 3"): two people who shared a
// moment this Cycle and hold no bond at all get one — coworkers (the line named them by the same
// employer) a professional bond, housemates who are not family a friendship — on the first shared
// moment, at the strength World_Config gives (bondFromMomentCoworker / bondFromMomentHousemate, seeded 3;
// 0 = that kind makes no bond). Origin shared-moment. Runs after updateExistingBonds_, so the new bond
// takes no step or fade in the week it is made, and before detectNewBonds_, so the pair's chance
// encounter that week finds the bond already there. Not made: a pair with any bond row already
// (active, dormant or ended — one row a pair), either person a minor or not an active ledger row, and
// housemates in a couple or family household (the household's type), spouses, parent and child, or two who
// share a parent (family is not made from a moment). "Any bond row" means a row the loader keeps: a
// resolved or severed bond is dropped on load (bondPersistence), so such a pair can bond anew — as a
// chance encounter already lets them.
function bondsFromSharedMoments_(ctx) {
  var S = ctx.summary || {}, moments = S.sharedMoments || [];
  var made = { coworker: 0, housemate: 0, housemateFamily: 0 };
  S.bondsFromMoments = made;
  if (!moments.length) return made;
  var startAt = { coworker: bondDial_('bondFromMomentCoworker'), housemate: bondDial_('bondFromMomentHousemate') };
  var people = buildBondLedgerIndex_(ctx);
  if (!people) return made;
  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var iPar = header.indexOf('ParentIds'), iKid = header.indexOf('ChildrenIds');
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;
  var simYear = (typeof simYearFromCycle_ === 'function') ? simYearFromCycle_(cycle) : (2040 + Math.ceil(Number(cycle) / 52) - 1);
  var ids = function(P, col) { return col >= 0 ? (String(rows[P.idx][col] || '').match(/POP-\d+/g) || []) : []; };
  var isMinor = function(P) { return P.birthYear > 1900 && simYear - P.birthYear < 18; };
  for (var i = 0; i < moments.length; i++) {
    var sm = moments[i];
    if (!sm || sm.bondType || !(sm.kind === 'coworker' || sm.kind === 'housemate')) continue;
    if (!(startAt[sm.kind] > 0)) continue;
    var a = String(sm.a || '').trim().toUpperCase(), b = String(sm.b || '').trim().toUpperCase();
    var A = people[a], B = people[b];
    if (!a || !b || a === b || !A || !B) continue;
    if (isMinor(A) || isMinor(B)) continue;
    if (bondExists_(ctx, a, b)) continue;
    if (sm.kind === 'housemate') {
      // "housemates who are not family" (builder 2026-11-25). The household's own type says what the two are:
      // a couple or a family household is family whatever the ledger's SpouseId / ParentIds cells hold (bench
      // 2026-11-25: a married couple with blank SpouseId cells got a friendship). A friendship is made only in
      // a household the Household_Ledger types as something else; an unknown or missing type makes none.
      var hhType = A.householdId && A.householdId === B.householdId ? householdTypeById_(ctx)[A.householdId] : '';
      if (!hhType || hhType === 'couple' || hhType === 'family') { made.housemateFamily++; continue; }
      if (A.spouse === b || B.spouse === a) continue;
      var aPar = ids(A, iPar), bPar = ids(B, iPar);
      if (aPar.indexOf(b) >= 0 || bPar.indexOf(a) >= 0 || ids(A, iKid).indexOf(b) >= 0 || ids(B, iKid).indexOf(a) >= 0) continue;
      var sib = false;
      for (var pi = 0; pi < aPar.length; pi++) if (bPar.indexOf(aPar[pi]) >= 0) { sib = true; break; }
      if (sib) continue;
    }
    var bond = makeBond_(a, b, sm.kind === 'coworker' ? BOND_TYPES.PROFESSIONAL : BOND_TYPES.FRIENDSHIP, 'shared-moment', '',
      A.hood && A.hood === B.hood ? A.hood : '', startAt[sm.kind], cycle,
      sm.kind === 'coworker' ? 'Shared a moment at work' : 'Shared a moment at home', ctx);
    ctx.summary.relationshipBonds = ctx.summary.relationshipBonds || [];
    ctx.summary.relationshipBonds.push(bond);
    if (ctx._bondKeySet) ctx._bondKeySet[getBondKey_(bond.citizenA, bond.citizenB)] = true;
    made[sm.kind]++;
  }
  if (made.coworker || made.housemate) Logger.log('bondsFromSharedMoments_: ' + made.coworker + ' professional (coworkers), ' + made.housemate + ' friendship (housemates)');
  return made;
}

function updateExistingBonds_(ctx) {
  var rng = safeRand_(ctx);
  var S = ctx.summary || {};
  var bonds = ctx.summary.relationshipBonds || [];
  var currentCycle = S.cycleId || ctx.config.cycleCount || 0;

  // v2.2: Calendar context
  var cal = ctx.bondCalendarContext || {};
  var holiday = cal.holiday || 'none';
  var sportsSeason = cal.sportsSeason || 'off-season';
  var sportsBandU = (S.sportsCity && S.sportsCity.band) || 'quiet';   // engine.281 (a)
  var isFirstFriday = cal.isFirstFriday || false;
  var isCreationDay = cal.isCreationDay || false;

  // v2.6 (Row 33): bond rows store NAMES — membership must test the resolved
  // bond-local pool, not the POPID-shaped shared array (misses were silently
  // disabling activity-based intensity updates).
  var activeCitizensArray = ctx._bondActivePool || S.cycleActiveCitizens || [];
  ENGINE59_DIAG = {
    cycle: currentCycle,
    poolSize: activeCitizensArray.length,
    poolSample: activeCitizensArray.slice(0, 3),
    bonds: bonds.length,
    friendGrowths: 0,
    factors: []
  };
  var activeCitizens = {};
  for (var i = 0; i < activeCitizensArray.length; i++) {
    activeCitizens[activeCitizensArray[i]] = true;
    // S312 bond-key repair — bond rows are POPID-canonical now (normalizeBondCitizenId_
    // at makeBond_ + the persist boundary); key the membership map under BOTH shapes so
    // activity-based intensity updates keep firing (the exact miss Row 33 fixed).
    var poolPop = normalizeBondCitizenId_(ctx, activeCitizensArray[i]);
    if (poolPop && poolPop !== activeCitizensArray[i]) activeCitizens[poolPop] = true;
  }
  // engine.59 diag-emit: expose the gate — map shape vs bond-key shape vs enum
  ENGINE59_DIAG.mapKeys = Object.keys(activeCitizens).length;
  ENGINE59_DIAG.mapSample = Object.keys(activeCitizens).slice(0, 4);
  ENGINE59_DIAG.gatePass = 0;
  var e59fb = [];
  for (var e59i = 0; e59i < bonds.length && e59fb.length < 3; e59i++) {
    if (bonds[e59i] && bonds[e59i].bondType === BOND_TYPES.FRIENDSHIP) e59fb.push(bonds[e59i].citizenA + '>' + bonds[e59i].status);
  }
  ENGINE59_DIAG.friendBondSample = e59fb;
  ENGINE59_DIAG.enumFriendship = BOND_TYPES.FRIENDSHIP;

  // v2.4: Use ctx.neighborhoodList instead of global
  var neighborhoodList = ctx.neighborhoodList || [];

  // engine.356 (builder 2026-11-24: "a bond event maybe helps drive the bond … this way a marriage gets a
  // boost from them spending time"): the shared moments Phase5-CitizenEvents wrote this Cycle
  // (S.sharedMoments — a line that named its person). A bond with a moment takes one step for the week,
  // however many moments it had, sized by its kind on World_Config (bondMomentStep*), and does not fade
  // that week: the moment is the upkeep. A moment with a coworker or housemate who has no bond row moves
  // nothing here.
  var momentBonds = null;
  var sharedMoments = (ctx.summary && ctx.summary.sharedMoments) || [];
  var momentStep = null;
  if (sharedMoments.length) {
    var mCfg = ctx.config || {};
    var mNum = function(k) { var v = mCfg[k]; return (v === undefined || v === null || String(v).trim() === '') ? NaN : Number(v); }; // a blank cell is missing, never 0
    momentStep = { partner: mNum('bondMomentStepPartner'), friend: mNum('bondMomentStepFriend'), family: mNum('bondMomentStepFamily'), rival: mNum('bondMomentStepRival') };
    if (isFinite(momentStep.partner) && isFinite(momentStep.friend) && isFinite(momentStep.family) && isFinite(momentStep.rival)) {
      momentBonds = {};
      for (var smi = 0; smi < sharedMoments.length; smi++) {
        var sm = sharedMoments[smi];
        if (!sm) continue;
        // builder 2026-11-25 ("1. Yes"): a moment with a coworker or housemate carries no bond type (the line
        // named them by employer or household) — the bond the two already hold takes the step, whatever its
        // type, but never a rivalry, tension or sports rivalry.
        if (!sm.bondType) { momentBonds[bondMomentKey_(sm.a, sm.b, '*')] = true; continue; }
        momentBonds[bondMomentKey_(sm.a, sm.b, sm.bondType)] = true;
      }
    } else {
      Logger.log('updateExistingBonds_: World_Config bondMomentStep* missing or blank — shared moments move no bond this run');
      if (ctx.summary) ctx.summary.bondMomentsUnstepped = sharedMoments.length;   // on the run record, not only the log
    }
  }
  var momentStepped = 0;

  // engine.413 Leg 1 Part B2 (his go 2026-12-18): a household holds its family bonds — a `family` bond whose
  // two parties share a HouseholdId takes no absence fade, all ages. Children are rarely "active", so a
  // parent's bond with the child under the same roof faded to dormant and wrote "had not really talked to".
  // Behind householdCarriesChildOn; off = the map is never built and the fade runs as before.
  var hhByPop413 = null;
  if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && ctx.ledger && ctx.ledger.headers) {
    var h413 = ctx.ledger.headers, iPop413 = h413.indexOf('POPID'), iHH413 = h413.indexOf('HouseholdId'), iSt413 = h413.indexOf('Status');
    if (iPop413 >= 0 && iHH413 >= 0) {
      hhByPop413 = {};
      for (var r413 = 0; r413 < ctx.ledger.rows.length; r413++) {
        var row413 = ctx.ledger.rows[r413];
        // a gone housemate (deceased / inactive / traded / pending) is not under the roof (agy 12-18 #5)
        var st413 = iSt413 >= 0 ? String(row413[iSt413] || '').trim().toLowerCase() : '';
        if (st413 === 'deceased' || st413 === 'inactive' || st413 === 'traded' || st413 === 'pending') continue;
        var p413 = String(row413[iPop413] || '').trim().toUpperCase(), hh413 = String(row413[iHH413] || '').trim();
        if (p413 && hh413) hhByPop413[p413] = hh413;
      }
    }
  }
  function bondPartyPop413_(v) {
    var s = (typeof normalizeBondCitizenId_ === 'function') ? normalizeBondCitizenId_(ctx, v) : v;
    return String(s || '').trim().toUpperCase();
  }

  for (var b = 0; b < bonds.length; b++) {
    var bond = bonds[b];
    if (!bond || bond.status === BOND_STATUS.RESOLVED || bond.status === BOND_STATUS.SEVERED) {
      continue;
    }

    var intensity = Number(bond.intensity) || 0;
    var hadMoment = !!(momentBonds && momentBonds[bondMomentKey_(bond.citizenA, bond.citizenB, bond.bondType)]);
    if (!hadMoment && momentBonds && momentBonds[bondMomentKey_(bond.citizenA, bond.citizenB, '*')]) {
      var uType = String(bond.bondType || '').trim().toLowerCase();
      hadMoment = !(uType === BOND_TYPES.RIVALRY || uType === BOND_TYPES.TENSION || uType === BOND_TYPES.SPORTS_RIVAL);
    }
    if (hadMoment) {
      var mType = String(bond.bondType || '').trim().toLowerCase();
      intensity += mType === BOND_TYPES.ROMANTIC ? momentStep.partner
        : mType === BOND_TYPES.FAMILY ? momentStep.family
        : (mType === BOND_TYPES.RIVALRY || mType === BOND_TYPES.TENSION || mType === BOND_TYPES.SPORTS_RIVAL) ? momentStep.rival
        : momentStep.friend;
      momentStepped++;
    }
    var priorIntensity = Number(bond.intensity) || 0;
    var priorStatus = bond.status;
    var priorType = bond.bondType;
    var bondAge = currentCycle - (bond.cycleCreated || currentCycle);

    var aActive = activeCitizens[bond.citizenA] || false;
    var bActive = activeCitizens[bond.citizenB] || false;

    if (aActive && bActive) {
      ENGINE59_DIAG.gatePass++;
      if (bond.bondType === BOND_TYPES.TENSION && bondUnderTruce_(bond)) {
        // engine.397 (builder 2026-12-10, truce: "Yes, in their hands"): after a truce nothing grows by
        // itself — crossed paths and the two citizens' own thoughts (the Phase 9 nudge) move it. At 6 it is
        // a rivalry again and grows as one; at 2 it settles into professional respect, as any tension.
      } else if (bond.bondType === BOND_TYPES.RIVALRY || bond.bondType === BOND_TYPES.TENSION) {
        intensity += bondDial_('bondWeeklyRival');
      } else if (bond.bondType === BOND_TYPES.ALLIANCE) {
        intensity += bondDial_('bondWeeklyAlliance');
      } else if (bond.bondType === BOND_TYPES.MENTORSHIP) {
        intensity += bondDial_('bondWeeklyMentor');
      } else if (bond.bondType === BOND_TYPES.FESTIVAL) {
        intensity += bondDial_('bondWeeklyFestival');
      } else if (bond.bondType === BOND_TYPES.SPORTS_RIVAL) {
        intensity += bondDial_('bondWeeklySportsRival');
      } else if (bond.bondType === BOND_TYPES.FRIENDSHIP) {
        // engine.59 (S320): friendship had NO growth path — the romance
        // pipeline starved at the root (live max 5.6 vs threshold 7).
        // Warm citizens deepen faster (TraitProfile — Mike's dials).
        var wf59 = bondWarmthFactor_(ctx, bond.citizenA, bond.citizenB);
        ENGINE59_DIAG.friendGrowths++;
        if (ENGINE59_DIAG.factors.length < 5) ENGINE59_DIAG.factors.push(bond.citizenA + 'x' + bond.citizenB + ':' + wf59.toFixed(3));
        intensity += bondDial_('bondWeeklyFriend') * wf59;
      } else if (bond.bondType === BOND_TYPES.PROFESSIONAL || bond.bondType === BOND_TYPES.NEIGHBOR) {
        // engine.302 (builder 2026-10-19, ruling 9): bonds deepen. A shared week grows a neighbor or
        // a colleague the way it grows a friend — under BOND_MAINTAIN they drifted down about 0.06 a
        // week against neglect and could never reach the deepening bar below.
        intensity += bondDial_('bondWeeklyFriend') * bondWarmthFactor_(ctx, bond.citizenA, bond.citizenB);
      } else if (bond.bondType === BOND_TYPES.FAMILY) {
        // engine.201b (S449): this type had no shared-cycle path, so once neglect faded it
        // (below) nothing could ever bring it back. A shared cycle keeps it up.
        intensity += bondDial_('bondWeeklyUpkeep') * bondWarmthFactor_(ctx, bond.citizenA, bond.citizenB);
      }
    }

    // engine.66e (S324, Mike-direct): romance moves by CHANCE, not schedule.
    // Most weeks nothing moves. Some weeks a real step. Rarely, a week that
    // changes everything. A lucky streak CAN marry a couple in months; a cold
    // one never gets there; most land in years. The dice speak — no flat
    // rate, no timeline everyone is forced to walk. Shared life (both drawn
    // into the world this cycle) makes steps likelier — courtship is fed.
    if (bond.bondType === BOND_TYPES.ROMANTIC) {
      var rr = rng();
      var stepP = (aActive && bActive) ? bondDial_('bondRomanceStepChance') : bondDial_('bondRomanceStepChanceApart');
      // engine.397 (builder 2026-12-10, on the off-record courtship taking about a year: "Speed it up"): in a
      // week she lived, a GC: romance steps at its own chance. At the apart chance (0.1) 5.5 -> 8 took about
      // 55 weeks; no shared moment can reach an off-record partner, so the step is all the growth it has.
      if (aActive && String(bond.citizenB || '').indexOf('GC:') === 0) stepP = bondDial_('bondRomanceStepChanceOffRecord');
      // engine.179 (S438): THE TRIANGLE. When this romance shares an endpoint with a
      // rival's, each maturation tick is contested on warmth + sociability — the winner's
      // bond takes the tick, the loser's does not; the RIVALRY bond keeps burning. §11
      // shape untouched: pace only, no formation, no marriage shortcut.
      var rivalPop = romanceRivalOf_(ctx, bonds, bond);
      if (rivalPop) {
        var suitorPop = romanceSuitorOf_(ctx, bonds, bond, rivalPop);
        var crT = contestRoll_(S, rng,
          { warmth: bondDialPos_(ctx, suitorPop, 'warmth'), sociability: bondDialPos_(ctx, suitorPop, 'sociability') },
          { warmth: bondDialPos_(ctx, rivalPop, 'warmth'), sociability: bondDialPos_(ctx, rivalPop, 'sociability') },
          'romantic-triangle', suitorPop, rivalPop);
        if (!crT.aWins) rr = 1; // the rival took the week: no step, no big week
      }
      // engine.74 (S328, Mike-direct): the household ledger is a causal input
      // on family fates — an established home (either partner holds a
      // household, incl. engine.73 solo establishment) makes courtship steps
      // likelier. Boosts the step chance only; the rare big week stays dice.
      if (typeof buildBondLedgerIndex_ === 'function') {
        ctx._bondLedgerIdx74 = ctx._bondLedgerIdx74 || buildBondLedgerIndex_(ctx) || {};
        var lkA = ctx._bondLedgerIdx74[String(bond.citizenA || '').trim().toUpperCase()];
        var lkB = ctx._bondLedgerIdx74[String(bond.citizenB || '').trim().toUpperCase()];
        // engine.153: owned > rented > none — read the household's HousingType
        var housingById = householdHousingById_(ctx);
        var boost = courtshipHousingBoost_(lkA && lkA.householdId ? housingById[lkA.householdId] : '', lkB && lkB.householdId ? housingById[lkB.householdId] : '');
        // engine.151 (S413): the pair's best rung pays on the step — pace only; the
        // GC draw stays a lottery (doctrine 10) and the engine.59 flip orbit stays as ruled.
        boost *= courtshipTierBoost_(lkA ? lkA.tier : 4, lkB ? lkB.tier : 4);
        if (boost > 1) stepP = Math.max(stepP, Math.min(0.5, stepP * boost));   // engine.397: the 0.5 ceiling never lowers a chance already above it
      }
      // engine.286 N31: a stated PARTNER aim on either side multiplies the step — pace only,
      // inside the same 0.5 cap; 1 (the step as it is) when neither aims. Same draw (rr).
      var aimPF = (typeof maneuverPairAimFactor_ === 'function') ? maneuverPairAimFactor_(ctx, bond.citizenA, bond.citizenB, bonds, 'partner.step') : 1;
      if (aimPF !== 1) stepP = Math.min(0.5, stepP * aimPF);
      if (rr < 0.02) intensity += 1.0;              // the week that changes everything
      else if (rr < 0.02 + stepP) intensity += bondDial_('bondRomanceStep'); // a real step
      // else: an ordinary week — nothing moves
    }

    // engine.137: runBondEngine_ runs at Phase5-Bonds — before Phase6-ShockMonitor
    // and Phase8-CycleWeightSignal write these. A rivalry escalates on the tension the
    // city is CARRYING, which is last cycle's reading, so take both from the
    // carry-forward snapshot. Read live, they compared against undefined every cycle
    // and rivalry escalation never fired.
    var prevCycleWeight = (S.previousCycleState && S.previousCycleState.cycleWeight) || 'low-signal';
    var prevShock = (S.previousCycleState && S.previousCycleState.shockFlag) || 'none';

    if (prevCycleWeight === 'high-signal' && bond.bondType === BOND_TYPES.RIVALRY) {
      intensity += 0.5;
    }

    if (prevShock && prevShock !== 'none') {
      if (bond.bondType === BOND_TYPES.RIVALRY) {
        intensity += 1;
      } else if (bond.bondType === BOND_TYPES.ALLIANCE) {
        if (rng() < 0.2) intensity -= 0.5;
      }
    }

    var sentiment = 0;
    if (S.cityDynamics && typeof S.cityDynamics.sentiment === 'number') {
      sentiment = S.cityDynamics.sentiment;
    }
    if (sentiment <= -0.3 && bond.bondType === BOND_TYPES.TENSION && !bondUnderTruce_(bond)) {   // engine.397 (agy 12-14 #3): a truce does not heat on the city's mood — 'in their hands'
      intensity += 0.3;
    }
    if (sentiment >= 0.3 && bond.bondType === BOND_TYPES.ALLIANCE) {
      intensity += 0.2;
    }

    // ─────────────────────────────────────────────────────────────
    // v2.2: CALENDAR-BASED INTENSITY MODIFIERS
    // ─────────────────────────────────────────────────────────────

    // Festival bonds strengthen during festivals
    if (bond.bondType === BOND_TYPES.FESTIVAL && holiday !== 'none') {
      intensity += 0.5;
    }

    // Sports rivalries intensify on a big game week (engine.281 (a): band top/high/elevated
    // carry the old championship/playoffs/late-season steps)
    if (bond.bondType === BOND_TYPES.SPORTS_RIVAL) {
      if (sportsBandU === 'top') {
        intensity += 1.5;
      } else if (sportsBandU === 'high') {
        intensity += 1.0;
      } else if (sportsBandU === 'elevated') {
        intensity += 0.5;
      }
    }

    // Neighbor bonds strengthen during family holidays
    var familyHolidays = ['Thanksgiving', 'Easter', 'Holiday', 'MothersDay', 'FathersDay'];
    if (bond.bondType === BOND_TYPES.NEIGHBOR && familyHolidays.indexOf(holiday) >= 0) {
      intensity += 0.5;
    }

    // Alliance bonds strengthen during community celebrations

    // Professional bonds strengthen on First Friday (networking)
    if (bond.bondType === BOND_TYPES.PROFESSIONAL && isFirstFriday) {
      intensity += 0.3;
    }

    // Community bonds strengthen on Creation Day
    if ((bond.bondType === BOND_TYPES.NEIGHBOR || bond.bondType === BOND_TYPES.ALLIANCE) && isCreationDay) {
      intensity += 0.4;
    }

    // ─────────────────────────────────────────────────────────────
    // ARC PROXIMITY
    // ─────────────────────────────────────────────────────────────
    var arcA = getBondCitizenArc_(ctx, bond.citizenA);
    var arcB = getBondCitizenArc_(ctx, bond.citizenB);

    if (arcA && arcB && arcA.arcId === arcB.arcId) {
      intensity += 0.5;
      if (arcA.phase === 'peak') {
        intensity += 0.5;
      }
    }

    // v2.4 FIX: Neighbor bonds WITHOUT neighborhood should decay (was backwards)
    if (!bond.neighborhood && bond.bondType === BOND_TYPES.NEIGHBOR) {
      intensity -= 0.1;
    }

    // engine.201b (S449): NEGLECT IS A CYCLE THE PAIR DID NOT SHARE, not a clock. The old gate
    // (bondAge > 15 AND lastUpdate > 5 cycles back) read CycleCreated, which the S312 key repair
    // reset to C102–C106 on every live bond, so no bond could fade before C118 — and lastUpdate
    // is a ledger-bloat stamp, not contact, so from C118 every bond would have faded every cycle,
    // maintained or not. One party present fades it by half the full rate; neither, the full rate.
    // engine.178 (S438): WARMTH IS MAINTENANCE — a warm pair's neglected bond fades slower
    // (x0.75 at +2/+2), a cold pair's faster (x1.25) (doctrine §11: marriage is years of a
    // MAINTAINED bond).
    // engine.356 (builder 2026-11-24: "lower it so we don't get eveyone hating each other but it's ok to have
    // some rivalries"): crossing paths with a rival is not upkeep — a rival bond fades in a week the two did
    // not both live, moment or not.
    var momentHolds = hadMoment && !(bond.bondType === BOND_TYPES.RIVALRY || bond.bondType === BOND_TYPES.TENSION || bond.bondType === BOND_TYPES.SPORTS_RIVAL);
    // engine.397 (builder ruling 12, 2026-10-19, on the off-record courtship: "System needs a boost if life"):
    // a GC: partner is never in the active pool, so this fade took bondFadeOneAbsent every week she lived
    // against a 10% chance of one step — the one live courtship fell 5.5 -> 3.5 over C115-C119 and none
    // could reach bondMarriageAt. In a week she lived, an off-record romance does not fade for his absence.
    var offRecordHeld397 = aActive && bond.bondType === BOND_TYPES.ROMANTIC && String(bond.citizenB || '').indexOf('GC:') === 0;
    var underOneRoof413 = false;
    if (hhByPop413 && String(bond.bondType || '').trim().toLowerCase() === BOND_TYPES.FAMILY) {
      var hhA413 = hhByPop413[bondPartyPop413_(bond.citizenA)], hhB413 = hhByPop413[bondPartyPop413_(bond.citizenB)];
      underOneRoof413 = !!(hhA413 && hhA413 === hhB413);
    }
    if (!(aActive && bActive) && !momentHolds && !offRecordHeld397 && !underOneRoof413) {
      var fadeRate = (aActive || bActive) ? bondDial_('bondFadeOneAbsent') : bondDial_('bondFadeBothAbsent');
      intensity -= fadeRate * (2 - bondWarmthFactor_(ctx, bond.citizenA, bond.citizenB));
    }

    // v2.2: Festival bonds decay faster outside festivals
    if (bond.bondType === BOND_TYPES.FESTIVAL && holiday === 'none') {
      intensity -= 0.3;
    }

    // v2.2: Sports rivalries decay in off-season
    if (bond.bondType === BOND_TYPES.SPORTS_RIVAL && sportsSeason === 'off-season') {
      intensity -= 0.4;
    }

    if (intensity < 0) intensity = 0;
    if (intensity > 10) intensity = 10;

    bond.intensity = Math.round(intensity * 100) / 100;

    if (intensity <= 1 && bond.status === BOND_STATUS.ACTIVE) {
      bond.status = BOND_STATUS.DORMANT;
      noteBondConnectionShift_(ctx, bond, 'ConnectionWithdrawn', currentCycle); // engine.201 Wave 2
    } else if (intensity >= 3 && bond.status === BOND_STATUS.DORMANT) {
      bond.status = BOND_STATUS.ACTIVE;
      noteBondConnectionShift_(ctx, bond, 'ConnectionMaintained', currentCycle); // engine.201 Wave 2
    }

    if (bond.bondType === BOND_TYPES.TENSION) {
      if (intensity >= 6) {
        bond.bondType = BOND_TYPES.RIVALRY;
        bond.notes = (bond.notes || '') + ' [Escalated to rivalry C' + currentCycle + ']';
      } else if (intensity <= 2 && bondAge > 3) {
        bond.bondType = BOND_TYPES.PROFESSIONAL;
        bond.notes = (bond.notes || '') + ' [Settled into professional respect C' + currentCycle + ']';
      }
    } else if (aActive && bActive && bond.status === BOND_STATUS.ACTIVE && bond.intensity >= bondDial_('bondDeepenAt') &&
               (bond.bondType === BOND_TYPES.NEIGHBOR || bond.bondType === BOND_TYPES.PROFESSIONAL ||
                bond.bondType === BOND_TYPES.FESTIVAL)) {
      // engine.302 (ruling 9): a neighbor, colleague or festival acquaintance this strong, in a week both
      // lived, becomes a friend — the only door to romance (processRomanceAndMarriage_). Read after every
      // intensity step above, so a holiday-only boost never deepens a bond on its own.
      deepenBondToFriendship_(ctx, bond, currentCycle);
    }

    // v2.7: Only stamp lastUpdate for meaningful changes — prevents ledger bloat.
    // Routine intensity ticks still apply to master state (Relationship_Bonds)
    // but only status changes, type changes, or large intensity shifts get logged.
    var intensityDelta = Math.abs(bond.intensity - priorIntensity);
    if (bond.status !== priorStatus || bond.bondType !== priorType || intensityDelta >= 2.0) {
      bond.lastUpdate = currentCycle;
    }
  }
}


// ============================================================
// NEW BOND DETECTION
// ============================================================

// ═══════════════════════════════════════════════════════════════════════════
// engine.67 step 9 (S325, Mike-approved): COMPATIBILITY PHYSICS.
// "Citizens have to have enough in common to have a chance at romance, a
// minimum to get along, and a threshold to clear to like each other at all.
// More exposure to people in similar jobs or neighborhoods." Score 0-10:
// hood +3, job family +2, age within 10y +2 (20y +1), same life-stage +1,
// trait warmth +0-2. Thresholds: <3 never bond; 3-5 get-along lane (and
// where enemies breed — friction from proximity without alignment); >=6
// friendship lane + romance becomes possible. Dice above every threshold.
// ═══════════════════════════════════════════════════════════════════════════
var BOND_JOB_FAMILIES = [
  { key: 'trades',    re: /(plumb|electric|mechanic|elevator|construct|carpent|weld|paint|roof|labor)/i },
  { key: 'food',      re: /(cook|chef|barista|server|bartend|dishwash|baker|restaur|food)/i },
  { key: 'care',      re: /(nurse|health|therap|midwife|doctor|medic|caregiv|aide|counsel|social work)/i },
  { key: 'civic',     re: /(city|civic|council|inspect|program|organiz|union|nonprofit|advocat|teacher|librar|public)/i },
  { key: 'arts',      re: /(artist|theater|music|writer|design|photo|gallery|poet|danc|creativ|bookstore)/i },
  { key: 'sports',    re: /(coach|athlet|player|pitcher|catcher|infield|outfield|\/ the oaks|\/ oaks)/i },
  // engine.377: (^|[^i])shop — a shop, a barbershop, a workshop; never "Bishop, Cathedral of the Living Word"
  { key: 'retail',    re: /(retail|clerk|(^|[^i])shop|store|cashier|merchan)/i },
  { key: 'transport', re: /(driver|taxi|transit|bart|mover|courier|deliver)/i }
];

function bondJobFamily_(role) {
  var r = String(role || '');
  if (!r) return '';
  for (var i = 0; i < BOND_JOB_FAMILIES.length; i++) {
    if (BOND_JOB_FAMILIES[i].re.test(r)) return BOND_JOB_FAMILIES[i].key;
  }
  return '';
}

function bondCompatibility_(dataA, dataB, ctx) {
  var score = 0;
  var nhA = String(dataA.Neighborhood || ''), nhB = String(dataB.Neighborhood || '');
  if (nhA && nhA === nhB) score += 3;
  var fa = bondJobFamily_(dataA.Occupation || dataA.TierRole);
  var fb = bondJobFamily_(dataB.Occupation || dataB.TierRole);
  if (fa && fa === fb) score += 2;
  var byA = Number(dataA.BirthYear) || 0, byB = Number(dataB.BirthYear) || 0;
  if (byA > 1900 && byB > 1900) {
    var ageGap = Math.abs(byA - byB);
    if (ageGap <= 10) score += 2;
    else if (ageGap <= 20) score += 1;
    // same life-stage: both working-age or both senior (coarse, sim-anchor read)
    var simY = simYearOf_(ctx); // engine.164
    var aA = simY - byA, aB = simY - byB;
    if ((aA >= 23 && aA <= 64 && aB >= 23 && aB <= 64) || (aA >= 65 && aB >= 65)) score += 1;
  } else {
    score += 1; // unknown ages: mild benefit of the doubt, never a hard bar
  }
  // trait warmth (existing dial face): bondWarmthFactor_(ctx, popA, popB)
  // returns 0.75-1.25 -> mapped to 0-2 score points. Name/popId both resolve
  // through bondTraitOf_'s own lookup; a miss reads as neutral warmth.
  if (typeof bondWarmthFactor_ === 'function' && ctx) {
    var wf = bondWarmthFactor_(ctx, dataA.Name || '', dataB.Name || '');
    score += Math.max(0, Math.min(2, (wf - 0.75) * 4));
  }
  return score;
}

// engine.154 (S413, builder's chain cut 6): "where you live, what your net
// worth is, determines the quality of spouse" — the two terms below are added
// AT THE ROMANCE GATE ONLY (processRomanceAndMarriage_), never in the
// like-at-all score that forms friendships: like clears the gate sooner, a
// gulf costs a point and never bars.
function bondSpouseQuality_(dataA, dataB, ctx) {
  var a = dataA || {}, b = dataB || {};
  return bondWealthTerm_(a.WealthLevel, b.WealthLevel) +
         bondProsperityTerm_(ctx, a.Neighborhood, b.Neighborhood);
}

// engine.154: the net-worth band term on WealthLevel (0–12). Blank/unknown on
// either side → 0 (an unpriced arrival is not poverty).
function bondWealthTerm_(wlA, wlB) {
  if (wlA === null || wlA === undefined || wlA === '' || wlB === null || wlB === undefined || wlB === '') return 0;
  var a = Number(wlA), b = Number(wlB);
  if (isNaN(a) || isNaN(b)) return 0;
  var gap = Math.abs(a - b);
  if (gap <= 1) return 2;
  if (gap <= 3) return 1;
  if (gap >= 6) return -1;
  return 0;
}
// engine.154: the hood prosperity term — both hoods' authored IncomeTier
// (Neighborhood_Map, 1 pressured … 6 elite, via S.neighborhoodState) known and
// within one step → +1. Same hood scores here too (it IS alike).
function bondProsperityTerm_(ctx, hoodA, hoodB) {
  var ns = ctx && ctx.summary && ctx.summary.neighborhoodState;
  if (!ns) return 0;
  var a = ns[String(hoodA || '').trim()], b = ns[String(hoodB || '').trim()];
  if (!a || !b) return 0;
  var ta = Number(a.incomeTier), tb = Number(b.incomeTier);
  if (!ta || !tb) return 0;
  return Math.abs(ta - tb) <= 1 ? 1 : 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// engine.67 step 9b (S325, Mike-approved): FAITH GROWS AND CHOOSES A LEDGER.
// Membership lives on Faith_Organizations.MembersList (the heritage pattern —
// no Simulation_Ledger column). Exposure = a DRAWN source:faith texture line
// (S.faithExposures, pushed by generateCitizensEvents at emit, same cycle).
// Each exposure rolls the join dice — repeated exposure IS the growth
// counter, probabilistically, with zero storage. Joining picks a congregation
// in the citizen's own hood; one congregation at a time; rare drift-away
// keeps it a choice, not a tattoo. Dice only, never forced.
// ═══════════════════════════════════════════════════════════════════════════
var FAITH_JOIN_CHANCE = 0.08;
var FAITH_DRIFT_CHANCE = 0.003;

function processFaithJoins_(ctx) {
  var S = ctx.summary || {};
  var rng = safeRand_(ctx);
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;
  var faithSheet = ctx.ss ? ctx.ss.getSheetByName('Faith_Organizations') : null;
  if (!faithSheet) return;
  var fv = faithSheet.getDataRange().getValues();
  if (fv.length < 2) return;
  var fh = fv[0];
  var fOrg = fh.indexOf('Organization'), fHood = fh.indexOf('Neighborhood'),
      fActive = fh.indexOf('ActiveStatus'), fMem = fh.indexOf('MembersList');
  if (fOrg < 0 || fHood < 0) return;
  if (fMem < 0) { // schema-armed: add the membership column once, live next cycle-write
    fMem = fh.length;
    faithSheet.getRange(1, fMem + 1).setValue('MembersList');
    for (var fvr = 1; fvr < fv.length; fvr++) fv[fvr][fMem] = '';
  }
  var memberOf = {}; var lists = {};
  for (var fr = 1; fr < fv.length; fr++) {
    var fl = [];
    try { fl = JSON.parse(String(fv[fr][fMem] || '[]')); } catch (ePf) { fl = []; }
    lists[fr] = fl;
    for (var fm = 0; fm < fl.length; fm++) memberOf[String(fl[fm])] = fr;
  }
  var idxByPop = {};
  if (ctx.ledger && ctx.ledger.rows) {
    var fPop = ctx.ledger.headers.indexOf('POPID');
    if (fPop >= 0) for (var flr = 0; flr < ctx.ledger.rows.length; flr++) {
      var fp = ctx.ledger.rows[flr][fPop];
      if (fp) idxByPop[String(fp).trim().toUpperCase()] = flr;
    }
  }
  var dirtyOrgRows = {}; var joins = 0, drifts = 0;
  var exposures = S.faithExposures || [];
  for (var fe = 0; fe < exposures.length; fe++) {
    var ex = exposures[fe];
    if (!ex || !ex.popId || memberOf[ex.popId]) continue;
    if (rng() >= FAITH_JOIN_CHANCE) continue;
    var cands = [];
    for (var fcr = 1; fcr < fv.length; fcr++) {
      var actLc = fActive >= 0 ? String(fv[fcr][fActive] || '').toLowerCase() : 'active';
      if (actLc && actLc.indexOf('active') < 0) continue;
      if (String(fv[fcr][fHood] || '').trim() === String(ex.hood || '').trim()) cands.push(fcr);
    }
    if (!cands.length) continue; // no congregation on their side of town — not this season
    var pickRow = cands[Math.floor(rng() * cands.length)];
    lists[pickRow].push(ex.popId);
    memberOf[ex.popId] = pickRow;
    dirtyOrgRows[pickRow] = true;
    joins++;
    var joinIdx = idxByPop[String(ex.popId).trim().toUpperCase()];
    if (joinIdx !== undefined) {
      appendBondLifeLine_(ctx, joinIdx, 'Faith', 'joined the congregation at ' + fv[pickRow][fOrg], cycle);
    }
    // V2-5 (S326): collect per-org for the aggregate ripple below.
    if (!S._faithJoinRipple) S._faithJoinRipple = {};
    if (!S._faithJoinRipple[pickRow]) S._faithJoinRipple[pickRow] = [];
    S._faithJoinRipple[pickRow].push(String(ex.popId));
  }
  // V2-5 (S326): faith joins enter the story surface — one texture ripple
  // (0.01) per org that gained members this cycle, joiners attached. A ≥3
  // same-family cluster merges major via the existing seed cluster rule
  // (congregation-surge story). Quiet drifts stay silent.
  if (typeof recordRipple_ === 'function' && S._faithJoinRipple) {
    for (var frOrg in S._faithJoinRipple) {
      if (!S._faithJoinRipple.hasOwnProperty(frOrg)) continue;
      var joinedPops = S._faithJoinRipple[frOrg];
      recordRipple_(ctx, {
        causeType: 'faith-join',
        causeId: String(fv[frOrg][fOrg] || ''),
        causeDetail: joinedPops.length + ' citizen(s) joined the congregation at ' + fv[frOrg][fOrg],
        effectType: 'congregation-growth',
        targetScope: 'citizen',
        targetIds: joinedPops,
        neighborhood: String(fv[frOrg][fHood] || ''),
        magnitude: 0.01,
        duration: 1,
        sourceEngine: 'bondEngine'
      });
    }
    delete S._faithJoinRipple;
  }
  for (var fdr = 1; fdr < fv.length; fdr++) {
    var dList = lists[fdr];
    for (var fdm = dList.length - 1; fdm >= 0; fdm--) {
      if (rng() < FAITH_DRIFT_CHANCE) {
        var gonePop = dList[fdm];
        dList.splice(fdm, 1);
        delete memberOf[gonePop];
        dirtyOrgRows[fdr] = true;
        drifts++;
        var goneIdx = idxByPop[String(gonePop).trim().toUpperCase()];
        if (goneIdx !== undefined) {
          appendBondLifeLine_(ctx, goneIdx, 'Faith-Drift', 'drifted from the congregation at ' + fv[fdr][fOrg] + ', quietly', cycle);
        }
      }
    }
  }
  for (var wOr in dirtyOrgRows) {
    faithSheet.getRange(Number(wOr) + 1, fMem + 1).setValue(JSON.stringify(lists[wOr]));
  }
  if (joins || drifts) Logger.log('processFaithJoins_: ' + joins + ' joined, ' + drifts + ' drifted');
  S.faithJoins = joins;
}

// engine.302 (builder 2026-10-19, ruling 6): proximity from the city's own adjacency
// (Neighborhood_Map.Adjacent -> S.neighborhoodAdjacency: canonical keys, symmetric, child areas folded at
// load), read once per Cycle into a pair-readable set; a child-area ledger hood reads its parent.
function bondProximity_(ctx) {
  if (ctx._bondProximity) return ctx._bondProximity;
  var S = ctx.summary || {};
  if (!S.neighborhoodAdjacency) {
    throw new Error('bondProximity_: S.neighborhoodAdjacency missing — Phase1-CanonHoods did not run (engine.148 P2: adjacency is sheet truth).');
  }
  var adj = {};
  for (var k in S.neighborhoodAdjacency) {
    if (!S.neighborhoodAdjacency.hasOwnProperty(k)) continue;
    adj[k] = {};
    var list = S.neighborhoodAdjacency[k] || [];
    for (var a = 0; a < list.length; a++) adj[k][list[a]] = true;
  }
  var folded = {};
  var fold = function (nh) {
    nh = String(nh || '').trim();
    if (!nh) return '';
    if (!folded.hasOwnProperty(nh)) {
      folded[nh] = adj[nh] ? nh : ((typeof resolveHoodOrChild_ === 'function' && resolveHoodOrChild_(ctx, nh)) || nh);
    }
    return folded[nh];
  };
  ctx._bondProximity = {
    fold: fold,
    adjacent: function (a, b) { var fa = fold(a), fb = fold(b); return !!fa && !!fb && fa !== fb && !!(adj[fa] && adj[fa][fb]); },
    near: function (a, b) { var fa = fold(a), fb = fold(b); return !!fa && !!fb && (fa === fb || !!(adj[fa] && adj[fa][fb])); }
  };
  return ctx._bondProximity;
}

function detectNewBonds_(ctx) {
  var rng = safeRand_(ctx);
  var S = ctx.summary || {};
  var currentCycle = S.cycleId || ctx.config.cycleCount || 0;
  var newBonds = [];
  var artsHoods = hoodNamesWithScene_(ctx, 'arts'); // engine.148 P3

  // v2.6 (Row 33): read the name-resolved bond-local pool — the shared array
  // carries POPIDs, which miss every name-keyed metadata lookup below.
  var activeCitizens = ctx._bondActivePool || S.cycleActiveCitizens || [];
  if (activeCitizens.length < 2) {
    Logger.log('detectNewBonds_: Less than 2 active citizens, skipping');
    return newBonds;
  }

  var citizenData = ctx._bondNameLookup || {};

  // v2.4: Use ctx.neighborhoodList instead of global
  var neighborhoodList = ctx.neighborhoodList || [];

  // engine.302 (builder 2026-10-19, ruling 6): no hood gate on forming a bond — proximity reads the
  // city's own adjacency (bondProximity_).
  var prox = bondProximity_(ctx);

  // v2.2: Calendar context
  var cal = ctx.bondCalendarContext || {};
  var holiday = cal.holiday || 'none';
  var holidayPriority = cal.holidayPriority || 'none';
  var sportsSeason = cal.sportsSeason || 'off-season';
  var isFirstFriday = cal.isFirstFriday || false;
  var isCreationDay = cal.isCreationDay || false;

  // engine.302 (builder 2026-10-19, ruling 8): no cap on new bonds. The old 2-4 a Cycle (2; major or
  // Oakland holiday 4; First Friday 3; sports band top 3) let the first pairs of the shuffled pool take
  // the whole week. Each citizen in the pool now meets one other pool citizen with chance
  // BOND_ENCOUNTER_CHANCE x their sociability factor (0.75-1.25, the bondPairFactor_ envelope) x the
  // week's calendar factor (the old raises as ratios over 2 — holiday x2, First Friday x1.5, sports top
  // x1.5 — the largest that applies, never multiplied). The met pair runs the lane chain below once; a
  // meeting with someone they already know, or with a pair already met this call, is spent.
  var calFactor = 1;
  if (holiday !== 'none' && (holidayPriority === 'oakland' || holidayPriority === 'major')) calFactor = Math.max(calFactor, 2);
  if (isFirstFriday) calFactor = Math.max(calFactor, 1.5);
  if (((ctx.summary && ctx.summary.sportsCity) || {}).band === 'top') calFactor = Math.max(calFactor, 1.5); // engine.281 (a): band, not the word
  var metPairs = {};
  var bondsCreated = 0, meetings = 0;

  for (var i = 0; i < activeCitizens.length; i++) {
    var citizenA = activeCitizens[i];
    var sociabilityFactor = 1 + 0.125 * bondDialPos_(ctx, citizenA, 'sociability');
    if (rng() >= bondDial_('bondEncounterChance') * sociabilityFactor * calFactor) continue;
    var pick = Math.floor(rng() * (activeCitizens.length - 1));
    if (pick >= i) pick++; // never themselves
    var citizenB = activeCitizens[pick];
    meetings++;
    {
      // v2.4: Use set lookup
      var key = getBondKey_(citizenA, citizenB);
      if (metPairs[key]) continue;
      metPairs[key] = true;
      if (ctx._bondKeySet && ctx._bondKeySet[key]) continue;

      var dataA = citizenData[citizenA] || {};
      var dataB = citizenData[citizenB] || {};

      // engine.67 step 9: the like-at-all threshold. Below 3 this pair never
      // bonds — no common ground, no shared world. Score stashed by pair key
      // so the romance flip can read it later without recomputing per cycle.
      var compat = bondCompatibility_(dataA, dataB, ctx);
      if (!ctx._bondCompatByKey) ctx._bondCompatByKey = {};
      ctx._bondCompatByKey[key] = compat;
      if (compat < 3) continue;
      var frictionLane = compat < 6; // 3-5: get along, and where enemies breed

      var sharedDomains = [];
      if ((dataA.UNI || '').toLowerCase().startsWith('y') && (dataB.UNI || '').toLowerCase().startsWith('y')) sharedDomains.push('UNI');
      if ((dataA.MED || '').toLowerCase().startsWith('y') && (dataB.MED || '').toLowerCase().startsWith('y')) sharedDomains.push('MED');
      if ((dataA.CIV || '').toLowerCase().startsWith('y') && (dataB.CIV || '').toLowerCase().startsWith('y')) sharedDomains.push('CIV');

      var sameTier = dataA.TierRole && dataA.TierRole === dataB.TierRole;

      var nhA = dataA.Neighborhood || '';
      var nhB = dataB.Neighborhood || '';
      var sameNeighborhood = nhA && nhA === nhB && neighborhoodList.indexOf(nhA) >= 0;
      var adjacentHood = !sameNeighborhood && prox.adjacent(nhA, nhB); // engine.302

      // ─────────────────────────────────────────────────────────────
      // v2.2/v2.4: CALENDAR-SPECIFIC BOND DETECTION
      // ─────────────────────────────────────────────────────────────

      // v2.4 FIX: FESTIVAL BONDS only for holidays some hood hosts (engine.148 P3: Scenes tag)
      var festivalHoods = holiday && holiday !== 'none' ? hoodNamesWithScene_(ctx, holiday) : [];
      if (festivalHoods.length && (holidayPriority === 'oakland' || holidayPriority === 'major')) {
        var inFestivalZone = festivalHoods.indexOf(nhA) >= 0 || festivalHoods.indexOf(nhB) >= 0;

        if (inFestivalZone && rng() < 0.4) {
          newBonds.push(makeBond_(
            citizenA, citizenB,
            BOND_TYPES.FESTIVAL,
            BOND_ORIGINS.FESTIVAL_ENCOUNTER,
            'COMMUNITY',
            nhA || nhB || 'Downtown',
            4,
            currentCycle,
            'Met during ' + ((ctx.summary && ctx.summary.holidayLabel) || holiday) + ' celebrations.',
            ctx
          ));
          bondsCreated++;
          continue;
        }
      }

      // SPORTS RIVALRIES during playoffs/championship
      // engine.204/205 §2.2: on a big game week (band high or top), not the phase word; the
      // draw scales with the week's intensity; the hoods are where the sport is (S.sportsZones)
      var sportsCityB = (ctx.summary && ctx.summary.sportsCity) || {};
      if (typeof sportsBandAtLeast_ === 'function' && sportsBandAtLeast_(sportsCityB, 'high')) {
        var sportsHoods = (ctx.summary && ctx.summary.sportsZones) || [];
        var inSportsZone = sportsHoods.indexOf(nhA) >= 0 || sportsHoods.indexOf(nhB) >= 0;

        if (inSportsZone && rng() < 0.3 * Math.min(1, Number(sportsCityB.intensity) || 0)) {
          newBonds.push(makeBond_(
            citizenA, citizenB,
            BOND_TYPES.SPORTS_RIVAL,
            BOND_ORIGINS.SPORTS_SEASON,
            'SPORTS',
            nhA || nhB || 'Jack London',
            5,
            currentCycle,
            sportsSeason === 'championship' ? 'Championship rivalry sparked.' : 'Playoff debate turned heated.',
            ctx
          ));
          bondsCreated++;
          continue;
        }
      }

      // FIRST FRIDAY professional/creative bonds
      if (isFirstFriday) {
        var inArtsDistrict = artsHoods.indexOf(nhA) >= 0 ||
                           artsHoods.indexOf(nhB) >= 0;

        if (inArtsDistrict && rng() < 0.35) {
          newBonds.push(makeBond_(
            citizenA, citizenB,
            BOND_TYPES.PROFESSIONAL,
            BOND_ORIGINS.FIRST_FRIDAY,
            'CULTURE',
            nhA || nhB || 'Uptown',
            4,
            currentCycle,
            'Connected at First Friday gallery crawl.',
            ctx
          ));
          bondsCreated++;
          continue;
        }
      }

      // CREATION DAY community bonds
      if (isCreationDay && sameNeighborhood) {
        if (rng() < 0.35) {
          newBonds.push(makeBond_(
            citizenA, citizenB,
            BOND_TYPES.ALLIANCE,
            BOND_ORIGINS.CREATION_DAY,
            'COMMUNITY',
            nhA,
            4,
            currentCycle,
            'Bonded over Oakland heritage at Creation Day.',
            ctx
          ));
          bondsCreated++;
          continue;
        }
      }

      // HOLIDAY GATHERINGS boost neighbor bonds
      var familyHolidays = ['Thanksgiving', 'Holiday', 'Easter', 'MothersDay', 'FathersDay'];
      if (familyHolidays.indexOf(holiday) >= 0 && sameNeighborhood) {
        if (rng() < 0.35) {
          newBonds.push(makeBond_(
            citizenA, citizenB,
            BOND_TYPES.NEIGHBOR,
            BOND_ORIGINS.HOLIDAY_GATHERING,
            'COMMUNITY',
            nhA,
            4,
            currentCycle,
            'Connected during ' + ((ctx.summary && ctx.summary.holidayLabel) || holiday) + ' neighborhood gathering.',
            ctx
          ));
          bondsCreated++;
          continue;
        }
      }

      // ─────────────────────────────────────────────────────────────
      // EXISTING BOND DETECTION (preserved from v2.1)
      // ─────────────────────────────────────────────────────────────

      // High overlap + same tier = rivalry potential
      if (sharedDomains.length >= 2 && sameTier) {
        newBonds.push(makeBond_(
          citizenA, citizenB,
          BOND_TYPES.TENSION,
          BOND_ORIGINS.CAREER_OVERLAP,
          sharedDomains.join('/'),
          sameNeighborhood ? nhA : '',
          4,
          currentCycle,
          'Competing in overlapping domains.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // engine.67 step 9 (Mike-approved routing): the friction lane. Exposed
      // pairs with little in common (compat 3-5, same block or same trade)
      // are where enemies breed — proximity without alignment. High-compat
      // pairs rarely turn rival; mismatched neighbors often do.
      var sameJobFamily = (function () {
        var fA = bondJobFamily_(dataA.Occupation || dataA.TierRole);
        return fA && fA === bondJobFamily_(dataB.Occupation || dataB.TierRole);
      })();
      if (frictionLane && (sameNeighborhood || adjacentHood || sameJobFamily) && rng() < 0.15) { // engine.302: + adjacent
        newBonds.push(makeBond_(
          citizenA, citizenB,
          BOND_TYPES.TENSION,
          BOND_ORIGINS.NEIGHBORHOOD,
          sameJobFamily ? 'WORK' : 'COMMUNITY',
          sameNeighborhood ? nhA : '',
          4,
          currentCycle,
          'Close quarters, little common ground.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // Same neighborhood = neighbor bond. engine.67 step 9: the friendship
      // lane leans in — high-compat neighbors connect half again as often.
      // engine.302: an adjacent hood is a neighbor too, across the line.
      if ((sameNeighborhood || adjacentHood) && rng() < (frictionLane ? 0.2 : 0.3)) {
        newBonds.push(makeBond_(
          citizenA, citizenB,
          BOND_TYPES.NEIGHBOR,
          BOND_ORIGINS.NEIGHBORHOOD,
          '',
          nhA,
          3,
          currentCycle,
          sameNeighborhood ? 'Neighbors in ' + nhA + '.' : 'Neighbors across the ' + nhA + '–' + nhB + ' line.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // engine.67 step 9: same trade, high compat — friendship through the work
      if (!frictionLane && sameJobFamily && rng() < 0.2) {
        newBonds.push(makeBond_(
          citizenA, citizenB,
          BOND_TYPES.FRIENDSHIP,
          BOND_ORIGINS.CAREER_OVERLAP,
          'WORK',
          sameNeighborhood ? nhA : '',
          3,
          currentCycle,
          'Same trade, same wavelength.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // Single shared domain = professional connection
      if (sharedDomains.length === 1 && rng() < 0.25) {
        newBonds.push(makeBond_(
          citizenA, citizenB,
          BOND_TYPES.PROFESSIONAL,
          BOND_ORIGINS.CAREER_OVERLAP,
          sharedDomains[0],
          sameNeighborhood ? nhA : '',
          3,
          currentCycle,
          'Colleagues in ' + sharedDomains[0] + ' sphere.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // Arc-based bond detection
      var arcA = getBondCitizenArc_(ctx, citizenA);
      var arcB = getBondCitizenArc_(ctx, citizenB);

      if (arcA && arcB && arcA.arcId === arcB.arcId) {
        var bondType = arcA.type === 'rivalry' ? BOND_TYPES.RIVALRY : BOND_TYPES.ALLIANCE;
        newBonds.push(makeBond_(
          citizenA, citizenB,
          bondType,
          BOND_ORIGINS.ARC_PROXIMITY,
          arcA.domainTag || '',
          arcA.neighborhood || '',
          5,
          currentCycle,
          'Brought together by ' + arcA.type + ' arc in ' + (arcA.neighborhood || 'the city') + '.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // Tier disparity = mentorship potential
      var tierA = parseTierLevel_(dataA.TierRole);
      var tierB = parseTierLevel_(dataB.TierRole);

      if (Math.abs(tierA - tierB) >= 2 && sharedDomains.length >= 1 && rng() < 0.15) {
        var mentor = tierA > tierB ? citizenA : citizenB;
        var protege = tierA > tierB ? citizenB : citizenA;
        newBonds.push(makeBond_(
          mentor, protege,
          BOND_TYPES.MENTORSHIP,
          BOND_ORIGINS.MENTOR_PROTEGE,
          sharedDomains[0],
          sameNeighborhood ? nhA : '',
          4,
          currentCycle,
          'Mentorship forming in ' + sharedDomains[0] + '.',
          ctx
        ));
        bondsCreated++;
        continue;
      }

      // engine.302 (ruling 6): a far pair no lane above took can still get along — the neighbor lane's
      // draw, last in the chain so every lane keeps its priority. The hood still weighs: a far pair has
      // no same-hood +3 in bondCompatibility_ (always the 3–5 get-along tier here), and a neighbor bond
      // with no hood fades 0.1 a week faster (updateExistingBonds_).
      if (!sameNeighborhood && !adjacentHood && rng() < (frictionLane ? 0.2 : 0.3)) {
        newBonds.push(makeBond_(
          citizenA, citizenB,
          BOND_TYPES.NEIGHBOR,
          BOND_ORIGINS.RANDOM_ENCOUNTER,
          '',
          '',
          3,
          currentCycle,
          'Crossed paths in the city.',
          ctx
        ));
        bondsCreated++;
        continue;
      }
    }
  }

  Logger.log('detectNewBonds_ v2.4: Found ' + newBonds.length + ' potential bonds from ' + meetings + ' meetings among ' + activeCitizens.length + ' active citizens (calendar: ' + holiday + ', factor ' + calFactor + ')');
  return newBonds;
}


// ============================================================
// CONFRONTATION TRIGGERS
// ============================================================

// engine.201b: the cycle of the latest "[Confrontation Cn]" stamp in a bond's notes, 0 if none.
function lastConfrontationCycle_(notes) {
  var re = /\[Confrontation C(\d+)\]/g, m, last = 0;
  while ((m = re.exec(String(notes || '')))) last = Number(m[1]);
  return last;
}

function checkConfrontationTriggers_(ctx) {
  var bonds = ctx.summary.relationshipBonds || [];
  var confrontations = [];
  var currentCycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;

  // v2.2: Calendar context
  var cal = ctx.bondCalendarContext || {};
  var sportsSeason = cal.sportsSeason || 'off-season';
  var sportsBandC = (ctx.summary.sportsCity && ctx.summary.sportsCity.band) || 'quiet';   // engine.281 (a)

  for (var i = 0; i < bonds.length; i++) {
    var bond = bonds[i];
    if (!bond) continue;
    if (bond.bondType !== BOND_TYPES.RIVALRY && bond.bondType !== BOND_TYPES.SPORTS_RIVAL) continue;
    if (bond.status !== BOND_STATUS.ACTIVE) continue;

    // v2.2: Sports rivalries have a lower confrontation threshold on a top-band week
    // (engine.281 (a): was the championship word)
    var threshold = 8;
    if (bond.bondType === BOND_TYPES.SPORTS_RIVAL && sportsBandC === 'top') {
      threshold = 6;
    }

    // engine.201b (S449): a feud RESTS between flare-ups. +1.5/cycle growth against −2 here had an
    // active rivalry confronting nearly every cycle (TrustGuarded 410 lines / 12 bench cycles);
    // gating only the sting left it firing 0 (no feud ever showed a quiet gap). Within
    // CONFRONT_ADAPT cycles of the last flare-up there is no confrontation at all.
    var lastConfront = lastConfrontationCycle_(bond.notes);
    if (lastConfront > 0 && currentCycle - lastConfront <= CONFRONT_ADAPT) continue;

    if (bond.intensity >= threshold) {
      var feudEnd = rollFeudEnding_(ctx, bond);   // engine.397: '' = it carries on (always, at bondFeudEndChance 0)
      confrontations.push({
        outcome: feudEnd || 'continued',
        type: 'CONFRONTATION_EVENT',
        citizenA: bond.citizenA,
        citizenB: bond.citizenB,
        bondId: bond.bondId,
        intensity: bond.intensity,
        domain: bond.domainTag,
        neighborhood: bond.neighborhood || '',
        cycle: currentCycle,
        // v2.2: Calendar context
        sportsSeason: sportsSeason,
        bondType: bond.bondType
      });

      bond.notes = (bond.notes || '') + ' [Confrontation C' + currentCycle + ']';
      if (feudEnd) {
        // engine.397: this one settled — no "it did not settle" line, no -2; the ending sets the bond
        endFeud_(ctx, bond, feudEnd, currentCycle);
        continue;
      }
      bond.intensity -= 2;
      noteBondConnectionShift_(ctx, bond, 'TrustGuarded', currentCycle); // engine.201 Wave 2: a confrontation with someone they know

      // v2.4 FIX: Clamp intensity after reduction
      if (bond.intensity < 0) bond.intensity = 0;
      bond.intensity = Math.round(bond.intensity * 100) / 100;
    }
  }

  return confrontations;
}


// ============================================================
// ALLIANCE BENEFITS
// ============================================================

function applyAllianceBenefits_(ctx) {
  var bonds = ctx.summary.relationshipBonds || [];
  var allianceBenefits = {};
  // engine.397 (builder 2026-12-10 "Turn it on"): World_Config bondAllyBoostScale. Read here, not through
  // bondDial_ — this runs before runBondEngine_ loads the bond dials. 0 = no lift, as every Cycle before.
  var rawScale = ctx.config ? ctx.config.bondAllyBoostScale : undefined;
  var scale = (rawScale === undefined || rawScale === null || typeof rawScale === 'boolean' || String(rawScale).trim() === '') ? NaN : Number(rawScale);
  if (!isFinite(scale) || scale < 0) throw new Error('applyAllianceBenefits_: World_Config bondAllyBoostScale missing, blank or not a number — ensureEngine356Config_ seeds it');
  if (scale === 0) { ctx.summary.allianceBenefits = allianceBenefits; return; }

  for (var i = 0; i < bonds.length; i++) {
    var bond = bonds[i];
    if (!bond) continue;
    if (bond.bondType !== BOND_TYPES.ALLIANCE &&
        bond.bondType !== BOND_TYPES.MENTORSHIP &&
        bond.bondType !== BOND_TYPES.NEIGHBOR &&
        bond.bondType !== BOND_TYPES.FESTIVAL) continue;  // v2.2: Festival bonds give benefits
    if (bond.status !== BOND_STATUS.ACTIVE) continue;

    var boost = 1.0;
    if (bond.bondType === BOND_TYPES.MENTORSHIP) boost = 1.3;
    else if (bond.bondType === BOND_TYPES.ALLIANCE) boost = 1.2;
    else if (bond.bondType === BOND_TYPES.NEIGHBOR) boost = 1.1;
    else if (bond.bondType === BOND_TYPES.FESTIVAL) boost = 1.15;  // v2.2
    boost = 1 + (boost - 1) * scale;

    var citizens = [bond.citizenA, bond.citizenB];
    for (var c = 0; c < citizens.length; c++) {
      var citizen = citizens[c];
      if (!allianceBenefits[citizen]) {
        allianceBenefits[citizen] = { boost: 1.0, allies: [], neighbors: [], festivalFriends: [] };
      }
      allianceBenefits[citizen].boost *= boost;

      var other = citizen === bond.citizenA ? bond.citizenB : bond.citizenA;
      if (bond.bondType === BOND_TYPES.NEIGHBOR) {
        allianceBenefits[citizen].neighbors.push(other);
      } else if (bond.bondType === BOND_TYPES.FESTIVAL) {
        allianceBenefits[citizen].festivalFriends.push(other);
      } else {
        allianceBenefits[citizen].allies.push(other);
      }
    }
  }

  for (var citizen in allianceBenefits) {
    if (allianceBenefits.hasOwnProperty(citizen)) {
      if (allianceBenefits[citizen].boost > 2.0) {
        allianceBenefits[citizen].boost = 2.0;
      }
      allianceBenefits[citizen].boost = Math.round(allianceBenefits[citizen].boost * 100) / 100;
    }
  }

  ctx.summary.allianceBenefits = allianceBenefits;
}


// ============================================================
// BOND SUMMARY
// ============================================================

function generateBondSummary_(ctx) {
  var bonds = ctx.summary.relationshipBonds || [];
  var confrontations = ctx.summary.pendingConfrontations || [];

  // v2.2: Calendar context
  var cal = ctx.bondCalendarContext || {};

  var activeBonds = [];
  for (var i = 0; i < bonds.length; i++) {
    if (bonds[i] && bonds[i].status === BOND_STATUS.ACTIVE) {
      activeBonds.push(bonds[i]);
    }
  }

  var summary = {
    totalBonds: bonds.length,
    activeBonds: activeBonds.length,
    rivalries: 0,
    alliances: 0,
    tensions: 0,
    mentorships: 0,
    neighbors: 0,
    professional: 0,
    festival: 0,        // v2.2
    sportsRival: 0,     // v2.2
    friendships: 0,     // engine.302: bonds deepen into friendship; counted beside the types they came from
    romantic: 0,        // engine.302
    family: 0,          // engine.397: 80 active at C119, counted nowhere
    pendingConfrontations: confrontations.length,
    highIntensityBonds: 0,
    hottestBonds: [],
    // v2.2: Calendar context
    calendarContext: {
      holiday: cal.holiday || 'none',
      holidayPriority: cal.holidayPriority || 'none',
      isFirstFriday: cal.isFirstFriday || false,
      isCreationDay: cal.isCreationDay || false,
      sportsSeason: cal.sportsSeason || 'off-season'
    }
  };

  for (var j = 0; j < activeBonds.length; j++) {
    var b = activeBonds[j];
    if (!b) continue;
    if (b.bondType === BOND_TYPES.RIVALRY) summary.rivalries++;
    if (b.bondType === BOND_TYPES.ALLIANCE) summary.alliances++;
    if (b.bondType === BOND_TYPES.TENSION) summary.tensions++;
    if (b.bondType === BOND_TYPES.MENTORSHIP) summary.mentorships++;
    if (b.bondType === BOND_TYPES.NEIGHBOR) summary.neighbors++;
    if (b.bondType === BOND_TYPES.PROFESSIONAL) summary.professional++;
    if (b.bondType === BOND_TYPES.FESTIVAL) summary.festival++;
    if (b.bondType === BOND_TYPES.SPORTS_RIVAL) summary.sportsRival++;
    if (b.bondType === BOND_TYPES.FRIENDSHIP) summary.friendships++;
    if (b.bondType === BOND_TYPES.ROMANTIC) summary.romantic++;
    if (b.bondType === BOND_TYPES.FAMILY) summary.family++;
    if (b.intensity >= 7) summary.highIntensityBonds++;
  }

  var hottestBonds = [];
  for (var hb = 0; hb < activeBonds.length; hb++) {
    if (activeBonds[hb] && activeBonds[hb].intensity >= 5) {
      hottestBonds.push(activeBonds[hb]);
    }
  }
  hottestBonds.sort(function(a, b) { return b.intensity - a.intensity; });
  hottestBonds = hottestBonds.slice(0, 5);

  summary.hottestBonds = [];
  for (var hbi = 0; hbi < hottestBonds.length; hbi++) {
    var hbond = hottestBonds[hbi];
    if (!hbond) continue;
    summary.hottestBonds.push({
      citizens: hbond.citizenA + ' <-> ' + hbond.citizenB,
      type: hbond.bondType,
      intensity: hbond.intensity,
      neighborhood: hbond.neighborhood || '',
      origin: hbond.origin || ''  // v2.2: Include origin for calendar bonds
    });
  }

  ctx.summary.bondSummary = summary;
}


// ============================================================
// HELPER FUNCTIONS
// ============================================================

function makeBond_(citizenA, citizenB, bondType, origin, domainTag, neighborhood, intensity, cycle, notes, ctx) {
  var bond = {
    bondId: generateBondId_(ctx),
    cycleCreated: cycle,
    // S312 bond-key repair — POPID-canonical at creation (unique-name resolve via
    // shared ctx.ledger; unresolvable names pass through). Keeps getBondKey_ dedup
    // aligned with the POPID-keyed rows loaded from the sheet.
    citizenA: normalizeBondCitizenId_(ctx, citizenA),
    citizenB: normalizeBondCitizenId_(ctx, citizenB),
    bondType: bondType,
    intensity: intensity,
    origin: origin,
    domainTag: domainTag || '',
    neighborhood: neighborhood || '',
    status: BOND_STATUS.ACTIVE,
    lastUpdate: cycle,
    notes: notes || '',
    // v2.4: Calendar context stamped at creation
    holiday: 'none',
    holidayPriority: 'none',
    isFirstFriday: false,
    isCreationDay: false,
    sportsSeason: 'off-season'
  };

  // Stamp calendar context if available
  if (ctx && ctx.bondCalendarContext) {
    var cal = ctx.bondCalendarContext;
    bond.holiday = cal.holiday || 'none';
    bond.holidayPriority = cal.holidayPriority || 'none';
    bond.isFirstFriday = !!cal.isFirstFriday;
    bond.isCreationDay = !!cal.isCreationDay;
    bond.sportsSeason = cal.sportsSeason || 'off-season';
  }

  return bond;
}

function generateBondId_(ctx) {
  var rng = safeRand_(ctx);
  var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';

  // engine.128 — prime the seen-set from bonds already loaded this cycle, once.
  // The 53 observed duplicates were CROSS-cycle (c102 vs c103), so guarding only
  // within a single run would not have caught them. Lazy so it works no matter
  // which load path populated ctx.summary.relationshipBonds.
  if (ctx && !ctx._bondIdSetPrimed) {
    ctx._bondIdSetPrimed = true;
    var loaded = (ctx.summary && ctx.summary.relationshipBonds) || [];
    seedGeneratedIds_(ctx, 'bond', loaded.map(function (b) {
      return String((b && (b.bondId || b.BondId)) || '').replace(/^BOND-/, '');
    }));
  }

  // Was a bare 8-char draw returned with no uniqueness check. BondId is read as
  // a lookup key at bondEngine.js:1670 — a duplicate silently resolves to the
  // wrong bond, which is how 53 collisions survived unnoticed for 100+ cycles.
  return uniqueGeneratedId_(ctx, 'bond', function () {
    var id = '';
    for (var i = 0; i < 8; i++) {
      id += chars.charAt(Math.floor(rng() * chars.length));
    }
    return id;
  });
}

function bondExists_(ctx, citizenA, citizenB) {
  // v2.4: Use set lookup if available
  if (ctx._bondKeySet) {
    var key = getBondKey_(citizenA, citizenB);
    return !!ctx._bondKeySet[key];
  }

  // Fallback to linear search. engine.397 (agy 12-14 #1): the severed rows the loader set aside count too, so a
  // pair that cut each other off is not handed a new bond by a caller that runs before runBondEngine_ builds the
  // key set (Phase5-ApprovalRatings' demotion grudge).
  var bonds = (ctx.summary.relationshipBonds || []).concat(ctx.summary.relationshipBondsSevered || []);
  for (var i = 0; i < bonds.length; i++) {
    var b = bonds[i];
    if (b && (
      (b.citizenA === citizenA && b.citizenB === citizenB) ||
      (b.citizenA === citizenB && b.citizenB === citizenA)
    )) {
      return true;
    }
  }
  return false;
}

// getCitizenBonds_ def deleted S199 (Phase B.5 collision dedup) —
// canonical impl lives in phase05-citizens/runRelationshipEngine.js (winner adds POPID normalization — strictly safer),
// resolved via Apps Script flat namespace.

function getRivalryIntensity_(ctx, citizenA, citizenB) {
  var bonds = ctx.summary.relationshipBonds || [];
  for (var i = 0; i < bonds.length; i++) {
    var b = bonds[i];
    if (b && (b.bondType === BOND_TYPES.RIVALRY || b.bondType === BOND_TYPES.SPORTS_RIVAL) &&
        ((b.citizenA === citizenA && b.citizenB === citizenB) ||
         (b.citizenA === citizenB && b.citizenB === citizenA))) {
      return b.intensity;
    }
  }
  return 0;
}

function parseTierLevel_(tierRole) {
  if (!tierRole) return 0;
  var match = tierRole.toString().match(/(\d+)/);
  return match ? parseInt(match[1], 10) : 0;
}

function getBondCitizenArc_(ctx, citizenId) {
  var arcs = ctx.summary.eventArcs || [];

  for (var i = 0; i < arcs.length; i++) {
    var arc = arcs[i];
    if (!arc || arc.phase === 'resolved') continue;
    var involved = arc.involvedCitizens || [];
    for (var j = 0; j < involved.length; j++) {
      var c = involved[j];
      var cId = typeof c === 'string' ? c : (c.id || c.name || '');
      if (cId === citizenId) {
        return arc;
      }
    }
  }

  return null;
}

// getCombinedEventBoost_ def deleted S199 (Phase B.6 collision dedup) —
// canonical impl lives in phase05-citizens/runRelationshipEngine.js, resolved
// via Apps Script flat namespace. NOTE — divergence preserved for future
// audit: the runRelationshipEngine winner uses `citizenInActiveArc_` (object-
// only) instead of `getBondCitizenArc_` (string-or-object) and its phaseBoosts
// dict has 'mid' instead of 'rising' + adds 'resolved'=1.0. When bond infra
// is restored, validate which arc-phase taxonomy is canonical (rising vs mid
// — see processArcLifeCyclev1.js determinePhase_) and adjust the surviving
// def if needed.


// ============================================================
// RESOLUTION FUNCTIONS
// ============================================================

// engine.397 (builder 2026-12-10, "Yes, by the pair's dials" · "1 in 4" · truce "Yes, in their hands" · lines
// "Approve as written"): a feud can end at a confrontation. Until now resolveRivalry_ had no caller — 33 of 53
// live rivalries sat at 10 and 54 of 65 feuds had confronted, none ever ending.
var FEUD_END_TEXT = {
  truce: function(name) { return 'called a truce with ' + name + ' — not friends, but done fighting'; },
  severed: function(name) { return 'cut ties with ' + name + ' for good'; },
  alliance: function(name) { return 'ended up on the same side as ' + name + ', after everything'; }
};
function bondUnderTruce_(bond) {
  return /\[Uneasy truce C\d+\]/.test(String((bond && bond.notes) || ''));
}
/**
 * '' (the feud carries on) or 'truce' | 'severed' | 'alliance'. The chance is bondFeudEndChance x 0.5-1.5 by the
 * four dials (both people's composure and warmth, each -2..+2); the outcome is the three shares, truce and
 * allies leaning to warm pairs, a cut-off to cold ones. At bondFeudEndChance 0 it draws nothing.
 */
function rollFeudEnding_(ctx, bond) {
  var endChance = bondDial_('bondFeudEndChance');
  if (!(endChance > 0)) return '';
  var rng = safeRand_(ctx);
  var wA = bondDialPos_(ctx, bond.citizenA, 'warmth'), wB = bondDialPos_(ctx, bond.citizenB, 'warmth');
  var cA = bondDialPos_(ctx, bond.citizenA, 'composure'), cB = bondDialPos_(ctx, bond.citizenB, 'composure');
  var lean = (wA + wB + cA + cB) / 4;
  if (!(rng() < endChance * (1 + 0.25 * lean))) return '';
  var warm = (wA + wB) / 2;
  var wTruce = bondDial_('bondFeudTruceShare') * (1 + 0.25 * warm);
  var wAlly = bondDial_('bondFeudAllyShare') * (1 + 0.25 * warm);
  var wSever = bondDial_('bondFeudSeverShare') * (1 - 0.25 * warm);
  var total = wTruce + wAlly + wSever;
  if (!(total > 0)) return '';
  var pick = rng() * total;
  return pick < wTruce ? 'truce' : (pick < wTruce + wSever ? 'severed' : 'alliance');
}
function endFeud_(ctx, bond, outcome, cycle) {
  resolveRivalry_(ctx, bond.bondId, outcome);
  var S = ctx.summary || (ctx.summary = {});
  S.feudsEnded = S.feudsEnded || { truce: 0, severed: 0, alliance: 0 };
  S.feudsEnded[outcome] = (S.feudsEnded[outcome] || 0) + 1;
  if (!ctx.ledger) return;
  if (!ctx._bondDialIndex) ctx._bondDialIndex = buildBondLedgerIndex_(ctx) || {};
  var aId = normalizeBondCitizenId_(ctx, bond.citizenA), bId = normalizeBondCitizenId_(ctx, bond.citizenB);
  var a = ctx._bondDialIndex[aId], b = ctx._bondDialIndex[bId];
  // engine.401 J12 (ruled 2026-12-15, "Yes, cut-off only"): a cut-off is a falling-out, not a tie made — TrustGuarded
  // (warmth -1, utilities/citizenDialMap.js; the hard-week colour in the city view). 'Bond' is warmth +1: before this, a
  // citizen who cut ties for good grew warmer. Truce and allies keep 'Bond'. Words unchanged.
  var endTag = outcome === 'severed' ? 'TrustGuarded' : 'Bond';
  if (a) appendBondLifeLine_(ctx, a.idx, endTag, FEUD_END_TEXT[outcome]((b && b.name) || 'them'), cycle, bId);
  if (b) appendBondLifeLine_(ctx, b.idx, endTag, FEUD_END_TEXT[outcome]((a && a.name) || 'them'), cycle, aId);
  if (a && b) {
    var how = outcome === 'truce' ? 'have called a truce' : (outcome === 'severed' ? 'have cut each other off for good' : 'have ended up on the same side');
    S.storyHooks = S.storyHooks || [];
    S.storyHooks.push({
      hookType: 'FEUD_ENDED', severity: 3, priority: 3,
      description: a.name + ' and ' + b.name + ' — a long feud in ' + (bond.neighborhood || a.hood || 'the city') + ' is over: they ' + how,
      cycleGenerated: cycle, neighborhood: bond.neighborhood || a.hood || '',
      domain: 'COMMUNITY', text: a.name + ' and ' + b.name + ' ' + how
    });
  }
}

function resolveRivalry_(ctx, bondId, outcome) {
  var bonds = ctx.summary.relationshipBonds || [];
  var bond = null;
  for (var i = 0; i < bonds.length; i++) {
    if (bonds[i] && bonds[i].bondId === bondId) {
      bond = bonds[i];
      break;
    }
  }

  if (!bond) return;

  var currentCycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;

  if (outcome === 'continued') {
    bond.intensity = 5;
    bond.notes += ' [Rivalry continues C' + currentCycle + ']';
  } else if (outcome === 'truce') {
    bond.bondType = BOND_TYPES.TENSION;
    bond.intensity = 3;
    bond.notes += ' [Uneasy truce C' + currentCycle + ']';
  } else if (outcome === 'alliance') {
    bond.bondType = BOND_TYPES.ALLIANCE;
    bond.intensity = 6;
    bond.notes += ' [Unexpected alliance C' + currentCycle + ']';
  } else if (outcome === 'severed') {
    bond.status = BOND_STATUS.SEVERED;
    bond.intensity = 0;
    bond.notes += ' [Bond severed C' + currentCycle + ']';
  }

  bond.lastUpdate = currentCycle;
}

// ════════════════════════════════════════════════════════════════════════════
// engine.57 P5 — ROMANCE, MARRIAGE, TRIANGLE HATE (physics, no quotas)
// ════════════════════════════════════════════════════════════════════════════

// Tuning constants — the world's biology, not its script. No output caps.
// (Mike's "dials" = the TraitProfile system; these are engine constants.)
// engine.59 S320 grounding: live friendship intensities ran 1-5.6 and the
// old threshold 7 was UNREACHABLE — friendship had no growth path at all.
// The organic romance pipeline had never fired once.
var HOME_OWNED_COURTSHIP_BOOST = 2.0; // engine.153 (S412, builder's chain): "once you have a house your odds of marriage increase" — an OWNED home beats a rented household beats none
var HOUSEHOLD_COURTSHIP_BOOST = 1.5; // engine.74 (S328, Mike-direct): an established
                                     // home feeds courtship — either partner holding
                                     // a household boosts the romance step chance
var TRIANGLE_BIRTH_INTENSITY = 5; // rivals born from a shared love start here
var CONFRONT_ADAPT = 6;           // engine.201b: a feud rests this many cycles after a confrontation before it can flare again
// engine.66e (S324, Mike-direct): romance growth is a per-cycle CHANCE draw,
// not a rate — see the ROMANTIC block in updateBondIntensities. The old flat
// constants (0.3/0.6 = weeks to marry; then 0.02/0.05 = a forced uniform
// slog) are both dead: chance decides, everything can happen, most doesn't.
var GC_MARRY_CHANCE = 0.02;   // engine.59: lottery base per no-prospects single per cycle
var GC_POOL_REF = 60;         // engine.59: scarcity denominator (matches gen F-floor)
var GC_SPOUSE_INCOME = 48000; // engine.59: same rate as off-camera spouse pricing

// engine.154 (S413): the drawn spouse's net-worth band = the citizen's own band
// ± 1 (seeded thirds), clamped into the hood's authored WealthMin..WealthMax
// when known, then a seeded point inside that band. Pure on its inputs.
function spouseNetWorthFor_(ctx, citizenNetWorth, hood, seed) {
  if (typeof deriveWealthLevel_ !== 'function' || typeof netWorthForBand_ !== 'function' || typeof rand01_ !== 'function') return null;
  var band = deriveWealthLevel_(0, 0, citizenNetWorth, 0);
  var u = rand01_(seed, 'spouseBand');
  if (u < 1 / 3) band -= 1; else if (u >= 2 / 3) band += 1;
  var hs = ctx && ctx.summary && ctx.summary.neighborhoodState && ctx.summary.neighborhoodState[String(hood || '').trim()];
  if (hs) {
    var lo = Number(hs.wealthMin), hi = Number(hs.wealthMax);
    if (lo > 0 && band < lo) band = lo;
    if (hi > 0 && band > hi) band = hi;
  }
  band = Math.max(0, Math.min(12, band));
  return netWorthForBand_(band, rand01_(seed, 'spouseNetWorth'));
}

// engine.154: the ledger's own adult education distribution, by hood and age
// bracket, in the shape deriveEducationLevel_ reads (byNeighborhood[hood]
// .educationByAge[bracket] with a citywide fallback). One pass per ctx.
function hoodEducationFreq_(ctx) {
  if (ctx._hoodEducationFreq154) return ctx._hoodEducationFreq154;
  var out = { byNeighborhood: {}, citywide: { educationByAge: {} } };
  ctx._hoodEducationFreq154 = out;
  if (!ctx.ledger || !ctx.ledger.rows || typeof ageBracket_ !== 'function') return out;
  var h = ctx.ledger.headers, idx = function(n) { return h.indexOf(n); };
  var iH = idx('Neighborhood'), iE = idx('EducationLevel'), iB = idx('BirthYear'), iS = idx('Status');
  if (iH < 0 || iE < 0 || iB < 0) return out;
  var cycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;
  var simYear = simYearOf_(ctx, cycle);
  for (var r = 0; r < ctx.ledger.rows.length; r++) {
    var row = ctx.ledger.rows[r];
    if (iS >= 0 && String(row[iS] || 'active').toLowerCase() === 'deceased') continue;
    var by = Number(row[iB]) || 0;
    if (by <= 1900) continue;
    var age = simYear - by;
    if (age < 18) continue;
    var edu = String(row[iE] || '').trim();
    if (!edu) continue;
    var hood = String(row[iH] || '').trim();
    var br = ageBracket_(age);
    if (hood) {
      var nb = out.byNeighborhood[hood] = out.byNeighborhood[hood] || { educationByAge: {} };
      var nba = nb.educationByAge[br] = nb.educationByAge[br] || {};
      nba[edu] = (nba[edu] || 0) + 1;
    }
    var ca = out.citywide.educationByAge[br] = out.citywide.educationByAge[br] || {};
    ca[edu] = (ca[edu] || 0) + 1;
  }
  return out;
}

function bondInWorldStamp_(cycle) {
  var y = Math.floor((cycle - 1) / 52) + 1;
  var c = ((cycle - 1) % 52) + 1;
  return 'Y' + y + 'C' + c;
}

// engine.59 fix (S320): signature had an unused popId param while every
// caller passes 5 args — tag/text/cycle each shifted one slot, so EVERY bond
// LifeHistory line printed mangled ('YNaNCNaN — [married X...] 104'). Latent
// since P5 shipped; surfaced by the first wedding ever fired (Hill, C104).
// engine.201 Wave 2 (builder ruling 2, 2026-09-13): a named bond changing state is the world acting on
// BOTH citizens — sociability down when it goes cold, up when it picks back up; warmth down on a
// confrontation. Rivalry / tension / sports-rival bonds going quiet is not a lost connection, so only the
// confrontation reads them. One line per citizen per tag per cycle (a citizen losing touch with five
// people still nets -5 in the fold; the cell does not carry five lines).
var BOND_CONNECTION_TYPES = { friendship: 1, family: 1, romantic: 1, mentorship: 1, alliance: 1, neighbor: 1, professional: 1, festival: 1 };
var BOND_SHIFT_TEXT = {
  ConnectionWithdrawn: function(name) { return 'had not really talked to ' + name + ' in a while'; },
  ConnectionMaintained: function(name) { return 'picked things back up with ' + name; },
  TrustGuarded: function(name) { return 'had it out with ' + name + ', and it did not settle'; }
};
function noteBondConnectionShift_(ctx, bond, tag, cycle) {
  if (!bond || !ctx || !ctx.ledger) return;
  if (tag !== 'TrustGuarded' && !BOND_CONNECTION_TYPES[String(bond.bondType || '').toLowerCase()]) return;
  var S = ctx.summary || (ctx.summary = {});
  if (!ctx._bondDialIndex) ctx._bondDialIndex = buildBondLedgerIndex_(ctx) || {};
  var lined = S.bondDialLined || (S.bondDialLined = {});
  var counts = S.bondDialCounts || (S.bondDialCounts = {});
  var aId = normalizeBondCitizenId_(ctx, bond.citizenA), bId = normalizeBondCitizenId_(ctx, bond.citizenB);
  var a = ctx._bondDialIndex[aId];
  var b = ctx._bondDialIndex[bId];
  if (!a || !b) return;
  var pair = [[a, b, bId], [b, a, aId]];
  for (var i = 0; i < 2; i++) {
    var me = pair[i][0], other = pair[i][1], otherId = pair[i][2];
    var key = me.idx + '|' + tag;
    counts[tag] = (counts[tag] || 0) + 1;
    if (lined[key]) continue;
    lined[key] = true;
    appendBondLifeLine_(ctx, me.idx, tag, BOND_SHIFT_TEXT[tag](other.name || 'them'), cycle, otherId);
  }
}

function appendBondLifeLine_(ctx, ledgerIdx, tag, text, cycle, withPop) {
  // ctx.ledger mutation (Phase 42 §5.6) — the citizen REMEMBERS the event;
  // wakes and interviews read LifeHistory, so this is what makes a bond real.
  var header = ctx.ledger.headers;
  var iLife = header.indexOf('LifeHistory');
  if (iLife < 0) return;
  var row = ctx.ledger.rows[ledgerIdx];
  if (!row) return;
  // engine.413 Leg 1: a child under 5 is written no bond line (cell or log); the other party's line stands.
  if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, row, header)) return;
  var line = bondInWorldStamp_(cycle) + ' — [' + tag + '] ' + text;
  row[iLife] = (row[iLife] ? row[iLife] + '\n' : '') + line;
  ctx.ledger.dirty = true;
  // engine.356 (builder 2026-11-21: "this bond system still isn't wired into the sim"): the same line goes
  // on LifeHistory_Log. Until now every bond line — lost touch, picked things back up, had it out, more
  // than friends, a wedding, a congregation joined or left — lived only in the citizen's own cell, so the
  // week the dump, the desks and the city view read held none of them (C115–C116 log rows with a bond tag:
  // 0, against 31 people with one in their cell at C116). One row, the engine's own tag and words; the
  // other person rides as contactPopId (the generator's tag) when the caller knows them. Dials are folded
  // from the cell, not the log, so nothing is counted twice. Phase5-Bonds runs before the executor.
  // The tag is written BARE unless a contact rides on it: the wake's milestone reader, the citizen cards
  // and the engine auditor match a wedding as exactly "Wedding" and the Lives desk as "Wedding" or
  // "Wedding-…" (lib/wakePerception.js MILESTONE_TAGS, buildCitizenCards.js ARCH_MILESTONE_RE,
  // engineAuditor.js, buildLivesSlice.js) — the first cut wrote "Wedding|source:bond" and none of them
  // would have seen it. Only the three connection-shift tags carry a contact, and nothing matches those
  // exactly on the log.
  if (typeof queueAppendIntent_ === 'function') {
    var iPop = header.indexOf('POPID'), iFirst = header.indexOf('First'), iLast = header.indexOf('Last'),
        iHood = header.indexOf('Neighborhood');
    var who = iPop >= 0 ? String(row[iPop] || '') : '';
    if (who) {
      var nm = (((iFirst >= 0 ? row[iFirst] : '') || '') + ' ' + ((iLast >= 0 ? row[iLast] : '') || '')).trim();
      var logTag = withPop ? (tag + '|contactPopId:' + withPop) : String(tag);
      queueAppendIntent_(ctx, 'LifeHistory_Log', [ctx.now, who, nm, logTag, text,
        iHood >= 0 ? (row[iHood] || '') : '', cycle, '', withPop ? String(withPop) : ''], 'engine.356 bond line', 'citizens', 60);   // cut A5: PlaceId (a bond line has none), WithPopId
    }
  }
}

// engine.59 (S320): TraitProfile parse — Mike's dials reaching bond physics.
// Format: Archetype:Striver|Mods:...|drive:79|sociability:60|warmth:74|...
function bondTraitOf_(ctx, popId, trait) {
  if (!ctx._bondTraits) {
    ctx._bondTraits = {};
    ctx._bondDials = {}; // engine.178: DialState strings, same dual key
    ctx._bondTraitStats = { hits: 0, misses: 0 };
    var header = ctx.ledger ? ctx.ledger.headers : null;
    if (header) {
      var iPop = -1, iTP = -1, iF = -1, iL = -1, iDS = -1;
      for (var hh = 0; hh < header.length; hh++) {
        var hn = String(header[hh] || '').trim();
        if (hn === 'POPID') iPop = hh;
        else if (hn === 'TraitProfile') iTP = hh;
        else if (hn === 'First') iF = hh;
        else if (hn === 'Last') iL = hh;
        else if (hn === 'DialState') iDS = hh;
      }
      if (iPop >= 0 && iTP >= 0) {
        for (var r = 0; r < ctx.ledger.rows.length; r++) {
          var tp = String(ctx.ledger.rows[r][iTP] || '');
          // engine.178 (S438): the band surface fills whether or not the row carries a face
          if (iDS >= 0) {
            var dsStr = String(ctx.ledger.rows[r][iDS] || '');
            if (dsStr) {
              ctx._bondDials[String(ctx.ledger.rows[r][iPop]).trim().toUpperCase()] = dsStr;
              if (iF >= 0 && iL >= 0) {
                var nmKey2 = (String(ctx.ledger.rows[r][iF] || '').trim() + ' ' + String(ctx.ledger.rows[r][iL] || '').trim()).trim().toLowerCase();
                if (nmKey2) ctx._bondDials[nmKey2] = dsStr;
              }
            }
          }
          if (!tp) continue;
          // dual-key (S312 pattern): POPID + lowercase full name — bond rows
          // are POPID-canonical but defensive against any name-shaped stragglers
          ctx._bondTraits[String(ctx.ledger.rows[r][iPop]).trim().toUpperCase()] = tp;
          if (iF >= 0 && iL >= 0) {
            var nmKey = (String(ctx.ledger.rows[r][iF] || '').trim() + ' ' + String(ctx.ledger.rows[r][iL] || '').trim()).trim().toLowerCase();
            if (nmKey) ctx._bondTraits[nmKey] = tp;
          }
        }
      }
      Logger.log('engine.59 diag: trait map built, ' + Object.keys(ctx._bondTraits).length + ' keys');
    }
  }
  var key = String(popId || '').trim();
  var s = ctx._bondTraits[key.toUpperCase()] || ctx._bondTraits[key.toLowerCase()];
  if (!s) { ctx._bondTraitStats.misses++; return 50; } // neutral when unprofiled
  ctx._bondTraitStats.hits++;
  var m = s.match(new RegExp(trait + ':(\\d+)'));
  return m ? Number(m[1]) : 50;
}

// engine.178 (S438): the dial surface replaces the face regex — the dial on the signed scale
// -2..+2, by the number and unrounded (engine.349 Task 14: 50 -> 0, 55 -> 0.25, 70 -> 1), off
// the row's live DialState (base+mood) via the same getCitizenDialBands_ seam every
// generator reads; the face (`warmth:NN`) is the cadence-lagged fallback, a miss is 0.
function bondDialPos_(ctx, popId, dial) {
  bondTraitOf_(ctx, popId, dial); // ensures the maps are built (same walk)
  var key = String(popId || '').trim();
  var ds = ctx._bondDials ? (ctx._bondDials[key.toUpperCase()] || ctx._bondDials[key.toLowerCase()]) : null;
  if (ds && typeof getCitizenDialBands_ === 'function') {
    var gb = getCitizenDialBands_(ctx, key.toUpperCase(), ds);
    if (gb && gb.pos && gb.pos[dial] != null) return gb.pos[dial];
  }
  return dialPos_(bondTraitOf_(ctx, popId, dial)); // face fallback, 0-100 -> the same scale
}
// Pair factor 0.75x (both at 10 or under) .. 1.25x (both at 90 or over), the engine.59 envelope kept
function bondPairFactor_(ctx, popA, popB, dial) {
  return 1 + 0.125 * ((bondDialPos_(ctx, popA, dial) + bondDialPos_(ctx, popB, dial)) / 2);
}
// Pair warmth: 0.75x (cold pair) .. 1.25x (warm pair)
function bondWarmthFactor_(ctx, popA, popB) { return bondPairFactor_(ctx, popA, popB, 'warmth'); }
// Pair family-mindedness: same scale — courts and marries faster
function bondFamilyFactor_(ctx, popA, popB) { return bondPairFactor_(ctx, popA, popB, 'family'); }

// engine.59 (S320): suitor fitness — education, savings, debt as courtship
// physics (Mike: "who gets a wife"). Clamp 0.6-1.4; nobody excluded, only paced.
function bondFitnessOf_(person) {
  var f = 1.0;
  var edu = String(person.edu || '').toLowerCase();
  if (edu === 'masters' || edu === 'doctorate') f += 0.15;
  else if (edu === 'bachelors') f += 0.08;
  if (person.savings >= 0.10) f += 0.10;
  else if (person.savings >= 0.05) f += 0.05;
  if (person.debt >= 5) f -= 0.15;
  else if (person.debt >= 3) f -= 0.05;
  return Math.max(0.6, Math.min(1.4, f));
}

// engine.356 cut B: HouseholdId -> HouseholdType, lower-cased ('couple' | 'family' | 'solo' | 'single' | ...), one
// read per cycle, dissolved households left out. A failed read gives an empty map (no housemate bond is made).
function householdTypeById_(ctx) {
  if (ctx._householdTypeById356) return ctx._householdTypeById356;
  var map = {};
  ctx._householdTypeById356 = map;
  try {
    var sheet = ctx.ss ? ctx.ss.getSheetByName('Household_Ledger') : null;
    if (!sheet || sheet.getLastRow() < 2) return map;
    var v = sheet.getDataRange().getValues();
    var h = v[0], iId = h.indexOf('HouseholdId'), iTy = h.indexOf('HouseholdType'), iSt = h.indexOf('Status');
    if (iId < 0 || iTy < 0) return map;
    for (var r = 1; r < v.length; r++) {
      if (iSt >= 0 && String(v[r][iSt] || '').toLowerCase() === 'dissolved') continue;
      var id = String(v[r][iId] || '').trim();
      if (id) map[id] = String(v[r][iTy] || '').trim().toLowerCase();
    }
  } catch (e) { Logger.log('householdTypeById_: ' + e.message); }
  return map;
}

// engine.153 (S412): HouseholdId -> HousingType ('owned' | 'rented' | ''), one read per cycle.
function householdHousingById_(ctx) {
  if (ctx._householdHousingById153) return ctx._householdHousingById153;
  var map = {};
  ctx._householdHousingById153 = map;
  try {
    var sheet = ctx.ss ? ctx.ss.getSheetByName('Household_Ledger') : null;
    if (!sheet || sheet.getLastRow() < 2) return map;
    var v = sheet.getDataRange().getValues();
    var h = v[0], iId = h.indexOf('HouseholdId'), iHT = h.indexOf('HousingType'), iSt = h.indexOf('Status');
    if (iId < 0 || iHT < 0) return map;
    for (var r = 1; r < v.length; r++) {
      if (iSt >= 0 && String(v[r][iSt] || '').toLowerCase() === 'dissolved') continue;
      var id = String(v[r][iId] || '').trim();
      if (id) map[id] = String(v[r][iHT] || '').trim().toLowerCase() || 'rented';
    }
  } catch (e) { Logger.log('householdHousingById_: ' + e.message); }
  return map;
}
// The courtship-step multiplier for a pair: an owned home on either side beats a
// rented household beats none. Pure; '' or undefined = no household.
function courtshipHousingBoost_(housingA, housingB) {
  var a = String(housingA || '').toLowerCase(), b = String(housingB || '').toLowerCase();
  if (a === 'owned' || b === 'owned') return HOME_OWNED_COURTSHIP_BOOST;
  if (a || b) return HOUSEHOLD_COURTSHIP_BOOST;
  return 1;
}
// engine.151 (S413): the courtship-step multiplier for the pair's best rung —
// tierPayFactor_ (processAdvancementIntake.js, shared scope); missing = ×1.
function courtshipTierBoost_(tierA, tierB) {
  if (typeof tierPayFactor_ !== 'function') return 1;
  var a = Math.round(Number(tierA)) || 4, b = Math.round(Number(tierB)) || 4;
  return tierPayFactor_(Math.min(a, b));
}

function buildBondLedgerIndex_(ctx) {
  // POPID -> {idx, marital, gender, birthYear, householdId, income, name, hood,
  //           tier, edu, debt, savings} (engine.59 fields for the marriage market)
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var idx = function(n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iFirst = idx('First'), iLast = idx('Last'),
      iMar = idx('MaritalStatus'), iGen = idx('Gender'), iBirth = idx('BirthYear'),
      iHH = idx('HouseholdId'), iInc = idx('Income'), iHood = idx('Neighborhood'),
      iStatus = idx('Status'), iTier = idx('Tier'), iEdu = idx('EducationLevel'),
      iDebt = idx('DebtLevel'), iSav = idx('SavingsRate'), iSp = idx('SpouseId');
  if (iPop < 0) return null;
  var map = {};
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var status = (String(row[iStatus] == null ? '' : row[iStatus]).trim() || 'active').toLowerCase();
    if (status !== 'active' && status !== 'retired' && status !== 'unemployed') continue; // engine.369 Cut 3: a retiree bonds, courts and marries like any adult; engine.390: so does someone out of work
    map[row[iPop]] = {
      idx: r,
      name: ((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim(),
      marital: (row[iMar] || '').toString().toLowerCase().trim(),
      gender: iGen >= 0 ? (row[iGen] || '').toString().toLowerCase().trim() : '',
      birthYear: iBirth >= 0 ? (Number(row[iBirth]) || 0) : 0,
      householdId: iHH >= 0 ? String(row[iHH] || '').trim() : '',
      income: iInc >= 0 ? (Number(row[iInc]) || 0) : 0,
      hood: iHood >= 0 ? (row[iHood] || '') : '',
      tier: iTier >= 0 ? (Number(row[iTier]) || 4) : 4,
      edu: iEdu >= 0 ? String(row[iEdu] || '').trim() : '',
      debt: iDebt >= 0 ? (Number(row[iDebt]) || 0) : 0,
      savings: iSav >= 0 ? (Number(row[iSav]) || 0) : 0,
      spouse: iSp >= 0 ? ((String(row[iSp] || '').match(/POP-\d+/) || [])[0] || '') : '' // engine.302 courting guard
    };
  }
  return map;
}

// engine.302 (builder 2026-10-19): who can court — single, divorced or widowed, an unmarried adult (each
// gate keeps its own age window). Blank, youth and married cannot. A citizen whose SpouseId names an
// active row that reads married and points back is married in fact whatever the cell says (live: every
// SpouseId sits on a reciprocal married pair — a guard, not a path). people = buildBondLedgerIndex_.
var BOND_CAN_COURT = { single: true, divorced: true, widowed: true };
function bondCanCourt_(people, pid) {
  var P = people && people[pid];
  if (!P || !BOND_CAN_COURT[P.marital]) return false;
  var Sp = P.spouse ? people[P.spouse] : null;
  return !(Sp && Sp.marital === 'married' && Sp.spouse === String(pid).trim());
}

// engine.302 (builder 2026-10-19, ruling 9): the flip into FRIENDSHIP. One Bond line on each side, the
// one time it happens (the type changes, so the branch never fires again for this bond); the stamp on
// the notes keeps the same pass's romance gate from turning it romantic in the same week.
function deepenBondToFriendship_(ctx, bond, cycle) {
  var fromType = bond.bondType;
  bond.bondType = BOND_TYPES.FRIENDSHIP;
  bond.notes = (bond.notes || '') + ' [Deepened into friendship C' + cycle + ']';
  bond.lastUpdate = cycle;
  if (!ctx.ledger || !ctx.ledger.rows || typeof buildBondLedgerIndex_ !== 'function') return;
  ctx._bondLedgerIdx74 = ctx._bondLedgerIdx74 || buildBondLedgerIndex_(ctx) || {};
  var pA = ctx._bondLedgerIdx74[String(bond.citizenA || '').trim().toUpperCase()];
  var pB = ctx._bondLedgerIdx74[String(bond.citizenB || '').trim().toUpperCase()];
  var line = function (other) {
    if (fromType === BOND_TYPES.NEIGHBOR) return other.name + ' went from neighbor to friend';
    if (fromType === BOND_TYPES.PROFESSIONAL) return other.name + ' became a real friend, not just a colleague';
    return 'the friendship with ' + other.name + ' outlasted the festival';
  };
  // each endpoint on the ledger gets its line (an off-ledger or inactive partner is named from the bond)
  var nameOf = function (p, id) { return p ? p : { name: String(id || '').trim() }; };
  if (pA) appendBondLifeLine_(ctx, pA.idx, 'Bond', line(nameOf(pB, bond.citizenB)), cycle);
  if (pB) appendBondLifeLine_(ctx, pB.idx, 'Bond', line(nameOf(pA, bond.citizenA)), cycle);
}

// engine.302: is this romantic bond the one a divorce ended? Either partner's LifeHistory carries "[Divorce] the
// marriage to <name> (<the other's POPID>) ended" (processDivorces_, householdFormationEngine), stamped in a Cycle
// after the bond began — a courtship the same two start again after the divorce is a new bond and stands.
function bondPairDivorced_(ctx, bond, A, B) {
  var iLife = ctx.ledger.headers.indexOf('LifeHistory');
  if (iLife < 0) return false;
  var began = Number(bond.cycleCreated) || 0;
  var ended = function (life, otherPop) {
    var re = /Y(\d+)C(\d+) — \[Divorce\] the marriage to [^\n]*\((POP-\d+)\) ended/g, m;
    while ((m = re.exec(String(life || ''))) !== null) {
      if (m[3] === otherPop && (Number(m[1]) - 1) * 52 + Number(m[2]) >= began) return true;
    }
    return false;
  };
  return ended(ctx.ledger.rows[A.idx][iLife], String(bond.citizenB).trim()) || ended(ctx.ledger.rows[B.idx][iLife], String(bond.citizenA).trim());
}

function processRomanceAndMarriage_(ctx) {
  if (!ctx.ledger || !ctx.ledger.rows || !ctx.ledger.rows.length) return;
  var rng = safeRand_(ctx);
  var cycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;
  var simYear = simYearOf_(ctx, cycle);
  var ageMin = (typeof AGE_RANGES !== 'undefined' && AGE_RANGES.WEDDING) ? AGE_RANGES.WEDDING.min : 20;
  var ageMax = (typeof AGE_RANGES !== 'undefined' && AGE_RANGES.WEDDING) ? AGE_RANGES.WEDDING.max : 68;
  var people = buildBondLedgerIndex_(ctx);
  if (!people) return;
  var bonds = ctx.summary.relationshipBonds || [];

  for (var b = 0; b < bonds.length; b++) {
    var bond = bonds[b];
    if (!bond || bond.status !== BOND_STATUS.ACTIVE) continue;
    var A = people[bond.citizenA], B = people[bond.citizenB];
    if (!A || !B) continue;

    // engine.302 (codex final gate B4): the ledger's [Divorce] lines are the durable record of a divorce; a romantic bond
    // still active between the pair (its replace did not land) is resolved here, never re-married
    if (bond.bondType === BOND_TYPES.ROMANTIC && bondPairDivorced_(ctx, bond, A, B)) {
      bond.status = BOND_STATUS.RESOLVED;
      bond.notes = String(bond.notes || '') + ' [Divorced — record caught up C' + cycle + ']';
      bond.lastUpdate = cycle;
      continue;
    }

    var bothCanCourt = bondCanCourt_(people, bond.citizenA) && bondCanCourt_(people, bond.citizenB); // engine.302
    var ageA = A.birthYear > 0 ? simYear - A.birthYear : 0;
    var ageB = B.birthYear > 0 ? simYear - B.birthYear : 0;
    var ageOk = ageA >= ageMin && ageA <= ageMax && ageB >= ageMin && ageB <= ageMax;
    var oppositeSex = A.gender && B.gender && A.gender !== B.gender;

    // ── Friendship deepens into romance (the only door into courtship) ──
    // engine.59 (S320, Mike-ruled): the flip chance carries the market —
    //   tierFactor: social orbit — T1×T1 rarest (0.25×), T4×T4 full speed;
    //     compounds with T1 scarcity (6M/1F singles) → super couples are rare
    //   fitness: education/savings/debt pace who courts (avg of the pair)
    //   family trait: family-minded citizens court harder (Mike's dials)
    var tierFactor = (A.tier + B.tier) / 8;
    var pairFitness = (bondFitnessOf_(A) + bondFitnessOf_(B)) / 2;
    // engine.67 step 9 (Mike-approved): romance needs enough in common — the
    // compatibility score must clear 6 ("a chance at romance"). Read from the
    // formation-time stash when this pair scored this cycle; else recompute
    // from the name lookup. A pair with no data scores through the unknown-age
    // path — never a hard bar on missing metadata, always a bar on mismatch.
    var romCompat;
    var romKey = (typeof getBondKey_ === 'function') ? getBondKey_(bond.citizenA, bond.citizenB) : '';
    // engine.154 6b (S413): bonds carry POPIDs and the lookup is name-keyed —
    // indexed raw, every existing pair scored as two strangers (~2) and the
    // romance door never opened after engine.67 step 9. Resolve first.
    var romLk = ctx._bondNameLookup || {};
    var romA = romLk[resolveCitizenName_(ctx, bond.citizenA)] || {};
    var romB = romLk[resolveCitizenName_(ctx, bond.citizenB)] || {};
    if (ctx._bondCompatByKey && romKey && ctx._bondCompatByKey[romKey] !== undefined) {
      romCompat = ctx._bondCompatByKey[romKey];
    } else {
      romCompat = bondCompatibility_(romA, romB, ctx);
    }
    romCompat += bondSpouseQuality_(romA, romB, ctx); // engine.154: net worth + hood prosperity, at this gate only
    if (bond.bondType === BOND_TYPES.FRIENDSHIP &&
        String(bond.notes || '').indexOf('[Deepened into friendship C' + cycle + ']') < 0 && // engine.302: not the same week
        Number(bond.intensity) >= bondDial_('bondRomanceAt') &&
        romCompat >= 6 &&
        bothCanCourt && ageOk && oppositeSex &&
        rng() < bondDial_('bondRomanceChance') * tierFactor * pairFitness * bondFamilyFactor_(ctx, bond.citizenA, bond.citizenB) *
          (typeof maneuverPairAimFactor_ === 'function' ? maneuverPairAimFactor_(ctx, bond.citizenA, bond.citizenB, bonds, 'partner.flip') : 1)) { // engine.286 N31: a stated PARTNER aim (x1 with none)
      bond.bondType = BOND_TYPES.ROMANTIC;
      // engine.397 (builder 2026-12-10, on courtship length: "10 cycles  is a bit long for and 1 cycle is
      // acceptable but maybe shouldn't be the norm ?" -> "About a month"): a new romance keeps only a share
      // of the closeness the friendship held above the dating line (World_Config bondRomanceCarry; 1 = all
      // of it, the rule before). Until now the friendship's number carried whole, so a pair at or past
      // bondMarriageAt wed the next Cycle (C118 "more than friends", C119 married). No timer: the dice in
      // the step below still set the pace (engine.66e).
      var carry397 = bondDial_('bondRomanceCarry');
      if (carry397 < 1) {
        var at397 = bondDial_('bondRomanceAt');
        bond.intensity = Math.round((at397 + (Number(bond.intensity) - at397) * carry397) * 100) / 100;
      }
      bond.notes = 'Grew from friendship (C' + cycle + ')';
      bond.lastUpdate = cycle;
      appendBondLifeLine_(ctx, A.idx, 'Bond', 'something shifted with ' + B.name + ' — more than friends now', cycle);
      appendBondLifeLine_(ctx, B.idx, 'Bond', 'something shifted with ' + A.name + ' — more than friends now', cycle);
      ctx.summary.storyHooks = ctx.summary.storyHooks || [];
      ctx.summary.storyHooks.push({
        hookType: 'ROMANCE_BEGUN', severity: 3, priority: 3,
        description: A.name + ' and ' + B.name + ' — a friendship in ' + (bond.neighborhood || A.hood) + ' has turned into something more',
        cycleGenerated: cycle, neighborhood: bond.neighborhood || A.hood,
        domain: 'COMMUNITY', text: A.name + ' and ' + B.name + ' — a friendship turned into something more'
      });
      Logger.log('P5 romance: ' + bond.citizenA + ' <-> ' + bond.citizenB +
        ' (tier ' + A.tier + 'x' + B.tier + ' factor ' + tierFactor.toFixed(2) +
        ', fitness ' + pairFitness.toFixed(2) + ')');
      continue; // romance and marriage never happen the same cycle
    }

    // ── A grown romance marries. Period. (No caps — what matures, marries.
    // engine.66b: the years live in the growth rate, not in a timer here.)
    // engine.356 (builder 2026-11-24: "let's keep marriages to boy / girl so we can make sure we know how
    // to control the code"): the wedding itself checks it. The three doors into romance already pair a man
    // with a woman (the friendship door above, the two Generic_Citizens doors by wantSex); this is the gate
    // on the outcome, whatever door or old row the romance came through. A blank Gender marries nobody.
    if (bond.bondType === BOND_TYPES.ROMANTIC &&
        Number(bond.intensity) >= bondDial_('bondMarriageAt') &&
        bothCanCourt && ageOk && oppositeSex) {
      marryCitizens_(ctx, bond, A, B, cycle);
      // engine.302: the index is this pass's snapshot — mark the pair married in it, so a second grown
      // romance on either partner (a triangle) cannot marry them again the same pass
      A.marital = 'married'; B.marital = 'married';
      A.spouse = String(bond.citizenB).trim(); B.spouse = String(bond.citizenA).trim();
    }
  }
}

function marryCitizens_(ctx, bond, A, B, cycle) {
  var header = ctx.ledger.headers;
  var idx = function(n) { return header.indexOf(n); };
  var iMar = idx('MaritalStatus'), iSp = idx('SpouseId'), iHH = idx('HouseholdId');

  // Both rows: married + SpouseId (name beside ID — the sheet reads human)
  if (iMar >= 0) {
    ctx.ledger.rows[A.idx][iMar] = 'married';
    ctx.ledger.rows[B.idx][iMar] = 'married';
  }
  if (iSp >= 0) { // column exists on sandbox; prod no-ops until rollout rename
    ctx.ledger.rows[A.idx][iSp] = bond.citizenB + ' ' + B.name;
    ctx.ledger.rows[B.idx][iSp] = bond.citizenA + ' ' + A.name;
  }

  // engine.59 fix (S320, Jessup C108): if either partner already heads a
  // household with OTHER members (their kids), the marriage JOINS that
  // household — forming a fresh couple household abandoned Arjun (12) alone
  // in the family home while dad moved out. Spouse moves in; the P8 two-type
  // rule retypes it 'family' on the next pass; new spouse becomes a second
  // parent to resident minors (same convention as the S320 spouse drip).
  var joinTarget = null, joiner = null;
  var hhSheet0 = ctx.ss.getSheetByName('Household_Ledger');
  if (hhSheet0) {
    var hv = hhSheet0.getDataRange().getValues();
    var hj = function(n) { return hv[0].indexOf(n); };
    var findHH = function(hid) {
      if (!hid) return null;
      for (var q = 1; q < hv.length; q++) {
        if (String(hv[q][hj('HouseholdId')]) === hid && String(hv[q][hj('Status')] || '').toLowerCase() === 'active') {
          var mem0 = []; try { mem0 = JSON.parse(hv[q][hj('Members')] || '[]'); } catch (e0) {}
          return { row: q + 1, members: mem0 };
        }
      }
      return null;
    };
    var aHH = findHH(A.householdId), bHH = findHH(B.householdId);
    if (aHH && aHH.members.length > 1) { joinTarget = { hid: A.householdId, info: aHH }; joiner = B; }
    else if (bHH && bHH.members.length > 1) { joinTarget = { hid: B.householdId, info: bHH }; joiner = A; }
  }
  if (joinTarget) {
    var jm = joinTarget.info.members;
    var joinerId = (joiner === A) ? bond.citizenA : bond.citizenB;
    if (jm.indexOf(joinerId) < 0) jm.push(joinerId);
    // engine.302: a joiner leaving a household that holds others brings their own children — a remarrying divorced or
    // widowed parent no longer leaves a minor behind in the old home. A child moves when ParentIds names the joiner,
    // they share the joiner's old HouseholdId, and they are under 18. The destination row is written first (with the
    // children in it); only then do the children's HouseholdIds move, so a write that throws moves no one. The old row
    // is rebuilt from the ledger by the same Cycle's Phase5-HouseholdFormation reconcile.
    var oldHid = String(joiner.householdId || '').trim();
    var iHHk = idx('HouseholdId'), iParK = idx('ParentIds'), iBirthK = idx('BirthYear'), iPopK = idx('POPID');
    var movingKids = [];
    if (oldHid && oldHid !== joinTarget.hid && iHHk >= 0 && iParK >= 0 && iBirthK >= 0 && iPopK >= 0) {
      var simYk = simYearOf_(ctx, ctx.summary.cycleId || ctx.config.cycleCount || 0);
      for (var mk = 0; mk < ctx.ledger.rows.length; mk++) {
        var krow = ctx.ledger.rows[mk];
        if (String(krow[iHHk] || '').trim() !== oldHid) continue;
        var kby = Number(krow[iBirthK]) || 0;
        if (!(kby > 0 && (simYk - kby) < 18)) continue;
        var kpar = []; try { kpar = JSON.parse(krow[iParK] || '[]'); } catch (ek) { kpar = []; }
        if (!Array.isArray(kpar) || kpar.indexOf(joinerId) < 0) continue;
        movingKids.push(krow);
        var kpop = String(krow[iPopK] || '').trim();
        if (kpop && jm.indexOf(kpop) < 0) jm.push(kpop);
      }
    }
    hhSheet0.getRange(joinTarget.info.row, hv[0].indexOf('Members') + 1).setValue(JSON.stringify(jm));
    for (var mv = 0; mv < movingKids.length; mv++) { movingKids[mv][iHHk] = joinTarget.hid; ctx.ledger.dirty = true; }
    var iHH0 = idx('HouseholdId');
    if (iHH0 >= 0) ctx.ledger.rows[joiner.idx][iHH0] = joinTarget.hid;
    // resident minors gain the new spouse as second parent (drip convention)
    var iPar0 = idx('ParentIds'), iBirth0 = idx('BirthYear');
    if (iPar0 >= 0) {
      var cyc0 = ctx.summary.cycleId || ctx.config.cycleCount || 0;
      var simY0 = simYearOf_(ctx, cyc0);
      for (var mri = 0; mri < ctx.ledger.rows.length; mri++) {
        var mrow = ctx.ledger.rows[mri];
        if (String(mrow[iHH0] || '').trim() !== joinTarget.hid) continue;
        var mby = iBirth0 >= 0 ? (Number(mrow[iBirth0]) || 0) : 0;
        if (!(mby > 0 && (simY0 - mby) < 18)) continue;
        var mpar = []; try { mpar = JSON.parse(mrow[iPar0] || '[]'); } catch (e1) {}
        if (!Array.isArray(mpar)) mpar = [];
        // engine.302: the new spouse becomes the SECOND parent — a child who already lists two (a remarrying
        // divorced or widowed head's child) keeps them; a step-parent never makes a third
        if (mpar.indexOf(joinerId) < 0 && mpar.length < 2) { mpar.push(joinerId); mrow[iPar0] = JSON.stringify(mpar); ctx.ledger.dirty = true; }
      }
    }
  }
  // Marriage FORMS the household (Mike's model) when neither partner brings
  // one with other members — header-resolved append so the row lands right
  // on both the 13-col sandbox and any older schema.
  var hhId = joinTarget ? joinTarget.hid
    : 'HH-' + String(cycle).padStart(4, '0') + '-M' + String(Math.floor(safeRand_(ctx)() * 900) + 100);
  // engine.59 (S320, Mike-ruled): T1×T1 / T1×T2 = super couple. The stamp is
  // the dynasty seed — pay, fame, and household consumers land with their
  // owning stages (money/fame); here it's the flag + the moment.
  var superCouple = (A.tier && B.tier) &&
    Math.min(A.tier, B.tier) === 1 && Math.max(A.tier, B.tier) <= 2;
  var ss = ctx.ss;
  var sheet = ss.getSheetByName('Household_Ledger');
  if (sheet && !joinTarget) { // join path updated the existing row above
    var hHead = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    if (superCouple && hHead.indexOf('SuperCouple') < 0) {
      // schema-setup carve-out — fires once per spreadsheet lifetime
      sheet.getRange(1, hHead.length + 1).setValue('SuperCouple');
      hHead.push('SuperCouple');
    }
    var vals = {
      HouseholdId: hhId, HeadOfHousehold: bond.citizenA, HouseholdType: 'couple',
      Members: JSON.stringify([bond.citizenA, bond.citizenB]),
      Neighborhood: A.hood, HousingType: 'rented',
      MonthlyRent: estimateRent_(A.hood, ctx),
      HousingCost: 0, HouseholdIncome: A.income + B.income,
      FormedCycle: cycle, DissolvedCycle: '', Status: 'active', HouseholdSavings: 0,
      SuperCouple: superCouple ? 'yes' : ''
    };
    var newRow = [];
    for (var h = 0; h < hHead.length; h++) newRow.push(vals.hasOwnProperty(hHead[h]) ? vals[hHead[h]] : '');
    sheet.appendRow(newRow);
  }
  if (iHH >= 0) {
    ctx.ledger.rows[A.idx][iHH] = hhId;
    ctx.ledger.rows[B.idx][iHH] = hhId;
  }

  // Family register row (Mike's format, names beside IDs)
  var reg = ss.getSheetByName('Family_Relationships');
  if (reg) {
    var husband = A.gender === 'male' ? (bond.citizenA + ' ' + A.name) : (bond.citizenB + ' ' + B.name);
    var wife = A.gender === 'male' ? (bond.citizenB + ' ' + B.name) : (bond.citizenA + ' ' + A.name);
    reg.appendRow([hhId, husband, wife, 'married', cycle, 'active', '', '', '', '', '']);
  }

  // Memory + tag ([Wedding] keeps every legacy remarriage check honest)
  appendBondLifeLine_(ctx, A.idx, 'Wedding', 'married ' + B.name + '; a household begins in ' + A.hood, cycle);
  appendBondLifeLine_(ctx, B.idx, 'Wedding', 'married ' + A.name + '; a household begins in ' + A.hood, cycle);

  bond.notes = 'Married C' + cycle;
  bond.lastUpdate = cycle;

  ctx.summary.storyHooks = ctx.summary.storyHooks || [];
  ctx.summary.storyHooks.push({
    hookType: superCouple ? 'SUPER_COUPLE_MARRIED' : 'CITIZEN_MARRIED',
    severity: superCouple ? 7 : 5, priority: superCouple ? 5 : 4,
    description: superCouple
      ? A.name + ' and ' + B.name + ' married in ' + A.hood + ' — two of the city\'s biggest names, one household. Oakland notices.'
      : A.name + ' and ' + B.name + ' married in ' + A.hood + ' — a new household forms',
    cycleGenerated: cycle, neighborhood: A.hood,
    domain: 'COMMUNITY', text: A.name + ' and ' + B.name + ' married in ' + A.hood
  });
  // V2-5 (S326): a wedding enters the story surface (0.05 solo-major). Single
  // commit point — organic, GC-courtship, and lottery weddings all land here.
  if (typeof recordRipple_ === 'function') {
    recordRipple_(ctx, {
      causeType: 'bond-event',
      causeId: hhId,
      causeDetail: A.name + ' and ' + B.name + ' married in ' + A.hood +
        (superCouple ? ' — two of the city\'s biggest names, one household' : ' — a new household forms'),
      effectType: 'marriage',
      targetScope: 'citizen',
      targetIds: [bond.citizenA, bond.citizenB],
      neighborhood: A.hood || '',
      magnitude: 0.05,
      duration: 1,
      sourceEngine: 'bondEngine'
    });
  }
  Logger.log('P5 MARRIAGE: ' + bond.citizenA + ' + ' + bond.citizenB + ' -> ' + hhId + (superCouple ? ' [SUPER COUPLE]' : ''));
}

// ════════════════════════════════════════════════════════════════════════════
// engine.66f (S324, Mike-approved) — COURTSHIP WITH THE WAITING ROOM
// "Bonds can happen between on camera citizens and off camera as well" — but
// nothing is free. 20% of cycles the event fires (Mike's number): one
// no-prospects single and one GC citizen are grabbed — match or not (same
// hood, right sex, age band). Aligned = a ROMANCE BEGINS, nothing more. The
// bond then lives like any other: chance growth, years usually, maybe never.
// Only a matured bond marries — and THAT wedding is the moment the GC
// citizen earns their Simulation_Ledger row: the Tier-5 dream landing
// through love, a major advancement for both. Weddings are uncapped (what
// matures marries); the courtship start mints nothing.
// ════════════════════════════════════════════════════════════════════════════
function processGCCourtship_(ctx) {
  if (!ctx.ledger || !ctx.ledger.rows || !ctx.ledger.rows.length) return;
  var rng = safeRand_(ctx);
  var cycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;
  var simYear = simYearOf_(ctx, cycle);
  // engine.302 (ruling 11): one wedding window on every path (generationalEventsEngine.js AGE_RANGES)
  if (typeof AGE_RANGES === 'undefined' || !AGE_RANGES.WEDDING) throw new Error('processGCCourtship_: AGE_RANGES.WEDDING missing');
  var wedMin = AGE_RANGES.WEDDING.min, wedMax = AGE_RANGES.WEDDING.max;
  var bonds = ctx.summary.relationshipBonds || [];
  var gcSheet = ctx.ss.getSheetByName('Generic_Citizens');
  if (!gcSheet) return;
  var gcVals = gcSheet.getDataRange().getValues();
  var gh = gcVals[0];
  var gI = function(n) { return gh.indexOf(n); };
  var gF = gI('First'), gL = gI('Last'), gSex = gI('Sex'), gStat = gI('Status'),
      gAge = gI('Age'), gBirth = gI('BirthYear'), gNbhd = gI('Neighborhood'), gOcc = gI('Occupation');
  if (gF < 0 || gL < 0 || gSex < 0 || gStat < 0) return;
  var people = buildBondLedgerIndex_(ctx);
  if (!people) return;
  var header = ctx.ledger.headers;
  var idxCol = function(n) { return header.indexOf(n); };

  // ── 1. Matured courtships marry — the dream lands, the row is earned ──
  for (var b = 0; b < bonds.length; b++) {
    var bd = bonds[b];
    if (!bd || bd.status !== BOND_STATUS.ACTIVE) continue;
    if (bd.bondType !== BOND_TYPES.ROMANTIC) continue;
    if (String(bd.citizenB || '').indexOf('GC:') !== 0) continue;
    if (Number(bd.intensity) < bondDial_('bondMarriageAt')) continue;
    var P = people[bd.citizenA];
    if (!P || !bondCanCourt_(people, bd.citizenA)) continue; // engine.302
    var gcName = String(bd.citizenB).slice(3);
    // engine.302 (codex cut-2 review H5): the bond carries a name, and Generic_Citizens has no id column
    // (19 duplicate names on live) — marry only the one row under that name that is Courting (set when this
    // courtship began). None, or more than one: no wedding this Cycle, logged; the courtship waits.
    // The courtship start stamps the GC's hood and sex on the bond ([gc:<hood>|<sex>]); a stamped bond needs
    // them to match too. A row this pass already promoted reads Promoted in the snapshot below.
    // codex recheck H7: the stamp also carries the GC's sheet row (r<n>); a stamped bond marries only that row,
    // and only while it still holds the same name and reads Courting — otherwise it waits (never a lookalike).
    var gcTok = /\[gc:([^|\]]*)\|([^|\]]*)(?:\|r(\d+))?\]/.exec(String(bd.notes || ''));
    var found = -1, courtingRows = 0;
    var gcRowMatches = function (gi) {
      var r0 = gcVals[gi];
      if (!r0) return false;
      var nm0 = (String(r0[gF] || '').trim() + ' ' + String(r0[gL] || '').trim()).trim();
      if (nm0 !== gcName || String(r0[gStat] || '').trim().toLowerCase() !== 'courting') return false;
      return !gcTok || ((gNbhd >= 0 ? String(r0[gNbhd] || '').trim() : '') === gcTok[1] &&
                        String(r0[gSex] || '').trim().toLowerCase() === gcTok[2]);
    };
    // codex cut-3 review A2: no row stamp, no wedding — an unstamped or older bond fails closed and waits rather
    // than scan for a same-name row (live carries no GC courtship bond; every new one is stamped with its row)
    if (gcTok && gcTok[3]) {
      var stampedRow = Number(gcTok[3]) - 1; // sheet row -> gcVals index
      if (gcRowMatches(stampedRow)) { found = stampedRow; courtingRows = 1; }
    }
    if (courtingRows !== 1) {
      Logger.log('processGCCourtship_: ' + bd.citizenA + ' — ' + courtingRows + ' Courting rows named ' + gcName + '; no wedding this Cycle (C' + cycle + ')');
      continue;
    }
    var gRowM = gcVals[found];
    var gAgeM = Number(gRowM[gBirth]) ? simYear - Number(gRowM[gBirth]) : (Number(gRowM[gAge]) || 0); // engine.304 R19: BirthYear first
    // engine.302 (ruling 11, codex H4): the matured GC wedding keeps the same window as every wedding —
    // outside it, or with an age the record does not hold, the courtship waits, unresolved.
    var pAgeM = P.birthYear > 0 ? simYear - P.birthYear : 0;
    if (!(gAgeM > 0) || pAgeM < wedMin || pAgeM > wedMax || gAgeM < wedMin || gAgeM > wedMax) continue;
    // engine.369 Cut 3: a 65+ mint needs the pension dial — read it before the POPID is drawn, so a missing dial
    // throws with nothing of this wedding written (earlier weddings in the pass are each whole).
    if (gAgeM >= 65) pensionShareFor_(ctx, 'ENGINE');

    var spId = nextPopIdLocked_(ctx); // engine.90 shared allocator
    // engine.339 (builder 2026-11-20): "No one cane ever change their name on GC unless it's a female becoming a males
    // spouse" — courtship pairs the other sex, so a woman takes his surname (her own kept as MaidenName); a man keeps his
    var ownLastM = String(gRowM[gL] || '').trim();
    var takesName = String(gRowM[gSex] || '').trim().toLowerCase() === 'female';
    var last = takesName ? (P.name.split(' ').slice(-1)[0] || '') : ownLastM;
    var spFirst = String(gRowM[gF]).trim();
    var spName = spFirst + ' ' + last;
    var newRow = new Array(header.length).fill('');
    var setC = function(n, v) { var i2 = idxCol(n); if (i2 >= 0) newRow[i2] = v; };
    setC('POPID', spId); setC('First', spFirst); setC('Last', last);
    setC('MaidenName', takesName ? ownLastM : '');
    setC('Tier', 4); setC('RoleType', (gOcc >= 0 && gRowM[gOcc]) || 'Service worker');
    setC('ClockMode', 'ENGINE'); setC('Status', 'Active');
    setC('BirthYear', simYear - gAgeM); setC('OrginCity', 'Oakland');
    setC('Neighborhood', P.hood); setC('MaritalStatus', 'single'); // marryCitizens_ flips it
    setC('Gender', String(gRowM[gSex]).toLowerCase());
    setC('UsageCount', 0);
    // engine.302 (plan Task 8 / A28 / R4): an engine-born spouse starts unprotected — explicit no/no/no
    var flagCols = ['UNI (y/n)', 'MED (y/n)', 'CIV (y/n)'];
    for (var fcI = 0; fcI < flagCols.length; fcI++) {
      if (idxCol(flagCols[fcI]) < 0) throw new Error('processGCCourtship_: Simulation_Ledger has no ' + flagCols[fcI] + ' column — the spouse mint cannot register its flags.');
      setC(flagCols[fcI], 'no');
    }
    var dSeed = spFirst + '|' + last + '|' + spId;
    // engine.369 Cut 3 (agy F1; builder 2026-12-08 "I'd have them be retired"): a new spouse of 65+ arrives Retired whole.
    var dRetired = gAgeM >= 65;
    var dYears = deriveYearsInCareer_(dSeed, gAgeM, dRetired ? 'retired' : '');
    if (dYears > Math.max(0, gAgeM - 18)) dYears = Math.max(0, gAgeM - 18);
    setC('YearsInCareer', dYears);
    var dStage = dRetired ? 'retired' : (dYears >= 5 ? 'mid-career' : 'entry-level');
    setC('CareerStage', dStage);
    // engine.135 D2 (S399): the spouse is priced by the household's neighborhood, not a flat $48k.
    var spInc;
    if (dRetired) {
      var gOccM = (gOcc >= 0 && gRowM[gOcc]) || '';
      spInc = mintedRetireeIncome_(ctx, gOccM, spId);
      setC('Status', 'Retired'); setC('RoleType', mintedRetireeTitle_(gOccM));
    } else {
      spInc = (typeof jobReferencePay_ === 'function') ? jobReferencePay_((gOcc >= 0 && gRowM[gOcc]) || '', '', dStage, spId) : null;
      if (spInc === null) spInc = GC_SPOUSE_INCOME;
    }
    setC('Income', spInc);
    // engine.154 (S413): the spouse is priced by who they married and where —
    // education from the hood's own adult distribution, net worth in the
    // citizen's band ± 1 clamped to the hood's WealthMin..WealthMax.
    setC('EducationLevel', deriveEducationLevel_(dSeed, P.hood, gAgeM, hoodEducationFreq_(ctx)));
    setC('DebtLevel', deriveDebtLevel_(dSeed, gAgeM, spInc));
    var iNWc = idxCol('NetWorth');
    var pNW = iNWc >= 0 ? (Number(String(ctx.ledger.rows[P.idx][iNWc]).replace(/[$,\s]/g, '')) || 0) : 0;
    var spNW = pNW > 0 ? spouseNetWorthFor_(ctx, pNW, P.hood, dSeed) : null;
    setC('NetWorth', spNW !== null ? spNW : deriveNetWorth_(dSeed, gAgeM, spInc, dRetired ? 'retired' : ''));
    setC('LifeHistory', bondInWorldStamp_(cycle) + ' — [Family] Years in the making — the record finally sees them, beside ' + P.name);
    ctx.ledger.rows.push(newRow);
    ctx.ledger.dirty = true;
    gcSheet.getRange(found + 1, gStat + 1).setValue('Promoted');

    var B = {
      idx: ctx.ledger.rows.length - 1, name: spName, marital: 'single',
      gender: String(gRowM[gSex]).toLowerCase(), birthYear: simYear - gAgeM, householdId: '',
      income: spInc, hood: P.hood, tier: 4, edu: '', debt: 0, savings: 0
    };
    bd.citizenB = spId; // the bond now holds a real citizen
    bd.notes = String(bd.notes || '') + ' [record caught up C' + cycle + ']';
    marryCitizens_(ctx, bd, P, B, cycle);
    // engine.302 (codex diff review H7): this pass's snapshots learn the wedding — the GC row is Promoted and the
    // citizen married, so a second matured bond on either cannot mint or marry again the same pass
    gcVals[found][gStat] = 'Promoted';
    P.marital = 'married'; P.spouse = spId;
    Logger.log('processGCCourtship_: matured — ' + bd.citizenA + ' married ' + spId + ' (' + spName + ')');
  }

  // ── 2. 20% of cycles, a courtship event fires: grab one single, one GC ──
  if (rng() >= 0.20) return;
  var hasProspects = {};
  for (var b2 = 0; b2 < bonds.length; b2++) {
    var x = bonds[b2];
    if (!x || x.status !== BOND_STATUS.ACTIVE) continue;
    if (x.bondType === BOND_TYPES.ROMANTIC) { hasProspects[x.citizenA] = true; hasProspects[x.citizenB] = true; }
  }
  // engine.302 (ruling 12, a boost of life): the blind draw — one random single against one random GC,
  // kept only if age, sex and hood all lined up — fired about once in 550 Cycles (0 in the 20-Cycle
  // soak). Now the citizen is drawn from everyone who can court inside the wedding window, then the GC
  // from those who line up with them (opposite sex, age within 10, age inside the window too), preferring
  // their own or an adjacent hood when any are there (ruling 6: no hood gate), else anywhere in the city.
  var singles = [];
  for (var pid in people) {
    var S1 = people[pid];
    if (!bondCanCourt_(people, pid) || hasProspects[pid]) continue; // engine.302
    var age1 = S1.birthYear > 0 ? simYear - S1.birthYear : 0;
    if (age1 < wedMin || age1 > wedMax) continue;
    if (S1.gender !== 'male' && S1.gender !== 'female') continue;
    singles.push(pid);
  }
  if (!singles.length) return;

  var pid2 = singles[Math.floor(rng() * singles.length)];
  var P2 = people[pid2];
  var pAge2 = P2.birthYear > 0 ? simYear - P2.birthYear : 0;
  var wantSex2 = P2.gender === 'male' ? 'female' : 'male';
  var prox = bondProximity_(ctx);
  var nearPool = [], cityPool = [];
  for (var g2 = 1; g2 < gcVals.length; g2++) {
    var gr2 = gcVals[g2];
    if (String(gr2[gStat] || '').toLowerCase() !== 'active') continue;
    if (String(gr2[gSex] || '').toLowerCase() !== wantSex2) continue;
    var ga2 = Number(gr2[gBirth]) ? simYear - Number(gr2[gBirth]) : (Number(gr2[gAge]) || 0); // engine.304 R19: BirthYear first
    if (!(ga2 > 0) || Math.abs(ga2 - pAge2) > 10 || ga2 < wedMin || ga2 > wedMax) continue;
    var gh2 = gNbhd >= 0 ? String(gr2[gNbhd] || '').trim() : '';
    if (gh2 && P2.hood && prox.near(gh2, P2.hood)) nearPool.push(g2); else cityPool.push(g2);
  }
  var alignedPool = nearPool.length ? nearPool : cityPool;
  if (!alignedPool.length) {
    Logger.log('processGCCourtship_: no GC lines up with ' + pid2 + ' (C' + cycle + ')');
    return;
  }
  var gRow2i = alignedPool[Math.floor(rng() * alignedPool.length)];
  var gRow2 = gcVals[gRow2i];
  var gcFull = (String(gRow2[gF] || '').trim() + ' ' + String(gRow2[gL] || '').trim()).trim();
  var metWhere = nearPool.length ? ('in ' + P2.hood) : 'across the city';

  // A romance begins. Nothing minted, nothing given — the record waits.
  var gcStamp = '[gc:' + (gNbhd >= 0 ? String(gRow2[gNbhd] || '').trim() : '') + '|' + String(gRow2[gSex] || '').trim().toLowerCase() + '|r' + (gRow2i + 1) + ']';
  ctx.summary.relationshipBonds.push(makeBond_(pid2, 'GC:' + gcFull,
    BOND_TYPES.ROMANTIC, 'gc-courtship', 'COMMUNITY', nearPool.length ? P2.hood : '',
    5.5, cycle, 'Met by chance ' + metWhere + ' (C' + cycle + ') — partner off-camera, the record waits ' + gcStamp, ctx));
  gcSheet.getRange(gRow2i + 1, gStat + 1).setValue('Courting');
  appendBondLifeLine_(ctx, P2.idx, 'Bond', 'met ' + gcFull + ' ' + metWhere + ' — something starting', cycle);
  Logger.log('processGCCourtship_: courtship begins — ' + pid2 + ' + ' + gcFull + ' ' + metWhere);
}

// ════════════════════════════════════════════════════════════════════════════
// engine.59 (S320, Mike-ruled) — GC MARRIAGE LOTTERY
// A single adult with no romantic prospects rolls per cycle against the
// Tier-5 waiting room: GC_MARRY_CHANCE × fitness × scarcity × family trait.
// Scarcity IS the lottery (29F vs 66 single men on live at design time);
// the female-first generator floor is the refill valve. Winner promotes a
// GC spouse (Tier 4 — "2 paths to becoming tier 4") and marries through
// the same marryCitizens_ every organic wedding uses.
// ════════════════════════════════════════════════════════════════════════════
function processGCMarriageLottery_(ctx) {
  if (!ctx.ledger || !ctx.ledger.rows || !ctx.ledger.rows.length) return;
  var rng = safeRand_(ctx);
  var cycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;
  var simYear = simYearOf_(ctx, cycle);
  var ageMin = (typeof AGE_RANGES !== 'undefined' && AGE_RANGES.WEDDING) ? AGE_RANGES.WEDDING.min : 20;
  var ageMax = (typeof AGE_RANGES !== 'undefined' && AGE_RANGES.WEDDING) ? AGE_RANGES.WEDDING.max : 68;
  var people = buildBondLedgerIndex_(ctx);
  if (!people) return;
  var bonds = ctx.summary.relationshipBonds || [];

  // Prospects map: anyone with an active romantic bond, or a friendship
  // close to the romance line, is NOT in the lottery — they have a life
  // brewing (the no-prospects proxy for the courtship drought).
  var hasProspects = {};
  for (var b = 0; b < bonds.length; b++) {
    var bd = bonds[b];
    if (!bd || bd.status !== BOND_STATUS.ACTIVE) continue;
    if (bd.bondType === BOND_TYPES.ROMANTIC ||
        (bd.bondType === BOND_TYPES.FRIENDSHIP && Number(bd.intensity) >= bondDial_('bondRomanceAt') - 1)) {
      hasProspects[bd.citizenA] = true;
      hasProspects[bd.citizenB] = true;
    }
  }

  // GC pool by sex (Active only, needs Sex + adult age)
  var gcSheet = ctx.ss.getSheetByName('Generic_Citizens');
  if (!gcSheet) return;
  var gcVals = gcSheet.getDataRange().getValues();
  var gh = gcVals[0];
  var gI = function(n) { return gh.indexOf(n); };
  var gF = gI('First'), gL = gI('Last'), gSex = gI('Sex'), gStat = gI('Status'),
      gAge = gI('Age'), gBirth = gI('BirthYear'), gNbhd = gI('Neighborhood'), gOcc = gI('Occupation');
  if (gF < 0 || gSex < 0 || gStat < 0) return;
  var pool = { male: [], female: [] };
  for (var g = 1; g < gcVals.length; g++) {
    var gr = gcVals[g];
    if (String(gr[gStat] || '').toLowerCase() !== 'active') continue;
    var sx = String(gr[gSex] || '').toLowerCase();
    if (sx !== 'male' && sx !== 'female') continue;
    var ga = Number(gr[gAge]) || (Number(gr[gBirth]) ? simYear - Number(gr[gBirth]) : 0);
    if (ga < ageMin || ga > ageMax) continue;
    pool[sx].push({ sheetRow: g + 1, first: gr[gF], last: gr[gL], age: ga,
      nbhd: gNbhd >= 0 ? String(gr[gNbhd] || '').trim() : '', occ: gOcc >= 0 ? gr[gOcc] : '' });
  }

  // next POPID — engine.90 shared allocator (nextPopIdLocked_ below)
  var header = ctx.ledger.headers;

  var idxCol = function(n) { return header.indexOf(n); };
  for (var pid in people) {
    var P = people[pid];
    if (!bondCanCourt_(people, pid) || hasProspects[pid]) continue; // engine.302
    var pAge = P.birthYear > 0 ? simYear - P.birthYear : 0;
    if (pAge < ageMin || pAge > ageMax) continue;
    if (!P.gender || (P.gender !== 'male' && P.gender !== 'female')) continue;
    var wantSex = P.gender === 'male' ? 'female' : 'male';
    var avail = pool[wantSex];
    if (!avail.length) continue;
    var scarcity = Math.min(1, avail.length / GC_POOL_REF);
    var chance = GC_MARRY_CHANCE * bondFitnessOf_(P) * scarcity *
      (1 + 0.125 * bondDialPos_(ctx, pid, 'family')); // engine.178: band surface (was the face regex)
    if (rng() >= chance) continue;

    // ── Winner: pick the spouse (age ±8 pref, nbhd pref) ──
    var cands = avail.filter(function(c) { return Math.abs(c.age - pAge) <= 8; });
    if (!cands.length) cands = avail;
    cands.sort(function(x, y) {
      var xs = (x.nbhd === P.hood ? 0 : 1), ys = (y.nbhd === P.hood ? 0 : 1);
      if (xs !== ys) return xs - ys;
      return Math.abs(x.age - pAge) - Math.abs(y.age - pAge);
    });
    var pick = cands[0];
    avail.splice(avail.indexOf(pick), 1);

    // Full SL row — Tier 4 entry (Mike: "2 paths to becoming tier 4"),
    // spouse takes the citizen's surname (S319/S320 drip convention).
    if (pick.age >= 65) pensionShareFor_(ctx, 'ENGINE'); // engine.369 Cut 3: before the POPID is drawn (as processGCCourtship_)
    var spId = nextPopIdLocked_(ctx); // engine.90 shared allocator
    var last = P.name.split(' ').slice(-1)[0] || '';
    var spName = pick.first + ' ' + last;
    var newRow = new Array(header.length).fill('');
    var setC = function(n, v) { var i2 = idxCol(n); if (i2 >= 0) newRow[i2] = v; };
    setC('POPID', spId); setC('First', pick.first); setC('Last', last);
    // engine.61 (S321, Mike-direct): the spouse takes the household surname,
    // but the birth-line survives — MaidenName (col C, repurposed from the
    // dead Middle column) keeps their GC family name for heritage scoring.
    // setC guards -1, so this no-ops gracefully until the header rename lands.
    setC('MaidenName', pick.last || '');
    setC('Tier', 4); setC('RoleType', pick.occ || 'Service worker');
    setC('ClockMode', 'ENGINE'); setC('Status', 'Active');
    setC('BirthYear', simYear - pick.age); setC('OrginCity', 'Oakland');
    setC('Neighborhood', P.hood); setC('MaritalStatus', 'single'); // marryCitizens_ flips it
    // engine.302 (plan Task 8 / A28 / R4): an engine-born spouse starts unprotected — explicit no/no/no
    ['UNI (y/n)', 'MED (y/n)', 'CIV (y/n)'].forEach(function (fc) {
      if (idxCol(fc) < 0) throw new Error('processGCMarriageLottery_: Simulation_Ledger has no ' + fc + ' column — the spouse mint cannot register its flags.');
      setC(fc, 'no');
    });
    setC('Gender', wantSex);
    setC('UsageCount', 0);
    // engine.62b (S322): mint with a derived economic profile, not blanks —
    // C104 exposed lottery mints landing with no Debt/Stage/Years/Edu/NetWorth
    // (per-fire truing drift). Same utilities/citizenDerivation.js algorithms
    // the intake promotion path uses; seed convention First|Last|POPID.
    var dSeed = pick.first + '|' + last + '|' + spId;
    var dRetired = pick.age >= 65; // engine.369 Cut 3: arrives Retired whole, as in processGCCourtship_
    var dYears = deriveYearsInCareer_(dSeed, pick.age, dRetired ? 'retired' : '');
    if (dYears > Math.max(0, pick.age - 18)) dYears = Math.max(0, pick.age - 18);
    setC('YearsInCareer', dYears);
    var dStage = dRetired ? 'retired' : (dYears >= 5 ? 'mid-career' : 'entry-level');
    setC('CareerStage', dStage);
    // engine.135 D2 (S399): priced by the household's neighborhood, not a flat $48k.
    var spInc;
    if (dRetired) {
      spInc = mintedRetireeIncome_(ctx, pick.occ || '', spId);
      setC('Status', 'Retired'); setC('RoleType', mintedRetireeTitle_(pick.occ || ''));
    } else {
      spInc = (typeof jobReferencePay_ === 'function') ? jobReferencePay_(pick.occ || '', '', dStage, spId) : null;
      if (spInc === null) spInc = GC_SPOUSE_INCOME;
    }
    setC('Income', spInc);
    setC('EducationLevel', deriveEducationLevel_(dSeed, P.hood, pick.age, null));
    setC('DebtLevel', deriveDebtLevel_(dSeed, pick.age, spInc));
    setC('NetWorth', deriveNetWorth_(dSeed, pick.age, spInc, dRetired ? 'retired' : ''));
    setC('LifeHistory', bondInWorldStamp_(cycle) + ' — [Family] The record catches up: met ' + P.name + ' in ' + P.hood + ', and stayed.');
    ctx.ledger.rows.push(newRow);
    ctx.ledger.dirty = true;
    gcSheet.getRange(pick.sheetRow, gStat + 1).setValue('Promoted');

    // Marry through the front door — bond first, then the same wedding
    // machinery every organic marriage uses (household, register, hooks).
    var B = {
      idx: ctx.ledger.rows.length - 1, name: spName, marital: 'single',
      gender: wantSex, birthYear: simYear - pick.age, householdId: '',
      income: spInc, hood: P.hood, tier: 4, edu: '', debt: 0, savings: 0
    };
    var lotteryBond = makeBond_(pid, spId, BOND_TYPES.ROMANTIC, 'gc-lottery', 'COMMUNITY',
      P.hood, bondDial_('bondMarriageAt'), cycle, 'Met outside the record', ctx);
    bonds.push(lotteryBond);
    ctx.summary.relationshipBonds = bonds;
    marryCitizens_(ctx, lotteryBond, P, B, cycle);
    Logger.log('engine.59 GC LOTTERY: ' + pid + ' (' + P.name + ') married ' + spId + ' (' + spName + ') — pool ' + wantSex + ' now ' + avail.length);
  }
}

// engine.179 (S438): the triangle map — for a ROMANTIC bond, the rival suitor's
// POPID when one of its endpoints holds another ACTIVE romance, else null. Built
// once per cycle off the same walk detectTriangleRivalries_ uses.
function romanceTriangleIndex_(ctx, bonds) {
  if (ctx._romTriangles) return ctx._romTriangles;
  var romBy = {};
  for (var b = 0; b < bonds.length; b++) {
    var bd = bonds[b];
    if (!bd || bd.bondType !== BOND_TYPES.ROMANTIC || bd.status !== BOND_STATUS.ACTIVE) continue;
    (romBy[bd.citizenA] = romBy[bd.citizenA] || []).push(bd.citizenB);
    (romBy[bd.citizenB] = romBy[bd.citizenB] || []).push(bd.citizenA);
  }
  ctx._romTriangles = romBy;
  return romBy;
}
function romanceRivalOf_(ctx, bonds, bond) {
  if (!bond || bond.status !== BOND_STATUS.ACTIVE) return null; // a dormant romance is not a live want
  var romBy = romanceTriangleIndex_(ctx, bonds);
  var ends = [[bond.citizenA, bond.citizenB], [bond.citizenB, bond.citizenA]];
  for (var e = 0; e < 2; e++) {
    var target = ends[e][0], suitor = ends[e][1];
    var suitors = romBy[target] || [];
    if (suitors.length < 2) continue;
    var others = [];
    for (var i = 0; i < suitors.length; i++) { if (suitors[i] !== suitor) others.push(suitors[i]); }
    if (!others.length) continue;
    others.sort();
    return others[0];
  }
  return null;
}
function romanceSuitorOf_(ctx, bonds, bond, rivalPop) {
  var romBy = romanceTriangleIndex_(ctx, bonds);
  // the suitor is the endpoint that is NOT the shared target
  var aSuitors = romBy[bond.citizenA] || [], bSuitors = romBy[bond.citizenB] || [];
  if (aSuitors.indexOf(rivalPop) >= 0) return bond.citizenB; // A is the target
  if (bSuitors.indexOf(rivalPop) >= 0) return bond.citizenA; // B is the target
  return bond.citizenA;
}

function detectTriangleRivalries_(ctx) {
  // Two romances converging on one citizen breed a rivalry between the two
  // others — hate born from collision, not dice. (Broader hate sources —
  // envy, displacement grievance — are design-listed, not yet built.)
  var bonds = ctx.summary.relationshipBonds || [];
  var cycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;
  var people = buildBondLedgerIndex_(ctx);
  if (!people) return;
  var romByCitizen = {};
  for (var b = 0; b < bonds.length; b++) {
    var bond = bonds[b];
    if (!bond || bond.bondType !== BOND_TYPES.ROMANTIC || bond.status !== BOND_STATUS.ACTIVE) continue;
    (romByCitizen[bond.citizenA] = romByCitizen[bond.citizenA] || []).push(bond.citizenB);
    (romByCitizen[bond.citizenB] = romByCitizen[bond.citizenB] || []).push(bond.citizenA);
  }
  for (var popId in romByCitizen) {
    var suitors = romByCitizen[popId];
    if (suitors.length < 2) continue;
    for (var i = 0; i < suitors.length - 1; i++) {
      for (var j = i + 1; j < suitors.length; j++) {
        if (bondExists_(ctx, suitors[i], suitors[j])) continue;
        var nb = createBond_(ctx, suitors[i], suitors[j], BOND_TYPES.RIVALRY,
          'romantic_triangle', '', (people[popId] || {}).hood || '',
          'Both drawn to ' + ((people[popId] || {}).name || popId));
        if (nb) {
          nb.intensity = TRIANGLE_BIRTH_INTENSITY;
          var si = people[suitors[i]], sj = people[suitors[j]];
          // engine.201 Wave 2: the sting is guarded trust (warmth -1), not the romance line's warmth +1
          if (si) appendBondLifeLine_(ctx, si.idx, 'TrustGuarded', 'there is someone else circling ' + ((people[popId] || {}).name || 'them') + ' — and it stings', cycle, popId);   // engine.356: the person the line names rides as contactPopId
          if (sj) appendBondLifeLine_(ctx, sj.idx, 'TrustGuarded', 'there is someone else circling ' + ((people[popId] || {}).name || 'them') + ' — and it stings', cycle, popId);
          Logger.log('P5 triangle rivalry: ' + suitors[i] + ' <-> ' + suitors[j] + ' over ' + popId);
        }
      }
    }
  }
}

function createBond_(ctx, citizenA, citizenB, bondType, origin, domainTag, neighborhood, notes) {
  var currentCycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;

  if (bondExists_(ctx, citizenA, citizenB)) {
    return null;
  }

  var bond = makeBond_(
    citizenA, citizenB,
    bondType,
    origin,
    domainTag,
    neighborhood,
    3,
    currentCycle,
    notes,
    ctx
  );

  ctx.summary.relationshipBonds = ctx.summary.relationshipBonds || [];
  ctx.summary.relationshipBonds.push(bond);

  // v2.4: Update set if it exists
  if (ctx._bondKeySet) {
    var key = getBondKey_(citizenA, citizenB);
    ctx._bondKeySet[key] = true;
  }

  return bond;
}


// ============================================================
// LEDGER WRITER (v2.2: with calendar columns)
// ============================================================

function saveV3BondsToLedger_(ctx) {
  var ss = ctx.ss;
  var bonds = ctx.summary.relationshipBonds || [];

  // engine.94 B.3 v3 F5 (codex 2026-10-08 F5): a load that did not certify holds
  // the history ledger as well as the master replace — no history row for a
  // bond whose master save was held.
  if (ctx.summary.relationshipBondsLoaded !== true) {
    Logger.log('saveV3BondsToLedger_ engine.94 B.3 v3: bond load not certified this Cycle — history write held');
    return;
  }

  if (!bonds.length) {
    Logger.log('saveV3BondsToLedger_: No bonds to write');
    return;
  }

  // v2.2: Expanded headers with calendar columns
  var headers = [
    'Timestamp', 'Cycle', 'BondId', 'CitizenA', 'CitizenB',
    'BondType', 'Intensity', 'Status', 'Origin', 'DomainTag',
    'Neighborhood', 'CycleCreated', 'LastUpdate', 'Notes',
    'Holiday', 'HolidayPriority', 'FirstFriday', 'CreationDay', 'SportsSeason'
  ];

  // v2.4: Write to Relationship_Bond_Ledger (not Relationship_Bonds - that's master state)
  // S229 engine.2 §3.5 B3 carve-out — `else` fallback removed per fail-loud
  // discipline (ADR-0006 Contract B family). `ensureSheet_` is defined in
  // utilities/utilityFunctions.js:64 and called by 12 sites across the engine;
  // if the helper genuinely failed to load that's a systemic infrastructure
  // failure, not a per-call defensive concern. The old fallback would silently
  // lazy-create the sheet via inline `insertSheet + appendRow + setFrozenRows`,
  // hiding the deeper utilities-not-loaded bug + duplicating the schema-setup
  // path in a single file. Throw surfaces the real condition.
  if (typeof requireTab_ !== 'function') {
    throw new Error(
      'saveV3BondsToLedger_: requireTab_ helper missing — utilities/utilityFunctions.js failed to load. ' +
      'Every cycle-path tab read depends on this helper; surface the load failure rather than silently shimming.'
    );
  }
  var sheet = requireTab_(ss, 'Relationship_Bond_Ledger'); // engine.119: no runtime create

  var cycle = ctx.config.cycleCount || ctx.summary.cycleId || 0;
  var now = inWorldStamp_(ctx); // S290 in-world, not wall-clock (engine.44)

  // v2.2: Calendar context
  var cal = ctx.bondCalendarContext || {};

  var updatedBonds = [];
  for (var i = 0; i < bonds.length; i++) {
    var b = bonds[i];
    if (b && b.lastUpdate === cycle) {
      updatedBonds.push(b);
    }
  }

  if (!updatedBonds.length) {
    Logger.log('saveV3BondsToLedger_: No bonds updated this cycle');
    return;
  }

  var rows = [];
  for (var j = 0; j < updatedBonds.length; j++) {
    var bond = updatedBonds[j];
    rows.push([
      now,
      cycle,
      bond.bondId || '',
      bond.citizenA || '',
      bond.citizenB || '',
      bond.bondType || '',
      bond.intensity || 0,
      bond.status || '',
      bond.origin || '',
      bond.domainTag || '',
      bond.neighborhood || '',
      bond.cycleCreated || '',
      bond.lastUpdate || '',
      bond.notes || '',
      // v2.2: Calendar columns
      cal.holiday || 'none',
      cal.holidayPriority || 'none',
      cal.isFirstFriday || false,
      cal.isCreationDay || false,
      cal.sportsSeason || 'off-season'
    ]);
  }

  var startRow = Math.max(sheet.getLastRow() + 1, 2);
  sheet.getRange(startRow, 1, rows.length, rows[0].length).setValues(rows);

  Logger.log('saveV3BondsToLedger_ v2.4: Wrote ' + rows.length + ' bond(s) for Cycle ' + cycle);
}


// ============================================================
// DIAGNOSTIC FUNCTION
// ============================================================

function diagnoseBondEngine() {
  var ss = openSimSpreadsheet_(); // v2.14: Use configured spreadsheet ID

  Logger.log('=== BOND ENGINE DIAGNOSTIC v2.4 ===');

  // Check Relationship_Bonds
  var bondSheet = ss.getSheetByName('Relationship_Bonds');
  if (bondSheet) {
    var bondData = bondSheet.getDataRange().getValues();
    Logger.log('Relationship_Bonds: ' + (bondData.length - 1) + ' rows');

    // v2.2: Count bond types
    // engine.397: BondType by header — index 5 is Status
    var typeCol = bondData[0].indexOf('BondType');
    var typeCounts = {};
    for (var i = 1; i < bondData.length; i++) {
      var type = (typeCol >= 0 ? bondData[i][typeCol] : '') || 'unknown';
      typeCounts[type] = (typeCounts[type] || 0) + 1;
    }
    Logger.log('Bond types: ' + JSON.stringify(typeCounts));
  } else {
    Logger.log('Relationship_Bonds: NOT FOUND');
  }

  // Check for citizens with domain tags (engine.397: dirSheet was never declared — a ReferenceError)
  var dirSheet = ss.getSheetByName('Simulation_Ledger');
  if (dirSheet) {
    var headers = dirSheet.getDataRange().getValues()[0];
    var hasUNI = headers.indexOf('UNI') >= 0;
    var hasMED = headers.indexOf('MED') >= 0;
    var hasCIV = headers.indexOf('CIV') >= 0;
    var hasNH = headers.indexOf('Neighborhood') >= 0 || headers.indexOf('NH') >= 0;

    Logger.log('Domain columns: UNI=' + hasUNI + ', MED=' + hasMED + ', CIV=' + hasCIV + ', Neighborhood=' + hasNH);
  }

  Logger.log('=== END DIAGNOSTIC ===');
}


/**
 * ============================================================================
 * BOND ENGINE REFERENCE v2.6
 * ============================================================================
 *
 * v2.6 FIXES:
 * - All Math.random() replaced with ctx.rng for deterministic randomness
 * - generateBondId_ now accepts ctx for deterministic ID generation
 *
 * v2.5 FIXES:
 * - Simulation_Ledger fallback for citizenLookup when Citizen_Directory missing
 * - ctx._bondIdToName map for POPID→Name resolution
 *
 * v2.4 FIXES:
 * - Citizen name/id resolver handles mixed sources
 * - Neighbor decay condition corrected (decays when neighborhood MISSING)
 * - Confrontation intensity clamped after -2 reduction
 * - bondExists_ optimized with O(1) set lookup
 * - Festival bonds only for holidays a hood hosts (Neighborhood_Map.Scenes, engine.148 P3)
 * - Neighborhoods stored on ctx.neighborhoodList (thread-safe)
 * - Cache header lookup defensive
 *
 * BOND TYPES:
 * - rivalry, alliance, tension, mentorship, romantic, professional
 * - neighbor, festival (v2.2), sports_rival (v2.2)
 *
 * BOND ORIGINS:
 * - career_overlap, neighborhood, romantic_triangle, ideological
 * - mentor_protege, random_encounter, arc_proximity, domain_cluster
 * - festival_encounter, holiday_gathering, sports_season (v2.2)
 * - first_friday, creation_day, parade_proximity (v2.2)
 *
 * CALENDAR-BASED BOND FORMATION:
 *
 * | Context | Bond Type | Neighborhood | Chance |
 * |---------|-----------|--------------|--------|
 * | Oakland/Major holiday (with mapping) | festival | Festival zone | 40% |
 * | Championship/Playoffs | sports_rival | Jack London/Downtown | 30% |
 * | First Friday | professional | Arts district | 35% |
 * | Creation Day | alliance | Same neighborhood | 35% |
 * | Family holidays | neighbor | Same neighborhood | 35% |
 *
 * CALENDAR-BASED INTENSITY MODIFIERS:
 * - Festival bonds +0.5 during holidays
 * - Sports rivalries +1.5 championship, +1.0 playoffs
 * - Neighbor bonds +0.5 during family holidays
 * - Alliance bonds +0.5 during community holidays
 * - Professional bonds +0.3 on First Friday
 * - Community bonds +0.4 on Creation Day
 *
 * LEDGER COLUMNS (19):
 * Timestamp, Cycle, BondId, CitizenA, CitizenB, BondType, Intensity,
 * Status, Origin, DomainTag, Neighborhood, CycleCreated, LastUpdate, Notes,
 * Holiday, HolidayPriority, FirstFriday, CreationDay, SportsSeason
 *
 * ============================================================================
 */
