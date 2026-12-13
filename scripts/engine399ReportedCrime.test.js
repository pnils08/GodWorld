/**
 * engine.399 — the reported crime count (builder 2026-12-12, "A," then "B").
 * Phase 3 queues each hood's Crime_Metrics row with ReportedIncidents / ReportingRate and a blank
 * ReportedClearance, and keeps the queued array on S.crimeMetricsRowCells; Phase 4 fills arrests ÷
 * reported into that same array before Phase 10 writes it. Sheet-free.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

let passed = 0, failed = 0;
function check(label, ok, detail) {
  if (ok) { passed++; console.log('  ok   ' + label); }
  else { failed++; console.error('  FAIL ' + label + (detail ? ': ' + detail : '')); }
}

// ── Phase 3: the queued row ────────────────────────────────────────────────────────────────
const sb = { Logger: { log() {} }, console };
vm.createContext(sb);
for (const rel of ['utilities/writeIntents.js', 'utilities/ensureCrimeMetrics.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
}
const H = sb.CRIME_METRICS_HEADERS;
const sheetRows = [H.slice(), ['Temescal'].concat(Array(H.length - 1).fill('')), ['Fruitvale'].concat(Array(H.length - 1).fill(''))];
const sheet = {
  getLastColumn: () => H.length,
  getRange: () => ({ getValues: () => [H.slice()], setValue() { throw new Error('no header write expected'); } }),
  getDataRange: () => ({ getValues: () => sheetRows })
};
sb.requireTab_ = () => sheet;
const metric = (incidents, reported, rate) => ({ propertyCrimeIndex: 40, violentCrimeIndex: 30, responseTimeAvg: 8,
  clearanceRate: 0.3, incidentCount: incidents, propertyLevel: 40, violentLevel: 30, qolLevel: 40,
  reportedIncidentCount: reported, reportingRate: rate });
const p3 = { ss: {}, summary: { absoluteCycle: 120 } };
sb.batchUpdateCrimeMetrics_(p3, { Temescal: metric(6, 4, 0.62), Fruitvale: metric(2, 0, 0.62), Uptown: metric(3, 1, 0.44) });
const intents = p3.persist.updates;
const range = intents.filter(i => i.kind === 'range'), append = intents.filter(i => i.kind === 'append');
const cells = p3.summary.crimeMetricsRowCells;
const iRI = H.indexOf('ReportedIncidents'), iRR = H.indexOf('ReportingRate'), iRC = H.indexOf('ReportedClearance');

check('1a three columns at N–P, in order: ReportedIncidents, ReportingRate, ReportedClearance (engine.400 adds Q–X after them)',
  H.length === 24 && iRI === 13 && iRR === 14 && iRC === 15);
check('1b two existing hoods queue range rows, the new hood one append', range.length === 2 && append.length === 1);
check('1c the array on S.crimeMetricsRowCells is the one the range intent holds (same reference)',
  range.every(i => cells[i.values[0][0]] === i.values[0]));
check('1d the appended hood\'s array is the one the append intent holds', cells.Uptown === append[0].values[0]);
check('1e the row carries the reported count and rate, the reader clearance blank',
  cells.Temescal[iRI] === 4 && cells.Temescal[iRR] === 0.62 && cells.Temescal[iRC] === '');
check('1f IncidentCount and ClearanceRate keep the engine\'s own values',
  cells.Temescal[H.indexOf('IncidentCount')] === 6 && cells.Temescal[H.indexOf('ClearanceRate')] === 0.3);
check('1g the engine-column list starts with the three no reader is handed (engine.400 adds the full-count kinds and the carries)',
  JSON.stringify(sb.CRIME_ENGINE_COLS.slice(0, 3)) === JSON.stringify(['IncidentCount', 'ClearanceRate', 'ReportingRate']) && sb.CRIME_ENGINE_COLS.length === 8);

// ── Phase 4: arrests ÷ reported into the queued array ─────────────────────────────────────
const svc = require('../phase04-events/careJusticeService.js');
const logs = [];
global.Logger = { log: l => logs.push(String(l)) };
global.CRIME_METRICS_HEADERS = H;
const phaseBox = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'phase02-world-state/applyInitiativeImplementationEffects.js'), 'utf8'), phaseBox);
global.INITIATIVE_PHASE_INTENSITY_ = phaseBox.INITIATIVE_PHASE_INTENSITY_;
global.initiativePhaseIntensity_ = phaseBox.initiativePhaseIntensity_;
const contractBox = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'phase01-config/engine94SheetContract.js'), 'utf8'), contractBox);
global.civicStandStart_ = contractBox.civicStandStart_;
global.civicStandingRow_ = contractBox.civicStandingRow_;
global.civicStandPhase_ = contractBox.civicStandPhase_;
global.careJusticeResidentIndex_ = svc.careJusticeResidentIndex_;
const chaosCfg = require('../utilities/chaosCarsConfig.js');
global.loadChaosCarsConfig_ = chaosCfg.loadChaosCarsConfig_;
global.validateAllChaosConfigs_ = chaosCfg.validateAllChaosConfigs_;

const HOODS = ['Temescal', 'Fruitvale', 'Uptown'];
function p4ctx(withCells, crimeOverride) {
  const crime = {}, demo = {};
  const base = { Temescal: { incidentCount: 6, clearanceRate: 0.3, reportedIncidentCount: 4 },
    Fruitvale: { incidentCount: 2, clearanceRate: 0.3, reportedIncidentCount: 0 },
    Uptown: { incidentCount: 10, clearanceRate: 0.7, reportedIncidentCount: 1 } };
  for (const h of HOODS) { crime[h] = Object.assign({}, base[h], (crimeOverride || {})[h]); demo[h] = { students: 10, adults: 60, seniors: 30, sick: 20 }; }
  const summary = { cycleId: 120, crimeMetrics: { byNeighborhood: crime }, neighborhoodDemographics: demo,
    worldPopulation: { totalPopulation: 3000 } };
  if (withCells) {
    summary.crimeMetricsRowCells = {};
    for (const h of HOODS) { const r = Array(16).fill('x'); r[0] = h; r[iRC] = ''; summary.crimeMetricsRowCells[h] = r; }
  }
  return { rng: () => 0, config: { careJusticeAdmitPerSick: 0.02, careJusticeOariEligibleShare: 0.25,
    careJusticeExposureDial: 1, careVisitPerResident: 0 }, summary,
    ledger: { headers: ['POPID', 'Neighborhood', 'Status', 'Tier'], rows: [['SYNTHETIC-1', 'Temescal', 'active', 1]] },
    cache: { getData: name => name === 'Initiative_Tracker'
      ? { exists: true, values: [['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'PolicyDomain'], ['INIT-002', 'announced', 'Temescal', 'safety']] }
      : { exists: false, values: [] } } };
}
{
  const ctx = p4ctx(true);
  const d = svc.runCareJusticeDemand_(ctx);
  const rc = h => ctx.summary.crimeMetricsRowCells[h][iRC];
  const t = d.hoods.Temescal, u = d.hoods.Uptown;
  check('2a a hood\'s reader clearance = its arrests ÷ its reported count, 2 dp',
    rc('Temescal') === Math.round(t.judicialIntakes / 4 * 100) / 100, rc('Temescal') + ' vs jud ' + t.judicialIntakes);
  check('2b nothing reported → blank, not 0 and not a division by zero', rc('Fruitvale') === '' && d.hoods.Fruitvale.reportedClearance === '');
  check('2c more arrests than reported calls is kept as it is (no cap)', u.judicialIntakes > 1 && rc('Uptown') === u.judicialIntakes,
    'jud ' + u.judicialIntakes + ' cell ' + rc('Uptown'));
  check('2d only the ReportedClearance cell moves', HOODS.every(h => ctx.summary.crimeMetricsRowCells[h].filter((v, i) => i !== 0 && i !== iRC).every(v => v === 'x')));
  const sumJ = HOODS.reduce((a, h) => a + d.hoods[h].judicialIntakes, 0);
  check('2e the city: reported summed, clearance = all arrests ÷ all reported',
    d.city.reportedIncidents === 5 && d.city.reportedClearance === Math.round(sumJ / 5 * 100) / 100, JSON.stringify(d.city));
  check('2f the full count still makes the charges (incidentCount, not the reported count)',
    t.charges === 6 && u.charges === 10 && d.city.charges === 18);
  check('2g Phase 4 reads no sheet (ctx has no ss)', !('ss' in ctx));
}
{
  logs.length = 0;
  const ctx = p4ctx(false);
  const d = svc.runCareJusticeDemand_(ctx);
  check('3a no queued row this run (replay, a test): the demand still stands and the city line says which hoods went unfilled',
    d.city.charges === 18 && logs.some(l => /city charges=/.test(l) && /ReportedClearance not filled/.test(l) && /Temescal/.test(l)));
}
{
  const a = svc.runCareJusticeDemand_(p4ctx(true));
  const b = svc.runCareJusticeDemand_(p4ctx(true, { Temescal: { reportedIncidentCount: 1 }, Uptown: { reportedIncidentCount: 9 } }));
  check('4 the reported count moves no arrest (judicial intakes identical whatever was reported)',
    HOODS.every(h => a.hoods[h].judicialIntakes === b.hoods[h].judicialIntakes && a.hoods[h].charges === b.hoods[h].charges));
}

// ── Readers' shared helper (scripts/beatSliceKit.js) ─────────────────────────────────────
{
  const K = require('./beatSliceKit');
  check('5a the readers\' list of engine columns equals the engine\'s (one list, two runtimes)',
    JSON.stringify(K.CRIME_ENGINE_COLS) === JSON.stringify(sb.CRIME_ENGINE_COLS));
  check('5b a row whose tab has the column reads the reported pair', JSON.stringify(K.reportedCrime({ ReportedIncidents: '4', ReportedClearance: '0.5', IncidentCount: '6' })) === '{"incidents":4,"clearance":0.5,"reported":true}');
  check('5c a row from before the engine wrote the columns reads as readers had it, marked not reported (readers land with the engine)',
    JSON.stringify(K.reportedCrime({ IncidentCount: '6', ClearanceRate: '0.3' })) === '{"incidents":6,"clearance":0.3,"reported":false}');
  check('5d the switch is the column, never the cell: a blank reported cell (a failed write) reads null, never the full count',
    JSON.stringify(K.reportedCrime({ ReportedIncidents: '', ReportedClearance: '', IncidentCount: '6', ClearanceRate: '0.3' })) === '{"incidents":null,"clearance":null,"reported":true}');
  const kept = K.withoutCrimeEngineCols({ Neighborhood: 'Temescal', IncidentCount: 6, ClearanceRate: 0.3, ReportingRate: 0.62, ReportedIncidents: 4, ReportedClearance: 0.5 });
  check('5e withoutCrimeEngineCols keeps every column but the engine\'s three', JSON.stringify(Object.keys(kept)) === '["Neighborhood","ReportedIncidents","ReportedClearance"]');
  check('5f a row from before the columns keeps every column (nothing else to show yet)', Object.keys(K.withoutCrimeEngineCols({ Neighborhood: 'T', IncidentCount: 6 })).length === 2);
}

console.log('\nengine399ReportedCrime: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
