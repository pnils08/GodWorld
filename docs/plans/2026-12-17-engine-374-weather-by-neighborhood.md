---
title: Weather by Neighborhood Plan
created: 2026-12-17
updated: 2026-12-17
type: plan
tags: [engine, media, active]
sources:
  - docs/archive/for-claude-review/2026-12-04-grok-weather-desk-climate.md — the research (grok), each claim re-checked below
  - phase02-world-state/applyWeatherModel.js — the city draw (PARTS 1-5, untouched) and PART 6 (rebuilt)
  - phase10-persistence/recordCycleWeather.js, scripts/buildEnvironmentSlice.js, scripts/dumpBeatTabs.js
  - Riley_Digest.Weather C100-C120 (live sheet, read-only 2026-12-17) → scripts/fixtures/e374-city-weather-c100-c120.json
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.374"
  - "[[../archive/for-claude-review/2026-12-04-grok-weather-desk-climate]] — the finding this answers"
---

# Weather by Neighborhood Plan

**Builder's words (2026-12-04):** "lets do weather the same way, but part if the issue with weather will be lack of data to cover so this one may require the weather to be tracked more by hood and creating more of a climate for a 2042 version of oakland."

**Goal:** each WeatherZone draws its own week from the city's — its own seasonal band, its own sky, fog that holds week to week — kept per hood per Cycle on a new `Neighborhood_Weather` tab, and handed to Noah Tan's environment slice as facts.

**Rows:** engine.374 · **Owner:** research-build (built in a worktree branch `e374-hood-weather`, not merged)

## The research, checked against the code

| grok claim | Code says | Holds |
|---|---|---|
| Hood temp is the city draw ± a zone sticker of −2…+2°F | `applyWeatherModel.js` PART 6 at d012acd1f: `nhTemp = temp + profile.tempMod`, ±2 more on HEAT/hot weeks | yes |
| Hood fog rolls only when the city front is MARINE / OVERCAST / RAIN | same loop: `rng() < fogChance && (frontState === 'MARINE' \|\| 'OVERCAST' \|\| 'RAIN')` | yes. 520-Cycle bench: 0 clear-front weeks with any hood fog |
| `S.neighborhoodWeather` is never saved | no writer in phase10; `recordCycleWeather_` writes the city row only | yes |
| The slice says "one weather row a Cycle" | `buildEnvironmentSlice.js:10` | yes (changed) |
| The ROLLOUT row's pointer is `docs/for-claude-review/…` | the file is at `docs/archive/for-claude-review/…` | pointer stale |

## Design

