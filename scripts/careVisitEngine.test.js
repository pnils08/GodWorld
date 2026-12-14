/** engine.404 Task 5 — the small-visit pass. Sheet-free; every person, place and line here is synthetic. */
'use strict';
const fs = require('fs');
const path = require('path');

const cfg = require('../utilities/careVisitConfig.js');
Object.assign(global, cfg);
const civic = require('../phase05-citizens/runCivicRoleEngine.js');
global.eclUrnPick_ = civic.eclUrnPick_;
global.eclPoolLines_ = civic.eclPoolLines_;
const logs = [];
global.Logger = { log: l => logs.push(String(l)) };
global.inWorldStamp_ = ctx => 'Y3C' + ctx.summary.absoluteCycle;
global.simYearOf_ = () => 2043;
const ctxBuilderSrc = fs.readFileSync(path.join(__dirname, '../phase05-citizens/citizenContextBuilder.js'), 'utf8');
global.deriveLifeState_ = new Function(ctxBuilderSrc + '\nreturn deriveLifeState_;')();
const appends = [];
global.queueAppendIntent_ = (ctx, tab, row, reason, domain) => { appends.push({ tab, row, reason, domain }); };
const chaos = require('../phase04-events/chaosCarsEngine.js');
global.chaosBinomial_ = chaos.chaosBinomial_;
global.pickFromArrayChaos_ = chaos.pickFromArrayChaos_;
const BIZ = { header: ['BIZ_ID', 'Name'], iId: 0, rows: [
  ['BIZ-00015', 'Oakland Hospital'], ['BIZ-00026', 'Fruitvale Community Clinic'], ['BIZ-00218', 'Temescal Urgent Care'],
  ['BIZ-00182', 'Dillon Clinic'], ['BIZ-00025', 'Piedmont Avenue Medical Center']] };
global.loadBusinessRows_ = () => BIZ;
const E = require('../phase05-citizens/careVisitEngine.js');

let passed = 0, failed = 0;
function check(label, condition, detail) {
  if (condition) { passed++; console.log('  ok   ' + label); }
  else { failed++; console.error('  FAIL ' + label + (detail ? ': ' + detail : '')); }
}
const HEAD = ['POPID', 'First', 'Last', 'Neighborhood', 'Status', 'LifeHistory', 'LastUpdated', 'BirthYear', 'RoleType', 'CareerStage', 'HealthCause', 'StatusStartCycle', 'DialState'];
const person = (id, hood, status, extra) => [id, 'Syn', id.slice(-3), hood, status || 'active', (extra && extra.life) || '', '', (extra && extra.by) || 2000, 'Baker', '', '', '', '{"x":1}'];
function words(keys) {
  const lines = {};
  for (const k of keys) lines['careVisit.' + k] = [{ text: 'synthetic line one for ' + k, weight: 1 }, { text: 'synthetic line two for ' + k, weight: 1 }];
  return { lines };
}
function makeCtx(opts) {
  opts = opts || {};
  const hoods = {};
  const visitsBy = opts.visits || { Fruitvale: 400, Temescal: 0, Downtown: 0 };
  let city = 0;
  for (const h of Object.keys(visitsBy)) {
    hoods[h] = { careVisits: visitsBy[h], trackedShare: (opts.share && opts.share[h] != null) ? opts.share[h] : 0.01 };
    city += visitsBy[h];
  }
  let calls = 0;
  const seq = opts.rng || [0.5];
  const rng = () => seq[calls++ % seq.length];
  const ctx = {
    rng, config: { cycleCount: 120 },
    summary: { absoluteCycle: 120, season: 'Winter', careJusticeDemand: { hoods, city: { careVisits: city }, exposureDial: opts.dial == null ? 1 : opts.dial },
      contentLedger: opts.noWords ? { lines: {} } : words(opts.wordKeys || ['migraine', 'twisted_ankle', 'allergic_reaction']) },
    ledger: { headers: HEAD.slice(), dirty: false, rows: opts.rows || [
      person('SYN-001', 'Fruitvale'), person('SYN-002', 'Fruitvale'), person('SYN-003', 'Temescal'), person('SYN-004', 'Downtown')] }
  };
  ctx.draws = () => calls;
  if (opts.sources) ctx.summary.careVisitSources = opts.sources;
  return ctx;
}
const snapshot = ctx => JSON.stringify(ctx.ledger.rows);

