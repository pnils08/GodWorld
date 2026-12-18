/**
 * ownEventsAge.js — engine.413 Leg 1 (his go 2026-12-18): the youngest children.
 *
 * A citizen under school age (age < 5 from BirthYear and the sim year) gets no line of
 * their own for something they "did", felt or judged; what happened TO them (birth,
 * health, care, the family's move, chaos, heritage, a paper mention) still lands.
 * 5 is the youth engine's own floor (YOUTH_EVENT_LIMITS.MIN_AGE, runYouthEngine.js).
 * A row with no BirthYear is NOT a child.
 *
 * Every caller reads the switch first, inline, so a harness without this file loaded and
 * the switch absent never reaches it:
 *   Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(...)
 * Switch absent or 0 = today's path, today's rng draws.
 */

function ownEventsMinAge_() {
  return 5;
}

// birthYear, simYear: numbers (or numeric strings). No usable BirthYear = not a child.
function underOwnEventsAge_(birthYear, simYear) {
  var by = Number(birthYear), sy = Number(simYear);
  if (!(by > 0) || !isFinite(by)) return false;
  if (!(sy > 0) || !isFinite(sy)) return false;
  return (sy - by) < ownEventsMinAge_();
}

// The sim year for the age line: the calendar's (simYearOf_) when loaded, else the same
// derivation from the cycle (a harness with a partial ctx).
function ownEventsSimYear_(ctx) {
  if (typeof simYearOf_ === 'function') return simYearOf_(ctx);
  var S = (ctx && ctx.summary) || {};
  var y = Number(S.simYear);
  if (y > 0) return y;
  var c = Number(S.absoluteCycle || S.cycleId || (ctx && ctx.config && ctx.config.cycleCount) || 1);
  if (!(c > 0)) c = 1;
  return 2040 + (Math.ceil(c / 52) - 1);
}

// One ledger row. headers defaults to ctx.ledger.headers; no BirthYear column = not a child.
function rowUnderOwnEventsAge_(ctx, row, headers) {
  if (!row) return false;
  var h = headers || (ctx && ctx.ledger && ctx.ledger.headers) || null;
  if (!h || typeof h.indexOf !== 'function') return false;
  var iBy = h.indexOf('BirthYear');
  if (iBy < 0) return false;
  return underOwnEventsAge_(row[iBy], ownEventsSimYear_(ctx));
}

// engine.413 Leg 2: under 18 draws nothing from the adult texture pools (relationship, hood, micro, household
// engine, rent / hood pressure, settled-in); a minor's own week is the youth engine's (MIN_AGE 5 .. 17).
// Callers read youthTextureOnlyOn inline first, as above. No usable BirthYear = not a minor.
function adultTextureMinAge_() {
  return 18;
}

function rowUnderAdultTextureAge_(ctx, row, headers) {
  if (!row) return false;
  var h = headers || (ctx && ctx.ledger && ctx.ledger.headers) || null;
  if (!h || typeof h.indexOf !== 'function') return false;
  var iBy = h.indexOf('BirthYear');
  if (iBy < 0) return false;
  var by = Number(row[iBy]), sy = Number(ownEventsSimYear_(ctx));
  if (!(by > 0) || !isFinite(by) || !(sy > 0) || !isFinite(sy)) return false;
  return (sy - by) < adultTextureMinAge_();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ownEventsMinAge_: ownEventsMinAge_,
    underOwnEventsAge_: underOwnEventsAge_,
    ownEventsSimYear_: ownEventsSimYear_,
    rowUnderOwnEventsAge_: rowUnderOwnEventsAge_,
    adultTextureMinAge_: adultTextureMinAge_,
    rowUnderAdultTextureAge_: rowUnderAdultTextureAge_
  };
}
