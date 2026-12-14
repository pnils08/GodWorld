/**
 * chaosCarsEngine.js — Phase 4 stochastic event-injection engine (engine.11).
 *
 * [engine/sheet] chaos-cars plan docs/plans/2026-05-07-chaos-cars-engine.md (T3.1-T3.12,
 * T5.1), built to the §S265 corrected spec. Fires 3-15 typed-municipal-vehicle events per
 * cycle; each = vehicle × scope × dice-rolled outcome × magnitude, written to scope-
 * appropriate surfaces. The chaos_cars ledger row is source-of-truth (queued first);
 * scope writebacks are derived. Asymmetric decay (utilities/chaosCarsDecay.js) compounds
 * the city toward intrigue. Tier-1 citizen hits flag the Phase-5 cascade.
 *
 * Apps Script global-function style (clasped). Reads config/decay/validators from the
 * clasped utilities/ globals (chaosCarsConfig.js, chaosCarsDecay.js, citizenDialMap.js).
 * NEVER Math.random — ctx.rng only (engine.md). Writes via write-intents only, except the
 * ctx.ledger col-O mutation (the established citizen-affect seam, committed at Phase 10).
 *
 * Per-scope writeback (§S265):
 *   citizen      → col-O mutate (DIAL_MAP tag) + LifeHistory_Log append + ctx.ledger.dirty
 *   business     → ctx.summary.chaosBusinessFold { BIZ_ID: signed event } → applyBusinessDynamics_
 *                  reads it as the chaos-at-business Growth_Rate term (engine.193 cut 3b; no cells)
 *   port (ship)  → runChaosShip_: one episodic roll a Cycle → ctx.summary.chaosShip, carried in
 *                  previousCycleState; applyBusinessDynamics_ applies/releases the offset
 *   neighborhood → accumulate ctx.summary.chaosNeighborhoodFold residual → Phase-10 writer fold
 *                  consumes + decays it (NO column write — that is clobber-certain; see T1.5).
 */

var CHAOS_MIN_EVENTS = 3;
var CHAOS_MAX_EVENTS = 15;

// V2-5 (S326) — the consequence class: citizen-scope outcomes that enter the
// story surface via recordRipple_ (Ripple_Ledger + S.rippleEvents → contract
// seeds). Tickets/warnings/texture stay silent — they already ride the
// citizen-event stream and are not stories on their own.
var CHAOS_RIPPLE_OUTCOMES = {
  medical_emergency: true,
  workplace_accident: true,
  arrested: true,
  substance_intervention: true,
  // engine.395 (builder 2026-12-10: "Named OARI de-escalation"): the scene the safety desk's words were written for;
  // a named mail theft gives the map's "a person / others -> lives" line its producer.
  deescalated: true,
  mail_theft_reported: true
};

// engine.395 Task 1 (builder 2026-12-10, "It's by vehicle and by who it hit"; the map "Draft as shown"): the desk a
// chaos lead goes to — who it hit first, then the vehicle. buildContractSeeds_ turns the desk into the deck row's
// Domain / Desk; scripts/seedRecord.js routes each to its seat.
function chaosDesk_(vehicleName, scope) {
  if (scope === 'business' || scope === 'port') return 'business';
  if (vehicleName === 'cop_car' || vehicleName === 'oari_van') return 'safety';
  if (vehicleName === 'ambulance') return 'health';
  if (scope === 'citizen') return 'lives';
  if (vehicleName === 'bart_train') return 'transit';
  if (vehicleName === 'ice_cream_truck') return 'culture';
  return 'neighborhood';
}

// engine.395 Task 1 (builder 2026-12-10, "Bad hits still drag"): an explicit sign per hit, set where the hit is
// known — the ripple magnitude is an unsigned tag and severity does not track sign (agy R2). A negative hit carries
// to next Cycle's mood as SAFETY whatever its desk (finalizeCycleState.js compactContractSeeds_).
var CHAOS_RELIEF_OUTCOMES = { block_party_catalyst: true, deescalated: true, substance_intervention: true, power_outage_restored: true };
function chaosMoodNegative_(scope, outcome) {
  if (scope === 'business') return (Number(outcome.bizEvent) || 0) < 0;
  return !CHAOS_RELIEF_OUTCOMES[outcome.outcome];
}

// engine.395 Task 6 (builder 2026-12-10: "ECL is a great place for variety"; the 179 lines "Approve all"): a hit
// citizen's own line from chaos.<vehicle>.<outcome>, a story scene from chaosScene.<vehicle>.<outcome>, each an
// Event_Content_Ledger urn (runCivicRoleEngine.js eclUrnPick_, one urn map per Cycle). An empty pool, or a run
// without the urn (a Node suite), speaks the old line.
function chaosEclPick_(ctx, rng, family, vehicleName, outcomeName, fallback) {
  if (typeof eclUrnPick_ !== 'function') return fallback;
  var S = ctx.summary;
  // agy diff F3: an empty or unloaded pool speaks the old line and draws nothing (the rng stream stays PROD's)
  if (typeof eclPoolLines_ === 'function' && !eclPoolLines_(S, family + '.' + vehicleName + '.' + outcomeName).length) return fallback;
  S.chaosEclDraws = S.chaosEclDraws || {};
  return eclUrnPick_(rng, S, family + '.' + vehicleName, outcomeName, '', S.chaosEclDraws, [fallback],
    'hardcoded.' + family + '.' + vehicleName + '.' + outcomeName);
}

// engine.395 Task 3d (builder 2026-12-10: "Repeat hits"): the same outcome in the same hood the Cycle before says
// so. Last Cycle's hits ride the carry-forward (finalizeCycleState.js chaosLastHits, compact "<hood>|<outcome>").
function chaosHitAgain_(S, cycle, hood, outcomeName) {
  var prev = S.previousCycleState && S.previousCycleState.chaosLastHits;
  if (!prev || Number(prev.c) !== cycle - 1 || !prev.hits || !hood) return false;
  return prev.hits.indexOf(String(hood) + '|' + outcomeName) >= 0;
}
var CHAOS_AGAIN_SUFFIX = ' (again — the same here a week ago)';

// engine.254 Task 5 — the five health states (care outranks custody, R4) and the
// charge gravity an arrest outcome's dial tag carries (R3 held length).
var CHAOS_HEALTH_STATES = ['critical', 'hospitalized', 'serious-condition', 'injured', 'recovering'];
var CHAOS_CHARGE_GRAVITY = {
  'Transgression-Petty': 'minor',
  'Transgression-Serious': 'serious',
  'Transgression-Grave': 'grave'
};
// engine.271 — the outcomes that are a ticket, and what one costs the citizen.
var CHAOS_TICKET_OUTCOMES = { ticket: true, parking_ticket: true };
function chaosTicketFine_(ctx, row, cycle, cfg) {
  var header = ctx.ledger.headers;
  var iClock = header.indexOf('ClockMode'), iBirth = header.indexOf('BirthYear');
  var iIncome = header.indexOf('Income'), iNW = header.indexOf('NetWorth'), iDebt = header.indexOf('DebtLevel');
  if (iIncome < 0 || iNW < 0) return null;
  if (iClock >= 0 && String(row[iClock] || '').trim().toUpperCase() === 'GAME') return null;
  if (iBirth >= 0) {
    var by = Number(row[iBirth]) || 0;
    if (by > 0 && typeof simYearOf_ === 'function' && (simYearOf_(ctx, cycle) - by) < 18) return null;
  }
  var fine = cityFine_(Number(row[iIncome]) || 0, 'ticket', cfg);
  if (!(fine > 0)) return null;
  return cityChargeNetWorth_(row, iNW, iDebt, fine);
}

function chaosChargeGravity_(outcome) {
  var g = CHAOS_CHARGE_GRAVITY[outcome.lifeHistoryTag];
  if (!g) {
    throw new Error('chaos_cars: arrest outcome "' + outcome.outcome + '" carries tag "' +
      outcome.lifeHistoryTag + '" with no charge gravity');
  }
  return g;
}

// ── primitives ──────────────────────────────────────────────────────────────

// 8-char id from the deterministic rng (NEVER Math.random / Utilities.getUuid — both
// non-deterministic, would break run reproducibility).
function chaosEventId_(rng) {
  var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  var s = '';
  for (var i = 0; i < 8; i++) s += chars.charAt(Math.floor(rng() * chars.length));
  return s;
}

