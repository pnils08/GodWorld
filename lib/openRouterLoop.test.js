'use strict';
// infrastructure.21 Task 2 cut 1 (D1, D4): lib/openRouterLoop.js — the raw call and the tool loop moved out of
// scripts/cron-desk-writer.js. https.request is replaced (as seatWake.inert / workerWake / maraM1 do): no network, no
// model, no key used.
const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const { EventEmitter } = require('events');
const L = require('./openRouterLoop');

// A fake https.request: each request gets reply(i, body) -> { body?, status?, hang? }. Records the sent body, the
// request options, the idle timer asked for and any destroy.
function stubHttps(reply) {
  const real = https.request;
  const sent = [], options = [], idle = [], destroyed = [];
  let n = 0;
  https.request = (opts, cb) => {
    options.push(opts);
    const req = new EventEmitter();
    req.setTimeout = (ms) => { idle.push(ms); };
    req.destroy = (e) => { destroyed.push(e); };
    req.write = (p) => sent.push(p);
    req.end = () => {
      const i = n++;
      const r = reply(i, JSON.parse(sent[sent.length - 1]));
      if (r.hang) return;
      setImmediate(() => {
        const res = new EventEmitter(); res.statusCode = r.status || 200;
        cb(res); res.emit('data', typeof r.body === 'string' ? r.body : JSON.stringify(r.body)); res.emit('end');
      });
    };
    return req;
  };
  return { sent, options, idle, destroyed, restore: () => { https.request = real; } };
}
const ok = (content, finish, extra) => ({ body: Object.assign({ choices: [{ message: { role: 'assistant', content }, finish_reason: finish || 'stop' }], usage: { prompt_tokens: 3, completion_tokens: 2 } }, extra || {}) });

test('the loop requires a toolset, an exec, a model and a token cap (the writer supplies its own as defaults)', async () => {
  await assert.rejects(L.openRouterToolLoop({ model: 'm', maxTokens: 10, system: 's', user: 'u', exec: async () => '' }), /toolset is required/);
  await assert.rejects(L.openRouterToolLoop({ model: 'm', maxTokens: 10, system: 's', user: 'u', toolset: [] }), /exec is required/);
  await assert.rejects(L.openRouterToolLoop({ maxTokens: 10, system: 's', user: 'u', toolset: [], exec: async () => '' }), /model is required/);
  await assert.rejects(L.openRouterToolLoop({ model: 'm', system: 's', user: 'u', toolset: [], exec: async () => '' }), /maxTokens is required/);
});

test('no new option given: the request is as the writer sent it — body order, class tag, idle timer, no abort signal', async () => {
  const saved = process.env.GODWORLD_OR_CLASS; delete process.env.GODWORLD_OR_CLASS;
  const h = stubHttps(() => ok('fine'));
  try {
    const r = await L.openRouterToolLoop({ cls: 'W6', model: 'x/y', maxTokens: 50, system: 'S', user: 'U', toolset: [], exec: async () => '', timeoutMs: 1234, body: { temperature: 0.2 } });
    assert.equal(r.text, 'fine');
    // tools are on (default allowance 6) with the caller's empty toolset: `tools: []` is sent, as the writer's loop did
    assert.equal(h.sent[0], JSON.stringify({ user: 'godworld-W6', model: 'x/y', max_tokens: 50, messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }], temperature: 0.2, tools: [] }));
    assert.deepEqual(h.idle, [1234], 'the socket-idle timer, as before');
    assert.ok(!('signal' in h.options[0]), 'no abort signal without a deadline');
    assert.equal(h.options[0].hostname + h.options[0].path, 'openrouter.ai/api/v1/chat/completions');
    assert.equal(h.options[0].headers['X-Title'], 'GodWorld headless desk-writer test');
  } finally { h.restore(); if (saved != null) process.env.GODWORLD_OR_CLASS = saved; }
});

