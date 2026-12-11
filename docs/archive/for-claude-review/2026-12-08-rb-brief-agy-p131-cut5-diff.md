# agy brief — adversarial diff review, pipeline.131 Cut 5 (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-review-p131-cut5-diff.md`.**

Branch `p131-cut5`, worktree `/root/gw-p131-cut5`, one commit `0bafd638b` on top of main `55ea10cd4` (Cut 2 already merged there). `git -C /root/gw-p131-cut5 diff main..p131-cut5 -- scripts/` is the change. Plan: `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 5, Acceptance 4–5, §agy plan review R-F3.x / R-F4.x, the 2026-11-23 rulings it cites (faith and liaison carry no program names).

## Attack these

1. **What a citizen's week may say.** Each `week` line is a LifeHistory_Log sentence plus place / company / shared count / `lineAbout`. Any path where a program name reaches a seat without `allowPrograms` (faith = elliot-graye, liaison = maria-keen; check every builder's SEAT and the off-slice paths, which pass `allowPrograms: false`)? Any raw tag token, POPID, or the word "simulation" in a printed value?
2. **The count reads as attendance.** The shared count must only ever read as "one of N citizens on the record who drew this line this cycle, in M neighborhoods", N = distinct POPIDs, shown at N ≥ 2. Find a path where N counts rows, or where the number lands in a FACT the Rhea gate checks against world-summary counts (`cron-rhea-gate.js` class 2).
3. **Voices.** It must carry no week anywhere (slice, pool, W1, W3). Its seat builds outside `wire().build`.
4. **Cycle.** The week must be the slice's Cycle. `cardForPop` with no cycle reads `output/beats/meta.json`. Any path that mixes C118 and C119 lines, or reads a dump of another Cycle?
5. **Size and cost.** W3 per piece grows 24–50k chars. Is anything duplicated (the same week on a subject and in `known`), or carried where no reader uses it?
6. **Trends G12.** `buildTrendsSlice.js` now counts distinct citizens per shared sentence. Any reader that pinned the old row count?
7. **The harness** (`output/research-build/2026-12-08-p131-cut5/harness/`, `h5.js` in the scratchpad copy beside `report.txt`): does it test what it claims (it compares every slice minus a person's week to main)?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; each finding file:line + a concrete breaking input; mark anything unverified.
