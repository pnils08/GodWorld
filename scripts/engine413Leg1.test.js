/**
 * engine413Leg1.test.js — engine.413 Leg 1, the youngest children (docs/plans/2026-12-17-events-fit-the-life.md §Leg 1).
 * Everything sits behind World_Config householdCarriesChildOn (absent or 0 = today's week).
 *
 *   H  the helper: age 4 is a child, 5 is not, a row with no BirthYear is not; no BirthYear column = no child
 *   C  Part C (utilities/compressLifeHistory.js), lineScale 2 / directShare 0.25:
 *      C1 the carry is the household mean of this Cycle's raw nudges, scaled once (base +0.25, mood +0.74625)
 *      C2 a gone member is out of the count (mean 0.5, not 0.667); two children in one house both carry, neither counts
 *      C3 fandom is not carried (a parent's Sports-Win leaves the child's fandom at 50, mood 0)
 *      C4 a quiet house carries nothing: the child is settled once (mood 2 -> 1.6) as today, the watermark stays
 *      C5 no household: the row only settles, the watermark stays
 *      C6 the second pass does not depend on row order (reversed ledger = the same DialState per POPID)
 *      C7 folded = this Cycle after a carry-only week; a [Birth] folded in-week is not re-folded the week the child is 5
 *      C8 Dial_Moves labels the carried base move `household`
 *      C9 no BirthYear / HouseholdId column = no carry
 *      C10 switch absent and switch 0 give the same cells and the same intents, byte for byte
 *      C11 a member's line stamped last Cycle, folded by them this Cycle, is carried (agy 12-18 #2)
 *      C12 a carry against the child's own line: both label parts take the move's sign (agy 12-18 #3)
 *   B  Part B2 (bondEngine.js updateExistingBonds_): a same-household family bond does not fade (switch on), a
 *      cross-household one does, a same-household friendship does; switch off = all fade; a low same-house family
 *      bond writes no "had not really talked to" at switch on; a gone housemate is not under the roof (agy 12-18 #5)
 *   A  Part A guards: appendBondLifeLine_ writes nothing on an under-5 row (cell or log); emitPressureTag_ rent and
 *      hood return null on an under-5 row and leave no pressure state; another cause is untouched; off = as before
 *
 * Run: node scripts/engine413Leg1.test.js
 */
const fs = require('fs');
const path = require('path');

