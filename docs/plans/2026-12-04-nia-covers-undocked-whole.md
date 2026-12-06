---
title: Nia Covers UNDOCKED Whole Plan
created: 2026-12-04
updated: 2026-12-04
type: plan
tags: [pipeline, undocked, media, nia-rook, draft]
sources:
  - docs/for-claude-review/2026-12-04-grok-undocked-desk-scene.md (C118: the route handed, the log withheld, the quote from the other night)
  - output/engine-sheet/2026-12-04-p125-review/review.md (§1 rows 17–18 Nia daily and weekly; F8)
  - scripts/buildNiaSlice.js:206-240 (laneEntryFor), scripts/undockedShowRecord.js:169-176 (nightFact: no captain's log)
  - .claude/agents/nia-rook/SEAT.md, docs/media/NIA_ROOK_UNDOCKED_BAG.md
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.127"
  - "[[2026-12-04-undocked-spends-its-budget]] — pipeline.125; the copy fixes and Nia's points history ride there"
---

# Nia Covers UNDOCKED Whole Plan

**Builder's words (2026-12-04):** asked "do we need to look at nia and how she is told to cover undocked?"; picked "New job, after tomorrow" and, on the pilot's log, "Give her the log as record" — she reads the night as the pilot logged it and can paint the scene; the pilot's words are quoted only from an interview.

**Goal:** Nia's UNDOCKED pieces tell the night that happened — the scene from the pilot's own log as record — and the show's nights reach the paper when more of them fly (two a night, pipeline.125).

**Rows:** pipeline.127 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read Sat 2026-12-05 08:15–10:15: the weekly digest runs whole (F8, the C117 crash fix) | es | done 12-05: angle 08:15 (11 tool calls, $0.0017), report 09:15 (quotes 3/3: Henderson, Miller, Han), write 10:15 staged (gpt-6-luna, Rhea pass, grade 2/3 — "a narrative profile of three pilots rather than a standings-forward leaderboard digest"); no crash (`logs/undocked-weekly.log`) |
| 2 | The night as record: the pilot's log reaches Nia's night fact as record, not quote (`undockedShowRecord.js` `nightFact` :171-176; `buildNiaSlice.js` `laneEntryFor`); the gate (Rhea) holds a log line as record, a quote only from the interview | es | not started — ruled 2026-12-04 |
| 3 | Read grok's C118 scene research against the code; what else in her pack points her at the wrong night | es | not started |
| 4 | Volume: 14 nights a week against 5 daily pieces + the digest — what reaches the paper (his call once the read is in) | builder | open |
| 5 | Build; one agy review; read her first pieces | es | waits on 2–4 |

## Acceptance

1. A Nia daily piece names what the pilot did on the night it covers, drawn from that night's log, and quotes the pilot only from the interview — read on her first piece after Task 2.
2. The Saturday digest runs whole (Task 1).

## Changelog

- 2026-12-05 (engine-sheet, S815) — Task 1 read: the digest ran whole, staged; Acceptance 2 met. Tasks 2–3 next; Task 4 (volume) is the builder's once two-a-night flies.
- 2026-12-04 (engine-sheet) — Opened on the builder's word: Nia's coverage its own job after Sat 12-05's digest; the pilot's log goes to her as record. pipeline.125 keeps the copy fixes and pulls F10 (her history has no points — Rhea's check is points-blind too).
