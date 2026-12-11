# agy brief — plan review, engine.402 a new player arrives at his salary (research-build, 2026-12-11)

**Read-only. Do not edit any file. Do not run any cron, wake or sandbox script. Write to `output/antigravity/2026-12-11-review-e402-plan.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-11-a-new-player-arrives-at-his-salary.md`. No code yet. Approved and not to be argued: Valdez is minted Tier 4 at his contract salary; the engine places a new citizen by the rule a citizen gets a house by. The plan reads that rule as the move's destination pick (`phase05-citizens/migrationTrackingEngine.js:770-793`), renting on arrival. Do not propose a different placement rule.

## Attack these

1. **The hold and the POPID.** `phase05-citizens/processAdvancementIntake.js:1065-1085` holds a blank-hood row before `nextPopIdLocked_` (:1126); NetWorth is seeded on First|Last|POPID (:1135, :1203-1220). Task 2 lets a salaried GAME row past the hold and places it after NetWorth. Can a row pass the hold and then find no hood (burying a POPID or minting an off-map hood)? Name the input.
2. **Same pick as the move.** Is `placeBySalary_` as written the same answer the move would give next Cycle: hood state (`buildRelocationHoodState_` :560-592 vs `S.neighborhoodTrajectory` after Phase5-Trajectory, `godWorldEngine2.js:772`/:776), admission (`hoodAdmits_` with `deriveWealthLevel_(NetWorth)` vs the move's household-max WealthLevel — is WealthLevel even written on the new row before the move reads it?), name order, MIN_SCORE_GAIN, the misfit lane. A case where the move moves him the next Cycle?
3. **Roster read.** As_Roster `Salary` is a "$28,500,000.00" string, Oaks_Roster a number. First+Last with a blank roster POPID, one match only. Rico Valdez (POP-00777) is on the ledger. Breaking names (accents, Jr., middle names, a player on both rosters)? Is a direct sheet read in Phase 5 here allowed by `docs/engine/SHEETS_MANIFEST.md` (reads, not writes)?
4. **Second mint paths.** Does any other path mint a GAME row with pay (`checkForPromotions.js`, the household door, `processIntake_` in `godWorldEngine2.js:1620-1810`) that would now disagree with this one?
5. **Household at mint.** :3060-3108 builds the household with `MonthlyRent: estimateRent_(hood, ctx)` and `HouseholdIncome`. With a $28.5M income, does anything downstream (rent share, DisplacementRisk, the first-purchase roll, tax day) misbehave the first Cycle?
6. Anything the plan gets wrong at the line.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
