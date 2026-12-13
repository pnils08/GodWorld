/**
 * engine.398 — crime has victims (ruled 2026-12-13; plan docs/plans/2026-12-13-crime-has-victims.md).
 *
 * A followed citizen can be the victim of one of the week's crimes in their own neighborhood. Per hood and
 * per kind (property / violent / disorder) the number of followed victims is
 * Binomial(that kind's incidents this week, trackedShare × careJusticeExposureDial) — the named police
 * call's size (chaosCarsEngine.js runChaosNamedPass_) — on the pass's own seeded stream
 * ctx.rngFor('crime-victim:C<cycle>:<hood>:<kind>'). The resident pick and the line pick use the same
 * stream; ctx.rng takes no draw here, so a week with no victim is the week it was.
 *
 * Who can be a victim: the police car's residents (careJusticeResidentIndex_: not deceased / inactive /
 * traded / pending / detained), not in a health state (CARE_VISIT_CARE_STATES), 18 or over (an unknown
 * BirthYear is eligible, as the police car's ticket treats it), not someone who committed a counted crime
 * this week (S.conductEvents with a crimeKind, by popId), and one victim event a person a Cycle across kinds.
 * A draw with nobody eligible left in the hood is dropped and logged.
 *
 * The words: Event_Content_Ledger pools crime.victim.<kind> (source:crimeVictim). The lines that assume a
 * job carry ECL Conditions; a row is offered only when the citizen meets them (evalContentConditions_, the
 * library's own checker). Each pool is a per-Cycle urn (S.crimeVictimDraws): a line holds round(Weight)
 * tickets (min 1) and does not repeat until spent. When every row a citizen fits is spent, those rows'
 * tickets refill (the draw is counted as forced) — rows the citizen does not fit keep theirs. A citizen no
 * row fits draws no line and is skipped and logged. A kind with no slot-free line draws nobody.
 *
 * What each kind writes (plan Design 5, approved 2026-12-13):
 *   property — [Setback] line; money at the ticket scale (cityFine_(Income, 'ticket')) out of NetWorth via
 *              cityChargeNetWorth_ and the approved money line. No money and no money line when the amount
 *              is 0, the citizen is on the GAME clock, or NetWorth is unreadable (null). No treasury row.
 *   violent  — [Crime-Hurt] line (composure −6, outabout −1); a SAFETY story hook CITIZEN_CRIME_VICTIM
 *              (severity 5, the conduct hook's shape); pushed to S.careVisitSources (source 'crime-victim')
 *              so the visit pass counts the clinic visit. No Status, receipt or Hospital_Ledger row.
 *   disorder — [Friction] line; nothing else.
 * Every victim: the LifeHistory cell line, LastUpdated, ledger dirty, one LifeHistory_Log row with EventTag
 * `<tag>|crime_victim|<kind>`. A victim adds nothing to the crime counts — the crime is already counted.
 *
 * Runs in Phase 5 after conduct and immediately before Phase5-CareVisits, at both entry points.
 * Apps Script globals; Node-exported for the suite.
 */

var CRIME_VICTIM_KINDS = ['property', 'violent', 'disorder'];
var CRIME_VICTIM_TAG = { property: 'Setback', violent: 'Crime-Hurt', disorder: 'Friction' };
var CRIME_VICTIM_POOL_PREFIX = 'crime.victim.';
var CRIME_VICTIM_CARE_SOURCE = 'crime-victim';

/** A pool's slot-free lines with their compiled Conditions (the loader's terms, never re-parsed here). */
function crimeVictimPoolLines_(S, kind) {
  var cl = S.contentLedger && S.contentLedger.lines;
  var lines = cl && cl[CRIME_VICTIM_POOL_PREFIX + kind];
  var out = [];
  if (!lines) return out;
  for (var i = 0; i < lines.length; i++) {
    var e = lines[i];
    if (!e || !e.text || String(e.text).indexOf('$') >= 0) continue;
    out.push({ text: String(e.text), weight: Number(e.weight) > 0 ? Number(e.weight) : 1, conditions: e.conditions || [] });
  }
  return out;
}

