'use strict';
// infrastructure.21 Task 2 cut 1 (D1–D4, D8): lib/citizenVoiceCall.js speak — the wake's voice call, moved out of
// scripts/citizen-wake.js. The raw call is injected (callRaw) or https.request replaced: no network, no model, no key,
// no memory read (the memory executor is replaced where a search runs).
const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('https');
const { EventEmitter } = require('events');
const memTool = require('./citizenMemoryTool');
const citizenModel = require('./citizenModel');
const V = require('./citizenVoiceCall');

const reply = (content, finish, extra) => Object.assign({ choices: [{ message: Object.assign({ role: 'assistant', content }, extra && extra.message), finish_reason: finish || 'stop' }],
  usage: Object.assign({ prompt_tokens: 7, completion_tokens: 5 }, extra && extra.usage) });
const err = (message, code) => Object.assign(new Error('OpenRouter: ' + message), code ? { code } : {});
function fakeClock() {
  let t = 5000000; const sleeps = [];
  return { now: () => t, sleep: async (ms) => { sleeps.push(ms); t += ms; }, advance: (ms) => { t += ms; }, sleeps };
}
const base = (o) => Object.assign({ popId: 'POP-00001', system: 'S', user: 'U', maxTokens: 400, temperature: 0.85, memory: false, models: ['m/a', 'm/b'], cls: 'W2' }, o);

// ---- the wake's request, byte for byte as main's voiceOnce sent it (scripts/citizen-wake.js before the move:
// dw.openRouterToolLoop({ cls: 'W1', model, system, user, toolset: [memTool.TOOL], exec, maxToolCalls: 3, keepResults: true,
// resultCap: 4000, timeoutMs: 120000, answerLateToolCalls: 'No more searching this time.', ...modelSettings(model, cap),
// body: Object.assign({ temperature: 0.85 }, settings.body) }) — pinned as literals, not rebuilt from the code under test.
const TOOL_JSON = '{"type":"function","function":{"name":"search_my_memory","description":"Search your own memory: what you have thought, said and written down before. Only your own memory.","parameters":{"type":"object","properties":{"query":{"type":"string","description":"what you are trying to remember, in your own words"}},"required":["query"]}}}';
const WAKE_BODY = (model, maxTokens, reasoning) => '{"user":"godworld-W1","model":"' + model + '","max_tokens":' + maxTokens +
  ',"messages":[{"role":"system","content":"S"},{"role":"user","content":"U"}],"temperature":0.85,"reasoning":' + reasoning + ',"tools":[' + TOOL_JSON + ']}';

function stubHttps(replies) {
  const real = https.request; const sent = [], idle = [];
  let n = 0;
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    req.setTimeout = (ms) => idle.push(ms); req.destroy = () => {};
    req.write = (p) => sent.push(p);
    req.end = () => { const r = replies[n++]; setImmediate(() => { const res = new EventEmitter(); res.statusCode = r.status || 200; cb(res); res.emit('data', JSON.stringify(r.body)); res.emit('end'); }); };
    return req;
  };
  return { sent, idle, restore: () => { https.request = real; } };
}
const wakeCall = (log) => V.speak({ popId: 'POP-00001', system: 'S', user: 'U', maxTokens: 400, temperature: 0.85, memory: true, models: ['m/a', 'm/b'], cls: 'W1', timeoutMs: 120000, busyWaitsMs: [], log });

test('citizen-wake parity: the wake\'s call sends the same request as before the move (class W1, the memory tool, reasoning off, 0.85, the 120 s idle timer)', async () => {
  const saved = process.env.GODWORLD_OR_CLASS; delete process.env.GODWORLD_OR_CLASS;
  const h = stubHttps([{ body: reply('a reflection') }]);
  try {
    const r = await wakeCall();
    assert.equal(h.sent[0], WAKE_BODY('m/a', 400, '{"enabled":false}'));
    assert.deepEqual(h.idle, [120000]);
    assert.deepEqual({ text: r.text, model: r.model, searches: r.searches, finish: r.finish }, { text: 'a reflection', model: 'm/a', searches: [], finish: 'stop' });
    assert.deepEqual(r.usage, { prompt: 7, completion: 5, reasoning: 0, billedUsd: null });
  } finally { h.restore(); if (saved != null) process.env.GODWORLD_OR_CLASS = saved; }
});

test('citizen-wake parity: "Reasoning is mandatory" asks the same model again with the 800 room, as before the move', async () => {
  const saved = process.env.GODWORLD_OR_CLASS; delete process.env.GODWORLD_OR_CLASS;
  const h = stubHttps([{ status: 400, body: { error: { code: 400, message: 'Reasoning is mandatory for this endpoint and cannot be disabled.' } } }, { body: reply('thought through') }]);
  try {
    const r = await wakeCall();
    assert.equal(h.sent.length, 2);
    assert.equal(h.sent[1], WAKE_BODY('m/a', 1200, '{"max_tokens":800,"exclude":true}'));
    assert.equal(r.model, 'm/a'); assert.equal(r.text, 'thought through');
  } finally { h.restore(); if (saved != null) process.env.GODWORLD_OR_CLASS = saved; }
});

