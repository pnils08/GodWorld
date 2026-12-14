// infrastructure.22 media-seen bench read (local, read-only): a = PROD stage 142, b = + the media-seen line (Phase 5
// processMediaUsage_: a featured / profiled Citizen_Media_Usage row not in a hard light writes one line on the citizen).
//   node read.js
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
for (const a of ['a', 'b']) { if (!have(a + '-post')) continue; const f = fire(a); say('== arm ' + a + ' C120: verdict ' + f.verdict + ', newEE ' + f.newEE); }
if (have('a-pre') && have('b-pre')) {
  const A = JSON.parse(fs.readFileSync(D + '/snaps/a-pre.json')), B = JSON.parse(fs.readFileSync(D + '/snaps/b-pre.json'));
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  say('\n== start state a-pre vs b-pre: tabs that differ ' + diff.length + (diff.length ? ' — ' + diff.join(', ') : ' — one state'));
}
if (have('a-post') && have('b-post')) {
  const by = { IDENTICAL: [], 'SAME-BUT-TIME': [], DIFFERENT: [] };
  for (const t of fs.readdirSync(FULL + '/a-post')) { const x = load('a-post', t), y = load('b-post', t); if (!y) continue; const c = cmp(x, y); by[c.v].push(t.replace('.json.gz', '') + (c.v === 'DIFFERENT' ? ' (rows ' + c.rowsA + '/' + c.rowsB + ', only-a ' + c.onlyA + ', only-b ' + c.onlyB + ')' : '')); }
  say('\n== every tab a vs b: identical ' + by.IDENTICAL.length + ', same but time stamps ' + by['SAME-BUT-TIME'].length + ', different ' + by.DIFFERENT.length + '\n   DIFFERENT: ' + by.DIFFERENT.join('; '));
  // the usage rows this fire processed
  const pre = objs(tab('b-pre', 'Citizen_Media_Usage'));
  const due = pre.filter(r => /^(featured|profiled)$/i.test(String(r.UsageType)) && String(r.Processed) !== 'Y');
  say('  featured / profiled rows unprocessed at the start: ' + due.length + ' — ' + due.map(r => r.CitizenName + ' (' + r.UsageType + ', ' + (r.Sentiment || '-') + ')').join('; '));
  const ua = objs(tab('a-post', 'Citizen_Media_Usage')), ub = objs(tab('b-post', 'Citizen_Media_Usage'));
  check('Citizen_Media_Usage identical a vs b (marks, fame columns — fame unchanged)', JSON.stringify(ua) === JSON.stringify(ub));
  const cl = (l) => JSON.stringify(objs(tab(l, 'Cultural_Ledger')).map(r => { const o = Object.assign({}, r); delete o['CUL-ID']; delete o.Timestamp; return o; }));
  check('Cultural_Ledger a vs b identical but for random ids (fame unchanged)', cl('a-post') === cl('b-post'));
  // the new lines
  const logB = objs(tab('b-post', 'LifeHistory_Log')).filter(r => /\|media\|(featured|profiled)$/.test(String(r.EventTag)));
  const logA = objs(tab('a-post', 'LifeHistory_Log')).filter(r => /\|media\|(featured|profiled)$/.test(String(r.EventTag)));
  say('  media-seen log rows: a ' + logA.length + ', b ' + logB.length + ' — ' + logB.map(r => r.Name + ' [' + r.EventTag + '] ' + r.EventText).join(' | '));
  check('a writes none (base)', logA.length === 0);
  check('b writes one line per matched person and kind, never more than the due rows', logB.length >= 1 && logB.length <= due.length, logB.length + ' vs ' + due.length);
  check('each line is the approved words for its kind', logB.every(r => { const k = String(r.EventTag).split('|')[2]; return String(r.EventText) === LINES[k]; }));
  const ledB = {}; objs(tab('b-post', 'Simulation_Ledger')).forEach(r => { ledB[r.POPID] = r; });
  check('each line is on the citizen\'s own record too', logB.every(r => { const c = String((ledB[r.POPID] || {}).LifeHistory || ''); const k = String(r.EventTag).split('|')[2]; return c.indexOf('[Media-Sociability-Up-S] ' + LINES[k]) >= 0; }));
  check('no hard-light (negative) row got a line', logB.every(r => !due.some(u => /negative/i.test(String(u.Sentiment)) && String(u.CitizenName).trim() === String(r.Name).trim())));
  const adv = (l) => (tab(l, 'Advancement_Intake1') || []).length;
  say('  Advancement_Intake1 rows: a ' + adv('a-post') + ', b ' + adv('b-post'));
  for (const t of ['Care_Justice_Census', 'Crime_Metrics', 'Judicial_Ledger', 'Hospital_Ledger', 'City_Treasury', 'Household_Ledger', 'Story_Seed_Deck', 'Neighborhood_Map']) {
    const x = tab('a-post', t), y = tab('b-post', t); if (!x || !y) continue; const c = cmp(x, y); check(t + ' a vs b: ' + c.v, c.v !== 'DIFFERENT', 'rows ' + c.rowsA + '/' + c.rowsB);
  }
  const A1 = tab('a-post', 'Engine_Errors') || [], B1 = tab('b-post', 'Engine_Errors') || [];
  say('  Engine_Errors rows: a ' + A1.length + ', b ' + B1.length);
}
say('\nREAD FAILS ' + FAILS);
