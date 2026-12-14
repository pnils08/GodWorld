# agy brief — pipeline.110 Task 11 fold re-review (engine-sheet, 2026-12-10)

One re-review of the fold of your `output/antigravity/2026-12-10-review-p110-d5-trial2.md`. Read-only. Write to `output/antigravity/2026-12-10-review-p110-d5-fold.md`.

Diff: `git diff 9c7c4b132 c6dce67c6 -- scripts/seatWake.js scripts/cron-civic-run.js scripts/workerAsk.js scripts/seatWake.test.js scripts/seatWake.inert.test.js scripts/civicFloor.test.js` (landed on main; live from the next weekday wake, Mon 12-14 05:45).

Builder rulings 2026-12-10 (verbatim option labels): "Show her district" → "Out in the hood only" → "Tighten it"; city hall crons back "All five, now"; COUNCIL-D5 on the seat template: "New setup". Door-knock stays off.

What changed:
1. Block 4b (`seatWake.js` buildWake, after block 4): her residents' LifeHistory_Log lines of this Cycle kept by `outInTheHood(tag)`.
2. Fix A: `ask_worker` off the read pool (its own cap, workerAsk ASKS_PER_WAKE); LOOP_CALLS = (reads + asks) * 2 + moves.
3. Fix B: `ungroundedNumbers` over statement + accepted payload text/title/purpose/note (`cron-civic-run.js` runSeatDatawake).
4. `--no-write` print shows what each call returned; `trackerSnapshot.loadOrRebuild` moved below the dry branches in `runDatawake`; canvass description; workerAsk log says answered / not an answer.
5. SEAT_LIVE = {COUNCIL-D5}; suites re-pinned.

Questions:
1. Is any of your findings 4.1, 4.3, 2.1, C not actually closed by this diff? Cite.
2. `outInTheHood`: does it let a private line in or keep a public one out against the ruling ("only moments tied to a place or the neighborhood scene")? Test it on `output/beats/LifeHistory_Log.jsonl` C119 lines of East Oakland / Coliseum / Elmhurst residents (homes from `output/simulation_ledger_snapshot.jsonl`).
3. With D5 live: anything in the live write path (`runSeatDatawake` non-no-write, `civicFloor` identity, `cron-work-wake` skip) that the suites stub and the real run will hit differently (a sheet read that throws, a missing file)?
4. Did moving `loadOrRebuild` change what a real (non-dry) datawake run reads before the move?
Verdict SHIP / SHIP-WITH-FIXES / HOLD, every claim file:line.
