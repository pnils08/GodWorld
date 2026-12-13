// Legends pool + a retired player keeps his fame — bench read (local, read-only; reads the full snapshots snap.js kept).
//   node read.js     — arms a (PROD stage 143) and b (+ phase07-evening-media/buildEveningFamous.js), C120 then C121 each.
//
// PASS RULE — written 2026-12-13 before any fire. The arms are EXPECTED to differ: on live, POP-00001 (Status Retired,
// fame row athlete at 57) is outside the everyday pool in arm a and inside it in arm b, so the night's weighted draw,
// and everything after it, can move. "b = a" is therefore not the test. The test is:
//   1. every fire PASS with 0 new Engine_Errors (benchfire's verdict; run.log);
//   2. arm b: every carried sighting that holds an id names a citizen who, on that Cycle's ledger, is active — or
//      retired with a fame row in athlete / sports-figure at the bar. Anyone else seen (deceased, traded, hospitalized,
//      detained, a retired non-player) = FAIL;
//   3. arm a: POP-00001 is in no carried sighting (the base never sees him on an ordinary week) — else the premise is wrong;
//   4. arm b: POP-00001 is in a carried sighting at C120 or C121. If he is in neither, that is NOT a pass and NOT a fail
//      of the code: it prints OPEN, and eligibility is then shown by the real buildEveningFamous_ on the bench's own
//      ledger and fame rows (as RESULTS-benchcarry did for who was seen);
//   5. where he is seen in arm b, the fame row's LastSeenCycle for him moves to that Cycle (the fade clock resets);
//   6. the legends half (a legend must be living) is not exercised unless the week is a playoff / championship week —
//      the read says which it was; on an ordinary week that half rests on the unit tests alone, and says so.
const { load } = require('./tabdiff.js');
const T = (lab, tab) => load(lab, tab + '.json.gz');
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [String(h).trim(), r[i] === undefined ? '' : r[i]]))) : []);
const say = (...a) => console.log(...a);
let bad = 0, open = 0; const fail = (m) => { bad++; say('  FAIL ' + m); };
const KEANE = 'POP-00001', BAR = 25;
const carry = (lab, cyc) => { const r = objs(T(lab, 'Carry_Forward_Store')).filter((x) => x.Key === 'PREV_EVENING_JSON' && Number(x.Cycle) === cyc).pop(); return r ? JSON.parse(r.JSON) : null; };
const fameOf = (lab) => { const m = {}; objs(T(lab, 'Cultural_Ledger')).forEach((c) => { const p = String(c.UniverseLinks || '').trim().toUpperCase(); const f = Number(c.FameScore) || 0; if (p.indexOf('POP-') === 0 && (!m[p] || f > m[p].f)) m[p] = { f, cat: String(c.FameCategory || '').trim().toLowerCase(), last: c.LastSeenCycle }; }); return m; };
const seenIn = {};
for (const arm of ['a', 'b']) for (const N of [120, 121]) {
  const post = arm + N + '-post', pre = arm + N + '-pre';
  if (!T(post, 'Carry_Forward_Store')) { say('\n=== arm ' + arm + ' C' + N + ': no snapshot'); fail('missing snapshot ' + post); continue; }
  const blob = carry(post, N); const led = {}; objs(T(pre, 'Simulation_Ledger')).forEach((r) => { led[String(r.POPID).trim().toUpperCase()] = r; });
  const fPre = fameOf(pre), fPost = fameOf(post);
  const wk = blob && (blob.sportsWeek || blob.sportsSeason || blob.season);
  say('\n=== arm ' + arm + ' C' + N + (wk ? ' — the carried week reads: ' + JSON.stringify(wk).slice(0, 120) : ''));
  if (!blob) { fail('no evening carry saved at C' + N); continue; }
  (blob.famousSeen || []).forEach((f) => {
    const p = String(f.pop || '').toUpperCase(), L = led[p], fr = fPre[p];
    const st = L ? String(L.Status).trim().toLowerCase() : '(not on ledger)';
    const player = fr && (fr.cat === 'athlete' || fr.cat === 'sports-figure') && fr.f >= BAR;
    say('  seen: ' + f.name + ' ' + (p || '(no id)') + ' at ' + (f.venue || f.neighborhood) + ' | ledger status ' + st + ' | fame ' + (fr ? fr.f + ' ' + fr.cat + ', last seen ' + fr.last + ' -> ' + (fPost[p] ? fPost[p].last : '?') : 'no fame row'));
    if (p) { (seenIn[arm] = seenIn[arm] || {})[p] = (seenIn[arm][p] || []).concat(N);
      if (arm === 'b' && !(st === 'active' || (st === 'retired' && player))) fail('arm b saw ' + f.name + ' ' + p + ' with status ' + st + (fr ? ' / ' + fr.cat : ''));
      if (arm === 'b' && p === KEANE && !(fPost[p] && Number(String(fPost[p].last).replace(/[^0-9]/g, '')) === N)) fail('POP-00001 seen at C' + N + ' but LastSeenCycle reads ' + (fPost[p] && fPost[p].last)); }
  });
  const k = led[KEANE], kf = fPre[KEANE];
  say('  POP-00001 going in: status ' + (k ? k.Status : '?') + ', fame ' + (kf ? kf.f + ' ' + kf.cat + ', last seen ' + kf.last : 'none') + ' | coming out: fame ' + (fPost[KEANE] ? fPost[KEANE].f + ', last seen ' + fPost[KEANE].last : 'none'));
}
say('\n=== the rule');
if (seenIn.a && seenIn.a[KEANE]) fail('arm a saw POP-00001 at C' + seenIn.a[KEANE].join(', C') + ' — the base is not what the premise says');
else say('  arm a: POP-00001 in no sighting (as the base rule gives)');
if (seenIn.b && seenIn.b[KEANE]) say('  arm b: POP-00001 seen at C' + seenIn.b[KEANE].join(', C'));
else { open++; say('  OPEN arm b: POP-00001 drawn in neither fire — show eligibility with the real pool function on the bench ledger'); }
say('\nread: ' + (bad ? bad + ' FAILURE(S)' : open ? 'no failure; ' + open + ' OPEN' : 'no failure'));
process.exit(bad ? 1 : 0);
