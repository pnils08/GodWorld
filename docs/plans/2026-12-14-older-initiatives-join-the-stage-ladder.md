---
title: Older Initiatives Join the Stage Ladder Plan
created: 2026-12-14
updated: 2026-12-14
type: plan
tags: [civic, active]
sources:
  - Sonnet read-only map 2026-12-14 (in-session; claims checked at the line below)
  - lib/initiativePhaseContract.js:343-409 (LEGACY_STAGE_CONVERSION, legacyStageConversion), :782-855 (stallClock, reviveDecision)
  - phase05-citizens/civicInitiativeEngine.js:96-104 (initiativeVoted_), :4453-4486 (civicStageStep_), :4994-5016 (applyCivicRevival_)
  - output/engine-sheet/2026-09-22-convertInitiativeStages.js (the 2026-09-22 conversion runner)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — civic.56"
  - "[[2026-11-10-role-citizens-wake-as-themselves]] — pipeline.110, where D5's wake found INIT-007 stuck"
---

# Older Initiatives Join the Stage Ladder Plan

**Builder's words (2026-12-14):** on the finding that the two older initiatives can never come unstuck — "Open a job". On INIT-007 (announced, never voted): "Count it as passed and signed" (option text: record it as approved when it was announced and start it running now, with no vote). On INIT-003 (council authorized C86, no signature on record): "Record the signing at C86" (option text: as was done for the other two; it starts as funded; the next work a seat logs stands it up; being transit, it can then deliver once Fruitvale's ridership moves).

**Goal:** INIT-003 and INIT-007 carry a Stage, a signing on record and the engine's own stall / revive / step clock, so work a seat logs moves them.

**Rows:** civic.56 · **Owner:** engine-sheet

## Facts (checked at the line)

- Every stage operation (step, deliver, stall, revive) needs a Stage and `initiativeVoted_` = Status passed + MayoralAction signed (`civicInitiativeEngine.js:98-104`). Both rows: Stage blank, MayoralAction `none` → nothing moves them; a work move only stamps LastWorkCycle / LastWorkSeat.
- They were left unstaged on purpose in the 2026-09-22 conversion (`lib/initiativePhaseContract.js:343-367`): INIT-003 after its C111 canon repair, INIT-007 as "announced, never voted". INIT-006 (Baylight) stays unstaged — out of scope (its construction handler yields to a staged row).
- Their `stalled` phase came from the Mayor's gavel statements (C116, C118), applied by `scripts/applyTrackerUpdates.js` — world output, kept.
- A staged row in phase `stalled` revives only through `reviveDecision` (lib :830-850): it needs a stall Cycle (`StageHold.st`) and work at or after it. With no stall Cycle it would stay stuck.
- INIT-007: announced C73 (Notes: "Announced C73 Baylight supplemental"; Consequences: "Not a standalone council vote"). INIT-003: VoteCycle 86.
- The board says "stalled — one work move revives it" for a blank-Stage stalled row (`scripts/buildCivicOfficeSlice.js:823`) — false for these rows today.

## Design

The 2026-09-22 conversion path, extended — no engine change:
- `LEGACY_STAGE_CONVERSION`: INIT-003 → `{ stage: 'Funded', signAtConversion: true }` (signed at its VoteCycle 86); INIT-007 → `{ stage: 'Funded', signAtConversion: true, signCycle: 73 }` (no VoteCycle; signed at the announcement, his ruling).
- `legacyStageConversion`: `signCycle` used when VoteCycle is blank; a row whose phase is `stalled` gets `StageHold` with `st` = the conversion Cycle (stalled as it stands), so the engine's revival rule applies; the MilestoneNotes line says each step, as the first conversion did.
- What follows in the world, by the engine's own rules: the first week a seat logs work on it after the conversion, it revives (phase back to the Funded default, `vote-ready`, unless PriorPhase is set); the next week's work stands it up (Funded → Standing); from then on the untended clock (12 Cycles) runs. INIT-003 (transit) can deliver on Fruitvale ridership; INIT-007 (workforce) stays Standing (no Delivering gate for workforce).
- Board text (`buildCivicOfficeSlice.js:823`): a blank-Stage stalled row reads `stalled` — the false "one work move revives it" dropped (only INIT-006 remains blank, and it is not stalled).

## Audit (weakest points, attacked)

1. **One week or two.** Revival (`applyCivicRevival_`) and the Funded → Standing step (`civicStageStep_`) both read the week's work; whether one work move does both in one fire, or revives one week and stands up the next, is the engine's order — the bench reports it, the plan does not assume it.
2. **Money.** Standing + signed starts the row's spending: its own budget first (INIT-003 $230M remaining, INIT-007 $12.5M), the city only after it is spent — as INIT-001 / 002 / 005 / 010 today. The bench reads the first week's draw and the treasury line.
3. **The revived phase.** With PriorPhase blank a revived Funded row takes the engine's default `vote-ready` — the engine's word, not a new one; reported, not changed.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | lib: the two table entries, `signCycle`, the stall Cycle for a stalled row; suite (the existing conversion tests + both rows) | es | done `3269028ab` |
| 2 | Board text: blank-Stage stalled reads `stalled` | es | done `3269028ab` |
| 3 | agy diff review | es | done — HOLD #1 (the treasury would charge both as newly voted) confirmed on the bench and fixed; #2 note (C121 work alone stands it up at C122) recorded; #3 no change |
| 4 | Bench | es | done — three runs (DEPLOY §Current 2026-12-14): revive C121, stand up C122; the charge found and fixed (PREFUNDED $0, `7ae610db8`) |
| 5 | Live | es | done — PROD stage 156 @291 (treasury fix) 22:36, then both rows converted on live, read back; read C121 / C122 |

## Acceptance

1. Both rows on live: Stage Funded, MayoralAction signed (C86 / C73), StageHold st = the conversion Cycle, one MilestoneNotes line per step — readback.
2. On the bench: a work move revives the row the week it lands and stands it up the week after; no other row changes.
3. No row is ever restaged (idempotent rerun writes nothing).

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Legacy-row map | Sonnet subagent | in-session 2026-12-14 | read-only; claims on the voted gate, the conversion table, the board text and revival checked at the line |

## Open questions

- None — PriorPhase is left blank, so a revived row takes the engine's Funded default (`vote-ready`).

## Changelog

- 2026-12-14 (engine-sheet, 22:3x) — Bench: revive C121, stand up C122; agy HOLD #1 confirmed (the conversion made the treasury charge $242.5M at C121) and fixed in the engine (a bill signed before the C110 opening is PREFUNDED $0). PROD stage 156 @291, then both rows converted on live, read back. Read C121 / C122.

- 2026-12-14 (engine-sheet) — Created on his rulings (INIT-007 passed and signed at its C73 announcement; INIT-003 signed at C86). Design: extend the 2026-09-22 conversion; keep the gavel's `stalled`, enter it on the engine's revive path.
