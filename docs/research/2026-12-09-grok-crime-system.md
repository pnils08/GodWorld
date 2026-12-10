---
title: grok review — crime system, what the world can track
created: 2026-12-09
updated: 2026-12-10
type: research
verdict: watch
tags: [engine, crime, justice, newsroom, research]
sources:
  - grok lane, read-only review (moved here from docs/for-claude-review/ 2026-12-10)
  - research-build check at the line 2026-12-10 (Sonnet checker per claim; rb re-opened the corrections and the load-bearing lines)
pointers:
  - "[[index]] — registered"
---

## Builder ruling (2026-12-10, verbatim)

Asked who should see the reported count and the tracked / other arrest split: "the way it comes out in media is that is a tracking error , when in fact its that \"civis\" engine doesnt track every citizen , so tier 5 citizens make up for most if the crime but their life is not tracked like a tier 1-4, but as crime numbers rise the threat of crime effecting tier 1-4 increases, so the crons tend to see these as data discrepancies but its not understanding the data set"

Reading: the readers (desks, chief, DA) must be told what the numbers are — Civis Systems tracks a share of the city; most arrests are residents it does not follow; that is the city, not a gap — and that rising crime raises the risk to tracked citizens. Fix the words and the split the readers get, not the engine's rarity.


Later the same day, on the open questions:
- A tracked citizen's own crime (a moral test turned crime): **"Count it"** — it adds to the hood's incidents and can become a charge and a court case (today it moves only the map's CrimeIndex and files a hook).
- Arrest base: **"All crime"** — no change; arrests stay drawn from all incidents (the 09-29 rarity stands).
- Incident kinds: **"Split by kind"** — property, violent, disorder.
- Fines and the census: **"Fines by severity"** and **"Mark short weeks"** — a cleared unnamed charge is priced by its kind's severity, not all minor; a week the model came up short shows on the census row.
- Also ruled earlier today: a victim path (engine.398), save the reported count (engine.399); how Civis's measurement reaches readers is a design session (pipeline.133).
These four ride one engine row, engine.400, with the dead-helper and stale-header cleanup.

## Checked at the line (research-build, 2026-12-10)

Line numbers drifted since grok read the code (beatSliceKit 957/961 → 1002/1008; chaosCarsEngine 897-939 → ~954-1013; careJusticeAccounting 407 → 404; godWorldEngine2 748/2476 → 750/2481); substance unaffected. No finding fixed or tracked (ROLLOUT_PLAN / ARCHIVE, git log since 12-09). rb re-opened: beatSliceKit.js:1008, workerWake.js:69-70, updateCrimeMetrics.js:698, Care_Justice_Census C110–C119.

| # | grok claim | Verdict | Evidence |
|---|---|---|---|
| 1 | Hood safety line says "none tracked" when tracked is 0 | **held** — hood lines only; the city line already splits tracked / other | beatSliceKit.js:1002, :1008; city :1029 |
| 1b | Lost write is a separate case | held, nuance — it has its own words only when occupancy > 0 | beatSliceKit.js:1008 |
| 2 | Chief's / DA's census block omits Tracked / OtherResidentIntakes; city table uses TotalIntakes | held | workerWake.js:343, :403 |
| 2c | highLow drops a column unless every hood is numeric, so Hotspot vanishes | **held, worse** — Hotspot is blank on 21 of 22 hoods by design (ensureCrimeMetrics.js:37), so it never shows | workerWake.js:69-70 |
| 3 | Reporting rate and reported count computed, then dropped; incidentCount is the true count; charges run on it | held | updateCrimeMetrics.js:682-710; careJusticeService.js:265-281 |
| 3c | Story seeds see the gap; packet and world summary do not | held | applyStorySeeds.js:826-837; buildCyclePacket.js:518-544; buildWorldSummary.js:397 |
| 3d | Missing context reads as a calm city | held; `||` also swallows a real 0 (not shown to occur) | applyStorySeeds.js:255-259 |
| 4 | Unnamed arrests fined as minor at hood median; hood with no median skipped silently | held | judicialLifecycle.js:500-524, :519, :707 |
| 4c | Safety slice joins COURT-NAMED only; chief's filter takes COURT | held | beatSliceKit.js:910; workerWake.js:412 |
| 5 | A short model zeroes "other" and revises total up, log line only | held — by design (care-and-justice-system.md:486) | careJusticeService.js:349-363 |
| 6 | Moral-test crime adds nothing to incidents / court; cap 3 | **held, incomplete** — it does move the map's CrimeIndex (pulse fold, runConductEngine.js:351 → neighborhoodPulseMap.js:50-52) and Serious / Grave files a safety hook (:332-345) | runConductEngine.js:92 |
| 6b | Named arrests from the cop-car binomial on tracked share | held; grok omits the World_Config exposure dial (`p = share * dial`) | chaosCarsEngine.js:1005-1009 |
| 7 | Dead helpers: getCrimeProfile_, getHighCrimeNeighborhoods_, seedCrimeMetricsFromProfiles_ (0 callers); conduct header "inert until DialState deploys" stale; 0 → 0.35 / 8 fallbacks unreachable under the clamps | held | ensureCrimeMetrics.js:425, :547, :579-586, ~227; runConductEngine.js:44 |
| 8 | Second phase-runner copy at godWorldEngine2.js:2476 | resolved — dry-run / replay only (`runCyclePhases_`) | godWorldEngine2.js:2481 |

**New (checker, rb confirmed the first):** tracked arrests are 0 in every hood, every Cycle C110–C119 (Care_Justice_Census), Judicial_Ledger empty — "none tracked" is every hood line every week. That is the 2026-09-29 ruling's rarity ("so we don't end up arresting everyone", care-and-justice-system.md:534), ~1 named arrest per 15 Cycles at dial 1.0.

# grok review — crime system, what the world can track (2026-12-09)

Read-only. Live tree only (`phase*`, `utilities`, `scripts`). Legacy snapshots were not treated as running code. No sheet read, no cycle, no wiring card.

**Stance:** the engine already counts crimes that belong to nobody on the registry. The failure is downstream. Readers either drop that split or end the sentence with "none tracked", which reads as a lost name. Do not loosen the throws. A missing hood count, a missing tracked share, or a case with no person is a real fault. An arrest the registry cannot name is the city's ordinary week.

---

## How the week is built

1. Phase 3 writes one crime row per neighborhood. The incident count follows how many people live there, at that neighborhood's own level. Most of those people are not on the citizen registry. The row that is saved is thirteen columns: two crime indexes, response time, clearance, the incident count, the cycle, three carried levels, and trend / hotspot / pressure.
2. Phase 4 turns that incident count into charges, takes diversions off, and applies clearance. The result is how many arrests the neighborhood had. The share of residents who are on the registry decides how many of those arrests can land on a named person. The cop-car pass draws that many and opens a case only when it has a person.
3. Everyone else stays a number. The census stores them as other-resident intakes and other-resident custody. They stay a fixed number of cycles. They have no name, no charge class, and no outcome.
4. The court takes a fine for those unnamed cleared charges, all priced as minor, off the neighborhood's median income, and posts one treasury line. Named defendants are a separate line, one fine each.
5. A registered citizen can also commit a moral-test crime in Phase 5. That writes a life line. It does not add an incident and it does not open a case.

The registry is the small tracked share. The incident count is the neighborhood. Those two scales are supposed to disagree.

---

## Findings

### 1. The safety line calls an unnamed arrest "none tracked"

`scripts/beatSliceKit.js:957` and `:961-963`. Pinned by `scripts/beatSlices.test.js:372`.

Input: Rockridge, 3 incidents, 1 arrest, 0 tracked intakes, 1 other-resident intake, 1 other resident in custody, no name.

Output the test requires:

`Rockridge: 0 in custody at the open; 3 incidents → 1 arrest → 0 left custody → 1 in custody at the close (0 tracked, 1 other residents); tracked: none tracked`

The arrest itself is not labeled. The "(N tracked)" parenthesis is added only when the tracked count is truthy (`:957`), so a week with zero registered defendants drops it. The other-resident fact appears only on the closing stock. The line then ends "tracked: none tracked". The comment at `:961` says a tracked count with no name is a sports-clock citizen or a lost write. That second case is a real fault. The first case, zero tracked and a positive other-resident count, is the city working as designed, and the sentence does not say so.

`scripts/buildSafetySlice.js:89-94` is the public-safety reader. This is the line Sgt. Torres and anyone downstream of her slice actually get.

### 2. The police chief and the district attorney never see the split the census already stores

`scripts/workerWake.js:342-360` builds the census block from total intakes, opening, closing, beds, transfers, and exits. `TrackedIntakes` and `OtherResidentIntakes` are not copied. The chief's city table (`:400-404`) uses `TotalIntakes` only. The DA uses the same census helper (`:453-456`).

Input: a census row with 2 arrests, 0 tracked, 2 other residents.

Output: "Arrests: 2" and a custody stock. Nothing says the two defendants are not on the registry. A week with no named defendant looks like the names failed to load.

The chief's crime table includes every column, and the comment at `:384` says a blank is his to notice. Hotspot is blank on purpose when the neighborhood is under the city's bar (`utilities/ensureCrimeMetrics.js:37`). `highLow` (`workerWake.js:69-74`) drops a column unless every row is a number, so a city where nobody is over the bar omits Hotspot from the high/low block entirely. The full table still shows blanks, and he has been told a blank means something is missing.

The thinner work-wake pack is the same shape. `scripts/cron-work-wake.js:134-140` gives the five highest violent-index neighborhoods as violent index, incident count, and clearance. No property index, no response time, no trend, no tracked-versus-other.

### 3. Reported versus true is computed, then thrown away, and clearance runs on the true count

`phase03-population/updateCrimeMetrics.js:682-706` computes a reporting rate and a reported count, then sets `incidentCount` to the true count. `utilities/ensureCrimeMetrics.js:220-236` writes the thirteen columns. Reported count, reporting rate, the quality-of-life index, the drivers, and the per-hood enforcement read are not among them.

`phase04-events/careJusticeService.js:265-284` takes `incidentCount` as the charge base. Clearance, and therefore arrests, apply to crimes the reporting model says nobody called in.

Inside the same cycle, story seeds can see the gap (`phase07-evening-media/applyStorySeeds.js:826-837`) and can file "Significant gap between reported and actual incidents." The cycle packet's crime block does not carry the reported count or the gap (`phase10-persistence/buildCyclePacket.js:518-544`). The world summary's neighborhood table carries `CrimeIndex` only (`scripts/buildWorldSummary.js:393-397`). After the cycle, the newsroom cannot cite the number the seed was talking about.

If the crime context is missing, the seed reader substitutes a calm city: quality of life 0.5, zero incidents, zero gap, enforcement 1.0 (`applyStorySeeds.js:254-259`). A failed read becomes an ordinary week. The writer bands those values to 0.05–0.95, so the substitute fires only when the context object itself is absent, not when a real reading is low.

### 4. The court already charges the unnamed arrests, and the safety desk does not read that line

`phase05-citizens/judicialLifecycle.js:499-523` sets other arrests to `judicialIntakes` minus the tracked arrests opened in that neighborhood this cycle, prices every one as a minor fine on the neighborhood's median income, and posts them as `COURT` (`:704`) with the note "N cleared charges, fined at the hood rate." The note does not say the defendants are not on the registry.

A neighborhood with other arrests and no median income is skipped (`:519`) and is not named in `unavailable`. Those charges produce no fine and no error.

`scripts/buildSafetySlice.js:78` and `scripts/beatSliceKit.js:862-868` join the court section to `COURT-NAMED` only. Torres's court facts are the named defendants. The city's larger court take, which is the unnamed share, is not on her slice. The chief's treasury filter does include `COURT` (`workerWake.js:412`), so he can see the lump and still cannot tell from the note what it is.

### 5. When the model is short, the sheet looks like "everyone arrested was registered"

`phase04-events/careJusticeService.js:349-363`. Input: modeled arrests 1, tracked arrests 3. Output: other = 0, total revised up to 3, `overdrawn: true`, one log line. The census identity still holds. Nothing on the row says the model was short. The next reader sees zero other residents and three tracked arrests, which is the sentence for "the registry covered the week."

### 6. A citizen's own crime and the department's count are not the same week

`phase05-citizens/runConductEngine.js`, called from `phase01-config/godWorldEngine2.js:748` (and the second copy at `:2476`). A moral test writes a life line. Nothing in that function adds to `incidentCount` or pushes a judicial receipt. The cap is three resolved tests in the cycle (`:92`).

Named arrests come only from the cop-car draw (`phase04-events/chaosCarsEngine.js:897-939`): a binomial on the neighborhood's arrest count times the tracked share. The rest of the arrests never become events. They are a stock with a fixed stay (`utilities/careJusticeAccounting.js:407-408` and the stay reader at `:422-428`). No charge class, no block, no outcome.

A desk can quote a theft off a life line that the department's incident count does not contain, and can quote a neighborhood's arrests that no life line contains. Both are currently legal outputs.

A case still cannot open without a person (`judicialLifecycle.js:184-204`). That throw should stay. An unnamed charge must not invent a citizen.

### 7. Dead code that will lie if something calls it

`utilities/ensureCrimeMetrics.js:579-586` `getCrimeProfile_`. No caller under `phase/`, `utilities/`, `scripts/`, or `lib/`. For any neighborhood it returns modifiers of 1.0, `baseIncidents: 5`, and the character string "standard neighborhood". The live seed is `crimeProfileFor_` (`updateCrimeMetrics.js:257`), which derives a first row from the neighborhood's own boom index. The empty profile table above `getCrimeProfile_` (`ensureCrimeMetrics.js:66`) was left empty so a stale reader would not invent a ranking. `getCrimeProfile_` does the opposite.

`getHighCrimeNeighborhoods_` (`:547`) and `seedCrimeMetricsFromProfiles_` (`:425`) have no callers in those same trees.

`generateCrimeEvents_` and `getCrimeStorySignals_` are gone from the live tree. They remain only under `legacy/engine-snapshots/`. The retirement note is in `docs/plans/2026-07-04-ripple-ledger-attribution.md` (S311). Nothing live calls them.

The conduct file header still says the engine is inert until DialState deploys (`runConductEngine.js:44-46` and `:193-194`). The phase runner calls it every cycle. A citizen with no dial reading is skipped (`:197`). That skip is real. The header is not.

`crimeMetricsRowData_` (`ensureCrimeMetrics.js:227-228`) turns a clearance of 0 into 0.35 and a response time of 0 into 8. The live clamps are 0.15–0.70 and 3–15 minutes, so this does not fire on the current path. A later writer that stores a real zero would have it replaced on the way to the sheet.

---

## What each reader actually gets

| Who | What they are handed | What they are not handed |
|---|---|---|
| Crime row on the sheet | Indexes, response, clearance, true incident count, levels, trend, hotspot, pressure | Reported count, reporting rate, why the count moved, quality-of-life index |
| Census | Tracked intakes, other-resident intakes, both stocks | Whether the model was short (`overdrawn` is a log line) |
| Safety slice | Every neighborhood's crime row, the custody trail, named court cases, chaos lines | The `COURT` lump for unnamed fines; the arrest labeled as unnamed when tracked is 0 |
| Police chief, DA | Totals, custody stock, patrol setting, chaos, treasury including `COURT` | The tracked / other split |
| Work-wake crime pack | Five neighborhoods, violent index, incidents, clearance | Everything else |
| Civic voice packets | Clearance and incidents per neighborhood (`scripts/buildCivicVoicePackets.js`) | Reported versus true, named versus unnamed |
| Story seeds, same cycle | The reader contract, including the reporting gap and enforcement headroom | A saved number the next cycle's paper can cite |
| World summary | `CrimeIndex` on the neighborhood map | Incidents, clearance, the census split |
| Cycle packet crime block | City averages, hotspots, patrol, incident trend, enforcement headroom | Reported count, the gap, per-neighborhood rows, the unnamed share |

Citizen events, the youth engine, civic-mode events, and media-mode events read `S.crimeMetrics.context` during the cycle (`generateCitizensEvents.js` near `:794`, `runYouthEngine.js` near `:370`, `generateCivicModeEvents.js` near `:84`, `generateMediaModeEvents.js` near `:80`). That object dies with the cycle except for the two packet lines above.

---

## Changes worth making

These are proposals. Rates, charge mix, and how harsh a week should feel stay the builder's.

1. **Say the arrest is unnamed when it is.** When tracked intakes are 0 and other-resident intakes are greater than 0, the safety line should say the arrests are residents the registry does not name. Keep "lost write" for the case the comment already means: a tracked count with no name (`beatSliceKit.js:961`). The Rockridge sentence in `beatSlices.test.js:372` would change on purpose.
2. **Save the reported count, and clear only that.** Add reported incidents (and the gap, or the rate) to the crime row. Run clearance and arrests on the reported count. The remainder is incidents with no complainant the registry can name, and it is not an arrest base. The story seed at `applyStorySeeds.js:828` already has the sentence. The sheet does not have the number. A missing crime context should say the read failed, not look like a calm week (`:254-259`).
3. **Put the split on the chief's and the DA's tables.** `TrackedIntakes` and `OtherResidentIntakes` are already on the census row. Copy them in `workerWake.js` `census` and on the citywide table. A blank Hotspot should read as "not over the bar", not as a hole.
4. **Keep a model miss visible.** When tracked arrests exceed the model, write that fact on the census row or the cycle log the desks read. A log line (`careJusticeService.js:360`) does not survive into the safety slice.
5. **Hand the safety desk the unnamed court take.** Read the `COURT` treasury line next to `COURT-NAMED`, and say in the note that it is fines on charges with no registered defendant. A neighborhood skipped for a missing median (`judicialLifecycle.js:519`) should be named, not dropped.
6. **Let the count say what kind of week it was.** Property, violent, and disorder indexes already move separately. `IncidentCount` is one pile. A split of that integer, still with no invented person, is what a desk needs to say "four of these were property."
7. **Optional, and only if the builder wants a call the paper can point at.** An unnamed incident row: neighborhood, cycle, class, reported or not, cleared or not. No person and no invented name. The count already exists. The world cannot point at one call. A ghost citizen is forbidden. An unnamed call is not a citizen.
8. **Optional join, builder's call.** A moral-test crime on a registered citizen could count inside that neighborhood's tracked charges, so the life line and the department's week are the same week. The cap and the odds stay as they are until he says otherwise. Do not open a case for an other-resident arrest by minting a person. `judicialLifecycle.js:184-204` is the right door.

---

## Left unchecked

- No live sheet and no beat dump were opened. Counts above are the code's rules, not this cycle's numbers.
- No wiring card. The functions were read directly.
- Whether anyone on the current ledger has a dial reading low enough for a moral-test crime was not measured.
- The second phase-runner copy at `godWorldEngine2.js:2476` was seen, not traced to which entry point is live.
