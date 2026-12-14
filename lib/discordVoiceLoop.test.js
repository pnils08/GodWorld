'use strict';
// infrastructure.21 Task 2 cut 3 (D12): lib/discordVoiceLoop.js — the Discord bot's turn, moved out of
// scripts/mags-discord-bot.js. The client is a stub (create is injected): no network, no model, no key used.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const V = require('./discordVoiceLoop');

const quiet = { info: () => {}, warn: () => {}, error: () => {} };
const TOOLS = [{ name: 'search_world', input_schema: { type: 'object' } }, { name: 'lookup_team', input_schema: { type: 'object' } }];
const msg = (content, stop) => ({ content, stop_reason: stop || 'end_turn', usage: { input_tokens: 5, output_tokens: 3 } });
const toolCall = (id, name) => ({ type: 'tool_use', id, name: name || 'lookup_team', input: { team: 'A\'s' } });
const thinking = (t) => ({ type: 'thinking', thinking: t, signature: 'sig' });
// a stub create that records each request as it was at the call (the loop's list grows after) and answers from a script
function stub(answer) {
  const sent = [];
  const create = async (opts) => { sent.push(JSON.parse(JSON.stringify(opts))); return answer(opts, sent.length - 1); };
  return { sent, create };
}
const base = (o) => Object.assign({ maxTokens: 1000, system: 'SYS', messages: [{ role: 'user', content: 'a fan: how are the A\'s?' }], tools: TOOLS,
  maxRounds: 4, runTool: async (tu) => 'result for ' + tu.name, log: quiet, label: 'T' }, o);

test('Mags: the requests are byte for byte as the bot built them before the move (BOT_MODEL, her shape, auto / none, the retry)', async () => {
  // Sonnet 5.5's shape (requestShapeFor): thinking between_tools. Every round asks for a tool, so the turn runs all four
  // rounds and the final one (tool_choice none) comes back tool-only -> the retry.
  const S = { thinking: { type: 'between_tools' } };
  const s = stub(() => msg([toolCall('t1')], 'tool_use'));
  const r = await V.voiceLoop(base({ model: 'anthropic/claude-sonnet-5.5', shape: S, create: s.create }));
  const u0 = { role: 'user', content: 'a fan: how are the A\'s?' };
  const asst = { role: 'assistant', content: [toolCall('t1')] };
  const res = { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'result for lookup_team' }] };
  // the old loop: { model, max_tokens, system, messages, tools } + thinking + tool_choice (auto on round 0, none on the last)
  const req = (messages, extra) => JSON.stringify(Object.assign({ model: 'anthropic/claude-sonnet-5.5', max_tokens: 1000, system: 'SYS', messages, tools: TOOLS, thinking: S.thinking }, extra));
  assert.equal(JSON.stringify(s.sent[0]), req([u0], { tool_choice: { type: 'auto' } }));
  assert.equal(JSON.stringify(s.sent[1]), req([u0, asst, res]));
  assert.equal(JSON.stringify(s.sent[2]), req([u0, asst, res, asst, res]));
  assert.equal(JSON.stringify(s.sent[3]), req([u0, asst, res, asst, res, asst, res], { tool_choice: { type: 'none' } }));
  // the retry: { model, max_tokens, system, messages + "Answer now" } + thinking, no tools
  assert.equal(JSON.stringify(s.sent[4]), JSON.stringify({ model: 'anthropic/claude-sonnet-5.5', max_tokens: 1000, system: 'SYS',
    messages: [u0, asst, res, asst, res, asst, res, { role: 'user', content: V.RETRY_LINE }], thinking: S.thinking }));
  assert.equal(s.sent.length, 5);
  assert.equal(r.text, '');
});

