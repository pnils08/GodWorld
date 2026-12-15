// engine.408 bench read (local, read-only). PASS rule (written before the fire), C121 from live C120:
//  a (PROD 149): the purchase log line carries no 'carried on savings'.
//  b (candidate): the log line names N ≥ 1 households carried on savings (the Ramones' two rows qualify: savings 10.2M / 34.0B
//    against a Lake Merritt price of ~1.23M, income short of the carry); log wording after the agy fold: 'reached the roll on savings'.
//  Every household that turned owned at C121 only in b holds members' NetWorth (b's pre snapshot) ≥ its price (HousingCost).
//  Every C121 purchase in either arm: HousingType owned, HousingCost > 0, MonthlyRent = the mortgage (> 0).
//  Engine_Errors equal across arms.
const { load } = require('./tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const obj = (v) => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim();
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const logLine = l => { let out = null; T(l, 'Engine_Run_Log').forEach(r => { const j = r.join(' ').replace(/\\"/g, '"'); const m = /trackHomeOwnership_ engine\.65 T2: (\d+) purchases(; engine\.408: (\d+) reached the roll on savings)?/.exec(j); if (m) out = { purchases: +m[1], carried: m[3] ? +m[3] : 0, raw: m[0] }; }); return out; };
const bought = (pre, post) => { const P = Object.fromEntries(obj(T(pre, 'Household_Ledger')).map(h => [s(h.HouseholdId), h])); return obj(T(post, 'Household_Ledger')).filter(h => s(h.HousingType).toLowerCase() === 'owned' && P[s(h.HouseholdId)] && s(P[s(h.HouseholdId)].HousingType).toLowerCase() !== 'owned'); };
const LA = logLine('a-post') || { purchases: 0, carried: 0, raw: '(no line: no purchase)' }, LB = logLine('b-post');
console.log('a log: ' + (LA && LA.raw)); console.log('b log: ' + (LB && LB.raw));
chk('a: no savings carry', LA && LA.carried === 0);
chk('b: households that reached the roll on savings ≥ 1', LB && LB.carried >= 1, LB && LB.carried);
const BA = bought('a-pre', 'a-post'), BB = bought('b-pre', 'b-post');
const idsA = new Set(BA.map(h => s(h.HouseholdId)));
console.log('bought a: ' + BA.map(h => h.HouseholdId + ' ' + h.Neighborhood).join(', ') + ' | bought b: ' + BB.map(h => h.HouseholdId + ' ' + h.Neighborhood).join(', '));
const nwPre = Object.fromEntries(obj(T('b-pre', 'Simulation_Ledger')).map(r => [s(r.POPID), Number(String(r.NetWorth).replace(/[$,\s]/g, '')) || 0]));
const onlyB = BB.filter(h => !idsA.has(s(h.HouseholdId)));
const bad = onlyB.filter(h => { const sav = JSON.parse(h.Members || '[]').reduce((a, p) => a + (nwPre[p] || 0), 0); return sav < Number(h.HousingCost); });
chk('b-only purchases: each held savings ≥ its price', bad.length === 0, onlyB.length + ' b-only' + (bad.length ? '; short: ' + bad.map(h => h.HouseholdId).join(',') : ''));
const shape = BA.concat(BB).filter(h => !(Number(h.HousingCost) > 0 && Number(h.MonthlyRent) > 0));
chk('every purchase: price and mortgage set', shape.length === 0, shape.map(h => h.HouseholdId).join(','));
['HH-0120-F008', 'HH-0120-F009'].forEach(id => { const h = obj(T('b-post', 'Household_Ledger')).find(x => s(x.HouseholdId) === id); console.log('b ' + id + ': ' + (h ? [h.HousingType, h.MonthlyRent, h.HousingCost, h.HouseholdIncome, h.HouseholdSavings].join(' | ') : 'absent')); });
const ee = l => T(l, 'Engine_Errors').length - 1;
chk('Engine_Errors equal across arms', ee('a-post') === ee('b-post'), ee('a-post') + '/' + ee('b-post'));
const fs = require('fs'), path = require('path');
for (const arm of ['a', 'b']) { const f = path.join(__dirname, 'logs', 'fire-' + arm + '.out'); console.log('ghost-skipped in fire-' + arm + ': ' + (fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(/ghost-skipped/g) || []).length : 'n/a')); }
console.log(fail ? 'READ FAIL (' + fail + ')' : 'READ PASS');
process.exit(fail ? 1 : 0);
