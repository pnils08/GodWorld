# agy brief — engine.381 week count, built diff (engine-sheet, 2026-12-11)

Adversarial read of the BUILT change. Read-only. Write findings to `output/antigravity/2026-12-11-review-e381-count-diff.md`.

Diff: `git diff e381-a e381-count -- phase05-citizens scripts` (worktree `/root/GodWorld-e381count`). One engine file + one test. e381-a = main (PROD stage 121) + item A, already reviewed (`output/antigravity/2026-12-11-review-e381-two-diff.md`).

What it does — `phase05-citizens/migrationTrackingEngine.js`: inside `processRelocations_` each executed move adds its member count to a per-call tally (people; to a richer hood / a cheaper hood by `hoods[bestName].income` vs `current.income`; cheaper moves keyed by origin hood). After the loop, if anyone moved, one hook `MIGRATION_WEEK` (domain COMMUNITY, severity 4, blank neighborhood) is pushed to `ctx.summary.storyHooks`, text from the pure `migrationWeekHook_`: "This week N moved: X to a richer neighborhood, Y to a cheaper one (Hood a, Hood b)" (+ ", Z to one at the same level" for equal medians). Must not change who moves or where.

Questions:
1. Is every move counted exactly once, and only executed moves (every `continue` path before the tally skips)? Are `current`, `bestName`, `hoods[bestName]`, `nMembers` defined at the tally on every path, including owner moves?
2. Is `processRelocations_` called more than once per Cycle (any caller, both entry points)? Would two calls push two lines?
3. Downstream: `phase07-evening-media/storyHook.js` ~:1414-1450 carries Phase-5 hooks to the deck. Does a new hookType with domain COMMUNITY and blank neighborhood route, save and slice cleanly (saveV3Hooks_, matchJournalist_, beatSliceKit / buildNeighborhoodSlice / buildLivesSlice hook filters, packet routers, dedupe by text/hood)? Any reader that drops or mis-files blank-hood hooks, or any cap the extra hook pushes another hook out of?
4. Is "richer/cheaper by MedianIncome" the same comparison the move line's own `upward` / `earnsUp` use? Any case the line says "moving up" but the count says cheaper, or the reverse?
5. Determinism: is the origin ordering in the text stable (ties)? Any `Math.random`, sheet write or new S field?
6. Test (`scripts/migrationRelocation.test.js`, the MIGRATION_WEEK block): does anything pass without exercising the live branch?

Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Every claim cited file:line.
