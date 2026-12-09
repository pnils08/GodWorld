# Review — engine.387 the night tells the week

**Lane:** grok
**Date:** 2026-12-09
**Plan:** `docs/plans/2026-12-09-the-night-tells-the-week.md`
**Verdict:** SHIP-WITH-FIXES

Fix F1–F5, F8–F13, and F17 in the plan before any task starts. Those change a night a citizen can be recorded as having, or they make an acceptance item pass while the design is unbuilt. F6, F7, F14–F16 are labels or desk packets. Nothing below is a rewrite of the plan.

---

## Findings

### F1. A game row with a blank WeekRecord stays silent — life

`utilities/sportsWeekRecord.js:105` sets `g` to wins plus losses from a parsed WeekRecord. `phase02-world-state/applySportsSeason.js:291-312` assigns `weekGames` only inside the cell that successfully parsed a WeekRecord. A blank cell never enters that block, so `g` stays 0.

The same function still treats that row as a played game. `applySportsSeason.js:351-354` sets `lastGame` when `weekGames > 0` **or** `eventType` contains `game`. The comment on `:351-353` names the live shape: a trailing game row with a blank WeekRecord.

**Breaking input.** One A's or Oaks row this Cycle, EventType a game, WeekRecord blank. `playedClubPhase_` returns `''`. Texture, hook, suffix, vibe, food label, and packet note stay off in a week the feed recorded as a game. Design 3 and Task 2 test (b) treat `g = 0` as success, so the test passes on this row.

`bye` is not a second shape. `sportsWeekRecord.js:16` throws on any token other than `H:W`, `H:L`, `A:W`, `A:L`, or `none`. The cell is rejected at `applySportsSeason.js:313-314` and `g` stays 0. That row is already an Engine_Errors event.

The override path is a separate, stated exception. `applySportsSeason.js:28` sets `S.sportsWeek = {}` and `:39-47` returns `S.sportsSeason` with atmosphere on and no games. Design 3 keeps that path. It is not a feed row.

### F2. The helper can name a phase the games were not — life

`applySportsSeason.js:343` stores the lens as the raw SeasonType of the franchise's last row. `:344` folds WeekRecord only from the first row that has one. `buildSportsWeek_` (`sportsWeekRecord.js:105-107`) then pairs that earlier `g` with the later lens. `canonicalSportsPhase_` (`applySportsSeason.js:558-567`) does not turn `post-season` into `playoffs`. `post-season` is its own depth-5 key (`:553`).

**Breaking input.** Row 1: game-result, SeasonType `regular-season`, WeekRecord `H:W`. Row 2: season-state, SeasonType `championship`, WeekRecord `none` (or blank). `g > 0` and the lens is championship. The helper returns championship. Championship texture (`textureTriggers.js:272-276`), sports-fever (`buildNightLife.js:234`), the championship food label (`buildEveningFood.js:145`), and the packet line (`buildMediaPacket.js:369`) fire for a regular-season game.

### F3. `post-season` cannot count as playoffs under Task 2's own rule — life

Design 3 returns the deepest canonical phase, so a played post-season week returns `post-season`, and it also says that word counts as playoffs at every site. Task 2 says no other line in the named files changes, and test (f) says post-season equals playoffs.

These sites compare with `=== "playoffs"` and do not mention `post-season`:

| Site | What stays off |
|---|---|
| `phase07-evening-media/textureTriggers.js:277` | playoff texture |
| `phase07-evening-media/buildNightLife.js:236` | `game-night` vibe |
| `phase07-evening-media/buildNightLife.js:267` | `fan-surge` (championship only) |
| `phase07-evening-media/buildEveningFood.js:147` | playoff dining label |
| `phase07-evening-media/buildMediaPacket.js:372` | playoff editor note |
| `phase03-population/deriveDemographicDrift.js:140` | playoff drift label (see F6) |

**Breaking input.** One club, `g > 0`, lens `post-season`. The helper returns `post-season`. Every `=== "playoffs"` site above is false. Replacing the variable and changing no other line cannot make them true.

