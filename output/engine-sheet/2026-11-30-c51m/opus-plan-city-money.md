# City money and council approval — facts, then plan (Opus, read-only, 2026-11-30)

Every code line below was opened. Live = the live sheet read 2026-11-30 through `lib/sheets` (live is at C118). Bench = the c51m sandbox snapshots in this folder (`snap-control-*.json`, `snap-motions-1/2.json`). `snap-motions-4.json` (22:45) is from an earlier run than `snap-motions-1/2` (22:56 / 23:03), so it is not chained with them here. Lines are claims until they are checked at the build.

## 1. Facts

### 1.1 Money in. Six kinds of row, all `REVENUE` on City_Treasury

| Counterparty | Where posted | What it is computed from | When | World_Config dials (live) |
|---|---|---|---|---|
| OPENING (entry type) | `applyInitiativeImplementationEffects.js:310-314` | a fixed number | once, when the tab is empty (C110) | `treasuryOpeningBalance` 100,000,000 |
| WEEKLY-ALLOCATION | `:325-333` | a fixed number | every fire **until the first PROPERTY-TAX row is on the tab** (`readTreasuryLedger_` `:1119-1122` sets `taxLanded`). It ends for good after that | `treasuryWeeklyAllocation` 5,000,000 |
| COURT | `judicialLifecycle.js:697` via `cityCourtRevenue_` `:504-525` | per hood, untracked cleared charges × the minor fine on the hood's `MedianIncome` (capped $5,000). Tied to the sim's crime and income | every fire | `fineRateMinor` 0.05, `fineCapMinor` 5000 |
| COURT-NAMED | `judicialLifecycle.js:689` | a tracked defendant's fine, from their `Income` × the level rate | when a case closes with a fine | `fineRate*`, `fineCap*` |
| TICKETS | `chaosCarsEngine.js:478-479` | a tracked citizen's ticket, 0.5% of salary, capped at $500 | when a ticket event fires | `fineRateTicket` 0.005, `fineCapTicket` 500 |
| PROPERTY-TAX | `generationalWealthEngine.js:1852-1953` (`collectPropertyTax_`, called at `:183` inside `Phase5-GenerationalWealth`, `godWorldEngine2.js:769`) | the tracked owner households pay 1% of their hood's home value (`MedianRent` × 12 × 22, `homeMarketRent_` `:1808-1812`). That comes out of their NetWorth, and they borrow when it isn't there. The take is then scaled to the whole city hood by hood (`cityHoodMultipliers_` `applyInit…:1222-1236`; hoods with fewer than 20 tracked residents share one pooled multiplier). Tied to rents and population | **once a year**, at year position 16 (C120, C172, …; `advanceSimulationCalendar.js:55`), with at least 26 Cycles between collections (`:1851`) | `propertyTaxRate` 0.01, `taxDayCyclePosition` 16, `taxThinHoodFloor` 20 |
| BUSINESS-TAX | `generationalWealthEngine.js:1955-1963` | 1% of Σ `Annual_Revenue` over every Business_Ledger row, not scaled (ruled 2026-10-02: the ledger is the city's business base). `Annual_Revenue` moves every Cycle; its only writer is `applyBusinessDynamics_` (`applyBusinessDynamics.js:17`, `:867-869`, Phase 5, which runs before the tax) | once a year, on tax day | `businessTaxRate` 0.01 |

- **The C120 jump on the bench is tax day.** C120 is year position 16 (`((120-1)%52)+1`). Bench `snap-control-2.json`, C120: PROPERTY-TAX **$258,540,366** ("131 tracked owner households paid 1,135,879", about ×228 to city scale) and BUSINESS-TAX **$95,991,894**, plus the last WEEKLY-ALLOCATION ($5M), COURT $150,941 and three tickets. The balance went from $144.65M to $504.34M. On the motions run (`snap-motions-2.json`) two motion charges, $1M and $20M, are taken first, and the balance ends at $483.34M.
- **After the jump the weekly flow is almost nothing.** Bench C121 had one COURT row of $142,418 and nothing else. C122 had COURT $134,023 and one $308 ticket. No allocation again.
- **What sets each revenue line's size:**
  - The economy moves three of them: business tax follows business revenue, property tax follows hood rents and the population scale, and court money follows hood crime and income.
  - Two are fixed numbers: the opening balance and the allocation.
  - There is no payroll, sales, casino or sports line. The casino keeps its own float on Casino_Ledger (`HouseFloatAfter` 245,920 at C118) and never touches the treasury. Baylight sits outside the general fund (`:314`, `isBaylightInitiative_`).

### 1.2 Money out. Only two kinds of row touch the treasury

| Draw | Where | Once or recurring | Treasury short |
|---|---|---|---|
| APPROPRIATION, old path | `applyInit…:488-513`. A row that is passed and signed, or passed over a veto (`treasuryIsVotedProgram_` `:1290-1294`), is charged its `BudgetTotal` | once per InitiativeID, guarded by the ledger's own counterparties (`readTreasuryLedger_` `:1115`) | it opens underfunded: paid = whatever the balance holds, `BudgetRemaining` is capped at that, and a note is written (`:500-511`) |
| APPROPRIATION, motion | `applyInit…:452-463`. A passed motion is charged its mold cost on the fire after the vote (`planMotionEffect_` `:1248-1272`, `charge` = passed ∧ age 1 ∧ nothing yet on the row) | once | paid in part; the effect is scaled by paid ÷ cost for the whole run (`:459`, `:1266`) |
| RENEWAL | `applyInit…:532-543`. A renewal the council passed at the last fire is credited to `BudgetRemaining` | once per renewal | renewed short (`:539-542`) |

- **Recurring program spend never touches the treasury.** Build and operating spend (`:696-730`, `planInitiativeSpend_`) and fund tranches (`civicDisburseTranche` $400K, `householdFormationEngine.js:1374-1376`) draw only on the row's own `BudgetRemaining`, which was paid in full at appropriation. The treasury has no running costs: no payroll, no services, no upkeep.
- **The balance can never go below zero.** `treasuryDraw_` (`:1274-1279`) pays at most what is there, and revenue only adds.
- **Nothing in the engine reads `S.treasury` except tax day** (`generationalWealthEngine.js:1858`). The only other readers are newsroom scripts.

### 1.3 The books

Live City_Treasury, C110–C118: 29 rows, **9 Cycles, not 12** (the tab opened at C110). `output/beats/City_Treasury.jsonl` matches it.

| Cycle | Allocation | Court | Tickets | Appropriation | Balance after |
|---|---|---|---|---|---|
| 110 | +5,000,000 | +153,351 | +500 | — (opening +100,000,000; PREFUNDED $0 for INIT-001/002/005) | 105,153,851 |
| 111 | +5,000,000 | +135,242 | — | — | 110,289,093 |
| 112 | +5,000,000 | +122,035 | — | — | 115,411,128 |
| 113 | +5,000,000 | +131,369 | +322 | −4,200,000 (INIT-010) | 116,342,819 |
| 114 | +5,000,000 | +193,849 | — | — | 121,536,668 |
| 115 | +5,000,000 | +107,362 | — | — | 126,644,030 |
| 116 | +5,000,000 | +108,884 | +917 | — | 131,753,831 |
| 117 | +5,000,000 | +125,905 | — | — | 136,879,736 |
| 118 | +5,000,000 | +130,755 | +790 | — | 142,011,281 |
| 119 (bench) | +5,000,000 | +141,345 | — | −2,500,000 (INIT-009) | 144,652,626 |
| 120 (bench) | +5,000,000 | +150,941 | +1,419 | (motions run: −21,000,000) | 504,337,246 control / 483,337,246 motions |
| 121 (bench) | — | +142,418 | — | — | 504,479,664 |
| 122 (bench) | — | +134,023 | +308 | — | 504,613,995 |

The bench C120 row also carries PROPERTY-TAX +258,540,366 and BUSINESS-TAX +95,991,894, which do not fit the columns above.

**The two money regimes**

- **Allocation era: live now, it ends at C120.** About +$5.13M a Cycle net, and only $6.7M was spent across nine Cycles.
- **Tax era: from C120 on.** The court averages **$131,925 a Cycle** (live C111–118), which is $6.86M a year; tickets add about $40K a year. Tax day brought in **$354.5M** at bench C120. So the year is about **$361.4M, which averages $6.95M a Cycle — but it arrives as one lump plus about $0.13M a week.** The stock after tax day is $504M, about 1.4 years of income.

**How many motions the city can pay for, at the built costs, in the tax era**

| Mold | Cost | Avg Cycles of income it takes ($6.95M) | Weeks of court-only income ($0.13M) | Per year from income ($361M) | Covered by the post-tax stock ($504M) |
|---|---|---|---|---|---|
| event | $1M | 0.14 | 7.6 | 361 | 504 |
| park | $10M | 1.4 | 76 | 36 | 50 |
| shopping | $15M | 2.2 | 114 | 24 | 33 |
| school | $20M | 2.9 | 152 | 18 | 25 |
| housing | $40M | 5.8 | 303 | 9 | 12 |
| building | $80M | 11.5 | 606 | 4.5 | 6 |

Per Cycle on average: one park every 1.4 Cycles, or about seven events. Nine seats each passing a school a week ($180M a Cycle) would empty the post-tax stock in under three Cycles.

**Old initiative rows (live Initiative_Tracker)**

- **Already paid out of the treasury and running down on their own rows:**

| Row | BudgetTotal | BudgetRemaining | How it was paid |
|---|---|---|---|
| INIT-001 | $28M | $19.8M | prefunded |
| INIT-002 | $12.5M | $10.34M | prefunded |
| INIT-005 | $45M | $14.88M | prefunded |
| INIT-010 | $4.2M | $4.04M | appropriated C113 |

  INIT-009 ($2.5M) was voted at C118 and charged at bench C119.
- **Exposed if signed:**
  - INIT-003 Fruitvale Transit Hub, $230M: passed, mayoral "none", so never charged.
  - INIT-007 Youth Apprenticeship, $12.5M: passed, "none".
  - The never-voted proposed rows INIT-008, 011–015: $30.5M together.
- **Apart from the general fund:** INIT-006 Baylight, $2.1B.

### 1.4 What the seats can see

- **The seats and the mayor see no treasury.**
  - There is no City_Treasury, treasury or cityMoney reference in `scripts/buildCivicOfficeSlice.js`, `scripts/cron-civic-run.js`, `scripts/civicFloor.js` or any `.claude/agents/civic-office-*` file.
  - The seats see each program's own budget (`buildCivicOfficeSlice.js:842-850` "budget $X left"; `cron-civic-run.js:654, 783, 2503`).
  - Under the old path they see a budget band per category (`lib/initiativePhaseContract.js:307-316`, up to $500M for transit and sports). The band is checked by `civicInterventionValidation.js:22-31`, which never compares against the treasury.
  - The floor shows each mold's cost (`lib/civicMolds.js:52-55`) and the seat's district numbers (`civicFloor.js:79-89, 113-116`). It says "paid from the city treasury" without a number.
- **Only reporters see the treasury.** Carmen and Luis do through their SEAT.md, the slices `buildCivicDomainSlice.js:940`, `buildCivicSlice.js:76`, `buildEconomySlice.js:161` and `buildEconomicSlice.js:599-608` (kit `beatSliceKit.js:425`), and the `cron-desk-writer.js:944` test seat.
- **No budget process exists in code.** There is no budget vote, fiscal year, reserve rule or deficit rule. The yearly tax day is the only yearly rhythm.
- **An unwired reservation helper exists.** `scripts/civic47Authority.js:61-95` `planReservations` reserves action costs against the current Cycle's treasury balance. Its only caller is its test (codex civic47 pilot, `3f5bda84e`, `fe5746d41`).

### 1.5 Does the economy feed the city? Yes, but only once a year, and weakly back from motions

- **Economy to city (exists):**
  - Business revenue goes to BUSINESS-TAX. Live Σ `Annual_Revenue` was $9,586,291,357 at C118, up $20.0M from C117. It moves every Cycle.
  - Hood rents go to PROPERTY-TAX.
  - Hood crime and income go to COURT.
- **The business tax base is mostly public bodies and institutions:**
  - Healthcare $2,517M
  - Utilities $1,231M (EBMUD $669M)
  - Public Transit $742M (AC Transit $515M)
  - Municipal Government $463M ("City of Oakland": the city taxes itself $4.6M)
  - Public Services $298M
  - Public Safety $297M
  - Retail, dining and nightlife rows together are under 1% of the base.
- **Motion to tax base (weak):**
  - A shopping or building motion's retail delta reaches business revenue only through the hood's `retailVitality` (`applyBusinessDynamics.js:740`). That reaches a hood's row at about 1/22 (M11 plan, `opus-plan-hood-retail-nightlife.md`).
  - Motions never set the `advanced` count (only old-path phase moves do, `applyInit…:762`), so `initiativeAdvanced` stays false for them.
  - A failed motion's negative sentiment does trip `initiativeFailing` (`applyBusinessDynamics.js:738`).
  - So a motion does not pay itself back through taxes in any measurable way today.
- **Fields a link could read if one is ever wanted:**

| Field | Written by | Live magnitude |
|---|---|---|
| Business_Ledger `Annual_Revenue` | Phase 5, `applyBusinessDynamics_` | $9.59B |
| `Employee_Count` × `Avg_Salary` | — | $8.22B payroll; 31,484 employees across 292 rows |
| Neighborhood_Map `MedianRent` / `MedianIncome` / `RetailVitality` | the map writer | — |
| `S.careJusticeDemand.hoods` (`ratePopulation`, `trackedResidents`) | — | the city scale |

### 1.6 Misalignments, each read at the line

1. **The cost constrains nothing at the vote.** `civicMotionStep_` (`civicInitiativeEngine.js:155-209`) counts ballots only. The floor shows a cost but no balance. The engine charges at the fire after the vote.
2. **A short treasury makes a passed motion silently weaker for its whole run** (`:459`, `:1266`). The seats voted on the full effect. At zero balance a pass posts APPROPRIATION −0, is marked appropriated and lands at strength 0 for its whole run, with no retry.
3. **A missed first fire makes a motion free.** `charge` needs `age === 1` (`:1270`). If Phase2-InitiativeEffects fails at that fire (it is wrapped in `safePhaseCall_`), the next fire sees age 2 with no paid cells on the row, so funded = 1 and it is never charged. The same happens whenever `treasury` is null (no City_Treasury tab, `:452`).
4. **Same-fire passes are charged in tracker row order** (old rows and motions interleave in the one loop). The order of the rows decides who goes short.
5. **The charge runs before the tax.** Phase 2 (`godWorldEngine2.js:674`) runs before the vote (735) and the tax (769). On tax-day fires the charge draws on the pre-tax balance. At C120 on the bench the $21M was taken from $149.65M before the $354.5M landed.
6. **Income goes from weekly to one lump a year at C120.** From 27 times the court money a week to court money alone. Nobody who decides sees this. (Ending the allocation was ruled 2026-10-02; the consequence is shown here, not re-argued.)
7. **The treasury only grows between appropriations.** It has no running costs, so with the council quiet the balance sits at about $504M and rises by the court money and $354M each tax day. A full balance nobody reads constrains nothing.
8. **Money already appropriated never comes back.** Unspent `BudgetRemaining` on a closed row is not returned to the treasury.
9. **The old-path budget bands are not tied to the treasury.** Transit and sports go to $500M, more than the live balance of $142M, so a pass simply opens underfunded.
10. **The city taxes itself and its own agencies** (City of Oakland, AC Transit, EBMUD, public safety rows). Ruled "the ledger is the base"; flagged as his call below.
11. **Unwired code:** `civic47Authority.planReservations`.
12. **Checked and fine:** a double APPROPRIATION is guarded by the ledger counterparty set (`:1115`, `:452`, `:492`); renewals post once (`planRenewalCredit_` with the RenewalCreditCycle receipt, `:529-547`); the balance cannot go negative.

## 2. The plan — the smallest change that makes the treasury bind

Design choice: **check at the vote, pay at the landing as built.**

- The engine vote at Phase 5 of fire N is the one binding point. It reads `S.treasury.balance` mid-fire, after Phase 2's draws and this fire's court and ticket rows.
- The landing at Phase 2 of fire N+1 already pays. Between the two the treasury only gains (court, allocation or tax) or pays what was decided at fire N, so a reservation tally kept through the Phase-5 loop covers it.
- `planReservations` is not wired in. It reads the beat dump's last row from the Node side, which is a Cycle stale and blind to the mid-fire state. The engine already holds the true balance.

### (a) What a seat is shown

**One money line in the floor question and in the proposal pack.**

- The line is built by a new pure helper `treasuryLine(rows, cycle, molds)` in `lib/civicMolds.js`. It reads `output/beats/City_Treasury.jsonl` the way `beatSliceKit.js:425` `treasuryWeek` does.
- Its text: "City treasury: $X on hand after Cycle N. Since the last tax day it has taken in $Y; next tax day is Cycle Z (last one brought in $T). On the floor now: $W of motions. A motion the city cannot pay in full when the vote is counted does not pass."
- Code points:
  - `civicFloor.js` `ballotPrompt` (`:79-89`): a new argument.
  - `buildCivicOfficeSlice.js` motion-kinds block (`:1218-1260`, the propose side).
  - The mayor's brief in `cron-civic-run.js` (around `:2503`): shown for awareness only, since the mayor does not vote motions.
- This is a changed prompt to the nine seats. Under the 2026-11-10 ruling it stays sandbox-only until his word.

### (b) When the treasury cannot cover a motion

**The one rule: a motion the treasury cannot pay in full at the vote does not pass.**

- In `civicMotionStep_`, when YES ≥ votesNeeded:
  - free = `S.treasury.balance` − `S.treasuryCommitted`.
  - If mold.cost > free: Status `failed`, Outcome `UNFUNDED`, Notes "won Y–N; the city had $free of $cost".
  - Otherwise: `passed`, and `S.treasuryCommitted += cost`.
- `S.treasuryCommitted` starts at 0 when Phase 2 publishes `S.treasury` (`applyInit…:887-889`). The same loop adds to it:
  - each old row newly passed and signed: its BudgetTotal;
  - each renewal passed: its amount (where those are decided in `civicInitiativeEngine.js`: the override loop and the renewal loop, cited at `:668` / `:766` in the civic.51 plan's agy fold. Those line numbers were not reopened here — open them at the build).
  Then a later decision in the loop sees the earlier ones.
- If `S.treasury` is absent (Phase 2 failed), the vote is **held**, not passed: a note, and the floor re-dates it. It fails loud instead of passing for free.
- `planMotionEffect_` (`:1248`) gets the Outcome and returns `active: false` for `UNFUNDED`. No fail line lands, because the council did not reject it. Whether it should is his call, below.
- **At proposal:** nothing is blocked. The money line shows the balance, because the balance changes before the vote.
- **At the landing:**
  - Keep `treasuryDraw_` part-pay as the backstop. It should never trigger, so a motion short > 0 also writes an Engine_Errors row.
  - Fix misalignment 3: `charge` = passed ∧ no paid cells on the row ∧ id not in `treasury.appropriated`, at any age inside the run, not only age 1. A missed first fire then pays at the next fire, and funded follows the paid cells from then on.
- Old-path rows keep their ruled underfunded rule (engine.262). The tally only stops a motion from taking money an earlier decision this fire already took.

### (c) Should city revenue follow the economy? It already does — add nothing now

- Business, property and court revenue are already tied to the sim's own business revenue, rents, crime and income. The yearly cadence, the 1% rates, the end of the allocation and the unscaled business base were ruled on 2026-10-02 (`docs/plans/2026-09-21-care-and-justice-system.md` §engine.271, `:719`).
- **Recommendation: no new tax line.** The gap is visibility and the vote check, (a) and (b).
- If he wants weekly money (his call below), the shape that fits the ruled rates:
  - Dial `businessTaxCadence` (0 = yearly on tax day, as ruled; 1 = weekly), seeded 0.
  - When 1, `collectPropertyTax_`'s business block (`generationalWealthEngine.js:1955-1963`) moves to a weekly `collectBusinessTax_` called from `processGenerationalWealth_` (`:183`). It posts Σ`Annual_Revenue` × `businessTaxRate` ÷ 52 every Cycle: about $1.84M a Cycle at C118 revenue. Tax day then skips the business row.
  - Property tax stays yearly, because it is a bill out of a citizen's NetWorth, a life event.

### (d) Are the mold costs in scale? Yes, against a year; no, against a week. Keep them

- Against a year's income ($361M) the costs run from 0.3% (event) to 22% (building). A council that passes about $7M a Cycle on average spends what the city takes in, and one that passes more draws the stock down.
- The post-C120 stock ($504M) makes the check slack for about a year at any sane pace. It bites when the council passes big molds in clusters: six buildings drain it.
- In the allocation era (now, $142M stock) one building motion is 56% of the balance.
- **Recommendation: no cost change.** Once the seats can see the money, the vote check makes costs bind exactly when the city overspends. Whether money should feel tight sooner is his call (opening balance, rates).

### (e) Sandbox proofs (live-synced bench, real entry points)

1. **Money line:**
   - Entry point: the floor e2e (`floor-e2e.sh`) with the floor open.
   - Read: the captured prompt carries the balance equal to the last City_Treasury beat row's BalanceAfter, and the next tax day as Cycle 120 (from C118) or 172 (after).
   - A unit test of `treasuryLine` runs on the live jsonl.
2. **Vote check:**
   - Bench fire with motions dated to the fire, World_Config `treasuryOpeningBalance` unchanged, the bench treasury low enough. Lowering it is done the way the M9 "low-treasury case" is done: a bench-only `civicMold_building` cost above the balance, never a ledger edit.
   - Read on Initiative_Tracker: a 9–0 building motion → `failed` / `UNFUNDED` with the note, and no APPROPRIATION row next fire.
   - Two cheaper passes the same fire: both `passed`, with the second checked against the balance minus the first.
   - Next fire: the APPROPRIATION rows match the costs and nobody is short (Engine_Errors has no short row).
3. **Missed first fire:** a pure test of `planMotionEffect_` and the charge guard at age 2 with no paid cells: charge true, and charge false once the id is in `appropriated`. The bench shows it by firing the landing fire with the motion's row present and no APPROPRIATION for its id.
4. **Weekly business tax (only if he turns it on):**
   - Bench with `businessTaxCadence` 1: one BUSINESS-TAX row each Cycle, equal to Σ`Annual_Revenue` × 0.01 ÷ 52 read off the same fire's Business_Ledger.
   - Tax day: a PROPERTY-TAX row and no BUSINESS-TAX row.
   - Dial at 0: byte-identical treasury rows to the control run.

## 3. His calls, with the numbers he needs

1. **May the seats see the city's money?** This changes the prompt for the nine seats and the mayor. Today: $142M live, then about $504M after the C120 tax day, then about $0.13M a week until the next one.
2. **A motion that wins its votes but the city can't pay.**
   - Recommended: it does not pass and lands nothing.
   - Alternatives: it lands its fail line (−0.6 × the mold, which also trips the business "initiative failing" drag), or it waits for tax day.
3. **How rich the city should be.** A $100M opening plus nine weeks of $5M took the stock to $149.65M before the C120 tax day. Tax day adds $354.5M a year (property $258.5M from 131 tracked owner households × about 228; business $96.0M); court adds $6.9M a year. A year's income buys 4.5 buildings or 36 parks. Tighter means lower `propertyTaxRate` / `businessTaxRate` or higher mold costs, both World_Config dials.
4. **Weekly or yearly business tax.** Yearly is ruled. Weekly would give the city about $1.84M a Cycle instead of a $96M lump.
5. **Should the city tax its own agencies?** The base includes City of Oakland ($463M revenue, $4.6M tax), AC Transit, EBMUD, public safety and public services rows, about $3.0B of the $9.59B: Utilities $1,231M, Public Transit $742M, Municipal Government $463M, Public Services $298M, Public Safety $297M. Healthcare's $2.5B is not counted here.
6. **District money.** Each seat would hold its own share. He floated it on 2026-09-29 ("could even break out by council district"); nothing in code splits the fund. Nine equal shares of $361M would be about $40M a year per district: one housing motion.
7. **Signed exposure:** INIT-003 at $230M, if ever signed, would take 46% of the post-tax stock; INIT-007 $12.5M; the never-voted rows $30.5M.
8. **Unspent program money stays spent.** For example INIT-005 has $14.9M left on its row and will never return to the treasury.
