// infrastructure.22 bench read (local, read-only): a = PROD stage 140, b = the swallowed-error candidate (logging, named throws on present tabs,
// a corrupt children / members list kept).   node read.js
const fs = require('fs'), path = require('path');
const { load, cmp, FULL } = require('./tabdiff.js');
const D = __dirname;
const tab = (l, t) => load(l, t + '.json.gz');
const have = l => fs.existsSync(path.join(D, 'snaps', l + '.json'));
const fire = a => { const f = D + '/logs/fire-' + a + '.out'; const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; return { verdict: (s.match(/"verdict": "([^"]+)"/) || [])[1], newEE: (s.match(/"newEE": (\[[^\]]*\])/) || [])[1] }; };
const say = s => console.log(s);
let FAILS = 0; const check = (label, ok, detail) => { say('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok || detail === undefined ? '' : ' — ' + detail)); if (!ok) FAILS++; };
for (const a of ['a', 'b']) { if (!have(a + '-post')) continue; const f = fire(a); say('== arm ' + a + ' C120: verdict ' + f.verdict + ', newEE ' + f.newEE); }
if (have('a-pre') && have('b-pre')) {
  const A = JSON.parse(fs.readFileSync(D + '/snaps/a-pre.json')), B = JSON.parse(fs.readFileSync(D + '/snaps/b-pre.json'));
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  say('\n== start state a-pre vs b-pre: tabs that differ ' + diff.length + (diff.length ? ' — ' + diff.join(', ') : ' — one state'));
}
if (have('a-post') && have('b-post')) {
  const by = { IDENTICAL: [], 'SAME-BUT-TIME': [], DIFFERENT: [] };
  for (const t of fs.readdirSync(FULL + '/a-post')) { const x = load('a-post', t), y = load('b-post', t); if (!y) continue; const c = cmp(x, y); by[c.v].push(t.replace('.json.gz', '') + (c.v === 'DIFFERENT' ? ' (rows ' + c.rowsA + '/' + c.rowsB + ', only-a ' + c.onlyA + ', only-b ' + c.onlyB + ')' : '')); }
  say('\n== every tab a vs b: identical ' + by.IDENTICAL.length + ', same but time stamps ' + by['SAME-BUT-TIME'].length + ', different ' + by.DIFFERENT.length + '\n   DIFFERENT: ' + by.DIFFERENT.join('; ') + '\n   SAME-BUT-TIME: ' + by['SAME-BUT-TIME'].join('; '));
  for (const t of ['LifeHistory_Log', 'Care_Justice_Census', 'Crime_Metrics', 'Judicial_Ledger', 'Hospital_Ledger', 'City_Treasury', 'Household_Ledger', 'Initiative_Tracker', 'Dial_Moves', 'WorldEvents_Ledger', 'WorldEvents_V3_Ledger', 'Media_Ledger', 'Neighborhood_Map', 'Story_Seed_Deck']) {
    const x = tab('a-post', t), y = tab('b-post', t); if (!x || !y) continue; const c = cmp(x, y); check(t + ' a vs b: ' + c.v, c.v !== 'DIFFERENT', 'rows ' + c.rowsA + '/' + c.rowsB + ' only-a ' + c.onlyA + ' only-b ' + c.onlyB);
  }
  const A1 = tab('a-post', 'Engine_Errors') || [], B1 = tab('b-post', 'Engine_Errors') || [];
  say('  Engine_Errors rows: a ' + A1.length + ', b ' + B1.length);
  const seenA = new Set(A1.map(r => String(r[2]) + '|' + String(r[3])));
  B1.slice(1).filter(r => !seenA.has(String(r[2]) + '|' + String(r[3]))).forEach(r => say('    b only: ' + String(r[2]) + ' — ' + String(r[3]).slice(0, 200)));
  check('Simulation_Ledger a vs b: not DIFFERENT', cmp(tab('a-post','Simulation_Ledger'), tab('b-post','Simulation_Ledger')).v !== 'DIFFERENT');
}
say('\nREAD FAILS ' + FAILS);
