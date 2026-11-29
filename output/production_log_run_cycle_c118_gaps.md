
### G-EC82 — an A's "third straight win" line in the A's off-season, read 2026-11-29 [fix] (research-build)
- Event_Content_Ledger row 244, pool `sports.citywide`: "the city buzzes with energy after the A's third straight win, fans wearing green and gold everywhere." Conditions blank, Active yes, `auth:auto`. LifeHistory_Log: C106 10, C107 7, C108 8, C109 7, C110 5, C111 9, C112 9, C113 10, C114 11, C115 9, C116 13, C117 22. Oakland_Sports_Feed: every A's row C114–C118 is SeasonType off-season, Streak blank.
- No Conditions term can gate it: the DSL (`loadEventContentLedger.js` CONTENT_LEDGER_DSL_FIELDS) has no field for a team's games, results or streak. The hardcoded game-night lines (generateCitizensEvents, runHouseholdEngine, applyGameNightMoments) are gated on games played and the row's Streak — not the source.
- Builder 2026-11-29: "if that can't have proper conditions set we need to turn it off." Active set to `no` (one cell, read back). Kill switch, not a delete.
- Same shape, left on: row 337, MOOD fragment "still riding the high from last night's win", unconditioned (C108–C117, 4–11 a Cycle). The Oaks are in season, so a win may exist; the line names no team.
