---
title: City treasury, court, and tax — research
created: 2026-12-08
updated: 2026-12-08
type: research
tags: [research, engine, economy, civic, media, active]
sources:
  - builder 2026-12-08 — a no-code review of City_Treasury, Judicial_Ledger, taxes, and the rest of the city's money: realistic without a heavier system, how the paper covers it, where the code is thin
  - phase02-world-state/applyInitiativeImplementationEffects.js — treasury open, allocation, appropriations, upkeep, postTreasuryRevenue_
  - phase05-citizens/generationalWealthEngine.js — money loop, tax day, owner draw, home price
  - phase05-citizens/judicialLifecycle.js — named fines and the city's court take
  - phase04-events/chaosCarsEngine.js — ticket posts
  - phase05-citizens/applyBusinessDynamics.js — the only Annual_Revenue writer
  - phase01-config/engine94SheetContract.js — treasury and engine.271 seeds
  - scripts/beatSliceKit.js — treasuryWeek, courtCases, receiptHookFacts
  - scripts/buildCivicDomainSlice.js — Carmen's city-money facts
  - scripts/buildEconomicSlice.js — Jordan's city-money facts and money hooks
  - scripts/buildSafetySlice.js — the court trail
  - scripts/buildNeighborhoodSlice.js — hooks left empty
  - output/beats/City_Treasury.jsonl — cycles 110–119, 33 rows
  - output/beats/Business_Ledger.jsonl — cycle 119
  - output/beats/Household_Ledger.jsonl — cycle 119
  - output/beats/Judicial_Ledger.jsonl — empty
  - output/beats/meta.json — cycle 119
  - output/cron-compare/civic_slice_c119.json — Carmen's three money lines
  - docs/plans/2026-09-21-care-and-justice-system.md §engine.271
  - docs/plans/2026-10-16-the-money-game.md — firm revenue is the canon call; seeded fortunes stand
  - output/agent_engine-wiring_2026-12-09T03-20-01.md — City_Treasury card
  - output/agent_engine-wiring_2026-12-09T03-19-52.md — collectPropertyTax_ card
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.271 is the C120 tax-day read; engine.193 is the later budget-squeeze row. This note opens neither."
  - "[[../plans/2026-09-21-care-and-justice-system]] — the shipped revenue design; this note does not reopen the rates"
---

# City treasury, court, and tax — research

**What this addresses:** How Oakland's money actually moves — a household's paycheck and savings, a firm's books, the general fund, the court — and what the paper is handed. Read against the cycle 119 beat dumps and the live functions. No engine file was changed. The live World_Config tab was not opened; the rates below are the seeds the code arms.

**Verdict:** watch — the treasury is already a small, usable city budget. Do not add income tax, sales tax, a department payroll, or a second ledger. The C120 fire is the proof. After it lands, two seams are worth a builder ruling: the business levy never touches a firm's books, and the per-neighborhood tax lines are written for seats that do not read them.

**Ignited plans:** none.

## Extraction

### 1. Three piles of money, and they barely touch

A citizen's week is the money loop. Each active adult saves `(Income / 52) × SavingsRate`, bent by education, a super-couple flag, and the bank rate, then a debt drag (`generationalWealthEngine.js:436–438`). Debt moves a level on a lean roll, a promotion, a layoff, or a shock. Money leaves a person on an event: a house, a fine, a ticket, a bet, tax day. That is the realistic layer. A weekly household budget worksheet would only restate it.

A firm's week is `Annual_Revenue` and `Growth_Rate`, and `applyBusinessDynamics_` is the only writer of revenue (`applyBusinessDynamics.js:17`, write path at `:605`). Profit for the owner's draw is revenue minus headcount times average salary (`generationalWealthEngine.js:1060–1065`). An off-heritage owner's Income is a share of that profit. A heritage owner's Income stays put and a share of profit lands on NetWorth, divided by 52. The casino is a household wager on `Casino_Ledger`, with a house float. It is not a city receipt.

The city's week is `City_Treasury`, six columns, append-only: Cycle, Entry, Amount, Counterparty, BalanceAfter, Note. Phase 2 opens it. Later phases post revenue through `postTreasuryRevenue_` at the same priority, so the rows stay in order (`applyInitiativeImplementationEffects.js:1402–1417`). Baylight is kept off this fund: a Baylight initiative is skipped on the opening prefund, on a new appropriation, and on a renewal (`:323`, `:562`, `:604`).

