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

**Approved 2026-12-17:** all four shapes in §Shapes ruled.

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

## Shapes ruled (2026-12-17, the option texts approved)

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
- Her gavel MayoralAction is asked (`cron-civic-run.js:2754`) and dropped (`applyTrackerUpdates.js:149-163`). She can file `propose` today on the old categories (`cron-civic-run.js:3521-3539`); the mold branch, pack menu, `motionProposalTest`, `councilSeats`, `planFloor` hood check are council-only (`:3526`, `buildCivicOfficeSlice.js:1237`, `:3688`, `civicFloor.js:24-27, 53-64`).
- Purse: nothing caps floor spending; the only limit is the balance (`treasuryDraw_`, row order). The floor's money line informs only (`civicFloor.js:204-209`).
- Approval: M16 motion terms (`updateCivicApprovalRatings.js:123-129, 192-240`) all seeded 0 = off, so a seat's approval does not follow the floor today either. Her only motion term is no-show (`:230`).
- Visit: every candidate event is known only after Phase5-CareVisits (`godWorldEngine2.js:787` / `:2529`): `S.sportsWeek` cls TITLE, `S.heritage.businessesOpened`, `S.crimeVictims`, `S.generationalEvents` (Birth/Death), `S.careVisits`, `S.hospitalEvents`. A motion pass is not on S. Bonds already ran at `:776` (a shared moment pushed later steps nothing). Template: `crimeVictimEngine.js` (own `ctx.rngFor`, cell line + `queueAppendIntent_` log row with PlaceId / WithPopId). Lines need a graded dial tag or are dropped (`generateCivicModeEvents.js:483-489`). In-care citizens take no line naming them (care rule).
- Her role is matched by Title containing "mayor" (`generateCivicModeEvents.js:576`) — the two deputy mayors draw her pool. Key on MAYOR-01 / POP-00034.