test('citizen-wake parity: the wake has no busy waits — a 429 goes to the second model after 5 s, logged as before', async () => {
  const c = fakeClock(); const seen = [], logs = [];
  const r = await V.speak(base({ cls: 'W1', memory: false, busyWaitsMs: [], log: (m) => logs.push(m), now: c.now, sleep: c.sleep,
    callRaw: async (p) => { seen.push(p.model); if (seen.length === 1) throw err('rate limited', 429); return reply('ok'); } }));
  assert.deepEqual(seen, ['m/a', 'm/b']); assert.deepEqual(c.sleeps, [5000]);
  assert.equal(logs[0], 'voice retry on m/b after: OpenRouter: rate limited');
  assert.equal(r.model, 'm/b');
});

test('D2: the first model fails -> the second, once; the second failing ends the call', async () => {
  const c = fakeClock(); const seen = [];
  const e = await V.speak(base({ now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); throw err('provider error'); } })).catch((x) => x);
  assert.deepEqual(seen, ['m/a', 'm/b']); assert.match(e.message, /provider error/);
});

test('D2: a key limit does not fall to the second model', async () => {
  const seen = [];
  const e = await V.speak(base({ callRaw: async (p) => { seen.push(p.model); throw err('Key limit exceeded (daily)', 403); } })).catch((x) => x);
  assert.deepEqual(seen, ['m/a']); assert.match(e.message, /Key limit/);
});

test('D2: an empty reply is a failure -> the second model', async () => {
  const c = fakeClock(); const seen = [];
  const r = await V.speak(base({ now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); return seen.length === 1 ? reply('  ') : reply('words'); } }));
  assert.deepEqual(seen, ['m/a', 'm/b']); assert.equal(r.text, 'words');
});

test('D2: no models named -> the citizen\'s own pair from lib/citizenModel', async () => {
  const c = fakeClock(); const seen = [];
  await V.speak(base({ models: undefined, popId: 'POP-00123', now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); if (seen.length === 1) throw err('down'); return reply('x'); } }));
  assert.deepEqual(seen, citizenModel.modelsFor('POP-00123'));
});

test('D3: "Reasoning is mandatory" -> the same model with the 800 room, reasoning kept out of the reply', async () => {
  const sent = [];
  const r = await V.speak(base({ callRaw: async (p) => {
    sent.push(p);
    if (sent.length === 1) throw err('Reasoning is mandatory for this endpoint', 400);
    return reply('the answer', 'stop', { message: { reasoning: 'hidden thoughts' }, usage: { completion_tokens: 600, completion_tokens_details: { reasoning_tokens: 560 } } });
  } }));
  assert.deepEqual(sent.map((p) => p.model), ['m/a', 'm/a'], 'the same model, not the second');
  assert.deepEqual(sent[0].reasoning, { enabled: false });
  assert.equal(sent[1].max_tokens, 400 + memTool.REASONING_ROOM);
  assert.deepEqual(sent[1].reasoning, { max_tokens: 800, exclude: true });
  assert.equal(r.text, 'the answer'); assert.ok(!/hidden/.test(r.text));
  assert.equal(r.usage.reasoning, 560);
});

test('D3: the cap is read off finish_reason, never off completion_tokens', async () => {
  const logs = [];
  const r1 = await V.speak(base({ log: (m) => logs.push(m), callRaw: async () => reply('cut mid', 'length', { usage: { completion_tokens: 120 } }) }));
  assert.equal(r1.finish, 'length'); assert.deepEqual(logs, ['voice: the reply reached the token cap (400)']);
  logs.length = 0;
  const r2 = await V.speak(base({ log: (m) => logs.push(m), callRaw: async () => reply('whole', 'stop', { usage: { completion_tokens: 1100 } }) }));
  assert.equal(r2.finish, 'stop'); assert.deepEqual(logs, [], 'tokens past the cap (reasoning counted) are not a cap hit');
});

test('D4: busy refusals wait 5 s then 15 s on the same model by default (no deadline)', async () => {
  const c = fakeClock(); const seen = [];
  const r = await V.speak(base({ now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); if (seen.length < 3) throw err('busy', seen.length === 1 ? 429 : 503); return reply('ok'); } }));
  assert.deepEqual(seen, ['m/a', 'm/a', 'm/a']); assert.deepEqual(c.sleeps, [5000, 15000]); assert.equal(r.model, 'm/a');
});

