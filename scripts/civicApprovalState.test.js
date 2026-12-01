/**
 * civicApprovalState.test.js — engine.213 (S455, Mike-direct 2026-09-13):
 * approval reads the CITY. An official is graded on the state of what they
 * hold (district vs the city middle; the Mayor on the city's level), on the
 * week's press across every desk, and on civic motion — a scheduled tracker
 * row costs nothing.
 *
 * Fails on the pre-fix file: no state/press functions, sitting costs -2, the
 * media term reads the civic desk alone at a threshold the live range never hit.
 * Run: node scripts/civicApprovalState.test.js
 */
const fs = require('fs');
const path = require('path');

global.Logger = { log: function () {} };
const src = function (p) { return fs.readFileSync(path.resolve(__dirname, p), 'utf8'); };
const A = new Function(
  src('../phase01-config/advanceSimulationCalendar.js') +
  src('../phase01-config/canonNeighborhoodLoader.js') +
  src('../phase01-config/engine94SheetContract.js') + '\n' +   // civic.51 M20: the standing-row helpers
  src('../phase05-citizens/updateCivicApprovalRatings.js') +
  '\nreturn { getApprovalStateConfig_, cityStateMiddle_, hoodStateComposite_, districtStateScore_, cityStateScore_, districtMoodLevel_,' +
  ' mediaScore_, mediaDelta_, updateCivicApprovalRatings_, MOTION_LADDERS_, approvalDeltaForInitiative_, hoodMoodEma_ };'
)();

let passed = 0, failed = 0;
function check(name, cond, detail) { if (cond) { passed++; console.log('  ok  ' + name); } else { failed++; console.error('  FAIL ' + name + (detail ? ': ' + detail : '')); } }
function throws(fn, re) { try { fn(); } catch (e) { return re.test(String(e && e.message)); } return false; }

const CFG_KEYS = {
  approvalLevelBase: 50, approvalLevelInertia: 0.2, approvalStateGainDistrict: 5, approvalStateGainCity: 8, approvalStateGainPress: 3, approvalStateCouncilCityShare: 0.5,
  approvalStateCitySentimentUnit: 0.25, approvalMoodSmoothing: 0.3, approvalMediaStep1: 1, approvalMediaStep2: 3
};
const CEILING = {
  approvalCeilingThreshold: 80, approvalCeilingMinStreakCycles: 3, approvalCeilingBaseChance: 0.05,
  approvalCeilingChanceStep: 0.05, approvalCeilingMaxChance: 0.30, approvalCeilingScandalDurationCycles: 3,
  approvalCeilingApprovalDrop: 12, approvalCeilingElectionPenalty: 25
};

console.log('═══ A. World_Config contract');
{
  const cfg = A.getApprovalStateConfig_({ config: { ...CFG_KEYS } });
  check('A1 nine keys parse', cfg.gainDistrict === 5 && cfg.levelBase === 50 && cfg.inertia === 0.2 && cfg.mediaStep2 === 3);
  const missing = { ...CFG_KEYS }; delete missing.approvalStateGainCity;
  check('A2 missing key fails loud', throws(() => A.getApprovalStateConfig_({ config: missing }), /approvalStateGainCity/));
  check('A3 step1 above step2 fails loud', throws(() => A.getApprovalStateConfig_({ config: { ...CFG_KEYS, approvalMediaStep1: 4 } }), /exceeds/));
}
const CFG = A.getApprovalStateConfig_({ config: { ...CFG_KEYS } });

// Neighborhood_Map cycle 106, verbatim from the live sheet (sentiment/retail/crime/TrajectoryMomentum).
const C106 = {
  'Temescal': { sentiment: 0.51, retailVitality: 10.24, crimeIndex: 0.76, trajectoryMomentum: 10 },
  'Uptown': { sentiment: 0.43, retailVitality: 9.99, crimeIndex: 0.71, trajectoryMomentum: 8 },
  'Rockridge': { sentiment: 0.46, retailVitality: 9.89, crimeIndex: 0.48, trajectoryMomentum: 8 },
  'Downtown': { sentiment: 0.41, retailVitality: 9.55, crimeIndex: 1.1, trajectoryMomentum: 8 },
  'Jack London': { sentiment: 0.42, retailVitality: 9.47, crimeIndex: 0.87, trajectoryMomentum: 6 },
  'Grand Lake': { sentiment: 0.32, retailVitality: 8.46, crimeIndex: 0.51, trajectoryMomentum: 8 },
  'KONO': { sentiment: 0.33, retailVitality: 8.24, crimeIndex: 0.64, trajectoryMomentum: 5 },
  'Chinatown': { sentiment: 0.39, retailVitality: 8.07, crimeIndex: 0.9, trajectoryMomentum: 5 },
  'Fruitvale': { sentiment: 0.48, retailVitality: 8.05, crimeIndex: 1.0, trajectoryMomentum: 5 },
  'Laurel': { sentiment: 0.36, retailVitality: 7.61, crimeIndex: 0.52, trajectoryMomentum: 5 },
  'Lake Merritt': { sentiment: 0.46, retailVitality: 7.51, crimeIndex: 0.85, trajectoryMomentum: 8 },
  'Piedmont Ave': { sentiment: 0.40, retailVitality: 7.30, crimeIndex: 0.35, trajectoryMomentum: 5 },
  'Eastlake': { sentiment: 0.30, retailVitality: 6.77, crimeIndex: 0.6, trajectoryMomentum: 5 },
  'Dimond': { sentiment: 0.33, retailVitality: 6.55, crimeIndex: 0.64, trajectoryMomentum: 5 },
  'San Antonio': { sentiment: 0.23, retailVitality: 6.48, crimeIndex: 0.82, trajectoryMomentum: 3 },
  'Adams Point': { sentiment: 0.35, retailVitality: 6.04, crimeIndex: 0.64, trajectoryMomentum: 5 },
  'East Oakland': { sentiment: 0.28, retailVitality: 6.01, crimeIndex: 1.11, trajectoryMomentum: 6 },
  'Glenview': { sentiment: 0.31, retailVitality: 5.66, crimeIndex: 0.5, trajectoryMomentum: 4 },
  'Brooklyn': { sentiment: 0.26, retailVitality: 5.54, crimeIndex: 0.53, trajectoryMomentum: 4 },
  'West Oakland': { sentiment: 0.43, retailVitality: 5.01, crimeIndex: 1.1, trajectoryMomentum: 2 },
  'Baylight District': { sentiment: 0.33, retailVitality: 3.93, crimeIndex: 0.89, trajectoryMomentum: 5 },
  'Ivy Hill': { sentiment: 0.36, retailVitality: 3.66, crimeIndex: 0.49, trajectoryMomentum: 5 }
};
const DISTRICTS = {
  D1: ['West Oakland', 'Brooklyn'], D2: ['Downtown', 'Jack London', 'Chinatown', 'Baylight District'], D3: ['Fruitvale', 'San Antonio'],
  D4: ['Glenview', 'Dimond', 'Ivy Hill'], D5: ['East Oakland'], D6: ['Piedmont Ave'],
  D7: ['Temescal', 'Rockridge', 'KONO'], D8: ['Adams Point', 'Grand Lake', 'Eastlake', 'Lake Merritt'], D9: ['Laurel', 'Uptown']
};
const S106 = { neighborhoodState: C106 };
S106.approvalHoodMoodEma = A.hoodMoodEma_(S106, { moodSmoothing: 0.3 }, 107);   // no carry → EMA starts at the current read

