---
title: Event Rows Say What They Are Plan
created: 2026-12-15
updated: 2026-12-15
type: plan
tags: [engine, active]
sources:
  - docs/research/2026-12-08-grok-world-events-ledgers.md §Where it falls short, §What to add, §Note 2026-12-08
  - output/production_log_run_cycle_c119_gaps.md G-EC51 (grok world-events review claim-checked 20:20)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.385"
  - "[[../research/2026-12-08-grok-world-events-ledgers]]"
---

# Event Rows Say What They Are Plan

**Builder's words (2026-12-08):** "Yes file 1 to 4" — proposals 1–4 of the grok world-events review: the real type on the row, faith and flavor lines off transit load, no invented hood for a flavor line, the office packets read `EventDescription`. Retiring the v2 tab is not part of it.

**Goal:** a WorldEvents_V3_Ledger row carries the type its producer already knew, a flavor line keeps no hood it did not earn, transit fills stations only on events that happened in a hood, and the civic office packets carry the sentence.

**Rows:** engine.385 · **Owner:** engine-sheet

## What the code does now (read 2026-12-15)

- `phase10-persistence/recordWorldEventsv3.js:203-219` `deriveEventType` maps Domain to a type; any domain not in the switch (FAITH, ECONOMIC, TRAFFIC, …) is `misc-event`. The producers' own words are on the object and dropped: `subdomain` (`texture` worldEventsEngine.js:353, `crisis-spike` generateCrisisSpikes.js:379, `crisis-lifecycle` / `neighborhood-crisis` generateCrisisBuckets.js:175/494, `business-closure` applyBusinessDynamics.js:895, `port-episode` / `port-aftermath` chaosCarsEngine.js:1229) and `subtype` on faith (faithEventsEngine.js:221, the Faith_Ledger EventType).
- `recordWorldEventsv3.js:243` gives a hoodless event a rolled core-sim hood (engine.240c). Texture lines are pushed with no hood (worldEventsEngine.js:350-360), so every texture row's hood is rolled.
- `phase02-world-state/updateTransitMetrics.js:1009-1066` reads last Cycle's V3 rows (Domain, Severity, Neighborhood) and counts every row: per-hood tally (station fill) and `countMajorEvents_` (:1173, medium or high counts major). Faith copies and texture lines are in both.
- `scripts/buildCivicVoicePackets.js:250, :555` read `e.Description || e.EventText`; the column is `EventDescription`, so office events carry a blank sentence.
- Readers of the type value: `buildCivicVoicePackets.js` (passes it through), `world-view/build.js:1150` and `scripts/worldViewCheck.js:1106` (print it), `generateBaselineBriefs.js:136-142` (fallback phrase when a sentence is blank), `queryLedger.js:486`. None keys on a specific value; no engine phase reads the tab's EventType.
- Blank hood on the tab: world-view `noteTo` (build.js:1063) puts it in `notesElsewhere`; civic packets' district filter (`buildCivicVoicePackets.js:224`) leaves it out of district offices; the mayor's packet takes all.

