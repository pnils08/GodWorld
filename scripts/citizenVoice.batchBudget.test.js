'use strict';
// infrastructure.21 Task 2 cut 1 fold 2: every --batch ask gets a deadline from what the batch has left, so the batch
// stays inside the desk's 600 s limit (cron-desk-run.js execFileSync timeout 600000). The voice is injected and the clock
// is fake: no network, no model, no sheet read.
const test = require('node:test');
const assert = require('node:assert/strict');
const cv = require('./citizenVoice');

function quietErr(fn) {
  const e = console.error; const lines = [];
  console.error = (...a) => lines.push(a.join(' '));
  return Promise.resolve().then(fn).finally(() => { console.error = e; }).then((r) => ({ r, lines }));
}
const asks = (n) => Array.from({ length: n }, (_, i) => ({ pop: 'POP-0010' + i, ask: 'q' + i }));

test('the budget: min(120 s, (540 s - elapsed) / asks left)', () => {
  assert.equal(cv.batchAskBudget(0, 6), 90000);
  assert.equal(cv.batchAskBudget(0, 2), 120000, 'never more than 120 s');
  assert.equal(cv.batchAskBudget(480000, 4), 15000);
  assert.equal(cv.batchAskBudget(600000, 1), 0, 'past the wall: nothing');
});

test('6 asks, the first two burn their whole deadline: the batch ends under 540 s and the later asks get the shrunken budget', async () => {
  let t = 0; const given = [];
  const voiceOne = async (pool, pop, ask, o) => {
    given.push(o.timeoutMs);
    if (given.length <= 2) { t += o.timeoutMs; const e = new Error('voice: no answer within ' + o.timeoutMs / 1000 + ' s'); e.name = 'TimeoutError'; throw e; }
    t += 30000;   // an answer in 30 s
    return { name: pop, text: 'said', disposition: 'calm', recorded: false, model: 'm/x' };
  };
  const { r: out } = await quietErr(() => cv.voiceBatch(asks(6), { pool: [], cycle: 120, voiceOne, now: () => t }));
  assert.deepEqual(given, [90000, 90000, 90000, 110000, 120000, 120000]);
  assert.ok(given.every((g) => g <= 120000));
  assert.ok(t < 540000, 'the batch ends at ' + t / 1000 + ' s');
  assert.deepEqual(out.map((x) => !!x.fallback), [true, true, false, false, false, false]);
  assert.match(out[0].fallback, /^call-failed: voice: no answer within 90 s$/);
});

test('asks that overrun what they were given (reads, the record) shrink the rest; one with under 20 s is not started', async () => {
  let t = 0; const given = [];
  const voiceOne = async (pool, pop, ask, o) => {
    given.push(o.timeoutMs);
    t += given.length <= 2 ? o.timeoutMs + 160000 : 5000;   // the first two: their deadline plus 160 s outside it
    if (given.length <= 2) throw new Error('voice: no answer');
    return { name: pop, text: 'said', disposition: 'calm', recorded: false, model: 'm/x' };
  };
  const { r: out, lines } = await quietErr(() => cv.voiceBatch(asks(6), { pool: [], cycle: 120, voiceOne, now: () => t }));
  // 90 s -> 250 s gone; (540-250)/5 = 58 s -> 468 s gone; (540-468)/4 = 18 s: not started; then 72/3 = 24 s, ...
  assert.deepEqual(given.slice(0, 2), [90000, 58000]);
  assert.equal(out[2].fallback, 'call-failed: no time left in the batch');
  assert.ok(lines.some((l) => l.startsWith('[batch] POP-00102 fallback: not started')), 'said on stderr with the POPID');
  assert.equal(given.length, 5, 'every other ask was asked');
  assert.ok(given.slice(2).every((g) => g >= 20000 && g < 90000), 'the later asks run on the shrunken budget: ' + given.slice(2));
});

test('an entry with no pop or ask is a fallback, as before, and takes no time', async () => {
  const { r: out } = await quietErr(() => cv.voiceBatch([{ pop: '', ask: 'x' }], { pool: [], voiceOne: async () => { throw new Error('not asked'); }, now: () => 0 }));
  assert.equal(out[0].fallback, 'call-failed: missing pop/ask');
});
