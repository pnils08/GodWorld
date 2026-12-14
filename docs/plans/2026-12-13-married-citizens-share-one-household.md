---
title: Married Citizens Share One Household Plan
created: 2026-12-13
updated: 2026-12-13
type: plan
tags: [engine, households, active]
sources:
  - output/production_log_run_cycle_c120_gaps.md G-EC47
  - phase05-citizens/householdFormationEngine.js (reconcileHouseholds_ :634, formCriteriaHouseholds_ :344, updateHouseholdIncomes_ :1231)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.406"
  - "[[2026-12-11-housing-pressure-from-what-the-sim-tracks]] — engine.403, where the C120 read found this"
---

# Married Citizens Share One Household Plan

**Builder's words (2026-12-13):** ruled in the session's question — on-ledger married couples share one household; the engine repairs the Ramones' four split rows (no hand edits); live before C121, after engine.369.

**Goal:** two married citizens whose SpouseId names each other live in one household, at formation and on every reconcile; the four C120 Ramone rows become two by the engine at the next fire.

**Rows:** engine.406 · **Owner:** engine-sheet

## What runs today (read 2026-12-13, live C120)

- Terrance ↔ Bethany (POP-01262 ↔ 01263) and Brazen ↔ Amber (POP-01261 ↔ 01264) arrived C120, SpouseId set both ways, all Lake Merritt, Last Ramone.
- `formCriteriaHouseholds_` (married branch) never reads SpouseId: each formed a one-member `couple` row (HH-0120-F008..F011), income = own Income (blank at formation) + `GENERIC_OFFCAM_INCOME` 48,000, MonthlyRent `estimateRent_` 4,644, HouseholdSavings blank.
- Rows formed this Cycle are not in the income pass (`households` loaded before formation), so the first Cycle reads seed income and no savings: rent share 66–187% → four rent Friction lines (`migrationTrackingEngine.js:260`), four RENT_BURDEN_CRISIS hooks, MigrationIntent planning-to-leave, the stress dissolve roll. The two Hayes rows formed C120 drew rent lines the same way.
- From C121 the income pass writes savings = members' NetWorth: the burden reads buffered. What stays wrong is the split itself: four rows for two couples, a 48,000 off-camera spouse on each.
- `reconcileHouseholds_` step 1 already merges split spouses, keyed on Last + Neighborhood, exactly two married per key (`:681`); four Ramones in one hood = "ambiguous", skipped (test H5 asserts the skip).
- Live: the Ramones are the only on-ledger spouses in different households (read 2026-12-13).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Reconcile step 1 pairs by reciprocal SpouseId first (both alive, both married, each SpouseId's first `POP-` token names the other, different households or one unassigned); absorb the side holding ≤1 member into the other, same target order as the name pass; then the name pass. Expected at C121: Bethany → F009 (F010 emptied, dissolved, no hook), Amber → F008 (F011 emptied). Tests in `householdReconcile.test.js` incl. the four-Ramone case | es | not started |
| 2 | `formCriteriaHouseholds_`: a married citizen whose reciprocal spouse is on the ledger forms one couple row with both (income = both members' Income, no generic spouse); if the spouse is already housed, form nothing — Task 1 joins them at the next reconcile | es | not started |
| 3 | A row formed this Cycle carries HouseholdSavings = members' NetWorth sum and HouseholdIncome = members' Income (+ the generic spouse where `updateHouseholdIncomes_` adds one), the same figures the income pass writes from the next Cycle | es | not started |
| 4 | Bench on SANDBOX 1004, live C120 synced, base vs candidate, C121: the Ramones in two rows, F010 / F011 dissolved with no hook, 0 new Engine_Errors, tab diff traced; then PROD | es | not started |

## Acceptance

1. C121 live: the four Ramones sit in two households (couple, two members each), no RENT_BURDEN_CRISIS or rent line on them — read on the live Household_Ledger and C121 LifeHistory_Log.
2. A married pair formed by the criteria pass with both on the ledger forms one row — test.
3. No dissolution hook, life line or Family_Relationships change from a join — bench read.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Household code read (reconcile, income pass, SpouseId readers) | Sonnet subagent | in-session 2026-12-13 (not filed) | read-only — step 1 key and the income-pass order checked in code |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | The name pass cannot join four same-surname married in one hood | es (code) | `householdFormationEngine.js:681` |
| A2 | Household formation runs before migration tracking; from the second Cycle savings = members' NetWorth | es (code) | `godWorldEngine2.js:774,778`; `householdFormationEngine.js:1269,1307` |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Family_Relationships keeps the four formation rows after the join | code read | registry rows not cleaned by reconcile | held — read at the bench |

## Open questions

- None.

## Changelog

- 2026-12-13 (engine-sheet, S861) — Created from the engine.403 C120 read (G-EC47).
