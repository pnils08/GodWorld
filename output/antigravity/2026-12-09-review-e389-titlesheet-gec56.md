# Review: G-EC56 (C120 Floor Raises) and engine.389 Title Sheet

- **Reviewer:** Antigravity (read-only)
- **Brief:** `docs/for-claude-review/2026-12-09-es-brief-agy-e389-titlesheet-gec56.md`
- **Scope:** Claim A (`output/production_log_run_cycle_c119_gaps.md` §G-EC56, `output/engine-sheet/2026-12-09-g-ec54-tech-title/c120floors.js` / `.json`, `output/research-build/2026-12-08-stale-retired/plan.json`) and Claim B (`output/engine-sheet/2026-12-09-g-ec54-tech-title/titlesheet389.md`, `titlesheet389.js`, `recs389.js`, `docs/plans/2026-12-09-people-title-loose-words.md`).

---

## Claim A — G-EC56 (37 raises at C120)

**Verdict: `HOLDS-WITH-CAVEATS`**

The mechanism, helper completeness, and static floor math hold (+$1,100,149 across 37 restaged rows in `c120floors.json`). However, 37 is a static pre-fire **upper bound**, not a guaranteed realized count, because the 4-file VM runs D3/D4 in isolation from upstream Phase 5 lifecycle gates and employer events.

### Findings (Questions 1–4)

1. **Q1 (The skip — holds):**
   - `phase05-citizens/educationCareerEngine.js:122-130` (`careerStageClass_`): `'retired'` maps to `'RETIRED'` (`:128`) and `'senior'` maps to `'SENIOR'` (`:126`).
   - D3 `applyTrackedEmployerFloor_` (`phase05-citizens/generationalWealthEngine.js:794, 808-809`): `STAGE_FACTOR = { ENTRY: 0.75, MID: 1.0, SENIOR: 1.3 }`. `'RETIRED'` resolves to `undefined` (`if (!factor) continue;` skips), whereas `'SENIOR'` resolves to `1.3`.
   - D4 `applyUntrackedJobReference_` (`generationalWealthEngine.js:1044-1045` -> `jobReferencePay_` `:979-981`): `if (cls === 'STUDENT' || cls === 'RETIRED') return null;` causes `if (ref === null) continue;` to skip D4.
   - All 37 restaged rows in `c120floors.json` already have `Income > 0` (so D2 `:664-666` skipped them), non-sports clock/key, `Status=Active`, Tier 3–4, no `[IncomeHit]` marker, and a `BIZ-` or `SELF_EMPLOYED`/`UNTRACKED` employer — no other holdout blocked them before 12-08.

