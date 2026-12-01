// pipeline.122 — blind voice test (scratch). Byline off; four reporters' characters (names and job titles off), three of them
// from the same desk where the desk has that many; the judge says which one wrote the piece. Chance is 1 in 4.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path');
const ROOT = '/root/GodWorld';
const S = require(ROOT + '/scripts/cron-saturday-run.js');
const { readerCopy } = require(ROOT + '/lib/articleIntake');
const cur = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const CHARGE = 'You are given one newspaper piece with its byline removed, and four reporters described by temperament and background, labelled A to D. ' +
  'Exactly one of them wrote the piece. Decide by HOW it is written: cadence, sentence shape, word choice, what the writer notices, how close they stand to people. ' +
  'The subject of the piece is not evidence: several of these reporters cover the same ground. ' +
  'Return ONLY JSON: {"pick": "A"|"B"|"C"|"D", "sure": 0|1|2|3, "why": "<one sentence on the manner of writing>"}.';
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const scrub = (t, names) => names.reduce((x, n) => n ? x.split(n).join('the reporter') : x, String(t));
(async () => {
  const set = S.loadStagedSet(117);
  const rows = cur.ranked.map(r => set.find(x => x.stem === r.stem)).filter(Boolean);
  const id = {};
  for (const e of rows) { const p = e.sidecar.persona; if (p in id) continue;
    const w = await require(ROOT + '/scripts/reporterIdentity').reporterIdentity({ popid: e.sidecar.bylinePopid, agentDir: path.join(ROOT, '.claude/agents', String(p).replace(/-weekly$/, '')) });
    const by = String(e.sidecar.byline || ''); const parts = by.replace(/^(Dr\.|Sgt\.)\s+/, '').split(/\s+/);
    let b = String(w && w.block || ''); const i = b.indexOf('Your temperament:'); if (i >= 0) b = b.slice(i);
    id[p] = { desk: e.sidecar.desk, by, names: [by, ...parts.filter(x => x.length > 2)], block: b.trim() }; }
  const personas = Object.keys(id).filter(p => id[p].block);
  const out = []; let cost = 0;
  for (const e of rows) {
    const p = e.sidecar.persona; if (!id[p] || !id[p].block) continue;
    const h = hash(e.stem);
    const same = personas.filter(q => q !== p && id[q].desk === id[p].desk), other = personas.filter(q => q !== p && id[q].desk !== id[p].desk);
    const order = a => a.slice().sort((x, y) => hash(x + e.stem) - hash(y + e.stem));
    const cand = [p, ...order(same).concat(order(other)).slice(0, 3)].sort((x, y) => hash(e.stem + x) - hash(e.stem + y));
    const L = 'ABCD'; const allNames = cand.flatMap(q => id[q].names);
    const user = cand.map((q, k) => 'REPORTER ' + L[k] + ':\n' + scrub(id[q].block, id[q].names)).join('\n\n') +
      '\n\nTHE PIECE:\n' + scrub(readerCopy(e.text).replace(/^\s*By .*$/im, ''), id[p].names);
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(120000),
      headers: { Authorization: 'Bearer ' + process.env.OPENROUTER_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'google/gemini-3.7-flash', max_tokens: 600, temperature: 0.2, response_format: { type: 'json_object' }, usage: { include: true },
        messages: [{ role: 'system', content: CHARGE }, { role: 'user', content: user }] }) });
    const j = await r.json(); cost += (j.usage && j.usage.cost) || 0;
    let a = null; try { a = JSON.parse(j.choices[0].message.content); } catch (_) {}
    const picked = a && cand[L.indexOf(a.pick)];
    out.push({ by: id[p].by, desk: id[p].desk, sameDesk: cand.filter(q => q !== p && id[q].desk === id[p].desk).length, right: picked === p, picked: picked ? id[picked].by : null, sure: a && a.sure, why: a && a.why });
  }
  fs.writeFileSync(__dirname + '/voiceblind-result.json', JSON.stringify({ cost, out }, null, 2));
  for (const o of out) console.log((o.right ? 'RIGHT' : 'wrong').padEnd(6), o.desk.padEnd(9), String(o.by).padEnd(19), 'same-desk rivals ' + o.sameDesk, o.right ? '' : '-> picked ' + o.picked, '|', String(o.why).slice(0, 110));
  console.log(out.filter(o => o.right).length + ' of ' + out.length + ' right; cost $' + cost.toFixed(3));
})().catch(e => { console.error('STOP', e.message); process.exit(1); });
