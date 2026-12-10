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
const W = process.env.E390 || '/root/GodWorld-e390/';
const AUTH = 'auth:es-e393';

const GAME = 'clubplayed; fandom>=50; clubphase!=championship|playoffs|post-season';
const PLAY = 'clubplayed; fandom>=50; clubphase=playoffs|post-season';
const CHAMP = 'clubplayed; fandom>=50; clubphase=championship';
const COWORK = 'lifestate=working; employerclass=biz|untracked';         // R1
const WORKPLACE = 'lifestate=working; employerclass=biz|untracked|self'; // R9

// [n, PoolKey, text, conditions, tags after the first (dial tag included), base (the coded line it replaces, or '')]
const S = 'source:sports', FU = 'dial:fandom:up';
const SPORTS = [
  [1,  'sports.week.game', 'watched the game at a friend\'s place and argued every big call all the way through', GAME, '', 'watched the game with friends'],
  [2,  'sports.week.game', 'got pulled into game talk in the checkout line and let two people go ahead', GAME, '', 'got caught up in sports excitement'],
  [3,  'sports.week.game', 'went over the game with coworkers before the first task of the day', GAME + '; ' + COWORK, 'when:morning', 'discussed the game with coworkers'],
  [4,  'sports.week.game', 'felt the whole block lean toward game time', GAME, '', 'felt the city\'s sports energy'],
  [5,  'sports.week.game', 'checked the score more times than they would admit', GAME, '', ''],
  [6,  'sports.week.game', 'caught the last few minutes of the game through an open window down the street', GAME, '', ''],
  [7,  'sports.week.game', 'settled in early with a plate of snacks so they would not miss the start', GAME, 'when:evening', ''],
  [8,  'sports.week.game', 'read the box score twice over breakfast', GAME, 'when:morning', ''],
  [9,  'sports.week.game', 'followed the game in quick glances between tasks at work', GAME + '; ' + WORKPLACE, '', ''],
  [10, 'sports.week.game', 'sent a running commentary on the game to the family group chat', GAME, '', ''],
  [11, 'sports.week.game', 'replayed the best moment of the game in their head on the walk home', GAME, '', ''],
  [12, 'sports.week.game', 'talked the game over with a neighbor on the front steps', GAME, '', ''],

  [13, 'sports.week.playoffs', 'watched the playoff game with neighbors crowded around one screen', PLAY, 'when:evening', 'watched the playoff game with neighbors'],
  [14, 'sports.week.playoffs', 'felt playoff nerves everywhere, from the bus to the checkout line', PLAY, '', 'felt the playoff tension around the city'],
  [15, 'sports.week.playoffs', 'worked out playoff scenarios with coworkers on a napkin', PLAY + '; ' + COWORK, '', 'discussed playoff scenarios with coworkers'],
  [16, 'sports.week.playoffs', 'got swept up in playoff week and did not mind one bit', PLAY, '', 'got swept up in playoff excitement'],
  [17, 'sports.week.playoffs', 'slept badly the night before the playoff game and blamed the team for it', PLAY, '', ''],
  [18, 'sports.week.playoffs', 'wore the same shirt as the last game, just in case', PLAY, '', ''],
  [19, 'sports.week.playoffs', 'kept the playoff bracket taped to the fridge and filled it in by pen', PLAY, '', ''],
  [20, 'sports.week.playoffs', 'moved dinner earlier so nothing would run into the playoff game', PLAY, 'when:evening', ''],
  [21, 'sports.week.playoffs', 'checked the playoff score at work every chance they got', PLAY + '; ' + WORKPLACE, '', ''],
  [22, 'sports.week.playoffs', 'could not sit down for the last few minutes of the playoff game', PLAY, '', ''],
  [23, 'sports.week.playoffs', 'called an old friend just to talk about the playoffs', PLAY, '', ''],
  [24, 'sports.week.playoffs', 'looked up who the other side was before the playoff game', PLAY, '', ''],

  [25, 'sports.week.championship', 'kept the championship coverage on in every room', CHAMP, '', 'couldn\'t escape the championship coverage'],
  [26, 'sports.week.championship', 'felt the whole city buzzing about the championship', CHAMP, '', 'felt the whole city buzzing about the championship'],
  [27, 'sports.week.championship', 'joined a street-corner watch party for the championship game', CHAMP, 'when:evening', 'joined the citywide championship watch party energy'],
  [28, 'sports.week.championship', 'heard championship talk at every counter all week', CHAMP, '', 'got caught up in championship fever'],
  [29, 'sports.week.championship', 'wore team colors to work for the big game', CHAMP + '; ' + WORKPLACE, 'when:morning', 'wore team colors to work for the big game'],
  [30, 'sports.week.championship', 'saved the paper from championship week in a drawer', CHAMP, '', ''],
  [31, 'sports.week.championship', 'found a spot with a good screen well before the championship game', CHAMP, '', ''],
  [32, 'sports.week.championship', 'called family out of town just to say they were watching the championship too', CHAMP, '', ''],
  [33, 'sports.week.championship', 'picked up a team shirt for championship week', CHAMP + '; wealth>=4', '', ''],
  [34, 'sports.week.championship', 'counted down to the championship game with coworkers on the break-room whiteboard', CHAMP + '; ' + COWORK, '', ''],
  [35, 'sports.week.championship', 'kept drifting back to the championship game all day', CHAMP, '', ''],
  [36, 'sports.week.championship', 'stayed up long after the championship game, too wound up to sleep', CHAMP, 'when:night', '']
];

