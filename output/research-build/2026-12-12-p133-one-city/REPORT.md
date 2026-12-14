# pipeline.133 — one city: what each week's number stands for, and the one change that makes it one city

Prepared 2026-12-12 by an Opus agent for research-build (read-only; the agent could not write files, so research-build saved its report here). **Status: an agent's report. Its claims are not yet checked at the line by research-build except where marked CHECKED.** Analysis scripts were in the session scratchpad (`p133/base.py`, `p133/mech.py`), not in the repo.

## The picture

Week 119 today reads as three cities at once:
- The city: 412,688 people.
- The neighborhoods add up to 44,781 people. 1,680 of them are sick (3.8%), 36 went into hospital and 69 are in care.
- The police side counts 134 incidents and 30 arrests for the whole city.
- People followed by name: one arrest about every 18 weeks, and a hospital stay about every 4.

The same week if each neighborhood counts all of its people:
- The neighborhoods add up to 412,688 (Temescal about 25,700, not 2,784). About 15,500 are sick (still 3.8%), about 310 go into hospital and about 620 are in care.
- Incidents (134), arrests (30), court money and arrests of people followed by name stay as they are.
- People followed by name land in hospital about once every 2 weeks.

The yes/no: does a neighborhood's count of people, sick and patients cover everyone who lives there?

---

Sources: the C119 dumps (`output/beats/*.jsonl`, `meta.json` at cycle 119); the C119 engine log `output/execution_log_c119.txt` (the `careJusticeDemand C119` and `careJusticeNamed C119` lines); the code.

## 1. The bases, at the line

**The city figure Phase 4 reads is 412,688.** The C119 log gives Downtown `rate=25960.61` = 2817 ÷ 44781 × P, so P = 412,688. The plan's open question about ~410,451 is closed: that was the C118 figure. This week k = 412,688 ÷ 44,781 = **9.2157**.

**The ratio drifts.** 9.105 at C110 (world_summary_c110 Pop 395,364 against census CoveredPopulation 43,423), 9.216 at C119. The table grows about 150 a week; the city about 2,240.

**Tracked counts** come from the log's `tracked=` field, total 1,085 (the 12-06 ledger snapshot differs ±1 in a few hoods and was not used).

