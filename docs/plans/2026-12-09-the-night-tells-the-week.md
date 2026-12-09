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
- sports prose only when the feed says that club played.

Next Cycle, citizens speak that night through Event_Content_Ledger mood rows that are aimed by the night's own conditions and slots. Every reporter who reads the night gets each new output.

**Rows:** engine.387 · **Owner:** research-build

## What the code does today (read 2026-12-09, main, at file:line)

**How the night is built.** Both runners call the same Phase 7 list: `godWorldEngine2.js:838-860` (live) and `:2564-2585` (replay).
- The order is CityEvents, Nightlife, Sports(+streaming), Food, Famous, FameFlush, EveningMedia, CitySystems, MediaPacket, SeasonalSeeds, ChaosWeights, StorySeeds, ContractSeeds.
- Texture triggers run earlier, in Phase 6 (`:809`).
- The snapshot is taken in Phase 9 (`:913` / `:2633`) and loaded back the next Cycle in Phase 1 (`:662`, `loadPreviousEvening.js:245-260`, cycle-stamped through `carryForwardCycleId_` `:239-242`).
- BusinessDynamics (`:742`) runs before CitizenEvents (`:758`). So `S.sportsWeekBars` and `S.hoodSpots` exist when citizen lines are drawn.

**The carry-forward snapshot** (`finalizeCycleState.js:399-486`):
- It carries crowdHotspots, `S.nightlifeVolume` (:408), `nightlife.vibe` (:409; default `'normal'`), eveningSafety, eveningTraffic, foodTrend, `S.streamingTrend` (:413), eveningSports, famousNames.
- It carries cityEvents: the first 3, with up to 3 tags each (:431-442).
- It carries restaurants 3 / fastFood 1 / nightSpots 3 as `{name, neighborhood, bizId}` (:449-451, via `eveningCarryPlaces_` :371-386).
- It carries tv (first 3, :452), movies (first 2, :453), sportsBroadcast (:454), famousSeen (:455-466) and topCrowds (:468-479).
- It carries **no club fact and no weather**.
- The live C119 blob is 3,332 chars (`output/carry_forward_c119.json`), under the 9 KB prop cap; the sheet ring takes larger (`loadPreviousEvening.js:184-191`).

**Who gets a last-night line** (`generateCitizensEvents.js:2095-2266`, called at :3695 with `dialBands.mult.outabout` and `citizenHood`):
- The place rule `eOutAt` (:2120-2129) applies when the place's hood equals `homeHood || neighborhood` (:2113, where homeHood is the parent-folded `citizenHood` :3448). The weight is 2.0 for a resident. A traveler gets 1.2 × oa, and a traveler is `mult.outabout >= 1.15` (:2112).
- `mult` runs 0.5–1.5 off the 0–100 dial (`citizenMemory.js:69`, `:251-272`), so 1.15 is a current dial of about 62.
- City events use a different hood test, `cv.neighborhood === neighborhood` (unfolded, :2249).
- Places are tagged `biz:<id>` (:2117). **PlaceId is filled only from `place:` tags** (`lifeLogEdgeCells_` :259-270). The C119 dump shows PlaceId blank on "spent last night at Green & Gold Tavern" (`output/beats/LifeHistory_Log.jsonl`).

**Vibe lines** (:2182-2189) test `lively|electric|celebratory` and `cozy|pub-crawl`.
- `buildNightLife.js:223-250` sets: steady (the default), celebratory, festive-spooky, art-scene, community-pride, sports-fever, game-night, lively, active, quiet, weather-muted, tense, cozy.
- `electric` and `pub-crawl` are never set.
- The reference comment (:333-343) lists vibes the function does not set.

**Two volumes, two streams:**
- `buildNightLife.js:298` sets `S.nightlifeVolume`.
- Food reads it (`buildEveningFood.js:52`), and so does streaming (`sportsStreaming.js:79`).
- `cityEveningSystems.js:214-261` then overwrites it. That number also drives its own crowd map (:372-373) and is kept as `volumeScore` (:448).
- The snapshot and the packet (`buildMediaPacket.js:314`) read the overwrite.
- The world summary reads `nightlife.volume` (`buildWorldSummary.js:489`).
- Live, C110–C119: the carried value was 9–10 every Cycle, while the nightlife object's volume ran 2–9 (`output/carry_forward_c110..119.json` vs `output/world_summary_c110..119.md`). The C119 snapshot reads vibe `quiet` at volume 10.
- Streams: `sportsStreaming.js:303-311` writes `S.streamingTrend`, which feeds the snapshot, the packet and Riley_Digest column T (`godWorldEngine2.js:2128-2129`). `buildEveningMedia.js:171-408` picks its own `streaming` (with rng), which feeds the world summary (`buildWorldSummary.js:494`), `applyStorySeeds.js:1432` and `mediaFeedbackEngine.js:501`.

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
  - an enum value is checked against `spec.values[valRaw]` **before** any split, so `adult|senior` is rejected today. Only `str` fields take `|` alternatives, and the evaluator does split them (`generateCitizensEvents.js:1571-1576`).