### 2. What the fund has actually done, C110–C119

Thirty-three rows. Close of C119: **$144,643,315**.

| Entry | Counterparty | Rows | Amount |
|---|---|---|---|
| OPENING | GENERAL-FUND | 1 | $100,000,000 |
| PREFUNDED | INIT-001, INIT-002, INIT-005 | 3 | $0 |
| REVENUE | WEEKLY-ALLOCATION | 10 | $50,000,000 |
| REVENUE | COURT | 10 | $1,340,286 |
| REVENUE | TICKETS | 7 | $3,029 |
| APPROPRIATION | INIT-010 (C113) | 1 | −$4,200,000 |
| APPROPRIATION | INIT-009 (C119) | 1 | −$2,500,000 |

No property-tax row, no business-tax row, no named-defendant fine, no renewal, no upkeep expense. The arithmetic closes: 100M + 50M + 1,340,286 + 3,029 − 6,700,000 = 144,643,315.

The $5 million a week is a stand-in, seeded as `treasuryWeeklyAllocation` (`engine94SheetContract.js:83`). It is credited only while no `PROPERTY-TAX` row exists yet (`applyInitiativeImplementationEffects.js:329–337`). It is not a council vote. The C119 civic packet already says the outlay in reporter words: $5.1 million in, of which $5 million is the allocation, $500 is one ticket, $131,534 is court money on 30 cleared charges; $2.5 million out to Commercial Stabilization for Grand Lake; balance $144.6 million. The same day's ops note caught the trap: the old PREFUNDED rows are zero-dollar markers from C110, and the real payment is the appropriation.

Court money each week is about $107,000 to $194,000, on 24 to 43 cleared charges. Tickets are $290 to $500, and the note names the person (a street sweeper or a cop car, and a POPID).

### 3. Tax day is C120, and it is one week, not a new system

`taxDayCyclePosition` seeds at 16 (`engine94SheetContract.js:847`). Cycle position is `((cycle − 1) % 52) + 1`, so C120 is week 16. The rollout row engine.271 already waits on that fire.

What the code will do, in order:

1. Phase 2 still posts the last $5 million. The tax row does not exist yet, so the stand-in has not ended (`:329–331`).
2. Phase 5, after the money loop, runs `collectPropertyTax_` (`generationalWealthEngine.js:1879`). Every active owned household is billed `propertyTaxRate` times the hood's home price. The price is the purchase engine's own price: monthly market rent × 12 × 22 (`:1920`, `HOME_PRICE_TO_RENT` at `:1803`). Adults split the bill by net-worth share. Savings cover it, or savings go to zero and debt rises one level. Each payer gets one `[Home]` life line.
3. The households' dollars are then multiplied up to the city, hood by hood: population over tracked residents, and hoods under `taxThinHoodFloor` (seed 20) share one pooled multiplier (`cityHoodMultipliers_`, `applyInitiativeImplementationEffects.js:1426–1438`). One `PROPERTY-TAX` row is posted even if the city total is zero, so the first tax day is on the tab whatever was collected (`generationalWealthEngine.js:1976–1979`).
4. If `businessTaxRate` is above zero, one `BUSINESS-TAX` row is `rate ×` the sum of `Annual_Revenue`. The seed is 0.01 (`engine94SheetContract.js:846`). Nothing is subtracted from a firm.
5. One city `TAX_DAY` hook, one hook per hood that paid, and — this first time only — an `ALLOCATION_ENDED` hook (`generationalWealthEngine.js:1992–2021`).
6. C121 and after: no weekly allocation. The next tax day cannot land inside 26 cycles (`TAX_DAY_MIN_GAP` at `:1878`).

The last time this was measured, on the C109 state with the day forced, 124 owner households paid $1,065,986 and the city booked $310,074,397 in property tax and $92,010,411 in business tax (care-and-justice plan, builder ruling 2026-10-02). That is a bench figure, not a C120 forecast. On the C119 dump there are **133 active owned households** (577 active rented, 67 dissolved owned, 191 dissolved rented, 968 household rows). House prices were not recomputed here. On that same dump, 292 businesses sum to $9,598,729,300 of revenue (7 at zero), and 1 percent of that sum is $95,987,293. Revenue drifts every cycle, so the fire's own sheet is the number.

