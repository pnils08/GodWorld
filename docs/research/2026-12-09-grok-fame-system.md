---
title: grok review — fame, the night draw, and a scandal chance
created: 2026-12-09
type: research
verdict: adopt
tags: [engine, fame, evening, research]
sources:
  - grok lane, commit c114c7f9d (read-only review of the live tree, just before engine.387's PROD push)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.391"
  - "[[index]] — registered"
Ignited plans: engine.391 — [[../plans/2026-12-09-who-the-night-sees]] (round-2 rulings there; reading (2) superseded: pilots are seen only through the draw)
---

## Builder rulings (2026-12-09, verbatim, on research-build's four questions)

1. Should better-known citizens be seen out more often? — **"Better known citizens should have more impact being seen, maybe a slight increase"**
2. Should an UNDOCKED pilot whose episode airs count as seen (+1)? — **"Yes but maybe more the leaders on the standings"**
3. Scandal for famous citizens outside office? — **"I think scandal can hit anyone but it should be weighted by dials not just random"**
4. Should the number of sightings vary (some weeks one or none)? — **"Yeah the world should impact how many are seen . Team hot streaks, holidays , booming hoods ,"**

Readings carried to the plan (research-build; each is the builder's words above, not a new call):
- (1) A fame-weighted draw with a slight tilt — base weight plus a small share of FameScore; an unknown still draws. The sighting stays +1 (engine.312 ruling of 2026-10-23 unchanged).
- (2) An airing pilot is a sighting (+1, `LastSeenCycle`), and the draw leans toward the UNDOCKED standings leaders (`output/spacemolt-show/standings.json` is the standings the show prints).
- (3) Scandal is not limited to the fame bar or to office: any citizen can draw it; the chance is set by their dials (integrity first, the way the office roll scales by integrity), not a flat roll. The office roll (`updateCivicApprovalRatings.js`) stays as is. grok's "the fact underneath has to already exist / invent no charge" stands as the build rule. The Five Goods pillars are exempt — builder 2026-12-09: **"We can keep the pillars out"**.
- (4) The sighting count follows the world: a team on a hot streak, a holiday, booming hoods (Neighborhood_Map trajectory), on top of what already raises it; quiet weeks can fall below 2.
- Every multiplier and rate is a World_Config dial (builder 2026-11-21: dials on World_Config, never in code).

## Checked at the line (research-build, 2026-12-09)

All load-bearing claims hold on main after engine.387 (line numbers in the review are pre-387 where generateCitizensEvents.js and buildEveningFamous.js moved): uniform `pickRandomSet_` (`utilities/utilityFunctions.js:37-51`) after the name dedupe (`buildEveningFamous.js:397`); count ladder 2/3/4 (`:404-411`); FAME_WATCH `min(0.10, fame/400)` (now `generateCitizensEvents.js:4933`); the dead 120 / 200 bands (`utilities/updateCityTier.js:43-44`); spread +1 per call with journalist `SystemEngine` (`buildEveningFamous.js:563`); helpers called on the provisional score (`culturalLedger.js:627-629`); `Phase10-MediaLedger` before `Phase10-ExecuteIntents` (`godWorldEngine2.js:950`, `:971`); office-only scandal filter (`updateCivicApprovalRatings.js:743`); README fame line out of date (`README.md:20`). engine.387 changed which venue a sighting names, not who is drawn or how fame moves — no overlap.

---

# grok review — fame, the night draw, and a scandal chance (2026-12-09)

Read-only. Live tree only (`phase*`, `utilities`, `schemas`, `README.md`). No sheet read, no cycle, no wiring card. Caller order is the two entry points in `phase01-config/godWorldEngine2.js`.

**Stance:** the score already has a ruling, and the code follows it. Fame rises when the paper names someone. A sighting is a result of being known and adds 1. The ceiling is 100. The fade stays, and it keys on being seen, not on being printed. That ruling is engine.312 (`docs/plans/2026-10-16-celeste-dead-slice-legends-and-interview-guards.md`, builder 2026-10-23 and 2026-10-25). Do not put the old sighting bonus back. A sighting used to add 5 plus holiday and economy extras, with no ceiling. He called that score broken and retired it.

What is broken now is the draw, and everything the night produces that never touches a person. The city picks 2 to 4 names with equal odds. A fame of 1 and a fame of 90 are the same ticket. Television titles, movie titles, and an UNDOCKED airing do not move the score. Scandal exists for three classes of elected office. A famous citizen who is not in one of those offices has no scandal roll.

**Verdict: HOLD on a new fame source.** Build a weighted draw, and a scandal chance, on top of the paper rule. Change the +1 / +5 / +1 / −2 rates only if he says the 2026-10-23 ruling is revised.

---

## How a name gets a score

One number, on `Cultural_Ledger.FameScore`. One write a cycle, at `Phase7-FameFlush`, after `Phase7-Famous`, at both entry points (`godWorldEngine2.js:842-846` and `:2568-2572`).

The flush sums four terms and clamps 0 to 100 (`culturalLedger.js:102-103`, `:185-188`, `:228-276`):

| Term | What adds it | Size |
|---|---|---|
| base | the sheet value, read once | as stored |
| paper | a printed naming, Phase 5 | +5 positive, +1 neutral or blank, −2 negative |
| decay | unseen long enough, Phase 7, before tonight's sightings | −1 |
| sightings | each real sighting tonight | +1 each |

A citizen the ladder holds as Famous is floored at 25 in that same sum (`:204-216`, `:185-188`). The floor is applied at flush, so a Famous row at 25 that is due to fade stays at 25. Above 25 the shine still drops. That matches the permanent-fame ruling: the name stays, the brightness moves (`processAdvancementIntake.js:1460-1468`).

Paper credit (`culturalLedger.js:104-124`):

- The type has to be one of `mentioned`, `quoted`, `featured`, `referenced`, `new_citizen`, `existing_new_role`.
- A named source other than `print` scores 0. The Phase 11 media-room copy writes `media-room`, so those rows score 0 on purpose.
- Own work scores 0: `byline-landed`, `byline-published`, `journalist`, legacy `byline`.

The credit lands on the citizen's personal cultural row, the highest FameScore linked to that POPID that is not a dynasty or an institution (`:134-149`, `:195-201`). No row means the points wait on `S.paperFameByPop` for a later create. They do not open a row by themselves.

The other door is usage, not the score. `UsageCount` of 25 writes `Famous` on the citizen ledger, floors Tier at 1 forever, and registers a cultural row as a roster (`processAdvancementIntake.js:1469-1494`, `:1573-1596`). A roster adds no fame and marks no sighting. From then on a hard light moves the score (−2) and does not shrink the count (`:1721`).

Decay (`culturalLedger.js:295-318`): a row with fame above 0, unseen for more than 10 cycles, loses 1. `LastSeenCycle` is written by a sighting, not by the paper. A citizen in the paper every week, and never out on the town, still fades. That is the written ruling (engine.312 R2), not a drift.

---

## What the night actually draws

`buildEveningFamous_` runs the fade, builds a list, throws away the duplicates, and picks 2 to 4 people with equal odds (`buildEveningFamous.js:99`, `:259-415`).

Who is always eligible:

- Every active cultural row whose category maps to actor or musician (`:69-90`, `:261-262`). Fame is not on that object. A row at 0 and a row at 90 are the same entry.
- Tier 1–2 active MLB citizens on the game clock (`:202-222`).
- Every active citizen already at FameScore 25 or above, stuffed into the same player list (`:225-248`). The category string becomes their role. They are eligible. They are not more likely.

Who is eligible only on a condition, and then still at equal odds:

- Chefs, on Thanksgiving (`:277-280`).
- Actors, musicians, and influencers, on New Year's Eve or Halloween (`:283-286`). Actors and musicians were already in. The extra copies do nothing. Influencers are a real add.
- Artists, musicians, and influencers, on First Friday (`:296-299`). Same pattern. Artists and influencers are the real add.
- Civic figures, cultural leaders, and authors, on Creation Day (`:304-306`).
- Legends, on a championship, playoff, or post-season rung (`:311-315`). A legend under the fame bar is invisible on a quiet week.
- Journalists when the week has a world event (`:336-338`). Civic figures and journalists again when the economic mood is 35 or under (`:374-376`).

The block that looks like weights is a list of copies (`:259-387`). The next loop keeps one copy per name (`:392-401`) and `pickRandomSet_` draws uniformly (`utilities/utilityFunctions.js:37-51`). Concatenating the athlete list four times on a championship week does not make an athlete four times as likely. It only matters when the copy introduces someone who was not already in the list.

Four holiday comments have no code under them (`buildEveningFamous.js:268-274`): cultural holidays, Art & Soul, Oakland Pride, Opening Day. The reference table at the bottom of the same file claims those boosts (`:585-594`). The table is ahead of the code.

The athlete bucket is loaded and never used. `culturalSightingBuckets_` fills `ATHLETES` (`:48-55`). The draw uses `athletePool`, which is the ledger's players plus the fame-bar citizens (`:252`, `:261`). An active cultural row categorized athlete, under 25, and not a tier 1–2 MLB citizen, is not in the night. The file header says that bucket is a celebrity pool and then says it is not concatenated (`:569-576`).

The count is a ladder of assignments (`:404-411`). A quiet week is exactly 2. Chaos or a 0.3 roll sets 3. Heavy weather sets 3. A major or Oakland holiday, or First Friday, raises the floor to 3. A championship week sets 4. There is no week with one sighting and no week with none, as long as the list is non-empty.

A drawn name is registered as a sighting (`:552-556`). That is the +1, and it creates a cultural row when the name has none. The only people who can be created that way are people who were already eligible. A cook, a nurse, a driver with no cultural row and no 25 usage is not in the list, so the night cannot start them. The paper cannot start them either: no row, no credit, points wait. The usage door at 25 is how an ordinary citizen becomes a person the night can see.

Location is a second set of fixed chances. An A's player is seen at home half the time (`:469`). On a championship rung an athlete is sent to the sports zone, or to Jack London at 0.6 and Downtown at 0.4 when no zone is set (`:465-468`, `:628-633`). The venue ripple is a fixed magnitude of 0.01 (`:509`, `:521`).

---

## Television, movies, and the show

`Phase7-EveningMedia` runs after the famous pick and after the flush (`godWorldEngine2.js:846`, `:2572`). Tonight's slate cannot affect tonight's draw or tonight's score.

`buildEveningMedia_` fills `S.eveningMedia` with title strings (`buildEveningMedia.js:77-97`, `:435-450`). "The Beacon", "Iron Streets", a holiday parade, a streaming phrase. No citizen, no POPID, no cast, no credit. `analyzeEntertainmentSignals_` reads those titles for mood (`mediaFeedbackEngine.js:493-502`). Mood is not fame.

`analyzeCelebrityCoverage_` does not read the score either (`:594-614`). Buzz is the count of names drawn tonight, plus 2 on an Oakland holiday, plus 2 on a top or high sports band, times 0.12, capped at 1. The sentences it stores are generic ("noticed celebrity news trending"). The names are a slice of up to 5, attached as a count, not as a weight.

UNDOCKED is loaded in Phase 2 (`phase02-world-state/loadEventContentLedger.js`, `S.undockedPilots` / `S.undockedPilotNight`). A pilot's week already changes which life lines they can draw. Nothing in that path calls the fame registrar. A person on the city's show this cycle gains no FameScore unless the paper also names them in one of the six coverage types.

---

## Scandal, as it exists

Elected scandal is a roll, and it is the right shape. `applyApprovalCeilingRisk_` (`updateCivicApprovalRatings.js:465-496`) waits out a high-approval streak, then rolls a chance that grows with the streak and is capped. The holder's integrity scales that chance (`:996-1014`). A hit sets the office status to scandal, drops approval, writes a `CIVIC_APPROVAL_SCANDAL` hook, and expires after a configured run of cycles.

The roll never reaches a famous citizen who is not in office. The loop skips every office id that is not council, mayor, or the school board (`:740-743`). The district attorney and the police chief are out on purpose, because those characters have their own agents. A ballplayer, a musician, a pilot, a chef at the fame bar: no roll.

Two other things wear the word and are not this roll.

- A negative printed naming is a fixed −2 on the score (`culturalLedger.js:103`). No chance, no status, no hook of its own.
- A tier-1 chaos-car event can stamp the seed themes `scandal`, `accountability`, `breaking` (`applyStorySeeds.js:1336-1343`). That is a car incident the engine already recorded. It is not a fame scandal.

---

## Misaligned code

### 1. The draw's copies do not change the odds

`buildEveningFamous.js:259-401`, then `utilities/utilityFunctions.js:37-51`.

Input: a championship week, the athlete list concatenated four times, then deduped by name.

Output: each athlete appears once, and is as likely as an actor whose cultural fame is 0.

The comments and the reference table describe weights. The pick is uniform over the eligible set. Extra copies of someone already eligible are discarded. The conditions that matter are the ones that add a new category (influencers, artists, chefs, authors, civic figures, legends, journalists).

### 2. Three different "known" tests, and they do not agree

| Test | Where | What it unlocks |
|---|---|---|
| UsageCount ≥ 8 | `generateCitizensEvents.js:741-754` | the public-figure list, capped at 15, in ledger order, not by score |
| UsageCount ≥ 8, or FameScore ≥ 25 | `generateCitizensEvents.js:3847-3865` | four recognition lines, at weight 1.15, 1.25, or 1.35 |
| UsageCount ≥ 25 | `processAdvancementIntake.js:1469`, `:1573` | Famous, permanent, Tier 1, a cultural row, the 25 floor |
| FameScore ≥ 25 | `culturalLedger.js:82`, `:343`; `buildEveningFamous.js:225-248`; `generateCitizensEvents.js:4698` | the antenna, a seat in the night draw, the FAME_WATCH roll |

Input: an active actor row at FameScore 4, UsageCount 0.

Output: in the night draw every week, equal to a citizen at 90. Not Famous. No recognition lines. No FAME_WATCH.

Input: a citizen at UsageCount 24 with no cultural row, named in print as `profile` or `interviewed`.

Output: the usage climbs (those types are emergence types, `processAdvancementIntake.js:28-39`). The score does not move (`FAME_COVERAGE_TYPES` omits them, `culturalLedger.js:109`). No row, so no night appearance. One more counted naming and they become Famous at 25 by the usage door, having never been a person the evening could see.

`isEmergenceUsage_` returns true for a blank type and for any type not on the non-emergence list (`processAdvancementIntake.js:270-279`). The fame predicate returns 0 for anything off its six (`culturalLedger.js:117-123`). A type can climb the ladder and never touch the score. That split is written down. The night draw does not know about it.

The one place fame already scales a chance is FAME_WATCH: once a cycle, on a week they lived, `min(0.10, fame / 400)` (`generateCitizensEvents.js:4695-4699`). At 25 that is 6.25%. At 40 and above it is 10%. The night draw, which is the thing that feeds the score's +1, does not scale at all.

### 3. Trend, spread, and city tier commit a different week than the score

On the first sighting of a row, the registrar calls three helpers with a provisional score (`culturalLedger.js:619-629`). All three write the sheet directly. They are on the carve-out table as caller-sheet (`docs/engine/SHEETS_MANIFEST.md` lines for `updateCityTier.js`, `updateTrendTrajectory.js`, `updateMediaSpread.js`). The score itself waits for an intent, executed at `Phase10-ExecuteIntents` (`godWorldEngine2.js:970`).

`updateTrendTrajectory_` (`updateTrendTrajectory.js:41-86`) reads the previous score and the media count off the sheet, then writes the trend word. The media count it reads is the count before this sighting. The city-tier helper is handed the bumped count (`culturalLedger.js:629`). A sighting that crosses a media-count band can lift the tier and leave the trend word on the old count.

A +1 sighting never changes the trend word by itself. Rising starts at a delta of 3 (`updateTrendTrajectory.js:64-69`). One sighting is +1, which stays `stable`. The paper's +5 can make `rising`, and only if this row is also sighted tonight, because the helper runs on a sighting. A +5 paper week with no sighting updates the score at the flush and leaves the trend word where it was.

A second sighting the same night adds another +1 to the accumulator (`culturalLedger.js:636-640`) and does not rerun the helpers (`:624`). Trend and tier stay on the first sighting's provisional number.

`updateMediaSpread_` (`updateMediaSpread.js:12-43`) adds 1 for every call. The journalist argument from the night draw is the string `SystemEngine` (`buildEveningFamous.js:555`). Ten sightings produce a spread of 10. `updateCityTier_` treats spread as unique journalists and adds up to 12 points for a spread of 10 (`updateCityTier.js:52-55`). Input: ten engine sightings, one source. Output: the tier score of a person covered by ten journalists.

`updateCityTier_` still has bands at fame 120 and fame 200 (`updateCityTier.js:39-44`). The ceiling is 100 (`culturalLedger.js:102`). Those two bands cannot fire. Engine.312 R3 stated this and left it. It is still in the file. The highest fame term that can fire is the 80 band.

`recordMediaLedger_` runs at `Phase10-MediaLedger`, before the executor (`godWorldEngine2.js:949`, `:970`). It copies FameScore, trend, spread, and tier off the cultural sheet by exact name (`recordMediaLedger.js:75-96`). Tonight's score intent has not landed, so the copied score is last cycle's. Trend, spread, and tier were written direct in Phase 7, so those three are this cycle's, computed from a provisional. One media-ledger row can carry a score of 40 and a trend computed as if the score were 41. A row the registrar resolved by POPID, whose cultural name is not the sighting name, copies blanks: the lookup is exact name, first hit, and it stops.

### 4. The antenna fails soft, the score fails closed

`culturalFameAccum_` throws if the cultural tab is missing or the header lacks FameScore, UniverseLinks, or LastSeenCycle (`culturalLedger.js:158-168`). `culturalStatusByPop_` logs and returns an empty map (`:330-356`). `culturalSightingBuckets_` logs and returns empty buckets (`:92-94`).

Input: the cultural read throws inside the status map.

Output: nobody at the fame bar is added to the night list, recognition lines do not fire, FAME_WATCH does not fire. Actors and musicians still draw if their own bucket read succeeded. The score path, if it hits the same tab, throws and the phase is an error. The two reads of one tab do not fail the same way.

### 5. The project summary still describes the retired tracker

`README.md:20` says FameScore, MediaMentions, and FameTrend are tracked per citizen, and that edition usage drives tier advancement. `schemas/SCHEMA_HEADERS.md` puts FameScore, TrendTrajectory, MediaSpread, and CityTier on `Cultural_Ledger` (`:537-563`). The citizen ledger's fame column is `Famous` (`:393`). There is no MediaMentions column and no FameTrend column in that schema. `citizenFameTracker.js` is on the manifest's deleted list (`docs/engine/SHEETS_MANIFEST.md`, the not-carve-outs paragraph). The live split is usage and Famous on the citizen, and the score on the cultural row.

---

## What to build, if he wants the night to make people known

This is the design to hand a terminal. It does not restore a rejected rate.

**Leave the score rule in place.** Paper +5 / +1 / −2 on the six print types. Sighting +1. Ceiling 100. Famous at usage 25 stays permanent, and the 25 floor stays. The fade still keys on `LastSeenCycle`. A printed naming does not reset the fade unless he revises R2 in the morning.

**Replace the copy-and-dedup list with a weight.** One eligible set, one number per person, draw without replacement.

Eligible, with a reason the code can already name:

- An active cultural row in a category the night's domain actually calls. Domain match is a multiplier of 1, absence is out of that category. No second copy of the array.
- An active citizen already at the fame bar.
- A tier 1–2 MLB citizen when the week is a sports week. A legend when the rung is championship, playoff, or post-season.
- An UNDOCKED pilot airing this cycle. They are already named by the feed. They are on camera. Today they score 0.

Weight, relative, then sample:

- A base of 1, plus that row's FameScore divided by 100. A citizen at 80 is more likely than a citizen at 0, and the unknown is not locked out.
- A domain multiplier for the night (sports rung, First Friday, the holiday that truly has a pool). One number in a table, not a chain of `if` that concatenates arrays.
- A show multiplier for a pilot airing tonight.

The count of sightings becomes a small distribution over 1 to 4, still bounded, with a real chance of a quiet night. The 0.5 home chance and the 0.6 / 0.4 stadium split become two weights on location, not a separate mechanism.

**Credit only a person the night already named.**

- A drawn sighting stays +1 and still sets `LastSeenCycle`. That is what stops the fade.
- A pilot on an aired row this cycle gets that same +1, once, because the city saw them. Not a new rate. Not a second path with its own ceiling.
- A television title or a movie title scores 0. The pools are atmosphere. Inventing a cast for "Iron Streets" would mint fame for nobody on the ledger. A title starts to weigh on the day a row names the citizen who is in it.

**Scandal is a chance, on someone the city is already watching.**

- The person is at the fame bar, or they were drawn tonight.
- Roll. Do not guarantee a hit. Scale the chance off the integrity dial they already have, the way the office ceiling scales, and keep it a small chance.
- Do not copy the office machinery. No approval streak, no office status, no `COUNCIL|MAYOR|BOARD-OUSD` filter, and do not extend the appointed-character exclusion onto ballplayers and musicians. That exclusion stays on the office roll (`updateCivicApprovalRatings.js:740-743`). Whether the five pillars take a culture scandal is his call. The office code is not an answer to it.
- The fact underneath the roll has to already exist. A negative printing already accepted this cycle, or a low integrity on a person the night drew. The output is the existing −2 (or one extra −2 he names), plus a story hook the newsroom can read. `LastSeenCycle` still updates: the city saw them.
- Do not invent a charge, a victim, or a crime. The chaos-car seed that already carries the theme `scandal` stays a car event.

**Fix the three helpers in the same cut, or leave them unread.** Trend, spread, and city tier should be written from the flushed score, once, after the flush, as intents. Spread should count distinct sources. `SystemEngine` ten times is one source. The 120 and 200 bands should come out, since the ceiling made them dead. `recordMediaLedger_` should copy the flushed score, and it should find the row the registrar found (the POPID target), not the first exact name.

**Do not reopen.** The +5 sighting. The holiday and economy extras on the score. A sighting as the thing that creates fame ahead of the paper. Those were retired because the score had stopped meaning anyone he had heard of. Weights belong on who gets seen. The point for being seen stays 1 until he says otherwise.
