# pipeline.125 E1 — bench results (2026-12-04/05, engine-sheet)

Candidate `c9a476ad5` (five engine files, `e1.sha256`; staged tree `e1-tree.sha256`). Control `f7f67c152` = PROD stage 99 (`e373-prod.sha256`). Bench = SANDBOX 1004, synced from live C118 before each leg; synced back to live at the close (bench code left at the candidate). Run under the builder's test unlock.

## Leg A — every switch at its seed: PASS on content
- Run 1 (`run1-drift/`): INPUT-DRIFT — the Simulation_Ledger hash differed between the two syncs; 434 life lines differ in content. Discarded. Cause unidentified: a 10-minute watch of the live ledger right after (23:59–00:10) saw 0 changed cells.
- Run 2 (`logs/compareA.out`, snaps control-1 / cand-1): live ledger drifted again between syncs (23:35 → 23:48), yet outputs match:
  - Casino_Ledger 0 differing rows; Undocked_Draw 0 differing rows (6 appended each).
  - LifeHistory_Log 1,484 = 1,484 new rows; 181 differ, every one only in Name / Neighborhood, blank on the control side: the control fire checkpointed at the commit boundary (200 s) and resumed, the candidate did not. 176 blank Names, rows 1050–1483 = the resumed half. Same POPID, tag, text and cycle on every row. That is engine.95's, filed G-EC101 — not E1.
  - World_Config: only the candidate gains `undockedCastN=3`, `undockedGamePointsFrom=0`, `undockedPilotLinesFromNight=0`; `lastRun` ignored (wall clock).
  - Engine_Errors new: control 2 (the checkpoint rows), candidate 0.
  - Fires: control 215 s + resume, candidate 211 s, PASS.
- Bad cell (`run-b.sh`, part 2): `undockedCastN = x` → the fire stops in 11 s, "engine.94 Sheet contract: invalid World_Config.undockedCastN", cycle stays 118. PASS.

## Leg B — switches on (cast 6, pilot lines from the night, K = 119): PASS
Plants (`snaps/legb-plan.json`, `logs/plant-legb.out`): five pilot nights at TargetCycle 119 with PointsShare, a two-way tie at 70, one straddling points slip, the approved pilot ECL set (10 active pilot rows). Fire 217 s PASS, 0 new Engine_Errors.
1. Draw c120: cast-1..6 + alt-1..3, nine distinct.
2. Lines follow the night: 7 pilots flying; 0 non-pilot-kind undocked lines on pilots, 0 unmatched, 0 contradicting. Credits pilot → "the night paid…"; contract pilot → "closed out a contract…"; nothing pilot → a neutral line; a real pilot with 34.48 points → "came home with a new mark…". The points pilot and the blank pilot drew no pilot line this fire (nothing to judge).
3. Straddle slip under 8.5 placed c118: share 3.2 vs game 14.5 → settled-win at c119, payout $183 (share scale).
4. Leader tiebreak: unobserved on the sheet (no `$LEADER` line drew). Proven offline on the live tab (harness, E1 report: planted tie, credits then first-to-reach).
5. Engine_Errors: 0 new.

Scripts: `run-all.sh` (Leg A), `run-b.sh` (bad cell + Leg B, after Leg A's halt), `plant.js` (bad cell seeds its own rows on a live-synced bench), `read.js`, `bench-push.sh`, `push.sh` (PROD).
