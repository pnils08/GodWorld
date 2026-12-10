/**
 * engine.390 — Unemployed is a status (builder 2026-12-09, rulings U1–U15;
 * plan docs/plans/2026-12-09-unemployed-is-a-status.md §Task 3 in detail).
 *
 * Being out of work is a state a citizen is in: set by a layoff or by arriving with no open seat, cleared by a hire
 * or a retirement. Two ledger columns carry it (added empty 2026-12-09): UnemployedSinceCycle (the Cycle it began;
 * the benefit ends unemploymentBenefitCycles after it) and LastPay (the pay before the job ended — the base of the
 * benefit, of a pension if they retire out of work, and of the wage at a rehire).
 *
 * A citizen in hospital or custody keeps the hospital's / court's Status; UnemployedSinceCycle > 0 is what says
 * they were out of work, so every reader asks outOfWork_(status, since), never the Status alone.
 *
 * Every number is a World_Config dial (ensureEngine390Config_); a missing dial throws (ADR-0015). Pure on the row:
 * nothing here reads a sheet, writes an intent or draws from ctx.rng.
 */

function isUnemployedStatus_(status) {
  return String(status == null ? '' : status).trim().toLowerCase() === 'unemployed';
}

// A whole Cycle number above 0, else 0 — a blank, spaces-only or unreadable cell is "not out of work", never 0 = C0
// (agy §2.2: Number('') is 0, and cycle - 0 >= 26 would end every benefit at once).
function unemployedSinceOf_(cell) {
  var s = String(cell == null ? '' : cell).trim();
  if (s === '') return 0;
  var n = Number(s);
  return (n > 0 && Math.floor(n) === n) ? n : 0;
}

// Out of work: Status Unemployed, or in care / custody with the out-of-work marker on the row.
function outOfWork_(status, sinceCell) {
  return isUnemployedStatus_(status) || unemployedSinceOf_(sinceCell) > 0;
}

function unemploymentDials_(ctx) {
  var c = ctx && ctx.config ? ctx.config : {};
  var rawS = c.unemploymentBenefitShare, rawN = c.unemploymentBenefitCycles;
  var share = (rawS == null || String(rawS).trim() === '') ? NaN : Number(rawS);
  var cycles = (rawN == null || String(rawN).trim() === '') ? NaN : Number(rawN);
  if (isNaN(share) || share < 0 || share > 1) throw new Error('engine.390: World_Config unemploymentBenefitShare missing or out of 0-1 — ensureEngine390Config_ did not run (ADR-0015)');
  if (isNaN(cycles) || cycles < 0 || Math.floor(cycles) !== cycles) throw new Error('engine.390: World_Config unemploymentBenefitCycles missing or not a whole number — ensureEngine390Config_ did not run (ADR-0015)');
  return { share: share, cycles: cycles };
}

function unemployedCatchUpDials_(ctx) {
  var c = ctx && ctx.config ? ctx.config : {};
  var raw = c.unemployedCatchUpCycle;
  var at = (raw == null || String(raw).trim() === '') ? NaN : Number(raw);
  if (isNaN(at) || at < 0 || Math.floor(at) !== at) throw new Error('engine.390: World_Config unemployedCatchUpCycle missing or not a whole number — ensureEngine390Config_ did not run (ADR-0015)');
  var rawSkip = c.unemployedCatchUpSkip;
  if (rawSkip == null) throw new Error('engine.390: World_Config unemployedCatchUpSkip missing — ensureEngine390Config_ did not run (ADR-0015)');
  var skip = {};
  String(rawSkip).split(',').forEach(function (p) { p = p.trim(); if (p && p.toLowerCase() !== 'none') skip[p] = true; });
  return { cycle: at, skip: skip };
}

// Column indexes this file reads and writes, by header name. -1 where the tab lacks one; the two new columns are
// required by every writer (a writer without them throws rather than set a Status it cannot unwind).
function unemploymentCols_(header) {
  var h = header || [];
  var f = function (n) { return h.indexOf(n); };
  return { status: f('Status'), since: f('UnemployedSinceCycle'), lastPay: f('LastPay'), income: f('Income'),
           tags: f('SkillTags'), role: f('RoleType'), employer: f('EmployerBizId'), former: f('FormerEmployerBizId') };
}

