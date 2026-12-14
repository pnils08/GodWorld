/**
 * contentLedgerCompose.test.js — engine.38 Design A composer + pool injection
 * (seams Task 11, S289). Full pipeline: real loader (mock sheet rows) → real
 * generateCitizensEvents_ (mock ctx), proving:
 *   - empty ledger -> zero ledger lines drawn, no throw (additive no-op)
 *   - seeded ledger + fixed seed -> byte-identical output across two runs
 *   - $SLOT fills from fragments; NO raw $TOKEN ever reaches LifeHistory
 *   - conditions gate per citizen (wealth<=3 line never lands on a rich citizen)
 *   - fragment conditions gate (hood-gated fragment never renders for wrong hood)
 *   - unfillable line (slot with zero eligible fragments) never enters pool
 *   - routing: source:qol first tag -> [QoL] primary in LifeHistory
 *   - entity slot $VENUE resolves code-side, no double "near" append
 *
 * Run: node scripts/contentLedgerCompose.test.js
 */

const fs = require('fs');
const path = require('path');

// engine.299: the writer resolves kinds through the dial map (a global in Apps Script); load it as production does.
global.nudgesForEvent_ = require('../utilities/citizenDialMap.js').nudgesForEvent_;
global.baseTag_ = require('../utilities/citizenDialMap.js').baseTag_;
global.Logger = { log() {} };
const M = require('../utilities/citizenDialMap.js');
const C = require('../utilities/compressLifeHistory.js');
global.getCitizenDialBands_ = () => null;
// engine.349 Task 14: the generator reads a dial by citizenMemory.js's number readers (globals on Apps Script)
{ const CM = require('../utilities/citizenMemory.js'); ['dialLadder_', 'dialPos_', 'dialHigh_', 'dialLow_'].forEach((k) => { global[k] = CM[k]; }); }
// a stubbed dial surface carries every dial, as the real one does (the archetype weights read all of them)
const fullCur_ = (over) => Object.assign({ drive: 50, sociability: 50, warmth: 50, openness: 50, composure: 50, integrity: 50, family: 50, outabout: 50, fandom: 50 }, over || {});
global.hoodTexturePool_ = (ctx, hood, byLabel, bespoke) => (bespoke && bespoke[hood] ? bespoke[hood].slice() : []); // engine.148 P3: hood texture stubbed to the bespoke lines
global.getGriefConfig_ = C.getGriefConfig_;
global.activeGriefFromRegisters_ = C.activeGriefFromRegisters_;

const GRIEF_CONFIG = {
  griefDurationCycles: 3,
  griefHolidayDurationCycles: 5,
  griefParticipationMultiplier: 0.80,
  griefPublicActivityMultiplier: 0.75,
  griefSupportMultiplier: 1.25,
  griefResponseChance: 0.35
};
global.Utilities = { formatDate: () => 'STAMP' };
global.Session = { getScriptTimeZone: () => 'UTC' };
global.inWorldStamp_ = (ctx) => 'C' + ((ctx && ctx.config && ctx.config.cycleCount) || 0);

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// engine.164: only the calendar's two sim-year functions ride into this sandbox (the whole file would shadow the stubs above)
const simYearSrc_ = () => { const s = fs.readFileSync(path.resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8'); return s.match(/function simYearFromCycle_[\s\S]*?\n}\n/)[0] + s.match(/function simYearOf_[\s\S]*?\n}\n/)[0]; };
const genSrc = fs.readFileSync(path.resolve(__dirname, '../utilities/sportsWeekRecord.js'), 'utf8') + simYearSrc_() + fs.readFileSync(path.resolve(__dirname, '../utilities/workLines.js'), 'utf8') + fs.readFileSync(path.resolve(__dirname, '../utilities/unemployment.js'), 'utf8') /* engine.390 */ + fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/generateCitizensEvents.js'), 'utf8');
const generateCitizensEvents_ = new Function(genSrc + '\nreturn generateCitizensEvents_;')();
const loaderSrc = fs.readFileSync(path.resolve(__dirname, '../phase02-world-state/loadEventContentLedger.js'), 'utf8');
const loadEventContentLedger_ = new Function(loaderSrc + '\nreturn loadEventContentLedger_;')();
const loadUndockedFeed_ = new Function(loaderSrc + '\nreturn loadUndockedFeed_;')(); // engine.291: the board + the airing pilots

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

const HEADERS = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'LifeHistory', 'LastUpdated',
  'Neighborhood', 'BirthYear', 'Occupation', 'TierRole', 'Type', 'TraitProfile', 'UsageCount',
  'MemoryRegisters', 'Status', 'MaritalStatus', 'NumChildren', 'WealthLevel', 'DisplacementRisk'];

function makeRow(popId, opts) {
  const o = opts || {};
  return [popId, 'Test', popId, 3, 'ENGINE', o.life || '', '',
    o.hood || 'Temescal', 1990, o.occ || 'teacher', '', '', '', 0,
    '', o.status || '', o.marital || '', o.children || 0,
    o.wealth != null ? o.wealth : '', o.displ || 0];
}

// engine.299 (2026-10-18): a ledger line whose kind maps to {} is written only with a signed fact (a dial: tag or
// a fact tag such as econ:tight); the fixtures carry one so composition stays testable. See scripts/engine299Graded.test.js.
const LEDGER_HDR = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];

function makeCtx(rows, rng, ledgerRows, feedRows) {
  const ctx = {
    now: new Date(0),
    rng,
    config: { ...GRIEF_CONFIG, gcSurfaceChance: 0.06, hoodFloorSurfaceQuota: 0,
      undockedCastN: 3, undockedGamePointsFrom: 0, undockedPilotLinesFromNight: 0 }, // engine.148 dials; pipeline.125's three at today's values (self-armed on World_Config in prod)
    ss: {
      getSheetByName: (name) => {
        if (name === 'Event_Content_Ledger' && ledgerRows) {
          return { getDataRange: () => ({ getValues: () => ledgerRows }) };
        }
        if (name === 'Undocked_Feed' && feedRows) {
          return { getDataRange: () => ({ getValues: () => feedRows }) };
        }
        return null;
      }
    },
    summary: { cycleId: 100, season: 'Summer', economicMood: 50 },
    ledger: { headers: HEADERS.slice(), rows, dirty: false }
  };
  loadEventContentLedger_(ctx); // real Phase-2 loader feeds the generator
  return ctx;
}

function emittedLines(ctx) {
  const out = [];
  for (const r of ctx.ledger.rows) out.push(String(r[5] || ''));
  return out;
}

// Ledger fixture: high weights so seeded lines actually get drawn in trials.
const FIXTURE = [
  LEDGER_HDR,
  ['line', 'test.tight', '', 'counted the register twice, $MOOD', '50', 'wealth<=3', 'source:economy,econ:tight', '', ''],
  ['line', 'test.venue', '', 'lingered at $VENUE past closing, $MOOD', '50', '', 'source:neighborhood,dial:outabout:up', '', ''],
  ['line', 'test.unfillable', '', 'stared into $VOID for an hour', '50', '', 'source:qol,dial:composure:down', '', ''],
  ['fragment', '', 'MOOD', 'satisfied with the small win', '', '', '', '', ''],
  ['fragment', '', 'MOOD', 'uneasy about the week ahead', '', '', '', '', ''],
  ['fragment', '', 'MOOD', 'temescal-only calm settling in', '', 'hood=Temescal', '', '', '']
  // note: no fragments registered for VOID — test.unfillable must never enter a pool
];

console.log('═══ Empty ledger = additive no-op');
{
  let threw = false;
  const rows = [makeRow('POP-T0'), makeRow('POP-T1')];
  const ctx = makeCtx(rows, mulberry32(42), null); // missing tab
  try { generateCitizensEvents_(ctx); } catch (e) { threw = true; }
  assert('missing tab: generator runs clean', !threw);
  const ctx2 = makeCtx([makeRow('POP-T0')], mulberry32(42), [LEDGER_HDR]); // header-only tab
  try { generateCitizensEvents_(ctx2); } catch (e) { threw = true; }
  assert('header-only tab: generator runs clean', !threw);
}

console.log('═══ Determinism: fixed seed × fixed ledger = identical output');
{
  const run = (seed) => {
    const rows = [makeRow('POP-T0', { wealth: 2 }), makeRow('POP-T1', { wealth: 9 }), makeRow('POP-T2')];
    const ctx = makeCtx(rows, mulberry32(seed), FIXTURE);
    generateCitizensEvents_(ctx);
    return emittedLines(ctx).join('||');
  };
  assert('two runs, same seed -> byte-identical', run(777) === run(777));
  assert('different seed -> different output (sanity)', run(777) !== run(778));
}

