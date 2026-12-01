# Opus planning agent, 2026-12-01: the `housing` and `building` molds reach what their names promise

Builder's standing word: "dont settle for misalignment when you see it". This is read-only agent output; treat its line references as claims until they are checked at the build. Nothing was edited, fired, synced or written to a sheet. Anything marked NOT CONFIRMED was not opened or run.

**About the line numbers.** `applyInitiativeImplementationEffects.js` and `engine94SheetContract.js` were re-read at the end of this session. The working tree carries engine-sheet's uncommitted clinic edits (`git status`: M on both), so those numbers will shift as that work lands.

**Live data:**
- HousingPressure C103–C118 (16 Cycles × 22 hoods): `output/engine_audit_c1{03..18}.json` → `snapshots.Neighborhood_Map`.
- `output/beats/Neighborhood_Map.jsonl` (C118) and `prev/` (C117), plus the same files at `45cba0e6e`, `5472ca631` and `bcb57cbc9`.
- `output/beats/Business_Ledger.jsonl` + `prev/`, and `output/beats/Household_Ledger.jsonl`.
- `output/simulation_ledger_snapshot.jsonl` (2026-11-29).
- One read-only pass over live World_Config (the biz dials). No `civicMold_*` row is on live yet.
- The M9 bench snaps (`snap-*.json`) carry only Sentiment, RetailVitality, NightlifeProfile and EventAttractiveness per hood. They have no HousingPressure and no Business_Ledger, so neither channel's numbers can be read from the existing bench.

## 0. The gap, confirmed

The seeds are at `engine94SheetContract.js:544` and `:546`:
- `civicMold_housing` = sentiment 0.1, communityEngagement 0.06, run 16.
- `civicMold_building` = retail 0.08, traffic 0.06, nightlife 0.04, sentiment 0.06, run 20.

The mold shape (`:535`) allows only sentiment, retail, nightlife, traffic, publicSpaces, communityEngagement, schoolQuality and health.

A motion lands its channels on `S.initiativeNeighborhoodEffects` (`applyInitiativeImplementationEffects.js:470-484`). That bus has four readers, and none of them touches housing or jobs:
- the fold, which reads six fixed fields (`applyCityDynamics.js:1499-1500`);
- the school drift, which reads schoolQuality (`updateNeighborhoodDemographics.js:711,733`);
- business dynamics, which reads `advanced` and the sign of `sentiment` (`applyBusinessDynamics.js:626,737-738`);
- civic role lines (`runCivicRoleEngine.js:224-226`).

The old `DOMAIN_EFFECTS.housing` (`applyInitiativeImplementationEffects.js:387-389`) is mood only.

The live housing-sounding rows do not move pressure either. INIT-001 West Oakland Stabilization Fund and INIT-010 Tenant Defense Fund are both `economic`. The fund's grants (engine.259) reach 4 households on the ledger. This is a sibling gap: list only, not this job.

## 1. HOUSING — where the numbers live

| Neighborhood_Map column | Writer | Inputs | Stock or recomputed |
|---|---|---|---|
| **HousingPressure** 0–10 | `neighborhoodTrajectoryEngine.js` only (its comment `:164-168`; Phase5-Trajectory at `godWorldEngine2.js:771` and `:2492`, both entry points) | last value + trajectory step: growth +1 at momentum ≥7 else +0.5, steady −0.5, decay −1 (`:228-232`); the relocation deltas (`:242-248`); clamp 0–10 (`:258`) | **stock**, cell intent (`:276-279`) |
| **MedianRent** | same engine, `:301-311` | `hoodRentFromIncome_` = share × MedianIncome ÷ 12 (`loadNeighborhoodState.js:37-50`); income +0.2% / −0.1% a Cycle on trajectory (`:65-72`, `:288-297`) | rendered each fire from income; **pressure plays no part in rent** |
| **RentShare** | **no engine writer** (read at `loadNeighborhoodState.js:81` and trajectory `:128`) | per-hood share, blank = `hoodRentShare` 0.30 | static |
| **MigrationFlow** −5..+5 | `applyMigrationDrift.js` Phase 6 (`:506`) | median-relative crime, sentiment, retail, events and hood mood, with rInt dice (`:452-475`) | recomputed each fire |

