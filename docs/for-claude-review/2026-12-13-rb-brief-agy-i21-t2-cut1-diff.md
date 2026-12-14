# agy brief — diff review, infrastructure.21 Task 2 cut 1 (research-build, 2026-12-13 late)

**Read-only. Do not edit any file. Do not run any cron, wake, interview, door, exchange, Discord bot or any script that calls a model or the network. Write to `output/antigravity/2026-12-13-review-i21-t2-cut1-diff.md`.**

Branch `i21-t2-cut1`, worktree `/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad`. Diff: `git -C /root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad diff $(git -C /root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad merge-base HEAD main)..HEAD` (14 files; new `lib/openRouterLoop.js`, `lib/citizenVoiceCall.js` and seven suites; changed `scripts/citizen-wake.js`, `scripts/citizenVoice.js`, `scripts/citizen-exchange.js`, `scripts/cron-desk-writer.js`, `scripts/cron-desk-run.js`).

Design: `docs/plans/2026-12-03-model-map.md` §"Task 2 design" (D1–D12; this is cut 1 = D1–D8, D10, D11) and its "Build notes (agy re-review 12-04)". You reviewed the design (REWORK, folded). Three folds after the build: (1) the citizen wake keeps the writer's raw call so an `anthropic/*` model still goes direct under `GODWORLD_CLAUDE_DIRECT=1`; (2) every `--batch` ask gets a deadline from what is left of a 540 s budget inside the desk's 600 s `execFileSync` limit, an ask with under 20 s is not started; (3) `--reporter-morning` marks the reporter's own morning (the class `--cls` only bills).

## Attack only these

1. **The wake is unchanged on its own path.** Compare main's `citizen-wake.js` `voiceOnce` / `generateVoice` with `speak` as the wake calls it (cls W1, 120 s, no busy waits, the writer's `callRaw`): request body, model order, second-model rule, the "Reasoning is mandatory" retry with the 800 room, the cap read, the memory tool loop, the returned text. Any input where the wake now sends or returns something different?
2. **The desk's stdout contract.** `cron-desk-run.js` parses citizenVoice's stdout (~:406, :614, :2403, :3861). Any path where a log line, a new field or an error reaches stdout, or a fallback shape changes (the empty-answer case is now `call-failed: voice: empty reply…`, was exit 3 "empty generation")?
3. **D4 deadline.** `lib/openRouterLoop.js` + `lib/citizenVoiceCall.js`: an abort that leaves a dangling timer or socket; a memory search started with < 30 s left; a second model started past the deadline; a busy wait that crosses it; a retried request after a cut. The batch budget (`voiceBatch`): can the batch exceed the 600 s kill (reads and the record step sit outside each ask's deadline)? A breaking batch if so.
4. **The exchange (D8).** `_journalist` turns never reach `speak` without a model override and memory off; the caller's `messages` list never mutated; turn lengths as the formats pass them; a turn that fails on both models ends the exchange with nothing recorded.
5. **citizenVoice branches (D5/D6/D10 + `--reporter-morning`).** Each branch's model, temperature, tokens, memory on/off, envelope (D6 JSON kept). Anything that still reads the desk's `report` model slot for a citizen answer? Anything else that spawns citizenVoice with `--cls=W3` and no `--reporter-morning`?
6. **The writer re-export.** `cron-desk-writer.js` re-exports the loop with its defaults; every existing caller of `openRouterToolLoop` / `callOpenRouterRaw` (grep scripts, lib, dashboard) gets the same behaviour, including `GODWORLD_CLAUDE_DIRECT=1` for the writer's own seats.
7. **The new suites.** Does any test pin the code rather than the design (would pass on a broken implementation)? Any assertion in an existing suite changed?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
