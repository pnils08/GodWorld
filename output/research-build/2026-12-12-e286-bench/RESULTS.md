# engine.286 N31 bench — the wake is a turn (SANDBOX 1004, 2026-12-12 03:05–03:41)

Candidate `1d4dd1c34` (e286-aim, 6 engine files on stage 125). Four fires. Snapshots: session scratchpad `e286-snaps/<arm>-pre|post`; tab comparisons `logs/tabdiff-*.json`.
Twelve bench intake rows (snippet "engine.286 bench row, non-canon"): POP-00539 HOME (renter), POP-00784 HOME (no household), POP-00798 CHILD, POP-00874 PARTNER → POP-00799, POP-00795 PARTNER, POP-00643 WORK, POP-00797 BUSINESS, POP-00963 MONEY, POP-00029 HOME (debt retreat), POP-00025 GAME PARTNER, POP-00052 GAME WORK, POP-00743 minor HOME.

| Arm | Bench code | Rows | Fire | Result |
|---|---|---|---|---|
| a | PROD stage 125 | twelve, no aim word | C120 PASS | — |
| b | candidate | twelve, no aim word | C120 PASS | = a on every tab but the fire's own stamps (Story_Hook_Deck hook ids, Riley_Digest, `lastRun`) |
| c | candidate | twelve, with col L | C120 PASS | vs b: 10 Simulation_Ledger rows, DialState only (the aim written); every other tab equal |
| d | candidate, second fire on c's state | three later rows: POP-00797 LETGO, POP-00963 WORK, POP-00539 NONE | C121 PASS | POP-00797's aim cleared; POP-00963 MONEY → WORK (c 121); POP-00539's HOME kept |

- **c, Phase 5 line:** `engine.286 aim: 10 aimed (1 blocked) {"partner":3,"home":2,"work":1,"establish":1,"business":1,"child":1,"money":1}; set 10, reached 0, let go 0, replaced 0, moot 0, ignored 1`. Blocked = POP-00029 (debt retreat). Ignored = POP-00052 (GAME, WORK). The minor gets no entry.
- **c, drain line:** `aims {"barred":1}, aim sites {"partner.step":{"applied":1,"blocked":0},"factor.establish":{"applied":1,"blocked":0}}`. Barred = the minor's row at the drain. The ten ruled rows are not re-stored. Two rolls this week ran at the aimed odds; neither flipped an outcome (LifeHistory_Log, Relationship_Bonds, Household_Ledger equal to b).
- **c, stored aims:** home `n` = the household id; establish `n` blank; child `n` 0; partner `n` "single" (`t` POP-00799 where named); work `n` "80|BIZ-00041"; business / money `n` blank; POP-00025 (GAME) carries an aim-only entry `{aim:{g:"partner",…}}`.
- **d, Phase 5 line:** `9 aimed (1 blocked) {"partner":3,"home":2,"work":2,"establish":1,"child":1}; set 1, reached 0, let go 1, replaced 1`. POP-00963's WORK baseline reads `|UNTRACKED` (no tracked employer).
- All fifteen bench intake rows flagged applied. Engine_Errors 10 before and after every arm.
- Not exercised: a reached aim, the member-of-a-debt-household case (no such household in the city), a held work setback, any outcome change (the odds are small; the four-Cycle live read is Task 8).

## Combined arm s (10:00–10:14) — both builds on one candidate

Bench code: stage 125 + `stack-e295-e286` at `becb5668f` (main + e295-club-books + e286-aim merged; 7 engine files; `generationalWealthEngine.js` auto-merged, both builds' suites green on the merged tree). From a fresh live sync, with the twelve aimed rows AND the bench copy's Oaks takings cell + `clubRunningCosts_BIZ-00074`. C120 PASS, Engine_Errors 10 before and after.

- The twelve planted citizens' DialState: equal to arm c, 12 of 12. Phase 5 and drain lines equal to arm c's.
- Varek NetWorth 10,007,631,981 — equal to engine.295 arms 4 and 5. Club books line: takings $278529984, people $174232000, running costs $105000002, profit $-702018.
- vs arm c, beyond the club-books effects (Oaks row, City_Treasury, Varek + his line, Baylight on Neighborhood_Map, the dial row): five intake rows that landed on live after arm c's sync (one 07:30 wake, four press answers, 13:30–15:15Z) and those five citizens' dial moves (POP-00996, -01022, -01046, -01110, -01258; Dial_Moves, Dial_Pulse). The two syncs were 6.5 hours apart.
- After: bench code back to stage 125, live resync verified, fire guard 0.

