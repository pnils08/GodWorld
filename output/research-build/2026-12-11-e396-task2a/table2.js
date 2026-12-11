// engine.396 Task 2a — offline table for the builder: 52 Cycles (C120–C171) through the candidate's own
// postPublicSchools_ + driftNeighborhoodEducation_ on the C119 dump; pressure and crime held at C119. No sheet touched.
const fs = require('fs'), vm = require('vm'); const R = '/root/GodWorld/', C = '/root/GodWorld-e396b/';
const jl = f => fs.readFileSync(R + f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const sb = { Logger: { log() {} }, console, queueAppendIntent_() {}, logEngineError_() {} }; vm.createContext(sb);
vm.runInContext(fs.readFileSync(C + 'phase03-population/updateNeighborhoodDemographics.js', 'utf8'), sb);
vm.runInContext(fs.readFileSync(C + 'phase02-world-state/applyInitiativeImplementationEffects.js', 'utf8'), sb);
const nm = jl('output/beats/Neighborhood_Map.jsonl'), nd = jl('output/beats/Neighborhood_Demographics.jsonl'), cr = jl('output/beats/Crime_Metrics.jsonl'), tr = jl('output/beats/City_Treasury.jsonl');
const SEED = { schoolQuarterCycles: 13, schoolQuarterOffset: 0, publicSchoolYearlyCostPerChild: 0, schoolPressureWeight: 0.2, schoolFundingWeight: 2, schoolInitiativeWeight: 10, schoolFundingFloor: 1, schoolFullFundingPerChild: 0 };
const balance0 = Number(tr[tr.length - 1].BalanceAfter);
function run(cfg, cycles) {
  const demo = {}; nd.forEach(r => demo[r.Neighborhood] = { students: +r.Students, education: { quality: +r.SchoolQualityIndex, gradRate: +r.GraduationRate, readiness: +r.CollegeReadinessRate, teacher: +r.TeacherQuality, funding: +r.Funding } });
  const nState = {}; nm.forEach(r => nState[r.Neighborhood] = { housingPressure: +r.HousingPressure, crimeIndex: +r.CrimeIndex, medianRent: +r.MedianRent });
  const by = {}; cr.forEach(r => by[r.Neighborhood] = { propertyLevel: +r.PropertyLevel, violentLevel: +r.ViolentLevel });
  const treasury = { balance: 1e12, cycle: 0, entries: 0, lastSchoolCycle: 0 }; let paid = 0, quarters = 0, first = null;
  for (let c = 120; c < 120 + cycles; c++) {
    const ctx = { config: Object.assign({}, SEED, cfg), summary: { cycleId: c, neighborhoodState: nState, crimeMetrics: { byNeighborhood: by }, initiativeNeighborhoodEffects: {}, treasury } };
    treasury.cycle = c; const p = sb.postPublicSchools_(ctx, demo, c); if (p) { paid += p.paid; quarters++; if (!first) first = p; }
    sb.driftNeighborhoodEducation_(ctx, demo);
  }
  return { demo, paid, quarters, first };
}
const S = [
  ['A today (no city spend)', {}],
  ['G $13k, no mark, floor 6', { publicSchoolYearlyCostPerChild: 13000, schoolFundingFloor: 6 }],
  ['H $26k, no mark, floor 6', { publicSchoolYearlyCostPerChild: 26000, schoolFundingFloor: 6 }],
  ['I $13k, no mark, floor 6, pressure 0.1', { publicSchoolYearlyCostPerChild: 13000, schoolFundingFloor: 6, schoolPressureWeight: 0.1 }],
  ['B $13k a child, no mark', { publicSchoolYearlyCostPerChild: 13000 }],
  ['C $13k, mark $13k', { publicSchoolYearlyCostPerChild: 13000, schoolFullFundingPerChild: 13000 }],
  ['D C + floor 6', { publicSchoolYearlyCostPerChild: 13000, schoolFullFundingPerChild: 13000, schoolFundingFloor: 6 }],
  ['E D + pressure weight 0.1', { publicSchoolYearlyCostPerChild: 13000, schoolFullFundingPerChild: 13000, schoolFundingFloor: 6, schoolPressureWeight: 0.1 }],
  ['F $16k, mark $13k, floor 6, pressure 0.1', { publicSchoolYearlyCostPerChild: 16000, schoolFullFundingPerChild: 13000, schoolFundingFloor: 6, schoolPressureWeight: 0.1 }]
];
const rent = {}; nm.forEach(r => rent[r.Neighborhood] = +r.MedianRent); const sorted = Object.values(rent).sort((a, b) => a - b), cm = (sorted[10] + sorted[11]) / 2;
for (const yrs of [52, 520]) {
  const res = S.map(s => run(s[1], yrs));
  console.log('\n=== school quality after ' + yrs + ' Cycles (' + (yrs / 52) + ' year' + (yrs > 52 ? 's — where it settles' : '') + '), pressure and crime held at C119 ===');
  console.log(['hood', 'rent x', 'pressure', 'now'].concat(S.map(s => s[0].split(' ')[0])).join(' | '));
  nd.slice().sort((a, b) => rent[b.Neighborhood] - rent[a.Neighborhood]).forEach(r => { const n = r.Neighborhood;
    console.log([n, (rent[n] / cm).toFixed(2), (+nm.find(x => x.Neighborhood === n).HousingPressure).toFixed(1), r.SchoolQualityIndex].concat(res.map(x => x.demo[n].education.quality.toFixed(2))).join(' | ')); });
  console.log(['hoods under 3 (the crisis line)', '', '', nd.filter(r => +r.SchoolQualityIndex < 3).length].concat(res.map(x => Object.keys(x.demo).filter(h => x.demo[h].education.quality < 3).length)).join(' | '));
  console.log(['hoods at 8 or over', '', '', nd.filter(r => +r.SchoolQualityIndex >= 8).length].concat(res.map(x => Object.keys(x.demo).filter(h => x.demo[h].education.quality >= 8).length)).join(' | '));
  if (yrs === 52) { console.log('\nscenarios: ' + S.map(s => s[0]).join(' ; '));
    console.log('students on the hood table: ' + nd.reduce((t, r) => t + (+r.Students), 0) + ' across ' + nd.length + ' hoods; treasury at C119 $' + balance0.toLocaleString());
    S.forEach((s, i) => console.log('  ' + s[0] + ': one quarter $' + (res[i].first ? res[i].first.want.toLocaleString() : 0) + ', a year $' + res[i].paid.toLocaleString() + ' (' + res[i].quarters + ' quarters)')); }
}
