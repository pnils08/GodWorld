// COPY for the 2026-12-14 re-bench (stage 150 + e390 at 0d55be6ab): grab() also finds a top-level function; receipt written beside this copy.
// engine.390 U8 — the looking-for-work lines (drafts, for the builder word for word) and the six live at-work rows they need fixed.
//
// Shape (the down-lines pattern, scripts/downLinesEclPool.js): one PoolKey a dial, `unemployed.<dial>`, an up and a down
// line in each (family: an up and a down for the married, an up and a down for parents, so each shape draws both ways —
// agy F5.2); Conditions `lifestate=unemployed` (the e390 loader's new term); first tag a whitelisted source whose kind
// moves nothing on its own, so the generator writes the graded form from the row's own `dial:<dial>:<up|down>` tag (band S,
// one step). No slots, no named place, no old job or title (an 18-year-old with no seat draws these — agy F1.1), no
// weekly money coming in (past the benefit Income is 0 — agy F1.3), no benefit.
// Rate: balanceContentLedgerPoolWeights_ gives each eligible PoolKey bucketMass = ledgerTotal / K, so a key's share is
// about 1/K of the tab's draws; Weight sets a row's share inside its key and moves ledgerTotal for every key (agy F5.1).
// Measured on live C116-C119 (rate.js): the retirees' one pool drew 0-2 a Cycle across ~40 retirees, ~3% a retiree-week;
// an out-of-work adult has 29 eligible keys, a retiree 30 (keys2.js). Eight more keys (K 29 -> 37) draw ~6.5x one key
// (agy F5.1): about one week in five. Builder 2026-12-10: "About 1 week in 5".
//
// FIXES: live rows about being at work that an out-of-work citizen could draw (reach.js; agy F3.1 found the four reach.js
// missed by holding undocked and wealth fixed). Each gains `lifestate=working` (U3: no work lines while Unemployed).
// The coded win-streak line "wore the cap to work…" (generateCitizensEvents.js) is reworded in e390, not here.
//
//   node lines.js                               validate: loader, reach, written tag + move (no sheet read)
//   node lines.js --target bench|live           dry run against the tab: preflight through the e390 loader
//   node lines.js --target bench|live --apply   append the rows, edit the FIXES, read back
// Live only after the e390 PROD push: the PROD loader skips a row carrying a term it does not know (lifestate=unemployed).
const fs = require('fs');
const path = require('path');
const W = process.env.E390 || '/root/GodWorld-e390/';
const AUTH = 'auth:es-1210';
const U = 'lifestate=unemployed';

// [dial, up|down, text, source, extra conditions, extra tags]
const MARRIED = 'married', PARENT = 'children>=1; age>=26; age<=50'   // kids at home: family.parenting's school-age and teen bands (agy re-review 1);
const LINES = [
  ['composure', 'up',   'cooked a week of dinners from one big pot and called it a win', 'source:economy', '', ''],
  ['composure', 'down', 'got a polite no by email an hour after the interview and read it three times', 'source:reflection', '', ''],
  ['drive',     'up',   'rewrote the résumé from the top and had it sent out before noon', 'source:reflection', '', 'when:morning'],
  ['drive',     'down', 'meant to call about a posting and let the office close before dialing', 'source:reflection', '', 'when:afternoon'],
  ['sociability', 'up', 'asked around at the corner store and came home with the name of someone hiring', 'source:communityLife', '', ''],
  ['sociability', 'down', 'kept the visit with the neighbors short so no one would ask about work', 'source:communityLife', '', ''],
  ['warmth',    'up',   'spent a free afternoon helping an older neighbor fix a loose porch step', 'source:reflection', '', 'when:afternoon'],
  ['warmth',    'down', 'half-listened to a friend\'s good news and felt worse for it afterward', 'source:reflection', '', ''],
  ['family',    'up',   'took a long walk with their partner, the first in months there was time for', 'source:familyLife', MARRIED, ''],
  ['family',    'down', 'snapped at their partner over something small and knew it was the search talking', 'source:familyLife', MARRIED, 'when:evening'],
  ['family',    'up',   'was home when the family came in and heard about everyone\'s day, for once', 'source:familyLife', PARENT, 'when:evening'],
  ['family',    'down', 'kept the search quiet at home and was short with everyone because of it', 'source:familyLife', PARENT, ''],
  ['outabout',  'up',   'walked the whole shopping strip reading every help-wanted sign', 'source:homeLife', '', ''],
  ['outabout',  'down', 'stayed in all week so the money would not go anywhere', 'source:homeLife', '', 'act:rest'],
  ['openness',  'up',   'sat in on a free evening class in a trade never tried before', 'source:curiosity', '', 'when:evening'],
  ['openness',  'down', 'passed over a listing in a different line of work without reading past the title', 'source:curiosity', '', ''],
  ['integrity', 'up',   'told the truth on an application about what they could and could not do yet', 'source:identity', '', ''],
  ['integrity', 'down', 'padded an application with a skill they had only watched someone else do', 'source:identity', '', '']
];
const N = LINES.length;
// [sheet row, PoolKey, text head, Conditions as read, Conditions after]
const FIXES = [
  [214, 'work.tech', 'watched the morning shuttles roll along the waterfront', 'wealth<=5', 'wealth<=5; lifestate=working'],
  [215, 'work.hospital', 'grabbed coffee from the cart outside the hospital', '', 'lifestate=working'],
  [229, 'work.tech', 'checked the housing market in Rockridge on their lunch break', 'wealth>=8', 'wealth>=8; lifestate=working'],
  [255, 'family.parenting', 'showed up to work with a burp cloth', 'children>=1; age>=18; age<=30', 'children>=1; age>=18; age<=30; lifestate=working'],
  [849, 'culture.spacemolt-show', 'put UNDOCKED on at work', 'undocked', 'undocked; lifestate=working'],
  [850, 'culture.spacemolt-show', 'checked the board on the walk to work', 'undocked', 'undocked; lifestate=working']
];
// The three coded lines the same citizens already get (citizenDialMap.js PRESSURE_TEXT.unemployed) — none repeated.
const PRESSURE = ['another week of applications and no callback', 'checked the listings before coffee, nothing new', 'told a neighbor the job search was going fine'];

