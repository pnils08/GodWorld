/**
 * civic.55 Task 3 — the Mayor's visits (ruled 2026-12-17: games, community events, schools, top businesses;
 * her presence a brief, capped lift). Plan: docs/plans/2026-12-16-mayor-acts-in-the-game.md §Plan 3b.
 *
 * Phase7-MayorVisits, right after Phase7-CityEvents, both entry points. Each week she makes
 * mayorVisitsPerCycle visits, each to something that happened this week: a home game (S.sportsWeek h > 0, at
 * the engine's venue), a city event (S.cityEventDetails) or faith service (S.faithEvents.events) at its hood,
 * a school (Business_Ledger education rows), or one of the top mayorVisitTopBiz businesses by revenue (her
 * own employer, BIZ-00017, left out). A kind with no venue this week, or no approved words (Event_Content_Ledger
 * pools mayorVisit.<kind>.mayor and mayorVisit.<kind>.met), is not drawn.
 *
 * A visit writes her line and the met citizen's line (page + LifeHistory_Log, PlaceId / WithPopId), makes or
 * steps their bond, and lifts: game / community the hood pulse this week (kind MayorVisit); school the hood's
 * school drift the next Cycle at full and the one after at half; business its event term the next Cycle. The
 * school and business readers run before Phase 7, so those two ride previousCycleState.mayorVisitCarry.
 *
 * Never named: anyone in care or custody, a minor, her. Her own row in care or custody: no visits.
 * mayorVisitsOn 0: no draw, no write. Its own stream ctx.rngFor('mayor-visits:C<cycle>'): no other pass moves.
 * Apps Script globals; Node-exported for the suite.
 */

var MAYOR_VISIT_TAG = 'Mayor-Visit';
var MAYOR_VISIT_KINDS = ['game', 'community', 'school', 'business'];
var MAYOR_VISIT_OWN_EMPLOYER = 'BIZ-00017';
var MAYOR_VISIT_UNNAMED = ['deceased', 'inactive', 'traded', 'pending', 'detained', 'hospitalized', 'critical',
  'recovering', 'injured', 'serious-condition'];
var MAYOR_VISIT_RANGES = {
  mayorVisitsOn: [0, 1], mayorVisitsPerCycle: [0, 7], mayorVisitTopBiz: [1, 50], mayorVisitSchoolLift: [0, 0.5],
  mayorVisitBizPp: [0, 2], mayorVisitBondStep: [0, 5], mayorVisitBondStart: [1, 10]
};

/** The dials, each read by name; missing or out of range throws (ADR-0015). */
function mayorVisitConfig_(ctx) {
  var cfg = (ctx && ctx.config) || {};
  var out = {};
  for (var k in MAYOR_VISIT_RANGES) {
    if (!MAYOR_VISIT_RANGES.hasOwnProperty(k)) continue;
    var raw = cfg[k];
    var n = (raw === undefined || raw === null || String(raw).trim() === '' || typeof raw === 'boolean') ? NaN : Number(raw);
    if (!isFinite(n) || n < MAYOR_VISIT_RANGES[k][0] || n > MAYOR_VISIT_RANGES[k][1]) {
      throw new Error('civic.55 visits: World_Config ' + k + ' missing or out of range (' + raw + ') — ensureCivic55VisitConfig_ did not run');
    }
    out[k] = n;
  }
  if (out.mayorVisitsOn !== 0 && out.mayorVisitsOn !== 1) throw new Error('civic.55 visits: mayorVisitsOn must be 0 or 1');
  out.mayorVisitsPerCycle = Math.floor(out.mayorVisitsPerCycle);
  out.mayorVisitTopBiz = Math.floor(out.mayorVisitTopBiz);
  return out;
}

