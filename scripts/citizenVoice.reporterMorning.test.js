'use strict';
// infrastructure.21 Task 2 cut 1 fold 3: the class bills and steers nothing. Only --reporter-morning (or --seat-file)
// keeps the reporter's own morning on generate() with the angle model; --cls=W3 alone is a citizen's answer through
// speak. citizenVoice reads its flags at load, so it is loaded fresh under each argv. fetch and https.request are
// replaced: no network, no model, no key used.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const https = require('https');
const { EventEmitter } = require('events');

function loadWith(flags) {
  const keep = process.argv;
  process.argv = [keep[0], path.join(__dirname, 'citizenVoice.js')].concat(flags);
  try { delete require.cache[require.resolve('./citizenVoice')]; return require('./citizenVoice'); }
  finally { process.argv = keep; }
}
function stubs() {
  const realReq = https.request, realFetch = global.fetch;
  const viaHttps = [], viaFetch = [];
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => viaHttps.push(JSON.parse(p));
    req.end = () => setImmediate(() => { const res = new EventEmitter(); res.statusCode = 200; cb(res);
      res.emit('data', JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'a citizen' }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3 } })); res.emit('end'); });
    return req;
  };
  global.fetch = async (url, o) => { viaFetch.push(JSON.parse(o.body)); return { status: 200, json: async () => ({ choices: [{ message: { content: ' {"plan":1} ' }, finish_reason: 'length' }], usage: { prompt_tokens: 40, completion_tokens: 1600 } }) }; };
  return { viaHttps, viaFetch, restore: () => { https.request = realReq; global.fetch = realFetch; } };
}
function quiet(fn) {
  const e = console.error; console.error = () => {};
  return Promise.resolve().then(fn).finally(() => { console.error = e; });
}
const C = { popId: 'POP-00042' };
// a test shell's GODWORLD_OR_CLASS=TEST would mask the class the call is billed to
const savedClass = process.env.GODWORLD_OR_CLASS; delete process.env.GODWORLD_OR_CLASS;
test.after(() => { if (savedClass != null) process.env.GODWORLD_OR_CLASS = savedClass; });

test('--cls=W3 alone: the answer goes through speak (billed W3), not generate()', async () => {
  const cv = loadWith(['--cls=W3', '--model=angle/model']);
  const s = stubs();
  try {
    const r = await quiet(() => cv.answerFor(C, 'S', 'U', { evidenceBound: true, maxTokens: 1600, model: 'angle/model' }));
    assert.equal(s.viaFetch.length, 0, 'generate() not called');
    assert.equal(s.viaHttps.length, 1);
    assert.equal(s.viaHttps[0].user, 'godworld-W3');
    assert.equal(s.viaHttps[0].temperature, 0.25); assert.ok(!('tools' in s.viaHttps[0]), 'evidence-bound: no memory search');
    assert.deepEqual(r, { text: 'a citizen', model: 'angle/model' });
  } finally { s.restore(); }
});

test('--reporter-morning: generate() on the angle model, the same usage envelope as before', async () => {
  const cv = loadWith(['--cls=W3', '--reporter-morning', '--model=angle/model']);
  const s = stubs();
  try {
    const r = await quiet(() => cv.answerFor(C, 'S', 'U', { evidenceBound: true, maxTokens: 1600, model: 'angle/model' }));
    assert.equal(s.viaHttps.length, 0, 'speak not called');
    assert.equal(s.viaFetch.length, 1);
    assert.equal(s.viaFetch[0].model, 'angle/model'); assert.equal(s.viaFetch[0].max_tokens, 1600); assert.equal(s.viaFetch[0].temperature, 0.25);
    assert.equal(s.viaFetch[0].user, 'godworld-W3');
    assert.deepEqual(r, { text: '{"plan":1}', model: 'angle/model' });
    assert.deepEqual(cv.lastCallOf(), { completion: 1600, maxTokens: 1600, finish: 'length' }, 'the envelope angleCapHit reads');
  } finally { s.restore(); }
});

test('--reporter-morning with no angle model: the July DeepSeek, as before', async () => {
  const cv = loadWith(['--cls=W3', '--reporter-morning']);
  const s = stubs();
  try {
    await quiet(() => cv.answerFor(C, 'S', 'U', { evidenceBound: false, maxTokens: 320 }));
    assert.equal(s.viaFetch[0].model, cv.DEFAULT_MODEL); assert.equal(s.viaFetch[0].temperature, 0.85);
  } finally { s.restore(); }
});

test('source: the desk\'s reporter morning passes --reporter-morning beside --cls=W3', () => {
  const src = fs.readFileSync(path.join(__dirname, 'cron-desk-run.js'), 'utf8');
  assert.match(src, /'--cls=W3',[^\n]*\n\s*'--reporter-morning',/);
  assert.equal((src.match(/'--reporter-morning'/g) || []).length, 1);
});
