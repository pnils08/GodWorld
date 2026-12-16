# agy brief — pipeline.129 Task 10: the sign-up fix (diff review)

From engine-sheet, 2026-12-16. Adversarial review of an uncommitted working-tree diff. Read-only on code.

## What changed (git diff on /root/GodWorld, working tree)
- scripts/undockedMintAccount.js (+ .test.js): exit 3 when the game refuses a sign-up ("Wait one hour after your last successful registration"); `lastSignUpMs` = newest credentials.json mtime under the commander sessions folder.
- scripts/cron-undocked-run.js (+ .test.js): `ensureCredentials` returns 'ok' | 'hour-limit' | 'failed'; `resolvePilot` mints no one after one hour-limit refusal (a candidate already holding credentials still flies); new `signUpNext` (stage 9, after the night's flights: waits to an hour + 2 min past the last sign-up, then signs up the next night's first pick via `pickPilot`); new `--sign-up-next` CLI for an hourly afternoon cron (planned `10 9-19 * * *`, never waits, stands down while the nightly lock is held).

Plan: docs/plans/2026-12-05-undocked-two-a-night-fixes.md Task 10. Log evidence: logs/undocked-run.log (12-15T02:55, 12-16T02:55 UTC refusals).

## Look for
1. Any path where the nightly 20:30 run fails to fly, or flies the wrong pilot, that it would not have before (lock held by the afternoon run; the after-night wait; the dry-run path).
2. `lastSignUpMs` wrong: can credentials.json be written/touched other than on a successful register (client tree output/kimi/spacemolt-phase0/commander)?
3. Timing: pilot 2 signs up ~20:55; the afternoon run's last sign-up must be >1 h before that. Is 19:10 safe? Any race with a Sunday fire?
4. Tests that pass without testing the claim (weakened asserts, injected io that bypasses the real path).
5. Silent failures: a refusal or mint failure swallowed with no log line.

## Output
output/antigravity/2026-12-16-review-p129-signup.md — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings with file:line. Do not edit code. Do not run cron scripts (spend guard); `node scripts/undockedMintAccount.test.js` is fine.
