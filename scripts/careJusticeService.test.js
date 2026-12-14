/** Synthetic, sheet-free Task 7 contract and shared Chaos Cars demand fixture. */
'use strict';

const HOODS = ['Fruitvale', 'Temescal'];
for (let i = 1; i <= 20; i++) HOODS.push('SYNTHETIC_HOOD_' + String(i).padStart(2, '0'));

function makeDemandFixture_(residentHood, ledger) {
  const picked = residentHood || 'Fruitvale';
  const hoods = {};
  const counts = {};
  if (ledger) {
    const iHood = ledger.headers.indexOf('Neighborhood');
    const iStatus = ledger.headers.indexOf('Status');
    for (const row of ledger.rows) {
      const status = iStatus < 0 ? '' : String(row[iStatus] || '').toLowerCase();
      if (['deceased', 'inactive', 'traded', 'pending'].includes(status)) continue;
      const hood = String(row[iHood] || '').trim();
      counts[hood] = (counts[hood] || 0) + 1;
    }
  } else counts[picked] = 1;
  for (const hood of HOODS) {
    const tracked = counts[hood] || 0;
    hoods[hood] = {
      charges: hood === picked ? 8 : 0, clearance: 0.25,
      judicialIntakes: hood === picked ? 2 : 0, sick: hood === picked ? 100 : 0,
      hospitalIntakes: hood === picked ? 2 : 0, hospitalIntakeType: 'illness',
      oariDeployed: hood === picked, oariEligible: hood === picked ? 2 : 0,
      oariDiversions: hood === picked ? 1 : 0,
      trackedResidents: tracked, tablePopulation: 100,
      ratePopulation: 1000, trackedShare: tracked / 1000
    };
  }
  return { cycle: 100, methodVersion: 'demand-v1', basis: 'hood-table', exposureDial: 1, hoods,
    unallocated: { status: 'unavailable' },
    city: { charges: 8, judicialIntakes: 2, sick: 100, hospitalIntakes: 2,
      oariEligible: 2, oariDiversions: 1, oariHoods: [picked] } };
}

module.exports = { makeDemandFixture_, HOODS };

