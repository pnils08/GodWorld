# Opus planning agent, 2026-11-30 — a hood's RetailVitality / NightlifeProfile read the hood's own state

Builder 2026-11-30: "send a opus agent out to plan a fix to make shopping touch retail, dont settle for misalignment". Read-only agent output, verbatim. Its line references are its claims until checked at the build.

## Plan: RetailVitality and NightlifeProfile read their own hood's state

The change works without breaking the readers, but there are two caveats you should know first:
1. **The first fire shifts many hoods, even with no targeted effect.** At full weight, hoods move −17% to +29%. That is real sim data reaching the column for the first time, but it would read as 22 neighborhoods jumping. A ramp over 4 Cycles keeps each step inside normal Cycle-to-Cycle churn.
2. **A targeted effect shows up but stays noisy.** A +0.10 retail delta moves its hood's RetailVitality +5.5% to +7.8% on the first Cycle. The writer's own random draw is ±10% per hood (sd ≈ 5.8%), so one Cycle is about one sd of noise. Only a same-seed matched pair proves it.

Nothing was edited or fired. All line references are ones I opened. "Live" numbers come from `output/beats/Neighborhood_Map.jsonl` (C118), `output/beats/prev/` (C117), and the hood dynamics snapshot in `output/carry_forward_c11{7,8}.json` → `PREV_CYCLE_STATE_JSON.neighborhoodDynamics`.

### Premises to correct first
- **The per-hood profile table is already retired.** It was replaced by engine.239 (`536684df8`; writer `v3NeighborhoodWriter.js:116-140`). What remains are two hand tables keyed by the EmployerCharacter label, and they disagree:
  - writer `HOOD_CHARACTER_MODS` `:141-160`
  - dynamics `HOOD_CHARACTER_BY_EMPLOYER` `applyCityDynamics.js:62-78`
  - Example: the `nightlife` label has retail 1.25 in the writer and 1.00 in dynamics; `clinic` has nightlife 0.90 vs 1.10.
  - The writer's retail band constants `:164-167` are also hard-coded, not on World_Config. Changing any of this is the builder's call.
- **The writer runs in Phase 10, not Phase 8.** `Phase10-NeighborhoodMap` (`godWorldEngine2.js:926`) runs after `Phase9-FinalizeCycleState` (`:912`). It writes the sheet directly (`v3NeighborhoodWriter.js:595`). It is skipped in dry-run (`:369-374`), so a dry-run cannot prove this change.
- **Today a targeted delta reaches the hood's row at about 1/22 × 0.28, then gets rounded away.**
  - The city figure is the mean of the hoods (`applyCityDynamics.js:1669-1681`), then blended with retail momentum 0.72 (`:295`, `:1699`).
  - The writer then computes `Math.round(5·retail + 3·publicSpaces)` (`writer:415`).
  - So +0.10 on one hood gives about +0.006 on a base of ~11, which the integer rounding erases.
- **+0.10 is larger than any real single program.** Full-strength retail per domain is 0.03–0.08 (`applyInitiativeImplementationEffects.js:377-400`), multiplied by intensity and funding (`:470-475`). At C118 the log shows "Ivy Hill Revitalization … intensity 0.05", which is +0.004.

### 1. How it works today
**The hood track** (`applyCityDynamics_`, Phase 2 at `godWorldEngine2.js:682`, after initiative effects at `:674`):
- **Pass A (per hood):**
  - The base is the label row × BoomIndex (`hoodCharacterBase_` `:140-154`; retail ×(1+0.10·b) at `:146`; `bases` built at `:858-861`).
  - Then, in order: season, weather by zone, holiday by Scenes, sports, observed feedback, demographics, economy, crime ladder, seeds, lag, microclimate (`:1281-1340`).
  - First Friday by Scenes weight: nightlife ×1.5/1.3/1.2 and retail ×1.3/1.2/1 (`:543-567`).
  - Venue week: nightlife ×(1+0.15x) (`:655`). Hood economy: retail between ×0.90 and ×1.06 (`:732-757`).
  - Clamp to [0.3, 3.0] (`:269`, `:330-339`).
