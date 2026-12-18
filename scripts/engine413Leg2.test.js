/**
 * engine413Leg2.test.js — engine.413 Leg 2, ages 5–17 (docs/plans/2026-12-17-events-fit-the-life.md §Leg 2).
 * Everything sits behind World_Config youthTextureOnlyOn (absent or 0 = today's week).
 *
 *   H  the helper: 17 is a minor, 18 is not, a row with no BirthYear (or no column) is not
 *   P  emitPressureTag_: rent and hood return null on a 12-year-old at switch on, no pressure state; an adult
 *      still takes it; another cause on the minor is untouched; switch absent / 0 = today's tag
 *   G  the five adult-pool loops: each carries the Leg 2 guard on the line after the Leg 1 guard (before the row's
 *      draw), reading youthTextureOnlyOn inline; the bench proves what they write
 *
 * Run: node scripts/engine413Leg2.test.js
 */
const fs = require('fs');
const path = require('path');

global.Logger = { log() {} };
const OE = require('../utilities/ownEventsAge.js');
Object.keys(OE).forEach(k => { global[k] = OE[k]; });
const E = require('../utilities/citizenMemory.js');
Object.keys(E).forEach(k => { global[k] = E[k]; });
const M = require('../utilities/citizenDialMap.js');
global.simYearOf_ = new Function(fs.readFileSync(path.resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8') + '\nreturn simYearOf_;')();
const queued = [];
global.queueCellIntent_ = (ctx, tab, row, col, value) => { queued.push({ kind: 'cell', tab, row, col, value }); };
global.queueAppendIntent_ = (ctx, tab, row) => { queued.push({ kind: 'append', tab, row }); };
global.logEngineError_ = () => {};

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

console.log('═══ H — the helper');
const hctx = { summary: { simYear: 2042 }, ledger: { headers: ['POPID', 'BirthYear'] } };
assert('H1 the line is 18', OE.adultTextureMinAge_() === 18);
assert('H2 17 is a minor, 18 is not', OE.rowUnderAdultTextureAge_(hctx, ['P', 2025]) === true && OE.rowUnderAdultTextureAge_(hctx, ['P', 2024]) === false);
assert('H3 5 and 0 are minors', OE.rowUnderAdultTextureAge_(hctx, ['P', 2037]) === true && OE.rowUnderAdultTextureAge_(hctx, ['P', '2042']) === true);
assert('H4 no BirthYear is not a minor', ['', null, undefined, 'x'].every(b => OE.rowUnderAdultTextureAge_(hctx, ['P', b]) === false));
assert('H5 no BirthYear column = not a minor', OE.rowUnderAdultTextureAge_({ summary: { simYear: 2042 }, ledger: { headers: ['POPID'] } }, ['P']) === false);
assert('H6 explicit headers win over ctx.ledger.headers', OE.rowUnderAdultTextureAge_(hctx, [2030, 'P'], ['BirthYear', 'POPID']) === true);

console.log('═══ P — rent / hood pressure on a minor');
{
  const PH = ['POPID', 'BirthYear', 'LifeHistory', 'DialState'];
  const dial = () => JSON.stringify({ base: {}, streak: {}, mood: {}, folded: 119 });
  const pctx = (config) => ({ config, summary: { simYear: 2042, cycleId: 120, absoluteCycle: 120 }, now: new Date(0),
    ledger: { headers: PH, rows: [] } });
  const kid = () => ['POP-K', 2030, 'C100 — [Daily] home', dial()];
  let c = pctx({ youthTextureOnlyOn: 1 }), r = kid();
  queued.length = 0;
  assert('P1 rent on a 12-year-old: null', M.emitPressureTag_(c, r, 2, 'POP-K', 'rent', 'rent bit') === null);
  assert('P1 hood on a 12-year-old: null', M.emitPressureTag_(c, r, 2, 'POP-K', 'hood', 'hood bit') === null);
  assert('P1 no line, no log, no pressure state', r[2] === 'C100 — [Daily] home' && queued.length === 0 && !JSON.parse(r[3]).pressure);
  const adult = ['POP-A', 1990, 'C100 — [Daily] home', dial()];
  assert('P2 an adult in the same week still takes the rent tag', M.emitPressureTag_(c, adult, 2, 'POP-A', 'rent', 'rent bit') === 'Friction');
  const off = M.emitPressureTag_(pctx({}), kid(), 2, 'POP-K', 'rent', 'rent bit');
  const zero = M.emitPressureTag_(pctx({ youthTextureOnlyOn: 0 }), kid(), 2, 'POP-K', 'rent', 'rent bit');
  assert('P3 switch absent / 0: the minor takes the rent tag as today', off === 'Friction' && zero === 'Friction', off + ' ' + zero);
  const leg1Only = M.emitPressureTag_(pctx({ householdCarriesChildOn: 1 }), kid(), 2, 'POP-K', 'rent', 'rent bit');
  assert('P4 Leg 1 alone does not reach a 12-year-old', leg1Only === 'Friction', leg1Only);
}

console.log('═══ G — the five loops');
const LEG1 = 'if (Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, row, header)) continue;';
const LEG2 = 'if (Number(ctx && ctx.config && ctx.config.youthTextureOnlyOn) === 1 && rowUnderAdultTextureAge_(ctx, row, header)) continue;';
['phase05-citizens/runRelationshipEngine.js', 'phase05-citizens/runNeighborhoodEngine.js',
 'phase04-events/generateGenericCitizenMicroEvent.js', 'phase05-citizens/runHouseholdEngine.js',
 'phase05-citizens/migrationTrackingEngine.js'].forEach(f => {
  const lines = fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8').split('\n').map(s => s.trim());
  const i1 = lines.indexOf(LEG1), i2 = lines.indexOf(LEG2);
  assert('G ' + path.basename(f) + ': one Leg 2 guard, two lines after the Leg 1 guard (its comment between)',
    i1 >= 0 && i2 === i1 + 2 && lines.filter(s => s === LEG2).length === 1, i1 + ' ' + i2);
});

console.log('═══ G2 — the education pool and the storefront founder (agy 12-18 diff review)');
{
  const edu = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/runEducationEngine.js'), 'utf8').split('\n').map(s => s.trim());
  const i15 = edu.indexOf('if (age < 15) continue;');
  const i18 = edu.indexOf('if (Number(ctx && ctx.config && ctx.config.youthTextureOnlyOn) === 1 && age < 18) continue;');
  const iDraw = edu.findIndex((l, i) => i > i15 && /ctx\.rng\(|rng\(\)/.test(l));
  assert('G2 education: the under-18 guard follows the age-15 gate, before the row\'s first draw', i15 >= 0 && i18 > i15 && i18 < i15 + 5 && (iDraw < 0 || i18 < iDraw), i15 + ' ' + i18 + ' ' + iDraw);
  const gw = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/generationalWealthEngine.js'), 'utf8');
  const tooYoung = gw.slice(gw.indexOf('var tooYoung413 = function'), gw.indexOf('var tooYoung413 = function') + 600);
  assert('G2 storefront founder: tooYoung413 reads youthTextureOnlyOn and the under-18 helper', /youthTextureOnlyOn\) === 1 && rowUnderAdultTextureAge_\(ctx, row/.test(tooYoung));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
