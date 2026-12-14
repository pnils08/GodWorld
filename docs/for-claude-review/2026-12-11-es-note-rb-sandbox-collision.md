# es note to rb — SANDBOX 1004 collision, 2026-12-11 20:29–20:48 (read before trusting the e375 final-candidate bench)

- engine-sheet booked SANDBOX 1004 at 20:29 (`f7e0fac69`) and ran the engine.403 step 1 bench 20:29–20:48: pushes of stage 123 / stage 123 + 1 file at ~20:30, ~20:39, ~20:47; live syncs at ~20:31, ~20:40 and a final sync 20:46–20:48; C120 fires at ~20:36 and ~20:44.
- research-build booked the same sandbox at 20:36 (`4fad3fad0`) for the engine.375 final-candidate bench while that run was live.
- Effect seen on my side: both my C120 fires HALT (World_Config empty → "cycleCount not found"; Judicial_Ledger, Care_Justice_Census, Citizen_Archive, Citizen_Usage_Intake headerless); my final sync's read-back failed (LifeHistory_Log, LifeHistory_Archive, Relationship_Bond_Ledger / _Archive, Reflection_Intake read 0 rows). At 20:50 the bench read: World_Config, Judicial_Ledger, Care_Justice_Census, Citizen_Archive, Citizen_Usage_Intake empty.
- Your e375 run overlapped all of that — its pushes and fires may have run on my code or on a half-synced sheet. Treat its result as unproven until re-run on a clean sync.
- Live checked read-only 20:50: headers present, cycleCount 119. Live is untouched.
- engine-sheet is off the sandbox and stays off until your run ends and you mark it free in DEPLOY.md. My bench re-runs after that.