Two sites already accept both words, so they do not have this hole: `storyHook.js:521` and `buildEveningMedia.js:397`. `buildEveningMedia.js:395` also tests `world-series`. That arm is dead: `applySportsSeason.js:525` aliases `world-series` to `championship` before `S.sportsSeason` is stored.

Task 2 is not independently provable as written. Test (f), the "no other line changes" sentence, and Design 3's "return the canonical phase" cannot all pass.

### F4. Fast-food count still keys off the citywide word — life, one Cycle later

Task 2 replaces `buildEveningFood.js:145-148` and leaves `:130`. That line draws two fast-food names when `sportsSeason !== "off-season"` and one when it is off-season. The citywide word is set whether or not anyone played (`applySportsSeason.js:102`, `deepestSportsPhase_` at `:611-626`).

**Breaking input.** A feed row whose SeasonType is anything but off-season, WeekRecord `none`, `g = 0`. The helper would silence the trend label. The draw still picks two fast-food places. Those names are what next Cycle's dinner lines can attach a citizen to (`generateCitizensEvents.js:2132`).

### F5. The city-event sports pools are decided in the open questions and absent from Task 2 — life

`buildCityEvents.js:75` sets the local `sportsSeason` to `""` unless `S.sportsAtmosphereEnabled === true`. Feed cycles force that flag false (`applySportsSeason.js:130`). The pools at `buildCityEvents.js:445-451` (championship, and playoffs **or** post-season) and the championship count bump at `:584` therefore never run on a feed cycle. The plan's "today" section is right about the blanking.

The open-question paragraph says Task 2 opens those pools through `playedClubPhase_`. Task 2's file list, its "no other line changes" sentence, and Acceptance 2 do not mention `buildCityEvents.js`.

**Breaking input.** A club with `g > 0` and lens playoffs or championship, atmosphere false. No watch-party, tailgate, or rally event is built. Acceptance 2 still passes, because it only reads texture, hook, suffix, and vibe.

### F6. Demographic-drift sports labels are another missed word site — a label, not a move

`deriveDemographicDrift.js:136-144` pushes championship / playoffs / late-season factor strings from the citywide word. `:249` forces the summary label to "Event inflow" on playoffs or championship. Neither line is in Task 2 or in N1.

**Breaking input.** Same as F2 or F3. The factor list and `S.demographicDriftLabel` (`:287-288`) change. They do not move a resident. `updateNeighborhoodDemographics.js:76` copies `demographicDriftFactors` and never reads the variable. That function runs in Phase 3 (`godWorldEngine2.js:697`). The writer runs in Phase 8 (`godWorldEngine2.js:901`). No file under `phase09-digest/`, `phase10-persistence/`, or `phase11-close/` reads `demographicDriftLabel`.

### F7. One volume flips the lines the pre-mortem names — life for three readers, a column for two

Deleting `cityEveningSystems.js:261` leaves the crowd map on the local `volume` (`:372-373`, `>= 7` and `>= 9`) and leaves `volumeScore` (`:448`) on that same local number. The world summary already prints `nightlife.volume` (`scripts/buildWorldSummary.js:489`), the object the nightlife builder set at `buildNightLife.js:298`.

Readers that today see the overwritten 9–10 and would see the nightlife number (live range claimed 2–9; the carry files were not re-opened):

| Reader | Effect | Kind |
|---|---|---|
| `generateCitizensEvents.js:2169-2178` | `>= 7` buzz lines fire less; `<= 2` quiet line fires more | life |
| `phase04-events/generateGenericCitizenMicroEvent.js:301` | previous-evening `>= 6` micro-event fires less | life |
| `finalizeCycleState.js:408` | carried `nightlifeVolume` becomes the nightlife number | the snapshot |
| `buildMediaPacket.js:314` | the packet prints the nightlife number | a line on a packet |
| `phase10-persistence/recordMediaLedger.js:124` | the media-ledger column drops | a column |
| `phase10-persistence/recordWorldEventsv25.js:60` | world-events column Q drops | a column |
| `deriveDemographicDrift.js:33`, `:161-164` | "Youth inflow (strong nightlife)" drops when the number is under 7; "Youth interest" drops under 5 | label only (F6) |