- Evaluation: a missing value fails the term (:1552-1580). A dial term is a share running from 10 under the number to 10 over it (:1585-1600).
- Slots:
  - Tokens are `\$([A-Z_]+)` (:1546-1550).
  - Entity slots are resolved code-side (`CONTENT_ENTITY_SLOTS` :1532). Cycle-level availability is `eclEntityAvail_` (:730-734).
  - Per-citizen availability is checked inline for PROGRAM/CONGREGATION/CONTACT (:4222-4224).
  - The compose site resolves values (:4494-4546). `composeContentLine_` replaces whole tokens only (:1677) and drops the line if any `$` is left (:1681).
  - Program and congregation lines get `place:` tags at :4561-4562.
- **The 40 cap:**
  - A row stops entering pools once it has drawn 40 times this Cycle (:4208).
  - The key is `poolKey#text.slice(0,40)` (:522-524), so rows with the same 40-character head share a cap.
- **Mass:** each eligible PoolKey gets an equal bucket of the ledger's mass for that citizen (`balanceContentLedgerPoolWeights_` :50-105).
- **Dial effect** (`gradedTagFor_` :1418-1453):
  - An explicit `dial:<dial>:<up|down>[:S|M|L]` tag wins.
  - Otherwise the fact-tag table decides (:1324-1353). `evening:vibe` maps to warmth up (:1333), and the nightOut/dinedOut tags map to outabout up (:1339).
  - Otherwise a signed fact plus the source's dial decides. If there is no sign, the line is not written (:1314-1323).
  - `source:prevEvening` routes to kind PrevEvening (:1279).

**The sports feed's path to `S`** (`applySportsSeason.js`):
- `readOaklandFeedEntries_` (:169-330) keeps this Cycle's rows with seasonType, eventType, teamsUsed, namesUsed, storyAngle, streak, weekRecord and weekGames.
- `S.sportsSeasonByTeam` holds each club's canonical phase from its last row (:101, :584-599). `S.sportsSeason` is the deepest phase across clubs (:102, :611-627), whether or not the club played.
- `S.sportsWeek[club]` has `g/w/l/h/a/lens` (`sportsWeekRecord.js:102-134`) and `venue` (:293). It exists for every club with a row; `g > 0` means games were played (:107).
- `S.sportsAtmosphereEnabled` is false on every feed Cycle (:130) and on every empty Cycle (:151). It is true only under the World_Config override, where `S.sportsWeek = {}` and `S.sportsSeasonByTeam = {}` (:39-66).
- `post-season` and `playoffs` are both depth 5 (:545-556).
- The ECL club scopes (`clubStreakScopes_` `generateCitizensEvents.js:482-504`, read once at :589) are **this Cycle's** week.

**Sports prose sites** that read the citywide word with no "played" check:
- `textureTriggers.js:60` and `:272-284` (championship / playoffs / late-season; Jack London hard-coded).
- `storyHook.js:93` and `:521-549` (playoffs **or post-season**).
- `buildEveningMedia.js:395-398` (broadcast suffix).
- `buildNightLife.js:234-237` (vibe; playoffs only) and `:267` (movement `fan-surge`; C110 printed it, `world_summary_c110.md`).
- `buildEveningFood.js:145-148` (the trend label that rides the snapshot into "heard about … trending" at `generateCitizensEvents.js:2211-2213`).
- `buildMediaPacket.js:369-373`.
- City-event sports pools are blanked by the atmosphere flag (`buildCityEvents.js:75`, :445-456, :584).

**Business namers:**
- Nightlife (`buildNightLife.js:118-140`, :206-217) and dinner (`buildEveningFood.js:69-130`) lean by hood. They ignore `S.sportsWeekBars` (`applyBusinessDynamics.js:765-770`, :881-888: ids and byHood of bars whose sports part moved, up or down) and `hoodSpots[].lift` (:836-844: food class with a positive bar term).
- Dinner falls back to Jack London when there is no zone (`buildEveningFood.js:73`); nightlife does not (`buildNightLife.js:130`).
- The sighting venue is any Business_Ledger row in the hood, any sector (`buildEveningFamous.js:436-450`, pick :497-511).
- Open firm id by name: `S.bizIdByName` (`applyBusinessDynamics.js:711`, :897).

**UNDOCKED:**
- `loadUndockedFeed_` fills `S.undockedFeedEntries` with `{popId, holder, episodeId, …}`. There is no title field (`loadEventContentLedger.js:437-456`).
- Phase 7 never reads it.
- TV titles are pushed by holiday, First Friday, …, season, then team titles and the player interview last (`buildEveningMedia.js:170-388`), and deduped (:411-419). The snapshot keeps the first 3.

**Quiet holidays:**
- `getSimHoliday.js:9-18` defines OpenCourtWeek and SecondDawn (oakland), and SpringEquinox, SummerSolstice, FallEquinox and BackToSchool (minor).
- `buildCityEvents.js:421-430` has no list for them.
- The season pool runs only when `holiday === "none"` (:464-469). Clear weather (:478) and perfect weather (:483) are blocked on the same test.
- An oakland-priority day still raises the count floor to 4 (:582).

**Game night (Phase 5):**
- One feed row only: the first game row whose club played (`generateCitizensEvents.js:2694-2712`).
- The texts are sport-neutral and name no club and no bar (:2730-2761).
- Lines are tagged `source:sports, gameNight` (:2716). They are drawn at :3797-3799 and counted at :4790. One ripple goes out (:4876-4889).
- Exact ECL PoolKeys `sports.as` / `sports.oaks` get the week's class tag (:4642-4646).

