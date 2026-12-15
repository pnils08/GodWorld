#!/usr/bin/env node
'use strict';

/**
 * engine.405 (ruled 2026-12-13) — a printed naming restarts the fame fade clock, as a sighting does.
 * Narrow rule: a naming only moves an EXISTING clock later (a row never sighted still never fades);
 * the clock runs on the citizen's culturalTargetIdxByPop_ row only; a naming dated after the Cycle
 * being run counts as this Cycle. Phase 5 (processMediaUsage_) builds S.paperLastCycleByPop from the
 * whole Citizen_Media_Usage record; Phase 7 (decayCulturalFame_) reads it. Map absent = the pass did
 * not run → no fade that Cycle and one Engine_Errors row.
 * Every name and number below is a synthetic fixture. Run: node scripts/paperMentionFade.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const load = (sb, rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

const CH = ['Timestamp', 'CUL-ID', 'Name', 'RoleType', 'FameCategory', 'CulturalDomain', 'Status', 'UniverseLinks',
  'FirstSeenCycle', 'LastSeenCycle', 'MediaCount', 'FameScore', 'TrendTrajectory', 'FirstRefSource', 'MediaSpread',
  'CityTier', 'Neighborhood', 'Holiday', 'HolidayPriority', 'SportsSeason'];
const C = n => CH.indexOf(n) + 1;
const crow = (id, name, pop, fame, last) => ['C90', id, name, 'artist', 'artist', 'Arts', 'Active', pop, 90, last, 3, fame, 'stable', '', 1, 'Local', '', '', '', ''];
const UH = ['Timestamp', 'Cycle', 'CitizenName', 'UsageType', 'Context', 'Reporter', 'Processed', 'Sentiment', 'Source'];
const LH = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'UsageCount', 'Status', 'LifeHistory', 'LastUpdated', 'Neighborhood', 'Famous', 'RoleType'];
const lrow = (pop, first, last) => [pop, first, last, 4, 'ENGINE', 2, 'Active', '', '', 'Downtown', '', 'Painter'];

let ids = 0;
const errs = [];
const fsb = vm.createContext({ Logger: { log: () => {} }, Math, String, Number, Array, Object, JSON, Date,
  safeRand_: () => () => 0.5, getCoreSimNeighborhoods_: () => ['Downtown'], hoodNamesWithScene_: () => [],
  shortId_: () => 'e405n' + (++ids), inWorldStamp_: () => 'C120', recordRipple_: () => {},
  logEngineError_: (ctx, label, e) => errs.push(label + ': ' + (e && e.message)) });
['utilities/writeIntents.js', 'phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js',
  'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js', 'phase01-config/advanceSimulationCalendar.js',
  'phase05-citizens/processAdvancementIntake.js'].forEach(f => load(fsb, f));

const tab = (rows) => {
  const v = rows.map(r => r.slice());
  return { v, getDataRange: () => ({ getValues: () => v.map(r => r.slice()) }), getLastRow: () => v.length,
    getLastColumn: () => Math.max(...v.map(r => r.length)),
    getRange: (r, c, nr, nc) => ({ getValues: () => v.slice(r - 1, r - 1 + (nr || 1)).map(x => x.slice(c - 1, c - 1 + (nc || 1))),
      getValue: () => (v[r - 1] || [])[c - 1], setValue: x => { (v[r - 1] = v[r - 1] || [])[c - 1] = x; } }),
    appendRow: row => { v.push(row.slice()); } };
};

// Cultural_Ledger fixture (sheet row in the comment). Run Cycle 120 unless a case says otherwise.
const CUL_ROWS = () => {
  const rows = [
    crow('CUL-A', 'Recent Namer', 'POP-90001', 40, 100),       // r2  sighted C100, named C115 → no fade
    crow('CUL-B', 'Silent Both', 'POP-90002', 40, 100),        // r3  sighted C100, named C105 → fade
    crow('CUL-C', 'Named Ten', 'POP-90003', 40, 100),          // r4  named C110 (exactly 10) → no fade
    crow('CUL-D', 'Named Eleven', 'POP-90004', 40, 100),       // r5  named C109 (11) → fade
    crow('CUL-E', 'Never Recent', 'POP-90005', 40, ''),        // r6  never sighted, named C118 → no fade
    crow('CUL-F', 'Never Old', 'POP-90006', 40, 0),            // r7  never sighted (0), named C80 → no fade
    crow('CUL-G', 'The Recent Family', 'POP-90001', 60, 100),  // r8  dynasty institution linking POP-90001 → fades
    crow('CUL-H', 'Recent Namer Alias', 'POP-90001', 30, 100), // r9  a second personal row of POP-90001, lower fame → not the target → fades
    crow('CUL-I', 'Byline Only', 'POP-90007', 40, 100),        // r10 only an own-work byline C119 → not a naming → fades
    crow('CUL-J', 'Hard Light', 'pop-90008 ', 40, 100),        // r11 named in a negative light C118 → restarts (link cell lower-case + space)
    crow('CUL-K', 'Media Room', 'POP-90009', 40, 100),         // r12 only a non-print (media-room) row C119 → fades
    crow('CUL-L', 'Future Dated', 'POP-90010', 40, 100)        // r13 a naming dated C999 → not yet printed at C120, ignored
  ];
  rows[6][C('FameCategory') - 1] = 'dynasty'; rows[6][C('RoleType') - 1] = 'Institution';
  return [CH].concat(rows);
};
const USE_ROWS = () => [UH].concat([
  ['C115', 115, 'Recent Namer', 'mentioned', 'm', 'R', 'Y', 'positive', ''],
  ['C90', 90, 'Recent Namer', 'mentioned', 'older', 'R', 'Y', '', ''],
  ['C105', 105, 'Silent Both', 'quoted', 'q', 'R', 'Y', '', ''],
  ['C110', 110, 'Named Ten', 'featured', 'f', 'R', 'Y', 'positive', ''],
  ['C109', 'C109', 'Named Eleven', 'referenced', 'r', 'R', 'Y', '', ''],           // a 'C109' cell — non-digits stripped
  ['C118', 118, 'Never Recent', 'mentioned', 'm', 'R', 'Y', '', ''],
  ['C80', 80, 'Never Old', 'mentioned', 'm', 'R', 'Y', '', ''],
  ['C119', 119, 'Byline Only', 'byline-landed', 'own piece', 'Byline Only', 'Y', '', ''],
  ['C119', 119, 'Byline Only', 'family-own-words', 'page', '', 'Y', '', ''],       // family row → not a naming
  ['C118', 118, 'Hard Light', 'quoted', 'q', 'R', 'Y', 'negative', ''],
  ['C119', 119, 'Media Room', 'mentioned', 'mr', 'R', 'Y', 'positive', 'media-room'],
  ['C999', 999, 'Future Dated', 'mentioned', 'm', 'R', 'Y', '', '']
]);
const LEDGER = () => ({ headers: LH.slice(), dirty: false, rows: [
  lrow('POP-90001', 'Recent', 'Namer'), lrow('POP-90002', 'Silent', 'Both'), lrow('POP-90003', 'Named', 'Ten'),
  lrow('POP-90004', 'Named', 'Eleven'), lrow('POP-90005', 'Never', 'Recent'), lrow('POP-90006', 'Never', 'Old'),
  lrow('POP-90007', 'Byline', 'Only'), lrow('POP-90008', 'Hard', 'Light'), lrow('POP-90009', 'Media', 'Room'),
  lrow('POP-90010', 'Future', 'Dated')] });

const world = (opts) => {
  opts = opts || {};
  const cul = tab(opts.cul || CUL_ROWS());
  const use = opts.noUsage ? null : tab(opts.use || USE_ROWS());
  const ctx = { summary: Object.assign({ cycleId: opts.cycle || 120, economicMood: 50 }, opts.summary || {}), config: {}, ledger: opts.ledger || LEDGER(),
    ss: { getSheetByName: n => n === 'Cultural_Ledger' ? cul : n === 'Citizen_Media_Usage' ? use : null } };
  fsb.ensureCulturalLedger_ = () => cul;
  return { ctx, cul, use };
};
// rows (sheet numbers) that took the −1 this Cycle
const fadedRows = ctx => {
  const acc = ctx._culturalFame;
  if (!acc) return '';
  return Object.keys(acc.rows).filter(k => acc.rows[k].decay === -1).map(Number).sort((a, b) => a - b).join();
};
const anyDecay = ctx => ctx._culturalFame ? Object.keys(ctx._culturalFame.rows).some(k => ctx._culturalFame.rows[k].decay !== 0) : false;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

console.log('engine.405 — the real Phase 5 pass, then the fade');
{
  errs.length = 0;
  const w = world();
  fsb.processMediaUsage_(w.ctx, 'C120', 120);
  const m = w.ctx.summary.paperLastCycleByPop;
  check('Phase 5 sets S.paperLastCycleByPop: the highest counted Cycle per citizen (115 over 90; C109 read as 109; negative counts; 999 kept as read)',
    m && m['POP-90001'] === 115 && m['POP-90002'] === 105 && m['POP-90003'] === 110 && m['POP-90004'] === 109 &&
    m['POP-90005'] === 118 && m['POP-90006'] === 80 && m['POP-90008'] === 118 && m['POP-90010'] === 999, JSON.stringify(m));
  check('Phase 5: a byline / family row and a non-print (media-room) row are not namings — no entry',
    m && !has(m, 'POP-90007') && !has(m, 'POP-90009'), JSON.stringify(m));
  fsb.decayCulturalFame_(w.ctx);
  const f = fadedRows(w.ctx);
  check('the fade by the rule at C120 — r3 (named 15 ago), r5 (11 ago), r8 (dynasty row), r9 (not the target), r10 (byline only), r12 (media room), r13 (named only at C999) fade; nothing else',
    f === '3,5,8,9,10,12,13', f);
  check('named within ten Cycles (r2, named C115, sighted C100) → no fade', !/(^|,)2(,|$)/.test(f), f);
  check('named exactly ten Cycles ago (r4, C110) → no fade; eleven ago (r5, C109) → fade', !/(^|,)4(,|$)/.test(f) && /(^|,)5(,|$)/.test(f), f);
  check('never sighted (r6 blank, named C118; r7 0, named C80) → no fade, named or not', !/(^|,)(6|7)(,|$)/.test(f), f);
  check('a negative-light naming restarts the clock (r11, named C118 in a hard light; link cell lower-case with a space)', !/(^|,)11(,|$)/.test(f), f);
  check('a naming dated after the run Cycle (r13, C999) is ignored: the row fades on its sighting clock', /(^|,)13(,|$)/.test(f), f);
  check('no Engine_Errors row on a normal run', errs.length === 0, JSON.stringify(errs));
}

console.log('engine.405 — the fade alone, hand-set map');
{
  const run = (map, cycle, opt) => {
    errs.length = 0;
    const summary = {};
    if (map !== undefined) summary.paperLastCycleByPop = map;
    const w = world({ cycle, summary });
    fsb.decayCulturalFame_(w.ctx);
    return { w, f: fadedRows(w.ctx), errs: errs.slice() };
  };
  const base = run({}, 120);
  check('map {} → today\'s behaviour exactly: every sighted row quiet more than ten Cycles fades (r2–r5, r8–r13); never-sighted r6 r7 do not',
    base.f === '2,3,4,5,8,9,10,11,12,13' && base.errs.length === 0, base.f + ' ' + JSON.stringify(base.errs));
  const abs = run(undefined, 120);
  check('map absent → no row fades and logEngineError_ is called exactly once (Phase7-FameFade, the paper record not read)',
    !anyDecay(abs.w.ctx) && abs.errs.length === 1 && /^Phase7-FameFade: /.test(abs.errs[0]) && /paper record/.test(abs.errs[0]),
    JSON.stringify(abs.errs) + ' ' + abs.f);
  const nul = run(null, 120);
  check('map null (not an object) → treated as absent: no fade, one Engine_Errors row', !anyDecay(nul.w.ctx) && nul.errs.length === 1, JSON.stringify(nul.errs));
  const capNow = run({ 'POP-90010': 999 }, 120);
  check('a naming dated C999 at C120 → ignored, r13 fades', /(^|,)13(,|$)/.test(capNow.f), capNow.f);
  const dateCell = run({ 'POP-90010': 20261115 }, 120);
  check('a Cycle cell that reads as a date (20261115) never spares the row', /(^|,)13(,|$)/.test(dateCell.f), dateCell.f);
  const capAt = run({ 'POP-90010': 999 }, 1009), capPast = run({ 'POP-90010': 999 }, 1010);
  check('the same naming once the real Cycle reaches it: C1009 (10 after) → no fade; C1010 (11 after) → fades',
    !/(^|,)13(,|$)/.test(capAt.f) && /(^|,)13(,|$)/.test(capPast.f), capAt.f + ' | ' + capPast.f);
  const dyn = run({ 'POP-90001': 119 }, 120);
  check('a recently named citizen: only the target row (r2) stops; the dynasty row r8 and the second row r9 still fade',
    !/(^|,)2(,|$)/.test(dyn.f) && /(^|,)8(,|$)/.test(dyn.f) && /(^|,)9(,|$)/.test(dyn.f), dyn.f);
  const nev = run({ 'POP-90005': 120, 'POP-90006': 120 }, 140);
  check('never sighted, named this Cycle or long ago → no clock, no fade (r6 r7 at C140)', !/(^|,)(6|7)(,|$)/.test(nev.f), nev.f);
  const older = run({ 'POP-90002': 50 }, 120);
  check('a naming older than the sighting never moves the clock earlier (r3 sighted C100, named C50 → fades as today)', /(^|,)3(,|$)/.test(older.f), older.f);

  // the inner catch reports through Engine_Errors as well as Logger
  errs.length = 0;
  const real = fsb.culturalTargetIdxByPop_;
  fsb.culturalTargetIdxByPop_ = () => { throw new Error('synthetic target failure'); };
  const t = world({ summary: { paperLastCycleByPop: { 'POP-90001': 119 } } });
  let threw = false;
  try { fsb.decayCulturalFame_(t.ctx); } catch (e) { threw = true; }
  fsb.culturalTargetIdxByPop_ = real;
  check('a throw inside the fade loop is caught and logged once through logEngineError_ (no longer only Logger)',
    !threw && errs.length === 1 && /synthetic target failure/.test(errs[0]), JSON.stringify(errs));

  // R2.1(d) fade coverage: a Famous-phase throw after the fade — the separate flush still writes the −1 on a silent row
  errs.length = 0;
  const d = world({ summary: { paperLastCycleByPop: {} } });
  try { fsb.decayCulturalFame_(d.ctx); throw new Error('synthetic Famous-phase failure'); } catch (e) { /* safePhaseCall_ logs and moves on */ }
  fsb.flushCulturalFame_(d.ctx);
  const cells = (d.ctx.persist ? d.ctx.persist.updates : []).filter(u => u.kind === 'cell' && u.address.col === C('FameScore') && u.address.row === 3);
  check('a Famous throw after the fade → the flush still writes the silent row\'s −1 (r3 40 → 39)', cells.length === 1 && cells[0].values[0][0] === 39,
    JSON.stringify(cells.map(u => u.values[0][0])));
}

