---
title: Evening media phase 7 — research
created: 2026-12-08
updated: 2026-12-08
type: research
tags: [research, engine, media, active]
sources:
  - phase01-config/godWorldEngine2.js (runWorldCycleLocked_ and runCyclePhases_, Phase 7 call order)
  - phase04-events/buildCityEvents.js
  - phase07-evening-media/buildNightLife.js
  - phase07-evening-media/buildEveningFood.js
  - phase07-evening-media/buildEveningMedia.js
  - phase07-evening-media/buildEveningFamous.js
  - phase07-evening-media/sportsStreaming.js
  - phase07-evening-media/cityEveningSystems.js
  - phase07-evening-media/applyStorySeeds.js
  - phase07-evening-media/buildContractSeeds.js
  - phase07-evening-media/textureTriggers.js
  - phase07-evening-media/storyHook.js
  - phase07-evening-media/buildMediaPacket.js
  - phase07-evening-media/mediaRoomIntake.js
  - phase02-world-state/getSimHoliday.js
  - phase02-world-state/applySportsSeason.js
  - phase02-world-state/loadEventContentLedger.js (loadUndockedFeed_)
  - phase01-config/advanceSimulationCalendar.js
  - phase05-citizens/generateCitizensEvents.js (previousEveningPool_, game-night pool, undocked compose)
  - phase05-citizens/applyBusinessDynamics.js (bizIsBar_, S.sportsWeekBars)
  - phase06-analysis/economicRippleEngine.js (SPORTS_WEEK)
  - phase09-digest/finalizeCycleState.js (snapshotEveningForCarryForward_)
  - phase10-persistence/saveV3Seeds.js
  - scripts/buildWorldSummary.js (emitEveningTexture)
  - utilities/sportsWeekRecord.js (sportsRung_, sportsBarTerm_)
  - output/research-build/2026-12-05-grok-scene/fix-map.md (desk-side leftovers; not reopened)
---

# Evening media phase 7 — research

**What this addresses:** What Phase 7 puts on the city's night — which events exist, which citizens are in them, which businesses get named, and how A's games, Oaks games, holidays, and UNDOCKED do or do not reach that night and the paper. Read from the code. No live sheet was opened. No wiring card was run; this is a survey of the phase, not a cut of one function. Callers of the phase were read in both runners.

**Verdict:** watch — the night already uses the ledger and last night already reaches citizens. The seams below are real. A plan starts when the builder names which seam. Re-opening `sportsAtmosphereEnabled` so the city invents championship parades is set aside: that flag is forced off on every feed cycle on purpose.

**Ignited plans:** [[../plans/2026-12-09-the-night-tells-the-week]] (engine.387). Desk-side leftovers from the 2026-12-04 scene notes are already indexed in `output/research-build/2026-12-05-grok-scene/fix-map.md` and sit under pipeline.131. This note is the producer those desks read. It does not reopen the desk cards.

## How the night is built

Both `runWorldCycleLocked_` and `runCyclePhases_` call the same Phase 7 sequence (`phase01-config/godWorldEngine2.js` around the Phase 7 block in each). Producers before consumers:

1. `buildCityEvents_` — named city events, then one neighborhood ripple each.
2. `buildNightlife_` — ledger nightlife rows, a volume, a vibe. Writes `S.nightlife` and `S.nightlifeVolume`.
3. `buildEveningSportsAndStreaming_` — sports text from `S.sportsFeedEntries`. Streaming atmosphere is a separate word list written to `S.streamingTrend`.
4. `buildEveningFood_` — ledger restaurants. Reads `S.nightlifeVolume` here, before step 7.
5. `buildEveningFamous_` — cultural-ledger buckets plus ledger athletes. A sighting can name one business in its hood and ripple that business.
6. `flushCulturalFame_`.
7. `buildEveningMedia_` — TV, movie, and streaming title lists on `S.eveningMedia`.
8. `buildCityEveningSystems_` — traffic, safety, crowd map. **Overwrites `S.nightlifeVolume`.** Does not touch `S.nightlife.volume`.
9. `buildMediaPacket_` — the cycle media packet.
10. `applyStorySeeds_` — restates the night into `S.storySeeds`.
11. `buildContractSeeds_` — the deck. `saveV3Seeds_` v4.0 writes contract seeds only. The comment in `applyStorySeeds.js` (the Riley evening block) says `S.storySeeds` no longer reaches `Story_Seed_Deck`.

Phase 6 already ran `textureTriggerEngine_`. Phase 8 runs `storyHookEngine_` inside `v3Integration_`. Phase 5 already wrote citizen lines from **last** cycle's evening snapshot, and same-cycle game-night lines and UNDOCKED content lines. Phase 7 cannot put a citizen inside tonight's event. Tonight is attended next cycle.

## Variety of events

