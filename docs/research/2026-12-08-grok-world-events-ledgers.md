---
title: grok review — world event ledgers
created: 2026-12-08
updated: 2026-12-08
type: review
tags: [review, engine, events, active]
sources:
  - builder 2026-12-08 — what the world-event ledgers read, who reads them, whether each column is a real mechanism, and where they fall short
  - phase10-persistence/recordWorldEventsv3.js — the V3 writer
  - phase10-persistence/recordWorldEventsv25.js — the v2 writer
  - phase04-events/worldEventsEngine.js — flavor lines and the v2 dedup read
  - phase03-population/generateCrisisSpikes.js — spike rows
  - phase03-population/generateCrisisBuckets.js — arc onset and lifecycle rows
  - phase04-events/faithEventsEngine.js — faith rows copied onto the same list
  - phase04-events/chaosCarsEngine.js — the port ship only
  - phase05-citizens/applyBusinessDynamics.js — closures
  - phase02-world-state/updateTransitMetrics.js — the engine reader of the V3 tab
  - phase03-population/updateCrimeMetrics.js — reads the in-memory list, not the tab
  - phase01-config/godWorldEngine2.js — phase order and the Riley digest copy
  - scripts/buildCivicVoicePackets.js — office packets
  - scripts/buildDeskPackets.js — leftover column names
  - scripts/workerWake.js — worker packets
  - world-view/build.js — street notices
  - scripts/buildWorldSummary.js — digest JSON, not the tab
  - output/beats/WorldEvents_V3_Ledger.jsonl — cycle 119 dump, 515 rows, cycles 68–119
  - output/beats/Faith_Ledger.jsonl — 265 rows, cycles 78–119
  - output/beats/Chaos_Cars.jsonl — 202 rows, cycles 100–119
  - output/beats/meta.json — dump generated 2026-12-07, cycle 119
  - output/agent_engine-wiring_WorldEvents_V3_Ledger.md
  - output/agent_engine-wiring_WorldEvents_Ledger.md
pointers:
  - "[[../plans/2026-08-17-sheet-weight-reduction]] — already names the v2/v3 pair as a double write"
  - "[[../engine/SHEETS_MANIFEST]] — one line for both tabs"
---

# grok review — world event ledgers

**Target:** `WorldEvents_Ledger` and `WorldEvents_V3_Ledger`, the writers that fill them, and the readers that treat a column as a mechanism.

**Result:** HOLD

These two tabs are not the city's event system. They are a log of one in-memory list, `S.worldEvents`, written twice at the end of the cycle. That list is flavor lines, faith gatherings, crisis spikes, a few crisis-arc bulletins, business closures, and the port ship. Citizen life, youth, chaos-car incidents, ripples, sports feed rows, and texture triggers never join it. On the V3 tab, the type column is then thrown away and replaced by a domain guess. Of 515 rows in the cycle-119 beat dump, 383 are `misc-event`.

No engine file was changed.

## What gets written

Both writers run in phase 10, before the intent flush, and both copy `S.worldEvents` (`phase01-config/godWorldEngine2.js:921-922` and `:2641-2642`).

Six engines push onto that list. Nothing else does.