**Shape (es, from the code).**
1. *Sign or veto* rides the floor. After fire K the floor sees `passed` motion rows with no MayoralAction and calls her once (the ballot-call pattern): each passed motion with its mold line, its district's numbers, the treasury. Her answer per motion: SIGN / VETO + why → MayoralAction, MayoralActionCycle (typed write, not the note checks). A failed call retries next tick; an unanswered motion waits like an unheld ballot. Engine: a passed motion lands only once signed or overridden; its run counts from that cycle. A veto puts the motion back on the floor for override ballots (new `OverrideBallots` column, the nine seats); at the next fire YES ≥ `civicMotionOverrideVotes` (seed 6) → lands; else closed `vetoed` → `resolved`. Approval: her terms mirror the proposer's — a signed motion's landing strength moves her, a veto overridden is a drag — sized on World_Config beside M16's.
2. *Purse* is part of the same weekly call: she sets the floor's spend for the week, an integer bounded 0..balance (a number outside it is refused and the call retried; a failed call leaves last week's purse). Stored on World_Config (`civicFloorPurse`, `civicFloorPurseCycle`), shown to the seats on their ballots. Engine: signed motions draw against the purse first-signed first; past the purse a motion is paid the share the purse still holds and lands scaled by it — the existing short-money rule (civic.51 plan, M20 spec hole 1), the purse standing in for the balance.
3. *Shows up where it happened* — a new engine pass right after Phase5-CareVisits, both entry points. Candidates from this Cycle's S fields (title week, a heritage opening, a violent crime victim, a birth, a death, a motion she signed — last read from the tracker). Chance per kind and a weekly cap on World_Config; its own `ctx.rngFor` stream. A visit writes her line and the met citizen's line (PlaceId, WithPopId) and steps or mints their bond directly (Bonds already ran). Lines are new ECL rows: agy drafts, es checks, the builder approves word for word. In-care citizens are not visited (care rule) unless he rules otherwise.
3b. *Visits — design (2026-12-17, the picture approved: games, community events, schools, top businesses; a brief, capped lift).* Supersedes 3's candidate list and slot.
   - **Slot.** `Phase7-MayorVisits`, right after `Phase7-CityEvents`, both entry points: this week's city events exist there (Phase 7), as do this week's games (`S.sportsWeek`, Phase 2) and faith events (`S.faithEvents.events`, Phase 4). Its own stream, `ctx.rngFor('mayor-visits:C<cycle>')`: no other pass's draws move. Switch `mayorVisitsOn` 0 → no draw, no write (PROD parity).
   - **She.** Civic_Office_Ledger MAYOR-01 PopId → her ledger row. Not drawn while her row is in care or custody (`careGroupOf_`).
   - **Venues, this week only.** game: a franchise in `S.sportsWeek` with `h > 0`, at its engine venue (Baylight once `S.baylightOpenings` names it, else the first legacy zone, `applySportsSeason.js:412`); community: each `S.cityEventDetails` entry and each faith event (`S.faithEvents.events`), at its hood; school: open Business_Ledger rows whose Sector says school / education / preschool / college (a school is visited only as a school); business: the top `mayorVisitTopBiz` open Business_Ledger rows by Annual_Revenue (`S.bizOpenIds`; a child area folds to its parent, City-wide is no venue), BIZ-00017 (her own employer) left out. A kind with no venue this week, or no approved words, is not drawn.
   - **Count.** `mayorVisitsPerCycle` (seed 2): each visit draws a kind (even odds among the kinds that can be drawn), then a venue of it; one visit per venue.
   - **Who she meets.** game: a tracked fan of that team (DialState fandom ≥ 60, the game-night rule) or a player/staff of the club (GAME clock, its employer); community: a resident of that hood (city event or faith service alike); school: a tracked employee of that school (a school with none: no one named; Oakland City Schools is City-wide, so its visit's hood is the met teacher's home hood); business: a tracked employee (EmployerBizId). Never someone in care or custody, never a minor, never her.
   - **The two lines.** Her page + her log row (PlaceId = the business/school id or the hood, WithPopId = them) and theirs (WithPopId = her). Words: ECL pools `mayorVisit.<kind>.mayor` and `mayorVisit.<kind>.met`, slot-free; agy drafts, es checks, the owner approves word for word. With no pool a kind is not drawn.
   - **Bond.** An active bond between them: intensity + `mayorVisitBondStep` (cap 10). None: `makeBond_` professional, origin `mayor-visit`, at `mayorVisitBondStart`. Phase10-Bonds saves the whole set (`saveRelationshipBonds_`, a master replace).
   - **The lift.** game / community: the hood pulse (`recordPulse_` kind `MayorVisit` = sentiment 2, attractiveness 1 — the Community line's size), this week only. school: `mayorVisitSchoolLift` (seed 0.05, a school mold's week) on the hood's school drift beside the standing-school lift, the next Cycle at full and the one after at half (carried in `previousCycleState.mayorVisitCarry`, one-Cycle-old gate as the approval bus). business: `mayorVisitBizPp` (seed 0.5) added to that business's event term the next Cycle (same carry), inside `bizEventCap`. School and business readers run before Phase 7, so their lift lands the week after the visit.
   - **Not built.** The heritage founder family: `S.cityEventDetails` does not carry the founder (`buildCityEvents.js:765`); a heritage event's visit meets a resident like any event.
4. *City-wide proposal* — her `propose` may name a mold; the five council-only gates take MAYOR-01; her hoods are any on the map; cost is the mold's per hood named. The nine ballot it like any motion; ProposingOffice MAYOR-01 gives her the proposer approval terms already built.

**Switch.** `civicMayorSignOn` (seed 0) + `civicMayorSignFromCycle`: a motion counted before the from-cycle lands as today, unsigned. The first two real motions (count C122) are not held by a gate that goes live under them.

**Run base.** Every motion read of VoteCycle moves to the landing start (MayoralActionCycle when signed, OverrideVoteCycle when overridden, VoteCycle when the switch is off): `planMotionEffect_` age, the one run check in `civicMotionStep_` (`:263`, stand-up and resolve) and `civicStandUp_` (`:245`, log), the stand-up, the M16 landing (`S.civicMotionLanded`).

**Checked 2026-12-17 (es).**
- MayoralAction readers: the Phase 2 motion branch `continue`s before the old charge (`treasuryIsVotedProgram_`); `legacyStageConversion` throws on an id with no ruling, so it never touches a motion; `initiativeVoted_` is read by the stage / renewal / clock gates, which a motion never reaches (`:600-615`).
- Live M16 sizes: all ten motion / no-show / idle approval keys are 0 — a seat's approval does not follow the floor today. Her approval terms built beside them at 0 do nothing until sized; the sizes are the same open item as M16's.
- Treasury, live after the C120 tax day: balance 505,807,096; molds cost 1M (event) to 80M (building) — a city-wide motion at cost × hoods is affordable for every mold but building at 17 hoods.
- Visit candidates on the live log C119–C120: 1 Death, 4 Care-Visit, 0 births, 0 named crime victims, 0 openings, no title week (early season). As picked, Task 3 would almost never fire.

