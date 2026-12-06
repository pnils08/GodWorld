Opus agent, read-only, 2026-12-06. NOT yet re-read at the line by the session; not yet put to the builder.

## engine.193: design options for the CAT layer (read-only; no files edited, nothing written to any sheet)

Live sheet read 2026-12-06. Repo at c08a92995.

**In short:**
- Nothing in the engine causes a citywide bad stretch today.
- The ship is the largest economic blow the engine has. Its deepest outcome, a carrier reroute, peaked at about 6–7% unemployment in the plan's replays (6.9% on the first replay, 6.3% on the shipped code). It cannot reach the 8% tier, alone or stacked with other bad luck.
- The cause is concentration: nine big employers hold 63.9% of stated jobs, and nothing pushes them down.
- On the live record (C110–C118): no salient weather event, no crime wave, no tracked-citizen (Tier-1) chaos hit, and no shock since C108. The C118 shipping slowdown is the biggest economic event on record, and it is still running.
- Four shapes follow at the end. One of them is his own words built literally.

---

### 1. What the plan and earlier rulings say

**His words (verbatim)**
- `docs/plans/2026-09-10-inactivity-is-regression.md:412`, builder 2026-10-07: "i agree on b first and then a, what I would say here is likley a different engine is needed for this at the city level or a chaos car that hits a hood or district. a CAT system is likely needed , a flood may be apart of the weather but havibg a system that tracks CAT probability that maybe esclates each cycle a tick and the sime need to react to it to lower chance, maybe choas cars can have a city inspector that can creat hood wide "bad" events ,"
- `phase02-world-state/applyCityDynamics.js:400-401`, builder ruling 2026-09-19: "why would weather outweigh major city events? is the weather a CAT crisis?" Result: ordinary weather is now a shade on mood. Only a salient storm, flood or heat wave counts in full.
- Plan `:393`, builder 2026-09-26: "I think the chaos cars could be the place for the downturn events. We likely can add a ship to this, but a business can get bad news from the mail, but…" and "there is likely other cars that can carry bad news to them."
- Plan `:402`, ruling S496: "(1) stacking — the ship stays a 1–2 month port-scale blow; the 8% tier is reached only when bad luck stacks (ship + storm season + closures), never by one event, and the pull is not sped up; (2) port reach = Port of Oakland + retail + food & beverage + construction."

**The session's reading, not his words**
- Plan `:413`: "New direction, design first, builder sees it before build: a city-level CAT (catastrophe) layer — a tracked catastrophe probability that ticks up each Cycle, which the sim's own responses (civic action, initiatives, maintenance) pull back down; reach = a hood or a district. Fold into what exists before adding (engine.229 weather disasters …; chaos cars already carry an inspector at business scope) — a hood-wide inspector scope is the candidate chaos-car carrier."
- The exact phrase "builder sees it first" is not in the repo. The record says "builder sees it before build" (plan `:413`; chase-A `:42`, `:45`).
- "A true citywide bad stretch rare (once every few sim years, when bad luck stacks on a weak budget year)" (plan `:412`) was the session's recommendation. He agreed to "b first and then a", not to that frequency. **The frequency is unruled.**

**History and current state**
- Plan `:391` (S495): "the downturn is now possible but nothing causes one … Ordinary bad luck reaches small shops only."
- Plan `:408`: "Stacking does not reach 8% either — the tier needs ≥13.3% of stated jobs distressed for ~15+ weeks … Open for the builder: what makes the big employers have a bad year."
- `docs/research/2026-07-06-city-citizen-seam-audit.md:59`: "No citywide CAT/crisis engine exists (the old fabricated crisis buckets were pulled …). Chaos events are local."
- ROLLOUT `:140`: "Open: budget squeeze, illness outbreak, citywide bad stretch — Opus agents measuring options for him (12-06)".
- chase-A `:42`: CAT layer "STILL OPEN (design only)"; `grep catastrophe` finds only the weather flag. chase-A `:46`: owner's question is "the CAT layer's rules and how often a citywide bad stretch should occur".

**brainSearch**
- "CAT layer", "citywide downturn", "adversity", "hard times", "catastrophe probability": no rule hit about the CAT layer itself.
- Relevant rule hits: SIM_DOCTRINE §3; "Rate and severity of life events are tunable dials, not gate conditions"; "Do not set a rate by working back from a wanted outcome count" (sl-rules 2026-10-20); "The simulation can experience bad days; real-world Oakland current-state problems are not imported."

---

### 2. Machinery a citywide event could ride