The paper's sentence is already in the hook: the city took in the scaled property figure and the business figure, and separately how much the tracked owner households paid, and how many had to borrow. Both numbers stay. The scaled figure is the city's books. The smaller figure is what named people paid. Collapsing them makes either the households look rich or the city look like it collected pocket change.

### 4. The court the treasury counts is not the court the paper can name

`Judicial_Ledger` is header-only. The beat file is empty (0 bytes; `meta.json` rows 0). Across C110–C119 the treasury has no `COURT-NAMED` row.

The weekly court receipt is `cityCourtRevenue_` (`judicialLifecycle.js:504–524`). For each hood it takes cleared charges on `S.careJusticeDemand` minus arrests of tracked people opened there this cycle, and fines each remaining charge at the minor rate on that hood's median income. The builder's rule was that one incident is already one city charge, so this number is not scaled a second time. Named defendants are rare on purpose: a fine is charged only when a real case closes as `diverted` or `held-served`, the person was detained, they are not on the game clock, and they are not a minor (`judicialSettleFine_`, `:462–496`). A released case pays nothing. The fine is a share of that person's own salary: ticket 0.5 percent capped at $500, minor 5 percent capped at $5,000, serious 10 percent capped at $25,000, grave 25 percent with no cap (`engine94SheetContract.js:838–844`). It comes out of NetWorth by the same shortfall rule, and it raises one `COURT_FINE` hook for the safety desk.

Safety already prints the right empty court. `buildSafetySlice.js:74–94` lists cases that moved or that still hold someone, then the custody trail from `Care_Justice_Census`, and a hood with no named defendant ends "none tracked" (`beatSliceKit.js:963`). Do not invent defendants to match the 30 charges. The 30 charges are Carmen's and Jordan's treasury line. A name appears when a case row and a `COURT-NAMED` receipt appear.

### 5. What each desk is handed, and the line nobody reads

Carmen (civic) gets at most six record facts from `cityMoneyFacts` (`buildCivicDomainSlice.js:936–946`): the treasury week (money in, by source; money out, by initiative name; the balance), then city-level `TAX_DAY` and `ALLOCATION_ENDED` hooks. The hook filter is an empty neighborhood (`receiptHookFacts` called with `''`, `beatSliceKit.js:1026–1030`), so a Rockridge tax line does not enter her six. On a tax week the city line, the allocation-ended line, and the balance still fit. Her C119 packet carried the three treasury sentences above. That is the coverage. Lead with who was paid and what the balance did. The $5 million is the stand-in, and after C120 it is a closed chapter, one sentence: the automatic deposit ended when the first taxes landed.

Jordan (business) gets the same treasury week as `CITY MONEY:` facts on the business variant, plus up to two money hooks, and the desk's own hooks keep their slots so a tax week cannot crowd them out (`buildEconomicSlice.js:182–207`, `:604–618`). His tax story is the business levy and the revenue base it was assessed on. Until a firm's revenue actually falls, the sentence is that the city assessed the levy on the ledger. It is not that the shops wrote checks. He already has the casino float and the debt pattern on the same slice. Those stay household and house stories, not general-fund stories.

Safety gets named cases, `COURT_FINE` hooks, and the census trail. It does not get the dollar total of the untracked charges as a blotter.

The engine also writes one `TAX_DAY` hook per hood that paid (`generationalWealthEngine.js:2006–2013`). `buildEconomicSlice.js:185–186` says those rows belong to the neighborhood seats. `buildNeighborhoodSlice.js:112` sets `hooks` to an empty list and never reads the hook deck. `buildNeighborhoodTexture.js:71` says the hook deck is deliberately not read. So on C120 every paying block gets a line — how many owner households, how much they paid — and no seat prints it. That is the media hole. The smallest repair is a script change: when a neighborhood packet is built, if that hood has a `TAX_DAY` hook this cycle, put that one sentence on the packet. No new engine path. The alternative, if neighborhood copy should stay off the hook deck, is to stop writing the per-hood hooks. Leaving both in place means the lines exist only in the deck.