- **Pass B:**
  - capacity friction (`:1383-1395`);
  - 30% carry from the previous Cycle (`:1409-1416`, from `previousCycleState`);
  - sentiment bleed (`:1426-1453`).
- **Pass C:**
  - the initiative/approval fold adds the deltas after momentum and before the clamp (`:1499-1542`, `:1555`);
  - commuter daytime lift: retail up to +12%, traffic up to +8% (`:1562-1569`);
  - clamp (`:1571`).
- **Output:** `S.neighborhoodDynamics` is unrounded (`:1877`), and that is its only assignment in phase*/utilities/lib.
- **City figure:** `dynamics.retail` / `dynamics.nightlife` are the hood mean, then city momentum, then the edition `cityEffects` add (`:1749-1756`), rounded to 2 decimals (`:1842-1851`).
  - At C118: carrier retail 1.38 + edition 0.032, publicSpaces 1.20 + 0.05 (the execution log shows crisisSat 0.00). So the base is about 10.8 and `round()` gives 11. At this level one rounding step is about 9% on all 22 hoods.
- **Live scale and spread (C118 hood dynamics):**
  - retail 1.11–2.11, mean 1.469
  - nightlife 0.995–1.67, mean 1.22
  - publicSpaces mean 1.26
  - The carry has no per-hood traffic: `finalizeCycleState.js:107`, `:695`; the observed keys are sentiment, nightlife, retail, tourism, publicSpaces, communityEngagement.

**The writer:**
- **RetailVitality** (`:525`) = `baseRetail(city) × retailMod × hoodBusinessFactor_ × (1+variance)`, then additive pulse (`:540`) and chaos (`:552`).
  - `retailMod` (`:178-195`, `:265-274`) = label retail × √(hood income ÷ city median), clamped 0.85–1.15 × (1+0.10·Boom) × employer depth (0.93–1.07). It is centred on the city mean and clamped 0.5–1.6.
  - `hoodBusinessFactor_` (`:254-263`) = 1 + 0.01·(hood growth − city median growth), clamped 0.88–1.12, × (1 − closedShare ≤ 0.5).
  - `variance()` = ±0.1 uniform (`:482`).
  - The retail line takes no holiday mod.
- **NightlifeProfile** (`:506`) = city nightlife × label nightlife × holiday mod (First Friday ≥3 ×1.4 `:704`; NewYearsEve/Halloween hood literals `:685-695`; venue ×(1+0.8x) `:737`) × variance.
- **NoiseIndex** (`:403`, `:507`) = (city traffic·5 + weather) × label noise × holiday noise + variance·2.
- **Live column scale:** RV 5.2–17.5 (median 9.61); NL 0.67–2.24. C117→C118 churn per hood: median |ΔRV| 4.7%, mean 9.9%; 11 of 22 hoods moved ≥0.5.

**The G-EC33 precedent** (`82b7f2ebc`, S273; writer `:103-114`, `:527-534`):
- Each hood's base became `S.neighborhoodDynamics[name].sentiment`.
- The city scalar was demoted to a ×0.15 nudge.
- A hood with no dynamics entry falls back to the city scalar.
- It was proven with a same-seed harness: `scripts/testNeighborhoodLoop.js:500-547` (C6, with a fallback assertion at `:546`).

### 2. Who reads the two columns
Almost every reader measures against the city median or z-scores, so a change in spread moves standing, not scale. Through `S.neighborhoodState` (`loadNeighborhoodState.js:70`, `:82`, `:127`, `:136`), meaning last Cycle's row:

**Relative readers (safe):**
- `applyBusinessDynamics.js` hood score (`:534`, `:270-282`, unit `bizHoodUnit_vitality` 8, `engine94SheetContract.js:96`)
- `applyMigrationDrift.js:428`, `:470-471` (×1.15 / ×0.85 median)
- `neighborhoodTrajectoryEngine.js:197-199` (×1.15 / ×0.85 mean)
- `updateCrimeMetrics.js:1132` (ratio to median)
- `updateTransitMetrics.js:255-268` (±0.5 clamp)
- `generateCitizensEvents.js:2307`
- `updateCivicApprovalRatings.js:154`
- `bizNightlifeMedian_` (`applyBusinessDynamics.js:284-296`, `:731`)
- `sportsWeekRecord.js:347`

