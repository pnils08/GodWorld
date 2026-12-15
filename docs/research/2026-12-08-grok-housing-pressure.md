---
title: Housing pressure — research
created: 2026-12-08
updated: 2026-12-08
type: research
tags: [research, engine, citizens, active]
sources:
  - builder 2026-12-08 — housing pressure, how move facts reach media, how a hood program pays a West Oakland family, and whether each housing event lands on the life record
  - phase05-citizens/neighborhoodTrajectoryEngine.js — the only writer of HousingPressure
  - phase05-citizens/migrationTrackingEngine.js — risk, intent, the two move lanes, the relocation sentence
  - phase05-citizens/generationalWealthEngine.js — the owner sale line
  - phase05-citizens/householdFormationEngine.js — the fund grant
  - phase02-world-state/applyInitiativeImplementationEffects.js — which tracker rows can pay, and what a domain does to a hood
  - phase01-config/engine94SheetContract.js — the four fund dials
  - phase01-config/godWorldEngine2.js — phase order
  - phase05-citizens/generateCitizensEvents.js — the "staying put" texture
  - utilities/citizenDialMap.js — the rent pressure tag
  - scripts/buildWorldSummary.js — Who Lived It
  - scripts/engine-auditor/detectMathImbalances.js — a pressure rise labeled decay
  - output/beats/Neighborhood_Map.jsonl — cycle 119
  - output/beats/Initiative_Tracker.jsonl — cycle 119
  - output/beats/Household_Ledger.jsonl — cycle 119
  - output/beats/LifeHistory_Log.jsonl — cycles 118–119
  - output/beats/Story_Hook_Deck.jsonl — cycles 118–119
  - output/agent_engine-wiring_housing-pressure.md
  - output/agent_engine-wiring_relocation.md
  - output/agent_engine-wiring_fund-grant.md
pointers:
  - "[[../plans/2026-09-22-initiative-budget-disbursement]] — the shipped fund writer; this note does not reopen it"
  - "engine.251 — the flat hood-wide rent discount was reversed; not re-proposed"
---

# Housing pressure — research

**What this addresses:** How the housing-pressure number is made, what the paper is handed when a household moves, how a program on the initiative tracker puts money into a West Oakland household, and which of those events reach the life record. Read against the cycle 119 beat dumps and the live functions. No engine file was changed.

## Extraction

**The number is prosperity strain on a block that is growing.** `HousingPressure` is one column, 0–10, with one writer: `processNeighborhoodTrajectory_` (`phase05-citizens/neighborhoodTrajectoryEngine.js:29–32`, write at `:295–297`). The header calls it "prosperity strain; sustained growth raises it, decay/steady bleed it off." Growth adds 1 when momentum is already 7 or more, otherwise 0.5. Decay subtracts 1. Steady subtracts 0.5 (`:234–238`). Last cycle's moves then add 0.1 per arriving household and subtract 0.05 per departing household (`migrationTrackingEngine.js:100–101`, published at `:896–900`, folded at `neighborhoodTrajectoryEngine.js:249–254`). A passed housing motion can take points off through `S.initiativeNeighborhoodEffects[hood].housing` (`motionHousingEase_`, `:86–88`, applied `:257–266`). The result is clamped 0–10 at two decimals (`:276`). Median rent is rendered from median income. It is not a second pressure writer.

Phase order is household formation, then generational wealth, then trajectory, then migration (`phase01-config/godWorldEngine2.js:770–774` and the same order at `:2498–2502`). People move, and the block feels it the next cycle. Risk, though, reads the pressure already on the sheet (`buildNeighborhoodPressureMap_`, `migrationTrackingEngine.js:305–317`), so the floor a household feels this cycle is last cycle's number.

The v3 neighborhood writer does not touch the column. It writes columns A–O (`phase08-v3-chicago/v3NeighborhoodWriter.js`, `TEXTURE_COL_COUNT = 15`). `docs/plans/2026-09-13-run-cycle-packages-the-world.md:129` lists HousingPressure among those columns. The code does not. Wiring card: `output/agent_engine-wiring_housing-pressure.md`.

