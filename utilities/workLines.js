/**
 * workLines.js — engine.380 Task 4 (builder 2026-12-08: "these shouldn't be vague as now we know where
 * citizens work and when their jobs shift"). Plan: docs/plans/2026-12-09-work-lines-know-the-job.md.
 *
 * One rule for every engine that writes a line about a citizen's job:
 *   - A boss / coworker / shift / paycheck line (WORK_LIFE_LINE_RE_) fits a citizen with a job at a ledger
 *     business or an off-ledger one (employer class biz / untracked) — R1 "Ledger + off-ledger jobs".
 *   - A self-employed citizen keeps lines about their own work, never a boss, coworkers, a shift or a
 *     paycheck — R1.
 *   - An adult with a job title and a blank employer keeps the lines until engine.390 sorts the 73 — R2a
 *     (2026-12-09, "Leave them as is").
 *   - Retired or Deceased with no current employer: none.
 *   - A teen's first-job line ("first paycheck", "first shift") needs an employer of record — R4 "Only with
 *     a job" (hasJobOfRecord_).
 *   - A line that assumes a workplace without a boss or coworker (WORKPLACE_LINE_RE_: an expense report, a
 *     reimbursement form, office supplies, calling in sick, "at work") fits anyone who
 *     works, the self-employed included — R9 "Anyone who works" (2026-12-09 afternoon, worksAtAll_).
 *
 * Filtering a pool never adds an RNG draw: the caller still takes one roll and indexes the (possibly
 * shorter) list, so only the citizens a line does not fit draw differently.
 *
 * employerClassOf_ is also the ECL `employerclass` term (generateCitizensEvents.js); Apps Script shares one
 * global scope.
 */

// The kind of employer a ledger row carries — biz (a Business_Ledger employer of record), self
// (SELF_EMPLOYED), untracked (UNTRACKED), none (blank or anything else).
function employerClassOf_(employerBizId) {
  var e = String(employerBizId == null ? "" : employerBizId).trim();
  if (/^BIZ-/i.test(e)) return "biz";
  if (/^SELF_EMPLOYED$/i.test(e)) return "self";
  if (/^UNTRACKED$/i.test(e)) return "untracked";
  return "none";
}

