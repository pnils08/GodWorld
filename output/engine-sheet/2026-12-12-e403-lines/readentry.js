// engine.403 entry-only bench read (read-only, local snapshots): who moves, a (PROD stage 128) vs b (+ entry-only), C120-C123.
const { load } = require('./tabdiff.js');
const T = (l, t) => { try { return load(l, t + '.json.gz'); } catch (e) { return null; } };
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [h, r[i]]))) : []);
const ARMS = (process.argv[2] || 'a,b').split(','), CYCS = (process.argv[3] || '120,121,122,123').split(',').map(Number);
const tot = {};
for (const N of CYCS) for (const arm of ARMS) {
  const pre = objs(T(arm + N + '-pre', 'Simulation_Ledger')), post = objs(T(arm + N + '-post', 'Simulation_Ledger'));
  if (!post.length) { console.log(`C${N} ${arm}: no snapshot`); continue; }
  const hood = Object.fromEntries(objs(T(arm + N + '-pre', 'Neighborhood_Map')).map((h) => [h.Neighborhood, h]));
  const P = Object.fromEntries(pre.map((r) => [r.POPID, r]));
  const mv = post.filter((r) => Number(r.MigratedCycle) === N && P[r.POPID] && P[r.POPID].Neighborhood !== r.Neighborhood);
  const units = {};
  mv.forEach((r) => { const k = r.HouseholdId || r.POPID; (units[k] = units[k] || []).push(r); });
  const t = (tot[arm] = tot[arm] || { hh: 0, ppl: 0, up: 0, down: 0, from10: 0, reasons: {}, lines: [] });
  const rows = Object.values(units).map((m) => {
    const r = m[0], from = P[r.POPID].Neighborhood, to = r.Neighborhood;
    const fi = Number((hood[from] || {}).MedianIncome), ti = Number((hood[to] || {}).MedianIncome);
    const dir = ti > fi ? 'up' : 'down', fp = Number((hood[from] || {}).HousingPressure), tp = Number((hood[to] || {}).HousingPressure);
    t.hh++; t.ppl += m.length; t[dir]++; if (fp >= 10) t.from10++; t.reasons[r.MigrationReason] = (t.reasons[r.MigrationReason] || 0) + 1;
    return { key: r.POPID, s: `${r.First} ${r.Last}${m.length > 1 ? ' +' + (m.length - 1) : ''}: ${from} (${fp}) -> ${to} (${tp}) ${dir} [${r.MigrationReason}]` };
  });
  t.lines.push(...rows.map((x) => N + '|' + x.key));
  console.log(`\nC${N} arm ${arm}: ${rows.length} households, ${mv.length} people`);
  rows.forEach((x) => console.log('   ' + x.s));
  const lh = objs(T(arm + N + '-post', 'LifeHistory_Log')).filter((r) => String(r.Cycle) === String(N));
  console.log(`   life lines this Cycle ${lh.length}; Relocation lines ${lh.filter((r) => /^Relocation-/.test(String(r.EventTag))).length}; rent lines ${lh.filter((r) => /compared rent notes|ran the numbers on staying put/.test(JSON.stringify(r))).length}`);
  const hk = objs(T(arm + N + '-post', 'Story_Hook_Deck')).filter((r) => String(r.Cycle) === String(N) && /HOUSING_/.test(String(r.HookType)));
  hk.slice(0, 2).forEach((h) => console.log('   hook: ' + h.HookType + ' | ' + h.HookText));
  console.log(`   Engine_Errors rows ${(T(arm + N + '-post', 'Engine_Errors') || []).length}`);
}
for (const arm of ARMS) if (tot[arm]) { const t = tot[arm]; console.log(`\nTOTAL ${arm}: ${t.hh} household moves, ${t.ppl} people, up ${t.up}, down ${t.down}, left a hood at 10: ${t.from10}, reasons ${JSON.stringify(t.reasons)}`); }
if (tot.a && tot.b) { const A = new Set(tot.a.lines), B = new Set(tot.b.lines); console.log(`same household same Cycle in both arms: ${[...B].filter((x) => A.has(x)).length}; only in a: ${[...A].filter((x) => !B.has(x)).length}; only in b: ${[...B].filter((x) => !A.has(x)).length}`); }