console.log('═══ B. City middle and district composite (§15: bands relative to the city\'s own middle)');
{
  const mid = A.cityStateMiddle_(S106);
  check('B1 22 hoods scored', mid.hoods === 22);
  check('B2 middle carries the four measures', ['sentiment', 'retailVitality', 'crimeIndex', 'trajectoryMomentum'].every(k => mid.measures[k] && mid.measures[k].n === 22));
  const d7 = A.districtStateScore_(S106, DISTRICTS.D7, mid);
  const d1 = A.districtStateScore_(S106, DISTRICTS.D1, mid);
  const d5 = A.districtStateScore_(S106, DISTRICTS.D5, mid);
  check('B3 Temescal/Rockridge/KONO read above the middle', d7 > 0.5, String(d7));
  check('B4 West Oakland/Brooklyn (low retail, high crime) read below the middle', d1 < 0, String(d1));
  check('B5 East Oakland reads below D7', d5 < d7, d5 + ' vs ' + d7);
  const sum = Object.keys(DISTRICTS).reduce((a, d) => a + A.districtStateScore_(S106, DISTRICTS[d], mid), 0);
  check('B6 the districts roughly balance around the middle (|mean| < 0.5)', Math.abs(sum / 9) < 0.5, String(sum / 9));
  check('B7 composite is clamped to [-2, 2]', A.hoodStateComposite_({ sentiment: 99, retailVitality: 99, crimeIndex: -99, trajectoryMomentum: 99 }, mid) === 2);
  check('B8 a hood with no numbers scores null, not 0', A.hoodStateComposite_({ sentiment: null }, mid) === null);
  check('B9 no neighborhood state → null, never a silent 0', A.districtStateScore_({ neighborhoodState: {} }, DISTRICTS.D7, A.cityStateMiddle_({ neighborhoodState: {} })) === null);
  const flat = {}; Object.keys(C106).forEach(h => { flat[h] = { sentiment: 0.3, retailVitality: 7, crimeIndex: 0.7, trajectoryMomentum: 2 }; });
  check('B10 a flat city reads 0 for every district (spread floor, no noise amplification)',
    Math.abs(A.districtStateScore_({ neighborhoodState: flat }, DISTRICTS.D7, A.cityStateMiddle_({ neighborhoodState: flat }))) < 1e-9);
}

console.log('═══ B2. The reader test — every seat\'s target on the live C106 rows (Mike-direct S455: would someone in Oakland say that about that person?)');
{
  const mid = A.cityStateMiddle_(S106); const city = A.cityStateScore_(S106, CFG);
  const target = {};
  Object.keys(DISTRICTS).forEach(d => {
    const rel = A.districtStateScore_(S106, DISTRICTS[d], mid), mood = A.districtMoodLevel_(S106, DISTRICTS[d], CFG);
    target[d] = Math.round(CFG.levelBase + (CFG.councilCityShare * city + (1 - CFG.councilCityShare) * mood) * CFG.gainCity + rel * CFG.gainDistrict);
  });
  target.MAYOR = Math.round(CFG.levelBase + city * CFG.gainCity);
  console.log('    targets ' + JSON.stringify(target));
  check('R1 every seat in a positive city sits above 50', Object.values(target).every(t => t > 50), JSON.stringify(target));
  check('R2 the whole council sits inside 55..70 — no seat is a cliff', Object.keys(DISTRICTS).every(d => target[d] >= 55 && target[d] <= 70), JSON.stringify(target));
  check('R3 Ashford (Temescal/Rockridge/KONO) is the top of the council', Object.keys(DISTRICTS).every(d => target[d] <= target.D7), JSON.stringify(target));
  check('R4 East Oakland (the city\'s investment) is NOT the bottom by a cliff — within 8 of the median', Math.abs(target.D5 - 61) <= 8, String(target.D5));
  check('R5 West Oakland/Brooklyn (sentiment above the city mean, retail lowest) reads mid-50s, not a failure', target.D1 >= 55, String(target.D1));
  check('R6 the Mayor of a +0.37 city reads low 60s', target.MAYOR >= 60 && target.MAYOR <= 66, String(target.MAYOR));
}