**The media packet** (`buildMediaPacket.js:300-316`) prints no TV and no movie. It is stored only as `S.mediaPacket` (:405), and no code reader of `mediaPacket` exists in the repo (grep). It may ride the exported summary JSON (`exportCycleArtifacts.js:113`); whether that export runs live is unverified. The packet the newsroom gets is `buildCyclePacket.js:440-463`, which also prints no TV.

## Design (engineering calls, with why)

1. **One volume = the nightlife object's.**
   - Delete `cityEveningSystems.js:261`. Its own number stays local for the crowd map and stays on `volumeScore`.
   - Why: the vibe, the spot count, food and streaming already read the nightlife number. The other one sat at 9–10 for ten Cycles, a number that never moves (SIM_DOCTRINE §16).

2. **One stream = `S.streamingTrend`.**
   - `buildEveningMedia_` writes `streaming: S.streamingTrend` and drops its own picks.
   - Why: it is the Riley_Digest column of record and the value citizens already repeat.

3. **One feed-true sports helper.** `playedClubPhase_(S)` in `utilities/sportsWeekRecord.js`:
   - Under the override (`S.sportsAtmosphereEnabled === true`) it returns `S.sportsSeason`, so today's Maker path is unchanged.
   - Otherwise it returns the deepest canonical phase among clubs with `S.sportsWeek[club].g > 0`, or `''` when none played.
   - `post-season` counts as playoffs at every site; both are depth 5 and storyHook already treats them alike.
   - This is my re-read of "the events should fire based on what Oakland Sports Feed tells you the games are doing": per club, the club's own phase, a week it played, never a feed-silent week.

4. **Night facts are night-scoped.**
   - `clubplayed` / `asplayed` describe this Cycle. A `source:prevEvening` line describes the snapshot's Cycle.
   - So the snapshot gains `clubNight: {"A's": {played, phase}, "Oaks": {played, phase}}` and `nightClubPhase` (the helper's value at Phase 9). The DSL reads those.
   - "the post-game line on `clubplayed`" is research-build's wording (:281), not the builder's. The builder's words say the games, and the line is about last night's games.

5. **Entity slots, not fragments.** The night's places are facts on the snapshot and must carry `place:<BIZ_ID>`. They follow the PROGRAM/CONGREGATION pattern: a per-citizen availability check at injection, the value bound at compose, and one pick per kind per line.
   - The ruling's five slots: `$NIGHTSPOT`, `$RESTAURANT`, `$CITYEVENT`, `$SHOW`, `$HOTSPOT`.
   - Tokens agy's lines need beyond those: `$HOMEHOOD` (the citizen's `neighborhood` cell), `$NIGHTSPOTHOOD`, `$CITYEVENTHOOD` (bound to the same pick), `$BROADCAST`.
   - For Game line names it: `$GAMEBAR`.
   - "Could have been there", per slot:

     | Slot | Who may get it |
     |---|---|
     | NIGHTSPOT / NIGHTSPOTHOOD / RESTAURANT / CITYEVENT / CITYEVENTHOOD / HOTSPOT | the `eOutAt` rule (:2113, :2120-2129): place hood equals `citizenHood \|\| neighborhood`, or `mult.outabout >= 1.15`. City events change from today's unfolded test (:2249) to this rule for slot lines only. |
     | SHOW / BROADCAST | anyone (as :2143-2150) |
     | HOMEHOOD | anyone with a hood |

   - NIGHTSPOT and RESTAURANT lines get `place:<bizId>` plus `nh:<hood>`; CITYEVENT lines get `nh:`.
   - The existing `eOutAt` and sighting lines also gain `place:<bizId>`, beside `biz:`, so the visit fills PlaceId. Readers of `place:`: `beatSliceKit.js:360`, `worldViewCheck.js:557-562`.

6. **New DSL fields** (letters only; loaded from `S.previousEvening`, so null when it is absent and every term fails closed):

   | Field | Kind | Values / source |
   |---|---|---|
   | `nightvibe` | enum | the 13 set vibes |
   | `nightvolume` | num | snapshot volume |
   | `nightsafety` | enum | `cityEveningSystems.js:265-281`: calm, normal, cautious, uneasy, tense, festive-crowded, art-walk-energy |
   | `nightclubplayed` | flag | from `clubNight` |
   | `nightasplayed` | flag | from `clubNight` |
   | `nightoaksplayed` | flag | from `clubNight` |
   | `nightclubphase` | enum | the canonical phases in `SPORTS_PHASE_DEPTH_` |
   | `outabout` | num, `dial:true` | `dialBands.current.outabout`, like warmth at :4172 |

   The loader learns to validate each `|` alternative of an enum against its values, so `nightclubphase=playoffs|post-season` and `band=adult|senior` load, and a typo still fails closed.

7. **PoolKey scheme:** `evening.mood.<vibe>`, 13 keys. One vibe is set per night, so a citizen sees at most one mood PoolKey: one equal bucket, never crowding the rest of the ledger (:50-105).

8. **Each mood row carries:**
   - an explicit `dial:` tag, read from what the line says;
   - an `evening:<kind>` tag in Sharon's vocabulary: nightOut if inside a spot, dinedOut at a restaurant, cityEventAttend at an event, watched for $SHOW, watchedSports for $BROADCAST, else vibe;
   - `nightmood:<vibe>`, which matches no fact regex (:1373-1374);
   - `when:evening` and `auth:agy-1209`.

