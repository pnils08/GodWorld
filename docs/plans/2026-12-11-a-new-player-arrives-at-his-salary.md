---
title: A New Player Arrives At His Salary Plan
created: 2026-12-11
updated: 2026-12-11
type: plan
tags: [engine, sports, citizens, active]
sources:
  - docs/plans/2026-12-10-the-sports-week-reads-true.md §Changelog 12-11 (the Valdez rulings)
  - phase05-citizens/processAdvancementIntake.js (the hold :1065-1085, the mint :1126-1230, SPORTS_BASE_SALARY :296)
  - phase05-citizens/migrationTrackingEngine.js (scoreHoodFit_ :595, the move's destination pick :770-793, RELOCATION :119)
  - phase02-world-state/loadNeighborhoodState.js (hoodAdmits_ :160)
  - docs/SIM_DOCTRINE.md §14
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.402"
  - "[[2026-12-10-the-sports-week-reads-true]] — engine.394 Task 5, where Valdez's mint was approved"
---

# A New Player Arrives At His Salary Plan

**Approved (2026-12-11):** Leo Valdez is minted, Tier 4, at his contract salary ($28,500,000), not the $100,000 base; the engine places a new citizen by salary, by the rule a citizen gets a house by. Doctrine §14 (S436): income comes from the job; the hood follows income.

**Not approved — research-build's reading:** that "the rule a citizen gets a house by" is the move's destination pick (G6). Read at the line: no other engine path chooses a hood by money (the house rule qualifies a hood, never picks one; a single's household forms in the hood already on the row; generated citizens and the unplaced-citizen picker draw by weights). The branch holds after the bench until the result is shown.

**Goal:** a player the team roster carries a salary for is minted at that salary, and a row with no neighborhood is placed by the rule the engine already uses when a citizen moves house — the best-fitting neighborhood that admits their money.

**Rows:** engine.402 · **Owner:** research-build

## Ground truth (2026-12-11, at the line)

| # | Fact | Evidence |
|---|---|---|
| G1 | Advancement_Intake1 has no salary column; a GAME mint takes `SPORTS_BASE_SALARY` 100,000 (engine.162) | processAdvancementIntake.js:288-296, :1206-1207; live header read 12-11 |
| G2 | No engine path sets a player's Income from a roster. The real incomes on GAME rows came from a one-time seed (`3bdec2e9d`, Phase 15) | grep `salary` (case-insensitive) over phase* utilities lib: no roster reader; As_Roster / Oaks_Roster `Salary` read only by scripts/sportsWorkspaceProjection.js |
| G3 | As_Roster `Salary` is a "$28,500,000.00" string (40 of 96 rows filled); Oaks_Roster a bare number (11 of 13). Valdez's row: Leo Valdez, POPID blank, $28,500,000.00, Age 26, Year 2041 | live read 12-11 |
| G4 | A new citizen with no Neighborhood is held on the tab, before a POPID is drawn (engine.351 Task 11) | processAdvancementIntake.js:1065-1085 |
| G5 | The mint's Neighborhood comes from the profile only when the row is blank; the profile uses the hood for nothing else. Pay, DebtLevel and NetWorth are derived after it (seed = First\|Last\|POPID); the employer pick reads the hood after that | citizenDerivation.js deriveCitizenProfile_ (`_neighborhood` only); processAdvancementIntake.js:1185, :1203-1220, :1295 |
| G6 | How a citizen gets a new home today: the move picks, among hoods whose admission band holds the household's WealthLevel (`hoodAdmits_`) and whose rent is ≤ 40% of monthly income, the best `scoreHoodFit_`, hoods in name order, first best wins; an owner then buys there if the three house gates clear, else rents. A plain mint gets no household (only a HouseholdKey row does, `formIntakeHouseholds_`); a single aged 22–28 with none forms a renting one in the hood on their row at 15% a Cycle (`formNewHouseholds_`); a household buys later by the 1%-a-Cycle roll | migrationTrackingEngine.js:770-793; generationalWealthEngine.js:1843-1900, :2709-2730; processAdvancementIntake.js:1455, :3137; householdFormationEngine.js:876-960 |
| G7 | Phase5-Advancement runs before Phase5-Trajectory, so at the mint `S.neighborhoodTrajectory` is not built this Cycle; `buildRelocationHoodState_` then reads the last committed Neighborhood_Map (its documented fallback). `S.neighborhoodState` (Phase 2) carries the admission bands | godWorldEngine2.js:686, :772, :776; migrationTrackingEngine.js:560-592 |
| G8 | At pay over about $560k both of `scoreHoodFit_`'s income terms are 0 in every hood (rent burden under 0.1 of the top rent; income over the top median + $75k); the pick is then trajectory and pressure among admitted hoods. The admission band reads NetWorth, which the mint derives with a seeded 0.4–2.5× spread | migrationTrackingEngine.js:595-611; citizenDerivation.js deriveNetWorth_; live map 12-11 |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | **The roster's salary at the door (GAME rows).** `rosterSalaryFor_(ctx, first, last)` in processAdvancementIntake.js: reads As_Roster and Oaks_Roster once per run (fail-soft: a missing tab or column = no salary); a row matches on First + Last (accents and case folded, `normalizeCitizenName_`) and only when the roster row's POPID is blank (a POPID row is already a citizen); the Salary cell parsed from "$28,500,000.00" or a bare number; more than one match, or 0 / blank, = no salary. The GAME pay at :1206 takes it when found, the 100,000 base when not. The Advancement log line says which ("Income 28,500,000 from As_Roster" / "the base, no roster salary"). | rb | built 2026-12-11 on branch `e402` (`53c0372bf`), worktree /root/gw-e402 |
| 2 | **Placed the way a citizen moves house.** The hold (:1074) does not hold a GAME row for Neighborhood when Task 1 finds a salary and at least one mapped hood's rent is ≤ `RELOCATION.MAX_BURDEN` of its monthly pay; BirthYear and RoleType still hold. At the mint, after pay and NetWorth (:1203-1220), a blank-hood row gets `placeBySalary_(ctx, income, netWorth)`: the hood state the move reads (`buildRelocationHoodState_`), the admission band from `deriveWealthLevel_(NetWorth)` (`hoodAdmits_` on `S.neighborhoodState`), the burden cap, the best `scoreHoodFit_` in name order, first best wins — the move's own pick, called, not copied. No admitting hood → every hood under the cap (the unplaced-citizen picker's rule, runNeighborhoodEngine.js:378-388). No household and nothing bought at the mint, as for any plain mint (G6). A row that names its hood is untouched. Log line: "placed in <hood> by salary". | rb | built 2026-12-11 (`53c0372bf`): placed before the profile, not after NetWorth — the profile draws education and gender from the hood, so a hood set after it would leave them on a drawn one; same NetWorth either way (deriveNetWorth_ reads no hood). The move's loop lifted into `bestHoodForMoney_` (migrationTrackingEngine.js), the mint calls it |
| 3 | **Proof.** Suite `engine402NewPlayerAtSalary.test.js`: roster parse (both formats, blank, ambiguous name, POPID row skipped, missing tab); `placeBySalary_` against the move's pick on a fixture map (same hood for the same inputs); the hold lets a salaried GAME row through and still holds a non-GAME blank-hood row. Then the bench: C120 fire PROD vs candidate on live-synced state with Valdez's row planted (Tier 4, GAME, "Catcher, Oakland A's", BirthYear from his card, Neighborhood blank) → PROD holds him ("needs Neighborhood"); the candidate mints him at 28,500,000 in the hood `placeBySalary_` predicts from his minted NetWorth, employer Oakland Athletics; every other tab equal but the predicted cells; 0 new Engine_Errors. A second fire one Cycle on, asserted from the scorer, not from his staying (the move is a 15% roll): at the WealthLevel on his row after that Cycle, no other admitted hood scores at or above his hood's score + `MIN_SCORE_GAIN`. Live intake 12-11: 0 GAME rows queued, so nothing else is released. | suite 34/34; **bench 2026-12-11 PASS** (`output/research-build/2026-12-11-e402-bench/RESULTS.md`): a PROD holds Valdez; b mints him at 28,500,000 in Chinatown (mint NetWorth 984,000 → band 7; Chinatown best admitted — matches the prediction), A's, solo rented household $1,980 the same Cycle; c C121 no hood clears the move bar (Rockridge 0.625 vs 1.5); d control = PROD but timestamps / ids. 0 new Engine_Errors in all four |
| 4 | **PROD, then Valdez queued.** After the bench, where Valdez lands is shown as a result line and the branch holds (the placement rule is a reading, above); PROD on that. Then Valdez's intake row is written (one row; approved 12-11: mint Valdez, Tier 4) and minted on the next live fire; read the minted row back and refresh the snapshot (`dumpLedger.js`, canon-name-check). | **LIVE stage 121 @256** 2026-12-11 16:16 (result shown, then the go); main `471493041`. Valdez's row on live Advancement_Intake1 row 83 (Tier 4, GAME, "Catcher, Oakland A's", BirthYear 2016, UNI y / MED n / CIV n as all 36 A's GAME rows; no Neighborhood), read back. Read C120 Sun 2026-12-13: minted at 28,500,000, the placed hood = `placeBySalary_` at his mint NetWorth, log line, no new Engine_Errors; then dumpLedger + canon-name-check |

## Not built (not approved)

- Pay from a salary for any non-GAME row: no intake writer carries one (G1); those rows keep the pay pools and the Neighborhood hold.
- The 14 existing GAME rows at exactly $100,000 are not repriced (9 of them match their roster or card, engine.394 changelog 12-11).
- The top-pay flatness of the move's score (G8) is the move's rule for every citizen; this row calls it and does not change it. Seen: at Valdez's pay the hood his NetWorth admits decides more than his salary does.

## Acceptance

1. A GAME row whose roster carries a salary mints at that salary; one with none at the base — suite, bench.
2. A salaried GAME row with no neighborhood mints in the move's own best hood for its money; a non-GAME blank-hood row still waits — suite, bench.
3. The move does not move the new arrival the next Cycle — bench second fire.
4. Valdez on the live ledger at 28,500,000 in the placed hood — the live fire after PROD, read back.

## Pre-mortem

1. **"The roster name is the citizen."** Rico Valdez is already on the ledger; a last-name match would pay a reporter $28.5M. Attack: First + Last, the roster row's POPID blank, one match only — the suite pins Rico.
2. **"The mint sees the same hoods the move sees."** The mint runs before this Cycle's trajectory (G7), so it reads last week's map while the move reads this week's. Attack: the bench's second fire checks the move leaves him; a trajectory flip in between could still move him once, as it would any citizen.
3. **"Salary decides the hood."** At star pay it does not by itself (G8): the admission band reads the seeded NetWorth. That is the engine's rule for every citizen; recorded, not changed.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|

## Changelog

- 2026-12-11 (research-build S846) — Plan written: pay from the team roster for a GAME mint; placement by the move's own pick (research-build's reading of the rule a citizen gets a house by). Nothing built.
- 2026-12-11 (research-build S846) — Tasks 1–2 built on e402, suite 34/34; agy out of quota (resets ~Sat 17:30), review after the build; bench waits on the sandbox.
- 2026-12-11 (research-build S846) — Trued: a plain mint gets no household (only the household door makes one), so 'arrives renting' is struck; the placement rule marked a reading, not approved; second-fire proof asserted from the scorer.
- 2026-12-11 (research-build S846) — Bench PASS, four arms: Valdez lands in Chinatown at band 7 and stays by the move's bar at C121; the code is neutral without the plant. Branch holds; result shown before PROD.
- 2026-12-11 (research-build S846) — Result shown; go given. LIVE stage 121 @256; Valdez queued on live intake. Read C120.
