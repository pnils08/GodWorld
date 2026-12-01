# civic.51 M19 — the fourteen old rows ride out to a close (Opus plan, read-only)

Written 2026-12-01 for engine-sheet. Claims are from code (`file:line`) or data (`output/beats/*` = the C118 dump; live sheet read 2026-12-01 = identical to the dump on every column listed below). Lines marked NOT VERIFIED were not checked. Nothing here was built or run.

---

## Part A — facts

### A1. The fourteen rows (live = C118 dump; no INIT-004)

| id | name (short) | Type | Status | Mayoral | Phase | Stage | VoteCycle | Outcome | NextAction | Domain | Hoods | Proposer | BudgetTotal / Remaining | voted per `initiativeVoted_` (`civicInitiativeEngine.js:98`) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| INIT-001 | West Oakland Stabilization Fund | vote | passed | signed | disbursement-active | Standing | 78 | PASSED | 119 | economic | West Oakland | MAYOR-01 | 28M / 19.8M | yes |
| INIT-002 | Alternative Response (OARI) | vote | passed | signed | dispatch-live | Standing | 82 | PASSED | 119 | safety | West Oakland, Fruitvale, East Oakland | MAYOR-01 | 12.5M / 10.34M | yes |
| INIT-003 | Fruitvale Transit Hub II — Visioning | visioning | passed | none | **stalled** | — | 86 | COMPLETED | 119 | transit | Fruitvale | MAYOR-01 | 230M / 230M | **no** |
| INIT-005 | Temescal Community Health Center | vote | passed | signed | operational | Delivering (first 114) | 80 | PASSED | 119 | health | Temescal | MAYOR-01 | 45M / 14.88M | yes |
| INIT-006 | Baylight District — Final Council Vote | vote | passed | signed | construction-active | — | 83 | PASSED | 119 | sports | Jack London, Downtown | MAYOR-01 | 2.1B / 2.1B | yes |
| INIT-007 | Youth Apprenticeship Pipeline | program | passed | none | **stalled** | — | — | — | 119 | workforce | West Oakland, East Oakland, Fruitvale | MAYOR-01 | 12.5M / 12.5M | **no** |
| INIT-008 | Downtown Economic Revitalization | vote | proposed | none | **stalled** | Proposed | — | — | 119 | economic | Downtown | COUNCIL-D2 | 15M / 15M | no |
| INIT-009 | Commercial Stabilization, Grand Lake | vote | passed | signed (C118) | vote-scheduled | Funded (118) | 118 | PASSED | 119 | economic | Grand Lake | COUNCIL-D2 | 2.5M / 2.5M | yes |
| INIT-010 | West Oakland Tenant Defense Fund | vote | passed | signed | operational | Standing | 112 | PASSED | 119 | economic | West Oakland | COUNCIL-D1 | 4.2M / 4.04M | yes |
| INIT-011 | Ivy Hill Revitalization | vote | proposed | none | legislation-filed | Proposed | — | — | 119 | economic | Ivy Hill | COUNCIL-D4 | 2.5M / 2.5M | no |
| INIT-012 | Dimond Revitalization | vote | proposed | none | announced | Proposed | — | — | 117 | economic | Dimond | COUNCIL-D4 | 2.5M / 2.5M | no |
| INIT-013 | Ivy Hill Community Revitalization | vote | proposed | none | **stalled** | Proposed | — | — | 119 | safety | Ivy Hill | COUNCIL-D4 | 2M / 2M | no |
| INIT-014 | Ivy Hill Community Support | vote | proposed | none | vote-scheduled | Proposed | — | — | 117 | safety | Ivy Hill | COUNCIL-D4 | 2.5M / 2.5M | no |
| INIT-015 | Laurel Patch and Clean-Up | vote | proposed | none | announced | Proposed | — | — | 118 | environment | Laurel | COUNCIL-D9 | 6M / 6M | no |

- By the code, six rows are voted (001, 002, 005, 006, 009, 010). 003 and 007 read `passed` but have no signature (`MayoralAction none`), so `initiativeVoted_` returns false for them and the engine treats them as unvoted everywhere (stage, spend, treasury, renewal). The plan's "seven never-voted" count is the six `proposed` rows plus 007.
- BizID links: 001→BIZ-00094, 002→BIZ-00095, 003→BIZ-00096, 005→BIZ-00097, 007→BIZ-00098. Each is a staffed Business_Ledger row (19 / 47 / 18 / 14 / 11 employees, `output/beats/Business_Ledger.jsonl`). OpenTrackedSlots is "0" or blank on every row, so the career hire path has nothing to draw.

### A2. Phase 5 — `runCivicInitiativeEngine_` today, row by row

Loop order: unreadable guard (`:447-472`), motion branch `continue` (`:479-491`), **stage step on any non-blank Stage** (`:505`), then the skip gate on Status ∈ {resolved, failed, inactive, override-passed, override-failed} (`:512-515`), the signed skip with the clock hold (`:524-533`), the delayed retry, the visioning reschedule, the overdue vote, the clock hold (`:640`), the dice vote (`:646-780`), proximity auto-advance (`:783-795`), then the override loop (`:802`) and the renewal loop (`:899-998`). The tab write is direct (`:1002`).

