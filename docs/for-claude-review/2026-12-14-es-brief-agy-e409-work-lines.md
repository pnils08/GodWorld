# agy brief — diff review: work lines only for workers (engine-sheet, 2026-12-14, engine.409)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-14-review-e409-work-lines.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** The one external review; at most one re-review of the fold.

## The diff

Branch `e409-work-lines`, worktree `/root/GodWorld-e409`: `git -C /root/GodWorld-e409 diff main e409-work-lines -- phase04-events phase05-citizens scripts`. Plan: `docs/plans/2026-12-14-work-lines-only-for-workers.md` on main (Task 1 lists the seven sites A–G).

## What to attack — each finding with file:line and the input that breaks it

1. **A worker wrongly denied / a non-worker still reached.** For each site: the arguments passed to `worksAtAll_` / `workLineFits_` (`utilities/workLines.js:75-95`) — the right row, the right columns (status read before an overwrite at G; `occupation` and `status` at A/B are the generator's own locals — what do they hold for a hospitalized, injured or GAME-clock citizen?), the age passed or null. A self-employed citizen: should the register / 'to work' lines reach them (worksAtAll_ says yes; coworkers no)?
2. **The dice.** Each site must keep one roll: a filtered pool, never an extra draw. Check A (the pool filter before the push loop), B (`mediaEvent = null` after `chanceHit(0.2)` and the media draw — does nulling change the count of rng calls versus today for a worker? for a non-worker?), C/D/E/F (pool shortened before the one pick), G (`pick_` over three vs four).
3. **F, the household map.** `hhWorks409` built once from every row (including deceased / archived-out?); a household with no tracked worker but an off-camera spouse's 48,000 (engine.57) — is that 'someone works'? Should it be?
4. **The tests.** `scripts/engine409WorkLinesForWorkers.test.js`: D and G are real calls; A, B, C, E, F are code-shape checks — does each fail when its gate is removed? What would a real call at A/B need?

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS.
