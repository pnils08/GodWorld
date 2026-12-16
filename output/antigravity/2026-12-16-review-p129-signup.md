# Review: pipeline.129 Task 10 — UNDOCKED sign-up fix (working-tree diff)

- **Reviewer:** agy (Antigravity)
- **Date:** 2026-12-16
- **Brief:** [2026-12-16-es-brief-agy-p129-signup-diff.md](file:///root/GodWorld/docs/for-claude-review/2026-12-16-es-brief-agy-p129-signup-diff.md)
- **Scope:** Uncommitted working-tree diff in `scripts/undockedMintAccount.js`, `scripts/undockedMintAccount.test.js`, `scripts/cron-undocked-run.js`, `scripts/cron-undocked-run.test.js` (read-only review; cron scripts not run per spend guard).
- **Verdict:** **HOLD**

Task 10's core split—stopping `resolvePilot` on the first `hour-limit` refusal while allowing credentialed alternates to fly, plus moving next-night sign-up to stage 9 (`signUpNext`) and `--sign-up-next`—is directionally sound, and the `lastSignUpMs()` mechanism matches what `mint-pilot.ts` and `commander` actually write to disk. However, there are **two operational defects** where `--sign-up-next` can either abort/clobber the nightly `20:30` run or mint live under `--dry-run`, **a Sunday-fire/margin gap** that signs up an expired cast or skips `19:10`, and **zero test execution** of the subprocess/CLI wiring (`ensureCredentials`, `signUpCli`, `signUpAfterNight`, `undockedMintAccount.js` `main()`).

---

## Findings

### F1 — `signUpCli()` has a lock race before Sheets I/O and no mint timeout, risking a broken or blocked `20:30` run
- **Where:** `scripts/cron-undocked-run.js:557-565`, `scripts/cron-undocked-run.js:192-193`, `scripts/undockedMintAccount.js:134-138`, `output/kimi/spacemolt-phase0/mint-pilot.ts:82-98`
- **Mechanism & failure (`input -> wrong output`):**
  1. **Check-then-act lock race (`signUpCli()`):** `cron-undocked-run.js:559` checks `E.lockHeld(LOCK, '[undocked-run]')`, then `await`s `currentCycle()` (`:560`) and `loadCast(cycle)` (`:561` — up to 3 Sheets attempts with `20 + 40 = 60 s` backoff at `:105-119`), *before* writing `LOCK` at `:562`. If an afternoon or manual `--sign-up-next` runs near `20:30` (or stalls in `loadCast` retries past `20:30:00`), `main()` starts at `20:30:00` and writes `LOCK` (`:488`), `signUpCli()` finishes its `await`s and overwrites `LOCK` with its own PID (`:562`), and `signUpCli()`'s `exit` listener (`:563`) unlinks `LOCK` while `main()` is still flying—leaving the nightly run unlocked against `undockedStandings.js --if-behind` (`2-59/5 * * * *`) or another `cron-undocked-run.js`. (`main()` itself acquires `LOCK` synchronously immediately after checking `lockHeld` at `:485-488`.)
  2. **Unbounded mint hang holding `LOCK` across `20:30`:** Neither `ensureCredentials()` (`cron-undocked-run.js:192-193`) nor `undockedMintAccount.js:134-138` passes a `timeout` to `execFileSync`, and `mint-pilot.ts:84-85` has no timeout around `account.connect()` / `account.register(...)`. Previously, minting only ran inside the `20:30` flight preflight. Now, if `--sign-up-next` at `19:10` hangs in Spacemolt WebSocket connect/register, `signUpCli()` stays alive holding `LOCK` (`:562`) with a live PID across `20:30`; `main()` sees `lockHeld(LOCK) === true` at `:485` and throws (`orchestrator lock held ... — refusing to overlap`), aborting the entire `20:30` night.
- **Fix:** Check `lockHeld` and write `LOCK` atomically/synchronously before network `await`s in `signUpCli()` (or re-check `lockHeld` inside a single synchronous acquisition right before `fs.writeFileSync(LOCK, ...)`—specifically, re-checking immediately before write closes the Sheet-`await` race; even better, hold the lock or re-verify before taking it with `wx`), and set a bounded `timeout` (e.g. 60–90 s) on `execFileSync` in `undockedMintAccount.js:138` / `ensureCredentials()` (`cron-undocked-run.js:193`).

### F2 — `--sign-up-next --dry-run` ignores `--dry-run` and runs a live mint
- **Where:** `scripts/cron-undocked-run.js:671`, `scripts/cron-undocked-run.js:557-565` (cf. `main()` at `:442, :467-483`)
- **Mechanism & failure (`input -> wrong output`):** Line `:671` routes `process.argv.includes('--sign-up-next')` straight to `signUpCli()`, which never checks `--dry-run` (`main()` does at `:442` and `:467-483`). Running `node scripts/cron-undocked-run.js --sign-up-next --dry-run` takes `LOCK`, reads live Sheets, and calls `signUpNext({ roster, cycle, wait: false })`, which invokes `ensureCredentials(c)` (`:317`) → live `undockedMintAccount.js` without `--dry-run`, minting a real account and burning the 1-hour game cooldown.
- **Fix:** Parse `--dry-run` in `signUpCli()` and log the pick + `credentialsExist`/`lastSignUpMs` decision without taking `LOCK` or calling `ensureCredentials` (or pass `--dry-run` to `undockedMintAccount.js`).

### F3 — Sunday cycle fire + `18:10`→`19:10` margin corner can waste the cooldown or skip the pre-`20:30` window
- **Where:** `scripts/cron-undocked-run.js:527`, `scripts/cron-undocked-run.js:540`, `scripts/cron-undocked-run.js:293`, `scripts/cron-undocked-run.js:308-314`, `scripts/cron-undocked-run.js:550-553` (cf. `gateAndPush` `:638-644`)
- **Mechanism & failure (`input -> wrong output`):**
  1. **Mid-run Sunday fire (`20:30–~21:22`, the exact race Task 5 closes in `gateAndPush`):** `main()` passes the *start-of-run* `{ roster, cycle }` to `signUpAfterNight({ roster, cycle })` at `:527` and `:540`. Unlike `gateAndPush` (`:638`), `signUpAfterNight` never re-reads `currentCycle()`. If a Sunday fire (`docs/plans/2026-12-05-undocked-two-a-night-fixes.md:72`) increments `World_Config.cycleCount` while tonight's pilots are flying, `signUpAfterNight` runs `pickPilot(roster.cast, cycle, null)` against the **expired cycle's cast**, waits up to `62 min` under `LOCK`, and burns the 1-hour sign-up slot on a pilot from last week instead of tomorrow night's new cast.
  2. **`18:10` → `19:10` margin skip (`10 9-19 * * *`) & `19:10–20:30` fire:** On normal days, a `19:10` sign-up leaves `~80 min` before `20:30` and `~105 min` before pilot 2 (~`20:55`), which clears the 1-hour + 2-min window safely. However, because `SIGN_UP_MARGIN_MS` is `2 * 60 * 1000` (`:293`) and the afternoon cron ends at `19:10`, any sign-up at `18:10` sets `due = 18:10:xx + 62 min = 19:12:xx > 19:10:00`, so the `19:10` run exits `'too-soon'` (`:311-314`), leaving tomorrow's pilot 1 unminted until `20:30` and forcing pilot 2 (~`20:55`) into `hour-limit`. Similarly, a Sunday fire landing between `19:10` and `20:30` after `19:10` signed up an old-cast pilot leaves pilot 1 minting at `20:30` and pilot 2 hitting `hour-limit` at `20:55`.
- **Fix:** In `signUpAfterNight`, re-read `currentCycle()`; if `now > o.cycle`, call `loadCast(now)` and sign up for `now` (skipping cleanly on failure, since `signUpAfterNight` is non-fatal). Consider running a final afternoon pass at `19:30` (`85 min > 62 min` before `20:55` pilot 2) or trimming `SIGN_UP_MARGIN_MS` from `120 s` to e.g. `30 s` so an `18:10` sign-up does not lock out `19:10`.

### F4 — Tests stub out `ensureCredentials`, `signUpCli`, `signUpAfterNight`, and `undockedMintAccount.js` `main()`
- **Where:** `scripts/cron-undocked-run.test.js:250-315`, `scripts/undockedMintAccount.test.js:41-51`
- **Mechanism & failure:**
  - Every `resolvePilot` (`:251-274`) and `signUpNext` (`:275-308`) check injects `{ ensureCredentials, lastSignUpMs, sleep, pick, hasCredentials }`, bypassing the real subprocess boundary in `ensureCredentials()` (`cron-undocked-run.js:187-203`) that checks `e.status === M.EXIT_HOUR_LIMIT` (`3`).
  - `signUpCli()` (`:557-565`), `signUpAfterNight()` (`:550-553`), and `undockedMintAccount.js` `main()` (`:111-167`, catching bun/child exit and emitting exit code `3`) have no tests at all. (Notice F1 and F2 both live in the untested `signUpCli()`/`main()` path.)
- **Fix:** Add subprocess tests with a mock `mint-pilot` or mock child script exercising `undockedMintAccount.js` `main()` exit `3` emission, `ensureCredentials()` exit-`3` → `'hour-limit'` mapping, and `signUpCli --dry-run` / lock behavior.

### F5 — Error-visibility & minor edge gaps (`mint-pilot.ts` stdout-only errors; `:202` silent fallback; unprefixed `lastSignUpMs`)
- **Where:** `scripts/undockedMintAccount.js:140,145`, `scripts/cron-undocked-run.js:202`, `scripts/undockedMintAccount.js:57-66`
- **Mechanism:**
  1. `undockedMintAccount.js:140,145` builds `errText = ((e.stderr || e.message || e) + '').trim()` and logs `errText.split('\n').pop()`. When `mint-pilot.ts` exits `1` via `result({ ok: false, error }, 1)` (`mint-pilot.ts:71, 79, 101`) without prior `stderr` output, that JSON error is on **`e.stdout`**, not `e.stderr`, so `errText` falls back to Node's generic `Command failed: ...` line and hides the underlying error message.
  2. `ensureCredentials()` (`cron-undocked-run.js:202`) returns `'failed'` without its own `preflight:` log if `undockedMintAccount.js` ever exits `0` without creating `credentials.json` (callers at `:268` and `:318` still log that the candidate failed/cannot fly).
  3. `lastSignUpMs()` (`undockedMintAccount.js:57-66`) reads `credentials.json` across *all* subdirectories of `sessions/` without filtering to `undocked-` (verified against `output/kimi/spacemolt-phase0/commander/sessions/` and `commander/src/session.ts`: currently only `verify-001` and `verify-002` from Aug 15 exist alongside `undocked-pop*` sessions, and `commander` never touches `credentials.json` mtime on normal runs unless `--force-credentials` is passed).

---

## Brief Verification Checklist

1. **`20:30` regression / lock / wait / dry-run:** `main()`'s `--dry-run` returns before `signUpAfterNight` (`:467-483`), and the `after-night` wait (`<= 62 min`) clears well before the next day's `20:30` run; however `signUpCli()`'s lock race + unbounded mint timeout (F1) can block/unlock `20:30`, and `--sign-up-next --dry-run` runs live minting (F2).
2. **`lastSignUpMs()` truthfulness:** Verified against `output/kimi/spacemolt-phase0/mint-pilot.ts` and `commander/src/session.ts` — `mint-pilot.ts` writes `credentials.json` only on successful `account.register()`, and `commander` only reads `credentials.json` unless migrating legacy `CREDENTIALS.md` (none present) or given `--force-credentials`. Filter `undocked-` in `lastSignUpMs()` as hardening (F5.3).
3. **`19:10` vs `20:55` timing & Sunday fire:** `19:10` → `20:55` (~`105 min`) clears the 1-hour limit, except the `18:10` → `19:10` `+2 min` margin skip and Sunday fires between `19:10–20:30` or mid-run `20:30–21:22` (F3). Also note `--sign-up-next` cron (`10 9-19 * * *`) is not yet installed in `crontab -l` (consistent with `docs/plans/2026-12-05-undocked-two-a-night-fixes.md:86`, spend guard).
4. **Tests:** Ran `node scripts/undockedMintAccount.test.js` (pass, `undockedMintAccount: ok`) and `node scripts/cron-undocked-run.test.js` (pass, `cron-undocked-run: ok`). Subprocess / CLI paths untested (F4).
5. **Silent failures:** `resolvePilot` and `signUpNext` log refusals/failures; minor gaps in `undockedMintAccount.js:140` (`e.stdout`) and `ensureCredentials:202` (F5.1–F5.2).
