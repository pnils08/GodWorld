#!/usr/bin/env node
/**
 * pipeline.129 Task 4 (G-EC-p125b / review F4) — read-only measurement.
 * For every episode log with a window stop: what was in flight when SIGINT
 * landed, how long the client took from SIGINT to "Handoff saved" (or to the
 * end of the log), and how long each in-flight game command ran.
 *
 * Usage: node measureShutdown.js [episodesDir]   (default: the live episodes dir)
 * Reads logs only. No model call, no game call, no sheet.
 */
const fs = require('fs');
const path = require('path');

const DIR = process.argv[2] || '/root/GodWorld/output/spacemolt-show/episodes';
const ANSI = /\x1b\[[0-9;]*m/g;
const T = /^(\d\d):(\d\d):(\d\d) \[(\w+)\] ?(.*)$/;
const sec = (h, m, s) => (+h) * 3600 + (+m) * 60 + (+s);
// Console lines carry local HH:MM:SS; JSON events carry UTC ts. The offset is
// read per log (DST moved it on 11-01): the console line right after an event.
function tzOffsetHours(lines) {
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].startsWith('{"event"')) continue;
    const m = T.exec(lines[i + 1]); if (!m) continue;
    try {
      const d = new Date(JSON.parse(lines[i]).ts);
      const diff = sec(m[1], m[2], m[3]) - sec(d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
      return Math.round(diff / 3600);
    } catch (_) {}
  }
  return 0;
}
function evSec(line, off) {
  const d = new Date(JSON.parse(line).ts);
  return ((sec(d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()) + off * 3600) % 86400 + 86400) % 86400;
}

function analyse(file) {
  const lines = fs.readFileSync(file, 'utf8').replace(ANSI, '').split('\n');
  let sigint = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i].includes('Shutting down gracefully')) { sigint = i; break; }
  if (sigint < 0) return null;
  const tOf = l => { const m = T.exec(l); return m ? sec(m[1], m[2], m[3]) : null; };
  const tSig = tOf(lines[sigint]);
  // What was in flight: walk back to the last console "[tool]" line and see
  // whether its JSON event (tool_call/tool_error) landed before SIGINT.
  let inflight = 'llm-or-pause', cmd = null, tStart = null;
  for (let i = sigint - 1; i >= 0; i--) {
    const l = lines[i];
    if (l.startsWith('{"event":"tool_call"') || l.startsWith('{"event":"tool_error"') || l.startsWith('{"event":"turn_end"')) break;
    const m = T.exec(l);
    if (m && m[4] === 'tool') {
      inflight = 'game-command';
      const c = /(spacemolt[\w_]*\/\w+|status_log|todo_\w+|\w+_log)/.exec(m[5]);
      cmd = c ? c[1] : m[5].slice(0, 40);
      tStart = tOf(l);
      break;
    }
  }
  const after = lines.slice(sigint + 1);
  const find = re => { const l = after.find(x => re.test(x)); return l ? tOf(l) : null; };
  const tAbort = find(/Turn aborted/);
  const tGen = find(/Generating session handoff/);
  const tNote = find(/\[info\] Handoff note/);
  const tSaved = find(/Handoff saved to captain/);
  const tFailed = find(/Handoff failed|No handoff generated|Failed to save handoff/);
  let tLast = null;
  for (let i = lines.length - 1; i > sigint; i--) { const t = tOf(lines[i]); if (t !== null) { tLast = t; break; } }
  // In-flight command finished after SIGINT? its tool_call event ts (UTC) vs the console start.
  let cmdRan = null;
  if (inflight === 'game-command') {
    const ev = after.find(x => x.startsWith('{"event":"tool_call"') || x.startsWith('{"event":"tool_error"'));
    if (ev) { try { cmdRan = evSec(ev, tzOffsetHours(lines)) - tStart; } catch (_) {} }
  }
  const rel = t => (t === null || tSig === null ? null : t - tSig);
  return {
    file: path.basename(file),
    inflight, cmd, cmdAgeAtSigint: tStart === null ? null : tSig - tStart, cmdRanTotal: cmdRan,
    abort: rel(tAbort), gen: rel(tGen), note: rel(tNote), saved: rel(tSaved), failed: rel(tFailed), last: rel(tLast),
    handoffGenSecs: (tGen !== null && tNote !== null) ? tNote - tGen : null,
  };
}

// Durations of every completed game command of the same kinds, across all logs
// (console start line -> its JSON event ts), to size how long a command can block.
function commandDurations(files) {
  const by = {};
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').replace(ANSI, '').split('\n');
    let pending = null;
    const off = tzOffsetHours(lines);
    for (const l of lines) {
      const m = T.exec(l);
      if (m && m[4] === 'tool') {
        const c = /(spacemolt[\w_]*\/\w+)/.exec(m[5]);
        pending = c ? { cmd: c[1], t: sec(m[1], m[2], m[3]) } : null;
        continue;
      }
      if (pending && (l.startsWith('{"event":"tool_call"') || l.startsWith('{"event":"tool_error"'))) {
        try {
          const dur = evSec(l, off) - pending.t;
          if (dur >= 0 && dur < 3600) (by[pending.cmd] = by[pending.cmd] || []).push(dur);
        } catch (_) {}
        pending = null;
      }
    }
  }
  const out = {};
  for (const [k, v] of Object.entries(by)) {
    v.sort((a, b) => a - b);
    out[k] = { n: v.length, p50: v[Math.floor(v.length / 2)], p90: v[Math.floor(v.length * 0.9)], max: v[v.length - 1] };
  }
  return out;
}

const all = fs.readdirSync(DIR).filter(f => f.endsWith('.log')).map(f => path.join(DIR, f));
const haiku = all.filter(f => {
  const side = f.replace(/\.log$/, '.json');
  try { return /haiku/.test(JSON.parse(fs.readFileSync(side, 'utf8')).model); } catch (_) { return false; }
});
const rows = haiku.map(analyse).filter(Boolean);
console.log('Haiku nights with a SIGINT in the log: ' + rows.length + ' of ' + haiku.length + ' haiku logs');
console.table(rows.map(r => ({ file: r.file.replace(/^undocked-/, '').replace(/\.log$/, ''), inflight: r.inflight, cmd: r.cmd,
  cmdAge: r.cmdAgeAtSigint, cmdTotal: r.cmdRanTotal, abort: r.abort, gen: r.gen, genSecs: r.handoffGenSecs, saved: r.saved, last: r.last })));
const saved = rows.filter(r => r.saved !== null), lost = rows.filter(r => r.saved === null);
const cnt = (rs, k) => rs.reduce((a, r) => (a[r[k] || 'none'] = (a[r[k] || 'none'] || 0) + 1, a), {});
console.log('saved ' + saved.length + ' / lost ' + lost.length);
console.log('in flight at SIGINT — saved:', cnt(saved, 'inflight'), ' lost:', cnt(lost, 'inflight'));
console.log('lost-night commands in flight:', cnt(lost, 'cmd'));
console.log('SIGINT -> Handoff saved (s), saved nights:', saved.map(r => r.saved).sort((a, b) => a - b).join(','));
console.log('handoff model call (Generating -> note, s):', rows.filter(r => r.handoffGenSecs !== null).map(r => r.handoffGenSecs).sort((a, b) => a - b).join(','));
console.log('lost nights reaching "Generating session handoff":', lost.filter(r => r.gen !== null).length);
console.log('\nGame command durations, all ' + all.length + ' logs (console start -> event ts, s):');
console.table(commandDurations(all));