**Open, his (one at a time):**
1. ~~A passed motion she never answers~~ — approved 2026-12-17: it lapses after the floor window (`civicMotionFloorCycles`, 6) as an unheld vote does; nothing lands (status `resolved`, Outcome LAPSED-UNSIGNED).
2. Task 3: which real events she goes to — ruled 2026-12-17: games, community events, schools, top businesses; her presence may give a brief boost (what it lifts, and how it fades, to be mapped from the code and shown before the build). The care rule keeps a citizen in hospital from lines naming them.

**Fold of agy's plan review (2026-12-17, BUILD-WITH-CHANGES, 7 findings, each checked at the line by es — all confirmed).**
- *Fire window (F3, also true today for ballots).* The floor's only fence is `chainLockHeld` + `cycleCount`; during an engine fire cycleCount stays K and Phase 5 rewrites the whole tracker rectangle (`civicInitiativeEngine.js:1126`), so a floor write mid-fire is lost or half-seen. Fix: the floor makes no write while `/run-cycle` holds the fire window for C+1 — `output/run-cycle/c<C+1>.json` has step 2 (pre-mortem) passed and step 3 (post-fire) not; it runs next hour. Covers ballots too. A fire outside `/run-cycle` stays unfenced (recorded).
- *Cycle convention (F3).* Signed in week C (after fire C): `MayoralActionCycle = C`, lands first at fire C+1 Phase 2 (age 1). Veto in week C: `Status = vetoed` and `OverrideVoteCycle = C+1` in one write — never one without the other (`civicTrackerUnreadable_` `:387-391`, `preflightInputCheck.js:600-605`).
- *Override status (F2.4).* An override that carries keeps `Status = passed`, `OverrideOutcome = PASSED`, run from `OverrideVoteCycle` — the three `passed` readers (`civicMotionStep_ :252`, Phase 2 `:467`, `planMotionEffect_ :1544`) stay as they are. One short: `Status = resolved`, `Outcome = VETOED`, nothing lands, no failed line.
- *Override ballots on the floor (F4).* A distinct item kind keyed `override:<id>`, prior ballots from `OverrideBallots`, its own prompt (6 YES carries; short = nothing lands), writes only `OverrideBallots` / `LastUpdated`; `OverrideBallots` added to the floor's column add.
- *From-cycle on the floor (F2.5).* The floor asks her only about motions with `VoteCycle >= civicMayorSignFromCycle`; the engine gate reads the same.
- *Readers to change (F2).* `councilFloorLines` (`cron-civic-run.js:1188-1257`, run from the landing start, vetoed / override shown, her motions in the record), `motionsBlock` (`buildCivicOfficeSlice.js:938-954`, awaiting signature / vetoed / override), `seatWake.js:359-383`, `updateCivicApprovalRatings.js` `motionRows` (`:619-625`) + `ownLive` / `noBallot`, `maraPromises.js:287-289` (override ballots close a ballot promise).
- *Purse (F5) — moved to the floor, no engine read.* Her weekly call runs every floor week (purse always; signatures when any wait). The purse lives in the floor's state and log, is shown on every ballot prompt and in her call, and caps what she may sign that week: a SIGN past the purse's remaining amount is refused at the floor (the call says so; she can veto or leave it, and it lapses at 6). Integer 0..balance; a failed call keeps last week's. No World_Config write, no Phase 2 change, no ordering column: the engine charges what is signed as today (short money unchanged). An override-carried motion is the council's spend, outside her purse.
- *City-wide (F6).* Also: `loadCategoryMenu` text and `datawakeUserPrompt` (reach `all` / hoods for her; cost × hoods), `tellClosedFloor` seats, `civicFloor.test.js:127`. Cost × hoods for a MAYOR-01 motion only — `planMotionEffect_` gets the hood count and proposing office; floor cost line the same. `civicStandUp_` places at the first hood only (recorded, unchanged). Approval: her signer term is skipped on her own motion (she already carries the proposer terms).
- *Approval keys (F7).* Her keys are their own optional group (absent = 0), not added to `APPROVAL_MOTION_KEYS_` (whose all-or-none throw would trip). Every new path runs only when `civicMayorSignOn === 1 && civicMayorSignFromCycle >= 1 && VoteCycle >= civicMayorSignFromCycle`; otherwise today's code path exactly.