console.log('═══ C. City level (the Mayor holds the whole city)');
{
  const c = A.cityStateScore_(S106, CFG);
  check('C1 C106 mean sentiment +0.37 → level ≈ +1.5 units', c > 1.4 && c < 1.6, String(c));
  const bad = {}; Object.keys(C106).forEach(h => { bad[h] = { ...C106[h], sentiment: -0.4 }; });
  const Sbad = { neighborhoodState: bad }; Sbad.approvalHoodMoodEma = A.hoodMoodEma_(Sbad, CFG, 107);
  check('C2 a city at -0.4 reads -1.6 — the down direction exists', A.cityStateScore_(Sbad, CFG) < -1.5);
  const Sx = { neighborhoodState: { x: { sentiment: 5 } } }; Sx.approvalHoodMoodEma = A.hoodMoodEma_(Sx, CFG, 107);
  check('C3 clamped at ±2', A.cityStateScore_(Sx, CFG) === 2);
  check('C4 no state → null', A.cityStateScore_({ neighborhoodState: {}, approvalHoodMoodEma: {} }, CFG) === null);
  // engine.165 sawtooth: the bench went +0.46 → -0.14 mean in one Cycle with zero world events. The poll answers from a season.
  const up = {}, down = {}; Object.keys(C106).forEach(h => { up[h] = { ...C106[h], sentiment: 0.46 }; down[h] = { ...C106[h], sentiment: -0.14 }; });
  const S1 = { neighborhoodState: up }; S1.approvalHoodMoodEma = A.hoodMoodEma_(S1, CFG, 108);
  const S2 = { neighborhoodState: down, previousCycleState: { cycle: 108, approvalHoodMoodEma: S1.approvalHoodMoodEma } }; S2.approvalHoodMoodEma = A.hoodMoodEma_(S2, CFG, 109);
  const m1 = A.cityStateScore_(S1, CFG), m2 = A.cityStateScore_(S2, CFG);
  check('C5 a -0.60 sentiment sawtooth moves the smoothed mood by 30% of it (+1.84 → +1.12), not to -0.56', m1 > 1.8 && m2 > 1.0 && m2 < 1.2, m1 + ' → ' + m2);
  const S3 = { neighborhoodState: down, previousCycleState: { cycle: 100, approvalHoodMoodEma: S1.approvalHoodMoodEma } }; S3.approvalHoodMoodEma = A.hoodMoodEma_(S3, CFG, 109);
  check('C6 a stale carry (not exactly one Cycle old) is ignored — EMA restarts at the current read', A.cityStateScore_(S3, CFG) < -0.5);
}

console.log('═══ D. The press — every desk, both ways, on the live range');
{
  // Edition_Coverage_Ratings cycle 106, verbatim.
  const c106press = { ENVIRONMENT: { rating: 5 }, CULTURE: { rating: 3 }, SPORTS: { rating: 5 }, EDUCATION: { rating: 5 }, CIVIC: { rating: -3 }, ECONOMIC: { rating: 5 } };
  const sc = A.mediaScore_(c106press);
  check('D1 C106: civic desk -3 against five desks +3..+5 nets ≈ +0.2 → 0', Math.abs(sc) < 1 && A.mediaDelta_(sc, CFG) === 0, String(sc));
  check('D2 civic +2 with a +2 paper → +2 score → +1', A.mediaDelta_(A.mediaScore_({ CIVIC: { rating: 2 }, SPORTS: { rating: 2 } }), CFG) === 1);
  check('D3 civic -3 with a -3 paper → -2', A.mediaDelta_(A.mediaScore_({ CIVIC: { rating: -3 }, SPORTS: { rating: -3 } }), CFG) === -2);
  check('D4 the old record (-2..+3 civic, no other desk) now moves the number both ways',
    A.mediaDelta_(A.mediaScore_({ CIVIC: { rating: 2 } }), CFG) === 1 && A.mediaDelta_(A.mediaScore_({ CIVIC: { rating: -2 } }), CFG) === -1);
  check('D5 no rated edition → null → 0', A.mediaScore_({}) === null && A.mediaDelta_(null, CFG) === 0);
}

console.log('═══ E. Tracker: on the clock costs nothing; silence still drains');
{
  const L = A.MOTION_LADDERS_;
  check('E1 sitting ladder is empty', L.sitting.owned.length === 0 && L.sitting.nearby.length === 0);
  check('E2 silence still drains, halved (-3/-2/-1 owned)', L.silence.owned.join(',') === '-3,-2,-1' && L.silence.nearby.join(',') === '-2,-1');
  check('E3 advancement unchanged (+2/+1/+1)', L.advanced.owned.join(',') === '2,1,1');
  check('E4 approvalDeltaForInitiative_ sitting → 0', A.approvalDeltaForInitiative_('sitting', true, false).delta === 0);
}