function pickFromArrayChaos_(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Weighted sample. items = array; weightFn(item) → number. Returns the chosen item.
function weightedPickChaos_(rng, items, weightFn) {
  var total = 0;
  for (var i = 0; i < items.length; i++) total += Math.max(0, Number(weightFn(items[i])) || 0);
  if (total <= 0) return items[Math.floor(rng() * items.length)];
  var roll = rng() * total;
  var acc = 0;
  for (var j = 0; j < items.length; j++) {
    acc += Math.max(0, Number(weightFn(items[j])) || 0);
    if (roll < acc) return items[j];
  }
  return items[items.length - 1];
}

// T3.1 — variable event count in [MIN,MAX] inclusive.
function pickEventCount_(rng) {
  return CHAOS_MIN_EVENTS + Math.floor(rng() * (CHAOS_MAX_EVENTS - CHAOS_MIN_EVENTS + 1));
}

function chaosLoopScopes_(vehicle) {
  if (!vehicle.namedCallsField) return vehicle.scopes;
  var scopes = [];
  for (var i = 0; i < vehicle.scopes.length; i++) {
    if (vehicle.scopes[i] !== 'citizen') scopes.push(vehicle.scopes[i]);
  }
  return scopes;
}

function chaosLoopWeight_(vehicle) {
  return vehicle.episodic ? 0 : vehicle.baseFrequencyWeight *
    chaosLoopScopes_(vehicle).length / vehicle.scopes.length;
}

// T3.2 — vehicle weighted by baseFrequencyWeight. Episodic vehicles (the ship) are never
// drawn here — runChaosShip_ rolls them once a Cycle.
function pickVehicle_(rng, configs) {
  var total = 0;
  for (var i = 0; i < configs.length; i++) total += chaosLoopWeight_(configs[i]);
  if (!(total > 0)) throw new Error('chaos_cars: loop vehicle weight must be > 0');
  return weightedPickChaos_(rng, configs, chaosLoopWeight_);
}

// T3.6 — outcome weighted by outcome.weight; re-validate no-death at roll time.
// Scope-aware: a CITIZEN hit may only roll outcomes that carry a lifeHistoryTag (a real
// DIAL_MAP tag). Untagged outcomes are neighborhood/biz texture (e.g. street_sweeper's
// street_beautification) and have no citizen meaning — rolling one onto a citizen would
// have no dial to move (writeCitizenEvent_ requires a tag). Non-citizen scopes use the
// full pool (the tag is simply unused). Returns null if a citizen scope has no tagged
// outcome (caller skips the event with a friction note).
// engine.67 step 8 (S325): outcome-level life-state gates — what can happen to
// a citizen depends on who they are (impossible-bar ruling). A student draws
// no workplace accident; a child is never arrested or ticketed. Unlisted
// outcomes stay universal (being NEAR chaos is possible at any age).
var CHAOS_OUTCOME_GATES = {
  workplace_accident:  function (ls) { return ls.working === 'working'; },
  arrested:            function (ls) { return !ls.isMinor; },
  ticket:              function (ls) { return ls.age === null || ls.age >= 16; },
  parking_ticket:      function (ls) { return ls.age === null || ls.age >= 16; }, // engine.395 Task 7: the sweeper's ticket, the same rule
  pulled_over_warning: function (ls) { return ls.age === null || ls.age >= 16; },
  // S325 acceptance catch: C102-104 fresh-bench run put a substance
  // intervention on a 4-year-old. OARI treats adults; de-escalation teen+.
  substance_intervention: function (ls) { return !ls.isMinor; },
  deescalated:            function (ls) { return ls.age === null || ls.age >= 13; }
};

function rollOutcome_(rng, vehicle, scope, target) {
  var pool = chaosOutcomePool_(vehicle, scope); // engine.193 cut 3b: an outcome's own scopes[]
  if (scope === 'citizen') {
    var scoped = pool;
    pool = [];
    var tls = target && target.lifeState;
    for (var i = 0; i < scoped.length; i++) {
      var oc = scoped[i];
      if (!oc.lifeHistoryTag) continue;
      if (tls && CHAOS_OUTCOME_GATES[oc.outcome] && !CHAOS_OUTCOME_GATES[oc.outcome](tls)) continue; // engine.67 step 8
      pool.push(oc);
    }
    if (!pool.length) return null;
  }
  var outcome = weightedPickChaos_(rng, pool, function (o) { return o.weight; });
  validateOutcome(outcome.outcome); // throws on any forbidden token (defence in depth)
  return outcome;
}

// T3.7 — sample a signed magnitude within range. Float-aware (round2 — neighborhood cols
// are fractional 0.02-0.15; business/event/retail are larger). Sign by direction.
function sampleMagnitude_(rng, impact) {
  var lo = impact.magnitudeRange[0];
  var hi = impact.magnitudeRange[1];
  var v = lo + rng() * (hi - lo);
  v = Math.round(v * 100) / 100;
  return impact.direction === 'down' ? -v : v;
}

// Filter a vehicle's metricImpacts to a chosen scope + the rolled outcome's onOutcome gate.
function impactsForScope_(vehicle, scope, outcomeName) {
  var out = [];
  var impacts = vehicle.metricImpacts || [];
  for (var i = 0; i < impacts.length; i++) {
    var m = impacts[i];
    if (m.scope !== scope) continue;
    if (m.onOutcome) {
      var ok = (typeof m.onOutcome === 'string') ? (m.onOutcome === outcomeName)
        : (m.onOutcome.indexOf(outcomeName) >= 0);
      if (!ok) continue;
    }
    out.push(m);
  }
  return out;
}

// ── target pickers (T3.3 / T3.4 / T3.5) ──────────────────────────────────────

// engine.290 move 5 — the Cycle's vehicle list. The train's picker weight is
// World_Config.transitChaosWeight, doubled when the armed crew governor finds no
// maintenance on the ledger (move 4). A copy: the shared VEHICLE_CONFIGS never mutates.
function chaosConfigsForCycle_(ctx, configs) {
  if (typeof transitDials_ !== 'function') throw new Error('chaos_cars: transitDials_ not loaded (engine.290 train weight)');
  var dials = transitDials_(ctx);
  var crew = ctx.summary && ctx.summary.transitStaffing;
  var noMaint = dials.transitStaffingGovernor === 1 && crew && crew.maintenance === 0;
  var out = [];
  for (var i = 0; i < configs.length; i++) {
    if (configs[i].name !== 'bart_train') { out.push(configs[i]); continue; }
    var copy = {};
    for (var k in configs[i]) if (configs[i].hasOwnProperty(k)) copy[k] = configs[i][k];
    copy.baseFrequencyWeight = dials.transitChaosWeight * (noMaint ? 2 : 1);
    out.push(copy);
  }
  return out;
}

// engine.290 move 5 — the hoods a 'transit-served' vehicle may hit: the canon hoods
// with a primary BART station (OAKLAND_BART_STATIONS[].neighborhood are canon names).
function chaosTransitServedHoods_() {
  if (typeof OAKLAND_BART_STATIONS === 'undefined') throw new Error('chaos_cars: OAKLAND_BART_STATIONS not loaded (transit-served filter)');
  var out = [];
  for (var i = 0; i < OAKLAND_BART_STATIONS.length; i++) {
    var h = OAKLAND_BART_STATIONS[i].neighborhood;
    if (h && out.indexOf(h) < 0) out.push(h);
  }
  return out;
}

// engine.290 move 5 — the station(s) whose own hood this is (Downtown has two;
// Phase 2 applies the max delay per station, so both feel it).
function chaosTransitStationsFor_(hood) {
  var out = [];
  for (var i = 0; i < OAKLAND_BART_STATIONS.length; i++) {
    if (OAKLAND_BART_STATIONS[i].neighborhood === hood) out.push(OAKLAND_BART_STATIONS[i].station);
  }
  return out;
}

// T3.3 — uniform-random citizen from the shared ledger (no tier protection, §S205).
// engine.67 step 2 (S325): eligibility filter — chaos can only hit citizens who
// are actually IN the city. Deceased/inactive/traded/pending are unreachable
// (the S325 conditioning matrix caught deceased rows as pickable). Being hit by
// street chaos is possible at any age, so no age gate here — status only.
// Filter consumes no rng; the pick stays one draw over the eligible set.
function pickCitizenTarget_(rng, ctx, vehicle) {
  if (!ctx.ledger || !ctx.ledger.rows || ctx.ledger.rows.length === 0) return null;
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var iPop = header.indexOf('POPID');
  var iTier = header.indexOf('Tier');
  var iNb = header.indexOf('Neighborhood');
  var iStatus = header.indexOf('Status');
  // engine.290 move 5: a 'transit-served' vehicle reaches only a working resident of
  // a served hood — 'working' by the same life-state the ECL commute gate and the
  // workplace-accident gate read. The filter consumes no rng; still one draw.
  var served = (vehicle && vehicle.hoodFilter === 'transit-served') ? chaosTransitServedHoods_() : null;
  var iBY = header.indexOf('BirthYear'), iRT = header.indexOf('RoleType');
  var eligible = [];
  for (var ei = 0; ei < rows.length; ei++) {
    if (iStatus >= 0) {
      var st = String(rows[ei][iStatus] || '').trim().toLowerCase();
      if (st === 'deceased' || st === 'inactive' || st === 'traded' || st === 'pending' || st === 'detained') continue;
    }
    if (served) {
      if (iNb < 0 || served.indexOf(String(rows[ei][iNb] || '').trim()) < 0) continue;
      // deriveLifeState_ is the citizenContextBuilder global, present on every live
      // run; optional here exactly as chaosCitizenTargetAt_ treats it (Node harnesses).
      if (typeof deriveLifeState_ !== 'function') { eligible.push(ei); continue; }
      var ls = deriveLifeState_({
        birthYear: iBY >= 0 ? rows[ei][iBY] : 0, simYear: simYearOf_(ctx),
        status: iStatus >= 0 ? rows[ei][iStatus] : '',
        occupation: iRT >= 0 ? rows[ei][iRT] : '', roleType: iRT >= 0 ? rows[ei][iRT] : '',
        careerStage: header.indexOf('CareerStage') >= 0 ? rows[ei][header.indexOf('CareerStage')] : '', // engine.369 Cut 3
        unemployedSince: header.indexOf('UnemployedSinceCycle') >= 0 ? rows[ei][header.indexOf('UnemployedSinceCycle')] : '' // engine.390
      });
      if (!ls || ls.working !== 'working') continue;
    }
    eligible.push(ei);
  }
  if (!eligible.length) return null;
  var r = eligible[Math.floor(rng() * eligible.length)];
  return chaosCitizenTargetAt_(ctx, r);
}

function chaosCitizenTargetAt_(ctx, r) {
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var iPop = header.indexOf('POPID');
  var iTier = header.indexOf('Tier');
  var iNb = header.indexOf('Neighborhood');
  var iStatus = header.indexOf('Status');
  var row = rows[r];
  // engine.67 step 8: carry the target's life-state so the outcome roll can
  // gate what can happen TO them (deriveLifeState_ — citizenContextBuilder).
  var tgtLifeState = null;
  if (typeof deriveLifeState_ === 'function') {
    var iBY8 = header.indexOf('BirthYear'), iRT8 = header.indexOf('RoleType');
    tgtLifeState = deriveLifeState_({
      birthYear: iBY8 >= 0 ? row[iBY8] : 0,
      simYear: simYearOf_(ctx), // engine.164
      status: iStatus >= 0 ? row[iStatus] : '',
      occupation: iRT8 >= 0 ? row[iRT8] : '',
      roleType: iRT8 >= 0 ? row[iRT8] : '',
      careerStage: header.indexOf('CareerStage') >= 0 ? row[header.indexOf('CareerStage')] : '', // engine.369 Cut 3
      unemployedSince: header.indexOf('UnemployedSinceCycle') >= 0 ? row[header.indexOf('UnemployedSinceCycle')] : '' // engine.390
    });
  }
  var tierRaw = iTier >= 0 ? row[iTier] : null;
  var tierNum = parseInt(String(tierRaw).replace(/[^0-9]/g, ''), 10);
  return {
    rowIndex: r,
    popId: iPop >= 0 ? row[iPop] : '',
    tier: isNaN(tierNum) ? null : tierNum,
    neighborhood: iNb >= 0 ? (row[iNb] || '') : '',
    lifeState: tgtLifeState // engine.67 step 8
  };
}

// Business_Ledger cached read (direct read OK — engine.md allows reads; writes go via intent).
function loadBusinessRows_(ctx) {
  if (ctx._chaosBizCache) return ctx._chaosBizCache;
  var data = null;
  if (ctx.cache && typeof ctx.cache.getData === 'function') {
    // getData returns the cache wrapper {values, header, sheet, exists} — unwrap to the
    // 2D values array. (S271 fix: was treating the wrapper as an array → data.slice threw
    // live, since tests run without ctx.cache and silently took the direct-read fallback.)
    var cd = ctx.cache.getData('Business_Ledger');
    data = cd && cd.values ? cd.values : null;
  }
  if (!Array.isArray(data)) {
    var sh = ctx.ss.getSheetByName('Business_Ledger');
    data = sh ? sh.getDataRange().getValues() : [];
  }
  var header = data.length ? data[0] : [];
  // Trimmed header lookup — col G is stored '  Annual_Revenue  ' (verified live S265);
  // a literal indexOf returns -1 and silently drops the write.
  function tcol(name) {
    for (var i = 0; i < header.length; i++) if (String(header[i]).trim() === name) return i;
    return -1;
  }
  var cache = {
    header: header,
    rows: data.slice(1),
    iId: tcol('BIZ_ID'),
    iSector: tcol('Sector'),
    iNb: tcol('Neighborhood'),
    iRevenue: tcol('Annual_Revenue'),
    iEmployees: tcol('Employee_Count')
  };
  ctx._chaosBizCache = cache;
  return cache;
}

// T3.4 — uniform-random business. Returns the 1-based sheet row for cell intents.
function pickBusinessTarget_(rng, ctx) {
  var biz = loadBusinessRows_(ctx);
  if (!biz.rows.length) return null;
  var r = Math.floor(rng() * biz.rows.length);
  var row = biz.rows[r];
  return {
    rowIndex: r,
    sheetRow: r + 2, // past header, 1-based
    bizId: biz.iId >= 0 ? row[biz.iId] : '',
    sector: biz.iSector >= 0 ? (row[biz.iSector] || '') : '',
    neighborhood: biz.iNb >= 0 ? (row[biz.iNb] || '') : ''
  };
}

// T3.5 — uniform-random neighborhood from the live Neighborhood_Map.
function loadNeighborhoodNames_(ctx) {
  if (ctx._chaosNbCache) return ctx._chaosNbCache;
  var data = null;
  if (ctx.cache && typeof ctx.cache.getData === 'function') {
    var cd = ctx.cache.getData('Neighborhood_Map');  // unwrap cache wrapper {values,...} — S271 fix (same class as loadBusinessRows_)
    data = cd && cd.values ? cd.values : null;
  }
  if (!Array.isArray(data)) {
    var sh = ctx.ss.getSheetByName('Neighborhood_Map');
    data = sh ? sh.getDataRange().getValues() : [];
  }
  var header = data.length ? data[0] : [];
  var iName = header.indexOf('Neighborhood');
  var names = [];
  for (var i = 1; i < data.length; i++) {
    var n = iName >= 0 ? data[i][iName] : null;
    if (n) names.push(n);
  }
  ctx._chaosNbCache = names;
  return names;
}

function pickNeighborhoodTarget_(rng, ctx, vehicle) {
  var names = loadNeighborhoodNames_(ctx);
  // engine.290 move 5: a 'transit-served' vehicle draws only hoods with a station
  // (filter first, one draw — the shared name cache is never narrowed).
  if (vehicle && vehicle.hoodFilter === 'transit-served') {
    var served = chaosTransitServedHoods_();
    var kept = [];
    for (var i = 0; i < names.length; i++) if (served.indexOf(names[i]) >= 0) kept.push(names[i]);
    names = kept;
  }
  if (!names.length) return null;
  return { neighborhood: pickFromArrayChaos_(rng, names) };
}

// Task 7: place demand-vehicle events by the city's hood numbers. A citizen
// scope event still names one tracked resident when a positive weight exists.
function pickCareJusticeTarget_(rng, ctx, scope, vehicle) {
  var demand = ctx.summary && ctx.summary.careJusticeDemand;
  if (!demand || !demand.hoods) throw new Error('chaos_cars: S.careJusticeDemand missing');
  var hoods = Object.keys(demand.hoods);
  var indicesByHood = scope === 'citizen' ? careJusticeResidentIndex_(ctx) : {};
  var weightByHood = {};
  var total = 0;
  for (var h = 0; h < hoods.length; h++) {
    var hood = hoods[h];
    var record = demand.hoods[hood];
    var base = vehicle.name === 'ambulance' ? record.sick : record.charges;
    if (vehicle.name === 'oari_van' && record.oariDeployed !== true) base = 0;
    var weight = scope === 'citizen' ? base * record.trackedShare : base;
    if (!isFinite(weight) || weight < 0) {
      throw new Error('chaos_cars: invalid careJusticeDemand weight for ' + hood);
    }
    weightByHood[hood] = weight;
    total += weight;
  }
  // weightedPickChaos_ deliberately has a uniform zero-weight fallback; demand
  // placement must not use it when the city has no eligible weight.
  if (!(total > 0)) return null;
  var chosen = weightedPickChaos_(rng, hoods, function(name) { return weightByHood[name]; });
  if (scope === 'neighborhood') return { neighborhood: chosen };
  var candidates = indicesByHood[chosen] || [];
  if (!candidates.length) throw new Error('chaos_cars: careJusticeDemand trackedShare mismatch for ' + chosen);
  return chaosCitizenTargetAt_(ctx, pickFromArrayChaos_(rng, candidates));
}

// ── scope writebacks (T3.8 / T3.9 / T3.10) ───────────────────────────────────

// T3.8 — citizen: mutate col O with the DIAL_MAP tag + append LifeHistory_Log + dirty flag.
// Mirrors generateCitizensEvents.js:1705-1709 + :1739.
function writeCitizenEvent_(ctx, target, vehicle, outcome, cycle, text) {
  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  var iLife = header.indexOf('LifeHistory');
  var iLastU = header.indexOf('LastUpdated');
  var iFirst = header.indexOf('First');
  var iLast = header.indexOf('Last');
  var iPop = header.indexOf('POPID');
  var iNb = header.indexOf('Neighborhood');
  var iDialState = header.indexOf('DialState');
  var row = rows[target.rowIndex];

  // The bracket tag in col O MUST be a real DIAL_MAP tag, else compressLifeHistory folds it
  // to DEFAULT_AMBIENT (+composure) — the inverse of intended adversity (§S265). Every
  // citizen-scope outcome carries lifeHistoryTag; fail loud if a config slips through.
  var dialTag = outcome.lifeHistoryTag;
  if (!dialTag) {
    throw new Error('chaos_cars: citizen-scope outcome "' + outcome.outcome + '" (vehicle ' +
      vehicle.name + ') has no lifeHistoryTag — would fall through DIAL_MAP to +composure.');
  }

  var stamp = inWorldStamp_(ctx);
  var line = stamp + ' — [' + dialTag + '] ' + text;
  var existing = (iLife >= 0 && row[iLife]) ? row[iLife].toString() : '';
  if (iLife >= 0) row[iLife] = existing ? existing + '\n' + line : line;

  // engine.391 (builder 2026-12-09, "Fine, court or casino loss"): a ticket or a charge on the record this Cycle can
  // carry a scandal. Recorded here, by outcome, not matched later from the [Setback] text — a mail-truck victim's
  // Setback is no fact against them (agy F3).
  if (CHAOS_TICKET_OUTCOMES[outcome.outcome] || String(dialTag).indexOf('Transgression-') === 0) {
    if (typeof noteScandalFact_ === 'function') noteScandalFact_(ctx.summary, iPop >= 0 ? row[iPop] : target.popId, 'setback', text);
  }

  // engine.271 (builder 2026-10-02: "I'd assign a fine to tickets"): a ticket costs
  // money — a share of salary, capped (cityFine_ level 'ticket'), out of NetWorth by
  // the money loop's shock rule, and into the treasury as it was paid. Arithmetic
  // only, no draw. A minor and a GAME-clock citizen pay nothing; a missing dial is an
  // error row of its own and the ticket stays the texture it was.
  if (CHAOS_TICKET_OUTCOMES[outcome.outcome] && typeof cityRevenueConfig_ === 'function') {
    try {
      var ticketPaid = chaosTicketFine_(ctx, row, cycle, cityRevenueConfig_(ctx));
      if (ticketPaid && iLife >= 0) {
        row[iLife] = row[iLife] + '\n' + inWorldStamp_(ctx) + ' — [Money] the ticket cost $' + ticketPaid.paid +
          (ticketPaid.borrowed ? ' — more than the savings could hold, borrowed to cover it' : '');
      }
      if (ticketPaid && typeof postTreasuryRevenue_ === 'function') {
        postTreasuryRevenue_(ctx, 'TICKETS', ticketPaid.paid, outcome.outcome.replace(/_/g, ' ') + ', ' +
          vehicle.name.replace(/_/g, ' ') + ', ' + (iPop >= 0 ? row[iPop] : target.popId));
      }
    } catch (ticketErr) {
      if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase4-TicketFine', ticketErr);
      else if (typeof Logger !== 'undefined') Logger.log(ticketErr.message);
    }
  }
  if (iLastU >= 0) row[iLastU] = inWorldStamp_(ctx);  // S271 in-world, not wall-clock
  rows[target.rowIndex] = row;
  ctx.ledger.dirty = true;

  // engine.42 chaos-trauma (S275): this hit feeds the citizen's persisted, cross-cycle
  // chaos accumulator carried on DialState. accrueChaos_ bumps the count (severity from
  // outcome.severity, type = vehicle); applyChaosReaction_ applies a ONE-TIME labeled break
  // (wary -> traumatized) to base when repetition crosses the threshold — the second tier on
  // top of the [dialTag] fold above. DialState (de)serializes via the same clasped globals
  // compress (Phase 9) uses, so the two cycle-path DialState writers compose without clobber
  // (compress preserves chaosExposure + lazy-decays it). Cross-cycle persistence is mandatory:
  // ctx.summary folds reset each cycle, so the threshold could never accumulate there.
  var chaosReactionTag = '';
  if (iDialState >= 0) {
    var dc = deserialize_(parseDialState_(row[iDialState] || ''));
    accrueChaos_(dc, outcome.severity, vehicle.name, cycle);
    var reaction = applyChaosReaction_(dc);
    if (reaction) chaosReactionTag = '|' + reaction.tags[0];  // chaos:wary | chaos:trauma
    row[iDialState] = serializeDialState_(dc);
    rows[target.rowIndex] = row;
  }

  // engine.67 step 8 (S325, Mike doctrine: chaos vehicles are crisis IGNITERS —
  // "each has a generator to attach to"). High-severity medical outcomes enter
  // the REAL health lifecycle: Status flips, and generationalEventsEngine's
  // health transitions, runCareerEngine's income hit, and runHouseholdEngine's
  // hospital-strain pool all take over next phases — the crisis changes the
  // citizen's running life-state instead of just being remembered. Guard:
  // active/recovering/blank/retired transition (engine.369 Cut 3: a retiree is
  // admitted; PriorStatus carries Retired back at discharge). Arrest + OARI interventions surface as storyHooks.
  var iStatusW = ctx.ledger.headers.indexOf('Status');
  var iStatusStartW = ctx.ledger.headers.indexOf('StatusStartCycle');
  var iHealthCauseW = ctx.ledger.headers.indexOf('HealthCause');
  var priorStatusW = iStatusW >= 0 ? String(row[iStatusW] || '').trim() : '';
  var curStatusW = priorStatusW.toLowerCase();
  var newStatusW = '';
  if (vehicle.name === 'ambulance' && outcome.outcome === 'medical_emergency') newStatusW = 'critical';
  else if (vehicle.name === 'ambulance' && outcome.outcome === 'workplace_accident') newStatusW = 'hospitalized';
  var S8 = ctx.summary || (ctx.summary = {});
  if (!S8.storyHooks) S8.storyHooks = [];
  var hookName8 = ((iFirst >= 0 ? row[iFirst] : '') + ' ' + (iLast >= 0 ? row[iLast] : '')).toString().trim();
  var hookHood8 = iNb >= 0 ? (row[iNb] || '') : (target.neighborhood || '');
  var hospitalReceipt = null;
  // engine.369 Cut 3: an ambulance admits a Retired citizen too; the receipt's `from` carries Retired as PriorStatus.
  if (newStatusW && iStatusW >= 0 && (curStatusW === '' || curStatusW === 'active' || curStatusW === 'recovering' || curStatusW === 'retired' || curStatusW === 'unemployed')) {
    row[iStatusW] = newStatusW;
    if (iStatusStartW >= 0) row[iStatusStartW] = cycle;
    // S325 sweep catch: HealthCause feeds citizen-facing death prose verbatim
    // ("complications from <cause>") and a non-empty value excludes the citizen
    // from the Media-Room cause queue — so write HUMAN prose, not the machine
    // tag. Provenance stays in the LifeHistory line + chaos_cars source row.
    if (iHealthCauseW >= 0 && !row[iHealthCauseW]) {
      row[iHealthCauseW] = (outcome.outcome === 'workplace_accident') ? 'a workplace accident' : 'a sudden medical emergency';
    }
    rows[target.rowIndex] = row;
    var isIntake = curStatusW !== 'recovering';
    hospitalReceipt = {
      popId: iPop >= 0 ? row[iPop] : target.popId,
      name: hookName8, neighborhood: hookHood8,
      cause: iHealthCauseW >= 0 ? (row[iHealthCauseW] || '') : '',
      from: priorStatusW, to: newStatusW, cycle: cycle,
      kind: isIntake ? 'intake' : 'transition',
      intakeType: isIntake ? (outcome.outcome === 'workplace_accident' ? 'injury' : 'illness') : '',
      sourceSystem: isIntake ? 'ambulance' : '', sourceEventId: ''
    };
    S8.storyHooks.push({
      hookType: 'CITIZEN_HOSPITALIZED', severity: 6, priority: 5,
      description: hookName8 + ' — ' + text,
      cycleGenerated: cycle, neighborhood: hookHood8, domain: 'HEALTH', text: text
    });
  }
  var judicialReceipt = null;
  if (outcome.outcome === 'arrested') {
    S8.storyHooks.push({
      hookType: 'CITIZEN_ARRESTED', severity: 6, priority: 5,
      description: hookName8 + ' — ' + text,
      cycleGenerated: cycle, neighborhood: hookHood8, domain: 'SAFETY', text: text
    });
    // engine.254 Task 5: an arrest is a typed judicial receipt. Not for a citizen
    // in a health state — PriorStatus is what release restores (R4) and a health
    // state is not a restorable life-state; that hit stays hook + LifeHistory.
    // The caller stamps sourceEventId once the payload eventId is drawn.
    if (CHAOS_HEALTH_STATES.indexOf(curStatusW) < 0) {
      judicialReceipt = {
        system: 'judicial', kind: 'intake', intakeType: 'arrest', entryType: 'arrest',
        sourceSystem: 'patrol', sourceEventId: '',
        popId: iPop >= 0 ? row[iPop] : target.popId,
        name: hookName8, neighborhood: hookHood8, cycle: cycle,
        chargeCause: text,
        chargeGravity: chaosChargeGravity_(outcome),
        priorStatus: iStatusW >= 0 ? String(row[iStatusW] || '').trim() : ''
      };
    }
  }
  if (vehicle.name === 'oari_van' && (outcome.outcome === 'deescalated' || outcome.outcome === 'substance_intervention')) {
    S8.storyHooks.push({
      hookType: 'OARI_INTERVENTION', severity: 5, priority: 4,
      description: hookName8 + ' — ' + text,
      cycleGenerated: cycle, neighborhood: hookHood8, domain: 'CIVIC', text: text
    });
  }

  // LifeHistory_Log archive row — live 7-col schema. EventTag = "{DialTag}|chaos_cars|{vehicle}"
  // (+ chaos:wary/chaos:trauma when this hit triggered a fresh break — legible provenance).
  // (PrimaryTag is the real DIAL_MAP tag; chaos_cars + vehicle are provenance.)
  var name = ((iFirst >= 0 ? row[iFirst] : '') + ' ' + (iLast >= 0 ? row[iLast] : '')).toString().trim();
  // engine.395 (agy diff F2): the outcome rides the tag — the life line's words now vary (Task 6), so a reader that
  // asks what happened (the safety desk's lived residents) reads chaosOutcome:<outcome>, never the text
  var eventTag = dialTag + '|chaos_cars|' + vehicle.name + '|chaosOutcome:' + outcome.outcome + chaosReactionTag;
  // engine.404: a small ambulance call is one of the week's small visits to care. Its chaos row above is
  // the record; this only tells the visit pass it happened (no draw, no second row). Someone already in
  // care that Cycle is not "sent home", so the call is not counted as a visit.
  if (vehicle.name === 'ambulance' && outcome.outcome === 'minor_injury' && CHAOS_HEALTH_STATES.indexOf(curStatusW) < 0) {
    if (!S8.careVisitSources) S8.careVisitSources = [];
    S8.careVisitSources.push({
      popId: String(iPop >= 0 ? row[iPop] : target.popId), name: name,
      hood: String(iNb >= 0 ? (row[iNb] || '') : (target.neighborhood || '')), source: 'ambulance'
    });
  }
  queueAppendIntent_(ctx, 'LifeHistory_Log',
    [inWorldStamp_(ctx), (iPop >= 0 ? row[iPop] : target.popId), name, eventTag, text,
      (iNb >= 0 ? (row[iNb] || '') : target.neighborhood), cycle],
    'chaos_cars citizen event', 'chaos');
  return hospitalReceipt || judicialReceipt;
}

// T3.9 — business: engine.193 cut 3b. A hit is a signed Growth_Rate EVENT on the business
// (outcome.bizEvent, units of bizEventShockScale), summed per BIZ_ID for the Cycle and read by
// applyBusinessDynamics_ (Phase 5) as its chaos-at-business term. No cells: Annual_Revenue is
// the dynamics column (the old revenue cells overwrote its range — 0848f7d3), and a closure
// sheds jobs through the Task-6 distress streak, not a direct Employee_Count cut.
function accumulateBusinessEvent_(ctx, bizId, bizEvent) {
  if (!ctx.summary.chaosBusinessFold) ctx.summary.chaosBusinessFold = {};
  var id = String(bizId || '').trim();
  if (!id) return;
  var fold = ctx.summary.chaosBusinessFold;
  fold[id] = Math.round(((fold[id] || 0) + (Number(bizEvent) || 0)) * 100) / 100;
}

// T3.10 — neighborhood: accumulate the swing into the off-sheet residual. The Phase-10
// writer (v3NeighborhoodWriter saveV3NeighborhoodMap_) consumes ctx.summary.chaosNeighborhoodFold
// additively alongside S.neighborhoodPulse and decays it in place (residual can't be read back
// from the rebuilt sheet). NO column write here — that is reverted by executePersistIntents_
// (T1.5). Targets the 4 citizen-movable cols only; NoiseIndex dropped (zero readers).
function accumulateNeighborhoodFold_(ctx, hood, impacts, magnitudesByColumn) {
  if (!hood) return;
  if (!ctx.summary.chaosNeighborhoodFold) ctx.summary.chaosNeighborhoodFold = {};
  var fold = ctx.summary.chaosNeighborhoodFold;
  if (!fold[hood]) fold[hood] = {};
  for (var i = 0; i < impacts.length; i++) {
    var col = impacts[i].column;
    fold[hood][col] = (fold[hood][col] || 0) + (magnitudesByColumn[col] || 0);
  }
}

// ── neighborhood residual persistence (T3.10 cross-cycle, S265 verify-fix) ────
// ctx.summary is rebuilt every cycle, and Neighborhood_Map is replaced wholesale by the
// Phase-10 writer, so the residual can't be read back from the sheet (§S265). It persists
// in PropertiesService (the established T8 PREV_EVENING_JSON pattern), keyed per hood per
// column — which also fixes the multi-impact secondary-loss (Chaos_Cars stores only the
// primary metric, but the live residual here holds ALL columns). Run AFTER the generator
// (Phase 4) and BEFORE the Phase-10 writer: load prior → decay one step → add this cycle's
// fresh swings → hand the total to the writer (ctx.summary.chaosNeighborhoodFold) → persist.
// CAVEAT (same as business decay): persistence makes this non-idempotent on a re-run.

var CHAOS_NBHD_STORE_KEY = 'CHAOS_NBHD_FOLD_JSON';

function readChaosNeighborhoodStore_(ctx) {
  try {
    if (typeof PropertiesService === 'undefined') return {};
    var json;
    // engine.122 layer-2 fallback + engine.119 T3 ghost guard: go through the
    // loader whenever it is present (GAS); the unit harness reads the prop direct.
    if (typeof loadCarryForwardBlob_ === 'function' && ctx && ctx.ss) {
      var cyc = (typeof carryForwardCycleId_ === 'function') ? carryForwardCycleId_(ctx) : 0;
      json = loadCarryForwardBlob_(ctx, CHAOS_NBHD_STORE_KEY, cyc);
    } else {
      json = PropertiesService.getScriptProperties().getProperty(CHAOS_NBHD_STORE_KEY);
    }
    return json ? JSON.parse(json) : {};
  } catch (e) {
    // engine.395 Task 5 (grok §7): an unreadable store is a fault, not a block that healed — say so, then carry on empty
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase4-ChaosNbhdStore', new Error('engine.395: chaos neighborhood store unreadable — last Cycles\' residuals dropped: ' + e.message));
    return {};
  }
}

