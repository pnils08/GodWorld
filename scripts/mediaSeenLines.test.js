'use strict';
// infrastructure.22 (owner 2026-12-13, the two lines word for word; the paper's own featured people included):
// a followed citizen the paper profiles or features gets one line on their own record, written by the one reader
// of every Citizen_Media_Usage row — Phase 5 processMediaUsage_ — through ctx.ledger and a queued LifeHistory_Log
// row, committed at Phase 10 with the row's Processed mark. No Advancement_Intake1 row; UsageCount and the
// paper's fame unchanged.
// Run: node scripts/mediaSeenLines.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

const logs = [], intents = [], marks = [];
const sandbox = {
  Logger: { log(m) { logs.push(String(m)); } },
  queueAppendIntent_: (ctx, tab, row) => intents.push({ tab, row }),
  queueCellIntent_: (ctx, tab, r, c, v) => marks.push([tab, r, c, v]),
  registerCulturalEntity_: () => {},
  recordRipple_: () => {},
};
// the real fame rules and accumulator (culturalLedger.js), in their own vm — the pass reads them as the engine's global scope has them
const clCells = [];
const cl = vm.createContext({ Logger: { log() {} }, Math, String, Number, Array, Object, JSON });
['phase07-evening-media/updateMediaSpread.js', 'phase07-evening-media/updateTrendTrajectory.js', 'phase03-population/updateCityTier.js', 'phase07-evening-media/culturalLedger.js'].forEach((f) => vm.runInContext(R(f), cl));
cl.queueCellIntent_ = (ctx, tab, r, c, v) => clCells.push([tab, r, c, v]);
for (const k of ['paperFameDelta_', 'culturalFameAddPaper_', 'culturalFameMarkFloor_', 'culturalFameAccum_', 'flushCulturalFame_']) sandbox[k] = cl[k];
// the executor's stamp / who helpers the pass's direct-append normalizer calls (engine.361), as the engine's global scope has them
const px = vm.createContext({ Logger: { log() {} }, Utilities: { sleep() {} } });
vm.runInContext(R('phase10-persistence/persistenceExecutor.js'), px);
sandbox.bareCycleStampToInWorld_ = px.bareCycleStampToInWorld_;
sandbox.lifeHistoryWhoMap_ = px.lifeHistoryWhoMap_;
const src = R('phase01-config/advanceSimulationCalendar.js') + '\n' + R('phase05-citizens/processAdvancementIntake.js');
const E = new Function(...Object.keys(sandbox), src + '\nreturn { processMediaUsage_, MEDIA_SEEN_LINES_, MEDIA_SEEN_TAG_ };')(...Object.values(sandbox));
const dialMap = require(path.resolve(__dirname, '..', 'utilities/citizenDialMap.js'));

let n = 0, fail = 0;
function check(name, cond, detail) { n++; if (cond) console.log('  ok   ' + name); else { fail++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); } }

