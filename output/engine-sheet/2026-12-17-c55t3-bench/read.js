// civic.55 T3 bench read (local snapshots). node read.js
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/s/883517198519/scratchpad/c55t3-snaps';
const load = (l, t) => { const f = FULL + '/' + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const objs = v => v ? v.slice(1).map(r => Object.fromEntries(v[0].map((h, i) => [h, r[i] === undefined ? '' : r[i]]))) : [];
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const HER = 'POP-00034';
const UNNAMED = ['deceased', 'inactive', 'traded', 'pending', 'detained', 'hospitalized', 'critical', 'recovering', 'injured', 'serious-condition'];
// checkpoint / resume notices are run lifecycle (engine.95), not errors of the candidate
const errs = l => objs(load(l, 'Engine_Errors')).filter(r => !/Checkpoint/.test(String(Object.values(r)[2]))).length;
// a and b: switch off = PROD
const cfgB = objs(load('b-c121-post', 'World_Config')), cfgA = objs(load('a-c121-post', 'World_Config'));
const added = cfgB.map(r => String(r.Key)).filter(k => !cfgA.some(r => String(r.Key) === k));
ok(added.length === 7 && added.every(k => /^mayorVisit/.test(k)), 'b: the seven visit keys seeded, nothing else added [' + added.join(' ') + ']');
ok(!objs(load('b-c121-post', 'LifeHistory_Log')).some(r => /Mayor-Visit/.test(r.EventTag)), 'b (off): no visit line on the log');
ok(errs('b-c121-post') === errs('b-c121-pre') && errs('a-c121-post') === errs('a-c121-pre'), 'a, b: 0 new Engine_Errors');
// c: on
const log = objs(load('c-c121-post', 'LifeHistory_Log')).filter(r => /Mayor-Visit/.test(r.EventTag) && String(r.Cycle) === '121');
const hers = log.filter(r => r.POPID === HER), met = log.filter(r => r.POPID !== HER);
console.log('c C121 visits:', hers.map(r => r.EventTag.replace(/^Mayor-Visit\|mayor_visit\|/, '') + ' with ' + (r.WithPopId || '-')).join(' ; '));
met.forEach(r => console.log('  met', r.POPID, r.Name, '|', r.EventText));
hers.forEach(r => console.log('  her', '|', r.EventText));
ok(hers.length === 2, 'c: two visits on her log');
ok(met.every(m => m.WithPopId === HER) && met.length === hers.filter(h => h.WithPopId).length && met.every(m => hers.some(h => h.WithPopId === m.POPID)), 'c: each met citizen\'s row pairs with hers');
const led = objs(load('c-c121-post', 'Simulation_Ledger'));
ok(met.every(m => { const p = led.find(x => x.POPID === m.POPID); return p && UNNAMED.indexOf(String(p.Status).toLowerCase()) < 0 && !(Number(p.BirthYear) > 1900 && 2043 - Number(p.BirthYear) < 18); }), 'c: no one met is in care, in custody or a minor');
ok(!hers.some(h => h.PlaceId === 'BIZ-00017'), 'c: not her own employer');
const her = led.find(x => x.POPID === HER);
ok(hers.every(h => String(her.LifeHistory).includes(h.EventText)), 'c: her lines on her page');
const bonds = objs(load('c-c121-post', 'Relationship_Bonds'));
ok(met.every(m => bonds.some(b => ((b.CitizenA === HER && b.CitizenB === m.POPID) || (b.CitizenB === HER && b.CitizenA === m.POPID)) && String(b.LastUpdate) === '121')), 'c: a bond made or stepped with each person she met');
ok(errs('c-c121-post') === errs('c-c121-pre'), 'c C121: 0 new Engine_Errors');
// the store is a ring of three Cycles: take the row stamped with the Cycle read
const carryOf = (l, c) => objs(load(l, 'Carry_Forward_Store')).find(r => r.Key === 'PREV_CYCLE_STATE_JSON' && String(r.Cycle) === String(c));
const carry = carryOf('c-c121-post', 121);
const mvc = carry ? (JSON.parse(carry.JSON).mayorVisitCarry || null) : 'no-blob';
console.log('c C121 carry:', JSON.stringify(mvc));
const needCarry = hers.some(h => /kind:(school|business)/.test(h.EventTag));
ok(needCarry ? !!(mvc && mvc !== 'no-blob') : (mvc === null || mvc === undefined), 'c: the carry holds the school / business lift exactly when one was visited');
if (load('c-c122-post', 'Engine_Errors')) {
  const c2 = carryOf('c-c122-post', 122), m2 = c2 ? JSON.parse(c2.JSON).mayorVisitCarry : null;
  console.log('c C122 carry:', JSON.stringify(m2));
  const full = (mvc && mvc.school) || {};
  ok(Object.keys(full).length > 0 && Object.keys(full).every(h => m2 && m2.tail && Math.abs(Number(m2.tail[h]) - Number(full[h]) / 2) < 1e-9), 'c C122: last week\'s school lift read and halved into the tail');
  const log2 = objs(load('c-c122-post', 'LifeHistory_Log')).filter(r => /Mayor-Visit/.test(r.EventTag) && String(r.Cycle) === '122');
  console.log('c C122 visits:', log2.filter(r => r.POPID === HER).map(r => r.EventTag.replace(/^Mayor-Visit\|mayor_visit\|/, '') + ' with ' + (r.WithPopId || '-')).join(' ; '));
  log2.forEach(r => console.log('  ', r.POPID === HER ? 'her' : 'met ' + r.POPID + ' ' + r.Name, '|', r.EventText));
}
if (load('c-c122-post', 'Engine_Errors')) ok(errs('c-c122-post') === errs('c-c122-pre'), 'c C122: 0 new Engine_Errors');
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS');
