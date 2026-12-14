#!/usr/bin/env node
'use strict';

/**
 * Run: node scripts/hoodTableCity.test.js
 *
 * pipeline.133 (docs/plans/2026-12-12-the-hood-table-counts-every-resident.md, Task 1).
 * tieHoodTableToCity_ (phase03-population/updateNeighborhoodDemographics.js): the
 * hood table's people sum to the city exactly; each hood keeps its share of the
 * table and its sick / unemployed / student ratios to rounding; Sick ≤ people and
 * Unemployed ≤ adults; a pure restatement is no demographic shift; the whole
 * function writes city-size counts on the fire it runs.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let passed = 0;
let failed = 0;
function assert(label, cond, detail) {
  if (cond) { passed++; console.log('ok ' + label); }
  else { failed++; console.log('FAIL ' + label + ': ' + (detail || 'condition false')); }
}

// ── sandbox: the same three files illnessEnvelope.test.js loads ─────────────
const logs = [];
const sandbox = {
  Logger: { log: m => logs.push(String(m)) },
  safeRand_: ctx => (ctx && typeof ctx.rng === 'function') ? ctx.rng : (() => 0.6),
};
vm.createContext(sandbox);
for (const rel of [
  ['phase03-population', 'applyDemographicDrift.js'],
  ['utilities', 'ensureNeighborhoodDemographics.js'],
  ['phase03-population', 'updateNeighborhoodDemographics.js'],
]) {
  const p = path.join(__dirname, '..', ...rel);
  vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: p });
}
const tie = sandbox.tieHoodTableToCity_;
const shiftsOf = sandbox.calculateDemographicShifts_;
assert('tieHoodTableToCity_ loaded', typeof tie === 'function');

const COLS = ['students', 'adults', 'seniors', 'unemployed', 'sick'];
const people = d => d.students + d.adults + d.seniors;
const tableSum = t => Object.keys(t).reduce((s, h) => s + people(t[h]), 0);
const clone = t => { const o = {}; for (const h of Object.keys(t)) o[h] = Object.assign({}, t[h]); return o; };
const pick5 = t => { const o = {}; for (const h of Object.keys(t)) { o[h] = {}; COLS.forEach(c => { o[h][c] = t[h][c]; }); } return o; };

// Invariants every tie must keep. `before` is the table as it was; `after` the tied table.
function checkTie(label, before, after, city, res) {
  const hoods = Object.keys(before);
  const k = city / tableSum(before);
  assert(label + ': Σ people = round(city) exactly', tableSum(after) === Math.round(city) && res.tableAfter === Math.round(city),
    tableSum(after) + ' vs ' + Math.round(city));
  assert(label + ': k returned = city ÷ table', Math.abs(res.k - k) < 1e-12 && res.tableBefore === tableSum(before), JSON.stringify(res));
  let bad = [];
  for (const h of hoods) {
    const a = after[h], b = before[h];
    for (const c of ['students', 'adults', 'seniors']) if (Math.abs(a[c] - b[c] * k) >= 1) bad.push(h + '.' + c + ' ' + a[c] + ' vs ' + (b[c] * k).toFixed(2));
    for (const c of ['sick', 'unemployed']) if (a[c] > Math.round(b[c] * k) || a[c] < 0) bad.push(h + '.' + c);
    if (!Number.isInteger(a.students) || !Number.isInteger(a.adults) || !Number.isInteger(a.seniors) || !Number.isInteger(a.sick) || !Number.isInteger(a.unemployed)) bad.push(h + ' non-integer');
  }
  assert(label + ': every people cell within 1 of its exact ×k; sick / unemployed never above round(×k)', bad.length === 0, bad.slice(0, 5).join('; '));
  bad = hoods.filter(h => after[h].sick > people(after[h]) || after[h].unemployed > after[h].adults);
  assert(label + ': caps — Sick ≤ people, Unemployed ≤ Adults in every hood', bad.length === 0, bad.join(','));
}

// Share and ratio preservation, to the rounding a hood of its size allows.
function checkRatios(label, before, after) {
  const T0 = tableSum(before), T1 = tableSum(after);
  const bad = [];
  for (const h of Object.keys(before)) {
    const b = before[h], a = after[h];
    const p0 = people(b), p1 = people(a);
    if (p0 === 0) continue;
    // A hood's people move by at most 3 from exact (one per cell); its share by 3 / table.
    if (Math.abs(p1 / T1 - p0 / T0) > 3 / T1 + 1e-12) bad.push(h + ' share ' + (p0 / T0).toFixed(6) + '→' + (p1 / T1).toFixed(6));
    // Ratios: each count is within 1 (people within 3) of its exact value, so the ratio moves by about (1 + ratio × 3) / p1.
    const tol = r => (1 + 3 * r) / p1 + 1e-9;
    const sr0 = b.sick / p0, sr1 = a.sick / p1;
    if (Math.abs(sr1 - sr0) > tol(sr0)) bad.push(h + ' sick/people ' + sr0.toFixed(5) + '→' + sr1.toFixed(5));
    const st0 = b.students / p0, st1 = a.students / p1;
    if (Math.abs(st1 - st0) > tol(st0)) bad.push(h + ' students/people ' + st0.toFixed(5) + '→' + st1.toFixed(5));
    if (b.adults > 0) {
      const ur0 = b.unemployed / b.adults, ur1 = a.unemployed / a.adults;
      if (Math.abs(ur1 - ur0) > (1 + ur0) / a.adults + 1e-9) bad.push(h + ' unemployed/adults ' + ur0.toFixed(5) + '→' + ur1.toFixed(5));
    }
  }
  assert(label + ': each hood keeps its share of the table and its sick / student / unemployed ratios to rounding', bad.length === 0, bad.slice(0, 5).join('; '));
}

// ═══════════════════════════════════════════════════════════════════════════
// A. The real table — the tracked dump in this tree, at the C119 city figure.
//    (The tracked dump is the Cycle its meta.json names; the tie is scale-free
//    in which Cycle it is, so the city figure 412,688 from C119 is the target.)
// ═══════════════════════════════════════════════════════════════════════════
const DUMP = path.join(__dirname, '..', 'output', 'beats', 'Neighborhood_Demographics.jsonl');
const CITY_C119 = 412688;
if (fs.existsSync(DUMP)) {
  const rows = fs.readFileSync(DUMP, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const real = {};
  for (const r of rows) {
    real[String(r.Neighborhood).trim()] = { students: Number(r.Students), adults: Number(r.Adults), seniors: Number(r.Seniors),
      unemployed: Number(r.Unemployed), sick: Number(r.Sick), SchoolQualityIndex: r.SchoolQualityIndex };
  }
  const before = clone(real);
  const prev = pick5(real);
  const res = tie(real, prev, CITY_C119);
  console.log('  real dump: ' + rows.length + ' hoods, table ' + res.tableBefore + ' → ' + res.tableAfter + ', k ' + res.k.toFixed(4));
  assert('A0 the dump has 22 hoods with people', rows.length === 22 && tableSum(before) > 0, rows.length + ' / ' + tableSum(before));
  checkTie('A real table at 412,688', before, real, CITY_C119, res);
  checkRatios('A real table at 412,688', before, real);
  assert('A other fields on the row are left as they are', Object.keys(real).every(h => real[h].SchoolQualityIndex === before[h].SchoolQualityIndex));
  assert('A the shift snapshot takes the same k (plain rounding)', Object.keys(prev).every(h => COLS.every(c => prev[h][c] === Math.round(before[h][c] * res.k))));
  // B. A pure restatement is no shift: last week ×k against this week ×k.
  const shifts = shiftsOf(prev, real);
  assert('B a pure rescale yields 0 shifts from calculateDemographicShifts_', shifts.length === 0, JSON.stringify(shifts.slice(0, 3)));
  // Without the snapshot's k, the same week reads as every hood booming — the guard is load-bearing.
  // The tracked dump is refreshed from live each week; since the first fire on pipeline.133 (C120) it IS the city-sized
  // table, so k against a recent city figure is ≈1 and no restatement happens to guard. The control is built on the
  // pre-133 shape instead: the same hoods at one ninth (the old table's ~11% of the city), tied to the city.
  const old = {}; for (const h of Object.keys(before)) { old[h] = Object.assign({}, before[h]); COLS.forEach(c => { old[h][c] = Math.round(before[h][c] / 9); }); }
  const oldBefore = clone(old), oldPrev = pick5(old);
  const oldRes = tie(old, oldPrev, CITY_C119);
  assert('B (control) the pre-133 shape restates by a large k', oldRes.k > 5, oldRes.k.toFixed(3));
  assert('B (control) with its snapshot taking k, the restatement is no shift', shiftsOf(oldPrev, old).length === 0);
  const unscaled = shiftsOf(pick5(oldBefore), old);
  assert('B (control) the unscaled snapshot reads the restatement as shifts', unscaled.length > 0, String(unscaled.length));

  // C. The week after: k ≈ 1.002 on a city-size table.
  const wk = clone(real);
  const wkBefore = clone(real);
  const wkPrev = pick5(real);
  const city2 = Math.round(tableSum(real) * 1.002);
  const res2 = tie(wk, wkPrev, city2);
  assert('C k within 1% of 1 on the week after', Math.abs(res2.k - 1) < 0.01 && Math.abs(res2.k - 1.002) < 1e-4, String(res2.k));
  checkTie('C k ≈ 1.002 week', wkBefore, wk, city2, res2);
  checkRatios('C k ≈ 1.002 week', wkBefore, wk);
  const moved = Object.keys(wk).filter(h => ['students', 'adults', 'seniors'].some(c => Math.abs(wk[h][c] - wkBefore[h][c]) > Math.ceil(wkBefore[h][c] * 0.002) + 1));
  assert('C no people cell moves more than its 0.2% + 1', moved.length === 0, moved.join(','));
  assert('C 0 shifts on a k ≈ 1.002 week', shiftsOf(wkPrev, wk).length === 0);
} else {
  assert('A tracked Neighborhood_Demographics dump readable at ' + DUMP, false, 'missing');
}

// ═══════════════════════════════════════════════════════════════════════════
// D. Caps — a hood whose adults round down while its sick / unemployed round up.
//    k = 1.5; both adult cells end .5; the remainder goes to the first hood in
//    table order, so A's adults floor to 4 while round(3 × 1.5) = 5.
// ═══════════════════════════════════════════════════════════════════════════
{
  const t = { B: { students: 0, adults: 1, seniors: 0, sick: 0, unemployed: 0 }, A: { students: 0, adults: 3, seniors: 0, sick: 3, unemployed: 3 } };
  const before = clone(t);
  const res = tie(t, {}, 6);
  assert('D the remainder goes by table order on a tie', t.B.adults === 2 && t.A.adults === 4, JSON.stringify(t));
  assert('D Sick capped at the hood\'s people, Unemployed at its adults', t.A.sick === 4 && t.A.unemployed === 4, JSON.stringify(t.A));
  checkTie('D caps', before, t, 6, res);
}

// ═══════════════════════════════════════════════════════════════════════════
// E. A seeded-size table (a handful of people per hood) — many shapes, one seed.
// ═══════════════════════════════════════════════════════════════════════════
{
  let s = 133;
  const lcg = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  let worst = '';
  let ok = true;
  for (let trial = 0; trial < 300; trial++) {
    const n = 1 + Math.floor(lcg() * 22);
    const t = {};
    for (let i = 0; i < n; i++) {
      const st = Math.floor(lcg() * 4), ad = Math.floor(lcg() * 8), se = Math.floor(lcg() * 4);
      const p = st + ad + se;
      t['H' + i] = { students: st, adults: ad, seniors: se, sick: Math.floor(lcg() * (p + 1)), unemployed: Math.floor(lcg() * (ad + 1)) };
    }
    if (tableSum(t) === 0) t.H0.adults = 1;
    const before = clone(t);
    const city = 1000 + lcg() * 500000;
    const res = tie(t, {}, city);
    const capBad = Object.keys(t).some(h => t[h].sick > people(t[h]) || t[h].unemployed > t[h].adults || t[h].sick < 0 || t[h].unemployed < 0);
    const cellBad = Object.keys(t).some(h => ['students', 'adults', 'seniors'].some(c => Math.abs(t[h][c] - before[h][c] * res.k) >= 1));
    if (tableSum(t) !== Math.round(city) || capBad || cellBad) { ok = false; worst = 'trial ' + trial + ' ' + JSON.stringify(before) + ' city ' + city; break; }
  }
  assert('E 300 seeded small tables: exact sum, every cell within 1 of exact, caps hold', ok, worst);
}

// ═══════════════════════════════════════════════════════════════════════════
// F. Throws — one clear error, never a silent pass.
// ═══════════════════════════════════════════════════════════════════════════
function throws(fn, re) { try { fn(); return false; } catch (e) { return re.test(e.message); } }
const small = () => ({ X: { students: 1, adults: 2, seniors: 1, sick: 0, unemployed: 0 } });
[0, -5, NaN, undefined, null, '', 'many', Infinity].forEach(v => {
  assert('F city ' + String(v) + ' throws', throws(() => tie(small(), {}, v), /not a positive number/));
});
for (const bad of [NaN, undefined, '12', -1, Infinity]) {
  for (const col of ['students', 'sick', 'unemployed']) {
    const t = small(); t[Object.keys(t)[0]][col] = bad;
    assert('F a hood ' + col + ' of ' + String(bad) + ' throws — never written as 0', throws(() => tie(t, {}, 1000), /not a count/));
  }
}
assert('F an empty table throws', throws(() => tie({}, {}, 1000), /holds no people/));
assert('F a table of zeros throws', throws(() => tie({ X: { students: 0, adults: 0, seniors: 0, sick: 0, unemployed: 0 } }, {}, 1000), /holds no people/));

// ═══════════════════════════════════════════════════════════════════════════
// G. The whole function: a tiny table lands at city size on the fire it runs.
// ═══════════════════════════════════════════════════════════════════════════
{
  const CONFIG = {
    schoolQuarterCycles: 13, schoolQuarterOffset: 0, publicSchoolYearlyCostPerChild: 0, schoolPressureWeight: 0.2, schoolFundingWeight: 2, schoolInitiativeWeight: 10, schoolFundingFloor: 1, schoolFullFundingPerChild: 0,
    illnessFallbackRate: 0.05, employmentFallbackRate: 0.91, illnessInitiativeRelief: 0.25, illnessConvergenceRate: 0.25, employmentConvergenceRate: 0.25,
    illnessHoodWeightMin: 0.5, illnessHoodWeightMax: 2.0,
  };
  const tiny = {
    Downtown: { students: 3, adults: 20, seniors: 4, sick: 1, unemployed: 1 },
    Temescal: { students: 5, adults: 18, seniors: 6, sick: 2, unemployed: 2 },
    KONO: { students: 1, adults: 4, seniors: 1, sick: 0, unemployed: 0 },
  };
  const CITY = 412688;
  let demo = clone(tiny);
  let written = null;
  sandbox.getNeighborhoodDemographics_ = () => demo;
  sandbox.batchUpdateNeighborhoodDemographics_ = (ss, map) => { written = clone(map); };
  const hoodState = {};
  Object.keys(tiny).forEach(h => { hoodState[h] = { noiseIndex: 5, medianIncome: 80000, crimeIndex: 0.7, sentiment: 0.5, housingPressure: 0, medianRent: 0, migrationFlow: 0 }; });
  const ctx = { ss: {}, config: Object.assign({}, CONFIG), rng: () => 0.6,
    summary: { cycleId: 200, worldPopulation: { totalPopulation: CITY }, demographicDrift: { illnessRate: 0.04, employmentRate: 0.95, migration: 120 },
      neighborhoodState: hoodState, weatherEvents: [], holiday: 'none', isFirstFriday: false, isCreationDay: false } };
  logs.length = 0;
  sandbox.updateNeighborhoodDemographics_(ctx);
  assert('G the write carries city-size counts: Σ people = city', written && tableSum(written) === CITY, written && String(tableSum(written)));
  assert('G S.neighborhoodDemographics carries the same tied table', tableSum(ctx.summary.neighborhoodDemographics) === CITY);
  assert('G caps hold on the write', Object.keys(written).every(h => written[h].sick <= people(written[h]) && written[h].unemployed <= written[h].adults));
  const popShifts = (ctx.summary.demographicShifts || []).filter(x => /^(students|adults|seniors)_shift$|^population_shift$/.test(x.type));
  // Migration 120 × table ÷ city rounds to 0 people a hood at this size: the fire is a restatement only.
  assert('G a restatement fire reads as no population shift', popShifts.length === 0, JSON.stringify(popShifts.slice(0, 3)));
  const want = 'updateNeighborhoodDemographics_ v1.5-p133: tie table ' + tableSum(tiny) + ' → city ' + CITY + ' (k ' + Math.round(CITY / tableSum(tiny) * 10000) / 10000 + ')';
  assert('G one tie log line: table, city, k', logs.filter(l => l === want).length === 1, want + ' | ' + logs.filter(l => /tie/.test(l)).join(' | '));
  assert('G the closing log line carries the same version tag', logs.some(l => /^updateNeighborhoodDemographics_ v1\.5-p133: Updated 3 neighborhoods/.test(l)));

  // The next fire on the written table: k ≈ 1, still exact.
  demo = clone(written);
  const before2 = tableSum(demo);
  const ctx2 = { ss: {}, config: Object.assign({}, CONFIG), rng: () => 0.6,
    summary: Object.assign({}, ctx.summary, { cycleId: 201, worldPopulation: { totalPopulation: CITY + 900 }, demographicShifts: undefined, neighborhoodDemographics: undefined }) };
  logs.length = 0;
  sandbox.updateNeighborhoodDemographics_(ctx2);
  const line = logs.find(l => /tie table/.test(l)) || '';
  const kNext = Number((line.match(/\(k ([0-9.]+)\)/) || [])[1]);
  assert('G next fire: Σ people = the new city exactly, k within 1% of 1', tableSum(written) === CITY + 900 && Math.abs(kNext - 1) < 0.01, line + ' sum ' + tableSum(written) + ' before ' + before2);
  const popShifts2 = (ctx2.summary.demographicShifts || []).filter(x => /^(students|adults|seniors)_shift$|^population_shift$/.test(x.type));
  assert('G next fire: no population shift from a 0.2% city step', popShifts2.length === 0, JSON.stringify(popShifts2.slice(0, 3)));

  // The city figure missing → the existing engine.249 guard throws before anything is written.
  written = null; demo = clone(tiny);
  const ctx3 = { ss: {}, config: Object.assign({}, CONFIG), rng: () => 0.6, summary: Object.assign({}, ctx.summary, { worldPopulation: {} }) };
  assert('G no city figure → throws, nothing written', throws(() => sandbox.updateNeighborhoodDemographics_(ctx3), /totalPopulation missing or not positive/) && written === null);
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
