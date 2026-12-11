// engine.389 Task 3 before/after: field + price of every ledger title (RoleType, else EconomicProfileKey), Generic_Citizens
// occupation and settlement role, and what the next fire's floors (D3/D4, payFloorHold none = the release) write — tree A
// vs tree B on the live snapshot snap389 (C119 + 12-08 edits). Read-only. usage: node dump389.js <treeA> <treeB>
const fs = require('fs'), vm = require('vm');
const [TA, TB] = process.argv.slice(2);
const L = JSON.parse(fs.readFileSync('snap389/Simulation_Ledger.json')), econ = JSON.parse(fs.readFileSync('snap389/Economic_Parameters.json')), B = JSON.parse(fs.readFileSync('snap389/Business_Ledger.json')), G = JSON.parse(fs.readFileSync('snap389/Generic_Citizens.json'));
function eng(root) { const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) }; vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) vm.runInContext(fs.readFileSync(root + '/' + f, 'utf8'), sb, { filename: f }); return sb; }
const H = L[0], ix = n => H.indexOf(n);
function run(root) {
  const sb = eng(root), working = r => !/retired|deceased|inactive/i.test(String(r[ix('Status')]));
  const led = L.slice(1).map(r => { const t = String(r[ix('RoleType')] || '').trim() || String(r[ix('EconomicProfileKey')] || '').trim();
    return { pop: r[0], title: t, field: sb.roleFieldOf_(t), price: working(r) ? sb.jobReferencePay_(t, r[ix('SkillTags')], r[ix('CareerStage')], r[0], sb.payProfileFromRow_(H, r, null)) : null }; });
  const gen = G.slice(1).map(r => ({ occ: r[5], field: sb.roleFieldOf_(String(r[5] || '')) }));
  const set = []; for (const [f, o] of Object.entries(sb.SETTLE_ROLES_BY_FIELD)) for (const t of Object.values(o)) set.push({ listed: f, t, field: sb.roleFieldOf_(t), price: sb.jobReferencePay_(t, '', 'entry-level', t) });
  const biz = B.slice(1).map(r => sb.sectorCategory_(String(r[2] || ''), true));
  const rows = L.slice(1).map(r => r.slice()), ctx = { config: { payFloorHold: 'none' }, ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } };
  const hold = sb.payFloorHold_(ctx), d3 = sb.applyTrackedEmployerFloor_(ctx, hold), d4 = sb.applyUntrackedJobReference_(ctx, hold);
  return { led, gen, set, biz, d3, d4, inc: rows.map(r => Number(r[ix('Income')]) || 0) };
}
const A = run(TA), Bv = run(TB);
const titles = {}; A.led.forEach((a, k) => { const b = Bv.led[k]; if (a.field !== b.field || a.price !== b.price) { const e = titles[a.title] = titles[a.title] || { title: a.title, from: a.field, to: b.field, people: [] }; e.people.push({ pop: a.pop, price: a.price + ' → ' + b.price }); } });
console.log('LEDGER titles whose field or price moves:', Object.keys(titles).length);
Object.values(titles).forEach(t => console.log('  ' + t.title + ' | ' + t.from + ' → ' + t.to + ' | ' + t.people.map(p => p.pop + ' ' + p.price).join('; ')));
const g = new Set(); A.gen.forEach((a, k) => { if (a.field !== Bv.gen[k].field) g.add(a.occ + ': ' + a.field + ' → ' + Bv.gen[k].field); }); console.log('GENERIC occupations moved:', g.size, [...g].join(' | '));
A.set.forEach((a, k) => { const b = Bv.set[k]; if (a.field !== b.field || a.price !== b.price) console.log('  SETTLE ' + a.t + ' (listed ' + a.listed + ') ' + a.field + ' → ' + b.field + ' | ' + a.price + ' → ' + b.price); });
console.log('SETTLE roles still off their listed field:', Bv.set.filter(s => s.field !== s.listed).map(s => s.t + '→' + s.field).join(', ') || 'none');
console.log('BUSINESS fields changed:', A.biz.filter((x, k) => x !== Bv.biz[k]).length);
console.log('FLOORS (hold none) A D3', JSON.stringify(A.d3), 'D4', JSON.stringify(A.d4), '| B D3', JSON.stringify(Bv.d3), 'D4', JSON.stringify(Bv.d4));
const mv = []; A.inc.forEach((a, k) => { if (a !== Bv.inc[k]) mv.push(L[k + 1][0] + ' ' + String(L[k + 1][ix('RoleType')]).slice(0, 34) + ' | A ' + a + ' B ' + Bv.inc[k] + ' (now ' + L[k + 1][ix('Income')] + ')'); });
console.log('next-fire Income differs A vs B:', mv.length); mv.forEach(m => console.log('  ' + m));