test('source: the bot runs Mags on BOT_MODEL, her shape and her client; a citizen channel on its own models and the W2 client', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'mags-discord-bot.js'), 'utf8');
  assert.match(src, /: await voiceLoop\.voiceLoop\(Object\.assign\(turn, \{ model: BOT_MODEL, shape: requestShapeFor\(BOT_MODEL\), create: function \(opts\) \{ return claude\.messages\.create\(opts\); \} \}\)\);/);
  assert.match(src, /\? await voiceLoop\.citizenTurn\(Object\.assign\(turn, \{ models: citizenModel\.modelsFor\(provider\.id\), create: citizenCreate\(\), shapeFor: requestShapeFor \}\)\)/);
  assert.match(src, /keyFor\('W2'\), baseURL: 'https:\/\/openrouter\.ai\/api' \}\), 'W2'\)/);
  assert.match(src, /if \(!require\('\.\.\/lib\/orKey'\)\.keyFor\('W2'\)\)/, 'main checks the W2 key when a citizen channel is set');
  // Mags's client and model lines are as they were
  assert.match(src, /const claude = BOT_PROVIDER === 'anthropic'\n  \? new Anthropic\(\{ apiKey: process\.env\.ANTHROPIC_API_KEY \}\)\n  : require\('\.\.\/lib\/orKey'\)\.tagClient\(new Anthropic\(\{ apiKey: require\('\.\.\/lib\/orKey'\)\.keyFor\('W8'\), baseURL: 'https:\/\/openrouter\.ai\/api' \}\), 'W8'\);/);
});

test('the reply is the text blocks only; thinking blocks never reach it, and ride back unchanged on a tool round', async () => {
  const s = stub((o, i) => i === 0 ? msg([thinking('should I look?'), toolCall('t1')], 'tool_use') : msg([thinking('the record is empty'), { type: 'text', text: 'Rough week, honestly.' }]));
  const r = await V.voiceLoop(base({ model: 'z-ai/glm-5.3-flash', shape: {}, create: s.create }));
  assert.equal(r.text, 'Rough week, honestly.');
  assert.ok(!/record is empty|should I look/.test(r.text));
  assert.deepEqual(s.sent[1].messages[1], { role: 'assistant', content: [thinking('should I look?'), toolCall('t1')] }, 'the model\'s own blocks, thinking included');
  assert.ok(!('thinking' in s.sent[0]), 'no thinking field sent for a model with no shape (GLM, as the probe ran it)');
});

test('HY4\'s case: a final round that comes back with only a tool call is empty -> the retry, on the same model (not BOT_MODEL)', async () => {
  const s = stub((o) => (o.tools ? msg([thinking('t'), toolCall('t' + Math.random())], 'tool_use') : msg([thinking('t'), { type: 'text', text: 'Pulled the record, came back empty.' }])));
  const r = await V.citizenTurn(base({ models: ['tencent/hy4-flash', 'z-ai/glm-5.3-flash'], shapeFor: () => ({}), create: s.create }));
  assert.equal(s.sent.length, 5, 'four rounds, then the retry');
  assert.deepEqual(s.sent[3].tool_choice, { type: 'none' });
  const retry = s.sent[4];
  assert.equal(retry.model, 'tencent/hy4-flash'); assert.ok(!('tools' in retry));
  assert.equal(retry.messages[retry.messages.length - 1].content, V.RETRY_LINE);
  assert.equal(r.text, 'Pulled the record, came back empty.'); assert.equal(r.model, 'tencent/hy4-flash');
  assert.ok(s.sent.every((q) => q.model === 'tencent/hy4-flash'), 'the second model was never asked');
});

