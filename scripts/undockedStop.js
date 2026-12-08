/**
 * undockedStop.js — how the UNDOCKED runner (scripts/undockedEpisode.js) ends
 * the client: one SIGINT, then SIGKILL after GRACE_MS. Pure: no key, no
 * network, no sheet, so it loads without the runner's OpenRouter env.
 *
 * pipeline.129 Task 4 (G-EC-p125b, review F4,
 * output/engine-sheet/2026-12-04-p125-review/review.md §6).
 */

// Time from the one SIGINT to the SIGKILL. The client writes the pilot's
// handoff (captain's log + TODO.md) only after the game command in flight
// returns: abort is checked between tool calls, and the game request carries no
// signal (commander src/loop.ts:105, tools.ts:88, api.ts:159). At 15 s the
// handoff was lost on 22 of 35 Haiku nights (11-01..12-05), every one with a
// command in flight at SIGINT (jump 18, travel 3, mine 1); a jump runs 68 s
// (p50) to 79 s (max of 540 jumps in the logs). The handoff model call takes
// 2-4 s; its own timeout is 20 s (loop.ts:439). 100 s = the longest jump + that
// timeout + 1 s; a travel still running ~95 s after SIGINT loses it (travel p90
// 76 s, max 167 s). The client exits as soon as the handoff is written, so a
// night runs only as long as it needs; after SIGINT no pilot turn and no model
// call happens but the handoff's own. cron-undocked-run.js adds this to its
// flight timeout.
const GRACE_MS = 100000;

// The client gets ONE SIGINT: a second is its force quit (commander.ts:405-409,
// exit 1, no handoff). Before pipeline.129 an idle stop sent SIGINT and the
// window timer sent another if the client was still shutting down. stop() sends
// SIGINT the first time only and arms the SIGKILL graceMs later; closed()
// disarms it. The first reason sticks ('pilot-stopped' or 'window').
// timers: { setTimeout, clearTimeout, now } (injectable for tests).
function createStopper(send, graceMs, timers) {
  const T = timers || { setTimeout, clearTimeout, now: Date.now };
  let reason = null, sentAt = null, killed = false, killTimer = null, closedAt = null;
  return {
    stop(why) {
      if (reason !== null || closedAt !== null) return false;
      reason = why;
      sentAt = T.now();
      try { send('SIGINT'); } catch (_) {}
      killTimer = T.setTimeout(() => {
        if (closedAt !== null) return;
        killed = true;
        try { send('SIGKILL'); } catch (_) {}
      }, graceMs);
      if (killTimer && typeof killTimer.unref === 'function') killTimer.unref();
      return true;
    },
    closed() {
      if (closedAt === null) closedAt = T.now();
      if (killTimer) T.clearTimeout(killTimer);
    },
    get reason() { return reason; },
    get stopping() { return reason !== null; },
    get killed() { return killed; },
    // SIGINT -> the child's close, in ms; null when no stop was sent.
    get shutdownMs() { return sentAt === null || closedAt === null ? null : closedAt - sentAt; },
  };
}

// The client's own line when the handoff reached the captain's log (commander.ts:512).
const HANDOFF_SAVED_LINE = "Handoff saved to captain's log";

module.exports = { GRACE_MS, createStopper, HANDOFF_SAVED_LINE };
