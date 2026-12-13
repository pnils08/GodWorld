#!/usr/bin/env node
'use strict';

/**
 * engine.391 — who the night sees (docs/plans/2026-12-09-who-the-night-sees.md).
 * Synthetic, non-canon. Runs the real files in a vm sandbox:
 *   1. pickWeightedSet_ draws by weight; neutral settings = the night before engine.391, seed for seed (main's files)
 *   2. fame lookup by POPID (agy F1); fame tilt shifts the odds; pilots in the draw by standing (agy F2)
 *   3. the world count; the loader's board ranking (K off / K on)
 *   4. the scandal roll: facts, pillars, cap, the line, the lead, the fame term, ECL pool and fallback
 *   5. the accumulator's scandal term (target row, pending create — agy F5); the pure derived helpers (D4)
 *   6. recordMediaLedger_ reads the flushed values (agy F4); config seeds; wiring in source
 * Run: node scripts/engine391WhoTheNightSees.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
// the baseline is main as it stood before engine.391 merged (ca539ce6c^1 = PROD stage 112's tree); 'main' itself now carries 391
const BASE_REF = 'ca539ce6c^1';
const readMain = rel => cp.execSync('git show ' + BASE_REF + ':' + rel, { cwd: ROOT, maxBuffer: 1 << 26 }).toString();

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail !== undefined ? ' — ' + detail : '')); }
}
function lcg(seed) { let x = Math.floor(seed * 2147483646) + 1; return () => { x = (x * 48271) % 2147483647; return (x - 1) / 2147483646; }; }
function box(files, src, extra) {
  const sb = Object.assign({ console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error,
    isFinite, isNaN, parseFloat, parseInt, safeRand_: ctx => ctx.rng }, extra || {});
  vm.createContext(sb);
  files.forEach(f => vm.runInContext(src ? src(f) : read(f), sb, { filename: f }));
  return sb;
}
// infrastructure.22: recordMediaLedger_ opens Media_Ledger through requireTab_ (utilities/utilityFunctions.js) — same contract
const REQUIRE_TAB = (ss, name) => { const s = ss.getSheetByName(name); if (!s) throw new Error('tab "' + name + '" is missing'); return s; };
const NEUTRAL = { famousFameTilt: 0, famousPilotWeight: 0, famousCountMode: 'ladder' };
const WORLD = { famousCountBase: 1.5, famousCountHotStreak: 1, famousCountHoliday: 1, famousCountFirstFriday: 1,
  famousCountChampionship: 2, famousCountBoomHood: 0.1, famousCountChaos: 0.5, famousCountWeather: 0.5, famousCountMin: 1, famousCountMax: 5 };

// ── 1. weighted pick ───────────────────────────────────────────────────────
console.log('1. pickWeightedSet_ and the neutral night');
{
  const sb = box(['utilities/utilityFunctions.js']);
  const rng = lcg(0.123);
  let a = 0, b = 0;
  for (let i = 0; i < 20000; i++) { const p = sb.pickWeightedSet_(['a', 'b'], [1, 2], 1, rng)[0]; if (p === 'a') a++; else b++; }
  check('weights 1:2 over 20,000 single draws land within 5% of 2.0', Math.abs(b / a - 2) / 2 < 0.05, (b / a).toFixed(3));
  const set = sb.pickWeightedSet_(['a', 'b', 'c'], [1, 1, 1], 3, lcg(0.5));
  check('draws without replacement (3 of 3 → each once)', set.slice().sort().join() === 'a,b,c', set.join());
  let threw = ''; try { sb.pickWeightedSet_(['a'], [-1], 1, rng); } catch (e) { threw = e.message; }
  check('a negative weight throws by name', /bad weight/.test(threw), threw);
  check('an all-zero remainder stops short', sb.pickWeightedSet_(['a', 'b'], [0, 0], 2, rng).length === 0);
}

// The night harness: a Cultural_Ledger with fames, a ledger with players, a fame-bar citizen, two airing pilots.
const CL = [['Name', 'RoleType', 'FameCategory', 'Status', 'UniverseLinks', 'Neighborhood', 'FameScore'],
  ['Star Low', 'Actor', 'actor', 'Active', '', 'Temescal', 0],
  ['Star High', 'Actor', 'actor', 'Active', '', 'Temescal', 100],
  ['Muralist Synthia Arden', 'Muralist', 'artist', 'Active', 'POP-90003', 'Temescal', 60],
  ['Arden Dynasty', 'Dynasty', 'dynasty', 'Active', 'POP-90003', '', 95],
  ['Singer Two', 'Singer', 'musician', 'Active', '', 'Temescal', 10]];
const LH = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'Status', 'OriginGame', 'Neighborhood', 'TraitProfile', 'RoleType'];
const LROWS = [['POP-90001', 'Dan', 'Horn', 1, 'GAME', 'Active', 'MLB', 'Downtown', '', 'Center Fielder'],
  ['POP-90003', 'Synthia', 'Arden', 3, 'ENGINE', 'Active', '', 'Temescal', '', ''],
  ['POP-90010', 'Pilot', 'Leader', 4, 'ENGINE', 'Active', '', 'Uptown', '', ''],
  ['POP-90011', 'Pilot', 'Trailer', 4, 'ENGINE', 'Active', '', 'Uptown', '', ''],
  ['POP-90012', 'Pilot', 'Idle', 4, 'ENGINE', 'Active', '', 'Uptown', '', '']];
let FAME_EXTRA = {};   // per-test fame rows at the bar (engine.68 pool), merged into the stub; reset after each use
const noPop = x => { const o = Object.assign({}, x); delete o.pop; return o; };
function night(seed, cfg, over, src) {
  const files = ['utilities/sportsWeekRecord.js', 'utilities/utilityFunctions.js', 'phase07-evening-media/buildEveningFood.js', 'phase07-evening-media/buildEveningFamous.js'];
  const sb = box(files, src);
  const registered = [];
  Object.assign(sb, { decayCulturalFame_: () => {}, registerCulturalEntity_: (c, n) => registered.push(n),
    culturalStatusByPop_: () => Object.assign({ 'POP-90003': { fameScore: 60, category: 'artist' } }, FAME_EXTRA),
    getCoreSimNeighborhoods_: () => ['Temescal', 'Downtown'], hoodNamesWithScene_: () => ['Temescal'], recordRipple_: () => true });
  let k = 0;
  const r = lcg(seed);
  const ctx = { rng: () => { k++; return r(); }, config: Object.assign({}, cfg),
    ledger: { headers: LH, rows: LROWS.map(x => x.slice()) },
    ss: { getSheetByName: n => n === 'Cultural_Ledger' ? { getLastRow: () => CL.length, getDataRange: () => ({ getValues: () => CL.map(x => x.slice()) }) } : null },
    summary: Object.assign({ cycleId: 120, season: 'Fall', weather: { type: 'clear', impact: 1 }, weatherMood: {}, worldEvents: [],
      cityDynamics: { sentiment: 0, culturalActivity: 1, communityEngagement: 1 }, economicMood: 50, holiday: 'none', holidayPriority: 'none',
      isFirstFriday: false, isCreationDay: false, sportsSeason: 'off-season', sportsWeek: {},
      undockedPilots: { 'POP-90010': true, 'POP-90011': true },
      undockedBoard: { ranking: ['POP-90010', 'POP-90012', 'POP-90011'] } }, over || {}) };
  sb.buildEveningFamous_(ctx);
  return { S: ctx.summary, draws: k, names: ctx.summary.famousPeople, registered, sb, ctx };
}
{
  const SEEDS = [0.13, 0.29, 0.37, 0.41, 0.53, 0.61, 0.71, 0.83, 0.89, 0.97];
  const MAIN = f => /buildEveningFamous\.js$|utilityFunctions\.js$/.test(f) ? readMain(f) : read(f);
  const diff = SEEDS.filter(s => {
    const a = night(s, NEUTRAL), b = night(s, {}, undefined, MAIN);
    // infrastructure.19 (who was seen): a sighting now keeps its entry's citizen id; the baseline tree has no such key,
    // so the night is compared with it taken off and the key is held on its own below.
    return JSON.stringify(a.S.famousSightings.map(noPop)) !== JSON.stringify(b.S.famousSightings) || a.draws !== b.draws;
  });
  check('neutral settings: sightings and rng draw count equal main\'s night, seed for seed (airing pilots present, not added)', diff.length === 0, JSON.stringify(diff));
  // infrastructure.19: the id on the sighting is the id on the entry drawn — a ledger player's POPID, a cultural row's
  // UniverseLinks POPID — and a row with no link carries no key (never looked up by name).
  const POP_OF = { 'Dan Horn': 'POP-90001', 'Synthia Arden': 'POP-90003', 'Muralist Synthia Arden': 'POP-90003', 'Arden Dynasty': 'POP-90003' };
  const seenAll = [].concat.apply([], SEEDS.map(s => night(s, NEUTRAL).S.famousSightings));
  const wrong = seenAll.filter(x => POP_OF[x.name] ? x.pop !== POP_OF[x.name] : ('pop' in x));
  check('a sighting keeps its entry\'s citizen id; an unlinked cultural row has no pop key (' + seenAll.filter(x => x.pop).length + ' of ' + seenAll.length + ' carry one)',
    wrong.length === 0 && seenAll.some(x => x.pop) && seenAll.some(x => !('pop' in x)), JSON.stringify(wrong.slice(0, 3)));
  const pool = night(0.37, NEUTRAL).S.famousDrawLog;
  check('neutral: no pilot in the pool, the draw is not weighted', pool.pilots === 0 && pool.weighted === false, JSON.stringify(pool));
}

// ── 2. fame lookup, tilt, pilots ───────────────────────────────────────────
console.log('2. fame by POPID, the tilt, pilots by standing');
{
  const sb = night(0.5, NEUTRAL).sb;
  const ctx = { ss: { getSheetByName: () => ({ getLastRow: () => CL.length, getDataRange: () => ({ getValues: () => CL }) }) } };
  const idx = sb.nightFameIndex_(ctx);
  check('agy F1: a ledger name that differs from the cultural Name finds the row by POPID (60, not the dynasty 95)',
    sb.nightFameOf_(idx, { name: 'Synthia Arden', pop: 'POP-90003' }) === 60);
  {
    const CL2 = CL.concat([['Synthia Arden', 'Painter', 'artist', 'Active', '', 'Temescal', 12]]);
    const idx2 = sb.nightFameIndex_({ ss: { getSheetByName: () => ({ getLastRow: () => CL2.length, getDataRange: () => ({ getValues: () => CL2 }) }) } });
    check('agy diff F1: an exact-Name row wins over the POPID row, as the registrar\'s sighting resolves (12, not 60)',
      sb.nightFameOf_(idx2, { name: 'Synthia Arden', pop: 'POP-90003' }) === 12);
  }
  check('no POPID: exact name; unknown: 0', sb.nightFameOf_(idx, { name: 'Star High' }) === 100 && sb.nightFameOf_(idx, { name: 'Nobody' }) === 0);
  const one = Object.assign({}, WORLD, { famousCountBase: 1, famousCountMin: 1, famousCountMax: 1, famousCountBoomHood: 0 });
  let hi = 0, lo = 0;
  for (let i = 1; i <= 3000; i++) {
    const n = night(i / 3001, Object.assign({ famousFameTilt: 1, famousPilotWeight: 0, famousCountMode: 'world' }, one)).names[0];
    if (n === 'Star High') hi++; if (n === 'Star Low') lo++;
  }
  check('tilt 1: fame 100 is drawn about twice as often as fame 0 (within 15% over 3,000 nights)', Math.abs(hi / lo - 2) / 2 < 0.15, hi + '/' + lo);
  const m = sb.nightPilotMultipliers_({ undockedBoard: { ranking: ['P1', 'P2', 'P3'] } }, { P1: 1, P2: 1, P3: 1, P9: 1 }, 1);
  check('standing lean 1: leader x2, middle x1.5, last x1, off the board = last', m.P1 === 2 && m.P2 === 1.5 && m.P3 === 1 && m.P9 === 1, JSON.stringify(m));
  const solo = sb.nightPilotMultipliers_({ undockedBoard: { ranking: ['P1'] } }, { P1: 1 }, 1);
  check('agy F2: one pilot on the board → the leader\'s x2, no 0/0', solo.P1 === 2, JSON.stringify(solo));
  const on = night(0.37, Object.assign({ famousFameTilt: 1, famousPilotWeight: 1, famousPilotLeaderLean: 1, famousCountMode: 'ladder' }));
  const ent = sb.nightPilotEntries_({ ledger: { headers: LH, rows: LROWS } }, { 'POP-90010': true, 'POP-90011': true });
  check('airing pilots join (2 of 3 board pilots, the idle one out), as UNDOCKED pilot entries',
    on.S.famousDrawLog.pilots === 2 && ent.map(e => e.name).join() === 'Pilot Leader,Pilot Trailer' && ent.every(e => e.role === 'UNDOCKED pilot'),
    JSON.stringify(on.S.famousDrawLog));
}

// ── 3. the world count; the board ranking ─────────────────────────────────
console.log('3. the world count and the board ranking');
{
  const sb = night(0.5, NEUTRAL).sb;
  let k = 0;
  const rng = () => { k++; return 0.99; };
  const ctx = { config: Object.assign({}, WORLD) };
  const S = { sportsWeek: { "A's": { hotCold: 'hot' }, Oaks: { hotCold: '' } },
    neighborhoodTrajectory: { A: { trajectory: 'growth', momentum: 8 }, B: { trajectory: 'growth', momentum: 7 }, C: { trajectory: 'steady', momentum: 10 } } };
  const c = sb.nightWorldCount_(ctx, S, rng, { holidayPriority: 'none' });
  check('1.5 + one hot club + one booming hood (growth, momentum >= 8 only) = 2.6 → 2 on a high roll',
    c === 2 && S.famousCountInputs.hotClubs === 1 && S.famousCountInputs.boomHoods === 1 && S.famousCountInputs.expected === 2.6 && k === 1, JSON.stringify(S.famousCountInputs));
  k = 0;
  const c2 = sb.nightWorldCount_({ config: Object.assign({}, WORLD, { famousCountBase: 2 }) }, {}, rng, { holidayPriority: 'major', isFirstFriday: true, sportsRung: 'championship', chaos: true, weatherImpact: 1.5 });
  check('everything on: 2 + 1 + 1 + 2 + 0.5 + 0.5 = 7 → clamped to max 5, no draw on a whole number', c2 === 5 && k === 0, c2 + ' draws ' + k);
  const c3 = sb.nightWorldCount_({ config: Object.assign({}, WORLD, { famousCountBase: 0 }) }, {}, () => 0.99, {});
  check('nothing on, base 0: clamped up to min 1', c3 === 1, c3);
  let msg = ''; try { sb.nightWorldCount_({ config: {} }, {}, rng, {}); } catch (e) { msg = e.message; }
  check('a missing key throws by name (ADR-0015)', /famousCountBase/.test(msg), msg);

  // the loader: K off ranks points, credits, POPID; K on adds first-to-reach before POPID — and the leader is ranking[0]
  const feed = (rows, kFrom) => {
    const sbL = box(['phase02-world-state/loadEventContentLedger.js']);
    const H = ['TargetCycle', 'POPID', 'Holder', 'PointsDelta', 'CreditsDelta'];
    const ctx2 = { config: { undockedGamePointsFrom: kFrom }, summary: { cycle: 120 },
      ss: { getSheetByName: n => n === 'Undocked_Feed' ? { getDataRange: () => ({ getValues: () => [H].concat(rows) }) } : null } };
    sbL.loadUndockedFeed_(ctx2);
    return ctx2.summary.undockedBoard;
  };
  const rows = [[118, 'POP-00002', 'B', 10, 0], [118, 'POP-00001', 'A', 5, 0], [119, 'POP-00001', 'A', 5, 0], [119, 'POP-00003', 'C', 20, 0]];
  const off = feed(rows, 0), on = feed(rows, 100);
  check('K off: 20, then the 10/10 tie by POPID (A before B); leader = ranking[0]',
    off.ranking.join() === 'POP-00003,POP-00001,POP-00002' && off.leaderPopId === off.ranking[0], off.ranking.join() + ' / ' + off.leaderPopId);
  const onK = feed(rows, 118);
  check('K on: the tie goes to the first to reach the score (B rose at row 1, A at row 3); leader = ranking[0]',
    onK.ranking.join() === 'POP-00003,POP-00002,POP-00001' && onK.leaderPopId === onK.ranking[0], onK.ranking.join() + ' / ' + onK.leaderPopId);
  void on;
}

// ── 4. the scandal roll ────────────────────────────────────────────────────
console.log('4. the scandal roll');
const SCANDAL = { scandalBaseChance: 1, scandalWeightLapse: 1, scandalWeightSetback: 3, scandalWeightBadPress: 3,
  scandalIntegrityLow: 3, scandalIntegrityHigh: 0.3, scandalOutaboutLow: 0.75, scandalOutaboutHigh: 1.5,
  scandalComposureBand: 'M', scandalFameHit: -2, scandalHookSeverity: 5,
  scandalExemptPops: 'POP-00001,POP-00003,POP-00018,POP-00019,POP-00021' };
function scandalWorld(cfg, facts, rows, ecl, posBy) {
  const fame = [];
  const sb = box(['utilities/utilityFunctions.js', 'utilities/writeIntents.js', 'utilities/citizenDialMap.js',
    'phase05-citizens/runCivicRoleEngine.js', 'phase07-evening-media/citizenScandal.js'], null,
    { inWorldStamp_: () => 'Y3C16', simYearOf_: () => 2042, culturalFameAddScandal_: (c, p, d) => { fame.push(p + ':' + d); return p === 'POP-80001'; },
      getCitizenDialBands_: (c, p) => posBy && posBy[p] ? { pos: posBy[p] } : null });
  let k = 0;
  const ctx = { rng: () => { k++; return 0.5; }, now: 'NOW', config: Object.assign({}, SCANDAL, cfg),
    ledger: { headers: ['POPID', 'First', 'Last', 'Status', 'LifeHistory', 'DialState', 'Neighborhood', 'BirthYear'], rows },
    summary: { cycleId: 120, scandalFacts: facts || {}, contentLedger: { lines: ecl || {} } } };
  sb.initializePersistContext_(ctx);
  const out = sb.rollCitizenScandals_(ctx);
  return { out, ctx, S: ctx.summary, fame, draws: k, sb };
}
{
  const R = (pop, status, life, by) => [pop, 'First' + pop.slice(-2), 'Last', status, life || '', '{}', 'Temescal', by || 1990];
  const off = scandalWorld({ scandalBaseChance: 0 }, { 'POP-80001': [{ kind: 'setback', text: 'x' }] }, [R('POP-80001', 'Active')]);
  check('base 0: no roll, no rng draw, nothing written', off.out.length === 0 && off.draws === 0 && off.ctx.persist.updates.length === 0);

  const rows = [
    R('POP-80002', 'Active', 'Y3C15 — [Personal-Integrity-Down-S|source:x] left the tool in the drawer'),       // last Cycle's lapse: not eligible
    R('POP-80003', 'Active', 'Y3C16 — [Setback] lost package on the porch'),                                     // a mail victim: no fact
    R('POP-00001', 'Active', 'Y3C16 — [Personal-Integrity-Down-S] kept the change'),                              // a pillar: exempt
    R('POP-80004', 'Deceased', ''),                                                                               // not living
    R('POP-80001', 'Active', 'Y3C16 — [Personal-Integrity-Down-S|source:x] kept quiet when the wrong person was blamed'),
    R('POP-80005', 'Active', ''),
    R('POP-80006', 'Active', 'Y3C16 — [Daily-Integrity-Down-M] said the meeting ran late'),
    R('POP-80007', 'Active', 'Y3C16 — [Personal-Integrity-Down-S] kept the change', 2025),                     // 17: a minor
    R('POP-80008', 'Retired', 'Y3C16 — [Personal-Integrity-Down-S] kept the change', 1960)];                    // retired: eligible
  const facts = { 'POP-00001': [{ kind: 'setback', text: 'ticket' }], 'POP-80004': [{ kind: 'badpress', text: 'piece' }],
    'POP-80005': [{ kind: 'lapse', text: 'slip' }, { kind: 'badpress', text: 'the Tribune named them' }] };
  const w = scandalWorld({}, facts, rows, { 'scandal.badpress.down': [{ text: 'kept the paper face-down and still knew which paragraph it was', weight: 1 }] });
  const pops = w.out.map(x => x.pop + ':' + x.fact).join();
  check('eligible: this Cycle\'s lapse line, recorded facts; not last Cycle, not a mail victim, not a pillar, not deceased, not a minor (builder: "Adults only (18+)"); a retiree is; no weekly cap ("Drop the cap")',
    pops === 'POP-80001:lapse,POP-80005:badpress,POP-80006:lapse,POP-80008:lapse', pops);
  const lines = w.ctx.ledger.rows.map(r => r[4]);
  check('the line: the cell gains "[Scandal-Composure-Down-M]" with the fallback lapse line',
    /Y3C16 — \[Scandal-Composure-Down-M\] found out one person already knew, and had not heard it from them$/.test(lines[4]), lines[4]);
  check('the heavier fact carries the roll (bad press over a lapse), its line from the scandal.badpress.down pool',
    /\[Scandal-Composure-Down-M\] kept the paper face-down and still knew which paragraph it was$/.test(lines[5]), lines[5]);
  check('nobody else gets a line', [0, 1, 2, 3, 7].every(i => !/Scandal/.test(lines[i])));
  const appends = w.ctx.persist.updates.filter(u => u.kind === 'append' && u.tab === 'LifeHistory_Log');
  check('one LifeHistory_Log row per hit, tag and text as the cell', appends.length === 4 && appends[0].values[0][3] === 'Scandal-Composure-Down-M' && appends[1].values[0][1] === 'POP-80005',
    JSON.stringify(appends.map(a => a.values[0])));
  const hooks = w.S.storyHooks || [];
  check('one CITIZEN_SCANDAL lead per hit, carrying the sentence and the fact (grok §4)', hooks.length === 4 && hooks.every(h => h.hookType === 'CITIZEN_SCANDAL' && h.line && h.fact) &&
    hooks[1].fact === 'the Tribune named them', JSON.stringify(hooks));
  check('the fame term goes to each hit, -2', w.fame.join() === 'POP-80001:-2,POP-80005:-2,POP-80006:-2,POP-80008:-2', w.fame.join());
  check('composure fold: the tag reads composure -2 in the dial map', JSON.stringify(w.sb.nudgesForEvent_('Scandal-Composure-Down-M', 1, '')) === '{"composure":-2}',
    JSON.stringify(w.sb.nudgesForEvent_('Scandal-Composure-Down-M', 1, '')));
  check('dial multiplier: -2 → x3, 0 → x1, +2 → x0.3, -1 → x2', w.sb.scandalDialMult_(-2, 3, 0.3) === 3 && w.sb.scandalDialMult_(0, 3, 0.3) === 1 &&
    Math.abs(w.sb.scandalDialMult_(2, 3, 0.3) - 0.3) < 1e-9 && w.sb.scandalDialMult_(-1, 3, 0.3) === 2);
  // the chance: base x weight x dials; a roll of 0.5 against 0.01 x 3 x 3 = 0.09 misses, against 1 hits
  const miss = scandalWorld({ scandalBaseChance: 0.01 }, { 'POP-80001': [{ kind: 'setback', text: 't' }] }, [R('POP-80001', 'Active')], {}, { 'POP-80001': { integrity: -2, outabout: 0 } });
  check('chance = 0.01 x 3 (setback) x 3 (integrity -2) = 0.09: a 0.5 roll misses; one draw', miss.out.length === 0 && miss.draws === 1 && miss.S.citizenScandalRoll.rolled === 1);
  let msg = ''; try { scandalWorld({ scandalExemptPops: 'Vinnie' }, {}, [R('POP-80001', 'Active')]); } catch (e) { msg = e.message; }
  check('a malformed exempt list throws by name', /scandalExemptPops/.test(msg), msg);
  const note = box(['phase07-evening-media/citizenScandal.js']);
  const S = {};
  note.noteScandalFact_(S, ' pop-1 ', 'setback', 'ticket'); note.noteScandalFact_(S, 'POP-1', 'nonsense', 'x'); note.noteScandalFact_(S, '', 'lapse', 'x');
  check('noteScandalFact_: upper-cased POPID, known kinds only, blank POPID ignored', JSON.stringify(S.scandalFacts) === '{"POP-1":[{"kind":"setback","text":"ticket"}]}', JSON.stringify(S));
}

// ── 5. the accumulator's scandal term; the derived helpers ────────────────
console.log('5. the fame accumulator and the derived cells');
{
  const CH = ['Timestamp', 'CUL-ID', 'Name', 'RoleType', 'FameCategory', 'CulturalDomain', 'Status', 'UniverseLinks',
    'FirstSeenCycle', 'LastSeenCycle', 'MediaCount', 'FameScore', 'TrendTrajectory', 'FirstRefSource', 'MediaSpread', 'CityTier'];
  const data = [CH, ['t', 'CUL-1', 'Row One', 'artist', 'artist', 'Arts', 'Active', 'POP-70001', 100, 110, 3, 30, 'stable', '', 1, 'Regional']];
  const sb = box(['utilities/writeIntents.js', 'phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js',
    'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js']);
  const ctx = { config: {}, summary: { paperFameByPop: { 'POP-70002': 5 } },
    ss: { getSheetByName: () => ({ getDataRange: () => ({ getValues: () => data.map(r => r.slice()) }) }) } };
  sb.initializePersistContext_(ctx);
  const acc = sb.culturalFameAccum_(ctx);
  const pending = { pop: 'POP-70002', sightings: 1, intent: { values: [new Array(16).fill('')] } };
  acc.pending.push(pending);
  check('a target row takes the scandal term', sb.culturalFameAddScandal_(ctx, 'pop-70001', -2) === true);
  check('agy F5: a row being created this Cycle takes it too', sb.culturalFameAddScandal_(ctx, 'POP-70002', -2) === true && pending.scandal === -2);
  check('no row: nothing minted, false', sb.culturalFameAddScandal_(ctx, 'POP-79999', -2) === false && acc.pending.length === 1);
  sb.flushCulturalFame_(ctx);
  const fs1 = ctx.persist.updates.filter(u => u.kind === 'cell' && u.address.col === 12);
  check('the flush writes 30 - 2 = 28, the note names the scandal', fs1.length === 1 && fs1[0].values[0][0] === 28 && /scandal -2/.test(fs1[0].reason), JSON.stringify(fs1));
  check('the pending row finalises at paper 5 + sighting 1 - 2 = 4', pending.intent.values[0][11] === 4, pending.intent.values[0][11]);
  // engine.392 (G-EC58): the row moved by the scandal with no sighting gets trend and tier from the final score, no spread
  const dcells = col => ctx.persist.updates.filter(u => u.kind === 'cell' && u.address.row === 2 && u.address.col === col).map(u => u.values[0][0]);
  const e2 = acc.rows[2];
  check('engine.392: an unsighted scandal move 30 -> 28 writes TrendTrajectory cooling and CityTier Regional -> Local, no MediaSpread, no FirstRefSource',
    JSON.stringify(dcells(13)) === '["cooling"]' && JSON.stringify(dcells(16)) === '["Local"]' && !dcells(15).length && !dcells(14).length &&
    e2.derived && e2.derived.final === 28 && e2.derived.spread === 1 && ctx.summary.culturalFameFlush.derivedUnsighted === 1,
    JSON.stringify({ t: dcells(13), tier: dcells(16), sp: dcells(15), fr: dcells(14), d: e2.derived, f: ctx.summary.culturalFameFlush }));
  check('trend: +1 stable, +5 rising, -6 falling', sb.trendTrajectoryFor_(40, 41, 3, 1) === 'stable' && sb.trendTrajectoryFor_(40, 45, 3, 1) === 'rising' && sb.trendTrajectoryFor_(40, 34, 3, 1) === 'falling');
  check('spread: an engine sighting adds nothing, a named source adds 1', sb.mediaSpreadAfter_(3, 'SystemEngine') === 3 && sb.mediaSpreadAfter_(3, 'Carmen Delaine') === 4 && sb.mediaSpreadAfter_('', '') === 0);
  check('tier: 100 fame alone = 12 points = Regional (the dead 120/200 bands are gone); 10 spread + 50 count + viral = Iconic',
    sb.cityTierFor_(100, 0, 1, 'stable') === 'Regional' && sb.cityTierFor_(100, 50, 10, 'viral') === 'Iconic');
  check('the helper files write no sheet', !/setValue|getRange/.test(read('phase07-evening-media/updateMediaSpread.js') + read('phase07-evening-media/updateTrendTrajectory.js') + read('phase03-population/updateCityTier.js')));
}

// ── 5b. engine.392 (agy F1, F2): a big unsighted move reads its own MediaCount; the media log carries the flushed pair ──
console.log('5b. engine.392 — unsighted moves through the flush and the media log');
{
  const CH = ['Timestamp', 'CUL-ID', 'Name', 'RoleType', 'FameCategory', 'CulturalDomain', 'Status', 'UniverseLinks',
    'FirstSeenCycle', 'LastSeenCycle', 'MediaCount', 'FameScore', 'TrendTrajectory', 'FirstRefSource', 'MediaSpread', 'CityTier'];
  const data = [CH,
    ['t', 'CUL-3', 'Row Three', 'musician', 'musician', 'Arts', 'Active', 'POP-70003', 90, 104, 25, 16, 'viral', '', 12, 'Iconic'],     // r2: Marin Tao's shape
    ['t', 'CUL-4', 'Row Four', 'artist', 'artist', 'Arts', 'Active', 'POP-70004', 90, 110, 3, 30, 'rising', '', 2, 'Regional']];     // r3: unmoved
  const sb = box(['utilities/writeIntents.js', 'phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js',
    'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js', 'phase10-persistence/recordMediaLedger.js'], null, { inWorldStamp_: () => 'Y3C16', requireTab_: REQUIRE_TAB });
  const ctx = { config: { cycleCount: 120 }, summary: { mediaIntake: { names: ['Row Three', 'Row Four'], journalist: 'Desk' } },
    ledger: { headers: ['POPID', 'First', 'Last'], rows: [['POP-70003', 'Row', 'Three'], ['POP-70004', 'Row', 'Four']] },
    ss: { getSheetByName: n => n === 'Media_Ledger' ? {} : n === 'Cultural_Ledger' ? { getDataRange: () => ({ getValues: () => data.map(r => r.slice()) }) } : null } };
  sb.initializePersistContext_(ctx);
  sb.culturalFameAccum_(ctx);
  sb.culturalFameAddScandal_(ctx, 'POP-70003', -2);
  sb.flushCulturalFame_(ctx);
  const cells = col => ctx.persist.updates.filter(u => u.kind === 'cell' && u.tab === 'Cultural_Ledger' && u.address.row === 2 && u.address.col === col).map(u => u.values[0][0]);
  check('agy F1: an unsighted 16 -> 14 on MediaCount 25 / spread 12 reads its own count — established / Global (a dropped count would give cooling / Regional)',
    JSON.stringify(cells(13)) === '["established"]' && JSON.stringify(cells(16)) === '["Global"]' && !cells(15).length,
    JSON.stringify({ t: cells(13), tier: cells(16), sp: cells(15) }));
  check('agy F1: the unmoved row gets no cell', !ctx.persist.updates.some(u => u.kind === 'cell' && u.tab === 'Cultural_Ledger' && u.address.row === 3));
  sb.recordMediaLedger_(ctx);
  const mrows = []; ctx.persist.updates.filter(u => u.tab === 'Media_Ledger').forEach(u => (u.values || []).forEach(v => mrows.push(v)));
  const mr = n => mrows.find(r => r[3] === n);
  check('agy F2: the media log carries the moved row\'s flushed 14 / established / 12 / Global and the unmoved row\'s sheet 30 / rising / 2 / Regional',
    mr('Row Three') && mr('Row Three')[6] === 14 && mr('Row Three')[7] === 'established' && mr('Row Three')[8] === 12 && mr('Row Three')[9] === 'Global' &&
    mr('Row Four') && mr('Row Four')[6] === 30 && mr('Row Four')[7] === 'rising' && mr('Row Four')[9] === 'Regional',
    JSON.stringify(mrows.map(r => r.slice(3, 10))));
}

// ── 6. media ledger, config, wiring ───────────────────────────────────────
console.log('6. media ledger, config seeds, wiring');
{
  const CH = ['Name', 'FameCategory', 'CulturalDomain', 'FameScore', 'TrendTrajectory', 'MediaSpread', 'CityTier', 'Neighborhood', 'UniverseLinks', 'RoleType'];
  const cul = [CH, ['Muralist Synthia Arden', 'artist', 'Arts', 40, 'stable', 1, 'Local', 'Temescal', 'POP-90003', 'Muralist']];
  const sb = box(['utilities/writeIntents.js', 'phase07-evening-media/culturalLedger.js', 'phase10-persistence/recordMediaLedger.js'],
    null, { inWorldStamp_: () => 'Y3C16', requireTab_: REQUIRE_TAB });
  const ctx = { config: { cycleCount: 120 }, summary: { mediaIntake: { names: ['Synthia Arden'], journalist: 'Desk' } },
    ledger: { headers: ['POPID', 'First', 'Last'], rows: [['POP-90003', 'Synthia', 'Arden']] },
    ss: { getSheetByName: n => n === 'Media_Ledger' ? {} : n === 'Cultural_Ledger' ? { getDataRange: () => ({ getValues: () => cul }) } : null },
    _culturalFame: { rows: { 2: { base: 40, paper: 5, decay: 0, sightings: 1, scandal: 0, floor: false, derived: { trend: 'rising', spread: 1, tier: 'Regional' } } } } };
  sb.initializePersistContext_(ctx);
  sb.recordMediaLedger_(ctx);
  const ap = ctx.persist.updates.find(u => u.tab === 'Media_Ledger');
  const row = ap && ap.values && ap.values[0];
  check('agy F4 + grok §3: the media log finds the row by POPID and carries the flushed 46 / rising / Regional',
    row && row[3] === 'Synthia Arden' && row[6] === 46 && row[7] === 'rising' && row[9] === 'Regional', JSON.stringify(row && row.slice(0, 11)));
  cul.push(['Synthia Arden', 'artist', 'Arts', 9, 'stable', 1, 'Local', 'Temescal', '', 'Painter']);
  ctx.persist = null; sb.initializePersistContext_(ctx); ctx._nameCache = null;
  sb.recordMediaLedger_(ctx);
  const row2 = (ctx.persist.updates.find(u => u.tab === 'Media_Ledger') || {}).values[0];
  check('agy diff F1: with an exact-Name row present, the media log takes it, as the registrar does (9)', row2 && row2[6] === 9, JSON.stringify(row2 && row2.slice(0, 8)));

  const CON = new Function(read('phase01-config/engine94SheetContract.js') + '\nreturn { ENGINE391_CONFIG_SEEDS, inspectEngine94Config_ };')();
  const plan = CON.inspectEngine94Config_([['Key', 'Value', 'Description']], CON.ENGINE391_CONFIG_SEEDS);
  const seeded = {}; plan.additions.forEach(a => { seeded[a[0]] = a[1]; });
  check('26 keys seed on an empty World_Config, at the approved defaults (no weekly cap)', plan.additions.length === 26 && !('scandalMaxPerCycle' in seeded) && seeded.scandalBaseChance === 0.01 &&
    seeded.famousFameTilt === 1 && seeded.famousCountMode === 'world' && seeded.scandalExemptPops === 'POP-00001,POP-00003,POP-00018,POP-00019,POP-00021', plan.additions.length);
  let mm = ''; try { CON.inspectEngine94Config_([['Key', 'Value', 'Description'], ['famousCountMin', 4, ''], ['famousCountMax', 2, '']], CON.ENGINE391_CONFIG_SEEDS); } catch (e) { mm = e.message; }
  check('agy diff F4: famousCountMin above famousCountMax stops the fire by name', /famousCountMin exceeds famousCountMax/.test(mm), mm);
  let bad = ''; try { CON.inspectEngine94Config_([['Key', 'Value', 'Description'], ['scandalComposureBand', 'X', '']], CON.ENGINE391_CONFIG_SEEDS); } catch (e) { bad = e.message; }
  check('a band that is not S/M/L stops the fire by name', /scandalComposureBand/.test(bad), bad);

  const eng = read('phase01-config/godWorldEngine2.js');
  check('Phase7-Scandal at both entry points; the config self-arms', (eng.match(/safePhaseCall_\(ctx, 'Phase7-Scandal', function\(\) \{ rollCitizenScandals_\(ctx\); \}\);/g) || []).length === 2 &&
    /ensureEngine391Config_\(ss\);/.test(eng));
  check('the generator skips scandal.* pools; source:scandal is whitelisted',
    /clk\.indexOf\('scandal\.'\) === 0\) continue;/.test(read('phase05-citizens/generateCitizensEvents.js')) &&
    /'source:scandal': 1/.test(read('phase02-world-state/loadEventContentLedger.js')));
  const writers = ['phase04-events/chaosCarsEngine.js', 'phase05-citizens/casinoLedgerEngine.js', 'phase05-citizens/judicialLifecycle.js',
    'phase05-citizens/runConductEngine.js', 'phase05-citizens/processAdvancementIntake.js'].filter(f => /noteScandalFact_\(/.test(read(f)));
  check('the five fact writers record their facts', writers.length === 5, writers.join());
}

// ── infrastructure.19 (who was seen): the id on a pilot's and a legend's sighting (agy 12-13 #6) ─────────────────
console.log('who was seen: a pilot and an A\'s legend keep their id on the sighting');
{
  const PILOT = { 'Pilot Leader': 'POP-90010', 'Pilot Trailer': 'POP-90011' };
  const SEEDS2 = []; for (let i = 1; i <= 60; i++) SEEDS2.push(i / 61);
  const pil = [].concat.apply([], SEEDS2.map(s => night(s, { famousFameTilt: 0, famousPilotWeight: 5, famousPilotLeaderLean: 1, famousCountMode: 'ladder' }).S.famousSightings))
    .filter(x => x.role === 'UNDOCKED pilot');
  check('an airing pilot who is seen carries their ledger id (' + pil.length + ' pilot sightings)',
    pil.length > 0 && pil.every(x => PILOT[x.name] && x.pop === PILOT[x.name]), JSON.stringify(pil.filter(x => x.pop !== PILOT[x.name]).slice(0, 2)));
  // a legend by the ledger's word (engine.296): MLB origin, RoleType naming it; in the pool on a championship week (the week's band: top)
  LROWS.push(['POP-90020', 'Darrin', 'Olden', 1, 'ENGINE', 'Retired', 'MLB', 'Downtown', '', "Left Fielder, Oakland A's Legend"]);
  try {
    const leg = [].concat.apply([], SEEDS2.map(s => night(s, NEUTRAL, { sportsSeason: 'championship', sportsCity: { band: 'top' } }).S.famousSightings)).filter(x => x.name === 'Darrin Olden');
    check('an A\'s legend who is seen carries their ledger id (' + leg.length + ' legend sightings)',
      leg.length > 0 && leg.every(x => x.pop === 'POP-90020' && x.role === "A's legend"), JSON.stringify(leg.slice(0, 2)));
  } finally { LROWS.pop(); }
  check('the ledger fixture is as it was', LROWS.length === 5);
}

// ── G-EC66: the night's legends pool asks for a living legend (active or retired) ────────────────────────────────
// The file's own rule (culturalSightingBuckets_): a citizen is out on the town only while living on the ledger, active
// or retired. A legend by the ledger's word (engine.296) in any other Status is never seen. ClockMode ENGINE keeps an
// Active legend out of the players' pool, so each case reads the legends pool alone. Championship week (band top).
console.log('G-EC66: a legend is seen only while active or retired');
{
  const SEEDS3 = []; for (let i = 1; i <= 60; i++) SEEDS3.push(i / 61);
  const CHAMP = { sportsSeason: 'championship', sportsCity: { band: 'top' } };
  const legendSeen = (status, role, src) => {
    LROWS.push(['POP-90030', 'Rollo', 'Vance', 1, 'ENGINE', status, 'MLB', 'Downtown', '', role]);
    try {
      return [].concat.apply([], SEEDS3.map(s => night(s, NEUTRAL, CHAMP, src).S.famousSightings)).filter(x => x.name === 'Rollo Vance');
    } finally { LROWS.pop(); }
  };
  const LEG = "Left Fielder, Oakland A's Legend";
  // Every non-living value the engine writes on Simulation_Ledger, the trade Status ('Traded', archive reason
  // 'traded-away'), the intake mint's 'Family', blank, and odd case.
  ['deceased', 'Deceased', 'DECEASED', 'Traded', 'traded', 'traded-away', 'hospitalized', 'critical', 'serious-condition',
    'injured', 'recovering', 'detained', 'inactive', 'pending', 'Family', ''].forEach(st => {
    const seen = legendSeen(st, LEG);
    check('a legend by role with Status "' + st + '" is never seen (' + seen.length + ' sightings over ' + SEEDS3.length + ' championship nights)', seen.length === 0);
  });
  ['Active', 'active', 'ACTIVE', ' Active ', 'Retired', 'retired', 'RETIRED'].forEach(st => {
    const seen = legendSeen(st, LEG);
    check('a legend by role with Status "' + st + '" is still seen, as an A\'s legend (' + seen.length + ' sightings)',
      seen.length > 0 && seen.every(x => x.role === "A's legend" && x.pop === 'POP-90030'));
  });
  const ret = legendSeen('Retired', 'Pitcher');
  check('a retired MLB citizen with no "legend" in RoleType is still seen (' + ret.length + ' sightings)', ret.length > 0 && ret.every(x => x.role === "A's legend"));
  const act = legendSeen('Active', 'Pitcher');
  check('an active MLB citizen with no "legend" in RoleType is no legend (0 sightings)', act.length === 0, act.length);
  // Draw identity: with only living legends on the ledger, the championship night equals the pre-fix tree, seed for seed.
  const PRE = 'f672681bb';
  const preSrc = f => /buildEveningFamous\.js$/.test(f) ? cp.execSync('git show ' + PRE + ':' + f, { cwd: ROOT, maxBuffer: 1 << 26 }).toString() : read(f);
  LROWS.push(['POP-90031', 'Ned', 'Ober', 1, 'ENGINE', 'Retired', 'MLB', 'Downtown', '', 'Pitcher'],
    ['POP-90032', 'Ari', 'Lund', 1, 'ENGINE', 'Active', 'MLB', 'Downtown', '', LEG],
    ['POP-90033', 'Cass', 'Pell', 1, 'GAME', 'Active', 'MLB', 'Downtown', '', LEG]);
  try {
    const drift = SEEDS3.filter(s => {
      const a = night(s, NEUTRAL, CHAMP), b = night(s, NEUTRAL, CHAMP, preSrc);
      return JSON.stringify(a.S.famousSightings) !== JSON.stringify(b.S.famousSightings) || a.draws !== b.draws;
    });
    const legs = [].concat.apply([], SEEDS3.map(s => night(s, NEUTRAL, CHAMP).S.famousSightings)).filter(x => x.role === "A's legend").length;
    check('living legends only: a championship night\'s sightings and rng draw count equal ' + PRE + '\'s, seed for seed (' + legs + ' legend sightings)',
      drift.length === 0 && legs > 0, JSON.stringify(drift));
  } finally { LROWS.splice(5); }
  check('the ledger fixture is as it was (G-EC66)', LROWS.length === 5);
}

// ── engine.68 pool: a retired player at the fame bar is still seen (owner ruling 2026-12-13) ───────────────────────
// A retired citizen whose fame row's category is athlete / sports-figure stays in the everyday pool while the fame
// holds; every other category stays active-only. The fame rows come through the harness's culturalStatusByPop_ stub.
console.log('engine.68 pool: a retired player at the fame bar is still seen');
{
  const SEEDS4 = []; for (let i = 1; i <= 60; i++) SEEDS4.push(i / 61);
  const OFF = {};
  const CHAMP = { sportsSeason: 'championship', sportsCity: { band: 'top' } };
  const seenOf = (rows, fame, over, src, nm) => {
    LROWS.push.apply(LROWS, rows); FAME_EXTRA = fame;
    try {
      return [].concat.apply([], SEEDS4.map(s => night(s, NEUTRAL, over, src).S.famousSightings)).filter(x => x.name === nm);
    } finally { LROWS.splice(5); FAME_EXTRA = {}; }
  };
  const row = st => ['POP-90040', 'Hal', 'Brandt', 3, 'ENGINE', st, '', 'Uptown', '', 'Shortstop'];
  const at = cat => ({ 'POP-90040': { fameScore: 40, category: cat } });
  ['athlete', 'sports-figure', ' Athlete ', 'SPORTS-FIGURE'].forEach(cat => {
    const seen = seenOf([row('Retired')], at(cat), OFF, undefined, 'Hal Brandt');
    check('a retired citizen with a "' + cat + '" fame row at the bar is seen on an ordinary week, with his id (' + seen.length + ' sightings)',
      seen.length > 0 && seen.every(x => x.pop === 'POP-90040'));
  });
  // agy review 2026-12-13 #4: the Status cell as it can be spelled, and a sports-figure on a championship week.
  ['retired', 'RETIRED', ' Retired '].forEach(st => {
    const seen = seenOf([row(st)], at('athlete'), OFF, undefined, 'Hal Brandt');
    check('an athlete at the bar with Status "' + st + '" is seen, with his id (' + seen.length + ' sightings)',
      seen.length > 0 && seen.every(x => x.pop === 'POP-90040'));
  });
  const champFig = seenOf([row('Retired')], at('sports-figure'), CHAMP, undefined, 'Hal Brandt');
  check('a retired sports-figure at the bar is seen on a championship week, with his id (' + champFig.length + ' sightings)',
    champFig.length > 0 && champFig.every(x => x.pop === 'POP-90040'));
  ['artist', 'journalist', 'musician', 'local figure', ''].forEach(cat => {
    const seen = seenOf([row('Retired')], at(cat), OFF, undefined, 'Hal Brandt');
    check('a retired citizen with a "' + cat + '" fame row is not added by this path (' + seen.length + ' sightings)', seen.length === 0);
  });
  const below = seenOf([row('Retired')], {}, OFF, undefined, 'Hal Brandt');
  check('a retired athlete below the bar (not in the fame map) is not seen on an ordinary week', below.length === 0, below.length);
  ['deceased', 'Traded', 'hospitalized', 'detained', '', 'inactive', 'pending', 'recovering', 'injured', 'critical', 'serious-condition'].forEach(st => {
    const seen = seenOf([row(st)], at('athlete'), OFF, undefined, 'Hal Brandt');
    check('an athlete at the bar with Status "' + st + '" is not seen (' + seen.length + ' sightings)', seen.length === 0);
  });
  const act = seenOf([row('Active')], at('athlete'), OFF, undefined, 'Hal Brandt');
  check('an active athlete at the bar is still seen (' + act.length + ' sightings)', act.length > 0 && act.every(x => x.pop === 'POP-90040'));
  // No retired athlete at the bar: the night equals 355d76301's, seed for seed, ordinary and championship week.
  const PRE = '355d76301';
  const preSrc = f => /buildEveningFamous\.js$/.test(f) ? cp.execSync('git show ' + PRE + ':' + f, { cwd: ROOT, maxBuffer: 1 << 26 }).toString() : read(f);
  const FIX = [['POP-90041', 'Ivo', 'Krane', 2, 'ENGINE', 'Active', '', 'Uptown', '', 'Forward'],
    ['POP-90042', 'Lena', 'Moss', 3, 'ENGINE', 'Retired', '', 'Uptown', '', 'Painter'],
    ['POP-90043', 'Otto', 'Reyes', 3, 'ENGINE', 'Retired', 'MLB', 'Uptown', '', 'Catcher'],
    ['POP-90044', 'Pia', 'Sato', 3, 'ENGINE', 'deceased', '', 'Uptown', '', 'Sprinter']];
  const FFAME = { 'POP-90041': { fameScore: 50, category: 'athlete' }, 'POP-90042': { fameScore: 50, category: 'artist' },
    'POP-90044': { fameScore: 50, category: 'athlete' } };   // POP-90043 retired MLB, below the bar (a legend on big weeks only)
  [['ordinary', OFF], ['championship', CHAMP]].forEach(([label, over]) => {
    LROWS.push.apply(LROWS, FIX); FAME_EXTRA = FFAME;
    try {
      const drift = SEEDS4.filter(s => {
        const a = night(s, NEUTRAL, over), b = night(s, NEUTRAL, over, preSrc);
        return JSON.stringify(a.S.famousSightings) !== JSON.stringify(b.S.famousSightings) || a.draws !== b.draws;
      });
      check('no retired athlete at the bar: a ' + label + ' week\'s sightings and rng draw count equal ' + PRE + '\'s, seed for seed', drift.length === 0, JSON.stringify(drift));
    } finally { LROWS.splice(5); FAME_EXTRA = {}; }
  });
  // A retired MLB player at the bar is also an A's legend: on a championship week the name de-dup keeps the first
  // entry, the fame-pool one (athletePool is concatenated before SPORTS_LEGENDS), so the sighting carries his fame
  // category and the night equals his night as an active famous citizen (who is no legend), seed for seed.
  const mlb = st => ['POP-90045', 'Rex', 'Ulman', 3, 'ENGINE', st, 'MLB', 'Uptown', '', 'Pitcher'];
  const F45 = { 'POP-90045': { fameScore: 40, category: 'athlete' } };
  const pair = SEEDS4.map(s => {
    LROWS.push(mlb('Retired')); FAME_EXTRA = F45;
    let r; try { r = night(s, NEUTRAL, CHAMP); } finally { LROWS.splice(5); }
    LROWS.push(mlb('Active'));
    let a; try { a = night(s, NEUTRAL, CHAMP); } finally { LROWS.splice(5); FAME_EXTRA = {}; }
    return { s, r, a };
  });
  const rex = [].concat.apply([], pair.map(p => p.r.S.famousSightings)).filter(x => x.name === 'Rex Ulman');
  const pdrift = pair.filter(p => JSON.stringify(p.r.S.famousSightings) !== JSON.stringify(p.a.S.famousSightings) || p.r.draws !== p.a.draws).map(p => p.s);
  check('a retired MLB player at the bar on a championship week: seen as "athlete", not "A\'s legend" (' + rex.length + ' sightings), the night equal to his night as an active famous citizen',
    rex.length > 0 && rex.every(x => x.role === 'athlete' && x.pop === 'POP-90045') && pdrift.length === 0, JSON.stringify(pdrift));
  check('the ledger fixture and the fame stub are as they were (engine.68 pool)', LROWS.length === 5 && Object.keys(FAME_EXTRA).length === 0);
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
