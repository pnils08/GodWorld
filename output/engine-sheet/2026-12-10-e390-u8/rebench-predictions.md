# engine.390 re-bench — what the U8 lines must show (written 2026-12-10, before any fire)

The re-bench (plan Task 4: `e390` merged onto the stage 369 Task 3 ships as, after the C120 read) adds the U8 set. Order on the bench: sync from live → column-add re-run if live lacks BE/BF → `node lines.js --target bench --apply` (18 rows + 6 condition edits, read back) → fires.

## Facts the prediction rests on (read at the code)

- The catch-up runs inside `runCareerEngine_` (Phase5-Career) and the event generator after it in the same Phase 5 — `phase01-config/godWorldEngine2.js:748` before `:761`, and `:2479` before `:2492` at the second entry point — so the 57 can draw a looking-for-work line in the switch Cycle (C122 on the bench).
- Rate: one PoolKey ≈ 3% a citizen-week (`rate.js`, the retirees' pool on live C116–C119); eight keys over K 29 → 37 ≈ 6.5× (agy F5.1) ≈ 19% a week.

## Predictions

| # | Fire | Prediction | Read by |
|---|---|---|---|
| R1 | C121 (before the catch-up) | 0 `unemployed.*` lines anywhere (no Status Unemployed rows unless a layoff fires; any line goes to a row with Status Unemployed) | LifeHistory_Log text = one of the 18 |
| R2 | C122 (catch-up) | about 11 `unemployed.*` lines (57 × 0.19); **accept 3–25**. Below 3: U17 ("1 week in 5") goes back to the builder with the measured rate — the lever is the number of pools | same |
| R3 | C123 | about 6 (the ~30 still out of work × 0.19); accept 1–15 | same |
| R4 | every fire | every `unemployed.*` line on a row whose Status is Unemployed (or carries `UnemployedSinceCycle` in care / custody); the family lines only on the married / parents 26–50 | join to the ledger after the fire |
| R5 | every fire | 0 lines from the six fixed rows (FIXES) on an Unemployed or Retired row | text match |
| R6 | every fire | every line written on an Unemployed row read with `reach2.js`'s word list **and** `utilities/workLines.js`'s two rules: 0 at-work lines (the bench rule alone cannot see "to work", "lunch break") | `check.js` + the word list |
| R7 | every fire | each `unemployed.*` line written under its graded tag (`Personal-Drive-Down-S` …, as `lines.js` prints) | LifeHistory_Log EventTag |
| R8 | every fire | loader `skipped` on the bench tab = before the plant | Engine log / `loadTab` on the read-back |
| R9 | — | `[Benefit-Ended]` cannot fire on the bench (26 Cycles); its move is pinned offline through the resolver (`scripts/unemployment.test.js` 5.7: composure −3 exactly; `[Unemployed]` nothing) | suite |
