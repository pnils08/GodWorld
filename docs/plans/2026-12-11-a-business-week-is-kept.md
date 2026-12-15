---
title: A Business's Week Is Kept Plan
created: 2026-12-11
updated: 2026-12-11
type: plan
tags: [engine, economy, draft]
sources:
  - output/research-build/2026-12-05-grok-scene/fix-map.md §4 (bucket c), group-a-work.md §Food ("Store the week's cause / the spot card")
  - phase05-citizens/applyBusinessDynamics.js (bizDriftOne_ :430-545; caller :780-941)
  - engine-wiring card for bizDriftOne_, 2026-12-11 (in-session; every pointer below opened at the line)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.375"
  - "[[2026-12-09-business-tax-leaves-the-firm]] — engine.386 (the tax part this row reads)"
---

# A Business's Week Is Kept Plan

**Rulings on file:** the row (filed 2026-12-05 from the grok scene map, bucket c "builder's") — "why it grew or shrank and its spot card, computed in applyBusinessDynamics and dropped". Claimed for this terminal 2026-12-11. Nothing in this plan is approved; the calls below go to Mike one at a time.

**Goal:** each business row carries, after every Cycle, what moved it that week — in the engine's own parts — so the business, its owner and the desks can read why it grew or shrank instead of only the number.

**Rows:** engine.375 · **Owner:** research-build