2. **Q2 (Phase order before `Phase5-GenerationalWealth` at `phase01-config/godWorldEngine2.js:771` — 37 is an upper bound):**
   - *No stage revert back to `retired`:* `Phase5-EducationCareer` runs *after* D3/D4 (`godWorldEngine2.js:772`), and `deriveCareerStageFromAge_` (`educationCareerEngine.js:438-460`) never outputs `'retired'` ("No age retires anyone... 45+ is senior"). (`utilities/citizenDerivation.js:157-158` sets `'retired'` at `>=65` only on intake minting at `:399`, never in the cycle loop.)
   - **Retirement in `Phase5-Generational` (`godWorldEngine2.js:749` -> `phase04-events/generationalEventsEngine.js:654-678, :1405-1470`):**
     - *Input:* 20 of the 37 floor-raised rows (31 of the 60 restaged rows in `plan.json`) are aged `>=68` (12 of the 37 are `>=70`) with `Status=Active`. `checkRetirement_` (`:1405-1416`) rolls `2%` (age 68–69) or `5%` (`70+`), `x0.5` for Tier 4. C120 is Spring/`Y3C16` (confirmed in `output/engine-sheet/2026-12-08-e369-cut3-bench/snaps/post120/Riley_Digest.json`), so there is no Dec/Jan multiplier and `getSeasonalLimits_` (`:975, 985`) caps retirements at **1 city-wide**.
     - *What breaks:* If one of those 20 retires at C120, `applyRetirementLife_` (`:1448-1470`) sets `Status='Retired'`, `CareerStage='retired'`, cuts Income to 40% pension, and clears `EmployerBizId`, causing D3 (`:800, 809`) and D4 (`:1037`) to skip (`-1` raise; modest single-cycle risk, exercised on restaged rows `POP-00484`/`POP-00355` at C121/C122 in `cut3-bench/RESULTS.md:112-113`).
   - **Death / hospital admission in `Phase5-Generational` (`generationalEventsEngine.js:316-400, :681-760`):**
     - *Input:* Natural death (`>=65` base 0.1%/yr-bucket `:1476`) sets `Status='deceased'`, skipped by D3 `:800`/D4 `:1037` (low probability, ≤1/cycle cap `:976`). Note: a *fresh* same-cycle hospital admission sets `StatusStartCycle=cycle`, which does **not** trigger `hospitalIncomeHit_` (`generationalWealthEngine.js:726-744`) or block D3 `:801`/D4 `:1038` on day 1; only pre-existing stays `>=2` cycles that take a pay cut in `runCareerEngine.js:1490-1496` set the marker (none of the 37 are currently hospitalized in `snap389`).
   - **`Phase5-Career` layoffs / reconciliations / promotions (`godWorldEngine2.js:745` -> `phase05-citizens/runCareerEngine.js`):**
     - *Input:* Moving `retired -> senior` unblocks `applyCustodyDismissals_` (`runCareerEngine.js:353`, only affects detained rows held past dial) and the career loop (`runCareerEngine.js:1463`, texture + extended hospital hit `:1478-1502`; `matchUnemployedToOpenings_` `:1810` still skips `age >= 65` and employed rows). Meanwhile `careerEmployerBook_` (`:404-452`), `applyPromotionDie_` (`:539-625`), `applyEmployerSuccess_` (`:627-690`), and `reconcileBusinessHeadcounts_` (`:2127-2227`) do **not** check `CareerStage` — they already covered Active `senior`/`retired`-stage tracked employees. Notably `BIZ-00020` (Baylight Construction Authority, `Growth_Rate: -2.6` in `snap/Business_Ledger.json`) employs 3 of the 37 (`POP-00802`, `POP-00809`, `POP-00192`).
     - *What breaks:* A layoff or headcount reconciliation cuts Income 12–20% and **clears `EmployerBizId`** (`runCareerEngine.js:255, :472, :2209`), removing the citizen from both D3 (`:805`) and D4 (`:1042`). An employer promotion (`+6-12%`, `:458`) reduces or eliminates the remaining D3 delta. Low per-cycle probability.

3. **Q3 (After the floors in the same fire — holds for the 37 restaged rows, caveat for the 52-row harness total):**
   - `processMoneyLoop_` (`generationalWealthEngine.js:372-575`) reads `Income` (`:419, 436`) for weekly savings/debt but never modifies `Income`. `Phase5-EducationCareer` (`godWorldEngine2.js:772`) updates `CareerStage`/`CareerMobility` without touching `Income`.
   - `applyOwnerDraw_` (`generationalWealthEngine.js:144, 1129-1247`) runs immediately after D3/D4 and overwrites `orw2[iIncome] = draw` (`:1229`) for non-heritage, Tier 3–4 owners in `Business_Ledger.Key_Personnel`. Inspecting `snap389/Business_Ledger.json`, **0 of the 37 restaged rows** are `Key_Personnel` owners (`BIZ-00061` lists `"Rev. Daniel Han"` without POPID or owner tag, and `POP-00757` is not among the 37).
   - *Side caveat on the 52-row harness total (`c120floors.json:75-85`):* Non-restaged `POP-00239` (Xiu Cello, Owner of `BIZ-00181` Mayday Movers) is moved `0 -> 44,000` by D3 (`c120floors.json` counts `+$44k` toward the `+$1.15M` total), whereas in a real fire `applyOwnerDraw_` immediately overwrites Xiu Cello's `Income` back to `$0` (`Annual_Revenue 291,361 - 8 * 44,000 < 0`).

