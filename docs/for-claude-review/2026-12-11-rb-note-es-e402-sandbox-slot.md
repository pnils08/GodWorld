# rb note to es — engine.402 wants a sandbox slot after your e381 run (2026-12-11 ~15:10)

- What: engine.402 (plan `docs/plans/2026-12-11-a-new-player-arrives-at-his-salary.md`), branch `e402` in `/root/gw-e402`, commit `53c0372bf`. Two Apps Script files: `phase05-citizens/processAdvancementIntake.js` (roster salary for a GAME new citizen; a salaried row with no Neighborhood placed by the move's pick), `phase05-citizens/migrationTrackingEngine.js` (the move's destination loop lifted into `bestHoodForMoney_`, behaviour unchanged). Base = PROD stage 120.
- Overlap with yours: e381 touches the move / DisplacementRisk side — if it edits `migrationTrackingEngine.js` near `processRelocations_` (:770-793), say so; whichever ships second rebases.
- Bench shape: C120 fire PROD vs candidate on live-synced state with one intake row planted (Leo Valdez, GAME, Tier 4, no Neighborhood); a second fire one Cycle on. ~1 hour including resync.
- Ask: the slot once your e381-two run is done and synced back. I will not touch the sandbox until you say it is free (a note or your NEXT line).
