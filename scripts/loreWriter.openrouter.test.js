#!/usr/bin/env node
'use strict';
// infrastructure.21 Task 13 — the lore writer on OpenRouter, proven offline: a stubbed global fetch, a stubbed
// child_process.execFileSync for query_ledger (no sheet read), a scratch quarantine folder. No network call.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'lore-openrouter-'));
process.env.LOREWRITER_QUARANTINE_DIR = scratch;
delete process.env.LOREWRITER_MODEL;
delete process.env.LOREWRITER_THINKING;

const cp = require('child_process');
const realExecFileSync = cp.execFileSync;
const ledgerCalls = [];
cp.execFileSync = (cmd, args, opts) => {
  if (cmd === 'node' && args && args[0] === 'scripts/queryLedger.js') {
    ledgerCalls.push(args.slice(1));
    return '{\n  "query": "citizen", "data": {"name": "NONCANON_TEST Person", "popid": "POP-99999"}}';
  }
  return realExecFileSync(cmd, args, opts);
};

const LW = require('./loreWriter');   // lib/env loads the real env file (override): fake keys are set after
process.env.OPENROUTER_API_KEY = 'shared-test-key';
process.env.OPENROUTER_KEY_W8 = 'w8-test-key';
delete process.env.OPENROUTER_KEY_TEST;
delete process.env.GODWORLD_OR_CLASS;
delete process.env.GEMINI_API_KEY;    // a missing Gemini key must not fail the run

