# Adversarial Re-Review — Door-Knock Fold & Tests (`fold-and-tests.diff`)

- **Reviewer:** Antigravity (agy)
- **Date:** 2026-12-03
- **Brief:** `docs/for-claude-review/2026-12-03-es-brief-agy-canvass-fold-rereview.md`
- **Scope:** `output/engine-sheet/2026-12-03-t11-canvass/fold-and-tests.diff` (commits `e9b0245a5` fold, `a8bba6675` tests — `scripts/canvassDoors.js`, `scripts/canvassDoors.test.js`, `scripts/citizenVoice.js`, `scripts/seatWake.js`, `scripts/seatWake.test.js`)
- **Mode:** Read-only code & diff inspection (no tests run, no scripts executed, no code edited)

---

## Verdict: `SHIP-WITH-FIXES`

Findings #1 (`namedDoors` dedupe) and #2 (shared `AbortSignal.timeout` + `r.json().catch` + `DOOR_DEADLINE_MS` race) are folded cleanly, the "everyone is fair game" ruling holds across both `residentsAtHome` and `buildPool`, and `CANVASS_LIVE` remains empty. One minor logic edge case remains in the #3 all-faults rule when a named list mixes a faulted resident with an unknown name, plus one test-coverage gap on `citizenVoice.js`'s `generate()` timeout path.

---

## Findings

### 1. [MINOR BUG] All-faults check in `seatWake.canvassMove` fails to trigger when a named list mixes faulted resident(s) with an unknown name

- **Location:** `scripts/seatWake.js:470-472`
- **Input:** Seat calls `canvass` with `people: ['Ada Reyes', 'Nobody Here']` (1 real resident at home in the hood + 1 unknown name). OpenRouter is down, so `knockDoors` returns:
  `[{ popid: 'POP-00100', name: 'Ada Reyes', reached: false, fault: 'voice: provider down' }, { name: 'Nobody Here', reached: false }]`.
- **What breaks:** `doorsOf.every((x) => x.fault)` evaluates to **`false`** because the unknown-name entry `{ name: 'Nobody Here', reached: false }` has no `fault` field. Even though 100% of voiced residents failed on the voice's side (0 residents answered or abstained), `canvassMove` falls through to line `472` (`state.canvass.push(...)`), **locking out her once-a-wake canvass** (`CANVASSED` on retry) with nothing filed and returning `"could not be reached"` instead of `canvass-unavailable(...)`.
- **Compare with all-unknown names (`people: ['Nobody 1', 'Nobody 2']`):** No door has `popid` or `fault`, so it is treated as a knock (`state.canvass` locked, nothing filed) — that case IS right as intended.
- **Fix:** Check faultedness over doors that were actually voiced (`const voiced = doorsOf.filter((x) => x.popid); if (voiced.length && voiced.every((x) => x.fault))`). That triggers `canvass-unavailable` whenever every voiced resident faulted, while keeping all-unknown lists (`voiced.length === 0`) locked as a knock.

---

### 2. [TEST GAP — Minor] `citizenVoice.js` `generate()` timeout logic has no automated test coverage

- **Location:** `scripts/citizenVoice.js:157-182`, `scripts/canvassDoors.test.js:178-184`
- **Input:** Any regression in `citizenVoice.js`'s `generate()` (shared `AbortSignal.timeout(timeoutMs)`, pre-attempt `signal.aborted` check, `r.json().catch` rethrowing on abort, or `timeoutMs` omitted leaving `signal` null).
- **What breaks:** `canvassDoors.test.js` injects a stub `voiceOne` (`voiceKit` at `:137-151`), so the real `citizenVoice.js` `generate()` is never executed by either test file. The deadline test at `canvassDoors.test.js:178-184` genuinely exercises `knockDoors`'s `DOOR_DEADLINE_MS` `Promise.race`, not `generate()`'s `AbortSignal.timeout`.
- **Also minor test notes:**
  - `scripts/canvassDoors.test.js:125-135` tests `namedDoors` deduplication for POPID + name (`['POP-00100', 'Ada Reyes', 'Kit Retired']`), but does not test repeated unknown names (`['Nobody Here', 'nobody  here']`), which exercises `seen.has('?' + norm(w))` at `canvassDoors.js:108-109`.
  - `scripts/seatWake.test.js:289-292, :356-359` verifies `!off.some((t) => t.function.name === 'canvass')` and that `on`'s prefix matches `off`'s names; it does not re-pin `off` against an explicit pre-cut2 tool list (relying on earlier tests in `seatWake.test.js` for the base toolset).

---

## Brief Checklist — Verified Clean

