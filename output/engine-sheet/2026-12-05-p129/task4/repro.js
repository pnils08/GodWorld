#!/usr/bin/env node
/**
 * pipeline.129 Task 4 (G-EC-p125b / review F4) — offline repro: the pilot's
 * handoff lost under the old shutdown and saved under the new one.
 *
 * The runner itself cannot be hand-run here (the spend guard blocks any load of
 * the runner: it reads the OpenRouter key). So this drives the runner's stop
 * module (scripts/undockedStop.js: createStopper, GRACE_MS, HANDOFF_SAVED_LINE)
 * with the exact stop wiring of the runner's main(), old (HEAD bd7f01bea,
 * runner lines 274-294) beside new, against fakeClient.js — a real child
 * process taking real signals with the client's shutdown order
 * (commander.ts:405-413, :489-519). No network, model, game or sheet.
 *
 * Scenarios are shaped on the measured nights (measureShutdown.js):
 *   idle      nothing in flight at SIGINT (11-14, 11-25)          handoff ~3 s
 *   jump      jump launched ~10 s before the window (11-12 shape) 58 s left
 *   mine-cut  in-flight mine + handoff call past 15 s (11-06)     14 s left
 *   double    idle stop, then the window fires mid-shutdown       5 s left
 *   travel    long travel (11-18 shape), past the new grace       120 s left
 *
 * Usage: node repro.js     (~105 s; every scenario runs old and new in parallel)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../../../scripts/undockedStop');

const FAKE = path.join(__dirname, 'fakeClient.js');
const OLD_GRACE_MS = 15000;   // HEAD runner line 47
const WINDOW_MS = 1500;       // the 20-min window, shortened: only the shutdown is under test
const ANSI_RE = /\x1b\[[0-9;]*m/g;

// The runner's idle stop (createCompletionTracker, IDLE_TURNS 15) — the same in
// old and new; only what it triggers is under test.
const IDLE_TURNS = 15;
function idleTracker() {
  let idle = 0;
  return { push(line) {
    const e = JSON.parse(line);
    if (e.event === 'turn_end') idle++; else if (e.event === 'tool_call') idle = 0;
    return idle >= IDLE_TURNS;
  } };
}

const SCEN = [
  { name: 'idle', inflight: 0 },
  { name: 'jump', inflight: 58000 },
  { name: 'mine-cut', inflight: 14000 },
  { name: 'double', inflight: 5000, idleN: IDLE_TURNS },
  { name: 'travel', inflight: 120000 },
];

function fly(scen, mode) {
  return new Promise(resolve => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p129t4-'));
    const handoffFile = path.join(dir, 'captains_log.txt');
    // A clean env: no key reaches the fake.
    const child = spawn(process.execPath, [FAKE], { env: {
      PATH: process.env.PATH, INFLIGHT_MS: String(scen.inflight), HANDOFF_MS: '3000',
      IDLE_TURNS_N: String(scen.idleN || 0), HANDOFF_FILE: handoffFile } });
    let logText = '';
    child.stdout.on('data', c => { logText += c; });
    child.stderr.on('data', c => { logText += c; });

    const tracker = idleTracker();
    let completed = false, timedOut = false, lineBuf = '', sigints = 0, killer, stopper = null;
    const send = sig => { if (sig === 'SIGINT') sigints++; child.kill(sig); };
    const t0 = Date.now();

    if (mode === 'old') {
      // HEAD runner lines 274-294, verbatim apart from send().
      child.stdout.on('data', chunk => {
        lineBuf += chunk.toString('utf8').replace(ANSI_RE, '');
        let idx;
        while ((idx = lineBuf.indexOf('\n')) >= 0) {
          const line = lineBuf.slice(0, idx).trim(); lineBuf = lineBuf.slice(idx + 1);
          if (!line.startsWith('{"event"')) continue;
          if (!completed && tracker.push(line)) { completed = true; try { send('SIGINT'); } catch (_) {} }
        }
      });
      killer = setTimeout(() => {
        timedOut = true;
        send('SIGINT');
        setTimeout(() => { try { send('SIGKILL'); } catch (_) {} }, OLD_GRACE_MS).unref();
      }, WINDOW_MS);
    } else {
      // The new main() wiring.
      stopper = S.createStopper(send, S.GRACE_MS);
      child.stdout.on('data', chunk => {
        lineBuf += chunk.toString('utf8').replace(ANSI_RE, '');
        let idx;
        while ((idx = lineBuf.indexOf('\n')) >= 0) {
          const line = lineBuf.slice(0, idx).trim(); lineBuf = lineBuf.slice(idx + 1);
          if (!line.startsWith('{"event"')) continue;
          if (!completed && tracker.push(line) && !stopper.stopping) { completed = true; stopper.stop('pilot-stopped'); }
        }
      });
      killer = setTimeout(() => { timedOut = stopper.stop('window'); }, WINDOW_MS);
    }

    child.on('close', (code, signal) => {
      if (stopper) stopper.closed();
      clearTimeout(killer);
      resolve({
        scenario: scen.name, mode, exit: code === null ? signal : code, sigints,
        stopReason: stopper ? (stopper.reason || 'exit') : (completed ? 'pilot-stopped' : (timedOut ? 'window' : 'exit')),
        shutdownS: +((Date.now() - t0 - (scen.idleN ? 0 : WINDOW_MS)) / 1000).toFixed(1),
        handoffInLog: logText.includes(S.HANDOFF_SAVED_LINE),   // what parseLog's handoffSaved reads
        handoffOnDisk: fs.existsSync(handoffFile),
        killedAfterGrace: stopper ? stopper.killed : signal === 'SIGKILL',
      });
      fs.rmSync(dir, { recursive: true, force: true });
    });
  });
}

(async () => {
  console.log('old grace ' + OLD_GRACE_MS / 1000 + ' s, new grace ' + S.GRACE_MS / 1000 + ' s; window ' + WINDOW_MS + ' ms');
  const runs = await Promise.all(SCEN.flatMap(s => [fly(s, 'old'), fly(s, 'new')]));
  console.table(runs);
  const want = { idle: [true, true], jump: [false, true], 'mine-cut': [false, true], double: [false, true], travel: [false, false] };
  let bad = 0;
  for (const r of runs) {
    const exp = want[r.scenario][r.mode === 'old' ? 0 : 1];
    if (r.handoffOnDisk !== exp || r.handoffInLog !== exp) { bad++; console.log('UNEXPECTED: ' + r.scenario + ' ' + r.mode); }
    if (r.mode === 'new' && r.sigints !== 1) { bad++; console.log('UNEXPECTED: new sent ' + r.sigints + ' SIGINTs in ' + r.scenario); }
  }
  console.log(bad ? bad + ' unexpected' : 'all as expected: old loses jump/mine-cut/double, new saves them; travel past the grace is lost under both');
  process.exit(bad ? 1 : 0);
})();
