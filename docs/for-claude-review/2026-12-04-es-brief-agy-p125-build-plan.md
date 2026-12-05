# agy review — UNDOCKED build plan (pipeline.125; engine-sheet, 2026-12-04)

**Read-only. Write only `output/antigravity/2026-12-04-review-p125-build-plan.md`.** No scripts that write, no flights, no model calls, no test runs, no network.

Target: `output/engine-sheet/2026-12-04-p125-review/build-plan.md` (5 node cuts C1–C5, 1 engine cut E1, 3 switches S1–S3). Rulings it must land, verbatim in `docs/plans/2026-12-04-undocked-spends-its-budget.md` §Builder rulings on the deep review and §Sequencing — decided, not open. Background: your own prior read `output/antigravity/2026-12-04-review-p125-undocked.md`.

es checked at the line: X1 (`undockedShowContract.js:19`, `:40-45`), X2 (`undockedEpisodeAdapter.js:1008-1011`), X3 (`scripts/citizen-wake.js:58-60`).

Attack:
1. **Off means off.** For every cut, with its switch at default: is behaviour byte-identical to today? Name any path that changes before a switch is turned (C2's parse of old logs, C4's loop with dial 1, C5's new PointsShare column and Flags, E1 leg A). Is the F25 unswitched exception really stateless?
2. **The straddle and the led weeks.** Walk K−1 → K with real slips: the line placed at K−1 (share), settled at K by PointsShare; the line placed at K (game history after the back-score). Can a slip be placed at K−1 against back-scored history, or settled against a blank PointsShare? Does the standings replay (c < 114 credits; 114 ≤ c < K share; c ≥ K game) reproduce today's CyclesLed exactly, and is the engine loader's tiebreak identical to standings.js's?
3. **Row order as "first to reach" (P1).** Can tab row order differ from flight order (pushes out of order, retries, two pilots a night, rescore rewrites)? Is "the row index where the running total last rose" the right reading of "first to reach the score"?
4. **The client (C3).** The proof steps: does a 3-minute verify flight prove an abort no longer loses tokens? `node_modules` symlink + pinned pi-ai — any path where the cron runs the worktree or a different pi-ai? Rollback really needs no cron change?
5. **The cast guard and reserve.** `roster.cast.length >= 3 * dial` keyed on the drawn cast: any week where two a night flies the same citizens over and over? Reserve 6 taking 6 of 21 wakes before owed/spot/rotation — any owed reserve starved (engine.356's spot reserve, the owed-event reserve)?
6. **Lines follow the night (E1/S1).** The fold over TargetCycle == cycle: are the nights the engine reads at fire N the nights that week's pilots flew? A pilot with 0 nights read (blank) — what lines do they get? Any condition row that can still state a result that did not happen?
7. **Scope.** Any OUT fault that one of the rulings actually needs; any IN item no ruling needs.
8. **Anything wrong or invented** — a file:line that does not say what the plan says.

Each finding: file:line, the input, what breaks. Verdict: BUILD / BUILD-WITH-CHANGES / REWORK.