1. **#1 `namedDoors` (`scripts/canvassDoors.js:103-120`):**
   - One door per resident across POPID and name (`seen` keyed by `s(hit.POPID).toUpperCase()`), repeated unknown names deduplicated (`seen` keyed by `'?' + norm(w)`), and the cap of 3 (`if (plan.length >= DOORS) break`) counts only kept entries so a duplicate never crowds out a distinct third resident.
   - No input can voice the same resident twice. The only case where two names collapse to one resident is two distinct residents sharing an identical name in the same hood (documented at `:20`: first by POPID; she can name the POPID).
2. **#2 The time limit (`scripts/citizenVoice.js:157-182`, `scripts/canvassDoors.js:10-11, :135-153`):**
   - `generate()` creates one `AbortSignal.timeout(timeoutMs)` across all attempts (`:160`), checks `if (signal && signal.aborted) throw outOfTime()` before each attempt (`:164`), and rethrows `outOfTime()` inside `r.json().catch(...)` when `signal && signal.aborted` (`:178`).
   - **Callers without `timeoutMs` unchanged:** `signal` is `null`, so `:164` is false, `:170` spreads `{}` (no `signal` passed to `fetch`), and `:178` returns the exact prior `{ error: { code: r.status, message: 'unreadable reply (HTTP ' + r.status + ')' } }`.
   - **Abort thrown by `fetch` itself:** Node's `fetch` rejects with a `DOMException` (`name: 'TimeoutError'`, `message: 'The operation was aborted due to timeout'`), which bypasses `outOfTime()` and lands in `canvassDoors.js:149` as `fault: 'The operation was aborted due to timeout'` (whereas body-read or pre-attempt aborts land as `fault: 'voice: no answer within 90 s'`). Both are caught cleanly per door.
   - **Minor timing note (non-blocking):** `BUSY_WAITS_MS` sleep at `citizenVoice.js:182` (5 s / 15 s) is not abort-aware, so a 429/5xx arriving at 88 s finishes its 5–15 s wait before the next loop iteration's `signal.aborted` check fires (bounded at ~105 s, still well inside `DOOR_DEADLINE_MS = 150 s`).
   - **`knockDoors` `DOOR_DEADLINE_MS` race (`canvassDoors.js:135-153`):**
     - `clearTimeout(timer)` runs in `finally` on every exit path (answer, abstain, `voiceOne` throw, deadline reject).
     - `Promise.race` attaches rejection handlers to both promises synchronously, so a late rejection from an orphaned `voiceOne` after `late` wins does **not** trigger `unhandledRejection`.
     - **Can an orphaned `voiceOne` write or corrupt `withReadMemo`?** No: `record: false` is passed and `wakeForInterview` is strictly read-only (zero writes). Once `withReadMemo`'s `finally { restore(); }` runs, any in-flight sheet call finishes on its captured closure and any subsequent sheet read calls the restored unmemoized `sheets` read-only — it cannot flip `memoOn` or corrupt another seat's memo. (At worst, if `wakeForInterview` resolves after 150 s, the orphaned `voiceOne` makes one discarded `generate()` call.)
3. **#3 All-faults rule (`scripts/seatWake.js:470-474`):**
   - Pure all-faulted knock: not filed, not locked (`state.canvass` untouched), move spent (`state.moves++` ran before `canvassMove`).
   - Pure all-unknown named knock: locked (`state.canvass` pushed), not filed (`answered.length === 0`), move spent — intended.
   - Mixed faulted + unknown named knock: covered in Finding 1.
4. **Tests (`scripts/canvassDoors.test.js`, `scripts/seatWake.test.js`):**
   - Deadline test (`canvassDoors.test.js:178-184`): genuinely hits the `Promise.race` deadline (`'HANG'` returns `new Promise(() => {})`, and `assert.match(k.doors[0].fault, /no answer within 0\.05 s/)` proves `late` fired).
   - Runner order check (`seatWake.test.js:361-366`): pushes `'page'`, `'queue'`, `'residents'` into `order` and asserts `['page', 'queue', 'residents']` — would fail if `commitDoors` ran before `recordPosition` or `queueJobStatement`.
   - Stub-made assertions: `rec.canvassRecorded` (`seatWake.test.js:369`) asserts the return value of the stubbed `commitDoors` was persisted to `outPath` (valid wiring check; `commitDoors` internals are tested in `canvassDoors.test.js:194-210`).
5. **The ruling ("everyone is fair game"):**
   - Verified `canvassDoors.js:117-127` (`residentsAtHome`) and `lib/wakePerception.js:691-735` (`buildPool({ shapedMin: 0, lifeMinChars: 0 })`): zero filters on `ClockMode`, `Tier`, `RoleType`, `MED`, officeholder status, or operator `POP-00005`. Only the seat herself (`pop !== seatPop`), non-living/gone statuses (`deceased|archived|moved|traded`), under-18s, missing `DialState`/name/hood, hospital care, custody, and already-knocked-this-Cycle are excluded.
