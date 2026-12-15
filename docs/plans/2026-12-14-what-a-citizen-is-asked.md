---
title: What a Citizen Is Asked Plan
created: 2026-12-14
updated: 2026-12-14
type: plan
tags: [citizens, wake, draft]
sources:
  - lib/provocationBank.js, lib/citizenWakePrompt.js, lib/wakePerception.js (renderOwnRecord), lib/displacementFrame.js
  - scripts/citizen-wake.js, scripts/citizenVoice.js, scripts/citizen-exchange.js
  - commits 7744ec0e2, a482dceb6 (the 2026-12-14 question filter and deletion)
  - output/research-build/2026-12-14-hardship-out/ (tension-before.json, tension-removed.json)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — pipeline.135"
---

# What a Citizen Is Asked Plan

**Ruling (2026-12-14):** approved at pickup: a feeling a citizen draws from what their world shows is theirs and is not filtered out of their voice; the questions a wake puts to a citizen cover everything that happens in that citizen's world; the stored-question rent / hardship filter (hand-back and carry) is lifted. Everything else below that is sim-facing goes to him line by line.

**Goal:** every question a wake puts to a citizen comes from that citizen's own week and record — the reason they were woken first — and presupposes nothing their record does not hold; nothing the citizen says is filtered on the way back to them.

**Rows:** pipeline.135 · **Owner:** research-build

## What is true today (read 2026-12-14)

| # | Fact | Evidence |
|---|---|---|
| F1 | No question template anywhere in the wake, interview or exchange path names rent, money, housing or hardship. A zero: one grep over provocationBank, citizenWakePrompt, nextChapter, spotPick. | grep 2026-12-14 |
| F2 | 49 of the last 90 logged daily wakes were asked a generic question (`likes_irritation` 13, `leisure_spot` 13, `leisure_night` 7, `block_notice` 6, `likes_delight` 5, `self_disposition` 3, `morning_ahead` 2); 11 more `people_neighbor` (a co-resident named as if there were history). About 20 came from the citizen's own life (`question` 8, `lived_event` 6, `people_bond` 5, `self_trajectory` 1). | logs/citizen-wake.log(+.gz) `provocation=` |
| F3 | The pick is a uniform hash over every template whose signal is present; the six always-available generic templates are in every pool, so a citizen with a full week is as likely to get "some small thing's been grating on you" as a question about it. | lib/provocationBank.js:121-142 |
| F4 | The reason a citizen was woken does not reach the question except a lived event (death, hospital, birth, retirement, promotion) and a sports-feed `[Question]`. A show-night wake (UNDOCKED) and a spot wake get the ordinary hash pick. | citizenWakePrompt.js:103-112; selectProvocation signals carry no slot / show |
| F5 | What the wake shows but never asks about: the week's life lines and day moments, family, health, work and the citizen's business week, the paper's mention of them, a bonded citizen thinking of them, their own sports-feed rows, their UNDOCKED nights, their money and home record. | citizenWakePrompt.js:52-98 vs provocationBank BANK |
| F6 | Templates presuppose what the record may not hold: "are you just worn down" (`likes_irritation`), "quietly dreading" (`morning_ahead`), "After a day as a <occupation>" for a retired citizen (`leisure_spot`), "the truth of how things are between you two" for a co-resident with no bond (`people_neighbor`). | provocationBank.js:84-111 |
| F7 | Of 52 rent-themed questions (42 deleted 12-14 + 10 still stored), the authors' own records (live 12-14): renters 34, owners 7, no home line 11; rent over half their income 3; debt level 4+ 10. Most ask about the city or the hood, not their own rent. | scratchpad measure, 2026-12-14 |
| F8 | What they were shown: the neighborhood texture through C119 said "rents climbing, households stretching to stay", "rents are high", "rent signs keep appearing" (texture files C107–C119; C120: none) — the HOUSING_PRESSURE_HIGH words replaced by engine.403 on 2026-12-12. | output/neighborhood_texture_c1xx.md |
| F9 | The record line (every wake through buildVoicePrompts) gives rent as a share of household income and adds "— over half" above 50%; 42 of 1,082 citizens get that phrase today; median share 23%. It is the only evaluative phrase in the record. | wakePerception.js:1021-1034; live ledger |
| F10 | The stored-question filter runs at six places (hand-back and carry) in three scripts; the page read-back has its own (`displacementIn`); the newsroom gate (articleContamination) and the daily pack share the same lib. Exchange debate, personaProvider and cron-desk-run read stored questions unfiltered. | citizen-wake.js:137,575; citizenVoice.js:179,513; citizen-exchange.js:81,211; wakePerception.js:626 |