Order: 1 → 2 → 4 → 3.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 0 | Map the four seams at the line | es | done 2026-12-17 (§Plan) |
| 1 | Signs or vetoes: floor mayor call + typed write; engine landing gate + run start; override ballots + count; vetoed state legal; approval terms | es | live @296 (stage 161), switch on from C121 |
| 2 | Holds the purse: purse in her call → World_Config; shown on ballots; engine draws signed motions against it | es | live @296 (stage 161), on the floor (F5) |
| 3 | Shows up where it happened: post-CareVisits pass, dials, two-citizen write, bond step; ECL lines approved | es | live @300 (stage 165), switched on from C121; 35 lines on live |
| 4 | Proposes for the whole city: five gates take MAYOR-01; per-hood cost | es | live @297 (stage 162) |

## Acceptance

- T1: switch on, from-cycle at the bench fire; on a live-synced sandbox, a planted passed motion is held at fire K+1 with no MayoralAction; a SIGN lands it at the next fire with its run from the sign cycle; a VETO with 6 YES override ballots lands it; with 5 it closes; her approval term logged (size 0 → no move); 0 new Engine_Errors; the 14 old rows unchanged; switch off = today's landing exactly.
- T2: a purse of X; she signs one motion under X, a second past what is left is refused at the floor and lapses or is vetoed; the purse shows on the seats' ballot prompts; a refused purse number (outside 0..balance) retried.
- T3: switch off = PROD (a/b tab diff). On: `mayorVisitsPerCycle` visits, each with her line + theirs (log rows with PlaceId / WithPopId) + a bond row made or stepped; the pulse shows MayorVisit on the visited hood; the next fire's school drift / business event term carries the lift; no one in care, no minor, not BIZ-00017; a kind with no pool never drawn.
- T4: her mold proposal reaches the floor, the nine ballot it, it lands on the hoods she named at cost × hoods.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| plan | agy | `output/antigravity/2026-12-17-review-c55-mayor-plan.md` | BUILD-WITH-CHANGES; F1–F7 checked at the line, all confirmed and folded (§Plan, Fold) |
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
- 2026-12-17 — agy plan review folded (7 of 7): fire-window fence on the floor, cycle convention, override keeps passed, override ballot kind, from-cycle on the floor, reader list, purse moved to the floor, city-wide gates, approval key group.
- 2026-12-17 — Open item 1 approved: an unanswered passed motion lapses after 6 Cycles.
- 2026-12-17 — Open item 2 ruled: she goes to games, community events, schools and top businesses; a brief boost from her presence is open to a shape shown first.
- 2026-12-17 — Tasks 1+2 built (sign / veto, the purse on her desk, the override vote, readers), agy diff SHIP-WITH-FIXES 6 of 6 folded, bench READ PASS (switch off = PROD), PROD @296 stage 161; switched on from C121 on the owner's word. Her approval terms stay sized 0. Open: Task 4 (city-wide), Task 3 (visits — which events).
- 2026-12-17 — Advisor read folded: switch + from-cycle, run base, short money kept, readers / sizes / treasury / visit counts checked; two items open (§Plan). Acceptance restored (dropped by the Task 0 edit). Quotations and attribution removed from this day's edits.
- 2026-12-17 — All four mayor shapes approved (§Shapes ruled). Tasks 0–4 opened. Also read: the council floor has never held a motion — 0 propose moves weeks 116–119; the first two (D9 Laurel park, D4 Dimond clinic) were filed 12-16 and go to ballot after the C121 fire.

- 2026-12-16 — Mapped (es). Weekly-act design rejected; "in the city's week" read held on "Who knows". Waits on his word.

- 2026-12-17 (S876, engine-sheet): T3 agy review folded (5 findings: dial-neutral tag, open businesses only, child areas fold to parent, off means off, execution tests). Lines 35 (33 + two reworded to "family", word for word; five flagged stay out — no data to weigh them). Landed on main at f574e0d1c, seeded off (no repo copies, ruled 12-17). Bench on PROD stage 164 running.
- 2026-12-17 — Task 3 visits: bench READ PASS (switch off = PROD; on: C121 two school visits, C122 a game and a business visit, carry read and halved, 0 new Engine_Errors); PROD @300 stage 165, switch off; the 35 lines on live ECL. Task table brought to the live state.
- 2026-12-17 — Task 3 switched on from C121 on the owner's word: `mayorVisitsOn` = 1 on live World_Config (one row, read back); the C121 fire seeds the other six keys at their defaults.
