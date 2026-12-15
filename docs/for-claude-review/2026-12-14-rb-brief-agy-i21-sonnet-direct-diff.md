# agy brief — diff review, infrastructure.21 Task 11: the three Sonnet seats on the Anthropic API (research-build, 2026-12-14)

**Read-only. Do not edit any file. Do not run cron-desk-run, cron-desk-writer, testReporterWrite.sh or anything that calls a model or the network. You may run `node --test scripts/claudeDirectSeat.test.js scripts/newsroomWakePackages.test.js scripts/cronDeskFanoutHandoff.test.js scripts/cron-desk-writer.test.js lib/openRouterLoop.test.js`. Write to `output/antigravity/2026-12-14-review-i21-sonnet-direct-diff.md`.**

Branch `i21-sonnet-direct`, worktree `/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad`. Diff: `git -C <worktree> diff main..i21-sonnet-direct`.

Ruled: Carmen, Anthony and Hal (the only Sonnet seats left) run on the Anthropic API credit; everything else stays on OpenRouter. The direct adapter in `scripts/cron-desk-writer.js` (`callAnthropicDirect`, `toAnthropicMessages`) was built 11-28 behind a process-wide env flag and never ran for a newsroom seat.

## Attack only these
1. **Scope.** Only the named stages of the three seats reach api.anthropic.com: Carmen and Anthony angle (in-process `seatMorningPlan`, `setClaudeDirect`) and write (`--claude-direct` on the writer subprocess, reused by the send-back), Hal write only. Any path where another seat, another stage (report: citizens' own models; Mags's own Sonnet; the Rhea gate; ask_worker), or a Haiku call inherits the switch — including the module-level flag leaking across seats in one fan-out process, or an exception path that skips the reset.
2. **The adapter against the current API for claude-sonnet-5-5:** thinking (`adaptive` + `output_config.effort` medium for these seats; `between_tools` when unset), no forced tool_choice, replay of `_anthropicContent` (thinking blocks unchanged), the new compose-turn shape (tools rebuilt from the names in history with an empty schema, `tool_choice: none`), `max_tokens` (the writer's 16000; the morning's 8000 with thinking), stop reasons `refusal` / `max_tokens` / `pause_turn` — what the loop does with each.
3. **Failure.** No OpenRouter fallback was added: a key or credit failure leaves that piece unwritten. Confirm that is what happens (loud, by name), not a silent empty draft.
4. Tests that would pass on a broken implementation.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding.