// [n, group, dial, up|down, text, source, extra conditions, extra tags]
const R = 'source:reflection', ID = 'source:identity', CU = 'source:curiosity', FL = 'source:familyLife', HL = 'source:homeLife';
const CARE = [
  [37, 'hospital', 'composure', 'up',   'felt the panic ease a little each time the night nurse checked in', R, '', ''],
  [38, 'hospital', 'composure', 'down', 'lost track of the days between the beeps of the monitors', R, '', ''],
  [39, 'hospital', 'family',    'up',   'held on to the thought of family through the worst of it', FL, '', ''],
  [40, 'hospital', 'family',    'down', 'did not want family to see them like this', FL, '', ''],
  [41, 'hospital', 'drive',     'up',   'fought to stay awake a little longer each day', R, '', ''],
  [42, 'hospital', 'drive',     'down', 'slept through most of the week and did not fight it', R, '', 'act:rest'],
  [43, 'hospital', 'warmth',    'up',   'squeezed a nurse\'s hand to say thank you', R, '', ''],
  [44, 'hospital', 'warmth',    'down', 'turned toward the wall when the room got too busy', R, '', ''],
  [45, 'hospital', 'openness',  'up',   'let the hum of the hospital carry their thoughts somewhere far away', CU, '', ''],
  [46, 'hospital', 'openness',  'down', 'shut out everything beyond the edge of the bed', CU, '', ''],
  [47, 'hospital', 'integrity', 'up',   'was honest with the doctors about how bad it was, in whatever way they could', ID, '', ''],
  [48, 'hospital', 'integrity', 'down', 'tried to look stronger than they felt whenever the doctors came by', ID, '', ''],

  [49, 'mending', 'composure', 'up',   'counted the small wins this week and wrote them down', R, '', ''],
  [50, 'mending', 'composure', 'down', 'got short with themselves over how long simple things took now', R, '', ''],
  [51, 'mending', 'drive',     'up',   'got up and dressed every day, even on the slow ones', R, '', ''],
  [52, 'mending', 'drive',     'down', 'stayed in the same clothes two days running', R, '', ''],
  [53, 'mending', 'family',    'up',   'leaned on their partner more this week than they would like to admit', FL, 'married', ''],
  [54, 'mending', 'family',    'down', 'kept the hard days from their partner', FL, 'married', ''],
  [55, 'mending', 'warmth',    'up',   'accepted help without arguing about it, for once', R, '', ''],
  [56, 'mending', 'warmth',    'down', 'waved off every offer of help and was the worse for it', R, '', ''],
  [57, 'mending', 'openness',  'up',   'finally opened a book that had sat on the shelf for years', CU, '', ''],
  [58, 'mending', 'openness',  'down', 'watched the same show every afternoon without really seeing it', CU, '', 'when:afternoon'],
  [59, 'mending', 'integrity', 'up',   'followed the doctor\'s instructions to the letter, even the dull ones', ID, '', ''],
  [60, 'mending', 'integrity', 'down', 'told the doctor they had been resting when they had not', ID, '', ''],

  [61, 'custody', 'composure', 'up',   'found a corner of quiet and kept their breathing slow', R, '', ''],
  [62, 'custody', 'composure', 'down', 'slept badly under lights that never fully went off', R, '', 'when:night'],
  [63, 'custody', 'family',    'up',   'wrote a letter to family in their head, every line of it', FL, '', ''],
  [64, 'custody', 'family',    'down', 'put off calling family another day', FL, '', ''],
  [65, 'custody', 'drive',     'up',   'paced the room at first light to keep the hours from winning', R, '', 'when:morning'],
  [66, 'custody', 'drive',     'down', 'lay on the bunk and let the hours go by', R, '', 'act:rest'],
  [67, 'custody', 'sociability', 'up', 'traded stories with the person on the next bunk to pass the time', R, '', ''],
  [68, 'custody', 'sociability', 'down', 'kept to themselves and spoke only when spoken to', R, '', ''],
  [69, 'custody', 'warmth',    'up',   'gave half a tray to someone who looked hungrier', R, '', ''],
  [70, 'custody', 'warmth',    'down', 'snapped at a guard over nothing and felt worse for it', R, '', ''],
  [71, 'custody', 'integrity', 'up',   'gave straight answers whenever they were questioned', ID, '', ''],
  [72, 'custody', 'integrity', 'down', 'said as little as they could get away with', ID, '', '']
];

