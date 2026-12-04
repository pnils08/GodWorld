/**
 * citizenModel.test.js — pipeline.124: each citizen keeps one model from the pool; a pool change moves only the citizens
 * of the model that changed; the second pick is a different family; an unreadable pool falls back to one default.
 *
 * Run: node lib/citizenModel.test.js
 */
const path = require('path');
const os = require('os');
const fs = require('fs');
const cm = require('./citizenModel');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

const pool = cm.loadPool();
const pops = Array.from({ length: 1084 }, (_, i) => 'POP-' + String(i + 1).padStart(5, '0'));

console.log('Test 1: the pool file');
assert('the pool file names six models', pool.length === 6, JSON.stringify(pool));
assert('the newer DeepSeek is in it', pool.includes('deepseek/deepseek-v4.1-flash-1017'));

console.log('Test 2: one citizen, one model');
const a = cm.modelsFor('POP-00041', pool), b = cm.modelsFor('pop-00041', pool);
assert('the same citizen gets the same two every time, any case', a[0] === b[0] && a[1] === b[1]);
assert('both picks come from the pool', pool.includes(a[0]) && pool.includes(a[1]));
assert('the fallback is a different model', pops.every((p) => { const [x, y] = cm.modelsFor(p, pool); return x !== y; }));
assert('the pool order does not change a pick', pops.every((p) => cm.modelsFor(p, pool)[0] === cm.modelsFor(p, pool.slice().reverse())[0]));

console.log('Test 3: the city is spread across the pool');
const count = {};
for (const p of pops) { const m = cm.modelsFor(p, pool)[0]; count[m] = (count[m] || 0) + 1; }
const share = Object.values(count);
assert('every model voices someone', share.length === pool.length, JSON.stringify(count));
assert('no model holds more than a quarter of the city', Math.max(...share) < pops.length / 4, JSON.stringify(count));

console.log('Test 4: a pool change moves only its own citizens');
const gone = pool[2], less = pool.filter((m) => m !== gone);
const moved = pops.filter((p) => cm.modelsFor(p, pool)[0] !== cm.modelsFor(p, less)[0]);
assert('removing a model moves exactly the citizens it held', moved.length === count[gone] && moved.every((p) => cm.modelsFor(p, pool)[0] === gone));
assert('a moved citizen lands on their old fallback', moved.every((p) => cm.modelsFor(p, less)[0] === cm.modelsFor(p, pool)[1]));

console.log('Test 5: an unreadable or empty pool');
assert('a missing file = the default model', JSON.stringify(cm.loadPool('/nonexistent/pool.json')) === JSON.stringify([cm.DEFAULT_MODEL]));
const tmp = path.join(os.tmpdir(), 'citizen-pool-empty-' + process.pid + '.json');
fs.writeFileSync(tmp, JSON.stringify({ pool: [] }));
assert('an empty pool = the default model', JSON.stringify(cm.loadPool(tmp)) === JSON.stringify([cm.DEFAULT_MODEL]));
fs.unlinkSync(tmp);
const one = cm.modelsFor('POP-00001', ['x/only']);
assert('a one-model pool gives that model twice', one[0] === 'x/only' && one[1] === 'x/only');

console.log('Test 6: "a" or "an" before the job (builder 2026-12-04: "a Editor-in-Chief")');
const { articleFor, identityLine } = require('./wakePerception');
const want = { 'Editor-in-Chief': 'an', 'Engineer': 'an', 'Owner': 'an', 'Uber driver': 'an', 'Hour worker': 'an', 'Muralist': 'a',
  'Home Health Aide': 'a', 'University Lecturer': 'a', 'European buyer': 'a', 'One-man band': 'a', 'resident': 'a' };
const wrong = Object.entries(want).filter(([w, a]) => articleFor(w) !== a);
assert('each job takes the article it is said with', !wrong.length, JSON.stringify(wrong));
assert('Mags wakes as an Editor-in-Chief', identityLine({ name: 'Mags Corliss', age: 55, occ: 'Editor-in-Chief', nh: 'Lake Merritt' })
  === 'You are Mags Corliss, 55, an Editor-in-Chief living in Lake Merritt, Oakland.');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