console.log('═══ F. Full run on the live C106 seats — the C107 projection');
{
  const headers = ['OfficeId', 'Title', 'District', 'Holder', 'PopId', 'Status', 'Approval', 'Faction', 'HighApprovalStreak', 'AutoScandalUntilCycle', 'AutoScandalSource', 'VotingPower', 'Notes'];
  const seats = [
    ['MAYOR-01', 'Mayor', 'citywide', 'Avery Santana', 'POP-00034', 'active', 64, 'OPP', 0, '', '', 'yes', ''],
    ['COUNCIL-D1', 'D1', 'D1', 'Denise Carter', 'POP-00501', 'active', 76, 'OPP', 0, '', '', 'yes', ''],
    ['COUNCIL-D7', 'D7', 'D7', 'Warren Ashford', 'POP-00507', 'active', 45, 'CRC', 0, '', '', 'yes', ''],
    ['COUNCIL-D4', 'D4', 'D4', 'Ramon Vega', 'POP-00504', 'active', 51, 'IND', 0, '', '', 'yes', ''],
    // civic.43 Task 1: a school-board seat is driven like a council seat; the DA (appointed, same citywide district) is not
    ['BOARD-OUSD-1', 'School Board Member', 'citywide', 'Rosa Ochoa', 'POP-00706', 'active', 45, '', 0, '', '', 'yes', ''],
    ['DA-01', 'District Attorney', 'citywide', 'Clarissa Dane', 'POP-00040', 'active', 45, '', 0, '', '', 'yes', '']
  ];
  // Initiative_Tracker as written 2026-09-13 18:36 (every clock 107), read at the C107 fire with C106's phase map carried.
  const tHeaders = ['InitiativeID', 'Name', 'Status', 'ImplementationPhase', 'AffectedNeighborhoods', 'LeadFaction', 'OppositionFaction', 'NextActionCycle'];
  const tracker = [
    ['INIT-001', 'West Oakland Stabilization Fund', 'passed', 'disbursement-active', 'West Oakland', 'OPP', 'CRC', 107],
    ['INIT-002', 'Oakland Alternative Response Initiative', 'passed', 'implementation-active', 'West Oakland, Fruitvale, East Oakland', 'OPP', 'CRC', 107],
    ['INIT-003', 'Fruitvale Transit Hub Phase II', 'visioning-complete', 'design-phase', 'Fruitvale', 'OPP', '', 107],
    ['INIT-005', 'Temescal Community Health Center', 'passed', 'construction-active', 'Temescal', 'OPP', 'CRC', 107],
    ['INIT-006', 'Baylight District', 'passed', 'construction-planning', 'Jack London, Downtown', 'OPP', 'CRC', 107],
    ['INIT-007', 'Oakland Youth Apprenticeship Pipeline', 'announced', 'operational', 'West Oakland, East Oakland, Fruitvale', 'OPP', '', 107]
  ];
  const prevPhases = { 'INIT-001': 'disbursement-active', 'INIT-002': 'implementation-active', 'INIT-003': 'visioning-complete', 'INIT-005': 'construction-active', 'INIT-006': 'construction-planning', 'INIT-007': 'implementation-active' };
  const intents = [], ripplesF = [];
  global.queueCellIntent_ = (ctx, tab, row, col, value) => intents.push({ row, col, value });
  global.recordRipple_ = (ctx, e) => { ripplesF.push(e); };
  global.recordHookRipple_ = () => {};
  global.safeRand_ = () => () => 0.99;
  global.getCitizenDialBands_ = () => null;
  const canon = { list: Object.keys(C106), set: {}, core: [], district: {}, byDistrict: DISTRICTS };
  const ctx = {
    config: { ...CEILING, ...CFG_KEYS, cycleCount: 107 },
    mode: {},
    ledger: { headers: ['POPID', 'First', 'Last', 'DialState'], rows: [] },
    summary: {
      cycleId: 107, absoluteCycle: 107, canonHoods: canon, neighborhoodState: C106,   // no approvalHoodMoodEma carry → EMA = current read
      previousCycleState: { cycle: 106, initiativePhases: prevPhases },
      editionDomainBalance: { ENVIRONMENT: { rating: 5 }, CULTURE: { rating: 3 }, SPORTS: { rating: 5 }, EDUCATION: { rating: 5 }, CIVIC: { rating: -3 }, ECONOMIC: { rating: 5 } }
    },
    ss: { getSheetByName(n) {
      if (n === 'Civic_Office_Ledger') return { getDataRange: () => ({ getValues: () => [headers.slice(), ...seats.map(r => r.slice())] }) };
      if (n === 'Initiative_Tracker') return { getDataRange: () => ({ getValues: () => [tHeaders.slice(), ...tracker.map(r => r.slice())] }) };
      return null;
    } }
  };
  A.updateCivicApprovalRatings_(ctx);
  const by = {}; ctx.summary.approvalChanges.forEach(c => { by[c.holder] = c; });
  const appr = h => by[h] ? by[h].newApproval : null;
  const why = h => by[h] ? by[h].reasons.join('; ') : '(no change)';
  console.log('    Santana ' + appr('Avery Santana') + '  ← ' + why('Avery Santana'));
  console.log('    Carter  ' + appr('Denise Carter') + '  ← ' + why('Denise Carter'));
  console.log('    Ashford ' + appr('Warren Ashford') + '  ← ' + why('Warren Ashford'));
  console.log('    Vega    ' + appr('Ramon Vega') + '  ← ' + why('Ramon Vega'));
  // Targets from the live C106 city (see B2): Mayor 62, Ashford 67, Carter 57, Vega 60; inertia 0.2.
  check('F1 the Mayor of a +0.37 city: target 62, at 64 the level barely moves; two phase moves add +3 → 67', appr('Avery Santana') === 67, String(appr('Avery Santana')));
  check('F2 Ashford, top of the council at target 67, climbs a fifth of the gap each Cycle (45 → 49)', appr('Warren Ashford') === 49, String(appr('Warren Ashford')));
  check('F3 Carter (target 57, sitting at the C103-era 76) eases 4, a phase move gives 2 back (76 → 74) — a slide, never a cliff', appr('Denise Carter') === 74, String(appr('Denise Carter')));
  check('F4 a seat with no initiatives is graded on its district (Vega 51 → 53, target 60)', appr('Ramon Vega') === 53 && /district/.test(why('Ramon Vega')), why('Ramon Vega'));
  check('F5 no sitting row appears as a drain in any reason', !Object.keys(by).some(h => /sitting \(-/.test(why(h))));
  check('F6 campaigns: none started (nobody under 40)', ctx.summary.civicCampaigns.length === 0);
  check('F7 approval writes queued for every changed seat', intents.length === ctx.summary.approvalChanges.length);
  // civic.43 Task 1
  check('F8 a BOARD-OUSD seat is driven: at 45 under a city target in the 60s it climbs', appr('Rosa Ochoa') !== null && appr('Rosa Ochoa') > 45, String(appr('Rosa Ochoa')) + ' ← ' + why('Rosa Ochoa'));
  check('F9 the DA (appointed, same citywide district, same 45) is not touched', by['Clarissa Dane'] === undefined);
  const boardRipple = ripplesF.filter(r => r.causeType === 'approval-shift' && r.causeId === 'BOARD-OUSD-1')[0];
  const mayorRipple = ripplesF.filter(r => r.causeType === 'approval-shift' && r.causeId === 'MAYOR-01')[0];
  check('F10 a citywide seat\'s approval ripples to every canon hood (was: nowhere) — board and mayor alike',
    !!boardRipple && boardRipple.targetIds.length === canon.list.length && !!mayorRipple && mayorRipple.targetIds.length === canon.list.length,
    JSON.stringify([boardRipple && boardRipple.targetIds.length, mayorRipple && mayorRipple.targetIds.length, canon.list.length]));
  check('F11 a district seat still ripples to its own district only', ripplesF.filter(r => r.causeId === 'COUNCIL-D7')[0].targetIds.join() === DISTRICTS.D7.join());
}

console.log('═══ G. civic.38 Task 5 — the sponsor owns its bill; a revival is not an advance');
{
  const headers = ['OfficeId', 'Title', 'District', 'Holder', 'PopId', 'Status', 'Approval', 'Faction', 'HighApprovalStreak', 'AutoScandalUntilCycle', 'AutoScandalSource', 'VotingPower', 'Notes'];
  const seats = [
    ['MAYOR-01', 'Mayor', 'citywide', 'Avery Santana', 'POP-00034', 'active', 64, 'OPP', 0, '', '', 'yes', ''],
    ['COUNCIL-D4', 'D4', 'D4', 'Ramon Vega', 'POP-00504', 'active', 51, 'IND', 0, '', '', 'yes', '']
  ];
  const run = (tHeaders, row, prev, vegaApproval) => {
    seats[1][6] = vegaApproval === undefined ? 51 : vegaApproval;
    global.queueCellIntent_ = () => {}; global.recordRipple_ = () => {}; global.recordHookRipple_ = () => {};
    global.safeRand_ = () => () => 0.99; global.getCitizenDialBands_ = () => null;
    const canon = { list: Object.keys(C106), set: {}, core: [], district: {}, byDistrict: DISTRICTS };
    const ctx = { config: { ...CEILING, ...CFG_KEYS, cycleCount: 107 }, mode: {}, ledger: { headers: ['POPID', 'First', 'Last', 'DialState'], rows: [] },
      summary: { cycleId: 107, absoluteCycle: 107, canonHoods: canon, neighborhoodState: C106, previousCycleState: { cycle: 106, initiativePhases: { 'INIT-900': prev } }, editionDomainBalance: {} },
      ss: { getSheetByName(n) {
        if (n === 'Civic_Office_Ledger') return { getDataRange: () => ({ getValues: () => [headers.slice(), ...seats.map(r => r.slice())] }) };
        if (n === 'Initiative_Tracker') return { getDataRange: () => ({ getValues: () => [tHeaders.slice(), row.slice()] }) };
        return null; } } };
    A.updateCivicApprovalRatings_(ctx);
    const v = ctx.summary.approvalChanges.filter(c => c.holder === 'Ramon Vega')[0];
    return v ? v.reasons.join('; ') : '';
  };
  // A West Oakland row (outside D4), led by OPP — Vega (IND, D4) sponsored it.
  const H = ['InitiativeID', 'Name', 'Status', 'ImplementationPhase', 'AffectedNeighborhoods', 'LeadFaction', 'OppositionFaction', 'NextActionCycle', 'ProposingOffice'];
  const withSponsor = run(H, ['INIT-900', 'Vega Bill', 'passed', 'implementation-active', 'West Oakland', 'OPP', '', 107, 'COUNCIL-D4'], 'vote-ready');
  const noSponsor = run(H, ['INIT-900', 'Vega Bill', 'passed', 'implementation-active', 'West Oakland', 'OPP', '', 107, 'MAYOR-01'], 'vote-ready');
  const noColumn = run(H.slice(0, 8), ['INIT-900', 'Vega Bill', 'passed', 'implementation-active', 'West Oakland', 'OPP', '', 107], 'vote-ready');
  check('G1 a sponsor outside the lead faction and outside the row\'s hoods takes the OWNER delta on its own row (+2)', /Vega Bill advanced \(\+2\)/.test(withSponsor), withSponsor);
  check('G2 the same row sponsored by someone else never reaches that seat; a tracker without the column behaves as before', !/Vega Bill/.test(noSponsor) && !/Vega Bill/.test(noColumn), noSponsor + ' | ' + noColumn);
  const stalledNow = run(H, ['INIT-900', 'Vega Bill', 'passed', 'stalled', 'West Oakland', 'OPP', '', 107, 'COUNCIL-D4'], 'implementation-active', 60);   // at his target (60) the level term is 0, so the −2 is the whole change
  const heldStall = run(H, ['INIT-900', 'Vega Bill', 'passed', 'stalled', 'West Oakland', 'OPP', '', 107, 'COUNCIL-D4'], 'stalled', 60);
  const revivedRow = run(H, ['INIT-900', 'Vega Bill', 'passed', 'implementation-active', 'West Oakland', 'OPP', '', 90, 'COUNCIL-D4'], 'stalled');
  check('G3 stall entry and a held stall both cost the sponsor −2 (a condition, every Cycle)', /chose fail \(-2\)/.test(stalledNow) && /chose fail \(-2\)/.test(heldStall), stalledNow + ' | ' + heldStall);
  check('G4 revival pays 0 — not advanced, and not silence even on an overdue clock', !/advanced/.test(revivedRow) && !/silence/.test(revivedRow), revivedRow);
}

// ═══ civic.43 Task 3 — education initiatives resolve by the school board, on the real run loop ═══
// Real civicInitiativeEngine_ over a mock tracker (the live 48-column header) and a
// mock office ledger (the live 22-column header, the 9 council seats + 7 BOARD-OUSD
// rows). Everything the loop needs outside the file is stubbed to a no-op.
{
  const G = global;
  G.parseJSON = (v, fb) => { try { const p = JSON.parse(v); return p === null ? fb : p; } catch (e) { return fb; } };
  G.queueCellIntent_ = () => {}; G.queueAppendIntent_ = () => {}; G.queueRangeIntent_ = () => {};
  G.recordRipple_ = () => {}; G.recordHookRipple_ = () => {};
  G.requireTab_ = (ss, n) => ss.getSheetByName(n);
  G.resolveHoodOrChild_ = (ctx, h) => h;
  let rngQueue = [];
  G.safeRand_ = () => () => (rngQueue.length ? rngQueue.shift() : 0.5);   // past the queue: 0.5 → an unnamed IND votes no
  const E = new Function(src('../phase01-config/advanceSimulationCalendar.js') + '\n' + src('../phase01-config/engine94SheetContract.js') + '\n' + src('../phase05-citizens/civicInitiativeEngine.js') +
    '\nreturn { runCivicInitiativeEngine_, resolveCouncilVote_, civicStageStep_, renewalEligibility_,' +
    ' getBoardState_: typeof getBoardState_ === "function" ? getBoardState_ : () => { throw new Error("getBoardState_ absent"); },' +
    ' initiativeVoted_: typeof initiativeVoted_ === "function" ? initiativeVoted_ : () => { throw new Error("initiativeVoted_ absent"); } };')();
  const IT_HEAD = ['InitiativeID','Name','Type','Status','Budget','VoteRequirement','VoteCycle','Projection','LeadFaction','OppositionFaction','SwingVoter','Outcome','SwingVoter2','SwingVoter2Lean','Consequences','Notes','LastUpdated','AffectedNeighborhoods','PolicyDomain','MayoralAction','MayoralActionCycle','VetoReason','OverrideVoteCycle','OverrideOutcome','ImplementationPhase','MilestoneNotes','NextScheduledAction','NextActionCycle','Proposer','ProposingOffice','ProposedCycle','Stage','StageBaseline','LastStageChangeCycle','LastWorkCycle','LastWorkSeat','PriorPhase','StageHold','BudgetTotal','BudgetRemaining','LastDisburseCycle','OpensCycle','BizID','OpenTrackedSlots','RenewalVoteCycle','RenewalAmount','RenewalOutcome','RenewalCreditCycle'];
  const COL_HEAD = ['OfficeId','Title','Type','District','Holder','PopId','TermStart','TermEnd','TermYears','ElectionGroup','Status','LastElection','NextElection','Notes','','VotingPower','Faction','ExecutiveActions','Approval','HighApprovalStreak','AutoScandalUntilCycle','AutoScandalSource'];
  const seat = (id, title, district, holder, pop, group, faction) => [id, title, 'elected', district, holder, pop, 1, 209, 4, group, 'active', '', '', '', '', 'yes', faction, '', 65, 0, '', ''];
  const COUNCIL = [seat('MAYOR-01', 'Mayor', 'citywide', 'Avery Santana', 'POP-00034', 'A', 'OPP'),
    seat('COUNCIL-D1', 'City Council District 1', 'D1', 'Denise Carter', 'POP-00501', 'A', 'OPP'), seat('COUNCIL-D2', 'City Council District 2', 'D2', 'Leonard Tran', 'POP-00502', 'A', 'IND'),
    seat('COUNCIL-D3', 'City Council District 3', 'D3', 'Rose Delgado', 'POP-00503', 'A', 'OPP'), seat('COUNCIL-D4', 'City Council District 4', 'D4', 'Ramon Vega', 'POP-00042', 'B', 'IND'),
    seat('COUNCIL-D5', 'City Council District 5', 'D5', 'Janae Rivers', 'POP-00043', 'B', 'OPP'), seat('COUNCIL-D6', 'City Council District 6', 'D6', 'Elliott Crane', 'POP-00044', 'B', 'CRC'),
    seat('COUNCIL-D7', 'City Council District 7', 'D7', 'Warren Ashford', 'POP-00504', 'B', 'CRC'), seat('COUNCIL-D8', 'City Council District 8', 'D8', 'Nina Chen', 'POP-00505', 'B', 'CRC'),
    seat('COUNCIL-D9', 'City Council District 9', 'D9', 'Terrence Mobley', 'POP-00506', 'B', 'OPP')];
  const COUNCIL_NAMES = COUNCIL.slice(1).map(r => r[4]);
  const BOARD_NAMES = ['Rosa Ochoa', 'Rafael Pilgrim', 'Merkin Jumper', 'Jessica Brooks', 'Soriya Rodriguez', 'Yusuf Carmichael', 'Yael Bauer'];
  const boardRows = (statuses) => BOARD_NAMES.map((n, i) => { const r = seat('BOARD-OUSD-' + (i + 1), 'School Board Member', 'citywide', n, 'POP-0900' + (i + 1), i < 4 ? 'A' : 'B', ''); r[10] = (statuses && statuses[i]) || 'active'; return r; });
  const mockSheet = (values) => ({ getDataRange() { return { getValues: () => values.map(r => r.slice()) }; }, getLastColumn() { return values[0].length; }, getLastRow() { return values.length; },
    getRange(r, c, nr, nc) { return { getValue: () => (values[r - 1] || [])[c - 1] ?? '', getValues: () => values.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))),
      setValue: (v) => { values[r - 1][c - 1] = v; }, setValues: (vs) => { for (let i = 0; i < vs.length; i++) values[r - 1 + i] = vs[i].slice(); } }; } });
  const initRow = (o) => { const r = IT_HEAD.map(() => ''); const set = (k, v) => { r[IT_HEAD.indexOf(k)] = v; };
    set('InitiativeID', o.id); set('Name', o.name); set('Type', 'vote'); set('Status', o.status || 'active'); set('Budget', '$1M'); set('VoteRequirement', o.req || '5-4'); set('VoteCycle', 110);
    set('Projection', 'lean pass'); set('LeadFaction', o.lead || 'OPP'); set('OppositionFaction', o.opp || 'CRC'); set('SwingVoter', 'Ramon Vega'); set('SwingVoter2', 'Leonard Tran'); set('SwingVoter2Lean', 'toss-up');
    set('AffectedNeighborhoods', 'Temescal'); set('PolicyDomain', o.domain); set('MayoralAction', o.mayoral || ''); set('Notes', ''); set('BudgetTotal', 1000000); set('BudgetRemaining', 1000000);
    if (o.override) { set('OverrideVoteCycle', 110); set('MayoralAction', 'vetoed'); set('VetoReason', 'test'); }
    if (o.renew) { set('Stage', 'Standing'); set('ImplementationPhase', 'operational'); set('RenewalVoteCycle', 110); set('RenewalAmount', 500000); set('RenewalOutcome', ''); set('MilestoneNotes', 'notes'); set('LastStageChangeCycle', 109); set('LastWorkCycle', 109); }
    return r; };
  // the live civic dials a staged row's stall clock reads (World_Config 2026-10-04)
  const CIVIC_DIALS = { civicOpenSlots: 2, civicStageStallCycles: 5, civicStageUntendedStallCycles: 12, civicTendGraceCycles: 6, civicTendDecayPerCycle: 0.15, civicTendFloor: 0.3 };
  const fire = (inits, board, rng) => {
    rngQueue = (rng || []).slice();
    const tracker = [IT_HEAD.slice(), ...inits.map(initRow)];
    const office = [COL_HEAD.slice(), ...COUNCIL.map(r => r.slice()), ...(board || [])];
    const tabs = { Initiative_Tracker: mockSheet(tracker), Civic_Office_Ledger: mockSheet(office) };
    const ctx = { summary: { cycleId: 110, cityDynamics: { sentiment: 0 }, previousCycleState: {} }, config: Object.assign({ cycleCount: 110 }, CIVIC_DIALS), now: 't', ss: { getSheetByName: n => tabs[n] || null }, writeIntents: [] };
    E.runCivicInitiativeEngine_(ctx);
    const row = (id) => { const r = tracker.find(x => x[0] === id); const o = {}; IT_HEAD.forEach((k, i) => { o[k] = r[i]; }); return o; };
    return { ctx, row };
  };
  const votes = (notes) => (String(notes).match(/ voted (yes|no)\./g) || []).length;
  const namesIn = (notes, names) => names.filter(n => String(notes).indexOf(n) >= 0);
  const YES4 = [0.1, 0.1, 0.1, 0.1, 0.9, 0.9, 0.9], YES3 = [0.1, 0.1, 0.1, 0.9, 0.9, 0.9, 0.9];

  const a = fire([{ id: 'INIT-E1', name: 'After-School Literacy Corps', domain: 'education' }, { id: 'INIT-S1', name: 'Corner Lighting', domain: 'safety' }], boardRows(), YES4);
  const edu = a.row('INIT-E1'), saf = a.row('INIT-S1');
  check('T3.1 an education initiative resolves by the school board: seven named votes, "School board:" in Notes, 4 of 7 passes',
    edu.Status === 'passed' && /School board: Passed 4-3\./.test(edu.Notes) && votes(edu.Notes) === 7 && namesIn(edu.Notes, BOARD_NAMES).length === 7, edu.Notes);
  check('T3.2 no council member votes on it', namesIn(edu.Notes, COUNCIL_NAMES).length === 0, edu.Notes);
  check('T3.3 a safety initiative in the same fire is still the council\'s: nine council votes, no board name, no "School board"',
    saf.Status === 'passed' && votes(saf.Notes) === 9 && namesIn(saf.Notes, COUNCIL_NAMES).length === 9 && namesIn(saf.Notes, BOARD_NAMES).length === 0 && !/School board/.test(saf.Notes), saf.Notes);
  check('T3.4 a passed board vote gets no mayoral veto roll: MayoralAction untouched, Status passed', edu.MayoralAction === '' && edu.Status === 'passed', JSON.stringify([edu.MayoralAction, edu.Status]));
  check('T3.5 votesThisCycle: the board vote names its body; the council event keeps its old shape (no body key)',
    a.ctx.summary.votesThisCycle[0].body === 'school board' && !('body' in a.ctx.summary.votesThisCycle[1]), JSON.stringify(a.ctx.summary.votesThisCycle.map(v => [v.name, v.body])));
  const b = fire([{ id: 'INIT-E2', name: 'Summer Reading Bridge', domain: 'education', req: '6-3' }], boardRows(), YES3);
  check('T3.6 three yes fails (4 of 7 is the bar, whatever the row\'s VoteRequirement says)', b.row('INIT-E2').Status === 'failed' && /School board: Failed 3-4\./.test(b.row('INIT-E2').Notes), b.row('INIT-E2').Notes);
  const c = fire([{ id: 'INIT-E3', name: 'Counselor Corps', domain: 'education' }], boardRows(['active', 'hospitalized']), YES4);
  check('T3.7 a hospitalized member is absent: six vote, the absence is noted, four yes still passes',
    c.row('INIT-E3').Status === 'passed' && votes(c.row('INIT-E3').Notes) === 6 && /\(Rafael Pilgrim absent\)/.test(c.row('INIT-E3').Notes), c.row('INIT-E3').Notes);
  const d = fire([{ id: 'INIT-E4', name: 'Band Instruments', domain: 'education' }], boardRows(['hospitalized', 'hospitalized', 'injured', 'resigned']), YES4);
  check('T3.8 three available: delayed, four required, the council never steps in',
    d.row('INIT-E4').Status === 'delayed' && /School board: Vote delayed\. Only 3 votes available; 4 required\./.test(d.row('INIT-E4').Notes) && namesIn(d.row('INIT-E4').Notes, COUNCIL_NAMES).length === 0, d.row('INIT-E4').Notes);
  const e = fire([{ id: 'INIT-E5', name: 'Library Hours', domain: 'education' }], [], YES4);
  check('T3.9 no board seated (before Task 2): delayed with the cause, never passed, never a council vote',
    e.row('INIT-E5').Status === 'delayed' && /No school board seated; 4 votes required/.test(e.row('INIT-E5').Notes) && votes(e.row('INIT-E5').Notes) === 0, e.row('INIT-E5').Notes);
  const f = fire([{ id: 'INIT-E6', name: 'Tutoring Fund', domain: 'education', status: 'passed', mayoral: '', renew: true }], boardRows(), YES4);
  check('T3.10 a board-passed program (no signature) renews by the board, with every member\'s vote in Notes',
    /^RENEWED 4-3 C110$/.test(f.row('INIT-E6').RenewalOutcome) && /school board renews Tutoring Fund/.test(f.row('INIT-E6').Notes) && votes(f.row('INIT-E6').Notes) === 7 &&
    namesIn(f.row('INIT-E6').Notes, BOARD_NAMES).length === 7 && namesIn(f.row('INIT-E6').Notes, COUNCIL_NAMES).length === 0, f.row('INIT-E6').RenewalOutcome + ' | ' + f.row('INIT-E6').Notes);
  // codex T3 review, folded 2026-10-04
  const g = fire([{ id: 'INIT-E7', name: 'Arts Block', domain: 'education', lead: 'IND', opp: 'IND' }], boardRows(), YES4);
  check('T3.12 IND in the row\'s faction columns does not double-count the board: still seven votes, 4-3',
    g.row('INIT-E7').Status === 'passed' && votes(g.row('INIT-E7').Notes) === 7 && /School board: Passed 4-3\./.test(g.row('INIT-E7').Notes), g.row('INIT-E7').Notes);
  check('T3.13 a board pass is VOTED at the stage gate without a signature; an unsigned council pass is not',
    E.initiativeVoted_('passed', '', 'education') === true && E.initiativeVoted_('passed', '', 'safety') === false && E.initiativeVoted_('passed', 'signed', 'safety') === true && E.initiativeVoted_('override-passed', '', 'safety') === true &&
    E.civicStageStep_({ stage: 'Proposed', status: 'passed', mayoralAction: '', policyDomain: 'education', cycle: 110 }) !== null &&
    E.civicStageStep_({ stage: 'Proposed', status: 'passed', mayoralAction: '', policyDomain: 'safety', cycle: 110 }) === null);
  check('T3.14 renewal eligibility reads the same rule',
    E.renewalEligibility_({ status: 'passed', mayoral: '', policyDomain: 'education', stage: 'Standing', phase: 'operational', amount: 500000 }).ok === true &&
    E.renewalEligibility_({ status: 'passed', mayoral: '', policyDomain: 'safety', stage: 'Standing', phase: 'operational', amount: 500000 }).ok === false);
  const h = fire([{ id: 'INIT-E8', name: 'Tutoring Fund', domain: 'education', status: 'passed', mayoral: '', renew: true }], boardRows(['hospitalized', 'hospitalized', 'injured', 'resigned']), YES4);
  check('T3.15 a renewal with no quorum is HELD, not failed: RenewalOutcome stays blank, no vote event, the hold is noted',
    h.row('INIT-E8').RenewalOutcome === '' && /school board renewal vote for Tutoring Fund held — School board: Vote delayed\. Only 3 votes available/.test(h.row('INIT-E8').Notes) && h.ctx.summary.votesThisCycle.length === 0 && h.ctx.summary.initiativeEvents.length === 0,
    h.row('INIT-E8').RenewalOutcome + ' | ' + h.row('INIT-E8').Notes);
  const k = fire([{ id: 'INIT-E9', name: 'Old Veto', domain: 'education', status: 'vetoed', override: true }], boardRows(), YES4);
  check('T3.16 a vetoed education row gets no council override: stays vetoed, the note says why, the override cycle clears',
    k.row('INIT-E9').Status === 'vetoed' && /no council override — education initiatives are the school board's/.test(k.row('INIT-E9').Notes) && k.row('INIT-E9').OverrideVoteCycle === '' && namesIn(k.row('INIT-E9').Notes, COUNCIL_NAMES).length === 0, k.row('INIT-E9').Notes);
  const eighth = boardRows().concat([seat('BOARD-OUSD-8', 'School Board Member', 'citywide', 'Extra Seat', 'POP-09008', 'B', '')]);
  const m = fire([{ id: 'INIT-E10', name: 'Eighth Seat', domain: 'education' }], eighth, YES4);
  check('T3.17 an eighth seat under the prefix is a malformed ledger: delayed with the cause, nobody votes',
    m.row('INIT-E10').Status === 'delayed' && /School board: Vote delayed\. school board ledger malformed: unexpected seat BOARD-OUSD-8\./.test(m.row('INIT-E10').Notes) && votes(m.row('INIT-E10').Notes) === 0, m.row('INIT-E10').Notes);
  const dup = boardRows(); dup[3][0] = 'BOARD-OUSD-2';
  const n2 = fire([{ id: 'INIT-E11', name: 'Dup Seat', domain: 'education' }], dup, YES4);
  check('T3.18 a duplicate seat id is malformed too', n2.row('INIT-E11').Status === 'delayed' && /malformed: duplicate seat BOARD-OUSD-2\./.test(n2.row('INIT-E11').Notes), n2.row('INIT-E11').Notes);
  const p = fire([{ id: 'INIT-E12', name: 'Four Under Six', domain: 'education', req: '6-3' }], boardRows(), YES4);
  check('T3.19 four yes passes under a 6-3 row requirement (the board\'s bar is 4, the row\'s number is ignored)', p.row('INIT-E12').Status === 'passed' && /Passed 4-3/.test(p.row('INIT-E12').Notes), p.row('INIT-E12').Notes);
  const bs = E.getBoardState_({ ss: { getSheetByName: n => n === 'Civic_Office_Ledger' ? mockSheet([COL_HEAD.slice(), ...COUNCIL, ...boardRows(['active', 'vacant'])]) : null } }, 'BOARD-OUSD-');
  check('T3.11 board state: 7 seated, 1 vacant, 6 available, every member an unnamed IND, no mayor, no factions',
    bs.seated === 7 && bs.vacantSeats === 1 && bs.availableVotes === 6 && bs.indMembers.length === 6 && bs.mayor === null && bs.factions.OPP.available === 0 && bs.factions.CRC.available === 0, JSON.stringify([bs.seated, bs.vacantSeats, bs.availableVotes]));
}

console.log((failed === 0 ? 'ALL ' + passed + ' PASS' : failed + ' FAILURES / ' + passed + ' pass'));
process.exit(failed === 0 ? 0 : 1);