**Finding: the relocation → pressure edge is dead.**
- Migration publishes `S.relocationPressureDeltas` (`migrationTrackingEngine.js:896-900`) *after* Phase5-Trajectory has run.
- Trajectory reads it at the start of the next fire (`:167`).
- No carry exists: `grep relocationPressureDeltas` finds only those two files, and nothing in finalizeCycleState or previousCycleState.
- The data agrees. Across 330 hood-weeks (C103–C118) every step is 0 (191), +1 (69), +0.5 (18) or −0.5 (52). There is never a 0.1 / −0.05 multiple.
- So households moving never touch pressure. This needs a new row or a gap-log line; it is not this job.
- It also means a housing channel has no "arrivals refill it" loop.

**Live HousingPressure, C103 → C118:**
- **Ran 1.5 → 10 and pinned:** Downtown (+1 a Cycle from C105), Jack London, Uptown; Fruitvale 0 → 10.
- **Rising:** West Oakland 0 → 7.5 (+1 a Cycle since C113); Grand Lake 0 → 7; Piedmont 0 → 2.5.
- **Easing:** Temescal 5.5 → 0; Lake Merritt 4 → 0.
- **At C118:** 13 hoods at 0 and 4 at 10, so **17 of 22 sit on a wall**.
- MedianRent: about +6/week in growth hoods (Downtown 3067 → 3085), about −2 in decay hoods.

**The household side:**
- **Leases are frozen at signing.** `MonthlyRent` is written only at formation, move or purchase:
  - `householdFormationEngine.js:442,478,857`
  - `migrationTrackingEngine.js:944`
  - `generationalWealthEngine.js:2071`
  - `generationalEventsEngine.js:1327`
  - `processAdvancementIntake.js:3105`
  - `bondEngine.js:2640`
- **Displacement risk** adds `floor(pressure/2)` (`migrationTrackingEngine.js:247`). It reads the committed sheet (`:203`, `:305-327`), so it lags one fire.
- **Intent:** risk ≥8 → planning-to-leave, ≥5 → considering, else staying (`:425-431`).
- **Relocation destination score** subtracts `pressure/4` (`:607`). It reads the same-fire `S.neighborhoodTrajectory` (`:556-565`). This is "who can move in".
- **Other readers:**
  - the friction tint at `dialHoodPressureBar` 3 (`runNeighborhoodEngine.js:701`);
  - citizen life lines at the same bar (`generateCitizensEvents.js:2278-2284`);
  - the credit cost factor above 7 (`generationalWealthEngine.js:367-368`);
  - the school-quality cause (`updateNeighborhoodDemographics.js:716,740`);
  - crime QoL (`updateCrimeMetrics.js:1133`);
  - crisis buckets (`generateCrisisBuckets.js:321`);
  - the settled-in verdict, below 7 (`migrationTrackingEngine.js:511-519`);
  - the HOUSING_PRESSURE_HIGH hook at ≥8 (trajectory `:412-421`).
- The trajectory score does not read pressure (`:184-217`), so a channel opens no loop.

**Residents (snapshot).** At pressure 10 the hood alone gives +5 risk, which is the considering line by itself.

| Hood | Residents | Risk 5 | Risk 7 | Risk 8 | Intent |
|---|---|---|---|---|---|
| Downtown | 86 | 41 | 41 | 3 | 83 considering, 3 planning |
| Fruitvale | 102 | 35 | 57 | 6 | — |
| Jack London | 67 | 23 | 40 | 2 | — |
| Uptown | 79 | 29 | 44 | 1 | — |

## 2. HOUSING — the smallest honest channel

**Channel `housing=<points>`: HousingPressure eased by this many points a Cycle at full strength, for the run, fading. It rides the column's one writer.**

- **Read point.** `neighborhoodTrajectoryEngine.js`, after `:248` and before the clamp `:258`:
  `pressure -= Number((S.initiativeNeighborhoodEffects[hood] || {}).housing) || 0`.
  - The bus lives the whole Cycle (`applyInitiativeImplementationEffects.js:946-949`).
  - Add the amount to `S.neighborhoodTrajectory[hood]` and write one `recordRipple_` row per fire (the shape at `:332-354`).
- **What it does to a life:**
  - **Same fire:** the hood scores better for movers (`:607`).
  - **Next fire:**
    - Each resident's risk falls by `floor(p/2)`. Downtown 10 → 9.5 takes 41 citizens from risk 5 (considering) to 4 (staying), unless their own rent burden holds them there, and the 3 at risk 8 leave planning-to-leave.
    - Below 3 the rent-friction lines stop.
    - Below 7 a cost-driven mover's ten-week verdict reads "the move worked".
    - Schools get a small push.
  - No rent, lease or house price changes.
