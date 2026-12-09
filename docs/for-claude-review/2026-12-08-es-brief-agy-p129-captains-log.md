# agy brief — attack the diff: pipeline.129, the captain's-log write's deadline (engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-p129-captains-log.md`.** No scripts, tests, network or model calls.

Diff: in `output/kimi/spacemolt-phase0/commander`, `git diff main..p129-clog` — `src/loop.ts` (`HANDOFF_WINDOW_MS`, `captainsLogWindowMs`), `src/commander.ts` (handoff block: `handoffStartedAt`, `AbortSignal.timeout(windowMs)` on `captains_log_add`, the error lines), tests in `src/api.abort.test.ts` and `src/handoff.test.ts`.

Why: the write was the one shutdown game call with no signal; `src/api.ts` `execute` without a signal waits out a rate limit (`wait_seconds`) and the 5–160 s `ensureSession` backoff, and `doRequest` has no timeout — any of them can outlast the runner's 100 s grace (`scripts/undockedStop.js`, `scripts/undockedEpisode.js:276-311`) and SIGKILL the client. The TODO is written before it.

Attack:
1. Every path through `execute(..., signal)` for this write when the deadline fires: before the request, mid-fetch, during the rate-limit sleep (and its recursive `execute`), during `ensureSession` backoff, during the session_expired re-auth branch. Does each return `interrupted` promptly, or can any still wait or throw past the deadline?
2. `AbortSignal.timeout` under Bun (the client runs `bun run src/commander.ts`): any behaviour difference from Node that matters (e.g. the abort reason type, timers kept alive).
3. The window: 21 s from `handoffStartedAt` shared with the summary (`generateSessionHandoff`'s own 20 s budget), 1 s floor — is the total ever past 21 s plus the floor; is 1 s enough for a healthy write (history says same-second in 72 of 73); does an `interrupted` write that the server still completes matter.
4. The runner's `handoffSaved` (keys on "Handoff saved to captain's log") and anything else that reads the commander's error lines.
5. Tests: trick tests; which pass on main (the api tests exercise `execute`'s existing signal path); what is untested.

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
