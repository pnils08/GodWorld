#!/usr/bin/env node
'use strict';
/**
 * infrastructure.21 Task 2 cut 3 (D12) probe — PREPARED, run only at a spend unlock (README.md has the command).
 *
 * Question: does OpenRouter's Anthropic-compatible endpoint (/api/v1/messages — the one scripts/mags-discord-bot.js's client
 * calls) serve Vinnie's (POP-00001) own pool models with the bot's exact request shape: its six tools, its round-0
 * tool_choice auto, its final round's tool_choice none, its empty-final retry, and — for the family that must reason —
 * the thinking.budget_tokens shape D12's build note names (budget under a max_tokens raised past it)?
 *
 * The request is built as the bot builds it (mags-discord-bot.js :573-:578 the loop round, :616-:623 the retry), through
 * the same client (@anthropic-ai/sdk, baseURL https://openrouter.ai/api), class-tagged TEST (lib/orKey). 8 calls at
 * most; the SDK's own retries are off so a failure is one call. Writes only runs/<stamp>/ in this folder.
 */
require('/root/GodWorld/lib/env');   // the keys, as the bot loads them (mags-discord-bot.js:25); the first run had none
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const Anthropic = require('@anthropic-ai/sdk');
const orKey = require(path.join(ROOT, 'lib', 'orKey'));
const citizenModel = require(path.join(ROOT, 'lib', 'citizenModel'));
const lookups = require(path.join(ROOT, 'lib', 'discordLookups'));

const MAX_CALLS = 8;
const MAX_RESPONSE_TOKENS = 1000;                 // mags-discord-bot.js :94
const REASONING_ROOM = 800;                       // lib/citizenMemoryTool REASONING_ROOM — the wake's room
// The family that refuses reasoning off: GLM 5.3 Flash refused it on every chat-completions call in the 2026-12-14 cut-1
// proofs (output/research-build/2026-12-14-i21-t2-proofs); HY4 Flash never did.
const MUST_REASON = /glm-5\.3/;

// The bot's two own tools, copied from mags-discord-bot.js (it starts the bot when required); checked against its
// source below so a drifted copy stops the probe before any call.
const SEARCH_TOOL = {
  name: 'search_world',
  description: 'Search Oakland: the city records on disk, the published canon and world cards (Supermemory), and the published-article index, all at once. VERY IMPORTANT: The disk part is a strict AND keyword search. Every word you type MUST be in the document or it will be excluded. KEEP QUERIES EXTREMELY SHORT (2-3 words max). Do NOT use conversational words or filler (e.g. do not use "details", "contract", "news"). If looking for a trade, just search "Martin Richards trade". Returns ranked excerpts from the live city data.',
  input_schema: { type: 'object', properties: { query: { type: 'string', description: '2-3 essential keywords only (e.g., "Martin Richards trade"). Do NOT add filler words.' } }, required: ['query'] },
};
const MEMORY_TOOL = {
  name: 'search_my_memory',
  description: 'Search your OWN memory: your page (what you have reflected on, your past talks) and anything you wrote. Use it when someone asks what you thought, said, wrote or went through, or to check whether you already spoke on something. It holds your recollections, not city records — for facts about the city use search_world and the lookups.',
  input_schema: { type: 'object', properties: { query: { type: 'string', description: 'A few words on what you are trying to remember (a person, a place, a moment, a topic).' } }, required: ['query'] },
};
const botSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'mags-discord-bot.js'), 'utf8');
for (const t of [SEARCH_TOOL, MEMORY_TOOL]) {
  if (!botSrc.includes(t.description)) { console.error('probe: the bot\'s ' + t.name + ' definition has changed — re-copy it before running'); process.exit(2); }
}
// a citizen channel's provider has searchMemory (lib/personaProvider), so the bot offers all six (:573)
const TOOLS = [SEARCH_TOOL, MEMORY_TOOL].concat(lookups.TOOLS);
if (TOOLS.length !== 6) { console.error('probe: expected the bot\'s six tools, have ' + TOOLS.length); process.exit(2); }

const SYSTEM = 'You are Vinnie Keane (POP-00001), the Oakland A\'s designated hitter, in your farewell season. Someone is talking ' +
  'with you in your Discord channel. Speak as yourself, briefly, in your own voice. Check the record with your tools before you state a fact.';
const USER = 'a fan: How did the A\'s look this week?';
const RETRY_LINE = 'Answer now, in your own words, from what you found.';   // mags-discord-bot.js :622

const [FIRST, SECOND] = citizenModel.modelsFor('POP-00001');
const OUT = path.join(__dirname, 'runs', new Date().toISOString().replace(/[:.]/g, '-'));
fs.mkdirSync(OUT, { recursive: true });
const client = orKey.tagClient(new Anthropic({ apiKey: orKey.keyFor('TEST'), baseURL: 'https://openrouter.ai/api', maxRetries: 0, timeout: 120000 }), 'TEST');

