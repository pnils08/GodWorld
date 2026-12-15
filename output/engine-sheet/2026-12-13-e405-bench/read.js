// engine.405 — a paper mention restarts the fame fade clock — bench read (local, read-only; snap.js snapshots).
//   node read.js   — arms a (PROD stage 144) and b (+ processAdvancementIntake.js, culturalLedger.js), C120 then C121 each.
//
// PASS RULE — written 2026-12-13 before any fire.
//   1. every fire PASS, 0 new Engine_Errors (run.log); in particular no Phase7-FameFade row in arm b (the map was read).
//   2. C120, per citizen-linked fame row: (b FameScore − a FameScore) is +1 on the rows the live read predicts stop
//      fading, 0 on every other row. PREDICTED (scratch read of live C119, names matched by a scratch script — the
//      engine's own resolver decides; a row off this list by one either way is read and explained, not waved through):
//      POP-01057 POP-00543 POP-00790 POP-00533 POP-00597 POP-00599 POP-00025 POP-00003 POP-00033 POP-00018 POP-00019 POP-00527.
//      POP-00537 (sighted C104, named C108) still fades in both — unless the night sights it (a sighting is +1 in both arms).
//      A row at 0 cannot show a fade. The night's draw at C120 is fame-weighted on the scores BEFORE the fade is flushed?
//      — not assumed: if the C120 sightings differ between the arms, the read says so and the score table is read with it.
//   3. the three never-sighted rows (POP-00008, POP-00011, POP-00153) carry the same score in a and b.
//   4. LastSeenCycle differs between the arms only where the sightings differ (a naming never writes it).
//   5. C121 is read by rule, not equality: the fame-weighted draw moves with the scores.
const { load } = require('./tabdiff.js');
const T = (lab, tab) => load(lab, tab + '.json.gz');
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [String(h).trim(), r[i] === undefined ? '' : r[i]]))) : []);
const say = (...a) => console.log(...a); let bad = 0, odd = 0; const fail = (m) => { bad++; say('  FAIL ' + m); };
const PRED = 'POP-01057 POP-00543 POP-00790 POP-00533 POP-00597 POP-00599 POP-00025 POP-00003 POP-00033 POP-00018 POP-00019 POP-00527'.split(' ');
const NEVER = ['POP-00008', 'POP-00011', 'POP-00153'];
const rows = (lab) => { const m = {}; objs(T(lab, 'Cultural_Ledger')).forEach((c) => { m[c['CUL-ID'] || c.Name] = c; }); return m; };
const seen = (lab, N) => { const r = objs(T(lab, 'Carry_Forward_Store')).filter((x) => x.Key === 'PREV_EVENING_JSON' && Number(x.Cycle) === N).pop(); return r ? (JSON.parse(r.JSON).famousSeen || []).map((f) => f.pop || f.name).sort().join(',') : '?'; };
for (const N of [120, 121]) {
  const pre = rows('a' + N + '-pre'), a = rows('a' + N + '-post'), b = rows('b' + N + '-post'), bpre = rows('b' + N + '-pre');
  say('\n=== C' + N + ' — sightings a [' + seen('a' + N + '-post', N) + '] b [' + seen('b' + N + '-post', N) + ']' + (seen('a' + N + '-post', N) === seen('b' + N + '-post', N) ? ' (same)' : ' (DIFFER)'));
  const got = [];
  Object.keys(a).forEach((k) => { const ra = a[k], rb = b[k], p = String(ra.UniverseLinks || '').trim().toUpperCase(); if (!rb) { if (N === 120) fail('row ' + k + ' missing in b'); return; }
    const d = Number(rb.FameScore) - Number(ra.FameScore), was = pre[k] ? Number(pre[k].FameScore) : NaN, wasB = bpre[k] ? Number(bpre[k].FameScore) : NaN;
    if (d !== 0 || PRED.indexOf(p) >= 0 || NEVER.indexOf(p) >= 0 || p === 'POP-00537') {
      say('  ' + (p || k) + ' ' + ra.Name + ' | going in ' + was + (N === 121 && wasB !== was ? ' (b ' + wasB + ')' : '') + ' | a ' + ra.FameScore + ' b ' + rb.FameScore + ' (b−a ' + (d > 0 ? '+' : '') + d + ') | last seen a ' + ra.LastSeenCycle + ' b ' + rb.LastSeenCycle + (PRED.indexOf(p) >= 0 ? ' | predicted to stop fading' : NEVER.indexOf(p) >= 0 ? ' | never sighted' : ''));
      if (d !== 0) got.push(p);
    }
    if (N === 120) {
      if (PRED.indexOf(p) >= 0 && d !== 1) { odd++; say('    ODD predicted row did not gain the point (b−a ' + d + ') — read why'); }
      if (PRED.indexOf(p) < 0 && d !== 0) { odd++; say('    ODD a row off the list differs (b−a ' + d + ') — read why'); }
      if (NEVER.indexOf(p) >= 0 && d !== 0) fail('never-sighted ' + p + ' differs between the arms');
    }
  });
  const ee = objs(T('b' + N + '-post', 'Engine_Errors')).filter((e) => JSON.stringify(e).indexOf('FameFade') >= 0);
  if (ee.length) fail('arm b C' + N + ' logged ' + ee.length + ' Phase7-FameFade row(s)'); else say('  arm b: no Phase7-FameFade error row');
}
say('\nread: ' + (bad ? bad + ' FAILURE(S)' : odd ? 'no failure; ' + odd + ' ODD row(s) to read' : 'no failure'));
process.exit(bad ? 1 : 0);
