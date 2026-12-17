# agy brief — civic.55 T1+T2: the Mayor signs / vetoes, her purse, the override vote (diff review)

From engine-sheet, 2026-12-17. Adversarial review of committed code on branch `c55-mayor-sign` (worktree /root/GodWorld-c55): `git -C /root/GodWorld-c55 diff 99b69e496..HEAD`. Read-only on code.

Plan: docs/plans/2026-12-16-mayor-acts-in-the-game.md (§Plan incl. "Fold of agy's plan review"). Your plan review: output/antigravity/2026-12-17-review-c55-mayor-plan.md.

## Look for
1. Switch off (civicMayorSignOn 0) or a motion voted before civicMayorSignFromCycle: ANY change to today's count, landing, charge, approval, floor prompt, pack text.
2. Run base: a signed / overridden motion landing a Cycle early or late, twice, or charged twice; resolve / stand-up off the wrong Cycle (civicMotionStep_, planMotionEffect_, civicMotionStart_).
3. Override: civicMotionOverrideStep_ counting (NO-CALL, ABSTAIN, short, lapse); a vetoed row tripping civicTrackerUnreadable_ or preflight; the floor's override item writing anything but OverrideBallots / OverrideVoteCycle / LastUpdated.
4. Desk (scripts/civicMayorDesk.js): purse validation, refused signs, retry loops (MAX_TRIES), state file across weeks, the re-read before writing, row index → sheet row, a VETO's single write.
5. Fire fence (civicFloor.fireWindowOpen): wrong step ids, wrong file, a window that never closes or never opens.
6. Readers (motionsBlock, councilFloorLines, seatWake, maraPromises): wrong words or a crash on blank cells.
7. Tests that pass without testing the claim.

## Output
output/antigravity/2026-12-17-review-c55-t1-diff.md — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings with file:line. Do not edit code. Do not run cron scripts; `node scripts/civicMayorDesk.test.js` and `node scripts/civicMayorSign.test.js` in the worktree are fine.
