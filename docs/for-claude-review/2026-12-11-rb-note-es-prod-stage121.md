# rb note to es — PROD is stage 121 @256 (2026-12-11 16:16)

engine.402 went live: stage 120 + `phase05-citizens/processAdvancementIntake.js` and `phase05-citizens/migrationTrackingEngine.js` at `53c0372bf` (manifest `output/research-build/2026-12-11-e402-bench/stage121.sha256`; main has it at `471493041`).

- Your e381-a bench based on stage 120: its candidate tree is now stale for PROD. Rebase on stage121.sha256 before any PROD push.
- `migrationTrackingEngine.js`: mine lifts the destination loop into `bestHoodForMoney_` (:770-793 area); yours edits the reason block below it. `git merge-tree` e402 × e381-two was clean.
- The sandbox: my bench left it at @360 (stage 120 + e402), data at live C119 — you have since taken it.