| Number readers see | Computed at | Sized to | C119 (source, how) |
|---|---|---|---|
| Hood residents | Neighborhood_Demographics Students+Adults+Seniors; migration scaled by table÷city (`updateNeighborhoodDemographics.js:133-135`; "table tracks ~11% of the city" `:119`) | **table**, 44,781 | ND sum. Downtown 2,817 · Temescal 2,784 · Baylight 526 |
| Incidents | `updateCrimeMetrics.js:589`: levels/2 × `INCIDENTS_PER_POINT` 1/5.5 (`:410`) × resident factor hood÷mean hood (`:614-615`) — table size cancels. Output `:689`, `:698` | **none** (≈ 22 × mean level / 5.5) | 134 (Crime_Metrics `IncidentCount`). D 8 · T 10 · B 2 |
| Arrests | `careJusticeService.js:277-283`: (charges − OARI diversions) × clearance + carry | inherits incidents | 30 (census city/judicial/arrest `TotalIntakes`). D 1 · T 2 · B 1 |
| In custody | other-resident window (`careJusticeAccounting.js:563-570`), stay 2 | inherits arrests | 59 (`ClosingOccupancy`). D 3 · T 4 · B 1 |
| Sick | `updateNeighborhoodDemographics.js:238` (table pop × illnessRate × envelope share), converged `:266` | **table** | 1,680 (ND `Sick`) = 3.75% of 44,781. D 69 · T 73 · B 12 |
| Admissions | `careJusticeService.js:274` (sick × 0.02 + carry) + tracked intakes from the ledger | **table** | 34 illness + 2 tracked sports-feed injuries = 36 |
| In care, beds | census window, stay 2 | **table** | 69 in care, 68 beds |
| Named police calls / arrests | `chaosCarsEngine.js:977-1022`: Binomial(charges, trackedShare × dial); share = tracked ÷ (hood table share × city) (`careJusticeService.js:286`, `:295`) | **city** share × count sized to none | 0.364 calls (log); arrests ≤ 0.15 × calls = **0.055 a week**, adults only (`chaosCarsEngine.js:193`) |
| Named ambulance | same pass on `hospitalIntakes` (`chaosCarsConfig.js:206`); a stay is a medical_emergency or workplace_accident outcome (`chaosCarsEngine.js:582-583`; weights 0.25 + 0.20) | **city** share × **table** count | 0.107 calls (log); ambulance stays ≤ 0.048 a week |
| Named hospital stays, all paths | ambulance + sports feed (`applyGameNightMoments.js:394`) + generational | mixed | 2 in C110–C119, both C119 sports-feed injuries. About 0.2–0.25 a week (INFERRED, small sample) |
| Named OARI | same pass on `oariEligible` (`chaosCarsConfig.js:221`) | city share × count sized to none | 0.024 (log) |
| Court money | `judicialLifecycle.js:507-527`: other residents' cleared charges × the minor fine (5% of hood median, cap $5,000; `applyInitiativeImplementationEffects.js:1410-1419`); comment `:503-506` "already the city's" | inherits arrests | $131,534 for "30 cleared charges" (City_Treasury C119); recomputed $131,499 (INFERRED: medians) |
| Tax-day scale | `cityHoodMultipliers_` (`applyInitiativeImplementationEffects.js:1499-1516`): ratePopulation ÷ tracked; hoods under 20 tracked pooled | **city** | Downtown ×298 · Temescal ×435 · thin pool ×1,515 |
| Census label | `careJusticeAccounting.js:42-44`, `:314-315` | the table | CoveredPopulation 44,781, basis `hood-table` / `covered-sum`, MethodVersion `cj-2` |
| Summary line | `buildWorldSummary.js:245`, `:377` | city | "Pop 412,688 \| Illness 3.8% \| Hospital 36 admissions, 69 in care" |

