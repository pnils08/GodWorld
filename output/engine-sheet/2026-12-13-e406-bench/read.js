// engine.406 bench read (local, read-only, from the two post snapshots). PASS rule (written before the fire), C121 from live C120:
//  a (PROD base): the four Ramones stay in four rows (HH-0120-F008..F011).
//  b (candidate): Amber POP-01264 in HH-0120-F008 with Brazen, Bethany POP-01263 in HH-0120-F009 with Terrance; F008 / F009
//    Members = the couple, type couple, HouseholdIncome = the two Incomes (no 48,000), savings = the NetWorth sum; F010 / F011
//    dissolved with Members []; no HOUSEHOLD_DISSOLVED / RENT_BURDEN_CRISIS hook naming Lake Merritt's Ramone rows at C121;
//    no rent Friction line on the four at C121. Both arms: the Hayes pair (POP-00772 / -00787) ends in one row (the name pass).
//  Engine_Errors equal across arms.
const { load } = require('./tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const obj = (v) => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim();
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const R4 = ['POP-01261', 'POP-01262', 'POP-01263', 'POP-01264'];
const view = arm => {
  const sl = Object.fromEntries(obj(T(arm + '-post', 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
  const hh = Object.fromEntries(obj(T(arm + '-post', 'Household_Ledger')).map(r => [s(r.HouseholdId), r]));
  const lh = obj(T(arm + '-post', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === 121);
  const hooks = obj(T(arm + '-post', 'Story_Hook_Deck')).filter(r => Number(r.Cycle) === 121);
  return { sl, hh, lh, hooks, ee: T(arm + '-post', 'Engine_Errors').length - 1 };
};
const A = view('a'), B = view('b');
const hid = (V, p) => s(V.sl[p] && V.sl[p].HouseholdId);
console.log('a: ' + R4.map(p => p + ' ' + hid(A, p)).join(', '));
console.log('b: ' + R4.map(p => p + ' ' + hid(B, p)).join(', '));
['F008', 'F009', 'F010', 'F011'].forEach(f => { const r = B.hh['HH-0120-' + f]; console.log('b HH-0120-' + f + ': ' + (r ? [r.HouseholdType, r.Members, r.HouseholdIncome, r.HouseholdSavings, r.Status, r.DissolvedCycle].join(' | ') : 'absent')); });
chk('a: four rows', new Set(R4.map(p => hid(A, p))).size === 4);
chk('b: Amber with Brazen in F008', hid(B, 'POP-01264') === 'HH-0120-F008' && hid(B, 'POP-01261') === 'HH-0120-F008');
chk('b: Bethany with Terrance in F009', hid(B, 'POP-01263') === 'HH-0120-F009' && hid(B, 'POP-01262') === 'HH-0120-F009');
const f8 = B.hh['HH-0120-F008'], f9 = B.hh['HH-0120-F009'];
// the income pass runs early in Phase 5 and reads NetWorth as the Cycle found it; later phases grow NetWorth (fixed after
// the first read, which compared end-of-Cycle values: 7,000,353 → 7,000,715 by the close) — compare with b's pre snapshot
const preSl = Object.fromEntries(obj(T('b-pre', 'Simulation_Ledger')).map(r => [s(r.POPID), r]));
const inc = p => Number(preSl[p].Income) || 0, nw = p => Number(preSl[p].NetWorth) || 0;
chk('b: F008 couple, members, income both, savings sum', f8 && f8.HouseholdType === 'couple' && JSON.parse(f8.Members).sort().join() === 'POP-01261,POP-01264' && Number(f8.HouseholdIncome) === inc('POP-01261') + inc('POP-01264') && Number(f8.HouseholdSavings) === nw('POP-01261') + nw('POP-01264'), f8 && [f8.HouseholdIncome, f8.HouseholdSavings].join('/'));
chk('b: F009 couple, members, income both, savings sum', f9 && f9.HouseholdType === 'couple' && JSON.parse(f9.Members).sort().join() === 'POP-01262,POP-01263' && Number(f9.HouseholdIncome) === inc('POP-01262') + inc('POP-01263') && Number(f9.HouseholdSavings) === nw('POP-01262') + nw('POP-01263'), f9 && [f9.HouseholdIncome, f9.HouseholdSavings].join('/'));
['F010', 'F011'].forEach(f => { const r = B.hh['HH-0120-' + f]; chk('b: HH-0120-' + f + ' dissolved, empty', r && s(r.Status) === 'dissolved' && s(r.Members) === '[]'); });
const badHook = B.hooks.filter(h => /DISSOLVED|RENT_BURDEN/.test(s(h.HookType)) && s(h.Neighborhood) === 'Lake Merritt');
chk('b: no dissolution / rent-burden hook in Lake Merritt at C121', badHook.length === 0, badHook.map(h => h.HookType + ' ' + h.HookText).join(' | '));
const rentB = B.lh.filter(r => R4.indexOf(s(r.POPID)) >= 0 && /Friction|Strain/.test(s(r.EventTag)) && /rent|lease/i.test(s(r.EventText)));
chk('b: no rent line on the four at C121', rentB.length === 0, rentB.map(r => r.POPID + ' ' + r.EventText).join(' | '));
chk('both arms: the Hayes pair in one row', hid(A, 'POP-00772') === hid(A, 'POP-00787') && hid(B, 'POP-00772') === hid(B, 'POP-00787'), hid(A, 'POP-00772') + '/' + hid(A, 'POP-00787') + ' ; ' + hid(B, 'POP-00772') + '/' + hid(B, 'POP-00787'));
chk('Engine_Errors equal across arms', A.ee === B.ee, A.ee + '/' + B.ee);
const fs = require('fs'), path = require('path');
for (const arm of ['a', 'b']) { const f = path.join(__dirname, 'logs', 'fire-' + arm + '.out'); console.log('ghost-skipped in fire-' + arm + ': ' + (fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(/ghost-skipped/g) || []).length : 'n/a')); }
console.log(fail ? 'READ FAIL (' + fail + ')' : 'READ PASS');
process.exit(fail ? 1 : 0);
