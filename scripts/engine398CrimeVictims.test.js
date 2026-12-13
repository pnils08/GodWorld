/**
 * engine.398 — crime has victims. Sheet-free; every person and hood value here is synthetic, every line is the
 * approved pool module's (scripts/crimeVictimEclPool.js) loaded through the real Event_Content_Ledger loader.
 *
 * The real engine files run in one vm sandbox (Apps Script globals): the victim pass, the police car's resident
 * index, the binomial and pick helpers, the visit pass, the life-state reader, the employer class, the money
 * helpers, the content loader and the generator's shared condition checker. ctx.rng and ctx.rngFor are the real
 * seeded generators (utilities/cycleModes.js), cut out by text as utilities/cycleModes.rng.test.js does.
 *
 * Run: node scripts/engine398CrimeVictims.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let passed = 0, failed = 0;
function check(label, ok, detail) {
  if (ok) { passed++; console.log('  ok   ' + label); }
  else { failed++; console.error('  FAIL ' + label + (detail !== undefined ? ': ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); }
}

// ── the sandbox ────────────────────────────────────────────────────────────────
const logs = [], appends = [], engineErrors = [];
const sb = {
  console, Math,
  Logger: { log: l => logs.push(String(l)) },
  inWorldStamp_: ctx => 'Y3C' + ctx.summary.absoluteCycle,
  simYearOf_: () => 2043,
  queueAppendIntent_: (ctx, tab, row, reason, domain) => { appends.push({ tab, row, reason, domain }); },
  logEngineError_: (ctx, phase, err) => { engineErrors.push({ phase, message: err && err.message }); }
};
vm.createContext(sb);
const cm = read('utilities/cycleModes.js');
for (const fn of ['hashInt32_', 'hashString_', 'seededRng_', 'seededRngFor_']) {
  const m = cm.match(new RegExp('function ' + fn + '\\s*\\([\\s\\S]*?\\n\\}', 'm'));
  if (!m) throw new Error('could not cut ' + fn + ' out of cycleModes.js');
  vm.runInContext(m[0], sb);
}
for (const rel of ['utilities/careVisitConfig.js', 'utilities/workLines.js', 'phase05-citizens/citizenContextBuilder.js',
  'phase02-world-state/applyInitiativeImplementationEffects.js', 'phase02-world-state/loadEventContentLedger.js',
  'phase04-events/careJusticeService.js', 'phase04-events/chaosCarsEngine.js', 'phase05-citizens/careVisitEngine.js',
  'phase05-citizens/generateCitizensEvents.js', 'phase05-citizens/crimeVictimEngine.js']) {
  vm.runInContext(read(rel), sb, { filename: rel });
}
const P = require('./crimeVictimEclPool');
const D = require('../utilities/citizenDialMap.js');
const ALL = P.LINES;
const WORK = [ALL['crime.victim.property'][0], ALL['crime.victim.violent'][3], ALL['crime.victim.disorder'][4]];

// ── fixtures ───────────────────────────────────────────────────────────────────
const HEAD = ['POPID', 'First', 'Last', 'Neighborhood', 'Status', 'BirthYear', 'ClockMode', 'Tier', 'RoleType', 'CareerStage',
  'EmployerBizId', 'Income', 'NetWorth', 'DebtLevel', 'LifeHistory', 'LastUpdated', 'MaritalStatus', 'NumChildren', 'WealthLevel'];
const C = name => HEAD.indexOf(name);
function person(id, hood, o) {
  o = o || {};
  const r = [id, 'Syn', id.slice(-3), hood, o.status == null ? 'Active' : o.status, o.by == null ? 1990 : o.by, o.clock || 'ENGINE', 3,
    o.role == null ? 'Baker' : o.role, o.stage || '', o.emp == null ? 'BIZ-00001' : o.emp, o.income == null ? 94500 : o.income,
    o.nw == null ? 10000 : o.nw, o.debt == null ? 0 : o.debt, o.life || '', '', '', 0, 5];
  return r;
}
const FINE_CFG = { fineRateTicket: 0.005, fineCapTicket: 500, fineRateMinor: 0.05, fineCapMinor: 5000, fineRateSerious: 0.1,
  fineCapSerious: 25000, fineRateGrave: 0.25, propertyTaxRate: 0.01, businessTaxRate: 0.02, taxDayCyclePosition: 16, taxThinHoodFloor: 3 };
function contentLedgerOf(rows) {
  const ctx = { ss: { getSheetByName: n => (n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => [P.HDR].concat(P.toSheetValues(rows)) }) } : null) }, summary: {} };
  sb.loadEventContentLedger_(ctx);
  return ctx.summary.contentLedger;
}
const FULL_LEDGER = contentLedgerOf(P.ROWS);
// opts: rows, hoods {hood: {share, p, v, d}}, dial, cycle, ledger (contentLedger), conduct, config, seed
function makeCtx(opts) {
  opts = opts || {};
  const cycle = opts.cycle || 120;
  const hoods = opts.hoods || { Fruitvale: { share: 1, p: 1, v: 0, d: 0 } };
  const demand = { cycle, exposureDial: opts.dial == null ? 1 : opts.dial, hoods: {}, city: { careVisits: 0 } };
  const byNeighborhood = {};
  for (const h of Object.keys(hoods)) {
    demand.hoods[h] = { trackedShare: hoods[h].share, careVisits: 0 };
    byNeighborhood[h] = { kinds: { property: hoods[h].p, violent: hoods[h].v, disorder: hoods[h].d } };
  }
  const seed = opts.seed == null ? cycle : opts.seed;
  const salts = [];
  const ctx = {
    rng: sb.seededRng_(seed),
    rngFor: salt => { salts.push(salt); return sb.seededRngFor_(seed, salt); },
    config: Object.assign({ cycleCount: cycle }, opts.config || FINE_CFG),
    summary: { absoluteCycle: cycle, careJusticeDemand: demand, crimeMetrics: { byNeighborhood },
      contentLedger: opts.ledger === undefined ? FULL_LEDGER : opts.ledger },
    ledger: { headers: HEAD.slice(), dirty: false, rows: opts.rows || [person('SYN-001', 'Fruitvale')] }
  };
  if (opts.conduct) ctx.summary.conductEvents = opts.conduct;
  ctx.salts = salts;
  return ctx;
}
const snap = ctx => JSON.stringify(ctx.ledger.rows);
const lifeOf = (ctx, i) => String(ctx.ledger.rows[i][C('LifeHistory')] || '');
const run = ctx => sb.runCrimeVictimPass_(ctx);

// ── 1. the draw: per hood and kind, on its own stream; ctx.rng untouched ──────────
console.log('1. the draw');
{
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push(person('SYN-F' + i, 'Fruitvale'), person('SYN-T' + i, 'Temescal'), person('SYN-D' + i, 'Downtown'));
  const hoods = { Temescal: { share: 0.05, p: 9, v: 4, d: 10 }, Fruitvale: { share: 0.08, p: 6, v: 5, d: 7 }, Downtown: { share: 0.02, p: 8, v: 3, d: 9 } };
  const ctx = makeCtx({ rows, hoods });
  const res = run(ctx);
  const want = [];
  for (const h of ['Downtown', 'Fruitvale', 'Temescal']) for (const k of ['property', 'violent', 'disorder']) want.push('crime-victim:C120:' + h + ':' + k);
  check('1a one seeded stream per hood and kind, hoods sorted, salt crime-victim:C<cycle>:<hood>:<kind>', JSON.stringify(ctx.salts) === JSON.stringify(want), ctx.salts);
  check('1b the shared ctx.rng takes no draw', ctx.rng.draws === 0, ctx.rng.draws);
  let same = true;
  for (const h of Object.keys(hoods)) for (const k of ['property', 'violent', 'disorder']) {
    const n = hoods[h][k[0]], p = hoods[h].share;
    const k0 = sb.chaosBinomial_(sb.seededRngFor_(120, 'crime-victim:C120:' + h + ':' + k), n, p, 'x', h);
    if (res.byHood[h].drawn[k] !== k0 || res.byHood[h].incidents[k] !== n) same = false;
  }
  check('1c each hood and kind draws Binomial(that kind\'s incidents, trackedShare x dial) — the first draw of its own stream', same, res.byHood);
  const base = makeCtx({ rows: rows.map(r => r.slice()), hoods }); const after = makeCtx({ rows: rows.map(r => r.slice()), hoods });
  run(after);
  const seqA = [], seqB = [];
  for (let i = 0; i < 25; i++) { seqA.push(base.rng()); seqB.push(after.rng()); }
  check('1d the shared sequence after the pass is the sequence without it', JSON.stringify(seqA) === JSON.stringify(seqB));
  const again = makeCtx({ rows: rows.map(r => r.slice()), hoods }); run(again);
  check('1e the same Cycle twice: the same victims, lines and ledger', JSON.stringify(again.summary.crimeVictims) === JSON.stringify(after.summary.crimeVictims) && snap(again) === snap(after) && after.summary.crimeVictims.length > 0,
    after.summary.crimeVictims.length);
  check('1f expected per kind is the sum of incidents x trackedShare x dial',
    Math.abs(res.expected.property - (9 * 0.05 + 6 * 0.08 + 8 * 0.02)) < 1e-12 && Math.abs(res.expected.violent - (4 * 0.05 + 5 * 0.08 + 3 * 0.02)) < 1e-12, res.expected);
  const dialed = makeCtx({ rows: rows.map(r => r.slice()), hoods: { Fruitvale: { share: 0.4, p: 3, v: 3, d: 3 } }, dial: 2 });
  const rd = run(dialed);
  check('1g the exposure dial multiplies the share (0.4 x 2 = 0.8)', Math.abs(rd.expected.property - 3 * 0.8) < 1e-12);
  let threw = ''; try { run(makeCtx({ hoods: { Fruitvale: { share: 0.6, p: 1, v: 0, d: 0 } }, dial: 2 })); } catch (e) { threw = e.message; }
  check('1h a probability over 1 throws by name', /Fruitvale victim probability > 1/.test(threw), threw);
  const lg = logs.filter(l => /^crimeVictims C120 dial=1 incidents=p23\/v12\/d26 /.test(l));
  check('1i one summary log line a Cycle', lg.length >= 1, logs.slice(-3));
}

// ── 2. who can be a victim ────────────────────────────────────────────────────────
console.log('2. who can be a victim');
{
  const only = (row, extra) => {
    const ctx = makeCtx(Object.assign({ rows: [row], hoods: { Fruitvale: { share: 1, p: 1, v: 0, d: 0 } } }, extra || {}));
    const before = snap(ctx), n0 = appends.length;
    const res = run(ctx);
    return { res, untouched: snap(ctx) === before && appends.length === n0 && ctx.ledger.dirty === false };
  };
  for (const st of ['Deceased', 'inactive', 'Traded', 'pending', 'Detained', 'hospitalized', 'Critical', 'recovering', 'injured', 'serious-condition']) {
    const o = only(person('SYN-X', 'Fruitvale', { status: st }));
    check('2a Status ' + st + ': never a victim; the draw is dropped and logged, nothing written',
      o.res.total === 0 && o.untouched && JSON.stringify(o.res.dropped) === JSON.stringify(['Fruitvale:property:no-eligible-resident']), o.res);
  }
  const minor = only(person('SYN-K', 'Fruitvale', { by: 2026 }));   // 17 in 2043
  check('2b under 18: never a victim', minor.res.total === 0 && minor.untouched);
  const adult = only(person('SYN-A', 'Fruitvale', { by: 2025 }));   // 18 in 2043
  check('2c 18: a victim', adult.res.total === 1);
  const unknown = only(person('SYN-U', 'Fruitvale', { by: '' }));
  check('2d an unknown BirthYear is eligible, as the police car treats it', unknown.res.total === 1);
  const retired = only(person('SYN-R', 'Fruitvale', { status: 'Retired', role: 'Retired Baker', emp: '' }));
  check('2e a retiree is eligible (Retired is not a care state)', retired.res.total === 1);
  const offender = only(person('SYN-O', 'Fruitvale'), { conduct: [{ citizen: 'Syn O', popId: 'SYN-O', crimeKind: 'property', tag: 'Transgression-Petty' }] });
  check('2f this week\'s offender (a counted crime, by POPID) is never a victim', offender.res.total === 0 && offender.untouched);
  const notCrime = only(person('SYN-O', 'Fruitvale'), { conduct: [{ citizen: 'Syn O', popId: 'SYN-O', crimeKind: '', tag: 'Transgression-Petty' }] });
  check('2g a Transgression marked not a crime does not shut them out', notCrime.res.total === 1);
  // two residents with one name: only the offender's POPID is left out
  const twins = makeCtx({ rows: [person('SYN-O1', 'Fruitvale'), person('SYN-O2', 'Fruitvale')], hoods: { Fruitvale: { share: 1, p: 2, v: 0, d: 0 } },
    conduct: [{ citizen: 'Syn O', popId: 'SYN-O1', crimeKind: 'violent' }] });
  twins.ledger.rows[0][C('Last')] = 'Same'; twins.ledger.rows[1][C('Last')] = 'Same';
  const rt = run(twins);
  check('2h the offender is matched by POPID, never by name', rt.total === 1 && twins.summary.crimeVictims[0].popId === 'SYN-O2' && lifeOf(twins, 0) === '');
  const noConduct = makeCtx({ rows: [person('SYN-N', 'Fruitvale')] }); delete noConduct.summary.conductEvents;
  check('2i no conduct this week reads as no offenders', run(noConduct).total === 1);
  const elsewhere = makeCtx({ rows: [person('SYN-E', 'Temescal')], hoods: { Fruitvale: { share: 1, p: 1, v: 0, d: 0 }, Temescal: { share: 1, p: 0, v: 0, d: 0 } } });
  check('2j a victim is only drawn in their own hood', run(elsewhere).total === 0 && lifeOf(elsewhere, 0) === '');
}

// ── 3. one victim event a person a Cycle ──────────────────────────────────────────
console.log('3. one victim event a person a Cycle');
{
  const ctx = makeCtx({ rows: [person('SYN-1', 'Fruitvale')], hoods: { Fruitvale: { share: 1, p: 2, v: 1, d: 1 } } });
  const res = run(ctx);
  const tags = (lifeOf(ctx, 0).match(/\[(Setback|Crime-Hurt|Friction)\]/g) || []);
  check('3a four draws in one hood with one resident: one victim, three dropped', res.total === 1 && res.dropped.length === 3 &&
    res.dropped.every(d => /^Fruitvale:(property|violent|disorder):no-eligible-resident$/.test(d)) && tags.length === 1, res);
  const two = makeCtx({ rows: [person('SYN-1', 'Fruitvale'), person('SYN-2', 'Fruitvale')], hoods: { Fruitvale: { share: 1, p: 1, v: 1, d: 1 } } });
  const r2 = run(two);
  check('3b two residents, three draws: two victims, each once', r2.total === 2 && new Set(two.summary.crimeVictims.map(v => v.popId)).size === 2 && r2.dropped.length === 1, r2);
}

// ── 4. the lines fit the person (ECL Conditions through the library's checker) ──────
console.log('4. the lines fit the person');
{
  const conds = {};
  for (const k of Object.keys(FULL_LEDGER.lines)) for (const e of FULL_LEDGER.lines[k]) conds[e.text] = e.conditions;
  check('4a the loader compiles the three work rows\' Conditions; the other 21 have none',
    JSON.stringify(conds[WORK[0]]) === JSON.stringify([{ f: 'lifestate', op: '=', v: 'working' }]) &&
    JSON.stringify(conds[WORK[1]]) === JSON.stringify([{ f: 'lifestate', op: '=', v: 'working' }]) &&
    JSON.stringify(conds[WORK[2]]) === JSON.stringify([{ f: 'employerclass', op: '=', v: 'biz|untracked' }]) &&
    Object.keys(conds).filter(t => WORK.indexOf(t) < 0).every(t => conds[t].length === 0) && Object.keys(conds).length === 24, conds);
  const drawsFor = (who, cycles) => {
    const seen = {};
    for (let c = 1; c <= cycles; c++) {
      for (const kind of ['p', 'v', 'd']) {
        const h = { share: 1, p: 0, v: 0, d: 0 }; h[kind] = 1;
        const ctx = makeCtx({ cycle: c, rows: [who()], hoods: { Fruitvale: h } });
        run(ctx);
        for (const v of ctx.summary.crimeVictims) seen[v.text] = (seen[v.text] || 0) + 1;
      }
    }
    return seen;
  };
  const retiree = drawsFor(() => person('SYN-R', 'Fruitvale', { status: 'Retired', role: 'Retired Baker', emp: '' }), 150);
  check('4b a retiree with no employer on the row never draws the three work lines (450 draws)', WORK.every(t => !retiree[t]), WORK.filter(t => retiree[t]));
  check('4c ...and draws each of the other 21', Object.keys(ALL).every(k => ALL[k].filter(t => WORK.indexOf(t) < 0).every(t => retiree[t] > 0)),
    Object.keys(retiree).length);
  // a Retired row that still names an employer (25 of 39 Retired rows carry a BIZ id on the 2026-12-13 snapshot): the two
  // lifestate=working lines never reach them; the coworkers line's only term is employerclass=biz|untracked, so it can —
  // the same rule as the coded coworker lines (utilities/workLines.js workLineFits_, engine.369 ruling 9)
  const retireeBiz = drawsFor(() => person('SYN-RB', 'Fruitvale', { status: 'Retired', role: 'Retired Baker', emp: 'BIZ-00007' }), 150);
  check('4b2 a retiree still holding an employer id never draws the two lifestate=working lines; the coworkers line follows workLineFits_',
    !retireeBiz[WORK[0]] && !retireeBiz[WORK[1]] && (retireeBiz[WORK[2]] > 0) === sb.workLineFits_('BIZ-00007', 'Retired Baker', 'Retired', 53),
    WORK.map(t => retireeBiz[t] || 0));
  console.log('       (retiree with an employer id, the three work lines drawn: ' + WORK.map(t => retireeBiz[t] || 0).join(' / ') + ')');
  const worker = drawsFor(() => person('SYN-W', 'Fruitvale', { emp: 'BIZ-00007' }), 150);
  check('4d someone working at a business draws the work lines too', WORK.every(t => worker[t] > 0), WORK.map(t => worker[t]));
  const selfEmp = drawsFor(() => person('SYN-S', 'Fruitvale', { emp: 'SELF_EMPLOYED' }), 150);
  check('4e the self-employed draw the two "work" lines but never the coworkers line', selfEmp[WORK[0]] > 0 && selfEmp[WORK[1]] > 0 && !selfEmp[WORK[2]]);
  // a pool where only the conditioned row is on the tab: a retiree fits nothing, is skipped and logged
  const onlyWork = contentLedgerOf(P.ROWS.filter(r => r.Conditions));
  const ctx = makeCtx({ rows: [person('SYN-R', 'Fruitvale', { status: 'Retired', role: 'Retired Baker', emp: '' })], ledger: onlyWork,
    hoods: { Fruitvale: { share: 1, p: 1, v: 0, d: 0 } } });
  const before = snap(ctx), n0 = appends.length, l0 = logs.length;
  const res = run(ctx);
  check('4f a citizen no row fits draws no line: skipped, logged, nothing written', res.total === 0 && snap(ctx) === before && appends.length === n0 &&
    JSON.stringify(res.dropped) === JSON.stringify(['Fruitvale:property:SYN-R:no-line-fits']) && logs.slice(l0).some(l => /no-line-fits/.test(l)), res);
  // the urn: no repeat until a citizen's rows are spent; then only their rows refill, counted as forced
  const S = { contentLedger: FULL_LEDGER };
  const lines = sb.crimeVictimPoolLines_(S, 'property');
  const rng = sb.seededRngFor_(1, 'urn');
  const scopesOf = (life, ecls) => ({ lifestate: life, employerclass: ecls, clock: 'engine' });
  const firstEight = [];
  for (let i = 0; i < 8; i++) firstEight.push(sb.crimeVictimLine_(rng, S, 'property', lines, scopesOf('working', 'biz')));
  check('4g the urn: eight draws for a worker are the eight lines, no repeat', new Set(firstEight).size === 8 && S.crimeVictimDraws['crime.victim.property'].forced === 0);
  const S2 = { contentLedger: FULL_LEDGER };
  const seq = [];
  for (let i = 0; i < 8; i++) seq.push(sb.crimeVictimLine_(rng, S2, 'property', lines, scopesOf('retired', 'none')));
  const urn = S2.crimeVictimDraws['crime.victim.property'];
  check('4h a retiree spends their seven rows, then those rows refill (forced) while the work row keeps its ticket',
    new Set(seq.slice(0, 7)).size === 7 && seq.indexOf(WORK[0]) < 0 && urn.refills === 1 && urn.forced === 1 && urn.left[0] === 1, { seq, urn });
}

// ── 5. what each kind writes ──────────────────────────────────────────────────────
console.log('5. what each kind writes');
const one = (kind, o, extra) => {
  const h = { share: 1, p: 0, v: 0, d: 0 }; h[kind] = 1;
  const ctx = makeCtx(Object.assign({ rows: [person('SYN-9', 'Fruitvale', o)], hoods: { Fruitvale: h } }, extra || {}));
  const n0 = appends.length;
  const res = run(ctx);
  return { ctx, res, row: ctx.ledger.rows[0], life: lifeOf(ctx, 0).split('\n'), app: appends.slice(n0), v: ctx.summary.crimeVictims[0] };
};
{
  const p = one('p', { income: 94500, nw: 10000, debt: 0 });
  check('5a property: a [Setback] line from the property pool', /^Y3C120 — \[Setback\] /.test(p.life[0]) && ALL['crime.victim.property'].indexOf(p.life[0].split('] ')[1]) >= 0, p.life);
  check('5b property money at the ticket scale: min(94,500 x 0.005, 500) = $473 out of savings, the approved line',
    p.life[1] === 'Y3C120 — [Money] replacing what was taken cost $473' && p.row[C('NetWorth')] === 9527 && p.row[C('DebtLevel')] === 0 && p.life.length === 2, p.life);
  check('5c one LifeHistory_Log row: Setback|crime_victim|property, the line, the hood, the Cycle',
    p.app.length === 1 && p.app[0].tab === 'LifeHistory_Log' && JSON.stringify(p.app[0].row) === JSON.stringify(['Y3C120', 'SYN-9', 'Syn N-9', 'Setback|crime_victim|property', p.v.text, 'Fruitvale', 120]) &&
    p.app[0].domain === 'citizens', p.app);
  check('5d LastUpdated stamped, ledger dirty', p.row[C('LastUpdated')] === 'Y3C120' && p.ctx.ledger.dirty === true);
  check('5e property: no story hook, no visit, no treasury row', !(p.ctx.summary.storyHooks || []).length && !(p.ctx.summary.careVisitSources || []).length &&
    !p.app.some(a => a.tab === 'City_Treasury'));
  const rich = one('p', { income: 166000, nw: 50000 });
  const low = one('p', { income: 58000, nw: 50000 });
  check('5f the scale: $166,000 -> $500 (the cap), $58,000 -> $290', /cost \$500$/.test(rich.life[1]) && rich.row[C('NetWorth')] === 49500 && /cost \$290$/.test(low.life[1]));
  const broke = one('p', { income: 94500, nw: 100, debt: 2 });
  check('5g more than the savings hold: savings to 0, DebtLevel +1, "— borrowed to cover it"',
    broke.life[1] === 'Y3C120 — [Money] replacing what was taken cost $473 — borrowed to cover it' && broke.row[C('NetWorth')] === 0 && broke.row[C('DebtLevel')] === 3, broke.life);
  const blank = one('p', { income: 94500, nw: '', debt: 6 });
  check('5h a blank NetWorth stays blank (nothing saved, borrowed); DebtLevel never past 6',
    blank.row[C('NetWorth')] === '' && blank.row[C('DebtLevel')] === 6 && /borrowed to cover it$/.test(blank.life[1]), blank.life);
  for (const [label, o] of [['no income', { income: 0 }], ['the GAME clock', { clock: 'GAME' }], ['an unreadable NetWorth', { nw: 'n/a' }]]) {
    const g = one('p', Object.assign({ nw: o.nw == null ? 10000 : o.nw }, o));
    check('5i ' + label + ': the Setback line, no money and no money line', g.life.length === 1 && /\[Setback\]/.test(g.life[0]) &&
      String(g.row[C('NetWorth')]) === String(o.nw == null ? 10000 : o.nw) && g.row[C('DebtLevel')] === 0 && g.v.paid === 0, g.life);
  }
  const e0 = engineErrors.length;
  const noCfg = one('p', {}, { config: { fineRateTicket: 0.005 } });
  check('5j a missing fine key: Engine_Errors by name, the Setback line still lands, no money', noCfg.life.length === 1 && /\[Setback\]/.test(noCfg.life[0]) &&
    noCfg.row[C('NetWorth')] === 10000 && engineErrors.length === e0 + 1 && engineErrors[e0].phase === 'Phase5-CrimeVictimMoney' && noCfg.res.moneyConfigError === true, engineErrors.slice(e0));

  const v = one('v', {});
  check('5k violent: a [Crime-Hurt] line from the violent pool; no money', /^Y3C120 — \[Crime-Hurt\] /.test(v.life[0]) && v.life.length === 1 &&
    ALL['crime.victim.violent'].indexOf(v.life[0].split('] ')[1]) >= 0 && v.row[C('NetWorth')] === 10000, v.life);
  const hooks = v.ctx.summary.storyHooks || [];
  check('5l violent: one SAFETY hook CITIZEN_CRIME_VICTIM, severity 5, the conduct hook\'s shape', hooks.length === 1 &&
    JSON.stringify(hooks[0]) === JSON.stringify({ hookType: 'CITIZEN_CRIME_VICTIM', domain: 'SAFETY', severity: 5, description: 'Syn N-9 — ' + v.v.text,
      cycleGenerated: 120, popid: 'SYN-9', neighborhood: 'Fruitvale', tag: 'Crime-Hurt' }), hooks);
  check('5m violent: the clinic visit goes to the visit pass with its own source', JSON.stringify(v.ctx.summary.careVisitSources) ===
    JSON.stringify([{ popId: 'SYN-9', name: 'Syn N-9', hood: 'Fruitvale', source: 'crime-victim' }]));
  check('5n violent: no Status change, no hospital event, no receipt', v.row[C('Status')] === 'Active' && !v.ctx.summary.hospitalEvents && !v.ctx.summary.judicialEvents);
  check('5o violent log row: Crime-Hurt|crime_victim|violent', v.app.length === 1 && v.app[0].row[3] === 'Crime-Hurt|crime_victim|violent');
  // the visit pass counts the clinic visit and writes no second line
  const lifeBefore = lifeOf(v.ctx, 0), a0 = appends.length;
  const vr = sb.runCareVisitPass_(v.ctx);
  check('5p the visit pass counts the victim\'s clinic visit as a crime-victim visit, not an ambulance call, and writes nothing more',
    vr.bySource['crime-victim'] === 1 && vr.ambulance === 0 && vr.byHood.Fruitvale.tracked === 1 && lifeOf(v.ctx, 0) === lifeBefore && appends.length === a0 &&
    v.ctx.summary.careVisits[0].source === 'crime-victim', vr);

  const d = one('d', {});
  check('5q disorder: a [Friction] line from the disorder pool; nothing else', /^Y3C120 — \[Friction\] /.test(d.life[0]) && d.life.length === 1 &&
    ALL['crime.victim.disorder'].indexOf(d.life[0].split('] ')[1]) >= 0 && !(d.ctx.summary.storyHooks || []).length && !(d.ctx.summary.careVisitSources || []).length &&
    d.row[C('NetWorth')] === 10000 && d.app.length === 1 && d.app[0].row[3] === 'Friction|crime_victim|disorder', d.life);
  check('5r the dials: Setback composure -5, Crime-Hurt composure -6 outabout -1, Friction composure -2 (each kind\'s real lines)',
    ALL['crime.victim.property'].every(t => JSON.stringify(D.nudgesForEvent_('Setback', 1, t)) === '{"composure":-5}') &&
    ALL['crime.victim.violent'].every(t => JSON.stringify(D.nudgesForEvent_('Crime-Hurt', 1, t)) === '{"composure":-6,"outabout":-1}') &&
    ALL['crime.victim.disorder'].every(t => JSON.stringify(D.nudgesForEvent_('Friction', 1, t)) === '{"composure":-2}'));
  check('5s the money line moves no dial of its own (bare [Money], both forms)',
    JSON.stringify(D.nudgesForEvent_('Money', 1, 'replacing what was taken cost $473')) === '{}' &&
    JSON.stringify(D.nudgesForEvent_('Money', 1, 'replacing what was taken cost $473 — borrowed to cover it')) === '{}');
  check('5t S.crimeVictims records each victim', JSON.stringify(p.v) === JSON.stringify({ popId: 'SYN-9', name: 'Syn N-9', hood: 'Fruitvale', kind: 'property',
    tag: 'Setback', text: p.v.text, paid: 473, borrowed: false }), p.v);
  check('5u a victim adds nothing to the crime counts', p.ctx.summary.crimeMetrics.byNeighborhood.Fruitvale.kinds.property === 1);
}

// ── 6. zero victims ────────────────────────────────────────────────────────────────
console.log('6. zero victims');
{
  const rows = () => [person('SYN-1', 'Fruitvale'), person('SYN-2', 'Temescal')];
  const z = makeCtx({ rows: rows(), hoods: { Fruitvale: { share: 1, p: 0, v: 0, d: 0 }, Temescal: { share: 1, p: 0, v: 0, d: 0 } } });
  const b0 = snap(z), n0 = appends.length;
  const rz = run(z);
  check('6a no incidents: no victim, nothing written, an ok result', rz.status === 'ok' && rz.total === 0 && snap(z) === b0 && appends.length === n0 && z.ledger.dirty === false);
  const none = makeCtx({ rows: rows(), ledger: { lines: {}, fragments: {} }, hoods: { Fruitvale: { share: 1, p: 3, v: 3, d: 3 } } });
  const b1 = snap(none), l0 = logs.length;
  const rn = run(none);
  check('6b no pool on the tab: nobody drawn, no stream asked for, the log says so', rn.total === 0 && snap(none) === b1 && none.salts.length === 0 &&
    JSON.stringify(rn.unworded) === JSON.stringify(['property', 'violent', 'disorder']) && logs.slice(l0).some(l => /unworded=property,violent,disorder/.test(l)), rn);
  const noTab = makeCtx({ rows: rows(), ledger: null, hoods: { Fruitvale: { share: 1, p: 3, v: 3, d: 3 } } });
  check('6c no content ledger this fire: nobody drawn', run(noTab).total === 0 && noTab.salts.length === 0);
  const noViolent = makeCtx({ rows: [person('SYN-1', 'Fruitvale'), person('SYN-2', 'Fruitvale'), person('SYN-3', 'Fruitvale')],
    ledger: contentLedgerOf(P.ROWS.filter(r => r.PoolKey !== 'crime.victim.violent')), hoods: { Fruitvale: { share: 1, p: 1, v: 1, d: 1 } } });
  const rv = run(noViolent);
  check('6d a kind with no lines draws nobody; the others draw as before', rv.named.violent === 0 && rv.named.property === 1 && rv.named.disorder === 1 &&
    noViolent.salts.indexOf('crime-victim:C120:Fruitvale:violent') < 0 && !(noViolent.summary.storyHooks || []).length, rv);
  const dial0 = makeCtx({ rows: rows(), dial: 0, hoods: { Fruitvale: { share: 1, p: 9, v: 9, d: 9 } } });
  const b2 = snap(dial0);
  check('6e exposure dial 0: no victim', run(dial0).total === 0 && snap(dial0) === b2);
  const stale = makeCtx({ rows: rows(), hoods: { Fruitvale: { share: 1, p: 0, v: 0, d: 0 } } });
  stale.summary.crimeVictims = ['old']; stale.summary.crimeVictimDraws = { x: 1 };
  run(stale);
  check('6f last Cycle\'s record is cleared first', stale.summary.crimeVictims.length === 0 && (!stale.summary.crimeVictimDraws || !stale.summary.crimeVictimDraws.x));
}

// ── 7. bad inputs fail by name, before anything is written ──────────────────────
console.log('7. bad inputs');
{
  const names = (ctx, re) => { const b = snap(ctx), n0 = appends.length; try { run(ctx); } catch (e) { return re.test(e.message) && snap(ctx) === b && appends.length === n0; } return false; };
  const noFor = makeCtx(); delete noFor.rngFor;
  check('7a no seeded stream: throws, never falls back to ctx.rng', names(noFor, /ctx\.rngFor missing/) && noFor.rng.draws === 0);
  const two = { Fruitvale: { share: 1, p: 1, v: 0, d: 0 }, Temescal: { share: 1, p: 1, v: 0, d: 0 } };
  const noKinds = makeCtx({ rows: [person('SYN-1', 'Fruitvale'), person('SYN-2', 'Temescal')], hoods: two }); delete noKinds.summary.crimeMetrics.byNeighborhood.Temescal.kinds;
  check('7b a hood with no kinds throws, and the hood before it wrote nothing', names(noKinds, /Temescal has no crime kinds/));
  const frac = makeCtx({ rows: [person('SYN-1', 'Fruitvale'), person('SYN-2', 'Temescal')], hoods: two }); frac.summary.crimeMetrics.byNeighborhood.Temescal.kinds.violent = 1.5;
  check('7c a fractional kind count throws', names(frac, /Temescal violent incidents must be a non-negative safe integer/));
  const share = makeCtx({ rows: [person('SYN-1', 'Fruitvale'), person('SYN-2', 'Temescal')], hoods: two }); share.summary.careJusticeDemand.hoods.Temescal.trackedShare = 'x';
  check('7d a bad share throws', names(share, /Temescal trackedShare/));
  const noDemand = makeCtx(); delete noDemand.summary.careJusticeDemand;
  const noCrime = makeCtx(); delete noCrime.summary.crimeMetrics;
  check('7e no demand / no crime table throw by name', names(noDemand, /careJusticeDemand\.hoods missing/) && names(noCrime, /crimeMetrics\.byNeighborhood missing/));
}

// ── 8. victims track incidents x trackedShare over many Cycles (Acceptance 3) ──────
console.log('8. victims track incidents x trackedShare over many Cycles');
{
  const hoods = { Uptown: { share: 0.02, p: 12, v: 6, d: 14 }, Eastlake: { share: 0.02, p: 6, v: 3, d: 7 }, Rockridge: { share: 0.006, p: 12, v: 6, d: 14 } };
  const base = [];
  for (const h of Object.keys(hoods)) for (let i = 0; i < 60; i++) base.push(person('SYN-' + h.slice(0, 2) + i, h));
  const tot = {}, exp = {};
  for (const h of Object.keys(hoods)) { tot[h] = { property: 0, violent: 0, disorder: 0 }; exp[h] = { property: 0, violent: 0, disorder: 0 }; }
  const CYCLES = 3000;
  for (let c = 1; c <= CYCLES; c++) {
    const ctx = makeCtx({ cycle: c, rows: base.map(r => r.slice()), hoods });
    const res = run(ctx);
    for (const h of Object.keys(hoods)) for (const k of ['property', 'violent', 'disorder']) {
      tot[h][k] += res.byHood[h].named[k];
      exp[h][k] += hoods[h][k[0]] * hoods[h].share;
    }
  }
  let ok = true; const out = [];
  for (const h of Object.keys(hoods)) for (const k of ['property', 'violent', 'disorder']) {
    const e = exp[h][k], sd = Math.sqrt(e);
    if (Math.abs(tot[h][k] - e) > 4 * sd) ok = false;
    out.push(h + ':' + k + ' ' + tot[h][k] + '/' + e.toFixed(0));
  }
  check('8a each hood and kind lands within 4 sd of incidents x share over 3,000 Cycles', ok, out.join(' '));
  const sum = h => tot[h].property + tot[h].violent + tot[h].disorder;
  const ratio = sum('Uptown') / sum('Eastlake');
  check('8b double the incidents at the same share, about double the victims (' + ratio.toFixed(2) + ')', ratio > 1.7 && ratio < 2.3);
  const ratio2 = sum('Uptown') / sum('Rockridge');
  check('8c the same incidents at a third of the share, about a third of the victims (' + ratio2.toFixed(2) + ')', ratio2 > 2.7 && ratio2 < 3.9);
}

// ── 9. wiring, the generator, the loader, the pool module ─────────────────────────
console.log('9. wiring and the line library');
{
  const eng = read('phase01-config/godWorldEngine2.js');
  const pair = /'Phase5-Conduct'[\s\S]*?safePhaseCall_\(ctx, 'Phase5-CrimeVictims', function\(\) \{ runCrimeVictimPass_\(ctx\); \}\);\n[^\n]*\n\s*safePhaseCall_\(ctx, 'Phase5-CareVisits'/g;
  check('9a both entry points: after conduct, immediately before the visit pass', (eng.match(pair) || []).length === 2 && (eng.match(/'Phase5-CrimeVictims'/g) || []).length === 2);
  const src = read('phase05-citizens/crimeVictimEngine.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  check('9b the pass never draws ctx.rng or Math.random, writes no sheet, no Status, receipt or treasury row',
    !/ctx\.rng\(|Math\.random|getSheetByName|setValue|hospitalEvents|judicialEvents|postTreasuryRevenue_|noteScandalFact_|accrueChaos_|\[cols\.iStatus\]\s*=/.test(src));
  check('9c no let / const / arrow in the engine file (Apps Script ES5)', !/\blet\s|\bconst\s|=>/.test(src));
  const gen = read('phase05-citizens/generateCitizensEvents.js');
  check('9d the everyday generator skips crime.victim.* pools beside careVisit.*', /clk\.indexOf\('careVisit\.'\) === 0\) continue;[^\n]*\n\s*if \(clk\.indexOf\('crime\.victim\.'\) === 0\) continue;/.test(gen));
  check('9e primaryFromTags routes source:crimeVictim by its kind (paired with the whitelist)',
    /if \(has\("source:crimeVictim"\)\) return has\("ecl:kind:violent"\) \? "Crime-Hurt" : \(has\("ecl:kind:property"\) \? "Setback" : "Friction"\);/.test(gen));
  check('9f the loader whitelists source:crimeVictim', sb.CONTENT_LEDGER_SOURCE_WHITELIST['source:crimeVictim'] === 1 && FULL_LEDGER.skipped === 0 && FULL_LEDGER.lineCount === 24);
  check('9g the shared checker is one top-level function the generator and the pass both call',
    typeof sb.evalContentConditions_ === 'function' && gen.indexOf('\nfunction evalContentConditions_(terms, scopes) {') > 0 && gen.indexOf('  function evalContentConditions_(') < 0);
  const v = P.validateRows(P.ROWS);
  check('9h the pool module: 24 rows, 8 a pool, valid (first tag, banned words, $, Conditions on the right rows)', v.ok && v.count === 24 &&
    ['crime.victim.property', 'crime.victim.violent', 'crime.victim.disorder'].every(k => P.ROWS.filter(r => r.PoolKey === k).length === 8), v.errors);
  check('9i Conditions on exactly the three work lines', JSON.stringify(P.ROWS.filter(r => r.Conditions).map(r => [r.PoolKey, r.Text, r.Conditions])) ===
    JSON.stringify([['crime.victim.property', WORK[0], 'lifestate=working'], ['crime.victim.violent', WORK[1], 'lifestate=working'], ['crime.victim.disorder', WORK[2], 'employerclass=biz|untracked']]));
  check('9j a wrong Conditions cell or a retyped line is refused', !P.validateRows([Object.assign({}, P.ROWS[1], { Conditions: 'lifestate=working' })]).ok &&
    !P.validateRows([Object.assign({}, P.ROWS[1], { Text: P.ROWS[1].Text + '.' })]).ok);
  // the approved lines, word for word: the plan's own tables (docs/plans, or docs/archive/plans once the row closes)
  const planPath = ['docs/plans/2026-12-13-crime-has-victims.md', 'docs/archive/plans/2026-12-13-crime-has-victims.md'].map(p => path.join(ROOT, p)).find(p => fs.existsSync(p));
  let planOk = false, planDetail = 'plan not found';
  if (planPath) {
    const md = fs.readFileSync(planPath, 'utf8'), got = {}; let cur = null;
    for (const line of md.split('\n')) {
      const h = line.match(/^#### (crime\.victim\.(?:property|violent|disorder))\s*$/);
      if (h) { cur = h[1]; got[cur] = []; continue; }
      if (/^#{2,4} /.test(line)) { cur = null; continue; }
      const m = cur && line.match(/^\| (\d+) \| (.+) \|$/);
      if (m) got[cur].push(m[2]);
    }
    planOk = JSON.stringify(got) === JSON.stringify(P.LINES);
    planDetail = JSON.stringify(got).slice(0, 200);
    const money = md.match(/^`\[Money\] (.+?)` · `\[Money\] (.+?)`$/m);
    const engSrc = read('phase05-citizens/crimeVictimEngine.js');
    check('9l the money line is the plan\'s, word for word', !!money && money[1] === 'replacing what was taken cost $N' && money[2] === money[1] + ' — borrowed to cover it' &&
      engSrc.indexOf("' — [Money] replacing what was taken cost $' + money.paid +") > 0 && engSrc.indexOf("(money.borrowed ? ' — borrowed to cover it' : '')") > 0, money && money.slice(1));
  }
  check('9k the 24 lines are the plan\'s approved tables, byte for byte, in order', planOk, planDetail);
  const apply = read('scripts/undockedEclPoolApply.js');
  check('9m the apply script knows the pool as crimeVictim (read, never run)', /crimeVictim: '\.\/crimeVictimEclPool'/.test(apply));
  check('9n Crime-Hurt is a DIAL_MAP key (composure -6, outabout -1)', JSON.stringify(D.DIAL_MAP['Crime-Hurt']) === '{"composure":-6,"outabout":-1}');
}

console.log('readers: the Lives desk and the citizen wake know a violent victim\'s line');
{
  const lives = require('./buildLivesSlice');
  check('R1 Lives ranks Crime-Hurt as it ranks Setback (0), Friction stays 1', lives.lifeRank('Crime-Hurt') === 0 && lives.lifeRank('Setback') === 0 && lives.lifeRank('Friction') === 1);
  const wp = require('../lib/wakePerception');
  const tail = wp.lifeTailOf(['Y3C16 — [Daily] walked to the corner', 'Y3C16 — [Daily] made coffee', 'Y3C16 — [Daily] read the paper',
    'Y3C16 — [Crime-Hurt] took a stray elbow outside a late show, had a cut lip checked, and still felt shaken at breakfast',
    'Y3C16 — [Daily] watered the plants', 'Y3C16 — [Daily] called a friend', 'Y3C16 — [Daily] cooked dinner'], []);
  check('R2 the wake keeps a Crime-Hurt line as salient (it survives six newer everyday lines)', /\[Crime-Hurt\]/.test(Array.isArray(tail) ? tail.join('\n') : String(tail)), JSON.stringify(tail));
}

{
  const fsx = require('fs'), osx = require('os'), px = require('path');
  const safety = require('./buildSafetySlice');
  const root = fsx.mkdtempSync(px.join(osx.tmpdir(), 'e398-safety-'));
  const beats = { Crime_Metrics: [{ Neighborhood: 'Temescal', PropertyCrimeIndex: 40, ViolentCrimeIndex: 30, ResponseTimeAvg: 9, ClearanceRate: 0.3, IncidentCount: 6, ReportedIncidents: 4, ReportedClearance: 0.25 }],
    LifeHistory_Log: [
      { Timestamp: 'Y3C16', POPID: 'POP-77001', Name: 'Test Victim', EventTag: 'Crime-Hurt|crime_victim|violent', EventText: 'took a stray elbow outside a late show, had a cut lip checked, and still felt shaken at breakfast', Neighborhood: 'Temescal', Cycle: '120' },
      { Timestamp: 'Y3C16', POPID: 'POP-77002', Name: 'Test Neighbor', EventTag: 'Friction|crime_victim|disorder', EventText: 'listened to a loud fight break out below their window and made tea long after the voices finally moved on', Neighborhood: 'Temescal', Cycle: '120' },
      { Timestamp: 'Y3C16', POPID: 'POP-77003', Name: 'Test Bystander', EventTag: 'Friction|source:neighborhood', EventText: 'listened to a loud fight break out below their window', Neighborhood: 'Temescal', Cycle: '120' }] };
  const profiles = new Map([['POP-77001', { popid: 'POP-77001', name: 'Test Victim' }], ['POP-77002', { popid: 'POP-77002', name: 'Test Neighbor' }], ['POP-77003', { popid: 'POP-77003', name: 'Test Bystander' }]]);
  const log0 = console.log; console.log = () => {};
  let r; try { r = safety.buildSafetySlice(120, { root, beats, profiles }); } finally { console.log = log0; fsx.rmSync(root, { recursive: true }); }
  const ids = (r.citizens || []).map(c => c.popid);
  check('R3 the safety desk lists a crime victim by the row\'s tag (violent and disorder), not an ordinary Friction line with the same words', ids.includes('POP-77001') && ids.includes('POP-77002') && !ids.includes('POP-77003'), JSON.stringify(ids));
}

console.log('\nengine398CrimeVictims: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
