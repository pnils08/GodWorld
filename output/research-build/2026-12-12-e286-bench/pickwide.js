// engine.286 N31 bench, wide plant: citizens who pass the cheap gates ahead of each aimed roll, picked once from the s-pre snapshot
// (the 10:01 live sync) so arms e and f plant the same people. Writes wide.json. Local, read-only.
const { load } = require('./tabdiff.js'); const fs = require('fs');
const SIMYEAR = Number(process.argv[2]);
const t = load('s-pre', 'Simulation_Ledger.json.gz'), h = t[0], g = (r, n) => r[h.indexOf(n)];
const hl = load('s-pre', 'Household_Ledger.json.gz'), hh = hl[0], hg = (r, n) => r[hh.indexOf(n)];
const FIRST = ['POP-00539','POP-00784','POP-00798','POP-00874','POP-00795','POP-00643','POP-00797','POP-00963','POP-00029','POP-00025','POP-00052','POP-00743'];
const byPop = {}; t.slice(1).forEach(r => byPop[g(r, 'POPID')] = r);
const ok = r => { if (FIRST.includes(g(r, 'POPID'))) return false; if (String(g(r, 'Status') || 'active').toLowerCase() !== 'active') return false;
  if (String(g(r, 'ClockMode') || '').toUpperCase() !== 'ENGINE') return false; const by = Number(g(r, 'BirthYear')) || 0; if (!by || SIMYEAR - by < 21) return false;
  try { const d = JSON.parse(g(r, 'DialState')); if (!d || !d.base) return false; if (d.maneuver && d.maneuver.p === 'retreat') return false; } catch (e) { return false; } return true; };
const age = r => SIMYEAR - Number(g(r, 'BirthYear'));
const child = t.slice(1).filter(r => ok(r) && String(g(r, 'MaritalStatus')).toLowerCase() === 'married' && g(r, 'HouseholdId') && age(r) >= 28 && age(r) <= 38 &&
  (Number(g(r, 'NumChildren')) || 0) < 2 && (String(g(r, 'LifeHistory') || '').match(/\[Birth\]/g) || []).length < 2 &&
  (() => { const sp = (String(g(r, 'SpouseId') || '').match(/POP-\d+/) || [''])[0]; if (!sp || !byPop[sp]) return true; const a = SIMYEAR - Number(g(byPop[sp], 'BirthYear')); return a >= 23 && a <= 38; })()).slice(0, 12);
const used = new Set(child.map(r => g(r, 'POPID')));
const rent = hl.slice(1).filter(r => String(hg(r, 'Status')).toLowerCase() === 'active' && String(hg(r, 'HousingType')).toLowerCase() === 'rented' && Number(hg(r, 'MonthlyRent')) > 0)
  .map(r => { let mem = []; try { mem = JSON.parse(hg(r, 'Members') || '[]'); } catch (e) {} const rows = mem.map(m => byPop[m]).filter(Boolean);
    const nw = rows.reduce((s, x) => s + (Number(String(g(x, 'NetWorth')).replace(/[$,\s]/g, '')) || 0), 0); const head = byPop[hg(r, 'HeadOfHousehold')] || rows[0];
    return { hh: hg(r, 'HouseholdId'), head, rows, nw, ratio: nw / (Number(hg(r, 'MonthlyRent')) * 12), inc: Number(hg(r, 'HouseholdIncome')) || 0, rent: Number(hg(r, 'MonthlyRent')) }; })
  .filter(x => x.head && ok(x.head) && !used.has(g(x.head, 'POPID')) && x.rows.every(m => (Number(g(m, 'DebtLevel')) || 0) <= 2)).sort((a, b) => b.ratio - a.ratio).slice(0, 24);
rent.forEach(x => used.add(g(x.head, 'POPID')));
const work = t.slice(1).filter(r => ok(r) && !used.has(g(r, 'POPID')) && /^BIZ-\d+/.test(String(g(r, 'EmployerBizId') || '')) && age(r) <= 60).filter((r, i) => i % 9 === 0).slice(0, 24);
const out = [].concat(child.map(r => [g(r, 'POPID'), 'CHILD', '', 'wide: married, age ' + age(r)]), rent.map(x => [g(x.head, 'POPID'), 'HOME', '', 'wide: renting head, NW/yr-rent ' + x.ratio.toFixed(1)]),
  work.map(r => [g(r, 'POPID'), 'WORK', '', 'wide: employed at ' + g(r, 'EmployerBizId')]));
fs.writeFileSync(__dirname + '/wide.json', JSON.stringify(out, null, 0));
console.log('child', child.length, 'home', rent.length, 'work', work.length, '| home ratios', rent.map(x => x.ratio.toFixed(1)).join(' '));