// The four families R1 names, and an employer's own accounts (a line that needs an employer, agy F5). "shift" only as
// the citizen's work shift (a time word or article before it, or shift lead); the hood's rhythm — "the district
// shifting toward its night shift", "the shift-change rhythm around work" — and "minor shifts in workplace
// expectations" or a place name ("Yard Shift Noodles") do not match.
var WORK_LIFE_LINE_RE_ = /\b(?:boss(?:es)?|supervisors?|co-?workers?|colleagues?|pay ?checks?|payday|employer'?s accounts|shift lead|(?:(?:a|the|their|one)\s+)?night\s+shifts?(?!-)(?<!its night shift)|(?:late|early|first|double|long|morning|evening|extra|weekend|next|a|the|their|one)\s+shifts?(?!-))\b/i;

function isWorkLifeLine_(text) {
  return WORK_LIFE_LINE_RE_.test(String(text == null ? '' : text));
}

// R9: a line that takes a workplace for granted, no boss or coworker in it.
var WORKPLACE_LINE_RE_ = /\b(?:expense reports?|reimbursement|office supplies|call(?:s|ed)? in sick|at work)\b/i;

function isWorkplaceLine_(text) {
  return WORKPLACE_LINE_RE_.test(String(text == null ? '' : text));
}

// A retired life: Status Retired; or, while Status is a hospital or custody state (hospitalized / detained / ...),
// the title the retirement event wrote ("Retired <title>" / "Former <title>") — agy F3. Status Active or blank is
// trusted over the title (R11, builder 2026-12-09: "Yes, keep them as is" — the three "Former MUBA player, Hall of
// Famer" rows stay in the 73, Kim Peru keeps her workplace), as deriveLifeState_ does (citizenContextBuilder.js).
// "Ex-" is not read: "Ex-Offender Reentry Counselor" is a working title (agy re-review 1).
function retiredLife_(roleType, status) {
  var st = String(status == null ? '' : status).trim().toLowerCase();
  if (st === 'retired') return true;
  if (st === '' || st === 'active') return false;
  return /^\s*(?:retired|former)\b/i.test(String(roleType == null ? '' : roleType));
}

// engine.390: the same test as outOfWork_ (utilities/unemployment.js), inline so this file stands alone in its tests.
function outOfWorkLine_(statusLower, unemployedSince) {
  if (statusLower === 'unemployed') return true;
  var n = Number(String(unemployedSince == null ? '' : unemployedSince).trim());
  return n > 0 && Math.floor(n) === n;
}

// R1 + R2a. age: whole years as a number, or anything else for unknown (unknown keeps today's draw).
// engine.390 (U3): unemployedSince = the row's UnemployedSinceCycle cell (optional) — out of work, whether Status
// Unemployed or in care / custody with the marker, has no boss, coworker, shift, paycheck or workplace.
function workLineFits_(employerBizId, roleType, status, age, unemployedSince) {
  var st = String(status == null ? '' : status).trim().toLowerCase();
  if (st === 'deceased') return false;
  if (outOfWorkLine_(st, unemployedSince)) return false;
  var c = employerClassOf_(employerBizId);
  if (c === 'biz' || c === 'untracked') return true;   // R1 (a Retired row still holding a job by its title keeps its key, engine.369 ruling 9)
  if (c === 'self') return false;                       // R1: own work, no boss / coworkers / shift / paycheck
  if (retiredLife_(roleType, status)) return false;
  if (typeof age === 'number' && isFinite(age) && age < 18) return false; // R4: a teen's job lines need a job
  var rt409 = String(roleType == null ? '' : roleType).trim();
  // engine.409 (agy e409 #2): a title that names no job — 'student', '… resident' (from the intake mint's own list,
  // processAdvancementIntake.js MINT_NO_EMPLOYMENT_ROLE) — is no job; 49 Active 'student' adults with no employer drew
  // boss / coworker / shift lines before this. The list's 'retired' / 'hall of famer' stay out: R11 (engine.380) trusts
  // Status Active over a Former / Retired title (the three Hall of Famers keep their lines)
  if (NO_JOB_TITLE_409_.test(rt409)) return false;
  return rt409 !== '';    // R2a: the titled blank-employer adult
}
var NO_JOB_TITLE_409_ = /^student$|\bresident$/i;

// R9: anyone who works — a work line's citizens and the self-employed.
function worksAtAll_(employerBizId, roleType, status, age, unemployedSince) {
  if (outOfWorkLine_(String(status == null ? '' : status).trim().toLowerCase(), unemployedSince)) return false; // engine.390
  if (workLineFits_(employerBizId, roleType, status, age, unemployedSince)) return true;
  return employerClassOf_(employerBizId) === 'self' && String(status == null ? '' : status).trim().toLowerCase() !== 'deceased' &&
    !retiredLife_(roleType, status); // agy F3: a retiree still carrying SELF_EMPLOYED has no workplace
}

// R4: an employer of record — a ledger business or an off-ledger job.
function hasJobOfRecord_(employerBizId) {
  var c = employerClassOf_(employerBizId);
  return c === 'biz' || c === 'untracked';
}

// The pool a citizen draws from: whole when every line fits; else without the boss / coworker / shift /
// paycheck lines (fits false) and, when works is false, without the workplace lines too (R9). works left out
// follows fits. Never empty — a pool made only of cut lines (none today) is returned whole rather than leave a
// caller indexing nothing.
function workLinePool_(pool, fits, works) {
  if (works === undefined) works = fits;
  if ((fits && works) || !pool || !pool.length) return pool;
  var out = [];
  for (var i = 0; i < pool.length; i++) {
    if (!fits && isWorkLifeLine_(pool[i])) continue;
    if (!works && isWorkplaceLine_(pool[i])) continue;
    out.push(pool[i]);
  }
  return out.length ? out : pool;
}

// An employer of record by its Business_Ledger name (R6, R8), from the Phase-1 cache keyed by BIZ_ID.
// Blank, SELF_EMPLOYED, UNTRACKED, an unknown id or no cache → ''.
function employerNameById_(ctx, bizId) {
  var id = String(bizId == null ? '' : bizId).trim().toUpperCase();
  if (!/^BIZ-/.test(id) || !ctx) return '';
  if (!ctx._workLinesBizName) {
    var m = {};
    var bc = ctx.cache && ctx.cache.getData ? ctx.cache.getData('Business_Ledger') : null;
    var bv = bc && bc.values ? bc.values : [];
    var bh = (bv[0] || []).map(function (x) { return String(x).trim(); }), bI = bh.indexOf('BIZ_ID'), bN = bh.indexOf('Name');
    for (var r = 1; bI >= 0 && bN >= 0 && r < bv.length; r++) {
      var bid = String(bv[r][bI] || '').trim().toUpperCase(), nm = String(bv[r][bN] || '').trim();
      if (bid && nm) m[bid] = nm;
    }
    ctx._workLinesBizName = m;
  }
  return ctx._workLinesBizName[id] || '';
}

// R8: what a CareerState log row names as the employer — the employer of record, never the size class
// the career state carries for its own arithmetic.
function employerOfRecordLabel_(ctx, bizId) {
  var c = employerClassOf_(bizId);
  if (c === 'biz') return employerNameById_(ctx, bizId) || String(bizId).trim().toUpperCase();
  if (c === 'self') return 'self-employed';
  if (c === 'untracked') return 'off-ledger';
  return 'none';
}
