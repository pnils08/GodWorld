---
title: Mags looks things up while she writes the Pulse
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [pipeline, mags, saturday, active]
sources:
  - scripts/cron-saturday-run.js (stepNarrate, anthropicChat, NARRATOR_CHARGE, main)
  - scripts/discord-reflection.js (the two-phase explore → compose loop, S252)
  - lib/personaProvider.js storeHits_ / pageRecallText_; lib/supermemory.js; lib/magsIdentity.js rule3Re / dropPaulson
  - scripts/mags-discord-bot.js searchSupermemory :337, searchDashboard :440 (read, not changed)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.128"
  - "[[2026-12-03-model-map]] — §Mags (her wakes; the builder's 12-05 calls)"
  - "[[2026-11-03-mags-memory-one-home]] — pipeline.100 Task 3, engine-sheet's narrator-as-herself cut on the same step"
  - "[[2026-11-30-mags-picks-and-grades-that-teach]] — pipeline.122, the nine she reads"
---

# Mags looks things up while she writes the Pulse

**Builder's words (2026-12-05):** asked "should she search her own memory and past coverage while she writes?" — "Yes, give her look-ups" · "es isn't working on a mags job so what are we waiting on is my question".

**Goal:** before she writes the Pulse, Mags can search her own memory and the paper's past coverage, a bounded number of times, and write from the nine plus what she found; a failed look falls back to today's one-pass write.

**Rows:** pipeline.128 · **Owner:** research-build

## Today (code, 12-05)

`stepNarrate` sends one call (`anthropicChat`, Sonnet 5.5, OpenRouter `/v1/messages`, no tools): system = `NARRATOR_CHARGE`, user = the crossing block + the nine in full. C117: curate 16:02, Pulse written 16:03, delivery cron 16:30.

## Reads before design (12-05, free, no model call)

1. **Her memory and Rule 3.** Her store (`mags`, Supermemory) on 12 queries: 49 text hits — 25 Cycle Pulses, 18 nightly reflections, 6 "Talk with Mike". The Rule 3 scan (`lib/memoryFence` LEAK patterns + claude / godworld / simulation / discord / moltbook) flags 6 hit texts (Moltbook ×3, Mike ×3); 7 name Paulson. Titles carry "Discord" and "Mike". The talks are her conversations with the builder. Probe: scratchpad `rule3probe2.js`.
2. **Past coverage.** The canon container (`bay-tribune`) carries `cycle` on every swept article (`saturday-sweep`, e.g. `cycle: "111"`); the migrated editions (`edition-ingest`) carry none and are all before C87. Narrate runs before the sweep, so this Cycle's weekday-ingested pieces are in the store at narrate time — they are the nine's own week, not past.
3. **engine-sheet's seam (pipeline.100 Task 3).** Its cut changes the system turn only (persona blocks before the charge; test: the system turn ends with `NARRATOR_CHARGE` byte for byte; the charge is sliced by line in `cronSaturdayRun.test.js:473`). It keeps the user turn as today and leaves model, cap and `anthropicChat` alone. This plan leaves the system turn and the charge alone and adds to the user side only, so either can land first.
4. **Time.** Narrate runs ~16:02–16:03; the run has ~25 minutes before delivery.

## Design

