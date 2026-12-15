// i22d bench read (local, read-only). Written BEFORE the fire; the pass rule:
//   every arm PASS, 0 new Engine_Errors;
//   a vs b (the media-seen line, on the plant):
//     - exactly 3 media-seen log rows in b, 0 in a: Amara Osei featured, Harry Hayward profiled, Austin Reaves featured (ONE for
//       his two rows); none for Adash Stanley (hard light) or Quill Nobodyson (no ledger match); each the approved words, each
//       on the citizen's own LifeHistory cell too;
//     - Citizen_Media_Usage identical (marks, fame columns), Cultural_Ledger identical but random ids (fame unchanged);
//     - outcome tabs (census, crime, judicial, hospital, treasury, households, seed deck, map) not DIFFERENT;
//     - every DIFFERENT tab is on the expected list (the line's own tabs + clock / random-id tabs).
//   b vs c (pipeline.134 dead storyline types out): every tab IDENTICAL or SAME-BUT-TIME, or DIFFERENT only on the clock /
//     random-id list; Story_Seed_Deck and Story_Hook_Deck not DIFFERENT beyond random ids.
//   BASE=a2 node read.js   (BASE = the comparison arm; a2 replaced a — a trusted stale carry-forward props, see rerun-a2.sh)
const BASE = process.env.BASE || 'a';
const fs = require('fs'), path = require('path');
const { load, cmp, FULL } = require('./tabdiff.js');
const D = __dirname;
const tab = (l, t) => load(l, t + '.json.gz');
const objs = v => { if (!v || !v.length) return []; const h = v[0].map(String); return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i] === undefined ? '' : r[i]; }); return o; }); };
const have = l => fs.existsSync(path.join(D, 'snaps', l + '.json'));
const fire = a => { const f = D + '/logs/fire-' + a + '.out'; const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; return { verdict: (s.match(/"verdict": "([^"]+)"/) || [])[1], newEE: (s.match(/"newEE": (\[[^\]]*\])/) || [])[1] }; };
const say = s => console.log(s);
let FAILS = 0; const check = (label, ok, detail) => { say('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok || detail === undefined ? '' : ' — ' + detail)); if (!ok) FAILS++; };
const LINES = { featured: 'saw themselves featured in the Bay Tribune', profiled: 'read their own profile in the Bay Tribune' };
const WANT = { 'Amara Osei|featured': 1, 'Harry Hayward|profiled': 1, 'Austin Reaves|featured': 1 };
// tabs that differ between any two fires by the clock or by random ids (prior benches: Riley_Digest, Story_Hook_Deck.HookId,
// Cultural_Ledger.CUL-ID, World_Config.lastRun, Carry_Forward_Store, Media_Ledger, Ripple_Ledger time stamps)
const NOISE = ['World_Config', 'Riley_Digest', 'Story_Hook_Deck', 'Cultural_Ledger', 'Carry_Forward_Store', 'Media_Ledger', 'Ripple_Ledger', 'Engine_Errors'];
const LINE_TABS = ['LifeHistory_Log', 'Simulation_Ledger', 'Dial_Moves'];
const tabDiff = (x, y) => { const by = { IDENTICAL: [], 'SAME-BUT-TIME': [], DIFFERENT: [] }; for (const t of fs.readdirSync(FULL + '/' + x + '-post')) { const A = load(x + '-post', t), B = load(y + '-post', t); if (!B) continue; const c = cmp(A, B); by[c.v].push({ t: t.replace('.json.gz', ''), c }); } return by; };
const showDiff = (by, x, y) => say('\n== every tab ' + x + ' vs ' + y + ': identical ' + by.IDENTICAL.length + ', same but time stamps ' + by['SAME-BUT-TIME'].length + ', different ' + by.DIFFERENT.length + '\n   DIFFERENT: ' + by.DIFFERENT.map(d => d.t + ' (rows ' + d.c.rowsA + '/' + d.c.rowsB + ', only-' + x + ' ' + d.c.onlyA + ', only-' + y + ' ' + d.c.onlyB + ')').join('; '));
for (const a of [BASE, 'b', 'c']) { const f = fire(a); say('== arm ' + a + ' C121: verdict ' + f.verdict + ', newEE ' + f.newEE); check('arm ' + a + ' PASS, 0 new Engine_Errors', f.verdict === 'PASS' && (!f.newEE || f.newEE === '[]'), f.verdict + ' ' + f.newEE); }
for (const [x, y] of [[BASE, 'b'], ['b', 'c']]) if (have(x + '-pre') && have(y + '-pre')) {
  const A = JSON.parse(fs.readFileSync(D + '/snaps/' + x + '-pre.json')), B = JSON.parse(fs.readFileSync(D + '/snaps/' + y + '-pre.json'));
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  say('\n== start state ' + x + '-pre vs ' + y + '-pre: tabs that differ ' + diff.length + (diff.length ? ' — ' + diff.join(', ') : ' — one state'));
}
if (have(BASE + '-post') && have('b-post')) {
  const by = tabDiff(BASE, 'b'); showDiff(by, BASE, 'b');
  const odd = by.DIFFERENT.map(d => d.t).filter(t => NOISE.indexOf(t) < 0 && LINE_TABS.indexOf(t) < 0);
  check('a vs b: every DIFFERENT tab is the line\'s own or clock / random-id', odd.length === 0, odd.join(', '));
  const pre = objs(tab('b-pre', 'Citizen_Media_Usage'));
  const due = pre.filter(r => /^(featured|profiled)$/i.test(String(r.UsageType)) && String(r.Processed) !== 'Y');
  say('  featured / profiled rows unprocessed at the start: ' + due.length + ' — ' + due.map(r => r.CitizenName + ' (' + r.UsageType + ', ' + (r.Sentiment || '-') + ')').join('; '));
  check('the plant is the only due row (6)', due.length === 6 && due.every(r => /I22D-BENCH NON-CANON/.test(String(r.Context))), due.length);
  const ua = objs(tab(BASE + '-post', 'Citizen_Media_Usage')), ub = objs(tab('b-post', 'Citizen_Media_Usage'));
  check('Citizen_Media_Usage identical a vs b (marks, fame columns)', JSON.stringify(ua) === JSON.stringify(ub));
  const cl = l => JSON.stringify(objs(tab(l, 'Cultural_Ledger')).map(r => { const o = Object.assign({}, r); delete o['CUL-ID']; delete o.Timestamp; return o; }));
  check('Cultural_Ledger a vs b identical but random ids (fame unchanged)', cl(BASE + '-post') === cl('b-post'));
  const seenRows = l => objs(tab(l, 'LifeHistory_Log')).filter(r => /\|media\|(featured|profiled)$/.test(String(r.EventTag)));
  const logA = seenRows(BASE + '-post'), logB = seenRows('b-post');
  say('  media-seen log rows: a ' + logA.length + ', b ' + logB.length + ' — ' + logB.map(r => r.Name + ' [' + r.EventTag + '] ' + r.EventText).join(' | '));
  check('a writes none (base)', logA.length === 0);
  const got = {}; logB.forEach(r => { const k = String(r.Name).trim() + '|' + String(r.EventTag).split('|')[2]; got[k] = (got[k] || 0) + 1; });
  check('b: exactly Amara featured, Harry profiled, Austin featured once', JSON.stringify(got, Object.keys(got).sort()) === JSON.stringify(WANT, Object.keys(WANT).sort()), JSON.stringify(got));
  check('each line is the approved words for its kind', logB.every(r => String(r.EventText) === LINES[String(r.EventTag).split('|')[2]]));
  const ledB = {}; objs(tab('b-post', 'Simulation_Ledger')).forEach(r => { ledB[r.POPID] = r; });
  check('each line is on the citizen\'s own record too', logB.every(r => String((ledB[r.POPID] || {}).LifeHistory || '').indexOf('[Media-Sociability-Up-S] ' + LINES[String(r.EventTag).split('|')[2]]) >= 0));
  check('no line for Adash Stanley (hard light) or Quill Nobodyson (no match)', !logB.some(r => /^(Adash Stanley|Quill Nobodyson)$/.test(String(r.Name).trim())));
  say('  Advancement_Intake1 rows: a ' + (tab(BASE + '-post', 'Advancement_Intake1') || []).length + ', b ' + (tab('b-post', 'Advancement_Intake1') || []).length);
  for (const t of ['Care_Justice_Census', 'Crime_Metrics', 'Judicial_Ledger', 'Hospital_Ledger', 'City_Treasury', 'Household_Ledger', 'Story_Seed_Deck', 'Neighborhood_Map']) {
    const x = tab(BASE + '-post', t), y = tab('b-post', t); if (!x || !y) continue; const c = cmp(x, y); check(t + ' a vs b: ' + c.v, c.v !== 'DIFFERENT', 'rows ' + c.rowsA + '/' + c.rowsB);
  }
}
if (have('b-post') && have('c-post')) {
  const by = tabDiff('b', 'c'); showDiff(by, 'b', 'c');
  const odd = by.DIFFERENT.map(d => d.t).filter(t => NOISE.indexOf(t) < 0);
  check('b vs c: nothing DIFFERENT beyond clock / random-id tabs', odd.length === 0, odd.join(', '));
  const deck = (l, t) => JSON.stringify(objs(tab(l, t)).map(r => { const o = Object.assign({}, r); delete o.HookId; delete o.SeedId; delete o.SeedID; delete o.Timestamp; delete o.CreatedAt; return o; }));
  for (const t of ['Story_Seed_Deck', 'Story_Hook_Deck']) check(t + ' b vs c identical but ids / time', deck('b-post', t) === deck('c-post', t));
  const logB = objs(tab('b-post', 'LifeHistory_Log')).length, logC = objs(tab('c-post', 'LifeHistory_Log')).length;
  check('LifeHistory_Log rows b = c', logB === logC, logB + ' / ' + logC);
}
say('\nREAD FAILS ' + FAILS);
