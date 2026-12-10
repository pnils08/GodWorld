/**
 * conductEngine.test.js — measured verification of the engine.32 T7 moral-test
 * engine (phase05-citizens/runConductEngine.js). Distribution checks, not
 * assertions-by-eye: saints never commit, deep-negative integrity commits at
 * the laddered rate, the LIMIT binds, the crime-spike counterweight leans
 * positive, and no-DialState citizens are untouched (inert pre-deploy).
 *
 * Engine file has no module.exports (Apps Script global style) — loaded via
 * new Function(src) with the global surface stubbed.
 *
 * Run: node scripts/conductEngine.test.js
 */

const fs = require('fs');
const path = require('path');

// --- inject the Apps Script global surface ---
global.Logger = { log() {} };
const E = require('../utilities/citizenMemory.js');
Object.keys(E).forEach(k => { global[k] = E[k]; });
const M = require('../utilities/citizenDialMap.js');
global.nudgesForEvent_ = M.nudgesForEvent_;
global.baseTag_ = M.baseTag_;
const C = require('../utilities/compressLifeHistory.js');
global.getCitizenDialBands_ = C.getCitizenDialBands_;
global.conductCohortRow_ = C.conductCohortRow_; // engine.272 shared cohort predicate
// inWorldStamp_ lives in phase01 advanceSimulationCalendar.js (not loaded here)
global.inWorldStamp_ = (ctx) => 'C' + ((ctx && ctx.config && ctx.config.cycleCount) || 0);

global.Utilities = { formatDate: () => 'STAMP' };
global.Session = { getScriptTimeZone: () => 'UTC' };

let appended = [];
global.queueAppendIntent_ = (ctx, sheet, rowArr) => { appended.push({ sheet, rowArr }); };

// deterministic rng — mulberry32, reseeded per trial
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rngImpl = mulberry32(1);
global.safeRand_ = () => rngImpl;

