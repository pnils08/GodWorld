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
| F2 | Of the last 90 logged daily wakes (each logged twice; counted once): 49 asked a generic question (`likes_irritation` 13, `leisure_spot` 13, `leisure_night` 7, `block_notice` 6, `likes_delight` 5, `self_disposition` 3, `morning_ahead` 2, `night_behind` 0); 11 `people_neighbor` (a co-resident named as if there were history); 10 hood- or city-level (`block_texture` 6, `city_sports` 4); 20 from the citizen's own life (`question` 8, `lived_event` 6, `people_bond` 5, `self_trajectory` 1). | logs/citizen-wake.log(+.gz) `provocation=` |
| F3 | The pick is a uniform hash over every template whose signal is present; the always-available generic templates sit in every pool (6 at morning, evening and night; 5 at midday and afternoon), so a citizen with a full week is as likely to get "some small thing's been grating on you" as a question about it. | lib/provocationBank.js:64-113,121-142 |
| F4 | The reason a citizen was woken does not reach the question except a lived event (death, hospital, birth, retirement, promotion) and a sports-feed `[Question]`. Every other reserved reason gets the ordinary hash pick: an owed wake for a chaos hit, a big casino night, a hospital stay or an arrest (when the lived line is not loaded or already spent), a retirement milestone, a show night (UNDOCKED), a spot ask. | wakePerception.js:1407,1424,1434,1447,1465; citizenWakePrompt.js:103-112 |
| F5 | What the wake shows but never asks about: this Cycle's own life lines and day moments, health, the citizen's business week, the paper naming them (not the hood-only "ran a piece touching <hood>" fallback), a bonded citizen thinking of them, their own sports-feed rows, their UNDOCKED nights; and the standing part of their life — family, standing, opinions, own past reflections, carried questions, money and home record. `c.life` mixes older salient lines and pins with this week's (`week.lines`). | citizenWakePrompt.js:24-98; citizen-wake.js:364-374 |
| F6 | Templates presuppose what the record may not hold: "are you just worn down" (`likes_irritation`), "quietly dreading" (`morning_ahead`), "After a day as a <occupation>" for a retired or out-of-work citizen or a child (`leisure_spot`), "the truth of how things are between you two" for a co-resident with no bond (`people_neighbor`). | provocationBank.js:84-111; wakePerception.js:327,337; citizen-wake.js:89 |
| F7 | Of 52 rent-themed questions (42 deleted 12-14 + 10 still stored), the authors' own records (live 12-14): renters 34, owners 7, no home line 11; rent over half their income 3; debt level 4+ 10. Most ask about the city or the hood, not their own rent. | scratchpad measure, 2026-12-14 |
| F8 | What they were shown: the neighborhood texture through C119 said "rents climbing, households stretching to stay", "rents are high", "rent signs keep appearing" (texture files C107–C119; C120: none) — the HOUSING_PRESSURE_HIGH words replaced by engine.403 on 2026-12-12. | output/neighborhood_texture_c1xx.md |
| F9 | The record line (every wake through buildVoicePrompts) gives rent as a share of household income and adds "— over half" above 50%; 42 of 1,082 citizens get that phrase today; median share 23%. It is the only evaluative phrase in the record. | wakePerception.js:1021-1034; live ledger |
| F10 | The stored-question filter runs at six places (hand-back and carry) in three scripts; the page read-back has its own (`displacementIn`); the newsroom gate (articleContamination) and the daily pack share the same lib. Exchange debate (also without the 12-Cycle expiry, citizen-exchange.js:391-409), personaProvider and cron-desk-run read stored questions unfiltered. Four scripts write the store with no shared lock. | citizen-wake.js:137,575; citizenVoice.js:179,513; citizen-exchange.js:81,211; wakePerception.js:626 |

## Scope