| row | branch each fire | what moves it next | ever reaches a closed Status? |
|---|---|---|---|
| 001, 002, 010 (Standing) | stage step: revival / build open / delivery hold / **untended stall clock** (`applyCivicStallEntry_` `:4801`, limit `civicStageUntendedStallCycles` 12 from max(LastStageChange, LastWork)); then the signed skip | stall at elapsed > 12: 010 at C128 (ref 115), 001 at C129 (ref 116), 002 at C131 (ref 118), unless a Sunday `work` move restamps LastWorkCycle | no. A spent budget sets phase `complete` (see A3); Status stays `passed` |
| 005 (Delivering) | the same plus the delivery hold (`:4750`) | untended stall at C131 (ref 118); a stall drops it to Standing (`:4828-4833`) | no |
| 006 (legacy, Stage blank) | signed skip + ENGINE-CLOCK hold (`:528`, `engineClockHold_` `:3548`, grace 3) | bench: held to 121/122/123 (n=1..3 from C120). At C124 the grace is spent (`'expire'`, `:3573`) and NextActionCycle 123 is behind the fire. On live the Sunday chain re-arms it weekly | no. T7 (`applyInitiativeImplementationEffects.js:623-641`) turns the phase `operational` the first fire a franchise plays in Baylight (`S.sportsZones`); Status stays `passed` |
| 009 (Funded C118) | stage step: Funded → Standing needs a work move after C118 (`civicStageStep_` `:4337-4351`). The **Funded stall clock** has a limit of 5 (`civicStageStallCycles`, `civicStallClock_` `:4241-4245`) | stalls at C124 if no work move lands | no |
| 003, 007 (passed, unsigned, legacy) | in scope; the clock hold (`:640`). 007's grace has been spent since C109 (bench log: "grace exhausted (3/3) — released to silence" every fire). 003 is held 121→123 on the bench | nothing in the engine. Their phase `stalled` came from the Sunday chain | no |
| 008, 011–015 (proposed, Stage Proposed) | stage step is a no-op (not voted). No VoteCycle, so no vote. The Proposed stage has no clock (`:4230`) | a vote only after a seat's `call-vote` move or a petition count stamps a VoteCycle; the vote is then dice | no (a dice `failed` would close one) |

- **Nothing in Phase 5 ever sets `resolved` on an old row.** `resolved` is set only by the motion step (`:168`, `:188`).
- What a `resolved` old row would get here: the stage step is a no-op, because every stage operation tests `initiativeVoted_` (`:4329`, `:4370`, `:4756`, `:4807`, `:4857`) and `resolved` is not voted. The skip at `:512` then `continue`s. If a Sunday `renew` move staged a RenewalVoteCycle, the renewal loop (`:901-924`) would write `RENEWAL VOID … not a voted program` (`renewalEligibility_` `:3786`), which is harmless but is a write. **Status `resolved` is inert in Phase 5 today.**

### A3. Phase 2 — `applyInitiativeImplementationEffects_` today

- **The row loop (`:428-853`) has no Status gate for old rows.** It skips only on `!phase || !name` (`:536`). The intensity comes from the phase word alone (`initiativePhaseIntensity_` `:169`: exact key, else the first key the phase contains, else 0).
- What each row puts on the per-hood bus every fire (bench log `log-m13-control-1.txt`; sizes are `DOMAIN_EFFECTS` `:380-409` × intensity `:145-166`):

| row | phase → intensity | hood bus each fire (sentiment shown) | other channels |
|---|---|---|---|
| 001 | disbursement-active 1.0 | West Oakland +0.05 (retail +0.08, nightlife +0.03) | fund tranche: `civicDisburseTranche` 400,000 × tend → household grants (`householdFormationEngine.js:1360-1600`); BudgetRemaining −400k a fire (bench 19.8M→18.2M over C119–C122) |
| 002 | dispatch-live 1.0 | West Oakland, Fruitvale, East Oakland +0.05 each | Job 5 run spend 12.5M/52 = 240,384.62 a fire (bench ✓); **OARI van diversion** reads this row's phase directly (`careJusticeService.js:78-120`: intensity > 0 → hoods deployed; the row missing → throw) |
| 003 | stalled −0.5 | Fruitvale −0.02 (retail −0.03, traffic −0.05) | transit slice: a stalled phase is neither building nor open (`updateTransitMetrics.js:1123-1124`), so no station effect |
| 005 | operational 0.9 | Temescal +0.054 (engagement +0.036, public +0.018) | **health relief** 0.9 → Temescal (`:699-701`, `:865-899`; read in Phase 3 `updateNeighborhoodDemographics.js:240`); Job 5 spend 346,153.85 a fire (health builds for 8 → operating floor 40% of 45M = 18M / 52) |
| 006 | construction-active 0.8 | **Jack London and Downtown** +0.032 each (retail +0.064, nightlife +0.048, traffic +0.04). Nothing lands on Baylight District itself | transit: stadium build → station ×1.05 and freeway +6 on the hoods it names (`updateTransitMetrics.js:63-64, 1126-1131`); **no money moves** (A6) |
| 007 | stalled −0.5 | West Oakland, East Oakland, Fruitvale −0.02 each | — |
| 008 | stalled −0.5 | Downtown −0.025 (retail −0.04) | — |
| 009 | vote-scheduled 0 | nothing (`:693`) | treasury: charged its BudgetTotal at the first fire it reads passed+signed (`:510-533`; bench C119 `APPROPRIATION −2,500,000 INIT-009`. **Not yet on live**: the live City_Treasury has no INIT-009 row) |
| 010 | operational 0.9 | West Oakland +0.045 | Job 5 spend 80,769.23 a fire (bench ✓) |
| 011 | legislation-filed 0.05 | Ivy Hill +0.0025 | — |
| 012, 014, 015 | announced / vote-scheduled 0 | nothing | — |
| 013 | stalled −0.5 | Ivy Hill −0.025 | — |

- Net bus per hood (sentiment): West Oakland +0.125, Temescal +0.054, East Oakland +0.03, Jack London +0.032, Fruitvale +0.01, Downtown +0.007, **Ivy Hill −0.0225**.
  - A negative hood is "an initiative is failing here" for every business in it, −0.5 pp Growth_Rate each fire (`applyBusinessDynamics.js:437-439, 738`). Today that is Ivy Hill's five businesses, every fire.
  - It is also a `lean −1` civic-role signal (`runCivicRoleEngine.js:224-226`).
- The bus is folded into each hood at full strength before clamps (`applyCityDynamics.js:1482-1530`), then into Neighborhood_Map and the education drift.
- **The natural ends that exist today:**
  - The fund (001): BudgetRemaining hits 0 → phase `complete` (`householdFormationEngine.js:1583-1586`). That is about 50 fires at 400k, and the tranche is scaled down by upkeep decay first.
  - A running program (002, 005, 010): Job 5 runs it dry → `complete` (`:736-744`). That is 39–46 fires at today's rates.
  - **`complete` is not an end for the readers:**
    - intensity 0.5 forever (`:161`);
    - health relief continues (`:368`);
    - transit treats it as open (`updateTransitMetrics.js:1124`);
    - approval pays the owner `completed` (+3) once, then 0 (`updateCivicApprovalRatings.js:1371`);
    - renewal can reopen it (`:1001`, `:576-581`);
    - Status stays `passed`.
  - Before any of these ends arrives, the untended clocks stall every Standing row (C128–C131, A2) unless the Sunday chain keeps stamping work.
