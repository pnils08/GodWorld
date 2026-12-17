/**
 * ============================================================================
 * casinoLedgerEngine.js — UNDOCKED Phase 4b (review build, grok 2026-08-31)
 * ============================================================================
 *
 * Port of scripts/casinoLedger.js into the wealth pass. KEEP IN SYNC with
 * that file (pure helpers + tests) — except engine.373's line, season, points
 * and void-reason helpers, which live here only (the Node mirror settles the
 * pre-373 markets and is not the engine's source of record). Spec:
 *   docs/for-claude-review/2026-08-31-grok-casino-ledger.md
 *
 * Fail-closed: missing Casino_Ledger tab is a no-op. This function does not
 * insert the tab (schema-setup is engine-sheet on bench). No live money
 * moves until that tab exists.
 *
 * Called from processGenerationalWealth_ immediately BEFORE processMoneyLoop_
 * so a settled loss can stack with crisis-debt the same week.
 *
 * Writes:
 *   Simulation_Ledger NetWorth / DebtLevel / LifeHistory via ctx.ledger
 *   Casino_Ledger via queueAppendIntent_ / queueCellIntent_ (Phase 10)
 *   Household_Ledger.HouseholdSavings via setValues (own-tab; money loop
 *     and migrationTracking read that sheet later in Phase 5)
 *
 *   Undocked_Draw via queueAppendIntent_ (engine.175 — next cycle's cast,
 *     drawn here at fire N for cycle N+1; the tab is the switch: missing = no
 *     draw, show market closed)
 *
 * Does not write Tier, RoleType, EmployerBizId, CareerStage,
 * Initiative_Tracker, DialState, Undocked_Feed, or Oakland_Sports_Feed.
 *
 * engine.175 (S438): show markets key to the PILOT for a cycle, not to an
 * episode — `c<N>:<POPID>`. An EpisodeId is minted by sequence at push time,
 * so nothing placed before the flight could ever match one; the pilot's
 * aggregated aired rows for the cycle settle the slip instead.
 *
 * In-world money only. Fourth wall: no adapter / feed / cycle-fire copy.
 */

var CASINO_TAB = 'Casino_Ledger';
var CASINO_HOUSE_BIZ = 'BIZ-00100';
var CASINO_HOUSE_ID = 'HOUSE';
var CASINO_HOUSE_SEED = 250000;
var CASINO_JUICE = 1.83;
var CASINO_JUICE_FACTOR = CASINO_JUICE / 2;
var CASINO_DEBT_MAX = 6;
var CASINO_STAKE_FLOOR = 20;
var CASINO_STAKE_CEIL = 2000;
var CASINO_NW_FLOOR = 1000;
var CASINO_COOL_LOSSES = 3;
var CASINO_COOL_CYCLES = 3;
var CASINO_BIG_LOSS = 0.5;
var CASINO_BIG_COOL = 2;
var CASINO_VOID_AFTER = 3;
var CASINO_SHRINK = 8;
var CASINO_ODDS_FLOOR = 1.40;
var CASINO_ODDS_CEIL = 8.00;
var CASINO_SPORTS_FLOOR = 1.05;
var CASINO_PLACE_P = 0.012;
var CASINO_DRIVE_F_ = [1.0, 1.0, 1.0, 1.4, 1.4];   // the placing odds by drive at 10 / 30 / 50 / 70 / 90 (dialLadder_)
var CASINO_RECORD_RE = /^\d+\s*[-–]\s*\d+$/;

var UNDOCKED_DRAW_TAB = 'Undocked_Draw';
var UNDOCKED_DRAW_HEADERS = [
  'TargetCycle', 'DrawCycle', 'Seed', 'Slot', 'POPID', 'Name', 'BirthYear',
  'Neighborhood', 'Role', 'Employer'
];
// pipeline.125: the cast size is World_Config undockedCastN (read in undockedDrawCast_); the alternates stay 3.
var UNDOCKED_ALT_N = 3;
var UNDOCKED_MIN_AGE = 18;
var CASINO_PILOT_EVENT_RE = /^c(\d+):(POP-\d+)$/i;
var CASINO_NIGHT_EVENT_RE = /^night-(\d+)$/i;

var CASINO_HEADERS = [
  'WagerId', 'CyclePlaced', 'CycleSettled', 'POPID', 'HouseholdId',
  'MarketFamily', 'MarketId', 'EventId', 'Side', 'Stake', 'Odds',
  'Payout', 'Status', 'HouseFloatAfter', 'Seed'
];

var CASINO_ST = {
  OPEN: 'open',
  WIN: 'settled-win',
  LOSS: 'settled-loss',
  VOID_GATE: 'void-gate',
  VOID_HOUSE: 'void-house',
  VOID_DEATH: 'void-death'
};

function casinoClamp_(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function casinoRoundMoney_(n) {
  return Math.round(Number(n) || 0);
}

function casinoRoundOdds_(n) {
  return Math.round(n * 100) / 100;
}

function casinoJuicePrice_(fair) {
  return casinoRoundOdds_(fair * CASINO_JUICE_FACTOR);
}

function casinoSha1Hex_(s) {
  var str = String(s);
  if (typeof Utilities !== 'undefined' && Utilities.computeDigest) {
    var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, str);
    var hex = '';
    var i, b, h;
    for (i = 0; i < raw.length; i++) {
      b = raw[i];
      if (b < 0) b += 256;
      h = b.toString(16);
      hex += (h.length === 1 ? '0' : '') + h;
    }
    return hex.slice(0, 16);
  }
  if (typeof require === 'function') {
    return require('crypto').createHash('sha1').update(str).digest('hex').slice(0, 16);
  }
  throw new Error('casinoSha1Hex_: no digest available');
}

function casinoWagerId_(placeCycle, popId, marketId, eventId) {
  return casinoSha1Hex_([placeCycle, popId, marketId, eventId].join('|'));
}

function casinoWeekly_(income) {
  return (Number(income) || 0) / 52;
}

function casinoTeamsMatch_(teamsUsed, franchiseId) {
  var raw = String(teamsUsed || '').toLowerCase();
  if (!raw) return false;
  if (franchiseId === 'as') {
    return raw.indexOf("a's") >= 0 || raw.indexOf('athletics') >= 0 ||
      raw.indexOf(' as') >= 0 || raw === 'as' || raw.indexOf("a'") >= 0;
  }
  if (franchiseId === 'oaks') return raw.indexOf('oaks') >= 0;
  return false;
}

function casinoParseStreak_(streak) {
  var m = /^([WL])(\d+)$/i.exec(String(streak || '').trim());
  if (!m) return null;
  return { win: m[1].toUpperCase() === 'W', n: Number(m[2]) };
}

function casinoParseSports_(feedEntries, franchiseId) {
  var rows = feedEntries || [];
  var i, e, wl;
  // A weekly summary is the authoritative game sequence, even when narrative
  // rows precede it. Preserve the accepted first-result rule inside that week.
  var weekly = sportsWeeklyResult_(rows, function(team) { return casinoTeamsMatch_(team, franchiseId); });
  if (weekly) {
    if (weekly.kind === 'carry') return weekly;
    return {
      kind: 'settle',
      franchiseWon: weekly.franchiseWon,
      eventId: weekly.eventId,
      teamRecord: weekly.entry.teamRecord
    };
  }
  for (i = 0; i < rows.length; i++) {
    e = rows[i];
    if (String(e.eventType || '').toLowerCase() !== 'game-result') continue;
    if (!casinoTeamsMatch_(e.teamsUsed, franchiseId)) continue;
    wl = casinoParseStreak_(e.streak);
    if (!wl) continue;
    return {
      kind: 'settle',
      franchiseWon: wl.win,
      eventId: [e.cycle, e.teamsUsed, e.streak].join('|'),
      teamRecord: e.teamRecord
    };
  }
  return { kind: 'carry' };
}

function casinoFindEpisode_(feed, episodeId) {
  var id = String(episodeId || '').trim();
  if (!id) return null;
  var rows = feed || [];
  var i;
  for (i = 0; i < rows.length; i++) {
    if (String(rows[i].episodeId || '').trim() === id) return rows[i];
  }
  return null;
}

function casinoNightWinner_(feed) {
  var rows = feed || [];
  var best = null;
  var i, e, n, p, pop;
  var known = function (v) {
    if (v == null || v === '') return null;
    var x = Number(v);
    return isNaN(x) ? null : x;
  };
  for (i = 0; i < rows.length; i++) {
    e = rows[i];
    // research.31 (builder 2026-10-30: align the bets with the board): the night is
    // won the way the board ranks — achievement points earned, then credits brought
    // home, then POPID. A blank is not zero but moves nothing (ranks as 0).
    // engine.292 (agy research.29 review hunt 3) still holds: a night with no
    // points and no credits gained crowns nobody — before it, a 0 beat null and the
    // lowest POPID "won" a night where every pilot came back empty.
    // A pilot whose points are not read yet (null; the daily settle fills it) leaves
    // the night undecided: void, stake back — never settled early (codex research.31
    // re-review F4). undefined = a tab without the points column: credits decide.
    if (e.pointsDelta === null || e.pointsDelta === '') return null;
    n = known(e.creditsDelta);
    p = known(e.pointsDelta);
    if (!((p !== null && p > 0) || (n !== null && n > 0))) continue;
    if (p === null) p = 0;
    if (n === null) n = 0;
    pop = String(e.popId || '').trim().toUpperCase();
    if (!best || p > best.pointsDelta || (p === best.pointsDelta &&
        (n > best.creditsDelta || (n === best.creditsDelta && pop < best.popId)))) {
      best = { popId: pop, pointsDelta: p, creditsDelta: n, episodeId: e.episodeId };
    }
  }
  return best;
}

