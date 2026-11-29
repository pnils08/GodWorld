
### G-EC82 — an A's "third straight win" line in the A's off-season, read 2026-11-29 [fix] (research-build)
- Event_Content_Ledger row 244, pool `sports.citywide`: "the city buzzes with energy after the A's third straight win, fans wearing green and gold everywhere." Conditions blank, Active yes, `auth:auto`. LifeHistory_Log: C106 10, C107 7, C108 8, C109 7, C110 5, C111 9, C112 9, C113 10, C114 11, C115 9, C116 13, C117 22. Oakland_Sports_Feed: every A's row C114–C118 is SeasonType off-season, Streak blank.
- No Conditions term can gate it: the DSL (`loadEventContentLedger.js` CONTENT_LEDGER_DSL_FIELDS) has no field for a team's games, results or streak. The hardcoded game-night lines (generateCitizensEvents, runHouseholdEngine, applyGameNightMoments) are gated on games played and the row's Streak — not the source.
- Builder 2026-11-29: "if that can't have proper conditions set we need to turn it off." Active set to `no` (one cell, read back). Kill switch, not a delete.
- Same shape, left on: row 337, MOOD fragment "still riding the high from last night's win", unconditioned (C108–C117, 4–11 a Cycle). The Oaks are in season, so a win may exist; the line names no team.

### G-EC83 — four older faults on the vote path, found by agy's read of civic.51 Task 0, 2026-11-29 [fix] (engine-sheet)
- **FIXED, LIVE PROD stage 94 @229 (2026-11-29, `f22a449b3` + `960ae4fae` + `fe999cc3e`)** — F1, F2, F3, F5 below, and the `program` Type's missing after-vote steps found in the re-read.
- Review: `output/antigravity/2026-11-29-review-civic51-vote-at-its-date.md`. Each checked against the code; none is on the stage 92 candidate, none is reachable on today's tracker (one dated row, VoteCycle 118, Status exact, Type vote).
- F1 `civicInitiativeEngine.js` proximity ladder (`status === 'proposed' && voteCycle > 0 && (voteCycle - cycle) <= 3`): a proposed row whose VoteCycle is already behind the fire still turns `active` and never votes. Stage 92 holds the exact date only. What an overdue vote does (held late, or dead) is the builder's call; civic.51 Task 3 replaces the ladder.
- F2 `applyTrackerUpdates.js` G-PREP1: an emitted VoteCycle is written as given (`setField('VoteCycle', tu.VoteCycle)`), no integer check; the engine reads `Number(cell) || 0`, so `C118` reads as undated, no log line.
- F3 `civicInitiativeEngine.js` Status read is lower-cased, not trimmed; a trailing space misses every status test.
- F5 `checkMayoralVeto_`: `voteMargin = voteResult.yesVotes - voteResult.noVotes`, and `resolveCouncilVote_` returns `voteCount` only — the margin is NaN and the wide-margin veto deterrent never applies. Every council pass since the veto was built rolled the veto without it.
- F4 (the bench read's weak checks: Engine_Errors printed not compared, the log line optional, the note test loose) — the four values were read from `read-full.out` by eye: errors 10 = 10, `vote held now` 1, `Votes: 1`, nine seats in the note.

- engine.372 built (builder 2026-11-29: "Add the conditions, make sure oaks is a basketball team and A's and baseball team in their events, have agy adverse review it"). agy review `docs/for-claude-review/2026-11-29-agy-engine372-review.md` (SHIP-WITH-FIXES), each finding checked against the code:
  - F1 real (live feed: C110 A's and C116 Oaks game rows with a blank WeekRecord): fixed — the run terms read the week's last game row (`lastGameRun`, Phase 2), and a run the week's own record contradicts is 0. The headline streak is unchanged.
  - F2 is how the feed already works: no carry from earlier weeks, and the last row wins. A week with no A's row reads not-in-season, so the line stays quiet. Not changed.
  - F3 fixed: the game-mode player pools are under test. The two-club GM is employed by the A's and keeps the A's wording.
  - F4 fixed: newsroom lines follow each club's own season (Oaks press-row lines added, "series" made neutral), and the Oaks unlock the basketball TV. The A's-universe "baseball season" lines left alone: 0 written since C110 (their admission gate drops them).
  - F5 fixed: every game-night write goes through the sport swap. F6 fixed: no sports week means the run terms are null and fail closed.
  - Sheet rows: 1160 "Oaks pull off a last-minute play" takes `oaksstreak>0`, not `oaksplayed` (the line states a win). Left as a note: a MOOD fragment can fill a team line, so "bought a new A's jersey and still riding the high from last night's win" can compose in an Oaks-win week.
- engine.372 LIVE stage 95 @230 (builder 2026-11-29: "academy line is fine, push it now"). Bench C118 PASS; Event_Content_Ledger 13 cells on live. Read at C118: 0 A's result lines, Oaks lines in basketball.