- **The city draw is not touched.** PARTS 1-5 (front, temperature, type, humidity, wind, precipitation, impact) and every `S.weather` key are byte-identical; ~50 files read them.
- **Each WeatherZone draws once a Cycle** (`drawZoneWeather_`, a pure function in `applyWeatherModel.js`):
  - **Band.** The zone's own band is the city month's band (`OAKLAND_MONTHLY_CLIMATE`) with its low and high edges moved by `hoodWxLow_<zone>` / `hoodWxHigh_<zone>` (fractions of the band width). The seeds put each band's middle on the zone's authored `tempMod` at the year's mean width (14.8°F). The width carries the zone's character: bay-fog and the waterfront are narrow (the bay moderates them), inland and valley are wide (hot days, sheltered nights).
  - **Temperature.** The city week's place in its band (a z-score) maps to the same place in the zone's band, plus the zone's own share of variation (`hoodWxOwnSpread`, 0.35).
  - **Sky.** The chance of the zone's own fog is its `fogChance` × `hoodWxFogReach` (2.5) × how near the city week is to a marine week. That last term is the sim's own front table: P(front → MARINE) / P(MARINE → MARINE), which is 1 on a MARINE week and 0.29 on a CLEAR one.
  - **Persistence.** A zone that fogged last week holds its fog at the table's MARINE → MARINE persistence (0.42), scaled by its exposure.
  - **Escaping the layer.** A zone that stays out of a city fog week takes the season's CLEAR-front sky.
  - **Temperature under a different sky.** It moves by the model's own MARINE anomaly, 2 + 5 × front strength °F.
  - **Heat label.** "hot" needs the zone at least 6°F (the HEAT front's smallest anomaly) over the city month's top, and a city "hot" week does not stay hot in a zone that sat under that top.
  - **Rain and storms stay citywide.**
- **Hoods.** A hood takes its zone's sky and temperature, ±1°F.
- **Determinism.** Every zone draw is on `ctx.rngFor('hood-weather:C<cycle>:<zone>')` (the `crimeVictimEngine` pattern), so no zone draw touches `ctx.rng`. The one `ctx.rng` draw per hood that the old fog roll took (whenever the city sky was not fog) is still taken under the same condition, now as the hood's ±1°F. Every later draw in the Cycle therefore lands where it did. Proven: 520 chained Cycles, `S.weather` and `ctx.rng.draws` identical to d012acd1f every Cycle, 56 fog city weeks included (test T1).
- **Carry.** `S.hoodWeatherTracking` holds `{ zone: { t, n, f } }`: streak type, streak length and fog flag. It is carried through `finalizeCycleState_` → `previousCycleState.hoodWeatherTracking` (under 400 characters for ten zones). With no carry (the first fire), every zone starts at streak 1 with no fog hold.
- **No hood-keyed table.** Everything keys off `Neighborhood_Map.WeatherZone`. No crisis path: no new `S.weatherEvents`, alert, ripple or mood term comes from a zone (T1).

### Record — new tab `Neighborhood_Weather`

The tab is append-only, one row per canon hood per Cycle (22). Columns: `CycleID · Neighborhood · WeatherZone · Type · Temp · Visibility · Streak · StreakType · Front · Timestamp`.

- **Writer.** `recordNeighborhoodWeather_` in `recordCycleWeather.js` (Phase10-CycleWeather, both entry points) queues an ensure intent (the `Dial_Pulse` pattern) and a batch append. Both sit behind Cycle_Weather's duplicate guard.
- **Setup.** The first fire creates the tab with its header. Nothing is pre-created.
- **Dials.** The 22 `hoodWx*` World_Config rows self-arm through `ensureEngine374Config_` at fire open. A band leaving under 2°F in the narrowest month stops the open by name. A harness or dry run without the sheet reads the seeds (the `transitDials_` contract).

### Reader — Noah Tan

`buildEnvironmentSlice.js` (ENVIRONMENT-SLICE-6) reads `Neighborhood_Weather` soft: no file means no hood facts, and the slice is as today. It gives:

- one fact per hood for this Cycle: `C<N> <Hood> (<zone>): <type> <temp>°F[, visibility v][, n cycles of <kind>]`;
- one fact per hood for its last seven Cycles;
- every hood, ordered by zone then name.

No angle, hook or comparison wording; a test refuses "while / than / warmer / cooler". `dumpBeatTabs.js` dumps the tab (OPTIONAL_TABS).

## What moves once zones differ (reported, not retuned)

Measured on the 520-Cycle chained bench (old = d012acd1f, new = this branch, same seeds), 22 hoods × 520 Cycles = 11,440 hood-weeks.

| Reader | What it does with the hood sky | Old | New |
|---|---|---|---|
| `generateCitizensEvents.js` `weatherV35Pool_` (2243-2283) and `generateGenericCitizenMicroEvent.js` (609-619) | hood fog on a non-fog city week → "fog settled over <hood>" line; hood ≥4°F off the city → warm / cool-pocket line | 45 hood-weeks ≥4°F off; 1,007 hood fog weeks off a non-fog city | 2,669 ≥4°F; 1,543 own fog |
| `applyCityDynamics.js` per-hood pass (1336-1340) | hood fog → tourism ×0.95, traffic ×0.97; hood hot → public spaces ×1.05 | 176 hood "hot" weeks | 87 (cooler zones no longer called hot on a mild-hot week) |
| `applyWeatherModel.js` PART 12 `weatherSummary.hotspots / coolspots / foggyNeighborhoods` (±3°F) → PART 13 heat-wave ripple hood scope | the heat-wave event names its hotspots, or goes citywide when there are none | 180 hood-weeks ≥3°F off | 3,719. Heat-wave events themselves: 1 in both runs (the city streak gates them) |
| PART 11 `S.weatherEventPools.neighborhood` | hood pool lines | — | no live caller of `getNeighborhoodWeatherEvent_` since d012acd1f; inert |
| `cityEveningSystems.js` crowd map | reads the authored WeatherZone label, not the hood sky | — | unchanged |
| World summary / `buildCyclePacket` / Cycle_Weather / Riley_Digest / wakes (`provocationBank`) | city `S.weather` / `S.weatherSummary` sky | — | unchanged (T1) |

The comments at `generateCitizensEvents.js:2268` and `generateGenericCitizenMicroEvent.js:608` ("4°F only at heat-front extremes") are now stale. They are left for whoever owns those files.

Long run, per zone (same bench): own fog weeks a year when the city is not foggy, and the average distance from the city row.

| Zone | own fog weeks a year (city not foggy) | summer vs city | winter vs city |
|---|---|---|---|
| bay-fog | 13.4 | −1.7° | −0.6° |
| waterfront | 9.3 | −2.2° | −0.8° |
| lake | 11.0 | −2.0° | −1.1° |
| urban-core | 3.3 | +1.7° | +1.8° |
| urban-corridor | 6.8 | +0.2° | +0.8° |
| moderate | 8.6 | −1.0° | −0.4° |
| piedmont-edge | 6.4 | −2.4° | −0.9° |
| hills | 5.6 | −3.1° | −2.1° |
| valley | 3.1 | +0.5° | +0.5° |
| inland | 5.0 | +0.6° | +0.9° |

Old model: bay-fog 4.4, inland 2.3 own fog weeks a year. Spread across the city in one week: old median 4°F, p90 4°F; new median 8°F, p90 12°F. Inland minus waterfront in summer: old p90 3°F, new p90 8°F, max 14°F.

## The picture (C113-C120, produced by `node scripts/engine374HoodWeatherPicture.js`)

This takes the city week the engine actually wrote (Riley_Digest.Weather), runs the engine's zone step with the seeded dials and the engine's salted stream, and chains the carry from C100. A hood sits within ±1°F of its zone.

| Where | C113 | C114 | C115 | C116 | C117 | C118 | C119 | C120 |
|---|---|---|---|---|---|---|---|---|
| **City row (what was recorded)** | clear 58° | mild 55° | mild 55° | mild 54° | breeze 59° | breeze 60° | clear 63° | clear 58° |
| bay-fog — West Oakland | clear 57° | mild 56° | mild 55° | mild 53° | breeze 56° | breeze 61° | clear 61° | clear 59° |
| waterfront — Baylight District, Brooklyn, Jack London | fog 52° | mild 54° | mild 54° | mild 54° | breeze 57° | fog 55° | clear 60° | clear 58° |
| lake — Eastlake, Grand Lake, Lake Merritt | clear 57° | fog 51° | mild 54° | mild 54° | breeze 57° | breeze 59° | fog 58° | clear 57° |
| urban-core — Chinatown, Downtown | clear 59° | mild 56° | mild 57° | mild 55° | breeze 61° | breeze 61° | clear 65° | clear 60° |
| urban-corridor — Adams Point, KONO, Uptown | clear 59° | mild 56° | mild 55° | mild 56° | breeze 59° | breeze 60° | clear 63° | clear 60° |
| moderate — Temescal | fog 54° | mild 54° | mild 55° | fog 50° | fog 54° | breeze 60° | clear 63° | fog 55° |
| piedmont-edge — Piedmont Ave | clear 58° | mild 55° | fog 51° | mild 53° | fog 53° | breeze 59° | clear 62° | clear 57° |
| hills — Glenview, Ivy Hill, Rockridge | fog 53° | mild 53° | mild 53° | mild 52° | breeze 57° | fog 54° | clear 61° | clear 54° |
| valley — Dimond, Laurel | clear 58° | mild 54° | mild 55° | mild 54° | breeze 60° | breeze 59° | clear 64° | fog 56° |
| inland — East Oakland, Fruitvale, San Antonio | clear 59° | mild 55° | mild 56° | mild 55° | breeze 60° | breeze 61° | fog 60° | fog 55° |

All eight of these Cycles were CLEAR-front, late-winter / early-spring weeks: the dice gave fog to six zones on and off, but not to West Oakland. Over the long run West Oakland has the most own fog (13.4 weeks a year), so the picture is one draw of a mild stretch, not the shape.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Zone draw, salted streams, kept hood draw, carry (`applyWeatherModel.js`, `finalizeCycleState.js`) | rb | done (branch) |
| 2 | Dials + self-arm (`engine94SheetContract.js` ENGINE374_CONFIG_SEEDS, `ensureEngine374Config_`; `godWorldEngine2.js` open) | rb | done (branch) |
| 3 | Record (`recordCycleWeather.js` `recordNeighborhoodWeather_`); docs: SHEETS_MANIFEST, SCHEMA_HEADERS, SPREADSHEET, auditSheetHeaders + contract test, stub maps | rb | done (branch) |
| 4 | Reader (`buildEnvironmentSlice.js`, `dumpBeatTabs.js`) | rb | done (branch) |
| 5 | Tests: `scripts/engine374HoodWeather.test.js` (25), `scripts/beatSlices.test.js` (+5), `phase09-digest/finalizeCycleState.test.js` (+3) | rb | done (branch) |
| 6 | Sandbox proof: one fire from a live sync, arm a = PROD, arm b = this branch; compare tabs (only Neighborhood_Weather new, World_Config +22 rows; S.weather / Cycle_Weather identical) | es / rb | not started |
| 7 | Builder looks at the picture; the band seeds and fog reach are his to change on World_Config | builder | not started |
| 8 | Deploy, first live fire, `node scripts/regenSchemaHeaders.js`, read Neighborhood_Weather back (22 rows) | rb | not started |

## Acceptance

1. `S.weather` and the `ctx.rng` draw count are unchanged every Cycle. Proven offline by T1 (520 Cycles); still owed on the sandbox (Task 6, Cycle_Weather row identical across arms).
2. After the first fire, Neighborhood_Weather holds 22 rows for the Cycle, and World_Config holds 22 `hoodWx*` rows. Proven by readback (Task 8).
3. Noah's slice for that Cycle carries 22 hood facts plus the recent lines once the tab has history. Proven by `output/cron-compare/environment_slice_c<N>.json`.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| grok weather desk climate | grok | [[../archive/for-claude-review/2026-12-04-grok-weather-desk-climate]] | read-only (checked above) |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | Persisting today's hood object is not the job; zones must draw their own sky and range | grok · rb | grok §Not applicable; PART 6 at d012acd1f |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | The sandbox fire shows no city or later-phase drift beyond the hood-sky readers listed above | rb | Task 6 A/B fire | T1 offline |

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Carry humidity, wind, front and visibility onto the city Cycle_Weather row | grok §Not applicable | a fuller city row | held for builder (not this job) |
| N2 | Season in the zone's fog chance (the city's Summer MARINE tweak, `applySeasonalTweaks_`, is an inner closure; the zone reads the raw table) | rb | summer bay fog stronger | parked (would hoist city code) |

## Open questions

- None for the build. The band seeds and fog reach are provisional World_Config values. The ROLLOUT row says the climate ranges are the builder's; the picture is the one to show.

## Changelog

- 2026-12-17 (research-build, worktree e374-hood-weather) — Created; built on branch, tests offline, picture from recorded C113-C120. Not merged, not deployed.
