/**
 * engine.397 — relationship bonds fix pack. Plan: docs/plans/2026-12-10-relationship-bonds-fix-and-deepen.md.
 * Loads the real engine files whole (the engine302Marital.test.js pattern).
 *
 *   K1  courtship: a friendship that turns romantic keeps bondRomanceCarry of its closeness above bondRomanceAt
 *       (0.5: 9 -> 7.25, 5.5 -> 5.5); at 1 it keeps all (the rule before); the seed is 0.5; a missing key stops
 *       the bond dials; at 0.5 a pair that was at 9 does not wed on the next pass, at 1 it does
 *   G1  off-record courtship: in a week she lived the GC: romance does not fade; in a week she did not, it does;
 *       an on-record romance with one side absent still fades; a GC: bond of another type still fades
 *   N1  the wake nudge: anger (-) heats a rivalry / tension / sports rival, calm (+) cools it; a friendship
 *       moves with the sign; an ended row is missed; a dormant one moves; lastUpdate is never stamped
 *
 *   W1  the wake's bond line (builder 12-10 "Approve as written"): each of the eleven types by its own phrase;
 *       a romance is "your spouse" by SpouseId or by the bond's Married stamp, else "someone you're seeing";
 *       the three shown and their order are as before
 *
 * Run: node scripts/engine397Bonds.test.js
 */
const fs = require('fs');
const path = require('path');

global.Logger = { log() {} };
global.safeRand_ = (ctx) => ctx.rng;
global.hoodNamesWithScene_ = () => [];
global.nextPopIdLocked_ = () => 'POP-09999';

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}
const R = rel => fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
const CAL_SRC = R('../phase01-config/advanceSimulationCalendar.js');
const load = (rel, names, extra, pre) => new Function(CAL_SRC + '\n' + (pre || []).map(R).join('\n') + '\n' + R(rel) + '\n' + (extra || '') + '\nreturn {' + names.join(',') + '};')();

global.__BOND_CFG = {};
const SEEDS = new Function(R('../phase01-config/engine94SheetContract.js') + '\nreturn ENGINE356_CONFIG_SEEDS;')();
SEEDS.forEach(s => { global.__BOND_CFG[s[0]] = s[1]; });
const B = load('../phase05-citizens/bondEngine.js', ['BOND_TYPES', 'updateExistingBonds_', 'processRomanceAndMarriage_', 'bondDial_', 'loadBondDials_', 'getBondKey_'],
  'loadBondDials_({ config: global.__BOND_CFG }); bondWarmthFactor_ = function () { return 1; }; bondFamilyFactor_ = function () { return 1; }; bondDialPos_ = function () { return 0; }; marryCitizens_ = function () { global.__WED = (global.__WED || 0) + 1; };',
  ['../utilities/safeRand.js', '../phase05-citizens/bondPersistence.js', '../phase04-events/generationalEventsEngine.js']);
const setDials = over => B.loadBondDials_({ config: Object.assign({}, global.__BOND_CFG, over || {}) });

const LH = ['POPID', 'First', 'Last', 'Status', 'BirthYear', 'MaritalStatus', 'Gender', 'Neighborhood', 'LifeHistory', 'LastUpdated'];
function mkCtx(bonds, active, rng) {
  const rows = ['POP-01', 'POP-02', 'POP-03', 'POP-04'].map((p, i) => [p, 'F' + i, 'L' + i, 'Active', 1990, 'single', i % 2 ? 'male' : 'female', 'Downtown', '', '']);
  return { ledger: { headers: LH, rows, dirty: false }, summary: { cycleId: 120, simYear: 2042, relationshipBonds: bonds, eventArcs: [] },
    config: { cycleCount: 120 }, rng: rng || (() => 0.99), _bondActivePool: active, bondCalendarContext: {} };
}
const bondRow = (id, a, b, type, intensity) => ({ bondId: id, citizenA: a, citizenB: b, bondType: type, intensity, status: 'active', neighborhood: 'Downtown', cycleCreated: 100, lastUpdate: 100, notes: '' });
const romCtx = bond => { const c = mkCtx([bond], ['POP-01', 'POP-02'], () => 0); c._bondNameLookup = {};
  c._bondCompatByKey = {}; c._bondCompatByKey[B.getBondKey_(bond.citizenA, bond.citizenB)] = 10; return c; };

