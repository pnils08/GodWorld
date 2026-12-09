# Re-review: `docs/plans/2026-12-08-retirement-is-a-whole-life-change.md` (engine.369)

**Reviewer:** agy (Antigravity) · **Date:** 2026-12-08 · **Scope:** Read-only re-review of the folded plan against `docs/for-claude-review/2026-12-08-es-brief-agy-e369-plan-rereview.md`.

**Verdict: HOLD**

Task 1 remains clean to ship. In the folded Task 2 / Task 6 spec, **N5 is wrong in code** (`householdFormationEngine.js:1433` tests `Household_Ledger.Status`, not citizen `Status`, so community-fund grants open to retiree households in Task 2), Task 2's new **owner rule** leaves Tier 3–4 heritage owners and blank-revenue owners on full working salary, Task 2's **`citizenExitDefects_`** exemption would hide defects on returned Active citizens, and Task 6's office door misses the `Status !== 'active'` reject at `updateCivicApprovalRatings.js:1716`.

---

## 1. Carry-over of `§1.1–§8.2` (dropped, softened, or misread)

All items from `§1.1–§8.2` landed in `§Tasks`, `§Needs proof`, `§Agreed`, or `§Open questions` **except**:

- **§1.4 community fund — misread (`plan:104, 174`):** Ruled wrong in N5; see §2 below (contested).
- **§6.4.4 office door — softened / broken gate (`plan:87`, `phase05-citizens/updateCivicApprovalRatings.js:1540-1557, 1714-1729`):**
  - **Input:** A Retired citizen under age 71 is eligible under Task 6 (`plan:87`: `"office candidates (updateCivicApprovalRatings.js:1705-1774; it refuses anyone over 70, :1729, for every citizen — unchanged)"`).
  - **-> What breaks:** `scoreLedgerCitizenForOffice_` (`:1715-1716`) rejects `if (st && st !== 'active') return null;` before reaching `:1729`, blocking every `Retired` row regardless of age. And `turnoverLedger_` (`:1540-1557`, the seat-write path) does not call Task 6's return helper (`Status -> Active`, `CareerStage`, `Income`).
- **§2 row 9 `"Former "` / `"Ex-"` titles on return — dropped (`plan:47, 87, 97`):**
  - **Input:** One of the existing Retired rows whose `RoleType` already begins `"Former ..."` or `"Ex-..."` (included in the 11 rows at `plan:47`, kept unchanged by Task 2 step 3 at `plan:97`) returns via a same-field hire (`phase05-citizens/runCareerEngine.js:1972-1974`, which keeps `RoleType` unchanged).
  - **-> What breaks:** Task 6 (`plan:87`) only strips `"Retired "`, leaving `"Former ..."` / `"Ex-..."` prefixed on an Active worker's `RoleType`.
- **§3.3 `auditPhase5Headers.contract.test.js` — dropped (`plan:108`):** Omitted from the post-column-add doc/test list (non-blocking: `auditPhase5Headers.contract.test.js:60-78` asserts presence of core columns, not column count).

---

## 2. Contested / conceded rulings (`N4`, `N5`, `N6`)

- **N5 (`householdFormationEngine.js:1433`) — CONTESTED (fold is wrong):**
  - **`phase05-citizens/householdFormationEngine.js:651, 804-808, 1401-1437, 1495-1530`**
  - **Input:** `applyFundDisbursementBody_` (`:1495-1500, 1530`) passes `Household_Ledger` rows (not `Simulation_Ledger` rows) into `planFundDisbursement_` (`:1404`). `reconcileHouseholds_` (`:651, 804-808`) keeps non-deceased citizens in their households and sets `Household_Ledger.Status = 'active'`.
  - **-> What breaks:** At `:1433`, `if (status !== 'active')` tests **`Household_Ledger.Status`**, not the member's `Simulation_Ledger.Status`. A solo or multi-member `'active'` household carrying a `Retired` citizen previously failed `:1437` (`!(income > 0)`) at `HouseholdIncome = 0`. Once Task 2 sets `Income = pension > 0`, that household passes `:1433` and `:1437` and receives relief fund grants (`NetWorth += grant`, `HouseholdSavings = savingsAfter`, `Initiative_Tracker.BudgetRemaining -= tranche`) **immediately in Task 2**, contradicting `plan:104` (`"The community fund stays Active-only, householdFormationEngine.js:1433, until Task 4"`) and `N5` (`plan:174`).
