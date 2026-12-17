/**
 * ============================================================================
 * MANEUVER ENGINE — engine.157 (bloodline cut 9, S416)
 * ============================================================================
 *
 * Phase5-Maneuver. Runs after Phase5-BusinessDynamics and before Phase5-Career
 * so every roll later in Phase 5 reads this cycle's posture the same cycle:
 * the casino (placement + stake band), the solo door, the home purchase,
 * relocation, and the citizen's side of a field change.
 *
 * The citizen reads what the cycle threw at them — the dials the Phase 9 fold
 * left on the row, the money the money loop committed, the line's standing —
 * and sets a RISK POSTURE for the cycle. The posture is a multiplier on dice
 * that already exist. It never rolls an outcome of its own (SIM_DOCTRINE 1–2).
 *
 *   ambition  A = round(w × drive + (1 − w) × openness)   off DialState.base
 *             (fallback: the TraitProfile face's drive:NN|openness:NN; no dials → 50)
 *             — NOT a ninth dial: the ambition axis Mike built is `drive`
 *             (TRAIT_MODIFIERS: ambitious, focused, determined), `openness`
 *             is the willingness to change field or hood. engine.94 Track B's
 *             "typed ambition" is the GOAL below, read off the row's rung.
 *   goal      establish (no household) → home (rented) → wealth (owned, no
 *             line) → tenure (on an active line) | revive (on a dormant line)
 *   posture   retreat  when DebtLevel ≥ maneuverRetreatDebt, or the line's
 *                      standing sits within maneuverStandingMargin of the bar
 *                      below its tier — pull in, protect what is held
 *             climb    when A ≥ maneuverClimbBar and no retreat cause
 *             hold     otherwise — the quiet middle; hold is silence
 *
 * Persistence: S.maneuver.byPop for the same-cycle consumers; the decision
 * itself rides on DialState as an additive `maneuver: {p, g, a, c}` field
 * (the chaosExposure pattern — deserialize_/serializeDialState_ pass it
 * through). A LifeHistory line fires ON CHANGE ONLY; entering hold from the
 * default is silent. Tags Maneuver-Climb / -Retreat / -Hold live in
 * citizenDialMap.js and move the dials at the Phase 9 fold (small, bounded).
 *
 * Every calibration value is World_Config (ADR-0015), self-armed at open by
 * ensureEngine157Config_ — a missing key throws (the engine.160 pattern).
 * No Math.random. No sheet writes: ctx.ledger rows in memory (Phase 10
 * commits) + LifeHistory_Log append intents. Reads Household_Ledger and
 * Heritage_Ledger once each (read-only).
 * ============================================================================
 */

var MANEUVER_CONFIG_KEYS = [
  'maneuverClimbBar', 'maneuverRetreatDebt', 'maneuverStandingMargin',
  'maneuverClimbOdds', 'maneuverRetreatOdds', 'maneuverDriveWeight'
];

// engine.156 bars, mirrored so this phase reads the same ladder the heritage
// step writes. HERITAGE_TIERS in generationalWealthEngine.js is the source of
// truth when the flat Apps Script namespace carries it.
var MANEUVER_TIER_BARS_FALLBACK = { Founding: 0, Established: 30, Prominent: 50, Dynasty: 70 };

function maneuverConfig_(ctx) {
  var cfg = ctx && ctx.config ? ctx.config : null;
  if (!cfg) throw new Error('engine.157 maneuver: ctx.config missing — World_Config not loaded');
  var out = {};
  for (var i = 0; i < MANEUVER_CONFIG_KEYS.length; i++) {
    var k = MANEUVER_CONFIG_KEYS[i];
    var v = Number(cfg[k]);
    if (cfg[k] === '' || cfg[k] === null || cfg[k] === undefined || isNaN(v)) {
      throw new Error('engine.157 maneuver: World_Config ' + k + ' missing or non-numeric — the self-arm did not run (ADR-0015).');
    }
    out[k] = v;
  }
  return out;
}

function maneuverParseDial_(dialStateStr) {
  if (!dialStateStr) return null;
  try {
    var o = typeof dialStateStr === 'string' ? JSON.parse(dialStateStr) : dialStateStr;
    return (o && typeof o === 'object') ? o : null;
  } catch (e) { return null; }
}

// drive + openness off DialState.base; the TraitProfile face as the fallback.
function maneuverDials_(dialStateStr, traitProfileStr) {
  var o = maneuverParseDial_(dialStateStr);
  var drive = null, open = null;
  if (o && o.base) {
    if (typeof o.base.drive === 'number') drive = o.base.drive;
    if (typeof o.base.openness === 'number') open = o.base.openness;
  }
  var tp = String(traitProfileStr || '');
  if (drive === null) { var md = tp.match(/(?:^|\|)drive:(\d+)/i); if (md) drive = Number(md[1]); }
  if (open === null) { var mo = tp.match(/(?:^|\|)openness:(\d+)/i); if (mo) open = Number(mo[1]); }
  return { drive: drive === null ? 50 : drive, openness: open === null ? 50 : open, hasDials: !!(o && o.base) };
}

function maneuverAmbition_(drive, openness, driveWeight) {
  var w = Number(driveWeight);
  if (isNaN(w)) w = 0.7;
  return Math.round(w * (Number(drive) || 0) + (1 - w) * (Number(openness) || 0));
}

// The rung on the chain names the goal. Never stored — read off the row.
function maneuverGoal_(householdId, owned, lineageId, lineStatus) {
  if (lineageId) return String(lineStatus || 'active').toLowerCase() === 'dormant' ? 'revive' : 'tenure';
  if (!householdId) return 'establish';
  return owned ? 'wealth' : 'home';
}