In: the questions the system itself puts to a citizen — the provocation bank, the lived-event and question overrides, the stored questions handed back, the exchange's shared-question stance.
Out: questions other seats write (a reporter's interview question, a council canvass ask, a worker's asked question) — those are other pipelines' words in other files; the newsroom gate; engine life lines (Task 6 asks).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Lift the stored-question filter: remove the `hardshipQuestion` hand-back and carry checks at the six call sites (F10) and the page read-back filter (wakePerception.js:626); `hardshipQuestion` leaves lib/displacementFrame.js (no caller left), its header says the lib is the newsroom gate's and the daily pack's. The exchange debate reads open questions through the same 12-Cycle expiry as the wake. Restore the 42 deleted questions from tension-removed.json as they were (status, Cycle): no wake, exchange or interview process running, the Mags bot's flush accounted for; read back, and read again after 35 minutes. Suites: citizenVoice.voiceOne, exchange.turns, wake.voiceRoute, wakePerception. | rb | done (this commit; 35-min read-back in Changelog) |
| 2 | The reason they were woken leads. Order: his `[Question]` → the lived line → the slot's own reason (owed chaos / casino / hospital / judicial / retirement milestone, show night, spot ask) → the week. `spotPick.prepare` runs before the prompt is built; the spot reason applies only when an ask is actually put to them. The reason travels on `c` (no new positional argument to buildVoicePrompts; the interview path and its test stub keep their shape). | rb | done, live `68dd2e0a5` |
| 3 | The pool is tiered. Tier 1, this Cycle's own: a template per this-Cycle signal (F5 first group), each gated on the raw field (week lines with bookkeeping lines left out, a named paper mention, a ripple, own feed rows, a business week with factors, a current health state). Tier 2, their standing life: family, bonds, home and money record, work, UNDOCKED history. Tier 3 the generic floor. The pick draws from the highest tier that has anything. No repeat: the citizen's last pick (template and the line it latched) is passed into `selectProvocation` (it stays pure) and skipped when the tier holds another; written to the wake state only on a live wake after the page append — dry runs and interviews write nothing. | rb | done, live `68dd2e0a5` |
| 4 | Every template passes the truth test: it presupposes only what this citizen's record and week hold (F6 fixed: no "worn down" / "dreading" premise; retired, out-of-work citizens and children get their own words; a co-resident is named as a neighbour, not a history). The record line drops "— over half" (wakePerception.js:1030); rent, share and income stay. Suites: provocationBank (T5a–T5e kept: seeded, deterministic, non-empty), wakePerception (the line-85 assertion updated). | rb | done (record line on main aff56e68e; the rest on p135-questions) |
| 5 | The words: every new or changed question line drafted and shown to him word for word, with one citizen's wake before and after as the picture; only approved lines land. | rb | done, live `68dd2e0a5` |
| 6 | His calls, one at a time; each answer becomes a task here or is logged. | rb | done (Changelog 2026-12-14) |
| 7 | Proof. (a) No model call: every citizen of the C121 wake pool at morning, midday and night — the pick, its tier, and a truth check of the latched template against the raw fields (not the signals the pick used). (b) Fixture tests for each reserved reason (five owed kinds, show, spot with and without an ask) and the precedence order. (c) A simulated run of one citizen over several wakes for the repeat rule. (d) Live: the C121 wakes' `provocation=` and `slot=` in the log against the F2 baseline. | rb | in progress — 7a/7b/7c done; 7d the live wakes from 2026-12-15 07:30 |

## Acceptance

