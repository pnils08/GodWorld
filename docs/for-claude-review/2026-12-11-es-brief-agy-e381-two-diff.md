# agy brief — engine.381 items A + B, built diff (engine-sheet, 2026-12-11)

Adversarial read of the BUILT change. Read-only. Write findings to `output/antigravity/2026-12-11-review-e381-two-diff.md`.

This replaces the earlier e381 diff brief (that branch was dropped). Plan: `docs/plans/2026-12-11-a-move-is-the-memory.md` §The plan (rows A and B only).

Diff: `git diff main...e381-two` (worktree `/root/GodWorld-e381two`, commits 698cdff87, 1a2d659f8). Two engine files + one test.

A — `phase05-citizens/migrationTrackingEngine.js` `processRelocations_` reason block: a unit in the `pressure` lane whose income >= current hood median x MISFIT_INCOME_RATIO takes reason OPPORTUNITY, the misfit lane's phrase and tag, instead of cost / displaced.
B — `phase05-citizens/neighborhoodTrajectoryEngine.js` `emitTrajectoryHooks_`: HOUSING_PRESSURE_HIGH hook no longer emitted for any hood.

Questions:
1. A: are `unit.income`, `current.income`, `hoods[bestName].income`, `ownerReceipt`, `lane` all in scope and populated at that point on the live path? Any case where `bestName` is undefined or `current` is missing when `lane === 'pressure'`?
2. A: does anything downstream (settled-in check, DialState via the tag, CITIZEN_RELOCATED hook, `compressLifeHistory.js`, `lib/citizenDials.js`, `scripts/queryLedger.js`) behave differently for a pressure-lane mover now carrying reason `opportunity`? Name file:line.
3. A: does the change alter who moves or where (it must not)?
4. B: any reader of HOUSING_PRESSURE_HIGH anywhere (phase*, utilities, lib, scripts, dashboard, .claude/agents, docs/media, cron scripts) that now gets nothing or breaks? Any count / threshold that expected it (deck balance, hook caps, severity sorting) shifts other hooks in or out?
5. B: is `pressure` still used elsewhere in that function, and does removing the push change the return / `emitted` count anyone relies on?
6. Anything in the test (`scripts/migrationRelocation.test.js`) that passes without exercising the real branch?

Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Every claim cited file:line.