| # | Decision | Why |
|---|---|---|
| D1 | Two phases, as the reflection (S252): **look** — the system turn as today, the user turn = today's user turn + one line asking her to look up what she wants before she writes, tools on, bounded; **write** — one call, no tools, today's system turn, user turn = today's user turn + a block "What you looked up" (her findings, capped at 9,000 chars), through `anthropicChat` (yesterday's stop guard) | the single agentic loop returned empty on the reflection; a clean write call keeps every Pulse guard |
| D2 | Two tools. `search_my_memory`: her store, **Pulses and reflections only** — "Talk with Mike" documents excluded by title, every hit through `rule3Re` (a hit with a term is dropped whole) and `dropPaulson`, titles stripped of "Discord". `search_past_coverage`: the canon container `bay-tribune` only (not `world-data`), hits with `cycle` ≥ the fired Cycle dropped, plus the published-article index | Rule 3 on a published surface: the talks are the builder's conversations; fail closed |
| D3 | Tools composed from libs (`lib/supermemory`, `lib/personaProvider.storeHits_`, `lib/magsIdentity`); the article-index call moves to a small lib function the narrator uses. The bot is not edited or required | the bot cannot be required without starting it |
| D4 | Bounds: searches from a World_Config dial `pulseLookupSearches` (0 = off = today's one pass), read through `lib/sheets` as the run already reads the ledger; one row seeded at the builder's start value with the build; a missing or malformed key = off, logged loud (a look is never worth holding the Pulse). A 4-minute wall-clock budget for the look; look-round cap 2,000 tokens (she thinks before a tool call). Read 12-05: pipeline.122 has no dials file (`PULSE_FORMAT` is a constant) | dials on World_Config, never in code (builder 11-21) |
| D5 | Fail-soft: any error, timeout or empty look → the write runs with no findings block (today's call, logged `[lookups] none: <reason>`). The look never reaches the new hold-the-edition path; only the write call can | a look failure costs depth, never the edition |
| D6 | Record: `output/pulse_lookups_c<N>.json` — each search (tool, query, chars back, dropped-by-Rule-3 count), rounds, whether the cap ended it; the run log line `[lookups] n searches, r rounds, cap hit y/n`. The Pulse read can then show whether a look-up reached the page | the read needs it |
| D7 | Same model and route as the write (Sonnet 5.5; the credit move flips both together) | one switch |

## Tasks

| # | Task | Status |
|---|---|---|
| 1 | Plan; agy review (SHIP-WITH-FIXES, folded); builder's calls | done 12-05 |
| 2 | Built 12-05 (`8a27f89a3`): look phase, the two searches, the dial (World_Config row 329 = 6, seeded in place, read back), the record, `--pulse-out`. Stubbed checks 15/15 (scratchpad `lookstub.js`); real store reads, 10 queries, 0 leak terms, coverage before C118 only (`lookreal.js`). Suite at the test unlock 12-05: `cronSaturdayRun.test.js` 215 passed, 0 failed (9 new: dial, memory fence, coverage Cycle and Rule 3, loop, dial cap, two failure paths, the write's stop guard); `discordReflectionHeader`, `citizenArcSeed`, `orKey` green | done 12-05 |
| 3 | Proof 12-05 (spend unlock): `--step narrate --cycle 117 --pulse-out <scratch>`. Run 1: 3 memory searches, look round 2 cut at 2,000 tokens, write 3,444 of 3,600 → look rounds 4,000, write 5,000 when she found something. Run 2: 4 searches (memory ×3, coverage ×1), stopped on her own in 24 s, write 18,427 in / 3,560 out, 1,127 words. Both posted to the builder's Discord as TEST files | done 12-05 |
| 4 | Live from **C118, Sat 2026-12-05 16:00** (builder 12-05: "I want it to change before 4pm"); the run log's `[lookups]` and `[narrator]` lines are the read | done 12-08 (read below; builder: "Done, close it") |

## Acceptance

1. Dial 0: the narrator's request is byte-identical to today's.
2. Dial on: a C118 proof run records its searches, no hit with a Rule 3 term or a "Talk with Mike" title reaches the model, no past-coverage hit from C118 on.
3. Any look failure writes the Pulse anyway, logged.
4. The C118 Pulse (Sat 12-05) read by the builder: did what she looked up reach the page.

## Reviews reconciled

agy, `output/antigravity/2026-12-05-review-pulse-lookups-plan.md` (SHIP-WITH-FIXES), every claim read at the line:
- B1 held: `storeHits_` drops the metadata → the search reads `lib/supermemory` directly; conversations out by `metadata.type`, `source` and any "Talk with" title before counting; each chunk through `dropPaulson` then `scrubNightly` (adds AI, LLM, agent, real dates, Discord, Moltbook) before joining and clipping; `rule3Re` on the result drops a hit whole.
- F1 held: past coverage is the reporters' `toolCanonRecall` (cycle metadata or title, lore out, footers out, query terms required); the article index is not used.
- F2 held: searches and rounds both capped by the dial; each look call 90 s, no retries, inside the 4-minute budget; the write call 5 minutes.
- F3 held: the dial read is fail-soft (0, logged) and the seed wrote in place, not by append (DEPLOY trap 8).
- Corrections taken: the write is up to two calls since 12-04; `edition-ingest` docs do carry `cycle` (the pre-C87 imports do not).
- Not taken: agy's note on recollection vs fact — ruled by the builder ("They are her reflections and who she is").

## Open questions

- ~~What she finds in her own memory: fact or recollection?~~ **Ruled 12-05:** "They are her reflections and who she is." No rule on how she uses them; the findings block carries them as hers, with no instruction on how to write from them.
- ~~The dial's start value~~ **Ruled 12-05:** 6 searches (`pulseLookupSearches` seeded 6 with the build).

## Changelog

- 2026-12-05 (research-build, S809) — Plan written on the builder's "what are we waiting on": nothing blocks it; built to land with or without pipeline.100 Task 3. Four free reads (memory and Rule 3, past coverage's Cycle field, engine-sheet's seam, time). engine-sheet told through its review inbox.
- 2026-12-05 (research-build, S809) — Builder's two calls: her reflections "are her reflections and who she is" (no use-rule); dial starts at 6.
- 2026-12-05 (research-build, S809) — Builder: "I want it to change before 4pm". Built and live for C118 (dial 6 on World_Config). agy plan review folded.
- 2026-12-05 (research-build, S809) — Proof run twice on C117 (caps raised after run 1); suites green at the test unlock, 9 assertions added. Live C118 16:00.
- 2026-12-05 (research-build, S809) — Read for the builder: C117 re-written today (look-ups on, and a look-ups-off control) both led civic; the published C117 led with Aitken. Cause from the numbers, not the look-ups: full-text narration (pipeline.122, 11-30) — Tanya's Aitken piece is 1,594 chars (4% of what she reads in full, 8% under the old 2,400 cut), and the full civic pieces carry the contradictions the charge asks her to thread; she is never told the week's weight (the world read's scores do not reach her). Options put: hand her the nine in weight order, equal room per piece, or leave. Builder: "we'll see how tomorrows runs, hopefully the new grader does better" — no change before C118; read the C118 Pulse's lead against the world read's top piece.
- 2026-12-08 (research-build, S819) — C118 read (`logs/saturday-run.log.1.gz`, `output/pulse_lookups_c118.json`): `[lookups] 2 search(es), 2 round(s), stopped on her own (end_turn)` — memory "Fruitvale" (3,319 chars, 0 dropped), memory "Aitken Colon Athletics catcher" (3,642 chars, 1 dropped by the Rule 3 fence); cap not hit; narrator end_turn 18,165 in / 3,498 out (cap 5,000), 1,197 words. A look-up reached the page: the narration's "the door doesn't lock from his side" is Aitken's quote from her C117 Pulse, returned by the second search; no C118 piece carries it (edition grep: narration only). Lead = Fruitvale, Ines Sorensen's piece, the world read's top piece (3/3, reach 3). Acceptance 4 met; builder 12-08: "Done, close it". Row → done-pending-archive.