Food (`buildEveningFood.js:52`) and streaming (`sportsStreaming.js:79`) already run before the overwrite, so they already see the nightlife number. The pre-mortem names the two citizen pools and the two ledger columns. It does not name the drift label. The drift label still does not move anyone (F6).

One streaming string does not create a new citizen sentence. `generateCitizensEvents.js:2224` already repeats `prev.streamingTrend`. The world summary prints `eveningMedia.streaming` (`buildWorldSummary.js:494`), which is the other string today. After Design 2 those two match. Dropping the `pickRandom` calls inside `buildEveningMedia.js` moves later TV and movie draws in that same function. Design 13 already says those proofs are invariants. Acceptance 1 does not read titles.

### F8. Enum `|` can change rows that already exist — life, if any such row is on the sheet

`loadEventContentLedger.js:204` checks `spec.values[valRaw]` on the whole right-hand side, before any split. `adult|senior` fails the loader today. The evaluator already splits on `|` (`generateCitizensEvents.js:1571-1576`). Design 6 teaches the loader to accept each alternative.

**Breaking input.** Any current Active row whose Conditions use `enum` with a `|`. It is skipped today (`:204` returns null, and a null conditions parse skips the row). After the grammar change it loads and can draw. Acceptance 9 ("LifeHistory identical except PlaceId") fails for that row. The live sheet was not opened. Whether any such row exists is unverified. The path is in the loader, so the A/B claim is not safe as written.

Active=no still skips silently (`loadEventContentLedger.js:257`). A bare flag with a missing scope value still fails closed (`generateCitizensEvents.js:1556-1558`).

### F9. A slot can bind a place the citizen was not at, and the two hood tokens can name different bars — life

Today `eOutAt` (`generateCitizensEvents.js:2120-2129`) tests each carried place on its own: the place's hood equals `homeHood || neighborhood` (`:2113`), or the citizen's outabout multiplier is `>= 1.15` (`:2112`). A resident of one hood is not given the other hood's bar.

Design 5 turns that into one boolean ("could have been at any of these") and then `roll()` over the list at the compose site (`:4498-4545`). PROGRAM and CONGREGATION each roll on their own (`:4501-4505`). PILOT and PILOTROLE share one roll (`:4510-4526`). NIGHTSPOT and NIGHTSPOTHOOD are two slots. The task says "by `roll()`" and the test says "the same pick." The procedure does not say to share one roll.

**Breaking input.** Snapshot carries two night spots in two hoods. Citizen lives in hood A, outabout multiplier under 1.15 (dial under the traveler bar). The boolean is true because one spot matches. A roll over the full list binds the hood B bar. PlaceId is that bar (`lifeLogEdgeCells_` takes the first `place:` id, `:259-270`). The sentence can name hood A while PlaceId is the hood B bar, because the two slots roll separately.

Acceptance 3 checks "lives in that hood or outabout ≥ about 62" per line. It catches a cross-hood bind only when the snapshot carries two spots in different hoods. The plan's own pre-mortem says the C119 carry had one night spot (carry file not re-opened). Task 8 does not require two hoods. That proof cannot fail this input.

The open-business gate does not save it. `rowPlaceId_` runs on the row's sheet tags at `:4218`, before compose. `place:<bizId>` is added at compose for program and congregation (`:4561-4562`), and Design 5 adds it the same way for the new slots. A closed or missing business id that is only attached at compose is never refused. A bar that is in the snapshot and absent from `S.bizOpenIds` still binds.

### F10. The night flags read this Cycle if they are added where Task 3 points — life

`clubStreakScopes_` sets `asplayed` / `oaksplayed` / `clubplayed` from this Cycle's `g > 0` (`generateCitizensEvents.js:491-502`). `condScopes` copies those fields at `:4184-4186`. The snapshot has no club field (`finalizeCycleState.js:405-415`).

Task 3 says `condScopes` (`:4108-4193`) gains the eight fields, and the test says they come from `clubNight`, not `S.sportsWeek`. An implementer extending the block at `:4184` reads this Cycle. Mood rows are `source:prevEvening`.

