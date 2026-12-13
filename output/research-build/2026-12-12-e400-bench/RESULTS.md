# engine.400 bench results (research-build, 2026-12-13)

SANDBOX 1004, C120 from a fresh live sync each arm. a = PROD stage 137; b = stage 137 + 8 files at `e6c392628`; c = b + bench-only plant (`plant.js`: 874 Tier 3/4 ENGINE citizens at integrity 5, carried ClearanceRate 0.7). All three PASS, 0 new Engine_Errors. Full readout: `RESULTS-read.txt` (READ FAILS 0); run log `logs/run.out`.

- b vs a: Crime_Metrics first 16 columns identical; candidate adds Q–X; kinds sum in 22/22 hoods (135 = property 46 + violent 33 + disorder 56; reported 83 = 25 + 18 + 40); census header self-armed (23 columns) on the live-synced tab; census C120 identical in the 22 shared columns (264 rows); ModelShortBy on 0 rows (no short week); Judicial_Ledger C120 identical.
- Court: base reproduced (28 charges at the minor fine = $125,272); candidate = Σ charges × Σ(share × fine) = $321,919 vs posted $321,916; note starts "28 cleared".
- Other a/b differences: Reflection_Intake +2 live rows between syncs (Vinnie Keane) → his dials, Dial_Pulse counts, one DialState; random HookId / CUL-ID; timestamps; COURT amount and BalanceAfter.
- c: three Transgressions, all property lines (Piedmont Ave, Temescal, Rockridge), each +1 IncidentCount vs b in its hood; draws 0.042 / 0.400 / 0.409 under clearance 0.44 / 0.44 / 0.47 → three cases J-C120-POP-00216 (serious), -00228 (minor), -00233 (grave), source conduct, pending, Status detained; reader clearance = census arrests ÷ reported in each; COURT = unnamed charges × Σ(share × fine), conduct arrests not fined twice.
- Not shown on the bench: a not-cleared citizen crime, a guarded citizen, a short week — node-proven (conductEngine 400.10–400.18, careJusticeCensus 400-5..7).
- Bench restored to stage 137 code, data resynced to live C119, guard 0, fire record cleared.