function requireUnemploymentCols_(ux, who) {
  if (ux.status < 0 || ux.since < 0 || ux.lastPay < 0 || ux.income < 0) {
    throw new Error('engine.390 ' + who + ': Simulation_Ledger lacks Status / UnemployedSinceCycle / LastPay / Income');
  }
}

// The field tag the rehire matcher routes by: the role's catalog field first (roleFieldOf_, as the mint does at
// processAdvancementIntake.js), the settle keyword map only where the catalog cannot place it (re-review §2.2).
function unemployedSkillTag_(role) {
  var f = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(role) : null;
  if (f) return f;
  return (typeof settleSkillTag_ === 'function') ? settleSkillTag_(role) : '';
}

/**
 * Start unemployment on a row. payBefore = the pay before any cut the caller used to make (agy §1.2).
 * Status -> Unemployed unless the row is in care or custody (that Status stays; the marker carries it — step 3).
 * Returns { lastPay, benefit }.
 */
function beginUnemployment_(row, ux, cycle, payBefore, dials) {
  requireUnemploymentCols_(ux, 'beginUnemployment_');
  var pay = Math.max(0, Math.round(Number(payBefore) || 0));
  var benefit = Math.round(pay * dials.share);
  row[ux.lastPay] = pay;
  row[ux.since] = Number(cycle);
  row[ux.income] = benefit;
  var st = String(row[ux.status] == null ? '' : row[ux.status]).trim().toLowerCase();
  if (st === '' || st === 'active' || st === 'unemployed') row[ux.status] = 'Unemployed';
  if (ux.tags >= 0 && !String(row[ux.tags] == null ? '' : row[ux.tags]).trim()) {
    var tag = unemployedSkillTag_(ux.role >= 0 ? row[ux.role] : '');
    if (tag) row[ux.tags] = tag;
  }
  return { lastPay: pay, benefit: benefit };
}

// End unemployment at a hire: Status Active (only from Unemployed — a hire never overrides care or custody), both
// columns cleared. FormerEmployerBizId is kept.
function endUnemployment_(row, ux) {
  if (ux.status >= 0 && isUnemployedStatus_(row[ux.status])) row[ux.status] = 'Active';
  if (ux.since >= 0) row[ux.since] = '';
  if (ux.lastPay >= 0) row[ux.lastPay] = '';
}

// The wage base at a rehire (agy §3.1, engine.369 A17): LastPay when above 0, else the title's going rate.
// null when neither prices — the caller keeps its own path.
function unemployedWageBase_(row, ux, header, popId, stage) {
  var last = ux.lastPay >= 0 ? (Number(row[ux.lastPay]) || 0) : 0;
  if (last > 0) return last;
  if (typeof jobReferencePay_ !== 'function') return null;
  var prof = (typeof payProfileFromRow_ === 'function') ? payProfileFromRow_(header, row, null) : null;
  var ref = jobReferencePay_(ux.role >= 0 ? row[ux.role] : '', ux.tags >= 0 ? row[ux.tags] : '', stage, popId, prof);
  return (ref != null && ref > 0) ? ref : null;
}

// The Status a hospital discharge or a custody release writes back (step 3, agy §1.1 / §1.3): an out-of-work
// citizen whose prior Status reads active or blank goes back to Unemployed, not Active.
// The row decides both ways (advisor 2026-12-10): a prior Unemployed whose row now holds an employer and no marker (hired
// at the intake door while in care or custody) goes back Active, not Unemployed.
function restoreStatusFor_(prior, row, ux) {
  var p = String(prior == null ? '' : prior).trim().toLowerCase();
  var marked = ux.since >= 0 && unemployedSinceOf_(row[ux.since]) > 0;
  var employed = ux.employer >= 0 && !!String(row[ux.employer] == null ? '' : row[ux.employer]).trim();
  if ((p === '' || p === 'active') && marked && !employed) return 'Unemployed';
  if (p === 'unemployed') return (!marked && employed) ? 'Active' : 'Unemployed'; // written capitalised (agy diff §3)
  return prior;
}

// The pension base when an out-of-work citizen retires (U6): LastPay, never the benefit or the 0 after it.
function unemployedPensionBase_(row, ux) {
  if (ux.since < 0 || ux.lastPay < 0 || unemployedSinceOf_(row[ux.since]) <= 0) return null;
  return Number(row[ux.lastPay]) || 0;
}