### 6. The business levy is a city credit with no firm debit

`collectPropertyTax_` sums `Annual_Revenue` and posts `BUSINESS-TAX` (`generationalWealthEngine.js:1982–1989`). It does not write the business sheet. `applyBusinessDynamics_` remains the only revenue writer. The owner's draw then computes profit from the untouched revenue.

The builder's 2026-10-02 ruling was that the business ledger is the city's business base, so this levy is not scaled the way property tax is. The 2026-10-16 money-game ruling was that firm revenue is the thing to look at, and seeded fortunes stand. A silent 1 percent shave of every firm's revenue would move both rulings: profit falls by 1 percent of revenue, which on a thin firm can erase the profit, and that moves an off-heritage owner's Income and a heritage owner's NetWorth through the draw that already exists.

Before any debit, measure the margin. Count how many firms would see profit go to zero or negative if revenue fell by 1 percent, and whose Income or NetWorth would move the same cycle. If that set is small, one debit in the tax-day pass — the same rate, no new tab — is the whole build. If it is large, the levy stays a city-side assessment and the paper says so. Either way it is a ruling, not a cleanup.

`EffectiveTaxRate` on `Economic_Parameters` is loaded for intake derivation (`utilities/citizenDerivation.js:41`, `:62`) and has no reader in the money loop or on tax day. It is a catalog column. Using it would open a second tax beside the property tax the builder already set.

### 7. Standing upkeep exists, and it is off

`civicStandStartCycle` seeds at 0 (`engine94SheetContract.js:663`). While it is 0, a program whose own money runs out does not draw the general fund, and the C110–C119 tab has no `EXPENSE` row. When the dial is on, `civicUpkeepDraw_` posts one expense line per district, the balance never goes below zero, and a partial payment scales that cycle's effect (`applyInitiativeImplementationEffects.js:1165` area, phase-2 call near `:475` and `:787`). That is the existing way a standing clinic or a standing corps costs the city. A new weekly operating transfer would recreate the $5 million stand-in that C120 retires.

A vote the fund cannot cover already opens underfunded: the program gets what is there, the shortfall is on the note, and `BudgetRemaining` is capped at what was paid (`:560–569`). `treasuryWeek` already turns that note into "opened underfunded" (`beatSliceKit.js:846`). After C120 the city will be cash-rich for a week and then take in roughly a hundred and thirty thousand dollars of court money, plus a few hundred dollars of tickets, until the next tax day. Vote-sized checks ($2.5 million, $4.2 million) come out of the balance. The story of a tight year is an underfunded vote against that balance, which the code already records.

engine.193 is the separate row for a weak tax year squeezing public employers and hospitals, after institution growth cools, plus the builder's catastrophe-probability idea (2026-10-07). This note does not design that squeeze. The C120 balance jump is not a bug to smooth out.

The housing fund that pays a family a grant is a different pipe (initiative disbursement). G-EC51's fund line is that pipe. INIT-009's $2.5 million is a treasury appropriation. They should stay apart in copy: one is the city's check to a program, the other is a program's check to a household.

## What to leave in place

- One tax day a year, property tax on owner households, scaled to the city, both figures printed.
- Business tax as one row on ledger revenue, unscaled, until a ruling says the books move.
- Named fines rare, from the person's own salary, onto NetWorth, with one safety hook.
- Untracked court money as a hood count on the treasury line, with the blotter saying none tracked when the case file is empty.
- Tickets small, named, and posted the week they land.
- The weekly $5 million ending the cycle after the first property-tax row. C120 is the last deposit and the first tax day together.
- Baylight off the general fund.
- The casino, debt, and the owner's draw on their own ledgers.
- Appropriations and the underfunded open as the only ordinary way the fund spends, until the builder turns standing upkeep on.

## Not applicable

- An income tax, a sales tax, a business-license schedule, or a municipal bond. The city does not pay wages out of this fund. Public workers are roster rows with an Income, same as any other job.
- Turning `EffectiveTaxRate` on.
- Scaling the business levy the way property tax is scaled, or stopping the property-tax scale so the city books only the tracked households' dollars. Both contradict rulings already on the plan.
- Seeding `Judicial_Ledger` so the case file matches the weekly charge count.
- A weekly department budget that replaces the allocation.
- Folding Baylight into the general fund.
- Treating the C120 balance jump as an error.

