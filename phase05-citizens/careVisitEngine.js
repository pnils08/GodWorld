/**
 * engine.404 — small visits to care (ruled 2026-12-12).
 *
 * The city has a weekly count of people treated for something small and sent home the same week
 * (Phase 4 care demand: residents × careVisitPerResident, per hood). This pass draws which of the
 * people followed by name are among them — the named ambulance's shape: per hood
 * Binomial(visits, trackedShare × careJusticeExposureDial) — and writes each one line on their page
 * and one row on their log. The ambulance's small calls of the Cycle (S.careVisitSources) are visits
 * too; their chaos row is their record and this pass only counts them. engine.398: a violent crime's
 * victim, seen at a clinic, comes in the same way (source 'crime-victim'); each source is counted apart.
 *
 * A visit is NOT a stay. This file writes no Status, HealthCause, StatusStartCycle, receipt,
 * S.hospitalEvents entry, Hospital_Ledger row, story hook, ripple, Chaos_Cars row or chaos exposure.
 *
 * Runs last in Phase 5, so Phases 1-5 draw exactly as they did. With no modelled visit in the city
 * (dial 0) it takes no draw at all. Words: a kind with no approved line (no Event_Content_Ledger
 * pool `careVisit.<key>` and no `line` in the config) is never drawn; with no worded kind there is
 * no walk-in draw. Apps Script globals; Node-exported for the suite.
 */

var CARE_VISIT_TAG = 'Care-Visit';
var CARE_VISIT_CARE_STATES = ['hospitalized', 'critical', 'recovering', 'injured', 'serious-condition'];

/** Followed residents who can be "seen and sent home" now: the resident index minus anyone in care. */
function careVisitEligibleIndex_(ctx) {
  if (!ctx.ledger || !ctx.ledger.headers || !ctx.ledger.rows) throw new Error('careVisit: ctx.ledger missing');
  var headers = ctx.ledger.headers;
  var iHood = headers.indexOf('Neighborhood');
  var iStatus = headers.indexOf('Status');
  var iPop = headers.indexOf('POPID');
  if (iHood < 0 || iStatus < 0 || iPop < 0) throw new Error('careVisit: Simulation_Ledger needs POPID, Neighborhood and Status');
  var index = {};
  for (var i = 0; i < ctx.ledger.rows.length; i++) {
    var row = ctx.ledger.rows[i];
    var status = String(row[iStatus] || '').trim().toLowerCase();
    if (status === 'deceased' || status === 'inactive' || status === 'traded' || status === 'pending' || status === 'detained') continue;
    if (CARE_VISIT_CARE_STATES.indexOf(status) >= 0) continue;
    if (!String(row[iPop] || '').trim()) continue;
    var hood = String(row[iHood] || '').trim();
    if (!index[hood]) index[hood] = [];
    index[hood].push(i);
  }
  return index;
}

/** The kinds that have approved words this Cycle: a line-library pool, or a line in the config. */
function careVisitWordedKinds_(S) {
  var out = [];
  for (var i = 0; i < CARE_VISIT_KINDS.length; i++) {
    var kind = CARE_VISIT_KINDS[i];
    // agy diff F1: a pool counts only when the urn that draws from it is there too
    var pooled = typeof eclPoolLines_ === 'function' && typeof eclUrnPick_ === 'function' &&
      eclPoolLines_(S, 'careVisit.' + kind.key).length > 0;
    if (pooled || (kind.line && String(kind.line).trim())) out.push(kind);
  }
  return out;
}

/** The person's own words for one visit: the pool's urn (one draw), else the config's line (no draw). */
function careVisitLine_(ctx, rng, kind) {
  var S = ctx.summary;
  if (typeof eclUrnPick_ === 'function' && typeof eclPoolLines_ === 'function' &&
      eclPoolLines_(S, 'careVisit.' + kind.key).length) {
    S.careVisitEclDraws = S.careVisitEclDraws || {};
    return eclUrnPick_(rng, S, 'careVisit', kind.key, '', S.careVisitEclDraws, [], 'hardcoded.careVisit.' + kind.key);
  }
  var fallback = kind.line == null ? '' : String(kind.line).trim();
  if (!fallback) throw new Error('careVisit: kind ' + kind.key + ' has no approved words to draw from');
  return fallback;
}

