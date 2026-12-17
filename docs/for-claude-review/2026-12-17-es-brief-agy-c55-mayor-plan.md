# agy brief — civic.55: the mayor plays the council game (plan review)

From engine-sheet, 2026-12-17. Adversarial review of a PLAN, against the code. Read-only on code.

## Read
docs/plans/2026-12-16-mayor-acts-in-the-game.md — §Shapes ruled (approved), §Plan (map facts with file:line, the shape, switch, run base, checks), §Tasks, §Acceptance.
Code it rests on: phase05-citizens/civicInitiativeEngine.js (civicMotionStep_ :249-333, motion routing :600-615, civicTrackerUnreadable_ :369-392, old veto :3090, override :926-1010), phase02-world-state/applyInitiativeImplementationEffects.js (motion branch ~:505-560, planMotionEffect_ :1541, treasuryDraw_), scripts/civicFloor.js (whole file), scripts/cron-civic-run.js (validateDatawakeMoves :3484-3545, motionProposalTest :3688, floor call :5385-5394, runMayorGavel :2727), phase05-citizens/updateCivicApprovalRatings.js (:123-240), lib/civicMolds.js.

## Look for
1. A map fact in §Plan that is wrong at its line.
2. A reader of a motion row's VoteCycle / Status / MayoralAction the plan's "run base" and "readers" lists miss — where a signed-late motion would resolve early, land twice, be charged twice, or trip civicTrackerUnreadable_ (a `vetoed` motion).
3. Task 1 sequencing: the pass at fire K, her call on the hourly floor tick, the landing at K+1 Phase 2 — any window where the floor writes MayoralAction while the engine fire reads the row (chain lock?), or a sign lands a Cycle late or early.
4. Override ballots: the floor today ballots only pending motions; what breaks if it ballots a vetoed one (state file floor_c<N>.json keys, ballotCell, the mint dedupe).
5. Purse: a race between her purse write on World_Config and the engine's read; first-signed-first ordering when two are signed the same tick.
6. City-wide proposal: every council-only gate the plan names (five) — any it misses (pack, clerk, fold, directive, approval proposer terms keyed on office).
7. Anything in the switch-off path that would change today's landing.

## Output
output/antigravity/2026-12-17-review-c55-mayor-plan.md — verdict BUILD / BUILD-WITH-CHANGES / HOLD, findings numbered with file:line. Do not edit code or docs. Do not run cron scripts.