function writeChaosNeighborhoodStore_(fold, ctx) {
  try {
    if (typeof PropertiesService === 'undefined') return;
    var json = JSON.stringify(fold || {});
    var cycle = (ctx && ctx.summary && ctx.summary.cycleId) || (ctx && ctx.config && ctx.config.cycleCount) || '';
    // engine.122 layer 2 + engine.119 T3: the one writer stamps the cycle and mirrors
    // to the sheet ring (Phase-10 location — ChaosNbhdResolve); unit harness: prop only.
    if (typeof saveCarryForwardBlob_ === 'function' && ctx && ctx.ss) {
      saveCarryForwardBlob_(ctx, CHAOS_NBHD_STORE_KEY, json, cycle);
    } else {
      PropertiesService.getScriptProperties().setProperty(CHAOS_NBHD_STORE_KEY, json);
    }
  } catch (e) {
    // engine.395 Task 5: a failed save loses next Cycle's residuals — an error row, not silence
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase4-ChaosNbhdStore', new Error('engine.395: chaos neighborhood store not saved: ' + e.message));
  }
}

function resolveChaosNeighborhoodFold_(ctx) {
  function r2(n) { return Math.round(n * 100) / 100; }
  var prior = readChaosNeighborhoodStore_(ctx);
  var fresh = (ctx.summary && ctx.summary.chaosNeighborhoodFold) || {};
  var merged = {};

  // decay last cycle's residual one step (per-column asymmetric, snap-to-zero)
  for (var h in prior) {
    if (!prior.hasOwnProperty(h)) continue;
    for (var c in prior[h]) {
      if (!prior[h].hasOwnProperty(c)) continue;
      var decayed = chaosDecayResidualOneCycle_(prior[h][c], c);
      if (decayed !== 0) { if (!merged[h]) merged[h] = {}; merged[h][c] = decayed; }
    }
  }
  // add this cycle's fresh swings (full magnitude — not yet decayed)
  for (var h2 in fresh) {
    if (!fresh.hasOwnProperty(h2)) continue;
    for (var c2 in fresh[h2]) {
      if (!fresh[h2].hasOwnProperty(c2)) continue;
      if (!merged[h2]) merged[h2] = {};
      var v = r2((merged[h2][c2] || 0) + fresh[h2][c2]);
      if (v === 0) delete merged[h2][c2]; else merged[h2][c2] = v;
    }
  }
  // prune empty hoods
  for (var h3 in merged) {
    if (merged.hasOwnProperty(h3)) {
      var any = false;
      for (var k in merged[h3]) if (merged[h3].hasOwnProperty(k)) { any = true; break; }
      if (!any) delete merged[h3];
    }
  }

  ctx.summary.chaosNeighborhoodFold = merged; // total residual the Phase-10 writer folds
  writeChaosNeighborhoodStore_(merged, ctx);  // persist for next cycle (prop + sheet mirror)
  return merged;
}

