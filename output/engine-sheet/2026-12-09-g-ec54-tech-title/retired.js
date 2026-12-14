// G-EC54 read-only: every Retired row at Income 0 (the engine.369 Task 3 catch-up prices these from the old title), the rule that
// places the old title, and the price; plus the 52 rows the base D3/D4 pass raises on the live snapshot (harness sanity).
const { engine, sectorRules, trace, load } = require('./harness');
const sb = engine(), rules = sectorRules(sb), L = load('Simulation_Ledger'), H = L[0], ix = n => H.indexOf(n);
const strip = t => String(t || '').replace(/^\s*(retired|former|ex-)\s*/i, '').trim();
for (const r of L.slice(1)) {
  if (String(r[ix('Status')]).trim().toLowerCase() !== 'retired') continue;
  const t = strip(r[ix('RoleType')]), tr = trace(sb, rules, t, r[ix('SkillTags')]);
  const price = sb.jobReferencePay_(t, r[ix('SkillTags')], 'senior', r[0], sb.payProfileFromRow_(H, r, null));
  console.log(r[0], '|', r[ix('RoleType')], '| T' + r[ix('Tier')], r[ix('ClockMode')], '| inc', r[ix('Income')], '| tags', r[ix('SkillTags')], '|', tr.via, tr.cat, 'hit=' + tr.hit, '| price', price, '→ pension@0.4', price ? Math.round(price * 0.4) : 0);
}