function runCareVisitPass_(ctx) {
  var S = ctx && ctx.summary;
  if (!S) throw new Error('careVisit: ctx.summary missing');
  delete S.careVisits;
  delete S.careVisitResult;
  if (typeof ctx.rng !== 'function') throw new Error('careVisit: ctx.rng required');
  var rng = ctx.rng;
  var demand = S.careJusticeDemand;
  if (!demand || !demand.hoods || !demand.city) throw new Error('careVisit: S.careJusticeDemand missing');
  var cycle = (S.absoluteCycle || S.cycleId) || (ctx.config && ctx.config.cycleCount) || ctx.cycle || S.cycle || 0;
  var hoods = Object.keys(demand.hoods).sort();
  var cityModelled = demand.city.careVisits;
  if (typeof cityModelled !== 'number' || !isFinite(cityModelled) || cityModelled < 0 || cityModelled !== Math.floor(cityModelled)) {
    throw new Error('careVisit: S.careJusticeDemand.city.careVisits must be a non-negative whole number');
  }
  var dial = demand.exposureDial;
  if (typeof dial !== 'number' || !isFinite(dial) || dial < 0) {
    throw new Error('careVisit: careJusticeExposureDial must be finite and >= 0');
  }

  var visits = [];
  var byHood = {};
  var seen = {};
  var dropped = [];
  for (var b = 0; b < hoods.length; b++) {
    var modelled = demand.hoods[hoods[b]].careVisits;
    if (typeof modelled !== 'number' || !isFinite(modelled) || modelled < 0 || modelled !== Math.floor(modelled)) {
      throw new Error('careVisit: ' + hoods[b] + ' careVisits must be a non-negative whole number');
    }
    byHood[hoods[b]] = { modelled: modelled, tracked: 0 };
  }

  // 1. The visits other passes already wrote this Cycle — the ambulance's small calls, and (engine.398) a
  // violent crime's victim seen at a clinic. Counted, never drawn, never written again. Each keeps its own
  // source (an entry with none is the ambulance's, as every entry was before engine.398).
  var sources = S.careVisitSources || [];
  var fromAmbulance = 0;
  var bySource = {};
  for (var a = 0; a < sources.length; a++) {
    var src = sources[a] || {};
    var srcPop = String(src.popId || '').trim();
    var srcHood = String(src.hood || '').trim();
    var srcName = String(src.source || '').trim() || 'ambulance';
    if (!srcPop || seen[srcPop]) { dropped.push(srcName + ':' + (srcPop || '?') + ':repeat'); continue; }
    if (!byHood.hasOwnProperty(srcHood)) { dropped.push(srcName + ':' + srcPop + ':hood-not-on-table'); continue; }
    seen[srcPop] = true;
    byHood[srcHood].tracked++;
    bySource[srcName] = (bySource[srcName] || 0) + 1;
    if (srcName === 'ambulance') fromAmbulance++;
    visits.push({ popId: srcPop, name: String(src.name || ''), hood: srcHood, kind: '', kindLabel: '',
      place: '', placeName: '', source: srcName });
  }

  // 2. Walk-in visits: drawn only when the city has a modelled visit and a kind has approved words.
  var expected = 0, named = 0, names = [];
  var kinds = cityModelled > 0 ? careVisitWordedKinds_(S) : [];
  var drew = false;
  if (cityModelled > 0 && !kinds.length) {
    Logger.log('careVisit C' + cycle + ': no kind has approved words (no careVisit.<key> pool, no config line) — the city count stands, no followed resident is drawn');
  }
  if (cityModelled > 0 && kinds.length) {
    drew = true;
    var index = careVisitEligibleIndex_(ctx);
    var biz = typeof loadBusinessRows_ === 'function' ? loadBusinessRows_(ctx) : null;
    var header = ctx.ledger.headers;
    var rows = ctx.ledger.rows;
    var iPop = header.indexOf('POPID'), iFirst = header.indexOf('First'), iLast = header.indexOf('Last');
    var iLife = header.indexOf('LifeHistory'), iLastU = header.indexOf('LastUpdated');
    var iBY = header.indexOf('BirthYear'), iRT = header.indexOf('RoleType'), iStatus = header.indexOf('Status');
    var iStage = header.indexOf('CareerStage');
    if (iLife < 0) throw new Error('careVisit: Simulation_Ledger.LifeHistory missing');
    var season = String(S.season || '').toLowerCase();
    var simYear = typeof simYearOf_ === 'function' ? simYearOf_(ctx) : 0;
    for (var h = 0; h < hoods.length; h++) {
      var hood = hoods[h];
      var record = demand.hoods[hood];
      var share = record.trackedShare;
      if (typeof share !== 'number' || !isFinite(share) || share < 0) {
        throw new Error('careVisit: ' + hood + ' trackedShare must be finite and >= 0');
      }
      var p = share * dial;
      if (!isFinite(p) || p > 1) throw new Error('careVisit: ' + hood + ' named probability > 1');
      var n = byHood[hood].modelled;
      expected += n * p;
      var k = chaosBinomial_(rng, n, p, 'care_visit', hood);
      var candidates = index[hood] || [];
      for (var hit = 0; hit < k; hit++) {
        // The shares were set in Phase 4; someone can have died or been admitted since. A hood with
        // nobody left to draw drops the visit — it stays in the city count as an unnamed resident's.
        if (!candidates.length) { dropped.push(hood + ':no-eligible-resident'); continue; }
        var r = pickFromArrayChaos_(rng, candidates);
        var row = rows[r];
        var popId = String(row[iPop] || '').trim();
        if (seen[popId]) { dropped.push(hood + ':' + popId + ':repeat'); continue; }
        var lifeState = null;
        if (typeof deriveLifeState_ === 'function' && simYear > 0) {
          lifeState = deriveLifeState_({
            birthYear: iBY >= 0 ? row[iBY] : 0, simYear: simYear,
            status: iStatus >= 0 ? row[iStatus] : '',
            occupation: iRT >= 0 ? row[iRT] : '', roleType: iRT >= 0 ? row[iRT] : '',
            careerStage: iStage >= 0 ? row[iStage] : ''
          });
        }
        var kind = careVisitKindFor_(rng, kinds, season, lifeState);
        if (!kind) { dropped.push(hood + ':' + popId + ':no-kind-for-them'); continue; }
        var place = careVisitPlaceFor_(biz, hood);
        if (place.fellBack || place.missing) {
          Logger.log('careVisit C' + cycle + ' ' + hood + ': ' + (place.missing ? 'the hospital is not on Business_Ledger' :
            'the listed place is not on Business_Ledger — seen at the hospital'));
        }
        var text = careVisitLine_(ctx, rng, kind);
        var stamp = inWorldStamp_(ctx);
        var line = stamp + ' — [' + CARE_VISIT_TAG + '] ' + text;
        var existing = row[iLife] ? row[iLife].toString() : '';
        row[iLife] = existing ? existing + '\n' + line : line;
        if (iLastU >= 0) row[iLastU] = stamp;
        rows[r] = row;
        ctx.ledger.dirty = true;
        var name = ((iFirst >= 0 ? row[iFirst] : '') + ' ' + (iLast >= 0 ? row[iLast] : '')).toString().trim();
        queueAppendIntent_(ctx, 'LifeHistory_Log',
          // the two right-edge cells (engine.356 cut A5): PlaceId = where they were seen; no second person
          [stamp, popId, name, CARE_VISIT_TAG + '|care_visit|kind:' + kind.key + '|place:' + place.bizId, text, hood, cycle, place.bizId, ''],
          'care visit', 'citizens');
        seen[popId] = true;
        byHood[hood].tracked++;
        named++;
        names.push(hood + ':' + popId + ':' + kind.key);
        visits.push({ popId: popId, name: name, hood: hood, kind: kind.key, kindLabel: kind.label,
          place: place.bizId, placeName: place.name, source: 'walk-in' });
      }
    }
  }

  S.careVisits = visits;
  // `ambulance` is the ambulance's calls only; bySource counts every source that brought a visit in.
  S.careVisitResult = { status: 'ok', cycle: cycle, modelled: cityModelled, expected: expected,
    named: named, ambulance: fromAmbulance, bySource: bySource, drew: drew, dropped: dropped, byHood: byHood };
  var otherSources = '';
  var sourceNames = Object.keys(bySource).sort();
  for (var sn = 0; sn < sourceNames.length; sn++) {
    if (sourceNames[sn] !== 'ambulance') otherSources += ' ' + sourceNames[sn] + '=' + bySource[sourceNames[sn]];
  }
  Logger.log('careVisitNamed C' + cycle + ' dial=' + dial + ' visits=' + cityModelled + ' expected=' + expected +
    ' named=' + named + ' ambulance=' + fromAmbulance + otherSources + ' dropped=' + dropped.length +
    (dropped.length ? ' (' + dropped.join(', ') + ')' : '') + ' [' + names.join(' ') + ']');
  return S.careVisitResult;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CARE_VISIT_TAG: CARE_VISIT_TAG,
    careVisitEligibleIndex_: careVisitEligibleIndex_,
    careVisitWordedKinds_: careVisitWordedKinds_,
    careVisitLine_: careVisitLine_,
    runCareVisitPass_: runCareVisitPass_
  };
}
