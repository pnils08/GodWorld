# engine.295 bench — an owner's loss and the club books (SANDBOX 1004, 2026-12-12 02:00–03:05)

Five C120 fires, each from a fresh live sync. Snapshots: session scratchpad `e295-snaps/<arm>-pre|post`; tab comparisons `logs/tabdiff-*.json`.
Varek (POP-00789) NetWorth before each fire: 10,006,632,450.

| Arm | Bench code | Bench-only cells | Fire | Varek NetWorth after | His week | Oaks tax day | City business tax |
|---|---|---|---|---|---|---|---|
| 1 | PROD stage 125 | — | PASS | 10,007,638,731 | +1,006,281 | 630,685 | 95,987,296 |
| 2 | + club books (`5b2703dca`) | — | PASS | 10,007,638,731 | +1,006,281 | 630,685 | 95,987,296 |
| 3 | + the loss rule (`498031d53`) | — | checkpointed, resumed (engine.95) | 10,006,569,852 | −62,598 | 630,685 | 95,987,296 |
| 4 | tip `e38e2a8e4` | Oaks takings 278,529,984; `clubRunningCosts_BIZ-00074` 105,000,002 | PASS | 10,007,631,981 | +999,531 | 2,785,300 | 98,141,911 |
| 5 | review fixes `2dc5f20e9` | as arm 4 | PASS | 10,007,631,981 | +999,531 | 2,785,300 | 98,141,911 |

- **1 vs 2:** every tab equal but the fire's own stamps (Story_Hook_Deck hook ids, Riley_Digest, `lastRun`). The club books alone change nothing: on today's takings the Oaks run a loss either way, and before the loss rule a loss takes nothing.
- **2 vs 3:** Simulation_Ledger 1 row (Varek), Heritage_Ledger 1 row (LIN-00005 wealth), plus the checkpoint pair on Engine_Errors. Oaks term −1,068,879 a week = (63,068,535 − 174,232,000 people − 0 running costs) × 0.5 ÷ 52. Owner-draw line: `21 paid, 7 gains, 1 losses, 0 borrowed`. No loss row on LifeHistory_Log (the `lifeEvent.business.down` pool is empty); his two Business-Gain rows (Civis Systems, Varek Systems) print as on PROD.
- **3 vs 4:** Oaks row (Annual_Revenue 276,277,105 after the week's drift, Growth 9.83 → 9.94, Factors "The paper +0.20; the game week −0.05; an ordinary week −0.05. Tax day: $2,785,300 paid."), City_Treasury (business tax +2,154,615 and the two running balances after it), Varek + his line, Neighborhood_Map Baylight RetailVitality 7.24 → 7.28, the dial row on World_Config. Oaks term −6,750 a week = −702,018 × 0.5 ÷ 52. The Oaks' week on the feed: 3 games, 2 home, 2–1, signed −0.03 × home share 0.67 × 2 → −0.05. The A's (off-season, no owner): row equal on every arm.
- **4 vs 5:** every tab equal but the fire's own stamps. The review fixes change nothing on today's data. New log line present: `applyOwnerDraw_ engine.295 club books: BIZ-00074 takings $278529984, people $174232000, running costs $105000002, profit $-702018`.
- Engine_Errors: 10 before and after every arm, except arm 3's two checkpoint rows (Phase10-Checkpoint, Phase11-CheckpointResumed).
- Not exercised on the bench: a minted roster player (the double-count fix — suite only), NetWorth floor 0 / DebtLevel +1 (`0 borrowed`), a loss line (pool empty), a missing roster tab.
- After: bench code back to stage 125 (pull-back byte-equal), live resync verified, fire guard 0.