function maneuverTierBars_() {
  var bars = {};
  if (typeof HERITAGE_TIERS !== 'undefined' && HERITAGE_TIERS && HERITAGE_TIERS.length) {
    for (var i = 0; i < HERITAGE_TIERS.length; i++) bars[HERITAGE_TIERS[i].name] = Number(HERITAGE_TIERS[i].min) || 0;
    return bars;
  }
  return MANEUVER_TIER_BARS_FALLBACK;
}

// line = { tier, score, status } | null. Returns the retreat reason or ''.
function maneuverLineNearBar_(line, margin) {
  if (!line || !line.tier) return '';
  if (String(line.status || 'active').toLowerCase() === 'dormant') return '';
  var bars = maneuverTierBars_();
  var bar = bars[line.tier];
  if (bar === undefined || bar <= 0) return ''; // Founding has no bar below
  var score = Number(line.score);
  if (isNaN(score)) return '';
  return (score - bar) < margin ? 'standing' : '';
}

// causes, then the posture. Pure.
function maneuverPosture_(cfg, ambition, debtLevel, line) {
  var debt = Number(debtLevel) || 0;
  if (debt >= cfg.maneuverRetreatDebt) return { posture: 'retreat', reason: 'debt' };
  var near = maneuverLineNearBar_(line, cfg.maneuverStandingMargin);
  if (near) return { posture: 'retreat', reason: near };
  if (ambition >= cfg.maneuverClimbBar) return { posture: 'climb', reason: 'ambition' };
  return { posture: 'hold', reason: 'even' };
}

// engine.180 (S438): one notch, one cycle, never over a cause. push = { d: +1|-1, u: untilCycle }.
var MANEUVER_LADDER = ['retreat', 'hold', 'climb'];
function maneuverApplyPush_(decided, push, cycle) {
  if (!push || !(Number(push.d) === 1 || Number(push.d) === -1)) return decided;
  if (Number(push.u) < Number(cycle)) return decided;                       // expired
  if (decided.posture === 'retreat' && decided.reason !== 'ambition' && decided.reason !== 'even') return decided; // cause-held retreat
  var i = MANEUVER_LADDER.indexOf(decided.posture);
  if (i < 0) return decided;
  var j = Math.max(0, Math.min(MANEUVER_LADDER.length - 1, i + Number(push.d)));
  if (j === i) return decided;
  return { posture: MANEUVER_LADDER[j], reason: 'wake-push' };
}

function maneuverGoalPhrase_(goal) {
  switch (goal) {
    case 'establish': return 'a place of their own first';
    case 'home': return 'the house first';
    case 'wealth': return 'the money next';
    case 'tenure': return 'the name to keep';
    case 'revive': return 'the name to bring back';
    default: return '';
  }
}

function maneuverLine_(posture, goal, reason) {
  var g = maneuverGoalPhrase_(goal);
  if (posture === 'climb') return '[Maneuver-Climb] playing to climb — ' + (reason === 'wake-push' ? 'said so out loud, and meant it' : g);
  if (posture === 'retreat') {
    return '[Maneuver-Retreat] pulling in — ' + (reason === 'standing' ? "the line's standing is near the bar" : 'the debt says so');
  }
  return '[Maneuver-Hold] settling — ' + g;
}

function maneuverStamp_(ctx, cycle) {
  if (typeof inWorldStamp_ === 'function') { try { var s = inWorldStamp_(ctx); if (s) return s; } catch (e) {} }
  return 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
}

// Household_Ledger → { householdId: { owned, head, status } } (active rows only).
// null when the sheet is absent (Node harness) — goal falls back to household presence.
function maneuverHouseholds_(ctx) {
  var ss = ctx && ctx.ss;
  if (!ss || typeof ss.getSheetByName !== 'function') return null;
  var sh = ss.getSheetByName('Household_Ledger');
  if (!sh) return null;
  var v = sh.getDataRange().getValues();
  if (!v || v.length < 2) return {};
  var h = v[0];
  var iId = h.indexOf('HouseholdId'), iType = h.indexOf('HousingType'), iStat = h.indexOf('Status'), iHead = h.indexOf('HeadOfHousehold');
  if (iId < 0) return {};
  var out = {};
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][iId] || '').trim();
    if (!id) continue;
    if (iStat >= 0 && String(v[r][iStat] || 'active').toLowerCase() !== 'active') continue;
    out[id] = {
      owned: iType >= 0 && String(v[r][iType] || '').toLowerCase() === 'owned',
      head: iHead >= 0 ? String(v[r][iHead] || '').trim() : ''
    };
  }
  return out;
}

// Heritage_Ledger → { lineageId: { tier, score, status } }. Tolerates the
// pre-engine.156 16-column tab (no Status → active). null when absent.
function maneuverLines_(ctx) {
  var ss = ctx && ctx.ss;
  if (!ss || typeof ss.getSheetByName !== 'function') return null;
  var sh = ss.getSheetByName('Heritage_Ledger');
  if (!sh) return null;
  var v = sh.getDataRange().getValues();
  if (!v || v.length < 2) return {};
  var h = v[0];
  var iL = h.indexOf('LineageId'), iT = h.indexOf('HeritageTier'), iS = h.indexOf('HeritageScore'), iSt = h.indexOf('Status');
  if (iL < 0) return {};
  var out = {};
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][iL] || '').trim();
    if (!id) continue;
    out[id] = {
      tier: iT >= 0 ? String(v[r][iT] || '') : '',
      score: iS >= 0 ? Number(v[r][iS]) : NaN,
      status: iSt >= 0 ? String(v[r][iSt] || 'active') : 'active'
    };
  }
  return out;
}

