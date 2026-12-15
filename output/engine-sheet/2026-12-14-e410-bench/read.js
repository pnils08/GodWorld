// engine.410 bench read (local, read-only). PASS rule written before the fire: C121 from live C120, a = PROD 156, b = + engine.410.
//  both fires PASS (or checkpoint-resumed); Engine_Errors in b no more than a's, besides checkpoint / resume rows;
//  b: 0 C121 life lines with the three texts; a: their count reported. The listing-price line: reported.
const { load } = require('./tabdiff.js'); const fs = require('fs');
const obj = v => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const GONE = /did the math twice at the register|moved a bill to next month|rent math on the back of an envelope/, LIST = /listing price on a place like theirs/;
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const cnt = a => { const L = obj(load(a + '-post', 'LifeHistory_Log.json.gz')).filter(r => Number(r.Cycle) === 121); return { n: L.length, gone: L.filter(r => GONE.test(r.EventText)).length, list: L.filter(r => LIST.test(r.EventText)).length }; };
const ee = a => obj(load(a + '-post', 'Engine_Errors.json.gz')).filter(r => Number(r.Cycle) === 121 && !/Checkpoint/.test(String(r.Phase))).length;
const A = cnt('a'), B = cnt('b');
console.log('a', JSON.stringify(A), 'EE121', ee('a')); console.log('b', JSON.stringify(B), 'EE121', ee('b'));
chk('b: 0 life lines with the three texts', B.gone === 0, B.gone + ' (a: ' + A.gone + ')');
chk('Engine_Errors at C121 besides checkpoint rows: b <= a', ee('b') <= ee('a'), ee('b') + ' / ' + ee('a'));
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS'); process.exit(fail ? 1 : 0);