function rows() {
  return LINES.map(([dial, dir, text, src, cond, extra]) => ['line', 'unemployed.' + dial, '', text, 1,
    [U].concat(cond ? [cond] : []).join('; '), [src, AUTH, 'dial:' + dial + ':' + dir].concat(extra ? [extra] : []).join(','), '', 'yes']);
}

// --- the candidate's own code, read from the worktree -------------------------------------------------------------
global.Logger = { log() {} };
eval(fs.readFileSync(W + 'phase02-world-state/loadEventContentLedger.js', 'utf8'));
eval(fs.readFileSync(W + 'phase05-citizens/citizenContextBuilder.js', 'utf8').replace(/^function buildCitizenContext[\s\S]*$/m, ''));
const DM = require(W + 'utilities/citizenDialMap.js');
const GEN = fs.readFileSync(W + 'phase05-citizens/generateCitizensEvents.js', 'utf8');
function grab(name) { let a = GEN.indexOf('  function ' + name + '('); if (a < 0) a = GEN.indexOf('\nfunction ' + name + '('); if (a < 0) throw new Error('no ' + name); let d = 0, i = GEN.indexOf('{', a);
  for (; i < GEN.length; i++) { if (GEN[i] === '{') d++; else if (GEN[i] === '}') { d--; if (!d) break; } } return GEN.slice(a, i + 1); }
function grabVar(name) { const a = GEN.indexOf('  var ' + name + ' ='); if (a < 0) throw new Error('no ' + name); return GEN.slice(a, GEN.indexOf('};', a) + 2); }
const nudgesForEvent_ = DM.nudgesForEvent_, gradedTag_ = DM.gradedTag_ || function () { return ''; };
eval([grab('primaryFromTags'), grabVar('DIAL_BY_FACT_TAG'), grabVar('DIAL_BY_SOURCE'), 'var FACT_DOWN_RE = /:(negative|down|low|bad|loss|moderate-low)$/i; var FACT_UP_RE = /:(positive|up|high|good|win|moderate-high)$/i;',
  grabVar('GRADED_ONLY_KIND_'), grabVar('GRADED_ONLY_SOURCE_'), grab('gradedOnlyBySource_'), grab('kindMovesNothing_'),
  'var GRADED_DIALS_ = ["drive","sociability","warmth","openness","composure","integrity","family","outabout","fandom"];', grab('gradedTagFor_'),
  'var CONTENT_DIAL_RAMP = 10;', grab('contentDialTermShare_'), grab('evalContentConditions_')].join('\n'));

function loadTab(tab) { const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => tab }) } : null } };
  loadEventContentLedger_(ctx); return ctx.summary.contentLedger; }
const HDR = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];

function applyFixes(tab) {   // tab: header + rows as on the sheet (row n = index n-1); returns a copy with the FIXES written
  return tab.map((r, i) => { const f = FIXES.find(x => x[0] === i + 1); return f ? r.slice(0, 5).concat([f[4]]).concat(r.slice(6)) : r; });
}
function checkFixRows(tab) {  // each FIX row is the row as read, or already fixed; returns the rows still to edit
  const todo = [];
  for (const f of FIXES) { const [row, pk, head, from, to] = f, r = tab[row - 1] || [], cond = String(r[5] == null ? '' : r[5]).trim();
    if (String(r[1]) !== pk || String(r[3]).indexOf(head) !== 0 || (cond !== from && cond !== to)) throw new Error('row ' + row + ' is not the fix row as read: ' + JSON.stringify(r));
    if (cond === from) todo.push(f); }
  return todo;
}

