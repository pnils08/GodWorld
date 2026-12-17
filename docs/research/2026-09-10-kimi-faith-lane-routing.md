---
title: Faith lane — engine routing fixes (storyHook deskMap, seed contract, faithStorySignals)
created: 2026-09-10
updated: 2026-10-28
type: reference
tags: [research, faith, newsroom, pipeline68, active]
sources:
  - S441 kimi session — faith-lane audit and scripts-side fix (builder-directed, lane-by-lane media data program)
  - docs/plans/2026-09-07-beat-slices-from-sheets-plan.md — pipeline.68 (Task 4 built the faith slice; these are the engine-side gaps found behind it)
  - output/agent_engine-wiring_2026-09-10T05-21-25.md — wiring card for Faith_Ledger (attached below)
pointers:
  - "[[../plans/2026-09-07-beat-slices-from-sheets-plan]] — the plan this extends"
  - "[[../SIM_DOCTRINE]] §13 — gate the facts, not the color"
---

# Faith lane — engine routing fixes

**Verdict: adopt.** The engine produces a real faith event stream and aims it at
Elliot Graye in three places; all three die one hop short of the newsroom. The
scripts-side half landed this session (kimi); the three engine cuts below are
proposed for engine-sheet.

## Findings (verified against code + the C106 beat dump)

1. **Faith_Ledger is written every cycle and read by no one in the newsroom.**
   Phase4-FaithEvents (`phase04-events/faithEventsEngine.js:79`) writes up to 5
   events/cycle (6 types: regular_service, holy_day, community_program,
   interfaith_dialogue, outreach, crisis_response) via
   `utilities/ensureFaithLedger.js:615`. Only `scripts/buildFaithDigest.js` and
   `scripts/buildFaithCards.js` ever read it — the digest feeds the *culture
   desk* briefing (`scripts/buildDeskFolders.js:486`), not Graye. **Fixed
   scripts-side this session:** Faith_Ledger added to `scripts/dumpBeatTabs.js`;
   `scripts/buildFaithSlice.js` v FAITH-SLICE-2 leads with the last 7 cycles of
   events (he publishes Thursdays), crisis/holy-day first, and puts event-org
   leaders on the record.

2. **Story_Hook_Deck FAITH rows all route to "City Desk".**
   `phase07-evening-media/storyHook.js:99-120` `deskMap` has no `FAITH` key, so
   `getDesks()` falls through to `'City Desk'` (line ~119) and
   `suggestStoryAngle_` never names Graye. Live evidence: 47 FAITH-domain rows
   in the C106 dump, every one `SuggestedDesks: "City Desk"`,
   `SuggestedJournalist: ""`.

3. **Story_Seed_Deck faith seeds route to the culture desk.**
   `phase07-evening-media/buildContractSeeds.js:42` maps `'faith-event' → 'COMMUNITY'`
   and lines 61-68 map `COMMUNITY → 'culture'`; `CONTRACT_SEED_SIGNAL` (238-245)
   has no FAITH entry. Every holy_day seed leaves the engine stamped for the
   culture desk.

4. **`S.faithStorySignals` is produced for Graye and consumed by nothing.**
   `getFaithStorySignals_` (`phase01-config/godWorldEngine2.js:433-441`) tags
   signals `desk: 'faith'`, `reporter: 'Elliot Graye'` — correct targeting, no
   reader anywhere in the repo.

5. **Fixed scripts-side, no engine action:** `buildFaithSlice.js` SEAT.popid was
   `POP-00159` — that POPID is **Sharon Okafor** (Lifestyle). The ledger's Graye
   is `POP-00012` (verified against `output/simulation_ledger_snapshot.jsonl`;
   `utilities/rosterLookup.js:47` agrees). Slice and test corrected.

## Proposed engine cuts (gated — phase*/utilities land through engine-sheet)

**Cut 1 — storyHook.js deskMap.** Add `'FAITH': 'Faith Desk'` to the `deskMap`
at `phase07-evening-media/storyHook.js:99-120`, and give `suggestStoryAngle_`
(:192-195) a faith theme match so `SuggestedJournalist: 'Elliot Graye'` lands on
FAITH hooks. Note: the world-event hook loop (:910-925) only hooks severity
`'medium'` — for faith that means only `crisis_response`. That is fine; holy
days and outreach already reach the slice via Faith_Ledger.