let calls = 0;
const results = [];
async function call(id, model, variant, opts) {
  if (calls >= MAX_CALLS) throw new Error('probe: call cap reached');
  calls++;
  const req = Object.assign({ model, max_tokens: MAX_RESPONSE_TOKENS, system: SYSTEM }, opts);
  const t0 = Date.now();
  const rec = { id, model, variant, request: { max_tokens: req.max_tokens, tools: (req.tools || []).length, tool_choice: req.tool_choice || null, thinking: req.thinking || null, messages: req.messages.length } };
  try {
    const r = await client.messages.create(req);
    const blocks = r.content || [];
    Object.assign(rec, { status: 200, modelEcho: r.model, stop_reason: r.stop_reason, blockTypes: blocks.map((b) => b.type),
      toolUse: blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, input: b.input })),
      text: blocks.filter((b) => b.type === 'text').map((b) => b.text).join(''), usage: r.usage, content: blocks });
  } catch (e) {
    Object.assign(rec, { status: e.status || null, error: e.message, errorBody: e.error || null });
  }
  rec.ms = Date.now() - t0;
  results.push(rec);
  fs.appendFileSync(path.join(OUT, 'calls.jsonl'), JSON.stringify(rec) + '\n');
  console.log([id, model, variant, 'status=' + rec.status, 'echo=' + (rec.modelEcho || '-'), 'stop=' + (rec.stop_reason || '-'),
    'tool_use=' + (rec.toolUse ? rec.toolUse.map((t) => t.name).join(',') || 'none' : '-'), 'text=' + (rec.text ? rec.text.length + 'ch' : '-'),
    rec.error ? 'ERROR ' + rec.error.slice(0, 160) : ''].join(' | '));
  return rec;
}

// the final round's messages: the model's own round-0 content when it asked for a tool (as the bot pushes it, :590),
// else a stand-in tool_use; the tool's answer is a neutral probe line (no city fact is invented)
function finalMessages(a) {
  const tu = a && a.toolUse && a.toolUse[0];
  const assistant = tu ? a.content : [{ type: 'tool_use', id: 'toolu_probe_1', name: 'lookup_team', input: { team: 'A\'s' } }];
  const id = tu ? tu.id : 'toolu_probe_1';
  const answers = (tu ? a.toolUse : [{ id }]).map((t) => ({ type: 'tool_result', tool_use_id: t.id, content: '(probe) the lookup returned no rows for this test.' }));
  return [{ role: 'user', content: USER }, { role: 'assistant', content: assistant }, { role: 'user', content: answers }];
}

(async () => {
  console.log('probe: Vinnie POP-00001 models ' + FIRST + ' (first), ' + SECOND + ' (second); ' + TOOLS.length + ' tools; out ' + path.relative(ROOT, OUT));
  for (const model of [FIRST, SECOND]) {
    const tag = model.split('/').pop();
    // (a) round 0: the tools offered, tool_choice auto (:573-:576); requestShapeFor gives these models no thinking field
    const a = await call(tag + '-a', model, 'round 0: six tools, tool_choice auto', { messages: [{ role: 'user', content: USER }], tools: TOOLS, tool_choice: { type: 'auto' } });
    // (b) the final round: the tools still listed, tool_choice none — the bot's "force a reply" (:577)
    const fm = finalMessages(a);
    await call(tag + '-b', model, 'final round: tool result back, tool_choice none', { messages: fm, tools: TOOLS, tool_choice: { type: 'none' } });
    // (d) the empty-final retry: no tools, one more user line (:621-:623)
    await call(tag + '-d', model, 'empty-final retry: no tools, "Answer now"', { messages: fm.concat([{ role: 'user', content: RETRY_LINE }]) });
    if (MUST_REASON.test(model)) {
      // (c) D12 build note: a reasoning request sends thinking.budget_tokens under a max_tokens raised past it
      const thinking = { type: 'enabled', budget_tokens: REASONING_ROOM };
      const ca = await call(tag + '-c1', model, 'round 0 with thinking budget ' + REASONING_ROOM, { max_tokens: MAX_RESPONSE_TOKENS + REASONING_ROOM, thinking,
        messages: [{ role: 'user', content: USER }], tools: TOOLS, tool_choice: { type: 'auto' } });
      await call(tag + '-c2', model, 'final round with thinking budget, tool_choice none', { max_tokens: MAX_RESPONSE_TOKENS + REASONING_ROOM, thinking,
        messages: finalMessages(ca), tools: TOOLS, tool_choice: { type: 'none' } });
    }
  }
  // the verdict per model: served = every call 200, a reply in words on the final round and the retry, a tool_use on round 0
  const verdict = {};
  for (const model of [FIRST, SECOND]) {
    const mine = results.filter((r) => r.model === model);
    const by = (v) => mine.find((r) => r.id.endsWith('-' + v));
    verdict[model] = {
      allOk: mine.every((r) => r.status === 200),
      round0ToolUse: !!(by('a') && by('a').toolUse && by('a').toolUse.length),
      finalRoundText: !!(by('b') && by('b').text && by('b').text.trim()),
      finalRoundObeyedNone: !!(by('b') && by('b').toolUse && !by('b').toolUse.length),
      retryText: !!(by('d') && by('d').text && by('d').text.trim()),
      thinkingShape: by('c1') ? { round0: by('c1').status, final: by('c2') && by('c2').status, finalText: !!(by('c2') && by('c2').text && by('c2').text.trim()),
        thinkingBlocks: !!((by('c1').blockTypes || []).concat(by('c2') ? by('c2').blockTypes || [] : []).some((t) => /thinking/.test(t))) } : null,
      modelsEchoed: [...new Set(mine.map((r) => r.modelEcho).filter(Boolean))],
    };
  }
  fs.writeFileSync(path.join(OUT, 'verdict.json'), JSON.stringify({ calls, models: [FIRST, SECOND], verdict }, null, 2));
  console.log('\nverdict ' + JSON.stringify(verdict, null, 2) + '\ncalls ' + calls + ' -> ' + path.relative(ROOT, OUT));
})().catch((e) => { console.error('probe ERR: ' + e.message); process.exit(1); });