9. **Same house uses a reserved slot, not just weight.**
   - When `S.sportsWeekBars.ids` ∪ the `hoodSpots` lift ids meet the candidates, the first `eveningSameHouseSlots` picks (World_Config, default 1) come from those, by the same hood weights. The rest are drawn as today. This holds for nightlife and dinner.
   - A sighting in a hood with moved ids takes its venue from them. Otherwise it takes a nightlife, restaurant or fast row of that hood (`buildEveningFoodIndex_`). Otherwise it takes today's no-venue path.
   - Places drawn this way carry `gameWeek: true` to the snapshot and Riley_Digest.

10. **Game line:**
    - The code pool loops every club that played, with its own first game row and bucket.
    - The club and bar are named by ECL rows in `sports.as` / `sports.oaks` (club in the words, the week's class via :4642, `$GAMEBAR` for the bar, conditions asplayed/oaksplayed plus run terms, tags `source:sports,gameNight,dial:fandom:up|down`).
    - Words drafted by agy and checked by research-build, the path the holiday names take.

11. **UNDOCKED on TV.** When `S.undockedFeedEntries` is non-empty and `eveningUndockedOnTv` = 1 (World_Config, default 1), the title is put at `tv[0]` after the dedupe, so it is inside the three carried. `S.eveningMedia.undocked = {episodes:[{episodeId, popId, holder}]}`. Default title: `UNDOCKED` (Open questions).

12. **Quiet holidays.**
    - `QUIET_HOLIDAY_EVENTS = {OpenCourtWeek:[], SecondDawn:[], SpringEquinox:[], SummerSolstice:[], FallEquinox:[], BackToSchool:[]}` in `buildCityEvents.js`, each a list of `{name, neighborhood}`. Weight is 2 for the oakland days and 1 for the minor days, the file's own holiday convention (:421-430).
    - `holidayHasOwnEvents_(holiday)` is true only for a holiday with a non-empty list. Season (:464), clear weather (:478) and perfect weather (:483) run when it is false.
    - The names are checked and ready: 68 across the six days — research-build's 20 and agy's 48, four geography words trimmed against canon's hood entries (research note §Quiet-holiday event names). Task 6 loads them, so a quiet holiday carries its own named events and the season pool stays skipped on those days as on every other named holiday.

13. **rng.** Tasks 1, 2, 5, 6 and 7 add or remove draws. Their proofs are invariants, not byte diffs. Task 3 consumes no rng.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **One volume, one stream, vibe lines match set vibes (GAS).** `cityEveningSystems.js:261` deleted (reference :463 trued). `buildEveningMedia.js` `streaming = S.streamingTrend \|\| '(none)'`; its own streaming picks (:181, :197, :207, :217, :245, :257, :280, :290, :408) removed. `generateCitizensEvents.js:2183-2189` drop `electric`/`pub-crawl`. `buildNightLife.js:333-343` comment lists only the vibes set at :223-250. Readers that shift, named in the commit: packet :314; snapshot :408; `generateCitizensEvents.js:2169-2179`; `generateGenericCitizenMicroEvent.js:301`; `recordMediaLedger.js:124`; `recordWorldEventsv25.js:60`; Riley_Digest T. Tests: new `scripts/eveningOneVolume.test.js` (after CitySystems, `S.nightlifeVolume === S.nightlife.volume`; `S.eveningMedia.streaming === S.streamingTrend`); `retiredNoCoworkers.test.js` still passes | rb | not started |
| 2 | **Feed-true sports sites (GAS).** `playedClubPhase_(S)` in `utilities/sportsWeekRecord.js`. It replaces the word at `textureTriggers.js:60`, `storyHook.js:93`, `buildEveningMedia.js:395-398`, `buildNightLife.js:234-237` (playoffs ∪ post-season), `:267`, `buildEveningFood.js:145-148` and `buildMediaPacket.js:369-373`. No other line in those files changes. Tests, new `scripts/sportsPlayedPhase.test.js`: (a) feed-silent → '' and no texture, hook, suffix, vibe, movement or trend; (b) club row lens playoffs with g=0 → none; (c) g>0 playoffs → each fires once; (d) A's championship played plus Oaks preseason row → championship; (e) override → exactly today's output; (f) post-season = playoffs. Existing `storyHookRouting`, `sportsSeasonPhase` and `applySportsSeasonTeamCompatibility` suites pass | rb | not started |
| 3 | **ECL night capability plus snapshot facts (GAS).** (a) `finalizeCycleState.js`: snapshot adds `clubNight` and `nightClubPhase` (Design 4); `eveningCarryPlaces_` carries `gameWeek`. (b) `loadEventContentLedger.js`: Design 6 fields; enum `\|` validation; header comment. (c) `generateCitizensEvents.js`: `condScopes` (:4108-4193) gains the 8 fields; `CONTENT_ENTITY_SLOTS` gains NIGHTSPOT, NIGHTSPOTHOOD, RESTAURANT, CITYEVENT, CITYEVENTHOOD, SHOW, HOTSPOT, HOMEHOOD, BROADCAST, GAMEBAR; `eclEntityAvail_` false when the snapshot (or `S.sportsWeekBars`) has none; per-citizen checks beside :4222 by the Design 5 rule; compose binding at :4498-4545 by `roll()`; place/nh tags at :4559-4562; `eOutAt` and sighting lines add `place:<bizId>`. No new top-level `S` field. Tests extend `contentLedgerLoader.test.js` (fields parse, enum alts, typo fails closed, skipped count) and `contentLedgerCompose.test.js` (resident or traveler eligibility, non-traveler non-resident never offered, PlaceId = bizId, NIGHTSPOT/NIGHTSPOTHOOD same pick, no raw token, absent previousEvening means no row, night flags from `clubNight` not `S.sportsWeek`). `finalizeCycleState.test.js`: new fields. A/B: with no rows using them, LifeHistory_Log identical except PlaceId on evening nightOut/dinedOut/sawFamous rows | rb | not started |
| 4 | **Same house (GAS).** `buildNightLife.js:217`, `buildEveningFood.js:73` (no zone → `[]`) and `:129`, `buildEveningFamous.js:436-511`, per Design 9. New World_Config `eveningSameHouseSlots` (default 1, 0–4, 0 = off) and `eveningUndockedOnTv` (default 1, 0–1) as `ENGINE387_CONFIG_SEEDS` plus `ensureEngine387Config_` in `phase01-config/engine94SheetContract.js`, wired at `godWorldEngine2.js:608`. A missing key throws by name, as `loadEventContentLedger.js:384-389` does. Tests: new `scripts/eveningSameHouse.test.js` (moved bars present → ≥1 spot and ≥1 dinner from them; none → today's draw; dial 0 → today's draw; sighting venue never a non-evening sector; dinner has no Jack London lean when zones are empty) | rb | not started |
| 5 | **Game line names it (GAS, code half).** `generateCitizensEvents.js:2694-2761`: one bucket per played club, each from its own first game row; tag `club:A's` or `club:Oaks`; the ripple (:4876-4889) names each club. `$GAMEBAR` resolves from `S.sportsWeekBars.byHood[citizenHood]` (resident) or all ids (traveler), with the name from inverted `S.bizIdByName` and `place:<id>`. Tests extend `gameNightMoments.test.js` / `gameNightFans.test.js`: both clubs played → both buckets; one club → today's lines; a GAMEBAR row is never offered without moved bars | rb | not started |
| 6 | **UNDOCKED on TV, quiet holidays, packet slate (GAS).** `buildEveningMedia.js` after :419 per Design 11. `buildCityEvents.js` per Design 12. `buildMediaPacket.js:300-316` prints `eveningMedia.tv` and `.movies`. Tests: new `scripts/eveningSlate.test.js` (an aired row → `tv[0]` UNDOCKED, carried; none → unchanged; flag 0 → unchanged); `simHolidayCalendar.test.js` (each of the six days draws from its own list, every name's hood on Neighborhood_Map; a holiday given an empty list → season, clear and perfect pools run, count ≥ a none week's floor) | rb | not started |
| 7 | **Reviews.** agy and grok on this plan, then the built diff (engine Tasks 1–6). Every finding is checked at the line and lands in Reviews reconciled | rb / agy / grok | not started |
| 8 | **Sandbox proof (shared SANDBOX 1004; tell engine-sheet first).** Baseline is PROD, candidate is PROD plus Tasks 1–6. Two consecutive fires from synced live state, with a bench feed row set (one club playoffs g>0) and one Undocked_Feed row at TargetCycle. Before fire 2, load the Task 9 rows on the bench only. Acceptance 1–9 read back from the sheet | rb | not started |
| 9 | **ECL content (sheet, no deploy).** Script `output/research-build/<date>-e387-ecl/apply.js`, the shape of `2026-12-09-ecl-game-lines/apply.js` (dry, `--apply`, read back). Preflight in Node: the real loader parses every row (skipped += 0); first tag `source:prevEvening` (mood) or `source:sports` (game); exactly one `dial:` tag; commas only; tokens ⊂ the Task 3 slots; no two rows in a PoolKey share the first 40 characters. Loads the 61 mood rows (mapping below). Rows 335 and 1166 go Active yes with the conditions below. The named game rows load once drafted and checked. **Gate:** after Tasks 1–3 are PROD, and after the first live Cycle whose snapshot carries `clubNight` | rb | not started |
| 10 | **Readers (Node; base `p131-cut6` once merged).** (a) Sharon, `buildLifestyleSlice.js` (cut6 :39-40, :58-66, :136): `EVENING_RANK` gains `vibe` after `cityEvent`; this Cycle's `source:sports\|gameNight` lines join her people as "game night C<N>" inside `PEOPLE_CAP`. (b) Celeste, `buildTrendsSlice.js` (cut6 :166-176): titles match the carried `tv` + `movies` of `carry_forward_c{N-1}.json` instead of the `watched (.+?) last night` regex, so $SHOW mood lines and UNDOCKED count. (c) Mason, `buildFoodSlice.js`: per food business, distinct citizens whose this-Cycle `source:prevEvening` line has PlaceId = its BIZ_ID, plus the game-week mark. (d) Kai, `buildArtsSlice.js`: on a Cycle whose carried vibe was art-scene, the snapshot's First Friday city events (tag `source:firstFriday`) and the `nightmood:art-scene` lines' citizens. (e) `buildWorldSummary.js:477-479` prints "(game week)" on `gameWeek` places. Tests: `beatSlices.test.js`, `buildFoodSlice.test.js`, `buildWorldSummary.test.js` pins for each. Lands outside newsroom windows, after the engine side is live | rb | not started |
| 11 | **PROD push of Tasks 1–6** with DEPLOY_HISTORY and the smoke note. Same commit: `/stub-engine`; `docs/engine/SHEETS_MANIFEST.md:61` (DSL and slots); `docs/engine/ENGINE_COUPLING_MAP.md` (new `S` reads); `docs/index.md` registers this plan; ROLLOUT_PLAN :113 points here | rb | not started |
| 12 | **Live reads.** First Cycle after the push (C121 if the push follows C120 Sun 2026-12-13; date unverified): Acceptance L1. Run Task 9, then the Cycle after: Acceptance L2 | rb | not started |

### Mood lines → ECL mapping (design; no line rewritten)

**Count.** The file holds **66** lines, not 65 (`awk` count per heading: 6/5/5/6/5/5/5/5/5/5/5/4/5). The research note's named breaks (:267-273) cover 7 lines.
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

A place slot adds the Design 5 rule on top. Dial thresholds are soft shares (:1585-1600).

| Mood (set at `buildNightLife.js`) | PoolKey | Base Conditions | In file | Load | Out / held | Slots used |
|---|---|---|---|---|---|---|
| celebratory (:226) | evening.mood.celebratory | `nightvibe=celebratory` | 6 | 6 | — | HOMEHOOD, NIGHTSPOT, SHOW, HOTSPOT |
| lively (:238) | evening.mood.lively | `nightvibe=lively` | 5 | 5 | — | NIGHTSPOT, HOMEHOOD, HOTSPOT, SHOW |
| cozy (:248) | evening.mood.cozy | `nightvibe=cozy` | 5 | 4 | 3 held ({foodTrend}) | NIGHTSPOT, SHOW, RESTAURANT |
| festive-spooky (:228) | evening.mood.festive-spooky | `nightvibe=festive-spooky` | 6 | 6 | — | NIGHTSPOT, HOMEHOOD, SHOW, CITYEVENT, CITYEVENTHOOD |
| art-scene (:230) | evening.mood.art-scene | `nightvibe=art-scene` | 5 | 5 | 1 fixed: `;hood=<arts hoods>`, the list read at load from Neighborhood_Map employerCharacter arts (as `eveningFoodHoodsByCharacter_`) | HOMEHOOD, HOTSPOT, CITYEVENT, NIGHTSPOT, CITYEVENTHOOD, SHOW |
| community-pride (:232) | evening.mood.community-pride | `nightvibe=community-pride` | 5 | 5 | — | CITYEVENT, HOMEHOOD, RESTAURANT, SHOW |
| sports-fever (:234, after Task 2) | evening.mood.sports-fever | `nightvibe=sports-fever` | 5 | 4 | 1 fixed: `;nightoaksplayed` ("third-quarter"); 3 out ({eveningSports}) | NIGHTSPOT, BROADCAST, RESTAURANT |
| game-night (:236, after Task 2) | evening.mood.game-night | `nightvibe=game-night` | 5 | 3 | 1 fixed: `;nightoaksplayed` ("free throw"); 2 out ({eveningSports}); 5 out ("team colors", the invented citywide mood) | NIGHTSPOT, BROADCAST |
| active (:240) | evening.mood.active | `nightvibe=active` | 5 | 5 | — | NIGHTSPOT, NIGHTSPOTHOOD, RESTAURANT, HOMEHOOD |
| quiet (:242) | evening.mood.quiet | `nightvibe=quiet` | 5 | 5 | — | NIGHTSPOT, SHOW, RESTAURANT, HOMEHOOD |
| weather-muted (:244) | evening.mood.weather-muted | `nightvibe=weather-muted` | 5 | 5 | — | NIGHTSPOT, SHOW, RESTAURANT |
| tense (:246) | evening.mood.tense | `nightvibe=tense` | 4 | 3 | 1 out ("sirens", an invented incident) | HOTSPOT, NIGHTSPOT |
| steady (:223 default) | evening.mood.steady | `nightvibe=steady` | 5 | 5 | — | RESTAURANT, NIGHTSPOT, SHOW, HOMEHOOD |

**Worked rows** in live column order (Kind | PoolKey | Slot | Text | Weight | Conditions | Tags | Grain | Active):

1. `line | evening.mood.celebratory |  | clinked glasses with total strangers outside $NIGHTSPOT when the clock turned over last night | 1.1 | nightvibe=celebratory;outabout>=55 | source:prevEvening,evening:nightOut,nightmood:celebratory,dial:sociability:up,when:evening,auth:agy-1209 |  | yes`
2. `line | evening.mood.cozy |  | stayed wrapped up on the couch with $SHOW and a mug until the eyelids went heavy last night | 1.0 | nightvibe=cozy;outabout<=45 | source:prevEvening,evening:watched,nightmood:cozy,dial:outabout:down,act:rest,when:evening,auth:agy-1209 |  | yes`
3. `line | evening.mood.quiet |  | got talked into coming out only to find $NIGHTSPOT stacking chairs twenty minutes early last night | 1.0 | nightvibe=quiet;outabout<=50 | source:prevEvening,evening:nightOut,nightmood:quiet,dial:composure:down,when:evening,auth:agy-1209 |  | yes`
   - With the place rule, this reaches home-hood residents only; travel needs a current dial of about 62.
4. `line | evening.mood.sports-fever |  | lost half a voice yelling at the screen inside $NIGHTSPOT over a third-quarter call last night | 1.0 | nightvibe=sports-fever;nightoaksplayed;fandom>=60 | source:prevEvening,evening:nightOut,nightmood:sports-fever,dial:fandom:up,when:evening,auth:agy-1209 |  | yes`
5. `line | evening.mood.active |  | had to circle $NIGHTSPOTHOOD twice for parking before giving up and walking four blocks in last night | 1.0 | nightvibe=active | source:prevEvening,evening:nightOut,nightmood:active,dial:composure:down,when:evening,auth:agy-1209 |  | yes`
   - Bound to a spot the citizen could reach; carries that spot's `place:`.
6. Row 335, re-enabled: `line | evening.jackLondon |  | left the playoff watch party with hoarse vocals and sticky shoes | <unchanged> | <current cell>;nightclubplayed;nightclubphase=playoffs|post-season | <unchanged> |  | yes`
   - Row 1166 takes `<current cell>;nightclubplayed`.
   - The current Weight, Conditions and Tags of both rows are **unverified**: the apply script printed them and its output is not on disk.

## Acceptance

Sandbox, from the Task 8 pair; each item is read back from the sheet:
1. Both fires: `Riley_Digest` NightLife `volume` = the snapshot's `nightlifeVolume`, and column T = EveningMedia `streaming`.
2. With the seeded club at g>0 in playoffs, texture, hook, suffix and vibe fire once. With the row at g=0, or with no row, none fire. No `Texture_Trigger_Log` SPORTS row on a feed-silent fire.
3. The fire-1 snapshot carries `clubNight`, `nightClubPhase` and `gameWeek`. Fire 2 offers mood rows only for the carried vibe. Every mood line naming a place has PlaceId equal to the carried bizId, and its citizen either lives in that hood or has current outabout ≥ about 62. Content_Telemetry composeNull is 0 for the new slots. No `$` appears in LifeHistory_Log.
4. With moved bars, at least one night spot and one restaurant are moved ids (when such candidates exist). The sighting venue sector is in the evening index.
5. With an aired Undocked_Feed row, `tv[0]` is UNDOCKED and it is in `snapshot.tv`.
6. A forced quiet-holiday fire has season-pool events.
7. The ECL skipped count is unchanged after the Task 9 load. Rows 335 and 1166 draw only with `nightclubplayed`.
8. No new Engine_Errors.
9. Task 3 A/B with no new rows: LifeHistory_Log is identical except PlaceId on evening place lines.

Live:
- **L1 (deploy Cycle):** items 1, 2, 4, 5 on the live tabs. The saved snapshot carries `clubNight`. The deploy Cycle reads an old-code snapshot, so no night condition is expected to resolve.
- **L2 (Cycle after Task 9):** mood lines appear with `nightmood:` tags and PlaceId. Sharon's slice ranks them inside the cap; Celeste's tally counts UNDOCKED; Mason's diners count is non-zero when a restaurant was carried.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Evening media phase 7 (the reading) | grok | [[../research/2026-12-08-grok-evening-media-phase7]] | read-only |
| Adversarial check §4-5 | grok | [[../research/2026-12-09-grok-adversarial-economy-evening]] | read-only |
| Mood line ideas | agy | `output/antigravity/2026-12-09-moodline-ideas.md` | read-only |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Two volumes, two streams; nightlife's number is the truth | grok · rb · this read | note :192-193; adversarial §4; C110-119 carry files |
| A2 | Sports prose fires per club, in a played week, from the feed | builder | note :293 |
| A3 | Texture leak runs to :284; storyHook :521-549; suffix :395-398 | grok | adversarial §4 |
| A4 | Dinner's Jack London fallback and the any-sector sighting are in scope | grok · rb | note :291 |
| A5 | `vibe` sorts below the 30-person cap | rb | note :257 |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The passing set is 61, not "about 55" | rb | Task 9 preflight prints the loaded rows and the left-out lines with reasons | note :295; agy file count 66 |
| P2 | `hoodSpots` lift ids ⊂ `sportsWeekBars.ids` | this plan | bench count of both sets | applyBusinessDynamics.js:765-770, :842 |
| P3 | `sports.as` / `sports.oaks` rows exist on the live tab | code only | ECL read | generateCitizensEvents.js:4642 |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Same ruling outside the night: `generateCitizensEvents.js:2949-2954`/`:3788-3793`, `bondEngine.js:1428`, `generateGenericCitizens.js:715-717`, `checkForPromotions.js:464-466`, `generateGameModeMicroEvents.js:436-437,:519-520`, `generateGenericCitizenMicroEvent.js:563-564`, `applyShockMonitor.js:142-146`, `mediaFeedbackEngine.js:248-256,:548` | this grep | feed-true everywhere via `playedClubPhase_` | held; follow-on row |
| N2 | Quiet-holiday TV: `buildEveningMedia.js:287` skips season titles too | this read | TV not thinner | held |
| N3 | Texture places hard-code Jack London (`textureTriggers.js:273-282`) while the club venue is `wk.venue` | this read | place follows the stadium | held |
| N4 | `eveningSafety` read `tense` on 10/10 Cycles (C110-119), so `nightsafety` barely varies (SIM_DOCTRINE §15) | this read | upstream safety review | held; not this job |
| N5 | Same-Cycle `clubphase` DSL field | this plan | ECL sports rows by phase | held |

## Open questions

None blocking. Decided from the builder's words and the code (research-build, 2026-12-09):

- **City-event sports pools** (watch party, tailgate, rally; `buildCityEvents.js:376-393`, blanked at `:75`): under "the events should fire based on what Oakland Sports Feed tells you the games are doing" they are events and the feed is their authority — Task 2 opens them through `playedClubPhase_` (a week a club played a playoff or championship game), never off the phase word alone and never in a feed-silent week. Reported to the builder as a consequence of his ruling, not a fork.
- **Row 1166** comes back on behind `nightclubplayed`, as the builder said ("switch them both off for now and add to the plan to fire on conditions"). Its citizen-less shape is noted for engine.350's owner, not re-litigated here.
- **The show's slate title** is `UNDOCKED` — the show's name as the sim already prints it; the feed carries no episode title. A richer title is a later sheet-side change, not this job.

## Pre-mortem

1. **One volume moves many readers at once.** Carried values drop from 9–10 to 2–9. As a result:
   - the `vol>=7` buzz lines (:2170) fire less;
   - the `<=2` quiet line fires more;
   - the micro-event `>=6` (`generateGenericCitizenMicroEvent.js:301`) fires less;
   - `recordMediaLedger` and `recordWorldEventsv25` record lower numbers.

   **Attack:** the old number never moved, so these were constant. The bench counts each reader's output before and after, and the commit names every one.

2. **The night is one Cycle late.** The deploy Cycle reads an old snapshot, whose vibe was set off the phase word. If rows load before a new-snapshot Cycle, sports-fever lines could fire from an old-rule vibe. **Attack:** Task 9 is gated on a saved snapshot carrying `clubNight`; until then the night flags are null and fail closed.

3. **The mood library sits mostly dark.** C110–C119 set only quiet, tense and art-scene; one night spot was carried at C119. Most draws will be quiet lines under a 40-per-row cap, and the place slots are narrow. **Attack:** this is the world's truth, not a gate that can't fire, because each vibe has a calendar or world cause. The bench reports eligible and drawn counts per PoolKey. The prune report only flags pools that were eligible but never drew (`draftContentRows.js:196-198`), so a pool that is never eligible is not pruned.

## Changelog

- 2026-12-09 (research-build, S823) — Drafted by an Opus planning agent from the note's rulings and a line read of every site; research-build spot-checked the load-bearing claims at the line (the second volume write `cityEveningSystems.js:261`, enum `|` rejected at `loadEventContentLedger.js:204`, `S.sportsWeek[club].g`, the 40-draw cap `generateCitizensEvents.js:4208`, the traveler bar 1.15 `:2112`, the season pool's `holiday === "none"` test `buildCityEvents.js:464`, the atmosphere flag `applySportsSeason.js:130`) — all hold. Open questions closed from the builder's words. Next: agy and grok on the plan (Task 7).

