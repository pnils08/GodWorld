# Review: pipeline.129 G-EC52 — Pilot Session Handoff (`p129-handoff` @ `adfaac5`)

**Verdict: SHIP-WITH-FIXES**

Fixes the Tue 12-08 Wilton (`undocked-pop00215`) bug where `pi-ai` `complete()` returned `{ stopReason: "error", content: [] }` without throwing and `commander.ts` logged every `null` as `"session too short"`. The caller contract, `TODO.md`-before-captain's-log order, `HANDOFF_SAVED_LINE`, and `UNDOCKED_REQUEST_TAG` handling are sound; three fixes/clarifications are needed below.

---

## Findings

### 1. Partial text on `stopReason === "error"` or `"aborted"` is returned as a clean handoff
- **Where:** `output/kimi/spacemolt-phase0/commander/src/loop.ts:518-528` (vs `src/loop.ts:387-392` and `node_modules/@mariozechner/pi-ai/dist/providers/openai-completions.js:244-264`).
- **Input:** A stream yields partial text chunks (e.g. `"- mining at"`), then hits a mid-stream provider error, `content_filter` (`openai-completions.js:664`), or the 20 s abort (`openai-completions.js:244,256`). `pi-ai` resolves `stream.result()` with `output.content` still holding the partial text AND `output.stopReason` set to `"error"` or `"aborted"` plus `output.errorMessage`.
- **What breaks:** `if (text) return { text, reason: "", attempts: attempt }` (`loop.ts:524`) runs before the `resp.stopReason` checks (`loop.ts:526-527`). A truncated/errored fragment is accepted on attempt 1 with `reason: ""`, never retried, and `resp.errorMessage` is silently dropped. (Keeping text on `stopReason === "length"` is desirable for a 512-token truncation; `"error"` and `"aborted"` should not be treated identically to `"stop"` without retry or at least logging `stopReason` / `errorMessage`.)

### 2. Two 20 s attempts + 1 s pause (`41 s`) exceeds the `20 s` handoff budget inside `GRACE_MS` (`100 s`)
- **Where:** `output/kimi/spacemolt-phase0/commander/src/loop.ts:452-453,462-463`, `scripts/undockedStop.js:17,23`, `scripts/undockedStop.test.js:76-78`, `output/kimi/spacemolt-phase0/commander/src/commander.ts:436,443`.
- **Input:** SIGINT arrives while an un-signaled between-turn call is stuck (e.g. `commander.ts:443` `api.execute("spacemolt/get_status")` has no `signal` and can sit in `ensureSession` 5–160 s backoff, or `sleep(TURN_INTERVAL)` at `commander.ts:436`), consuming >59 s before `generateSessionHandoff` begins, and attempt 1 times out at 20 s.
- **What breaks:** `loop.ts:462-463` claims `2 × 20 s + 1 s = 41 s` stays well inside `GRACE_MS = 100 s`, but `undockedStop.js:17` and `undockedStop.test.js:77` size `GRACE_MS = 100_000` for `79 s + 20 s + 1 s`. On a normal Task 7 abort (`api.ts:45,182`), pre-handoff is <1 s and `41 s` fits; whenever >59 s was spent pre-handoff and attempt 1 times out, `SIGKILL` at 100 s fires during attempt 2 (forfeiting the retry and the `No handoff generated — ...` log line, though `main` also wrote no `TODO.md` when attempt 1 timed out at 20 s). Note: any path where attempt 1 succeeds in ≤20 s has identical timing to `main` and does not lose `TODO.md`.

### 3. Tests: one source-text-only check + five unexercised branches
- **Where:** `output/kimi/spacemolt-phase0/commander/src/handoff.test.ts:13,68-72,74-95`.
- **Input / What breaks:**
  - `handoff.test.ts:89-95` uses `readFileSync` substring assertions on `commander.ts` instead of exercising the shutdown handoff block; the `Handoff saved to captain's log` assertion passes on `main` unchanged.
  - `resp.content === undefined` (`loop.ts:518`) is untested (`reply({})` at `handoff.test.ts:13` defaults `content: []`).
  - Partial text + `stopReason: "error"` / `"aborted"` / `"length"` (`loop.ts:524`) is untested.
  - Thrown error after `timeoutController.signal.aborted === true` (`loop.ts:531`) is untested; the `"aborted"` test (`:68-72`) only stubs `stopReason: "aborted"` and does not assert `attempts: 2`.
  - Unset `UNDOCKED_REQUEST_TAG` (`onPayload` should be `undefined`, `loop.ts:513`) and `context.messages.length === 3` vs `4` (`loop.ts:472`) are untested.

---

## Checklist (verified against code)

1. **`generateSessionHandoff` paths (`src/loop.ts:466-541`):**
   - `< 4` messages -> `{ text: null, reason: "session too short (N messages)", attempts: 0 }`, 0 calls.
   - `resp.content` undefined/null -> `(resp.content || [])` yields `""` without crashing (`resp` null/undefined is caught and retried as `"call failed: ..."`).
   - 20 s timeout inside `complete()` -> `pi-ai` `streamOpenAICompletions` (`openai-completions.js:244-264`, `event-stream.js:56-75`) resolves with `stopReason: "aborted"` rather than throwing; `loop.ts:527` (resolved) and `loop.ts:531` (thrown while aborted) both produce `"timed out after 20s"`, and `clearTimeout` runs in both `try` and `catch`.
2. **Commander & runner (`src/commander.ts:493-520`, `scripts/undockedEpisode.js:135`, `scripts/undockedStop.js:61`):**
   - No other callers of `generateSessionHandoff` exist.
   - `result.text` drives the `if (handoff)` branch; `sessionMgr.saveTodo(todoHandoff)` (`session.ts:92`, synchronous `writeFileSync`) still runs before `api.execute("spacemolt_social/captains_log_add", ...)`.
   - `log("system", "Handoff saved to captain's log")` (`commander.ts:513`) is unchanged for `HANDOFF_SAVED_LINE`.
   - `else` logs `No handoff generated — ${result.reason}`; no runner script matches the old `"No handoff generated (session too short)"` string.
3. **`onPayload` tag (`src/loop.ts:502,513-515` vs `368-374`):**
   - Matches `completeWithRetry`'s `(payload as { user?: string }).user = tag` shape. When `UNDOCKED_REQUEST_TAG` is unset or `""`, `onPayload` is `undefined` (no harm).
