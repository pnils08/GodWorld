'use strict';
// infrastructure.21 Task 2 cut 1 (D8, D11): scripts/citizen-exchange.js — each citizen turn on the speaker's own model
// through lib/citizenVoiceCall speak, memory bound to the speaker; the street interview's reporter on a reporter model with
// no memory search. The run itself is the entry point's only; the turn loop is required here. The raw call is injected
// through a speak wrapper: no network, no model, no key, nothing written.
const test = require('node:test');
const assert = require('node:assert/strict');
const citizenModel = require('../lib/citizenModel');
const { speak } = require('../lib/citizenVoiceCall');
const X = require('./citizen-exchange');

const reply = (content) => ({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { prompt_tokens: 4, completion_tokens: 3 } });
const quiet = () => {};

test('a street interview: the reporter turns on the reporter model with no search, the citizen\'s on their own model with their search', async () => {
  const sent = [], asked = [];
  const deps = { log: quiet, speak: (o) => { asked.push({ popId: o.popId, memory: o.memory, models: o.models, cls: o.cls, maxTokens: o.maxTokens, messages: JSON.stringify(o.messages) });
    return speak(Object.assign({}, o, { callRaw: async (p) => { sent.push(p); return reply('turn ' + sent.length); } })); } };
  const speakers = [
    { id: '_journalist', name: 'A Reporter', system: 'J', frame: 'ask', opener: '(Open the interview with your first question.)' },
    { id: 'POP-00077', name: 'Ana Ruiz', system: 'C', frame: 'answer' },
  ];
  const t = await X.runExchange(speakers, 4, 220, deps);
  assert.equal(t.length, 4);
  const pop = citizenModel.modelsFor('POP-00077')[0];
  assert.deepEqual(sent.map((p) => p.model), [X.REPORTER_TURN_MODEL, pop, X.REPORTER_TURN_MODEL, pop]);
  assert.deepEqual(sent.map((p) => 'tools' in p), [false, true, false, true], 'only the citizen\'s turns offer the memory search');
  assert.deepEqual(asked.map((a) => a.memory), [false, true, false, true]);
  assert.ok(asked.every((a) => a.cls === 'W2' && a.maxTokens === 220), 'billed W2; the turn length the format passed');
  assert.deepEqual(asked[0].models, [X.REPORTER_TURN_MODEL, X.REPORTER_TURN_MODEL]);
  assert.equal(asked[1].models, undefined, 'a citizen is never handed a model: their own pair');
  assert.deepEqual(t.map((x) => x.model), [X.REPORTER_TURN_MODEL, pop, X.REPORTER_TURN_MODEL, pop], 'each turn carries its model (D11)');
  assert.equal(X.modelsOf(t, 'POP-00077'), pop);
  // each speaker's view of the transcript, as before: own lines as assistant turns
  assert.deepEqual(JSON.parse(asked[3].messages), [{ role: 'user', content: 'turn 1' }, { role: 'assistant', content: 'turn 2' }, { role: 'user', content: 'turn 3' }]);
});

test('a conversation: both speakers on their own models, the second model on a failure, turn lengths as passed', async () => {
  const seen = [];
  const deps = { log: quiet, speak: (o) => speak(Object.assign({}, o, { sleep: async () => {}, callRaw: async (p) => {
    seen.push(p.model);
    if (seen.length === 1) throw new Error('OpenRouter: provider error');   // POP-00010's first model, on the first turn
    return reply('line');
  } })) };
  const t = await X.runExchange([
    { id: 'POP-00010', name: 'A', system: 'a', frame: 'f', opener: '(start)' },
    { id: 'POP-00011', name: 'B', system: 'b', frame: 'f' },
  ], 2, 200, deps);
  const [a1, a2] = citizenModel.modelsFor('POP-00010');
  assert.equal(t[0].model, a2, 'POP-00010 answered on the second model after the first failed');
  assert.equal(t[1].model, citizenModel.modelsFor('POP-00011')[0]);
  assert.deepEqual(seen.slice(0, 2), [a1, a2]);
});

test('a turn that fails on both models ends the exchange (throws), as before', async () => {
  const deps = { log: quiet, speak: (o) => speak(Object.assign({}, o, { sleep: async () => {}, callRaw: async () => { throw new Error('OpenRouter: down'); } })) };
  await assert.rejects(X.runExchange([{ id: 'POP-00010', name: 'A', system: 'a', frame: 'f' }, { id: 'POP-00011', name: 'B', system: 'b', frame: 'f' }], 2, 200, deps), /down/);
});