function validate() {
  const add = rows(), fail = [];
  const L = loadTab([HDR].concat(add));
  if (L.skipped !== 0) fail.push('loader skipped ' + L.skipped + ' of the ' + N);
  const adult = { warmth: 50, drive: 50, outabout: 50, wealth: 4 };
  const who = {
    outOfWork:  [Object.assign({ lifestate: 'unemployed', band: 'adult', age: 40, children: 1, married: true }, adult), { working: 'unemployed', band: 'adult', isMinor: false, statusNorm: 'unemployed' }],
    working:    [Object.assign({ lifestate: 'working', band: 'adult', age: 40, children: 1, married: true }, adult), { working: 'working', band: 'adult', isMinor: false, statusNorm: 'active' }],
    retired:    [Object.assign({ lifestate: 'retired', band: 'senior', age: 70, children: 1, married: true }, adult), { working: 'retired', band: 'senior', isMinor: false, statusNorm: 'retired' }],
    student:    [{ lifestate: 'student', band: 'teen', age: 16, children: 0, married: false }, { working: 'student', band: 'teen', isMinor: true, statusNorm: 'active' }]
  };
  const seen = {};
  for (const pk in L.lines) for (const e of L.lines[pk]) {
    const reach = Object.keys(who).filter(k => evalContentConditions_(e.conditions, who[k][0]) && isEventEligible_(who[k][1], eventClassFromTags_(e.tags)));
    const kind = primaryFromTags(e.tags);
    const graded = GRADED_ONLY_KIND_[kind] === true || gradedOnlyBySource_(e.tags) || kindMovesNothing_(kind, e.text);
    const tag = graded ? gradedTagFor_(kind, e.tags) : kind + ' (BARE)';
    const fx = DM.nudgesForEvent_(tag, 1, e.text);
    const want = e.tags.find(t => /^dial:/.test(t)).split(':');
    const ok = graded && fx[want[1]] === (want[2] === 'up' ? 1 : -1) && Object.keys(fx).length === 1 && reach.join() === 'outOfWork';
    if (!ok) fail.push(pk + ' "' + e.text + '" reach=' + reach + ' tag=' + tag + ' fx=' + JSON.stringify(fx));
    if (PRESSURE.some(p => p === e.text)) fail.push('repeats a pressure line: ' + e.text);
    seen[e.text] = 1;
    console.log(pad(pk, 22) + pad('[' + tag + ']', 34) + pad(JSON.stringify(fx), 18) + e.text);
  }
  if (Object.keys(seen).length !== N) fail.push('want ' + N + ' distinct lines, got ' + Object.keys(seen).length);
  // each pool, for each family shape and age: as many up rows as down rows (agy F5.2), and the family rows by shape
  const shapes = [];
  for (const married of [false, true]) for (const children of [0, 2]) for (const age of [19, 40, 60]) shapes.push({ lifestate: 'unemployed', married, children, age });
  for (const sc of shapes) for (const pk in L.lines) {
    const el = L.lines[pk].filter(e => evalContentConditions_(e.conditions, sc));
    const up = el.filter(e => e.tags.some(t => /^dial:[a-z]+:up$/.test(t))).length;
    if (up * 2 !== el.length) fail.push(pk + ' uneven for ' + JSON.stringify(sc) + ': ' + up + ' up of ' + el.length);
    if (pk === 'unemployed.family') {
      const expect = (sc.married ? 2 : 0) + (sc.children >= 1 && sc.age >= 26 && sc.age <= 50 ? 2 : 0);
      if (el.length !== expect) fail.push('family rows for ' + JSON.stringify(sc) + ': ' + el.length + ', want ' + expect);
    }
  }
  // the FIXES (on the live copy beside this file): each reaches some out-of-work adult before, none after; a worker keeps it
  const live = JSON.parse(fs.readFileSync(path.join(__dirname, 'ecl-live.json'), 'utf8'));
  checkFixRows(live);
  for (const [row, , , from, to] of FIXES) {
    const bf = parseContentConditions_(from), af = parseContentConditions_(to);
    const sc = l => [4, 9].map(w => ({ lifestate: l, wealth: w, undocked: true, children: 1, age: 26 }));
    if (!af) { fail.push('row ' + row + ': fix does not parse'); continue; }
    if (!sc('unemployed').some(x => evalContentConditions_(bf, x))) fail.push('row ' + row + ': reached no out-of-work adult before');
    if (sc('unemployed').some(x => evalContentConditions_(af, x))) fail.push('row ' + row + ': still reaches an out-of-work adult');
    if (!sc('working').some(x => evalContentConditions_(af, x))) fail.push('row ' + row + ': a worker no longer draws it');
  }
  console.log(fail.length ? 'FAIL\n  ' + fail.join('\n  ') : 'PASS: ' + N + ' rows load (0 skipped); each reaches out-of-work adults only; each writes one graded step on its own dial; every pool even up/down for every family shape; ' + FIXES.length + ' fixes move out-of-work adults off and keep workers');
  if (fail.length) process.exit(1);
}
function pad(s, n) { s = String(s); return s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length); }

