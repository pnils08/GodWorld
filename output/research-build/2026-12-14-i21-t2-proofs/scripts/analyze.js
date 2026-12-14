// i21-t2 proofs: reads OUT/timings.tsv and each run's obs_/.out/.err files, writes OUT/RESULTS.md and OUT/results.json.
const fs = require('fs'), path = require('path');
const WT = '/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad';
const OUT = path.join(WT, 'output/research-build/2026-12-14-i21-t2-proofs');
const IC = require(path.join(WT, 'scripts/newsroomInterviewContract'));
const cm = require(path.join(WT, 'lib/citizenModel'));
const POOL = new Set(cm.loadPool().concat(Object.values(cm.loadOwn())));
const REPORTER = 'deepseek/deepseek-v4.1-flash-1017';
const rd = (f) => { try { return fs.readFileSync(path.join(OUT, f), 'utf8'); } catch (e) { return ''; } };
const obsOf = (name) => rd('obs_' + name + '.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const lastJsonArray = (s) => { const i = s.lastIndexOf('\n[\n'); try { return JSON.parse(s.slice(i >= 0 ? i + 1 : s.indexOf('['))); } catch (e) { return null; } };
const lastJsonObj = (s) => { const i = s.search(/^\{/m); try { return JSON.parse(s.slice(i)); } catch (e) { return null; } };
const rows = rd('timings.tsv').split('\n').filter((l) => l && !/^TOTAL|^BUDGET/.test(l)).map((l) => { const [name, rc, sec, calls, blocked] = l.split('\t'); return { name, rc: Number(rc), sec: Number(sec), calls: Number(calls), blocked: Number(blocked) }; });
const flags = [];
const results = [];
const md = ['# i21-t2 cut 1 — paid proofs (2026-12-14)', '',
  'Worktree code (branch `i21-t2-cut1`), main\'s shared libs. Every process under `scripts/guard/nowrite.js` (writes only into this folder; network only the model call and reads) plus a read-only observer (`observe.js`, one line per model call in `obs_*.jsonl`). No `--record`, every entry `record: false`, the exchange on `--dry-run`. Billed TEST (`GODWORLD_OR_CLASS=TEST`). citizenVoice has no dry mode that still calls the model (its `--dry-run` makes no call), so its runs are the read-only default under the guard.', '',
  '| run | POPID | expected first model | requests (model × reasoning room) | answered on | 2nd model used | finish | searches | calls | s | blocked | notes |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
for (const r of rows) {
  const obs = obsOf(r.name), err = rd(r.name + '.err'), out = rd(r.name + '.out');
  const pop = (r.name.match(/POP-\d{5}/) || [''])[0];
  const exp = pop ? cm.modelsFor(pop) : [];
  const reqs = obs.map((o) => (o.reqModel || '?').split('/').pop() + (o.reqReasoning && o.reqReasoning.max_tokens ? '×800' : '') + (o.reqTools ? '' : '(no tools)'));
  const notes = [];
  for (const o of obs) {
    if (o.reqModel && !POOL.has(o.reqModel) && o.reqModel !== REPORTER) notes.push('model off the pool: ' + o.reqModel);
    if (o.error && /reasoning is mandatory/i.test(o.error.message || '')) { /* the D3 path: refused with reasoning off, asked again with the 800 room */ }
    else if (o.error) notes.push('error ' + JSON.stringify(o.error).slice(0, 160));
    if (o.reasoningField) notes.push('reasoning field returned (' + (o.reqModel || '').split('/').pop() + ')');
    if (/<think|<\/think>/i.test(String(o.content || ''))) notes.push('THINK TAGS IN CONTENT');
    if (o.finish === 'length') notes.push('stopped at the cap (' + o.reqMax + ')');
  }
  const searches = obs.reduce((n, o) => n + o.toolCalls.filter((t) => /^search_my_memory/.test(t)).length, 0);
  const retry = (err.match(/voice retry on [^\n]+/g) || []).concat((out.match(/voice retry on [^\n]+/g) || []));
  const answered = [...new Set((err.match(/answered on (\S+)/g) || []).map((x) => x.split(' ').pop()).concat((err.match(/\[tokens\] call \d+: model=(\S+)/g) || []).map((x) => x.split('=').pop())))];
  const finals = obs.filter((o) => !o.error && !(o.toolCalls && o.toolCalls.length));
  const d3 = obs.filter((o) => o.error && /reasoning is mandatory/i.test(o.error.message || '')).length;
  if (d3) notes.push(d3 + ' x refused reasoning-off -> 800-room retry (D3)');
  const finish = [...new Set(finals.map((o) => o.finish))].join(',');
  const rec = { name: r.name, pop, expected: exp, requests: obs.map((o) => ({ model: o.reqModel, max: o.reqMax, reasoning: o.reqReasoning, tools: o.reqTools, temp: o.reqTemp, finish: o.finish, usage: o.usage, toolCalls: o.toolCalls, ms: o.ms, user: o.user })), answered, retry, searches, calls: r.calls, sec: r.sec, rc: r.rc, blocked: r.blocked };
  // the reply, by kind
  if (/^a_|^b_|^d_/.test(r.name)) {
    const arr = lastJsonArray(out) || [];
    rec.replies = arr.map((q) => ({ pop: q.pop, quote: q.quote, fallback: q.fallback }));
    for (const q of arr) {
      if (q.fallback) notes.push(q.pop + ' fallback: ' + q.fallback);
      else if (!String(q.quote || '').trim()) notes.push(q.pop + ' EMPTY');
    }
    if (/^b_/.test(r.name)) {   // the envelope as the desk parses it (cron-desk-run.js runCitizenQuotePass: validateInterviewOutput)
      const entry = JSON.parse(rd('inputs/' + r.name.slice(2) + '.json'))[0];
      for (const q of arr.filter((x) => x.quote && !x.fallback)) {
        try { const c = IC.validateInterviewOutput(q.quote, entry.inputPacket); rec.envelope = { ok: true, publishable: c.publishableQuote, answer: c.answer || (c.publishableQuote ? 'quote' : 'abstain') }; }
        catch (e) { rec.envelope = { ok: false, error: e.message }; notes.push('ENVELOPE REJECTED: ' + e.message.slice(0, 160)); }
      }
    }
  } else if (/^c_/.test(r.name)) {
    const j = lastJsonObj(out);
    rec.replies = j ? [{ pop: j.popId, quote: j.text, usage: j.usage }] : [];
    if (!j) notes.push('no JSON envelope on stdout');
    else if (!String(j.text || '').trim()) notes.push('EMPTY');
    if (j && j.usage) rec.envelopeUsage = j.usage;
  } else if (/^x_/.test(r.name)) {
    rec.turns = (out.match(/^turn \d+: \S+ voiced by \S+; memory searches: \d+/gm) || []);
    const tr = out.split('--- transcript ---')[1] || '';
    rec.replies = [{ transcript: tr.split('--- (dry-run')[0].trim() }];
    const jt = rec.turns.filter((t) => / _journalist /.test(t));
    if (r.name === 'x_interview') {
      const jReq = obs.filter((o, i) => i % 2 === 0);
      rec.journalist = { turns: jt, reqs: obs.filter((o) => o.reqModel === REPORTER && !o.reqTools).length };
      if (!jt.length || jt.some((t) => !t.includes('voiced by ' + REPORTER) || !/searches: 0$/.test(t))) notes.push('REPORTER TURN NOT ON THE REPORTER MODEL / SEARCHED');
    }
  }
  if (r.rc !== 0) notes.push('exit ' + r.rc + ': ' + (err.split('\n').filter((l) => /ERR|Error|error/.test(l)).slice(-1)[0] || '').slice(0, 200));
  if (r.blocked) notes.push(r.blocked + ' write(s) BLOCKED by the guard');
  rec.notes = notes; results.push(rec);
  if (notes.length) flags.push('- **' + r.name + '**: ' + notes.join('; '));
  md.push('| ' + [r.name, pop || '-', exp[0] ? exp[0].split('/').pop() : '-', reqs.join(' → '), answered.map((m) => m.split('/').pop()).join(', ') || (rec.turns ? 'see turns' : '-'),
    retry.length ? 'yes' : 'no', finish || '-', searches, r.calls, r.sec.toFixed(1), r.blocked, notes.join('; ').replace(/\|/g, '/') || ''].join(' | ') + ' |');
}
const totalCalls = rows.reduce((n, r) => n + r.calls, 0) + 2, totalSec = rows.reduce((n, r) => n + r.sec, 0);
md.push('', `**Totals:** ${rows.length} runs, ${totalCalls} model calls (incl. 2 in the stopped first pass, prelim/), ${totalSec.toFixed(0)} s of run time.`, '', '## Flags', '', flags.length ? flags.join('\n') : '(none)', '', '## Replies, whole', '');
for (const rec of results) {
  md.push('### ' + rec.name + (rec.pop ? ' (' + rec.pop + ')' : ''), '');
  if (rec.turns) md.push('Turns: ' + rec.turns.join(' · '), '');
  for (const q of rec.replies || []) md.push('```', q.transcript || (q.pop ? q.pop + ': ' : '') + (q.quote == null ? '(fallback: ' + q.fallback + ')' : q.quote), '```', '');
  if (rec.envelope) md.push('Envelope (desk validator): ' + JSON.stringify(rec.envelope), '');
  if (rec.envelopeUsage) md.push('--json usage envelope: ' + JSON.stringify(rec.envelopeUsage), '');
}
fs.writeFileSync(path.join(OUT, 'RESULTS.md'), md.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
console.log(md.slice(0, 4 + rows.length + 2).join('\n')); console.log(flags.join('\n'));
