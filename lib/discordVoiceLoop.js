'use strict';
/**
 * lib/discordVoiceLoop.js — the Discord bot's model turn (scripts/mags-discord-bot.js), out of the bot so it can be read and
 * tested with a stubbed client (infrastructure.21 Task 2 cut 3, D12; docs/plans/2026-12-03-model-map.md §Task 2 design).
 *
 * voiceLoop: the bot's tool-use rounds and its empty-final retry, moved whole — the request is built exactly as the bot
 * built it (model, max_tokens, system, messages, tools; thinking when the model's shape names one; tool_choice auto on round
 * 0, none on the last). Mags runs it on BOT_MODEL and her client, as before.
 *
 * citizenTurn (D12): a citizen channel speaks on the citizen's own models (lib/citizenModel modelsFor), through the caller's
 * OpenRouter client (the W2 key). Probe 2026-12-14 (output/research-build/2026-12-14-i21-t2-cut3-probe, run 17-36-05):
 *   - both pool models return thinking blocks unasked — the reply is read from text blocks only (as the loop always has),
 *     and the model's own blocks ride back unchanged when a tool round continues;
 *   - HY4 Flash answered a final round (tool_choice none) with another tool call and no text — that counts as empty and
 *     goes to the retry, which runs on the same model (never BOT_MODEL);
 *   - GLM 5.3 Flash served every call with no thinking field; a refusal that says reasoning is mandatory is met with the
 *     D12 build-note shape (thinking.budget_tokens under a max_tokens raised past it), and the turn keeps it;
 *   - the first model failing (not a key limit) runs the whole turn once on the second model.
 * No SDK here: the caller hands in its client's messages.create.
 */

const RETRY_LINE = 'Answer now, in your own words, from what you found.';
const REASONING_ROOM = 800;   // lib/citizenMemoryTool REASONING_ROOM — the wake's room
const MANDATORY_REASONING = /reasoning is mandatory/i;

// o: { create(opts) -> response, model, shape: { thinking }, maxTokens, system, messages, tools, maxRounds, runTool(tu) ->
//      Promise<result>, log, label } -> { text, response, lastText }
// The caller's messages list is not changed (a second model starts the turn again from it).
async function voiceLoop(o) {
  var log = o.log, label = o.label, shape = o.shape || {};
  var messages = o.messages.slice();
  var response;
  var text = '';
  var lastText = '';  // research.32 — the last text the model wrote beside a tool call; the reply if the final round comes back without text
  for (var round = 0; round < o.maxRounds; round++) {
    // Last round: NO tools, so it must answer and can never reply empty
    // (S252 flaw fix — a still-searching turn returned 0 chars).
    var isFinal = (round === o.maxRounds - 1);
    var opts = { model: o.model, max_tokens: o.maxTokens, system: o.system, messages: messages, tools: o.tools };
    if (shape.thinking) opts.thinking = shape.thinking;
    if (round === 0) opts.tool_choice = { type: 'auto' };  // pipeline.100 — the search is run in code before this call, on every model; nothing left to force  // research.30 — search first, where the model still allows a forced call
    if (isFinal) opts.tool_choice = { type: 'none' };  // force a reply, never empty
    response = await o.create(opts);
    if (response.stop_reason && response.stop_reason !== 'end_turn' && response.stop_reason !== 'tool_use') {
      log.warn('[' + label + '] stop_reason ' + response.stop_reason + (response.stop_details ? ' ' + JSON.stringify(response.stop_details) : ''));
    }

    var toolUses = (response.content || []).filter(function (b) { return b.type === 'tool_use'; });
    var textBlocks = (response.content || [])
      .filter(function (b) { return b.type === 'text'; })
      .map(function (b) { return b.text; }).join('');

    if (textBlocks.trim()) lastText = textBlocks;
    if (!isFinal && response.stop_reason === 'tool_use' && toolUses.length) {
      messages.push({ role: 'assistant', content: response.content });  // thinking / progress blocks ride back unchanged
      var toolResults = await Promise.all(toolUses.map(async function (tu) {
        return { type: 'tool_result', tool_use_id: tu.id, content: await o.runTool(tu) };
      }));
      messages.push({ role: 'user', content: toolResults });
      continue;  // let it see results and answer (or search again)
    }

    text = textBlocks;   // a final round that came back with a tool call and no text (HY4, probe 2026-12-14) is empty here
    break;
  }
  // A final round can come back with only thinking / progress blocks (a max_tokens cut under between_tools), or — a model
  // that ignores tool_choice none — only a tool call. One more call, no tools, on the same model, asks for the answer in
  // words; only if that is empty too does the last text the model wrote on the way stand in — never an empty payload
  // (codex, diff review + re-review).
  if (!text.trim()) {
    try {
      var again = await o.create(Object.assign({ model: o.model, max_tokens: o.maxTokens, system: o.system,
        messages: messages.concat([{ role: 'user', content: RETRY_LINE }]) },
        shape.thinking ? { thinking: shape.thinking } : {}));
      text = (again.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
      log.warn('[' + label + '] final round had no text; asked once more -> ' + text.length + ' chars');
    } catch (e) { log.warn('[' + label + '] final retry failed: ' + e.message); }
    if (!text.trim() && lastText.trim()) { text = lastText; log.warn('[' + label + '] replying with the last text block'); }
  }
  return { text: text, response: response, lastText: lastText };
}

// A model's messages.create that answers a "reasoning is mandatory" refusal with the D12 build-note shape — a thinking
// budget under a max_tokens raised past it — and keeps that shape for the rest of the turn. Any other error stands.
function reasoningAware(create, log, label) {
  var mustReason = false;
  function shaped(opts) {
    return mustReason ? Object.assign({}, opts, { thinking: { type: 'enabled', budget_tokens: REASONING_ROOM }, max_tokens: opts.max_tokens + REASONING_ROOM }) : opts;
  }
  return async function (opts) {
    try { return await create(shaped(opts)); }
    catch (e) {
      if (mustReason || !MANDATORY_REASONING.test(String(e && e.message))) throw e;
      mustReason = true;
      log.warn('[' + label + '] ' + opts.model + ' refused without reasoning; asked again with a ' + REASONING_ROOM + '-token thinking budget');
      return create(shaped(opts));
    }
  };
}

// D12: a citizen channel's turn on the citizen's own models. o: voiceLoop's options less create / model / shape, plus
// { models: [first, second], create: the citizen client's messages.create, shapeFor(model) } -> voiceLoop's result + model.
// The first model failing (not a key limit) runs the whole turn once on the second.
async function citizenTurn(o) {
  var log = o.log, label = o.label;
  var models = o.models;
  var run = function (model) {
    return voiceLoop(Object.assign({}, o, { model: model, shape: (o.shapeFor && o.shapeFor(model)) || {}, create: reasoningAware(o.create, log, label) }))
      .then(function (r) {
        // agy cut-3 review #1: a turn with no text after the retry is a failure for a citizen — the second model gets it,
        // and an empty reply never reaches the channel or the session history (Mags's path keeps its old behaviour)
        if (!String((r && r.text) || '').trim()) throw new Error('empty reply from ' + model);
        r.model = model; return r;
      });
  };
  try { return await run(models[0]); }
  catch (e) {
    if (/key limit/i.test(String(e && e.message))) throw e;
    var second = models[1] || models[0];
    log.warn('[' + label + '] ' + models[0] + ' failed (' + e.message + '); the turn runs once on ' + second);
    return run(second);
  }
}

module.exports = { voiceLoop, citizenTurn, reasoningAware, RETRY_LINE, REASONING_ROOM };