**Absolute thresholds (count of hoods past each, today → after the change):**

| Threshold | Where | Today (C118) | w=0.25 | w=1 |
|---|---|---|---|---|
| `bizSuccessVitalityHigh` 9.0 | `engine94SheetContract.js:62`; `applyBusinessDynamics.js:481` | 11 | 11 | 12 |
| Crisis RV ≤ 5.0 and z ≤ −1.5 | `generateCrisisBuckets.js:54`, `:298-301` | 0 | 0 | 0 |
| Migration/trajectory above ×1.15 median | see above | 9 | 9 | 8 |
| Migration/trajectory below ×0.85 median | see above | 8 | 8 | 10 |
| Auditor `RETAIL_DECAY` ΔRV ≤ −0.5 | `detectMathImbalances.js:55`, `:164-176` | — | 0 | 12 |

- The decay flag fires about 4 times at w=0.5, so expect transient auditor findings during the ramp.
- `draftContentRows.js:269`, nightlife ≥ 0.7: Baylight, Brooklyn, Glenview and Adams Point sit at 0.67–0.73, so expect flips at the margin.
- `detectMathImbalances.js:371` (r ≥ 0.5) and `detectIncoherence.js:46` (step 0.5): not affected.
- Display only: `buildWorldSummary.js:108`, `:393-397`; `dashboard/server.js:758`, `:993`; `lib/neighborhoodSlice.js:63`; `buildCivicVoicePackets.js:119`, `:377`; `buildNeighborhoodCards.js:551`; `cron-civic-run.js:376`.
- **Stage-3 gate:** `civicInitiativeEngine.js:3598-3600` (a mirror of `lib/initiativePhaseContract.js:250-263`) keeps economic/workforce/sports `playable:false`. The matched-control finding is at `:216-221`; the BACKLOG engine.252 row is at `:526`. This change is the lever engine.252 lacks; making those domains playable stays the builder's call.

**Readers of `S.neighborhoodDynamics`** (none are changed by this plan):
- `updateCrimeMetrics.js:164`, `:260`, `:1209`
- `updateTransitMetrics.js:326`
- `buildCityEvents.js:237`
- `getNeighborhoodDynamics_` (`applyCityDynamics.js:1919`, used by generateCitizensEvents)
- `runCivicRoleEngine.js:386`
- `buildNightLife.js:109`
- `applyStorySeeds.js:760-1147`
- `cityEveningSystems.js:403`
- `buildCyclePacket.js:591`
- `finalizeCycleState.js:107`

### 3. Feedback loops
- **No direct loop is added.** `applyCityDynamics` never reads RetailVitality or NightlifeProfile; the only mentions are header comments `:15-16`.
- **Existing loop, unchanged:** column → business hood score → growth → `hoodBusinessFactor_` → column. It is bounded by the 0.88–1.12 clamp, the biz drift cap, and centring on the city median (`applyBusinessDynamics.js:647-652`).
- **Path this change newly closes:**
  - column → business growth and job shedding → `careerSignals.businessDeltas` → `hoodOfJobMoves_` (`economicRippleEngine.js:156-170`) → `S.neighborhoodEconomies` (`:1060`) → carried (`loadPreviousEvening.js:350-361`) → `applyEconomyLocal_` → hood retail → column.
  - Bound: the economy term is at most ±6% (`applyCityDynamics.js:740-743`), and the mood bands are ×0.90–×1.06 (`:750-755`). Combined with the seeds' ×1.04 (`:1216`), the hood retail moves within about 0.80–1.17. It lags one Cycle, carries 30%, and is clamped to [0.3, 3.0].
  - The step where growth turns into businessDeltas is NOT CONFIRMED.
- **Nightlife path:** column → crime QoL "street" term (`updateCrimeMetrics.js:1132`) → spikes → crime ladder nightlife ×0.90–0.96 (`applyCityDynamics.js:835-850`). It only fires on carried spikes, so it is bounded.
- **The normalization stops runaway:** the hood factor is its own value over the hood mean, so a citywide rise moves no hood.