test('the first model failing (not a key limit) runs the whole turn once on the second; a key limit stops', async () => {
  const s = stub((o) => { if (o.model === 'z-ai/glm-5.3-flash') throw new Error('upstream 502'); return msg([{ type: 'text', text: 'From HY4.' }]); });
  const warns = [];
  const r = await V.citizenTurn(base({ models: ['z-ai/glm-5.3-flash', 'tencent/hy4-flash'], shapeFor: () => ({}), create: s.create, log: { info() {}, warn: (m) => warns.push(m) } }));
  assert.deepEqual(s.sent.map((q) => q.model), ['z-ai/glm-5.3-flash', 'tencent/hy4-flash']);
  assert.equal(r.model, 'tencent/hy4-flash'); assert.equal(r.text, 'From HY4.');
  assert.deepEqual(s.sent[1].messages, [{ role: 'user', content: 'a fan: how are the A\'s?' }], 'the second model starts the turn from the caller\'s messages');
  assert.ok(warns.some((w) => /runs once on tencent\/hy4-flash/.test(w)));
  const k = stub(() => { throw new Error('Key limit exceeded'); });
  await assert.rejects(V.citizenTurn(base({ models: ['z-ai/glm-5.3-flash', 'tencent/hy4-flash'], shapeFor: () => ({}), create: k.create })), /Key limit/);
  assert.equal(k.sent.length, 1);
  // the second failing too ends the turn (the bot answers with its in-character error)
  const both = stub(() => { throw new Error('down'); });
  await assert.rejects(V.citizenTurn(base({ models: ['a/x', 'b/y'], shapeFor: () => ({}), create: both.create })), /down/);
  assert.equal(both.sent.length, 2);
});

test('agy cut-3 #1: a citizen turn with no text even after the retry goes to the second model; both empty throws (never an empty reply)', async () => {
  // GLM answers with thinking only, every round and on the retry; HY4 answers in words
  const s = stub((o) => (o.model === 'z-ai/glm-5.3-flash' ? msg([thinking('...')]) : msg([{ type: 'text', text: 'From HY4.' }])));
  const r = await V.citizenTurn(base({ models: ['z-ai/glm-5.3-flash', 'tencent/hy4-flash'], shapeFor: () => ({}), create: s.create }));
  assert.equal(r.model, 'tencent/hy4-flash'); assert.equal(r.text, 'From HY4.');
  assert.ok(s.sent.some((q) => q.model === 'z-ai/glm-5.3-flash') && s.sent[s.sent.length - 1].model === 'tencent/hy4-flash');
  const empty = stub(() => msg([thinking('...')]));
  await assert.rejects(V.citizenTurn(base({ models: ['a/x', 'b/y'], shapeFor: () => ({}), create: empty.create })), /empty reply from b\/y/);
});

test('a "reasoning is mandatory" refusal: the same model again with the D12 budget shape, kept for the turn', async () => {
  const s = stub((o, i) => {
    if (!o.thinking) { const e = new Error('400 Reasoning is mandatory for this endpoint and cannot be disabled.'); e.status = 400; throw e; }
    return i === 1 ? msg([toolCall('t1')], 'tool_use') : msg([thinking('x'), { type: 'text', text: 'Answer.' }]);
  });
  const r = await V.citizenTurn(base({ models: ['z-ai/glm-5.3-flash', 'tencent/hy4-flash'], shapeFor: () => ({}), create: s.create }));
  assert.equal(r.model, 'z-ai/glm-5.3-flash'); assert.equal(r.text, 'Answer.');
  assert.ok(!('thinking' in s.sent[0]));
  for (const q of s.sent.slice(1)) {
    assert.equal(q.model, 'z-ai/glm-5.3-flash');
    assert.deepEqual(q.thinking, { type: 'enabled', budget_tokens: V.REASONING_ROOM });
    assert.equal(q.max_tokens, 1000 + V.REASONING_ROOM, 'the budget sits under a max_tokens raised past it');
  }
  assert.equal(s.sent.length, 3);
});

test('the caller\'s messages list is never changed', async () => {
  const messages = [{ role: 'user', content: 'hi' }];
  const s = stub((o, i) => i === 0 ? msg([toolCall('t1')], 'tool_use') : msg([{ type: 'text', text: 'ok' }]));
  await V.voiceLoop(base({ model: 'm/x', shape: {}, create: s.create, messages }));
  assert.deepEqual(messages, [{ role: 'user', content: 'hi' }]);
});
