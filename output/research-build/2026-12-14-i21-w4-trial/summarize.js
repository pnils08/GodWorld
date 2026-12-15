#!/usr/bin/env node
// infrastructure.21 Task 9 — reads runs.tsv (run.sh) and each test-shell folder: the piece, what it cost (OpenRouter's
// billed usage, the writer's "[writer] cost" lines), its look-ups (tool trace), its words and the write stage's own checks
// (the contamination blocker; the test shell runs --no-gate, so no contract score or intake pre-check) and the
// newsroom's ledger name check on the piece (scripts/canon-name-check.js checkText). Writes results.json and page.html.
// Reads files only; no model call.
const fs = require('fs');
const path = require('path');
const HERE = __dirname;
const ROOT = '/root/GodWorld';
const SFX = process.argv[2] ? '-' + process.argv[2].replace(/[^a-z0-9]/g, '') : '';   // `node summarize.js food` reads runs-food.tsv
const nameCheck = require(ROOT + '/scripts/canon-name-check');

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rows = fs.readFileSync(path.join(HERE, 'runs' + SFX + '.tsv'), 'utf8').split('\n').filter(Boolean).map(l => {
  const [persona, cycle, model, dir] = l.split('\t');
  return { persona, cycle, model, dir };
});

function readRun(r) {
  const out = { ...r, ok: false, cost: null, calls: 0, lookups: null, words: 0, names: null,
    contamination: [], finish: null, writtenOn: null, piece: '', error: null };
  if (!r.dir || !fs.existsSync(r.dir)) { out.error = 'no test-shell folder'; return out; }
  const log = fs.existsSync(path.join(r.dir, 'run.log')) ? fs.readFileSync(path.join(r.dir, 'run.log'), 'utf8') : '';
  let cost = 0, billed = false;
  for (const m of log.matchAll(/\[writer\] cost: \$([\d.]+)/g)) { cost += Number(m[1]); billed = true; out.calls++; }
  out.cost = billed ? +cost.toFixed(4) : null;
  const tt = [...log.matchAll(/tool trace: (\d+) call/g)]; if (tt.length) out.lookups = tt.reduce((a, m) => a + Number(m[1]), 0);
  for (const m of log.matchAll(/contamination blocker: ([^\n]+)/g)) out.contamination.push(m[1].trim());
  const wm = log.match(/model=(\S+) maxTurns/); if (wm) out.writtenOn = wm[1];
  const fr = log.match(/returned empty\. finish=(\S+)/); if (fr) out.finish = fr[1];
  const samples = path.join(r.dir, 'samples');
  const md = fs.existsSync(samples) ? fs.readdirSync(samples).filter(f => f.endsWith('.md')) : [];
  if (md.length) {
    out.piece = fs.readFileSync(path.join(samples, md[0]), 'utf8');
    out.words = (out.piece.match(/\S+/g) || []).length;
    const nc = nameCheck.checkText(out.piece);   // the newsroom's ledger name check (scripts/canon-name-check.js)
    out.names = { onLedger: nc.verified.length, notOnLedger: nc.unverified };
    out.ok = true;
  } else {
    out.error = 'no piece written: ' + log.trim().split('\n').slice(-3).join(' | ');
  }
  return out;
}

const results = rows.map(readRun);
fs.writeFileSync(path.join(HERE, 'results' + SFX + '.json'), JSON.stringify(results, null, 2));

const seats = [...new Set(results.map(r => r.persona))];
const sections = seats.map(p => {
  const rs = results.filter(r => r.persona === p);
  const base = rs.find(r => r.model === 'baseline');
  const table = rs.map(r => `<tr><td>${esc(r.model === 'baseline' ? 'seat’s own (' + (r.writtenOn || '?') + ')' : r.model)}</td>` +
    `<td>${r.ok ? 'yes' : 'NO'}</td><td>${r.cost == null ? '—' : '$' + r.cost.toFixed(4)}</td>` +
    `<td>${base && base.cost && r.cost != null ? Math.round(100 * r.cost / base.cost) + '%' : '—'}</td>` +
    `<td>${r.lookups == null ? '—' : r.lookups}</td><td>${r.words}</td>` +
    `<td>${r.names ? r.names.onLedger + ' citizens on the ledger' + (r.names.notOnLedger.length ? '; not a citizen (places and firms land here too): ' + esc(r.names.notOnLedger.join(', ')) : '') : '—'}</td><td>${esc(r.contamination.join('; ') || 'none')}</td></tr>`).join('\n');
  const pieces = rs.map(r => `<details${r.model === 'baseline' ? ' open' : ''}><summary>${esc(r.model === 'baseline' ? 'Seat’s own model' : r.model)}` +
    ` — ${r.words} words${r.cost != null ? ', $' + r.cost.toFixed(4) : ''}</summary>` +
    (r.ok ? `<pre>${esc(r.piece)}</pre>` : `<p class="err">${esc(r.error)}${r.finish ? ' (finish: ' + esc(r.finish) + ')' : ''}</p>`) + '</details>').join('\n');
  return `<section><h2>${esc(p)} — C${esc(rs[0].cycle)}</h2><table><thead><tr><th>Writer</th><th>Wrote</th><th>Cost</th>` +
    `<th>vs own</th><th>Look-ups</th><th>Words</th><th>Names (ledger check)</th><th>Frame check</th></tr></thead>` +
    `<tbody>${table}</tbody></table>${pieces}</section>`;
}).join('\n');

const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Writing trial — citizen models on three desks</title><style>
body{font:15px/1.5 system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#222}
table{border-collapse:collapse;width:100%;margin:.5rem 0 1rem}th,td{border-bottom:1px solid #ddd;padding:.3rem .5rem;text-align:left;font-size:13px}
pre{white-space:pre-wrap;font:14px/1.55 Georgia,serif;background:#fafafa;padding:1rem;border-radius:6px}
summary{cursor:pointer;font-weight:600;margin:.4rem 0}.err{color:#a00}h2{margin-top:2.5rem}
@media (prefers-color-scheme:dark){body{background:#151515;color:#ddd}pre{background:#202020}th,td{border-color:#333}}
</style></head><body><h1>Writing trial — citizen models on three desks</h1>
<p>Each desk's real day, written once on the seat's own model and once on each of the six citizen models, in the test shell (nothing published, no fact-check gate on either side; both sides can recall the reporter's own memory, neither writes to it; Anthony's seat thinks at medium on every model, as it runs live). Cost is the provider's bill per piece.</p>
${sections}</body></html>`;
fs.writeFileSync(path.join(HERE, 'page' + SFX + '.html'), html);
console.log('results.json + page.html: ' + results.length + ' runs, ' + results.filter(r => r.ok).length + ' pieces');
