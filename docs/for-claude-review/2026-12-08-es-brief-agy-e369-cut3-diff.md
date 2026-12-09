# agy brief — attack the diff: engine.369 Cut 3 (engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-e369-cut3-diff.md`.** No scripts, no sheet reads, no tests, no network.

Diff: `git diff main..e369-cut3` (branch `e369-cut3`, head `090f38f8c`). Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` Task 5 and §Builder rulings 2026-12-08 (bonds "Yes, like any adult"; marriage "68").

What it does, three engine files: `phase05-citizens/bondEngine.js` — a Retired row is in the name lookup (`:494`) and in `buildBondLedgerIndex_` (Status trimmed; Active, blank or Retired); `phase04-events/generationalEventsEngine.js` — `AGE_RANGES.WEDDING.max` 58 → 68, and the heat wave admits a Retired 70+ (PriorStatus Retired on the intake); `phase04-events/chaosCarsEngine.js` — the ambulance admits a Retired row (receipt `from` = the Status cell, which `buildCyclePacket.js:961-962` stores as PriorStatus).

Attack:
1. Every caller of `buildBondLedgerIndex_` (eight) and of the `:494` lookup: with Retired rows now inside, a place that assumes a job, an employer, an Active Status, a working income, or writes Status / employer back (the marriage market, GC courtship and the marriage lottery mint, shared-moment bonds, triangle rivalries, household formation after a wedding). Does a wedding or a household move reset a retiree's Status, stage or Income?
2. The window 24–68 at all six read sites: a path that still carries 58 or 65 as a literal; a 68-year-old marrying into a birth roll; the GC spouse mint for a partner aged 59–68 (`dRetired`, stage, income).
3. Admission of a Retired row by heat wave and ambulance, through discharge: is `Retired` (the cell's own casing) restored by every discharge path (`hospitalPriorStatusForDischarge_`, death in care, transfer, a second hit while `recovering`)? The Career pass while they are in care (extended-stay pay cut on a pension, custody dismissal). A retiree whose Status cell is lower-case `retired`.
4. The ambulance outcome gate for a retiree now that `deriveLifeState_` reads them as retired: can `workplace_accident` still be drawn; does anything else in `chaosCarsEngine.js` still exclude or mis-handle Status retired (arrest, OARI, transit).
5. The tests (`scripts/retireeBondsAndCare.test.js`, the Cut 3 case in `retirementEventPath.test.js`, `engine302Marital.test.js` at 67/68/69, `chaosCarsCitizenDial.test.js` T4-6): trick tests, asserts that pass on main.

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
