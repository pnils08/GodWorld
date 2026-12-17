/**
 * applyBusinessDynamics.test.js — engine.96 Task 9 (Task 5 scope). Node-only.
 * Run: node phase05-citizens/applyBusinessDynamics.test.js
 */
'use strict';
global.Logger = { log: () => {} };
// seedUnit_ lives in generationalWealthEngine.js (shared Apps Script scope) — same hash here
global.seedUnit_ = function (s) { var h = 2166136261; s = String(s || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h % 10000) / 10000; };
let ranges = [], ensures = [];
global.queueEnsureTabIntent_ = (ctx, tab, headers, reason, domain, priority) => ensures.push({ tab, headers, priority });
global.queueRangeIntent_ = (ctx, tab, r, c, values, reason, domain, priority) => ranges.push({ tab, r, c, values, reason, domain, priority });
// pressureBar_ lives in utilities/citizenDialMap.js (shared Apps Script scope) — engine.178 owner dial gates read it
global.pressureBar_ = require('../utilities/citizenDialMap').pressureBar_;
// MINT_GAME_TEAMS_ lives in processAdvancementIntake.js (shared Apps Script scope) — the same two rows here (engine.356 bizIsFranchise_)
global.MINT_GAME_TEAMS_ = [[/\bOaks\b/, 'BIZ-00074'], [/\bOakland (?:A['’]s|As|Athletics)\b/, 'BIZ-00005']];
// engine.295 Task 3b: CLUB_BOOKS_ / clubBooks_ live in generationalWealthEngine.js (shared Apps Script scope) — the real two, read from that file
{
  const gwSrc = require('fs').readFileSync(require('path').join(__dirname, 'generationalWealthEngine.js'), 'utf8');
  (0, eval)(gwSrc.match(/var CLUB_BOOKS_ = \{[\s\S]*?\n\};\n/)[0] + gwSrc.match(/function clubBooks_\([\s\S]*?\n\}\n/)[0]);
}
// engine.386: businessTaxRateToday_ and postTreasuryRevenue_ live in applyInitiativeImplementationEffects.js (shared Apps
// Script scope; the real pair is run against this step in scripts/cityRevenue.test.js). Here the rate is a switch.
let taxRateToday = 0, treasuryPosts = [], treasuryPostFails = false;
global.businessTaxRateToday_ = () => taxRateToday;
global.postTreasuryRevenue_ = (ctx, cp, amt, note, allowZero) => { if (treasuryPostFails) return null; treasuryPosts.push({ cp, amt, note, allowZero }); return [ctx.summary.cycleId, 'REVENUE', amt, cp, 0, note]; };
const mod = require('./applyBusinessDynamics');
const fs = require('fs'), path = require('path');
let passed = 0, failed = 0;
// A git object missing here (a shallow clone, a squashed branch) skips the comparisons it feeds, visibly; every other assert runs.
function gitShowOrNull(hash, rel) {
  try { return require('child_process').execSync('git show ' + hash + ':' + rel, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; }
}
function skipNoGit(hash, what) { console.log('  SKIP (git object ' + hash + ' not available): ' + what); }
function assert(label, cond, detail) { if (cond) { console.log(`  ok   ${label}`); passed++; } else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; } }

// the signed Task 3 table, as the self-arm seeds it
const CFG = { bizShipEchoShare: 0.15, bizDeclineStreak: 4, bizDriftMaxUp: 1.0, bizDriftMaxDown: 1.0, bizGrowthCeil: 40, bizGrowthFloor: -10, bizNoiseBound: 0.25, bizCoverageUnit: 0.1, bizVitalityGain: 0.15, bizSuccessWindow: 3, bizSuccessVitalityHigh: 9.0, bizSuccessApprovalHigh: 85, bizSuccessPenalty: 0.3, bizDisruptBaseChance: 2, bizDisruptSuccessMult: 3, bizDisruptShock: 2.0, bizClosureStreak: 8, bizClosureRevenueFloorPct: 40, bizEventShockScale: 1.0, bizVol_faith: 0.5, bizVol_retail: 1.2, bizVol_food: 1.3, bizVol_health: 0.7, bizVol_tech: 1.5, bizVol_professional: 0.8, bizVol_construction: 1.1, bizVol_arts: 1.2, bizVol_education: 0.6, bizVol_default: 1.0,
  bizInitiativeStallDrag: 0.5,   // engine.250, builder-ruled half weight
  bizSportsWeekPp: 2.0,          // engine.205 slice D
  bizSettleRate: 0.05, bizSettleMinStaff: 1000, /* engine.356, as ENGINE96_CONFIG_SEEDS seeds them */ bizHoodSpan: 5, bizHoodPull: 0.2, bizHoodMaxPp: 1.5, bizEventCap: 1.0, bizWeatherPp: 1.0, bizClassMiddle_arts: 5.14, bizClassMiddle_construction: 9.02, bizClassMiddle_default: 4.03, bizClassMiddle_education: 0.67, bizClassMiddle_faith: 3.99, bizClassMiddle_food: 5.52, bizClassMiddle_health: 2.42, bizClassMiddle_professional: 6.42, bizClassMiddle_retail: 4.11, bizClassMiddle_tech: 11.59, bizHoodWeight_vitality: 1, bizHoodUnit_vitality: 8, bizHoodWeight_sentiment: 1, bizHoodUnit_sentiment: 0.35, bizHoodWeight_crime: 1, bizHoodUnit_crime: 0.2, bizHoodWeight_momentum: 1, bizHoodUnit_momentum: 5, bizHoodWeight_events: 1, bizHoodUnit_events: 5, bizHoodWeight_migration: 1, bizHoodUnit_migration: 5, bizHoodWeight_income: 1, bizHoodUnit_income: 80000, bizHoodWeight_boom: 1, bizHoodUnit_boom: 1,    // engine.193 (b)
  // engine.178 owner dial gates, as ensureEngine178Config_ seeds them
  dialOwnerStreakRoom: 1, dialOwnerDriveExpandMult: 1.25 };
const BL_H = ['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count', 'Avg_Salary', ' Annual_Revenue ', 'Growth_Rate ', 'Key_Personnel'];
const BL = [BL_H,
  ['BIZ-00001', 'Civis Systems', 'Civic Tech', 'West Oakland', 41, 230000, 60000000, '15%', 'Elias Varek (founder)'],
  ['BIZ-00002', 'Brie Bouquets', 'Retail & Food', 'Temescal', 5, 37000, 370000, 1, 'POP-00169 Brie Harris'],
  ['BIZ-00003', 'Firehouse 29', 'Education', 'West Oakland', 20, 76000, '', 1, ''],
  ['BIZ-00004', 'City Hall', 'Municipal Government', 'Downtown', 900, 90000, 230000000, 0, ''],
];
const CIV = [['OfficeId', 'Name', 'Approval'], ['MAYOR-01', 'Avery Santana', 95], ['COUNCIL-D1', 'X', 60]];
function ctxWith(o) {
  o = o || {};
  const bl = o.bl || BL.map(r => r.slice());
  return { config: Object.assign({ cycleCount: 110 }, o.cfg || CFG), summary: Object.assign({ cycleId: 110 }, o.S || {}),
    ss: { getSheetByName: (n) => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => bl }) } : n === 'Civic_Office_Ledger' ? { getDataRange: () => ({ getValues: () => o.civ || CIV }) } : null } };
}

console.log('parsing + classes');
assert('sector class: the 9 regex classes + default, retail before food', mod.bizSectorClass_('Retail & Food') === 'retail' && mod.bizSectorClass_('Civic Tech') === 'tech' && mod.bizSectorClass_('Cafe & Bakery') === 'food' && mod.bizSectorClass_('Municipal Government') === 'default' && mod.bizSectorClass_('Media & Journalism') === 'arts');
assert('growth parses whole percents, "15%", blank → 0', mod.bizParseGrowth_(15) === 15 && mod.bizParseGrowth_('15%') === 15 && mod.bizParseGrowth_('') === 0 && mod.bizParseGrowth_('x') === 0);
assert('revenue parses $ and commas; blank → null (no signal)', mod.bizParseRevenue_('$1,152,000') === 1152000 && mod.bizParseRevenue_('') === null);

console.log('config fail-loud');
{ let threw = ''; try { mod.bizDynamicsConfig_({ config: Object.assign({}, CFG, { bizVol_tech: '' }) }); } catch (e) { threw = e.message; } assert('a missing/blank key throws naming the key', /bizVol_tech/.test(threw), threw); }
assert('every required key present → numeric config', mod.bizDynamicsConfig_({ config: CFG }).bizVol_tech === 1.5);

console.log('the drift, one business');
{
  const biz = { id: 'BIZ-X', sector: 'Retail', hood: 'Temescal', growth: 2, revenue: 1000000 };
  const quiet = { chaosAtBusiness: false, chaosInHood: false, initiativeAdvanced: false, coverageDeviation: null, vitality: 6.0, vitalityMedian: 6.0, mayorApproval: 60 };
  const a = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, quiet, 110);
  const b = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, quiet, 110);
  assert('deterministic: same inputs, same output', JSON.stringify(a) === JSON.stringify(b));
  assert('quiet cycle at neutral vitality: only noise moves it, inside ±0.25×vol', Math.abs(a.drift) <= 0.25 * 1.2 + 1e-9 && a.parts.ev === 0 && a.parts.vit === 0 && a.parts.pressure === 0, JSON.stringify(a.parts));
  const hit = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, quiet, { chaosAtBusiness: -1, chaosInHood: -1, coverageDeviation: -0.1 }), 110);
  assert('events: chaos at the business + in the hood + bad press = −2.5 raw, capped at bizEventCap −1.0 (engine.356; was −2.0), drift clamped at −1.0', hit.parts.ev === -1.0 && hit.drift === -1.0 && hit.growth === 1.0 && hit.streak === 0, JSON.stringify(hit));
  const lift = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, quiet, { initiativeAdvanced: true, coverageDeviation: 0.2 }), 110);
  assert('an initiative landing + good press = +1.5 raw, capped at bizEventCap +1.0 before vol (engine.356), drift clamped +1.0', lift.parts.ev === 1.0 && lift.drift === 1.0);
  // engine.356: the hood term is a pull toward a resting level = class middle + hood score × span (5), a fifth of the gap a Cycle, capped ±1.5
  const hv = (g, score, mid) => mod.bizDriftOne_(CFG, Object.assign({}, biz, { growth: g }), { streak: 0, win: 0 }, Object.assign({}, quiet, { hoodScore: score, classMiddle: mid }), 110).parts.vit;
  assert('hood term: retail at 2, middle 4.11, hood +0.5 -> rest 6.61, pull 0.2 × 4.61 = 0.922', Math.abs(hv(2, 0.5, 4.11) - 0.922) < 1e-9, hv(2, 0.5, 4.11));
  assert('hood term: at its resting level the hood adds nothing (no ratchet)', Math.abs(hv(6.61, 0.5, 4.11)) < 1e-9, hv(6.61, 0.5, 4.11));
  assert('hood term: a weak hood pulls a high business down; capped at -1.5', Math.abs(hv(20, -0.4, 4.11) - -1.5) < 1e-9 && Math.abs(hv(4, -0.4, 4.11) - 0.2 * (4.11 - 2 - 4)) < 1e-9, hv(20, -0.4, 4.11) + ' / ' + hv(4, -0.4, 4.11));
  assert('hood term: no score or no class middle (City-wide, institution, franchise) contributes 0', hv(2, null, 4.11) === 0 && hv(2, 0.5, null) === 0);
  // civic.51 M18: a passed building motion raises the resting level by businessPp — the pull takes a fifth of it a Cycle
  const hb = (g, score, mid, pp) => mod.bizDriftOne_(CFG, Object.assign({}, biz, { growth: g }), { streak: 0, win: 0 }, Object.assign({}, quiet, { hoodScore: score, classMiddle: mid, businessPp: pp }), 110).parts.vit;
  assert('building motion: +2pp on the resting level adds exactly 0.2 × 2 to the hood term', Math.abs(hb(2, 0.5, 4.11, 2) - hv(2, 0.5, 4.11) - 0.4) < 1e-9, hb(2, 0.5, 4.11, 2));
  assert('building motion: a business with no hood pull (City-wide, institution, franchise) gets nothing', hb(2, null, 4.11, 2) === 0 && hb(2, 0.5, null, 2) === 0);
  assert('building motion: the hood term cap still holds', Math.abs(hb(0, 0.5, 4.11, 50) - 1.5) < 1e-9, hb(0, 0.5, 4.11, 50));
  assert('building motion: no businessPp is the old number exactly', hb(2, 0.5, 4.11, 0) === hv(2, 0.5, 4.11) && hb(2, 0.5, 4.11, undefined) === hv(2, 0.5, 4.11));
  { let g = 20; for (let c = 0; c < 200; c++) g = mod.bizDriftOne_(Object.assign({}, CFG, { bizNoiseBound: 0, bizDisruptBaseChance: 0 }), Object.assign({}, biz, { growth: g }), { streak: 0, win: 0 }, Object.assign({}, quiet, { hoodScore: 0.5, classMiddle: 4.11, vitality: 6.0 }), c + 1).growth;
    assert('200 quiet Cycles from 20: settles at the hood resting level 6.61 and holds (no walk)', Math.abs(g - 6.61) < 0.02, g); }
  const wx = (imp) => mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, quiet, { weatherImpact: imp }), 110).parts.ev;
  assert('weather: impact 1.33 costs a hood-following business 0.33 × bizWeatherPp; impact 1 or none costs nothing', Math.abs(wx(1.33) - -0.33) < 1e-9 && wx(1) === 0 && wx(null) === 0, wx(1.33));
  const mv = (pp, extra) => mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, quiet, extra || {}, { mayorVisit: pp }), 110).parts.ev;
  assert('civic.55 T3: the Mayor\'s visit adds its pp to the event term; none adds nothing', Math.abs(mv(0.5) - 0.5) < 1e-9 && mv(0) === 0, mv(0.5));
  assert('civic.55 T3: the visit stays inside bizEventCap', mv(5, { initiativeAdvanced: true }) === Number(CFG.bizEventCap), mv(5, { initiativeAdvanced: true }));
  const w1 = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 2 }, Object.assign({}, quiet, { vitality: 9.5, mayorApproval: 95 }), 110);
  const w0 = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 2 }, Object.assign({}, quiet, { vitality: 9.5, mayorApproval: 70 }), 110);
  assert('success pressure bites on the 3rd prosperous cycle (vitality ≥9 AND approval ≥85), resets when approval falls', w1.win === 3 && w1.parts.pressure === -0.3 && w0.win === 0 && w0.parts.pressure === 0);
  let hits = 0, hitsWin = 0; for (let c = 1; c <= 2000; c++) { if (mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, quiet, c).disrupted) hits++; if (mod.bizDriftOne_(CFG, biz, { streak: 0, win: 3 }, Object.assign({}, quiet, { vitality: 9.5, mayorApproval: 95 }), c).disrupted) hitsWin++; }
  assert('disruption is a seeded 2 % draw (≈40/2000), ×3 under the success window (≈120/2000)', hits > 20 && hits < 70 && hitsWin > 80 && hitsWin < 170, hits + ' / ' + hitsWin);
  const neg = mod.bizDriftOne_(CFG, { id: 'BIZ-N', sector: 'Retail', hood: 'T', growth: -0.5, revenue: 500000 }, { streak: 4, win: 0 }, quiet, 110);
  assert('distress streak counts consecutive negative-growth cycles; revenue follows growth/52', (neg.growth < 0 ? neg.streak === 5 : neg.streak === 0) && neg.revenue === Math.round(500000 * (1 + neg.growth / 100 / 52)));
  const fl = mod.bizDriftOne_(CFG, { id: 'BIZ-F', sector: 'Tech', hood: 'T', growth: -9.9, revenue: 1 }, { streak: 0, win: 0 }, Object.assign({}, quiet, { chaosAtBusiness: -1, chaosInHood: -1 }), 110);
  const ce = mod.bizDriftOne_(CFG, { id: 'BIZ-C', sector: 'Tech', hood: 'T', growth: 39.9, revenue: 1 }, { streak: 0, win: 0 }, Object.assign({}, quiet, { initiativeAdvanced: true, coverageDeviation: 0.1 }), 110);
  assert('floor −10 and ceiling 40 hold', fl.growth === -10 && ce.growth === 40);
  assert('blank revenue stays null (no signal) while growth still drifts', mod.bizDriftOne_(CFG, { id: 'BIZ-B', sector: 'Education', hood: 'T', growth: 1, revenue: null }, { streak: 0, win: 0 }, quiet, 110).revenue === null);
}

