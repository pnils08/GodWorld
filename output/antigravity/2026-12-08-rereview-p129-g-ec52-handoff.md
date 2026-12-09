# Re-review: pipeline.129 G-EC52 — `p129-handoff` Fold (`02c85e3`)

**Verdict: SHIP-WITH-FIXES**

Inspected `git diff adfaac5..p129-handoff` (`02c85e3`) across `src/loop.ts`, `src/commander.ts`, and `src/handoff.test.ts` in `output/kimi/spacemolt-phase0/commander` (read-only; no tests run).

---

## Status of Prior Findings (1–3)

1. **Finding 1 (Partial text on `"error"` / `"aborted"` returned as clean handoff) — Fixed**
   - `src/loop.ts:539-547,559`, `src/commander.ts:496`: `failed = stop === "error" || stop === "aborted" || timeoutController.signal.aborted` gates the early return (`stop === "length"` still returns on attempt 1). On failure, any `text` is held in `partial`, attempt 1 retries, and only if the retry yields nothing clean does `loop.ts:559` return `{ text: partial, reason: "partial note kept (...)", attempts }`, which `commander.ts:496` logs via `logError`.

2. **Finding 2 (`41 s` exceeds the `20 s` handoff budget inside `GRACE_MS = 100 s`) — Part-fixed**
   - `src/loop.ts:456-457,507-522`: `HANDOFF_BUDGET_MS = 25_000` and `HANDOFF_MIN_RETRY_MS = 5_000` cap attempt 2 to `left = budgetMs - (Date.now() - started)` and skip attempt 2 when `left < minRetryMs`.
   - Still part-fixed because `sleep(pauseMs)` (`loop.ts:556`) runs before the `left < minRetryMs` check (see Attack 1 below), `AbortController` has no `Promise.race` backstop if `complete()` stalls after abort (Attack 1), and `scripts/undockedStop.js:17` still budgets `20 s` (`79 s + 20 s + 1 s = 100 s`, so a 25 s handoff after a 79 s jump hits `SIGKILL` 4 s early).

3. **Finding 3 (Source-only test + five unexercised branches) — Part-fixed**
   - **Fixed (`src/handoff.test.ts:68-148`):** adds tests for `resp.content` missing (`:93-97`), partial text + `"error"`/`"aborted"`/`:75-85`, `stop=length` (`:87-91`), thrown-after-timeout (`:99-105`), `aborted` `attempts: 2` (`:68-72`), `3` vs `4` messages (`:132-136`), unset `UNDOCKED_REQUEST_TAG` (`:138-148`), and the shared budget (`:108-130`).
   - **Not fixed (`src/handoff.test.ts:167-173`):** the `commander.ts` check is still a `readFileSync` substring check and does not even check the new `commander.ts:496` `logError(\`Handoff: ${result.reason}\`)` branch. Still untested in `loop.ts`: attempt 1 `partial` + attempt 2 `throw` (catch path preserving `partial`), `pauseMs > 0` behavior, and `resp === null`/`undefined`. Also, `:127-129` (`budgetMs: 500`, `timeoutMs: 300`, `minRetryMs: 125`) has only `75 ms` of jitter margin before `waits.length` drops from `2` to `1`.

---

## Attack on the Fold

### 1. 25 s shared budget (`HANDOFF_BUDGET_MS`, `HANDOFF_MIN_RETRY_MS`) — paths past 25 s
- **`sleep(pauseMs)` and misleading `"trying once more"` log run before checking `left` (`src/loop.ts:554-557` vs `517-518`):**
  - On any attempt-1 `20 s` timeout (`callMs = 20_000`), `left` at `:554` is `~5_000 ms`, and after `sleep(1_000)` at `:556` `left` is `~4_000 < 5_000`, so `:518` breaks without retrying — after falsely logging `"Handoff attempt 1 got no note (...) — trying once more"` and wasting `1 s`.
  - If attempt 1 settles at `>24 s` (e.g., slow abort teardown in `fetch`/`pi-ai`, or a caller passing `timeoutMs` near `budgetMs`), `sleep(1_000)` pushes elapsed time past `25 s` just to wake up and `break` at `:518`.
  - Fix: compute `left - pauseMs < minRetryMs` before logging `"trying once more"` and sleeping.
- **Cooperative abort only (`src/loop.ts:521-524`):** `complete()` (`openai-completions.js:244-264`) only checks `options?.signal?.aborted` after the `for await` stream loop yields or rejects; a stalled socket/SDK teardown that ignores or delays on `signal` blocks `await call(...)` past `25 s` indefinitely (no `Promise.race` against the budget deadline).
- **Post-handoff `captains_log_add` (`src/commander.ts:510`):** runs outside the 25 s budget with no timeout of its own (though `TODO.md` is already saved first at `:505`).

### 2. Partial-text fallback — replies wrongly rejected or wrongly kept
- **Wrongly kept — tiny fragments promoted to saved handoff (`src/loop.ts:547,559`, `src/commander.ts:495-514`):**
  - Any non-whitespace fragment (`text.length >= 1`, e.g. `"-"` or `"Here"`) from a mid-stream `"error"` or `"aborted"` response sets `partial` and, if attempt 2 fails, is returned as `result.text`. `commander.ts:505-514` then prepends that fragment to `TODO.md`, posts `[Session Handoff] -` to `captains_log_add`, and emits `Handoff saved to captain's log` (`handoffSaved: true` in `scripts/undockedEpisode.js:135`). Requiring a minimum viable length (e.g. `partial.length >= 20` or similar) avoids persisting 1-token noise as a saved handoff.
- **Misleading `reason` on `partial` (`src/loop.ts:544-559`):**
  - When attempt 1 captures `partial` (e.g. `"aborted"`) and attempt 2 fails differently (e.g. `502` or empty `"stop"`), `:559` reports `partial note kept (<attempt 2 reason>)` (verified in `handoff.test.ts:81-84`), hiding why the kept text itself was partial.
- **Boundary race (`src/loop.ts:532,540`):**
  - If `timeoutController` fires in the tick right before `clearTimeout(timeout)` after `call()` already resolved with `stopReason: "stop"`, `failed` is `true` because `timeoutController.signal.aborted` is checked alongside `stop`, rejecting a complete `"stop"` reply on attempt 1. Checking `stop === "error" || stop === "aborted" || (timeoutController.signal.aborted && stop !== "stop" && stop !== "length")` avoids discarding a finished reply.

### 3. Commander's new `logError` when a partial is kept (`src/commander.ts:496`)
- `logError(\`Handoff: ${result.reason}\`)` calls `log("error", ...)` (`src/ui.ts:274-276`), writing `[error] Handoff: partial note kept (...)` to stderr in `--benchmark` mode (`ui.ts:67-68`). Verified against `scripts/undockedEpisode.js:130-149`: stdout JSONL events are unaffected, `toolErrors` only counts `"event":"tool_error"`, and `HANDOFF_SAVED_LINE` at `commander.ts:514` is intact.
- **Broken doc contract (`src/loop.ts:444`):** `HandoffResult.reason` is still documented as `/** Empty when text is set; otherwise what stopped it, as the log should say it. */`, which `loop.ts:559` now violates whenever a partial is kept (both `text` and `reason` are non-empty).

### 4. Anything else broken
- Comment nit at `src/loop.ts:454`: `(was one 20 s call)` describes `main`, not `adfaac5` (which had two 20 s calls). No functional breakages or type mismatches found in `loop.ts`, `commander.ts`, or `handoff.test.ts`.