**Cycle 119, from `output/beats/Neighborhood_Map.jsonl`.** West Oakland is growth, momentum 10, pressure 8.5, median income $147,630, median rent $3,691, sentiment 0.4, migration flow +2. Downtown, Fruitvale, Jack London, and Uptown are growth, momentum 10, pressure 10. Baylight District is decay, momentum 1, pressure 0, median income $138,606, median rent $3,465. A hot growing block carries the high number. A cooling block has bled it off.

**What the paper is handed is two sentences at once.** At pressure 8 or more the trajectory engine emits `HOUSING_PRESSURE_HIGH`: "{hood} housing pressure at N/10: rents climbing, households stretching to stay" (`neighborhoodTrajectoryEngine.js:454–463`). The same fire, when growth momentum is 8 or more, emits `NEIGHBORHOOD_BOOM`: "{hood} boom sustained — momentum N/10, the block everyone wants onto" (`:442–451`). Both are on the hook deck. Cycle 119 West Oakland has both, both Culture Desk: the boom line and "West Oakland housing pressure at 8.5/10: rents climbing, households stretching to stay." The same window, Teodoro Villalpando (POP-01155) "moved from Fruitvale to West Oakland — moving up from Fruitvale."

`MASS_EXODUS` still uses that type name. The description was already changed to "{N} residents in {hood} planning to leave for a better household-income fit" (`migrationTrackingEngine.js:1067–1076`). Cycle 118 Fruitvale has 10, cycle 119 Fruitvale has 8, and Uptown has 5 in both cycles, while those hoods are also boom and pressure 10. `FORCED_MIGRATION` (risk at least 9 and already planning) says "planning a move from {hood} toward a better household-income fit" (`:1048–1054`). The hook deck carries `HookType` with `HookText` (`scripts/beatSliceKit.js` appends the type into the source the desk sees).

The auditor treats a rise as harm. `scripts/engine-auditor/detectMathImbalances.js:57` flags HousingPressure up by 0.05 or more. `:72` ranks it `lower-is-better`, beside a crime rise. When two decay signals fire, the description is "{hood}: decay [HousingPressure +…] despite N active mitigator(s)" (`:275–277`). A growing block that just got tighter can arrive at the newsroom labeled decay. The trajectory engine's own header says the rise is the strain of growth.

**Two lanes, one destination score.** `processRelocations_` (`migrationTrackingEngine.js:624`) moves a whole household or skips it. A unit is on the pressure lane when any member's intent is planning-to-leave. Otherwise it is on the misfit lane when unit income is at least 1.5 times the hood median and the head's openness dial has not shut the door (`:744–758`). Owners never take the pressure lane. An owned household may take the misfit lane. Unknown housing type and an active faith-organization leader stay put. A split household stays. A citizen minted this cycle stays. Income must be above zero (`:719–742`).

The comment above the function still says the pressure lane "sorts DOWN toward affordable neighborhoods" (`:545–546`). The scorer does not. Both lanes call `scoreHoodFit_` (`:595–610`): burden peaks at 30 percent of monthly income, a destination over 40 percent is refused, growth adds 1.5, decay subtracts 2, pressure is a penalty of pressure/4, and income close to the hood median adds up to 3. The destination must beat the current hood by 1.5 (`:792`). A household that qualified as planning can still land in a richer hood. The sentence will not say so.

Intent is recomputed every cycle (`updateMigrationIntent_`, `:387–430`). Risk at least 8, or rent burden at least 0.50, is planning. Risk at least 5, or burden at least 0.40, is considering. Else staying. Planning is tested before misfit (`:758`), so a high earner with risk at least 8 is labeled cost, and the moving-up phrase is skipped (`:811–824`). Risk at least 9 sets reason `displaced` and the phrase "household income fit favored {dest} over {from}."

