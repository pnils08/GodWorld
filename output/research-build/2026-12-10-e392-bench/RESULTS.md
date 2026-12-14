# engine.392 Task 5 — sandbox proof, 2026-12-10 02:08–02:29 CST (research-build)

SANDBOX 1004, two C120 fires from a fresh live sync each (clearfire 122 then 120, guard 0, the seeder's C120 feeds), no plants.
Predictions written before the fires (`predictions.md`). Log `logs/run.out`.

| Arm | Code | Fire |
|---|---|---|
| a | @330 = PROD stage 113 (pull-back byte-identical to `stage113.sha256`) | PASS 159 s, 0 new Engine_Errors |
| b | @331 = stage 113 + `phase07-evening-media/culturalLedger.js` at `9f8f9df1d` (pull-back byte-identical; marker `derivedUnsighted`) | PASS, 0 new Engine_Errors |

## Inputs
a-pre vs b-pre: 91 tabs identical; Simulation_Ledger differs in 4 cells that **live changed between the two syncs**
(02:08 → 02:19): two CitizenBio cells (rows 50, 51 — A's players) and two SpouseId cells (rows 988, 1039). Not a bench write;
outside fame. They carried to the post snapshots unchanged and moved nothing else (below), so the comparison stands.

## (b) vs (a) — PASS (`accept-g58.js`, `fieldiff.js`)
- Cultural_Ledger: the prediction set (rows present before the fire, not sighted at C120, FameScore moved) = **12 rows, all fade
  (−1)**; each carries TrendTrajectory / CityTier = the transcribed rule; every other cell of those rows equal to (a); the other
  45 rows byte-equal. E.g. Marin Tao 16 → 15 (MediaCount 25, spread 12): PROD `viral` / `Iconic` → `established` / `Global`;
  Nina Reyes 1 → 0: `surging` / `National` → `cooling` / `Regional`; nine others `rising` → `cooling`, five dropping a tier to Local.
- FameScore, MediaCount, MediaSpread, FirstRefSource, LastSeenCycle: byte-equal on every row (the night's 3 sightings identical).
- Media_Ledger: identical (it named only the sighted; 0 rows name a predicted row — the media-log path is unit-proven, agy F2).
- Everything else: Simulation_Ledger differs only in the 4 drifted input cells + LastUpdated; Story_Hook_Deck HookId only (67);
  Riley_Digest inner `timestamp` only; World_Config `lastRun` only; 5 tabs equal but for time columns; 82 identical.

## Not exercised here (unit-proven)
Move causes at C120 were fade only. Paper, floor and scandal moves, the unmoved guards (net zero, clamp 0 / 100, floor met)
and the manual direct path are proven in `sportsWeekCity.test.js` / `engine391WhoTheNightSees.test.js` (agy F3: recorded).

## Bench after
Final sync from live: data = live C119, guard 0, fire record C120 cleared, checkpoint clear. Code left at **@331 = the
engine.392 candidate** (stage 113 + culturalLedger.js at `9f8f9df1d`).
