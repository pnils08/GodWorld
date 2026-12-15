/** engine.404 Task 9 — a small visit in a desk's words: the health desk's lines, the Lives thread, the Discord hood lookup. Synthetic rows only. */
'use strict';
const K = require('./beatSliceKit');
const L = require('./buildLivesSlice');
const D = require('../lib/discordLookups');
const H = require('./buildHealthSlice');

let passed = 0, failed = 0;
function check(label, condition, detail) {
  if (condition) { passed++; console.log('  ok   ' + label); }
  else { failed++; console.error('  FAIL ' + label + (detail ? ': ' + detail : '')); }
}
const C = 120;
const BIZ = [{ BIZ_ID: 'BIZ-00015', Name: 'Oakland Hospital' }, { BIZ_ID: 'BIZ-00026', Name: 'Fruitvale Community Clinic' }];
const crow = (scope, hood, type, total, tracked, o) => Object.assign({ Cycle: String(C), System: 'visit', GeographicScope: scope, Neighborhood: hood, IntakeType: type,
  PopulationBasis: 'hood-table', CoveredPopulation: '1000', MethodVersion: 'cj-3', Completeness: 'complete', TotalIntakes: String(total), TrackedIntakes: String(tracked),
  OtherResidentIntakes: String(total - tracked), OccupancyMeasure: 'same-week', OpeningOccupancy: '0', ClosingOccupancy: '0', TrackedOccupancy: '0', OtherResidentOccupancy: '0',
  BedsOccupied: '', TransfersIn: '0', TransfersOut: '0', Exits: String(total), Corrections: '0' }, o || {});
const census = [];
for (const [hood, total, tracked] of [['Fruitvale', 22, 1], ['Downtown', 26, 0], ['KONO', 5, 0], ['Uptown', 0, 0]]) {
  census.push(crow('neighborhood', hood, 'treated-and-released', total, tracked), crow('neighborhood', hood, 'all', total, tracked));
}
census.push(crow('unallocated', '', 'all', 0, 0), crow('city', '', 'treated-and-released', 53, 1), crow('city', '', 'all', 53, 1));
// the two systems beside it, as the census writes them
census.push({ Cycle: String(C), System: 'hospital', GeographicScope: 'city', Neighborhood: '', IntakeType: 'all', MethodVersion: 'cj-3', Completeness: 'complete',
  TotalIntakes: '311', TrackedIntakes: '1', OtherResidentIntakes: '310', OpeningOccupancy: '614', ClosingOccupancy: '619', TrackedOccupancy: '4', OtherResidentOccupancy: '615', BedsOccupied: '600', Exits: '306' });
census.push({ Cycle: String(C), System: 'hospital', GeographicScope: 'neighborhood', Neighborhood: 'Fruitvale', IntakeType: 'all', MethodVersion: 'cj-3', Completeness: 'complete',
  TotalIntakes: '16', TrackedIntakes: '0', OtherResidentIntakes: '16', OpeningOccupancy: '30', ClosingOccupancy: '32', TrackedOccupancy: '0', OtherResidentOccupancy: '32', BedsOccupied: '30', Exits: '14' });
const log = [
  { Timestamp: 'Y3C16', POPID: 'SYN-001', Name: 'Syn One', EventTag: 'Care-Visit|care_visit|kind:twisted_ankle|place:BIZ-00026', EventText: 'synthetic words about an ankle', Neighborhood: 'Fruitvale', Cycle: String(C) },
  { Timestamp: 'Y3C16', POPID: 'SYN-002', Name: 'Syn Two', EventTag: 'Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury', EventText: 'synthetic curb words', Neighborhood: 'Downtown', Cycle: String(C) },
  { Timestamp: 'Y3C15', POPID: 'SYN-003', Name: 'Syn Three', EventTag: 'Care-Visit|care_visit|kind:migraine|place:BIZ-00015', EventText: 'last week', Neighborhood: 'KONO', Cycle: String(C - 1) },
  { Timestamp: 'Y3C16', POPID: 'SYN-004', Name: 'Syn Four', EventTag: 'Health', EventText: 'fought off a head cold', Neighborhood: 'KONO', Cycle: String(C) }
];