- **N4 (`civicInitiativeEngine.js:1432`) — CONCEDED:**
  - `updateCivicApprovalRatings.js:1546` writes `CIV = 'yes'` on every seated office holder, and `generationalEventsEngine.js:645` gates `checkRetirement_` on `civFlag.charAt(0) !== "y"`. A sitting Mayor cannot draw the retirement die.
- **N6 (`buildCitizenCards.js:984`) — CONCEDED:**
  - `scripts/buildCitizenCards.js:984` is the index comment; the positional read `r[44]` is at `:1009` (already logged in `employer-key-readers.md:33`), does not shift when col 56 is appended, and the new `FormerEmployerBizId` read is by header name.

---

## 3. Attacks on new text in `§Task 2 in detail` (`plan:91-111`)

### 3.1 New owner rule (`plan:95`) leaves Tier 3–4 heritage owners and blank-revenue owners on full working salary
- **`phase05-citizens/generationalWealthEngine.js:1069-1099, 1113-1118, 1168-1198`**
- **Input:** A Tier 3–4 citizen who is either (a) a **heritage owner** (`LineageId` set + active `Heritage_Ledger` line) named as an owner in `Business_Ledger.Key_Personnel`, or (b) an off-heritage owner whose business has blank `Annual_Revenue`, retires at Task 2 (`plan:95`: `"not named as an owner in any business's Key_Personnel ... An owner's Income stays with the owner draw until Open question 3 is ruled"`).
- **-> What breaks:** Task 2 skips setting `pension`, assuming `applyOwnerDraw_` owns their `Income`. In `generationalWealthEngine.js:1182-1197`, heritage owners (`onLine === true`) never receive an `Income` draw (only `NetWorth += gain`), and blank-revenue businesses skip at `:1169` (`profit === null`). Both retire with `Status = 'Retired'` and keep **100% of their pre-retirement working salary** indefinitely. (Also note: `parseKeyPersonnelOwners_` / `resolveOwnerRow_` are defined in `phase05-citizens/generationalWealthEngine.js:1069, 1106`, not `phase04-events/`; isolated Phase 4 Node tests will need them wired or guarded.)

### 3.2 New `citizenExitDefects_` exemption (`plan:106`) masks defects on returned Active citizens
- **`utilities/archiveCitizenExits.js:110-120`**, **`scripts/inventoryCitizenArchiveCandidates.js:74`**
- **Input:** A citizen retires (gaining `FormerEmployerBizId`), returns to work in Task 6 (`Status = 'Active'`, `CareerStage` active, `FormerEmployerBizId` kept per `plan:87`), later loses their job (`EmployerBizId = ''`), and exits (`deceased`).
- **-> What breaks:** Exempting `employerBlankWithRole` (`archiveCitizenExits.js:120`) on `"carries a former employer"` (`plan:106`) suppresses the defect for any ever-retired Active citizen whose current `EmployerBizId` went blank. Keying the exemption on `CareerStage === 'retired'` (which is `'retired'` for retired exits and reset on return) or a `Retired` role prefix avoids hiding active-career blanks.

### 3.3 New death-after-retirement cascade rule (`plan:105`) trades a tension-5 death arc for a tension-3 retirement arc
- **`phase04-events/generationalEventsEngine.js:663-680, 1647-1749`**, **`phase05-citizens/generationalWealthEngine.js:625`**
- **Input:** A Tier <= 2 citizen retires (`:645-666`) and dies (`:669-680`) in the same loop pass, and `triggerRetirementCascade_` (`:1659`) hits its 30% chance (`!hasVacuumArc && chance_(ctx, 0.3)`).
- **-> What breaks:** `triggerRetirementCascade_` pushes a `tension: 3` arc (`"leaves a void in leadership"`, `:1664-1667`), and blocking `triggerDeathCascade_`'s `power-vacuum` (`:1714-1729`) suppresses the `tension: 5` death arc (`"death creates a significant void"`, `:1720-1723`) on a dead Tier 1–2 leader. Implementation must also guard only `:1714-1729` (not `triggerDeathCascade_` whole, which severs bonds `:1687`, queues grief `:1698`, rolls inheritance `:1731`, and widows spouses `:1748`). Finally, in bench case `(e)` (`plan:111`), a forced Tier 3–4 retirement + death has a 70% chance of firing **zero** `power-vacuum` arcs (`:1659` 30%; `:1714` Tier <= 2 only) and ends Phase 5 Wealth with `Income = 0` (`status === 'deceased'` at `generationalWealthEngine.js:625`), not the pension.

