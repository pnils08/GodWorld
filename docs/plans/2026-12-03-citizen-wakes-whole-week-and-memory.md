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
| 1 | Read: confirm the ledger cell holds the whole latest Cycle (ledger vs LifeHistory_Log line count, 10 citizens incl. a mover and a hospital stay); find the Cycle→stamp helper (both `Y<y>C<c>` and milestone `C<n>` spellings, per `pinMatches`). Changelog line | rb | done 2026-12-03 (changelog) |
| 2 | Week lines (lib/wakePerception.js `weekLinesFrom` / `loadWeek` / `shownLifeOf`): the cell's latest-Cycle lines + the log lines the cell lacks; one LifeHistory_Log read shared with day moments. Built at the wake, after the owed pins, not in `buildPool` (pool `life` and eventMag unchanged) | rb | built, held as patch |
| 3 | The shown life block = the tail (older salient lines, pins) + the whole week, cell order; owed shown-set and day moments read the shown block. Prompt builder unchanged. Interviews (citizenVoice) get the same block | rb | built, held as patch |
| 4 | Own words this Cycle: every page entry whose metadata Cycle is the latest Cycle rides whole (≤8, oldest first, fenced); resonance picks its usual 3 from older entries | rb | built, held as patch |
| 5 | Tool `search_my_memory(query)` (lib/citizenMemoryTool.js): POPID bound in code, the model passes only words; `searchPage_` on `cp-<POPID>` + `recentPage_` newest, as workerWake `memoryRecall`. Skips tension/show/office-position; fenced; failure said as unavailable, never as empty; ≤3 calls | rb | built (file on main, not called until the patch lands) |
| 6 | Tool loop in `voiceOnce` through the shared `openRouterToolLoop` (cron-desk-writer), temperature 0.85 kept, reasoning off, the voice cap kept for every family; searches on the wake's log line and printed on a dry run | rb | built, held as patch |
| 7 | Tests: the wakePerception suite + a new suite for the memory tool (week from cell and log, data strings out, cap, shown block idempotent, tool bound to its POPID, unavailable vs empty). Run 12-03 with the patch applied: new suite 27/27; wakePerception 239/240 — the one failure is pre-existing (it looks for the prompt line in citizen-wake.js, moved to lib/citizenWakePrompt.js by pipeline.111 `c4260bb48`) | rb | done 12-03 |
| 8 | Proof (spend unlock 12-03, done — see changelog): dry wakes (`--dry-run --pop=`) on 4 citizens — a busy week (13 lines), a quiet one, zero lines this Cycle, a question wake — on the current model, then on 3 candidate families from [[2026-12-03-model-map]]. Paid calls: one spend unlock from the builder. Outputs to `output/research-build/2026-12-03-wakes/` for his read | rb | not started |
| 9 | Live: next scheduled wakes run it; read the first day's wake records (tool use count, empty replies, page writes) | rb | live 12-04; read Sat 2026-12-05 |
| 10 | Review: codex (several files) on the diff before live | agy | done 12-03 (codex not running; agy SHIP-WITH-FIXES, folded) |

## Acceptance

1. A dry wake of the 13-line citizen shows all 13 latest-Cycle lines — proven by the printed prompt.
2. The tool returns only `cp-<that POPID>` documents — proven by test and one dry wake that asks about another citizen.
3. Classifier and page path unchanged on the 4 dry wakes — proven by the dry-run output (the MOVE parse is off in code, `parsedMove = null`, engine.338 11-21; not a check here).
4. First live day: no empty replies, tool calls recorded — proven by the wake records.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Advisor read of the approach | advisor | in-session 2026-12-03 | folded: `c.week` beside `c.life`, searchPage_ not readPage_, POPID bound in code, per-model token room |
| agy diff review | agy | [[../../output/antigravity/2026-12-03-review-pipeline124-diff]] | SHIP-WITH-FIXES — F1.3, F2, F3, F4.2, F5.1 folded; F1.1–1.2 rejected (no engine-words gate, builder 2026-10-18; the data-string filter removed too); F4.1, F4.4, F5.2 notes held |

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

### Disposition — agy 2026-12-03

| Finding | Disposition |
|---|---|
| F1.1–1.2 bookkeeping / data lines in the week | rejected: a filter on the record's own words is an engine-words gate (builder 2026-10-18, memory no-engine-words-gate). My DATA_STRING filter removed for the same reason |
| F1.3 cap evicts cell lines first | folded: cell lines kept first, log fills the rest |
| F2 memo never cleared; loadLifeArc reads the tab again | folded: clearLifeLogMemo from citizenVoice.clearRunCache; loadLifeArc reads the shared memo |
| F3 recentPage_ without skipTypes | folded: both reads pass SKIP_TYPES |
| F4.1 turn ceiling maxCalls+2 | note held: the last-search line ends searching before turn 3; an empty reply retries once |
| F4.2 made-up tool name desyncs counts | folded: every call spends the allowance |
| F4.3 mixed refusal wording | note: trace filter excludes both |
| F4.4 desk-writer CLI parse on require | note held: wake flags carry no --seat-file / --artifact-tag |
| F5.1 untagged line repeated by day moments | folded: day moments dedup also on " — text" |
| F5.2 readback skipTypes ['show'] | note held: pre-dates this job |
| F5.3 cap truncation | folded on the builder's word 12-04: 400 / 480, a cap hit is logged |