**City events** (`buildCityEvents.js`) are a weighted draw of fixed names. Count is 3, or 4 when the roll is under 0.4. A major or Oakland holiday, First Friday, or a championship sports word (see the gate below) raises the floor, up to 5. Pools that actually add names:

- Season, only when `S.holiday === "none"`: six names each for Spring, Summer, Fall, Winter, pinned to hoods.
- Weather: fog, rain, clear, cozy, perfect-weather. Clear and perfect are also skipped on a holiday.
- Condition templates filled with the hoods that carry the condition (`engine.240`): chaos, high/low sentiment, nightlife, boom, bust, public space. No hood carrying it means no event.
- Holiday names for Thanksgiving, Holiday (Christmas), New Year's Eve, New Year, Valentine, Easter, Mother's Day, Father's Day, Halloween. First Friday and Creation Day have their own lists.
- Sports names (pre-game block party, championship watch party, playoff tailgate) only when `S.sportsAtmosphereEnabled === true`. `applySportsSeason.js` sets that flag **false** on every feed cycle, including a cycle with games, and false when the feed is empty. Those pools do not run on a live cycle.
- Heritage (`engine.67`): "The {FamilyName} Family Block Party" at a tier weight, and "The {FamilyName} Line Founding Celebration" at weight 6 the cycle after `FoundedCycle`. Hood is the founder's current neighborhood. These are the only city events with a citizen's name in the title.

An empty pool writes no events. There is no invented fallback event.

**Nightlife spots** are `Business_Ledger` rows whose sector matches nightlife / bar / lounge / club / hospitality (`buildEveningFoodIndex_`). One to three names, four on New Year's Eve or Halloween. Weight starts at 1. A condition adds weight to a hood, not to a business: First Friday and culture lean arts hoods; the sports **band** leans `S.sportsZones`; chaos, economy, and public space lean the hoods that rank on those signals. The old dance / rain / fog / holiday venue lists are gone (`engine.356`). A failed ledger read names no spot.

**Dinner** is the same index, restaurant / cafe / food / bakery / beverage / market, excluding any name tonight's nightlife already took. Two or three names, three on a major or Oakland holiday or First Friday, four on sports band `top`. Fast food is a separate draw.

**Famous** is two to four people from cultural-ledger role buckets plus ledger rows: MLB origin, tier 1–2, clock GAME, status active (an A's player), and MLB origin retired or a role that says legend (an A's legend), plus anyone at cultural fame 25. No hardcoded famous names.

**TV and movies** are fixed title lists. A holiday key in `holidayMedia`, First Friday, Creation Day, culture, community, weather, chaos, sentiment, economy, and season each push a title. A's / Oaks / football titles are pushed **after** those, and only when `teamsUsed` on a feed row matches. One feed name becomes a "… Interview" / "In Focus" title. `sportsBroadcast` is the fixed string "Oakland Sports Tonight", plus a championship or playoff suffix from the season **word**.

**Texture** (`textureTriggers.js`) is another prose layer: weather, holiday, First Friday, Creation Day, and sports phase words, capped at 45. It writes `Texture_Trigger_Log`. It does not name a business or a citizen.

**Game night** is not a Phase 7 event. It is a Phase 5 life-line pool (`generateCitizensEvents.js`, the block that starts from `S.sportsWeek[f].g > 0`).

## Citizens in the events

Nobody is written onto tonight's city event, nightlife row, or dinner row. Attendance is next cycle, from `snapshotEveningForCarryForward_` (`finalizeCycleState.js`) loaded as `S.previousEvening`.

Who gets a line (`previousEveningPool_`):

- A resident of the place's hood, or an out-and-about citizen (out-about multiplier at least 1.15) who crosses town.
- Dinner, fast food, and night spots: "had dinner at {name}", "spent last night at {name}". The place's hood and `BIZ_ID` ride as tags.
- A famous sighting: "saw {name} at {venue}" for a resident of that hood. The sighted person does not spot themselves.
- TV and movies: anyone, "stayed in and watched {title}", weight 0.6. Sports broadcast: "had {sportsBroadcast} on", same weight.
- City events: home hood "joined the crowd at {name}" at weight 2.6, which outranks a restaurant (2.0). Travelers head over. Everyone else "heard about" it. The event name is the template, not a business.

Caps on what crosses the cycle: **3** city events, **3** restaurants, **1** fast-food name, **3** night spots, **3** TV titles, **2** movies, **3** sightings. A top sports band can pick 4 restaurants. City events can be 4 or 5. The extra names are on the packet and the world summary and never become a life line. TV carry is the **first** three titles. Team shows and the player interview are appended last, so a week that already pushed holiday, weather, and season titles drops the game off the line citizens can draw.

The snapshot stores `S.nightlifeVolume` (the value city systems wrote) and `nightlife.vibe` (the value nightlife wrote). World summary prints `nightlife.volume` and `eveningMedia.streaming` (`buildWorldSummary.js` `emitEveningTexture`). The media packet prints `S.nightlifeVolume` and `S.streamingTrend`. Three readers, two volumes, two streaming strings.