### 3.4 New stage test on legacy band fallback (`plan:100`, `generationalWealthEngine.js:661-680`) hits the ~65 Active rows carrying `CareerStage = 'retired'`
- **`phase05-citizens/generationalWealthEngine.js:653-680, 971-972, 1253`**
- **Input:** One of the ~65 `Active` rows carrying stale `CareerStage = 'retired'` (`plan:56`, out-of-scope engine.377 bug) that has `EconomicProfileKey === ''` and `Income <= 0`.
- **-> What breaks:** Today `jobReferencePay_` (`:972`) returns `null` for `RETIRED`, and `:678` fills from `calculateIncomeFromBand_`. Adding a bare `careerStageClass_ === 'RETIRED'` skip at `:678` without checking `Status` leaves any unseeded `Active` zero-income row from that ~65-row set stuck at `Income = 0` (and skips 1 `rng()` draw at `:1253`). Guarding on `status === 'retired'` or (`careerStageClass_ === 'RETIRED' && status !== 'active'`) isolates retired / hospitalized-retiree rows from those ~65 `Active` rows.

### 3.5 `CareerStage = 'retired'` at the event (`plan:98`) — verified clean on named readers
- `phase05-citizens/educationCareerEngine.js:540-545`: preserves `'retired'` when a retiree is hospitalized/detained (prevents re-derivation to `'senior'`).
- `phase05-citizens/runCareerEngine.js:353`: skips custody dismissal (`:1463` skips extended-stay hospital pay cut).
- `phase05-citizens/generationalWealthEngine.js:800-801`: skips employer floor.
- `utilities/archiveCitizenExits.js:110`: `'retired'` is valid in `CITIZEN_EXIT_CAREER_STAGE_ENUM`.
- Minor: `educationCareerEngine.js:608-643` (`detectCareerMobility_` in Task 1) skips `status === 'retired'` only, so a **hospitalized** retiree still receives `CareerMobility = 'stagnant'` at `:643`.

---

## 4. Sim calls in the fold not listed in `§Open questions`

1. **Task 2 (`plan:104`) — `HouseholdFormation` rent stress / 10% dissolution vs community fund sequencing:** Choosing to expose newly pensioned retirees to rent-stress dissolutions and displacement tags in Task 2 (while attempting to defer the community fund until Task 4, which `:1433` fails to do anyway) is a sim-impacting sequencing call not in `§Open questions`.
2. **Task 2 (`plan:105`) — same-Cycle retirement + death:** Deciding that a citizen can retire and die in the same Cycle (logging both `[Retirement]` and `[Death]`, and keeping the `tension: 3` retirement `power-vacuum` arc over the `tension: 5` death arc for Tier <= 2) is not in `§Open questions`.
3. **Task 2 (`plan:95`) — withholding pensions from heritage owners and blank-revenue owners:** Open question 3 asks `"keeps drawing from the business ... or pension only?"`, assuming every `Key_Personnel` owner draws `Income` from `applyOwnerDraw_`; Task 2's blanket `Key_Personnel` exclusion also denies pensions to heritage owners (`:1182-1197`) and blank-revenue owners (`:1169`), leaving them on full salary without an open question.
4. **Task 2 (`plan:96`) — hiding sentinels (`SELF_EMPLOYED`, `UNTRACKED`) on `FormerEmployerBizId` displays:** Choosing `"Displays name a former employer only for a BIZ- id"` drops `"Formerly self-employed"` / `"Formerly untracked"` (compare `scripts/buildCitizenCards.js:664` `EMPLOYER_SENTINELS`), minor display call.
