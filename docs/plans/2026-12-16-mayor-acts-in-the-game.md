---
title: The Mayor Acts in the Game Plan
created: 2026-12-16
updated: 2026-12-17
type: plan
tags: [civic, draft]
sources:
  - scripts/cron-civic-run.js, scripts/applyTrackerUpdates.js, phase05-citizens/civicInitiativeEngine.js (read 2026-12-16)
  - live Initiative_Tracker + Civic_Office_Ledger (read-only, 2026-12-16)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — civic.55"
---

# The Mayor Acts in the Game Plan

**Builder's words (2026-12-16):** on a weekly act for the team and city (rally / parade / neighborhood event on the motion molds): "Sounds retarded"; "You idea is a mayor throws As parties ?". On the gap read as "the mayor is not in the city's week" (she goes where the week's real events happened): "Who knows".

**Builder's words (2026-12-17):** "council and mayor still hve no purpose, no game"; "so what does a mayor do then? im open to anything". Shown four shapes in one pick-list, he picked all four: **Signs or vetoes**, **Holds the purse**, **Shows up where it happened**, **Proposes for the whole city** (option texts as shown to him: §Shapes ruled).

**Goal:** the mayor (MAYOR-01, POP-00034) plays the council game: she signs or vetoes what the floor passes, sets what the floor may spend, goes where the week's real events happened, and puts her own city-wide motions on the floor.

**Rows:** civic.55 · **Owner:** engine-sheet

## What runs today (read 2026-12-16, checked at the line)

- Runs: Sunday open + gavel (`cron-civic-run.js` chain stages, `:2314`, `:2727`); weekday datawake (~1 a week, `:4447`); Thursday work wake (`cron-work-wake.js:334-336`). Not on the seat template (`seatWake.js:26`).
- Sign / veto: an engine dice roll over faction, approval, budget, margin (`civicInitiativeEngine.js:3090` `checkMayoralVeto_`); motions carry no veto (`:929`).
- Phase stamps: refused on Funded / Standing / Delivering rows (civic.38 ruling 6) and on Proposed rows outside the vote write (civic.51) — `applyTrackerUpdates.js:205-218`. Both fences followed damage (a gavel's story `stalled` reached hood effects and approval).
- `MayoralAction`: asked of her in the gavel prompt, copied by `assembleDecisions.js:348`, never in `WRITEBACK_FIELDS` (`applyTrackerUpdates.js:149-163`) — dropped.
- `ExecutiveActions` (Civic_Office_Ledger): created "future use" (`setupCivicLedgerColumns.js:11`), no writer, no reader; live cell `[]`.
- Treasury: shown to no seat and not her.
- Her life lines: fixed pools (`generateCivicModeEvents.js:122-160`, `generateGameModeMicroEvents.js:246`), tied to no event of the week.
- Engine reads of her: Approval only (live 47) — `applyBusinessDynamics.js:834` success-pressure gate; challenger under 40, seat lost under 30 (`updateCivicApprovalRatings.js`).
- Every reader of her voice files is a Node newsroom / civic script; no engine reader. No path to a citizen, the A's or the Oaks (sports wiring card 2026-12-16: none found).
- Defect seen: her Sunday packet's "what you said last cycle" keys `mayor`, her files are `mayor_open_c<N>` / `mayor_gavel_c<N>` (`cron-civic-run.js:571, 821`) — 0 hits C116–C119. Gap-log item, not fixed here.

## Shapes ruled (2026-12-17, the option texts he picked from)

1. **Signs or vetoes** — every motion the council passes goes to her; she decides herself, on her own week, sign or veto; no dice. A veto needs 6 council votes to override. Her approval moves with how the districts she signed actually do; under 40 a challenger comes for her seat.
2. **Holds the purse** — each week she sets how much of the city's money the floor can spend; proposals compete for it. She sees the treasury.
3. **Shows up where it happened** — when something real happens in the week (a title, an opening, a crime, a hospital stay) she can go; the visit is an event in her life and the lives of those she meets; fires only if the event did. (Was N1, held on "Who knows" 12-16.)
4. **Proposes for the whole city** — her own city-wide proposal on the council floor, same mold list, the nine vote on it like any other.

A1 still stands: no weekly rally / parade / team act; (3) fires off an event that happened, never on a schedule.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 0 | Map the four seams at the line (floor, motion count, old veto / override code, approval, treasury, her wakes, life-event writers) — wiring cards | es | not started |
| 1 | Signs or vetoes | es | not started |
| 2 | Holds the purse | es | not started |
| 3 | Shows up where it happened | es | not started |
| 4 | Proposes for the whole city | es | not started |

## Acceptance

Set per task after Task 0's map; each task: sandbox proof on the real entry points, live-synced.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| mayor run map | es (Sonnet agent) | this file §What runs today | read-only, claims checked at the line |
| motion landing card | es (engine-wiring) | this file | read-only |
| sports feed card | es (engine-wiring) | this file | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | A weekly mayor act for the team / city riding the motion molds (rally, parade, hood event) is rejected; not re-proposed in another wrapper | builder 2026-12-16 | §Builder's words |

### Needs proof

None.

### New concepts

| # | Item | Status |
|---|---|---|
| N1 | She goes where the week's real events happened (openings, crime, hospital, title); the visit is an event in her life and in the lives of those she meets | ruled yes 2026-12-17 → Task 3 |

## Changelog

- 2026-12-17 — Builder picked all four mayor shapes (§Shapes ruled). Tasks 0–4 opened. Also read: the council floor has never held a motion — 0 propose moves weeks 116–119; the first two (D9 Laurel park, D4 Dimond clinic) were filed 12-16 and go to ballot after the C121 fire.

- 2026-12-16 — Mapped (es). Weekly-act design rejected; "in the city's week" read held on "Who knows". Waits on his word.