console.log('the pass over a ledger');
{
  ranges = [];
  const ctx = ctxWith({ S: { neighborhoodState: { Temescal: { retailVitality: 7.2 }, 'West Oakland': { retailVitality: 5.1 } }, chaosBusinessFold: { 'BIZ-00002': -1 }, initiativeNeighborhoodEffects: { Downtown: { traffic: 0.1 } }, editionSentimentBoost: 0.3, previousCycleState: { businessDynamics: { 'BIZ-00004': [2, 0] } } } });
  const out = mod.applyBusinessDynamics_(ctx);
  assert('4 rows walked; one range intent over Annual_Revenue..Growth_Rate (adjacent, trimmed headers), priority 90; engine.375: the Factors write arms its header at column 10', out.rows === 4 && ranges.length === 2 && ranges[1].r === 1 && ranges[1].c === 10 && ranges[1].values.length === 5 && ranges[1].values[0][0] === 'Factors' && ranges[0].tab === 'Business_Ledger' && ranges[0].r === 2 && ranges[0].c === 7 && ranges[0].values.length === 4 && ranges[0].values[0].length === 2 && ranges[0].priority === 90, JSON.stringify(ranges.map(x => [x.r, x.c, x.values.length])));
  const vals = ranges[0].values;
  assert('"15%" is written back as a number; growth moved on every row', typeof vals[0][1] === 'number' && vals.every((v, i) => v[1] !== mod.bizParseGrowth_(BL[i + 1][7])), JSON.stringify(vals));
  assert('blank revenue row keeps its blank cell', vals[2][0] === '' && out.blankRevenue === 1);
  assert('chaos fold key BIZ-00002::col reads as chaos at that business (its growth fell)', vals[1][1] < 1, JSON.stringify(vals[1]));
  assert('state carries nonzero streak/window entries only; City Hall streak continues if it went negative', typeof ctx.summary.businessDynamicsState === 'object' && (vals[3][1] < 0 ? ctx.summary.businessDynamicsState['BIZ-00004'][0] === 3 : !ctx.summary.businessDynamicsState['BIZ-00004']));
  assert('mayor approval read from Civic_Office_Ledger (MAYOR-01 → 95)', /mayor 95/.test((() => { let s = ''; global.Logger = { log: (m) => { s += m; } }; mod.applyBusinessDynamics_(ctxWith({ S: {} })); global.Logger = { log: () => {} }; return s; })()));
  ranges = [];
  const split = BL.map(r => r.slice()); split.forEach(r => { const g = r[7]; r[7] = r[8]; r[8] = g; }); split[0][7] = 'Key_Personnel'; split[0][8] = 'Growth_Rate';
  mod.applyBusinessDynamics_(ctxWith({ bl: split }));
  assert('non-adjacent columns → two column intents (+ the engine.375 Factors write)', ranges.length === 3 && ranges[0].c === 7 && ranges[1].c === 9 && ranges[2].c === 10);
  let threw = ''; try { mod.applyBusinessDynamics_(ctxWith({ bl: [['BIZ_ID', 'Name'], ['BIZ-1', 'x']] })); } catch (e) { threw = e.message; }
  assert('missing columns throw (fail loud)', /missing one of/.test(threw), threw);
}

