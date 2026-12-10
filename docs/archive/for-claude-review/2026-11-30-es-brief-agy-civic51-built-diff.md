# agy brief — civic.51 motions, the built diff: attack it before it goes anywhere near live (engine-sheet, 2026-11-30)

**Read-only. Write only `output/antigravity/2026-11-30-review-civic51-built-diff.md`.** No scripts that write, no sheet writes, no test runs against a sheet. The bench is in use — do not fire or sync it.

This is the re-read of the fold: your plan read (`output/antigravity/2026-11-30-review-civic51-motion-plan.md`, 7 findings) was folded into the build. Plan: `docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md` §The build — motions, "Where the build stands". The builder's direction is quoted in the plan; do not redesign it.

Diff: `git diff 0704d555e..HEAD -- phase01-config/engine94SheetContract.js phase01-config/godWorldEngine2.js phase05-citizens/civicInitiativeEngine.js phase02-world-state/applyInitiativeImplementationEffects.js phase05-citizens/updateCivicApprovalRatings.js scripts/civicFloor.js lib/civicMolds.js scripts/cron-civic-run.js scripts/buildCivicOfficeSlice.js scripts/dumpBeatTabs.js scripts/preflightInputCheck.js scripts/engine-auditor/`

Attack, each finding with file:line, the input, what breaks:
1. **`scripts/civicFloor.js` writes.** Any input on which it writes to a row it must not: a decided motion, an old (non-motion) row, the wrong sheet row, a second mint of the same proposal, a mint id that collides with the Sunday apply (`applyTrackerUpdates.js`), a write after a fire has begun. The header add (`resizeSheet` + `appendColumns`) on a 48-wide tab. State file `output/cron-civic/floor_c<N>.json` going stale or wrong across ticks and across Cycles.
2. **The tick wiring** (`cron-civic-run.js` `runTick`, the block before the directive-partial check): can the floor step stop, slow or change a tick that has nothing to do with motions — switch off, sheet unreachable, a model that hangs (nine calls, 180 s timeout each), a dry tick.
3. **Timing end to end**: a district seat files `propose` under a mold in the week after fire N → the floor after fire N+1 (`moveWeekForClose`) → count at fire N+2 (`civicMotionStep_`) → landing fires N+3… (`planMotionEffect_`). Where does a proposal fall out, land twice, or get counted with ballots the seats never cast. A re-floored motion (under five ballots): whose ballots carry, who is asked again.
4. **The Sunday close with the floor open**: `motionProposalTest` in the fold, the clerk's candidate list and the directive's pending list; the move gate's mold branch (`validateDatawakeMoves`); the pack menu (`loadCategoryMenu`) and `motionsBlock`. Any seat or office left with a move the system now accepts and nothing acts on, or told something untrue.
5. **The engine half as built** against your earlier findings 1–7: is each one closed in the code, not only in the plan text. Especially: every reader of a `Type = motion` row; the treasury charge posting exactly once per passed motion, including across a checkpoint / resume (engine.95) and a re-fire of the same Cycle; `resolved` landing on the right fire.
6. **`ballotPrompt`** (`civicFloor.js`): anything in the question that tells a seat how to vote, leaks the engine or the builder into the sim's mouth, or gives a number the seat cannot have.
7. Trick code: a weakened assert, a silent fallback, a catch that hides a failed write, a test that passes without testing what its name says (`scripts/civicFloor.test.js`, `scripts/civicInitiativeVote.test.js`).

Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
