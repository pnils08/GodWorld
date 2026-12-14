// engine.403 step 2 bench read (local, read-only, from the full snapshots).
// a = PROD stage 125, b = + step 2, c = b with the bench-only test rows (plants-c.json).   node read403s2.js [arms...]
const fs = require('fs');
const { load } = require('./tabdiff.js');
const T = (label, tab) => { try { return load(label, tab + '.json.gz'); } catch (e) { return null; } };
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [String(h), r[i] === undefined ? '' : r[i]]))) : null);
const O = (label, tab) => objs(T(label, tab));
const num = (v) => Number(String(v == null ? '' : v).replace(/[$,\s]/g, '')) || 0;
const say = (...a) => console.log(...a);
const ARMS = process.argv.slice(2).length ? process.argv.slice(2) : ['a', 'b', 'c'];
const CYC = [120, 121, 122, 123];
const have = (arm, N) => !!T(arm + N + '-post', 'Simulation_Ledger');
const live = (r) => !/^(deceased|traded)$/i.test(String(r.Status || 'active'));
const name = (r) => (r.First + ' ' + r.Last).trim() + ' ' + r.POPID;
const plants = fs.existsSync(__dirname + '/plants-c.json') ? JSON.parse(fs.readFileSync(__dirname + '/plants-c.json', 'utf8')) : null;

say('== 1. HousingPressure per hood after each fire (C120 C121 C122 C123); "pre" = the live C119 cell');
{
  const pre = O('a120-pre', 'Neighborhood_Map') || O('b120-pre', 'Neighborhood_Map') || [];
  const hoods = pre.map((h) => h.Neighborhood).filter(Boolean);
  const res = {}; (O('a120-pre', 'Simulation_Ledger') || O('b120-pre', 'Simulation_Ledger') || []).filter(live).forEach((r) => { res[r.Neighborhood] = (res[r.Neighborhood] || 0) + 1; });
  say('hood'.padEnd(18) + ' res  pre | ' + ARMS.map((a) => ('arm ' + a).padEnd(24)).join('| '));
  hoods.sort((x, y) => (res[y] || 0) - (res[x] || 0)).forEach((h) => {
    const cells = ARMS.map((a) => CYC.map((N) => { const m = O(a + N + '-post', 'Neighborhood_Map'); if (!m) return '  - '; const row = m.find((x) => x.Neighborhood === h); return String(row ? row.HousingPressure : '?').padStart(5); }).join(' ').padEnd(24));
    say(String(h).padEnd(18) + String(res[h] || 0).padStart(4) + String((pre.find((x) => x.Neighborhood === h) || {}).HousingPressure).padStart(5) + ' | ' + cells.join('| '));
  });
}

say('\n== 2. Who plans to leave / is considering, by name, after each fire');
for (const N of CYC) {
  const sets = {};
  for (const a of ARMS) { const L = O(a + N + '-post', 'Simulation_Ledger'); if (!L) continue;
    sets[a] = { plan: L.filter(live).filter((r) => /planning/i.test(r.MigrationIntent)), cons: L.filter(live).filter((r) => /considering/i.test(r.MigrationIntent)) }; }
  say('C' + N + ': ' + Object.keys(sets).map((a) => `arm ${a} planning ${sets[a].plan.length}, considering ${sets[a].cons.length}`).join(' | '));
  for (const a of Object.keys(sets)) {
    say('   ' + a + ' planning: ' + sets[a].plan.map((r) => `${name(r)} (${r.Neighborhood}, score ${r.DisplacementRisk})`).join('; '));
    say('   ' + a + ' considering: ' + sets[a].cons.map((r) => `${name(r)} (${r.Neighborhood}, score ${r.DisplacementRisk})`).join('; '));
  }
}

say('\n== 3. Who moved and where');
const tens = ['West Oakland', 'Fruitvale', 'Downtown', 'Uptown', 'Jack London', 'Grand Lake', 'KONO'];
for (const a of ARMS) {
  let people = 0; const hhs = new Set(), reasons = {}, into = {}, lines = [];
  for (const N of CYC) {
    const post = O(a + N + '-post', 'Simulation_Ledger'), pre = O(a + N + '-pre', 'Simulation_Ledger'); if (!post || !pre) continue;
    const was = Object.fromEntries(pre.map((r) => [r.POPID, r.Neighborhood]));
    post.filter((r) => Number(r.MigratedCycle) === N).forEach((r) => { people++; hhs.add(r.HouseholdId || r.POPID); reasons[r.MigrationReason] = (reasons[r.MigrationReason] || 0) + 1; into[r.Neighborhood] = (into[r.Neighborhood] || 0) + 1;
      lines.push(`C${N} ${name(r)} ${was[r.POPID]} -> ${r.Neighborhood} (${r.MigrationReason})`); });
  }
  const intoTens = tens.reduce((s, h) => s + (into[h] || 0), 0);
  say(`arm ${a}: ${people} people moved (${hhs.size} households), reasons ${JSON.stringify(reasons)}; into the seven hoods that read 7-10 today: ${intoTens}; destinations ${JSON.stringify(Object.fromEntries(Object.entries(into).sort((x, y) => y[1] - x[1])))}`);
  if (process.env.MOVES) lines.forEach((l) => say('   ' + l));
  else lines.filter((l) => /\((cost|displaced)\)/.test(l)).forEach((l) => say('   ' + l));
}

