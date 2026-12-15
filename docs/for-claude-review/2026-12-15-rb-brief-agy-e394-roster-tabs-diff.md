# agy brief — diff review, engine.394: roster tabs for the sports seats, Marbury's Packet-only rules out (research-build, 2026-12-15)

**Read-only. Do not edit any file. Do not run cron-desk-run, cron-desk-writer, testReporterWrite.sh or anything that calls a model or the network. You may run `node scripts/newsroomWakePackages.test.js` and `node scripts/cron-desk-writer.test.js` from the worktree. Write to `output/antigravity/2026-12-15-review-e394-roster-tabs.md`.**

Branch `e394-roster-tabs`, worktree `/root/GodWorld/.claude/worktrees/e394-roster`. Diff: `git -C /root/GodWorld/.claude/worktrees/e394-roster diff main...e394-roster-tabs`.

Ruled 2026-12-14: the sports seats' stance lines stay (they tell the reporter the job); a seat told to read As_Roster gets a tool that opens it and the TrueSource cards (dossier_read already reads `output/gridiron/cards.json`). Marbury's three Packet-only rules in `scripts/newsroom-wake-packages.json` are removed (every statistic a Packet figure / no arithmetic; the blocker on a metric the Packet does not supply; every named player... from the Packet).

Built: `rosterTabs: true` on p-slayer, anthony-raines, elliot-marbury packages; `cron-desk-run.js` passes `--roster-tabs` to the writer and `{ roster: true }` / a re-described sheet_read tool to the seat morning; `cron-desk-writer.js` `ROSTER_TABS`, `rosterSheetTool`, `withRosterTabs`, allowlist concat in `toolSheetRead`, the tools-block lines; the full-name match now normalizes whitespace (`As_Roster` has an empty Middle cell between First and Last); validator `rosterTabs may only be true`.

## Attack only these
1. **Scope.** Only the three seats see or open As_Roster / Oaks_Roster, at write and seat-morning. Any other seat, the civic run (`cron-civic-run.js:1458` shares `toolSheetRead`), the worker reader (`workerWake.js` sheetRead), or the shared `OPENROUTER_TOOLS` object mutated.
2. **Marbury has no seatFile.** Does `--roster-tabs` actually reach his writer subprocess on the live Wednesday path (push is not gated on SEAT_FILE), and does his toolset (`writerToolset`, not the TEST_SEAT branch) get the re-described tool?
3. **The match change.** `r.join(' ').toLowerCase().replace(/\s+/g,' ').includes(m)` replaced `includes(match)`: any tab where this widens or narrows a hit wrongly (people tabs' `own()` ordering, a match with punctuation).
4. **The removed rules.** With them gone, a number Marbury reads from a tool must still pass `auditArticle` (`livedExperiencePacketV2.js` ~819-860) through the tool-facts amend (`cron-desk-writer.js` ~1856-1870). Is a sheet_read roster line actually added to `approvedFacts` when the draft uses it (`selectUsedToolLines`), or does UNAPPROVED_NUMBER still fire?
5. Tests that would pass on a broken implementation.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding.
