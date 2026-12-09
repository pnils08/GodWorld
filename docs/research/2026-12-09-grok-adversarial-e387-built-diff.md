# grok adversarial review — engine.387 built diff, Tasks 1–6

**Verdict: SHIP-WITH-FIXES**

Worktree `/root/gw-e387`, branch `e387-night`, base `5ba1a017b`, HEAD `3c1735d4d`. Nine commits, `395889f86` through `3c1735d4d`. Not on main, not deployed. Read-only on the repo except this file. The wiring card was not run: the brief allows one output file and no network or sheet-writing script.

One fix before this is clean. The older last-night visit lines still name a carried place that is not open this Cycle, and this diff now stamps that place's id on the citizen's row. The played-phase law, the live-fire dials, the quiet-holiday draws, and the snapshot's fail-closed club flags hold. The Node suites listed at the bottom passed.

## Finding — a last-night line names a closing business

**Life.** Changes the sentence a citizen keeps and the PlaceId on that row.

`phase05-citizens/generateCitizensEvents.js:2276-2289` (`eOutAt`) and `:2290-2297` (the sighting) read `previousEvening` restaurants, fast food, night spots, and `famousSeen`. They never look at `S.bizOpenIds`. `eTags` at `:2270-2274` adds `biz:<id>` and `place:<id>` whenever the carried place has a `bizId`. `lifeLogEdgeCells_` at `:259-270` writes PlaceId from the first `place:` tag.

Input: last Cycle's snapshot carries `{ name: "Shuttered Club", neighborhood: "Jack London", bizId: "BIZ-9" }` on `nightSpots` (or the same shape on `restaurants` / `fastFood` / `famousSeen`), and this Cycle's `S.bizOpenIds` has no `BIZ-9`. A Jack London resident can draw:

- `spent last night at Shuttered Club`
- `had dinner at Shuttered Club last night`
- `grabbed a late bite at Shuttered Club last night`
- `saw <person> at <venue> last night` (home hood only; the venue name is the carried string)

A traveler (out-and-about at or above 1.15) can draw `made the trip to Shuttered Club in Jack London last night`, `went over to Shuttered Club in Jack London for dinner last night`, or `ended up at Shuttered Club in Jack London for a late bite last night`. PlaceId on the row is `BIZ-9`.

The new slots refuse that id. `nightSlotCands_` `open` at `:1633` and the place filter at `:1657` drop a spot or restaurant whose id is absent from `S.bizOpenIds`. `gameBarCands_` does the same at `:1609`. Fast food has no new slot: `$RESTAURANT` reads `prev.restaurants` only (`:1674`), so a closing fast-food place is nameable only on this old path. Sightings are the same: home-hood only, `place:` if `bizId` is set, no open check.

`scripts/contentLedgerCompose.test.js` puts Shuttered Club (`BIZ-9`) on the snapshot (`:827`) and leaves it out of `OPEN` (`:832`). The assert at `:902` ("a spot not in S.bizOpenIds is never bound") passed, 140/140. Those trials also load night-slot rows at weight 400 against this pool's 2.0, so the old line can lose the draw and the assert still passes. The empty-ledger check at `:941-944` asserts that `spent last night at Harbor Tap` carries `place:BIZ-1`. Harbor Tap is in `OPEN`. Nothing asserts that Shuttered Club is withheld.

## 1. Trick code and the Maker override

The override path `sportsAtmosphereEnabled === true` returns `S.sportsSeason` unchanged (`utilities/sportsWeekRecord.js:350-351`). `eveningClubNight_` (`phase09-digest/finalizeCycleState.js:408-418`) then records both clubs `played: false`, because the override week is `{}`. `snapshot.nightClubPhase` is still the maker word (`:505`). `phase09-digest/finalizeCycleState.test.js:255-257` pins that pair.