const H = ['POPID', 'First', 'Last', 'Tier', 'ClockMode', 'UsageCount', 'Status', 'LifeHistory', 'LastUpdated', 'Neighborhood', 'Famous'];
const ledgerRow = (pop, first, last, extra) => Object.assign([pop, first, last, 4, 'ENGINE', 2, 'Active', 'Y3C15 — [Work-Drive-Up-S] stayed late', '', 'Fruitvale', ''], extra || {});
const LEDGER = () => [
  ledgerRow('POP-00926', 'Briar', 'Soto'),
  ledgerRow('POP-00300', 'Lila', 'Mezran', { 9: 'Temescal', 7: '' }),
  ledgerRow('POP-00410', 'Sam', 'Reyes', { 9: 'Jack London' }),
  ledgerRow('POP-00411', 'Sam', 'Reyes', { 9: 'Laurel' }),                  // two people, one name
  ledgerRow('POP-00520', 'Ada', 'Okoro', { 6: 'Deceased', 7: 'Y3C14 — [Death] died' }),
  ledgerRow('POP-00600', 'Rosa', 'Núñez', { 6: 'Retired', 9: 'Dimond' }),
];
const UH = ['Timestamp', 'Cycle', 'CitizenName', 'UsageType', 'Context', 'Reporter', 'Processed', 'Sentiment', 'Source'];
// [name, type, source, sentiment, processed]
const usageRows = (entries) => [UH.slice()].concat(entries.map(([nm, t, s, se, p]) => ['C119', '119', nm, t, 'culture_c119_kai-marston', 'Kai Marston', p || '', se || '', s || '']));
const CUL = () => [['Name', 'UniverseLinks', 'FameScore', 'LastSeenCycle'], ['Briar Soto', 'POP-00926', 30, 110], ['Rosa Núñez', 'POP-00600', 20, 110]];
function world(entries, opts = {}) {
  const usage = usageRows(entries);
  const adv = { calls: 0 };
  const lhDirect = [];
  const tabs = {
    Citizen_Media_Usage: { getLastRow: () => usage.length, getDataRange: () => ({ getValues: () => usage.map((r) => r.slice()) }), getRange: (r, c) => ({ setValue: (v) => { (usage[r - 1] = usage[r - 1] || [])[c - 1] = v; } }) },
    Cultural_Ledger: { getLastRow: () => CUL().length, getDataRange: () => ({ getValues: () => CUL() }) },
    LifeHistory_Log: { appendRow: (row) => lhDirect.push(row.slice()), getLastRow: () => 1, getRange: () => ({}), getDataRange: () => ({ getValues: () => [[]] }) },
    Advancement_Intake1: new Proxy({}, { get: () => { adv.calls++; return () => ({}); } }),
  };
  const ctx = { summary: { cycleRef: opts.cycleRef || 'Y3C16', cycleId: opts.cycle || 120 }, ss: { getSheetByName: (nm) => tabs[nm] || null },
    ledger: { headers: H.slice(), rows: opts.rows || LEDGER(), dirty: false } };
  if (opts.manual) { ctx.manualRun = true; ctx.summary = { cycleId: opts.cycle || 120 }; }
  return { ctx, usage, adv, lhDirect };
}
const run = (w, cycle) => { logs.length = 0; intents.length = 0; marks.length = 0; return E.processMediaUsage_(w.ctx, 'C' + (cycle || 120), cycle || 120); };
// Phase 10 for the Processed marks: the queued cell intents land on the usage rows
const commitMarks = (w) => { for (const m of marks) if (m[0] === 'Citizen_Media_Usage') w.usage[m[1] - 1][m[2] - 1] = m[3]; };
const life = (w, pop) => w.ctx.ledger.rows.find((r) => r[0] === pop)[7];
const seenIntents = () => intents.filter((i) => i.tab === 'LifeHistory_Log' && /^Media-Sociability-Up-S\|/.test(i.row[3]));
const FEAT = 'saw themselves featured in the Bay Tribune', PROF = 'read their own profile in the Bay Tribune';

console.log('\n1. the tag and the words');
check('the owner\'s two lines, word for word', E.MEDIA_SEEN_LINES_.featured === FEAT && E.MEDIA_SEEN_LINES_.profiled === PROF);
check('tag Media-Sociability-Up-S moves sociability one step and no other dial', E.MEDIA_SEEN_TAG_ === 'Media-Sociability-Up-S' &&
  JSON.stringify(dialMap.nudgesForEvent_(E.MEDIA_SEEN_TAG_, 1, FEAT)) === '{"sociability":1}' && JSON.stringify(dialMap.nudgesForEvent_(E.MEDIA_SEEN_TAG_, 1, PROF)) === '{"sociability":1}');
{
  // the Phase-9 fold reads the cell line back as this Cycle's tagged entry (it folds entries above the watermark —
  // this pins the parse; the fold order itself, Phase 5 before Phase 9, is the runner's, read not run)
  const cx = vm.createContext({ Logger: { log() {} } });
  vm.runInContext(R('utilities/compressLifeHistory.js'), cx);
  const e = cx.parseHistoryLine_('Y3C16 — [' + E.MEDIA_SEEN_TAG_ + '] ' + FEAT);
  check('the fold parses the line as cycle 120, tag Media-Sociability-Up-S', !!e && e.cycle === 120 && e.tag === 'Media-Sociability-Up-S', JSON.stringify(e));
}

