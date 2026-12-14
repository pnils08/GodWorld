# engine.394 Task 1 bench — predictions (written 2026-12-10 ~05:20, before any push or fire)

Two arms, each a C120 fire on SANDBOX 1004 from a fresh live sync (C119) + the feed seed + the three plants (`plantfeed.js`):
C120 feed order = the live Oaks trade-rumor row, the seeded A's off-season row, **Q1** (question, Oaks, game-result, L1, frustrated, angle "E394Q1ANGLE…", names Wilson Shepard (Coach) POP-01022), **PUB** (Oaks game-result H:W, W5, confident, big-win, angle "E394PUB…", names "Elias Varek (Owner, Civis Systems), Austin Reaves (SG)"), **Q2** (question, Oaks, game-result, blank angle, notes "E394Q2NOTE…", names Elliot Abraham (GM) POP-01046).
(a) = PROD stage 114. (b) = stage 114 + the six e394 files at `ade27402b`.

| # | Read | (a) PROD | (b) candidate |
|---|---|---|---|
| P1 | Riley_Digest C120 col S (Sports) | contains `E394Q1ANGLE` and `E394Q2NOTE` | contains `E394PUB`; no `E394Q1` / `E394Q2` |
| P2 | Carry-forward eveningSports for C120 (Carry_Forward_Store / PREV_EVENING_JSON) | contains the question text | no question text |
| P3 | Riley_Digest EveningMedia TV names | may name Wilson Shepard / Elliot Abraham, may split "Elias Varek (Owner" | never Shepard / Abraham; Varek whole when drawn (rng — a draw may name neither) |
| P4 | LifeHistory_Log C120 `Question` rows | Wilson Shepard ("E394Q1NOTE…") and Elliot Abraham ("E394Q2NOTE…") | the same two lines, same text (applyGameNightMoments_ untouched) |
| P5 | LifeHistory_Log C120 game-night lines (`gameNight` tags, `Household-GameNight-*`) | bucket from Q1 (L1 / frustrated → a loss / cold line) | bucket from PUB (W5, hot streak → a win-streak line) |
| P6 | Every other tab | equal across arms except: the cells P1–P5 touch, rows downstream of the changed lines (LifeHistory_Log line text, dial moves from the game-night lines, Riley_Digest / carry stamps), time stamps | — |
| P7 | Engine_Errors | no new row in either arm | no new row |
| P8 | Fire verdict | PASS (or checkpoint + resume) | PASS |

Not read on the bench (pinned in the suite): `S.sportsWeek.Oaks.lastGameRun` (in-memory only).
A fail: any question text or question-row name in (b)'s P1–P3; (b) missing a P4 line; a new Engine_Errors row in (b); a tab differing outside P6.