/** The citizen's scopes for the terms a victim row can use. A value the pass does not build is missing and fails its term. */
function crimeVictimScopes_(row, cols, simYear, hood) {
  var status = cols.iStatus >= 0 ? String(row[cols.iStatus] || '').trim().toLowerCase() : '';
  var mode = cols.iClock >= 0 ? (String(row[cols.iClock] || '').trim().toUpperCase() || 'ENGINE') : 'ENGINE';
  // the generator's own reading of the row (generateCitizensEvents.js lifeState / condScopes)
  var life = deriveLifeState_({
    birthYear: cols.iBirth >= 0 ? Number(row[cols.iBirth] || 0) : 0,
    simYear: simYear,
    status: status,
    occupation: cols.iOccupation >= 0 ? String(row[cols.iOccupation] || '') : '',
    careerStage: cols.iStage >= 0 ? row[cols.iStage] : '',
    roleType: cols.iTierRole >= 0 ? String(row[cols.iTierRole] || '') : '',
    maritalStatus: cols.iMarital >= 0 ? String(row[cols.iMarital] || '') : '',
    numChildren: cols.iKids >= 0 ? row[cols.iKids] : 0,
    wealthLevel: cols.iWealth >= 0 ? row[cols.iWealth] : null
  });
  return {
    lifestate: life ? life.working : 'none',
    band: life ? life.band : '',
    age: life ? life.age : null,
    retired: status === 'retired',
    married: !!(life && life.married),
    employer: cols.iEmployer >= 0 ? String(row[cols.iEmployer] || '').trim() : '',
    employerclass: cols.iEmployer >= 0 ? employerClassOf_(row[cols.iEmployer]) : '',
    clock: mode.toLowerCase(),
    hood: hood,
    tier: cols.iTier >= 0 ? Number(row[cols.iTier] || 0) : null
  };
}

/**
 * The line for one victim from the kind's per-Cycle urn, over the rows whose Conditions the citizen meets,
 * on the pass's stream (one draw). Returns null when no row fits them (no draw taken).
 */
function crimeVictimLine_(rng, S, kind, lines, scopes) {
  var draws = S.crimeVictimDraws || (S.crimeVictimDraws = {});
  var key = CRIME_VICTIM_POOL_PREFIX + kind;
  var urn = draws[key];
  var tickets = function(i) { return Math.max(1, Math.round(lines[i].weight)); };
  if (!urn) {
    urn = draws[key] = { pool: lines.length, draws: 0, distinct: 0, forced: 0, refills: 0, left: [], seen: {} };
    for (var a = 0; a < lines.length; a++) urn.left.push(tickets(a));
  }
  var fit = [];
  for (var i = 0; i < lines.length; i++) {
    if (evalContentConditions_(lines[i].conditions, scopes)) fit.push(i);
  }
  if (!fit.length) return null;
  var total = 0, f;
  for (f = 0; f < fit.length; f++) total += urn.left[fit[f]];
  var refilled = false;
  if (total === 0) {
    for (f = 0; f < fit.length; f++) { urn.left[fit[f]] = tickets(fit[f]); total += urn.left[fit[f]]; }
    urn.refills++;
    refilled = true;
  }
  var roll = Math.floor(rng() * total), pick = fit[fit.length - 1];
  for (f = 0; f < fit.length; f++) {
    roll -= urn.left[fit[f]];
    if (roll < 0) { pick = fit[f]; break; }
  }
  urn.left[pick]--;
  urn.draws++;
  if (refilled) urn.forced++;
  var text = lines[pick].text;
  if (!urn.seen[text]) { urn.seen[text] = true; urn.distinct++; }
  return text;
}

/**
 * Property money at the ticket scale: { paid, borrowed } or null (no income, GAME clock, no money columns,
 * or an unreadable NetWorth). cityRevenueConfig_ throws on a missing World_Config key — the caller catches.
 */
