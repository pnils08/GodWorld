/**
 * ============================================================================
 * civicInitiativeEngine_ v1.9
 * ============================================================================
 *
 * Tracks civic initiatives and resolves votes/outcomes when cycles match.
 *
 * v1.9 Changes (2026-05-03, S199 G-R11):
 * - FEATURE: Phase-transition vote rescheduling. When an initiative is
 *   status='visioning-complete' AND ImplementationPhase='vote-ready' AND
 *   NextActionCycle > cycle, the engine writes VoteCycle = NextActionCycle
 *   and Status = 'active'. Existing auto-bump (line 346 active→pending-vote)
 *   then catches voteCycle === cycle+1 the same cycle; line-204 trigger
 *   fires the resolver at the scheduled cycle. Closes G-R11 (Transit Hub
 *   vote-that-didn't-trigger) and the broader bug class of "any vote that
 *   needs a fresh schedule after a non-vote-resolving phase transition."
 * - Added 2 column lookups: iImplementationPhase, iNextActionCycle.
 * - Engine-internal trigger; no new ingest path; uses existing tracker fields.
 * - Plan: docs/archive/plans/2026-05-03-vote-trigger-mechanism.md
 *
 * v1.8 Changes (2026-02-18):
 * - FIX: Record all 9 individual council votes in Notes (was only 2 swing voters)
 * - FIX: Track faction members individually in swingVoterResults for full breakdown
 *
 * v1.7 Changes (2026-02-11):
 * - FEATURE: Mayoral veto power implementation
 * - FEATURE: Council override votes (6+ supermajority required)
 * - FEATURE: Executive action tracking (mayor's last 10 actions)
 * - FEATURE: Approval ratings for mayor and council members
 * - Added 5 columns to Initiative_Tracker: MayoralAction, MayoralActionCycle, VetoReason, OverrideVoteCycle, OverrideOutcome
 * - Added 2 columns to Civic_Office_Ledger: ExecutiveActions (JSON), Approval (0-100)
 * - Story hooks: MAYORAL_VETO, VETO_OVERRIDE, VETO_UPHELD
 *
 * v1.6 Changes:
 * - FIX: VoteRequirement date parsing (Google Sheets auto-formats "6-3" as June 3rd)
 * - FIX: Faction whitespace trim to prevent lookup failures
 *
 * v1.5 Changes:
 * - FIX: Delayed initiatives now retry each cycle instead of getting stuck
 * - FIX: Replaced Math.random() with ctx.rng for deterministic simulation
 * - Added rng parameter to resolveCouncilVote_ and resolveExternalDecision_
 *
 * v1.4 Changes:
 * - Added manualRunVote(initiativeId) for on-demand vote execution
 * - Manual votes bypass cycle checks but respect resolution guards
 * - Notes prefixed with "MANUAL" to distinguish from automatic processing
 *
 * v1.3 Changes:
 * - Integrated Tier 3 Neighborhood Demographics into vote resolution
 * - Swing voter probability modified by initiative's affected neighborhoods
 * - Demographics influence: senior-heavy areas boost senior-benefit initiatives
 * - Added AffectedNeighborhoods column support
 * - Initiative type→demographic alignment mapping
 *
 * v1.2 Changes:
 * - Fixed addSwingVoter2Columns() column insertion bug (0-based vs 1-based)
 * - 9-seat council model: mayor has veto power but doesn't vote
 * - Added required header validation to prevent silent write failures
 * - Clamp unnamed IND probability to 0.15-0.85 (consistency with named voters)
 *
 * v1.1 Changes:
 * - Added SwingVoter2 and SwingVoter2Lean columns
 * - Each named IND member gets individual probability calculation
 * - Prevents continuity breaks between Media Room coverage and engine rolls
 * - Only unnamed IND members use sentiment-based random roll
 *
 * FEATURES:
 * - Initiative lifecycle tracking (proposed → active → vote → resolved)
 * - Council vote resolution with faction math
 * - Named swing voter handling (up to 2)
 * - Swing vote probability based on projection/lean
 * - Council member availability (hospitalized/vacant seats affect count)
 * - Mayoral veto and override votes (v1.7)
 * - Federal grant / external decision resolution
 * - Consequence cascades (affects sentiment, political standing)
 *
 * LEDGER: Initiative_Tracker, Civic_Office_Ledger
 *
 * INTEGRATES WITH:
 * - Civic_Office_Ledger (council member status, factions, approval ratings)
 * - City Dynamics (sentiment for unnamed swing votes)
 * - Media Room (coverage triggers, veto story hooks)
 * - Event Arc Engine (initiative arcs)
 *
 * ============================================================================
 */

// civic.43 Task 3 — the school board's voting contract (see runCivicInitiativeEngine_).
var BOARD_OUSD_PREFIX_ = 'BOARD-OUSD-';
var BOARD_OUSD_VOTE_ = { votesNeeded: 4, body: 'school board', label: 'School board' };
function isBoardDomain_(policyDomain) {
  return String(policyDomain || '').trim().toLowerCase() === 'education';
}
// A row is VOTED (approved) when the council passed it and the mayor signed, when
// an override passed, or when the school board passed an education row — the
// board's pass needs no signature because no veto applies to it. Every stage,
// renewal and clock gate reads this one rule (codex T3 review F2/F3).
function initiativeVoted_(status, mayoralAction, policyDomain) {
  var s = String(status == null ? '' : status).trim().toLowerCase();
  if (s === 'override-passed') return true;
  if (s !== 'passed') return false;
  if (String(mayoralAction == null ? '' : mayoralAction).trim().toLowerCase() === 'signed') return true;
  return isBoardDomain_(policyDomain);
}
var BOARD_OUSD_SEAT_RE_ = /^BOARD-OUSD-([1-7])$/;

// civic.51 — the words and numbers this engine reads off a tracker row.
// Status: every value this file writes or tests. Type: every value the vote
// trigger routes and the mint can write (blank = vote). A Cycle cell is blank, `-` (the Sunday fold's
// "none"), or a whole number of 0 or more.
var CIVIC_TRACKER_STATUS_ = { 'proposed': 1, 'active': 1, 'pending-vote': 1, 'delayed': 1, 'visioning-complete': 1,
  'passed': 1, 'failed': 1, 'vetoed': 1, 'override-passed': 1, 'override-failed': 1, 'resolved': 1, 'inactive': 1 };
var CIVIC_TRACKER_OPEN_STATUS_ = { 'proposed': 1, 'active': 1, 'pending-vote': 1, 'delayed': 1, 'visioning-complete': 1 };
var CIVIC_TRACKER_TYPE_ = { 'motion': 1, 'vote': 1, 'council-vote': 1, 'program': 1, 'grant': 1, 'federal-grant': 1, 'external': 1, 'visioning': 1, 'input': 1 };
// The Types the council (or the school board) votes: a `program` is a valid mint
// (scripts/createInitiative.js TYPES) and was always routed to the council vote, but
// the steps after the vote tested `vote` / `council-vote` only — a passed program
// was never signed or vetoed, never funded, and its vote was off the week's record.
var CIVIC_TRACKER_BODY_VOTE_TYPE_ = { 'vote': 1, 'council-vote': 1, 'program': 1 };

/** A Cycle cell: { ok, n }. Blank and `-` are no date (n 0). Anything not a whole number >= 0 is not ok. */
function civicCycleCell_(cell) {
  if (cell === null || cell === undefined) return { ok: true, n: 0 };
  if (typeof cell === 'number') return (isFinite(cell) && cell >= 0 && Math.floor(cell) === cell) ? { ok: true, n: cell } : { ok: false, n: 0 };
  if (typeof cell !== 'string') return { ok: false, n: 0 };   // a Date (a sheet that auto-formatted the cell), a boolean
  var t = cell.trim();
  if (t === '' || t === '-') return { ok: true, n: 0 };
  if (!/^[0-9]+$/.test(t)) return { ok: false, n: 0 };
  return { ok: true, n: Number(t) };
}

/**
 * Every tracker cell the main loop cannot read, as { row (index into rows), text `INIT-0xx: Column "value"` }.
 * A row with no id and no name is the used range's blank tail and is skipped, as in
 * the loop. Type is checked only on a row still ahead of its vote — a voted row's
 * Type is never routed again (INIT-007 reads `program`, passed).
 */
function civicIsMotionType_(cell) {
  return String(cell == null ? '' : cell).trim().toLowerCase() === 'motion';
}

/**
 * civic.51 — one fire of a motion row (builder 2026-11-30). Mutates `row` in place.
 *
 *   proposed / pending-vote, VoteCycle on or behind this fire:
 *     the Ballots cell ({"COUNCIL-D1":"YES", …}; YES / NO / ABSTAIN / NO-CALL) is counted.
 *     Fewer than votesNeeded YES+NO ballots → the vote is not held; the row waits for the
 *     floor to ask again. Otherwise YES >= votesNeeded → passed, else failed. VoteCycle is
 *     set to the fire that held it, so the mold's run counts from the real vote.
 *   passed / failed: at `run` fires after the vote the row is `resolved`
 *     (Phase 2 has landed the last fire of the mold before this runs).
 *
 * No dice, no faction, no veto. Returns { changed, log?, error? }.
 */
/**
 * civic.51 M20 (3): the next free BIZ number this fire — the engine.96 allocator rule (generationalWealthEngine
 * updateHeritage_): max(active scan, World_Config bizIdHighWater) + 1. The civic step runs before the heritage
 * roll, so each number handed out here raises the mark in ctx.config (the roll starts above it) and is queued to
 * World_Config. null when the ledger cannot be read — nothing is minted on a guess.
 */
function civicNextBizNum_(ctx) {
  if (ctx._civicNextBiz === undefined) {
    ctx._civicNextBiz = null;
    var sheet = ctx.ss ? ctx.ss.getSheetByName('Business_Ledger') : null;
    if (sheet && sheet.getLastRow() >= 1) {
      var ids = sheet.getRange(1, 1, sheet.getLastRow(), 1).getValues();
      var next = 1;
      for (var b = 1; b < ids.length; b++) {
        var bm = /^BIZ-(\d+)$/.exec(String(ids[b][0] || '').trim());
        if (bm && +bm[1] >= next) next = +bm[1] + 1;
      }
      var hw = Number(ctx.config && ctx.config.bizIdHighWater);
      if (!isNaN(hw) && hw + 1 > next) next = hw + 1;
      ctx._civicNextBiz = next;
    }
  }
  if (ctx._civicNextBiz === null) return null;
  var used = ctx._civicNextBiz++;
  if (ctx.config) ctx.config.bizIdHighWater = used;
  if (ctx.cache && typeof ctx.cache.getData === 'function' && typeof ctx.cache.queueWrite === 'function') {
    var cfg = ctx.cache.getData('World_Config');
    if (cfg && cfg.exists) {
      for (var r = 1; r < cfg.values.length; r++) {
        if ((cfg.values[r][0] || '').toString().trim() === 'bizIdHighWater') { ctx.cache.queueWrite('World_Config', r + 1, 2, used); break; }
      }
    }
  }
  return used;
}

/**
 * civic.51 M20 (3): the run of a passed motion is over and its kind leaves a place. The row's Stage becomes
 * Standing (Status stays passed), the place is appended to its ledger by intent, and the row says what stands,
 * where, and what the city pays for it. Business_Ledger rows open at the class size every new business opens at
 * (BIZ_CLASS_MINT by the stand row's sector) under the seat's own name for the motion. Returns { log } or { error }.
 */
function civicStandUp_(ctx, row, ix, cycle, moldKey, mold, stand) {
  var out = {};
  var id = String(row[ix.id] == null ? '' : row[ix.id]).trim();
  var name = String(row[ix.name] == null ? '' : row[ix.name]).trim();
  var hood = '';
  var parts = String(ix.hoods >= 0 && row[ix.hoods] != null ? row[ix.hoods] : '').split(/[,;]+/);
  for (var p = 0; p < parts.length && !hood; p++) hood = parts[p].replace(/^\s+|\s+$/g, '');
  if (!name || !hood) { out.error = 'its run is over but it cannot stand up: no Name or no AffectedNeighborhoods'; return out; }
  var what = '', placeId = '';
  if (stand.ledger === 'business') {
    if (ix.bizId < 0) { out.error = 'its run is over but the tracker has no BizID column — not stood up'; return out; }
    var num = civicNextBizNum_(ctx);
    if (num === null) { out.error = 'its run is over but the Business_Ledger could not be read — not stood up this fire'; return out; }
    placeId = 'BIZ-' + ('00000' + num).slice(-5);
    var mint = BIZ_CLASS_MINT[bizSectorClass_(stand.sector)] || BIZ_CLASS_MINT['default'];
    queueAppendIntent_(ctx, 'Business_Ledger', [placeId, name, stand.sector, hood, mint.emp, mint.sal, mint.rev, mint.growth, ''],
      'civic.51 M20 ' + id + ' stands in ' + hood, 'civic', 70);
    row[ix.bizId] = placeId;
    what = 'on the Business_Ledger as ' + placeId + ' (' + stand.sector + ', ' + mint.emp + ' jobs)';
  } else if (stand.ledger === 'program') {
    var prog = ctx.ss ? ctx.ss.getSheetByName('Community_Programs') : null;
    if (!prog || prog.getLastRow() < 1) { out.error = 'its run is over but Community_Programs could not be read — not stood up this fire'; return out; }
    var pv = prog.getDataRange().getValues(), ph = pv[0];
    var need = ['Program_ID', 'Name', 'Neighborhood', 'Type', 'Founded_Cycle', 'Status', 'Place_Kind'];
    for (var n = 0; n < need.length; n++) if (ph.indexOf(need[n]) < 0) { out.error = 'its run is over but Community_Programs has no ' + need[n] + ' column — not stood up'; return out; }
    if (ctx._civicNextPrg === undefined) {
      ctx._civicNextPrg = 1;
      for (var q = 1; q < pv.length; q++) { var pm = /^PRG-(\d+)$/.exec(String(pv[q][ph.indexOf('Program_ID')] || '').trim()); if (pm && +pm[1] >= ctx._civicNextPrg) ctx._civicNextPrg = +pm[1] + 1; }
    }
    placeId = 'PRG-' + ('000' + (ctx._civicNextPrg++)).slice(-3);
    var prow = []; for (var c = 0; c < ph.length; c++) prow.push('');
    prow[ph.indexOf('Program_ID')] = placeId; prow[ph.indexOf('Name')] = name; prow[ph.indexOf('Neighborhood')] = hood;
    prow[ph.indexOf('Type')] = stand.placeKind; prow[ph.indexOf('Founded_Cycle')] = cycle; prow[ph.indexOf('Status')] = 'active'; prow[ph.indexOf('Place_Kind')] = stand.placeKind;
    queueAppendIntent_(ctx, 'Community_Programs', prow, 'civic.51 M20 ' + id + ' stands in ' + hood, 'civic', 70);
    if (ix.bizId >= 0) row[ix.bizId] = placeId;
    if (ix.openSlots >= 0) row[ix.openSlots] = 0;   // a PRG id is not an employer: no tracked hire slots
    what = 'on Community_Programs as ' + placeId + ' (a ' + stand.placeKind + ')';
  } else {
    what = 'with no row of its own';
  }
  row[ix.stage] = 'Standing';
  if (ix.lastStageChange >= 0) row[ix.lastStageChange] = cycle;
  if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  var gives = [];
  for (var k in stand.effects) if (Object.prototype.hasOwnProperty.call(stand.effects, k)) gives.push(k + ' ' + stand.effects[k]);
  if (ix.notes >= 0) row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': its ' + mold.run + '-Cycle build is over — ' + name + ' stands in ' + hood + ' ' + what +
    (gives.length ? '; gives ' + gives.join(', ') + ' each Cycle' : '') + (stand.upkeep > 0 ? '; the city pays about $' + Math.round(stand.upkeep) + ' a Cycle for it' : '; no city upkeep') + '.');
  out.placeId = placeId;
  out.log = 'motion run over (passed at C' + civicCycleCell_(row[ix.voteCycle]).n + ', run ' + mold.run + ') -> stands in ' + hood + ' ' + what;
  return out;
}

function civicMotionStep_(ctx, row, ix, cycle) {
  var out = { changed: false };
  var st = String(row[ix.status] == null ? '' : row[ix.status]).trim().toLowerCase();
  if (st !== 'proposed' && st !== 'pending-vote' && st !== 'passed' && st !== 'failed' && st !== 'vetoed') return out;
  if (ix.ballots < 0 || ix.mold < 0) { out.error = 'the tracker has no Ballots / Mold column'; return out; }
  var cfg = civicMolds_(ctx);
  var moldKey = String(row[ix.mold] == null ? '' : row[ix.mold]).trim().toLowerCase();
  var mold = Object.prototype.hasOwnProperty.call(cfg.molds, moldKey) ? cfg.molds[moldKey] : null;
  if (!mold) { out.error = 'Mold "' + moldKey + '" is not on World_Config'; return out; }
  var voteCycle = civicCycleCell_(row[ix.voteCycle]).n;

  // civic.55: a veto goes back to the council — its override ballots are counted on OverrideVoteCycle.
  if (st === 'vetoed') {
    if (!civicMotionSignGated_(cfg, voteCycle)) return out;   // switch off: a vetoed motion is left as it is
    return civicMotionOverrideStep_(ctx, row, ix, cycle, cfg, voteCycle);
  }
  // civic.55: the Cycle the run counts from — VoteCycle, or (a pass the signature governs) when she signed or the
  // council carried her veto; 0 while she has not answered.
  var start = civicMotionStart_(cfg, {
    status: st, voteCycle: voteCycle,
    mayoral: ix.mayoral >= 0 ? row[ix.mayoral] : '', mayoralCycle: ix.mayoralCycle >= 0 ? row[ix.mayoralCycle] : '',
    overrideOutcome: ix.overrideOutcome >= 0 ? row[ix.overrideOutcome] : '', overrideVoteCycle: ix.overrideVoteCycle >= 0 ? row[ix.overrideVoteCycle] : ''
  });

  if (st === 'passed' && voteCycle > 0 && !start) {
    // a pass she has not answered: nothing lands; past the floor window it closes (approved 2026-12-17)
    if (cfg.floorCycles > 0 && cycle - voteCycle > cfg.floorCycles) {
      row[ix.status] = 'resolved';
      if (ix.outcome >= 0) row[ix.outcome] = 'LAPSED-UNSIGNED';
      if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
      if (ix.notes >= 0) row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': passed at C' + voteCycle +
        ' and never signed or vetoed by the Mayor in ' + (cycle - voteCycle) + ' Cycles — closed, nothing landed.');
      out.changed = true;
      out.log = 'motion unsigned ' + (cycle - voteCycle) + ' Cycles (limit ' + cfg.floorCycles + ') -> resolved';
    }
    return out;
  }

  if (st === 'passed' || st === 'failed') {
    // civic.51 M20 (3): a motion that has stood up is a place now — it is never closed here, switch on or off.
    if (st === 'passed' && ix.stage >= 0 && String(row[ix.stage] == null ? '' : row[ix.stage]).trim() === 'Standing') return out;
    if (start > 0 && cycle - start >= mold.run) {
      // civic.51 M20 (3) (builder 2026-12-01: "some initiatives will be short lived , some will become ever present"):
      // a passed motion whose kind leaves a place stands up when its run is over, instead of closing. Off (World_Config
      // civicStandStartCycle 0), a kind with no stand row (an event), a fail, or a pass the city paid nothing toward:
      // it closes as before.
      var standStart = civicStandStart_(ctx);
      if (st === 'passed' && standStart > 0 && cycle >= standStart && ix.stage >= 0) {
        var stands = civicMoldStands_(ctx);
        var stand = Object.prototype.hasOwnProperty.call(stands, moldKey) ? stands[moldKey] : null;
        var paidTotal = ix.budgetTotal >= 0 ? Number(row[ix.budgetTotal]) : NaN, paidRem = ix.budgetRemaining >= 0 ? Number(row[ix.budgetRemaining]) : NaN;
        if (stand && paidTotal > 0 && paidRem > 0) {
          var su = civicStandUp_(ctx, row, ix, cycle, moldKey, mold, stand);
          if (su.error) { out.error = su.error; return out; }
          out.changed = true;
          out.log = su.log;
          return out;
        }
      }
      row[ix.status] = 'resolved';
      if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
      if (ix.notes >= 0) row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': its ' + mold.run + '-Cycle run is over.');
      out.changed = true;
      out.log = 'motion run over (' + st + ' at C' + voteCycle + (start !== voteCycle ? ', landing from C' + start : '') + ', run ' + mold.run + ') -> resolved';
    }
    return out;
  }

  var tally = civicCountBallots_(row[ix.ballots]);
  if (tally.error) { out.error = tally.error; return out; }
  var dated = voteCycle >= 1 && voteCycle <= cycle;     // false: undated, or dated for a later fire
  // too few YES + NO and a seat still to hear from: the vote waits. All nine cast (abstentions count as cast) and
  // the vote is held on what was cast — a motion can never wait on a seat that has already answered.
  var short = tally.yes + tally.no < cfg.votesNeeded && tally.yes + tally.no + tally.abstain < 9;
  // builder 2026-12-01 ("set an number of weeks before it dies"): a motion still not voted civicMotionFloorCycles
  // Cycles after its proposal leaves the floor. It was never rejected, so it closes 'resolved' with Outcome
  // LAPSED — not 'failed', which would land the fail line. The Ballots cell stays: who did not answer is the record.
  var proposed = ix.proposedCycle >= 0 ? civicCycleCell_(row[ix.proposedCycle]).n : 0;
  if (cfg.floorCycles > 0 && proposed >= 1 && cycle - proposed > cfg.floorCycles && (!dated || short)) {
    row[ix.status] = 'resolved';
    if (ix.outcome >= 0) row[ix.outcome] = 'LAPSED';
    if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
    if (ix.notes >= 0) row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': off the floor without a vote — ' +
      (tally.yes + tally.no) + ' ballot(s) cast in ' + (cycle - proposed) + ' Cycles, ' + cfg.votesNeeded + ' needed. ' + tally.rollCall);
    out.changed = true;
    out.log = 'motion lapsed: ' + (tally.yes + tally.no) + ' ballot(s) in ' + (cycle - proposed) + ' Cycles (limit ' + cfg.floorCycles + ') -> resolved';
    return out;
  }
  if (!dated) return out;
  if (short) {
    // said once, at the fire it was dated for; the floor re-dates it when it asks again
    if (voteCycle === cycle && ix.notes >= 0) {
      row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': vote not held — ' + (tally.yes + tally.no) +
        ' ballot(s) cast, ' + cfg.votesNeeded + ' needed. ' + tally.rollCall);
      out.changed = true;
    }
    out.log = 'motion not held: ' + (tally.yes + tally.no) + ' ballot(s), ' + cfg.votesNeeded + ' needed';
    return out;
  }
  var passed = tally.yes >= cfg.votesNeeded;
  row[ix.status] = passed ? 'passed' : 'failed';
  if (ix.outcome >= 0) row[ix.outcome] = passed ? 'PASSED' : 'FAILED';
  row[ix.voteCycle] = cycle;
  if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  if (ix.notes >= 0) {
    row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': ' + (passed ? 'Passed ' : 'Failed ') +
      tally.yes + '-' + tally.no + (voteCycle < cycle ? ' (dated C' + voteCycle + ', held now)' : '') + '. ' + tally.rollCall);
  }
  out.changed = true;
  out.log = 'motion ' + (passed ? 'PASSED ' : 'FAILED ') + tally.yes + '-' + tally.no + ' by recorded ballots';
  return out;
}

/**
 * civic.55 — a vetoed motion at its override vote. The council's override ballots (OverrideBallots, the nine
 * seats) are counted once OverrideVoteCycle is this fire or behind it: civicMotionOverrideVotes YES carry it —
 * Status back to passed, OverrideOutcome PASSED, its run counts from this fire. Held and short: closed
 * (resolved, Outcome VETOED), nothing lands, no failed line. Too few ballots with a seat still to hear from:
 * it waits (the floor re-dates it), and past the floor window from its vote it closes as vetoed.
 */
function civicMotionOverrideStep_(ctx, row, ix, cycle, cfg, voteCycle) {
  var out = { changed: false };
  if (ix.overrideBallots < 0 || ix.overrideVoteCycle < 0) { out.error = 'vetoed, and the tracker has no OverrideBallots / OverrideVoteCycle column'; return out; }
  var tally = civicCountBallots_(row[ix.overrideBallots]);
  if (tally.error) { out.error = 'override ballots: ' + tally.error; return out; }
  var need = cfg.sign.overrideVotes;
  var ovc = civicCycleCell_(row[ix.overrideVoteCycle]).n;
  // held as the council's own vote is (civicMotionStep_): once YES + NO reach the votes needed, or all nine have
  // answered, the override is counted on what was cast (agy 12-17 F5)
  var short = tally.yes + tally.no < need && tally.yes + tally.no + tally.abstain < 9;
  var close = function (why, logLine) {
    row[ix.status] = 'resolved';
    if (ix.outcome >= 0) row[ix.outcome] = 'VETOED';
    if (ix.overrideOutcome >= 0) row[ix.overrideOutcome] = 'FAILED';
    if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
    if (ix.notes >= 0) row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': ' + why);
    out.changed = true; out.log = logLine;
    return out;
  };
  if (cfg.floorCycles > 0 && voteCycle >= 1 && cycle - voteCycle > cfg.floorCycles && (!(ovc >= 1 && ovc <= cycle) || short)) {
    return close('the veto stands — no override vote held in ' + (cycle - voteCycle) + ' Cycles. ' + tally.rollCall,
      'veto stands: override not held in ' + (cycle - voteCycle) + ' Cycles -> resolved');
  }
  if (!(ovc >= 1 && ovc <= cycle)) return out;
  if (short) { out.log = 'override not held: ' + tally.yes + ' yes, ' + need + ' needed, seats still to answer'; return out; }
  if (tally.yes >= need) {
    row[ix.status] = 'passed';
    if (ix.overrideOutcome >= 0) row[ix.overrideOutcome] = 'PASSED';
    row[ix.overrideVoteCycle] = cycle;
    if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
    if (ix.notes >= 0) row[ix.notes] = civicAppendLine_(row[ix.notes], 'Cycle ' + cycle + ': the council overrode the Mayor\'s veto ' +
      tally.yes + '-' + tally.no + '. ' + tally.rollCall);
    out.changed = true;
    out.log = 'veto OVERRIDDEN ' + tally.yes + '-' + tally.no;
    return out;
  }
  return close('the veto stands — override ' + tally.yes + '-' + tally.no + ', ' + need + ' needed. ' + tally.rollCall,
    'veto stands ' + tally.yes + '-' + tally.no + ' (' + need + ' needed) -> resolved');
}

function civicAppendLine_(cell, line) {
  var prior = String(cell == null ? '' : cell);
  return prior + (prior ? '\n' : '') + line;
}

/**
 * civic.51 — the Ballots cell → { yes, no, abstain, noCall, rollCall } or { error }.
 * A blank cell is zero ballots. Each office counts once (object keys); an office id that is
 * not a council seat, or a vote outside the four words, is an error — never a silent zero.
 */
function civicCountBallots_(cell) {
  var raw = String(cell == null ? '' : cell).trim();
  var out = { yes: 0, no: 0, abstain: 0, noCall: 0, rollCall: 'No ballots recorded.' };
  if (!raw) return out;
  var obj;
  try { obj = JSON.parse(raw); } catch (e) { return { error: 'Ballots cell is not JSON' }; }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: 'Ballots cell is not an office → vote object' };
  var offices = Object.keys(obj).sort();
  var parts = [];
  for (var i = 0; i < offices.length; i++) {
    var office = offices[i];
    if (!/^COUNCIL-D[1-9]$/.test(office)) return { error: 'Ballots names "' + office + '", not a council seat' };
    var v = String(obj[office] == null ? '' : obj[office]).trim().toUpperCase();
    if (v === 'YES') out.yes++;
    else if (v === 'NO') out.no++;
    else if (v === 'ABSTAIN') out.abstain++;
    else if (v === 'NO-CALL') out.noCall++;
    else return { error: 'Ballots carries "' + v + '" for ' + office };
    parts.push(office.replace('COUNCIL-', '') + ' ' + v.toLowerCase());
  }
  if (parts.length) out.rollCall = parts.join(', ') + '.';
  return out;
}

function civicTrackerUnreadable_(rows, ix) {
  var bad = [];
  var show = function (v) { return '"' + String(v === null || v === undefined ? '' : v) + '"'; };
  for (var v = 0; v < rows.length; v++) {
    var row = rows[v];
    var id = String(row[ix.id] == null ? '' : row[ix.id]).trim(), nm = String(row[ix.name] == null ? '' : row[ix.name]).trim();
    if (!id && !nm) continue;
    var key = id || nm;
    var st = String(row[ix.status] == null ? '' : row[ix.status]).trim().toLowerCase();
    if (!CIVIC_TRACKER_STATUS_[st]) bad.push({ row: v, text: key + ': Status ' + show(row[ix.status]) });
    if (!civicCycleCell_(row[ix.voteCycle]).ok) bad.push({ row: v, text: key + ': VoteCycle ' + show(row[ix.voteCycle]) });
    if (ix.renewVote >= 0 && !civicCycleCell_(row[ix.renewVote]).ok) bad.push({ row: v, text: key + ': RenewalVoteCycle ' + show(row[ix.renewVote]) });
    if (CIVIC_TRACKER_OPEN_STATUS_[st]) {
      var ty = String(row[ix.type] == null ? '' : row[ix.type]).trim().toLowerCase();
      if (ty && !CIVIC_TRACKER_TYPE_[ty]) bad.push({ row: v, text: key + ': Type ' + show(row[ix.type]) });
    }
    // A vetoed row carries its override date. Not an education row: the council
    // cannot override there and the override loop blanks its date (civic.43 Task 3).
    if (st === 'vetoed' && !isBoardDomain_(ix.policyDomain >= 0 ? row[ix.policyDomain] : '')) {
      if (ix.overrideVoteCycle < 0) { bad.push({ row: v, text: key + ': vetoed and the tracker has no OverrideVoteCycle column' }); continue; }
      var oc = civicCycleCell_(row[ix.overrideVoteCycle]);
      if (!oc.ok || oc.n < 1) bad.push({ row: v, text: key + ': vetoed with OverrideVoteCycle ' + show(row[ix.overrideVoteCycle]) });
    }
  }
  return bad;
}

/**
 * Main entry point - process initiatives for current cycle
 */
