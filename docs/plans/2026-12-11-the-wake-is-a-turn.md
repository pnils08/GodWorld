---
title: The Wake Is a Turn Plan
created: 2026-12-11
updated: 2026-12-11
type: plan
tags: [engine, citizens, wake, draft]
sources:
  - docs/plans/2026-10-08-engine-286-game-of-life-events.md (N31 :212, R2-1 :299, R2-6 :304, changelog :578-587)
  - /root/.claude/projects/-root-GodWorld/memory/project_citizens-are-players-rate-and-severity-are-the-dials.md (:11, :13)
  - phase05-citizens/maneuverEngine.js; utilities/compressLifeHistory.js (drain :827-861); lib/reflectionClassifier.js (triple pass :312-391)
  - live reads 2026-12-11: Reflection_Intake (3,674 rows), World_Config, Household_Ledger, Simulation_Ledger, Business_Ledger, Relationship_Bonds
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.286 (N31: which game the wake becomes a turn in)"
  - "[[2026-10-08-engine-286-game-of-life-events]] — N31, R2-1, R2-6"
  - "[[2026-09-08-dials-as-a-game-plan]] — engine.180, the one-notch push this extends"
---

# The Wake Is a Turn Plan

**Rulings on file** (dates and where the words are recorded; nothing here restates them as quotes):
- 2026-10-08 — the events are the game the citizens play; dice that help or set back the climb toward family, home, promotion, kids, Heritage. 286 plan :21-23.
- 2026-10-09 — how a citizen plays is theirs to figure out; reflections feed dials, bonds feed dials. 286 plan :27.
- 2026-10-12 — the wake is the citizen's turn to try to move the engine toward ascent; not wired yet; no menu or choice handed to the model; the engine keeps throwing random events. Sequenced: own record first (live), the turn after the game is named. 286 plan N31 :212.
- 2026-10-12 — the citizen may know every number the engine holds on them. 286 plan R2-6 :304, :584-585.
- 2026-10-12 — no task owned the wake-as-turn; one is added when its plan lands. 286 plan R2-1 :299. This is that plan.
- 2026-11-21 — a question put to a citizen is not a job pick; the job MOVE line is off. scripts/citizen-wake.js:511-512.
- 2026-12-11 — the game is named: start Tier 5 and single, goal Tier 1 with fame on the Heritage Ledger, money moves you up or down. Memory note citizens-are-players :13.
- 2026-09-22 — rate and severity of success and failure are the dials, not gates. Same note :11.
- Standing: no puppeting (memory index, no-puppeting-anything-scripted-gets-removed); repeated engine lines go to ECL pools (memory index, 2026-12-10); a wake leans a fate, never sets one (dials-as-a-game plan :223); SIM_DOCTRINE §10 (GC lottery has no dials, docs/SIM_DOCTRINE.md:75-82), §11 (marriage is years of a bond, :84), §15 (a gate that can't fire is a trick, :125), §18 (the crons are the lives; the harness never tells them what to write, :187-205).

**Goal:** what a citizen says at their wake that they are going after — a partner, a child, better work, a home — weights their own existing rolls for that thing at the next Cycle fire. No menu, no new roll, no new number; every outcome stays the engine's.

**Rows:** engine.286 (N31) · **Owner:** research-build

## Design (the answer to "free words → an aim")

The wake's words are already read once after the fact, by the classifier (one paid call per wake, closed vocab, `lib/reflectionClassifier.js:318-391`); its EVENT / AFFECT tags reach the engine only as closed words. The aim rides the same path: the classifier's prompt gains one last nullable line, `AIM:`, from a closed list — PARTNER, CHILD, WORK, HOME, BUSINESS, MONEY, LETGO, NONE — answered only when the speaker says they are going after it for themselves (doing it or about to), not a wish or a remark about someone else. The citizen sees nothing new. The word lands in a new intake column; Phase5-Maneuver reads it before any roll of the same fire and keeps it on `DialState.maneuver.aim`; each roll that already exists for that thing multiplies by the existing climb odds when the aim matches.

| Rejected | Why, one line |
|---|---|
| A menu, form, or tool the citizen calls to pick a goal | 2026-10-12 (N31) and 2026-11-21 rulings: no choice handed to the model |
| Ask the citizen's voice to end on an AIM line, as the spot pick ends on SPOT | That is an instruction to choose; the spot ask (lib/spotPick.js:4-7) is color, approved for places only |
| Widen `pushFromResolves_`'s verb list to goals | Keyword trick, and it reads the resolved tension's *question* text (G10); fired 7 times in its life (G11) |
| Map the existing EVENT tag to a goal | EVENT is what happened, not what is pursued — a quarrel at work would read as a job aim |
| Read the aim from the TENSION text | A tension is an open question, the opposite of a decision |
| A new Simulation_Ledger column for the aim | `DialState.maneuver` already carries posture memory as an additive object (G4) |
| Read the aim at the Phase 9 drain like the push | Phase 9 runs after Phase 5, so the aim would miss the next fire (G9) |

| Aim | Roll it weights (exists today) | Before → after for the aimed citizen | Number used |
|---|---|---|---|
| HOME (renting) | home purchase roll, `generationalWealthEngine.js:2392`, gates untouched | ×1 at hold → ×1.5 | `maneuverClimbOdds` 1.5 |
| HOME (no household) → establish | solo door, `householdFormationEngine.js:434` | ×1 at hold → ×1.5 | same |
| CHILD | `checkBirth_` chance, `generationalEventsEngine.js:1156-1192`, before its floor | ×1 → ×1.5 | same |
| PARTNER | romance step `bondEngine.js:842-873` (inside the existing 0.5 cap); friendship→romance flip `:2493-2498`. The same row's named person (intake col I — the first bonded name of any type) narrows it to that pair only when that bond is ROMANTIC or FRIENDSHIP; otherwise every such bond of the citizen. The pair takes the larger of its two factors | ×1 → ×1.5 | same |
| WORK | promotion line wait `runCareerEngine.js:164-167` via `liftOf` :634 — the larger of a held medium break and the aim, never both | ×1 → ×1.5 | same |
| WORK | pursuit die sign lean, `lifeEventRoll_` (`runCivicRoleEngine.js:338-344`) via `applyPromotionDie_` | lean +1, capped at 1: up .6 → .8 (mid-third employer) | `lifeEventPremiseLean` 0.2 |
| WORK | civic-openings mover pool `runCareerEngine.js:1857-1858`; willing field change `maneuverEngine.js:356-362` | admitted as at climb | none |
| BUSINESS, MONEY | none in this plan (engine.311, engine.295) | stored only | none |
| LETGO | clears the standing aim | — | none |

No stacking: an aim on a citizen already at climb for that goal gives 1.5, not 2.25 (the aimed factor replaces the posture factor where both apply). Unchanged by design: any roll the citizen did not aim at; a debt or standing retreat blocks the aim (as it blocks the push, `maneuverEngine.js:141`); GC courtship and lottery (§10); the marriage bar (§11 — pace only, nothing about marriage has to happen); Tier (print-earned, 286 plan A22 — no roll to aim); UNDOCKED (R2). No new `rng()` draw anywhere: only existing thresholds multiply.

How long it counts: an aim stands until it is reached (married; a new child; a promotion or new employer; the household owns; a household formed), the citizen says they have let it go, or a later wake names a different aim. Basis: wakes build on wakes (N31, 286 plan :212); a citizen wakes about once in ten Cycles (G12), so a one-week aim would touch one fire in ten; a citizen's own word standing until the thing ends is the spot-pick precedent (lib/spotPick.js:4-7).

Who carries an aim: the maneuver pass skips GAME, minors and the deceased (`maneuverEngine.js:251-256`). The romance and home rolls do not skip GAME (G23), and R3 rules a household event life for every citizen (286 plan :291) — so a GAME citizen's PARTNER and HOME aim are read ahead of the skip and give an aim-only entry (no posture, no posture line). CHILD needs no change (births already gate to ENGINE/CIVIC, G23); WORK stays inside the promotion writer's own boundary (G20).

Held, named for later (N31 leftovers): reasoning on or off for the wake (286 plan :212); how much of the game and the city's numbers a citizen sees (:585).

Left ready, not folded: engine.311 reads `S.maneuver.byPop[pop].aim === 'business'` as "the citizen's wake decided"; engine.295 reads `'money'`. Neither consumer is built here.

ECL: this plan writes no line a citizen or reporter reads. Where one would be needed if wanted later: (1) a LifeHistory line when an aim is taken — pool `maneuver.aim.<kind>`; (2) the wake's standing line reading the aim back (`lib/wakePerception.js` renderStanding :1040-1047, beside GOAL_PHRASE :999). Both held. Existing hardcoded lines in the same seam (`maneuverLine_` :160-167 "said so out loud…", GOAL_PHRASE :999) noted, not changed.

## Ground truth (2026-12-11, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Goal is read off the row, never chosen: lineage → tenure/revive; no household → establish; renting → home; owning → wealth | maneuverEngine.js:99-103 |
| G2 | Posture: retreat only for debt ≥ `maneuverRetreatDebt` (6) or standing near the bar; climb when ambition ≥ `maneuverClimbBar` (60); else hold | :127-134; World_Config live |
| G3 | The wake push: one notch, one Cycle, never over a cause-held retreat; consumed whether or not it moved | :136-147, :268-301 |
| G4 | `DialState.maneuver = {p, g, a, c}` (+ `push`), additive; `serializeDialState_` keeps it | :301; compressLifeHistory.js:1654 |
| G5 | `maneuverFactor_` → `maneuverClimbOdds` 1.5 / `maneuverRetreatOdds` 0.5; 1 when goalFilter differs from the goal | maneuverEngine.js:344-352; engine94SheetContract.js:1053-1054; World_Config live |
| G6 | Readers of posture: home roll (head of household only, 'home') generationalWealthEngine.js:2389-2392, :2409; solo door ('establish') householdFormationEngine.js:434-436; casino (no filter) casinoLedgerEngine.js:1236-1239; relocation misfit lane (no filter) migrationTrackingEngine.js:784; civic-openings movers (climb) runCareerEngine.js:1857-1858; field change (climb + openness) :1954-1959 | grep, all five dirs |
| G7 | Rolls that read no posture: romance step bondEngine.js:842-873; friendship→romance flip :2493-2498; GC courtship :2717, lottery :2926; births `checkBirth_` generationalEventsEngine.js:1156-1192 (per citizen, caller :587); promotion order `promotionWait_` runCareerEngine.js:164-167 with `liftOf` :634, budget roll :652-660; pursuit die `applyPromotionDie_` :538-600; heritage business HERITAGE_BIZ_ROLL generationalWealthEngine.js:2841-2847, :3497 | code read |
| G8 | Phase order: Maneuver :747 → Career :748 → Generational :752 → Bonds :771 → HouseholdFormation :773 → GenerationalWealth :774 → Migration :777 → Phase9 Compress :917 (mirror :2478-2508, :2640) | phase01-config/godWorldEngine2.js |
| G9 | Drain queues the push with `u: cycle+1` at Phase 9, after Phase 5: a wake's push lands at the fire after next | compressLifeHistory.js:836-846, :500 |
| G10 | Intake col K carries the resolved tension's question text, not an action | citizen-wake.js:580-588, :612-615 |
| G11 | 70 intake rows ever carry col K (56 PRESS, 11 CONVO, 3 general wake); `pushFromResolves_` returns +1 on 6, −1 on 1 | live read 2026-12-11, function run on col K |
| G12 | General wake rows C110–C119: 247; 177 citizens; 155 woke once | live read 2026-12-11 (dayparts morning…nightly) |
| G13 | Stated pursuits: a phrase search of the 37 general wake rows C118–C119 found none; across 689 general wake rows one wish (POP-01160, C113, "a raise") | live read 2026-12-11; method: word search, not the classifier |
| G14 | Classifier: Haiku 5.5 on OpenRouter, paid per call; triple pass = one call returning EVENT \| AFFECT, TENSION, RESOLVES | reflectionClassifier.js:14-27, :318-391 |
| G15 | `classifyTripleReflection_` is used by scripts/citizen-wake.js (:520, :532), citizen-exchange.js (:184), civisJournal.js (:544), cron-work-wake.js, cron-civic-run.js, citizenVoice.js, classifierGate.js, lib/jobStatementRows.js, lib/personaProvider.js | grep 2026-12-11 |
| G16 | Intake append from the wake: cols A–K positional; live header carries A–H only (I–K written headerless) | citizen-wake.js:612-615; live read |
| G17 | Drain reads intake by fixed column numbers (A–K) | compressLifeHistory.js:128-133, :421-447 |
| G18 | A woken citizen's one tool searches only their own page | lib/citizenMemoryTool.js:1-27 |
| G19 | The standing line already tells a citizen at hold "What you're playing for…" (the rung goal) | lib/wakePerception.js:1040-1047 |
| G20 | Promotion writer boundary: ENGINE clock, Tier 3–4, income > 0, non-sports | runCareerEngine.js:440-449 |
| G21 | Births: at most 1 a Cycle citywide (seasonal limit, row order) | generationalEventsEngine.js:972-976, :585 |
| G22 | `lifeEventPremiseLean` 0.2, `lifeEventUpChance` 0.6; no aim/aim-duration key exists | World_Config live |
| G23 | New milestones (births) fire only for ENGINE/CIVIC clocks; bondEngine.js and the home roll carry no clock gate | generationalEventsEngine.js:520-522; grep "GAME" bondEngine.js (0 hits); grep "GAME|clock" over generationalWealthEngine.js:2300-2412 (0 hits) |
| G24 | A posture or goal change rebuilds `dialObj.maneuver` whole (`{p, g, a, c}`), dropping any other field on it | maneuverEngine.js:301 |
| G25 | The medium promotion break was found near-inert: it reorders a queue that draws only when the business budget fires (~1 in 10 Cycles citywide) | 286 plan :277; runCareerEngine.js:650-654 |
| G26 | Doctrine §18: every cron is a life; the harness hands it the sim and never tells it what to write; what it wants is the product | docs/SIM_DOCTRINE.md:187-205 |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 0 | Register this plan: docs/index.md, back-link from the 286 plan (N31, R2-1) and the ROLLOUT row; one commit. | rb | done 12-12 |
| 1 | **Read and keep the aim.** `maneuverEngine.js`: a read-only peek at pending Reflection_Intake rows (applied ≠ yes, col L) at Phase 5; newest row per citizen wins; HOME resolves to establish when no household; PARTNER takes the same row's col I as its person; store `DialState.maneuver.aim {g, t, c, n}` (n = what "reached" compares against); clear on reached (married / a new [Birth] / a promotion or new employer / owned / household formed), on LETGO, on a newer aim; carry `aim` through the :301 rebuild (G24); GAME citizens get an aim-only entry for PARTNER and HOME. `maneuverFactor_` gains the aim branch (blocked by debt/standing); helper for the posture-reading sites. `compressLifeHistory.js`: `RI_COL_AIM = 12`; the drain also stores aims from rows Phase 5 did not see (a wake landing mid-fire). Counts on `S.maneuver.counts` (aimed, blocked, reached, by kind) + Logger. Suites: scripts/maneuverEngine.test.js, compressLifeHistory.dial.test.js — no-aim rows byte-equal to today. | rb | built 12-12 (e286-aim), diff read |
| 2 | **Household rolls.** Home: the factor is the larger of the head's today-factor and any adult member's aim (R3: a household event is every member's — 286 plan :291). Establish: inherits from Task 1. Child: `checkBirth_` × the citizen's aimed factor before the 0.0005 floor. Suites: homeSale.test.js, engine339Births.test.js. | rb | built 12-12 (e286-aim), diff read |
| 3 | **Partner.** Step chance and flip chance × the pair's larger aimed factor; a named person narrows it; GC courtship and lottery untouched (§10); marriage bar untouched (§11). Suites: compressLifeHistory.bond.test.js or a bondEngine fixture through the real entry. | rb | built 12-12 (e286-aim), diff read |
| 4 | **Work.** `liftOf` × aimed factor; die lean +1 capped at 1; mover pool and field-change admit an aimed citizen as at climb. Suites: employerSuccess.test.js, careerEngineReach.test.js. | rb | built 12-12 (e286-aim), diff read |
| 5 | **Bench, then PROD.** SANDBOX 1004 per docs/reference/DEPLOY.md (re-read it and `ps` before booking). a = PROD; b = candidate, no aims: every written tab equal to a, same draw count, 0 new Engine_Errors; c = candidate + planted bench-only intake rows (one per aim kind, a debt-retreat citizen aiming HOME, a GAME citizen aiming PARTNER and one aiming WORK, a minor, a PARTNER with and without a named person; labelled non-canon): read by per-call-site counters (aim applied / blocked at each roll), not outcomes — one fire cannot show ×1.5 on a 1-in-100 roll, and the first changed outcome shifts the shared draws for everyone after; `maneuver.aim` persisted, rows applied = yes; d = a second fire on c: aims still held, LETGO and newer-aim rows clear. The factor itself is proven in paired fixed-seed fixtures (Tasks 1–4). Then PROD with the smoke note; truth docs in the same commit (SHEETS_MANIFEST.md:13 col L, SIMULATION_LEDGER DialState, ENGINE_COUPLING_MAP.md:104, stub map). **Done 12-12 15:02:** benched (a–d, s, e / f, g), PROD stage 128 @263, DEPLOY + DEPLOY_HISTORY + PIN + stub map written; SHEETS_MANIFEST col L and the coupling map note with Task 7 | rb | done |
| 6 | **Classifier line.** `lib/reflectionClassifier.js`: a superset pass (triple untouched for its other callers, G15) adding `AIM:` last; parse is pure and runs after the TENSION split. Suite: reflectionClassifier.test.js — parse cases only (no paid gate run). | rb | built 12-12 (e286-aim); parse suite NOT run — the spend guard blocks a hand-run of reflectionClassifier.test.js; needs the unlock before Task 7 |
| 7 | **The wake writes it.** `scripts/citizen-wake.js` :532 uses the superset pass; col L appended at :612-615; dry run logs the aim. Lands only after Task 5 is on PROD. Before landing: check each Reflection_Intake reader for positional or row-length reads (dumpBeatTabs, drainReflectionBacklog, buildCitizenWeekDigest, extractBondsFromWakes, jobStatementRows). | rb | not started |
| 8 | **Live read, four Cycles.** Aims written per kind; every aimed row read by hand against its words; wake EVENT/AFFECT distribution vs the four Cycles before; aimed rolls and reached aims from the counts. Reported as found, including zero. | rb | not started |

## Calls for the owner

None. Every candidate traced through the design and the rulings:
- How long an aim counts — answered by N31 (wakes build on wakes) with G12 and the spot-pick precedent; see Design.
- Wishing vs going after — N31: the wake is the citizen's chance to *try*; only a stated pursuit counts.
- Whether going after one thing costs the others — the design changes no unaimed roll (Goal: no new outcome).
- Whose aim counts for the household's house — R3 (286 plan :291): every member's life.
- A ballplayer's love life — R3 and G23; his job stays the sports layer's.
- Weighting the GC lottery — §10: no.
- Asking the citizen what they want — 2026-11-21, N31, §18: no.

Example the design was traced on (real rows, 2026-12-11): Priya Nair (woke 2026-12-10 morning; Downtown, married, one child, family household, owns her home; ambition 51 → hold). Today her weekly chance of a second child is 0.002 × 1.25 = 0.25% before the season and her family dial (generationalEventsEngine.js:1168-1176). If a wake of hers says she is going after a second child: 0.375% each week until a child comes, she lets it go, or a later wake names something else. Mina Temp (woke 2026-12-11) going after a house changes nothing yet: her carry fails (≈$44.9K mortgage + $8.0K tax > 30% of $171.5K, generationalWealthEngine.js:1862-1863, :1894-1898, Jack London median rent $3,034) — the aim never opens a gate.

## Acceptance

1. With no aims, the candidate fire equals PROD on every written tab with the same draw count — bench arm b.
2. A planted aim weights only its own roll(s) for that citizen, as the table above says; blocked cases are unchanged; the aim holds across fires and clears on reached / LETGO / a newer aim — bench arms c, d (counters) and fixed-seed fixtures (the factor).
3. Live: the Aim column fills from wakes; every aimed row matches its words on a hand read; wake tag distribution holds — Task 8, four Cycles.
4. GC lottery and courtship, the marriage bar, Tier, UNDOCKED and every unaimed roll are untouched — diff read + arm b.

## Pre-mortem

1. **Nobody aims (§15).** G11–G13: today's wakes almost never state a pursuit. Attack: this is a weight on rolls that fire anyway, not a threshold; the rate is the citizens'; the 2026-11-21 and N31 rulings rule out a prompt that asks. A zero in Task 8 is reported to the owner as evidence.
2. **The new prompt line moves EVENT/AFFECT tags (dials).** Attack: superset pass for the wake only, AIM line last, dual parse unchanged; Task 8 compares the distribution; revert is the wake back on the triple pass.
3. **Wishes read as aims.** Attack: the prompt line takes only what the speaker says they are doing or about to do; hand read of every live aim. No paid gate run (no money on tests).
4. **Double read / mid-fire wake.** Phase 5 peek + Phase 9 store write the same aim; idempotent; arm c plants rows before the fire, and a unit case covers a row first seen at Phase 9.
5. **Birth cap.** One birth a Cycle citywide (G21) can swallow an aimed birth in row order. Not this row's; goes to the cycle gap log.
6. **WORK barely reaches.** The promotion line draws only when the business budget fires (G25); the die lean and the mover pool carry most of it. Read in Task 8; not widened here.
7. **Stale aims.** An aim held for many Cycles by a citizen who never wakes again. Attack: reached / LETGO / newer-aim clears; the count of aims held and their age is on `S.maneuver.counts` for Task 8.
8. **Standing line says one goal, the citizen said another** (G19 shows the rung goal at hold). Held: reading the aim back needs an ECL pool (Design §ECL).

## Open proofs

| # | Claim | Proof |
|---|---|---|
| P1 | Priya Nair's family dial reads ×1.0 at the roll (example figures) | `getCitizenDialBands_` on her live row at bench |
| P2 | No Reflection_Intake reader breaks on a 12th column | Task 7 reader check |
| P3 | Adding the AIM line leaves EVENT/AFFECT tags as they are | Task 8 distribution read |

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Adversarial diff review (in-session Opus agent, read-only; agy out of quota, no codex window) 2026-12-12 | subagent | this section | No blocker, no major; 5 minor verified by probe. Folding before the bench: the drain re-storing an aim Phase 5 ruled moot; an aim Phase 5 cannot persist (no dial base) being weighted; site counters counting where the aim changed nothing. Recorded for later tasks: `scripts/drainReflectionBacklog.js` drops col L (Task 7); `parseAimValue_` reads "let go of the job" as no aim (Task 6). Checked clean: no-aim Phase 5 equals main (probe against main's file), the serialiser carries an aim-only maneuver, no reader of `DialState.maneuver` misreads an entry with no `p`, casino and relocation never see the aim, the 0.5 step cap holds, 28 new names collide with nothing. Spec notes, both as the plan says: a WORK aim opens the mover pool and the field change (a gate, not a scale); a wake-push retreat does not block an aim. Not checked by the reviewer: a whole-fire differential (the bench's arm b). |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|

## Changelog

- 2026-12-11 (research-build) — Plan written from the code and live reads: the classifier's closed AIM line → intake col L → Phase5-Maneuver → existing rolls × the climb odds. Nothing built. No call for the owner: an aim holds until reached, let go or replaced (N31).
- 2026-12-12 (research-build) — Go given on the build. Tasks 1–4 and 6 building on branch e286-aim (worktree, suites only; no bench, no sheet write, no paid run, citizen-wake.js untouched). Advisor read before the build added fixtures the suite list did not name: unfiltered readers (casino, relocation misfit) still read 1 for an aimed citizen; NONE never clears a standing aim; an aim reached in the same fire still clears; short rows and a narrow intake grid read as no aim; a head in debt retreat with a member aiming HOME is pinned in a test and shown to the owner before PROD. External review not yet sent (agy-rb on a usage screen, no codex window up); it is folded before the bench.
- 2026-12-12 (research-build) — Tasks 1–4 and 6 built on e286-aim (tip `fd230bcdd`, 7 commits), the engine diff read at the line, suites re-run by rb: maneuverEngine 92 / 0, compressLifeHistory.dial 81 / 0, homeSale 45 / 0, engine339Births 10 / 0, engine302Marital 126 / 0, careerEngineReach 47 / 0, employerSuccess 106 / 2 (the same two fail on main). A 60-world no-aim differential of Phase 5 and Phase 9 against main: equal. Decided in the build, each checked: (1) a `GC:` courtship romance takes no PARTNER weight (the step loop walks them; §10); (2) CHILD is reached on NumChildren rising, since trimming drops `[Birth]` lines; (3) an aim already true when said (married, owns) is dropped and counted moot; (4) the baseline is taken at Phase 5 only — a mid-fire row is stored at the drain and baselined next fire; (5) the peek reads the rows the drain marks (event or affect present), so an aim on a row with neither tag is never read — Task 7 writes a row only with a tag; (6) a held work setback (lift below 1) stands against a WORK aim — rb changed the built 'larger of the two' (`fd230bcdd`): the aim does not lift over an outcome the engine gave. **For the owner before PROD — the plan's own rule, pinned:** a household whose head is in debt retreat and whose other adult member aims HOME rolls the home purchase at ×1.5 instead of ×0.5 (threshold 0.005 → 0.015); a head in retreat aiming HOME himself stays ×0.5. Not done: Task 6's parse suite (guard), the truth docs (Task 5's commit), the bench (the sandbox is on engine.295's until it comes off).
- 2026-12-12 (research-build) — Review fold built on e286-aim (tip 1d4dd1c34), diff read at the line, suites re-run by rb (maneuverEngine 92/0, dial 87/0, homeSale 46/0, births 11/0, marital 127/0, careerReach 47/0, employerSuccess 111 pass + the same 2 fails as main): Phase 5 records the intake rows it ruled on (`S.maneuver.aimRows`, created only when a row is ruled on) and the drain stores an aim only from rows not on it; a citizen whose DialState has no base gets no aim weight this fire (the drain stores the word, the next fire baselines it); site counters count only where the aim changed the roll's number (`work.die` when the lean rose, `work.fieldChange` when the aim admitted the citizen, `partner.*` once per bond, `home.member` when it replaced a smaller factor). The builder agent's 60-world no-aim differential against 6f8074bcf: equal on all 60 (agent's claim; the bench's arm b is the whole-fire check). Bench push script repaired before first use: a pasted block from the engine.295 script removed, candidate → 1d4dd1c34, markers extended; both modes dry-run clean.
- 2026-12-12 (research-build) — Bench done on SANDBOX 1004 (`output/research-build/2026-12-12-e286-bench/RESULTS.md`): candidate `1d4dd1c34` with no aim words equals PROD on a whole fire (every tab but the fire's own stamps); with the aim words, ten aims stored (1 blocked by a debt retreat, a GAME WORK ignored, the minor barred), two rolls ran at the aimed odds, no outcome flipped that week; a second fire let one go, replaced one, kept one through a NONE. A combined arm with engine.295 merged (`becb5668f`, branch `stack-e295-e286`) reproduced both. Not on PROD: the debt-household case is still to be shown first.
- 2026-12-12 (research-build) — Correction to the bench line above: arm c reached two roll sites only (`partner.step`, `factor.establish`). The planted child, home and work citizens did not pass the gates ahead of those rolls (25 years old against the birth floor of 26; net worth short of 35% of the house; the promotion die's own fire chance), so those sites stand on the suites alone. What the bench proves: with no aim word the candidate is PROD on a whole fire; aims are stored, blocked, ignored, let go, replaced and kept as designed. Two wide arms (72 rows: citizens who pass the gates) are built (`run-wide.sh`) and wait on the bench script's 200-version cap being cleared; they run before Task 7.
- 2026-12-12 (research-build) — Wide arms fired on a stage 126 base (RESULTS.md §Wide arms e / f): both PASS, 0 new errors. With the word: 70 aimed; child roll 12 calls, home purchase roll 14 calls at the aimed odds, no outcome flipped in the week; the work roll reached 0 of 25 aimed employees (die fires on 5% of staff, no firm gave a promotion, no civic slot filled). Without the word: no aim line. The merged tree (`becb5668f`) is the PROD candidate: six files on stage 126.
- 2026-12-12 (research-build) — Ruled: a head in debt retreat with another adult member aiming HOME — the member's aim wins (the household's purchase roll reads 1.5, not the head's 0.5), as built (`homeSale.test.js` CASE 7). The head's own aim stays blocked by his debt. PROD moved to stage 127 at 14:06 (pipeline.133, four other files); one combined arm g on the stage 127 base before the push.
- 2026-12-12 (research-build) — Arm g (stage 127 base, the pushed tree) PASS, 0 new errors. Landed on main by fast-forward (`f93721101`), PROD stage 128 @263 at 15:02 — inert on live until Task 7 writes col L. Suites on main: maneuverEngine 92 / 0, homeSale 46 / 0, employerSuccess 113 / 0 (the two earlier failures were the worktree's path, not the code), dial 87 / 0, careerEngineReach 47 / 0. The classifier's aim parse landed uncalled; its suite not run (spend guard). The push did not re-read DEPLOY.md and landed during engine-sheet's bench — note left for that lane.