## Scope

In: the questions the system itself puts to a citizen — the provocation bank, the lived-event and question overrides, the stored questions handed back, the exchange's shared-question stance.
Out: questions other seats write (a reporter's interview question, a council canvass ask, a worker's asked question) — those are other pipelines' words in other files; the newsroom gate; engine life lines (Task 6 asks).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Lift the stored-question filter: remove the `hardshipQuestion` hand-back and carry checks at the six call sites (F10); the lib stays for the newsroom gate. Restore the 42 deleted questions from tension-removed.json as they were (status, Cycle), between wakes, read back. The page read-back filter (wakePerception.js:626) comes off too. Suites: citizenVoice.voiceOne, exchange.turns, wake.voiceRoute. | rb | not started |
| 2 | The reason they were woken leads: the show slot asks about their UNDOCKED night, the spot slot about their place, an owed milestone about that milestone — the same override shape as the lived event. Signals passed from citizen-wake into selectProvocation. | rb | not started |
| 3 | The pool comes from their week: one template per thing the wake shows (F5), each gated on that signal being present for this citizen; the pick draws own-life templates first, the generic ones only when nothing of theirs is present; the same template is not asked of the same citizen twice running (last pick kept in the wake state file). | rb | not started |
| 4 | Every template passes the truth test: it presupposes only what this citizen's record and week hold (F6 fixed: no "worn down" / "dreading" premise, retired and out-of-work citizens get their own words, a co-resident is named as a neighbour, not a history). The record line drops "— over half" (wakePerception.js:1030); rent, share and income stay. Suite: wakePerception. | rb | not started |
| 5 | The words: every new or changed question line drafted and shown to him word for word, with one citizen's wake before and after as the picture; only approved lines land. | rb | not started |
| 6 | His calls, one at a time; each answer becomes a task here or is logged. | rb | done (Changelog 2026-12-14) |
| 7 | Proof without a model call: a script builds the C121 question for every citizen in the wake pool (live sheets, no generate) and counts by template: own-life share before vs after, 0 citizens asked about a thing their record lacks. Then the next three live wakes read at the log. | rb | not started |

## Acceptance

1. A rent / priced-out question a citizen writes is stored and handed back like any other — proven by the suites and one store read after a live wake.
2. Over the C121 pool, a wake with any own-life signal is asked about its own week — proven by the Task 7 count (generic share falls from 49/90 to only citizens with nothing in their week).
3. A show-night or spot wake is asked about that — proven by the Task 7 count over the reserved slots.
4. No question presupposes what the record lacks — proven by the Task 7 check per template gate.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Inventory of every question source | rb (Sonnet subagent, verified at the lines) | this plan §What is true today | read-only |
| Advisor pre-plan check | rb | in-session 2026-12-14 | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Breadth is fixed at the input (what is asked), never by filtering what the citizen says | ruling 2026-12-14 · rb | §Ruling |
| A2 | Question templates stay in the code bank, words approved line by line | rb | lib/provocationBank.js |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | With the C119-and-earlier texture words gone (F8), rent questions fall on their own | rb | count rent-themed stored questions opened C121–C123 | F7, F8 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Question lines as an Event_Content_Ledger pool (like the life lines) instead of the code bank | rb | sheet-side variety and approval | held for him |
| N2 | The unwired AIM classifier line (reflectionClassifier.js:398-436) reading what a citizen goes after | subagent inventory | a goal signal for questions | parked — owned by engine.286 [[2026-12-11-the-wake-is-a-turn]] |

## Open questions

- None open. Question wording comes to him at Task 5.

## Changelog

- 2026-12-14 (research-build) — Created from the code read, the wake logs and a live-record measure; the stored-question filter lift approved at pickup.
- 2026-12-14 (research-build) — Restore of the 42 deleted questions left to rb: restored (their own words; the lift keeps the same kind from now on; each ages out at 12 Cycles). Into Task 1.
- 2026-12-14 (research-build) — "— over half" left to rb: dropped, the numbers stay (the record states facts; no evaluative phrase). Into Task 4.
- 2026-12-14 (research-build) — The owed engine money-strain life lines are engine.410 (engine-sheet, branch e410-money-lines); out of this plan.
- 2026-12-14 (research-build) — Page read-back filter: his yes, lifted. Into Task 1.
- 2026-12-14 (research-build) — The 12 ECL lines off since 12-14, his yes: 11 stay off (8 fire on a wealth band alone; 2 state a rent world; 1 reports a savings loss that does not happen); the community organizer's work line back on — Event_Content_Ledger row 22 Active yes, read back, every other row unchanged (output/research-build/2026-12-14-p135/ecl-on.js).
