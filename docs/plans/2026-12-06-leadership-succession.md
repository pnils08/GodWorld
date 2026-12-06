---
title: Leadership Succession Plan
created: 2026-12-05
updated: 2026-12-05
type: plan
tags: [engine, faith, civic, business, draft]
sources:
  - output/research-build/2026-12-05-grok-scene/fix-map.md §8 (lines 155–164 — the finding, the builder's words, the Status write)
  - phase04-events/generationalEventsEngine.js (checkRetirement_, checkDeath_, triggerRetirementCascade_, triggerDeathCascade_)
  - phase05-citizens/updateCivicApprovalRatings.js (the one succession the sim runs today)
  - phase05-citizens/bondEngine.js processFaithJoins_; phase05-citizens/migrationTrackingEngine.js anchor; utilities/ensureFaithLedger.js
  - phase05-citizens/generationalWealthEngine.js (Key_Personnel owners); phase05-citizens/processAdvancementIntake.js (owner door)
  - docs/SIM_DOCTRINE.md §5, §6, §9, §10; memory feedback_top-tier-entities-are-authored-not-pool-drawn
  - live sheet reads 2026-12-05 (Faith_Organizations, Business_Ledger, Simulation_Ledger, World_Config, Citizen_Archive, Civic_Office_Ledger)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.378; depends on engine.377 (retirement sets Status), engine.350 Task 16 (faith like school), engine.367, engine.248"
---

# Leadership Succession Plan

**Builder's words (2026-12-05):** "Antoine did the engine retire him ?" · on setting his Status to Retired: "Yes" (fix-map §8 :157, :163). On the succession question, verbatim (2026-12-05, research-build session): "This is a good question I'm not sure I know if the code answers this , would anyone ever replace him in the code ?"

**Goal:** when a faith house's leader can no longer lead (retired, dead, gone from the ledger), the engine — not a hand — moves the house to its next state by the builder's rules: a successor, or an honest vacancy.

**Rows:** engine.378 · **Owner:** research-build

Nothing below is built. Every build task is blocked on the builder's answers in §Open questions.

## What exists today (read 2026-12-05)

**How a leader leaves.**
- Retirement: `checkRetirement_` `generationalEventsEngine.js:1378-1398` — age ≥ 68 (`AGE_RANGES.RETIREMENT.min` :83), 2%/Cycle (5% at 70+), halved at Tier ≥ 4, ×2 in December, ×1.5 in January; never fires twice (`[Retirement]` already in LifeHistory → null, :1379). Skipped for CIV rows (:642). At most 1 retirement per Cycle, 2 in Dec/Jan (`getSeasonalLimits_` :942-958). The branch (:642-652) writes the `[Retirement]` life line through `applyMilestone_` (:1810) and calls `triggerRetirementCascade_`; it does **not** write Status (owed to engine.377).
- Death: `checkDeath_` :1400 or the health lifecycle (:498). Both set Status `deceased` (:660, :448) and call `triggerDeathCascade_` (:1663): bonds severed, grief, widowing (:1733), a power-vacuum arc for Tier ≤ 2, 20% an "inheritance" arc. Nothing touches an institution.
- Both run at `Phase5-Generational` (`godWorldEngine2.js:748` in `runWorldCycleLocked_`; :2469 in `runCyclePhases_`). A deceased row leaves Simulation_Ledger for Citizen_Archive at `Phase11-CitizenArchive` (:981 / :2677); `citizenArchiveEnabled` = 1 live; Citizen_Archive holds 9 deceased.

**The power-vacuum arc is one Cycle of texture.** `triggerRetirementCascade_` :1632-1661 opens one at 30% (and only if no other unresolved power-vacuum arc exists this Cycle): `"<name>'s retirement leaves a void in leadership."`, domainTag = RoleType, no institution, no successor, no sheet write. It lives in `S.eventArcs` for the Cycle only: the arc lifecycle, the Event_Arc_Ledger writer and the cross-Cycle loader are all disabled since S313 (`godWorldEngine2.js:877-881`, :928-930; `v3preLoader.js:129-138`). The only arcs carried across Cycles are crisis arcs, on `previousCycleState.crisisArcs` (`generateCrisisBuckets.js:372`, :516; `finalizeCycleState.js:209`). Nothing resolves a power-vacuum arc. About 18 files read `S.eventArcs` in phases 5–10 (e.g. `runRelationshipEngine.js:693`, `applyNamedCitizenSpotlight.js:66`, `computeRecurringCitizens.js:64`, `mediaFeedbackEngine.js:651`, `buildMediaPacket.js:247`, `textureTriggers.js:42`, `v3DomainWriter.js:225`, `applyCycleWeight.js:65`, `buildCyclePacket.js:55`, `recordMediaLedger.js:137`); none keys on type `power-vacuum` (grep: 0 hits outside the generator). Readers that run before Phase5-Generational (:748) — Relationships :733, Civic/MediaModeEvents :738-739 — cannot see an arc made this Cycle; which of the later ones actually surfaces it was not traced, except the citizen daily pool line quoting its summary (`generateCitizensEvents.js:4008-4022`, Phase5-CitizenEvents :757).

**Faith_Organizations — who writes the leader.** No engine path writes `Leader` or `LeaderPOPID` (grep of `phase* utilities lib scripts dashboard`). Writers are hand-run setup scripts: `scripts/integrateFaithLeaders.js:280-294` (LeaderPOPID backfill), `scripts/applyFaithCanonSubsP3.js` (Leader text). The only engine write to the tab is `processFaithJoins_` `bondEngine.js:1142-1248` — MembersList, direct `setValue` (:1243-1245), listed as an own-tab carve-out at `SHEETS_MANIFEST.md:195`; the tab itself is described as "Static definitions of the 16 faith centers" (:51).

**Faith_Organizations — who reads the leader.**

| Reader | What it does with the leader |
|---|---|
| `migrationTrackingEngine.js:701-713` (Phase5-MigrationTracking :773) | every active row's LeaderPOPID is anchored: never relocated |
| `scripts/buildFaithSlice.js:106` | prints "`<org>`, led today by `<Leader>`" to the faith desk |
| `scripts/buildFaithSlice.js:115-121` | a `POP-` LeaderPOPID becomes a person on the desk's list; a non-POP id is "no person" |
| `scripts/buildFaithCards.js:491`, :566-592 (wdCardsDaemon) | card header "Leader: …" |
| `buildMaraReference.js:290-324`, `buildCivicVoicePackets.js:473`, `dashboard/server.js:1621`, `worldViewCheck.js:626`, `workerWake.js:477`, `cron-desk-writer.js:786` (sheet_read) | display / packet text |
| `utilities/ensureFaithLedger.js:391-437` `getFaithOrganizations_` | reads `leader`; its caller `faithEventsEngine.js:96` never uses it. `getFaithLeader_` :665 reads the seed constant and has no callers |

**The house's other leader cell.** Each house has a Business_Ledger row (all 16, live). Key_Personnel names the leader on three: Cathedral of the Living Word BIZ-00088 "Bishop Antoine Vermeer (POP-00755)", Adams Point United Methodist BIZ-00061 "Rev. Daniel Han", Masjid An-Nur BIZ-00079 "Imam Aziz Rahimi (POP-00762)". Since 2026-12-05 the 15 leaders' `EmployerBizId` points at their own house (fix-map §8 :98).

**The one succession the sim already runs — civic seats.** `updateCivicApprovalRatings.js` (Phase5-ApprovalRatings :737), not `civicInitiativeEngine.js` (which only reads `Holder`, :1190, :1323, :3573).
- Can't-serve (:745-836): office row Status retired/deceased, or the holder's ledger row (`ledgerRowByPop_` :1507) Status retired/deceased → pick and seat the same Cycle. Elected seats only (`COUNCIL|MAYOR|BOARD-OUSD`, :743).
- Picker `pickCampaignChallenger_` :1968: (1) best-scoring ledger citizen — `scoreLedgerCitizenForOffice_` :1696: active, non-CIV, Tier 2-4, age 25-70, dial bars, +100 local hood, +20 civic-adjacent role, ties by POPID — a deterministic scan, no dice; (2) `pickGenericCitizenChallenger_` :1821, a Generic_Citizens feeder minted onto the ledger; (3) `mintOutOfTownChallenger_` :1910 appends an arrival to Generic_Citizens, seated next Cycle at the earliest.
- Seating `seatSuccessor` :707-723: office cells by `queueCellIntent_` (Phase 10, :1217-1224); citizen rows by `turnoverLedger_` :1531 (successor CIV yes + RoleType = title; a retired/deceased holder CIV no, RoleType untouched; a demoted one "Former <title>"); a `CIVIC_SEAT_FILLED` hook + ripple. Nobody found: Holder `TBD`, Status `vacant`, `CIVIC_LEFT_OFFICE` hook (:800-830); a vacant seat retries every Cycle.

**Businesses — the same gap, partly.** Key_Personnel is the ownership link (`generationalWealthEngine.js:1047-1100`). A dead owner: the owner's draw skips them (`applyOwnerDraw_` :1140), heritage drops the business from the line's BusinessesOwned (living-only, :2755, :3019-3049), the name stays in Key_Personnel forever. Nothing clears an existing Key_Personnel (every `Key_Personnel` hit in `phase* utilities lib scripts` read: `scripts/processBusinessIntake.js:156` and `ingestPublishedEntities.js:948` create new rows with it blank); the only engine writer is `wireBusinessOwners_` `processAdvancementIntake.js:2808`, which writes only a blank cell. The owner door draws only businesses with a blank Key_Personnel (`buildOwnerDoorPool_` :2655-2660) and never a faith/community sector (:2639). So a dead owner's business is never owned again. A retired owner keeps owning and drawing (live: Kris Bubic, Retired, Bubic Burgers BIZ-00104).

**Live state (2026-12-05, sheets read; sim year 2042 at C118).**
- Antoine Vermeer POP-00755: Status `Retired` (hand write 12-05, builder "Yes"; the snapshot still reads Active), `[Retirement]` C112, age 71, Tier 2; still Leader + LeaderPOPID of Cathedral of the Living Word and in BIZ-00088 Key_Personnel.
- Ledger: 1,044 Active, 40 Retired; 10 rows carry a `[Retirement]` line, 8 of them Status Retired.
- Candidate pools: MembersList 17 tracked members across 7 houses, 9 houses have none; the Cathedral has 4 (ages 66, 61, 55, 40; Tiers 4, 3, 4, 4). Ledger staff on a house's BIZ other than the leader: 1 in 16 houses (Telegraph Presbyterian, a job-training coordinator); the Cathedral 0. Business_Ledger Employee_Count 1–26 per house — off-ledger staff.
- Next to leave: Daniel Han and Eleanor Bishop are 68 (retirement-eligible now); Naomi Sterling and Miriam Goldstein 67; Ramon Solano 66.
- CareerStage `retired` (the old age stamp, `educationCareerEngine.js:540-545`) sits on 6 of 16 leaders (snapshot) — Vermeer plus 5 who never had a retirement event.

## What is missing

1. No step reads "this house's leader can't lead" — not on retirement, not on death, not on archive.
2. No candidate rule, no write path for Leader / LeaderPOPID / Key_Personnel, no successor row update (RoleType, EmployerBizId, life line), no hook for the desks.
3. No vacancy state for a house.
4. Death ordering: a leader who dies at Phase5-Generational is archived at Phase 11; a check keyed on the ledger row next Cycle finds no row. "LeaderPOPID not on the ledger" has to count as can't-lead.
5. An event-only hook can never reach Vermeer: his retirement fired at C112 and cannot fire again (:1379). Only a standing per-Cycle check reaches him without a hand edit (Rule 4).
6. The trigger depends on Status. Until engine.377 makes the retirement event write Status, a retirement leaves the line and an Active row (2 of 10 live).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Builder answers Q0–Q8 (§Open questions); answers logged verbatim in Changelog | rb | not started |
| 2 | Build the sketch the answers pick (§Build sketch): one Phase-5 function, intents only, readers checked | rb | not started (blocked on 1) |
| 3 | Pure-function cases in the Node harness: retired leader, deceased leader, leader archived (off ledger), active leader untouched, empty pool → vacant, vacant house retried next Cycle. Needs the builder's test unlock | rb | not started (blocked on 2) |
| 4 | Sandbox fire on live-synced state (DEPLOY.md): Cathedral Leader/LeaderPOPID move once; Leader/LeaderPOPID unchanged on every house whose leader is Active and on the ledger (MembersList moves on any fire and is not compared) | rb | not started (blocked on 3) |
| 5 | Truth docs in the build commit: `SHEETS_MANIFEST.md:51` (Leader/LeaderPOPID now engine-written, write class), SIMULATION_LEDGER/SCHEMA if a column is added, STUB_MAP regen | rb | not started (blocked on 2) |
| 6 | PROD `clasp push` + read the next live Cycle's Faith_Organizations, Story_Hook_Deck, the successor's row and the faith slice | rb | not started (blocked on 4) |
| 7 | Businesses / other led institutions, only if Q6–Q7 put them in this row | rb | not started (blocked on 1) |

## Acceptance

1. Cathedral of the Living Word no longer names a retired leader: either a ledger citizen holds Leader + LeaderPOPID (and BIZ-00088 Key_Personnel) with a matching life line on both sides, or the house reads vacant by the builder's vacancy rule — proven by sandbox readback, then the first live Cycle after deploy.
2. Leader and LeaderPOPID unchanged on every house whose leader is Status Active and on the ledger after the fire (a house whose leader retires or dies inside the sandbox fire itself is expected to move) — sandbox readback.
3. A leader who dies is succeeded or vacated the same Cycle or, if archived first, the next — harness case 3 + 4 in Task 3; no planted death on the sheets.
4. The faith desk's slice reads the new state ("led today by" the successor, or no leader line) — `buildFaithSlice.js` run against the post-fire beats.
5. No direct sheet write added outside Phase 10 (pre-commit hook clean); `ctx.rng` only.

## Build sketch

Write path and placement are engineering results. The can't-lead test and the per-Cycle sweep below are the code-easiest branch of Q2/Q3, conditional on the builder's answers; an event-only answer moves the call into `triggerRetirementCascade_` / `triggerDeathCascade_` and leaves Vermeer unreached.
- **Where:** a new `processFaithSuccession_(ctx)` in `phase05-citizens/bondEngine.js` beside `processFaithJoins_` (same tab, one read), called inside `Phase5-Bonds` (:767 / :2488) **before** `processFaithJoins_` so a successor drawn from MembersList is settled before joins and drifts. Bonds runs after Generational (:748), so a same-Cycle retirement or death is seen, and before Phase 10 and Phase 11, so a dead leader's row is still on `ctx.ledger`.
- **Can't-lead test:** LeaderPOPID's `ctx.ledger` row Status `retired` / `deceased` (lower-cased, as civic :755), or LeaderPOPID not on `ctx.ledger` (archived). CareerStage is **not** read (it would turn over 5 houses whose leaders never retired). Inactive house rows skipped (`ActiveStatus`).
- **Writes, all intents:** `queueCellIntent_` (`utilities/writeIntents.js:91`) on Faith_Organizations Leader + LeaderPOPID (row found by Organization, the tab has no id), on Business_Ledger Key_Personnel where the house's row names the departed leader; successor's `ctx.ledger` row RoleType + EmployerBizId (house's BIZ) set in memory, `ctx.ledger.dirty = true` (the `turnoverLedger_` pattern); life lines on both rows via `appendBondLifeLine_` (`bondEngine.js:2157`); one story hook (`FAITH_LEADER_SEATED` / `FAITH_HOUSE_VACANT`) + `recordHookRipple_`. MembersList stays `processFaithJoins_`'s alone.
- **Readers needing no change:** migration anchor (reads LeaderPOPID live, next Cycle anchors the successor; an empty cell anchors nobody), faith slice, faith cards (daemon rebuilds on the row change), Mara reference, dashboard.
- **Sandbox proof:** standing go; resync sandbox to live, fire once, read back the Cathedral row, BIZ-00088, the successor row, Story_Hook_Deck, Engine_Errors; diff the other 15 house rows; run `buildFaithSlice.js` on the sandbox beats. One unproven engine change in flight across both terminals — check engine.377's sandbox state first.

Per likely answer to Q1/Q2:

| Answer | What changes on top of the base | Cost / consequence |
|---|---|---|
| **A. Scored scan, same Cycle (civic copy)** | candidates: MembersList first, then ledger adults in the house's hood (active, non-CIV, Tier 2-4, age 25-70, not already a leader), best score wins; nobody → vacant, retried every Cycle | Smallest build (reuse the civic scorer shape). A scan for a fit — SIM_DOCTRINE §10 says a lottery does not look at every citizen. Pool-drawn Tier 3-4 citizen into a Tier-2 canon seat (authored-top-tier memory) |
| **B. Lottery, per Cycle while vacant** | the house goes vacant at once; each Cycle one `ctx.rng` draw from the pool (members ∪ hood adults), matched on the same bars or missed; zero is a normal Cycle | §10-shaped. A house can sit vacant many Cycles; with 9 empty member lists the hood pool carries it |
| **C. Members only** | A or B restricted to MembersList | 9 of 16 houses can never be filled; the Cathedral has 4 |
| **D. Intake door (arrival)** | vacant at once; an arrival lands in Generic_Citizens (`mintOutOfTownChallenger_` pattern, marker "arrived to lead <house>"), the GC feeder mints them, a `LeaderOfOrg` column on Advancement_Intake1 wired like `wireBusinessOwners_` :2808 seats them | One Cycle vacant at minimum; a new Advancement_Intake1 column (schema + docs); engine-generated name and life |
| **E. Authored intake** | vacant at once + a hook; the builder (or a seat he names) writes the Advancement_Intake1 row with the house; the D wiring seats them | The authored-top-tier route. The house waits on a person; the engine only does the vacancy and the wiring |
| **F. Vacancy only** | Leader/LeaderPOPID cleared, hook fired, nothing else | Honest, tiny. "led today by" disappears; the anchor drops; a house with no leader indefinitely |

**Businesses (only if Q6 puts them in this row; code-easiest = clear a dead owner).** Step in `generationalWealthEngine.js` beside `applyOwnerDraw_` (:1117, Phase5-GenerationalWealth :770 — after Generational, before Phase 10/11, the dead row still on `ctx.ledger`): for each Business_Ledger row, parse Key_Personnel with `parseKeyPersonnelOwners_` (:1066); an owner entry resolving to a Status-deceased row (or a POPID no longer on the ledger) is dropped, staff entries kept; one `queueCellIntent_` with the rebuilt cell. A cell left blank re-enters the owner door's pool next Cycle (`buildOwnerDoorPool_` :2660; faith and institutional sectors stay excluded, :2639). Readers checked: `applyOwnerDraw_` (already skips the dead), heritage BusinessesOwned (:3019-3049, living-only already), the owner door pool, `lib/discordLookups.js:295` (display), `scripts/buildBusinessCards.js` / `buildEconomicSlice.js` (display). Consequence: the rebuilt cell loses the entry's original formatting; a retired owner is untouched. Sandbox proof: same fire; no business currently names a dead owner (live 2026-12-05), so the proof is the Node harness plus a readback that no Key_Personnel cell changed.

An off-ledger successor named only on the house row is not sketched: it is a named person with no row (SIM_DOCTRINE §6, "a ghost — forbidden"), and `buildFaithSlice.js:115` would drop them as no person while :106 prints the name.

## Pre-mortem (three Cycles after deploy)

1. **The trigger never fires, or fires on the wrong people.** Status-keyed and engine.377 not yet live: Han or Bishop (68, ~2%/Cycle each, doubled in December) retires with a line and an Active row — the Vermeer split repeats, no succession. Or the trigger is widened to CareerStage and five houses turn over in one fire with leaders who never retired. Guard (if Q3 is answered Status + off-ledger): engine.377 in PROD first or in the same fire.
2. **The pool is empty and the house stays leaderless.** Members/staff rules find nobody in most houses; the Cathedral sits vacant; canon and Vermeer's own wakes still call him the Bishop; the faith desk loses "led today by"; the canon-vs-sheet split engine.377 is measuring grows by one institution. Guard: the builder picks the vacancy rule and its fallback knowingly (Q1, Q2).
3. **A seat the builder rejects.** A pool draw seats a Tier-4 delivery driver as the Cathedral's leader, or an engine-made title ("Bishop") lands in Leader — the builder rejects it ("This is trash", engine.96 Task 12) and the fix becomes a hand edit of a life (Rule 4 forbids). Guard: Q1 and Q5 answered before code; the first live seat read at the next Cycle.
(Also: a dead leader archived before the check → "not on ledger" must count, or a dead man leads; covered by the can't-lead test.)

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| fix-map §8 finding (grok-scene) | rb | [[../../output/research-build/2026-12-05-grok-scene/fix-map]] §8 | read-only |
| Code read for this plan (generational, civic approval, faith readers, owner door, arcs) | rb | this plan §What exists today | read-only |
| Live sheet read 2026-12-05 | rb | this plan §Live state | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | No engine path writes Faith_Organizations Leader/LeaderPOPID | rb | fix-map §8 :162; grep this plan |
| A2 | Vermeer is Retired; the house keeps him until succession exists | builder | fix-map §8 :163 |
| A3 | Seat succession exists for elected civic offices only; it is the pattern to copy or reject | rb | `updateCivicApprovalRatings.js:704-836` |
| A4 | The power-vacuum arc is one Cycle of texture; nothing resolves it | rb | `godWorldEngine2.js:877-881`, :928-930; `v3preLoader.js:129-138` |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | A council holder who dies at Phase5-Generational (after Phase5-ApprovalRatings) is archived at Phase 11; next Cycle `ledgerRowByPop_` returns null, can't-serve is false, a dead holder keeps the seat. Live today: 0 elected holders off the ledger. Not this row — a new row on proof | rb | Node harness of `updateCivicApprovalRatings_` with the holder absent from `ctx.ledger`, or a code read of `archiveCitizenExits_` for a CIV skip | `updateCivicApprovalRatings.js:751-756`, :1507; `godWorldEngine2.js:737`, :748, :981 |
| P2 | The quote "would anyone ever replace him in the code ?" is the builder's | verified | research-build session 2026-12-05 | resolved: verbatim in the session, recorded here |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Clearing a dead owner from Key_Personnel reopens the business to the existing owner door | rb · `processAdvancementIntake.js:2655-2660` | business succession with no new mechanism (faith sector still excluded :2639) | held for builder (Q6) |
| N2 | Name the institution in the power-vacuum arc's summary | rb · `generationalEventsEngine.js:1652` | the Cycle's citizens reflect on the house, not "leadership" | held for builder (Q8) |

## Open questions

All sim judgments — the builder's. Each blocks Task 2 unless noted.

- **Q0 — Order against the faith redesign.** The builder ruled 2026-11-21 (engine.350 Task 16, held): "It'd like school , each hood has one , and it's generic, faith is just inclusive of anyone that has it" · "religion should be that with no denomination at all"; and 2026-11-29: "faith is the same for everyone, creating man made to apply it or generating their own diety or way to apply faith is a hate mechanism" (BACKLOG :509). Build succession on today's 16 named houses now, or after the houses are remade (engine.350 Task 16 / engine.248 / engine.367)? Code-easiest: now — the sketch reads rows, not traditions. Consequence: if the houses are remade (one generic house per hood), the row lookup and the leader cells move with them — a partial rebuild of this step.
- **Q1 — Who can succeed?** Options and pools: a tracked member (17 across 7 houses; 9 houses none; Cathedral 4); the house's ledger staff (1 in 16 houses; Cathedral 0); any suitable adult in the house's hood (civic-style); a new citizen through the intake door (arrival or authored); nobody — vacancy only. Code-easiest: the civic scored scan (A). Consequence: a scan for a fit, not a lottery (§10); a pool citizen in a Tier-2 canon seat. Whatever the answer, what happens when nobody qualifies?
- **Q2 — When?** Same Cycle as the retirement/death (civic precedent); a per-Cycle check that also catches leaders already retired (the only way Vermeer is reached); a lottery each Cycle while vacant. "After the power-vacuum arc resolves" has no code: the arc never resolves, and bringing the arc loop back reverses the S313 ruling. Code-easiest: per-Cycle check, same Cycle when found.
- **Q3 — What counts as "can't lead"?** Status Retired, Status deceased, gone from the ledger. Not proposed: the `[Retirement]` line alone (fixed by engine.377) and CareerStage (5 houses would turn over at once). Should anything else end a leadership — hospitalized for long, detained, moved away?
- **Q4 — The leader who steps down.** A life line only ("stepped down as leader of …")? An emeritus mark on the house row (new column or the Character text)? Do they join the house's MembersList (engine.248 notes the 16 leaders are in none)? RoleType kept (civic keeps it for retired holders) or "Former …"? Their anchor ends either way. Code-easiest: a life line only, RoleType kept, no house-row change. Consequence: the house keeps no memory of past leaders; the former leader's card still reads "Senior Pastor / Faith Leader".
- **Q5 — The successor's title and role.** Leader holds an honorific (Bishop, Rev., Imam, Rabbi). Engine writes the plain name; copies the predecessor's honorific; or the builder authors it? (Ties to Q0's no-denomination ruling.) Successor's RoleType ("Senior Pastor / Faith Leader" as 15 of 16 today?) and EmployerBizId = the house — the build sets both unless told otherwise. Code-easiest: the plain name in Leader. Consequence: the faith desk prints "led today by <First Last>" with no honorific beside 15 titled houses; no engine-made title.
- **Q6 — Businesses, same row or not?** Today a dead owner's name stays in Key_Personnel, nobody is paid, the business is never owned again; a retired owner keeps it. Options: leave it; clear a dead owner so the owner door can draw the business (N1); an heir from the household/line (the 20% "inheritance" arc already says "questions arise about … estate" with no effect). Code-easiest: clear on death.
- **Q7 — Other led institutions.** Civic: elected seats already turn over; appointed offices (DA, police chief) do not (:743) — include? Household head passes on a move-out (`householdFormationEngine.js:1149`), death not checked here. Community_Programs.Founder_POPID has no engine reader or writer. Sports seats are the builder's. Scope engine.378 to faith only, or faith + which? Code-easiest: faith only (+ businesses if Q6). Consequence: appointed offices keep a dead or retired holder; each other institution is a later row.
- **Q8 — The arc.** Leave the power-vacuum arc as it is, name the house in it (N2), or let the succession hook be the story and drop the arc for faith leaders? Code-easiest: leave it. Consequence: the Cycle's citizens may still reflect on an unnamed "void in leadership" the same week the hook names the successor.

## Changelog

- 2026-12-05 (research-build) — Created (file named 12-06 by the dispatch) from the 12-05 code and live-sheet read: what exists, what is missing, Q0–Q8 for the builder, sketches A–F, pre-mortem. Nothing built; no sheet or code touched.
