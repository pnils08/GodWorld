'use strict';
// pipeline.110 Task 11 cut 2 (agy 2026-12-03 re-review #2): the voice call's time limit (scripts/citizenVoice.js generate).
// fetch is replaced: no network, no model, no key used.
const test = require('node:test');
const assert = require('node:assert/strict');
const cv = require('./citizenVoice');

function withFetch(fake, fn) {
  const real = global.fetch;
  global.fetch = fake;
  return Promise.resolve().then(fn).finally(() => { global.fetch = real; });
}
const reply = (body, status) => ({ status: status || 200, json: async () => body });
const OK = { choices: [{ message: { content: ' hello ' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } };

test('no time limit given: no signal reaches fetch, and an unreadable body is read as before (a busy provider retried)', async () => {
  const seen = [];
  await withFetch(async (url, o) => {
    seen.push(o.signal);
    if (seen.length === 1) return { status: 503, json: async () => { throw new SyntaxError('bad'); } };
    return reply(OK);
  }, async () => {
    const realSet = global.setTimeout;
    global.setTimeout = (f) => realSet(f, 0);   // the busy wait, made instant
    try { assert.equal(await cv.generate('s', 'u', 10, 0.5, 'm'), 'hello'); } finally { global.setTimeout = realSet; }
  });
  assert.equal(seen.length, 2);
  assert.ok(seen.every((sg) => sg === undefined), 'no caller without a limit is given a signal');
});

test('with a limit: one signal for every attempt; a body cut off by the limit throws as the limit, never retried as busy', async () => {
  const seen = [];
  await withFetch(async (url, o) => {
    seen.push(o.signal);
    return { status: 503, json: () => new Promise((res, rej) => { o.signal.addEventListener('abort', () => rej(o.signal.reason)); }) };
  }, async () => {
    const keep = setInterval(() => {}, 1000);   // AbortSignal.timeout's timer does not hold the process open
    try { await assert.rejects(cv.generate('s', 'u', 10, 0.5, 'm', 30), (e) => e.name === 'TimeoutError' && /no answer within 0\.03 s/.test(e.message)); }
    finally { clearInterval(keep); }
  });
  assert.equal(seen.length, 1, 'the cut-off body is not retried');
});

test('with a limit: busy retries share the one signal', async () => {
  const seen = [];
  await withFetch(async (url, o) => { seen.push(o.signal); return seen.length < 3 ? reply({ error: { code: 429, message: 'busy' } }) : reply(OK); }, async () => {
    const realSet = global.setTimeout;
    global.setTimeout = (f, ms) => realSet(f, ms >= 5000 ? 0 : ms);
    try { assert.equal(await cv.generate('s', 'u', 10, 0.5, 'm', 60000), 'hello'); } finally { global.setTimeout = realSet; }
  });
  assert.equal(seen.length, 3);
  assert.ok(seen[0] && seen[0] === seen[1] && seen[1] === seen[2]);
});