async function sheet(target, apply) {
  require('/root/GodWorld/lib/env');
  const sheets = require('/root/GodWorld/lib/sheets');
  const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
  const id = target === 'bench' ? BENCH : process.env.GODWORLD_SHEET_ID;
  if (target === 'bench' && BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = id;
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  if ((target === 'bench') !== (title === BENCH_TITLE)) throw new Error(target + ' resolves to "' + title + '"');
  console.log('TARGET ' + target + ' "' + title + '"' + (apply ? ' (WRITE)' : ' (dry)'));
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: id, range: 'Event_Content_Ledger', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const tab = await read();
  if (JSON.stringify(tab[0].slice(0, 9).map(String)) !== JSON.stringify(HDR)) throw new Error('header ' + JSON.stringify(tab[0]));
  if (tab.some((r, i) => i > 0 && /^unemployed\./.test(String(r[1] || '')))) throw new Error('unemployed.* rows already on the tab — never a second load');
  const todo = checkFixRows(tab);   // a re-run after a cut-off write: the edits already made are kept, the append runs once
  console.log('FIXES to write: ' + todo.length + ' of ' + FIXES.length + (todo.length < FIXES.length ? ' (the rest already fixed)' : ''));
  const add = rows();
  const b = loadTab(tab), a = loadTab(applyFixes(tab).concat(add));
  console.log('PREFLIGHT e390 loader: lines ' + b.lineCount + ' -> ' + a.lineCount + ' (want +' + N + '); skipped ' + b.skipped + ' -> ' + a.skipped);
  if (a.lineCount !== b.lineCount + N || a.skipped !== b.skipped) throw new Error('preflight failed');
  if (!apply) return;
  const start = tab.length + 1;
  const receipt = { at: new Date().toISOString(), target, title, fixes: todo.map(f => ({ row: f[0], before: f[3], after: f[4] })), appendedRows: [start, start + N - 1] };
  fs.writeFileSync(path.join(__dirname, 'write-receipt-' + target + '.json'), JSON.stringify(receipt, null, 1));
  for (const f of todo) await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!F' + f[0], valueInputOption: 'RAW', requestBody: { values: [[f[4]]] } });
  { // 2026-12-14 re-bench copy: the tab's grid ends at its last row (values.update cannot write past it) — add the rows first
    const sh = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties(sheetId,title,gridProperties)' })).data.sheets.find(x => x.properties.title === 'Event_Content_Ledger').properties;
    const need = start + N - 1 - sh.gridProperties.rowCount;
    console.log('GRID rows ' + sh.gridProperties.rowCount + ', need ' + (start + N - 1) + (need > 0 ? ' -> appending ' + need + ' rows' : ' (fits)'));
    if (need > 0) await client.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: 'ROWS', length: need } }] } });
  }
  await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!A' + start + ':I' + (start + N - 1), valueInputOption: 'RAW', requestBody: { values: add } });
  const back = await read();
  const got = back.slice(start - 1, start - 1 + N).map(r => r.slice(0, 9).map(String).join('|'));
  const want = add.map(r => r.map(String).join('|'));
  const fixed = FIXES.filter(f => String(back[f[0] - 1][5]) === f[4]).length;
  const n = got.filter((g, i) => g === want[i]).length;
  const c = loadTab(back);
  console.log('READBACK ' + n + '/' + N + ' rows exact; fixes ' + fixed + '/' + FIXES.length + '; loader lines ' + c.lineCount + ' skipped ' + c.skipped);
  if (n !== N || fixed !== FIXES.length || c.skipped !== b.skipped) process.exit(1);
}

module.exports = { FIXES, applyFixes, loadTab, evalContentConditions_, isEventEligible_, eventClassFromTags_ };
const ti = process.argv.indexOf('--target');
if (require.main === module) validate();
if (require.main === module && ti > 0) sheet(process.argv[ti + 1], process.argv.includes('--apply')).catch(e => { console.error(e.stack || e); process.exit(1); });