console.log('wiring');
{
  const orch = fs.readFileSync(path.join(__dirname, '..', 'phase01-config', 'godWorldEngine2.js'), 'utf8');
  const i1 = orch.indexOf("'Phase5-BusinessDynamics'"), i2 = orch.indexOf("'Phase5-Career'");
  assert('Phase5-BusinessDynamics runs before Phase5-Career at both entry points', (orch.match(/'Phase5-BusinessDynamics'/g) || []).length === 2 && i1 > 0 && i1 < i2 && orch.lastIndexOf("'Phase5-BusinessDynamics'") < orch.lastIndexOf("'Phase5-Career'"));
  assert('ensureEngine96Config_ self-arms beside 133/135', /ensureEngine135Config_\(ss\);[^\n]*\n\s*ensureEngine96Config_\(ss\);/.test(orch));
  const contract = fs.readFileSync(path.join(__dirname, '..', 'phase01-config', 'engine94SheetContract.js'), 'utf8');
  const seeded = (contract.match(/\['biz[A-Za-z_]+',/g) || []).map(s => s.slice(2, -2));
  assert('the 27 signed keys + bizDeclineStreak + bizInitiativeStallDrag (engine.250) + bizShipEchoShare (engine.193 3b) + bizSportsWeekPp (engine.205 D) + bizSettleRate/bizSettleMinStaff (engine.193 b) + the 4 owner-door keys (Task 12) + the 31 engine.356 keys (span, pull, hood cap, event cap, weather, 10 class middles, 8 signal weights + 8 units) are seeded; the dynamics pass requires exactly its 64', seeded.length === 68 && mod.BIZ_DYNAMICS_REQUIRED_KEYS.length === 64 && mod.BIZ_DYNAMICS_REQUIRED_KEYS.every(k => seeded.includes(k)), JSON.stringify(seeded));
  const fin = fs.readFileSync(path.join(__dirname, '..', 'phase09-digest', 'finalizeCycleState.js'), 'utf8');
  assert('finalizeCycleState carries businessDynamics from S.businessDynamicsState', /businessDynamics: S\.businessDynamicsState \|\| \{\}/.test(fin));
  const gw = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'generationalWealthEngine.js'), 'utf8');
  assert('heritage business mint seeds Growth_Rate from the class table in whole percents (the 0.03 and the 4× stake are gone)', /birth\.emp, birth\.sal, birth\.revenue, birth\.growth/.test(gw) && !/capital \* 4/.test(gw));
  assert('the heritage roll draws the field with one seeded unit and writes "(founder)" into Key_Personnel; the flavor table is retired', /heritageBusinessField_\(ctx, members, stakeRow, iTagsH, iRoleH, bizNbhd, rng\(\)\)/.test(gw) && /heritageBusinessBirth_\(fieldPick\.field, String\(hl\[hName\]\), stakeNW\)/.test(gw) && /\+ ' \(founder\)'\]/.test(gw) && !/HERITAGE_BIZ_SECTORS\[/.test(gw));
  const intake = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'processBusinessIntake.js'), 'utf8');
  assert('the intake script is born alive through economicSeedForSector and never runs on require', /economicSeedForSector\(\(entry\.Sector/.test(intake) && !/Growth_Rate: 'New'/.test(intake) && /if \(require\.main === module\)/.test(intake));
  delete global.skillTagField_; delete global.roleFieldOf_; delete global.sectorCategory_;
}
console.log('Task 6 — decline sheds; Task 7 — closure winds down, then archives');
{
  const ledger = (rows) => [BL_H].concat(rows);
  const quietS = { neighborhoodState: {}, chaosBusinessFold: {}, chaosNeighborhoodFold: {}, initiativeNeighborhoodEffects: {}, editionSentimentBoost: 0 };
  // a small retail shop deep in distress: growth −2, 6 staff, revenue $100K (< 40 % of retail's $380K median)
  const shop = ['BIZ-00200', 'Corner Shop', 'Retail', 'Temescal', 6, 40000, 100000, -2, 'POP-00001 Owner'];
  ranges = []; ensures = [];
  let ctx = ctxWith({ bl: ledger([shop]), S: Object.assign({}, quietS, { previousCycleState: { businessDynamics: { 'BIZ-00200': [5, 0] } } }) });
  let out = mod.applyBusinessDynamics_(ctx);
  const g6 = ranges[0].values[0][1];
  assert('Task 6: streak 6 (> D=4) sheds streak−D = 2 tracked-equivalents as S.businessDeclines', g6 < 0 && ctx.summary.businessDeclines['BIZ-00200'] === 2 && out.shed === 2 && out.closed === 0, JSON.stringify([g6, ctx.summary.businessDeclines]));
  ctx = ctxWith({ bl: ledger([['BIZ-00201', 'Tiny', 'Retail', 'Temescal', 1, 40000, 100000, -2, '']]), S: Object.assign({}, quietS, { previousCycleState: { businessDynamics: { 'BIZ-00201': [6, 0] } } }) });
  mod.applyBusinessDynamics_(ctx);
  assert('Task 6: the shed never exceeds the stated count (1 staff, streak 7 → 1)', ctx.summary.businessDeclines['BIZ-00201'] === 1);
  // closure: streak reaches 8 AND revenue below the floor
  ranges = []; ensures = [];
  ctx = ctxWith({ bl: ledger([shop]), S: Object.assign({}, quietS, { previousCycleState: { businessDynamics: { 'BIZ-00200': [7, 0] } }, worldEvents: [] }) });
  out = mod.applyBusinessDynamics_(ctx);
  const closedState = ctx.summary.businessDynamicsState['BIZ-00200'];
  assert('Task 7: streak 8 + revenue under 40 % of the sector median → closes now: growth pinned at the floor, all 6 shed, state carries closedCycle', out.closed === 1 && ranges[0].values[0][1] === -10 && ctx.summary.businessDeclines['BIZ-00200'] === 6 && closedState && closedState[2] === 110, JSON.stringify([out, closedState, ranges[0].values]));
  assert('Task 7: one worldEvents closure event the desks can read + the Business_Archive ensure intent (priority 25, before appends)', ctx.summary.worldEvents.length === 1 && ctx.summary.worldEvents[0].subdomain === 'business-closure' && /Corner Shop is closing in Temescal/.test(ctx.summary.worldEvents[0].description) && ensures.length === 1 && ensures[0].tab === 'Business_Archive' && ensures[0].headers.length === 13 && ensures[0].priority === 25, JSON.stringify(ctx.summary.worldEvents));
  assert('Task 7: S.businessClosures names the closing business for the Phase-11 mover', ctx.summary.businessClosures.length === 1 && ctx.summary.businessClosures[0].id === 'BIZ-00200' && ctx.summary.businessClosures[0].closedCycle === 110);
  ctx = ctxWith({ bl: ledger([['BIZ-00202', 'Rich Decline', 'Retail', 'Temescal', 6, 40000, 300000, -2, '']]), S: Object.assign({}, quietS, { previousCycleState: { businessDynamics: { 'BIZ-00202': [12, 0] } } }) });
  out = mod.applyBusinessDynamics_(ctx);
  assert('Task 7: a long streak with revenue ABOVE the floor does not close (both conditions required); it sheds instead', out.closed === 0 && ctx.summary.businessDeclines['BIZ-00202'] === 6 /* min(stated 6, 13−4) */);
  // the wind-down: closed last cycle, still has 3 stated → pinned, shed 3, no drift, no reopen
  ranges = []; ensures = [];
  ctx = ctxWith({ bl: ledger([['BIZ-00200', 'Corner Shop', 'Retail', 'Temescal', 3, 40000, 100000, -10, '']]), S: Object.assign({}, quietS, { chaosBusinessFold: {}, initiativeNeighborhoodEffects: { Temescal: { traffic: 1 } }, editionSentimentBoost: 5, previousCycleState: { businessDynamics: { 'BIZ-00200': [8, 0, 110] } }, worldEvents: [] }) });
  out = mod.applyBusinessDynamics_(ctx);
  assert('Task 7: a closed business winds down — growth stays at the floor despite good news, sheds its 3 remaining, no second closure event, closedCycle preserved', out.closing === 1 && out.closed === 0 && ranges[0].values[0][1] === -10 && ctx.summary.businessDeclines['BIZ-00200'] === 3 && ctx.summary.worldEvents.length === 0 && ctx.summary.businessDynamicsState['BIZ-00200'][2] === 110 && ensures.length === 0);
  // Phase 11 mover — mock sheets with deleteRow / getLastRow / getRange
  function sheetMock(values) {
    return { _v: values, getDataRange: () => ({ getValues: () => values.map(r => r.slice()) }), getLastRow: () => values.length,
      getRange: (r, c, nr, nc) => ({ setValues: (vals) => { for (let i = 0; i < vals.length; i++) { values[r - 1 + i] = values[r - 1 + i] || []; for (let j = 0; j < vals[i].length; j++) values[r - 1 + i][c - 1 + j] = vals[i][j]; } }, getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => (values[r - 1 + i] || [])[c - 1 + j])),
        setValue: (x) => { values[r - 1] = values[r - 1] || []; values[r - 1][c - 1] = x; } }),
      deleteRow: (r) => { values.splice(r - 1, 1); } };
  }
  const mkCtx = (blRows, arRows, ledgerRows, closures) => ({ config: { cycleCount: 112 }, summary: { cycleId: 112, businessClosures: closures }, ledger: { headers: ['POPID', 'Status', 'EmployerBizId'], rows: ledgerRows },
    ss: { getSheetByName: (n) => n === 'Business_Ledger' ? sheetMock(blRows) : n === 'Business_Archive' ? (arRows ? sheetMock(arRows) : null) : null }, _bl: blRows, _ar: arRows });
  const BLX = () => [BL_H.map(h => h.trim()), ['BIZ-00001', 'Keep', 'Retail', 'T', 5, 1, 1, 1, ''], ['BIZ-00200', 'Corner Shop', 'Retail', 'Temescal', 0, 40000, 100000, -10, ''], ['BIZ-00300', 'Also Keep', 'Food', 'T', 2, 1, 1, 1, '']];
  let c1 = mkCtx(BLX(), [mod.BIZ_ARCHIVE_HEADERS.slice()], [['POP-1', 'Active', 'BIZ-00001']], [{ id: 'BIZ-00200', name: 'Corner Shop', closedCycle: 110 }]);
  let res = mod.archiveClosedBusinesses_(c1);
  assert('mover: stated 0 + no tracked worker → copied with exit metadata, read back, source row removed; neighbours intact', res.archived === 1 && c1._bl.length === 3 && c1._bl.map(r => r[0]).join() === 'BIZ_ID,BIZ-00001,BIZ-00300' && c1._ar.length === 2 && c1._ar[1][0] === 'BIZ-00200' && c1._ar[1][9] === 'closed' && c1._ar[1][10] === 112 && c1._ar[1][12] === 110, JSON.stringify([res, c1._ar]));
  // engine.375: a closing business keeps its last week — the archive arms a Factors column and carries the cell
  const blF = BLX(); blF[0].push('Factors'); blF.slice(1).forEach((r, i) => r[9] = 'C112: week ' + i);
  const arF = [mod.BIZ_ARCHIVE_HEADERS.slice()];
  const cF = mkCtx(blF, arF, [], [{ id: 'BIZ-00200', name: 'Corner Shop', closedCycle: 110 }]);
  res = mod.archiveClosedBusinesses_(cF);
  const fA = arF[0].indexOf('Factors');
  assert('engine.375 mover: the archive arms Factors after its own columns and the closing row carries its last week', res.archived === 1 && fA === mod.BIZ_ARCHIVE_HEADERS.length && arF[1][fA] === 'C112: week 1' && arF[1][0] === 'BIZ-00200' && arF[1][9] === 'closed', JSON.stringify(arF));
  const arF2 = arF.map(r => r.slice()); const blF2 = BLX(); blF2[3][4] = 0; blF2[0].push('Factors'); blF2.slice(1).forEach((r, i) => r[9] = 'C113: week ' + i);
  res = mod.archiveClosedBusinesses_(mkCtx(blF2, arF2, [], [{ id: 'BIZ-00300', closedCycle: 111 }]));
  assert('engine.375 mover: an armed archive column is reused, not added again', arF2[0].filter(h => h === 'Factors').length === 1 && arF2[arF2.length - 1][fA] === 'C113: week 2');
  const arN = [mod.BIZ_ARCHIVE_HEADERS.slice()];
  res = mod.archiveClosedBusinesses_(mkCtx(BLX(), arN, [], [{ id: 'BIZ-00200', closedCycle: 110 }]));
  assert('engine.375 mover: no Factors on the ledger → the archive is as before', arN[0].indexOf('Factors') < 0 && arN[1].length === mod.BIZ_ARCHIVE_HEADERS.length);
  let c2 = mkCtx(BLX(), [mod.BIZ_ARCHIVE_HEADERS.slice()], [['POP-1', 'Active', 'BIZ-00200']], [{ id: 'BIZ-00200', closedCycle: 110 }]);
  res = mod.archiveClosedBusinesses_(c2);
  assert('mover: a tracked worker still on the books → waits, nothing moved', res.waiting === 1 && res.archived === 0 && c2._bl.length === 4 && c2._ar.length === 1);
  let c3 = mkCtx(BLX(), null, [], [{ id: 'BIZ-00200', closedCycle: 110 }]);
  res = mod.archiveClosedBusinesses_(c3);
  assert('mover: Business_Archive absent → waits (never creates a tab at runtime)', res.waiting === 1 && c3._bl.length === 4);
  const blS = BLX(); blS[2][4] = 2;
  let c4 = mkCtx(blS, [mod.BIZ_ARCHIVE_HEADERS.slice()], [], [{ id: 'BIZ-00200', closedCycle: 110 }]);
  res = mod.archiveClosedBusinesses_(c4);
  assert('mover: stated count still > 0 → waits', res.waiting === 1 && c4._bl.length === 4);
  // engine.285 (2/6): a fire killed after the copy, before the removal — the next run removes, never copies twice
  const blK = BLX(), arK = [mod.BIZ_ARCHIVE_HEADERS.slice()];
  const c5 = mkCtx(blK, arK, [], [{ id: 'BIZ-00200', closedCycle: 110 }]);
  const realGet = c5.ss.getSheetByName;
  c5.ss.getSheetByName = (n) => { const s = realGet(n); if (n === 'Business_Ledger') s.deleteRow = () => { throw new Error('killed'); }; return s; };
  let killed = false; try { mod.archiveClosedBusinesses_(c5); } catch (e) { killed = true; }
  assert('mover (engine.285 setup): the kill lands between the copy and the removal', killed && arK.length === 2 && blK.length === 4);
  const c6 = mkCtx(blK, arK, [], [{ id: 'BIZ-00200', closedCycle: 110 }]);
  res = mod.archiveClosedBusinesses_(c6);
  assert('mover (engine.285): the next run finds BIZ-00200 already archived — removes the source row, archive keeps ONE copy', res.archived === 1 && res.resumed === 1 && arK.length === 2 && blK.map(r => r[0]).join() === 'BIZ_ID,BIZ-00001,BIZ-00300', JSON.stringify([res, arK.map(r => r[0]), blK.map(r => r[0])]));
  // a BIZ_ID reissued after a lost high-water mark (codex 2026-10-16): the archive's BIZ-00200 is a
  // different business — the closing one still gets its own copy before it leaves the ledger
  const arR = [mod.BIZ_ARCHIVE_HEADERS.slice(), ['BIZ-00200', 'Old Tenant', 'Food', 'Fruitvale', 0, 1, 1, -10, '', 'closed', 90, 'engine.96:BIZ-00200:C90', 88]];
  const blR = BLX();
  res = mod.archiveClosedBusinesses_(mkCtx(blR, arR, [], [{ id: 'BIZ-00200', closedCycle: 110 }]));
  assert('mover (engine.285): same BIZ_ID, different business on the archive → copied, then removed (never removal-only)', res.archived === 1 && !res.resumed && arR.length === 3 && arR[2][1] === 'Corner Shop' && blR.length === 3, JSON.stringify([res, arR.map(r => r[1])]));
  // removals run bottom-up by ROW, not by BIZ_ID: a ledger out of id order loses only the closed rows
  const blO = [BL_H.map(h => h.trim()), ['BIZ-00400', 'Closed Hi', 'Retail', 'T', 0, 1, 1, -10, ''], ['BIZ-00001', 'Keep', 'Retail', 'T', 5, 1, 1, 1, ''], ['BIZ-00200', 'Closed Lo', 'Retail', 'T', 0, 1, 1, -10, ''], ['BIZ-00300', 'Also Keep', 'Food', 'T', 2, 1, 1, 1, '']];
  const c7 = mkCtx(blO, [mod.BIZ_ARCHIVE_HEADERS.slice()], [], [{ id: 'BIZ-00400', closedCycle: 110 }, { id: 'BIZ-00200', closedCycle: 110 }]);
  res = mod.archiveClosedBusinesses_(c7);
  assert('mover (engine.285): a ledger out of id order — both closed rows go, both keepers stay', res.archived === 2 && blO.map(r => r[0]).join() === 'BIZ_ID,BIZ-00001,BIZ-00300', JSON.stringify(blO.map(r => r[0])));
  const career = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'runCareerEngine.js'), 'utf8');
  assert('runCareerEngine_ folds S.businessDeclines into careerSignals.businessDeltas[id].lost after its own init', /if \(S\.businessDeclines\) \{[\s\S]*?S\.careerSignals\.businessDeltas\[dk\]\.lost \+= dn;/.test(career));
  const orch2 = fs.readFileSync(path.join(__dirname, '..', 'phase01-config', 'godWorldEngine2.js'), 'utf8');
  assert('Phase11-BusinessArchive runs after Phase11-MediaIntake at both entry points', (orch2.match(/'Phase11-BusinessArchive'/g) || []).length === 2 && orch2.indexOf("'Phase11-MediaIntake'") < orch2.indexOf("'Phase11-BusinessArchive'") && orch2.lastIndexOf("'Phase11-MediaIntake'") < orch2.lastIndexOf("'Phase11-BusinessArchive'"));
}

