/**
 * ============================================================================
 * loadNeighborhoodState_ v1 (engine.33 Task 5 — inbound half of the loop)
 * ============================================================================
 *
 * Reads Neighborhood_Map (written by phase08 v3NeighborhoodWriter LAST cycle,
 * pulse-folded since engine.33 T4) into S.neighborhoodState so phase04/05
 * generators can flavor citizen events with their hood's current condition.
 * One-cycle lag by design: citizens react to the neighborhood the city
 * recorded, the way a resident reads yesterday's street.
 *
 * S.neighborhoodState[hood] = {
 *   sentiment, crimeIndex, retailVitality, eventAttractiveness,   // fast cols (citizen-movable)
 *   trajectory, trajectoryMomentum, housingPressure, medianRent,  // slow cols (engine-owned, S315 trajectory block)
 *   migrationFlow,
 *   noiseIndex, medianIncome,                                     // engine.133 structural layers
 *   nightlifeProfile,                                             // engine.205 slice D (bars fill)
 *   incomeTier, boomExposure, boomIndex, employerCharacter,
 *   wealthMin, wealthMax                                          // engine.135 B1 authored hood profile
 * }
 *
 * Read-only — no sheet writes, no intents. ES5-safe.
 * Plan: docs/archive/plans/2026-06-10-engine33-neighborhood-citizen-loop.md Task 5.
 * ============================================================================
 */

/**
 * engine.160 (S414) — the one hood rent rule. A hood's median rent is
 * World_Config hoodRentShare × its Neighborhood_Map MedianIncome ÷ 12. Every
 * lease (estimateRent_), every house price (homeMarketRent_) and the rendered
 * MedianRent column (neighborhoodTrajectoryEngine) come through here; nothing
 * else in the engine may price a hood. No income on the row → null (the
 * consumer fails loud, ADR-0016). No share on World_Config → throw: the
 * Phase-1 self-arm (ensureEngine160Config_) seeds it, so its absence means the
 * contract did not run.
 */
function hoodRentFromIncome_(ctx, medianIncome, hoodShare) {
  var share = ctx && ctx.config ? Number(ctx.config.hoodRentShare) : NaN;
  if (!(share > 0)) {
    throw new Error('hoodRentFromIncome_: World_Config hoodRentShare missing or ≤ 0 — the engine.160 self-arm did not run (ADR-0015).');
  }
  // engine.171 (2026-09-07, builder 'go'): a hood may carry its own share on
  // Neighborhood_Map.RentShare — the passed-over villages cheap (0.24), the
  // dense working cores held (0.28), everyone else the World_Config default.
  // One dial made rent the hood-income table's shadow: it could never outrun
  // wages anywhere, and the thin hoods had no reason to be the relief valve.
  var hs = Number(hoodShare);
  if (hs > 0 && hs < 1) share = hs;
  var inc = Number(medianIncome);
  if (!(inc > 0)) return null;
  return Math.round(share * inc / 12);
}

