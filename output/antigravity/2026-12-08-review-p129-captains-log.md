# Review — pipeline.129 captain's-log write deadline (`main..p129-clog`)

**Verdict: SHIP-WITH-FIXES**

Scope reviewed (`output/kimi/spacemolt-phase0/commander`, commit `677c80d` on `p129-clog`): `src/loop.ts`, `src/commander.ts`, `src/api.abort.test.ts`, `src/handoff.test.ts`, plus the called `SpaceMoltAPI.execute` path in `src/api.ts` and runner/adapter readers in `scripts/undockedStop.js`, `scripts/undockedEpisode.js`, and `scripts/undockedEpisodeAdapter.js`. Read-only review; no tests or scripts executed.

---

## Findings

1. **`src/commander.ts:517` + `src/commander.ts:536-537` — uncancelled `AbortSignal.timeout(windowMs)` timer on early success**
   - **Input:** A healthy shutdown where `generateSessionHandoff` finishes in 3 s (`windowMs = 18_000`) and `captains_log_add` succeeds in ~200 ms.
   - **What breaks:** `main()` has no `process.exit(0)` and exits only when the Bun event loop drains. Unlike `generateSessionHandoff` (`src/loop.ts:534-569`), which clears its `setTimeout` on both success and catch, `AbortSignal.timeout(windowMs)` creates an internal timer with no handle to cancel it. Whether Bun's `AbortSignal.timeout` calls `.unref()` internally was not executed/verified here (no-scripts rule); if the runtime keeps that timer ref'd, every healthy flight sits idle for the remaining ~18 s of `windowMs` after `"Agent stopped."`, inflating `shutdownMs` in `scripts/undockedEpisode.js:334`. Switching to `AbortController` + `setTimeout` + `clearTimeout` in `finally` removes the runtime dependency cleanly.

2. **`src/api.ts:194-201` (`doRequest`) — abort during `resp.json()` is masked as `http_error`**
   - **Input:** Server sends HTTP `200 OK` headers for `spacemolt_social/captains_log_add`, then stalls streaming the body until `AbortSignal.timeout(windowMs)` fires during `await resp.json()`.
   - **What breaks:** `resp.json()` rejects when the fetch body stream is aborted, and the bare `catch` at `src/api.ts:196` swallows the abort and returns `{ error: { code: "http_error", message: "HTTP 200: OK" } }`. `execute()` (`src/api.ts:56-101`) sees `"http_error"` rather than throwing, so it returns `http_error` instead of `interrupted`, and `src/commander.ts:519-522` logs `[http_error] HTTP 200: OK` instead of `[interrupted] no answer within N s; the TODO holds the note`. It does return promptly without waiting past the deadline; adding `if (signal?.aborted) return interrupted(command);` in that `catch` (or rethrowing on abort) fixes the code and log line. (Same masking on `spacemolt_auth/login` at `src/api.ts:137-140` resolves to `interrupted` at `:58` once the outer `doRequest` checks the already-aborted signal, though it logs a spurious `Login failed: HTTP 200: OK` at `:142`.)

3. **`src/loop.ts:462-466, 540` + `scripts/undockedStop.js:15-23` — worst-case handoff reaches 22 s (101 s after a 79 s jump vs 100 s `GRACE_MS`)**
   - **Input:** A 79 s jump in flight at SIGINT, followed by a stalled `generateSessionHandoff` call that ignores its abort signal and trips the `+ 1_000` backstop (`src/loop.ts:540`) at 21 s (`20_000 + 1_000`), leaving `captainsLogWindowMs` at its 1 s floor (`src/loop.ts:463-466`).
   - **What breaks:** Total handoff phase is `21 s + 1 s = 22 s`, pushing `79 s + 22 s = 101 s > 100 s` `GRACE_MS` (`scripts/undockedStop.js:23`) — and even without the backstop, `20 s + 1 s = 21 s` leaves zero margin over `79 s`. Because `TODO.md` is written before `captains_log_add` (`src/commander.ts:505-507`), a SIGKILL here loses only the server write and the final `"Agent stopped."` log line, not the handoff note.