**Breaking input.** Last night's snapshot has a played championship. This Cycle's feed is empty, so `S.sportsWeek[club].g` is 0. Flags copied from `clubScopes` are false, and the sports-fever line about last night does not draw. The reverse also breaks: this Cycle has a game, last night did not, and a `source:prevEvening` line talks about a game that has not been played. The deploy Cycle then does not fail closed the way pre-mortem 2 describes. It fires off tonight.

The gate holds only when those eight fields are read from `S.previousEvening.clubNight` / `nightClubPhase`, and a missing snapshot leaves them null (`evalContentConditions_` fails a missing value at `:1558`).

### F11. Game-bar binding can name the wrong club's bar, or a bar that closed this week — life

`applyBusinessDynamics.js:766-770` pushes an id onto the sports-bar lists when `d.parts.sports` is set. Closure is decided later. `:794` deletes that business from `idByName` (which becomes `S.bizIdByName` at `:897`). `:829` `continue`s before the hood-spot push at `:837-844`. `S.sportsWeekBars` is set only when `barIds.length` is non-zero (`:881-888`).

`hoodSpots[].lift` is a different set: food class and `barTerm > 0` (`:842`). P2 says the lift ids are a subset of `sportsWeekBars.ids`. The code does not make them the same set. Design 9 unions both.

**Breaking inputs.**

1. No `d.parts.sports` anywhere, and one food row with `barTerm > 0`. `S.sportsWeekBars` is unset. The union still contains the lift id. A reserved same-house pick can come from a place the sports part did not move. Task 4's test "none → today's draw" does not include a lift-only row.
2. A bar moves and closes in the same week. Its id is in `sportsWeekBars.ids`. It is gone from `bizIdByName`. Inverting the id for `$GAMEBAR` fails. If the line is dropped, the citizen gets silence. If the id is printed, the line names a business that closed this week.
3. Both clubs have `g > 0`. Task 5 gives each club its own bucket and fills `$GAMEBAR` from `byHood[citizenHood]` or from all ids. Those lists are not split by club. An Oaks line can name a bar whose sports part moved for the A's, in the same hood, or any moved bar for a traveler.

Game night today is one citywide bucket: the first game row whose club has `g > 0` (`generateCitizensEvents.js:2694-2710`), sport-neutral, no club name, no bar (`:2732-2761`). A neutral bucket has no dial sign (`:2717-2722`), so those lines are dropped later. That part of the "today" section holds.

### F12. A quiet holiday that shares a First Friday loses the carry, and Kai's tag is the one that is sliced off — life, then the arts desk

`getSimHoliday.js:8-9` puts OpenCourtWeek at position 6 and says that week shares a First Friday, the same way Summer Solstice (26) and Fall Equinox (38) do. `buildCityEvents.js:435` adds the First Friday pool at weight 3 with no holiday test. A quiet-holiday list at weight 2 (oakland) or 1 (minor) is the lighter pool. The snapshot keeps the first three events (`finalizeCycleState.js:431-433`). Season, clear, and perfect stay off because `holiday === "none"` is false (`buildCityEvents.js:464`, `:478`, `:483`).

`buildNightLife.js:230-232` sets `art-scene` on First Friday before the sports tests at `:234-237`. A played championship on that week does not set `sports-fever`. The mood pool follows the vibe, so sports-fever rows do not draw. Quiet holidays set no vibe of their own.

**Breaking input.** Cycle-of-year 6, OpenCourtWeek, First Friday, and a non-empty Open Court list. First Friday can take the three carried events. The Open Court names miss the snapshot. The vibe is `art-scene`.

Tags make the arts desk miss the same week. `addEvents_` merges calendar tags, then source tags (`buildCityEvents.js:115`). On that week the calendar tags are `holiday:OpenCourtWeek`, `holidayPriority:oakland`, `firstFriday`. The snapshot keeps three tags (`finalizeCycleState.js:439`). `source:firstFriday` is fourth and is dropped. `scripts/buildArtsSlice.js` does not read evening vibe or city-event tags today (no match for `source:firstFriday`, `evening:`, or `vibe` in that file). Task 10d's search for `source:firstFriday` fails on the week the calendar itself documents. The surviving tag is `firstFriday`.

### F13. Acceptance 6 cannot pass if Task 6 is built as designed — proof

