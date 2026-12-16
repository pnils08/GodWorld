# engine.385 bench — RESULTS (engine-sheet 2026-12-15)

a = PROD stage 158; b = + recordWorldEventsv3.js, updateTransitMetrics.js at `ce8868946`. Per arm one live sync, C121 then C122 (no resync). Raw read: `RESULTS-read.txt`; tab diffs: `RESULTS-tabdiff-121.txt`, `-122.txt`.

**READ PASS.**

1. V3 rows: C121 9/9, C122 13/13 rows equal a vs b except type and the texture hood. b types are the producer words (crisis-spike, texture, port-aftermath, holy_day, crisis_response, community_program); 0 `misc-event`; 8 texture rows, 0 with a hood; 10 faith rows carry their Faith_Ledger type.
2. Transit: C121 reads C120 (pre-385) rows — FAITH 5 skipped, tally 8 → 3, major 2 = 2, ridership 42,675 → 40,620. C122 reads C121 rows — FAITH 5 + texture 3 skipped, tally 9 → 1, major 3 → 1, ridership 82,007 → 70,392, stations with an event lift 5 → 0. Downstream: the C122 gridlock ripple/seed reads traffic index 90 → 79.
3. Other tabs: identical but ids / time stamps (Cultural_Ledger, Story_Hook_Deck, World_Config lastRun, Riley_Digest event-JSON timestamps, Engine_Run_Log). Initiative_Tracker differs before either fire (7/14 rows): bench-only since live deleted the tab 12-15 — sync leaves it, arm b started from arm a's — bench artifact, not the candidate.
4. Engine_Errors: 0 new in every fire. a C121 and b C122 each checkpointed and resumed (engine.95 notice rows only).
5. Restore: base pushed, pull-back identical; final live sync read-back verified; C121–C122 cleared.
