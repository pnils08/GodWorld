# agy brief — attack two reads: G-EC56 (37 pay raises at C120) and the engine.389 title sheet (engine-sheet, 2026-12-09)

**Read-only. Write only `output/antigravity/2026-12-09-review-e389-titlesheet-gec56.md`.** No scripts, no sheet reads, no tests, no network.

## Claim A — G-EC56 (the one that matters before Sunday)

`output/production_log_run_cycle_c119_gaps.md` §G-EC56; list `output/engine-sheet/2026-12-09-g-ec54-tech-title/c120floors.json` (script `c120floors.js`). Claim: research-build's 12-08 batch moved 60 Active rows' CareerStage `retired` → `senior` (`output/research-build/2026-12-08-stale-retired/plan.json`); the weekly floors D3 `applyTrackedEmployerFloor_` and D4 `applyUntrackedJobReference_` (`phase05-citizens/generationalWealthEngine.js` ~:759, ~:1022) skipped those rows while the stage read retired, and at the C120 fire they raise 37 of them (+$1.10M; Xavier Robinson POP-00711 95,887 → 199,300 the largest). The harness (four pay files in one vm) was checked against a real bench fire: `d4check.js`, 14 of its 15 floor moves matched what SANDBOX @302 wrote at C120.

Attack:
1. The skip. Does `careerStageClass_` (`phase05-citizens/educationCareerEngine.js`) map `retired` to a class that gets no D3 factor / a null `jobReferencePay_`, and `senior` to SENIOR? Any other reason these rows were held out before 12-08?
2. Phase order at C120. Between the fire's start and `Phase5-GenerationalWealth` (`phase01-config/godWorldEngine2.js:771`), what can change these rows first: the Phase 4 retirement event (`phase04-events/generationalEventsEngine.js`, age-based Status Retired), the career engine (`runCareerEngine.js` :353, :1463), a stage re-derivation that writes `retired` back, a layoff, a hospital admission? Each one that runs earlier makes the 37 an upper bound — name which and how likely.
3. After the floors in the same fire: does anything lower or overwrite the raised Income (owner draw `applyOwnerDraw_`, money loop, career setbacks) for these rows?
4. The harness gap: it loads `utilities/citizenDerivation.js`, `phase05-citizens/runCareerEngine.js`, `educationCareerEngine.js`, `generationalWealthEngine.js` only. Any global the floors call that is defined elsewhere in the real project and would price differently?

## Claim B — the title sheet

`output/engine-sheet/2026-12-09-g-ec54-tech-title/titlesheet389.md` (built by `titlesheet389.js`, suggestions in `recs389.js`); plan `docs/plans/2026-12-09-people-title-loose-words.md`.

5. The code claims in the plan's 2026-12-09 S824 changelog line: D2 fills Income 0 only, D3/D4 raise only, the intake and role-change doors stamp `roleFieldOf_` onto SkillTags before pricing (`processAdvancementIntake.js:952`, `godWorldEngine2.js:1753`). True at the line?
6. The pricing model in `titlesheet389.js`: an exact-title rule put first in `ROLE_SECTOR_HINTS_` to price a title under another field. Does `roleFieldOf_` then return that field for every reader (D3's in-sector test, `skillTagField_` filtering — e.g. does `2041-Specific` survive `roleFieldOf_`'s `skillTagField_` check, so the 2041 class prices at its own band and not Tech's)?
7. Any suggestion in `recs389.js` that contradicts the person's own record on the ledger columns the sheet shows (title, tag, employer). Sim judgments are the builder's; flag only a suggestion whose stated reason is false.

Each finding: file:line, input, what breaks. Verdict per claim: HOLDS / HOLDS-WITH-CAVEATS / WRONG. Short.
