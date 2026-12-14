'use strict';
/**
 * lib/citizenVoiceCall.js — one voice call for a citizen, wherever they speak (infrastructure.21 Task 2 cut 1, D1–D4;
 * docs/plans/2026-12-03-model-map.md §Task 2 design; builder 2026-12-04: "any use of a citizen should wake the same way
 * the cron would").
 *
 * The citizen wake's voiceOnce + generateVoice (scripts/citizen-wake.js, pipeline.124), moved here whole: the citizen's
 * own model (lib/citizenModel), their memory search bound to their POPID (lib/citizenMemoryTool), reasoning off with the
 * 800-token room for a family that must reason, and the second model once on a failure that is not a key limit. The wake,
 * the interviews and doors (scripts/citizenVoice.js) and the exchange (scripts/citizen-exchange.js) call it.
 *
 * speak({ popId, system, user | messages, maxTokens, temperature, memory, deadlineMs, models, log, cls, ... })
 *   -> { text, model, searches, finish, usage: { prompt, completion, reasoning, billedUsd } }
 *   models      [first, second] in place of the citizen's pair (a dry-run model, a trial, a reporter's turn). A caller
 *               that is not a citizen (no POP- id) must name it; the memory search is a citizen's only.
 *   messages    the conversation after the system prompt (the exchange), in place of user; never changed.
 *   deadlineMs  D4: one limit for the whole call — busy waits, searches, the reasoning retry, the pause and the second
 *               model inside it. No search with under 30 s left; past it no second model starts; nothing cut off by it
 *               is retried. None = no limit (the wake, the exchange, the desk's batch).
 *   busyWaitsMs waits on the same model after a busy refusal (429 / 5xx), default 5 s then 15 s (D4, as citizenVoice's
 *               generate did); [] = none (the wake's own path, as before the move).
 *   timeoutMs   per request (default 120 s, the wake's).
 *   log         the caller's logger (citizenVoice: stderr — its stdout is the JSON the desk parses). Default: silent.
 *   cls         the wake class billed (lib/orKey): W1 the wake, W2 a citizen speaking to another.
 *   callRaw     the raw call, threaded to the loop. The wake passes the writer's (cron-desk-writer callOpenRouterRaw), whose
 *               Claude-direct route (GODWORLD_CLAUDE_DIRECT) it took before the move; default the lib's OpenRouter call.
 * A reply that stops at the cap is read off finish_reason (D3), never off completion_tokens (they count the reasoning).
 */
const loop = require('./openRouterLoop');
const memTool = require('./citizenMemoryTool');
const citizenModel = require('./citizenModel');

const BUSY_WAITS_MS = [5000, 15000];
const SECOND_MODEL_PAUSE_MS = 5000;
const SEARCH_FLOOR_MS = 30000;          // D4: the citizenPage read budget — a search is not started with less left
const REQUEST_TIMEOUT_MS = 120000;
const TEMPERATURE = 0.85;
const LATE_SEARCH_LINE = 'No more searching this time.';

const isCitizen = (popId) => /^POP-\d+$/i.test(String(popId || '').trim());
const defaultSleep = (ms) => new Promise((res) => setTimeout(res, ms));

