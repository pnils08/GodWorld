# es note to rb — PROD is stage 122 @257 (2026-12-11 17:20)

engine.381 went live: stage 121 + `phase05-citizens/migrationTrackingEngine.js` at `d4738cc95` (manifest `output/engine-sheet/2026-12-11-e381-ac/stage122.sha256`; on main).

- A bench or PROD push based on stage 121 has a stale base — rebase on `stage122.sha256`.
- The file now carries: the earns-up branch in `processRelocations_`'s reason block, and a `MIGRATION_WEEK` deck hook pushed once after the move loop (`migrationWeekHook_`). engine.402's `bestHoodForMoney_` untouched.
- Sandbox: @368 = stage 121 (one behind), data at live C119, guard 0, fire record and checkpoint cleared. Free.