`scripts/fixtures/sportsPlayedPhase.override.json` is the Task 2 golden. `scripts/sportsPlayedPhase.test.js` case 6 compares texture, hooks, seeds, nightlife, food, media, packet, and city events to it. That run does not call `generateCitizensEvents_`, `snapshotEveningForCarryForward_`, or `buildEveningFamous_`. No Task 4–6 test sets `sportsAtmosphereEnabled`. Under the flag `S.sportsWeek` is `{}`, so same-house bars, game night, `$GAMEBAR`, and `clubNight.played` are the empty path by construction. A later row gated only on `nightclubphase=<maker word>` would match a maker week in which nobody played. The plan's mood rows also require `nightclubplayed`, which is false on that week. Those rows are Task 9 and are not in this diff. Latent. Not a hold.

`eveningSameHouse.test.js:220` checks that `godWorldEngine2.js` contains the text `ensureEngine387Config_(ss)`. That is a source-text check. It does not execute dry-run or replay. See item 5.

## 2. The other life-line slots

Checked against the code and `contentLedgerCompose.test.js` (passed):

- `$NIGHTSPOT` / `$NIGHTSPOTHOOD` share one pick (`:4717-4728`). A line that names the spot gets `place:` and `nh:`. A `$NIGHTSPOTHOOD`-only line gets `nh:` and no `place:` (`:4764-4767`). The compose test drew 66 hood-only lines and 71 paired lines.
- `$RESTAURANT` gets `place:` when the restaurant has a bizId (`:4768-4770`). The candidate must be open.
- `$CITYEVENT` / `$CITYEVENTHOOD` share one pick, tag `nh:`, and do not tag `place:` (`:4772`). City events are not run through `bizOpenIds`.
- `$SHOW`, `$HOTSPOT`, `$HOMEHOOD`, `$BROADCAST` do not tag `place:`. `$GAMEBAR` always tags `place:` (`:4773`) and is offered only for a moved, named, open, club-matched bar. `gameNightFans.test.js` items 17–23 passed, including a closing bar and a club with `g === 0`.
- `nightclubplayed` and the per-club flags read `previousEvening.clubNight`, not this Cycle's `S.sportsWeek` (`:760-768`, `:4356-4364`). The compose test flips the week and the snapshot in opposite directions and the line follows the snapshot.

Game-night prose (`:2850-2924`) is written for every club with `g > 0` whose first feed row with `game` in `eventType` has a signed bucket. The words do not name the club. The tag is `club:<club>`. A neutral bucket pushes no line (`gameNightBucket_` at `phase05-citizens/applyGameNightMoments.js:108-112`: no streak and no mood is `neutral`). `gameNightFans.test.js` item 15: a neutral A's row first, beside a signed Oaks night, writes only Oaks lines. Item 16: a neutral night alone writes nothing and sends no ripple. A leading game row that does carry a streak speaks for that club even when a later row is the WeekRecord mark. Design 10 names the first game row on purpose. Preflight (`scripts/preflightInputCheck.js:71-82`) names a `game-result` whose club has no mark at all. A trailing blank beside a mark is not named (`sportsPlayedPhase.test.js` case 13, passed). That is silence or the first row's words, not a line for a club that did not play.

## 3. The played phase

`deriveSportsWeekFromFeed_` (`phase02-world-state/applySportsSeason.js:361-364`) sets `gamePhase` only when `weekGames > 0` and `SeasonType` is non-blank. The depth compare uses `canonicalSportsPhase_` first (`:568-577`). An unknown word is logged and returned as `off-season` before the compare, so `SPORTS_PHASE_DEPTH_[x]` is defined (0 through 6, `:555-566`) and the compare is not NaN.