Design 12: `holidayHasOwnEvents_` is true only for a non-empty list, and season (`buildCityEvents.js:464`), clear (`:478`), and perfect (`:483`) run when it is false. The design also loads the 68 names, so the six lists are non-empty. Task 6's own test matches that: own list, and an empty list lets season, clear, and perfect run.

Acceptance 6 says a forced quiet-holiday fire has season-pool events. Once the lists are non-empty, that sentence is the opposite of Design 12. Task 8's bench is two fires, one playoff feed row, one Undocked row, and the Task 9 rows before fire 2. It does not force a quiet holiday. Acceptance 6 is not observed on that pair.

Three other acceptance items cannot fail the break they are aimed at:

- Item 2 does not read city events, so F5 ships and the item still passes.
- Item 3 does not require two hoods, so F9's cross-hood bind is not in the pair (see F9).
- Item 7's negative ("335 and 1166 draw only with `nightclubplayed`") is not produced by a bench week in which that flag is true. The skipped-count half is real only if the preflight parses. Rows 335 and 1166's current cells were not opened.

Item 9 can fail for F8.

### F14. Sharon's rank gains `vibe` and leaves the other new kinds past the cap — desk

`scripts/buildLifestyleSlice.js:32` ranks `nightlife`, `cityEventAttend`, `crowd`, `safety`, `traffic`. `PEOPLE_CAP` is 30 (`:33`). The sort at `:87` is `indexOf + 1 || 99`. A missing kind sorts last. `eveningLines` (`:53`) keeps `source:prevEvening` only.

Design 8 tags mood lines `evening:nightOut`, `dinedOut`, `cityEventAttend`, `watched`, `watchedSports`, or else `vibe`. Task 10a adds `vibe` after `cityEvent`. `nightOut`, `dinedOut`, `watched`, and `watchedSports` stay at 99. `cityEventAttend` is already in the rank.

The existing "spent last night at" line is already `evening:nightOut` (`generateCitizensEvents.js:2133`) and already sorts last. Game-night lines are `source:sports` (`:2716`) and never enter `eveningLines` until something joins that source. L2 ("Sharon's slice ranks them inside the cap") fails for a mood line whose kind is `nightOut`, `dinedOut`, `watched`, or `watchedSports` once 30 higher-ranked people exist.

This is the reporter's packet. It does not change the citizen's night. The plan's cut6 line numbers for this file were not on this checkout. `p131-cut6` was not opened.

### F15. Celeste already receives the TV line; the audience tally does not count a title — desk

`scripts/buildTrendsSlice.js:162` copies world-summary lines matching `Evening media TV`, `Evening media movies`, `Sports broadcast`, or `Streaming trend`. `buildWorldSummary.js:491` prints the TV list. Once UNDOCKED is `tv[0]`, that fact line arrives with no new regex. This file has no `watched (` pattern.

The audience tally at `buildTrendsSlice.js:168-175` counts `Undocked-Audience` tags on LifeHistory. A TV title does not add those tags. L2's "Celeste's tally counts UNDOCKED" is true for the audience tag and is already true for the TV fact line after Design 11, without the regex Task 10b describes. The cut6 file that regex belongs to was not opened.

Blank holder still loads. `loadEventContentLedger.js:437-439` pushes the feed entry with `holder` set to the trimmed cell, including `""`, whenever `target === cycle` and the POPID is non-empty. Design 11 inserts on a non-empty `S.undockedFeedEntries`. A blank holder still puts `UNDOCKED` at `tv[0]` and drops the previous third title (`finalizeCycleState.js:452` keeps three). That is what Design 11 specifies. Phase 7 does not read the feed. The only `undocked` hit under `phase07-evening-media/` is the desk-label string at `mediaRoomIntake.js:582`.

### F16. A bar PlaceId matches Mason's food sector — desk

`scripts/buildFoodSlice.js:36` treats bar, lounge, nightlife, karaoke, pool hall, music venue, and dance club as food. The file does not count citizens by PlaceId today (no `PlaceId` hit except the sector test at `:36` and the filter at `:52`).