Vibe sentences only match `lively`, `electric`, `celebratory`, `cozy`, and `pub-crawl`. Nightlife sets `celebratory`, `festive-spooky`, `art-scene`, `community-pride`, `sports-fever`, `game-night`, `lively`, `active`, `quiet`, `weather-muted`, `tense`, `cozy`. `electric` and `pub-crawl` are never set. A sports-fever night and an art-scene night get no vibe sentence. The comment under `buildNightlife_` still lists Pride, Cinco de Mayo, St Patrick's, and Día de Muertos vibes the function does not assign.

**Contract seeds** attach citizens to tonight's ripples, not to the event as attendees. `contractSeedPickCitizens_` takes exact `targetScope: 'citizen'` ids first, then fills from people who already have a LifeHistory line in that hood. The city-event ripple is `targetScope: 'neighborhood'` with an empty `targetIds` (`buildCityEvents.js` recordRipple_). The hint for a city-event cause is a regex over festival / market / night / concert / gallery / music / walk / fair / parade. The attached person speaks their own line. They are not marked as having been at the block party.

**Game night, same cycle:** one feed row, the first whose team is in `S.sportsWeek` with games played. Both clubs can play; the sentence is the first match. The lines are sport-neutral ("watched the finish from a packed bar") and name neither club nor bar. A neutral bucket is unsigned and is not written.

**UNDOCKED, same cycle:** Phase 5, not Phase 7. Approved `Undocked_Feed` rows for this `TargetCycle` set `undocked` / `undockedpilot` on the content-ledger draw. A line that asks for `$PILOT` resolves a pilot who aired. The leader slot uses `S.undockedBoard`. That path is alive. Phase 7 never reads it.

## Which businesses get named

Three namers, and they do not share a list.

| Namer | What it names | What it ignores |
|---|---|---|
| Nightlife and dinner | A weighted draw of sector-matched ledger rows. Weight is by hood. | `S.sportsWeekBars`. A bar the game week moved is named only if the hood lean and the roll happen to pick it. |
| Famous sighting | One random `Business_Ledger` row in the sighting's hood. Any sector. | The bars, the restaurants, and the night's own spots. |
| Contract-seed backdrop | Exact ripple business ids first, then a random fill of any business in the hood. | Sector. A city-event ripple has no business id, so its backdrop is the fill. |

The economy already knows the bars. `bizIsBar_` is food-class or a sector that says hospitality or food. On a week with games, `sportsBarTerm_` adds the franchise's signed result at the venue hood, and at nightlife hoods for the away share. Those ids are stored as `S.sportsWeekBars` and copied onto the `SPORTS_WEEK` ripple as `bizIds` (`economicRippleEngine.js`). That ripple is an economic seed: the business desk can be told "N bar(s) and restaurant(s) at {venue}". The night's named spots are a second draw. The citizen line next cycle names the second draw. The game-night line this cycle names "a packed bar".

Food's sports lean, when `S.sportsZones` is empty, falls back to Jack London (`buildEveningFood.js`). Nightlife's comment says no zone means no lean, and the code does that. A dark zone list pulls dinner toward Jack London and leaves the bars alone.

Closures and chaos already name a business on the business desk (a closure ripple, `hoodSpots` with a shed or a fire). Those names are not given a reserved slot on the night list either. A regular can hear the spot-card line from `hoodSpots` in Phase 5. That is a different sentence from "spent last night at".

**Opportunity, if the builder wants the night to be the week the sim already had:** when drawing spots and dinner, add weight — or one reserved slot — for ids in `S.sportsWeekBars` and for `hoodSpots` rows whose `lift` is set. When a sighting lands in a hood that has those ids, pick the venue from them before any ledger row. The paper, the economic seed, and next cycle's "spent last night at" then name the same house. This does not invent a business. It uses ids the week already moved.

## A's games and Oaks games

The feed is the sports text. `buildEveningSportsAndStreaming_` sets `S.eveningSports` from each row's StoryAngle, or from teams, event type, and notes. If the feed did not say it, that string does not contain it. Several entries in one cycle are joined with ` | `.

What the night adds around that text:

- Volume and spot count follow `S.sportsCity.band` (top / high / elevated), not the phase word. That part responds to a real week.
- Nightlife **vibe** still switches on the phase word: `championship` → `sports-fever`, `playoffs` → `game-night`. `sportsRung_` is what famous-sighting counts use; vibe does not call it.
- City-event sports pools and the "Championship Edition" suffix on Oakland Sports Tonight use words that the atmosphere flag turns off, or the raw season word. The invented parades stay off. The suffix can still say Playoff Special when `S.sportsSeason` is `playoffs`, because `buildEveningMedia_` reads `S.sportsSeason` with no atmosphere check.
- Texture triggers also read the raw season word and will write "Championship fever gripping the waterfront" and "Playoff energy at sports bars" onto `Texture_Trigger_Log` when the feed's deepest phase is that word. The atmosphere gate was not applied there.
- Basketball titles still include "NBA Oakland Spotlight" and "Expansion Draft Special". The feed detector was updated so the club is Oaks and NBA is a retired label (`buildEveningMedia.js`, the `hasBasketball` comment). The title list was not.
- A's titles are nine fixed strings, one drawn. "The Paulson Era: A's Rebuild" is one of them. None of the nine is the feed's StoryAngle.
- A player named in `namesUsed` does get a title built from that name. That is the one sports title that is a person from the feed.
- Two clubs in one week: the life-line pool keeps the first game row. The other club is in `S.eveningSports` and in its own `SPORTS_WEEK` ripple, and is absent from the sentence the town says that night.

Flavor that stays inside the existing gate: the sentence names the club the row already names, and the bar `S.sportsWeekBars` already lists, and a second club that played gets its own lines. New parade names are a different decision, and the flag exists so they do not come back by accident.

## Holidays

`getSimHoliday.js` is the calendar. Phase 7 does not read that table. It has its own `if (holiday === "…")` lists.

| Calendar name | City-event names | Nightlife volume | TV list | Texture |
|---|---|---|---|---|
| NewYear, NewYearsEve, Valentine, Easter, MothersDay, FathersDay, Halloween, Thanksgiving, Holiday | yes | some of them | yes, where `holidayMedia` has the key | some of them |
| CreationDay | yes, via `isCreationDay` (`advanceSimulationCalendar.js` sets that when the holiday is CreationDay) | +1 | yes | yes |
| OpenCourtWeek | no | no | no | only the generic Oakland-priority line |
| SecondDawn | no | no | no | one line, plus the Oakland-priority line |
| SpringEquinox, SummerSolstice, FallEquinox, BackToSchool | no | no | no | no dedicated line |

A holiday that is not `"none"` also **skips the season pool**. Open Court Week, Second Dawn, an equinox, the solstice, and Back to School therefore have fewer named events than an ordinary week, and the event titles do not say which day it is. Weather, sentiment, and heritage still add. The media packet does print "OAKLAND CELEBRATION" when priority is `oakland`, and "MAJOR HOLIDAY" when priority is `major`. The packet knows the day. The event list often does not.

First Friday is `cycleOfYear % 4 === 2`. It stacks on whatever holiday shares the week (the calendar comment says position 6 shares a First Friday). It leans arts hoods, adds spots, and adds its own event names.

New named events for the six quiet holidays would be new prose. That waits on the builder's words. Until then, the season pool can keep running on a holiday that has no list of its own, so those weeks are not thinner than a normal week, and the packet line that already names the day is the label.

## UNDOCKED

`loadUndockedFeed_` (Phase 2) fills `S.undockedFeedEntries`, `S.undockedPilots`, `S.undockedPilotNight`, and `S.undockedBoard` from `Undocked_Feed` rows whose `TargetCycle` is this cycle. Phase 5 citizen text and the casino house line read those fields.

Phase 7 does not. A search of `phase07-evening-media/` finds one undocked string: `describeUsageContext_` in `mediaRoomIntake.js`, which turns a usage-log stem into "an UNDOCKED show segment" when a published piece is later ingested. That is the paper coming back in. It is not the show going out on the evening slate.

The evening TV list can say "The Beacon" or "Crisis Desk" on a night the feed aired a pilot. Next cycle's "stayed in and watched" can draw those titles and never the episode. The same citizen may also have drawn a content-ledger undocked line the week it aired. The two are not connected.

**Integration that uses the feed and does not invent a venue:** when `S.undockedFeedEntries` for this cycle is non-empty, one TV slot is that episode — holder and episode id already on the row — and that slot is kept inside the three titles the snapshot carries. The show is a broadcast. It is not a business. Weighting a bar because the show aired would be a new ruling, the same shape as an away-game watch party, and it is not proposed here.

The pilot's own board row and the windowed log are pipeline.125 / pipeline.129, already in flight. This note does not move them.

## How the media covers it

What a desk can actually be handed:

- **World summary** `emitEveningTexture`: famous names, restaurants with hoods, fast food, nightlife spots, the nightlife object's volume and vibe, city-event names, the full TV list, the full movie list, the sports-broadcast string, `eveningMedia.streaming`, the food-trend sentence.
- **Media packet** section 11: `S.streamingTrend` (the other streaming string), `S.eveningSports` (the feed), famous **names** without venues, restaurant names, the food trend, city-event names, nightlife spot names, the **overwritten** volume plus vibe, traffic. It does not print the TV list or the movie list. Section 14 prints each sighting with venue and hood. Editor notes mention a major holiday, an Oakland day, First Friday, Creation Day, and the championship / playoffs words.
- **Story seed deck:** contract seeds. A city event arrives as a community seed whose text is the template name and whose citizens are a hood draw. A sighting arrives as a lifestyle seed aimed at the random venue. A `SPORTS_WEEK` ripple arrives as an economic seed aimed at the bars the week moved. The "[CITY EVENT]", "Out late at", and "Dinner crowd at" lines in `applyStorySeeds_` do not reach the deck.
- **Story hooks** (Phase 8) still emit holiday and sports-moment hooks from the feed's trigger list (`storyHook.js` `TRIGGER_HOOKS`). Those are moments the feed recorded (walk-off, buzzer-beater, signing, cold streak). They are the sports flavor that is already a fact. They are not wired to the business the night named.
- **Citizen quotes the desks mine** are next cycle's previous-evening lines, plus this cycle's game-night lines and undocked content lines. The game and the named bar are different sentences in different cycles.

So the paper can name a restaurant the roll picked, a block party that is not a business, a feed angle, and a citizen who lives nearby. It cannot, from this phase, say that the bar the game filled is the bar people went to, or that the show that aired is what they watched.

## Code

Defects, each with the wrong output:

1. Two volumes. `buildNightLife.js` sets `S.nightlife.volume` and `S.nightlifeVolume`. `cityEveningSystems.js` then assigns `S.nightlifeVolume` again, from city-event count plus its own modifiers. Food already read the first number. The packet and the citizen threshold read the second. The world summary reads the first. A loud night on the object can be a quiet night on the life line, and the reverse.
2. Two streams. `buildEveningMedia_` writes `S.eveningMedia.streaming`. `sportsStreaming.js` writes `S.streamingTrend` from its own lists. The world summary quotes the first. The packet and "everyone's watching" quote the second.
3. Vibe words the citizen pool checks are not the vibe words the night sets. Sports-fever, art-scene, game-night, and festive-spooky produce no sentence. The file comment lists vibes the function never sets.
4. Sports atmosphere is off, and three sites still speak the phase word: nightlife vibe, the sports-broadcast suffix, and texture triggers. City-event sports pools honor the flag. The log and the vibe do not.
5. Dinner falls back to Jack London when `S.sportsZones` is empty. Nightlife does not. Same week, two leans.
6. The famous venue is any business in the hood. A sighting can land on a business that is not a place a person is seen at night, and that business gets the lifestyle ripple.
7. The snapshot keeps the first three TV titles. The titles built from the feed are pushed last. The media packet never prints TV or movies, so a reader of the packet cannot see the title the world summary shows.
8. `buildCityEvents.js` still comments a `Math.random` fallback in the header. The body throws if `ctx.rng` and `ctx.config.rngSeed` are both missing. The header is stale. The throw is the right behavior.

Not a defect: the duplicated Phase 7 call list in `runWorldCycleLocked_` and `runCyclePhases_`. Both lists match on a read of the two blocks. A later edit has to touch both or live and replay diverge.

## Seams worth a plan, when the builder picks one

- **Same house.** Nightlife, dinner, and a sighting in a game hood prefer ids already on `S.sportsWeekBars` and `hoodSpots` with `lift`. No new businesses.
- **One volume, one stream.** City systems stops writing a second `S.nightlifeVolume`, or the spot count is chosen from the number citizens will read. One streaming string feeds the packet, the world summary, and the life line.
- **The game sentence names the week.** The Phase 5 pool keeps a line per franchise that played, uses the club already on the feed row, and uses a `sportsWeekBars` name when that hood has one. The atmosphere flag stays off.
- **A holiday with no list is not a thinner week.** The season pool still runs. New event titles for Open Court Week, Second Dawn, the equinoxes, the solstice, and Back to School wait on words.
- **The show is on the slate.** One carried TV slot is the aired `Undocked_Feed` episode. No watch-bar unless that is asked for separately.
- **Vibe lines match set vibes.** Unmatched vibes get a sentence or stop being set. The comment block drops the vibes the code does not set.
- **The packet shows the slate.** Section 11 prints the TV and movie lists. The three-title carry reserves a feed title or an undocked title when one was drawn.

## Not applicable

- Turning `sportsAtmosphereEnabled` back on so championship and playoff city-event pools run. `applySportsSeason.js` sets it false on purpose so a feed row does not license invented atmosphere.
- New holiday event titles written in this note. The calendar names are facts. The event words are the builder's.
- A bar that screens UNDOCKED. The feed has no venue.
- Re-filing the 2026-12-04 desk-scene cards. pipeline.131 owns that map.
- Phase 5 undocked pilot lines and the board. Those already read the feed.

## Changelog

