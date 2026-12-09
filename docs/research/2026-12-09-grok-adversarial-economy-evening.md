# Adversarial check of the 2026-12-09 reading (grok)

Read-only. Code and the C119 beat dump (`output/beats/meta.json` cycle 119, generated 2026-12-07). No sheet, no cron. The sentence about a one-time cut lasting every year after is not in the research note, the rollout row, or the plan changelog. The formula below is what makes that sentence true or false.

| # | Item | Verdict |
|---|---|---|
| 1 | §6 margin count | PARTLY |
| 2 | engine.386 as filed | PARTLY |
| 3 | Cut 9 | PARTLY |
| 4 | engine.387 scope | PARTLY |
| 5 | Other lines marked checked | AGREE, except the texture line range |

## 1. The margin count — PARTLY

research-build, economy note changelog: "of 292 firms, 282 profitable, 0 pushed to zero or below by a 1% revenue cut (7 no revenue, 3 already at or below zero)."

That profit is the engine's own. `businessProfit_` (`generationalWealthEngine.js:1122-1127`) is `round(revenue − Employee_Count × Avg_Salary)`, and a blank revenue returns null. Recomputed on `output/beats/Business_Ledger.jsonl`: 292 rows, 7 blank revenue, 0 with revenue exactly 0, 3 with revenue above 0 and profit at or below 0, 282 with profit above 0. Sum of `max(0, revenue)` is 9,598,729,300. After `round(revenue × 0.99)`, all 282 stay above 0. Thinnest margin is BIZ-00020 Baylight Construction Authority, profit 1,192,398 on revenue 31,349,866 (3.8%). Zero firms sit at or under 1% of revenue.

The count stops there. The note's own test also asked whose Income or NetWorth moves the same cycle.

What a 1% lower stored revenue does:

- Next week's sales are this week's sales times growth. `applyBusinessDynamics.js:520` sets `revenue = round(revenue × (1 + growth / 100 / 52))`. Nothing rebuilds revenue from staff, prices, or the mint table. A 1% hole stays about a 1% hole on every later cycle. Dollar sales can rise past the old number when growth is positive. They do not return to the path the uncut revenue would have walked.
- The owner's draw does not see a tax-day debit in that same cycle. `applyOwnerDraw_` runs at `generationalWealthEngine.js:144` and reads the business sheet (`:1139-1141`). `collectPropertyTax_` runs later in the same pass (`:183`). The dynamics write is a Phase 10 intent (`applyBusinessDynamics.js:870`, `godWorldEngine2.js:970`). The draw has already used the sheet from before that intent.
- From the cycle after the lower number is stored, every parsed owner's pocket moves, and none of them go to a zero draw on this dump. `parseKeyPersonnelOwners_` (`generationalWealthEngine.js:1078-1107`) marks founder, owner, proprietor, principal, managing partner, or a bare `POP-` id. 28 of the 282 profitable firms parse to an owner (29 slots). All 28 stay under a 10% profit drop, so the life-history line at `:1233` (a draw that moves 10% or more) does not fire. Off-heritage Income is still set to `max(0, profit × ownerDrawShare)` (`:1217-1229`). Heritage NetWorth still gains `max(0, profit) × 0.5 / owners / 52` (`:1191-1196`). The count never split those two. The three firms whose profit falls 10% or more have no parsed owner, so the draw pays nobody: BIZ-00020 (26% of profit, Key_Personnel empty, Growth_Rate −2.6), BIZ-00079 Masjid An-Nur Oakland (15%, the imam line is not an owner tag), BIZ-00093 Telegraph Presbyterian Fellowship (10%, Key_Personnel empty).
- Shrink is a different test, and this dump fails it. Closure is a decline streak at or past the bar and revenue under 40% of the class mint (`applyBusinessDynamics.js:789-790`, `engine94SheetContract.js:69`, mint table `:76-87`). A 1% cut crosses that floor for 0 firms. Eight firms are already under the floor, and all eight have Growth_Rate at or above 0, so this week does not add to a decline streak (`:521`). Staff shed (`:831-834`) follows that streak. It does not follow the revenue cell. BIZ-00020's thin margin sits on 31.3 million of construction revenue. The construction floor is 40% of 8 million.
- A uniform 1% cut does not move the hood's revenue-weighted growth rate. `tallyBiz` (`:664-670`) weights by revenue, and the rate is that weight divided by revenue (`:855-857`). Scaling every positive revenue by the same factor leaves the rate. It does change next tax day's business-tax sum (`:1986-1988`), which is 1% of the stored revenue, and the owner-door pool's profit weights (`processAdvancementIntake.js:2695-2765`). With `bizOwnerMinProfit` seeded at 0 (`engine94SheetContract.js:126`), none of the 282 leave that pool.

