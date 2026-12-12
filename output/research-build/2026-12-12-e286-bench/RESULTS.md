# engine.286 N31 bench — the wake is a turn (SANDBOX 1004, 2026-12-12 03:05–03:41)

Candidate `1d4dd1c34` (e286-aim, 6 engine files on stage 125). Four fires. Snapshots: session scratchpad `e286-snaps/<arm>-pre|post`; tab comparisons `logs/tabdiff-*.json`.
Twelve bench intake rows (snippet "engine.286 bench row, non-canon"): POP-00539 HOME (renter), POP-00784 HOME (no household), POP-00798 CHILD, POP-00874 PARTNER → POP-00799, POP-00795 PARTNER, POP-00643 WORK, POP-00797 BUSINESS, POP-00963 MONEY, POP-00029 HOME (debt retreat), POP-00025 GAME PARTNER, POP-00052 GAME WORK, POP-00743 minor HOME.

| Arm | Bench code | Rows | Fire | Result |
|---|---|---|---|---|
| a | PROD stage 125 | twelve, no aim word | C120 PASS | — |
| b | candidate | twelve, no aim word | C120 PASS | = a on every tab but the fire's own stamps (Story_Hook_Deck hook ids, Riley_Digest, `lastRun`) |
| c | candidate | twelve, with col L | C120 PASS | vs b: 10 Simulation_Ledger rows, DialState only (the aim written); every other tab equal. Two roll sites reached (partner, establish); child, home, work not reached — see below |
| d | candidate, second fire on c's state | three later rows: POP-00797 LETGO, POP-00963 WORK, POP-00539 NONE | C121 PASS | POP-00797's aim cleared; POP-00963 MONEY → WORK (c 121); POP-00539's HOME kept |

- **c, Phase 5 line:** `engine.286 aim: 10 aimed (1 blocked) {"partner":3,"home":2,"work":1,"establish":1,"business":1,"child":1,"money":1}; set 10, reached 0, let go 0, replaced 0, moot 0, ignored 1`. Blocked = POP-00029 (debt retreat). Ignored = POP-00052 (GAME, WORK). The minor gets no entry.
- **c, drain line:** `aims {"barred":1}, aim sites {"partner.step":{"applied":1,"blocked":0},"factor.establish":{"applied":1,"blocked":0}}`. Barred = the minor's row at the drain. The ten ruled rows are not re-stored. Two rolls this week ran at the aimed odds; neither flipped an outcome (LifeHistory_Log, Relationship_Bonds, Household_Ledger equal to b).
- **c, stored aims:** home `n` = the household id; establish `n` blank; child `n` 0; partner `n` "single" (`t` POP-00799 where named); work `n` "80|BIZ-00041"; business / money `n` blank; POP-00025 (GAME) carries an aim-only entry `{aim:{g:"partner",…}}`.
- **d, Phase 5 line:** `9 aimed (1 blocked) {"partner":3,"home":2,"work":2,"establish":1,"child":1}; set 1, reached 0, let go 1, replaced 1`. POP-00963's WORK baseline reads `|UNTRACKED` (no tracked employer).
- All fifteen bench intake rows flagged applied. Engine_Errors 10 before and after every arm.
- **Not exercised — the child, home and work rolls.** Arm c's site counts are calls, not outcomes, and only `partner.step` and `factor.establish` counted: the planted citizens for the other rolls did not pass the gates ahead of them. POP-00798 (CHILD) is 25 in sim year 2042 and the birth check starts at 26 (`AGE_RANGES.BIRTH`). POP-00539 (HOME) holds 105,583 against a house of about 990,000 × 0.35 (`HOME_ELIGIBLE_NW`). POP-00029 (HOME, blocked) never reached `maneuverFactor_` (`factor.home` blocked 0) — a gate ahead of it stopped the household (debt 6: the default mark at `:2381` is the candidate; not traced further). POP-00643 (WORK): the promotion die draws `lifeEventFireChance` before the aim is read, and neither the lift nor the mover pool reached him that week. These three sites are proven by the suites only.
- **Wide arms prepared, not fired.** `pickwide.js` → `wide.json`: 12 married citizens aged 28–38, 24 renting heads ranked by net worth over a year's rent, 24 employees of tracked firms; `plant.js wrows|waims`; `run-wide.sh` (e = the 72 rows without the word, f = with it). The bench script project hit the 200-version cap at 10:20 (DEPLOY.md §Current state), so no new code can be deployed to the bench until versions are cleared. These arms run before Task 7 (the wake writing the word).
- Also not exercised: a reached aim, the member-of-a-debt-household case (no such household in the city), a held work setback, any outcome change.
- A WORK aim's baseline is `LastPromotionCycle|EmployerBizId`; POP-00963's reads `|UNTRACKED` and is reached by a promotion cycle appearing or the employer changing to another non-blank id (`maneuverAimReached_`). Whether any work roll reaches a citizen with an UNTRACKED employer is for the wide arms.

