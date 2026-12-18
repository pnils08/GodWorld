# Antigravity Review — engine.413 Leg 1: the youngest children (plan review)

- **Target:** `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 1 — the youngest children"
- **Brief:** `docs/for-claude-review/2026-12-17-es-brief-agy-e413-leg1-plan.md`
- **Date:** 2026-12-17
- **Verdict:** **HOLD**

Leg 1's ruling is clear, and `runYouthEngine_` (`MIN_AGE: 5`) + `citizen-wake.js` (`MIN_WAKE_AGE: 7`) align with the age-5 floor. However, the plan as written cannot ship as an Opus build brief without resolving six gaps: (1) seven active non-record writers missing from the Part A table, (2) `c.folded` / settle / `lineScale`+`directShare` / `Dial_Moves` hazards in Part C, (3) `fandom`/`c.fan`, missing-dial, `Deceased`-denominator, and `roomScaled_` discrepancies in the household mean, (4) an unswitched Part A that breaks `switch off = PROD row for row`, (5) parent–under-5 `family` bond decay in `bondEngine.js` when under-5s leave `S.cycleActiveCitizens`, and (6) a bench proof whose `LifeHistory_Log`-only check and `Dial_Moves` equality check miss cell-only writers, `mood` carries, and multi-cycle edge cases.

---

## Findings

### 1. Missed writers not in Part A (plus record-line classification)

The Part A table lists 7 writers. Across `phase*/`, `utilities/`, `lib/`, and `scripts/`, the following active paths can still append to an under-5 citizen's `Simulation_Ledger.LifeHistory` cell and/or `LifeHistory_Log`:

1. **`phase05-citizens/careVisitEngine.js:25-44, 162-194` & `utilities/careVisitConfig.js:19-30` (`careVisitEligibleIndex_`, `runCareVisitPass_`, `CARE_VISIT_KINDS`)**
   - *Input:* Any living under-5 citizen not already in care, in a hood with `careVisits > 0`, `careJusticeExposureDial > 0`, and `careVisitPerResident > 0`. `careVisitEligibleIndex_` checks only `Status` and `POPID` (no `BirthYear` check), and all 10 `CARE_VISIT_KINDS` carry no `minAge`/`maxAge`.
   - *Wrong output:* Appends `stamp — [Care-Visit] <text>` to `row[iLife]` (`:186`) and queues a `LifeHistory_Log` row (`:191-194`).

2. **`phase04-events/chaosCarsEngine.js:190-200, 298-336, 461-488, 517-518, 667, 989-1037` & `phase04-events/careJusticeService.js:158-180` (`pickCitizenTarget_`, `pickCareJusticeTarget_`, `runChaosNamedPass_`, `writeCitizenEvent_`, `careJusticeResidentIndex_`)**
   - *Input:* Any living under-5 citizen picked by `ambulance`, `police_car`, `fire_truck`, `mail_truck`, `street_sweeper`, `utility_truck`, or `delivery_van` (`pickCitizenTarget_` `:296` intentionally has no age gate; `careJusticeResidentIndex_` `:158-180` checks only `Status` and `POPID`). `CHAOS_OUTCOME_FILTERS` (`:193-200`) only excludes minors/younger ages from `arrested`, `ticket`, `parking_ticket`, `pulled_over_warning`, `substance_intervention`, and `deescalated` — leaving outcomes like `minor_injury`, `hospitalized`, `fender_bender`, `delayed`, and `witnessed` open to under-5s.
   - *Wrong output:* `writeCitizenEvent_` appends `stamp — [<dialTag>] <text>` to `row[iLife]` (`:518`) and queues `LifeHistory_Log` (`:667`).

3. **`phase04-events/generationalEventsEngine.js:468-545, 739-775, 1712-1775, 2096-2115` (`checkHealthEvent_`, `processHealthLifecycle_`, `applyMilestone_`)**
   - *Input:* Active under-5 `ENGINE`/`CIVIC` citizen rolling a health hit in `checkHealthEvent_` (`:1713` starts at `c = 0.0005` for any `age`, no minimum age), or an admitted under-5 transitioning in `processHealthLifecycle_` (`:468-545`, runs for all ages).
   - *Wrong output:* `applyMilestone_` appends `[Health]` / `[Hospitalized]` / `[Recovery]` / `[Critical]` / `[Stabilized]` to `row[iLife]` (`:2103`) and queues `LifeHistory_Log` (`:2109-2115`). (Note: `[Death]` from `:723-727` and `:537` is a record line and should stay.)

4. **`phase05-citizens/applyGameNightMoments.js:503-512, 609-641` (`applyGameNightMoments_` Section 3 FANS, `write`)**
   - *Input:* Living under-5 in a fan household whose `DialState.base.fandom >= 60` (inherited at birth/first fold via `inheritFandom_` in `utilities/compressLifeHistory.js:1654-1674`, capped at `65`), on any cycle with a signed A's or Oaks week (`weeks[tm]`). Lines `:609-641` check `living(rr)` and `careGroupOf_` with no age gate (`iBirth380` at `:633` is only passed to `worksAtAll_` to filter workplace fan lines).
   - *Wrong output:* `write()` appends `stamp — [Sports-Win|Loss|LosingWeek|Run|Title] <text>` to `row[iLife]` (`:506`) and `LifeHistory_Log` (`:508-509`).

5. **`phase05-citizens/migrationTrackingEngine.js:432-467, 848-874` (`executeHouseholdMoves_` relocation loop, `processSettledInCheck_`)**
   - *Input:* Household containing an under-5 member relocating via `migrationTrackingEngine.js`. Line `:865-874` iterates `unit.rowIdxs` (every member) with no age gate, and stamps `iMigDest` / `iMigCycle` (`:853-854`) on the child. Ten cycles later, `processSettledInCheck_` (`:432-467`) also loops all `Active`/`Unemployed` rows with no age gate.
   - *Wrong output:* Appends `[Relocation-...] moved from <old> to <new>` to `row[iLife]` (`:869`) and `LifeHistory_Log` (`:871`), and 10 cycles later appends `[Home-Composure-Up-S]` / `[Home-Composure-Down-S]` settled-in verdict to `row[iLife]` (`:459`) and `LifeHistory_Log` (`:464`).

6. **`phase05-citizens/migrationTrackingEngine.js:224-256` → `utilities/citizenDialMap.js:600-625` (`emitPressureTag_`)**
   - *Input:* Non-deceased, non-traded under-5 in a renting household whose `rentBurden > pressureBar_(ctx, 'dialFrictionRentBurden')`. Lines `:224-256` have no age check and call `emitPressureTag_` on every member row.
   - *Wrong output:* Appends `[Friction]` / `[Strain]` (`"rent took the biggest bite of the month again..."`) to `row[iLife]` (`citizenDialMap.js:616`), queues `LifeHistory_Log` (`:620`), and mutates `DialState.pressure.rent` (`:596`).
   - *Adjacent gate-placement note for Part A's `runNeighborhoodEngine.js`:* `runNeighborhoodEngine.js:711` calls `emitPressureTag_(..., 'hood', ...)` *before* the regular line at `:748`; the under-5 skip must sit at the top of the citizen loop (before `:710`), not before `:748`.

7. **`phase05-citizens/generationalWealthEngine.js:3438-3444, 3917-3926, 3985-3991` (`updateHeritage_`: `foundLine_`, `lifeAll_`, `rise`)**
   - *Input:* Living under-5 member of a Lineage that is founded, rises, falls, goes dormant, or revives. Unlike all other `LifeHistory` writers in `generationalWealthEngine.js` (`:441, 2009, 2441, 2567, 2718, 2841, 2948, 3073`), `updateHeritage_` has no `< 18` gate.
   - *Wrong output:* Appends `[Heritage] ...` directly to `row[iLife]` (`:3442, 3923, 3990`) — cell-only, with no `LifeHistory_Log` row.

8. **`phase05-citizens/processAdvancementIntake.js:749-807, 1806-1884, 1950-1990` (`processMediaUsage_`, `runFameAndTierLadder_`, `decayAttentionAndTier_`)**
   - *Input:* Under-5 citizen matched by `Citizen_Media_Usage` (`hard`, `seen`, or `UsageCount` crossing tier/fame/decay thresholds). None of these paths check age.
   - *Wrong output:* Appends `[Media-Composure-Down-M]`, `[Media]`, `[Fame]`, or `[Media-Sociability-Down-M]` to `row[iLife]` and `LifeHistory_Log`. (Similarly, `phase05-citizens/applyBusinessDynamics.js:356-389` `noteVentureClosedOwners_` and `phase05-citizens/casinoLedgerEngine.js:1073, 1095, 1126, 1328` lack age checks at the write site, though under-5s are unreachable via `Key_Personnel` or `UNDOCKED_MIN_AGE = 18` at `casinoLedgerEngine.js:70`.)

9. **Table-scope note on `bondEngine.js`:** Part A names `noteBondConnectionShift_` / `appendBondLifeLine_`. Placing the under-5 guard inside `appendBondLifeLine_` (`phase05-citizens/bondEngine.js:2264`) automatically covers all other `bondEngine.js` callers (`Faith` `:1223`, `Faith-Drift` `:1264`, feud end `:2097-2098`, `deepenBondToFriendship_` `:2514-2515`, romance/trust `:2615-2616, 3252-3253`).

**Record lines that should stay (verified):**
- **Birth:** `phase04-events/generationalEventsEngine.js:1311, 1318-1320` (`createChildRow_` — `[Birth] born to <parent> in <hood>` on cell + `LifeHistory_Log`).
- **Death:** `phase04-events/generationalEventsEngine.js:723-727` (`checkDeath_` → `applyMilestone_`) and `:530-537` (`processHealthLifecycle_` when `newStatus === 'deceased'` → `applyMilestone_` at `:2096-2115`, `[Death]` on cell + `LifeHistory_Log`).
- **Intake / Emergence / Arrival:** `phase05-citizens/checkForPromotions.js:480-483, 505-514` (migration-wave / catch-up arrival + `Promotion` `"Emerged into Tier-4"` on `LifeHistory_Log`), `phase05-citizens/processAdvancementIntake.js:1242, 1277, 1569` (`Advancement` / `Promotion`), `:3493, 3501, 3582, 3585` (`wireFamilyMatch_` / `wireFamilyToDeceased_` — `[Family] Came on-camera — child of ...`), `:3357-3363` (`formIntakeHouseholds_`), `phase01-config/godWorldEngine2.js:1799` (`IntakeEdit` on `LifeHistory_Log`), `phase05-citizens/generateGenericCitizens.js:730`, and `phase05-citizens/updateCivicApprovalRatings.js:1881`.

---

### 2. Part C, the dial carry (`utilities/compressLifeHistory.js`)

10. **Unspecified `c.folded` watermark causes `[Birth]` (`family: +10, warmth: +4`) and pre-existing lines to retroactively fold at age 5 (`utilities/compressLifeHistory.js:723-736, 1920-1971` & `utilities/citizenDialMap.js:106`)**
    - *Input:* A citizen born in C121 (`createChildRow_` writes `Y3C17 — [Birth] born to ...`, `DialState` starts blank so `c.folded = 0`). During ages 0–4, the second pass carries household means via `applyCycleEffects_` without calling `foldNewEntries_` on the child's own lines. If `c.folded` remains `0` (or at C120 for existing under-5s), then at age 5 `compressLifeHistory_.js:735` (`neC > foldedMark`) sweeps `[Birth]` (and any older unfolded lines) into `newEntries`.
    - *Wrong output:* At age 5, `foldNewEntries_` folds `[Birth]` (`family: +10, warmth: +4`, `citizenDialMap.js:106`) onto the 5-year-old (with up to 30 cycles of trailing `settleCycle_` at `:1966-1968`), and if `householdCarriesChildOn` is ever toggled off, `[Birth]` folds then instead.
    - *Required rule:* On a carried week (and when `fandomSeedDue` seeds a newborn), advance `c.folded = Math.max(c.folded || 0, cycle)` so `[Birth]` and under-5 lines never re-enter `newEntries` at age 5.

11. **Double-settle or skipped-settle / skipped-fandom / skipped-grief hazard across Pass 1 and Pass 2 (`utilities/compressLifeHistory.js:751-831, 910-917`)**
    - *Input A (two-pass overlap):* An under-5 row with `moodPending === true` or `fandomSeedDue === true` runs through Pass 1 (calling `settleCycle_(c)` at `:795`) and is then visited again in Pass 2 (calling `settleCycle_(c)` again).
    - *Wrong output A:* `c.mood` decays twice (`0.8 * 0.8 = 0.64`) in one cycle.
    - *Input B (Pass 1 skips all under-5s, Pass 2 only runs when household moved):* An under-5 with `moodPending === true` and no household / no 5+ member / a quiet household, OR a newborn (`fandomSeedDue === true`) in a quiet household, OR an under-5 with `griefPending` / `griefNeedsMaintenance`.
    - *Wrong output B:* `settleCycle_` is skipped (violating *"only settles"*), `inheritFandom_` (`:761-783`) is skipped so the newborn stays blank `DialState`, or grief maintenance (`:819-831, 911-917`) is skipped.
    - *Required structure:* Pass 1 collects under-5 row indices into `under5Rows` and `continue`s (adding nothing to household sums/counts); Pass 2 runs the single RMW per under-5 row (`fandomSeedDue`, `decayChaosExposure_`, `settleCycle_`, `griefPending`/`griefNeedsMaintenance`, household carry if any, `serializeDialState_`, `moveTallies`). Because `buildFandomDonors_` (`:666`) runs before Pass 1, Pass 1 and Pass 2 are row-order independent.

12. **`compressEligible` (`foldAgedOutEntries_`, `TraitProfile`, `trimLifeHistory_`) on under-5 rows (`utilities/compressLifeHistory.js:703-711, 833-840, 902-908`)**
    - *Input:* An existing under-5 citizen with `>= 3` pre-existing lines (the 13 live under-5s have 20 C119–C120 log rows) where `compressEligible === true`.
    - *Wrong output:* If Pass 2 runs `foldAgedOutEntries_` (`:838`), any unstamped legacy lines still fold directly from the child's cell; if Pass 2 skips `compressEligible` completely, `TraitProfile` (`:904`) stays stale until age 5. `foldAgedOutEntries_` must be skipped for under-5s, and `compressEligible` alone must not force a `DialState` fold of own lines.

13. **`lineScale` and `directShare` double-application hazard + catch-up cycle leakage (`utilities/compressLifeHistory.js:1920-1962`)**
    - *Input:* A 5+ household member folds both a catch-up line (`e.cycle < cycle`) and a current-cycle line (`e.cycle === cycle`), with `dialLineScale !== 1` or `dialDirectShare > 0`.
    - *Wrong output:* If the household collector reads `rest` (post-`:1950`) instead of raw `byCycle[cycle]` (pre-`:1950`), Pass 2 applies `lineScale` and `directShare` a second time (`lineScale^2` and double `directShare`). If it sums all `newEntries` rather than `e.cycle === cycle`, catch-up lines from past cycles leak into this cycle's household mean.

14. **`BirthYear` / `HouseholdId` column lookup coupled to `wearRate > 0` and missing in minimal harnesses (`utilities/compressLifeHistory.js:655-669` & `scripts/dialMoves.test.js:39`)**
    - *Input:* `dialMoves.test.js` runs `compressLifeHistory_` with `HEADERS = ['POPID', 'Name', 'LifeHistory', 'TraitProfile', 'DialState']` (no `BirthYear`, no `HouseholdId`, no `Status`) and `wearRate = 0` (`wearCols === null`).
    - *Wrong output:* If `under5` detection reuses `wearCols`, it fails when `wearRate === 0`. If absent/blank `BirthYear` (`!(by > 1900)` or `!(simYear > 0)`) defaults to under-5 instead of 5+ (cf. `arrivalStartDials_` `:1614-1617`, `conductCohortRow_` `:1540-1541`), every row in `dialMoves.test.js` breaks.

15. **`buildDialMoves_` `Why` label & `Dial_Moves` emission mismatch (`utilities/compressLifeHistory.js:383-406` & `utilities/citizenMemory.js:126, 138-145`)**
    - *Input:* Carried household mean applied via `applyCycleEffects_` at seeded `dialDirectShare = 0` (`:298`) when the child's streak is `< HARDEN_STREAK` (3).
    - *Wrong output:* `applyCycleEffects_` only moves `c.mood[d]`; `c.base[d]` does not change. Because `buildDialMoves_` (`:383-384`) compares `nowDs.base[d] - openDs.base[d]` against `DIAL_MOVE_MIN = 0.05`, **no `Dial_Moves` row is written at all**, even though the child's `DialState.mood` (and `Felt`) moved. In addition, `buildDialMoves_` (`:394-398`) only prints `kinds[pop][d]` in parentheses when `tally` label is `'lines'` (`lines +0.8 (household)`), whereas `noteDialStep_(..., 'household', ...)` prints `household +0.8`.

---

### 3. The mean (`sum of 5+ nudges / count of 5+ members`)

16. **`fandom` and `c.fan` team mismatch / unseeded `c.fan` (`utilities/citizenMemory.js:34`, `utilities/citizenDialMap.js:252-256`, `utilities/compressLifeHistory.js:1654-1674`, `phase05-citizens/applyGameNightMoments.js:618-625`)**
    - *Input:* Household where Parent A is an A's fan (`c.fan = 'as'`, gets `[Sports-Title]` `fandom +6`), Parent B is an Oaks fan (`c.fan = 'oaks'`, gets `[Sports-Loss]` `fandom -2`) or non-fan (`fandom = 50`, 0), and an under-5 child has `c.fan = 'oaks'` or `c.fan = null` (from `inheritFandom_` when no donor was `>= 60` at birth).
    - *Wrong output:* Averaging `fandom` across 5+ members mixes opposing teams (`(+6 + -2)/2 = +2`), applies A's fandom moves onto an Oaks-fan child, or pushes a `c.fan === null` child from `58` past `60` — where `applyGameNightMoments.js:621` defaults `ds.fan || 'as'` and turns them into an A's fan. (`Sports-Played` / `Sports-Injured` / `Sports-Moved` on a `GAME`-clock athlete parent are also job events rather than household events, though their nudges are on non-fandom dials.)

17. **Older `DialState` lacking `fandom` skips `inheritFandom_` and starts at `50` (`utilities/citizenMemory.js:80-89, 317-337`, `utilities/compressLifeHistory.js:719-722`)**
    - *Input:* An existing under-5 row whose `DialState` JSON is non-empty (`fandomSeedDue === false`) but lacks `base.fandom` (and `fan`).
    - *Wrong output:* `deserialize_` (`citizenMemory.js:318`) calls `newCitizen_`, populating every dial in `DIALS` missing from `obj.base` with `50` (not `null`). So `applyCycleEffects_` and `directShare` apply the household mean to `fandom` starting from `50` and persist it, without ever running `inheritFandom_` to set `c.fan` or the family's baseline `fandom`.

18. **`roomScaled_` breaks "never more" in points if fed raw nudges, or double-scales if fed parent deltas (`utilities/citizenMemory.js:99-112, 126`)**
    - *Input:* Parent at `cur = 90` (`roomScaled_(90, +5) = +1.0`) and child at `cur = 50` (`roomScaled_(50, +5) = +5.0`).
    - *Wrong output:* Passing the raw mean (`+5`) into `applyCycleEffects_` moves the child `+5.0` in felt points when the parent only moved `+1.0` (contradicting *"never more"* if read in points, though consistent if read as raw push). Passing post-`roomScaled_` parent deltas into the child's `applyCycleEffects_` applies `roomScaled_` twice (`parent_room * child_room`).

19. **`Deceased` / `Inactive` / `Traded` / `Pending` rows in the 5+ denominator (`utilities/compressLifeHistory.js:671-675`)**
    - *Input:* Household with 1 living parent (`Active`), 1 under-5 child, and 1 `Deceased`, `Inactive`, `Traded`, or `Pending` 5+ row that still carries the same `HouseholdId` on `Simulation_Ledger` (e.g. `citizenArchiveEnabled` off, or `Inactive`/`Pending` which never archive). `compressLifeHistory_` does not filter out gone statuses in its row loop (`:671-675`).
    - *Wrong output:* Counting all 5+ rows by `HouseholdId` gives denominator `2` instead of `1`, halving the household mean.

20. **Small-mean erosion below `settleCycle_`'s `0.5 * room` floor (`utilities/citizenMemory.js:162, 226-231`)**
    - *Input:* Household with `>= 3` members aged 5+, where 1 parent receives a single `S` (`±1`) nudge (`mean = ±0.333`).
    - *Wrong output:* Next cycle's `settleCycle_` (`:220-230`) decays `0.333 * 0.8 = 0.267 < 0.5 * room` (`room = 1` at `50`) and zeroes `c.mood[d]`, causing `applyCycleEffects_` (`:162`) to reset `c.streak[d] = 0`. In 3+ adult/5+ households, single `S` pushes on one member can never build a streak on an under-5 child.

---

### 4. Switch off = today

21. **Part A has no switch, so `switch off = PROD row for row` will fail (`docs/plans/2026-12-17-events-fit-the-life.md:112-125, 132`)**
    - *Input:* Bench run with `householdCarriesChildOn = 0`.
    - *Wrong output:* Part A's `underOwnEventsAge_` checks in `runRelationshipEngine.js`, `runNeighborhoodEngine.js`, `generateGenericCitizenMicroEvent.js`, `generateCitizensEvents.js` (`mirrorShared_` + HH shared moment), `bondEngine.js`, etc. run unconditionally. Because these writers consume shared `ctx.rng` inside their citizen loops (`runNeighborhoodEngine.js:697`, `runRelationshipEngine.js`, `generateGenericCitizenMicroEvent.js`, `bondEngine.js`, `generateCitizensEvents.js`), skipping under-5s both alters under-5 rows and shifts `ctx.rng` for every subsequent citizen and later phase in the cycle.
    - *Needs switch:* Yes — Part A must share the `householdCarriesChildOn === 1` gate (or its own paired switch) to make `switch off = PROD row for row` true on the bench. (Note: `runYouthEngine.js` already uses `MIN_AGE: 5`, so wiring it to `ownEventsMinAge_()` = 5 is already a no-op when off.)

22. **Missing-key handling in `ctx.config` (`scripts/dialMoves.test.js:63, 77`)**
    - *Input:* Existing Node unit tests call `compressLifeHistory_` with `ctx.config` omitted or `{}` (no `householdCarriesChildOn`).
    - *Wrong output:* If reading `householdCarriesChildOn` throws when undefined (unlike `readDialTuning_` `:307-309` or `citizenArchiveEnabled_` `utilities/archiveCitizenExits.js:58`), existing test suites break. Must read `Number(ctx && ctx.config && ctx.config.householdCarriesChildOn) === 1` (absent = `0`), while seeding `0` in `phase01-config/engine94SheetContract.js`.

---

### 5. Readers that expect a line

23. **CRITICAL — Removing under-5s from `S.cycleActiveCitizens` causes parent–toddler `family` bonds to decay to `DORMANT` and stamp parents (`phase05-citizens/bondEngine.js:719-736, 807-844, 1002-1028`)**
    - *Evidence in plan:* Part A table (`:120`) already observed 2 live `ConnectionWithdrawn` rows (`"had not really talked to <parent>"`) on under-5s in C119–C120 — proving parent ↔ under-5 `BOND_TYPES.FAMILY` bonds exist in `Relationship_Bonds`.
    - *Input:* Once Part A stops `runRelationshipEngine.js:605, 620` and `generateCitizensEvents.js:3667` (HH shared moments) from adding under-5s to `S.cycleActiveCitizens`, and Part B keeps under-5s out of `activeSetObj` (`generateCitizensEvents.js:3500`), an under-5 is never in `activeCitizens` (`bActive === false` every cycle).
    - *Wrong output:* In `updateExistingBonds_` (`:1002-1005`), every cycle that `momentHolds` (`:996`, a `with.child` shared moment) does not fire, `!(aActive && bActive)` is true and `bondFadeOneAbsent` decays the parent–child `family` bond (`:842` upkeep never runs). When `intensity <= 1` (`:1022-1024`), the bond flips to `DORMANT` and `noteBondConnectionShift_` writes `[ConnectionWithdrawn] had not really talked to <toddler>` onto the **parent's** `LifeHistory`.

24. **Other downstream readers checked (safe / minor notes):**
    - *Wake pool (`scripts/citizen-wake.js:90, 281-283`):* `MIN_WAKE_AGE = 7` already excludes under-5s unless `--pop` forced; `buildPool({ shapedMin: 0, lifeMinChars: 0 })` does not require lines.
    - *Youth engine first week at 5 (`phase05-citizens/runYouthEngine.js:43, 518, 643, 665-749`):* `getNamedYouth_` computes `age` from `BirthYear` + `simYearOf_(ctx)` and never reads `LifeHistory`. Turns on cleanly at 5.
    - *Spotlight / Anti-inert / Contract seeds (`phase05-citizens/generateCitizensEvents.js:3765-3766, 3908-3915`, `phase07-evening-media/buildContractSeeds.js:297-345`):* `isMinor` skips `< 18` before `ANTI_INERT_N`; `buildContractSeeds.js` scans `LifeHistory_Log` and tolerates 0 rows.
    - *Citizen cards (`scripts/buildCitizenCards.js:1140-1145`):* In-sim newborns keep `[Birth]`, which `extractMilestones_` sees (`hasMilestones = true`); however, under-5s with `< 3` entries have blank `TraitProfile` if `compressEligible` skips them.
    - *Coverage diagnostic (`scripts/coverageReport.js:118-163`):* `eligible` (`:119-122`) includes Tier 3/4 `ENGINE` rows without an age filter, so under-5s will count in `dark-run histogram` if run against live sheets (no crash).

---

### 6. The proof (`docs/plans/2026-12-17-events-fit-the-life.md:132`)

25. **Checks `LifeHistory_Log` only, missing cell-only writers:** `"0 new life-log rows on the 13 under-5 POPIDs"` would pass if `updateHeritage_` (`generationalWealthEngine.js:3442, 3923, 3990`) or any other cell-only writer writes to `Simulation_Ledger.LifeHistory` (col O) without writing `LifeHistory_Log`. Both `Simulation_Ledger.LifeHistory` and `LifeHistory_Log` must be checked.

26. **`Dial_Moves` equality check is wrong on the code's math and blind to `mood` carries:**
    - `"every under-5 child whose household moved has a household Dial_Moves row equal to the mean of its members' moves, and none without"` will **fail when the leg is correct** (at seeded `dialDirectShare = 0`, `mood`-only household weeks emit **no** `Dial_Moves` row for the child; when a parent hardens or `directShare > 0`, `roomScaled_` at different `current_`, individual `HARDEN_STREAK` hardening, and parent reflections/wear/chaos make the child's `base` delta differ from the mean of members' `base` deltas).
    - Conversely, a 1-cycle `Dial_Moves` check cannot detect a **broken `mood` carry**, **double-`settleCycle_`**, **skipped `settleCycle_`** on a quiet-household child with residual `mood`, **double-`lineScale`/`directShare`**, or **unadvanced `c.folded`**. The bench proof needs to inspect `DialState` (`base`, `mood`, `folded`) directly against `dialOpen`.

27. **Single-cycle C121 bench read cannot verify:**
    - `switch off = PROD row for row` (fails until Part A is also switched — Finding 21);
    - Birth in-cycle (`fandomSeedDue` + `[Birth]` + `c.folded` set to `cycle`) if 0 births roll in C121;
    - Age 4 → 5 transition (`c.folded` preventing retroactive fold of `[Birth]` / C119–C120 lines);
    - Stochastic missed writers (`careVisit`, `chaosCars`, `checkHealthEvent_`, `migrationTracking`, `updateHeritage_`) that may not hit the 13 under-5s in a single C121 RNG draw;
    - Multi-cycle `family` bond decay in `bondEngine.js` (Finding 23).

28. **Unit-test list in the leg (`:132`) is missing key cases:** Must add unit tests for: (a) `c.folded` after a carried week and turning 5 next cycle with `[Birth]` in `LifeHistory` (must not fold `[Birth]`), (b) `moodPending` settle-once in a quiet / no-adult household, (c) `Deceased`/`Inactive`/`Traded`/`Pending` 5+ household members excluded from the denominator, (d) `lineScale !== 1` and `directShare > 0` applied once (not twice), (e) `fandom` / `c.fan` handling, (f) missing `BirthYear`/`HouseholdId` columns (`dialMoves.test.js` shape), and (g) `switch off` invariance.
