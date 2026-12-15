// LIVE COPY (2026-12-14, engine.393 Task 9, on his go 2026-12-14: 'As long as none of this is forced housing distress lines' — none are). From the BENCH COPY (2026-12-14, engine.393 Task 7) of output/engine-sheet/2026-12-10-e393/lines.js — rows and words unchanged
// (require'd from the original for SPORTS / CARE / rows(), never retyped). Changes: validates through the MERGED e393
// loader (worktree /root/GodWorld-e393) with clubphase / care live; grab() finds main's hoisted top-level functions; a
// --target bench writer (title guard, never live) appends the 72 approved rows + the three W1 pool rows, growing the
// grid first, then reads back.  node lines.js | node lines.js --target bench [--apply]
// engine.393 Task 5 — line drafts for the builder word for word: the sports-week pools (W1) and the care pools (W2, W3).
//
// APPROVED word for word by the builder 2026-12-10 ("Approve as drafted"; #25 "Fan version" — 'kept the championship coverage on in every room').
// DRAFTS ONLY. No sheet write from this file: no loader knows `clubphase` or `care` until the e393 build (plan §Order:
// the code push first, rows after). This kit validates every row through the e390 loader (the newest loader: it knows
// lifestate=unemployed) with the two new terms taken off, and checks those two terms' values against the plan's enums
// by hand. UNVALIDATED BY ANY LOADER: `clubphase`, `care` — re-run through the e393 loader once it exists (Task 3).
//
// Sports week (plan (b), W1): three PoolKeys, at most one open a week —
//   sports.week.game          clubplayed; clubphase!=championship|playoffs|post-season    pool weight 1
//   sports.week.playoffs      clubplayed; clubphase=playoffs|post-season                   pool weight 2
//   sports.week.championship  clubplayed; clubphase=championship                           pool weight 3
//   every row: soft fandom>=50 (none at 40, half at 50, whole at 60 — engine.349 Task 14: a share, and the balance keeps
//   it: a PoolKey whose rows all sit behind one dial term gets that share of a bucket, generateCitizensEvents.js:57-60);
//   first tag source:sports (off GAME-clock players, engine.208 C5); dial:fandom:up (MEDIA_POOL_SIGN_ Media-Sports).
//   Coworker rows (R1): lifestate=working; employerclass=biz|untracked. Workplace rows (R9): + |self.
//   Club-neutral (clubphase is the deeper of two clubs; no row term says which): no club name, no sport word.
//   No result (a championship week is not a title; clubwon = a win streak, generateCitizensEvents.js:499).
//
// Row count (plan (a) "a pool at w gets at least 10·w rows" — amended): the 40-draw cap (generateCitizensEvents.js:4440)
//   needs rows >= draws/40. At the plan's measured ~3% a citizen-week for one key (rate.js), w=3 is ~9% of ~650
//   fan-weighted adults (snapshot 2026-12-06: 819 of 962 non-GAME adults sit at fandom 50-59) = ~60 draws a
//   championship week: 2 rows hold the cap. The count is set by how often one line repeats across the city that week,
//   not the cap: 12 a pool (~5 citizens a line in a championship week, ~2 in a game week). The bench reads the rate.
//
// Care (plan (c), W2-W3): care.hospital (hospitalized, critical), care.mending (injured, serious-condition,
//   recovering), care.custody (detained). The pool is the citizen's whole week from this generator (W3), so each line
//   is true for every status in its group; no cause, prognosis, outcome, charge, verdict or sentence; no named place;
//   no visitor (W4 defers visiting lines); no job. Each row a positive care=<group> term (never != — agy F5.2).
//   First tag a source whose kind moves nothing on its own (agy U8 §4: reflection, identity, curiosity, familyLife,
//   homeLife); the row's own dial tag writes one graded step. No source:neighborhood / prevEvening (outabout weight),
//   no source:sports / fame (public activity). An up and a down on each dial a pool uses.
//
//   node lines.js       validate (no sheet read)
const fs = require('fs');
const path = require('path');
const W = process.env.E393 || '/root/GodWorld/';   // live: main's loader = PROD stage 155's

