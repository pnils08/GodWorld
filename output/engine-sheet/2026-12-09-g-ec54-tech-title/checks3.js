// G-EC54 read-only, round 3: (a) both directions of the next-fire Income diff (variant vs engine as is) for F2 and F3;
// (b) side observation: D3's in-sector test compares roleFieldOf_'s catalog LABEL (Trades / The Vulnerable / 2041-Specific) to the
// business FIELD without the alias, so count tracked rows where the label differs but its field matches.
const { engine, load } = require('./harness');
const GWE = 'phase05-citizens/generationalWealthEngine.js';
const TAIL = "return (typeof sectorCategory_ === 'function') ? sectorCategory_(t, true) : null;";
const JRP = "    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;\n    if (!field) field = roleSectorCategory_(roleText);\n    if (!field) {\n      var tags = String(skillTags || '').split('|');\n      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }\n    }";
const V = { base: null, F2: { [GWE]: s => s.replace(TAIL, 'return null;') },
  F3: { [GWE]: s => s.replace(TAIL, "return (typeof sectorCategory_ === 'function' && !arguments[1]) ? sectorCategory_(t, true) : null;").replace(JRP,
    "    var field = (typeof roleFieldOf_ === 'function') ? roleFieldOf_(roleText) : null;\n    if (field && !roleSectorCategory_(roleText, true) && pay.byRole[String(roleText || '').trim().toLowerCase()] == null) field = null;\n    if (!field) {\n      var tags = String(skillTags || '').split('|');\n      for (var t = 0; t < tags.length && !field; t++) { var tg = tags[t].trim(); if (tg && pay.byCat[tg]) field = tg; }\n    }\n    if (!field) field = roleSectorCategory_(roleText);") } };
const L = load('Simulation_Ledger'), H = L[0], ix = n => H.indexOf(n), B = load('Business_Ledger');
const after = {};
for (const [n, p] of Object.entries(V)) {
  const sb = engine(null, p), rows = L.slice(1).map(r => r.slice());
  const ctx = { ledger: { headers: H, rows }, ss: { getSheetByName: x => x === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } };
  sb.applyTrackedEmployerFloor_(ctx); sb.applyUntrackedJobReference_(ctx);
  after[n] = rows.map(r => Number(r[ix('Income')]));
}
for (const n of ['F2', 'F3']) {
  const d = []; after[n].forEach((v, k) => { if (v !== after.base[k]) d.push(L[k + 1][0] + ' ' + L[k + 1][ix('RoleType')] + ': base ' + after.base[k] + ' / ' + n + ' ' + v + ' (now ' + L[k + 1][ix('Income')] + ')'); });
  console.log(n, 'rows whose next-fire Income differs from the engine as is:', d.length); d.forEach(x => console.log('   ', x));
}
const sb = engine(); const bf = {}; B.slice(1).forEach(r => { if (!/sports|stadium|franchise|athletic/i.test(r[2]) && Number(r[5]) > 0) bf[r[0]] = sb.sectorCategory_(r[2], true); });
const c = {}; for (const r of L.slice(1)) { const e = String(r[ix('EmployerBizId')] || '').trim(); if (!bf[e]) continue; const jf = sb.roleFieldOf_(r[ix('RoleType')]); if (jf && jf !== bf[e] && sb.skillTagField_(jf) === bf[e]) c[jf] = (c[jf] || 0) + 1; }
console.log('(b) tracked rows read out-of-sector only because the label is not aliased:', JSON.stringify(c));
