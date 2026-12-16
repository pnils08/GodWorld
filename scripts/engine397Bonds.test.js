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
 *   F1  feud endings (builder 12-10: "Yes, by the pair's dials" · "1 in 4" · truce "in their hands" · lines
 *       approved): at bondFeudEndChance 0 no draw and the confrontation is the old one; a truce / cut-off / allies
 *       by the two draws, each with its line on both lives, a FEUD_ENDED hook, no "did not settle" line; warm
 *       pairs end more often; a truce tension takes no weekly growth, a plain one does
 *   S1  a severed row: the loader sets it aside, the key set holds the pair, the saver writes it back
 *   A1  the ally lift: off at scale 0, the coded multipliers at 1, scaled between; a blank key throws; both
 *       entry points run it before Phase5-Relationships; runBondEngine_ no longer runs it after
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
const B = load('../phase05-citizens/bondEngine.js', ['BOND_TYPES', 'updateExistingBonds_', 'processRomanceAndMarriage_', 'bondDial_', 'loadBondDials_', 'getBondKey_',
  'checkConfrontationTriggers_', 'applyAllianceBenefits_', 'bondUnderTruce_', 'loadRelationshipBonds_', 'saveRelationshipBonds_', 'buildBondKeySet_', 'bondExists_'],
  'loadBondDials_({ config: global.__BOND_CFG }); bondWarmthFactor_ = function () { return 1; }; bondFamilyFactor_ = function () { return 1; }; bondDialPos_ = function (ctx, p, d) { return (global.__POS && global.__POS[d]) || 0; }; requireTab_ = function (ss, n) { return ss.getSheetByName(n); }; initializePersistContext_ = function () {}; queueReplaceIntent_ = function (ctx, tab, rows) { global.__REPLACE = { tab: tab, rows: rows }; }; marryCitizens_ = function () { global.__WED = (global.__WED || 0) + 1; };',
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
  assert('G1 a step lands whole (5.5 -> 5.75)', gcStep.intensity === 5.75, String(gcStep.intensity));
  const gcFast = bondRow('G6', 'POP-01', 'GC:Xavier Johnson', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([gcFast], ['POP-01'], () => 0.6));
  setDials({ bondRomanceStepChanceOffRecord: 0.1 });
  const gcOld = bondRow('G7', 'POP-01', 'GC:Xavier Johnson', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([gcOld], ['POP-01'], () => 0.6));
  setDials();
  assert('G1 "Speed it up": a 0.6 draw steps at the off-record chance 0.7, not at 0.1 (the chance before)', gcFast.intensity === 5.75 && gcOld.intensity === 5.5, gcFast.intensity + ' / ' + gcOld.intensity);
  const pairStep = bondRow('G8', 'POP-01', 'POP-02', 'romantic', 5.5);
  B.updateExistingBonds_(mkCtx([pairStep], ['POP-01', 'POP-02'], () => 0.6));
  assert('G1 an on-record couple at the same draw does not step (their chance is unchanged)', pairStep.intensity === 5.5, String(pairStep.intensity));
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

// ── F1 feud endings ────────────────────────────────────────────────────────────
{
  const lifeOf = (ctx, r) => String(ctx.ledger.rows[r][LH.indexOf('LifeHistory')] || '');
  const feud = (rngArr, over, type) => { setDials(over); let n = 0; const q = (rngArr || []).slice();
    const bond = bondRow('F', 'POP-01', 'POP-02', type || 'rivalry', 9);
    const ctx = mkCtx([bond], ['POP-01', 'POP-02'], () => { n++; return q.length ? q.shift() : 0.99; });
    const out = B.checkConfrontationTriggers_(ctx); return { bond, ctx, out, draws: n }; };
  global.__POS = {};
  const off = feud([0], { bondFeudEndChance: 0 });
  assert('F1 at chance 0: no draw, the confrontation as before (9 -> 7, "did not settle" on both)', off.draws === 0 && off.bond.intensity === 7 && off.bond.bondType === 'rivalry' &&
    off.out.length === 1 && off.out[0].outcome === 'continued' && /did not settle/.test(lifeOf(off.ctx, 0)) && /did not settle/.test(lifeOf(off.ctx, 1)), off.draws + ' ' + off.bond.intensity);
  const on = feud([0.9]);
  assert('F1 a miss on the 1-in-4 roll: one draw, the feud carries on', on.draws === 1 && on.bond.intensity === 7 && on.bond.bondType === 'rivalry' && on.out[0].outcome === 'continued');
  const tr = feud([0.2, 0.1]);
  assert('F1 truce: a tension at 3 with the truce note', tr.bond.bondType === 'tension' && tr.bond.intensity === 3 && B.bondUnderTruce_(tr.bond) && /\[Confrontation C120\]/.test(tr.bond.notes) && tr.out[0].outcome === 'truce', JSON.stringify(tr.bond));
  assert('F1 truce: the approved line on both lives, no "did not settle"', lifeOf(tr.ctx, 0).includes('[Bond] called a truce with F1 L1 — not friends, but done fighting') &&
    lifeOf(tr.ctx, 1).includes('[Bond] called a truce with F0 L0 — not friends, but done fighting') && !/did not settle/.test(lifeOf(tr.ctx, 0) + lifeOf(tr.ctx, 1)), lifeOf(tr.ctx, 0));
  const hk = (tr.ctx.summary.storyHooks || [])[0];
  assert('F1 truce: one FEUD_ENDED hook naming both, counted', !!hk && hk.hookType === 'FEUD_ENDED' && /F0 L0 and F1 L1/.test(hk.text) && tr.ctx.summary.feudsEnded.truce === 1, JSON.stringify(hk));
  const sv = feud([0.2, 0.6]);
  assert('F1 cut off: status severed at 0, the line on both', sv.bond.status === 'severed' && sv.bond.intensity === 0 && lifeOf(sv.ctx, 0).includes('cut ties with F1 L1 for good') && lifeOf(sv.ctx, 1).includes('cut ties with F0 L0 for good'), JSON.stringify(sv.bond));
  // engine.401 J12: the cut-off line is a falling-out (TrustGuarded, warmth -1), never [Bond] (warmth +1); truce and allies keep [Bond]
  assert('J12 cut off: the line carries [TrustGuarded] on both, not [Bond]', lifeOf(sv.ctx, 0).includes('[TrustGuarded] cut ties with F1 L1 for good') &&
    lifeOf(sv.ctx, 1).includes('[TrustGuarded] cut ties with F0 L0 for good') && !/\[Bond\] cut ties/.test(lifeOf(sv.ctx, 0) + lifeOf(sv.ctx, 1)), lifeOf(sv.ctx, 0));
  const al = feud([0.2, 0.95]);
  assert('F1 allies: an alliance at 6, the line on both', al.bond.bondType === 'alliance' && al.bond.intensity === 6 && al.bond.status === 'active' && lifeOf(al.ctx, 0).includes('[Bond] ended up on the same side as F1 L1, after everything'), JSON.stringify(al.bond));
  assert('F1 a sports rival ends the same way', feud([0.2, 0.1], null, 'sports_rival').bond.bondType === 'tension');
  global.__POS = { warmth: 2, composure: 2 };
  const warm = feud([0.36, 0.1]);
  global.__POS = { warmth: -2, composure: -2 };
  const cold = feud([0.13, 0.1]), cold2 = feud([0.12, 0.5]);
  global.__POS = {};
  assert('F1 the dials weigh it: a warm, composed pair ends at 0.36 (x1.5), a cold one not at 0.13 (x0.5)', warm.out[0].outcome === 'truce' && cold.out[0].outcome === 'continued');
  assert('F1 a cold pair that does end leans to the cut-off', cold2.out[0].outcome === 'severed', cold2.out[0].outcome);
  setDials({ bondFeudTruceShare: 0, bondFeudSeverShare: 0, bondFeudAllyShare: 0 });
  assert('F1 all three shares at 0: the feud carries on', (() => { const b = bondRow('F', 'POP-01', 'POP-02', 'rivalry', 9); const c = mkCtx([b], [], () => 0.01); return B.checkConfrontationTriggers_(c)[0].outcome === 'continued' && b.intensity === 7; })());
  setDials();
  const truced = bondRow('T1', 'POP-01', 'POP-02', 'tension', 3); truced.notes = '[Confrontation C119] [Uneasy truce C119]';
  const plain = bondRow('T2', 'POP-03', 'POP-04', 'tension', 3);
  B.updateExistingBonds_(mkCtx([truced, plain], ['POP-01', 'POP-02', 'POP-03', 'POP-04']));
  assert('F1 a truce takes no weekly growth in a shared week; a plain tension gains bondWeeklyRival', truced.intensity === 3 && plain.intensity === 3 + B.bondDial_('bondWeeklyRival'), truced.intensity + ' / ' + plain.intensity);
  { // agy 12-14 #3: the city's mood does not heat a truce; it still heats a plain tension
    const t4 = bondRow('T4', 'POP-01', 'POP-02', 'tension', 3); t4.notes = '[Uneasy truce C119]';
    const t5 = bondRow('T5', 'POP-03', 'POP-04', 'tension', 3);
    const c = mkCtx([t4, t5], ['POP-01', 'POP-02', 'POP-03', 'POP-04']); c.summary.cityDynamics = { sentiment: -0.5 };
    B.updateExistingBonds_(c);
    assert('F1 a gloomy city (sentiment -0.5) leaves a truce at 3; a plain tension takes the weekly step and +0.3', t4.intensity === 3 && Math.abs(t5.intensity - (3 + B.bondDial_('bondWeeklyRival') + 0.3)) < 1e-9, t4.intensity + ' / ' + t5.intensity);
  }
  const back = bondRow('T3', 'POP-01', 'POP-02', 'tension', 6); back.notes = '[Uneasy truce C110]';
  B.updateExistingBonds_(mkCtx([back], ['POP-01', 'POP-02']));
  assert('F1 a truce heated back to 6 is a rivalry again', back.bondType === 'rivalry');
}

// ── S1 a severed row stays on the record ───────────────────────────────────────
{
  const H = ['BondId', 'CitizenA', 'CitizenB', 'BondType', 'Intensity', 'Status', 'Origin', 'DomainTag', 'Neighborhood', 'CycleCreated', 'LastUpdate', 'Notes', 'Holiday', 'HolidayPriority', 'FirstFriday', 'CreationDay', 'SportsSeason'];
  const row = (id, a, b, type, i, st) => [id, a, b, type, i, st, 'x', '', 'Downtown', 100, 119, '', 'none', 'none', false, false, 'off-season'];
  const data = [H, row('B1', 'POP-00001', 'POP-00002', 'friendship', 6, 'active'), row('B2', 'POP-00003', 'POP-00004', 'rivalry', 0, 'severed'), row('B3', 'POP-00005', 'POP-00006', 'romantic', 2, 'resolved')];
  const sheet = { getDataRange: () => ({ getValues: () => data }), getLastColumn: () => H.length, getLastRow: () => data.length, getRange: () => ({ getValues: () => [H.slice(0, 5)] }) };
  const ctx = { ss: { getSheetByName: () => sheet }, summary: { cycleId: 120 }, config: { cycleCount: 120 }, persist: {} };
  B.loadRelationshipBonds_(ctx);
  const S = ctx.summary;
  assert('S1 the loader: the live row in the working set, the severed row aside, the resolved row skipped (as before)',
    S.relationshipBonds.length === 1 && S.relationshipBonds[0].bondId === 'B1' && S.relationshipBondsSevered.length === 1 && S.relationshipBondsSevered[0].bondId === 'B2' && S.relationshipBondsLoaded === true);
  const keys = B.buildBondKeySet_(S.relationshipBonds.concat(S.relationshipBondsSevered));
  assert('S1 the key set holds the severed pair', keys[B.getBondKey_('POP-00003', 'POP-00004')] === true && !keys[B.getBondKey_('POP-00005', 'POP-00006')]);
  global.__REPLACE = null; B.saveRelationshipBonds_(ctx);
  const out = global.__REPLACE && global.__REPLACE.rows;
  assert('S1 the saver writes header + live + severed, the severed row whole', !!out && out.length === 3 && out[1][0] === 'B1' && out[2][0] === 'B2' && out[2][5] === 'severed' && out[2][1] === 'POP-00003', JSON.stringify(out && out.slice(1)));
  { // agy 12-14 #1: before the key set exists, a severed pair still counts as bonded
    const c = { summary: { relationshipBonds: [], relationshipBondsSevered: [{ citizenA: 'POP-00003', citizenB: 'POP-00004', status: 'severed' }] } };
    assert('S1 bondExists_ with no key set finds the severed pair (either order), not a stranger', B.bondExists_(c, 'POP-00004', 'POP-00003') && B.bondExists_(c, 'POP-00003', 'POP-00004') && !B.bondExists_(c, 'POP-00001', 'POP-00003'));
  }
  { // agy 12-14 #2: a tab whose every loaded row is severed is still written back
    const c2 = { ss: { getSheetByName: () => sheet }, summary: { cycleId: 120, relationshipBondsLoaded: true, relationshipBonds: [], relationshipBondsSevered: [S.relationshipBondsSevered[0]] }, config: { cycleCount: 120 }, persist: {} };
    global.__REPLACE = null; B.saveRelationshipBonds_(c2);
    const o2 = global.__REPLACE && global.__REPLACE.rows;
    assert('S1 no working bonds, one severed: the saver writes header + the severed row', !!o2 && o2.length === 2 && o2[1][0] === 'B2' && o2[1][5] === 'severed', JSON.stringify(o2));
  }
  const src = R('../phase05-citizens/bondEngine.js');
  assert('S1 runBondEngine_ builds its key set from both', /_bondKeySet = buildBondKeySet_\(ctx\.summary\.relationshipBonds\.concat\(ctx\.summary\.relationshipBondsSevered \|\| \[\]\)\)/.test(src));
}

// ── A1 the ally lift ───────────────────────────────────────────────────────────
{
  const mk = scale => ({ summary: { relationshipBonds: [bondRow('A1', 'POP-01', 'POP-02', 'mentorship', 5), bondRow('A2', 'POP-01', 'POP-03', 'alliance', 5),
    bondRow('A3', 'POP-04', 'POP-05', 'friendship', 9), Object.assign(bondRow('A4', 'POP-06', 'POP-07', 'neighbor', 5), { status: 'dormant' })] }, config: scale === undefined ? {} : { bondAllyBoostScale: scale } });
  const c0 = mk(0); B.applyAllianceBenefits_(c0);
  assert('A1 scale 0: nobody is lifted (as every Cycle before)', Object.keys(c0.summary.allianceBenefits).length === 0);
  const c1 = mk(1); B.applyAllianceBenefits_(c1); const ab = c1.summary.allianceBenefits;
  assert('A1 scale 1: mentor x1.3 and ally x1.2 multiply (1.56); the other side of each tie gets its own', ab['POP-01'].boost === 1.56 && ab['POP-02'].boost === 1.3 && ab['POP-03'].boost === 1.2, JSON.stringify(ab));
  assert('A1 a friendship and a dormant tie lift nobody', !ab['POP-04'] && !ab['POP-06']);
  const ch = mk(0.5); B.applyAllianceBenefits_(ch);
  assert('A1 scale 0.5 halves each lift (1.15 x 1.1 = 1.265, to two places)', Math.abs(ch.summary.allianceBenefits['POP-01'].boost - 1.265) <= 0.0051, String(ch.summary.allianceBenefits['POP-01'].boost));
  let threw = ''; try { B.applyAllianceBenefits_(mk(undefined)); } catch (e) { threw = String(e.message); }
  assert('A1 a missing bondAllyBoostScale throws by name', /bondAllyBoostScale/.test(threw), threw);
  const g = R('../phase01-config/godWorldEngine2.js');
  const order = g.split("'Phase5-AllianceBenefits'").length - 1;
  const before = g.split("safePhaseCall_(ctx, 'Phase5-Relationships'").slice(0, -1).every(chunk => /Phase5-AllianceBenefits[^\n]*\n\s*\n\s*$/.test(chunk));
  assert('A1 both entry points run it, each right before Phase5-Relationships', order === 2 && before, String(order));
  const eng = R('../phase05-citizens/bondEngine.js'); const run = eng.slice(eng.indexOf('function runBondEngine_('), eng.indexOf('function ensureBondEngineData_('));
  assert('A1 runBondEngine_ no longer computes it after its readers', !/\n\s*applyAllianceBenefits_\(ctx\);/.test(run));
  const seedOf = k => SEEDS.filter(x => x[0] === k)[0];
  assert('A1 / F1 the seeds: end 0.25, truce 0.55, cut-off 0.35, allies 0.1, lift 0.5, off-record step 0.7', seedOf('bondFeudEndChance')[1] === 0.25 && seedOf('bondFeudTruceShare')[1] === 0.55 && seedOf('bondFeudSeverShare')[1] === 0.35 && seedOf('bondFeudAllyShare')[1] === 0.1 && seedOf('bondAllyBoostScale')[1] === 0.5 && seedOf('bondRomanceStepChanceOffRecord')[1] === 0.7);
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
