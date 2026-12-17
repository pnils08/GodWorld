---
title: Puppet Strings Out Plan
created: 2026-12-16
updated: 2026-12-16
type: plan
tags: [engine, active]
sources:
  - 2026-12-16 (engine-sheet, S868): "get this ... nonsense out" — the strings the forced-narrative sweep found
  - output/engine-sheet/2026-12-16-forced-narrative/FINDINGS.md — the sweep
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.413"
---

# Puppet Strings Out Plan

**Goal:** take out every authored string that states a city or hood condition without the data behind it, or tells a voice what to think. Remove only; nothing replaced with new wording. Rolled personal events whose money moves stay. Engine values (trajectory score, drift numbers) stay; only the words built on them go.

**Rows:** engine.413 · **Owner:** engine-sheet (this row owns the cron/persona files listed in Task 3, inside research-build's usual lanes, for this removal only)

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Engine code strings out (worktree `e413`): chaosReaction_ hood-condition lines; decay-driven hood lines (NEIGHBORHOOD_COOLING / RISING text, HOOD_REACTIONS_ decay, texture "thinner"); "Outflow accelerating/pressure" marker words; "the city feels it through these neighborhoods" seed clause; CAREER_STAGNATION years text; DEBT_CRISIS name kept, no new words | es (Opus agent) | in progress |
| 2 | Live Event_Content_Ledger: set Active FALSE on the wealth-band money rows (econ.tight, economy.rehearsal) and the hood-condition rows (hood.<slug>, civic.<hood>, civicRole.everyday.down[.M], hood.trajectory) — list shown first, then written | es | not started |
| 3 | Cron / persona strings out (worktree `e413c`): civisJournal prompt lead line + pre-judged finding words; citizenDials Friction money label; cron-civic-run hood labels on fixed cuts; buildCivicOfficeSlice below-mean pulse; reporter voice-file / SEAT frame lines; mayor + seat "no housing problem" line | es (Opus agent) | in progress |
| 4 | Sandbox fire on the Task 1 candidate, then PROD before C121 | es | not started |

## Acceptance

1. 0 of the removed strings in code or active ECL rows (grep + live read).
2. Touched suites pass (run by literal name); one sandbox fire PASS with 0 new Engine_Errors.

## Changelog

- 2026-12-16 (engine-sheet, S868) — Opened on his word; Tasks 1 and 3 to Opus agents in worktrees.