4. **Q4 (Harness globals gap — holds):**
   - Every helper called by `applyTrackedEmployerFloor_` (`generationalWealthEngine.js:759`) and `applyUntrackedJobReference_` (`:1022`) — `isSportsLayerRow_`, `hospitalIncomeHit_`, `careerStageClass_`, `sectorCategory_`, `roleFieldOf_`, `roleSectorCategory_`, `jobReferencePay_`, `payProfileFromRow_`, `credentialRank_`, `skillTagField_`, `jobPayTable_`, `economicParameters_`, `median_`, `seedUnit_`, `PAY_EXPECTED_CREDENTIAL_` — is defined inside the 4 loaded files (`utilities/citizenDerivation.js`, `phase05-citizens/runCareerEngine.js`, `educationCareerEngine.js`, `generationalWealthEngine.js`). No external GAS file defines a conflicting override of those globals (`median_` at `applyPatternDetection.js:100` and `applyMigrationDrift.js:419` are function-scoped). The harness gap is purely procedural (running D3/D4 without D2, `applyOwnerDraw_`, or `Phase5-Career`/`Phase5-Generational`).

---

## Claim B — engine.389 Title Sheet

**Verdict: `HOLDS-WITH-CAVEATS`**

The code claims in the plan's changelog hold (with minor scoping caveats on minting and `Income <= 0`), and `recs389.js` does not falsify title, tag, or employer ledger columns (aside from one snapshot-timing wording note). However, placing `2041-Specific` in `ROLE_SECTOR_HINTS_` exposes an **unaliased comparison failure** in two downstream `roleFieldOf_` readers (D3 in-sector floor and career-hire re-roleing).

### Findings (Questions 5–7)

5. **Q5 (`docs/plans/2026-12-09-people-title-loose-words.md:68` code claims — holds with caveats):**
   - *D2 fills Income 0 only:* `phase05-citizens/generationalWealthEngine.js:664-666` (`if ((Number(row[iIncome]) || 0) > 0) continue;`, `continue` at `:665`). (`:628-647` also zeroes `deceased` and `<18` minors; `:635, 657` skip `retired`/`inactive` and non-empty `EconomicProfileKey`.)
   - *D3/D4 raise only:* `generationalWealthEngine.js:824-827` (`if (income < floor) { row[iIncome] = floor; ... }`) and `:1048` (`if (income < ref) { row[iIncome] = ref; ... }`).
   - *Intake/role-change `setCurrentField_(..., roleFieldOf_(...))` before `jobReferencePay_`:* Verified true for existing-citizen role edits at `phase05-citizens/processAdvancementIntake.js:950-953` (before `:971-974`) and `phase01-config/godWorldEngine2.js:1751-1754` (before `:1760-1763`).
   - *Caveat (`processAdvancementIntake.js:1206` vs `:1320-1325`):* New-citizen mints in `processAdvancementIntake.js` call `jobReferencePay_(newRoleType, '', profile._careerStage, seed)` with empty `SkillTags` (`''`) at `:1206`, and only stamp `SkillTags` (`roleFieldOf_`, falling back to `mintBizPool.fieldById`) *afterward* at `:1320-1325`. Also, existing-row role edits skip `setCurrentField_` if `RoleType` is unchanged (`:946`, `godWorldEngine2.js:1739`) or `roleFieldOf_` returns `null` (`educationCareerEngine.js:1014`).