async function speak(o) {
  const { popId, system, user, messages, maxTokens, temperature, memory, deadlineMs, models, cls } = o || {};
  const say = typeof (o && o.log) === 'function' ? o.log : () => {};
  const now = (o && o.now) || Date.now;
  const sleep = (o && o.sleep) || defaultSleep;
  const pair = models ? (Array.isArray(models) ? models : [models]).filter(Boolean) : null;
  // D8: a turn that is not a citizen's (the street interview's reporter) never reaches the citizen pool or a memory search
  if (!pair && !isCitizen(popId)) throw new Error('speak: ' + (popId || '(no POPID)') + ' is not a citizen and no model was named');
  if (memory && !isCitizen(popId)) throw new Error('speak: the memory search is bound to a citizen; ' + (popId || '(no POPID)') + ' is not one');
  if (pair && !pair.length) throw new Error('speak: models named but empty');
  if (!Array.isArray(messages) && user == null) throw new Error('speak: a user prompt or a messages list is required');
  if (!maxTokens) throw new Error('speak: maxTokens is required');
  const [first, second] = pair ? [pair[0], pair[1] || pair[0]] : citizenModel.modelsFor(popId);
  const deadlineAt = deadlineMs ? now() + deadlineMs : null;
  const left = () => (deadlineAt == null ? Infinity : deadlineAt - now());
  const outOfTime = () => { const e = new Error('voice: no answer within ' + deadlineMs / 1000 + ' s'); e.name = 'TimeoutError'; e.deadline = true; return e; };
  const busyWaitsMs = Array.isArray(o.busyWaitsMs) ? o.busyWaitsMs : BUSY_WAITS_MS;

  const once = async (model) => {
    const run = (settings) => loop.openRouterToolLoop({
      cls, model, system, ...(Array.isArray(messages) ? { messages } : { user }),
      toolset: memory ? [memTool.TOOL] : [],
      exec: memory ? memTool.executor(popId) : async () => 'No tools this time.',
      maxToolCalls: memory ? memTool.MAX_CALLS : 0, keepResults: true, resultCap: 4000,
      timeoutMs: o.timeoutMs || REQUEST_TIMEOUT_MS, answerLateToolCalls: LATE_SEARCH_LINE,
      ...settings, body: Object.assign({ temperature: temperature == null ? TEMPERATURE : temperature }, settings.body),
      busyWaitsMs, log: say,
      ...(deadlineAt != null ? { deadlineAt, toolFloorMs: SEARCH_FLOOR_MS, toolSpentLine: memTool.LAST_LINE } : {}),
      ...(o.callRaw ? { callRaw: o.callRaw } : {}), ...(o.now ? { now: o.now } : {}), ...(o.sleep ? { sleep: o.sleep } : {}),
    });
    let r;
    try { r = await run(memTool.modelSettings(model, maxTokens)); }
    catch (e) {
      // a family that will not answer with reasoning off answers with a bounded reasoning room instead (trial 2026-12-04)
      if (!memTool.MANDATORY_REASONING.test(e.message)) throw e;
      r = await run(memTool.modelSettings(model, maxTokens, { reasoning: true }));
    }
    // a search past the allowance (or with no time left) is answered, never run — the trace keeps only the searches that ran
    const searches = (r.trace || []).filter((t) => String(t.result || '') !== memTool.LAST_LINE && !/^tool budget exhausted/.test(String(t.result || '')));
    const text = String(r.text || '').trim();
    if (r.finishReason === 'length') say('voice: the reply reached the token cap (' + maxTokens + ')');
    if (!text) throw new Error('voice: empty reply' + (r.finishReason ? ' (' + r.finishReason + ')' : '') + ' after ' + searches.length + ' search(es)');
    return { text, model, searches, finish: r.finishReason || null,
      usage: { prompt: r.usageIn || 0, completion: r.usageOut || 0, reasoning: r.thinkingOut || 0, billedUsd: r.billedUsd == null ? null : r.billedUsd } };
  };

  const timed = (e) => { if (loop.isDeadline(e) || (e && e.deadline)) return outOfTime(); return e; };
  try { return await once(first); } catch (e0) {
    const e = timed(e0);
    if (e.deadline) throw e;                                  // nothing cut off by the deadline is retried
    if (/key limit/i.test(e.message)) throw e;                // a key limit is not a model's failure
    if (left() <= 0) throw outOfTime();
    say('voice retry on ' + second + ' after: ' + e.message);
    await sleep(Math.min(SECOND_MODEL_PAUSE_MS, left()));     // the pause, cut to what is left
    if (left() <= 0) throw outOfTime();                       // past the deadline no second model starts
    try { return await once(second); } catch (e1) { throw timed(e1); }
  }
}

module.exports = { speak, isCitizen, BUSY_WAITS_MS, SECOND_MODEL_PAUSE_MS, SEARCH_FLOOR_MS, REQUEST_TIMEOUT_MS, TEMPERATURE, LATE_SEARCH_LINE };
