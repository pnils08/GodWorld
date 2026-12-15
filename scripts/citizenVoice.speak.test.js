'use strict';
// infrastructure.21 Task 2 cut 1 (D5, D6, D10, D11): a citizen's answer in scripts/citizenVoice.js goes through
// lib/citizenVoiceCall speak on the citizen's own model; the accounting stays fed and stdout stays the desk's JSON.
// https.request is replaced: no network, no model, no key used; no memory search runs (the replies ask for none).
const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const { EventEmitter } = require('events');
const citizenModel = require('../lib/citizenModel');
const cv = require('./citizenVoice');

function stubHttps(replies) {
  const real = https.request; const sent = [];
  let n = 0;
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(JSON.parse(p));
    req.end = () => { const r = replies[Math.min(n++, replies.length - 1)]; setImmediate(() => { const res = new EventEmitter(); res.statusCode = r.status || 200; cb(res); res.emit('data', JSON.stringify(r.body)); res.emit('end'); }); };
    return req;
  };
  return { sent, restore: () => { https.request = real; } };
}
const OK = (text, finish) => ({ body: { choices: [{ message: { role: 'assistant', content: text }, finish_reason: finish || 'stop' }], usage: { prompt_tokens: 11, completion_tokens: 9 } } });
// citizenVoice prints its stdout (the desk's JSON) with console.log; node:test writes its own report through
// process.stdout, so the spy is on console.log, not the stream.
function capture(fn) {
  const out = [], errs = [];
  const l = console.log, e = console.error;
  console.log = (...a) => out.push(a.join(' '));
  console.error = (...a) => errs.push(a.join(' '));
  return Promise.resolve().then(fn).finally(() => { console.log = l; console.error = e; }).then((r) => ({ r, out, errs }));
}
const C = { popId: 'POP-00042' };

test('D5 / D10: an answer is spoken on the citizen\'s own model, billed W2, with the memory search offered; the reporter\'s report slot is not read', async () => {
  const h = stubHttps([OK('I saw it myself.')]);
  const savedClass = process.env.GODWORLD_OR_CLASS; delete process.env.GODWORLD_OR_CLASS;   // a test shell's TEST override would mask the class
  try {
    const { r, out, errs } = await capture(() => cv.speakAnswer(C, 'S', 'U', { maxTokens: 480, temperature: 0.85, memory: true }));
    assert.equal(h.sent[0].model, citizenModel.modelsFor('POP-00042')[0]);
    assert.equal(h.sent[0].user, 'godworld-W2');
    assert.equal(h.sent[0].max_tokens, 480); assert.equal(h.sent[0].temperature, 0.85);
    assert.equal(h.sent[0].tools[0].function.name, 'search_my_memory');
    assert.equal(r.text, 'I saw it myself.');
    assert.equal(out.join(''), '', 'nothing on stdout — it is the JSON the desk parses');
    assert.ok(errs.some((l) => l.startsWith('[tokens] call ') && l.includes('model=' + r.model) && l.includes('prompt=11 completion=9')), 'the [tokens] line names the model (D11)');
  } finally { h.restore(); if (savedClass != null) process.env.GODWORLD_OR_CLASS = savedClass; }
});

test('D6: the evidence-bound answer keeps 0.25 and has no memory search; lastCall is fed, its cap read off finish', async () => {
  const h = stubHttps([OK('{"answer":"quote","quote":"x"}', 'length')]);
  const calls0 = cv.usageTotals.calls;
  try {
    await capture(() => cv.speakAnswer(C, 'S', 'U', { maxTokens: 800, temperature: 0.25, memory: false }));
    assert.equal(h.sent[0].temperature, 0.25); assert.ok(!('tools' in h.sent[0]));
    assert.equal(cv.usageTotals.calls, calls0 + 1);
    assert.deepEqual(cv.lastCallOf(), { completion: 9, maxTokens: 800, finish: 'length' });
  } finally { h.restore(); }
});

test('an explicit model overrides the citizen\'s pair (a trial: --model) and is its own second', async () => {
  const h = stubHttps([{ status: 502, body: { error: { code: 502, message: 'bad gateway' } } }, OK('ok')]);
  const realSet = global.setTimeout;
  global.setTimeout = (f, ms) => realSet(f, ms >= 5000 ? 0 : ms);   // the busy wait, made instant
  try {
    await capture(() => cv.speakAnswer(C, 'S', 'U', { maxTokens: 260, temperature: 0.85, memory: false, model: 'trial/model' }));
    assert.deepEqual(h.sent.map((b) => b.model), ['trial/model', 'trial/model'], 'a busy refusal waits and asks the same model (D4)');
  } finally { global.setTimeout = realSet; h.restore(); }
});

test('a door\'s limit is the whole call\'s deadline (D4 / D7): a hung door is cut at it, never past it', async () => {
  const real = https.request;
  https.request = (opts, cb) => { const req = new EventEmitter(); req.setTimeout = () => {}; req.destroy = () => {}; req.write = () => {}; req.end = () => {}; return req; };
  try {
    const t0 = Date.now();
    const { r } = await capture(() => cv.speakAnswer(C, 'S', 'U', { maxTokens: 480, temperature: 0.85, memory: false, timeoutMs: 60 }).catch((e) => e));
    assert.equal(r.name, 'TimeoutError'); assert.equal(r.message, 'voice: no answer within 0.06 s');
    assert.ok(Date.now() - t0 < 2000);
  } finally { https.request = real; }
});
