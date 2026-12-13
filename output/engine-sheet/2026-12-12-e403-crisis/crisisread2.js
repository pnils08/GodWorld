// engine.403 crisis-sign bench read: every crisis line of C120 in f (PROD) and g (candidate), and any line citing the housing number.
const { load } = require('./tabdiff.js');
const fs = require('fs');
const tabs = fs.readdirSync('/tmp/claude-0/-root-GodWorld/78a411b0-b9fd-4a70-8b8d-efa0ba9dab0c/scratchpad/e403-snaps/i120-post').filter((f) => f.endsWith('.json.gz'));
for (const arm of ['h', 'i']) {
  let strain = 0, cite = 0; const ex = [];
  for (const t of tabs) {
    const rows = load(arm + '120-post', t) || []; const h = rows[0] || []; const ci = h.indexOf('Cycle');
    rows.slice(1).forEach((r) => { if (ci >= 0 && String(r[ci]) !== '120') return; const s = r.join(' | ');
      if (/under strain|still strained|recovering — pressure lifting/.test(s)) { strain++; if (ex.length < 4) ex.push(t.replace('.json.gz', '') + ': ' + (r.find((c) => /under strain|still strained|recovering/.test(String(c))) || '').slice(0, 200)); }
      if (/housing pressure [0-9]/.test(s)) cite++; });
  }
  console.log('arm ' + arm + ': C120 rows on a crisis ' + strain + '; C120 rows citing the housing number ' + cite); ex.forEach((e) => console.log('   ' + e));
}
