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
