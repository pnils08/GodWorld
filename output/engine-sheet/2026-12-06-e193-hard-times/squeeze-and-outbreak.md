Opus agent, read-only, 2026-12-06. Spot-checked at the line by the session: the shock monitor employment gate (`applyShockMonitor.js` `employment < 0.85`) cannot fire under the 0.85 floor (`applyDemographicDrift.js` clamp); tax day is week 16 (C120); the weekly allocation stops for good at the first property-tax row. Not yet put to the builder.

engine.193: what the sim does today in hard times, and sizes the owner can choose from for the budget squeeze (A) and the illness outbreak (B). Read-only: nothing edited, nothing committed, no sheet writes. Live sheet reads used scratch scripts only.

Three labels used below:
- **[measured]** comes from code, live sheets or output files.
- **[formula]** is the live formula worked by hand.
- **[model]** is my own approximation of the engine. It is not an engine replay.

---

## 1. What exists

### City tiers
- `phase02-world-state/applyCityDynamics.js:664-686` `aggregateDemographics_`: unemployment is read over adults, sickness over the whole population (engine.193 cut 1).
- `:689-721` `applyDemographicModifiers_`, applied per hood on that hood's own rates (engine.214):
  - unemployment above 8%: retail ×0.96, sentiment −0.15.
  - unemployment above 12%: retail ×0.92, sentiment −0.32.
  - sickness above 6%: public spaces ×0.95, community ×0.96, sentiment −0.12.
  - sickness above 10%: public spaces ×0.88, community ×0.90, nightlife ×0.92, sentiment −0.30.
- `:750-752`: hood econ mood ≤30 is a "depression" (retail ×0.90, sentiment −0.30).
- `:1253-1266`: a salient storm, flood or heat wave sets the weather `catastrophe` flag.

### Employment dial
- `phase03-population/applyDemographicDrift.js:265-286`: target = `employmentAttractor` (0.96) − `employmentDistressGain` (0.3) × distress share. The rate closes `employmentAttractorPull` (0.12) of the gap each Cycle.
- `:437-460` `businessDistressShare_`: distress share = stated Employee_Count at businesses with negative growth (streak ≥1), divided by all stated jobs.
- `:319` floor: `employmentFloor` is 0.85 on live World_Config. The code default at `:88` is still 0.88.

### Business distress
- `phase05-citizens/applyBusinessDynamics.js:28-40` and `:831-835`: a distress streak longer than `bizDeclineStreak` (live 4) sheds (streak − 4) stated jobs per Cycle.
  - Closure needs a streak ≥8 and revenue under 40% of the class median.
- `:506-516`, engine.193(b) settle: businesses with ≥1000 stated staff close 5% of the gap to their class norm each Cycle (class growth 2–3; `BIZ_CLASS_MINT` `:76-87`).
- Live World_Config: `bizSettleRate` 0.05, `bizSettleMinStaff` 1000, growth floor −10.

### Chaos downturn causes
- `utilities/chaosCarsConfig.js:345-360` `cargo_ship` (`chaosShipChancePerCycle` 0.18): surge +4pp for 3 weeks, berth delay −3pp for 1, slowdown −7pp for 4, reroute −15pp for 8.
- It hits port sectors at full strength and everything else at a 0.15 echo.
- The mail truck carries signed good and bad business outcomes.
- C118 log: "ship shipping_slowdown start", 46 businesses in distress.

### How a downturn reaches a tracked citizen
There are only two paths.

**(i) The employer's budget roll.** `runCareerEngine.js:627-688` `applyEmployerSuccess_`.
- Per business per Cycle: layoff chance = |growth|/5200 × staff in reach ÷ gapFactor × `RARE_EVENT_SCALE` 0.1 (`:655`, `~:134`).
- Maximum one layoff per business per Cycle.
- gapFactor `:999-1004` = 1 + 8 × (attractor − rate), clamped to 0.5–1.5.

**(ii) The stated-count reconcile.** `:2176-2218`.
- It fires tracked workers only when stated Employee_Count falls below the tracked count, at most 2 per business per Cycle.

