// pipeline.122 — one real pass of the voice read over the nine C117 pieces the format seats (scratch; writes one result file here).
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path');
const ROOT = '/root/GodWorld';
const S = require(ROOT + '/scripts/cron-saturday-run.js');
const { readerCopy } = require(ROOT + '/lib/articleIntake');
const cur = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
(async () => {
  const out = []; let cost = 0;
  const set = S.loadStagedSet(117); if (!set) throw new Error('loadStagedSet not exported');
  for (const stem of cur.selected) {
    const e = set.find(x => x.stem === stem); if (!e) { out.push({ by: stem, voice: null, why: 'not in staged set' }); continue; }
    const side = e.sidecar, text = e.text;
    const who = await require(ROOT + '/scripts/reporterIdentity').reporterIdentity({ popid: side.bylinePopid, agentDir: path.join(ROOT, '.claude/agents', String(side.persona).replace(/-weekly$/, '')) });
    const block = String(who && who.block || '').trim();
    if (!block) { out.push({ by: side.byline, voice: null, why: 'no identity block' }); continue; }
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(120000),
      headers: { Authorization: 'Bearer ' + process.env.OPENROUTER_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'google/gemini-3.7-flash', max_tokens: 600, temperature: 0.2, response_format: { type: 'json_object' }, usage: { include: true },
        messages: [{ role: 'system', content: S.VOICE_READ_CHARGE }, { role: 'user', content: 'WHO THE REPORTER IS:\n' + block + '\n\nTHE PIECE:\n' + readerCopy(text) }] }) });
    const j = await r.json(); cost += (j.usage && j.usage.cost) || 0;
    const v = S.parseVoiceRead(j.choices && j.choices[0] && j.choices[0].message.content);
    out.push({ by: side.byline, idChars: block.length, voice: v ? v.voice : null, why: v ? v.voiceWhy : 'unreadable' });
  }
  fs.writeFileSync(__dirname + '/voiceread-result.json', JSON.stringify({ cost, out }, null, 2));
  for (const o of out) console.log(String(o.voice).padEnd(5), String(o.by).padEnd(18), o.why);
  console.log('cost $' + cost.toFixed(3));
})().catch(e => { console.error('STOP', e.message); process.exit(1); });