Risk itself (`assessDisplacementRisk_`, `:183–302`) is floor(hood pressure / 2), plus, for an unbuffered renter only, 4 if burden is over 50 percent and 1 more if it is over 30 percent, plus 2 with no college, plus 1 if age is over 65, capped at 10. Savings of at least 12 months of the monthly payment skip the burden term (`:256`). `RISK_WEIGHTS.RENTER`, `INCOME_BELOW_MEDIAN`, and `RENT_INCREASE_SEVERE` are declared at `:104–111` and are not applied. Turning them on would change who plans to leave. That is not proposed here.

West Oakland at 8.5 is a floor of 4. No college makes 6. A senior makes 7. That is under the planning gate of 8 once the rent term is gone. At pressure 10 the floor is 5, and no-college plus senior reaches 8 with no rent term at all. Downtown, Fruitvale, Jack London, and Uptown are at 10.

**What a move writes.** Every member gets the same sentence on the LifeHistory cell and on LifeHistory_Log (`:843–853`): "moved from {from} to {dest} — {phrase}", tagged `Relocation-Drive-Up-M`, `Relocation-Composure-Down-M`, or `Relocation-Composure-Up-M`. The hook is `CITIZEN_RELOCATED` with that sentence (`:862–879`). The household row is a direct sheet write (`updateHouseholdLedgerMove_`, `:917`).

An owner move also writes a cell-only `[Home]` line, and only for adults (`generationalWealthEngine.js:2517–2528`). Trade-up: "sold the place in {from} and bought in {dest}." Rent-up: "sold the place in {from} — ${proceeds} in the bank, renting in {dest} until buying there is in reach." The sale is quiet, so it does not also fire a `HOME_SALE` hook. The phrase that rides on the relocation sentence is shorter: "sold up and bought in {dest}" or "sold the house in {from} to rent up" (`:2533`). That shorter phrase is what the log and the hook carry. The longer `[Home]` line is not queued to LifeHistory_Log. `generationalWealthEngine.js` queues a life-log row for a business gain (`:1203`). It does not queue one for a home.

Purchase writes the cell ("bought the place…") and a `HOME_PURCHASE` hook (`:2195–2218`). The forced sale writes the cell and a `HOME_SALE` hook (`:2290–2322`). The ten-week settled-in verdict writes the cell only (`migrationTrackingEngine.js:527–530`): cost or displaced is judged on destination pressure under 7; opportunity is judged on trajectory not being decay; a missing fact writes nothing.

**The life-log window (cycles 118–119, 6,889 rows) has the relocation sentence and not the home sentence.** Fourteen relocation rows, zero `Relief`, zero `[Home]`:

- Mark Aitken, Jack London to Piedmont Ave, moving up, sold up and bought.
- Marcus Hollowell, Chinatown to Piedmont Ave, moving up, sold the house to rent up.
- Cilla Hall, Jack London to Grand Lake, "moving for a better fit between household income and housing costs." Grand Lake's median income ($106,905) is under Jack London's ($121,346).
- Jem Steele, Rockridge to KONO, the same cost phrase. KONO ($82,989) is under Rockridge ($162,254).
- The Lannings (two), Laurel to Piedmont Ave, moving up.
- Ian Devine, Downtown to Piedmont Ave, moving up.
- Teodoro Villalpando, Fruitvale to West Oakland, moving up into West Oakland.
- Tomás Villaseñor, East Oakland to Rockridge, moving up.
- Robert Mooney, Uptown to KONO, "leaving Uptown for a better fit."
- Naoko Morales and Habiba Morales, Temescal to Piedmont Ave, moving up, sold the house in Temescal to rent up. This is the closest live line to a sale-and-rent ascent. It is third person. The bank-and-rent `[Home]` half is not in the log.
- Janelle Rossi, East Oakland to Jack London, moving up.
- Lourdes Quiroga, Fruitvale to Downtown, moving up.

Tag counts in that window: `Relocation-Drive-Up-M` 11, `Relocation-Composure-Down-M` 2, `Relocation-Composure-Up-M` 1, `Friction` 58, `Strain` 50. No West Oakland to Baylight move is in the window. Baylight is the cooling hood above.

