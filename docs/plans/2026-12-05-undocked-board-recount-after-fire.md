---
title: UNDOCKED Board Recount After the Fire Plan
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [pipeline, undocked, active]
sources:
  - output/antigravity/2026-12-05-review-p129-tasks1-3.md (F3)
  - scripts/undockedStandings.js (the board, its sidecar airedThrough)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.130"
  - "[[2026-12-05-undocked-two-a-night-fixes]] — pipeline.129, the aired-only board this keeps current"
---

# UNDOCKED Board Recount After the Fire Plan

**Builder's words (2026-12-05):** "Recount after the fire" (on agy F3); "go on the recounting".

**Goal:** once a fire moves cycleCount, the board (Undocked_Standings tab + `output/spacemolt-show/standings.json`) is recounted within 5 minutes, so the Sunday wakes and Nia read the fired week as aired, not as "week so far" until the 20:30 run.

**Rows:** pipeline.130 · **Owner:** engine-sheet

## Design (engineering call)

- The lag: the board's cut is World_Config cycleCount (pipeline.129 Task 3); only the 20:30 runner recounts. A fire Sunday morning leaves the 07:30 / 12:30 wakes (`citizen-wake.js` → `undockedShowRecord`) and Nia's slice reading the pre-fire cut.
- The fire is an Apps Script run on the sheet; nothing local hears it. So a watcher, not a hook in `/run-cycle` (a session step is skipped when no session runs it).
- `undockedStandings.js --if-behind`: read World_Config; if the sidecar's `airedThrough` equals cycleCount, exit with no line and no write. Otherwise (fired; no sidecar; a pre-/3 sidecar) recount — the same full recompute the runner runs. Stands down while the nightly run's `.orchestrator.lock` names a live pid (that run pushes rows, then recounts at its end).
- Cron `*/5 * * * *` → `logs/undocked-recount.log`. Cost when current: one World_Config read, no model.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | `--if-behind` in `scripts/undockedStandings.js` (`boardBehind`, `runHolding` exported) | es | built; offline: helper cases (no / old / behind / current / string / ahead sidecar; no / live / dead / junk lock) and `--dry-run --if-behind` on live (pre-/3 sidecar → recount printed, no write). Suite: undockedStandings 14/14 with two recount cases (test unlock 12-05) |
| 2 | One agy review of the diff | es | not started |
| 3 | Install the cron after tonight's 21:30 board read (the 20:30 run writes the first /3 sidecar; installing earlier would recount ahead of that read) | es | not started |
| 4 | Live read: the Sun 2026-12-06 C119 fire — a recount line within 5 minutes of cycleCount 119, sidecar airedThrough 119, the C119 nights on the board; silent otherwise | es | not started |

## Acceptance

1. After the C119 fire (Sun 2026-12-06) the log shows one recount and the sidecar reads airedThrough 119 before the next wake — proven by `logs/undocked-recount.log` + the sidecar's computedAt vs the fire time.
2. Between fires the log stays empty (no write when current).

## Builder rulings

- 2026-12-05 — agy F3, the board's Sunday lag: "Recount after the fire" (pipeline.130); go: "go on the recounting".

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|

## Changelog

- 2026-12-05 (engine-sheet) — Opened on the builder's go; Task 1 built and checked offline; cron install after tonight's board read.