Readers a lower `Annual_Revenue` moves:

| Reader | What moves |
|---|---|
| `applyBusinessDynamics.js:520` | Next stored revenue, every cycle after |
| `applyBusinessDynamics.js:789-790` | Closure, only if a streak is already long and revenue is within 1% of the floor. Zero such firms on this dump |
| `applyBusinessDynamics.js:664-670` | Hood revenue totals. The growth rate they feed cancels under a uniform cut |
| `generationalWealthEngine.js:1177-1229` | Off-heritage Income and heritage NetWorth, starting the cycle after the sheet holds the cut |
| `generationalWealthEngine.js:1986-1988` | Next tax day's `BUSINESS-TAX` |
| `processAdvancementIntake.js:2695-2765` | Which profitable firm is drawn when an owner founds another |
| `scripts/buildEconomicSlice.js:235`, `:413` | Jordan's revenue and the week-to-week delta |
| `scripts/buildEconomySlice.js:68-70` | Economy desk revenue |
| `scripts/buildFoodSlice.js:57-70` | Food desk revenue |
| `scripts/cron-work-wake.js:167-170` | Wake line when the cell changed |
| `scripts/civisJournal.js:164` | Journal millions |
| `scripts/buildJaxRecordSlice.js:55` | Record line |
| `lib/discordLookups.js:295` | Lookup payload |
| `world-view/build.js:220` | World-view revenue |

`chaosCarsEngine.js:348` stores the column index and never reads the cell. `applyStorySeeds.js:1363` classifies the column name. Neither moves when the dollars change. New-business intake can write a new row. It does not recompute an existing firm's revenue each cycle.

Citizen lives: the 28 owners' Income or NetWorth from the following cycle on, and every firm's stored sales from then on. The tax-day cycle itself does not move the draw. The paper's revenue sentences change when the dump does. The "0 pushed to zero" sentence is true and is the wrong instrument for the pocket and for shrink.

## 2. engine.386 — PARTLY

Row (`docs/engine/ROLLOUT_PLAN.md:111`): business tax cuts firm revenue on tax day, hits the owner's draw, a thin firm can shrink, plan after the C120 read.

A one-time cut does lower sales on every later cycle. Revenue is not re-derived. `applyBusinessDynamics.js:520` multiplies the stored number. There is no drift back to the uncut path. Positive growth raises the cut number. The uncut path stays ahead by about that 1%. If the debit is applied again on each later tax day, each application sticks the same way, on top of the earlier ones. The row's "on tax day" reads as every tax day. The lasting-base fact is the multiply, whether the cut happens once or every tax day.

The debit belongs on that one assignment, so the range intent at `:870` is the only revenue write. `applyBusinessDynamics.js:17-19` states that this is the only `Annual_Revenue` writer, and that a second range executed after it replaces the week's revenue. `collectPropertyTax_` (`:1982-1990`) sums the column and posts `BUSINESS-TAX`. It does not write the business sheet. A revenue write added there is a second writer, queued after the dynamics intent and after the draw has already read the sheet. The same-cycle pocket still does not move.

C120 is the first tax day: `(120 − 1) % 52 + 1 = 16`, and `taxDayCyclePosition` is seeded at 16 (`engine94SheetContract.js:847`). The gap guard is 26 cycles (`generationalWealthEngine.js:1878`, `:1888`). The next position-16 cycle is C172. Planning the debit after the C120 read means C120 runs the code that exists now: one city `BUSINESS-TAX` row on the uncut sum, no firm debit. Lost for citizens: a sim year of draws and of compounding off the lower base, for every firm, until C172. The city's tax row does not depend on the debit, so that credit still posts. A hook is stamped with the cycle that wrote it (`v3StoryHookWriter.js:74`). C120's uncut books are not repaired by a later plan.