function casinoPilotRows_(feed, popId) {
  var rows = feed || [];
  var out = [];
  var i;
  for (i = 0; i < rows.length; i++) {
    if (String(rows[i].popId || '').trim().toUpperCase() === popId) out.push(rows[i]);
  }
  return out;
}

// engine.175: the slip names a cycle. Before it: carry. After it: the pilot's
// rows for that cycle are no longer loaded, so the slip can never settle — void.
function casinoCycleGate_(target, cycle) {
  if (!(cycle > 0)) return null;
  if (cycle < target) return { status: 'carry' };
  if (cycle > target) return { status: CASINO_ST.VOID_GATE, reason: 'stale' };
  return null;
}

// engine.373 D3: why the night crowned nobody (casinoNightWinner_ returns null for three causes).
function casinoNightNoneReason_(feed) {
  var rows = feed || [];
  if (!rows.length) return 'no-flight';
  for (var i = 0; i < rows.length; i++) {
    if (rows[i] && (rows[i].pointsDelta === null || rows[i].pointsDelta === '')) return 'points-unread';
  }
  return 'no-winner';
}

// gamePointsFrom (pipeline.125, optional) = World_Config undockedGamePointsFrom, K; absent or 0 = off.
function casinoResolveUndocked_(wager, feed, cycle, gamePointsFrom) {
  var market = String(wager.marketId || '');
  var ev = String(wager.eventId || '').trim();
  var m, gate;
  if (market === 'night_winner') {
    m = CASINO_NIGHT_EVENT_RE.exec(ev);
    if (m) {
      gate = casinoCycleGate_(Number(m[1]), Number(cycle));
      if (gate) return gate;
    }
    var winner = casinoNightWinner_(feed);
    if (!winner) return { status: CASINO_ST.VOID_GATE, reason: casinoNightNoneReason_(feed) };
    return {
      status: String(wager.side || '').trim().toUpperCase() === winner.popId ? CASINO_ST.WIN : CASINO_ST.LOSS,
      eventId: winner.episodeId
    };
  }
  m = CASINO_PILOT_EVENT_RE.exec(ev);
  if (m) {
    // engine.175: pilot-for-a-cycle market — aggregate every aired row of that pilot.
    gate = casinoCycleGate_(Number(m[1]), Number(cycle));
    if (gate) return gate;
    var pop = String(m[2]).toUpperCase();
    var rows = casinoPilotRows_(feed, pop);
    if (!rows.length) return { status: CASINO_ST.VOID_GATE, reason: 'no-flight' };
    var i, n, seen = 0, sum = 0;
    if (market === 'points_ou') {
      // engine.373 D1 (builder 2026-12-01: "an over / under on points"): the pilot's Cycle total against the
      // house line on the slip. Any night not read yet voids (never settled early); exactly on the line pushes.
      var ou = casinoParseOverUnder_(wager.side);
      if (!ou) return { status: CASINO_ST.VOID_GATE, reason: 'unknown' };
      var gameFrom = Number(gamePointsFrom) || 0;
      var placed = Number(wager.cyclePlaced) || 0;
      if (gameFrom > 0 && placed > 0 && placed < gameFrom) {
        // pipeline.125 (builder 2026-12-04: settle the straddling slips "on the old scale (that week's slips decided
        // as placed; the next week's line on the new scale)"; agy B1): a slip placed before K was lined on the share
        // board. The slip's rows are its event Cycle's (the gate above held cycle == target). From K on PointsDelta
        // is game points, so only PointsShare can settle it — a blank share voids, never a game-scale fallback.
        // Before K, PointsDelta is the share score unless the back-score moved it to PointsShare.
        var slipTarget = Number(m[1]);
        for (i = 0; i < rows.length; i++) {
          var shareV = rows[i].pointsShare;
          var shareBlank = shareV == null || shareV === '';
          var ouV = slipTarget >= gameFrom ? shareV : (shareBlank ? rows[i].pointsDelta : shareV);
          if (ouV == null || ouV === '') return { status: CASINO_ST.VOID_GATE, reason: 'points-unread', eventId: ev };
          n = Number(ouV);
          if (isNaN(n)) return { status: CASINO_ST.VOID_GATE, reason: 'points-unread', eventId: ev };
          sum += n;
        }
      } else {
        for (i = 0; i < rows.length; i++) {
          if (rows[i].pointsDelta == null || rows[i].pointsDelta === '') return { status: CASINO_ST.VOID_GATE, reason: 'points-unread', eventId: ev };
          n = Number(rows[i].pointsDelta);
          if (isNaN(n)) return { status: CASINO_ST.VOID_GATE, reason: 'points-unread', eventId: ev };
          sum += n;
        }
      }
      sum = Math.round(sum * 100) / 100;
      if (sum === ou.line) return { status: CASINO_ST.VOID_GATE, reason: 'even', eventId: ev };
      return { status: (ou.dir === 'over') === (sum > ou.line) ? CASINO_ST.WIN : CASINO_ST.LOSS, eventId: ev };
    }
    if (market === 'credits_sign') {
      for (i = 0; i < rows.length; i++) {
        if (rows[i].creditsDelta == null || rows[i].creditsDelta === '') continue;
        n = Number(rows[i].creditsDelta);
        if (isNaN(n)) continue;
        seen++; sum += n;
      }
      if (!seen) return { status: CASINO_ST.VOID_GATE, reason: 'no-reading' };
      // engine.292: a net 0 is neither sign — the slip pushes (void, stake back). Before
      // this `wantPos === (sum > 0)` paid 'neg' 1.83x on a nothing night and lost 'pos'.
      if (sum === 0) return { status: CASINO_ST.VOID_GATE, reason: 'even', eventId: ev };
      var wantPos = String(wager.side || '') === 'pos';
      return { status: wantPos === (sum > 0) ? CASINO_ST.WIN : CASINO_ST.LOSS, eventId: ev };
    }
    if (market === 'mishap') {
      for (i = 0; i < rows.length; i++) {
        if (rows[i].mishapCount == null || rows[i].mishapCount === '') continue;
        n = Number(rows[i].mishapCount);
        if (isNaN(n)) continue;
        seen++; sum += n;
      }
      if (!seen) return { status: CASINO_ST.VOID_GATE, reason: 'no-reading' };
      var wantYes = String(wager.side || '') === 'yes';
      return { status: wantYes === (sum > 0) ? CASINO_ST.WIN : CASINO_ST.LOSS, eventId: ev };
    }
    return { status: CASINO_ST.VOID_GATE, reason: 'unknown' };
  }
  // Legacy episode-keyed slip (pre-engine.175 shape): exact EpisodeId match.
  var ep = casinoFindEpisode_(feed, wager.eventId);
  if (!ep) return { status: 'carry' };
  if (market === 'credits_sign') {
    if (ep.creditsDelta == null || ep.creditsDelta === '') return { status: CASINO_ST.VOID_GATE, reason: 'no-reading' };
    var d = Number(ep.creditsDelta);
    if (isNaN(d)) return { status: CASINO_ST.VOID_GATE, reason: 'no-reading' };
    if (d === 0) return { status: CASINO_ST.VOID_GATE, reason: 'even', eventId: ep.episodeId }; // engine.292: a zero night pushes
    var wantPosE = String(wager.side || '') === 'pos';
    return { status: wantPosE === (d > 0) ? CASINO_ST.WIN : CASINO_ST.LOSS, eventId: ep.episodeId };
  }
  if (market === 'mishap') {
    if (ep.mishapCount == null || ep.mishapCount === '') return { status: CASINO_ST.VOID_GATE, reason: 'no-reading' };
    var mc = Number(ep.mishapCount);
    if (isNaN(mc)) return { status: CASINO_ST.VOID_GATE, reason: 'no-reading' };
    var wantYesE = String(wager.side || '') === 'yes';
    return { status: wantYesE === (mc > 0) ? CASINO_ST.WIN : CASINO_ST.LOSS, eventId: ep.episodeId };
  }
  return { status: CASINO_ST.VOID_GATE, reason: 'unknown' };
}

function casinoResolveSports_(wager, feed) {
  var fid = wager.franchiseId || (String(wager.marketId || '').indexOf('oaks') >= 0 ? 'oaks' : 'as');
  var parsed = casinoParseSports_(feed, fid);
  if (parsed.kind === 'carry') return { status: 'carry' };
  var wantWin = String(wager.side || '') === 'win';
  return {
    status: wantWin === parsed.franchiseWon ? CASINO_ST.WIN : CASINO_ST.LOSS,
    eventId: parsed.eventId
  };
}