1. A rent / priced-out question a citizen writes is stored and handed back like any other; the 42 are back — proven by the suites and a store read after a live wake.
2. A wake with anything of its own this Cycle is asked about it; the generic floor is reached only by a citizen with nothing in tiers 1–2 — proven by Task 7a over three dayparts and Task 7d against F2.
3. Every reserved reason leads its wake's question, in the stated order — proven by Task 7b (live C121 slots counted too, a zero reported as a zero, not a pass).
4. No question presupposes what the record lacks — proven by Task 7a's raw-field check.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| agy diff review | agy | [[../../output/antigravity/2026-12-14-review-p135-diff]] | SHIP-WITH-FIXES → 5 of 6 folded `14b190aeb`, #5 pre-existing to the gap log |
| Inventory of every question source | rb (Sonnet subagent, verified at the lines) | this plan §What is true today | read-only |
| Advisor pre-plan check | rb | in-session 2026-12-14 | read-only |
| agy plan review | agy | [[../../output/antigravity/2026-12-14-review-p135-plan]] | HOLD → 7 findings, all verified at the lines, folded |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Breadth is fixed at the input (what is asked), never by filtering what the citizen says | ruling 2026-12-14 · rb | §Ruling |
| A2 | Question templates stay in the code bank, words approved line by line | rb | lib/provocationBank.js |
| A3 | Every owed kind, show and spot reason leads; precedence stated; spot gated on an ask put to them | agy #1–2 · rb | review §1–2; wakePerception.js:1407-1465; citizen-wake.js:446-459 |
| A4 | Tiers by this-Cycle vs standing signals; raw-field gates; edition hood fallback is not a mention | agy #3 · rb | review §3; citizen-wake.js:364-374; citizenWakePrompt.js:45-47 |
| A5 | Signals ride on `c`; selectProvocation pure; last pick written only on a live wake | agy #4 · rb | review §4; citizen-wake.js:155; citizenVoice.voiceOne.test.js:41 |
| A6 | Debate reads through the expiry; hardshipQuestion removed; restore timed against the writers | agy #5 · rb | review §5; citizen-exchange.js:391-409 |
| A7 | Proof split: raw-field truth check, fixtures for reasons, repeat simulation, live log vs F2 | agy #6 · rb | review §6 |
| A8 | F2, F3, F5, F6 corrected | agy #7 · rb | review §7 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | With the C119-and-earlier texture words gone (F8), rent questions fall on their own | rb | count rent-themed stored questions opened C121–C123 | F7, F8 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Question lines as an Event_Content_Ledger pool (like the life lines) instead of the code bank | rb | sheet-side variety and approval | held for him |
| N3 | A shared lock on logs/citizen-tension-state.json across its four writers (wake, citizenVoice, exchange, personaProvider) | agy #5 | no lost write between writers | held — pre-existing; to the cycle gap log |
| N4 | cron-desk-run reads stored questions with `<= 12` (wake expires at `>= 12`); personaProvider has no expiry | agy #5 | one expiry everywhere | held — other pipelines; to the cycle gap log |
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
- 2026-12-14 (research-build) — agy review HOLD, 7 findings verified at the lines and folded: every reserved reason leads in a stated order, spot only with an ask; tiered pool on raw fields; signals ride on c; debate through the expiry; proof split; F2/F3/F5/F6 corrected.
- 2026-12-14 (research-build) — Task 1 built and live: filter off at the six sites and the page read-back; hardshipQuestion out of the lib; debate through the expiry; 42 restored in place (41 citizens, read back 42/42, others identical; output/research-build/2026-12-14-p135/). "— over half" dropped. Suites: wakePerception 300/0, voiceOne 5/5, exchange.turns 3/3, wake.voiceRoute 3/3, provocationBank 9/9, articleContamination PASS.
- 2026-12-14 (research-build) — Task 5: the 25 question lines shown with three citizens' before/after (Tom Jilner, Jia Pena, Janelle Rossi; no model call) — approved as shown, including the four rewrites of lines that presupposed. Asked to add: sports headlines, holidays, the citizen's own memory (their carried questions, past reflections), and the like. Drafting those on branch p135-questions.
- 2026-12-14 (research-build) — Built on p135-questions: reasons lead; one pool of their life (this Cycle ×2, standing ×1) with sports headlines, holiday, weather, carried questions and past words; the floor only when their life is empty; no repeat. Weather approved. agy diff review folded. The 42 restored questions read back 42/42 at 35 minutes. provocationBank 86/0, wakePerception 341/0; agy ran voiceOne / voiceRoute / exchange.turns 11/0.
- 2026-12-15 (research-build) — Task 7a over the whole C120 pool (1,038 citizens x 3 dayparts, no model): world questions weighted 1 vs this Cycle's own 4 and standing 2 (was 31%, now 21%); 0 bad fills, 0 engine words. Three redrafts (work, temperament, shifting) and every added line approved. Landed on main by fast-forward `68dd2e0a5`; on main: wakePerception 341/0, provocationBank 86/0, voiceOne 5/0, exchange.turns 3/0, wake.voiceRoute 3/0. Back-out: a revert commit of the merge range, never a reset. Next: Task 7d, the 07:30 wake's log line (tier=, no throw, lastProv in the wake state) and the week's provocation= against F2.
- 2026-12-15 (research-build) — 7d first read, 07:30 wake: 1 wake (Dan Perez, owed casino slot), tier=reason, provocation=reason_casino — the reason led; 0 errors; lastProv not written, as built (recorded for life / floor picks only). The first pool pick is the 12:30 wake.
- 2026-12-16 (research-build) — Task 7d read through the 07:30 wake: 4 live wakes since 12-15 07:30 (Dan Perez casino, Tariq Jello hospital, Kenji Tanaka show, Austin Reaves hospital), every one reason- or lived-led, 0 errors; no pool pick yet, so the week vs the F2 baseline is unread. Closed on his word; the change stays live.