What a layoff does:
- Income ×0.80–0.88 (`:469-479`).
- Employer cleared; a `[Career-Layoff]` line goes into LifeHistory and LifeHistory_Log.
- Dial fold: composure −5, drive −2 (`utilities/citizenDialMap.js:123`).
- Every week without work: an "unemployed" pressure tag (Stumble the first week, then Strain, adapting after 6), drive −1 (`runCareerEngine.js:2104-2121`; `citizenDialMap.js:277,483`).
- When a business closes, its owner gets `[RoutineRetrenched]` (`applyBusinessDynamics.js` `noteVentureClosedOwners_`).

### What a downturn never touches
- **Pay of a worker who keeps the job.**
  - Income moves only on a promotion (+6–12%), a layoff (−12–20%), a hospital stay (−3–8%), or the employer pay floor.
  - The floor (`generationalWealthEngine.js:690-713`) raises Income to Avg_Salary × stage and never lowers it. A plain pay cut would be undone by it the next Cycle unless Avg_Salary moves too.
- **Hours.** There is no hours field.
- **Who is outside the career engine.** CIVIC, GAME and MEDIA clocks, Tier 1–2, and sports-override rows.
  - Example: City of Oakland has 44 tracked people, 28 of them CIVIC clock.
- **The treasury.** Nothing links it to any employer.
- **Citizens directly.** The city dial and hood tiers move hood numbers (retail, sentiment, crime pushes, civic initiative odds). A citizen feels them only as the hood pressure tag, which fires on housing pressure or crime level (`runNeighborhoodEngine.js:700-712`).

---

## 2. Public employers today

**Nothing marks a business as public.**
- Business_Ledger columns: BIZ_ID, Name, Sector, Neighborhood, Employee_Count, Avg_Salary, Annual_Revenue, Growth_Rate, Key_Personnel.
- No code tests for "public" (0 hits).
- The only grouping that exists is the ≥1000-staff settle scope, nine rows. It mixes public rows with others.
- The sets below are my grouping by Sector and Name, offered for the owner to rule on.

Live read 2026-12-06. Format: stated staff / tracked Active / in the career engine's reach / reachable pay. Growth is in brackets.

**City hall group** — 7 rows, 3,372 stated (10.7% of 31,484), stated payroll $265.7M/yr ($5.11M/wk), 113 tracked, 74 in reach, $7.31M reachable pay.

| Employer | Stated | Tracked | In reach | Growth |
|---|---|---|---|---|
| City of Oakland (BIZ-00017) | 1201 | 44 | 15 | 10.83 |
| Oakland Police Department (24) | 701 | 15 | 10 | 10.14 |
| Oakland Fire Department (23) | 452 | 13 | 11 | 9.19 |
| Oakland Parks & Recreation (27) | 350 | 1 | 1 | |
| Oakland Public Library System (21) | 301 | 3 | 3 | |
| Oakland Housing Authority (34) | 320 | 26 | 24 | 6.69 |
| Oakland Alternative Response Initiative (95) | 47 | 11 | 10 | 6.9 |

**Schools** — 7,001 stated (22.2%), 30 in reach.

| Employer | Stated | Tracked | In reach | Growth |
|---|---|---|---|---|
| Oakland City Schools (16) | 5201 | 32 | 30 | 6.21 |
| Oakland Community College District (35) | 1800 | 0 | 0 | |

**Transit, port, utilities, courts** — 7,374 stated (23.4%), 46 in reach.

| Employer | Stated | Tracked | In reach | Growth |
|---|---|---|---|---|
| AC Transit (13) | 2101 | 6 | 6 | 11.42 |
| BART Oakland Division (14) | 900 | 6 | 6 | 14.81 |
| Port of Oakland (12) | 1501 | 26 | 26 | 8.68 |
| EBMUD (19) | 1900 | 1 | 1 | |
| East Bay Regional Parks (31) | 750 | 1 | 1 | |
| Alameda County Courts (22) | 222 | 13 | 6 | |

**Hospital (health-funding squeeze)** — 5,000 stated (15.9%), 81 in reach, $9.55M reachable pay.