## Needs a ruling, after the C120 read

1. Did C120 post the last allocation, one property-tax row, one business-tax row, and the allocation-ended hook, and did C121 post no allocation? That read is engine.271's. If it matches section 3, the treasury question is closed.
2. Should the business levy reduce `Annual_Revenue` the same day, after the margin count in section 6? Until yes, Jordan does not write that firms paid it.
3. Should a neighborhood packet carry that hood's one tax-day sentence? Until yes, those hooks stay unread. Carmen keeps the city sentence only.

## Wiring

Two cards, Haiku 5.5, checked against the reads above.

The treasury card agrees: every `City_Treasury` write is an intent queued before Phase 10, from `applyInitiativeImplementationEffects_` and from `postTreasuryRevenue_`. Court, tax, and tickets call that poster from Phase 4 and Phase 5. No direct sheet write in the treasury file. The card did not read the upkeep expense line. This note did: `civicUpkeepDraw_` posts `EXPENSE` at `applyInitiativeImplementationEffects.js:1195`, and the C119 tab has none because `civicStandStartCycle` is off.

The tax card agrees: `collectPropertyTax_` is called once, at `generationalWealthEngine.js:183`, inside the wealth pass, before Phase 10. It reads `Household_Ledger` and `Business_Ledger`. It does not write either. The two treasury rows are intents. Net worth and the `[Home]` line are in-memory ledger edits, marked dirty, flushed by the ledger writer. The function map is older than the file; the call sites above were read in the source, not taken from the map.

## Changelog

- 2026-12-08 (grok) — Created. No code change. C119 beat dump plus the treasury, tax, court, and slice readers. Wiring cards agree.
- 2026-12-09 (research-build) — Read whole and checked against the code and the C119 dump: treasury 33 rows closing $144,643,315; Judicial_Ledger 0 rows; 133 active owned households; revenue sum $9,598,729,300; taxDayCyclePosition 16, businessTaxRate 0.01; per-hood TAX_DAY hooks written (generationalWealthEngine.js:2006-2013) with no reader. §6 margin measured: of 292 firms, 282 profitable, 0 pushed to zero or below by a 1% revenue cut (7 no revenue, 3 already at or below zero). Builder's rulings: **§5 hood tax line — "Yes, neighborhood desk"** → pipeline.131 Cut 9; **§6 business levy — "Cut firm revenue"**, builder: "groks idea on the business revenue is clever cause it does hit the owners pocket ultimately and it can cause a business to shrink" → engine.386. §Needs a ruling 1 stays engine.271's C120 read.
- 2026-12-09 (research-build) — grok's adversarial check of the line above (`docs/research/2026-12-09-grok-adversarial-economy-evening.md`), each claim opened. **Holds:** profit there is the engine's own (`businessProfit_`, generationalWealthEngine.js:1122-1127); revenue is never re-derived — `applyBusinessDynamics.js:520` multiplies the stored number, so a cut stays a cut on every later Cycle and a cut each tax day stacks; that step is the only Annual_Revenue writer (:17-19), so the debit belongs on its assignment, not in `collectPropertyTax_` (a second writer, and queued after the draw has read the sheet); the owner's draw runs before tax day in the same pass (:144 vs :183), so the pocket moves the Cycle **after**; reproduced on the C119 dump — 28 of 282 profitable firms parse to an owner (29 slots), every one under a 10% profit drop (no life line at :1233), and the three firms that drop 10%+ (BIZ-00020 26%, BIZ-00079 15%, BIZ-00093 10%) have no owner; closure needs a decline streak at the bar AND revenue under 40% of the class mint (:789-790) — a 1% cut puts 0 firms across it, so **"a thin firm can shrink" is not what 1% does on these books**; the tax-day gap guard is 26 Cycles and the position is 16, so the next tax day after C120 is **C172** — a debit built after C120 first bites a sim year later. **For the builder:** the order (before C120, or first debit at C172) and whether 1% is the bite he meant. Cut 9: built as §5 asked; the hood lines are this-Cycle only (`beatSliceKit.js:1029`), so it must be what the cron runs while Maria is on the C120 dump (Mon 12-14 – Fri 12-18) or the lines wait for C172.
