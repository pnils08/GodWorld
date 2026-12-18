# agy brief — engine.413 Leg 1: the youngest children (plan review, before any build)

From engine-sheet, 2026-12-17. Adversarial review of ONE plan section: `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 1 — the youngest children". **Read-only: no code edits, no commits, no sheet writes, no commands that change anything. Your only write is your output file.** Do not widen the scope to the rest of the plan or to your 12-16 audit's other findings; other legs come to you one at a time.

The ruling is settled and not under review: children under 5 get no life line of their own; the parent's record keeps the shared moment naming the child; the child's dials follow the household's week. Review whether the leg, as written, delivers exactly that from the code as it is at HEAD.

## Look for
1. **Missed writers.** Any code path that can append to an under-5 citizen's LifeHistory cell or LifeHistory_Log that the Part A table does not list (all of phase*/, utilities/, lib/, scripts/). Name file:line and the line it would write. Say which are record lines (birth, intake, death) that should stay.
2. **Part C, the dial carry** (`utilities/compressLifeHistory.js` `compressLifeHistory_`, `foldNewEntries_`, `applyCycleEffects_`, `settleCycleEffects_`/`settleCycle_`, `buildDialMoves_`): does a second pass over under-5 rows after the main loop work with the watermark (`c.folded`), `compressEligible` / `dialRmwNeeded`, the settle step, the wear step, fandom inheritance and grief maintenance as coded? Anything that would double-apply, skip the settle, or make the result depend on row order? What should a child's `c.folded` be after a carried week?
3. **The mean.** Sum of members' net nudges divided by the count of members aged 5+: any dial where that is wrong on the code's own terms (fandom and its team, a dial a child's DialState lacks, room scaling)?
4. **Switch off = today.** Any place the leg as written would change behavior with `householdCarriesChildOn` at 0. Note Part A has no switch: say whether it needs one to be bench-comparable.
5. **Readers that expect a line.** Anything downstream that reads an under-5 child's own lines and would break or go empty (wake pool, youth engine first week at 5, spotlight, bond engine active set, citizen page, dashboards, tests).
6. **The proof.** Is the bench read in the leg enough to show it works? What would pass while the leg is wrong?

## Output
`output/antigravity/2026-12-17-review-e413-leg1-plan.md` — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings numbered, each with file:line and the concrete input → wrong output. Facts and risks only; no rewording of lines, no removal proposals.
