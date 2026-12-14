// i21-t2 proofs: a --require preload (after scripts/guard/nowrite.js) that records each model request and its reply —
// request model / max_tokens / reasoning / tools, reply model / finish_reason / usage / whether a reasoning field came back
// / the content — one JSON line per call to $OBS_LOG. Observes only; it changes no request and no reply.
const fs = require('fs'), https = require('https');
const LOG = process.env.OBS_LOG;
const MODEL_HOSTS = new Set(['openrouter.ai', 'api.anthropic.com']);
const real = https.request;
https.request = function (opts, cb) {
  const host = opts && (opts.hostname || opts.host);
  if (!LOG || !MODEL_HOSTS.has(host)) return real.apply(this, arguments);
  const t0 = Date.now(); let body = '';
  const req = real.call(this, opts, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c))));
    res.on('end', () => {
      let rq = {}, j = {}; try { rq = JSON.parse(body); } catch (e) {} try { j = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { j = { unparsed: Buffer.concat(chunks).toString('utf8').slice(0, 400) }; }
      const ch = (j.choices && j.choices[0]) || {}; const m = ch.message || {};
      const line = { ms: Date.now() - t0, host, status: res.statusCode, reqModel: rq.model, reqMax: rq.max_tokens, reqReasoning: rq.reasoning || rq.thinking || null, reqTemp: rq.temperature,
        reqTools: Array.isArray(rq.tools) ? rq.tools.length : 0, reqMsgs: Array.isArray(rq.messages) ? rq.messages.length : 0, user: rq.user || null,
        respModel: j.model || null, finish: ch.finish_reason || j.stop_reason || null, usage: j.usage || null, error: j.error || null,
        toolCalls: Array.isArray(m.tool_calls) ? m.tool_calls.map((t) => t.function && t.function.name + ' ' + t.function.arguments) : [],
        reasoningField: !!(m.reasoning || m.reasoning_content || m.reasoning_details), content: typeof m.content === 'string' ? m.content : (j.content ? JSON.stringify(j.content).slice(0, 2000) : null) };
      try { fs.appendFileSync(LOG, JSON.stringify(line) + '\n'); } catch (e) {}
    });
    if (cb) cb(res);
  });
  const w = req.write;
  req.write = function (p) { body += String(p); return w.apply(this, arguments); };
  return req;
};
