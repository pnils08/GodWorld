---
title: grok review — chaos cars and story seeds
created: 2026-12-10
updated: 2026-12-10
type: research
verdict: adopt
tags: [engine, chaos, newsroom, research]
sources:
  - grok lane, commit 5677f2c31 (read-only review of the live tree; moved here from docs/for-claude-review/ 2026-12-10)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.395"
  - "[[index]] — registered"
Ignited plans: engine.395 — [[../plans/2026-12-10-chaos-reaches-the-right-desk]]
---

## Builder rulings (2026-12-10, verbatim)

1. Arrest / medical emergency / workplace accident / de-escalation on a neighborhood roll — **"They are designed to hit citizens , hoods , business"**. Reading: the scopes stay as built; grok's change 1 (person-only outcomes) is not taken.
2. The cop car lowering CrimeIndex on every outcome, an arrest included — **"The idea is chaos"**. Reading: stays as built; grok's change 2 is not taken.
3. Which desk a chaos story goes to — **"It's by vehicle and by who it hit and I'm pretty sure this is incorrect to say they all go safety only"**. Checked at his challenge: the vehicles do hit all three scopes, and the weekly chaos table reaches safety (police, OARI, fire, ticket, theft), health (ambulance) and transit (train) by vehicle (`buildSafetySlice.js:108-118`, `beatSliceKit.js:95`, `buildTransitSlice.js:121`); the story-lead path is the one that files every chaos lead SAFETY / civic — Story_Seed_Deck C101–C119: 17 chaos rows over 11 scenes (ambulance, train, fire, PG&E ×2, garbage, mail ×2, inspector, cop, OARI), every one SAFETY / civic (`buildContractSeeds.js:100`, `:116-122`). Then, on the drafted map: **"Draft as shown"** — who it hit first, then the vehicle (plan Task 1).
4. Which unseen events become stories — **"Named OARI de-escalation, The ship in port, Ice-cream block party, Repeat hits"** (all four).
5. The job — **"Yes, new job"** (engine.395, queued behind engine.394 Task 1 on the sandbox).

## Checked at the line (research-build, 2026-12-10)

