// engine.385 bench read (engine-sheet 2026-12-15). Local, read-only: the full snapshots snap.js kept (a/b x C121/C122 post).
//   node read.js            -> prints the read; RESULTS.md is written by hand from it
// 1. V3 rows typed (b: producer word; misc-event only on a non-switch domain; texture rows hoodless; faith rows carry the
//    Faith_Ledger type). a vs b paired row by row per cycle (same rng stream -> same events in the same order).
// 2. Transit: the prior cycle's V3 rows as each arm's code reads them (a: every row; b: FAITH and EventType texture
//    skipped) -> per-hood tally and the major count (countMajorEvents_ rule); checked against the Factors column the
//    transit engine wrote ("events in X xN") on Transit_Metrics.
// 4. New Engine_Errors per fire from logs/benchfires.jsonl.
const fs = require('fs');
const { load } = require('./tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const obj = d => { const h = d[0]; return d.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const SWITCH = ['HEALTH', 'CIVIC', 'INFRASTRUCTURE', 'SAFETY', 'WEATHER', 'SPORTS', 'BUSINESS', 'EDUCATION', 'CULTURE', 'ENVIRONMENT', 'COMMUNITY', 'FESTIVAL', 'HOLIDAY', 'TECHNOLOGY'];
const count = a => a.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
const major = rows => rows.filter(r => { const d = String(r.Domain).toUpperCase(), s = String(r.Severity).toLowerCase(); return ['SPORTS', 'CELEBRATION', 'FESTIVAL'].includes(d) || s === 'high' || s === 'medium'; }).length;
const tally = rows => { const m = {}; rows.forEach(r => { if (r.Neighborhood) m[r.Neighborhood] = (m[r.Neighborhood] || 0) + 1; }); return m; };
const fails = [];
const v3 = {}, faith = {}, transit = {};
for (const arm of ['a', 'b']) {
  v3[arm] = obj(T(arm + '122-post', 'WorldEvents_V3_Ledger'));
  faith[arm] = obj(T(arm + '122-post', 'Faith_Ledger'));
  transit[arm] = obj(T(arm + '122-post', 'Transit_Metrics'));
}
console.log('== 1. V3 rows');
for (const c of [121, 122]) {
  const A = v3.a.filter(r => Number(r.Cycle) === c), B = v3.b.filter(r => Number(r.Cycle) === c);
  console.log(`C${c} rows a ${A.length} b ${B.length}`);
  console.log('  a types ' + JSON.stringify(count(A.map(r => r.EventType))));
  console.log('  b types ' + JSON.stringify(count(B.map(r => r.EventType))));
  B.filter(r => r.EventType === 'misc-event').forEach(r => { const ok = !SWITCH.includes(String(r.Domain).toUpperCase()) && String(r.Domain).toUpperCase() !== 'FAITH'; console.log(`  b misc-event: ${r.Domain} | ${r.EventDescription} ${ok ? '(non-switch domain, no producer word)' : 'FAIL'}`); if (!ok) fails.push(`C${c} misc-event on ${r.Domain}`); });
  const tex = B.filter(r => r.EventType === 'texture');
  const texHood = tex.filter(r => r.Neighborhood);
  console.log(`  b texture rows ${tex.length}, with a Neighborhood ${texHood.length}`); if (texHood.length) fails.push(`C${c} texture rows with hood ${texHood.length}`);
  const blankNonTex = B.filter(r => !r.Neighborhood && r.EventType !== 'texture');
  if (blankNonTex.length) { console.log(`  b blank hood on non-texture rows: ${blankNonTex.length}`); fails.push(`C${c} blank hood non-texture`); }
  const F = B.filter(r => String(r.Domain).toUpperCase() === 'FAITH');
  const FL = faith.b.filter(r => Number(r.Cycle) === c);
  let fOk = 0;
  F.forEach(r => { const m = FL.find(f => String(r.EventDescription).startsWith(String(f.Organization)) && f.Neighborhood === r.Neighborhood && f.EventType === r.EventType); if (m) fOk++; else { console.log(`  b FAITH row without its Faith_Ledger type: ${r.EventType} | ${r.EventDescription}`); fails.push(`C${c} faith type`); } });
  console.log(`  b FAITH rows ${F.length}, carrying their Faith_Ledger EventType ${fOk}`);
  if (A.length === B.length) {
    const pairs = {}; let same = 0, diffOther = 0;
    A.forEach((r, i) => { const s = B[i]; pairs[`${r.EventType} -> ${s.EventType}`] = (pairs[`${r.EventType} -> ${s.EventType}`] || 0) + 1;
      if (r.EventDescription === s.EventDescription && r.Domain === s.Domain && r.Severity === s.Severity && (r.Neighborhood === s.Neighborhood || s.EventType === 'texture')) same++; else diffOther++; });
    console.log('  a -> b type pairs ' + JSON.stringify(pairs));
    console.log(`  rows equal but type/texture hood: ${same}, differing otherwise: ${diffOther}`);
    const hoodChanges = A.map((r, i) => [r, B[i]]).filter(([r, s]) => r.Neighborhood !== s.Neighborhood).map(([r, s]) => `${s.EventType}:${r.Neighborhood}->${s.Neighborhood || '(blank)'}`);
    console.log('  hood changes ' + JSON.stringify(hoodChanges));
  } else console.log('  row counts differ: not paired');
}
console.log('== 2. Transit (reads the prior cycle\'s V3 rows)');
const skipB = r => String(r.Domain).toUpperCase() === 'FAITH' || String(r.EventType) === 'texture';
for (const c of [121, 122]) {
  for (const arm of ['a', 'b']) {
    const prev = v3[arm].filter(r => Number(r.Cycle) === c - 1);
    const read = arm === 'b' ? prev.filter(r => !skipB(r)) : prev;
    const t = tally(read);
    const rows = transit[arm].filter(r => Number(r.Cycle) === c);
    const st = rows.filter(r => r.Station);
    const evStations = st.filter(r => /events in /.test(String(r.Factors))).map(r => r.Station + ': ' + (String(r.Factors).match(/events in [^;]*/) || [''])[0]);
    const riders = st.reduce((s, r) => s + (Number(r.RidershipVolume) || 0), 0);
    const evTraffic = rows.filter(r => /event traffic/.test(String(r.Notes))).length;
    console.log(`C${c} ${arm}: prev rows ${prev.length}, read ${read.length} (skipped ${prev.length - read.length}: FAITH ${prev.filter(r => String(r.Domain).toUpperCase() === 'FAITH').length}, texture-typed ${prev.filter(r => r.EventType === 'texture').length}), hood tally ${Object.values(t).reduce((s, n) => s + n, 0)} ${JSON.stringify(t)}, major ${major(read)}`);
    console.log(`   Transit_Metrics C${c}: ridership ${riders}, stations with "events in" ${evStations.length}, "event traffic" notes ${evTraffic}`);
    evStations.forEach(s => console.log('     ' + s));
  }
}
console.log('== 4. Engine_Errors');
const fires = fs.readFileSync(__dirname + '/logs/benchfires.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse);
fires.forEach(f => console.log(`${f.label}: ${f.verdict}, new EE ${(f.newEE || []).length}, bench ${f.pre.bench}->${f.post && f.post.bench}, live ${f.pre.live}->${f.post && f.post.live}, wall ${f.wallS}s`));
console.log(fails.length ? 'READ FAIL: ' + fails.join('; ') : 'READ 1 PASS');