say('\n== 4. What the readers did, per fire (readers see last Cycle\'s cell: the change shows from C121)');
for (const N of CYC) {
  const parts = [];
  for (const a of ARMS) {
    const hooks = O(a + N + '-post', 'Story_Hook_Deck'); if (!hooks) continue;
    const mine = hooks.filter((h) => Number(h.Cycle) === N);
    const c = (re) => mine.filter((h) => re.test(String(h.HookType))).length;
    const lhl = (O(a + N + '-post', 'LifeHistory_Log') || []).filter((r) => Number(r.Cycle) === N);
    const tag = (re) => lhl.filter((r) => re.test(String(r.EventTag))).length;
    const txt = (re) => lhl.filter((r) => re.test(String(r.EventText))).length;
    let crisisEv = 0, anyHP = 0;
    for (const tab of ['WorldEvents_V3_Ledger', 'Story_Seed_Deck', 'Story_Hook_Deck', 'Texture_Trigger_Log', 'Dial_Moves']) {
      (O(a + N + '-post', tab) || []).filter((r) => Number(r.Cycle) === N).forEach((r) => { const j = JSON.stringify(r); if (/housing pressure \d/i.test(j)) crisisEv++; if (/housing pressure|rents climbing|stretching to stay/i.test(j)) anyHP++; });
    }
    parts.push(`arm ${a}: HOUSING_PRESSURE_HIGH ${c(/HOUSING_PRESSURE_HIGH/)}, NEIGHBORHOOD_BOOM ${c(/NEIGHBORHOOD_BOOM/)}, exodus/forced ${c(/EXODUS|FORCED/)}, MIGRATION_WEEK ${c(/MIGRATION_WEEK/)} | Friction ${tag(/^Friction/)}, Strain ${tag(/^Strain/)} | rent-notes lines ${txt(/compared rent notes|ran the numbers on staying put/)} | crisis evidence naming housing pressure ${crisisEv} | rows saying housing pressure / rents climbing ${anyHP}`);
  }
  say('C' + N + '\n   ' + parts.join('\n   '));
}

say('\n== 5. Dials, the carried ring, errors');
for (const a of ARMS) {
  for (const N of CYC) {
    const wc = T(a + N + '-post', 'World_Config'); if (!wc) continue;
    const d = wc.filter((r) => /^housingPressure/.test(String(r[0]))).map((r) => r[0] + '=' + r[1]).join(', ') || '(no housingPressure dials)';
    const cf = (T(a + N + '-post', 'Carry_Forward_Store') || []).filter((r) => String(r[0]) === 'PREV_COST_MOVES_JSON').map((r) => 'C' + r[1] + ' ' + r[3]).join(' | ') || '(no PREV_COST_MOVES_JSON row)';
    const ee = (O(a + N + '-post', 'Engine_Errors') || []).filter((r) => Number(r.Cycle || r.CycleId) === N);
    say(`arm ${a} C${N}: dials ${d}; ring ${cf}; Engine_Errors rows this Cycle ${ee.length}${ee.length ? ' — ' + ee.map((r) => JSON.stringify(r).slice(0, 160)).join(' || ') : ''}`);
  }
}

if (plants && ARMS.indexOf('c') >= 0) {
  say('\n== 6. Arm c: the bench-only test rows (non-canon) — dial ' + JSON.stringify(plants.dial));
  for (const p of plants.households) {
    const steps = [];
    for (const N of CYC) {
      const L = O('c' + N + '-post', 'Simulation_Ledger'), H = O('c' + N + '-post', 'Household_Ledger'), M = O('c' + N + '-post', 'Neighborhood_Map'); if (!L || !H) continue;
      const hh = H.find((h) => h.HouseholdId === p.householdId) || {}; const mem = L.filter((r) => r.HouseholdId === p.householdId);
      const inc = Math.max(num(hh.HouseholdIncome), mem.reduce((s, r) => s + num(r.Income), 0));
      const moved = mem.filter((r) => Number(r.MigratedCycle) === N);
      const hoodNow = (M.find((x) => x.Neighborhood === p.hood) || {}).HousingPressure;
      steps.push(`C${N}: rent ${hh.MonthlyRent} (${inc ? Math.round(num(hh.MonthlyRent) * 12 / inc * 100) : '?'}%), ${mem.map((r) => r.MigrationIntent || 'staying').join('/')}, lives ${hh.Neighborhood}${moved.length ? ' MOVED (' + moved[0].MigrationReason + ')' : ''}; ${p.hood} reads ${hoodNow}`);
    }
    say(`${p.householdId} ${p.hood} (${p.rentWas} -> ${p.rentPlanted}, income ${p.income})\n   ` + steps.join('\n   '));
  }
  for (const N of CYC) {
    const hooks = (O('c' + N + '-post', 'Story_Hook_Deck') || []).filter((h) => Number(h.Cycle) === N && /HOUSING_PRESSURE_HIGH/.test(String(h.HookType)));
    hooks.forEach((h) => say(`   C${N} hook: ${String(h.Description || h.HookText || '').slice(0, 140)}`));
  }
}