- 2026-12-08 (grok) — Created. Code read only. No sheet, no deploy, no engine edit.
- 2026-12-09 (research-build) — Read whole and checked at the line: two volumes (buildNightLife.js:298, cityEveningSystems.js:261); two streaming strings (S.eveningMedia.streaming vs sportsStreaming.js:311 S.streamingTrend); vibes set (buildNightLife.js:223-249) vs vibes read (generateCitizensEvents.js:2183-2186: lively / electric / celebratory / cozy / pub-crawl); texture triggers read S.sportsSeason (textureTriggers.js:60, :272-279) — the feed's deepest phase (applySportsSeason.js:102) — with no sportsAtmosphereEnabled check; dinner's Jack London fallback (buildEveningFood.js:73); the sighting venue any sector (buildEveningFamous.js:436-450); TV carry 3 / movies 2 (finalizeCycleState.js:452-453); phase07 reads UNDOCKED nowhere but mediaRoomIntake.js. Defect 8 (stale Math.random header) not seen: buildCityEvents.js:11 already says the fallback was removed. Builder's rulings: all four seams — **Same house, Game line names it, UNDOCKED on TV, Quiet holidays** — and: "this is the area to be able to really have fun and connect the world like TV. movies, going out have on a world". The texture-trigger leak, the two volumes and the two streams are fixes under existing rulings. → engine.387. New holiday event names and new vibe sentences still wait on his words.

## Ideas put to the builder (research-build, 2026-12-09) — not ruled

Drawn from each day's meaning on file (getSimHoliday.js; HOLIDAY_MEANING in beatSliceKit.js; sim-holiday-calendar plan 2026-10-07) and map hoods only. Format matches buildCityEvents.js pools (`{ name, neighborhood }`).