console.log('Task 11 — the birth rule: field → class, sizes, capital cap');
{
  const seedsSrc = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'ingestPublishedEntities.js'), 'utf8');
  const seedNums = [...seedsSrc.matchAll(/\{ emp: (\d+), sal: (\d+), rev: (\d+), growth: (\d+) \}/g)].map(m => m.slice(1, 5).map(Number));
  const engineNums = ['faith', 'retail', 'food', 'health', 'tech', 'professional', 'construction', 'arts', 'education', 'default'].map(k => { const c = mod.BIZ_CLASS_MINT[k]; return [c.emp, c.sal, c.rev, c.growth]; });
  assert('BIZ_CLASS_MINT mirrors the scripts SECTOR_ECON_SEEDS numbers, class for class (10 incl. the fallback)', JSON.stringify(seedNums) === JSON.stringify(engineNums), JSON.stringify([seedNums, engineNums]));
  assert('BIZ_CLASS_MINT_REVENUE derives from the one table', mod.BIZ_CLASS_MINT_REVENUE.tech === 9000000 && mod.BIZ_CLASS_MINT_REVENUE['default'] === 500000);
  const careerSrc = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'runCareerEngine.js'), 'utf8');
  const sectorCategory_ = new Function('Logger', careerSrc + '\nreturn sectorCategory_;')({ log() {} });
  const fields = Object.keys(mod.BIZ_FIELD_BIRTH);
  const roundTrip = fields.map(f => [f, sectorCategory_(mod.BIZ_FIELD_BIRTH[f].sector, true)]);
  assert('every birth Sector label round-trips through the hiring engine back to its field (12/12)', roundTrip.every(([f, c]) => c === f), JSON.stringify(roundTrip.filter(([f, c]) => c !== f)));
  assert('every field maps to a class in the mint table', fields.every(f => mod.BIZ_CLASS_MINT[mod.BIZ_FIELD_BIRTH[f].cls]));
  const b1 = mod.heritageBusinessBirth_('Education', 'Dillon', 400000000);
  assert('Dillon at $400M in Education: "Dillon Academy", 15 staff at $62K, capital + revenue capped at the class\'s $1.2M (not $80M / $320M)', b1.name === 'Dillon Academy' && b1.sector === 'Education' && b1.emp === 15 && b1.sal === 62000 && b1.capital === 1200000 && b1.revenue === 1200000 && b1.growth === 2, JSON.stringify(b1));
  const b2 = mod.heritageBusinessBirth_('Creative & Arts', 'Corliss', 2000000);
  assert('Corliss at $2M in Creative & Arts: "Corliss Studio", capital 20 % = $400K (under the $800K class cap), revenue = capital', b2.name === 'Corliss Studio' && b2.capital === 400000 && b2.revenue === 400000 && b2.emp === 9);
  assert('the $50K floor holds for a thin stake; an unknown field falls to Small Business', mod.heritageBusinessBirth_('Small Business', 'X', 100000).capital === 50000 && mod.heritageBusinessBirth_('Nonsense', 'X', 1e9).name === 'X Mercantile');
  // fields from rows
  global.skillTagField_ = (t) => ({ 'Creative & Arts': 'Creative & Arts', 'Education': 'Education', 'Professional': 'Professional', 'Trades': 'Construction & Baylight', 'Tech & Innovation': 'Tech & Innovation', 'Food & Culture': 'Food & Culture' })[String(t).trim()] || null;
  global.roleFieldOf_ = (r) => /teacher/i.test(String(r)) ? 'Education' : null;
  const H = ['POPID', 'SkillTags', 'RoleType', 'Neighborhood'];
  const r = (tags, role) => ['P', tags, role, 'Rockridge'];
  assert('row fields: both SkillTags truths resolve; athlete resolves to nothing; the role is the fallback', JSON.stringify(mod.bizRowFields_(r('Creative & Arts|Trades', ''), 1, 2)) === '["Creative & Arts","Construction & Baylight"]' && mod.bizRowFields_(r('athlete', 'Pitcher'), 1, 2).length === 0 && JSON.stringify(mod.bizRowFields_(r('', 'High School Teacher'), 1, 2)) === '["Education"]');
  const ctxH = { ss: { getSheetByName: (n) => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => [['BIZ_ID', 'Sector', 'Neighborhood'], ['B1', 'Restaurant & Dining', 'Rockridge'], ['B2', 'Retail', 'Rockridge'], ['B3', 'Restaurant & Dining', 'Rockridge'], ['B4', 'Sports Franchise', 'Rockridge']] }) } : null } };
  global.sectorCategory_ = sectorCategory_;
  const dillon = [r('athlete', 'Pitcher'), r('Education', 'High School Science Teacher'), r('', 'Grade Schooler')];
  const d1 = mod.heritageBusinessField_(ctxH, dillon, dillon[0], 1, 2, 'Rockridge', 0.0);
  assert('the Dillon line draws over ONE weighted set: Maya\'s Education (1) + Rockridge\'s market (Food & Culture 2, Small Business 1) — odds 0.25 / 0.5 / 0.25; the sports row weighs nothing', JSON.stringify(d1.odds) === '{"Education":0.25,"Food & Culture":0.5,"Small Business":0.25}', JSON.stringify(d1));
  const picks = [0.0, 0.2, 0.3, 0.6, 0.8, 0.95].map(u => mod.heritageBusinessField_(ctxH, dillon, dillon[0], 1, 2, 'Rockridge', u).field);
  assert('the dice pick: low units → Education (family), the middle → Food & Culture (hood), the top → Small Business (hood)', JSON.stringify(picks) === '["Education","Education","Food & Culture","Food & Culture","Small Business","Small Business"]', JSON.stringify(picks));
  assert('the source names where the pick came from', mod.heritageBusinessField_(ctxH, dillon, dillon[0], 1, 2, 'Rockridge', 0.1).source === 'family' && mod.heritageBusinessField_(ctxH, dillon, dillon[0], 1, 2, 'Rockridge', 0.5).source === 'hood');
  const kelley = [r('athlete', 'Shortstop')];
  const kp = [0.1, 0.5, 0.9].map(u => mod.heritageBusinessField_(ctxH, kelley, kelley[0], 1, 2, 'Rockridge', u));
  assert('the Kelley line (athlete only) draws from Rockridge\'s whole market — never a sports business, never a lock', kp.every(x => x.source === 'hood') && JSON.stringify(kp.map(x => x.field)) === '["Food & Culture","Food & Culture","Small Business"]', JSON.stringify(kp));
  assert('a family trade the hood also sells reads family+hood', mod.heritageBusinessField_(ctxH, [r('Food & Culture', '')], null, 1, 2, 'Rockridge', 0.1).source === 'family+hood');
  assert('no field anywhere → Small Business (default)', JSON.stringify(mod.heritageBusinessField_(ctxH, [r('', '')], null, 1, 2, 'Nowhere', 0.5).field) === '"Small Business"');
  const gw = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'generationalWealthEngine.js'), 'utf8');
  assert('heritage business mint seeds Growth_Rate from the class table in whole percents (the 0.03 and the 4× stake are gone)', /birth\.emp, birth\.sal, birth\.revenue, birth\.growth/.test(gw) && !/capital \* 4/.test(gw));
}
console.log('engine.250 — the initiative bus chain: real writer → real reader, nothing seeded');
{
  const vm = require('vm');
  const sb = { Logger: { log: () => {} } };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase01-config', 'engine94SheetContract.js'), 'utf8'), sb);   // civic.51 M20: the standing-row helpers
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase02-world-state', 'applyInitiativeImplementationEffects.js'), 'utf8'), sb);
  const T_H = ['InitiativeID', 'Name', 'Status', 'PolicyDomain', 'AffectedNeighborhoods', 'ImplementationPhase', 'Budget'];
  // the writer fills the bus on a summary; the SAME summary then goes to the business pass
  const chain = (trackerRows, prevPhases, prevCycle) => {
    const S = { cycleId: 110, previousCycleState: { cycle: prevCycle === undefined ? 109 : prevCycle, initiativePhases: prevPhases } };
    sb.applyInitiativeImplementationEffects_({ summary: S, config: {}, ss: { getSheetByName: (n) => n !== 'Initiative_Tracker' ? null : { getDataRange: () => ({ getValues: () => [T_H, ...trackerRows] }) } } });
    const bus = JSON.parse(JSON.stringify(S.initiativeNeighborhoodEffects || {}));
    ranges = [];
    mod.applyBusinessDynamics_(ctxWith({ S: { initiativeNeighborhoodEffects: bus } }));
    return { bus, growth: ranges[0].values.map(v => v[1]) };   // BL order: W.Oak tech, Temescal retail, W.Oak education, Downtown default
  };
  const wo = (phase) => ['INIT-001', 'West Oakland Stabilization Fund', 'passed', 'economic', 'West Oakland', phase, '$28M'];
  const none = chain([], {});
  const standing = chain([wo('disbursement-active')], { 'INIT-001': 'disbursement-active' });
  const moved = chain([wo('disbursement-active')], { 'INIT-001': 'vote-ready' });
  const stale = chain([wo('disbursement-active')], { 'INIT-001': 'vote-ready' }, 107);
  const stalled = chain([wo('stalled')], { 'INIT-001': 'stalled' });
  assert('the writer publishes the hood with its metric deltas and advanced:0 when the phase stood still', standing.bus['West Oakland'] && standing.bus['West Oakland'].retail > 0 && standing.bus['West Oakland'].advanced === 0, JSON.stringify(standing.bus));
  assert('a STANDING initiative pays a business nothing (state, not event) — growth identical to no initiative at all', JSON.stringify(standing.growth) === JSON.stringify(none.growth), JSON.stringify([standing.growth, none.growth]));
  assert('a phase TRANSITION marks the hood advanced:1 and lifts its businesses that Cycle only — other hoods untouched', moved.bus['West Oakland'].advanced === 1 && moved.growth[0] > none.growth[0] && moved.growth[2] > none.growth[2] && moved.growth[1] === none.growth[1] && moved.growth[3] === none.growth[3], JSON.stringify([moved.growth, none.growth]));
  assert('a carry blob that is not exactly one Cycle old detects no transition (conservative direction)', stale.bus['West Oakland'].advanced === 0 && JSON.stringify(stale.growth) === JSON.stringify(none.growth));
  assert('a stalled initiative is a CONDITION: net-negative hood entry drains its businesses every Cycle it stands', stalled.bus['West Oakland'].sentiment < 0 && stalled.growth[0] < none.growth[0] && stalled.growth[1] === none.growth[1], JSON.stringify([stalled.growth, none.growth]));
  const revived = chain([wo('disbursement-active')], { 'INIT-001': 'stalled' });
  assert('a REVIVAL from a failing phase is not an advance — advanced:0, no lift (a stall/revive loop cannot farm it)', revived.bus['West Oakland'].advanced === 0 && JSON.stringify(revived.growth) === JSON.stringify(none.growth), JSON.stringify(revived.bus));
  const dragOne = mod.bizDriftOne_(CFG, { id: 'BIZ-D', sector: 'Professional Services', hood: 'T', growth: 5, revenue: 1 }, { streak: 0, win: 0 }, { chaosAtBusiness: false, chaosInHood: false, initiativeAdvanced: false, initiativeFailing: true, coverageDeviation: null, vitality: 6.0, vitalityMedian: 6.0, mayorApproval: 60 }, 110);
  assert('the stall drain is HALF the event scale (bizInitiativeStallDrag 0.5): ev −0.5, not the −1.0 of chaos at the business', dragOne.parts.ev === -0.5, JSON.stringify(dragOne.parts));
  const cd = fs.readFileSync(path.join(__dirname, '..', 'phase02-world-state', 'applyCityDynamics.js'), 'utf8');
  assert('the Phase-2 fold no longer empties either bus (the clear starved the Phase-3 and Phase-5 readers)', !/S\.initiativeNeighborhoodEffects\s*=\s*\{\}/.test(cd) && !/S\.approvalNeighborhoodEffects\s*=\s*\{\}/.test(cd));
  assert('the fold reads the approval bus from the one-Cycle-old carry, not the same-Cycle summary', /foldPrev\.approvalNeighborhoodEffects/.test(cd) && /approvalBusCycle === foldCycle - 1/.test(cd));
}