// ── orchestrator (T3.12 + T5.1) ──────────────────────────────────────────────

function pickTargetByScope_(rng, ctx, scope, vehicle) {
  if (vehicle && (vehicle.name === 'cop_car' || vehicle.name === 'ambulance' || vehicle.name === 'oari_van') &&
      (scope === 'citizen' || scope === 'neighborhood')) {
    return pickCareJusticeTarget_(rng, ctx, scope, vehicle);
  }
  if (scope === 'citizen') return pickCitizenTarget_(rng, ctx, vehicle);
  if (scope === 'business') return pickBusinessTarget_(rng, ctx);
  if (scope === 'neighborhood') return pickNeighborhoodTarget_(rng, ctx, vehicle);
  return null;
}

function runChaosEvent_(ctx, rng, cycle, vehicle, scope, target, friction, label) {
  var outcome = rollOutcome_(rng, vehicle, scope, target); // engine.67 step 8: target-aware
  if (!outcome) { friction.push('event ' + label + ': ' + vehicle.name + ' has no citizen-taggable outcome for scope ' + scope); return; }
  var impacts = impactsForScope_(vehicle, scope, outcome.outcome);

  // Sample one magnitude per impacted column (a vehicle may move >1 column for a scope).
  var magnitudesByColumn = {};
  var primaryMetric = '';
  var primaryMagnitude = 0;
  for (var k = 0; k < impacts.length; k++) {
    var mag = sampleMagnitude_(rng, impacts[k]);
    magnitudesByColumn[impacts[k].column] = mag;
    if (k === 0) { primaryMetric = impacts[k].column; primaryMagnitude = mag; }
  }
  if (scope === 'business') { primaryMetric = 'Growth_Rate'; primaryMagnitude = Number(outcome.bizEvent) || 0; }
  // engine.290 move 5: the train's hit is an on-time delay at the serving station(s)
  // next Cycle — the Chaos_Cars row says so, and S.chaosTransit carries it.
  var transitHit = null;
  if (vehicle.name === 'bart_train') {
    primaryMetric = 'TransitDelay';
    primaryMagnitude = Number(outcome.delay) || 0;
    transitHit = { h: target.neighborhood, s: chaosTransitStationsFor_(target.neighborhood), o: outcome.outcome, d: primaryMagnitude };
  }

  var text = chaosEventText_(vehicle, outcome, target, scope);
  // engine.395 Task 6: the citizen's own line and the story scene from the line library
  if (scope === 'citizen') text = chaosEclPick_(ctx, rng, 'chaos', vehicle.name, outcome.outcome, text);
  var scene = outcome.narrativeSeed ? chaosEclPick_(ctx, rng, 'chaosScene', vehicle.name, outcome.outcome, outcome.narrativeSeed) : '';
  var hitHood = target.neighborhood || '';
  var again = !!scene && chaosHitAgain_(ctx.summary, cycle, hitHood, outcome.outcome);
  if (hitHood && scene) { // agy diff F4: only a hit that can be a lead is remembered, once
    var hk = hitHood + '|' + outcome.outcome;
    ctx.summary.chaosHitsThisCycle = ctx.summary.chaosHitsThisCycle || [];
    if (ctx.summary.chaosHitsThisCycle.indexOf(hk) < 0) ctx.summary.chaosHitsThisCycle.push(hk);
  }

  // Tier-1 cascade flag (T5.1): citizen-scope + Tier-1 + high-severity outcome.
  var consequenceFloorFired = false;
  if (scope === 'citizen' && target.tier === 1 && outcome.severity === 'high') {
    consequenceFloorFired = true;
  }

  // Writeback by scope.
  var receipt = null; // hospital (ambulance) or judicial (cop_car) — one hit is never both
  if (scope === 'citizen') {
    receipt = writeCitizenEvent_(ctx, target, vehicle, outcome, cycle, text);
    if (!transitHit) {
      primaryMetric = outcome.lifeHistoryTag; // citizen "metric" = the dial tag (provenance)
      primaryMagnitude = 0;
    }
  } else if (scope === 'business') {
    accumulateBusinessEvent_(ctx, target.bizId, outcome.bizEvent);
  } else if (scope === 'neighborhood') {
    accumulateNeighborhoodFold_(ctx, target.neighborhood, impacts, magnitudesByColumn);
  }

  // chaos_cars source row FIRST (§Hard Constraints — canonical, scope writeback derived).
  var payload = {
    cycleId: cycle,
    eventId: chaosEventId_(rng),
    vehicleType: vehicle.name,
    targetScope: scope,
    targetId: (scope === 'citizen') ? target.popId : (scope === 'business') ? target.bizId : target.neighborhood,
    targetTier: (scope === 'citizen') ? target.tier : null,
    diceOutcome: outcome.outcome,
    primaryMetric: primaryMetric,
    metricMagnitude: primaryMagnitude,
    consequenceFloorFired: consequenceFloorFired,
    narrativeSeed: scene,
    coverageContribution: outcome.coverageContribution === true
  };
  if (typeof writeChaosCarsRow_ === 'function') writeChaosCarsRow_(ctx, payload);
  ctx.summary.chaosCarsEvents.push(payload);
  if (transitHit) {
    if (!ctx.summary.chaosTransit) ctx.summary.chaosTransit = { cycle: cycle, hits: [] };
    ctx.summary.chaosTransit.hits.push(transitHit);
  }
  if (consequenceFloorFired) ctx.summary.tier1ChaosEvents.push(payload);
  if (receipt && receipt.system === 'judicial') {
    receipt.sourceEventId = 'patrol:' + payload.eventId + ':' + receipt.popId;
    ctx.summary.judicialEvents = ctx.summary.judicialEvents || [];
    admitJudicialReceipt_(ctx.summary.judicialEvents, receipt); // one open case per POPID (F1)
    var jh = ctx.ledger.headers, jr = ctx.ledger.rows[target.rowIndex];
    var js = jh.indexOf('Status'), jc = jh.indexOf('StatusStartCycle'), jm = jh.indexOf('ClockMode');
    if (js < 0 || jc < 0 || jm < 0) throw new Error('chaos_cars: Simulation_Ledger custody columns missing');
    var state = String(jr[js] || '').trim().toLowerCase();
    if (String(jr[jm] || '').trim().toUpperCase() !== 'GAME' &&
        CHAOS_HEALTH_STATES.indexOf(state) < 0 && state !== 'deceased') {
      jr[js] = 'detained';
      jr[jc] = cycle;
      ctx.ledger.dirty = true;
    }
  } else if (receipt) {
    if (receipt.kind === 'intake') {
      receipt.sourceEventId = 'ambulance:' + payload.eventId + ':' + receipt.popId;
    }
    ctx.summary.hospitalEvents = ctx.summary.hospitalEvents || [];
    ctx.summary.hospitalEvents.push(receipt);
  }

  // V2-5 (S326): consequence-class chaos hit → story surface. Solo-major
  // magnitude (0.05) — a hospitalization or arrest IS a story. Event-level,
  // not conditional on the status flip (a retiree's medical emergency is
  // still the neighborhood's news even though their Status stays 'retired').
  // engine.41 Wire 1 (S499): the story line is the outcome's authored narrativeSeed
  // when it has one ("Lights and sirens at the curb — a medical emergency…"), the
  // mechanical event text only when it doesn't.
  if (scope === 'citizen' && CHAOS_RIPPLE_OUTCOMES[outcome.outcome] &&
      typeof recordRipple_ === 'function') {
    recordRipple_(ctx, {
      causeType: 'chaos-event',
      causeId: payload.eventId,
      causeDetail: (payload.narrativeSeed || text) + (again ? CHAOS_AGAIN_SUFFIX : ''),
      effectType: outcome.outcome,
      targetScope: 'citizen',
      targetIds: [target.popId],
      neighborhood: target.neighborhood || '',
      magnitude: 0.05,
      duration: 1,
      sourceEngine: 'chaosCarsEngine',
      chaosDesk: chaosDesk_(vehicle.name, 'citizen'),
      moodNegative: chaosMoodNegative_('citizen', outcome)
    });
  }

  // engine.41 Wire 1 (S499): a high-severity hit on a business or a neighborhood
  // is a public event — its own story seed (builder S275). Wire 1 seeded these
  // through applyStorySeeds' S.storySeeds, which Phase 10 no longer persists
  // (saveV3Seeds writes S.contractSeeds, built from ripples), so none of the 22
  // narrative-seeded hits C101–C108 ever reached Story_Seed_Deck. The authored
  // narrativeSeed is the gate, as Wire 1 specified: low-severity blips stay silent.
  if ((scope === 'business' || scope === 'neighborhood') && payload.narrativeSeed &&
      typeof recordRipple_ === 'function') {
    recordRipple_(ctx, {
      causeType: 'chaos-event',
      causeId: payload.eventId,
      causeDetail: payload.narrativeSeed + (again ? CHAOS_AGAIN_SUFFIX : ''),
      effectType: outcome.outcome,
      targetScope: scope,
      targetIds: scope === 'business' ? [target.bizId] : [],
      neighborhood: target.neighborhood || '',
      magnitude: Number(outcome.rippleMagnitude) > 0 ? Number(outcome.rippleMagnitude) : 0.05, // engine.395: the block party is texture (0.02)
      duration: 1,
      sourceEngine: 'chaosCarsEngine',
      chaosDesk: chaosDesk_(vehicle.name, scope),
      moodNegative: chaosMoodNegative_(scope, outcome)
    });
  }
}