**C120 on the dump (8 rows):** 5 FAITH copies, 2 texture lines (GENERAL 'earthquake rumble' Grand Lake, SPORTS 'fan celebration spillover' Temescal — both rolled hoods), 1 crisis spike (INFRASTRUCTURE medium Temescal). Transit at C121 counts 8 in its hood tally and 2 as major (the SPORTS line by domain, the spike by severity). After: 1 and 1. Transit's event input becomes the real events only — that is the ruling, reported as measured, not tuned.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | `recordWorldEventsv3.js`: EventType = `ev.subdomain` or `ev.subtype` when the producer set one; the domain switch only for an object with neither. Test: one row per producer word | es | done `ce8868946` |
| 2 | `recordWorldEventsv3.js`: a `texture` row keeps a blank Neighborhood (the engine.240c roll stays for any other hoodless event). The draw still happens and is discarded, so the shared `ctx.rng` stream (safeRand_, :72) is untouched for the Phase 10 steps after it. Test | es | done `ce8868946` |
| 3 | `updateTransitMetrics.js` `loadPreviousCycleEvents_`: read EventType; skip Domain FAITH and EventType `texture`, so neither fills a station nor counts as major. Rows written before Task 1 carry `misc-event` — C121's transit read (C120 rows) still counts them; from C122 on the skip is whole. Test | es | done `ce8868946` |
| 4 | `scripts/buildCivicVoicePackets.js:250, :555`: read `EventDescription` first. Test on the C120 dump | es | done `ce8868946` + `a12fc05c6` |
| 5 | Sandbox: per arm (stage 158, candidate) two consecutive fires from one live sync, no resync between — transit reads the previous Cycle's rows, so only the second fire reads new-typed rows. Read: V3 rows typed, texture rows hoodless, the second fire's transit tally and major count before/after, every other tab equal. 0 new Engine_Errors. Then PROD | es | done `c21aeea0b`; PROD stage 159 @294 |

## Acceptance

1. The first live fire after PROD writes V3 rows whose EventType is the producer word; `misc-event` only on an object with no subdomain/subtype and no switch domain — proven by the dump.
2. 0 texture rows with a Neighborhood — dump.
3. The next fire's transit: per-hood tally and major count exclude FAITH and texture — bench log, then the live execution log.
4. Office packets carry the sentence for every event that has one — packet file after the civic prep.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok world-events review | grok | [[../research/2026-12-08-grok-world-events-ledgers]] | read-only; 1–4 ruled yes |
| agy diff review | agy | `output/antigravity/2026-12-15-review-e385-event-rows.md` | PASS; NOTE 2 folded `a12fc05c6` (six office maps carry the sentence); NOTE 1 regex-only packet test, NOTE 3 stale `transitCauses.test.js` V3 header — held |
| claim-check of it | es (Sonnet agent) | `output/production_log_run_cycle_c119_gaps.md` G-EC51 | corrections folded above |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The type switch is the defect; the producer word goes on the row | grok · es · builder | research §What to add ¶1; recordWorldEventsv3.js:203 |
| A2 | Faith and texture off transit load | grok · builder | research §What to add ¶2 |
| A3 | No invented hood on a flavor line | grok · builder | research §What to add ¶3; engine.240 follow-up |
| A4 | Packets read EventDescription | grok · es · builder | buildCivicVoicePackets.js:250, :555 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Only transit moves: the tally and major count drop by the faith + texture rows (C120: 8→1, 2→1) and ridership follows; no other tab differs but the V3 rows | es | Task 5 second-fire diff | updateTransitMetrics.js:408-409, :1173 |
| P2 | No reader breaks on the new type words (`texture`, `holy_day`, …) or a blank hood: world-view puts it in notesElsewhere (build.js:1063), worldViewCheck marks it future (:1106), detectCascadeFailures skips a blank hood (:42), engine94SheetContract carries no type list | es | worldViewCheck + auditor on the bench dump | pointers given |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Retire the v2 append after pointing dedup at V3 | grok · research §What to add ¶5 | one less write per Cycle | held for builder (not in "1 to 4") |
| N2 | `source` column on V3 | grok · research §What to add, optional | tells flavor from a detected spike | held (no reader) |
| N3 | Desk base context asks for columns v3.5 stopped writing | grok · research §Where it falls short 7 | — | held for builder |

## Open questions

- none.

## Changelog

- 2026-12-15 (engine-sheet) — Bench READ PASS (`c21aeea0b`); PROD stage 159 @294 at 19:59. Acceptance reads at C121 / C122.
- 2026-12-15 (engine-sheet) — Created from the 12-08 ruling; code read 12-15.
- 2026-12-15 (engine-sheet) — Tasks 1–4 built on branch e385-event-rows; agy PASS, NOTE 2 folded; bench (Task 5) running at session close.
- 2026-12-15 (engine-sheet) — Advisor folded: two fires per arm, rng draw kept, C120 counts, P2 readers.
