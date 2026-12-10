---
title: Chaos Reaches the Right Desk Plan
created: 2026-12-10
updated: 2026-12-10
type: plan
tags: [engine, chaos, newsroom, active]
sources:
  - docs/research/2026-12-10-grok-chaos-cars-story-seeds.md (grok review, checked at the line; builder rulings there)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.395"
  - "[[../research/2026-12-10-grok-chaos-cars-story-seeds]] — the review, the checks, the rulings"
  - "[[2026-05-07-chaos-cars-engine]] — engine.11 (Tier-1 cascade, live-observing)"
---

# Chaos Reaches the Right Desk Plan

**Builder's words (2026-12-10):** "They are designed to hit citizens , hoods , business"; "The idea is chaos"; "It's by vehicle and by who it hit and I'm pretty sure this is incorrect to say they all go safety only"; on the drafted map, "Draft as shown"; new stories, "Named OARI de-escalation, The ship in port, Ice-cream block party, Repeat hits"; "Yes, new job".

**Goal:** a chaos hit's story lead goes to the desk of who it hit and what hit them, carries the car's own line beside the person it reached, and says plainly when the people on it are a draw from the block; the four unseen kinds become leads; one hit moves next week's mood once; a failed read of the block's memory or of the Tier-1 list is an error, not a quiet week.

**Rows:** engine.395 · **Owner:** research-build · **Sequencing:** engine substrate — benched after engine.394 Task 1 leaves the sandbox (one unproven change at a time).

**Not in scope (ruled):** which scopes an outcome may hit, and the cop car's CrimeIndex move — both stay as built. The train's one-week carry (engine.290) stays.

## The routing map (builder 2026-12-10, "Draft as shown")

| Hit | Vehicle | Desk |
|---|---|---|
| a business | any | business |
| a person | ambulance | health |
| a person | cop car, OARI | safety |
| a person | others (mail, inspector …) | lives |
| a neighborhood | train | transit |
| a neighborhood | fire, PG&E, garbage | neighborhood desk |
| a neighborhood | cop car, OARI | safety |
| a neighborhood | ambulance | health |
| a neighborhood | ice-cream truck | culture |
| the ship | — | business |

A vehicle or scope the map does not name (sweeper, a future car) falls to the neighborhood desk for a hood hit and lives for a person — read off `utilities/chaosCarsConfig.js` at build and listed in the commit.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Leads routed by the map.** The chaos ripple carries vehicle + scope (`chaosCarsEngine.js:831-866`); `buildContractSeeds.js` keys a chaos row by hood + desk (not one `chaos-event` row per hood, `:596`), and sets Domain / Desk from the map instead of `'chaos-event': 'SAFETY'` (`:100`). First step at build: read each target seat's route (`scripts/seedRecord.js:24-40` — business-desk by desk; lila, trevor by words; maria-keen by desk culture + words; Tamsin's lives slice by citizens on seeds) and the mood gate's domain list (`compactContractSeeds_` `finalizeCycleState.js:858-879`, `applyCityDynamics.js:1198-1223`), so each mapped row reaches its seat and a new Domain value does not drop out of, or newly enter, a mood gate unseen. Proof: offline rebuild of C101–C119 deck rows from the ripple logs where held, else a suite per map line; then the bench. | rb | not started |
| 2 | **The car's line beside the person; the label says when no one was reached.** `CONTRACT_SEED_EVENT_HINTS` gains `chaos-event`, matched on the car's own life tag / source (`chaosCarsEngine.js` life-line write) so a hit citizen's printed line is the car; `seedRecord.js` `seedText` labels a row with no exact target "drawn from <hood>; the event named no one" (the Grade 1 draw stays). Person and hood named in the ripple's sentence once (grok change 6). | rb | not started |
| 3 | **The four new leads.** (a) a named OARI de-escalation records a ripple (add to `CHAOS_RIPPLE_OUTCOMES`, `:33-38`); (b) the ship records a ripple at arrival and at leaving, business desk (`:1135-1149`); (c) the ice-cream block party records a culture texture ripple; (d) the same outcome in the same hood a week after the last says so ("again", with the week) instead of reprinting the line — read from the residual store or last Cycle's chaos rows, whichever the build finds holds the prior hit. | rb | not started |
| 4 | **One hit, one mood seed.** `compactStorySeeds_` stops carrying the chaos rows the deck now carries (the engine.332 coverage-reaction precedent, `finalizeCycleState.js:867-871`); Phase 3 crime's `storySeedCount` and the bond engine's seed source read the previous Cycle's carry or nothing, not the empty Phase-7 list (`updateCrimeMetrics.js:168`, `bondEngine.js:409`). The retired list itself is not deleted. | rb | not started |
| 5 | **Failures are errors.** The block-memory read / write (`chaosCarsEngine.js:651-679`) and the civic cascade's chaos-tab read (`cron-civic-run.js:738`) log an error row (Engine_Errors / the cron log) instead of returning an empty city or an empty hit list. A Tier-1 hit marks its deck row (not only the retired list's priority-9.5 seed, `applyStorySeeds.js:1332-1346`). | rb | not started |

## Acceptance

1. On the bench, forced hits (one per map line) land as deck rows with the mapped Desk / Domain, each on its seat's slice — offline seat routing + bench Story_Seed_Deck.
2. A forced named arrest's row prints the car's line beside the person; a forced hood hit's label says it named no one.
3. A forced named de-escalation, a ship arrival, an ice-cream party and a second-week repeat each produce a lead.
4. Next Cycle's mood carry holds each chaos hit once (carry blob count = deck chaos rows); 0 new Engine_Errors on a normal fire; a planted unreadable block-memory blob writes one error row.

## Pre-mortem

1. **"New Domain values are harmless."** The deck's Domain feeds the mood gates; a HEALTH or TRANSIT value the gates never saw could drop a hit from next week's mood (or add one). Attack: Task 1 opens with the gate's domain list; the map writes only values the gates read, or the gate change is in the same commit and benched.
2. **"A seat sees a row because its Desk says so."** Most routes match words, not desks. Attack: Task 1 reads each route and proves every map line reaches its seat offline before the bench.
3. **"One chaos row per hood was only a grouping."** Splitting by desk raises the row count per hood; the per-seat cap is 10 (`MAX_SEEDS`) and the mood carry counts rows. Attack: count rows per seat and per hood C101–C119 before and after.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok chaos cars and story seeds review | grok | [[../research/2026-12-10-grok-chaos-cars-story-seeds]] | read-only; all 8 findings checked at the line |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Findings 2–7 hold and are this job; 1 is ruled design; 8's carry stays (engine.290) | grok · rb · builder | research §Checked at the line, §Builder rulings |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Person-only outcomes; cop car CrimeIndex only on presence | grok changes 1–2 | — | not taken — builder 2026-12-10 ("designed to hit citizens , hoods , business"; "The idea is chaos") |
| N2 | Carry the fifth train delay | grok §8 | — | held — engine.290's four-hit carry |

## Changelog

- 2026-12-10 (research-build) — Created from grok's chaos review, checked at the line; builder's five rulings and the routing map ("Draft as shown").
