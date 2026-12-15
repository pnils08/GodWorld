# agy brief — diff review, infrastructure.21 Task 9 (the writing trial: a seat's piece on another model, test shell only) (research-build, 2026-12-14)

**Read-only. Do not edit any file. Do not run any script under `scripts/` that reaches the newsroom (cron-desk-run, cron-desk-writer, testReporterWrite.sh, testReporterDay.sh) and nothing that calls a model or the network. Write to `output/antigravity/2026-12-14-review-i21-w4-trial-diff.md`.**

Branch `i21-w4-trial`, worktree `/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad`. Diff: `git -C <worktree> diff main..i21-w4-trial` (three files: `scripts/cron-desk-run.js` — `TEST_MODELS` / `withTestModels` after the `GODWORLD_TEST_ANGLE` block and the swap at the end of `activateWakeContext`; `scripts/testReporterWrite.sh` — a fifth argument; `scripts/cron-desk-writer.js` — four `RATES` rows). The trial runner and page builder that use it: `/root/GodWorld/output/research-build/2026-12-14-i21-w4-trial/run.sh` and `summarize.js` (not on the branch).

Purpose: write three desks' real days (business-desk C120, anthony-raines C120, mason-ortega C119) once on the seat's own package write model and once on each of the six citizen-pool models (`scripts/citizen-model-pool.json`), in the test shell, nothing published, to compare quality and billed cost.

## Attack only these
1. **A live run can never take the swap.** `TEST_MODELS` is read only when `GODWORLD_TEST_COMPARE_DIR` is set. Any path where a scheduled run (fan-out, `--persona` crons, `--evaluate-package`) could see it; any place `ACTIVE_WAKE_PACKAGE` is re-read from `wakePackages` after `activateWakeContext` (so the swap is lost or half-applied) — the write route is `stageRoute(desk, persona, 'write')` → `routeFor(ACTIVE_WAKE_PACKAGE, 'write')`; check every other reader of `ACTIVE_WAKE_PACKAGE.models` and the draft / state / wake-record names that carry the model slug.
2. **The trial measures what it claims.** In the shell: does the writer get the swapped `--model` (buildWriterArgs), does `seatReasoning` / `reasoning` from the package ride along and is that a problem for the six (GLM, Inkling, MiniMax refuse reasoning-off; HY4 needed a no-tools retry in the Discord loop — what does the writer's `openRouterToolLoop` do on an empty or tool-only final?), does the baseline (no fifth argument) run exactly the seat's package model, do the two sides get the same tools (the shell nulls `BYLINE_POPID`).
3. **The shell script.** The fifth argument: quoting, the JSON it builds, the stamp tag, `set -u` with no fifth argument, an empty `GODWORLD_TEST_MODELS` (must be no swap).
4. **summarize.js** reads the right lines from `run.log` (writer cost lines are OpenRouter billed usage; tool trace count; contract score; intake pre-check; contamination blocker; the writer's `model=… maxTurns` line) — any line it would misread, double-count or miss.
5. Anything else wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding.
