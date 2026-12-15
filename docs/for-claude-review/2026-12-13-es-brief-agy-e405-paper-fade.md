# agy brief — diff review: a paper mention restarts the fame fade clock (engine-sheet, 2026-12-13, engine.405)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-13-review-e405-paper-fade.md`, committed alone. Edit no other file, run no sheet read or write, no cron, no fire.** The one external review; at most one re-review of the fold.

## The diff

Branch `e405-paper-fade`, worktree `/root/GodWorld-e405`, commit `fbbc1198a` on main: `git -C /root/GodWorld-e405 diff main fbbc1198a -- phase05-citizens phase07-evening-media scripts`. Plan (the spec): `docs/plans/2026-12-13-paper-mention-restarts-the-fade.md` in that worktree.

The rule: a fame row's ten-Cycle quiet clock starts at the later of `LastSeenCycle` and the citizen's last printed naming. Narrow: a naming moves an existing clock, never starts one (a never-sighted row still never fades). Phase 5 (`processMediaUsage_`) builds `S.paperLastCycleByPop` in its whole-record pass; Phase 7 (`decayCulturalFame_`) reads it on the citizen's paper-credit target row. Map absent = the pass did not run → no fade that Cycle and one Engine_Errors row.

## What to attack — each finding with file:line and the input that breaks it

1. **A point wrongly taken or wrongly spared.** Name an input (ledger rows, usage rows, fame rows) where a row fades though its citizen was named in print within ten Cycles, or is spared though silent in both for more than ten. Look at: the name resolution (two citizens of one name, a renamed citizen, a name on Generic_Citizens only), the `Cycle` cell (blank, text, a date, a Cycle ahead of the run), the target-row test (`culturalTargetIdxByPop_` vs the loop index; two personal rows; an institution / dynasty row), UniverseLinks holding more than one id or lower case.
2. **The absent / `{}` states.** Walk every exit of `processMediaUsage_` and every way Phase 5 can fail before or inside it (`safePhaseCall_` continues to Phase 7): is `S.paperLastCycleByPop` ever `{}` or stale when the record was NOT read, or absent when it was? Can a value survive from a previous Cycle through a checkpoint resume, a replay or a dry run (`ctx.summary` rebuilt how)?
3. **The skip.** With the map absent, the fade returns before its loop: does anything downstream (the flush, `culturalFameDerived_`, the trend / tier refresh of engine.392, the receipt counts) assume the fade ran? Is one Engine_Errors row the only side effect? Could the skip repeat every Cycle unnoticed on live (name the live condition that would cause it)?
4. **Unchanged behaviour.** With a map of `{}`, is the fade byte-for-byte today's (same rows, same order of accumulator writes)? Does the Phase-5 change alter any existing output of `processMediaUsage_` (credits, Processed marks, `paperFameByPop`, results counts)?
5. **The tests.** `scripts/paperMentionFade.test.js` and the three changed expectations in `scripts/sportsWeekCity.test.js`: does each new case fail for the reason it states when its guard is removed? Were the three old expectations moved for a true reason (the fixture citizen named at C110 / C112, run at C113) or weakened? Name a case the code treats differently that no test covers.

## Form

A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then one line: HOLD or PASS. A clean check says what you ran to know it is clean.