// ── engine.286 N31: the aim — what a citizen's wake says they are going after ──
// The wake's classifier writes one closed word to Reflection_Intake col L. This
// phase peeks the pending rows before any roll of the fire; the aim rides on
// DialState.maneuver.aim = { g, t, c, n } (g kind, t the named person for a
// partner, c the cycle it was taken, n what "reached" compares against — set
// here, at Phase 5, never at the Phase 9 drain). Each roll that already exists
// for that thing multiplies by maneuverClimbOdds for the aimed citizen. No new
// roll, no new draw, no new number. A debt- or standing-held retreat blocks it.
var MANEUVER_AIM_WORDS = ['PARTNER', 'CHILD', 'WORK', 'HOME', 'BUSINESS', 'MONEY', 'LETGO', 'NONE'];
var MANEUVER_RI_TAB = 'Reflection_Intake';
// Reflection_Intake, 1-based: B popId | E event | G applied | H affect | I bondTarget | L aim
var MANEUVER_RI_COL = { POPID: 2, EVENT: 5, APPLIED: 7, AFFECT: 8, PERSON: 9, AIM: 12 };

// A cell → the closed word, or '' (blank, off the list). Case, spaces, '_' and '-' tolerated.
function maneuverAimWord_(v) {
  var w = String(v === null || v === undefined ? '' : v).replace(/[\s_\-]+/g, '').toUpperCase();
  return MANEUVER_AIM_WORDS.indexOf(w) >= 0 ? w : '';
}

// One intake row → { w, t } or null. Reads exactly the rows readPendingReflections_
// (compressLifeHistory.js) drains and marks applied: a popId, applied ≠ yes, an event
// or an affect. NONE is no aim (never a clear). A row shorter than col L reads no aim.
function maneuverAimOfIntakeRow_(vrow) {
  var c = MANEUVER_RI_COL;
  if (!vrow || !vrow.length) return null;
  if (!vrow[c.POPID - 1]) return null;
  if (String(vrow[c.APPLIED - 1] || '').toLowerCase() === 'yes') return null;
  if (!vrow[c.EVENT - 1] && !vrow[c.AFFECT - 1]) return null;
  var w = vrow.length >= c.AIM ? maneuverAimWord_(vrow[c.AIM - 1]) : '';
  if (!w || w === 'NONE') return null;
  return { w: w, t: String(vrow[c.PERSON - 1] || '').trim().toUpperCase() };
}

// The grid (row 0 = header) → { popIdCell: [{ w, t, row }, ...] } in sheet order (newest
// last). Keyed on the popId cell as the drain keys it, so a row read here is one the drain
// marks. Pure.
function maneuverReadIntakeAims_(values) {
  var out = {};
  if (!values || values.length < 2) return out;
  for (var r = 1; r < values.length; r++) {
    var a = maneuverAimOfIntakeRow_(values[r]);
    if (!a) continue;
    a.row = r + 1;
    var key = values[r][MANEUVER_RI_COL.POPID - 1];
    (out[key] || (out[key] = [])).push(a);
  }
  return out;
}

// The newest stated word this citizen may carry: walks newest → oldest, skipping (and
// counting) a word that is not theirs (a GAME citizen's WORK), so it never shadows an older
// PARTNER or HOME. words = [{ w, t }] in sheet order. Returns { kind, t } or null.
function maneuverPickAim_(words, hhId, isGame, counts) {
  for (var i = (words || []).length - 1; i >= 0; i--) {
    var kind = maneuverAimKind_(words[i].w, hhId);
    if (!kind) continue;
    if (maneuverAimEligible_(kind, isGame)) return { kind: kind, t: kind === 'partner' ? String(words[i].t || '') : '' };
    if (counts) maneuverAimTally_(counts).ignored++;
  }
  return null;
}

// HOME is one word whether it resolved to establish or home; the drain keeps either as taken.
function maneuverAimSameWord_(a, b) {
  if (a === b) return true;
  return (a === 'home' || a === 'establish') && (b === 'home' || b === 'establish');
}

// Read-only peek at the pending intake rows. {} when the sheet or tab is absent.
function maneuverPeekAims_(ctx) {
  var ss = ctx && ctx.ss;
  if (!ss || typeof ss.getSheetByName !== 'function') return {};
  var sh = ss.getSheetByName(MANEUVER_RI_TAB);
  if (!sh) return {};
  var range = sh.getDataRange();
  return maneuverReadIntakeAims_(range ? range.getValues() : null);
}

// The word → the kind it weights. HOME is a place of one's own first when there is no household.
function maneuverAimKind_(word, hhId) {
  switch (word) {
    case 'PARTNER': return 'partner';
    case 'CHILD': return 'child';
    case 'WORK': return 'work';
    case 'HOME': return hhId ? 'home' : 'establish';
    case 'BUSINESS': return 'business';
    case 'MONEY': return 'money';
    case 'LETGO': return 'letgo';
    default: return '';
  }
}

// A GAME citizen carries a PARTNER or HOME aim only (R3, G23); his work is the sports layer's (G20).
function maneuverAimEligible_(kind, isGame) {
  if (!kind) return false;
  if (!isGame) return true;
  return kind === 'partner' || kind === 'home' || kind === 'establish' || kind === 'letgo';
}

// Ledger columns the aim reads.
function maneuverAimCols_(header) {
  var ix = function (n) { return header.indexOf(n); };
  return { iMar: ix('MaritalStatus'), iSp: ix('SpouseId'), iKids: ix('NumChildren'), iLife: ix('LifeHistory'),
    iPromo: ix('LastPromotionCycle'), iEmp: ix('EmployerBizId'), iHH: ix('HouseholdId') };
}

