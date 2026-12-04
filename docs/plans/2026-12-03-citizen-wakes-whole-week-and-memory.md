---
title: Citizen Wakes — Whole Week and Own-Memory Tool Plan
created: 2026-12-03
updated: 2026-12-03
type: plan
tags: [citizens, wakes, active]
sources:
  - scripts/citizen-wake.js (voiceOnce :138, one call, no tools, deepseek/deepseek-v4-flash-0731)
  - lib/wakePerception.js (lifeTailOf :616, lifeTailPlain :609 — 5-line tail; loadOwnPageReadback :486 — 3 of 15 page entries)
  - lib/citizenWakePrompt.js (buildVoicePrompts — shared by citizen-wake and citizenVoice interviews)
  - lib/citizenPage.js (searchPage_ :258 v3 scoped to cp-<POPID>; recentPage_ :300; readPage_ :233 v4 misses docs per S272)
  - scripts/workerWake.js (gatherMemory :149, memoryRecall :853 — the worker pattern this reuses)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.124"
  - "[[2026-12-03-model-map]] — infrastructure.21, the model pool for citizens rides there"
  - "[[2026-12-01-a-bet-is-a-life-event]] — engine.373, Brim's slip note"
---

# Citizen Wakes — Whole Week and Own-Memory Tool Plan

**Builder's words (2026-12-01, NEXT line):** "a wake loads the citizen's whole week, not a five-line tail, plus a tool for their own memory"

**Builder's words (2026-12-03):** "yes lets give them their entire week/cycle, create the tool that searches only their memory container"

**Goal:** a woken citizen sees every line of their own latest Cycle and every page entry they wrote that Cycle, and can search their own page (and only their own page) mid-wake.

**Rows:** pipeline.124 · **Owner:** research-build

## Measured state (2026-12-03)

| What | Now |
|---|---|
| Life block shown | 5 lines: ≤3 newest salient (any age) + newest texture (`lifeTailPlain`) |
| Latest Cycle on the ledger (C118 = stamp `Y3C14`) | lines per citizen p50 3, p90 6, max 13; 40 of 1,084 have none (`output/simulation_ledger_snapshot.jsonl`, 12-01 23:15) |
| Own page shown | 3 picked by resonance from 15 newest (`PAGE_READBACK_N`, `PAGE_CANDIDATE_N`) |
| Tools | none; one call, 260 tokens (340 question wake) |
| Model | `deepseek/deepseek-v4-flash-0731` for every citizen |
| Cost | ~$0.38 / 30 days on that model, all its callers together |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: confirm the ledger cell holds the whole latest Cycle (ledger vs LifeHistory_Log line count, 10 citizens incl. a mover and a hospital stay); find the Cycle→stamp helper (both `Y<y>C<c>` and milestone `C<n>` spellings, per `pinMatches`). Changelog line | rb | not started |
| 2 | `c.week` in `buildPool` (lib/wakePerception.js): every ledger line stamped the latest Cycle, chronological. `c.life` unchanged (eventMag, bias readback, owed shown-set, day moments, exchange still read it) | rb | not started |
| 3 | Prompt (lib/citizenWakePrompt.js): "Real things from your life recently" shows `c.week` when non-empty, plus older salient lines the tail keeps; else the 5-line tail. Owed shown-set computed on the block actually shown. Interviews (citizenVoice) inherit it — same person | rb | not started |
| 4 | Own words this Cycle: every page entry whose metadata Cycle is the latest Cycle rides whole (fenced, labels as today); resonance picks fill the rest from older entries | rb | not started |
| 5 | Tool `search_my_memory(query)`: POPID bound in code, the model passes only words; `searchPage_` on `cp-<POPID>` + `recentPage_` newest, as workerWake `memoryRecall`. Skips tension/show/office-position as the readback does; fenced; failure said as unavailable, never as empty; ≤3 calls | rb | not started |
| 6 | Tool loop in `voiceOnce` (OpenAI tool-call shape, OpenRouter). Per-model settings (reasoning off where supported, token room so a reasoning model does not return empty — cron-civic-run `workerCallSettings` pattern). Reply still passes classifier, MOVE parse (question wake), page write. Tool calls written to the wake record | rb | not started |
| 7 | Tests: wakePerception + citizenWakePrompt suites; new cases — week block, tool bound to own tag (a query naming another citizen returns only own page), tool failure text, loop cap | rb | not started |
| 8 | Proof: dry wakes (`--dry-run --pop=`) on 4 citizens — a busy week (13 lines), a quiet one, zero lines this Cycle, a question wake — on the current model, then on 3 candidate families from [[2026-12-03-model-map]]. Paid calls: one spend unlock from the builder. Outputs to `output/research-build/2026-12-03-wakes/` for his read | rb | not started |
| 9 | Live: next scheduled wakes run it; read the first day's wake records (tool use count, empty replies, page writes) | rb | not started |
| 10 | Review: codex (several files) on the diff before live | codex | not started |

## Acceptance

1. A dry wake of the 13-line citizen shows all 13 latest-Cycle lines — proven by the printed prompt.
2. The tool returns only `cp-<that POPID>` documents — proven by test and one dry wake that asks about another citizen.
3. Classifier, MOVE parse and page write unchanged on the 4 dry wakes — proven by the dry-run output.
4. First live day: no empty replies, tool calls recorded — proven by the wake records.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Advisor read of the approach | advisor | in-session 2026-12-03 | folded: `c.week` beside `c.life`, searchPage_ not readPage_, POPID bound in code, per-model token room |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | New field beside `c.life`, not a repurpose — five readers depend on the 5-line tail | rb · advisor | citizen-wake.js:333,:355; citizenVoice.js:214; wakePerception.js:855 |
| A2 | Search through `searchPage_` (v3) + `recentPage_`; `readPage_` (v4) misses docs | rb · advisor | citizenPage.js:233 note, :258 note |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The ledger cell holds every latest-Cycle line (compression keeps the newest) | rb | Task 1 count vs LifeHistory_Log | snapshot max 50 lines/cell |
| P2 | Cheap models call the tool at all | rb | Task 8 tool-call counts | reporters: memory_recall 6 vs canon_recall 84 in 10 days of wake records |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Brim's C118 slip met through a tool that reads his Casino_Ledger slips | rb · engine.373 changelog 12-02 | a follow-up wake meets the slip | held for builder — the 12-03 ruling bounds the tool to his memory container; the bet's life line (engine.373) reaches him through the week block instead |

## Open questions

(none)

## Changelog

- 2026-12-03 (research-build) — Created on the builder's word; row pipeline.124 claimed.