test('D4: busy waits are cut by the deadline, the pause is cut to what is left, and past the deadline no second model starts', async () => {
  const c = fakeClock(); const seen = [];
  const e = await V.speak(base({ deadlineMs: 10000, now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); throw err('busy', 429); } })).catch((x) => x);
  // 5 s wait fits (10 s left); the 15 s wait does not (5 s left) -> the refusal stands; the pause is cut to the 5 s left;
  // the deadline is then reached and the second model never starts
  assert.deepEqual(seen, ['m/a', 'm/a']); assert.deepEqual(c.sleeps, [5000, 5000]);
  assert.equal(e.name, 'TimeoutError'); assert.equal(e.message, 'voice: no answer within 10 s');
});

test('D4: a first model that used up the deadline gets no second model', async () => {
  const c = fakeClock(); const seen = [];
  const e = await V.speak(base({ deadlineMs: 90000, now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); c.advance(91000); throw err('upstream error'); } })).catch((x) => x);
  assert.deepEqual(seen, ['m/a']); assert.equal(e.name, 'TimeoutError'); assert.deepEqual(c.sleeps, []);
});

test('D4: a call cut off by the deadline is never retried, on either model', async () => {
  const c = fakeClock(); const seen = [];
  const e = await V.speak(base({ deadlineMs: 90000, now: c.now, sleep: c.sleep, callRaw: async (p) => { seen.push(p.model); const x = new Error('OpenRouter: the call ran past its deadline'); x.deadline = true; x.name = 'TimeoutError'; throw x; } })).catch((x) => x);
  assert.deepEqual(seen, ['m/a']); assert.equal(e.message, 'voice: no answer within 90 s');
});

test('D4: no memory search with under 30 s left — answered as spent, and the reply is still asked for', async () => {
  const realExec = memTool.executor; let ran = 0;
  memTool.executor = () => async () => { ran++; return 'remembered'; };
  try {
    const c = fakeClock(); const sent = [];
    const tc = [{ id: 't1', type: 'function', function: { name: 'search_my_memory', arguments: '{"query":"the game"}' } }];
    const r = await V.speak(base({ memory: true, deadlineMs: 40000, now: c.now, sleep: c.sleep, callRaw: async (p) => {
      sent.push(JSON.parse(JSON.stringify(p))); c.advance(15000);
      return sent.length === 1 ? reply('', 'tool_calls', { message: { tool_calls: tc } }) : reply('from what I have');
    } }));
    assert.equal(ran, 0, 'no search started with 25 s left');
    assert.equal(sent[1].messages[sent[1].messages.length - 1].content, memTool.LAST_LINE);
    assert.ok(!('tools' in sent[1]));
    assert.deepEqual(r.searches, [], 'a search answered as spent is not a search');
    assert.equal(r.text, 'from what I have');
    // with time the search runs and is reported
    const c2 = fakeClock(); let n = 0;
    const r2 = await V.speak(base({ memory: true, deadlineMs: 90000, now: c2.now, sleep: c2.sleep, callRaw: async () => (++n === 1 ? reply('', 'tool_calls', { message: { tool_calls: tc } }) : reply('ok')) }));
    assert.equal(ran, 1); assert.equal(r2.searches.length, 1); assert.equal(r2.searches[0].input.query, 'the game');
  } finally { memTool.executor = realExec; }
});

test('D8: a messages list is sent after the system prompt and never changed', async () => {
  const msgs = [{ role: 'user', content: '(You speak first.)' }, { role: 'assistant', content: 'Hey.' }, { role: 'user', content: 'Hi back.' }];
  const before = JSON.stringify(msgs); const sent = [];
  await V.speak(base({ user: undefined, messages: msgs, callRaw: async (p) => { sent.push(JSON.parse(JSON.stringify(p))); return reply('turn'); } }));
  assert.equal(JSON.stringify(msgs), before);
  assert.deepEqual(sent[0].messages, [{ role: 'system', content: 'S' }].concat(JSON.parse(before)));
});

test('D8: a speaker who is not a citizen needs a named model, and never gets a memory search', async () => {
  await assert.rejects(V.speak(base({ popId: '_journalist', models: undefined, callRaw: async () => reply('x') })), /not a citizen and no model was named/);
  await assert.rejects(V.speak(base({ popId: '_journalist', memory: true, callRaw: async () => reply('x') })), /memory search is bound to a citizen/);
  const sent = [];
  await V.speak(base({ popId: '_journalist', memory: false, models: ['r/x', 'r/x'], callRaw: async (p) => { sent.push(p); return reply('a question?'); } }));
  assert.equal(sent[0].model, 'r/x'); assert.ok(!('tools' in sent[0]));
});

test('memory off: no tools offered; the temperature is the caller\'s (the evidence-bound 0.25)', async () => {
  const sent = [];
  await V.speak(base({ memory: false, temperature: 0.25, callRaw: async (p) => { sent.push(p); return reply('{"answer":"quote"}'); } }));
  assert.ok(!('tools' in sent[0])); assert.equal(sent[0].temperature, 0.25); assert.equal(sent[0].max_tokens, 400);
});