The same window also wrote neighborhood texture with no check that the person is the one who is leaving or the one who is moving up. At pressure at or above `dialHoodPressureBar`, every citizen in the hood can draw "compared rent notes with a neighbor over the fence" or "ran the numbers on staying put another year" (`generateCitizensEvents.js:2309–2318`). The log has 36 "ran the numbers on staying put another year" and rent-note lines in West Oakland (9), Jack London (8), Fruitvale (6), Downtown (5), Uptown (5), and Rockridge (5). Mark Aitken's cycle 118 row includes "compared rent notes with a neighbor over the fence in Jack London" in the same cycle the relocation row says he moved up out of Jack London.

A rent-burden pressure tag, when it fires, writes the cell and the log (`utilities/citizenDialMap.js:576–599`, called from `migrationTrackingEngine.js:267–271` for an unbuffered renter over the dial). It does not fire once savings cover 12 months.

**Who Lived It drops the move.** `scripts/buildWorldSummary.js:301–302` keeps Promotion, Wedding, Birth, Death, Retirement, Graduation, Health, Recovering, Stabilized, Relationship, Household. Relocation, Home, and Relief are not in that list, so `emitWhoLivedIt` (`:321–327`) never names the person who moved, bought, sold, or received the grant. What Moved prints the ripple's CauseDetail as stored (`:272–288`), and the pressure hook's detail is the "stretching to stay" sentence.

**How a West Oakland family gets the fund.** The only tracker phase that pays a named household grant is `disbursement-active` (`FUND_DISBURSE_PHASES`, `applyInitiativeImplementationEffects.js:272`). The row must be Standing or Delivering, passed and signed (or override-passed), with BudgetRemaining above zero (`:806–817`). The tranche is the smaller of remaining and `civicDisburseTranche` times tend (`buildDisbursementSlice_`, `:1255–1280`). The dials (`phase01-config/engine94SheetContract.js:224–227`): $400,000 a cycle at full tend, a grant cap of 12 months of that household's own payment, one month of headroom above the buffer, and 26 cycles before any fund may pay the same household again. The comment on the tranche dial says BudgetRemaining falls by the tranche whether or not a tracked row qualifies.

`applyFundDisbursement_` runs inside household formation, before stress (`householdFormationEngine.js:230–234`). Eligibility (`planFundDisbursement_`, `:1430–1454`): active household in the program's folded hoods, monthly payment and household income both above zero, burden (payment times 12, divided by HouseholdIncome) at least 0.40, and savings under 12 months of that payment. Savings are the greater of HouseholdSavings and the members' NetWorth sum (`:1443–1446`). Worst burden first. The grant fills to the 12-month line plus the headroom month, inside the 12-month cap (`:1458–1461`). Durable money is the head's NetWorth (`:1554–1560`). HouseholdSavings and the three receipt columns are written on the household sheet in the same fire (`:1595–1602`) so stress and migration see the buffer. The life row is log only, head only, tag `Relief`: "received a ${amount} grant from {name} ({id})" (`:1565–1568`). No cell line. No story hook. No ripple. If the head is blank, the log row is skipped and the money still moves. The whole tranche is debited even when named grants are a fraction or zero (`:1573–1577`). Wiring card: `output/agent_engine-wiring_fund-grant.md`. The receipt-column insert (`ensureFundGrantColumns_`, `:1387–1398`) runs only when those columns are missing. They are present on the cycle 119 household dump.

A same-cycle grant that clears the 12-month line removes the rent-burden term from risk and stops the rent pressure tag. It does not lower the hood's HousingPressure. It does not clear a planning flag that the pressure floor, no college, and age already add up to.

**What the fund does not do to the block.** A housing-domain program's hood effects are sentiment 0.08 and community engagement 0.06 (`DOMAIN_EFFECTS`, `applyInitiativeImplementationEffects.js:397–398`). No pressure channel. Economic-domain effects are retail, sentiment, and nightlife (`:394–396`). The only subtractor of the pressure column is a passed housing motion (`motionHousingEase_`). INIT-001 is economic.