**Breaking input, once Task 10 adds a PlaceId diner count.** An existing or new `evening:nightOut` line with `place:<barId>`. The sector regex matches. That citizen is counted as a diner. A closed business that F9 still bound may also be absent from the food list, so the count misses a real visit or includes a bar night. L2's "diners count is non-zero when a restaurant was carried" can pass on bar visits alone.

### F17. Calendar vibes outrank a played game — life, and Acceptance 2 can fail for it

`buildNightLife.js:226-237` sets the vibe in this order: New Year's Eve, Halloween, First Friday, Creation Day, then championship, then playoffs. A played playoff or championship week that is also one of those four days does not set `sports-fever` or `game-night`. The mood PoolKey follows the vibe (Design 7), so the sports-fever and game-night rows do not draw.

**Breaking input.** A feed week with `g > 0` and lens playoffs that falls on a First Friday, including position 6 (F12). Task 2 test (c) and Acceptance 2 say the vibe fires once. On that week the vibe is `art-scene`.

---

## Mass and the 40 cap

These hold.

`balanceContentLedgerPoolWeights_` (`generateCitizensEvents.js:66-105`) gives each eligible PoolKey one equal bucket. One vibe is set per night (`buildNightLife.js:223`, a single assignment), so one mood PoolKey is eligible. It does not take mass from the other keys. When every row in that key has drawn 40 times, those rows stop entering (`:4208`) and the key is absent from the balance. Other keys keep equal shares of whoever remains.

The cap key is `poolKey + '#' + text.slice(0, 40)` (`:522-524`). It is citywide per row per Cycle, checked before the row enters later citizens' pools. Two rows in one PoolKey that share a 40-character head share one cap. The 66 candidate lines were not read past the section headings in `output/antigravity/2026-12-09-moodline-ideas.md`. Whether any two lines inside one vibe share a 40-character head is unverified. The five worked rows in the plan are distinct at 40 characters. No shared head is invented here.

A `$[A-Z_]+` token left after compose returns null (`generateCitizensEvents.js:1681`). The caller `continue`s (`:4547-4549`). A filled value that itself contains `$[A-Z_]+` takes the same path. That composer does not write a raw token into LifeHistory. No second writer of these new slots was found on the compose path.

Dial soft-share math matches the plan. `contentDialTermShare_` (`:1586-1589`) is a 10-point ramp. The traveler tests are `>= 1.15` at `:2112` and `:2244`. The ladder that produces 1.15 at dial 62 is `utilities/citizenMemory.js:69` and `:251-262` (read in this review). The plan's "about 62" is that dial.

---

## What "What the code does today" gets wrong

Quote, then the code.

- Plan, sports-feed paragraph: "`g > 0` means games were played (`sportsWeekRecord.js:107`)." Line 107 is `lens:`. `g: w + l` is line 105. A blank-WeekRecord game row is still "the last game played" (`applySportsSeason.js:351-354`) with `g` at 0 (F1).
- Plan, same paragraph: atmosphere is true only under the override, "where `S.sportsWeek = {}` and `S.sportsSeasonByTeam = {}` (`:39-66`)." `:39-66` assigns `sportsSeasonByTeam = {}` at `:52` and does not assign `sportsWeek`. The empty week object is the init at `:28`, and the early return keeps it. The behavior is what the plan says. The line range is the wrong one.
- Plan, sports prose list: city-event pools are blanked by the atmosphere flag (`buildCityEvents.js:75`, `:445-456`, `:584`). That is true (F5). The open-question sentence that Task 2 opens them is not in Task 2.
- Plan, media packet: "no code reader of `mediaPacket` exists in the repo (grep)." The assignment is `buildMediaPacket.js:405`. A repo-wide grep was not re-run for this write. "No reader" is unverified past that assignment. Section 11 prints no TV and no movies (`:300-316`). That part holds.
- Plan, carry paragraph: C119 vibe `quiet` at volume 10, and carried volume 9–10 against object volume 2–9. `output/carry_forward_c110.json` through `c119` and the matching world summaries were not re-opened. Those numbers are unverified. The two writers are real (`buildNightLife.js:298`, `cityEveningSystems.js:261`).
- Plan, readers: Sharon and Celeste are described with cut6 line numbers. On this checkout Sharon's rank is `scripts/buildLifestyleSlice.js:32` and Celeste copies the TV fact at `scripts/buildTrendsSlice.js:162` with no watched-regex (F14, F15). `p131-cut6` was not opened.