if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const config = require('../utilities/chaosCarsConfig.js');
  const phaseBox = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,
    '../phase02-world-state/applyInitiativeImplementationEffects.js'), 'utf8'), phaseBox);
  global.INITIATIVE_PHASE_INTENSITY_ = phaseBox.INITIATIVE_PHASE_INTENSITY_;
  global.initiativePhaseIntensity_ = phaseBox.initiativePhaseIntensity_;
  const contractBox = {};   // civic.51 M20: the standing-row helpers
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../phase01-config/engine94SheetContract.js'), 'utf8'), contractBox);
  global.civicStandStart_ = contractBox.civicStandStart_;
  global.civicStandingRow_ = contractBox.civicStandingRow_;
  global.civicStandPhase_ = contractBox.civicStandPhase_;
  global.loadChaosCarsConfig_ = config.loadChaosCarsConfig_;
  global.validateAllChaosConfigs_ = config.validateAllChaosConfigs_;
  const logs = [];
  global.Logger = { log: line => logs.push(line) };
  const service = require('../phase04-events/careJusticeService.js');
  global.careJusticeResidentIndex_ = service.careJusticeResidentIndex_;
  const chaos = require('../phase04-events/chaosCarsEngine.js');
  let passed = 0, failed = 0;
  function check(label, condition, detail) {
    if (condition) { passed++; console.log('  ok   ' + label); }
    else { failed++; console.error('  FAIL ' + label + (detail ? ': ' + detail : '')); }
  }
  function namesError(fn, name) {
    try { fn(); } catch (error) { return error.message.indexOf(name) >= 0; }
    return false;
  }
  function ctx() {
    const crime = {}, demo = {};
    for (const hood of HOODS) {
      crime[hood] = { incidentCount: 2, clearanceRate: 0.25 };
      demo[hood] = { students: 10, adults: 60, seniors: 30, sick: 20 };
    }
    const tracker = [
      ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'PolicyDomain'],
      ['INIT-002', 'dispatch-live', 'Fruitvale, Temescal', 'safety']
    ];
    return { rng: () => 0, config: { careJusticeAdmitPerSick: 0.02,
      careJusticeOariEligibleShare: 0.25, careJusticeExposureDial: 1, careVisitPerResident: 0 },
    summary: { cycleId: 100, crimeMetrics: { byNeighborhood: crime },
      neighborhoodDemographics: demo, worldPopulation: { totalPopulation: 22000 } },
    ledger: { headers: ['POPID', 'Neighborhood', 'Status', 'Tier'],
      rows: [['SYNTHETIC-1', 'Fruitvale', 'active', 1],
        ['SYNTHETIC-2', 'Temescal', 'hospitalized', 2],
        ['SYNTHETIC-3', 'Fruitvale', 'pending', 3]] },
    cache: { getData: name => name === 'Initiative_Tracker'
      ? { exists: true, values: tracker }
      : { exists: false, values: [] } } };
  }

  // 1: positive placement weight and a zero-tracked hood with real demand.
  {
    const demand = service.runCareJusticeDemand_(ctx());
    const weight = Object.values(demand.hoods).reduce((n, h) => n + h.charges * h.trackedShare, 0);
    check('1 shares positive and zero-tracked demand stays unnameable',
      weight > 0 && demand.hoods.SYNTHETIC_HOOD_01.charges > 0 &&
      demand.hoods.SYNTHETIC_HOOD_01.trackedShare === 0);
    check('1 exactly 22 hood + one city log lines', logs.length === 23, String(logs.length));
  }
  // 2: the configured initiative's phase and hood list are authoritative.
  {
    const c = ctx();
    c.cache.getData = () => ({ exists: true, values: [
      ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'PolicyDomain'],
      ['INIT-002', 'announced', 'Fruitvale', 'safety'],
      ['SYNTHETIC-OTHER', 'operational', 'Temescal', 'safety']
    ] });
    const d = service.runCareJusticeDemand_(c);
    const e = ctx();
    e.cache.getData = () => ({ exists: true, values: [
      ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'PolicyDomain'],
      ['INIT-002', 'pilot-active', 'Fruitvale', 'safety'],
      ['SYNTHETIC-OTHER', 'operational', 'Temescal', 'safety']
    ] });
    const deployed = service.runCareJusticeDemand_(e);
    const u = ctx();
    u.cache.getData = () => ({ exists: true, values: [
      ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods', 'PolicyDomain'],
      ['INIT-002', 'dispatch-live', 'Fruitvale', 'safety'],
      ['INIT-002', 'operational', 'Temescal, SYNTHETIC_NOWHERE', 'safety']
    ] });
    const before = logs.length;
    const union = service.runCareJusticeDemand_(u);
    check('2b two rows sharing the ID union their hoods; an unknown listed hood is logged, not weighted',
      union.hoods.Fruitvale.oariDeployed && union.hoods.Temescal.oariDeployed &&
      union.city.oariHoods.length === 2 &&
      logs.slice(before).some(line => line.indexOf('SYNTHETIC_NOWHERE') >= 0));
    check('2 announced OARI is idle; another safety ID cannot deploy it',
      d.city.oariHoods.length === 0 && !d.hoods.Fruitvale.oariDeployed &&
      deployed.city.oariHoods.length === 1 && deployed.hoods.Fruitvale.oariDeployed &&
      !deployed.hoods.Temescal.oariDeployed);
  }
  // 3: absent sources and dials fail by name.
  {
    const a = ctx(); delete a.summary.crimeMetrics;
    a.summary.careJusticeDemand = makeDemandFixture_();
    const b = ctx(); delete b.summary.neighborhoodDemographics;
    const c = ctx(); delete c.config.careJusticeAdmitPerSick;
    const d = ctx(); delete d.config.careJusticeOariEligibleShare;
    const e = ctx(); delete e.summary.worldPopulation.totalPopulation;
    const f = ctx(); f.config.careJusticeAdmitPerSick = Infinity;
    check('3 missing crime, demographics, and World_Config keys throw',
      namesError(() => service.runCareJusticeDemand_(a), 'S.crimeMetrics') &&
      a.summary.careJusticeDemand === undefined &&
      namesError(() => service.runCareJusticeDemand_(b), 'S.neighborhoodDemographics') &&
      namesError(() => service.runCareJusticeDemand_(c), 'careJusticeAdmitPerSick') &&
      namesError(() => service.runCareJusticeDemand_(d), 'careJusticeOariEligibleShare') &&
      namesError(() => service.runCareJusticeDemand_(e), 'S.worldPopulation.totalPopulation') &&
      namesError(() => service.runCareJusticeDemand_(f), 'careJusticeAdmitPerSick'));
  }
  // 4: both directions of hood-set drift fail.
  {
    const a = ctx(); delete a.summary.neighborhoodDemographics.Fruitvale;
    const b = ctx(); b.summary.neighborhoodDemographics.SYNTHETIC_EXTRA =
      { students: 10, adults: 10, seniors: 10, sick: 1 };
    check('4 hood-set drift names the hood in both directions',
      namesError(() => service.runCareJusticeDemand_(a), 'Fruitvale') &&
      namesError(() => service.runCareJusticeDemand_(b), 'SYNTHETIC_EXTRA'));
  }
  // 5: helper subtracts by hood/type, and city is the sum.
  {
    const c = ctx();
    c.summary.crimeMetrics.byNeighborhood.Fruitvale.incidentCount = 8;
    c.summary.neighborhoodDemographics.Fruitvale.sick = 100;
    const d = service.runCareJusticeDemand_(c);
    const r = service.careJusticeOtherResident_(d, {
      Fruitvale: { hospital: { illness: 1 }, judicial: { arrest: 1 } }
    });
    const hospital = Object.values(r.hoods).reduce((n, h) => n + h.hospital.illness.other, 0);
    check('5 other-resident helper subtracts tracked and city sums hoods',
      r.hoods.Fruitvale.hospital.illness.other === 1 &&
      r.hoods.Fruitvale.judicial.arrest.other === 1 &&
      r.hoods.Temescal.hospital.illness.other === 0 &&
      r.city.hospital.illness.other === hospital &&
      r.city.judicial.arrest.total === Object.values(r.hoods)
        .reduce((n, h) => n + h.judicial.arrest.total, 0));
  }
  // 6: hood rounding precedes city aggregation (0.4 rounds down in each hood).
  {
    const c = ctx();
    c.config.careJusticeAdmitPerSick = 0.02;
    const d = service.runCareJusticeDemand_(c);
    check('6 0.4 per hood rounds to zero, city sums rounded hoods',
      d.hoods.Fruitvale.hospitalIntakes === 0 && d.city.hospitalIntakes === 0 &&
      Math.round(d.city.sick * 0.02) === 9);
  }
  // engine.364: the carried fraction. 20 sick × 0.02 = 0.4 a hood.
  {
    const c = ctx();
    c.config.careJusticeAdmitPerSick = 0.02;
    const d = service.runCareJusticeDemand_(c);
    check('364a nothing carried: every hood starts at 0.5 (= rounding) and carries 0.9',
      Object.keys(d.hoods).every(h => d.hoods[h].hospitalIntakes === Math.round(20 * 0.02) &&
        d.hoods[h].hospitalCarryIn === 0.5 && d.hospitalCarry.hoods[h] === 0.9) &&
      d.methodVersion === 'demand-v3');
    const c2 = ctx();
    c2.config.careJusticeAdmitPerSick = 0.02;
    c2.summary.previousHospitalAdmitCarry = { cycle: 99, hoods: d.hospitalCarry.hoods };
    const d2 = service.runCareJusticeDemand_(c2);
    check('364b the carry crosses one: 0.9 + 0.4 admits 1 and carries 0.3, city sums the hoods',
      Object.keys(d2.hoods).every(h => d2.hoods[h].hospitalIntakes === 1 && d2.hospitalCarry.hoods[h] === 0.3) &&
      d2.city.hospitalIntakes === Object.keys(d2.hoods).length);
    const bad = [1, -0.1, '0.3', false, [], '   ', null, NaN];
    const throwsFor = bad.filter(v => {
      const cb = ctx();
      cb.config.careJusticeAdmitPerSick = 0.02;
      cb.summary.previousHospitalAdmitCarry = { cycle: 99, hoods: { Fruitvale: v } };
      try { service.runCareJusticeDemand_(cb); return false; } catch (e) { return /carried admission fraction for Fruitvale/.test(e.message); }
    });
    check('364c a carried value that is not a number in [0, 1) throws, never reads as 0',
      throwsFor.length === bad.length, throwsFor.length + ' of ' + bad.length);
  }
  // engine.365: arrests = whole part of (charges − diverted) × clearance + carry. Fixture: 2 charges × 0.25.
  {
    const d = service.runCareJusticeDemand_(ctx());
    const f = d.hoods.Fruitvale, s1 = d.hoods.SYNTHETIC_HOOD_01;
    const r6 = x => Math.round(x * 1e6) / 1e6;
    check('365a a diverted call comes off the charges before clearance (builder 2026-11-24)',
      f.oariDeployed && f.oariDiversions > 0 && s1.oariDiversions === 0 &&
      f.arrestExpected === r6((f.charges - f.oariDiversions) * f.clearance + 0.5) &&
      f.judicialIntakes === Math.floor(f.arrestExpected) &&
      s1.judicialIntakes === Math.round(s1.charges * s1.clearance) && s1.arrestCarryIn === 0.5,
      JSON.stringify({ f: [f.charges, f.oariDiversions, f.judicialIntakes, f.arrestCarryOut], s1: [s1.judicialIntakes, s1.arrestCarryOut] }));
    const c2 = ctx();
    c2.summary.previousArrestCarry = { cycle: 99, hoods: d.arrestCarry.hoods };
    const d2 = service.runCareJusticeDemand_(c2);
    check('365b the arrest fraction carries to the next Cycle, city sums the hoods',
      Object.keys(d2.hoods).every(h => d2.hoods[h].arrestCarryIn === d.arrestCarry.hoods[h] &&
        d2.hoods[h].judicialIntakes === Math.floor(r6((d2.hoods[h].charges - d2.hoods[h].oariDiversions) * d2.hoods[h].clearance + d.arrestCarry.hoods[h]))) &&
      d2.city.judicialIntakes === Object.values(d2.hoods).reduce((n, h) => n + h.judicialIntakes, 0));
    const cb = ctx();
    cb.summary.previousArrestCarry = { cycle: 99, hoods: { Temescal: '0.4' } };
    check('365c a bad carried arrest value throws and names the arrest carry',
      namesError(() => service.runCareJusticeDemand_(cb), 'carried arrest fraction for Temescal'));
  }
  // 7: forced picker draws match hood and texture picker keeps its uniform path.
  {
    const c = ctx();
    c.summary.careJusticeDemand = makeDemandFixture_('Fruitvale', c.ledger);
    const vehicles = ['cop_car', 'ambulance', 'oari_van'];
    const names = vehicles.map(name => chaos.pickTargetByScope_(() => 0, c, 'citizen', { name }).neighborhood);
    const texture = chaos.pickTargetByScope_(() => 0, c, 'citizen', { name: 'mail_truck' });
    check('7 demand vehicles pick resident in chosen hood; texture remains uniform',
      names.every(name => name === 'Fruitvale') && texture.popId === 'SYNTHETIC-1');
  }
  // 8: same code and seed produce the same demand object and chosen target.
  {
    const a = ctx(), b = ctx();
    service.runCareJusticeDemand_(a); service.runCareJusticeDemand_(b);
    const at = chaos.pickTargetByScope_(() => 0, a, 'citizen', { name: 'cop_car' });
    const bt = chaos.pickTargetByScope_(() => 0, b, 'citizen', { name: 'cop_car' });
    check('8 same seed and input yield identical demand and target',
      JSON.stringify(a.summary.careJusticeDemand) === JSON.stringify(b.summary.careJusticeDemand) &&
      at.popId === bt.popId);
  }
  // 9: pre-loop guard fires before target draw or any event write.
  {
    const c = { rng: () => { throw new Error('rng consumed'); }, summary: {} };
    check('9 missing demand throws before first draw with empty output arrays',
      namesError(() => chaos.runChaosCarsEngine_(c), 'S.careJusticeDemand') &&
      c.summary.chaosCarsEvents.length === 0 && c.summary.tier1ChaosEvents.length === 0);
  }
  // 10: weighted picker must not see an all-zero pool.
  {
    const c = ctx(); c.summary.careJusticeDemand = makeDemandFixture_('Fruitvale', c.ledger);
    for (const h of Object.values(c.summary.careJusticeDemand.hoods)) {
      h.charges = 0; h.sick = 0;
    }
    check('10 zero demand weights return null without a uniform fallback',
      chaos.pickCareJusticeTarget_(() => 0, c, 'citizen', { name: 'cop_car' }) === null &&
      chaos.pickCareJusticeTarget_(() => 0, c, 'neighborhood', { name: 'ambulance' }) === null);
  }
  // 11: missing tracker or required column fails; zero phase does not.
  {
    const a = ctx(); a.cache.getData = () => ({ exists: false, values: [] });
    const b = ctx(); b.cache.getData = () => ({ exists: true, values: [
      ['InitiativeID', 'ImplementationPhase'], ['INIT-002', 'operational'] ] });
    const c = ctx(); c.cache.getData = () => ({ exists: true, values: [
      ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods'],
      ['INIT-002', 'announced', 'Fruitvale'] ] });
    const d = ctx(); d.cache.getData = () => ({ exists: true, values: [
      ['InitiativeID', 'ImplementationPhase', 'AffectedNeighborhoods'],
      ['SYNTHETIC-OTHER', 'operational', 'Fruitvale'] ] });
    check('11 missing tracker/column throws; present zero phase is legitimate',
      namesError(() => service.runCareJusticeDemand_(a), 'Initiative_Tracker') &&
      namesError(() => service.runCareJusticeDemand_(b), 'AffectedNeighborhoods') &&
      namesError(() => service.runCareJusticeDemand_(d), 'INIT-002') &&
      service.runCareJusticeDemand_(c).city.oariHoods.length === 0);
  }
  // 12: zero demographic part and zero total are not a valid rate basis.
  {
    const a = ctx(); a.summary.neighborhoodDemographics.Fruitvale.students = 0;
    a.summary.neighborhoodDemographics.Fruitvale.adults = 0;
    a.summary.neighborhoodDemographics.Fruitvale.seniors = 0;
    const a2 = ctx(); a2.summary.neighborhoodDemographics.Fruitvale.seniors = 0;
    const b = ctx(); b.summary.crimeMetrics.byNeighborhood = {};
    b.summary.neighborhoodDemographics = {};
    const blank = ctx(); blank.summary.neighborhoodDemographics.Fruitvale.adults = '';
    check('12 all-zero hood table, blank part and zero table basis throw naming a field/hood; one zero part is legal',
      namesError(() => service.runCareJusticeDemand_(a), 'Fruitvale tablePopulation') &&
      namesError(() => service.runCareJusticeDemand_(blank), 'Fruitvale adults') &&
      service.runCareJusticeDemand_(a2).hoods.Fruitvale.tablePopulation === 70 &&
      namesError(() => service.runCareJusticeDemand_(b), 'table population sum'));
  }
  // 13: tracked spike raises total, preserves modelled number and city identity.
  {
    const d = service.runCareJusticeDemand_(ctx());
    const r = service.careJusticeOtherResident_(d,
      { Fruitvale: { hospital: { illness: 3 } } });
    const cell = r.hoods.Fruitvale.hospital.illness;
    check('13 overdraw revises total, flags and logs it, identity holds',
      cell.overdrawn && cell.modelledTotal === 0 && cell.total === 3 &&
      cell.other === 0 && cell.total === cell.tracked + cell.other &&
      logs.some(line => line.indexOf('overdrawn') >= 0));
  }
  // 14: hospital's modeled type is illness; judicial's is arrest.
  {
    const d = service.runCareJusticeDemand_(ctx());
    const r = service.careJusticeOtherResident_(d, {});
    check('14 typed illness and arrest demand',
      d.hoods.Fruitvale.hospitalIntakeType === 'illness' &&
      !!r.hoods.Fruitvale.hospital.illness && !!r.hoods.Fruitvale.judicial.arrest);
  }
  // Task 7b: one exposure dial, no cap; shared index must fail on missing columns.
  {
    const missing = ctx(); delete missing.config.careJusticeExposureDial;
    const negative = ctx(); negative.config.careJusticeExposureDial = -1;
    const infinite = ctx(); infinite.config.careJusticeExposureDial = Infinity;
    const doubled = ctx(); doubled.config.careJusticeExposureDial = 2;
    check('7b exposure dial is required, finite, non-negative and may exceed one',
      namesError(() => service.runCareJusticeDemand_(missing), 'careJusticeExposureDial') &&
      namesError(() => service.runCareJusticeDemand_(negative), 'careJusticeExposureDial') &&
      namesError(() => service.runCareJusticeDemand_(infinite), 'careJusticeExposureDial') &&
      service.runCareJusticeDemand_(doubled).exposureDial === 2);
    const c = ctx();
    const index = service.careJusticeResidentIndex_(c);
    const demand = service.runCareJusticeDemand_(c);
    check('7b resident index matches demand tracked counts in every hood',
      HOODS.every(hood => (index[hood] || []).length === demand.hoods[hood].trackedResidents));
    check('7b ambulance and OARI named-call fields follow admissions and deployed eligibility',
      HOODS.every(hood => {
        const row = demand.hoods[hood];
        return Number.isInteger(row.hospitalIntakes) && row.hospitalIntakes >= 0 &&
          Number.isInteger(row.oariEligible) && row.oariEligible >= 0 &&
          (row.oariDeployed || row.oariEligible === 0);
      }) && demand.hoods.Fruitvale.oariEligible > 0 &&
      demand.hoods.SYNTHETIC_HOOD_01.oariEligible === 0);
    const noStatus = ctx(); noStatus.ledger.headers.splice(2, 1);
    const noPop = ctx(); noPop.ledger.headers.splice(0, 1);
    check('7b missing Status or POPID header throws by name',
      namesError(() => service.careJusticeResidentIndex_(noStatus), 'Status') &&
      namesError(() => service.careJusticeResidentIndex_(noPop), 'POPID'));
    const custody = ctx();
    custody.ledger.rows[0][2] = 'detained';
    const residents = service.careJusticeResidentIndex_(custody);
    check('T6 detained citizen leaves the street resident index and tracked share',
      !(residents.Fruitvale || []).length &&
      service.runCareJusticeDemand_(custody).hoods.Fruitvale.trackedResidents === 0);
  }
  {
    // Task 8 / kimi Task 7 F1: one phase match for the effects engine and the OARI read.
    const f = phaseBox.initiativePhaseIntensity_;
    const firstContained = Object.keys(phaseBox.INITIATIVE_PHASE_INTENSITY_)
      .find(k => 'post-dispatch-live-complete'.indexOf(k) >= 0);
    check('F1 exact key wins; a compound phase takes the first table key it contains; unknown and blank are 0',
      f('dispatch-live') === 1 && f('stalled') === -0.5 &&
      f('post-dispatch-live-complete') === phaseBox.INITIATIVE_PHASE_INTENSITY_[firstContained] &&
      f('never-heard-of-it') === 0 && f('') === 0 && f(undefined) === 0 && f('constructor') === 0,
      firstContained);
    const engineSrc = fs.readFileSync(path.join(__dirname, '../phase02-world-state/applyInitiativeImplementationEffects.js'), 'utf8');
    const serviceSrc = fs.readFileSync(path.join(__dirname, '../phase04-events/careJusticeService.js'), 'utf8');
    check('F1 both callers read the one helper and neither keeps its own substring loop',
      /var intensity = initiativePhaseIntensity_\(phase\);/.test(engineSrc) &&
      /var intensity = initiativePhaseIntensity_\(phase\);/.test(serviceSrc) &&
      !/phase\.indexOf\(pk\)/.test(engineSrc) && !/phase\.indexOf\(pk\)/.test(serviceSrc));
  }
  // engine.404: small visits to care. Every fixture hood holds 100 residents.
  {
    const before = logs.length;
    const z = service.runCareJusticeDemand_(ctx());
    check('404a dial 0: no hood has a visit, the city has none, the carry stays at its start',
      Object.keys(z.hoods).every(h => z.hoods[h].careVisits === 0 && z.visitCarry.hoods[h] === 0.5) &&
      z.city.careVisits === 0 && z.visitRate === 0);
    check('404a the hood and city log lines carry the visit fields at their end',
      logs.slice(before).filter(l => / visits=0 vcarry=0\.5->0\.5$/.test(l)).length === 22 &&
      logs.slice(before).filter(l => /; visits=0 at 0 a resident, visit carry: none carried; started at 0\.5 for 22 hood\(s\)$/.test(l)).length === 1);
    const c = ctx(); c.config.careVisitPerResident = 0.004;
    const d = service.runCareJusticeDemand_(c);
    check('404b 100 residents × 0.004 = 0.4 a hood: starts at 0.5, no visit, carries 0.9',
      Object.keys(d.hoods).every(h => d.hoods[h].careVisits === 0 && d.hoods[h].careVisitCarryIn === 0.5 &&
        d.hoods[h].careVisitExpected === 0.9 && d.visitCarry.hoods[h] === 0.9) && d.city.careVisits === 0);
    const c2 = ctx(); c2.config.careVisitPerResident = 0.004;
    c2.summary.previousCareVisitCarry = { cycle: 99, hoods: d.visitCarry.hoods };
    const d2 = service.runCareJusticeDemand_(c2);
    check('404c the carry crosses one: 0.9 + 0.4 is one visit a hood and carries 0.3; the city sums the hoods',
      Object.keys(d2.hoods).every(h => d2.hoods[h].careVisits === 1 && d2.visitCarry.hoods[h] === 0.3) &&
      d2.city.careVisits === 22);
    const withVisits = ctx(); withVisits.config.careVisitPerResident = 0.01;
    const w = service.runCareJusticeDemand_(withVisits);
    const base = service.runCareJusticeDemand_(ctx());
    const strip = dem => JSON.stringify(Object.keys(dem.hoods).map(h => { const r = Object.assign({}, dem.hoods[h]);
      delete r.careVisits; delete r.careVisitCarryIn; delete r.careVisitExpected; delete r.careVisitCarryOut; return r; }));
    check('404d the visit rate moves no other demand number (admissions, arrests, OARI, shares)',
      strip(w) === strip(base) && JSON.stringify(w.hospitalCarry) === JSON.stringify(base.hospitalCarry) &&
      JSON.stringify(w.arrestCarry) === JSON.stringify(base.arrestCarry) &&
      w.city.hospitalIntakes === base.city.hospitalIntakes && w.city.judicialIntakes === base.city.judicialIntakes &&
      w.city.careVisits === 22);
    let draws = 0; const counted = ctx(); counted.config.careVisitPerResident = 0.01; counted.rng = () => { draws++; return 0; };
    service.runCareJusticeDemand_(counted);
    check('404e the demand takes no draw', draws === 0);
    const m = ctx(); delete m.config.careVisitPerResident;
    const hi = ctx(); hi.config.careVisitPerResident = 1.5;
    const txt = ctx(); txt.config.careVisitPerResident = 'some';
    check('404f a missing, out-of-range or non-numeric visit rate throws by name',
      namesError(() => service.runCareJusticeDemand_(m), 'careVisitPerResident') &&
      namesError(() => service.runCareJusticeDemand_(hi), 'careVisitPerResident') &&
      namesError(() => service.runCareJusticeDemand_(txt), 'careVisitPerResident'));
    const bad = [1, -0.1, '0.3', false, [], null, NaN];
    const throwsFor = bad.filter(v => {
      const cb = ctx(); cb.config.careVisitPerResident = 0.004;
      cb.summary.previousCareVisitCarry = { cycle: 99, hoods: { Fruitvale: v } };
      try { service.runCareJusticeDemand_(cb); return false; } catch (e) { return /carried visit fraction for Fruitvale/.test(e.message); }
    });
    check('404g a carried visit value that is not a number in [0, 1) throws, never reads as 0',
      throwsFor.length === bad.length, throwsFor.length + ' of ' + bad.length);
  }
  // engine.404: the dial self-arms, the carry is seeded in Phase 1 and saved in Phase 9.
  {
    const src = fs.readFileSync(path.join(__dirname, '../phase01-config/engine94SheetContract.js'), 'utf8');
    const K = new Function('Logger', src + '\nreturn { seeds: ENGINE404_CONFIG_SEEDS, ensure: ensureEngine404Config_ };')({ log: function () {} });
    const cfgSheet = rows => ({
      getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
      getLastRow: () => rows.length,
      getRange: (r, c, nr) => ({ setValues: vals => { for (let i = 0; i < nr; i++) rows[r - 1 + i] = vals[i].slice(); } })
    });
    const ss = sheet => ({ getSheetByName: n => (n === 'World_Config' ? sheet : null) });
    const rows = [['Key', 'Value', 'Description']];
    check('404h the seed is careVisitPerResident 0.001; a missing key is written once, a second run writes nothing',
      JSON.stringify(K.seeds.map(x => [x[0], x[1]])) === JSON.stringify([['careVisitPerResident', 0.001]]) &&
      K.ensure(ss(cfgSheet(rows))).configSeeded === 1 && rows.length === 2 && rows[1][1] === 0.001 &&
      K.ensure(ss(cfgSheet(rows))).configSeeded === 0);
    const tryVal = v => { const rr = [['Key', 'Value', 'Description'], ['careVisitPerResident', v, '']];
      try { K.ensure(ss(cfgSheet(rr))); return rr[1][1] === v && rr.length === 2; } catch (e) { return false; } };
    check('404i a planted 0, 0.002 or 0.01 is kept; 0.02, a negative, text and a blank stop the fire',
      tryVal(0) && tryVal(0.002) && tryVal(0.01) && !tryVal(0.02) && !tryVal(-0.001) && !tryVal('low') && !tryVal(''));
    const eng = fs.readFileSync(path.join(__dirname, '../phase01-config/godWorldEngine2.js'), 'utf8');
    check('404j the self-arm runs at open, before the config is loaded',
      eng.indexOf('ensureEngine404Config_(ss)') > 0 && eng.indexOf('ensureEngine404Config_(ss)') < eng.indexOf("'Phase1-LoadConfig'"));
    // Phase 9 → blob → Phase 1, through the real functions.
    const blobs = {};
    const box = vm.createContext({ Logger: { log: () => {} } });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../phase09-digest/finalizeCycleState.js'), 'utf8'), box);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../phase01-config/loadPreviousEvening.js'), 'utf8'), box);
    // The blob store is the sheet's; stand in for the two functions that reach it.
    box.loadCarryForwardBlob_ = (c, key) => blobs[key] || null;
    box.carryForwardCycleId_ = () => 100;
    const vc = ctx(); vc.config.careVisitPerResident = 0.004;
    const dem = service.runCareJusticeDemand_(vc);
    const compact = box.compactCareVisitCarry_({ careJusticeDemand: dem });
    blobs.PREV_VISIT_CARRY_JSON = JSON.stringify(compact);
    const S2 = {};
    box.seedCarriedCareVisitCarry_({}, S2);
    check('404k the visit carry round-trips: compacted in Phase 9, seeded onto S.previousCareVisitCarry in Phase 1',
      compact && compact.cycle === 100 && Object.keys(compact.hoods).length === 22 &&
      S2.previousCareVisitCarry && S2.previousCareVisitCarry.cycle === 100 &&
      S2.previousCareVisitCarry.hoods.Fruitvale === 0.9 &&
      box.compactCareVisitCarry_({}) === null);
    const fin = fs.readFileSync(path.join(__dirname, '../phase09-digest/finalizeCycleState.js'), 'utf8');
    const lpe = fs.readFileSync(path.join(__dirname, '../phase01-config/loadPreviousEvening.js'), 'utf8');
    check('404l the save and the seed are wired under one key, beside the arrest carry',
      /saveCarryForwardBlob_\(ctx, 'PREV_VISIT_CARRY_JSON', JSON\.stringify\(visitCarry\), snapshot\.cycle\)/.test(fin) &&
      /seedCarriedArrestCarry_\(ctx, S\);[^\n]*\n\s*seedCarriedCareVisitCarry_\(ctx, S\);/.test(lpe));
  }
  console.log('\ncareJusticeService: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
}
