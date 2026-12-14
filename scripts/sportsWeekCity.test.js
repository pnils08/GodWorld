#!/usr/bin/env node
'use strict';

/**
 * engine.204/205 slice B — the city-scale consumers read the week, not the phase word.
 * Ripple: one SPORTS_WEEK per franchise-week sized by the signed result (home week at the
 * venue, away week city-wide; |signed| < .15 none; no CHAMPIONSHIP_BOOM / PLAYOFF_SPENDING).
 * Population: emp/migration on intensity, economy label on band + signed (a bad high week
 * steps it down). Shock monitor: no simMonth read; thresholds from the band.
 * Every number below is a fixture. Run: node scripts/sportsWeekCity.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const load = (sb, rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

// ── the week objects, built by the real slice A code ─────────────────────────
const wsb = { Logger: { log: () => {} } };
vm.createContext(wsb);
load(wsb, 'utilities/sportsWeekRecord.js');
load(wsb, 'phase02-world-state/applySportsSeason.js');
function weekOf(cells, cycle) {
  const weeks = {};
  for (const f of Object.keys(cells)) {
    const [cell, lens] = cells[f];
    weeks[f] = wsb.buildSportsWeek_(f, wsb.parseSportsWeekRecord_(cell), lens, {}, cycle);
  }
  const city = wsb.deriveSportsIntensity_(weeks, {}, {}, {}, cycle);
  return JSON.parse(JSON.stringify({ sportsWeek: weeks, sportsCity: city }));
}

// ── ripple ───────────────────────────────────────────────────────────────────
const HOODS = ['Jack London', 'Downtown', 'West Oakland', 'Fruitvale', 'Chinatown', 'Rockridge'];
function ripples(sportsSeason, week) {
  const sb = { Logger: { log: () => {} }, Math, Object, Array, Number, String, JSON, Date, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: () => () => 0.5, recordRipple_: () => true, hoodNamesWithScene_: () => [], queueCellIntent_: () => {}, queueAppendIntent_: () => {}, PropertiesService: null };
  vm.createContext(sb);
  load(sb, 'phase01-config/advanceSimulationCalendar.js');
  load(sb, 'phase06-analysis/economicRippleEngine.js');
  const ns = {}; HOODS.forEach(h => { ns[h] = { employerCharacter: 'retail', boomIndex: 0 }; });
  const ctx = { config: { cycleCount: 110, rngSeed: 3, econMoodInertia: 1 }, ss: { getSheetByName: () => null }, writeIntents: [],
    summary: Object.assign({ cycleId: 110, season: 'Fall', simMonth: 10, month: 10, holiday: 'none', sportsSeason,
      sportsZones: ['Jack London', 'Downtown'], neighborhoodState: ns, economicRipples: [], economicMood: 50,
      worldEvents: [], weatherEvents: [], weather: { type: 'clear', impact: 1 } }, week) };
  sb.runEconomicRippleEngine_(ctx);
  return ctx.summary;
}
const sportsRipples = S => S.economicRipples.filter(r => /SPORTS_WEEK|CHAMPIONSHIP_BOOM|PLAYOFF_SPENDING/.test(r.type));

console.log('1. ripple — one per franchise-week, signed');
{
  const S = ripples('championship', weekOf({ "A's": ['A:W A:W', 'championship'] }, 110));
  const r = sportsRipples(S);
  check('C110 shape: one SPORTS_WEEK, positive, under 15, city-wide (two away games)',
    r.length === 1 && r[0].type === 'SPORTS_WEEK' && r[0].impact > 0 && r[0].impact < 15 && r[0].neighborhoods.join() === 'all',
    JSON.stringify(r.map(x => [x.type, x.impact, x.neighborhoods])));
  const lost = sportsRipples(ripples('playoffs', weekOf({ "A's": ['H:L H:L H:L', 'playoffs'] }, 110)));
  check('a home losing playoff week: one negative ripple at the venue',
    lost.length === 1 && lost[0].impact < 0 && lost[0].neighborhoods.join() === 'Jack London,Downtown',
    JSON.stringify(lost.map(x => [x.impact, x.neighborhoods])));
  const word = sportsRipples(ripples('championship', {}));
  check('the word alone (no games) files no sports ripple', word.length === 0, JSON.stringify(word));
  const both = sportsRipples(ripples('playoffs', weekOf({ "A's": ['H:W H:W H:W', 'playoffs'], Oaks: ['H:W H:W', 'regular-season'] }, 110)));
  check('two franchises can each file one (ids differ); the Oaks small week files none under .15',
    both.length === 1 && /_AS_110$/.test(both[0].id), JSON.stringify(both.map(x => x.id)));
}

console.log('1b. engine.206 — the game-week ripple names the bars the week moved');
{
  function ripplesWithBars(sportsSeason, week, bars, prior) {
    const rows = [];
    const sb = { Logger: { log: () => {} }, Math, Object, Array, Number, String, JSON, Date, isFinite, isNaN, parseFloat, parseInt,
      safeRand_: () => () => 0.5, recordRipple_: (ctx, e) => { rows.push(e); return true; }, hoodNamesWithScene_: () => [], queueCellIntent_: () => {}, queueAppendIntent_: () => {}, PropertiesService: null };
    vm.createContext(sb);
    load(sb, 'phase01-config/advanceSimulationCalendar.js');
    load(sb, 'phase06-analysis/economicRippleEngine.js');
    const ns = {}; HOODS.forEach(h => { ns[h] = { employerCharacter: 'retail', boomIndex: 0 }; });
    const ctx = { config: { cycleCount: 110, rngSeed: 3, econMoodInertia: 1 }, ss: { getSheetByName: () => null }, writeIntents: [],
      summary: Object.assign({ cycleId: 110, season: 'Fall', simMonth: 10, month: 10, holiday: 'none', sportsSeason,
        sportsZones: ['Jack London', 'Downtown'], neighborhoodState: ns, economicRipples: prior || [], economicMood: 50,
        worldEvents: [], weatherEvents: [], weather: { type: 'clear', impact: 1 }, sportsWeekBars: bars }, week) };
    sb.runEconomicRippleEngine_(ctx);
    return { S: ctx.summary, rows: rows.filter(r => r.causeType === 'economic-event' && /SPORTS_WEEK/.test(r.causeId)) };
  }
  const BARS = { byHood: { 'Jack London': { ids: ['BIZ-01', 'BIZ-02'], pp: 0.6 }, 'Downtown': { ids: ['BIZ-03'], pp: 0.6 }, 'Uptown': { ids: ['BIZ-04'], pp: 0.3 } },
    ids: ['BIZ-01', 'BIZ-02', 'BIZ-03', 'BIZ-04'], pp: 0.53 };
  const home = ripplesWithBars('playoffs', weekOf({ "A's": ['H:W H:W H:W', 'playoffs'] }, 110), BARS);
  const hr = sportsRipples(home.S)[0];
  check('home week: the SPORTS_WEEK ripple carries the venue hoods\' bars (Jack London + Downtown, not Uptown) and its text names them',
    hr && JSON.stringify(hr.bizIds) === '["BIZ-01","BIZ-02","BIZ-03"]' && hr.bizPp === 0.6 &&
    /^A's game-week spending — 3 bar\(s\) and restaurant\(s\) at Jack London \/ Downtown, Growth_Rate \+0\.6pp$/.test(hr.source),
    JSON.stringify([hr && hr.bizIds, hr && hr.source]));
  check('home week: the ledger row is business-scoped with those ids, at the primary venue',
    home.rows.length === 1 && home.rows[0].targetScope === 'business' && JSON.stringify(home.rows[0].targetIds) === '["BIZ-01","BIZ-02","BIZ-03"]' && home.rows[0].neighborhood === 'Jack London',
    JSON.stringify(home.rows));
  const away = ripplesWithBars('championship', weekOf({ "A's": ['A:W A:W', 'championship'] }, 110), BARS);
  const ar = sportsRipples(away.S)[0];
  check('away week: every moved bar (no franchise home) rides the citywide ripple, weighted mean pp',
    ar && JSON.stringify(ar.bizIds) === '["BIZ-01","BIZ-02","BIZ-03","BIZ-04"]' && ar.bizPp === 0.52 && /across the nightlife hoods, Growth_Rate \+0\.52pp/.test(ar.source) && away.rows[0].targetScope === 'business',
    JSON.stringify([ar && ar.bizIds, ar && ar.source]));
  const small = ripplesWithBars('regular-season', weekOf({ Oaks: ['H:W H:W', 'regular-season'] }, 110), BARS);
  check('under .15 (the Oaks\' small week): no ripple, so no bars named — one gate both ways',
    sportsRipples(small.S).length === 0 && small.rows.length === 0, JSON.stringify(small.rows));
  const carried = ripplesWithBars('playoffs', weekOf({ "A's": ['H:W H:W H:W', 'playoffs'] }, 110), null,
    [{ id: 'SPORTS_WEEK_AS_109', type: 'SPORTS_WEEK', impact: 8, sectors: ['food'], neighborhoods: ['Jack London', 'Downtown'], primaryNeighborhood: 'Jack London', startCycle: 109, endCycle: 112, currentStrength: 6, source: "A's game-week spending — 3 bar(s)" }]);
  const carryRow = carried.rows.filter(r => r.effectType === 'carryover')[0];
  check('a carried ripple stays hood-scoped (the bars were named the week it happened)',
    carryRow && carryRow.targetScope === 'neighborhood' && JSON.stringify(carryRow.targetIds) === '["Jack London"]', JSON.stringify(carryRow));
  const none = ripplesWithBars('playoffs', weekOf({ "A's": ['H:W H:W H:W', 'playoffs'] }, 110), undefined);
  const nr = sportsRipples(none.S)[0];
  check('no bars moved (S.sportsWeekBars absent): the ripple files hood-scoped with its plain text, as before',
    nr && nr.bizIds === undefined && none.rows[0].targetScope === 'neighborhood' && nr.source === "A's game-week spending", JSON.stringify([nr && nr.source, none.rows[0]]));
}

// ── population ───────────────────────────────────────────────────────────────
console.log('1c. engine.206 cut 2 — a run at the streak bar carries a week under .15 to the business desk');
{
  // weeks built by the real Phase-2 code, the feed's Streak riding each week, marked at `bar` after the
  // intensity (the run must agree with the week's signed result) — applySportsSeason_'s own order
  function streakWeek(cells, streaks, bar, cycle) {
    const weeks = {};
    for (const f of Object.keys(cells)) {
      const [cell, lens] = cells[f];
      weeks[f] = wsb.buildSportsWeek_(f, wsb.parseSportsWeekRecord_(cell), lens, {}, cycle);
      if (streaks[f]) weeks[f].streak = streaks[f];
    }
    const city = wsb.deriveSportsIntensity_(weeks, {}, {}, {}, cycle);
    wsb.markSportsStreakHeadline_(weeks, bar);
    return JSON.parse(JSON.stringify({ sportsWeek: weeks, sportsCity: city }));
  }
  const OAKS_WIN = { Oaks: ['H:W H:W', 'regular-season'] };
  const w5 = streakWeek(OAKS_WIN, { Oaks: 'W5' }, 5, 110);
  const sig = w5.sportsWeek.Oaks.signed;
  const r5 = sportsRipples(ripples('regular-season', w5));
  check('the Oaks\' small week (0 < signed < .15) on W5 at bar 5: one SPORTS_WEEK, spending, impact the week\'s own 15 × signed, text names the run',
    sig > 0 && sig < 0.15 && r5.length === 1 && r5[0].impact === Math.round(15 * sig) &&
    /^Oaks game-week spending — 5 straight wins$/.test(r5[0].source),
    JSON.stringify([sig, r5.map(x => [x.impact, x.source])]));
  const r4 = sportsRipples(ripples('regular-season', streakWeek(OAKS_WIN, { Oaks: 'W4' }, 5, 110)));
  check('the same week on W4: under the bar, no ripple (an ordinary week stays off the desk)', r4.length === 0, JSON.stringify(r4));
  const noStreak = sportsRipples(ripples('regular-season', streakWeek(OAKS_WIN, {}, 5, 110)));
  check('the same week with no Streak typed: no ripple', noStreak.length === 0, JSON.stringify(noStreak));
  const off = sportsRipples(ripples('regular-season', streakWeek(OAKS_WIN, { Oaks: 'W9' }, null, 110)));
  check('an unusable bar (null): no streak headline, the .15 gate alone', off.length === 0, JSON.stringify(off));
  const zero = JSON.parse(JSON.stringify(w5)); zero.sportsWeek.Oaks.signed = 0; zero.sportsWeek.Oaks.unsigned = 0;
  const rz = sportsRipples(ripples('regular-season', zero));
  check('a W5 week that met expectation exactly (signed 0): the headline files with impact 0 — no invented money; the run names the direction',
    rz.length === 1 && rz[0].impact === 0 && Object.is(rz[0].impact, 0) && rz[0].currentStrength === 0 &&
    /^Oaks game-week spending — 5 straight wins$/.test(rz[0].source), JSON.stringify(rz.map(x => [x.impact, x.source])));
  const lw = streakWeek({ Oaks: ['H:L H:L', 'regular-season'] }, { Oaks: 'l6' }, 5, 110);
  const rl = sportsRipples(ripples('regular-season', lw));
  check('a losing run (typed lower-case l6) on a losing week files a slump at the week\'s own size, text names the losses',
    lw.sportsWeek.Oaks.signed < 0 && rl.length === 1 && rl[0].impact === (Math.round(15 * lw.sportsWeek.Oaks.signed) || 0) && rl[0].impact <= 0 &&
    /^Oaks game-week slump — 6 straight losses$/.test(rl[0].source), JSON.stringify([lw.sportsWeek.Oaks.signed, rl.map(x => [x.impact, x.source])]));
  const against = streakWeek({ Oaks: ['H:L H:L', 'regular-season'] }, { Oaks: 'W5' }, 5, 110);
  check('a run against the week\'s result (W5 typed on a losing week) is not marked and files nothing — never "spending" on falling bars',
    against.sportsWeek.Oaks.signed < 0 && against.sportsWeek.Oaks.streakHeadline === false &&
    sportsRipples(ripples('regular-season', against)).length === 0, JSON.stringify(against.sportsWeek.Oaks));
  const big = streakWeek({ "A's": ['H:W H:W H:W', 'playoffs'] }, { "A's": 'W7' }, 5, 110);
  const plain = streakWeek({ "A's": ['H:W H:W H:W', 'playoffs'] }, {}, 5, 110);
  const rb = sportsRipples(ripples('playoffs', big)), rp = sportsRipples(ripples('playoffs', plain));
  check('a week at/above .15 is unchanged by its run: the whole ripple object equals the no-Streak one',
    Math.abs(big.sportsWeek["A's"].signed) >= 0.15 && rb.length === 1 && rp.length === 1 && JSON.stringify(rb) === JSON.stringify(rp) &&
    rb[0].impact === Math.round(15 * big.sportsWeek["A's"].signed) && !/straight/.test(rb[0].source),
    JSON.stringify([rb, rp]));
  const nog = streakWeek({ Oaks: ['none', 'regular-season'] }, { Oaks: 'W8' }, 5, 110);
  check('a no-games week on a run is not marked (a run needs a game week)', nog.sportsWeek.Oaks.streakHeadline === false &&
    sportsRipples(ripples('regular-season', nog)).length === 0, JSON.stringify(nog.sportsWeek.Oaks));
}

console.log('1d. engine.206 cut 2 — the feed reader, the bar, the away bars, the Phase-1 self-arm');
{
  const G = (streak, extra) => Object.assign({ teamsUsed: 'Oaks', seasonType: 'early-season', eventType: 'game-result', weekGames: 1, streak }, extra);
  const wk = wsb.deriveSportsWeekFromFeed_([G('W3', { weekRecord: 'A:W A:W A:W' }), G('W4'), G('W5'),
    { teamsUsed: "A's", seasonType: 'off-season', eventType: 'rumor', streak: '' }], {}, 113);
  check('the week carries the run after its last game row (W5, not W3); a franchise with no game run carries no field',
    wk.Oaks.streak === 'W5' && wk["A's"].streak === undefined, JSON.stringify([wk.Oaks.streak, wk["A's"].streak]));
  const stale = wsb.deriveSportsWeekFromFeed_([G('W3', { weekRecord: 'A:W A:W' }), G('W4'),
    { teamsUsed: 'Oaks', seasonType: 'early-season', eventType: 'rumor', streak: 'W9' }], {}, 113);
  check('a later rumor row\'s Streak (W9) never speaks for the week: the last game row\'s W4 stands', stale.Oaks.streak === 'W4', JSON.stringify(stale.Oaks));
  const blank = wsb.deriveSportsWeekFromFeed_([G('W4', { weekRecord: 'A:W A:W' }), G('')], {}, 113);
  check('the last game row typed no Streak: no run (an earlier game row\'s W4 is not the week\'s run)', blank.Oaks.streak === undefined, JSON.stringify(blank.Oaks));
  const errs = [];
  const box = { config: {} };
  wsb.logEngineError_ = (ctx, phase, err) => errs.push(phase + ': ' + err.message);
  const at = v => { box.config = v === undefined ? {} : { sportsStreakHeadline: v }; return wsb.sportsStreakHeadlineConfig_(box); };
  check('bar: absent → 5 (the builder\'s pick); 6 / "4" used', at(undefined) === 5 && at(6) === 6 && at('4') === 4 && errs.length === 0);
  check('bar: 1, 31, 5.5, "", "x", true → null with one Engine_Errors row each (Phase2-SportsFeed)',
    [1, 31, 5.5, '', 'x', true].every(v => at(v) === null) && errs.length === 6 && errs.every(e => /^Phase2-SportsFeed: engine\.206/.test(e)),
    JSON.stringify(errs));
  delete wsb.logEngineError_;
  const CON = new Function(fs.readFileSync(path.join(ROOT, 'phase01-config/engine94SheetContract.js'), 'utf8') +
    '\nreturn { seeds: ENGINE209_CONFIG_SEEDS, inspect: inspectEngine94Config_ };')();
  const HDR = ['Key', 'Value', 'Description'];
  const plan0 = CON.inspect([HDR], CON.seeds);
  const seeded = plan0.additions.filter(a => a[0] === 'sportsStreakHeadline');
  check('Phase-1 self-arm: an absent key is written as sportsStreakHeadline | 5', seeded.length === 1 && seeded[0][1] === 5, JSON.stringify(seeded));
  const withKey = v => [HDR].concat(plan0.additions.filter(a => a[0] !== 'sportsStreakHeadline'), [['sportsStreakHeadline', v, '']]);
  const rejects = v => { try { CON.inspect(withKey(v), CON.seeds); return false; } catch (e) { return /sportsStreakHeadline/.test(e.message); } };
  check('Phase-1 self-arm: a typed 2 / 30 kept; 1, 31, 4.5, "", "five" stop the Cycle (the existing contract)',
    CON.inspect(withKey(2), CON.seeds).normalized.sportsStreakHeadline === 2 && CON.inspect(withKey(30), CON.seeds).normalized.sportsStreakHeadline === 30 &&
    [1, 31, 4.5, '', 'five'].every(rejects));
  // two away franchises: the away bars ride the larger week among those that FILE — a bigger week that
  // stays under .15 with no run no longer takes them from the run-carried one
  const AWAY = { byHood: { Uptown: { ids: ['BIZ-04'], pp: 0.3 } }, ids: ['BIZ-04'], pp: 0.3 };
  const sb2 = { Logger: { log: () => {} }, Math, Object, Array, Number, String, JSON, Date, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: () => () => 0.5, recordRipple_: () => true, hoodNamesWithScene_: () => [], queueCellIntent_: () => {}, queueAppendIntent_: () => {}, PropertiesService: null };
  vm.createContext(sb2);
  load(sb2, 'phase01-config/advanceSimulationCalendar.js');
  load(sb2, 'phase06-analysis/economicRippleEngine.js');
  const two = {};
  two["A's"] = wsb.buildSportsWeek_("A's", wsb.parseSportsWeekRecord_('A:W A:W A:W'), 'regular-season', {}, 110);
  two.Oaks = wsb.buildSportsWeek_('Oaks', wsb.parseSportsWeekRecord_('A:W'), 'regular-season', {}, 110);
  two.Oaks.streak = 'W5';
  wsb.deriveSportsIntensity_(two, {}, {}, {}, 110);
  wsb.markSportsStreakHeadline_(two, 5);
  const tw = JSON.parse(JSON.stringify(two));
  const ns2 = {}; HOODS.concat(['Uptown']).forEach(h => { ns2[h] = { employerCharacter: 'retail', boomIndex: 0 }; });
  const ctx2 = { config: { cycleCount: 110, rngSeed: 3, econMoodInertia: 1 }, ss: { getSheetByName: () => null }, writeIntents: [],
    summary: { cycleId: 110, season: 'Fall', simMonth: 10, month: 10, holiday: 'none', sportsSeason: 'regular-season',
      sportsZones: ['Jack London', 'Downtown'], neighborhoodState: ns2, economicRipples: [], economicMood: 50,
      worldEvents: [], weatherEvents: [], weather: { type: 'clear', impact: 1 }, sportsWeekBars: AWAY, sportsWeek: tw } };
  sb2.runEconomicRippleEngine_(ctx2);
  const ar2 = sportsRipples(ctx2.summary);
  check('two away weeks under .15, the A\'s bigger with no run, the Oaks on W5: the Oaks file and take the away bars',
    Math.abs(tw["A's"].signed) > Math.abs(tw.Oaks.signed) && Math.abs(tw["A's"].signed) < 0.15 &&
    ar2.length === 1 && /OAKS/.test(ar2[0].id) && JSON.stringify(ar2[0].bizIds) === '["BIZ-04"]',
    JSON.stringify([tw["A's"].signed, tw.Oaks.signed, ar2.map(x => [x.id, x.bizIds, x.source])]));
  const P = wsb.parseSportsStreak_;
  check('grammar: W5 / l12 / " W2 " parse; W / 5 / WL3 / W-3 / blank do not',
    JSON.stringify(P('W5')) === '{"dir":"W","n":5}' && JSON.stringify(P('l12')) === '{"dir":"L","n":12}' && P(' W2 ').n === 2 &&
    ['W', '5', 'WL3', 'W-3', '', null].every(v => P(v) === null));
}

console.log('2. economy label — one label, one owner (engine.281 (d))');
{
  const DRIFT = fs.readFileSync(path.join(ROOT, 'phase03-population/applyDemographicDrift.js'), 'utf8');
  const label = new Function(DRIFT.match(/function sportsEconomyLabel_[\s\S]*?\n}\n/)[0] + '\nreturn sportsEconomyLabel_;')();
  const at = (econ, city) => label(econ, city);
  check('top + above expectation: stable → booming', at('stable', { band: 'top', signed: 0.5 }) === 'booming');
  check('high + above: stable → strong, strong stays', at('stable', { band: 'high', signed: 0.3 }) === 'strong' && at('strong', { band: 'high', signed: 0.3 }) === 'strong');
  check('a bad high week steps strong down one', at('strong', { band: 'high', signed: -0.5 }) === 'stable');
  check('a bad week below high moves nothing', at('strong', { band: 'elevated', signed: -0.5 }) === 'strong');
  check('weak and struggling are never lifted', at('weak', { band: 'top', signed: 0.9 }) === 'weak' && at('struggling', { band: 'top', signed: 0.9 }) === 'struggling');
  check('no week (override / quiet) leaves the label', at('strong', undefined) === 'strong' && at('stable', { band: 'quiet', signed: 0 }) === 'stable');
  const dfn = DRIFT.slice(DRIFT.indexOf('function applyDemographicDrift_'));
  check('drift owns it: applies the week rule, publishes to S.worldPopulation.economy, no championship-word boost',
    /econ = sportsEconomyLabel_\(econ, S\.sportsCity\);/.test(dfn) && /if \(S\.worldPopulation\) S\.worldPopulation\.economy = econ;/.test(dfn)
    && !/sportsSeason === "championship" && econ !== "weak"/.test(dfn));
  const SRC = fs.readFileSync(path.join(ROOT, 'phase01-config/godWorldEngine2.js'), 'utf8');
  const fn = SRC.slice(SRC.indexOf('function updateWorldPopulation_'));
  const body = fn.slice(0, fn.indexOf('\nfunction ', 10));
  check('updateWorldPopulation_ derives no label of its own', !/econ = "(booming|strong|weak|stable|unstable)"/.test(body));
  check('the phase word is not read', !/sports === "championship"|sports === "playoffs"|sports === "late-season"/.test(body));
}

// ── shock monitor ────────────────────────────────────────────────────────────
console.log('3. shock monitor');
{
  const SRC = fs.readFileSync(path.join(ROOT, 'phase06-analysis/applyShockMonitor.js'), 'utf8');
  check('no simMonth read', !/S\.simMonth/.test(SRC));
  check('thresholds keyed on the band', /sportsCityShock\.band === "top"/.test(SRC) && /sportsCityShock\.band === "high"/.test(SRC));
}

// ── slice C: venue consumers ─────────────────────────────────────────────────
console.log('4. venue consumers');
{
  const hsb = { Logger: { log: () => {} } };
  vm.createContext(hsb);
  load(hsb, 'phase01-config/canonNeighborhoodLoader.js');   // engine.214 Task 14: the writer's calendar mods read Scenes
  load(hsb, 'phase08-v3-chicago/v3NeighborhoodWriter.js');
  const G = require('./fixtures/hood-geography.json'), SC = require('./fixtures/hood-scenes.json').scenes;
  const rows = [['Neighborhood', 'WeatherZone', 'Adjacent', 'AttentionWeight', 'EmployerCharacter', 'Scenes']].concat(Object.keys(G.zone).map(h => [h, G.zone[h], G.adjacent[h], G.attention[h], G.character[h], SC[h]]));
  const hctx = { summary: {}, ss: { getSheetByName: n => n === 'Neighborhood_Map' ? { getDataRange: () => ({ getValues: () => rows }) } : null } };
  hsb.loadCanonNeighborhoods_(hctx);
  const full = { "A's": { unsigned: 1, venueShare: 1, venue: ['Jack London', 'Downtown'] } };
  const m = JSON.parse(JSON.stringify(hsb.buildHolidayNeighborhoodMods_(hctx, 'none', false, false, 'championship', full)));
  check('hood writer: a full home week = the old championship mods at the venue',
    m['Jack London'].eventMod === 2 && Math.abs(m['Jack London'].nightlifeMod - 1.8) < 1e-9 && m['Downtown'].noiseMod === 1.5, JSON.stringify(m));
  const away = JSON.parse(JSON.stringify(hsb.buildHolidayNeighborhoodMods_(hctx, 'none', false, false, 'championship', { "A's": { unsigned: 0.49, venueShare: 0, venue: ['Jack London'] } })));
  check('hood writer: the word with an away week moves no stadium hood', !away['Jack London'], JSON.stringify(away));
  const bay = JSON.parse(JSON.stringify(hsb.buildHolidayNeighborhoodMods_(hctx, 'none', false, false, 'playoffs', { Oaks: { unsigned: 0.2, venueShare: 0.5, venue: ['Baylight District'] } })));
  check('hood writer: the Oaks at Baylight, scaled by home volume .1', Math.abs(bay['Baylight District'].eventMod - 1.1) < 1e-9 && !bay['Jack London'], JSON.stringify(bay));

  const src = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const ge = src('phase05-citizens/generateCitizensEvents.js');
  check('game night gates on games played (S.sportsWeek g > 0)', /gnWeeks\[gwf\]\.g > 0/.test(ge) && /gnAny && gnf < gnFeed\.length/.test(ge));
  const ev = src('phase07-evening-media/cityEveningSystems.js');
  check('evening: no sportsNeighborhoodEffects read; crowd at the venue by home volume',
    !/S\.sportsNeighborhoodEffects \|\|/.test(ev) && /venueShare\) \|\| 0\) \* 10\)/.test(ev));
  const cr = src('phase03-population/generateCrisisSpikes.js');
  check('crisis: no Jack London/Downtown fallback literal', !/S\.sportsZones \|\| \['Jack London', 'Downtown'\]/.test(cr));
  const bo = src('phase05-citizens/bondEngine.js');
  check('bonds: the rivalry hoods are S.sportsZones, not a literal', !/var sportsHoods = \['Jack London', 'Downtown'\]/.test(bo));
}

// ── acceptance 5: word tests left in the converted files (exempt lines named) ──
console.log('5. phase-word tests left in the converted numeric files');
{
  const WORD = /(===|!==) *['"](championship|playoffs|late-season|post-season)['"]/;
  const files = ['phase02-world-state/applyCityDynamics.js', 'phase06-analysis/economicRippleEngine.js',
    'phase01-config/godWorldEngine2.js', 'phase03-population/generateCrisisSpikes.js',
    'phase07-evening-media/cityEveningSystems.js', 'phase08-v3-chicago/v3NeighborhoodWriter.js',
    'phase05-citizens/bondEngine.js', 'phase02-world-state/updateTransitMetrics.js',
    'phase06-analysis/applyShockMonitor.js'];
  const left = [];
  const lineOf = x => { const [f, n] = x.split(':'); return fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n')[Number(n) - 1]; };
  for (const f of files) {
    fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((line, i) => { if (WORD.test(line)) left.push(f + ':' + (i + 1)); });
  }
  // exempt, by design: the city sentiment lines (engine.194's) read the normalized word
  // ('postseason'/'finals'), not these; the Maker-override branch in the shock monitor; the
  // seed calendar boost; bond intensity/decay (follow-up row); population calendarFactors label
  const EXEMPT = /applyShockMonitor\.js|bondEngine\.js/;
  const exemptLine = /m\.sentiment|if \(s === /;   // city sentiment (194's) + its normalizer
  const unexpected = left.filter(x => !EXEMPT.test(x) && !exemptLine.test(lineOf(x)));
  check('no unexpected word test in a converted numeric file', unexpected.length === 0, unexpected.join(' '));
  console.log('     exempt word tests left: ' + left.filter(x => EXEMPT.test(x)).join(' '));
}

// ── engine.281 (a1): the numeric sites outside the 204/205 census ──────────────
console.log('6. engine.281 (a1) — media, bonds, nightlife, food, migration on the band');
{
  const msb = { Logger: { log: () => {} } };
  vm.createContext(msb);
  load(msb, 'phase07-evening-media/mediaFeedbackEngine.js');
  function media(word, city, extra) {
    const S = Object.assign({ sportsSeason: word, sportsCity: city, worldEvents: [], famousPeople: [], namedSpotlights: [],
      mediaEffects: { coverageProfile: {}, hopeFactor: 0, anxietyFactor: 0, celebrityBuzz: 0, crisisSaturation: 0,
        sentimentPressure: 0, trendAmplification: {}, neighborhoodEffects: {}, eventPools: {} }, cityDynamics: { sentiment: 0 } }, extra || {});
    const ctx = { summary: S, mediaCalendarContext: { holiday: 'none', holidayPriority: 'none', sportsSeason: word, sportsCity: city, month: 6 } };
    msb.analyzeCelebrityCoverage_(ctx);
    const buzzBefore = S.mediaEffects.celebrityBuzz;
    msb.applyCalendarMediaModifiers_(ctx);
    msb.applyMediaToCityDynamics_(ctx);
    const e = S.mediaEffects;
    return { celebBase: buzzBefore, hope: e.hopeFactor, buzz: e.celebrityBuzz, trend: e.trendAmplification.sports,
      narr: e.sportsNarrative, sent: S.cityDynamics.sentiment };
  }
  // C110 as typed: lens championship, two away wins → band high, signed +.24
  const c110 = media('championship', { band: 'high', signed: 0.24, intensity: 0.515, reach: 1 });
  check('media C110: high band → playoffs payloads (hope .2, buzz .24+.15, trend .35); label stays championship_fever',
    c110.hope === 0.2 && Math.abs(c110.buzz - 0.39) < 1e-9 && c110.trend === 0.35 && c110.narr === 'championship_fever', JSON.stringify(c110));
  check('media C110: no city sentiment lift below the top band', c110.sent === 0, JSON.stringify(c110));
  const topLoss = media('championship', { band: 'top', signed: -0.5, intensity: 0.9, reach: 1 });
  check('media: a top-band LOSING week adds no hope and no sentiment, still the coverage',
    topLoss.hope === 0 && topLoss.sent === 0 && Math.abs(topLoss.buzz - 0.49) < 1e-9 && topLoss.trend === 0.5, JSON.stringify(topLoss));
  const topWin = media('playoffs', { band: 'top', signed: 0.6, intensity: 0.9, reach: 0.75 });
  check('media: a top-band winning week under a playoffs lens takes the top payload (hope .3, sentiment +.1)',
    topWin.hope === 0.3 && topWin.sent === 0.1 && topWin.narr === 'playoff_drama', JSON.stringify(topWin));
  const quietChamp = media('championship', { band: 'quiet', signed: 0, intensity: 0, reach: 0 });
  check('media: the championship word with no games moves no number',
    quietChamp.hope === 0 && quietChamp.buzz === 0 && quietChamp.trend === undefined && quietChamp.sent === 0, JSON.stringify(quietChamp));
  const elev = media('playoffs', { band: 'elevated', signed: 0.1, intensity: 0.41, reach: 0.5 });
  check('media: elevated → late-season payloads (hope .1 on a win, no buzz)', elev.hope === 0.1 && elev.buzz === 0 && elev.trend === 0.2, JSON.stringify(elev));

  // a numeric payload sitting under a phase-word test, in the five a1 files
  const WORD = /(===|!==) *['"](championship|playoffs|late-season|post-season)['"]/;
  const NUM = /\+=|-=|\*=|Math\.max\(|Math\.min\(|lean\(/;
  const a1 = ['phase07-evening-media/mediaFeedbackEngine.js', 'phase05-citizens/bondEngine.js',
    'phase07-evening-media/buildNightLife.js', 'phase07-evening-media/buildEveningFood.js',
    'phase06-analysis/applyMigrationDrift.js'];
  const hits = [];
  for (const f of a1) {
    const L = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
    L.forEach((line, i) => {
      if (!WORD.test(line)) return;
      if (/\bphase === /.test(line)) return;   // migration's tier dispatcher, fed by the band
      const body = [line].concat(L.slice(i + 1, i + 3).filter(x => !WORD.test(x)));
      if (body.some(x => NUM.test(x))) hits.push(f + ':' + (i + 1));
    });
  }
  check('no numeric payload left under a phase word in the a1 files', hits.length === 0, hits.join(' '));

  const bo = fs.readFileSync(path.join(ROOT, 'phase05-citizens/bondEngine.js'), 'utf8');
  // engine.302: the new-bond cap became a meeting-chance factor (sports top x1.5); it still reads the band
  check('bonds: rivalry heat, the meeting factor and confront threshold read the band',
    /sportsBandU === 'top'\) \{\s*intensity \+= 1\.5/.test(bo) && /sportsCity\) \|\| \{\}\)\.band === 'top'\) calFactor = Math\.max\(calFactor, 1\.5\)/.test(bo)
    && /SPORTS_RIVAL && sportsBandC === 'top'\) \{\s*threshold = 6/.test(bo));
  const nl = fs.readFileSync(path.join(ROOT, 'phase07-evening-media/buildNightLife.js'), 'utf8');
  check('nightlife: volume +3/+2 and the 3-spot floor on band top/high',
    /sportsBand === "top"\) volume \+= 3;\s*else if \(sportsBand === "high"\) volume \+= 2;/.test(nl) && /sportsBand === "top"\) count = Math\.max\(count, 3\)/.test(nl));
  const fd = fs.readFileSync(path.join(ROOT, 'phase07-evening-media/buildEveningFood.js'), 'utf8');
  check('food: stadium-hood lean 3/2/1 and four restaurants on band top/high/elevated',
    /sportsBand === "top"\) lean\(sportsHoods, 3\)/.test(fd) && /sportsBand === "elevated"\) lean\(sportsHoods, 1\)/.test(fd)
    && /sportsBand === "top"\) restaurantCount = 4/.test(fd));
  const mg = fs.readFileSync(path.join(ROOT, 'phase06-analysis/applyMigrationDrift.js'), 'utf8');
  check('migration: drift tier from the band, the lede keeps the lens, a Maker override wins',
    /addSportsDrift_\(sportsDriftTier\)/.test(mg) && /sportsPhaseUsed: sportsPhase,/.test(mg) && /if \(!manualSportsPhaseOverride\) \{/.test(mg));
}

// ── engine.281 (a2): the ladder sites read sportsRung_ ──────────────────────────
console.log('7. engine.281 (a2) — sportsRung_ and the ladder sites');
{
  const R = (lens, band) => wsb.sportsRung_(lens, band ? { band } : undefined);
  check('rung: band top/high/elevated → championship/playoffs/late-season, whatever the lens',
    R('playoffs', 'top') === 'championship' && R('championship', 'high') === 'playoffs' && R('regular-season', 'elevated') === 'late-season');
  check('rung: a ruled lens on a normal band is an ordinary game week, on a quiet one no rung (Q1)',
    R('championship', 'normal') === 'regular-season' && R('playoffs', 'quiet') === '' && R('late-season', 'quiet') === '' && R('post-season', 'normal') === 'regular-season');
  check('rung: an unruled lens passes through below elevated; no lens reads off-season',
    R('mid-season', 'quiet') === 'mid-season' && R('regular-season', 'normal') === 'regular-season' && R('off-season') === 'off-season' && R(undefined) === 'off-season');
  check('rung: C110 as typed (championship lens, band high) → playoffs', R('championship', 'high') === 'playoffs');

  const a2 = ['phase05-citizens/applyNamedCitizenSpotlight.js', 'phase05-citizens/generateCitizensEvents.js',
    'phase06-analysis/filterNoiseEvents.js', 'phase07-evening-media/buildEveningFamous.js', 'phase05-citizens/checkForPromotions.js',
    'phase05-citizens/generateGenericCitizens.js', 'phase06-analysis/applyCivicLoadIndicator.js', 'phase09-digest/applyCycleWeight.js',
    'phase07-evening-media/domainTracker.js', 'phase06-analysis/applyPatternDetection.js', 'phase06-analysis/prioritizeEvents.js',
    'phase08-v3-chicago/applyDomainCooldowns.js', 'phase08-v3-chicago/v3DomainWriter.js'];
  const WORD = /sportsSeason (===|!==) *['"](championship|playoffs|late-season|post-season)['"]/;
  // a number moved under the word: += / *= (not a string concatenation), a count, a tally,
  // a placement or an athlete-weighted pool; the window takes the line before (a condition
  // continued from it) and the two after
  const NUM = /\+= *(?![\s'"]*['"])|-=|\*=|Math\.max\(|Math\.min\(|= \d|\|\| 0\) \+ \d|isHighActivityPeriod|return true|calendarBoostedDomains|neighborhood = |pool = pool\.concat\(athlete/;
  const hits = [], noDecl = [];
  for (const f of a2) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (!/var sportsRung = sportsRung_\(sportsSeason, S\.sportsCity\);/.test(src)) noDecl.push(f);
    const L = src.split('\n');
    L.forEach((line, i) => {
      if (!WORD.test(line)) return;
      const body = [L[i - 1] || '', line].concat(L.slice(i + 1, i + 3)).filter(x => x === line || (!WORD.test(x) && !/sportsRung/.test(x)));
      if (body.some(x => NUM.test(x))) hits.push(f + ':' + (i + 1));
    });
  }
  check('every a2 file reads the rung once, beside its lens', noDecl.length === 0, noDecl.join(' '));
  check('no numeric payload left under a lens word test in the a2 files', hits.length === 0, hits.join(' '));
  const clSrc = fs.readFileSync(path.join(ROOT, 'phase07-evening-media/culturalLedger.js'), 'utf8');
  check('engine.312: the registrar carries no sports / calendar / economy fame extra (a sighting is +1 flat; it left the a2 list)',
    !/sportsRung_\(|fameBonus|econMood/.test(clSrc));
  const sw = fs.readFileSync(path.join(ROOT, 'phase02-world-state/applySeasonWeights.js'), 'utf8');
  check('season weights: a feed week reads the rung, a Maker-declared season keeps its word',
    /\(S\.sportsSource === 'oakland-feed'\) \? sportsRung_\(S\.sportsSeason, S\.sportsCity\)/.test(sw) && /S\.sportsAtmosphereEnabled === true \? S\.sportsSeason : ""/.test(sw));
  const gg = fs.readFileSync(path.join(ROOT, 'phase05-citizens/generateGenericCitizens.js'), 'utf8');
  check('generic citizens: the stadium-hood weight reads S.sportsZones, not a literal pair',
    /genZones = \(S\.sportsZones && S\.sportsZones\.length\)/.test(gg) && !/weights\['Jack London'\] = \(weights\['Jack London'\] \|\| 1\.0\) \+ 0\.4/.test(gg));
}

// engine.296 (builder 2026-10-16): no hardcoded famous names — SPORTS_LEGENDS is the ledger's retired
// MLB-origin citizens; no literal fallback. Run the builder to the pick and read the pool it picks from.
{
  const famousPool = (rows) => {
    let picked = null;
    const sb = vm.createContext({ Logger: { log: () => {} }, Math, String, Number, Array, Object, JSON,
      decayCulturalFame_: () => {}, safeRand_: () => () => 0.5, sportsRung_: () => 'championship',
      pickRandomSet_: (uniq) => { picked = uniq; throw new Error('STOP-AT-PICK'); },
      getCoreSimNeighborhoods_: () => ['Temescal', 'Downtown'], hoodNamesWithScene_: () => [], normHood_: h => h,
      culturalStatusByPop_: () => ({}), recordRipple_: () => {}, registerCulturalEntity_: () => {} });
    load(sb, 'phase07-evening-media/buildEveningFamous.js');
    // engine.391: the config readers, then the stub pick again (utilityFunctions.js defines the real pickRandomSet_)
    load(sb, 'utilities/utilityFunctions.js');
    sb.pickRandomSet_ = (uniq) => { picked = uniq; throw new Error('STOP-AT-PICK'); };
    const headers = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'Status', 'OriginGame', 'Neighborhood', 'TraitProfile', 'RoleType'];
    const ctx = { summary: { cycleId: 112, sportsSeason: 'championship' },
      config: { famousFameTilt: 0, famousPilotWeight: 0, famousCountMode: 'ladder' }, ledger: { headers, rows } };
    try { sb.buildEveningFamous_(ctx); } catch (e) { if (!/STOP-AT-PICK/.test(e.message)) throw e; }
    return picked || [];
  };
  const rows = [
    ['POP-90101', 'Test', 'Legend', 1, 'ENGINE', 'Retired', 'MLB', 'Temescal', ''],
    ['POP-90102', 'Test', 'Starter', 1, 'GAME', 'Active', 'MLB', 'Jack London', ''],
    ['POP-90103', 'Test', 'Hooper', 1, 'ENGINE', 'Retired', 'NBA', 'Downtown', ''],
    ['POP-90104', 'Test', 'Traded', 1, 'GAME', 'Traded', 'MLB', 'Downtown', ''],
    ['POP-90105', 'Test', 'Active Legend', 1, 'GAME', 'Active', 'MLB The Show', 'Piedmont Ave', '', "Left Fielder, Oakland A's Legend"]];
  const pool = famousPool(rows);
  const names = pool.map(p => p.name);
  const legend = pool.find(p => p.name === 'Test Legend');
  check('engine.296: a retired MLB-origin citizen is an A\'s legend in the championship pool, with its home hood',
    !!legend && legend.role === "A's legend" && legend.homeNeighborhood === 'Temescal', JSON.stringify(legend));
  check('engine.296: no hardcoded legend survives (Warriors / Rodriguez / MVP Davis)',
    !names.some(n => /Warriors|Rodriguez|MVP Davis/.test(n)), names.join(', '));
  const active = pool.filter(p => p.name === 'Test Active Legend');
  check('engine.296: an active player the ledger calls a legend is sighted as a legend; other players stay players',
    active.length > 0 && active.every(p => p.role === "A's legend" && p.homeNeighborhood === 'Piedmont Ave') &&
    pool.some(p => p.name === 'Test Starter' && p.role === "A's player"), JSON.stringify(active));
  check('engine.296: a retired NBA row and a traded MLB row are not legends',
    !pool.some(p => p.role === "A's legend" && /Hooper|Traded/.test(p.name)));
  const empty = famousPool([['POP-90102', 'Test', 'Starter', 1, 'GAME', 'Active', 'MLB', 'Jack London', '']]);
  check('engine.296: no retired MLB rows → no legends, no literal fallback',
    !empty.some(p => p.role === "A's legend" || /legend/i.test(String(p.role))), empty.map(p => p.name + '/' + p.role).join(', '));
}

console.log('engine.297 — synthetic, non-canon Cultural_Ledger buckets');
{
  const cats = ['actor', 'musician', 'athlete', 'influencer', 'journalist', 'chef', 'streamer',
    'author', 'civic-figure', 'business-figure', 'artist', 'community-leader'];
  const keys = ['ACTORS', 'MUSICIANS', 'ATHLETES', 'INFLUENCERS', 'JOURNALISTS', 'CHEFS',
    'STREAMERS', 'AUTHORS', 'CIVIC', 'BUSINESS', 'ARTISTS', 'CULTURAL_LEADERS'];
  const rows = cats.map((c, i) => ['Synthetic Fame ' + i, c, c, 'Active', '', 'Downtown']);
  const headers = ['Name', 'RoleType', 'FameCategory', 'Status', 'UniverseLinks', 'Neighborhood'];
  let reads = 0, picked = [], ripples = [], registered = [];
  const sb = vm.createContext({ Logger: { log: () => {} }, Math, String, Number, Array, Object, JSON,
    safeRand_: ctx => ctx.rng, getCoreSimNeighborhoods_: () => ['Downtown'],
    hoodNamesWithScene_: () => ['Downtown'], culturalStatusByPop_: () => ({}),
    recordRipple_: (ctx, r) => ripples.push(r), registerCulturalEntity_: (ctx, n) => registered.push(n),
    pickRandomSet_: (pool, count) => { picked = pool; return pool.slice(0, count); } });
  load(sb, 'utilities/sportsWeekRecord.js');
  load(sb, 'phase07-evening-media/culturalLedger.js');
  sb.decayCulturalFame_ = () => {};
  sb.culturalStatusByPop_ = () => ({});
  sb.registerCulturalEntity_ = (ctx, n) => registered.push(n);
  load(sb, 'phase07-evening-media/buildEveningFood.js');   // engine.387: the sighting venue reads the evening index (buildEveningFoodIndex_ / eveningMovedIds_)
  load(sb, 'phase07-evening-media/buildEveningFamous.js');
  // engine.391: the config readers (utilityFunctions.js), then the stub pick again; the night keys at neutral
  { const stubPick = sb.pickRandomSet_; load(sb, 'utilities/utilityFunctions.js'); sb.pickRandomSet_ = stubPick; }
  const make = data => ({ rng: () => 0.5, config: { famousFameTilt: 0, famousPilotWeight: 0, famousCountMode: 'ladder' }, summary: { cycleId: 112, season: 'Summer',
    sportsCity: { band: 'top' }, sportsSeason: 'championship', isCreationDay: true, isFirstFriday: true,
    holiday: 'Thanksgiving', worldEvents: ['synthetic'], economicMood: 70,
    cityDynamics: { sentiment: 0.5, culturalActivity: 1.5, communityEngagement: 1.5 } },
    ledger: { headers: ['POPID', 'Neighborhood', 'Status'], rows: [['POP-99001', 'Temescal', 'Active']] },
    ss: { getSheetByName: name => name === 'Cultural_Ledger' ? {
      getLastRow: () => data.length + 1, getDataRange: () => ({ getValues: () => { reads++; return [headers, ...data]; } })
    } : null } });
  const ctx = make(rows);
  sb.buildEveningFamous_(ctx);
  const buckets = sb.culturalSightingBuckets_(ctx);
  check('engine.297: all twelve Active categories enter their bucket', keys.every((k, i) => buckets[k].length === 1 && buckets[k][0].name === rows[i][0]));
  check('engine.297: sightings, registration and ripples use only ledger names', ctx.summary.famousSightings.length === 4 &&
    ctx.summary.famousPeople.every(n => rows.some(r => r[0] === n)) &&
    registered.join() === ctx.summary.famousPeople.join() && ripples.every(r => registered.includes(r.causeId)));
  check('engine.297: unchanged weighting admits eleven buckets; cultural ATHLETES is not a generic fallback',
    picked.length === 11 && !picked.some(p => p.name === rows[2][0]));
  check('engine.297: bucket read is cached per ctx', reads === 1 && sb.culturalSightingBuckets_(ctx) === buckets);
  const sparse = make([['Synthetic Fallback', 'chef', '', 'Active', 'POP-99001', 'Wrong hood'],
    ['Synthetic Excluded', 'actor', 'actor', 'Inactive', '', 'Downtown'],
    ['Synthetic Override', 'chef', 'author', 'Active', '', 'Rockridge'],
    ['Synthetic Missing Link', 'actor', 'actor', 'Active', 'POP-99002', 'Wrong hood']]);
  const b = sb.culturalSightingBuckets_(sparse);
  check('engine.297: blank category uses shared classifier and linked current hood', b.CHEFS[0].homeNeighborhood === 'Temescal');
  check('engine.297: explicit category wins; unlinked uses row hood; inactive is excluded',
    b.AUTHORS[0].homeNeighborhood === 'Rockridge' && !b.ACTORS.some(e => e.name === 'Synthetic Excluded'));
  check('engine.297: a POP link off the ledger (archived / deceased) is not sighted, never a stale cultural hood', b.ACTORS.length === 0);
  const life = make([['Synthetic Living', 'actor', 'actor', 'Active', 'POP-99001', ''], ['Synthetic Retired', 'author', 'author', 'Active', 'POP-99003', ''],
    ['Synthetic Gone', 'actor', 'actor', 'Active', 'POP-99004', ''], ['Synthetic Ward', 'actor', 'actor', 'Active', 'POP-99005', '']]);
  life.ledger = { headers: ['POPID', 'Neighborhood', 'Status'], rows: [['POP-99001', 'Temescal', 'Active'], ['POP-99003', 'Fruitvale', 'Retired'],
    ['POP-99004', 'Downtown', 'Deceased'], ['POP-99005', 'Downtown', 'Hospitalized']] };
  const lb = sb.culturalSightingBuckets_(life);
  check('engine.297: only a living linked citizen (active or retired) is sighted; deceased / hospitalized rows stay home',
    lb.ACTORS.map(e => e.name).join() === 'Synthetic Living' && lb.AUTHORS.map(e => e.name + '/' + e.homeNeighborhood).join() === 'Synthetic Retired/Fruitvale');
  const unk = sb.culturalSightingBuckets_(make([['Synthetic Leader', 'cultural leader', 'unknown', 'Active', '', 'Downtown'],
    ['Synthetic Figure', 'cultural figure', '', 'Active', '', 'Downtown'], ['Synthetic Model', 'model', 'model', 'Active', '', 'Downtown']]));
  check('engine.297: an unknown category re-reads the role words (live Rosa Martinez / Li Wei shape); a bucketless category stays out',
    unk.CULTURAL_LEADERS.map(e => e.name).join() === 'Synthetic Leader,Synthetic Figure' &&
    !Object.keys(unk).some(k => unk[k].some(e => e.name === 'Synthetic Model')));
  const auth = sb.culturalSightingBuckets_(make([['Synthetic ModelChef', 'chef', 'model', 'Active', '', 'Downtown'],
    ['Synthetic ModelLeader', 'cultural leader', 'model', 'Active', '', 'Downtown'], ['Synthetic Personality', 'cultural figure', 'media-personality', 'Active', '', 'Downtown']]));
  check('engine.297 (codex 1a): an authored unmapped category stays out whatever the role says (model/chef, model/cultural leader, media-personality/cultural figure)',
    !Object.keys(auth).some(k => auth[k].length));
  const noStatus = make([['Synthetic Linked', 'actor', 'actor', 'Active', 'POP-99001', '']]);
  noStatus.ledger = { headers: ['POPID', 'Neighborhood'], rows: [['POP-99001', 'Temescal']] };
  const ns = sb.culturalSightingBuckets_(noStatus);
  check('engine.297 (codex 1b): a ledger with no Status column vouches for no linked row', ns.ACTORS.length === 0);
  sb.buildEveningFamous_(sparse);
  check('engine.297: empty musician bucket contributes no name', b.MUSICIANS.length === 0 && !picked.some(p => p.role === 'musician'));
  const empty = make([]);
  sb.buildEveningFamous_(empty);
  check('engine.297: empty ledger has no literal fallback', empty.summary.famousSightings.length === 0);
  const oldNames = ["Lena Cross","Evan Morello","Sage Vienta","Marcus Duval","Nina Reyes","Rico Valez","Marin Tao","Jade Orion","Theo Banks","Celeste Moon","Dax Monroe","Kato Rivers","Nila James","Jordan Steele","Malik Torres","Sienna Vale","Brody Kale","Lumi Crest","Zara Kim","Tara Ellison","Rowan Pierce","Derek Obi","Carmen Dreel","Mason Tril","Sofia Nguyen","Pixel Pete","GameGirl Gia","NightOwl Nate","Claire Ashford","Marcus Webb","Councilwoman Rivera","Advocate Simmons","Community Director Hayes","Tech CEO Warren","Venture Kate Lin","Gallery Owner Mei Chen","Muralist Dante Reyes","Sculptor Alma Vasquez","Photographer Kai Tanaka","Heritage Director Rosa Martinez","Festival Organizer James Williams","Cultural Ambassador Li Wei"];
  const source = fs.readFileSync(path.join(ROOT, 'phase07-evening-media/buildEveningFamous.js'), 'utf8');
  check('engine.297: none of the ' + oldNames.length + ' former literal names survives in source', oldNames.every(n => !source.includes(n)));
}

console.log('engine.313 — synthetic, non-canon: one citizen, one fame row (real registrar, intents, helpers)');
{
  const CH = ['Timestamp', 'CUL-ID', 'Name', 'RoleType', 'FameCategory', 'CulturalDomain', 'Status', 'UniverseLinks',
    'FirstSeenCycle', 'LastSeenCycle', 'MediaCount', 'FameScore', 'TrendTrajectory', 'FirstRefSource', 'MediaSpread',
    'CityTier', 'Neighborhood', 'Holiday', 'HolidayPriority', 'SportsSeason'];
  const C = n => CH.indexOf(n) + 1;   // 1-based, as the intents address it
  const row = (id, name, role, cat, pop, fame) => ['C100', id, name, role, cat, cat === 'dynasty' ? 'Community' : 'Arts', 'Active', pop,
    100, 100, 3, fame, 'stable', '', 1, 'Local', '', '', '', ''];
  let ids = 0;
  const logs = [], helperCalls = [], helperFinals = [];
  const rsb = vm.createContext({ Logger: { log: m => logs.push(String(m)) }, Math, String, Number, Array, Object, JSON, Date,
    safeRand_: () => () => 0.5, getCoreSimNeighborhoods_: () => ['Downtown'], sportsRung_: () => '', hoodNamesWithScene_: () => [],
    shortId_: () => 'syn' + (++ids), inWorldStamp_: () => 'C113' });
  ['utilities/writeIntents.js', 'phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js',
    'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js'].forEach(f => load(rsb, f));
  // engine.391 D4: trend / spread / tier are computed once per sighted row at the flush (culturalFameDerived_),
  // from the final score, and queued as intents — no direct helper write inside the registrar any more
  {
    const real = rsb.culturalFameDerived_;
    rsb.culturalFameDerived_ = function (ctx, acc, rowNum, e, fin) {
      helperCalls.push('derived@' + rowNum);
      helperFinals.push(rowNum + ':' + fin + ':' + (e.help ? e.help.accum.mediaCount : 'unsighted'));   // agy diff F3: the final score and the Cycle's count (engine.392: a moved row may be unsighted)
      return real.apply(null, arguments);
    };
  }
  const LEDGER = [['POP-99101', 'Synthia', 'Arden'], ['POP-99102', 'Synthor', 'Bell']];
  // a fresh Cycle per run: mutable fake tab (the helpers write it direct), fresh ctx (resolver cache, registry, intents)
  const mkSheet = rows => {
    const v = [CH.slice()].concat(rows.map(r => r.slice()));
    return { v, sheet: { getDataRange: () => ({ getValues: () => v.map(r => r.slice()) }), getLastRow: () => v.length,
      getLastColumn: () => CH.length,
      getRange: (r, c, nr, nc) => ({ getValues: () => v.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))),
        getValue: () => v[r - 1][c - 1], setValue: x => { v[r - 1][c - 1] = x; } }) } };
  };
  const run = (rows, calls, ledger, extra) => {
    const { v, sheet } = mkSheet(rows);
    rsb.ensureCulturalLedger_ = () => sheet;
    logs.length = 0; helperCalls.length = 0; helperFinals.length = 0;
    const ctx = { summary: Object.assign({ cycleId: 113, economicMood: 50 }, extra || {}), config: {}, ss: { getSheetByName: () => sheet },
      ledger: { headers: ['POPID', 'First', 'Last'], rows: ledger || LEDGER } };
    const returned = [];
    for (const [name, role] of calls) returned.push(rsb.registerCulturalEntity_(ctx, name, role, 'SystemEngine', ''));
    const noFameBeforeFlush = !ctx.persist.updates.some(u => u.kind === 'cell' && u.address.col === C('FameScore'));
    rsb.flushCulturalFame_(ctx);   // engine.312: Phase7-FameFlush writes the one FameScore per row
    const ups = ctx.persist.updates;
    return { ctx, v, returned, noFameBeforeFlush, ups, cells: ups.filter(u => u.kind === 'cell'), appends: ups.filter(u => u.kind === 'append'),
      keys: Object.keys(ctx.summary.culturalRegistry), helpers: helperCalls.slice(), finals: helperFinals.slice(), logs: logs.slice() };
  };
  const onCol = (res, col) => res.cells.filter(u => u.address.col === C(col));
  const rowsHit = res => [...new Set(res.cells.map(u => u.address.row))].join();

  const a = run([row('CUL-SYN001', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 45)], [['Synthia Arden', 'artist']]);
  check('engine.313: a citizen-name call updates the linked row named differently — same CUL-ID, no new row',
    a.returned[0] === 'CUL-SYN001' && a.appends.length === 0 && rowsHit(a) === '2', JSON.stringify({ r: a.returned, ap: a.appends.length, rows: rowsHit(a) }));
  check('engine.313: CUL-ID, Name and UniverseLinks are never written; the row keeps its own FameCategory / CulturalDomain',
    !a.cells.some(u => [C('CUL-ID'), C('Name'), C('UniverseLinks'), C('FameCategory'), C('CulturalDomain')].includes(u.address.col)) &&
    a.v[1][C('Name') - 1] === 'Muralist Synthia Arden' && a.v[1][C('FameCategory') - 1] === 'artist');
  check('engine.313: the derived cells are computed once, on that row, at the flush (engine.391 D4); the resolution is logged',
    a.helpers.join() === 'derived@2' && a.logs.some(l => /engine\.313/.test(l) && /CUL-SYN001/.test(l)),
    a.helpers.join() + ' | ' + a.logs.join(' / '));

  for (const order of [[['Synthia Arden', 'artist'], ['Muralist Synthia Arden', 'artist']], [['Muralist Synthia Arden', 'artist'], ['Synthia Arden', 'artist']]]) {
    const b = run([row('CUL-SYN002', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 45)], order);
    const mc = onCol(b, 'MediaCount'), fsI = onCol(b, 'FameScore');
    check('engine.313: both spellings in one Cycle (' + order[0][0] + ' first) → one registry entry, one intent set, MediaCount +2; engine.312: one FameScore 45 + 2, written only by the flush',
      b.keys.join() === 'row:2' && b.appends.length === 0 && mc.length === 1 && mc[0].values[0][0] === 5 && fsI.length === 1 &&
      fsI[0].values[0][0] === 47 && b.noFameBeforeFlush && onCol(b, 'LastSeenCycle').length === 1 && b.returned.every(x => x === 'CUL-SYN002') && rowsHit(b) === '2',
      JSON.stringify({ keys: b.keys, ap: b.appends.length, mc: mc.map(u => u.values[0][0]), fame: fsI.map(u => u.values[0][0]), rows: rowsHit(b) }));
    check('engine.313: … and the derived cells are computed once on that row (' + order[0][0] + ' first)',
      b.helpers.join() === 'derived@2' && b.finals.join() === '2:47:5', b.helpers.join() + ' ' + b.finals.join());
  }

  // F1 — the selected row is the write target; no rescan by label
  const c1 = run([row('CUL-SYN010', 'Synthetic Shared Label', 'artist', 'artist', 'POP-99102', 5),
    row('CUL-SYN011', 'Synthetic Shared Label', 'artist', 'artist', 'POP-99101', 40)],
    [['Synthetic Shared Label', 'artist'], ['Synthia Arden', 'artist']]);
  check('engine.313 (codex F1): an earlier row with the same label and another POPID is not the citizen\'s target, even when already registered this Cycle',
    c1.returned.join() === 'CUL-SYN010,CUL-SYN011' && c1.keys.sort().join() === 'row:2,row:3' &&
    onCol(c1, 'MediaCount').map(u => u.address.row + ':' + u.values[0][0]).join() === '2:4,3:4' && c1.appends.length === 0 &&
    onCol(c1, 'FameScore').map(u => u.address.row + ':' + u.values[0][0]).join() === '2:6,3:41' &&
    c1.helpers.join() === 'derived@2,derived@3',
    JSON.stringify({ r: c1.returned, keys: c1.keys, mc: onCol(c1, 'MediaCount').map(u => u.address.row + ':' + u.values[0][0]),
      fs: onCol(c1, 'FameScore').map(u => u.address.row + ':' + u.values[0][0]), h: c1.helpers }));
  const c2 = run([row('CUL-SYN020', 'Photographer Synthia Arden', 'Photographer', 'artist', 'POP-99101', 10),
    row('CUL-SYN021', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Synthia Arden', 'artist']]);
  check('engine.313 (codex F1): one POPID on two personal rows → the higher-fame row, not the first', c2.returned[0] === 'CUL-SYN021' && rowsHit(c2) === '3');
  const c3 = run([row('CUL-SYN030', 'The Arden Family', 'Institution', 'dynasty', 'POP-99101', 80),
    row('CUL-SYN031', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Synthia Arden', 'dynasty']]);
  check('engine.313 (codex F1/F2): a higher-fame dynasty row first → the personal row; its category stays artist, the family row untouched',
    c3.returned[0] === 'CUL-SYN031' && rowsHit(c3) === '3' && onCol(c3, 'FameCategory').length === 0 && onCol(c3, 'CulturalDomain').length === 0 &&
    c3.v[2][C('FameCategory') - 1] === 'artist' && c3.v[1].join() === row('CUL-SYN030', 'The Arden Family', 'Institution', 'dynasty', 'POP-99101', 80).join(),
    JSON.stringify({ r: c3.returned, rows: rowsHit(c3) }));
  const c4 = run([row('CUL-SYN040', 'Photographer Synthia Arden', 'Photographer', 'artist', 'POP-99101', 30),
    row('CUL-SYN041', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 30)], [['Synthia Arden', 'artist']]);
  check('engine.313: an equal-fame tie goes to the earlier row', c4.returned[0] === 'CUL-SYN040' && rowsHit(c4) === '2');
  const c5 = run([row('CUL-SYN050', 'The Arden Family', 'Institution', 'dynasty', 'POP-99101', 80)], [['Synthia Arden', 'dynasty']]);
  check('engine.313: a dynasty-only link is no personal row → CREATE under the citizen name and POPID; the family row untouched',
    c5.appends.length === 1 && c5.appends[0].values[0][C('Name') - 1] === 'Synthia Arden' && c5.appends[0].values[0][C('UniverseLinks') - 1] === 'POP-99101' &&
    c5.cells.length === 0 && c5.helpers.length === 0);
  const c6 = run([row('CUL-SYN060', 'Synthia Arden', 'artist', 'artist', 'POP-99999', 5),
    row('CUL-SYN061', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Synthia Arden', 'author']]);
  check('engine.313: exact Name still wins (old precedence); engine.315: its authored category stands against the role word',
    c6.returned[0] === 'CUL-SYN060' && rowsHit(c6) === '2' && onCol(c6, 'FameCategory').length === 0 &&
    !c6.logs.some(l => /engine\.313/.test(l)));
  const c7 = run([row('CUL-SYN070', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Synthetic Stranger', 'artist']]);
  check('engine.313: an unresolved name creates as before (blank link)',
    c7.appends.length === 1 && c7.appends[0].values[0][C('UniverseLinks') - 1] === '' && c7.cells.length === 0);
  const c8 = run([row('CUL-SYN080', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Synthia Arden', 'artist']],
    [['POP-99101', 'Synthia', 'Arden'], ['POP-99103', 'Synthia', 'Arden']]);
  check('engine.313: an ambiguous citizen name resolves no POPID → no fallback (never the wrong citizen)',
    c8.appends.length === 1 && c8.appends[0].values[0][C('UniverseLinks') - 1] === '' && c8.cells.length === 0);

  // codex diff gate F1: the conflicting row already registered this Cycle, for the score and dynasty cases
  const c9 = run([row('CUL-SYN090', 'Photographer Synthia Arden', 'Photographer', 'artist', 'POP-99101', 10),
    row('CUL-SYN091', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Photographer Synthia Arden', 'artist'], ['Synthia Arden', 'artist']]);
  check('engine.313 (codex gate F1): lower-fame row registered first → the citizen still reaches the higher row, each on its own intents',
    c9.returned.join() === 'CUL-SYN090,CUL-SYN091' && c9.keys.sort().join() === 'row:2,row:3' &&
    onCol(c9, 'MediaCount').map(u => u.address.row + ':' + u.values[0][0]).join() === '2:4,3:4' && c9.appends.length === 0,
    JSON.stringify({ r: c9.returned, keys: c9.keys }));
  const c10 = run([row('CUL-SYN100', 'The Arden Family', 'Institution', 'dynasty', 'POP-99101', 80),
    row('CUL-SYN101', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['The Arden Family', 'dynasty'], ['Synthia Arden', 'dynasty']]);
  check('engine.313 (codex gate F1): dynasty registered first by its own name → the citizen still reaches the personal row; engine.315: neither category rewritten (dynasty no longer → unknown)',
    c10.returned.join() === 'CUL-SYN100,CUL-SYN101' && c10.keys.sort().join() === 'row:2,row:3' && c10.appends.length === 0 &&
    onCol(c10, 'FameCategory').length === 0, JSON.stringify({ r: c10.returned, keys: c10.keys, cat: onCol(c10, 'FameCategory').map(u => u.address.row + ':' + u.values[0][0]) }));

  // codex diff gate F2: on the POPID path the row's own category drives the fame bonus and the summary (First Friday: Arts +4)
  const c11 = run([row('CUL-SYN110', 'The Arden Family', 'Institution', 'dynasty', 'POP-99101', 80),
    row('CUL-SYN111', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)], [['Synthia Arden', 'dynasty']], null, { isFirstFriday: true });
  const up11 = c11.ctx.summary.culturalEntityUpdates || [];
  check('engine.313 (codex gate F2): a dynasty role word on the POPID path → the artist row (engine.312: 40 + 1, the First Friday extra retired), summary artist / Arts, no category write',
    c11.returned[0] === 'CUL-SYN111' && onCol(c11, 'FameScore').map(u => u.address.row + ':' + u.values[0][0]).join() === '3:41' &&
    up11.length === 1 && up11[0].fameCategory === 'artist' && up11[0].domain === 'Arts' && up11[0].name === 'Muralist Synthia Arden' &&
    onCol(c11, 'FameCategory').length === 0, JSON.stringify({ fs: onCol(c11, 'FameScore').map(u => u.values[0][0]), up: up11 }));

  // codex diff gate F2, through the actual bridge: the fame bar admits the citizen, the bridge passes the dynasty's category
  {
    const { v, sheet } = mkSheet([row('CUL-SYN120', 'The Arden Family', 'Institution', 'dynasty', 'POP-99101', 80),
      row('CUL-SYN121', 'Muralist Synthia Arden', 'Muralist', 'artist', 'POP-99101', 40)]);
    let picked = null;
    const bsb = vm.createContext({ Logger: { log: () => {} }, Math, String, Number, Array, Object, JSON, Date,
      safeRand_: () => () => 0.5, getCoreSimNeighborhoods_: () => ['Downtown'], hoodNamesWithScene_: () => [], normHood_: h => h,
      sportsRung_: () => '', recordRipple_: () => {}, shortId_: () => 'syn' + (++ids), inWorldStamp_: () => 'C113',
      pickRandomSet_: (pool, n) => { picked = pool.filter(p => p.name === 'Synthia Arden'); return picked.slice(0, 1); } });
    ['utilities/writeIntents.js', 'phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js',
      'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js',
      'phase07-evening-media/buildEveningFood.js',   // engine.387: the sighting venue reads the evening index
      'phase07-evening-media/buildEveningFamous.js'].forEach(f => load(bsb, f));
    { const stubPick = bsb.pickRandomSet_; load(bsb, 'utilities/utilityFunctions.js'); bsb.pickRandomSet_ = stubPick; }   // engine.391 config readers
    bsb.decayCulturalFame_ = () => {};
    bsb.ensureCulturalLedger_ = () => sheet;
    const ctx = { rng: () => 0.5, config: { famousFameTilt: 0, famousPilotWeight: 0, famousCountMode: 'ladder' }, summary: { cycleId: 113, economicMood: 50, isFirstFriday: true },
      ss: { getSheetByName: n => n === 'Cultural_Ledger' ? sheet : null },
      ledger: { headers: ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'Status', 'OriginGame', 'Neighborhood', 'TraitProfile', 'RoleType'],
        rows: [['POP-99101', 'Synthia', 'Arden', 3, 'ENGINE', 'Active', '', 'Downtown', '', '']] } };
    bsb.buildEveningFamous_(ctx);
    bsb.flushCulturalFame_(ctx);
    const ups = ctx.persist ? ctx.persist.updates : [];
    const fsB = ups.filter(u => u.kind === 'cell' && u.address.col === C('FameScore'));
    const upB = ctx.summary.culturalEntityUpdates || [];
    check('engine.313 (codex gate F2, real bridge): the dynasty-role sighting reaches the artist row (engine.312: +1), no append, no category write',
      !!picked && picked.length > 0 && picked[0].role === 'dynasty' && ctx.summary.famousPeople.join() === 'Synthia Arden' &&
      ups.filter(u => u.kind === 'append').length === 0 && fsB.map(u => u.address.row + ':' + u.values[0][0]).join() === '3:41' &&
      !ups.some(u => u.kind === 'cell' && (u.address.row === 2 || u.address.col === C('FameCategory'))) &&
      upB.length === 1 && upB[0].fameCategory === 'artist' && v.length === 3,
      JSON.stringify({ picked: picked && picked.map(p => p.role), famous: ctx.summary.famousPeople, fs: fsB.map(u => u.address.row + ':' + u.values[0][0]),
        ap: ups.filter(u => u.kind === 'append').length, up: upB }));
  }

  // engine.315: on an existing row an authored FameCategory decides — the role word never rewrites it
  const dom = (r, d) => { r[C('CulturalDomain') - 1] = d; return r; };
  const catCells = res => onCol(res, 'FameCategory').concat(onCol(res, 'CulturalDomain')).map(u => u.address.row + ':' + u.values[0][0]).join();
  const d1 = run([row('CUL-SYN130', 'Synthetic Star', 'Celebrity', 'musician', '', 40)], [['Synthetic Star', 'Celebrity']], null, { isFirstFriday: true });
  check('engine.315: "Celebrity" on a musician row → no category write; the authored category in the summary (engine.312: 40 + 1, no First Friday extra)',
    catCells(d1) === '' && onCol(d1, 'FameScore').map(u => u.values[0][0]).join() === '41' &&
    (d1.ctx.summary.culturalEntityUpdates || [])[0].fameCategory === 'musician', JSON.stringify({ cat: catCells(d1), fs: onCol(d1, 'FameScore').map(u => u.values[0][0]) }));
  const rung = rsb.sportsRung_; rsb.sportsRung_ = () => 'championship';
  const d2 = run([dom(row('CUL-SYN140', 'Synthetic Legend', "Shortstop, Oakland A's Legend", 'athlete', '', 40), 'Sports')], [['Synthetic Legend', "A's legend"]]);
  rsb.sportsRung_ = rung;
  check('engine.315: "A\'s legend" on an athlete row → no category write (engine.312: 40 + 1, no championship extra)',
    catCells(d2) === '' && onCol(d2, 'FameScore').map(u => u.values[0][0]).join() === '41', JSON.stringify({ cat: catCells(d2), fs: onCol(d2, 'FameScore').map(u => u.values[0][0]) }));
  const d3 = run([dom(row('CUL-SYN150', 'Synthetic Manager', 'General Manager', 'sports-figure', '', 25), 'Sports')], [['Synthetic Manager', 'sports-figure']]);
  check('engine.315: the bridge\'s copied "sports-figure" on a sports-figure row → no rewrite to athlete', catCells(d3) === '', catCells(d3));
  const d4 = run([dom(row('CUL-SYN160', 'Synthetic Cook', 'Heritage Director', 'unknown', '', 20), 'Other')], [['Synthetic Cook', 'chef']]);
  check('engine.315: an unknown category is filled when the role word classifies (chef / Culinary)', catCells(d4) === '2:chef,2:Culinary', catCells(d4));
  const d5 = run([dom(row('CUL-SYN170', 'Synthetic Blank', 'Celebrity', '', '', 20), '')], [['Synthetic Blank', 'Celebrity']]);
  check('engine.315: a blank category and a role word that does not classify → nothing written (no unknown / Other)', catCells(d5) === '', catCells(d5));
  const d6 = run([dom(row('CUL-SYN180', 'Painter Synthia Arden', 'Painter', '', 'POP-99101', 30), '')], [['Synthia Arden', 'dynasty']]);
  check('engine.315: POPID path, blank category → filled from the row\'s own RoleType ("Painter" → artist), never the caller\'s dynasty word',
    d6.returned[0] === 'CUL-SYN180' && catCells(d6) === '2:artist,2:Arts', catCells(d6));

  // engine.314: a same-Cycle repeat of a new entity keeps the CREATE row's calendar columns (live header)
  const cal = { holiday: 'Thanksgiving', holidayPriority: 'major', sportsSeason: 'mid-season' };
  const e1 = run([], [['Synthetic Newcomer', 'artist'], ['Synthetic Newcomer', 'artist']], null, cal);
  const ap1 = e1.appends.length === 1 ? e1.appends[0].values[0] : [];
  check('engine.314: a new entity twice in one Cycle → one append, MediaCount 2, Holiday / HolidayPriority / SportsSeason as CREATE wrote them',
    e1.appends.length === 1 && ap1[C('MediaCount') - 1] === 2 && ap1[C('Holiday') - 1] === 'Thanksgiving' &&
    ap1[C('HolidayPriority') - 1] === 'major' && ap1[C('SportsSeason') - 1] === 'mid-season',
    JSON.stringify({ n: e1.appends.length, cal: ap1.slice(17) }));
  // engine.362 retired the v2.2 header (FirstSeenHoliday / LastSeenHoliday / CalendarContext); the live tab carries
  // Holiday / HolidayPriority / SportsSeason, which the case above checks. The v2.2 repeat-write case is gone with it.
}

console.log('engine.312 — synthetic, non-canon: fame from the paper (real citation pass, ladder floor, fade, sightings, one flush)');
{
  const CH = ['Timestamp', 'CUL-ID', 'Name', 'RoleType', 'FameCategory', 'CulturalDomain', 'Status', 'UniverseLinks',
    'FirstSeenCycle', 'LastSeenCycle', 'MediaCount', 'FameScore', 'TrendTrajectory', 'FirstRefSource', 'MediaSpread',
    'CityTier', 'Neighborhood', 'Holiday', 'HolidayPriority', 'SportsSeason'];
  const C = n => CH.indexOf(n) + 1;
  const crow = (id, name, pop, fame, last) => ['C100', id, name, 'artist', 'artist', 'Arts', 'Active', pop, 100, last, 3, fame, 'stable', '', 1, 'Local', '', '', '', ''];
  const UH = ['Timestamp', 'Cycle', 'CitizenName', 'UsageType', 'Context', 'Reporter', 'Processed', 'Sentiment'];
  const LH = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'UsageCount', 'Status', 'LifeHistory', 'LastUpdated', 'Neighborhood', 'Famous', 'RoleType'];
  const lrow = (pop, first, last, use, famous) => [pop, first, last, 4, 'ENGINE', use, 'Active', '', '', 'Downtown', famous || '', 'Painter'];
  let ids = 0;
  const fsb = vm.createContext({ Logger: { log: () => {} }, Math, String, Number, Array, Object, JSON, Date,
    safeRand_: () => () => 0.5, getCoreSimNeighborhoods_: () => ['Downtown'], hoodNamesWithScene_: () => [],
    shortId_: () => 'e312n' + (++ids), inWorldStamp_: () => 'C113', recordRipple_: () => {} });
  ['utilities/writeIntents.js', 'phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js',
    'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js', 'phase01-config/advanceSimulationCalendar.js',
    'phase05-citizens/processAdvancementIntake.js'].forEach(f => load(fsb, f));
  const tab = (rows) => {
    const v = rows.map(r => r.slice());
    return { v, getDataRange: () => ({ getValues: () => v.map(r => r.slice()) }), getLastRow: () => v.length,
      getLastColumn: () => Math.max(...v.map(r => r.length)),
      getRange: (r, c, nr, nc) => ({ getValues: () => v.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))),
        getValue: () => (v[r - 1] || [])[c - 1], setValue: x => { (v[r - 1] = v[r - 1] || [])[c - 1] = x; } }),
      appendRow: row => { v.push(row.slice()); } };
  };
  const world = () => {
    const cul = tab([CH].concat([
      crow('CUL-E1', 'Muralist Synthia Arden', 'POP-99101', 40, 100),   // r2: paper +5 −2, sighted C100 but named C112 (engine.405: no fade), two sightings
      crow('CUL-E2', 'Synthor Bell', 'POP-99102', 99, 112),              // r3: paper +5, a sighting → 105 → the cap
      crow('CUL-E3', 'Synthetic Famous', 'POP-99104', 20, 112),          // r4: held as Famous → the 25 floor
      crow('CUL-E4', 'Synthetic Low', 'POP-99105', 1, 112)               // r5: paper −2 → clamp 0
    ]));
    const use = tab([UH].concat([
      ['C110', 110, 'Synthia Arden', 'mentioned', 'a delayed Cycle', 'R', '', 'positive'],   // +5 (an older pending Cycle counts)
      ['C112', 112, 'Synthia Arden', 'quoted', 'q', 'R', '', 'negative'],                    // −2
      ['C112', 112, 'Synthia Arden', 'byline-landed', 'own', 'Synthia Arden', '', ''],       // own work 0
      ['C112', 112, 'Synthia Arden', 'family-own-words', 'page', '', '', ''],               // family 0
      ['C112', 112, 'Synthia Arden', 'POP-99101', 'shifted', '', '', ''],                   // off-list (a POPID in the type cell) 0
      ['C112', 112, 'Synthea Twin', 'mentioned', 'amb', 'R', '', 'positive'],                // ambiguous name → nothing, counted
      ['C112', 112, 'Synthor Bell', 'featured', 'f', 'R', '', 'positive'],                   // +5
      ['C112', 112, 'Synthetic Low', 'mentioned', 'm', 'R', '', 'negative'],                 // −2
      ['C100', 100, 'Synthetic Newstar', 'mentioned', 'old', 'R', 'Y', 'positive'],          // processed: record 5, no credit tonight
      ['C112', 112, 'Synthetic Newstar', 'quoted', 'new', 'R', '', ''],                      // +1, no CUL row → counted; record 6
      ['C100', 100, 'Synthetic Rostered', 'mentioned', 'old', 'R', 'Y', 'positive']          // record 5
    ]));
    // the Phase-11 media-room copy: Source named, no print → 0 (the column is armed on the first pass)
    use.v[0][8] = 'Source';
    use.v.push(['C112', 112, 'Synthia Arden', 'mentioned', 'media room', 'R', '', 'positive', 'media-room']);
    const ledger = { headers: LH.slice(), dirty: false, rows: [
      lrow('POP-99101', 'Synthia', 'Arden', 4), lrow('POP-99102', 'Synthor', 'Bell', 4), lrow('POP-99104', 'Synthetic', 'Famous', 30, 'C100'),
      lrow('POP-99105', 'Synthetic', 'Low', 2), lrow('POP-99106', 'Synthea', 'Twin', 1), lrow('POP-99107', 'Synthea', 'Twin', 1),
      lrow('POP-99108', 'Synthetic', 'Newstar', 2), lrow('POP-99109', 'Synthetic', 'Rostered', 40), lrow('POP-99110', 'Synthetic', 'Quiet', 26, 'C100')] };
    fsb.ensureCulturalLedger_ = () => cul;
    const ctx = { summary: { cycleId: 113, economicMood: 50 }, config: {}, ledger,
      ss: { getSheetByName: n => n === 'Cultural_Ledger' ? cul : n === 'Citizen_Media_Usage' ? use : null } };
    return { ctx, cul, use };
  };
  const updatesOf = ctx => (ctx.persist ? ctx.persist.updates : []);
  const fameCells = ctx => updatesOf(ctx).filter(u => u.kind === 'cell' && u.address.col === C('FameScore'));
  const byRow = ctx => fameCells(ctx).map(u => u.address.row + ':' + u.values[0][0]).sort().join();
  const appendsOf = ctx => ctx.persist.updates.filter(u => u.kind === 'append' && u.tab === 'Cultural_Ledger').map(u => u.values[0]);

  // ── the whole Cycle in phase order ──
  const w = world();
  const pm = fsb.processMediaUsage_(w.ctx, 'C113', 113);
  fsb.applyTierLadderState_(w.ctx, 113);
  const noFameYet = fameCells(w.ctx).length === 0;
  fsb.decayCulturalFame_(w.ctx);
  for (const n of ['Synthia Arden', 'Synthia Arden', 'Synthor Bell', 'Synthetic Rostered', 'Synthetic Newstar', 'Synthetic Newstar '])
    fsb.registerCulturalEntity_(w.ctx, n, 'artist', 'SystemEngine', '', 'sighting');
  const flushed = fsb.flushCulturalFame_(w.ctx);
  const ap = appendsOf(w.ctx);
  const apBy = name => ap.filter(r => r[C('Name') - 1] === name);
  check('engine.312: nothing writes FameScore before the flush (Phase 5 and the ladder only accumulate)', noFameYet);
  check('engine.312: one FameScore intent per touched row — r2 40 +5 −2 +2 sightings = 45 (engine.405: named C112, no fade); r3 99 +5 +1 → 100 (cap); r4 20 → 25 (famous floor); r5 1 −2 → 0',
    byRow(w.ctx) === '2:45,3:100,4:25,5:0' && fameCells(w.ctx).length === 4, byRow(w.ctx));
  check('engine.312: credits counted — 4 rows credited, 1 with no row (Newstar), 1 unresolved (the ambiguous twin); own work / family / off-list / media-room add nothing',
    pm.paperFame === 4 && pm.paperFameNoRow === 1 && pm.paperFameUnresolved === 1, JSON.stringify(pm));
  check('engine.312: the whole-tab record (Processed or not) — Newstar 5 + 1 = 6, Rostered 5, Arden +3 (media-room 0)',
    w.ctx.summary.paperFameByPop['POP-99108'] === 6 && w.ctx.summary.paperFameByPop['POP-99109'] === 5 && w.ctx.summary.paperFameByPop['POP-99101'] === 3,
    JSON.stringify(w.ctx.summary.paperFameByPop));
  const ns = apBy('Synthetic Newstar'), ro = apBy('Synthetic Rostered'), qu = apBy('Synthetic Quiet');
  check('engine.312: a new row starts at its paper record + tonight\'s sightings — Newstar 6 + 2 = 8; the whitespace alias is a repeat by POPID, not a twin row',
    ns.length === 1 && ap.length === 3 && ns[0][C('FameScore') - 1] === 8 && ns[0][C('MediaCount') - 1] === 2 && ns[0][C('UniverseLinks') - 1] === 'POP-99108',
    JSON.stringify(ap.map(r => [r[2], r[9], r[10], r[11]])));
  check('engine.312: a roster create then a sighting the same Cycle → one row, the sighting counted (MediaCount 1, LastSeen 113), 5 + 1 lifted to the famous floor 25',
    ro.length === 1 && ro[0][C('MediaCount') - 1] === 1 && ro[0][C('LastSeenCycle') - 1] === 113 && ro[0][C('FameScore') - 1] === 25,
    JSON.stringify(ro.map(r => [r[9], r[10], r[11]])));
  check('engine.312: a roster create never sighted marks no sighting (LastSeenCycle blank, MediaCount 0) and starts at the famous floor 25',
    qu.length === 1 && qu[0][C('LastSeenCycle') - 1] === '' && qu[0][C('MediaCount') - 1] === 0 && qu[0][C('FameScore') - 1] === 25 && qu[0][C('FirstRefSource') - 1] === 'engine.118',
    JSON.stringify(qu.map(r => [r[9], r[10], r[11], r[13]])));
  const processedMarks = w.ctx.persist.updates.filter(u => u.kind === 'cell' && u.tab === 'Citizen_Media_Usage');
  check('engine.312: every pending usage row still gets its Processed mark (UsageCount path unchanged)', processedMarks.length === 10, String(processedMarks.length));
  check('engine.312: the flush reports its counts on the summary', flushed.touched === 4 && flushed.written === 4 && flushed.pending === 3 && w.ctx.summary.culturalFameFlush === flushed, JSON.stringify(flushed));
  // engine.392 (G-EC58): the two rows that moved with no sighting get trend / tier from the final score; spread and FirstRefSource never
  const derivedCols = [C('TrendTrajectory'), C('MediaSpread'), C('CityTier'), C('FirstRefSource')];
  const dOf = (ctx, row) => updatesOf(ctx).filter(u => u.kind === 'cell' && u.tab === 'Cultural_Ledger' && u.address.row === row && derivedCols.includes(u.address.col))
    .map(u => CH[u.address.col - 1] + '=' + u.values[0][0]).join();
  check('engine.392: unsighted moves refresh — r4 floor 20 -> 25 TrendTrajectory rising (tier stays Local, no cell); r5 1 -> 0 cooling; no MediaSpread / FirstRefSource; derivedUnsighted 2',
    dOf(w.ctx, 4) === 'TrendTrajectory=rising' && dOf(w.ctx, 5) === 'TrendTrajectory=cooling' && flushed.derivedUnsighted === 2,
    JSON.stringify({ r4: dOf(w.ctx, 4), r5: dOf(w.ctx, 5), f: flushed }));
  {
    // net zero, clamp at 100, clamp at 0, floor already met: touched but not moved -> no write on the derived columns, no FameScore
    const z = world();
    z.cul.v[2][C('FameScore') - 1] = 100;   // r3 at the cap
    z.cul.v[3][C('FameScore') - 1] = 30;    // r4 above the floor
    z.cul.v[4][C('FameScore') - 1] = 0;     // r5 at 0
    fsb.culturalFameAddPaper_(z.ctx, 'POP-99101', 1); fsb.culturalFameAddScandal_(z.ctx, 'POP-99101', -1);   // r2 net zero
    fsb.culturalFameAddPaper_(z.ctx, 'POP-99102', 5);                                                      // r3 105 -> 100 = base
    fsb.culturalFameMarkFloor_(z.ctx, 'POP-99104');                                                        // r4 30, floor met
    fsb.culturalFameAddScandal_(z.ctx, 'POP-99105', -2);                                                   // r5 0 - 2 -> 0 = base
    const zf = fsb.flushCulturalFame_(z.ctx);
    check('engine.392: touched but unmoved (net zero, clamp 100, clamp 0, floor met) -> no FameScore and no trend / spread / tier / FirstRefSource cell',
      zf.touched === 4 && fameCells(z.ctx).length === 0 && [2, 3, 4, 5].every(r => dOf(z.ctx, r) === '') && !zf.derived && !zf.derivedUnsighted,
      JSON.stringify({ zf, cells: [2, 3, 4, 5].map(r => dOf(z.ctx, r)) }));
  }
  check('engine.312: the Source header self-armed nothing new (already present); MediaCount on r2 is 3 + 2 sightings',
    w.use.v[0].filter(h => h === 'Source').length === 1 &&
    w.ctx.persist.updates.some(u => u.kind === 'cell' && u.address.row === 2 && u.address.col === C('MediaCount') && u.values[0][0] === 5));

  // ── R2.1(d): the Famous phase throws after the fade — the separate flush still persists the paper credit ──
  const f = world();
  fsb.processMediaUsage_(f.ctx, 'C113', 113);
  try { fsb.decayCulturalFame_(f.ctx); throw new Error('synthetic Famous-phase failure'); } catch (e) { /* safePhaseCall_ logs and moves on */ }
  fsb.flushCulturalFame_(f.ctx);
  check('engine.312 (R2.1 d): a Famous-phase throw → the flush still writes the paper (r2 40 +3 = 43 — engine.405: named C112, no fade; the fade\'s own case is in paperMentionFade.test.js; r3 → 100, r5 → 0)',
    byRow(f.ctx) === '2:43,3:100,5:0', byRow(f.ctx));
  const src2 = fs.readFileSync(path.join(ROOT, 'phase01-config/godWorldEngine2.js'), 'utf8');
  // engine.391 D3: Phase7-Scandal sits between them (its fame hit lands in the same flush); nothing else may
  const order = src2.match(/safePhaseCall_\(ctx, 'Phase7-Famous'[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*safePhaseCall_\(ctx, 'Phase7-Scandal', function\(\) \{ rollCitizenScandals_\(ctx\); \}\);\n(?:\s*\/\/[^\n]*\n)*\s*safePhaseCall_\(ctx, 'Phase7-FameFlush', function\(\) \{ flushCulturalFame_\(ctx\); \}\);/g) || [];
  check('engine.312 (R2.1 d) + engine.391: Phase7-FameFlush is its own phase right after Phase7-Famous and Phase7-Scandal at both entry points', order.length === 2, String(order.length));

  // ── caller orders on one existing row: roster then sighting, sighting then roster → +1 and one set of sighting marks either way ──
  for (const seq of [['roster', 'sighting'], ['sighting', 'roster']]) {
    const o = world();
    for (const cause of seq) fsb.registerCulturalEntity_(o.ctx, 'Synthor Bell', 'artist', 'SystemEngine', '', cause);
    fsb.flushCulturalFame_(o.ctx);
    const mcs = o.ctx.persist.updates.filter(u => u.kind === 'cell' && u.address.col === C('MediaCount'));
    const ls = o.ctx.persist.updates.filter(u => u.kind === 'cell' && u.address.col === C('LastSeenCycle'));
    check('engine.312: ' + seq.join(' → ') + ' on an existing row → FameScore 99 + 1 = 100, MediaCount 4, one LastSeenCycle 113',
      byRow(o.ctx) === '3:100' && mcs.length === 1 && mcs[0].values[0][0] === 4 && ls.length === 1 && ls[0].values[0][0] === 113,
      JSON.stringify({ f: byRow(o.ctx), mc: mcs.map(u => u.values[0][0]), ls: ls.map(u => u.values[0][0]) }));
  }
  {
    const o = world();
    fsb.registerCulturalEntity_(o.ctx, 'Synthor Bell', 'artist', 'engine.118', '', 'roster');
    fsb.flushCulturalFame_(o.ctx);
    check('engine.312: a roster call alone on an existing row → no FameScore change, no LastSeenCycle, no MediaCount, no helper writes',
      fameCells(o.ctx).length === 0 && !updatesOf(o.ctx).some(u => u.kind === 'cell' && [C('LastSeenCycle'), C('MediaCount')].includes(u.address.col)) &&
      !updatesOf(o.ctx).some(u => u.kind === 'cell' && [C('TrendTrajectory'), C('MediaSpread'), C('CityTier'), C('FirstRefSource')].includes(u.address.col)));   // engine.392: intents, not the fake sheet
  }

  // ── codex diff gate 1 folds ──
  // §1(b): a famous citizen with no PERSONAL row — dynasty-only, a foreign same-name row, an unlinked same-name row
  {
    const g = world();
    g.cul.v.push(crow('CUL-E5', 'The Quiet Family', 'POP-99110', 80, 112));            // r6: dynasty linking Synthetic Quiet
    g.cul.v[5][C('FameCategory') - 1] = 'dynasty'; g.cul.v[5][C('RoleType') - 1] = 'Institution';   // v[5] = sheet row 6
    g.cul.v.push(crow('CUL-E6', 'Synthetic Rostered', 'POP-99999', 60, 112));          // r7: same name, linked to another citizen
    g.cul.v.push(crow('CUL-E7', 'Synthetic Unlinked', '', 12, 112));                    // r8: same name, links nobody
    g.ctx.ledger.rows.push(lrow('POP-99111', 'Synthetic', 'Unlinked', 30, 'C100'));
    fsb.processMediaUsage_(g.ctx, 'C113', 113);
    fsb.applyTierLadderState_(g.ctx, 113);
    fsb.flushCulturalFame_(g.ctx);
    const apG = appendsOf(g.ctx), nm = n => apG.filter(r => r[C('Name') - 1] === n);
    const cells8 = updatesOf(g.ctx).filter(u => u.kind === 'cell' && u.tab === 'Cultural_Ledger' && u.address.row === 8);
    check('engine.312 (gate 1 §1b): dynasty-only famous citizen → their own roster row at the floor 25; the dynasty row untouched',
      nm('Synthetic Quiet').length === 1 && nm('Synthetic Quiet')[0][C('FameScore') - 1] === 25 && !fameCells(g.ctx).some(u => u.address.row === 6),
      JSON.stringify(apG.map(r => [r[2], r[11]])));
    check('engine.312 (gate 1 §1b): a same-name row linked to another citizen is not theirs — a new roster row (floor 25); the foreign row gets no write',
      nm('Synthetic Rostered').length === 1 && nm('Synthetic Rostered')[0][C('UniverseLinks') - 1] === 'POP-99109' && nm('Synthetic Rostered')[0][C('FameScore') - 1] === 25 &&
      !updatesOf(g.ctx).some(u => u.kind === 'cell' && u.tab === 'Cultural_Ledger' && u.address.row === 7), JSON.stringify(cells8));
    check('engine.312 (gate 1 §1b): an unlinked same-name row is claimed — UniverseLinks backfilled, floored 12 → 25, no new row, no sighting marks',
      nm('Synthetic Unlinked').length === 0 && cells8.some(u => u.address.col === C('UniverseLinks') && u.values[0][0] === 'POP-99111') &&
      cells8.some(u => u.address.col === C('FameScore') && u.values[0][0] === 25) && !cells8.some(u => [C('LastSeenCycle'), C('MediaCount')].includes(u.address.col)),
      JSON.stringify(cells8.map(u => [u.address.col, u.values[0][0]])));
  }
  // gate 2 §1: a same-name dynasty / institution row is never a famous citizen's personal row — linked to them or unlinked
  {
    const g2 = world();
    g2.cul.v.push(crow('CUL-E8', 'Synthetic Heir', 'POP-99112', 80, 112));   // r6: same name, linked to the citizen, an institution
    g2.cul.v[5][C('FameCategory') - 1] = 'dynasty'; g2.cul.v[5][C('RoleType') - 1] = 'Institution';
    g2.cul.v.push(crow('CUL-E9', 'Synthetic Lone', '', 70, 112));            // r7: same name, unlinked, an institution
    g2.cul.v[6][C('RoleType') - 1] = 'Institution';
    g2.ctx.ledger.rows.push(lrow('POP-99112', 'Synthetic', 'Heir', 30, 'C100'), lrow('POP-99113', 'Synthetic', 'Lone', 30, 'C100'));
    fsb.processMediaUsage_(g2.ctx, 'C113', 113);
    fsb.applyTierLadderState_(g2.ctx, 113);
    fsb.flushCulturalFame_(g2.ctx);
    const ap2 = appendsOf(g2.ctx), nm2 = n => ap2.filter(r => r[C('Name') - 1] === n);
    check('engine.312 (gate 2 §1): famous citizens whose only same-name rows are institutions (one linked to them, one unlinked) each get their own roster row at the floor 25; neither institution row is written',
      nm2('Synthetic Heir').length === 1 && nm2('Synthetic Heir')[0][C('FameScore') - 1] === 25 && nm2('Synthetic Heir')[0][C('UniverseLinks') - 1] === 'POP-99112' &&
      nm2('Synthetic Lone').length === 1 && nm2('Synthetic Lone')[0][C('FameScore') - 1] === 25 &&
      !updatesOf(g2.ctx).some(u => u.kind === 'cell' && u.tab === 'Cultural_Ledger' && (u.address.row === 6 || u.address.row === 7)),
      JSON.stringify({ ap: ap2.map(r => [r[2], r[7], r[11]]), cells: updatesOf(g2.ctx).filter(u => u.tab === 'Cultural_Ledger' && u.kind === 'cell').map(u => [u.address.row, u.address.col, u.values[0][0]]) }));
  }
  // §2: one flush a Cycle; a row whose intent fails is named and the rest still flush; a malformed tab fails closed
  {
    const r1 = world();
    fsb.processMediaUsage_(r1.ctx, 'C113', 113);
    const first = fsb.flushCulturalFame_(r1.ctx), n1 = fameCells(r1.ctx).length;
    const second = fsb.flushCulturalFame_(r1.ctx);
    check('engine.312 (gate 1 §2): a second flush queues nothing and returns the first counts', second === first && fameCells(r1.ctx).length === n1 && n1 === 3, String(n1));
    const r2 = world();
    fsb.processMediaUsage_(r2.ctx, 'C113', 113);
    const realQ = fsb.queueCellIntent_;
    fsb.queueCellIntent_ = function (ctx, tabName, row) { if (tabName === 'Cultural_Ledger' && row === 3) throw new Error('synthetic intent failure'); return realQ.apply(null, arguments); };
    let msg = '';
    try { fsb.flushCulturalFame_(r2.ctx); } catch (e) { msg = e.message; }
    fsb.queueCellIntent_ = realQ;
    check('engine.312 (gate 1 §2): one row\'s intent fails → the flush still writes the others, then throws naming the row and the score it was owed',
      /row 3 owed 100 \(was 99\)/.test(msg) && /row 3 derived cells/.test(msg) && byRow(r2.ctx) === '2:43,5:0', msg + ' | ' + byRow(r2.ctx));   // engine.392: r3 99 -> 100 is a move, so its derived cells are owed too
    const r3 = world();
    r3.cul.v[0][C('FameScore') - 1] = 'Fame';
    let msg3 = '';
    try { fsb.processMediaUsage_(r3.ctx, 'C113', 113); } catch (e) { msg3 = e.message; }
    check('engine.312 (gate 1 §2): a Cultural_Ledger header without FameScore → the pass throws before any Processed mark',
      /lacks FameScore/.test(msg3) && !updatesOf(r3.ctx).some(u => u.tab === 'Citizen_Media_Usage'), msg3);
  }
  // R2.1(d) through the real safePhaseCall_ (extracted from godWorldEngine2.js): a Famous throw is logged; the next phase flushes
  {
    const gw = fs.readFileSync(path.join(ROOT, 'phase01-config/godWorldEngine2.js'), 'utf8');
    const grab = name => { const i = gw.indexOf('function ' + name + '('); let d = 0, j = gw.indexOf('{', i); for (; j < gw.length; j++) { if (gw[j] === '{') d++; else if (gw[j] === '}' && --d === 0) break; } return gw.slice(i, j + 1); };
    const errs = [];
    fsb.logEngineError_ = (ctx, phase, e) => errs.push(phase + ': ' + e.message);
    vm.runInContext(grab('recordPhaseTiming_') + '\n' + grab('safePhaseCall_'), fsb);
    const t = world();
    fsb.safePhaseCall_(t.ctx, 'Phase5-Advancement', () => fsb.processMediaUsage_(t.ctx, 'C113', 113));
    fsb.safePhaseCall_(t.ctx, 'Phase7-Famous', () => { fsb.decayCulturalFame_(t.ctx); throw new Error('synthetic Famous failure'); });
    const ok = fsb.safePhaseCall_(t.ctx, 'Phase7-FameFlush', () => fsb.flushCulturalFame_(t.ctx));
    check('engine.312 (R2.1 d, real safePhaseCall_): Famous throws and is logged; Phase7-FameFlush still persists the paper (r2 43 — engine.405: named C112, no fade; r3 100, r5 0)',
      ok === true && errs.length === 1 && /Phase7-Famous: synthetic/.test(errs[0]) && byRow(t.ctx) === '2:43,3:100,5:0', JSON.stringify(errs) + ' ' + byRow(t.ctx));
  }
  // §4: the manual operator path writes direct — existing cells, and a pending CREATE appended and read back
  {
    const m = world();
    m.ctx.manualRun = true;
    fsb.processMediaUsage_(m.ctx, 'C113', 113);
    fsb.applyTierLadderState_(m.ctx, 113);
    const before = m.cul.v.length;
    fsb.flushCulturalFame_(m.ctx);
    const added = m.cul.v.slice(before);
    check('engine.312 (gate 1 §4): manual run → r2 written 43 direct, r4 floored 25 direct, both roster rows appended (floor 25), no FameScore intents',
      m.cul.v[1][C('FameScore') - 1] === 43 && m.cul.v[3][C('FameScore') - 1] === 25 && added.length === 2 &&
      added.every(r => r[C('FameScore') - 1] === 25) && fameCells(m.ctx).length === 0,
      JSON.stringify({ r2: m.cul.v[1][C('FameScore') - 1], r4: m.cul.v[3][C('FameScore') - 1], added: added.map(r => [r[2], r[11]]) }));
    const cell = (r, n) => m.cul.v[r - 1][C(n) - 1];
    check('engine.392: manual run refreshes moved rows direct — r2 43 rising / Regional, r3 100 stable / Regional, r4 25 rising / Local, r5 0 cooling / Local; spread held; no derived intents',
      cell(2, 'TrendTrajectory') === 'rising' && cell(2, 'CityTier') === 'Regional' && cell(3, 'TrendTrajectory') === 'stable' && cell(3, 'CityTier') === 'Regional' &&
      cell(4, 'TrendTrajectory') === 'rising' && cell(4, 'CityTier') === 'Local' && cell(5, 'TrendTrajectory') === 'cooling' && cell(5, 'CityTier') === 'Local' &&
      [2, 3, 4, 5].every(r => cell(r, 'MediaSpread') === 1) &&
      !updatesOf(m.ctx).some(u => u.kind === 'cell' && [C('TrendTrajectory'), C('MediaSpread'), C('CityTier')].includes(u.address.col)),
      JSON.stringify([2, 3, 4, 5].map(r => [cell(r, 'FameScore'), cell(r, 'TrendTrajectory'), cell(r, 'CityTier'), cell(r, 'MediaSpread')])));
  }

  // ── the one record rule ──
  const D = fsb.paperFameDelta_;
  check('engine.312 R1: +5 / +1 / +1 (blank) / −2; own work, family, journalist, legacy byline, off-list 0; a named non-print source 0; print counts',
    D('mentioned', 'positive', '') === 5 && D('quoted', 'neutral', '') === 1 && D('featured', '', '') === 1 && D('referenced', 'negative', '') === -2 &&
    D('new_citizen', '', '') === 1 && D('existing_new_role', '', '') === 1 && D('byline-landed', 'positive', '') === 0 && D('byline-published', '', '') === 0 &&
    D('journalist', '', '') === 0 && D('byline', '', '') === 0 && D('family-own-words', '', '') === 0 && D('POP-00034', '', '') === 0 && D('', '', '') === 0 &&
    D('mentioned', 'positive', 'media-room') === 0 && D('mentioned', 'positive', 'print') === 5 && D(' Mentioned ', ' POSITIVE ', '') === 5);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
