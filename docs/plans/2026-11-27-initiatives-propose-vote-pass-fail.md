---
title: Initiatives Run Propose / Vote / Pass-Fail Plan
created: 2026-11-27
updated: 2026-11-27
type: plan
tags: [civic, engine, draft]
sources:
  - builder 2026-11-27 (engine-sheet session) — the words quoted below
  - builder 2026-09-19 — docs/research/2026-09-19-kimi-initiative-stage-voting-and-wake-incentives.md §47
  - live Initiative_Tracker read 2026-11-27 (14 rows) and output/engine_audit_c104..c117.json snapshots
  - phase05-citizens/civicInitiativeEngine.js, scripts/applyTrackerUpdates.js, scripts/cron-civic-run.js as read 2026-11-27
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — civic.51"
  - "[[2026-09-19-civic-wake-game-loop]] — the September build this replaces the admin layer of"
  - "[[2026-11-19-ind-led-initiatives-can-pass]] — the council vote as it counts today"
---

# Initiatives Run Propose / Vote / Pass-Fail Plan

**Builder's words (2026-11-27):**

- "there run in 3 stages , propose , vote , pass/fail"
- "Propose / vote / pass-fail. Anything else is you adding on , of course a council Wants revitalization in their district , what suggest it needs it ? What money pays for it ? , the other council gets to vote based on its need , almost all that are proposed by the crons would fail , no data supports the need for the programs they proposed, so cycle 1 they propose it , cycle 2 they vote , cycle 3 what was decided, fail = dead , pass = the next phases = file paperwork / build / deploy or stalled"
- "I just though bulding agents that could "change" the sim with so "in world" authority could be entertaining, and to gate wreckless changes those agents would vote , and such agent designed as a council to their district and basing their answers and moves based on the persona build and district data . ... the idea is the vote , the color about filing has zero to do with the sim , that's just canon for depth"
- "it's the worsts built and covered part of the sim, it's creating an impossible amount of data to track that has no value to anything . The sim only cares if it gets built or doesn't , nothing is paying attention. To anything else"
- "Council needs to do what I've always defined them as or all civic Crap needs to come out of this sim, it's the main driver of making my sim be real world Oakland and not an entertaining sim game"

**Builder's words (2026-09-19, the instruction the September build was made from):** "Moving to a 3 stage gate to implement the initiative rather than the time based concept and the admin tracking system. Maybe they need citizens to sign a petition or vote to get the initiative on the tracker, then the votes could happen."

**Goal:** an initiative is proposed in one Cycle, voted by the council in the next, and is dead or passed in the third; only a proposal and a vote change the sim, and what city hall says about it is canon color.

**Rows:** civic.51 · **Owner:** engine-sheet

Nothing below is approved to build. Each task waits on his go.

## Builder direction 2026-11-30 (verbatim) — the council job is this plan, one terminal

- "It likely needs one terminal to get this setup and later jobs can be broken out , but coding a working council system is the goal"
- "this isn't a real world simulation so their roles don't have to be strict to what a real world Council does , these is a group that weighs what the city needs and uses a vote system to deploy things , so the iniative tracker is what houses these"
- "this issue currently is it's trying to mimic real world operations, documents and appprovals , etc etc . There is no active mechanism to track \"filed\" paperwork, that's the old code in speaking of"
- "this also doesn't just need be real world Oakland solutions at all , what's mostly on here is exactly that and is wrong"
- "the districts have people living there with feedback on their life , cities have variation of data to suggest it's place , if it's a booming economy maybe they want a concert hall , maybe a mostly residential area wants an art fair"
- "I'm trying to figure out how the \"council crons\" serve as the \"agents\" that build and mold the city from within , the issue is the old system and the attachment to real world approaches"
- Earlier the same night: "Right now the council isn't producing output the city can use."

Read with the 2026-09-23 direction (`docs/plans/2026-09-19-civic-wake-game-loop.md` §Builder direction): the seat chooses from the data on its slice; the engine does not tell the crons what to do.

Inputs gathered for this job, none yet reconciled: agy's council review (`docs/for-claude-review/2026-11-29-agy-council-governance-review.md`, read, not vetted — its gap-board / required-evidence / repair-lever design leans on the real-world frame this direction removes); the C118 gap log's council entries (G-EC88, the one-desk approval weight); rows civic.47, civic.49, civic.50, civic.24 and pipeline.110's council half.

## The dig, 2026-11-30 (builder: "Connecting is the answer and embedding them in godworld is goal , let's keep digging … and solve this puzzle once and for all")

Read by es at the line or in the C118 record. The mapper's wider list: `output/cityhall_takeout_map_c118.md`.

**The vote**
- `resolveCouncilVote_` (`civicInitiativeEngine.js:1251`): lead-faction seats all YES, opposition seats all NO (`:1322-1330`), every other seat a dice roll (`rng()` at `:1396, 1429, 1466, 1501`) tilted by city mood and hood demographics. It takes no statement. The veto is a dice roll too (`:2893`; C118 log: `prob=0.50 | roll=0.77 | veto=false`).
- C118, INIT-009: the fire voted at 00:35Z — 5-4, Crane, Ashford, Chen NO (row Notes). The Sunday hearing was written 03:01Z; those three seats' lines read "Vote YES on roll call…" (`hearing_c118.json`). The row's own first note: "neighborhood math-imbalance flag on Grand Lake retail".
- `scripts/civic47Ballots.js` (90 lines): typed YES / NO / ABSTAIN ballots per seat, a tally preview, the mayor's sign / veto. Required only by its test.

**When a seat acts**
- Fires: C116 Sun 11-15 18:57 CT, C117 Sun 11-22 17:52, C118 Sun 11-29 18:35. The Sunday chain runs only after the fire (C118: first pass 01:25Z, applied 03:00Z).
- Weekday wakes (Mon–Thu) do not reach all nine seats: the week after C116 missed D2, the week after C117 missed D6 (`moves_c116/117.jsonl`). The Sunday hearing seats all nine.
- A weekday move is folded at the close after the NEXT fire (`fold_c118.json` moveCycle 117), by the one write that exists; no write lands between a Thursday and the fire.
- So a proposal's own dates today: filed in the week after fire N → becomes a row at the close after fire N+1 → no vote date until a seat spends its weekly move on `call-vote` (the count gate, `PETITION_SUPPORT_BANDS`, is empty) → voted at a later fire by blocks and dice.

