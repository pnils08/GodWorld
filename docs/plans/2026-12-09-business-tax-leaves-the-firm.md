---
title: Business Tax Leaves The Firm Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, economy, active]
sources:
  - docs/research/2026-12-08-grok-city-economy.md §6 and its 2026-12-09 changelog lines
  - docs/research/2026-12-09-grok-adversarial-economy-evening.md §1-2
  - phase05-citizens/applyBusinessDynamics.js, phase05-citizens/generationalWealthEngine.js (collectPropertyTax_, applyOwnerDraw_), phase02-world-state/applyInitiativeImplementationEffects.js (cityRevenueConfig_, postTreasuryRevenue_)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.386"
---

# Business Tax Leaves The Firm Plan

**Builder's words (2026-12-09):** the business levy → "Cut firm revenue"; "groks idea on the business revenue is clever cause it does hit the owners pocket ultimately and it can cause a business to shrink". On the order (2026-12-09): "on the tax we have time to build this before sunday and it doesnt need to be assigned to es, you can take it here. but one this at a time , we can work the evening-phase in this session and the economy work if es doesnt free up". research-build's reading: the tax is built here, ahead of the evening job, because C120 is its only tax day until C172; engine-sheet was mid-job when the order was given.

**Goal:** on tax day the business tax the city books is money that left each firm's Annual_Revenue the same Cycle — one transfer, both sides equal to the dollar — live before the C120 fire, Sun 2026-12-13.

**Rows:** engine.386 · **Owner:** research-build

## What the code does today (read 2026-12-09)

- `collectPropertyTax_` (generationalWealthEngine.js:1982-1990) reads Business_Ledger, sums `max(0, Annual_Revenue)`, posts `round(sum × businessTaxRate)` as one BUSINESS-TAX treasury row. No firm is debited: the money comes from nowhere.
- `applyBusinessDynamics_` is the only Annual_Revenue writer (applyBusinessDynamics.js:17-19): one range intent, priority 90 (:870), revenue from `bizDriftOne_` :520. It runs at Phase5-BusinessDynamics, before Phase5-GenerationalWealth (godWorldEngine2.js:742 / :771, and :2470 / :2499).
- `applyOwnerDraw_` (:144) and `collectPropertyTax_` (:183) read the sheet, which holds last Cycle's committed revenue until Phase 10. So a debit this Cycle reaches the owner's draw next Cycle.
- Tax day: position `taxDayCyclePosition` (16 → C120, then C172), gap guard `TAX_DAY_MIN_GAP` 26 on `S.treasury.lastTaxCycle`. `S.treasury` is set in Phase 2 (applyInitiativeImplementationEffects.js:1014), so the business step can read it.
- C119 dump: 292 rows, 0 blank BIZ_ID, 0 winding down, 285 with revenue above 0. City sum today: round(9,598,729,300 × 0.01) = 95,987,293; sum of each firm's own rounded 1% = 95,987,296.

## Design (engineering call)

The business step owns both sides of the business tax; `collectPropertyTax_` stops inventing it.

1. **One test for "is it tax day"** — `taxDayDue_(ctx, cycle, cfg)` beside `cityRevenueConfig_` (phase02): position matches and the gap guard passes. `collectPropertyTax_` calls it in place of its two inline lines (its throws for a missing treasury / hood table / Household_Ledger stay where they are). `businessTaxRateToday_(ctx, cycle)` (same file) returns `businessTaxRate` when the rate is above 0, the position matches, the treasury balance is finite and no BUSINESS-TAX row sits inside the gap; a tax-day position with no treasury logs an engine error and returns 0 (no firm is charged for a tax the city cannot book). The business side keeps its **own** last-tax Cycle: `readTreasuryLedger_` (:1304-1327) sets `lastTaxCycle` from PROPERTY-TAX rows only, and the business tax no longer rides inside the property-tax call — if property tax throws on tax day (no hood table, no Household_Ledger) the firms have still paid, and a dial moved to retry the households must not bill the firms again. `lastBusinessTaxCycle` is read off BUSINESS-TAX rows the same way and carried on `S.treasury`.
2. **The debit** — in `applyBusinessDynamics_`, a row with a BIZ_ID and stored revenue above 0 owes `levy = round(stored revenue × rate)` — the same base, row for row, the city sums today. Open firm: `bizDriftOne_` takes `inputs.taxLevy` and returns `round(revenue × (1 + growth/100/52)) − levy` at the one assignment (:520), so the closure floor test (:789-790) and the written cell read the taxed number; the levy rides `parts.tax` for engine.375. The hood tally (`tallyBiz`, `S.hoodBusinessMomentum`) takes the week's trade **before** tax: the levy is taken after each firm's own growth, so it is not a uniform scale, and a taxed tally would nudge the hood's weighted growth — read the same Cycle by the civic-role thirds (`runCivicRoleEngine.js:194-207`) and the street factor (`v3NeighborhoodWriter.js:251-266`). A levy never takes a firm below zero; what was taken is what is credited. Firm closing this Cycle: same (it went through the drift). Firm already winding down: `stored − levy` (the city taxes its row today; it still does). A row with no BIZ_ID stays untouched and pays nothing (0 such rows live).
3. **The credit** — after the loop, beside the range intent: `postTreasuryRevenue_(ctx, 'BUSINESS-TAX', Σ levy, '<n> firms paid <rate as a percent> of revenue')` (the rate printed from the dial), `S.treasury.lastBusinessTaxCycle = cycle`, and `S.businessTax = { total, firms, rate }`. Both intents are queued together or not at all, and land in one executor pass (persistenceExecutor.js:112-115 sorts updates by priority: the treasury append at 5, the revenue range at 90); a fire that dies between them is engine.95's case, the same as every treasury row against its source write.
4. **`collectPropertyTax_`** — the business branch becomes `results.businessTax = S.businessTax ? S.businessTax.total : 0`: no sheet read, no post. The city TAX_DAY hook line keeps "and $X in business tax" from that number. If the business step failed, no firm paid and the line says nothing of business tax.
5. No new dial, no new tab, no new column. `businessTaxRate` and `taxDayCyclePosition` stay the dials. No new citizen line: the owner's draw moves next Cycle through the code that already exists (a life line only when the draw moves 10% or more — none on the C119 books).