console.log('\n2. the paper\'s featured row (blank Source) and a media-room profiled row');
{
  const w = world([['Briar Soto', 'featured', '', ''], ['Lila Mezran', 'profiled', 'media-room', '']]);
  run(w);
  check('featured (the paper\'s own row): the line on the citizen\'s cell', life(w, 'POP-00926') === 'Y3C15 — [Work-Drive-Up-S] stayed late\nY3C16 — [Media-Sociability-Up-S] ' + FEAT, life(w, 'POP-00926'));
  check('profiled (the media-room copy): the line on an empty cell', life(w, 'POP-00300') === 'Y3C16 — [Media-Sociability-Up-S] ' + PROF, life(w, 'POP-00300'));
  const si = seenIntents();
  check('one queued LifeHistory_Log row each, all nine columns from the row itself', si.length === 2 &&
    JSON.stringify(si[0].row) === JSON.stringify(['Y3C16', 'POP-00926', 'Briar Soto', 'Media-Sociability-Up-S|media|featured', FEAT, 'Fruitvale', 120, '', '']) &&
    JSON.stringify(si[1].row) === JSON.stringify(['Y3C16', 'POP-00300', 'Lila Mezran', 'Media-Sociability-Up-S|media|profiled', PROF, 'Temescal', 120, '', '']), JSON.stringify(si));
  check('each row\'s Processed mark is queued in the same pass (rows 2, 3 → Y)', marks.filter((m) => m[0] === 'Citizen_Media_Usage' && m[3] === 'Y').map((m) => m[1]).join() === '2,3');
  check('ledger dirty — the cell commits with ctx.ledger at Phase 10', w.ctx.ledger.dirty === true);
  check('no Advancement_Intake1 access', w.adv.calls === 0);
  check('UsageCount still +1 each, Tier untouched', w.ctx.ledger.rows[0][5] === 3 && w.ctx.ledger.rows[1][5] === 3 && w.ctx.ledger.rows[0][3] === 4);
  // the line dirties the ledger itself — it does not ride the count's flag (a ledger with no UsageCount column)
  const nu = world([['Briar Soto', 'featured', '', '']]);
  nu.ctx.ledger.headers[5] = 'Appearances';   // not a prefix match either (findColByName_ falls back to startsWith)
  run(nu);
  check('the line alone marks ctx.ledger dirty (no UsageCount column)', nu.ctx.ledger.dirty === true && life(nu, 'POP-00926').endsWith(FEAT));
}

console.log('\n3. mentioned / quoted / other kinds: no line');
{
  const w = world([['Briar Soto', 'mentioned', '', ''], ['Lila Mezran', 'quoted', 'media-room', ''], ['Rosa Nunez', 'profile', '', '']]);
  run(w);
  check('no media line on any cell', !/Media-Sociability-Up-S/.test(w.ctx.ledger.rows.map((r) => r[7]).join('\n')));
  check('no media log row', seenIntents().length === 0);
  check('the counts move as before', w.ctx.ledger.rows[0][5] === 3 && w.ctx.ledger.rows[1][5] === 3 && w.ctx.ledger.rows[5][5] === 3);
}

console.log('\n4. exactly once per usage row');
{
  const w = world([['Briar Soto', 'featured', '', '']]);
  run(w); commitMarks(w);
  const after1 = life(w, 'POP-00926');
  run(w);   // the same pass again over the committed tab (a re-run)
  check('a re-run reads the row as Processed: no second line, no log row, no count', life(w, 'POP-00926') === after1 && seenIntents().length === 0 && w.ctx.ledger.rows[0][5] === 3);
  w.ctx.summary = { cycleRef: 'Y3C17', cycleId: 121 };
  run(w, 121);   // the next Cycle reads the same tab
  check('the next Cycle re-reading the same row: nothing (one line on the record)', life(w, 'POP-00926') === after1 && (after1.match(/Media-Sociability-Up-S/g) || []).length === 1 && seenIntents().length === 0);
  // a new featured row in the next Cycle is a new piece — its own line
  w.usage.push(['C120', '120', 'Briar Soto', 'featured', 'sports_c120_p-slayer', 'P Slayer', '', '', '']);
  run(w, 121);
  check('a new featured row next Cycle: its own line, stamped that Cycle', (life(w, 'POP-00926').match(/Media-Sociability-Up-S/g) || []).length === 2 && /Y3C17 — \[Media-Sociability-Up-S\] saw themselves featured/.test(life(w, 'POP-00926')));
  // the guarantee is the mark: without Phase 10 the row is unprocessed and would be read again
  const g = world([['Briar Soto', 'featured', '', '']]);
  run(g);
  const lineMark = marks.find((m) => m[0] === 'Citizen_Media_Usage' && m[1] === 2);
  check('the line and its row\'s Processed mark leave the pass together (mark queued for the row that wrote the line)', !!lineMark && lineMark[3] === 'Y' && seenIntents().length === 1);
}