/** The lift last week's visits left for this fire, from previousCycleState (exactly one Cycle old). Memoized on S. */
function mayorVisitLift_(ctx) {
  var S = ctx.summary;
  if (S.mayorVisitLift) return S.mayorVisitLift;
  // agy F4: switched off, no carried lift lands either — off is today's engine exactly
  if (Number(ctx.config && ctx.config.mayorVisitsOn) !== 1) { S.mayorVisitLift = { school: {}, biz: {}, tail: {} }; return S.mayorVisitLift; }
  var cycle = Number(S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || 0);
  var prev = S.previousCycleState || {};
  var carry = (Number(prev.cycle) === cycle - 1 && prev.mayorVisitCarry && typeof prev.mayorVisitCarry === 'object') ? prev.mayorVisitCarry : {};
  var school = {}, biz = {}, tail = {}, h;
  var full = carry.school || {}, half = carry.tail || {};
  for (h in full) if (full.hasOwnProperty(h) && Number(full[h]) > 0) { school[h] = (school[h] || 0) + Number(full[h]); tail[h] = Number(full[h]) / 2; }
  for (h in half) if (half.hasOwnProperty(h) && Number(half[h]) > 0) school[h] = (school[h] || 0) + Number(half[h]);
  var b = carry.biz || {};
  for (var id in b) if (b.hasOwnProperty(id) && Number(b[id]) > 0) biz[id] = Number(b[id]);
  S.mayorVisitLift = { school: school, biz: biz, tail: tail };
  return S.mayorVisitLift;
}

/** What rides to the next fire: this week's school and business visits, and the half of last week's school lift. */
function mayorVisitCarryOut_(ctx) {
  var S = ctx.summary || {};
  var lift = S.mayorVisitLift || { tail: {} };
  var out = S.mayorVisitCarryOut || { school: {}, biz: {} };
  var any = false, k;
  for (k in out.school) if (out.school.hasOwnProperty(k)) any = true;
  for (k in out.biz) if (out.biz.hasOwnProperty(k)) any = true;
  for (k in lift.tail) if (lift.tail.hasOwnProperty(k)) any = true;
  return any ? { school: out.school, biz: out.biz, tail: lift.tail || {} } : null;
}

/** agy F3: a place as the engine simulates it — a child area folds to its parent; City-wide or unknown is ''. */
function mayorVisitHood_(ctx, name) {
  var n = String(name == null ? '' : name).trim();
  if (!n) return '';
  if (typeof resolveHoodOrChild_ === 'function') return resolveHoodOrChild_(ctx, n) || '';
  return /^city-?wide$/i.test(n) ? '' : n;
}

function mayorVisitWorded_(S, kind) {
  return typeof eclPoolLines_ === 'function' && typeof eclUrnPick_ === 'function' &&
    eclPoolLines_(S, 'mayorVisit.' + kind + '.mayor').length > 0 && eclPoolLines_(S, 'mayorVisit.' + kind + '.met').length > 0;
}

/** This week's venues per kind: [{key, label, hood, placeId, team?, bizId?, citywide?}]. */
function mayorVisitVenues_(ctx, cfg) {
  var S = ctx.summary;
  var out = { game: [], community: [], school: [], business: [] };
  var weeks = S.sportsWeek || {};
  var opened = S.baylightOpenings || {};
  for (var t in weeks) {
    if (!weeks.hasOwnProperty(t) || !weeks[t] || !(Number(weeks[t].h) > 0)) continue;
    if (t !== "A's" && t !== 'Oaks') continue;
    var venue = opened[t] !== undefined ? BAYLIGHT_ZONE_ : LEGACY_SPORTS_ZONES_[0];
    out.game.push({ key: 'game:' + t, label: t + ' home game', hood: venue, placeId: venue, team: t });
  }
  var ev = S.cityEventDetails || [];
  for (var e = 0; e < ev.length; e++) {
    var eh = mayorVisitHood_(ctx, ev[e] && ev[e].neighborhood);
    if (eh) out.community.push({ key: 'event:' + e, label: String(ev[e].name || ''), hood: eh, placeId: eh });
  }
  var fe = (S.faithEvents && S.faithEvents.events) || [];
  for (var f = 0; f < fe.length; f++) {
    var fh = mayorVisitHood_(ctx, fe[f] && fe[f].neighborhood);
    if (fh) out.community.push({ key: 'faith:' + f, label: String(fe[f].organization || ''), hood: fh, placeId: fh });
  }
  var biz = typeof loadBusinessRows_ === 'function' ? loadBusinessRows_(ctx) : null;
  if (biz && biz.iId >= 0) {
    var ranked = [];
    var iName = -1;
    for (var hn = 0; hn < biz.header.length; hn++) if (String(biz.header[hn]).trim() === 'Name') iName = hn;
    for (var r = 0; r < biz.rows.length; r++) {
      var row = biz.rows[r];
      var id = String(row[biz.iId] || '').trim();
      if (!id) continue;
      if (S.bizOpenIds && !S.bizOpenIds[id]) continue;   // agy F2: a closed or winding-down business is not visited (the generator's rule)
      var name = iName >= 0 ? String(row[iName] || '') : '';
      var sector = biz.iSector >= 0 ? String(row[biz.iSector] || '') : '';
      var hood = biz.iNb >= 0 ? mayorVisitHood_(ctx, row[biz.iNb]) : '';
      if (/school|education|preschool|college/i.test(sector)) {   // the row's own sector says it is a school
        out.school.push({ key: 'school:' + id, label: name, hood: hood, placeId: id, bizId: id, citywide: !hood });
        continue;   // a school is visited as a school, never also as a top business
      }
      var rawRev = biz.iRevenue >= 0 ? row[biz.iRevenue] : '';
      var rev = Number(String(rawRev == null ? '' : rawRev).replace(/[$,\s]/g, ''));
      if (id !== MAYOR_VISIT_OWN_EMPLOYER && String(rawRev).trim() !== '' && isFinite(rev) && rev > 0) ranked.push({ id: id, rev: rev, name: name, hood: hood });
    }
    ranked.sort(function(a, b) { return b.rev - a.rev || (a.id < b.id ? -1 : 1); });
    for (var q = 0; q < ranked.length && q < cfg.mayorVisitTopBiz; q++) {
      out.business.push({ key: 'biz:' + ranked[q].id, label: ranked[q].name, hood: ranked[q].hood, placeId: ranked[q].id, bizId: ranked[q].id });
    }
  }
  return out;
}

