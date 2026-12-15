'use strict';
// infrastructure.21 Task 11 (ruled 2026-12-14: the Sonnet writers onto the Anthropic API): a seat's anthropicDirect stages send
// its anthropic/* model to api.anthropic.com through the writer's adapter; everything else stays on OpenRouter. https.request is
// replaced: no network, no model, no key used.
const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const { EventEmitter } = require('events');
process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || 'test-key';
const W = require('./cron-desk-writer');
const P = require('./newsroomWakePackages');

function stubHttps(reply) {
  const real = https.request;
  const sent = [];
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    let body = '';
    req.setTimeout = () => {}; req.destroy = () => {};
    req.write = (p) => { body += p; };
    req.end = () => {
      const parsed = JSON.parse(body);
      sent.push({ host: opts.hostname, path: opts.path, body: parsed });
      const r = reply(sent.length - 1, opts.hostname, parsed);
      setImmediate(() => {
        const res = new EventEmitter(); res.statusCode = 200; res.headers = {};
        cb(res); res.emit('data', JSON.stringify(r)); res.emit('end');
      });
    };
    req.on = req.on.bind(req);
    return req;
  };
  return { sent, restore: () => { https.request = real; } };
}
const toolset = [{ type: 'function', function: { name: 'canon_search', description: 'search', parameters: { type: 'object', properties: { query: { type: 'string' } } } } }];
const anth = (content, stop) => ({ content, stop_reason: stop, usage: { input_tokens: 1000, output_tokens: 200 } });

test('on the credit: Sonnet at medium thinking, a look-up, then the article on a turn that keeps the tools named with tool_choice none', async () => {
  const h = stubHttps((i) => i === 0
    ? anth([{ type: 'tool_use', id: 'tu1', name: 'canon_search', input: { query: 'Glenview' } }], 'tool_use')
    : anth([{ type: 'text', text: 'The article.' }], 'end_turn'));
  W.setClaudeDirect(true);
  try {
    const r = await W.openRouterToolLoop({ model: 'anthropic/claude-sonnet-5.5', system: 'S', user: 'U', maxToolCalls: 1,
      toolset, exec: async () => 'found', body: { reasoning: { effort: 'medium' } },
      composeNudge: 'Write it now.', answerLateToolCalls: 'No more reads.' });
    assert.equal(r.text, 'The article.');
    assert.equal(h.sent.length, 2);
    for (const s of h.sent) { assert.equal(s.host, 'api.anthropic.com'); assert.equal(s.path, '/v1/messages'); }
    const [a, b] = h.sent.map(s => s.body);
    assert.equal(a.model, 'claude-sonnet-5-5');
    assert.deepEqual(a.thinking, { type: 'adaptive' });
    assert.deepEqual(a.output_config, { effort: 'medium' });
    assert.equal(a.tools[0].name, 'canon_search');
    assert.equal(a.tool_choice, undefined, 'no forced tool choice (a 400 on Sonnet 5.5)');
    assert.deepEqual(b.tool_choice, { type: 'none' }, 'the compose turn: tools defined, none to be used');
    assert.deepEqual(b.tools.map(t => t.name), ['canon_search']);
    assert.ok(b.messages.some(m => Array.isArray(m.content) && m.content.some(c => c.type === 'tool_use' && c.id === 'tu1')));
    assert.ok(b.messages.some(m => Array.isArray(m.content) && m.content.some(c => c.type === 'tool_result' && c.tool_use_id === 'tu1')));
    assert.equal(typeof r.billedUsd, 'number');
    assert.ok(r.billedUsd > 0);
  } finally { W.setClaudeDirect(false); h.restore(); }
});

test('off the credit (switch off): the same Sonnet call goes to OpenRouter', async () => {
  const h = stubHttps(() => ({ choices: [{ message: { role: 'assistant', content: 'via OR' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0.001 } }));
  try {
    const r = await W.openRouterToolLoop({ model: 'anthropic/claude-sonnet-5.5', system: 'S', user: 'U', maxToolCalls: 1, toolset, exec: async () => '' });
    assert.equal(r.text, 'via OR');
    assert.equal(h.sent[0].host, 'openrouter.ai');
  } finally { h.restore(); }
});

test('on the credit, a non-Anthropic model still goes to OpenRouter', async () => {
  const h = stubHttps(() => ({ choices: [{ message: { role: 'assistant', content: 'ds' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0.0001 } }));
  W.setClaudeDirect(true);
  try {
    await W.openRouterToolLoop({ model: 'deepseek/deepseek-v4.1-flash-1017', system: 'S', user: 'U', maxToolCalls: 1, toolset, exec: async () => '' });
    assert.equal(h.sent[0].host, 'openrouter.ai');
  } finally { W.setClaudeDirect(false); h.restore(); }
});

test('the package rule: anthropicDirect only on model stages whose model is anthropic/*; the three seats as ruled', () => {
  const pk = P.loadPackages();
  assert.deepEqual(pk['carmen-delaine'].anthropicDirect, ['angle', 'write']);
  assert.deepEqual(pk['anthony-raines'].anthropicDirect, ['angle', 'write']);
  assert.deepEqual(pk['hal-richmond'].anthropicDirect, ['write']);   // his morning is Haiku, stays on OpenRouter
  const n = Object.values(pk).filter(v => v && v.anthropicDirect).length;
  assert.equal(n, 3, 'no other seat on the credit');
  const hal = pk['hal-richmond'];
  const v = (key, base, ad) => () => P.validatePackage(key, Object.assign({}, base, { anthropicDirect: ad }));
  assert.throws(v('hal-richmond', hal, ['report']), /list of model stages/);
  assert.throws(v('hal-richmond', hal, []), /list of model stages/);
  assert.throws(v('hal-richmond', hal, ['write', 'write']), /list of model stages/);
  assert.throws(v('trevor-shimizu', pk['trevor-shimizu'], ['write']), /models.write is not an anthropic/);   // DeepSeek writer
  assert.doesNotThrow(v('hal-richmond', hal, ['write']));
});