// SPORTS, CARE, rows(): the approved words, read out of the original file's text (requiring it runs its e390 kit code)
const ORIG_SRC = fs.readFileSync(path.join(__dirname, '../2026-12-10-e393/lines.js'), 'utf8');
const { SPORTS, CARE, rows, CLUBPHASE, CAREGROUP } = new Function(ORIG_SRC.slice(ORIG_SRC.indexOf('const AUTH = '), ORIG_SRC.indexOf('// --- the e390 loader')) + '\nreturn { SPORTS, CARE, rows, CLUBPHASE, CAREGROUP };')();
// --- the e390 loader and the generator's tag code (as the U8 kit) ------------------------------------------------
global.Logger = { log() {} };
eval(fs.readFileSync(W + 'phase02-world-state/loadEventContentLedger.js', 'utf8'));
eval(fs.readFileSync(W + 'phase05-citizens/citizenContextBuilder.js', 'utf8').replace(/^function buildCitizenContext[\s\S]*$/m, ''));
const DM = require(W + 'utilities/citizenDialMap.js');
const GEN = fs.readFileSync(W + 'phase05-citizens/generateCitizensEvents.js', 'utf8');
const nudgesForEvent_ = DM.nudgesForEvent_, gradedTag_ = DM.gradedTag_ || function () { return ''; };   // agy F4.1: bound, so kindMovesNothing_ reads the real map
function grab(name) { let a = GEN.indexOf('  function ' + name + '('); if (a < 0) a = GEN.indexOf('\nfunction ' + name + '('); if (a < 0) throw new Error('no ' + name); let d = 0, i = GEN.indexOf('{', a);
  for (; i < GEN.length; i++) { if (GEN[i] === '{') d++; else if (GEN[i] === '}') { d--; if (!d) break; } } return GEN.slice(a, i + 1); }
function grabVar(name) { const a = GEN.indexOf('  var ' + name + ' ='); if (a < 0) throw new Error('no ' + name); return GEN.slice(a, GEN.indexOf('};', a) + 2); }
eval([grab('primaryFromTags'), grabVar('DIAL_BY_FACT_TAG'), grabVar('DIAL_BY_SOURCE'), 'var FACT_DOWN_RE = /:(negative|down|low|bad|loss|moderate-low)$/i; var FACT_UP_RE = /:(positive|up|high|good|win|moderate-high)$/i;',
  grabVar('GRADED_ONLY_KIND_'), grabVar('GRADED_ONLY_SOURCE_'), grab('gradedOnlyBySource_'), grab('kindMovesNothing_'),
  'var GRADED_DIALS_ = ["drive","sociability","warmth","openness","composure","integrity","family","outabout","fandom"];', grab('gradedTagFor_'),
  'var CONTENT_DIAL_RAMP = 10;', grab('contentDialTermShare_'), grab('evalContentConditions_')].join('\n'));
function loadTab(tab) { const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => tab }) } : null } };
  loadEventContentLedger_(ctx); return ctx.summary.contentLedger; }
const HDR = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];
const NEWTERM = /^(clubphase|care)\s*(!=|=)\s*(.+)$/;
function splitNew(cond) {   // take the two e393 terms off; return [the rest, the new terms]
  const keep = [], nw = [];
  for (const t of String(cond).split(';').map(s => s.trim()).filter(Boolean)) { const m = t.match(NEWTERM); if (m) nw.push(m); else keep.push(t); }
  return [keep.join('; '), nw];
}
const norm = s => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
function grams(s, n) { const w = norm(s).split(' '), g = []; for (let i = 0; i + n <= w.length; i++) g.push(w.slice(i, i + n).join(' ')); return g; }