// A — dial 0 (no modelled visit anywhere): no draw at all, with or without ambulance sources.
{
  const a = makeCtx({ visits: { Fruitvale: 0, Temescal: 0, Downtown: 0 } });
  const before = snapshot(a), n0 = appends.length;
  const res = E.runCareVisitPass_(a);
  check('A1 no modelled visit: zero draws, nothing written, an ok result',
    a.draws() === 0 && snapshot(a) === before && appends.length === n0 && a.ledger.dirty === false &&
    res.status === 'ok' && res.modelled === 0 && res.named === 0 && res.drew === false && a.summary.careVisits.length === 0);
  const b = makeCtx({ visits: { Fruitvale: 0, Temescal: 0, Downtown: 0 },
    sources: [{ popId: 'SYN-003', name: 'Syn 003', hood: 'Temescal', source: 'ambulance' }] });
  const beforeB = snapshot(b), n1 = appends.length;
  const rb = E.runCareVisitPass_(b);
  check('A2 an ambulance small call is counted with no draw and no second write',
    b.draws() === 0 && snapshot(b) === beforeB && appends.length === n1 && rb.ambulance === 1 &&
    rb.byHood.Temescal.tracked === 1 && rb.byHood.Temescal.modelled === 0 &&
    JSON.stringify(b.summary.careVisits) === JSON.stringify([{ popId: 'SYN-003', name: 'Syn 003', hood: 'Temescal', kind: '', kindLabel: '', place: '', placeName: '', source: 'ambulance' }]));
}

// B — a named walk-in visit: what is written, and what is not.
{
  // draws: Fruitvale binomial(400, 0.01) u=0.02 → k≥1? choose a u that gives exactly 1 below.
  let u = null;
  for (const cand of [0.02, 0.05, 0.08, 0.1, 0.15]) {
    if (chaos.chaosBinomial_(() => cand, 400, 0.01, 'care_visit', 'x') === 1) { u = cand; break; }
  }
  check('B0 a fixture draw that names exactly one', u !== null, String(u));
  // order: binomials run per sorted hood (Downtown, Fruitvale, Temescal); Downtown n=0 still takes one draw.
  const c = makeCtx({ rng: [0.5, u, 0.0, 0.4, 0.0, 0.5] });
  const n0 = appends.length, logsBefore = logs.length;
  const res = E.runCareVisitPass_(c);
  const row = c.ledger.rows[0], log = appends[appends.length - 1];
  check('B1 one followed resident named, in Fruitvale, the first on the list',
    res.named === 1 && c.summary.careVisits.length === 1 && c.summary.careVisits[0].popId === 'SYN-001' && appends.length === n0 + 1, JSON.stringify(res));
  check('B2 the page line: the stamp, the visit mark, the pool\'s words — never the illness mark',
    /^Y3C120 — \[Care-Visit\] synthetic line (one|two) for twisted_ankle$/.test(row[5]) && row[5].indexOf('[Health]') < 0 && row[6] === 'Y3C120' && c.ledger.dirty === true, row[5]);
  check('B3 the log row: tag carries kind and place; text, hood and Cycle ride with it',
    log.tab === 'LifeHistory_Log' && log.row[1] === 'SYN-001' && log.row[2] === 'Syn 001' &&
    log.row[3] === 'Care-Visit|care_visit|kind:twisted_ankle|place:BIZ-00026' && log.row[4] === row[5].split('] ')[1] &&
    log.row[5] === 'Fruitvale' && log.row[6] === 120 && log.row[7] === 'BIZ-00026' && log.row[8] === '' && log.row.length === 9 &&
    log.domain === 'citizens', JSON.stringify(log.row));
  check('B4 the visit record carries the desk\'s words: kind label and place name',
    JSON.stringify(c.summary.careVisits[0]) === JSON.stringify({ popId: 'SYN-001', name: 'Syn 001', hood: 'Fruitvale', kind: 'twisted_ankle',
      kindLabel: 'a twisted ankle', place: 'BIZ-00026', placeName: 'Fruitvale Community Clinic', source: 'walk-in' }));
  check('B5 not a stay: Status, HealthCause, StatusStartCycle and DialState untouched; no receipt, hook or chaos row',
    row[4] === 'active' && row[10] === '' && row[11] === '' && row[12] === '{"x":1}' &&
    !c.summary.hospitalEvents && !c.summary.storyHooks && !c.summary.chaosCarsEvents && !c.summary.hospitalReceipts);
  check('B6 draws: 3 binomials + target + kind + line = 6',
    c.draws() === 6, String(c.draws()));
  check('B7 one log line, with the count, the expectation and who',
    logs.slice(logsBefore).filter(l => /^careVisitNamed C120 dial=1 visits=400 expected=4 named=1 ambulance=0 dropped=0 \[Fruitvale:SYN-001:twisted_ankle\]$/.test(l)).length === 1,
    logs.slice(logsBefore).join(' || '));
  check('B8 the city count is untouched by who was named', res.modelled === 400 && res.byHood.Fruitvale.modelled === 400 && res.byHood.Fruitvale.tracked === 1);
  // a hood with no place of its own is seen at the hospital
  const d = makeCtx({ visits: { Downtown: 400, Fruitvale: 0, Temescal: 0 }, rng: [u, 0.0, 0.0, 0.0, 0.5, 0.5] });
  E.runCareVisitPass_(d);
  check('B9 a Downtown resident is seen at Oakland Hospital',
    d.summary.careVisits.length === 1 && d.summary.careVisits[0].place === 'BIZ-00015' && d.summary.careVisits[0].placeName === 'Oakland Hospital' &&
    /\|place:BIZ-00015$/.test(appends[appends.length - 1].row[3]));
}

