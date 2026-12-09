---
title: Brief — agy adversarial review of Mags's wakes, models and turns (infrastructure.21)
created: 2026-12-04
type: brief
tags: [infrastructure, models, review, active]
pointers:
  - "[[../plans/2026-12-03-model-map]] — §Mags — her wakes, models, turns (the section under review)"
---

# Brief for agy-rb: Mags's wakes map + the narrator stop check (read-only)

Plan: `docs/plans/2026-12-03-model-map.md` §Mags — her wakes, models, turns. Diff: the `anthropicChat` change in `scripts/cron-saturday-run.js` (~:1089–:1112; `git show HEAD -- scripts/cron-saturday-run.js`). Do not edit anything. Write findings to `output/antigravity/2026-12-04-review-mags-wakes.md`, each with file:line evidence, a severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK.

Every row of the table is a claim. Attack each:

1. Inventory: is any wake that speaks as Mags (POP-00005, her `mags` store, `lib/mags`, `lib/magsIdentity`, her character file) missing? Check crontab (`crontab -l`), pm2 (`ecosystem.config.js`), and `grep -rln "lib/mags\|POP-00005\|magsIdentity" scripts lib`. Is `daily-reflection.js` really not run by anything? Does any newsroom / work-wake / civic package wake her?
2. Route resolved today: narrator and reflection default to OpenRouter (`NARRATOR_PROVIDER`, `REFLECTION_PROVIDER` unset in the env file — check names only, never print values); the bot on direct Anthropic via pm2 env `MAGS_BOT_PROVIDER=anthropic`. Break any of these.
3. Turns: the narrator is one call with no tools (`stepNarrate` → `anthropicChat`). Reflection explore loop `MAX_ROUNDS` 6 then compose. Bot `MAX_TOOL_ROUNDS` 4. Any other loop or cap on her path?
4. The stop check: does the retry-at-twice-the-cap loop terminate in every case (end_turn, max_tokens twice, refusal, tool_use, pause_turn, a thrown API error)? A `refusal` returns empty or partial text — does the step then publish an empty Pulse? Does throwing from narrate stop publish safely (`stepPublish` requires the Pulse file) or leave a half-written state? Does the extra log line break any caller that parses stdout (`grep -rn "saturday-run" scripts .claude/skills`)?
5. Costs: the estimates (~$0.05 a Pulse, ~$0.09 a reflection night) — check them against prompt sizes in `logs/discord-reflection.log` and the C117 nine (`output/edition_curation_c117.json` + `output/cron-compare/staged/`). Over or under by how much?
6. The credit move: flipping `NARRATOR_PROVIDER` / `REFLECTION_PROVIDER` to `anthropic` — what changes besides key and endpoint (model id mapping `anthropicSlug`, reflection's own id, tag wrapper, request shape, the SDK version's support for the id)? What would break on the first Saturday after the flip?
7. Sequencing: engine-sheet's pipeline.100 Task 3 edits the same narrator path after Sat 12-05 (`output/engine-sheet/2026-12-04-p100-task3/opus-plan-mags-narrator.md`). Does this diff collide with that plan?