**a. Chaos cars, engine.11** (`phase04-events/chaosCarsEngine.js`, `utilities/chaosCarsConfig.js`)
- 3–15 events a Cycle; the count is set in code (`chaosCarsEngine.js:25-26`, `:104-106`).
- 11 vehicles (`chaosCarsConfig.js:175-369`). Scopes are citizen, business, neighborhood and port.
- A neighborhood event hits one hood (`pickNeighborhoodTarget_` `:391-403`) and lands on the hood's mood, crime, retail or event numbers as a residual. That residual fades faster for good swings than bad: sour mood fades 15% a Cycle, good mood 60% (`utilities/chaosCarsDecay.js` DECAY_RULES).
- A business event is a signed growth hit (`bizEvent`, e.g. forced closure −2) fed to `applyBusinessDynamics_`.
- The building inspector has business scope only (`chaosCarsConfig.js:234-245`). No vehicle has a multi-hood or district scope.
- Tier-1 cascade: a citizen hit on a Tier-1 citizen with a high-severity outcome (`chaosCarsEngine.js:751-755`) produces a front-page seed at priority 9.5 (`phase07-evening-media/applyStorySeeds.js:1335-1346`) and a council-packet block (`scripts/cron-civic-run.js` via `dumpChaosCascade.js`).
- ROLLOUT `:40` (engine.11): still waiting on the first organic hit.
- No-death list, locked: `chaosCarsConfig.js:36-44` (death, fatal, killed, deceased, casualty, homicide and similar). Any chaos-car shape inherits it.
- Ceiling: one hood or business per event, and almost all fade within weeks. Only the ship lasts.

**b. The ship, engine.193 cut 3b**
- One episode at a time (`runChaosShip_` `chaosCarsEngine.js:1070-1124`): start, then peak, then end, then an aftermath week that hands every point back. It writes a BUSINESS world event at the start and at the aftermath (`:1126-1142`).
- Outcomes (`chaosCarsConfig.js:353-368`): cargo surge +4 for 3 weeks (30%), berth delay −3 for 1 (30%), shipping slowdown −7 for 4 (25%), carrier reroute −15 for 8 (15%).
- Full strength on businesses whose sector matches `CHAOS_SHIP_PORT_SECTORS` (`:372`). Live: 56 businesses, 3,220 stated jobs, 10.2%. Everyone else takes the echo.
- On World_Config: `chaosShipChancePerCycle` 0.18 and `bizShipEchoShare` 0.15. In code: the outcome weights and depths.
- Ceiling: plan replays peak at 6.3–6.9% unemployment and recover in about 16 weeks (`:402`, `:408`). It never reaches the 8% tier.

**c. Weather** (`phase02-world-state/applyWeatherModel.js`)
- Salient events at `:1100-1230`: storm, flood conditions, heat wave. Bench rates are storm ~1.1 a year, flood ~0.8, heat ~0.16 (`:143-147`).
- Hood reach is fixed literal lists of 4 hoods (`:165-166`): flood is Jack London, West Oakland, Fruitvale, Chinatown; storm is Jack London, West Oakland, Rockridge, Lake Merritt.
- Effects:
  - A full-strength mood hit plus an extra −0.15 (`applyCityDynamics.js:414-417`, `:510`).
  - 1–3 businesses in the exposed hoods take −1 (`chaosCarsEngine.js:986-1037`).
  - Citizen texture lines.
  - engine.229 economic ripples (`phase06-analysis/economicRippleEngine.js:631-649`): flood is NATURAL_DISASTER −25 for 8 Cycles across all sectors; storm or heat is INFRASTRUCTURE_FAILURE −10 for 6 (`:62-64`).
- The salience bars, hood lists and ripple sizes are all in code, not World_Config.
- Ceiling: 4 hoods, one front at a time.

**d. Crime-wave rung, engine.301**
- Rung 3 means one hood whose crime rose two Cycles running (`applyCityDynamics.js:235-259`; carry `finalizeCycleState.js:164-169`, `:937-951`).
- Effects: nightlife ×0.90, tourism ×0.88, public spaces ×0.88, mood −0.30 (engine-214 plan `:325`).
- A wave hood that does not rise again drops straight to 0 (`:328`).
- Builder 2026-10-19 (engine-214 plan `:351`): "Crime we don't want mass crime waves … but we also don't want it to be a system that never adds crisis."
- engine.287 citywide gate: floor 3 incidents, half share (ROLLOUT `:62`).
- Ceiling: per hood, never citywide by design.