**What does not change:** which rows the city taxes; the rate; Growth_Rate (the levy is off the drift's growth path — a taxed firm's growth number and decline streak are what they would have been); the PROPERTY-TAX side; the treasury tab's shape. BUSINESS-TAX now lands before the Cycle's court rows and PROPERTY-TAX (judicialLifecycle.js:696, :704 post between the two steps), so those rows' BalanceAfter read about $96M higher than before; the closing balance moves only by the rounding ($3 on the C119 books).

**Readers (checked 2026-12-09):** on the C120 dump every paying firm's revenue is down about its 1% against the prior dump. Jordan's desk gets the cause at city level: his slice prints every City_Treasury row with its note (`buildEconomySlice.js:166-170`), so the BUSINESS-TAX row and "firms paid 1% of revenue" are on his record. The food desk (`buildFoodSlice.js:55-72`), the economy and economic slices' per-firm revenue moves (`buildEconomySlice.js:62-70`, `buildEconomicSlice.js:405-416`) and an owner's work wake ("revenue was $X last cycle", `cron-work-wake.js:160-171`) show the drop with nothing naming the tax — Task 6.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **Built 2026-12-09, branch `e386-business-tax` (`5e7a561fc`, review fold after it), worktree `/root/gw-e386`; suites applyBusinessDynamics 139, cityRevenue 120, businessOwnerDials 48, dialWave2Seams 27; the full run adds no failure.** Build in a worktree (branch `e386-business-tax`): `taxDayDue_` + `businessTaxRateToday_` (applyInitiativeImplementationEffects.js); `bizDriftOne_` levy + `applyBusinessDynamics_` loop, post, `S.businessTax` (applyBusinessDynamics.js); `collectPropertyTax_` reads it (generationalWealthEngine.js). Tests: applyBusinessDynamics.test.js (levy on open / closing / winding-down / blank revenue / non-positive revenue / no-id row; off tax day byte-identical; Growth_Rate and streak unchanged by the levy; a firm at the floor with a full streak closes on the taxed number), cityRevenue.test.js (predicate: position, gap, rate 0, no treasury; end to end with the real business step — Σ debits = the BUSINESS-TAX row = the hook's number; business step failed → no row, no clause). The three suites that run the business step get the predicate as a global. Each new pin fails with the change removed | rb | done |
| 2 | One external review, agy (no codex window is up 2026-12-09; the builder named agy this session's adversarial reviewer): this plan before the build is final, then the one re-review on the diff — trick code, silent fallbacks, a path where one side posts without the other. Findings checked at the line and folded | rb / agy / grok | done — both SHIP-WITH-FIXES, folded (below) |
| 3 | Sandbox proof on the exact candidate, live-synced state, shared sandbox (tell engine-sheet first; one unproven change in flight). Fire C120 twice from the same synced state — baseline (PROD code) and candidate: for every firm `candidate revenue = baseline revenue − levy`, Growth_Rate identical, closures and streak state identical, BUSINESS-TAX row = Σ levy (95,987,296 if the sync still holds the C119 books), every other treasury row's Amount identical, the closing balance differs by exactly that row's change (+3; per-row BalanceAfter is expected to differ), TAX_DAY city hook carries the number, Neighborhood_Map and LifeHistory_Log identical between the two fires (the hood momentum, the civic-role lines), 0 new Engine_Errors. Then C121 from each C120 end state (baseline and candidate): the owner Incomes of the 28 owner firms differ by the draw share of the levy, every Growth_Rate is identical, and nothing else differs; no draw line of 10%+. The candidate is PROD's files plus this diff only — engine-sheet's engine.369 Task 3 (on the sandbox now, held for after C120) is not in it | rb | **PASS 2026-12-09** — `output/research-build/2026-12-09-e386-bench/RESULTS.md` |
| 4 | PROD `clasp push` with the smoke-test note before the C120 fire (Sun 2026-12-13); DEPLOY_HISTORY | rb | **done 2026-12-09 02:59** — stage 109 @244, pull-back identical; merged to main `839f54d68` |
| 5 | Read C120 live: Business_Ledger revenue against the prediction script, the BUSINESS-TAX row, the hook; C121: the owners' draws. engine.271 (engine-sheet's C120 tax-day read) is told the new number, row order and note before the push | rb | not started |
| 6 | Readers name the tax: on a Cycle whose City_Treasury carries a BUSINESS-TAX revenue row (the fact written by the step that debited the firms — not the TAX_DAY hook, which is absent when the property side throws), the food, economy and economic slices and the owner's work wake say so beside each firm's revenue move — business tax was collected this Cycle, the firm's revenue is down by its levy. Node side (no engine deploy); on main before Mon 2026-12-14 06:15, landed outside the newsroom windows | rb | built 2026-12-09 on branch `e386-readers-name-the-tax` (`/root/gw-e386-readers`); food, economy, economic, beatSlices and kit suites pass; the three new cron-work-wake pins are written and not run (spend guard); builder 2026-12-09: "Unlock, run once" — run 2026-12-09 under the builder's unlock: cron-work-wake 58/58 (the three tax pins pass). **Merged to main 2026-12-09 ~22:00 (`7acc63585`; two conflicts with pipeline.131 Cut 6 resolved — economy slice version 8, both kit test blocks kept); suites pass; on live C119 the readers add 0 tax facts (no tax row yet)** |

## Acceptance

1. On tax day every Business_Ledger row with a BIZ_ID and revenue above 0 ends the Cycle at its drifted revenue minus round(1% of its stored revenue); every other Cycle the step's output is byte-identical to today's — proven by the suites and the bench A/B.
2. The BUSINESS-TAX treasury row equals the sum of the firms' debits to the dollar — proven by the bench and the C120 live read.
3. No path posts the credit without the debit or the debit without the credit — proven by the tests named in Task 1.
4. The owner's draw the next Cycle is computed from the taxed revenue — proven by the bench C121 fire and the C121 live read.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| City economy §6 (the idea) | grok | [[../research/2026-12-08-grok-city-economy]] | read-only |
| Adversarial check of the reading | grok | [[../research/2026-12-09-grok-adversarial-economy-evening]] | read-only |
| Plan review | agy | `output/antigravity/2026-12-09-review-e386-plan.md` | SHIP-WITH-FIXES |
| Adversarial plan review (builder 2026-12-09: "send to grok-es for adversial review") | grok | [[../research/2026-12-09-grok-adversarial-e386-plan]] | SHIP-WITH-FIXES |

### Agreed

- The debit sits on the business step's one revenue assignment; a write from `collectPropertyTax_` would be a second writer queued after the draw has read the sheet (adversarial §2).
- Revenue is never re-derived, so each tax day's cut stays in the base (adversarial §1; applyBusinessDynamics.js:520).
- The owner's pocket moves the Cycle after (adversarial §1; generationalWealthEngine.js:144 vs :183, the Phase-10 intent).

- Task 6 keys on the BUSINESS-TAX treasury row, not the TAX_DAY hook, and sits on each per-firm move (agy F1, grok 6) — checked: `collectPropertyTax_` throws at :1890-1892 before the hook; pin 10b.12 is that week.
- One tax-day test taking each side's own last Cycle; the calendar fallback shared (agy F2, grok 3) — built that way.
- The levy is not a uniform scale; the hood tally stays pre-tax (grok 4; agy F3's closing-row mismatch goes with it — the closing tally keeps stored revenue as before).
- Unreadable revenue owes nothing; a levy never takes a firm below zero; a $0 levy is not a paying firm (agy F4.3-F4.5) — built, pinned.
- A formatted cell ("$1,200") is taxed where today's city sum reads 0; a no-id row is no longer in the city's sum (agy F4.1-F4.2, grok 7) — 0 of either on the C119 books; the debit base matches the owner-draw parser.
- No reader parses the old note; later rows' BalanceAfter read about $96M higher, the close moves by $3 (agy attack 5, grok 5).

### Needs proof

- "It can cause a business to shrink": on the C119 books a 1% cut moves 0 firms across the closure floor and adds to no decline streak (adversarial §1). The bench A/B shows whether any closure or shed differs.

- Whether any hood's weighted growth, civic-role third or street number would have moved under a taxed tally (grok 4) — made moot by the pre-tax tally; the bench whole-tab compares prove it.

### New concepts

- A firm already winding down pays on the revenue left on its row, as the city has always summed it (agy F4.6 asks whether that is intended) — kept as today; 0 such firms live; the builder is told.

- A levy that adds to the decline streak or lowers Growth_Rate (so tax day could start a shed) — held; not what the builder ruled, and the rate is his dial.

## Changelog

- 2026-12-09 (research-build, S823) — Created on the builder's word; design from the code read and grok's two notes.
- 2026-12-09 (research-build, S823) — Built on branch `e386-business-tax`. agy and grok plan reviews (both SHIP-WITH-FIXES) checked at the line and folded: pre-tax hood tally, levy never below zero, Task 6 on the treasury row. Next: sandbox A/B (Task 3) once engine-sheet's sandbox use is clear.
- 2026-12-09 (research-build, S823) — Task 6 built on its own branch. Open: the sandbox A/B (engine-sheet is on the shared sandbox), the work-wake pins' run (spend guard).
- 2026-12-09 (research-build, S823) — Bench kit written (`output/research-build/2026-12-09-e386-bench/`: push baseline|candidate, reset, fire, snap, compare); both stages dry-run clean against stage107.sha256 (candidate differs in exactly the three files). Not fired: engine-sheet is firing C120 on the shared sandbox for engine.389. Built-diff review with agy (`docs/for-claude-review/2026-12-09-rb-brief-agy-e386-built-diff.md`).
- 2026-12-09 (research-build, S823) — agy built-diff review: SHIP, four low findings (`output/antigravity/2026-12-09-review-e386-built-diff.md`), each opened at the line, all four true, all folded: the post runs before the Cycle's business state is published (engine branch `76c5e5186`, the bench candidate); stale comment; two weak pins strengthened; the reader's tax note reads currency-dressed and padded cells (reader branch). agy's clean checks spot-checked at the lines it cites (the throw before the range intent, the pre-tax tally, the own last-business-tax Cycle).
- 2026-12-09 (research-build, S823) — **Task 3 PASS.** PROD moved to stage 108 @243 mid-job (engine-sheet's engine.389 pay hold, same file `generationalWealthEngine.js`): main merged into the branch (`b48da66e8`, clean; suites 140/120/48/27 + payFloorHold 14), candidate = a stage 108 pull + the three files. SANDBOX 1004 A/B, two fires an arm from live C119: C120 — 285 firms paid, every firm's revenue = baseline − its levy, BUSINESS-TAX 95,987,296 = the firms' debits (baseline 95,987,293), posted before COURT and PROPERTY-TAX, every other treasury Amount identical, close +3; Growth_Rate, Neighborhood_Map, Simulation_Ledger, LifeHistory_Log, seeds, dial moves and hooks identical; candidate 0 new Engine_Errors (the baseline's two are its own checkpoint/resume rows). C121 — no second levy, Growth_Rate identical, Income lower on 20 owners and NetWorth on 26, 7 owner lines carry the lower number, nothing else. Bench synced back to live.
- 2026-12-09 (research-build, S823) — Advisor's pre-push gaps closed from the snapshots: the TAX_DAY city hook prints on both arms ("$256M in property tax and $96M in business tax"); the carried state's JSON is identical between the arms at C120; each of the 20 owners' C121 Income drops by exactly their firms' levy × `ownerDrawShare` 0.5 / owners (Ellis Shaw 22,000 over two stores), the owners that do not move are skipped the same way in both arms (heritage lines take a smaller NetWorth gain; no profit; not owner-tagged; sports layer; Tier 1–2); Node loaders of the two phase05 files checked (`lib/spotPick.js` uses the class rule only; engine-sheet told about its predictors). Forced-checkpoint candidate C120: identical to the unbroken fire. **Task 4 done: PROD stage 109 @244**, engine-sheet told first; branch merged to main. Open: Task 5 (C120 / C121 reads), Task 6 merge (after p131-cut6; conflicts in `beatSliceKit.test.js`, `buildEconomySlice.js`; the owner-wake test run needs the builder's unlock).
- 2026-12-14 (research-build S861) — C120 read PASS: City_Treasury BUSINESS-TAX 98,141,911 = the sum of 285 firms' 'Tax day' cells to the dollar; prediction 95,987,296, the gap 2,154,615 is the Oaks levy on the 12-12 revenue cell (engine.295, predicted there). Readers Mon: the business-desk slice prints the line; the staged business piece quotes firm taxes matching the cells. Owners' draws read C121.