| Who | When | What a row actually is |
|---|---|---|
| `generateCrisisSpikes_` | Phase 3, before crime | One or two domain spikes. The sentence is built as "Medium-severity economic spike in East Oakland". Domain is one of HEALTH, INFRASTRUCTURE, CIVIC, ECONOMIC, SAFETY, ENVIRONMENT, CULTURE (`phase03-population/generateCrisisSpikes.js:155-163`, `:375-398`). |
| `generateCrisisBuckets_` | Phase 3, before crime | Onset, and later the peak and the end. Subdomain `neighborhood-crisis` or `crisis-lifecycle`. The lifecycle subdomain is load-bearing for crime (`phase03-population/generateCrisisBuckets.js:168-184`, `:497-507`). |
| `updateCrimeMetrics_Phase3_` | Phase 3, after those two | Reads the list. Does not add to it. Skips `crisis-lifecycle` so an ending crisis does not raise crime (`phase03-population/updateCrimeMetrics.js:176-191`). Phase call is `godWorldEngine2.js:696`, before flavor and faith. |
| `worldEventsEngine_` | Phase 4 | One to six flavor lines from fixed phrase lists. Each line carries domain, severity, subdomain `texture`, and no neighborhood (`phase04-events/worldEventsEngine.js:102-119`, `:338-360`). |
| `runFaithEventsEngine_` | Phase 4, after the flavor engine has created the array | Every faith gathering, rewritten. A holy day becomes "Cathedral of the Living Word observes Easter". Anything else becomes "Organization: choir performance…". Subtype stays on the object as `subtype` and is not what the tab stores (`phase04-events/faithEventsEngine.js:214-229`, `:427-438`). |
| `runChaosCarsEngine_` | Phase 4 | Only the port ship, both the week it starts and the week it ends (`phase04-events/chaosCarsEngine.js:1126-1142`). Other chaos-car rows stay on `Chaos_Cars`. |
| `applyBusinessDynamics_` | Phase 5 | A closure, domain BUSINESS, subdomain `business-closure` (`phase05-citizens/applyBusinessDynamics.js:806-810`). |

The same objects, with subdomain and source and impact still on them, are also stored as JSON on `Riley_Digest` column WorldEvents (`phase01-config/godWorldEngine2.js:2131-2132`). The world summary reads that JSON and still prints subdomain (`scripts/buildWorldSummary.js:501-515`). The sheet writers do not.

These event records never push onto the list, so these tabs cannot honor them: citizen lines (`generateCitizensEvents_` → `LifeHistory_Log`), youth (`Youth_Events`), chaos-car incidents other than the port ship (`Chaos_Cars`), ripples (`Ripple_Ledger`), texture triggers (`Texture_Trigger_Log`), sports feed rows, household and career and bond lines. Crime runs before flavor and faith, so a flavor "porch piracy" line never moves the crime index. It does move next cycle's transit, because transit reads the tab.

## The cycle-119 dump

`output/beats/WorldEvents_V3_Ledger.jsonl` (dump `output/beats/meta.json`, generated 2026-12-07, cycle 119). 515 rows, cycles 68 through 119. The only keys on a row are Timestamp, Cycle, EventDescription, EventType, Domain, Severity, Neighborhood. The 22 deprecated columns are gone from this dump. `schemas/SCHEMA_HEADERS.md` still says 408 V3 rows; the dump is the later artifact.

EventType, all 515 rows:

| EventType | Rows |
|---|---|
| misc-event | 383 |
| civic-activity | 27 |
| infra-incident | 18 |
| safety-incident | 16 |
| business-incident | 14 |
| cultural-sighting | 14 |
| sports-news | 13 |
| health-alert | 8 |
| festival-incident | 7 |
| health-event | 7 |
| weather-event | 3 |
| education-news | 2 |
| community-moment | 1 |
| environmental | 1 |
| holiday-incident | 1 |

Domain → type, the gaps that are still live (not the old title-case residue):

- FAITH, 265 rows, every one `misc-event`.
- GENERAL, 23, every one `misc-event`.
- TRAFFIC, 10, every one `misc-event`.
- CELEBRITY, 8, every one `misc-event`.
- ECONOMIC, 5, every one `misc-event`.

`Faith_Ledger` in the same dump has 265 rows and a real type: community_program 101, holy_day 85, regular_service 39, crisis_response 32, outreach 5, interfaith_dialogue 3. The sentences do not match the V3 sentences (the world-event copy is rewritten). The counts match, and the faith engine appends every event it generates.

Of the 250 non-faith V3 rows, 162 are an exact phrase from the flavor lists in `worldEventsEngine.js`. The other 88 are spikes, crisis sentences, three port lines, three closures, older blank sentences, and a few lines the current phrase list no longer contains. Recent weeks run 10 to 14 rows. Cycle 119 is 10 rows: one environmental spike in Fruitvale, four flavor lines (a signal malfunction, a bunny-costume heat issue, a porch-piracy attempt, a fog surge), and five Easter services.

