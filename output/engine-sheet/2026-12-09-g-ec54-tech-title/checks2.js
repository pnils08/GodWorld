// G-EC54 read-only, round 2: (a) new-pricing doors under each shape (blank tags, a tag stamped from roleFieldOf_);
// (b) every distinct non-catalog ledger title whose placement differs from its employer's sector field;
// (c) the catalog-row shape (one row appended to the in-memory catalog) and what it does to the category band.
const { engine, sectorRules, trace, load } = require('./harness');
const GWE = 'phase05-citizens/generationalWealthEngine.js';
const TAIL = "return (typeof sectorCategory_ === 'function') ? sectorCategory_(t, true) : null;";
const JRP = "    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;\n    if (!field) field = roleSectorCategory_(roleText);\n    if (!field) {\n      var tags = String(skillTags || '').split('|');\n      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }\n    }";
const V = {
  base: null,
  F2: { [GWE]: s => s.replace(TAIL, 'return null;') },
  F3: { [GWE]: s => s.replace(TAIL, "return (typeof sectorCategory_ === 'function' && !arguments[1]) ? sectorCategory_(t, true) : null;").replace(JRP,
    "    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;\n    if (field && !roleSectorCategory_(roleText, true) && pay.byRole[String(roleText || '').trim().toLowerCase()] == null) field = null;\n    if (!field) {\n      var tags = String(skillTags || '').split('|');\n      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }\n    }\n    if (!field) field = roleSectorCategory_(roleText);") }
};
console.log('(a) a new "Elder Tech Liaison" at each door');
for (const [n, p] of Object.entries(V)) {
  const sb = engine(null, p);
  const fld = sb.roleFieldOf_('Elder Tech Liaison');
  const stamped = sb.setCurrentField_('The Vulnerable', fld); // role-change intake: the tag is stamped from roleFieldOf_ before the price
  console.log(' ', n, '| roleFieldOf_', fld, '| blank-tag door (mint / spouse / emergence) senior', sb.jobReferencePay_('Elder Tech Liaison', '', 'senior', 'X'),
    '| role-change intake: tags The Vulnerable → stamped', JSON.stringify(stamped), '→ price', sb.jobReferencePay_('Elder Tech Liaison', stamped, 'senior', 'X'),
    '| mint with blank tag: stamped', JSON.stringify(fld || ''), '→ price', sb.jobReferencePay_('Elder Tech Liaison', fld || '', 'mid-career', 'X'));
}
console.log('\n(b) non-catalog ledger titles: placement vs the employer sector field');
const sb = engine(), rules = sectorRules(sb), L = load('Simulation_Ledger'), H = L[0], ix = n => H.indexOf(n), B = load('Business_Ledger');
const bizField = {}, bizName = {}; B.slice(1).forEach(r => { bizField[r[0]] = sb.sectorCategory_(r[2], true); bizName[r[0]] = r[1] + ' (' + r[2] + ')'; });
const groups = {};
for (const r of L.slice(1)) {
  const title = String(r[ix('RoleType')] || '').trim(); if (!title) continue;
  const tr = trace(sb, rules, title, r[ix('SkillTags')]); if (tr.step === 'catalog') continue;
  const emp = String(r[ix('EmployerBizId')] || '').trim(); const bf = bizField[emp];
  const place = sb.skillTagField_(tr.cat) || tr.cat;
  if (!bf || !place || place === bf) continue;
  const k = title + ' | ' + tr.step + ' "' + tr.hit + '" → ' + tr.cat + ' | employer ' + emp + ' ' + bizName[emp] + ' → ' + bf;
  (groups[k] = groups[k] || []).push(r[0] + ' ' + r[ix('Status')] + ' inc ' + r[ix('Income')] + ' tags ' + r[ix('SkillTags')]);
}
Object.entries(groups).sort().forEach(([k, v]) => console.log('  ', k, '| x' + v.length, '|', v.join(' ; ')));
console.log('  groups', Object.keys(groups).length, 'rows', Object.values(groups).reduce((a, v) => a + v.length, 0));
console.log('\n(c) catalog-row shape: "Elder Tech Liaison" appended under The Vulnerable at the category band (placeholder numbers)');
const E = load('Economic_Parameters'), EH = E[0];
const before = sb.jobPayTable_().byCat['The Vulnerable'];
const row = EH.map(h => ({ Role: 'Elder Tech Liaison', Category: 'The Vulnerable', IncomeMin: before.min, IncomeMax: before.max, MedianIncome: before.med }[h] ?? ''));
const fs = require('fs'), path = require('path'), vm = require('vm');
const econ2 = E.concat([row]);
const sb2 = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ2 }) } : null }) };
vm.createContext(sb2);
for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) vm.runInContext(fs.readFileSync('/root/GodWorld/' + f, 'utf8'), sb2);
const r308 = L.find(r => r[0] === 'POP-00308');
console.log('  The Vulnerable band before', JSON.stringify(before), 'after', JSON.stringify(sb2.jobPayTable_().byCat['The Vulnerable']));
console.log('  POP-00308 price', sb.jobReferencePay_('Elder Tech Liaison', r308[ix('SkillTags')], 'senior', 'POP-00308', sb.payProfileFromRow_(H, r308, null)), '→', sb2.jobReferencePay_('Elder Tech Liaison', r308[ix('SkillTags')], 'senior', 'POP-00308', sb2.payProfileFromRow_(H, r308, null)), '| roleFieldOf_', sb2.roleFieldOf_('Elder Tech Liaison'), '| blank-tag door', sb2.jobReferencePay_('Elder Tech Liaison', '', 'senior', 'X'));