function loadNeighborhoodState_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  S.neighborhoodState = {};

  // infrastructure.22: a missing tab, an empty tab and a missing Neighborhood column were silent returns — every
  // hood opened the Cycle with no state and nothing said why. The tab and column exist live (22 hood rows), so
  // none of these fires today. Missing tab / column now throw by name (safePhaseCall_ logs; S.neighborhoodState
  // stays {} exactly as the return left it); the empty tab keeps its return and logs.
  var sheet = requireTab_(ctx.ss, 'Neighborhood_Map');

  var values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    var emptyMap = new Error('Neighborhood_Map has no hood rows — every hood opens the Cycle with no carried state');
    if (typeof logEngineError_ === 'function') logEngineError_(ctx, 'Phase2-NeighborhoodState', emptyMap);
    else Logger.log(emptyMap.message);
    return;
  }

  var header = values[0];
  function idx(n) { return header.indexOf(n); }

  var iCycle = idx('Cycle');
  var iHood = idx('Neighborhood');
  var iCrime = idx('CrimeIndex');
  var iRetail = idx('RetailVitality');
  var iAttract = idx('EventAttractiveness');
  var iSent = idx('Sentiment');
  var iTraj = idx('NeighborhoodTrajectory');
  var iMom = idx('TrajectoryMomentum');
  var iPress = idx('HousingPressure');
  var iFlow = idx('MigrationFlow');
  // engine.133 D3 — the two full-coverage structural layers the hood illness
  // envelope weights from (22/22 populated live at C104): density proxy + income.
  var iNoise = idx('NoiseIndex');
  var iIncome = idx('MedianIncome');
  var iShare = idx('RentShare'); // engine.171: per-hood share, blank = World_Config hoodRentShare
  var iNight = idx('NightlifeProfile'); // engine.205 slice D: which hoods' bars fill on an away week
  // engine.135 B1 — the authored hood economic profile (INSTITUTIONS
  // §Neighborhoods rendered as Neighborhood_Map columns, ADR-0016: the sheet is
  // the truth, code reads it). Employment envelope, pay bands, business fill
  // and placement all key off these six; a blank reads null, never a default.
  var iTier = idx('IncomeTier');
  var iBoom = idx('BoomExposure');
  var iBoomIdx = idx('BoomIndex');
  var iEmpChar = idx('EmployerCharacter');
  var iWMin = idx('WealthMin');
  var iWMax = idx('WealthMax');

  if (iHood < 0) throw new Error('loadNeighborhoodState_: Neighborhood_Map has no Neighborhood column — no hood state loaded');

  // Writer is replace-pattern (one live row per hood), but filter to the max
  // Cycle value anyway — cheap insurance if the write pattern ever changes.
  var rows = values.slice(1);
  var maxCycle = null;
  if (iCycle >= 0) {
    for (var m = 0; m < rows.length; m++) {
      var c = Number(rows[m][iCycle]);
      if (!isNaN(c) && (maxCycle === null || c > maxCycle)) maxCycle = c;
    }
  }

  function num(row, i) {
    if (i < 0) return null;
    var raw = row[i];
    // engine.356 gap (builder 2026-11-21): a blank cell is missing, not 0 — Number('') === 0 made every
    // blank read as a real zero (the file's own contract above: "a blank reads null, never a default").
    if (raw === '' || raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) return null;
    var v = Number(raw);
    return isNaN(v) ? null : v;
  }

  var loaded = 0;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var hood = (row[iHood] || '').toString().trim();
    if (!hood) continue;
    if (maxCycle !== null && Number(row[iCycle]) !== maxCycle) continue;

    S.neighborhoodState[hood] = {
      sentiment: num(row, iSent),
      crimeIndex: num(row, iCrime),
      retailVitality: num(row, iRetail),
      eventAttractiveness: num(row, iAttract),
      trajectory: iTraj >= 0 ? (row[iTraj] || '').toString().trim() : '',
      trajectoryMomentum: num(row, iMom),
      housingPressure: num(row, iPress),
      medianRent: hoodRentFromIncome_(ctx, num(row, iIncome), iShare >= 0 ? num(row, iShare) : null), // engine.160: the rule, never the stored cell (the column is a rendering of this); engine.171: the hood's own share when it has one
      rentShare: iShare >= 0 ? num(row, iShare) : null, // engine.171
      migrationFlow: num(row, iFlow),
      noiseIndex: num(row, iNoise),      // engine.133
      nightlifeProfile: num(row, iNight), // engine.205 slice D
      medianIncome: num(row, iIncome),   // engine.133
      incomeTier: num(row, iTier),                                            // engine.135 B1 (1 pressured … 6 elite)
      boomExposure: iBoom >= 0 ? (row[iBoom] || '').toString().trim() : '',   // engine.135 B1 (canon label)
      boomIndex: num(row, iBoomIdx),                                          // engine.135 B1 (−1 … +1)
      employerCharacter: iEmpChar >= 0 ? (row[iEmpChar] || '').toString().trim() : '', // engine.135 B1
      wealthMin: num(row, iWMin),                                             // engine.135 B1 (WealthLevel admission band)
      wealthMax: num(row, iWMax)                                              // engine.135 B1
    };
    loaded++;
  }

  S.neighborhoodStateCount = loaded;
}

/**
 * engine.135 F (S399, builder point 9): does this neighborhood admit this
 * money? A citizen moves INTO a hood only if their WealthLevel sits inside
 * the hood's [WealthMin, WealthMax] admission band (B1 profile, INSTITUTIONS
 * canon: Lake Merritt 8+, Temescal 2–5 …). No band on the hood → admits
 * anyone. WealthLevel 0/blank = unpriced (a new arrival, not poverty) → not
 * gated. Residents already inside a hood are never evicted by this.
 */
function hoodAdmits_(hoodState, wealthLevel) {
  if (!hoodState) return true;
  var lo = Number(hoodState.wealthMin) || 0, hi = Number(hoodState.wealthMax) || 0;
  if (lo <= 0 && hi <= 0) return true;
  var wl = Number(wealthLevel) || 0;
  if (wl <= 0) return true;
  if (lo > 0 && wl < lo) return false;
  if (hi > 0 && wl > hi) return false;
  return true;
}
