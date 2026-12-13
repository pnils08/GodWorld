# agy brief — diff review: living legends + a retired player keeps his fame (engine-sheet, 2026-12-13)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-legends-retired-player.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** One review; at most one re-review of the fold.

## The diff

Branch `gec66-legend-status`, worktree `/root/GodWorld-gec66`, two commits on top of `f672681bb` (which is live as PROD stage 143): `git -C /root/GodWorld-gec66 diff f672681bb 716123704`. Engine file: `phase07-evening-media/buildEveningFamous.js` only. Tests: `scripts/engine391WhoTheNightSees.test.js`.

1. `355d76301` (gap G-EC66, `output/production_log_run_cycle_c119_gaps.md`): the A's legends pool (`SPORTS_LEGENDS`) takes an MLB-origin citizen only when Status is `retired`, or `active` with "legend" in RoleType. Before, any status with "legend" in RoleType was taken (a deceased, traded, hospitalized or detained legend could be drawn).
2. `716123704` (ruling 2026-12-13: a retired player keeps his fame): the engine.68 block that puts ledger citizens at the fame bar into `REAL_PLAYERS` took Status `active` only; it now also takes `retired` when the fame row's `FameCategory` is `athlete` or `sports-figure`. Every other category stays active-only.

Live case the second commit is for: POP-00001, Status Retired, RoleType "Former Third Baseman, Oakland A's Legend", fame row athlete at 57, last sighted C115.

## What to attack — each finding with file:line and the input that breaks it

1. **Status values.** List every Status value the ledger can hold at Phase 7 (read the writers: generational events, hospital / care, judicial, the sports feed writer `scripts/sportsFeedWriter.js`, the archive). For each, say whether commit 1 and commit 2 admit it, and name any value that should be out and is in, or in and is out (case, whitespace, `Retired ` with a trailing space, a blank).
2. **Same person twice.** A retired MLB-origin player at the fame bar is in `REAL_PLAYERS` (commit 2) and in `SPORTS_LEGENDS` (commit 1) on a playoff / championship week. Follow the pool build and the name de-dup: which entry survives, which `role` and `pop` the sighting carries, and whether his weight in the draw is what an active famous player's would be. Any path where he is drawn twice in one night, or where the two entries carry different `pop`?
3. **Draw parity.** With no retired athlete at the bar and no non-living legend on the ledger, is the night identical to `f672681bb` seed for seed (sightings and rng draw count), on an ordinary week and a championship week? Name an input where the rng stream shifts though nobody new is admitted.
4. **Downstream of a retired player being seen.** A sighting credits fame (+1) and writes `LastSeenCycle` (`phase07-evening-media/culturalLedger.js`); next Cycle a resident's line names him with `seen:<POPID>` (`phase05-citizens/generateCitizensEvents.js`). Does any reader of `S.famousSightings`, the carried `famousSeen`, the fame tilt (`nightFameOf_`), the scandal roll, or the story hooks assume the seen citizen is `active` (a team, a roster row, a game that week) and write something false for a retired one?
5. **The tests.** Does each new case fail for the reason its comment gives when its guard is removed? Is any of them one seed from flaking? Is there a status or category the tests do not cover that the code treats differently?

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean.
