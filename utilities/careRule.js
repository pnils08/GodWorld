/**
 * careRule.js — engine.393 (c) (builder 2026-12-10, W2/W3/W4; plan docs/plans/2026-12-10-ecl-is-the-source-with-weight.md).
 *
 * Who is in care or custody this Cycle, read one way by every engine that writes a citizen's week:
 *   hospital = hospitalized, critical (a bed)        W2 "Three groups"
 *   mending  = injured, serious-condition, recovering (under care, not in a bed)
 *   custody  = detained
 * W3 "Only their own lines": while the switch is on, a citizen in one of these groups draws only their own
 * care.<group> lines from the generator, and the other writers of the week's moments skip them. Money and ties
 * still move with their fact lines (a bet settles, rent pressure, a bond's shift, a home bought).
 * W4 "No, not while in care": nobody else's line names them while the switch is on.
 *
 * S.careRule = { on: true|false } is read once a Cycle from World_Config careLinePoolsOn (Phase2-CareRule,
 * loadCareRule_); a missing or malformed key throws by name (ADR-0015). On a live fire ensureEngine393Config_ has
 * already stopped the open on an invalid value; a throw here (a dry run or replay on a sheet that never fired) is
 * logged to Engine_Errors by safePhaseCall_ and the rule stays off — today's week, never a half-on one. A writer reads only S.careRule through
 * careGroupOf_: an unset S.careRule (a harness that never ran Phase 2) reads off, so the writers' suites need no
 * new config. At off every citizen reads 'none' and nothing changes.
 *
 * Pure, ES5, no RNG.
 */

var CARE_GROUP_BY_STATUS_ = {
  'hospitalized': 'hospital',
  'critical': 'hospital',
  'injured': 'mending',
  'serious-condition': 'mending',
  'recovering': 'mending',
  'detained': 'custody'
};

/** The care group of a ledger Status under this Cycle's rule: 'hospital' | 'mending' | 'custody' | 'none'. */
function careGroupOf_(status, careRule) {
  if (!careRule || careRule.on !== true) return 'none';
  var s = String(status == null ? '' : status).trim().toLowerCase();
  return CARE_GROUP_BY_STATUS_.hasOwnProperty(s) ? CARE_GROUP_BY_STATUS_[s] : 'none';
}

/** True when the week's ordinary moments skip this citizen (in care or custody, switch on). */
function inCareThisCycle_(status, careRule) {
  return careGroupOf_(status, careRule) !== 'none';
}

/** Phase 2: S.careRule from World_Config careLinePoolsOn (0 / 1), fail-loud. */
function loadCareRule_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  S.careRule = { on: false };
  var raw = ctx && ctx.config ? ctx.config.careLinePoolsOn : undefined;
  if (typeof raw === 'string') raw = raw.trim();   // agy diff F1: '   ' is missing, never 0
  var n = Number(raw);
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean' || (n !== 0 && n !== 1)) {
    throw new Error('engine.393: World_Config careLinePoolsOn missing or not 0/1 (' + raw + ') — ensureEngine393Config_ did not run (ADR-0015)');
  }
  S.careRule = { on: n === 1 };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { careGroupOf_: careGroupOf_, inCareThisCycle_: inCareThisCycle_, loadCareRule_: loadCareRule_, CARE_GROUP_BY_STATUS_: CARE_GROUP_BY_STATUS_ };
}
