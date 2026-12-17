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

## Plan (Task 0 map, 2026-12-17 — two Sonnet wiring passes, key lines re-read by es)

**Map facts the build stands on.**
- A motion is counted at fire K (`civicMotionStep_`, `phase05-citizens/civicInitiativeEngine.js:249-333`, routed at `:600-615`, never reaches `checkMayoralVeto_` `:3090` or the override loop `:926-1010`). Its mold first lands and is charged at fire K+1 Phase 2 (`planMotionEffect_`, `phase02-world-state/applyInitiativeImplementationEffects.js:1541`, draw `:522-533`), run counted from VoteCycle.
- Between them sits one office week: the hourly floor tick (`scripts/civicFloor.js`, called `cron-civic-run.js:5385-5394`) and hall K's gavel before fire K+1. The floor already makes seat calls, retries a failed call next tick, and writes tracker rows.
- The old veto / override are dice end to end (`:3168`, `:3208`, `:3258-3281`); only the 6-to-override number and the hook shapes carry over. A `vetoed` row with no OverrideVoteCycle trips `civicTrackerUnreadable_` (`:387-391`).
- Her gavel MayoralAction is asked (`cron-civic-run.js:2754`) and dropped (`applyTrackerUpdates.js:149-163`). She can file `propose` today on the old categories (`cron-civic-run.js:3521-3539`); the mold branch, pack menu, `motionProposalTest`, `councilSeats`, `planFloor` hood check are council-only (`:3526`, `buildCivicOfficeSlice.js:1232`, `:3688`, `civicFloor.js:24-27, 53-64`).
- Purse: nothing caps floor spending; the only limit is the balance (`treasuryDraw_`, row order). The floor's money line informs only (`civicFloor.js:204-209`).
- Approval: M16 motion terms (`updateCivicApprovalRatings.js:123-129, 192-240`) all seeded 0 = off, so a seat's approval does not follow the floor today either. Her only motion term is no-show (`:230`).
- Visit: every candidate event is known only after Phase5-CareVisits (`godWorldEngine2.js:787` / `:2529`): `S.sportsWeek` cls TITLE, `S.heritage.businessesOpened`, `S.crimeVictims`, `S.generationalEvents` (Birth/Death), `S.careVisits`, `S.hospitalEvents`. A motion pass is not on S. Bonds already ran at `:776` (a shared moment pushed later steps nothing). Template: `crimeVictimEngine.js` (own `ctx.rngFor`, cell line + `queueAppendIntent_` log row with PlaceId / WithPopId). Lines need a graded dial tag or are dropped (`generateCivicModeEvents.js:483-489`). In-care citizens take no line naming them (care rule).
- Her role is matched by Title containing "mayor" (`generateCivicModeEvents.js:576`) — the two deputy mayors draw her pool. Key on MAYOR-01 / POP-00034.

**Shape (es, from the code).**
1. *Sign or veto* rides the floor. After fire K the floor sees `passed` motion rows with no MayoralAction and calls her once (the ballot-call pattern): each passed motion with its mold line, its district's numbers, the treasury. Her answer per motion: SIGN / VETO + why → MayoralAction, MayoralActionCycle (typed write, not the note checks). A failed call retries next tick; an unanswered motion waits like an unheld ballot. Engine: a passed motion lands only once signed or overridden; its run counts from that cycle. A veto puts the motion back on the floor for override ballots (new `OverrideBallots` column, the nine seats); at the next fire YES ≥ `civicMotionOverrideVotes` (seed 6) → lands; else closed `vetoed` → `resolved`. Approval: her terms mirror the proposer's — a signed motion's landing strength moves her, a veto overridden is a drag — sized on World_Config beside M16's.
2. *Purse* is part of the same weekly call: she sets the floor's spend for the week from the balance shown. Stored on World_Config (`civicFloorPurse`, `civicFloorPurseCycle`), shown to the seats on their ballots. Engine: signed motions draw against the purse first-signed first; a motion past the purse waits signed and unfunded for the next week's purse (nothing lands weaker on a choice she made).
3. *Shows up where it happened* — a new engine pass right after Phase5-CareVisits, both entry points. Candidates from this Cycle's S fields (title week, a heritage opening, a violent crime victim, a birth, a death, a motion she signed — last read from the tracker). Chance per kind and a weekly cap on World_Config; its own `ctx.rngFor` stream. A visit writes her line and the met citizen's line (PlaceId, WithPopId) and steps or mints their bond directly (Bonds already ran). Lines are new ECL rows: agy drafts, es checks, the builder approves word for word. In-care citizens are not visited (care rule) unless he rules otherwise.
4. *City-wide proposal* — her `propose` may name a mold; the five council-only gates take MAYOR-01; her hoods are any on the map; cost is the mold's per hood named. The nine ballot it like any motion; ProposingOffice MAYOR-01 gives her the proposer approval terms already built.

Order: 1 → 2 → 4 → 3 (3 waits on his line approval).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 0 | Map the four seams at the line | es | done 2026-12-17 (§Plan) |
| 1 | Signs or vetoes: floor mayor call + typed write; engine landing gate + run start; override ballots + count; vetoed state legal; approval terms | es | not started |
| 2 | Holds the purse: purse in her call → World_Config; shown on ballots; engine draws signed motions against it | es | not started |
| 3 | Shows up where it happened: post-CareVisits pass, dials, two-citizen write, bond step; ECL lines approved | es | not started |
| 4 | Proposes for the whole city: five gates take MAYOR-01; per-hood cost | es | not started |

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

- 2026-12-17 — Task 0 map done (two Sonnet wiring passes, claims re-read at the line by es); §Plan shape and acceptance written.
- 2026-12-17 — Builder picked all four mayor shapes (§Shapes ruled). Tasks 0–4 opened. Also read: the council floor has never held a motion — 0 propose moves weeks 116–119; the first two (D9 Laurel park, D4 Dimond clinic) were filed 12-16 and go to ballot after the C121 fire.

- 2026-12-16 — Mapped (es). Weekly-act design rejected; "in the city's week" read held on "Who knows". Waits on his word.
