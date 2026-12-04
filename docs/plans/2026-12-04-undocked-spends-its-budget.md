---
title: UNDOCKED Spends Its Budget Plan
created: 2026-12-04
updated: 2026-12-04
type: plan
tags: [pipeline, undocked, active]
sources:
  - docs/plans/2026-11-18-undocked-tells-its-nights-in-points.md (pipeline.113 — the owed read of 13 flights, 2026-12-04)
  - output/spacemolt-show/episodes/*.json (per-flight sidecars, estCostUsd)
  - docs/plans/2026-12-03-model-map.md (price list 2026-12-02)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.125"
  - "[[2026-11-18-undocked-tells-its-nights-in-points]] — pipeline.113, closed 2026-12-04; the read this rests on"
---

# UNDOCKED Spends Its Budget Plan

**Builder's words (2026-12-04):** "I think the show can run 7-8!dollars as its purpose is become the sims most revered reality show"

**Goal:** the show spends its $7–8 a month (about 25 cents a night) where it makes the nights worth watching. Today it spends about $0.70 a month (13 flights since 2026-11-22, 2.3 cents a night on average by the sidecars' own estimate; Nia's writing a few cents).

**Rows:** pipeline.125 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: what a night spends and where (pilot model, tokens in/out, thinking, night length, pilots a night, Nia's model), real prices for each option off the live price list | es | not started — after C119 (Sun 2026-12-06) |
| 2 | Options put to the builder, each with its price a night and what a night would look like | builder | waits on 1 |
| 3 | Carried from pipeline.113's open calls: which number the board ranks by; a longer night or more nights in the chair; points in a pilot's life lines and the bets | builder | board and night shape ruled 2026-12-04 (below); life lines and bets wait on the deep review |
| 1a | Deep review (builder 2026-12-04): the show end to end — draw, flight, board, sidecars, Nia, and where a night lands in the sim (life lines, bets, dials, usage) — so the sim knows how to absorb it. Opus agent's read, then one agy review | es | in progress |
| 4 | Build his pick; one agy review; read the first nights against the budget | es | waits on 2 |

## Builder rulings (2026-12-04, verbatim)

- Board: "We can move to game points but this needs a deeper review to get this game show locked down so the sim knows how to absorb it"
- The spend: "A mix of longer nights , more pilots a night and the lottery being open to new and repeat guests ."

## Acceptance

1. A week of nights runs inside $7–8 a month, read off the sidecars and the provider's bill.
2. The change he picked is visible in the episodes (named at build).

## Changelog

- 2026-12-04 (engine-sheet) — Builder ruled the board (game points, after a deep review) and the spend (longer nights, more pilots a night, the draw open to new and repeat guests). Task 1a, the deep review, out to an Opus agent; Task 1 folds into it. Started before C119 on his answers.
- 2026-12-04 (engine-sheet) — Opened on the builder's budget ruling; pipeline.113 closed (its owed read done). Plan after C119.