function chaosLog1p_(x) {
  if (Math.abs(x) >= 0.0001) return Math.log(1 + x);
  var sum = 0;
  var term = x;
  for (var i = 1; i <= 8; i++) {
    sum += (i % 2 ? 1 : -1) * term / i;
    term *= x;
  }
  return sum;
}

function chaosBinomial_(rng, n, p, vehicle, hood) {
  var draw = rng(); // exactly one draw, including n=0 and p=0/1
  if (typeof n !== 'number' || !isFinite(n) || n < 0 || n !== Math.floor(n) ||
      typeof p !== 'number' || !isFinite(p) || p < 0 || p > 1) {
    throw new Error('chaos_cars: invalid binomial parameters for ' + vehicle + ' ' + hood);
  }
  if (!n || p === 0) return 0;
  if (p === 1) return n;
  var logP = Math.log(p);
  var logQ = chaosLog1p_(-p);
  var logMass = n * logQ;
  var cumulative = 0;
  for (var k = 0; k <= n; k++) {
    cumulative += Math.exp(logMass);
    if (draw < cumulative) return k;
    if (k < n) logMass += Math.log(n - k) - Math.log(k + 1) + logP - logQ;
  }
  if (cumulative < 1 - 1e-9) {
    throw new Error('chaos_cars: binomial cumulative incomplete for ' + vehicle + ' ' + hood);
  }
  return n;
}

