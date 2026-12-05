'use strict';

// pipeline.129 Task 4: one SIGINT per flight, SIGKILL only after the grace, disarmed on close. Fake timers; no child.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { GRACE_MS, createStopper, HANDOFF_SAVED_LINE } = require('./undockedStop');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };

function fakeTimers() {
  let t = 0, seq = 0;
  const pending = new Map();
  return {
    setTimeout(fn, ms) { const id = ++seq; pending.set(id, { fn, at: t + ms }); return id; },
    clearTimeout(id) { pending.delete(id); },
    now: () => t,
    advance(ms) {
      t += ms;
      for (const [id, p] of [...pending]) if (p.at <= t) { pending.delete(id); p.fn(); }
    },
  };
}

ok('two stops send one SIGINT; the first reason sticks', () => {
  const sent = [], T = fakeTimers();
  const s = createStopper(sig => sent.push(sig), 1000, T);
  assert.strictEqual(s.stop('pilot-stopped'), true);
  assert.strictEqual(s.stop('window'), false);
  assert.deepStrictEqual(sent, ['SIGINT']);
  assert.strictEqual(s.reason, 'pilot-stopped');
  assert.strictEqual(s.stopping, true);
});

ok('SIGKILL only at the grace', () => {
  const sent = [], T = fakeTimers();
  const s = createStopper(sig => sent.push(sig), 1000, T);
  s.stop('window');
  T.advance(999);
  assert.deepStrictEqual(sent, ['SIGINT']);
  T.advance(1);
  assert.deepStrictEqual(sent, ['SIGINT', 'SIGKILL']);
  assert.strictEqual(s.killed, true);
});

ok('close before the grace disarms the kill; shutdownMs is SIGINT -> close', () => {
  const sent = [], T = fakeTimers();
  const s = createStopper(sig => sent.push(sig), 1000, T);
  s.stop('window');
  T.advance(400);
  s.closed();
  T.advance(5000);
  assert.deepStrictEqual(sent, ['SIGINT']);
  assert.strictEqual(s.killed, false);
  assert.strictEqual(s.shutdownMs, 400);
});

ok('a stop after the client closed sends nothing', () => {
  const sent = [], T = fakeTimers();
  const s = createStopper(sig => sent.push(sig), 1000, T);
  s.closed();
  assert.strictEqual(s.stop('window'), false);
  assert.deepStrictEqual(sent, []);
  assert.strictEqual(s.shutdownMs, null);
});

ok('a send that throws does not break the stopper', () => {
  const T = fakeTimers();
  const s = createStopper(() => { throw new Error('ESRCH'); }, 1000, T);
  assert.strictEqual(s.stop('window'), true);
  T.advance(1000);
  assert.strictEqual(s.killed, true);
});

ok('the grace covers the longest jump (79 s) and the handoff call timeout (20 s)', () => {
  assert.ok(GRACE_MS >= 79000 + 20000, String(GRACE_MS));
});

ok('the handoff line is the client\'s own', () => {
  const src = path.join(__dirname, '..', 'output', 'kimi', 'spacemolt-phase0', 'commander', 'src', 'commander.ts');
  if (!fs.existsSync(src)) { console.log('     (client source absent — skipped)'); return; }
  assert.ok(fs.readFileSync(src, 'utf8').includes(HANDOFF_SAVED_LINE));
});

ok('the cron flight timeout adds the grace', () => {
  const run = fs.readFileSync(path.join(__dirname, 'cron-undocked-run.js'), 'utf8');
  assert.ok(/timeout: \(Number\(minutes\) \* 60 \+ 120\) \* 1000 \+ require\('\.\/undockedStop'\)\.GRACE_MS/.test(run));
});

console.log('undockedStop: ok (' + n + ')');