### 4. Design (smallest change)
**Remove double counting at the source.** The hood track already contains the label and Boom effects that the writer's `retailMod` also applies. The writer should read only what the hood track adds beyond its character base:
- **Phase 2 publishes one new field:** `S.neighborhoodCharacterBase[hood] = {retail, nightlife, traffic}` from `bases` (`applyCityDynamics.js:858-861`), next to `:1877`. `S.neighborhoodDynamics` itself is unchanged.
- **Why publish it rather than call into `applyCityDynamics.js`:** several harnesses load the writer without that file (`testNeighborhoodLoop.js:103`, `businessOwnerDials.test.js`, `eveningSeedHoods.test.js`), and calling `hoodCharacterBase_` from the writer would break them.

**Per metric k ∈ {retail, nightlife, traffic}:**
- `q_h = nd[h][k] / charBase[h][k]`
- `own_h = 1 + w_k(cycle) · (q_h / mean(q) − 1)`
- The mean is taken over hoods that have a finite q.
- A hood with no dynamics entry or no base gets `own_h = 1` and is left out of the mean. This is the G-EC33 fallback, and it also covers the C6 fixture that carries only sentiment.

**Columns:**
- **RetailVitality** = `round2(max(0, baseRetail × retailMod × bizF × own_retail × (1+variance())))`, then pulse and chaos as today.
  - The city scalar still sets the level: `baseRetail` at `:415` is unchanged, including the edition add and city momentum. The hood's own state sets the hood's standing.
  - Keep the integer `round` so the change does not also shift all 22 hoods at once (today 10.8 → 11). Whether to drop it is a separate builder call.
- **NightlifeProfile** = `baseNightlife × profile.nightlifeMod × hShared^(1−w_n) × hWriterOnly × own_nightlife × (1+variance())`.
  - Split the writer's holiday nightlife factor in two:
    - lifts dynamics already applies per hood: First Friday (`:704`) and venue week (`:737`);
    - writer-only hood literals: NewYearsEve and Halloween (`:686-694`). Dynamics applies those holidays citywide (`:585`, `:587`), and the normalization cancels them.
  - Without the split, First Friday hoods with weight ≥3 get ×1.4 × 1.25 relative on nightlife.
  - eventMod and noiseMod are untouched.
- **NoiseIndex:** the same shape on traffic, with its own dial seeded 0 (off).
  - It is the same misalignment, and transit programs emit traffic +0.10.
  - But there is no per-hood traffic in the carry, so its first-fire shift is NOT CONFIRMED.
  - Its only engine reader is illness density (`updateNeighborhoodDemographics.js:434`, `:457`, clamp 0.6–1.6 against the population-weighted mean).
  - Arm it only after a bench measures its shift.
- **No new `rng()` calls.** The draw order stays the same, so a same-seed pair isolates the change exactly. `Math.random` is never used.

**World_Config dials** (new `ENGINE<NNN>_CONFIG_SEEDS` plus `ensureEngine<NNN>Config_` in `engine94SheetContract.js`, following the `ENGINE290` pattern at `:358-389`; reader built like `transitDials_` in `updateTransitMetrics.js:106-118`; self-arm call next to `godWorldEngine2.js:605`; the engine number is not assigned yet):

| Key | Seed | Range | Meaning |
|---|---|---|---|
| `hoodOwnRetailWeight` | 1 | 0–1 | full weight for retail |
| `hoodOwnNightlifeWeight` | 1 | 0–1 | full weight for nightlife |
| `hoodOwnNoiseWeight` | 0 | 0–1 | noise stays off |
| `hoodOwnRampStartCycle` | 0 | 0–100000 | 0 = off, so w=0 and output is identical to today |
| `hoodOwnRampCycles` | 4 | 1–52 | length of the ramp |

- `w_k = weight_k × min(1, (cycle − start + 1) / rampCycles)`. It is deterministic and needs no carry state.

### 5. Expected shift, from C118 (C117 in brackets)
These multiply the row with the C118 chaos carry stripped out first. That carry is an approximation of the applied fold (NOT CONFIRMED). Pulse is unknown. C118 was a First Friday Cycle.

**With no targeted effect, at w=1 the retail factor ranges 0.865–1.288 (sd 0.14):**

