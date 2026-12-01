# civic.51 — a pass leaves a thing (Opus plan, second pass, read-only)

Written 2026-12-01 for engine-sheet, on the owner's ruling of the same day ("some initiatives will be short lived, some will become ever present … the approval of these are quite literally altering the landscape").

- Supersedes, in `opus-plan-old-rows-ride-out.md`: §C1 for rows that left something, and owner calls 4 and 6.
- Still stands from that file: the close-out of the nine rows that left nothing (§D below).
- Nothing was built, run or written to a sheet. NOT VERIFIED lines are in §E.

## The shape in four lines

1. A passed motion **builds** for its mold's `run` (the existing faded bump, `planMotionEffect_` `applyInitiativeImplementationEffects.js:1270-1297`).
2. At the end of the run, the engine **stands it up**: tracker `Stage` = `Standing` (the column exists, `civicInitiativeEngine.js:3594`); a ledger row is appended by Phase-10 intent; the row's `BizID` cell links to it.
3. From then on, every Cycle, it gives a **steady** share of its set and is **charged** to the one city balance, the line tagged with its district.
4. It ends only if its kind has a `life` (seeded 0 = stands for good). An event never stands. A failed motion builds nothing.

---

## A. The seven molds

**Today's run-end.** `civicMotionStep_` sets `resolved` when `cycle − VoteCycle ≥ run` (`civicInitiativeEngine.js:166-175`). Phase 2 lands nothing past `run` (`:1279`).

**Proposed.** The run-end of a **passed** motion of a standing kind becomes stand-up. `failed` keeps the `resolved` close.

