// compare6 — M16 landing fires, checked from the record, not from the log's own sum (advisor 2026-12-01).
// For fires 2..4 of the sizes-on run (m20-ten16) against the same ten motions with sizes 0 (m18-motions):
//  (a) every seat's Δ equals the sum of the terms on its line (each "(±n)" plus the level pull "→ ±n");
//  (b) the motion terms on a seat's line equal what the tracker and the logged landing strengths say: each motion the seat proposed that
//      landed this fire at |strength| >= 0.5 → +1 if passed, -1 if failed; nothing under 0.5;
//  (c) every other term on the line (old rows, mood level) names the same things as the sizes-0 run — the old mechanics are not touched.
const fs = require('fs'), path = require('path');
const rd = l => JSON.parse(fs.readFileSync(path.join(__dirname, 'snap-' + l + '.json'), 'utf8'));
const lg = l => fs.readFileSync(path.join(__dirname, 'log-' + l + '.txt'), 'utf8').split('\n');
const DIST = { CITYWIDE: 'MAYOR-01' }; for (let i = 1; i <= 9; i++) DIST['D' + i] = 'COUNCIL-D' + i;
const lines = l => { const o = {}; lg(l).forEach(x => { const m = /\((CITYWIDE|D[1-9])\): (\d+) → (\d+) \(Δ([-+]?\d+)\) (.*)$/.exec(x); if (m) o[DIST[m[1]]] = { from: +m[2], to: +m[3], d: +m[4], rest: m[5] }; }); return o; };
const terms = rest => { const parts = rest.split(/, (?=[A-Z0-9a-z])/); const out = []; let level = 0;
  const lv = /level target [^→]*→ ([-+]?\d+)/.exec(rest); if (lv) level = +lv[1];
  rest.replace(/level target.*$/, '').split(', ').forEach(p => { const m = /^(.*) \(([-+]?\d+)(?:, capped)?\)$/.exec(p.trim()); if (m) out.push({ what: m[1], n: +m[2] }); });
  return { out, level }; };
const M16 = /at work in the district|missed in the district|no ballot on|nothing brought to the floor|no working day on record| passed$| failed$/;
let bad = 0;
for (const i of [2, 3, 4]) {
  const on = lines('m20-ten16-' + i), off = lines('m18-motions-' + i), snap = rd('m20-ten16-' + i);
  const landed = {}; lg('m20-ten16-' + i).forEach(x => { const m = /motion (INIT-9\d\d) "([^"]+)": \w+ (passed|failed), fire (\d+) of (\d+), strength ([-\d.]+)/.exec(x); if (m) landed[m[1]] = { name: m[2], res: m[3], s: +m[6] }; });
  const prop = {}; snap.tracker.filter(r => /^INIT-9/.test(r.InitiativeID)).forEach(r => { prop[r.InitiativeID] = r.ProposingOffice; });
  console.log('fire ' + i + ' C' + snap.cycle + ': ' + Object.keys(landed).length + ' motion(s) landed');
  for (const seat of Object.keys(DIST).map(k => DIST[k])) {
    const a = on[seat], b = off[seat] || { rest: '' }; // a seat with nothing to say has no line in the sizes-0 run
    if (!a) { console.log('  ' + seat + ' line missing'); bad++; continue; }
    const ta = terms(a.rest), tb = terms(b.rest);
    const sum = ta.out.reduce((x, t) => x + t.n, 0) + ta.level;
    const want = Object.keys(landed).filter(id => prop[id] === seat && Math.abs(landed[id].s) >= 0.5).map(id => landed[id].name + (landed[id].res === 'passed' ? ' at work in the district' : ' missed in the district') + ' ' + (landed[id].res === 'passed' ? 1 : -1)).sort();
    const got = ta.out.filter(t => /at work in the district|missed in the district/.test(t.what)).map(t => t.what + ' ' + t.n).sort();
    const oldOn = ta.out.filter(t => !M16.test(t.what)).map(t => t.what + ' ' + t.n).sort().join('|'), oldOff = tb.out.map(t => t.what + ' ' + t.n).sort().join('|');
    const okA = sum === a.d, okB = JSON.stringify(want) === JSON.stringify(got), okC = oldOn === oldOff;
    if (!okA || !okB || !okC) bad++;
    console.log('  ' + seat.replace('COUNCIL-', '') + ' ' + a.from + '→' + a.to + ' Δ' + a.d + ' = terms ' + (sum - ta.level) + ' + level ' + ta.level + (okA ? ' ✓' : ' ✗ SUM') + ' | landing ' + (got.join('; ') || 'none') + (okB ? ' ✓' : ' ✗ WANT ' + want.join('; ')) + ' | other M16 ' + (ta.out.filter(t => M16.test(t.what) && !/in the district/.test(t.what)).map(t => t.what.replace(/ on record in Cycle \d+| to the floor in \d+ Cycles/, '') + ' ' + t.n).join('; ') || 'none') + ' | old terms ' + (okC ? 'same ✓' : '✗ DIFFER'));
  }
}
console.log(bad ? 'FAIL ' + bad : 'PASS: every seat, fires 2-4');
process.exit(bad ? 1 : 0);