// ── K1 courtship ───────────────────────────────────────────────────────────────
{
  const seed = SEEDS.filter(s => s[0] === 'bondRomanceCarry')[0];
  assert('K1 the seed is 0.5, bounded 0..1', !!seed && seed[1] === 0.5 && seed[3] === 0 && seed[4] === 1);
  let threw = ''; try { B.loadBondDials_({ config: Object.assign({}, global.__BOND_CFG, { bondRomanceCarry: '' }) }); } catch (e) { threw = String(e.message); }
  assert('K1 a blank bondRomanceCarry stops the bond dials by name', /bondRomanceCarry/.test(threw), threw);

  setDials();
  const close = bondRow('K1', 'POP-01', 'POP-02', 'friendship', 9);
  global.__WED = 0;
  const cx = romCtx(close); B.processRomanceAndMarriage_(cx);
  assert('K1 at 0.5 a friendship at 9 starts its romance at 7.25', close.bondType === 'romantic' && close.intensity === 7.25, close.bondType + ' ' + close.intensity);
  B.processRomanceAndMarriage_(cx);
  assert('K1 … and does not wed on the next pass', global.__WED === 0, String(global.__WED));
  const edge = bondRow('K2', 'POP-01', 'POP-02', 'friendship', 5.5);
  B.processRomanceAndMarriage_(romCtx(edge));
  assert('K1 a friendship at the dating line starts there', edge.bondType === 'romantic' && edge.intensity === 5.5, String(edge.intensity));
  const top = bondRow('K3', 'POP-01', 'POP-02', 'friendship', 10);
  B.processRomanceAndMarriage_(romCtx(top));
  assert('K1 the closest friendship (10) starts at 7.75, under the marriage line', top.intensity === 7.75 && top.intensity < B.bondDial_('bondMarriageAt'), String(top.intensity));

  setDials({ bondRomanceCarry: 1 });
  const before = bondRow('K4', 'POP-01', 'POP-02', 'friendship', 9);
  const bx = romCtx(before); B.processRomanceAndMarriage_(bx);
  assert('K1 at 1 the romance keeps all of it (the rule before)', before.bondType === 'romantic' && before.intensity === 9, String(before.intensity));
  B.processRomanceAndMarriage_(bx);
  assert('K1 … and weds on the next pass (the rule before)', global.__WED === 1, String(global.__WED));
  setDials({ bondRomanceCarry: 0 });
  const zero = bondRow('K5', 'POP-01', 'POP-02', 'friendship', 9);
  B.processRomanceAndMarriage_(romCtx(zero));
  assert('K1 at 0 every romance starts at bondRomanceAt', zero.intensity === 5.5, String(zero.intensity));
  setDials();
}

// ── G1 off-record courtship ────────────────────────────────────────────────────
{
  const gc = bondRow('G1', 'POP-01', 'GC:Xavier Johnson', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([gc], ['POP-01']));
  assert('G1 a week she lived: the off-record romance holds (no step on a 0.99 draw)', gc.intensity === 5.5 && gc.status === 'active', String(gc.intensity));
  const gcStep = bondRow('G2', 'POP-01', 'GC:Xavier Johnson', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([gcStep], ['POP-01'], () => 0.05));
  assert('G1 a step at the apart chance lands whole (5.5 -> 5.75)', gcStep.intensity === 5.75, String(gcStep.intensity));
  const gcGone = bondRow('G3', 'POP-01', 'GC:Xavier Johnson', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([gcGone], []));
  assert('G1 a week she did not live: it fades at the both-absent rate', gcGone.intensity === 4.8, String(gcGone.intensity));
  const onRec = bondRow('G4', 'POP-01', 'POP-02', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([onRec], ['POP-01']));
  assert('G1 an on-record romance with one side absent still fades', onRec.intensity === 5, String(onRec.intensity));
  const gcFriend = bondRow('G5', 'POP-01', 'GC:Somebody Else', 'friendship', 5.5);
  B.updateExistingBonds_(mkCtx([gcFriend], ['POP-01']));
  assert('G1 a GC: bond that is not a romance still fades', gcFriend.intensity === 5, String(gcFriend.intensity));
}

// ── N1 the wake nudge ──────────────────────────────────────────────────────────
{
  const C = require('../utilities/compressLifeHistory.js');
  const mk = (type, intensity, status) => ({ bondId: 'N', citizenA: 'POP-00001', citizenB: 'POP-00002', bondType: type, intensity, status: status || 'active', lastUpdate: 100 });
  const run = (bond, delta) => C.nudgeBondIntensity_([bond], {}, 'POP-00001', 'POP-00002', delta, 120);
  ['rivalry', 'tension', 'sports_rival'].forEach(t => {
    const hot = mk(t, 6), cool = mk(t, 6);
    const r1 = run(hot, -C.BOND_NUDGE), r2 = run(cool, C.BOND_NUDGE);
    assert('N1 ' + t + ': anger heats (6 -> 6.25), calm cools (6 -> 5.75)', r1 === 'nudged' && r2 === 'nudged' && hot.intensity === 6.25 && cool.intensity === 5.75, hot.intensity + ' / ' + cool.intensity);
  });
  ['friendship', 'family', 'romantic', 'neighbor'].forEach(t => {
    const up = mk(t, 6), down = mk(t, 6); run(up, C.BOND_NUDGE); run(down, -C.BOND_NUDGE);
    assert('N1 ' + t + ': warmth raises, anger lowers (unchanged)', up.intensity === 6.25 && down.intensity === 5.75, up.intensity + ' / ' + down.intensity);
  });
  const ended = mk('friendship', 6, 'ended');
  assert('N1 an ended row is missed and untouched', run(ended, C.BOND_NUDGE) === 'missed' && ended.intensity === 6);
  const dorm = mk('friendship', 2.9, 'dormant');
  assert('N1 a dormant bond takes the nudge (2.9 -> 3.15)', run(dorm, C.BOND_NUDGE) === 'nudged' && dorm.intensity === 3.15, String(dorm.intensity));
  const stamp = mk('friendship', 6); run(stamp, C.BOND_NUDGE);
  assert('N1 no lastUpdate stamp on a nudge', stamp.lastUpdate === 100, String(stamp.lastUpdate));
  const tot = {}; const capB = mk('rivalry', 6);
  C.nudgeBondIntensity_([capB], tot, 'POP-00001', 'POP-00002', -0.25, 120); C.nudgeBondIntensity_([capB], tot, 'POP-00002', 'POP-00001', -0.25, 120);
  const third = C.nudgeBondIntensity_([capB], tot, 'POP-00001', 'POP-00002', -0.25, 120);
  assert('N1 the per-Cycle cap still holds on a feud (' + C.BOND_NUDGE_CYCLE_CAP + ')', Math.abs(capB.intensity - 6) <= C.BOND_NUDGE_CYCLE_CAP + 1e-9 && (C.BOND_NUDGE_CYCLE_CAP > 0.5 || third === 'capped'), capB.intensity + ' ' + third);
}