console.log('\n5. one line per kind per citizen per pass');
{
  const w = world([['Briar Soto', 'featured', '', ''], ['Briar Soto', 'featured', 'media-room', ''], ['Briar Soto', 'profiled', 'media-room', '']]);
  run(w);
  const lines = life(w, 'POP-00926').split('\n').slice(1);
  check('two pieces featuring her + one profile: two lines, profile first', lines.length === 2 && lines[0].endsWith(PROF) && lines[1].endsWith(FEAT), JSON.stringify(lines));
  check('two log rows', seenIntents().length === 2);
  check('every row still counted and marked', w.ctx.ledger.rows[0][5] === 5 && marks.filter((m) => m[0] === 'Citizen_Media_Usage').length === 3);
}

console.log('\n6. never a guessed person');
{
  const u = world([['Neve Newcomer', 'featured', '', '']]);
  run(u);
  check('unmatched: nothing written', seenIntents().length === 0 && !/Media-Sociability-Up-S/.test(u.ctx.ledger.rows.map((r) => r[7]).join()));
  check('unmatched: one log line', logs.filter((m) => /featured "Neve Newcomer" matches no one on Simulation_Ledger — no media line/.test(m)).length === 1, JSON.stringify(logs));
  const a = world([['Sam Reyes', 'profiled', 'media-room', '']]);
  run(a);
  check('ambiguous: neither Sam Reyes gets a line', seenIntents().length === 0 && a.ctx.ledger.rows[2][7] === a.ctx.ledger.rows[3][7] && !/Media-Sociability/.test(a.ctx.ledger.rows[2][7]));
  check('ambiguous: one log line (the pass\'s own)', logs.filter((m) => /Sam Reyes/.test(m)).length === 1 && logs.some((m) => /ambiguous name "Sam Reyes" matches 2 ledger rows/.test(m)), JSON.stringify(logs));
  const d = world([['Ada Okoro', 'profiled', '', '']]);
  run(d);
  check('deceased (an obituary is a profile): no line, no log row', d.ctx.ledger.rows[4][7] === 'Y3C14 — [Death] died' && seenIntents().length === 0);
  check('deceased: one log line', logs.filter((m) => /POP-00520 "Ada Okoro" \(profiled\) is deceased — no media line/.test(m)).length === 1);
  const s = world([['Keane', 'featured', '', '']]);
  run(s);
  check('one bare name: nothing, one log line', seenIntents().length === 0 && logs.filter((m) => /featured "Keane" is not a first and last name — no media line/.test(m)).length === 1);
  const h = world([['Dr. Lila Mezran', 'profiled', '', ''], ['Rosa Nunez', 'featured', '', '']]);
  run(h);
  check('the pass\'s own name rules: a leading title off a three-word name; accents fold; Retired reads the paper',
    life(h, 'POP-00300') === 'Y3C16 — [Media-Sociability-Up-S] ' + PROF && life(h, 'POP-00600').endsWith('Y3C16 — [Media-Sociability-Up-S] ' + FEAT));
  check('no Advancement_Intake1 access in any of these', [u, a, d, s, h].every((x) => x.adv.calls === 0));
}