function runCivicInitiativeEngine_(ctx) {

  var ss = ctx.ss;
  // v1.5 FIX: Use deterministic RNG from context
  var rng = safeRand_(ctx);

  // engine.119: no runtime create — the manual seedInitiativeTracker() path still
  // builds the tab; the cycle requires it.
  var sheet = requireTab_(ss, 'Initiative_Tracker');
  
  var S = ctx.summary;
  var cycle = S.cycleId || ctx.config.cycleCount || 0;
  
  // Get council state
  var councilState = getCouncilState_(ctx);
  // civic.43 Task 3 (builder 2026-10-04 02:22: "the board owns the education initiatives").
  // An initiative whose PolicyDomain is `education` is voted by the BOARD-OUSD-* rows,
  // not the council: no factions, every member votes as an unnamed IND (sentiment +
  // the affected-hood swing, clamped 0.15–0.85), 4 of 7 passes, no mayoral veto, no
  // council override. Every other domain is unchanged. No board seated (Task 2 writes
  // the rows after the C110 smoke) → the vote is DELAYED with the cause in Notes —
  // never a fallback to the council. The board state is built on the first education
  // vote of the fire and never otherwise.
  var boardState = null;
  function voteBodyFor_(policyDomain) {
    if (!isBoardDomain_(policyDomain)) return { state: councilState, opts: null, named: true };
    boardState = boardState || getBoardState_(ctx, BOARD_OUSD_PREFIX_);
    return { state: boardState, opts: BOARD_OUSD_VOTE_, named: false };
  }

  // Get city sentiment for swing vote calculations
  var dynamics = S.cityDynamics || { sentiment: 0 };
  var sentiment = dynamics.sentiment || 0;

  // v1.3: Load neighborhood demographics for vote influence
  var neighborhoodDemographics = {};
  if (typeof getNeighborhoodDemographics_ === 'function') {
    neighborhoodDemographics = getNeighborhoodDemographics_(ss);
  }

  // Initialize tracking
  S.initiativeEvents = S.initiativeEvents || [];
  S.votesThisCycle = [];
  S.grantsThisCycle = [];
  
  // Read initiatives
  var data = sheet.getDataRange().getValues();
  // civic.38 Task 4 step 1: the six stage columns self-arm here, before anything
  // indexes the header. Deliberately NOT in `required` below — that check aborts
  // the whole engine, and a missing stage column is this function's to fix.
  if (data.length >= 1 && ensureInitiativeStageColumns_(sheet, data[0])) {
    data = sheet.getDataRange().getValues();
  }
  // engine.255 Task 1: budget columns self-arm the same way, then back-fill once
  // from the Budget string (only blank cells are ever written).
  if (data.length >= 1 && ensureInitiativeBudgetColumns_(sheet, data[0])) {
    data = sheet.getDataRange().getValues();
  }
  // Initiatives in the World Job 3: the build clock column, same self-arm class.
  if (data.length >= 1 && ensureInitiativeBuildColumns_(sheet, data[0])) {
    data = sheet.getDataRange().getValues();
  }
  // Initiatives in the World Job 4: the Business_Ledger link column, same self-arm class.
  if (data.length >= 1 && ensureInitiativeLinkColumns_(sheet, data[0])) {
    data = sheet.getDataRange().getValues();
  }
  // Initiatives in the World Job 6: the renewal vote's own columns, same self-arm class.
  if (data.length >= 1 && ensureInitiativeRenewalColumns_(sheet, data[0])) {
    data = sheet.getDataRange().getValues();
  }
  if (data.length >= 2 && backfillInitiativeBudgets_(sheet, data[0], data.slice(1)).changed > 0) {
    data = sheet.getDataRange().getValues();
  }
  if (data.length >= 2 && backfillInitiativeBizLinks_(sheet, data[0], data.slice(1)).changed > 0) {
    data = sheet.getDataRange().getValues();
  }
  // engine.260: authored tracked-hire openings, seeded once per approved+linked row.
  if (data.length >= 2 && backfillInitiativeOpenSlots_(ctx, sheet, data[0], data.slice(1)).changed > 0) {
    data = sheet.getDataRange().getValues();
  }
  if (data.length < 2) {
    Logger.log('civicInitiativeEngine: No initiatives to process');
    return;
  }

  var header = data[0];
  var rows = data.slice(1);
  // engine.260: publish this cycle's open civic-hire slots for runCareerEngine_
  // (Phase5-Career runs after Phase5-Initiatives, same cycle — godWorldEngine2.js).
  publishCivicOpenSlots_(ctx, header, rows);
  
  var idx = function(name) { return header.indexOf(name); };
  
  var iID = idx('InitiativeID');
  var iName = idx('Name');
  var iType = idx('Type');
  var iStatus = idx('Status');
  var iBudget = idx('Budget');
  var iVoteReq = idx('VoteRequirement');
  var iVoteCycle = idx('VoteCycle');
  var iProjection = idx('Projection');
  var iFaction = idx('LeadFaction');
  var iOpposition = idx('OppositionFaction');
  var iSwingVoter = idx('SwingVoter');
  var iSwingVoter2 = idx('SwingVoter2');           // v1.1
  var iSwingVoter2Lean = idx('SwingVoter2Lean');   // v1.1
  var iOutcome = idx('Outcome');
  var iConsequences = idx('Consequences');
  var iNotes = idx('Notes');
  var iLastUpdated = idx('LastUpdated');
  var iAffectedNeighborhoods = idx('AffectedNeighborhoods');  // v1.3
  var iPolicyDomain = idx('PolicyDomain');  // v1.6: Explicit domain override
  var iMayoralAction = idx('MayoralAction');       // v1.7
  var iMayoralActionCycle = idx('MayoralActionCycle');  // v1.7
  var iVetoReason = idx('VetoReason');             // v1.7
  var iOverrideVoteCycle = idx('OverrideVoteCycle');  // v1.7
  var iOverrideOutcome = idx('OverrideOutcome');   // v1.7
  var iImplementationPhase = idx('ImplementationPhase');  // v1.9 (S199 G-R11) — phase-transition reschedule
  var iNextActionCycle = idx('NextActionCycle');          // v1.9 (S199 G-R11) — names the future cycle for the vote
  // civic.38 Task 4 — the stage model's columns (self-armed above; all optional here).
  var stageIx = {
    stage: idx('Stage'), lastStageChange: idx('LastStageChangeCycle'), lastWork: idx('LastWorkCycle'),
    status: iStatus, mayoralAction: iMayoralAction, phase: iImplementationPhase,
    policyDomain: iPolicyDomain, lastUpdated: iLastUpdated, id: iID, name: iName,
    baseline: idx('StageBaseline'), hold: idx('StageHold'), hoods: iAffectedNeighborhoods,
    priorPhase: idx('PriorPhase'),
    opens: idx('OpensCycle'), voteCycle: iVoteCycle,  // Job 3 — the build clock
    milestone: idx('MilestoneNotes'),                 // Job 3 — the open is written, not silent
    nextAction: idx('NextScheduledAction'), nextActionCycle: iNextActionCycle  // engine.322 — a move retires the pre-move line
  };

  // v1.2: Required header validation to prevent silent write failures
  var required = ['InitiativeID', 'Name', 'Type', 'Status', 'VoteCycle',
                  'VoteRequirement', 'Projection', 'LeadFaction',
                  'OppositionFaction', 'SwingVoter', 'Outcome',
                  'Consequences', 'LastUpdated'];
  for (var h = 0; h < required.length; h++) {
    if (idx(required[h]) < 0) {
      Logger.log('civicInitiativeEngine: Initiative_Tracker missing required header: ' + required[h]);
      return;  // Abort to prevent silent failures
    }
  }
  // infrastructure.22: the veto / signing / override paths write these five unguarded; a missing column made
  // row[-1] = ... a silent loss of the mayor's action. Refused by name before any row moves.
  var vetoCols22 = { MayoralAction: iMayoralAction, MayoralActionCycle: iMayoralActionCycle, VetoReason: iVetoReason,
                     OverrideVoteCycle: iOverrideVoteCycle, OverrideOutcome: iOverrideOutcome };
  var vetoAbsent22 = [];
  for (var vk22 in vetoCols22) if (vetoCols22.hasOwnProperty(vk22) && vetoCols22[vk22] < 0) vetoAbsent22.push(vk22);
  if (vetoAbsent22.length) throw new Error('runCivicInitiativeEngine_: Initiative_Tracker missing ' + vetoAbsent22.join(', '));

  var updated = false;

  // v2.0 (engine.138 / G-PF19): the old log line said "Processed N initiatives"
  // where N was S.initiativeEvents.length — decisions that RESOLVED, not rows
  // looked at. On C105 that printed "Processed 0" against six live rows and
  // read as "the engine cannot see the tracker," when in fact it saw all six
  // and correctly resolved none. Count the three distinct quantities so the
  // line can never be read as scope again.
  var examined = 0;   // rows entering the loop
  var inScope = 0;    // rows still in an open lifecycle (past the skip gates)

  // civic.51 (builder 2026-11-29: "nothing should break a cycle run"; "broken code is
  // left running in my project since you can apply a way for it to pass"): a row
  // with a cell this engine cannot read is not processed this fire, says so on
  // Engine_Errors naming the cell, and every other initiative runs. Each of these
  // used to fall through every test below with no line written — a Status with an
  // unknown word matched nothing, a VoteCycle typed as `C118` read as undated, a
  // Type outside the list was voted as a council bill. The fire is never stopped.
  var unreadableRow = {};
  var badCells = civicTrackerUnreadable_(rows, {
    id: iID, name: iName, status: iStatus, type: iType, voteCycle: iVoteCycle, overrideVoteCycle: iOverrideVoteCycle,
    policyDomain: iPolicyDomain, renewVote: idx('RenewalVoteCycle')
  });
  for (var bc = 0; bc < badCells.length; bc++) {
    unreadableRow[badCells[bc].row] = true;
    var unreadableErr = new Error('civicInitiativeEngine: ' + badCells[bc].text +
      ' — the engine cannot read this cell; this initiative is not processed this fire, every other one is');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-Initiatives', unreadableErr);
    else Logger.log(unreadableErr.message);   // the Node suites load this file without the engine's error log
  }

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];

    var initId = String(row[iID] == null ? '' : row[iID]).trim();
    var name = String(row[iName] == null ? '' : row[iName]).trim();

    // v2.0: getDataRange() returns the USED range, so a formatted-but-empty
    // trailing row reaches here. Counting one would inflate `Examined` and
    // mask the single shape this line exists to expose — an emptied tracker
    // printing `Examined 0`. Behaviour is unchanged for real rows: a blank row
    // already fell through every gate below ('' is in no skip list, and both
    // auto-advance branches require voteCycle > 0).
    if (!initId && !name) continue;
    if (unreadableRow[r]) continue;   // civic.51: said on Engine_Errors above

    examined++;
    var type = (row[iType] || 'vote').toString().trim().toLowerCase() || 'vote';
    // civic.51 motions: a motion row has ONE path — its nine recorded ballots are
    // counted on its date, its mold runs, it closes. It never reaches the stage
    // step, the clock hold, the dice, the veto or the ripple below, in any Status.
    if (type === 'motion') {
      var motionStep = civicMotionStep_(ctx, row, {
        id: iID, name: iName, status: iStatus, voteCycle: iVoteCycle, outcome: iOutcome,
        notes: iNotes, lastUpdated: iLastUpdated, ballots: idx('Ballots'), mold: idx('Mold'), proposedCycle: idx('ProposedCycle'),
        // M20 (3): what the stand-up reads and writes
        stage: idx('Stage'), lastStageChange: idx('LastStageChangeCycle'), bizId: idx('BizID'), openSlots: idx('OpenTrackedSlots'),
        hoods: iAffectedNeighborhoods, budgetTotal: idx('BudgetTotal'), budgetRemaining: idx('BudgetRemaining'),
        // civic.55: her signature, and the council's answer to a veto
        mayoral: idx('MayoralAction'), mayoralCycle: idx('MayoralActionCycle'), overrideBallots: idx('OverrideBallots'),
        overrideVoteCycle: idx('OverrideVoteCycle'), overrideOutcome: idx('OverrideOutcome')
      }, cycle);
      if (motionStep.error) {
        var motionErr = new Error('civicInitiativeEngine: ' + (initId || name) + ' — ' + motionStep.error + '; this motion is not processed this fire');
        if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-Initiatives', motionErr); else Logger.log(motionErr.message);
      }
      if (motionStep.changed) { rows[r] = row; updated = true; }
      if (motionStep.log) Logger.log('civicInitiativeEngine: ' + (initId || name) + ' ' + motionStep.log);
      continue;
    }
    var status = (row[iStatus] || '').toString().trim().toLowerCase();
    var voteCycle = civicCycleCell_(row[iVoteCycle]).n;
    var voteReq = row[iVoteReq] || '5-4';
    var projection = row[iProjection] || '';
    var leadFaction = row[iFaction] || '';
    var opposition = row[iOpposition] || '';
    var swingVoter = row[iSwingVoter] || '';
    var swingVoter2 = iSwingVoter2 >= 0 ? (row[iSwingVoter2] || '') : '';           // v1.1
    var swingVoter2Lean = iSwingVoter2Lean >= 0 ? (row[iSwingVoter2Lean] || '') : ''; // v1.1
    
    // civic.38 Task 4: the stage handler sits above both skip gates so a signed or
    // override-passed row from an earlier fire still reaches it (plan ruling 6).
    // No-op on a blank Stage — every legacy row.
    if (applyCivicStageStep_(ctx, row, stageIx, cycle)) {
      rows[r] = row;
      updated = true;
    }
    var isStagedRow = stageIx.stage >= 0 && !!String(row[stageIx.stage] == null ? '' : row[stageIx.stage]).trim();

    // Skip resolved or inactive (v1.7: added veto-related statuses)
    if (status === 'resolved' || status === 'failed' || status === 'inactive' ||
        status === 'override-passed' || status === 'override-failed') {
      continue;
    }

    // v1.7: Skip passed initiatives that have been signed (mayoral action complete)
    // v2.1 (S410, builder call): hold the clock BEFORE skipping. A signed row is
    // out of this engine's scope but still on the approval clock —
    // updateCivicApprovalRatings_ scores NextActionCycle on every named row —
    // and nothing in-cycle can advance it, so it is exactly "a row the engine
    // has no path to move". Skipped un-held, INIT-002/INIT-006 sat at 105 and
    // scored the Mayor silence every cycle (−6 −3) until the chain re-armed them.
    if (status === 'passed' && initiativeVoted_(status, row[iMayoralAction], iPolicyDomain >= 0 ? row[iPolicyDomain] : '')) {
      // civic.38 ruling 2: a staged row has one clock (the stage model's) — the
      // ENGINE-CLOCK hold has nothing to detect there and writes machine state
      // into Notes. Legacy rows keep it.
      if (!isStagedRow && applyEngineClockHold_(ctx, row, cycle, false, initId, iNextActionCycle, iNotes, iLastUpdated)) {
        rows[r] = row;
        updated = true;
      }
      continue;
    }

    inScope++;

    // v1.5 FIX: Re-check delayed initiatives each cycle
    // Delayed initiatives should try again - don't stay stuck forever
    if (status === 'delayed') {
      // Update VoteCycle to current cycle to retry
      row[iVoteCycle] = cycle;
      voteCycle = cycle;
      row[iStatus] = 'pending-vote';  // Reset to pending-vote to allow re-attempt
      status = 'pending-vote';
      rows[r] = row;
      updated = true;
      Logger.log('civicInitiativeEngine: Retrying delayed initiative ' + initId);
    }

    // v1.9 (S199 G-R11): Phase-transition reschedule.
    // When an initiative completes a non-vote-resolving phase (e.g., visioning)
    // and is flagged vote-ready with a future NextActionCycle, the engine must
    // schedule the council vote by bumping VoteCycle and flipping Status into
    // the active lifecycle. Without this, vote-ready initiatives sit with a
    // stale VoteCycle (set during the prior phase) and the line-204 trigger
    // never fires — vote silently no-ops every cycle.
    //
    // Trigger: status='visioning-complete' + ImplementationPhase='vote-ready'
    // + NextActionCycle > cycle. Writes VoteCycle=NextActionCycle, Status=active.
    // Existing auto-bump at the bottom of the loop catches active→pending-vote
    // when voteCycle === cycle+1; existing line-204 trigger fires the resolver
    // at the scheduled cycle.
    //
    // Bug class is broader than "follow-up votes" — covers any vote that needs
    // a fresh schedule after a non-vote-resolving phase transition (visioning
    // complete, failed→re-vote, conditional→ratification). Engine currently
    // wires only the visioning-complete case; failed→re-vote and ratification
    // can be added when those flows surface a real schedule signal.
    // civic.38 step 2: a staged row's vote is scheduled by the petition / call-vote
    // path, never by NextActionCycle — the v1.9 reschedule is legacy-only.
    if (!isStagedRow && status === 'visioning-complete' &&
        iImplementationPhase >= 0 && iNextActionCycle >= 0) {
      var implPhase = (row[iImplementationPhase] || '').toString().toLowerCase();
      var nextCycle = Number(row[iNextActionCycle]) || 0;
      // Inclusive comparison (>=) so a row that entered the current cycle with
      // NextActionCycle === cycle (e.g., scheduled at a prior cycle but never
      // rescheduled because v1.9 hadn't shipped yet — INIT-003 Transit Hub at
      // C94) still fires. Same-cycle path: writes voteCycle = cycle, the
      // line-204 trigger fires immediately downstream, no auto-bump needed.
      if (implPhase === 'vote-ready' && nextCycle >= cycle) {
        var prevVoteCycle = voteCycle;
        row[iVoteCycle] = nextCycle;
        row[iStatus] = 'active';
        row[iLastUpdated] = ctx.now;
        if (iNotes >= 0) {
          var existingNotes = row[iNotes] || '';
          row[iNotes] = existingNotes + (existingNotes ? '\n' : '') +
                        'Cycle ' + cycle + ': Vote scheduled C' + nextCycle +
                        ' (visioning-complete + vote-ready phase transition; was VoteCycle=' +
                        prevVoteCycle + ').';
        }
        rows[r] = row;
        updated = true;
        Logger.log('civicInitiativeEngine: ' + name + ' scheduled vote C' + nextCycle +
                   ' (was VoteCycle=' + prevVoteCycle + ', status=visioning-complete)');
        // Update local vars so the same-cycle auto-advance below sees new state
        status = 'active';
        voteCycle = nextCycle;
      }
    }

    // v2.0 (G-PF33): hold the clock for a row the engine cannot advance. Runs
    // AFTER the v1.9 reschedule so `status`/`voteCycle` reflect any bump it
    // made, and BEFORE the vote trigger so a row the engine is about to resolve
    // is left alone. (v2.1: body lives in applyEngineClockHold_ so the signed
    // skip above can share it.)
    // civic.51: a vote dated for this fire is held at this fire. The Sunday fold
    // stamps VoteCycle = cycle+1 on a `vote-scheduled` write (applyTrackerUpdates
    // G-PREP1) and leaves Status `proposed` unless the same write asks for
    // pending-vote; the proximity ladder at the bottom of this loop needs two
    // fires (proposed -> active -> pending-vote) and the stamp gives it one, so
    // the row turned `active` on its vote date and the date was behind it for
    // good (INIT-009, VoteCycle 118). Exact date only: an undated proposal
    // (voteCycle 0) and a future date are untouched.
    // An overdue date is held at the first fire that sees it: the proximity ladder
    // took any date within three Cycles, behind as well as ahead, so a row dated
    // C117 met at C118 turned `active` and never voted; an `active` / `pending-vote`
    // row whose date had passed sat the same way. The date is rewritten to the fire
    // that holds the vote and the note keeps the date it was owed.
    if ((status === 'proposed' || status === 'active' || status === 'pending-vote') && voteCycle > 0 && voteCycle < cycle) {
      if (iNotes >= 0) {
        var owedNotes = row[iNotes] || '';
        row[iNotes] = owedNotes + (owedNotes ? '\n' : '') + 'Cycle ' + cycle + ': vote dated C' + voteCycle + ' was not held — held now.';
      }
      Logger.log('civicInitiativeEngine: ' + initId + ' ' + status + ' with VoteCycle ' + voteCycle + ' behind this fire (C' + cycle + ') — overdue vote held now');
      row[iVoteCycle] = cycle;
      voteCycle = cycle;
      rows[r] = row;
      updated = true;
    }
    if (status === 'proposed' && voteCycle > 0 && voteCycle === cycle) {
      row[iStatus] = 'pending-vote';
      status = 'pending-vote';
      rows[r] = row;
      updated = true;
      Logger.log('civicInitiativeEngine: ' + initId + ' proposed with VoteCycle ' + voteCycle + ' = this fire — vote held now');
    }

    var engineWillAct = (voteCycle === cycle && (status === 'active' || status === 'pending-vote'));
    if (!isStagedRow && applyEngineClockHold_(ctx, row, cycle, engineWillAct, initId, iNextActionCycle, iNotes, iLastUpdated)) {
      rows[r] = row;
      updated = true;
    }

    // Check if this cycle triggers a vote or decision
    if (voteCycle === cycle && (status === 'active' || status === 'pending-vote')) {
      
      var result;
      
      // v1.3: Get affected neighborhoods for demographic influence
      var affectedNeighborhoods = [];
      if (iAffectedNeighborhoods >= 0 && row[iAffectedNeighborhoods]) {
        affectedNeighborhoods = String(row[iAffectedNeighborhoods]).split(',').map(function(n) {
          return n.trim();
        }).filter(function(n) { return n !== ''; });
      }

      // v1.6: Include PolicyDomain if set
      var policyDomain = iPolicyDomain >= 0 ? (row[iPolicyDomain] || '').toString().trim() : '';
      if (type === 'grant' || type === 'federal-grant' || type === 'external') {
        result = resolveExternalDecision_(ctx, row, header, sentiment, rng);
      } else if (type === 'visioning' || type === 'input') {
        result = resolveVisioningPhase_(ctx, row, header);
      } else {
        // 'vote' / 'council-vote' / 'program' (CIVIC_TRACKER_BODY_VOTE_TYPE_) — no
        // other Type reaches here: a row with one is not processed (civicTrackerUnreadable_).
        // civic.43 Task 3: an education initiative is the school board's vote — the
        // row's named swing voters are council members and do not apply.
        var body = voteBodyFor_(policyDomain);
        var swingInfo = body.named
          ? { primary: swingVoter, secondary: swingVoter2, secondaryLean: swingVoter2Lean }   // v1.3
          : { primary: '', secondary: '', secondaryLean: '' };
        var demoContext = {
          demographics: neighborhoodDemographics,
          affectedNeighborhoods: affectedNeighborhoods,
          initiativeType: type,
          initiativeName: name,
          policyDomain: policyDomain  // v1.6
        };
        result = resolveCouncilVote_(ctx, row, header, body.state, sentiment, swingInfo, demoContext, rng, body.opts);
      }
      
      // A council pass goes to the veto roll, which reads the margin off the counts.
      // A pass without them is not written: the row stays as it was, says so on
      // Engine_Errors, and the loop goes on — nothing is half-recorded, nothing stops.
      if (result && CIVIC_TRACKER_BODY_VOTE_TYPE_[type] && result.outcome === 'PASSED' && !result.board &&
          !(typeof result.yesVotes === 'number' && typeof result.noVotes === 'number' && isFinite(result.yesVotes) && isFinite(result.noVotes))) {
        var countsErr = new Error('civicInitiativeEngine: ' + initId + ' passed with no yes/no counts on the vote result — not recorded this fire');
        if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-Initiatives', countsErr); else Logger.log(countsErr.message);
        continue;
      }

      // Update row with result
      if (result) {
        row[iStatus] = result.status;
        row[iOutcome] = result.outcome;
        row[iConsequences] = result.consequences;
        row[iLastUpdated] = ctx.now;

        if (iNotes >= 0 && result.notes) {
          var existingNotes = row[iNotes] || '';
          row[iNotes] = existingNotes + (existingNotes ? '\n' : '') +
                        'Cycle ' + cycle + ': ' + result.notes;
        }

        rows[r] = row;
        updated = true;

        // Track for summary
        S.initiativeEvents.push({
          id: initId,
          name: name,
          type: type,
          outcome: result.outcome,
          voteCount: result.voteCount || null,
          cycle: cycle
        });

        if (CIVIC_TRACKER_BODY_VOTE_TYPE_[type]) {
          var voteEvent = {
            name: name,
            outcome: result.outcome,
            voteCount: result.voteCount,
            swingVoters: result.swingVoters || [],  // v1.1: Array of swing voter results
            swingVoted: result.swingVoted           // Legacy field
          };
          if (result.board) voteEvent.body = result.board;   // civic.43 Task 3: a board vote names its body; council events keep their shape
          S.votesThisCycle.push(voteEvent);
        } else if (type === 'grant' || type === 'federal-grant') {
          S.grantsThisCycle.push({
            name: name,
            outcome: result.outcome
          });
        }

        // v1.7: Check for mayoral veto if vote passed. civic.43 Task 3: a school
        // board vote is not the mayor's to veto (and the council cannot override it).
        if (CIVIC_TRACKER_BODY_VOTE_TYPE_[type] && result.outcome === 'PASSED' && !result.board) {
          var vetoData = checkMayoralVeto_(ctx, row, header, result, rng);

          if (vetoData && vetoData.vetoed) {
            // Mayor vetoes
            row[iStatus] = 'vetoed';
            row[iMayoralAction] = 'vetoed';
            row[iMayoralActionCycle] = cycle;
            row[iVetoReason] = vetoData.vetoReason;
            row[iOverrideVoteCycle] = vetoData.overrideScheduled;

            if (iNotes >= 0) {
              var notes = row[iNotes] || '';
              row[iNotes] = notes + (notes ? '\n' : '') +
                            'Cycle ' + cycle + ': VETOED by Mayor ' + vetoData.mayorName +
                            ' - ' + vetoData.vetoReason;
            }

            rows[r] = row;
            generateVetoStoryHook_(ctx, row, header, vetoData);

            Logger.log('civicInitiativeEngine: ' + name + ' VETOED by mayor. Override scheduled Cycle ' + vetoData.overrideScheduled);

            // Skip consequences - initiative is vetoed
            continue;  // Don't apply consequences yet
          } else {
            // Mayor signs
            row[iMayoralAction] = 'signed';
            row[iMayoralActionCycle] = cycle;
            // civic.38 Task 4: Proposed -> Funded lands at the fire that passed the
            // bill, so LastStageChangeCycle is the vote Cycle and the week's work
            // (stamped with this same Cycle by the Sunday fold) counts.
            applyCivicStageStep_(ctx, row, stageIx, cycle);
            rows[r] = row;

            Logger.log('civicInitiativeEngine: ' + name + ' SIGNED by mayor');
          }
        }

        // Apply consequences to world state (only if not vetoed)
        applyInitiativeConsequences_(ctx, result, name, type);
      }
    }
    
    // Auto-advance status based on cycle proximity
    if (status === 'proposed' && voteCycle > cycle && (voteCycle - cycle) <= 3) {
      row[iStatus] = 'active';
      row[iLastUpdated] = ctx.now;
      rows[r] = row;
      updated = true;
    }
    
    if (status === 'active' && voteCycle > 0 && voteCycle === cycle + 1) {
      row[iStatus] = 'pending-vote';
      row[iLastUpdated] = ctx.now;
      rows[r] = row;
      updated = true;
    }
  }

  // ========================================================================
  // v1.7: PROCESS OVERRIDE VOTES
  // ========================================================================
  // Separate loop for override votes (vetoed initiatives scheduled this cycle)
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (unreadableRow[r]) continue;
    if (civicIsMotionType_(row[iType])) continue;   // civic.51: a motion has no veto and no override
    var status = (row[iStatus] || '').toString().trim().toLowerCase();

    // Only process vetoed initiatives with override scheduled this cycle
    if (status !== 'vetoed') continue;

    // A vetoed row always carries its override date (a row without one is not
    // processed — civicTrackerUnreadable_); a date already behind the fire is held now, not skipped
    // for good.
    // No date = an education row the loop below already answered (date blanked).
    var overrideVoteCycle = iOverrideVoteCycle >= 0 ? civicCycleCell_(row[iOverrideVoteCycle]).n : 0;
    if (overrideVoteCycle < 1 || overrideVoteCycle > cycle) continue;
    if (overrideVoteCycle < cycle) {
      Logger.log('civicInitiativeEngine: override dated C' + overrideVoteCycle + ' behind this fire (C' + cycle + ') — held now: ' + (row[iName] || ''));
    }

    var name = row[iName] || 'Unknown Initiative';
    // civic.43 Task 3: the council cannot override on an education row — the board
    // holds that jurisdiction and its passes are never vetoed. A legacy vetoed
    // education row (none exist today) stays where it is and says why.
    if (isBoardDomain_(iPolicyDomain >= 0 ? row[iPolicyDomain] : '')) {
      Logger.log('civicInitiativeEngine: no council override on an education row (' + name + ') — the school board holds it');
      if (iNotes >= 0) {
        var oNotes = row[iNotes] || '';
        row[iNotes] = oNotes + (oNotes ? '\n' : '') + 'Cycle ' + cycle + ': no council override — education initiatives are the school board\'s; re-file for a board vote.';
        row[iOverrideVoteCycle] = '';
        rows[r] = row;
        updated = true;
      }
      continue;
    }
    Logger.log('civicInitiativeEngine: Processing override vote for ' + name);

    // Run override vote
    var overrideResult = processOverrideVote_(ctx, row, header, councilState, rng);

    if (overrideResult.overridePassed) {
      // Override passed - initiative proceeds
      row[iStatus] = 'override-passed';
      row[iOutcome] = 'OVERRIDE PASSED';
      applyCivicStageStep_(ctx, row, stageIx, cycle);   // civic.38 Task 4: an override funds it too
      row[iOverrideOutcome] = 'OVERRIDE PASSED (' + overrideResult.voteCount + ')';

      if (iNotes >= 0) {
        var notes = row[iNotes] || '';
        row[iNotes] = notes + (notes ? '\n' : '') +
                      'Cycle ' + cycle + ': Council OVERRIDES veto ' + overrideResult.voteCount +
                      ' - Initiative proceeds';
      }

      // Now apply consequences (delayed from original vote)
      var dummyResult = {
        outcome: 'OVERRIDE PASSED',
        status: 'override-passed',
        affectedNeighborhoods: row[iAffectedNeighborhoods] ?
          String(row[iAffectedNeighborhoods]).split(',').map(function(n) { return n.trim(); }) : [],
        policyDomain: row[iPolicyDomain] || ''
      };
      applyInitiativeConsequences_(ctx, dummyResult, name, 'vote');

      generateOverrideStoryHook_(ctx, name, overrideResult, councilState.mayor ? councilState.mayor.name : 'Mayor');

    } else {
      // Override failed - veto upheld, initiative dies
      row[iStatus] = 'override-failed';
      row[iOutcome] = 'OVERRIDE FAILED';
      row[iOverrideOutcome] = 'OVERRIDE FAILED (' + overrideResult.voteCount + ') - Veto upheld';

      if (iNotes >= 0) {
        var notes = row[iNotes] || '';
        row[iNotes] = notes + (notes ? '\n' : '') +
                      'Cycle ' + cycle + ': Override vote FAILS ' + overrideResult.voteCount +
                      ' - Veto upheld, initiative dies';
      }

      generateOverrideStoryHook_(ctx, name, overrideResult, councilState.mayor ? councilState.mayor.name : 'Mayor');
    }

    row[iLastUpdated] = ctx.now;
    rows[r] = row;
    updated = true;
  }

  // ========================================================================
  // Initiatives in the World Job 6: RENEWAL VOTES
  // ========================================================================
  // A seat's `renew` move stages RenewalVoteCycle/RenewalAmount at the Sunday fold.
  // The council votes on a row it already passed with its own machinery —
  // factions, sentiment, swing voters, hood demographics — at the row's own
  // VoteRequirement. Only pass/fail and the count are taken: Status/Outcome keep
  // the original vote. The money lands at the next fire's Phase 2, so each fire
  // has one writer of BudgetRemaining. A non-blank RenewalOutcome is the re-fire
  // receipt; an ineligible row is written VOID, never skipped silently. A vote
  // staged for a cycle that was skipped is held at the next fire.
  var iRenewVote = idx('RenewalVoteCycle'), iRenewAmt = idx('RenewalAmount'), iRenewOut = idx('RenewalOutcome');
  if (iRenewVote >= 0 && iRenewAmt >= 0 && iRenewOut >= 0) {
    for (var rr = 0; rr < rows.length; rr++) {
      var rRow = rows[rr];
      if (unreadableRow[rr]) continue;
      if (civicIsMotionType_(rRow[iType])) continue;   // civic.51: a motion runs once and closes; nothing to renew
      // Due or overdue: a missed fire must not strand a staged vote (the Node
      // gate refuses a non-forward stage, so a past cycle can only be a skip).
      var rVoteCycle = civicCycleCell_(rRow[iRenewVote]).n;   // an unreadable cell: the row was skipped above
      if (!rVoteCycle || rVoteCycle > cycle) continue;
      if (String(rRow[iRenewOut] == null ? '' : rRow[iRenewOut]).trim() !== '') continue;
      var rName = String(rRow[iName] || 'Unknown Initiative');
      var rId = String(rRow[iID] || '').trim();
      var rElig = renewalEligibility_({
        status: rRow[iStatus], mayoral: iMayoralAction >= 0 ? rRow[iMayoralAction] : '',
        policyDomain: iPolicyDomain >= 0 ? rRow[iPolicyDomain] : '',   // civic.43 T3: a board-passed education row is voted without a signature
        stage: stageIx.stage >= 0 ? rRow[stageIx.stage] : '',
        phase: iImplementationPhase >= 0 ? rRow[iImplementationPhase] : '',
        milestoneNotes: stageIx.milestone >= 0 ? rRow[stageIx.milestone] : '',
        amount: rRow[iRenewAmt]
      });
      var rNote;
      if (!rElig.ok) {
        rRow[iRenewOut] = 'RENEWAL VOID C' + cycle + ': ' + rElig.reason;
        rNote = 'Cycle ' + cycle + ': renewal vote void — ' + rElig.reason;
        Logger.log('civicInitiativeEngine: Job 6 renewal VOID ' + rId + ' — ' + rElig.reason);
      } else {
        var rHoods = iAffectedNeighborhoods >= 0 && rRow[iAffectedNeighborhoods]
          ? String(rRow[iAffectedNeighborhoods]).split(',').map(function(n) { return n.trim(); }).filter(function(n) { return n !== ''; })
          : [];
        // civic.43 Task 3: an education program's renewal is the school board's vote too.
        var rDomain = iPolicyDomain >= 0 ? String(rRow[iPolicyDomain] || '').trim() : '';
        var rBody = voteBodyFor_(rDomain);
        var rResult = resolveCouncilVote_(ctx, rRow, header, rBody.state, sentiment,
          rBody.named
            ? { primary: rRow[iSwingVoter] || '',
                secondary: iSwingVoter2 >= 0 ? (rRow[iSwingVoter2] || '') : '',
                secondaryLean: iSwingVoter2Lean >= 0 ? (rRow[iSwingVoter2Lean] || '') : '' }
            : { primary: '', secondary: '', secondaryLean: '' },
          { demographics: neighborhoodDemographics, affectedNeighborhoods: rHoods,
            initiativeType: (String(rRow[iType] || 'vote').trim().toLowerCase() || 'vote'), initiativeName: rName,
            policyDomain: rDomain },
          rng, rBody.opts);
        var rPassed = rResult.status === 'passed';
        var rMoney = renewalMoneyText_(rElig.amount);
        var rBodyName = rResult.board ? 'School board' : 'Council';
        if (rResult.status === 'delayed') {
          // No quorum (the board unseated or short): the renewal stays PENDING —
          // RenewalOutcome blank, no money event, no fallout — and is retried at the
          // next fire with the staged cycle (codex T3 review F4). The hold is noted.
          rNote = 'Cycle ' + cycle + ': ' + rBodyName.toLowerCase() + ' renewal vote for ' + rName + ' held — ' + rResult.notes;
          Logger.log('civicInitiativeEngine: Job 6 renewal ' + rId + ' DELAYED — ' + rResult.voteCount);
          if (iNotes >= 0) { var rPriorD = String(rRow[iNotes] || ''); rRow[iNotes] = rPriorD + (rPriorD ? '\n' : '') + rNote; }
          if (iLastUpdated >= 0) rRow[iLastUpdated] = ctx.now;
          rows[rr] = rRow;
          updated = true;
          continue;
        }
        rRow[iRenewOut] = (rPassed ? 'RENEWED ' : 'RENEWAL FAILED ') + rResult.voteCount + ' C' + cycle;
        // Every member's vote rides the Notes, as it does for a first vote (codex F5).
        var rVoteLines = (rResult.swingVoters || []).map(function(v) { return v.name + ' voted ' + v.vote + '.'; }).join(' ');
        rNote = 'Cycle ' + cycle + ': ' + rBodyName.toLowerCase() + ' ' + (rPassed ? 'renews ' : 'declines to renew ') + rName + ' for ' +
          rMoney + ' (' + rResult.voteCount + ')' +
          (rPassed ? ' — the money lands next week'
                   : (rElig.revivePhase ? ' — the program stays closed' : ' — the program runs out its runway')) +
          (rVoteLines ? ' ' + rVoteLines : '');
        // Citizens hear "<program> renewal passed / went down at council".
        S.initiativeEvents.push({ id: rId, name: rName + ' renewal', type: 'renewal',
          outcome: rPassed ? 'passed' : 'failed', voteCount: rResult.voteCount, cycle: cycle });
        var rVoteEvent = { name: rName + ' renewal', outcome: rPassed ? 'RENEWED' : 'RENEWAL FAILED',
          voteCount: rResult.voteCount, swingVoters: rResult.swingVoters || [], swingVoted: rResult.swingVoted };
        if (rResult.board) rVoteEvent.body = rResult.board;   // council events keep their shape (codex F7)
        S.votesThisCycle.push(rVoteEvent);
        S.storyHooks = S.storyHooks || [];
        S.storyHooks.push({
          hookType: rPassed ? 'RENEWAL_PASSED' : 'RENEWAL_FAILED', theme: 'CIVIC', domain: 'CIVIC',
          severity: rPassed ? 6 : 7, initiative: rName,
          description: rBodyName + ' ' + (rPassed ? 'renews ' : 'declines to renew ') + rName + ' for ' + rMoney + ' (' + rResult.voteCount + ')',
          suggestedAngle: rPassed ? 'A program that was running low keeps its staff and its name'
                                  : (rElig.revivePhase ? 'A closed program stays closed — who it served, and what fills the gap'
                                                       : 'A program on its last weeks of money — the people it serves, and what comes after')
        });
        // Builder 2026-09-26: a failed renewal is felt — the same consequence path
        // as a failed council vote (city sentiment −0.05, a negative ripple on the
        // program's hoods by domain). A pass is continuity, not new benefit: neutral.
        if (!rPassed) {
          applyInitiativeConsequences_(ctx, { outcome: 'FAILED', affectedNeighborhoods: rHoods,
            policyDomain: iPolicyDomain >= 0 ? String(rRow[iPolicyDomain] || '').trim() : '' }, rName + ' renewal', 'vote');
        }
        Logger.log('civicInitiativeEngine: Job 6 renewal ' + rId + ' ' + rRow[iRenewOut] + ' ' + rMoney);
      }
      if (iNotes >= 0) {
        var rPrior = String(rRow[iNotes] || '');
        rRow[iNotes] = rPrior + (rPrior ? '\n' : '') + rNote;
      }
      if (iLastUpdated >= 0) rRow[iLastUpdated] = ctx.now;
      rows[rr] = rRow;
      updated = true;
    }
  }

  // Write back
  if (updated) {
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
  
  // Update summary
  ctx.summary = S;
  
  // v1.3: Track demographic influence in summary
  S.civicDemographicContext = {
    neighborhoodsLoaded: Object.keys(neighborhoodDemographics).length,
    demographicsAvailable: Object.keys(neighborhoodDemographics).length > 0
  };

  // v2.0 (G-PF19): Examined / in-scope / resolved are three different numbers.
  // "Resolved 0" with "Examined 6" is a correct, quiet cycle — no scheduled
  // council action landed. "Examined 0" is the failure worth alarming on.
  Logger.log('civicInitiativeEngine v2.1: Examined ' + examined +
             ' initiatives | In-scope ' + inScope +
             ' | Resolved ' + S.initiativeEvents.length +
             ' | Votes: ' + S.votesThisCycle.length +
             ' | Grants: ' + S.grantsThisCycle.length +
             ' | Demographics: ' + (Object.keys(neighborhoodDemographics).length > 0 ? 'active' : 'unavailable'));
}