**What a row does to a district (C118 execution log, the engine's own lines)**
- West Oakland Stabilization Fund 1.00 → West Oakland · OARI 1.00 → West Oakland, Fruitvale, East Oakland · Temescal Health Center 0.90 → Temescal · Tenant Defense Fund 0.90 → West Oakland · Baylight 0.80 → **Jack London, Downtown** · Fruitvale Transit Hub 0.20 → Fruitvale · Ivy Hill Revitalization 0.05 → Ivy Hill.
- Minus: Youth Apprenticeship `stalled` −0.50 → West Oakland, East Oakland, Fruitvale · Downtown Economic Revitalization `stalled` −0.50 → Downtown (never voted) · Ivy Hill Community Revitalization `stalled` −0.50 → Ivy Hill (never voted).
- The size is the phase label's (`lib/initiativePhaseContract.js:17-38`), times a fixed per-category set of numbers (`applyInitiativeImplementationEffects.js:372-401`). What the thing is, its budget and its vote do not enter.
- INIT-009 passed and signed at C118: Stage Funded, phase `vote-scheduled`, intensity 0 — Grand Lake receives nothing until a seat spends a `work` move (`:3864-3877`, "Funded — one work move stands it up").
- Baylight lands on Jack London and Downtown until a franchise's home is Baylight in the feed (`:104-125`, `:543-561`), then on Baylight.

**What a seat may propose and what picks its subject**
- Eight categories, each a real-city program with a budget band (health "clinics, care $5M–$100M" … environment "parks, air, water $1M–$30M"); five of the eight are flagged as unable to deliver (`COUNCIL-D2_c118.json` game.categories; `civicInterventionValidation.js:11-35`).
- The week's subject is the hood in the seat's district furthest under the city on sentiment / crime ("what is happening in Chinatown", pulse `district-heat`); the seat is shown four ledger residents of that hood, and the complaint pool — empty for D2 at C118.

## The connected flow — proposed, nothing approved

One timeline, on the wakes and the one write that already exist:

| When | Who | What | Where it lands |
|---|---|---|---|
| Week after fire N (Mon–Thu) | a seat, in its weekday wake | proposes one thing for its district | the move ledger (as today) |
| Sunday, after fire N+1 | the chain | the proposal is on the floor with what the proposer cited; each of the nine seats casts YES / NO / ABSTAIN on it at the hearing (`civic47Ballots.js`) | the close writes the row and its nine ballots, dated for fire N+2 |
| Fire N+2 | the engine | counts the recorded ballots; a seat with no ballot is absent, not rolled | passed or failed on the row; the roll call is the seats' own |
| From fire N+2 | the engine | a passed row acts on its district at once, for a set run of Cycles, then ends; a failed row is closed | the district's numbers |

That is his three steps as he gave them: Cycle 1 propose, Cycle 2 vote, Cycle 3 what was decided.

**Builder 2026-11-30, on the flow and the seven:** "Sure we can try that as what we have I'm not sure it doing much , how things affect their district once passed likely needs molds that represents the  categories perhaps , School, Housing , Shopping, New buildings, New parks  City events  Etc , just an idea so the ripple effect is known , if this passes expect this , if this fails expect this?"

**Molds as they exist today (read 2026-11-30)** — two sets, both keyed to the old program categories:
- At the vote: `applyNeighborhoodRipple_` (`civicInitiativeEngine.js:1974-2100`) — nine molds (health, transit, economic, housing, safety, environment, sports, education, general), each with a pass set, a fail set at −0.6, and a run of 8–15 Cycles that fades. C118 log: "Commercial Stabilization for Grand Lake → economic ripple (positive) affecting 1 neighborhoods for 15 cycles". Its weekly application (`applyActiveInitiativeRipples_`) adds to the CITY's sentiment / retail / nightlife, not the named hood; the per-hood reader was deleted unwired (engine.93 Task 7 note in the file). Correction to the dig above: a pass does give something at once — to the city, not the district.
- By phase: `DOMAIN_EFFECTS` (`applyInitiativeImplementationEffects.js:372-401`) — nine sets, these do land on the hood, sized by the phase label.
- Numbers a hood carries that a mold can name: Sentiment, RetailVitality, CrimeIndex, NoiseIndex, EventAttractiveness, HousingPressure, nightlife; on the effects bus also traffic, publicSpaces, communityEngagement, schoolQuality.

**Every place the vote counter runs** (`civicInitiativeEngine.js`): the weekly vote `:546` (council, or the school board for education rows), the renewal vote `:796`, the override `:704` (its own counter, `:2959`), the veto roll `:605`, and the hand-run menu vote `manualRunVote` `:2450` (`:2591, 2597`). Ballots have to be read at each, or the path removed.

**His to rule — the recommendation is first**
1. A seat with no ballot: absent (recommended — the vote is the seats' or it is nothing) / rolled by the old dice.
2. The mayor: no veto, the vote is the vote (recommended — the veto is a second dice roll and a two-Cycle override loop) / the mayor signs or vetoes by his own recorded choice.
3. A pass acts at once (recommended) / waits for a seat's `work` move as now.
4. What sizes the effect: one size for every pass, its run in Cycles on World_Config (recommended to start — readable) / sized by budget / by the proposer's choice.
5. What a seat may propose: anything, in its own words, with the district number it expects to move named from a list of the numbers a hood has (recommended) / the eight program categories.
6. The 14 rows: the passed ones keep running to their end under the old rules, the seven never-voted ones go to a vote under the new one (recommended, and already in §Open) / closed out.
7. Lead / opposition factions, swing voters, projection words, vote requirement: unused once ballots count (recommended: left on the sheet, read by nothing) / removed.

Not in this flow, to rule after it runs: what leaves a place behind (a concert hall as a business on the ledger); what the weekday wake is for besides proposing; the note-writing layer and its four checks (Tasks 2 and 7).

## The build — motions (builder 2026-11-30: "Sure we can try that", then "Ok" to the mold table on the sandbox)

A **motion** is the new kind of tracker row: a seat proposes it, nine seats ballot it, the engine counts the ballots, its mold lands on its hoods for a set run, and it closes. It is marked `Type = motion` and carries nothing the old machinery reads: Stage blank, ImplementationPhase blank, PolicyDomain blank, LeadFaction blank.

**Why a marker and a separate path.** 70 code files read the tracker. A passed row on the old path becomes Stage Funded, stalls untended (−0.5 on the district), and is charged silence by the approval pass (`updateCivicApprovalRatings.js:1228-1231`: a row with no NextActionCycle is `silence`). A motion row takes one branch at the top of the engine's row loop and `continue`s; every other acting reader skips `Type = motion` by name.

**What a mold can move (read at the fold, `applyCityDynamics.js:1499-1500`):** traffic, retail, nightlife, publicSpaces, communityEngagement, sentiment — six — plus schoolQuality through the education drift. Crime, noise, event draw and housing pressure have no channel from a row; the eleven said to the builder on 11-30 was wrong and is corrected to him.

**Categories.** His list today: school, housing, shopping, new buildings, new parks, city events. The contract file's "Housing is not a category" (`lib/initiativePhaseContract.js:171-173`) was the session's reading of his 09-23 words, which name housing as his own example of a category ("home renovation or something so that's a housing iniative … housing affects would be the result") — no conflict; housing is a mold.

**civic.47 B3** (research-build, needs-info) proposed binding ballots and stopped on "the Sunday hearing follows the fire, so binding ballots need a pre-fire opportunity" (its changelog 2026-11-01). Here the hearing after fire N+1 ballots the vote held at fire N+2 — the hearing IS the pre-fire opportunity. The builder put the council job on one terminal (11-30); B3 is carried here and civic.47's row is to be trued by its owner.

| # | Task | Status |
|---|------|--------|
| M1 | **Mold table on World_Config** (built `civic.51 M1` commit: six text rows `cost=;run=;channel=…`, fail factor, votes needed; `lib/` mirror still owed) —, one key per mold (`civicMold_school`, `_housing`, `_shopping`, `_building`, `_park`, `_event`), value JSON `{cost, run, pass:{…}, fail:{…}}` over the seven channels; the engine seeds missing keys (as engine.356 seeded its own) and throws on a malformed one. `lib/` mirror for the Node side, parity-tested | not started |
| M2 | **Tracker columns** `Ballots` (JSON, office → YES / NO / ABSTAIN / NO-CALL) and `Mold` (the key). Appended by the mint by header; added to `createInitiative` headers | not started |
| M3 | **Engine count** — `civicInitiativeEngine.js`: a `Type = motion` branch above the stage step. On its VoteCycle (or a date behind the fire): YES ≥ 5 → `passed`; fewer than 5 YES+NO recorded → not held, the row waits for the next hearing; else `failed`. Roll call to Notes from the ballots. No dice, no veto, no override, no stage. At `cycle − VoteCycle ≥ run` → `resolved`. `manualRunVote` refuses a motion row | not started |
| M4 | **Engine effect** — `applyInitiativeImplementationEffects.js`: a passed or failed motion adds its mold's pass / fail set × a fade to each named hood on the existing per-hood bus, for fires 1..run after the vote (Phase 2 runs before the vote, so the first fire it lands is the one after). Cost charged to the treasury once, at the first fire after a pass | not started |
| M5 | **Old readers skip a motion row**: approval pass, phase effects, stage machine / clock hold (by the M3 `continue`), call-vote and petition sweeps, the gavel's stamps and note writes (`applyTrackerUpdates`), the stuck / setback detectors. Each one opened and listed here with its line before the cut | not started |
| M6 | **Propose** — the weekday `propose` move takes a mold key in place of category + budget; the pack shows the six molds with their pass / fail lines and cost | not started |
| M7 | **Ballot** — Sunday prep puts on every district packet: the week's proposals (from the move ledger, not yet rows) and any motion row not yet held, each with its mold line. The hearing answer gains `ballots: [{id, vote}]` (`civic47Ballots.js` shapes reused). A seat whose call failed is recorded NO-CALL, not ABSTAIN | not started |
| M8 | **Close** — a proposal mints as a motion row with its nine ballots, Status `pending-vote`, VoteCycle = next fire; a waiting motion row gets its Ballots rewritten and VoteCycle moved. Ballot writes are typed and do not ride the note-text checks: a clerk fail or a sanity-read exclusion cannot drop them | not started |
| M9 | **Sandbox proof on the real entry points**: live-synced sandbox; one proposal through the fold, the hearing, the close, two fires. Read: the roll call equals the nine ballots; the named hoods' own sheet numbers against the same fire without the row; the treasury line; a failed motion; a motion with four ballots; the 14 old rows unchanged | not started |
| M10 | One codex review of this section before M3; folded. The mold table shown to the builder with the M9 numbers before PROD | not started |

**agy's read folded (2026-11-30, `output/antigravity/2026-11-30-review-civic51-motion-plan.md`, BUILD-WITH-CHANGES, seven findings — each checked at the line by es, all confirmed):**

- **M3 changes.** `motion` joins `CIVIC_TRACKER_TYPE_` (`civicInitiativeEngine.js:114`) or the unreadable-row guard (`:138-163`, run before the loop) skips a waiting motion and logs an Engine_Errors row. The branch `continue`s for every Status. A vote held behind its date rewrites VoteCycle to the fire that held it, so the run counts from the real vote. The override loop (`:668`), the renewal loop (`:766`) and `manualRunVote` (`:2507`) each refuse a motion row by Type.
- **M5 additions.** `preflightInputCheck.js:128-134, 520-525` (a motion row has no phase or domain → `partial-real` → NOT READY before every fire); `createInitiative.js` (TYPES, POLICY_DOMAINS, `openingPhase`, the Stage / LeadFaction / NextScheduledAction stamps); `detectStuckInitiatives.js:200` (`pending` reads as active → a false stuck after three Cycles); `generateBaselineBriefs.js:189` (a vote brief on any row dated this fire, held or not); `petitionGateSweep` / `callVoteSweep` (`cron-civic-run.js:3423, 3510`, match any `proposed` row with no VoteCycle); `buildCivicOfficeSlice` board text. Safe as they stand, read: career slots, household disbursement, care-justice (INIT-002 by id), casino, sports season, the other five detectors, `postFireGate`.
- **M7 + M8 replaced — the floor is its own step.** Ballots cannot ride the close: `decideApply` (`cron-civic-run.js:4492-4498`) blocks the whole apply on a clerk FAIL or a sanity FAIL, with no cutoff on a clerk FAIL; the candidate validator hard-fails a proposal with no category / budget; a flagged candidate has no INIT id so it turns a scoped fail into a whole-batch fail (`cron-civic-gate.js:371`); and a first Sunday pass that applies ends the chain (`:4153, 4161`), so a seat that failed its call on pass one is never asked again (C118 had two). **`scripts/civicFloor.js`**, run by the hourly tick once the fire's footprint is on disk: (1) reads the week's `propose` moves and the waiting motion rows; (2) mints each proposal as a motion row — typed checks only: a mold that exists, hoods in the seat's district, one mint per office + Cycle + name; (3) asks each seat that has no ballot yet one short question — the motions on the floor, each with its mold line and the seat's own district numbers → YES / NO / ABSTAIN each; a failed call is retried at the next tick; (4) writes `Ballots` and `VoteCycle` = next fire, and refuses any row whose Status is no longer `proposed` / `pending-vote`. No clerk, no sanity read, no note text. A week with nothing on the floor makes no call (builder 2026-11-10: a cron wakes only when it has something to say). The Sunday hearing is left as it is. **The floor question is a new prompt: sandbox and scratch only until the builder's word** (2026-11-10 ruling: no changed prompt live unasked).
- **M4 changes.** The treasury charge calls `treasuryDraw_` / `treasury.post('APPROPRIATION', …)` itself (`treasuryIsVotedProgram_` wants `signed`); a short treasury scales the motion's strength by paid / cost, recorded on the row. **A failed motion's negative sentiment on the bus also reads as "an initiative is failing here" to every business in the hood** (`applyBusinessDynamics.js:738`, the stall drag) — his call whether a fail does that.
- **What a hood's sheet row shows** (`v3NeighborhoodWriter.js:400-534`): only **Sentiment** reads the hood's own state. RetailVitality is the CITY's retail × the hood's fixed profile × its business factor; NightlifeProfile is the city's nightlife × the hood's profile; traffic, public spaces and engagement have no column. A mold's retail / nightlife delta on one hood reaches that hood's own row at about one twenty-second, through the city mean. schoolQuality lands on Neighborhood_Demographics through the education drift (`updateNeighborhoodDemographics.js:735-752`, capped ± the step per Cycle). Whether a hood's retail and nightlife should read the hood's own state is the builder's (his 09-30 layering: city numbers drive hood numbers).
- **M9 additions.** Fires through a whole short run (the `event` mold, 3) to `resolved`; the readbacks per channel on the tab that carries it; a four-ballot motion re-floored and held; an injected clerk FAIL with the floor still landing; pre-flight READY and no stuck / silence line with a motion in each Status; a low-treasury case.

**M11 — a district's retail and nightlife read the district (builder 2026-11-30: "send a opus agent out to plan a fix to make shopping touch retail, dont settle for misalignment when you see it").** Plan: `output/engine-sheet/2026-11-30-c51m/opus-plan-hood-retail-nightlife.md` (Opus, read-only; its lines are claims until checked at the build). Shape: Phase 2 publishes each hood's character base; the Phase-10 map writer multiplies RetailVitality and NightlifeProfile by the hood's own retail / nightlife over its base, normalised to the hood mean (the G-EC33 sentiment precedent); weights and a ramp on World_Config, seeded off. Its numbers: today a +0.10 retail delta on one hood reaches its row at ~1/22 × 0.28 and is rounded away; after, +5.5% to +7.8% on the first Cycle against a ±10% random draw per hood; switching it on at full weight moves hoods −17% to +29% with no decision at all, so it ramps over 4 Cycles. Status: not started — after M9's numbers.

**Where the build stands (2026-11-30, engine-sheet).** Built and committed, nothing on live:
- Engine half (M1, M3, M4, the M5 skips): the mold table and its reader, the ballot count, the mold landing with its treasury charge. Candidate = stage 96 + five files, manifest `output/engine-sheet/2026-11-30-c51m/c51m.sha256`.
- The floor (M2, M7, M8 as one step): `scripts/civicFloor.js`, run by the hourly tick, closed unless World_Config `civicMotionsOn` = 1 (seeded 0). It adds the `Ballots` / `Mold` columns (widening the tab — the live grid is exactly 48), mints a proposal as a motion row, asks each district seat without a ballot once per tick (six tries), never rewrites a decided row, writes nothing if a fire started while the seats were asked, waits while the Sunday chain holds its lock, and tells the week's record where a proposal went. `createInitiative.js` is untouched — the floor is the only mint.
- The propose side (M6): floor open → a district seat's pack lists the molds in place of the old categories and the seat files a proposal under one, no budget; the mayor and the other offices keep the old menu (**his call: may the mayor propose a motion, and for which hoods**). The weekly dump writes `output/beats/Civic_Motion_Config.jsonl` (the motion keys only). Motions are listed under every office's board with their count; never a board row.
- `lib/civicMolds.js` mirrors the engine reader (parity-tested). Suites: `civicFloor.test.js` 21, `civicInitiativeVote.test.js` 17, tick 76, game 57.
- Bench (M9), first seeded run: the count held at the first fire exactly as the ballots said — 5-4 passed, 4-5 failed, four ballots not held, 9-0 passed — and at the second fire the two passes were charged ($1M, $20M) and the three decided molds logged their landing. The third fire checkpointed (engine.95, past 180 s at the commit boundary) and the runner called it a halt; `run2.sh` waits it out. Re-run with a control run and the floor's own end-to-end (`floor-e2e.sh`: the nine real seats asked on the bench) — results below when read.
- Not built: M11 (hood retail / nightlife). Not done: the remaining M9 cases (injected clerk FAIL, low treasury, pre-flight READY with a motion in each Status), M10's codex read of the built diff.
- Live needs his word for: the floor switch (it puts a new question to the nine seats and a new menu in their packs), the mold numbers, a failed motion's business drag, re-filing the seven never-voted rows.

**M9 bench read, 2026-11-30 / 12-01 (`output/engine-sheet/2026-11-30-c51m/`: `run-control.out`, `run-motions.out`, `run-floor-e2e.out`, `compare.out`, the `snap-*.json` pairs).** Bench = stage 96 + five files; the control and the four-motion run on `babd73ac8`, the floor run on `a44ad3a77` (pull-back byte-identical to `c51m.sha256`); every run from a live C118 sync, bench synced back to live after. All twelve fires PASS, Engine_Errors 10 before and after in every run.
- **The count.** C119: INIT-901 5-4 passed, INIT-902 4-5 failed, INIT-903 four ballots → not held (said once, still `pending-vote` at C122), INIT-904 9-0 passed — each as the ballots said, the roll call on the row.
- **The landing, first fire (C120), against the control run — exact.** Until a mold lands the two runs are identical in every hood. At C120 only the three target hoods differ, by the mold's own numbers: Rockridge Sentiment +0.06 (event), Laurel Sentiment +0.04 and SchoolQualityIndex +0.05 (school), Glenview Sentiment −0.03 and RetailVitality −0.04 (park failed: 0.05 × −0.6). The other 18 hoods: 0.000 on every column read. Treasury −$21,000,000 ($1M + $20M, `paid` cells on the rows).
- **Later fires.** From C121 every hood differs between the runs (largest: Sentiment 0.08, RetailVitality 2.97, NightlifeProfile 0.29) — the first landing shifts the Cycle's random draws and the two runs part ways, so a hood-level difference after C120 is the mold plus that. What stays clean is what has no draw in it: Laurel SchoolQualityIndex +0.05, +0.10, +0.15 over three fires; the treasury gap, −$21M at every fire (charged once). A mold's Sentiment line (0.03–0.08) is the same size as the run-to-run random spread by the second fire; RetailVitality and NightlifeProfile show no mold at all (M11).
- **The run's end.** INIT-901 (run 3) landed at strength 1, 0.733, 0.467 and went `resolved` at C122. The 14 old rows are equal to the control's in every column at every fire.
- **The floor, real seats** (`run-floor-e2e.out`, the question asked: `floor-e2e-ballot-prompt.txt`). One planted D2 proposal, "Downtown Lantern Night", event. Dry tick: no call, no write. Apply: nine calls, nine ballots on the first pass — D1 D2 D3 D4 D5 D9 YES, D6 D7 D8 NO, each with its sentence; the tab gained `Ballots` / `Mold`; INIT-016 minted `pending-vote` for C120; the week's record marked. Second apply: no call, no write. C120: "Passed 6-3", the roll call equal to the ballots. C121: `APPROPRIATION −1000000 INIT-016 "motion funded in full"`.
- **Read in the seats' answers (his to weigh):** the three NO votes are the reform bloc's, and each asks for paperwork the sim does not have — "cost-recovery plan", "audit controls", "operational documentation, traffic impact assessments". That is in their persona files, not the floor's question.
- **Not on the bench:** `d3343fd4c` (a motion unpaid on a later fire is charged then) — no assertion, no run. The abstain rule and the part-funded re-fire are on the bench code (`a44ad3a77`) and under the motion suite, but no bench case exercised them. Not run: injected clerk FAIL, low treasury, pre-flight with a motion in each Status.

**Builder rulings on the bench read, 2026-12-01 (verbatim).** On the seven calls put to him:
1. Mold sizes: "I think the Iniative should matter , and night event is likely easy to pass but a new school, doctors office, etc would have a longer lasting mood ."
2. The hood retail / nightlife fix (M11): "Build it ,"
3. Money (M12): "I'm not sure the answer here , rn I don't think the treasury is deducting city services , and we likely don't have each districts broken out on expenses vs budget , so not sure if we need that or something easier exists"
4. The floor switched on (a new question to the nine seats, a new menu in their packs): "ok"
5. A failed motion's mood drag reaching the hood's businesses: "keep"
6. The mayor cannot propose a motion: "If that's by your design , I'll allow your vision on it and the mayors role."
7. A motion short of ballots waiting forever: "set an number of weeks before it dies"

The aim, verbatim: "Ultimately we are looking to find a happy medium of how the council crons will try to "grow" the districts, meet their constituents needs and be held accountable, so the bump , the drag and trying to improve their approval rating to keep their seat . So to put it on the builder 4th wall side , I pay for 9 districts, a mayor , and x amount of workers to wake up and run my world , if they don't their approval rating should fall , part of this is their crons haven't been rewritten yet as well ,"

Also 2026-12-01: "Let's move the test guard to the pause folder for now so you can work on this over night" — `.claude/hooks/test-guard.sh` moved to `.claude/hooks/guards-off-2026-12-01/`; it goes back on his word.

What follows from them (engine-sheet's build list, M13–M17):
- **M13 — molds that matter.** Bigger and longer for the things a district keeps (school, a clinic, housing, a building); the night event stays small, short and cheap. A `clinic` mold joins the six. Numbers on World_Config, shown to him as a table before live.
- **M14 — a motion short of ballots dies** after a set number of Cycles on the floor (`civicMotionFloorCycles` on World_Config).
- **M15 — money, the easy version.** One city treasury, no district books. A seat is shown the balance when it proposes and when it votes; a motion that wins the count and the city cannot pay for fails as unfunded. Nothing recurring is added (a city-services draw is his to ask for).
- **M11 — built** (ruling 2).
- **M16 — accountability.** A seat's approval moves with what it did: the bump and the drag its motions put on its own district, and a fall when it does not show — no ballot cast, nothing proposed. Plan by an Opus agent first (the approval engine and the seat crons, read end to end).
- **M17 — the seat crons rewritten** for this council (weekday wake, the hearing, the persona files that ask for filings and audits). Drafted and proven off live; live on his word.

**Built 2026-12-01 on the rulings (engine-sheet). Nothing of it is on PROD; the floor switch is 0.**
- **M13 M14 M15 — `c54c4081d`.** Mold seeds re-sized against the live record (a hood's Sentiment moves a median 0.09 a Cycle on its own, p75 0.18, C108–C118, 220 hood-weeks; the first table's mood lines sat under that). The table as seeded:

| Mold | Cost | Runs | Each Cycle on its hoods at full strength (fades to 20% by the run's end) |
|---|---|---|---|
| event | $1M | 3 | nightlife +0.08, retail +0.05, mood +0.06, foot traffic +0.05 (unchanged — small, short, cheap) |
| park | $10M | 12 | public spaces +0.10, mood +0.08, community engagement +0.05 |
| shopping | $15M | 12 | retail +0.12, foot traffic +0.05, mood +0.05 |
| school | $20M | 16 | mood +0.10, community engagement +0.06, school quality +0.05 |
| clinic (new) | $25M | 16 | health 0.6 (illness relief), mood +0.10, community engagement +0.04 |
| housing | $40M | 16 | mood +0.10, community engagement +0.06 |
| building | $80M | 20 | retail +0.08, foot traffic +0.06, nightlife +0.04, mood +0.06 |

  - A fail lands the same set × −0.6 (`civicMoldFailFactor`), health never.
  - **What the school line does past its numbers** (`updateNeighborhoodDemographics.js:735-751`, read 12-01): any positive school-quality effect raises that hood's school Funding 2% a Cycle (`schoolFundingInitiativePct`), a stock that stays — 16 Cycles is +37% (13,000 → 17,800; the city's hoods sit 11,000–15,000 today), and quality is pulled toward the funding level. Quality itself moves at most `schoolDriftStep` 0.1 a Cycle whatever the mold says. The school is the lasting mold already; its run length is the funding lever. His to weigh.
  - **clinic**: `health` goes to `S.initiativeHealthRelief` (the map a delivering health program uses; `illnessInitiativeRelief` 0.25 × intensity off the hood's expected sick count; the strongest in a hood wins).
  - **M14**: `civicMotionFloorCycles` 6. Past it without a vote → `resolved`, Outcome `LAPSED`, ballots kept, nothing lands.
  - **M15**: one money line to the seats (ballot question, propose menu). **No vote-time money check is built**, and none was ruled: a motion the city cannot pay in full already lands at the share paid (`treasuryDraw_`). The M15 line in the list above ("fails as unfunded") is not what was built. A weekly city-services draw does not exist in the engine (M12 §1.2: two kinds of row take money out); adding one is his call.
- **A pass is news once — `3b7c85886`.** Found on the bench log: a failed motion's negative mood drags every business in its hood each Cycle of its run (`applyBusinessDynamics.js:737-738, 439`, engine.250 "negatives are conditions", `bizInitiativeStallDrag` 0.5 — the size of the drag he ruled to keep: unfaded, 12 Cycles for a failed park), while a pass gave businesses nothing. The first landing fire of a pass now counts as the hood's `advanced` event (engine.250 "positives are events, paid once").
- **M11 — `22acf8adc`.** A hood's RetailVitality / NightlifeProfile take a factor from the hood's own dynamics. Off until `hoodOwnRampStartCycle` is set (his pace call; seeded ramp 4 Cycles). Departs from the Opus plan on one point (the writer's First Friday / game-week nightlife lifts keep their sizes; the dynamics' share is divided out), in the commit message.

- **M16 — `16c655dba`. A seat's approval follows what it did on the floor; every size seeded 0.** Narrower than the Opus report (no worker-office pass, no YES-voter credit, the 40 / 30 lines and the old rows' charges untouched, no reason shown to a seat — that is a prompt change).
  - The proposer: `approvalMotionPassed` the fire its motion passes, `approvalMotionFailed` the fire it fails, `approvalMotionLanding` each fire it lands at `approvalMotionLandingFloor` strength or more (+ for a pass, − for a fail; read from `S.civicMotionLanded`, what Phase 2 applied that fire, the share paid included).
  - Not showing, summed and capped at `approvalAbsenceCap`: `approvalNoBallot` per motion dated for the fire the seat cast nothing on (council; an abstention is a ballot); `approvalIdle` when a council seat has brought nothing in `approvalIdleCycles` and has nothing on the floor or landing (read only from `approvalIdleFromCycle` + that many Cycles); `approvalNoShow` for a Cycle with no CIVIC row on Reflection_Intake on any Central day but Sunday (council and the Mayor — the Sunday sitting seats everyone, so it cannot tell who worked the week).
  - Known edges: a wake whose page write failed leaves no row and reads as a no-show; a Sunday sitting that ran past midnight Central would read as a working day; the Mayor has no ballot and no idle term (she proposes nothing — ruling 6).
  - The report's sizes (2 / 1 / 1 / 0.5 / 2 / 1 over 4 / 2, cap 4) are the bench's; live sizes are his.
- **M18 — `5e46e8185`. Housing and building reach what they name; in no seed.** Mold text may carry `housing=<points>` (off the hood's HousingPressure each fire of the run, fading; one writer still) and `business=<pp>` (on the resting growth level of the hood's businesses that follow their hood). Both on a pass only. The report's sizes — `housing=1.5`, `business=2` — and pass-only are his calls; until a mold row names a channel nothing changes.
- **The drag he kept, sized from the code** (`applyBusinessDynamics.js:437-439`, `bizInitiativeStallDrag` 0.5 × `bizEventShockScale` 1): every business in a hood whose initiative mood is negative loses half a point of Growth_Rate each Cycle, unfaded, for the failed motion's whole run (park 12, school / clinic / housing 16, building 20); a pass gives one point once. The hood pull closes a fifth of the gap back each Cycle (the Opus report's algebra: settles near −2.5pp; not measured on the bench — the snaps of the first two rounds carry no Business_Ledger; `read5.js` does).

**Builder rulings on the morning report, 2026-12-01 (verbatim):**
- The mold table: "Your preliminary molds are numbers are fine".
- The Mayor's slide and the old rows: "the mayors slide on the existing just needs to see those close out , as it may be work to take on next as to how the existing Iniatives ride out to close within the new set up. How funds like Baylight reduce giving what all we have populated in that hood now, world-view shows a mostly built hood , so it's just window dressing on that."
- The seats: "Yes the seats/crons , project voices need to be rewritten to fit new wake models and council needs to be repurposed to be directed but not puppeted".
- Not answered yet: the accountability sizes (M16), housing 1.5 / building 2 (M18), when the hood retail read starts (M11), a spend unlock for a real nine-seat run.
- What follows from them (engine-sheet's reading): the mold seeds stand as the first live values; **M19 — the old rows ride out to a close** (the fourteen rows on the tracker today: how each ends under motions, what is left of a fund like Baylight's against a hood that reads mostly built — results from the code and the sheet to him first, his calls after); **M17 — the seat, cron and project-voice rewrite** is wanted, to the new wake models, directed and not puppeted; the floor opens with the rewritten seats, not before.

**M17 — what "the new wake models" already are (read 2026-12-01, before any seat file is touched):**
- The wake model he approved is the worker template, ADR-0019 (`docs/adr/0019-worker-wakes-on-the-worker-template.md`, on for the police chief 2026-11-14): who the person is off the sheet, the whole of their own records, their tools described, memory gathered, the statement whole; **no written persona file, no output form, no "how you decide" lines** ("acted out as orders in every run that carried one"). 2026-11-16: a job sentence and a task line are needed ("puppeting means putting words in their mouth and telling them what to say, it doesnt mean telling them what to do") — today's "directed but not puppeted" is the same line.
- A council seat template was built twice before on Mobley (D9) and removed on his word (sessions of 2026-11-15 / 11-16, the session record in Supermemory): "a NEW BLANK template (who he is, his job, his tools) built like the police chief; nothing existing running applies" — no old pack, no persona file; the first try "still puppets — data is old pack selection, build-written lines interpret"; the second was built and run unapproved and deleted. ROLLOUT `civic.50` holds the same subject: "Design is the builder's; plan at pickup".
- So the Opus report's Part B drafts (rewritten LENS / RULES / IDENTITY text, "How you vote" lines) are **set aside**: they are written persona and decision lines, the thing ADR-0019 rejected. Kept from that report: its facts (B1–B3: what a seat is told today, where the paperwork loop is fed — the old rows' "On the calendar" / "Where it stands" text, the wall, the Mayor's agenda, the directive's `Acceptance` field) and B5 (what goes dead once motions run).
- M17 is therefore a seat template on the worker pattern with a seat's fill — who they are off the sheet and the dials; their district's records; the city's balance; their tools (bring a motion of a kind, cast a ballot, ask a worker); their own record on the floor and what it did — and the project voices and the Mayor on the same pattern. **Nothing is built or run before he has the fill in front of him** (his word at pickup; a trial wake is a paid call and needs his unlock). M19 comes first where they meet: the old rows are what feeds the paperwork into a seat's week.

**Builder ruling, 2026-12-01, on what ends when a row closes (verbatim) — M20:**

> "Thats the question , some initiatives will be short lived , some will become ever present , OARI is program that code is showing to have success and the citizens reactions to it are positive, so as its currently live it becomes added to a city expense , district expense. Items like Baylight is being built and adds bumps while in that but once done it's a entire hood, it's on the map and lived in, health center went into the business ledger once completed . So the ledger will need to know what it's providing the sim , for how long ,etc. if they are trying to add a park it's not just a line of code , it's going into the hood , and being built in world-view. So the approval of these are quite literally altering the landscape, not just a cute vote game with bumps and drags"

Read before the planner's second pass (2026-12-01):
- The three offices on Business_Ledger (BIZ-00094, -00095, -00097) were written once by a script (`d37bb7cfe`, S334). The engine has the `BizID` link column and a legacy backfill (`civicInitiativeEngine.js:3716-3860`, "future mints write BizID themselves") and no mint. "Went into the business ledger once completed" is the gap, not existing code.
- The map page draws a hood from the beat dump: Business_Ledger rows by hood, active Community_Programs rows (with `Place_Kind`), active Cultural_Ledger rows, and tracker rows on the streets they name, at their own office when `BizID` is a business there (`world-view/build.js:32, 719-743`). A place on a ledger is a place on the map.
- The treasury holds no recurring expense entry of any kind — OPENING, PREFUNDED, APPROPRIATION, REVENUE only. His line of 2026-12-01 ("I don't think the treasury is deducting city services") holds.
- Planner resumed on four gaps (a pass ends as a standing thing; a place gets a ledger row in its hood; a standing thing is charged every Cycle, tagged by district; the record says what it gives and for how long), fenced to the existing `Stage` and ledgers, no paperwork phases, no district budgets, new facts in new World_Config keys. Report: `output/engine-sheet/2026-11-30-c51m/opus-plan-a-pass-leaves-a-thing.md`.

Builder, 2026-12-01, a second line (verbatim): "The Oari vans are in chaos cars , appear on world-view , it's an active element of how the sim operates"
- Checked: `oari_van` is a chaos-car vehicle tied to `INIT-002` (`utilities/chaosCarsConfig.js:218`); it runs only in the hoods that row names and only while the row's phase word has intensity above 0 (`careJusticeService.js:78-128`, `chaosCarsEngine.js:418`); the map draws the week's chaos rows (`world-view/build.js:559`). The vans hang on one phase word: `stalled` on INIT-002 — from the stall clock or the Mayor's gavel — takes them out of the city. A standing thing must not read a word that can stall. Sent to the planner.

**M20 — the planner's second report filed 2026-12-01: `output/engine-sheet/2026-11-30-c51m/opus-plan-a-pass-leaves-a-thing.md` (claims until checked at the build; three checked below). Not built.**
- Shape: a passed motion builds for its mold's run (the bump as built), then **stands up** — tracker `Stage` = `Standing`, a ledger row appended by Phase-10 intent, `BizID` linking the two — and from then on gives a steady share of its set every Cycle and is charged to the one city balance, the line tagged with its district. An event never stands; a failed motion builds nothing.
- Where each kind stands: school, clinic, shopping, building → a Business_Ledger row (the map draws it as a building on its street; a linked Standing row already gets two tracked hires); park → a Community_Programs row (`Place_Kind` park). **No reader today:** no ledger carries housing units; no citizen line asks to happen at a park; the map has no park drawing; a standing school must drop its school-quality line (any positive value raises that hood's Funding 2% a Cycle without end).
- A standing thing reads its `Stage`, not a phase word that can stall: one predicate and one "last good phase" value used by the hood effects, the fund's grants, the running-cost spend, the clinic's illness relief, the OARI vans and approval; the stall clock and upkeep decay skip a standing row; the Sunday gate refuses a phase write to one. Upkeep is paid in the city's money, not a seat's weekly stamp — this supersedes civic.38's "delivered is not forever" for standing things (his call).
- Money: the four old programs cost $1,067,308 a Cycle ($55.5M a year) against about $361M a year of income ($354.5M as one tax-day lump, about $0.13M a week besides). Solvent in every case worked; what bites is the build cost at the vote.
- Baylight: done = the first franchise plays there (the engine's own signal, `sportsHasOpenedBaylight_`); the hood is what it leaves.
- Switches: `civicStandStartCycle` 0 = off, `civicStandStrength` 0.2, six `civicMoldStand_<kind>` rows (new keys — the seven mold rows are untouched); the nine rows that left nothing close under their own `civicLegacyCloseStartCycle`.
- Checked at the line: (a) the weekly running cost is the existing arithmetic — `planInitiativeSpend_` (`applyInitiativeImplementationEffects.js:1019-1045`): total × (1 − capital share, only for a built thing) ÷ operating weeks — OARI 12.5M ÷ 52 = 240,384.62, the clinic 45M × 0.4 ÷ 52 = 346,153.85, Tenant Defense 4.2M ÷ 52 = 80,769.23; today it comes out of the row's own money and never reaches City_Treasury. (b) The engine's business append and id allocator exist (`generationalWealthEngine.js:3262-3310`, `bizIdHighWater`). (c) A linked, approved-stage row with blank `OpenTrackedSlots` gets the `civicOpenSlots` value (`civicInitiativeEngine.js:3865-3882`).
- His calls (recommendation first): which kinds stand (park, school, clinic, shopping, building; event never; housing waits for homes on a ledger; a `program` kind only if seats may start services); upkeep by city money, not seat work; steady strength 0.2; the city pays upkeep for public places only — shops and buildings pay their way through business tax; old rows spend their own money first, then the city pays; Baylight closes when the first franchise opens.

**M20 — the build spec, 2026-12-01 (the report's design with three holes closed after the advisor's read; code calls are mine, sim calls marked his). Three stacked candidates, each behind `civicStandStartCycle` 0 = off.**

His words already answer four of the report's six calls:
- Which kinds stand — "some initiatives will be short lived , some will become ever present"; "if they are trying to add a park … it's going into the hood , and being built in world-view"; ruling 1 of the morning ("a new school, doctors office, etc would have a longer lasting mood"); "health center went into the business ledger once completed". So: event short-lived; park, school, clinic, shopping, building stand.
- Who pays — "it becomes added to a city expense , district expense": a weekly line on the one city balance, tagged with its district.
- Baylight — "being built and adds bumps while in that but once done it's a entire hood, it's on the map and lived in": it closes the fire the first franchise plays there; the hood is what it leaves.
- The record — "the ledger will need to know what it's providing the sim , for how long": each kind's stand row on World_Config states it; the tracker row carries one line at stand-up.

Holes closed:
1. **When the city cannot pay.** Each fire pays standing upkeep first (oldest standing first), then new builds. A short week pays a share and the thing gives that share that week — the rule a short-funded motion already follows (`mFunded`). The balance never goes below 0. An old row spends its own money first (the spend that exists), then the city pays.
2. **His 2026-09-21 rulings stay** (`docs/plans/2026-09-19-civic-wake-game-loop.md` §Rulings (c), (d): "Upkeep through work erodes a delivered service … grace 6 cycles, decay 0.15 per cycle, floor 0.3"; "Project directors' work counts as tending"). The report's "tend off for standing rows" is **not** taken. What changes: a standing thing is no longer stamped `stalled` — neglect weakens it to the floor, it does not leave the city — and no reader takes a failing word from its phase cell (the vans, the clinic's relief, the fund's grants, the spend, the hood effects). The −2 a Cycle on its owner for a stall ends with the stamp; a weakened service reaches approval through its district's mood, and a seat not working is M16's.
3. **No blanket share.** A standing thing gives exactly the channels its `civicMoldStand_<kind>` row states. Shops and a building state none: their Business_Ledger row is the effect (employer depth into the hood's retail band, the hood's own retail read of M11, business tax, hires). Park, school and clinic state a small steady set where no ledger reader exists (public space and engagement; the clinic's illness relief). The school states no school quality — that reader adds 2% to Funding every Cycle it sees a positive value.

His two calls left: what a housing pass leaves (no ledger holds homes); whether a seat may start a program like OARI (an eighth kind that stands at once).

Order: **(1)** a standing row reads its Stage, not a failing phase word — the vans, relief, grants, spend, hood effects, the stall clock, approval, and the Sunday gate's phase write (Node, gated on the same dial); **(2)** the weekly charge; **(3)** the stand-up and the ledger row. Bench proof of (1): INIT-002 with a planted `stalled` still deploys vans; off = today's world.

What it changes: a passed motion as built is a fading bump that ends in `resolved`. He rules that a pass leaves a thing in the world — a program that stays and is paid for every Cycle, or a place that is built, goes on the ledger, stands in its hood and is drawn on the map — and that the record says what it gives the sim and for how long. M19 (the old rows) is the same question from the other end: OARI, the health center and Baylight are the first three such things.

**Before a PROD push of the fourth candidate, checked 2026-12-01 (advisor):**
- Whole tree against stage 96 (`ea0ab4d14`): nine engine files differ and they are the nine `bench-push5.sh` carries; `lib/civicMolds.js` is outside clasp (`.claspignore lib/**`); no other lane has committed engine code since; nothing dirty in the engine dirs.
- A seat sees nothing new with `civicMotionsOn` 0 once mold rows exist: the mold menu and the treasury line sit inside `moldCfg.on` (`buildCivicOfficeSlice.js:1235`); the fold's motion test and the move gate's mold branch read the same flag (`cron-civic-run.js:3272, 3123`); the tick runs the floor only at 1 (`:4666`); the motions block prints only when a motion row exists (`buildCivicOfficeSlice.js:936`).
- `node scripts/preMortemScan.js` on the candidate: CRITICAL none, SAFE TO RUN (the two long-standing off-path warnings).
- The floor adds `Ballots` and `Mold` to the tracker itself when absent (`civicFloor.js:240`); `Type`, `ProposingOffice`, `ProposedCycle` are on the bench control's tracker after a plain fire. The first live motion has its columns.
- M17's subject already has a row: ROLLOUT `civic.50` ("Council seats act beyond initiatives … Design is the builder's; plan at pickup").

**M19 — the old rows ride out: Opus report filed 2026-12-01, `output/engine-sheet/2026-11-30-c51m/opus-plan-old-rows-ride-out.md` (claims until checked at the build).**
- Checked against the bench tracker (`snap-m13-control-4.json`): the four rows charging "chose fail (−2)" each fire are the four whose phase reads `stalled` — INIT-003, -007, -008, -013; the Tenant Defense Fund reads $4.2M / $3.72M left; Baylight $2.1B / $2.1B, never drawn.
- Its main finding: closing a row by Status changes nothing for approval or the hood effects today — those two read the phase word alone; only the Phase-5 initiative step honours `resolved`. No existing value is inert at every reader.
- Its projection, NOT verified past the bench's four fires: left alone the Mayor is under 30 near C124.
- Recommended mechanism: two World_Config dials seeded off (a start Cycle, a ride-out length); from the start fire the never-voted rows close `resolved` / LAPSED, the six voted rows ride out four fires fading and close `resolved` with their outcome kept, every old row stops counting toward approval, and Phase 5, Phase 2, approval, the OARI read and the Node-side readers all honour `resolved`; unspent money returns only where the treasury paid it (Tenant Defense, about $3.7M).
- Nine calls for him, in the report's last section. Not built.
- Two load-bearing claims checked at the line, 2026-12-01: (a) approval scores an old row by its phase word alone — `status` is read into the row (`updateCivicApprovalRatings.js:639`) and never consulted; `classifyInitiativeMotion_` takes the phase, the next-action Cycle and the stage. (b) `stalled` has two writers: the engine's stall clock on a voted row with a Stage (`civicInitiativeEngine.js:4818`) and the Sunday chain, where the Mayor's gavel stamps a phase from the 20-word list that holds `stalled` (`cron-civic-run.js:1584-1642`). So a close built in the engine alone can be re-opened from the Node side the same Sunday: the tracker apply has to refuse a phase on a closed row, behind the same dial, with the packs proven identical while it is off.
- Sequencing (advisor): fourteen rows closed with the floor still shut and the old seat files still running is a paid Sunday hearing over an empty board. The close starts with the floor and the seat template (M17 / `civic.50`), not ahead of them. The clock that matters is 40, not 30 — a challenger named under 40 stays named; the bench path crosses at C122; Sunday's live C119 figure says whether live follows the bench.
- **Overruled by M20 the same day:** the report's "services stop at close", its four-fire fade to closed for a row that left something in the world, and the return of Tenant Defense's unspent money (that row does not close). Five rows left something and stay as standing things — INIT-001, -002, -005, -006 Baylight, -010. The nine that left nothing may still close; the four charging the Mayor (003, 007, 008, 013) are all among those nine.
- Taken as code calls (no fork for him), for the nine: an unvoted row lapses as a motion lapses; no approval for closing. His two (the first now answered by M20): what citizens feel ending when a row closes (the response vans, the Temescal clinic's illness relief, the West Oakland grants), and when the close starts against the floor.

**Bench, third candidate `3b7c85886` — M11 and "a pass is news" (2026-12-01; `run-m11-{off,on,onmotions}.out`, `snap-m11-*.json`, `log-m11-*.txt`, `compare4.js` / `compare4.out`).** Stage 96 + seven files, pull-back byte-identical; three runs from a live C118 sync, four fires each, all PASS (checkpointed fires resumed — engine.95 notes only).
- **Off = the old world.** No `hoodOwnRampStartCycle`, no motions: every hood cell, demographics row, approval and the treasury equal the second round's control (`snap-m13-control-N`) at all four fires.
- **On (full weight from fire 1), against off, fire 1:** each hood's RetailVitality moves by the factor the writer logged — West Oakland ×1.228 (logged 1.226), Jack London ×1.223 (1.224), Downtown ×1.185 (1.187), Uptown ×1.138, Grand Lake ×0.916, Ivy Hill ×0.910, East Oakland ×0.883 (0.88). Mood, event draw, approvals and the treasury unchanged. City retail summed 239.3 → 244.8 (+2.3%: the factor averages 1 across hoods, and the hoods above 1 are the large ones).
  - Six hoods land under their factor (Dimond ×0.876 against 0.917, Laurel, Brooklyn, San Antonio, Glenview, Chinatown). Traced: the writer adds the carried chaos residual and the week's pulse to retail **after** the factor (`v3NeighborhoodWriter.js:550, 562`), and those hoods carry a negative one — live `Carry_Forward_Store` C118: Dimond −3.94, Laurel −1.52, Brooklyn −1.23, San Antonio −1.01 (×0.85 a Cycle). Solving the two runs for the additive part gives Dimond −3.25, Laurel −1.2, Brooklyn −0.9, San Antonio −0.9. Not new with M11; noted for the gap log (Dimond's retail of 6.5 is 9.8 less a 3.3 residual).
  - **Steady, no runaway:** logged retail factors over fires 1–3 stay in 0.88–1.27 with mean 1.000 (West Oakland 1.226 / 1.252 / 1.266, Downtown 1.187 / 1.197 / 1.174, Dimond 0.917 / 0.925 / 0.92).
- **On, with motions (shopping passes on Dimond), against on without, first landing fire C120 — the draw-free line is the logged factor:** Dimond retail 0.925 → 1.007 (+8.9%; +11.7% and +11.5% the next two fires), Rockridge (event) retail 1.008 → 1.033 and nightlife 0.994 → 1.061. Every other hood's factor falls about 0.005: a hood is read against the hood mean, so one hood's gain is a half-percent off each of the rest. Clinic and school lines as in the second round (Fruitvale sick 100 against 102; Laurel school +0.05, funding +260).
- **A pass is news once:** "initiative lift 51 / drag 10" at C120 (the four passed hoods' 12 + 11 + 12 + 16 businesses), "lift 0" at C121 and C122.
- **What the bump costs the read:** with it, the two runs part on the dice one fire earlier — at the first landing fire itself (draws 37,018 against 37,333 at C120; "63 in distress" against 71 in business dynamics, then different draws after it). Hood cells written after Phase 5 at that fire carry dice as well as the mold (Dimond Sentiment +0.000, 17 other hoods differ), and the treasury gap is −$64.26M, not −$61M: $3.26M of property tax from two fewer owner households, a dice difference. Lines computed before business dynamics, or logged, stay exact.

**Bench, second candidate `c54c4081d` (2026-12-01; `run-m13-control.out`, `run-m13-motions.out`, `snap-m13-*.json`, `log-m13-*.txt`, `compare3.js`).** Stage 96 + five files, pull-back byte-identical; both runs from a live C118 sync, four fires each, all PASS (one fire in each run checkpointed at the commit boundary and resumed — engine.95, two note rows each, Engine_Errors 10 → 12 in both).
- **No motions on the tracker = nothing changes.** The control equals the first candidate's control (`snap-control-N.json`) in every hood cell, every approval and the treasury at all four fires.
- **The count** (C119): 5-4 passed, 4-5 failed, 9-0 passed, 7-2 passed, four ballots not held.
- **First landing (C120), against the control:** Laurel Sentiment +0.10, SchoolQualityIndex +0.05, Funding +260 (school); Fruitvale Sentiment +0.10, Sick 100 against 102 (clinic, "health relief … intensity 0.6"); Rockridge Sentiment +0.07 (event); Glenview Sentiment −0.05, RetailVitality −0.04 (park failed); Dimond 0. Treasury −$46,000,000 ($1M + $20M + $25M). Five other hoods moved Sentiment by 0.01 (the city's mean mood rose 0.01 — the one city path, by design).
- **Why the runs part after that (traced; the first read said "random draws" without checking).** Fires 1 and 2 use the same number of draws in both runs (36,926; 37,169) and every log line is equal but the motions' own. The city mood carrier opens fire 3 at 0.09 against 0.08, and fire 3 uses 39,063 draws against 39,335: from there the two runs are on different dice. A hood-level difference after the first landing fire is the mold plus that; the draw-free lines stay readable — Laurel SchoolQualityIndex +0.05 / +0.10 / +0.16 and Funding +260 / +525 / +796; Fruitvale Sick −2 / −6 / −10; the treasury gap.
- **The lapse:** INIT-903 (proposed four Cycles back, four ballots) went `resolved` / `LAPSED` at C121 — "off the floor without a vote — 4 ballot(s) cast in 7 Cycles, 5 needed", ballots kept, nothing landed on Dimond.
- **The event's run:** strength 1 / 0.733 / 0.467, `resolved` at C122. The 14 old rows equal the control's throughout; approvals equal at every fire.
- **Seen on the same logs, outside this cut:** the Mayor's approval runs 66 → 56 → 48 → 41 → 35 in the control and the motions run alike (live C118 was 77 → 66): three to four old rows score "chose fail (−2)" every Cycle on top of the level move. At 35 the engine named a challenger (C122, "CAMPAIGN Priyanka Raman vs Avery Santana"); under 30 the challenger takes the seat that fire (`updateCivicApprovalRatings.js`, 40 / 30 constants). The bench has no seat doing its week, so live may differ; his to know before C119.
- **Not on the bench:** `22acf8adc` (M11) and `3b7c85886` (a pass is news) — the M11 round is the next run (`run4.sh`: off / on / on with motions).

**Two more Opus reports filed 2026-12-01 (claims until checked at the build):**
- `output/engine-sheet/2026-11-30-c51m/opus-plan-accountability-and-crons.md` — M16 (a seat's approval follows what it did: twelve dials seeded 0) and M17 (the seat files and prompts rewritten, drafts). Ten calls for him (C1–C10).
- `output/engine-sheet/2026-11-30-c51m/opus-plan-housing-and-building-molds.md` — the housing mold reaches nothing a household feels and the building mold nothing a business feels. Recommends a `housing` channel (eases HousingPressure, 1.5 a Cycle, pass-only) and a `business` channel (+2pp resting growth for the hood's businesses, pass-only). Five calls for him. Also found: household moves never reach HousingPressure (a dead link, its own row).

**M12 — money and the council (builder 2026-11-30: "send an opus agent out to get you the economy budget and how the city will be able to approve things with money involved").** Report: `output/engine-sheet/2026-11-30-c51m/opus-plan-city-money.md` (Opus, read-only; its lines are claims until checked at the build). Checked here: the $5M weekly allocation ends for good once the first property-tax row lands (`applyInitiativeImplementationEffects.js:325-333, 1119`); the tax posts are `generationalWealthEngine.js:1950, 1962`. Its books: live C110–C118 balance $100M → $142.0M, about +$5.13M a Cycle; the bench's C120 was tax day — property tax $258.5M, business tax $96.0M — and after it the weekly allocation is gone, income about $0.13M a week plus the yearly lump (about $361M a year). No seat and not the mayor sees the treasury; no vote checks money. Folded (code only — no assertion added and nothing run, the test lock had closed): a passed motion unpaid on any fire of its run is charged then, and a fire with no readable treasury lands nothing for it and says so (it landed free). Owed with the unlock: the assertion in the motion suite (age 2, no money cells → charge) and the suite run. Not built, his calls first: the seats shown the money; what a winning motion the city cannot pay for does (its recommendation: fails as unfunded at the vote, lands nothing); a weekly business-tax cadence; the city taxing its own agencies; district shares. Status: plan filed.

**Not in this cut:** the 14 existing rows stay on the old path, the seven never-voted ones included (re-filing them as motions is his call, after M9); renewals; the weekday subject picker (still the seat's lowest hood); the note-writing layer and its checks; approval points for a pass or a fail; a pass leaving a place on the ledger.

Tasks 2–7 below are superseded by M1–M10 where they overlap (3, 5, 6 wholly; 2, 4, 7 in part) and stay listed until the builder strikes them.

## What runs today (read 2026-11-27)

| Fact | Source |
|---|---|
| Three state columns on one row: Status (proposed / active / pending-vote / passed / failed / delayed), ImplementationPhase (20 labels), Stage (Proposed / Funded / Standing / Delivering) | `civicInitiativeEngine.js:2193`, `cron-civic-run.js:1581`, `civicInitiativeEngine.js:3318` |
| City hall's Sunday writes may set ImplementationPhase, Status, VoteCycle, NextScheduledAction, NextActionCycle, MilestoneNotes | `applyTrackerUpdates.js:149-161` |
| The engine acts on the phase word: `stalled` blocks the stage ladder | `civicInitiativeEngine.js:3712` |
| A vote is scheduled only by a petition count (no threshold set for any domain) or a seat's call-vote move | `cron-civic-run.js:3411`, `:3510` |
| The engine rolls the vote; seats do not cast it | `civicInitiativeEngine.js:401-434` |
| Seat moves C113–C117: answer 45, work 34, canvass 7, propose 3, call-vote 2 | `output/cron-civic/moves/moves_c113..c117.jsonl` |
| Live: 7 passed, 7 proposed; 6 proposed rows carry no vote date; INIT-007, 008, 013 read `stalled` | live sheet |
| A `stalled` label on an unvoted row is not skipped: the hood-effects loop has no status gate before the phase intensity (−0.5), and approval scores it as failing | `applyInitiativeImplementationEffects.js:420-565`, `:162`; `updateCivicApprovalRatings.js:1139` |
| Delivering is measurable for health, transit, education only; `environment` is in no catalog | `civicInitiativeEngine.js:3336-3343` |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 0 | A `proposed` row whose VoteCycle is the fire votes at that fire (`civicInitiativeEngine.js`) | es | **LIVE PROD stage 96 @231** (2026-11-29): the dated vote (stage 92), then the vote path's four older faults; first live read C118: INIT-009 carries a vote |
| 1 | The take-out list: every running piece of civic machinery, one line each, in his definition or not. He marks what stays | es | map drafted 2026-11-30: `output/cityhall_takeout_map_c118.md` (a Sonnet read-only pass, every row with a file:line; its own unconfirmed list at the end). Checked by es against code and the C118 record: the vote is faction blocks + dice with no seat input (`civicInitiativeEngine.js:1251, 1322-1330, 1396-1501`); INIT-009's roll call records Crane, Ashford, Chen NO while their C118 hearing lines say Vote YES, and the hearing ran after the fire had voted; the fold takes work / propose only (`cron-civic-run.js:3314-3316`). The rest of the map is unchecked claims. His marks: not yet |
| 2 | City hall's writing loses the control cells: Status, ImplementationPhase, VoteCycle, NextActionCycle are written only by a proposal, a vote, and the engine after a pass. Notes stay open as color | es | phase half built (this commit): a Proposed row's phase moves only with a script-staged vote write; live at the next Sunday chain. Open: Status / VoteCycle / NextActionCycle, blank-Stage rows (INIT-003, 006, 007), the `stalled` already on INIT-008 and 013 |
| 3 | Cycle 1 propose → Cycle 2 vote, with no scheduling step: a proposal filed in Cycle N is voted at fire N+1. Petition count and call-vote come out | es | not started |
| 4 | A proposal says what suggests the need (district data) and what money pays for it; the voting seats see both | es | not started — shape is his |
| 5 | The council seats cast the vote, each on the need shown and its own persona and district data | es | not started — shape is his |
| 6 | Fail = dead: a failed row is closed and nothing re-opens it | es | not started |
| 7 | Pass = the next phases: paperwork / build / deploy, or stalled. The phase list after a pass shrinks to these | es | not started — which of today's 20 labels map to which is his |

## Acceptance

1. A row proposed in Cycle N carries a recorded nine-seat vote at N+1 and reads dead or passed at N+2 — proven by live fires.
2. No Sunday write from a model changes Status, ImplementationPhase or VoteCycle — proven by the apply log over one Sunday.
3. No row reads `stalled` before it has passed a vote — proven by a live readback.

## Open, his

- The seven live proposed rows: under task 3 each is voted at the first fire after it lands.
- What a passed initiative does in the world (the Delivering measure, the fund drain, the health center as a business) is not touched by this plan.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Task 0 diff | agy | `output/antigravity/2026-11-29-review-civic51-vote-at-its-date.md` | SHIP-WITH-FIXES; 0 on the candidate; F1–F3, F5 older faults → gap G-EC83; F4 bench read checked by eye |
| Motion build plan M1–M10 | agy | `output/antigravity/2026-11-30-review-civic51-motion-plan.md` | BUILD-WITH-CHANGES; 7 of 7 confirmed at the line and folded into §The build (M3, M4, M5, M9 changed; M7 + M8 replaced by the floor step) |
| Motion build, the built diff (re-read of the fold) | agy | `output/antigravity/2026-11-30-review-civic51-built-diff.md` | HOLD; 7 findings, each read at the line, all real. Folded: (1) the header add sent a 1-indexed column to a 0-indexed call — `Ballots` / `Mold` would have landed one column right with a blank between and mints written under the wrong header; now the first free column, header re-read, test grid honest. (2) a child area ("Old Oakland") passed the move gate and was refused by the floor; the floor folds it to its parent off the map's ChildAreas. (3) a switch turned off after the fire's dump left mold proposals with no taker; a closed floor tells each once. (4) the nine seats are asked at once (one timeout, not nine); the retry cap is 24 per seat per Cycle; an unreadable state file is started again from the tracker; a dry tick writes nothing. (5) engine: all nine cast and under five YES + NO → the vote is held on what was cast (it waited forever). (7) engine: a part-funded motion's first fire fired again lands at the part paid. Also: `scripts/civicMotion.test.js` runs the count and the landing from the engine files (the review found neither under a committed test). **Recorded, not fixed — (6):** a by-hand `--stage=close` or `applyTrackerUpdates.js --apply` run while a tick's floor is minting can hand out the same INIT id (the tick's own chain holds a lock the floor waits on; a by-hand run holds none). |
| Vote-path cut `f22a449b3` | agy | `output/antigravity/2026-11-29-rereview-civic51-vote-path-stops.md` | SHIP-WITH-FIXES; F1–F5 folded in `960ae4fae` (5 of 5); tests for the helpers not written |

### Agreed

### Needs proof

### New concepts

## Changelog

- 2026-11-29 (engine-sheet) — **LIVE PROD stage 96, @231** (on top of research-build's engine.372, stage 95): agy's pre-C118 read F2 (a RenewalVoteCycle the engine cannot read is named on Engine_Errors) and F3 (a pass without yes/no counts is not recorded, nothing throws). Three bench fires; the third PASS. The fund's weekly tranche still pays on a row this phase skips — the household engine's write.
- 2026-11-29 (engine-sheet) — **LIVE PROD stage 94, @229.** Builder (verbatim): "nothing should break a cycle run , my comment was that broken code is left running in my project since you can apply a way for it to pass, if the council is late on what they are due that is an in world consequence not an engine failure, im upset that my citizens cant do theri job based on the code being broken". Stage 93 stopped the whole initiatives phase on one unreadable cell — wrong, live 15:01 until this push, no fire ran on it. Now the one row is not processed and says so on Engine_Errors; every other initiative and the fire run. Bench: an overdue row and an unreadable row seeded in one week, both read right.
- 2026-11-29 (engine-sheet) — **Builder (verbatim), on what a late council costs:** "its literally coded to cost them ,dont assume shit on my project"; "the ruling is that intiatives need to clear 3 stages to deploy, nothing tracks  the paperwork or filings that use for their color". Read behind it: approval charges `silence` (owner −3, nearby −2 a Cycle) off NextActionCycle on a row with no Stage; a row with a Stage is `sitting`, 0 (`updateCivicApprovalRatings.js` classifyInitiativeMotion_). NextActionCycle is the paperwork clock — it goes on the Task 1 take-out list as not in his definition; no charge is to be built on it for staged rows. What a late vote costs is read from the three stages only.
- 2026-11-29 (engine-sheet) — **LIVE PROD stage 93, @228.** Builder (verbatim): "If those things are broke then they get fixed, stop letting the engine run with broken logic , I' don't give a shit that the engine \"won't fail \" that means nothing , the code fails the sim and the engine should crash on shit like that"; then "Not saying it needs to crash the engine in a run but I'm sick and tired of allowing bad code to ride cause you add tricks to bypass shit". Built (`f22a449b3`, fold `960ae4fae`): an overdue vote or override is held at the first fire that sees it (date rewritten, owed date in Notes); the ladder takes dates ahead only; Status / Type trimmed everywhere the file reads them; the veto roll gets the yes/no counts (its margin was NaN on every council pass); a `program` proposal is signed / vetoed / funded like any council bill; the Sunday write refuses a vote date that is not a later whole Cycle; an unreadable Status / VoteCycle / Type stops the initiatives phase with an Engine_Errors row naming the cell, the rest of the Cycle runs. **His, open:** an overdue vote is held late (my reading of "cycle 2 they vote"), not killed.
- 2026-11-29 (engine-sheet) — Read, a row that fails its vote (the bench shape: Status failed, Stage Proposed, phase vote-scheduled): the engine skips it at every later fire (`civicInitiativeEngine.js` status gate); hood effects read phase `vote-scheduled` at intensity 0; approval reads a staged row as `sitting`; the Sunday write filter holds a Proposed row's phase. Not read: whether a seat's work / answer / propose move still lands on a failed row at the Sunday chain — Task 6 is not built. First live failed or passed row: read its Sunday apply log.
- 2026-11-29 (engine-sheet) — **Task 0 LIVE PROD stage 92, @227.** Bench pair on live C117 syncs, the live row as the case: on stage 91 INIT-009 went proposed -> active with no vote; on the fix it was voted at C118 (bench roll: failed 4-5, nine seats once), the other 13 rows equal. agy read folded: nothing on the candidate. Its F1 is this plan's: a proposed row dated behind the fire still turns active and never votes — Task 3 replaces that ladder; what an overdue vote does is the builder's.
- 2026-11-27 (engine-sheet) — Task 2 phase half: `normalizeTrackerWrite` refuses a model-emitted phase on a Proposed row and stamps no vote date off a note; call-vote / petition staging still lands. Six shapes printed by hand; suites not run (test lock).
- 2026-11-27 (engine-sheet) — Corrected the live count to 7 passed / 7 proposed (the first write said 6 / 8). Read added: a `stalled` label on an unvoted row reaches hood effects and approval.
- 2026-11-27 (engine-sheet) — Plan opened as a record of the builder's three-stage definition; his 2026-11-27 words found no earlier record. The 2026-09-19 "3 stage gate" was built as post-vote stages on top of the 20-label admin layer, which stayed. Task 0 built, unbenched.
- 2026-11-30 (engine-sheet) — builder direction recorded verbatim; this plan is the one council job on one terminal. Inputs listed, not reconciled.
- 2026-11-30 (engine-sheet) — Task 1 map drafted to `output/cityhall_takeout_map_c118.md`; three of its claims checked at the line, the rest unchecked.
- 2026-11-30 (engine-sheet) — the dig written in (vote, timing, effects, proposals — each read at the line or in the C118 record) and the connected flow proposed with seven rulings for the builder. Nothing built.
- 2026-11-30 (engine-sheet) — builder's go to try the connected flow and his mold idea recorded verbatim; the two existing mold sets read (the vote-time one lands on the city, not the hood).
- 2026-11-30 (engine-sheet) — the motion build written as M1–M10 after reading every reader a new row would meet; mold channels corrected to seven.
- 2026-11-30 (engine-sheet) — M1 built (mold rows + reader, read by nothing yet). agy's plan read vetted 7 of 7 and folded; ballots move off the Sunday close to their own floor step.
- 2026-11-30 (engine-sheet) — M11 added: Opus plan for a hood's retail / nightlife reading the hood's own state, filed.
- 2026-11-30 (engine-sheet) — the floor (M2 + M7 + M8), the propose side (M6), the pack's motion list, the Node mold reader built; advisor's read folded into the floor; first seeded bench run counted the four test ballots as cast.
- 2026-11-30 (engine-sheet) — agy's read of the built diff: HOLD, 7 findings, 6 folded (two engine lines, four in the floor), 1 recorded.
- 2026-12-01 (engine-sheet) — M9 bench read written in: count exact, first landing exact against the control, floor end to end with the nine real seats (6-3). M12 filed.
- 2026-12-01 (engine-sheet) — builder rulings on the bench read recorded verbatim; M13–M17 listed.
- 2026-12-01 (engine-sheet) — changelog line owed from the M12 edit: M12 added (Opus report on the city's money; one engine line folded).
- 2026-12-01 (engine-sheet) — M13 M14 M15, M11 and the pass-is-news bump built; second candidate's bench written in (the runs' parting traced to the city mood carrier and the draw count); the two Opus reports pointed.
- 2026-12-01 (engine-sheet) — M16 (approval follows the floor, sizes 0) and M18 (housing / business channels, in no seed) built; the kept drag sized from the code. Third bench round scripted (`run5.sh`, `read5.js`, `bench-push5.sh`).
- 2026-12-01 (engine-sheet) — the builder's rulings on the morning report recorded (mold numbers fine; old rows to close out — M19; seats / crons / project voices to be rewritten — M17).
- 2026-12-01 (engine-sheet) — M17 re-based on ADR-0019 and the two removed seat templates (2026-11-15 / 11-16); the Opus report's persona drafts set aside, its facts kept.
- 2026-12-01 (engine-sheet) — M19 Opus report filed and pointed; three of its facts checked against the bench tracker.
- 2026-12-01 (engine-sheet) — third candidate's bench (M11 off / on / on with motions; a pass is news) written in; the six hoods under their factor traced to the carried chaos residual.
- 2026-12-01 (engine-sheet) — pre-push checks on the fourth candidate recorded (tree, seat pack gating, pre-mortem, floor columns); civic.50 named for M17; gap log G-EC91.
- 2026-12-01 (engine-sheet) — M19: approval-by-phase and the two writers of `stalled` checked at the line; sequencing with the floor; the nine calls cut to two.
- 2026-12-01 (engine-sheet) — builder ruling recorded verbatim: a pass alters the landscape (M20).
- 2026-12-01 (engine-sheet) — M20 reads recorded; the ride-out report's close of the five standing rows struck; planner resumed.
- 2026-12-01 (engine-sheet) — M20 planner report filed and pointed; three claims checked at the line.
- 2026-12-01 (engine-sheet) — M20 build spec: his words mapped to four of six calls; three holes closed (short money, the 09-21 upkeep rulings kept, stated channels per kind); order of three candidates.