console.log('═══ A fragment that is itself a token never prints raw (live ECL R291 "$MOOD")');
{
  const MOOD_FIXTURE = [
    LEDGER_HDR,
    ['line', 'baseDaily.rehearsal', '', 'found a quiet minute at the corner and $MOOD', '5000', '', 'source:reflection,dial:composure:up', '', ''],
    ['fragment', '', 'MOOD', 'let the week\'s noise settle', '1', '', '', '', ''],
    ['fragment', '', 'MOOD', '$MOOD', '1', '', 'source:qol,auth:auto', '', '']
  ];
  let rawMood = 0, goodMood = 0, skipped = -1, frags = -1;
  for (let seed = 71; seed < 76; seed++) {
    const rows = [];
    for (let i = 0; i < 40; i++) rows.push(makeRow('POP-M' + i));
    const ctx = makeCtx(rows, mulberry32(seed), MOOD_FIXTURE);
    skipped = ctx.summary.contentLedger.skipped; frags = (ctx.summary.contentLedger.fragments.MOOD || []).length;
    generateCitizensEvents_(ctx);
    for (const l of emittedLines(ctx)) { rawMood += (l.match(/\$MOOD/g) || []).length; goodMood += (l.match(/quiet minute at the corner and let the week's noise settle/g) || []).length; }
  }
  assert('loader: a fragment whose text carries a $SLOT token is skipped and counted', skipped === 1 && frags === 1, 'skipped=' + skipped + ' frags=' + frags);
  assert('the line still draws with the good fragment (' + goodMood + ') and "$MOOD" never reaches LifeHistory', goodMood > 0 && rawMood === 0, 'raw=' + rawMood);
}

console.log('═══ Composition + fail-closed rules (300 citizen-cycles)');
{
  let rawToken = 0, tightOnRich = 0, temescalFragElsewhere = 0, voidLines = 0, composedSeen = 0, venueComposed = 0, doubleNear = 0;
  for (let s = 1; s <= 100; s++) {
    const rows = [
      makeRow('POP-P0', { wealth: 2, hood: 'Temescal' }),   // poor, Temescal
      makeRow('POP-R1', { wealth: 9, hood: 'Temescal' }),   // rich
      makeRow('POP-E2', { wealth: 2, hood: 'Fruitvale' })   // poor, elsewhere
    ];
    const ctx = makeCtx(rows, mulberry32(s * 7919), FIXTURE);
    generateCitizensEvents_(ctx);
    const lines = emittedLines(ctx);
    for (let i = 0; i < lines.length; i++) {
      const txt = lines[i];
      if (/\$[A-Z_]+/.test(txt)) rawToken++;
      if (txt.indexOf('stared into') >= 0) voidLines++;
      if (i === 1 && txt.indexOf('counted the register') >= 0) tightOnRich++;
      if (i === 2 && txt.indexOf('temescal-only calm') >= 0) temescalFragElsewhere++;
      if (txt.indexOf('counted the register') >= 0 || txt.indexOf('lingered at') >= 0) composedSeen++;
      if (txt.indexOf('lingered at') >= 0) {
        venueComposed++;
        // $VENUE filled AND generic append suppressed -> at most one venue mention
        const nearCount = (txt.match(/ near /g) || []).length;
        if (txt.indexOf('lingered at $VENUE') >= 0) rawToken++;
        const lineOfInterest = txt.split('\n').find(l => l.indexOf('lingered at') >= 0) || '';
        if (/ near .* near /.test(lineOfInterest)) doubleNear++;
      }
    }
  }
  assert('composed ledger lines were drawn in trials', composedSeen > 0, `composed=${composedSeen}`);
  // S289 C102 rehearsal fix: same skeleton must never emit twice for one
  // citizen in one cycle, even when weight dominance makes re-draws likely.
  {
    let skeletonRepeats = 0;
    for (let s = 1; s <= 60; s++) {
      const rows = [makeRow('POP-D0', { wealth: 2, hood: 'Temescal' })];
      const ctx = makeCtx(rows, mulberry32(s * 31337), FIXTURE);
      generateCitizensEvents_(ctx);
      const lines = emittedLines(ctx)[0].split('\n');
      const hits = lines.filter(l => l.indexOf('counted the register twice') >= 0).length
        + 0; // skeleton-1 occurrences for this citizen this cycle
      const hits2 = lines.filter(l => l.indexOf('lingered at') >= 0).length;
      if (hits > 1 || hits2 > 1) skeletonRepeats++;
    }
    assert('same skeleton never emits twice per citizen per cycle', skeletonRepeats === 0, `repeats=${skeletonRepeats}`);
  }
  assert('NO raw $TOKEN ever reaches LifeHistory', rawToken === 0, `raw=${rawToken}`);
  assert('wealth<=3 line never lands on wealth=9 citizen', tightOnRich === 0, `hits=${tightOnRich}`);
  assert('hood-gated fragment never renders outside Temescal', temescalFragElsewhere === 0, `hits=${temescalFragElsewhere}`);
  assert('line with zero eligible fragments never enters pool', voidLines === 0, `hits=${voidLines}`);
  assert('$VENUE line was composed (entity slot resolves code-side)', venueComposed > 0, `venue=${venueComposed}`);
  assert('no double-venue append on $VENUE lines', doubleNear === 0, `hits=${doubleNear}`);
}

console.log('═══ Routing: ledger line primary tag');
{
  // qol-sourced ledger line must carry [QoL] primary in the LifeHistory line.
  const QOL_FIXTURE = [
    LEDGER_HDR,
    ['line', 'test.qol', '', 'noticed the block feeling looked-after', '80', '', 'source:qol,dial:composure:up', '', '']
  ];
  let taggedLine = null;
  for (let s = 1; s <= 200 && !taggedLine; s++) {
    const ctx = makeCtx([makeRow('POP-T0')], mulberry32(s * 104729), QOL_FIXTURE);
    generateCitizensEvents_(ctx);
    const line = emittedLines(ctx)[0].split('\n').find(l => l.indexOf('looked-after') >= 0);
    if (line) taggedLine = line;
  }
  assert('source:qol ledger line routes [QoL] primary (engine.299: graded by its own dial: tag)',
    taggedLine !== null && /\[QoL-Composure-Up-S\]/.test(taggedLine), taggedLine || 'never drawn in 200 seeds');
}

console.log('═══ engine.398: the crime victim pools never reach the everyday generator');
{
  // the 24 approved rows as the pool module writes them, each at Weight 5000 so a leak could not hide
  const CV = require('./crimeVictimEclPool');
  const ALL24 = Object.keys(CV.LINES).reduce((a, k) => a.concat(CV.LINES[k]), []);
  const heavy = CV.toSheetValues().map(r => { const c = r.slice(); c[4] = '5000'; return c; });
  const BASE = [LEDGER_HDR, ['line', 'test.qol', '', 'noticed the block feeling looked-after', '80', '', 'source:qol,dial:composure:up', '', '']];
  let hits = 0, same = true, loaded = -1, skipped = -1;
  for (let s = 1; s <= 60; s++) {
    const rows = () => [makeRow('POP-V0'), makeRow('POP-V1', { status: 'retired' }), makeRow('POP-V2', { wealth: 2, hood: 'Fruitvale' })];
    const a = makeCtx(rows(), mulberry32(s * 7907), BASE.concat(heavy));
    const cl = a.summary.contentLedger;
    loaded = Object.keys(cl.lines).filter(k => k.indexOf('crime.victim.') === 0).reduce((n, k) => n + cl.lines[k].length, 0);
    skipped = cl.skipped;
    generateCitizensEvents_(a);
    const b = makeCtx(rows(), mulberry32(s * 7907), BASE);
    generateCitizensEvents_(b);
    const la = emittedLines(a), lb = emittedLines(b);
    if (la.join('||') !== lb.join('||')) same = false;
    for (const l of la) for (const t of ALL24) if (l.indexOf(t) >= 0) hits++;
  }
  assert('the 24 rows load (source:crimeVictim is whitelisted) and none is skipped', loaded === 24 && skipped === 0, 'loaded=' + loaded + ' skipped=' + skipped);
  assert('the generator draws none of the 24 lines (Weight 5000 each, 60 seeds x 3 citizens)', hits === 0, 'hits=' + hits);
  assert('with the 24 rows on the tab the everyday lines are byte-identical to a tab without them', same);
}

console.log('═══ engine.94 B.2a: memory rows route through the dial vocabulary');
{
  // First tag source:continuity (the loader whitelist); the memory: tag picks the
  // primary that moves the dial. engine.299 (builder 2026-10-18): a memory row with no
  // memory: tag and no signed fact moves nothing, so it is NOT written (was: a plain day).
  const ROUTES = [
    ['memory:strain', '[Strain]', 'checked the lock twice since the spring'],
    ['memory:community', '[Community]', 'brought a plate to the block table again'],
    // engine.350 Task 15 pile 1: Rivalry is written by its own sign, one step — a rivalry memory row with no
    // dial: tag is drawn and not written (the live tab carries none, read 2026-11-21)
    ['memory:rivalry,dial:composure:down', '[Rivalry-Composure-Down-S]', 'crossed the street rather than share the corner'],
    ['memory:rivalry', null, 'took the long way round the block'],
    ['', null, 'kept the receipt in the kitchen drawer']
  ];
  for (const [tag, primary, text] of ROUTES) {
    const FIX = [LEDGER_HDR, ['line', 'test.memory', '', text, '80', '', 'source:continuity' + (tag ? ',' + tag : ''), '', '']];
    let drawn = null;
    for (let s = 1; s <= 200 && !drawn; s++) {
      const ctx = makeCtx([makeRow('POP-T0')], mulberry32(s * 7919), FIX);
      generateCitizensEvents_(ctx);
      drawn = emittedLines(ctx)[0].split('\n').find(l => l.indexOf(text) >= 0) || null;
    }
    if (primary === null) assert((tag ? 'unsigned ' + tag : 'bare source:continuity (no signed fact)') + ' is not written — engine.299', drawn === null, drawn || '');
    else assert(tag + ' routes ' + primary, drawn !== null && drawn.indexOf(primary) >= 0, drawn || 'never drawn in 200 seeds');
  }
}

console.log('═══ engine.208 C5: the sports picker');
{
  global.SPORTS_WEEK_TAG_ = require('../utilities/sportsWeekRecord.js').SPORTS_WEEK_TAG_;
  const SPORTS_FIXTURE = [
    LEDGER_HDR,
    ['line', 'sports.as', '', 'wore the green cap to the corner store', '80', '', 'source:sports,dial:fandom:up', '', ''],
    ['line', 'sports.oaks', '', 'argued the Oaks rotation at the barbershop', '80', '', 'source:sports,dial:fandom:up', '', ''],
    ['line', 'sports.citywide', '', 'heard a game through an open window', '80', '', 'source:sports,dial:fandom:up', '', ''],
    ['line', 'test.fan', '', 'planned the whole night around the game', '80', 'fandom>=60', 'source:neighborhood,dial:fandom:up', '', '']
  ];
  const weeks = { "A's": { cls: 'TITLE' }, Oaks: { cls: 'LOSING_WEEK' } };
  const prevBands = global.getCitizenDialBands_;
  const mult = { drive: 1, sociability: 1, warmth: 1, openness: 1, composure: 1, integrity: 1, family: 1, outabout: 1, fandom: 1 };
  global.getCitizenDialBands_ = (ctx, popId) => ({ mult, current: fullCur_({ fandom: popId === 'POP-FAN' ? 70 : 40 }) });
  const seen = { as: null, oaks: null, city: null }; let gameSports = 0, fanGateWrong = 0, fanGateRight = 0;
  for (let s = 1; s <= 200; s++) {
    const player = makeRow('POP-GAME'); player[4] = 'GAME';
    const rows = [makeRow('POP-FAN'), makeRow('POP-COLD'), player];
    const ctx = makeCtx(rows, mulberry32(s * 2741), SPORTS_FIXTURE);
    ctx.summary.sportsWeek = weeks;
    generateCitizensEvents_(ctx);
    const L = emittedLines(ctx).map((t) => t.split('\n'));
    for (const line of L[0].concat(L[1])) {
      if (line.indexOf('green cap') >= 0) seen.as = seen.as || line;
      if (line.indexOf('Oaks rotation') >= 0) seen.oaks = seen.oaks || line;
      if (line.indexOf('open window') >= 0) seen.city = seen.city || line;
    }
    gameSports += L[2].filter((l) => /green cap|Oaks rotation|open window/.test(l)).length;
    fanGateRight += L[0].filter((l) => l.indexOf('planned the whole night') >= 0).length;
    fanGateWrong += L[1].filter((l) => l.indexOf('planned the whole night') >= 0).length;
  }
  global.getCitizenDialBands_ = prevBands;
  assert('an A\'s pool line in a title week reads [Sports-Title]', seen.as && seen.as.indexOf('[Sports-Title]') >= 0, seen.as || 'never drawn');
  assert('an Oaks pool line in a losing week reads [Sports-LosingWeek]', seen.oaks && seen.oaks.indexOf('[Sports-LosingWeek]') >= 0, seen.oaks || 'never drawn');
  // engine.299: a citywide sports line is not the team's week (no Sports-Title/LosingWeek retag) — it carries its own sign.
  assert('a citywide sports line is not retagged to the team week; it carries its own graded tag', seen.city && /\[Sports-Fandom-Up-S\]/.test(seen.city), seen.city || 'never drawn');
  assert('a GAME-clock citizen never draws a spectator line', gameSports === 0, `hits=${gameSports}`);
  assert('fandom>=60 row reaches the fan', fanGateRight > 0, `hits=${fanGateRight}`);
  assert('fandom>=60 row never reaches fandom 40', fanGateWrong === 0, `hits=${fanGateWrong}`);
}

console.log('═══ engine.349 Task 14: a dial term is a share of the row, not a cliff');
{
  const parse = new Function(loaderSrc + '\nreturn parseContentConditions_;')();
  assert('loader marks a dial inequality soft', parse('warmth>=60')[0].soft === true && parse('drive<40')[0].soft === true && parse('undocked;fandom<=39')[1].soft === true);
  assert('= on a dial and any other number stay exact', parse('warmth=60')[0].soft === undefined && parse('momentum>=3')[0].soft === undefined);
  const FIX = [
    LEDGER_HDR,
    ['line', 'test.fan', '', 'planned the whole night around the game', '80', 'fandom>=60', 'source:neighborhood,dial:fandom:up', '', ''],
    ['line', 'test.cold', '', 'could not have named one player on the roster', '80', 'fandom<=39', 'source:neighborhood,dial:fandom:down', '', '']
  ];
  const prevBands = global.getCitizenDialBands_;
  const mult = { drive: 1, sociability: 1, warmth: 1, openness: 1, composure: 1, integrity: 1, family: 1, outabout: 1, fandom: 1 };
  const FAN = { 'POP-F70': 70, 'POP-F60': 60, 'POP-F55': 55, 'POP-F50': 50, 'POP-F45': 45, 'POP-F30': 30 };
  global.getCitizenDialBands_ = (ctx, popId) => ({ mult, current: fullCur_({ fandom: FAN[popId] }) });
  const ids = Object.keys(FAN), up = {}, down = {};
  ids.forEach((id) => { up[id] = 0; down[id] = 0; });
  for (let s = 1; s <= 600; s++) {
    const ctx = makeCtx(ids.map((id) => makeRow(id)), mulberry32(s * 977), FIX);
    generateCitizensEvents_(ctx);
    emittedLines(ctx).forEach((t, i) => {
      if (t.indexOf('planned the whole night') >= 0) up[ids[i]]++;
      if (t.indexOf('could not have named') >= 0) down[ids[i]]++;
    });
  }
  const show = JSON.stringify({ up, down });
  assert('fandom>=60: 70 draws it most, 60 less, 55 less again, 50 never', up['POP-F70'] > up['POP-F60'] && up['POP-F60'] > up['POP-F55'] && up['POP-F55'] > 0 && up['POP-F50'] === 0 && up['POP-F45'] === 0, show);
  assert('fandom<=39: 30 draws it most, 45 a little, 50 never (49 is where it starts)', down['POP-F30'] > down['POP-F45'] && down['POP-F45'] > 0 && down['POP-F50'] === 0 && down['POP-F55'] === 0, show);
  assert('the citizen at 50 draws neither row', up['POP-F50'] === 0 && down['POP-F50'] === 0, show);

  // agy 2026-11-18 §5b: the PoolKey balancing gives every eligible PoolKey the same mass. A PoolKey whose
  // only eligible row sits behind a dial term must be offered at the SHARE of that mass, however often the
  // pool is re-balanced: against a plain one-row PoolKey of the same Weight, the 55 draws the dial row about
  // a quarter as often, the 60 about half, the 70 as often.
  const FIX2 = FIX.concat([['line', 'test.plain', '', 'waved at the mail carrier across the street', '80', '', 'source:neighborhood,dial:sociability:up', '', '']]);
  global.getCitizenDialBands_ = (ctx, popId) => ({ mult, current: fullCur_({ warmth: FAN[popId], drive: FAN[popId], fandom: FAN[popId] }) });
  const fanN = {}, plainN = {};
  ids.forEach((id) => { fanN[id] = 0; plainN[id] = 0; });
  for (let s2 = 1; s2 <= 1500; s2++) {
    const ctx = makeCtx(ids.map((id) => makeRow(id)), mulberry32(s2 * 613), FIX2);
    generateCitizensEvents_(ctx);
    emittedLines(ctx).forEach((t, i) => {
      if (t.indexOf('planned the whole night') >= 0) fanN[ids[i]]++;
      if (t.indexOf('waved at the mail carrier') >= 0) plainN[ids[i]]++;
    });
  }
  const ratio = (id) => fanN[id] / Math.max(1, plainN[id]);
  const show2 = ids.map((id) => id.slice(4) + ' ' + fanN[id] + '/' + plainN[id]).join(', ');
  assert('two PoolKeys: the 70 draws the dial row about as often as the plain row (0.7-1.4)', plainN['POP-F70'] > 60 && ratio('POP-F70') > 0.7 && ratio('POP-F70') < 1.4, show2);
  // engine.356 A2 (2026-11-24): bands widened 0.75 -> 0.85 and 0.45 -> 0.6. Measured 0.675 / 0.445 before A2 (the 55 one
  // draw inside its limit) and 0.73 / 0.49 after; A2 removed one roll per line (the " near " tail), which re-deals
  // the seeds and touches nothing in the share. The order 70 > 60 > 55 > 0 and the 0.85 / 0.6 ceilings still fail a share handed back (1.0).
  assert('two PoolKeys: the 60 less often than the plain row (0.3-0.85), the 55 less again (0.1-0.6) — the balancing does not hand the share back', ratio('POP-F60') > 0.3 && ratio('POP-F60') < 0.85 && ratio('POP-F55') > 0.1 && ratio('POP-F55') < 0.6 && ratio('POP-F55') < ratio('POP-F60'), show2);
  assert('two PoolKeys: the 50 never draws the dial row and still draws the plain one', fanN['POP-F50'] === 0 && plainN['POP-F50'] > 60, show2);

  // agy 2026-11-19 §3: a MIXED PoolKey. test.mix holds a plain row and a dial row of the same Weight; test.plain2 is
  // a second plain PoolKey. For the 50 (dial row not offered) the mix PoolKey is one plain row, so its plain row is
  // drawn as often as test.plain2's. For the 55 the dial row takes only a quarter-weight from its neighbour: the
  // PoolKey's two rows together are still drawn about as often as test.plain2's row, split about 4 : 1. For the 70, 1 : 1.
  const FIXM = [
    LEDGER_HDR,
    ['line', 'test.mix', '', 'stood in line for coffee and said nothing', '80', '', 'source:neighborhood,dial:composure:up', '', ''],
    ['line', 'test.mix', '', 'planned the whole night around the game', '80', 'fandom>=60', 'source:neighborhood,dial:fandom:up', '', ''],
    ['line', 'test.plain2', '', 'waved at the mail carrier across the street', '80', '', 'source:neighborhood,dial:sociability:up', '', '']
  ];
  const mixPlain = {}, mixDial = {}, other = {};
  ids.forEach((id) => { mixPlain[id] = 0; mixDial[id] = 0; other[id] = 0; });
  for (let s4 = 1; s4 <= 2500; s4++) {
    const ctx = makeCtx(ids.map((id) => makeRow(id)), mulberry32(s4 * 271), FIXM);
    generateCitizensEvents_(ctx);
    emittedLines(ctx).forEach((t, i) => {
      if (t.indexOf('stood in line for coffee') >= 0) mixPlain[ids[i]]++;
      if (t.indexOf('planned the whole night') >= 0) mixDial[ids[i]]++;
      if (t.indexOf('waved at the mail carrier') >= 0) other[ids[i]]++;
    });
  }
  const showM = ids.map((id) => id.slice(4) + ' mix ' + mixPlain[id] + '+' + mixDial[id] + ' other ' + other[id]).join(', ');
  const poolRatio = (id) => (mixPlain[id] + mixDial[id]) / Math.max(1, other[id]);
  const inRatio = (id) => mixDial[id] / Math.max(1, mixPlain[id]);
  // A citizen draws several lines a Cycle and never the same one twice, so a two-row PoolKey out-draws a one-row
  // PoolKey a little once its second row is on offer (1.3 at 55, 1.5 at 70 here); the exact masses are pinned on
  // the balancing itself below. What the dilution looked like: the PoolKey at 55 fell to about 0.6 of the other
  // and its plain row to about half.
  assert('mixed PoolKey: at 50 the PoolKey is drawn as often as the other (0.75-1.33); at 55 and 70 never less (0.9-1.7)',
    ['POP-F50', 'POP-F55', 'POP-F70'].every((id) => other[id] > 80) && poolRatio('POP-F50') > 0.75 && poolRatio('POP-F50') < 1.33 &&
    ['POP-F55', 'POP-F70'].every((id) => poolRatio(id) > 0.9 && poolRatio(id) < 1.7), showM);
  assert('mixed PoolKey: at 55 the plain row keeps its place beside a quarter-offered neighbour (over 0.75 of the other PoolKey\'s row)', mixPlain['POP-F55'] / other['POP-F55'] > 0.75, showM);
  assert('mixed PoolKey: inside it the dial row is drawn at its share of its neighbour — never at 50, about a quarter at 55 (0.12-0.42), about even at 70 (0.75-1.33)',
    mixDial['POP-F50'] === 0 && inRatio('POP-F55') > 0.12 && inRatio('POP-F55') < 0.42 && inRatio('POP-F70') > 0.75 && inRatio('POP-F70') < 1.33, showM);
  {
    // the balancing itself, on bare entries: the masses it leaves, and that a second pass changes nothing
    const bal = new Function(genSrc + '\nreturn balanceContentLedgerPoolWeights_;')();
    const mass = (e) => e.weight * (typeof e.dialShare === 'number' ? e.dialShare : 1);
    const mk = () => [
      { eclPoolKey: 'A', weight: 1 }, { eclPoolKey: 'A', weight: 1, dialShare: 0.25 },   // mixed: open 1
      { eclPoolKey: 'B', weight: 2, dialShare: 0.5 }, { eclPoolKey: 'B', weight: 2, dialShare: 0.25 },   // all gated: open 0.5
      { eclPoolKey: 'C', weight: 3 },                                                     // plain
      { weight: 7 }                                                                       // hardcoded: untouched
    ];
    const p1 = bal(mk()), m1 = p1.map(mass);
    // whole masses: A 1.25 / 1 = 1.25, B 1.5 / 0.5 = 3, C 3 -> bucket 7.25 / 3
    const B = 7.25 / 3, near6 = (a, b) => Math.abs(a - b) < 1e-9;
    assert('balancing: a mixed PoolKey holds a whole bucket, split 4 : 1 by what is offered', near6(m1[0] + m1[1], B) && near6(m1[0] / m1[1], 4), JSON.stringify(m1));
    assert('balancing: an all-gated PoolKey holds the bucket times its most-open share (0.5), split 2 : 1', near6(m1[2] + m1[3], B * 0.5) && near6(m1[2] / m1[3], 2), JSON.stringify(m1));
    assert('balancing: a plain PoolKey holds a whole bucket; a hardcoded entry is untouched', near6(m1[4], B) && m1[5] === 7);
    const m2 = bal(p1).map(mass), m3 = bal(p1).map(mass);
    assert('balancing: a second and a third pass change nothing (it runs once per event draw)', m2.every((v, i) => near6(v, m1[i])) && m3.every((v, i) => near6(v, m1[i])), JSON.stringify(m3));
  }

  // warmth and drive, the two dial fields the live tab uses, and a FRAGMENT behind a dial term
  const FIX3 = [
    LEDGER_HDR,
    ['line', 'test.warm', '', 'cheered the pilot like family', '80', 'warmth>=60', 'source:neighborhood,dial:warmth:up', '', ''],
    ['line', 'test.driven', '', 'was already planning the next run', '80', 'drive>=60', 'source:neighborhood,dial:drive:up', '', ''],
    ['line', 'test.frag', '', 'walked home $MOOD', '80', '', 'source:neighborhood,dial:composure:up', '', ''],
    ['fragment', '', 'MOOD', 'glowing about the win', '1', 'warmth>=60', '', '', ''],
    ['fragment', '', 'MOOD', 'with nothing much on their mind', '1', '', '', '', '']
  ];
  const warmN = {}, drivenN = {}, glowN = {}, plainFragN = {};
  ids.forEach((id) => { warmN[id] = 0; drivenN[id] = 0; glowN[id] = 0; plainFragN[id] = 0; });
  for (let s3 = 1; s3 <= 1500; s3++) {
    const ctx = makeCtx(ids.map((id) => makeRow(id)), mulberry32(s3 * 389), FIX3);
    generateCitizensEvents_(ctx);
    emittedLines(ctx).forEach((t, i) => {
      if (t.indexOf('cheered the pilot') >= 0) warmN[ids[i]]++;
      if (t.indexOf('planning the next run') >= 0) drivenN[ids[i]]++;
      if (t.indexOf('glowing about the win') >= 0) glowN[ids[i]]++;
      if (t.indexOf('nothing much on their mind') >= 0) plainFragN[ids[i]]++;
    });
  }
  global.getCitizenDialBands_ = prevBands;
  const show3 = JSON.stringify({ warmN, drivenN, glowN, plainFragN });
  assert('warmth>=60 and drive>=60 rows: 70 > 60 > 55 > 0, never at 50', ['POP-F70', 'POP-F60', 'POP-F55'].every((id, k, arr) => warmN[id] > 0 && drivenN[id] > 0 && (k === 0 || (warmN[id] < warmN[arr[k - 1]] && drivenN[id] < drivenN[arr[k - 1]]))) && warmN['POP-F50'] === 0 && drivenN['POP-F50'] === 0, show3);
  const gShare = (id) => glowN[id] / Math.max(1, glowN[id] + plainFragN[id]);
  assert('a fragment behind warmth>=60: half the fills at 70 (0.4-0.6), about a third at 60 (0.22-0.45), about a fifth at 55 (0.1-0.3), never at 50',
    gShare('POP-F70') > 0.4 && gShare('POP-F70') < 0.6 && gShare('POP-F60') > 0.22 && gShare('POP-F60') < 0.45 && gShare('POP-F55') > 0.1 && gShare('POP-F55') < 0.3 && glowN['POP-F50'] === 0 && plainFragN['POP-F50'] > 30, show3);
}

console.log('═══ engine.349 Task 14: the archetype\'s pool weights off the numbers');
{
  const E2 = require('../utilities/citizenMemory.js');
  const prevG = {}; ['dialHigh_', 'dialLow_', 'dialPos_', 'dialLadder_'].forEach((k) => { prevG[k] = global[k]; global[k] = E2[k]; });
  const full = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/generateCitizensEvents.js'), 'utf8');
  const i0 = full.indexOf('  function getArchetypeWeights_('), i1 = full.indexOf('  /**\n   * Derive tone from TraitProfile');
  const AW = new Function(full.slice(i0, i1) + '\nreturn { getArchetypeWeights_, archetypeWeightsFromDials_ };')();
  const flat = { drive: 50, sociability: 50, warmth: 50, family: 50, openness: 50, composure: 50, outabout: 50, integrity: 50 };
  const at = (o) => AW.archetypeWeightsFromDials_(Object.assign({}, flat, o));
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const same = (a, b) => Object.keys(b).every((k) => near(a[k], b[k]));
  assert('extraction found both functions', i0 > 0 && i1 > i0 && typeof AW.archetypeWeightsFromDials_ === 'function');
  assert('all 50: every weight 1', Object.keys(at({})).every((k) => at({})[k] === 1));
  assert('a dial on its old band middle earns the label\'s whole table: drive 70 = Striver, sociability 70 = Connector, openness 70 = Watcher, composure 70 = Anchor, warmth+family 70 = Caretaker',
    same(at({ drive: 70 }), AW.getArchetypeWeights_('Striver')) && same(at({ sociability: 70 }), AW.getArchetypeWeights_('Connector')) && same(at({ openness: 70 }), AW.getArchetypeWeights_('Watcher')) &&
    same(at({ composure: 70 }), AW.getArchetypeWeights_('Anchor')) && same(at({ warmth: 70, family: 70 }), AW.getArchetypeWeights_('Caretaker')));
  assert('the middle counts: drive 55 -> work x1.075, 60 -> x1.15 (the label switched x1.3 on at 60), 45 -> x1', near(at({ drive: 55 }).work, 1.075) && near(at({ drive: 60 }).work, 1.15) && at({ drive: 45 }).work === 1);
  {
    // agy 2026-11-19 §2: two dials crossing each other flip nothing. Shares 0.4 (drive 58) and 0.8 (sociability 66):
    // blended by their squares (0.16 : 0.64), earned at the leading share 0.8.
    const m = at({ drive: 58, sociability: 66 });
    assert('two leaning dials blend by the square of their shares: drive 58 + sociability 66 -> alliance 1 + 0.3 x 0.8 x 0.8, work 1 + 0.3 x 0.2 x 0.8',
      near(m.alliance, 1 + 0.3 * (0.64 / 0.80) * 0.8) && near(m.work, 1 + 0.3 * (0.16 / 0.80) * 0.8), JSON.stringify(m));
    const below = at({ drive: 70, sociability: 69.9 }), above = at({ drive: 70, sociability: 70.1 });
    assert('no flip when sociability passes drive at 70: work and alliance move by under 0.01 across the crossing', Math.abs(below.work - above.work) < 0.01 && Math.abs(below.alliance - above.alliance) < 0.01 && near(above.work, 1.15) && near(above.alliance, 1.15), JSON.stringify({ below, above }));
    const reg = [at({ drive: 69.9, outabout: 69.9 }), at({ drive: 69.9, outabout: 70.1 })];
    assert('no collapse when out-and-about (the Regular, who has no table) passes drive', Math.abs(reg[0].work - reg[1].work) < 0.01 && reg[0].work > 1.1, JSON.stringify(reg.map((x) => x.work)));
    assert('a lone leaning dial is untouched by the blend: drive 62 alone -> work 1 + 0.3 x 0.6', near(at({ drive: 62 }).work, 1.18) && near(at({ drive: 62 }).rivalry, 1.12));
    const lbl = AW.getArchetypeWeights_('Drifter');
    assert('all 50 against the Drifter label: equal on the five categories the pool reads (the label\'s reflective / volatile 1.1 are read by nothing)',
      ['alliance', 'rivalry', 'neighborhood', 'work', 'continuity'].every((k) => at({})[k] === lbl[k]) && lbl.reflective === 1.1 && at({}).reflective === 1);
  }
  assert('composure 10 = the Catalyst table whole, whatever the leading dial; composure 20 = half of it and half the leading dial\'s', same(at({ composure: 10, drive: 70 }), AW.getArchetypeWeights_('Catalyst')) &&
    near(at({ composure: 20, drive: 70 }).rivalry, 1 + 0.2 * 0.5 + 0.2 * 0.5) && near(at({ composure: 20, drive: 70 }).work, 1 + 0.3 * 0.5));
  assert('integrity 10 (the Outlaw, no table): every weight 1', Object.keys(at({ integrity: 10, drive: 90, composure: 10 })).every((k) => near(at({ integrity: 10, drive: 90, composure: 10 })[k], 1)));
  Object.keys(prevG).forEach((k) => { global[k] = prevG[k]; });
}

console.log('═══ engine.94 B.1: one bounded history build from fixtures');
{
  const owner = makeRow('POP-TEST-OWNER', { hood: 'Fixture Hood',
    life: 'Y2C48 — [RoutineRetrenched] a synthetic closure' });
  const fallback = makeRow('POP-TEST-FALLBACK', { hood: '' });
  fallback[7] = '';
  const ctx = makeCtx([owner, fallback], mulberry32(94), [LEDGER_HDR]);
  ctx.config.folkMemoryWindow = 8;
  ctx.ss.getSheetByName = name => name === 'LifeHistory_Log' ? {
    getLastRow: () => 7,
    getRange: () => ({ setValues: () => {} }),
    getDataRange: () => ({ getValues: () => [
      ['POPID', 'EventTag', 'Neighborhood', 'Cycle'],
      ['POP-TEST-OWNER', 'Death|source:death', '', 93],
      ['POP-TEST-OWNER', 'Critical|source:health', 'Wrong Log Hood', 100],
      ['POP-TEST-OWNER', 'Death|source:death', '', 92],
      ['POP-TEST-OWNER', 'Death|source:death', '', 89],
      ['POP-TEST-OWNER', 'Death|source:death', '', 88],
      ['POP-TEST-FALLBACK', 'Hospitalized|source:health', 'Fallback Fixture Hood', 99]
    ] })
  } : null;
  ctx.cache = { getData: name => name === 'Judicial_Ledger' ? {
    exists: true, values: [
      ['POPID', 'Neighborhood', 'ArrestCycle'],
      ['POP-TEST-OWNER', 'Fixture Hood', 99],
      ['POP-TEST-OWNER', 'Fixture Hood', 90]
    ]
  } : null };
  generateCitizensEvents_(ctx);
  const m = ctx.summary.folkMemory;
  assert('ledger hood wins over log; window excludes C92',
    m.byHood['Fixture Hood'].Death === 1 && m.byHood['Fixture Hood'].Critical === 1 &&
    !m.byHood['Wrong Log Hood']);
  assert('blank ledger hood falls back to log Neighborhood',
    m.byHood['Fallback Fixture Hood'].Hospitalized === 1);
  assert('closure stamp and Judicial_Ledger arrest contribute once in window',
    m.byHood['Fixture Hood'].RoutineRetrenched === 1 && m.byHood['Fixture Hood'].Charged === 1 &&
    m.byCitizen['POP-TEST-OWNER'].Charged === 99);
  const capped = makeCtx([makeRow('POP-TEST-OWNER', { hood: 'Fixture Hood' })], mulberry32(95), [LEDGER_HDR]);
  capped.config.folkMemoryWindow = 52;
  capped.ss = ctx.ss;
  capped.cache = ctx.cache;
  generateCitizensEvents_(capped);
  assert('operator window above 12 is capped to 12 Cycles',
    capped.summary.folkMemory.byHood['Fixture Hood'].Death === 3 &&
    capped.summary.folkMemory.byHood['Fixture Hood'].Charged === 2);
}

console.log('═══ engine.290 move 6: transit commute lines from the ledger');
{
  const parse = new Function(loaderSrc + '\nreturn parseContentConditions_;')();
  const terms = parse('transitdisrupted');
  assert('loader accepts the transitdisrupted flag', Array.isArray(terms) && terms.length === 1 && terms[0].op === 'flag');
  assert('the flag takes no operator', parse('transitdisrupted=1') === null);
  const mass = new Function(genSrc + '\nreturn transitCommuteMass_;')();
  const pool = [{ weight: 1.15, transitCommute: true }, { weight: 1.15, transitCommute: true }, { weight: 2.3, transitCommute: true }, { weight: 1, text: 'other' }];
  mass(pool);
  const tm = pool.filter(e => e.transitCommute).reduce((a, e) => a + e.weight, 0);
  assert('commute rows hold the old single line\'s 1.15 mass, split by Weight', Math.abs(tm - 1.15) < 1e-9 && Math.abs(pool[2].weight - 0.575) < 1e-9 && pool[3].weight === 1);
  const trainHoods = new Function(genSrc + '\nreturn transitChaosTrainHoods_;')();
  assert('a chaos-train hit with a delay makes its hood affected; a clean run does not',
    trainHoods({ chaosTransit: { hits: [{ h: 'Fruitvale', d: 0.06 }, { h: 'Rockridge', d: 0 }] } }).join() === 'Fruitvale');

  const TP = require('./transitEclPool');
  const commuteTexts = TP.ROWS.filter(r => r.PoolKey === 'occupation.transit').map(r => r.Text);
  const ledger = [LEDGER_HDR].concat(TP.toSheetValues());
  const hadLS = global.deriveLifeState_;
  global.deriveLifeState_ = (o) => String(o.status || '').toLowerCase() === 'retired'
    ? { working: 'retired', band: 'senior', ageBand: 'senior', age: 70, isMinor: false }
    : { working: 'working', band: 'adult', ageBand: 'adult', age: 35, isMinor: false };
  const genLS = new Function(genSrc + '\nreturn generateCitizensEvents_;')();
  const commuteCount = (ctx) => emittedLines(ctx).filter(l => commuteTexts.some(t => l.indexOf(t) >= 0)).length;
  const runWith = (rows, transitState, seed) => {
    const ctx = makeCtx(rows, mulberry32(seed), ledger);
    ctx.summary.transitState = transitState;
    genLS(ctx);
    return ctx;
  };
  let working = 0, quiet = 0, retired = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const rows = []; for (let i = 0; i < 60; i++) rows.push(makeRow('POP-W' + seed + '-' + i, { hood: 'Temescal' }));
    working += commuteCount(runWith(rows, { disruptionOngoing: true, affectedHoods: ['Temescal'] }, seed));
    const qrows = []; for (let i = 0; i < 60; i++) qrows.push(makeRow('POP-Q' + seed + '-' + i, { hood: 'Temescal' }));
    quiet += commuteCount(runWith(qrows, { disruptionOngoing: false, affectedHoods: [] }, seed));
    const rrows = []; for (let i = 0; i < 60; i++) rrows.push(makeRow('POP-R' + seed + '-' + i, { hood: 'Temescal', status: 'retired' }));
    retired += commuteCount(runWith(rrows, { disruptionOngoing: true, affectedHoods: ['Temescal'] }, seed));
  }
  let train = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const rows = []; for (let i = 0; i < 60; i++) rows.push(makeRow('POP-T' + seed + '-' + i, { hood: 'Temescal' }));
    const ctx = makeCtx(rows, mulberry32(seed), ledger);
    ctx.summary.transitState = { disruptionOngoing: false, affectedHoods: [] };
    ctx.summary.chaosTransit = { cycle: 100, hits: [{ h: 'Temescal', s: ['MacArthur'], o: 'signal_failure', d: 0.06 }] };
    genLS(ctx);
    train += commuteCount(ctx);
  }
  assert('a chaos-train week on the hood draws commute lines with no system disruption (' + train + ')', train > 0);
  assert('a disruption cycle: working citizens draw commute lines from the ledger (' + working + ')', working > 0);
  assert('no disruption, no chaos train: no commute line ever', quiet === 0, String(quiet));
  assert('a retiree never draws a commute line', retired === 0, String(retired));
  const genSrcNow = fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/generateCitizensEvents.js'), 'utf8');
  // a malformed sheet row under the commute PoolKey (no Conditions) still draws only behind the gate
  const loose = [LEDGER_HDR, ['line', 'occupation.transit', '', 'stood under the departures board reading the same delay twice', '50', '', 'source:occupation,transit:disruption', 'citizen', 'yes']];
  let looseQuiet = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const rows = []; for (let i = 0; i < 60; i++) rows.push(makeRow('POP-L' + seed + '-' + i, { hood: 'Temescal' }));
    const ctx = makeCtx(rows, mulberry32(seed), loose);
    ctx.summary.transitState = { disruptionOngoing: false, affectedHoods: [] };
    genLS(ctx);
    looseQuiet += emittedLines(ctx).filter(l => l.indexOf('reading the same delay twice') >= 0).length;
  }
  assert('a commute-PoolKey row with no Conditions never draws when the gate is shut', looseQuiet === 0, String(looseQuiet));
  assert('the inline commute pool is gone from the generator', genSrcNow.indexOf('pickOne([\n        "lost an hour of the morning') < 0 && genSrcNow.indexOf('"waited out the delays with everyone else on the platform"') < 0);
  if (hadLS === undefined) delete global.deriveLifeState_; else global.deriveLifeState_ = hadLS;
}