**e. City dynamics tiers** (`applyCityDynamics.js:690-729`)
- Per-hood unemployment above 0.08 costs mood −0.15; above 0.12, −0.32. Sickness above 0.06 costs −0.12; above 0.10, −0.30. Hood economic mood at 30 or below costs −0.30 (`:756`).
- Live hood unemployment is 2.1–7.6% and sickness 2.4–5.8% (Neighborhood_Demographics read), so 0 of 22 hoods are in a sickness tier.
- The jobs generator lives in Phase 3, not here (`applyDemographicDrift.js:256-285`): target = 0.96 − 0.3 × the distressed share of stated jobs, pulled 0.12 a week. The floor of 0.85 is on live World_Config.
- Institutions settle toward their class norm (`applyBusinessDynamics.js:510-514`, live).
- The budget squeeze (a) does not exist: the treasury takes a flat $5M a week (World_Config `treasuryWeeklyAllocation`; City_Treasury C110–C118).

**f. Shock monitor** (`phase06-analysis/applyShockMonitor.js`)
- This is already a citywide carried state: flag, fading (3+ Cycles), chronic (5+), resolved (`:370-421`). An active shock lowers momentum so a drop sticks (`applyCityDynamics.js:286-302`). The newsroom gets "SHOCK EVENT … All desks alert" and later "SHOCK LIFTED" (`phase07-evening-media/storyHook.js:796-818`).
- It reacts to events; it never causes one.
- **Dead gate:** `:267` `employment < 0.85` can never fire, because the floor clamps employment at ≥ 0.85 (`applyDemographicDrift.js:326`, live floor 0.85).
- All shock thresholds are in code.

**g. Initiatives / council (civic.51)**
- The 2026-09-23 verbatim direction governs (`docs/plans/2026-09-19-civic-wake-game-loop.md:501-510`): "Stop making the engine tell the crons what to do", "It's a game not a sad depression story". The memory file `project_initiatives-are-the-repair-mechanism.md:11` marks the "initiatives repair" framing as origin history only.
- Today a seat-chosen motion moves its hoods through a "mold" (a preset effect package on World_Config, `civicMold_*`, seeded at `phase01-config/engine94SheetContract.js:621-641`). A pass lands fading effects for its run; a fail lands −0.6 of them (`planMotionEffect_` `applyInitiativeImplementationEffects.js:1452-1478`).
- Live read: `civicMotionsOn` and the `civicMold_*` rows are **not on live World_Config**. Stage 98 shipped "the one switch seeded off" (DEPLOY_HISTORY `:28`); ROLLOUT `:95` says the floor opens after C119.
- The plan's pointer `civicInitiativeEngine.js:1467-1485` is now council-roster code, so the pointer is stale.
- Ceiling: no motion reads a city-level danger meter. Any "the sim lowers it" link has to be a seat's own pass moving numbers, never an engine-prompted repair.

**h. How the newsroom would see it**
- Chaos narrative seeds at priority 3 (`applyStorySeeds.js:1361-1373`); ship world events in the BUSINESS domain; weather ripples go to the SAFETY desk; the shock hooks above; Tier-1 seeds at 9.5.

---

### 3. What has actually happened on record

**Chaos_Cars (live, 192 rows, C100–C118)**
- 4–15 events a Cycle; scopes: neighborhood 87, business 58, citizen 45, port 2.
- 0 Tier-1 floor hits.
- Most hoods hit in one Cycle: 10 (C117). Most citizens: 6 (C101, C103).
- Heaviest single outcomes: major blaze ×2, forced closure ×2, transformer blowout ×3.

**Ships (Chaos_Cars rows plus execution logs)**
- C111 berth delay −3 for 1 week, applied to 178 businesses (`execution_log_c111.txt:129`). Aftermath C112. Distress went 6 → 20 → 11 businesses (C110–C112 logs).
- C118 shipping slowdown −7 for 4 weeks, started at half strength on 292 businesses (`execution_log_c118.txt:123`, `:161`). 46 businesses in distress, the most on record (C111–C117: 11–26), 13 stated-staff sheds, 2 closing.
- The C118 episode is still running. **Its recovery is not on record yet.**

**Closures** (Business_Archive)
- 3 real closures: Ivy Hill Family Dental C117, Hillside Family Dental C118, Northshore Dental C118. The other 2 archived rows are canon duplicates.
- Tracked layoffs: no layoff line in the C114–C118 execution logs. Live ledger cells (compressed) carry 1 Career-Layoff line. The beats LifeHistory window covers C117–C118 only.

