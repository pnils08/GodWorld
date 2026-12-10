/**
 * citizenScandal.js — engine.391 D3 (docs/plans/2026-12-09-who-the-night-sees.md)
 *
 * Builder 2026-12-09: "I think scandal can hit anyone but it should be weighted by dials not just random" ·
 * "We can keep the pillars out" · facts: "A lapse in their own week" + "Bad press" + "Fine, court or casino loss" ·
 * effect: "Also a set dial hit" · rate: "Let make it 2-3 a month" · lines: grok's 24, "Approve all 24 + load" ·
 * a serious charge that already raised CITIZEN_TRANSGRESSION keeps its own lead: "Both leads" · no weekly limit: "Drop the
 * cap" · "Adults only (18+)".
 *
 * Phase7-Scandal, after Phase7-Famous and before Phase7-FameFlush, at both entry points. Reads the facts Phase 4/5
 * recorded on S.scandalFacts (noteScandalFact_ at each writer) and this Cycle's graded `*-Integrity-Down-*` lines in
 * the citizen's LifeHistory cell. Writes nothing to a sheet: a ctx.ledger cell line, a LifeHistory_Log append
 * intent, a story hook, and the scandal term on the fame accumulator. The office roll
 * (updateCivicApprovalRatings.js) is a separate thing and is untouched.
 */

// The three fact kinds and the weight key each reads. The heaviest fact a citizen has this Cycle carries the roll.
var SCANDAL_FACT_KEYS_ = { lapse: 'scandalWeightLapse', setback: 'scandalWeightSetback', badpress: 'scandalWeightBadPress' };

// The hardcoded fallback per kind (the first of grok's eight, docs/for-claude-review/2026-12-09-grok-e391-scandal-lines.md
// §3): an empty or unloaded scandal.<kind>.down pool still speaks in the same voice (the ECL urn's contract).
var SCANDAL_FALLBACK_LINES_ = {
  lapse: 'found out one person already knew, and had not heard it from them',
  setback: 'let the subject sit and answered shorter than usual',
  badpress: 'heard the Tribune piece come up and let the sentence finish without them'
};

var SCANDAL_EXEMPT_SHAPE_ = /^POP-\d+(\s*,\s*POP-\d+)*$/;

// Phase 4/5 writers: one fact on the citizen's record this Cycle that a scandal can rest on. kind = lapse | setback |
// badpress; text = the fact's own words (the lead carries them). Order-free; several facts per citizen are kept.
function noteScandalFact_(S, popId, kind, text) {
  if (!S) return;
  var pop = String(popId || '').trim().toUpperCase();
  if (!pop || !SCANDAL_FACT_KEYS_.hasOwnProperty(kind)) return;
  S.scandalFacts = S.scandalFacts || {};
  (S.scandalFacts[pop] = S.scandalFacts[pop] || []).push({ kind: kind, text: String(text || '').trim() });
}

// The dial multiplier on the signed position (−2..+2), the office roll's straight line
// (updateCivicApprovalRatings.js, engine.178): low at −2, 1 at 0, high at +2.
function scandalDialMult_(pos, low, high) {
  if (pos === null || pos === undefined || !isFinite(Number(pos))) return 1;
  var p = Math.max(-2, Math.min(2, Number(pos)));
  return p < 0 ? 1 + (low - 1) * (-p / 2) : 1 + (high - 1) * (p / 2);
}

// This Cycle's lapse lines in one LifeHistory cell: a graded `<Kind>-Integrity-Down-<S|M|L>` tag on a line stamped
// this Cycle (pressureAbsCycle_, the pressure code's stamp reader).
function scandalLapseLines_(cell, thisCycle) {
  var out = [];
  var lines = String(cell || '').split('\n');
  for (var i = lines.length - 1; i >= 0; i--) {
    var c = pressureAbsCycle_(lines[i]);
    if (c === null) continue;
    if (c < thisCycle) break;   // cells append in time order; older lines end the scan
    if (c !== thisCycle) continue;
    var m = /\[([^\]]*-Integrity-Down-[SML])(\|[^\]]*)?\]\s*(.*)$/.exec(lines[i]);
    if (m) out.push({ kind: 'lapse', text: m[3] });
  }
  return out;
}

