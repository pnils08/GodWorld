// engine.390 U8 — the looking-for-work lines (drafts, for the builder word for word) and the one live row they need fixed.
//
// Shape (the down-lines pattern, scripts/downLinesEclPool.js): one PoolKey a dial, `unemployed.<dial>`, an up line and a
// down line in each; Conditions `lifestate=unemployed` (the e390 loader's new term) plus a family shape on the two family
// rows; first tag a whitelisted source whose kind moves nothing on its own, so the generator writes the graded form from
// the row's own `dial:<dial>:<up|down>` tag (band S, one step). No slots, no named place, no old job, no benefit.
// Why a PoolKey a dial: the generator gives every eligible PoolKey the same share of the tab's draws
// (balanceContentLedgerPoolWeights_), so Weight cannot raise a pool's mass. Measured on live C116-C119 (rate.js): the
// retirees' one pool (retirement.depth, 12 rows) drew 0-2 a Cycle across ~40 retirees, ~3% a retiree-week; an out-of-work
// adult has 29 eligible keys, a retiree 30 (keys2.js), so the rate carries over.
//
// FIX row: live row 255, family.parenting "showed up to work with a burp cloth…" — the one live line about being at work
// that an out-of-work citizen can draw (reach.js: every hood, occupation, season, family shape, age 25/40/60). Gets
// `lifestate=working` (U3: no work lines while Unemployed).
//
//   node lines.js                               validate: loader, reach, written tag + move (no sheet read)
//   node lines.js --target bench|live           dry run against the tab: preflight through the e390 loader
//   node lines.js --target bench|live --apply   append the 16, edit row 255, read back
// Live only after the e390 PROD push: the PROD loader skips a row carrying a term it does not know (lifestate=unemployed),
// and an edited row 255 would drop out of its pool.
const fs = require('fs');
const path = require('path');
const W = process.env.E390 || '/root/GodWorld-e390/';
const AUTH = 'auth:es-1210';
const U = 'lifestate=unemployed';