test('newer DeepSeek with no reasoning field is sent reasoning off, first in the body, as before', async () => {
  const h = stubHttps(() => ok('x'));
  try {
    await L.callOpenRouterRaw({ model: 'deepseek/deepseek-v4.1-flash-1017', max_tokens: 5, messages: [] }, { cls: 'W2' });
    const b = JSON.parse(h.sent[0]);
    assert.deepEqual(Object.keys(b), ['user', 'reasoning', 'model', 'max_tokens', 'messages']);
    assert.deepEqual(b.reasoning, { enabled: false });
  } finally { h.restore(); }
});

test('an error reply carries its code and HTTP status, and a 429 / 5xx reads as busy', async () => {
  const h = stubHttps((i) => (i === 0 ? { status: 429, body: { error: { code: 429, message: 'rate limited' } } } : { status: 503, body: 'upstream gone' }));
  try {
    const e1 = await L.callOpenRouterRaw({ model: 'm', messages: [] }, {}).catch((e) => e);
    assert.equal(e1.code, 429); assert.equal(e1.status, 429); assert.ok(L.isBusy(e1));
    const e2 = await L.callOpenRouterRaw({ model: 'm', messages: [] }, {}).catch((e) => e);
    assert.match(e2.message, /^OpenRouter parse/); assert.equal(e2.status, 503); assert.ok(L.isBusy(e2), 'an unreadable 5xx body is busy');
    assert.ok(!L.isBusy(new Error('Reasoning is mandatory for this endpoint')));
    assert.ok(!L.isBusy(L.deadlineError()), 'a deadline is never busy');
  } finally { h.restore(); }
});

test('D4: with a deadline the request gets a hard abort at what is left (not the idle timer) and rejects as the deadline', async () => {
  const h = stubHttps(() => ({ hang: true }));
  try {
    const t0 = Date.now();
    const e = await L.callOpenRouterRaw({ model: 'm', messages: [] }, { timeoutMs: 120000, deadlineAt: Date.now() + 40 }).catch((x) => x);
    assert.ok(L.isDeadline(e) && e.name === 'TimeoutError');
    assert.ok(Date.now() - t0 < 1000, 'cut at the deadline, not the 120 s request limit');
    assert.deepEqual(h.idle, [], 'no idle timer with a deadline');
    assert.ok(h.options[0].signal, 'the request carries an abort signal');
    assert.equal(h.destroyed.length, 1, 'the request is destroyed');
    // a request is never started past the deadline
    const before = h.sent.length;
    const e2 = await L.callOpenRouterRaw({ model: 'm', messages: [] }, { deadlineAt: Date.now() - 1 }).catch((x) => x);
    assert.ok(L.isDeadline(e2)); assert.equal(h.sent.length, before);
  } finally { h.restore(); }
});

test('D4: a request limit shorter than what is left is that limit, said as before (not a deadline)', async () => {
  const h = stubHttps(() => ({ hang: true }));
  try {
    const e = await L.callOpenRouterRaw({ model: 'm', messages: [] }, { timeoutMs: 30, deadlineAt: Date.now() + 60000 }).catch((x) => x);
    assert.ok(!L.isDeadline(e)); assert.match(e.message, /no response within 30ms/);
  } finally { h.restore(); }
});

// callRaw injected below: the loop alone, with a fake clock
function fakeClock(start) {
  let t = start || 1000000;
  const sleeps = [];
  return { now: () => t, sleep: async (ms) => { sleeps.push(ms); t += ms; }, advance: (ms) => { t += ms; }, sleeps };
}
const reply = (content, finish, toolCalls) => ({ choices: [{ message: Object.assign({ role: 'assistant', content }, toolCalls ? { tool_calls: toolCalls } : {}), finish_reason: finish || 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
const busy = (code) => Object.assign(new Error('OpenRouter: busy'), { code });

test('D4: busy refusals wait 5 s then 15 s on the same request; the third refusal stands', async () => {
  const c = fakeClock(); const seen = [];
  const callRaw = async (p) => { seen.push(p); if (seen.length <= 3) throw busy(seen.length === 2 ? 502 : 429); return reply('x'); };
  const e = await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [], exec: async () => '', busyWaitsMs: [5000, 15000], callRaw, now: c.now, sleep: c.sleep }).catch((x) => x);
  assert.equal(e.code, 429); assert.equal(seen.length, 3); assert.deepEqual(c.sleeps, [5000, 15000]);
  // no busyWaitsMs (every caller before): the first refusal stands
  const once = [];
  const e2 = await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [], exec: async () => '', callRaw: async () => { once.push(1); throw busy(429); } }).catch((x) => x);
  assert.equal(e2.code, 429); assert.equal(once.length, 1);
});