// C — who can never be drawn, and what drops.
{
  let u2 = null;
  for (const cand of [0.3, 0.4, 0.5, 0.6, 0.7]) if (chaos.chaosBinomial_(() => cand, 400, 0.01, 'care_visit', 'x') >= 2) { u2 = cand; break; }
  const states = ['hospitalized', 'critical', 'recovering', 'injured', 'serious-condition', 'deceased', 'inactive', 'traded', 'pending', 'detained'];
  const rows = states.map((s, i) => person('SYN-1' + String(i).padStart(2, '0'), 'Fruitvale', s));
  const idx = E.careVisitEligibleIndex_({ ledger: { headers: HEAD, rows: rows.concat([person('SYN-200', 'Fruitvale', 'Retired'), person('SYN-201', 'Fruitvale', '')]) } });
  check('C1 nobody in care, in custody, gone or pending is eligible; a retiree and a blank Status are',
    JSON.stringify(idx) === JSON.stringify({ Fruitvale: [10, 11] }));
  const none = makeCtx({ rows, rng: [0.5, u2, 0.5] });
  const before = snapshot(none), n0 = appends.length;
  const res = E.runCareVisitPass_(none);
  check('C2 a hood with nobody left to draw drops its visits, logs, never throws; they stay in the city count',
    res.status === 'ok' && res.named === 0 && res.dropped.length >= 2 && res.dropped.every(x => x === 'Fruitvale:no-eligible-resident') &&
    snapshot(none) === before && appends.length === n0 && res.byHood.Fruitvale.modelled === 400 && none.draws() === 3, JSON.stringify(res.dropped) + ' draws ' + none.draws());
  const one = makeCtx({ rows: [person('SYN-300', 'Fruitvale')], rng: [0.5, u2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] });
  const r1 = E.runCareVisitPass_(one);
  check('C3 a second draw on the same person in one Cycle is dropped: one visit, one line',
    r1.named === 1 && r1.dropped.some(x => x === 'Fruitvale:SYN-300:repeat') && one.ledger.rows[0][5].split('\n').length === 1);
  const amb = makeCtx({ rows: [person('SYN-300', 'Fruitvale')], rng: [0.5, u2, 0.0, 0.0, 0.0, 0.0],
    sources: [{ popId: 'SYN-300', name: 'Syn 300', hood: 'Fruitvale', source: 'ambulance' }] });
  const r2 = E.runCareVisitPass_(amb);
  check('C4 someone the ambulance already saw this Cycle is not drawn again; they count once',
    r2.named === 0 && r2.ambulance === 1 && r2.byHood.Fruitvale.tracked === 1 && amb.ledger.rows[0][5] === '' && amb.summary.careVisits.length === 1);
  const offTable = makeCtx({ visits: { Fruitvale: 0, Temescal: 0, Downtown: 0 },
    sources: [{ popId: 'SYN-9', name: 'x', hood: 'Nowhere', source: 'ambulance' }, { popId: 'SYN-8', name: 'y', hood: 'Temescal', source: 'ambulance' }, { popId: 'SYN-8', name: 'y', hood: 'Temescal', source: 'ambulance' }] });
  const r3 = E.runCareVisitPass_(offTable);
  check('C5 an ambulance call in a hood off the table, or a repeat, is logged and not counted',
    r3.ambulance === 1 && r3.dropped.length === 2 && offTable.draws() === 0);
  // engine.398 (agy F5): an entry keeps its own source; `ambulance` counts the ambulance only; every source is counted apart
  const mixed = makeCtx({ visits: { Fruitvale: 0, Temescal: 0, Downtown: 0 },
    sources: [{ popId: 'SYN-003', name: 'Syn 003', hood: 'Temescal', source: 'ambulance' },
      { popId: 'SYN-004', name: 'Syn 004', hood: 'Downtown', source: 'crime-victim' },
      { popId: 'SYN-001', name: 'Syn 001', hood: 'Fruitvale' },
      { popId: 'SYN-004', name: 'Syn 004', hood: 'Downtown', source: 'crime-victim' }] });
  const lm = logs.length, beforeM = snapshot(mixed);
  const rm = E.runCareVisitPass_(mixed);
  check('C6 a crime victim\'s clinic visit keeps its source, counts in its hood, and is not an ambulance call',
    rm.ambulance === 2 && rm.bySource.ambulance === 2 && rm.bySource['crime-victim'] === 1 && rm.byHood.Downtown.tracked === 1 &&
    mixed.summary.careVisits.map(v => v.popId + ':' + v.source).join(' ') === 'SYN-003:ambulance SYN-004:crime-victim SYN-001:ambulance' &&
    JSON.stringify(rm.dropped) === JSON.stringify(['crime-victim:SYN-004:repeat']) && mixed.draws() === 0 && snapshot(mixed) === beforeM,
    JSON.stringify(rm));
  check('C7 the log line names the other source after the ambulance count',
    logs.slice(lm).some(l => /^careVisitNamed C120 dial=1 visits=0 expected=0 named=0 ambulance=2 crime-victim=1 dropped=1 \(crime-victim:SYN-004:repeat\) \[\]$/.test(l)),
    logs.slice(lm).join(' | '));
}