"A thin firm can shrink" is not what this dump shows. See BIZ-00020 in §1. The closure path can shrink a firm that is already on a long decline and within 1% of the mint floor. No C119 row is that firm.

## 3. Cut 9 — PARTLY

§5 asked for one script change: when a neighborhood packet is built, if that hood has a `TAX_DAY` hook this cycle, put that sentence on the packet. The city line stays with the empty-neighborhood readers.

On branch `p131-cut9-hood-tax`, commit `e43823d0a`, `scripts/buildNeighborhoodSlice.js:138-139` keeps rows with a non-blank Neighborhood and passes them through `receiptHookFacts` (`beatSliceKit.js:1026-1033`) for this cycle and `/^TAX_DAY$/`. The city hook is `neighborhood: ''` (`generationalWealthEngine.js:2002-2004`). A paying hood's hook is `neighborhood: th` (`:2006-2013`). The deck columns match: Cycle, HookType, Neighborhood, HookText (`v3StoryHookWriter.js:32-47`, row build `:72-80`). The new pin plants a blank-hood city line, a Downtown tax line, a stale Fruitvale line, and a Downtown debt line, and expects only the Downtown tax sentence. `factCap` is `max(12, facts.length)` (`buildNeighborhoodSlice.js:170` on that branch), so the added lines are not clipped off the slice. The sentence is the property-tax sentence the engine already writes. §5 did not ask for a business-levy sentence on the hood line.

The running tree does not have this. `scripts/buildNeighborhoodSlice.js` on main has no `receiptHookFacts` and no `TAX_DAY` read. Maria's morning gets the lines when that commit is what the cron runs. `receiptHookFacts` keeps `Number(Cycle) === Number(cycle)` (`beatSliceKit.js:1029`). A build for a later cycle drops C120's rows. Missing her first morning on the C120 dump loses the year. The next tax day is C172.

C119 households: 133 active owned, 14 hoods, 0 blank (`output/beats/Household_Ledger.jsonl`). A blank hood would be hooked with `neighborhood: ''` and the text "Tax day in the city", and the branch filter would leave it with the city line. None exist on this dump. A hood is hooked only when `byHood` received dollars (`generationalWealthEngine.js:1955`, loop `:2006`). Billed households whose charge did not land are absent. That matches "paying."

Citizen lives: the `[Home]` line is already written on the payer (`:1962-1965`) whether or not Maria prints the hood sentence. Cut 9 changes her morning. It does not change the tax.

## 4. engine.387 — PARTLY

Defect 8. AGREE it is not real. `buildCityEvents.js:11` says the `pickRandomSet_` fallback was removed. The header does not describe a `Math.random` fallback.

Texture leak. AGREE it is a fix under the ruling already in `applySportsSeason.js:92-96` and `:129-130`: feed phase words are stored, and invented championship prose stays behind `sportsAtmosphereEnabled`, which is set false at `:130`. `textureTriggers.js:60` reads `S.sportsSeason` with no flag check. Championship prose is `:272-276`. The citation `:272-279` stops inside the playoff block. Playoffs run through `:280`. Late-season pennant prose is `:281-284`. Same ungated read.

Those rows are not only a log. `v3TextureWriter.js:36-49` writes `Texture_Trigger_Log`. A wake can be handed `Reason` (`scripts/workerWake.js:263-266`). `world-view/build.js` reads the same tab. The texture-to-seed push is deck-dead (`applyStorySeeds.js:1414-1416`), so it does not become a `Story_Seed_Deck` row. A citizen wake and the street view can still show "Championship fever gripping the waterfront" on a week whose only source is the phase word.

The row (`ROLLOUT_PLAN.md:112`) names same house, the game line, UNDOCKED on TV, quiet holidays, and "fixes." The changelog names the texture leak, the two volumes, and the two streams as those fixes, and leaves new holiday names and new mood sentences waiting. Against the seven seams and the eight defects, the filed scope drops these:

- The sports-broadcast suffix. `buildEveningMedia.js:395-398` appends "Championship Edition" or "Playoff Special" from `S.sportsSeason` with no flag check. Defect 4 named this beside the texture leak. The fix sentence does not. The string is what a citizen repeats next cycle (`generateCitizensEvents.js:2230-2231` reads `prev.eveningSports`; the broadcast rides the snapshot at `finalizeCycleState.js:454`).
- `storyHook.js:93` reads `S.sportsSeason` with no flag check. `:521-549` push playoff, championship, and late-season hook text ("Championship stakes", "Pennant race heating up"). The evening note's hook paragraph describes the feed's trigger list. This block is a separate write. It was inside a file the changelog says was read whole, and it is not in the fixes.
- Setting `sports-fever` and `game-night` from the phase word (`buildNightLife.js:234-237`) is the same ruling. A new sentence for those two vibes would put the phase word on a citizen line. The gate is to stop setting them while the flag is false. Other unmatched vibes (`art-scene`, `festive-spooky`, `community-pride`, `active`, `weather-muted`) still have no line in `generateCitizensEvents.js:2183-2188`. Those sentences are the ones still waiting. This note does not write them.
- The packet still hides the slate. `buildMediaPacket.js:302-314` prints the streaming trend, the sports string, famous names, restaurants, city events, and nightlife. It does not print `eveningMedia.tv` or `eveningMedia.movies`. The snapshot keeps three TV titles and two movies (`finalizeCycleState.js:452-453`). An UNDOCKED title placed only on the TV list still does not appear in section 11. That is seam 7, and the row does not name it.
- Quiet holidays, as a code change that needs no new titles: `buildCityEvents.js:464` adds the Spring, Summer, Fall, and Winter pools only when `holiday === "none"`. A holiday string with no list in `:422-430` adds nothing and also blocks those season pools. `:478` blocks the clear-weather pool on the same test. The row's "quiet holidays" does not say to open that season pool. New event titles are correctly left out.
- Same house does not cover two defects the changelog marked checked. Dinner uses Jack London when `S.sportsZones` is empty (`buildEveningFood.js:73`). A sighting venue is every `Business_Ledger` row in the hood, any sector (`buildEveningFamous.js:443-448`). Both change which business a citizen is attached to that night.

Two volumes and two streams, as checked, match the code. `buildNightLife.js:278-298` stores volume on the object and on `S.nightlifeVolume`. Food runs before city systems (`godWorldEngine2.js:841-847`) and reads the first scalar. `cityEveningSystems.js:261` overwrites `S.nightlifeVolume`. The packet prints that overwritten scalar (`buildMediaPacket.js:314`). `sportsStreaming.js:311` sets `S.streamingTrend`. The other string is `S.eveningMedia.streaming`, which `applyStorySeeds.js:1432` reads. Phase 7 mentions UNDOCKED in `mediaRoomIntake.js:582` and nowhere else under `phase07-evening-media/`.

## 5. Lines marked checked — AGREE, except the texture range

Re-read on the C119 dump and the cited lines:

- Treasury: 33 rows. The last row is Cycle 119, COURT, BalanceAfter 144,643,315. Judicial_Ledger row count in `meta.json` is 0.
- 133 active owned households, 577 active rented, 67 dissolved owned, 191 dissolved rented, 968 rows. 0 of the active owned have a blank neighborhood.
- Revenue sum 9,598,729,300. Margin split 282 / 7 blank / 3 non-positive, 0 pushed to zero. "7 no revenue" matches blank cells, which is what `businessProfit_` treats as no signal. None of the seven are the number 0.
- `taxDayCyclePosition` 16 and `businessTaxRate` 0.01 are the seeds at `engine94SheetContract.js:846-847`. This check did not read the live config cells.
- Per-hood hooks are `:2006-2013`. On main they have no reader. Cut 9 is the reader, and it is not on main. The changelog's "no reader" describes the tree it checked, then files Cut 9. That pair is consistent.
- Vibe set vs vibe read: `buildNightLife.js:223-249` against `generateCitizensEvents.js:2183-2188`. The citation holds.
- Dinner fallback `buildEveningFood.js:73`. Sighting loop `buildEveningFamous.js:436-450`. TV carry 3 and movies 2 at `finalizeCycleState.js:452-453`. Those three citations hold.
- Defect 8, as above. AGREE.

The texture citation `:272-279` is short of the leak it is offered as. The rest of the playoff block and the late-season block are `:280-284`. `storyHook.js:521-549` is the same phase word on the hook deck, and the "checked at the line" sentence does not mention it.

No holiday titles and no mood sentences are proposed here.
