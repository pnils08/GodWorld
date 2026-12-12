// engine.403 step 1 bench read (read-only, local snapshots): who plans, who moves, a vs b, C120-C123.
const { load } = require('/root/GodWorld/output/engine-sheet/2026-12-12-e403-entry/tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [h, r[i]]))) : []);
const led = (l) => objs(T(l, 'Simulation_Ledger'));
const hh = (l) => Object.fromEntries(objs(T(l, 'Household_Ledger')).map((h) => [String(h.HouseholdId), h]));
const name = (r) => `${r.First} ${r.Last}`;
const isPlan = (r) => String(r.MigrationIntent).toLowerCase() === 'planning-to-leave';
const isCons = (r) => /consider/i.test(String(r.MigrationIntent));
const tot = { a: { moves: 0, units: new Set(), cost: 0, pop: {} }, b: { moves: 0, units: new Set(), cost: 0, pop: {} } };
for (const N of [120, 121, 122, 123]) {
  const A = led('a' + N + '-post'), B = led('b' + N + '-post');
  const Ah = hh('a' + N + '-post'), Bh = hh('b' + N + '-post');
  const Aby = Object.fromEntries(A.map((r) => [r.POPID, r])), Bby = Object.fromEntries(B.map((r) => [r.POPID, r]));
  const Apre = Object.fromEntries(led('a' + N + '-pre').map((r) => [r.POPID, r]));
  const ht = (H, r) => (H[String(r.HouseholdId)] ? String(H[String(r.HouseholdId)].HousingType || '').toLowerCase() : 'no household row');
  const pa = A.filter(isPlan), pb = B.filter(isPlan);
  const cnt = (rows, f) => { const c = {}; rows.forEach((r) => { const k = f(r); c[k] = (c[k] || 0) + 1; }); return c; };
  console.log(`\n== C${N}`);
  console.log(` a planning ${pa.length} by housing ${JSON.stringify(cnt(pa, (r) => ht(Ah, r)))}; considering ${A.filter(isCons).length}`);
  console.log(` b planning ${pb.length}; considering ${B.filter(isCons).length}`);
  pb.forEach((r) => console.log(`    b planner: ${r.POPID} ${name(r)} | ${r.Neighborhood} | risk ${r.DisplacementRisk} | income ${r.Income} | ${ht(Bh, r)} rent ${Bh[String(r.HouseholdId)] ? Bh[String(r.HouseholdId)].MonthlyRent : '-'}`));
  for (const [arm, L, other, otherPre] of [['a', A, Bby, null], ['b', B, Aby, Apre]]) {
    const mv = L.filter((r) => Number(r.MigratedCycle) === N);
    tot[arm].moves += mv.length; mv.forEach((r) => { tot[arm].units.add(N + ':' + (r.HouseholdId || r.POPID)); tot[arm].pop[r.POPID] = (tot[arm].pop[r.POPID] || 0) + 1; if (r.MigrationReason !== 'opportunity') tot[arm].cost++; });
    const units = new Set(mv.map((r) => r.HouseholdId || r.POPID));
    console.log(` ${arm} moved ${mv.length} people in ${units.size} households, reasons ${JSON.stringify(cnt(mv, (r) => r.MigrationReason))}`);
    if (arm === 'b') {
      // what the same person was in arm a before this Cycle's fire: intent + housing
      const was = cnt(mv, (r) => { const p = otherPre[r.POPID]; if (!p) return 'not in a'; return (isPlan(p) ? 'a:planning' : isCons(p) ? 'a:considering' : 'a:none') + '/' + ht(Ah, p); });
      console.log(`    b's movers, as they stood in arm a before this fire: ${JSON.stringify(was)}`);
      console.log(`    b's movers also moved in arm a this Cycle: ${mv.filter((r) => Number((Aby[r.POPID] || {}).MigratedCycle) === N).length}`);
    }
    if (arm === 'a') mv.filter((r) => r.MigrationReason !== 'opportunity').forEach((r) => { const o = other[r.POPID] || {}; console.log(`    a cost move: ${r.POPID} ${name(r)} -> ${r.Neighborhood}; in b: ${o.Neighborhood}, intent '${o.MigrationIntent}', risk ${o.DisplacementRisk}, income ${o.Income}`); });
  }
}
for (const arm of ['a', 'b']) {
  const twice = Object.entries(tot[arm].pop).filter(([, n]) => n > 1).map(([p, n]) => p + 'x' + n);
  console.log(`\nTOTAL ${arm}: ${tot[arm].moves} person-moves, ${tot[arm].units.size} household-moves, not-opportunity ${tot[arm].cost}, people who moved more than once: ${twice.length} ${twice.join(' ')}`);
}
