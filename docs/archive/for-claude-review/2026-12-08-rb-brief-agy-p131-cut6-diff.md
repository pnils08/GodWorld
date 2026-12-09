# agy brief — adversarial diff review, pipeline.131 Cut 6 desks (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-review-p131-cut6-diff.md`.**

Branch `p131-cut6`, worktree `/root/gw-p131-cut6`, stacked on `p131-cut5` (`8c2917481`). Review the eight desk commits `git -C /root/gw-p131-cut6 log --oneline 8c2917481..47af5da62` — one desk each: transit (Notes beside Factors), economy (sector line: growth-rate wording + headcount), environment (weather-word filter; wind / humidity / visibility from the world summary), opinion (whole decision + actionAsked; quote held), faith (event cap 20 -> 40; faithHooks retired), schools (quality deltas, pay, header, schoolHooks retired), liaison + environment (texture reader stops at '---' / a higher heading), safety (prior response / clearance / violent, pressure on every hood, the ticket match). Plan: `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 6; the builder's rulings it cites (faith: no programs on Elliot's morning, 2026-11-23).

## Attack these

1. Each commit message states what changed at C119 and what stayed identical. Rebuild each seat at C119 (`require('<worktree>/scripts/beatSliceKit').wire(require('<worktree>/scripts/<builder>').SEAT).build(119, { root: '/root/GodWorld' })` against the same from `/root/gw-p131-cut5`) and check the claim.
2. Faith: the 15 added events — does any name a Community_Programs program, or bring a program back onto Elliot's morning by another route?
3. Opinion: is holding the statement's quote right — would a quote printed from a FACT be flagged by `cron-rhea-gate.js`? Is `actionAsked` safe to print as a fact?
4. Environment weather words: a real weather line the new pattern now misses (C119 and C118 LifeHistory_Log), or a non-weather line it still takes.
5. Safety: does a 'was' figure ever compare across a rebased or non-adjacent prior dump (`prevTabRows` state / `vs`)? Does the ticket phrase drop a real citation line?
6. Readers of the changed versions and texts: any test, cache or reader that pins `TRANSIT-SLICE-4`, `ECONOMY-SLICE-5`, `ENVIRONMENT-SLICE-3/4`, `OPINION-SLICE-2`, `FAITH-SLICE-4`, `SCHOOLS-SLICE-4`, `HOOD-SLICE-7`, `SAFETY-SLICE-6`, or the old texts ('up, … down', 'decided on …' cut at 200)?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
