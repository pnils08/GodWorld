---
title: An Owner's Loss and the Club Books Plan
created: 2026-12-11
updated: 2026-12-11
type: plan
tags: [engine, economy, heritage, draft]
sources:
  - docs/plans/2026-10-16-the-money-game.md Task 2 + Changelog 2026-12-11 (the ruling)
  - phase05-citizens/generationalWealthEngine.js (applyOwnerDraw_ :1169-1286; businessProfit_ :1162; processMoneyLoop_ :388-594; updateHeritage_ :2992+)
  - output/beats/prev/Business_Ledger.jsonl (the C118-end books C119 read), output/beats/Business_Ledger.jsonl (C119-end), output/simulation_ledger_snapshot.jsonl (C119)
  - live reads 2026-12-11: Simulation_Ledger, Oaks_Roster, As_Roster, Heritage_Ledger, Economic_Parameters, World_Config
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.295"
  - "[[2026-10-16-the-money-game]] — Task 2"
---

# An Owner's Loss and the Club Books Plan

**Ruling on file (2026-12-11, money-game plan Task 2 + Changelog):** a heritage owner's business loss comes out of their fortune the way profit goes in. Same ruling: a club's Avg_Salary is athlete pay, not its staff's average, so the club's books are made true before a loss can reach its owner. Nothing below is approved beyond that.

**Goal:** a heritage owner's NetWorth moves by the business's week both ways, and a club's profit is read from the people it pays, not from Employee_Count × an athlete average.

**Rows:** engine.295 Task 2 · **Owner:** research-build