What that input actually does, and the test does not cover it: a marked game whose only SeasonType is garbage gets `gamePhase` `off-season`, `gameDepth` 0. `playedClubPhase_` (`utilities/sportsWeekRecord.js:350-362`) treats a truthy phase at depth 0 as a win over the start value `-1`, so the helper returns `off-season`. A blank SeasonType on a marked row adds nothing (case 10, passed): `gamePhase` stays `''` and the helper returns `''`. Both keep phase-gated prose quiet (`off-season` and `''` miss championship / playoffs / late-season). Both still have `g > 0`, so game-night lines can fire. Next Cycle, `nightclubplayed` is true in both cases. `nightclubphase` is the enum word `off-season` for the garbage row and null for the blank (`:769`, empty string is treated as absent). Task 9 rows are not in this diff.

Folded rows keep `weekGames` (`applySportsSeason.js:310-312`) and can set the phase. Two clubs at different depths: the greater `gameDepth` wins (case 5, championship over preseason, passed). `post-season` is stored on the week and returned by the helper as `playoffs` (`:361`, `:416`). Case 7 passed.

Equal depth is first-key-wins: the compare is strict `>` (`applySportsSeason.js:363`, `sportsWeekRecord.js:359`). `early-season` and `regular-season` are both depth 2. `getSportsPhase_` (`applyStorySeeds.js:564-572`) maps `regular-season` to `in-season` (a seed, `:742-745`) and does not list `early-season`, `mid-season`, or `spring-training`, so those words fall through to `off-season` and write no sports seed. A played `mid-season` week (depth 3) therefore beats a played `regular-season` week and then writes no seed, while the regular-season week alone writes one. That is the ladder the plan told the sites to keep. It changes a story seed, not a LifeHistory line. Not a separate fix.

Sites that call `playedClubPhase_`: `buildCityEvents.js:164` (override keeps `S.sportsSeason || "off-season"`, otherwise the helper), `buildNightLife.js:74`, `buildEveningFood.js:67`, `buildEveningMedia.js:66`, `buildMediaPacket.js:94`, `textureTriggers.js:62`, `storyHook.js:94`, `applyStorySeeds.js:272`, `finalizeCycleState.js:505`. Cases 1–13 of `sportsPlayedPhase.test.js` passed through the real site functions (47/47), including blank SeasonType, two clubs, a folded row, and the override golden.

## 4. Rng and the dials at 0

No `Math.random()` in the changed draw paths. `buildEveningMedia.js` picks with `rng`. `generateCitizensEvents.js` night binding uses `roll()` (`:4723`).

`eveningSameHouseSlots` 0 with moved ids reproduces the pre-same-house spots, dinners, and fast food. `eveningSameHouseDraw_` (`buildEveningFood.js:322-326`) takes the plain `weightedDrawWithoutReplacement_` when the dial is 0 or no candidate is reserved, and it does not read the dial when nothing is reserved. `eveningSameHouse.test.js` compares those three lists to `scripts/fixtures/eveningSameHouse.plain.json`, captured from `57bd029df`, across 10 seeds. Passed. When the dial is on, the reserved draw plus the rest draw consume one `rng()` per pick, the same count as one draw of `count`, so later phases do not move by an extra call. Which places are chosen changes. That is the feature.

`eveningUndockedOnTv` 0 does not draw and does not unshift. `buildEveningMedia.js:412-416` runs after the TV picks. `eveningSlate.test.js`: dial 0 with the show airing matches a Cycle with no show, including the carried titles. Passed.

Sighting venues do not follow the dial. `buildEveningFamous.js:499` uses `movedVenuesByHood` first and never reads `eveningSameHouseSlots`. Either path calls `rng()` once (`:502`). The list is shorter when the hood has a moved id, so the venue changes and can carry `gameWeek` (`:504`) while the dial is 0. Design 9 asks for that preference and does not gate it. The dial-0 assert (`eveningSameHouse.test.js:115-119`) does not include sightings. Not a fix against the plan. It is the limit of "dial 0 reproduces the pre-task draw."