function mayorVisitPopIdFromOffice_(ctx) {
  var vals = null;
  if (ctx.cache && typeof ctx.cache.getData === 'function') {
    var cd = ctx.cache.getData('Civic_Office_Ledger');
    vals = cd && cd.values ? cd.values : null;
  }
  if (!Array.isArray(vals)) {
    var sh = ctx.ss ? ctx.ss.getSheetByName('Civic_Office_Ledger') : null;
    vals = sh ? sh.getDataRange().getValues() : [];
  }
  if (!vals.length) return '';
  var hd = vals[0], iO = hd.indexOf('OfficeId'), iP = hd.indexOf('PopId');
  if (iO < 0 || iP < 0) return '';
  for (var i = 1; i < vals.length; i++) if (String(vals[i][iO] || '').trim() === 'MAYOR-01') return String(vals[i][iP] || '').trim();
  return '';
}

function runMayorVisits_(ctx) {
  var S = ctx && ctx.summary;
  if (!S) throw new Error('civic.55 visits: ctx.summary missing');
  delete S.mayorVisits;
  delete S.mayorVisitCarryOut;
  var cfg = mayorVisitConfig_(ctx);
  var cycle = Number(S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || 0);
  if (cfg.mayorVisitsOn !== 1 || cfg.mayorVisitsPerCycle < 1) { S.mayorVisitResult = { status: 'off', cycle: cycle }; return S.mayorVisitResult; }
  if (!ctx.ledger || !ctx.ledger.headers || !ctx.ledger.rows) throw new Error('civic.55 visits: ctx.ledger missing');
  if (typeof ctx.rngFor !== 'function') throw new Error('civic.55 visits: ctx.rngFor required');
  var rng = ctx.rngFor('mayor-visits:C' + cycle);
  var H = ctx.ledger.headers, rows = ctx.ledger.rows;
  var col = function(n) { return H.indexOf(n); };
  var iPop = col('POPID'), iFirst = col('First'), iLast = col('Last'), iHood = col('Neighborhood'), iStatus = col('Status');
  var iLife = col('LifeHistory'), iLastU = col('LastUpdated'), iBY = col('BirthYear'), iEmp = col('EmployerBizId');
  var iDial = col('DialState'), iClock = col('ClockMode'), iRole = col('RoleType');
  if (iPop < 0 || iLife < 0 || iHood < 0 || iStatus < 0) throw new Error('civic.55 visits: Simulation_Ledger needs POPID, LifeHistory, Neighborhood, Status');
  var simYear = typeof simYearOf_ === 'function' ? simYearOf_(ctx) : 0;

  var herId = mayorVisitPopIdFromOffice_(ctx);
  var herIdx = -1;
  for (var x = 0; x < rows.length && herIdx < 0; x++) if (String(rows[x][iPop] || '').trim() === herId && herId) herIdx = x;
  if (herIdx < 0) { S.mayorVisitResult = { status: 'no-mayor-row', cycle: cycle, popId: herId }; Logger.log('mayorVisits C' + cycle + ': MAYOR-01 has no ledger row (' + herId + ') — no visits'); return S.mayorVisitResult; }
  var herStatus = String(rows[herIdx][iStatus] || '').trim().toLowerCase();
  if (MAYOR_VISIT_UNNAMED.indexOf(herStatus) >= 0) { S.mayorVisitResult = { status: 'mayor-unavailable', cycle: cycle, mayorStatus: herStatus }; Logger.log('mayorVisits C' + cycle + ': the Mayor is ' + herStatus + ' — no visits'); return S.mayorVisitResult; }

  var nameable = function(r) {
    if (r === herIdx) return false;
    var row = rows[r];
    if (!String(row[iPop] || '').trim()) return false;
    if (MAYOR_VISIT_UNNAMED.indexOf(String(row[iStatus] || '').trim().toLowerCase()) >= 0) return false;
    var by = iBY >= 0 ? Number(row[iBY]) : 0;
    if (simYear > 0 && by > 1900 && simYear - by < 18) return false;
    return true;
  };
  var venues = mayorVisitVenues_(ctx, cfg);
  var kinds = [];
  for (var k = 0; k < MAYOR_VISIT_KINDS.length; k++) {
    var kd = MAYOR_VISIT_KINDS[k];
    if (venues[kd].length && mayorVisitWorded_(S, kd)) kinds.push(kd);
  }
  var visits = [], used = {}, met = {}, dropped = [];
  var carry = { school: {}, biz: {} };
  var draws = S.mayorVisitEclDraws = S.mayorVisitEclDraws || {};
  for (var v = 0; v < cfg.mayorVisitsPerCycle && kinds.length; v++) {
    var kind = kinds[Math.floor(rng() * kinds.length)];
    var open = [];
    for (var o = 0; o < venues[kind].length; o++) if (!used[venues[kind][o].key]) open.push(venues[kind][o]);
    if (!open.length) { kinds.splice(kinds.indexOf(kind), 1); v--; continue; }
    var venue = open[Math.floor(rng() * open.length)];
    used[venue.key] = true;
    // who she meets
    var pool = [];
    for (var r = 0; r < rows.length; r++) {
      if (met[r] || !nameable(r)) continue;
      var row = rows[r];
      var emp = iEmp >= 0 ? String(row[iEmp] || '').trim() : '';
      if (kind === 'game') {
        var staff = iClock >= 0 && String(row[iClock] || '').toUpperCase() === 'GAME' && typeof sportsStaffTeams_ === 'function' &&
          sportsStaffTeams_(emp, iRole >= 0 ? row[iRole] : '')[venue.team];
        var fan = false;
        if (!staff && iDial >= 0 && row[iDial] && typeof parseDialState_ === 'function') {
          var ds = parseDialState_(row[iDial]);
          if (ds && ds.base && ds.base.fandom >= 60) { var ft = ds.fan || 'as'; fan = ft === 'both' || SPORTS_FAN_TEAM_[ft] === venue.team; }
        }
        if (staff || fan) pool.push(r);
      } else if (kind === 'community') {
        if (mayorVisitHood_(ctx, row[iHood]) === venue.hood) pool.push(r);
      } else if (emp === venue.bizId) {
        pool.push(r);
      }
    }
    var who = pool.length ? pool[Math.floor(rng() * pool.length)] : -1;
    var hood = venue.hood || (who >= 0 ? mayorVisitHood_(ctx, rows[who][iHood]) : '');
    if (kind === 'school' && !hood) { dropped.push(venue.key + ':no-hood'); continue; }
    var stamp = inWorldStamp_(ctx);
    var theirId = who >= 0 ? String(rows[who][iPop] || '').trim() : '';
    var write = function(r, text, withId) {
      var row = rows[r];
      var line = stamp + ' — [' + MAYOR_VISIT_TAG + '] ' + text;
      var existing = row[iLife] ? row[iLife].toString() : '';
      row[iLife] = existing ? existing + '\n' + line : line;
      if (iLastU >= 0) row[iLastU] = stamp;
      var nm = ((iFirst >= 0 ? row[iFirst] : '') + ' ' + (iLast >= 0 ? row[iLast] : '')).toString().trim();
      queueAppendIntent_(ctx, 'LifeHistory_Log',
        [stamp, String(row[iPop]).trim(), nm, MAYOR_VISIT_TAG + '|mayor_visit|kind:' + kind + '|place:' + venue.placeId, text, hood, cycle, venue.placeId, withId],
        'civic.55 mayor visit', 'citizens');
    };
    write(herIdx, eclUrnPick_(rng, S, 'mayorVisit.' + kind, 'mayor', '', draws, [], 'none.mayorVisit'), theirId);
    if (who >= 0) {
      write(who, eclUrnPick_(rng, S, 'mayorVisit.' + kind, 'met', '', draws, [], 'none.mayorVisit'), herId);
      met[who] = true;
      mayorVisitBond_(ctx, cfg, herId, theirId, hood, cycle, venue.label, rng);
    }
    ctx.ledger.dirty = true;
    // the lift
    if (kind === 'game' || kind === 'community') {
      if (typeof recordPulse_ === 'function') recordPulse_(S, hood, 'MayorVisit', [], '');
    } else if (kind === 'school') {
      if (cfg.mayorVisitSchoolLift > 0) carry.school[hood] = (carry.school[hood] || 0) + cfg.mayorVisitSchoolLift;
    } else if (cfg.mayorVisitBizPp > 0) {
      carry.biz[venue.bizId] = (carry.biz[venue.bizId] || 0) + cfg.mayorVisitBizPp;
    }
    visits.push({ kind: kind, venue: venue.label, placeId: venue.placeId, hood: hood, met: theirId });
  }
  S.mayorVisits = visits;
  S.mayorVisitCarryOut = carry;
  S.mayorVisitResult = { status: 'ok', cycle: cycle, visits: visits.length, kinds: kinds, dropped: dropped };
  Logger.log('mayorVisits C' + cycle + ': ' + visits.length + ' visit(s) [' + visits.map(function(z) { return z.kind + '@' + z.placeId + (z.met ? '+' + z.met : ''); }).join(' ') + ']' +
    (dropped.length ? ' dropped ' + dropped.join(', ') : ''));
  return S.mayorVisitResult;
}

