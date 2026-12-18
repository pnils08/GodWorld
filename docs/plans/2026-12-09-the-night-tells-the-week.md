---
title: The Night Tells The Week Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, evening, media, draft]
sources:
  - docs/research/2026-12-08-grok-evening-media-phase7.md (whole; :203-295 scope and rulings)
  - docs/research/2026-12-09-grok-adversarial-economy-evening.md §4-5
  - output/antigravity/2026-12-09-moodline-ideas.md
  - output/antigravity/2026-12-09-review-e387-plan.md (agy plan review)
  - docs/research/2026-12-09-grok-adversarial-e387-plan.md (grok plan review)
  - phase07-evening-media/*, phase05-citizens/generateCitizensEvents.js, phase02-world-state/loadEventContentLedger.js, phase02-world-state/applySportsSeason.js, phase09-digest/finalizeCycleState.js, phase04-events/buildCityEvents.js
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.387"
---

# The Night Tells The Week Plan

**Builder's words (2026-12-09):** all four seams — "Same house, Game line names it, UNDOCKED on TV, Quiet holidays" — and "this is the area to be able to really have fun and connect the world like TV. movies, going out have on a world". On the mood lines: "consider the ECL to have as much variety as possible". On the two game lines: "switch them both off for now and add to the plan to fire on conditions". On sports: "on sports the oakland sports feed is where "playoffs", "championship" , "off-season" are maintained, the events should fire based on what Oakland Sports Feed tells you the games are doing". On the lines and names: "Agys mood lines (55) are approved , no need to present the holiday events names, agy probably good at that , as you presented to me already  were good , GodWorld centric not real world Oakland , and you will be working this plans over night". On readers: "naturally we will have to look at the nightlife media beat and make sure its getting anything we added". All quoted from the research note (:224, :247, :261, :281, :293, :295).

**Goal:** each night is built from what the week already had. That means:
- the bars and rooms the game week moved;
- the club and bar named on the game line;
- the UNDOCKED episode on the carried TV list;
- a full event list on a quiet holiday;
- sports prose only when the feed says that club played, at the phase of the games it played.

Next Cycle, citizens speak that night through Event_Content_Ledger mood rows that are aimed by the night's own conditions and slots. Every reporter who reads the night gets each new output.

**Rows:** engine.387 · **Owner:** research-build

## What the code does today (read 2026-12-09, main, at file:line)

**How the night is built.** Both runners call the same Phase 7 list: `godWorldEngine2.js:838-860` (live) and `:2564-2585` (replay).
- The order is CityEvents, Nightlife, Sports(+streaming), Food, Famous, FameFlush, EveningMedia, CitySystems, MediaPacket, SeasonalSeeds, ChaosWeights, StorySeeds, ContractSeeds.
- Texture triggers run earlier, in Phase 6 (`:809`).
- The snapshot is taken in Phase 9 (`:913` / `:2633`) and loaded back the next Cycle in Phase 1 (`:662`, `phase01-config/loadPreviousEvening.js:245-260`, cycle-stamped through `carryForwardCycleId_` `:239-242`).
- BusinessDynamics (`:742`) runs before CitizenEvents (`:758`). So `S.sportsWeekBars`, `S.hoodSpots`, `S.bizOpenIds` and `S.bizIdByName` exist when citizen lines are drawn.
- `deriveDemographicDrift_` runs in Phase 8 (`:901`), after Phase 7; `worldEventsEngine_` runs in Phase 4 (`:704`), before it.

**The carry-forward snapshot** (`finalizeCycleState.js:399-486`):
- It carries crowdHotspots, `S.nightlifeVolume` (:408), `nightlife.vibe` (:409; default `'normal'`, a word `buildNightLife.js:223` never sets — it appears only when the Nightlife step failed), eveningSafety, eveningTraffic, foodTrend, `S.streamingTrend` (:413), eveningSports, famousNames.
- It carries cityEvents: the first 3, with the first 3 tags each (:431-442). An event's tags are calendar tags first, then its pool's source tags (`buildCityEvents.js:115`). On a holiday that is also a First Friday the calendar tags are `holiday:<X>`, `holidayPriority:<p>`, `firstFriday`, so `source:firstFriday` is the fourth tag and is dropped. No code reads the carried tags (grep of `phase*`, `scripts`, `lib`).
- It carries restaurants 3 / fastFood 1 / nightSpots 3 as `{name, neighborhood, bizId}` (:449-451, via `eveningCarryPlaces_` :371-386).
- It carries tv (first 3, :452), movies (first 2, :453), sportsBroadcast (:454), famousSeen (:455-466) and topCrowds (:468-479).
- It carries **no club fact and no weather**.
- The live C119 blob is 3,332 chars (`output/carry_forward_c119.json`), under the 9 KB prop cap; the sheet ring takes larger (`loadPreviousEvening.js:184-191`).
- Carried night spots, C110–C119: 0 at C110–C116, 1 at C117 and C119, 3 in three hoods at C118 (Jack London, East Oakland, Baylight District).

**Who gets a last-night line** (`generateCitizensEvents.js:2095-2266`, called at :3695 with `dialBands.mult.outabout` and `citizenHood`):
- The place rule `eOutAt` (:2120-2129) tests each carried place on its own: the place's hood equals `homeHood || neighborhood` (:2113, where homeHood is the parent-folded `citizenHood` :3448), weight 2.0; or the citizen is a traveler, `mult.outabout >= 1.15` (:2112), weight 1.2 × oa.
- `mult` runs 0.5–1.5 off the 0–100 dial (`citizenMemory.js:69`, `:251-272`), so 1.15 is a current dial of about 62. A citizen at 45 or below is never a traveler.
- City events use a different hood test, `cv.neighborhood === neighborhood` (unfolded, :2249).
- Crowd hotspots are offered to anyone: "heard X was packed", "avoided Y" (:2153-2160).
- Places are tagged `biz:<id>` (:2117). **PlaceId is filled only from `place:` tags** (`lifeLogEdgeCells_` :259-270). The C119 dump shows PlaceId blank on "spent last night at Green & Gold Tavern" (`output/beats/LifeHistory_Log.jsonl`).
- A template line carries `place:` only when the line names the place (:4589-4590).

**Vibe lines** (:2182-2189) test `lively|electric|celebratory` and `cozy|pub-crawl`.
- `buildNightLife.js:223-250` sets: steady (the default), celebratory, festive-spooky, art-scene, community-pride, sports-fever, game-night, lively, active, quiet, weather-muted, tense, cozy.
- The calendar vibes come first (:225-233: New Year's Eve, Halloween, First Friday, Creation Day), then championship (:234) and playoffs (:236). A played playoff week on one of those four days carries the calendar vibe.
- `electric` and `pub-crawl` are never set.
- The reference comment (:333-343) lists vibes the function does not set.

**Two volumes, two streams:**
- `buildNightLife.js:298` sets `S.nightlifeVolume`.
- Food reads it (`buildEveningFood.js:52`), and so does streaming (`sportsStreaming.js:79`).
- `cityEveningSystems.js:214-261` then overwrites it. That number also drives its own crowd map (:372-373) and is kept as `volumeScore` (:448).
- Readers after the overwrite: the snapshot (`finalizeCycleState.js:408`), the packet (`buildMediaPacket.js:314`), `recordMediaLedger.js:124`, `recordWorldEventsv25.js:60`, and `deriveDemographicDrift.js:33` (Phase 8; its "Youth inflow (strong nightlife)" at ≥ 7 and "Youth interest" at ≥ 5, :160-165). `worldEventsEngine.js:69` runs in Phase 4, before either write. `scripts/buildVoiceWorkspaces.js:253` reads `eveningCity.nightlifeVolume`, a field `cityEveningSystems.js:448` never writes (it writes `volumeScore`).
- The world summary reads `nightlife.volume` (`buildWorldSummary.js:489`).
- Live, C110–C119: the carried value was 9–10 every Cycle, while the nightlife object's volume ran 2–9 (`output/carry_forward_c110..119.json` vs `output/world_summary_c110..119.md`, re-read 2026-12-09). The C119 snapshot reads vibe `quiet` at volume 10.
- Streams: `sportsStreaming.js:303-311` writes `S.streamingTrend`, which feeds the snapshot, the packet and Riley_Digest column T (`godWorldEngine2.js:2128-2129`). `buildEveningMedia.js:171-408` picks its own `streaming` (with rng), which feeds the world summary (`buildWorldSummary.js:494`), `applyStorySeeds.js:1432` and `mediaFeedbackEngine.js:501`. The last tests the string for breaking/crisis (+0.05 anxiety) or comfort/comedy/holiday (+0.05 hope) (:532-538); `S.mediaEffects` carries to next Cycle's city sentiment (`finalizeCycleState.js:342-343` → `applyCityDynamics.js:1723-1724`). `S.streamingTrend`'s pools carry those words too ("breaking-news loop", "comfort-TV marathon", "feel-good comedy arc", `sportsStreaming.js:102-130`).

**The ECL** (`loadEventContentLedger.js`):
- Columns: Kind/PoolKey/Slot/Text/Weight/Conditions/Tags/Grain/Active (:234-242; `scripts/draftContentRows.js:58`).
- Active=no skips the row silently (:257).
- The first tag must be a whitelisted source; `source:prevEvening` is whitelisted (:45-67, :292).
- The DSL table is at :71-164. The grammar (:172-208):
  - terms are joined with `;` and ANDed;
  - field names are letters only (:180);
  - a bare flag is allowed;
  - `num` takes an operator; `dial:true` numbers become soft shares (:198);
  - `enum` / `str` take only `=` or `!=`;
  - an enum value is checked against `spec.values[valRaw]` **before** any split, case-sensitive (:204), so `adult|senior` is rejected today. Only `str` fields take `|` alternatives, and the evaluator splits and lowercases them (`generateCitizensEvents.js:1571-1576`).
- Live sheet, read 2026-12-09: 1,290 data rows; **0** rows with an enum term carrying `|` (ageband, lifestate, band, heritage, hoodtrend); **20** rows in `sports.as` / `sports.oaks`. Row 335: `evening.jackLondon`, Weight 1, Conditions `hood=Jack London`, Tags `source:prevEvening,evening:nightlife,auth:auto,act:drink`, Active no. Row 1166: `evening.nightlife`, Weight 1, Conditions `hood=Jack London`, Tags `source:prevEvening,evening:nightlife,auth:auto`, Active no.
- Evaluation: a missing value fails the term (:1552-1580). A dial term is a share running from 10 under the number to 10 over it (:1585-1600).
- Slots:
  - Tokens are `\$([A-Z_]+)` (:1546-1550). A lowercase `$nightspot` is not a token and would print raw.
  - Entity slots are resolved code-side (`CONTENT_ENTITY_SLOTS` :1532). Cycle-level availability is `eclEntityAvail_` (:730-734).
  - Per-citizen availability is checked inline for PROGRAM/CONGREGATION/CONTACT (:4222-4224).
  - The compose site resolves values (:4494-4546). Each slot resolves on its own except PILOT/PILOTROLE, which share one pick (:4509-4535). `composeContentLine_` replaces whole tokens only (:1677) and drops the line if any uppercase `$` token is left (:1681).
  - Program and congregation lines get `place:` tags at :4561-4562.
  - The open-business gate runs on the row's own sheet tags (`rowPlaceId_` :4218-4219), before compose. A `place:` added at compose is not checked against `S.bizOpenIds`.
- **The 40 cap:**
  - A row stops entering pools once it has drawn 40 times this Cycle (:4208).
  - The key is `poolKey#text.slice(0,40)` (:522-524), so rows with the same 40-character head share a cap. agy's 66 lines, after the token rename, have 0 shared heads inside any mood (counted 2026-12-09).
- **Mass:** each eligible PoolKey gets an equal bucket of the ledger's mass for that citizen (`balanceContentLedgerPoolWeights_` :50-105). A PoolKey with one eligible row gets a whole bucket, as every PoolKey does.
- **Dial effect** (`gradedTagFor_` :1418-1453):
  - An explicit `dial:<dial>:<up|down>[:S|M|L]` tag wins.
  - Otherwise the fact-tag table decides (:1324-1353). `evening:vibe` maps to warmth up (:1333), and the nightOut/dinedOut tags map to outabout up (:1339).
  - Otherwise a signed fact plus the source's dial decides. If there is no sign, the line is not written (:1314-1323).
  - `source:prevEvening` routes to kind PrevEvening (:1279).

**The sports feed's path to `S`** (`applySportsSeason.js`):
- `readOaklandFeedEntries_` (:169-330) keeps this Cycle's rows with seasonType, eventType, teamsUsed, namesUsed, storyAngle, streak, weekRecord and weekGames. A WeekRecord cell sets `entry.weekGames` only when it parses (:291-312); a rejected cell is dropped and logged (:313-324). `sportsWeekForEntry_` accepts games only on a `game-result` row and `none` only on a `season-state` row (`sportsWeekRecord.js:35-43`).
- `S.sportsSeasonByTeam` holds each club's canonical phase from its last row with a SeasonType (:101, :584-599; a blank SeasonType is skipped, :589). `S.sportsSeason` is the deepest phase across clubs (:102, :611-627), whether or not the club played.
- `S.sportsWeek[club]` has `g/w/l/h/a` (`sportsWeekRecord.js:102-106`), `lens` (:107: the raw SeasonType of the club's **last** row, blank included, `applySportsSeason.js:343`) and `venue` (:293). `g` is `w + l` (:105) from the club's folded WeekRecord marks, anchored on its first row with one (:344). It exists for every club with a row.
- **Played = `g > 0`.** The feed's contract counts only WeekRecord marks as games (`docs/OAKLAND_SPORTS_FEED.md:204`), and game night gates on the same test (`generateCitizensEvents.js:2697-2701`), as does the ECL `clubplayed` (:490-502). A `game-result` row with a blank WeekRecord is still "the last game played" for the run terms (`applySportsSeason.js:351-356`) but adds no game. Live, every club week with a game-result row since C108 carries at least one WeekRecord mark (`output/beats/Oakland_Sports_Feed.jsonl`: C108–C119, 14 club weeks); the 38 blank-WeekRecord game rows are C94–C108 or the trailing rows of marked weeks.
- **The lens is not the games' phase.** A club with a regular-season game row (`H:W`) and a later championship `season-state` row has `g = 1` and `lens = championship`.
- `S.sportsAtmosphereEnabled` is false on every feed Cycle (:130) and on every empty Cycle (:151). It is true only under the World_Config override (:39-66), which sets `S.sportsSeason` to the raw override word (:40) and `S.sportsSeasonByTeam = {}` (:52); `S.sportsWeek` stays the `{}` set at :28.
- `post-season` and `playoffs` are both depth 5 (:545-556); `postseason` aliases to `post-season` and the seven round words alias to `playoffs` (:524-543). `world-series` / `finals` alias to `championship` (:525-528), so `buildEveningMedia.js:395`'s `world-series` arm never fires on a feed Cycle.
- The ECL club scopes (`clubStreakScopes_` `generateCitizensEvents.js:482-504`, read once at :589) are **this Cycle's** week.

**Sports prose sites** that read the citywide word with no "played" check:
- `textureTriggers.js:60` and `:272-284` (championship / playoffs / late-season; Jack London hard-coded). :277 tests `playoffs` only.
- `storyHook.js:93` and `:521-549` (playoffs **or post-season**, championship, late-season).
- `applyStorySeeds.js:270` and `:706-750` (`getSportsPhase_` :562-571 → finals / postseason / late-season / in-season / preseason seeds: "Business booming in sports district", "Sports bars and watch parties gather the faithful").
- `buildEveningMedia.js:395-398` (broadcast suffix; accepts playoffs or post-season).
- `buildNightLife.js:234-237` (vibe; :236 playoffs only) and `:267` (movement `fan-surge`, championship only; C110 printed it, `world_summary_c110.md`).
- `buildEveningFood.js:130` (fast-food count: 2 when the word is not off-season, else 1) and `:145-148` (the trend label that rides the snapshot into "heard about … trending" at `generateCitizensEvents.js:2211-2213`; :147 playoffs only).
- `buildMediaPacket.js:369-373` (:372 playoffs only).
- Each of these files also copies the local word into a context object: `textureTriggers.js:383`, `buildNightLife.js:293`, `buildEveningMedia.js:448`, `buildEveningFood.js:187`, `buildMediaPacket.js:92`, `applyStorySeeds.js:419`.
- City-event sports pools are blanked by the atmosphere flag (`buildCityEvents.js:75`; its calendar tag :84, the pools :445-453 — late-season opens `SPORTS_BASE` at :451-452 — and the championship count floor 5 at :584).
- Label-only readers of the word: `applyCompressionDigestSummary.js:76, :191-194` (CHAMP/PLYF/POST/LATE digest tag), `culturalLedger.js:440, :568` (calendar-context string). `deriveDemographicDrift.js:69` is atmosphere-gated like `buildCityEvents.js:75`.

**Business namers:**
- Nightlife (`buildNightLife.js:118-140`, :206-217) and dinner (`buildEveningFood.js:69-130`) lean by hood. They ignore `S.sportsWeekBars` and `hoodSpots[].lift`.
- `S.sportsWeekBars` (`applyBusinessDynamics.js:766-770`, :881-888) is set **only** when at least one id moved (:881). Its ids are every business whose sports part moved, up or down; "bar" is `bizIsBar_` (:300-301): food class or a hospitality sector, so restaurants count. The id is pushed (:767) before the closure test (:790-830), so a business closing this week stays in the list. `byHood` is keyed by the parent hood (`bizHoodKey`, :730) and holds ids only. It is not split by club: `sportsBarTerm_` sums both clubs that played (`sportsWeekRecord.js:349-361`).
- `hoodSpots[].lift` (:836-844) marks open, non-closing food-class spots with a positive bar term. Its `barTerm > 0` makes `parts.sports` non-zero (:452) unless `bizSportsWeekPp` × scale is 0, so lift ids are a subset of `sportsWeekBars.ids` at any non-zero dial.
- Dinner falls back to Jack London when there is no zone (`buildEveningFood.js:73`); nightlife does not (`buildNightLife.js:130`).
- The evening index (`buildEveningFoodIndex_`, `buildEveningFood.js:203-234`) holds `{bizId, name, neighborhood, sector}` rows by the row's own hood, in nightlife / restaurants / fast.
- The sighting venue is any Business_Ledger row in the hood, any sector (`buildEveningFamous.js:433-454`, lowercase hood keys `normHood_` :430-432; pick :496-500).
- Open firm id by name: `S.bizIdByName` (`applyBusinessDynamics.js:711`, :897). A closing firm is removed (:794). Two open firms with one name keep the later id (:711).

**UNDOCKED:**
- `loadUndockedFeed_` fills `S.undockedFeedEntries` with `{popId, holder, episodeId, …}` for every row at TargetCycle with a POPID, holder blank allowed. There is no title field (`loadEventContentLedger.js:434-456`).
- Phase 7 never reads it (the only `undocked` hit under `phase07-evening-media/` is a desk label, `mediaRoomIntake.js:582`).
- TV titles are pushed by holiday, First Friday, …, season, then team titles and the player interview last (`buildEveningMedia.js:170-388`), and deduped (:411-419). The snapshot keeps the first 3.

**Quiet holidays:**
- `getSimHoliday.js:9-18` defines OpenCourtWeek and SecondDawn (oakland), and SpringEquinox, SummerSolstice, FallEquinox and BackToSchool (minor).
- Three of the six share a First Friday: positions 6, 26 and 38 all satisfy `cycleOfYear % 4 === 2` (`isFirstFridayCycle_` :45-47; the comment at :8 says so). `cycleOfYear = ((absoluteCycle - 1) % 52) + 1` (`advanceSimulationCalendar.js:55`), so C130 is Summer Solstice on a First Friday and C131 is Second Dawn.
- `buildCityEvents.js:421-430` has no list for them. The First Friday pool is added at weight 3 with no holiday test (:435).
- The season pool runs only when `holiday === "none"` (:464-469). Clear weather (:478) and perfect weather (:483) are blocked on the same test.
- An oakland-priority day still raises the count floor to 4 (:582), as First Friday does (:583).
- Events are drawn weighted without replacement in draw order (:590-620); `S.cityEventDetails` keeps that order, and the snapshot takes its first 3.

**Game night (Phase 5):**
- One feed row only: the first game row whose club has `g > 0` (`generateCitizensEvents.js:2694-2712`).
- The texts are sport-neutral and name no club and no bar (:2730-2761). Weight is `gnW`, capped at 4 (:2728-2730).
- Lines are tagged `source:sports, gameNight` (:2716). A neutral bucket gets no `dial:` tag (:2717-2722), so its lines are dropped at admission (:4655) and never written. They are drawn at :3797-3799 and counted in one flat list at :4790. One ripple goes out, for `gnGame` (:4876-4889).
- Exact ECL PoolKeys `sports.as` / `sports.oaks` get the week's class tag (:4642-4646).

**The packets:**
- `buildMediaPacket.js:300-316` prints no TV and no movie. Its text is stored only as `S.mediaPacket` (:405). No code reads `mediaPacket` (grep of `phase*`, `utilities`, `scripts`, `lib`, `dashboard`, tests excluded); `utilities/exportCycleArtifacts.js` would carry it in the summary JSON (:105-130), and `exportCycleArtifacts_` has no caller.
- `buildCyclePacket.js:440-463` (EVENING CITY, Phase 10 `godWorldEngine2.js:939`) also prints no TV and no movie. Its tab, Cycle_Packet, is read by `scripts/post-cycle-review.js:25` (a hand-run field print) and no desk script; `buildDeskPackets.js:403-428` names it in a comment and stopped reading it at S502.
- The desks get the slate through the world summary: `buildWorldSummary.js:491-492` prints the TV and movie lists, which Celeste (`buildTrendsSlice.js:162`, cut6 :158) and Sharon (cut6 `buildLifestyleSlice.js:114`, Evening Texture rows) copy.

**Readers (Node):**
- Sharon (`scripts/buildLifestyleSlice.js`): on main `EVENING_RANK` is `nightlife, cityEventAttend, crowd, safety, traffic` (:32); on branch `p131-cut6` (not merged into main, checked 2026-12-09) it is `nightOut, dinedOut, sawFamous, nightlife, cityEventAttend, cityEvent, crowd, watchedSports, watched, safety, traffic` (:39), `PEOPLE_CAP` 30 (:40). Only `source:prevEvening` lines enter `eveningLines` (:58-68); game-night lines are `source:sports` and never do.
- Celeste (`scripts/buildTrendsSlice.js`): both main (:162) and cut6 (:158) copy the world summary's "Evening media TV / movies / Sports broadcast / Streaming trend" lines. cut6 adds a who-watched tally (:164-182) that reads titles out of `evening:watched|watchedSports` lines by the regex `watched (.+?) last night|had (.+?) on last night` (:168). The UNDOCKED audience tally counts `Undocked-Audience` tags (main :168-176, cut6 :183-191).
- Mason (`scripts/buildFoodSlice.js`): `FOOD_SECTOR` (:36) includes bar, lounge, nightlife, karaoke, pool hall, music venue and dance club. No PlaceId count today.
- Kai (`scripts/buildArtsSlice.js`): reads no carry file, no vibe and no city-event tag today.
- `scripts/buildEveningSlice.js:146` parses world-summary venues as `**Name** (Hood)`; a second parenthetical after it is ignored.

## Design (engineering calls, with why)

1. **One volume = the nightlife object's.**
   - Delete `cityEveningSystems.js:261`. Its own number stays local for the crowd map and stays on `volumeScore`.
   - Why: the vibe, the spot count, food and streaming already read the nightlife number. The other one sat at 9–10 for ten Cycles, a number that never moves (SIM_DOCTRINE §16).

2. **One stream = `S.streamingTrend`.**
   - `buildEveningMedia_` writes `streaming: S.streamingTrend` and drops its own picks.
   - Why: it is the Riley_Digest column of record and the value citizens already repeat.
   - Readers that shift (all read `S.eveningMedia.streaming`): `mediaFeedbackEngine.js:501, :532-538` (±0.05 anxiety / hope into next Cycle's city sentiment), `applyStorySeeds.js:1432` (the streaming seed), `buildWorldSummary.js:494`. Riley_Digest T already reads `S.streamingTrend` and does not shift.

3. **One feed-true sports helper.** Played is `g > 0`, the feed's own games test (`OAKLAND_SPORTS_FEED.md:204`) and the one game night and `clubplayed` already use; the phase is the games' own SeasonType.
   - Phase 2, `deriveSportsWeekFromFeed_` (`applySportsSeason.js:338-365`): for each club, `out[t].gamePhase` = the deepest `canonicalSportsPhase_` across that club's this-Cycle rows with `weekGames > 0` (the marked game rows, folded rows included, :312) and a non-blank SeasonType — the same rows that make `g`, so an unmarked game row neither plays nor sets the phase — and `out[t].gameDepth` = its `SPORTS_PHASE_DEPTH_`; `''` / 0 when there is none. A blank SeasonType on a game row adds nothing (fail closed; SeasonType is required on every row, `OAKLAND_SPORTS_FEED.md` col B). `canonicalSportsPhase_` and `SPORTS_PHASE_DEPTH_` live in this file (:545-568), so the helper below needs neither.
   - `playedClubPhase_(S)` in `utilities/sportsWeekRecord.js`, pure on `S` (safe in a Node test that loads only that file):
     - Under the override (`S.sportsAtmosphereEnabled === true`) it returns `S.sportsSeason` unchanged, so today's Maker path is unchanged.
     - Otherwise it returns the `gamePhase` with the highest `gameDepth` among clubs with `S.sportsWeek[club].g > 0`; `''` when no club played or none has a game phase. `post-season` is returned as `playoffs`: both are depth 5, every round word already aliases to `playoffs`, and the sites test `=== 'playoffs'`.
   - Every site keeps its comparison lines and adds `var playedPhase = playedClubPhase_(S);`; only the comparisons read `playedPhase`. The context objects (`textureTriggers.js:383`, `buildNightLife.js:293`, `buildEveningMedia.js:448`, `buildEveningFood.js:187`, `buildMediaPacket.js:92`, `applyStorySeeds.js:419`) keep `S.sportsSeason`.
   - Why: "the events should fire based on what Oakland Sports Feed tells you the games are doing". A club's games, at the phase those games were played. A bye or a `season-state` row is not a game; a later championship write-up does not turn a regular-season game into a title game; a feed-silent week fires nothing. One "played" test across game night, the ECL and the night's prose: a week the feed marked no games is silent everywhere.
   - What a played week fires is whatever branch each site has for the games' phase: late-season too (`textureTriggers.js:281`, `storyHook.js:543`, `applyStorySeeds.js:735`, `buildCityEvents.js:451`).

4. **Night facts are night-scoped.**
   - `clubplayed` / `asplayed` describe this Cycle. A `source:prevEvening` line describes the snapshot's Cycle.
   - So the snapshot gains `clubNight: {"A's": {played, phase}, "Oaks": {played, phase}}` (from `S.sportsWeek[club].g > 0` and `gamePhase`, post-season as playoffs) and `nightClubPhase` (`playedClubPhase_(S)` at Phase 9). Under the override `S.sportsWeek` is `{}`, so both clubs read `played: false`. The DSL reads those.
   - "the post-game line on `clubplayed`" is research-build's wording (:281), not the builder's. The builder's words say the games, and the line is about last night's games.

5. **Entity slots, not fragments.** The night's places are facts on the snapshot. They follow the PROGRAM/CONGREGATION pattern: a per-citizen candidate list at injection, the value bound at compose from that same list, one pick per kind per line.
   - The ruling's five slots: `$NIGHTSPOT`, `$RESTAURANT`, `$CITYEVENT`, `$SHOW`, `$HOTSPOT`.
   - Tokens agy's lines need beyond those: `$HOMEHOOD` (the citizen's `neighborhood` cell), `$NIGHTSPOTHOOD`, `$CITYEVENTHOOD`, `$BROADCAST`.
   - For Game line names it: `$GAMEBAR`.
   - **One pick per kind per line.** `$NIGHTSPOT` and `$NIGHTSPOTHOOD` are one pick, `$CITYEVENT` and `$CITYEVENTHOOD` are one pick, as PILOT/PILOTROLE share one (`generateCitizensEvents.js:4509-4535`).
   - **The candidate list is per citizen.** For NIGHTSPOT / RESTAURANT / CITYEVENT, a carried place is a candidate when its hood equals `citizenHood || neighborhood` or the citizen's `mult.outabout >= 1.15` (the `eOutAt` rule, :2112-2129), and, for a place with a bizId, `S.bizOpenIds[bizId]` when `S.bizOpenIds` is set (the :4219 gate). The row enters the pool only when the list is non-empty; the compose pick is a `roll()` over that same list. City events change from today's unfolded test (:2249) to this rule for slot lines only.
   - "Could have been there", per slot:

     | Slot | Who may get it |
     |---|---|
     | NIGHTSPOT / NIGHTSPOTHOOD / RESTAURANT / CITYEVENT / CITYEVENTHOOD | the per-citizen list above |
     | HOTSPOT | a hood name: anyone, as the hotspot lines are today (:2153-2160). A row whose evening kind puts the citizen there (`nightOut`, `dinedOut`, `cityEventAttend`) applies the hood rule to the hotspot hood |
     | SHOW / BROADCAST | anyone (as :2143-2150) |
     | HOMEHOOD | anyone with a hood |

   - **`place:` only when the line names the business**, as :4589: a line with `$NIGHTSPOT` or `$RESTAURANT` gets `place:<bizId>` plus `nh:<hood>`; a line with only `$NIGHTSPOTHOOD` gets `nh:<hood>`; CITYEVENT lines get `nh:`.
   - The existing `eOutAt` and sighting lines also gain `place:<bizId>`, beside `biz:`, so the visit fills PlaceId. A sighting with no venue (`fsn.bizId === ''`) adds none. Readers of `place:`: `beatSliceKit.js:360`, `worldViewCheck.js:557-562`.

6. **New DSL fields** (letters only; loaded from `S.previousEvening`, so null when it is absent and every term fails closed):

   | Field | Kind | Values / source |
   |---|---|---|
   | `nightvibe` | enum | the 13 set vibes (`buildNightLife.js:223-250`); a carried `normal` matches none |
   | `nightvolume` | num | snapshot volume |
   | `nightsafety` | enum | `cityEveningSystems.js:265-281`: calm, normal, cautious, uneasy, tense, festive-crowded, art-walk-energy |
   | `nightclubplayed` | flag | `S.previousEvening.clubNight`: either club `played` |
   | `nightasplayed` | flag | `S.previousEvening.clubNight["A's"].played` |
   | `nightoaksplayed` | flag | `S.previousEvening.clubNight.Oaks.played` |
   | `nightclubphase` | enum | `S.previousEvening.nightClubPhase`; values: the canonical phases in `SPORTS_PHASE_DEPTH_` |
   | `outabout` | num, `dial:true` | `dialBands.current.outabout`, like warmth at :4172 |

   The loader learns to validate each `|` alternative of an enum against its values, as it validates a single value today (case as written): `band=adult|senior` loads, a typo or an empty alternative (`band=adult|`, `band=|adult`) still fails closed. Live, no current row has an enum `|` term (read 2026-12-09), so no skipped row starts loading.

7. **PoolKey scheme:** `evening.mood.<vibe>`, 13 keys. One vibe is set per night, so a citizen sees at most one mood PoolKey: one equal bucket, never crowding the rest of the ledger (:50-105).

8. **Each mood row carries:**
   - an explicit `dial:` tag, read from what the line says;
   - an `evening:<kind>` tag in Sharon's vocabulary: nightOut if inside a spot, dinedOut at a restaurant, cityEventAttend at an event, watched for $SHOW, watchedSports for $BROADCAST, else vibe. The kind also decides HOTSPOT eligibility (Design 5);
   - `nightmood:<vibe>`, which matches no fact regex (:1373-1374);
   - `when:evening` and `auth:agy-1209`.

9. **Same house uses a reserved slot, not just weight.**
   - Moved ids = (`S.sportsWeekBars ? S.sportsWeekBars.ids : []`) ∪ the `hoodSpots` lift ids, less any id not in `S.bizOpenIds` when it is set (a closing business is in `sportsWeekBars.ids`, :767 before :790). Matching is by bizId against the evening index rows, never by hood key, so the parent-hood keys of `byHood` and the lowercase keys of the sighting index need no join.
   - When moved ids meet the candidates, the first `eveningSameHouseSlots` picks (World_Config, default 1) come from those, by the same hood weights. The rest are drawn as today. This holds for nightlife and dinner.
   - A sighting in a hood with moved ids takes its venue from them, its name from the evening index row. Otherwise it takes a nightlife, restaurant or fast row of that hood (`buildEveningFoodIndex_`). Otherwise it takes today's no-venue path.
   - Places drawn this way carry `gameWeek: true` on their detail object, so the snapshot (`eveningCarryPlaces_`) and Riley_Digest (NightLife / EveningFood JSON) carry it.

10. **Game line:**
    - The code pool loops every club with `g > 0`, each with its own first game row and bucket. Each club's lines take `gnW / n`, n the number of clubs with a signed bucket, so two clubs do not double game night's mass. A neutral bucket pushes no lines: unsigned game-night lines fail the admission gate (:4655-4665) and are not written — the live record at C112–C114 had none while the Oaks played (:2717-2720) — so they only took draws.
    - Each line carries `club:A's` or `club:Oaks`. The drawn list (:4790) is kept per club, and one ripple goes out per club, each with its own row's streak (:4876-4889).
    - The club and bar are named by ECL rows in `sports.as` / `sports.oaks` (club in the words, the week's class via :4642, `$GAMEBAR` for the bar, conditions asplayed/oaksplayed plus run terms, tags `source:sports,gameNight,dial:fandom:up|down`). 20 such rows exist on the live tab (read 2026-12-09).
    - `$GAMEBAR` candidates for a club: moved ids (`S.sportsWeekBars.ids`) whose name resolves in the inverted `S.bizIdByName` (open, not closing this week, :794; an id that lost its name to a later same-named firm is not a candidate), and whose parent hood is in that club's `S.sportsWeek[club].venue` or in no played club's venue (the bar term sums both clubs, `sportsWeekRecord.js:349-361`, so a bar at the other club's stadium moved for that club). A resident takes those in `citizenHood`; a traveler takes any. The row is offered only when the citizen's list is non-empty, so it never compose-nulls.
    - Words drafted by agy and checked by research-build, the path the holiday names take.

11. **UNDOCKED on TV.** When `S.undockedFeedEntries` is non-empty and `eveningUndockedOnTv` = 1 (World_Config, default 1), the title `UNDOCKED` is put at `tv[0]` after the dedupe (`buildEveningMedia.js:411-419`), so it is inside the three carried. It pushes the former third title out of the carry (`finalizeCycleState.js:452`); team titles and the player interview are pushed last (:365-388), so they are the ones a busy night loses, as today. A blank holder still airs the show. No `S.eveningMedia.undocked` field: nothing would read it.

12. **Quiet holidays.**
    - `QUIET_HOLIDAY_EVENTS = {OpenCourtWeek:[], SecondDawn:[], SpringEquinox:[], SummerSolstice:[], FallEquinox:[], BackToSchool:[]}` in `buildCityEvents.js`, each a list of `{name, neighborhood}`, tagged `source:holiday`, `pool:<Holiday>`. Weight is 2 for the oakland days and 1 for the minor days, the file's own holiday convention (:421-430).
    - `holidayHasOwnEvents_(holiday)` is true only for a holiday with a non-empty list. Season (:464), clear weather (:478) and perfect weather (:483) run when it is false.
    - The names are checked and ready: 68 across the six days — research-build's 20 and agy's 48, four geography words trimmed against canon's hood entries (research note §Quiet-holiday event names). Task 6 loads them, so each quiet holiday draws from its own list and the season pool stays skipped on those days as on every other named holiday.
    - **A quiet holiday on a First Friday** (OpenCourtWeek 6, SummerSolstice 26, FallEquinox 38): both pools are added as today, and the first event is drawn from the holiday's own list (one weighted draw), the rest from the full pool. Why: the weighted draw (:590-620) can fill the three carried events from First Friday's weight-3 pool, and the snapshot carries the first three; the reserved first draw puts the holiday on the carry. The vibe stays `art-scene` (`buildNightLife.js:230`); a quiet holiday sets no vibe of its own.
    - The snapshot orders each carried event's tags `source:*`, then `pool:*`, then the rest, before taking 3 (`finalizeCycleState.js:439`), so `source:firstFriday` / `source:holiday` survive on a holiday First Friday. No code reads the carried tags today.

13. **rng.** Tasks 1, 2, 4, 5 and 6 add or remove draws. Their proofs are invariants, not byte diffs. Task 3 consumes no rng.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **One volume, one stream, vibe lines match set vibes (GAS).** `cityEveningSystems.js:261` deleted (reference :463 trued). `buildEveningMedia.js` `streaming = S.streamingTrend \|\| '(none)'`; its own streaming picks (:181, :197, :207, :217, :245, :257, :280, :290, :408) removed. `generateCitizensEvents.js:2183-2189` drop `electric`/`pub-crawl`. `buildNightLife.js:333-343` comment lists only the vibes set at :223-250. Readers that shift, named in the commit — volume: snapshot :408; packet :314; `generateCitizensEvents.js:2169-2179`; `generateGenericCitizenMicroEvent.js:301`; `recordMediaLedger.js:124`; `recordWorldEventsv25.js:60`; `deriveDemographicDrift.js:33, :160-165`. Stream: `mediaFeedbackEngine.js:501, :532-538`; `applyStorySeeds.js:1432`; `buildWorldSummary.js:494`. Riley_Digest T does not shift. Tests: new `scripts/eveningOneVolume.test.js` (after CitySystems, `S.nightlifeVolume === S.nightlife.volume`; `S.eveningMedia.streaming === S.streamingTrend`; `mediaFeedbackEngine_` on a `breaking-news loop` trend adds the anxiety step); `retiredNoCoworkers.test.js` still passes | rb | not started |
| 2 | **Feed-true sports sites (GAS + preflight).** (a) `applySportsSeason.js` `deriveSportsWeekFromFeed_` sets `out[t].gamePhase` (Design 3). (b) `playedClubPhase_(S)` in `utilities/sportsWeekRecord.js`. (c) Each site adds `var playedPhase = playedClubPhase_(S);` and only these comparisons read it: `textureTriggers.js:272-284`; `storyHook.js:521-549`; `applyStorySeeds.js:710` (`getSportsPhase_(playedPhase)`); `buildEveningMedia.js:395-398`; `buildNightLife.js:234-237`, `:267`; `buildEveningFood.js:130` (`playedPhase && playedPhase !== 'off-season' ? 2 : 1`) and `:145-148`; `buildMediaPacket.js:369-373`; `buildCityEvents.js:75` (`S.sportsAtmosphereEnabled === true ? (S.sportsSeason \|\| "off-season") : playedPhase`, which feeds :84, :445-453 and :584). (d) `scripts/preflightInputCheck.js` beside G-EC57 (:230): a warning line for an A's / Oaks `game-result` row in the Cycle whose club has no WeekRecord mark that Cycle ("this game counts as no game: game night, the night's sports prose and the ECL stay silent"). Tests, new `scripts/sportsPlayedPhase.test.js`, each through the real site functions: (1) feed-silent → '' and no texture, hook, seed, suffix, vibe, movement, trend, second fast-food pick, packet line or sports city event; (2) a playoffs `season-state` row, g=0 → the same silence; (3) g>0 playoffs on a week with no calendar vibe → each fires once, city events include the Playoffs pool; (4) A's `H:W` regular-season game row plus a later championship `season-state` row → `regular-season`, no championship texture; (5) A's championship played plus an Oaks preseason row → championship; (6) override → byte-identical to today's output for each site; (7) g>0 `post-season` → each playoffs branch fires; (8) g>0 late-season → texture :281, hook :543, seed, and `SPORTS_BASE`; (9) g>0 playoffs on a First Friday → vibe `art-scene`, texture and hook still fire; (10) a marked game row with blank SeasonType → '' for that club; (11) a marked regular-season game row plus an unmarked championship `game-result` row → `regular-season`. City-event cases run `buildCityEvents_` with a pinned rng (a constant stub, so the draw takes the pool's first entries in insertion order, :112-130) and assert the Playoffs / SportsBase events are drawn; the other sites are draw-free. Existing `storyHookRouting`, `sportsSeasonPhase`, `applySportsSeasonTeamCompatibility`, `sportsWeekRecord` and `gameNightMoments` suites pass | rb | not started |
| 3 | **ECL night capability plus snapshot facts (GAS).** (a) `finalizeCycleState.js`: snapshot adds `clubNight` and `nightClubPhase` (Design 4); `eveningCarryPlaces_` carries `gameWeek`; carried city-event tags ordered source, pool, rest before the slice of 3 (Design 12). (b) `loadEventContentLedger.js`: Design 6 fields; enum `\|` validation with empty alternatives refused; header comment. (c) `generateCitizensEvents.js`: `condScopes` (:4108-4193) gains the 8 fields, the night ones read from `S.previousEvening.clubNight` / `.nightClubPhase` / `.nightlifeVibe` / `.nightlifeVolume` / `.eveningSafety` (null when `S.previousEvening` or the field is absent), never from `clubScopes` (:4184-4186); `CONTENT_ENTITY_SLOTS` gains NIGHTSPOT, NIGHTSPOTHOOD, RESTAURANT, CITYEVENT, CITYEVENTHOOD, SHOW, HOTSPOT, HOMEHOOD, BROADCAST, GAMEBAR; `eclEntityAvail_` false when the snapshot (or `S.sportsWeekBars`) has none; per-citizen candidate lists beside :4222 by the Design 5 rule (hood or traveler, open business); compose binding at :4498-4545 by one `roll()` per kind over the citizen's list, NIGHTSPOT/NIGHTSPOTHOOD and CITYEVENT/CITYEVENTHOOD sharing it; place/nh tags at :4559-4562 by the "names the business" rule; `eOutAt` and sighting lines add `place:<bizId>`. No new top-level `S` field. Tests extend `contentLedgerLoader.test.js` (fields parse; enum alts; typo and empty alternative fail closed; skipped count) and `contentLedgerCompose.test.js` (resident or traveler eligibility; non-traveler non-resident never offered; with two carried spots in two hoods a hood-A resident under the traveler bar binds only the hood-A spot, in the words and in PlaceId; NIGHTSPOT/NIGHTSPOTHOOD same pick; a $NIGHTSPOTHOOD-only line carries no `place:`; a spot not in `S.bizOpenIds` is never bound; HOTSPOT on an `evening:vibe` row reaches a homebody outside the hotspot hood; each new slot binds and composes non-null; absent previousEvening means no row; night flags from `clubNight` with this Cycle's `S.sportsWeek` set the opposite way). `finalizeCycleState.test.js`: new fields, tag order. A/B per Task 8 | rb | not started |
| 4 | **Same house (GAS).** `buildNightLife.js:217`, `buildEveningFood.js:73` (no zone → `[]`) and `:129`, `buildEveningFamous.js:433-511`, per Design 9, with `S.sportsWeekBars` absent handled as no moved ids. New World_Config `eveningSameHouseSlots` (default 1, 0–4, 0 = off) and `eveningUndockedOnTv` (default 1, 0–1) as `ENGINE387_CONFIG_SEEDS` plus `ensureEngine387Config_` in `phase01-config/engine94SheetContract.js`, wired at `godWorldEngine2.js:608`. A missing key throws by name, as `loadEventContentLedger.js:384-389` does. Tests: new `scripts/eveningSameHouse.test.js` (moved ids present → ≥1 spot and ≥1 dinner from them; `S.sportsWeekBars` unset → today's draw; a lift-only id with `sportsWeekBars` unset → reserved; a moved id not in `S.bizOpenIds` → never picked; dial 0 → today's draw; sighting venue never a non-evening sector and named from the index; dinner has no Jack London lean when zones are empty) | rb | not started |
| 5 | **Game line names it (GAS, code half).** `generateCitizensEvents.js:2694-2761` per Design 10: one bucket per club with `g > 0`, each from its own first game row, weight `gnW / n`, neutral pushes none, tag `club:<club>`; :4790 per-club drawn lists; :4876-4889 one ripple per club. `$GAMEBAR` per Design 10, `place:<id>`. Tests extend `gameNightMoments.test.js` / `gameNightFans.test.js`: both clubs signed → both buckets, total mass equals one club's today; one signed club → today's lines and weights; one club neutral beside one signed → only the signed club's lines; each ripple lists only its club's citizens; a GAMEBAR row is never offered without a named, open, club-matched moved bar; a closing moved bar is never named | rb | not started |
| 6 | **UNDOCKED on TV, quiet holidays, packet slate (GAS).** `buildEveningMedia.js` after :419 per Design 11. `buildCityEvents.js` per Design 12 (lists, `holidayHasOwnEvents_`, the First Friday reserved draw). No packet edit: `S.mediaPacket` has no reader and Cycle_Packet no desk reader; the slate reaches the desks through the world summary's TV line (`buildWorldSummary.js:491`) and the game-week mark through Task 10 (e). Tests: new `scripts/eveningSlate.test.js` (an aired row → `tv[0]` UNDOCKED, carried; a blank-holder row → the same; none → unchanged; flag 0 → unchanged); `simHolidayCalendar.test.js` through the real `buildCityEvents_` with a pinned rng (each of the six days draws ≥1 event tagged `pool:<Holiday>` and none tagged `source:season`, `weather:clear` or `mood:perfect`; every name's hood on Neighborhood_Map; on 6, 26 and 38 with First Friday the first event is the holiday's and the carried tags keep `source:firstFriday` on a First Friday event; a holiday given an empty list → season, clear and perfect pools run, count ≥ a none week's floor) | rb | not started |
| 7 | **Reviews.** agy and grok on this plan (done 2026-12-09, folded below), then the built diff (engine Tasks 1–6; done 2026-12-09, folded below, fixes on branch `e387-night`). Every finding is checked at the line and lands in Reviews reconciled | rb / agy / grok | done |
| 8 | **Sandbox proof (shared SANDBOX 1004; tell engine-sheet first).** (i) **Task 3 A/B:** from one synced live state, a fire on PROD and a fire on PROD plus Task 3 only (resync between); bench ECL enum-`\|` row count printed first (0 expected). (ii) **Candidate pair:** baseline PROD, candidate PROD plus Tasks 1–6, two consecutive fires from synced live state. Fire 1 bench feed: one Oaks `game-result` row, SeasonType playoffs, WeekRecord `H:W`, in a week with no calendar vibe (not New Year's Eve, Halloween, First Friday or Creation Day, `buildNightLife.js:226-233`), plus one Undocked_Feed row at TargetCycle; fire 1's synced snapshot carries ≥2 night spots in two hoods (else the bench seeds the Business_Ledger hood mix as C118 had it, or item 3's cross-hood half reads from the Node test and says so). Fire 2 bench feed: one Oaks `season-state` row, SeasonType playoffs, WeekRecord `none`; the Task 9 rows loaded on the bench only before fire 2. Acceptance 1–5, 7–9 read back from the sheet | rb | done 2026-12-09 — PASS. The C120 Texture_Trigger_Log difference is explained: the logged textures come from a second texture pass in Phase 8 (`v3Integration.js:139`), which runs after Phase 7, so Tasks 1–2's declared Phase-7 draw changes (Design 13) shuffle the hood textures. Bench bisect: the pre-Phase-7 files move no draw, the Phase-7 files do. Not a defect. Items 1–5, 7–9 on bench rows; item 3's cross-hood half from `contentLedgerCompose.test.js` (fire 1 carried one night-spot hood); (i) ran PROD+T1–3 vs PROD+T1–2 (Task 3 calls Task 2's `playedClubPhase_`); bench back on stage 109 @311, data = live C119 (`output/research-build/2026-12-09-e387-bench/RESULTS.md`) |
| 9 | **ECL content (sheet, no deploy).** Script `output/research-build/<date>-e387-ecl/apply.js`, the shape of `2026-12-09-ecl-game-lines/apply.js` (dry, `--apply`, read back). **Gate in the script:** `--apply` refuses unless the latest `PREV_EVENING_JSON` row in Carry_Forward_Store parses and carries `clubNight`. Preflight in Node: the real loader parses every row (skipped += 0); first tag `source:prevEvening` (mood) or `source:sports` (game); exactly one `dial:` tag; commas only; tokens ⊂ the Task 3 slots; no `{`, `}` or lowercase `$` token left; no two rows in a PoolKey share the first 40 characters. Loads 56 mood rows (mapping below; dial tags per `output/research-build/2026-12-09-e387-ecl/dials.json`, builder 2026-12-09; rows 9, 15, 42, 48, 61 do not load). Rows 335 and 1166 go Active yes with the conditions below. The named game rows load once drafted and checked. **Order:** after Tasks 1–3 are PROD, and after the first live Cycle whose snapshot carries `clubNight` (C120). **Dial tags (builder 2026-12-09, "agy drafts, you approve"):** the bench draft's dial tags beyond worked rows 1–5 are not the load; agy groups the 61 rows by kind and proposes one dial per kind, research-build checks each against the dial map, the builder approves the list before `--apply` | rb | not started |
| 10 | **Readers (Node; base `p131-cut6` once merged).** (a) Sharon, `buildLifestyleSlice.js` (cut6 :39-40, :58-68, :136-140): `EVENING_RANK` gains `vibe` and `gameNight` after `cityEvent`; this Cycle's `source:sports\|gameNight` lines join the ranked list as kind `gameNight`, labelled "game night C<N>", so they sit at a fixed place inside `PEOPLE_CAP`. (b) Celeste, `buildTrendsSlice.js` (cut6 :164-182): the who-watched tally matches the carried `tv` + `movies` + `sportsBroadcast` of `carry_forward_c{N-1}.json` inside `evening:watched\|watchedSports` lines instead of the regex at :168, so $SHOW / $BROADCAST mood lines and UNDOCKED count. (c) Mason, `buildFoodSlice.js`: per food business, distinct citizens whose this-Cycle `source:prevEvening` line has PlaceId = its BIZ_ID, split by `evening:dinedOut` (diners) and `evening:nightOut` (a night there), with the game-week mark read from the same night — the `gameWeek` on `carry_forward_c{N-1}.json`'s places, never `world_summary_c{N}`. (d) Kai, `buildArtsSlice.js`: on a Cycle whose carried vibe was art-scene, the snapshot's city events tagged `source:firstFriday` and the `nightmood:art-scene` lines' citizens. (e) `buildWorldSummary.js:477-479` prints ` (game week)` after the hood's parenthesis on `gameWeek` places (`**Name** (Hood) (game week)`, which `buildEveningSlice.js:146` reads as name and hood unchanged). Tests: `beatSlices.test.js`, `buildFoodSlice.test.js`, `buildWorldSummary.test.js` pins for each, plus a `buildEveningSlice` parse pin on the game-week form. Lands outside newsroom windows, after the engine side is live | rb | built + reviewed 2026-12-09 on branch `e387-readers` (`/root/gw-e387-readers`, = p131-cut6 + main): `a7b9bc9f7`, agy fold `9f2f6fe13`. Merges after p131-cut6 is on main, outside a newsroom window |
| 11 | **PROD push of Tasks 1–6** with DEPLOY_HISTORY and the smoke note. Same commit: `/stub-engine`; `docs/engine/SHEETS_MANIFEST.md:61` (DSL and slots); `docs/engine/ENGINE_COUPLING_MAP.md` (new `S` reads); `docs/OAKLAND_SPORTS_FEED.md` (what a played week fires, the games' phase); `docs/index.md` registers this plan; ROLLOUT_PLAN :113 points here | rb | done 2026-12-09 14:59 — PROD stage 110 @245, 17 files at `32d980d9d` = the @310 bench manifest byte for byte, pull-back identical (`output/research-build/2026-12-09-e387-prod/`); merged to main `2d524c219`, 20 suites pass on the merge; DEPLOY_HISTORY §PROD stage 110. Plan already in `docs/index.md` |
| 12 | **Live reads.** First Cycle after the push = C120 Sun 2026-12-13 (pushed 2026-12-09, before it): Acceptance L1 on C120. Run Task 9, then the Cycle after: Acceptance L2. The first live quiet holiday (C130, Summer Solstice on a First Friday, by `advanceSimulationCalendar.js:55`): Acceptance L3 | rb | not started |

### Mood lines → ECL mapping (design; no line rewritten)

**Count.** The file holds **66** lines, not 65 (counted per heading, 2026-12-09: 6/5/5/6/5/5/5/5/5/5/5/4/5). The research note's named breaks (:267-273) cover 7 lines.
- Out: 4 lines.
- Fixed by condition: 3 lines.
- Held and flagged: 1 more (below).
- That leaves **61 to load**. The builder approved the lines that pass research-build's rule check ("Agys mood lines (55) are approved" — 55 was research-build's rough count of the passing set, given to him as "about 55"); the passing set, counted line by line here, is 61. Task 9's preflight prints every row loaded and every line left out with its reason, and the report to the builder states the count.

**Tokens → slots.** A mechanical rename, words untouched:

| agy token | Slot |
|---|---|
| `{spot}` | `$NIGHTSPOT` |
| `{spotHood}` | `$NIGHTSPOTHOOD` |
| `{restaurant}` | `$RESTAURANT` |
| `{event}` | `$CITYEVENT` |
| `{eventHood}` | `$CITYEVENTHOOD` |
| `{show}` | `$SHOW` |
| `{hotspot}` | `$HOTSPOT` |
| `{homeHood}` | `$HOMEHOOD` |
| `{sportsBroadcast}` | `$BROADCAST` |
| `{eveningSports}` | none — those lines are out |
| `{foodTrend}` | none — held (cozy 3: the value is a label like "High mobility / civic-tension food trend", `buildEveningFood.js:135-165`) |

**Voice → who may draw.** This is added to the base condition:

| Voice | Added condition |
|---|---|
| stayed home | `outabout<=45` |
| regular | `outabout>=55` |
| dragged out | `outabout<=50` |
| annoyed, observer | nothing extra |
| sports yeller | `fandom>=60` |
| reluctant / annoyed diner | `fandom<=40` |

A place slot adds the Design 5 rule on top. A `$HOTSPOT` line whose kind is `vibe` (tense 2 "deciding not to go near", art-scene 2 "blocked out … on purpose") reaches anyone. Dial thresholds are soft shares (:1585-1600).

| Mood (set at `buildNightLife.js`) | PoolKey | Base Conditions | In file | Load | Out / held | Slots used |
|---|---|---|---|---|---|---|
| celebratory (:226) | evening.mood.celebratory | `nightvibe=celebratory` | 6 | 6 | — | HOMEHOOD, NIGHTSPOT, SHOW, HOTSPOT |
| lively (:238) | evening.mood.lively | `nightvibe=lively` | 5 | 5 | — | NIGHTSPOT, HOMEHOOD, HOTSPOT, SHOW |
| cozy (:248) | evening.mood.cozy | `nightvibe=cozy` | 5 | 4 | 3 held ({foodTrend}) | NIGHTSPOT, SHOW, RESTAURANT |
| festive-spooky (:228) | evening.mood.festive-spooky | `nightvibe=festive-spooky` | 6 | 6 | — | NIGHTSPOT, HOMEHOOD, SHOW, CITYEVENT, CITYEVENTHOOD |
| art-scene (:230) | evening.mood.art-scene | `nightvibe=art-scene` | 5 | 5 | 1 fixed: `;hood=<arts hoods>`, the list read at load from Neighborhood_Map employerCharacter arts (as `eveningFoodHoodsByCharacter_`) | HOMEHOOD, HOTSPOT, CITYEVENT, NIGHTSPOT, CITYEVENTHOOD, SHOW |
| community-pride (:232) | evening.mood.community-pride | `nightvibe=community-pride` | 5 | 5 | — | CITYEVENT, HOMEHOOD, RESTAURANT, SHOW |
| sports-fever (:234, after Task 2) | evening.mood.sports-fever | `nightvibe=sports-fever;nightclubplayed` | 5 | 4 | 1 fixed: `;nightoaksplayed` ("third-quarter"); 3 out ({eveningSports}) | NIGHTSPOT, BROADCAST, RESTAURANT |
| game-night (:236, after Task 2) | evening.mood.game-night | `nightvibe=game-night;nightclubplayed` | 5 | 3 | 1 fixed: `;nightoaksplayed` ("free throw"); 2 out ({eveningSports}); 5 out ("team colors", the invented citywide mood) | NIGHTSPOT, BROADCAST |
| active (:240) | evening.mood.active | `nightvibe=active` | 5 | 5 | — | NIGHTSPOT, NIGHTSPOTHOOD, RESTAURANT, HOMEHOOD |
| quiet (:242) | evening.mood.quiet | `nightvibe=quiet` | 5 | 5 | — | NIGHTSPOT, SHOW, RESTAURANT, HOMEHOOD |
| weather-muted (:244) | evening.mood.weather-muted | `nightvibe=weather-muted` | 5 | 5 | — | NIGHTSPOT, SHOW, RESTAURANT |
| tense (:246) | evening.mood.tense | `nightvibe=tense` | 4 | 3 | 1 out ("sirens", an invented incident) | HOTSPOT, NIGHTSPOT |
| steady (:223 default) | evening.mood.steady | `nightvibe=steady` | 5 | 5 | — | RESTAURANT, NIGHTSPOT, SHOW, HOMEHOOD |

Every sports-fever and game-night row carries `nightclubplayed`: each line speaks of a game, so it needs a night with one. A snapshot older than Task 3 has no `clubNight`, so the flag is null and the row fails closed; under the Maker override no club `played`, so the rows stay silent.

**Worked rows** in live column order (Kind | PoolKey | Slot | Text | Weight | Conditions | Tags | Grain | Active):

1. `line | evening.mood.celebratory |  | clinked glasses with total strangers outside $NIGHTSPOT when the clock turned over last night | 1.1 | nightvibe=celebratory;outabout>=55 | source:prevEvening,evening:nightOut,nightmood:celebratory,dial:sociability:up,when:evening,auth:agy-1209 |  | yes`
2. `line | evening.mood.cozy |  | stayed wrapped up on the couch with $SHOW and a mug until the eyelids went heavy last night | 1.0 | nightvibe=cozy;outabout<=45 | source:prevEvening,evening:watched,nightmood:cozy,dial:outabout:down,act:rest,when:evening,auth:agy-1209 |  | yes`
3. `line | evening.mood.quiet |  | got talked into coming out only to find $NIGHTSPOT stacking chairs twenty minutes early last night | 1.0 | nightvibe=quiet;outabout<=50 | source:prevEvening,evening:nightOut,nightmood:quiet,dial:composure:down,when:evening,auth:agy-1209 |  | yes`
   - With the place rule, this reaches home-hood residents only; travel needs a current dial of about 62.
4. `line | evening.mood.sports-fever |  | lost half a voice yelling at the screen inside $NIGHTSPOT over a third-quarter call last night | 1.0 | nightvibe=sports-fever;nightclubplayed;nightoaksplayed;fandom>=60 | source:prevEvening,evening:nightOut,nightmood:sports-fever,dial:fandom:up,when:evening,auth:agy-1209 |  | yes`
5. `line | evening.mood.active |  | had to circle $NIGHTSPOTHOOD twice for parking before giving up and walking four blocks in last night | 1.0 | nightvibe=active | source:prevEvening,evening:nightOut,nightmood:active,dial:composure:down,when:evening,auth:agy-1209 |  | yes`
   - Bound to a spot the citizen could reach; carries that spot's `nh:` only. The line names a hood, not the business, so no `place:` (Design 5).
6. Row 335, re-enabled: `line | evening.jackLondon |  | left the playoff watch party with hoarse vocals and sticky shoes | 1 | hood=Jack London;nightclubplayed;nightclubphase=playoffs | source:prevEvening,evening:nightlife,auth:auto,act:drink |  | yes`
   - Row 1166: `hood=Jack London;nightclubplayed`, Weight and Tags unchanged (`1`, `source:prevEvening,evening:nightlife,auth:auto`).
   - Both rows' current cells were read from the live tab on 2026-12-09. `nightclubphase=playoffs` covers post-season: Design 3 carries post-season as playoffs.

## Acceptance

Sandbox, from the Task 8 fires; each item is read back from the sheet. Where an item names a Node test, the test runs the real function and fails on the named input.
1. Candidate fires 1 and 2: `Riley_Digest` NightLife `volume` = the snapshot's `nightlifeVolume`, and column T = EveningMedia `streaming`. Fails if either pair differs.
2. Fire 1 (Oaks playoffs, g>0, no calendar vibe): texture, hook, story seed, broadcast suffix and vibe `game-night` fire once each. City-event draws are weighted, so a sports event among the drawn ones is the Node test's to prove (Task 2 (3), pinned rng), not this fire's. Fire 2 (playoffs `season-state`, g=0): none of those, no `pool:Playoffs` / `pool:SportsBase` event, and no `Texture_Trigger_Log` SPORTS row. The feed-silent, late-season, mixed-row, post-season and calendar-week cases are Task 2 Node tests (1), (4), (7), (8), (9), (11).
3. The fire-1 snapshot carries `clubNight` (Oaks played, playoffs), `nightClubPhase` and `gameWeek`. Fire 2 offers mood rows only for the carried vibe. For every slot the carried vibe's PoolKey uses, Content_Telemetry shows eligible > 0 and draws > 0 for at least one row, and composeNull 0. Every mood line naming a business has PlaceId equal to a carried bizId whose hood is the one the line's `nh:` names, and its citizen either lives in that hood or has current outabout ≥ about 62; with two carried hoods, at least one non-traveler's line names only their own hood's spot. Slots the bench vibe does not reach are proved by `contentLedgerCompose.test.js`.
4. Fire 1's log reads `game-week bars N` with N > 0 (`applyBusinessDynamics.js:895`); N = 0 fails the bench set, not the item. With N > 0, at least one night spot and one restaurant are moved ids whenever a moved id is among that list's candidates, and none is a closing id. The sighting venue sector is in the evening index.
5. With an aired Undocked_Feed row, `tv[0]` is UNDOCKED, it is in `snapshot.tv`, and Riley_Digest EveningMedia lists it first (the world summary's TV line reads it, `buildWorldSummary.js:480, :491`).
6. Quiet holidays: Task 6 Node tests through `buildCityEvents_` (own list drawn, no season / clear / perfect, the First Friday reserved draw and tag order). Live: L3.
7. The ECL skipped count is unchanged after the Task 9 load. On fire 2, rows 335 and 1166 show eligible > 0 for Jack London residents (fire 1 carried an Oaks playoff night). The negative half (a snapshot without `clubNight`, or with `played: false`, gives eligible 0) is `contentLedgerCompose.test.js`, since on the bench the rows are loaded only before fire 2.
8. No new Engine_Errors.
9. Task 8 (i) A/B: LifeHistory_Log rows match one for one on POPID, Name, EventText, Neighborhood, Cycle and WithPopId; EventTag matches once `place:` tags are removed (the tag string carries every tag, `generateCitizensEvents.js:4743`); PlaceId differs only on evening nightOut / dinedOut / sawFamous rows. Fails on any other difference. The timestamp column is not compared.

Live:
- **L1 (deploy Cycle):** items 1, 2 (on whatever the live feed says), 4, 5 on the live tabs. The saved snapshot carries `clubNight`. The deploy Cycle reads an old-code snapshot, so no night condition is expected to resolve.
- **L2 (Cycle after Task 9):** mood lines appear with `nightmood:` tags; every one with `$NIGHTSPOT` or `$RESTAURANT` has PlaceId. Sharon's slice ranks them inside the cap at the `vibe` / kind rank; Celeste's who-watched tally counts the UNDOCKED title when a citizen's line named it; Mason's diners count is non-zero when a carried restaurant has a `dinedOut` line with its PlaceId.
- **L3 (C130, Summer Solstice on a First Friday):** City events include ≥1 `pool:SummerSolstice` event, the first carried event is one, no `source:season` event; the carried First Friday events keep `source:firstFriday`.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Evening media phase 7 (the reading) | grok | [[../research/2026-12-08-grok-evening-media-phase7]] | read-only |
| Adversarial check §4-5 | grok | [[../research/2026-12-09-grok-adversarial-economy-evening]] | read-only |
| Mood line ideas | agy | `output/antigravity/2026-12-09-moodline-ideas.md` | read-only |
| Plan review (HOLD) | agy | `output/antigravity/2026-12-09-review-e387-plan.md` | 20 F-items + 4 §8 items: 19 TRUE, 5 PARTLY, 0 FALSE; folded 2026-12-09 |
| Plan review (SHIP-WITH-FIXES) | grok | `docs/research/2026-12-09-grok-adversarial-e387-plan.md` | 17 F-items: 8 TRUE, 9 PARTLY, 0 FALSE; mass/cap and "today" checks hold; folded 2026-12-09 |
| Built-diff review (SHIP-WITH-FIXES) | agy | `output/antigravity/2026-12-09-review-e387-built-diff.md` | 4 F-items: 1 TRUE, 3 PARTLY, 0 FALSE; 1 "clean" claim wrong (the World_Config inspector and a whitespace cell); folded 2026-12-09 |
| Built-diff review (SHIP-WITH-FIXES) | grok | `docs/research/2026-12-09-grok-adversarial-e387-built-diff.md` | 17 items (the finding + §1–§8, ids G0–G8 below): 14 TRUE, 3 PARTLY, 0 FALSE; 1 "clean" claim wrong (whitespace cell); folded 2026-12-09 |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Two volumes, two streams; nightlife's number is the truth | grok · rb · this read | note :192-193; adversarial §4; C110-119 carry files re-read 2026-12-09 |
| A2 | Sports prose fires per club, in a played week, from the feed | builder | note :293 |
| A3 | Texture leak runs to :284; storyHook :521-549; suffix :395-398 | grok | adversarial §4 |
| A4 | Dinner's Jack London fallback and the any-sector sighting are in scope | grok · rb | note :291 |
| A5 | `vibe` sorts below the 30-person cap | rb | note :257 |
| A6 | Equal buckets and the 40-draw cap hold for the mood keys; 66 lines, 0 shared 40-character heads | agy F4.2 · grok mass check · this count | `generateCitizensEvents.js:66-105`, :522-524, :4208 |

**agy plan review** (verdict at the line, 2026-12-09):

| id | Verdict | Proving line | What the plan does now |
|---|---|---|---|
| F1.1 | PARTLY | `applySportsSeason.js:291-312, :351-356`; `OAKLAND_SPORTS_FEED.md:204`; `generateCitizensEvents.js:2697-2701` | Inputs 1 and 3–4 hold mechanically. A blank-WeekRecord game row is no game under the feed's own contract and game night's test; every live club game week since C108 carries a mark. Input 2 (a non-game playoffs row → '') is the ruling working. Plan keeps `g > 0` as one "played" law, takes the phase from game rows (Design 3), adds a pre-flight warning (Task 2 d) |
| F1.2 | TRUE | `textureTriggers.js:277`, `buildEveningFood.js:147`, `buildMediaPacket.js:372`, `buildNightLife.js:236` | Helper returns post-season as `playoffs` (Design 3); Task 2 test (7) |
| F1.3 | TRUE | `buildCityEvents.js:75, :445-453, :584` | `buildCityEvents.js` in Task 2 (c); late-season opens `SPORTS_BASE` like every site's late-season branch (Design 3); Open questions trued |
| F1.4 | TRUE | `buildEveningFood.js:62, :130` | :130 reads `playedPhase` with an explicit non-empty test (Task 2 c) |
| F1.5 | PARTLY | `applyStorySeeds.js:270, :706-750`; `applyCompressionDigestSummary.js:191-194`; `culturalLedger.js:568`; `sportsWeekRecord.js` (no depth table) | Story seeds are prose → Task 2. The digest tag and the cultural context string are labels → N1. The ReferenceError holds only for a Node test that loads `sportsWeekRecord.js` alone; Design 3 computes `gamePhase` in `applySportsSeason.js`, so the helper needs neither table |
| F2.1 | PARTLY | `godWorldEngine2.js:901` (`deriveDemographicDrift_` Phase 8), `:704` (`worldEventsEngine_` Phase 4) | Drift runs after the overwrite and shifts (grok F7 has it right); world events read before it. Task 1 names the drift reader |
| F2.2 | TRUE | `godWorldEngine2.js:2128-2129`; `mediaFeedbackEngine.js:501, :532-538` | Riley T removed from the shift list; mediaFeedback, story seed and summary named (Design 2, Task 1) |
| F3.1 | TRUE | `citizenMemory.js:69, :251-262`; `generateCitizensEvents.js:2153-2160` | HOTSPOT is anyone unless the row's kind puts the citizen there (Design 5, mapping note) |
| F3.2 | TRUE | `generateCitizensEvents.js:4589-4590` | `place:` only when the line names the business; worked row 5 carries `nh:` only (Design 5) |
| F3.3 | TRUE | `generateCitizensEvents.js:4498-4535, :1547, :1681`; `loadEventContentLedger.js:204` | One pick per kind (Design 5, Task 3); `nightclubplayed` on every sports mood row; Task 9 preflight refuses lowercase `$`; empty enum alternatives refused (Design 6) |
| F4.1 | PARTLY | `generateCitizensEvents.js:66-105, :4208` | A one-row PoolKey taking a whole bucket is the ledger's rule for every PoolKey; the cap returns the mass when the row hits 40. Pre-mortem 3 names it; the bench reports draws per mood row |
| F4.2 | TRUE | 66 lines counted 2026-12-09 | Agreed A6 |
| F5.1 | TRUE | `applyBusinessDynamics.js:711, :730, :881`; `buildEveningFamous.js:430-450` | Null guard; matching by bizId, names from the index (Design 9); `$GAMEBAR` offered only with a resolved name (Design 10) |
| F5.2 | TRUE | `generateCitizensEvents.js:2720-2730, :4790, :4876-4889` | `gnW / n`, neutral pushes none, per-club drawn lists and ripples (Design 10, Task 5) |
| F5.3 | TRUE | `finalizeCycleState.js:452`; `loadEventContentLedger.js:439` | The eviction is named in Design 11; blank holder tested (Task 6) |
| F5.4 | TRUE | `getSimHoliday.js:8-18, :45-47`; Design 12 vs old Acceptance 6 | First Friday reserved draw (Design 12); Acceptance 6 rewritten |
| F6.1 | TRUE | `buildCityEvents.js:115`; `finalizeCycleState.js:439` | Carried tags ordered source, pool, rest (Design 12, Task 3 a) |
| F6.2 | TRUE | `buildEveningSlice.js:146`; `buildWorldSummary.js:477-479` | Mason reads `gameWeek` from `carry_forward_c{N-1}`; the mark is a trailing parenthesis (Task 10 c, e) |
| F6.3 | PARTLY | `buildMediaPacket.js:405` (only write), `exportCycleArtifacts_` (no caller); Cycle_Packet read only by `post-cycle-review.js:25`; cut6 `buildLifestyleSlice.js:39`; branch not merged | Packet print dropped (Task 6): the world summary's TV line already reaches the desks; `S.eveningMedia.undocked` dropped; Celeste matches `sportsBroadcast` (Task 10 b); Sharon's game-night rank fixed (Task 10 a) |
| F7.1 | TRUE | old Task 8 / Acceptance 2, 3, 4, 6, 7, 9 | Task 8 split into a Task 3 A/B and a two-state candidate pair; every item now names its failing input |
| §8.1 | TRUE | `sportsWeekRecord.js:105, :107` | "Today" trued |
| §8.2 | TRUE | `godWorldEngine2.js:2129` | As F2.2 |
| §8.3 | TRUE | old Design 12 vs Acceptance 6 | As F5.4 |
| §8.4 | TRUE | old Task 2 vs Open questions | As F1.3 |

**grok plan review:**

| id | Verdict | Proving line | What the plan does now |
|---|---|---|---|
| F1 | PARTLY | `applySportsSeason.js:351-356`; `OAKLAND_SPORTS_FEED.md:204`; feed dump C108–C119 | As agy F1.1: `g > 0` kept, pre-flight warning added. `bye` throws at `sportsWeekRecord.js:16`, as grok says |
| F2 | TRUE | `applySportsSeason.js:343-344`; `sportsWeekRecord.js:105-107` | Phase from the club's game rows (Design 3); Task 2 test (4) |
| F3 | PARTLY | `buildNightLife.js:267` (championship only); `deriveDemographicDrift.js:69` (atmosphere-gated); the other four sites hold | Post-season folds to playoffs, so no other comparison changes (Design 3); `world-series` dead arm named |
| F4 | TRUE | `buildEveningFood.js:130` | As agy F1.4 |
| F5 | TRUE | `buildCityEvents.js:75`; old Acceptance 2 | Task 2 (c), test (3); Acceptance 2 reads the city events |
| F6 | PARTLY | `deriveDemographicDrift.js:69` reads `''` on every feed Cycle, so its breaking input never occurs; the site was missing from N1 | Not a leak today. Added to N1 with the other atmosphere-gated sites, for the follow-on |
| F7 | TRUE | `deriveDemographicDrift.js:33, :160-165`; `godWorldEngine2.js:901` | Task 1 names the drift reader |
| F8 | PARTLY | `loadEventContentLedger.js:204`; live ECL read 2026-12-09: 0 enum-`\|` rows | Path real, no row today; Task 8 (i) prints the bench count first |
| F9 | TRUE | `generateCitizensEvents.js:4218-4219, :4501-4535` | Per-citizen candidate list, open-business filter, one shared pick (Design 5); two-hood test and acceptance |
| F10 | PARTLY | plan Design 4 and old Task 3 test already named `clubNight` | Task 3 (c) now names each field's source and forbids `clubScopes` |
| F11 | PARTLY | `applyBusinessDynamics.js:767, :790-830, :794, :881-888`; `sportsWeekRecord.js:349-361`; `:452` | Inputs 2 and 3 hold → open filter and club-matched `$GAMEBAR` (Design 9, 10). Input 1 needs `bizSportsWeekPp` × scale = 0 (:452); the union covers it (Task 4 test) |
| F12 | PARTLY | `buildCityEvents.js:115, :435, :590-620`; `finalizeCycleState.js:433, :439` | The tag drop holds; the carry loss is possible, not certain. Reserved first draw and tag order (Design 12) |
| F13 | TRUE | old Acceptance 2, 3, 6, 7 | Rewritten; each names its failing input |
| F14 | PARTLY | cut6 `buildLifestyleSlice.js:39` ranks nightOut, dinedOut, watched, watchedSports; main `:32` does not; branch unmerged | The plan's base is cut6. The game-night half holds → `gameNight` joins the rank (Task 10 a) |
| F15 | PARTLY | main `buildTrendsSlice.js:162`; cut6 `:158`, `:168` | The TV fact line already reaches Celeste; the regex exists on cut6, the plan's base. Task 10 b keeps the tally change, adds `sportsBroadcast`; L2 trued |
| F16 | TRUE | `buildFoodSlice.js:36` | Count split by dinedOut / nightOut; L2 reads dinedOut (Task 10 c) |
| F17 | TRUE | `buildNightLife.js:225-237` | Fire 1 is a no-calendar week; Task 2 test (9) pins the calendar order |
| mass / cap | TRUE | `generateCitizensEvents.js:66-105, :522-524, :1586-1589, :1681` | Agreed A6 |
| "today" list | TRUE | `sportsWeekRecord.js:105`; `applySportsSeason.js:28, :52`; `exportCycleArtifacts_` no caller; C110–C119 files re-read; `finalizeCycleState.js:409` | "Today" trued: g line, override lines, packet reader, `normal` vibe |

**agy built-diff review** (verdict at the line in `/root/gw-e387`, 2026-12-09; commits on `e387-night`, not on main):

| id | Verdict | Proving line | What was done |
|---|---|---|---|
| F1 | PARTLY | `applyBusinessDynamics.js:733-735` (winding down, `ps.closed`), `:819-821` (closing now: out of `S.bizOpenIds`, "no moment is placed there"), `:907` (`S.businessClosures` with `closedCycle`); `generateCitizensEvents.js` eOutAt / sighting | The breaking input as written (open last Cycle, closing this Cycle) was open on the snapshot's night, so the line is true and is kept. The lie is a place whose `closedCycle` is at or before the snapshot's Cycle, which the plain evening draw (`buildEveningFoodIndex_`, no open test) could carry. `evePlaceOpenThatNight_` (`generateCitizensEvents.js:2259`) drops those from the visit lines (`:2299`); a sighting there keeps the sighting with the no-venue words and no `place:` (`:2317`). Readers of an archived id: `beatSliceKit.js:360` prints no place name, `worldViewCheck.js:557-562` only checks ids on a street; neither breaks. The snapshot carries `cycle` (live C119 blob: 119; `loadPreviousEvening.js:250` parses it as is). The hearsay line off `famousNames` (`generateCitizensEvents.js:2396-2399`) also prints the venue, but `evening:famous` has no sign, so the admission gate never writes it (0 in 60 seeded runs): no change. New read: `S.businessClosures` in `generateCitizensEvents.js`, for Task 11's coupling map. `e72a6835b`; pins `contentLedgerCompose.test.js:955-961` (red before on the resident, traveler and sighting lines) |
| F2 | TRUE | `buildEveningFamous.js:499` (before): moved venues taken with no dial read | Moved-first only while `eveningSameHouseSlots_(ctx) > 0`, read only when a moved venue meets the hood (`:503`). Dial 0 = the same sightings and rng draw count as no moved ids and as `57bd029df`, on a hood where the Task 4 sector filter and index order are neutral (`eveningSameHouse.test.js:221-247`, red before; baseline fixture `eveningSameHouse.famousPlain.json`). `a4c310a07`, `7b41c0604` |
| F3 | PARTLY | `applyBusinessDynamics.js:656-657` (no club with `g > 0` under the override → no bars, no lift); `buildEveningMedia.js:412`, `buildCityEvents.js:742` (not sports-gated) | The gap is real; under the override Tasks 4–5 are empty by construction and Task 6 runs as on any week. Pins through the real `applySportsSeason_`: `sportsPlayedPhase.test.js` case 14 (same house reads no dial and marks nothing; UNDOCKED dial 0 equals the override golden's media, dial 1 leads it; a quiet holiday on a First Friday draws its own event first) and `gameNightFans.test.js` item 25 (no game-night line, ripple or `$GAMEBAR` line). Mutation-checked red. `f3cd36088` |
| F4 | PARTLY | `buildEveningFood.js:306-313`; `engine94SheetContract.js:1098-1101`; `godWorldEngine2.js:159-169, :583-610` | (1) TRUE, and wider than agy says: `inspectEngine94Config_` passes `'   '` as 0 (`Number('   ') === 0`), so a live fire reads it as 0 too. The reader now refuses a whitespace-only cell by name (`:310`; `eveningSameHouse.test.js:157-163`, red before). `b5409087c`. The shared inspector's hole touches every numeric seed: not widened here. (2) Dry-run / replay before the first seed: throws by name inside `safePhaseCall_` into Engine_Errors, as every `ensure*` dial (none seeds on those entries). No change. (3) Resume clean, held |

**grok built-diff review** (ids assigned here: G0 the finding, G1–G8 its sections):

| id | Verdict | Proving line | What was done |
|---|---|---|---|
| G0 | PARTLY | as agy F1 | As agy F1. Grok's input ("this Cycle's `S.bizOpenIds` has no `BIZ-9`") covers both a place closing now (line true) and one closed before (line false); only the second is dropped |
| G1.1 | PARTLY | `finalizeCycleState.js:505` (`nightClubPhase` = maker word); `sportsWeekRecord.js:351` | Override coverage → as agy F3. A row gated only on `nightclubphase` would match a maker week nobody played: latent, no row in this diff; Design 6 / agy F3.3 puts `nightclubplayed` on every sports mood row (Task 9 preflight) |
| G1.2 | TRUE | `eveningSameHouse.test.js:220` (now :262) | A source-text check, by design: dry-run and replay do not seed (G5.1). No change |
| G2.1 | TRUE | `generateCitizensEvents.js:1584-1614, :1630-1690, :4785-4796` | Slots, shared picks and the `place:` rule hold at the line |
| G2.2 | TRUE | `generateCitizensEvents.js:2879-2946`; `applyGameNightMoments.js:108-112` | First game row per club is Design 10; neutral pushes none. No change |
| G3.1 | TRUE | `applySportsSeason.js:568-577`; `sportsWeekRecord.js:355-359` | A garbage SeasonType reads `off-season` (depth 0 beats −1): no phase prose fires; the club still played. Fails closed. No change |
| G3.2 | TRUE | `applyStorySeeds.js:564-573` | `getSportsPhase_` has no `early-season` / `mid-season` / `spring-training`; the same before this diff on `S.sportsSeason`. Surfaced for the N1 follow-on, not fixed here |
| G4.1 | TRUE | as agy F2 | Fixed as agy F2: Task 4 says 0 = off, so the sighting follows the dial |
| G4.2 | TRUE | `generateCitizensEvents.js:4746` | Design 13's "Task 3 consumes no rng" holds only while no night-slot row is drawn: the compose `roll()` runs per drawn row with `nightCands`. No such row until Task 9, so the Task 8 (i) A/B is unaffected |
| G4.3 | TRUE | `buildEveningFood.js:258-275, :323-344`; `buildCityEvents.js:742-752`; `buildEveningMedia.js:412` | One `rng()` per pick on each reserved path; dial 0 draws nothing extra |
| G5.1 | PARTLY | `engine94SheetContract.js:578-595, :1098-1101`; `godWorldEngine2.js:610, :1034-1036` | Seeding and reads hold; the "throws unless a whole number 0–4" claim misses the whitespace cell (as agy F4) → fixed `b5409087c`. Dry-run / replay: as agy F4 (2) |
| G5.2 | TRUE | `cycleCheckpoint.js:466-551` | Resume does not re-run Phase 7. Held |
| G6 | TRUE | `buildCityEvents.js:44-127, :507-543, :742-752`; `finalizeCycleState.js:391-401` | Held; also pinned under the override (case 14) |
| G7.1 | TRUE | `finalizeCycleState.test.js:138` measures `previousCycleState` | Evening blob pin added: every list at its cap with the engine.387 fields and `eveningSports` (the one uncapped string, 1,505 of the live C119 blob's 3,332) at 2,000 is 4,970 characters (`finalizeCycleState.test.js:270-287`). `782e37a54`, `32d980d9d` |
| G7.2 | TRUE | `generateCitizensEvents.js:760-770, :1712-1714` | Old snapshot fails closed. Held |
| G7.3 | TRUE | `finalizeCycleState.js:488-498` | `famousSeen` carries no `gameWeek`; Task 10 reads the places. No reader. No change |
| G8 | TRUE | the nine commits `395889f86..3c1735d4d` | Plan-vs-diff list holds |

Surfaced, not fixed here (each a new row if taken): `buildEveningFoodIndex_` (`buildEveningFood.js:207`) draws the night's places with no open test, so a closed business can still be on the night's lists and the world summary; `inspectEngine94Config_` passes a whitespace-only numeric cell as 0 for every seed list; `getSportsPhase_` (G3.2).

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The passing set is 61, not "about 55" | rb | Task 9 preflight prints the loaded rows and the left-out lines with reasons | note :295; agy file count 66 |
| P2 | `hoodSpots` lift ids ⊂ `sportsWeekBars.ids` | code | Holds at any non-zero `bizSportsWeekPp` (:452); bench count of both sets on fire 1 | applyBusinessDynamics.js:767, :842, :452 |
| P3 | `sports.as` / `sports.oaks` rows exist on the live tab | — | **Settled:** 20 rows (live read 2026-12-09) | generateCitizensEvents.js:4642 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Same ruling outside the night: `generateCitizensEvents.js:2949-2954`/`:3788-3793`, `bondEngine.js:1428`, `generateGenericCitizens.js:715-717`, `checkForPromotions.js:464-466`, `generateGameModeMicroEvents.js:102, :436-437, :519-520`, `generateGenericCitizenMicroEvent.js:79, :563-564`, `applyShockMonitor.js:142-146`, `mediaFeedbackEngine.js:248-256, :548` (and :480, :560, :568, :626, :803, :805, :1295, :1386), `deriveDemographicDrift.js:69, :136-144, :249`, `applyCompressionDigestSummary.js:191-194`, `culturalLedger.js:568` | this grep · agy F1.5 · grok F6 | feed-true everywhere via `playedClubPhase_` | held; follow-on row |
| N2 | Quiet-holiday TV: `buildEveningMedia.js:287` skips season titles too | this read | TV not thinner | held |
| N3 | Texture places hard-code Jack London (`textureTriggers.js:273-282`), as do `SPORTS_BASE` (`buildCityEvents.js:376-380`) and the story seed venue (`applyStorySeeds.js:711`), while the club venue is `wk.venue` | this read | place follows the stadium | held |
| N4 | `eveningSafety` read `tense` on 10/10 Cycles (C110-119), so `nightsafety` barely varies (SIM_DOCTRINE §15) | this read | upstream safety review | held; not this job |
| N5 | Same-Cycle `clubphase` DSL field | this plan | ECL sports rows by phase | held |

## Open questions

None blocking. Decided from the builder's words and the code (research-build, 2026-12-09):

- **City-event sports pools** (watch party, tailgate, rally, block party; `buildCityEvents.js:376-393`, blanked at `:75`): under "the events should fire based on what Oakland Sports Feed tells you the games are doing" they are events and the feed is their authority — Task 2 opens them through `playedClubPhase_`: a week a club played, at the phase its game rows give, the same branch every other site takes for that phase (late-season opens `SPORTS_BASE`, playoffs the Playoffs pool, championship the Championship pool and the count floor 5). Never off the phase word alone and never in a feed-silent week. Reported to the builder as a consequence of his ruling, not a fork.
- **What "played" means** is the feed's own games test, `g > 0` (`OAKLAND_SPORTS_FEED.md:204`), already the test game night and `clubplayed` use; the phase is the SeasonType on the club's game rows. A technical reading of his words, decided from the code (Design 3).
- **A played game on a calendar night** keeps the calendar vibe: the night-builder ranks calendar vibes first (`buildNightLife.js:225`), and the game still reaches the texture, hooks, seeds, city events and game night. The code already answers it; no change.
- **Row 1166** comes back on behind `nightclubplayed`, as the builder said ("switch them both off for now and add to the plan to fire on conditions"). Its citizen-less shape is noted for engine.350's owner, not re-litigated here.
- **The show's slate title** is `UNDOCKED` — the show's name as the sim already prints it; the feed carries no episode title. A richer title is a later sheet-side change, not this job.

## Pre-mortem

1. **One volume moves many readers at once.** Carried values drop from 9–10 to 2–9. As a result:
   - the `vol>=7` buzz lines (:2170) fire less;
   - the `<=2` quiet line fires more;
   - the micro-event `>=6` (`generateGenericCitizenMicroEvent.js:301`) fires less;
   - `recordMediaLedger` and `recordWorldEventsv25` record lower numbers;
   - the drift label's "Youth inflow (strong nightlife)" / "Youth interest" (`deriveDemographicDrift.js:160-165`) appear less.

   **Attack:** the old number never moved, so these were constant. The bench counts each reader's output before and after, and the commit names every one.

2. **The night is one Cycle late.** The deploy Cycle reads an old snapshot, whose vibe was set off the phase word. **Attack:** every sports mood row carries `nightclubplayed`, which is null on a snapshot without `clubNight`, and Task 9's script refuses `--apply` until the live snapshot carries `clubNight`.

3. **The mood library sits mostly dark.** C110–C119 set only quiet, tense and art-scene; night spots were carried at C117–C119 only. Most draws will be quiet lines under a 40-per-row cap, and the place slots are narrow. A citizen for whom one mood row is eligible gets that row at a whole PoolKey bucket (:94-103), so it can reach 40 early in the ledger's order; the cap then hands the mass back. **Attack:** this is the world's truth, not a gate that can't fire, because each vibe has a calendar or world cause. The bench reports eligible and drawn counts per mood row. The prune report only flags pools that were eligible but never drew (`draftContentRows.js:196-198`), so a pool that is never eligible is not pruned.

4. **"Played" is a WeekRecord mark.** A week the operator enters game rows with no mark is silent everywhere: game night, the night's prose, the ECL. **Attack:** the pre-flight line (Task 2 d) names the row before the fire.

## Changelog

- 2026-12-09 (research-build, S823) — Drafted by an Opus planning agent from the note's rulings and a line read of every site; research-build spot-checked the load-bearing claims at the line (the second volume write `cityEveningSystems.js:261`, enum `|` rejected at `loadEventContentLedger.js:204`, `S.sportsWeek[club].g`, the 40-draw cap `generateCitizensEvents.js:4208`, the traveler bar 1.15 `:2112`, the season pool's `holiday === "none"` test `buildCityEvents.js:464`, the atmosphere flag `applySportsSeason.js:130`) — all hold. Open questions closed from the builder's words. Next: agy and grok on the plan (Task 7).
- 2026-12-09 (research-build, S823) — agy (HOLD) and grok (SHIP-WITH-FIXES) folded, every finding opened at the line: agy 19 TRUE / 5 PARTLY / 0 FALSE, grok 8 TRUE / 9 PARTLY / 0 FALSE (F6 and F14 each hold in part only: the drift site is atmosphere-gated, Sharon's cut6 rank already holds the kinds). The sports helper keeps `g > 0` as the one "played" law (feed contract, game night) and takes the phase from the club's game rows, computed in Phase 2; post-season reads as playoffs; story seeds, the fast-food count and city events join Task 2. Slots bind one per-citizen pick, open businesses only, `place:` only when the business is named, HOTSPOT open to anyone on a non-presence line. Same house and `$GAMEBAR` filter closing ids and match by bizId and club venue; game night splits mass per club, drops neutral buckets, ripples per club. A quiet holiday on a First Friday reserves its first draw; carried tags keep `source:`. The packet print is dropped (no packet has a desk reader; the world summary carries the slate). Task 8 becomes a Task 3 A/B plus a two-state pair; every Acceptance item names its failing input; L3 added. Live reads 2026-12-09: rows 335/1166 cells, 0 enum-`|` rows, 20 `sports.*` rows. Next: build Tasks 1–6.
- 2026-12-09 (research-build, S823) — Built-diff reviews folded, every finding and every "clean" claim opened at the line in `/root/gw-e387` by an Opus agent: agy 1 TRUE / 3 PARTLY / 0 FALSE, grok 14 TRUE / 3 PARTLY / 0 FALSE. Fixes on `e387-night` (not on main): a last-night line never names a place that was not open that night, while one closing this Cycle still is (`e72a6835b`); dial 0 turns same house off for sightings (`a4c310a07`); a whitespace dial cell stops by name (`b5409087c`); the Maker override pinned through Tasks 4–6 (`f3cd36088`); the evening blob's own size pin (`782e37a54`, `32d980d9d`); the sighting baseline as a fixture (`7b41c0604`). Wrong "clean" claim: the World_Config inspector does not reject a whitespace cell (agy F4, grok §5). Task 7 done. Next: Task 8.
- 2026-12-09 (research-build, S823) — Task 8 on SANDBOX 1004, PASS: (i) t12 @308 vs t123 @309, C120 LifeHistory 3,518 rows equal but 6 PlaceIds on evening visit and sighting rows, snapshot carries `clubNight`. (ii) base @311 vs cand @310, C120 + C121: volume and stream agree; fire 2's no-game week is silent on the candidate, while PROD still fires the playoff textures, hook, seeds, "Playoff Special" and vibe `game-night`; mood rows only for the carried vibe, composeNull 0; game-week bars 14; UNDOCKED leads the slate; ECL skipped count 1 → 1. Task 9 rows were a bench draft (dial tags beyond worked rows 1–5 are the bench's reading). Bench restored to stage 109 and live C119. Settled by a bench bisect: the extra C120 texture row comes from a second texture pass in Phase 8 (`v3Integration.js:139`) that draws after Phase 7, so Tasks 1–2's declared Phase-7 draw changes reach it. The pre-Phase-7 files move nothing. Not a defect. Already in PROD and surfaced: story seeds read the Phase-6 texture set while the log holds the Phase-8 one (RESULTS §Bisect). Evidence `output/research-build/2026-12-09-e387-bench/RESULTS.md`. Next: Task 11.
- 2026-12-09 (research-build) — Task 11 done: PROD stage 110 @245 at 14:59 CST, 17 files at `32d980d9d` (= @310), pull-back identical; main `2d524c219`. The push came before C120, so C120 is L1's Cycle (Task 12 trued). Builder ruled the Task 9 dial tags: agy drafts by kind, builder approves. engine.380 (engine-sheet, same two ECL files) rebases on this and re-benches, as its own plan says. Next: L1 read on C120, then Task 9 (agy dial draft), then Task 10 readers.
- 2026-12-09 (research-build) — Task 9 dial tags ruled. agy's draft (`output/antigravity/2026-12-09-review-e387-mood-dials.md`): 10 kinds over 52 rows, 9 plain-observation rows flagged. Every code claim checked at the line (`GRADED_DIALS` `citizenDialMap.js:349`; explicit `dial:` first, then `DIAL_BY_FACT_TAG`, else the line is not written, `generateCitizensEvents.js:1454-1478`; the anti-drip rule `citizenDialMap.js:4-8`): all true. Builder: kinds approved as drafted; the 4 rows out at a named place (17, 46, 49, 53) take `dial:outabout:up`, the out-at-a-bar direction `evening:nightOut`/`dinedOut` already carry; the 5 at-home or street rows (9, 15, 42, 48, 61) do not load. 56 rows load. List: `output/research-build/2026-12-09-e387-ecl/dials.json`.
- 2026-12-09 (research-build) — Task 10 built on `e387-readers` (`a7b9bc9f7`): Sharon ranks `vibe` and this Cycle's `gameNight` lines; Celeste matches the slate carried for that night (`carry_forward_c{N-1}`); Mason counts diners / nights out by PlaceId with that night's game-week mark; Kai gets an art-scene night's First Friday events and `nightmood:art-scene` citizens; the world summary marks `(game week)`. Kit `carriedEvening`. Live C119 old vs new: trends, lifestyle, food identical, arts adds the C118 Uptown First Friday Art Walk. agy SHIP-WITH-FIXES (`output/antigravity/2026-12-09-review-e387-readers-diff.md`), each finding checked: F1 true — a flat rank let the city-buzz nightlife lines (`generateCitizensEvents.js:2348-2358`, vol ≥7 or ≤2) fill PEOPLE_CAP, so L2 could not hold; folded (`9f2f6fe13`) as best line per citizen, dealt one per kind per round in rank order (live C119: 1 game-night citizen, was 0). F2 folded as whole-word titles on prevEvening lines. Clean claims checked: N-1 is the night (`finalizeCycleState.js` snapshot `cycle: S.cycleId`, loaded next Cycle by `loadPreviousEvening.js`); Mason's kind filter keeps the two non-entry $NIGHTSPOT rows (11, 15) out. Next: merge after p131-cut6 lands.

### Files and lines relied on
`godWorldEngine2.js:585-610,662,668,685-686,692-704,742,758,809,835-860,901,913,2128-2129,2390,2564-2585,2633` · `finalizeCycleState.js:342-343,371-397,399-486,489-510` · `phase01-config/loadPreviousEvening.js:180-260` · `advanceSimulationCalendar.js:48-56,120-145` · `loadEventContentLedger.js:45-67,71-164,168-208,220-324,346-522,434-456` · `generateCitizensEvents.js:50-106,259-270,477-504,522-524,589,728-734,775-782,1279,1314-1453,1532,1546-1600,1672-1683,1836-1937,2095-2266,2690-2762,2949-2954,3446-3448,3588,3689-3699,3788-3799,4095-4240,4490-4600,4636-4660,4786-4792,4872-4890` · `compressLifeHistory.js:1458-1494` · `citizenMemory.js:66-70,236-272` · `applySportsSeason.js:20-170,169-330,333-365,373-401,515-627,664-746` · `sportsWeekRecord.js:1-140,280-300,303-361` · `applyBusinessDynamics.js:203-221,300-302,440-470,660,705-772,788-848,878-900` · `buildNightLife.js:72-75,118-140,146-217,218-300,304-346` · `buildEveningFood.js:48-75,52-130,125-165,175-189,203-245` · `buildEveningFamous.js:403-540` · `buildEveningMedia.js:60-200,169-419,272-453` · `sportsStreaming.js:23-130,210-240,260-322` · `cityEveningSystems.js:150-284,368-375,425-450` · `textureTriggers.js:40-75,100,255-290,383` · `storyHook.js:85-96,510-550` · `applyStorySeeds.js:264-275,419,560-575,706-760,1428-1436` · `mediaFeedbackEngine.js:495-540` · `applyCityDynamics.js:1723-1724` · `deriveDemographicDrift.js:30-36,69,132-166,245-252,284-288` · `worldEventsEngine.js:66-71` · `applyCompressionDigestSummary.js:76,185-200` · `culturalLedger.js:440,560-572` · `generateGameModeMicroEvents.js:102` · `generateGenericCitizenMicroEvent.js:76-79,301` · `buildMediaPacket.js:91-92,296-316,360-376,405` · `utilities/exportCycleArtifacts.js:105-130` · `buildCyclePacket.js:436-466` · `scripts/post-cycle-review.js:20-35` · `scripts/buildDeskPackets.js:400-440` · `scripts/worldViewCheck.js:555-585` · `generateCitizensEvents.js:1375-1415,3230-3245,4743-4772` · `buildCityEvents.js:60-130,351-358,370-400,415-490,570-640` · `getSimHoliday.js:1-50` · `engine94SheetContract.js:415-438,837-860` · `buildWorldSummary.js:470-499` · main `buildLifestyleSlice.js:28-36,50-56,84-90` · cut6 `buildLifestyleSlice.js:36-150` · main `buildTrendsSlice.js:155-180` · cut6 `buildTrendsSlice.js:150-215` · `buildFoodSlice.js:1-60` · `buildArtsSlice.js` (grep) · `buildEveningSlice.js:140-150` · `beatSliceKit.js:300-360` · `contentTabReads.js:1-56` · `draftContentRows.js:30-58,190-198,265-285` · `undockedEclPool.js:120-175` · `preflightInputCheck.js:222-245` · `docs/OAKLAND_SPORTS_FEED.md:100-125,195-230` · `output/research-build/2026-12-09-ecl-game-lines/apply.js` · `output/carry_forward_c110..119.json` · `output/world_summary_c110..119.md` · `output/beats/LifeHistory_Log.jsonl` (C119 rows) · `output/beats/Oakland_Sports_Feed.jsonl` (game rows C94–C119) · live Event_Content_Ledger (read 2026-12-09) · `SIM_DOCTRINE.md` §13, §15.
- 2026-12-17 (research-build) — Task 10 done: e387-readers merged onto main (`2e0709901`) on his yes in the branch walk; conflicts beatSliceKit (carriedEvening beside pipeline.133 HOOD_COUNT_COLUMNS) and buildFoodSlice (FOOD-SLICE-8: engine.375 Factors + the nights). Five suites green; the four builders run on live C120 (Sharon 4, Celeste 6, Mason 49 game-night/game-week mentions; Kai 0 game-night mentions (his First Friday half reads art-scene nights)). The vibe half waits on Task 9 (mood rows not loaded). Read C121.
