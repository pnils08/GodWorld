# engine.406 bench on stage 148 → PROD stage 149 (2026-12-13/14, engine-sheet)

**Verdict: PASS.** a = PROD stage 148, b = + `phase05-citizens/householdFormationEngine.js` at `de4e3df18`; one C121 fire each from a fresh live sync (live C120); both PASS, Engine_Errors 10 / 10; ghost-skips 13 / 13.

- `RESULTS-read.txt`: READ PASS. The first run failed two checks that compared household savings with end-of-Cycle NetWorth (NetWorth grows later in the Cycle: 7,000,353 → 7,000,715); the income pass reads it as the Cycle found it, so the rule reads b's pre snapshot. Values unchanged.
- b vs a, every differing row: HH-0120-F008 / F009 joined (Members, income 112,027 / 84,500, savings 10,200,450 / 34,012,000,503), F010 / F011 dissolved and empty; HH-0121-F001..F008 (formed C121) carry savings; POP-01248 DisplacementRisk 1 → 0; POP-01263 / -01264 HouseholdId. Story_Hook_Deck / Cultural_Ledger / Riley_Digest / World_Config: random ids and the clock.
- PROD: `prod-push.sh c48fed0c8` — staged = bench arm b manifest; stage 149 @284 00:51; pull-back identical (`stage149.sha256`).