**Cut 2 — buildContractSeeds.js seed contract.** Add a FAITH row to all three
tables: `CONTRACT_SEED_DOMAIN` (`'faith-event' → 'FAITH'`, line 42),
`CONTRACT_SEED_DESK` (`'FAITH' → 'faith'`, lines 61-68), `CONTRACT_SEED_SIGNAL`
(lines 238-245). Verify against `utilities/rosterLookup.js:829` that the faith
signal scores Graye rather than the COMMUNITY generalist pool.

**Cut 3 — `S.faithStorySignals`: persist or delete.** Either write the signals
into Story_Hook_Deck (they are already correctly tagged for Graye — cheapest
consumer is cut 1 + 2 doing that job) or delete the field as dead state.
Recommend: delete once cuts 1-2 land, since the hook deck becomes the carrier.

## Out of scope, noted

- `scripts/buildEveningSlice.js:713` still carries a Graye "faith bag" with
  "Packet institutions only" — dead for his seat since S434 (he leaves the
  evening pack), swept by pipeline.68 Task 5.
- The C106 dump predates the Faith_Ledger tab; the slice fails loud until
  `dumpBeatTabs.js` re-runs (next cycle's Step 5.56, or a manual run).

## Wiring card — Faith_Ledger

Full report: `output/agent_engine-wiring_2026-09-10T05-21-25.md` (haiku, 14
turns, 5 files opened). Load-bearing lines verified during the scripts-side
work:

- SCHEMA (append-safe, engine.119): `Timestamp, Cycle, Organization,
  FaithTradition, EventType, EventDescription, Neighborhood, Attendance, Status`
  — `utilities/ensureFaithLedger.js:20-30`, ensured by `ensureFaithLedgerSchema_`
  (:393).
- WRITERS: `runFaithEventsEngine_` @ `phase04-events/faithEventsEngine.js:79` →
  `batchRecordFaithEvents_` @ `ensureFaithLedger.js:615` →
  `queueBatchAppendIntent_` (:638), Phase4 BEFORE Phase10-ExecuteIntents.
- READERS (pre-existing): `scripts/buildFaithCards.js:437`,
  `scripts/buildFaithDigest.js:76`.
- CYCLE ROLLBACK: `cycleCol: 'Cycle'` @ `utilities/cycleRollback.js:52, 278`.
- MANIFEST: `docs/engine/SHEETS_MANIFEST.md:44` — "Events generated by faith
  communities."

## Review — 2026-09-10 (research-build, S442)

**Accepted. Verdict adopt stands.** Findings 1–5 verified against code and the
C106 beat dump: `storyHook.js:99-120` has no `FAITH` key; the hook loop
(:910-925) hooks `severity === 'medium'` only; `buildContractSeeds.js` maps
`'faith-event' → COMMUNITY → culture` with no FAITH signal;
`S.faithStorySignals` is written at `godWorldEngine2.js:434` and `:2177` and
read nowhere. Scripts half is in git (`7a43889c`); the dump has re-run with
`Faith_Ledger` at 200 rows, so the fail-loud note is moot.

**Filed as engine.189** (ready, engine-sheet) — cuts 1–3 as written, with three
notes for the builder terminal so they are not rediscovered:

- **Cut 2 has a fourth table.** `utilities/rosterLookup.js:829` scores `'faith'`
  as a COMMUNITY keyword and has no `FAITH` domain key; so does
  `utilities/bylineEngine.js:46` `DOMAIN_KEYWORDS`. The S331 comment on the
  ECONOMIC alias describes what happens otherwise — the seed scores
  `['general']` and falls to the signal fallback. A FAITH row in
  `CONTRACT_SEED_SIGNAL` needs a matching FAITH keyword entry in both maps or
  cut 2 fires into nothing.
- **`'Faith Desk'` exists nowhere yet.** `buildDeskPackets.js:2767` passes
  `SuggestedDesks` through as a string; confirm nothing downstream switches on
  desk-name equality before introducing the value.
- **Shares `storyHook.js:910-925` with engine.190.** The business closure cut
  wants `'high'` severities to hook; this doc says medium-only is fine for
  faith. Do both rows in one pass — the recommendation on the hook loop is in
  the engine.190 review section.

## Status log

### engine.189 — status (drained from ROLLOUT, 2026-09-20 / S477)

Faith lane routing. LANDED in engine.231/232 (PROD @93/@94): `FAITH` in the storyHook desk table + angle match, and the faith signal. OPEN: FAITH row in buildContractSeeds (3 tables) + bylineEngine keyword map, and `S.faithStorySignals` persist-or-delete. Shares the hook loop with engine.190

### engine.248 — status (drained from ROLLOUT, 2026-09-20 / S477)

**Faith organizations get a role in the sim, not window dressing for media (builder-direct 2026-09-20). OWN SESSION — opens as review/research, not code: inventory what each faith surface does today and who reads it, then design.** Starting facts: all 16 canon leaders (POP-00753…00768) carry `EmployerBizId` BIZ-00028 West Oakland Community Center (a mint-time placeholder; 53 ledger citizens sit on that row) instead of their own org's business row — a 16-cell repair that changes who works where, so it waits for the design; several leaders live outside their org's hood (Brenner Fruitvale / org East Oakland, Karim Rockridge / org Temescal). Today the 16 orgs live in three unlinked places: `Faith_Organizations` (canon names, LeaderPOPID, congregation), `Business_Ledger` faith rows (staff counts, no ledger citizen employed at the four checked; leader POP-00762's `EmployerBizId` points at BIZ-00028, not his masjid) and `Community_Programs` (6 faith-run programs, `Founder_POPID` blank). Design needed before code: what a congregation DOES to a citizen's week and a hood's numbers (membership as a bond/dial input, programs as relief on the illness/QoL channels, leaders as employed citizens). Known debris to clear in the same pass: `utilities/ensureFaithLedger.js` seed literals still carry the 9 legacy real-world names (fresh-tab seeding only; live tab is canon); `Faith_Ledger` C78–C93 rows and seeds/hooks ≤C107 hold legacy names (history, untouched). 2026-09-20 data pass done: Business_Ledger 8 renames + 2 duplicate rows retired to Business_Archive, Community_Programs 6, Event_Content_Ledger pool line, C108 seeds, and the pool line's residue on citizens (49 `Simulation_Ledger.LifeHistory` cells + 51 `LifeHistory_Log` lines, backup `output/engine-sheet/2026-09-20-lifehistory-faith-canon-subs.backup.json`)

- 2026-10-28 (engine-sheet) — Status correction: faith **membership is already live**, since S325 (`a167d3d4`, 2026-07-19, engine.67 step 9b): `processFaithJoins_` (`phase05-citizens/bondEngine.js:997`, called at `:326`) lets a citizen join or drift from a congregation in their own hood by dice, recorded in `Faith_Organizations.MembersList` (own-tab write, listed at `docs/engine/SHEETS_MANIFEST.md:173`). The local beats snapshot `output/beats/Faith_Organizations.jsonl` holds 15 POPIDs across the 16 orgs. The "design-first" framing above predates this read. **Still open:** (1) a membership-gated dial nudge — today any drawn faith line nudges (`'Faith': { warmth: 3, composure: 2 }`, `utilities/citizenDialMap.js:94`), whether or not the citizen is a member; (2) member faith-life events (giving, volunteering); (3) a faith chaos car; (4) the 16 canon leaders (POP-00753…00768) are not seeded in `MembersList` — none of the 16 `LeaderPOPID`s appears in its own org's list in that snapshot. Source: `output/engine-sheet/2026-10-28-rollout-stale-check.json`.

### engine.248 — status (drained from ROLLOUT, 2026-12-16 / S869)

Faith orgs get a sim role. Membership LIVE since S325 (processFaithJoins_, MembersList). Open: membership-gated dial nudge (today any faith line nudges), member faith-life events, faith chaos car; the 16 leaders not in MembersList. Pointer says design first

## Builder ruling 2026-09-27 — what faith is for (engine.248)
Verbatim (condensed only by removing nothing of substance): faith today "is mainly a system that provides color and
likely is presenting their work from a real world oakland perspective rather than the sim ... the system as a whole
is mostly not wired into the sim. Are any tracked citizens members and how would we know. When a citizen has a faith
organization in their life is this a slight nudge on their dials and open up a faith engine for events, 'donated to
youth program', 'volunteered at food kitchen', etc. Does faith gain a chaos car." **Read / design direction:** (1) a
citizen's faith membership must be a tracked fact we can read; (2) membership gives a slight dial nudge and opens
faith-life events for that citizen (giving, volunteering); (3) consider a faith chaos car. Org copy must come from
the sim, not real-world Oakland struggle framing. engine.189: builder believes the routing is done — hook routing is
(engine.231); the seed-row half stays open only if a faith seed consumer is wanted.
