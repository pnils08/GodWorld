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

**Basis:** ROLLOUT engine.374 and the grok research it points at (below). No quoted ruling is recorded here.

**Goal:** each WeatherZone draws its own week from the city's — its own seasonal band, its own sky, fog that holds week to week — kept per hood per Cycle on a new `Neighborhood_Weather` tab, and handed to Noah Tan's environment slice as facts.

**Rows:** engine.374 · **Owner:** research-build (built in a worktree branch `e374-hood-weather`, not merged)

## The research, checked against the code

| grok claim | Code says | Holds |
|---|---|---|
| Hood temp is the city draw ± a zone sticker of −2…+2°F | `applyWeatherModel.js` PART 6 at d012acd1f: `nhTemp = temp + profile.tempMod`, ±2 more on HEAT/hot weeks | yes |
| Hood fog rolls only when the city front is MARINE / OVERCAST / RAIN | same loop: `rng() < fogChance && (frontState === 'MARINE' \|\| 'OVERCAST' \|\| 'RAIN')` | yes. 520-Cycle bench (old run): 0 clear-front weeks with any hood fog |
| `S.neighborhoodWeather` is never saved | no writer in phase10; `recordCycleWeather_` writes the city row only | yes |
| The slice says "one weather row a Cycle" | `buildEnvironmentSlice.js:10` | yes (changed) |
| The ROLLOUT row's pointer is `docs/for-claude-review/…` | the file is at `docs/archive/for-claude-review/…` | pointer stale |

## Design