console.log('engine.405 — Phase 5 key states (ran / did not run)');
{
  const STALE = { 'POP-90002': 119 };
  const p5 = (opts) => { const w = world(Object.assign({ summary: { paperLastCycleByPop: STALE } }, opts)); let msg = '';
    try { fsb.processMediaUsage_(w.ctx, 'C120', 120); } catch (e) { msg = e.message; } return { w, msg, S: w.ctx.summary }; };
  const ok = p5({});
  check('a normal run replaces a stale map with the finished one', ok.S.paperLastCycleByPop !== STALE && ok.S.paperLastCycleByPop['POP-90002'] === 105, JSON.stringify(ok.S.paperLastCycleByPop));
  const empty = p5({ use: [UH] });
  check('the tab read, header only → {} (ran, named nobody)', empty.S.paperLastCycleByPop && Object.keys(empty.S.paperLastCycleByPop).length === 0 && empty.S.paperLastCycleByPop !== STALE,
    JSON.stringify(empty.S.paperLastCycleByPop));
  const noSheet = p5({ noUsage: true });
  check('no Citizen_Media_Usage tab → absent (a stale value from earlier in the ctx is gone)', !has(noSheet.S, 'paperLastCycleByPop'), JSON.stringify(noSheet.S.paperLastCycleByPop));
  const noName = p5({ use: USE_ROWS().map(r => r.slice(0, 2).concat(['x'], r.slice(3))).map((r, i) => i === 0 ? ['Timestamp', 'Cycle', 'Who'].concat(UH.slice(3)) : r) });
  check('no name column → absent', !has(noName.S, 'paperLastCycleByPop'), JSON.stringify(noName.S.paperLastCycleByPop));
  const noCycle = p5({ use: USE_ROWS().map((r, i) => i === 0 ? ['Timestamp', 'Week'].concat(UH.slice(2)) : r) });
  check('no Cycle column → absent (did not run), paperFameByPop still built', !has(noCycle.S, 'paperLastCycleByPop') && noCycle.S.paperFameByPop['POP-90002'] === 1,
    JSON.stringify({ last: noCycle.S.paperLastCycleByPop, fame: noCycle.S.paperFameByPop }));
  const badCul = CUL_ROWS(); badCul[0] = badCul[0].slice(); badCul[0][C('FameScore') - 1] = 'Fame';
  const thrown = p5({ cul: badCul });
  check('a throw mid-pass (Cultural_Ledger lacks FameScore) → the pass throws and the map is absent', /lacks FameScore/.test(thrown.msg) && !has(thrown.S, 'paperLastCycleByPop'),
    thrown.msg + ' ' + JSON.stringify(thrown.S.paperLastCycleByPop));
  const noPop = LEDGER(); noPop.headers[0] = 'ID';
  const np = p5({ ledger: noPop });
  check('no POPID column on the ledger → absent (the record pass cannot run)', !has(np.S, 'paperLastCycleByPop'), JSON.stringify(np.S.paperLastCycleByPop));
  ['First', 'Last'].forEach(col => {
    // findColByName_ falls back to a prefix match, so 'Last' would find 'LastUpdated': both are renamed here
    const nf = LEDGER(); nf.headers = nf.headers.map(h => h.indexOf(col) === 0 ? 'X' + h : h);
    const r = p5({ ledger: nf });
    check('no ' + col + ' column on the ledger (no name resolves) → absent, not {} (agy #1)', !has(r.S, 'paperLastCycleByPop'), JSON.stringify(r.S.paperLastCycleByPop));
  });
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
