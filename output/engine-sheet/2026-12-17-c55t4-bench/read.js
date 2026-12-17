// civic.55 T4 bench read (local snapshots). node read.js
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/s/883517198519/scratchpad/c55t4-snaps';
const load = (l, t) => { const f = FULL + '/' + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const objs = v => v ? v.slice(1).map(r => Object.fromEntries(v[0].map((h, i) => [h, r[i] === undefined ? '' : r[i]]))) : [];
const paid = (l, id) => objs(load(l, 'City_Treasury')).filter(t => String(t.Counterparty) === id && String(t.Entry).toUpperCase() === 'APPROPRIATION').map(t => Number(t.Amount));
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const cfg = (load('a-c121-post', 'World_Config') || []).find(r => r[0] === 'civicMold_park');
const park = Number(/cost=(\d+)/.exec(cfg[1])[1]);
for (const l of ['a-c121-post', 'b-c121-post']) console.log(l, 'INIT-911', paid(l, 'INIT-911'), 'INIT-912', paid(l, 'INIT-912'));
ok(JSON.stringify(paid('a-c121-post', 'INIT-911')) === JSON.stringify([-park]), 'a (PROD): the Mayor\'s 3-hood park charged once');
ok(JSON.stringify(paid('b-c121-post', 'INIT-911')) === JSON.stringify([-3 * park]), 'b: the Mayor\'s 3-hood park charged three times');
ok(JSON.stringify(paid('a-c121-post', 'INIT-912')) === JSON.stringify([-park]) && JSON.stringify(paid('b-c121-post', 'INIT-912')) === JSON.stringify([-park]), 'a and b: the council\'s 3-hood park charged once');
const row = (l, id) => objs(load(l, 'Initiative_Tracker')).find(r => r.InitiativeID === id) || {};
ok(Number(row('b-c121-post', 'INIT-911').BudgetTotal) === 3 * park, 'b: her row records the 3-hood cost');
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS');