4. **`src/loop.ts:463-466` + `src/api.ts:106-147, 159-164` — 1 s floor is tight if session needs renewal/login**
   - **Input:** `generateSessionHandoff` consumes >= 20 s (`windowMs = 1_000`), and `this.session` is `null` or within 60 s of expiry (`isSessionExpiring()` at `src/api.ts:159-164`) or returns `401` (`session_invalid`).
   - **What breaks:** `ensureSession` + `captains_log_add` requires up to three sequential remote HTTPS round-trips (`POST /session`, `POST /spacemolt_auth/login`, `POST /spacemolt_social/captains_log_add`) inside `1_000 ms`, which will frequently abort as `interrupted`. With a warm session (1 HTTPS POST), 1 s matches historical same-second latency (72/73 flights).

---

## Checklist against the brief's 5 attack angles

1. **Every `execute(..., signal)` path at deadline (`src/api.ts:45-212`):**
   - *Before request (`:46`):* returns `interrupted` immediately.
   - *Mid-fetch (`:56-58`):* `fetch` rejects, caught at `:57`, `signal?.aborted` returns `interrupted`. (Exception: aborted `resp.json()` body read hits `:196` → `http_error`, Finding 2.)
   - *Network-error reconnect (`:59-68`):* `ensureSession` / retry `doRequest` receive `signal`; on abort `:66` returns `interrupted`.
   - *Rate-limit sleep + recursive `execute` (`:75-80`, `:206-212`):* `sleep` clears its timer and resolves on `"abort"`; recursive `this.execute(command, payload, signal)` reuses the same absolute-deadline `AbortSignal` and returns `interrupted` at `:46`. (If `signal` aborted between `resp.json()` and `:78`, `:77` still logs `Rate limited — sleeping Xs...` before exiting immediately.)
   - *`ensureSession` backoff (`:106-157`):* checks `signal?.aborted` at loop top (`:114`), passes `signal` to `/session` `fetch` (`:117`) and `login` `doRequest` (`:140`), checks `signal?.aborted` at `:152`, and `sleep(delay, signal)` (`:153`) resolves on abort; final-attempt abort throws `lastError` at `:156`, caught at `:49` → `:50` `interrupted`. Minor log noise: `:151` logs `Server unreachable... retrying in 5s...` before `:152` throws on abort.
   - *`session_expired` / `session_invalid` / `not_authenticated` (`:82-93`):* checks `signal?.aborted` at `:83`, passes `signal` to `ensureSession` (`:87`) and retry `doRequest` (`:88`), caught at `:89` → `:90` `interrupted`.
2. **`AbortSignal.timeout` under Bun:** `api.ts` keys strictly on `signal.aborted` and the `"abort"` event, never `signal.reason`, so `TimeoutError` vs `AbortError` reason differences cannot break `interrupted`. Timer-unref behavior in Bun is the open risk (Finding 1).
3. **Server completion after client `interrupted`:** `commander.ts:505` writes `TODO.md` first; if the server still commits `captains_log_add`, next startup (`commander.ts:269-280`) simply sees the same note in both places, `undockedEpisodeAdapter.js:390, 442` still excludes `[Session Handoff]` from `windowed`, and `undockedEpisode.js:135` conservatively records `handoffSaved: false`.
4. **Runner / log consumers:** `HANDOFF_SAVED_LINE` (`"Handoff saved to captain's log"`, `scripts/undockedStop.js:61`, `scripts/undockedEpisode.js:135`) is untouched at `src/commander.ts:524`; `Failed to save handoff to captain's log: [interrupted] no answer within N s; the TODO holds the note` (`N >= 1`) does not match `HANDOFF_SAVED_LINE` or JSONL event lines, and grep across `scripts/` shows no consumer reading `Failed to save handoff`.
5. **Tests (`src/api.abort.test.ts:119-134`, `src/handoff.test.ts:224-238`):**
   - *Pass on `main`:* All 3 new tests in `src/api.abort.test.ts` pass on `main` (they exercise `api.ts`'s pre-existing `signal` path with `AbortSignal.timeout(400)`).
   - *Trick / shallow tests:* `src/handoff.test.ts:231-238` is source-text-only on `commander.ts` (never executes the shutdown block); `"a hung server"` in `src/api.abort.test.ts:36` hangs headers, not a stalled body stream.
   - *Untested:* `commander.ts`'s shutdown execution (window computation, `[interrupted]` vs `resp.error` vs `catch` logging), early-return Bun event-loop exit after `AbortSignal.timeout(18_000)`, `doRequest` body-read abort (`api.ts:194-201`), `ensureSession` with `credentials` set (`api.ts:135-146`), and short rate-limit sleep recursion hitting the deadline.