- **Scale.** A booming hood gains +1 a Cycle, so **under 1 does nothing in the four hoods at 10**. At 0 there is nothing to ease. Simulated paths, run 16, fade 1 → 0.2 (`planMotionEffect_`), at fires 1/4/8/16/20:

| housing | Downtown (10, +1/Cycle) | West Oakland (7.5, +1) | Rockridge (4, +0.5) |
|---|---|---|---|
| 0.5 | 10/10/10/10/10 | 8/9.65/10/10/10 | — |
| 1.0 | 10/10/10/10/10 | 7.5/7.8/8.9/10/10 | — |
| **1.5** | 9.5/8.45/8.11/10/10 | 7/5.96/5.62/8.54/10 | 3/0.46/0/0.18/2.18 |
| 2.0 | 9/6.6/4.8/6/10 | 6.5/4.1/2.3/3.5/7.5 | — |

  The relief is temporary by the hood's own physics. The number lives in the mold text.
- **FAILED (×−0.6).** It is invisible at 10 and at 0 (a steady hood bleeds 0.5), and it brings a rising hood to 10 sooner: Rockridge 4 → 10 by fire 8 at 1.5. A "no" builds nothing, so nothing should tighten. That is the clinic's precedent (`applyInitiativeImplementationEffects.js:486-489`). **Recommend pass-only.** The fail's mood drag stays (ruling 5).
- **Untouched:**
  - the one rent rule (`hoodRentFromIncome_`);
  - RentShare;
  - existing leases;
  - the fold's six fields;
  - `DOMAIN_EFFECTS`;
  - the trajectory score.
- **Not recommended — a rent channel.** It would change the rule every lease and house price reads, reach only newcomers, and snap back at run end.

## 3. BUILDING — where the numbers live

- **Opening a business.** The only engine mint is the family heritage roll (`generationalWealthEngine.js:3233-3330`): 0.15/0.25/0.40 by tier (`:2578-2582`), 12-Cycle cooldown, born in the staker's own hood (`:3294`). A motion cannot steer it.
- **Closing a business** (`applyBusinessDynamics.js:779-821`): a negative streak ≥8 AND revenue below 40% of the class mint. Shedding starts once the streak passes 4 (`:823-827`).
- **Growth_Rate** (`bizDriftOne_` `:416-512`):
  - events capped ±1: an advance +1 (`:438`), a failing initiative −0.5 (`:439`), plus chaos, coverage, sports and weather;
  - **the hood's resting level:** `bizHoodPull 0.2 × ((classMiddle + hoodScore × bizHoodSpan 5) − track)`, capped ±1.5 (`:475-477`). It applies only to hood-following businesses: not ≥1000 staff, not a franchise, and the hood must have a score (`:688-694`, `:742`);
  - noise ±0.25, × vol 0.5–1.5, drift cap ±1.
- **Jobs.**
  - Openings = `Employee_Count × Growth_Rate/100/52` (`runCareerEngine.js:1902-1907`), and only the jobless are hired (`:1797-1815`).
  - The snapshot has **4 matchable jobless citizens** (Active, blank employer, SkillTags). 119 more have a blank employer and no SkillTags (ages not checked); the matcher skips them (`:1812`). 633 work at a BIZ, 223 are self-employed, 70 untracked.
  - Promotions: `growth/100/52 × tracked staff × 0.1` (`:654`).
  - The civic opening path is engine.260: tracker `BizID` + `OpenTrackedSlots` → `S.civicOpenSlots`, for any row Type (`civicInitiativeEngine.js:3916-3926`). It may pull an *employed* climber (`runCareerEngine.js:1820-1891`).
- **To the hood row.** Revenue-weighted hood growth goes through `hoodBusinessFactor_`, about +1% RetailVitality per pp against the city median, clamped 0.88–1.12 (`v3NeighborhoodWriter.js:243-263`).
- **Live, C117→C118:** median per-business |ΔGrowth| is 0.9–1.5pp a Cycle.

| Hood | Median Growth_Rate | Staff | Hiring capacity / week |
|---|---|---|---|
| Laurel | 0.18 | 111 | 0.01 |
| Brooklyn | 0.15 | — | — |
| San Antonio | 0.32 | — | — |
| Dimond | 0.67 | — | — |
| Glenview | −1.53 | — | — |
| Ivy Hill | −3.01 | — | — |
| West Oakland | — | — | 1.8 |
| Downtown | 10.46 | 6826 | 15.5 |