console.log('\n7. a featured / profiled row in a hard light (owner 2026-12-13: unkind coverage is not recognition)');
{
  const w = world([['Briar Soto', 'featured', '', 'negative'], ['Lila Mezran', 'profiled', 'media-room', 'negative']]);
  run(w);
  const lines = life(w, 'POP-00926').split('\n');
  check('featured in a hard light: only the hard-light line, no media-seen line', lines.some((l) => /\[Media-Composure-Down-M\] Named in a hard light/.test(l)) && !lines.some((l) => /Media-Sociability-Up-S/.test(l)), JSON.stringify(lines));
  check('profiled in a hard light: only the hard-light line', /\[Media-Composure-Down-M\] Named in a hard light/.test(life(w, 'POP-00300')) && !/Media-Sociability-Up-S/.test(life(w, 'POP-00300')), life(w, 'POP-00300'));
  check('no media-seen log row; the hard-light log rows stand', seenIntents().length === 0 && intents.filter((i) => i.tab === 'LifeHistory_Log' && /^Media\|hard-light/.test(i.row[3])).length === 2);
  check('no "no media line" log for a hard-light row (it was never a candidate)', !logs.some((m) => /no media line/.test(m)), JSON.stringify(logs));
  check('the count moves as a hard light always did (2 → 1)', w.ctx.ledger.rows[0][5] === 1);
  // the ruling is per row: a kind piece the same week is its own coverage and gets its line
  const m = world([['Briar Soto', 'featured', '', 'negative'], ['Briar Soto', 'featured', '', 'positive']]);
  run(m);
  const ml = life(m, 'POP-00926').split('\n');
  check('a hard-light piece and a kind piece the same week: the hard-light line and one featured line', ml.filter((l) => /Named in a hard light/.test(l)).length === 1 && ml.filter((l) => l.endsWith(FEAT)).length === 1, JSON.stringify(ml));
}

console.log('\n8. the manual runner (no Phase 10)');
{
  const w = world([['Briar Soto', 'featured', '', '']], { manual: true });
  run(w);
  check('the log row goes direct (as its Processed marks do); the pass\'s normalizer turns the bare C120 into Y3C16', w.lhDirect.length === 1 &&
    w.lhDirect[0][0] === 'Y3C16' && w.lhDirect[0][3] === 'Media-Sociability-Up-S|media|featured' && seenIntents().length === 0, JSON.stringify(w.lhDirect));
  check('the cell line carries the same Y3C16 (the Cycle by its own number, never "C?")', life(w, 'POP-00926').endsWith('\nY3C16 — [Media-Sociability-Up-S] ' + FEAT), life(w, 'POP-00926'));
}

console.log('\n9. the paper\'s fame is unchanged');
{
  // the one record rule, pinned: featured is coverage; profiled is not on the list; media-room scores 0
  const pd = cl.paperFameDelta_;
  const pins = [[['featured', '', ''], 1], [['featured', 'positive', ''], 5], [['featured', 'negative', ''], -2], [['featured', '', 'media-room'], 0], [['featured', '', 'print'], 1],
    [['profiled', '', ''], 0], [['profiled', 'positive', 'media-room'], 0], [['mentioned', '', ''], 1], [['quoted', 'positive', ''], 5]];
  check('paperFameDelta_ pins (featured 1/5/−2, media-room 0, profiled 0, mentioned 1, quoted+ 5)', pins.every(([a, want]) => pd(a[0], a[1], a[2]) === want), JSON.stringify(pins.map(([a]) => pd(a[0], a[1], a[2]))));
  const w = world([['Briar Soto', 'featured', '', 'positive'], ['Briar Soto', 'profiled', 'media-room', ''], ['Rosa Nunez', 'featured', 'media-room', '']]);
  run(w);
  check('the whole-tab paper record: Briar +5 (featured, positive, print), Rosa 0 (media-room)', JSON.stringify(w.ctx.summary.paperFameByPop) === '{"POP-00926":5}', JSON.stringify(w.ctx.summary.paperFameByPop));
  clCells.length = 0;
  cl.flushCulturalFame_(w.ctx);
  check('the flush: Briar 30 → 35 on her Cultural_Ledger row, Rosa untouched', clCells.filter((c) => c[2] === 3).map((c) => c.join()).join(' ') === 'Cultural_Ledger,2,3,35', JSON.stringify(clCells));
}

console.log('\nmediaSeenLines.test.js: ' + (n - fail) + '/' + n + ' passed');
if (fail) process.exit(1);
