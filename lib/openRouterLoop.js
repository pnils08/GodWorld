'use strict';
/**
 * lib/openRouterLoop.js — the OpenRouter chat-completions call and the bounded tool loop (infrastructure.21 Task 2 cut 1,
 * D1 + D4; docs/plans/2026-12-03-model-map.md §Task 2 design).
 *
 * Moved out of scripts/cron-desk-writer.js whole: requiring a CLI script in-process reads the parent's argv and may read a
 * seat file at load (agy F1, 12-04), so a citizen's voice (lib/citizenVoiceCall) needs the loop without the writer. The
 * writer re-exports both with its newsroom toolset and executor as defaults, and its Claude-direct route
 * (GODWORLD_CLAUDE_DIRECT) as `callRaw` — the opt-in hook that keeps that route for the writer's own seats (agy re-review
 * 12-04, build note on D1). This loop never takes the Claude-direct turn on its own.
 *
 * Everything added here for D4 is opt-in; with none of it a caller's request, timer and result are as before:
 *   opts.deadlineAt   one wall-clock limit for the whole call (epoch ms). Each request gets min(its timeoutMs, what is
 *                     left) as a hard abort (not the socket-idle timer); an in-flight tool call stops at it; a request is
 *                     never started past it. A call cut off by it throws a deadline error (isDeadline), never retried.
 *   opts.busyWaitsMs  waits before re-asking the same model after a busy refusal (429 / 5xx, refused before anything is
 *                     generated). A wait that would cross deadlineAt is not taken: the busy error stands.
 *   opts.toolFloorMs  with deadlineAt: under this much time left no tool runs — the call is answered with
 *                     opts.toolSpentLine and the tools are withheld from the next request.
 *   opts.messages     the conversation after the system prompt, in place of opts.user; copied, never changed.
 *   opts.callRaw      the raw call (the writer's, with its Claude-direct route); default callOpenRouterRaw below.
 *   opts.now / opts.sleep   the clock (tests).
 */
const https = require('https');
const orKey = require('./orKey');

function cap(s, n) {
  s = String(s == null ? '' : s);
  return s.length > n ? s.slice(0, n) + '\n…[truncated ' + (s.length - n) + ' chars]' : s;
}

function deadlineError(what) {
  const e = new Error('OpenRouter: ' + (what || 'the call ran past its deadline'));
  e.name = 'TimeoutError';
  e.deadline = true;
  return e;
}
const isDeadline = (e) => !!(e && e.deadline);
// a refusal before generating: the provider is busy (429) or down (5xx) — the code is OpenRouter's error code or the HTTP status
function isBusy(e) {
  if (!e || e.deadline) return false;
  const code = Number(e.code), status = Number(e.status);
  return code === 429 || code >= 500 || status === 429 || status >= 500;
}

// OpenRouter (OpenAI-compatible) raw POST. Returns the parsed response body.
// opts.timeoutMs (civic.47 M1): abort a request that goes idle past it — the default is none, as before.
// opts.cls: the wake class billed (lib/orKey) — its key, and its tag as the request's user (Task 3).
// opts.deadlineAt (D4): a hard limit — min(timeoutMs, what is left) for the whole request, body included.
// An error reply carries OpenRouter's code as e.code and the HTTP status as e.status (busy detection, D4).
function callOpenRouterRaw(payloadObj, opts) {
  const timeoutMs = opts && opts.timeoutMs;
  const deadlineAt = opts && opts.deadlineAt != null ? opts.deadlineAt : null;
  // builder 2026-10-12: newer DeepSeek runs with its hidden reasoning off
  if (/^deepseek\/deepseek-v4/.test(payloadObj.model) && !payloadObj.reasoning) payloadObj = Object.assign({ reasoning: { enabled: false } }, payloadObj);
  return new Promise((resolve, reject) => {
    let settled = false, wall = null;
    const settle = (fn, v) => { if (settled) return; settled = true; if (wall) clearTimeout(wall); fn(v); };
    let ms = null, byDeadline = false, ac = null;
    if (deadlineAt != null) {
      const left = deadlineAt - Date.now();
      if (left <= 0) return reject(deadlineError());
      byDeadline = !timeoutMs || left <= timeoutMs;
      ms = byDeadline ? left : timeoutMs;
      ac = new AbortController();
    }
    const payload = JSON.stringify(Object.assign({ user: orKey.tagFor(opts && opts.cls) }, payloadObj));   // the class as the request's user (Task 3)
    const req = https.request({
      hostname: 'openrouter.ai', path: '/api/v1/chat/completions', method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'Authorization': 'Bearer ' + orKey.keyFor(opts && opts.cls),   // infrastructure.21 Task 3: the class's key
        'HTTP-Referer': 'https://godworld.local',
        'X-Title': 'GodWorld headless desk-writer test'
      },
      ...(ac ? { signal: ac.signal } : {})
    }, (res) => {
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => {
        let j;
        try { j = JSON.parse(data); }
        catch (e) { const err = new Error('OpenRouter parse: ' + e.message + ' | ' + data.slice(0, 300)); err.status = res.statusCode; return settle(reject, err); }
        if (j && j.error) {
          const err = new Error('OpenRouter: ' + (j.error.message || JSON.stringify(j.error)));
          err.code = j.error.code; err.status = res.statusCode;
          return settle(reject, err);
        }
        settle(resolve, j);
      });
    });
    req.on('error', (e) => settle(reject, e));
    if (ms != null) {
      wall = setTimeout(() => {
        const e = byDeadline ? deadlineError() : new Error('OpenRouter: no response within ' + timeoutMs + 'ms');
        try { ac.abort(e); } catch (_) {}
        try { req.destroy(e); } catch (_) {}
        settle(reject, e);
      }, ms);
    } else if (timeoutMs) req.setTimeout(timeoutMs, () => req.destroy(new Error('OpenRouter: no response within ' + timeoutMs + 'ms')));
    req.write(payload); req.end();
  });
}

