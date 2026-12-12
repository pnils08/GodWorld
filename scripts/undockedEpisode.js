#!/usr/bin/env node
/**
 * undockedEpisode.js — UNDOCKED bounded episode runner (plan 1.1:
 * docs/plans/2026-08-07-spacemolt-game-show.md; design:
 * output/kimi/spacemolt-phase0/phase1-runner-adapter-design.md)
 *
 * Wrapper around SpaceMolt/commander. One mission per episode, wall-clock
 * capped, recovery-aware brief, durable per-episode log + JSON sidecar.
 * Crontab-scheduled one-shot — NEVER pm2 cron_restart (plan principle 5).
 *
 * Hard rules (verify-001/002 lessons):
 *   - The cast account must be PRE-MINTED and its credentials pre-seeded in
 *     commander's sessions/<name>/credentials.json. This wrapper refuses to
 *     run without it, and every mission brief must forbid register/login —
 *     a self-registering agent burns the episode hallucinating codes.
 *   - Stop = the pilot stops calling the console (IDLE_TURNS idle turns ->
 *     graceful SIGINT) or wall-clock timeout -> SIGINT -> commander's
 *     AbortSignal seam (clean exit, handoff written), SIGKILL only after a
 *     grace period. research.31 (2026-10-30): the captain's log is no longer
 *     a stop token; the sidecar's stopReason says how the night ended.
 *
 * Usage:
 *   node scripts/undockedEpisode.js --session undocked-pop00962 \
 *       --mission-file missions/pop00962.txt [--minutes 20] \
 *       [--model openrouter/anthropic/claude-haiku-5.5]
 *   node scripts/undockedEpisode.js --session X --preflight-only
 *   [--commander <dir>]  client tree (default output/kimi/spacemolt-phase0/commander)
 *   [--out-dir <dir>]    where the log + sidecar go (default the episodes dir;
 *                        the runner lock stays in the episodes dir either way)
 *
 * Prices: scripts/undockedPrices.json (pipeline.125 C2).
 *
 * Env: OPENROUTER_API_KEY (loaded from the canonical godworld env file).
 * Writes: output/spacemolt-show/episodes/<session>-<ts>.log (+ .json sidecar)
 *         (plan names logs/spacemolt-show/ as the eventual home — engine-sheet
 *         territory; output/ holds them until that wiring lands)
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const COMMANDER = path.join(ROOT, 'output', 'kimi', 'spacemolt-phase0', 'commander');
const EP_DIR = path.join(ROOT, 'output', 'spacemolt-show', 'episodes');
const LOCK = path.join(EP_DIR, '.runner.lock');
// pipeline.129 Task 4 (G-EC-p125b): one SIGINT, SIGKILL GRACE_MS (100 s, was
// 15 s) later, so the pilot's handoff saves — why and the numbers: undockedStop.js.
const { GRACE_MS, createStopper, HANDOFF_SAVED_LINE } = require('./undockedStop');

function parseArgs(argv) {
  // codex research.31 F5: the default window is the brief's, so a direct run
  // never cuts a pilot the brief promised twenty minutes.
  const a = { session: null, mission: null, missionFile: null,
              minutes: require('./undockedMissionBrief').WINDOW_MINUTES,
              // research.31 (builder 2026-10-30, "Switch it to haiku"): Claude Haiku 5.5,
              // OpenRouter list $0.100 / $0.500 per M in/out (~$0.015 a night at 10-30's
              // size). deepseek-chat flew all 70 nights to 10-30 (0 points that night);
              // deepseek-v4-flash-0731 scored 14.03 on the isolated 20-min test.
              model: 'openrouter/anthropic/claude-haiku-5.5', preflightOnly: false,
              // pipeline.125 C2: a client tree and a sidecar dir other than the cron's,
              // for a proof flight. Relative paths resolve against the caller's cwd.
              commander: COMMANDER, outDir: EP_DIR };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--session') { a.session = v; i++; }
    else if (k === '--mission') { a.mission = v; i++; }
    else if (k === '--mission-file') { a.missionFile = v; i++; }
    else if (k === '--minutes') { a.minutes = parseFloat(v); i++; }
    else if (k === '--model') { a.model = v; i++; }
    else if (k === '--commander') { a.commander = path.resolve(v); i++; }
    else if (k === '--out-dir') { a.outDir = path.resolve(v); i++; }
    else if (k === '--preflight-only') { a.preflightOnly = true; }
    else { console.error('unknown arg: ' + k); process.exit(2); }
  }
  if (!(Number.isFinite(a.minutes) && a.minutes > 0)) {
    console.error('--minutes needs a positive number, got ' + JSON.stringify(a.minutes)); process.exit(2);
  }
  return a;
}

// infrastructure.21 Task 3: name = the env line to read; the episode's own class key (W9) first, the shared key after
function loadKey(name) {
  name = name || 'OPENROUTER_API_KEY';
  if (String(process.env[name] || '').trim()) return String(process.env[name]).trim();
  for (const envPath of ['/root/.config/godworld/.env', path.join(ROOT, '.env')]) {
    try {
      for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
        if (line.startsWith(name + '=')) {
          return line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '');
        }
      }
    } catch (_) { /* try next */ }
  }
  return null;
}