- **Open Court Week** (the week the court system opened; low-key, citywide; a First Friday week): Downtown Courthouse Open House (Downtown) · Temescal Neighbors' Mediation Night (Temescal) · Fruitvale Know-Your-Rights Evening (Fruitvale) · Lake Merritt Jurors' Picnic (Lake Merritt)
- **Second Dawn** (the week the city found its voice; the Tribune began carrying citizens' own words): Uptown Open Mic — The City Speaks (Uptown) · West Oakland Porch Stories Night (West Oakland) · Lake Merritt Letters Read Aloud (Lake Merritt) · Chinatown Storytelling Circle (Chinatown)
- **Spring Equinox:** Rockridge Spring Planting Day (Rockridge) · Fruitvale Seed Swap (Fruitvale) · Lake Merritt Equal-Night Walk (Lake Merritt)
- **Summer Solstice** (Lake Merritt on the calendar): Lake Merritt Longest-Day Picnic · Lake Merritt Sunset Paddle (both Lake Merritt) · Jack London Solstice Night Market (Jack London)
- **Fall Equinox:** Temescal Harvest Table (Temescal) · Laurel Lantern Walk (Laurel) · Piedmont Ave Autumn Street Fair (Piedmont Ave)
- **Back to School:** Fruitvale Back-to-School Block Party (Fruitvale) · East Oakland Backpack Giveaway (East Oakland) · KONO School Supply Drive (KONO)

Mood sentences for the vibes the night sets with no line (citizen's next-cycle line, generateCitizensEvents.js:2182-2189 shape):
- sports-fever — "the whole block was talking about the game last night"
- game-night — "caught the end of the game with a room full of strangers last night" (a named club and bar replace this when engine.387's game line knows them)
- art-scene — "wandered into a gallery opening last night and stayed longer than planned"
- festive-spooky — "saw kids in costume on every corner last night"
- community-pride — "felt proud of the neighborhood last night"
- active — "the streets were full last night, everyone out doing something"
- weather-muted — "the weather kept most people in last night"
- quiet / tense — none new: the quiet-night volume line and the tense-safety lines already cover them.

## The nightlife beat must read what engine.387 adds (builder 2026-12-09: "naturally we will have to look at the nightlife media beat and make sure its getting anything we added")

Sharon Okafor's lifestyle record (`scripts/buildLifestyleSlice.js`, as on branch p131-cut6) reads: the world summary's Evening Texture and What Moved rows, the Cycle's Oaks / A's game results and the UNDOCKED night tally, the carry-forward evening snapshot, and citizens' `source:prevEvening` lines ranked by `EVENING_RANK` (:39) under a 30-person cap (:40). Checked 2026-12-09 against each engine.387 output:

| engine.387 output | Reaches her today? | Gap |
|---|---|---|
| "spent last night at {spot}" on the bar the game filled (same house) | yes — `evening:nightlife` / `nightOut` lines, ranked first | nothing marks the spot as one the game week moved (`S.sportsWeekBars` goes to the business desk's SPORTS_WEEK seed only) |
| Game-night line naming the club and bar | facts only — the summary's game-night-texture row | the citizens' game-night lines are tagged `source:sports\|gameNight` (generateCitizensEvents.js:2716), not `source:prevEvening`, so her people list never carries them |
| UNDOCKED episode as a TV slot | yes — "stayed in and watched {title}" is `evening:watched`, ranked | none, once the title is in the three carried |
| Quiet-holiday city events | yes — summary city events + `cityEvent` / `cityEventAttend` lines | none |
| New mood lines | **no in practice** — tagged `evening:vibe` (generateCitizensEvents.js:2184-2188); `vibe` is not in `EVENING_RANK`, so the lines sort last and fall past the 30-person cap on a busy night | add `vibe` to the rank |

Also on the night's other readers: Mason Ortega (dinner rooms), Kai Marston (art-scene events), Celeste Tran (what the city watched) — the plan at pickup checks each the same way.

## agy's mood lines, checked — and the ECL as their home (builder 2026-12-09: research-build's drafts "safe"; "consider the ECL to have as much variety as possible")

`output/antigravity/2026-12-09-moodline-ideas.md`: 65 lines over the 13 moods the night sets, four voices each (regular, stayed home, dragged out, put out), each with a first pick.

**Claims checked at the line (2026-12-09):** every placeholder is on the snapshot — crowdHotspots, nightSpots (name / neighborhood / bizId), restaurants, cityEvents, tv, movies, sportsBroadcast, eveningSports, streamingTrend, foodTrend, famousSeen (finalizeCycleState.js:407-456; live C119 PREV_EVENING_JSON keys) — confirmed. The snapshot carries no weather field — confirmed. Mood conditions (buildNightLife.js:223-249) — confirmed. `quiet` set at volume ≤ 3 while the quiet line fires at ≤ 2 (generateCitizensEvents.js:2176) — confirmed. `tense` double-voices `eveningSafety` (both set at chaos ≥ 3, cityEveningSystems.js:267) — confirmed. Live proof of grok's two-volume defect: the C119 snapshot reads `nightlifeVibe: quiet` with `nightlifeVolume: 10`.

**Lines that break a rule as written (fix or drop before any load):**
- `{eveningSports}` is the raw feed text joined with ` | ` — unusable inside a sentence (sports-fever 3, game-night 2).
- "third-quarter call", "free throw" — basketball words on a night that may be the A's (sports-fever 1, game-night 1): aim with the ECL's `oaksplayed` / `asplayed`.
- "saw half of {homeHood} wearing team colors" (game-night 5) — the invented citywide sports mood the atmosphere gate exists to stop.
- "went for free sparkling water at a {homeHood} gallery" (art-scene 1) — puts a gallery in any citizen's hood; use the event's hood or a `hood=` condition.
- "sirens rolled past the avenue for the second time" (tense 1) — invents an incident; agy itself recommends `tense` stay silent beside the safety lines.
- Any line that puts the citizen inside `{spot}` / `{restaurant}` / `{event}` must follow the rule the engine already uses for "spent last night at" (a resident of the place's hood, or an out-and-about citizen — previousEveningPool_) and carry the place's BIZ_ID tag, so the visit is the business's too and reporters' cards can name the room.

**The ECL today (live sheet, 2026-12-09):** 1,290 rows, 1,173 active lines, 38 fragments. Evening (`source:prevEvening`): **6 lines**, five pinned to Jack London or Downtown. Two of the six state a game with no condition: "left the playoff watch party with hoarse vocals and sticky shoes" and "…the crowd hums with post-game energy" — a Jack London resident can draw them in a week with no game (the same leak as the texture triggers; the `clubplayed` condition exists and is not on the rows).

**What the ECL gives that code lines cannot:** a row per line with Weight and Conditions, retuned on the sheet with no deploy; the 40-draws-a-Cycle row cap that spreads mass to the long tail; conditions on who the citizen is — `fandom` (the yeller vs the annoyed diner), `oaksplayed` / `asplayed`, `hood`, `band` / `children` (the porch candy line), `retired`, `lifestate`, `wealth`, `warmth`.

**What engine.387 must add for mood lines to live there:** (1) night conditions on the DSL — the mood, the volume, the safety word of the previous evening; (2) slots filled from the previous-evening snapshot — the night spot, the restaurant, the city event, the show, the busiest hood — offered only when the snapshot has one and the citizen could have been there; (3) the `outabout` dial as a condition, so the stayed-home voice goes to people who stay home. Then the lines are sheet rows: agy's passing lines first (about 55), each aimed by condition, and more added without code.

**Builder 2026-12-09 on the two unconditioned game lines: "switch them both off for now and add to the plan to fire on conditions".** Done on the live Event_Content_Ledger: rows 335 (`evening.jackLondon`, "left the playoff watch party…") and 1166 (`evening.nightlife`, "…post-game energy") Active yes → no, read back (`output/research-build/2026-12-09-ecl-game-lines/apply.js`). engine.387 turns them back on behind conditions: the post-game line on `clubplayed`; the playoff line needs a condition the DSL does not have yet (the club's season phase is playoffs — `asseason` only says "not off-season") — add it with the night conditions.

## grok's adversarial check (2026-12-09), each claim opened — what engine.387's plan takes

`docs/research/2026-12-09-grok-adversarial-economy-evening.md` §4-5. Defect 8 not real — agreed both ways. Holds at the line, added to the job's scope:

- **Invented sports prose still ungated in three more places** (the ruling in `applySportsSeason.js:40-46, :90-96, :129-130`: invented prose stays behind `sportsAtmosphereEnabled`; a number rising on a recorded game is the city answering a fact): the texture triggers run to `textureTriggers.js:284` (playoff buzz, pennant race — the earlier citation stopped at :279); `storyHook.js:93, :521-549` pushes "Championship stakes. Fan fever, watch parties" and "Pennant race heating up" off the phase word; `buildEveningMedia.js:395-398` titles the broadcast "Championship Edition" / "Playoff Special" off the phase word, and citizens repeat that title next Cycle. Texture rows are not only a log — a worker wake can be handed the Reason and the world view reads the tab.
- **sports-fever / game-night moods** are set off the phase word alone (`buildNightLife.js:234-237`). Under the builder's 12-09 word on the two library lines ("fire on conditions"): a citizen line for those moods is offered only in a week the club played (`oaksplayed` / `asplayed`, and the playoff condition the DSL still lacks) — never off the phase word.
- **The media packet hides the slate:** `buildMediaPacket.js:300-316` prints streaming, sports, sightings, restaurants, events, nightlife — no TV or movie title (0 reads of either in the file). UNDOCKED on the TV list must also reach whatever reads the night; check the packet's readers at pickup.
- **Quiet holidays, the code half:** `buildCityEvents.js:464` adds the season pool only when `holiday === "none"`, and `:478` blocks the clear-weather pool on the same test — a holiday with no list of its own adds nothing and blocks both. Opening them needs no new titles.
- **Same house, two more:** dinner falls back to Jack London when no game zone is set (`buildEveningFood.js:73`); a sighting's venue is any Business_Ledger row in the hood, any sector (`buildEveningFamous.js:443-448`).

**Builder 2026-12-09 on the sports sites above (verbatim):** "on sports the oakland sports feed is where "playoffs", "championship" , "off-season" are maintained, the events should fire based on what Oakland Sports Feed tells you the games are doing". research-build's reading, to be re-read against these words at plan time: the three sites and the two moods are not defects for firing on a feed season word — the feed is the authority; what the job fixes is an event firing when the feed does not say so (one citywide word for two clubs on separate calendars, a week the club did not play, a feed-silent week). This supersedes "gate them behind `sportsAtmosphereEnabled`" in the list above and the code comment at `applySportsSeason.js:129`.

- 2026-12-09 (research-build, S823) — **Builder rulings, verbatim:** "Agys mood lines (55) are approved , no need to present the holiday events names, agy probably good at that , as you presented to me already  were good , GodWorld centric not real world Oakland , and you will be working this plans over night". Read: the ~55 of agy's 65 mood lines that passed research-build's rule check (`output/antigravity/2026-12-09-moodline-ideas.md`; the six that break a rule stay out) go into the Event_Content_Ledger as written; the quiet-holiday event names are not brought back for a pick — agy drafts them, GodWorld-centric (this sim's sheets and canon, nothing from real-world Oakland), research-build checks each against the rules before it lands. engine.387 is worked overnight after engine.386.

## Quiet-holiday event names — checked, ready for the pools (2026-12-09)

`output/antigravity/2026-12-09-quiet-holiday-events.md`: 48 events, 8 per day, for OpenCourtWeek, SecondDawn, SpringEquinox, SummerSolstice, FallEquinox, BackToSchool. Checked by script and by eye: all 48 neighborhoods are on Neighborhood_Map (22 of 22 hoods host at least two); 0 repeat a title in `phase04-events/buildCityEvents.js` or research-build's 20; every title 3–7 words and opens with its hood; no business, person, organization, team or real-world venue in a title; none mimic civic paperwork. Geography words checked against `docs/canon/INSTITUTIONS.md` hood entries (the sim's own description of each hood): Brooklyn and Baylight "Waterfront" and Glenview "Hillside" are on record (`:366`, `:388`); four are not and are trimmed — **Dimond Voice Quilt** (was "Dimond Valley…"), **Dimond Pie Contest** (was "Dimond Orchard…"), **Rockridge Herb Swap** (was "Rockridge Terraced…"), **Laurel Rain-Barrel Painting** (was "Laurel Valley…"). With research-build's 20 (the builder 12-09: "as you presented to me already were good") the six pools hold 68 names; the plan loads them as `{ name, neighborhood }`. Correction to this note's paths: `buildCityEvents.js` is in `phase04-events/`, not `phase07-evening-media/`.