function runChaosNamedPass_(ctx, rng, cycle, configs, friction) {
  var demand = ctx.summary.careJusticeDemand;
  if (!demand || !demand.hoods) throw new Error('chaos_cars: S.careJusticeDemand.hoods missing');
  var hoods = Object.keys(demand.hoods).sort();
  var residents = null;
  for (var v = 0; v < configs.length; v++) {
    var vehicle = configs[v];
    if (!vehicle.namedCallsField) continue;
    if (!residents) residents = careJusticeResidentIndex_(ctx);
    var calls = 0, expected = 0, named = 0, names = [];
    for (var h = 0; h < hoods.length; h++) {
      var hood = hoods[h];
      var record = demand.hoods[hood];
      var field = vehicle.namedCallsField;
      var n = record && record[field];
      if (typeof n !== 'number' || !isFinite(n) || n < 0 ||
          n !== Math.floor(n) || n > 9007199254740991) {
        throw new Error('chaos_cars: ' + vehicle.name + ' ' + hood + ' ' + field +
          ' must be a non-negative safe integer');
      }
      var share = record.trackedShare;
      if (typeof share !== 'number' || !isFinite(share) || share < 0) {
        throw new Error('chaos_cars: ' + hood + ' trackedShare must be finite and >= 0');
      }
      var dial = demand.exposureDial;
      if (typeof dial !== 'number' || !isFinite(dial) || dial < 0) {
        throw new Error('chaos_cars: careJusticeExposureDial must be finite and >= 0');
      }
      var p = share * dial;
      if (!isFinite(p) || p > 1) throw new Error('chaos_cars: ' + hood + ' named probability > 1');
      calls += n;
      expected += n * p;
      var k = chaosBinomial_(rng, n, p, vehicle.name, hood);
      named += k;
      var candidates = residents[hood] || [];
      if (k && !candidates.length) {
        throw new Error('chaos_cars: ' + vehicle.name + ' ' + hood + ' trackedShare resident mismatch');
      }
      for (var hit = 0; hit < k; hit++) {
        var target = chaosCitizenTargetAt_(ctx, pickFromArrayChaos_(rng, candidates));
        names.push(hood + ':' + target.popId);
        runChaosEvent_(ctx, rng, cycle, vehicle, 'citizen', target, friction, 'named ' + vehicle.name + ' ' + hood);
      }
    }
    Logger.log('careJusticeNamed C' + cycle + ' ' + vehicle.name + ' dial=' +
      demand.exposureDial + ' calls=' + calls + ' expected=' + expected +
      ' named=' + named + ' [' + names.join(' ') + ']');
  }
}

