// build the four live sports records with main's code and the e394-task3 code on the same morning copy; diff
const seats = ['buildAnthonyRecord', 'buildHalRecord', 'buildPSlayerRecord', 'buildTaliaRecord'];
const ROOT = '/root/GodWorld';
function load(dir, f) { Object.keys(require.cache).forEach((k) => { if (k.includes('/scripts/')) delete require.cache[k]; }); return require(dir + '/scripts/' + f); }
let bad = 0, rows = 0, feedRows = 0, staged = 0, added = 0, withMoment = 0, withMood = 0;
for (const cyc of [119, 120]) for (const f of seats) {
  const run = (dir) => { const m = load(dir, f); return m.SEAT.build(cyc, { root: ROOT, beats: {}, profiles: require(ROOT + '/scripts/beatSliceKit').loadProfiles(ROOT) }); };
  const a = run(ROOT), b = run('/root/GodWorld-e394t3');
  const fa = (a.facts || []), fb = (b.facts || []);
  if (fa.length !== fb.length || !!a.empty !== !!b.empty) { bad++; console.log('LEN', f, cyc, fa.length, fb.length); continue; }
  const feed = require(ROOT + '/output/sports/feed_live.json');
  fa.forEach((x, i) => {
    const y = fb[i]; rows++;
    if (x.src !== y.src) { bad++; console.log('SRC', f, x.src, y.src); return; }
    const m = x.src.match(/row (\d+)/); const r = m && feed.rows.find((q) => q.row === Number(m[1]));
    let exp = x.text; if (r) feedRows++; else staged++;
    if (r) { const t = [r.EventTrigger ? '| Moment: ' + r.EventTrigger : '', r.PlayerMood ? '| Player mood: ' + r.PlayerMood : ''].filter(Boolean).join(' ');
      if (t) { exp = (x.text + ' ' + t).replace(/\s+/g, ' ').trim(); added++; } if (r.EventTrigger) withMoment++; if (r.PlayerMood) withMood++; }
    if (exp !== y.text) { bad++; console.log('TEXT', f, cyc, x.src, '\n  old', x.text, '\n  new', y.text); }
  });
  // everything but facts identical
  // prewrite.anchorFacts / evidence are copies of facts (beatSliceKit.js:560, :674) — compared through facts above
  const strip = (s) => JSON.stringify({ ...s, facts: undefined, prewrite: s.prewrite && { ...s.prewrite, anchorFacts: undefined, evidence: undefined } });
  if (strip(a) !== strip(b)) { bad++; console.log('OTHER', f, cyc); }
  console.log(f, 'C' + cyc, fa.length, 'facts', a.empty ? '(empty: ' + (a.note || '') + ')' : '');
}
console.log({ facts: rows, feedRows, stagedLines: staged, added, withMoment, withMood, bad });
if (!feedRows) { console.log('FAIL: no feed rows — the morning copy is over 20 h old; this proof needs a fresh copy'); process.exit(1); }
const ex = load('/root/GodWorld-e394t3', 'buildTaliaRecord').SEAT.build(120, { root: ROOT, beats: {}, profiles: require(ROOT + '/scripts/beatSliceKit').loadProfiles(ROOT) });
console.log('example:', (ex.facts || []).find((x) => /Moment/.test(x.text)).text);