The quiet-holiday reserved draw is one weighted pick plus `count - 1` (`buildCityEvents.js:746-749`). That is the same number of `rng()` calls as one sample of `count`. The count coin-flip at `:692` runs on both paths.

Task 1 removed the streaming picks inside `buildEveningMedia.js` on every night. Dial 0 does not put them back. The stream is `S.streamingTrend || '(none)'` (`:425`). `eveningOneVolume.test.js` passed, including "(none)" printing no citizen line and no world-summary value.

The Task 3 `roll()` runs only when the drawn row has `nightCands` (`:4719`). No night-slot row exists on the ledger until Task 9, so a current Cycle does not take that draw. Design 13 said Task 3 consumes no rng. The roll is in the diff and dormant.

## 5. Where the dials are seeded and read

Seeded in `ENGINE387_CONFIG_SEEDS` (`phase01-config/engine94SheetContract.js:578-581`): `eveningSameHouseSlots` default 1, whole number 0–4; `eveningUndockedOnTv` default 1, 0 or 1. `ensureEngine387Config_` (`:583-595`) writes missing rows and throws on a sheet value outside range. The only call is `phase01-config/godWorldEngine2.js:610`, inside `runWorldCycleLocked_`, before `loadConfig_` (`:1023-1039`). `loadConfig_` turns a numeric string into a number (`parseFloat`), so a sheet `1` arrives as `1`. An empty cell stays `''`.

Read: `eveningSameHouseSlots_` (`buildEveningFood.js:306-312`) throws unless the value is a whole number 0–4. Called from `eveningSameHouseDraw_` only when a moved id meets a candidate (`:325`). `eveningUndockedOnTv_` (`buildEveningMedia.js:447-452`) accepts `0`, `1`, `'0'`, `'1'` and throws otherwise, and only when `S.undockedFeedEntries` is non-empty (`:412`). A quiet night with no moved candidate and no aired row does not read either key. Tests for missing key, `5`, `2`, and the string `'1'` passed in `eveningSameHouse.test.js` and `eveningSlate.test.js`. A sheet `0` is kept (`inspectEngine94Config_`, same test).

The other two full-phase entries do not seed. `runDryRunCycle` (`godWorldEngine2.js:2232`) and `replayCycle` (`:2342`) call `runCyclePhases_` (`:2369`), which `loadConfig_`s whatever is already on World_Config (`:2378`) and does not call `ensureEngine387Config_`. Before any live fire has written the rows, a dry-run or a replay throws by name on a night that has a reserved candidate or an aired show. After a live fire, `loadConfig_` sees the seeded numbers. This is the same place the other `ensure*` calls live. It does not write a citizen's week: dry-run and replay do not save the evening snapshot (`finalizeCycleState.js:529`).

Checkpoint resume does not re-seed and does not re-read the dials. `resumeCore_` (`phase10-persistence/cycleCheckpoint.js:466-551`) restores `payload.config` (`:491`) and runs the Phase 10 executor and Phase 11 only. `checkpointGate_` sits at `godWorldEngine2.js:967`, after the locked runner has already called ensure and `loadConfig_`. A checkpoint from a fire of this code has the keys. A resume of an older checkpoint lacks them and does not throw, because the evening phases do not run again. The next live fire seeds the sheet.

## 6. Quiet holidays

`QUIET_HOLIDAY_EVENTS` (`buildCityEvents.js:44`) has six non-empty lists. The holiday test counted 68 names, each hood on Neighborhood_Map. `holidayHasOwnEvents_` (`:518-522`) is true only for a non-empty list. Season, clear, and perfect pools run only when it is false (`:577`, `:591`, `:596`). Passed for all six positions across seeds 1–40, and for the older named holidays at 7, 15, 19, 25, 44, 47, 51, 52, and 1.