`Chaos_Cars` has 10 rows in cycle 119. None of those are the port-ship sentence. They are not on this ledger.

44 of 515 V3 rows have an empty EventDescription. 40 of those are cycles 68–104. Four are still inside the recent window: cycle 105 HEALTH in Adams Point, cycle 106 HEALTH in Laurel, cycle 107 HEALTH in Adams Point, cycle 107 CIVIC in Piedmont Ave. A row with no sentence is not an event a reader can use. World-view already drops empty sentences (`world-view/build.js:766`).

Severity on the dump: 401 low, 82 medium, 32 high. Title-case domains (Health, Business, Civic, and the rest) are 24 rows, all in cycles 68–76. From cycle 77 on, Domain is uppercase. SPORTS stored as `misc-event` is cycles 77–92 only. Later SPORTS rows are `sports-news`. The current type switch does map SPORTS. It still does not map FAITH, TRAFFIC, ECONOMIC, GENERAL, or CELEBRITY.

Timestamp is two different values. 309 rows are the bare cycle id (`C68`). 206 are an in-world stamp (`Y3C15`). The V3 writer now calls `inWorldStamp_` (`recordWorldEventsv3.js:228`). The v2 writer still queues `ctx.now` (`recordWorldEventsv25.js:45`), and `ctx.now` is `new Date()` (`godWorldEngine2.js:615`). The wall-clock rewrite in the intent flush covers `LifeHistory_Log` only (`phase10-persistence/persistenceExecutor.js:469-474`).

## Column by column

### WorldEvents_V3_Ledger

The writer still builds 29 cells and leaves H–AC empty (`recordWorldEventsv3.js:244-274`). The live dump has only A–G. Empty cells past a 7-column header are not a mechanism.

| Column | Tracks a real mechanism? |
|---|---|
| Timestamp | The in-world stamp for a new row. Older rows are the bare cycle id. Not one format. |
| Cycle | The cycle. `advanceWorldTime_` sets `S.cycleId` and `ctx.config.cycleCount` to the same number before anything is recorded (`godWorldEngine2.js:1071` and `:1080`). V3 prefers `config.cycleCount` (`recordWorldEventsv3.js:85`). After that assignment the two agree. |
| EventDescription | The producer's sentence, when it has one. True text. Empty on 44 rows. Not a number. |
| Domain | The domain the producer set, uppercased (`recordWorldEventsv3.js:238`). True for current writers, because they set it. If a future writer forgets it, a keyword scan of the sentence fills it in (`:192-199`), and that scan is a guess. |
| EventType | Not the producer's type. `deriveEventType` ignores `subtype`, `subdomain`, and the sentence, and maps the domain through a switch (`recordWorldEventsv3.js:202-217`, called at `:239`). FAITH, TRAFFIC, ECONOMIC, GENERAL, CELEBRITY, NIGHTLIFE, and HOUSING are not in the switch, so they become `misc-event`. A closure, a port week, and a flavor "kitchen fire" are all `business-incident`. A crisis ending in a civic domain is `civic-activity`, same as a flavor zoning line. |
| Severity | The word the producer set: low, medium, or high. For a spike or a closure that word is about that event. For a flavor line it is one city score shared by every flavor line that week (`worldEventsEngine.js:321-342`). A lost-dog line and a blackout in the same week get the same severity. The column is not the event's own weight. |
| Neighborhood | True when the producer set it: faith uses the congregation's neighborhood, spikes and crises use the hood that tripped, closures use the business hood, the port ship is Jack London. Flavor lines set no neighborhood. The writer then picks a core-sim hood with the cycle rng (`recordWorldEventsv3.js:242`). That hood is not where anything happened. It is also not written back onto the object, so the Riley JSON still has no neighborhood for those lines while the tab does. Engine.240 said the follow-up was to give a flavor line its hood at creation. The push at `worldEventsEngine.js:350-360` still has no neighborhood. |