function casinoResolve_(wager, feeds, cycle) {
  feeds = feeds || {};
  if (wager.status && wager.status !== CASINO_ST.OPEN) {
    return { status: wager.status, alreadySettled: true };
  }
  if (wager.marketFamily === 'undocked') return casinoResolveUndocked_(wager, feeds.undocked || [], cycle, feeds.gamePointsFrom);
  if (wager.marketFamily === 'sports') return casinoResolveSports_(wager, feeds.sports || []);
  return { status: CASINO_ST.VOID_GATE, reason: 'unknown' };
}

// engine.262 (S499): odds are decimal prices — `payout = stake × odds` INCLUDES the
// returned stake (CASINO_JUICE 1.83 on an even game is the house edge). The stake is
// never debited at placement, so a win moves only the net winnings, payout − stake.
// Crediting the gross payout paid every winner one stake from nothing: live C106–C108,
// 34 settled wagers, citizens +$5,224 against a designed house edge of −$457.
function casinoNetWin_(stake, payout) {
  return Math.max(0, (Number(payout) || 0) - (Number(stake) || 0));
}

function casinoApplyMoney_(nw, debt, stake, payout, won) {
  nw = Number(nw) || 0;
  debt = Number(debt) || 0;
  if (won) { var net = casinoNetWin_(stake, payout); return { netWorth: nw + net, debtLevel: debt, delta: net }; }
  var next = nw - stake;
  if (next < 0) {
    next = 0;
    debt = Math.min(CASINO_DEBT_MAX, debt + 1);
  }
  return { netWorth: next, debtLevel: debt, delta: next - nw };
}

function casinoHouseholdDelta_(weekly, stake, payout, won, savings) {
  weekly = Number(weekly) || 0;
  savings = Number(savings) || 0;
  var net = casinoNetWin_(stake, payout);
  var amount = won ? net : stake;
  if (!(amount >= weekly) || weekly <= 0) return { householdSavings: savings, applied: 0 };
  if (won) return { householdSavings: savings + net, applied: net };
  var cut = Math.min(savings, stake);
  return { householdSavings: savings - cut, applied: -cut };
}

function casinoOddsSports_(teamRecord) {
  var s = String(teamRecord || '').trim();
  if (!CASINO_RECORD_RE.test(s)) return { win: CASINO_JUICE, loss: CASINO_JUICE };
  var parts = s.split(/\s*[-–]\s*/);
  var w = Number(parts[0]), l = Number(parts[1]);
  if (!isFinite(w) || !isFinite(l) || w + l <= 0) return { win: CASINO_JUICE, loss: CASINO_JUICE };
  var p = (w + CASINO_SHRINK / 2) / (w + l + CASINO_SHRINK);
  p = casinoClamp_(p, 0.08, 0.92);
  return {
    win: casinoClamp_(casinoJuicePrice_(1 / p), CASINO_SPORTS_FLOOR, CASINO_ODDS_CEIL),
    loss: casinoClamp_(casinoJuicePrice_(1 / (1 - p)), CASINO_SPORTS_FLOOR, CASINO_ODDS_CEIL)
  };
}

function casinoPayout_(stake, odds) {
  return casinoRoundMoney_((Number(stake) || 0) * (Number(odds) || 0));
}

// engine.157: posture sets the band — a climber draws bigger under the 25 %
// cap whatever their WealthLevel; a retreat halves the draw. Undefined = hold.
function casinoStake_(income, netWorth, wealthLevel, rng, posture, tilt) {
  var weekly = casinoWeekly_(income);
  var nw = Number(netWorth) || 0;
  var wl = Number(wealthLevel);
  if (isNaN(wl)) wl = 5;
  // engine.178: tilt (composure -2) draws the climb band and ignores a retreat's halving
  var climb = posture === 'climb' || !!tilt, retreat = posture === 'retreat' && !tilt;
  var weekCap = weekly * ((wl <= 3 && !climb) ? 0.10 : 0.25);
  var cap = Math.min(weekCap, nw * 0.04, CASINO_STAKE_CEIL);
  if (!(cap >= CASINO_STAKE_FLOOR)) return null;
  var roll = typeof rng === 'function' ? rng() : 0.5;
  var raw = weekly * (climb ? (0.12 + 0.18 * roll) : (0.08 + 0.12 * roll));
  if (retreat) raw = raw / 2;
  return casinoRoundMoney_(casinoClamp_(raw, CASINO_STAKE_FLOOR, cap));
}

function casinoEligible_(status, age, income, netWorth, employerBizId, marketFamily, isPilot) {
  if (!/^(active|unemployed)$/.test(String(status || '').trim().toLowerCase())) return false; // engine.390 U7: the out of work still bet
  var st = String(status || '').toLowerCase();
  if (st === 'deceased' || st === 'traded' || st === 'pending') return false;
  if (!(Number(age) >= 18)) return false;
  if (!((Number(income) || 0) > 0 || (Number(netWorth) || 0) >= CASINO_NW_FLOOR)) return false;
  if (String(employerBizId || '').toUpperCase() === CASINO_HOUSE_BIZ) return false;
  if (marketFamily === 'undocked' && isPilot) return false;
  return true;
}

function casinoDrive_(dialState, traitProfile) {
  if (dialState) {
    try {
      var o = typeof dialState === 'string' ? JSON.parse(dialState) : dialState;
      // engine.157: the serializer persists base + streak only — current was never on the row
      var d = (o && o.current && o.current.drive);
      if (typeof d !== 'number') d = o && o.base && o.base.drive;
      if (typeof d === 'number') return d;
    } catch (e) { /* fall through */ }
  }
  var m = String(traitProfile || '').match(/drive:(\d+)/i);
  if (m) return Number(m[1]);
  return 50;
}

function casinoStamp_(cycle) {
  return 'Y' + (Math.floor((cycle - 1) / 52) + 1) + 'C' + (((cycle - 1) % 52) + 1);
}

// engine.350 Task 8 (builder 2026-11-16: "winning or losing a bet is a good one that can drive up and down";
// 2026-11-17: sized against a week of pay — "Agree"). The size of a settled bet is what it moved — the net
// winnings, or the stake lost — as a share of one week of the bettor's pay: small under dialBetMediumPct,
// large over dialBetLargePct, medium between (World_Config, seeded 10 and 20). No pay to measure against
// reads large. Settled bets C107–C116 fell wins 21 / 30 / 6, losses 14 / 35 / 12.
function casinoBetSize_(amount, weekly, mediumPct, largePct) {
  var a = Number(amount) || 0, w = Number(weekly) || 0;
  if (w <= 0) return 'L';
  var share = a / w * 100;
  if (share > largePct) return 'L';
  if (share >= mediumPct) return 'M';
  return 'S';
}

// The settled line carries its size as its own tag (Casino-Win-S|M|L, Casino-Loss-S|M|L — exact keys in
// utilities/citizenDialMap.js DIAL_MAP). Before engine.350 every win and every loss was a bare [Casino]
// read by word-match on the sentence, the same at any size. The sentence is unchanged.
// engine.373 (builder 2026-12-01: "life history moments should land for the bets and the outcomes so the cron is
// aware"): with `bet` the line names what it was on and the money — the citizen meets their own bet in their
// record. The tag (and so the dial) is unchanged; the sentence comes from the ECL pool `casino.win|loss[.S|M|L]`
// or the approved fallback. Without `bet`: the old bare sentence (lines already written read the same).
function casinoLine_(status, size, bet) {
  var sz = (size === 'M' || size === 'L') ? size : 'S';
  if (!bet) {
    if (status === CASINO_ST.WIN) return '[Casino-Win-' + sz + '] the window paid — the week changed color';
    if (status === CASINO_ST.LOSS) return '[Casino-Loss-' + sz + '] the slip came back empty';
    if (status === CASINO_ST.VOID_HOUSE) return '[Casino] the window closed before the slip paid';
    return null;
  }
  if (status === CASINO_ST.WIN) {
    return '[Casino-Win-' + sz + '] ' + casinoEclText_(bet.S, ['casino.win.' + sz, 'casino.win'], bet.wagerId, 'win',
      'the window paid {payout} on {on} — the week changed color', bet, ['{on}', '{payout}']);
  }
  if (status === CASINO_ST.LOSS) {
    return '[Casino-Loss-' + sz + '] ' + casinoEclText_(bet.S, ['casino.loss.' + sz, 'casino.loss'], bet.wagerId, 'loss',
      'the slip came back empty — {stake} on {on}, gone', bet, ['{on}', '{stake}']);
  }
  // the house could not cover the win: the sentence keeps its content-rule words (its −3 is unchanged)
  if (status === CASINO_ST.VOID_HOUSE) return '[Casino] the window closed before the slip paid — ' + casinoFill_('{stake} on {on}, nothing paid, nothing lost', bet);
  return null;
}

// ---------------------------------------------------------------------------
// engine.373 — the bet in the citizen's own words, and the lines that carry it.
// ---------------------------------------------------------------------------
var CASINO_TEAM_NAME_ = { as: "the A's", oaks: 'the Oaks' };
var CASINO_SEASON_KEY_ = { as: "A's", oaks: 'Oaks' };   // S.sportsSeasonByTeam keys (applySportsSeason normalizeOaklandFeedTeam_)
var CASINO_POINTS_FROM_ = 114;   // the progress-meter era: nights before it scored 0 / 5 / 10 unlocks only