`S.holiday` is the name key (`getSimHoliday_`, `phase02-world-state/getSimHoliday.js:26-27`), which is what `QUIET_HOLIDAY_POOL` (`buildCityEvents.js:507-514`) keys on. First Friday is `cycleOfYear % 4 === 2` (`getSimHoliday.js:45-46`). Positions 6, 26, and 38 are First Fridays and quiet holidays. The reserved draw (`buildCityEvents.js:742-749`) takes its first event from the holiday's own pool (`ownTag` is `pool:<Holiday>`, the constant's second tag, not the merged calendar tags). The test at rng `0.999` and across 30 seeds says the first event is the holiday's, and a First Friday event is still drawn. Positions 12 (Spring Equinox), 27 (Second Dawn), and 33 (Back to School) are not First Fridays. They enter the weighted pool only. They still skip season, clear, and perfect. That is the calendar the plan describes. No position in 6 / 26 / 38 skips the reserved draw while `S.holiday` is the name and `S.isFirstFriday` comes from that helper.

`source:` is first on the carried tags, not on the live `cityEventDetails`. `addEvents_` merges calendar tags in front of the source tags (`:201-204`), so a live holiday event starts `holiday:<name>`, then priority, then `firstFriday` on that week, then `source:holiday`. `eveningCarryEventTags_` (`finalizeCycleState.js:391-400`) reorders to `source:*`, then `pool:*`, then the rest, and keeps 3. The holiday test and `finalizeCycleState.test.js:262-269` both passed on that carry, including `source:firstFriday` on a carried First Friday event. Nothing in this diff reads the live tag order for the next Cycle. The snapshot is the one that crosses.

An empty own-list lets season, clear, and perfect run, and the count stays at least a none week's floor of 3. The test forces that by assigning `QUIET_HOLIDAY_EVENTS.SpringEquinox = []` in the sandbox. No shipped holiday has an empty list.

## 7. Snapshot

`eveningClubNight_` always emits both clubs (`finalizeCycleState.js:408-418`). `played` is `g > 0`. `phase` is `gamePhase`, with `post-season` stored as `playoffs`. `nightClubPhase` is `playedClubPhase_(S)` (`:505`). `gameWeek: true` is copied onto carried places and omitted otherwise (`eveningCarryPlaces_`, `:384`). Caps already on the blob: night spots 3, restaurants 3, fast food 1, city events 3, tv 3, movies 2, sightings 3, top crowds 4 (`:451-517`). The new pieces are two small club objects, one phase string, and a boolean on the carried places the game week moved.

The 9KB limit is the PropertiesService write in `saveCarryForwardBlob_` (`phase01-config/loadPreviousEvening.js:125-141`). On a throw the prop is deleted and the sheet ring is still written (cells of 49,900). This review did not measure a live `PREV_EVENING_JSON`. The "under 9KB" assert in `finalizeCycleState.test.js` is the cycle-state blob, not the evening blob.

An old snapshot with no `clubNight` makes `nightclubplayed`, `nightasplayed`, and `nightoaksplayed` null (`generateCitizensEvents.js:760-768`). `evalContentConditions_` treats a flag as failed when the scope is falsy (`:1712`). A `nightclubplayed` row does not fire. `contentLedgerCompose.test.js` deletes `clubNight` and `nightClubPhase` and asserts the night-flag rows never draw. Passed. `played: false` on an object that is present is boolean false and also fails. Passed. An empty `nightClubPhase` is null (`:769`). Resume does not rebuild this snapshot (item 5).

`famousSeen` (`:489-497`) carries name, hood, venue name, and bizId. It does not carry the sighting's `gameWeek` flag. The place lists do. Task 10 reads `gameWeek` off the carried places. Not a life line.

## 8. What the tasks name, and what the diff adds