## Combined arm s (10:00–10:14) — both builds on one candidate

Bench code: stage 125 + `stack-e295-e286` at `becb5668f` (main + e295-club-books + e286-aim merged; 7 engine files; `generationalWealthEngine.js` auto-merged, both builds' suites green on the merged tree). From a fresh live sync, with the twelve aimed rows AND the bench copy's Oaks takings cell + `clubRunningCosts_BIZ-00074`. C120 PASS, Engine_Errors 10 before and after.

- The twelve planted citizens' DialState: equal to arm c, 12 of 12. Phase 5 and drain lines equal to arm c's.
- Varek NetWorth 10,007,631,981 — equal to engine.295 arms 4 and 5. Club books line: takings $278529984, people $174232000, running costs $105000002, profit $-702018.
- vs arm c, beyond the club-books effects (Oaks row, City_Treasury, Varek + his line, Baylight on Neighborhood_Map, the dial row): five intake rows that landed on live after arm c's sync (one 07:30 wake, four press answers, 13:30–15:15Z) and those five citizens' dial moves (POP-00996, -01022, -01046, -01110, -01258; Dial_Moves, Dial_Pulse). The two syncs were 6.5 hours apart.
- After: bench code back to stage 125, live resync verified, fire guard 0.


## Wide arms e / f on a stage 126 base (2026-12-12 13:03–13:23)

Candidate = the merged tree's six files at `becb5668f` on PROD stage 126 (`push126.sh`, `run-wide126.sh`). 72 bench rows (`wide.json`: 12 married citizens aged 28–38 CHILD, 24 renting heads HOME, 24 employees of tracked firms WORK, plus the twelve). e = the rows with no aim word; f = the same rows with col L. Each from a fresh live sync, C120. Both PASS, Engine_Errors 10 before and after, all 100 bench intake rows flagged applied. Bench restored to stage 126 (pull-back byte-identical), resynced, cleared.

- **e (no word):** no aim line, no aim sites — the candidate with no word is the engine as it is.
- **f, Phase 5 line:** `engine.286 aim: 70 aimed (1 blocked) {"child":13,"work":25,"partner":3,"home":26,"establish":1,"business":1,"money":1}; set 70, reached 0, let go 0, replaced 0, moot 0, ignored 1`.
- **f, drain line:** `aims {"barred":1}, aim sites {"child":{"applied":12,"blocked":0},"partner.step":{"applied":1,"blocked":0},"factor.establish":{"applied":1,"blocked":0},"factor.home":{"applied":14,"blocked":0}}`.

| Roll | Aimed | Site calls at the aimed odds | Outcome this week, e → f |
|---|---|---|---|
| Child (birth check) | 13 | 12 | births 0 → 0 citywide |
| Home (purchase roll, `generationalWealthEngine.js:2561`) | 26 | 14 | purchases 3 → 3 citywide; none by an aimed citizen in either arm |
| Work (`work.die`, `work.lift`, `work.movers`) | 25 | 0 | no career change in either arm |

- **The child and home rolls are now exercised on the bench** (12 and 14 calls at the aimed odds). Neither flipped an outcome in one week.
- **The work roll was not reached by any of 25 aimed employees in 16 firms.** Its three sites: the die draws `lifeEventFireChance` (0.05 on the bench's World_Config) before the aim is read and counts only when the lean rises (`runCareerEngine.js:592-603`); the lift is read inside the promotion-wait comparator, which runs when a firm has a promotion to give (`:654`, `:690`); the mover pool admits an aimed citizen when a civic slot is being filled (`:1883`). The career lines of both arms show no promotion and `0 hired (0 career changes)`. Plan pre-mortem 6 ("WORK barely reaches") stands, now with a count: 0 of 25 in a week. Proven by the suites only.
- **What differed e → f outside DialState:** 20 tabs, all downstream of the dice. Two more relocations in f (8 → 10; POP-01096 West Oakland → Piedmont Ave, POP-00815 KONO → Downtown) — the relocation roll never reads the aim (`maneuverEngine.js:669`), so these are the stream, not the word.
- Still not exercised on the bench: a reached aim, a held work setback, an aimed roll that flips an outcome, the member-of-a-debt-household case (no such household in the city).
