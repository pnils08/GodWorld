# infrastructure.21 Task 2 cut 3 (D12) — the Discord citizen-channel probe

Prepared 2026-12-14 on branch `i21-t2-cut3`; **not run** (it calls models: run it only at a spend unlock). Plan: `docs/plans/2026-12-03-model-map.md` §Task 2 design D12 and its build note.

**What it asks:** does OpenRouter's Anthropic-compatible endpoint (`/api/v1/messages`, the one `scripts/mags-discord-bot.js`'s client calls) serve Vinnie's (POP-00001) own pool models with the bot's exact request — its six tools, round 0's `tool_choice: auto`, the final round's `tool_choice: none`, the empty-final retry, and for the family that must reason, `thinking.budget_tokens` under a raised `max_tokens`?

**Models (by code, `lib/citizenModel.modelsFor('POP-00001')`):** `z-ai/glm-5.3-flash` first, `tencent/hy4-flash` second.

## Run

The guard must pass `/api/v1/messages` — that line is on this branch (`scripts/guard/nowrite.js`, commit `d5e63321c`). From the worktree (or from `/root/GodWorld` once that commit is on main — then swap the two paths):

```
cd /root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad && \
P=output/research-build/2026-12-14-i21-t2-cut3-probe && \
GODWORLD_OR_CLASS=TEST NOWRITE_ALLOW=$PWD/$P NOWRITE_LOG=$PWD/$P/guard.log \
NODE_OPTIONS="--require $PWD/scripts/guard/nowrite.js" node $P/probe.js
```

8 calls at most (the SDK's own retries are off). It writes only `runs/<stamp>/calls.jsonl` and `runs/<stamp>/verdict.json` here, and `guard.log`.

## The calls

| id | request (as the bot builds it) |
|---|---|
| glm-5.3-flash-a, hy4-flash-a | round 0: the six tools, `tool_choice: auto`, no thinking field (`requestShapeFor` gives none for these models) — `:573-:576` |
| …-b | the final round: the model's own round-0 content + a neutral tool result, the six tools listed, `tool_choice: none` — `:577`, `:590` |
| …-d | the empty-final retry: no tools, "Answer now, in your own words, from what you found." — `:621-:623` |
| glm-5.3-flash-c1, -c2 | round 0 and the final round with `thinking: { type: enabled, budget_tokens: 800 }`, `max_tokens` 1000 + 800 — D12's build note (GLM is the family that refused reasoning off in the 2026-12-14 cut-1 proofs) |

Each line in `calls.jsonl`: HTTP status, the model echoed, `stop_reason`, the block types, any `tool_use`, the text, usage, time.

## What each outcome means for cut 3

- **Both models: every call 200, round 0 may ask for a tool, the final round (`none`) and the retry come back with text** → the endpoint serves the citizen channel's shape. Cut 3 is built as D12 designs it: a citizen channel runs `modelsFor(popId)` on its own OpenRouter client with the W2 key; the empty-final retry on the same provider model; the second model (HY4) on a failure; the bot reads text blocks only (both families return thinking blocks beside text, 2026-12-04 probe).
- **GLM's c1 / c2 are 200 with text** → the thinking budget shape (budget under a raised `max_tokens`) works for GLM. **If its a / b / d are 200 too**, GLM reasons on its own when no thinking field is sent (unlike chat completions, where `reasoning: {enabled: false}` is refused), and cut 3 chooses the budget shape only to bound the reasoning inside the reply cap.
- **GLM's plain calls (a / b / d) fail but c1 / c2 pass** → the citizen channel must send the budget shape for GLM (the request shape per model D12 names).
- **Any model's calls fail with the endpoint refusing the shape** (a 4xx on `tools` / `tool_choice: none`, or a final round that returns only `tool_use` or empty) → per D12, the citizen channel moves to the chat-completions loop (lib/openRouterLoop + lib/citizenVoiceCall, as the wake). That is a larger change: **it goes to the builder first.**
- **A model echoed that is not the one asked** → the route substituted a model; read before building.