function runChaosCarsEngine_(ctx) {
  if (typeof ctx.rng !== 'function') {
    throw new Error('chaos_cars: ctx.rng required (deterministic runs — engine.md, no Math.random).');
  }
  validateAllChaosConfigs_(); // config-load-time no-death + scale + weight gate
  var rng = ctx.rng;
  var configs = loadChaosCarsConfig_();
  // S271 G-EC31: live engine sets ctx.summary.cycleId / ctx.config.cycleCount (set Phase1-AdvanceTime,
  // before Phase4-ChaosCars), NOT ctx.cycle — old read fell through to 0 on the live path. Match the
  // proven worldEventsEngine_ idiom; keep ctx.cycle last so the ctx.cycle-based test fixtures still pass.
  var cycle = (ctx.summary && (ctx.summary.absoluteCycle || ctx.summary.cycleId)) ||
    (ctx.config && ctx.config.cycleCount) || ctx.cycle || (ctx.summary && ctx.summary.cycle) || 0;

  if (!ctx.summary.chaosCarsEvents) ctx.summary.chaosCarsEvents = [];
  if (!ctx.summary.tier1ChaosEvents) ctx.summary.tier1ChaosEvents = [];
  if (!ctx.summary.careJusticeDemand) throw new Error('chaos_cars: S.careJusticeDemand missing');
  var friction = [];
  // engine.290 move 5: this Cycle's train hits (carried to the next Cycle's transit
  // by finalizeCycleState) and the train's picker weight from World_Config.
  ctx.summary.chaosTransit = { cycle: cycle, hits: [] };
  configs = chaosConfigsForCycle_(ctx, configs);

  var n = pickEventCount_(rng);
  for (var i = 0; i < n; i++) {
    var vehicle = pickVehicle_(rng, configs);
    var scope = pickFromArrayChaos_(rng, chaosLoopScopes_(vehicle));
    var target = pickTargetByScope_(rng, ctx, scope, vehicle);
    if (!target) { friction.push('event ' + i + ': empty target pool for scope ' + scope + ' (vehicle ' + vehicle.name + ')'); continue; }

    runChaosEvent_(ctx, rng, cycle, vehicle, scope, target, friction, i);
  }

  runChaosNamedPass_(ctx, rng, cycle, configs, friction);

  // ── engine.70 W-3 (S327): salient weather hits businesses ────────────────
  // A storm/flood cycle (applyWeatherModel PART 13, Phase 2) dents 1-3
  // businesses in the event's exposed hoods through the SAME fold the vehicles
  // use — a −1 Growth_Rate event each (engine.193 cut 3b: was a $8-20 revenue
  // cell). The draw count is unchanged (the magnitude draw is kept and unused)
  // so every later ctx.rng draw lands where it did. One business-scope ripple
  // per event carries the named businesses to the story surface.
  var wxEvts = (ctx.summary && ctx.summary.weatherEvents) || [];
  for (var wxi = 0; wxi < wxEvts.length; wxi++) {
    var wxEv = wxEvts[wxi];
    if (!wxEv.salient || (wxEv.type !== 'storm' && wxEv.type !== 'flood_conditions')) continue;
    var wxBiz = loadBusinessRows_(ctx);
    if (!wxBiz || !wxBiz.rows.length) break;
    var wxHoodSet = {};
    for (var wxh = 0; wxh < (wxEv.hoods || []).length; wxh++) wxHoodSet[wxEv.hoods[wxh]] = true;
    var wxCands = [];
    for (var wxr = 0; wxr < wxBiz.rows.length; wxr++) {
      var wxHood = wxBiz.iNb >= 0 ? wxBiz.rows[wxr][wxBiz.iNb] : '';
      if (wxHoodSet[wxHood]) wxCands.push(wxr);
    }
    if (!wxCands.length) continue;
    var wxHits = Math.min(wxCands.length, 1 + Math.floor(ctx.rng() * 3)); // 1-3
    var wxHitNames = [];
    for (var wxk = 0; wxk < wxHits; wxk++) {
      var wxPick = Math.floor(ctx.rng() * wxCands.length);
      var wxRowIdx = wxCands.splice(wxPick, 1)[0];
      var wxTarget = {
        rowIndex: wxRowIdx,
        sheetRow: wxRowIdx + 2,
        bizId: wxBiz.rows[wxRowIdx][wxBiz.iId],
        neighborhood: wxBiz.iNb >= 0 ? wxBiz.rows[wxRowIdx][wxBiz.iNb] : ''
      };
      ctx.rng(); // was the [-8,-20] revenue magnitude — kept so the draw sequence is unchanged
      accumulateBusinessEvent_(ctx, wxTarget.bizId, -1);
      wxHitNames.push(String(wxTarget.bizId));
    }
    if (wxHitNames.length && typeof recordRipple_ === 'function') {
      recordRipple_(ctx, {
        causeType: 'weather-event',
        causeId: wxEv.type === 'storm' ? 'storm-c' + cycle : 'flood-c' + cycle,
        causeDetail: (wxEv.type === 'storm' ? 'Storm' : 'Flood conditions') +
          ' cut into business along ' + (wxEv.hoods || []).join(', ') +
          ' — ' + wxHitNames.length + ' storefront(s) took the hit',
        effectType: wxEv.type === 'storm' ? 'storm-business' : 'flood-business',
        targetScope: 'business',
        targetIds: wxHitNames,
        neighborhood: (wxEv.hoods && wxEv.hoods[0]) || '',
        magnitude: 0.05,
        duration: 1,
        sourceEngine: 'chaosCarsEngine.weatherBusinessFold'
      });
    }
  }
  // ── end engine.70 W-3 business block ─────────────────────────────────────

  var bizHit = 0;
  for (var bk in (ctx.summary.chaosBusinessFold || {})) if (ctx.summary.chaosBusinessFold.hasOwnProperty(bk)) bizHit++;

  var ship = runChaosShip_(ctx, rng, cycle, configs);

  // T6.4 — friction log (ADR-0003). Empty file = clean run.
  writeChaosFrictionLog_(ctx, cycle, friction);

  Logger.log('runChaosCarsEngine_: ' + ctx.summary.chaosCarsEvents.length + ' events | ' +
    ctx.summary.tier1ChaosEvents.length + ' tier-1 | ' + bizHit + ' businesses hit | ship ' +
    (ship ? ship.outcome + ' ' + ship.phase + ' x' + ship.factor : 'none') + ' | ' +
    friction.length + ' friction');
  return {
    events: ctx.summary.chaosCarsEvents.length,
    tier1: ctx.summary.tier1ChaosEvents.length,
    businessesHit: bizHit,
    ship: ship,
    friction: friction.length
  };
}

