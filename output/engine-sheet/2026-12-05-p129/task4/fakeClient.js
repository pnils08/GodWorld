#!/usr/bin/env node
/**
 * pipeline.129 Task 4 — a stand-in for the commander client's shutdown, nothing
 * else. Mirrors commander.ts:405-413 + :489-519 and loop.ts:105:
 *   - 1st SIGINT: "Shutting down gracefully", running=false; the game command in
 *     flight is NOT aborted (no signal on the request) and returns INFLIGHT_MS
 *     after launch; only then does the loop see the abort and write the handoff
 *     (a HANDOFF_MS model call, measured 2-4 s), then exit 0.
 *   - 2nd SIGINT: "Force quit", exit 1, no handoff (commander.ts:406-409).
 * No network, no model, no game. Writes the handoff to HANDOFF_FILE.
 *
 * env: INFLIGHT_MS  how long the in-flight command still runs after SIGINT
 *      HANDOFF_MS   the handoff model call (default 3000)
 *      IDLE_TURNS_N emit this many turn_end events with no tool_call at start
 *                   (drives the runner's idle stop)
 *      HANDOFF_FILE where "the captain's log" goes
 */
const fs = require('fs');
const INFLIGHT_MS = Number(process.env.INFLIGHT_MS || 0);
const HANDOFF_MS = Number(process.env.HANDOFF_MS || 3000);
const IDLE_N = Number(process.env.IDLE_TURNS_N || 0);
const FILE = process.env.HANDOFF_FILE;
const t0 = Date.now();
const log = (tag, msg) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's [' + tag + '] ' + msg);

let running = true, sigints = 0;
process.on('SIGINT', () => {
  sigints++;
  if (!running) { log('system', 'Force quit'); process.exit(1); }
  log('system', 'Shutting down gracefully... (press Ctrl+C again to force quit)');
  running = false;
  // The command in flight runs to completion: the client awaits it with no signal.
  setTimeout(afterInflight, INFLIGHT_MS);
});

function afterInflight() {
  if (INFLIGHT_MS) {
    console.log(JSON.stringify({ event: 'tool_call', tick: 99, tool: 'game', args: { command: 'spacemolt/jump' } }));
    log('system', 'Turn aborted during tool execution');
  }
  log('system', 'Generating session handoff...');
  setTimeout(() => {
    fs.writeFileSync(FILE, '[Session Handoff] - jumped to sol; next: mine the main belt\n');
    log('system', "Handoff saved to captain's log");
    log('system', 'Agent stopped.');
    process.exit(0);
  }, HANDOFF_MS);
}

// The pilot's night: idle turns (if asked), then a long jump launched and waiting.
for (let i = 0; i < IDLE_N; i++) console.log(JSON.stringify({ event: 'turn_end', tick: i + 1 }));
log('tool', 'spacemolt/jump target_system=sol');
setInterval(() => {}, 1 << 30);   // stay alive until signalled
