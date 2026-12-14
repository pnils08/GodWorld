// engine.396 Task 2a + 2b bench read (local, read-only): a = stage 117, b = candidate at seeds, c = candidate + trial dials.
const { load } = require('./tabdiff.js');
const T = (arm, tab) => { try { return load(arm, tab + '.json.gz'); } catch (e) { return null; } };
const objs = t => t.slice(1).map(r => Object.fromEntries(t[0].map((h, i) => [h, r[i]])));
const KEYS = ['schoolQuarterCycles', 'schoolQuarterOffset', 'publicSchoolYearlyCostPerChild', 'schoolPressureWeight', 'schoolFundingWeight', 'schoolInitiativeWeight', 'schoolFundingFloor', 'schoolFullFundingPerChild', 'privateSchoolYearlyCost'];
for (const arm of ['a-post', 'b-post', 'c-post']) { const w = T(arm, 'World_Config'); if (!w) { console.log(arm, 'no snapshot'); continue; }
  console.log(arm, 'dials:', KEYS.map(k => { const r = w.find(x => x[0] === k); return k + '=' + (r ? r[1] : '—'); }).join(' ')); }
const TIME = /time|stamp|updated|lastrun/i;
const ledgerDiff = (x, y) => { const A = T(x, 'Simulation_Ledger'), B = T(y, 'Simulation_Ledger'); const h = A[0]; const bm = new Map(B.slice(1).map(r => [r[h.indexOf('POPID')], r])); const cols = {}; let rows = 0;
  for (const r of A.slice(1)) { const o = bm.get(r[h.indexOf('POPID')]); if (!o) { rows++; continue; } let d = false; h.forEach((c, i) => { if (TIME.test(c)) return; if (String(r[i]) !== String(o[i])) { cols[c] = (cols[c] || 0) + 1; d = true; } }); if (d) rows++; }
  return { rows, cols }; };
console.log('ledger a vs b:', JSON.stringify(ledgerDiff('a-post', 'b-post')));
for (const arm of ['a', 'b', 'c']) { const pre = T(arm + '-pre', 'Engine_Errors'), post = T(arm + '-post', 'Engine_Errors'); if (pre && post) { console.log('Engine_Errors', arm, pre.length - 1, '→', post.length - 1); post.slice(pre.length).forEach(r => console.log('   NEW', JSON.stringify(r).slice(0, 300))); } }
const nd = arm => Object.fromEntries(objs(T(arm, 'Neighborhood_Demographics')).map(o => [o.Neighborhood, o]));
const A = nd('a-post'), B = nd('b-post');
console.log('hood table a vs b differing hoods:', Object.keys(A).filter(h => JSON.stringify(A[h]) !== JSON.stringify(B[h])).length);
if (T('c-post', 'World_Config')) {
  console.log('ledger a vs c:', JSON.stringify(ledgerDiff('a-post', 'c-post')));
  const tr = objs(T('c-post', 'City_Treasury')).filter(o => +o.Cycle === 120); tr.forEach(o => console.log('  treasury c:', o.Entry, o.Counterparty, o.Amount, o.BalanceAfter, String(o.Note).slice(0, 140)));
  const C = nd('c-post'); console.log('hood | students | Funding a → c | SchoolQualityIndex a → c');
  Object.keys(C).sort().forEach(h => console.log('  ' + h.padEnd(22), String(C[h].Students).padStart(5), String(A[h].Funding ?? A[h].SchoolFunding).padStart(7), '→', String(C[h].Funding ?? C[h].SchoolFunding).padStart(7), ' ', A[h].SchoolQualityIndex, '→', C[h].SchoolQualityIndex));
  const hh = T('c-post', 'Household_Ledger'); const H = hh[0]; console.log('Household_Ledger c headers tail:', H.slice(-4).join(', '));
  const priv = objs(hh).filter(o => String(o.SchoolPath).toLowerCase() === 'private'); const dec = objs(hh).filter(o => +o.SchoolPathCycle === 120);
  console.log('families decided', dec.length, 'private', priv.length); priv.forEach(o => console.log('  private', o.HouseholdId, o.Neighborhood, o.Members));
  const L = objs(T('c-post', 'Simulation_Ledger')), La = new Map(objs(T('a-post', 'Simulation_Ledger')).map(o => [o.POPID, o]));
  const ids = new Set(priv.map(o => o.HouseholdId));
  L.filter(o => ids.has(o.HouseholdId)).forEach(o => { const a = La.get(o.POPID); const last = String(o.LifeHistory).split('\n').filter(x => /private school/.test(x)).pop() || ''; console.log('  ', o.POPID, o.First, o.Last, 'by', o.BirthYear, 'NW', a.NetWorth, '→', o.NetWorth, 'debt', a.DebtLevel, '→', o.DebtLevel, 'SQ', a.SchoolQuality, '→', o.SchoolQuality, last.slice(0, 120)); });
  const others = L.filter(o => !ids.has(o.HouseholdId) && /private school/.test(String(o.LifeHistory)) ).length; console.log('bill lines outside private households:', others);
}