function preflight(a) {
  const problems = [];
  const commander = a.commander || COMMANDER;
  const credPath = path.join(commander, 'sessions', a.session, 'credentials.json');
  if (!fs.existsSync(commander)) problems.push('commander clone missing at ' + commander);
  if (!fs.existsSync(credPath)) {
    problems.push('no pre-seeded credentials at ' + path.relative(ROOT, credPath) +
      ' — mint the account via the Clerk registration code first; the agent must never self-register');
  }
  if (!loadKey()) problems.push('OPENROUTER_API_KEY not found in env files');
  const brief = a.mission || (a.missionFile && fs.existsSync(a.missionFile)
    ? fs.readFileSync(a.missionFile, 'utf8') : '');
  if (!brief.trim()) problems.push('no mission given (--mission or --mission-file), or mission file is empty');
  if (brief && !/never.*(register|login)/i.test(brief)) {
    problems.push('mission brief lacks the register/login prohibition (verify-001 failure mode)');
  }
  if (brief && !/refuel/i.test(brief)) {
    problems.push('mission brief lacks refuel authority (dead-miner failure mode)');
  }
  return problems;
}

// pipeline.125 C2: the meter reads two event shapes. Old client (19182e5): the
// cumulative counts ride only on turn_end, so calls after the last turn_end are
// lost (review U2) and cached prompt tokens are never counted (U1). New client
// (p125-meter): a `usage` event after every LLM call carries the same cumulative
// fields plus totalTokensCacheRead and calls. Tokens are the max over both
// shapes; `turns` stays the last turn_end's tick (usage events bump the client's
// tick too, so a new-client night shows a higher count than an old one).
// tokensCacheRead / llmCalls are null on an old-client log: unmeasured, not 0.
// pipeline.129 Task 4: handoffSaved = the client logged the pilot's handoff into
// the captain's log (commander.ts:512) before it stopped.
function parseLog(logText) {
  let tokensIn = 0, tokensOut = 0, toolErrors = 0, turns = 0;
  let tokensCacheRead = null, llmCalls = null, usageEvents = 0, handoffSaved = false;
  for (const line of logText.split('\n')) {
    if (line.includes('"event":"tool_error"')) toolErrors++;
    if (line.includes(HANDOFF_SAVED_LINE)) handoffSaved = true;
    const isTurn = line.includes('"event":"turn_end"');
    const isUsage = line.includes('"event":"usage"');
    if (!isTurn && !isUsage) continue;
    let e;
    try { e = JSON.parse(line.slice(line.indexOf('{'))); } catch (_) { continue; /* partial line */ }
    if (isTurn) turns = Math.max(turns, e.tick || 0);
    if (isUsage) usageEvents++;
    tokensIn = Math.max(tokensIn, e.totalTokensIn || 0);
    tokensOut = Math.max(tokensOut, e.totalTokensOut || 0);
    if (typeof e.totalTokensCacheRead === 'number') tokensCacheRead = Math.max(tokensCacheRead || 0, e.totalTokensCacheRead);
    if (typeof e.calls === 'number') llmCalls = Math.max(llmCalls || 0, e.calls);
  }
  return { turns, tokensIn, tokensOut, tokensCacheRead, llmCalls, usageEvents, toolErrors, handoffSaved };
}