console.log('engine.193 cut 2 — coverage against its own weeks, vitality against the city median');
{
  const H = (xs) => ({ cycleId: 121, editionSentimentBoost: xs.now, activityObservations: { history: xs.hist } });
  assert('no carried coverage → null (no term), even with older entries lacking the key',
    mod.bizCoverageDeviation_(H({ now: 0.2, hist: [{ cycle: 118, events: 9 }, { cycle: 119, events: 8 }] })) === null);
  const dev = mod.bizCoverageDeviation_(H({ now: 0.1, hist: [{ cycle: 119, coverage: 0.2 }, { cycle: 120, coverage: 0.1 }, { cycle: 121, coverage: 9 }] }));
  assert('deviation = now − mean(carried), this Cycle\'s own entry ignored: 0.1 − 0.15', Math.abs(dev - (-0.05)) < 1e-9, dev);
  const seven = [0, 0, 0, 0, 0, 0, 0].map((_, i) => ({ cycle: 110 + i, coverage: i === 0 ? 5 : 0.1 }));
  assert('only the last six carried weeks count', Math.abs(mod.bizCoverageDeviation_(H({ now: 0.1, hist: seven }))) < 1e-9);
  const biz = { id: 'BIZ-X', sector: 'Retail', hood: 'T', growth: 5, revenue: 1 };
  const base = { chaosAtBusiness: false, chaosInHood: false, initiativeAdvanced: false, coverageDeviation: null, vitality: 7, vitalityMedian: 7, mayorApproval: 60 };
  const up = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { coverageDeviation: 0.05 }), 121);
  const dn = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { coverageDeviation: -0.05 }), 121);
  const flat = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { coverageDeviation: 0 }), 121);
  assert('a week at its own average pays nothing; above lifts, below drags, symmetric (±0.25 at half a unit)',
    flat.parts.ev === 0 && Math.abs(up.parts.ev - 0.25) < 1e-9 && Math.abs(dn.parts.ev + 0.25) < 1e-9, [up.parts.ev, dn.parts.ev]);
  const big = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { coverageDeviation: 0.9 }), 121);
  assert('coverage term capped at ±0.5', Math.abs(big.parts.ev - 0.5) < 1e-9);
  assert('vitality median: odd, even, empty', mod.bizVitalityMedian_({ a: { retailVitality: 4 }, b: { retailVitality: 9 }, c: { retailVitality: 6 } }) === 6 &&
    mod.bizVitalityMedian_({ a: { retailVitality: 4 }, b: { retailVitality: 6 } }) === 5 && mod.bizVitalityMedian_({ a: {} }) === null);
  const hi = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { vitality: 9, vitalityMedian: 7 }), 121);
  const lo = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { vitality: 5, vitalityMedian: 7 }), 121);
  const noMid = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { vitality: 9, vitalityMedian: null }), 121);
  assert('engine.356: RetailVitality alone no longer moves growth (the hood score replaced the vitality push); no hood score → no hood term', hi.parts.vit === 0 && lo.parts.vit === 0 && noMid.parts.vit === 0, [hi.parts.vit, lo.parts.vit, noMid.parts.vit]);
}
console.log('engine.193 cut 3b — chaos reads signed; the ship steps around the cap and releases');
{
  const biz = { id: 'BIZ-S', sector: 'Professional Services', hood: 'T', growth: 5, revenue: 1 };
  const base = { chaosAtBusiness: 0, chaosInHood: 0, initiativeAdvanced: false, coverageDeviation: null, vitality: 7, vitalityMedian: 7, mayorApproval: 60 };
  const good = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { chaosAtBusiness: 1 }), 121);
  const zero = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { chaosAtBusiness: 0 }), 121);
  const bad = mod.bizDriftOne_(CFG, biz, { streak: 0, win: 0 }, Object.assign({}, base, { chaosAtBusiness: -2 }), 121);
  assert('a good letter lifts, a passed inspection is nothing, a blaze drags (capped at −1) — the event term carries the sign',
    good.parts.ev === 1 && zero.parts.ev === 0 && bad.parts.ev === -1, [good.parts.ev, zero.parts.ev, bad.parts.ev]);   // a blaze (−2) now meets bizEventCap 1.0 (engine.356)
  assert('hood sign: cheer up +, crime down +, gloom −, nothing 0, capped ±1',
    mod.chaosHoodSign_({ Sentiment: 0.08 }) === 1 && mod.chaosHoodSign_({ CrimeIndex: -0.08 }) === 1 &&
    mod.chaosHoodSign_({ Sentiment: -0.04 }) === -0.5 && mod.chaosHoodSign_(undefined) === 0 &&
    mod.chaosHoodSign_({ Sentiment: -0.5 }) === -1 && mod.chaosHoodSign_({ Sentiment: 0.04, RetailVitality: -1 }) === 0);
  const ship = { factor: 1, peakPp: -15 };
  assert('ship offset: port-dependent full, everyone else the echo, none when idle',
    mod.bizShipOffset_(ship, 'Port & Logistics', 0.15) === -15 && mod.bizShipOffset_(ship, 'Retail', 0.15) === -15 &&
    mod.bizShipOffset_(ship, 'Construction', 0.15) === -15 && mod.bizShipOffset_(ship, 'Education', 0.15) === -2.25 &&
    mod.bizShipOffset_(ship, 'Sports Franchise', 0.15) === -2.25 && mod.bizShipOffset_(ship, 'Sports Bar & Dining', 0.15) === -2.25 &&
    mod.bizShipOffset_(ship, 'Food & Beverage', 0.15) === -15 &&
    mod.bizShipOffset_(null, 'Retail', 0.15) === 0 && mod.bizShipOffset_({ factor: 0, peakPp: -15 }, 'Retail', 0.15) === 0);
  // An 8-week reroute on a port business at +10.69, quiet weeks: start 0.5, peak 1 ×6, end 0.5, aftermath 0.
  const port = { id: 'BIZ-P', sector: 'Port & Logistics', hood: 'Jack London', growth: 10.69, revenue: null };
  const quietPort = { id: 'BIZ-P', sector: 'Port & Logistics', hood: 'Jack London', growth: 10.69, revenue: null };
  const factors = [0.5, 1, 1, 1, 1, 1, 1, 0.5, 0];
  let st = { streak: 0, win: 0, ship: 0 }, qst = { streak: 0, win: 0 }, minG = 99, trace = [];
  for (let w = 0; w < factors.length; w++) {
    const d = mod.bizDriftOne_(CFG, port, st, Object.assign({}, base, { shipOffset: factors[w] * -15 }), 300 + w);
    const q = mod.bizDriftOne_(CFG, quietPort, qst, base, 300 + w);
    port.growth = d.growth; quietPort.growth = q.growth; st = { streak: d.streak, win: d.win, ship: d.ship }; qst = { streak: q.streak, win: q.win };
    minG = Math.min(minG, d.growth); trace.push(d.growth);
  }
  assert('the reroute takes the Port negative (a weekly cap could not: max −1pp/week)', minG < 0, trace);
  assert('aftermath hands back exactly what was applied: same growth as the quiet twin, nothing carried',
    Math.abs(port.growth - quietPort.growth) < 1e-9 && st.ship === 0, [port.growth, quietPort.growth, st.ship]);
  // Near the floor: the clamp eats part of the offset; release returns only what landed — no ratchet up.
  const low = { id: 'BIZ-L', sector: 'Retail', hood: 'T', growth: -8, revenue: null };
  const lowQ = { id: 'BIZ-L', sector: 'Retail', hood: 'T', growth: -8, revenue: null };
  let ls = { streak: 0, win: 0, ship: 0 }, lq = { streak: 0, win: 0 };
  [1, 1, 0].forEach((f, w) => {
    const d = mod.bizDriftOne_(CFG, low, ls, Object.assign({}, base, { shipOffset: f * -15 }), 400 + w);
    const q = mod.bizDriftOne_(CFG, lowQ, lq, base, 400 + w);
    low.growth = d.growth; lowQ.growth = q.growth; ls = { streak: d.streak, win: d.win, ship: d.ship }; lq = { streak: q.streak, win: q.win };
  });
  assert('floor weeks: the release lands on the quiet twin exactly (no windfall, no loss)', Math.abs(low.growth - lowQ.growth) < 1e-9 && ls.ship === 0, [low.growth, lowQ.growth]);
  const fin = fs.readFileSync(path.join(__dirname, '..', 'phase09-digest', 'finalizeCycleState.js'), 'utf8');
  assert('finalizeCycleState carries the ship episode', /chaosShip: S\.chaosShip \|\| null/.test(fin));
}

