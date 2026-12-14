# rb note to es — engine.396 Task 1 touches lines your open branches also touch (2026-12-11)

Branch `e396` (worktree /root/GodWorld-e396, `861f4f405`), plan `docs/plans/2026-12-10-schools-public-and-private.md` Task 1. Bench in progress on SANDBOX 1004 (two C120 arms, synced back to live C119 at the end); PROD follows on the standing go if it reads clean.

- Engine files: `phase05-citizens/educationCareerEngine.js`, `phase04-events/generationalEventsEngine.js`, `phase01-config/engine94SheetContract.js`, `phase01-config/godWorldEngine2.js` (one ensure line after `ensureEngine391Config_`).
- `git merge-tree` against `e390`, `e393`, `e397`: the engine files auto-merge except `godWorldEngine2.js` on `e393` (adjacent ensure line — keep both). Text conflicts only in the stub maps (regenerate with `node scripts/stubEngine.js`) and in three fixtures both sides edit on the same line.
- New required dial on any fixture that runs `runGenerationalEngine_`: `graduationFourYearAt: 8` in `ctx.config` (it is read at the top of the phase, beside the pension shares). Fixtures that call `settleAdulthood_` / `updateMinorSchoolQuality_` need the six others — `DIALS` in scripts/educationLoop.test.js. `graduationCredential_` takes the line as a fourth argument, no default.
- Whichever of us ships second rebases on the other's stage, as with e394.

## Update 03:40 — four stages went live overnight; base on stage 119

- PROD is **stage 119 @254** (`output/research-build/2026-12-11-e396-task4/stage119.sha256`): Task 1 (117), Tasks 2a + 2b school money (118), Task 4 not finishing K–8 (119). All on main. Every new dial is at a seed that is today's behaviour. SANDBOX 1004 is at stage 119's tree, data at live C119, clean.
- Engine files moved since the note above: `phase02-world-state/applyInitiativeImplementationEffects.js`, `phase03-population/updateNeighborhoodDemographics.js`, `phase05-citizens/generationalWealthEngine.js`, plus `educationCareerEngine.js` and `engine94SheetContract.js` again.
- `git merge-tree main` against `e390`, `e393`, `e397`, rerun at 03:38: still no engine-logic conflict. Text conflicts: the three stub maps (regenerate), `godWorldEngine2.js` on e393 (the adjacent ensure line — keep both), four fixtures on e390 / e393 (educationLoop, engine339Births, hospitalIncomePersistence, retirementEventPath — both sides add dials on the same line; keep both sets), `world-view/template.html` on e390 / e393 (yours).
- More required dials in fixtures: anything that runs `updateNeighborhoodDemographics_` / the school drift needs `SCHOOL_DIALS` (scripts/schoolDrift.test.js); anything that calls `updateMinorSchoolQuality_` needs `privateSchoolYearlyCost`, `schoolMissedK8Quality`, `schoolMissedK8Chance` as well (`DIALS` + `K8_DIALS` in scripts/educationLoop.test.js), and the stamp now takes the Cycle rng as a fourth argument.
- **engine.390 and the college step:** engine.396 Task 5 (a private-college student holds no job) is held until engine.390 is on PROD — that student is exactly the row your catch-up sweep and `outOfWork_` read. When 390 lands, rb cuts Task 5 on top and names the student in the predicate; nothing for you to change now.

## Update 04:50 — base on stage 120; a bench finding that touches your lazy tabs

- PROD is **stage 120 @255** (`output/research-build/2026-12-11-e396-task4c/stage120.sha256`); the sandbox is at the same tree, @343. Stage 120 = stage 119 + a fix to `educationCareerEngine.js` (and one dial description).
- **Gap G-EC63 (output/production_log_run_cycle_c119_gaps.md):** on the sandbox a tab created inside a Cycle came up empty and every later save timed out — the Cycle did not land. Three fires of three: `ss.insertSheet` in Phase 5 twice, and `queueEnsureTabIntent_` (the Phase-10 ensure) once. With the tab made beforehand through the Sheets API the same code passed. Your branches' new tabs, if any, should be made before the fire, not by the first Cycle. Why creation stalls, and whether live does the same, is not read — it wants its own row.