// What the row says now for one kind: { done, n }. done = the thing is already so
// (married; the household owns; a household is formed) — such an aim is not taken.
// n = the value a later "reached" compares against.
function maneuverAimNow_(kind, row, cols, households) {
  var hh = cols.iHH >= 0 ? String(row[cols.iHH] || '').trim() : '';
  switch (kind) {
    case 'partner': {
      var mar = cols.iMar >= 0 ? String(row[cols.iMar] || '').toLowerCase().trim() : '';
      return { done: mar === 'married', n: mar };
    }
    case 'child': {
      // NumChildren (incremented on both parents at a birth); the [Birth] count when the column is absent
      var k;
      if (cols.iKids >= 0) k = Number(row[cols.iKids]) || 0;
      else { var m = (cols.iLife >= 0 ? String(row[cols.iLife] || '') : '').match(/\[Birth\]/g); k = m ? m.length : 0; }
      return { done: false, n: k };
    }
    case 'work': {
      var promo = cols.iPromo >= 0 ? String(row[cols.iPromo] === undefined || row[cols.iPromo] === null ? '' : row[cols.iPromo]).trim() : '';
      var emp = cols.iEmp >= 0 ? String(row[cols.iEmp] || '').trim() : '';
      return { done: false, n: promo + '|' + emp };
    }
    case 'home': {
      var h = (households && hh) ? households[hh] : null;
      return { done: !!(h && h.owned), n: hh };
    }
    case 'establish': return { done: !!hh, n: hh };
    default: return { done: false, n: '' };   // business, money: stored only (engine.311, engine.295)
  }
}

// A baselined aim reached since it was taken: married; a new child; a promotion or a
// new employer (a layoff's blank employer is not one); the household owns; a household formed.
function maneuverAimReached_(aim, row, cols, households) {
  var now = maneuverAimNow_(aim.g, row, cols, households);
  switch (aim.g) {
    case 'partner': case 'home': case 'establish': return now.done;
    case 'child': return Number(now.n) > Number(aim.n);
    case 'work': {
      var was = String(aim.n || '').split('|'), is = String(now.n).split('|');
      if (is[0] !== was[0]) return true;
      return !!is[1] && is[1] !== (was[1] || '');
    }
    default: return false;
  }
}

function maneuverAimTally_(counts) {
  if (!counts.aim) counts.aim = { aimed: 0, blocked: 0, reached: 0, set: 0, letGo: 0, replaced: 0, moot: 0, ignored: 0, byKind: {}, ageMax: 0, ageSum: 0, sites: {} };
  return counts.aim;
}

// One citizen's aim for this fire. standing = DialState.maneuver.aim (or null); peek =
// [{ w, t }] from the intake, sheet order (or null). Order: reached first (an old aim met
// clears), then the newest word this citizen may carry (LETGO clears; the same kind keeps its
// baseline — so the Phase 9 read of the same row changes nothing; a different kind replaces),
// then the baseline for an aim that has none. Returns { aim, changed }.
function maneuverAimStep_(standing, peek, row, cols, hhId, households, isGame, cycle, counts) {
  var aim = null, changed = false;
  if (standing && typeof standing === 'object' && standing.g) {
    aim = { g: String(standing.g), t: String(standing.t || ''), c: Number(standing.c) || 0 };
    if (standing.n !== undefined) aim.n = standing.n;
  }
  if (aim && aim.n !== undefined && maneuverAimReached_(aim, row, cols, households)) {
    maneuverAimTally_(counts).reached++; aim = null; changed = true;
  }
  var said = peek ? maneuverPickAim_(peek, hhId, isGame, counts) : null;
  if (said) {
    if (said.kind === 'letgo') {
      if (aim) { maneuverAimTally_(counts).letGo++; aim = null; changed = true; }
    } else if (aim && aim.g === said.kind) {
      if (aim.t !== said.t) { aim.t = said.t; changed = true; }
    } else {
      if (aim) maneuverAimTally_(counts).replaced++;
      aim = { g: said.kind, t: said.t, c: cycle }; changed = true;
      maneuverAimTally_(counts).set++;
    }
  }
  if (aim && aim.n === undefined) {
    var now = maneuverAimNow_(aim.g, row, cols, households);
    if (now.done) { maneuverAimTally_(counts).moot++; aim = null; }
    else aim.n = now.n;
    changed = true;
  }
  return { aim: aim, changed: changed };
}

// Put the aim on (or take it off) a parsed DialState. An aim-only maneuver carries no p:
// lib/citizenDials.js stance() and lib/wakePerception.js renderStanding read it as no posture.
function maneuverPutAim_(dialObj, aim) {
  if (aim) {
    if (!dialObj.maneuver || typeof dialObj.maneuver !== 'object') dialObj.maneuver = {};
    dialObj.maneuver.aim = aim;
    return;
  }
  if (!dialObj.maneuver || typeof dialObj.maneuver !== 'object') return;
  delete dialObj.maneuver.aim;
  var any = false;
  for (var k in dialObj.maneuver) { if (dialObj.maneuver.hasOwnProperty(k)) { any = true; break; } }
  if (!any) delete dialObj.maneuver;
}

// Phase 5 ruled on these intake rows (sheet row numbers); the drain stores an aim only from a
// pending row not ruled on here. Created on the first, so a fire with no aim is unchanged.
function maneuverAimRuled_(result, peek) {
  for (var i = 0; i < (peek || []).length; i++) {
    if (!peek[i] || !peek[i].row) continue;
    (result.aimRows || (result.aimRows = {}))[peek[i].row] = true;
  }
}

// The aim's fields on the S.maneuver.byPop entry (only when there is one — an entry
// without an aim is unchanged). aim = the kind word engine.311 / engine.295 read.
function maneuverAimOnEntry_(entry, aim, block, counts, cycle) {
  if (!aim) return;
  entry.aim = aim.g;
  if (aim.t) entry.aimT = aim.t;
  entry.aimBlock = block || '';
  var tally = maneuverAimTally_(counts);
  tally.aimed++;
  if (block) tally.blocked++;
  tally.byKind[aim.g] = (tally.byKind[aim.g] || 0) + 1;
  var age = Math.max(0, Number(cycle) - (Number(aim.c) || 0));
  tally.ageSum += age;
  if (age > tally.ageMax) tally.ageMax = age;
}

/**
 * Phase5-Maneuver entry. Publishes S.maneuver = { byPop, counts, lines }.
 */
