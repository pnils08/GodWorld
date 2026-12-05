---
title: UNDOCKED Two-a-Night Fixes Plan
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [pipeline, undocked, active]
sources:
  - output/production_log_run_cycle_c118_gaps.md §G-EC-p125b–f (filed from pipeline.125's review)
  - output/engine-sheet/2026-12-04-p125-review/review.md (F4, F7, F11, F12, F23)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.129"
  - "[[2026-12-04-undocked-spends-its-budget]] — pipeline.125, which turned on two a night"
---

# UNDOCKED Two-a-Night Fixes Plan

**Builder's words (2026-12-05):** "Yes , we are going to pick them up next session" (on opening a row for the five faults pipeline.125's review left out).

**Goal:** the five show faults that grow with two pilots a night are fixed, the three that bite first before or soon after the first two-a-night flight (the night after the C119 fire, Sun 2026-12-06).

**Rows:** pipeline.129 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | G-EC-p125d — the nightly cast never falls back to the August draw on a tab read failure (`cron-undocked-run.js` `loadCast`) | es | not started |
| 2 | G-EC-p125e — a returning pilot is briefed fresh (the brief marker carries the pilot's facts; build plan N4) | es | not started |
| 3 | G-EC-p125c — `standings.json` ranks only aired nights, the engine's rule (`undockedStandings.js` ranked board) | es | not started |
| 4 | G-EC-p125b — a pilot's handoff saves before the runner cuts the night (`undockedEpisode.js` SIGINT → SIGKILL window) | es | not started |
| 5 | G-EC-p125f — a fire that lands mid-run does not orphan that run's nights (`cron-undocked-run.js` cycle read once) | es | not started |
| 6 | One agy review of the diffs; merge outside 20:15–21:45 and outside Nia's packet → gate window | es | not started |

## Acceptance

1. Each gap entry's failure is reproduced offline before its fix and gone after (named per task at build).
2. A two-a-night week runs with no August pilot, no stale brief, and one leader named by standings and the engine on every day.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|

## Changelog

- 2026-12-05 (engine-sheet) — Opened on the builder's word from pipeline.125's deferred faults (gap log G-EC-p125b–f); 1–3 first.
