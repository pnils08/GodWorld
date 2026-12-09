// G-EC54 read-only: every title that reaches jobReferencePay_ / every Business_Ledger Sector, traced to the rule that places it.
const fs = require('fs'), path = require('path');
const { engine, sectorRules, trace, load } = require('./harness');
const sb = engine(), rules = sectorRules(sb), pay = sb.jobPayTable_();
console.log('sectorCategory_ rules', rules.length, rules.map((r, k) => k + ':' + r.cat).join(' | '));
console.log('hint rules', sb.ROLE_SECTOR_HINTS_.length, '| catalog roles', Object.keys(pay.byRole).length, '| byCat', JSON.stringify(Object.fromEntries(Object.entries(pay.byCat).map(([k, v]) => [k, [v.min, v.max, v.med]]))));
const L = load('Simulation_Ledger'), H = L[0], ix = n => H.indexOf(n);
const out = { ledger: [], generic: [], business: [], settle: [] };
for (const r of L.slice(1)) {
  const role = String(r[ix('RoleType')] || '').trim(), econ = String(r[ix('EconomicProfileKey')] || '').trim();
  const title = role || econ; // D4 reads EconomicProfileKey when RoleType is blank
  const tr = trace(sb, rules, title, r[ix('SkillTags')]);
  out.ledger.push({ pop: r[ix('POPID')], name: r[ix('First')] + ' ' + r[ix('Last')], title, fromEcon: !role && !!econ, status: r[ix('Status')], tier: r[ix('Tier')], clock: r[ix('ClockMode')], econ,
    emp: r[ix('EmployerBizId')], stage: r[ix('CareerStage')], income: Number(r[ix('Income')]) || 0, tags: r[ix('SkillTags')], ...tr });
}
const G = load('Generic_Citizens'), GH = G[0];
for (const r of G.slice(1)) { const occ = String(r[GH.indexOf('Occupation')] || '').trim(); out.generic.push({ name: r[0] + ' ' + r[1], age: r[2], occ, status: r[GH.indexOf('Status')], ...trace(sb, rules, occ, '') }); }
const B = load('Business_Ledger'), BH = B[0];
for (const r of B.slice(1)) {
  const sec = String(r[BH.indexOf('Sector')] || ''); const lc = sec.toLowerCase();
  let k = rules.findIndex(x => x.re.test(lc)); let hit = k >= 0 ? lc.match(rules[k].re)[0] : null;
  out.business.push({ id: r[0], name: r[1], sector: sec, hood: r[3], emp: r[4], avg: r[5], growth: r[7], rule: k, hit, cat: sb.sectorCategory_(sec, true), catLoose: sb.sectorCategory_(sec) });
}
for (const [f, o] of Object.entries(sb.SETTLE_ROLES_BY_FIELD)) for (const t of Object.values(o)) out.settle.push({ field: f, title: t, ...trace(sb, rules, t, '') });
out.settle.push({ field: 'challenger', title: 'Community organizer', ...trace(sb, rules, 'Community organizer', '') });
fs.writeFileSync(path.join(__dirname, 'trace.json'), JSON.stringify(out, null, 1));
const tally = a => a.reduce((m, x) => (m[x.step] = (m[x.step] || 0) + 1, m), {});
console.log('ledger steps', JSON.stringify(tally(out.ledger)));
console.log('generic steps', JSON.stringify(tally(out.generic)));
console.log('settle steps', JSON.stringify(tally(out.settle)));
console.log('business rules', JSON.stringify(out.business.reduce((m, x) => (m[x.rule + ':' + (x.cat || 'null')] = (m[x.rule + ':' + (x.cat || 'null')] || 0) + 1, m), {})));
