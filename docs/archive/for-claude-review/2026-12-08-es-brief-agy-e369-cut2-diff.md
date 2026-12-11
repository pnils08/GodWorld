# agy brief — attack the diff: engine.369 Cut 2 (engine-sheet, 2026-12-08)

**Read-only. Write only `output/antigravity/2026-12-08-review-e369-cut2-diff.md`.** No scripts, no sheet reads, no tests, no network.

Diff: `git diff main..e369-cut2` (branch `e369-cut2`, head `c30fff6dd`). Plan: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` §Task 2 in detail and §Builder rulings (2026-12-08). Your two earlier reads: `output/antigravity/2026-12-08-rereview-e369-plan.md`, `2026-12-08-review-e369-cut1-diff.md`.

What it does: at the retirement event (`phase04-events/generationalEventsEngine.js`, `applyRetirementLife_`, called where Status becomes Retired) the row's employer key moves to `FormerEmployerBizId` and blanks, RoleType becomes "Retired <title>", CareerStage becomes `retired`, and a Tier 3–4 non-sports Income becomes round(pay × World_Config `pensionShare` 0.40, or `pensionShareMediaCivic` 0.60 on a MEDIA / CIVIC clock). `generationalWealthEngine.js` stops zeroing a Retired row and does not band-fill a non-Active row staged `retired`. The three Cut 1 skips also catch a retiree in hospital or custody (stage `retired`, Status not Active) and trim Status. `archiveCitizenExits.js` stops flagging a retiree's blank employer. Node readers (cards, world-view, slices, wake pool, audits) read the new field by header name. The column is already on the live ledger and Citizen_Archive.

Attack:
1. `applyRetirementLife_`: an input where a cell ends wrong — the Career pass that ran earlier that Cycle, an owner (`applyOwnerDraw_` later), a Tier 1–2, a CIVIC row, a row whose key is blank, a ledger without the column. Is "pay" at the event the right number, or has something already moved it that Cycle?
2. Every later reader of the five cells that Cycle and the next: who now sees a blank EmployerBizId, a "Retired …" RoleType, stage `retired` or a pension, and does the wrong thing — Career, floors (`applyTrackedEmployerFloor_`, `applyUntrackedJobReference_`), owner draw, household income / rent stress / displacement / community fund, bonds, the hire pool, Business_Ledger Employee_Count (does the business still count the retiree?), the role-rule / faith-title code from engine.377, the judicial and hospital PriorStatus paths.
3. The stage-and-not-Active guard in four files: a row it wrongly catches (one of the ~65 Active rows with a stale `retired` stage that is then hospitalized or detained) or wrongly misses (Status `recovering`, `critical`, `serious-condition`, `injured`, blank).
4. The dial seed and `pensionShareFor_`: a throw mid-loop after Status is already Retired — what state is left; a dial stored as text or a percent.
5. The tests (`scripts/retirementLife.test.js`, `retirementEventPath.test.js`, the three Cut 1 tests, `careerStage.test.js` D5): trick tests, asserts that pass on main, a rigged die that proves less than its label says (case (d) returns early when no admission lands).
6. The Node readers: a place that breaks on a sheet without the column, or prints a raw id.

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