function casinoMoney_(n) {
  var s = String(casinoRoundMoney_(n));
  return '$' + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// The pilot a show slip names, by POPID: from the event key, or the side of a night bet.
function casinoSlipPilot_(wager) {
  var m = CASINO_PILOT_EVENT_RE.exec(String(wager.eventId || '').trim());
  if (m) return String(m[2]).toUpperCase();
  if (String(wager.marketId || '') === 'night_winner' && /^POP-\d+$/i.test(String(wager.side || '').trim())) {
    return String(wager.side).trim().toUpperCase();
  }
  return '';
}

function casinoFranchise_(wager) {
  return wager.franchiseId || (String(wager.marketId || '').indexOf('oaks') >= 0 ? 'oaks' : 'as');
}

// What the slip was on, as the bettor would say it. nameOf(POPID) → the pilot's name or ''.
function casinoBetWords_(wager, nameOf) {
  var mkt = String(wager.marketId || ''), side = String(wager.side || '').trim();
  if (wager.marketFamily === 'sports' || mkt.indexOf('sports:') === 0) {
    return (CASINO_TEAM_NAME_[casinoFranchise_(wager)] || "the A's") + (side === 'win' ? ' to win their next game' : ' to lose their next game');
  }
  var pop = casinoSlipPilot_(wager);
  var who = (pop && typeof nameOf === 'function' && nameOf(pop)) || 'a pilot';
  if (mkt === 'points_ou') {
    var ou = casinoParseOverUnder_(side);
    if (ou) return who + ' to score ' + ou.dir + ' ' + ou.line + ' points on UNDOCKED';
  }
  if (mkt === 'mishap') return side === 'yes' ? who + ' to have a mishap on UNDOCKED' : who + ' to get through UNDOCKED without a mishap';
  if (mkt === 'night_winner') return who + " to win UNDOCKED's night";
  if (mkt === 'credits_sign') return who + (side === 'pos' ? ' to come out ahead' : ' to come out behind') + ' on credits on UNDOCKED';
  return 'a bet';
}

// Why a slip came back unsettled, in plain words (D3). The stake leaves a citizen only at a settle.
function casinoVoidWhy_(reason, wager, nameOf) {
  var pop = casinoSlipPilot_(wager);
  var who = (pop && typeof nameOf === 'function' && nameOf(pop)) || 'the pilot';
  var team = CASINO_TEAM_NAME_[casinoFranchise_(wager)] || "the A's";
  var sports = wager.marketFamily === 'sports';
  if (reason === 'season-over') return (casinoFranchise_(wager) === 'oaks' ? "the Oaks'" : "the A's") + ' season ended before the game';
  if (reason === 'no-flight') return String(wager.marketId) === 'night_winner' ? 'UNDOCKED never aired that night' : who + ' never flew';
  if (reason === 'even') return String(wager.marketId) === 'points_ou' ? who + ' landed right on the line' : who + ' came out even';
  if (reason === 'no-winner') return 'the night ended with no winner';
  if (reason === 'points-unread') return String(wager.marketId) === 'night_winner' ? "the night's points were never posted" : who + "'s points were never posted";
  if (reason === 'no-reading') return 'the show never posted the result';
  if (reason === 'stale' && sports) return team + ' never played';
  return 'the bet never settled';
}

// Brace tokens filled after the pick ({stake} {payout} {on} {why}). The `$` slot form is the content ledger's
// fragment syntax and never draws through a pool reader, so the casino's own variables use braces.
function casinoFill_(text, bet) {
  return String(text)
    .replace(/\{stake\}/g, casinoMoney_(bet.stake))
    .replace(/\{payout\}/g, casinoMoney_(bet.payout))
    .replace(/\{on\}/g, bet.on || 'a bet')
    .replace(/\{why\}/g, bet.why || 'the bet never settled');
}

// D5: a line from the ECL pool chain, picked by the wager's own hash — never ctx.rng, so an empty tab leaves
// every draw of the world where it was. Weight = tickets (min 1). A line is usable only if it carries every
// token the line must name (`need`) and no `$`. No usable line → the approved fallback.
function casinoEclText_(S, keys, wagerId, kind, fallback, bet, need) {
  var lines = S && S.contentLedger && S.contentLedger.lines;
  var pool = [], k, i, e, t, ok, n;
  for (k = 0; lines && k < keys.length && !pool.length; k++) {
    var arr = lines[keys[k]] || [];
    for (i = 0; i < arr.length; i++) {
      e = arr[i];
      t = e && e.text ? String(e.text) : '';
      if (!t || t.indexOf('$') >= 0 || (e.conditions && e.conditions.length)) continue;
      ok = true;
      for (n = 0; n < need.length; n++) if (t.indexOf(need[n]) < 0) { ok = false; break; }
      if (ok) pool.push({ text: t, w: Math.max(1, Math.round(Number(e.weight) || 1)) });
    }
  }
  if (!pool.length) return casinoFill_(fallback, bet);
  var total = 0;
  for (i = 0; i < pool.length; i++) total += pool[i].w;
  var roll = parseInt(casinoSha1Hex_(String(wagerId) + '|' + kind).slice(0, 8), 16) % total;
  for (i = 0; i < pool.length; i++) { roll -= pool[i].w; if (roll < 0) return casinoFill_(pool[i].text, bet); }
  return casinoFill_(pool[pool.length - 1].text, bet);
}

// Placement and refund lines (builder 2026-12-01: "Placing the bet and the refund should be the exception here" —
// Casino-Bet and Casino-Void move no dial; citizenDialMap carries both as an explicit {}).
function casinoBetLine_(bet) {
  return '[Casino-Bet] ' + casinoEclText_(bet.S, ['casino.bet'], bet.wagerId, 'bet', 'put {stake} at the window on {on}', bet, ['{on}', '{stake}']);
}
function casinoVoidLine_(bet) {
  return '[Casino-Void] ' + casinoEclText_(bet.S, ['casino.void'], bet.wagerId, 'void',
    'the slip came back: {why}; the {stake} on {on} was never spent', bet, ['{on}', '{why}']);
}

// 'over:38.5' → { dir: 'over', line: 38.5 }; anything else null.
function casinoParseOverUnder_(side) {
  var m = /^(over|under):(\d+(?:\.\d+)?)$/.exec(String(side || '').trim());
  return m ? { dir: m[1], line: Number(m[2]) } : null;
}

// D1 the house line on a pilot's Cycle points total (builder 2026-12-01: "you can code 'the house' to set the
// lines"). A pilot flies two or three nights a Cycle and the slip settles on the Cycle total, so the line is a
// Cycle total: the pilot's own mean over their last three read Cycles from C114 before this fire's Cycle, else the
// median of every pilot's total in the last such Cycle; floor + 0.5. board = S.undockedBoard (cycleTotals, cycleUnread). null = no line.
function casinoHouseLine_(board, pop, cycle) {
  var totals = board && board.cycleTotals, unread = (board && board.cycleUnread) || {};
  if (!totals) return null;
  var readCycles = function (p) {
    var out = [], c;
    for (c in (totals[p] || {})) {
      if (!totals[p].hasOwnProperty(c)) continue;
      var n = Number(c);
      if (n >= CASINO_POINTS_FROM_ && n < cycle && !(unread[p] && unread[p][c])) out.push(n);   // a Cycle before this fire's: this week's nights may still be airing (bench C119 fired mid-week read one night a pilot, line 22.5)
    }
    return out.sort(function (a, b) { return a - b; });
  };
  var own = readCycles(pop).slice(-3), base = null, i;
  if (own.length) {
    var sum = 0;
    for (i = 0; i < own.length; i++) sum += totals[pop][own[i]];
    base = sum / own.length;
  } else {
    var last = 0, p, cs;
    for (p in totals) {
      if (!totals.hasOwnProperty(p)) continue;
      cs = readCycles(p);
      if (cs.length && cs[cs.length - 1] > last) last = cs[cs.length - 1];
    }
    if (!last) return null;
    var vals = [];
    for (p in totals) {
      if (totals.hasOwnProperty(p) && totals[p].hasOwnProperty(String(last)) && !(unread[p] && unread[p][last])) vals.push(totals[p][last]);
    }
    if (!vals.length) return null;
    vals.sort(function (a, b) { return a - b; });
    var mid = Math.floor(vals.length / 2);
    base = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  }
  if (!(base >= 0)) return null;
  return Math.floor(base) + 0.5;
}

// D2 / D2b: a team's season this Cycle — 'in', 'off' or 'unknown'. The A's and the Oaks never run a season at
// the same time (builder 2026-08-27, applySportsSeason), so a team missing from the map is off while the other plays.
function casinoSeasonOf_(byTeam, fid) {
  var map = byTeam || {};
  var own = map[CASINO_SEASON_KEY_[fid]];
  var otherFid = fid === 'oaks' ? 'as' : 'oaks';
  var other = map[CASINO_SEASON_KEY_[otherFid]];
  if (own) return own === 'off-season' ? 'off' : 'in';
  if (other && other !== 'off-season') return 'off';
  return 'unknown';
}

function casinoCol_(header, name) {
  return header.indexOf(name);
}

// ============================================================================
// engine.175 — the draw. Fire N draws cycle N+1's cast from the ledger with the
// cycle's rng and appends it to Undocked_Draw; the same fire places show slips
// against that cast. The nightly orchestrator flies whoever the tab names.
// Missing tab = no draw (bench first; live only when the apparatus can fly a
// fresh cast). Append-only; a cycle that already has rows is read, never redrawn.
// ============================================================================
function undockedEligible_(row, li, ageYear) {
  var iP = li('POPID'), iS = li('Status'), iB = li('BirthYear'), iH = li('Neighborhood');
  var iDest = li('MigrationDestination'), iMig = li('MigratedCycle'), iRet = li('ReturnedCycle');
  if (iP < 0 || iS < 0 || iB < 0 || iH < 0) return false;
  var pid = String(row[iP] || '').trim().toUpperCase();
  if (!/^POP-\d+$/.test(pid)) return false;
  if (!/^(Active|Unemployed)$/.test(String(row[iS] || '').trim())) return false; // engine.390 U7: in the UNDOCKED cast too
  var by = Number(row[iB]) || 0;
  if (!(by > 0) || by > ageYear - UNDOCKED_MIN_AGE) return false;
  if (!String(row[iH] || '').trim()) return false;
  // A within-city move stamps MigrationDestination with the hood the citizen now
  // lives in (processRelocations_, engine.55/249) — that is not "away". Only a
  // destination other than the citizen's own neighborhood reads as having left
  // (engine.34 blast-radius map S502: 50 live movers were barred from the draw).
  var destV = iDest >= 0 ? String(row[iDest] || '').trim() : '';
  if (destV && destV !== String(row[iH] || '').trim()) {
    var mig = iMig >= 0 ? Number(row[iMig]) : NaN;
    var ret = iRet >= 0 ? Number(row[iRet]) : NaN;
    if (!(ret >= 0) || !(mig >= 0) || ret < mig) return false;
  }
  return true;
}

function undockedDrawCast_(ctx, cycle) {
  var results = { drawn: 0, existing: 0, skipped: false, missingTab: false };
  var S = ctx.summary || (ctx.summary = {});
  S.undockedNextCast = [];
  var ss = ctx.ss;
  if (!ss || !ctx.ledger) { results.skipped = true; return results; }
  var sheet = ss.getSheetByName(UNDOCKED_DRAW_TAB);
  if (!sheet) { results.missingTab = true; return results; }
  var target = Number(cycle) + 1;
  var data = sheet.getDataRange().getValues() || [];
  var h = data.length ? data[0] : UNDOCKED_DRAW_HEADERS;
  var iT = casinoCol_(h, 'TargetCycle'), iSlot = casinoCol_(h, 'Slot'), iPop = casinoCol_(h, 'POPID'), iName = casinoCol_(h, 'Name');
  if (iT < 0 || iSlot < 0 || iPop < 0) {
    Logger.log('undockedDrawCast_: Undocked_Draw headers malformed — no draw');
    results.skipped = true;
    return results;
  }
  var r, row;
  for (r = 1; r < data.length; r++) {
    row = data[r];
    if (Number(row[iT]) !== target) continue;
    results.existing++;
    if (String(row[iSlot] || '').indexOf('cast-') === 0) {
      S.undockedNextCast.push({
        popId: String(row[iPop] || '').trim().toUpperCase(),
        name: iName >= 0 ? String(row[iName] || '') : '',
        slot: String(row[iSlot] || ''),
        targetCycle: target
      });
    }
  }
  if (results.existing) {
    Logger.log('undockedDrawCast_: c' + target + ' already drawn (' + results.existing + ' rows) — read, not redrawn');
    return results;
  }

  var lHeader = ctx.ledger.headers, lRows = ctx.ledger.rows;
  var li = function (n) { return lHeader.indexOf(n); };
  var ageYear = simYearOf_(ctx, cycle);
  var pool = [];
  for (r = 0; r < lRows.length; r++) {
    if (undockedEligible_(lRows[r], li, ageYear)) pool.push(lRows[r]);
  }
  var iP = li('POPID');
  pool.sort(function (a, b) { return String(a[iP]).localeCompare(String(b[iP])); });
  // pipeline.125 (builder 2026-12-04: "bigger cast, chance repeats"): the cast is World_Config undockedCastN, seeded
  // at the 3 the code carried (ensurePipeline125Config_). Absent or not a whole number 1–12 stops by name (ADR-0015 §4).
  var castRaw = ctx.config ? ctx.config.undockedCastN : undefined;
  var castN = Number(castRaw);
  if (castRaw === '' || castRaw == null || typeof castRaw === 'boolean' ||
      !isFinite(castN) || castN < 1 || castN > 12 || Math.floor(castN) !== castN) {
    throw new Error('pipeline.125: World_Config undockedCastN missing or not a whole number 1–12 — ensurePipeline125Config_ did not run (ADR-0015)');
  }
  var want = castN + UNDOCKED_ALT_N;
  if (pool.length < want) {
    Logger.log('undockedDrawCast_: only ' + pool.length + ' eligible — no draw');
    results.skipped = true;
    return results;
  }
  var rng = safeRand_(ctx);
  var seed = String(rng());
  // Partial Fisher-Yates over the sorted pool: the first `want` slots are the draw.
  var k, j, tmp;
  for (k = 0; k < want; k++) {
    j = k + Math.floor(rng() * (pool.length - k));
    tmp = pool[k]; pool[k] = pool[j]; pool[j] = tmp;
  }
  var iF = li('First'), iL = li('Last'), iB = li('BirthYear'), iH = li('Neighborhood'),
      iRole = li('RoleType'), iEmp = li('EmployerBizId');
  for (k = 0; k < want; k++) {
    row = pool[k];
    var slot = k < castN ? 'cast-' + (k + 1) : 'alt-' + (k - castN + 1);
    var pid = String(row[iP] || '').trim().toUpperCase();
    var name = ((iF >= 0 ? row[iF] : '') + ' ' + (iL >= 0 ? row[iL] : '')).replace(/\s+/g, ' ').trim();
    var arr = [
      target, cycle, seed, slot, pid, name,
      iB >= 0 ? row[iB] : '', iH >= 0 ? row[iH] : '',
      iRole >= 0 ? row[iRole] : '', iEmp >= 0 ? row[iEmp] : ''
    ];
    if (typeof queueAppendIntent_ === 'function') {
      queueAppendIntent_(ctx, UNDOCKED_DRAW_TAB, arr, 'undocked draw ' + slot, 'undocked', 100);
    }
    if (k < castN) {
      S.undockedNextCast.push({ popId: pid, name: name, slot: slot, targetCycle: target });
    }
    results.drawn++;
  }
  Logger.log('undockedDrawCast_: c' + target + ' cast ' + S.undockedNextCast.map(function (c) { return c.popId; }).join(', ') +
    ' (pool ' + pool.length + ')');
  return results;
}

// The casino's "upcoming" is the drawn cast for cycle+1 — set by undockedDrawCast_
// in the same fire (or read back off the tab on a re-run). Never the feed.
function casinoUpcoming_(S, cycle) {
  var cast = (S && S.undockedNextCast) || [];
  var out = [];
  var i;
  for (i = 0; i < cast.length; i++) {
    if (!cast[i] || !cast[i].popId) continue;
    if (cast[i].targetCycle && Number(cast[i].targetCycle) !== cycle + 1) continue;
    out.push({ popId: String(cast[i].popId).toUpperCase(), targetCycle: cycle + 1 });
  }
  return out;
}

function casinoCooldown_(history, cycle, weekly) {
  history = history || [];
  var settled = [];
  var i;
  for (i = 0; i < history.length; i++) {
    if (history[i].status === CASINO_ST.WIN || history[i].status === CASINO_ST.LOSS) {
      settled.push(history[i]);
    }
  }
  var until = 0;
  if (settled.length >= CASINO_COOL_LOSSES) {
    var last = settled.slice(-CASINO_COOL_LOSSES);
    var allLoss = true;
    for (i = 0; i < last.length; i++) {
      if (last[i].status !== CASINO_ST.LOSS) { allLoss = false; break; }
    }
    if (allLoss) until = (Number(last[last.length - 1].cycleSettled) || cycle) + CASINO_COOL_CYCLES;
  }
  var newest = settled[settled.length - 1];
  if (newest && newest.status === CASINO_ST.LOSS) {
    if (weekly > 0 && (Number(newest.stake) || 0) >= weekly * CASINO_BIG_LOSS) {
      until = Math.max(until, cycle + CASINO_BIG_COOL);
    }
  }
  return until;
}

/**
 * Phase-5 entry. Missing tab → no-op. Never creates Casino_Ledger.
 */
function processCasinoLedger_(ctx, cycle) {
  var results = { settled: 0, placed: 0, carried: 0, voided: 0, skipped: 0, missingTab: false };
  if (!ctx || !ctx.ledger) {
    throw new Error('processCasinoLedger_: ctx.ledger not initialized');
  }
  var ss = ctx.ss;
  if (!ss) {
    results.skipped++;
    return results;
  }
  var sheet = ss.getSheetByName(CASINO_TAB);
  if (!sheet) {
    results.missingTab = true;
    Logger.log('processCasinoLedger_: Casino_Ledger missing — no-op (4b not armed)');
    return results;
  }

  var data = sheet.getDataRange().getValues();
  if (!data || !data.length) {
    results.missingTab = true;
    return results;
  }
  var header = data[0];
  var iWid = casinoCol_(header, 'WagerId');
  var iPlaced = casinoCol_(header, 'CyclePlaced');
  var iSettled = casinoCol_(header, 'CycleSettled');
  var iPop = casinoCol_(header, 'POPID');
  var iHH = casinoCol_(header, 'HouseholdId');
  var iFam = casinoCol_(header, 'MarketFamily');
  var iMkt = casinoCol_(header, 'MarketId');
  var iEv = casinoCol_(header, 'EventId');
  var iSide = casinoCol_(header, 'Side');
  var iStake = casinoCol_(header, 'Stake');
  var iOdds = casinoCol_(header, 'Odds');
  var iPay = casinoCol_(header, 'Payout');
  var iStat = casinoCol_(header, 'Status');
  var iFloat = casinoCol_(header, 'HouseFloatAfter');
  if (iWid < 0 || iStat < 0) {
    Logger.log('processCasinoLedger_: Casino_Ledger headers malformed — no-op');
    return results;
  }

  var S = ctx.summary || (ctx.summary = {});
  // pipeline.125: K (World_Config undockedGamePointsFrom; 0 = off) — a points over/under placed before K settles on
  // the share scale. Absent or not a whole number >= 0 stops by name (ADR-0015 §4).
  var gameFromRaw = ctx.config ? ctx.config.undockedGamePointsFrom : undefined;
  var gameFromN = Number(gameFromRaw);
  if (gameFromRaw === '' || gameFromRaw == null || typeof gameFromRaw === 'boolean' ||
      !isFinite(gameFromN) || gameFromN < 0 || Math.floor(gameFromN) !== gameFromN) {
    throw new Error('pipeline.125: World_Config undockedGamePointsFrom missing or not a whole number >= 0 — ensurePipeline125Config_ did not run (ADR-0015)');
  }
  var feeds = {
    undocked: S.undockedFeedEntries || [],
    sports: S.sportsFeedEntries || [],
    gamePointsFrom: gameFromN
  };
  var pilots = S.undockedPilots || {};
  var upcoming = casinoUpcoming_(S, cycle);
  var upcomingPilots = {};
  var u;
  for (u = 0; u < upcoming.length; u++) upcomingPilots[upcoming[u].popId] = true;

  var houseFloat = CASINO_HOUSE_SEED;
  var houseRow = -1;
  var open = [];
  var historyByPop = {};
  var hasOpen = {};
  var r, row, wid, st, pop, rec;
  for (r = 1; r < data.length; r++) {
    row = data[r];
    wid = String(row[iWid] || '').trim();
    if (!wid) continue;
    if (wid === CASINO_HOUSE_ID) {
      houseRow = r + 1;
      if (iFloat >= 0 && row[iFloat] !== '' && row[iFloat] != null) {
        houseFloat = Number(row[iFloat]) || CASINO_HOUSE_SEED;
      }
      continue;
    }
    st = String(row[iStat] || '').trim();
    pop = String(iPop >= 0 ? row[iPop] : '').trim().toUpperCase();
    rec = {
      sheetRow: r + 1,
      wagerId: wid,
      cyclePlaced: iPlaced >= 0 ? Number(row[iPlaced]) || 0 : 0,
      cycleSettled: iSettled >= 0 ? Number(row[iSettled]) || 0 : 0,
      popId: pop,
      householdId: iHH >= 0 ? String(row[iHH] || '').trim() : '',
      marketFamily: iFam >= 0 ? String(row[iFam] || '') : '',
      marketId: iMkt >= 0 ? String(row[iMkt] || '') : '',
      eventId: iEv >= 0 ? String(row[iEv] || '') : '',
      side: iSide >= 0 ? String(row[iSide] || '') : '',
      stake: iStake >= 0 ? Number(row[iStake]) || 0 : 0,
      odds: iOdds >= 0 ? Number(row[iOdds]) || 0 : 0,
      status: st
    };
    if (!historyByPop[pop]) historyByPop[pop] = [];
    historyByPop[pop].push(rec);
    if (st === CASINO_ST.OPEN) {
      open.push(rec);
      hasOpen[pop] = true;
    }
  }

  var lHeader = ctx.ledger.headers;
  var lRows = ctx.ledger.rows;
  var li = function (n) { return lHeader.indexOf(n); };
  var iLP = li('POPID'), iStatus = li('Status'), iBirth = li('BirthYear');
  var iInc = li('Income'), iNW = li('NetWorth'), iDebt = li('DebtLevel');
  var iLife = li('LifeHistory'), iWL = li('WealthLevel'), iEmp = li('EmployerBizId');
  var iHid = li('HouseholdId'), iDial = li('DialState'), iTrait = li('TraitProfile');
  var iFirst = li('First'), iLast = li('Last'), iHood = li('Neighborhood');
  if (iLP < 0 || iNW < 0) return results;

  var byPop = {};
  // engine.148 (S412): was `2040 + S.simYear` (≈4082) — every citizen read ~2,000 years old and the 18+ gate in casinoEligible_ never held.
  var ageYear = simYearOf_(ctx, cycle);
  var c, crow, pid, age;
  for (c = 0; c < lRows.length; c++) {
    crow = lRows[c];
    pid = String(crow[iLP] || '').trim().toUpperCase();
    if (pid) byPop[pid] = { row: crow, idx: c };
  }
  // engine.373: a pilot's name for the bettor's line, off the ledger row
  var nameOf = function (pop) {
    var b = byPop[String(pop || '').toUpperCase()];
    if (!b) return '';
    return ((iFirst >= 0 ? b.row[iFirst] : '') + ' ' + (iLast >= 0 ? b.row[iLast] : '')).replace(/\s+/g, ' ').trim();
  };

  function writeWagerCells_(sheetRow, fields) {
    var k, col, map;
    map = {
      CycleSettled: iSettled, Status: iStat, Payout: iPay,
      HouseFloatAfter: iFloat, EventId: iEv
    };
    for (k in fields) {
      if (!fields.hasOwnProperty(k)) continue;
      col = map[k];
      if (col >= 0 && typeof queueCellIntent_ === 'function') {
        queueCellIntent_(ctx, CASINO_TAB, sheetRow, col + 1, fields[k],
          'casino ' + k, 'casino', 100);
      }
    }
  }

  open.sort(function (a, b) {
    return String(a.wagerId).localeCompare(String(b.wagerId));
  });

  var resolved = [];
  var i, w, outcome, citizen;
  for (i = 0; i < open.length; i++) {
    w = open[i];
    if (w.cyclePlaced > 0 && cycle - w.cyclePlaced >= CASINO_VOID_AFTER) {
      resolved.push({ wager: w, outcome: { status: CASINO_ST.VOID_GATE, reason: 'stale' } });
      continue;
    }
    // engine.373 D2 (builder 2026-12-01: "when As and Oaks go into offseason any open bets settle"): a sports slip
    // on a team in its off-season comes back this Cycle, stake never spent.
    if (w.marketFamily === 'sports' && casinoSeasonOf_(S.sportsSeasonByTeam, casinoFranchise_(w)) === 'off') {
      resolved.push({ wager: w, outcome: { status: CASINO_ST.VOID_GATE, reason: 'season-over' } });
      continue;
    }
    citizen = byPop[w.popId];
    if (citizen && iStatus >= 0 &&
        String(citizen.row[iStatus] || '').toLowerCase() === 'deceased') {
      resolved.push({ wager: w, outcome: { status: CASINO_ST.VOID_DEATH } });
      continue;
    }
    resolved.push({ wager: w, outcome: casinoResolve_(w, feeds, cycle) });
  }

  for (i = 0; i < resolved.length; i++) {
    if (resolved[i].outcome.status === CASINO_ST.LOSS) {
      houseFloat += Number(resolved[i].wager.stake) || 0;
    }
  }
  if (houseFloat > CASINO_HOUSE_SEED) houseFloat = CASINO_HOUSE_SEED;

  var hhSheet = ss.getSheetByName('Household_Ledger');
  var hhVals = null, hhHead = null, hhSavCol = -1, hhIdCol = -1, hhDirty = false;
  if (hhSheet) {
    hhVals = hhSheet.getDataRange().getValues();
    hhHead = hhVals[0] || [];
    hhSavCol = casinoCol_(hhHead, 'HouseholdSavings');
    hhIdCol = casinoCol_(hhHead, 'HouseholdId');
  }

  S.casinoSettlements = S.casinoSettlements || {};
  var stamp = casinoStamp_(cycle);
  var rng = safeRand_(ctx);

  for (i = 0; i < resolved.length; i++) {
    w = resolved[i].wager;
    outcome = resolved[i].outcome;
    st = outcome.status;
    citizen = byPop[w.popId];

    if (st === 'carry') {
      results.carried++;
      continue;
    }
    if (st === CASINO_ST.VOID_GATE || st === CASINO_ST.VOID_DEATH) {
      writeWagerCells_(w.sheetRow, {
        CycleSettled: cycle, Status: st, Payout: 0, HouseFloatAfter: houseFloat
      });
      // engine.373 D3: the refund is on the bettor's own record with its reason; a bettor who died gets no line
      if (st === CASINO_ST.VOID_GATE && citizen && iLife >= 0) {
        var gLine = stamp + ' — ' + casinoVoidLine_({ S: S, wagerId: w.wagerId, stake: w.stake,
          on: casinoBetWords_(w, nameOf), why: casinoVoidWhy_(outcome.reason || 'unknown', w, nameOf) });
        citizen.row[iLife] = citizen.row[iLife] ? citizen.row[iLife] + '\n' + gLine : gLine;
        ctx.ledger.dirty = true;
      }
      results.voidReasons = results.voidReasons || {};
      results.voidReasons[st === CASINO_ST.VOID_DEATH ? 'death' : (outcome.reason || 'unknown')] =
        (results.voidReasons[st === CASINO_ST.VOID_DEATH ? 'death' : (outcome.reason || 'unknown')] || 0) + 1;
      results.voided++;
      continue;
    }

    var pay = 0;
    var won = st === CASINO_ST.WIN;
    if (won) {
      pay = casinoPayout_(w.stake, w.odds);
      if (casinoNetWin_(w.stake, pay) > houseFloat) {
        writeWagerCells_(w.sheetRow, {
          CycleSettled: cycle, Status: CASINO_ST.VOID_HOUSE, Payout: 0,
          HouseFloatAfter: houseFloat, EventId: outcome.eventId || w.eventId
        });
        if (citizen && iLife >= 0) {
          var vLine = stamp + ' — ' + casinoLine_(CASINO_ST.VOID_HOUSE, null,
            { S: S, wagerId: w.wagerId, stake: w.stake, payout: pay, on: casinoBetWords_(w, nameOf) });
          citizen.row[iLife] = citizen.row[iLife] ? citizen.row[iLife] + '\n' + vLine : vLine;
          ctx.ledger.dirty = true;
        }
        results.voided++;
        continue;
      }
      houseFloat -= casinoNetWin_(w.stake, pay);
    }

    if (citizen && iNW >= 0) {
      var weekly = casinoWeekly_(iInc >= 0 ? citizen.row[iInc] : 0);
      var nwBefore = Number(citizen.row[iNW]) || 0;
      var money = casinoApplyMoney_(citizen.row[iNW], iDebt >= 0 ? citizen.row[iDebt] : 0,
        w.stake, pay, won);
      citizen.row[iNW] = money.netWorth;
      if (iDebt >= 0) citizen.row[iDebt] = money.debtLevel;
      var betSize = casinoBetSize_(won ? casinoNetWin_(w.stake, pay) : w.stake, weekly,
        pressureBar_(ctx, 'dialBetMediumPct'), pressureBar_(ctx, 'dialBetLargePct'));
      var betOf = { S: S, wagerId: w.wagerId, stake: w.stake, payout: pay, on: casinoBetWords_(w, nameOf) };
      var lineTag = casinoLine_(won ? CASINO_ST.WIN : CASINO_ST.LOSS, betSize, betOf);
      results.bySize = results.bySize || { win: { S: 0, M: 0, L: 0 }, loss: { S: 0, M: 0, L: 0 } };
      results.bySize[won ? 'win' : 'loss'][betSize]++;
      // engine.176 (S438): a loss at/over dialSetbackLossPct of what the citizen had is a Setback, not a bad night
      if (!won && nwBefore > 0 && (Number(w.stake) || 0) >= nwBefore * pressureBar_(ctx, 'dialSetbackLossPct') / 100) {
        lineTag = '[Setback] the slip came back empty — and it was most of what there was: ' + casinoFill_('{stake} on {on}', betOf);
      }
      if (!won && money.debtLevel > (Number(w.debtLevel) || 0) && money.netWorth === 0) {
        lineTag = '[Setback] the window took the last of it — borrowed to walk home: ' + casinoFill_('{stake} on {on}', betOf);
      }
      if (lineTag && iLife >= 0) {
        var line = stamp + ' — ' + lineTag;
        citizen.row[iLife] = citizen.row[iLife] ? citizen.row[iLife] + '\n' + line : line;
      }
      // engine.391 (builder 2026-12-09, "Fine, court or casino loss"): a Setback loss is a fact a scandal can carry
      if (lineTag && lineTag.indexOf('[Setback]') === 0) {
        if (typeof noteScandalFact_ === 'function') noteScandalFact_(S, w.popId, 'setback', lineTag.replace(/^\[Setback\]\s*/, ''));
      }
      ctx.ledger.dirty = true;

      if (hhVals && hhSavCol >= 0 && hhIdCol >= 0 && w.householdId) {
        var hhDelta = casinoHouseholdDelta_(weekly, w.stake, pay, won, 0);
        if (hhDelta.applied !== 0) {
          var hr;
          for (hr = 1; hr < hhVals.length; hr++) {
            if (String(hhVals[hr][hhIdCol] || '').trim() === w.householdId) {
              var sav = Number(hhVals[hr][hhSavCol]) || 0;
              var applied = casinoHouseholdDelta_(weekly, w.stake, pay, won, sav);
              hhVals[hr][hhSavCol] = applied.householdSavings;
              hhDirty = true;
              break;
            }
          }
        }
      }

      if ((won ? pay : w.stake) >= weekly * 0.5) {
        S.storyHooks = S.storyHooks || [];
        S.storyHooks.push({
          hookType: won ? 'CASINO_WIN' : (money.netWorth === 0 ? 'CASINO_DEBT' : 'CASINO_LOSS'),
          severity: 3, priority: 3,
          description: ((iFirst >= 0 ? citizen.row[iFirst] : '') + ' ' +
            (iLast >= 0 ? citizen.row[iLast] : '')).trim() + ' — the window',
          cycleGenerated: cycle,
          neighborhood: iHood >= 0 ? (citizen.row[iHood] || '') : '',
          domain: 'COMMUNITY',
          text: lineTag || ''
        });
      }
      S.casinoSettlements[w.popId] = won ? 'win' : 'loss';
    }

    writeWagerCells_(w.sheetRow, {
      CycleSettled: cycle,
      Status: won ? CASINO_ST.WIN : CASINO_ST.LOSS,
      Payout: won ? pay : 0,
      HouseFloatAfter: houseFloat,
      EventId: outcome.eventId || w.eventId
    });
    results.settled++;
  }

  if (houseRow >= 0 && iFloat >= 0 && typeof queueCellIntent_ === 'function') {
    queueCellIntent_(ctx, CASINO_TAB, houseRow, iFloat + 1, houseFloat,
      'casino house float', 'casino', 90);
  } else if (houseRow < 0 && typeof queueAppendIntent_ === 'function') {
    var houseArr = [];
    var hi;
    for (hi = 0; hi < CASINO_HEADERS.length; hi++) houseArr.push('');
    houseArr[0] = CASINO_HOUSE_ID;
    if (iStat >= 0) houseArr[iStat] = 'house';
    if (iFloat >= 0) houseArr[iFloat] = houseFloat;
    queueAppendIntent_(ctx, CASINO_TAB, houseArr, 'casino house row', 'casino', 90);
  }

  if (hhDirty && hhVals && hhVals.length > 1) {
    hhSheet.getRange(2, 1, hhVals.length - 1, hhVals[0].length)
      .setValues(hhVals.slice(1));
  }

  // Placement against NEXT cycle only — this cycle's outcomes are already known.
  // engine.175: "next cycle" is the drawn cast; the show is open iff a cast exists.
  var showOn = upcoming.length > 0;
  // engine.373 D2b (builder 2026-12-01): the sports slip goes on the team that is in season — the Oaks while
  // basketball plays, the A's when baseball returns; neither in season (or unknown) = no sports slip.
  var sportsMkt = casinoSeasonOf_(S.sportsSeasonByTeam, 'as') === 'in' ? { marketId: 'sports:as', franchiseId: 'as', eventId: 'next-as' }
    : casinoSeasonOf_(S.sportsSeasonByTeam, 'oaks') === 'in' ? { marketId: 'sports:oaks', franchiseId: 'oaks', eventId: 'next-oaks' }
    : null;
  var lastSportsRecord = '';
  // engine.207a: latest usable record for this market's team and Cycle only.
  // Missing/invalid rows leave the existing juice fallback; issued odds stay on the slip.
  for (var si = sportsMkt ? feeds.sports.length - 1 : -1; si >= 0; si--) {
    var sportsEntry = feeds.sports[si];
    if (!sportsEntry || Number(sportsEntry.cycle) !== Number(cycle) ||
        !casinoTeamsMatch_(sportsEntry.teamsUsed, sportsMkt.franchiseId)) continue;
    var sportsRecord = String(sportsEntry.teamRecord || '').trim();
    if (!CASINO_RECORD_RE.test(sportsRecord)) continue;
    var recordParts = sportsRecord.split(/\s*[-–]\s*/);
    var recordWins = Number(recordParts[0]), recordLosses = Number(recordParts[1]);
    if (!isFinite(recordWins) || !isFinite(recordLosses) || recordWins + recordLosses <= 0) continue;
    lastSportsRecord = sportsRecord;
    break;
  }
  var sportsOdds = casinoOddsSports_(lastSportsRecord);

  for (c = 0; c < lRows.length; c++) {
    crow = lRows[c];
    pid = String(crow[iLP] || '').trim().toUpperCase();
    if (!pid || hasOpen[pid]) continue;
    var status = iStatus >= 0 ? crow[iStatus] : 'active';
    var by = iBirth >= 0 ? Number(crow[iBirth]) || 0 : 0;
    age = by > 0 ? ageYear - by : 0;
    var income = iInc >= 0 ? Number(crow[iInc]) || 0 : 0;
    var nw = iNW >= 0 ? Number(crow[iNW]) || 0 : 0;
    var emp = iEmp >= 0 ? crow[iEmp] : '';
    var isPilot = !!(pilots[pid] || upcomingPilots[pid]);
    var weeklyP = casinoWeekly_(income);
    var cool = casinoCooldown_(historyByPop[pid], cycle, weeklyP);
    if (cool > cycle) continue;

    // engine.157: the cycle's posture carries drive inside its ambition read —
    // when the maneuver phase ran, its factor replaces the raw drive read.
    var postureE = (typeof maneuverPostureOf_ === 'function') ? maneuverPostureOf_(ctx, pid) : null;
    var drive = casinoDrive_(iDial >= 0 ? crow[iDial] : '', iTrait >= 0 ? crow[iTrait] : '');
    // engine.349 Task 14: drive by the number — x1.0 at 50 and under, x1.4 at 70 and up
    var driveF = postureE ? maneuverFactor_(ctx, pid, null) : dialLadder_(drive, CASINO_DRIVE_F_);
    // engine.178 (S438): the dials gate AROUND the posture factor. An incorruptible
    // citizen does not sit down; a volatile one draws the tilt stake band whatever the
    // posture says. By the numbers off the row's DialState (engine.349 Task 14): the
    // odds of sitting down thin from integrity 70 (whole) through 80 (half) to 90 (none);
    // a bet is placed on tilt at composure 30 (never) through 20 (half of them) to 10 (always) —
    // decided for the citizen who is placing one, a draw spent only when the odds are between
    // 0 and 1 (agy 2026-11-18 §3: never for a row that cannot bet).
    var gateBands = (iDial >= 0 && typeof getCitizenDialBands_ === 'function') ? getCitizenDialBands_(ctx, pid, crow[iDial] || '') : null;
    var refuseShare = gateBands ? dialHigh_(gateBands.current.integrity, 2) : 0;
    if (refuseShare >= 1) { S.casinoGates = S.casinoGates || { refused: 0, tilt: 0 }; S.casinoGates.refused++; continue; }
    var tiltShare = gateBands ? dialLow_(gateBands.current.composure, 2) : 0;
    var wantShow = showOn && casinoEligible_(status, age, income, nw, emp, 'undocked', isPilot);
    var wantSports = !!sportsMkt && casinoEligible_(status, age, income, nw, emp, 'sports', isPilot);
    if (!wantShow && !wantSports) continue;

    var showF = wantShow ? 1.5 : 1.0;
    var sportsF = wantSports ? 1.3 : 1.0;
    var p = CASINO_PLACE_P * driveF * (wantShow ? showF : 1) * (wantSports ? sportsF : 1) * (1 - refuseShare);
    if (rng() >= p) continue;

    var pickShow = wantShow && (!wantSports || rng() < 0.5);
    // tilt is decided where the stake is drawn, so the market pick above keeps its draw (agy 2026-11-19 §4)
    var tilt = tiltShare >= 1 || (tiltShare > 0 && rng() < tiltShare);
    if (tilt) { S.casinoGates = S.casinoGates || { refused: 0, tilt: 0 }; S.casinoGates.tilt++; }   // bets placed on tilt
    var stake = casinoStake_(income, nw, iWL >= 0 ? crow[iWL] : 5, rng, postureE ? postureE.posture : undefined, tilt);
    if (stake == null) continue;

    var fam, mkt, ev, side, odds, seed;
    seed = String(rng());
    if (pickShow) {
      fam = 'undocked';
      var epPick = upcoming[Math.floor(rng() * upcoming.length)];
      var pilotEv = 'c' + (cycle + 1) + ':' + epPick.popId;   // engine.175: pilot-for-a-cycle key
      var kindRoll = rng();
      // engine.373 D1 (builder 2026-12-01: "credits is the wrong thing to wager on as the standings are not in
      // order of credits" → "Points, we can set an over / under on points"): the credits slip is now an over/under
      // on the pilot's Cycle points at the house line; no line the house can set → a mishap slip. One side draw
      // either way, as before.
      var houseLine = kindRoll < 0.55 ? casinoHouseLine_(S.undockedBoard, epPick.popId, cycle) : null;
      if (kindRoll < 0.55 && houseLine != null) {
        mkt = 'points_ou';
        ev = pilotEv;
        side = (rng() < 0.5 ? 'over:' : 'under:') + houseLine;
        odds = CASINO_JUICE;
      } else if (kindRoll < 0.85) {
        mkt = 'mishap';
        ev = pilotEv;
        side = rng() < 0.5 ? 'yes' : 'no';
        odds = CASINO_JUICE;
      } else {
        mkt = 'night_winner';
        ev = 'night-' + (cycle + 1);
        side = epPick.popId;
        odds = casinoClamp_(casinoJuicePrice_(Math.max(1, upcoming.length)), CASINO_ODDS_FLOOR, CASINO_ODDS_CEIL);
      }
    } else {
      fam = 'sports';
      mkt = sportsMkt.marketId;
      ev = sportsMkt.eventId;
      side = rng() < 0.55 ? 'win' : 'loss';
      odds = side === 'win' ? sportsOdds.win : sportsOdds.loss;
    }

    var newId = casinoWagerId_(cycle, pid, mkt, ev);
    var arr = [];
    for (hi = 0; hi < CASINO_HEADERS.length; hi++) arr.push('');
    function setH(name, val) {
      var col = casinoCol_(CASINO_HEADERS, name);
      if (col >= 0) arr[col] = val;
    }
    setH('WagerId', newId);
    setH('CyclePlaced', cycle);
    setH('POPID', pid);
    setH('HouseholdId', iHid >= 0 ? (crow[iHid] || '') : '');
    setH('MarketFamily', fam);
    setH('MarketId', mkt);
    setH('EventId', ev);
    setH('Side', side);
    setH('Stake', stake);
    setH('Odds', odds);
    setH('Payout', 0);
    setH('Status', CASINO_ST.OPEN);
    setH('HouseFloatAfter', houseFloat);
    setH('Seed', seed);
    // engine.373: the bet lands on the bettor's own record the week they place it (no dial — builder 2026-12-01)
    if (iLife >= 0) {
      var bLine = stamp + ' — ' + casinoBetLine_({ S: S, wagerId: newId, stake: stake,
        on: casinoBetWords_({ marketFamily: fam, marketId: mkt, eventId: ev, side: side }, nameOf) });
      crow[iLife] = crow[iLife] ? crow[iLife] + '\n' + bLine : bLine;
      ctx.ledger.dirty = true;
    }
    if (typeof queueAppendIntent_ === 'function') {
      queueAppendIntent_(ctx, CASINO_TAB, arr, 'casino place ' + pid, 'casino', 100);
    }
    hasOpen[pid] = true;
    results.placed++;
  }

  Logger.log('processCasinoLedger_: settled ' + results.settled +
    ' placed ' + results.placed + ' carried ' + results.carried +
    ' voided ' + results.voided + ' float ' + houseFloat);
  return results;
}

if (typeof module !== 'undefined' && module.exports) {
  var sportsWeeklyResult_ = require('../utilities/sportsWeekRecord.js').sportsWeeklyResult_;
  module.exports = {
    processCasinoLedger_: processCasinoLedger_,
    casinoResolve_: casinoResolve_,
    casinoParseSports_: casinoParseSports_,
    casinoApplyMoney_: casinoApplyMoney_,
    casinoEligible_: casinoEligible_,
    casinoStake_: casinoStake_,
    casinoBetSize_: casinoBetSize_,
    casinoLine_: casinoLine_,
    casinoWagerId_: casinoWagerId_,
    casinoResolveUndocked_: casinoResolveUndocked_,
    casinoBetWords_: casinoBetWords_,
    casinoVoidWhy_: casinoVoidWhy_,
    casinoBetLine_: casinoBetLine_,
    casinoVoidLine_: casinoVoidLine_,
    casinoHouseLine_: casinoHouseLine_,
    casinoSeasonOf_: casinoSeasonOf_,
    casinoEclText_: casinoEclText_,
    undockedDrawCast_: undockedDrawCast_,
    undockedEligible_: undockedEligible_,
    UNDOCKED_DRAW_HEADERS: UNDOCKED_DRAW_HEADERS,
    UNDOCKED_DRAW_TAB: UNDOCKED_DRAW_TAB,
    CASINO_HEADERS: CASINO_HEADERS,
    CASINO_HOUSE_BIZ: CASINO_HOUSE_BIZ,
    CASINO_ST: CASINO_ST
  };
}
