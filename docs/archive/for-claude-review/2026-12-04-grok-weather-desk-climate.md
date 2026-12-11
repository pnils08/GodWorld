---
title: Weather desk climate — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, engine, active]
sources:
  - builder 2026-12-04 — weather the same way; the gap is lack of data, weather tracked by hood, a climate for a 2042 Oakland
  - output/beats/Cycle_Weather.jsonl — C103–C118
  - output/beats/Neighborhood_Map.jsonl — WeatherZone on 22 hoods
  - output/cron-compare/environment_slice_c118.json
  - output/world_summary_c118.md — header weather line
  - output/neighborhood_texture_c118.md
  - output/beats/LifeHistory_Log.jsonl — C118 lines the slice treated as weather
  - scripts/buildEnvironmentSlice.js
  - scripts/buildWorldSummary.js — formatWeatherLine
  - phase02-world-state/applyWeatherModel.js
  - phase10-persistence/recordCycleWeather.js
  - phase05-citizens/generateCitizensEvents.js — weatherV35Pool_
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — the lives finding; weather is the next beat"
  - "[[../plans/BACKLOG]] §27.8 — earlier note that per-hood weather is generated"
  - "[[../plans/2026-10-10-engine-214-mood-per-hood]] — WeatherZone fronts, already shipped as mood math"
---

# Weather desk climate — research

**What this addresses:** Noah Tan's weather desk, read the same way as the lives desk. Sports can put a player in a game because the note is the scene. Lives can be fixed by carrying rows the record already stores. Weather cannot. The week does not have a sky by neighborhood to carry.

**Builder's words (2026-12-04):** "lets do weather the same way, but part if the issue with weather will be lack of data to cover so this one may require the weather to be tracked more by hood and creating more of a climate for a 2042 version of oakland."

## Extraction

**The desk's whole week is one city sentence.** C118's slice fact is: breeze, 60°F, impact 1.02, comfort 0.7, mood energized, 8 cycles of clear. The seven cycles before it are the same sky: mild or clear or breeze, 48–59°F, no advisory, no alert (`Cycle_Weather.jsonl` C111–C118). The slice header says so on purpose: one weather row a cycle, no air quality, no rain total, no tide (`scripts/buildEnvironmentSlice.js:10`). The story's hood is null. C114 through C117 the assignment was that same clear run, one degree at a time.

**The city model computes more than the row keeps, and still only for the city.** `applyWeatherModel_` writes humidity, wind speed and direction, precipitation, a front, and visibility onto `S.weather` (`phase02-world-state/applyWeatherModel.js:545–561`). `recordCycleWeather_` then saves type, temp, impact, comfort, mood, alerts, and the streak (`phase10-persistence/recordCycleWeather.js:89–102`). Humidity, wind, the front, and visibility never get a column. The world summary still prints them, because it reads the richer object: C118's header is "60°F breeze, NW 8 mph, clear (frontState CLEAR), humidity 53, visibility 10" (`output/world_summary_c118.md:3`, `scripts/buildWorldSummary.js:93–103`). The desk does not read that line. It reads the sheet. Passing the summary's extra city fields onto the sheet would fatten one sentence. It would not make a climate.

**A hood sky is computed and then thrown away, and on a clear week it cannot differ.** Every hood on the map has a WeatherZone. The live map has 22 hoods in 10 zones: urban-core (Chinatown, Downtown), urban-corridor (Adams Point, KONO, Uptown), waterfront (Baylight, Brooklyn, Jack London), bay-fog (West Oakland only), lake (Eastlake, Grand Lake, Lake Merritt), inland (East Oakland, Fruitvale, San Antonio), hills (Glenview, Ivy Hill, Rockridge), valley (Dimond, Laurel), piedmont-edge (Piedmont Ave), moderate (Temescal). A zone shifts the city temperature by −2 to +2°F and carries a fog chance (`applyWeatherModel.js:28–39`, `:567–600`). The fog chance is rolled only when the city's front is already marine, overcast, or rain (`:581`). On the eight-cycle clear run it does not roll. West Oakland is the fog corridor and still gets the city's breeze.

The lines that would tell a citizen their hood was different require a gap the sticker cannot make. A hotspot or cool spot in the summary needs 3 degrees (`:1000–1011`). A life line needs 4 (`phase05-citizens/generateCitizensEvents.js:2028–2044`, and that comment already says the 4-degree gap happens only at heat-front extremes). A clear week produces 22 copies of the city sky, a degree or two apart, and no sentence. `S.neighborhoodWeather` is not written to a sheet. `recordCycleWeather_` does not mention it. Nothing in the beat dump is a hood weather row.

**What the desk uses instead is not the week's weather.** The slice adds any life line whose text matches a weather word (`buildEnvironmentSlice.js:29`, `:86–90`). C118's people include Henry Rivas, West Oakland, "watched the fog roll over the port cranes from their front window." That row is a neighborhood library line (`source:neighborhood`), not a weather draw, in a week the city record calls clear. The same list includes "felt energy from seasonal change" on several people in several hoods, a walk around the lake put on a West Oakland resident, and a sentence about the UNDOCKED board that merely contains the word weather. The neighborhood texture file contributes one line, and it matches because it says "in the air." The interview then gets the person, not the sky. Lila Patty's C118 packet was her profile line and the calendar. The 60°F and the eight clear cycles were not in it.

**A 2042 climate is a different object from this sticker.** The monthly table is one band for the whole city (`OAKLAND_MONTHLY_CLIMATE`, `applyWeatherModel.js:64–77`: January 46–58°F through August 59–75°F). Every hood samples that band, then adds the zone sticker. Saving today's `neighborhoodWeather` would give the desk a table of the same breeze. A climate by hood means each zone draws its own sky and its own range, and the result is kept the way `Cycle_Weather` keeps the city: type, temperature, and the front, per hood, per cycle, so a clear inland week can sit next to fog on the bay and the desk can say which. The 2042 numbers in that table are the builder's. This note does not set them.

BACKLOG §27.8 already said per-hood weather is generated and listed traditions, shop trade, and multi-cycle rain as the missing depth. The generation is real. It is one city draw. The desk's lack of something to cover is that draw having nowhere to be different, and nowhere to be kept.

## Not applicable / hazard

- Do not hand the desk the current per-hood object and call it a climate. On a clear week it is the city sky plus a degree or two, and the "this hood differs" lines cannot fire.
- Do not fill a 2042 table from a real city's climate. The engine's monthly band is already one city range. Replacing it is a builder call.
- Do not treat the keyword people as the weather. A library line that says fog on a clear week is a false scene. Stopping that is a slice fix. It does not create weather to cover.
- Copying humidity, wind, and the front from the summary header onto the city row is worth doing and is not this finding. The week would still be one sky.
- `applyWeatherModel.js` and `recordCycleWeather.js` are engine substrate. This note proposes. It does not change them.
- Weather zones already drive mood and foot-traffic math (engine.214). That math can stay. It is not a record a reporter can read.

## Verdict

**Verdict:** adopt — keep a sky per hood, each zone with its own range and its own chance of a different sky, and let the weather desk read that record. The 2042 ranges are the builder's to set. Carrying today's sticker through would still be one breeze in every neighborhood.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 weather desk against the one city row and the hood sticker that is not kept.
