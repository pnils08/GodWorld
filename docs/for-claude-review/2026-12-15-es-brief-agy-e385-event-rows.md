# agy brief — diff review: event rows say what they are (engine-sheet, 2026-12-15, engine.385)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-15-review-e385-event-rows.md`, committed alone. No sheet read or write, no cron, no fire.** Advice, not a gate. The ruling is the builder's (2026-12-08, "Yes file 1 to 4") — attack the code, not the ruling.

## The diff
`git -C /root/GodWorld/.claude/worktrees/e385 show ce8868946` (branch `e385-event-rows`). Plan: `docs/plans/2026-12-15-event-rows-say-what-they-are.md`.
- `phase10-persistence/recordWorldEventsv3.js`: EventType = the event's `subdomain` or `subtype` when set, else the old domain switch. A `subdomain: 'texture'` event with no hood keeps Neighborhood blank; the rng draw is still made and discarded (shared stream unchanged).
- `phase02-world-state/updateTransitMetrics.js` `loadPreviousCycleEvents_`: skips Domain FAITH and EventType `texture` rows of the previous Cycle (station tally + major count).
- `scripts/buildCivicVoicePackets.js`: the two event maps read `EventDescription` first.
- New test `phase10-persistence/recordWorldEventsv3.test.js` (11 asserts; 7 fail on the old code).

## What to attack — file:line and the input that breaks it
1. Every producer pushing onto `S.worldEvents` (grep `worldEvents.push` across phase*/): does any set `subdomain` or `subtype` to something that is not a type word (an id, an evidence string, a number, an object)? `generateCrisisBuckets.js:476` sets `subtype` on an arc object — confirm it never reaches `S.worldEvents`.
2. Readers of the V3 tab's EventType or Neighborhood (scripts/, lib/, dashboard/, world-view/, scripts/engine-auditor/, phase*/): any that keys on the old type values, or breaks / misplaces on a blank hood. Readers of `S.worldEvents` in memory are not affected (the row is built at write time) — say so if you find otherwise.
3. Transit: the skip runs before the per-hood tally and `countMajorEvents_`; anything else in `updateTransitMetrics.js` that reads the loaded events and now sees fewer; pre-385 rows (EventType `misc-event`) at the first fire after deploy.
4. The rng: is the draw count truly unchanged for every input (hooded, hoodless, texture, non-texture)?
5. Tests: does each assertion fail when its change is reverted; anything the test stubs that hides a real failure.

## Form
A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then clean checks. Then one line: HOLD or PASS.