- **No old path** moves business openings or jobs for a hood. `advanced` fires once on a phase change, and motions never set it.

## 4. BUILDING — the smallest honest channel

**Channel `business=<pp>`, named for what it moves: added to the resting Growth_Rate of every hood-following business in the motion's hoods, for the run, fading.**

The name `jobs` would promise what it barely does.

- **Read point.** `applyBusinessDynamics.js:737-742` sets `inputs.businessPp = followsHood ? (Number((initHood[hood] || {}).business) || 0) : 0`. In `bizDriftOne_` at `:476` the resting level becomes `(mid + hs × bizHoodSpan + inputs.businessPp)`.
  - It is gated by the same `hs` / `mid` test, so institutions, franchises and City-wide rows get nothing.
  - **An event-term push was rejected:** a business without a hood pull would ratchet permanently.
  - The pull delivers the level and takes it back after the run. The caps hold, and there are no new draws (`seedUnit_` per business).
- **What it does to a life:**
  - The hood's shops grow: revenue up, hiring windows more frequent.
  - The hood's RetailVitality rises about 1% per pp (stacks with M11).
  - A tracked worker's promotion odds rise a little.
  - **Plainly:** with about 4 matchable jobless citizens, few new openings get a person. Ledger numbers move; lives move little.
- **Scale.** Simulated Δgrowth, run 20, at fires 1/4/8/12/20/30:

| business | vol | Δgrowth pp, fires 1/4/8/12/20/30 |
|---|---|---|
| 1 | 1 | 0.20/0.55/0.68/0.64/0.39/0.04 |
| **2** | 1 | 0.40/1.10/1.36/1.28/0.77/0.08 |
| 2 | 1.2 (retail) | peak 1.43 |
| 3 | 1 | 0.60/1.65/2.04/1.91/1.16/0.12 |

  `business=2` peaks at about one normal week's churn and lifts Laurel's shops (median 0.18) clear of zero.
- **FAILED (×−0.6):** −0.86pp peak. In Laurel, Brooklyn, San Antonio, Dimond, Glenview and Ivy Hill (median <1pp) that tips shops negative and starts streaks, with shedding after 4. **Recommend pass-only.**
- **The fuller version, later — "the building holds jobs".** A passed building motion mints one Business_Ledger row in its hood and sets the motion row's `BizID` + `OpenTrackedSlots` (`slots=<n>` in the mold text). The existing engine.260 path then fills those slots, including with employed climbers. This is a **new mint path** (an engine.96 BIZ-id allocator, `generationalWealthEngine.js:3283-3300` pattern; an append intent; two tracker cell intents; the tenant's class and name). It is not the small channel.
- **Untouched:** the event term, the stall drag, the class middles, `DOMAIN_EFFECTS`, the heritage roll, the matcher, and the fold.

**Finding (the builder ruled "keep" on 12-01; this gives its size, it is not a new call).**
- `initiativeFailing` is binary: any negative sentiment on the bus gives −0.5 event every Cycle (`:439`), not faded.
- By algebra (pull 0.2), that settles near −2.5pp on followers. Institutions settle at 0.05, so the drag runs toward −10pp.
- With runs of 16 and 20, that is 16–20 weeks of it. On Glenview, Laurel and Dimond (medians ≤0.7) it can start shedding.
- **NOT CONFIRMED on the bench:** the M9 run failed a park on Glenview, but the snaps carry no Business_Ledger. Read it in the proof run below.

## 5. Build tasks

1. **Shape.** Add `housing|business` to `CIVIC51_MOLD_SHAPE` (`engine94SheetContract.js:535`) and the mirror (`lib/civicMolds.js:6`). Words in `CHANNEL_WORDS` (`:7-10`): "housing pressure eased", "business growth".
2. **Mold line.** `moldLine` (`lib/civicMolds.js:58`) shows nothing for these on a fail, the same as health needs.
3. **The bus.**
   - Add `housing: 0, business: 0` to **both** hood-object initialisers: motion `applyInitiativeImplementationEffects.js:475-477` and old path `:764-770`.
   - The motion copy keeps only keys the object already has (`:480`). If an old row in the same hood made the object first, the channel is **silently dropped**.
   - A pure `motionPassOnly_(plan, funded)` returns 0 on a fail, next to `motionHealthIntensity_`.