// U13 (builder 2026-12-09, "Weigh them: full stress, can get relief"): a household at income 0 was skipped as
// unknown by rent stress, fund relief and displacement. When the 0 is an out-of-work member's, it is real: the
// burden reads as this ratio (rent x 12 / income) — past every crisis bar — so the household is weighed.
var ZERO_INCOME_RENT_BURDEN_ = 99;

// POPID -> true for every ledger row out of work (Status Unemployed, or in care / custody with the marker).
function outOfWorkPopIds_(header, rows) {
  var out = {};
  if (!header || !rows) return out;
  var iP = header.indexOf('POPID'), iS = header.indexOf('Status'), iU = header.indexOf('UnemployedSinceCycle');
  if (iP < 0 || iS < 0) return out;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (row && outOfWork_(row[iS], iU >= 0 ? row[iU] : '')) out[String(row[iP] || '').trim()] = true;
  }
  return out;
}

// A household with at least one out-of-work member (Members JSON / array, the head when the list is empty).
function householdOutOfWork_(membersRaw, head, set) {
  if (!set) return false;
  var ids = [];
  try { var parsed = typeof membersRaw === 'string' ? JSON.parse(membersRaw || '[]') : membersRaw; if (Array.isArray(parsed)) ids = parsed; } catch (e) { ids = []; }
  if (!ids.length && head) ids = [head];
  for (var i = 0; i < ids.length; i++) {
    var k = (ids[i] && typeof ids[i] === 'object') ? (ids[i].popId || ids[i].POPID || '') : ids[i];
    if (set[String(k).trim()]) return true;
  }
  return false;
}

/**
 * U4 / U12 / U15 / U16 (builder 2026-12-10, "Arrive Retired"): an adult who arrives with no open seat. Under 65 they
 * begin unemployment off the pay their job was priced at. 65 and over arrive Retired — the hire pool stops at 64 and the
 * retirement roll starts at 68, so a benefit would run out with no door out (the U11 reasoning): Status Retired and
 * applyRetirementLife_ (pension = the share of the priced pay, else the title's going rate at a senior stage — an intake
 * mint at a retired stage is not priced), "Retired <title>", stage retired, one quiet [Retired] "Retired from <title>."
 * line in the cell (Retired is {} in the dial map; owes no wake). Returns 'retired' or 'unemployed'.
 */
function beginNoSeatArrival_(ctx, row, header, cycle, payBefore, dials, age) {
  var ux = unemploymentCols_(header);
  if (!(Number(age) >= 65)) { beginUnemployment_(row, ux, cycle, payBefore, dials); return 'unemployed'; }
  var h = function (n) { return header.indexOf(n); };
  var ix = { income: ux.income, employer: ux.employer, former: ux.former, role: ux.role, stage: h('CareerStage'),
             clock: h('ClockMode'), econ: h('EconomicProfileKey') };
  var role = ux.role >= 0 ? String(row[ux.role] == null ? '' : row[ux.role]).trim() : '';
  var base = Number(payBefore) || 0;
  if (!(base > 0)) {
    // the title's going rate at a senior stage, with its catalog field as the tag when the row has none yet (agy diff §4:
    // the mint stamps SkillTags after this); a title the table cannot place takes the role catalog's fallback, as the
    // promotion door prices it (lookupIncome_)
    var tags = (ux.tags >= 0 && String(row[ux.tags] == null ? '' : row[ux.tags]).trim()) ? row[ux.tags] : unemployedSkillTag_(role);
    var prof = payProfileFromRow_(header, row, null);
    var ref = jobReferencePay_(role, tags, 'senior', h('POPID') >= 0 ? row[h('POPID')] : '', prof);
    if (ref > 0) base = ref;
    else base = Number(lookupIncome_(role)) || 0;
  }
  if (ux.income >= 0) row[ux.income] = base;
  if (ux.status >= 0) row[ux.status] = 'Retired';
  applyRetirementLife_(ctx, row, h('Tier') >= 0 ? row[h('Tier')] : 4, ix);
  var iLife = h('LifeHistory');
  if (iLife >= 0) appendCareerLifeLine_(ctx, row, iLife, cycle, 'Retired', role ? 'Retired from ' + role + '.' : 'Retired.');
  return 'retired';
}
