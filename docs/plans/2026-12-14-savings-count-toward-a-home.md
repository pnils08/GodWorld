---
title: Savings Count Toward a Home Plan
created: 2026-12-14
updated: 2026-12-14
type: plan
tags: [engine, households, homes, active]
sources:
  - phase05-citizens/generationalWealthEngine.js trackHomeOwnership_ (:2480), homeCarries_ (:2065), homeDieOwned_ (:2703)
  - output/production_log_run_cycle_c120_gaps.md G-EC47
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.408"
  - "[[2026-12-13-married-citizens-share-one-household]] — engine.406, the Ramone households this follows"
---

# Savings Count Toward a Home Plan

**Builder's words (2026-12-14):** ruled in the session's question — savings count toward buying a home, still the weekly chance. Earlier ruling on record (2026-09-03, engine.158): net worth says where you can live; income says how you live there.

**Goal:** a renting household whose members' savings cover the whole price of a home in its hood passes the carry test, then takes the same weekly roll as anyone.

**Rows:** engine.408 · **Owner:** engine-sheet

## What runs today (read 2026-12-13/14)

- `trackHomeOwnership_` gates a renting household: savings ≥ 0.35 × price → the hood's wealth floor → `homeCarries_` (mortgage + tax ≤ 30% of HouseholdIncome) → the home die → a 1%-a-week roll (× tier, posture, die).
- The carry reads income only. The A's owners (Ramones, HH-0120-F008 / F009 from C121: 112,027 / 84,500 a year; savings 10.2M / 34.0B) fail it against a Lake Merritt price of 1,226,016 (carry needs ~269,700).
- The owned side already reads savings: `homeDieOwned_` treats savings ≥ 0.8 × price as not at risk.
- Live 2026-12-13: 187 of 586 renting households have members' savings ≥ their hood's price.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | `trackHomeOwnership_`: income fails the carry → savings ≥ price carries it (after the 20% down, 0.8 of the price is left — the owned side's line); counted `savingsCarried`; roll unchanged. Tests: homeSale +3, the gate-order assert | es | done `0599826a2` + `5b1ecfa16` |
| 2 | agy diff review | es | done — PASS, fold `c661b10e4` |
| 3 | Bench SANDBOX 1004, live C120 synced, a = PROD, b = candidate, C121: savings-carried count logged; every purchase only in b is a savings-carried household; 0 new Engine_Errors; then PROD | es | done — PASS, LIVE PROD stage 150 @285 |

## Acceptance

1. A household that fails the income carry and holds savings ≥ price reaches the weekly roll — test and bench log count.
2. No household buys without the roll — test; bench purchases in b beyond a are each savings-carried.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Owner pay + home read | Sonnet subagent | in-session 2026-12-13 (not filed) | read-only — the carry gate and the owned-side line checked in code |
| Diff review | agy | [[../../output/antigravity/2026-12-14-review-e408-savings-carry]] | PASS — FIX #1 #2 folded, NOTE #3 expected, #4 tests added |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The carry test reads income only; savings never enter it | es (code) | `generationalWealthEngine.js:2065,2563` |
| A2 | #1: savings equal to the price close a fraction under 0.8 × price after the rounded down → at risk next Cycle; the gate reads what is left after the down (less a dollar a member) | agy · es (verified) | agy #1 |
| A3 | #2: the savings count logs on weeks with no purchase, worded as reaching the roll | agy · es | agy #2 |
| A4 | #3: more households reach the roll, so later draws on the Cycle's stream shift — expected, as engine.158 / 286 | agy · es | agy #3 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | The owner trade-up (`planOwnerMove_`) shares `homeCarries_` | subagent read | savings would not count there | held — not in the ruling (buying a home) |

## Open questions

- None.

## Changelog

- 2026-12-14 (engine-sheet, S861) — **LIVE: PROD stage 150 @285** (01:52). Bench C121 PASS: 108 households reached the roll on savings, purchases 3 → 4, each b-only buyer held savings ≥ its price; the Ramones reached the roll, no purchase. Read C121 Sun 2026-12-20: the count and the buyers on live.
- 2026-12-14 (engine-sheet, S861) — agy PASS with two fixes folded (`c661b10e4`): the rounded-down margin and the log line. homeSale 53/53. Bench booked 01:10 on stage 149.
- 2026-12-14 (engine-sheet, S861) — Created; Task 1 built on `e408-savings-carry`.