// D — words: no approved words, no named visit.
{
  const c = makeCtx({ noWords: true });
  const before = snapshot(c), n0 = appends.length, l0 = logs.length;
  const res = E.runCareVisitPass_(c);
  check('D1 no worded kind: no draw, nothing written, the city count stands, and it says so',
    c.draws() === 0 && snapshot(c) === before && appends.length === n0 && res.status === 'ok' && res.modelled === 400 && res.drew === false &&
    logs.slice(l0).some(l => /no kind has approved words/.test(l)));
  check('D2 the config ships no line of its own: every kind waits on the line library',
    cfg.CARE_VISIT_KINDS.every(k => !k.line));
  const onlyOne = makeCtx({ wordKeys: ['migraine'], rng: [0.5, 0.05, 0.0, 0.99, 0.0, 0.5] });
  E.runCareVisitPass_(onlyOne);
  check('D3 a kind without words is never drawn, whatever the draw',
    onlyOne.summary.careVisits.every(v => v.kind === 'migraine') && onlyOne.summary.careVisits.length >= 1);
  const S = { contentLedger: { lines: { 'careVisit.migraine': [{ text: 'costs $5', weight: 1 }], 'careVisit.twisted_ankle': [{ text: 'ok line', weight: 1, conditions: ['x'] }] } } };
  check('D4 a pool holding only slotted or conditioned lines is not words', E.careVisitWordedKinds_(S).length === 0);
  const gen = fs.readFileSync(path.join(__dirname, '../phase05-citizens/generateCitizensEvents.js'), 'utf8');
  const urn = global.eclUrnPick_; delete global.eclUrnPick_;
  const noUrn = makeCtx({ rng: [0.5, 0.05, 0.0, 0.0, 0.0, 0.5] }); const l1 = logs.length;
  const rn = E.runCareVisitPass_(noUrn);
  global.eclUrnPick_ = urn;
  check('D6 a pool with no urn to draw it is not words: nothing written, never the word undefined',
    rn.drew === false && noUrn.ledger.rows.every(r => r[5] === '') && logs.slice(l1).some(l => /no kind has approved words/.test(l)));
  let thrown = ''; try { E.careVisitLine_({ summary: { contentLedger: { lines: {} } } }, () => 0, { key: 'x', label: 'y' }); } catch (e) { thrown = e.message; }
  check('D7 a kind with neither a pool nor a line throws by name, never prints "undefined"', /kind x has no approved words/.test(thrown));
  check('D5 the everyday-event generator never draws from the visit pools', /clk\.indexOf\('careVisit\.'\) === 0\) continue;/.test(gen));
}