function validate() {
  const add = rows(), fail = [], warn = [];
  // 1. the two new terms: known field, known values (by hand — no loader has them)
  const phaseSrc = fs.readFileSync('/root/GodWorld/phase02-world-state/applySportsSeason.js', 'utf8');
  const d0 = phaseSrc.indexOf('var SPORTS_PHASE_DEPTH_ = {'), depth = phaseSrc.slice(d0, phaseSrc.indexOf('};', d0));
  if (d0 < 0) fail.push('SPORTS_PHASE_DEPTH_ definition not found');
  if ((depth.match(/:\s*\d+/g) || []).length !== Object.keys(CLUBPHASE).length) fail.push('SPORTS_PHASE_DEPTH_ has a phase this kit does not: ' + depth);
  for (const k in CLUBPHASE) if (depth.indexOf("'" + k + "'") < 0 && depth.indexOf(k + ':') < 0) fail.push('clubphase value not in SPORTS_PHASE_DEPTH_: ' + k);
  for (const { n, row } of add) for (const m of splitNew(row[5])[1]) {
    const vocab = m[1] === 'clubphase' ? CLUBPHASE : CAREGROUP;
    for (const v of m[3].split('|')) if (!vocab[v.trim()]) fail.push('#' + n + ' ' + m[1] + ' value "' + v + '" unknown');
    if (m[1] === 'care' && m[2] !== '=') fail.push('#' + n + ' care term must be positive (=), agy F5.2');
  }
  // 2. the rest through the e390 loader: 0 skipped
  const tab = [HDR].concat(add.map(({ row }) => row));   // bench copy: the e393 loader knows clubphase and care
  const L = loadTab(tab);
  if (L.skipped !== 0) fail.push('e393 loader skipped ' + L.skipped + ' of ' + add.length);
  // 3. each row: one graded step on its own dial; no slot token; source routing
  const byText = {};
  for (const pk in L.lines) for (const e of L.lines[pk]) byText[e.text] = e;
  for (const { n, row } of add) {
    const e = byText[row[3]]; if (!e) { fail.push('#' + n + ' not loaded'); continue; }
    const kind = primaryFromTags(e.tags);
    const graded = GRADED_ONLY_KIND_[kind] === true || gradedOnlyBySource_(e.tags) || kindMovesNothing_(kind, e.text);
    const tag = graded ? gradedTagFor_(kind, e.tags) : kind + ' (BARE)';
    const fx = DM.nudgesForEvent_(tag, 1, e.text);
    const want = e.tags.find(t => /^dial:/.test(t)).split(':');
    if (!(graded && fx[want[1]] === (want[2] === 'up' ? 1 : -1) && Object.keys(fx).length === 1)) fail.push('#' + n + ' tag ' + tag + ' fx ' + JSON.stringify(fx));
    if (/\$[A-Z_]+/.test(e.text)) fail.push('#' + n + ' carries a slot');
    if (/\b(A's|Oaks|inning|innings|pitch|bat|homer|dunk|tip-off|court|quarter|World Series|Finals|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i.test(e.text)) fail.push('#' + n + ' names a club, a sport word or a weekday');
    e._n = n; e._tag = tag;
  }
  // 4. repeats: exact against the live tab; 4-word runs shared with any live line flagged for a read
  const live = JSON.parse(fs.readFileSync('/root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/ecl-live.json', 'utf8'));
  const liveN = new Set(live.map(r => norm(r[3]))), liveG = {};
  for (const r of live) for (const g of grams(r[3], 4)) (liveG[g] = liveG[g] || []).push(r[1] + ' "' + r[3] + '"');
  const draftsN = {};
  for (const { n, row } of add) {
    const t = norm(row[3]);
    if (liveN.has(t)) fail.push('#' + n + ' repeats a live line');
    if (draftsN[t]) fail.push('#' + n + ' repeats #' + draftsN[t]); draftsN[t] = n;
    const hits = [...new Set(grams(row[3], 4).filter(g => liveG[g]))];
    if (hits.length) warn.push('#' + n + ' shares "' + hits.join('", "') + '" with ' + liveG[hits[0]].slice(0, 2).join(' / '));
  }
  // 5. each care pool: an up and a down on every dial it uses, for married and single
  for (const g of ['hospital', 'mending', 'custody']) for (const married of [false, true]) {
    const el = (L.lines['care.' + g] || []).filter(e => evalContentConditions_(e.conditions, { married, care: g }));
    for (const other of ['none', 'hospital', 'mending', 'custody'].filter(x => x !== g)) if ((L.lines['care.' + g] || []).some(e => evalContentConditions_(e.conditions, { married, care: other }))) fail.push('care.' + g + ' reaches care=' + other);
    const by = {};
    for (const e of el) { const d = e.tags.find(t => /^dial:/.test(t)).split(':'); (by[d[1]] = by[d[1]] || { up: 0, down: 0 })[d[2]]++; }
    for (const d in by) if (by[d].up !== by[d].down) fail.push('care.' + g + ' married=' + married + ' ' + d + ' uneven ' + JSON.stringify(by[d]));
    if (el.length < 10) fail.push('care.' + g + ' married=' + married + ': ' + el.length + ' rows, want >= 10');
  }
  // 6. who the sports rows reach (scopes as the generator builds them; the e393 terms assumed met)
  const PH = { 'sports.week.game': 'early-season', 'sports.week.playoffs': 'playoffs', 'sports.week.championship': 'championship' };
  let fanPk = '';
  const fan = f => ({ clubplayed: true, fandom: f, lifestate: 'working', employerclass: 'biz', wealth: 4, clubphase: PH[fanPk] });
  for (const pk of ['sports.week.game', 'sports.week.playoffs', 'sports.week.championship']) {
    fanPk = pk; const el = L.lines[pk] || [];
    for (const ph of ['early-season', 'playoffs', 'post-season', 'championship']) { const n = el.filter(e => evalContentConditions_(e.conditions, Object.assign(fan(60), { clubphase: ph }))).length; if ((ph === PH[pk] || (pk === 'sports.week.playoffs' && ph === 'post-season')) ? n !== el.length : n !== 0) fail.push(pk + ' at clubphase=' + ph + ' reaches ' + n); if (el.some(e => evalContentConditions_(e.conditions, Object.assign(fan(60), { clubphase: ph, clubplayed: false })))) fail.push(pk + ' reaches a week with no game'); }
    const share = f => el.filter(e => evalContentConditions_(e.conditions, fan(f))).length;
    if (share(39) !== 0) fail.push(pk + ': a fan at 39 draws ' + share(39));
    if (share(55) !== el.length) fail.push(pk + ': a fan at 55 reaches ' + share(55) + ' of ' + el.length);
    const out = el.filter(e => evalContentConditions_(e.conditions, Object.assign(fan(60), { lifestate: 'unemployed', employerclass: 'none' }))).length;
    const self = el.filter(e => evalContentConditions_(e.conditions, Object.assign(fan(60), { employerclass: 'self' }))).length;
    console.log(pad(pk, 26) + el.length + ' rows; out of work reach ' + out + '; self-employed reach ' + self);
  }
  for (const { n, row } of add) { const e = byText[row[3]]; if (e) console.log(pad('#' + n, 4) + pad(row[1], 26) + pad('[' + e._tag + ']', 34) + row[3]); }
  if (warn.length) console.log('\nREAD (4-word runs shared with live lines):\n  ' + warn.join('\n  '));
  console.log(fail.length ? '\nFAIL\n  ' + fail.join('\n  ') : '\nPASS: ' + add.length + ' rows load through the e393 loader with clubphase/care live (0 skipped); each care pool reaches only its own group; each sports pool only its phase and only a played week; each row one graded step on its own dial; no live repeat (12-10 dump); care pools even up/down, >= 10 a citizen.');
  if (fail.length) process.exit(1);
}
function pad(s, n) { s = String(s); return s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length); }
// --- bench writer (engine.393 Task 7, arm c). BENCH ONLY: --target live is refused here (Task 9 is the lead's, after PROD).
// W1 pool weights: sports.week.game 1, .playoffs 2, .championship 3 (no care-pool weight is ruled: none written).
const POOLS = [['pool', 'sports.week.game', '', '', 1, '', '', '', 'yes'], ['pool', 'sports.week.playoffs', '', '', 2, '', '', '', 'yes'],
  ['pool', 'sports.week.championship', '', '', 3, '', '', '', 'yes']];
async function sheet(target, apply) {
  if (target !== 'live') throw new Error('this copy writes the live sheet only');
  require('/root/GodWorld/lib/env');
  const sheets = require('/root/GodWorld/lib/sheets');
  const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', LIVE_TITLE = 'Simulation_Narrative';
  const id = process.env.GODWORLD_SHEET_ID;
  if (!id || id === BENCH) throw new Error('live id unset or = bench');
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  if (title !== LIVE_TITLE) throw new Error('live resolves to "' + title + '"');
  console.log('TARGET live "' + title + '"' + (apply ? ' (WRITE)' : ' (dry)'));
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: id, range: 'Event_Content_Ledger', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const tab = await read();
  if (JSON.stringify(tab[0].slice(0, 9).map(String)) !== JSON.stringify(HDR)) throw new Error('header ' + JSON.stringify(tab[0]));
  if (tab.some((r, i) => i > 0 && /^(sports\.week\.|care\.)/.test(String(r[1] || '')))) throw new Error('sports.week.* / care.* rows already on the tab — never a second load');
  if (tab.some((r, i) => i > 0 && String(r[0] || '').trim().toLowerCase() === 'pool')) throw new Error('a pool row is already on the tab');
  const add = rows().map(x => x.row).concat(POOLS), N = add.length;
  const tabN = new Set(tab.slice(1).map(r => norm(r[3] || '')).filter(Boolean));
  const rep = add.filter(r => r[3] && tabN.has(norm(r[3])));
  if (rep.length) throw new Error('repeats a line on the bench tab: ' + rep.map(r => r[3]).join(' | '));
  const b = loadTab(tab), a = loadTab(tab.concat(add));
  console.log('PREFLIGHT e393 loader: lines ' + b.lineCount + ' -> ' + a.lineCount + ' (want +72); skipped ' + b.skipped + ' -> ' + a.skipped + '; pool weights ' + (b.poolWeightCount || 0) + ' -> ' + a.poolWeightCount + ' ' + JSON.stringify(a.poolWeights));
  if (a.lineCount !== b.lineCount + 72 || a.skipped !== b.skipped || a.poolWeightCount !== 3) throw new Error('preflight failed');
  if (!apply) return;
  const start = tab.length + 1;
  fs.writeFileSync(path.join(__dirname, 'write-receipt-live.json'), JSON.stringify({ at: new Date().toISOString(), title, appendedRows: [start, start + N - 1] }, null, 1));
  const sh = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties(sheetId,title,gridProperties)' })).data.sheets.find(x => x.properties.title === 'Event_Content_Ledger').properties;
  const need = start + N - 1 - sh.gridProperties.rowCount;
  console.log('GRID rows ' + sh.gridProperties.rowCount + ', need ' + (start + N - 1) + (need > 0 ? ' -> appending ' + need + ' rows' : ' (fits)'));
  if (need > 0) await client.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: 'ROWS', length: need } }] } });
  await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!A' + start + ':I' + (start + N - 1), valueInputOption: 'RAW', requestBody: { values: add } });
  const back = await read();
  const got = back.slice(start - 1, start - 1 + N).map(r => HDR.map((h, k) => String(r[k] == null ? '' : r[k])).join('|'));
  const want = add.map(r => r.map(String).join('|'));
  const n = got.filter((g, i) => g === want[i]).length;
  const c = loadTab(back);
  console.log('READBACK ' + n + '/' + N + ' rows exact; loader lines ' + c.lineCount + ' skipped ' + c.skipped + ' pool weights ' + c.poolWeightCount);
  if (n !== N || c.skipped !== b.skipped || c.lineCount !== b.lineCount + 72 || c.poolWeightCount !== 3) process.exit(1);
}

module.exports = { SPORTS, CARE, rows, POOLS };
const ti = process.argv.indexOf('--target');
if (require.main === module && ti < 0) validate();
if (require.main === module && ti > 0) sheet(process.argv[ti + 1], process.argv.includes('--apply')).catch(e => { console.error(e.stack || e); process.exit(1); });