| Employer | Stated | Tracked | In reach | Growth |
|---|---|---|---|---|
| Oakland Hospital (15) | 2399 | 79 | 79 | 6.44 |
| Piedmont Avenue Medical Center (25) | 2601 | 2 | 2 | |

Oakland Hospital is the city's largest tracked employer.

Edge rows for the owner to place: West Oakland Community Center (94 stated / 32 tracked), Fruitvale Transit Hub Authority (all CIVIC), Baylight Construction Authority (Baylight is outside the general fund).

**Stated-to-tracked ratio runs from about 1:4 (OARI) to about 1:1900 (EBMUD)**, about 1:27 at City of Oakland. This decides whether the existing machinery can ever reach a tracked worker:
- **Reconcile path.** City of Oakland would need 1,157 stated jobs shed before one tracked firing, about 48 straight Cycles of distress. Oakland Hospital needs about 68. OARI needs about 8.
- **Budget roll.** At the −10 floor:
  - City hall group: about 0.014 layoffs a Cycle in total.
  - Oakland Hospital: about 1.5% a Cycle.
- **So pushing public Growth_Rate negative alone yields about zero tracked layoffs.** Any squeeze that should cost tracked jobs needs its own proportional path.
- To count as distressed at all, a row's growth must go below zero. Public rows sit at +6 to +15 today. Only City of Oakland (≥1000) settles toward 2; OPD, OFD and the Housing Authority are City-wide rows under 1000, so neither settle nor the hood pull anchors them.

**City money** (`applyInitiativeImplementationEffects.js:300-337`, `:1303-1325`; `output/beats/City_Treasury.jsonl`; `generationalWealthEngine.js:1840-1965`):
- Opened at C110 with $100M.
- Every Cycle: +$5M WEEKLY-ALLOCATION, plus court fines of $107–194k, plus tickets.
- One appropriation so far: INIT-010 −$4.2M at C113.
- Balance at C118: $142,011,281.
- Tax day is week 16 of the sim year (`taxDayCyclePosition` 16). C118 is Y3C14, confirmed by the ledger stamps, so the **first tax day is C120**.
  - The weekly allocation ends for good at that first property-tax row.
  - Revenue after that: property tax from tracked owner households scaled to the city, plus business tax at 1% of ledger revenue ($9.59B → about $95.9M/yr), plus fines.
- **No prior tax year exists to call one "weak" until Y4C16 = C172.**
- Public payroll is charged to the treasury nowhere. Nothing links treasury and payroll.

**What the plan says the squeeze is, verbatim** (`docs/plans/2026-09-10-inactivity-is-regression.md` §engine.193):

> "(a) the city's money — a weak tax year / council budget cut squeezes the public employers, a health-funding squeeze the hospitals; recommended b first, then a, a true citywide bad stretch rare (once every few sim years, when bad luck stacks on a weak budget year)."

Builder's own words: "i agree on b first and then a, what I would say here is likley a different engine is needed for this at the city level or a chaos car that hits a hood or district. a CAT system is likely needed …"

---

## 3. Illness today

### City rate
`applyDemographicDrift.js`:
- `:142-144` attractor: baseline 0.035, pull 0.12 per Cycle. A bump halves in about 5.4 Cycles.
- `:157-169` salient weather adds `illnessEventStrain` 0.015; first frost or snow adds half that.
- `:172-213` small seasonal and holiday steps of 0.0002–0.0006.
- `:215-238` hospital talk-back.
- `:244` cap 0.15.

### Hospital talk-back
- `utilities/careJusticeAccounting.js:928-997`.
- If last Cycle's city beds exceed the prior 8-Cycle middle by more than 25%, it adds 0.02 × excess, capped at excess 0.5. That is up to +1pp a Cycle.
- C115–C118 state "ok", ratio about 0.95, applied 0.

### Hood spread
- `updateNeighborhoodDemographics.js:236-266`: each hood is the city rate × its own weight (0.5–2×). Hoods converge 25% a Cycle.
- C118 weights: Chinatown 1.53 … Jack London 0.64.