console.log('engine.205 slice D — a game week at the bars');
{
  // sportsBarTerm_ lives in utilities/sportsWeekRecord.js (shared Apps Script scope)
  global.sportsBarTerm_ = require('../utilities/sportsWeekRecord').sportsBarTerm_;
  const ripples = [];
  global.recordRipple_ = (ctx, e) => { ripples.push(e); return true; };
  const DBL = [BL_H,
    ['BIZ-B1', 'Harbor Grill', 'Restaurant & Dining', 'Jack London', 12, 40000, 2000000, 6, ''],   // venue, nightlife hood
    ['BIZ-B2', 'Uptown Lounge', 'Bar / lounge', 'Uptown', 8, 38000, 900000, 6, ''],               // nightlife hood, not the venue
    ['BIZ-B3', 'Glen Diner', 'Restaurant & Dining', 'Glenview', 6, 36000, 700000, 6, ''],          // under the nightlife median
    ['BIZ-R1', 'Uptown Goods', 'Retail', 'Uptown', 5, 37000, 500000, 6, ''],                       // nightlife hood, not a bar
    ['BIZ-H1', 'Harbor Hotel', 'Hospitality', 'Jack London', 30, 45000, 5000000, 6, '']            // hospitality an earlier class does not claim
  ];
  const NS = { 'Jack London': { nightlifeProfile: 1.87 }, 'Uptown': { nightlifeProfile: 1.25 }, 'Downtown': { nightlifeProfile: 0.88 },
    'Dimond': { nightlifeProfile: 0.76 }, 'Glenview': { nightlifeProfile: 0.62 } };   // median 0.88
  const wk = (o) => ({ "A's": Object.assign({ g: 0, h: 0, signed: 0, reach: 0, venueShare: 0, venue: ['Jack London', 'Downtown'] }, o) });
  const run = (sportsWeek) => {
    ranges = []; ripples.length = 0;
    const ctx = ctxWith({ bl: DBL.map(r => r.slice()), S: { neighborhoodState: NS, sportsWeek } });
    const out = mod.applyBusinessDynamics_(ctx);
    return { growth: ranges[0].values.map(v => v[1]), ripples: ripples.filter(r => r.sourceEngine === 'applyBusinessDynamics.sportsWeekBars'), out, bars: ctx.summary.sportsWeekBars };
  };
  const quiet = run(undefined);
  const noGame = run(wk({ g: 0, signed: 0.5 }));
  const awayWin = run(wk({ g: 2, h: 0, signed: 0.24, reach: 1, venueShare: 0 }));       // the C110 week
  const homeLoss = run(wk({ g: 3, h: 3, signed: -0.3, reach: 0.5, venueShare: 1 }));   // acceptance 3's synthetic week
  const d = (a, i) => Math.round((a.growth[i] - quiet.growth[i]) * 1000) / 1000;
  const near = (x, y) => Math.abs(x - y) <= 0.0101;   // Growth_Rate is written to 0.01
  assert('bar/hospitality classing: food class, Hospitality, Retail & Food in; Retail and Civic Tech out',
    mod.bizIsBar_('Restaurant & Dining') && mod.bizIsBar_('Hospitality') && mod.bizIsBar_('Retail & Food') && mod.bizIsBar_('Bar / lounge') && !mod.bizIsBar_('Retail') && !mod.bizIsBar_('Civic Tech'));
  assert('a Public Transit / Services / Safety row is not a pub (class default, not food; no bar term) — a real pub (gastropub, brewpub) still is',
    ['Public Transit', 'Public Services', 'Public Safety', 'Public Safety / Crisis Response'].every(x => mod.bizSectorClass_(x) === 'default' && !mod.bizIsBar_(x)) && ['Irish Pub', 'Gastropub', 'Brewpub', 'Pubs & Taverns'].every(x => mod.bizSectorClass_(x) === 'food'));
  assert('nightlife median of the hood map', mod.bizNightlifeMedian_(NS) === 0.88 && mod.bizNightlifeMedian_({}) === null);
  assert('no week object, or a week with no game: growth identical, no ripple', JSON.stringify(noGame.growth) === JSON.stringify(quiet.growth) && noGame.ripples.length === 0 && quiet.ripples.length === 0, JSON.stringify([noGame.growth, quiet.growth]));
  assert('away win: the nightlife-hood bars lift (venue hood at reach 1: +.24 × 2pp × food vol 1.3 = +.624)', near(d(awayWin, 0), 0.624) && near(d(awayWin, 1), 0.624), JSON.stringify(awayWin.growth));
  assert('away win: the bar under the nightlife median and the retail shop do not move', d(awayWin, 2) === 0 && d(awayWin, 3) === 0, JSON.stringify(awayWin.growth));
  assert('away win: the hotel (default class vol 1.0) lifts +.48', near(d(awayWin, 4), 0.48), d(awayWin, 4));
  assert('home loss: the venue\'s bars take the cut (−.3 × 2pp × 1.3 = −.78); an off-venue nightlife bar is untouched (home games concentrate at the stadium)', near(d(homeLoss, 0), -0.78) && d(homeLoss, 1) === 0 && d(homeLoss, 2) === 0 && d(homeLoss, 3) === 0, JSON.stringify(homeLoss.growth));
  assert('engine.206: no Phase-5 bars ripple any more — the economy\'s own game-week ripple names the bars; no game → no S.sportsWeekBars',
    awayWin.ripples.length === 0 && homeLoss.ripples.length === 0 && quiet.ripples.length === 0 && noGame.bars === undefined && quiet.bars === undefined, JSON.stringify(awayWin.ripples));
  assert('engine.206: away win → S.sportsWeekBars groups the three moved bars by parent hood, mean pp per hood and overall (+.24 × 2pp = .48 before vol)',
    awayWin.bars && JSON.stringify(awayWin.bars.ids) === '["BIZ-B1","BIZ-B2","BIZ-H1"]' && awayWin.bars.pp === 0.48 &&
    JSON.stringify(awayWin.bars.byHood['Jack London']) === '{"ids":["BIZ-B1","BIZ-H1"],"pp":0.48}' && JSON.stringify(awayWin.bars.byHood['Uptown']) === '{"ids":["BIZ-B2"],"pp":0.48}', JSON.stringify(awayWin.bars));
  assert('engine.206: home loss → only the venue hood\'s bars, negative (−.3 × 2pp = −.6)',
    homeLoss.bars && Object.keys(homeLoss.bars.byHood).join() === 'Jack London' && homeLoss.bars.pp === -0.6 && homeLoss.out.sportsBars === 2, JSON.stringify(homeLoss.bars));
  delete global.recordRipple_;
}
console.log('engine.295 Task 3b — a club takes its own game week');
{
  // main a601fb139 (the tip engine.295 was cut from) beside this file, on the same Business_Ledger and the same weeks.
  // That git object missing here (a shallow clone, a squashed branch) skips only the comparisons against main, visibly.
  const vm = require('vm');
  const mainSrc = gitShowOrNull('a601fb139', 'phase05-citizens/applyBusinessDynamics.js');
  const mainRanges = [];
  const box = mainSrc && { Logger: global.Logger, seedUnit_: global.seedUnit_, pressureBar_: global.pressureBar_, MINT_GAME_TEAMS_: global.MINT_GAME_TEAMS_,
    businessTaxRateToday_: () => 0, postTreasuryRevenue_: global.postTreasuryRevenue_, sportsBarTerm_: require('../utilities/sportsWeekRecord').sportsBarTerm_,
    queueEnsureTabIntent_: () => {}, queueRangeIntent_: (ctx, tab, r, c, values) => mainRanges.push({ tab, r, c, values }), module: { exports: {} } };
  if (box) { vm.createContext(box); vm.runInContext(mainSrc, box); }
  const vsMain = (what, label, fn) => { if (!box) { skipNoGit('a601fb139', what); return; } const r = fn(); assert(label, r[0], r[1]); };
  global.sportsBarTerm_ = require('../utilities/sportsWeekRecord').sportsBarTerm_;
  const DBL = [BL_H,
    ['BIZ-B1', 'Harbor Grill', 'Restaurant & Dining', 'Jack London', 12, 40000, 2000000, 6, ''],        // a bar at the venue
    ['BIZ-B2', 'Uptown Lounge', 'Bar / lounge', 'Uptown', 8, 38000, 900000, 6, ''],
    ['BIZ-00074', 'Oakland Oaks', 'Sports', 'Baylight District', 250, 15642857, 62949536, 10.8, ''],
    ['BIZ-00005', 'Oakland Athletics', 'Sports Franchise', 'Baylight District', 520, 3342924, 54360987, 5.83, ''],
    ['BIZ-G1', 'Gridiron Analytics', 'Sports Analytics', 'Jack London', 9, 110000, 1500000, 4, ''],      // a sports-sector row that is not a club
    ['BIZ-S1', 'Coliseum Grounds', 'Stadium', 'Jack London', 40, 50000, 3000000, 2, '']];               // a franchise-sector row that is not a club
  const NS = { 'Jack London': { nightlifeProfile: 1.87 }, 'Uptown': { nightlifeProfile: 1.25 }, 'Downtown': { nightlifeProfile: 0.88 }, 'Glenview': { nightlifeProfile: 0.62 } };
  const wk = (o) => Object.assign({ g: 0, h: 0, signed: 0, reach: 0, venueShare: 0, venue: ['Jack London'] }, o);
  const both = (weeks) => {
    ranges = []; mainRanges.length = 0;
    const S = { neighborhoodState: NS, sportsWeek: weeks };
    const nctx = ctxWith({ bl: DBL.map(r => r.slice()), S: JSON.parse(JSON.stringify(S)) });
    const mctx = ctxWith({ bl: DBL.map(r => r.slice()), S: JSON.parse(JSON.stringify(S)) });
    const nOut = mod.applyBusinessDynamics_(nctx), mOut = box ? box.applyBusinessDynamics_(mctx) : null;
    const cols = (rs) => ({ rg: rs[0].values, fac: rs[rs.length - 1].values.slice(1) });   // [rev, growth] per row; the Factors column under its armed header
    return { n: cols(ranges), m: box ? cols(mainRanges) : null, nBars: nctx.summary.sportsWeekBars, mBars: mctx.summary.sportsWeekBars, nOut, mOut };
  };
  const OAKS = 2, AS = 3;
  const rowsEqual = (r, skip) => r.n.rg.every((v, i) => skip.includes(i) || JSON.stringify(v) === JSON.stringify(r.m.rg[i])) &&
    r.n.fac.every((v, i) => skip.includes(i) || JSON.stringify(v) === JSON.stringify(r.m.fac[i]));
  // the Oaks at home (2 of 3 games home), a winning week; the A's idle
  const home = both({ Oaks: wk({ g: 3, h: 2, signed: 0.4, reach: 0.5, venueShare: 2 / 3 }), "A's": wk({ g: 0 }) });
  assert('a club on a home-game week: the Factors cell says "the game week" and the growth moved up', /[Tt]he game week \+\d\.\d\d/.test(home.n.fac[OAKS][0]) && /growth 10\.80% → 11\.\d\d%/.test(home.n.fac[OAKS][0]), home.n.fac[OAKS][0]);
  vsMain('the home-week club row against main', '… where main\'s row did not move by a game week', () => [home.n.rg[OAKS][1] !== home.m.rg[OAKS][1] && !/[Tt]he game week/.test(home.m.fac[OAKS][0]), home.n.fac[OAKS][0] + ' | ' + home.m.fac[OAKS][0]]);
  {
    const quiet = mod.bizDriftOne_(CFG, { id: 'BIZ-00074', sector: 'Sports', hood: 'Baylight District', growth: 10.8, revenue: 62949536, stated: 250 }, { streak: 0, win: 0, ship: 0 },
      { sportsWeek: 0.4 * Math.min(1, 2 / 3), coverageDeviation: null, mayorApproval: null }, 110);
    assert('… parts.sports = signed × min(1, venueShare) × bizSportsWeekPp × bizEventShockScale (0.4 × 2/3 × 2 = 0.5333)', Math.abs(quiet.parts.sports - 0.4 * (2 / 3) * 2) < 1e-9, String(quiet.parts.sports));
  }
  assert('… the club is absent from S.sportsWeekBars (the bars list stays bar-only)', home.nBars && !home.nBars.ids.includes('BIZ-00074') && !home.nBars.ids.includes('BIZ-00005'), JSON.stringify(home.nBars));
  vsMain('the bars list against main', '… S.sportsWeekBars and the bar count equal to main', () => [JSON.stringify(home.nBars) === JSON.stringify(home.mBars) && home.nOut.sportsBars === home.mOut.sportsBars, JSON.stringify([home.nBars, home.mBars])]);
  vsMain('the home week\'s other rows against main', '… every bar and every other row (the idle A\'s, Gridiron, the grounds) byte-equal to main', () => [rowsEqual(home, [OAKS]), JSON.stringify([home.n, home.m])]);
  const away = both({ Oaks: wk({ g: 2, h: 0, signed: 0.3, reach: 1, venueShare: 0 }) });
  assert('an away-only week → no game-week term on the club row', !/[Tt]he game week/.test(away.n.fac[OAKS][0]), away.n.fac[OAKS][0]);
  vsMain('the away week against main', 'an away-only week → the club\'s term is 0: every row equal to main', () => [rowsEqual(away, []) && JSON.stringify(away.nBars) === JSON.stringify(away.mBars), JSON.stringify([away.n.fac[OAKS], away.m.fac[OAKS]])]);
  const other = both({ "A's": wk({ g: 3, h: 3, signed: -0.5, reach: 0.5, venueShare: 1 }), Oaks: wk({ g: 0, signed: 0.9 }) });
  assert('the A\'s at home: the A\'s row takes it (a loss: "the game week −"); the idle Oaks takes none', /[Tt]he game week −\d\.\d\d/.test(other.n.fac[AS][0]) && !/[Tt]he game week/.test(other.n.fac[OAKS][0]), JSON.stringify([other.n.fac[AS], other.n.fac[OAKS]]));
  vsMain('the A\'s home week against main', '… the idle Oaks and every other row equal to main, bars equal to main', () => [rowsEqual(other, [AS]) && JSON.stringify(other.nBars) === JSON.stringify(other.mBars), JSON.stringify([other.n.fac[AS], other.n.fac[OAKS]])]);
  const none = both({ Oaks: wk({ g: 0, signed: 0.7 }), "A's": wk({ g: 0 }) });
  const nothing = both(undefined);
  assert('a week with no game anywhere (or no week object) → no game-week term on any row, no bars list', none.n.fac.concat(nothing.n.fac).every(f => !/[Tt]he game week/.test(f[0])) && none.nBars === undefined && nothing.nBars === undefined);
  vsMain('the no-game weeks against main', 'a week with no game anywhere (or no week object) → every row equal to main', () => [rowsEqual(none, []) && rowsEqual(nothing, [])]);
  assert('the club key is CLUB_BOOKS_\'s feed key, the keys S.sportsWeek carries (Oaks, A\'s)', global.clubBooks_('BIZ-00074').feed === 'Oaks' && global.clubBooks_('BIZ-00005').feed === "A's" && global.clubBooks_('BIZ-G1') === null);
}
console.log('engine.193 (b): institutions settle toward their class normal');
{
  const quiet = { chaosAtBusiness: 0, chaosInHood: 0, initiativeAdvanced: false, coverageDeviation: null, vitality: 6.0, vitalityMedian: 6.0, mayorApproval: 60 };
  const ousd = { id: 'BIZ-00016', sector: 'Education', hood: 'City-wide', growth: 8.89, revenue: null, stated: 5201 };
  const d = mod.bizDriftOne_(CFG, ousd, { streak: 0, win: 0 }, quiet, 110);
  assert('an institution 6.89pp over its class (education 2) closes 5% of the gap: settle −0.3445', Math.abs(d.parts.settle + 0.3445) < 1e-9, String(d.parts.settle));
  assert('the settle lands on growth beside the drift', Math.abs(d.growth - Math.round((8.89 + d.drift - 0.3445) * 100) / 100) < 1e-9, JSON.stringify(d));
  const shop = Object.assign({}, ousd, { stated: 12 });
  assert('a small business holds its own track (no settle)', mod.bizDriftOne_(CFG, shop, { streak: 0, win: 0 }, quiet, 110).parts.settle === 0);
  assert('rate 0 turns it off', mod.bizDriftOne_(Object.assign({}, CFG, { bizSettleRate: 0 }), ousd, { streak: 0, win: 0 }, quiet, 110).parts.settle === 0);
  const low = Object.assign({}, ousd, { sector: 'Healthcare', growth: 1 });
  assert('below its class normal it rises toward it (health 3)', mod.bizDriftOne_(CFG, low, { streak: 0, win: 0 }, quiet, 110).parts.settle > 0);
  // 52 quiet Cycles: the ratchet cools, events and noise still move it
  let g = 8.89; const path = [];
  for (let c = 111; c <= 162; c++) { g = mod.bizDriftOne_(CFG, Object.assign({}, ousd, { growth: g }), { streak: 0, win: 0 }, quiet, c).growth; if ((c - 110) % 13 === 0) path.push(g); }
  assert('52 quiet Cycles: OUSD cools by quarters toward 2 and stays above the floor (' + path.join(' → ') + ')', path[0] < 6.5 && path[3] < 3.5 && path[3] > 0.5, path.join(','));
  const ship = mod.bizDriftOne_(CFG, Object.assign({}, ousd, { sector: 'Port & Logistics' }), { streak: 0, win: 0, ship: -3 }, Object.assign({}, quiet, { shipOffset: -3 }), 110);
  assert('the settle reads the shock-free track: a ship offset is not mistaken for cooling', Math.abs(ship.parts.settle - 0.05 * (2 - (8.89 + 3))) < 1e-9, String(ship.parts.settle));
  // G-EC50: one log line per institution, none for a small business
  const lines = []; global.Logger = { log: (m) => lines.push(String(m)) };
  const bl = BL.map(r => r.slice()); bl[4][4] = 1201; bl[4][7] = 10.93;
  mod.applyBusinessDynamics_(ctxWith({ bl: bl }));
  global.Logger = { log: () => {} };
  const settle = lines.filter(l => /engine\.193b settle:/.test(l));
  assert('G-EC50: exactly one settle line, for the institution, carrying settle + drift + parts', settle.length === 1 && /City Hall \(Downtown, default\) 10\.93 → [\d.]+ = settle -0\.45 \+ drift -?[\d.]+ \[ev .*noise -?[\d.]+\] \+ ship 0/.test(settle[0]), JSON.stringify(settle));
}
console.log('engine.356 hood score + who follows the hood');
{
  const ns = { A: { retailVitality: 10, sentiment: 0.1, crimeIndex: 0.6, trajectoryMomentum: 10, eventAttractiveness: 8, migrationFlow: 5, medianIncome: 120000, boomIndex: 1 },
               B: { retailVitality: 6,  sentiment: 0.0, crimeIndex: 0.7, trajectoryMomentum: 0,  eventAttractiveness: 5, migrationFlow: -5, medianIncome: 70000, boomIndex: -1 },
               C: { retailVitality: 8,  sentiment: 0.05, crimeIndex: 0.65, trajectoryMomentum: 5, eventAttractiveness: 6, migrationFlow: 0, medianIncome: 95000, boomIndex: 0 },
               D: { retailVitality: null } };
  const sc = mod.bizHoodScores_(ns, CFG);
  assert('the middle hood on every signal scores 0; a hood with no signal at all gets no score', sc.C === 0 && sc.D === null, JSON.stringify(sc));
  const noVit = mod.bizHoodScores_({ A: Object.assign({}, ns.A, { retailVitality: null }), B: ns.B, C: ns.C }, Object.assign({}, CFG, { bizHoodWeight_vitality: 0 }));
  assert('shop health off and missing: the hood still scores from the other seven (agy read 2026-11-21, finding 2)', typeof noVit.A === 'number' && noVit.A > 0, JSON.stringify(noVit));
  // A vs median C: vit +2/8, sent +0.05/0.35, crime -(-0.05)/0.2, mom +1, events +2/5, migration +1, income +25000/80000, boom +1 -> mean
  const a = (0.25 + 0.05 / 0.35 + 0.25 + 1 + 0.4 + 1 + 0.3125 + 1) / 8;
  assert('a strong hood scores the mean of its eight signals, each from the city middle / its unit', Math.abs(sc.A - Math.round(a * 1000) / 1000) < 1e-9 && sc.B < 0, sc.A + ' vs ' + a);
  const off = mod.bizHoodScores_(ns, Object.assign({}, CFG, { bizHoodWeight_vitality: 0, bizHoodWeight_sentiment: 0, bizHoodWeight_crime: 0, bizHoodWeight_events: 0, bizHoodWeight_migration: 0, bizHoodWeight_income: 0, bizHoodWeight_boom: 0 }));
  assert('weight 0 turns a signal off: momentum alone -> A +1, B -1', off.A === 1 && off.B === -1, JSON.stringify(off));
  assert('franchises and stadiums never follow the hood; the academy and a sports bar do', mod.bizIsFranchise_('BIZ-00074', 'Sports') && mod.bizIsFranchise_('BIZ-00005', 'Sports Franchise') && mod.bizIsFranchise_('BIZ-00063', 'As Stadium') && !mod.bizIsFranchise_('BIZ-00103', 'Sports') && !mod.bizIsFranchise_('BIZ-00041', 'Sports Bar & Dining'));
}

