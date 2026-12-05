# agy review — UNDOCKED build, the built cuts (pipeline.125; engine-sheet, 2026-12-04)

**Read-only. Write only `output/antigravity/2026-12-04-review-p125-built-diff.md`.** No scripts that write, no flights, no model calls, no test runs, no network, no git writes (read-only git is fine: `git show`, `git diff`, `git log`).

What was planned: `output/engine-sheet/2026-12-04-p125-review/build-plan.md` (cuts C1–C5, E1; its §agy review folded table — your B1–B7 — overrides the cut text). Rulings, decided not open: `docs/plans/2026-12-04-undocked-spends-its-budget.md` §Builder rulings on the deep review, §Sequencing.

## The diffs

| Cut | Where | Read with |
|---|---|---|
| E1 engine (on main, not on PROD, not benched yet) | commit `c9a476ad5` | `git show c9a476ad5` |
| C2 runner meter | branch `worktree-agent-aef4d1ecceba1b259` | `git diff main...worktree-agent-aef4d1ecceba1b259` |
| C1 dials, C4 cron + pilots a night, C5 feed + game points + back-score | branch `worktree-agent-afe0b6eebfd6cdaf2` | `git diff main...worktree-agent-afe0b6eebfd6cdaf2` |
| C3 client (separate repo) | `output/kimi/spacemolt-phase0/commander-p125`, branch `p125-meter`, commit `0950366` | `git -C output/kimi/spacemolt-phase0/commander-p125 show 0950366` |
| C4 copy | commit `f7f67c152` (Nia seat + bag) | `git show f7f67c152` |
| Back-score dry run (K=121) | `output/engine-sheet/2026-12-04-p125-review/c5-to-game-dry-run-K121.txt` on the node branch | `git show worktree-agent-afe0b6eebfd6cdaf2:output/engine-sheet/2026-12-04-p125-review/c5-to-game-dry-run-K121.txt` |

es checked at the line: P1 (all 105 Undocked_Feed rows in flight order, joined to intake timestamps); the tiebreak in `undockedStandings.js` `gameOrder` and the E1 loader both take the latest row where PointsDelta > 0, earlier wins, none = last; `turns` rises on new-client nights but only the staged `runner` telemetry reads it.

## Attack

1. **Off means off.** At every dial's default (undockedCastN 3, K 0, pilot lines 0, pilots a night 1, window 20, reserve 0): is each cut byte-identical to today except the stated changes (briefs regenerate once as `/7`; Undocked_Feed widens to 14 with PointsShare + a `contract` flag; new log lines; the history line gains points)? E1 leg A must be byte-identical with no exception. Name any other path that moves.
2. **One rule in two places.** Walk `undockedStandings.js` `compute` (replay leader + ranked board) against E1's `loadUndockedFeed_` leader for c < 114, 114 ≤ c < K, c ≥ K, with a tie at the top. Same sums, same aired-row set, same reach row, same order? Where they differ, is it only the pre-existing F7 (ranked board counts unaired rows)?
3. **The straddle.** Which nights get PointsShare (adapter `points_share`, `projectFeed`), and when is it blank? Walk a slip placed at K−1 settled at K through E1's `casinoResolveUndocked_`: settles on share, blank voids. A slip placed at K. A slip placed before K for a TargetCycle < K after the back-score.
4. **The back-score.** `--rescore-points --to-game`: 35 nights, 71 cells. Is the archive's `points_share` kept and never overwritten; is a second run a no-op; can the daily settle (`--game-from K`) and `--to-game` disagree on a night?
5. **Two a night.** `pickPilot` / `resolvePilot` exclusion, the failure path (one fails, both fail), standings and pages once. What else assumes one flight a night — `undockedHealthcheck.js` (newest sidecar only), `buildNiaSlice.js`, `undockedShowRecord.js`, the 21:30 wake reading `standings.json`, the runner lock? Which of these is wrong at two a night?
6. **The meter.** `parseLog` over both shapes; C3 counts a call before the error check; does `onPayload` mutating `user` actually reach the request body in the installed pi-ai (`node_modules/@mariozechner/pi-ai/dist/providers/openai-completions.js`)? Is the price file's carried Haiku price (2026-10-30) a trap?
7. **Fail-loud vs fail-soft.** E1 throws by name on a missing key (ADR-0015 §4) — reachable from the dry-run / replay paths that skip the ensure list (`godWorldEngine2.js` `runCyclePhases_`)? `citizen-wake.js` falls back to the lib constant on a bad show dial — right call?
8. **Rhea and Nia.** `undockedHistory.js` line now carries points; Rhea's gate rebuilds it exact-text (`cron-rhea-gate.js:459-461`). Any packet in flight across the merge that fails; anything in Nia's slice or seat still stating the share rule or one pilot a night?
9. **Anything wrong or invented** — a file:line that does not do what the commit message says.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / REWORK.