### Per-citizen roll
`phase04-events/generationalEventsEngine.js:1429-1530` `checkHealthEvent_`, ENGINE/CIVIC clocks only (`:511`).
- Base chance by age: 0.0005, 0.001 at 50, 0.002 at 60, 0.003 at 70; ×1.5 in winter; burnout raises it.
- Then × (hood rate / 0.05).
- **engine.102 W3 floor:** when a hood is at or above `illnessSupportThreshold` 0.08, each citizen's chance is floored at rate / `illnessSupportCycles` (3). That is a cliff, roughly ×5.
- Severity: severe 5% (8% in an epidemic) → hospitalized; moderate ×0.3 → serious-condition or injured.
- At most 3 `[Health]` lines per citizen.

### Health lifecycle
- `:105-128`, `:759+`: hospitalized → critical → deceased, with 0.40 deceased (short stay) and 0.60 (long).
- [model] With the table's weights, about 15% of hospitalized citizens aged 40 die, about 30% at 75 in winter, about 38% at 85. Average stay is about 4 weeks.
- A stay of 2+ Cycles cuts Income 3–8% once and logs `[Career-Health]` (`runCareerEngine.js:1468-1500`).

### Heat wave
- `generationalEventsEngine.js:295-380`: a salient heat wave hospitalizes 1–2 citizens aged 70+ in the hottest hoods.

### Census
- Care_Justice_Census hospital rows are scaled "other residents" (admissions = `careJusticeAdmitPerSick` 0.02 × hood sick).
- Tracked intakes were 0 every Cycle from C110 to C118.

### Hook points for an outbreak
1. A held weekly push on the city illness rate in the illness block.
2. The hood weights decide where it lands, with no code change.
3. The 8% support floor turns it into lived cases.
4. The talk-back amplifies it.
5. A carried episode state, the way `previousCycleState.chaosShip` works.

`grep outbreak` in the drift file returns 0. Only weather strain exists.

**What the plan says, verbatim:**

> "4. Illness generator — hospital capacity scaled to the tracked sample (or dropped, named); salient-weather frequency measured first (`S.weatherEvents` is not persisted — needs a bench readback), then outbreak impulse sized in points."

The capacity half is done (engine.254 Task 10). The outbreak half is open.

---

## 4. History baseline

### City illness and employment
From `output/world_summary_c103..c118.md` snapshot lines:

| Cycle | Illness | Employment |
|---|---|---|
| C103 | 10.1% | 90.1% |
| C104 | 10.2% | 90.1% |
| C105 | 5.2% | 93.5% |
| C108 | 4.7% | 94.4% |
| C112 | 4.3% | 95.1% |
| C118 | 3.9% | 95.6% |

From C105 to C118 both move monotonically.

**The C103–C104 figures are not a usable baseline.** The 10.2 → 5.2 drop in one Cycle is beyond what the 0.12 pull allows (at most about 9.4%), and those Cycles predate the attractors (engine.133/135). The roughest real reading is C105: 5.2% sick, 6.5% unemployed.

### Hoods
`output/beats/Neighborhood_Demographics.jsonl`, C118:
- Unemployment: city 4.45%, hoods from 2.1% (Baylight) to 7.6% (Temescal). No hood is above 8%.
- Sickness: city 3.81%, hoods from 2.5% to 5.8% (Chinatown). No hood is above 6%.

### Layoffs
Live LifeHistory_Log. The window covers C107–C118 only.
- One tracked layoff in 12 Cycles: C116, POP-00135, "Lost their job when Marine Systems cut 1 position".
- Promotions were 3–14 a Cycle (62 at C110).
- Gap logs G-EC36 (C112, C114) and G-EC43 (C113) record "laid off 0".
- Business shed by Cycle from the execution logs:

| Cycle | Stated jobs shed | Businesses in distress |
|---|---|---|
| C110 | 0 | 6 |
| C112 | 1 | 11 |
| C113 | 2 | 14 |
| C114 | 8 | 18 |
| C115 | 15 | 24 |
| C116 | 18 | 26 |
| C117 | 13 | 15 |
| C118 | 13 | 46 (ship slowdown starting) |

### Hospital demand
City "all" row of Care_Justice_Census:
- Admissions 38 → 34 a week, beds 76 → 68 (C110 → C118).
- Tracked occupancy 0 after C110.
- Health lines in the log: 0–3 a Cycle. Deaths 1 each at C107, C109 and C114.
- Live Status counts: 1,045 active, 39 retired, nobody in hospital.