function runManeuverEngine_(ctx) {
  var S = ctx.summary;
  var cfg = maneuverConfig_(ctx);
  var cycle = Number(ctx.config && ctx.config.cycleCount) || Number(S && S.cycleId) || 0;
  var header = ctx.ledger && ctx.ledger.headers, rows = ctx.ledger && ctx.ledger.rows;
  var result = { byPop: {}, counts: { climb: 0, hold: 0, retreat: 0, lines: 0, skipped: 0 }, byGoal: {} };
  S.maneuver = result;
  if (!header || !rows || !rows.length) return result;

  var idx = function (n) { return header.indexOf(n); };
  var iPop = idx('POPID'), iStatus = idx('Status'), iClock = idx('ClockMode'), iBirth = idx('BirthYear'),
      iDebt = idx('DebtLevel'), iHH = idx('HouseholdId'), iLin = idx('LineageId'),
      iDial = idx('DialState'), iTrait = idx('TraitProfile'), iLife = idx('LifeHistory'), iLastUpd = idx('LastUpdated');
  if (iPop < 0) return result;

  var households = maneuverHouseholds_(ctx);
  var lines = maneuverLines_(ctx);
  var ageYear = (typeof simYearOf_ === 'function') ? simYearOf_(ctx, cycle) : null;
  var stamp = maneuverStamp_(ctx, cycle);
  var peekAims = maneuverPeekAims_(ctx); // engine.286 N31: before any roll of this fire
  var aimCols = maneuverAimCols_(header);

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var pop = String(row[iPop] || '').trim();
    if (!pop) continue;
    if (iStatus >= 0 && String(row[iStatus] || 'active').toLowerCase() === 'deceased') continue;
    var isGame = iClock >= 0 && String(row[iClock] || '').toUpperCase() === 'GAME';
    if (ageYear !== null && iBirth >= 0) {
      var by = Number(row[iBirth]) || 0;
      if (by > 0 && ageYear - by < 18) continue;
    }
    if (isGame) {
      // the sports layer is Paulson's: no posture, no posture line. engine.286 N31 (R3, G23):
      // his PARTNER and HOME aims still weight the romance and home rolls — an aim-only entry.
      var gPeek = peekAims[row[iPop]] || null;
      var gDial = iDial >= 0 ? maneuverParseDial_(row[iDial]) : null;
      var gStanding = (gDial && gDial.maneuver && gDial.maneuver.aim) ? gDial.maneuver.aim : null;
      if (!gPeek && !gStanding) continue;
      // an aim this phase cannot write is not weighted (the drain stores it; the next fire takes it)
      if (!gDial || !gDial.base) continue;
      maneuverAimRuled_(result, gPeek);
      var gHH = iHH >= 0 ? String(row[iHH] || '').trim() : '';
      var gStep = maneuverAimStep_(gStanding, gPeek, row, aimCols, gHH, households, true, cycle, result.counts);
      if (gStep.aim) {
        var gLinId = iLin >= 0 ? String(row[iLin] || '').trim() : '';
        var gCause = maneuverPosture_(cfg, 0, iDebt >= 0 ? row[iDebt] : 0, (lines && gLinId) ? (lines[gLinId] || null) : null);
        var gEntry = { aimOnly: true };
        maneuverAimOnEntry_(gEntry, gStep.aim, gCause.posture === 'retreat' ? gCause.reason : '', result.counts, cycle);
        result.byPop[pop] = gEntry;
      }
      if (gStep.changed) {
        maneuverPutAim_(gDial, gStep.aim);
        row[iDial] = JSON.stringify(gDial);
        ctx.ledger.dirty = true;
      }
      continue;
    }

    var dials = maneuverDials_(iDial >= 0 ? row[iDial] : '', iTrait >= 0 ? row[iTrait] : '');
    var ambition = maneuverAmbition_(dials.drive, dials.openness, cfg.maneuverDriveWeight);

    var hhId = iHH >= 0 ? String(row[iHH] || '').trim() : '';
    var hh = (households && hhId) ? households[hhId] : null;
    var owned = !!(hh && hh.owned);
    var linId = iLin >= 0 ? String(row[iLin] || '').trim() : '';
    var line = (lines && linId) ? (lines[linId] || null) : null;
    var goal = maneuverGoal_(hhId, owned, linId, line ? line.status : 'active');
    var decided = maneuverPosture_(cfg, ambition, iDebt >= 0 ? row[iDebt] : 0, line);
    // engine.180 (S438): a wake's resolve pushes the posture ONE notch, AFTER the cause
    // recompute and never over a cause-held retreat (debt / the line near its bar), for
    // the one cycle it was queued for. Read here, cleared below whether or not it moved.
    var pushDial = iDial >= 0 ? maneuverParseDial_(row[iDial]) : null;
    var pushMem = (pushDial && pushDial.maneuver && pushDial.maneuver.push) ? pushDial.maneuver.push : null;
    if (pushMem) {
      var applied = maneuverApplyPush_(decided, pushMem, cycle);
      if (applied.posture !== decided.posture) { result.counts.pushed = (result.counts.pushed || 0) + 1; decided = applied; }
      else result.counts.pushBlocked = (result.counts.pushBlocked || 0) + 1;
    }

    var entry = { posture: decided.posture, goal: goal, ambition: ambition, drive: dials.drive, openness: dials.openness, reason: decided.reason };
    // engine.286 N31: the aim — blocked by a cause-held retreat, as the push is (:141)
    var aimStep = null;
    var aimPeek = peekAims[row[iPop]] || null;
    var aimStanding = (pushDial && pushDial.maneuver && pushDial.maneuver.aim) ? pushDial.maneuver.aim : null;
    if ((aimPeek || aimStanding) && pushDial && pushDial.base) { // an aim this phase cannot write is not weighted
      maneuverAimRuled_(result, aimPeek);
      aimStep = maneuverAimStep_(aimStanding, aimPeek, row, aimCols, hhId, households, false, cycle, result.counts);
      var aimHeld = decided.posture === 'retreat' && (decided.reason === 'debt' || decided.reason === 'standing');
      maneuverAimOnEntry_(entry, aimStep.aim, aimHeld ? decided.reason : '', result.counts, cycle);
    }
    result.byPop[pop] = entry;
    result.counts[decided.posture] += 1;
    var gk = goal + '|' + decided.posture;
    result.byGoal[gk] = (result.byGoal[gk] || 0) + 1;

    // ── memory + the line, on change only ─────────────────────────────────
    // No DialState → no memory to remember by → no line (the posture still
    // steers the cycle's rolls through S.maneuver). 7 live rows at C105.
    var dialObj = iDial >= 0 ? maneuverParseDial_(row[iDial]) : null;
    if (!dialObj || !dialObj.base) { result.counts.skipped += 1; continue; }
    var prev = null;
    if (dialObj.maneuver && dialObj.maneuver.p) prev = dialObj.maneuver;
    var prevPosture = prev ? String(prev.p) : 'hold';
    var prevGoal = prev ? String(prev.g || '') : '';
    var changed = prevPosture !== decided.posture || (prev && prevGoal !== goal);
    // engine.393 W3 (agy diff F3 + re-review): in care or custody the posture still steers this Cycle's money and
    // home rolls (S.maneuver.byPop, above), but the change is not remembered and no line is written — the memory stays
    // at the last posture spoken, so the line comes the first week out of care. A consumed push still clears.
    var inCare393 = typeof careGroupOf_ === 'function' && careGroupOf_((iStatus >= 0 ? row[iStatus] : ''), ctx.summary && ctx.summary.careRule) !== 'none';
    if (!changed || inCare393) {
      // engine.180: a consumed push clears even when the posture did not move
      var touched = false;
      if (pushMem && dialObj.maneuver) { delete dialObj.maneuver.push; touched = true; }
      if (aimStep && aimStep.changed) { maneuverPutAim_(dialObj, aimStep.aim); touched = true; } // engine.286 N31
      if (touched) { row[iDial] = JSON.stringify(dialObj); ctx.ledger.dirty = true; }
      continue;
    }

    dialObj.maneuver = { p: decided.posture, g: goal, a: ambition, c: cycle }; // engine.180: push consumed (not carried)
    if (aimStep && aimStep.aim) dialObj.maneuver.aim = aimStep.aim; // engine.286 N31: the aim rides through the rebuild (G24)
    row[iDial] = JSON.stringify(dialObj);
    ctx.ledger.dirty = true;

    // hold entered from the default is silence; hold entered from climb/retreat is a settling
    var speak = decided.posture !== 'hold' || (prev && prevPosture !== 'hold');
    if (!speak) continue;


    var text = maneuverLine_(decided.posture, goal, decided.reason);
    var lineOut = stamp + ' — ' + text;
    if (iLife >= 0) {
      var life = row[iLife] ? String(row[iLife]) : '';
      if (life.indexOf(lineOut) < 0) {
        row[iLife] = life ? life + '\n' + lineOut : lineOut;
        if (iLastUpd >= 0) row[iLastUpd] = stamp;  // infrastructure.22: in-world, not wall-clock
        ctx.ledger.dirty = true;
        result.counts.lines += 1;
        if (typeof queueAppendIntent_ === 'function') {
          var tag = text.match(/^\[([^\]]+)\]/);
          queueAppendIntent_(ctx, 'LifeHistory_Log', [ctx.now, pop, '', tag ? tag[1] : 'Maneuver',
            text.replace(/^\[[^\]]+\]\s*/, ''), '', cycle], 'engine.157 maneuver line', 'citizens', 60);
        }
      }
    }
  }

  Logger.log('engine.157 maneuver: climb ' + result.counts.climb + ' / hold ' + result.counts.hold +
    ' / retreat ' + result.counts.retreat + ' — ' + result.counts.lines + ' line(s) written; bar ' +
    cfg.maneuverClimbBar + ', debt ' + cfg.maneuverRetreatDebt + ', margin ' + cfg.maneuverStandingMargin);
  if (result.counts.aim) { // engine.286 N31 — only when an aim was read or stands
    var at = result.counts.aim;
    Logger.log('engine.286 aim: ' + at.aimed + ' aimed (' + at.blocked + ' blocked) ' + JSON.stringify(at.byKind) +
      '; set ' + at.set + ', reached ' + at.reached + ', let go ' + at.letGo + ', replaced ' + at.replaced +
      ', moot ' + at.moot + ', ignored ' + at.ignored + '; oldest ' + at.ageMax + ' cycles');
  }
  return result;
}