World_Config values used (from `output/engine-sheet/2026-12-09-e389-hold/snaps/pre120/World_Config.json` — not confirmed as PROD; they match 34 ÷ 1,680 = 0.020 and the log's `dial=1`): exposure dial 1 · admits per sick 0.02 · OARI share 0.25 · stays 2 / 2 · minor fine 0.05 / $5,000 · thin-hood floor 20 · strain window / band / gain 8 / 0.25 / 0.02.

**Judicial side: one city in code already** (incidents and arrests treated as the city's; named odds use a city share; only the census label says "table"). **Health side: on the table** (sick, admissions, in care, beds are table numbers printed beside 412,688; the ambulance draw multiplies a table count by a city share).

**Readers (grep over the five dirs):**
- IncidentCount: `careJusticeService.js:265`; police load `updateCrimeMetrics.js:252`, `:1186-1196` (units 3 × 22 = 66, `:106`, `:1160`), `:767`, `:800`, `:1057-1074`; `applyStorySeeds.js:256`, `:830-835` (city total > 10); `buildSafetySlice.js:32`, `:45`, `:60`, `:103`; `beatSliceKit.js:992`; `workerWake.js:393`, `:459`; `buildCivicOfficeSlice.js:315`, `:321`; `buildCivicVoicePackets.js:399`; `buildInitiativePackets.js:389`; `civisJournal.js:215-216`; `cron-work-wake.js`.
- Sick as a ratio: `updateCrimeMetrics.js:1114`; `applyCityDynamics.js:674-684`; `civicInitiativeEngine.js:1966-1979`; `applyStorySeeds.js:1174-1176`; `generationalEventsEngine.js:1551`; `buildHealthSlice.js:44-46`; `civicPetitions.js:168`.
- Sick as a count: `buildHealthSlice.js:94`, `:177`; `buildNeighborhoodSlice.js:59`; `workerWake.js:436`, `:469`; `civisJournal.js:199`; `buildCivicVoicePackets.js:391`; `buildInitiativePackets.js:383`; `discordLookups`; the dashboard; placement `chaosCarsEngine.js:469`.
- Students / Adults: `postPublicSchools_` (`updateNeighborhoodDemographics.js:758-777`); `buildSchoolsSlice.js:85`, `:102-121`; `buildTrendsSlice.js:136-137`; transit uses a share (`updateTransitMetrics.js:249`, `:265`).
- Census: the strain check `applyDemographicDrift.js:468-515` → `careJusticeAccounting.js:928-999`; `buildCyclePacket.js:1119`; `buildWorldSummary.js:227-235`; the health and safety slices; `workerWake`; `cron-desk-writer.js` (raw read); `cityFeedWriter`; `discordLookups`.
- Hospital capacity 100: only the tracked Hospital_Ledger load (`buildCyclePacket.js:811-815`, `:1090`), never against census beds.

**The 2026-09-29 rarity ruling:** `docs/plans/2026-09-21-care-and-justice-system.md:534` (ruling 2), `:538`: at dial 1.0 about one arrest every 15 Cycles. `:1161`: the ruling set the cop car; the ambulance and OARI "call" was a separate choice that moves their rates "by 10× either way" (`:1166`). Today 0.055 a week holds the ruling.

## 2. The mechanisms at C119

Arrests and admissions use the engine's own carry-and-floor (`careJusticeService.js:49-54`). "Steady" custody and in-care figures are 2 × intakes (INFERRED).

| C119 | Residents | Incidents | Arrests | Custody | Sick | Admissions | In care | Named arrests/wk | Ambulance stays/wk | Court $/wk |
|---|---|---|---|---|---|---|---|---|---|---|
| **Today**, city | 44,781 | 134 | 30 | 59 | 1,680 | 36 | 69 | 0.055 | 0.048 | 131,534 |
| Downtown (largest) | 2,817 | 8 | 1 | 3 | 69 | 2 | 3 | 0.004 | 0.003 | 5,000 |
| Temescal | 2,784 | 10 | 2 | 4 | 73 | 1 | 3 | 0.003 | 0.001 | 6,834 |
| Baylight (smallest) | 526 | 2 | 1 | 1 | 12 | 1 | 1 | 0.001 | 0.001 | 5,000 |
| **A** demand ×k, city | 44,781 printed | 134 printed / 1,234 charged | 264 | ~528 | 1,680 printed | 311 | ~620 | **0.502** | **0.348** | **1,170,352** |
| A: D / T / B | — | 8 / 10 / 2 printed | 14 / 17 / 5 | — | 69 / 73 / 12 | 13 / 13 / 2 | — | — | — | 70,000 / 58,089 / 25,000 |
| **A-held** (named pass on unscaled counts) | as A | as A | 264 | ~528 | as A | 311 | ~620 | 0.055 | 0.048 | 1,170,352 |
| **B** table is the city | 44,781 = "city" | 134 | 30 | 59 | 1,680 | 36 | 69 | **0.503** | **0.443** | 131,499 |
| **C** print ×k | engine as today; page shows 412,688 / 1,234 / ~276 / ~544 / 15,485 / ~315 / ~628 | | | | | | | 0.055 | 0.048 | 131,534 on the books |
| **D** share on table base | today | 134 | 30 | 59 | 1,680 | 36 | 69 | **0.503** | **0.443** | 131,534 |
| **F** hood people at city size, city | **412,688** | 134 | 30 | 59 | **15,485** | **311** | **~620** | 0.055 | **0.348** | 131,534 |
| F: D / T / B | 25,961 / 25,656 / 4,847 | 8 / 10 / 2 | 1 / 2 / 1 | 3 / 4 / 1 | 636 / 673 / 111 | 13 / 13 / 2 | ~26 / ~26 / ~4 | unchanged | 0.020 / 0.013 / 0.002 | unchanged |

- **A — scale charges and sick by k at the demand step** (`careJusticeService.js:265`, `:270`; k from `:202`, `:228-243`). Loses: the page contradicts itself (IncidentCount stays 134 because the safety slice reads it — "Temescal: 10 incidents → 17 arrests", "73 sick → 13 admissions"); named arrests ×9.2 to 0.50 a week (breaks the rarity ruling); court money $131.5k → $1.17M a week against a $5M weekly allocation; scaling incidents at their writer instead breaks policing (load 0.71 → 6.5, clamped 1.0, `updateCrimeMetrics.js:1186-1196`; every hood takes the full overload penalty `:670-683`; would need retuning the code constants `UNITS_PER_HOOD`, `INCIDENTS_PER_POINT`, the per-event additions `:625-640`). **A-held** keeps the page contradiction and the court money.
- **B — cityPopulation set to tableTotal** (`careJusticeService.js:202`). Loses: prints 44,781 against "Pop 412,688" (World_Population); named arrests ×9.2; tax day ÷9 (`cityHoodMultipliers_` reads `ratePopulation`: Downtown ×298 → ×32, Temescal ×435 → ×47).
- **C — multiply in the printing scripts.** No engine knock-ons, but cannot reach raw readers (Torres's raw `sheet_read` of the census, `discordLookups`, the dashboard, `workerWake.js:459` whole-tab reads); two numbers for one fact (treasury "30 cleared charges" beside 276 arrests); the factor spread across about 12 scripts.
- **D — trackedShare on the table base** (`careJusticeService.js:295` only; changing `ratePopulation` would divide tax day by nine). Moves only the ruled rate (named arrests to 0.50 a week); fixes nothing printed.
- **F (new) — the neighborhood table counts every resident.** Students, Adults, Seniors, Unemployed and Sick tied to World_Population each week; each hood keeps its share; multiplier = city ÷ table sum (two figures already on the sheets). engine.249's migration scale (`updateNeighborhoodDemographics.js:133-135`) then reads 1. A weekly tie, not a one-off rebase: the city outgrows the table (a one-off would leave a gap growing about 840 a week, INFERRED from the C110–C119 drift).
  - Unchanged, read at the line: every ratio reader; incidents (resident factor is hood ÷ mean, `updateCrimeMetrics.js:465-485`); crime indexes, the CrimeIndex dial, the police load; `trackedShare` (`ratePopulation` = share × city, `careJusticeService.js:286`) and so named arrests and named OARI calls; court money; tax multipliers; a citizen's own illness odds (`generationalEventsEngine.js:1551`); petitions; the tracked hospital load against capacity 100.
  - Moves: people and sick ×9.2; admissions, in care, beds about ×9.1; CoveredPopulation becomes 412,688 (the 'unallocated' city − table gap becomes 0); ambulance stays for people followed by name 0.048 → 0.348 a week — all paths about 0.25 → 0.55 (INFERRED: other paths unchanged).

## 3. Knock-ons

1. **Hospital strain (A, A-held, F).** `careJusticeHospitalStrain_` (`careJusticeAccounting.js:978-999`) divides beds by their 8-Cycle middle and adds gain × min(excess, 0.5) to illness (`applyDemographicDrift.js:226-236`). Simulated on census beds C110–C119 (76 → 68): beds 68 → 343 → 618; ratio 4.9, 6.0, 3.6, 2.6, 2.0, 1.6, 1.4; illness +0.01 a week for 5 weeks, then +0.0078, +0.0027 — **+0.061 in total, about 3.75% → 9.8%**, and more illness means more beds (feedback INFERRED). Guard: key on **MethodVersion** — bump `cj-2` → `cj-3` at the basis change and end the middle at a version change the way it already ends at a non-complete Cycle (`:986-987`); 4 weeks of `warming` (`:906`). Not CoveredPopulation (changes weekly). MethodVersion is inside the width `readHospitalCensusTail_` already reads (`applyDemographicDrift.js:481-488`); add it to `names`.
2. **The rebase week reads as a boom (F).** `calculateDemographicShifts_` (`ensureNeighborhoodDemographics.js:487`, 5% bar `:529`, `:547`) flags +822% in 22 hoods → `prioritizeEvents.js:81-87`, `storyHook.js:1042-1046`, `:1165`, `buildCyclePacket.js:725`. Guard: the rebase step rebases the previous values it compares against (`updateNeighborhoodDemographics.js:330`). Scripts' week-over-week diffs against `output/beats/prev/` print one week of +22,000 residents and +20,000 students (`buildNeighborhoodSlice.js:91`, `buildTrendsSlice.js:136-137`, `buildSchoolsSlice.js:102-121`, `buildHealthSlice.js:55`, `:89`, `civisJournal.js:199`) unless prev is regenerated at the new size.
3. **Named rates.** A, B, D move named arrests ×9.2 (against the 09-29 ruling). F moves only ambulance stays, to the one-city odds. One exposure dial covers all three vehicles (`careJusticeService.js:207-215`; `chaosCarsEngine.js:999-1005`); holding the hospital rate under F would need a second, ambulance-only World_Config dial — not recommended.
4. **Fixed thresholds.** Story-seed incident bars are on the city total (unaffected); `HOSPITAL_STRAIN_MIN_MIDDLE` 10 already passed; capacity 100 is tracked-only — keep it there.
5. **School bill (F).** `postPublicSchools_` bills Students × `publicSchoolYearlyCostPerChild` ÷ 4 × rent ratio → ×9.2. The dial seeds at 0 (off, `engine94SheetContract.js:284`); no PUBLIC-SCHOOLS row in City_Treasury C110–C119. If armed before F its value was sized to the table.
6. **The write needs an explicit go (F).** 22 rows × 5 columns from an engine step, never a hand edit.
7. **Stale text (F).** `updateNeighborhoodDemographics.js:119` "table tracks ~11%"; `buildWorldSummary.js:222-225`; `CARE_JUSTICE_BASIS` 'hood-table'; the 2026-10-01 memory; `judicialLifecycle.js:503-506` becomes plainly true.
8. **Hood dials.** CrimeIndex and Sentiment come from crime levels and chaos impacts, not counts; a named citizen hit moves no hood dial (`chaosCarsConfig.js:185`, `:212`; `chaosCarsEngine.js:232-245`). Not opened: MigrationFlow (`applyMigrationDrift.js:395-509`).

## 4. Recommendation

**F: the neighborhood table counts every resident**, tied to World_Population every week, with two guards (the strain middle ends at the method-version change; the shift check's previous values are rebased in the same step). Neither guard is a number. It is the only mechanism under which every count a reader sees sits on the city's 412,688, with every ratio, every crime number, the named-arrest odds, court money and the tax multipliers unchanged; its one moved rate (named hospital stays) is the one-city arithmetic.

**It cannot be done without a ruling.** F reverses the premise of the engine.249 ruling of 2026-09-20 ("table tracks ~11% of the city", `updateNeighborhoodDemographics.js:119`) and the 2026-10-01 reading that the census covers the table. **If the answer is no:** nothing is rescaled; only labels change (the census basis `hood-table` and CoveredPopulation 44,781 beside the city; the summary's hospital figure beside "Pop 412,688").

## 5. Not verified by the agent

The World_Config snapshot being PROD; the writer of World_Population.totalPopulation and why the city outgrows the table; MigrationFlow's inputs; `buildCivicOfficeSlice`, the dashboard, `cityFeedWriter`, `buildNeighborhoodCards`, `seatWake` past grep; `careJusticeAccounting.js:558-569` and `applyGameNightMoments.js:394` read only in part; Phase-5 median incomes for the court figure; strain feedback past 10 weeks; the sports-feed hospital rate (2 in 10 weeks); every steady-state custody and in-care figure (2 × intakes).
