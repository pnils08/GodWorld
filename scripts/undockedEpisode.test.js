'use strict';

const E = require('./undockedEpisode');

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { failed++; console.error('  FAIL ' + name + (detail ? ': ' + detail : '')); }
}

const call = cmd => JSON.stringify({ event: 'tool_call', tick: 0, ts: 'x', tool: 'game', args: { command: cmd } });
const err = cmd => JSON.stringify({ event: 'tool_error', tick: 0, ts: 'x', tool: 'game', args: { command: cmd } });
const turn = () => JSON.stringify({ event: 'turn_end', tick: 0, ts: 'x' });
const idle = (t, n) => { let r = false; for (let i = 0; i < n; i++) r = t.push(turn()); return r; };

// research.31 (2026-10-30): the captain's log is not a stop token. Daphne
// Stafford's 10-29 night ended at ~5 min on log + dock under the old rule.
let t = E.createCompletionTracker();
t.push(call('spacemolt/dock'));
check('log while docked does not end the night', t.push(call('spacemolt_social/captains_log_add')) === false && t.complete === false);
check('the pilot keeps flying after the log', t.push(call('spacemolt/undock')) === false);

// The night ends when the pilot stops calling the console for IDLE_TURNS turns.
t = E.createCompletionTracker();
t.push(call('spacemolt/undock'));
check('IDLE_TURNS - 1 idle turns do not end it', idle(t, E.IDLE_TURNS - 1) === false);
check('the IDLE_TURNS-th idle turn ends it', t.push(turn()) === true && t.complete === true);
check('calls are counted', t.toolCalls === 1);

// A console call resets the idle count (Taveras 10-16 never passed 2 idle turns).
t = E.createCompletionTracker();
idle(t, E.IDLE_TURNS - 1);
t.push(call('spacemolt/get_status'));
check('a call resets the idle count', idle(t, E.IDLE_TURNS - 1) === false);

// tool_error events are failed attempts: they do not reset the idle count.
t = E.createCompletionTracker();
idle(t, E.IDLE_TURNS - 1);
t.push(err('spacemolt/mine'));
check('a failed call does not reset the idle count', t.push(turn()) === true);

// Simone Adesanya 10-10: 2 calls, then narration — ends at the idle limit.
t = E.createCompletionTracker();
t.push(call('spacemolt/undock'));
t.push(call('spacemolt/get_poi'));
check('a narrating pilot ends at the idle limit', idle(t, E.IDLE_TURNS) === true && t.toolCalls === 2);

// Non-command lines are inert (status_log has no args.command; junk fails parse).
t = E.createCompletionTracker();
check('non-JSON inert', t.push('not json at all') === false);
check('status_log inert', t.push(JSON.stringify({ event: 'tool_call', tool: 'status_log', args: { category: 'info', message: 'docking now' } })) === false && t.toolCalls === 0);

// The end is sticky: a later call does not reopen the night.
t = E.createCompletionTracker();
idle(t, E.IDLE_TURNS);
check('ended stays ended', t.push(call('spacemolt/undock')) === true);

// codex research.31 F4: replay every saved flight through the tracker. No pilot
// who came back to the console after a pause may be cut before that call.
const fs = require('fs'), path = require('path');
const epDir = path.join(__dirname, '..', 'output', 'spacemolt-show', 'episodes');
const logs = fs.existsSync(epDir) ? fs.readdirSync(epDir).filter(f => f.endsWith('.log')) : [];
const cut = [];
let resumedAfter8 = 0;
logs.forEach(function (f) {
  t = E.createCompletionTracker();
  let endedAt = -1, lastCall = -1, idleRun = 0, maxResumed = 0;
  fs.readFileSync(path.join(epDir, f), 'utf8').split('\n').forEach(function (line, i) {
    if (t.push(line) && endedAt < 0) endedAt = i;
    let e; try { e = JSON.parse(line); } catch (_) { return; }
    if (e.event === 'turn_end') idleRun++;
    if (e.event === 'tool_call' && e.args && typeof e.args.command === 'string') {
      lastCall = i; maxResumed = Math.max(maxResumed, idleRun); idleRun = 0;
    }
  });
  if (maxResumed >= 8) resumedAfter8++;
  if (endedAt >= 0 && endedAt < lastCall) cut.push(f);
});
check('saved flights replay: the idle stop never cuts a pilot who resumed (' + logs.length + ' logs)',
  logs.length > 0 && cut.length === 0, cut.join(', '));
check('the replay includes the pauses that 8 turns cut (Jumper 09-03, Lopez 09-28)', resumedAfter8 >= 2);
check('the default window is the brief\'s twenty minutes',
  E.parseArgs(['node', 'x', '--session', 's']).minutes === require('./undockedMissionBrief').WINDOW_MINUTES);