`impactScore`, `source`, `subdomain`, `stage`, `arcId`, and `businessId` are computed by the producers and dropped. v3.5 stopped writing impact and the flag columns because nothing read them off the sheet. Do not put those empty columns back. The fields that are still load-bearing live on the object (`subdomain` for crime) and never reach the tab.

### WorldEvents_Ledger

Twenty-two columns, one event sentence, and a city snapshot copied onto every row of the week (`recordWorldEventsv25.js:70-98`).

| Column | What it actually is |
|---|---|
| Timestamp | `ctx.now`, a wall-clock `Date`. Not the in-world stamp V3 uses. |
| Cycle | `S.cycleId`. The event's cycle. |
| Description | `ev.description`. The sentence. This and Cycle are the only columns the engine reads back. |
| Severity | `ev.severity`. Same word as V3. |
| Season, Holiday, WeatherType, WeatherImpact, TrafficLoad, PublicSentiment, CivicLoad, ShockFlag, PatternFlag, MigrationDrift, HolidayPriority, IsFirstFriday, IsCreationDay, SportsSeason, Month | The city's value that week, repeated on every event row. WeatherType is the city's weather, not this event's weather. A reader that sums WeatherImpact down the tab multiplies one weather number by the number of events. |
| ChaosCount | `S.worldEvents.length`. Every row of the week, including faith services. Not the chaos-car count. Cycle 119 has 10 world-event rows and 10 chaos-car rows. Those are not the same 10. |
| StorySeedCount | `S.storySeeds.length`. Not a property of the event. The digest already stores this as its own column. |
| NightLifeVolume | The city's nightlife volume. Not this event. |

The only engine read of this tab is the flavor engine's dedup: last five cycles, Description and Cycle (`worldEventsEngine.js:235-253`). It does not read Domain, because this tab has no Domain. Transit used to read it and went blind; it moved to V3 for that reason (`updateTransitMetrics.js:1001-1004`). `upgradeWorldEventsLedger_` still contains a direct `setValues` and has no caller (`recordWorldEventsv25.js:143-168`). The wiring card found no phase entry for it.

## Who reads them

**Transit, next cycle, V3.** `loadPreviousCycleEvents_` keeps Domain, Severity, and Neighborhood for the previous cycle (`updateTransitMetrics.js:1010-1044`). Every row with a neighborhood adds 4% ridership at the stations that serve that hood, capped at 12% (`:734-748`). There is no type filter and no faith filter. Five Easter services in cycle 119 sit on East Oakland, Lake Merritt (two), Fruitvale, and West Oakland. Two of those in one hood are already an 8% lift before any incident. A flavor line whose hood was rolled at write time moves the same stations. `countMajorEvents_` counts a row if the domain is SPORTS, CELEBRATION, or FESTIVAL, otherwise if severity is medium or high (`:1174-1188`). A medium flavor line counts as major. A `crisis-lifecycle` row is included, because the tab has no subdomain and this reader never learned the crime engine's skip.

**Crime, same cycle, memory.** Sees spikes and arc bulletins only, because it runs before flavor, faith, the port ship, and closures. Skips `crisis-lifecycle`. A SAFETY flavor line never reaches it. The tab cannot reconstruct that skip.

**World summary.** Reads the digest JSON, so subdomain and impactScore survive (`buildWorldSummary.js:501-515`). A flavor line with no neighborhood prints as no neighborhood, while the tab has already assigned one. Two records of the same week disagree on where a flavor line happened.

**Worker wake.** Reads V3 and keeps Cycle, Domain, Neighborhood, Severity, EventDescription (`scripts/workerWake.js:250-253`). It does not pass EventType. It does pass the rolled neighborhood and the faith copies, for whatever domain the worker asked for.

**World-view.** Puts a V3 row on a street from Neighborhood and EventDescription, and labels it with EventType (`world-view/build.js:766-769`). It skips FAITH, because that event is already on the street from `Faith_Ledger`. The ledger writer does not skip it. A flavor line is placed on the rolled hood and labeled `misc-event` when the domain is TRAFFIC or GENERAL.