let script = [];
const requests = [];
global.fetch = async (url, init) => {
  requests.push({ url, init, body: JSON.parse(init.body) });
  const next = script.shift();
  if (!next) throw new Error('stub: no scripted reply left');
  return { ok: next.status === 200, status: next.status, json: async () => next.json, text: async () => JSON.stringify(next.json) };
};
const reply = (message, finish) => ({ status: 200, json: { choices: [{ message: Object.assign({ role: 'assistant' }, message), finish_reason: finish || 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.0001 } } });

(async () => {
  try {
    assert.strictEqual(LW.LORE_MODEL, 'google/gemini-3.8-flash');
    assert.strictEqual(LW.THINKING_LEVEL, 'high');
    assert.strictEqual(LW.LORE_CLASS, 'W8');
    assert.strictEqual(LW.DEFAULT_QUARANTINE_DIR, '/root/GodWorld/output/lore-quarantine', 'the old quarantine path is the default');
    assert.strictEqual(LW.QUARANTINE_DIR, scratch);

    // (1)+(2) two-turn tool loop: query_ledger -> result -> write_file
    const piece = '# NONCANON_TEST piece\n\nBody.\n\nNAMES INDEX\nCITIZEN USAGE LOG\n';
    script = [
      reply({ content: null, tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'query_ledger', arguments: JSON.stringify({ entity_type: 'citizen', query: 'POP-99999' }) } }],
        reasoning_details: [{ type: 'reasoning.encrypted', data: 'sig-1' }] }, 'tool_calls'),
      reply({ content: null, tool_calls: [{ id: 'call_2', type: 'function', function: { name: 'write_file', arguments: JSON.stringify({ filename: 'NONCANON_TEST-piece.md', content: piece }) } }] }, 'tool_calls'),
      reply({ content: 'Filed.' }, 'stop'),
    ];
    const r1 = await LW.runLore('Write a NONCANON_TEST deep-dive with no subject id.');
    const first = requests[0];
    assert.strictEqual(first.url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.strictEqual(first.init.method, 'POST');
    assert.strictEqual(first.init.headers.Authorization, 'Bearer w8-test-key', 'the W8 class key');
    assert.ok(first.init.signal, 'every request carries the timeout signal');
    const b = first.body;
    assert.strictEqual(b.model, 'google/gemini-3.8-flash');
    assert.deepStrictEqual(b.reasoning, { effort: 'high' });
    assert.strictEqual(b.max_tokens, 32768);
    assert.strictEqual(b.user, 'godworld-W8');
    assert.strictEqual(b.messages[0].role, 'system');
    assert.strictEqual(b.messages[0].content, LW.SYSTEM_PROMPT);
    assert.match(b.messages[1].content, /^Write a NONCANON_TEST deep-dive[\s\S]*=== THE WORLD NOW/);
    assert.deepStrictEqual(b.tools.map((t) => t.function.name), LW.TOOLS.map((t) => t.name));
    for (const t of b.tools) {
      assert.strictEqual(t.type, 'function');
      assert.strictEqual(t.function.parameters.type, 'object');
      for (const p of Object.values(t.function.parameters.properties)) assert.ok(['string', 'number'].includes(p.type));
    }
    assert.deepStrictEqual(b.tools.find((t) => t.function.name === 'query_ledger').function.parameters.required, ['entity_type', 'query']);
    assert.deepStrictEqual(ledgerCalls, [['citizen', 'POP-99999']], 'query_ledger argv unchanged');
    const second = requests[1].body.messages;
    assert.strictEqual(second[2].role, 'assistant');
    assert.deepStrictEqual(second[2].reasoning_details, [{ type: 'reasoning.encrypted', data: 'sig-1' }], 'assistant message back whole');
    assert.strictEqual(second[3].role, 'tool');
    assert.strictEqual(second[3].tool_call_id, 'call_1');
    assert.match(second[3].content, /NONCANON_TEST Person/);
    assert.strictEqual(requests[2].body.messages[5].tool_call_id, 'call_2');
    assert.match(requests[2].body.messages[5].content, /^Wrote file: /);
    const expected = path.join(scratch, 'NONCANON_TEST-piece.md');
    assert.strictEqual(LW.clampToQuarantine('NONCANON_TEST-piece.md'), expected);
    assert.deepStrictEqual(r1.written, [expected]);
    assert.strictEqual(fs.readFileSync(expected, 'utf-8'), piece);
    assert.strictEqual(r1.wroteFile, true);
    assert.strictEqual(r1.autosavePath, null);
    assert.strictEqual(r1.iterations, 3);

    // (3) prose instead of write_file -> AUTOSAVE, as before
    requests.length = 0;
    const prose = 'NONCANON_TEST prose. '.repeat(40);
    script = [reply({ content: prose }, 'stop')];
    const r2 = await LW.runLore('NONCANON_TEST prose run');
    assert.strictEqual(r2.wroteFile, false);
    assert.strictEqual(path.dirname(r2.autosavePath), scratch);
    assert.match(path.basename(r2.autosavePath), /^AUTOSAVE-\d+-noncanon-test-prose-run\.md$/);
    const saved = fs.readFileSync(r2.autosavePath, 'utf-8');
    assert.ok(saved.startsWith('<!-- AUTOSAVE:') && saved.endsWith(prose));

    // reasoning is never rescued; a cut write_file is answered, not run
    requests.length = 0;
    script = [
      reply({ content: null, reasoning: 'x'.repeat(2000), tool_calls: [{ id: 'c', type: 'function', function: { name: 'write_file', arguments: '{"filename":"NONCANON_TEST-cut.md","content":"half' } }] }, 'length'),
      reply({ content: 'short' }, 'stop'),
    ];
    const r3 = await LW.runLore('NONCANON_TEST cut run');
    assert.strictEqual(r3.wroteFile, false);
    assert.strictEqual(r3.autosavePath, null);
    assert.ok(!fs.existsSync(path.join(scratch, 'NONCANON_TEST-cut.md')));
    assert.match(requests[1].body.messages[3].content, /^Error executing write_file: the arguments were not complete JSON/);

    // non-busy errors fail at once (the 12-04 403 shape); a 200 error body follows the same rule
    requests.length = 0;
    script = [{ status: 403, json: { error: { code: 403, message: 'NONCANON_TEST forbidden' } } }];
    await assert.rejects(LW.runLore('NONCANON_TEST 403'), /OpenRouter API Error: 403/);
    assert.strictEqual(requests.length, 1, 'no retry on a 403');
    script = [{ status: 200, json: { error: { code: 401, message: 'NONCANON_TEST no auth' } } }];
    await assert.rejects(LW.runLore('NONCANON_TEST 200-error'), /OpenRouter API Error: 401/);

    // class override and no key at all
    requests.length = 0;
    process.env.GODWORLD_OR_CLASS = 'TEST';
    script = [reply({ content: 'ok' }, 'stop')];
    await LW.runLore('NONCANON_TEST class run');
    assert.strictEqual(requests[0].init.headers.Authorization, 'Bearer shared-test-key');
    assert.strictEqual(requests[0].body.user, 'godworld-TEST');
    delete process.env.GODWORLD_OR_CLASS;
    delete process.env.OPENROUTER_API_KEY; delete process.env.OPENROUTER_KEY_W8;
    await assert.rejects(LW.runLore('NONCANON_TEST no key'), /OPENROUTER_API_KEY environment variable not set/);

    console.log('loreWriter openrouter tests: PASS');
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