## Open questions

(none)

## Changelog

- 2026-12-03 (research-build) — Created on the builder's word; row pipeline.124 claimed.
- 2026-12-03 (research-build) — Task 1 read, live C118: cell = log for 958 of 1,084; 126 differ both ways — log-only: Advancement media-usage 91, Media 9, Promotion 7, Business-Gain 6, CareerState data 3, Business-Owner 2; cell-only: dial-tagged money/home/casino. Week = both, deduped; data strings out.
- 2026-12-03 (research-build) — Tasks 2–6 built. Crons run this tree (next wake 07:30 12-04): held as `output/research-build/2026-12-03-wakes/pipeline124-wake.patch`, live files restored, until tests and dry wakes pass.
- 2026-12-03 (research-build) — Test unlock: suites run on the patch (27/27 new; 239/240 old, the miss pre-dates this job). Patch reverted again until the dry wakes (spend unlock).
- 2026-12-03 (research-build) — Task 8, 16 dry wakes (Carter 13 lines, Hartley 1, Clark 0, Ramos) × 4 models: week reached each (13/1/0); 15/16 replied. Faults: Ramos on 0731 replied "…Let me search more specifically." after exactly 3 searches (the loop withholds the tool unannounced); MiMo empty twice on Ramos.
- 2026-12-03 (research-build) — Fold: the last allowed search says so, a search past it is not run, an empty result carries no fence note, the search count skips refusals, the newest entries come once. 31/31. Ramos re-run 4× on 0731: 4 whole replies, no search narration.
- 2026-12-03 (research-build) — Not proven: a question wake (Ramos had 0 owed waiting). Open read: replies ending mid-sentence at the 260-token cap — live log before this job 17/96, trial 8/15. Codex review (Task 10) before live.
- 2026-12-04 (research-build) — Builder: "allow them more room to land their sentences" → 400 / 480 tokens; "the new deep seek, the luna, and the xiaomi cant handle this task type" → citizens stay on DeepSeek 0731. agy review folded (table above). Patch refreshed; the memory-tool suite needs one assertion moved (a made-up tool name now spends a search) — waits on test unlock.
- 2026-12-04 (research-build) — Builder: "if the newer deep seek is cheaper than the old they will all move to that" — the wake moves to DeepSeek V4.1 Flash 1017 (in the held patch; trial 12-03 4/4 whole, 2–4 searches). Supersedes the 12-04 line keeping 0731.
- 2026-12-04 (research-build) — Suite trued to the agy fold: 34/34 on the patch in a scratch worktree (commit `2a54cdbfa` says 35/35 — a slip; 34 is the count). Trial: four families refuse reasoning off ("Reasoning is mandatory") — the voice retries those with an 800-token reasoning room, excluded from the reply.
- 2026-12-04 (research-build) — Builder's six citizen models from the writing trial: DeepSeek V4.1 Flash, Tencent HY4 Flash, Qwen 3.8 Flash, GLM 5.3 Flash, Inkling 2 Small, MiniMax M3.1 Flash. Each citizen keeps one (lib/citizenModel.js, rendezvous hash on POPID; pool scripts/citizen-model-pool.json); the retry goes to their second; the model rides on the page doc and the log. Suites: 34/34, 13/13, 266/267, canvass 9/9, voice 3/3, seat 35/35. Patch held.
- 2026-12-04 (research-build) — Builder asked of the trial: Carter's dishwasher is not in his record (color on true facts: married, 3 children); Blaire Jackson is his close friend (bonds line).
- 2026-12-04 (research-build) — Landing check: 6 dry wakes, one per pool model on ordinary residents (POP-00300/301/303/304/306/335) — each voiced by its picked model, all whole, no retry, 4 of 6 searched. LIVE on main 12-04 (engine-sheet told, no edits of its own in the three files). Suites at landing: 34/34, 13/13, 266/267, canvass 9/9, voice 3/3, seat 35/35.
- 2026-12-04 (research-build) — Builder: "fix the EIC issue for mags" (engine-sheet heads-up: "a Editor-in-Chief"). identityLine takes "a"/"an" by how the job sounds (articleFor); reaches the wake, exchange, worker wake, reporterIdentity and magsIdentity. Suites: 15/15, 266/267, 34/34, canvass 9/9, voice 3/3, seat 35/35, workerWake 38/38.
- 2026-12-08 (research-build, S819) — Acceptance 4 read (`logs/citizen-wake.log`, `.1.gz`): from go-live (12-04 21:25Z) to 12-08 03:30Z, 18 live wakes across all six pool models plus Mags on her own (Sonnet 5.5, 2); 0 retry, 0 FATAL, 0 empty reply; every wake line records its model and its searches (10 of 18 searched, 1–3 each). The retry / FATAL / empty lines in the log are all 12-04 05:49–07:27Z, the pre-live trial (reasoning-mandatory refusals, the 340-token cap) the fold fixed. Row → done-pending-archive.