// pipeline.125 C2 (review U3): price by model from scripts/undockedPrices.json,
// not a fixed Haiku formula. agy B3: costUsd is null ONLY when the model's in/out
// price is unknown; an unknown cache-read price prices in/out as before and sets
// cacheUnpriced. The `openrouter/` provider prefix is dropped for the lookup.
const PRICES_FILE = path.join(__dirname, 'undockedPrices.json');

function loadPrices(file) {
  return JSON.parse(fs.readFileSync(file || PRICES_FILE, 'utf8'));
}

function priceNight(stats, model, prices) {
  const id = String(model || '').replace(/^openrouter\//, '').toLowerCase();
  const p = (prices && prices.models && prices.models[id]) || null;
  const asOf = (prices && prices.asOf) || null;
  if (!p || !Number.isFinite(p.in) || !Number.isFinite(p.out)) {
    return { costUsd: null, cacheUnpriced: true, priceModel: id, priceAsOf: asOf };
  }
  let usd = (stats.tokensIn * p.in + stats.tokensOut * p.out) / 1e6;
  const cachePriced = Number.isFinite(p.cacheRead);
  if (cachePriced && stats.tokensCacheRead) usd += stats.tokensCacheRead * p.cacheRead / 1e6;
  return { costUsd: +usd.toFixed(4), cacheUnpriced: !cachePriced, priceModel: id, priceAsOf: asOf };
}

// Stop detection (research.31, builder 2026-10-30, codex agency proposal §2):
// the pilot decides when the night is over. The old end condition — "captain's
// log written while docked" — made the log a stop token: Daphne Stafford
// (10-29) wrote it after a dry belt and the night ended at ~5 minutes; Simone
// Adesanya (10-10) declined a live MAYDAY citing the hard stop. Now a night
// ends only when the pilot stops calling the console (IDLE_TURNS turn_end
// events with no tool_call — the research.29 Move 3 idle stop, which also ends
// a model that narrates instead of flying), or at the window (wall-clock cap),
// or when the client exits on its own. The sidecar records which: stopReason.
// Only SUCCESSFUL tool_call events reset the idle count.
const ANSI_RE = /\x1b\[[0-9;]*m/g;
// research.29 Move 3: Simone Adesanya 2026-10-10 made 2 real tool_calls, then
// 153 turn_end events of command-shaped prose until the cap (2.71M tokens in).
// Eric Taveras's 29-call mission night (2026-10-16) never passed 2 idle turns.
// codex research.31 F4: 8 cut pilots who were thinking, not done. Across the 69
// saved flights the longest idle run that was followed by more play is 10 turns
// (Belle Lopez 09-28; Merkin Jumper 09-03 ran 9, then took a mission); only 2
// flights ever paused 8+ and came back. 15 clears that with margin; a narrator
// still stops well before the window (the dead runs were 22-23 idle turns).
const IDLE_TURNS = 15;

// A lock names the pid that took it. It is held only while that process lives:
// a runner killed mid-flight (SIGKILL, a closed session) never runs its exit
// unlink, and before 2026-10-30 its lock refused every later flight, the
// nightly show included. A lock whose pid is gone, or that names no pid, is
// cleared and reported. A live pid — even one reused by another process —
// keeps the lock (the safe side: refuse, never overlap).
function lockHeld(lockPath, tag) {
  if (!fs.existsSync(lockPath)) return false;
  const pid = Number(String(fs.readFileSync(lockPath, 'utf8')).trim());
  if (Number.isInteger(pid) && pid > 0) {
    try { process.kill(pid, 0); return true; } catch (e) { if (e && e.code === 'EPERM') return true; }
  }
  console.error((tag || '[lock]') + ' stale lock ' + lockPath + ' (pid ' + (pid || 'none') + ' not running) — cleared');
  fs.unlinkSync(lockPath);
  return false;
}

// pipeline.129 (the night's clock): the client is told the window this runner cuts at, so its between-turn prompt
// can say how many of the brief's "about N minutes" are gone (commander src/loop.ts nightClockLine). The pilot was
// shown no clock: Amara Osei (Thu 2026-12-10) read the night as past its twenty minutes at 12 and stopped.
function clientEnv(base, minutes, key) {
  return { ...base, OPENROUTER_API_KEY: key, UNDOCKED_WINDOW_MINUTES: String(minutes) };
}

function createCompletionTracker(idleTurns) {
  const limit = idleTurns || IDLE_TURNS;
  let done = false, idle = 0, calls = 0;
  return {
    push(line) {
      let e;
      try { e = JSON.parse(line); } catch (_) { return done; }
      if (e.event === 'turn_end') {
        idle++;
        if (!done && idle >= limit) done = true;
        return done;
      }
      if (e.event !== 'tool_call' || !e.args || typeof e.args.command !== 'string') return done;
      idle = 0;
      calls++;
      return done;
    },
    get complete() { return done; },
    get idleTurns() { return idle; },
    get toolCalls() { return calls; },
  };
}

async function main() {
  const a = parseArgs(process.argv);
  if (!a.session) { console.error('--session required'); process.exit(2); }

  fs.mkdirSync(EP_DIR, { recursive: true });   // the lock stays here whatever --out-dir says: one flight at a time
  fs.mkdirSync(a.outDir, { recursive: true });
  const problems = preflight(a);
  if (problems.length) {
    console.error('[episode] PREFLIGHT FAILED:');
    problems.forEach(p => console.error('  - ' + p));
    process.exit(1);
  }
  console.log('[episode] preflight OK — session ' + a.session + ', cap ' + a.minutes + ' min, model ' + a.model +
    (a.commander !== COMMANDER ? ', commander ' + a.commander : '') + (a.outDir !== EP_DIR ? ', out ' + a.outDir : ''));
  if (a.preflightOnly) return;

  if (lockHeld(LOCK, '[episode]')) {
    console.error('[episode] another runner holds ' + LOCK + ' — refusing to overlap (plan principle 5)');
    process.exit(1);
  }
  fs.writeFileSync(LOCK, String(process.pid));
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (_) {} });

  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const logPath = path.join(a.outDir, `${a.session}-${ts}.log`);
  const sidePath = logPath.replace(/\.log$/, '.json');
  const mission = a.mission || fs.readFileSync(a.missionFile, 'utf8');

  const startedAt = new Date();
  const child = spawn('/root/.bun/bin/bun', ['run', 'src/commander.ts',
    '--model', a.model, '--session', a.session, '--benchmark', mission],
    { cwd: a.commander, env: clientEnv(process.env, a.minutes, loadKey('OPENROUTER_KEY_' + require('../lib/orKey').classOf('W9')) || loadKey()) });

  const out = fs.createWriteStream(logPath);
  child.stdout.pipe(out);
  child.stderr.pipe(out);

  // Stream-scan stdout for the mission end condition. JSON events arrive one
  // per line amid ANSI-colored chatter; buffer to line boundaries and strip
  // color codes before matching.
  const tracker = createCompletionTracker();
  const stopper = createStopper(sig => child.kill(sig), GRACE_MS);
  let completed = false;
  let timedOut = false;
  let lineBuf = '';
  child.stdout.on('data', chunk => {
    lineBuf += chunk.toString('utf8').replace(ANSI_RE, '');
    let idx;
    while ((idx = lineBuf.indexOf('\n')) >= 0) {
      const line = lineBuf.slice(0, idx).trim();
      lineBuf = lineBuf.slice(idx + 1);
      if (!line.startsWith('{"event"')) continue;
      // A stop already sent (the window) keeps its reason: an idle count that
      // trips during the shutdown sends no second SIGINT.
      if (!completed && tracker.push(line) && !stopper.stopping) {
        completed = true;
        console.log('[episode] pilot stopped — ' + tracker.idleTurns + ' turns with no console call after ' +
          tracker.toolCalls + ' call(s); graceful stop now (handoff grace ' + GRACE_MS / 1000 + ' s)');
        stopper.stop('pilot-stopped');
      }
    }
  });

  const killer = setTimeout(() => {
    timedOut = stopper.stop('window');
    if (timedOut) console.log('[episode] window closed — graceful stop now (handoff grace ' + GRACE_MS / 1000 + ' s)');
  }, a.minutes * 60 * 1000);

  const code = await new Promise(res => child.on('close', res));
  stopper.closed();
  clearTimeout(killer);
  // pipeline.129 (agy F1): the log is read back below, and its last line is often the client's "Handoff saved" —
  // wait for the stream to flush (the pipe may already have ended it) before reading.
  if (!out.writableFinished) {
    await new Promise(res => { out.once('finish', res); out.once('error', res); if (!out.writableEnded) out.end(); });
  }
  if (stopper.killed) console.error('[episode] client still running ' + GRACE_MS / 1000 + ' s after SIGINT — SIGKILL (the pilot\'s handoff is lost)');

  const stats = parseLog(fs.readFileSync(logPath, 'utf8'));
  let prices = null;
  try { prices = loadPrices(); } catch (e) {
    console.error('[episode] price file unreadable (' + PRICES_FILE + '): ' + (e && e.message || e) + ' — costUsd null');
  }
  const priced = priceNight(stats, a.model, prices);
  if (priced.costUsd === null) console.error('[episode] no in/out price for ' + priced.priceModel + ' in ' + PRICES_FILE + ' — costUsd null');
  const sidecar = {
    show: 'UNDOCKED',
    session: a.session,
    model: a.model,
    startedAt: startedAt.toISOString(),
    endedAt: new Date().toISOString(),
    capMinutes: a.minutes,
    exitCode: code,
    capped: timedOut,              // wall-clock cap fired (was: any non-clean exit)
    // research.31: how the night ended — 'pilot-stopped' (IDLE_TURNS with no
    // console call), 'window' (the cap), or 'exit' (the client ended on its own).
    stopReason: stopper.reason || 'exit',
    // pipeline.129 Task 4: SIGINT -> client exit, and whether the grace ran out
    // (SIGKILL). handoffSaved (from the log) says whether the pilot's plan was kept.
    shutdownMs: stopper.shutdownMs,
    graceMs: GRACE_MS,
    killedAfterGrace: stopper.killed,
    toolCalls: tracker.toolCalls,
    ...stats,
    // pipeline.125 C2: priced by model from undockedPrices.json. estCostUsd keeps
    // the old name for the adapter (undockedEpisodeAdapter.js runner.estCostUsd).
    ...priced,
    estCostUsd: priced.costUsd,
    log: path.relative(ROOT, logPath),
    runner: 'scripts/undockedEpisode.js',
  };
  fs.writeFileSync(sidePath, JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`[episode] done — exit ${code}, ${stats.turns} turns, ` +
    `${stats.tokensIn} in / ${stats.tokensOut} out / ${stats.tokensCacheRead === null ? 'unmeasured' : stats.tokensCacheRead} cache read, ` +
    `${sidecar.costUsd === null ? 'cost unpriced' : '~$' + sidecar.costUsd + (sidecar.cacheUnpriced ? ' (cache unpriced)' : '')}, ` +
    `${stats.toolErrors} tool errors`);
  console.log('[episode] log: ' + path.relative(ROOT, logPath));
  console.log('[episode] sidecar: ' + path.relative(ROOT, sidePath));
}

module.exports = { createCompletionTracker, parseLog, parseArgs, lockHeld, IDLE_TURNS, GRACE_MS, priceNight, loadPrices, clientEnv };

if (require.main === module) {
  main().catch(e => { console.error('[episode] FATAL: ' + (e && e.message || e)); process.exit(1); });
}