// ── engine.193 cut 3b: the ship (episodic, port scope) ─────────────────────
// One episode at a time, carried in previousCycleState.chaosShip. Each Cycle this draws
// exactly two ctx.rng values (the start roll and the outcome pick) whether or not an
// episode is running, so the ship never shifts later draws by its own state.
// Strength by week t of an episode `weeks` long: one-week episode 1; otherwise start
// (t=0) 0.5, peak 1, end (t=weeks-1) 0.5; t=weeks is the aftermath — factor 0, which
// releases every point applyBusinessDynamics_ applied — then the slot is free again.
var CHAOS_SHIP_DEFAULT_CHANCE = 0.18; // ~1 episode per 5-6 quiet weeks (builder: 1 per 4-8)

function chaosShipFactor_(t, weeks) {
  if (t < 0 || t >= weeks) return 0;
  if (weeks === 1) return 1;
  return (t === 0 || t === weeks - 1) ? 0.5 : 1;
}

function runChaosShip_(ctx, rng, cycle, configs) {
  var S = ctx.summary;
  var rollStart = rng();
  var rollPick = rng();
  var vehicle = null;
  for (var v = 0; v < configs.length; v++) if (configs[v].scopes.indexOf('port') >= 0) { vehicle = configs[v]; break; }
  if (!vehicle) { S.chaosShip = null; return null; }

  var prev = (S.previousCycleState && S.previousCycleState.chaosShip) || null;
  var ep = null;
  if (prev && prev.phase !== 'aftermath' && Number(prev.startCycle) > 0) {
    var t = cycle - Number(prev.startCycle);
    var weeks = Number(prev.weeks) || 1;
    ep = {
      eventId: prev.eventId, outcome: prev.outcome, startCycle: Number(prev.startCycle),
      weeks: weeks, peakPp: Number(prev.peakPp) || 0,
      factor: chaosShipFactor_(t, weeks),
      phase: t >= weeks ? 'aftermath' : (t === weeks - 1 && weeks > 1 ? 'end' : (t === 0 ? 'start' : 'peak'))
    };
    if (ep.phase === 'aftermath') chaosShipWorldEvent_(ctx, cycle, ep, vehicle, false);
    S.chaosShip = ep;
    return ep;
  }

  var chance = Number(ctx.config && ctx.config.chaosShipChancePerCycle);
  if (!isFinite(chance) || chance < 0) chance = CHAOS_SHIP_DEFAULT_CHANCE;
  if (rollStart >= chance) { S.chaosShip = null; return null; }

  var pool = vehicle.textureOutcomes, total = 0, acc = 0, oc = pool[pool.length - 1];
  for (var i = 0; i < pool.length; i++) total += Number(pool[i].weight) || 0;
  for (var j = 0; j < pool.length; j++) {
    acc += Number(pool[j].weight) || 0;
    if (rollPick * total < acc) { oc = pool[j]; break; }
  }
  validateOutcome(oc.outcome);
  var w = Math.max(1, Math.round(Number(oc.weeks) || 1));
  ep = {
    eventId: 'ship-c' + cycle, outcome: oc.outcome, startCycle: cycle, weeks: w,
    peakPp: Number(oc.peakPp) || 0, factor: chaosShipFactor_(0, w), phase: 'start', narrativeSeed: oc.narrativeSeed || ''
  };
  S.chaosShip = ep;

  var payload = {
    cycleId: cycle, eventId: ep.eventId, vehicleType: vehicle.name, targetScope: 'port',
    targetId: 'Port of Oakland', targetTier: null, diceOutcome: oc.outcome,
    primaryMetric: 'Growth_Rate', metricMagnitude: ep.peakPp,
    consequenceFloorFired: false, narrativeSeed: oc.narrativeSeed || '', coverageContribution: false
  };
  if (typeof writeChaosCarsRow_ === 'function') writeChaosCarsRow_(ctx, payload);
  S.chaosCarsEvents.push(payload);
  chaosShipWorldEvent_(ctx, cycle, ep, vehicle, true, rng);
  return ep;
}

// The ship is the BUSINESS desk's story at both ends: the week it arrives and the week it
// lets go (engine.190 pattern — a closure is a BUSINESS world event).
function chaosShipWorldEvent_(ctx, cycle, ep, vehicle, starting, rng) {
  var S = ctx.summary;
  S.worldEvents = S.worldEvents || [];
  var readable = ep.outcome.replace(/_/g, ' ');
  var down = ep.peakPp < 0;
  var desc = starting
    ? 'Port of Oakland: ' + readable + ' — ' + (down ? 'the waterfront, the shops and the builders who run on its cargo take the hit' : 'the waterfront and the businesses that run on its cargo pick up') + (ep.weeks > 1 ? ', expected to run ' + ep.weeks + ' weeks' : '')
    : 'Port of Oakland: the ' + readable + ' is over — ' + (down ? 'the berths are filling again, and the businesses that waited it out take stock' : 'the rush settles back to an ordinary week at the terminals');
  S.worldEvents.push({
    cycle: cycle, domain: 'BUSINESS', subdomain: 'port-' + (starting ? 'episode' : 'aftermath'),
    neighborhood: 'Jack London',
    severity: (starting && ep.peakPp <= -7) ? 'high' : 'medium',
    description: desc, impactScore: Math.min(40, Math.round(Math.abs(ep.peakPp) * 2.5)),
    source: 'ENGINE', timestamp: ctx.now, vehicle: vehicle.name, shipEventId: ep.eventId
  });
  // engine.395 Task 3b (builder 2026-12-10: "The ship in port"): a business lead at both ends of the episode —
  // the arrival in the line library's scene (else its authored line), the leaving in the world event's own words.
  if (typeof recordRipple_ === 'function') {
    var shipLine = !starting ? desc
      : (typeof rng === 'function') ? chaosEclPick_(ctx, rng, 'chaosScene', vehicle.name, ep.outcome, ep.narrativeSeed || desc)
      : (ep.narrativeSeed || desc); // agy diff F3: the caller's rng
    recordRipple_(ctx, {
      causeType: 'chaos-event', causeId: ep.eventId + (starting ? '' : '-end'), causeDetail: shipLine,
      effectType: ep.outcome, targetScope: 'port', targetIds: ['Port of Oakland'], neighborhood: 'Jack London',
      magnitude: 0.05, duration: 1, sourceEngine: 'chaosCarsEngine',
      chaosDesk: 'business', moodNegative: !!(starting && ep.peakPp < 0)
    });
  }
}

// Human-facing event text for col O / LifeHistory_Log / desk packets.
function chaosEventText_(vehicle, outcome, target, scope) {
  var readable = outcome.outcome.replace(/_/g, ' ');
  if (scope === 'neighborhood') return vehicle.displayName + ': ' + readable + ' in ' + target.neighborhood + '.';
  if (scope === 'business') return vehicle.displayName + ': ' + readable + '.';
  return vehicle.displayName + ': ' + readable + '.';
}

// T6.4 — friction log writer. In Apps Script there is no filesystem; the log accumulates
// onto ctx.summary.chaosFriction for a downstream Node consumer to persist (ADR-0003 path
// output/skill_friction/chaos_cars_engine_c{XX}.md). Empty array = clean run.
function writeChaosFrictionLog_(ctx, cycle, friction) {
  ctx.summary.chaosFriction = { cycle: cycle, entries: friction || [] };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    chaosShipWorldEvent_: chaosShipWorldEvent_, readChaosNeighborhoodStore_: readChaosNeighborhoodStore_, writeChaosNeighborhoodStore_: writeChaosNeighborhoodStore_,
    chaosDesk_: chaosDesk_, chaosMoodNegative_: chaosMoodNegative_, chaosEclPick_: chaosEclPick_, chaosHitAgain_: chaosHitAgain_, // engine.395
    CHAOS_MIN_EVENTS: CHAOS_MIN_EVENTS,
    CHAOS_MAX_EVENTS: CHAOS_MAX_EVENTS,
    pickEventCount_: pickEventCount_,
    pickVehicle_: pickVehicle_,
    chaosLoopScopes_: chaosLoopScopes_,
    chaosLoopWeight_: chaosLoopWeight_,
    chaosBinomial_: chaosBinomial_,
    runChaosNamedPass_: runChaosNamedPass_,
    runChaosEvent_: runChaosEvent_,
    rollOutcome_: rollOutcome_,
    sampleMagnitude_: sampleMagnitude_,
    impactsForScope_: impactsForScope_,
    weightedPickChaos_: weightedPickChaos_,
    pickFromArrayChaos_: pickFromArrayChaos_,
    chaosEventId_: chaosEventId_,
    resolveChaosNeighborhoodFold_: resolveChaosNeighborhoodFold_,
    accumulateBusinessEvent_: accumulateBusinessEvent_,
    runChaosShip_: runChaosShip_,
    chaosConfigsForCycle_: chaosConfigsForCycle_,
    chaosTransitServedHoods_: chaosTransitServedHoods_,
    chaosShipFactor_: chaosShipFactor_,
    writeCitizenEvent_: writeCitizenEvent_,
    chaosTicketFine_: chaosTicketFine_, CHAOS_TICKET_OUTCOMES: CHAOS_TICKET_OUTCOMES,
    pickTargetByScope_: pickTargetByScope_,
    pickCareJusticeTarget_: pickCareJusticeTarget_,
    runChaosCarsEngine_: runChaosCarsEngine_
  };
}