**Civic office packets.** `getRelevantEvents` sets `type` from EventType and `description` from `e.Description` or `e.EventText` (`scripts/buildCivicVoicePackets.js:228-240`). The tab's sentence column is `EventDescription`. The description handed to the offices is empty. The type they do receive is the derived one, so a faith service and a traffic flavor line arrive as `misc-event` with no sentence. The same pair of fields is copied into the mayor packet (`:539-543`) and the other office packets in that file.

**Desk base context.** `buildDeskPackets.js` still loads the V3 tab, then asks each row for `WeatherType`, `WeatherImpact`, `CitySentiment`, and `ShockFlag` (`:564-566`, `:658-685`). Those columns were emptied in v3.4/v3.5 and are absent from the cycle-119 dump. Weather and sentiment extracted here are blank. Shock never counts. Cycle weight goes "elevated" only at 20 events in the week; recent weeks are 10 to 14, so the count branch does not fire. High severity still counts.

**Auditors.** `detectProductionImbalance` counts V3 rows by domain. Its old "migration without an economic event" check was removed because EconomicFlag is never written and an ECONOMIC spike is rare (`scripts/engine-auditor/detectProductionImbalance.js:50-56`). That note matches the dump: five ECONOMIC rows, all typed `misc-event`.

**v2 tab.** Dedup only, plus maintenance scripts (`checkCycleNumber.js`, `post-cycle-review.js`, the completeness auditor). No engine reader uses Season, ChaosCount, or the rest.

## Where it falls short

1. **EventType is behind the engines that already know the type.** Input: a faith `holy_day`, an ECONOMIC spike, a TRAFFIC flavor line, a closure. Output on the tab: `misc-event`, `misc-event`, `misc-event`, `business-incident`. The offices read that type. The map prints it. 383 of 515 dump rows are the fallback.

2. **Faith is recorded twice, and the second copy is the one transit trusts.** The faith ledger has the type, the attendance, and the organization. The world-event copy drops the type, rewrites the sentence, and next cycle adds ridership in that congregation's hood. World-view already refuses the copy. Transit does not.

3. **A flavor line is given a neighborhood it did not earn.** Input: "signal malfunction" with no hood. Output: a core-sim hood chosen by rng, then a transit lift and a street notice in that hood. The digest still says the line has no hood.

4. **Severity on flavor lines is the week's mood, copied onto each line.** It is a true city score. It is not a true weight of that line. Transit treats medium as major.

5. **The v2 tab's extra columns are a city snapshot stamped on every row.** ChaosCount is the length of the mixed list. Nobody in the engine reads those columns. The tab still receives a full append every cycle, and the flavor dedup still depends on it. The wall-clock timestamp is a second clock next to V3's in-world stamp.

6. **The civic packet reads a column name the tab does not have.** Input: a row whose sentence is in EventDescription. Output: an office event with a blank description (`buildCivicVoicePackets.js:239` and `:542`).

7. **The desk base context still asks for columns v3.5 stopped writing.** Weather, city sentiment, and the shock flag extracted from V3 are empty on every current row (`buildDeskPackets.js:658-685`).

8. **Forty-four sentences are blank**, four of them in cycles 105–107. Those rows still carry a domain, a type, a severity, and a neighborhood, so a reader that does not require a sentence will count them.

9. **The other event systems are not behind. They were never on this list.** Repairing EventType will not put a citizen's week, a youth event, or a chaos-car fender onto this tab. Those have their own ledgers. This tab should stop pretending its type column covers them.

## What to add, and what to repair

Proposals for a Claude seat. Not built here. Do not restore the H–AC columns. v3.5 emptied them because nothing read them, and the dump confirms they are gone.