| Hood | RV today | RV at w=1 | Factor |
|---|---|---|---|
| Downtown | 17.52 | 22.25 | ×1.27 [×1.19] |
| Jack London | 16.82 | 21.66 | ×1.29 [×1.20] |
| West Oakland | 14.64 | 17.84 | ×1.22 [×1.26] |
| Uptown | 17.14 | 21.05 | ×1.23 [×1.08] |
| Temescal | 8.17 | 9.36 | ×1.15 |
| Grand Lake | 13.88 | 12.38 | ×0.89 |
| Adams Point | 6.93 | 6.03 | ×0.87 |
| Brooklyn | 8.85 | 7.73 | ×0.87 |
| San Antonio | 6.05 | 5.24 | ×0.87 |
| East Oakland | 7.91 | 6.84 | ×0.87 |
| Glenview | 5.20 | 4.58 | ×0.88 |

- The rest are between ×0.90 and ×1.07.
- The drivers are commuter daytime lift, hood economy, and the First Friday retail lift. First Friday retail is new to RetailVitality, because the writer's retail line takes no holiday mod.
- **Shift by weight:** −17%..+29% at w=1; −8.6%..+14.4% at w=0.5; −4.3%..+7.2% at w=0.25. Each ramp step of 0.25 stays inside the median 4.7% / mean 9.9% Cycle-to-Cycle churn.
- **Nightlife factor at w=1:** 0.958–1.105 at C118 (KONO and Uptown ×1.10 are First Friday). At C117 it was 0.948–1.083.

**A +0.10 retail delta on one hood, at w=1:**
- First Cycle: factor +0.10 / charBase_h / mean q × 21/22, which is +5.5% to +7.8%. In points: Glenview +0.34, Ivy Hill +0.50, Laurel +0.52, Grand Lake +0.70, Downtown +1.28, Jack London +1.39.
- If sustained every Cycle, it settles at d/0.7 (the fold lands after momentum, `:1521`, and carries 30%, `:1412`): +7.9% to +11.1%.
- Against the ±10% draw (sd 5.8%), that is about 1.1 sd on the first Cycle and about 1.6 sd once settled.

### 6. Proof
**Harness, before any fire.** Add a new C-block in `scripts/testNeighborhoodLoop.js` on the C6 pattern (`:500-547`) that checks:
- With the same seed, adding +0.10 retail to one hood's `nd` multiplies that hood's RV by exactly 1 + the predicted step, and moves the others by −step/22.
- At w=0 the output is byte-identical to the current code.
- A hood with no entry gets factor 1.
- A First Friday hood with weight ≥3 does not get the nightlife lift twice.
- C6a–d still pass, which also confirms the draw order is unchanged.

**Other tests:**
- `scripts/perHoodDynamics.test.js`: `S.neighborhoodCharacterBase` equals `bases`, and the `nd` schema is unchanged.
- `scripts/engine94SheetContract.test.js`: the new seeds are valid.

**Test files that load the touched code:**
- Writer: `scripts/eveningSeedHoods.test.js`, `perHoodDynamics.test.js`, `pulseFoldNormalize.test.js` (reads the source text `:10`), `sportsWeekCity.test.js`, `businessOwnerDials.test.js`, `hoodBlindTables.test.js`, plus the harness `scripts/testNeighborhoodLoop.js`.
- `applyCityDynamics.js`: `scripts/activityObservationsCarry`, `eveningSeedHoods`, `hoodBlindTables`, `hoodEconomyRelative`, `perHoodDynamics`, `sentimentRestingLevel`, `sportsWeekCity` (`.test.js`), and `phase05-citizens/applyBusinessDynamics.test.js`.
- `engine94SheetContract.js`: 21 suites, including `scripts/engine94SheetContract.test.js` and `lib/initiativePhaseContract.test.js`.