**Weather**
- Ripple_Ledger C101–C118: 0 weather-event rows.
- Cycle_Weather C76–C118: the worst week was rain at impact 1.33 (C104–C105). No storm, flood or heat wave.

**Crime**
- C114 carried 12 hood spikes at once, the most on record. None repeated, so no wave (gap log c116 `:362`).
- All 22 hoods read "steady" on live.

**City numbers** (`world_summary_c103..c118.md` snapshot lines)
- Illness 10.1–10.2% (C103–C104) fell to 5.2% at C105, and employment rose 90.1% → 93.5% at the same time. **Neither was the city recovering. Both were hand data-cell writes at deploy:**
  - illness 0.1023 → 0.0518 (DEPLOY_HISTORY `:1644`, PROD @7);
  - employment 0.9015 → 0.9315 (`docs/plans/2026-08-29-employment-system-cascade.md:242`).
- Since then both moved one way: illness 4.9% (C107) → 3.9% (C118); employment 94.1% → 95.6% (live World_Population 0.9559).
- Shock: shock-flag from C101 to C107 while the city's mood was positive, resolved C108, none since.
- City mood: +0.85 (C110 championship) → +0.44 (C111, the unwind) → +0.17 (C118). Hood mood ranges −0.02 (Dimond) to 0.42.

**Largest real downturn on record:** the C118 shipping slowdown, at half strength in its first week.

**Live sizes** (2026-12-06)
- Simulation_Ledger: 1,084 rows, 1,045 Active, 922 with an employer.
- 22 hoods in 9 districts; tracked per district ranges from D2 (230) to D5 (17); 11 hoods hold 12–25 tracked each.
- 292 businesses, 31,484 stated jobs.
- The 9 employers with 1,000+ staff hold 20,105 jobs (63.9%) and employ 192 tracked citizens. Public, health and utility employers: 25 businesses, 22,318 jobs, 223 tracked.
- Port-reach businesses employ 98 tracked citizens.
- City population 410,451, about 1:393 against the active ledger.

---

### 4. Constraints a design must respect

- **CLAUDE.md:13:** "This Oakland is prosperity-era and self-contained. Real-world Oakland … does not exist here."
- **"The floor can rise"** exists only as a code comment ("prosperity canon", `educationCareerEngine.js:727-728`), not as a ruling.
- **The governing ruling** (memory `project_real-life-is-not-real-world-oakland.md`): "real life and real world oakland are 2 separate things"; "its supposed to operate like a real world, its just not supposed to be a real world oakland".
- **SIM_DOCTRINE:**
  - §3: "A protective default IS a defect … can this system produce a bad day nobody softens? If no, it's decoration."
  - §1: "No caps, no quotas, no curation of what the world produces."
  - §2: causes, then dice.
  - §8: what the engine outputs is canon, including the ugly.
  - §15: "start, peak, end, aftermath, and can it be referenced afterwards as that event. Both directions."
  - §16: drift.
  - §17: "Every hood is a character."
- **Citizens are players** (memory, 2026-09-22): "the rate at which families form is the thing to watch … rate of success vs failure vs severity … are the dials to tune".
- **Rate rule** (sl-rules, 2026-10-20): "Do not set a rate by working back from a wanted outcome count." Also R13 (engine.286 plan `:451`): "What should be hard to predict is *who*, not *whether*."
- **Dials on World_Config** (memory, 2026-11-21): "world_config holds alot of the dials for systems so these dont get embedded in code".
- **Engine output is canon** (memory, S272): a bug is an event; no un-happening.
- **Initiatives:** the repair framing is superseded. The 09-23 verbatims and the 11-30 council direction govern: "a pass lifts its district"; "free cotton candy is a repair"; no paperwork mimicry. Rule 5: no engine-prompted repair menu in a new wrapper.
- **S496:** the 8% tier only by stacking, "never by one event, and the pull is not sped up".
- **Crime:** no mass crime waves, but crisis must be reachable.
- **Chaos no-death list** (`chaosCarsConfig.js:36-44`).

---

### 5. Four shapes a citywide bad stretch could take

Sizes are labelled: **live** = a count read today; **plan replay** = quoted from the plan; **not measured** = would need a bench run. Which shape, and every rate in it, is the owner's call.