console.log('engine.386 — the business tax leaves the firm on tax day');
{
  assert('a firm owes the rate x its stored revenue, whole dollars; blank, zero and negative revenue owe nothing; rate 0 owes nothing',
    mod.bizTaxLevy_(4000000, 0.01) === 40000 && mod.bizTaxLevy_(370050, 0.01) === 3701 && mod.bizTaxLevy_(null, 0.01) === 0 &&
    mod.bizTaxLevy_(0, 0.01) === 0 && mod.bizTaxLevy_(-500, 0.01) === 0 && mod.bizTaxLevy_(4000000, 0) === 0);
  assert('an unreadable revenue (Infinity) owes nothing; a firm never owes more than its row holds; revenue under $50 at 1% owes $0',
    mod.bizTaxLevy_(Infinity, 0.01) === 0 && mod.bizTaxLevy_(1000.4, 1) === 1000 && mod.bizTaxLevy_(49, 0.01) === 0);
  const biz = { id: 'BIZ-X', sector: 'Retail', hood: 'Temescal', growth: 2, revenue: 1000000 };
  const quiet = { chaosAtBusiness: false, chaosInHood: false, initiativeAdvanced: false, coverageDeviation: null, vitality: 6.0, vitalityMedian: 6.0, mayorApproval: 60 };
  const plain = mod.bizDriftOne_(CFG, biz, { streak: 3, win: 1 }, quiet, 120);
  const taxed = mod.bizDriftOne_(CFG, biz, { streak: 3, win: 1 }, Object.assign({}, quiet, { taxLevy: 10000 }), 120);
  assert('the drift: revenue is the week\'s revenue less the levy; growth, drift, streak and window are the same number', taxed.revenue === plain.revenue - 10000 &&
    taxed.growth === plain.growth && taxed.drift === plain.drift && taxed.streak === plain.streak && taxed.win === plain.win && taxed.parts.tax === 10000 && plain.parts.tax === 0,
    JSON.stringify([plain.revenue, taxed.revenue]));
  const fall = mod.bizDriftOne_(CFG, Object.assign({}, biz, { growth: -9, revenue: 100000 }), { streak: 0, win: 0 }, Object.assign({}, quiet, { taxLevy: 100000 }), 120);
  assert('the drift: a levy larger than the week\'s revenue takes what is there — revenue 0, never below, and parts.tax is what was taken', fall.revenue === 0 && fall.parts.tax > 0 && fall.parts.tax < 100000, JSON.stringify([fall.revenue, fall.parts.tax]));
  assert('the drift: blank revenue stays blank under a levy', mod.bizDriftOne_(CFG, Object.assign({}, biz, { revenue: null }), { streak: 0, win: 0 }, Object.assign({}, quiet, { taxLevy: 10000 }), 120).revenue === null);

  // the pass: the same ledger on an ordinary Cycle and on tax day
  const S0 = () => ({ cycleId: 120, treasury: { balance: 1000000, cycle: 120, entries: 0, lastTaxCycle: 0, lastBusinessTaxCycle: 0 } });
  const TL = [BL_H,
    ['BIZ-00001', 'Civis Systems', 'Civic Tech', 'West Oakland', 41, 230000, 60000000, 15, ''],
    ['BIZ-00002', 'Brie Bouquets', 'Retail & Food', 'Temescal', 5, 37000, 370050, 1, ''],
    ['BIZ-00003', 'Firehouse 29', 'Education', 'West Oakland', 20, 76000, '', 1, ''],
    ['', 'a row with no id', 'Retail', 'Temescal', 1, 1, 500000, 1, ''],
    ['BIZ-00005', 'In the red', 'Retail', 'Temescal', 2, 30000, -2000, 1, ''],
    ['BIZ-00006', 'Winding down', 'Retail', 'Temescal', 3, 30000, 200000, -10, ''],
    ['BIZ-00007', 'No sales', 'Retail', 'Temescal', 2, 30000, 0, 1, '']];
  const PREV = { businessDynamics: { 'BIZ-00006': [9, 0, 118, 0] } };
  const pass = (rate, bl) => { taxRateToday = rate; treasuryPosts = []; ranges = [];
    const ctx = ctxWith({ bl: (bl || TL).map(r => r.slice()), S: Object.assign(S0(), { previousCycleState: PREV, canonHoods: {} }) });
    const out = mod.applyBusinessDynamics_(ctx); taxRateToday = 0;
    return { ctx, out, vals: ranges[0].values, ranges: ranges.slice(), posts: treasuryPosts.slice() }; };
  // hoods resolve as themselves, so the hood momentum is tallied
  global.resolveHoodOrChild_ = (ctx, h) => h;
  const off = pass(0), on = pass(0.01);
  assert('an ordinary Cycle: no treasury row, no S.businessTax, no business tax Cycle stamped', off.posts.length === 0 && off.ctx.summary.businessTax === undefined &&
    off.ctx.summary.treasury.lastBusinessTaxCycle === 0 && off.out.taxFirms === undefined);
  const levies = [600000, 3701, 0, 0, 0, 2000, 0];
  assert('tax day: every row with an id and revenue above 0 ends at its ordinary revenue less 1% of its stored revenue',
    on.vals.every((v, i) => (off.vals[i][0] === '' ? v[0] === '' : v[0] === off.vals[i][0] - levies[i])), JSON.stringify([off.vals, on.vals]));
  assert('tax day: Growth_Rate is the same number on every row', on.vals.every((v, i) => v[1] === off.vals[i][1]));
  assert('tax day: a blank-revenue firm, a no-id row, a firm in the red and a firm with no sales pay nothing', on.vals[2][0] === '' && on.vals[3][0] === 500000 && on.vals[4][0] === off.vals[4][0] && on.vals[6][0] === off.vals[6][0]);
  assert('tax day: a firm already winding down still pays on the revenue left on its row', on.vals[5][0] === 200000 - 2000 && off.vals[5][0] === 200000);
  assert('tax day: one BUSINESS-TAX row, the sum of the levies, posted even at zero, naming the firms and the rate from the dial',
    on.posts.length === 1 && on.posts[0].cp === 'BUSINESS-TAX' && on.posts[0].amt === 605701 && on.posts[0].allowZero === true && /^3 firms paid 1% of revenue/.test(on.posts[0].note), JSON.stringify(on.posts));
  const debited = on.vals.reduce((t, v, i) => t + (off.vals[i][0] === '' ? 0 : off.vals[i][0] - v[0]), 0);
  assert('tax day: what the city is credited is what the firms were debited, to the dollar', debited === on.posts[0].amt && on.ctx.summary.businessTax.total === debited &&
    on.ctx.summary.businessTax.firms === 3 && on.ctx.summary.businessTax.rate === 0.01 && on.out.taxTotal === debited, debited);
  assert('tax day: the business side stamps its own last tax Cycle', on.ctx.summary.treasury.lastBusinessTaxCycle === 120 && on.ctx.summary.treasury.lastTaxCycle === 0);
  assert('tax day: streaks, windows, sheds and closures are what they were', JSON.stringify(on.ctx.summary.businessDynamicsState) === JSON.stringify(off.ctx.summary.businessDynamicsState) &&
    JSON.stringify(on.ctx.summary.businessDeclines) === JSON.stringify(off.ctx.summary.businessDeclines) && on.out.closed === off.out.closed);
  assert('tax day: the hood business momentum is the week\'s trade before tax — the same numbers as an ordinary Cycle', Object.keys(on.ctx.summary.hoodBusinessMomentum).length === 2 &&
    JSON.stringify(on.ctx.summary.hoodBusinessMomentum) === JSON.stringify(off.ctx.summary.hoodBusinessMomentum), JSON.stringify(on.ctx.summary.hoodBusinessMomentum));
  // two firms in one hood, far apart in growth, under a heavy levy: tallying the taxed revenue would shift the weights
  const TWO = [BL_H, ['BIZ-00011', 'Fast', 'Retail', 'Temescal', 3, 30000, 1000000, 30, ''], ['BIZ-00012', 'Slow', 'Retail', 'Temescal', 3, 30000, 1000000, -8, '']];
  const twoOff = pass(0, TWO), twoOn = pass(0.5, TWO);
  assert('tax day: a hood of a fast firm and a slow one keeps its weighted growth under any levy', twoOn.posts[0].amt === 1000000 &&
    twoOn.ctx.summary.hoodBusinessMomentum.Temescal.growth === twoOff.ctx.summary.hoodBusinessMomentum.Temescal.growth, JSON.stringify([twoOff.ctx.summary.hoodBusinessMomentum, twoOn.ctx.summary.hoodBusinessMomentum]));
  const all = pass(1);
  assert('rate dial at 1: no revenue goes below zero and the credit is still exactly the debits', all.vals.every((v, i) => off.vals[i][0] === '' || typeof off.vals[i][0] !== 'number' || v[0] >= Math.min(0, off.vals[i][0])) &&
    all.posts[0].amt === all.vals.reduce((t, v, i) => t + (off.vals[i][0] === '' ? 0 : off.vals[i][0] - v[0]), 0), JSON.stringify(all.vals));
  // a firm whose week falls: at rate 1 its levy (all it had stored) is more than the drifted revenue — the clamp inside the full pass
  const FALL = [BL_H, ['BIZ-00021', 'Falling', 'Retail', 'Temescal', 3, 30000, 1000000, -9, ''], ['BIZ-00022', 'Rising', 'Retail', 'Temescal', 3, 30000, 500000, 12, '']];
  const fallOff = pass(0, FALL), fallOn = pass(1, FALL);
  assert('rate dial at 1, a falling firm: its revenue is 0, not negative, and the city is credited what was there — less than the levy asked',
    fallOff.vals[0][0] < 1000000 && fallOn.vals[0][0] === 0 && fallOn.vals[1][0] === fallOff.vals[1][0] - 500000 &&
    fallOn.posts[0].amt === fallOff.vals[0][0] + 500000 && fallOn.posts[0].amt < 1500000, JSON.stringify([fallOff.vals, fallOn.vals, fallOn.posts[0].amt]));
  const odd = pass(0.0125);
  assert('the note prints the dial, not a fixed 1%', /paid 1\.25% of revenue/.test(odd.posts[0].note), odd.posts[0].note);
  // non-adjacent columns: the levy rides the revenue column intent
  const split = TL.map(r => r.slice()); split.forEach(r => { const g = r[7]; r[7] = r[8]; r[8] = g; }); split[0][7] = 'Key_Personnel'; split[0][8] = 'Growth_Rate';
  const sOff = pass(0, split), sOn = pass(0.01, split);
  assert('tax day with Growth_Rate apart from Annual_Revenue: two intents, the revenue one carries the levy', sOn.ranges.length === 3 && sOn.ranges[0].values[0][0] === sOff.ranges[0].values[0][0] - 600000 && sOn.posts[0].amt === 605701);
  // the credit cannot post: nothing is written
  treasuryPostFails = true; taxRateToday = 0.01; ranges = []; let threw = '';
  try { mod.applyBusinessDynamics_(ctxWith({ bl: TL.map(r => r.slice()), S: S0() })); } catch (e) { threw = e.message; }
  treasuryPostFails = false; taxRateToday = 0;
  assert('tax day, the treasury row does not post: the step throws before any revenue is queued — no debit without the credit', /BUSINESS-TAX row did not post/.test(threw) && ranges.length === 0, threw);
  // the closure floor reads the taxed number: retail floor = 40% of 380,000 = 152,000; 7 weeks of decline carried
  const EDGE = [BL_H, ['BIZ-00009', 'At the line', 'Retail', 'Temescal', 4, 30000, 152800, -5, '']];
  const edge = (rate) => { taxRateToday = rate; treasuryPosts = []; ranges = [];
    const ctx = ctxWith({ bl: EDGE.map(r => r.slice()), S: Object.assign(S0(), { previousCycleState: { businessDynamics: { 'BIZ-00009': [7, 0, 0, 0] } } }) });
    const out = mod.applyBusinessDynamics_(ctx); taxRateToday = 0; return { out, rev: ranges[0].values[0][0], closures: ctx.summary.businessClosures }; };
  const e0 = edge(0), e1 = edge(0.01);
  assert('a firm eight weeks down and just over the revenue line stays open on an ordinary Cycle and closes on tax day — the floor reads the taxed revenue',
    e0.out.closed === 0 && e0.rev >= 152000 && e1.out.closed === 1 && e1.rev < 152000 && e1.closures.length === 1, JSON.stringify([e0.rev, e1.rev, e0.out.closed, e1.out.closed]));
}