4. **Readers.** Trajectory `:248–258`. Business `:737-742` and `:476`.
5. **Seeds:** `civicMold_housing` gains `housing=1.5`; `civicMold_building` gains `business=2`.
   - The ensure step adds only missing keys and never rewrites an existing row (`engine94SheetContract.js:895-915`, read).
   - Wherever the mold rows already exist (the bench now; live once seeded), the new text is written once, on the bench sync and on live by his word.
6. **Docs in the same commit:** STUB_MAP, ENGINE_COUPLING_MAP (the bus → trajectory and business edges), and the HousingPressure column note.

## 6. Determinism and proof

- **No new rng.** Trajectory has no dice. Business uses `seedUnit_`. Writes stay as the existing Phase-10 intents: the HousingPressure cell intent and the Business_Ledger range intent (`applyBusinessDynamics.js:868-875`).
- **Pure tests:**
  - **`scripts/civicMotion.test.js`:** the shape accepts housing and business; a failed mold gives 0 on both and non-zero mood; an old-path object made first still carries both keys.
  - **A trajectory case** (the `scripts/migrationRelocation.test.js` harness, which loads that engine):
    - 7.5, growth, momentum ≥7, housing 1.5 → 7.0;
    - 10 + growth, housing 0.5 → 10;
    - 0, decay → 0;
    - no bus → unchanged.
  - **`phase05-citizens/applyBusinessDynamics.test.js` → `bizDriftOne_`:**
    - with `businessPp` 2, vitMod rises by exactly 0.2 × 2;
    - hs null → none;
    - ≥1000 staff → none;
    - the ±1.5 cap holds.
  - **The `lib/civicMolds` parity test.**
- **Sandbox matched pair from one live sync.**
  - **Setup.** Control run vs motion run. Housing on West Oakland (rising, not pinned), housing on Downtown (the wall), building on Laurel. Add HousingPressure and Business_Ledger Growth_Rate / Annual_Revenue to the snap and `compare.js` first.
  - **The landing fire is the fire after the vote** (C120 on the M9 bench).
  - **Clean lines at that fire:**
    - HousingPressure (Phase5-Trajectory, `:771`) and Growth_Rate / Annual_Revenue (Phase5-BusinessDynamics, `:740`). Both are computed before any draw the change could shift.
    - **Predict:** target HousingPressure = control − housing × strength × funded, unless the 0 / 10 clamp binds. Downtown = min(10, control + 1 − 1.5) → 9.5. Laurel followers' Growth_Rate = control + 0.2 × 2 × vol (their class vol), unless the drift cap binds. Every other hood and business is identical.
  - **Same-fire knock-ons:**
    - The target hood's RetailVitality moves through `hoodBusinessFactor_`.
    - Relocation reads the lowered pressure in that fire, but `rng()` is drawn per eligible unit *before* destination scoring (`migrationTrackingEngine.js:767`). The draw count changes only if a changed destination makes the move cap bind (`:716-717`). Read the relocation log line in both runs before trusting any later column.
  - **Next fire:**
    - DisplacementRisk and MigrationIntent in the targets (Downtown's risk-5 group → 4).
    - The Ripple_Ledger housing row.
    - A failed pair of each shows HousingPressure and Growth_Rate equal to control apart from the existing stall drag. Measure that drag here (Glenview / Laurel followers).
  - From the second landing fire the runs part on the draws (the M9 read). Engine_Errors are unchanged.

## 7. His calls

1. **Housing.** Recommend **1.5 points a Cycle**, run 16. It is the smallest size that pulls a booming hood (+1 a Cycle) off 10: Downtown 10 → 9.5 → about 8.1 by week 8, full again by the end. Below 1, the four hoods at 10 see nothing.
2. **Building.** Recommend **+2pp on the hood's shops' resting growth**, run 20: peak about +1.4pp near week 8, gone after. Lives move little: 4 matchable jobless citizens.
3. **Fail side of both new channels.** Recommend **pass-only**, like the clinic. The mood drag he kept stays.
4. **Later, a new mechanism.** Does a passed building motion open a real business in the hood with openings for citizens?
5. **Separate rows, not this job:**
   - the dead relocation → pressure edge;
   - the economic-domain housing rows easing pressure.
   The stall-drag size goes to him as a finding only; he already ruled "keep".