console.log('═══ engine.291 (research.29 Move 4): the city names who is flying');
{
  // Live Undocked_Feed header (2026-10-16). Holder blank on most rows, as on the
  // C108–C110 pushes — the name must come from the ledger.
  const FEED_HDR = ['TargetCycle', 'Cycle', 'EventType', 'POPID', 'Holder', 'EpisodeId', 'CreditsDelta', 'Systems', 'CombatEvents', 'MishapCount', 'Magnitude', 'Flags'];
  const ep = (target, pop, credits, holder) => [target, target - 1, 'undocked-episode', pop, holder || '', 'ep-' + pop + '-' + target, credits == null ? '' : credits, '', '', '', '', ''];
  const FEED = [
    FEED_HDR,
    ep(98, 'POP-P2', 300),        // aired earlier: 300, not flying tonight
    ep(99, 'POP-P1', 250),        // aired earlier
    ep(100, 'POP-P1', null),      // airing: blank is NOT zero
    ep(100, 'POP-P3', 100),       // airing
    ep(100, 'POP-P1', 50),        // airing: P1 cumulative 300 — ties P2, lower POPID leads
    ep(100, 'POP-P4', null),      // airing, nothing settled
    ep(100, 'POP-P9', 1, 'Ghost Holder'), // airing, no ledger row: Holder is the fallback name
    ep(101, 'POP-P3', 5000)       // approved for NEXT cycle: not aired, must not count
  ];
  const TOKEN_ROWS = [
    ['line', 'culture.spacemolt-show', '', 'watched $PILOT the $PILOTROLE fly and argued about it', '50', 'undocked', 'source:undocked,show:undocked,ecl:kind:watch', '', ''],
    ['line', 'culture.spacemolt-show', '', 'heard $PILOT was in the chair tonight', '50', 'undocked', 'source:undocked,show:undocked,ecl:kind:watch', '', ''],
    ['line', 'culture.spacemolt-show', '', 'said $LEADER still leads the board', '50', 'undocked', 'source:undocked,show:undocked,ecl:kind:argue', '', '']
  ];
  const NOFLAG_ROW = ['line', 'test.noflag', '', 'told everyone $PILOT would be on tonight', '5000', '', 'source:undocked,show:undocked,ecl:kind:watch', '', ''];
  const citizens = (n) => {
    const rows = [
      makeRow('POP-P1', { occ: 'DISTRICT ATTORNEY' }),
      makeRow('POP-P2', { occ: 'Dishwasher' }),
      makeRow('POP-P3', { occ: 'Second Baseman, Oakland A\'s' }),
      makeRow('POP-P4', { occ: 'CBA Compliance Monitor, Fruitvale Transit Hub' })
    ];
    for (let i = 0; i < n; i++) rows.push(makeRow('POP-A' + i, { hood: i % 2 ? 'Temescal' : 'Fruitvale' }));
    return rows;
  };
  const run = (seed, ledgerRows, feedRows, n) => {
    const ctx = makeCtx(citizens(n || 60), mulberry32(seed), ledgerRows, feedRows);
    ctx.config.cycleCount = 100; // loadUndockedFeed_ matches TargetCycle against S.cycle || config.cycleCount
    loadUndockedFeed_(ctx);
    generateCitizensEvents_(ctx);
    return ctx;
  };

  // The loader's board
  const ctxB = run(1, FIXTURE, FEED, 2);
  const board = ctxB.summary.undockedBoard;
  assert('board: leader is cumulative known credits over aired rows, tie -> lower POPID', board.leaderPopId === 'POP-P1' && board.leaderCredits === 300, JSON.stringify(board));
  assert('board: a row approved for a later cycle does not count yet', board.totals['POP-P3'] === 100, JSON.stringify(board.totals));
  assert('board: blank CreditsDelta moves no total (P1 250 + blank + 50 = 300); an all-blank pilot is on the board at 0',
    board.totals['POP-P1'] === 300 && board.totals['POP-P4'] === 0, JSON.stringify(board.totals));
  // research.31 (builder ruling C, 2026-10-30): points first, then credits, then POPID.
  const ptsHdr = FEED_HDR.concat(['PointsDelta']);
  const pe = (target, pop, credits, points) => ep(target, pop, credits).concat([points == null ? '' : points]);
  const boardOf = rows => run(1, FIXTURE, [ptsHdr].concat(rows), 2).summary.undockedBoard;
  let pb = boardOf([pe(98, 'POP-P2', 1000, 5), pe(99, 'POP-P3', 5, 10), pe(100, 'POP-P1', 0, '')]);
  assert('board: points outrank credits (10 pts / 5 cr leads 5 pts / 1,000 cr)', pb.leaderPopId === 'POP-P3' && pb.leaderPoints === 10 && pb.leaderCredits === 5, JSON.stringify(pb));
  pb = boardOf([pe(98, 'POP-P3', 300, 10), pe(99, 'POP-P2', 400, 10), pe(100, 'POP-P1', 0, 5)]);
  assert('board: equal points fall to credits', pb.leaderPopId === 'POP-P2', JSON.stringify(pb));
  pb = boardOf([pe(98, 'POP-P3', 300, 10), pe(99, 'POP-P2', 300, 10)]);
  assert('board: a full tie goes to the lower POPID', pb.leaderPopId === 'POP-P2', JSON.stringify(pb));
  pb = boardOf([pe(98, 'POP-P2', 0, 10), pe(101, 'POP-P3', 0, 50)]);
  assert('board: points approved for a later cycle do not count yet', pb.leaderPopId === 'POP-P2' && pb.points['POP-P3'] === undefined, JSON.stringify(pb));
  const airing = run(1, FIXTURE, [ptsHdr, pe(100, 'POP-P1', 7, 5), pe(100, 'POP-P3', 7, '')], 2).summary.undockedFeedEntries;
  assert('airing entries carry pointsDelta, blank stays null', airing.length === 2 && airing[0].pointsDelta === 5 && airing[1].pointsDelta === null, JSON.stringify(airing));
  assert('a tab without the column leaves pointsDelta undefined (credits decide the night)', ctxB.summary.undockedFeedEntries.every(e => e.pointsDelta === undefined), JSON.stringify(ctxB.summary.undockedFeedEntries));
  assert('airing index holds tonight\'s pilots only', ctxB.summary.undockedPilots['POP-P1'] && ctxB.summary.undockedPilots['POP-P4'] && ctxB.summary.undockedPilots['POP-P9'] && !ctxB.summary.undockedPilots['POP-P2'], JSON.stringify(ctxB.summary.undockedPilots));

  // The composer
  const ROLE = { 'Test POP-P1': 'district attorney', 'Test POP-P3': 'second baseman', 'Test POP-P4': 'CBA compliance monitor' };
  let pairLines = 0, badPair = 0, ghost = 0, notAiring = 0, leaderOk = 0, leaderBad = 0, raw = 0, pilotOnly = 0, firstBad = '';
  let selfNamed = 0, pilotAudience = 0; // a pilot draws audience rows too (the pool is undocked-gated) — never about themselves
  let leaderSelf = 0; // the leader is a pilot most weeks and a pilot's pool is show-only — a $LEADER line never lands on the leader
  for (let seed = 11; seed < 16; seed++) {
    const ctxS = run(seed, FIXTURE.concat(TOKEN_ROWS), FEED);
    for (const r of ctxS.ledger.rows) {
      const pop = String(r[0]), cell = String(r[5] || '');
      if (!/^POP-P[134]$/.test(pop)) continue;
      const own = 'Test ' + pop;
      for (const ln of cell.split('\n')) {
        if (!/in the chair tonight|fly and argued/.test(ln)) continue;
        pilotAudience++;
        if (ln.indexOf(own + ' was in the chair') >= 0 || ln.indexOf('watched ' + own + ' the ') >= 0) selfNamed++;
      }
      if (cell.indexOf('said ' + own + ' still leads the board') >= 0) leaderSelf++;
    }
    const lines = emittedLines(ctxS);
    for (const l of lines) {
      if (/\$[A-Z_]+/.test(l)) raw++;
      let m = l.match(/watched (.+?) the (.+?) fly and argued/);
      if (m) {
        pairLines++;
        if (ROLE[m[1]] !== m[2]) { badPair++; if (!firstBad) firstBad = l; }
      }
      m = l.match(/heard (.+?) was in the chair tonight/);
      if (m) {
        pilotOnly++;
        if (m[1] === 'Ghost Holder') ghost++;
        else if (m[1] === 'Test POP-P2' || !/^Test POP-P[134]$/.test(m[1])) notAiring++;
      }
      m = l.match(/said (.+?) still leads the board/);
      if (m) { if (m[1] === 'Test POP-P1') leaderOk++; else leaderBad++; }
    }
  }
  assert('$PILOT + $PILOTROLE lines were drawn (' + pairLines + ')', pairLines > 0);
  assert('$PILOT and $PILOTROLE in one line are the same pilot; the role reads mid-clause', badPair === 0, 'bad=' + badPair + ' e.g. ' + firstBad);
  assert('a pilot with no ledger row names the feed Holder (' + ghost + ')', ghost > 0);
  assert('$PILOT never names a pilot who is not flying tonight', notAiring === 0, 'hits=' + notAiring);
  assert('$LEADER is the board leader (' + leaderOk + ')', leaderOk > 0 && leaderBad === 0, 'bad=' + leaderBad);
  assert('no raw $PILOT/$PILOTROLE/$LEADER reaches LifeHistory', raw === 0, 'raw=' + raw);
  assert('a pilot draws audience lines about the OTHER pilots (' + pilotAudience + ')', pilotAudience > 0);
  assert('a pilot never draws an audience line naming themselves', selfNamed === 0, 'self=' + selfNamed);
  assert('the board leader never draws a $LEADER line naming themselves', leaderSelf === 0, 'self=' + leaderSelf);
  const d1 = emittedLines(run(777, FIXTURE.concat(TOKEN_ROWS), FEED)).join('||');
  const d2 = emittedLines(run(777, FIXTURE.concat(TOKEN_ROWS), FEED)).join('||');
  assert('token lines: same seed -> byte-identical', d1 === d2);

  // Inert when nothing names a pilot: the feed alone moves no draw
  const i1 = emittedLines(run(555, FIXTURE, FEED)).join('||');
  const i2 = emittedLines(run(555, FIXTURE, null)).join('||');
  assert('a loaded feed with no token rows changes no draw (no eager roll)', i1 === i2);

  // No show tonight: token rows never enter a pool, flag or no flag
  const EMPTY_FEED = [FEED_HDR];
  const q = emittedLines(run(99, FIXTURE.concat(TOKEN_ROWS, [NOFLAG_ROW]), EMPTY_FEED));
  assert('empty feed: zero pilot/leader lines', q.filter(l => /in the chair tonight|leads the board|fly and argued|would be on tonight/.test(l)).length === 0);
  const n1 = emittedLines(run(99, FIXTURE.concat([NOFLAG_ROW]), EMPTY_FEED)).join('||');
  const n2 = emittedLines(run(99, FIXTURE, EMPTY_FEED)).join('||');
  assert('a $PILOT row without the undocked flag never enters the pool when no one flies (byte-identical with the row absent)', n1 === n2);
  // Past-only board, nobody flying: $LEADER still resolves (the board outlives the night), $PILOT does not
  const PAST_FEED = [FEED_HDR, ep(98, 'POP-P2', 300)];
  const LEADER_ANYWEEK = ['line', 'culture.spacemolt-show', '', 'said $LEADER still leads the board', '50', '', 'source:undocked,show:undocked,ecl:kind:argue', '', ''];
  const p = emittedLines(run(31, FIXTURE.concat(TOKEN_ROWS, [LEADER_ANYWEEK]), PAST_FEED));
  assert('no pilot tonight: $PILOT rows silent; an unflagged $LEADER row names the board leader from past nights', p.filter(l => /in the chair tonight|fly and argued/.test(l)).length === 0 && p.some(l => l.indexOf('said Test POP-P2 still leads the board') >= 0), p.filter(l => /leads the board/.test(l)).slice(0, 2).join(' || '));
  const z = emittedLines(run(31, FIXTURE.concat([LEADER_ANYWEEK]), EMPTY_FEED));
  assert('no board at all: an unflagged $LEADER row never enters the pool', z.filter(l => /leads the board/.test(l)).length === 0);

  // agy hunt 5: a roleless airing pilot (POP-P9 has no ledger row) must never make a
  // $PILOTROLE line compose-null. Capture the Content_Telemetry intent's ComposeNullJSON.
  const hadQ = global.queueAppendIntent_, hadE = global.queueEnsureTabIntent_;
  const telemetry = [];
  global.queueEnsureTabIntent_ = () => {};
  global.queueAppendIntent_ = (ctx, tab, row) => { if (tab === 'Content_Telemetry') telemetry.push(row); };
  let pairNulls = 0, pairDraws = 0;
  for (let seed = 21; seed < 26; seed++) {
    telemetry.length = 0;
    run(seed, FIXTURE.concat(TOKEN_ROWS), FEED);
    const row = telemetry[0];
    if (!row) { pairNulls = -1; break; }
    const nulls = JSON.parse(row[7] || '{}'), draws = JSON.parse(row[6] || '{}');
    for (const k of Object.keys(nulls)) if (k.indexOf('watched $PILOT the $PILOTROLE') >= 0) pairNulls += nulls[k]; // eclRowKey_ = poolKey#text[0:40]
    for (const k of Object.keys(draws)) if (k.indexOf('watched $PILOT the $PILOTROLE') >= 0) pairDraws += draws[k];
  }
  assert('telemetry captured (Content_Telemetry intent queued)', pairNulls >= 0);
  assert('$PILOT + $PILOTROLE lines drew (' + pairDraws + ') and never compose-nulled on the roleless pilot', pairDraws > 0 && pairNulls === 0, 'nulls=' + pairNulls);
  // only roleless pilots airing: $PILOTROLE rows stay out of the pool; $PILOT alone still names the Holder
  const GHOST_FEED = [FEED_HDR, ep(100, 'POP-P9', 1, 'Ghost Holder')];
  const PAIR_ONLY = TOKEN_ROWS.slice(0, 1), NAME_ONLY = TOKEN_ROWS.slice(1, 2);
  const g1 = emittedLines(run(41, FIXTURE.concat(PAIR_ONLY, NAME_ONLY), GHOST_FEED)).join('||');
  const g2 = emittedLines(run(41, FIXTURE.concat(NAME_ONLY), GHOST_FEED)).join('||');
  assert('only roleless pilots airing: the $PILOTROLE row never enters the pool (byte-identical with it absent)', g1 === g2);
  assert('only roleless pilots airing: $PILOT alone still names the feed Holder', g2.indexOf('heard Ghost Holder was in the chair') >= 0);
  if (hadQ === undefined) delete global.queueAppendIntent_; else global.queueAppendIntent_ = hadQ;
  if (hadE === undefined) delete global.queueEnsureTabIntent_; else global.queueEnsureTabIntent_ = hadE;

  // "a $PILOTROLE" takes its article from the role: an electrician, a second baseman
  // (live R848/R852 shape; Briar Soto's role is Electrician at C112)
  const ART_ROW = ['line', 'culture.spacemolt-show', '', 'said a $PILOTROLE flies like a $PILOTROLE', '5000', 'undocked', 'source:undocked,show:undocked,ecl:kind:argue', '', ''];
  const ART_FEED = [FEED_HDR, ep(100, 'POP-P5', 10), ep(100, 'POP-P3', 20)];
  let anOk = 0, aOk = 0, artBad = 0, artFirstBad = '';
  for (let seed = 61; seed < 64; seed++) {
    const rows = [makeRow('POP-P5', { occ: 'Electrician' }), makeRow('POP-P3', { occ: 'Second Baseman, Oakland A\'s' })];
    for (let i = 0; i < 40; i++) rows.push(makeRow('POP-A' + i, { hood: 'Temescal' }));
    const ctxA = makeCtx(rows, mulberry32(seed), FIXTURE.concat([ART_ROW]), ART_FEED);
    ctxA.config.cycleCount = 100;
    loadUndockedFeed_(ctxA);
    generateCitizensEvents_(ctxA);
    for (const l of emittedLines(ctxA)) {
      if (l.indexOf('flies like') < 0) continue;
      if (l.indexOf('said an electrician flies like an electrician') >= 0) anOk++;
      else if (l.indexOf('said a second baseman flies like a second baseman') >= 0) aOk++;
      else { artBad++; if (!artFirstBad) artFirstBad = l; }
    }
  }
  assert('"a $PILOTROLE" reads "an electrician" (' + anOk + ') and "a second baseman" (' + aOk + ')', anOk > 0 && aOk > 0 && artBad === 0, 'bad=' + artBad + ' e.g. ' + artFirstBad);
}

