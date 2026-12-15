// infrastructure.22 bench read (local, read-only): a = PROD stage 140, b = the sweep candidate (LastUpdated in-world, dropped-write
// guards, the intake's LastUpdated lookup, 'deceased' in any case).   node read.js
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
  // Simulation_Ledger: only LastUpdated may differ
  const A = tab('a-post', 'Simulation_Ledger'), B = tab('b-post', 'Simulation_Ledger'); const h = A[0].map(String); const iLU = h.indexOf('LastUpdated'), iSt = h.indexOf('Status'), iClock = h.indexOf('ClockMode');
  check('Simulation_Ledger: same header, same rows', JSON.stringify(A[0]) === JSON.stringify(B[0]) && A.length === B.length);
  const otherCols = {}; let luDiff = 0;
  for (let r = 1; r < A.length; r++) for (let c = 0; c < h.length; c++) { const x = String(A[r][c] === undefined ? '' : A[r][c]), y = String((B[r] || [])[c] === undefined ? '' : B[r][c]); if (x !== y) { if (c === iLU) luDiff++; else otherCols[h[c]] = (otherCols[h[c]] || 0) + 1; } }
  check('Simulation_Ledger: the only column that differs is LastUpdated (' + luDiff + ' cells)', Object.keys(otherCols).length === 0, JSON.stringify(otherCols));
  const kind = v => { const s = String(v === undefined ? '' : v).trim(); if (!s) return 'blank'; if (/^Y\d+C\d+$/.test(s)) return 'in-world'; if (/^C\d+$/.test(s)) return 'C-cycle'; if (typeof v === 'number' || /^\d{4,5}(\.\d+)?$/.test(s)) return 'date'; return 'other'; };
  const count = (rows) => { const o = {}; for (let r = 1; r < rows.length; r++) { const k = kind(rows[r][iLU]); o[k] = (o[k] || 0) + 1; } return o; };
  const ca = count(A), cb = count(B);
  say('  LastUpdated a: ' + JSON.stringify(ca) + '  b: ' + JSON.stringify(cb));
  check('b: no new blank LastUpdated cell', (cb.blank || 0) <= (ca.blank || 0));
  const engineLive = []; for (let r = 1; r < B.length; r++) { const st = String(B[r][iSt] || '').trim().toLowerCase(), cm = String(B[r][iClock] || 'ENGINE').trim().toUpperCase(); if (cm === 'ENGINE' && st !== 'deceased') engineLive.push(r); }
  const engineNotInWorld = engineLive.filter(r => kind(B[r][iLU]) !== 'in-world');
  check('b: every living ENGINE row carries an in-world LastUpdated (' + engineLive.length + ' rows)', engineNotInWorld.length === 0, engineNotInWorld.slice(0, 5).map(r => B[r][0] + ':' + B[r][iLU]).join(', '));
  const deadRestamped = []; for (let r = 1; r < B.length; r++) { if (String(B[r][iSt] || '').trim().toLowerCase() !== 'deceased') continue; const pre = tab('b-pre', 'Simulation_Ledger'); if (String(pre[r] ? pre[r][iLU] : '') !== String(B[r][iLU])) deadRestamped.push(B[r][0]); }
  check('b: no deceased row re-stamped by the weekly updater', deadRestamped.length === 0, deadRestamped.slice(0, 5).join(','));
  for (const t of ['LifeHistory_Log', 'Care_Justice_Census', 'Crime_Metrics', 'Judicial_Ledger', 'Hospital_Ledger', 'City_Treasury', 'Household_Ledger', 'Initiative_Tracker', 'Dial_Moves']) {
    const x = tab('a-post', t), y = tab('b-post', t); if (!x || !y) continue; const c = cmp(x, y); check(t + ' a vs b: ' + c.v, c.v !== 'DIFFERENT', 'rows ' + c.rowsA + '/' + c.rowsB + ' only-a ' + c.onlyA + ' only-b ' + c.onlyB);
  }
  const ee = l => (tab(l, 'Engine_Errors') || []).length; say('  Engine_Errors rows: a ' + ee('a-post') + ', b ' + ee('b-post'));
}
say('\nREAD FAILS ' + FAILS);
