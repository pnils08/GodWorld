# agy brief — diff review, infrastructure.21 Task 2 cut 3 (D12, Vinnie's Discord channel on his own model) (research-build, 2026-12-14)

**Read-only. Do not edit any file. Do not start, restart or message the Discord bot; do not run pm2; do not run anything that calls a model or the network. Write to `output/antigravity/2026-12-14-review-i21-t2-cut3-diff.md`.**

Branch `i21-t2-cut3`, worktree `/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad`. Diff: `git -C <worktree> diff main..i21-t2-cut3 -- lib scripts` (new `lib/discordVoiceLoop.js` + its test; `scripts/mags-discord-bot.js`; `scripts/guard/nowrite.js` + selftest). Design: `docs/plans/2026-12-03-model-map.md` §Task 2 design D12 + the build note. Probe on this endpoint: `output/research-build/2026-12-14-i21-t2-cut3-probe/` (GLM 5.3 passes every round; HY4 ignores tool_choice none on the final round and only the no-tools retry gets its text; both return thinking blocks unasked).

## Attack only these
1. **Mags is unchanged.** `callClaude` before/after for her channel: model, client (direct Anthropic vs OpenRouter), request bodies round by round (tool_choice, tools, max_tokens, shape from `requestShapeFor`), the empty-final retry, the thinking replay, error path, log lines, reflection hooks after the reply. Any input where Mags's request or reply differs?
2. **The citizen channel.** `citizenTurn`: modelsFor('POP-00001') first then second once; key limit stops; a tool-only final → retry on the same model; thinking blocks never reach Discord; the mandatory-reasoning budget shape; messages copied. Any path where Vinnie's turn falls to BOT_MODEL or Mags's client, or a thinking block or tool JSON reaches the channel?
3. **Start-up.** The W2 key check: what `keyFor('W2')` returns when only the shared key is set — does the check ever switch citizen channels off when they should run, or let them run with no key? What happens to Mags if the citizen client throws at first use?
4. **The guard change.** `scripts/guard/nowrite.js`: only POST `/api/v1/messages` added on openrouter.ai; anything else on that host still blocked?
5. Anything else wrong at the line; tests that would pass on a broken implementation.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding.