### Weather
- `Cycle_Weather` C76–C118: no storm, flood or heat type and no Alerts or Advisory text in 43 rows.
- Salient events (`S.weatherEvents`) are not saved and not logged, so their frequency is unmeasured, not zero.

### Crime and dials
- `Crime_Metrics` C118: property 32–49, violent 19–33, all 22 hoods "steady".
- `Dial_Pulse` has only two rows (C117, C118): 5 citizens with any low dial, 462–468 with any high one.
- `Dial_Moves` C118: of 2,960 moves, 73 are 3 points or more, and 13 of those are downward.

### Engine numbers worked through

**[formula] City unemployment if a set of rows sits below zero growth** (from 4.4%):

| Set (stated share) | 8 weeks | 13 weeks | 26 weeks |
|---|---|---|---|
| City hall (10.7%) | peak 6.2% | 6.7% | 7.1% |
| Hospital (15.9%) | | 7.9% | 8.6% |
| Schools (22.2%) | 8.4% (above 8% at week 7) | | |
| City hall + schools (32.9%) | | 12.1% (above 8% at week 4, above 12% at week 13) | |
| All public (56.3%) | pinned at 15% by week 5 | | |

Hood tiers run about 0.5–1.7× the city figure, so Temescal crosses first.

**[model] Tracked health events a Cycle by city illness rate** (974 ENGINE/CIVIC citizens, C118 hood weights; it predicts 0.7 at 3.9%, against 0–3 observed):

| City rate | Health lines / Cycle | Admissions / Cycle | Hoods at or above 8% | Beds |
|---|---|---|---|---|
| 5.4% | 2.4 | 0.30 | 1 | ~94 |
| 6% | 3.0 | 0.38 | 2 | ~105 |
| 8% | 13.7 | 1.9 | 10 | ~139 |
| 10% | 23.6 | 3.3 | 15 | ~174 |
| 12% | 33.2 | 4.7 | 19 | ~209 |

The 8% epidemic branch has never been observed in the log window, so the upper rows are unverified.

**[model] A one-off bump does not become a lived outbreak.**
- A single +4pp bump peaks the city at 7.9%, but the hood average reaches only 6.0%, because the hoods lag 25% and the pull is 12%. No hood reaches the 8% floor.
- A held weekly push does. Resting level ≈ 3.5% + push/0.12. Holding 8% needs about 0.54pp a week.

---

## 5. Options for the owner

Every number would sit on World_Config as a dial, self-armed through `phase01-config/engine94SheetContract.js`. The owner's open choices are how often, how big, which rows count as public, and whether deaths are in. There is no recommendation here.

### (A) Budget squeeze — "b first then a"

**A1 — "Tight year".**
- About one tax day in three, so on average once every ~150 Cycles.
- Starting from week 16, the 7 city-hall employers freeze hiring and raises for 8 Cycles and trim 2% of staff.
- About 1–2 of their 74 reachable tracked workers lose their jobs.
- The rest go 8 weeks with no promotion: roughly 4 raises that would have come don't.
- If those employers' growth is held just below zero for the 8 weeks, city unemployment rises from 4.4% to about 6.2%, and the hardest-hit hoods near 8% start to feel it.

**A2 — "Budget cut".**
- About one tax day in four, so on average once every ~200 Cycles.
- City hall plus schools (9 employers, 104 reachable tracked workers) cut 5% for 13 Cycles.
- About 5 tracked people are laid off: roughly 4 at city hall, 1–2 teachers.
- If the 9 rows stay below zero growth, city unemployment climbs past 8% by week 4 and reaches about 12% by week 13. Every hood's retail and mood takes the 8% hit; the worst hoods take the 12% one.

**A3 — "Fiscal crisis".**
- About once every 5 sim years (~260 Cycles), and only when it stacks on something else already running, such as a shipping slowdown.
- All 15 public employers plus the hospitals (231 reachable tracked workers) cut 8% for 26 Cycles.
- About 18 tracked people lose their jobs, about 6 of them at Oakland Hospital.
- City unemployment sits at the 15% floor within about 5 weeks.