/**
 * ============================================================================
 * COUNCIL STATE
 * ============================================================================
 */

/**
 * Get current council composition and availability
 * Uses Civic_Office_Ledger with Faction and VotingPower columns
 */
function getCouncilState_(ctx) {
  
  var ss = ctx.ss;
  var sheet = ss.getSheetByName('Civic_Office_Ledger');
  
  // v1.2: 9-seat council model - mayor has veto power but doesn't vote
  var state = {
    totalSeats: 9,         // Council only (mayor has veto, not vote)
    filledSeats: 0,
    availableVotes: 0,
    vacantSeats: 0,
    members: [],
    factions: {
      'OPP': { count: 0, available: 0, members: [] },
      'CRC': { count: 0, available: 0, members: [] },
      'IND': { count: 0, available: 0, members: [] }
    },
    indMembers: [],        // v1.1: Track IND members individually
    unavailable: [],
    mayor: null,           // Tracked for veto power, not voting
    president: null
  };
  
  if (!sheet) {
    Logger.log('getCouncilState_: Civic_Office_Ledger not found, falling back to Simulation_Ledger');
    return getCouncilStateFromSimLedger_(ctx);
  }
  
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return state;
  
  var header = data[0];
  var rows = data.slice(1);
  
  var idx = function(n) { return header.indexOf(n); };
  
  var iOfficeId = idx('OfficeId');
  var iTitle = idx('Title');
  var iHolder = idx('Holder');
  var iPopId = idx('PopId');
  var iStatus = idx('Status');
  var iFaction = idx('Faction');
  var iVotingPower = idx('VotingPower');
  var iApproval = idx('Approval');  // v1.7
  
  // Check if Faction column exists
  if (iFaction < 0) {
    Logger.log('getCouncilState_: Faction column not found. Run updateCivicOfficeLedgerFactions() first.');
    return getCouncilStateFromSimLedger_(ctx);
  }
  
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    
    var officeId = (row[iOfficeId] || '').toString();
    var title = (row[iTitle] || '').toString();
    var holder = (row[iHolder] || '').toString();
    var popId = (row[iPopId] || '').toString();
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    var faction = (row[iFaction] || '').toString().trim().toUpperCase();
    var votingPower = iVotingPower >= 0 ? (row[iVotingPower] || 'no').toString().toLowerCase() : 'no';
    
    // Only process council and mayor positions
    var officePrefix = officeId.split('-')[0];
    if (officePrefix !== 'MAYOR' && officePrefix !== 'COUNCIL') continue;

    // v1.2: Mayor tracked for veto power but doesn't vote on council matters
    if (officePrefix === 'MAYOR') {
      var mayorApproval = iApproval >= 0 ? (Number(row[iApproval]) || 65) : 65;  // v1.7
      state.mayor = {
        name: holder,
        popId: popId,
        office: officeId,
        title: title,
        status: status,
        faction: faction,
        available: status !== 'hospitalized' && status !== 'deceased' && status !== 'vacant',
        approval: mayorApproval  // v1.7
      };
      continue;  // Skip vote counting for mayor
    }

    // Track vacant seats
    if (votingPower === 'vacant' || status === 'vacant' || holder === 'TBD' || !holder || holder === '') {
      state.vacantSeats++;
      continue;
    }
    
    state.filledSeats++;
    
    // Check availability
    var isAvailable = true;
    if (status === 'hospitalized' || status === 'serious-condition' || 
        status === 'critical' || status === 'injured' ||
        status === 'deceased' || status === 'resigned' || status === 'retired') {
      isAvailable = false;
      state.unavailable.push({ 
        name: holder, 
        reason: status,
        faction: faction 
      });
    }
    
    var member = {
      name: holder,
      popId: popId,
      office: officeId,
      title: title,
      status: status,
      faction: faction,
      available: isAvailable
    };
    
    state.members.push(member);
    
    // Count by faction
    if (state.factions[faction]) {
      state.factions[faction].count++;
      state.factions[faction].members.push(holder);
      
      if (isAvailable) {
        state.factions[faction].available++;
        state.availableVotes++;
      }
    }
    
    // v1.1: Track IND members individually for swing vote handling
    if (faction === 'IND' && isAvailable) {
      state.indMembers.push({
        name: holder,
        popId: popId,
        title: title
      });
    }
    
    // Track council president
    if (title.indexOf('Council President') >= 0 || title.indexOf('President') >= 0) {
      state.president = member;
    }
  }
  
  return state;
}


/**
 * civic.43 Task 3 — the school board as a voting body, in the council-state shape so
 * resolveCouncilVote_ runs it unchanged: every seated, available member sits in
 * `indMembers` (votes as an unnamed IND — sentiment plus the affected-hood swing,
 * clamped 0.15–0.85); the faction buckets exist and are empty (the row's LeadFaction /
 * OppositionFaction find nobody); no mayor (no veto); `seated` = rows carried under
 * the prefix, 0 until Task 2 writes them. Read only when an education row votes.
 */
function getBoardState_(ctx, prefix) {
  var state = {
    totalSeats: 0, filledSeats: 0, availableVotes: 0, vacantSeats: 0, seated: 0,
    members: [],
    factions: {
      'OPP': { count: 0, available: 0, members: [] },
      'CRC': { count: 0, available: 0, members: [] },
      'IND': { count: 0, available: 0, members: [] }
    },
    indMembers: [], unavailable: [], mayor: null, president: null,
    body: BOARD_OUSD_VOTE_.body, prefix: prefix
  };
  var sheet = ctx.ss ? ctx.ss.getSheetByName('Civic_Office_Ledger') : null;
  if (!sheet) return state;
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return state;
  var header = data[0];
  var idx = function(n) { return header.indexOf(n); };
  var iOfficeId = idx('OfficeId'), iTitle = idx('Title'), iHolder = idx('Holder'), iPopId = idx('PopId'),
      iStatus = idx('Status'), iVotingPower = idx('VotingPower');
  // The seven seats are BOARD-OUSD-1..7, each once. Anything else under the prefix
  // (an eighth seat, a duplicate id) is a malformed ledger: the vote is delayed with
  // the cause in Notes rather than counted (codex T3 review F8).
  var seen = {};
  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    var officeId = String(row[iOfficeId] || '').trim();
    if (officeId.indexOf(prefix) !== 0) continue;
    state.totalSeats++;
    state.seated++;
    if (!BOARD_OUSD_SEAT_RE_.test(officeId)) { state.malformed = state.malformed || ('unexpected seat ' + officeId); continue; }
    if (seen[officeId]) { state.malformed = state.malformed || ('duplicate seat ' + officeId); continue; }
    seen[officeId] = true;
    var holder = String(row[iHolder] || '').trim();
    var status = String(row[iStatus] || 'active').toLowerCase();
    var votingPower = iVotingPower >= 0 ? String(row[iVotingPower] || 'no').toLowerCase() : 'no';
    if (votingPower === 'vacant' || status === 'vacant' || holder === 'TBD' || !holder) { state.vacantSeats++; continue; }
    state.filledSeats++;
    var isAvailable = !(status === 'hospitalized' || status === 'serious-condition' || status === 'critical' ||
      status === 'injured' || status === 'deceased' || status === 'resigned' || status === 'retired');
    // No faction bucket for the board — a row's LeadFaction/OppositionFaction of
    // IND must find nobody here, or every member would vote twice (codex F1).
    var member = { name: holder, popId: String(row[iPopId] || ''), office: officeId, title: String(row[iTitle] || ''),
      status: status, faction: '', available: isAvailable };
    state.members.push(member);
    if (!isAvailable) { state.unavailable.push({ name: holder, reason: status, faction: '' }); continue; }
    state.availableVotes++;
    state.indMembers.push({ name: holder, popId: member.popId, title: member.title });
  }
  if (state.malformed) { state.availableVotes = 0; state.indMembers = []; }
  return state;
}

/**
 * Fallback: Get council state from Simulation_Ledger (legacy method)
 */
function getCouncilStateFromSimLedger_(ctx) {

  // v1.2: 9-seat council model
  var state = {
    totalSeats: 9,
    filledSeats: 0,
    availableVotes: 0,
    vacantSeats: 6,
    members: [],
    factions: {
      'OPP': { count: 0, available: 0, members: [] },
      'CRC': { count: 0, available: 0, members: [] },
      'IND': { count: 0, available: 0, members: [] }
    },
    indMembers: [],        // v1.1
    unavailable: [],
    mayor: null,           // Tracked for veto, not voting
    president: null
  };

  // Phase 42 §5.6: fallback path — read SL via shared ctx.ledger.
  if (!ctx.ledger || ctx.ledger.rows.length === 0) return state;

  var header = ctx.ledger.headers;
  var rows = ctx.ledger.rows;
  
  var idx = function(n) { return header.indexOf(n); };
  
  var iFirst = idx('First');
  var iLast = idx('Last');
  var iCIV = idx('CIV (y/n)');
  var iRole = idx('RoleType');
  var iStatus = idx('Status');
  var iPopID = idx('POPID');
  
  // Known faction mappings
  var factionMap = {
    'POP-00034': 'OPP',   // Santana
    'POP-00042': 'IND',   // Vega
    'POP-00043': 'OPP',   // Rivers
    'POP-00044': 'CRC'    // Crane
  };
  
  // Council roles to look for
  var councilRoles = ['Mayor', 'Council President', 'Progressive Caucus Leader', 
                      'Business Caucus Leader', 'Council Member', 'Councilmember'];
  
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    
    var isCIV = (row[iCIV] || '').toString().toLowerCase();
    if (isCIV !== 'y' && isCIV !== 'yes') continue;
    
    var role = (row[iRole] || '').toString();
    var status = (row[iStatus] || 'active').toString().toLowerCase();
    var name = ((row[iFirst] || '') + ' ' + (row[iLast] || '')).trim();
    var popId = (row[iPopID] || '').toString();
    
    // Check if voting council member
    var isVoter = false;
    for (var i = 0; i < councilRoles.length; i++) {
      if (role.indexOf(councilRoles[i]) >= 0) {
        isVoter = true;
        break;
      }
    }
    
    if (!isVoter) continue;

    // v1.2: Mayor tracked for veto power but doesn't vote
    if (role.indexOf('Mayor') >= 0 && role.indexOf('Council') < 0) {
      state.mayor = {
        name: name,
        popId: popId,
        role: role,
        status: status,
        faction: factionMap[popId] || 'IND',
        available: status !== 'hospitalized' && status !== 'deceased'
      };
      continue;  // Skip vote counting for mayor
    }

    // Get faction
    var faction = factionMap[popId] || 'IND';

    state.filledSeats++;
    
    var member = {
      name: name,
      popId: popId,
      role: role,
      status: status,
      faction: faction,
      available: true
    };
    
    // Check availability
    if (status === 'hospitalized' || status === 'serious-condition' || 
        status === 'critical' || status === 'injured' ||
        status === 'deceased' || status === 'resigned' || status === 'retired') {
      member.available = false;
      state.unavailable.push({ name: name, reason: status, faction: faction });
    } else {
      state.availableVotes++;
      state.factions[faction].available++;
      
      // v1.1: Track IND members
      if (faction === 'IND') {
        state.indMembers.push({
          name: name,
          popId: popId,
          title: role
        });
      }
    }
    
    state.members.push(member);
    state.factions[faction].count++;
    state.factions[faction].members.push(name);

    // Track council president
    if (role.indexOf('President') >= 0) {
      state.president = member;
    }
  }

  return state;
}


/**
 * ============================================================================
 * VOTE RESOLUTION v1.1
 * ============================================================================
 */

/**
 * Resolve a council vote
 * v1.1: Now accepts swingInfo object with primary, secondary, and secondaryLean
 * v1.3: Now accepts demoContext with neighborhood demographics for vote influence
 * v1.5: Now accepts rng function for deterministic simulation
 */