test('D4: a busy wait that would cross the deadline is not taken; nothing is asked past it', async () => {
  const c = fakeClock(); let n = 0;
  const e = await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [], exec: async () => '', busyWaitsMs: [5000, 15000],
    deadlineAt: c.now() + 12000, callRaw: async () => { n++; throw busy(503); }, now: c.now, sleep: c.sleep }).catch((x) => x);
  assert.equal(e.code, 503, 'the refusal stands'); assert.equal(n, 2, 'the 5 s wait fit; the 15 s one did not'); assert.deepEqual(c.sleeps, [5000]);
  const c2 = fakeClock(); let m = 0;
  const e2 = await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [], exec: async () => '', deadlineAt: c2.now(), callRaw: async () => { m++; return reply('x'); }, now: c2.now }).catch((x) => x);
  assert.ok(L.isDeadline(e2)); assert.equal(m, 0, 'no request past the deadline');
});

test('D4: with under toolFloorMs left no tool runs — answered as spent, and the tools are withheld after', async () => {
  const c = fakeClock(); const sent = []; let ran = 0;
  const tc = [{ id: 't1', type: 'function', function: { name: 'search_my_memory', arguments: '{"query":"q"}' } }];
  const callRaw = async (p) => { sent.push(JSON.parse(JSON.stringify(p))); c.advance(15000); return sent.length === 1 ? reply('', 'tool_calls', tc) : reply('answer'); };
  const r = await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [{ type: 'function', function: { name: 'search_my_memory' } }],
    exec: async () => { ran++; return 'memory'; }, maxToolCalls: 3, keepResults: true, deadlineAt: c.now() + 40000, toolFloorMs: 30000, toolSpentLine: 'SPENT',
    callRaw, now: c.now, sleep: c.sleep });
  assert.equal(r.text, 'answer'); assert.equal(ran, 0, 'no search started with 25 s left');
  assert.equal(r.trace[0].result, 'SPENT');
  assert.ok('tools' in sent[0] && !('tools' in sent[1]), 'tools offered with 40 s left, withheld with 25 s left');
  assert.equal(sent[1].messages[sent[1].messages.length - 1].content, 'SPENT');
  // with time to spare the search runs
  const c2 = fakeClock(); let n2 = 0; let ran2 = 0;
  await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [], exec: async () => { ran2++; return 'mem'; }, maxToolCalls: 3,
    deadlineAt: c2.now() + 90000, toolFloorMs: 30000, callRaw: async () => (++n2 === 1 ? reply('', 'tool_calls', tc) : reply('ok')), now: c2.now });
  assert.equal(ran2, 1);
});

test('D4: a tool call in flight stops at the deadline, and nothing after it is asked', async () => {
  const tc = [{ id: 't1', type: 'function', function: { name: 'search_my_memory', arguments: '{}' } }];
  let n = 0;
  const e = await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 's', user: 'u', toolset: [], maxToolCalls: 3, exec: () => new Promise(() => {}),
    deadlineAt: Date.now() + 40, callRaw: async () => { n++; return reply('', 'tool_calls', tc); } }).catch((x) => x);
  assert.ok(L.isDeadline(e)); assert.equal(n, 1);
});

