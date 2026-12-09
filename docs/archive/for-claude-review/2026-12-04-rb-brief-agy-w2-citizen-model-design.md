---
title: Brief — agy adversarial review of infrastructure.21 Task 2 design (a citizen speaks on their own model everywhere) and Task 3 (spend by key)
created: 2026-12-04
type: brief
tags: [infrastructure, models, review, active]
pointers:
  - "[[../plans/2026-12-03-model-map]] — §Task 2 design, §Task 3 design"
---

# Brief for agy-rb: infrastructure.21 Task 2 + Task 3 design review (read-only)

Plan: `docs/plans/2026-12-03-model-map.md` — read §Citizen group, §Task 2 design (D1–D12, cuts, proof, pre-mortem) and §Task 3 design (T1–T4). Do not edit anything. Write findings to `output/antigravity/2026-12-04-review-w2-citizen-model-design.md`, each with file:line evidence, a severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK. Nothing is built yet; you are reviewing the design against the code.

Attack every decision against the code:

1. D1 — moving `voiceOnce` / `generateVoice` out of `scripts/citizen-wake.js` (:140–:184) into a lib. What in those functions depends on citizen-wake module state (`lastVoiceTrace`, `lastVoiceModel`, `logLine`, `DRY`, `CITIZEN_VOICE_MODEL`)? Who reads that state after the call? Does lazily requiring `scripts/cron-desk-writer.js` from `scripts/citizenVoice.js` (run as a child by `cron-desk-run.js`, and in-process by `canvassDoors.js` inside the civic run) do anything at load beyond constants (argv flags at :203–:257 — `--dry-run`, `--packet-only` read from the PARENT process argv when in-process)?
2. D3/D4 — `citizenVoice.js` `generate` (:182–:217): busy-retry waits (429/5xx), the shared signal, `lastCall` for the `--json` envelope. Does a single deadline over primary + reasoning retry + second model hold with `openRouterToolLoop`'s per-request `timeoutMs` (`cron-desk-writer.js` ~:1221)? Does the loop retry 429/5xx itself, or does D1 lose the busy waits `generate` has?
3. D5/D6 — the two interview branches (`citizenVoice.js` :297–:388). Is the split (woke = memory search on, evidence-bound non-woke = off, temperature 0.25 kept) right against the evidence guard (:337, `newsroomInterviewContract.citizenEvidenceGuard`) and `extractSpoken`? Can a tool-loop reply (tool calls, then text) break the JSON envelope the D6 branch must return? Which live batch entries take which branch (`cron-desk-run.js` `collectQuoteAsks` :535–:576)?
4. D8 — exchange (`scripts/citizen-exchange.js` :83–:165): multi-turn messages with alternation fix-ups. Can `openRouterToolLoop` take a messages list without breaking its other callers? Does a memory search mid-conversation leak one speaker's page into the other's turn (the transcript is rebuilt per speaker)?
5. D9 — is `models.report` read anywhere besides `cron-desk-run.js:574` (cost logs, test shell, dashboard, `newsroomWakePackages.js` exports, seat files)? Does removing it break the validator for packages engine-sheet or crons load?
6. D11 — `recordSaid` (`citizenVoice.js` ~:400–:470): where does the model go so the page doc and Reflection_Intake carry it without changing either sheet's columns?
7. D12 — Discord: `scripts/mags-discord-bot.js` :105–:128, :560–:640, `lib/personaProvider.js` `citizenVoiceProvider` :532. Is `BOT_MODEL` read anywhere that a per-provider model would miss (cooldowns, cache, `requestShapeFor`, the after-talk reflection)?
8. Task 3 — the claim that OpenRouter's usage splits by key, not the request `user` field. Is there any caller that sends OpenRouter traffic with a key the T1 seam would not reach (env read at module load, `scripts/orBatch.js` batch jobs, `dashboard/`, `.claude-mem`)? Count the call sites (`grep -rn "openrouter.ai" scripts lib dashboard`, plus `openrouter.ai/api` Anthropic-SDK baseURL clients) and name any the class table W1–W9 cannot place.
9. Proof design: will the dry runs listed catch what goes wrong live (a reasoning family slow on doors; an envelope slip on D6; Vinnie's tools)? What is missing?

Check every claim the plan makes about code; say where it is wrong.