**Cycle 119, the West Oakland money.** From `output/beats/Initiative_Tracker.jsonl`:

- INIT-001 West Oakland Stabilization Fund. Economic. Passed, signed, Stage Standing, phase `disbursement-active`, hoods West Oakland. BudgetTotal $28,000,000, BudgetRemaining $19,400,000, LastDisburseCycle 119. It is the one West Oakland row on the grant path. The milestone on the row still carries an older charter line (long-tenure residents priced out) and a later correction that the fund serves West Oakland businesses and residents. The writer has no tenure test and pays households only. The C118 milestone line says no new disbursement was claimed. The engine receipt is LastDisburseCycle 119 and remaining $19,400,000. Spent off the $28,000,000 is $8,600,000. The milestone's earlier ~$4,200,000 of checks plus eleven full $400,000 tranches (C109 through C119) is that same $8,600,000. That is arithmetic on the row, not an engine log.
- INIT-010 West Oakland Tenant Defense Fund. Economic, Standing, signed, West Oakland, phase `operational`, remaining about $3,957,692 of $4,200,000, LastDisburseCycle 119. Operational is a running-program spend, not `disbursement-active`. It does not enter `planFundDisbursement_`.
- INIT-007 Oakland Youth Apprenticeship Pipeline includes West Oakland and is stalled, with no disburse.

West Oakland households: 97 active of 968 citywide. 82 rented, 15 owned. Among active rows with a payment and an income: 63 under 30 percent, 15 from 30 to 40, 17 from 40 to 50, 2 at 50 percent or more. The 19 at 40 percent or more are 17 rented and 2 owned, and every one of them already holds more than 12 months of the payment. Flagged for a grant on the fund's own test: 0. The owned row at 0.84 burden is HH-0084-295, with about $974,000 saved (about 288 months). HouseholdIncome on that row is the fund's denominator. Migration's burden uses the live member-income sum instead (`migrationTrackingEngine.js:211–214`). Those two tests can disagree. They do not create a West Oakland flag this cycle, because the savings cell already clears 12 months.

Named grants on the household tab, citywide, are four, all INIT-001, all West Oakland, all rented: HH-0102-F027 $34,595 at C109, HH-0109-F017 $46,593 at C109, HH-0110-F019 $33,294 at C110, HH-0113-F023 $7,128 at C113. None at C119. Cooldown 26 means the C109 pair is not payable again before C135, the C110 household before C136, and the C113 household before C139 (`planFundDisbursement_`, `:1450–1452`: skip while `cycle - last < cooldown`).

**Event record, as the code writes it.**

| Event | LifeHistory cell | LifeHistory_Log | Hook |
|---|---|---|---|
| Relocation sentence | every member | every member | CITIZEN_RELOCATED |
| Owner sale, then buy or rent | adults, `[Home]` line | no; a short phrase rides on the relocation sentence | no separate HOME_SALE |
| Home purchase | adults | no | HOME_PURCHASE (4 on the C118–C119 deck) |
| Forced sale | members | no | HOME_SALE |
| Property-tax `[Home]` line | cell | no | TAX_DAY is the city or the hood |
| Settled-in, 10 cycles later | cell | no | no |
| Fund grant | no | head only, tag Relief | no |
| Rent pressure tag | cell and log, when it fires | yes | no |
| "Ran the numbers / staying put" | cell and log | yes, and it does not check the move lane | no |
| Intent becomes planning | no | no | MASS_EXODUS at 5 or more in one hood; FORCED_MIGRATION at risk 9 |

Coupling-map gaps the wiring cards confirmed, so they are not orphans: `S.relocationPressureDeltas` is read at `neighborhoodTrajectoryEngine.js:173–174` (the map had said orphaned write). `S.relocationNetFlow` is written at `migrationTrackingEngine.js:905–908` (the map had said phantom read; `finalizeCycleState.js` reads it). The relocation card did not open the owner-move body; that body is the generational-wealth lines cited above.

