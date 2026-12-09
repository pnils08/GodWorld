// engine.387 Task 8 (i), Acceptance 9 (local, read-only): t12-post120 vs t123-post120 LifeHistory_Log C120 rows, one for one.
const { load } = require('./tabdiff.js');
const A = 't12-post120', B = 't123-post120', N = 120;
const lh = l => { const v = load(l, 'LifeHistory_Log.json.gz'); const h = v[0]; return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))).filter(r => Number(String(r.Cycle).replace(/^C/, '')) === N); };
const a = lh(A), b = lh(B);
let fails = 0; const ok = (n, c, d) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (d ? ' — ' + d : '')); if (!c) fails++; };
ok('same C' + N + ' row count', a.length === b.length, a.length + ' / ' + b.length);
const strip = t => String(t).split(/(,|\|)/).filter(x => !/^\s*place:/.test(x)).join('').replace(/(,|\|){2,}/g, '$1').replace(/^(,|\|)|(,|\|)$/g, '');
const bad = [], tagBad = [], pidRows = [], pidBad = [];
for (let i = 0; i < Math.min(a.length, b.length); i++) {
  const x = a[i], y = b[i];
  for (const k of ['POPID', 'Name', 'EventText', 'Neighborhood', 'Cycle', 'WithPopId']) if (String(x[k]) !== String(y[k])) bad.push(i + ' ' + k + ': ' + String(x[k]).slice(0, 80) + ' ⇄ ' + String(y[k]).slice(0, 80));
  if (strip(x.EventTag) !== strip(y.EventTag)) tagBad.push(i + ': ' + String(x.EventTag).slice(0, 160) + ' ⇄ ' + String(y.EventTag).slice(0, 160));
  if (String(x.PlaceId) !== String(y.PlaceId)) { pidRows.push({ i, x, y }); if (!/evening:(nightOut|dinedOut|sawFamous)/.test(String(y.EventTag))) pidBad.push(i + ': ' + y.EventTag + ' | ' + y.EventText); }
}
ok('POPID, Name, EventText, Neighborhood, Cycle, WithPopId equal row for row', bad.length === 0, bad.slice(0, 5).join('; '));
ok('EventTag equal once place: tags are removed', tagBad.length === 0, tagBad.slice(0, 3).join('; '));
ok('PlaceId differs only on evening nightOut / dinedOut / sawFamous rows', pidBad.length === 0, pidRows.length + ' rows differ' + (pidBad.length ? '; off-kind: ' + pidBad.slice(0, 3).join('; ') : ''));
const placeTagged = b.filter(r => /place:/.test(r.EventTag) && /evening:(nightOut|dinedOut|sawFamous)/.test(r.EventTag));
console.log('  t123 evening visit/sighting rows with place: ' + placeTagged.length + '; examples:');
pidRows.slice(0, 6).forEach(p => console.log('    ' + p.y.POPID + ' ' + p.y.Name + ' | ' + p.y.EventText + ' | PlaceId ' + JSON.stringify(p.x.PlaceId) + ' → ' + JSON.stringify(p.y.PlaceId) + ' | ' + p.y.EventTag));
// the snapshot each arm wrote at C120 (Carry_Forward_Store PREV_EVENING_JSON) — Task 3's clubNight
const cf = l => { const v = load(l, 'Carry_Forward_Store.json.gz'); const h = v[0]; const r = v.slice(1).filter(r => r[h.indexOf('Key')] === 'PREV_EVENING_JSON' && Number(r[h.indexOf('Cycle')]) === N); try { return r.length ? JSON.parse(String(r[r.length - 1][h.indexOf('JSON')]).replace(/^~/, '')) : null; } catch (e) { return 'unparsed: ' + String(r[r.length - 1][h.indexOf('JSON')]).slice(0, 80); } };
const sa = cf(A), sb = cf(B);
console.log('  t12  snapshot C' + N + ': clubNight ' + JSON.stringify(sa && sa.clubNight) + ' nightClubPhase ' + JSON.stringify(sa && sa.nightClubPhase));
console.log('  t123 snapshot C' + N + ': clubNight ' + JSON.stringify(sb && sb.clubNight) + ' nightClubPhase ' + JSON.stringify(sb && sb.nightClubPhase));
ok('t123 snapshot carries clubNight (Oaks played, playoffs) and nightClubPhase', sb && sb.clubNight && sb.clubNight.Oaks && sb.clubNight.Oaks.played === true && sb.clubNight.Oaks.phase === 'playoffs' && sb.nightClubPhase === 'playoffs');
console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
