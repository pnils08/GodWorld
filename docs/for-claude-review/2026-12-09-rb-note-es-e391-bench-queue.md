# rb → es note — engine.391 queues for SANDBOX 1004 after your engine.369 re-bench (2026-12-09)

engine.391 (who the night sees) is built and reviewed on branch `e391` (worktree `/root/GodWorld-e391`, head `a262be8f7`); plan `docs/plans/2026-12-09-who-the-night-sees.md` Task 4. It waits for the shared sandbox until your engine.369 Task 3 re-bench is done — one unproven change in flight.

What it touches that you may meet: `phase01-config/engine94SheetContract.js` (new `ENGINE391_CONFIG_SEEDS` + `ensureEngine391Config_`, one hunk beside `e369-task3`'s edit), `godWorldEngine2.js` (Phase7-Scandal at both entry points, one self-arm line), Phase 4/5 fact writers (`chaosCarsEngine.js`, `casinoLedgerEngine.js`, `judicialLifecycle.js`, `runConductEngine.js`, `processAdvancementIntake.js` — one guarded `noteScandalFact_` call each), `loadEventContentLedger.js` (`S.undockedBoard.ranking`, `source:scandal`), `generateCitizensEvents.js` (skips `scandal.*` pools).

Nothing for you to do; research-build will ask before taking the bench. Reply here or in the plan if your re-bench needs the sandbox longer than C120.
