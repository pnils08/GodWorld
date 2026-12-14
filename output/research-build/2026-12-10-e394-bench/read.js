// engine.394 Task 1 bench read (local, read-only, from the full snapshots): P1–P5 of predictions.md for arms a and b.
//   node read.js
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/-root-GodWorld/fc23f525-898f-41a8-896f-cc47969b60f6/scratchpad/e394-snaps';
const load = (l, t) => { const f = FULL + '/' + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const Q = /E394Q1|E394Q2|Wilson Shepard|Elliot Abraham/;
let fails = 0; const say = (ok, m) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + m); };
const out = {};
for (const arm of ['a', 'b']) {
  const L = 'a' === arm ? 'a-post' : 'b-post';
  const rd = load(L, 'Riley_Digest'); const h = rd[0].map(String);
  const row = rd.slice(1).filter(r => Number(r[h.indexOf('Cycle')]) === 120).pop() || [];
  const sports = String(row[h.indexOf('Sports')] || ''), media = String(row[h.indexOf('EveningMedia')] || '');
  const cf = load(L, 'Carry_Forward_Store') || [];
  const prev = cf.filter(r => String(r.join('|')).includes('PREV_EVENING_JSON')).map(r => r.join('|')).filter(s => /"cycle":120/.test(s)).pop() || '';
  const lh = load(L, 'LifeHistory_Log'); const lhh = lh[0].map(String);
  const c120 = lh.slice(1).filter(r => Number(r[lhh.indexOf('Cycle')]) === 120);
  const tag = r => String(r[lhh.indexOf('EventTag')] || ''), txt = r => String(r[lhh.indexOf('EventText')] || ''), nm = r => String(r[lhh.indexOf('Name')] || '');
  const questions = c120.filter(r => /question/i.test(tag(r))).map(r => nm(r) + ': ' + txt(r).slice(0, 50));
  const gn = c120.filter(r => /gameNight|GameNight/.test(tag(r)));
  const gnTags = {}; gn.forEach(r => { const k = tag(r).split('|').filter(x => /^(win|loss|winStreak|lossStreak|neutral|bucket:|Household-GameNight)/.test(x) || /GameNight-/.test(x)).join('|') || tag(r).slice(0, 60); gnTags[k] = (gnTags[k] || 0) + 1; });
  out[arm] = { sports, media, prev, questions, gnTags, gnLines: gn.slice(0, 3).map(txt) };
  console.log('== arm ' + arm);
  console.log('  Sports: ' + sports.slice(0, 300));
  console.log('  EveningMedia: ' + media.slice(0, 300));
  console.log('  carry PREV_EVENING C120 found: ' + !!prev + (prev ? ' · question text in it: ' + /E394Q/.test(prev) : ''));
  console.log('  Question lines: ' + JSON.stringify(questions));
  console.log('  game-night lines: ' + gn.length + ' · tags ' + JSON.stringify(gnTags));
  console.log('  e.g. ' + JSON.stringify(out[arm].gnLines));
}
console.log('== verdicts');
say(/E394Q1ANGLE/.test(out.a.sports) && /E394Q2NOTE/.test(out.a.sports), 'P1 (a) PROD night carries both questions');
say(/E394PUB/.test(out.b.sports) && !/E394Q/.test(out.b.sports), 'P1 (b) night = the public angle, no question');
say(!out.b.prev || !/E394Q/.test(out.b.prev), 'P2 (b) carry-forward holds no question text');
say(!/Wilson Shepard|Elliot Abraham|Elias Varek \(Owner(?!,)|^Civis Systems\)/.test(out.b.media) && !/"Civis Systems\)/.test(out.b.media), 'P3 (b) slate names no asked citizen, no split Varek');
say(out.a.questions.length === 2 && out.b.questions.length === 2 && JSON.stringify(out.a.questions.sort()) === JSON.stringify(out.b.questions.sort()), 'P4 both arms write the same two Question lines');
say(JSON.stringify(out.a.gnTags) !== JSON.stringify(out.b.gnTags), 'P5 game-night buckets differ between arms (a from Q1, b from PUB) — read the tags above');
console.log(fails ? fails + ' FAIL' : 'all checks pass');