// E — bad inputs fail by name; the pass clears last Cycle's result first.
{
  const names = (fn, re) => { try { fn(); } catch (e) { return re.test(e.message); } return false; };
  const noDemand = makeCtx(); delete noDemand.summary.careJusticeDemand;
  noDemand.summary.careVisits = ['stale']; noDemand.summary.careVisitResult = { status: 'ok' };
  check('E1 no demand throws, and leaves no stale result behind',
    names(() => E.runCareVisitPass_(noDemand), /S\.careJusticeDemand missing/) && !noDemand.summary.careVisits && !noDemand.summary.careVisitResult);
  const frac = makeCtx(); frac.summary.careJusticeDemand.hoods.Fruitvale.careVisits = 1.5;
  const share = makeCtx(); share.summary.careJusticeDemand.hoods.Fruitvale.trackedShare = 'x';
  const big = makeCtx({ dial: 500 });
  const noRng = makeCtx(); noRng.rng = null;
  check('E2 a fractional count, a bad share, a probability over 1 and a missing rng throw by name',
    names(() => E.runCareVisitPass_(frac), /Fruitvale careVisits must be/) && names(() => E.runCareVisitPass_(share), /trackedShare/) &&
    names(() => E.runCareVisitPass_(big), /named probability > 1/) && names(() => E.runCareVisitPass_(noRng), /ctx\.rng required/));
}

// F — wiring and the not-a-stay contract, read off the source.
{
  const src = fs.readFileSync(path.join(__dirname, '../phase05-citizens/careVisitEngine.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  check('F1 the pass names no Status write, receipt, hospital event, hook, ripple or chaos row',
    !/hospitalEvents|hospitalReceipt|storyHooks|accrueChaos_|Chaos_Cars|Hospital_Ledger|StatusStartCycle\]|HealthCause\]|\[iStatus\] =/.test(code));
  check('F2 no Math.random', !/Math\.random/.test(code));
  const eng = fs.readFileSync(path.join(__dirname, '../phase01-config/godWorldEngine2.js'), 'utf8');
  // engine.398: the victim pass sits between the last Phase 5 step and this one (its violent victims are counted here)
  const after = /'Phase5-MigrationTracking', function\(\) \{ processMigrationTracking_\(ctx\); \}\);\n(?:\s*\/\/[^\n]*\n)*\s*safePhaseCall_\(ctx, 'Phase5-CrimeVictims', function\(\) \{ runCrimeVictimPass_\(ctx\); \}\);\n[^\n]*\n\s*safePhaseCall_\(ctx, 'Phase5-CareVisits', function\(\) \{ runCareVisitPass_\(ctx\); \}\);/g;
  check('F3 the pass runs right after the last Phase 5 step and the victim pass, at both entries', (eng.match(after) || []).length === 2);
  const p5 = eng.indexOf("'Phase5-CareVisits'"), p6 = eng.indexOf("'Phase6-"), p9 = eng.indexOf("'Phase9-CompressLifeHistory'");
  check('F4 before Phase 6, and before the fold and the ledger commit', p5 > 0 && p5 < p6 && p5 < p9);
}

console.log('\ncareVisitEngine: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