// ── read surface for the same-cycle consumers ───────────────────────────────

// A posture entry, or null. An aim-only entry (a GAME citizen's PARTNER / HOME) is no
// posture: the casino, the movers and the field change read it as absent.
function maneuverPostureOf_(ctx, popId) {
  var S = ctx && ctx.summary;
  if (!S || !S.maneuver || !S.maneuver.byPop) return null;
  var e = S.maneuver.byPop[String(popId || '').trim()] || null;
  return (e && e.aimOnly) ? null : e;
}

function maneuverClimbOdds_(ctx) {
  var up = Number((ctx && ctx.config || {}).maneuverClimbOdds);
  return isNaN(up) ? 1.5 : up;
}

// engine.286 N31: does this citizen's aim weight this roll? 'applied' | 'blocked' | ''.
// With a site, counts on S.maneuver.counts.aim.sites[site]; a caller that counts only when the
// aim changed the roll's number passes no site and calls maneuverAimCount_ itself. A count only.
function maneuverAimHit_(ctx, popId, kind, site) {
  var S = ctx && ctx.summary;
  if (!S || !S.maneuver || !S.maneuver.byPop) return '';
  var e = S.maneuver.byPop[String(popId || '').trim()];
  if (!e || !e.aim || e.aim !== kind) return '';
  var hit = e.aimBlock ? 'blocked' : 'applied';
  if (site) maneuverAimCount_(ctx, site, hit);
  return hit;
}
function maneuverAimCount_(ctx, site, hit) {
  var S = ctx && ctx.summary;
  if (!site || !hit || !S || !S.maneuver || !S.maneuver.counts) return;
  var sites = maneuverAimTally_(S.maneuver.counts).sites;
  var sc = sites[site] || (sites[site] = { applied: 0, blocked: 0 });
  sc[hit]++;
}