### Files and lines relied on
`godWorldEngine2.js:585-610,662,668,685-686,742,758,809,835-860,913,2128-2129,2390,2564-2585,2633` · `finalizeCycleState.js:371-397,399-486,489-510` · `loadPreviousEvening.js:180-260` · `loadEventContentLedger.js:45-67,71-164,172-208,220-324,346-522` · `generateCitizensEvents.js:50-105,259-270,482-504,522-524,589,730-734,775-782,1279,1314-1453,1532,1546-1683,1836-1937,2095-2266,2694-2761,2949-2954,3446-3448,3588,3689-3699,3788-3799,4095-4240,4494-4563,4636-4646,4790,4876-4889` · `compressLifeHistory.js:1458-1494` · `citizenMemory.js:69,236-272` · `applySportsSeason.js:25-162,169-330,338-365,524-627,664-746` · `sportsWeekRecord.js:102-134,284-293,303-361` · `applyBusinessDynamics.js:300-302,711,728-770,836-844,881-898` · `buildNightLife.js:72-75,118-140,146-217,223-298,304-346` · `buildEveningFood.js:52-130,135-165,175-189,203-282` · `buildEveningFamous.js:403-540` · `buildEveningMedia.js:60-200,272-453` · `sportsStreaming.js:23-80,260-322` · `cityEveningSystems.js:150-284,425-448` · `textureTriggers.js:40-75,100,255-284` · `storyHook.js:85-94,510-549` · `buildMediaPacket.js:91,296-316,360-373,405` · `buildCyclePacket.js:436-463` · `buildCityEvents.js:60-90,112-130,376-393,415-484,575-584` · `getSimHoliday.js:6-38` · `engine94SheetContract.js:415-438,837-860` · `exportCycleArtifacts.js:105-130` · `buildWorldSummary.js:472-499` · cut6 `buildLifestyleSlice.js:39-40,58-66,86-136`, cut6 `buildTrendsSlice.js:150-215`, main `buildLifestyleSlice.js:32-33` · `buildFoodSlice.js:1-36` · `buildArtsSlice.js:1-20` · `beatSliceKit.js:300-360` · `contentTabReads.js:1-56` · `draftContentRows.js:30-58,190-198,265-285` · `undockedEclPool.js:120-175` · `output/research-build/2026-12-09-ecl-game-lines/apply.js` · `output/carry_forward_c110..119.json` · `output/world_summary_c110..119.md` · `output/beats/LifeHistory_Log.jsonl` (C119 rows) · `SIM_DOCTRINE.md` §13, §15.

