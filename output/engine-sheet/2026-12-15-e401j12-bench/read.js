// engine.401 J12 bench read (engine-sheet 2026-12-15). Local, read-only, from the snapshots snap.js kept. PASS rule, written
// before the fire. a = PROD stage 159, b = + bondEngine.js at the J12 commit; both from a fresh live sync, the four feud keys
// planted (end chance 1, every ending a cut-off), one C121 fire each.
//  1. both fires PASS, no new Engine_Errors (logs/benchfires.jsonl).
//  2. both: the four keys at the plant values, once each.
//  3. both: at least one feud cut off at C121 (Relationship_Bonds status severed with '[Bond severed C121]'), the same bonds in a and b.
//  4. a: every C121 LifeHistory_Log 'cut ties with … for good' row is tagged Bond; b: the same rows (POPID + text) tagged TrustGuarded,
//     none tagged Bond; two rows per severed bond; no truce / same-side rows (shares 0).
//  5. the ledger cells of those citizens carry '[Bond] cut ties' in a and '[TrustGuarded] cut ties' in b.
//  Reported, not ruled: the tab diff a vs b (expected: LifeHistory_Log and Simulation_Ledger only, plus time stamps).
const fs = require('fs');
const { load } = require('./tabdiff.js');
const obj = d => { const h = d[0].map(String); return d.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const T = (l, t) => obj(load(l, t + '.json.gz'));
const s = x => String(x == null ? '' : x).trim();
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const PLANT = { bondFeudEndChance: 1, bondFeudSeverShare: 1, bondFeudTruceShare: 0, bondFeudAllyShare: 0 };
const fires = fs.readFileSync(__dirname + '/logs/benchfires.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
function arm(a) {
  const cfg = load(a + '-post', 'World_Config.json.gz'), keys = {};
  Object.keys(PLANT).forEach(k => { const m = cfg.filter(r => s(r[0]) === k); keys[k] = m.length === 1 ? Number(m[0][1]) : 'x' + m.length; });
  const sev = T(a + '-post', 'Relationship_Bonds').filter(r => s(r.Status) === 'severed' && /\[Bond severed C121\]/.test(s(r.Notes))).map(r => s(r.BondId) + ':' + s(r.CitizenA) + '|' + s(r.CitizenB)).sort();
  const lh = T(a + '-post', 'LifeHistory_Log').filter(r => Number(r.Cycle) === 121);
  const cut = lh.filter(r => /^cut ties with .* for good$/.test(s(r.EventText))).map(r => ({ pop: s(r.POPID), text: s(r.EventText), tag: s(r.EventTag).split('|')[0], with: s(r.WithPopId) }));
  const other = lh.filter(r => /^called a truce with|^ended up on the same side as/.test(s(r.EventText))).length;
  const led = T(a + '-post', 'Simulation_Ledger'), byPop = Object.fromEntries(led.map(r => [s(r.POPID), s(r.LifeHistory)]));
  const cells = cut.map(c => (byPop[c.pop] || '').includes('[' + c.tag + '] ' + c.text));
  const f = fires.filter(x => x.label === 'e401j12-' + a).pop() || {};
  return { keys, sev, cut, other, cells, fire: [f.verdict, (f.newEE || []).length] };
}
const A = arm('a'), B = arm('b');
['a', 'b'].forEach((n, i) => { const R = [A, B][i]; console.log(n, JSON.stringify({ keys: R.keys, severed: R.sev.length, cutRows: R.cut.length, tags: [...new Set(R.cut.map(c => c.tag))], other: R.other, fire: R.fire })); });
chk('1 fires PASS, no new Engine_Errors', A.fire[0] === 'PASS' && B.fire[0] === 'PASS' && !A.fire[1] && !B.fire[1], JSON.stringify([A.fire, B.fire]));
chk('2 the four keys at the plant values, once each', ['keys'].every(() => Object.keys(PLANT).every(k => A.keys[k] === PLANT[k] && B.keys[k] === PLANT[k])), JSON.stringify([A.keys, B.keys]));
chk('3 at least one feud cut off, the same bonds in a and b', A.sev.length > 0 && JSON.stringify(A.sev) === JSON.stringify(B.sev), A.sev.length + ' / ' + B.sev.length);
const key = c => c.pop + '|' + c.text;
chk('4a a: every cut-off row tagged Bond', A.cut.length > 0 && A.cut.every(c => c.tag === 'Bond'), A.cut.map(c => c.tag).join(','));
chk('4b b: the same rows (POPID + text), every one TrustGuarded, none Bond', JSON.stringify(A.cut.map(key).sort()) === JSON.stringify(B.cut.map(key).sort()) && B.cut.every(c => c.tag === 'TrustGuarded'), B.cut.map(c => c.tag).join(','));
chk('4c two rows per severed bond, each naming the other', B.cut.length === 2 * B.sev.length && B.cut.every(c => /^POP-/.test(c.with)), B.cut.length + ' rows / ' + B.sev.length + ' bonds');
chk('4d no truce / same-side rows (shares 0)', A.other === 0 && B.other === 0, A.other + ' / ' + B.other);
chk('5 the ledger cells carry the arm\'s tag on the line', A.cells.every(Boolean) && B.cells.every(Boolean), JSON.stringify([A.cells.filter(Boolean).length, B.cells.filter(Boolean).length]));
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS');
process.exit(fail ? 1 : 0);
