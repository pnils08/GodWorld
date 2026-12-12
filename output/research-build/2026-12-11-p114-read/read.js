#!/usr/bin/env node
// pipeline.114 + engine.394 Task 5 read of one 18:15 write run (read-only).
// Usage: node read.js [sinceISO]   default since = 2026-12-12T00:10:00Z (Fri 12-11 18:10 CST)
// Checks: the fan-out closing line; any send-back round (log lines, .sent-back-N files, flags file /
// staged sidecar sentBack, scoreboard row sentBack); the 18:45 delivery wording; every dossier_read
// call this run made and whether its result is a card or a miss.
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = '/root/GodWorld';
const CC = path.join(ROOT, 'output', 'cron-compare');
const since = new Date(process.argv[2] || '2026-12-12T00:10:00Z');
const DAY = new Date(since.getTime() - 6 * 3600e3).toISOString().slice(0, 10);   // CST date of the run
const out = [];
const say = (s) => out.push(s);

// 1. The write log segment since the run began.
const logLines = fs.readFileSync(path.join(ROOT, 'logs', 'newsroom-fanout.log'), 'utf8').split('\n');
let start = -1;
for (let i = 0; i < logLines.length; i++) {
  const m = logLines[i].match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)/);
  if (m && new Date(m[1]) >= since) { start = i; break; }
}
const seg = start < 0 ? [] : logLines.slice(start);
say('## Write log since ' + since.toISOString() + ' — ' + seg.length + ' lines');
const closing = seg.filter(l => /=== fan-out write:/.test(l));
say('closing: ' + (closing.length ? closing.join(' | ') : 'NONE (run not finished or not started)'));
for (const l of seg) {
  if (/sent back to|fix \d+ gated|the fix (did not come back|came back unchanged)|Rhea pass overridden|→ flagged|flagged\//i.test(l)) say('  ' + l.slice(0, 300));
}

// 2. Files written by this run.
const fresh = (p) => { try { return fs.statSync(p).mtime >= since; } catch (e) { return false; } };
const list = (dir) => { try { return fs.readdirSync(dir).map(f => path.join(dir, f)); } catch (e) { return []; } };
const roundFiles = list(CC).filter(p => /\.sent-back-\d+\.(md|json)$/.test(p) && fresh(p));
say('\n## Send-back round files this run: ' + roundFiles.length);
roundFiles.forEach(p => say('  ' + path.relative(ROOT, p)));
const flagged = list(path.join(CC, 'flagged')).filter(fresh);
const staged = list(path.join(CC, 'staged')).filter(fresh);
say('\n## Routed this run: staged ' + staged.filter(p => p.endsWith('.md')).length + ', flagged ' + flagged.filter(p => p.endsWith('.md')).length);
for (const p of flagged.concat(staged)) {
  if (!/\.json$/.test(p)) continue;
  let j; try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { continue; }
  const sb = j.sentBack;
  const flags = Array.isArray(j.flags) ? j.flags.length : (j.flags ? 1 : 0);
  say('  ' + path.relative(CC, p) + (sb ? ' — sentBack ' + JSON.stringify(sb).slice(0, 400) : '') + (flags ? ' — flags ' + flags : ''));
}

// 3. Scoreboard rows this run.
const boards = list(CC).filter(p => /reward-loop-c\d+\.jsonl$/.test(p) && fresh(p));
say('\n## Scoreboard files touched: ' + boards.map(p => path.basename(p)).join(', '));
for (const b of boards) {
  for (const l of fs.readFileSync(b, 'utf8').trim().split('\n')) {
    let r; try { r = JSON.parse(l); } catch (e) { continue; }
    // rows carry a local date only (cron-desk-run.js:1655); the run's day = since's local date
    if (r.date !== DAY) continue;
    const cs = r.contractScore || {};
    say('  ' + r.persona + ' ' + r.disposition + ' score ' + cs.score + '/' + cs.max + ' rhea ' + r.rheaPass + (r.sentBack ? ' sentBack ' + JSON.stringify(r.sentBack) : ''));
  }
}

// 4. Card reads (engine.394 Task 5's first live use).
const traces = list(CC).filter(p => p.endsWith('.tooltrace.json'));
let cards = 0, misses = 0;
say('\n## dossier_read calls this run');
for (const p of traces) {
  let j; try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { continue; }
  if (new Date(j.ranAt || 0) < since) continue;
  for (const c of j.calls || []) {
    if (c.tool !== 'dossier_read') continue;
    const head = String(c.resultHead || '');
    const miss = /no card|not found|needs a player|error|unavailable/i.test(head.slice(0, 200));
    miss ? misses++ : cards++;
    say('  ' + path.basename(p).replace('.tooltrace.json', '') + ' ' + JSON.stringify(c.input) + ' → ' + (miss ? 'MISS ' : 'card ') + head.slice(0, 140).replace(/\n/g, ' / '));
  }
}
say('  total: ' + cards + ' card, ' + misses + ' miss');

// 5. Delivery (18:45).
const dl = fs.readFileSync(path.join(ROOT, 'logs', 'deliver-articles.log'), 'utf8').split('\n');
// the log has no timestamps: show the block after the second-to-last 'item(s) delivered' line (the newest run)
const ends = dl.map((l, i) => /item\(s\) delivered/.test(l) ? i : -1).filter(i => i >= 0);
const dseg = dl.slice(ends.length > 1 ? ends[ends.length - 2] + 1 : 0);
say('\n## Delivery log, newest run (' + dseg.length + ' lines; check it is after 18:45 by the file names)');
dseg.filter(l => /sent back|GATE-FLAGGED|fixed|still flagged|posted|delivered|error/i.test(l)).slice(0, 30).forEach(l => say('  ' + l.slice(0, 250)));

console.log(out.join('\n'));