test('opts.messages: the conversation after the system prompt is sent as given and the caller\'s list is never changed', async () => {
  const msgs = [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hello' }, { role: 'user', content: 'and?' }];
  const before = JSON.stringify(msgs);
  const tc = [{ id: 't1', type: 'function', function: { name: 'x', arguments: '{}' } }];
  const sent = []; let n = 0;
  await L.openRouterToolLoop({ model: 'm', maxTokens: 5, system: 'S', messages: msgs, toolset: [], maxToolCalls: 1, exec: async () => 'r',
    callRaw: async (p) => { sent.push(JSON.parse(JSON.stringify(p.messages))); return ++n === 1 ? reply('', 'tool_calls', tc) : reply('done'); } });
  assert.equal(JSON.stringify(msgs), before, 'the list and its entries unchanged');
  assert.deepEqual(sent[0], [{ role: 'system', content: 'S' }].concat(JSON.parse(before)));
  assert.equal(sent[1].length, 6, 'the loop\'s own turns go on its copy');
});

// infrastructure.21 Task 9: composeNudge — the desk writer's one ask to write after an empty reply with its reads spent.
const nudgeLoop = (replies, extra) => {
  const sent = []; let n = 0;
  const tcN = [{ id: 'n1', type: 'function', function: { name: 'canon_search', arguments: '{"query":"q"}' } }];
  return L.openRouterToolLoop(Object.assign({ model: 'm/x', maxTokens: 10, system: 'S', user: 'U', maxToolCalls: 1,
    toolset: [{ type: 'function', function: { name: 'canon_search', parameters: {} } }], exec: async () => 'found',
    callRaw: async (p) => { sent.push(JSON.parse(JSON.stringify(p))); const r = replies[n++]; return r === 'tool' ? reply('', 'tool_calls', tcN) : reply(r); } },
    extra || {})).then(r => ({ r, sent }));
};

test('composeNudge: reads spent and an empty reply -> asked once in its words, the next reply is the text', async () => {
  const { r, sent } = await nudgeLoop(['tool', '', 'the article'], { composeNudge: 'Write it now.' });
  assert.equal(r.text, 'the article');
  assert.equal(sent.length, 3);
  const last = sent[2].messages[sent[2].messages.length - 1];
  assert.deepEqual(last, { role: 'user', content: 'Write it now.' });
  assert.equal(sent[2].tools, undefined, 'no tools on the nudged turn');
});

test('composeNudge: a reply with text is returned at once, no nudge', async () => {
  const { r, sent } = await nudgeLoop(['tool', 'written first time'], { composeNudge: 'Write it now.' });
  assert.equal(r.text, 'written first time');
  assert.equal(sent.length, 2);
});

test('composeNudge: once only — a second empty reply returns empty', async () => {
  const { r, sent } = await nudgeLoop(['tool', '', '', 'never asked'], { composeNudge: 'Write it now.' });
  assert.equal(r.text, '');
  assert.equal(sent.length, 3);
});

test('no composeNudge: an empty reply after the reads returns empty, as before', async () => {
  const { r, sent } = await nudgeLoop(['tool', '', 'never asked']);
  assert.equal(r.text, '');
  assert.equal(sent.length, 2);
});

test('composeNudge (agy #1, #3): a late read is answered first, then the empty reply is nudged — the extra turn is what lets it answer', async () => {
  const { r, sent } = await nudgeLoop(['tool', 'tool', '', 'the article'],
    { composeNudge: 'Write it now.', answerLateToolCalls: 'No more reads.' });
  assert.equal(r.text, 'the article', 'four turns: one past the old maxCalls + 2 bound');
  assert.equal(sent.length, 4);
  const t2 = sent[2].messages; assert.equal(t2[t2.length - 1].role, 'tool', 'the late read gets the tool answer, not the nudge');
  assert.equal(t2[t2.length - 1].content, 'No more reads.');
  const t3 = sent[3].messages; assert.deepEqual(t3[t3.length - 1], { role: 'user', content: 'Write it now.' });
});

test('composeNudge (agy #2): an empty reply while reads are left is returned as is, no nudge', async () => {
  const { r, sent } = await nudgeLoop(['tool', '', 'never asked'], { composeNudge: 'Write it now.', maxToolCalls: 2 });
  assert.equal(r.text, '');
  assert.equal(sent.length, 2);
  assert.ok(sent[1].tools, 'reads were still on for that turn');
});
