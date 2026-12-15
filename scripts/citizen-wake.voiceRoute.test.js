'use strict';
// infrastructure.21 Task 2 cut 1, fold 1: the wake's voice call keeps the writer's raw call — with GODWORLD_CLAUDE_DIRECT=1
// an anthropic/* model goes to Anthropic's Messages API, as voiceOnce did through the writer before the move; an
// OpenRouter model's request is unchanged. citizen-wake.js runs a wake when required, so its call is read from source and
// rebuilt here with the same options. https.request is replaced: no network, no model, no key used.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const https = require('https');
const { EventEmitter } = require('events');
const { speak } = require('../lib/citizenVoiceCall');
const dw = require('./cron-desk-writer');

function stubHttps(bodyFor) {
  const real = https.request; const hosts = [], sent = [];
  https.request = (opts, cb) => {
    hosts.push(opts.hostname);
    const req = new EventEmitter();
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => sent.push(p);
    req.end = () => setImmediate(() => { const res = new EventEmitter(); res.statusCode = 200; cb(res); res.emit('data', JSON.stringify(bodyFor(opts.hostname))); res.emit('end'); });
    return req;
  };
  return { hosts, sent, restore: () => { https.request = real; } };
}
const bodyFor = (host) => host === 'api.anthropic.com'
  ? { type: 'message', content: [{ type: 'text', text: 'her words' }], stop_reason: 'end_turn', usage: { input_tokens: 9, output_tokens: 4 } }
  : { choices: [{ message: { role: 'assistant', content: 'their words' }, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 4 } };
// citizen-wake.js generateVoice's options, as in the source (pinned below)
const wakeSpeak = (model) => speak({ popId: 'POP-00005', system: 'S', user: 'U', maxTokens: 400, temperature: 0.85, memory: true,
  models: [model, model], cls: 'W1', timeoutMs: 120000, busyWaitsMs: [], log: () => {}, callRaw: dw.callOpenRouterRaw });
function withEnv(vars, fn) {
  const keep = {};
  for (const k of Object.keys(vars)) { keep[k] = process.env[k]; if (vars[k] == null) delete process.env[k]; else process.env[k] = vars[k]; }
  return Promise.resolve().then(fn).finally(() => { for (const k of Object.keys(keep)) { if (keep[k] == null) delete process.env[k]; else process.env[k] = keep[k]; } });
}

test('source: the wake hands speak the writer\'s raw call', () => {
  const src = fs.readFileSync(path.join(__dirname, 'citizen-wake.js'), 'utf8');
  assert.match(src, /const dw = require\('\.\/cron-desk-writer'\);\s*\n\s*const r = await speak\(\{[\s\S]{0,400}callRaw: dw\.callOpenRouterRaw \}\);/);
  assert.match(src, /cls: 'W1', timeoutMs: 120000, busyWaitsMs: \[\], log: logLine/);
});

test('GODWORLD_CLAUDE_DIRECT=1 and an anthropic/* model: the wake\'s call goes to Anthropic, as before the move', async () => {
  const h = stubHttps(bodyFor);
  try {
    const r = await withEnv({ GODWORLD_CLAUDE_DIRECT: '1', ANTHROPIC_API_KEY: 'test-only', GODWORLD_OR_CLASS: null }, () => wakeSpeak('anthropic/claude-sonnet-5.5'));
    assert.deepEqual(h.hosts, ['api.anthropic.com']);
    const b = JSON.parse(h.sent[0]);
    assert.equal(b.model, 'claude-sonnet-5-5'); assert.equal(b.tools[0].name, 'search_my_memory');
    assert.equal(r.text, 'her words'); assert.equal(r.model, 'anthropic/claude-sonnet-5.5');
  } finally { h.restore(); }
});

test('the switch off, or an OpenRouter model: the request is the lib\'s OpenRouter call, unchanged', async () => {
  const h = stubHttps(bodyFor);
  try {
    await withEnv({ GODWORLD_CLAUDE_DIRECT: null, GODWORLD_OR_CLASS: null }, () => wakeSpeak('anthropic/claude-sonnet-5.5'));
    await withEnv({ GODWORLD_CLAUDE_DIRECT: '1', GODWORLD_OR_CLASS: null }, () => wakeSpeak('tencent/hy4-flash'));
    assert.deepEqual(h.hosts, ['openrouter.ai', 'openrouter.ai']);
    const b = JSON.parse(h.sent[1]);
    assert.deepEqual(Object.keys(b), ['user', 'model', 'max_tokens', 'messages', 'temperature', 'reasoning', 'tools']);
    assert.equal(b.user, 'godworld-W1'); assert.equal(b.model, 'tencent/hy4-flash'); assert.deepEqual(b.reasoning, { enabled: false });
  } finally { h.restore(); }
});