// The aimed factor for a roll that reads no posture: the climb odds when the aim is
// this kind and not blocked, else 1 (the roll as it is today).
function maneuverAimFactor_(ctx, popId, kind, site) {
  return maneuverAimHit_(ctx, popId, kind, site) === 'applied' ? maneuverClimbOdds_(ctx) : 1;
}

// At climb for this kind: the posture climbs, or an unblocked aim of this kind (WORK's
// mover pool and field change admit an aimed citizen as at climb).
function maneuverAtClimb_(ctx, popId, kind, site) {
  var e = maneuverPostureOf_(ctx, popId);
  if (e && e.posture === 'climb') return true;
  return maneuverAimHit_(ctx, popId, kind, site) === 'applied';
}

// The odds multiplier for one citizen at one roll. 1 when the phase has not
// run (a consumer's unit harness, or a cycle before the deploy), when the
// citizen has no posture, or when goalFilter is given and the goal differs.
// engine.286 N31: with a goalFilter, an unblocked aim of that kind gives the climb
// odds in place of the posture factor (never both); a blocked aim leaves today's value.
// No goalFilter (casino, relocation) never reads the aim.
function maneuverFactor_(ctx, popId, goalFilter) {
  if (goalFilter && maneuverAimHit_(ctx, popId, goalFilter, 'factor.' + goalFilter) === 'applied') return maneuverClimbOdds_(ctx);
  var e = maneuverPostureOf_(ctx, popId);
  if (!e) return 1;
  if (goalFilter && e.goal !== goalFilter) return 1;
  var cfg = ctx.config || {};
  if (e.posture === 'climb') return maneuverClimbOdds_(ctx);
  if (e.posture === 'retreat') { var dn = Number(cfg.maneuverRetreatOdds); return isNaN(dn) ? 0.5 : dn; }
  return 1;
}

// engine.286 N31 Task 3: the PARTNER aim on a romance step or a friendship → romance flip.
// The named person (intake col I) narrows the aim to that pair only when an active ROMANTIC or
// FRIENDSHIP bond joins the citizen to that person; otherwise the aim reaches every such bond
// of the citizen. The pair takes the larger of its two factors. 1 with no aim anywhere.
var MANEUVER_PARTNER_BOND_TYPES = { romantic: true, friendship: true };
function maneuverPartnerNarrows_(popId, person, bonds) {
  var a = String(popId || '').trim().toUpperCase(), t = String(person || '').trim().toUpperCase();
  for (var i = 0; i < (bonds || []).length; i++) {
    var bd = bonds[i];
    if (!bd || String(bd.status || 'active').toLowerCase() !== 'active') continue;
    if (!MANEUVER_PARTNER_BOND_TYPES[String(bd.bondType || '').toLowerCase()]) continue;
    var x = String(bd.citizenA || '').trim().toUpperCase(), y = String(bd.citizenB || '').trim().toUpperCase();
    if ((x === a && y === t) || (x === t && y === a)) return true;
  }
  return false;
}
// One endpoint's PARTNER aim on this pair: 'applied' | 'blocked' | '' (none, or aimed at someone else). No count.
function maneuverPartnerHit_(ctx, popId, otherPop, bonds) {
  var S = ctx && ctx.summary;
  if (!S || !S.maneuver || !S.maneuver.byPop) return '';
  var e = S.maneuver.byPop[String(popId || '').trim()];
  if (!e || e.aim !== 'partner') return '';
  if (e.aimT && e.aimT !== String(otherPop || '').trim().toUpperCase() && maneuverPartnerNarrows_(popId, e.aimT, bonds)) return ''; // aimed at someone else
  return maneuverAimHit_(ctx, popId, 'partner', null);
}
function maneuverPartnerAimFor_(ctx, popId, otherPop, bonds) {
  return maneuverPartnerHit_(ctx, popId, otherPop, bonds) === 'applied' ? maneuverClimbOdds_(ctx) : 1;
}
// Counted once per bond evaluation: 'applied' when an endpoint's aim set the factor, else
// 'blocked' when an endpoint's aim was held by a retreat.
function maneuverPairAimFactor_(ctx, popA, popB, bonds, site) {
  // a Generic_Citizens courtship (a 'GC:' endpoint) is the GC lottery's — §10, never weighted
  if (String(popA || '').indexOf('GC:') === 0 || String(popB || '').indexOf('GC:') === 0) return 1;
  var ha = maneuverPartnerHit_(ctx, popA, popB, bonds), hb = maneuverPartnerHit_(ctx, popB, popA, bonds);
  if (ha === 'applied' || hb === 'applied') { maneuverAimCount_(ctx, site, 'applied'); return maneuverClimbOdds_(ctx); }
  if (ha === 'blocked' || hb === 'blocked') maneuverAimCount_(ctx, site, 'blocked');
  return 1;
}

// A climber open enough to change fields — the citizen's side of the
// engine.135 E3 ruling (a field change is a story in a life, never a filler).
// engine.286 N31: an unblocked WORK aim stands in for the climb; the openness bar stays.
function maneuverWillingCrossField_(ctx, popId) {
  var e = maneuverPostureOf_(ctx, popId);
  if (!e) return false;
  var byAim = false;
  if (e.posture !== 'climb') {
    var wh = maneuverAimHit_(ctx, popId, 'work', null);
    if (wh !== 'applied') { maneuverAimCount_(ctx, 'work.fieldChange', wh); return false; }
    byAim = true;
  }
  var bar = Number(ctx.config && ctx.config.maneuverClimbBar);
  if (isNaN(bar)) bar = 60;
  var willing = (Number(e.openness) || 0) >= bar;
  if (byAim && willing) maneuverAimCount_(ctx, 'work.fieldChange', 'applied'); // the aim is what admitted them
  return willing;
}