**Repair the type the readers already use.** Write the producer's subdomain into EventType: `texture`, `crisis-spike`, `neighborhood-crisis`, `crisis-lifecycle`, `business-closure`, `port-episode`, and the faith subtype (`holy_day`, `regular_service`, `community_program`, `crisis_response`, `outreach`, `interfaith_dialogue`). Keep Domain as the producer set it. Delete the domain-to-type switch, or leave it only for an object that arrived with no subdomain. Add the missing domains to nothing. The switch is the defect.

**Stop feeding transit with faith and with flavor.** In `loadPreviousCycleEvents_` / `summarizePrevCycleEvents_`, skip domain FAITH, and skip subdomain `texture` once that word is on the row. A station should fill because a spike, a crisis, a closure, or the port ship happened in a hood it serves. Five services must not be able to spend the 12% cap.

**Give a flavor line a hood only when something in that hood caused it.** Until then, leave Neighborhood blank on subdomain `texture`, and teach transit and world-view to ignore a blank hood. The rolled hood is a location the engine invented at write time. Engine.240 already named this follow-up.

**Fix the office packet field.** `buildCivicVoicePackets.js` should read `EventDescription`, not `Description`. The sentence is already on the row.

**Retire the v2 append, after pointing dedup at V3.** Dedup should read V3 EventDescription and Cycle for the last five cycles (`worldEventsEngine.js:235-253`). Then `recordWorldEvents25_` can stop. The city snapshot it copies already lives on the digest and on `Cycle_Weather`. This is the double write named in `docs/plans/2026-08-17-sheet-weight-reduction.md`. `upgradeWorldEventsLedger_` has no caller and should not grow a new one.

**Do not add citizen life, youth, or chaos-car rows to this tab.** They are different mechanisms with their own sheets. A closure and the port ship are already here because a desk needed a city-level sentence. That is the bar.

**Optional, only if a reader is built to use it.** `source` (`WORLD_EVENTS_ENGINE`, `DETECTED`, `ENGINE`) tells a flavor line from a detected spike when the sentence is ambiguous. It is already on the object. One column, written from the object, not derived. Do not bring back ImpactScore, the flags, or the calendar copies.

## Wiring cards

- `output/agent_engine-wiring_WorldEvents_V3_Ledger.md` — writer `recordWorldEventsv3_` as an intent; engine reader is `loadPreviousCycleEvents_` only; script readers include the civic packets, the worker wake, and world-view. Map dated 2026-12-04, and the card marks `godWorldEngine2.js` as committed after that map. Phase lines were re-grepped.
- `output/agent_engine-wiring_WorldEvents_Ledger.md` — writer `recordWorldEvents25_` as an intent; engine reader is the dedup inside `worldEventsEngine_`; `upgradeWorldEventsLedger_` is a direct write with no caller and is not in the manifest carve-out table.

claude-mem was not reachable this session. Supermemory (`sl-godworld`) was searched. The useful hit was the standing warning that a world-event sentence is a trigger: several engines parse `S.worldEvents[].description` for keywords. That is the in-memory list, not these columns. Changing a sentence still has to pass that fence. Changing EventType to the producer's subdomain does not change the sentence.

## Disposition

Filled by the Claude lane that acts on it: per finding, folded `<commit>` / rejected (`<evidence>`).

**Reconciled in:**

## Note — 2026-12-08 (engine-sheet) — accepted in part, claim-checked, filed

Filed from `docs/for-claude-review/` on the builder's word ("archive the plans you folded in"). Claims checked against the code and the cycle 119 dump (`output/production_log_run_cycle_c119_gaps.md` G-EC51: 314 of the 383 `misc-event` rows are today's switch, 69 an older one; more V3 readers than listed; `detectLedgerCompleteness.js:64-65` would fire weekly if the v2 append were retired; about 50 engine files read `S.worldEvents` in memory). The builder approved proposals 1–4 ("Yes file 1 to 4"): the real type on the row, faith and flavor lines off transit load, no invented hood for a flavor line, the office packets read `EventDescription`. Retiring the v2 tab is not accepted here.

**Ignited plans:** engine.385. Plan written at pickup.
