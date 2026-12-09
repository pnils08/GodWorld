# Review: engine.389 Pay-Floor Hold Diff (PROD stage 108)

- **Reviewer:** Antigravity (read-only)
- **Diff:** `git diff 622f3cd1b 834f9347c -- phase05-citizens/generationalWealthEngine.js scripts/payFloorHold.test.js`
- **Brief:** `docs/for-claude-review/2026-12-09-es-brief-agy-e389-hold-diff.md`

**Verdict: `SHIP-WITH-FIXES`**

The hold logic (`payFloorHold_`, D3/D4 skips, zero other live callers) implements R1 cleanly and is safe for C120 given the verified `World_Config` row (`writeHold.js`, bench `@305`), with two hardenings owed before/at the Task 5 switch to `none`: move/guard config validation so a bad cell cannot silently skip C120 property tax and the wealth pass under `safePhaseCall_`, and add a `processGenerationalWealth_` wiring assertion in `payFloorHold.test.js`.

---

## Findings (Questions 1–4)

1. **Q1 (The throw — wide `safePhaseCall_` blast radius + replay config drift):**
   - `phase05-citizens/generationalWealthEngine.js:135-216` (`processGenerationalWealth_`), `phase01-config/godWorldEngine2.js:771, 2499`:
     - *Input:* Missing, blank, empty-comma, or typoed `World_Config.payFloorHold` (e.g. blanking the cell at Task 5 instead of writing `'none'`, or a malformed token; `loadConfig_` at `godWorldEngine2.js:1032-1037` only calls `parseFloat` when a string starts numeric, so `'POP-...'` and `'none'` arrive intact as strings, and `ctx.cache` is read in Phase 1 before any config write). Also unlike every other fail-closed key, `runWorldCycleLocked_` (`godWorldEngine2.js:582-610`) has no `ensureEngine*Config_` contract check before `Phase1-AdvanceTime`.
     - *What breaks:* `Phase5-GenerationalWealth` runs inside `safePhaseCall_` (`godWorldEngine2.js:159-170`). A throw at `generationalWealthEngine.js:135` logs `Phase5-GenerationalWealth` to `Engine_Errors`, leaves Step 1 (`calculateCitizenIncomes_` `:127`) mutated on `ctx.ledger`, and **skips the entire remainder of `processGenerationalWealth_` (`:136-216`)**: D3 (`:136`), D4 (`:141`), `applyOwnerDraw_` (`:148`), `calculateCitizenWealth_` (`:155`), `processBankRate_` (`:160`), `undockedDrawCast_` / `processCasinoLedger_` (`:170-173`), `processMoneyLoop_` (`:180`), **`collectPropertyTax_` (`:187` — C120 is property-tax day, so skipping it loses a full sim-year's tax collection as `cycleCount` advances)**, `processInheritance_` (`:196`), `updateHouseholdWealth_` (`:200`), `trackWealthMobility_` (`:205`), `trackHomeOwnership_` (`:209`), and `updateHeritage_` (`:215`).
   - `phase01-config/godWorldEngine2.js:2300-2342` (`replayCycle` -> `runCyclePhases_`) & `phase10-persistence/cycleCheckpoint.js:466-532` (`resumeCore_`):
     - *Input:* `replayCycle(120)` after Task 5 sets `payFloorHold` to `none`, or replaying an older unseeded backup; vs a Phase 10 checkpoint resume (`resumeCore_`).
     - *What breaks:* Checkpoint resume is clean (`resumeCore_` runs only `Phase10-ExecuteIntents` + `Phase 11`, never re-running `Phase5-GenerationalWealth`). `replayCycle` and `runDryRunCycle` read the **live** `World_Config` via `loadConfig_` (`:2377`), so once `payFloorHold` flips to `none`, `replayCycle(120)` replays without the hold.

2. **Q2 (Other same-fire `Income` paths on held rows — matches ruling R1):**
   - Verified against `phase05-citizens/generationalWealthEngine.js:127-148`, `phase05-citizens/runCareerEngine.js`, `phase04-events/generationalEventsEngine.js`, `phase05-citizens/processAdvancementIntake.js`, `phase01-config/godWorldEngine2.js`:
     - D2 (`calculateCitizenIncomes_` `generationalWealthEngine.js:127, :664-666`) fills only `Income <= 0` (`econKey === ''`); all 37 held rows have `Income > 0` at C119, though any future `Income === 0` POPID added to `payFloorHold` would still be filled by D2 before D3/D4 run.
     - `applyOwnerDraw_` (`:148, :1129-1247`) does not read `floorHold` (0 of the 37 are in `Business_Ledger.Key_Personnel`).
     - Employer promotions (`runCareerEngine.js:458, :583, :673` `+6-12%`) and explicit intake/role-change edits (`processAdvancementIntake.js:971-976`, `godWorldEngine2.js:1760-1767`) do not read `floorHold` and still price/raise normally; retirements (`generationalEventsEngine.js:1448-1470`), layoffs, and hospital cuts only lower `Income`.
     - This matches R1 and `generationalWealthEngine.js:764-766`: `"A named citizen is not raised by D3 or D4 while named; nothing else about their pay changes (hires, cuts, role changes still price)."`

3. **Q3 (Other callers of D3 / D4 passing no hold — clean):**
   - Repo-wide grep confirms the only live-path callers of `applyTrackedEmployerFloor_` (`generationalWealthEngine.js:136`) and `applyUntrackedJobReference_` (`:141`) are inside `processGenerationalWealth_`, and both pass `floorHold`. All other callers without a `hold` argument are standalone test scripts (`scripts/hospitalIncomePersistence.test.js:60-61`, `scripts/hoodIncome.test.js:186, 202`, `scripts/careerStage.test.js:224, 254`, `scripts/retirementEventPath.test.js:40`).

4. **Q4 (`scripts/payFloorHold.test.js` — one backward-compat check passes pre-diff; missing `processGenerationalWealth_` wiring check):**
   - Lines 29–55 all fail against `622f3cd1b`: lines 29–42 call `payFloorHold_`, lines 45–49 check held rows staying at `1000` and `d3.held === 1` / `d4.held === 1`, and line 54 checks `d3.held === 0` (`undefined` pre-diff).
   - **Lines 57–58 (`ok(d3.raised === 2 && d4.raised === 2, 'no hold argument = no hold')`):** Passes without the diff — this is an intentional backward-compatibility check for existing callers.
   - **Test gap (`scripts/payFloorHold.test.js:39-55` vs `phase05-citizens/generationalWealthEngine.js:135-143`):**
     - *Input:* Drop `, floorHold` from `applyTrackedEmployerFloor_(ctx)` at `:136` or `applyUntrackedJobReference_(ctx)` at `:141`.
     - *What breaks:* `payFloorHold.test.js` only calls `payFloorHold_`, D3, and D4 separately — never `processGenerationalWealth_(ctx)` — so all 14 assertions still pass even if the live entry point fails to wire `floorHold`.
