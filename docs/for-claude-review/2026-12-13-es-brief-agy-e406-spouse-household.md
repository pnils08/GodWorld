# agy brief — diff review: married citizens both on the ledger share one household (engine-sheet, 2026-12-13, engine.406)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-e406-spouse-household.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** The one external review; at most one re-review of the fold.

## The diff

Branch `e406-spouse-household`, worktree `/root/GodWorld-e406`, commit `120dd0eda`: `git -C /root/GodWorld-e406 diff main 120dd0eda -- phase05-citizens scripts`. Plan (the spec): `docs/plans/2026-12-13-married-citizens-share-one-household.md` on main.

What it does, all in `phase05-citizens/householdFormationEngine.js`:
- `reconcileHouseholds_` step 1: before the Last+Neighborhood name pass, pairs two alive married citizens whose SpouseId (first `POP-` token) names each other and who sit in different households (or one unassigned); absorbs the side holding ≤1 member into the other, with the name pass's target order. Both sides holding others → left alone.
- `formCriteriaHouseholds_`: a married citizen whose reciprocal spouse is on the ledger — spouse housed → adopt that HouseholdId (pointer only); spouse unhoused → one couple row with both, income = both incomes, no `GENERIC_OFFCAM_INCOME`; Family_Relationships row names both. Every formed row (solo included) carries HouseholdSavings = members' NetWorth sum.
- New suite `scripts/engine406SpouseHousehold.test.js` (23/23; 17 fail on main).

Why: four citizens who arrived at C120 as two married couples (SpouseId both ways, one surname, one neighborhood) each formed a one-member couple row with a 48,000 stand-in spouse; the name pass reads four same-name married as ambiguous and skips them.

## What to attack — each finding with file:line and the input that breaks it

1. **A wrong join.** An input where the SpouseId pass moves someone it should not: a stale SpouseId after a divorce or a death (`processDivorces_`, `widowSurvivingSpouse_` — do they clear SpouseId or MaritalStatus?), a Traded / archived spouse, a cell with two POPIDs, a pair where one side heads a household with children. Does the pass run before or after the Phase-5 divorce step, and can it rejoin a couple divorced this Cycle?
2. **Interaction with the name pass and the counts.** After the SpouseId pass, can the name pass move a citizen a second time the same run? Is `memberCount` kept right across both passes? `out.merged` now counts both — does any reader of the reconcile result (reload condition at the call site, logs) misread it?
3. **Formation.** The adopt branch sets only the pointer: does anything later in the same Cycle (income pass, stress, migration's household map, the dissolve roll) read the household's Members and miss the adopted spouse? Can the spouse processed later in the same loop form a second row? An orphan / family branch with an on-ledger spouse: right type and income?
4. **Savings seed.** HouseholdSavings on a new row = NetWorth sum. Is that the same figure `updateHouseholdIncomes_` writes next Cycle (minors, NetWorth with `$` or commas, blank NetWorth)? Does a non-blank savings on the formation Cycle change any other read that Cycle beyond the stress exemption (fund disbursement, migration buffer, owner draws)?
5. **The tests.** Does each case fail for the reason it states when its guard is removed? Is anything the plan's Acceptance names left untested?

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean.