## Not applicable / hazard

- Do not turn on the three unused risk weights. They are declared and unread. Applying them changes who is planning to leave.
- Do not re-propose the flat hood-wide rent discount (engine.251, reversed).
- Do not treat INIT-010's LastDisburseCycle 119 as a household grant. That phase does not enter the grant writer.
- Do not treat the C118–C119 cost moves as proof that the pressure lane sends people up. Hall and Steele landed in lower-income hoods. The scorer can still pick a richer hood, and the sentence would still say cost.
- Do not invent a West Oakland to Baylight sale. None is in this window. Baylight's pressure is 0 because the block is cooling.
- Do not register this file or open a rollout row from this lane. A Claude seat does that if the finding is accepted.
- Engine files were not edited. The two script changes that would alter what the paper prints (Who Lived It tags, the auditor's decay label) wait on the answers below even though those scripts are in guest scope.

## Questions for the builder

1. When a household is both planning to leave (risk at least 8) and earning enough that the shared scorer picks a richer hood, which story is the true one? Today planning wins. The record says cost, or displaced if risk is at least 9, and the moving-up phrase is skipped. The comment still says that lane sorts down. The scorer does not.
2. After a grant clears the 12-month cushion, should that also clear a planning flag that came only from the block's pressure score? At West Oakland's 8.5, pressure plus no college plus age stays under 8 once the rent term is gone. At pressure 10, no college plus age still reaches planning with no rent term.
3. Is the 40 percent burden and the 12-month savings gate the households meant by help to stay in West Oakland? This cycle, 0 of 97 active West Oakland households qualify. Nineteen pay 40 percent or more, and all nineteen already hold a year of the payment. The code has no tenure test. The fund's own milestone still mentions long-tenure residents, and a later line says businesses and residents. The writer pays households only.
4. Should every dollar of the tranche name a household? The whole tranche leaves when named grants are zero. INIT-001 is at $19,400,000 of $28,000,000 with LastDisburseCycle 119 and no household stamped this cycle. The four named grants on record are the C109, C110, and C113 amounts above.
5. One sentence or two, and whose voice? The engine writes third person. The closest live line is the Morales relocation row. The longer sale-and-rent line stays on the cell. Confirm the sentence, and whether every adult gets it on both the cell and the log.
6. Should the paper be handed "people are moving up into a hot block" as its own fact, separate from "a household was pushed by the rent"? Should a pressure rise stop being labeled decay while the trajectory is growth, and should `HOUSING_PRESSURE_HIGH` stop saying "households stretching to stay" when the cause of the number is growth?
7. Should the Stabilization Fund also ease West Oakland's pressure number, or only the household's account? A passed housing motion is the only thing that cuts the column today. The fund is tagged economic, and that domain does not touch the column.
8. When the cell and the log diverge, which record is the one the paper and the citizen page trust? Who Lived It currently trusts a tag list that omits Relocation, Home, and Relief.

## Verdict

**Verdict:** watch — the trace is done. A growth-driven pressure rise is being told as households stretching to stay, and as decay, in the same week the move log says people are moving up, including into West Oakland. The home-sale line, the purchase, the forced sale, the ten-week verdict, and the grant each miss one of the two life records. The West Oakland fund is disbursing, and this cycle it named nobody, because every strained household on the tab already holds a year of the payment. Which sentence to write, which households the fund is for, and whether the fund also eases the block's number are the builder's calls. Trigger: his answers to the eight questions. No engine edit from this lane until then.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-08 (grok) — Created. Code read and cycle 119 beats counted. Three wiring cards on disk under `output/agent_engine-wiring_housing-pressure.md`, `output/agent_engine-wiring_relocation.md`, and `output/agent_engine-wiring_fund-grant.md` (not part of this commit).

## Note — 2026-12-08 (grok) — builder rulings

The eight questions above are answered. The verdict in the body stays watch. The trigger is no longer those questions. What remains is engine work, and it is a Claude seat's. This lane did not edit `phase*/`, `utilities/`, or `lib/`. No rollout row. This file stays unregistered.

**Rulings**

1. When a household is both planning to leave and earning enough to move up, the true story is earning to move up. Do not stamp cost or displaced in that case.
2. A grant that clears the 12-month cushion also clears a planning flag that came only from the hood's pressure score.
3. If a citizen is set to be priced out, the fund delivers money so they can stay. Most of the money goes to off-ledger citizens. An on-ledger citizen is helped when they meet that priced-out dynamic, not on the looser burden-and-savings gate.
4. Every dollar does not have to name a household. The ledger always provides the off-ledger figure so the money moving is traceable.
5. Usable sentences, for a cron wake, saved to that citizen's memory container: where they were, where they are going, and why.
6. The beat tells displacement apart from moving to a better area. It covers what happened. It does not look for a sad displacement story, and it does not assume real-world Oakland.
7. The pressure number stays built off the hood. An initiative that is actually in motion provides relief on that number. No coefficient was set. Do not invent one. Do not re-propose the flat hood-wide rent discount.
8. Logs are the record that gets realigned. When a later update changes something a citizen already recalls — usually marriage or kid counts — that is a census call and a row realignment, not a rewrite of the memory. Age comes from the log and the sheet. The cover is that Civis is always recalibrating toward the accurate figure.

**Landed in guest scope**

- `scripts/engine-auditor/detectMathImbalances.js` — a HousingPressure rise while `NeighborhoodTrajectory` or `Trajectory` is `growth` is not a decay signal. A row with no trajectory still counts the rise. Tests 1–8 were left able to pass; Test 9 locks the growth skip.
- `scripts/buildEconomySlice.js` — a growth hood's pressure bit says the number rises because the block is growing. Decay hoods do not. Hook text is not rewritten.
- `scripts/buildCivicDomainSlice.js` — Carmen's money facts gain one line when a `disbursement-active` row disbursed this cycle, last cycle's remaining is on disk, and `Household_Ledger.jsonl` was actually loaded: dollars that left, dollars that reached tracked households, dollars that moved off the tracked ledger. An operational upkeep receipt is not this line. A missing household file prints nothing. Named grants larger than the drop are not printed as a negative. The sheet column itself is still Claude's (ruling 4).
- `scripts/moveWakeFact.js`, wired from `scripts/citizen-wake.js` — the last `moved from A to B — why` line already in the week becomes "You were in A. You are in B. Why." The engine's why is kept, including a cost phrase. It is put at the front of the life block the wake reads. After the reflection page succeeds, it is saved once (`daypart` `record`, key `move`, type `move-fact`) only when `pageHasDoc_` is false. A failed page read does not write. A later log correction does not overwrite that page doc. The wake script was not run.

**Engine work, Claude only**

- Lane and sentence (`phase05-citizens/migrationTrackingEngine.js:758`, reason at `:811–824`). If the household is also earning enough to move up, use the opportunity phrase and the drive-up tag. Do not stamp `cost` or `displaced`. The comment at `:545–546` still says the pressure lane sorts down. The scorer does not.
- After a grant clears the 12-month buffer (`phase05-citizens/householdFormationEngine.js:1448`, `clearsBuffer` on the log at `:1566–1567`), clear planning that is only the pressure floor plus education and age. Do not clear a flag that is still an unbuffered burden at or above 0.50. At pressure 10, no college plus senior still reaches 8 with the rent term gone. At West Oakland's 8.5 that sum stays under 8.
- On-ledger eligibility is the priced-out dynamic, the planning path, not `burden >= 0.40` and savings under 12 months (`:1448`). Most of the tranche stays off-ledger.
- Write the off-ledger figure on the ledger when the tranche is debited (`applyFundDisbursementBody_`, `:1573–1581`): what left, minus the named grants that cycle. Do not require every dollar to name a household. `FUND_DISBURSE_PHASES` is only `disbursement-active` (`phase02-world-state/applyInitiativeImplementationEffects.js:272`). Standing-program upkeep also stamps `LastDisburseCycle`. That stamp is not a household grant.
- Cell and log, both, for the home sale, the purchase (`generationalWealthEngine.js` around `:2195`), the forced sale (around `:2290`), the ten-week settled-in line (`migrationTrackingEngine.js` around `:527`), and the grant (`householdFormationEngine.js:1565–1568`, log only, head only, today). The sentence says where they were, where they are going, and why. The engine voice stays the engine's. The wake sentence above is the citizen-facing line, built from whatever the log already says.
- `HOUSING_PRESSURE_HIGH` (`neighborhoodTrajectoryEngine.js:454–463`) should not say "households stretching to stay" when the cause is growth. `crisisArcName_` (`phase03-population/generateCrisisBuckets.js:144`, noun at `:106`) should not name a growing hood's pressure "Housing Squeeze."
- An initiative that is in motion and actually spending eases `HousingPressure` through the one writer. The only subtractor today is `motionHousingEase_` (`neighborhoodTrajectoryEngine.js:86–88`, applied `:257–266`), and it reads a passed housing motion's points. Housing `DOMAIN_EFFECTS` are sentiment 0.08 and community engagement 0.06 (`applyInitiativeImplementationEffects.js:397–398`). Economic effects (`:394–396`) do not touch the column. Do not pick a point value. Do not turn on the unused `RISK_WEIGHTS`. Do not retarget the economic fund onto the pressure column in the auditor until the engine actually eases the number.
- Census realignment of a memory the citizen already holds (marriage, kid counts) is a log and sheet correction, with age taken from the log and the sheet. This lane's page save does not do that, and it does not rewrite a move fact already stored.

Wiring cards, still uncommitted, on this machine: `output/agent_engine-wiring_housing-pressure.md`, `output/agent_engine-wiring_relocation.md`, `output/agent_engine-wiring_fund-grant.md`.

## Note — 2026-12-08 (engine-sheet) — accepted, claim-checked, filed

Filed from `docs/for-claude-review/` on the builder's word ("archive the plans you folded in"). Every claim in Extraction was checked against the code and the cycle 119 dumps (`output/production_log_run_cycle_c119_gaps.md` G-EC51 carries the corrections: a grant can reach 13 months of rent; a blank head gets no durable grant; 97 of 710 active households, not 968; the by-hood counts are the rent-note lines; destinations are limited by wealth band; planning moves on a 0.35 roll; the fund and migration read savings differently; owners are fund-eligible). The lane's code commit `d27ce7c38` was reverted (`54eb10566`); the auditor rule returned (`9bb56eddc`); the economy phrase went into `p131-cut6`; the wake move fact and the fund line were not rebuilt.

**Verdict:** adopt.

**Ignited plans:** engine.381 (a move's logged line is the memory — rulings 1, 5, 6), engine.382 (the fund — rulings 2–4), engine.383 (pressure reads as growth — ruling 7), engine.384 (housing events on both records). Plans are written at pickup.

## Note — 2026-12-14 (engine-sheet) — superseded in part

His later rulings on this ground: 12-12, the hood's HousingPressure is housing demand (how wanted the hood is), never displacement; rents do not rise; 12-14, no hardship, no one is broke. Put to him row by row 2026-12-14, his answers verbatim as the option labels: engine.382 (the fund for the priced-out, rulings 2–4 here) "Drop it" → wontfix; engine.383 (pressure eased by an initiative, ruling 7 here) "Drop it" → wontfix; engine.384 "Neutral events only" — a home sale, a purchase and the settled-in line on both records; the forced sale and the fund grant out.
- Later the same night, his answers (option labels verbatim): the forced home sale — "Keep the sale, drop the hardship words" (the hook, three line-library lines off on live, two coded fallbacks; set approved as drafted); the ten-week settled-in verdict — "By the hood's direction" for every move (it judged cost / displaced moves on HousingPressure); the move reasons 'cost' / 'displaced' — "Open a job" (engine.411). engine.384 carries the words and the verdict with its log mirrors.

