# agy brief — civic.52 built diff, re-review (engine-sheet, 2026-12-07)

Your plan review (`output/antigravity/2026-12-07-review-civic52-plan.md`, HOLD) was checked against the code and folded; the plan's §Reviews reconciled says how. This is the one re-review. Read-only, run nothing. Write to `output/antigravity/2026-12-07-review-civic52-built.md`.

**Diff:** `git diff 461802699~3..007f4fd93 -- scripts/` (commits 1634fc31e and 007f4fd93; scripts only). Plan: `docs/plans/2026-12-07-city-hall-before-the-fire.md` Tasks 1–6.

Attack these first:
1. **No hold without an exit.** `hallBeforeFireStatus` (civic chain script) as called by `scripts/runCycle.js` Step 1: walk every on-disk state of hall K (no state file; chainStartedAt only; prep only; close without gate; gate passed waiting on verdicts; apply blocked; applied + directive partial; applied + no directive; lock held; lock stale) — does each either let the fire go or end at the deadline?
2. **Nothing lands after the fire.** Every path that writes the tracker or World_Config for hall K (tick apply, chain close, `maybeApply`, `applyTrackerUpdates.js`) between fire K+1's Step 3 and Step 5.
3. **Week arithmetic.** `civicHallCycle.closeWeek` / `hallFedInto` against every reader and writer they touch; the remaining `cycle - 1` in the chain script (prep's prior directive and voices, `isOneWeekDecay`, number grounding) — anything that should have moved and did not, or moved and should not.
4. **The C120 week (Sun 2026-12-13 → Sun 2026-12-20).** Trace: the 14:30 slot before fire C120, the fire, the 21:00 slot, every hourly tick, Mon–Thu datawakes, desk wakes (which hall they read), the Sun 12-20 14:30 hall c120, run-cycle Step 1 for C121.
5. Old-order paths (hall ≤ 119) unchanged.

Each finding: file:line, failure scenario, severity. Verdict line: `**Verdict:** SHIP / SHIP-WITH-FIXES / HOLD`.
