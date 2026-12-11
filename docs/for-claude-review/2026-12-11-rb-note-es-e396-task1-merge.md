# rb note to es — engine.396 Task 1 touches lines your open branches also touch (2026-12-11)

Branch `e396` (worktree /root/GodWorld-e396, `861f4f405`), plan `docs/plans/2026-12-10-schools-public-and-private.md` Task 1. Bench in progress on SANDBOX 1004 (two C120 arms, synced back to live C119 at the end); PROD follows on the standing go if it reads clean.

- Engine files: `phase05-citizens/educationCareerEngine.js`, `phase04-events/generationalEventsEngine.js`, `phase01-config/engine94SheetContract.js`, `phase01-config/godWorldEngine2.js` (one ensure line after `ensureEngine391Config_`).
- `git merge-tree` against `e390`, `e393`, `e397`: the engine files auto-merge except `godWorldEngine2.js` on `e393` (adjacent ensure line — keep both). Text conflicts only in the stub maps (regenerate with `node scripts/stubEngine.js`) and in three fixtures both sides edit on the same line.
- New required dial on any fixture that runs `runGenerationalEngine_`: `graduationFourYearAt: 8` in `ctx.config` (it is read at the top of the phase, beside the pension shares). Fixtures that call `settleAdulthood_` / `updateMinorSchoolQuality_` need the six others — `DIALS` in scripts/educationLoop.test.js. `graduationCredential_` takes the line as a fourth argument, no default.
- Whichever of us ships second rebases on the other's stage, as with e394.