console.log('engine.375 — the Factors cell (draft)');
{
  ranges = [];
  const bl = BL.map(r => r.slice()); bl[0] = bl[0].concat(['Factors']); for (let i = 1; i < bl.length; i++) bl[i].push('old');
  const ctx = ctxWith({ bl, S: { chaosBusinessFold: { 'BIZ-00002': -1 } } });
  mod.applyBusinessDynamics_(ctx);
  const fac = ranges.find(x => x.c === 10);
  assert('an armed column is written from row 2, one cell per row, priority 90', fac && fac.r === 2 && fac.values.length === 4 && fac.priority === 90);
  const all = fac.values.map(v => v[0]);
  assert('every row reads "C110: growth a% → b%"', all.every(t => /^C110: growth -?\d+\.\d\d% → -?\d+\.\d\d%/.test(t)), JSON.stringify(all));
  const brie = all[1];
  assert('the chaos at Brie Bouquets is named with a minus', /[Cc]haos on the street −\d\.\d\d/.test(brie), brie);
  // the parts shown add up to the drift's share of the move (no clamp on this row): sum of shown points ≈ growth change
  const m = brie.match(/growth (-?[\d.]+)% → (-?[\d.]+)%/); const shown = (brie.match(/[+−]\d+\.\d\d/g) || []).map(x => (x[0] === '−' ? -1 : 1) * Number(x.slice(1))).reduce((a, b) => a + b, 0);
  assert('the parts shown sum to the growth change (within rounding)', Math.abs(shown - (Number(m[2]) - Number(m[1]))) <= 0.02 * 12, brie + ' | ' + shown);
  assert('the helper: tax day and the spot card read in words', /Tax day: \$1,234 paid\. At the door: down 3 weeks running; let 1 go; minor fire\./.test(
    mod.bizWeekFactors_(120, 2, { growth: 1.5, drift: -0.5, disrupted: false, parts: { ev: -0.5, vit: 0, pressure: 0, shock: 0, noise: 0, chaos: -0.5, initiative: 0, coverage: 0, sports: 0, weather: 0, settle: 0, ship: 0, tax: 1234 } },
      CFG, { streak: 3, shed: 1, lift: false, chaos: ['minor_fire'] })));
  assert('nothing moved → said so', /Nothing moved it\.$/.test(mod.bizWeekFactors_(120, 2, { growth: 2, drift: 0, parts: {} }, CFG, null)));
}

console.log('engine.375 — the week\'s event causes kept, nothing moved');
{
  // the pre-engine.375 bizDriftOne_ (main 7370e3476 = PROD stage 123) beside this one, on a grid of inputs: every number equal; the causes sum to the pre-clamp events
  const vm = require('vm');
  const mainSrc = gitShowOrNull('7370e3476', 'phase05-citizens/applyBusinessDynamics.js');
  let old = null;
  if (mainSrc) {
    const box = { Logger: global.Logger, seedUnit_: global.seedUnit_, pressureBar_: global.pressureBar_, MINT_GAME_TEAMS_: global.MINT_GAME_TEAMS_, module: { exports: {} } };
    vm.createContext(box); vm.runInContext(mainSrc, box);
    old = box.bizDriftOne_;
  }
  let n = 0, same = 0, sums = 0, bad = '';
  const S = [-1, 0, 1], cov = [null, -0.3, 0.05, 0.4], wx = [null, 1, 1.25], sw = [0, -1, 0.6];
  for (const ca of S) for (const ch of S) for (const ia of [false, true]) for (const fl of [false, true]) for (const cd of cov) for (const w of wx) for (const sp of sw) {
    const biz = { id: 'BIZ-' + (n % 7), sector: n % 2 ? 'Retail & Food' : 'Civic Tech', hood: 'Temescal', growth: (n % 9) - 3, revenue: 500000 + n, stated: n % 3 ? 20 : 1200 };
    const inp = { chaosAtBusiness: ca, chaosInHood: ch, initiativeAdvanced: ia, initiativeFailing: fl, coverageDeviation: cd, weatherImpact: w, sportsWeek: sp,
      vitality: 6, vitalityMedian: 6, mayorApproval: 60, hoodScore: 0.2, classMiddle: 2, taxLevy: n % 5 ? 0 : 900 };
    const ps = { streak: n % 4, win: n % 3, ship: 0 };
    const b = mod.bizDriftOne_(CFG, biz, ps, inp, 110 + (n % 3));
    if (old) {
      const a = old(CFG, biz, ps, inp, 110 + (n % 3));
      const strip = (x) => { const q = Object.assign({}, x.parts); delete q.chaos; delete q.initiative; delete q.coverage; delete q.weather; return Object.assign({}, x, { parts: q }); };
      if (JSON.stringify(strip(a)) === JSON.stringify(strip(b))) same++; else if (!bad) bad = JSON.stringify([a, b]).slice(0, 300);
    }
    const raw = b.parts.chaos + b.parts.initiative + b.parts.coverage + b.parts.sports + b.parts.weather;
    const cap = CFG.bizEventCap; if (Math.abs(Math.max(-cap, Math.min(cap, raw)) - b.parts.ev) < 1e-9) sums++;
    n++;
  }
  if (old) assert('every number main returns is returned unchanged (' + n + ' cases)', same === n, bad);
  else skipNoGit('7370e3476', 'the pre-engine.375 bizDriftOne_ grid (' + n + ' cases)');
  assert('chaos + initiative + coverage + game week + weather, clamped, = the events part (' + n + ' cases)', sums === n);
  const q = mod.bizDriftOne_(CFG, { id: 'BIZ-Q', sector: 'Retail', hood: 'Temescal', growth: 1, revenue: 1000 }, { streak: 0, win: 0 },
    { chaosAtBusiness: -1, chaosInHood: 0, initiativeFailing: true, coverageDeviation: 0.05, weatherImpact: 1.2, vitality: 6, vitalityMedian: 6, mayorApproval: 60 }, 110);
  assert('each cause carries its own sign', q.parts.chaos < 0 && q.parts.initiative < 0 && q.parts.coverage > 0 && q.parts.weather < 0, JSON.stringify(q.parts));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