Done, and covered by a passing test: one volume (`cityEveningSystems.js` no longer assigns `S.nightlifeVolume`; `buildNightLife.js:302` does; CitySystems keeps `volumeScore`); one stream; vibe lines only for vibes the night sets (`eveningOneVolume.test.js`, and `retiredNoCoworkers.test.js` 5/5); feed-true phase at the sites in item 3; preflight warning for an unmarked `game-result`; ECL fields and `|` alternatives (`contentLedgerLoader.test.js` 46/46, empty alternative and `nightvibe=normal` fail closed); night slots and snapshot club facts; same house for spots and dinners, open-id filter, dial 0; per-club game night, mass split, two ripple rows through the real `recordRipple_` (`gameNightFans.test.js` item 24); `$GAMEBAR`; UNDOCKED at `tv[0]` inside the three carried titles, blank holder included, dial 0 leaves the slate; six quiet-holiday lists and the First Friday reserved draw. `buildMediaPacket.js` changes only the played-phase read (Task 2). It does not add a slate field (Task 6 said not to). `buildWorldSummary.js:491` prints `(none)` as an em dash. It does not add the Task 10 `(game week)` suffix.

The Task 1 sentence that names `mediaFeedbackEngine`, `deriveDemographicDrift`, `generateGenericCitizenMicroEvent`, `recordMediaLedger`, and `recordWorldEventsv25` is a list of readers that already move when the one volume or the one stream changes. This diff does not edit the last four. `eveningOneVolume.test.js` ran `mediaFeedbackEngine_` on a `breaking-news loop` trend and saw the anxiety step. The other four files were not opened.

Harness-only edits, no new citizen behavior: `hoodBlindTables.test.js`, `hoodIdentityRemainder.test.js`, `storyHookCarryEnrichment.test.js`, and `storyHookRouting.test.js` load `sportsWeekRecord.js` because the phase hook now calls `playedClubPhase_`. `sportsWeekCity.test.js` loads `buildEveningFood.js` before the sighting builder because the venue index moved there. `storyHookRouting.test.js` now passes a played `sportsWeek` into the phase-hook case. Routing suite 26/26 passed. Carry-enrichment 18/18. Hood-identity remainder 38/38.

## Unverified

- Wiring card. Not run.
- Byte length of a live `PREV_EVENING_JSON` after `clubNight`, `nightClubPhase`, and `gameWeek`.
- These Task 2 suites, named and not run here: `sportsSeasonPhase.test.js`, `sportsWeekRecord` suite, `applySportsSeasonTeamCompatibility`, `gameNightMoments.test.js`. Also not run: `hoodBlindTables.test.js`, `sportsWeekCity.test.js`.
- `deriveDemographicDrift.js`, `generateGenericCitizenMicroEvent.js`, `recordMediaLedger.js`, `recordWorldEventsv25.js` were not opened.
- `recordRipple_` was not read line by line. Item 24 called the real writer and queued two `game-night-texture` rows.
- The assignment that builds `citizenHood` (the parent hood `nightWho.home` uses at `:4368`) was not traced. The older city-event fan-out at `:2405` still matches the raw Neighborhood cell. That mismatch is older than this diff.

## Tests run in `/root/gw-e387`

| Suite | Result |
|---|---|
| `scripts/sportsPlayedPhase.test.js` | 47/47 |
| `scripts/eveningSameHouse.test.js` | 30/30 |
| `scripts/eveningSlate.test.js` | 15/15 |
| `scripts/eveningOneVolume.test.js` | 18/18 |
| `scripts/contentLedgerLoader.test.js` | 46/46 |
| `scripts/contentLedgerCompose.test.js` | 140/140 |
| `scripts/gameNightFans.test.js` | 24/24 |
| `scripts/simHolidayCalendar.test.js` | 18/18 |
| `phase09-digest/finalizeCycleState.test.js` | all pass |
| `scripts/storyHookRouting.test.js` | 26/26 |
| `scripts/storyHookCarryEnrichment.test.js` | 18/18 |
| `scripts/hoodIdentityRemainder.test.js` | 38/38 |
| `scripts/retiredNoCoworkers.test.js` | 5/5 |