6. **Q6 (`titlesheet389.js:41-44` exact-title unshift & `2041-Specific` — two downstream breakages):**
   - *Pricing (`jobReferencePay_` & `roleFieldOf_` survival — holds):* For `2041-Specific`, `SKILLTAG_FIELD_ALIASES['2041-Specific']` returns `'Tech & Innovation'` (`educationCareerEngine.js:985`), so `skillTagField_('2041-Specific')` is truthy. Thus `roleFieldOf_` (`:1010`: `return (cat && skillTagField_(cat)) ? cat : null;`) preserves `'2041-Specific'` rather than collapsing to `null` or `'Tech & Innovation'`, and `jobReferencePay_` (`generationalWealthEngine.js:985, 991`) prices the 7 titles in `pay.byCat['2041-Specific']` (`105k–175k`), not Tech's (`145k–245k`).
   - **Breakage 1 — D3 in-sector test (`phase05-citizens/generationalWealthEngine.js:812-822`):**
     - *Input:* A `2041-Specific` title at a `Tech & Innovation` tracked employer — e.g. `POP-00135 Mina Linas` (`Sea Level Monitoring Technician` at `BIZ-00002 DigitalOcean`), `POP-00445 Sam Fazio` & `POP-00482 Catherine Santos` (`Digital Twin Architect` at `BIZ-00052 Civis Systems`), or `POP-00801 Maurice Franklin` (`Drone Fleet Coordinator` at `BIZ-00052 Civis Systems`).
     - *What breaks:* `sectorById[employer]` (`generationalWealthEngine.js:791`, `runCareerEngine.js:81`) is `'Tech & Innovation'`, while `jobField = roleFieldOf_(row[iRole])` (`:812`) returns unaliased `'2041-Specific'`. At `:815` (`jobField && bizField && jobField !== bizField`), `'2041-Specific' !== 'Tech & Innovation'` triggers the same G-EC55 mismatch: D3 treats these workers as **out-of-sector** at Tech employers and caps their floor at `Math.min(2041_band, Math.round(avg * factor))` instead of Tech's `avg * factor` (no drop on the 4 live rows today because their pay is already `>= avg * factor`, but caps future hires or lower earners at Civis `avg 230k` / DigitalOcean `avg 153.7k`). (Same bug visibly hits `POP-00359 Soira Flesher` under `'The Vulnerable'` in `titlesheet389.json:1310-1315`.)
   - **Breakage 2 — Rehire / civic-mover cross-field re-role (`phase05-citizens/runCareerEngine.js:1972-1988, :2045-2060`):**
     - *Input:* An unemployed or climbing citizen holding a 2041 title (`roleFieldOf_` returns `'2041-Specific'` once moved out of `'Tech & Innovation'`) and `SkillTags: '2041-Specific'`, hired into a `'Tech & Innovation'` business via same-field match (`tagsInCategory_` at `:1918` aliases `'2041-Specific'` to `'Tech & Innovation'`).
     - *What breaks:* `:1973-1974` (`var curField = roleFieldOf_(hRow[iRoleM]); if (curField !== cat)`) compares unaliased `'2041-Specific'` against `cat` (`'Tech & Innovation'`), evaluates `true`, logs `Career-FieldChange`, and **overwrites their 2041 title** with `SETTLE_ROLES_BY_FIELD['Tech & Innovation']` (e.g. `'Junior Software Developer'`) and re-prices them into Tech (`:1976-1987`; same at `:2046-2059`).
   - *(Note: `processAdvancementIntake.js:2085-2086` and `applyBusinessDynamics.js:127-129` normalize `roleFieldOf_` through `skillTagField_`, so mints and heritage business-field draws do not share this bug.)*

7. **Q7 (`recs389.js` stated reasons vs ledger record — holds with two minor caveats):**
   - Verified `titlesheet389.json` and `snap389/Simulation_Ledger.json` across all 79 entries: every claim about `RoleType`, `SkillTags`, `EmployerBizId`/`Business_Ledger.Sector`, `Tier`, and `EconomicProfileKey` (including `"Childcare Provider / Daycare Owner"` on `POP-00328` & `POP-00457` for `recs389.js:71`, `"Journalist / Reporter"` on `POP-00057` for `:41`, and `"K-8 Teacher"` on `POP-00198` for `:60`) matches the citizen's record.
   - *Caveat 1 — `recs389.js:10` (`Retired Estuary Power & Gas Engineer`, `titlesheet389.md:24`):* States `"pension already set, future pricing only"`, but on `snap389` (`titlesheet389.json:2416-2429`) `POP-00594 Robert Corliss` has `Income: 0`. His catch-up pension is scheduled for C121 (`docs/plans/2026-12-09-people-title-loose-words.md:34`), so `"already set"` assumes landing after C121 rather than describing the C119 snapshot state.
   - *Caveat 2 — `recs389.js:70` (`Community College Student`, `titlesheet389.md:68`):* States `"a student; \"community\" caught it"`, which matches `RoleType` literally, though `POP-00728 DeShawn Avery` carries `CareerStage: "mid-career"` (`titlesheet389.json:2983`, `Income: 59,200`, `EconomicProfileKey: "Childcare Provider / Daycare Owner"`) — which is why moving him to `Education` raises next-fire pay `59.2k -> 78.3k` (`jobReferencePay_` `:981` would return `null` on a true `student` stage).