These "today" claims hold against the code that was opened: phase order at `godWorldEngine2.js:838-860` (live) with Phase 8 drift at `:901`; snapshot fields and the absence of a club fact and of weather (`finalizeCycleState.js:405-415`); `eOutAt` hood test versus the unfolded city-event test (`generateCitizensEvents.js:2113` versus `:2249`); PlaceId from `place:` (`:259-270`); atmosphere false on a feed cycle (`applySportsSeason.js:130`) and on an empty cycle (`:151`); dinner's Jack London fallback when zones are empty (`buildEveningFood.js:73`); First Friday TV independent of the holiday test (the First Friday push sits above the season test in `buildEveningMedia.js`); the 40-cap key; equal buckets; Active=no silent; the first-tag whitelist.

`nightsafety` in Design 6 matches the setter at `cityEveningSystems.js:265-281` (calm, normal, cautious, uneasy, tense, festive-crowded, art-walk-energy). The citizen line that tests `celebratory` (`generateCitizensEvents.js:2198`) does not match anything that setter writes. That is current code, not a hole the plan opens. The snapshot default vibe is `'normal'` (`finalizeCycleState.js:409`). The builder sets `'steady'` and never `'normal'` (`buildNightLife.js:223`). Design 6's `nightvibe` enum is the 13 set vibes and does not include `normal`. A carried `normal` fails every `nightvibe=` term. Old snapshots can still say `normal`.

---

## Unverified

Not opened, so not claimed:

- The body of `output/antigravity/2026-12-09-moodline-ideas.md` past the 13 vibe headings. 40-character collisions inside a PoolKey.
- `output/carry_forward_c110.json` through `c119`, the matching world summaries, and `output/beats/LifeHistory_Log.jsonl` (C119 PlaceId blank, one night spot, vibe quiet at volume 10).
- `output/research-build/2026-12-09-ecl-game-lines/apply.js` and the current Weight, Conditions, and Tags of rows 335 and 1166.
- The live Event_Content_Ledger, so the existence of an enum-`|` row (F8).
- Branch `p131-cut6`.
- `docs/research/2026-12-09-grok-adversarial-economy-evening.md`.
- The quiet-holiday name list file (the plan says 68 names are checked).
- `scripts/exportCycleArtifacts.js`, `scripts/buildVoiceWorkspaces.js`, `scripts/buildCyclePacket.js` past the absence of a TV push in the plan's cited section, `buildEveningFamous.js` venue pick, `loadPreviousEvening.js` cap, and the `rowPlaceId_` function body.
- Whether `hopeFactor` / `mediaShift` in `mediaFeedbackEngine.js` moves a dial on a later Cycle. N1's extra season branches in that file (`:480`, `:560`, `:568`, `:626`, `:803`, `:805`, `:1295`, `:1386`, beyond the two ranges N1 cites) were located and not walked into a citizen dial.
- `scripts/buildEveningSlice.js` and `scripts/livedExperiencePacket.js` streaming readers, located in an earlier grep of this review and not re-read for this write.

---

## Verdict

SHIP-WITH-FIXES.

Before build, the plan has to settle: the blank-WeekRecord game row (F1); the last-row lens versus the games' own phase (F2); how `post-season` reaches every `=== "playoffs"` site without pretending no other line changes (F3); the fast-food count (F4); whether Task 2 actually edits `buildCityEvents.js` (F5); the enum-`|` A/B (F8); one shared roll, hood-filtered, for NIGHTSPOT and NIGHTSPOTHOOD, refused when the business is closed (F9); night flags read from the snapshot (F10); `$GAMEBAR` limited to bars moved for that club and still open (F11); First Friday against a quiet holiday, including the tag Kai will search (F12); Acceptance 6 rewritten to the Design 12 test (F13); calendar vibes against a played game in the vibe proof (F17).

F6, F7, F14, F15, and F16 should be named in the plan. They do not by themselves hold the build.