## Ground truth (2026-12-11, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Profit = Annual_Revenue − Employee_Count × Avg_Salary; blank revenue → null (no signal) | generationalWealthEngine.js:1162-1167 |
| G2 | Heritage owner (LineageId on an active line): NetWorth += round(max(0, profit) × HERITAGE_GAIN_SHARE ÷ owners ÷ 52), one LifeHistory_Log `Business-Gain` row "X returned $N to the line this week" per business; a loss writes nothing. HERITAGE_GAIN_SHARE = 0.5 is a code constant | :1110, :1228-1246 |
| G3 | Off-heritage owner: Income := Σ max(0, round(profit × ownerDrawShare ÷ owners)) over their businesses (engine.370), set once; Tier 1–2 and sports-layer owners skipped. A negative profit sets Income to 0 and writes `[Business-Composure-Down-L] … paid its owner $0 this year — the books cut the draw`. ownerDrawShare 0.5 on World_Config | :1247-1283 (share :1257, set :1269); live World_Config |
| G4 | Live example of G3: Xiu Cello, Mayday Movers (revenue 291,161, 8 × 44,000) profit −60,639 → Income 0, the cut line at Y3C13, C14, C15. Why it repeats is inferred, not traced: he is employed at his own business (EmployerBizId BIZ-00181), so the Step 1.5 floor likely lifts Income before the draw cuts it | prev/Business_Ledger.jsonl; snapshot POP-00239 LifeHistory |
| G5 | Step order: 1.5 tracked floor → 1.6 untracked reference → **1.7 owner draw** → capture WealthLevel → 2 WealthLevel from NetWorth → 2.5 money loop → 5 mobility → 7 heritage | generationalWealthEngine.js:136, :148, :152-155, :180, :217, :227 |
| G6 | NetWorth never goes below 0: every writer clamps (`Math.max(0, …)` :454, :473); a cost bigger than savings sets NetWorth 0 and DebtLevel +1 (below DEBT_TOP 6) — "borrowed to cover it"; tax day and the school quarter use the same overflow (:2103, :2205) | :454, :473, :489-505, :254 |
| G7 | WealthLevel = NetWorth band, floors 0/1K/10K/25K/50K/100K/250K/500K/1M/5M/50M/250M/1B (bands 0–12); a mobility line only on a ±2-band move in one Cycle | :1365-1387, :1794 |
| G8 | Citizen Tier (1–4) is written only by the usage/attention paths, never by money | processAdvancementIntake.js:1710, :1829; checkForPromotions.js:365 (every `[iTier] =` write) |
| G9 | Heritage standing, recomputed each Cycle: 10·log10(line NW ÷ $1M) + 3/generation past 1 + 3/civic + 3/fame (≤3 each) + 4/business + 2/home − 5/scandal; tier follows the same Cycle, no hysteresis: Founding 0 · Established 30 · Prominent 50 · Dynasty 70. A tier drop is the line's `fall` event | :2807-2812, :2890-2901, :3410-3447 |
| G10 | Dormancy: a line once Established with standing < 10 for 52 Cycles goes dormant | :2820-2821, :3438-3440 |
| G11 | Retreat: a line within maneuverStandingMargin (5) of its tier's bar puts its members in retreat. Varek's line stands at 52 against the Prominent bar 50 — inside the margin today | maneuverEngine.js:115-131; World_Config; live Heritage_Ledger LIN-00005 |
| G12 | Oakland Oaks BIZ-00074: Employee_Count 250, Avg_Salary 15,642,857, revenue 62,949,536 (C118-end), Key_Personnel `POP-00789 (Elias Varek, Owner); POP-00527 (… Basketball Ops)` → one owner (the second tag is not an owner tag, :1142-1143). Payroll read today 3,910,714,250; profit −3,847,764,714 | prev/Business_Ledger.jsonl; :1142-1143 |
| G13 | Oakland Athletics BIZ-00005: 520 staff, Avg_Salary 3,342,924, revenue 54,360,987, no Key_Personnel → no owner; profit read today −1,683,959,493 | Business_Ledger.jsonl |
| G14 | The engine already treats a club's Avg_Salary as athlete pay: the pay floor skips sports sectors | generationalWealthEngine.js:823-828 |
| G15 | The engine's own club list: MINT_GAME_TEAMS_ = Oaks → BIZ-00074; A's and its affiliates (Las Vegas Aviators, Midland RockHounds, Stockton Ports) → BIZ-00005; read again by bizIsFranchise_. No engine map from a BIZ_ID to its roster tab exists | processAdvancementIntake.js:2092-2095; applyBusinessDynamics.js:649-651 |
| G16 | The sector regex `/sports|stadium|franchise|athletic/` matches 8 rows (incl. Gridiron Analytics, two off-heritage owners, Avg 110,000; Keane's academy, blank revenue); only the two G15 clubs employ sports-layer ledger rows (GAME clock / SPORTS_OVERRIDE) | live Business_Ledger; isSportsLayerRow_ educationCareerEngine.js:405 |
| G17 | Roster Salary is read by the engine once already: engine.402 pays a new GAME citizen their roster salary at the mint (rows with blank POPID only), else SPORTS_BASE_SALARY 100,000. parseRosterSalary_ reads "$28,500,000.00" and bare numbers. No code writes the Salary cells | processAdvancementIntake.js:296, :302-336, :1137; grep of all five dirs |
| G18 | Oaks_Roster: 13 rows. 10 match ledger rows at BIZ-00074 (9 Active, 1 injured; Income sum 142,900,000). Not on the ledger: Dame Sarr (POP-01025, roster 7,500,000 — the POPID has no ledger row), Ty Jerome (blank POPID, 9,000,000), Justin Champagnie and Ben Simmons (blank POPID, blank Salary). Wilson Shepard: roster 8,000,000, ledger Income 20,000,000 | live read 2026-12-11 |
| G19 | A's people (live): 45 ledger rows at BIZ-00005 counted (42 GAME Active incl. the three affiliates, 3 ENGINE Active; Income 310,057,145); 8 `traded` and 3 `Retired` rows still carry BIZ-00005. Roster-only: Leo Valdez (blank POPID, 28,500,000, minting C120 by engine.402), Ross Cabral (POP-00055, no ledger row, 100,000); 51 more As_Roster rows read `traded`. The C119 snapshot still had 10 since-moved players Active at BIZ-00005 (Income 45,229,730) | live read; snapshot |
| G20 | A sports org's staff field: sectorCategory_ sends a sports/franchise Sector to 'Small Business' (engine.307, the staff who run the building); jobPayTable_ holds each field's band as the median of its catalog roles' min / max / median → Small Business 42,000 / 98,000 / 62,000 (28 roles, live Economic_Parameters). No engine path pays by the field median: jobReferencePay_ places a person inside min–max, and a profile-less mid-career worker in this field lands at 63,200 (±5% seeded) | runCareerEngine.js:95; generationalWealthEngine.js:947-962, :1018-1048 |
| G21 | Annual_Revenue's only writer is applyBusinessDynamics (drift; a franchise takes no hood or weather term). No game-week money reaches a club's revenue — the game week lifts bars only | money-game plan sources; applyBusinessDynamics.js:509-517, :529 |
| G22 | Reproduction check: the (a) column below, from prev/Business_Ledger.jsonl, equals every live C119 `Business-Gain` row to the dollar (Civis 491,357; Varek Systems 35,731; Anchor Build 1,294,612; Foothill 853,293; Dillon Clinic 7,710; Keane Mercantile 2,061; Kelley Mercantile 2,081) | LifeHistory_Log.jsonl Cycle 119; scratch script |

### Who reads Employee_Count × Avg_Salary, or Avg_Salary as pay

| Reader | What it does with it | A club row today |
|---|---|---|
| applyOwnerDraw_ generationalWealthEngine.js:1185, :1217 | profit → owner draw / heritage gain | **misread** (Oaks −3.85B/yr). Harmless only because a gain floors at 0; the loss rule turns it into −37.0M/week on Varek. Fixed by Task 2 |
| buildOwnerDoorPool_ processAdvancementIntake.js:2754, :2781 | profit orders the owner door's pool | misread but unreachable: the Oaks has Key_Personnel (:2774); the A's Sector hits OWNER_DOOR_INST_SECTOR_RE (:2725) and 520 > bizOwnerMaxStaff 250. No change |
| applyTrackedEmployerFloor_ :815-829 | Avg_Salary × stage = staff pay floor | correct: sports sectors skipped (:828) |
| BIZ_ARCHIVE_HEADERS applyBusinessDynamics.js:206 | copies the cell on closure | no meaning read |
| business tax bizTaxLevy_ applyBusinessDynamics.js:343 | rate × revenue | no pay read |
| revenue drift bizDriftOne_, the week's Factors cell (engine.375) | growth, revenue, parts | no pay read; Employee_Count only against bizSettleMinStaff 1000 (clubs below) |
| headcount readers: commuteFlowEngine.js:114, applyDemographicDrift.js:447, chaosCarsEngine.js:399, educationCareerEngine.js:1017, processAdvancementIntake.js:1916/2072, runCareerEngine.js:317/1797/2148, applyBusinessDynamics.js:687/1032, engine94SheetContract.js:211 | staff count (commute depth, distress share, chaos, hire room, custody, archive, civic slots) | no pay read |
| scripts/beatSliceKit.js:236 avgPayText → employerLine :241, buildEconomySlice.js:99, buildFoodSlice.js:63; buildEconomicSlice.js:371 | prints "the employer's average pay $N a year" | **misread**: the Oaks print as $15,642,857, the A's as $3,342,924 |
| lib/discordLookups.js:420; scripts/buildBusinessCards.js:562; buildDeskPackets.js:518; buildInitiativePackets.js:407 | prints / packs "avg salary" | **misread**, same figures |
| scripts/workerWake.js:313-318 | hood median of Avg_Salary | correct: median chosen because the clubs skewed a mean (2026-11-16 comment) |
| scripts/seedBusinessOwners.js:54 | a copy of businessProfit_ (one-off seeder; its comment cites a stale :927) | misread if re-run |
| scripts/linkCitizensToEmployers.js:343-348 | console mean of tracked Income | does not read Avg_Salary (writes stopped S349) |

## The club-books rule (Task 1)

A club = a MINT_GAME_TEAMS_ BIZ_ID (G15). Its yearly payroll is the people it pays, each once, one pay source each:

1. **Ledger people:** rows whose EmployerBizId is the club and whose Status is not deceased, retired, inactive or traded (the floor's skip set generationalWealthEngine.js:838 plus the usage path's `traded`, processAdvancementIntake.js:1809) — at their Income. The ledger wins over the roster for anyone with a ledger row: Income is what the citizen holds, and the roster reaches the ledger only at the mint (G17).
2. **Roster-only people:** a row on the club's roster tab (Oaks_Roster for BIZ-00074, As_Roster for BIZ-00005 — a new two-entry map, G15) whose POPID is blank or names no ledger row, Salary not `traded` — at parseRosterSalary_; a blank Salary at SPORTS_BASE_SALARY 100,000, the figure the mint would pay them (G17).
3. **The rest:** max(0, Employee_Count − people counted) at jobPayTable_().byCat[sectorCategory_(Sector, true)].med = 62,000 (G20) — the catalog's field median; the paying path would put the same unknown worker at 63,200, a 283,200/yr difference on the Oaks. Whether the ledger's 250 counts the players is not stated anywhere read; the rule counts every person found inside it, so if it does not, the Oaks' rest is 250 (not 236) and payroll rises 868,000.

No new number. Applied only where profit is read for an owner (Task 2); Avg_Salary on the sheet is not rewritten (a rewrite is a sheet write across a seeded column — S349 is the precedent against replacing it with a tracked figure).

| Club | Ledger people | Roster-only | Rest | Payroll/yr | Revenue | Profit/yr | Today's profit |
|---|---|---|---|---|---|---|---|
| Oaks (C119 books) | 10 · 142,900,000 | 4 · 16,700,000 (Sarr 7.5M, Jerome 9.0M, two at 100,000) | 236 × 62,000 = 14,632,000 | 174,232,000 | 62,949,536 | **−111,282,464** | −3,847,764,714 |
| A's (live people, C119-end books) | 45 · 310,057,145 | 2 · 28,600,000 | 473 × 62,000 = 29,326,000 | 367,983,145 | 54,360,987 | −313,622,158 (no owner) | −1,683,959,493 |

On true books the Oaks still lose about $111M a year: their revenue (the drifted seed, G21) is below their player pay. No ruling yet says whether a club's takings are true (money-game plan S3, Task 3 not started); whether this loss reaches the owner now is call 1.

## The club's year from the finance screen (design taken 2026-12-11; spec written 2026-12-12 at the line)

Source: `output/research-build/2026-12-11-oaks-books/finance-projection-2026-12-11.jpg` (the Oaks; the A's have no screen and no owner — nothing below changes an A's number except the game-week term).

| Piece | What | Where | Number |
|---|---|---|---|
| S1 takings | The Oaks' Annual_Revenue cell set once to the screen's revenue (one cell, read back, after it is shown). From then on the engine's own weekly step moves it (Growth_Rate 9.83 live 12-12 → about +526K on the year's takings each week, applyBusinessDynamics.js:586) | live Business_Ledger BIZ-00074 | 278,529,984 (live cell 12-12: 63,068,535) |
| S2 running costs | What the club spends that is not pay: the screen's expenses less its two payrolls (280,549,376 − 166,392,352 − 9,157,022). A per-club dial on World_Config, `clubRunningCosts_<BIZ_ID>`; absent or blank = 0. Club profit = Annual_Revenue − clubPayroll_ − running costs. Read only where profit is read for an owner (applyOwnerDraw_) | World_Config row (one row, after it is shown); `ctx.config` | 105,000,002 (**correction:** the 12-11 note below says 105.2M — the sum is 93,750,026 listed + 11,249,976 unitemized = 105,000,002) |
| S3 the club's own game week | A club row takes its own franchise's week as an event in its drift, the way a bar at the venue takes the home games: term = S.sportsWeek[club].signed × min(1, venueShare), × bizSportsWeekPp (2) × bizEventShockScale, inside the same bizEventCap and drift cap as every other event (bizDriftOne_ :511). Zero on a week with no game. The row's Factors cell says it with the word the bars already use ("the game week +0.12") | applyBusinessDynamics.js caller :803-825 (today `barTerm` is 0 for a club: bizIsBar_ only) | none new |