// 2026-10-30: a runner killed mid-flight left its lock and refused every later flight.
const os = require('os');
const lk = path.join(os.tmpdir(), 'undocked-lock-test-' + process.pid);
fs.writeFileSync(lk, '2147483646');           // a pid that is not running
check('a dead pid\'s lock is cleared, the flight may start', E.lockHeld(lk, '[test]') === false && !fs.existsSync(lk));
fs.writeFileSync(lk, String(process.pid));     // a live pid
check('a live pid\'s lock is held', E.lockHeld(lk, '[test]') === true && fs.existsSync(lk));
fs.writeFileSync(lk, '');                      // names no pid (a torn write)
check('a lock naming no pid is cleared', E.lockHeld(lk, '[test]') === false && !fs.existsSync(lk));
check('no lock is not held', E.lockHeld(lk, '[test]') === false);

// pipeline.125 C2: the meter reads both event shapes and prices by model
const oldLog = [
  '{"event":"turn_end","tick":3,"totalTokensIn":1000,"totalTokensOut":100}',
  '{"event":"tool_error","tick":4}',
].join('\n');
const o = E.parseLog(oldLog);
check('125 old client: tokens from turn_end, cache and calls unmeasured (null)',
  o.tokensIn === 1000 && o.tokensOut === 100 && o.tokensCacheRead === null && o.llmCalls === null && o.usageEvents === 0 && o.toolErrors === 1);
const newLog = [
  '{"event":"usage","tick":1,"totalTokensIn":400,"totalTokensOut":40,"totalTokensCacheRead":0,"calls":1}',
  '{"event":"turn_end","tick":2,"totalTokensIn":400,"totalTokensOut":40,"totalTokensCacheRead":0,"calls":1}',
  '{"event":"usage","tick":3,"totalTokensIn":700,"totalTokensOut":90,"totalTokensCacheRead":3000,"calls":2}',
  '{"event":"usage","tick":4,"totalTokensIn":900,"totalTokensOut":120,"totalTokens',   // torn last line
].join('\n');
const n = E.parseLog(newLog);
check('125 new client: a call after the last turn_end is counted', n.tokensIn === 700 && n.tokensOut === 90 && n.llmCalls === 2 && n.usageEvents === 2);
check('125 new client: cached tokens counted', n.tokensCacheRead === 3000);
check('125 turns stay the last turn_end tick', n.turns === 2);
const P = { asOf: '2026-12-05', models: { 'anthropic/claude-haiku-5.5': { in: 0.1, out: 0.5 }, 'x/cached': { in: 1, out: 2, cacheRead: 0.1 } } };
const h = E.priceNight({ tokensIn: 1e6, tokensOut: 1e6, tokensCacheRead: 5e6 }, 'openrouter/anthropic/claude-haiku-5.5', P);
check('125 no cache price: in/out priced, cacheUnpriced (agy B3)', h.costUsd === 0.6 && h.cacheUnpriced === true);
const c = E.priceNight({ tokensIn: 1e6, tokensOut: 1e6, tokensCacheRead: 5e6 }, 'x/cached', P);
check('125 cache price: cached tokens added', c.costUsd === 3.5 && c.cacheUnpriced === false);
check('125 unknown model: cost null', E.priceNight({ tokensIn: 1, tokensOut: 1 }, 'y/unknown', P).costUsd === null);
check('125 the price file loads and prices the pilot', E.priceNight({ tokensIn: 0, tokensOut: 0 }, 'openrouter/anthropic/claude-haiku-5.5', E.loadPrices()).costUsd === 0);

// pipeline.129 (the night's clock): the client is told the runner's window.
const ce = E.clientEnv({ PATH: '/x', OPENROUTER_API_KEY: 'old' }, 20, 'k');
check('clock: the client env names the window in minutes', ce.UNDOCKED_WINDOW_MINUTES === '20');
check('clock: the key and the rest of the env pass through', ce.OPENROUTER_API_KEY === 'k' && ce.PATH === '/x');
check('clock: a --minutes override reaches the client', E.clientEnv({}, E.parseArgs(['node', 'x', '--session', 's', '--minutes', '7']).minutes, 'k').UNDOCKED_WINDOW_MINUTES === '7');
check('clock: the spawn uses it', require('fs').readFileSync(require.resolve('./undockedEpisode'), 'utf8').includes('env: clientEnv(process.env, a.minutes,'));

if (failed) { console.error('undockedEpisode: ' + failed + ' FAIL'); process.exit(1); }
console.log('undockedEpisode: ok');