**Sandbox: a matched pair from one bench snapshot and seed.** Which bench to use is in `docs/reference/DEPLOY.md`; I did not read it.
- **Arm A:** ramp off.
- **Arm B:** ramp start set to this Cycle, with w=1 forced (rampCycles=1).
- **Arm C:** B plus one economic motion on one hood.
- **Predict before firing:** have the writer log q, mean q, w and own per hood. Then B/A per hood should equal `own_h` to 2 decimals, before pulse/chaos adds. C/B on the target hood should equal 1 + the step computed from the logged base. Every non-target hood should move by about −step/22.
- **Tabs to read:**
  - `Neighborhood_Map` A–O: only RetailVitality and NightlifeProfile differ between arms; CrimeIndex, EventAttractiveness, Sentiment and NoiseIndex are identical.
  - `World_Config`: the new keys are seeded.
  - `Ripple_Ledger`: the `initiativeNeighborhoodEffects` fold row names the target hood (`applyCityDynamics.js:1622-1635`).
  - `Engine_Errors`: no rows from `Phase10-NeighborhoodMap`.
- **Live:** set the ramp start to the next Cycle and expect per-Cycle shifts within the w=0.25 band above.

### Task list, in order
1. `engine94SheetContract.js`: add the seeds and the ensure function. In `godWorldEngine2.js`, add the self-arm call next to `:605`. Check whether the second entry point (around `:2381`) also needs it — NOT CONFIRMED.
2. `applyCityDynamics.js:1877`: publish `S.neighborhoodCharacterBase`. The post-write hook will flag the new field; the writer is its reader.
3. `v3NeighborhoodWriter.js`:
   - compute the dials and q means after `:475`;
   - apply `own` at `:506`, `:507` and `:525`;
   - split the nightlife holiday factor in `buildHolidayNeighborhoodMods_` (`:697-739`);
   - add the per-hood log line;
   - update the header comment (`:1-26`).
4. Tests as in section 6, and run every listed suite.
5. Docs in the same commit:
   - `/stub-engine` (STUB_MAP);
   - the RetailVitality and NightlifeProfile column notes in SIMULATION_LEDGER and SCHEMA;
   - ENGINE_COUPLING_MAP for the new edge (check with `/coupling-check`).
6. Run the bench pair, then on live set `hoodOwnRampStartCycle`.

### Risks
- First-fire re-ranking at full weight (section 5). The ramp is the mitigation.
- Nightlife double counting if the step 3 split is skipped.
- First Friday Scenes and commuter lift now raise RetailVitality for KONO, Uptown, Downtown, Temescal, Jack London and the employment centres. That is real sim data, but it is new behaviour.
- The bus's hood keys are raw trimmed tracker strings (`applyInitiativeImplementationEffects.js:466-470`), and the fold matches by exact name (`applyCityDynamics.js:1513`). A child-area name or a misspelling never lands. Whether the tracker values are always canon names is NOT CONFIRMED.
- Even after this change, the size of a real program's effect is small against the random draw. The `DOMAIN_EFFECTS` sizes are the builder's call.

### 7. Other per-hood state the row ignores (list only)
- NoiseIndex uses city traffic only; the hood's own traffic is ignored (`v3NeighborhoodWriter.js:403`, `:507`).
- EventAttractiveness is built from citywide counts (`:297-344`, `:412`, `:526`). The hood's culturalActivity and its own seed weight (`S.storySeedSignals.byHood`, `applyCityDynamics.js:1251`) are ignored.
- The RetailVitality base uses the city's publicSpaces (`writer:415`). The hood's publicSpaces, tourism, culturalActivity and communityEngagement have no column (row at `:572-578`).
- Sentiment counts the Creation Day lift twice: the writer's hood mod +0.1 (`:718`, `:504`) on top of dynamics' Scenes Creation Day +0.05 (`applyCityDynamics.js:577-579`), already in the hood's own sentiment.
- The two label tables disagree: `v3NeighborhoodWriter.js:141-160` vs `applyCityDynamics.js:62-78`.
- The writer's NewYearsEve and Halloween boosts are keyed by hood name (`v3NeighborhoodWriter.js:685-695`), while dynamics applies the same holidays citywide (`applyCityDynamics.js:585`, `:587`).

### Critical Files for Implementation
- /root/GodWorld/phase08-v3-chicago/v3NeighborhoodWriter.js
- /root/GodWorld/phase02-world-state/applyCityDynamics.js
- /root/GodWorld/phase01-config/engine94SheetContract.js
- /root/GodWorld/phase01-config/godWorldEngine2.js
- /root/GodWorld/scripts/testNeighborhoodLoop.js