function crimeVictimMoney_(ctx, row, cols) {
  if (cols.iIncome < 0 || cols.iNW < 0) return null;
  if (cols.iClock >= 0 && String(row[cols.iClock] || '').trim().toUpperCase() === 'GAME') return null;
  var amount = cityFine_(Number(row[cols.iIncome]) || 0, 'ticket', cityRevenueConfig_(ctx));
  if (!(amount > 0)) return null;
  return cityChargeNetWorth_(row, cols.iNW, cols.iDebt, amount);
}

function runCrimeVictimPass_(ctx) {
  var S = ctx && ctx.summary;
  if (!S) throw new Error('crimeVictim: ctx.summary missing');
  delete S.crimeVictims;
  delete S.crimeVictimResult;
  delete S.crimeVictimDraws;
  if (typeof ctx.rngFor !== 'function') throw new Error('crimeVictim: ctx.rngFor missing — no seeded stream for the victim draw');
  if (!ctx.ledger || !ctx.ledger.headers || !ctx.ledger.rows) throw new Error('crimeVictim: ctx.ledger missing');
  var demand = S.careJusticeDemand;
  if (!demand || !demand.hoods) throw new Error('crimeVictim: S.careJusticeDemand.hoods missing');
  var crime = S.crimeMetrics && S.crimeMetrics.byNeighborhood;
  if (!crime) throw new Error('crimeVictim: S.crimeMetrics.byNeighborhood missing');
  var cycle = S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || ctx.cycle || S.cycle || 0;
  var dial = demand.exposureDial;
  if (typeof dial !== 'number' || !isFinite(dial) || dial < 0) {
    throw new Error('crimeVictim: careJusticeExposureDial must be finite and >= 0');
  }
  var hoods = Object.keys(demand.hoods).sort();

  // Every hood's inputs are read before any draw or write: a bad one throws with nothing written.
  var plan = [];
  for (var h = 0; h < hoods.length; h++) {
    var hood = hoods[h];
    var share = demand.hoods[hood].trackedShare;
    if (typeof share !== 'number' || !isFinite(share) || share < 0) {
      throw new Error('crimeVictim: ' + hood + ' trackedShare must be finite and >= 0');
    }
    var p = share * dial;
    if (!isFinite(p) || p > 1) throw new Error('crimeVictim: ' + hood + ' victim probability > 1');
    var m = crime[hood];
    if (!m || !m.kinds) throw new Error('crimeVictim: ' + hood + ' has no crime kinds this Cycle (S.crimeMetrics.byNeighborhood.kinds)');
    var counts = {};
    for (var kk = 0; kk < CRIME_VICTIM_KINDS.length; kk++) {
      var kindName = CRIME_VICTIM_KINDS[kk];
      var n = m.kinds[kindName];
      if (typeof n !== 'number' || !isFinite(n) || n < 0 || n !== Math.floor(n) || n > 9007199254740991) {
        throw new Error('crimeVictim: ' + hood + ' ' + kindName + ' incidents must be a non-negative safe integer');
      }
      counts[kindName] = n;
    }
    plan.push({ hood: hood, p: p, counts: counts });
  }

  // The words. A kind with no line draws nobody.
  var linesByKind = {}, unworded = [];
  for (var w = 0; w < CRIME_VICTIM_KINDS.length; w++) {
    linesByKind[CRIME_VICTIM_KINDS[w]] = crimeVictimPoolLines_(S, CRIME_VICTIM_KINDS[w]);
    if (!linesByKind[CRIME_VICTIM_KINDS[w]].length) unworded.push(CRIME_VICTIM_KINDS[w]);
  }

  var header = ctx.ledger.headers, rows = ctx.ledger.rows;
  var idx = function(name) { return header.indexOf(name); };
  var iOccupation = idx('Occupation');
  if (iOccupation < 0) iOccupation = idx('RoleType');
  var cols = {
    iPop: idx('POPID'), iFirst: idx('First'), iLast: idx('Last'), iStatus: idx('Status'), iBirth: idx('BirthYear'),
    iClock: idx('ClockMode'), iTier: idx('Tier'), iOccupation: iOccupation, iTierRole: idx('TierRole'),
    iStage: idx('CareerStage'), iMarital: idx('MaritalStatus'), iKids: idx('NumChildren'), iWealth: idx('WealthLevel'),
    iEmployer: idx('EmployerBizId'), iIncome: idx('Income'), iNW: idx('NetWorth'), iDebt: idx('DebtLevel'),
    iLife: idx('LifeHistory'), iLastU: idx('LastUpdated')
  };
  if (cols.iLife < 0) throw new Error('crimeVictim: Simulation_Ledger.LifeHistory missing');
  var simYear = simYearOf_(ctx, cycle);

  // This week's offenders: a committed Transgression that was counted as a crime (runConductEngine_ crimeKind).
  var offenders = {};
  var conduct = S.conductEvents || [];
  for (var c = 0; c < conduct.length; c++) {
    var ev = conduct[c];
    if (ev && ev.crimeKind && ev.popId) offenders[String(ev.popId).trim()] = true;
  }

  var residents = null, eligibleByHood = {};
  var eligibleIn = function(hoodName) {
    if (eligibleByHood[hoodName]) return eligibleByHood[hoodName];
    if (!residents) residents = careJusticeResidentIndex_(ctx);
    var list = [], base = residents[hoodName] || [];
    for (var b = 0; b < base.length; b++) {
      var r0 = rows[base[b]];
      var st = cols.iStatus >= 0 ? String(r0[cols.iStatus] || '').trim().toLowerCase() : '';
      if (CARE_VISIT_CARE_STATES.indexOf(st) >= 0) continue;
      var by = cols.iBirth >= 0 ? (Number(r0[cols.iBirth]) || 0) : 0;
      if (by > 0 && (simYear - by) < 18) continue;
      if (offenders[String(r0[cols.iPop] || '').trim()]) continue;
      list.push(base[b]);
    }
    eligibleByHood[hoodName] = list;
    return list;
  };

  var victims = [], seen = {}, dropped = [], names = [];
  var incidents = { property: 0, violent: 0, disorder: 0 };
  var expected = { property: 0, violent: 0, disorder: 0 };
  var drawn = { property: 0, violent: 0, disorder: 0 };
  var named = { property: 0, violent: 0, disorder: 0 };
  var byHood = {};
  var moneyCfgError = false;

  for (var pi = 0; pi < plan.length; pi++) {
    var hp = plan[pi];
    var hoodTally = byHood[hp.hood] = { incidents: {}, drawn: {}, named: {} };
    for (var ki = 0; ki < CRIME_VICTIM_KINDS.length; ki++) {
      var kind = CRIME_VICTIM_KINDS[ki];
      var count = hp.counts[kind];
      incidents[kind] += count;
      expected[kind] += count * hp.p;
      hoodTally.incidents[kind] = count;
      hoodTally.drawn[kind] = 0;
      hoodTally.named[kind] = 0;
      if (!linesByKind[kind].length) continue;
      var rng = ctx.rngFor('crime-victim:C' + cycle + ':' + hp.hood + ':' + kind);
      var k = chaosBinomial_(rng, count, hp.p, 'crime_victim', hp.hood);
      drawn[kind] += k;
      hoodTally.drawn[kind] = k;
      for (var hit = 0; hit < k; hit++) {
        var pool = eligibleIn(hp.hood), candidates = [];
        for (var q = 0; q < pool.length; q++) {
          if (!seen[String(rows[pool[q]][cols.iPop] || '').trim()]) candidates.push(pool[q]);
        }
        if (!candidates.length) { dropped.push(hp.hood + ':' + kind + ':no-eligible-resident'); continue; }
        var ri = pickFromArrayChaos_(rng, candidates);
        var row = rows[ri];
        var popId = String(row[cols.iPop] || '').trim();
        var scopes = crimeVictimScopes_(row, cols, simYear, hp.hood);
        var text = crimeVictimLine_(rng, S, kind, linesByKind[kind], scopes);
        if (text === null) { dropped.push(hp.hood + ':' + kind + ':' + popId + ':no-line-fits'); continue; }

        var tag = CRIME_VICTIM_TAG[kind];
        var stamp = inWorldStamp_(ctx);
        var existing = row[cols.iLife] ? row[cols.iLife].toString() : '';
        var line = stamp + ' — [' + tag + '] ' + text;
        row[cols.iLife] = existing ? existing + '\n' + line : line;
        var name = ((cols.iFirst >= 0 ? row[cols.iFirst] : '') + ' ' + (cols.iLast >= 0 ? row[cols.iLast] : '')).toString().trim();
        var money = null;
        if (kind === 'property') {
          try {
            money = crimeVictimMoney_(ctx, row, cols);
          } catch (moneyErr) {
            money = null;
            moneyCfgError = true;
            if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase5-CrimeVictimMoney', moneyErr);
            else Logger.log(moneyErr.message);
          }
          if (money) {
            row[cols.iLife] = row[cols.iLife] + '\n' + stamp + ' — [Money] replacing what was taken cost $' + money.paid +
              (money.borrowed ? ' — borrowed to cover it' : '');
          }
        }
        if (kind === 'violent') {
          S.storyHooks = S.storyHooks || [];
          S.storyHooks.push({
            hookType: 'CITIZEN_CRIME_VICTIM',
            domain: 'SAFETY',
            severity: 5,
            description: name + ' — ' + text,
            cycleGenerated: cycle,
            popid: popId,
            neighborhood: hp.hood,
            tag: tag
          });
          S.careVisitSources = S.careVisitSources || [];
          S.careVisitSources.push({ popId: popId, name: name, hood: hp.hood, source: CRIME_VICTIM_CARE_SOURCE });
        }
        if (cols.iLastU >= 0) row[cols.iLastU] = stamp;
        rows[ri] = row;
        ctx.ledger.dirty = true;
        queueAppendIntent_(ctx, 'LifeHistory_Log',
          [stamp, popId, name, tag + '|crime_victim|' + kind, text, hp.hood, cycle],
          'crime victim', 'citizens');
        seen[popId] = true;
        named[kind]++;
        hoodTally.named[kind]++;
        names.push(hp.hood + ':' + popId + ':' + kind);
        victims.push({ popId: popId, name: name, hood: hp.hood, kind: kind, tag: tag, text: text,
          paid: money ? money.paid : 0, borrowed: money ? !!money.borrowed : false });
      }
    }
  }

  var total = named.property + named.violent + named.disorder;
  S.crimeVictims = victims;
  S.crimeVictimResult = { status: 'ok', cycle: cycle, dial: dial, incidents: incidents, expected: expected,
    drawn: drawn, named: named, total: total, byHood: byHood, dropped: dropped, unworded: unworded, moneyConfigError: moneyCfgError };
  var r2 = function(x) { return Math.round(x * 10000) / 10000; };
  Logger.log('crimeVictims C' + cycle + ' dial=' + dial +
    ' incidents=p' + incidents.property + '/v' + incidents.violent + '/d' + incidents.disorder +
    ' expected=p' + r2(expected.property) + '/v' + r2(expected.violent) + '/d' + r2(expected.disorder) +
    ' named=' + total + ' dropped=' + dropped.length + (dropped.length ? ' (' + dropped.join(', ') + ')' : '') +
    (unworded.length ? ' unworded=' + unworded.join(',') : '') + ' [' + names.join(' ') + ']');
  return S.crimeVictimResult;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CRIME_VICTIM_KINDS: CRIME_VICTIM_KINDS,
    CRIME_VICTIM_TAG: CRIME_VICTIM_TAG,
    crimeVictimPoolLines_: crimeVictimPoolLines_,
    crimeVictimScopes_: crimeVictimScopes_,
    crimeVictimLine_: crimeVictimLine_,
    crimeVictimMoney_: crimeVictimMoney_,
    runCrimeVictimPass_: runCrimeVictimPass_
  };
}
