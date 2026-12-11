// G-EC54 read-only: each fix shape as an in-memory patch of the engine source; for every title / sector, the category and
// price before vs after, and the live Income the next fire's two re-pricing passes (D3 applyTrackedEmployerFloor_, D4
// applyUntrackedJobReference_) would write on a copy of the live ledger. Writes sim.json here; touches no sheet.
const fs = require('fs'), path = require('path');
const { engine, load } = require('./harness');
const GWE = 'phase05-citizens/generationalWealthEngine.js', RCE = 'phase05-citizens/runCareerEngine.js';
const swap = (src, a, b) => { if (src.indexOf(a) < 0) throw new Error('patch anchor missing: ' + a.slice(0, 60)); return src.replace(a, b); };
const TAIL = "return (typeof sectorCategory_ === 'function') ? sectorCategory_(t, true) : null;";
const JRP = "    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;\n    if (!field) field = roleSectorCategory_(roleText);\n    if (!field) {\n      var tags = String(skillTags || '').split('|');\n      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }\n    }";
const VARIANTS = {
  base: null,
  // F1: the tech rule reads whole words only (\b...\b on its alternatives); every other rule as is.
  F1_tech_wholeword: { [RCE]: s => swap(s, "/tech|software|cloud|\\bai\\b|analytics|platform|agent|intelligence|coworking|venture|research|data/", "/\\b(?:tech|software|cloud|ai|analytics|platform|agents?|intelligence|coworking|ventures?|research|data)\\b/") },
  // F2: role text stops at the hint table — the business-sector keywords never place a citizen's title (all readers of roleFieldOf_).
  F2_no_sector_fallback: { [GWE]: s => swap(s, TAIL, 'return null; // G-EC54 F2') },
  // F3: pay only — catalog → hint table → the citizen's SkillTags → the business-sector keywords last. roleFieldOf_ untouched.
  F3_skilltags_before_keywords: { [GWE]: s => swap(swap(s, TAIL, "return (typeof sectorCategory_ === 'function' && !arguments[1]) ? sectorCategory_(t, true) : null;"), JRP,
    "    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;\n    if (field && !roleSectorCategory_(roleText, true) && pay.byRole[String(roleText || '').trim().toLowerCase()] == null) field = null; // G-EC54 F3: a keyword-only placement waits for the tags\n    if (!field) {\n      var tags = String(skillTags || '').split('|');\n      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }\n    }\n    if (!field) field = roleSectorCategory_(roleText);") }
};
const L = load('Simulation_Ledger'), H = L[0], ix = n => H.indexOf(n), B = load('Business_Ledger'), G = load('Generic_Citizens');
const strip = t => String(t || '').replace(/^\s*(retired|former|ex-)\s*/i, '').trim();
function run(name, patch) {
  const sb = engine(null, patch);
  const ledger = L.slice(1).map(r => {
    const role = String(r[ix('RoleType')] || '').trim(), title = role || String(r[ix('EconomicProfileKey')] || '').trim();
    const retired = String(r[ix('Status')] || '').trim().toLowerCase() === 'retired';
    const priceTitle = retired ? strip(title) : title; // the catch-up prices the old title, prefix stripped, a working stage
    const stage = retired ? 'senior' : r[ix('CareerStage')];
    const tags = r[ix('SkillTags')];
    const pay = sb.jobPayTable_(), lc = priceTitle.toLowerCase();
    let cat = pay.byRole[lc] ? pay.byRole[lc].cat : (sb.roleFieldOf_(priceTitle) || sb.roleSectorCategory_(priceTitle));
    return { pop: r[0], field: sb.roleFieldOf_(title), price: sb.jobReferencePay_(priceTitle, tags, stage, r[ix('POPID')], sb.payProfileFromRow_(H, r, null)) };
  });
  const rows = L.slice(1).map(r => r.slice());
  const ctx = { ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } };
  const d3 = sb.applyTrackedEmployerFloor_(ctx), d4 = sb.applyUntrackedJobReference_(ctx);
  const moved = []; L.slice(1).forEach((r, k) => { if (Number(r[ix('Income')]) !== Number(rows[k][ix('Income')])) moved.push({ pop: r[0], from: r[ix('Income')], to: rows[k][ix('Income')] }); });
  const generic = G.slice(1).map(r => ({ occ: r[5], price: sb.jobReferencePay_(r[5], '', 'mid-career', r[0] + '|' + r[1]) }));
  const biz = B.slice(1).map(r => ({ id: r[0], strict: sb.sectorCategory_(r[2], true), loose: sb.sectorCategory_(r[2]) }));
  const settle = []; for (const o of Object.values(sb.SETTLE_ROLES_BY_FIELD)) for (const t of Object.values(o)) settle.push({ t, f: sb.roleFieldOf_(t), p: sb.jobReferencePay_(t, '', 'entry-level', t) });
  return { name, ledger, d3, d4, moved, generic, biz, settle };
}
const R = {}; for (const [n, p] of Object.entries(VARIANTS)) R[n] = run(n, p);
const base = R.base, out = {};
console.log('base D3', JSON.stringify(base.d3), 'D4', JSON.stringify(base.d4), 'moved now (should be ~0: floors already applied)', base.moved.length);
for (const n of Object.keys(VARIANTS).filter(n => n !== 'base')) {
  const v = R[n];
  const rows = [];
  v.ledger.forEach((x, k) => { const b = base.ledger[k]; if (x.price !== b.price || x.field !== b.field) { const r = L[k + 1]; rows.push({ pop: x.pop, name: r[ix('First')] + ' ' + r[ix('Last')], title: r[ix('RoleType')], status: r[ix('Status')], tier: r[ix('Tier')], emp: r[ix('EmployerBizId')], tags: r[ix('SkillTags')], income: r[ix('Income')], fieldBefore: b.field, fieldAfter: x.field, priceBefore: b.price, priceAfter: x.price }); } });
  const movedExtra = v.moved.filter(m => !base.moved.find(b => b.pop === m.pop && b.to === m.to));
  const biz = v.biz.filter((x, k) => x.strict !== base.biz[k].strict || x.loose !== base.biz[k].loose).map((x, k2) => ({ ...x, before: base.biz[v.biz.indexOf(x)] }));
  const gen = []; v.generic.forEach((x, k) => { if (x.price !== base.generic[k].price) gen.push({ occ: x.occ, before: base.generic[k].price, after: x.price }); });
  const set = []; v.settle.forEach((x, k) => { if (x.p !== base.settle[k].p || x.f !== base.settle[k].f) set.push({ t: x.t, fieldBefore: base.settle[k].f, fieldAfter: x.f, before: base.settle[k].p, after: x.p }); });
  out[n] = { ledgerChanged: rows, liveIncomeMovesNextFire: movedExtra, d3: v.d3, d4: v.d4, businessChanged: biz, genericChanged: gen, settleChanged: set };
  console.log('\n==', n, '| ledger rows whose field or price changes', rows.length, '| live Income moved by D3/D4 next fire', movedExtra.length, '| businesses', biz.length, '| generic occ', gen.length, '| settle titles', set.length);
  rows.forEach(x => console.log('  ', x.pop, x.name, '|', x.title, '|', x.status, 'T' + x.tier, x.emp, '| tags', x.tags, '| inc', x.income, '| field', x.fieldBefore, '→', x.fieldAfter, '| price', x.priceBefore, '→', x.priceAfter));
  movedExtra.forEach(m => console.log('   LIVE MOVE', JSON.stringify(m)));
  biz.forEach(b => console.log('   BIZ', JSON.stringify(b)));
  [...new Set(gen.map(g => JSON.stringify(g)))].forEach(g => console.log('   GEN', g));
  set.forEach(s => console.log('   SETTLE', JSON.stringify(s)));
}
fs.writeFileSync(path.join(__dirname, 'sim.json'), JSON.stringify(out, null, 1));