**Common terms for the table:**
- **Steady** = the mold's pass set × `civicStandStrength` (proposed 0.2 — the fade's own floor at `:1280`, so there is no step at the run's end), every Cycle, on the same hood bus. Readers of that bus: the fold (`applyCityDynamics.js:1482-1530`), business drift (`applyBusinessDynamics.js:737-741`), civic-role lean (`runCivicRoleEngine.js:224-226`), health relief (`:495-498` → `updateNeighborhoodDemographics.js:240-244`).
- **Upkeep** = cost × (1 − `civicCapitalShare` 0.6) ÷ `civicOperatingWeeks` 52. This is the same arithmetic the old running programs spend at today (`planInitiativeSpend_` `:1019-1036`; it reproduces OARI's 240,384.62, the clinic's 346,153.85 and Tenant Defense's 80,769.23 exactly). Each number is seeded on World_Config per mold, not computed in code.
- **Business_Ledger row** readers:
  - employer depth → the hood's retail band (`commuteFlowEngine.js:120-137` → `v3NeighborhoodWriter.js:194-197`);
  - growth and revenue drift (`applyBusinessDynamics.js`);
  - two tracked hires (`planInitiativeOpenSlotsBackfill_` `civicInitiativeEngine.js:3865-3882`, which already seeds `civicOpenSlots` 2 on any Standing row with a BizID → `runCareerEngine.js:1820-2097`);
  - 1% of its Annual_Revenue on tax day (`generationalWealthEngine.js:1955-1963`);
  - world-view draws it as a building on its street (`world-view/build.js:254`; front by sector, `template.html:987-989`; a clinic sector gets waiting chairs and a green cross inside, `:1981`).
- **Community_Programs row** readers:
  - citizen lines placed at it — only when a line asks `at:<Place_Kind>` (`generateCitizensEvents.js:1815-1850`);
  - youth events naming it (`runYouthEngine.js:387-412`);
  - contract backdrops (`buildContractSeeds.js:533-556`);
  - world-view's "Community programs" list and a room (`build.js:736-746`).

| mold | while built (run, Cycles) | what stands after | ledger, row kind | gives each Cycle after | costs each Cycle after (proposed seed) | ends? |
|---|---|---|---|---|---|---|
| event | the bump, 3 (`engine94SheetContract.js:548`) | nothing — **short-lived** | none | nothing | 0 | `resolved` at run end, as today |
| park | 12 | a park | **Community_Programs**, Type `park`, Place_Kind `park`, Status `active`, OpenTrackedSlots `0` (a PRG id cannot resolve in the hire path, `runCareerEngine.js:2097`) | steady publicSpaces / sentiment / engagement. Citizen lines: **no reader today** (no line is tagged `at:park`; the tags in use are field / court / school / youth-program, `generateCitizensEvents.js:2976, 3116`). World-view: a program notice plus the **plain room** (README `:58`; no outdoor park drawing) | 76,923 | no (life 0) |
| school | 16 | a school | **Business_Ledger**, Sector `Education` | steady sentiment / engagement **without schoolQuality**: any positive schoolQuality raises that hood's Funding 2% a Cycle with no stop (`updateNeighborhoodDemographics.js:735, 750`; 1.02^52 ≈ ×2.8 a year). The school's lasting effect is the Funding stock its run built, plus the building, jobs and hires. World-view: office room (no school room; NOT VERIFIED which room Education gets) | 153,846 | no |
| clinic | 16 | a clinic | **Business_Ledger**, Sector `Healthcare` (as BIZ-00097) | steady health 0.6 × 0.2 = 0.12 relief (`motionHealthIntensity_` path `:497-498`), plus sentiment / engagement. World-view: clinic room | 192,308 | no |
| shopping | 12 | shops | **Business_Ledger**, Sector `Retail` | steady retail / traffic / sentiment; the row's own revenue and growth; business tax | **0 recommended** (a business, not a city service) | no |
| building | 20 | a building | **Business_Ledger**, Sector from the stand key (e.g. `Mixed Use`) | steady retail / traffic / nightlife / sentiment; jobs; business tax | **0 recommended** | no |
| housing | 16 | homes | **no ledger carries housing units** (Household_Ledger is households; Neighborhood_Map has no units column) | **no reader today** for a standing house. M18's `housing=` channel is run-only and in no seed (`MOTION_PASS_ONLY_BUS_` `:1303`); a steady HousingPressure ease would drive the hood to 0 for good | 307,692 if it stands; recommended to stand as nothing on a ledger until homes exist | — |
| (program — none of the seven) | — | ever present: a service | the old rows 001 / 002 / 010 are the only programs | — | — | an eighth row `civicMold_program` (stands at once, no build) is the owner's call if seats may start one |

**The new World_Config rows** (new keys; the seven `civicMold_*` seeds are untouched):
- `civicMoldStand_<kind>` = `ledger=business|program|none;sector=…;placeKind=…;employees=…;salary=…;upkeep=…;life=0`. The steady set is the pass set minus `schoolQuality`, by a code rule documented on the key.
- `civicStandStrength` 0.2.
- `civicStandStartCycle` **0 = off**.

**What a new Business_Ledger row carries** (the 9-column append shape, `generationalWealthEngine.js:3306-3309`):
- `[BIZ id, Name = the motion's Name, Sector, Neighborhood = the motion's first hood, Employee_Count, Avg_Salary, Annual_Revenue = upkeep × 52, Growth_Rate 0, Key_Personnel '']`.
- The engine invents no person and no name.
- The BIZ id comes from the same allocator heritage uses: max(active scan, `bizIdHighWater`) + 1, `:3271-3289`. The civic mint runs at `Phase5-Initiatives` (`godWorldEngine2.js:735`), before heritage at `:769`, so it must raise `ctx.config.bizIdHighWater` in memory. Heritage reads that at `:3287` and so cannot issue the same id that fire.

**Community_Programs row:** `[PRG id (max PRG-n + 1; no other engine writer of the tab), Name, Founder_POPID = the proposing seat holder's POPID from Civic_Office_Ledger else '', Neighborhood, Type, Founded_Cycle, 'active', Place_Kind]`.

**The name.** It is the seat's own words: the motion row's Name, set at the floor mint (`scripts/civicFloor.js:278`). The floor runs **no name check today** (zero hits for `checkText` in `civicFloor.js`). The check belongs there, in Node, before the row exists: `require('./canon-name-check').checkText(title)` (`canon-name-check.js:284`), refusing a title that names a citizen. How it reads a new place name is NOT VERIFIED (§E).

## B. The five old rows that stay

Every reader below takes the row's **phase word**. The Sunday gavel can write that word (`scripts/applyTrackerUpdates.js:149-162`, ImplementationPhase on the write list), and so can the engine's own stall clock (`applyCivicStallEntry_` `civicInitiativeEngine.js:4801-4840`; 010 C128, 001 C129, 002 / 005 C131 if no work is stamped). One `stalled` takes the thing out of the city.

| reader of the phase word | file:line | standing rows it serves | what `stalled` does |
|---|---|---|---|
| hood bus intensity | `applyInitiativeImplementationEffects.js:644` (`initiativePhaseIntensity_` `:169`) | all five | the bus turns −0.5: a drag, plus the business "failing" drag |
| fund grants to households | `:271, 704-712` → `householdFormationEngine.js:1489-1590` | 001 | grants stop |
| run / build spend, and the exhaustion → `complete` | `:279-280, 716-744`; fund `householdFormationEngine.js:1582-1587` | 001 / 002 / 005 / 010 | spend stops; at 0 the service "ends" |
| health relief | `:361-369, 699-701` → `updateNeighborhoodDemographics.js:240-244` | 005 | Temescal's sick relief stops |
| OARI vans | `careJusticeService.js:104-113` (intensity > 0) → `oariDeployed` (`:268`) → `chaosCarsEngine.js:418` (base 0 where not deployed); vehicle `utilities/chaosCarsConfig.js:218` (initiativeId INIT-002); drawn from Chaos_Cars rows (`world-view/build.js:559-567`, coordinator's read) | 002 | the vans leave the city |
| transit stadium lift / T7 | `:623-641, 674-690` → `updateTransitMetrics.js:1121-1131` | 006 | — (Baylight is not staged; T7 by sports feed) |
| approval | `updateCivicApprovalRatings.js:1373` (`isFailing_`) | all | −2 owned each Cycle |
| renewal eligibility | `civicInitiativeEngine.js:3792` | 001 / 002 / 005 / 010 | VOID |

**The fix: one predicate and one value, read by every row above.**

- **The predicate:** `civicStanding_(row, cfg)` = `cfg.standStart > 0 && cycle ≥ standStart && initiativeVoted_(…) && Stage ∈ {Standing, Delivering}`, or a motion row with Stage `Standing`. Baylight is excluded; it is a build (below).
- **The value:** `civicStandPhase_(row)` = the phase word if it is not a failing word, else `PriorPhase`, else `operational`. Each reader above calls it in place of the raw cell when the predicate holds. So a standing program reads **Stage**, and `stalled` / `blocked` / `suspended` / `defunded` on it change nothing.
- **Plus three cuts:**
  - The stall clock and the upkeep decay skip a standing row (`applyCivicStallEntry_` `:4801`; `civicTendFactor_` use at `applyInitiativeImplementationEffects.js:654-669`). The weekly charge replaces the seat-work upkeep, which is owner call 2.
  - The exhaustion writes of `complete` are off for a standing row. When BudgetRemaining reaches 0, the city pays the weekly cost (C).
  - The Sunday gate refuses an ImplementationPhase write to a standing row (`applyTrackerUpdates.js` normaliser, Node).
- **Approval** skips a standing row (`updateCivicApprovalRatings.js:616`): a fixture of the city is not an unfinished job. That alone ends today's "sitting" lines. The −2s come from the nine rows in §D.

| row | already gives (readers) | weekly cost to the city (proposed) | smallest change |
|---|---|---|---|
| 001 Stabilization Fund (BIZ-00094, D1) | bus 1.0 × economic on West Oakland; household grants, tranche 400,000 × tend | 400,000 (`civicDisburseTranche`), from the treasury once BudgetRemaining (19.8M) is spent | predicate + stand phase; no `complete` at 0; stall / decay off; at 0 runway the tranche is an EXPENSE line |
| 002 OARI (BIZ-00095; D1 West Oakland, D3 Fruitvale, D5 East Oakland) | bus 1.0 × safety on three hoods; **OARI vans** in those three hoods (chaos cars, world-view) | 240,384.62, split by hood: 80,128.21 each to D1 / D3 / D5 | same; careJustice reads the stand phase |
| 005 Temescal Health Center (BIZ-00097, D7) | bus 0.9 × health; illness relief 0.9 on Temescal | 346,153.85 | same |
| 010 Tenant Defense (no BizID, D1) | bus 0.9 × economic on West Oakland | 80,769.23 | same. It stays a program with no place; the record is its tracker row |
| 006 Baylight (D2) | while built: bus 0.8 × sports on Jack London and Downtown (its AffectedNeighborhoods, not Baylight); transit build lift; Baylight hood at build-site retail ×0.5 (`v3NeighborhoodWriter.js:163-166, 216`, keyed on `S.sportsZones`, not the tracker) | 0 (outside the general fund, `:317, 322, 510`) | see below |

**Baylight — what "done" means in code.**
- Done = `sportsHasOpenedBaylight_(S)` (`applyInitiativeImplementationEffects.js:124-130`): Baylight in `S.sportsZones`, the first franchise opening after C104 (`applySportsSeason.js:664-736`; Oaks at mid-season or A's at early-season; neither yet).
- That one signal already drives three things: T7, the hood's build-site profile lifting, and transit.
- On the fire it turns true, Phase 5 writes Status `resolved`, Outcome `COMPLETED`, BudgetRemaining 0, and a note line: "the district is built; the stadiums are open".
- What it stops then:
  - the sports bump (no `operational` 0.9 forever on the zones, which T7 does today at `:637-640`);
  - the transit build lift;
  - approval scoring.
- What it leaves: the hood itself — its 12 Business_Ledger rows (both franchises, the stadium row, the construction authority, three campuses, the casino), its tracked residents (64 / 426 / 34 on Neighborhood_Demographics C118), and its map row. No new ledger row is needed.
- Until done it keeps its bump, as he said. Whether that bump should land on Baylight rather than Jack London / Downtown is a one-cell question about its AffectedNeighborhoods (§E).

## C. The city's week (bench C119–C122 rows; `opus-plan-city-money.md` §1)

**Income:**
- tax day C120: PROPERTY-TAX 258,540,366 + BUSINESS-TAX 95,991,894;
- court about 131,925 a Cycle; tickets about 40K a year;
- that is about **$361.4M a year**: $354.5M as one lump each tax day (C172 next), plus about **$0.13M a week**.
- The weekly allocation ended at C120. Balance after the bench C122 fire: **$504,613,995**.

**Old standing costs** at the sizes in §B: 400,000 + 240,384.62 + 346,153.85 + 80,769.23 = **$1,067,307.70 a Cycle**, or $55.5M a year.

| case | weekly net between tax days | balance before C172's tax day (50 fires from C122) | year net |
|---|---|---|---|
| runway first (recommended: the rows' own money pays until it is gone, C161–C168) | +0.13M until about C161, then about −0.94M | about $504.6M + 39 × 0.13M − 11 × 0.94M ≈ **$499.3M** | about +$306M before motions |
| the city pays from the switch-on fire (rows' runway frozen) | about **−0.94M** | ≈ **$457.6M** | about +$306M before motions |
| plus one standing clinic and one park from a new motion | −0.94M − 0.27M = −1.21M | ≈ $444M | about +$292M (their build costs $35M once, on top) |

- **The city stays solvent in every case.** A year's income covers about 340 Cycles of today's standing costs, and the post-tax stock is about 9 years of them.
- What bites is the build costs at the vote (a building $80M), not the upkeep.
- Weekly between tax days the balance falls; it is refilled once a year.
- **District tags:** one `EXPENSE` line per district per Cycle. Columns are the existing ones (`TREASURY_HEADERS_` `:1116`): Amount negative, Counterparty = the row id, Note beginning `D<n> <hood>:`. The district comes from `S.canonHoods.byDistrict` (`canonNeighborhoodLoader.js:382-389`). No new column, and no district budget.
- `beatSliceKit.js:449` already narrates any negative amount as paid out. `readTreasuryLedger_` ignores an unknown Entry except for the balance (`:1127-1143`).

## D. The mechanism — fewest cuts

| # | file / function | change |
|---|---|---|
| 1 | `phase01-config/engine94SheetContract.js` `CIVIC51_NUMBER_SEEDS` / `CIVIC51_CONFIG_SEEDS` (`:541-574`) | new rows: `civicStandStartCycle` 0, `civicStandStrength` 0.2, `civicMoldStand_<kind>` ×6 (none for event); validated like `civicMotionFloorCycles` (`:623-626`); `lib/civicMolds.js` mirror + parity |
| 2 | `civicInitiativeEngine.js` `civicMotionStep_` `:166-175` | passed + run over + stand key + switch on → Stage `Standing`, mint intent (Business_Ledger or Community_Programs, by the key), BizID cell, MilestoneNotes record line, OpenTrackedSlots `0` for a program. `failed`, an event, or the switch off → `resolved` as today |
| 3 | `applyInitiativeImplementationEffects.js` motion branch `:440-506` + `planMotionEffect_` `:1270` | a Standing motion: steady set × `civicStandStrength` every Cycle (schoolQuality dropped), health relief through `:497`, **not** written to `S.civicMotionLanded` (`:501`; M16 would otherwise pay its proposer every Cycle for good), no `advanced` news; upkeep EXPENSE |
| 4 | same file, old-row loop `:536-750`; `householdFormationEngine.js:1582-1587` | `civicStanding_` / `civicStandPhase_` at `:644, 699, 704, 716`; tend off; no `complete` on exhaustion; EXPENSE once runway is 0 |
| 5 | `careJusticeService.js:104-113` | phase through `civicStandPhase_`; Status read so a `resolved` row deploys nothing |
| 6 | `civicInitiativeEngine.js` `applyCivicStallEntry_` `:4801`, renewal `:3792` | skip a standing row |
| 7 | `updateCivicApprovalRatings.js:616` | skip standing rows and the closed nine |
| 8 | `scripts/applyTrackerUpdates.js` normaliser; `scripts/civicFloor.js:278` | refuse a phase write to a standing row; name check at mint |
| 9 | Baylight | Phase 5 close on `sportsHasOpenedBaylight_` (that function lives in the Phase-2 file; GAS global scope) |

**The record** — "what it gives the sim and for how long":
- the row's `Mold` (which set), `Stage`, `VoteCycle` + the mold's `run` (built from / until), `BizID` (where it stands);
- the stand key's `upkeep` / `life` on World_Config;
- one engine-written MilestoneNotes line at stand-up, in world: "C<n>: <Name> stands in <hood> — gives <set> each Cycle; the city pays $X a Cycle (D<n>); stands for good."
- No new tab or column. Old standing rows get the same line once, at the switch-on fire.

**A failed motion:** its fail line × run (`civicMoldFailFactor`), then `resolved`. No ledger row, no upkeep, nothing built. This is unchanged.

**Inert until switched on.**
- With `civicStandStartCycle` 0, every new branch returns early. Motions resolve at run's end, old rows run as today, and no EXPENSE posts. Deploying changes nothing.
- Sandbox pair, control 0 against candidate:
  - an event resolves;
  - a park stands with a PRG row on Community_Programs (Phase-10 intent);
  - a clinic stands with a BIZ row whose id does not collide with a heritage opening the same fire;
  - EXPENSE lines carry D-tags;
  - INIT-002 with a planted `stalled` phase still deploys vans.

**The nine rows that left nothing** (003, 007, 008, 009, 011–015) close, as in `opus-plan-old-rows-ride-out.md` §C1 "lapse":
- They are classified as not voted, or voted with Stage ∈ {Proposed, Funded}; 009 is Funded with nothing stood up.
- From the start fire they land nothing and are skipped by approval. Phase 5 sets `resolved`, Outcome `LAPSED` only where blank (003 keeps COMPLETED).
- Nothing is charged; 009 was never charged on live.
- Dial: `civicLegacyCloseStartCycle` (0 = off). Their −2s stop that fire.

## E. NOT VERIFIED

- How `canon-name-check.checkText` treats a new place name (it extracts capitalised word pairs and sorts them into verified / unverified people, `canon-name-check.js:270-310`). Whether a place name reads as an unverified person was not run.
- Which world-view room the `Education` sector gets; no park drawing exists (README `:58` plain room) — that is world-view's job.
- That `applyTrackerUpdates` can be made to refuse a phase write per row without breaking its sanity / clerk flow (`cron-civic-gate.js`) — not read end to end.
- The heritage high-water: it persists only when heritage itself opened a business (`generationalWealthEngine.js:3452-3468`). On a fire with no heritage opening the civic id is safe by the next fire's active scan once Phase 10 commits. A Phase-10 failure between the two was not traced.
- The C122 balance and tax-day sizes are bench numbers from a live C118 sync. Live will differ by seat activity.
- The coordinator's world-view Chaos_Cars draw (`build.js:559-567`) was taken as read, not re-opened.
- Whether Baylight's build bump should land on Baylight District rather than Jack London / Downtown. Its AffectedNeighborhoods cell is the engine's input; changing it is a tracker edit and needs his word.

## The owner's calls (recommendation first)

1. Which kinds stand: park, school, clinic, shopping and building stand for good; an event never; housing waits until homes exist on a ledger; a `program` mold added only if he wants seats to start services.
2. A standing thing is kept up by the city's money, not by a seat's weekly work. The stall clock and upkeep decay are off for it. This supersedes civic.38's "delivered is not forever" for standing things.
3. Steady strength 0.2 of the pass set after the build. The school drops its quality line so Funding does not compound.
4. Upkeep is paid for public places (park, school, clinic, housing); shops and buildings pay their own way through business tax.
5. Runway first: the old rows spend what they hold, then the city pays weekly. The other choice is the city paying from the switch-on fire.
6. Baylight closes when the first franchise opens there; its hood is what it leaves.