// ── W1 the wake's bond line ────────────────────────────────────────────────────
(async () => {
  const Module = require('module');
  const stub = (abs, exp) => { const f = require.resolve(abs); require.cache[f] = new Module(f); require.cache[f].exports = exp; require.cache[f].loaded = true; };
  const LEDH = ['POPID', 'First', 'Last', 'SpouseId'];
  const led = [LEDH, ['POP-00001', 'Me', 'One', 'POP-00002 Sam Spouse'], ['POP-00002', 'Sam', 'Spouse', 'POP-00001 Me One']];
  for (let i = 3; i <= 14; i++) led.push(['POP-000' + String(i).padStart(2, '0'), 'P' + i, 'L', '']);
  const BH = ['BondId', 'CitizenA', 'CitizenB', 'BondType', 'Intensity', 'Status', 'Notes'];
  let bonds = [];
  stub('/root/GodWorld/lib/sheets', {   // wakePerception requires it by this path
     getRawSheetData: async (tab) => (tab === 'Relationship_Bonds' ? [BH].concat(bonds) : led) });
  const W = require('../lib/wakePerception.js');
  const one = async (type, intensity, other, notes) => { bonds = [['B', 'POP-00001', other || 'POP-00003', type, intensity, 'active', notes || '']]; return W.loadBonds('POP-00001'); };
  const want = { sports_rival: 'a sports rival you trade barbs with', tension: 'someone things are tense with', neighbor: 'a neighbor you know',
    mentorship: 'a mentor or protégé', festival: 'someone you met at a festival', rivalry: 'someone you butt heads with',
    professional: 'someone you know through work' };
  for (const t of Object.keys(want)) { const got = await one(t, 9); assert('W1 ' + t + ' → "' + want[t] + '"', got === 'P3 L, ' + want[t], got); }
  assert('W1 friendship, family, alliance keep their words', (await one('friendship', 9)) === 'P3 L, a close friend' && (await one('family', 3)) === 'P3 L, family' && (await one('alliance', 9)) === 'P3 L, someone you count on');
  assert('W1 dating reads "someone you\'re seeing" at any closeness', (await one('romantic', 8.9)) === "P3 L, someone you're seeing" && (await one('romantic', 5.5)) === "P3 L, someone you're seeing");
  assert('W1 the ledger spouse reads "your spouse"', (await one('romantic', 8.9, 'POP-00002')) === 'Sam Spouse, your spouse');
  assert('W1 a Married stamp on the bond reads "your spouse" with no SpouseId', (await one('romantic', 8.9, 'POP-00003', 'Married C117')) === 'P3 L, your spouse');
  bonds = [['B1', 'POP-00001', 'POP-00003', 'friendship', 6, 'active', ''], ['B2', 'POP-00004', 'POP-00001', 'sports_rival', 10, 'active', ''],
    ['B3', 'POP-00001', 'POP-00005', 'romantic', 5.5, 'active', ''], ['B4', 'POP-00001', 'POP-00006', 'family', 9, 'active', ''], ['B5', 'POP-00001', 'POP-00007', 'friendship', 9.5, 'dormant', '']];
  const res = await W.loadBonds('POP-00001', { pairs: true });
  assert('W1 the three closest active, closest first, pairs in step (as before)', res.pairs.map(x => x.pop).join(',') === 'POP-00004,POP-00006,POP-00003' &&
    res.line === 'P4 L, a sports rival you trade barbs with; P6 L, close family; P3 L, a close friend', res.line);
  console.log(`\nengine397Bonds: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
