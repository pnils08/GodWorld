# agy brief — diff review, infrastructure.21 Task 9 fix: the desk writer is asked once to write after an empty reply (research-build, 2026-12-14)

**Read-only. Do not edit any file. Do not run cron-desk-run, cron-desk-writer, testReporterWrite.sh or anything that calls a model or the network. You may run `node --test lib/openRouterLoop.test.js` and `node --test lib/citizenVoiceCall.test.js`. Write to `output/antigravity/2026-12-14-review-i21-w4-compose-diff.md`.**

Branch `i21-w4-compose` (`d5e0ff01d`), worktree `/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad`. Diff: `git -C <worktree> diff main..i21-w4-compose` — `lib/openRouterLoop.js` (new opt `composeNudge`, the loop bound +1 when it is set), `lib/openRouterLoop.test.js` (4 new tests), `scripts/cron-desk-writer.js` (the article call passes `answerLateToolCalls` and `composeNudge`).

Why: in the 12-14 writing trial three of six cheap models wrote no business piece — after their look-ups were spent, DeepSeek V4.1 and Inkling 2 Small replied empty (finish stop), Qwen 3.8 asked for another read (finish tool_calls). Logs: `output/test-shell/20261214-2043*-business-desk-live-*/run.log`.

## Attack only these
1. **Live writers unchanged when they work.** The nudge fires only on an empty reply with no tool calls and tools off; `answerLateToolCalls` only on a tool-call reply with tools off. Any path where a Sonnet / Grok / Luna / Haiku writer that writes today now gets an extra turn, a changed request, or a different returned text.
2. **The loop.** The bound (`maxCalls + 2 + 1`): enough turns for reads + one late-read answer + one nudge + the answer? `tool-turns-exhausted` reachable where it was not? Message order valid for OpenRouter (user after tool; user after an assistant tool-call that got tool replies)? Interaction with `lowOnTime()` / deadlines (citizen callers) — they do not pass `composeNudge`; confirm nothing changes for them.
3. **The writer.** Every other caller of the writer's `openRouterToolLoop` (scorer, fact-selection, Nia, recall-only) — do any now get the two options unintentionally?
4. Tests that would pass on a broken implementation.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding.
