// engine.403 step 1 bench: the move-up pool per arm per Cycle (read-only, local snapshots).
// Units as processRelocations_ builds them (household = summed member income; solo row = its own income).
// lane: planning -> pressure; else unit income >= 1.5 x hood MedianIncome -> move-up (the openness dials are not replayed).
const { load } = require('/root/GodWorld/output/engine-sheet/2026-12-11-e403-s1/tabdiff.js');
const objs = (l, t) => { const x = load(l, t + '.json.gz'); return x ? x.slice(1).map((r) => Object.fromEntries(x[0].map((h, i) => [h, r[i]]))) : []; };
for (const N of [120, 121, 122, 123]) {
  const line = {};
  for (const arm of ['a', 'b']) {
    const pre = objs(arm + N + '-pre', 'Simulation_Ledger'), post = objs(arm + N + '-post', 'Simulation_Ledger');
    const postBy = Object.fromEntries(post.map((r) => [r.POPID, r]));
    const hoodInc = Object.fromEntries(objs(arm + N + '-post', 'Neighborhood_Map').map((h) => [h.Neighborhood, Number(h.MedianIncome) || 0]));
    const HH = Object.fromEntries(objs(arm + N + '-pre', 'Household_Ledger').map((h) => [String(h.HouseholdId), String(h.HousingType || '').toLowerCase()]));
    const units = {}; const order = [];
    for (const r of pre) {
      if (/^(deceased|traded)$/i.test(String(r.Status || 'active'))) continue;
      if (!hoodInc[r.Neighborhood]) continue;
      const p = postBy[r.POPID] || r;
      const movedNow = Number(p.MigratedCycle) === N;
      // this Cycle's flag: post intent for a stayer; for a mover the pressure lane resets intent, so read the score (>= 8) too
      const planning = String(p.MigrationIntent).toLowerCase() === 'planning-to-leave' || (Number(p.DisplacementRisk) || 0) >= 8;
      const key = r.HouseholdId ? String(r.HouseholdId) : 'POP:' + r.POPID;
      let u = units[key]; if (!u) { u = units[key] = { key, hood: r.Neighborhood, income: 0, planning: false, moved: false, n: 0, split: false }; order.push(u); }
      if (u.hood !== r.Neighborhood) { u.split = true; continue; }
      u.income += Number(r.Income) || 0; u.planning = u.planning || planning; u.moved = u.moved || movedNow; u.n++;
    }
    const housing = (u) => (u.key.startsWith('POP:') ? 'solo' : (HH[u.key] || 'no household row'));
    const live = order.filter((u) => !u.split && u.income > 0);
    const earns = (u) => u.income >= 1.5 * hoodInc[u.hood];
    const movable = (u) => { const h = housing(u); return h === 'solo' || h === 'rented' || h === 'owned'; };
    const pool = live.filter((u) => !u.planning && earns(u) && movable(u));
    const flaggedEarners = live.filter((u) => u.planning && earns(u));
    const fe = {}; flaggedEarners.forEach((u) => { const h = housing(u); fe[h] = (fe[h] || 0) + 1; });
    const moved = live.filter((u) => u.moved);
    line[arm] = `units ${live.length} | planning units ${live.filter((u) => u.planning).length} | move-up pool ${pool.length} | flagged units that earn past the bar ${flaggedEarners.length} ${JSON.stringify(fe)} | households moved ${moved.length}: from the pool ${moved.filter((u) => !u.planning).length}, flagged ${moved.filter((u) => u.planning).length}`;
  }
  console.log(`C${N}\n  a: ${line.a}\n  b: ${line.b}`);
}
// The Hayes pair and Marisol Rivera in arm b
for (const pop of ['POP-00772', 'POP-00787', 'POP-01062']) {
  for (const l of ['b120-pre', 'b120-post', 'b121-post']) {
    const r = objs(l, 'Simulation_Ledger').find((x) => x.POPID === pop); if (!r) continue;
    const h = objs(l, 'Household_Ledger').find((x) => String(x.HouseholdId) === String(r.HouseholdId)) || {};
    const members = objs(l, 'Simulation_Ledger').filter((x) => x.HouseholdId && String(x.HouseholdId) === String(r.HouseholdId));
    const inc = members.reduce((s, m) => s + (Number(m.Income) || 0), 0);
    console.log(`${pop} ${r.First} ${r.Last} @${l}: income ${r.Income} | household ${r.HouseholdId} members ${members.length} income sum ${inc} | rent ${h.MonthlyRent} (${inc ? Math.round(h.MonthlyRent * 12 / inc * 100) : '-'}% ) savings ${h.Savings !== undefined ? h.Savings : h.HouseholdSavings} | risk ${r.DisplacementRisk} intent ${r.MigrationIntent}`);
  }
}
