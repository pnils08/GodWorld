# agy brief — UNDOCKED client drops its in-flight game request on the stop: attack the diff (pipeline.129 Task 7; engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-p129-task7.md`.** No scripts that write, no cron/wake/runner runs, no client runs, no model calls, no network calls, no sheet reads.

The client is the game CLI the nightly runner spawns (`bun run src/commander.ts`), repo `/root/GodWorld/output/kimi/spacemolt-phase0/commander` (main = what flies tonight). Branch `p129-abort`, commit `d14e7b8`, worktree `/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/commander-p129`. Diff: `/root/GodWorld/output/engine-sheet/2026-12-08-p129-t7/task7.diff` (3 files: `src/api.ts`, `src/tools.ts`, `src/loop.ts`). Plan: `docs/plans/2026-12-05-undocked-two-a-night-fixes.md` Task 7 and Task 4; gap `output/production_log_run_cycle_c119_gaps.md` §G-EC46. Runner side (unchanged): `scripts/undockedEpisode.js`, `scripts/undockedStop.js` (one SIGINT, SIGKILL 100 s later).

The fault: on SIGINT the client aborts the turn, but the abort is only checked between tool calls, and the game request has no signal. Mon 12-07 night, Ray Samson's `spacemolt/travel` was still in flight 100 s after SIGINT, so the runner SIGKILLed it and the pilot's handoff (captain's log `[Session Handoff]` + `sessions/<name>/TODO.md`, written in `src/commander.ts` ~491-513 after the turn loop) was lost.

What the author claims (claims, not facts):
- The turn's `options.signal` now reaches `api.execute` → `doRequest`'s `fetch`; an abort returns `{error:{code:"interrupted"}}` → tool result `Error: [interrupted] Stopped waiting for <cmd>: the session is ending. The game may still complete it.`; the loop's existing between-calls check then returns and the handoff runs.
- No retry or reconnect after an abort (the catch paths check `signal.aborted` first); the rate-limit sleep is cut short.
- Calls without a signal (the handoff's own `captains_log_add`, `captains_log_get` at start) behave exactly as before.
- tsc: only the baseline prompt.md import error; `bun test src/` 20 pass; offline proof `output/engine-sheet/2026-12-08-p129-t7/proof.ts` against a local server that never answers travel: the call returns 1005 ms after a 1 s stop; a captain's-log write right after on the same api object returns in 1 ms; a 300 s rate-limit wait cut at 503 ms; an already-aborted signal never hits the server.

Attack:
1. **Every path in `api.ts` `execute`.** With the signal aborted at each await (before ensureSession, inside ensureSession's retry loop, inside doRequest, inside the reconnect, inside the session-refresh retry, inside the rate-limit sleep): what comes back, and can any path retry, reconnect, hang, or throw out of `executeTool`? `ensureSession` is not abortable — how long can it hold a stopped turn (its backoff 5–160 s x6), and does that beat the runner's 100 s grace?
2. **The handoff after an abort.** `commander.ts` after the loop: `generateSessionHandoff` then `api.execute("spacemolt_social/captains_log_add")` on the same api object. Does an aborted fetch leave `this.session` or anything else on the object in a state that breaks the next call? Does the handoff model call see a context it can't handle (a tool_use whose result is the interrupted error; tool calls after it in the same response with no result at all — `loop.ts` ~105 returns mid-list, pre-existing)?
3. **The interrupted text.** It goes into the pilot's context and the handoff prompt. Pilot briefs are hands-off (builder 2026-10-29: no coaching, rules or edits). Is this text coaching or in-world? Does it differ in kind from the client's existing `connection_failed` messages?
4. **Downstream readers of the log.** `undockedEpisode.js` parses the client log (`tool_error` events, `HANDOFF_SAVED_LINE`); `undockedEpisodeAdapter.js` scores tool errors / magnitude; the show record reads the night. Does an interrupted call now counted as a `tool_error` change any number the show, the board, Nia or the bets read?
5. **The proof.** Does `proof.ts` exercise the shipped code paths (imports from the worktree's `src/`), and which claims above does it not prove (a real SIGINT through `commander.ts`, a real game server's behaviour on a dropped connection)?
6. **Server side.** An abandoned travel/jump may still complete on the server. Could the next night (or the handoff's log write a second later) hit an "action in progress" error the old flow never saw?

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
