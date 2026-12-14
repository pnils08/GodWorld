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
- Cron `2-59/5 * * * *` with `DOTENV_CONFIG_QUIET=true` (off the :00 / :30 crons, agy F3) → `logs/undocked-recount.log`. Cost when current: one World_Config read, no model.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | `--if-behind` in `scripts/undockedStandings.js` (`boardBehind`, `runHolding` exported) | es | built; offline: helper cases (no / old / behind / current / string / ahead sidecar; no / live / dead / junk lock) and `--dry-run --if-behind` on live (pre-/3 sidecar → recount printed, no write). Suite: undockedStandings 14/14 with two recount cases (test unlock 12-05) |
| 2 | One agy review of the diff | es | done: SHIP-WITH-FIXES, F1 / F2a / F2b folded, F3a by the cron offset, F3b left (§Reviews reconciled) |
| 3 | Install the cron | es | done 12-05 17:33 (moved ahead of the 21:30 read: a live proof before Sunday, and in place if no session runs tonight). Backup `output/engine-sheet/crontab-backup-2026-12-05-p130.txt`. 17:37 recounted from the pre-/3 sidecar (35 rows, verify passed, sidecar /3 airedThrough 118, no temp left); 17:42 no write; `DOTENV_CONFIG_QUIET=true` on the line, 17:47 0 log lines |
| 4 | Live read: the Sun 2026-12-06 C119 fire — a recount line within 5 minutes of cycleCount 119, sidecar airedThrough 119, the C119 nights on the board; silent otherwise | es | not started |

## Acceptance

1. After the C119 fire (Sun 2026-12-06) the log shows one recount and the sidecar reads airedThrough 119 before the next wake — proven by `logs/undocked-recount.log` + the sidecar's computedAt vs the fire time.
2. Between fires the log stays empty (no write when current).

## Builder rulings

- 2026-12-05 — agy F3, the board's Sunday lag: "Recount after the fire" (pipeline.130); go: "go on the recounting".

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| `--if-behind` diff | agy | `output/antigravity/2026-12-05-review-p130-recount.md` (brief `docs/archive/for-claude-review/2026-12-05-es-brief-agy-p130-recount-diff.md`) | SHIP-WITH-FIXES, each read at the line. F1 (FATAL undated) folded. F2a (one fixed temp path) folded: per-pid. F2b (verify counts `POP-` rows, compute takes any POPID → a non-POP row fails verify every 5 min; live feed 0 of 105) folded: verify counts every non-empty POPID below the header (agy's form; a stale row still fails). F3a (20:30:00 pre-lock window; needs a >5 min hang) taken by the cron offset. F3b (PID reuse on a stale lock holds the watcher down) left: the runner's own `lockHeld` has the same hold, and the stand-down line prints every 5 min. Readers after a recount: all six clean (agy §6) |

## Changelog


- 2026-12-07 (engine-sheet) — Closed on the C119 read (`output/production_log_run_cycle_c119_gaps.md` §C119 reads): one recount at 21:52Z after the 21:46Z fire, sidecar airedThrough 119, the log silent since (Acceptance 1 and 2). Row done-pending-archive.
- 2026-12-05 (engine-sheet) — Cron live 17:33; first recount 17:37 on live, then silent. Left: the C119 fire read.
- 2026-12-05 (engine-sheet) — agy SHIP-WITH-FIXES reconciled: F1, F2a, F2b folded; cron offset to 2-59/5 (F3a); F3b left with reason. Suite 14/14 after the fold.
- 2026-12-05 (engine-sheet) — Opened on the builder's go; Task 1 built and checked offline; cron install after tonight's board read.