**What any A option needs, whatever size is chosen:**
- **A way to reach tracked workers.** The existing paths reach almost none of them (section 2), so it needs a cut-proportional layoff and freeze path.
- **A ruling on which rows are public.** No column says.
- **A trigger.** Tax day has no prior year to compare with until C172.
- **For any pay cut on kept jobs, an Avg_Salary move.** The pay floor undoes cuts otherwise.

Files it would touch:
- `phase05-citizens/applyBusinessDynamics.js`: a growth offset on public rows, the way the ship's works.
- `phase05-citizens/runCareerEngine.js`: the freeze and layoff path.
- `phase05-citizens/generationalWealthEngine.js`: tax-day read and pay-floor interplay.
- `phase02-world-state/applyInitiativeImplementationEffects.js`: treasury read.
- `phase09-digest/finalizeCycleState.js` / `phase01-config/loadPreviousEvening.js`: carried episode state.
- `phase01-config/engine94SheetContract.js`: dials.

### (B) Illness outbreak

**B1 — "Bad flu season".**
- Every winter, about once every 26–52 Cycles.
- The city illness rate is pushed 0.6 points a week for 4 weeks.
- It peaks near 5.7% citywide; the hardest-hit hoods (Chinatown, Ivy Hill) near 8%; beds go from 68 to about 88.
- About 13 extra tracked citizens get a health line.
- About 2 go into care. A death is unlikely, roughly a 1-in-3 chance of one.

**B2 — "Outbreak".**
- About once a sim year, every ~52 Cycles.
- A push of 0.9 points a week for 8 weeks.
- About 8.6% citywide, 12 weeks above the 6% mood line in the average hood, the heaviest hoods into the 8% epidemic floor; beds about 130.
- About 100 extra tracked health lines, about 15 hospital or serious-condition stays, about 2–3 deaths.
- Those stays each cost 3–8% of pay.

**B3 — "Epidemic".**
- About once every 5 sim years, ~260 Cycles.
- A push of 1.2 points a week for 8 weeks.
- About 10.6% citywide, about 7 weeks with the average hood at or above 8%; beds about 160. The hospital's own strain adds about 1.5 points on top.
- About 1 in 5 tracked citizens gets a health line, about 30 stays, about 4–6 deaths.

All B figures are [model] estimates. The owner also decides whether outbreak deaths are in or held out.

Files it would touch:
- `phase03-population/applyDemographicDrift.js`: the weekly push, beside the weather strain.
- A carried episode state, the way `chaosShip` is carried.
- `phase01-config/engine94SheetContract.js`: dials.
- Optionally `utilities/chaosCarsConfig.js`, if a vehicle or the CAT layer should carry it.
- Unchanged, already reading the hood rate: `generationalEventsEngine.js`, `updateNeighborhoodDemographics.js`.

Scratch scripts (not project files) are in `/tmp/claude-0/-root-GodWorld/9e512763-9b26-4092-bbb9-ff5ec1d91874/scratchpad/`:
- `biz.js`: public employer counts.
- `ill.js`: tracked illness table.
- `outsim.js`: outbreak trajectories.
- `hl.js`: death odds.
- `lhl2.js`, `lhl3.js`: layoff and health counts from LifeHistory_Log.

## Builder rulings (2026-12-06)

- Illness outbreak: "Flu every winter + rare epidemic" — a seasonal flu each winter and the epidemic as the rare big one; deaths through the hospital path like any illness.
- Citywide bad stretch: "3: bad luck stacking" — no new dice; a citywide bad stretch is what the city calls it when the engine's own bad luck lines up; the dead shock alarm (employment < 0.85 under a 0.85 floor) gets fixed. (Shapes: `cat-layer-shapes.md`.)
- Budget squeeze: "Tight year + budget cut, by chance" — each tax day rolls; a tight year (city hall's 7 employers, 8 weeks) or, rarer, a cut (city hall + schools, 13 weeks); no fiscal-crisis tier (bad-luck stacking covers the worst). Which rows are public: the agent's grouping (section 2) is the build's starting set, shown to him in the plan.