/** Step their bond, or make one (professional, origin mayor-visit). Phase10-Bonds saves the whole set. */
function mayorVisitBond_(ctx, cfg, herId, theirId, hood, cycle, label, rng) {
  var S = ctx.summary;
  if (S.relationshipBondsLoaded !== true) return 'not-loaded';
  var bonds = S.relationshipBonds || [];
  for (var i = 0; i < bonds.length; i++) {
    var b = bonds[i];
    if (!b || String(b.status || 'active') !== 'active') continue;
    if ((b.citizenA === herId && b.citizenB === theirId) || (b.citizenA === theirId && b.citizenB === herId)) {
      if (cfg.mayorVisitBondStep > 0) { b.intensity = Math.min(10, (Number(b.intensity) || 0) + cfg.mayorVisitBondStep); b.lastUpdate = cycle; }
      return 'stepped';
    }
  }
  if (typeof bondExists_ === 'function' && bondExists_(ctx, herId, theirId)) return 'other-row';
  // The new bond's id is drawn from her own stream (no other pass's draw moves) against the engine's one set of
  // used bond ids: primed on ctx itself (as generateBondId_ would), then read through a view that differs only in rng.
  if (!ctx._bondIdSetPrimed) {
    ctx._bondIdSetPrimed = true;
    seedGeneratedIds_(ctx, 'bond', bonds.concat(S.relationshipBondsSevered || []).map(function(x) { return String((x && (x.bondId || x.BondId)) || '').replace(/^BOND-/, ''); }));
  } else if (!ctx._generatedIds_bond) {
    seedGeneratedIds_(ctx, 'bond', []);
  }
  var view = Object.create(ctx);
  view.rng = rng;
  var bond = makeBond_(herId, theirId, BOND_TYPES.PROFESSIONAL, 'mayor-visit', '', hood, cfg.mayorVisitBondStart, cycle, 'Met at ' + label, view);
  S.relationshipBonds = bonds;
  bonds.push(bond);
  if (ctx._bondKeySet) ctx._bondKeySet[getBondKey_(bond.citizenA, bond.citizenB)] = true;
  return 'made';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MAYOR_VISIT_TAG: MAYOR_VISIT_TAG, mayorVisitConfig_: mayorVisitConfig_, mayorVisitLift_: mayorVisitLift_,
    mayorVisitCarryOut_: mayorVisitCarryOut_, mayorVisitVenues_: mayorVisitVenues_, runMayorVisits_: runMayorVisits_, mayorVisitBond_: mayorVisitBond_ };
}
