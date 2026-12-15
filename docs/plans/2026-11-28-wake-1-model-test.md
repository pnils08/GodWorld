---
title: Wake 1 and Writer Model Test Plan
created: 2026-11-28
updated: 2026-11-28
type: plan
tags: [pipeline, newsroom, models, wakes, active]
sources:
  - output/cron-compare/*_c117_*_packet-v2_{angle,wake,state}.json, *.tooltrace.json (C113–C117 write runs; C117 morning plans)
  - logs/newsroom-fanout.log (11-24 to 11-28 "morning tools" and "writer tools ON" lines)
  - scripts/cron-desk-run.js:1700-1745 (seatMorningPlan — the morning tool loop, SEAT_MORNING_CALLS 6), :2316 angleModel route
  - scripts/cron-desk-writer.js:1041 (openRouterToolLoop; forceFirstTool at :1063 is test-only), :267 RATES
  - scripts/newsroom-wake-packages.json (per-seat models.angle / report / write)
  - scripts/testReporterDay.sh + scripts/guard/{nowrite,bootswap}.js (the scratch day under the write guard)
  - output/test-shell/20261128-010326-mason-ortega-day-today-1660888 and 20261128-012749-celeste-tran-day-today-1671504 (the two Haiku-planned test days)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.119"
  - "[[2026-11-26-city-feed]] — pipeline.118; the question this came out of (what the non-sports seats are handed)"
  - "[[2026-11-21-reporters-wake-as-themselves]] — the seat switches and the morning tool loop"
---

# Wake 1 and Writer Model Test Plan

**Builder's words (2026-11-28):** "Before we build 1 it does seem like cron media tend to use their tools and connect a Story of given the stories the beat covers for that cycle , as I read the 8 staged tonight it also seem like beats that have more depth of data get more journalism"; "haiku models follow the job the best , sonnet follows, writing more journalistic"; "And since grok won't use the tools changing them to the wake 1 as haiku  reduces cost and at least pulls in some depth and grok still gives us a different voice ?  We are due for a model test again at some point."; "Yes and I'll Read the last test you sent to give my feedback".

**Goal:** know, from the builder reading pieces, which model should plan (wake 1) and which should write (wake 3) each non-sports seat, and whether the Grok seats' wake 1 moves to Haiku.

**Rows:** pipeline.119 · **Owner:** research-build

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read the C117 week: tool use per seat and model (morning and writing wakes), beat-record size against lookups, price table | rb | done 2026-11-28 (Changelog) |
| 2 | Scratch days with Haiku on wake 1 and the seat's own writer, under the write guard, nothing published: Mason, Celeste | rb | done 2026-11-28 — pieces sent to the builder (Mason on Discord) |
| 3 | Noah's scratch day: his environment slice builder writes into the live folder, so the guard refuses it. Decide: make the builder honor the test folder, or skip him | rb | open — blocks Noah only |
| 4 | The builder's read of the Mason and Celeste test pieces against the live ones | builder | done 2026-11-28 (Changelog) |
| 5 | Design the model test from that read: which seats, which models at wake 1 and at writing, how many days each; the builder reads the pieces | rb | not started — waits on 4 |
| 6 | Wake 1 of the Grok seats to Haiku in `newsroom-wake-packages.json`: Mason, Celeste, Noah (Grok still writes them). Jax (freelance-firebrand) held: his Grok wake 1 is the builder's 11-24 ruling "grok 1 sonnet 2 and 3" | rb | done — Mason, Celeste, Noah 2026-11-28; Jax 2026-12-11 on the builder's word (wake 1 Haiku, wakes 2 and 3 stay Sonnet); packages test re-pinned, PASS. Read his first Haiku-planned morning Mon 2026-12-14 |

## Acceptance

1. The builder has read at least one Haiku-planned piece per Grok seat beside its live piece and ruled — proven by his words in the Changelog.
2. A seat's model route changes only on his word, and the first live Cycle after a change is read for who was asked and how many lookups ran.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| none yet | — | — | — |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The lookup tools, their allowance (six) and the request format are the same for every model; the model chooses whether to call | rb | cron-desk-writer.js:1041-1070; cron-desk-run.js:1735 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The morning ask's last line ("Return ONLY the JSON requested by packet.output") keeps Grok from looking things up | rb (candidate cause only) | a scratch run on Grok, same record, three arms of three: as is, line softened, first lookup required | cron-desk-run.js:1735 |
| P2 | Haiku on wake 1 gives deeper pieces than Grok on wake 1 | builder's read | the builder reading the test pieces; one sample each so far | the two test days |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | A soft flag in the cron feedback when a plan names a person or place that has coverage and made no lookup | rb | a measure, not a rule (builder 2026-11-10: a seat is a purpose and tools; "Don't force juice out of a nut") | held for builder |

## Open questions

- Does the builder want the required-first-lookup arm (P1) run at all? It is the arm his 11-10 ruling leans against — blocks nothing else.

## Changelog

- 2026-11-28 (research-build) — Created at the builder's yes. C117 read: tool use does not follow the beat record's size (Farrah 63k, 0 lookups; Carmen 7k, 6) and not the model alone; morning lookups Grok 0 of 7 plans, Luna and Sonnet dig, Haiku 1 of 3 today.
- 2026-11-28 (research-build) — Per write model C115–C117: Sonnet 42 pieces avg 853 words, Grok 12 / 439, Luna 5.6 12 / 572, Haiku 4 / 777. Grade 93–100% except Luna 5.6 70%; the grade checks opening, purpose, length, not depth. List price per M in/out: Haiku 0.10/0.50, Grok 1.25/2.50, Sonnet 2/10.
- 2026-11-28 (research-build) — Mason on Haiku wake 1 (Grok wrote): kitchen-workplace story, 4 interviewed, 706 words, vs live Oaks-fan story, 2 interviewed, 377. Haiku made 3 lookups in one scratch run, 0 on the test day. Not gated; scene details unchecked.
- 2026-11-28 (research-build) — Celeste on Haiku wake 1 (Grok wrote): UNDOCKED rooms, 2 lookups, 4 interviewed, 452 words, vs live Fruitvale rent story, 1 interviewed, 341. Not gated; claims in the piece unchecked. Noah's day refused by the guard (slice builder writes to the live folder).
- 2026-11-28 (research-build) — Builder read Mason's Haiku-planned piece: "the last Mason piece was better than the original". Celeste's piece sent on Discord; his read of it next. P2 holds on one sample for Mason.
- 2026-11-28 (research-build) — Builder read Celeste's piece: "the runs using haiku for wake 1 read better". Celeste's UNDOCKED angle sits in her seat file and overlaps Nia's beat; he called it clever. P2 holds on one sample each for Mason and Celeste. No route changed yet.
- 2026-11-28 (research-build) — Builder: "Switch all grok wake 1 to haiku, tell me which those are". Four seats had Grok on wake 1: Mason, Celeste, Noah, Jax. Switched the first three; routeFor reads Haiku, writers unchanged, packages test passes. Jax held (his 11-24 ruling). Live at their next runs.
- 2026-12-11 (research-build S851) — Jax's wake 1 switched Grok → Haiku on the builder's word; all four former Grok mornings are on Haiku. Task 4 marked done (his 11-28 reads). Left: read Jax's Mon 12-14 morning; Task 5 (a wider model test) on his word.