// The kit
{
  const p = K.careVisitParts('Care-Visit|care_visit|kind:twisted_ankle|place:BIZ-00026');
  check('R1 a walk-in tag gives its kind in the desk\'s words and its place id',
    p && p.kindKey === 'twisted_ankle' && p.kindLabel === 'a twisted ankle' && p.bizId === 'BIZ-00026');
  check('R2 the ambulance\'s small call, an illness line, a stay and a blank are not walk-in visits',
    K.careVisitParts('Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury') === null && K.careVisitParts('Health') === null &&
    K.careVisitParts('Hospitalized|chaos_cars|ambulance') === null && K.careVisitParts('') === null && K.careVisitParts(null) === null);
  const unknown = K.careVisitParts('Care-Visit|care_visit|kind:not_a_kind|place:BIZ-9');
  check('R3 an unknown kind or place leaves that part off, never a key on the page',
    unknown && unknown.kindLabel === null && K.careVisitPlaceName(BIZ, 'BIZ-9') === null);
  const v = K.careVisitFacts(census, log, C, { businesses: BIZ });
  check('R4 the city line: the count, then each hood with any, largest first; a hood at zero is not listed',
    v.facts[0].text === 'Treated and sent home the same week, citywide this cycle: 53 — Downtown 26, Fruitvale 22, KONO 5', v.facts[0].text);
  check('R5 one line per followed resident seen this Cycle: who, where they live, what for, where seen',
    v.facts.length === 2 && v.facts[1].text === 'Syn One (Fruitvale) — treated and sent home: a twisted ankle, seen at Fruitvale Community Clinic', JSON.stringify(v.facts.slice(1)));
  check('R6 only this Cycle\'s walk-ins are people to talk to', JSON.stringify(v.seen) === JSON.stringify([{ popid: 'SYN-001', name: 'Syn One', hood: 'Fruitvale' }]));
  const words = v.facts.map(f => f.text).join(' | ');
  check('R7 no line says admitted, stay, tracked, modelled or other resident; no engine key',
    !/admit|\bstay\b|tracked|modelled|other.?resident|twisted_ankle|BIZ-|care_visit|treated-and-released/i.test(words), words);
  const partial = census.map(r => r.System === 'visit' && r.GeographicScope === 'city' ? Object.assign({}, r, { Completeness: 'unavailable', TotalIntakes: '' }) : r);
  check('R8 an unavailable city row prints no city line; the named line still stands',
    K.careVisitFacts(partial, log, C, { businesses: BIZ }).facts.map(f => f.text).join('|') === v.facts[1].text);
  const blank = K.careVisitFacts(census, [Object.assign({}, log[0], { Name: '' })], C, { businesses: BIZ });
  check('R9b a blank name reads "a resident", never the POPID',
    blank.facts[1].text.indexOf('a resident (Fruitvale)') === 0 && !/SYN-001/.test(blank.facts.map(f => f.text).join(' ')));
  check('R9 no census, no log, no businesses: nothing, no throw',
    K.careVisitFacts(null, null, C).facts.length === 0 && K.careVisitFacts(census, log, C).facts[1].text === 'Syn One (Fruitvale) — treated and sent home: a twisted ankle');
  const hosp = K.censusTrail(census, C, 'hospital');
  check('R10 the hospital trail does not see a visit row: admissions and in-care are the hospital\'s own',
    hosp.city.intakes === 311 && hosp.city.closing === 619 && hosp.hoods.length === 1 && hosp.hoods[0].intakes === 16);
}

// Lives
{
  check('L1 a walk-in visit rides the thread as the person\'s words, with the place, home the same week',
    L.plainLife('Care-Visit|care_visit|kind:twisted_ankle|place:BIZ-00026', 'synthetic words about an ankle', BIZ) ===
    'synthetic words about an ankle — seen at Fruitvale Community Clinic, home the same week');
  check('L2 with no business rows it still says home the same week',
    L.plainLife('Care-Visit|care_visit|kind:migraine|place:BIZ-00015', 'synthetic words') === 'synthetic words — home the same week');
  check('L3 the ambulance\'s small call and every other line read as they did',
    L.plainLife('Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury', 'synthetic curb words', BIZ) === 'synthetic curb words' &&
    L.plainLife('Health', 'fought off a head cold', BIZ) === 'fought off a head cold' &&
    L.plainLife('Maneuver-Retreat', 'pulling in — the debt says so') === 'pulling in because of their debt');
  check('L4 a visit never leads a Lives passage and is not a hospital stay',
    L.lifeRank('Care-Visit') === null && !/visit/i.test(L.kindWord('hospital')) && L.kindWord('hospital') === 'the hospital stay');
}

// Discord hood lookup
{
  const demo = [{ Neighborhood: 'Fruitvale', Students: '200', Adults: '1900', Seniors: '250', Unemployed: '60', Sick: '110', SchoolQualityIndex: '8', GraduationRate: '90', CollegeReadinessRate: '60' },
    { Neighborhood: 'Downtown', Students: '100', Adults: '2000', Seniors: '300', Unemployed: '50', Sick: '90', SchoolQualityIndex: '8', GraduationRate: '90', CollegeReadinessRate: '60' }];
  const tables = { demo, prevDemo: demo, prevCycle: C - 1, beatsCycle: C, census };
  const deps = { health: { sickShare: H.sickShare, SPIKE_WATCH: H.SPIKE_WATCH, SPIKE_RISE: H.SPIKE_RISE }, censusTrail: K.censusTrail };
  let res = null, txt = '', err = '';
  try { res = D.lookupNeighborhood('Fruitvale', tables, deps); txt = D.formatResult(res); } catch (e) { err = e.message; }
  check('D1 the hood lookup carries its small-visit count beside the hospital line',
    !err && res && res.found && res.visits && res.visits.hood && res.visits.hood.intakes === 22 &&
    /Treated and sent home the same week, C120: 22 here; 53 citywide\./.test(txt), err || txt);
  check('D2 the hospital line still reads the hospital\'s numbers', /Hospital census C120: 16 admissions this Cycle; 32 in care/.test(txt), txt);
  const noVisit = Object.assign({}, tables, { census: census.filter(r => r.System !== 'visit') });
  let txt2 = ''; try { txt2 = D.formatResult(D.lookupNeighborhood('Fruitvale', noVisit, deps)); } catch (e) { txt2 = 'THREW ' + e.message; }
  check('D3 a census with no visit rows (a week before this) prints no visit line and does not throw',
    !/Treated and sent home/.test(txt2) && !/THREW/.test(txt2) && /Hospital census C120/.test(txt2), txt2);
}

console.log('\ncareVisitReaders: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