Checked at the line for S3: a nonzero `parts.sports` puts the row on the bars list (`barIds`, `barByHood` :842-847 → S.sportsWeekBars → the economy's game-week ripple names the bars) — a club must not join that list, so the push is kept to bar rows. The club ↔ feed key map is new and two entries (S.sportsWeek keys are `Oaks` and `A's`, applySportsSeason.js:345; MINT_GAME_TEAMS_'s regexes do not match the bare key `A's`) — it sits with the roster-tab map of Task 1.

What S1 moves besides the owner (bench reads each, none is a new mechanism):
- Business tax day: 1% of takings (businessTaxRate 0.01) — the Oaks pay about 2.79M a tax day instead of about 631K; the city is credited the same amount (engine.386).
- Baylight District's business momentum is revenue-weighted (applyBusinessDynamics.js:933-941): with the Oaks at 278.5M the district's weighted growth reads 4.68 instead of 4.01 (live rows 12-12; the Oaks are 14.9% of the district's revenue instead of 3.8%). Readers: the civic-role thirds (runCivicRoleEngine.js:385) and the street factor (v3NeighborhoodWriter.js:252-259).
- No closure, floor, hood-pull or weather term: a franchise follows no hood (:764).

The Oaks' year on these books: 278,529,984 − 174,232,000 (people, C119) − 105,000,002 = **−702,018**; Varek's Oaks term round(−702,018 × 0.5 ÷ 52) = −6,750 a week at the set, turning positive in the second week as the takings step up (+526K a week on the year). The screen's own bottom line is −2,019,410 (its payrolls sum to 175.5M against the ledger people's 174.2M).

## The loss rule (Task 3)

- Heritage owner's week = Σ over their businesses round(profit × HERITAGE_GAIN_SHARE ÷ owners ÷ 52), **negative allowed**; blank revenue still no term. Summed and applied once per owner (the engine.370 shape, :1254-1272), so a loss and a gain in the same week net before any floor.
- NetWorth += the week. If the week's loss is more than NetWorth: NetWorth 0 and DebtLevel +1 below DEBT_TOP — the shock's own rule (G6). Nothing goes below 0.
- After that, only existing mechanisms: WealthLevel re-banded at Step 2, a mobility line on a 2-band fall (G7), the money loop's debt lean on the lower NetWorth (:465-474), heritage standing and tier the same Cycle, the `fall` event (G9), dormancy (G10), retreat (G11).
- Off-heritage owners: unchanged (G3) — a loss already cuts the draw to 0. No off-heritage owner's Income changes with the club books: the A's has no owner, the Oaks' owner is on a line (G12, G13).
- The week's rows: each business keeps its own LifeHistory_Log row — a profitable one its `Business-Gain` row, text unchanged; a losing one a `Business-Loss` row; the net is what NetWorth takes. So a netted week (Varek: Civis and Varek Systems up, the Oaks down) still writes both gain rows.
- The loss row's text: Event_Content_Ledger pool `lifeEvent.business.down` (source:lifeEvent already whitelisted, loadEventContentLedger.js:59). Not eclUrnPick_: with no hard-coded lines and an empty pool it indexes pool[-1] and throws, and it always draws the Cycle's die (runCivicRoleEngine.js:263-290). applyOwnerDraw_ draws no die today, and a new draw at Step 1.7 moves every later roll in the Cycle (the money loop's own note, generationalWealthEngine.js:447). So: pool read by eclPoolLines_ (runCivicRoleEngine.js:235); empty → no row (the chaos cars' check, chaosCarsEngine.js:74); else the line picked by seedUnit_(POPID + BIZ_ID + Cycle) over the weights (generationalWealthEngine.js:940, the pay jitter's hash) — no die. The money moves either way.
- Dials: none, same as the gain. The dial fold reads LifeHistory cell lines (compressLifeHistory.js:1900; wakePerception.js:43), not LifeHistory_Log rows; no reader folds a `Business-Gain` row into a dial today (grep).

## The C119 week, three ways

(a) today's rule · (b) loss rule, today's club books · (c) loss rule, true club books. Books = prev/Business_Ledger.jsonl (what C119 read, G22); NetWorth = C119 snapshot. "Draw" is the owner term alone; "+ savings" adds the money loop's weekly saving at the mean bank rate (Income ÷ 52 × SavingsRate × education × yield 1.0 − debt drag), dice (shocks, windfalls, debt rolls) left out. Weeks = until the next WealthLevel floor / heritage tier bar is crossed if the week repeated.

| Owner (line, standing) | Business: profit/yr | NetWorth | Arm | Draw/wk | + savings/wk | Weeks to band line | Weeks to tier line |
|---|---|---|---|---|---|---|---|
| Elias Varek (LIN-00005 Prominent, 52) | Civis Systems 51,101,119; Varek Systems 3,716,025; Oaks −3,847,764,714 → true −111,282,464 | 10,006,632,450 (band 12) | a | +527,088 | +988,546 | top band | Dynasty 1.18M / 629K |
| | | | b | −36,470,650 | −36,009,192 | band 11 in 247 / 251 | Established in 102 / 103 |
| | | | c | **−542,936** | **−81,478** | band 11 in 16,589 / 110,541 | Established in 6,802 / 45,324 |
| Marguerite Salcedo (LIN-00013 Founding, 27.3) | Anchor Build 134,639,612 | 135,957,707 (band 10) | a = b = c | +1,294,612 | +1,604,612 | band 11 in 89 / 72 | Established in 91 / 74 |
| Ignacio Zavala (LIN-00012 Founding, 25.6) | Foothill Builders 88,742,472 | 90,523,312 (band 10) | a = b = c | +853,293 | +1,040,091 | band 11 in 187 / 154 | Established in 187 / 153 |
| Vinnie Keane (LIN-00003 Established, 37.5) | Keane Mercantile 214,298; Firehouse 29 academy blank revenue (no term) | 449,587,447 (band 11) | a = b = c | +2,061 | +2,167 | band 12 in 267K / 254K | Prominent in 3.66M / 3.49M |
| Isley Kelley (LIN-00004 Established, 34.7) | Kelley Mercantile 216,428 | 375,169,322 (band 11) | a = b = c | +2,081 | +28,523 | band 12 in 300K / 21,907 | Prominent in 5.93M / 433K |
| Benji Dillon (LIN-00002 Established, 36) | Dillon Clinic 801,843 | 396,186,665 (band 11) | a = b = c | +7,710 | +13,710 | band 12 in 78K / 44K | Prominent in 1.24M / 698K |

Off-heritage owners whose Income changes with the club books: none (G12, G13, G16 — Gridiron Analytics' two owners are not on a club and keep their books).

Reading: the ruling lands on one citizen this week (call 1 decides whether it lands now). On today's books Varek would lose $36.5M a week and leave Prominent in about two years — a misread, which is why the books come first. On true books the Oaks cost him $1.07M a week, his businesses net −$543K, and with his savings his fortune slips about $81K a week on $10.0B. His line already sits inside the retreat margin (G11); that does not change.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Club payroll, pure.** `clubPayroll_(bizId, employeeCount, sector, ledger, rosterRows)` in generationalWealthEngine.js beside businessProfit_ (rule above; the two-entry roster map; parseRosterSalary_, SPORTS_BASE_SALARY, sectorCategory_, jobPayTable_ reused, no new number). Proof: suite on a C119 fixture returns 174,232,000 for the Oaks and 367,983,145 for the A's on live people; a non-club id returns null. | rb | built 12-12 (e295-club-books), diff read |
| 1b | **Running costs.** `clubRunningCosts_(ctx, bizId)`: `ctx.config['clubRunningCosts_' + bizId]`, a finite number ≥ 0, else 0; club profit = revenue − clubPayroll_ − it (S2). Proof: suite — Oaks −702,018 on the fixture with takings 278,529,984 and the dial 105,000,002; dial absent → payroll-only profit; a non-club row never reads the dial. | rb | built 12-12 (e295-club-books), diff read |
| 2 | **The draw reads true books.** applyOwnerDraw_ reads the two roster tabs once a run and uses clubPayroll_ for a MINT_GAME_TEAMS_ row; every other row keeps businessProfit_ byte for byte. Gain rule unchanged, so no number moves (the Oaks stay below 0). Proof: suite — every owner's result on the C119 fixture equal to main's; bench arm 2 below. | rb | built 12-12 (e295-club-books), diff read |
| 3 | **The loss rule.** Heritage term signed, summed per owner, applied once; NetWorth 0 + DebtLevel +1 when the loss outruns it (G6); per-business rows as above, the loss text from ECL `lifeEvent.business.down` by seeded pick, none when the pool is empty, no die drawn. If call 1 goes the second way, a club row keeps today's gain-only term until the club's takings are ruled. Proof: suite — Varek on the C119 fixture −542,936 (c) and −36,470,650 if Task 2 is left out (b); a $1 NetWorth owner with a loss → 0 and DebtLevel +1; blank revenue → no term; gains byte-equal to main. | rb | built 12-12 (e295-club-books), diff read |
| 3b | **The club's own game week (S3).** applyBusinessDynamics.js caller: a club row's `inputs.sportsWeek` = its own franchise's signed × min(1, venueShare); the bars-list push stays bar-only; two-entry club ↔ feed-key map. Proof: suite — a club row on a home-game week carries `parts.sports` and the Factors word, is absent from S.sportsWeekBars; no game or an away-only week → 0; every bar and every other row byte-equal to main; a week with no game anywhere equal to main on every row. | rb | built 12-12 (e295-club-books), diff read |
| 4 | **Bench** (docs/reference/DEPLOY.md, re-read before booking; live-synced sandbox; one C120 fire per arm on the same synced state). Arm 1 PROD. Arm 2 PROD + Tasks 1–2: Income, NetWorth, DebtLevel, WealthLevel, LifeHistory_Log equal to arm 1 on every row. Arm 3 + Task 3: differs from arm 2 only in Varek's NetWorth (by his Oaks term at C120 books, ≈ −1.07M; exact figure computed from the synced state before the fire) no `Business-Loss` row (pool empty), the Civis and Varek Systems `Business-Gain` rows written as in arm 2. Equal = every Simulation_Ledger row but Varek's; also expected to differ: Varek's Household_Ledger wealth and Heritage_Ledger LIN-00005 TotalNetWorth / HeritageScore, nothing else. All arms: 0 new Engine_Errors. Results file under output/research-build/. | rb | not started |
| 5 | **Show, then PROD.** Arm 3's and arm 4's Varek week shown in plain words (arm 4 = arm 3 + Tasks 1b, 3b with the bench copy's Oaks cell and dial set per S1, S2: the Oaks' profit, Varek's term, tax-day figure, Baylight's momentum and thirds against arm 3); on the go, the two live cells (S1, S2) written and read back, PROD clasp push, DEPLOY_HISTORY §PROD, ENGINE_STUB_MAP regenerated in the same commit; read the first live fire. | rb | done 2026-12-12 — stage 126 @261, both cells written; the C120 read is owed |
| 6 | **The loss line.** Pool `lifeEvent.business.down` on Event_Content_Ledger: lines drafted by grok, checked by agy, approved word for word, written to the tab (a few rows, read back). Until then the loss writes no line. | rb | not started |

## Acceptance

1. A club's profit reads its people: Oaks −111.3M/yr, not −3.85B/yr, at C119 books — proven by Task 1's suite and arm 2.
2. True books alone move no citizen's money — arm 2 equals arm 1 on every row.
3. A heritage owner's loss comes out of NetWorth the way a gain goes in, NetWorth never below 0, the overflow is one debt level — Task 3 suite and arm 3 (Varek alone moves).
4. 0 new Engine_Errors in every arm and on the first live fire.

## Pre-mortem

1. **"The roster and the ledger disagree on a person."** Wilson Shepard 8.0M vs 20.0M (G18). The rule takes the ledger, so the books follow what the citizen holds; the disagreement itself is sports-layer data, logged to the cycle gap log, not corrected here (no hand edits).
2. **"A roster POPID with no ledger row."** Dame Sarr, Ross Cabral (G18, G19). Counted once from the roster; if their rows are minted later, the ledger takes over the same Cycle — no double count, because the join is by POPID first.
3. **"The A's snapshot vs live."** The C119 snapshot carried 10 since-moved players at BIZ-00005 (G19). The rule reads the run's own ledger, so each fire uses that Cycle's employers. No owner either way.
4. **"Sector regex instead of the club list."** Would pull in Gridiron Analytics (two off-heritage owners, real 110,000 average) and the academy (G16). Attack: the club test is MINT_GAME_TEAMS_ only; suite asserts Gridiron's profit unchanged.
5. **"The roster tab read throws inside the Cycle."** readRosterSalaries_ is fail-soft today (:325-327). Here a missing tab must fail loud for a club row (no silent fall back to Employee_Count × Avg_Salary, which is the misread) — the club's term is skipped and an Engine_Errors row names the tab.
6. **"The loss line becomes a fixed line."** The 12-10 ECL ruling: no hard-coded fallback; empty pool → no row. The existing gain line ("returned $N to the line") is itself fixed — a separate row if it is to move to a pool.
7. **"Desks never see a loss."** buildEconomySlice.js:38 and buildLivesSlice.js:54 match `Business-Gain` by tag; a `Business-Loss` row is invisible to them until named. No row exists until Task 6 fills the pool; the reader cut is a follow-on row, shown before it lands.
8. **"A loss at NetWorth 0 piles up debt."** The overflow adds a debt level every losing week, so an owner at 0 reaches the top (6) within six weeks and then meets the money loop's default roll (1 in debtDefaultCycles 12 a Cycle). Today unreachable: the smallest heritage fortune is 90.5M and every heritage owner but Varek profits. The bench cannot show it; the suite does (Task 3).
9. **"A GAME-clock heritage owner loses."** Isley Kelley and Benji Dillon are GAME-clock and on lines; their businesses profit today. Were one to lose past NetWorth, the debt step applies, but the GAME clock never defaults (generationalWealthEngine.js:527, unruled for the sports world) — the debt would sit at the top.
10. **Surfaced, not this job (new rows on the next sweep):** the avg-pay printers print a club's athlete average as "the employer's average pay" (reader table); Xiu Cello's weekly floor-then-cut ping-pong (G4); seedBusinessOwners.js's stale copy of businessProfit_.

## Calls for the owner

**1. A club that pays out more than it takes in.** With the club's pay counted from its own people, the Oaks pay about $174M a year and take in about $63M. Nothing in the sim brings game money to a club — a game week lifts the bars around it, not the team — and where a business's money comes from is still an open question (the money-game plan, Task 3). Under the loss rule the gap reaches Elias Varek.

- *The $63M is what the club takes in; the loss lands now.* Varek's week: the Oaks take about $1.07M off his fortune; with his other two businesses and his savings he ends the week about $81K down on $10.0B (today he gains about $988K a week). At that pace his family would need about 45,000 weeks to drop a rank.
- *A club's takings are looked at first; the Oaks' loss waits for that.* Every other business's loss reaches its owner now — this week none does, because the other five family owners all profit. Varek keeps gaining about $988K a week until the club's takings are settled.

Traced and answered without a call: which people a club pays (the ledger's employer; the mint's team list takes in the farm clubs), a coach paid differently on roster and ledger (the citizen's own money counts), roster players with no salary (the mint's base pay), the staff nobody tracks (the sports-staff field the engine already prices), a loss bigger than the fortune (the money loop's rule: savings to nothing, one debt level), whether a loss moves a mood (the gain moves none; the loss matches).

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Adversarial diff review (in-session Opus agent, read-only) 2026-12-12 | subagent | this section | 1 major, verified at the line by rb: a roster row with a blank POPID is counted from the roster always, and engine.402 mints exactly those people without writing the POPID back — counted twice once minted (Leo Valdez at C120 on the A's; Ty Jerome on the Oaks +8.9M payroll). Pre-mortem 2's "no double count" was wrong for a blank POPID. Fix on the branch: name match at the club, POPIDs compared upper-cased. Minor, folding: a log line per owned club (takings, payroll, running costs, profit) so a missing or text dial shows; `logEngineError_` guarded and the error no longer names the tab as every fault's cause; suites that shell out to `git show` skip visibly when the object is missing. Recorded: `eclPoolLines_` reads a weight of 0 as 1 (Task 6 authors). Checked clean: every non-club and non-heritage path equals main line by line; loss edges by probe; Task 3b leaks nowhere into the bars list; new names collide with nothing. |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|

## Changelog

- 2026-12-11 (research-build S851) — Builder: the screen is research-build's to use as it sees fit; a club's profit rises as its games are played. Design taken (shown to him before anything lands): (1) the Oaks' takings on the ledger set from the screen (278.5M, one cell, his data, read back) and the screen's non-pay costs (the five listed less the two payrolls, plus the unitemized 11.25M: 105.2M) kept as a per-club World_Config dial, so profit = takings − the people payroll (this plan) − running costs; a new screen from him replaces both; the A's carry no screen and no owner, unchanged. (2) The club's own game week moves its takings the way engine.205 moves the bars (S.sportsWeek: games played, the streak) — checked at the line: today a franchise row takes no game-week term (applyBusinessDynamics.js:700-705 reach the bars only; bizIsFranchise_ :649). Both join the bench arms. Call 1 closed.
- 2026-12-11 (research-build S851) — The builder sent the Oaks' season finance projection (`output/research-build/2026-12-11-oaks-books/finance-projection-2026-12-11.jpg`): revenue 278,529,984 (gate 170.2M, revenue share 50.6M, media 27.2M, advertising 15.9M, concessions 11.5M, merchandise 3.1M); expenses 280,549,376 (player payroll 166.4M, team operations 50.0M, arena operations 31.0M, promotions 12.8M, staff payroll 9.2M — the five listed sum to 269.3M, 11.25M of the total is not itemized on the screen); profit / loss −2,019,410; bank −2,228,181. A projection: it moves as the season plays out (gate). Against the plan: the people payroll (174.2M) sits within 1% of the screen's player + staff payroll (175.5M); the ledger's Annual_Revenue 63.1M is not the club's takings (278.5M), and the club's other costs (93.8M listed) have no place in the sim. Call 1 reframed to the builder: the club's year comes from this screen.
- 2026-12-11 (research-build) — Created from the 12-11 ruling: club books from the people paid (Oaks −111.3M/yr, not −3.85B), signed heritage term, overflow to one debt level, loss text by seeded pick; C119 week three ways; one call (club takings); nothing built.
- 2026-12-12 (research-build) — The finance-screen design written as spec (section above; Tasks 1b, 3b; Task 5 carries arm 4 and the two cell writes). Read at the line: the weekly revenue step, the bars-list push a club must stay out of, the feed keys, Baylight's revenue-weighted momentum (4.01 → 4.68 with the Oaks at 278.5M), business tax day (631K → 2.79M). Correction to the 12-11 note: running costs are 105,000,002, not 105.2M. Build held until engine.286's diff is read (both touch generationalWealthEngine.js; one bench at a time).
- 2026-12-12 (research-build) — Build started on branch e295-club-books (Tasks 1, 1b, 2, 3, 3b; suites only, no sheet write). Runs beside the engine.286 build in its own worktree; the bench follows engine.286's.
- 2026-12-12 (research-build) — Tasks 1, 1b, 2, 3, 3b built on e295-club-books (tip `e38e2a8e4`, 7 commits), the engine diff read at the line, the two suites re-run by rb (clubBooks 51 / 0, applyBusinessDynamics 160 / 0). Pinned: Oaks payroll 174,232,000; Oaks profit −702,018 with the screen's takings and the dial; Varek's week −542,936 (true books, no dial), −36,470,650 (old books), +520,338 (takings + dial; Oaks term −6,750). Found in the build: (1) `loadConfig_` parseFloats a text cell, so the S2 cell must be a bare number ("105,000,002" as text reads 105); (2) the roster tab is read only for an owned club row, so As_Roster is never read today; (3) `eclPoolLines_` drops any line holding `$` and fills no slots, so a Task 6 loss line cannot name the business or the amount as the pool stands; (4) the plan's G18 says 13 Oaks roster rows and names 14 people (10 on the ledger + 4 off) — the bench reads the live tab; (5) the A's payroll on the C119 snapshot is 412,592,875 (the plan's 367,983,145 is the 12-11 live people; the gap is the ten since-moved players). Not yet done: ENGINE_STUB_MAP and the SHEETS_MANIFEST reader line (Task 5's commit). Bench (Task 4 + arm 4) booked and firing 02:30.
- 2026-12-12 (research-build) — Review fixes built (tip `d841fb297`; engine files final at `2dc5f20e9`): the minted-player double count closed by a name match at the club, a books line per owned club each fire, the catch guarded and reworded, both suites skip visibly without their git objects (clubBooks 67/0, applyBusinessDynamics 165/0). Bench done on SANDBOX 1004, five arms (`output/research-build/2026-12-12-e295-bench/RESULTS.md`): the club books alone equal PROD; the loss rule on today's takings takes 1,068,879 a week from Varek (his week +1,006,281 → −62,598), no loss row (pool empty); with the finance-screen takings and the running-costs dial his week is +999,531 (Oaks term −6,750), Oaks tax day 630,685 → 2,785,300, city business tax +2,154,615, Baylight RetailVitality 7.24 → 7.28, the Oaks' own game week −0.05 on their growth; the review-fix candidate equals the tip on every tab. A combined arm with engine.286 merged reproduced it. Not on PROD: the two live cells and the go are the owner's call.
- 2026-12-12 (research-build) — Shown and approved; shipped. Landed on main by fast-forward (`4d3d64a6d`, engine files = the benched `2dc5f20e9`), PROD stage 126 @261 at 11:46 (pull-back = `stage126.sha256` = the bench's arm 5 tree). Live cells: Business_Ledger!G71 63,068,535 → 278,529,984; World_Config row 366 `clubRunningCosts_BIZ-00074` = 105,000,002, numbers read back as numbers. The dial row's first write went in by `values.append`, which inserted it at row 19 and shifted the rows below by one; corrected within minutes (the inserted row deleted, the dial written as the last row; rows 1–365 as before). Correction to the review line: the double count could not have reached the A's — `clubPayroll_` runs only for a club with an owner. C120 (Sun 12-13) is the yearly tax day: the Oaks pay on 278.5M. Open: the first live read; Task 6 loss lines.
