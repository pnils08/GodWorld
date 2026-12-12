const { load } = require('./tabdiff.js');
const T = (l, t) => { try { return load(l, t + '.json.gz'); } catch (e) { return null; } };
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [h, r[i]]))) : []);
for (const arm of ['a', 'b']) for (const N of [120, 121, 122, 123]) {
  const pre = objs(T(arm + N + '-pre', 'Simulation_Ledger')), post = Object.fromEntries(objs(T(arm + N + '-post', 'Simulation_Ledger')).map((r) => [r.POPID, r]));
  const hh = Object.fromEntries(objs(T(arm + N + '-pre', 'Household_Ledger')).map((h) => [String(h.HouseholdId), h]));
  const pl = pre.filter((r) => String(r.MigrationIntent).toLowerCase() === 'planning-to-leave');
  console.log(`${arm}${N} planning before the fire: ${pl.length}` + pl.map((r) => { const p = post[r.POPID] || {}, h = hh[String(r.HouseholdId)] || {}; return `\n   ${r.POPID} ${r.First} ${r.Last} | ${r.Neighborhood} | income ${r.Income} | hh rent ${h.MonthlyRent} hhIncome ${h.HouseholdIncome} ${h.HousingType} | after: ${p.Neighborhood} intent '${p.MigrationIntent}' moved ${Number(p.MigratedCycle) === N}`; }).join(''));
}