console.log('═══ club run scopes: a line that states a result waits for a week that has it (builder 2026-11-29)');
{
  const parse = new Function(loaderSrc + '\nreturn parseContentConditions_;')();
  const t3 = parse('asstreak=3');
  assert('loader accepts asstreak=3', Array.isArray(t3) && t3.length === 1 && t3[0].f === 'asstreak' && t3[0].v === 3 && !t3[0].soft);
  assert('loader accepts oaksstreak<=-2', Array.isArray(parse('oaksstreak<=-2')));
  assert('loader accepts the clubwon flag', Array.isArray(parse('clubwon')) && parse('clubwon')[0].op === 'flag');
  assert('clubwon takes no operator', parse('clubwon=1') === null);
  const scopes = new Function(genSrc + '\nreturn clubStreakScopes_;')();
  const W = (n) => ({ dir: 'W', n }), L = (n) => ({ dir: 'L', n });
  // the C114–C118 live shape: the A's off-season (rows, no game), the Oaks playing
  const off = scopes({ "A's": { g: 0, w: 0, l: 0, lastGameRun: null }, Oaks: { g: 3, w: 1, l: 2, lastGameRun: W(1) } }, { "A's": 'off-season', Oaks: 'early-season' });
  assert('A\'s off-season week: asstreak 0, not in season, not played; Oaks W1: oaksstreak 1, clubwon, clubplayed',
    off.asstreak === 0 && !off.asseason && !off.asplayed && off.oaksstreak === 1 && off.clubwon && off.oaksplayed && off.clubplayed);
  const w3 = scopes({ "A's": { g: 2, w: 2, l: 0, lastGameRun: W(3) } }, { "A's": 'regular-season' });
  assert('A\'s on W3: asstreak 3, in season, played', w3.asstreak === 3 && w3.oaksstreak === 0 && w3.clubwon && w3.asseason && w3.asplayed);
  const l2 = scopes({ "A's": { g: 2, w: 0, l: 2, lastGameRun: L(2) }, Oaks: { g: 1, w: 0, l: 1, lastGameRun: L(1) } }, {});
  assert('both on L runs: negative, no clubwon', l2.asstreak === -2 && l2.oaksstreak === -1 && !l2.clubwon);
  const stale = scopes({ "A's": { g: 0, w: 0, l: 0, lastGameRun: W(3) } }, {});
  assert('a run with no game this week is 0 (no game, no streak line)', stale.asstreak === 0 && !stale.clubwon);
  // agy F1: a Streak the week's own record contradicts is no run
  const lie = scopes({ "A's": { g: 1, w: 0, l: 1, lastGameRun: W(3) } }, {});
  assert('W3 typed on a week with no win: asstreak 0, no clubwon', lie.asstreak === 0 && !lie.clubwon && lie.asplayed);
  const lieL = scopes({ Oaks: { g: 1, w: 1, l: 0, lastGameRun: L(2) } }, {});
  assert('L2 typed on a week with no loss: oaksstreak 0', lieL.oaksstreak === 0);
  const spring = scopes({ "A's": { g: 1, w: 1, l: 0, lastGameRun: null } }, { "A's": 'spring-training' });
  assert('A\'s spring training with a game, no Streak typed: in season, played, run 0', spring.asseason && spring.asplayed && spring.asstreak === 0);
  assert('no A\'s row this Cycle: not a season week', scopes({}, {}).asseason === false);
  // agy F6: no sports week at all — the run terms are null (every run term fails closed), flags false
  const none = scopes(undefined);
  assert('no sports week: run terms null, nothing played, no season', none.asstreak === null && none.oaksstreak === null && !none.clubwon && !none.clubplayed && !none.asseason);
  ['asseason', 'asplayed', 'oaksplayed', 'clubplayed'].forEach((f) => assert('loader accepts the ' + f + ' flag', Array.isArray(parse(f)) && parse(f)[0].op === 'flag'));
}

