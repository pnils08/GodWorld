# engine.403 Task 13 bench — move lines from the line library. SANDBOX 1004, 2026-12-12 18:37–19:01 (engine-sheet)

d = PROD stage 129. e = stage 129 + 1 file at `90abdd1ba` (e403-lines). Each: fresh live sync, the 38 approved `lifeEvent.move.*` rows appended to the bench Event_Content_Ledger (read back byte for byte), one C120 fire. Both PASS, 0 new Engine_Errors. Bench restored to stage 129, resynced (the 38 rows are gone from the bench with the sync), cleared.

- Same five people move, same from → to, same dial tags, in both arms (`RESULTS-words.txt`).
- Tabs: 81 identical, 5 equal but for a time stamp, 7 differ (`RESULTS-tabdiff.txt`) — each traced: LifeHistory_Log 5 rows and Simulation_Ledger 5 rows (the move words), Ripple_Ledger 5 and Story_Seed_Deck 3 (the same words carried), Story_Hook_Deck 66 (the 5 move hooks' words; the other 61 differ in HookId only), World_Config `lastRun`, Riley_Digest one cell.
- Pools drawn: `lifeEvent.move.up.growth` 2 (both into Downtown, on a growth run), `lifeEvent.move.down` 3 (one leave-flag move, two chosen moves to a lower-priced hood whose why has no pool). Every line drawn is one of the 38 approved; no bare move; `{from}` / `{to}` none left unfilled.
- The five move hooks keep Culture Desk and a journalist.
