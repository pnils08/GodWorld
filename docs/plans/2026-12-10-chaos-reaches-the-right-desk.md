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
| 1 | **Leads routed by the map, and each reaches its reporter (agy F2, F3).** The chaos ripple carries vehicle + scope (`chaosCarsEngine.js:831-866`); `buildContractSeeds.js` keys a chaos row by hood + desk (grouping `:618-631`, not one `chaos-event` row per hood) and sets Domain / Desk by the map (`:100`, `CONTRACT_SEED_DESK` `:116-123` and `CONTRACT_SEED_SIGNAL` `:421-428` gain HEALTH, TRANSIT, the neighborhood desk). Routes (`scripts/seedRecord.js:24-40`, today 15 of 20 chaos scenes match no seat by words): lila-mezran adds `domain: HEALTH`, trevor-shimizu `domain: TRANSIT` (OR'd with words, as rachel-torres); the neighborhood desk is Maria Keen (her seat took the hood tax lines, pipeline.131 Cut 9) — neighborhood-desk chaos rows carry Domain NEIGHBORHOOD and her route adds `domain: /^NEIGHBORHOOD$/i` (OR'd with her words; widening her desk alone still misses, her `why` gates the hit — agy R1, `seedRecord.js:88-90`), NEIGHBORHOOD carried for mood like any other negative chaos row; lives is Tamsin Pruitt (her slice reads every deck row, `buildLivesSlice.js:353`). **Mood (builder 2026-12-10, "Bad hits still drag"):** `compactContractSeeds_` (`finalizeCycleState.js:858-879`) carries a chaos row whose hit is negative as SAFETY whatever its desk — negative is an explicit `moodNegative` set on the ripple at the hit (agy R2; magnitude is an unsigned 0.05 and severity does not track sign): ship `starting && peakPp < 0`; business `bizEvent < 0`; citizen / hood true except the relief outcomes (block party, deescalated, substance_intervention, power_outage_restored); carried onto `S.contractSeeds` (a hood+desk group is negative if any hit is), not a sheet column, so the block's mood moves as today (`applyCityDynamics.js:1198-1224`); positive hits (the ship's surge, the ice-cream party) carry under their desk's domain. Proof: every map line reaches its seat offline (the route test over all 20 scenes + the new ones); mood carry per hood equal to today's for negative hits on C101–C119; then the bench. | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |
| 2 | **The car's line beside the person; the label says when no one was reached (agy F1).** The car's own line is `EventTag` `<dialTag>|chaos_cars|<vehicle>` (`chaosCarsEngine.js:602`), queued as an append intent in Phase 4 and not on the sheet until Phase 10 — so `contractSeedCycleEvents_` (`buildContractSeeds.js:286-315`, sheet only) also reads this Cycle's pending `LifeHistory_Log` append intents; `CONTRACT_SEED_EVENT_HINTS['chaos-event'] = /\|chaos_cars\|/i`. A row whose event named no one says so in a cell the deck already has (no new header, no schema change): its `What` gains ` · drawn` when `targetPops.length === 0`, and `seedText` reads it to print "drawn from <hood>; the event named no one" (the Grade 1 draw stays). Person and hood named in the ripple sentence once. | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |
| 3 | **The four new leads (agy F5).** (a) named OARI de-escalation and named mail theft join `CHAOS_RIPPLE_OUTCOMES` (`:33-38`) — the theft gives the "person / others → lives" map line a producer; (b) the ship records a ripple at arrival and at leaving (`chaosShipWorldEvent_` `:1135-1150`; Jack London, business desk); (c) ice-cream `block_party_catalyst` (`chaosCarsConfig.js:286`, no sentence today) gains a scene line with "block party" in it, magnitude 0.02 so it lands as texture under the 0.05 bar — draft line shown to the builder before it is written; (d) "again": a compact `chaosLastHits [{h, o, c}]` on the carry-forward (`S.previousCycleState`, cycle-stamped like the train carry), so the same outcome in the same hood a week later says "again, a week after the last" instead of reprinting. | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |
| 4 | **One hit, one mood seed (agy F3, F4).** `compactStorySeeds_` (`finalizeCycleState.js:849-854`) drops seedType `chaos` and `chaos-cascade` (the engine.332 precedent; `S.storySeedsCarried` has one reader, `applyCityDynamics.js:216`) — only after Task 5 makes every Tier-1 hit a deck row. The dead `S.storySeeds` reads in Phase 3 crime (`updateCrimeMetrics.js:168`) and the bond engine (`bondEngine.js:409`) are removed, not rewired: the carry would trip the crime reporting surge (`seeds >= 10`, `:982`) every Cycle, and it holds no citizens for bonds. Behaviour today (0 seeds there) is kept. | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |
| 5 | **Failures are errors (agy F6).** Block-memory read / write (`chaosCarsEngine.js:651-679`) log an Engine_Errors row instead of `{}` / silence. A Tier-1 hit marks its deck row (every `S.tier1ChaosEvents` hit has one before Task 4's drop). The civic cron's chaos-tab read (`cron-civic-run.js:738`): a failed read logs `ERROR` in the civic run's log (no ops report reads those lines — checked 2026-12-10) and the packets go out as they would on a quiet week (no engine words into city hall). | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |
| 6 | **Chaos lines from the line library (builder 2026-12-10: "ECL is a great place for variety , agy and grok are good at providing lines").** Today a hit citizen's line is `<Vehicle>: <outcome>.` (`chaosEventText_` `chaosCarsEngine.js:1153-1158`; live: 6 of 6 sweeper lines read "Street sweeper: parking ticket.") and each scene is one fixed `narrativeSeed` reprinted every week. Two PoolKey families on Event_Content_Ledger, the engine.391 scandal precedent (`source:chaos`, kept out of the everyday draw by the generator's skip prefixes, `generateCitizensEvents.js:4427-4430`): `chaos.<vehicle>.<outcome>` — the citizen's own line, 19 outcomes; `chaosScene.<vehicle>.<outcome>` — the story scene, 20 + the ice-cream party. The engine draws one by the Cycle's rng; an empty or missing pool falls back to today's text (logged once). The dial tag on the line (`EventTag` `:602`) is unchanged. Lines drafted by grok / agy, put to the builder word for word, loaded only on his word — **approved 2026-12-10: "Approve all"** (179 lines, `output/research-build/2026-12-10-e395-lines/lines.json`; agy line review SHIP-WITH-FIXES, 18 rewrites applied). Overlap: engine.393 (engine-sheet) changes the same generator draw — whichever lands second rebases. | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |
| 7 | **No parking ticket under 16.** The cop car's `ticket` has the age gate (`CHAOS_OUTCOME_GATES` `:145`, "a child is never … ticketed"); the sweeper's `parking_ticket` has none, and it is a fined ticket (`CHAOS_TICKET_OUTCOMES` `:49`). Live: one of 6 sweeper tickets went to a citizen born 2026 — the line only; no fine, since `chaosTicketFine_` already skips anyone under 18 (`:56-58`; corrected 2026-12-10, it was first told as fined). `parking_ticket` takes the same gate. Proof: suite (age 15 → never drawn; 16 → can be); bench. | rb | **LIVE stage 116 @251** (2026-12-10 10:41, main `eaa89d007`); bench PASS (`output/research-build/2026-12-10-e395-bench/RESULTS.md`); smoke C120 |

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
| agy plan review | agy | `output/antigravity/2026-12-10-review-e395-plan.md` | HOLD — F1–F6 checked at the line and folded |
| agy built-diff review | agy | `output/antigravity/2026-12-10-review-e395-diff.md` | HOLD — F1 wake pin, F2 safety reader, F3 rng, F4 carry, F5 tests; each checked at the line and folded `9e8a19b7b` |
| agy re-review of the diff fold | agy | `output/antigravity/2026-12-10-rereview-e395-diff.md` | SHIP — review cap reached |
| agy re-review of the fold | agy | `output/antigravity/2026-12-10-rereview-e395-plan.md` | SHIP-WITH-FIXES — R1 (Maria's route), R2 (moodNegative) checked and folded; review cap reached |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Findings 2–7 hold and are this job; 1 is ruled design; 8's carry stays (engine.290) | grok · rb · builder | research §Checked at the line, §Builder rulings |
| A2 | F1: the car's line is a Phase-4 intent the Phase-7 seed builder cannot see; no deck signal for "named no one" | agy · rb | chaosCarsEngine.js:602-606; buildContractSeeds.js:286-315 |
| A3 | F2: 15 of 20 chaos scenes match no seat by words (route test 2026-12-10); HEALTH / TRANSIT / neighborhood absent from the desk tables | agy · rb | seedRecord.js:24-40; buildContractSeeds.js:116-123, :421-428 |
| A4 | F3: off SAFETY, a bad hit lifts mood (unsigned weights) — builder: "Bad hits still drag" | agy · rb · builder | applyCityDynamics.js:1198-1224 |
| A5 | F4: the carry would trip the crime surge every Cycle and holds no citizens — remove the dead reads | agy · rb | updateCrimeMetrics.js:982; finalizeCycleState.js:850-878 |
| A6 | F5: ice cream has no sentence; "again" needs a carry, the residual store holds only numbers | agy · rb | chaosCarsConfig.js:286; chaosCarsEngine.js:649-680 |
| A7 | F6: the civic read's failure policy — log and proceed | agy · rb | cron-civic-run.js:738 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Person-only outcomes; cop car CrimeIndex only on presence | grok changes 1–2 | — | not taken — builder 2026-12-10 ("designed to hit citizens , hoods , business"; "The idea is chaos") |
| N2 | Carry the fifth train delay | grok §8 | — | held — engine.290's four-hit carry |

## Changelog

- 2026-12-10 (research-build) — Bench PASS ((a) PROD C120; (b) C120 checkpoint + resume, C121; every line / scene approved, 0 fault rows); LIVE stage 116 @251 10:41; the 179 lines on live ECL rows 1318–1496, read back exact.
- 2026-12-10 (research-build) — agy diff review HOLD folded (`9e8a19b7b`: wake pin by dial tag; the outcome rides the EventTag `|chaosOutcome:`, the safety desk reads it; empty pools draw no rng; scene hits only in the carry; end-to-end checks, suite 35/35); re-review SHIP. Tier-1 deck mark not built — every Tier-1 hit has its deck row. Bench next.
- 2026-12-10 (research-build) — Built on e395 (11 files): Tasks 1–7; `source:chaos` whitelisted; Tier-1 deck row needs no mark (every high-severity citizen outcome now ripples); suite 26/26, its seed / carry / seat checks fail on main's files (12 of 26); 14 related suites unchanged. Line loader dry-run clean on bench and live. Corrections: the 2026-born sweeper ticket carried no fine; the civic error lands in the run's log, not an ops report.
- 2026-12-10 (research-build) — Task 6 lines: builder "Approve all" (179: 19 life pools x 5, 21 scene pools x 4).
- 2026-12-10 (research-build) — Builder: "ECL is a great place for variety , agy and grok are good at providing lines"; "street sweeper seems to give tickets" — Task 6 (chaos lines and scenes from the line library) and Task 7 (the parking ticket takes the under-16 gate; live: a 2026-born citizen ticketed) added.
- 2026-12-10 (research-build) — agy re-review SHIP-WITH-FIXES: R1 Maria's NEIGHBORHOOD domain route, R2 explicit moodNegative — folded. Plan ready to build after engine.394 Task 1 leaves the sandbox.
- 2026-12-10 (research-build) — agy plan review HOLD (F1–F6) checked at the line and folded; builder: bad hits still drag mood.
- 2026-12-10 (research-build) — Created from grok's chaos review, checked at the line; builder's five rulings and the routing map ("Draft as shown").
