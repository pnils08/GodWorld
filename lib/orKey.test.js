/**
 * orKey.test.js — which OpenRouter key a call is sent with (infrastructure.21 Task 3).
 *
 * Run: node lib/orKey.test.js   (exits 0 pass / 1 fail)
 *
 * Offline: fake key values in process.env, no network. Covers: no class / unset class key → the shared key (today's
 * behaviour); a set class key → its own; GODWORLD_OR_CLASS forces a class (a trial's TEST) on classed and unclassed calls;
 * an unknown class — passed or forced — throws; every patched caller names a class this file knows.
 */
const fs = require('fs');
const path = require('path');

const SHARED = 'OPENROUTER' + '_API_KEY';
const saved = {};
for (const k of Object.keys(process.env)) if (/^OPENROUTER_KEY_|^GODWORLD_OR_CLASS$/.test(k) || k === SHARED) { saved[k] = process.env[k]; delete process.env[k]; }

const K = require('./orKey');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { passed++; } else { failed++; console.error('FAIL ' + label + (detail ? ' — ' + detail : '')); }
}
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };

process.env[SHARED] = 'shared';
assert('no class -> shared key', K.keyFor() === 'shared');
assert('null class -> shared key', K.keyFor(null) === 'shared');
assert('class with no key of its own -> shared key', K.keyFor('W2') === 'shared');
assert('classOf(no class) is null (the untagged remainder)', K.classOf() === null);

process.env.OPENROUTER_KEY_W2 = 'w2key';
assert('class key set -> its own key', K.keyFor('W2') === 'w2key');
assert('another class -> shared key', K.keyFor('W5') === 'shared');
process.env.OPENROUTER_KEY_W5 = '   ';
assert('a blank class key is not a key', K.keyFor('W5') === 'shared');

assert('unknown class throws', throws(() => K.keyFor('W10'), /unknown class "W10"/));
assert('lower-case class throws (no silent default)', throws(() => K.keyFor('w2'), /unknown class/));

process.env.GODWORLD_OR_CLASS = 'TEST';
assert('forced TEST with no TEST key -> shared', K.keyFor('W2') === 'shared');
process.env.OPENROUTER_KEY_TEST = 'testkey';
assert('forced TEST -> TEST key on a classed call', K.keyFor('W2') === 'testkey');
assert('forced TEST -> TEST key on an unclassed call', K.keyFor() === 'testkey');
assert('classOf reports the forced class', K.classOf('W2') === 'TEST');
process.env.GODWORLD_OR_CLASS = 'BOGUS';
assert('a bad forced class throws and names the variable', throws(() => K.keyFor('W2'), /GODWORLD_OR_CLASS/));
delete process.env.GODWORLD_OR_CLASS;

// the class as the request's user (analytics external_user)
assert('tagFor names the class', K.tagFor('W2') === 'godworld-W2');
assert('tagFor of an unclassed call', K.tagFor() === 'godworld-untagged');
process.env.GODWORLD_OR_CLASS = 'TEST';
assert('tagFor follows the forced class', K.tagFor('W2') === 'godworld-TEST');
delete process.env.GODWORLD_OR_CLASS;
assert('tagFor of an unknown class throws', throws(() => K.tagFor('W0'), /unknown class/));
{
  const seen = [];
  const fake = { messages: { create(body, options) { seen.push({ body, options, self: this === fake.messages }); return 'r'; } } };
  K.tagClient(fake, 'W8');
  fake.messages.create({ model: 'm', messages: [] }, { timeout: 5 });
  fake.messages.create({ model: 'm', metadata: { user_id: 'mine' } });
  assert('tagClient adds metadata.user_id', seen[0].body.metadata.user_id === 'godworld-W8' && seen[0].body.model === 'm');
  assert('tagClient passes request options and keeps this', seen[0].options.timeout === 5 && seen[0].self);
  assert('a caller\'s own metadata wins', seen[1].body.metadata.user_id === 'mine');
}

assert('the classes are the nine wake classes + TEST + BUILD',
  JSON.stringify(Object.keys(K.CLASSES)) === JSON.stringify(['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'TEST', 'BUILD']));

// every class a caller names in code is one this file knows (a typo there would throw on a live call)
const ROOT = path.join(__dirname, '..');
const named = new Set();
for (const dir of ['scripts', 'lib']) {
  for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    if (!f.endsWith('.js') || f.endsWith('.test.js')) continue;
    const src = fs.readFileSync(path.join(ROOT, dir, f), 'utf8');
    for (const m of src.matchAll(/(?:keyFor|tagFor)\('([A-Z0-9]+)'\)|cls: '([A-Z0-9]+)'|--cls=([A-Z0-9]+)|(?:keyFor|tagFor)\(cls \|\| '([A-Z0-9]+)'\)|null, '([A-Z0-9]+)'\)|tagClient\([\s\S]{0,160}?, '([A-Z0-9]+)'\)/g)) {
      named.add(m[1] || m[2] || m[3] || m[4] || m[5] || m[6]);
    }
  }
}
assert('callers name classes', named.size >= 8, [...named].join(','));
for (const c of named) assert('caller class ' + c + ' is known', Object.prototype.hasOwnProperty.call(K.CLASSES, c));

for (const k of Object.keys(process.env)) if (/^OPENROUTER_KEY_|^GODWORLD_OR_CLASS$/.test(k) || k === SHARED) delete process.env[k];
Object.assign(process.env, saved);

console.log(`orKey: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