// engine.164: only the calendar's two sim-year functions ride into this sandbox (the whole file would shadow the stubs above)
const simYearSrc_ = () => { const s = fs.readFileSync(path.resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8'); return s.match(/function simYearFromCycle_[\s\S]*?\n}\n/)[0] + s.match(/function simYearOf_[\s\S]*?\n}\n/)[0]; };
const src = simYearSrc_() + fs.readFileSync(path.resolve(__dirname, '../utilities/workLines.js'), 'utf8') + fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/runConductEngine.js'), 'utf8');
const runConductEngine_ = new Function(src + '\nreturn runConductEngine_;')();

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

function dialState(overrides) {
  const c = global.newCitizen_();
  Object.keys(overrides).forEach(k => { c.base[k] = overrides[k]; });
  return C.serializeDialState_(c);
}

const HEADERS = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'UNI (y/n)', 'MED (y/n)', 'CIV (y/n)',
  'LifeHistory', 'LastUpdated', 'Neighborhood', 'BirthYear', 'DialState'];

function makeRow(popId, ds, opts) {
  opts = opts || {};
  return [popId, 'Test', popId, opts.tier || 3, 'ENGINE', 'n', 'n', 'n',
    '', '', 'Temescal', opts.birthYear || 1990, ds];
}

function makeCtx(rows, opts) {
  opts = opts || {};
  return {
    now: new Date(0),
    config: {},
    summary: {
      absoluteCycle: 100,
      economicMood: opts.econMood || 50,
      crimeMetrics: opts.crimePressure
        ? { cityWide: { avgPropertyCrime: opts.crimePressure, avgViolentCrime: opts.crimePressure } }
        : undefined
    },
    ledger: { headers: HEADERS.slice(), rows, dirty: false }
  };
}

// run N independent single-citizen cycles, return tag counts
function trials(n, ds, opts) {
  const counts = { Resisted: 0, BoundaryKept: 0, BoundaryCompromised: 0, 'Transgression-Petty': 0, 'Transgression-Serious': 0, 'Transgression-Grave': 0, total: 0 };
  for (let i = 0; i < n; i++) {
    rngImpl = mulberry32(i + 7);
    const ctx = makeCtx([makeRow('POP-T' + i, ds, opts)], opts);
    runConductEngine_(ctx);
    const evs = ctx.summary.conductEvents || [];
    for (const ev of evs) { counts[ev.tag]++; counts.total++; }
  }
  return counts;
}

console.log('═══ T7 Section 1 — inert pre-deploy + eligibility gates');
{
  appended = [];
  const noDial = trials(3000, '');
  assert('1.1 no DialState -> ZERO conduct events (inert pre-deploy)', noDial.total === 0, JSON.stringify(noDial));

  const youth = trials(3000, dialState({ integrity: 10 }), { birthYear: 2030 });
  assert('1.2 age<16 -> ZERO conduct events', youth.total === 0, JSON.stringify(youth));

  rngImpl = mulberry32(3);
  const t5ctx = makeCtx([makeRow('POP-T5', dialState({ integrity: 10 }), { tier: 5 })]);
  // tier-5 row: eligibility requires tier 3/4
  t5ctx.ledger.rows[0][3] = 5;
  runConductEngine_(t5ctx);
  assert('1.3 non-T3/4 -> skipped', (t5ctx.summary.conductEvents || []).length === 0);
}

console.log('═══ engine.391 — a charge or a slip is a fact a scandal can carry');
{
  const run391 = new Function(src + fs.readFileSync(path.resolve(__dirname, '../phase07-evening-media/citizenScandal.js'), 'utf8') + '\nreturn runConductEngine_;')();
  const seen = { setback: 0, lapse: 0, wrong: 0 };
  for (const integ of [10, 40, 60]) {
    for (let i = 0; i < 1500; i++) {
      rngImpl = mulberry32(i + 391);
      const ctx = makeCtx([makeRow('POP-S' + i, dialState({ integrity: integ }))]);
      run391(ctx);
      const ev = (ctx.summary.conductEvents || [])[0];
      const fx = (ctx.summary.scandalFacts || {})['POP-S' + i] || [];
      const want = !ev ? null : (/^Transgression-/.test(ev.tag) ? 'setback' : (ev.tag === 'BoundaryCompromised' ? 'lapse' : null));
      if (want === null ? fx.length !== 0 : (fx.length !== 1 || fx[0].kind !== want)) seen.wrong++;
      else if (want) seen[want]++;
    }
  }
  assert('391.1 every Transgression records a setback fact, every BoundaryCompromised a lapse, every kept / resisted test none',
    seen.wrong === 0 && seen.setback > 0 && seen.lapse > 0, JSON.stringify(seen));
}

console.log('═══ T7 Section 2 — the integrity ladder (commit odds + severity, measured)');
{
  const saint = trials(6000, dialState({ integrity: 90 }));
  assert('2.1 saint (band +2): moral tests DO fire', saint.total > 20, 'fired ' + saint.total);
  assert('2.2 saint: ZERO transgressions (the crime door is shut: crimeReach 0)',
    saint['Transgression-Petty'] + saint['Transgression-Serious'] + saint['Transgression-Grave'] === 0,
    JSON.stringify(saint));
  // engine.201 ruling 3: a citizen the crime ladder cannot reach resolves as BoundaryKept / BoundaryCompromised
  assert('2.3 saint: every resolution is an ordinary boundary test, slips rare (~5%)', saint.BoundaryKept + saint.BoundaryCompromised === saint.total && saint.BoundaryCompromised / saint.total < 0.08, JSON.stringify(saint));

  // accessor contract (getCitizenDialBands_ crimeReach): a share off the integrity number —
  // 0 at 30 and up, 0.5 at 20, 1 at 10. Integrity 50 and 30 never commit.
  const neutral = trials(6000, dialState({}));            // integrity 50 -> band 0
  const midLow = trials(6000, dialState({ integrity: 30 })); // crimeReach 0 -> still unreachable
  const outlaw = trials(6000, dialState({ integrity: 10, composure: 10 })); // crimeReach 1 -> commitP .75
  const quarter = trials(6000, dialState({ integrity: 25 })); // crimeReach 0.25
  const commitShare = c => (c.total ? (c['Transgression-Petty'] + c['Transgression-Serious'] + c['Transgression-Grave']) / c.total : 0);
  const slipShare = c => (c.total ? c.BoundaryCompromised / c.total : 0);
  assert('2.9 ruling 3: neutral citizens slip ~25% of ordinary tests', slipShare(neutral) > 0.2 && slipShare(neutral) < 0.3, slipShare(neutral).toFixed(3));
  assert('2.10 ruling 3: slip odds order by integrity band (-1 > 0 > +2)', slipShare(midLow) > slipShare(neutral) && slipShare(neutral) > slipShare(saint), [slipShare(midLow), slipShare(neutral), slipShare(saint)].map(v => v.toFixed(3)).join(' '));
  assert('2.11 crime-reachable citizens never take the ordinary-slip path', outlaw.BoundaryCompromised === 0 && outlaw.BoundaryKept === 0, JSON.stringify(outlaw));
  assert('2.4 neutral (integrity 50): ZERO commits — the crime door is shut',
    commitShare(neutral) === 0 && neutral.total > 20, commitShare(neutral).toFixed(3) + ' of ' + neutral.total);
  assert('2.4b integrity 30: ZERO commits — the crime door opens under 30 (engine.349 Task 14: a share, 0 at 30, half at 20, whole at 10)',
    commitShare(midLow) === 0 && midLow.total > 20, commitShare(midLow).toFixed(3) + ' of ' + midLow.total);
  {
    // engine.349 Task 14, measured: integrity 25 commits about 0.15 of its tests, resists about 0.10, and the rest are ordinary boundary tests
    const n = quarter.total, cs = commitShare(quarter), rs = quarter.Resisted / n, bs = (quarter.BoundaryKept + quarter.BoundaryCompromised) / n;
    assert('2.4c integrity 25, measured: commits ~0.15 (0.08-0.24), Resisted ~0.10 (0.04-0.18), boundary tests ~0.75 (0.62-0.86)',
      n > 20 && cs > 0.08 && cs < 0.24 && rs > 0.04 && rs < 0.18 && bs > 0.62 && bs < 0.86, [n, cs.toFixed(3), rs.toFixed(3), bs.toFixed(3)].join(' '));
  }
  assert('2.5 integrity 10 commit share ~0.75 (>0.6 measured)',
    commitShare(outlaw) > 0.6, commitShare(outlaw).toFixed(3) + ' of ' + outlaw.total);
  assert('2.6 ladder orders: 10 commits most, 25 some, 30 none', commitShare(outlaw) > commitShare(quarter) && commitShare(quarter) > commitShare(midLow));
  assert('2.7 outlaw severity ladder reaches past Petty',
    outlaw['Transgression-Serious'] + outlaw['Transgression-Grave'] > 0, JSON.stringify(outlaw));
  assert('2.8 Petty stays the most common transgression (no grave-spam)',
    outlaw['Transgression-Petty'] > outlaw['Transgression-Grave'], JSON.stringify(outlaw));
}

console.log('═══ T7 Section 3 — the RimWorld counterweight (crime spike -> lean positive)');
{
  const calm = trials(8000, dialState({ integrity: 10 }), { crimePressure: 50 });
  const spike = trials(8000, dialState({ integrity: 10 }), { crimePressure: 80 });
  assert('3.1 spike fires FEWER tests (rate ×0.7)', spike.total < calm.total, spike.total + ' vs ' + calm.total);
  const commitShare = c => (c.total ? (c['Transgression-Petty'] + c['Transgression-Serious'] + c['Transgression-Grave']) / c.total : 0);
  assert('3.2 spike commit share drops (×0.6 — resilience, no cohort darkening)',
    commitShare(spike) < commitShare(calm),
    commitShare(spike).toFixed(3) + ' vs ' + commitShare(calm).toFixed(3));
}

console.log('═══ T7 Section 4 — caps, write path, dial-loop closure');
{
  // 400 deep-negative citizens, one cycle: LIMIT must bind
  rngImpl = mulberry32(42);
  const rows = [];
  for (let i = 0; i < 400; i++) rows.push(makeRow('POP-L' + i, dialState({ integrity: 10 })));
  appended = [];
  const ctx = makeCtx(rows);
  runConductEngine_(ctx);
  const evs = ctx.summary.conductEvents || [];
  assert('4.1 LIMIT binds: <=3 resolutions across 400 eligible citizens', evs.length <= 3 && evs.length > 0, String(evs.length));
  assert('4.2 ledger marked dirty when events landed', ctx.ledger.dirty === true);
  assert('4.3 every event queued one LifeHistory_Log append', appended.length === evs.length);
  assert('4.4 append rowArr[3] carries the exact eventTag', appended.every((a, i) => a.rowArr[3] === evs[i].tag));

  // memory line format on the row + tag must be a real DIAL_MAP key
  const iLife = HEADERS.indexOf('LifeHistory');
  const touched = ctx.ledger.rows.filter(r => r[iLife]);
  assert('4.5 memory line lands as "C<cycle> — [Tag] text"', touched.length > 0 && /^C\d+ — \[[A-Za-z-]+\] .+/.test(touched[0][iLife]), touched[0] && touched[0][iLife]);
  const tagsUsed = evs.map(e => e.tag);
  const nudgeMoves = tagsUsed.every(t => {
    const fx = M.nudgesForEvent_(t, 1, '');
    return fx && typeof fx.integrity === 'number' && fx.integrity !== 0;
  });
  assert('4.6 every emitted tag resolves to an integrity-moving nudge in citizenDialMap (loop closes)', nudgeMoves, JSON.stringify(tagsUsed));
}

// engine.201 W2 regression: force real resolution draws at each ordinary slip boundary.
{
  function w2Resolve(integrity, composure, resolve, ctxOpts) {
    const sequence = [0, resolve, 0.99, 0.5]; let draws = 0;
    rngImpl = () => sequence[draws++];
    appended = [];
    const ctx = makeCtx([makeRow('SYNTHETIC-W2-CONDUCT', dialState({ integrity, composure }))], ctxOpts);
    ctx.config.cycleCount = 100;
    runConductEngine_(ctx);
    const events = ctx.summary.conductEvents || [];
    if (events.length !== 1) throw new Error('W2 fixture did not trigger the real conduct engine');
    return { tag: events[0].tag, life: ctx.ledger.rows[0][HEADERS.indexOf('LifeHistory')],
      logTag: appended[0] && appended[0].rowArr[3], draws };
  }
  const crime = [w2Resolve(10, 10, 0), w2Resolve(10, 10, 0.99)];
  for (const [integrity, threshold] of [[30, 0.35], [50, 0.25], [70, 0.15], [90, 0.05]]) {
    const slip = w2Resolve(integrity, 50, threshold - 0.001);
    const keep = w2Resolve(integrity, 50, threshold);
    const stored = (r, tag) => r.tag === tag && r.logTag === tag && r.life.includes('[' + tag + ']') && r.draws === 3;
    assert(`W2 integrity ${integrity} resolves both ordinary boundaries; crime-reachable citizens stay on crime ladder`,
      stored(slip, 'BoundaryCompromised') && stored(keep, 'BoundaryKept') &&
      crime[0].tag === 'Transgression-Petty' && crime[1].tag === 'Resisted' &&
      crime.every(r => !/Boundary/.test(r.life) && r.logTag === r.tag),
      JSON.stringify({ slip, keep, crime: crime.map(r => r.tag) }));
  }
  // engine.349 Task 14 ("make the middle count"): the slip odds are read at the number —
  // 45 / 55 / 60 sit on the line between the band middles, not on the 50 value.
  for (const [integrity, threshold] of [[45, 0.275], [55, 0.225], [60, 0.20], [80, 0.10]]) {
    const slip = w2Resolve(integrity, 50, threshold - 0.001), keep = w2Resolve(integrity, 50, threshold + 0.001);
    assert(`T14 integrity ${integrity} slips under ${threshold}, holds over it`, slip.tag === 'BoundaryCompromised' && keep.tag === 'BoundaryKept', JSON.stringify({ slip: slip.tag, keep: keep.tag }));
  }
  // The crime door is a share (agy 2026-11-18 §2a: one roll cut in four, no jump from +1 to +5).
  // cuts(integrity, composure) -> the roll's three cut points computed here from the documented
  // rule, not from the engine: commit below reach x L, Resisted below reach, slip below
  // reach + (1 - reach) x slipP, kept above.
  const outcomeAt = (i, c, r, o) => w2Resolve(i, c, r, o).tag;
  const fourWay = (label, i, c, reach, L, slipP, o) => {
    const commit = reach * L, slipTop = reach + (1 - reach) * slipP, e = 0.001;
    const got = [commit - e, commit + e, reach - e, reach + e, slipTop - e, slipTop + e].map(r => (r > 0 && r < 1) ? outcomeAt(i, c, r, o) : null);
    const want = ['Transgression-Petty', 'Resisted', 'Resisted', 'BoundaryCompromised', 'BoundaryCompromised', 'BoundaryKept'];
    assert('T14 ' + label + `: commit < ${commit.toFixed(4)} <= Resisted < ${reach} <= slip < ${slipTop.toFixed(4)} <= kept`,
      got.every((g, k) => g === null || g === want[k]), got.join(' '));
  };
  fourWay('integrity 25 (a quarter open)', 25, 50, 0.25, 0.60, 0.35);
  fourWay('integrity 20 (the old edge, half open)', 20, 50, 0.5, 0.65, 0.35);
  fourWay('integrity 15 (three quarters open)', 15, 50, 0.75, 0.70, 0.35);
  // the burnout path: composure 10 opens the door for integrity under 50 (reach = how far integrity sits under 50, to 30)
  fourWay('integrity 40 + composure 10 (half open)', 40, 10, 0.5, 0.45, 0.30);
  fourWay('integrity 45 + composure 10 (a quarter open)', 45, 10, 0.25, 0.40, 0.275);
  // under a crime spike the commit ladder is x0.6 and nothing else moves (agy 2026-11-19 §6)
  fourWay('integrity 25 under a crime spike', 25, 50, 0.25, 0.60 * 0.6, 0.35, { crimePressure: 80 });
  fourWay('integrity 15 under a crime spike', 15, 50, 0.75, 0.70 * 0.6, 0.35, { crimePressure: 80 });
  // no jump at the old edge: one hair either side of integrity 20 gives the same outcome at the same roll
  const hair = [0.1, 0.33, 0.45, 0.55, 0.9].map(r => outcomeAt(19.9, 50, r) === outcomeAt(20.1, 50, r));
  assert('T14 no cliff at integrity 20: 19.9 and 20.1 resolve alike at five rolls', hair.every(Boolean), hair.join(' '));
  // whole door: the old crime ladder; shut door: the old ordinary temptation
  assert('T14 integrity 10: commit < 0.75 <= Resisted, never a boundary line', outcomeAt(10, 50, 0.749) === 'Transgression-Petty' && outcomeAt(10, 50, 0.751) === 'Resisted' && outcomeAt(10, 50, 0.999) === 'Resisted');
  const none = [w2Resolve(30, 50, 0), w2Resolve(35, 50, 0)].map(r => r.tag);
  assert('T14 integrity 30 and up (steady composure): the crime door is shut', none.every(t => t === 'BoundaryCompromised'), none.join(' '));
}

// engine.201 S453 — synthetic, local-only opportunity and lifecycle controls.
// Force opportunities to isolate the scan from moral odds and dial evolution.
{
  const size = 80, totals = Array(size).fill(0), shortSeen = new Set();
  const ds = dialState({ integrity: 50, composure: 50 });
  let capAndDraws = true, ledgerStable = true, repeatable = true;
  for (let cycle = 0; cycle < size; cycle++) {
    const rows = totals.map((_, i) => makeRow('SYNTHETIC-ROTATE-' + i, ds));
    const originalRows = rows.slice();
    const ctx = makeCtx(rows); ctx.summary.absoluteCycle = cycle;
    let draws = 0; rngImpl = () => { draws++; return 0; }; appended = [];
    runConductEngine_(ctx);
    const ids = appended.map(a => a.rowArr[1]);
    capAndDraws = capAndDraws && ids.length === 3 && draws === 9;
    ledgerStable = ledgerStable && rows.every((row, i) => row === originalRows[i] &&
      row[0] === 'SYNTHETIC-ROTATE-' + i &&
      Boolean(row[HEADERS.indexOf('LifeHistory')]) === ids.includes(row[0]));
    for (const id of ids) {
      const i = Number(id.slice('SYNTHETIC-ROTATE-'.length));
      totals[i]++;
      if (cycle < 8) shortSeen.add(i);
    }
    const again = makeCtx(totals.map((_, i) => makeRow('SYNTHETIC-ROTATE-' + i, ds)));
    again.summary.absoluteCycle = cycle; rngImpl = () => 0; appended = [];
    runConductEngine_(again);
    repeatable = repeatable && JSON.stringify(ids) === JSON.stringify(appended.map(a => a.rowArr[1]));
  }
  assert('S453 every ledger position receives equal capped opportunities across a full rotation',
    totals.every(n => n === 3), JSON.stringify(totals));
  assert('S453 rotation reaches dispersed citizens in the first eight Cycles',
    shortSeen.size >= 20 && Math.min(...shortSeen) < 20 && Math.max(...shortSeen) >= 60,
    JSON.stringify([...shortSeen]));
  assert('S453 selection retains cap three and nine resolution draws without a shuffle draw', capAndDraws);
  assert('S453 scan leaves ledger order intact and writes only selected citizens', ledgerStable);
  assert('S453 the same Cycle and draws reproduce the same recipients', repeatable);
}
{
  function statusTrial(status) {
    const row = makeRow('SYNTHETIC-STATUS', dialState({ integrity: 50, composure: 50 }));
    const ctx = makeCtx([row]);
    ctx.ledger.headers.push('Status'); row.push(status);
    let draws = 0; rngImpl = () => { draws++; return 0; }; appended = [];
    runConductEngine_(ctx);
    return { draws, events: appended.length, life: row[HEADERS.indexOf('LifeHistory')], dirty: ctx.ledger.dirty };
  }
  const gone = statusTrial('Deceased');
  assert('S453 Deceased citizen receives no opportunity, history, write intent, or dirty flag',
    gone.draws === 0 && gone.events === 0 && gone.life === '' && !gone.dirty, JSON.stringify(gone));
  for (const status of ['Active', 'Retired', '']) {
    const alive = statusTrial(status);
    assert('S453 living Status ' + (status || '(blank legacy)') + ' retains conduct eligibility',
      alive.draws === 3 && alive.events === 1 && alive.life.includes('[BoundaryCompromised]') && alive.dirty,
      JSON.stringify(alive));
  }
}

console.log('═══ engine.380 — whose job a moral test assumes (R1, R2a, R9, R11), run on real EmployerBizId / RoleType / Status columns');
{
  const WL = new Function(fs.readFileSync(path.resolve(__dirname, '../utilities/workLines.js'), 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_ };')();
  const H2 = HEADERS.concat(['EmployerBizId', 'RoleType', 'Status']);
  // many single-citizen Cycles at low integrity (every pool reached), one job kind each
  const draw = (emp, role, status) => {
    const seen = { work: 0, place: 0, total: 0 };
    for (let i = 0; i < 4000; i++) {
      rngImpl = mulberry32(i + 380);
      const row = makeRow('POP-W' + i, dialState({ integrity: 8, composure: 20 })).concat([emp, role, status]);
      const ctx = makeCtx([row]); ctx.ledger.headers = H2.slice();
      runConductEngine_(ctx);
      for (const ev of (ctx.summary.conductEvents || [])) { seen.total++; if (WL.isWorkLifeLine_(ev.event)) seen.work++; if (WL.isWorkplaceLine_(ev.event)) seen.place++; }
    }
    return seen;
  };
  const biz = draw('BIZ-00015', 'Nurse', 'Active'), unt = draw('UNTRACKED', 'Barber', 'Active'), blank = draw('', 'Line Cook', 'Active');
  const self = draw('SELF_EMPLOYED', 'Plumber', 'Active'), ret = draw('', 'Retired Nurse', 'Retired'), none = draw('', '', 'Active');
  const hof = draw('', 'Former MUBA player, Hall of Famer', 'Active'), inCare = draw('', 'Retired Nurse', 'hospitalized');
  assert('380.1 kept side draws them: ledger, off-ledger, the titled blank-employer adult (R2a) and an Active "Former" title (R11)',
    [biz, unt, blank, hof].every(x => x.work > 0 && x.place > 0), JSON.stringify({ biz, unt, blank, hof }));
  assert('380.2 self-employed: no coworker or employer\'s-accounts line, the workplace lines stay (R1, R9)', self.total > 0 && self.work === 0 && self.place > 0, JSON.stringify(self));
  assert('380.3 retired, in care, or no job: neither kind (R9, agy F3)', [ret, inCare, none].every(x => x.total > 0 && x.work === 0 && x.place === 0), JSON.stringify({ ret, inCare, none }));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