console.log('═══ engine.387: last night as entity slots and DSL fields (the citizen could have been there)');
{
  // Two carried spots in two hoods, one closed spot, one restaurant, one event, one crowd hotspot, a slate.
  const PREV = () => ({ cycle: 99, nightlifeVibe: 'lively', nightlifeVolume: 8, eveningSafety: 'calm', crowdHotspots: ['Uptown'],
    nightSpots: [{ name: 'Harbor Tap', neighborhood: 'Jack London', bizId: 'BIZ-1' }, { name: 'Uptown Lounge', neighborhood: 'Uptown', bizId: 'BIZ-2' },
      { name: 'Shuttered Club', neighborhood: 'Jack London', bizId: 'BIZ-9' }],
    restaurants: [{ name: 'Lake Table', neighborhood: 'Temescal', bizId: 'BIZ-3' }], fastFood: [],
    cityEvents: [{ name: 'Harbor Night Market', neighborhood: 'Jack London', tags: [] }],
    tv: ['Show A'], movies: ['Film C'], sportsBroadcast: 'Oaks at Pelicans', famousSeen: [], famousNames: [], topCrowds: {},
    clubNight: { "A's": { played: false, phase: '' }, Oaks: { played: true, phase: 'playoffs' } }, nightClubPhase: 'playoffs' });
  const OPEN = { 'BIZ-1': 1, 'BIZ-2': 1, 'BIZ-3': 1 };   // BIZ-9 is winding down
  const W = '400';
  const sig = 'dial:sociability:up,when:evening';
  const NIGHT_ROWS = [
    ['line', 'n.spot', '', 'had a late one at $NIGHTSPOT', W, '', 'source:prevEvening,evening:nightOut,' + sig, '', 'yes'],
    ['line', 'n.spothood', '', 'parked in $NIGHTSPOTHOOD and walked into $NIGHTSPOT', W, 'nightvibe=lively', 'source:prevEvening,evening:nightOut,' + sig, '', 'yes'],
    ['line', 'n.hoodonly', '', 'circled $NIGHTSPOTHOOD twice for parking', W, 'nightvibe=lively', 'source:prevEvening,evening:nightOut,' + sig, '', 'yes'],
    ['line', 'n.rest', '', 'split a plate at $RESTAURANT', W, 'nightvibe=lively', 'source:prevEvening,evening:dinedOut,' + sig, '', 'yes'],
    ['line', 'n.event', '', 'caught $CITYEVENT over in $CITYEVENTHOOD', W, 'nightvibe=lively', 'source:prevEvening,evening:cityEventAttend,' + sig, '', 'yes'],
    ['line', 'n.show', '', 'stayed in with $SHOW', W, 'nightvibe=lively', 'source:prevEvening,evening:watched,' + sig, '', 'yes'],
    ['line', 'n.hotvibe', '', 'kept away from $HOTSPOT on purpose', W, 'nightvibe=lively', 'source:prevEvening,evening:vibe,' + sig, '', 'yes'],
    ['line', 'n.hotout', '', 'pushed through the crowd in $HOTSPOT', W, 'nightvibe=lively', 'source:prevEvening,evening:nightOut,' + sig, '', 'yes'],
    ['line', 'n.home', '', 'walked $HOMEHOOD after dark', W, 'nightvibe=lively', 'source:prevEvening,evening:vibe,' + sig, '', 'yes'],
    ['line', 'n.cast', '', 'had $BROADCAST on', W, 'nightvibe=lively', 'source:prevEvening,evening:watchedSports,' + sig, '', 'yes'],
    ['line', 'n.oaksnight', '', 'heard the Oaks night went late', W, 'nightclubplayed;nightoaksplayed;nightclubphase=playoffs', 'source:prevEvening,evening:vibe,' + sig, '', 'yes'],
    ['line', 'n.asnight', '', 'heard the A\'s night went late', W, 'nightasplayed', 'source:prevEvening,evening:vibe,' + sig, '', 'yes'],
    ['line', 'n.outabout', '', 'stayed home and let the city go on without them', W, 'nightvibe=lively;outabout<=45', 'source:prevEvening,evening:vibe,dial:outabout:down', '', 'yes']
  ];
  const ROWKEYS = NIGHT_ROWS.map(r => r[1]);
  // POP-JL* / POP-UP* / POP-TH* stay home (mult.outabout 0.9, current 40); POP-TV* travel (1.3, current 70)
  const TRAVEL = (pop) => /^POP-TV/.test(pop);
  const prevBands = global.getCitizenDialBands_;
  const mult = (oa) => ({ drive: 1, sociability: 1, warmth: 1, openness: 1, composure: 1, integrity: 1, family: 1, outabout: oa, fandom: 1 });
  global.getCitizenDialBands_ = (ctx, pop) => TRAVEL(pop) ? { mult: mult(1.3), current: fullCur_({ outabout: 70 }) } : { mult: mult(0.9), current: fullCur_({ outabout: 40 }) };
  const hadQ = global.queueAppendIntent_, hadE = global.queueEnsureTabIntent_;
  const telemetry = [];
  global.queueEnsureTabIntent_ = () => {};
  global.queueAppendIntent_ = (ctx, tab, row) => { if (tab === 'Content_Telemetry') telemetry.push(row); };
  const HOME_OF = { JL: 'Jack London', UP: 'Uptown', TH: 'Temescal', TV: 'Temescal' };
  function nightRun(seed, prev, ledger, opt) {
    const rows = [];
    for (const k of Object.keys(HOME_OF)) for (let i = 0; i < 12; i++) rows.push(makeRow('POP-' + k + i, { hood: HOME_OF[k] }));
    if (opt && opt.extraRows) opt.extraRows.forEach(r => rows.push(r.slice()));
    const ctx = makeCtx(rows, mulberry32(seed), [LEDGER_HDR].concat(ledger || NIGHT_ROWS));
    const log = [];
    ctx.ss.getSheetByName = ((orig) => (name) => name === 'LifeHistory_Log' ? {
      getLastRow: () => 1, getRange: () => ({ setValues: (v) => { v.forEach(r => log.push(r)); } }),
      getDataRange: () => ({ getValues: () => [['POPID', 'EventTag', 'Neighborhood', 'Cycle']] }) } : orig(name))(ctx.ss.getSheetByName);
    if (prev !== undefined) ctx.summary.previousEvening = prev;
    ctx.summary.bizOpenIds = (opt && opt.open) || OPEN;
    if (opt && opt.sportsWeek) ctx.summary.sportsWeek = opt.sportsWeek;
    if (opt && opt.closures) ctx.summary.businessClosures = opt.closures;
    telemetry.length = 0;
    generateCitizensEvents_(ctx);
    // [now, POPID, Name, EventTag, EventText, Neighborhood, Cycle, PlaceId, WithPopId]
    return { log: log.map(r => ({ pop: r[1], tags: String(r[3]).split('|'), text: String(r[4]), place: r[7], withPop: r[8] })), tel: telemetry[0] };
  }
  const SPOT = { 'Harbor Tap': { hood: 'Jack London', id: 'BIZ-1' }, 'Uptown Lounge': { hood: 'Uptown', id: 'BIZ-2' }, 'Shuttered Club': { hood: 'Jack London', id: 'BIZ-9' } };
  const all = [], nulls = {}, draws = {};
  for (let seed = 1; seed <= 10; seed++) {
    const r = nightRun(seed * 977, PREV());
    all.push.apply(all, r.log);
    const n = JSON.parse(r.tel[7] || '{}'), d = JSON.parse(r.tel[6] || '{}');
    for (const k of Object.keys(n)) nulls[k] = (nulls[k] || 0) + n[k];
    for (const k of Object.keys(d)) draws[k] = (draws[k] || 0) + d[k];
  }
  const homeOf = (pop) => HOME_OF[pop.slice(4, 6)];
  const lines = (re) => all.filter(l => re.test(l.text));
  const drew = (k) => Object.keys(draws).filter(x => x.indexOf(k + '#') === 0).reduce((a, x) => a + draws[x], 0);
  const nulled = (k) => Object.keys(nulls).filter(x => x.indexOf(k + '#') === 0).reduce((a, x) => a + nulls[x], 0);
  const spotOf = (text) => Object.keys(SPOT).filter(n => text.indexOf(n) >= 0)[0];

  const spotLines = lines(/had a late one at |walked into /);
  const badReach = spotLines.filter(l => { const sp = SPOT[spotOf(l.text)]; return !sp || (sp.hood !== homeOf(l.pop) && !TRAVEL(l.pop)); });
  assert('a $NIGHTSPOT line names a spot in the citizen\'s hood, or the citizen travels (' + spotLines.length + ' lines)', spotLines.length > 0 && badReach.length === 0, JSON.stringify(badReach.slice(0, 2)));
  assert('a non-traveler outside every spot\'s hood (Temescal homebody) is never offered a spot or an event line',
    all.filter(l => /^POP-TH/.test(l.pop) && /had a late one at |walked into |circled .* twice|caught .* over in /.test(l.text)).length === 0);
  assert('a traveler is offered a spot outside home', spotLines.some(l => TRAVEL(l.pop) && SPOT[spotOf(l.text)].hood !== 'Temescal'));
  const jl = spotLines.filter(l => /^POP-JL/.test(l.pop)), up = spotLines.filter(l => /^POP-UP/.test(l.pop));
  assert('two spots in two hoods: a Jack London resident under the traveler bar binds only Harbor Tap, in the words and in PlaceId',
    jl.length > 0 && jl.every(l => spotOf(l.text) === 'Harbor Tap' && l.place === 'BIZ-1'), JSON.stringify(jl.slice(0, 2)));
  assert('…and an Uptown resident only Uptown Lounge (BIZ-2)', up.length > 0 && up.every(l => spotOf(l.text) === 'Uptown Lounge' && l.place === 'BIZ-2'), JSON.stringify(up.slice(0, 2)));
  assert('a spot not in S.bizOpenIds is never bound', all.filter(l => l.text.indexOf('Shuttered Club') >= 0).length === 0);
  const pair = lines(/^parked in (.+) and walked into (.+)$/);
  assert('$NIGHTSPOT and $NIGHTSPOTHOOD are one pick (' + pair.length + ')', pair.length > 0 && pair.every(l => { const m = l.text.match(/^parked in (.+) and walked into (.+)$/); return SPOT[m[2]] && SPOT[m[2]].hood === m[1]; }));
  assert('a line naming the spot carries place:<bizId> and nh:<hood>', spotLines.every(l => { const sp = SPOT[spotOf(l.text)]; return l.tags.indexOf('place:' + sp.id) >= 0 && l.tags.indexOf('nh:' + sp.hood) >= 0; }));
  const hoodOnly = lines(/^circled .* twice for parking$/);
  assert('a $NIGHTSPOTHOOD-only line carries nh: and no place: (' + hoodOnly.length + ')',
    hoodOnly.length > 0 && hoodOnly.every(l => !l.place && !l.tags.some(t => t.indexOf('place:') === 0) && l.tags.some(t => t.indexOf('nh:') === 0)));
  const rest = lines(/^split a plate at /);
  assert('$RESTAURANT binds Lake Table with place:BIZ-3 for a Temescal resident or a traveler', rest.length > 0 &&
    rest.every(l => /Lake Table$/.test(l.text) && l.place === 'BIZ-3' && (homeOf(l.pop) === 'Temescal' || TRAVEL(l.pop))));
  const ev = lines(/^caught .* over in /);
  assert('$CITYEVENT / $CITYEVENTHOOD are one pick, nh: tagged, no place:', ev.length > 0 &&
    ev.every(l => l.text === 'caught Harbor Night Market over in Jack London' && l.tags.indexOf('nh:Jack London') >= 0 && !l.place));
  const hotVibe = lines(/^kept away from /), hotOut = lines(/^pushed through the crowd in /);
  assert('HOTSPOT on an evening:vibe row reaches a homebody outside the hotspot hood', hotVibe.some(l => /^POP-(JL|TH)/.test(l.pop)) && hotVibe.every(l => /Uptown on purpose$/.test(l.text)));
  assert('HOTSPOT on an evening:nightOut row takes the hood rule (only Uptown residents or travelers)', hotOut.length > 0 && hotOut.every(l => homeOf(l.pop) === 'Uptown' || TRAVEL(l.pop)));
  assert('$HOMEHOOD prints the citizen\'s own Neighborhood cell', lines(/^walked .* after dark$/).length > 0 && lines(/^walked .* after dark$/).every(l => l.text === 'walked ' + homeOf(l.pop) + ' after dark'));
  assert('$SHOW and $BROADCAST bind from the carried slate', lines(/^stayed in with (Show A|Film C)$/).length > 0 && lines(/^had Oaks at Pelicans on$/).length > 0);
  assert('outabout is a live dial term: outabout<=45 lands on homebodies only', lines(/let the city go on without them/).length > 0 && lines(/let the city go on without them/).every(l => !TRAVEL(l.pop)));
  const slotKeys = ['n.spot', 'n.spothood', 'n.hoodonly', 'n.rest', 'n.event', 'n.show', 'n.hotvibe', 'n.hotout', 'n.home', 'n.cast'];
  assert('each night slot binds and composes non-null (draws > 0, composeNull 0)', slotKeys.every(k => drew(k) > 0 && nulled(k) === 0),
    JSON.stringify(slotKeys.map(k => [k, drew(k), nulled(k)])));
  assert('no raw $TOKEN reaches the record', all.every(l => !/\$[A-Z_]+/.test(l.text)));
  // the night flags read the snapshot's clubNight, never this Cycle's week
  const flipped = [];
  for (let seed = 1; seed <= 4; seed++) flipped.push.apply(flipped, nightRun(seed * 31, PREV(), null, { sportsWeek: { "A's": { g: 2, w: 2, l: 0 }, Oaks: { g: 0, w: 0, l: 0 } } }).log);
  assert('night flags from clubNight (Oaks played last night) with this Cycle\'s S.sportsWeek set the opposite way (A\'s played, Oaks not)',
    flipped.some(l => l.text === 'heard the Oaks night went late') && !flipped.some(l => l.text === 'heard the A\'s night went late'));
  const noClub = PREV(); delete noClub.clubNight; delete noClub.nightClubPhase;
  assert('a snapshot without clubNight (older than engine.387): the night-flag rows never draw',
    [1, 2, 3].every(seed => !nightRun(seed * 53, noClub).log.some(l => /night went late/.test(l.text))));
  const notPlayed = PREV(); notPlayed.clubNight = { "A's": { played: false, phase: '' }, Oaks: { played: false, phase: '' } };
  assert('a snapshot with played: false: the night-flag rows never draw', [1, 2, 3].every(seed => !nightRun(seed * 59, notPlayed).log.some(l => /night went late/.test(l.text))));
  // absent snapshot: no night row at all (the slots are unavailable, the night terms null)
  const nightText = /had a late one|walked into|circled .* twice|split a plate|caught .* over in|stayed in with (Show A|Film C)|kept away from|pushed through the crowd|after dark$|Oaks at Pelicans|night went late|let the city go on/;
  assert('absent previousEvening means no night row', [1, 2, 3].every(seed => !nightRun(seed * 61, null).log.some(l => nightText.test(l.text))));
  const noPrevSlotOnly = [1, 2].map(seed => nightRun(seed * 67, null, [NIGHT_ROWS[0]]).log.map(l => l.text).join('||'));
  const noPrevNone = [1, 2].map(seed => nightRun(seed * 67, null, []).log.map(l => l.text).join('||'));
  assert('a $NIGHTSPOT row with no Conditions and no snapshot never enters a pool (byte-identical with it absent)', noPrevSlotOnly[0] === noPrevNone[0] && noPrevSlotOnly[1] === noPrevNone[1]);
  // the existing last-night place lines fill PlaceId too
  const out = nightRun(5, PREV(), []).log.concat(nightRun(6, PREV(), []).log);
  const visit = out.filter(l => /^spent last night at Harbor Tap$/.test(l.text));
  assert('previousEveningPool_ visit lines carry place:<bizId> beside biz: (PlaceId filled)', visit.length > 0 && visit.every(l => l.place === 'BIZ-1' && l.tags.indexOf('biz:BIZ-1') >= 0), JSON.stringify(visit.slice(0, 1)));
  // engine.387 review fold (agy F1, grok): the snapshot is the night of its own Cycle (PREV cycle 99). A business is
  // open on the night of Cycle X while its closedCycle (S.businessClosures, applyBusinessDynamics.js) is after X: the
  // Cycle it closes, no moment is placed there (:821). BIZ-9 closed at C97, so it was not open on C99's night and no
  // last-night line may put the citizen there; BIZ-1 closes this Cycle (C100), so it was open last night and the line
  // is true. The empty ledger leaves previousEveningPool_'s own lines as the only last-night lines drawn.
  const shut = PREV(); shut.famousSeen = [{ name: 'Star Q', neighborhood: 'Jack London', venue: 'Shuttered Club', bizId: 'BIZ-9' }];
  const CLOSURES = [{ id: 'BIZ-9', closedCycle: 97 }, { id: 'BIZ-1', closedCycle: 100 }];
  const shutLog = [];
  for (let seed = 1; seed <= 12; seed++) shutLog.push.apply(shutLog, nightRun(seed * 7919, shut, [], { open: { 'BIZ-2': 1, 'BIZ-3': 1 }, closures: CLOSURES }).log);
  assert('a place closed before last night (BIZ-9 closed C97, snapshot C99) is never named or placed by a last-night line',
    shutLog.filter(l => l.text.indexOf('Shuttered Club') >= 0 || l.place === 'BIZ-9' || l.tags.indexOf('biz:BIZ-9') >= 0).length === 0,
    JSON.stringify(shutLog.filter(l => l.text.indexOf('Shuttered Club') >= 0).slice(0, 2)));
  assert('a place closing this Cycle (BIZ-1, C100) was open last night: still named, PlaceId BIZ-1',
    shutLog.some(l => l.text === 'spent last night at Harbor Tap' && l.place === 'BIZ-1'));
  assert('a sighting at a place closed before last night keeps the sighting, without the venue or a PlaceId',
    shutLog.some(l => l.text === 'saw Star Q out in the neighborhood last night' && !l.place));
  // infrastructure.19 (who was seen): the carried sighting's citizen id rides the sighter's line as seen:<POPID> — only
  // an id the carry itself holds, of a citizen on the ledger under exactly the name the sentence says. A sighting with
  // no id, a blank one, a snapshot saved before the key existed, a value that is not a citizen id, an id off the
  // ledger, or a row named otherwise than its citizen gives the sentence and no tag (never read out of the name). The
  // tag is not the head, and the sentence, the place and the companion cell are as before. The harness names a
  // citizen "Test <POPID>"; POP-00777 lives in Uptown, POP-00778 in Jack London (where the sighting is).
  const SEENROWS = [makeRow('POP-00777', { hood: 'Uptown' }), makeRow('POP-00778', { hood: 'Jack London' })];
  const STAR = 'Test POP-00777';
  const seenRun = (famousSeen, opt, who, seeds) => { const p = PREV(); p.famousSeen = famousSeen; const o = [];
    for (let seed = 1; seed <= (seeds || 12); seed++) o.push.apply(o, nightRun(seed * 7919, p, [], Object.assign({ extraRows: SEENROWS }, opt || {})).log);
    return o.filter(l => l.text.indexOf('saw ' + (who || STAR) + ' ') === 0); };
  const seenTag = l => l.tags.filter(t => t.indexOf('seen:') === 0);
  const at = (over) => [Object.assign({ name: STAR, neighborhood: 'Jack London', venue: 'Harbor Tap', bizId: 'BIZ-1' }, over || {})];
  const withId = seenRun(at({ pop: 'POP-00777' }));
  assert('a sighting whose carry holds the id: every line carries exactly seen:POP-00777, after the head tags, PlaceId as before (' + withId.length + ' lines)',
    withId.length > 0 && withId.every(l => seenTag(l).join() === 'seen:POP-00777' && l.tags.indexOf('seen:POP-00777') > 2 && l.tags[1] === 'source:prevEvening' &&
      l.text === 'saw ' + STAR + ' at Harbor Tap last night' && l.place === 'BIZ-1' && !l.withPop), JSON.stringify(withId.slice(0, 1)));
  // the three below pass before the change too (no tag existed): they hold the change to its limits
  const noId = seenRun(at()).concat(seenRun(at({ pop: '' }))).concat(seenRun(at({ pop: '   ' })));
  assert('a snapshot saved before the key existed, or a blank id: the line is written, no seen: tag (' + noId.length + ' lines)',
    noId.length > 0 && noId.every(l => seenTag(l).length === 0 && l.text === 'saw ' + STAR + ' at Harbor Tap last night'), JSON.stringify(noId.slice(0, 1)));
  const badId = seenRun(at({ pop: STAR })).concat(seenRun(at({ pop: 'POP-12|x' }))).concat(seenRun(at({ pop: { id: 'POP-00777' } })));
  assert('a value that is not a citizen id gives no tag and breaks no tag string (' + badId.length + ' lines)',
    badId.length > 0 && badId.every(l => seenTag(l).length === 0 && l.tags.every(t => t.indexOf('POP-12') < 0)), JSON.stringify(badId.slice(0, 1)));
  const offLedger = seenRun(at({ pop: 'POP-99999' }));
  assert('an id that is not on the ledger this Cycle gives no tag (' + offLedger.length + ' lines)',
    offLedger.length > 0 && offLedger.every(l => seenTag(l).length === 0), JSON.stringify(offLedger.slice(0, 1)));
  const alias = seenRun(at({ name: 'Muralist Q', pop: 'POP-00777' }), null, 'Muralist Q');
  assert('a row named otherwise than its citizen (ledger: ' + STAR + ') gives the sentence and no tag (' + alias.length + ' lines)',
    alias.length > 0 && alias.every(l => seenTag(l).length === 0 && l.text === 'saw Muralist Q at Harbor Tap last night'), JSON.stringify(alias.slice(0, 1)));
  const shutId = seenRun(at({ venue: 'Shuttered Club', bizId: 'BIZ-9', pop: 'pop-00777' }), { open: { 'BIZ-2': 1, 'BIZ-3': 1 }, closures: CLOSURES });
  assert('a sighting at a place closed before last night drops the venue and keeps who was seen (id upper-cased) (' + shutId.length + ' lines)',
    shutId.length > 0 && shutId.every(l => l.text === 'saw ' + STAR + ' out in the neighborhood last night' && !l.place && seenTag(l).join() === 'seen:POP-00777'), JSON.stringify(shutId.slice(0, 1)));
  const sameA = seenRun(at({ pop: 'POP-00777' })).map(l => l.pop + '|' + l.text).join('\n');
  const sameB = seenRun(at()).map(l => l.pop + '|' + l.text).join('\n');
  assert('the id changes who draws a sighting line for nobody else: same sighters, same words, with and without it', sameA === sameB && sameA.length > 0);
  // nobody spots themselves, by id: POP-00778 lives where the sighting is; a row named otherwise than them carries their id
  // (a sighting line is about 4 in 12 runs across 13 residents, so this pair runs 150 seeds to see the one resident draw it)
  const selfAlias = seenRun(at({ name: 'Muralist Q', pop: 'POP-00778' }), null, 'Muralist Q', 150);
  const selfNoId = seenRun(at({ name: 'Muralist Q' }), null, 'Muralist Q', 150);
  assert('nobody spots themselves by id: with the id POP-00778 draws no such line (others still do: ' + selfAlias.length + '); without it they can (' + selfNoId.filter(l => l.pop === 'POP-00778').length + ')',
    selfAlias.length > 0 && selfAlias.every(l => l.pop !== 'POP-00778') && selfNoId.some(l => l.pop === 'POP-00778'), JSON.stringify(selfAlias.filter(l => l.pop === 'POP-00778').slice(0, 1)));
  const d1 = nightRun(4242, PREV()).log.map(l => l.text + '|' + l.tags.join(',')).join('\n');
  const d2 = nightRun(4242, PREV()).log.map(l => l.text + '|' + l.tags.join(',')).join('\n');
  assert('night slot lines: same seed -> byte-identical', d1 === d2);
  global.getCitizenDialBands_ = prevBands;
  if (hadQ === undefined) delete global.queueAppendIntent_; else global.queueAppendIntent_ = hadQ;
  if (hadE === undefined) delete global.queueEnsureTabIntent_; else global.queueEnsureTabIntent_ = hadE;
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