global.Logger = { log() {} };
const OE = require('../utilities/ownEventsAge.js');
Object.keys(OE).forEach(k => { global[k] = OE[k]; });
const E = require('../utilities/citizenMemory.js');
Object.keys(E).forEach(k => { global[k] = E[k]; });
const M = require('../utilities/citizenDialMap.js');
global.gradedParts_ = M.gradedParts_;
global.simYearOf_ = new Function(fs.readFileSync(path.resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8') + '\nreturn simYearOf_;')();
global.nudgesForEvent_ = M.nudgesForEvent_;
global.nudgesForReflection_ = M.nudgesForReflection_;
global.baseTag_ = M.baseTag_;

const queued = [];
global.queueCellIntent_ = (ctx, tab, row, col, value) => { queued.push({ kind: 'cell', tab, row, col, value }); };
global.queueEnsureTabIntent_ = (ctx, tab, headers) => { queued.push({ kind: 'ensure', tab, headers }); };
global.queueReplaceIntent_ = (ctx, tab, allRows) => { queued.push({ kind: 'replace', tab, rows: allRows }); };
global.queueAppendIntent_ = (ctx, tab, row) => { queued.push({ kind: 'append', tab, row }); };
global.logEngineError_ = () => {};

const C = require('../utilities/compressLifeHistory.js');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}
const near = (a, b) => Math.abs(a - b) < 1e-9;

console.log('═══ H — the helper');
assert('H1 the line is 5', OE.ownEventsMinAge_() === 5);
assert('H2 age 4 is a child', OE.underOwnEventsAge_(2038, 2042) === true);
assert('H3 age 5 is not', OE.underOwnEventsAge_(2037, 2042) === false);
assert('H4 no BirthYear is not a child', OE.underOwnEventsAge_('', 2042) === false && OE.underOwnEventsAge_(null, 2042) === false && OE.underOwnEventsAge_(undefined, 2042) === false);
assert('H5 a newborn (age 0) is a child; a numeric string reads', OE.underOwnEventsAge_('2042', 2042) === true);
const hctx = { summary: { simYear: 2042 }, ledger: { headers: ['POPID', 'BirthYear'] } };
assert('H6 the row helper reads ctx.ledger.headers', OE.rowUnderOwnEventsAge_(hctx, ['POP-1', 2040]) === true && OE.rowUnderOwnEventsAge_(hctx, ['POP-1', 1990]) === false);
assert('H7 no BirthYear column = not a child', OE.rowUnderOwnEventsAge_({ summary: { simYear: 2042 }, ledger: { headers: ['POPID'] } }, ['POP-1']) === false);

// ─── Part C fixture ───
const CYCLE = 120;
const HEADERS = ['POPID', 'First', 'Last', 'Status', 'BirthYear', 'HouseholdId', 'LifeHistory', 'TraitProfile', 'DialState'];
const Z = () => ({ drive: 0, sociability: 0, warmth: 0, openness: 0, composure: 0, integrity: 0, family: 0, outabout: 0, fandom: 0 });
const dial = (over) => JSON.stringify(Object.assign({
  base: { drive: 50, sociability: 50, warmth: 50, openness: 50, composure: 50, integrity: 50, family: 50, outabout: 50, fandom: 50 },
  streak: Z(), mood: Z(), folded: CYCLE - 1
}, over || {}));
const moodFam = n => Object.assign(Z(), { family: n });
const line = (cy, tag, text) => `C${cy} — [${tag}] ${text}`;
function fixture() {
  return [
    // HH-1: two parents, a gone member, two children
    ['POP-P1', 'Pat', 'One', 'Active', 1990, 'HH-1', [line(110, 'Daily', 'home'), line(CYCLE, 'Daily-Family-Up-S', 'dinner with the kids'), line(CYCLE, 'Sports-Win', 'the A\'s won')].join('\n'), '', dial()],
    ['POP-K1', 'Kit', 'One', 'Active', 2039, 'HH-1', '', '', dial()],
    ['POP-P2', 'Pam', 'One', 'Active', 1992, 'HH-1', line(111, 'Daily', 'home'), '', dial()],
    ['POP-G', 'Gus', 'One', 'Deceased', 1950, 'HH-1', line(CYCLE, 'Daily-Family-Up-S', 'a last dinner'), '', dial()],
    ['POP-K2', 'Kai', 'One', 'Active', 2041, 'HH-1', '', '', dial()],
    // HH-2: a quiet house; the child carries a felt swing
    ['POP-P3', 'Quinn', 'Two', 'Active', 1985, 'HH-2', line(110, 'Daily', 'home'), '', dial()],
    ['POP-K3', 'Kim', 'Two', 'Active', 2041, 'HH-2', '', '', dial({ mood: moodFam(2) })],
    // no household
    ['POP-N', 'Nia', 'None', 'Active', 2040, '', '', '', dial({ mood: moodFam(2) })],
    // HH-3: a birth this week
    ['POP-P4', 'Bo', 'Three', 'Active', 1990, 'HH-3', line(CYCLE, 'Daily-Composure-Down-S', 'a long night'), '', dial()],
    ['POP-B', 'Bea', 'Three', 'Active', 2042, 'HH-3', line(CYCLE, 'Birth', 'born at home'), '', '']
  ];
}
const SEEDS = { dialLineScale: 2, dialDirectShare: 0.25, dialMoodFade: 0.8, dialHardenShare: 0.4, dialReflectionShare: 0.225 };
function makeCtx(opts) {
  opts = opts || {};
  let rows = opts.rows || fixture();
  if (opts.reverse) rows = rows.slice().reverse();
  const headers = opts.headers || HEADERS.slice();
  const config = Object.assign({}, SEEDS, opts.config || {});
  const ctx = { mode: {}, summary: { absoluteCycle: opts.cycle || CYCLE, simYear: opts.simYear || 2042 }, config, ledger: { headers, rows, dirty: false } };
  if (opts.open) { ctx.dialOpen = {}; rows.forEach(r => { ctx.dialOpen[r[0]] = r[headers.indexOf('DialState')]; }); }
  return ctx;
}
const ON = { householdCarriesChildOn: 1 };
const dsOf = (ctx, pop) => { const h = ctx.ledger.headers; const r = ctx.ledger.rows.find(x => x[0] === pop); return JSON.parse(r[h.indexOf('DialState')]); };

console.log('═══ C — the household carries the dials');
{
  queued.length = 0;
  const ctx = makeCtx({ config: ON });
  C.compressLifeHistory_(ctx, {});
  const k1 = dsOf(ctx, 'POP-K1');
  // mean family = (P1 1 + P2 0) / 2 = 0.5 (G is gone; K2 is a child). x lineScale 2 = 1.0; directShare 0.25 -> base
  // +roomScaled_(50, 0.25) = 0.25; the rest 0.75 -> mood +roomScaled_(50.25, 0.75) = 0.75 * 49.75/50 = 0.74625
  assert('C1 base.family +0.25 (scaled once, room-scaled by the child)', near(k1.base.family, 50.25), k1.base.family);
  assert('C1 mood.family 0.74625 (the 0.75 rest, room-scaled once)', near(k1.mood.family, 0.74625), k1.mood.family);
  assert('C1 the streak starts at 1 (one Cycle, one step)', k1.streak.family === 1, k1.streak.family);
  assert('C2 a gone member is out of the count (0.5, not 0.667)', near(k1.base.family, 50.25));
  const k2 = dsOf(ctx, 'POP-K2');
  assert('C2 the second child carries the same week; neither child counts', near(k2.base.family, 50.25) && near(k2.mood.family, 0.74625));
  assert('C3 fandom not carried (the parent\'s Sports-Win)', k1.base.fandom === 50 && k1.mood.fandom === 0);
  const other = ['drive', 'sociability', 'warmth', 'openness', 'composure', 'integrity', 'outabout'].every(d => k1.base[d] === 50 && k1.mood[d] === 0);
  assert('C1 no other dial moves', other);
  const k3 = dsOf(ctx, 'POP-K3');
  assert('C4 a quiet house: settled once (2 -> 1.6, not 1.28)', near(k3.mood.family, 1.6), k3.mood.family);
  assert('C4 a quiet house carries nothing: the watermark stays, base untouched', k3.folded === CYCLE - 1 && k3.base.family === 50, JSON.stringify(k3));
  const n = dsOf(ctx, 'POP-N');
  assert('C5 no household: settled once, the watermark stays', near(n.mood.family, 1.6) && n.folded === CYCLE - 1, JSON.stringify(n));
  const b = dsOf(ctx, 'POP-B');
  assert('C7 a birth in-week: folded = this Cycle', b.folded === CYCLE);
  assert('C1 folded = this Cycle after a carry-only week', k1.folded === CYCLE && k2.folded === CYCLE);
  const hc = ctx.summary.lifeHistoryCompression.householdCarry;
  assert('C counts: 5 children held to the second pass, 3 carried (quiet house and no household only settle)', hc && hc.children === 5 && hc.carried === 3, JSON.stringify(hc));

  // the order-independence reference, taken before the next week folds the same rows again
  const ref = {}; fixture().forEach(r => { ref[r[0]] = JSON.stringify(dsOf(ctx, r[0])); });
  // C7: the next week the newborn is 5 (simYear forced): the [Birth] is not folded again
  const bBase = b.base.family;
  const next = makeCtx({ rows: ctx.ledger.rows.map(r => r.slice()), cycle: CYCLE + 1, simYear: 2047, config: ON });
  C.compressLifeHistory_(next, {});
  const b2 = dsOf(next, 'POP-B');
  assert('C7 a [Birth] is not re-folded at 5 (base.family unchanged, only the settle)', b2.base.family === bBase, b2.base.family + ' vs ' + bBase);

  // C6: reversed ledger
  const rev = makeCtx({ config: ON, reverse: true });
  C.compressLifeHistory_(rev, {});
  const same = fixture().every(r => JSON.stringify(dsOf(rev, r[0])) === ref[r[0]]);
  assert('C6 reversed row order = the same DialState for every POPID', same);
  // a parent placed after its child, the children first
  const rows2 = fixture();
  const kids = rows2.filter(r => OE.underOwnEventsAge_(r[4], 2042)), adults = rows2.filter(r => !OE.underOwnEventsAge_(r[4], 2042));
  const kf = makeCtx({ config: ON, rows: kids.concat(adults) });
  C.compressLifeHistory_(kf, {});
  assert('C6 children before parents = the same DialState for every POPID', fixture().every(r => JSON.stringify(dsOf(kf, r[0])) === ref[r[0]]));
}
{
  queued.length = 0;
  const ctx = makeCtx({ config: ON, open: true });
  C.compressLifeHistory_(ctx, {});
  const rep = queued.find(q => q.kind === 'replace' && q.tab === 'Dial_Moves');
  const row = rep && rep.rows.find(r => r[1] === 'POP-K1' && r[3] === 'family');
  assert('C8 Dial_Moves: the carried base move is labelled household', row && /household \+0\.25/.test(row[10]) && !/lines/.test(row[10]), row && row[10]);
}
{
  const noBy = HEADERS.filter(h => h !== 'BirthYear');
  const rows = fixture().map(r => r.filter((_, i) => i !== 4));
  const ctx = makeCtx({ config: ON, headers: noBy, rows });
  C.compressLifeHistory_(ctx, {});
  const k1 = dsOf(ctx, 'POP-K1');
  assert('C9 no BirthYear column: no carry', k1.base.family === 50 && k1.folded === CYCLE - 1 && !ctx.summary.lifeHistoryCompression.householdCarry);
  const noHH = HEADERS.filter(h => h !== 'HouseholdId');
  const rows2 = fixture().map(r => r.filter((_, i) => i !== 5));
  const ctx2 = makeCtx({ config: ON, headers: noHH, rows: rows2 });
  C.compressLifeHistory_(ctx2, {});
  const k1b = dsOf(ctx2, 'POP-K1');
  assert('C9 no HouseholdId column: no carry', k1b.base.family === 50 && k1b.folded === CYCLE - 1);
}
{
  queued.length = 0;
  const a = makeCtx({ open: true });
  C.compressLifeHistory_(a, {});
  const qa = JSON.stringify(queued); queued.length = 0;
  const z = makeCtx({ open: true, config: { householdCarriesChildOn: 0 } });
  C.compressLifeHistory_(z, {});
  const qz = JSON.stringify(queued); queued.length = 0;
  assert('C10 switch absent and 0: the same cells, byte for byte', JSON.stringify(a.ledger.rows) === JSON.stringify(z.ledger.rows));
  assert('C10 switch absent and 0: the same intents', qa === qz);
  assert('C10 switch off: no householdCarry on the run record', !a.summary.lifeHistoryCompression.householdCarry && !z.summary.lifeHistoryCompression.householdCarry);
  const k1 = dsOf(a, 'POP-K1');
  assert('C10 switch off: the child is quiet as today (skipped, untouched)', k1.base.family === 50 && k1.folded === CYCLE - 1);
}
{
  // C11: the parent's watermark sits two weeks back and a line stamped last Cycle folds now: the child carries it
  const rows = [
    ['POP-P9', 'Ari', 'Nine', 'Active', 1990, 'HH-9', line(CYCLE - 1, 'Daily-Family-Up-S', 'a late dinner'), '', dial({ folded: CYCLE - 2 })],
    ['POP-K9', 'Ivy', 'Nine', 'Active', 2040, 'HH-9', '', '', dial()]
  ];
  const ctx = makeCtx({ config: ON, rows });
  C.compressLifeHistory_(ctx, {});
  const k9 = dsOf(ctx, 'POP-K9');
  assert('C11 a catch-up line the parent folds now is carried (base +0.5)', near(k9.base.family, 50.5) && k9.folded === CYCLE, JSON.stringify(k9));
}
{
  // C12: two parents, one up (+1) and one quiet (mean +0.5); the child's own line down (-1): net -0.5
  queued.length = 0;
  const rows = [
    ['POP-PA', 'Al', 'Ten', 'Active', 1990, 'HH-10', line(CYCLE, 'Daily-Family-Up-S', 'a good night'), '', dial()],
    ['POP-PB', 'Bel', 'Ten', 'Active', 1991, 'HH-10', line(110, 'Daily', 'home'), '', dial()],
    ['POP-KC', 'Cy', 'Ten', 'Active', 2040, 'HH-10', line(CYCLE, 'Daily-Family-Down-S', 'a hard night'), '', dial()]
  ];
  const ctx = makeCtx({ config: ON, rows, open: true });
  C.compressLifeHistory_(ctx, {});
  const rep = queued.find(q => q.kind === 'replace' && q.tab === 'Dial_Moves');
  const row = rep && rep.rows.find(r => r[1] === 'POP-KC' && r[3] === 'family');
  const parts = {}; String(row && row[10] || '').replace(/(household|lines) ([+-][\d.]+)/g, (_, k, v) => { parts[k] = Number(v); });
  assert('C12 the child moved down; household and lines both read down, neither past the move',
    row && parts.household < 0 && parts.lines < 0 && Math.abs(parts.household) < Math.abs(parts.lines), row && row[10]);
}

// ─── Part B2 + bond guard: bondEngine.js loaded whole (the engine397Bonds.test.js pattern) ───
global.safeRand_ = (ctx) => ctx.rng;
global.hoodNamesWithScene_ = () => [];
global.nextPopIdLocked_ = () => 'POP-09999';
const R = rel => fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
const CAL_SRC = R('../phase01-config/advanceSimulationCalendar.js');
const load = (rel, names, extra, pre) => new Function(CAL_SRC + '\n' + (pre || []).map(R).join('\n') + '\n' + R(rel) + '\n' + (extra || '') + '\nreturn {' + names.join(',') + '};')();
global.__BOND_CFG = {};
new Function(R('../phase01-config/engine94SheetContract.js') + '\nreturn ENGINE356_CONFIG_SEEDS;')().forEach(s => { global.__BOND_CFG[s[0]] = s[1]; });
const B = load('../phase05-citizens/bondEngine.js', ['BOND_TYPES', 'updateExistingBonds_', 'appendBondLifeLine_'],
  'loadBondDials_({ config: global.__BOND_CFG }); bondWarmthFactor_ = function () { return 1; }; bondFamilyFactor_ = function () { return 1; };',
  ['../utilities/ownEventsAge.js', '../utilities/safeRand.js', '../phase05-citizens/bondPersistence.js', '../phase04-events/generationalEventsEngine.js']);
const BH = ['POPID', 'First', 'Last', 'Status', 'BirthYear', 'HouseholdId', 'Neighborhood', 'LifeHistory', 'LastUpdated'];
function bondCtx(bonds, config) {
  const rows = [
    ['POP-01', 'Rafa', 'Pil', 'Active', 2007, 'HH-1', 'Downtown', '', ''],
    ['POP-02', 'Ami', 'Pil', 'Active', 2039, 'HH-1', 'Downtown', '', ''],
    ['POP-03', 'Kas', 'Ver', 'Active', 2001, 'HH-2', 'Downtown', '', '']
  ];
  return { ledger: { headers: BH, rows, dirty: false }, summary: { cycleId: 120, simYear: 2042, relationshipBonds: bonds, eventArcs: [] },
    config: Object.assign({ cycleCount: 120 }, config || {}), rng: () => 0.99, _bondActivePool: [], bondCalendarContext: {}, now: 'now' };
}
const bond = (id, a, b, type, intensity) => ({ bondId: id, citizenA: a, citizenB: b, bondType: type, intensity, status: 'active', neighborhood: 'Downtown', cycleCreated: 100, lastUpdate: 100, notes: '' });

console.log('═══ B — a household holds its family bonds');
{
  const run = (config) => {
    const bs = [bond('B1', 'POP-01', 'POP-02', 'family', 2), bond('B2', 'POP-01', 'POP-03', 'family', 2), bond('B3', 'POP-01', 'POP-02', 'friendship', 2)];
    const ctx = bondCtx(bs, config);
    queued.length = 0;
    B.updateExistingBonds_(ctx);
    return { bs, ctx };
  };
  const on = run(ON);
  assert('B1 same household, family: no absence fade (switch on)', on.bs[0].intensity === 2, on.bs[0].intensity);
  assert('B2 cross household, family: fades (switch on)', on.bs[1].intensity < 2, on.bs[1].intensity);
  assert('B3 same household, friendship: fades (switch on)', on.bs[2].intensity < 2, on.bs[2].intensity);
  const off = run({});
  assert('B4 switch absent: the same-household family bond fades as today', off.bs[0].intensity < 2 && off.bs[0].intensity === off.bs[1].intensity, off.bs[0].intensity);
  const zero = run({ householdCarriesChildOn: 0 });
  assert('B4 switch 0 = switch absent', JSON.stringify(zero.bs) === JSON.stringify(off.bs));
  // a low bond under one roof: off -> dormant and "had not really talked to" on both; on -> holds, no line
  const low = (config) => { const bs = [bond('B9', 'POP-01', 'POP-02', 'family', 1.2)]; const ctx = bondCtx(bs, config); B.updateExistingBonds_(ctx); return { bs, ctx }; };
  const lowOff = low({}), lowOn = low(ON);
  assert('B5 switch off: the low same-house family bond goes dormant with the line (today)', lowOff.bs[0].status === 'dormant' && /had not really talked to/.test(lowOff.ctx.ledger.rows[0][7]));
  assert('B5 switch on: it holds, active, no line on either', lowOn.bs[0].status === 'active' && lowOn.bs[0].intensity === 1.2 && !lowOn.ctx.ledger.rows[0][7] && !lowOn.ctx.ledger.rows[1][7]);
  // B6: a gone housemate (still on the ledger, same HouseholdId) is not under the roof: the family bond fades
  ['Deceased', 'Inactive', 'Traded', 'Pending'].forEach(st => {
    const bs = [bond('B6', 'POP-01', 'POP-02', 'family', 2)];
    const ctx = bondCtx(bs, ON);
    ctx.ledger.rows[1][3] = st;
    B.updateExistingBonds_(ctx);
    assert('B6 a ' + st.toLowerCase() + ' housemate: the family bond fades', bs[0].intensity < 2, bs[0].intensity);
  });
}
console.log('═══ A — the guards');
{
  const ctx = bondCtx([], ON);
  queued.length = 0;
  B.appendBondLifeLine_(ctx, 1, 'ConnectionWithdrawn', 'had not really talked to Rafa Pil in a while', 120, 'POP-01');
  assert('A1 appendBondLifeLine_: an under-5 row takes no bond line, cell or log', !ctx.ledger.rows[1][7] && queued.filter(q => q.tab === 'LifeHistory_Log').length === 0);
  B.appendBondLifeLine_(ctx, 0, 'ConnectionWithdrawn', 'had not really talked to Ami Pil in a while', 120, 'POP-02');
  assert('A1 the parent\'s line is written', /had not really talked to Ami Pil/.test(ctx.ledger.rows[0][7]) && queued.filter(q => q.tab === 'LifeHistory_Log').length === 1);
  const off = bondCtx([], {});
  B.appendBondLifeLine_(off, 1, 'ConnectionWithdrawn', 'x', 120, 'POP-01');
  assert('A1 switch off: the child\'s line is written as today', /x$/.test(off.ledger.rows[1][7]));
}
{
  const PH = ['POPID', 'BirthYear', 'LifeHistory', 'DialState'];
  const pctx = (config) => ({ summary: { absoluteCycle: 120, simYear: 2042 }, config: Object.assign({ cycleCount: 120 }, config), now: 'C120',
    ledger: { headers: PH, rows: [] } });
  const child = () => ['POP-K', 2040, 'C100 — [Daily] home', dial()];
  let c = pctx(ON), r = child();
  queued.length = 0;
  assert('A2 emitPressureTag_ rent on an under-5 row: null', M.emitPressureTag_(c, r, 2, 'POP-K', 'rent', 'rent bit') === null);
  assert('A2 hood on an under-5 row: null', M.emitPressureTag_(c, r, 2, 'POP-K', 'hood', 'hood bit') === null);
  assert('A2 no line, no log, no pressure state', r[2] === 'C100 — [Daily] home' && queued.length === 0 && !JSON.parse(r[3]).pressure && !(c.summary.pressureTagged && c.summary.pressureTagged['POP-K|housing']));
  const adult = ['POP-A', 1990, 'C100 — [Daily] home', dial()];
  assert('A2 an adult in the same week still takes the rent tag', M.emitPressureTag_(c, adult, 2, 'POP-A', 'rent', 'rent bit') === 'Friction');
  c = pctx({}); r = child();
  assert('A2 switch off: the child takes the rent tag as today', M.emitPressureTag_(c, r, 2, 'POP-K', 'rent', 'rent bit') === 'Friction');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