- **The city draw is not touched.** PARTS 1-5 (front, temperature, type, humidity, wind, precipitation, impact) and every `S.weather` key are byte-identical; ~50 files read them.
- **Each WeatherZone draws once a Cycle** (`drawZoneWeather_`, a pure function in `applyWeatherModel.js`):
  - **Band.** The zone's own band is the city month's band (`OAKLAND_MONTHLY_CLIMATE`) with its low and high edges moved by `hoodWxLow_<zone>` / `hoodWxHigh_<zone>` (fractions of the band width). The seeds put each band's middle on the zone's authored `tempMod` at the year's mean width (14.8°F). The width carries the zone's character: bay-fog and the waterfront are narrow (the bay moderates them), inland and valley are wide (hot days, sheltered nights).
  - **Temperature.** The city week's place in its band (a z-score, unclamped, so a HEAT or COLD front reaches the zones in full) maps to the same place in the zone's band, plus the zone's own share of variation (`hoodWxOwnSpread`, 0.35).
  - **Sky.** The chance of the zone's own fog is its `fogChance` × `hoodWxFogReach` (2.5) × how near the city week is to a marine week. That last term is the sim's own front table: P(front → MARINE) / P(MARINE → MARINE), which is 1 on a MARINE week and 0.29 on a CLEAR one. All zones test that chance against **one marine roll per Cycle** (`ctx.rngFor('hood-weather:C<cycle>:marine')`), so the layer comes in as far as it comes: a less exposed zone fogs only where the more exposed ones do too, unless it is holding last week's fog.
  - **Persistence.** A zone that fogged last week holds its fog at the table's MARINE → MARINE persistence (0.42), scaled by its exposure.
  - **Escaping the layer.** A zone that stays out of a city fog week takes the season's CLEAR-front sky.
  - **Temperature under a different sky.** It moves by the model's own MARINE anomaly, 2 + 5 × front strength °F.
  - **Heat label.** "hot" needs the zone at least 6°F (the HEAT front's smallest anomaly) over the city month's top, and a city "hot" week does not stay hot in a zone that sat under that top.
  - **Rain and storms stay citywide.**
- **Hoods.** A hood takes its zone's sky and temperature, ±1°F.
- **Determinism.** Every zone draw is on `ctx.rngFor('hood-weather:C<cycle>:<zone>')` (the `crimeVictimEngine` pattern), so no zone draw touches `ctx.rng`. The one `ctx.rng` draw per hood that the old fog roll took (whenever the city sky was not fog) is still taken under the same condition, now as the hood's ±1°F. So `S.weather` and every draw through Phase2-Weather land where they did. Later draws do not: the Phase 4/5 citizen pools read `S.neighborhoodWeather`, and where a hood now differs from the city (fog, a 4°F gap) the pool changes and so do the picks after it (agy F2, 2026-12-17; accepted, it is the point). Proven for the weather phase: 520 chained Cycles, `S.weather` and `ctx.rng.draws` identical to d012acd1f every Cycle, 59 fog city weeks included (test T1; `E374_STATS=1` prints the count).
- **Carry.** `S.hoodWeatherTracking` holds `{ zone: { t, n, f } }`: streak type, streak length and fog flag. It is carried through `finalizeCycleState_` → `previousCycleState.hoodWeatherTracking` (under 400 characters for ten zones). The live PREV_CYCLE_STATE_JSON is already 21,704 characters at C120 (Carry_Forward_Store, read 2026-12-17): over the 9KB property, so the ring row carries it today; +400 leaves it far under the 50,000-character cell. With no carry (the first fire), every zone starts at streak 1 with no fog hold.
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

Measured on the 520-Cycle chained bench (`E374_STATS=1 node scripts/engine374HoodWeather.test.js`; old = d012acd1f, new = this branch, same seeds), 22 hoods × 520 Cycles = 11,440 hood-weeks.

| Reader | What it does with the hood sky | Old | New |
|---|---|---|---|
| `generateCitizensEvents.js` `weatherV35Pool_` (2243-2283) and `generateGenericCitizenMicroEvent.js` (609-619) | hood fog on a non-fog city week → "fog settled over <hood>" line; hood ≥4°F off the city → warm / cool-pocket line | 45 hood-weeks ≥4°F off; 1,007 hood fog weeks off a non-fog city | 2,434 ≥4°F; 1,553 own fog |
| `applyCityDynamics.js` per-hood pass (1336-1340) | hood fog → tourism ×0.95, traffic ×0.97; hood hot → public spaces ×1.05 | 176 hood "hot" weeks | 165 |
| `applyWeatherModel.js` PART 12 `weatherSummary.hotspots / coolspots / foggyNeighborhoods` (±3°F) → PART 13 heat-wave event and ripple hood scope | the heat-wave event names its hotspots (citywide when none) | 180 hood-weeks ≥3°F off; the one heat wave (C496) named Downtown, Chinatown | 3,486; the same heat wave names Laurel. Heat-wave count unchanged (the city streak gates it) |
| PART 11 `S.weatherEventPools.neighborhood` | hood pool lines | — | no live caller of `getNeighborhoodWeatherEvent_` since d012acd1f; inert |
| `cityEveningSystems.js` crowd map | reads the authored WeatherZone label, not the hood sky | — | unchanged |
| World summary / `buildCyclePacket` / Cycle_Weather / Riley_Digest / wakes (`provocationBank`) | city `S.weather` / `S.weatherSummary` sky | — | unchanged (T1) |

The comments at `generateCitizensEvents.js:2268` and `generateGenericCitizenMicroEvent.js:608` ("4°F only at heat-front extremes") are now stale. They are left for whoever owns those files.

Weeks with fog anywhere in the city: old 280, new 183 of 520 (one marine layer instead of 22 independent rolls). Spread across the city in one week: old median 4°F, p90 4°F; new median 6°F, p90 10°F. Inland minus waterfront in summer: old mean 2.3, p90 3, max 6°F; new mean 3.2, p90 8, max 21°F.

Long run, per zone (same bench): own fog weeks a year when the city is not foggy, and the average distance from the city row.

| Zone | own fog weeks a year (city not foggy) | summer vs city | winter vs city | HEAT-front weeks vs city |
|---|---|---|---|---|
| bay-fog | 13.4 (old 4.4) | −1.3° | −0.7° | −5.6° |
| waterfront | 11.0 (4.7) | −2.2° | −1.0° | −7.4° |
| lake | 9.4 (3.6) | −1.5° | −0.7° | −4.3° |
| urban-core | 4.3 (2.3) | +2.0° | +1.6° | +1.4° |
| urban-corridor | 6.1 (2.8) | +0.7° | +0.6° | +0.9° |
| moderate | 7.1 (3.1) | −0.3° | −0.2° | −0.7° |
| piedmont-edge | 7.1 (3.7) | −1.5° | −1.1° | −1.8° |
| hills | 5.5 (1.8) | −2.4° | −2.0° | −2.2° |
| valley | 3.3 (1.9) | +0.9° | +0.1° | +5.0° |
| inland | 5.5 (2.3) | +1.1° | +0.4° | +3.9° |

## The picture (C113-C120, produced by `node scripts/engine374HoodWeatherPicture.js`)

This takes the city week the engine actually wrote (Riley_Digest.Weather), runs the engine's zone step with the seeded dials and the engine's salted stream, and chains the carry from C100. A hood sits within ±1°F of its zone.

| Where | C113 | C114 | C115 | C116 | C117 | C118 | C119 | C120 |
|---|---|---|---|---|---|---|---|---|
| **City row (what was recorded)** | clear 58° | mild 55° | mild 55° | mild 54° | breeze 59° | breeze 60° | clear 63° | clear 58° |
| bay-fog — West Oakland | clear 57° | mild 56° | mild 55° | fog 49° | fog 52° | fog 57° | clear 61° | fog 54° |
| waterfront — Baylight District, Brooklyn, Jack London | clear 56° | mild 54° | mild 54° | fog 50° | fog 53° | fog 55° | clear 60° | fog 54° |
| lake — Eastlake, Grand Lake, Lake Merritt | clear 57° | mild 55° | mild 54° | fog 50° | fog 53° | fog 55° | clear 62° | fog 53° |
| urban-core — Chinatown, Downtown | clear 59° | mild 56° | mild 57° | fog 51° | breeze 61° | breeze 61° | clear 65° | clear 60° |
| urban-corridor — Adams Point, KONO, Uptown | clear 59° | mild 56° | mild 55° | fog 52° | breeze 59° | breeze 60° | clear 63° | fog 56° |
| moderate — Temescal | clear 59° | mild 54° | mild 55° | fog 50° | breeze 58° | breeze 60° | clear 63° | fog 55° |
| piedmont-edge — Piedmont Ave | clear 58° | mild 55° | mild 55° | fog 49° | breeze 57° | breeze 59° | clear 62° | fog 53° |
| hills — Glenview, Ivy Hill, Rockridge | clear 57° | mild 53° | mild 53° | fog 48° | breeze 57° | breeze 58° | clear 61° | fog 50° |
| valley — Dimond, Laurel | clear 58° | mild 54° | mild 55° | fog 50° | breeze 60° | breeze 59° | clear 64° | clear 60° |
| inland — East Oakland, Fruitvale, San Antonio | clear 59° | mild 55° | mild 56° | fog 51° | breeze 60° | breeze 61° | clear 64° | fog 55° |

All eight were CLEAR-front late-winter / early-spring weeks. C117-C118: fog on the bay side (West Oakland, the waterfront, the lake) for two weeks while the rest of the city had a breeze. C116 and C120: the marine layer came in over most of the city on a week the city row calls mild / clear (C120 left the valley and Downtown/Chinatown clear). These are one set of dice, shown as they fell; the seeds were not tuned to this table.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Zone draw, salted streams, kept hood draw, carry (`applyWeatherModel.js`, `finalizeCycleState.js`) | rb | done (branch) |
| 2 | Dials + self-arm (`engine94SheetContract.js` ENGINE374_CONFIG_SEEDS, `ensureEngine374Config_`; `godWorldEngine2.js` open) | rb | done (branch) |
| 3 | Record (`recordCycleWeather.js` `recordNeighborhoodWeather_`); docs: SHEETS_MANIFEST, SCHEMA_HEADERS, SPREADSHEET, auditSheetHeaders + contract test, stub maps | rb | done (branch) |
| 4 | Reader (`buildEnvironmentSlice.js`, `dumpBeatTabs.js`) | rb | done (branch) |
| 5 | Tests: `scripts/engine374HoodWeather.test.js` (27), `scripts/beatSlices.test.js` (+5), `phase09-digest/finalizeCycleState.test.js` (+3) | rb | done (branch) |
| 6 | Sandbox proof: one fire from a live sync, arm a = PROD, arm b = this branch; compare tabs (only Neighborhood_Weather new, World_Config +22 rows; S.weather / Cycle_Weather identical) | es / rb | done 2026-12-17 (`output/research-build/2026-12-17-e374-bench/RESULTS.md`) |
| 7 | Mike looks at the picture; the band seeds and fog reach are World_Config values he can change | Mike | not started |
| 8 | Deploy, first live fire, `node scripts/regenSchemaHeaders.js`, read Neighborhood_Weather back (22 rows) | rb | deployed 2026-12-17 @298 stage 163; read at C121 |
| 9 | Storms and floods by zone (ruled 2026-12-17): `weatherExposedHoods_` names every hood in the World_Config zone lists `hoodWxFloodZones` (waterfront, bay-fog, lake) / `hoodWxStormZones` (waterfront, bay-fog, hills); the engine.70 fixed name lists retired; tests T6 (10) | rb | done 2026-12-17: bench READ PASS (`output/research-build/2026-12-17-e374t9-bench/RESULTS.md`), LIVE @299 stage 164 |

## Acceptance

1. `S.weather` and the `ctx.rng` draw count through Phase2-Weather are unchanged every Cycle (citizen picks after it move where a hood differs, agy F2). Proven offline by T1 (520 Cycles); still owed on the sandbox (Task 6, Cycle_Weather row identical across arms).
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
| N1 | Carry humidity, wind, front and visibility onto the city Cycle_Weather row | grok §Not applicable | a fuller city row | held for Mike (not this job) |
| N2 | Season in the zone's fog chance (the city's Summer MARINE tweak, `applySeasonalTweaks_`, is an inner closure; the zone reads the raw table) | rb | summer bay fog stronger | parked (would hoist city code) |

## Open questions

- None for the build. The band seeds and fog reach are provisional World_Config values; per the ROLLOUT row the climate ranges are Mike's to set, and the picture is what to show him.

## Changelog

- 2026-12-17 (research-build) — Task 9 LIVE @299 (stage 164), bench READ PASS (a/b equal but clocks, ids, the two zone-list rows).
- 2026-12-17 (research-build) — Task 9 built: storms and floods name the hoods of their WeatherZones (floods waterfront / bay-fog / lake = 7 hoods; storms waterfront / bay-fog / hills = 7), lists on World_Config; same fire Cycles as before over a 520-Cycle run; the old lists (flood Jack London, West Oakland, Fruitvale, Chinatown; storm Jack London, West Oakland, Rockridge, Lake Merritt) retired. Business dents stay 1-3 per event; the per-hood mood / demographic hit now reaches 7 hoods, not 4.
- 2026-12-17 (research-build, worktree e374-hood-weather) — Created; built on branch, tests offline, picture from recorded C113-C120. Not merged, not deployed.
- 2026-12-17 (research-build) — Advisor fold: z-score clamp removed (HEAT/COLD weeks reach the zones); one shared marine roll per Cycle; all figures re-run from `E374_STATS=1`.