| # | grok claim | Verdict | Evidence |
|---|---|---|---|
| 1 | A neighborhood roll can land a person's outcome; the cop car lowers CrimeIndex on an arrest | held (ruled as design, above) | `chaosCarsConfig.js:179-188`, `:388-395` (`chaosOutcomePool_` keeps an outcome with no `scopes`); citizen-only gates `chaosCarsEngine.js:150-164`; C119 world summary :405 `cop_car \| arrested \| neighborhood West Oakland \| CrimeIndex \| -0.15 \| FALSE`; seed `24ab2f3a` |
| 2 | The person's printed line is their first line of the week; the bystander label says "reached" when no one was | held | `buildContractSeeds.js:323-331` (no `chaos-event` hint), `:357-365` (`events[0]`); `seedRecord.js:104-113` label; `24ab2f3a` CitizenEvents: pantry boxes, a bike shop, music, a meeting |
| 3 | Every chaos lead is SAFETY / civic; Rachel's route takes any SAFETY row on domain alone | held for the lead path (see ruling 3) | `buildContractSeeds.js:100`, `:116-122`, `:743-745`; `seedRecord.js:88-90` (domain OR why); deck tally above |
| 4 | A named de-escalation and a named mail theft make no ripple | held | `chaosCarsEngine.js:33-38` (four outcomes), `chaosCarsConfig.js:223-226` |
| 5 | The Tier-1 seed lands on the list the paper does not read; the civic cascade swallows a failed read | held | `applyStorySeeds.js:1332-1346` (ACCOUNTABILITY, citywide, priority 9.5); `cron-civic-run.js:738` `.catch(() => [])`; 0 TRUE floor cells in the C1xx summaries |
| 6 | One hit is two mood seeds; Phase 3 crime and the bond engine read an empty list | held | `finalizeCycleState.js:849-879` (compactStorySeeds_ carries chaos; compactContractSeeds_ excludes only coverage-reaction); `S.storySeeds` first assigned at `applyStorySeeds.js:1492` (Phase 7, `godWorldEngine2.js:862`) after Phase 3 `:698` and Phase 5 bonds `:770` (`updateCrimeMetrics.js:168`, `bondEngine.js:409`) |
| 7 | A failed neighborhood-residual read or write is silent | held | `chaosCarsEngine.js:651-679` (`catch → {}`, write catch empty) |
| 8 | Train: life line this week, platforms next; only four delays carried | held (the carry is engine.290's design; recorded, not changed) | `finalizeCycleState.js:36-39`; `updateTransitMetrics.js:203-206`; `buildTransitSlice.js:135` |

# grok review — chaos cars and story seeds (2026-12-10)

Read-only. Live tree only. No sheet read, no cycle, no wiring card. Cycle examples are the world summaries and the seed dump already on disk.

**Stance:** the fleet runs, and a bad week does move a life, a shop, and a block. The break is what gets called a story. A dice roll aimed at a neighborhood can publish a sentence written for a person, then the seed attaches four other people's unrelated hours and two shops that were only nearby. The list the paper reads and the list that moves next week's mood are not the same list. Do not loosen the throws. A car with no target, a missing demand table, and an arrest tag with no charge weight should keep failing loud. A neighborhood is not a defendant.

Open rows this touches, already filed: engine.11 (waiting on the first Tier-1 hit), engine.248 (a faith car is not built). This file does not open a new row.

---

## How a week of cars is built

Phase 4, last step (`phase01-config/godWorldEngine2.js:712`). `runChaosCarsEngine_` draws 3 to 15 events. The ship is not in that draw. It rolls once, on its own, and only when no episode is already running.

Twelve vehicles live in `utilities/chaosCarsConfig.js`. Cop, ambulance, and the OARI van do not pick a citizen inside that 3-to-15 draw. Their citizen scope is stripped (`chaosCarsEngine.js:108-114`) and replaced by a separate named pass (`:904-951`): a binomial on the hood's care-and-justice count times the share of residents who are on the registry. Everyone else the model counted stays a number. That part matches the care system.

What the 3-to-15 draw still does with those three vehicles is hit a neighborhood, weighted by the same demand (`pickCareJusticeTarget_`, `:409-435`). The outcome pool for a scope is every outcome that does not name a narrower scope (`chaosOutcomePool_`, `chaosCarsConfig.js:388-395`). Arrest, medical emergency, workplace accident, de-escalation, and a substance intervention do not name a scope. A neighborhood roll can land them. The life-state gates (no child arrested, no student in a workplace accident) run only when the scope is a citizen (`chaosCarsEngine.js:155-164`).

Each event queues one `Chaos_Cars` row first (`saveChaosCars.js:33-52`, twelve columns). Then:

- A citizen gets a life line, a dial tag, and, for a ticket, a fine. An ambulance admission flips status to critical or hospitalized. An arrest opens a case and can set status to detained (`chaosCarsEngine.js:442-816`).
- A business adds a signed growth event. Phase 5 reads it (`applyBusinessDynamics.js:436-442`). No cell is overwritten.
- A neighborhood adds a residual on sentiment, crime, retail, or event pull. It decays across weeks and is folded into the neighborhood map at the write (`v3NeighborhoodWriter.js:555-569`). The store that remembers it swallows a bad read and returns an empty city (`chaosCarsEngine.js:651-664`).
- The ship moves port, retail, food, and construction for one to eight weeks, then gives the points back (`chaosCarsConfig.js:352-372`, `applyBusinessDynamics.js:618-623`). It also pushes one business world event (`chaosCarsEngine.js:1135-1149`). It does not record a story ripple.

A high-severity citizen hit records a ripple only for four outcomes: medical emergency, workplace accident, arrested, substance intervention (`:33-38`, `:831-844`). A de-escalation is high, has a written sentence, and is not in that four. A mailbox theft is the same. A business or neighborhood hit records a ripple only when the outcome carries a sentence (`:853-866`). Tickets, missed pickups, and the ice-cream truck stay off that path on purpose.

The Tier-1 flag is citizen scope, tier number 1, and high severity (`:760-764`). It is a column on the chaos row and a seed on the retired list. It does not change the seed the paper reads.

## How a story seed is built

There are two lists.

`applyStorySeeds_` (Phase 7) still builds `S.storySeeds`: calendar, sports, crime gap, holidays, chaos, texture, the evening layer. `saveV3Seeds_` does not write that list. The comment in the chaos engine and in the seed writer both say so (`chaosCarsEngine.js:847-852`, `saveV3Seeds.js:24-26`). `renderStorySeedsForUI_` has no caller. What that list still does is get counted, get carried, and move next week's hood mood (`finalizeCycleState.js:849-853`, `applyCityDynamics.js:216-218`).

The list the paper reads is `S.contractSeeds`, built from ripples (`buildContractSeeds.js:596`) and written to `Story_Seed_Deck` (`saveV3Seeds.js:91-145`). One row per cause-type per neighborhood. Every chaos ripple is cause-type `chaos-event`, so a fire, a blackout, and an arrest in one hood become one row. The domain on that row is always SAFETY, and the desk is always civic (`buildContractSeeds.js:100`, `:116-122`, `:743-745`). The business desk's route asks for desk `business` (`scripts/seedRecord.js:25`). A shop fire never takes that route.

There is no hint for `chaos-event` in the citizen-line picker (`buildContractSeeds.js:323-331`). The line printed beside a named person is the first life line on them that week, not the car (`:355-364`). Behind any exact target, the seed fills up to four people from the hood and up to two businesses (`:700-728`). The Grade 1 rule is that a neighbor may testify from their own week. The row does not say which of the four the car actually reached.

Chaos sentences are one sentence per outcome, the same words every week (`chaosCarsConfig.js`, the `narrativeSeed` fields). Deduping the retired list by that text keeps a single copy (`applyStorySeeds.js:1478-1487`). The deck joins them with a bar and can repeat the paragraph across weeks.

## What cycle 119 actually handed the paper

World summary, chaos table, ten rows. One of them:

`cop_car | arrested | neighborhood West Oakland | CrimeIndex | -0.15 | FALSE`

Narrative under the table: "An arrest on the block — the booking, and the morning after for everyone who watched." No citizen row that week is an arrest. The floor column is FALSE. The crime figure on the row went down.

The seed dump for that cycle (`SeedID` `24ab2f3a`): desk civic, class major, domain SAFETY, neighborhood West Oakland, what `arrested +0.05`, why that same sentence. The four people on it spent the week carrying pantry boxes, staying at a bike shop, listening to music, and arriving late to a meeting. The two businesses are a data shop and a taproom. The suggested reporter is Sgt. Rachel Torres, because the domain is SAFETY.

The same shape is already on disk for earlier weeks: a medical emergency aimed at a neighborhood (cycle 108, 112, 113), a workplace accident aimed at a neighborhood (110, 114), a blaze aimed at a neighborhood with a gallery and a press attached as the businesses (116), a de-escalation aimed at a neighborhood whose "witnesses" set up chairs and woke at five (114, 117). A real named arrest does exist (cycle 103, Wei Thomas, Chinatown). The why that week is "Cop car: arrested." The line beside his name is about bringing a plant home. Three other people, a lounge, and a temple fill the row. One of the four is a sports reporter.

Across the world summaries on disk, the floor column never reads TRUE. engine.11 is still waiting. The cascade code is already in the civic cron. It has not had a hit to prepend.

---

## Findings

### 1. A neighborhood roll can publish a person's sentence, and the crime number moves the wrong way

`utilities/chaosCarsConfig.js:179-188` and `:388-395`. `phase04-events/chaosCarsEngine.js:734-777` and `:853-866`.

Input: the cop car's neighborhood scope, outcome `arrested`. That outcome has no scope of its own, so it is legal on a neighborhood. It carries the arrest sentence. The only neighborhood impact on the cop car is crime index down, 0.05 to 0.15, and it is not limited to a helpful outcome.

Output, cycle 119: a chaos row whose target is West Oakland, magnitude −0.15, floor FALSE, and a major SAFETY seed that says a booking happened. No defendant. The shops in that hood then read the crime-index drop as a positive hood sign (`applyBusinessDynamics.js:611-615`), so the week of the phantom booking is a small lift for business.

The same pool rule puts "a stretcher out the loading door" and "OARI talks it down" on a neighborhood with no patient and no person talked down.

### 2. The person the car hit is on the seed, and the sentence beside them is a different hour

`phase07-evening-media/buildContractSeeds.js:323-331` and `:355-364`. `scripts/seedRecord.js:104-113`.

Input: cycle 103, citizen arrest of Wei Thomas. The ripple's why is "Cop car: arrested." He leads the citizens column, which is correct.

Output: the line printed as his week is "brought home a new plant." There is no `chaos-event` hint, so the picker keeps `events[0]`. The fact the reporter receives quotes that plant line, plus three other people's lines, under the arrest. `seedText` does not drop newsroom staff from that fact. Cycle 103 names Selena Grant on the arrest seed. The people list later skips media staff (`seedRecord.js:135`). The fact text already quoted her.

When the target list is empty, as in the cycle 119 neighborhood arrest, the same fill still runs. The label says "anyone the event reached, then others drawn from West Oakland." Nobody was reached. The four lines are the draw.

### 3. Every chaos story is a safety story on the civic desk

`buildContractSeeds.js:100` and `:743-771`. `scripts/seedRecord.js:24-35`.

Input: a contained blaze, a transformer, a lawsuit served at a counter, a stalled train, an arrest. Each records cause-type `chaos-event`.

Output: domain SAFETY, desk civic, class major (the ripple magnitude is the flat 0.05 tag, and the bar for that kind is 0.05). Rachel Torres's route matches every SAFETY row on domain alone (`seedRecord.js:88-90`). The business desk never matches, because it requires desk `business`. A fire whose sentence contains "smoke" also matches the environment seat (`seedRecord.js:32`). One blaze can be a police story and a weather story. The train's own sentence says "stations," and the transit route's word is `station` as a whole word (`seedRecord.js:29`), so the seed can miss the transit seat. The transit slice still sees the chaos table (`buildTransitSlice.js:112-137`). The seed and the slice disagree about whose story it is.

The retired list does sort these (`applyStorySeeds.js:1360-1382`: a business or a port goes to BUSINESS, a crime-index hit goes to CRIME). That sort never reaches the deck.

### 4. The sentence written for the safety reporter is the one that does not become a seed

`chaosCarsEngine.js:33-38` and `:831-844`. `chaosCarsConfig.js:223-226`. `seedRecord.js:28`.

Input: a named OARI de-escalation. High severity, life line, story hook `OARI_INTERVENTION`, sentence "OARI talks it down — a crisis ended without cuffs."

Output: no ripple. `deescalated` is not in the four. The contract seed does not exist. The safety route's words (`OARI`, `without cuffs`, `crisis ended`) were written for that sentence. The de-escalation that does become a seed is the neighborhood roll of the same sentence, with bystanders attached (cycles 114 and 117). A named substance intervention does ripple, and its sentence ("a ride to treatment instead of a cell") matches none of those words, so it reaches her only because the domain is SAFETY.

A named mailbox theft has a sentence and does not ripple either. Her life-line scan can still catch the word "theft" (`buildSafetySlice.js:124`). The scene the config wrote does not arrive as a seed.

### 5. The front page the Tier-1 flag was built to force is on the list the paper does not read

`chaosCarsEngine.js:760-801`. `applyStorySeeds.js:1331-1346`. `scripts/dumpChaosCascade.js:50-78`. `scripts/cron-civic-run.js:733-790`.

Input: a tier-1 citizen, high severity. The flag is set. A seed is pushed onto `S.storySeeds` with priority 9.5, `consequenceFloor`, domain ACCOUNTABILITY.

Output: that seed is not a deck row. The deck row, if the outcome is one of the four, is an ordinary SAFETY major, the same class as any other arrest. Nothing in the summaries on disk has the floor column TRUE, so the civic prepend has not fired. When it does, the block is machine words ("was hit by a cop car this cycle — arrested") on every civic packet, including offices with no stake, and a failed read of the chaos tab is swallowed (`cron-civic-run.js:738`, `.catch(() => [])`). A missed read looks like a quiet week.

ACCOUNTABILITY is not a mood domain. The priority-9 seed is citywide (`applyStorySeeds.js:1340-1342`, neighborhood left blank). Next week's carry can lift every hood's "being looked at" weight off a scandal. The deck row of the same hit, domain SAFETY, is the one that can lower a hood's mood (`applyCityDynamics.js:1204-1223`).

### 6. The retired seed list still changes the city, on a different domain than the story

`applyStorySeeds.js:1368-1382`. `finalizeCycleState.js:849-879`. `applyCityDynamics.js:216-218` and `:1198-1223`.

A coverage reaction was kept off the deck carry because it was already on the engine list (`finalizeCycleState.js:867-871`). A chaos hit was not. The engine list files it as CRIME or COMMUNITY or BUSINESS. The deck files the same hit as SAFETY. CRIME is not one of the domain gates, so that copy only adds to the hood's total weight, which can raise mood. The SAFETY copy can lower it. One arrest is two moods.

Phase 3 crime reads `S.storySeeds` before Phase 7 writes it (`godWorldEngine2.js:698` then `:862`, `updateCrimeMetrics.js:168` and `:229`). The count in the reporting signal is the empty list. The bond engine's seed source (`bondEngine.js:408-423`) is the same empty list. Both look wired. Neither sees a seed.

### 7. A bad memory of the block looks like a block that healed

`chaosCarsEngine.js:651-679`.

Input: the neighborhood residual store missing, unreadable, or failing to save.

Output: `{}`, or a swallowed write. Negative swings are supposed to linger (`v3NeighborhoodWriter.js:555-558`). A failed store drops them with no error row. The next map is a city that forgot the bad weeks.

### 8. The train is felt twice, a week apart, and the fifth delay is dropped

`finalizeCycleState.js:36-39`. `updateTransitMetrics.js:203-206`. `generateCitizensEvents.js:127-137` and `:4292-4301`. `buildTransitSlice.js:135`.

The compact keeps the four strongest delays and stores them as `c`, which the next week's transit read does check. A fifth station that week is gone. Working residents of a hit hood can draw a commute line the week of the roll (`S.chaosTransit` that same phase). The station numbers move the week after, and the transit slice says so. A rider's life line and the platform count are about two different weeks. That delay is real. The slice telling the reporter "next cycle" while the life line is already this cycle is the seam.

The ship is the other timing that works and then disappears from the desks. It moves growth for the whole episode. The only story object is a world event on the civic and season slices (`buildCivicDomainSlice.js:160`, `buildSeasonFeelSlice.js:77`). The business desk's seed route never sees it, because there is no ripple. The retired list would have filed it as BUSINESS (`applyStorySeeds.js:1361`). That filing is deck-dead.

---

## Who reads what

| Record | Who reads it | What they get |
|---|---|---|
| `Chaos_Cars` row | World summary chaos table (`buildWorldSummary.js:545-569`). Not a beats tab. | Vehicle, outcome, target, one metric, the floor flag, and the canned sentence if any. |
| That table | Safety (`buildSafetySlice.js:108-118`, police, OARI, fire, ticket, theft), health (ambulance only, `beatSliceKit.js:95`), transit (the train and two agency ids, `buildTransitSlice.js:121`). | A fact line. Safety also scans life lines for police words. |
| `Story_Seed_Deck` | `seedRecord.js` on the seat slices. Business slice filters desk `business` (`buildEconomicSlice.js:258`). Lives slice reads citizens on seeds. | The why, then up to four people's own lines, then backdrop shops. Ten seeds max per seat. |
| Ripple | The deck builder only, inside the cycle. | One SAFETY row per hood per week for every chaos sentence that fired there. |
| `S.storySeeds` | Next week's mood, the seed count on the digest, the neighborhood writer's event pull if the text says community, culture, festival, or art. The UI renderer is uncalled. | The retired copy, including chaos rows the deck also has, under other domains. |
| Story hook `CITIZEN_HOSPITALIZED` | Lives slice (`buildLivesSlice.js:503`). | The admission. |
| Story hook `CITIZEN_ARRESTED`, `OARI_INTERVENTION` | Written onto the hook list (`chaosCarsEngine.js:567-595`, merged in `storyHook.js:1430`). No seat slice filters on those types. | The hook can sit on the deck unseen. The life line is the path that works. |
| Citizen wake | `lib/wakePerception.js:1225-1236`, chaos tab, citizen scope only. High severity owes a wake for that week and the next. | The person is woken on their own bracket line ("Cop car: arrested."), not on the canned scene. A neighborhood roll wakes nobody. |
| City hall | `dumpChaosCascade.js` then `cron-civic-run.js:788-790`, only when the floor column is TRUE. | A response prompt on every packet. Has not fired in the summaries on disk. |
| The map and the shops | Neighborhood residual, business growth fold, ship offset. | The week happened, whether or not a desk wrote it. Ice cream and the sweeper move the block and never become a seed. That part is the design. |

---

## What to change, when a row is opened

These are the repairs the findings point at. Not a build.

1. Give arrest, medical emergency, workplace accident, de-escalation, and substance intervention a citizen scope, the way the train's stalled outcome already has a neighborhood scope. A neighborhood roll keeps missed pickups, shutoffs, and sentiment. It stops being a defendant.
2. On the cop car, drop the crime index only for the outcomes that are a presence, not for an arrest. An arrest's incident was already counted upstream.
3. Add `chaos-event` to the line picker, matched on the car's own life tag, so the line beside the person is the car. When the ripple named no person, the fact label should say the four lines are a draw from the hood, not people the event reached. Leave the Grade 1 draw itself. It was ruled.
4. Split the deck domain by the vehicle: fire, inspector, mail-to-a-shop, and the ship to the business desk; the train to transit; the ambulance to health; cop and OARI to safety. One `chaos-event` to SAFETY is why a blaze is a police story.
5. Record a ripple for a named de-escalation, the same way a named substance intervention already does. Record one for the ship, domain business, so the port week is a business seed at both ends of the episode.
6. Put the person's name and the hood into the sentence at the ripple, once. The config line can stay the shape. A Tier-1 hit should mark that deck row, not a priority on the retired list. The civic prepend can stay for that row. A failed chaos-tab read should be an error, not an empty hit list.
7. Stop carrying the chaos rows of the retired list into next week's mood, the same way coverage reactions were stopped, once the deck row is the one that carries. Do not delete the retired list until that move is done. Phase 3's seed count and the bond engine's seed source should read the carry or read nothing, not an empty list that looks like a wired input.
8. A failed neighborhood-residual read should be an error row. An empty store meaning "the block healed" is the wrong sentence.

Smaller additions, still not a build, if the repairs above land: the ice-cream block party as a culture texture seed (it already moves event pull and never reaches a desk); a second week of the same outcome in the same hood saying it happened again, instead of reprinting the paragraph; the faith car stays where engine.248 left it.

What I did not check: the live sheet, a wiring card, and whether a published edition actually ran the cycle 119 arrest sentence. The seed is on the safety seat's route. I did not open the edition.