// Bounded explore-then-compose loop. Returns { text, usageIn, usageOut, thinkingOut, trace, billedUsd, finishReason }.
// trace: [{tool, input, resultChars}] — read-only tools only, cap enforced.
function resolveMaxToolCalls(value) {
  return Number.isInteger(value) && value >= 0 ? value : 6;
}

const defaultSleep = (ms) => new Promise((res) => setTimeout(res, ms));

async function openRouterToolLoop(opts) {
  if (!opts || !Array.isArray(opts.toolset)) throw new Error('openRouterToolLoop: a toolset is required');
  if (typeof opts.exec !== 'function') throw new Error('openRouterToolLoop: an exec is required');
  if (!opts.model) throw new Error('openRouterToolLoop: a model is required');
  if (!opts.maxTokens) throw new Error('openRouterToolLoop: maxTokens is required');
  const model = opts.model;
  const callRaw = opts.callRaw || callOpenRouterRaw;
  const now = opts.now || Date.now;
  const sleep = opts.sleep || defaultSleep;
  const say = typeof opts.log === 'function' ? opts.log : () => {};
  const deadlineAt = opts.deadlineAt != null ? opts.deadlineAt : null;
  const left = () => (deadlineAt == null ? Infinity : deadlineAt - now());
  const lowOnTime = () => deadlineAt != null && opts.toolFloorMs != null && left() < opts.toolFloorMs;
  const busyWaits = Array.isArray(opts.busyWaitsMs) ? opts.busyWaitsMs : [];
  // Zero is a deliberate fail-closed budget for typed Packet runs. Do not use
  // truthiness here: `0 || 6` silently re-enables the live research tools.
  const maxCalls = resolveMaxToolCalls(opts.maxToolCalls);
  const toolset = opts.toolset;
  // opts.messages: the conversation after the system prompt (the exchange's turns), copied so the caller's list is never changed
  const messages = [{ role: 'system', content: opts.system }].concat(Array.isArray(opts.messages)
    ? opts.messages.map((m) => Object.assign({}, m))
    : [{ role: 'user', content: opts.user }]);
  const trace = [];
  // civic.47 M1: opts.exec is the seat's tool executor, opts.resultCap overrides the 8,000-character tool-result cut
  // (Infinity = whole result), opts.body adds request fields (reasoning, usage accounting), opts.timeoutMs bounds each
  // request.
  const resultCap = opts.resultCap != null ? opts.resultCap : 8000;
  const rawOpts = { timeoutMs: opts.timeoutMs, cls: opts.cls, ...(deadlineAt != null ? { deadlineAt } : {}) };   // opts.cls: the wake class billed (lib/orKey)
  // one request, re-asked on a busy refusal after each of busyWaits, inside the deadline (D4)
  const ask = async (payload) => {
    for (let attempt = 0; ; attempt++) {
      if (left() <= 0) throw deadlineError();
      try { return await callRaw(payload, rawOpts); }
      catch (e) {
        if (!isBusy(e) || attempt >= busyWaits.length) throw e;
        const wait = busyWaits[attempt];
        if (left() <= wait) throw e;   // the wait would cross the deadline: not taken, the refusal stands
        say('[voice] provider busy (' + (e.code || e.status) + ') — retry ' + (attempt + 1) + ' in ' + wait / 1000 + 's');
        await sleep(wait);
      }
    }
  };
  // a tool call in flight stops at the deadline (agy re-review 12-04); nothing cut off is retried
  const runTool = (name, input) => {
    const p = Promise.resolve().then(() => opts.exec(name, input));
    if (deadlineAt == null) return p;
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(deadlineError('a tool call ran past the deadline')), Math.max(0, left())); });
    return Promise.race([p, late]).finally(() => clearTimeout(timer));
  };
  let usageIn = 0, usageOut = 0, calls = 0, billedUsd = 0, billed = true;
  let thinkingOut = 0;   // pipeline.111: the reasoning tokens inside usageOut (a seat with seatReasoning)
  let nudged = false;
  for (let turn = 0; turn < maxCalls + 2 + (opts.composeNudge ? 1 : 0); turn++) {
    const toolsOn = calls < maxCalls && !lowOnTime();
    const j = await ask({
      model, max_tokens: opts.maxTokens, messages,
      ...(opts.body || {}),
      ...(toolsOn ? { tools: toolset } : {}),
      ...(toolsOn && opts.forceFirstTool && calls === 0 ? { tool_choice: 'required' } : {})
    });
    const choice = (j.choices && j.choices[0]) || {};
    const msg = choice.message || {};
    const u = j.usage || {};
    usageIn += u.prompt_tokens || 0; usageOut += u.completion_tokens || 0;
    thinkingOut += (u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) || 0;
    if (typeof u.cost === 'number') billedUsd += u.cost; else billed = false;
    const usageCost = () => ({ billedUsd: billed ? +billedUsd.toFixed(4) : null, finishReason: choice.finish_reason || null });
    if (toolsOn && Array.isArray(msg.tool_calls) && msg.tool_calls.length) {
      messages.push(msg);
      for (const tc of msg.tool_calls) {
        let input = {};
        try { input = JSON.parse(tc.function.arguments || '{}'); } catch (_) {}
        const raw = calls >= maxCalls ? 'tool budget exhausted — compose from what you have.'
          : lowOnTime() ? (opts.toolSpentLine || 'tool budget exhausted — compose from what you have.')   // D4: no search with under toolFloorMs left
          : await runTool(tc.function.name, input);
        // dossier_read returns { text, lines }; every other tool returns its text.
        const result = String(raw && typeof raw === 'object' ? raw.text : raw);
        calls++;
        trace.push({ tool: tc.function.name, input, resultChars: result.length,
          ...(opts.traceResults ? { resultHead: result.slice(0, 600) } : {}),
          ...(opts.keepResults ? { result, lines: raw && typeof raw === 'object' ? raw.lines : null } : {}) });
        messages.push({ role: 'tool', tool_call_id: tc.id, content: cap(result, resultCap) });
      }
      continue;
    }
    // opts.answerLateToolCalls (the worker wake only): a model that asks for a read after its reads are spent is told so
    // and asked again, in place of its half-sentence being returned as its reply (2026-11-16, the emergency director).
    if (!toolsOn && opts.answerLateToolCalls && Array.isArray(msg.tool_calls) && msg.tool_calls.length) {
      messages.push(msg);
      for (const tc of msg.tool_calls) messages.push({ role: 'tool', tool_call_id: tc.id, content: opts.answerLateToolCalls });
      continue;
    }
    // opts.composeNudge (the desk writer, infrastructure.21 Task 9): a model whose reads are spent and whose reply is
    // empty is asked once, in these words, to write from what it has (the 12-14 writing trial: DeepSeek V4.1 and
    // Inkling 2 Small stopped empty after their reads). Fires only on an empty reply; a reply with text returns as before.
    if (!toolsOn && opts.composeNudge && !nudged && !String(msg.content || '').trim() &&
        !(Array.isArray(msg.tool_calls) && msg.tool_calls.length)) {
      nudged = true;
      messages.push({ role: 'user', content: opts.composeNudge });
      continue;
    }
    return { text: msg.content || '', usageIn, usageOut, thinkingOut, trace, ...usageCost() };
  }
  return { text: '', usageIn, usageOut, thinkingOut, trace, billedUsd: billed ? +billedUsd.toFixed(4) : null, finishReason: 'tool-turns-exhausted' };
}

module.exports = { callOpenRouterRaw, openRouterToolLoop, resolveMaxToolCalls, cap, deadlineError, isDeadline, isBusy };