function resolveCouncilVote_(ctx, row, header, councilState, sentiment, swingInfo, demoContext, rng, voteOpts) {
  if (typeof rng !== 'function') throw new Error('civicInitiativeEngine.resolveCouncilVote_: rng parameter required (Phase 40.3 Path 1)');

  // v1.3: Demographics context (optional for backwards compatibility)
  demoContext = demoContext || { demographics: {}, affectedNeighborhoods: [] };
  // civic.43 Task 3: another body than the council (the school board) — a fixed
  // votesNeeded (the spec's number, never derived from the seated count) and a label
  // for Notes; the council path passes nothing and reads the row's VoteRequirement.
  voteOpts = voteOpts || null;
  var bodyName = voteOpts && voteOpts.body ? voteOpts.body : 'council';
  var bodyLabel = voteOpts && voteOpts.label ? voteOpts.label + ': ' : '';
  
  var idx = function(n) { return header.indexOf(n); };
  
  var name = row[idx('Name')] || 'Unknown Initiative';

  // v1.6 FIX: Handle Google Sheets date formatting (e.g., "6-3" stored as June 3rd)
  var voteReqRaw = row[idx('VoteRequirement')] || '5-4';
  if (voteReqRaw instanceof Date) {
    voteReqRaw = (voteReqRaw.getMonth() + 1) + '-' + voteReqRaw.getDate();
  }
  var voteReq = voteReqRaw.toString();
  var projection = (row[idx('Projection')] || '').toString().toLowerCase();
  var leadFaction = row[idx('LeadFaction')] || 'OPP';
  var opposition = row[idx('OppositionFaction')] || 'CRC';
  var budget = row[idx('Budget')] || '';
  
  // v1.1: Extract swing voter info
  var swingVoter = swingInfo ? swingInfo.primary : '';
  var swingVoter2 = swingInfo ? swingInfo.secondary : '';
  var swingVoter2Lean = swingInfo ? swingInfo.secondaryLean : '';
  
  // Parse vote requirement
  var reqParts = voteReq.split('-');
  var votesNeeded = (voteOpts && voteOpts.votesNeeded) ? voteOpts.votesNeeded : (parseInt(reqParts[0]) || 5);
  var isSupermajority = votesNeeded >= 6;

  // Check if vote is even possible
  var totalAvailable = councilState.availableVotes;
  var totalFilled = councilState.filledSeats;
  var vacantSeats = councilState.vacantSeats;

  // If not enough seats filled for quorum, vote is delayed. A body with no rows at
  // all (the school board before Task 2 seats it) says so — it is never the council.
  if (totalAvailable < votesNeeded) {
    var notSeated = voteOpts && councilState.seated === 0;
    var malformed = voteOpts && councilState.malformed ? String(councilState.malformed) : '';
    return {
      status: 'delayed',
      outcome: 'DELAYED',
      voteCount: totalAvailable + ' available, ' + votesNeeded + ' needed',
      consequences: malformed
        ? 'The ' + bodyName + ' ledger is malformed (' + malformed + '). Delayed until it is repaired.'
        : notSeated
          ? 'No ' + bodyName + ' seated. Delayed until the ' + bodyName + ' exists.'
          : 'Insufficient ' + bodyName + ' members for vote. Delayed pending appointments.',
      notes: bodyLabel + (malformed
        ? 'Vote delayed. ' + bodyName + ' ledger malformed: ' + malformed + '.'
        : notSeated
          ? 'Vote delayed. No ' + bodyName + ' seated; ' + votesNeeded + ' votes required.'
          : 'Vote delayed. Only ' + totalAvailable + ' votes available; ' +
            votesNeeded + ' required. ' + vacantSeats + ' seats vacant.'),
      swingVoters: [],
      board: voteOpts ? bodyName : null
    };
  }
  
  // Count base votes by faction
  var yesVotes = 0;
  var noVotes = 0;
  
  // Lead faction votes yes
  if (councilState.factions[leadFaction]) {
    yesVotes += councilState.factions[leadFaction].available;
  }
  
  // Opposition faction votes no
  if (councilState.factions[opposition]) {
    noVotes += councilState.factions[opposition].available;
  }

  // v1.8: Track faction members individually for full vote breakdown
  var factionVoteResults = [];
  if (councilState.factions[leadFaction]) {
    var leadMembers = councilState.factions[leadFaction].members || [];
    for (var lm = 0; lm < leadMembers.length; lm++) {
      var lmUnavail = false;
      for (var lu = 0; lu < (councilState.unavailable || []).length; lu++) {
        if (councilState.unavailable[lu].name === leadMembers[lm]) { lmUnavail = true; break; }
      }
      if (!lmUnavail) {
        factionVoteResults.push({ name: leadMembers[lm], vote: 'yes', source: 'faction', faction: leadFaction });
      }
    }
  }
  if (councilState.factions[opposition]) {
    var oppMembers = councilState.factions[opposition].members || [];
    for (var om = 0; om < oppMembers.length; om++) {
      var omUnavail = false;
      for (var ou = 0; ou < (councilState.unavailable || []).length; ou++) {
        if (councilState.unavailable[ou].name === oppMembers[om]) { omUnavail = true; break; }
      }
      if (!omUnavail) {
        factionVoteResults.push({ name: oppMembers[om], vote: 'no', source: 'faction', faction: opposition });
      }
    }
  }

  // v1.1: Track which IND members have been processed
  var processedIndMembers = {};
  var swingVoterResults = [];
  
  // Get list of available IND members
  var availableIndMembers = councilState.indMembers || [];
  var remainingIndCount = availableIndMembers.length;

  // civic.49 (builder 2026-11-19): a member votes once. An IND member the lead or opposition block
  // above already counted (an IND-led initiative; an IND opposition) is not rolled again as a swing
  // voter. Before this, an IND-led initiative counted both IND seats yes by faction and rolled the
  // same two again — a roll call with names twice, and 4 yes at most against 5 needed.
  for (var fd = 0; fd < factionVoteResults.length; fd++) {
    for (var fi = 0; fi < availableIndMembers.length; fi++) {
      if (availableIndMembers[fi] && availableIndMembers[fi].name === factionVoteResults[fd].name) {
        processedIndMembers[factionVoteResults[fd].name] = true;
        remainingIndCount--;
      }
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // v1.1: PROCESS PRIMARY SWING VOTER
  // ═══════════════════════════════════════════════════════════════════════════
  // v1.3: Calculate demographic influence for this initiative
  var demographicInfluence = calculateDemographicInfluence_(demoContext);

  if (swingVoter && !processedIndMembers[swingVoter]) {
    var primaryAvailable = isSwingVoterAvailable_(swingVoter, councilState, availableIndMembers);

    if (primaryAvailable) {
      // Use projection-based probability for primary swing voter
      var primaryProb = calculateSwingProbability_(projection, sentiment, isSupermajority);
      // v1.3: Apply demographic influence
      primaryProb += demographicInfluence;
      if (primaryProb < 0.15) primaryProb = 0.15;
      if (primaryProb > 0.85) primaryProb = 0.85;
      var primaryVotedYes = rng() < primaryProb;
      
      if (primaryVotedYes) {
        yesVotes++;
      } else {
        noVotes++;
      }
      
      processedIndMembers[swingVoter] = true;
      remainingIndCount--;
      
      swingVoterResults.push({
        name: swingVoter,
        vote: primaryVotedYes ? 'yes' : 'no',
        probability: primaryProb,
        source: 'projection'
      });
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // v1.1: PROCESS SECONDARY SWING VOTER
  // ═══════════════════════════════════════════════════════════════════════════
  if (swingVoter2 && !processedIndMembers[swingVoter2]) {
    var secondaryAvailable = isSwingVoterAvailable_(swingVoter2, councilState, availableIndMembers);

    if (secondaryAvailable) {
      // Use lean-based probability for secondary swing voter
      var secondaryProb = calculateLeanProbability_(swingVoter2Lean, sentiment);
      // v1.3: Apply demographic influence
      secondaryProb += demographicInfluence;
      if (secondaryProb < 0.15) secondaryProb = 0.15;
      if (secondaryProb > 0.85) secondaryProb = 0.85;
      var secondaryVotedYes = rng() < secondaryProb;
      
      if (secondaryVotedYes) {
        yesVotes++;
      } else {
        noVotes++;
      }
      
      processedIndMembers[swingVoter2] = true;
      remainingIndCount--;
      
      swingVoterResults.push({
        name: swingVoter2,
        vote: secondaryVotedYes ? 'yes' : 'no',
        probability: secondaryProb,
        lean: swingVoter2Lean,
        source: 'lean'
      });
    }
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // v1.1: PROCESS REMAINING UNNAMED IND MEMBERS
  // ═══════════════════════════════════════════════════════════════════════════
  for (var i = 0; i < availableIndMembers.length; i++) {
    var indMember = availableIndMembers[i];
    
    // Skip if already processed as named swing voter
    if (processedIndMembers[indMember.name]) continue;
    
    // Unnamed IND members use pure sentiment-based probability
    var unnamedProb = 0.5 + (sentiment * 0.15);
    // v1.3: Apply demographic influence to unnamed members too
    unnamedProb += demographicInfluence;
    // v1.2: Clamp to match named swing voter bounds
    if (unnamedProb < 0.15) unnamedProb = 0.15;
    if (unnamedProb > 0.85) unnamedProb = 0.85;
    var unnamedVotedYes = rng() < unnamedProb;
    
    if (unnamedVotedYes) {
      yesVotes++;
    } else {
      noVotes++;
    }
    
    swingVoterResults.push({
      name: indMember.name,
      vote: unnamedVotedYes ? 'yes' : 'no',
      probability: unnamedProb,
      source: 'sentiment'
    });
  }
  
  // civic.49 (builder 2026-11-19): a faction that is neither the lead nor the opposition (OPP when IND leads
  // against the CRC default; CRC when IND leads against OPP) votes by the city's mood and the affected
  // hoods' need — the same probability an unnamed IND member gets — instead of sitting out. Runs after the
  // IND loop, so a row with no such faction rolls exactly the dice it rolled before.
  var thirdFactions = ['OPP', 'CRC'];
  for (var tf = 0; tf < thirdFactions.length; tf++) {
    var tfKey = thirdFactions[tf];
    if (tfKey === leadFaction || tfKey === opposition || !councilState.factions[tfKey]) continue;
    var tfMembers = councilState.factions[tfKey].members || [];
    for (var tm = 0; tm < tfMembers.length; tm++) {
      var tmUnavail = false;
      for (var tu = 0; tu < (councilState.unavailable || []).length; tu++) {
        if (councilState.unavailable[tu].name === tfMembers[tm]) { tmUnavail = true; break; }
      }
      if (tmUnavail) continue;
      var thirdProb = 0.5 + (sentiment * 0.15);
      thirdProb += demographicInfluence;
      if (thirdProb < 0.15) thirdProb = 0.15;
      if (thirdProb > 0.85) thirdProb = 0.85;
      var thirdVotedYes = rng() < thirdProb;
      if (thirdVotedYes) { yesVotes++; } else { noVotes++; }
      swingVoterResults.push({
        name: tfMembers[tm],
        vote: thirdVotedYes ? 'yes' : 'no',
        probability: thirdProb,
        source: 'sentiment',
        faction: tfKey
      });
    }
  }

  // Determine outcome
  var passed = yesVotes >= votesNeeded;
  var voteCount = yesVotes + '-' + noVotes;

  // v1.8: Merge faction votes into full results array
  var allVoteResults = factionVoteResults.concat(swingVoterResults);

  // Build result
  var result = {
    status: passed ? 'passed' : 'failed',
    outcome: passed ? 'PASSED' : 'FAILED',
    voteCount: voteCount,
    yesVotes: yesVotes,   // civic.51: the veto roll reads the margin from these two;
    noVotes: noVotes,     // only the `6-3` string was returned, so the margin was NaN
    swingVoters: allVoteResults,
    swingVoted: (swingVoterResults.length > 0 && swingVoterResults[0]) ? swingVoterResults[0].vote : null,  // Legacy field
    consequences: '',
    notes: '',
    affectedNeighborhoods: demoContext.affectedNeighborhoods || [],  // v1.3: For ripple effects
    policyDomain: demoContext.policyDomain || '',  // v1.6: Explicit domain override
    board: voteOpts ? bodyName : null              // civic.43 Task 3: which body voted (null = the council)
  };

  // Generate consequences and notes
  if (passed) {
    result.consequences = 'Initiative approved. Implementation begins.';
    result.notes = bodyLabel + 'Passed ' + voteCount + '.';
  } else {
    result.consequences = 'Initiative defeated. Political fallout expected.';
    result.notes = bodyLabel + 'Failed ' + voteCount + '.';
    if (isSupermajority) {
      result.notes += ' Supermajority requirement not met.';
    }
  }
  
  // v1.8: Add ALL individual votes to notes (was only swing voters in v1.1)
  for (var s = 0; s < allVoteResults.length; s++) {
    var sv = allVoteResults[s];
    result.notes += ' ' + sv.name + ' voted ' + sv.vote + '.';
  }
  
  // Add unavailable member impact
  var unavailList = councilState.unavailable || [];
  if (unavailList.length > 0) {
    var unavailNames = [];
    for (var k = 0; k < unavailList.length; k++) {
      if (unavailList[k]) unavailNames.push(unavailList[k].name);
    }
    result.notes += ' (' + unavailNames.join(', ') + ' absent)';
  }
  
  // Note vacant seats if relevant
  if (vacantSeats > 0) {
    result.notes += ' [' + vacantSeats + ' seats vacant]';
  }
  
  return result;
}


/**
 * v1.1: Check if a named swing voter is available
 */
function isSwingVoterAvailable_(voterName, councilState, availableIndMembers) {
  if (!voterName) return false;
  
  // Check if in unavailable list
  var unavail = councilState.unavailable || [];
  for (var i = 0; i < unavail.length; i++) {
    if (unavail[i] && unavail[i].name === voterName) {
      return false;
    }
  }

  // Check if in available IND members
  for (var j = 0; j < availableIndMembers.length; j++) {
    if (availableIndMembers[j] && availableIndMembers[j].name === voterName) {
      return true;
    }
  }
  
  return false;
}


/**
 * Calculate swing vote probability from projection (for primary swing voter)
 */
function calculateSwingProbability_(projection, sentiment, isSupermajority) {
  
  var baseProb = 0.5; // True toss-up default
  
  // Adjust based on projection
  if (projection.indexOf('likely pass') >= 0) {
    baseProb = 0.70;
  } else if (projection.indexOf('lean') >= 0 && projection.indexOf('pass') >= 0) {
    baseProb = 0.60;
  } else if (projection.indexOf('likely fail') >= 0) {
    baseProb = 0.30;
  } else if (projection.indexOf('lean') >= 0 && projection.indexOf('fail') >= 0) {
    baseProb = 0.40;
  } else if (projection.indexOf('toss-up') >= 0 || projection.indexOf('uncertain') >= 0) {
    baseProb = 0.50;
  } else if (projection.indexOf('needs') >= 0) {
    baseProb = 0.45; // Slightly under if explicitly noted as needing swing
  }
  
  // Sentiment modifier (-1 to +1 scale)
  baseProb += sentiment * 0.1;
  
  // Supermajority items face higher bar
  if (isSupermajority) {
    baseProb -= 0.05;
  }
  
  // Clamp
  if (baseProb < 0.15) baseProb = 0.15;
  if (baseProb > 0.85) baseProb = 0.85;
  
  return baseProb;
}


/**
 * v1.1: Calculate swing vote probability from lean field (for secondary swing voter)
 */
function calculateLeanProbability_(lean, sentiment) {
  
  var baseProb = 0.5; // Default if no lean specified
  
  if (!lean) return baseProb;
  
  var leanLower = lean.toString().toLowerCase();
  
  // Parse lean values
  if (leanLower === 'lean-yes' || leanLower === 'lean yes' || leanLower === 'leaning yes') {
    baseProb = 0.65;
  } else if (leanLower === 'likely-yes' || leanLower === 'likely yes') {
    baseProb = 0.75;
  } else if (leanLower === 'lean-no' || leanLower === 'lean no' || leanLower === 'leaning no') {
    baseProb = 0.35;
  } else if (leanLower === 'likely-no' || leanLower === 'likely no') {
    baseProb = 0.25;
  } else if (leanLower === 'toss-up' || leanLower === 'undecided' || leanLower === 'uncertain') {
    baseProb = 0.50;
  }
  
  // Smaller sentiment modifier for lean-based votes (Media Room already factored context)
  baseProb += sentiment * 0.05;
  
  // Clamp
  if (baseProb < 0.15) baseProb = 0.15;
  if (baseProb > 0.85) baseProb = 0.85;
  
  return baseProb;
}


/**
 * ============================================================================
 * DEMOGRAPHIC INFLUENCE (v1.3)
 * ============================================================================
 */

/**
 * v1.3: Calculate demographic influence on swing vote probability
 * Initiatives that benefit underserved demographics get boosted support
 *
 * @param {Object} demoContext - Demographics context from vote resolution
 * @param {string} initiativeName - Name of the initiative
 * @return {number} Probability modifier (-0.15 to +0.15)
 */
function calculateDemographicInfluence_(demoContext) {
  var modifier = 0;

  if (!demoContext || !demoContext.demographics) return modifier;

  var demographics = demoContext.demographics;
  var affected = demoContext.affectedNeighborhoods || [];
  var name = (demoContext.initiativeName || '').toLowerCase();

  // No affected neighborhoods specified = neutral
  if (affected.length === 0) return modifier;

  // Calculate aggregate demographics of affected neighborhoods
  var totalStudents = 0;
  var totalAdults = 0;
  var totalSeniors = 0;
  var totalUnemployed = 0;
  var totalSick = 0;
  var totalPop = 0;

  for (var i = 0; i < affected.length; i++) {
    var hood = affected[i];
    var demo = demographics[hood];
    if (demo) {
      totalStudents += demo.students || 0;
      totalAdults += demo.adults || 0;
      totalSeniors += demo.seniors || 0;
      totalUnemployed += demo.unemployed || 0;
      totalSick += demo.sick || 0;
      totalPop += (demo.students || 0) + (demo.adults || 0) + (demo.seniors || 0);
    }
  }

  if (totalPop === 0) return modifier;

  // Calculate demographic ratios
  var seniorRatio = totalSeniors / totalPop;
  var studentRatio = totalStudents / totalPop;
  var unemploymentRate = totalUnemployed / totalPop;
  var sicknessRate = totalSick / totalPop;
  var adultRatio = totalAdults / totalPop;

  // ═══════════════════════════════════════════════════════════════════════════
  // INITIATIVE TYPE → DEMOGRAPHIC ALIGNMENT
  // v1.6: Check explicit PolicyDomain first, fall back to name keywords
  // ═══════════════════════════════════════════════════════════════════════════
  var domain = (demoContext.policyDomain || '').toLowerCase();

  // Resolve domain: explicit PolicyDomain column → keyword detection on name
  var resolvedDomain = '';
  if (domain === 'health') {
    resolvedDomain = 'health';
  } else if (domain === 'housing') {
    resolvedDomain = 'housing';
  } else if (domain === 'transit') {
    resolvedDomain = 'transit';
  } else if (domain === 'education') {
    resolvedDomain = 'education';
  } else if (domain === 'economic') {
    resolvedDomain = 'economic';
  } else if (domain === 'safety') {
    resolvedDomain = 'safety';
  } else if (domain === 'environment') {
    resolvedDomain = 'environment';
  } else if (domain === 'sports') {
    resolvedDomain = 'sports';
  }

  // Fallback: keyword detection on initiative name
  if (!resolvedDomain) {
    if (name.indexOf('health') >= 0 || name.indexOf('clinic') >= 0 ||
        name.indexOf('hospital') >= 0 || name.indexOf('medical') >= 0) {
      resolvedDomain = 'health';
    } else if (name.indexOf('housing') >= 0 || name.indexOf('stabiliz') >= 0 ||
               name.indexOf('afford') >= 0 || name.indexOf('rent') >= 0) {
      resolvedDomain = 'housing';
    } else if (name.indexOf('transit') >= 0 || name.indexOf('bart') >= 0 ||
               name.indexOf('bus') >= 0 || name.indexOf('transportation') >= 0) {
      resolvedDomain = 'transit';
    } else if (name.indexOf('school') >= 0 || name.indexOf('education') >= 0 ||
               name.indexOf('youth') >= 0 || name.indexOf('student') >= 0) {
      resolvedDomain = 'education';
    } else if (name.indexOf('job') >= 0 || name.indexOf('employment') >= 0 ||
               name.indexOf('business') >= 0 || name.indexOf('economic') >= 0) {
      resolvedDomain = 'economic';
    } else if (name.indexOf('senior') >= 0 || name.indexOf('elder') >= 0 ||
               name.indexOf('aging') >= 0 || name.indexOf('retire') >= 0) {
      resolvedDomain = 'senior';
    } else if (name.indexOf('alternative') >= 0 || name.indexOf('response') >= 0 ||
               name.indexOf('police') >= 0 || name.indexOf('safety') >= 0) {
      resolvedDomain = 'safety';
    }
  }

  // Apply demographic modifiers based on resolved domain
  if (resolvedDomain === 'health') {
    if (seniorRatio > 0.25) modifier += 0.08;
    if (sicknessRate > 0.08) modifier += 0.06;
  } else if (resolvedDomain === 'housing') {
    if (unemploymentRate > 0.12) modifier += 0.10;
    if (seniorRatio > 0.20) modifier += 0.05;
  } else if (resolvedDomain === 'transit') {
    if (adultRatio > 0.55) modifier += 0.06;
    if (studentRatio > 0.20) modifier += 0.05;
  } else if (resolvedDomain === 'education') {
    if (studentRatio > 0.25) modifier += 0.10;
  } else if (resolvedDomain === 'economic' || resolvedDomain === 'sports') {
    if (unemploymentRate > 0.10) modifier += 0.08;
  } else if (resolvedDomain === 'senior') {
    if (seniorRatio > 0.20) modifier += 0.12;
  } else if (resolvedDomain === 'safety') {
    if (studentRatio > 0.20) modifier += 0.05;
    if (seniorRatio > 0.25) modifier -= 0.03;
  } else if (resolvedDomain === 'environment') {
    if (studentRatio > 0.20) modifier += 0.04;
    if (sicknessRate > 0.08) modifier += 0.04;
  }

  // Clamp modifier
  if (modifier > 0.15) modifier = 0.15;
  if (modifier < -0.15) modifier = -0.15;

  return modifier;
}


/**
 * ============================================================================
 * EXTERNAL DECISIONS (Grants, Federal)
 * ============================================================================
 */

/**
 * Resolve federal grant or external binary decision
 * v1.5: Now accepts rng function for deterministic simulation
 */
function resolveExternalDecision_(ctx, row, header, sentiment, rng) {
  if (typeof rng !== 'function') throw new Error('civicInitiativeEngine.resolveExternalDecision_: rng parameter required (Phase 40.3 Path 1)');
  
  var idx = function(n) { return header.indexOf(n); };
  
  var name = row[idx('Name')] || 'Unknown Grant';
  var projection = (row[idx('Projection')] || '').toString().toLowerCase();
  var budget = row[idx('Budget')] || '';
  
  // Base probability for grant approval
  var baseProb = 0.50;
  
  // Adjust based on projection notes
  if (projection.indexOf('likely') >= 0 && projection.indexOf('approv') >= 0) {
    baseProb = 0.70;
  } else if (projection.indexOf('compet') >= 0) {
    baseProb = 0.45;
  } else if (projection.indexOf('strong') >= 0) {
    baseProb = 0.65;
  }
  
  // Slight sentiment boost (city doing well = better application)
  baseProb += sentiment * 0.05;
  
  // Clamp
  if (baseProb < 0.25) baseProb = 0.25;
  if (baseProb > 0.75) baseProb = 0.75;
  
  var approved = rng() < baseProb;
  
  var result = {
    status: approved ? 'passed' : 'failed',
    outcome: approved ? 'APPROVED' : 'DENIED',
    consequences: '',
    notes: '',
    swingVoters: []
  };
  
  if (approved) {
    result.consequences = 'Federal funding secured. Project accelerates.';
    result.notes = 'Grant approved. Full funding confirmed.';
  } else {
    result.consequences = 'Grant denied. Timeline delayed, scope reduced.';
    result.notes = 'Grant denied. Contingency planning required.';
  }
  
  return result;
}


/**
 * ============================================================================
 * VISIONING / INPUT PHASES
 * ============================================================================
 */

/**
 * Resolve visioning/community input phase (always "completes")
 */
function resolveVisioningPhase_(ctx, row, header) {
  
  var idx = function(n) { return header.indexOf(n); };
  var name = row[idx('Name')] || 'Unknown Initiative';
  
  // Visioning phases complete, they don't pass/fail
  var result = {
    status: 'visioning-complete',
    outcome: 'COMPLETED',
    consequences: 'Community input gathered. Next phase: formal proposal.',
    notes: 'Visioning phase concluded. Input documented.',
    swingVoters: []
  };
  
  return result;
}


/**
 * ============================================================================
 * CONSEQUENCES
 * ============================================================================
 */

/**
 * Apply consequences of initiative outcome to world state
 * v1.3: Added neighborhood ripple effects based on initiative type
 * v1.6: Added PolicyDomain support for explicit domain override
 */
function applyInitiativeConsequences_(ctx, result, name, type) {

  var S = ctx.summary;
  var dynamics = S.cityDynamics || { sentiment: 0 };
  var nameLower = (name || '').toLowerCase();

  // Initialize ripple tracking
  S.initiativeRipples = S.initiativeRipples || [];

  // Get affected neighborhoods from result (set during vote resolution)
  var affectedNeighborhoods = result.affectedNeighborhoods || [];

  // v1.6: Get explicit policy domain if set
  var policyDomain = result.policyDomain || '';

  // Sentiment shifts based on outcome
  if (result.outcome === 'PASSED' || result.outcome === 'APPROVED') {
    // Positive outcome boosts sentiment slightly
    dynamics.sentiment = (dynamics.sentiment || 0) + 0.05;

    // Track for narrative
    S.positiveInitiatives = S.positiveInitiatives || [];
    S.positiveInitiatives.push(name);

    // v1.3/v1.6: Apply neighborhood ripple effects (with domain override)
    applyNeighborhoodRipple_(ctx, name, 'positive', affectedNeighborhoods, policyDomain);

  } else if (result.outcome === 'FAILED' || result.outcome === 'DENIED') {
    // Negative outcome dampens sentiment
    dynamics.sentiment = (dynamics.sentiment || 0) - 0.05;

    // Track for narrative
    S.failedInitiatives = S.failedInitiatives || [];
    S.failedInitiatives.push(name);

    // v1.3/v1.6: Apply negative neighborhood ripple (with domain override)
    applyNeighborhoodRipple_(ctx, name, 'negative', affectedNeighborhoods, policyDomain);
  }

  // Clamp sentiment
  if (dynamics.sentiment > 1) dynamics.sentiment = 1;
  if (dynamics.sentiment < -1) dynamics.sentiment = -1;

  S.cityDynamics = dynamics;
  ctx.summary = S;
}


/**
 * ============================================================================
 * NEIGHBORHOOD RIPPLE EFFECTS (v1.3 - Tier 4.4)
 * ============================================================================
 */

/**
 * v1.3: Apply ripple effects to affected neighborhoods based on initiative outcome
 *
 * Initiative types and their ripple effects:
 * - Health → sick_rate ↓, sentiment ↑
 * - Transit → retail ↑, traffic impact
 * - Economic/Business → unemployment ↓, retail ↑
 * - Housing → sentiment ↑, community stability
 * - Safety/Policing → sentiment varies
 * - Environment/Park → sentiment ↑, sick_rate ↓
 */
function applyNeighborhoodRipple_(ctx, initiativeName, direction, affectedNeighborhoods, policyDomain) {

  var S = ctx.summary;
  var nameLower = (initiativeName || '').toLowerCase();
  var isPositive = direction === 'positive';

  // Default duration in cycles
  var rippleDuration = 8;
  var rippleStrength = isPositive ? 1.0 : -0.6;

  // v1.6: Normalize policyDomain for matching
  var domainLower = (policyDomain || '').toLowerCase();

  // Determine ripple type - use explicit domain if provided, else detect from name
  var rippleType = 'general';
  var effects = {};

  // ═══════════════════════════════════════════════════════════════════════════
  // INITIATIVE TYPE → RIPPLE EFFECTS MAPPING
  // v1.6: Check explicit policyDomain first, then fall back to keyword detection
  // ═══════════════════════════════════════════════════════════════════════════

  if (domainLower === 'health' ||
      (domainLower === '' && (nameLower.indexOf('health') >= 0 || nameLower.indexOf('clinic') >= 0 ||
      nameLower.indexOf('hospital') >= 0 || nameLower.indexOf('medical') >= 0))) {
    rippleType = 'health';
    rippleDuration = 12;
    effects = {
      sick_modifier: isPositive ? -0.02 : 0.01,
      sentiment_modifier: isPositive ? 0.08 : -0.05,
      community_modifier: isPositive ? 0.05 : -0.02
    };
  }

  else if (domainLower === 'transit' ||
           (domainLower === '' && (nameLower.indexOf('transit') >= 0 || nameLower.indexOf('bart') >= 0 ||
           nameLower.indexOf('bus') >= 0 || nameLower.indexOf('hub') >= 0))) {
    rippleType = 'transit';
    rippleDuration = 10;
    effects = {
      retail_modifier: isPositive ? 0.08 : -0.04,
      traffic_modifier: isPositive ? 0.15 : -0.08,
      sentiment_modifier: isPositive ? 0.05 : -0.03
    };
  }

  else if (domainLower === 'economic' || domainLower === 'business' ||
           (domainLower === '' && (nameLower.indexOf('business') >= 0 || nameLower.indexOf('economic') >= 0 ||
           nameLower.indexOf('job') >= 0 || nameLower.indexOf('employment') >= 0))) {
    rippleType = 'economic';
    rippleDuration = 15;
    effects = {
      unemployment_modifier: isPositive ? -0.03 : 0.02,
      retail_modifier: isPositive ? 0.10 : -0.06,
      sentiment_modifier: isPositive ? 0.06 : -0.04
    };
  }

  else if (domainLower === 'housing' ||
           (domainLower === '' && (nameLower.indexOf('housing') >= 0 || nameLower.indexOf('stabiliz') >= 0 ||
           nameLower.indexOf('afford') >= 0 || nameLower.indexOf('rent') >= 0))) {
    rippleType = 'housing';
    rippleDuration = 20;
    effects = {
      sentiment_modifier: isPositive ? 0.10 : -0.08,
      community_modifier: isPositive ? 0.08 : -0.05,
      population_stability: isPositive ? 0.05 : -0.03
    };
  }

  else if (domainLower === 'safety' ||
           (domainLower === '' && (nameLower.indexOf('safety') >= 0 || nameLower.indexOf('police') >= 0 ||
           nameLower.indexOf('alternative') >= 0 || nameLower.indexOf('response') >= 0))) {
    rippleType = 'safety';
    rippleDuration = 8;
    // Safety initiatives have mixed reception
    effects = {
      sentiment_modifier: isPositive ? 0.03 : -0.06,
      community_modifier: isPositive ? 0.05 : -0.04
    };
  }

  else if (domainLower === 'environment' || domainLower === 'parks' ||
           (domainLower === '' && (nameLower.indexOf('park') >= 0 || nameLower.indexOf('green') >= 0 ||
           nameLower.indexOf('environment') >= 0 || nameLower.indexOf('earth') >= 0))) {
    rippleType = 'environment';
    rippleDuration = 12;
    effects = {
      sentiment_modifier: isPositive ? 0.08 : -0.04,
      sick_modifier: isPositive ? -0.01 : 0.005,
      publicSpaces_modifier: isPositive ? 0.10 : -0.05
    };
  }

  else if (domainLower === 'sports' ||
           (domainLower === '' && (nameLower.indexOf('stadium') >= 0 || nameLower.indexOf('arena') >= 0 ||
           nameLower.indexOf('sports') >= 0))) {
    rippleType = 'sports';
    rippleDuration = 20;
    effects = {
      retail_modifier: isPositive ? 0.12 : -0.06,
      traffic_modifier: isPositive ? 0.20 : -0.10,
      nightlife_modifier: isPositive ? 0.15 : -0.08,
      sentiment_modifier: isPositive ? 0.05 : -0.08 // Failed sports = big disappointment
    };
  }

  else if (domainLower === 'education' ||
           (domainLower === '' && (nameLower.indexOf('school') >= 0 || nameLower.indexOf('education') >= 0 ||
           nameLower.indexOf('youth') >= 0))) {
    rippleType = 'education';
    rippleDuration = 15;
    effects = {
      sentiment_modifier: isPositive ? 0.06 : -0.05,
      community_modifier: isPositive ? 0.08 : -0.04,
      student_attraction: isPositive ? 0.05 : -0.03
    };
  }

  else {
    // Generic initiative
    rippleType = 'general';
    rippleDuration = 6;
    effects = {
      sentiment_modifier: isPositive ? 0.04 : -0.03
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CREATE RIPPLE RECORD
  // ═══════════════════════════════════════════════════════════════════════════

  var cycle = S.cycleId || S.absoluteCycle || 0;
  var ripple = {
    initiativeName: initiativeName,
    rippleType: rippleType,
    direction: direction,
    strength: rippleStrength,
    effects: effects,
    affectedNeighborhoods: affectedNeighborhoods || [],
    startCycle: cycle,
    duration: rippleDuration,
    endCycle: cycle + rippleDuration,
    status: 'active'
  };

  S.initiativeRipples.push(ripple);

  // engine.45 T1: persist the fully-attributed ripple record — was compute-and-evaporate
  // (trace C2/G1: S.initiativeRipples has no sheet backing, never reloaded).
  if (typeof recordRipple_ === 'function') {
    recordRipple_(ctx, {
      causeType: 'initiative',
      causeId: initiativeName,
      causeDetail: rippleType + ' (' + direction + '); effects: ' + JSON.stringify(effects),
      effectType: Object.keys(effects).join('/'),
      targetScope: (affectedNeighborhoods && affectedNeighborhoods.length) ? 'neighborhood' : 'citywide',
      targetIds: affectedNeighborhoods || [],
      neighborhood: (affectedNeighborhoods && affectedNeighborhoods[0]) || '',
      magnitude: rippleStrength,
      duration: rippleDuration,
      remainingStrength: rippleStrength,
      cycle: cycle,
      sourceEngine: 'civicInitiativeEngine.applyNeighborhoodRipple_'
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // IMMEDIATE EFFECTS (first cycle impact)
  // ═══════════════════════════════════════════════════════════════════════════

  // Apply immediate sentiment effect to city dynamics
  var dynamics = S.cityDynamics || {};
  if (effects.sentiment_modifier) {
    dynamics.sentiment = (dynamics.sentiment || 0) + (effects.sentiment_modifier * 0.5);
    if (dynamics.sentiment > 1) dynamics.sentiment = 1;
    if (dynamics.sentiment < -1) dynamics.sentiment = -1;
  }
  S.cityDynamics = dynamics;

  // Log ripple creation
  Logger.log('initiativeRipple: ' + initiativeName + ' → ' + rippleType + ' ripple (' +
             direction + ') affecting ' + (affectedNeighborhoods || []).length +
             ' neighborhoods for ' + rippleDuration + ' cycles');
}


/**
 * ============================================================================
 * RIPPLE CONSUMER (v1.5 - Tier 4.4)
 * ============================================================================
 *
 * Processes active initiative ripples each cycle, applying their effects with
 * decay over time. Call from Phase 02 or 06 to apply ongoing ripple effects.
 */

/**
 * v1.5: Apply active initiative ripple effects to city/neighborhood state
 *
 * @param {Object} ctx - Engine context
 */
function applyActiveInitiativeRipples_(ctx) {
  var S = ctx.summary || {};
  var ripples = S.initiativeRipples || [];
  var cycle = S.absoluteCycle || S.cycleId || 0;

  if (ripples.length === 0) return;

  var activeRipples = [];
  var expiredCount = 0;

  for (var i = 0; i < ripples.length; i++) {
    var ripple = ripples[i];

    // Skip already expired/completed ripples
    if (ripple.status === 'expired' || ripple.status === 'completed') {
      continue;
    }

    // Check if ripple has expired this cycle
    if (cycle >= ripple.endCycle) {
      ripple.status = 'expired';
      expiredCount++;
      Logger.log('initiativeRipple: "' + ripple.initiativeName + '" ripple expired after ' + ripple.duration + ' cycles');
      continue;
    }

    // Calculate decay factor (linear decay from 1.0 to 0.2 over duration)
    var cyclesActive = cycle - ripple.startCycle;
    var decayFactor = 1.0 - (cyclesActive / ripple.duration) * 0.8;
    if (decayFactor < 0.2) decayFactor = 0.2;

    // engine.45 T2: carried ripples (restored from the cycle snapshot) get a
    // 'carryover' ledger row each surviving cycle — decayed-but-alive state,
    // joined to the birth row by CauseId (initiativeName). Cycle-valued guard
    // re-arms across cycles and dedups any same-execution rerun.
    if (cyclesActive > 0 && typeof recordRipple_ === 'function' &&
        ripple._carryLedgered !== cycle) {
      ripple._carryLedgered = cycle;
      var baseStrength = (typeof ripple.strength === 'number') ? ripple.strength : 1;
      recordRipple_(ctx, {
        causeType: 'initiative',
        causeId: ripple.initiativeName,
        causeDetail: 'carryover: cycle ' + cyclesActive + ' of ' + ripple.duration,
        effectType: 'carryover',
        targetScope: (ripple.affectedNeighborhoods && ripple.affectedNeighborhoods.length) ? 'neighborhood' : 'citywide',
        targetIds: ripple.affectedNeighborhoods || [],
        neighborhood: (ripple.affectedNeighborhoods && ripple.affectedNeighborhoods[0]) || '',
        magnitude: baseStrength,
        duration: ripple.duration,
        remainingStrength: Math.round(baseStrength * decayFactor * 100) / 100,
        cycle: cycle,
        sourceEngine: 'civicInitiativeEngine.applyActiveInitiativeRipples_'
      });
    }

    // Apply effects to city dynamics
    var dynamics = S.cityDynamics || {};
    var effects = ripple.effects || {};

    // Sentiment effects (applied city-wide)
    if (effects.sentiment_modifier) {
      var sentimentDelta = effects.sentiment_modifier * decayFactor * 0.1; // Gradual application
      dynamics.sentiment = (dynamics.sentiment || 0) + sentimentDelta;
      if (dynamics.sentiment > 1) dynamics.sentiment = 1;
      if (dynamics.sentiment < -1) dynamics.sentiment = -1;
    }

    // Community effects
    if (effects.community_modifier) {
      dynamics.communityEngagement = (dynamics.communityEngagement || 1) +
        (effects.community_modifier * decayFactor * 0.1);
    }

    // Retail/economic effects
    if (effects.retail_modifier) {
      dynamics.retailActivity = (dynamics.retailActivity || 1) +
        (effects.retail_modifier * decayFactor * 0.1);
    }

    // Nightlife effects
    if (effects.nightlife_modifier) {
      dynamics.nightlife = (dynamics.nightlife || 1) +
        (effects.nightlife_modifier * decayFactor * 0.1);
    }

    S.cityDynamics = dynamics;

    // Track active ripples for neighborhood-specific effects
    activeRipples.push({
      name: ripple.initiativeName,
      type: ripple.rippleType,
      neighborhoods: ripple.affectedNeighborhoods || [],
      effects: effects,
      decayFactor: decayFactor,
      cyclesRemaining: ripple.endCycle - cycle
    });

    // Mark as still active
    ripple.status = 'active';
  }

  // Store active ripple summary for other engines
  S.activeRipples = activeRipples;
  S.activeRippleCount = activeRipples.length;

  // Update ripples array with status changes
  S.initiativeRipples = ripples.filter(function(r) {
    return r.status !== 'expired';
  });

  if (activeRipples.length > 0 || expiredCount > 0) {
    Logger.log('applyActiveInitiativeRipples_: ' + activeRipples.length + ' active, ' +
               expiredCount + ' expired this cycle');
  }
}


/**
 * engine.93 Task 7 (S349): `getRippleEffectsForNeighborhood_` DELETED.
 *
 * The v1.5 per-neighborhood query API was never wired — zero callers from
 * landing through S349. engine.93 built the real per-hood consumer instead
 * (`applyNeighborhoodEffectsFold_` in phase02-world-state/applyCityDynamics.js),
 * which reads the two per-hood effect buses. This helper read a different
 * source (`S.activeRipples`, the city-scalar ripple path) and returned a shape
 * matching neither bus; wiring it into the fold would have double-counted
 * effects `applyActiveInitiativeRipples_` already applies city-wide above.
 * Deletion test: it was an unwired query API, so the complexity does not
 * reappear elsewhere. Design + ruling: docs/plans/2026-07-31-per-hood-political-consequence.md
 */



/**
 * ============================================================================
 * SHEET INITIALIZATION v1.1
 * ============================================================================
 */

/**
 * Create Initiative_Tracker sheet with headers
 * v1.1: Added SwingVoter2 and SwingVoter2Lean columns
 */
function createInitiativeTrackerSheet_(ss) {
  
  var sheet = ss.insertSheet('Initiative_Tracker');
  
  var headers = [
    'InitiativeID',      // A - Unique ID (INIT-001, etc.)
    'Name',              // B - Initiative name
    'Type',              // C - vote, grant, visioning, external
    'Status',            // D - proposed, active, pending-vote, passed, failed, resolved, delayed
    'Budget',            // E - Dollar amount
    'VoteRequirement',   // F - 5-4, 6-3, etc.
    'VoteCycle',         // G - Cycle when vote/decision occurs
    'Projection',        // H - likely pass, lean pass, toss-up, lean fail, likely fail
    'LeadFaction',       // I - OPP, CRC
    'OppositionFaction', // J - CRC, OPP
    'SwingVoter',        // K - Primary swing voter name
    'Outcome',           // L - PASSED, FAILED, APPROVED, DENIED
    'SwingVoter2',       // M - Secondary swing voter name (v1.1)
    'SwingVoter2Lean',   // N - Secondary swing voter lean: lean-yes, lean-no, toss-up (v1.1)
    'Consequences',      // O - What happens as result
    'Notes',             // P - Running notes
    'LastUpdated',       // Q - Timestamp
    'AffectedNeighborhoods', // R - Comma-separated neighborhoods for ripple effects (v1.3)
    'PolicyDomain'           // S - Explicit domain: health, transit, economic, housing, safety, environment, sports, education (v1.6)
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Set column widths
  sheet.setColumnWidth(1, 100);  // InitiativeID
  sheet.setColumnWidth(2, 250);  // Name
  sheet.setColumnWidth(3, 80);   // Type
  sheet.setColumnWidth(4, 100);  // Status
  sheet.setColumnWidth(5, 100);  // Budget
  sheet.setColumnWidth(6, 100);  // VoteRequirement
  sheet.setColumnWidth(7, 80);   // VoteCycle
  sheet.setColumnWidth(8, 150);  // Projection
  sheet.setColumnWidth(9, 80);   // LeadFaction
  sheet.setColumnWidth(10, 100); // OppositionFaction
  sheet.setColumnWidth(11, 120); // SwingVoter
  sheet.setColumnWidth(12, 80);  // Outcome
  sheet.setColumnWidth(13, 120); // SwingVoter2 (v1.1)
  sheet.setColumnWidth(14, 100); // SwingVoter2Lean (v1.1)
  sheet.setColumnWidth(15, 250); // Consequences
  sheet.setColumnWidth(16, 300); // Notes
  sheet.setColumnWidth(17, 120); // LastUpdated
  sheet.setColumnWidth(18, 200); // AffectedNeighborhoods (v1.3)
  sheet.setColumnWidth(19, 120); // PolicyDomain (v1.6)

  Logger.log('Created Initiative_Tracker sheet with v1.6 schema');
  
  return sheet;
}


/**
 * ============================================================================
 * ADD COLUMNS TO EXISTING SHEET (Run manually if sheet exists)
 * ============================================================================
 */

function addSwingVoter2Columns() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Initiative_Tracker');
  
  if (!sheet) {
    Logger.log('Initiative_Tracker not found');
    return;
  }
  
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  
  // Check if columns already exist
  if (header.indexOf('SwingVoter2') >= 0) {
    Logger.log('SwingVoter2 column already exists');
    return;
  }
  
  // Find SwingVoter column position
  var swingVoterIdx0 = header.indexOf('SwingVoter');  // 0-based
  if (swingVoterIdx0 < 0) {
    Logger.log('SwingVoter column not found');
    return;
  }

  // v1.2: Fixed column insertion - convert to 1-based for insertColumnsAfter
  var swingVoterCol1 = swingVoterIdx0 + 1;  // 1-based column number
  sheet.insertColumnsAfter(swingVoterCol1, 2);

  // Set headers
  sheet.getRange(1, swingVoterCol1 + 1).setValue('SwingVoter2');
  sheet.getRange(1, swingVoterCol1 + 2).setValue('SwingVoter2Lean');

  // Set column widths
  sheet.setColumnWidth(swingVoterCol1 + 1, 120);
  sheet.setColumnWidth(swingVoterCol1 + 2, 100);
  
  Logger.log('Added SwingVoter2 and SwingVoter2Lean columns after SwingVoter');
}


/**
 * ============================================================================
 * SEED DATA FUNCTION v1.1
 * ============================================================================
 * Run manually to populate initial initiatives from your planning document
 */

/**
 * PUBLIC WRAPPER - Run this from the script editor
 */
function seedInitiativeTracker() {
  seedInitiativeTracker_();
}


/**
 * ============================================================================
 * MANUAL VOTE EXECUTION
 * ============================================================================
 * Run this from the script editor to manually trigger a vote for a specific
 * initiative, bypassing the cycle check.
 *
 * Usage: manualRunVote('INIT-001')
 *
 * SAFETY:
 * - Will NOT process already-resolved initiatives (passed/failed/resolved)
 * - Logs results to console
 * - Updates the sheet like normal cycle processing would
 */
function manualRunVote(initiativeId) {
  if (!initiativeId) {
    Logger.log('manualRunVote: Please provide an initiative ID (e.g., "INIT-001")');
    return { error: 'No initiative ID provided' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Initiative_Tracker');

  if (!sheet) {
    Logger.log('manualRunVote: Initiative_Tracker sheet not found');
    return { error: 'Initiative_Tracker not found' };
  }

  var data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    Logger.log('manualRunVote: No initiatives in tracker');
    return { error: 'No initiatives found' };
  }

  var header = data[0];
  var rows = data.slice(1);

  var idx = function(name) { return header.indexOf(name); };

  var iID = idx('InitiativeID');
  var iName = idx('Name');
  var iType = idx('Type');
  var iStatus = idx('Status');
  var iVoteCycle = idx('VoteCycle');
  var iProjection = idx('Projection');
  var iSwingVoter = idx('SwingVoter');
  var iSwingVoter2 = idx('SwingVoter2');
  var iSwingVoter2Lean = idx('SwingVoter2Lean');
  var iOutcome = idx('Outcome');
  var iConsequences = idx('Consequences');
  var iNotes = idx('Notes');
  var iLastUpdated = idx('LastUpdated');
  var iAffectedNeighborhoods = idx('AffectedNeighborhoods');
  // infrastructure.22: the result is written to these four unguarded; a missing column made row[-1] = ... a silent
  // loss. Refused by name, this tool's own way (logged, returned as an error), before any row moves.
  var manualAbsent22 = [];
  if (iStatus < 0) manualAbsent22.push('Status');
  if (iOutcome < 0) manualAbsent22.push('Outcome');
  if (iConsequences < 0) manualAbsent22.push('Consequences');
  if (iLastUpdated < 0) manualAbsent22.push('LastUpdated');
  if (manualAbsent22.length) {
    Logger.log('manualRunVote: Initiative_Tracker missing ' + manualAbsent22.join(', '));
    return { error: 'Initiative_Tracker missing ' + manualAbsent22.join(', ') };
  }

  // Find the initiative
  var targetRow = -1;
  for (var r = 0; r < rows.length; r++) {
    if (rows[r][iID] === initiativeId) {
      targetRow = r;
      break;
    }
  }

  if (targetRow < 0) {
    Logger.log('manualRunVote: Initiative "' + initiativeId + '" not found');
    return { error: 'Initiative not found: ' + initiativeId };
  }

  var row = rows[targetRow];
  var name = row[iName] || 'Unknown';
  var status = (row[iStatus] || '').toString().trim().toLowerCase();
  var type = (row[iType] || 'vote').toString().trim().toLowerCase() || 'vote';
  if (type === 'motion') {
    Logger.log('manualRunVote: "' + initiativeId + '" is a motion — its vote is the seats\' recorded ballots, counted at its fire');
    return { error: 'A motion is decided by its recorded ballots, never by this menu', status: status };
  }

  // Check if already resolved
  if (status === 'resolved' || status === 'passed' || status === 'failed' || status === 'inactive') {
    Logger.log('manualRunVote: Initiative "' + initiativeId + '" already resolved (status: ' + status + ')');
    return { error: 'Already resolved', status: status, outcome: row[iOutcome] };
  }

  // Build minimal context
  var now = new Date();
  // infrastructure.6 Track B: was ghost 'Simulation_Config' — renamed World_Config
  var configSheet = ss.getSheetByName('World_Config');
  var cycleCount = 0;
  if (configSheet) {
    var configData = configSheet.getDataRange().getValues();
    for (var c = 0; c < configData.length; c++) {
      if (configData[c][0] === 'cycleCount') {
        cycleCount = Number(configData[c][1]) || 0;
        break;
      }
    }
  }

  var ctx = {
    ss: ss,
    now: now,
    config: { cycleCount: cycleCount },
    summary: {
      cycleId: cycleCount,
      cityDynamics: { sentiment: 0 },
      initiativeEvents: [],
      votesThisCycle: [],
      grantsThisCycle: []
    }
  };

  // City_Dynamics ghost-read removed (infrastructure.6 Track B): the tab never
  // existed — sentiment stays at the default 0 set above.

  // Get council state
  var councilState = getCouncilState_(ctx);
  var sentiment = ctx.summary.cityDynamics.sentiment;

  // Load neighborhood demographics
  var neighborhoodDemographics = {};
  if (typeof getNeighborhoodDemographics_ === 'function') {
    neighborhoodDemographics = getNeighborhoodDemographics_(ss);
  }

  // Prepare swing voter info
  var swingVoter = row[iSwingVoter] || '';
  var swingVoter2 = iSwingVoter2 >= 0 ? (row[iSwingVoter2] || '') : '';
  var swingVoter2Lean = iSwingVoter2Lean >= 0 ? (row[iSwingVoter2Lean] || '') : '';

  var swingInfo = {
    primary: swingVoter,
    secondary: swingVoter2,
    secondaryLean: swingVoter2Lean
  };

  // Prepare affected neighborhoods
  var affectedNeighborhoods = [];
  if (iAffectedNeighborhoods >= 0 && row[iAffectedNeighborhoods]) {
    affectedNeighborhoods = String(row[iAffectedNeighborhoods]).split(',').map(function(n) {
      return n.trim();
    }).filter(function(n) { return n !== ''; });
  }

  var iPolicyDomainManual = idx('PolicyDomain');
  var policyDomainManual = iPolicyDomainManual >= 0 ? (row[iPolicyDomainManual] || '').toString().trim() : '';
  var demoContext = {
    demographics: neighborhoodDemographics,
    affectedNeighborhoods: affectedNeighborhoods,
    initiativeType: type,
    initiativeName: name,
    policyDomain: policyDomainManual  // v1.6
  };

  // v1.5: Use Math.random for manual votes (no ctx.rng available outside cycle)
  var rng = Math.random;

  // Resolve the vote based on type
  var result;
  if (type === 'vote' || type === 'council-vote') {
    result = resolveCouncilVote_(ctx, row, header, councilState, sentiment, swingInfo, demoContext, rng);
  } else if (type === 'grant' || type === 'federal-grant' || type === 'external') {
    result = resolveExternalDecision_(ctx, row, header, sentiment, rng);
  } else if (type === 'visioning' || type === 'input') {
    result = resolveVisioningPhase_(ctx, row, header);
  } else {
    result = resolveCouncilVote_(ctx, row, header, councilState, sentiment, swingInfo, demoContext, rng);
  }

  // Update the row
  if (result) {
    row[iStatus] = result.status;
    row[iOutcome] = result.outcome;
    row[iConsequences] = result.consequences;
    row[iLastUpdated] = now;

    if (iNotes >= 0 && result.notes) {
      var existingNotes = row[iNotes] || '';
      row[iNotes] = existingNotes + (existingNotes ? '\n' : '') +
                    'MANUAL Cycle ' + cycleCount + ': ' + result.notes;
    }

    // Write back to sheet (row index is 0-based in rows array, +2 for header and 1-based)
    sheet.getRange(targetRow + 2, 1, 1, row.length).setValues([row]);

    // Apply consequences
    applyInitiativeConsequences_(ctx, result, name, type);

    Logger.log('═══════════════════════════════════════════════════════════════');
    Logger.log('manualRunVote: ' + initiativeId + ' — ' + name);
    Logger.log('Type: ' + type);
    Logger.log('Outcome: ' + result.outcome + ' (' + (result.voteCount || 'N/A') + ')');
    Logger.log('Swing Voters: ' + JSON.stringify(result.swingVoters || []));
    Logger.log('Consequences: ' + result.consequences);
    Logger.log('Notes: ' + result.notes);
    Logger.log('═══════════════════════════════════════════════════════════════');

    return {
      success: true,
      initiativeId: initiativeId,
      name: name,
      type: type,
      outcome: result.outcome,
      voteCount: result.voteCount,
      swingVoters: result.swingVoters,
      notes: result.notes
    };
  }

  return { error: 'No result returned from vote resolution' };
}

/**
 * Wrapper to run manualRunVote from Apps Script editor.
 * Change the initiative ID below and run this function.
 */
function runVoteForInitiative() {
  var initiativeId = 'INIT-001';  // <-- Change this ID as needed
  var result = manualRunVote(initiativeId);
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function seedInitiativeTracker_() {
  
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Initiative_Tracker');
  
  if (!sheet) {
    sheet = createInitiativeTrackerSheet_(ss);
  }
  
  // v1.7: Seed data matches ACTUAL sheet column order (L=Outcome, M=SwingVoter2, N=SwingVoter2Lean)
  // and reflects current sheet state as of Cycle 79.
  // Column order: InitiativeID, Name, Type, Status, Budget, VoteRequirement, VoteCycle,
  //               Projection, LeadFaction, OppositionFaction, SwingVoter, Outcome,
  //               SwingVoter2, SwingVoter2Lean, Consequences, Notes, LastUpdated,
  //               AffectedNeighborhoods, PolicyDomain
  var initiatives = [
    // West Oakland Stabilization Fund — resolved C78
    ['INIT-001', 'West Oakland Stabilization Fund', 'vote', 'passed', '$28M', '6-3', 78,
     'lean pass', 'OPP', 'CRC', 'Ramon Vega', 'PASSED',
     'Leonard Tran', 'toss-up', 'Initiative approved. Implementation begins.', '', '',
     'West Oakland', 'housing'],

    // Oakland Alternative Response Initiative — vote C82
    ['INIT-002', 'Oakland Alternative Response Initiative', 'vote', 'proposed', '$12.5M', '5-4', 82,
     'toss-up', 'OPP', 'CRC', 'Ramon Vega', '',
     'Leonard Tran', 'toss-up', '', '', '',
     'Downtown,East Oakland,West Oakland', 'safety'],

    // Fruitvale Transit Hub Phase II — Visioning C86
    ['INIT-003', 'Fruitvale Transit Hub Phase II — Visioning', 'visioning', 'proposed', '$230M', '', 86,
     'uncertain', 'OPP', '', '', '',
     '', '', '', '', '',
     'Fruitvale', 'transit'],


    // Temescal Health Center — vote C80
    ['INIT-005', 'Temescal Community Health Center', 'vote', 'proposed', '$45M', '5-4', 80,
     'likely pass', 'OPP', 'CRC', 'Ramon Vega', '',
     'Leonard Tran', 'toss-up', '', '', '',
     'Temescal', 'health'],

    // Baylight District — Final Council Vote C83
    ['INIT-006', 'Baylight District — Final Council Vote', 'vote', 'active', '$2.1B', '5-4', 83,
     'likely pass', 'OPP', 'CRC', 'Ramon Vega', '',
     'Leonard Tran', 'lean-yes', '', '', '',
     '', 'sports']
  ];
  
  // Write seed data
  if (initiatives.length > 0) {
    sheet.getRange(2, 1, initiatives.length, initiatives[0].length).setValues(initiatives);
  }
  
  Logger.log('Seeded ' + initiatives.length + ' initiatives to Initiative_Tracker (v1.1 schema)');
}


/**
 * ============================================================================
 * UTILITY: Get Initiative Summary for Media Room
 * ============================================================================
 */

function getInitiativeSummaryForMedia_(ctx) {
  
  var ss = ctx.ss;
  var sheet = ss.getSheetByName('Initiative_Tracker');
  
  if (!sheet) return { active: [], pending: [], recent: [] };
  
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return { active: [], pending: [], recent: [] };
  
  var header = data[0];
  var rows = data.slice(1);
  
  var idx = function(n) { return header.indexOf(n); };
  var cycle = ctx.summary.cycleId || ctx.config.cycleCount || 0;
  
  var summary = {
    active: [],
    pending: [],
    recent: []
  };
  
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    
    var name = row[idx('Name')] || '';
    var status = (row[idx('Status')] || '').toString().trim().toLowerCase();
    var voteCycle = civicCycleCell_(row[idx('VoteCycle')]).n;
    var outcome = row[idx('Outcome')] || '';
    var type = row[idx('Type')] || '';
    var swingVoter = row[idx('SwingVoter')] || '';
    var swingVoter2 = idx('SwingVoter2') >= 0 ? (row[idx('SwingVoter2')] || '') : '';
    var swingVoter2Lean = idx('SwingVoter2Lean') >= 0 ? (row[idx('SwingVoter2Lean')] || '') : '';
    
    if (status === 'active') {
      summary.active.push({
        name: name,
        voteCycle: voteCycle,
        cyclesUntilVote: voteCycle - cycle,
        swingVoter: swingVoter,
        swingVoter2: swingVoter2,
        swingVoter2Lean: swingVoter2Lean
      });
    }
    
    if (status === 'pending-vote') {
      summary.pending.push({
        name: name,
        voteCycle: voteCycle,
        swingVoter: swingVoter,
        swingVoter2: swingVoter2,
        swingVoter2Lean: swingVoter2Lean
      });
    }
    
    // Recent = resolved in last 3 cycles
    if ((status === 'passed' || status === 'failed') && 
        voteCycle >= (cycle - 3)) {
      summary.recent.push({
        name: name,
        outcome: outcome,
        cycle: voteCycle
      });
    }
  }
  
  return summary;
}


/**
 * ============================================================================
 * REFERENCE v1.5
 * ============================================================================
 *
 * MANUAL VOTE EXECUTION (v1.4):
 * - manualRunVote('INIT-001') — Force a vote on any initiative
 * - Bypasses cycle check but respects already-resolved guards
 * - Builds context automatically (council state, sentiment, demographics)
 * - Notes prefixed with "MANUAL Cycle X:" for audit trail
 * - Returns result object with outcome, voteCount, swingVoters
 * - Will NOT double-process passed/failed/resolved initiatives
 *
 * ============================================================================
 * MAYORAL VETO & OVERRIDE MECHANICS (v1.7)
 * ============================================================================
 */

/**
 * Check if mayor vetoes a passed initiative
 *
 * @param {Object} ctx - Engine context
 * @param {Array} row - Initiative row data
 * @param {Array} header - Header row
 * @param {Object} voteResult - Result from resolveCouncilVote_
 * @param {Object} rng - Random number generator
 * @returns {Object|null} Veto result or null if signed
 */
function checkMayoralVeto_(ctx, row, header, voteResult, rng) {
  var S = ctx.summary;
  var idx = function(n) { return header.indexOf(n); };

  var name = row[idx('Name')] || 'Unknown Initiative';
  var leadFaction = (row[idx('LeadFaction')] || '').toString().trim().toUpperCase();
  // engine.255 (builder call 9): the scrutiny term reads the parsed BudgetTotal.
  // Number('$28M') was 0, so `budget > 50000000` had never fired since it was written.
  var budget = idx('BudgetTotal') >= 0 ? (Number(row[idx('BudgetTotal')]) || 0) : 0;
  var projection = (row[idx('Projection')] || '').toLowerCase();

  // Get mayor from council state
  var councilState = getCouncilState_(ctx);
  if (!councilState.mayor || !councilState.mayor.available) {
    Logger.log('checkMayoralVeto_: Mayor unavailable, auto-signing: ' + name);
    return null;  // No veto if mayor unavailable
  }

  var mayorFaction = (councilState.mayor.faction || '').trim().toUpperCase();
  var mayorApproval = councilState.mayor.approval || 65;  // Default if not set
  // civic.51: the margin was NaN on every council pass since the veto was written
  // (the result carried the count as a string only), so the wide-margin deterrent
  // below never applied. The one caller checks both counts before it calls.
  var voteMargin = voteResult.yesVotes - voteResult.noVotes;

  // Extract public support if available (will be used in Week 2 town halls)
  var publicSupport = 50;  // Default neutral

  // Extract controversy from projection keywords
  var controversy = 0;
  if (projection.indexOf('controversial') >= 0) controversy = 7;
  else if (projection.indexOf('divisive') >= 0) controversy = 8;
  else if (projection.indexOf('contentious') >= 0) controversy = 6;

  // ========================================================================
  // VETO PROBABILITY CALCULATION
  // ========================================================================
  var baseVetoProb = 0.10;  // 10% base chance

  // Faction opposition (biggest factor)
  if (mayorFaction && leadFaction && mayorFaction !== leadFaction) {
    baseVetoProb += 0.40;
  }

  // Low approval = more cautious, higher veto chance
  if (mayorApproval < 40) {
    baseVetoProb += 0.20;
  }

  // Controversy
  if (controversy >= 7) {
    baseVetoProb += 0.15;
  }

  // Big budget items get more scrutiny
  if (budget > 50000000) {
    baseVetoProb += 0.10;
  }

  // Strong public support deters veto (placeholder until Week 2)
  if (publicSupport > 70) {
    baseVetoProb -= 0.30;
  }

  // Same faction support
  if (mayorFaction && leadFaction && mayorFaction === leadFaction) {
    baseVetoProb -= 0.20;
  }

  // Overwhelming council support deters veto
  if (voteMargin >= 7) {  // 8-1 or 9-0 votes
    baseVetoProb -= 0.15;
  }

  // Clamp to reasonable range
  if (baseVetoProb < 0.05) baseVetoProb = 0.05;
  if (baseVetoProb > 0.75) baseVetoProb = 0.75;

  var roll = rng();
  var willVeto = roll < baseVetoProb;

  Logger.log('checkMayoralVeto_: ' + name + ' | prob=' + baseVetoProb.toFixed(2) +
             ' | roll=' + roll.toFixed(2) + ' | veto=' + willVeto);

  if (!willVeto) {
    return null;  // Mayor signs
  }

  // ========================================================================
  // MAYOR VETOES
  // ========================================================================

  // Select veto reason based on context
  var vetoReasons = [];

  if (budget > 50000000) {
    vetoReasons.push('Budget concerns - exceeds fiscal projections');
  }
  if (controversy >= 7) {
    vetoReasons.push('Insufficient community consensus');
  }
  if (mayorFaction !== leadFaction) {
    vetoReasons.push('Conflicts with administration priorities');
  }
  if (projection.indexOf('timeline') >= 0 || projection.indexOf('delay') >= 0) {
    vetoReasons.push('Implementation timeline concerns');
  }

  // Default reasons if no specific triggers
  if (vetoReasons.length === 0) {
    vetoReasons = [
      'Requires additional review',
      'Implementation feasibility concerns',
      'Needs refined scope'
    ];
  }

  // Pick random reason
  var vetoReason = vetoReasons[Math.floor(rng() * vetoReasons.length)];

  var cycle = S.cycleId || S.absoluteCycle || 0;

  return {
    vetoed: true,
    vetoReason: vetoReason,
    vetoCycle: cycle,
    overrideScheduled: cycle + 2,
    mayorName: councilState.mayor.name,
    mayorFaction: mayorFaction,
    vetoProb: baseVetoProb
  };
}


/**
 * Process override vote for vetoed initiative
 *
 * @param {Object} ctx - Engine context
 * @param {Array} row - Initiative row data
 * @param {Array} header - Header row
 * @param {Object} councilState - Council composition
 * @param {Object} rng - Random number generator
 * @returns {Object} Override vote result
 */
function processOverrideVote_(ctx, row, header, councilState, rng) {
  var S = ctx.summary;
  var idx = function(n) { return header.indexOf(n); };

  var name = row[idx('Name')] || 'Unknown Initiative';
  // civic.49 N1: blank lead / opposition read as the original vote read them (resolveCouncilVote_: OPP / CRC).
  var leadFaction = (row[idx('LeadFaction')] || '').toString().trim().toUpperCase() || 'OPP';
  var opposition = (row[idx('OppositionFaction')] || '').toString().trim().toUpperCase() || 'CRC';

  // Override needs 6+ votes (supermajority)
  var factions = councilState.factions;
  var leadAvailable = factions[leadFaction] ? factions[leadFaction].available : 0;
  var oppAvailable = factions[opposition] ? factions[opposition].available : 0;

  // Base calculation: lead faction holds firm, needs IND support
  var yesVotes = leadAvailable;
  var noVotes = oppAvailable;

  // IND members vote probabilistically (slightly higher chance to override than original vote)
  // Rationale: council tends to defend its decision against veto
  // civic.49 N1 (the Task 1 shape): a member votes once. When IND leads or opposes, its seats are
  // counted above and not rolled again.
  var prob = 0.55;  // Slight override bias
  var indMembers = (leadFaction === 'IND' || opposition === 'IND') ? [] : (councilState.indMembers || []);
  for (var i = 0; i < indMembers.length; i++) {
    if (rng() < prob) {
      yesVotes++;
    } else {
      noVotes++;
    }
  }

  // civic.49 N1: a faction that is neither lead nor opposition (OPP when IND leads against CRC) votes at
  // the unnamed-IND probability instead of sitting out; rolled after the IND loop, so a row with no such
  // faction rolls the dice it rolled before.
  var thirdFactions = ['OPP', 'CRC'];
  for (var tf = 0; tf < thirdFactions.length; tf++) {
    var tfKey = thirdFactions[tf];
    if (tfKey === leadFaction || tfKey === opposition || !factions[tfKey]) continue;
    var tfMembers = factions[tfKey].members || [];
    for (var tm = 0; tm < tfMembers.length; tm++) {
      var tmUnavail = false;
      for (var tu = 0; tu < (councilState.unavailable || []).length; tu++) {
        if (councilState.unavailable[tu].name === tfMembers[tm]) { tmUnavail = true; break; }
      }
      if (tmUnavail) continue;
      if (rng() < prob) { yesVotes++; } else { noVotes++; }
    }
  }

  var overridePassed = yesVotes >= 6;
  var voteCount = yesVotes + '-' + noVotes;

  Logger.log('processOverrideVote_: ' + name + ' | ' + voteCount + ' | override=' + overridePassed);

  return {
    overridePassed: overridePassed,
    voteCount: voteCount,
    yesVotes: yesVotes,
    noVotes: noVotes
  };
}


/**
 * Generate story hook for mayoral veto
 *
 * @param {Object} ctx - Engine context
 * @param {Array} row - Initiative row data
 * @param {Array} header - Header row
 * @param {Object} vetoData - Veto details
 */
function generateVetoStoryHook_(ctx, row, header, vetoData) {
  var idx = function(n) { return header.indexOf(n); };
  var name = row[idx('Name')] || 'Unknown Initiative';
  var leadFaction = row[idx('LeadFaction')] || '';

  var hook = {
    hookType: 'MAYORAL_VETO',
    theme: 'CIVIC',
    domain: 'CIVIC',
    severity: 7,
    description: 'Mayor ' + vetoData.mayorName + ' vetoed ' + name + ' — ' + (vetoData.vetoReason || 'no reason given'),
    initiative: name,
    mayor: vetoData.mayorName,
    mayorFaction: vetoData.mayorFaction,
    leadFaction: leadFaction,
    reason: vetoData.vetoReason,
    vetoCycle: vetoData.vetoCycle,
    overrideCycle: vetoData.overrideScheduled,
    suggestedAngle: 'Mayor breaks with council majority - political fallout?'
  };

  var S = ctx.summary;
  S.storyHooks = S.storyHooks || [];
  S.storyHooks.push(hook);

  Logger.log('generateVetoStoryHook_: ' + name + ' vetoed by ' + vetoData.mayorName);
}


/**
 * Generate story hook for veto override
 *
 * @param {Object} ctx - Engine context
 * @param {String} name - Initiative name
 * @param {Object} overrideResult - Override vote result
 * @param {String} mayorName - Mayor's name
 */
function generateOverrideStoryHook_(ctx, name, overrideResult, mayorName) {
  var hookType = overrideResult.overridePassed ? 'VETO_OVERRIDE' : 'VETO_UPHELD';
  var severity = overrideResult.overridePassed ? 8 : 6;
  var angle = overrideResult.overridePassed ?
    'Power struggle - council flexes supermajority muscle' :
    'Initiative dies - supporters vow to revive next session';

  var hook = {
    hookType: hookType,
    theme: 'CIVIC',
    domain: 'CIVIC',
    severity: severity,
    description: (overrideResult.overridePassed ? 'Council overrode Mayor ' + mayorName + '\'s veto of ' : 'Mayor ' + mayorName + '\'s veto of ') +
      name + ' ' + (overrideResult.overridePassed ? 'passed' : 'stands') + ' (' + overrideResult.voteCount + ')',
    initiative: name,
    overrideVote: overrideResult.voteCount,
    mayorStatus: overrideResult.overridePassed ?
      'Political defeat - council defies veto' :
      'Political victory - veto stands',
    mayorName: mayorName,
    suggestedAngle: angle
  };

  var S = ctx.summary;
  S.storyHooks = S.storyHooks || [];
  S.storyHooks.push(hook);

  Logger.log('generateOverrideStoryHook_: ' + name + ' | ' + hookType + ' | ' + overrideResult.voteCount);
}


/**
 * ============================================================================
 * END MAYORAL VETO & OVERRIDE MECHANICS
 * ============================================================================
 *
 * v1.3 DEMOGRAPHIC INTEGRATION:
 * - Reads Neighborhood_Demographics for affected areas
 * - Swing vote probability modified by demographic alignment:
 *   - Health initiatives: +8% if >25% seniors, +6% if >8% sick
 *   - Housing/stabilization: +10% if >12% unemployed, +5% if >20% seniors
 *   - Transit: +6% if >55% working adults, +5% if >20% students
 *   - Education/youth: +10% if >25% students
 *   - Jobs/economic: +8% if >10% unemployed
 *   - Senior-specific: +12% if >20% seniors
 *   - Alternative policing: +5% if young area, -3% if senior area
 * - Maximum demographic modifier: ±15%
 * - AffectedNeighborhoods column (comma-separated) specifies target areas
 *
 * INITIATIVE TYPES:
 * - vote / council-vote: Requires council vote, uses faction math
 * - grant / federal-grant: Binary external decision, probability roll
 * - visioning / input: Community input phase, always completes
 * - external: Other binary decisions
 *
 * STATUS LIFECYCLE:
 * proposed → active → pending-vote → passed/failed
 *
 * GOVERNANCE MODEL (v1.2):
 * - 9-seat council votes on initiatives
 * - Mayor has VETO POWER but does NOT vote on council matters
 * - This matches Oakland's real governance structure
 *
 * VOTE REQUIREMENTS:
 * - 5-4: Simple majority (5 of 9 needed)
 * - 6-3: Supermajority (reserve fund draws, charter amendments)
 *
 * FACTION CODES:
 * - OPP: Oakland Progressive Party (progressive)
 * - CRC: Civic Reform Coalition (business-oriented)
 * - IND: Independent (swing voters)
 *
 * SWING VOTER HANDLING (v1.1):
 * 
 * | Field | Source | Probability Calculation |
 * |-------|--------|-------------------------|
 * | SwingVoter | Projection field | 0.30-0.70 based on "likely pass/fail" keywords |
 * | SwingVoter2 | SwingVoter2Lean field | 0.25-0.75 based on lean-yes/lean-no/toss-up |
 * | Unnamed IND | Sentiment | 0.5 + (sentiment × 0.15) |
 *
 * SWING VOTER 2 LEAN VALUES:
 * - lean-yes / leaning yes: 65% yes probability
 * - likely-yes: 75% yes probability
 * - lean-no / leaning no: 35% yes probability
 * - likely-no: 25% yes probability
 * - toss-up / undecided: 50% yes probability
 *
 * PROJECTION KEYWORDS (for primary swing voter):
 * - "likely passes" → 70% swing vote probability
 * - "likely fails" → 30% swing vote probability
 * - "toss-up" / "uncertain" → 50% swing vote probability
 * - "needs 1 swing" → 45% swing vote probability
 *
 * COUNCIL MEMBER AVAILABILITY:
 * Members with these statuses are excluded from vote count:
 * - hospitalized, serious condition, critical, injured
 * - deceased, resigned, retired
 *
 * SCHEMA (24 columns — matches actual sheet column order):
 * A - InitiativeID
 * B - Name
 * C - Type
 * D - Status
 * E - Budget
 * F - VoteRequirement
 * G - VoteCycle
 * H - Projection
 * I - LeadFaction
 * J - OppositionFaction
 * K - SwingVoter (primary)
 * L - Outcome
 * M - SwingVoter2 (secondary) [v1.1]
 * N - SwingVoter2Lean [v1.1]
 * O - Consequences
 * P - Notes
 * Q - LastUpdated
 * R - AffectedNeighborhoods [v1.3]
 * S - PolicyDomain [v1.6]
 * T - MayoralAction [v1.7] - none/signed/vetoed
 * U - MayoralActionCycle [v1.7] - cycle when action occurred
 * V - VetoReason [v1.7] - why mayor vetoed
 * W - OverrideVoteCycle [v1.7] - when override scheduled
 * X - OverrideOutcome [v1.7] - result of override vote
 *
 * VETO MECHANICS (v1.7):
 * - Mayor can veto passed initiatives (probability based on faction, approval, public support)
 * - Council can override with 6+ votes (supermajority)
 * - Override vote scheduled 2 cycles after veto
 * - Generates story hooks: MAYORAL_VETO, VETO_OVERRIDE, VETO_UPHELD
 *
 * ============================================================================
 */
/**
 * ============================================================================
 * INITIATIVE AUTHORSHIP — createInitiative_ (civic.22, S376)
 * ============================================================================
 *
 * The tracker had five mayoral-action columns and zero proposer columns, so
 * nothing recorded who authored an initiative. Authorship columns were added to
 * Initiative_Tracker by scripts/addInitiativeAuthorshipColumns.js (one-time,
 * engine-sheet). This mints new rows carrying that authorship.
 *
 * Any seated MAYOR-01 or COUNCIL-D1..D9 may author; LeadFaction is taken from
 * the seat rather than assumed. Vacant seats cannot author.
 *
 * Phase 5 write discipline: queueAppendIntent_, committed by Phase 10 — never
 * appendRow from here (.claude/rules/engine.md). Fails loud if the intent
 * helper is absent rather than silently falling back to a direct write.
 *
 * Deliberately does NOT insert columns on cycle fire; the column add is a
 * one-time operator script, not an ensure* that runs every cycle.
 *
 * Authored by grok, reviewed and landed by engine-sheet. Verified before
 * landing: no name collision on createInitiative_ / lookupAuthoringSeat_ in the
 * Apps Script flat namespace; queueAppendIntent_ signature matches
 * (ctx, tab, row, reason, domain); Civic_Office_Ledger carries OfficeId /
 * Holder / Faction / Status; MAYOR-01 + COUNCIL-D1..D9 all exist as OfficeIds.
 */
function createInitiative_(ctx, spec) {
  spec = spec || {};
  if (!ctx || !ctx.ss) throw new Error('createInitiative_: ctx.ss required');

  var ss = ctx.ss;
  var sheet = ss.getSheetByName('Initiative_Tracker');
  if (!sheet) throw new Error('createInitiative_: Initiative_Tracker not found');

  var data = sheet.getDataRange().getValues();
  if (!data.length) throw new Error('createInitiative_: tracker has no header row');
  var header = data[0];
  var rows = data.slice(1);
  var idx = function (n) { return header.indexOf(n); };

  var need = ['InitiativeID', 'Name', 'Type', 'Status', 'LeadFaction',
    'AffectedNeighborhoods', 'PolicyDomain', 'ImplementationPhase',
    'Proposer', 'ProposingOffice', 'ProposedCycle'];
  var missing = [];
  for (var h = 0; h < need.length; h++) {
    if (idx(need[h]) < 0) missing.push(need[h]);
  }
  if (missing.length) {
    throw new Error('createInitiative_: missing headers ' + missing.join(', ')
      + ' — run addInitiativeAuthorshipColumns.js first');
  }

  var office = String(spec.proposingOffice || '').trim();
  if (!/^(MAYOR-01|COUNCIL-D[1-9])$/.test(office)) {
    throw new Error('createInitiative_: proposingOffice must be MAYOR-01 or COUNCIL-D1..D9');
  }

  var seat = lookupAuthoringSeat_(ctx, office);
  if (!seat) throw new Error('createInitiative_: no Civic_Office_Ledger row for ' + office);
  if (seat.status === 'vacant') {
    throw new Error('createInitiative_: vacant seat cannot author (' + office + ')');
  }
  if (spec.proposer && String(spec.proposer).trim() !== seat.holder) {
    throw new Error('createInitiative_: proposer does not match holder ' + seat.holder);
  }

  var type = String(spec.type || '').toLowerCase();
  var opening = type === 'visioning' ? 'visioning'
    : (type === 'vote' || type === 'program') ? 'announced'
    : '';
  if (!opening) throw new Error('createInitiative_: type must be vote|visioning|program');

  var cycle = Number(spec.proposedCycle || (ctx.summary && ctx.summary.cycleId) || 0);
  if (!cycle) throw new Error('createInitiative_: proposedCycle required');

  var max = 0;
  for (var r = 0; r < rows.length; r++) {
    var m = String(rows[r][idx('InitiativeID')] || '').match(/^INIT-(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  var newId = 'INIT-' + ('000' + (max + 1)).slice(-3);

  var row = [];
  for (var c = 0; c < header.length; c++) row[c] = '';
  row[idx('InitiativeID')] = newId;
  row[idx('Name')] = String(spec.name || '').trim();
  row[idx('Type')] = type;
  row[idx('Status')] = 'proposed';
  if (idx('Budget') >= 0 && spec.budget != null) row[idx('Budget')] = String(spec.budget);
  row[idx('LeadFaction')] = seat.faction;
  row[idx('AffectedNeighborhoods')] = String(spec.affectedNeighborhoods || '').trim();
  row[idx('PolicyDomain')] = String(spec.policyDomain || '').trim().toLowerCase();
  if (idx('MayoralAction') >= 0) row[idx('MayoralAction')] = 'none';
  row[idx('ImplementationPhase')] = opening;
  if (idx('NextScheduledAction') >= 0) {
    row[idx('NextScheduledAction')] = spec.nextScheduledAction || 'legislation-filed';
  }
  if (idx('NextActionCycle') >= 0) row[idx('NextActionCycle')] = cycle;
  row[idx('Proposer')] = seat.holder;
  row[idx('ProposingOffice')] = office;
  row[idx('ProposedCycle')] = cycle;
  if (!row[idx('Name')]) throw new Error('createInitiative_: name required');

  if (typeof queueAppendIntent_ !== 'function') {
    throw new Error('createInitiative_: queueAppendIntent_ missing — do not appendRow from Phase 5');
  }
  queueAppendIntent_(ctx, 'Initiative_Tracker', row, 'createInitiative_ ' + newId, 'civic');
  return { ok: true, initiativeId: newId, leadFaction: seat.faction, proposingOffice: office };
}

function lookupAuthoringSeat_(ctx, officeId) {
  var sheet = ctx.ss.getSheetByName('Civic_Office_Ledger');
  if (!sheet) return null;
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return null;
  var header = data[0];
  var iOffice = header.indexOf('OfficeId');
  var iHolder = header.indexOf('Holder');
  var iFaction = header.indexOf('Faction');
  var iStatus = header.indexOf('Status');
  if (iOffice < 0 || iHolder < 0 || iFaction < 0) return null;
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][iOffice] || '') === officeId) {
      return {
        officeId: officeId,
        holder: String(data[r][iHolder] || '').trim(),
        faction: String(data[r][iFaction] || '').trim().toUpperCase(),
        status: String(iStatus >= 0 ? data[r][iStatus] : 'active').toLowerCase(),
      };
    }
  }
  return null;
}

// Dual-use module guard for the Node round-trip test (claspignored *.test.js).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    applyActiveInitiativeRipples_: applyActiveInitiativeRipples_,
    createInitiative_: createInitiative_,
    lookupAuthoringSeat_: lookupAuthoringSeat_
  };
}


/**
 * ═══════════════════════════════════════════════════════════════════════════
 * ENGINE CLOCK HOLD — v2.0 (engine.138 / G-PF33, S406)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * `ImplementationPhase` and `NextActionCycle` are written by the OFFLINE civic
 * chain (`scripts/applyTrackerUpdates.js`, cron `30 14 * * 0` — Sundays), and
 * judged by `updateCivicApprovalRatings_` on every cycle the engine fires.
 * Nothing inside the cycle can advance an initiative already in implementation,
 * so a row goes overdue purely because the chain has not run yet — and the
 * approval engine reads an overdue clock as `silence`, its single biggest drain
 * (-6 owned). Officials were being docked for a clock nobody could wind.
 *
 * This holds the clock forward one cycle for a row the engine has no power to
 * move — but BOUNDED. After GRACE consecutive uncovered cycles the row is
 * released to silence, because a row the chain has ignored that long IS
 * genuinely stalled and that is the true story, not a false one. Any chain
 * apply re-arms the clock, which clears the marker; the budget therefore only
 * ever counts consecutive cycles with no civic chain behind them.
 *
 * Pure by design so the seam is testable without a sheet. Returns the action
 * plus the exact field values the caller should write.
 *
 *   'hold'   — clock re-stamped to cycle+1, grace consumed (a marker whose
 *              clock reads exactly `cycle` is the hold's own stamp arriving,
 *              and holds again — it is NOT a chain re-arm; S409)
 *   'clear'  — chain re-armed the clock; retire the marker
 *   'expire' — grace exhausted; write nothing, let it fall to silence
 *   'none'   — nothing to do
 */
/**
 * v2.1 (S410): apply engineClockHold_'s verdict to one tracker row IN PLACE.
 * Returns true when the row changed (hold or clear). Needs both columns
 * present — without Notes there is no place to bound the grace, and an
 * unbounded hold would erase the silence signal entirely, which is worse
 * than the false blame it fixes.
 */
function applyEngineClockHold_(ctx, row, cycle, engineWillAct, initId, iNextActionCycle, iNotes, iLastUpdated) {
  if (iNextActionCycle < 0 || iNotes < 0) return false;
  var clock = engineClockHold_(row[iNotes], row[iNextActionCycle], cycle, engineWillAct);
  if (clock.action === 'hold') {
    row[iNextActionCycle] = clock.nextActionCycle;
    row[iNotes] = clock.notes;
    if (iLastUpdated >= 0) row[iLastUpdated] = ctx.now;
    Logger.log('civicInitiativeEngine: ' + initId + ' clock held to C' + clock.nextActionCycle +
               ' — no in-engine path to advance, waiting on the civic chain (grace ' +
               clock.grace + '/' + ENGINE_CLOCK_GRACE_ + ')');
    return true;
  }
  if (clock.action === 'clear') {
    row[iNotes] = clock.notes;
    Logger.log('civicInitiativeEngine: ' + initId + ' clock re-armed by the chain — grace cleared');
    return true;
  }
  if (clock.action === 'expire') {
    Logger.log('civicInitiativeEngine: ' + initId + ' grace exhausted (' + clock.grace + '/' +
               ENGINE_CLOCK_GRACE_ + ') — released to silence, this one is genuinely stalled');
  }
  return false;
}

var ENGINE_CLOCK_RE_ = /\[ENGINE-CLOCK n=(\d+) from=C(\d+)\]/;
var ENGINE_CLOCK_GRACE_ = 3;

function engineClockHold_(notes, nextActionCycle, cycle, engineWillAct) {
  var notesNow = String(notes == null ? '' : notes);
  var mark = notesNow.match(ENGINE_CLOCK_RE_);
  var stripped = notesNow.replace(ENGINE_CLOCK_RE_, '').replace(/\s{2,}/g, ' ').trim();
  var parsed = parseInt(nextActionCycle, 10);
  var expired = !isNaN(parsed) && Number(parsed) < Number(cycle);
  // S409 (bench C106→C107, execution log): a hold stamps the clock to cycle+1,
  // so on the very next cycle the row reads "not expired" — which this branch
  // took for a chain re-arm, retired the marker and reset the budget. The
  // grace never accrued: the row alternated hold / expired-silence forever
  // and the three-cycle bound never engaged. The hold's own stamp is
  // `parsed === cycle` WITH a marker; a chain re-arm lands strictly beyond it.
  var heldHere = !!mark && !isNaN(parsed) && Number(parsed) === Number(cycle);

  // The chain moved the row (or it never was overdue). Retire any marker.
  if (!expired && !heldHere) {
    if (!mark) return { action: 'none' };
    return { action: 'clear', notes: stripped, grace: 0 };
  }

  // The engine itself is about to act on this row — that is not a cadence gap,
  // and a resolving vote writes its own schedule. Leave it alone.
  if (engineWillAct) return { action: 'none' };

  var used = mark ? parseInt(mark[1], 10) : 0;
  if (!(used < ENGINE_CLOCK_GRACE_)) {
    return { action: 'expire', grace: used };
  }

  var since = mark ? mark[2] : String(cycle);
  var stamp = '[ENGINE-CLOCK n=' + (used + 1) + ' from=C' + since + ']';
  return {
    action: 'hold',
    nextActionCycle: Number(cycle) + 1,
    notes: stripped ? stamp + ' ' + stripped : stamp,
    grace: used + 1
  };
}

/**
 * ============================================================================
 * civic.38 Task 4 step 1 — THE STAGE MODEL (columns + shared rules)
 * ============================================================================
 * Machine state lives in columns, never in Notes (plan mechanism decision 2).
 * Seven columns on Initiative_Tracker, appended once by
 * ensureInitiativeStageColumns_ from the cycle path:
 *   Stage                — '' | Proposed | Funded | Standing | Delivering
 *   StageBaseline        — versioned JSON descriptor of the stage-3 observation
 *   LastStageChangeCycle — engine-written; the only clock a staged row runs on
 *   LastWorkCycle / LastWorkSeat — gate-written by the Sunday fold
 *   PriorPhase           — engine-written on first stall entry
 *   StageHold            — engine-written JSON: the Delivering streak, the first-delivered
 *                          and last-regress Cycles. Its own cell so StageBaseline is
 *                          written once and never rewritten (plan ruling 4)
 * A BLANK Stage is a legacy row: nothing in the stage model reads or writes it.
 *
 * lib/ is claspignored, so the rules below are a MIRROR of
 * lib/initiativePhaseContract.js (stageCatalogByDomain + stageRequirementWith),
 * pinned by lib/initiativePhaseContract.test.js (stage parity block): the catalog deep-equals, the
 * helper body is text-identical, and both run one fixture matrix. Change one,
 * change both, in the same commit.
 */
var INITIATIVE_STAGE_COLUMNS_ = ['Stage', 'StageBaseline', 'LastStageChangeCycle', 'LastWorkCycle', 'LastWorkSeat', 'PriorPhase', 'StageHold'];

var CIVIC_STAGE_CATALOG_ = {
  health:    { playable: true,  stage3Metric: { tab: 'Neighborhood_Demographics', column: ['Sick'], direction: 'down', scope: 'hood' }},
  transit:   { playable: true,  stage3Metric: { tab: 'Transit_Metrics', column: ['RidershipVolume'], direction: 'up', scope: 'station-serving-hood' }},
  education: { playable: true,  stage3Metric: { tab: 'Neighborhood_Demographics', column: ['SchoolQualityIndex'], direction: 'up', scope: 'hood' }},
  economic:  { playable: false, stage3Metric: { tab: 'Neighborhood_Map', column: ['RetailVitality'], direction: 'up', scope: 'hood' }},
  workforce: { playable: false, stage3Metric: { tab: 'Neighborhood_Map', column: ['RetailVitality'], direction: 'up', scope: 'hood' }},
  sports:    { playable: false, stage3Metric: { tab: 'Neighborhood_Map', column: ['RetailVitality', 'NightlifeProfile'], direction: 'up', scope: 'hood' }},
  safety:    { playable: false, stage3Metric: { tab: 'Crime_Metrics', column: ['ViolentLevel'], direction: 'down', scope: 'hood' }}
};

/** Which stage columns a header row lacks, in declared order. Pure. */
function missingInitiativeStageColumns_(header) {
  var have = header || [];
  var missing = [];
  for (var i = 0; i < INITIATIVE_STAGE_COLUMNS_.length; i++) {
    if (have.indexOf(INITIATIVE_STAGE_COLUMNS_[i]) === -1) missing.push(INITIATIVE_STAGE_COLUMNS_[i]);
  }
  return missing;
}

/**
 * Append any missing stage columns to the tracker header. Append-only, at most
 * once per column, called from runCivicInitiativeEngine_ (a real cycle-path
 * caller — DEPLOY.md trap 3). Returns true when the header changed, so the
 * caller re-reads the grid. Same own-tab direct-write class as the file's
 * full-grid write-back (SHEETS_MANIFEST §9).
 */
function ensureInitiativeStageColumns_(sheet, header) {
  var missing = missingInitiativeStageColumns_(header);
  if (!missing.length) return false;
  var lastCol = sheet.getLastColumn();
  // A trimmed grid has no spare columns; a range past the grid edge throws.
  var short = (lastCol + missing.length) - sheet.getMaxColumns();
  if (short > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), short);
  sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  Logger.log('civicInitiativeEngine: appended stage columns to Initiative_Tracker — ' + missing.join(', '));
  return true;
}

// engine.255 Task 1 — the budget columns. `Budget` is a display string ("$28M");
// Number() of it is 0, so no engine reader has ever seen a budget. These three
// self-arm beside the stage columns (same caller, same class) and back-fill once
// from `Budget`. A row already carrying a parsed BudgetTotal is never re-parsed;
// a row whose BudgetTotal is blank re-parses whenever Budget is non-blank, so an
// amended no-budget row recovers (kimi F6). LastDisburseCycle is the writer's
// idempotency receipt (Task 4).
var INITIATIVE_BUDGET_COLUMNS_ = ['BudgetTotal', 'BudgetRemaining', 'LastDisburseCycle'];

// MIRROR of lib/initiativePhaseContract.js parseBudgetMoney — body text-identical.
// "$28M" → 28000000, "$12.5M" → 12500000, "$2.1B" → 2100000000, "$450K" → 450000,
// "28,000,000" → 28000000. Blank, negative, NaN or unknown suffix → null (never 0).
function parseBudgetMoney_(raw) {
  if (raw === null || raw === undefined) return null;
  var t = String(raw).trim().replace(/[\s,$]/g, '').toUpperCase();
  if (!t) return null;
  var m = /^(\d+(?:\.\d+)?)([KMB])?$/.exec(t);
  if (!m) return null;
  var n = Number(m[1]);
  if (!isFinite(n) || n < 0) return null;
  var mult = m[2] === 'K' ? 1e3 : m[2] === 'M' ? 1e6 : m[2] === 'B' ? 1e9 : 1;
  var v = Math.round(n * mult);
  return v > 0 ? v : null;
}

/** Which budget columns a header row lacks, in declared order. Pure. */
function missingInitiativeBudgetColumns_(header) {
  var have = header || [];
  var missing = [];
  for (var i = 0; i < INITIATIVE_BUDGET_COLUMNS_.length; i++) {
    if (have.indexOf(INITIATIVE_BUDGET_COLUMNS_[i]) === -1) missing.push(INITIATIVE_BUDGET_COLUMNS_[i]);
  }
  return missing;
}

/** Append any missing budget columns. Same contract as ensureInitiativeStageColumns_. */
function ensureInitiativeBudgetColumns_(sheet, header) {
  var missing = missingInitiativeBudgetColumns_(header);
  if (!missing.length) return false;
  var lastCol = sheet.getLastColumn();
  var short = (lastCol + missing.length) - sheet.getMaxColumns();
  if (short > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), short);
  sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  Logger.log('civicInitiativeEngine: engine.255 appended budget columns to Initiative_Tracker — ' + missing.join(', '));
  return true;
}

// Initiatives in the World Job 3 — OpensCycle: the Cycle a construction row opens.
// Engine-written at stand-up (or stamped once on a legacy build); a hand edit moves
// the opening. Mirror: lib BUILD_COLUMNS.
var INITIATIVE_BUILD_COLUMNS_ = ['OpensCycle'];

/** Append a missing OpensCycle column. Same contract as ensureInitiativeStageColumns_. */
function ensureInitiativeBuildColumns_(sheet, header) {
  var have = header || [];
  var missing = INITIATIVE_BUILD_COLUMNS_.filter(function (c) { return have.indexOf(c) === -1; });
  if (!missing.length) return false;
  var lastCol = sheet.getLastColumn();
  var short = (lastCol + missing.length) - sheet.getMaxColumns();
  if (short > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), short);
  sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  Logger.log('civicInitiativeEngine: Job 3 appended build columns to Initiative_Tracker — ' + missing.join(', '));
  return true;
}

// Initiatives in the World Job 4 — BizID: the Business_Ledger row this initiative
// became once approved, so "traceable to the initiative row" (acceptance 4) is a
// column, not a human reading two sheets side by side. Same self-arm class as
// OpensCycle. Backfill below is a five-row authored map (S334 legacy mints,
// `d37bb7cf`) — not a name matcher; future mints write BizID themselves at the
// mint site (builder call pending, see plan Job 4).
// engine.260 (builder-ruled 2026-09-25, "if we leave a couple open"): OpenTrackedSlots
// rides the same column class — a minted establishment's authored count of
// tracked-hire openings, read by getCivicOpenSlots_. Self-arms together with BizID.
var INITIATIVE_LINK_COLUMNS_ = ['BizID', 'OpenTrackedSlots'];

// Initiatives in the World Job 6 — a renewal vote on a passed row rides its own
// columns (the OverrideVoteCycle pattern), so VoteCycle/Outcome/Status keep the
// original vote. The seat move + Sunday fold stage RenewalVoteCycle/RenewalAmount
// and blank the other two; Phase 5 writes RenewalOutcome, the next fire's Phase 2
// credits the money and stamps RenewalCreditCycle. Mirror: lib RENEWAL_COLUMNS.
var INITIATIVE_RENEWAL_COLUMNS_ = ['RenewalVoteCycle', 'RenewalAmount', 'RenewalOutcome', 'RenewalCreditCycle'];

// Phases a program runs or disburses in — the ones a renewal can top up. Builds
// are absent: a build spends toward its operating floor and cannot run dry.
// Mirrors applyInitiativeImplementationEffects_'s RUN_SPEND_PHASES + the fund phase.
var INITIATIVE_RENEWABLE_PHASES_ = {
  'implementation-active': true, 'dispatch-live': true, 'pilot-active': true,
  'pilot_evaluation': true, 'operational': true, 'disbursement-active': true
};

/** Append missing renewal columns. Same contract as ensureInitiativeStageColumns_. */
function ensureInitiativeRenewalColumns_(sheet, header) {
  var have = header || [];
  var missing = [];
  for (var i = 0; i < INITIATIVE_RENEWAL_COLUMNS_.length; i++) {
    if (have.indexOf(INITIATIVE_RENEWAL_COLUMNS_[i]) === -1) missing.push(INITIATIVE_RENEWAL_COLUMNS_[i]);
  }
  if (!missing.length) return false;
  var lastCol = sheet.getLastColumn();
  var short = (lastCol + missing.length) - sheet.getMaxColumns();
  if (short > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), short);
  sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  Logger.log('civicInitiativeEngine: Job 6 appended renewal columns to Initiative_Tracker — ' + missing.join(', '));
  return true;
}

/**
 * The phase a dry-closed program was running in, read from the `(was <phase>)`
 * marker the Job 5 and engine.259 exhaustion notes carry. Last marker wins. Null
 * when the row never ran dry — a `complete` row without it is not renewable. Pure.
 */
function renewalDryClosePhase_(notes) {
  var re = /\(was ([a-z_-]+)\)/g, m, last = null;
  var t = String(notes == null ? '' : notes);
  while ((m = re.exec(t)) !== null) last = m[1];
  return last && INITIATIVE_RENEWABLE_PHASES_[last] === true ? last : null;
}

/** "$4M" / "$750K" — the renewal amount in the tracker's own money style. Pure. */
function renewalMoneyText_(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return '$' + (Math.round(n / 1e5) / 10) + 'M';
  if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Math.round(n);
}

/**
 * Is this row a program the council can renew? Input: the row's own cells as
 * strings/values. Returns {ok, amount, revivePhase} or {ok:false, reason}. Pure.
 */
function renewalEligibility_(r) {
  var status = String(r.status == null ? '' : r.status).trim().toLowerCase();
  var stage = String(r.stage == null ? '' : r.stage).trim();
  var phase = String(r.phase == null ? '' : r.phase).trim().toLowerCase();
  if (!initiativeVoted_(status, r.mayoral, r.policyDomain)) return { ok: false, reason: 'not a voted program' };
  if (stage !== 'Standing' && stage !== 'Delivering') return { ok: false, reason: 'stage ' + (stage || 'blank') };
  var revivePhase = null;
  if (phase === 'complete') {
    revivePhase = renewalDryClosePhase_(r.milestoneNotes);
    if (!revivePhase) return { ok: false, reason: 'complete, never ran dry' };
  } else if (INITIATIVE_RENEWABLE_PHASES_[phase] !== true) {
    return { ok: false, reason: 'phase ' + (phase || 'blank') + ' is not running' };
  }
  var amount = typeof r.amount === 'number' ? (r.amount > 0 ? Math.round(r.amount) : null) : parseBudgetMoney_(r.amount);
  if (!amount) return { ok: false, reason: 'no amount' };
  return { ok: true, amount: amount, revivePhase: revivePhase };
}

// Stages that count as "approved" for slot-seeding (civicStageStep_'s own list,
// mirrored — a row must have cleared Proposed to draw tracked-hire openings).
var INITIATIVE_APPROVED_STAGES_ = ['Funded', 'Standing', 'Delivering'];

/** Append a missing BizID column. Same contract as ensureInitiativeStageColumns_. */
function ensureInitiativeLinkColumns_(sheet, header) {
  var have = header || [];
  var missing = INITIATIVE_LINK_COLUMNS_.filter(function (c) { return have.indexOf(c) === -1; });
  if (!missing.length) return false;
  var lastCol = sheet.getLastColumn();
  var short = (lastCol + missing.length) - sheet.getMaxColumns();
  if (short > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), short);
  sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  Logger.log('civicInitiativeEngine: Job 4 appended link columns to Initiative_Tracker — ' + missing.join(', '));
  return true;
}

// The five S334 legacy mints (d37bb7cf, 2026-07-27) — matched by InitiativeID,
// confirmed against Business_Ledger by both Name and Budget/Annual_Revenue
// (INIT-003's name has since diverged to "...Phase II — Visioning" under the
// 2026-09-21 stage-machine ruling, but its $230M Budget still ties it to
// BIZ-00096). A hand-authored map, not a fuzzy match — never trust a guess here.
var INITIATIVE_BIZ_LEGACY_MAP_ = {
  'INIT-001': 'BIZ-00094', 'INIT-002': 'BIZ-00095', 'INIT-003': 'BIZ-00096',
  'INIT-005': 'BIZ-00097', 'INIT-007': 'BIZ-00098'
};

/**
 * One-time backfill: blank BizID + a known legacy InitiativeID → the mapped
 * BIZ_ID. Never overwrites a non-blank BizID (a hand edit or a future mint
 * wins). Mirrors planInitiativeBudgetBackfill_'s contract.
 */
function planInitiativeBizLinkBackfill_(header, rows) {
  var iId = header.indexOf('InitiativeID'), iBiz = header.indexOf('BizID');
  var out = { bizId: [], changed: 0 };
  if (iId < 0 || iBiz < 0) return out;
  for (var r = 0; r < rows.length; r++) {
    var current = rows[r][iBiz];
    var mapped = INITIATIVE_BIZ_LEGACY_MAP_[String(rows[r][iId] || '').trim()];
    if (mapped && (current === '' || current === null || current === undefined)) {
      out.bizId.push([mapped]);
      out.changed++;
    } else {
      out.bizId.push([current]);
    }
  }
  return out;
}

/** Apply planInitiativeBizLinkBackfill_'s plan via a single-column range write. */
function backfillInitiativeBizLinks_(sheet, header, rows) {
  var plan = planInitiativeBizLinkBackfill_(header, rows);
  if (!plan.changed) return plan;
  var iBiz = header.indexOf('BizID');
  sheet.getRange(2, iBiz + 1, plan.bizId.length, 1).setValues(plan.bizId);
  Logger.log('civicInitiativeEngine: Job 4 backfilled ' + plan.changed + ' BizID link(s) from the S334 legacy map');
  return plan;
}

/**
 * One-time seed: a linked (`BizID` non-blank), approved (`Stage` ∈
 * INITIATIVE_APPROVED_STAGES_) row with a blank OpenTrackedSlots gets the
 * `civicOpenSlots` dial's value. Never overwrites a non-blank OpenTrackedSlots —
 * a hand edit or the engine's own later decrement wins.
 */
function planInitiativeOpenSlotsBackfill_(header, rows, startingSlots) {
  var iBiz = header.indexOf('BizID'), iSlots = header.indexOf('OpenTrackedSlots'), iStage = header.indexOf('Stage');
  var out = { slots: [], changed: 0 };
  if (iBiz < 0 || iSlots < 0 || iStage < 0) return out;
  for (var r = 0; r < rows.length; r++) {
    var current = rows[r][iSlots];
    var bizId = String(rows[r][iBiz] || '').trim();
    var stage = String(rows[r][iStage] || '').trim();
    var blank = current === '' || current === null || current === undefined;
    if (bizId && blank && INITIATIVE_APPROVED_STAGES_.indexOf(stage) >= 0) {
      out.slots.push([startingSlots]);
      out.changed++;
    } else {
      out.slots.push([current]);
    }
  }
  return out;
}

/** Apply planInitiativeOpenSlotsBackfill_'s plan via a single-column range write. */
function backfillInitiativeOpenSlots_(ctx, sheet, header, rows) {
  var startingSlots = getCivicOpenSlots_(ctx);
  var plan = planInitiativeOpenSlotsBackfill_(header, rows, startingSlots);
  if (!plan.changed) return plan;
  var iSlots = header.indexOf('OpenTrackedSlots');
  sheet.getRange(2, iSlots + 1, plan.slots.length, 1).setValues(plan.slots);
  Logger.log('civicInitiativeEngine: engine.260 seeded ' + plan.changed + ' OpenTrackedSlots row(s) at ' + startingSlots);
  return plan;
}

/** Tracked-hire openings a newly-minted civic establishment starts with. Fail-loud on a missing dial. */
function getCivicOpenSlots_(ctx) {
  var raw = ctx && ctx.config ? ctx.config.civicOpenSlots : undefined;
  var value = Number(raw);
  if (raw === '' || raw === null || raw === undefined || !isFinite(value) || value < 0 || value > 10) {
    throw new Error('civic open slots: invalid or missing World_Config.civicOpenSlots');
  }
  return Math.floor(value);
}

/**
 * Publish S.civicOpenSlots for runCareerEngine_'s rehire matcher: every row
 * with a positive OpenTrackedSlots keyed by BizID. Deliberately carries no
 * sheet row/column — the Node-side hourly civic tick (cron-civic-run.js,
 * civic.39) writes this same tab independently of the weekly engine fire and
 * can append a row (INIT-008 landed that way) between this publish and Phase
 * 10. A coordinate captured here would risk decrementing the wrong row if a
 * row landed above it in that window. runCareerEngine_ resolves the row fresh,
 * by BizID, at the moment it actually queues a decrement — the only point a
 * coordinate is safe to use.
 */
function publishCivicOpenSlots_(ctx, header, rows) {
  var iBiz = header.indexOf('BizID'), iSlots = header.indexOf('OpenTrackedSlots');
  var S = ctx.summary || (ctx.summary = {});
  S.civicOpenSlots = {};
  if (iBiz < 0 || iSlots < 0) return;
  for (var r = 0; r < rows.length; r++) {
    var bizId = String(rows[r][iBiz] || '').trim();
    var slots = Number(rows[r][iSlots]);
    if (!bizId || !isFinite(slots) || slots <= 0) continue;
    S.civicOpenSlots[bizId] = { slots: Math.floor(slots) };
  }
}

/**
 * Pure planner for the back-fill: given the header and the data rows, return
 * the BudgetTotal / BudgetRemaining vectors to write and how many rows changed.
 * Rules: BudgetTotal blank + Budget parses → BudgetTotal = parsed; BudgetRemaining
 * blank + BudgetTotal present (old or new) → BudgetRemaining = BudgetTotal. A
 * parsed BudgetTotal is never overwritten; a non-blank BudgetRemaining never is.
 */
function planInitiativeBudgetBackfill_(header, rows) {
  var iB = header.indexOf('Budget'), iT = header.indexOf('BudgetTotal'), iR = header.indexOf('BudgetRemaining');
  var out = { total: [], remaining: [], changed: 0, unparsed: [] };
  if (iB < 0 || iT < 0 || iR < 0) return out;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var curT = row[iT], curR = row[iR];
    var tBlank = curT === '' || curT === null || curT === undefined;
    var rBlank = curR === '' || curR === null || curR === undefined;
    var newT = curT, newR = curR, touched = false;
    if (tBlank) {
      var raw = row[iB];
      var rawBlank = raw === '' || raw === null || raw === undefined;
      if (!rawBlank) {
        var parsed = parseBudgetMoney_(raw);
        if (parsed !== null) { newT = parsed; touched = true; }
        else out.unparsed.push(String(row[header.indexOf('InitiativeID')] || ('row' + (r + 2))) + ':' + String(raw));
      }
    }
    var haveT = !(newT === '' || newT === null || newT === undefined) && isFinite(Number(newT));
    if (rBlank && haveT) { newR = Number(newT); touched = true; }
    if (touched) out.changed++;
    out.total.push([newT]); out.remaining.push([newR]);
  }
  return out;
}

/** Execute the back-fill as two column-vector writes; returns the plan. */
function backfillInitiativeBudgets_(sheet, header, rows) {
  var plan = planInitiativeBudgetBackfill_(header, rows);
  if (!plan.changed) return plan;
  var iT = header.indexOf('BudgetTotal'), iR = header.indexOf('BudgetRemaining');
  sheet.getRange(2, iT + 1, rows.length, 1).setValues(plan.total);
  sheet.getRange(2, iR + 1, rows.length, 1).setValues(plan.remaining);
  Logger.log('civicInitiativeEngine: engine.255 budget back-fill — ' + plan.changed + ' row(s) stamped' + (plan.unparsed.length ? ', unparsed: ' + plan.unparsed.join(' ') : ''));
  return plan;
}

// MIRROR of lib/initiativePhaseContract.js stageRequirementWith — body text-identical.
function civicStageRequirementWith_(catalogByDomain, input) {
  var inp = input || {};
  var stage = String(inp.stage == null ? '' : inp.stage).trim();
  if (!stage) return null;
  var phase = String(inp.phase == null ? '' : inp.phase).trim().toLowerCase();
  var out = { stage: stage, next: null, clears: false, moveThatClears: null, blocked: null, text: '' };

  if (['Proposed', 'Funded', 'Standing', 'Delivering'].indexOf(stage) < 0) {
    out.blocked = 'unknown-stage';
    out.text = stage + ' — not a stage this model knows';
    return out;
  }
  // A negative phase wins over the stage: nothing advances while the row is down.
  if (phase === 'stalled') {
    out.blocked = 'stalled';
    out.moveThatClears = 'work';
    out.text = 'stalled — one work move revives it';
    return out;
  }
  if (phase === 'blocked' || phase === 'suspended' || phase === 'defunded') {
    out.blocked = phase;
    out.text = phase + ' — no seat move revives it';
    return out;
  }
  if (stage === 'Proposed') {
    out.next = 'Funded';
    out.text = 'Proposed — a passed council vote funds it';
    return out;
  }
  if (stage === 'Funded') {
    var work = Number(inp.lastWorkCycle);
    var since = Number(inp.lastStageChangeCycle);
    out.next = 'Standing';
    out.moveThatClears = 'work';
    // >= on purpose. The Sunday fold stamps LastWorkCycle with the CLOSING Cycle's
    // number (cron-civic-run.js foldMovesIntoDecisions), and the chain for Cycle N
    // always runs after fire N. So a row funded at fire N whose work is stamped N
    // DID get that work after it was funded; a strict > would cost every row a Cycle.
    // Work from an earlier week is stamped N-1 or lower and still cannot clear.
    out.clears = isFinite(work) && isFinite(since) && work > 0 && since > 0 && work >= since;
    out.text = out.clears
      ? 'Funded — work landed; it stands up next Cycle'
      : 'Funded — one work move stands it up';
    return out;
  }
  if (stage === 'Standing') {
    // Job 3: a site under construction treats nobody and is judged on nothing
    // until it opens; the untended clock still runs on it.
    if (phase === 'construction-planning' || phase === 'construction-active') {
      var opens = Number(inp.opensCycle);
      out.blocked = 'building';
      out.moveThatClears = 'work';
      out.text = isFinite(opens) && opens >= 1
        ? 'Standing — under construction; opens at C' + opens + ' if work keeps landing'
        : 'Standing — under construction; the engine sets its opening at the next Cycle';
      return out;
    }
    var entry = catalogByDomain[String(inp.policyDomain == null ? '' : inp.policyDomain).trim().toLowerCase()];
    if (!entry || entry.playable !== true) {
      out.blocked = 'no-delivering-gate';
      out.text = 'Standing — no delivering gate exists for this domain yet';
      return out;
    }
    var m = entry.stage3Metric;
    // A gate whose metric the engine cannot read yet is not a live gate: say so,
    // and the losing clock stays off it (ruling 3 — no clock on an unbuilt exit).
    if (m.scope !== 'hood' && m.scope !== 'station-serving-hood') {
      out.blocked = 'no-delivering-reader';
      out.text = 'Standing — the delivering gate for this domain cannot be read yet';
      return out;
    }
    out.next = 'Delivering';
    out.clears = inp.metricMoved === true;
    out.text = 'Standing — delivers when ' + m.column.join(' + ') + ' moves ' + m.direction + ' against its baseline';
    return out;
  }
  out.text = 'Delivering — the service is reaching people; it slips back to Standing if the metric stops holding';
  return out;
}

function civicStageRequirement_(input) {
  return civicStageRequirementWith_(CIVIC_STAGE_CATALOG_, input);
}

// MIRROR of lib/initiativePhaseContract.js stageBaselineFrom — body text-identical (parity-tested).
function civicStageBaselineFrom_(input) {
  var inp = input || {};
  var fail = function (reason) { return { ok: false, reason: reason, descriptor: null }; };
  var metric = inp.metric || {};
  var columns = Array.isArray(metric.column) ? metric.column.slice() : [];
  if ((metric.scope !== 'hood' && metric.scope !== 'station-serving-hood') || !columns.length) return fail('no-hood-reader');
  if (metric.direction !== 'up' && metric.direction !== 'down') return fail('bad-direction');
  if (inp.origin !== 'vote' && inp.origin !== 'conversion') return fail('bad-origin');
  var capture = Number(inp.captureCycle);
  if (!isFinite(capture) || capture < 1) return fail('bad-capture-cycle');
  var cohort = inp.cohort || {};
  var obs = Number(cohort.cycle);
  if (cohort.available !== true || cohort.tab !== metric.tab || !cohort.rows || !isFinite(obs) || obs < 1) {
    return fail(cohort.reason || 'cohort-unavailable');
  }
  var cohortScope = cohort.scope || 'hood';
  if (cohortScope !== metric.scope) return fail('cohort-scope-mismatch');
  if (obs > capture) return fail('cohort-from-the-future');
  var hoods = [];
  (inp.hoods || []).forEach(function (h) {
    var name = String(h == null ? '' : h).trim();
    if (name && hoods.indexOf(name) < 0) hoods.push(name);
  });
  hoods.sort();
  if (!hoods.length) return fail('no-target-hoods');
  var num = function (v) {
    return (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(Number(v)) ? Number(v) : null;
  };
  var all = Object.keys(cohort.rows).sort();
  var keys = {}, middle = {};
  for (var c = 0; c < columns.length; c++) {
    var col = columns[c], levels = [];
    for (var a = 0; a < all.length; a++) {
      var lv = num((cohort.rows[all[a]] || {})[col]);
      if (lv === null) return fail('city-reading-missing:' + all[a] + '.' + col);
      levels.push(lv);
    }
    levels.sort(function (x, y) { return x - y; });
    var mid = Math.floor(levels.length / 2);
    var med = levels.length % 2 ? levels[mid] : (levels[mid - 1] + levels[mid]) / 2;
    if (!(med > 0)) return fail('city-middle-not-positive:' + col);
    middle[col] = med;
    for (var t = 0; t < hoods.length; t++) {
      if (!Object.prototype.hasOwnProperty.call(cohort.rows, hoods[t])) return fail('target-hood-missing:' + hoods[t]);
      keys[hoods[t]] = keys[hoods[t]] || {};
      keys[hoods[t]][col] = num(cohort.rows[hoods[t]][col]);
    }
  }
  return { ok: true, reason: null, descriptor: {
    v: 1, origin: inp.origin, cycle: obs, captureCycle: capture, tab: metric.tab, columns: columns,
    scope: metric.scope, direction: metric.direction, cityN: all.length, city: all, keys: keys, cityMiddle: middle
  } };
}

// MIRROR of lib/initiativePhaseContract.js deliveryEdge — body text-identical (parity-tested).

function civicDeliveryEdge_(baseline, cohort) {
  var fail = function (reason) { return { available: false, reason: reason, cycle: null, edges: null, minEdge: null }; };
  var b = baseline;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || b.v !== 1 || !Array.isArray(b.columns) || !b.columns.length || !b.keys || !b.cityMiddle ||
      (b.direction !== 'up' && b.direction !== 'down') || !isFinite(Number(b.cycle)) ||
      (b.scope !== 'hood' && b.scope !== 'station-serving-hood')) return fail('baseline-unavailable');
  var co = cohort || {};
  if (co.available !== true || !co.rows) return fail(co.reason || 'cohort-unavailable');
  if (co.tab !== b.tab) return fail('cohort-tab-mismatch');
  if ((co.scope || 'hood') !== b.scope) return fail('cohort-scope-mismatch');
  var obs = Number(co.cycle);
  if (!isFinite(obs) || !(obs > Number(b.cycle))) return fail('observation-not-after-baseline');
  var all = Object.keys(co.rows).sort();
  if (isFinite(Number(b.cityN)) && all.length !== Number(b.cityN)) return fail('city-membership-changed');
  if (Array.isArray(b.city) && b.city.join('|') !== all.join('|')) return fail('city-membership-changed');
  var hoods = Object.keys(b.keys).sort();
  if (!hoods.length) return fail('baseline-cohort-empty');
  var num = function (v) {
    return (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(Number(v)) ? Number(v) : null;
  };
  var edges = {}, minEdge = null;
  for (var c = 0; c < b.columns.length; c++) {
    var col = b.columns[c], levels = [];
    for (var a = 0; a < all.length; a++) {
      var lv = num((co.rows[all[a]] || {})[col]);
      if (lv === null) return fail('city-reading-missing:' + all[a] + '.' + col);
      levels.push(lv);
    }
    levels.sort(function (x, y) { return x - y; });
    var mid = Math.floor(levels.length / 2);
    var med = levels.length % 2 ? levels[mid] : (levels[mid - 1] + levels[mid]) / 2;
    var baseMed = num(b.cityMiddle[col]);
    if (!(med > 0) || baseMed === null || !(baseMed > 0)) return fail('city-middle-not-positive:' + col);
    var nowSum = 0, baseSum = 0;
    for (var t = 0; t < hoods.length; t++) {
      if (!Object.prototype.hasOwnProperty.call(co.rows, hoods[t])) return fail('target-hood-missing:' + hoods[t]);
      var nowV = num(co.rows[hoods[t]][col]);
      var baseV = num((b.keys[hoods[t]] || {})[col]);
      if (nowV === null || baseV === null) return fail('target-reading-missing:' + hoods[t] + '.' + col);
      nowSum += nowV / med;
      baseSum += baseV / baseMed;
    }
    var edge = b.direction === 'down' ? (baseSum - nowSum) / hoods.length : (nowSum - baseSum) / hoods.length;
    edges[col] = Math.round(edge * 1000000) / 1000000;
    if (minEdge === null || edges[col] < minEdge) minEdge = edges[col];
  }
  return { available: true, reason: null, cycle: obs, edges: edges, minEdge: minEdge };
}

// MIRROR of lib/initiativePhaseContract.js deliveryHoldStep — body text-identical (parity-tested).
function civicDeliveryHoldStep_(input) {
  var inp = input || {};
  var prev = inp.hold;
  if (typeof prev === 'string') { try { prev = prev.trim() ? JSON.parse(prev) : null; } catch (e) { prev = null; } }
  var cnt = function (v) { var x = Number(v); return isFinite(x) && x > 0 ? Math.floor(x) : 0; };
  var state = { v: 1, obs: 0, up: 0, down: 0, first: 0, regressed: 0, m: null, r: null, st: 0 };
  if (prev && typeof prev === 'object' && prev.v === 1) {
    state.obs = cnt(prev.obs); state.up = cnt(prev.up); state.down = cnt(prev.down);
    state.first = cnt(prev.first); state.regressed = cnt(prev.regressed);
    state.m = isFinite(Number(prev.m)) && prev.m !== null && prev.m !== '' ? Number(prev.m) : null;
    state.r = isFinite(Number(prev.r)) && prev.r !== null && prev.r !== '' ? Number(prev.r) : null;
    state.st = cnt(prev.st);   // stall-entry Cycle (stallClock's field) — carried, never judged here
  }
  var same = function (reason) { return { changed: false, hold: state, verdict: null, firstDelivery: false, reason: reason }; };
  var stage = String(inp.stage == null ? '' : inp.stage).trim();
  if (stage !== 'Standing' && stage !== 'Delivering') return same('not-a-hold-stage');
  var margin = Number(inp.margin), share = Number(inp.regressShare), need = Number(inp.holdCycles), fire = Number(inp.fireCycle);
  if (!isFinite(margin) || margin < 0 || !isFinite(share) || share < 0 || share > 1 ||
      !isFinite(need) || need < 1 || Math.floor(need) !== need || !isFinite(fire) || fire < 1) return same('bad-dials');
  var obs = Number(inp.obsCycle);
  if (!isFinite(obs) || obs < 1) return same('no-observation');
  if (obs <= state.obs) return same('already-counted');
  // First-service gate (codex F3): an observation at or before the stage-change
  // Cycle is pre-service ONLY for a row that has never been counted — a stand-up at
  // S cannot move S's numbers. Once the streak has seen an observation the service
  // was already running, so a forward change (delivery) resets tend but takes no
  // observation holiday: H consecutive stays H consecutive through it.
  var after = Number(inp.eligibleAfter);
  if (!isFinite(after) || after < 1) return same('no-stage-change-cycle');
  if (!state.obs && !(obs > after)) return same('not-yet-eligible');
  var next = { v: 1, obs: obs, up: state.up, down: state.down, first: state.first, regressed: state.regressed, m: margin, r: share, st: state.st };
  if ((state.obs && obs !== state.obs + 1) || (state.m !== null && state.m !== margin) || (state.r !== null && state.r !== share)) { next.up = 0; next.down = 0; }
  var edge = inp.edge || {};
  if (edge.available !== true || Number(edge.cycle) !== obs || !isFinite(Number(edge.minEdge)) || edge.minEdge === null) {
    next.up = 0; next.down = 0;
    return { changed: true, hold: next, verdict: null, firstDelivery: false, reason: 'edge-unavailable' };
  }
  var e = Number(edge.minEdge), tol = 1e-9, verdict = null, firstDelivery = false;
  if (stage === 'Standing') {
    next.down = 0;
    next.up = e + tol >= margin ? next.up + 1 : 0;
    if (next.up >= need) verdict = 'deliver';
  } else {
    next.up = 0;
    next.down = e + tol < margin * share ? next.down + 1 : 0;
    if (next.down >= need) verdict = 'regress';
  }
  if (verdict === 'deliver') {
    next.up = 0; next.down = 0;
    if (!next.first) { next.first = fire; firstDelivery = true; }
  } else if (verdict === 'regress') {
    next.up = 0; next.down = 0;
    next.regressed = fire;
  }
  return { changed: true, hold: next, verdict: verdict, firstDelivery: firstDelivery, reason: null };
}

// MIRROR of lib/initiativePhaseContract.js stallClock — body text-identical (parity-tested).
function civicStallClock_(input) {
  var inp = input || {};
  var out = { clock: null, reference: 0, elapsed: 0, limit: 0, stalled: false, reason: null };
  var stage = String(inp.stage == null ? '' : inp.stage).trim();
  if (!stage) { out.reason = 'legacy-row'; return out; }
  if (stage === 'Proposed') { out.reason = 'no-clock-on-proposed'; return out; }
  if (['Funded', 'Standing', 'Delivering'].indexOf(stage) < 0) { out.reason = 'unknown-stage'; return out; }
  var phase = String(inp.phase == null ? '' : inp.phase).trim().toLowerCase();
  if (phase === 'stalled' || phase === 'blocked' || phase === 'suspended' || phase === 'defunded') { out.reason = 'already-down:' + phase; return out; }
  var cycle = Number(inp.cycle);
  if (!isFinite(cycle) || cycle < 1) { out.reason = 'no-cycle'; return out; }
  var change = Number(inp.lastStageChangeCycle);
  var work = Number(inp.lastWorkCycle);
  var changeOk = isFinite(change) && change >= 1;
  var workOk = isFinite(work) && work >= 1;
  var limit;
  if (stage === 'Funded') {
    if (!changeOk) { out.reason = 'no-stage-change-cycle'; return out; }
    out.clock = 'funded';
    out.reference = change;
    limit = Number(inp.stallCycles);
  } else {
    var ref = Math.max(changeOk ? change : 0, workOk ? work : 0);
    if (!(ref >= 1)) { out.reason = 'no-reference-cycle'; return out; }
    out.clock = 'untended';
    out.reference = ref;
    limit = Number(inp.untendedStallCycles);
  }
  if (!isFinite(limit) || limit < 1) { out.clock = null; out.reason = 'bad-dial'; return out; }
  out.limit = limit;
  out.elapsed = Math.max(0, cycle - out.reference);
  out.stalled = out.elapsed > limit;
  return out;
}

// MIRROR of lib/initiativePhaseContract.js reviveDecision — body text-identical (parity-tested).
function civicReviveDecision_(input) {
  var inp = input || {};
  var stage = String(inp.stage == null ? '' : inp.stage).trim();
  var phase = String(inp.phase == null ? '' : inp.phase).trim().toLowerCase();
  if (!stage) return { revive: false, phase: null, reason: 'legacy-row' };
  if (['Funded', 'Standing', 'Delivering'].indexOf(stage) < 0) return { revive: false, phase: null, reason: 'not-a-stall-stage' };
  if (phase !== 'stalled') return { revive: false, phase: null, reason: 'not-stalled' };
  var st = Number(inp.stallCycle);
  if (!isFinite(st) || st < 1) return { revive: false, phase: null, reason: 'no-stall-cycle' };
  var work = Number(inp.lastWorkCycle);
  if (!isFinite(work) || work < 1) return { revive: false, phase: null, reason: 'no-work' };
  // >= : the fold stamps the closing Cycle, and a stall decided at fire N leaves
  // that week's work stamped N — it DID land after the stall (same rule as the
  // Funded work gate).
  if (!(work >= st)) return { revive: false, phase: null, reason: 'work-predates-stall' };
  var cycle = Number(inp.cycle);
  if (isFinite(cycle) && cycle >= 1 && work > cycle) return { revive: false, phase: null, reason: 'work-from-the-future' };
  var prior = String(inp.priorPhase == null ? '' : inp.priorPhase).trim();
  if (['stalled', 'blocked', 'suspended', 'defunded'].indexOf(prior.toLowerCase()) >= 0) prior = '';
  if (!prior) prior = stage === 'Funded' ? 'vote-ready' : 'operational';
  return { revive: true, phase: prior, reason: null };
}


/**
 * civic.38 Task 4 — the stage step. PURE: one row's fields in, the change out (or
 * null). At most one transition per call, and the transitions are idempotent, so
 * the three call sites in runCivicInitiativeEngine_ cannot double-step a row.
 *
 *   Proposed -> Funded    a passed bill the mayor signed, or an override. Phase is
 *                         left alone: money approved, nothing standing yet.
 *   Funded   -> Standing  civicStageRequirement_ says the work gate cleared. The
 *                         engine writes phase `operational` — the one phase every
 *                         effect channel accepts (health relief, transit ridership
 *                         lifts only on operational/complete/open, the hood fold
 *                         at 0.9). A seat never picks its own phase.
 *   Standing <-> Delivering  NOT here — that gate is an observation, not a move:
 *                         applyCivicDeliveryStep_ (frozen cohort + StageHold streak).
 *
 * Only a voted row steps: a vetoed, failed or still-pending row keeps its Stage.
 */
var CIVIC_STANDING_PHASE_ = 'operational';

// Initiatives in the World Job 3 (builder 2026-09-25): a built thing takes time.
// A build category stands up as a construction site and opens on the calendar;
// every other category opens at stand-up, as before. Weeks per category are the
// World_Config dials civicBuildCycles_<domain> (seeded by ensureEngine213Config_).
var CIVIC_BUILD_PHASE_ = 'construction-active';
var CIVIC_BUILD_DOMAINS_ = ['health', 'education', 'transit', 'sports', 'environment'];
var CIVIC_CONSTRUCTION_PHASES_ = ['construction-planning', 'construction-active'];

/** Weeks a domain takes to build; 0 for a no-build domain. Fail-loud on a missing dial. */
function getCivicBuildCycles_(ctx, domain) {
  var d = String(domain == null ? '' : domain).trim().toLowerCase();
  if (CIVIC_BUILD_DOMAINS_.indexOf(d) < 0) return 0;
  var key = 'civicBuildCycles_' + d;
  var raw = ctx && ctx.config ? ctx.config[key] : undefined;
  var value = Number(raw);
  if (raw === '' || raw === null || raw === undefined || !isFinite(value) || value < 0 || value > 52) {
    throw new Error('civic build clock: invalid or missing World_Config.' + key);
  }
  return Math.floor(value);
}

function civicStageStep_(st) {
  var stage = String(st.stage == null ? '' : st.stage).trim();
  if (!stage) return null;
  var status = String(st.status == null ? '' : st.status).trim().toLowerCase();
  var voted = initiativeVoted_(status, st.mayoralAction, st.policyDomain);
  if (!voted) return null;
  var cycle = Number(st.cycle);
  if (!isFinite(cycle) || cycle < 1) return null;

  if (stage === 'Proposed') {
    return { stage: 'Funded', lastStageChangeCycle: cycle, phase: null, from: 'Proposed' };
  }
  if (stage === 'Funded') {
    var req = civicStageRequirement_({
      stage: stage, phase: st.phase, policyDomain: st.policyDomain,
      lastWorkCycle: st.lastWorkCycle, lastStageChangeCycle: st.lastStageChangeCycle
    });
    if (!req || req.clears !== true || req.next !== 'Standing') return null;
    // A row funded THIS fire cannot also stand up this fire: the work that clears
    // it lands through the Sunday gate, after the fire.
    if (Number(st.lastStageChangeCycle) >= cycle) return null;
    // Job 3: a build category stands up as a site and opens `build` Cycles later.
    var build = Number(st.buildCycles);
    if (isFinite(build) && build > 0) {
      return { stage: 'Standing', lastStageChangeCycle: cycle, phase: CIVIC_BUILD_PHASE_, opensCycle: cycle + Math.floor(build), from: 'Funded' };
    }
    return { stage: 'Standing', lastStageChangeCycle: cycle, phase: CIVIC_STANDING_PHASE_, from: 'Funded' };
  }
  return null;
}

/**
 * Job 3 — the build clock on a Standing construction row. Pure.
 *   st { stage, status, mayoralAction, phase, opensCycle, voteCycle, lastStageChangeCycle, buildCycles, cycle }
 * Returns null (nothing to do) or { opensCycle, stamp, open }:
 *   stamp — OpensCycle was blank and is written now. A legacy row that was already
 *           building (INIT-005, construction-active since its C80 vote) counts its
 *           build from VoteCycle (builder 2026-09-25), else from LastStageChangeCycle.
 *   open  — the build has run its time: phase -> operational. A stalled row is not
 *           in a construction phase, so an untended build never opens; its revival
 *           restores the construction phase and the clock it already had.
 */
function civicBuildOpenStep_(st) {
  if (String(st.stage == null ? '' : st.stage).trim() !== 'Standing') return null;
  var status = String(st.status == null ? '' : st.status).trim().toLowerCase();
  var voted = initiativeVoted_(status, st.mayoralAction, st.policyDomain);
  if (!voted) return null;
  var phase = String(st.phase == null ? '' : st.phase).trim().toLowerCase();
  if (CIVIC_CONSTRUCTION_PHASES_.indexOf(phase) < 0) return null;
  var cycle = Number(st.cycle);
  if (!isFinite(cycle) || cycle < 1) return null;
  var opens = Number(st.opensCycle);
  var stamp = false;
  if (String(st.opensCycle == null ? '' : st.opensCycle).trim() === '' || !isFinite(opens) || opens < 1) {
    var start = Number(st.voteCycle);
    if (!isFinite(start) || start < 1) start = Number(st.lastStageChangeCycle);
    if (!isFinite(start) || start < 1) return null;
    var build = Number(st.buildCycles);
    opens = start + (isFinite(build) && build > 0 ? Math.floor(build) : 0);
    stamp = true;
  }
  return { opensCycle: opens, stamp: stamp, open: cycle >= opens };
}

/** Apply civicBuildOpenStep_ to one tracker row IN PLACE; carries the left phase like a stand-up. */
function applyCivicBuildOpen_(ctx, row, ix, cycle) {
  if (!(ix.opens >= 0) || !(ix.phase >= 0)) return false;
  var cell = function (i) { return i >= 0 ? row[i] : ''; };
  var phase = String(cell(ix.phase) || '').trim().toLowerCase();
  if (CIVIC_CONSTRUCTION_PHASES_.indexOf(phase) < 0) return false;
  var res = civicBuildOpenStep_({
    stage: cell(ix.stage), status: cell(ix.status), mayoralAction: cell(ix.mayoralAction), policyDomain: cell(ix.policyDomain),
    phase: phase, opensCycle: cell(ix.opens), voteCycle: cell(ix.voteCycle),
    lastStageChangeCycle: cell(ix.lastStageChange),
    buildCycles: getCivicBuildCycles_(ctx, cell(ix.policyDomain)), cycle: cycle
  });
  if (!res || (!res.stamp && !res.open)) return false;
  var initKey = String(cell(ix.id) || '').trim() || String(cell(ix.name) || '').trim();
  if (res.stamp) {
    row[ix.opens] = res.opensCycle;
    Logger.log('civicInitiativeEngine: ' + initKey + ' build clock stamped — opens at C' + res.opensCycle);
  }
  if (res.open) {
    var left = String(cell(ix.phase) || '').trim();
    row[ix.phase] = CIVIC_STANDING_PHASE_;
    var S = ctx.summary;
    S.initiativeEnginePhaseMoves = S.initiativeEnginePhaseMoves || {};
    S.initiativeEnginePhaseMoves[initKey] = left;
    // The row says so in the world's words: desks, the office and the MCP read
    // MilestoneNotes, not the phase column (engine.259 writes this cell for the fund too).
    if (ix.milestone >= 0) {
      var prior = String(cell(ix.milestone) == null ? '' : cell(ix.milestone)).trim();
      row[ix.milestone] = (prior ? prior + '\n' : '') + 'C' + cycle + ': opened — construction complete, open to the public.';
    }
    Logger.log('civicInitiativeEngine: ' + initKey + ' OPENED at C' + cycle + ' — build ran to C' + res.opensCycle + '; phase ' + left + ' -> ' + CIVIC_STANDING_PHASE_);
  }
  if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  return true;
}

/**
 * Apply civicStageStep_ to one tracker row IN PLACE. Returns true when the row
 * changed. Needs Stage + LastStageChangeCycle on the header; without them the
 * stage model is off for this fire (the self-arm restores them at the next read).
 *
 * Plan ruling 7: a phase this engine writes at Phase 5 is already inside
 * S.initiativePhases by the time Phase 9 carries it, so next Cycle's Phase-2
 * transition detector would see old == new and the business lift would never
 * fire. The phase the row LEFT rides forward in S.initiativeEnginePhaseMoves,
 * keyed exactly as the detector keys its own lookup (InitiativeID, else Name).
 */
function applyCivicStageMove_(ctx, row, ix, cycle) {
  if (!ix || ix.stage < 0 || ix.lastStageChange < 0) return false;
  var cell = function (i) { return i >= 0 ? row[i] : ''; };
  var funded = String(cell(ix.stage) == null ? '' : cell(ix.stage)).trim() === 'Funded';
  var step = civicStageStep_({
    stage: cell(ix.stage), status: cell(ix.status), mayoralAction: cell(ix.mayoralAction),
    phase: cell(ix.phase), policyDomain: cell(ix.policyDomain),
    lastWorkCycle: cell(ix.lastWork), lastStageChangeCycle: cell(ix.lastStageChange), cycle: cycle,
    // Job 3: without the OpensCycle column a build could never open — stand up open.
    buildCycles: funded && ix.opens >= 0 ? getCivicBuildCycles_(ctx, cell(ix.policyDomain)) : 0
  });
  if (!step) return false;
  if (step.opensCycle && ix.opens >= 0) row[ix.opens] = step.opensCycle;
  // Keyed EXACTLY as both readers key it: trimmed InitiativeID, else trimmed Name
  // (applyInitiativeImplementationEffects.js, updateCivicApprovalRatings.js). An
  // untrimmed Name fallback missed the carry and lost the advancement (codex F3).
  var initKey = String(cell(ix.id) || '').trim() || String(cell(ix.name) || '').trim();
  row[ix.stage] = step.stage;
  row[ix.lastStageChange] = step.lastStageChangeCycle;
  if (step.phase && ix.phase >= 0) {
    var left = String(cell(ix.phase) || '').trim();
    if (left !== step.phase) {
      row[ix.phase] = step.phase;
      var S = ctx.summary;
      S.initiativeEnginePhaseMoves = S.initiativeEnginePhaseMoves || {};
      // A row that never had a phase stood up from nothing: carry `announced`
      // (intensity 0), the arc's opening phase. The Phase-2 detector needs a truthy
      // prior phase, so a blank here silently dropped the advancement (codex F4).
      S.initiativeEnginePhaseMoves[initKey] = left || 'announced';
    }
  }
  // engine.322: the next-action line and its Cycle were written for the stage the row just left
  // (INIT-009, Funded at C118, still read "Hold and Clerk-certify the full-council roll call").
  // Blank both — the seats write the next one; a staged row never reads silence off the Cycle
  // (updateCivicApprovalRatings.js), and every reader takes a blank as "none set".
  if (ix.nextAction >= 0) row[ix.nextAction] = '';
  if (ix.nextActionCycle >= 0) row[ix.nextActionCycle] = '';
  if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  Logger.log('civicInitiativeEngine: ' + initKey + ' stage ' + step.from + ' -> ' + step.stage +
             (step.phase ? ' (phase -> ' + step.phase + ')' : '') + (step.opensCycle ? ', opens at C' + step.opensCycle : '') + ' at C' + cycle);
  return true;
}

/**
 * The ONE stage entry point for a tracker row (three call sites in
 * runCivicInitiativeEngine_). In order: revival, the vote/work move, the
 * once-only baseline stamp, the Delivering hold, the losing clock. Each half is idempotent within a fire —
 * a move refuses a second step in the Cycle it stepped, a filled baseline is
 * never rewritten, and the hold counts one observation once — so calling this
 * three times on one row is the same as calling it once. No-op on a blank Stage.
 */
function applyCivicStageStep_(ctx, row, ix, cycle) {
  if (!ix || !(ix.stage >= 0) || !(ix.lastStageChange >= 0)) return false;
  if (!String(row[ix.stage] == null ? '' : row[ix.stage]).trim()) return false;
  // Order matters (step 3): a revival runs first so a revived Funded row can
  // stand up in the same call; the move next, because a stage change beats the
  // clock; the delivery step may stamp a forward change too; the losing clock
  // last, on the post-move row — a row never stalls the fire it changed stage.
  var changed = applyCivicRevival_(ctx, row, ix, cycle);
  if (applyCivicStageMove_(ctx, row, ix, cycle)) changed = true;
  if (applyCivicBuildOpen_(ctx, row, ix, cycle)) changed = true;
  if (applyCivicStageBaseline_(ctx, row, ix)) changed = true;
  if (applyCivicDeliveryStep_(ctx, row, ix, cycle)) changed = true;
  if (applyCivicStallEntry_(ctx, row, ix, cycle)) changed = true;
  return changed;
}

/**
 * Convert committed station rows to a hood metric. A hood's value is the sum of
 * RidershipVolume of the configured stations located in it (the station's own
 * neighborhood, OAKLAND_BART_STATIONS). Corridor labels are catchment, not
 * location: they carry no share here, so no station's riders are counted in two
 * hoods. A hood with no station is not in the cohort. Only rows stamped with the
 * observation Cycle count (the tab is an append log of every Cycle). A missing or
 * duplicate station row in that Cycle, or an unresolved station hood, makes the
 * entire cohort unavailable.
 */
function civicTransitStageCohort_(data, observationCycle, canonHoods, stationDefs, resolveHood) {
  var fail = function (reason) { return { available: false, reason: reason, cycle: observationCycle, tab: 'Transit_Metrics', scope: 'station-serving-hood', rows: null }; };
  var obs = Number(observationCycle);
  if (!isFinite(obs) || obs < 1 || Math.floor(obs) !== obs) return fail('bad-observation-cycle');
  if (!Array.isArray(data) || data.length < 2) return fail('transit-tab-empty');
  if (!Array.isArray(canonHoods) || !canonHoods.length || typeof resolveHood !== 'function') return fail('canon-hoods-unavailable');
  if (!Array.isArray(stationDefs) || !stationDefs.length) return fail('station-map-unavailable');
  var head = data[0], iCycle = head.indexOf('Cycle'), iStation = head.indexOf('Station'), iRiders = head.indexOf('RidershipVolume');
  if (iCycle < 0 || iStation < 0 || iRiders < 0) return fail('transit-columns-missing');
  var expected = {}, stationHood = {}, stationNames = [], values = {};
  for (var d = 0; d < stationDefs.length; d++) {
    var def = stationDefs[d] || {}, station = String(def.station || '').trim();
    if (!station || expected[station]) return fail('station-map-invalid');
    expected[station] = true; stationNames.push(station);
    var raw = String(def.neighborhood || '').trim();
    var hood = raw ? resolveHood(raw) : null;
    if (!hood || canonHoods.indexOf(hood) < 0) return fail('station-hood-unresolved:' + station + ':' + raw);
    stationHood[station] = hood;
    values[hood] = 0;
  }
  var byStation = {};
  for (var r = 1; r < data.length; r++) {
    var name = String(data[r][iStation] == null ? '' : data[r][iStation]).trim();
    if (!name) continue; // Transit_Metrics also contains corridor rows.
    // The tab appends every Cycle; only the observation Cycle's rows are evidence.
    if (Number(data[r][iCycle]) !== obs) continue;
    if (!expected[name]) return fail('station-not-configured:' + name);
    if (Object.prototype.hasOwnProperty.call(byStation, name)) return fail('duplicate-station:' + name);
    var riders = data[r][iRiders];
    if (!((typeof riders === 'number' || (typeof riders === 'string' && riders.trim() !== '')) && isFinite(Number(riders)) && Number(riders) >= 0)) return fail('station-ridership-invalid:' + name);
    byStation[name] = Number(riders);
  }
  for (var n = 0; n < stationNames.length; n++) {
    var stationName = stationNames[n];
    if (!Object.prototype.hasOwnProperty.call(byStation, stationName)) return fail('station-row-missing:' + stationName);
    values[stationHood[stationName]] += byStation[stationName];
  }
  var rows = {};
  Object.keys(values).sort().forEach(function (h) { rows[h] = { RidershipVolume: values[h] }; });
  return { available: true, reason: null, cycle: obs, tab: 'Transit_Metrics', scope: 'station-serving-hood', rows: rows };
}

/**
 * civic.38 Task 4 (2) — freeze the prior Cycle's observation cohort.
 *
 * Called FIRST in Phase 2 of fire N (its own safePhaseCall_, both entry points),
 * before any producer of fire N has written: Phase 3 rewrites
 * Neighborhood_Demographics in place and Phase 10 rewrites Neighborhood_Map, so
 * this is the only point in a fire where every gate tab still holds one coherent
 * N-1 observation (codex handler review ASK 2, option c).
 *
 * A tab is a cohort only if EVERY row is a canon parent hood, unique, stamped
 * exactly N-1, and the row count matches canon. The stamp is written in the same
 * write as the values, so full N-1 coverage is the receipt that the writer
 * finished; a run that died mid-write leaves mixed stamps and the tab reads
 * unavailable — never a guessed merge. Reads only; writes nothing.
 *
 * Inert while every Stage is blank: no staged row, no read.
 */
function freezeCivicStageCohort_(ctx) {
  var S = ctx.summary;
  if (!S) S = ctx.summary = {};
  S.civicStageCohort = null;
  var ss = ctx.ss;
  if (!ss) return null;
  var tracker = ss.getSheetByName('Initiative_Tracker');
  if (!tracker) return null;
  var tData = tracker.getDataRange().getValues();
  if (tData.length < 2) return null;
  var iStage = tData[0].indexOf('Stage');
  var iDomain = tData[0].indexOf('PolicyDomain');
  if (iStage < 0 || iDomain < 0) return null;

  // Which tabs does a staged row actually gate on? Playable, hood-scoped only.
  var wanted = {};
  var wantedScopes = {};
  var anyStaged = false;
  for (var r = 1; r < tData.length; r++) {
    if (!String(tData[r][iStage] == null ? '' : tData[r][iStage]).trim()) continue;
    anyStaged = true;
    var entry = CIVIC_STAGE_CATALOG_[String(tData[r][iDomain] == null ? '' : tData[r][iDomain]).trim().toLowerCase()];
    if (!entry || entry.playable !== true || (entry.stage3Metric.scope !== 'hood' && entry.stage3Metric.scope !== 'station-serving-hood')) continue;
    var m = entry.stage3Metric;
    wanted[m.tab] = wanted[m.tab] || [];
    wantedScopes[m.tab] = m.scope;
    for (var c = 0; c < m.column.length; c++) {
      if (wanted[m.tab].indexOf(m.column[c]) < 0) wanted[m.tab].push(m.column[c]);
    }
  }
  if (!anyStaged) return null;

  var cycle = Number(S.cycleId || (ctx.config && ctx.config.cycleCount) || 0);
  var obs = cycle - 1;
  var canon = S.canonHoods && S.canonHoods.list ? S.canonHoods.list : null;
  var out = { cycle: obs, tabs: {} };

  Object.keys(wanted).forEach(function (tab) {
    var co = { available: false, reason: null, cycle: obs, tab: tab, scope: wantedScopes[tab] || 'hood', rows: {} };
    out.tabs[tab] = co;
    if (!(obs >= 1)) { co.reason = 'no-prior-cycle'; return; }
    // resolveHoodOrChild_ THROWS unless the whole canon seed (list, set, children) is there; a throw here would
    // leave no cohort published at all, so a partial seed reads as an unavailable tab, never an exception.
    if (!canon || !canon.length || typeof resolveHoodOrChild_ !== 'function' || !S.canonHoods.set || !S.canonHoods.children) { co.reason = 'canon-hoods-unavailable'; return; }
    var sheet = ss.getSheetByName(tab);
    if (!sheet) { co.reason = 'tab-missing'; return; }
    var data = sheet.getDataRange().getValues();
    if (data.length < 2) { co.reason = 'tab-empty'; return; }
    if (wantedScopes[tab] === 'station-serving-hood') {
      var stations = typeof OAKLAND_BART_STATIONS === 'undefined' ? null : OAKLAND_BART_STATIONS;
      var transit = civicTransitStageCohort_(data, obs, canon, stations, function (raw) { return resolveHoodOrChild_(ctx, raw); });
      co.available = transit.available; co.reason = transit.reason; co.scope = transit.scope; co.rows = transit.rows;
      return;
    }
    var head = data[0];
    var iHood = head.indexOf('Neighborhood');
    var iStamp = head.indexOf(tab === 'Neighborhood_Map' ? 'Cycle' : 'LastUpdated');
    if (iHood < 0 || iStamp < 0) { co.reason = 'hood-or-stamp-column-missing'; return; }
    var cols = wanted[tab], iCols = [];
    for (var k = 0; k < cols.length; k++) {
      iCols.push(head.indexOf(cols[k]));
      if (iCols[k] < 0) { co.reason = 'column-missing:' + cols[k]; return; }
    }
    var seen = 0;
    for (var i = 1; i < data.length; i++) {
      var raw = String(data[i][iHood] == null ? '' : data[i][iHood]).trim();
      if (!raw) continue;
      var hood = resolveHoodOrChild_(ctx, raw);
      if (!hood || hood !== raw) { co.reason = 'not-a-parent-hood:' + raw; co.rows = {}; return; }
      if (Object.prototype.hasOwnProperty.call(co.rows, hood)) { co.reason = 'duplicate-hood:' + hood; co.rows = {}; return; }
      if (Number(data[i][iStamp]) !== obs) { co.reason = 'stamp-not-C' + obs + ':' + hood + '=' + data[i][iStamp]; co.rows = {}; return; }
      var rec = {};
      for (var j = 0; j < cols.length; j++) {
        var v = data[i][iCols[j]];
        rec[cols[j]] = (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(Number(v)) ? Number(v) : null;
      }
      co.rows[hood] = rec;
      seen++;
    }
    if (seen !== canon.length) { co.reason = 'coverage-' + seen + '-of-' + canon.length; co.rows = {}; return; }
    co.available = true;
  });

  S.civicStageCohort = out;
  Object.keys(out.tabs).forEach(function (tab) {
    Logger.log('freezeCivicStageCohort_: ' + tab + ' C' + obs + ' ' +
               (out.tabs[tab].available ? 'frozen' : 'UNAVAILABLE (' + out.tabs[tab].reason + ')'));
  });
  return out;
}

/**
 * The Delivering dials, read only when a staged row asks. Fail-loud like every
 * self-armed key (seeded by ensureEngine213Config_ at cycle open). The per-domain
 * margin wins over the default (builder ruling a).
 */
function getCivicDeliverDials_(ctx, domain) {
  var source = ctx && ctx.config;
  if (!source) throw new Error('civic delivering: ctx.config required');
  var required = function (key, min, max) {
    var raw = source[key];
    var value = Number(raw);
    if (raw === '' || raw === null || raw === undefined || !isFinite(value) || value < min || value > max) {
      throw new Error('civic delivering: invalid or missing World_Config.' + key);
    }
    return value;
  };
  var own = 'civicDeliverMargin_' + domain;
  var hasOwn = domain && source[own] !== '' && source[own] !== null && source[own] !== undefined;
  return {
    margin: required(hasOwn ? own : 'civicDeliverMargin', 0, 2),
    holdCycles: required('civicDeliverHoldCycles', 1, 12),
    regressShare: required('civicDeliverRegressShare', 0, 1)
  };
}

/** The frozen cohort for one row's gate tab, or a named-unavailable stand-in. */
function civicStageCohortFor_(ctx, tab) {
  var all = ctx && ctx.summary && ctx.summary.civicStageCohort;
  if (all && all.tabs && all.tabs[tab]) return all.tabs[tab];
  return { available: false, reason: 'cohort-not-frozen', cycle: null, tab: tab, rows: null };
}

/**
 * Stamp StageBaseline ONCE. A Funded row takes a `vote` baseline from the cohort
 * frozen at the top of this fire — the last committed observation before the
 * money could do anything. A row that reaches Standing with no baseline (a
 * converted legacy row, or a vote whose cohort was unreadable every fire until
 * it stood up) takes a `conversion` baseline and says so. A filled cell is never
 * rewritten: not by a re-run, a regress, or a revival (plan ruling 4).
 */
function applyCivicStageBaseline_(ctx, row, ix) {
  if (!(ix.baseline >= 0) || !(ix.hoods >= 0) || !(ix.policyDomain >= 0)) return false;
  var stage = String(row[ix.stage] == null ? '' : row[ix.stage]).trim();
  if (stage !== 'Funded' && stage !== 'Standing') return false;
  if (String(row[ix.baseline] == null ? '' : row[ix.baseline]).trim()) return false;
  var entry = CIVIC_STAGE_CATALOG_[String(row[ix.policyDomain] == null ? '' : row[ix.policyDomain]).trim().toLowerCase()];
  if (!entry || entry.playable !== true || (entry.stage3Metric.scope !== 'hood' && entry.stage3Metric.scope !== 'station-serving-hood')) return false;
  var initKey = String((ix.id >= 0 ? row[ix.id] : '') || '').trim() || String((ix.name >= 0 ? row[ix.name] : '') || '').trim();
  // resolveHoodOrChild_ THROWS on an unseeded canon set, and a throw here would
  // take the whole civic engine down for the fire. No canon, no stamp — retried next fire.
  if (typeof resolveHoodOrChild_ !== 'function' || !ctx.summary.canonHoods || !ctx.summary.canonHoods.set || !ctx.summary.canonHoods.children) return false;
  var parts = String(row[ix.hoods] == null ? '' : row[ix.hoods]).split(/[,;]+/);
  var hoods = [];
  for (var p = 0; p < parts.length; p++) {
    var raw = parts[p].trim();
    if (!raw) continue;
    var hood = resolveHoodOrChild_(ctx, raw);
    if (!hood) {
      Logger.log('civicInitiativeEngine: ' + initKey + ' baseline NOT stamped — unknown hood "' + raw + '"');
      return false;
    }
    if (hoods.indexOf(hood) < 0) hoods.push(hood);
  }
  var cycle = Number(ctx.summary.cycleId || (ctx.config && ctx.config.cycleCount) || 0);
  var built = civicStageBaselineFrom_({
    origin: stage === 'Funded' ? 'vote' : 'conversion', captureCycle: cycle,
    metric: entry.stage3Metric, hoods: hoods, cohort: civicStageCohortFor_(ctx, entry.stage3Metric.tab)
  });
  if (!built.ok) {
    Logger.log('civicInitiativeEngine: ' + initKey + ' baseline NOT stamped — ' + built.reason);
    return false;
  }
  row[ix.baseline] = JSON.stringify(built.descriptor);
  Logger.log('civicInitiativeEngine: ' + initKey + ' baseline stamped (' + built.descriptor.origin + ', observation C' + built.descriptor.cycle + ')');
  return true;
}

/**
 * Standing <-> Delivering. Count this fire's frozen observation into the row's
 * StageHold streak and apply the verdict. Only a voted row whose gate is live
 * (not stalled, blocked, unbuilt or unreadable) is judged.
 *
 *   deliver  Stage -> Delivering, LastStageChangeCycle = this fire (a forward
 *            change: ruling e, it also resets tend). Phase stays `operational`
 *            (ruling 8). The FIRST delivery stamps StageHold.first, which is what
 *            updateCivicApprovalRatings_ pays `completed` +3 on, once per row.
 *   regress  Stage -> Standing and NOTHING else. LastStageChangeCycle is left
 *            alone on purpose: the tend reference is the later of it and
 *            LastWorkCycle, so stamping it here would snap a neglected service
 *            back to full strength for a whole grace period — the regress would
 *            repair the neglect that caused it. Costs nothing beyond the
 *            restarted hold (ruling f).
 */
function applyCivicDeliveryStep_(ctx, row, ix, cycle) {
  if (!(ix.baseline >= 0) || !(ix.hold >= 0) || !(ix.policyDomain >= 0)) return false;
  var cell = function (i) { return i >= 0 ? row[i] : ''; };
  var stage = String(cell(ix.stage) == null ? '' : cell(ix.stage)).trim();
  if (stage !== 'Standing' && stage !== 'Delivering') return false;
  var status = String(cell(ix.status) == null ? '' : cell(ix.status)).trim().toLowerCase();
  var voted = initiativeVoted_(status, cell(ix.mayoralAction), cell(ix.policyDomain));
  if (!voted) return false;
  var domain = String(cell(ix.policyDomain) == null ? '' : cell(ix.policyDomain)).trim().toLowerCase();
  var req = civicStageRequirement_({ stage: stage, phase: cell(ix.phase), policyDomain: domain });
  if (!req || req.blocked) return false;
  var baseline = String(cell(ix.baseline) == null ? '' : cell(ix.baseline)).trim();
  if (!baseline) return false;
  var entry = CIVIC_STAGE_CATALOG_[domain];
  if (!entry) return false;

  var dials = getCivicDeliverDials_(ctx, domain);
  var edge = civicDeliveryEdge_(baseline, civicStageCohortFor_(ctx, entry.stage3Metric.tab));
  var res = civicDeliveryHoldStep_({
    stage: stage, hold: cell(ix.hold), obsCycle: Number(cycle) - 1, edge: edge,
    eligibleAfter: cell(ix.lastStageChange), margin: dials.margin,
    regressShare: dials.regressShare, holdCycles: dials.holdCycles, fireCycle: cycle
  });
  if (!res.changed) return false;

  var initKey = String(cell(ix.id) || '').trim() || String(cell(ix.name) || '').trim();
  row[ix.hold] = JSON.stringify(res.hold);
  if (res.verdict === 'deliver') {
    row[ix.stage] = 'Delivering';
    row[ix.lastStageChange] = cycle;
  } else if (res.verdict === 'regress') {
    row[ix.stage] = 'Standing';
  }
  if (res.verdict && ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  Logger.log('civicInitiativeEngine: ' + initKey + ' ' + stage + ' observation C' + (Number(cycle) - 1) + ' edge ' +
             (edge.available ? edge.minEdge : 'unavailable (' + edge.reason + ')') + ' vs margin ' + dials.margin +
             ' -> up ' + res.hold.up + ' down ' + res.hold.down +
             (res.verdict ? ' => ' + res.verdict.toUpperCase() + (res.firstDelivery ? ' (first delivery)' : '') : ''));
  return true;
}

/**
 * civic.38 Task 4 step 3 — the losing clock, applied to one row IN PLACE.
 *
 * Stall entry: phase -> `stalled` (PHASE_INTENSITY -0.5, the service stops
 * paying; approval reads `failed`, owners -2 per held Cycle — Task 5), the phase
 * left is stamped into PriorPhase (only when blank), and StageHold.st records
 * the entry Cycle so a revival can tell new work from old. A Delivering row
 * falls to Standing (it stopped delivering); Funded and Standing keep their
 * Stage — `stalled` wins over it in stageRequirement. No business lift, no carry.
 */
function applyCivicStallEntry_(ctx, row, ix, cycle) {
  if (!(ix.phase >= 0) || !(ix.hold >= 0)) return false;
  var cell = function (i) { return i >= 0 ? row[i] : ''; };
  var stage = String(cell(ix.stage) == null ? '' : cell(ix.stage)).trim();
  if (!stage) return false;
  var status = String(cell(ix.status) == null ? '' : cell(ix.status)).trim().toLowerCase();
  var voted = initiativeVoted_(status, cell(ix.mayoralAction), ix.policyDomain >= 0 ? cell(ix.policyDomain) : '');
  if (!voted) return false;
  // civic.51 M20 (1): a standing thing is not stamped `stalled`. Neglect still weakens it (the upkeep
  // factor in Phase 2, builder rulings 2026-09-21 (c) (d)); it does not take it out of the city.
  if (civicStandingRow_(stage, status, cycle, civicStandStart_(ctx))) return false;
  var dials = getCivicStallDials_(ctx);
  var clock = civicStallClock_({
    stage: stage, phase: cell(ix.phase), cycle: cycle,
    lastWorkCycle: cell(ix.lastWork), lastStageChangeCycle: cell(ix.lastStageChange),
    stallCycles: dials.stallCycles, untendedStallCycles: dials.untendedStallCycles
  });
  if (!clock.stalled) return false;
  var initKey = String(cell(ix.id) || '').trim() || String(cell(ix.name) || '').trim();
  var left = String(cell(ix.phase) || '').trim();
  row[ix.phase] = 'stalled';
  if (ix.priorPhase >= 0 && !String(cell(ix.priorPhase) || '').trim()) row[ix.priorPhase] = left;
  var hold = civicStageHoldRead_(cell(ix.hold));
  hold.st = cycle;
  // A Delivering row that stalls has stopped delivering (agy review F2): it
  // falls to Standing here — same shape as a regress (Stage + hold only, never
  // LastStageChangeCycle, never the baseline) — so a revival lands at Standing
  // and has to re-prove delivery over a fresh hold. `first` survives: the
  // finishing credit is paid once, ever.
  var fell = false;
  if (stage === 'Delivering') {
    row[ix.stage] = 'Standing';
    hold.regressed = cycle;
    hold.up = 0; hold.down = 0;
    fell = true;
  }
  row[ix.hold] = JSON.stringify(hold);
  if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  Logger.log('civicInitiativeEngine: ' + initKey + ' STALLED at C' + cycle + (fell ? ' (Delivering -> Standing)' : '') + ' — ' + stage + ' ' + clock.clock +
             ' clock ran ' + clock.elapsed + ' > ' + clock.limit + ' Cycles (reference C' + clock.reference + '); phase ' +
             (left || '(blank)') + ' -> stalled');
  return true;
}

/**
 * Revival: one work move landed after the stall entry restores PriorPhase and
 * clears PriorPhase + StageHold.st — once per stall. The untended clock resets
 * by itself (its reference includes LastWorkCycle); a revived Funded row whose
 * work also clears the stand-up gate stands up in the same call (the move runs
 * after this). Not an advance (approval's revival guard), no business lift.
 */
function applyCivicRevival_(ctx, row, ix, cycle) {
  if (!(ix.phase >= 0) || !(ix.hold >= 0)) return false;
  var cell = function (i) { return i >= 0 ? row[i] : ''; };
  var stage = String(cell(ix.stage) == null ? '' : cell(ix.stage)).trim();
  if (!stage) return false;
  // Same eligibility as every other stage operation (ruling 6; codex stall
  // review F1): a vetoed, failed or retired row gets no generic revival.
  var status = String(cell(ix.status) == null ? '' : cell(ix.status)).trim().toLowerCase();
  var voted = initiativeVoted_(status, cell(ix.mayoralAction), ix.policyDomain >= 0 ? cell(ix.policyDomain) : '');
  if (!voted) return false;
  var hold = civicStageHoldRead_(cell(ix.hold));
  var d = civicReviveDecision_({
    stage: stage, phase: cell(ix.phase), priorPhase: ix.priorPhase >= 0 ? cell(ix.priorPhase) : '',
    stallCycle: hold.st, lastWorkCycle: cell(ix.lastWork), cycle: cycle
  });
  if (!d.revive) return false;
  var initKey = String(cell(ix.id) || '').trim() || String(cell(ix.name) || '').trim();
  row[ix.phase] = d.phase;
  if (ix.priorPhase >= 0) row[ix.priorPhase] = '';
  hold.st = 0;
  row[ix.hold] = JSON.stringify(hold);
  if (ix.lastUpdated >= 0) row[ix.lastUpdated] = ctx.now;
  Logger.log('civicInitiativeEngine: ' + initKey + ' REVIVED at C' + cycle + ' — work C' + cell(ix.lastWork) +
             ' landed after the stall; phase stalled -> ' + d.phase);
  return true;
}

/** StageHold cell -> object with the known fields, tolerant of a blank or broken cell. */
function civicStageHoldRead_(cellValue) {
  var text = String(cellValue == null ? '' : cellValue).replace(/^\s+|\s+$/g, '');
  var out = { v: 1, obs: 0, up: 0, down: 0, first: 0, regressed: 0, m: null, r: null, st: 0 };
  if (!text) return out;
  var prev = null;
  try { prev = JSON.parse(text); } catch (e) { prev = null; }
  if (!prev || typeof prev !== 'object' || prev.v !== 1) return out;
  var cnt = function (v) { var x = Number(v); return isFinite(x) && x > 0 ? Math.floor(x) : 0; };
  out.obs = cnt(prev.obs); out.up = cnt(prev.up); out.down = cnt(prev.down);
  out.first = cnt(prev.first); out.regressed = cnt(prev.regressed); out.st = cnt(prev.st);
  out.m = isFinite(Number(prev.m)) && prev.m !== null && prev.m !== '' ? Number(prev.m) : null;
  out.r = isFinite(Number(prev.r)) && prev.r !== null && prev.r !== '' ? Number(prev.r) : null;
  return out;
}

/** The two clock dials, fail-loud (seeded by ensureEngine213Config_). */
function getCivicStallDials_(ctx) {
  if (ctx && ctx._civicStallDials) return ctx._civicStallDials;
  var source = ctx && ctx.config;
  if (!source) throw new Error('civic stall clock: ctx.config required');
  var required = function (key, min, max) {
    var raw = source[key];
    var value = Number(raw);
    if (raw === '' || raw === null || raw === undefined || !isFinite(value) || value < min || value > max) {
      throw new Error('civic stall clock: invalid or missing World_Config.' + key);
    }
    return value;
  };
  var dials = { stallCycles: required('civicStageStallCycles', 1, 52), untendedStallCycles: required('civicStageUntendedStallCycles', 1, 52) };
  if (ctx) ctx._civicStallDials = dials;
  return dials;
}