## Ground truth (2026-12-11, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | `bizDriftOne_` is pure (no S, no ctx, no write) and returns growth, revenue, drift, streak, win, disrupted, cls, ship and `parts` {ev, vit, pressure, shock, noise, ship, sports, settle, tax} | applyBusinessDynamics.js:543-544 |
| G2 | `ev` (the week's events) is one sum of five causes: chaos at the business and in the hood (:442-443), an initiative advancing or failing (:452-453), the paper's coverage vs its own recent weeks (:459-461), the game week at the bars (:466-467, also returned as `parts.sports`), the weather (:472-473); clamped ±bizEventCap (:475). Chaos, initiative, coverage and weather are not returned separately | :437-475 |
| G3 | Written to the sheet: Annual_Revenue and Growth_Rate only, one range intent at Phase 5 executed at Phase 10 | :913-916 |
| G4 | Carried to next Cycle: [streak, win, 0, ship] in S.businessDynamicsState → PREV_CYCLE_STATE (finalizeCycleState.js:222) | :863, :932 |
| G5 | Discarded: parts.ev, vit, pressure, shock, noise, settle, drift. They reach only a Logger line, and only for staffs ≥ bizSettleMinStaff | :783-791 |
| G6 | The "spot card": food and retail rows push {id, name, cls, sector, streak, prevStreak, shed, lift (a food row in a winning game week), chaos (the week's chaos-car outcomes at it)} into S.hoodSpots; read the same Cycle by generateCitizensEvents.js:1960-1987 and buildEveningFood.js:280-293; never persisted | :864-871, :941 |
| G7 | Live Business_Ledger: 9 columns (BIZ_ID … Key_Personnel), 292 rows | live read 2026-12-11 |
| G8 | Precedent for a "why" column: Transit_Metrics col I `Factors`, self-armed append-only by `ensureTransitMetricsSchema_` | utilities/ensureTransitMetrics.js:227-250; SHEETS_MANIFEST.md:32 |
| G9 | Business_Archive copies a closing row under fixed headers (BIZ_ARCHIVE_HEADERS, 9 ledger columns + archive fields) | :206, :852 |
| G10 | Business_Ledger readers in Node: 15+ slice and wake scripts read the dump by column name (beatSliceKit :244/:268, buildEconomySlice :69-71, buildFoodSlice :59-79, cron-work-wake :170-173, workerWake :506-542, civisJournal :160-168 …); whether any reads by position is not yet checked (pre-mortem 1) | wiring card §4 |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Return the five event causes.** `bizDriftOne_` keeps chaos, initiative, coverage and weather as their own `parts` entries beside the existing `sports` (no change to any number: the sum and the clamp are as today). Suite: applyBusinessDynamics.test.js — every existing case byte-equal on growth / revenue / streak; the new parts sum to the pre-clamp `ev`. | rb | built 2026-12-11 on branch `e375` (/root/gw-e375): parts.chaos / initiative / coverage / weather; a 1,296-case grid against main's own function returns every number unchanged; the five causes, clamped, equal parts.ev; suite 143/0. Not benched (nothing reads the parts yet) |
| 2 | **Write the week to the row.** A new Business_Ledger column (name and wording: call 1 below), self-armed append-only like Transit's `Factors` (G8), written in the same Phase-5 range intent as revenue and growth: the week's moving parts in plain words, largest first, zeros left out; for a food or retail row the spot card's facts (streak, shed, game-week lift, the chaos at it). Overwritten each Cycle; last week's stays in the weekly dump's `prev/`. Business_Archive's headers take the column so a closing row keeps its last week (G9). | rb | **approved 2026-12-11** as benched (cells shown from the C120 draft bench). Built on `e375` (`94bbce781`): `bizWeekFactors_`, header armed by the first range write, archive copy armed on first closure (unit-proven; no closure on the bench). LIVE stage 124 @259 (2026-12-11 21:17) after the a3/b3 rerun |
| 3 | **Bench.** C120 fire PROD vs candidate on live-synced state: Annual_Revenue and Growth_Rate equal row for row (the change moves no number); the new column filled on every row; a closing row archived with it; 0 new Engine_Errors. Then PROD. | rb | done 2026-12-11 — draft run (19:13) and final a3/b3 (20:58), both PASS; `output/research-build/2026-12-11-e375-bench/RESULTS.md` |
| 4a | **Business desk.** Jordan's economy record (scripts/buildEconomySlice.js, read from the weekly dump — dumpBeatTabs.js:207 takes every column by header, so `Factors` arrives with the first dump after it is written) carries each business's week line where it prints the business. Shown before it lands. | rb | **merged to main 2026-12-11 ~21:20** (built by a Sonnet subagent, checked; label 'the week:'); first real lines Mon 2026-12-14 from Sunday's dump. On tax day the line also says the revenue is after the business tax — the tax shows twice (shown, approved) |
| 4b | **The owner's wake.** The owner line (lib/wakePerception.js `ownsSentence`, Cut 7) adds each owned business's week line. Same file as engine.394 Task 2 — after it lands. Shown before it lands. | rb | **done 12-12 17:35** — landed on main by fast-forward (`bdc4cfc49`), approved as shown 12-11; wake suite 298 / 1 (the one case fails on main too) |
| 4c | **Food desk.** Mason's record (scripts/buildFoodSlice.js) carries the food and drink places' week lines, spot card included. Shown before it lands. | rb | **merged to main 2026-12-11 ~21:20** (Sonnet subagent, checked; FOOD-SLICE-7); first real lines from Sunday's dump |

## Calls for Mike (one at a time, each with a real example from the bench)

1. ~~The cell~~ — approved 2026-12-11 as shown (Romano's, Nino's, KONO Hardware, Estuary Power & Gas from the C120 draft bench).
2. ~~Who reads it~~ — the business desk, the owner's wake, the food desk (2026-12-11); each reader is shown before it lands.

## Acceptance

1. After a Cycle every Business_Ledger row carries that week's moving parts; revenue and growth are unchanged by the build — proven on the bench (Task 3), then the first live fire.
2. A business that closes keeps its last week on Business_Archive.

## Pre-mortem

1. **"Adding a column breaks a reader."** Node readers go by header name (G10); the engine finds its columns by header (`col('…')`, :639). Attack: grep every Business_Ledger reader for a positional read before the build; the bench diffs every tab that reads the ledger.
2. **"The header write times out inside a Cycle."** G-EC63: a tab created inside a Cycle timed out. One header cell is not a tab, and Transit's self-arm has run live since engine.183. Attack: the bench's first fire is the one that arms it; read its time.
3. **"Plain words become a fixed line every reader repeats."** The ECL ruling (12-10) moves any repeated engine line a citizen or reporter sees into a pool. This cell is a record, like Transit's Factors, not a life line; if call 2 sends it to a wake, the wording question returns to that ruling.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|

### Needs proof

| # | Item | Held by | Proof |
|---|---|---|---|

### New concepts

| # | Item | Held by | Sources |
|---|---|---|---|

## Changelog

- 2026-12-12 (research-build) — Task 4b LIVE on main 17:35 after engine.394 Task 2: the owner's wake line carries each owned business's week line (first live cells at C120). Wake suite 298 / 1.
- 2026-12-11 (research-build S851) — Task 4b built on e375-4b and approved as shown; lands Sat 2026-12-12 evening after engine.394 Task 2 (same file).
- 2026-12-11 (research-build S849) — LIVE stage 124 @259 (21:17). Tasks 4a and 4c merged (shown, approved). The 20:36 bench was void (sandbox collision, booked without re-reading DEPLOY.md); clean rerun passed. Left: 4b (the owner's wake) after engine.394 Task 2. First live cells at C120 Sun 2026-12-13.
- 2026-12-11 (research-build S849) — Cell approved as benched; readers chosen: business desk, owner's wake, food desk (Tasks 4a–4c). Archive path unit-tested; final-candidate bench on `94bbce781`, then PROD.
- 2026-12-11 (research-build S849) — Draft cell benched (`output/research-build/2026-12-11-e375-bench/RESULTS.md`): two C120 arms PASS, revenue and growth equal on all 292 rows, 292 cells filled. Archive copy not exercised (no closure). Not approved; call 1 next with real rows.
- 2026-12-11 (research-build S849) — Task 1 built on e375; no number changes. Next: a bench that writes a draft of the cell on the bench only, so call 1 is shown real rows.
- 2026-12-11 (research-build S849) — Plan written from the wiring card and the code; nothing approved, nothing built. Two calls for Mike.
- 2026-12-14 (research-build S861) — C120 read: Factors on 292/292 Business_Ledger rows, all 'C120:'; revenue = round(prev × (1 + growth/52)) − tax on 291/292 (the Oaks: engine.295's 12-12 cell write); business-desk slice 78 'the week:' lines; the staged business piece uses the firm tax figures, not the week wording. Not yet: an owner's wake (no Key_Personnel owner woke since C120), Mason's first slice (seated Fridays). Read Fri 12-18.