// [dial, up|down, text, source, extra conditions, extra tags]
const LINES = [
  ['composure', 'up',   'made the week\'s money stretch to Sunday with a little left over and slept better for it', 'source:economy', '', ''],
  ['composure', 'down', 'got a polite no by email an hour after the interview and read it three times', 'source:reflection', '', ''],
  ['drive',     'up',   'rewrote the résumé from the top and had it sent out before noon', 'source:reflection', '', 'when:morning'],
  ['drive',     'down', 'set an alarm to start the search early and switched it off without getting up', 'source:reflection', '', 'when:morning'],
  ['sociability', 'up', 'asked around at the corner store and came home with the name of someone hiring', 'source:communityLife', '', ''],
  ['sociability', 'down', 'crossed the street rather than tell another neighbor how the search was going', 'source:communityLife', '', ''],
  ['warmth',    'up',   'spent a free afternoon helping an older neighbor fix a loose porch step', 'source:reflection', '', 'when:afternoon'],
  ['warmth',    'down', 'let a friend\'s call ring out rather than say there was still no news', 'source:reflection', '', ''],
  ['family',    'up',   'walked the kids to school, the easiest hour of the week', 'source:familyLife', 'children>=1; age<=45', 'when:morning'],
  ['family',    'down', 'snapped at home over dinner about a callback that never came', 'source:familyLife', 'married', 'when:evening'],
  ['outabout',  'up',   'walked the whole shopping strip reading every help-wanted sign', 'source:neighborhood', '', ''],
  ['outabout',  'down', 'stayed in all week so the money would not go anywhere', 'source:homeLife', '', 'act:rest'],
  ['openness',  'up',   'sat in on a free evening class in a trade never tried before', 'source:curiosity', '', 'when:evening'],
  ['openness',  'down', 'passed over a listing in a different line of work without reading past the title', 'source:curiosity', '', ''],
  ['integrity', 'up',   'put the gap in work on the application plainly instead of dressing it up', 'source:identity', '', ''],
  ['integrity', 'down', 'stretched a past title on an application to sound a step higher', 'source:identity', '', '']
];
const FIX = { sheetRow: 255, poolKey: 'family.parenting', textHead: 'showed up to work with a burp cloth',
  from: 'children>=1; age>=18; age<=30', to: 'children>=1; age>=18; age<=30; lifestate=working' };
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
function grab(name) { const a = GEN.indexOf('  function ' + name + '('); if (a < 0) throw new Error('no ' + name); let d = 0, i = GEN.indexOf('{', a);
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

function validate() {
  const add = rows(), fail = [];
  const L = loadTab([HDR].concat(add));
  if (L.skipped !== 0) fail.push('loader skipped ' + L.skipped + ' of the 16');
  const who = {
    outOfWork:  [{ lifestate: 'unemployed', band: 'adult', age: 40, children: 1, married: true }, { working: 'unemployed', band: 'adult', isMinor: false, statusNorm: 'unemployed' }],
    working:    [{ lifestate: 'working', band: 'adult', age: 40, children: 1, married: true }, { working: 'working', band: 'adult', isMinor: false, statusNorm: 'active' }],
    retired:    [{ lifestate: 'retired', band: 'senior', age: 70, children: 1, married: true }, { working: 'retired', band: 'senior', isMinor: false, statusNorm: 'retired' }],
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
    const ok = graded && fx[want[1]] === (want[2] === 'up' ? 1 : -1) && Object.keys(fx).length === 1 &&
      (reach.join() === 'outOfWork' || (pk === 'unemployed.family' && reach.join() === 'outOfWork' ));
    if (!ok) fail.push(pk + ' "' + e.text + '" reach=' + reach + ' tag=' + tag + ' fx=' + JSON.stringify(fx));
    if (PRESSURE.some(p => p === e.text)) fail.push('repeats a pressure line: ' + e.text);
    seen[e.text] = 1;
    console.log(pad(pk, 22) + pad('[' + tag + ']', 30) + pad(JSON.stringify(fx), 18) + e.text);
  }
  if (Object.keys(seen).length !== 16) fail.push('want 16 distinct lines, got ' + Object.keys(seen).length);
  // the family rows: a young parent, an older one, a single adult
  const fam = L.lines['unemployed.family'] || [];
  const kids = fam.find(e => /kids/.test(e.text)), home = fam.find(e => /home over dinner/.test(e.text));
  if (evalContentConditions_(kids.conditions, { lifestate: 'unemployed', age: 50, children: 2 })) fail.push('kids line reaches a 50-year-old');
  if (evalContentConditions_(kids.conditions, { lifestate: 'unemployed', age: 35, children: 0 })) fail.push('kids line reaches the childless');
  if (evalContentConditions_(home.conditions, { lifestate: 'unemployed', married: false })) fail.push('dinner line reaches the unmarried');
  // the fix row: before it reaches an out-of-work young parent, after it does not; a working young parent keeps it
  const before = parseContentConditions_(FIX.from), after = parseContentConditions_(FIX.to);
  const yp = l => ({ lifestate: l, children: 1, age: 26 });
  if (!after) fail.push('fix conditions do not parse');
  else if (!evalContentConditions_(before, yp('unemployed')) || evalContentConditions_(after, yp('unemployed')) || !evalContentConditions_(after, yp('working')))
    fail.push('fix row does not move the out-of-work parent off and keep the working one');
  console.log(fail.length ? 'FAIL\n  ' + fail.join('\n  ') : 'PASS: 16 rows load (0 skipped); each reaches out-of-work adults only; each writes one graded step on its own dial; family rows hold their shape; row 255 fix moves only the out-of-work parent off');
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
  const fr = tab[FIX.sheetRow - 1] || [];
  if (String(fr[1]) !== FIX.poolKey || String(fr[3]).indexOf(FIX.textHead) !== 0 || String(fr[5]).trim() !== FIX.from) throw new Error('row ' + FIX.sheetRow + ' is not the fix row as read: ' + JSON.stringify(fr));
  const add = rows();
  const edited = tab.map((r, i) => i === FIX.sheetRow - 1 ? r.slice(0, 5).concat([FIX.to]).concat(r.slice(6)) : r);
  const b = loadTab(tab), a = loadTab(edited.concat(add));
  console.log('PREFLIGHT e390 loader: lines ' + b.lineCount + ' -> ' + a.lineCount + ' (want +16); skipped ' + b.skipped + ' -> ' + a.skipped);
  if (a.lineCount !== b.lineCount + 16 || a.skipped !== b.skipped) throw new Error('preflight failed');
  if (!apply) return;
  const start = tab.length + 1;
  const receipt = { at: new Date().toISOString(), target, title, fixRow: FIX.sheetRow, fixBefore: FIX.from, appendedRows: [start, start + 15] };
  fs.writeFileSync(path.join(__dirname, 'write-receipt-' + target + '.json'), JSON.stringify(receipt, null, 1));
  await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!F' + FIX.sheetRow, valueInputOption: 'RAW', requestBody: { values: [[FIX.to]] } });
  await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!A' + start + ':I' + (start + 15), valueInputOption: 'RAW', requestBody: { values: add } });
  const back = await read();
  const got = back.slice(start - 1, start + 15).map(r => r.slice(0, 9).map(String).join('|'));
  const want = add.map(r => r.map(String).join('|'));
  const fixOk = String(back[FIX.sheetRow - 1][5]) === FIX.to;
  const n = got.filter((g, i) => g === want[i]).length;
  const c = loadTab(back);
  console.log('READBACK ' + n + '/16 rows exact; row ' + FIX.sheetRow + ' ' + (fixOk ? 'fixed' : 'NOT FIXED') + '; loader lines ' + c.lineCount + ' skipped ' + c.skipped);
  if (n !== 16 || !fixOk || c.skipped !== b.skipped) process.exit(1);
}

const ti = process.argv.indexOf('--target');
validate();
if (ti > 0) sheet(process.argv[ti + 1], process.argv.includes('--apply')).catch(e => { console.error(e.stack || e); process.exit(1); });
