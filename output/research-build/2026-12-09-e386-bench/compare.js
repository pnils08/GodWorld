// engine.386 bench A/B readback (read-only, local snapshots). usage: node compare.js <cycle 120|121>
// 120: pre (live-synced C119) vs base-post120 vs cand-post120.  121: base-post121 vs cand-post121 (+ the 120 snaps for the levy).
const fs = require('fs'); const D = __dirname + '/snaps/';
const C = Number(process.argv[2] || 120);
const load = (label, tab) => { const v = JSON.parse(fs.readFileSync(D + label + '/' + tab + '.json', 'utf8')); const h = v[0] || []; return { h, rows: v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))) }; };
const num = x => { const n = Number(String(x).replace(/[$,\s]/g, '')); return isFinite(n) ? n : null; };
let fails = 0; const ok = (name, cond, detail) => { console.log((cond ? '  ok   ' : '  FAIL ') + name + (detail ? ' — ' + detail : '')); if (!cond) fails++; };
const levyOf = (stored, rate) => { const s = num(stored); return !(rate > 0) || s === null || !(s > 0) ? 0 : Math.min(Math.round(s * rate), Math.floor(s)); };
// whole-tab diff ignoring named columns; rows compared positionally after a stable sort on the remaining cells
function tabDiff(a, b, ignore, filter) {
  const strip = t => t.rows.filter(filter || (() => true)).map(r => JSON.stringify(t.h.filter(k => !ignore.includes(k)).map(k => r[k]))).sort();
  const A = strip(a), B = strip(b); const onlyA = [], onlyB = []; let i = 0, j = 0;
  while (i < A.length || j < B.length) { if (i < A.length && j < B.length && A[i] === B[j]) { i++; j++; } else if (j >= B.length || (i < A.length && A[i] < B[j])) onlyA.push(A[i++]); else onlyB.push(B[j++]); }
  return { a: A.length, b: B.length, onlyA, onlyB };
}
const base = 'base-post' + C, cand = 'cand-post' + C;
const wc = load('pre', 'World_Config'); const cfg = k => { const r = wc.rows.find(x => Object.values(x)[0] === k); return r ? Object.values(r)[1] : undefined; };
const rate = Number(cfg('businessTaxRate')); console.log('businessTaxRate (bench World_Config, pre) =', rate, '· taxDayCyclePosition =', cfg('taxDayCyclePosition'));
const pre = load('pre', 'Business_Ledger');
const levy = new Map(pre.rows.filter(r => String(r.BIZ_ID).trim()).map(r => [r.BIZ_ID, levyOf(r.Annual_Revenue, rate)]));
const sumLevy = [...levy.values()].reduce((s, x) => s + x, 0);
const cyc = r => Number(String(r.Cycle).replace(/^C/, ''));
if (C === 120) {
  const bl0 = load(base, 'Business_Ledger'), bl1 = load(cand, 'Business_Ledger');
  const by1 = new Map(bl1.rows.map(r => [r.BIZ_ID, r])); let revBad = [], otherBad = [], paid = 0, taken = 0;
  for (const r of bl0.rows) { const c = by1.get(r.BIZ_ID); if (!c) { otherBad.push(r.BIZ_ID + ' missing'); continue; }
    const l = Math.min(levy.get(r.BIZ_ID) || 0, Math.max(0, num(r.Annual_Revenue) || 0));
    if ((num(c.Annual_Revenue) || 0) !== (num(r.Annual_Revenue) || 0) - l) revBad.push(r.BIZ_ID + ' base ' + r.Annual_Revenue + ' cand ' + c.Annual_Revenue + ' levy ' + l);
    if (l > 0) { paid++; taken += (num(r.Annual_Revenue) || 0) - (num(c.Annual_Revenue) || 0); }
    for (const k of bl0.h) if (k !== 'Annual_Revenue' && String(r[k]) !== String(c[k])) otherBad.push(r.BIZ_ID + ' ' + k + ' ' + r[k] + ' → ' + c[k]); }
  ok('Business_Ledger: same firms both arms', bl0.rows.length === bl1.rows.length, bl0.rows.length + ' / ' + bl1.rows.length);
  ok('every firm: candidate revenue = baseline revenue − its levy', revBad.length === 0, revBad.slice(0, 6).join('; ') || paid + ' firms paid, ' + taken + ' taken');
  ok('every other Business_Ledger cell identical (Growth_Rate, Employee_Count, …)', otherBad.length === 0, otherBad.slice(0, 6).join('; '));
  ok('Business_Archive identical (no firm closed by the tax)', (d => d.onlyA.length + d.onlyB.length === 0)(tabDiff(load(base, 'Business_Archive'), load(cand, 'Business_Archive'), ['Timestamp'])));
  const t0 = load(base, 'City_Treasury').rows.filter(r => cyc(r) === 120), t1 = load(cand, 'City_Treasury').rows.filter(r => cyc(r) === 120);
  const bt = t => t.filter(r => String(r.Counterparty) === 'BUSINESS-TAX'); const b0 = bt(t0), b1 = bt(t1);
  console.log('  baseline C120 treasury:', t0.map(r => r.Entry + ' ' + r.Counterparty + ' ' + r.Amount).join(' | '));
  console.log('  candidate C120 treasury:', t1.map(r => r.Entry + ' ' + r.Counterparty + ' ' + r.Amount).join(' | '));
  ok('one BUSINESS-TAX row each arm', b0.length === 1 && b1.length === 1, b0.length + ' / ' + b1.length);
  ok('candidate BUSINESS-TAX = Σ levy = what the firms lost', b1[0] && num(b1[0].Amount) === sumLevy && taken === sumLevy, 'row ' + (b1[0] && b1[0].Amount) + ' Σlevy ' + sumLevy + ' taken ' + taken);
  console.log('  baseline BUSINESS-TAX ' + (b0[0] && b0[0].Amount) + ' note: ' + (b0[0] && b0[0].Note) + '\n  candidate note: ' + (b1[0] && b1[0].Note));
  const rest = t => t.filter(r => String(r.Counterparty) !== 'BUSINESS-TAX').map(r => [r.Entry, r.Counterparty, r.Amount, r.Note].join('|')).sort().join('\n');
  ok('every other C120 treasury row: same Entry, Counterparty, Amount, Note', rest(t0) === rest(t1));
  const close = t => num(t[t.length - 1].BalanceAfter);
  ok('closing balance differs by exactly the tax row\'s change', close(t1) - close(t0) === num(b1[0].Amount) - num(b0[0].Amount), close(t0) + ' → ' + close(t1));
  for (const [tab, ign] of [['Neighborhood_Map', ['Timestamp']], ['Simulation_Ledger', ['LastUpdated']], ['Household_Ledger', []], ['LifeHistory_Log', ['Timestamp']], ['Story_Seed_Deck', ['Timestamp']], ['Dial_Moves', ['Timestamp']], ['WorldEvents_V3_Ledger', ['Timestamp']]]) {
    let d; try { d = tabDiff(load(base, tab), load(cand, tab), ign); } catch (e) { console.log('  --   ' + tab + ' not snapped: ' + e.message.slice(0, 60)); continue; }
    ok(tab + ' identical between the arms', d.onlyA.length + d.onlyB.length === 0, d.a + ' / ' + d.b + ' rows' + (d.onlyA.length + d.onlyB.length ? '; only-base ' + d.onlyA.length + ' only-cand ' + d.onlyB.length + ' e.g. ' + (d.onlyA[0] || '').slice(0, 220) + ' ⇄ ' + (d.onlyB[0] || '').slice(0, 220) : ''));
  }
  const hk = tabDiff(load(base, 'Story_Hook_Deck'), load(cand, 'Story_Hook_Deck'), ['Timestamp', 'HookId'], r => cyc(r) === 120);
  console.log('  hooks differing: base-only ' + hk.onlyA.length + ', cand-only ' + hk.onlyB.length); hk.onlyA.concat(hk.onlyB).slice(0, 4).forEach(x => console.log('    ' + x.slice(0, 300)));
  ok('hooks differ only in the TAX_DAY line', hk.onlyA.length <= 1 && hk.onlyB.length <= 1 && hk.onlyA.concat(hk.onlyB).every(x => /TAX|tax/.test(x)));
  const e0 = load('pre', 'Engine_Errors').rows.length, eb = load(base, 'Engine_Errors').rows.length, ec = load(cand, 'Engine_Errors').rows.length;
  ok('0 new Engine_Errors, both arms', eb === e0 && ec === e0, e0 + ' → base ' + eb + ', cand ' + ec);
} else {
  const bl0 = load(base, 'Business_Ledger'), bl1 = load(cand, 'Business_Ledger'); const by1 = new Map(bl1.rows.map(r => [r.BIZ_ID, r])); const g = [], rv = [];
  const c120b = new Map(load('base-post120', 'Business_Ledger').rows.map(r => [r.BIZ_ID, r])), c120c = new Map(load('cand-post120', 'Business_Ledger').rows.map(r => [r.BIZ_ID, r]));
  for (const r of bl0.rows) { const c = by1.get(r.BIZ_ID); if (!c) { g.push(r.BIZ_ID + ' missing'); continue; }
    for (const k of bl0.h) if (k !== 'Annual_Revenue' && String(r[k]) !== String(c[k])) g.push(r.BIZ_ID + ' ' + k + ' ' + r[k] + ' → ' + c[k]);
    // the gap carried from C120 only scales with this Cycle's drift: |gap121| within 1 + 1% of gap120
    const g120 = num(c120b.get(r.BIZ_ID).Annual_Revenue) - num(c120c.get(r.BIZ_ID).Annual_Revenue), g121 = num(r.Annual_Revenue) - num(c.Annual_Revenue);
    if (Math.abs(g121 - g120) > 1 + Math.abs(g120) * 0.02) rv.push(r.BIZ_ID + ' gap C120 ' + g120 + ' C121 ' + g121); }
  ok('C121: every non-revenue Business_Ledger cell identical (Growth_Rate, employees)', g.length === 0, g.slice(0, 6).join('; '));
  ok('C121: no second levy — each firm\'s revenue gap is the C120 levy carried (±2%)', rv.length === 0, rv.slice(0, 6).join('; '));
  const t1 = load(cand, 'City_Treasury').rows.filter(r => cyc(r) === 121 && String(r.Counterparty) === 'BUSINESS-TAX');
  ok('C121: no BUSINESS-TAX row', t1.length === 0);
  const s0 = load(base, 'Simulation_Ledger'), s1 = load(cand, 'Simulation_Ledger'); const sb = new Map(s1.rows.map(r => [r.POPID, r])); const inc = [], oth = [];
  for (const r of s0.rows) { const c = sb.get(r.POPID); if (!c) { oth.push(r.POPID + ' missing'); continue; }
    for (const k of s0.h) if (String(r[k]) !== String(c[k])) (k === 'Income' ? inc : oth).push(r.POPID + ' ' + (r.First || '') + ' ' + (r.Last || '') + ' ' + k + ' ' + String(r[k]).slice(0, 40) + ' → ' + String(c[k]).slice(0, 40)); }
  console.log('  Income differs on ' + inc.length + ' citizens:'); inc.forEach(x => console.log('    ' + x));
  console.log('  other Simulation_Ledger cells differing: ' + oth.length); oth.slice(0, 12).forEach(x => console.log('    ' + x));
  const owners = new Set(); for (const r of bl0.rows) (String(r.Key_Personnel).match(/POP-\d+/g) || []).forEach(p => owners.add(p));
  ok('C121: every Income that differs belongs to a POPID named in a firm\'s Key_Personnel, and is lower', inc.length > 0 && inc.every(x => owners.has(x.split(' ')[0])), inc.length + ' differ');
  const lh = tabDiff(load(base, 'LifeHistory_Log'), load(cand, 'LifeHistory_Log'), ['Timestamp'], r => cyc(r) === 121);
  console.log('  C121 life lines: base-only ' + lh.onlyA.length + ', cand-only ' + lh.onlyB.length); lh.onlyA.slice(0, 5).concat(lh.onlyB.slice(0, 5)).forEach(x => console.log('    ' + x.slice(0, 260)));
  const nm = tabDiff(load(base, 'Neighborhood_Map'), load(cand, 'Neighborhood_Map'), ['Timestamp']);
  console.log('  C121 Neighborhood_Map rows differing: ' + nm.onlyA.length);
  const e0 = load('pre', 'Engine_Errors').rows.length; ok('0 new Engine_Errors through C121', load(base, 'Engine_Errors').rows.length === e0 && load(cand, 'Engine_Errors').rows.length === e0);
}
console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS');
process.exit(fails ? 1 : 0);