// ── engine.286 N31: the Phase 9 entrance (compressLifeHistory.js drain) ─────────
// Who the row is for an aim: { bar: 'deceased' | 'minor' | '', game, hh }.
function maneuverAimRowFacts_(ctx, header, row) {
  var ix = function (n) { return header.indexOf(n); };
  var iStatus = ix('Status'), iClock = ix('ClockMode'), iBirth = ix('BirthYear'), iHH = ix('HouseholdId');
  if (iStatus >= 0 && String(row[iStatus] || 'active').toLowerCase() === 'deceased') return { bar: 'deceased' };
  var cycle = Number(ctx && ctx.config && ctx.config.cycleCount) || Number(ctx && ctx.summary && ctx.summary.cycleId) || 0;
  var ageYear = (typeof simYearOf_ === 'function') ? simYearOf_(ctx, cycle) : null;
  if (ageYear !== null && iBirth >= 0) {
    var by = Number(row[iBirth]) || 0;
    if (by > 0 && ageYear - by < 18) return { bar: 'minor' };
  }
  return { bar: '', game: iClock >= 0 && String(row[iClock] || '').toUpperCase() === 'GAME',
    hh: iHH >= 0 ? String(row[iHH] || '').trim() : '', cycle: cycle };
}

// The drain's store: the newest pending row with an aim word (pending = the rows
// readPendingReflections_ returned for this citizen, sheet order) onto the deserialized
// dial object c. A standing aim of the same kind is kept as it is (the Phase 5 read of the
// same row already took it, with its baseline); LETGO clears; a different kind is stored
// without a baseline — the next Phase 5 takes it. Returns what happened, '' for nothing.
function maneuverStoreAimAtDrain_(ctx, header, row, c, pending) {
  var words = [];
  var ruled = (ctx && ctx.summary && ctx.summary.maneuver && ctx.summary.maneuver.aimRows) || null; // rows Phase 5 already took
  for (var p = 0; p < (pending || []).length; p++) {
    if (!pending[p] || !pending[p].aim) continue;
    if (ruled && ruled[pending[p].rowNum]) continue;
    words.push({ w: maneuverAimWord_(pending[p].aim), t: pending[p].aimPerson });
  }
  if (!words.length || !c) return '';
  var facts = maneuverAimRowFacts_(ctx, header, row);
  if (facts.bar) return 'barred';
  var said = maneuverPickAim_(words, facts.hh, facts.game, null);
  if (!said) return 'ignored';
  var standing = (c.maneuver && c.maneuver.aim && c.maneuver.aim.g) ? c.maneuver.aim : null;
  if (said.kind === 'letgo') {
    if (!standing) return '';
    maneuverPutAim_(c, null);
    return 'letGo';
  }
  // the same word kept as Phase 5 took it — HOME too when the solo door formed a household this fire
  if (standing && maneuverAimSameWord_(standing.g, said.kind)) {
    if (String(standing.t || '') === said.t) return 'kept';
    standing.t = said.t;
    return 'person';
  }
  maneuverPutAim_(c, { g: said.kind, t: said.t, c: facts.cycle });
  return standing ? 'replaced' : 'set';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    maneuverApplyPush_: maneuverApplyPush_, MANEUVER_LADDER: MANEUVER_LADDER,
    runManeuverEngine_: runManeuverEngine_,
    maneuverConfig_: maneuverConfig_,
    maneuverDials_: maneuverDials_,
    maneuverAmbition_: maneuverAmbition_,
    maneuverGoal_: maneuverGoal_,
    maneuverPosture_: maneuverPosture_,
    maneuverLineNearBar_: maneuverLineNearBar_,
    maneuverLine_: maneuverLine_,
    maneuverPostureOf_: maneuverPostureOf_,
    maneuverFactor_: maneuverFactor_,
    maneuverWillingCrossField_: maneuverWillingCrossField_,
    MANEUVER_CONFIG_KEYS: MANEUVER_CONFIG_KEYS,
    // engine.286 N31 — the aim
    MANEUVER_AIM_WORDS: MANEUVER_AIM_WORDS, MANEUVER_RI_COL: MANEUVER_RI_COL,
    maneuverAimWord_: maneuverAimWord_, maneuverAimOfIntakeRow_: maneuverAimOfIntakeRow_,
    maneuverReadIntakeAims_: maneuverReadIntakeAims_, maneuverPeekAims_: maneuverPeekAims_,
    maneuverPickAim_: maneuverPickAim_, maneuverAimSameWord_: maneuverAimSameWord_,
    maneuverAimRuled_: maneuverAimRuled_, maneuverAimCount_: maneuverAimCount_, maneuverPartnerHit_: maneuverPartnerHit_,
    maneuverAimKind_: maneuverAimKind_, maneuverAimEligible_: maneuverAimEligible_,
    maneuverAimCols_: maneuverAimCols_, maneuverAimNow_: maneuverAimNow_, maneuverAimReached_: maneuverAimReached_,
    maneuverAimStep_: maneuverAimStep_, maneuverPutAim_: maneuverPutAim_,
    maneuverClimbOdds_: maneuverClimbOdds_, maneuverAimHit_: maneuverAimHit_, maneuverAimFactor_: maneuverAimFactor_,
    maneuverAtClimb_: maneuverAtClimb_, maneuverAimRowFacts_: maneuverAimRowFacts_,
    maneuverStoreAimAtDrain_: maneuverStoreAimAtDrain_,
    maneuverPartnerNarrows_: maneuverPartnerNarrows_, maneuverPartnerAimFor_: maneuverPartnerAimFor_, maneuverPairAimFactor_: maneuverPairAimFactor_
  };
}
