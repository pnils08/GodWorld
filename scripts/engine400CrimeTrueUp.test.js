/**
 * engine.400 — crime record true-up, cut 1: the three kinds and fines by kind.
 * The week's incident total is unchanged and split into property / violent / disorder by the three
 * levels' shares, exact every Cycle with a signed carried remainder; unnamed cleared charges are fined
 * by kind (disorder minor, property serious, violent grave). Sheet-free.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let passed = 0, failed = 0;
function check(label, ok, detail) {
  if (ok) { passed++; console.log('  ok   ' + label); }
  else { failed++; console.error('  FAIL ' + label + (detail !== undefined ? ': ' + JSON.stringify(detail) : '')); }
}
const sb = { Logger: { log() {} }, console };
vm.createContext(sb);
for (const rel of ['utilities/writeIntents.js', 'utilities/ensureCrimeMetrics.js', 'phase03-population/updateCrimeMetrics.js',
  'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase05-citizens/judicialLifecycle.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
}
const sum = k => k.property + k.violent + k.disorder;
const carrySum = c => c.split(',').map(Number).reduce((a, b) => a + b, 0);

console.log('1. the split');
{
  const sh = sb.crimeKindShares_(47.49, 25.05, 47.82);
  check('1a shares sum to 1', Math.abs(sh.property + sh.violent + sh.disorder - 1) < 1e-9);
  check('1b an unreadable set is thirds', sb.crimeKindShares_('', null, undefined).violent === 1 / 3);
  let r = sb.crimeKindSplit_(10, sh, '', null);
  check('1c ten incidents: 4 property, 2 violent, 4 disorder', r.kinds.property === 4 && r.kinds.violent === 2 && r.kinds.disorder === 4, r);
  check('1d the carries sum to 0', Math.abs(carrySum(r.carry)) < 0.002, r.carry);
  r = sb.crimeKindSplit_(0, sh, '', null);
  check('1e no incidents: 0,0,0 and no carry', sum(r.kinds) === 0 && r.carry === '0,0,0', r);
  // agy re-review 6: both of its breaking inputs sum
  check('1f count 2 at shares .35/.35/.3 sums to 2', sum(sb.crimeKindSplit_(2, { property: 0.35, violent: 0.35, disorder: 0.3 }, '', null).kinds) === 2);
  check('1g count 1 at shares .5/.5/0 sums to 1', sum(sb.crimeKindSplit_(1, { property: 0.5, violent: 0.5, disorder: 0 }, '', null).kinds) === 1);
  check('1h a malformed carry cell reads as 0,0,0', sum(sb.crimeKindSplit_(3, sh, 'x,1', null).kinds) === 3);
}

console.log('2. a small hood over 40 Cycles (agy 3b: 1 or 2 a week never rounds violent to 0 for good)');
{
  const sh = sb.crimeKindShares_(36.71, 20.88, 42.74); // Downtown C119
  let carry = '', tot = { property: 0, violent: 0, disorder: 0 }, n = 0, exact = true, carries = true;
  for (let c = 0; c < 40; c++) {
    const count = 1 + (c % 2);
    const r = sb.crimeKindSplit_(count, sh, carry, null);
    if (sum(r.kinds) !== count) exact = false;
    if (Math.abs(carrySum(r.carry)) > 0.01) carries = false;
    carry = r.carry; n += count;
    for (const k in tot) tot[k] += r.kinds[k];
  }
  check('2a every Cycle sums to its count', exact);
  check('2b the carries sum to 0 every Cycle', carries);
  {
    let c = '', w = 0, ok = true; const s2 = sb.crimeKindShares_(47.49, 25.05, 47.82);
    for (let i = 0; i < 20000; i++) { const r = sb.crimeKindSplit_(i % 15, s2, c, null); c = r.carry; const p = c.split(',').map(Number); w = Math.max(w, Math.abs(p[0] + p[1] + p[2])); if (Math.abs(p[0]) > 2) ok = false; }
    check('2b2 20,000 Cycles: the written carries sum to 0 to the thousandth every Cycle, none runs away (agy diff F2)', w < 1e-9 && ok, w);
  }
  check('2c violent gets its share over the run (60 incidents × 0.208 ≈ 12)', Math.abs(tot.violent - n * sh.violent) <= 1, tot);
  check('2d property and disorder too', Math.abs(tot.property - n * sh.property) <= 1 && Math.abs(tot.disorder - n * sh.disorder) <= 1, tot);
}

console.log('3. the reported split never shows more of a kind than there was');
{
  const sh = sb.crimeKindShares_(40, 30, 40);
  let bad = 0, sums = true;
  for (let t = 0; t <= 14; t++) for (let rep = 0; rep <= t; rep++) {
    const full = sb.crimeKindSplit_(t, sh, '0.4,-0.6,0.2', null);
    const r = sb.crimeKindSplit_(rep, sh, '-0.5,0.7,-0.2', full.kinds);
    if (sum(r.kinds) !== rep) sums = false;
    for (const k of ['property', 'violent', 'disorder']) if (r.kinds[k] > full.kinds[k]) bad++;
  }
  check('3a reported kinds sum to the reported count', sums);
  check('3b no reported kind over its full kind (120 cases)', bad === 0, bad);
  let threw = false; try { sb.crimeKindSplit_(3, sh, '', { property: 1, violent: 0, disorder: 1 }); } catch (e) { threw = true; }
  check('3c a count that does not fit the caps throws', threw);
}

console.log('4. the row');
{
  const H = sb.CRIME_METRICS_HEADERS;
  check('4a 24 columns, the eight kind columns at the end', H.length === 24 && H.slice(16).join() === 'PropertyIncidents,ViolentIncidents,DisorderIncidents,KindCarry,ReportedProperty,ReportedViolent,ReportedDisorder,ReportedKindCarry');
  const row = sb.crimeMetricsRowData_('X', { propertyCrimeIndex: 40, incidentCount: 5, kinds: { property: 2, violent: 1, disorder: 2 }, kindCarry: '0.1,-0.2,0.1',
    reportedIncidentCount: 3, reportedKinds: { property: 1, violent: 1, disorder: 1 }, reportedKindCarry: '0,0,0' }, 120);
  check('4b the kinds land in their columns', row.length === 24 && row[H.indexOf('PropertyIncidents')] === 2 && row[H.indexOf('ViolentIncidents')] === 1 &&
    row[H.indexOf('KindCarry')] === '0.1,-0.2,0.1' && row[H.indexOf('ReportedDisorder')] === 1, row.slice(16));
  check('4c a zero kind is written 0, not blank', sb.crimeMetricsRowData_('X', { kinds: { property: 0, violent: 0, disorder: 0 } }, 120)[16] === 0);
  const bare = sb.crimeMetricsRowData_('X', { propertyCrimeIndex: 40 }, 120);
  check('4d a caller with no kinds writes blanks', bare.slice(16).every(v => v === ''));
  check('4e a missing response time / clearance is blank, never 8 / 0.35', bare[H.indexOf('ResponseTimeAvg')] === '' && bare[H.indexOf('ClearanceRate')] === '');
  check('4e2 a whitespace reading is blank too (agy diff F5)', sb.crimeMetricsRowData_('X', { responseTimeAvg: '   ', clearanceRate: '  ' }, 120).slice(3, 5).join('|') === '|');
  check('4f a real reading is kept', sb.crimeMetricsRowData_('X', { responseTimeAvg: 9.7, clearanceRate: 0.19 }, 120).slice(3, 5).join() === '9.7,0.19');
  check('4g the engine column list drops the full-count kinds and both carries, keeps the reported kinds for readers',
    ['PropertyIncidents', 'ViolentIncidents', 'DisorderIncidents', 'KindCarry', 'ReportedKindCarry'].every(c => sb.CRIME_ENGINE_COLS.includes(c)) &&
    !sb.CRIME_ENGINE_COLS.some(c => /^Reported(Property|Violent|Disorder|Incidents|Clearance)$/.test(c)));
  for (const f of ['getCrimeProfile_', 'getHighCrimeNeighborhoods_', 'seedCrimeMetricsFromProfiles_', 'getCityWideCrimeStats_', 'getCrimeMetricsForNeighborhood_', 'updateCrimeMetrics_'])
    check('4h dead helper gone: ' + f, typeof sb[f] === 'undefined');
}

console.log('5. the court: fines by kind');
{
  const cfg = { fineRateMinor: 0.05, fineCapMinor: 5000, fineRateSerious: 0.10, fineCapSerious: 25000, fineRateGrave: 0.25 };
  const mk = (hoods, state) => ({ summary: { absoluteCycle: 120, careJusticeDemand: { cycle: 120, hoods }, neighborhoodState: state } });
  const sh = { property: 0.5, violent: 0.25, disorder: 0.25 };
  let c = sb.cityCourtRevenue_(mk({ A: { judicialIntakes: 4, kindShares: sh } }, { A: { medianIncome: 80000 } }), cfg, {});
  // 4 × (0.5 × 8,000 + 0.25 × 20,000 + 0.25 × 4,000) = 4 × 10,000
  check('5a 4 charges at shares .5/.25/.25 on an 80k median = 40,000', c.amount === 40000 && c.cases === 4, c);
  check('5b the kinds of the charges are on the result', c.byKind.property === 2 && c.byKind.violent === 1 && c.byKind.disorder === 1);
  c = sb.cityCourtRevenue_(mk({ A: { judicialIntakes: 4 } }, { A: { medianIncome: 80000 } }), cfg, {});
  check('5c a hood with no shares is all minor, as before', c.amount === 16000 && c.kinded === 0, c);
  c = sb.cityCourtRevenue_(mk({ A: { judicialIntakes: 4, kindShares: sh } }, { A: { medianIncome: 80000 } }), cfg, { A: 1 });
  check('5d a tracked arrest is taken out before the split', c.amount === 30000 && c.cases === 3, c);
  c = sb.cityCourtRevenue_(mk({ A: { judicialIntakes: 2, kindShares: sh }, B: { judicialIntakes: 3, kindShares: sh }, C: { judicialIntakes: 0, kindShares: sh } },
    { A: { medianIncome: 80000 } }), cfg, {});
  check('5e a hood with charges and no median is named in skipped, not unavailable', c.skipped.join() === 'B' && c.unavailable === '' && c.cases === 2, c);
  const note = sb.cityCourtNote_(c);
  check('5f the note keeps "<N> cleared" at its first character and names the hood', /^2 cleared charges, fined at the hood rate; no fine taken in B /.test(note), note);
  check('5g a week with nothing skipped reads as it always has', sb.cityCourtNote_({ cases: 30, skipped: [], kinded: 30, byKind: {} }) === '30 cleared charges, fined at the hood rate');
  c = sb.cityCourtRevenue_(mk({ A: { judicialIntakes: 4, kindShares: {} }, B: { judicialIntakes: 4, kindShares: { property: 'bad', violent: 0.5, disorder: 0.5 } } }, { A: { medianIncome: 80000 }, B: { medianIncome: 80000 } }), cfg, {});
  check('5g2 shares that are not three numbers summing to 1: priced at the minor fine and named, never $0 (agy diff F4)', c.amount === 32000 && c.badShares.join() === 'A,B' && /minor fine for want of kind shares: A, B$/.test(sb.cityCourtNote_(c)), c);
  check('5h no demand is still unavailable', sb.cityCourtRevenue_({ summary: {} }, cfg, {}).unavailable !== '');
}

console.log('\nengine400CrimeTrueUp: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