function rollCitizenScandals_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  S.citizenScandals = [];
  var base = engine391Num_(ctx, 'scandalBaseChance', 0, 1);
  if (!(base > 0)) return S.citizenScandals;          // off: no rng draw, the Cycle's random stream is untouched

  var weights = {};
  for (var k in SCANDAL_FACT_KEYS_) if (SCANDAL_FACT_KEYS_.hasOwnProperty(k)) weights[k] = engine391Num_(ctx, SCANDAL_FACT_KEYS_[k], 0, 20);
  var intLow = engine391Num_(ctx, 'scandalIntegrityLow', 1, 10), intHigh = engine391Num_(ctx, 'scandalIntegrityHigh', 0, 1);
  var outLow = engine391Num_(ctx, 'scandalOutaboutLow', 0, 1), outHigh = engine391Num_(ctx, 'scandalOutaboutHigh', 1, 10);
  var band = engine391Str_(ctx, 'scandalComposureBand', /^[SML]$/);
  var fameHit = engine391Num_(ctx, 'scandalFameHit', -10, 0);
  var severity = engine391Num_(ctx, 'scandalHookSeverity', 1, 10);
  var exemptRaw = engine391Str_(ctx, 'scandalExemptPops', SCANDAL_EXEMPT_SHAPE_);
  var exempt = {};
  exemptRaw.split(',').forEach(function (p) { exempt[p.trim().toUpperCase()] = true; });

  var L = ctx.ledger;
  if (!L || !L.headers || !L.rows) throw new Error('engine.391 scandal: ctx.ledger not loaded');
  var h = L.headers;
  var iPop = h.indexOf('POPID'), iSt = h.indexOf('Status'), iLife = h.indexOf('LifeHistory'), iDs = h.indexOf('DialState'),
      iF = h.indexOf('First'), iLa = h.indexOf('Last'), iNh = h.indexOf('Neighborhood'), iBirth = h.indexOf('BirthYear');
  if (iPop < 0 || iSt < 0 || iLife < 0) throw new Error('engine.391 scandal: ledger lacks POPID / Status / LifeHistory');

  var stamp = inWorldStamp_(ctx);
  var thisCycle = pressureAbsCycle_(stamp + ' —');
  if (thisCycle === null) throw new Error('engine.391 scandal: in-world stamp "' + stamp + '" does not read as a Cycle');
  var cycle = S.cycleId || (ctx.config && ctx.config.cycleCount) || 0;
  var year = (iBirth >= 0 && typeof simYearOf_ === 'function') ? simYearOf_(ctx, cycle) : null;
  var facts = S.scandalFacts || {};
  var rng = safeRand_(ctx);
  var draws = {};
  var eligible = 0, rolled = 0;

  for (var r = 0; r < L.rows.length; r++) {
    var row = L.rows[r];
    var pop = String(row[iPop] || '').trim().toUpperCase();
    if (!pop || exempt[pop]) continue;
    // "anyone": a living citizen in the city — Active or Retired (the night's sighting buckets admit the same pair)
    if (!/^(active|retired)$/i.test(String(row[iSt] || '').trim())) continue;
    // builder 2026-12-09, "Adults only (18+)": the fines' own test (a BirthYear on the row and under 18 → skipped)
    var by = iBirth >= 0 ? Number(row[iBirth]) || 0 : 0;
    if (year && by > 0 && (year - by) < 18) continue;
    var mine = (facts[pop] || []).concat(scandalLapseLines_(row[iLife], thisCycle));
    if (!mine.length) continue;
    eligible++;
    var fact = mine[0];
    for (var f = 1; f < mine.length; f++) if (weights[mine[f].kind] > weights[fact.kind]) fact = mine[f];

    var bands = (iDs >= 0 && typeof getCitizenDialBands_ === 'function') ? getCitizenDialBands_(ctx, pop, row[iDs]) : null;
    var pos = bands && bands.pos ? bands.pos : {};
    var chance = Math.min(1, base * weights[fact.kind] *
      scandalDialMult_(pos.integrity, intLow, intHigh) * scandalDialMult_(pos.outabout, outLow, outHigh));
    if (!(chance > 0)) continue;
    rolled++;
    if (rng() >= chance) continue;

    var text = eclUrnPick_(rng, S, 'scandal.' + fact.kind, 'down', '', draws,
      [SCANDAL_FALLBACK_LINES_[fact.kind]], 'hardcoded.scandal.' + fact.kind);
    var tag = 'Scandal-Composure-Down-' + band;
    var name = ((iF >= 0 ? String(row[iF] || '') : '') + ' ' + (iLa >= 0 ? String(row[iLa] || '') : '')).trim();
    var hood = iNh >= 0 ? String(row[iNh] || '') : '';
    var line = stamp + ' — [' + tag + '] ' + text;
    row[iLife] = row[iLife] ? row[iLife] + '\n' + line : line;
    L.dirty = true;
    queueAppendIntent_(ctx, 'LifeHistory_Log', [ctx.now, pop, name, tag, text, hood, cycle, '', ''], 'engine.391 scandal line', 'citizens', 60);
    S.storyHooks = S.storyHooks || [];
    S.storyHooks.push({
      hookType: 'CITIZEN_SCANDAL',
      domain: 'COMMUNITY',
      severity: severity,
      description: name + ' — ' + text + ' (on the record this week: ' + fact.text + ')',
      cycleGenerated: cycle,
      popid: pop,
      neighborhood: hood,
      factKind: fact.kind,
      fact: fact.text,
      line: text
    });
    var fameMoved = culturalFameAddScandal_(ctx, pop, fameHit);
    S.citizenScandals.push({ pop: pop, fact: fact.kind, chance: Math.round(chance * 10000) / 10000, fame: fameMoved });
  }
  S.citizenScandalRoll = { eligible: eligible, rolled: rolled, hits: S.citizenScandals.length,
    draws: typeof eclUrnStats_ === 'function' ? eclUrnStats_(draws) : null };
  Logger.log('rollCitizenScandals_: ' + JSON.stringify(S.citizenScandalRoll) + ' ' + JSON.stringify(S.citizenScandals));
  return S.citizenScandals;
}