- Upkeep: `civicTendGraceCycles` 6, decay 0.15 a Cycle, floor 0.3 (live World_Config). 001 is untended from C116, so from C123 its intensity and tranche run at 0.85 → 0.7 → 0.55 → 0.4 → 0.3.

### A4. Approval — exactly why "chose fail (−2)" and "sitting (0, capped)"

- The tracker is read at `updateCivicApprovalRatings.js:608-652`. A motion row `continue`s (`:616-624`). **Status is read but never tested**: every old row is scored by `classifyInitiativeMotion_(phase, NextActionCycle, cycle, prevPhase, staged)` (`:649`, body `:1357-1393`).
  1. Phase contains `complete` (not `visioning-complete`) → `completed` (moved) / `complete-held`.
  2. Phase contains stalled / blocked / suspended / defunded → **`failed`**. This test comes before the stage and clock tests (`:1373`).
  3. A moved phase → `advanced`; revival guard `:1364`.
  4. Stage non-blank → `sitting` (`:1386`).
  5. NextActionCycle blank or behind the fire → `silence`, else `sitting`.
- Ladders (`:1406-1410`):
  - `sitting` is an empty ladder, so the reason prints "sitting (0, capped)" (`:918-921`). That line costs nothing.
  - `silence` costs −3/−2/−1 owned and −2/−1 nearby.
  - `advanced` pays +2/+1/+1 owned and +1/+1 nearby.
  - `failed` is **not laddered**: `approvalDeltaForInitiative_` (`:1432-1436`) charges −2 owned / −1 nearby / +1 opposed, **per row, uncapped**.
  - `completed` (+3 owned / +1) is unladdered too.
- Who owns: the Mayor owns every row (`:880, 898`). A council seat owns its own sponsored row or one whose LeadFaction is its faction. Rows reach a seat only if their hoods are in its district (`:878-892`).
- **The four −2 rows** are 003, 007, 008 and 013, the four whose phase word is `stalled`. Status (passed / proposed), the vote and the stage play no part. The Mayor loses −8 a fire on top of the level move.
  - From the bench log, each seat loses: D1 −2 (007), D2 −2 (008), D3 −4 (003 + 007), D4 −2 (013), D5 −2 (007).
  - The other ten rows score `sitting`: Stage non-blank, or NextActionCycle ≥ cycle.
- **What a row must be for the charge to stop:** a phase with no failing word. The cheapest are `complete` (pays the +3 transition once) or an unstaged row with a future NextActionCycle. **No closed Status stops it**, because Status is not read.
- Level term (`:958-981`): target = `approvalLevelBase` 50 + mood × `approvalStateGainCity` 8 (+ district × 5, press × 3 for council); move = `Math.round((target − approval) × approvalLevelInertia 0.2)` (live World_Config).
- Seat lines (`:1456-1469`): under 40 a challenger is named, under 30 the seat goes to that challenger the same fire. I found no line that un-names a challenger when approval recovers: `:1081-1084` keeps or drops a note only on validity (read, not run).