**Shape 1: A bigger ship (the minimal one; raises the ceiling of an existing event)**
- **What triggers it:** pure chance, as today. The ship gets a rarer, deeper bad outcome, for example a long port stretch of a few months, whose echo reaches the whole city harder than today's small share.
- **How often:** one new number on the settings sheet.
- **How long:** months, then it lets go in the aftermath week like every ship.
- **What a citizen lives through:** port, shop, food and builder jobs go quiet first. After about 4 bad weeks a business starts shedding staff, and up to 2 tracked workers per business per week can be laid off. After about 8 bad weeks with revenue down, shops close. The Business desk gets a story the week it starts and the week it ends.
- **How it ends:** on its own.
- **Size:** today's deepest ship reaches 56 businesses and 3,220 jobs (**live**) and 98 tracked workers (**live**); its peak was 6.3–6.9% unemployment (**plan replay**). The big nine employers (64% of jobs, 192 tracked workers, **live**) only take the echo.
- **Honest limit:** this does not reach the 8% hard-times tier unless the echo is allowed to drag the big employers too (**not measured**).

**Shape 2: The danger meter (his own words, built literally)**
- **What triggers it:** the city carries one danger number that rises a little every week. It rises faster when things go wrong at once, for example a ship slowdown running, several hoods souring, a storm, many businesses struggling. It falls when the council passes something for a district, when a ship lets go, and in quiet weeks. Each week a dice roll is made against it, so a high meter only makes a hit more likely.
- **Reach:** a hit sends a new "city inspector" car that puts one hood, or one district, through a multi-week bad stretch: shops cited and shut, mood down, foot traffic down. A flood in the weather can be one of the hits.
- **How often:** two settings he turns, how fast it climbs and what pulls it down.
- **How long:** weeks, then start, peak, end and aftermath.
- **What a citizen lives through:** the shops on their street close for weeks, neighbours lose hours, and life lines and the news follow.
- **How it ends:** on its own, and sooner if the district's seats pass something. The seats choose what; nothing tells them to.
- **Size:** one hood holds 12–138 tracked citizens, and one district 17–230 (**live**). How often, and how deep: **not measured**.
- **Rides:** the ship's one-episode slot and carry, a new inspector scope, the shock flag, and civic.51 passes. The council floor is still switched off on live.

**Shape 3: Bad luck stacking (no new dice)**
- **What triggers it:** no meter and no new roll. A citywide bad stretch is simply what the city calls it when the engine's own bad things line up: a ship slowdown, a storm, a crime jolt in many hoods, closures, and many hoods below their own normal in the same weeks. That is his "bad luck stacks" ruling.
- **When it is on:** the existing shock state turns on and makes the drag stick. It could also mark a weak tax year, where the city's weekly money shrinks and the big public employers feel it. That link is the separate open budget-squeeze item and is his to join or not.
- **How often:** whatever the dice produce. Nothing is tuned toward a count.
- **How long:** while the conditions hold. It moves to fading after 3 weeks and chronic after 5 (the shock's own steps).
- **What a citizen lives through:** a gloomier city across many hoods at once, more layoffs and fewer hires, and the "SHOCK EVENT" story, then "SHOCK LIFTED".
- **How it ends:** when the hoods come back on their own, helped by any passes the seats choose.
- **Size:** today's nearest case is C118, with 46 of 294 businesses struggling at the ship's half-strength first week (**live**). Whether stacking ever reaches hard times: the plan's replay said "Stacking does not reach 8% either" before the big employers were allowed to cool (**plan replay**); after the cooling it is **not measured**.
- **Honest note:** this needs the shock gates fixed. Some cannot fire (the employment one is dead today).

**Shape 4: Weather is the catastrophe (the great flood or storm)**
- **What triggers it:** the weather model's own fronts. A rarer, bigger tier above today's storm and flood: a flood that spreads past today's four fixed hoods to whole districts, or citywide, and lasts weeks.
- **How often:** today's floods are about 0.8 a year and storms about 1.1 a year on the bench. None has hit live since C101 (**live**). The great tier would be a much rarer setting he turns.
- **How long:** the city's existing disaster ripple already runs −25 for 8 weeks across every business type (in code); it would carry the stretch.
- **What a citizen lives through:** flooded streets, lost power and days off work, storefronts hit, the mood hit, a safety and weather story at the start, and recovery stories after.
- **How it ends:** on its own as the ripple fades. Seats can pass district help.
- **Size:** today's flood hoods hold 381 tracked citizens and storm hoods 395 (**live**); a citywide tier would touch all 1,045 (**live**). Depth: **not measured**.
- **Honest note:** the weather bars, the four-hood lists and the ripple sizes are numbers in code today, not settings he can turn. Moving them to World_Config would be part of this.

**Shared notes**
- Every shape keeps the no-death rule.
- None imports a real-world disaster type beyond the weather the sim already has.
- None would be tuned backward from a wanted count.