const CLUBPHASE = { 'off-season': 1, 'spring-training': 1, preseason: 1, 'early-season': 1, 'regular-season': 1, 'mid-season': 1,
  'late-season': 1, playoffs: 1, 'post-season': 1, championship: 1 };   // plan: the keys of SPORTS_PHASE_DEPTH_ (checked below)
const CAREGROUP = { none: 1, hospital: 1, mending: 1, custody: 1 };       // W2

function rows() {
  const out = [];
  for (const [n, pk, text, cond, extra] of SPORTS)
    out.push({ n, row: ['line', pk, '', text, 1, cond, [S, AUTH, FU].concat(extra ? [extra] : []).join(','), '', 'yes'] });
  for (const [n, g, dial, dir, text, src, cond, extra] of CARE)
    out.push({ n, row: ['line', 'care.' + g, '', text, 1, ['care=' + g].concat(cond ? [cond] : []).join('; '),
      [src, AUTH, 'dial:' + dial + ':' + dir].concat(extra ? [extra] : []).join(','), '', 'yes'] });
  return out;
}

// --- the e390 loader and the generator's tag code (as the U8 kit) ------------------------------------------------
global.Logger = { log() {} };
eval(fs.readFileSync(W + 'phase02-world-state/loadEventContentLedger.js', 'utf8'));
eval(fs.readFileSync(W + 'phase05-citizens/citizenContextBuilder.js', 'utf8').replace(/^function buildCitizenContext[\s\S]*$/m, ''));
const DM = require(W + 'utilities/citizenDialMap.js');
const GEN = fs.readFileSync(W + 'phase05-citizens/generateCitizensEvents.js', 'utf8');
const nudgesForEvent_ = DM.nudgesForEvent_, gradedTag_ = DM.gradedTag_ || function () { return ''; };   // agy F4.1: bound, so kindMovesNothing_ reads the real map
function grab(name) { const a = GEN.indexOf('  function ' + name + '('); if (a < 0) throw new Error('no ' + name); let d = 0, i = GEN.indexOf('{', a);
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
  const tab = [HDR].concat(add.map(({ row }) => row.slice(0, 5).concat([splitNew(row[5])[0]]).concat(row.slice(6))));
  const L = loadTab(tab);
  if (L.skipped !== 0) fail.push('e390 loader skipped ' + L.skipped + ' of ' + add.length);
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
    const el = (L.lines['care.' + g] || []).filter(e => evalContentConditions_(e.conditions, { married }));
    const by = {};
    for (const e of el) { const d = e.tags.find(t => /^dial:/.test(t)).split(':'); (by[d[1]] = by[d[1]] || { up: 0, down: 0 })[d[2]]++; }
    for (const d in by) if (by[d].up !== by[d].down) fail.push('care.' + g + ' married=' + married + ' ' + d + ' uneven ' + JSON.stringify(by[d]));
    if (el.length < 10) fail.push('care.' + g + ' married=' + married + ': ' + el.length + ' rows, want >= 10');
  }
  // 6. who the sports rows reach (scopes as the generator builds them; the e393 terms assumed met)
  const fan = f => ({ clubplayed: true, fandom: f, lifestate: 'working', employerclass: 'biz', wealth: 4 });
  for (const pk of ['sports.week.game', 'sports.week.playoffs', 'sports.week.championship']) {
    const el = L.lines[pk] || [];
    const share = f => el.filter(e => evalContentConditions_(e.conditions, fan(f))).length;
    if (share(39) !== 0) fail.push(pk + ': a fan at 39 draws ' + share(39));
    if (share(55) !== el.length) fail.push(pk + ': a fan at 55 reaches ' + share(55) + ' of ' + el.length);
    const out = el.filter(e => evalContentConditions_(e.conditions, Object.assign(fan(60), { lifestate: 'unemployed', employerclass: 'none' }))).length;
    const self = el.filter(e => evalContentConditions_(e.conditions, Object.assign(fan(60), { employerclass: 'self' }))).length;
    console.log(pad(pk, 26) + el.length + ' rows; out of work reach ' + out + '; self-employed reach ' + self);
  }
  for (const { n, row } of add) { const e = byText[row[3]]; if (e) console.log(pad('#' + n, 4) + pad(row[1], 26) + pad('[' + e._tag + ']', 34) + row[3]); }
  if (warn.length) console.log('\nREAD (4-word runs shared with live lines):\n  ' + warn.join('\n  '));
  console.log(fail.length ? '\nFAIL\n  ' + fail.join('\n  ') : '\nPASS: ' + add.length + ' rows load through the e390 loader with clubphase/care off (0 skipped); clubphase/care values by hand; each row one graded step on its own dial; no live repeat; care pools even up/down, >= 10 a citizen. UNVALIDATED: clubphase, care (no loader has them).');
  if (fail.length) process.exit(1);
}
function pad(s, n) { s = String(s); return s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length); }
module.exports = { SPORTS, CARE, rows };
if (require.main === module) validate();