**Where the slide goes if nothing changes** (recurrence A' = A + round(0.2(T−A)) − charges, T from the bench log):

| office | charge / fire today | bench C118→C122 | next fires, unchanged rows | where it stops |
|---|---|---|---|---|
| Mayor (T≈53) | −8 | 66→56→48→41→35, challenger named C122 | C123: 35+4−8 = **31**. C124: two more charges arrive (009 Funded stall → `failed` −2, and 006's ENGINE-CLOCK grace expires → `silence` −3), so 31+4−13 = **22 → seat lost at C124**. Without those two, still 31+4−8 = 27 → lost at C124 | a resting point near T−38 ≈ 15 (round(0.2·gap) = 8), well below 30 |
| D3 Delgado (T≈52) | −4 | 57→53→49→46→43 | about −2 a fire | ~T−18 ≈ 34 (challenger named, seat kept while T holds) |
| D4 Vega (T≈46) | −2 | 53→50→47→45→43 | slowing | ~T−8 ≈ 38 (challenger named) |
| D1 / D2 / D5 | −2 each | 59→52 / 64→54 / 54→48 | slowing | ~T−8 ≈ 46–48 |
| D6–D9 | 0 | level only | — | ~T±2 |

- Live may differ: NOT VERIFIED. The Sunday chain writes ImplementationPhase / NextActionCycle on these rows (`scripts/applyTrackerUpdates.js:149-162`), so a seat's statement can move a phase off `stalled`. The bench has no chain. Live C118 was 77 → 66.
- From C128–C131 the untended stalls (A2) would add 001/002/005/010 as `failed` too, if work stamps stop. That is −2 each to the Mayor, plus −1/−2 to the West Oakland / Fruitvale / East Oakland / Temescal seats.

### A5. Other engine readers (phase*/, utilities/, lib/; `dashboard/` and `scripts/buildCyclePacket.js` have **zero** hits for the three names)

| reader | what it reads | gate today | a `resolved` row |
|---|---|---|---|
| `applyCityDynamics.js:1482-1530` | the hood bus | none (bus only) | inert iff Phase 2 skips it |
| `applyBusinessDynamics.js:628, 737-738` | bus `advanced` / `sentiment < 0` / M18 `business` | none | inert iff Phase 2 skips it |
| `updateNeighborhoodDemographics.js:240, 711` | `S.initiativeHealthRelief`, bus `schoolQuality` | none | inert iff Phase 2 skips it |
| `neighborhoodTrajectoryEngine.js:259` | bus `housing` (motions only) | — | n/a |
| `runCivicRoleEngine.js:224-226` | bus `advanced` / `sentiment` | none | inert iff Phase 2 skips it |
| `updateTransitMetrics.js:1112-1140` | Phase 2 transit slice | phase words | inert iff Phase 2 skips it |
| `householdFormationEngine.js:1489-1590` | `S.initiativeDisbursement` (Phase 2) + tracker cells for the tranche write | Phase 2 gate (Standing/Delivering + voted, `:704-712`) | inert (not voted) |
| `careJusticeService.js:78-120` | the tracker **from the cache, by phase only**: OARI hoods = INIT-002 rows with intensity > 0 | **none on Status**; the row missing → throw | **not inert**: a resolved INIT-002 still deploys vans in three hoods while its phase reads dispatch-live |
| `runCareerEngine.js:1820-2097`, `publishCivicOpenSlots_` `:3916` | OpenTrackedSlots by BizID | slots > 0 | inert (all 0 / blank) |
| `finalizeCycleState.js:125` | carries `S.initiativePhases` (built by approval) | — | no effect |
| `cycleExportAutomation.js:63` | exports the tab | — | shows the row |
| `utilities/godWorldDashboard.js:239-252` | COUNTIF active / pending-vote / PASSED / FAILED | — | a resolved row leaves "active" counts; Outcome PASSED still counted |
| `world-view/build.js:719-733` (Node, the week view) | every row with a Status, except `failed`, is a notice on its AffectedNeighborhoods | drops `failed` only | **shown**, with "resolved · <phase>" |

**Node-side readers (`scripts/`): see §A7.**

### A7. Node readers (`scripts/`)

From a Sonnet sweep. Spot-checked here at the line: `detectStuckInitiatives.js:86-99, 200-214`, `cron-work-wake.js:228-240`, `cron-civic-run.js:626-636`, `applyTrackerUpdates.js:332-352`. The rest are the sweep's claims, cited.

- **No Status is closed at every Node reader. `resolved` is recognised only on motion rows.** Three different "closed" lists exist:
  - (A) `failed|withdrawn|rejected|expired|cancel(l)ed|closed|completed` (`engine-auditor/detectStuckInitiatives.js:97`, `buildCivicOfficeSlice.js:882`, `maraPromises.js:16`, `runCycle.js:79`);
  - (B) `completed|rejected|dead` (`cron-civic-run.js:629`, the Sunday prep);
  - (C) pending = anything not `proposed|passed|failed|archived` (`buildDeskPackets.js:185`).
- **Stuck detector.** A resolved row loses its "passed and settled" exemption, which needs Status `passed` (`detectStuckInitiatives.js:89`). It also fails the final-status test (`:97`, no `resolved`). If its phase is non-blank and no dated step is ahead, it would read as stuck, and severity is computed from VoteCycle: 001 / 002 are 36–40 Cycles since their vote. Fix: add `resolved` to (A).
- **The re-arm loop.** `cron-work-wake.js:234-240` files a `work` move for the project voice's initiative with no Status check (INIT-001/002/003/005/006). The Sunday fold stamps LastWorkCycle (`cron-civic-run.js:3327`, sweep). `applyTrackerUpdates.js:345-352` (G-PREP2) then moves a stale NextActionCycle to cycle+1 on any write, so the next prep reads the row as due.
  - With the engine gates (C1) this moves nothing in the sim.
  - It keeps a voice working a closed row and keeps the row on the paperwork track.
- **The Sunday fold cannot reopen a closed row's Status.** Only proposed → pending-vote is legal (`applyTrackerUpdates.js:332-343`). It can still write ImplementationPhase / MilestoneNotes / NextScheduledAction / NextActionCycle onto it. `resolved` / `closed` / `lapsed` are not canonical phases: HARD at `validateTrackerUpdates.js:97-101` (sweep). So a close must not try to put a new word in the phase.
- **Still fed by a `resolved` row today** (each with no Status filter, per the sweep):
  - weekday seat boards and `boardIds` (`buildCivicOfficeSlice.js:895-925`; a `work` move on it is accepted, `cron-civic-run.js:3140`), with the past-due clock (`:887`);
  - the Sunday prep hot list when NextActionCycle ≤ cycle (`cron-civic-run.js:629-636`);
  - Mara's directive, which shows the row as PAST DUE (`:1429-1431`);
  - the "Known initiatives" list given to the Mayor's open / hearing / gavel (`:1619-1631`);
  - the project-voice Sunday turn (`runProjects` `:2467-2560`), which may write phase / notes / next action when the clock reads past due (`:2499-2501`);
  - weekday worker fills (`workerWake.js:207-210, 382-406`: every column of the row; STAFF-MANAGER and CLERK-01 see all rows);
  - Carmen's civic slice (`buildCivicSlice.js:46-55`), which prints NextScheduledAction;
  - Luis's "stalling" list (`buildCivicDomainSlice.js:381, 987`), permanently;
  - desk packets as a pending vote (`buildDeskPackets.js:185`);
  - the storyline registry (`buildWorldSummary.js:951-963`), and a weekly "vote" seed while NextActionCycle ≥ cycle (`:1384`);
  - the math-imbalance mitigator offset when the phase reads active (`detectMathImbalances.js:151-153`);
  - `checkMitigators` (domain + hood only);
  - `buildInitiativePackets.js` (hard-codes 001/002/003/005/006);
  - Supermemory cards (`buildInitiativeCards.js`, manual);
  - MCP `lookup_initiative` (`godworld-mcp.py:460-540`);
  - world-view (A5).
- **Out of these paths once rows are `resolved` and no longer `proposed`:**
  - the petition sweep and call-vote candidates (`cron-civic-run.js:3439-3441`, `:2986`: `proposed`, blank VoteCycle, non-motion);
  - `renew`, which needs passed + signed (`civicInterventionValidation.js:77-78`);
  - the floor (`civicFloor.js`, motions only).
- Pre-flight: a blank phase → NOT READY (`preflightInputCheck.js:62, 117-137, 524-528`).
- **Node predicate for the build.** One `lib/` helper, `trackerRowClosed(row)` (Status `resolved`, or `failed` etc. as today), used at:
  - the four (A) sites;
  - the prep filter (B, `cron-civic-run.js:629`);
  - `buildDeskPackets.js:185`;
  - `boardRowsFor` / `initHeat` / `loadInitRows`;
  - `workMoveLine` (`cron-work-wake.js:234`);
  - `runProjects`;
  - `buildCivicSlice.js` and `buildCivicDomainSlice.js:381`;
  - `buildWorldSummary.js:1384`;
  - `detectMathImbalances.js:151`;
  - `checkMitigators`;
  - `world-view/build.js:725`.
  
  Files that seat, voice and worker prompts run on (`.claude/agents/*`, persona files) are **not** touched here; that is M17.

### A6. Terminal / inert values, reader by reader (engine side)

| value | Phase 5 civic engine | Phase 2 effects / spend | approval | careJustice | renewal |
|---|---|---|---|---|---|
| Status `resolved` | inert (`:512`; stage ops need voted) | **not read** — phase decides | **not read** — phase decides | not read | VOID write if staged |
| Status `failed` / `inactive` / `override-failed` | inert (`:512`) | not read | not read | not read | VOID |
| phase `complete` | — | **0.5 forever**, health relief, transit "open" | `completed` +3 owned once (unladdered), then 0 | deploys (0.5 > 0) | reopenable |
| phase `stalled` | — | −0.5 | **−2 owned, every fire** | not deployed | VOID |
| phase `announced` / `vote-scheduled` / unknown word | — | 0 | `sitting` if staged; unstaged → silence when NextAction is behind | not deployed | VOID |
| phase blank | — | skipped (`:536`) | unstaged → **silence**; staged → sitting | not deployed | VOID |

- **No existing value is inert at every engine reader.** Status is honoured only by Phase 5. Phase 2 and approval key on the phase word, and every phase word either lands something or charges something. A closed old row therefore needs a Status gate in Phase 2, in approval and in careJustice. One predicate on an existing Status (`resolved`, already in `CIVIC_TRACKER_STATUS_` `:111-112`) is enough; no new word is needed.
- A blank phase also fails pre-flight: `partial-real` → NOT READY (`scripts/preflightInputCheck.js:62, 120-133`). **So a close must keep ImplementationPhase as written.**

---

## Part B — the money, Baylight first

### B1. City_Treasury today (live, 29 rows, `output/beats/City_Treasury.jsonl`)

- C110 OPENING $100M (Note: "general fund opens (Baylight apart — its own tax-increment district)").
- PREFUNDED $0 for INIT-001, 002 and 005 (`:318-326`, "funded before the treasury": their money never left the general fund).
- **APPROPRIATION −$4.2M INIT-010 (C113)** is the only charge an old row ever made.
- The rest is REVENUE: the weekly $5M allocation, court and tickets. Balance $142,011,281 at C118.
- No entry type returns money. `readTreasuryLedger_` (`:1119-1145`) knows OPENING / PREFUNDED / APPROPRIATION / REVENUE / RENEWAL. `beatSliceKit.js:440-452` narrates REVENUE as income and any negative amount, APPROPRIATION or RENEWAL as outflow. **A positive row of any other Entry is left out of the slice text**, though the balance is still read off BalanceAfter.

| row | treasury paid | BudgetRemaining C118 | draws down by | rate / fire | runs out |
|---|---|---|---|---|---|
| 001 | $0 (prefunded) | 19.8M | fund tranche (Phase 5 household, intent) | 400k × tend | ~C168, sooner as tend decays; phase → `complete` |
| 002 | $0 (prefunded) | 10.34M | Job 5 run spend | 240,384.62 | ~C161 |
| 005 | $0 (prefunded) | 14.88M | Job 5 run spend | 346,153.85 | ~C161 |
| 010 | **$4.2M** | 4.04M | Job 5 run spend | 80,769.23 | ~C168 |
| 009 | $0 live (charged 2.5M at its first fire after C118 — bench C119) | 2.5M | nothing until Standing | — | — |
| 006 Baylight | never (excluded by name at `:322`, `:510`, `:552`) | 2.1B | **nothing**: Job 5 needs Stage Standing/Delivering (`:716-723`); its Stage is blank; the five bench snaps hold 2,100,000,000 | 0 | never |
| 003, 007, 008, 011–015 | $0 (not voted → never charged) | full | nothing | 0 | never |

- Money spent goes off-camera: the tranche is the grants plus "the director's off-camera disbursement" (`householdFormationEngine.js:1370-1374`). Run spend is a debit on the row only. Neither posts to City_Treasury.
- **Money that could honestly go back to the city: INIT-010's unspent share of the $4.2M the treasury paid** (~$3.7M at C122). Plus INIT-009's $2.5M, only if it is charged before it closes (predicted from the bench; not on live). Everything else on the rows was never in the general fund. "Returning" it would mint money.

### B2. Baylight

- **The fund.** $2.1B BudgetTotal = BudgetRemaining, Stage blank, phase `construction-active`. No reader takes money from it, and no engine reader uses its BudgetRemaining as a number. The only uses are display: the civic packets / world-view `bud` (Budget column) and the §A7 slices. It is a figure on the row.
- **What it still pays for:** nothing in money. Its effects:
  - sports 0.8 on **Jack London and Downtown**, not Baylight (A3);
  - the transit stadium-build lift on the stations and freeways of the hoods it names;
  - the Mayor's `sitting`, which becomes `silence` (−3) once its NextActionCycle is behind and no chain re-arms it (C124 on the bench path).
- **What the hood reads (C118):**
  - Neighborhood_Map: RetailVitality 7.09 (18th of 22), Sentiment 0.16, NightlifeProfile 0.67, EventAttractiveness 14.5, EmployerCharacter `stadium`, BoomExposure anchor, IncomeTier 5, median income 138,745, rent 3,469, HousingPressure 0, MigrationFlow −1, trajectory steady.
  - Neighborhood_Demographics: 64 students, 426 adults, 34 seniors, 9 unemployed, 13 sick, SchoolQualityIndex 8.36.
  - Business_Ledger: 12 rows in Baylight District. They are Anthropic, DigitalOcean, Discord, Moltbook, Oakland Athletics (520), Baylight District Management, Baylight Construction Authority (451, growth 0.19), Civis Systems Field "The Town" (As Stadium, 110), Oakland Oaks (250), Oakland Casino Town (90), Bubic Burgers and Marine Systems.
- **What world-view draws** (`world-view/README.md:82`, `places.js:184, 262`): built streets, the firms lit (`README.md:284`: Anthropic, Discord and DigitalOcean as campus lots), the marina, ferry and promenade (`life-water.js:4`). **Both stadiums are drawn "going up"**: the A's ballpark "still going up", the Oaks' arena "a drum going up, half its roof on". That art is hand-set in `places.js`, not read from the tracker. The INIT-006 notice stands on Jack London and Downtown (its AffectedNeighborhoods), not on the Baylight street (`build.js:729-733`).
- **What still treats the hood as a build site — none of it is the tracker:**
  - `v3NeighborhoodWriter.js:163-166, 216`: label `stadium` → `HOOD_STADIUM_BUILD_SITE` {retail 0.50, nightlife 0.50, noise 1.30, event 0.60} until Baylight is in `S.sportsZones`. This is the retail cap: Baylight's retail is read at half a stadium's.
  - `S.sportsZones` (`applySportsSeason.js:665-670, 678-736`) adds Baylight when the feed shows the Oaks at `mid-season` or the A's at `early-season` after C104. The feed after C104 has Oaks preseason → early-season (C111–C118) and A's late-season / playoffs / championship / off-season. **Neither has opened**, so the zones are still Jack London and Downtown.
  - The transit stadium-build lift (tracker-driven, INIT-006 phase).
  - `runNeighborhoodEngine.js:214-231`: lines written for "construction-active with residents on the ledger".
- **What "the fund reduces as the hood fills in" could read, concretely:**
  - (a) the ride-out clock alone, display only: BudgetRemaining = 2.1B × (1 − age/R), to 0 at close. No treasury entry, because it is not general-fund money;
  - (b) the engine's own "built" event: `S.baylightOpenings` / `S.sportsZones`. T7 already flips INIT-006 to `operational` then;
  - (c) the hood's ledger depth: tracked employees in Baylight (`S.hoodEmployerDepth`, used at `v3NeighborhoodWriter.js:194-197`) against a set level. No number defines "full", so it would be an invented target.

---

## Part C — the mechanism

### C1. Recommended: a dated ride-out, then `resolved`, with one predicate honoured by every reader

**Two dials** (CIVIC51_NUMBER_SEEDS, `phase01-config/engine94SheetContract.js:550`):
- `civicLegacyCloseStartCycle` — seed **0 = off**, so deploying changes nothing;
- `civicLegacyRideOutCycles` — seed 4, range 1..52.

**One pure classifier**, `civicLegacyClose_(cells, cycle, dials)` → `{ kind, age, fade, closeNow }`. Phase 2, Phase 5 and approval all call it; a `lib/` mirror serves the Node readers, parity-tested the way `lib/civicMolds.js` is.

- `kind 'none'` when any of these holds: start = 0; cycle < start; Type = `motion`; Status ∈ {resolved, failed, inactive, override-failed}.
- `kind 'ride'` when `initiativeVoted_(Status, MayoralAction, PolicyDomain)` holds. Today that is 001, 002, 005, 006, 009 and 010.
- `kind 'lapse'` otherwise: 003, 007, 008, 011–015 (and a vetoed row, of which there are none).
- age = cycle − start + 1. fade = 1 − (age−1)/R × 0.8 (the motion fade, `applyInitiativeImplementationEffects.js:1280`; R = 4 gives 1, 0.8, 0.6, 0.4).
- closeNow = (lapse and age ≥ 1) or (ride and age ≥ R).

**What a close looks like, per kind of row:**

| kind of row | rows | from the start fire | last effect | closing fire | Status / Outcome after | money |
|---|---|---|---|---|---|---|
| fund with money left | 001 | rides R fires: bus at max(0, phase intensity) × fade; the tranche keeps paying West Oakland households (Phase 2 still lists it, Phase 5 pays) | fire start+R−1 at 40% | Phase 5 at age R | resolved / PASSED kept; Notes "Cycle N: the fund's run is over — closed with $X unspent." | not general-fund money → nothing returned; BudgetRemaining stays as the record (owner call 4) |
| programs that delivered | 002, 005, 010 | rides R fires, fading; Job 5 spend continues; health relief at 0.9 × fade; OARI vans while riding | as above | age R | resolved / PASSED | 010: at the **next** fire Phase 2 posts `RETURN +min(BudgetRemaining, paid − returned)` and queues BudgetRemaining → the rest (~$3.7M back). 002 and 005: none (prefunded) |
| voted, nothing standing | 009 | rides R fires at intensity 0 (lands nothing); no new appropriation for an old row once start is set (it was never charged on live) | none | age R | resolved / PASSED | none charged, none returned |
| Baylight | 006 | rides R fires, sports 0.8 × fade on Jack London / Downtown; display draw-down of BudgetRemaining (owner call 5) | as above | age R | resolved / PASSED | none (outside the general fund) |
| stuck in a fail phase / never voted / unsigned | 003, 007, 008, 011–015 | nothing lands from the start fire (the −0.5 lines stop) | none | Phase 5 at the start fire | resolved; Outcome written only if blank → `LAPSED` (003 keeps `COMPLETED`); Notes "Cycle N: closed without a vote under the new floor." | none (never charged) |

**Code changes, by reader:**

- **Phase 5** (`civicInitiativeEngine.js`):
  - A legacy branch directly after the motion branch (`:491`), before the stage step (`:505`). If kind ≠ none: no stage step, no clock hold, no vote. Close if closeNow, then `continue`.
  - The renewal loop (`:901`) skips kind ≠ none and `resolved` rows, so no VOID write.
  - The Status write rides the existing direct tab write (`:1002`), the carve-out already listed.
- **Phase 2** (`applyInitiativeImplementationEffects.js`), after the motion branch (`:506`) and before the appropriation (`:510`):
  - `resolved` non-motion row: the return check, then `continue`. It feeds no bus, transit slice, health relief, spend or disbursement.
  - lapse kind: `continue`.
  - ride kind: no new appropriation; intensity = max(0, phase intensity × tend) × fade; `phaseMoved` = false (no `advanced` business news from closing, rule 5 below); no T7 phase write (Baylight's phase stays as written).
  - Money only ever moves in Phase 2 intents. Phase 5 closes and Phase 2 returns at the next fire — the Job 6 precedent (decide in Phase 5, move money next fire). This keeps one writer of BudgetRemaining per fire: the same-fire tranche / Job 5 intents land at Phase 10 after Phase 5's direct write.
- **Approval** (`updateCivicApprovalRatings.js:616`): after the motion skip, `continue` when kind ≠ none or Status = resolved.
  - The old rows' charges stop **at the start fire**, ride rows included.
  - No `completed` +3 lands on closing, and no `failed`.
- **careJustice** (`careJusticeService.js:87-118`): read Status too; a resolved INIT-002 deploys nothing. Keep the "row missing → throw" — the row is never deleted.
- **Treasury reader** (`:1119`): add `paid[cp]` (−Amount over APPROPRIATION and RENEWAL) and `returned[cp]` (RETURN). The receipt is the RETURN row itself, so a re-fire after Phase 10 sees it and pays nothing twice. `beatSliceKit.js:440` names RETURN as money in.
- Node readers: §A7 list.

**Rules kept:**
- no new random draws (the closing branch draws none and removes no vote that was due);
- no sheet write outside Phase 10 except the tab's own write in `civicInitiativeEngine.js`;
- no row converted to a motion;
- ImplementationPhase is left as the record (pre-flight needs it);
- no filings, paperwork or approvals — a row ends on a date and a number.

**Alternatives, one line each:**
- **Do nothing; let the budgets run dry.** 39–50 fires to `complete`, which still lands 0.5 forever and pays +3. The stalled rows keep −8, so the Mayor loses the seat at ~C124.
- **Write `complete` on every row.** That pays +3 to the Mayor per delivered row on the transition (unladdered, so up to +15 in one fire), leaves 0.5 on every hood forever, and keeps health relief and OARI.
- **Phase-only close** (a new word such as `closed`). Pre-flight and the Sunday normaliser would flag a phase outside §2 (§A7), and a Sunday write could put the old word back. Status is the column the Sunday fold cannot reopen (`applyTrackerUpdates.js:332-343`: only proposed → pending-vote).
- **Status `completed`** (already final for four Node readers, §A7 (A)). It is not in `CIVIC_TRACKER_STATUS_` (`civicInitiativeEngine.js:111-112`), so the engine's unreadable guard would log an Engine_Errors row for each such row every fire (`:265`). `resolved` is already the engine's word, and the motion rows use it.
- **A one-time sheet write.** It is not engine output and needs the owner's explicit go. If ever wanted, the cells would be Status → `resolved` and, only where blank, Outcome → `LAPSED`, on the 14 rows. It would still not stop approval or Phase 2 without the gate.
- **Re-file the open proposals as motions.** That is a hand conversion, excluded by the brief; a seat may bring a motion of its own under the new floor.
- **Close everything at once** (R = 1). It drops West Oakland's +0.125 sentiment a fire to 0 in one fire. The fade avoids that step; the owner may choose it.

### C2. Approval after the close (arithmetic from `:958-989`, inertia 0.2, round to whole points)

- Old-row terms are zero from the start fire. The number then closes a fifth of the gap to its target each fire, and stops within about 2 points of the target (|0.2 × gap| < 0.5 rounds to 0).
- **Start fire = the first live fire after deploy (from 66, T≈54):** 66 → 64 → 62 → 60 → 59 → 58 → 57 → 56, then holds near 54–56. A seat at 59 with T≈57 holds within 2.
- **Start after the bench's four fires (from 35, T≈53):** 35 → 39 → 42 → 44 → 46 → 47 → 48 → 49 → 50 → 51. The challenger named at C122 stays on the row (A4: no line clears it). Below 30 never happens.
- D3 recovers from 43 toward ~52 and D4 from 43 toward ~46, by the same steps.
- The target moves with city mood (bench: city mood 0.50 → 0.32 over four fires, so the Mayor's T went 54 → 53). The resting point follows T.

### C3. What the Sunday chain and the project voices would still be told about a closed row, and what goes empty

Assumes the §A7 predicate is in place; without it, everything in §A7's "still fed" list continues.

**Still told about a closed row (the record, read-only):**
- Carmen's slice and the storyline registry see the close once, as a change of Status / Outcome (`buildCivicDomainSlice.js:364`, `buildWorldSummary.js:1253-1275`).
- The MCP lookup and world-view show it as closed; recommend world-view drops it like `failed`.
- Workers' `sheet_read` can still read it.

**Inputs that go empty when all fourteen close:**
- Seat boards: the old rows were the whole board; motions are listed separately (`civicFloor.js`).
- The weekday pick heat and `task.goal`, which today is the top row's NextScheduledAction.
- The prep's initiative topics, and the owner seats' "What you run" blocks.
- Mara's directive initiative list.
- The "Known initiatives" list given to the Mayor's open / hearing / gavel.
- The petition and call-vote sweeps.
- Project voices: PROJ-STABFUND (001), PROJ-OARI (002), PROJ-TRANSITHUB (003), PROJ-HEALTHCTR (005) and STAFF-BAYLIGHT (006) (`scripts/civic-office-map.json:335, 624-670`). After the close they have:
  - no Sunday `runProjects` turn;
  - no Tue/Thu `initiative-project` node and no `work` move.

  What they do instead is M17's to design.
- Luis's stalling list; the desk packets' pending votes; the stuck detector's initiative patterns.
- The math-imbalance mitigator offset for West Oakland, Fruitvale, East Oakland, Temescal, Jack London and Downtown. Patterns there would route as having no mitigator (sweep, `detectMathImbalances.js:151-153`; check at the build).
- `buildInitiativePackets.js` (five hard-coded ids) goes empty.

---

## Part D — build, tests, proof, the owner's calls

### D1. Code points

| # | file:line | change |
|---|---|---|
| 1 | `phase01-config/engine94SheetContract.js:550-574` + the config reader near `:623` | two dials, seeded off; validated like `civicMotionFloorCycles` |
| 2 | new pure function (engine file loaded by both Phase 2 and Phase 5; GAS global scope) + `lib/` mirror + parity test | `civicLegacyClose_` |
| 3 | `civicInitiativeEngine.js:491-505` | the legacy branch (close, freeze, `continue`) |
| 4 | `civicInitiativeEngine.js:901` | renewal loop skip |
| 5 | `applyInitiativeImplementationEffects.js:506-510` | resolved → return + skip; lapse → skip; ride → fade, no appropriation, no `advanced`, no T7 write |
| 6 | `applyInitiativeImplementationEffects.js:1119-1145` | treasury `paid` / `returned`; `RETURN` entry |
| 7 | `updateCivicApprovalRatings.js:616` | skip kind ≠ none / resolved |
| 8 | `careJusticeService.js:87-118` | Status column, resolved → not deployed |
| 9 | `scripts/beatSliceKit.js:440-452` | RETURN in the money-in text |
| 10 | Node readers from §A7 | status filters |
| 11 | docs in the same commit | `docs/engine/SHEETS_MANIFEST.md` (no new carve-out), STUB_MAP regen, `SCHEMA` / tracker contract (Status `resolved` on an old row; Outcome `LAPSED`) |

### D2. Pure tests

**`civicLegacyClose_`, on the 14 real rows' cells:**
- start = 0 → all `none`.
- cycle < start → `none`.
- start 119, R 4:
  - C119: 001/002/005/006/009/010 ride (age 1, fade 1, closeNow false); 003/007/008/011–015 lapse (closeNow true).
  - C122: ride age 4, fade 0.4, closeNow true.
  - C123 with Status resolved → `none`.
- A motion row → `none`.
- A `failed` / `inactive` row → `none`.
- 003 (passed, MayoralAction none) → lapse, and 009 (passed, signed) → ride. This pins `initiativeVoted_`.

**The Phase 5 step:**
- A lapse row becomes resolved with Outcome LAPSED; 003 keeps COMPLETED.
- A ride row is unchanged at age < R and resolved at age R with Outcome PASSED kept.
- ImplementationPhase is never touched.
- A staged ride row's stall clock does not fire inside the ride (009 at C124 with start 119).

**The Phase 2 plan:**
- ride → max(0, intensity) × fade (001 at age 2 → 0.8; a stalled ride row → 0).
- lapse / resolved → nothing on the bus.
- `advanced` stays 0 on the closing fire.

**Return:**
- paid 4.2M, remaining 3,715,384.62 → returns 3,715,384.62.
- prefunded (paid 0) → 0.
- Baylight → 0 (excluded).
- RETURN already on the ledger → 0.
- No treasury tab → nothing, and it says so.

**Approval:**
- A resolved row and a ride row produce no reason line and no delta.
- A motion row is unchanged.
- With start 0, the bench reason line is byte-equal to today's.

**careJustice:** a resolved INIT-002 → `{}`; a missing row still throws.

### D3. Sandbox proof (matched pair from a live sync, the job's pattern)

- Control: start = 0. Candidate: start = first bench fire (C119), R = 4. Five fires each.
- Before any fire: stage on the sandbox, deploy, and confirm the control equals `snap-m13-control-*` in every hood cell, approval and treasury row. Deploying changes nothing while start = 0.

**Fire 1 (C119), candidate against control:**

- Tracker:
  - 003, 007, 008 and 011–015 `resolved`;
  - Outcome LAPSED on all of them except 003, which keeps COMPLETED;
  - ImplementationPhase unchanged on all;
  - the other six still `passed`.
- Approval:
  - Mayor 66 → ~64 (control 56). No initiative term in the reason line: "level target 54 … → −2".
  - D1 ~59 (57), D2 ~63 (61), D3 ~57 (53), D4 ~52 (50), D5 ~54 (52).
  - D6–D9 equal to the control.
- Hood bus, sentiment: West Oakland +0.145 (+0.125), Fruitvale +0.05 (+0.01), East Oakland +0.05 (+0.03), Downtown +0.032 (+0.007), Ivy Hill 0 (−0.0225). Temescal and Jack London are equal.
- Ivy Hill businesses: no stall drag.
- Treasury: no INIT-009 APPROPRIATION, so the candidate is +$2.5M against the control's C119 row.
- Engine_Errors: no new rows.
- The draw count may part after fire 1, as M13 found. Read draw-free lines after that.

**Fires 2–4:** ride rows land at 0.8 / 0.6 / 0.4. INIT-001's tranche and 002/005/010's spend run as in the control. At C122 the six close, Outcome PASSED kept.

**Fire 5 (C123):**
- `RETURN +3,715,384.62 INIT-010` on City_Treasury; INIT-010's BudgetRemaining = 0.
- No old row on the bus, transit, health relief or OARI.
- The Mayor's reason line has no initiative names.
- Pre-flight READY on the bench tracker.
- No stuck-initiative line for a resolved row (§A7).

### D4. The owner's calls (sim judgments), each with a recommendation

1. **When the old rows start closing** (start Cycle). Recommend the first live fire after the deploy, which is where the Mayor's slide stops.
2. **How long the six voted rows ride out.** Recommend 4 fires, fading 100% → 40% (matching how a motion ends), then closed.
3. **Rows never voted or never signed** (003, 007, 008, 011–015). Recommend they close at once as lapsed, landing nothing — not as fails, which would land the −0.6 fail line on Fruitvale, Downtown, Ivy Hill, Dimond and Laurel.
4. **Leftover money.** Recommend that only what the city actually paid goes back: INIT-010's unspent share, about $3.7M. The rest was never in the city's account, and returning it would create money. Other rows keep their unspent figure on the record.
5. **Baylight's $2.1B.** Recommend it runs down to zero over the ride-out as a figure on the row only — the district's own financing, not the city's. Not recommended: tying it to the stadium openings, which keeps the old row landing on Jack London and Downtown until the Oaks reach mid-season.
6. **Services that stop at close.** The OARI vans' diversion, the Temescal clinic's illness relief and the West Oakland fund grants all end with their rows. Recommend yes, consistent with motions ending; the offices stay on the Business_Ledger as places. The alternative is to let these three keep running until their money runs out.
7. **Approval on close.** Recommend no bonus and no charge: the old rows simply stop counting, and each office returns to its district's level. Not recommended: paying the existing "completed" credit per finished row (+3 each to the Mayor, up to +15 in one fire).
8. **INIT-009** (Grand Lake, passed 5-4 at C118, nothing stood up, not yet charged on live). Recommend it rides out with the others and closes having landed nothing and cost nothing. A seat may bring Grand Lake back as a motion.
9. **Outside this job:**
   - Baylight's hood is still read as a half-retail build site until a franchise plays there (the sports calendar, not the tracker), and world-view draws both stadiums going up.
   - Whether the hood should read as built now is a separate row, as is the transit stadium lift that ends when INIT-006 closes.
